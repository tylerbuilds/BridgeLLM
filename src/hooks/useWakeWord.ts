/**
 * useWakeWord - React hook for wake word detection
 *
 * This hook integrates the WakeWordDetector with React, managing the lifecycle
 * of wake word detection based on store settings.
 */

import { useEffect, useRef, useCallback, useState } from 'react';
import { useAssistantStore } from '../stores/assistant';
import { WakeWordDetector, type WakeWordEvent, type WakeWordError } from '../voice/WakeWordDetector';

/** Configuration for the useWakeWord hook */
export interface UseWakeWordOptions {
  /** Callback when wake word is detected */
  onWakeWordDetected?: (keyword: string) => void;
  /** Callback when an error occurs */
  onError?: (error: WakeWordError) => void;
  /** Picovoice access key (overrides environment variable) */
  accessKey?: string;
}

/** Return type of the useWakeWord hook */
export interface UseWakeWordResult {
  /** Whether wake word detection is currently active */
  isListening: boolean;
  /** Whether the detector is currently initializing */
  isInitializing: boolean;
  /** Current error state, if any */
  error: WakeWordError | null;
  /** Whether wake word detection is supported in this browser */
  isSupported: boolean;
  /** Manually start wake word detection */
  start: () => Promise<void>;
  /** Manually stop wake word detection */
  stop: () => Promise<void>;
  /** Clear the current error */
  clearError: () => void;
}

/**
 * Get the Picovoice access key from environment or settings.
 * In production, this should come from a secure configuration.
 */
function getAccessKey(overrideKey?: string): string {
  // Allow override via prop
  if (overrideKey) {
    return overrideKey;
  }

  // Try to get from environment variables
  // In Vite, these are exposed via import.meta.env
  const envKey = import.meta.env.VITE_PICOVOICE_ACCESS_KEY;
  if (envKey) {
    return envKey;
  }

  // Return empty string - will be handled as an error during initialization
  return '';
}

/**
 * Map user-facing wake word settings to Porcupine keywords.
 * The store might have "Hey Assistant" but Porcupine has specific keywords.
 * We default to "porcupine" for demo purposes.
 */
function mapWakeWordToKeyword(wakeWord: string): string {
  const normalized = wakeWord.toLowerCase().trim();

  // Direct mappings for known keywords
  // These match the BUILT_IN_KEYWORD_MAP in WakeWordDetector
  const directMappings: Record<string, string> = {
    'hey assistant': 'porcupine', // Map custom phrase to default keyword
    'assistant': 'porcupine',
    'computer': 'computer',
    'jarvis': 'jarvis',
    'alexa': 'alexa',
    'hey google': 'hey google',
    'okay google': 'okay google',
    'hey siri': 'hey siri',
    'picovoice': 'picovoice',
    'porcupine': 'porcupine',
    'bumblebee': 'bumblebee',
    'terminator': 'terminator',
    'blueberry': 'blueberry',
    'grapefruit': 'grapefruit',
    'grasshopper': 'grasshopper',
    'americano': 'americano',
  };

  return directMappings[normalized] || 'porcupine';
}

/**
 * React hook for wake word detection using Porcupine.
 *
 * Automatically starts/stops detection based on store settings (wakeWordEnabled).
 * Provides manual control methods for additional flexibility.
 *
 * @example
 * ```tsx
 * function MyComponent() {
 *   const { isListening, error } = useWakeWord({
 *     onWakeWordDetected: (keyword) => {
 *       console.log('Wake word detected:', keyword);
 *       // Activate assistant
 *     },
 *   });
 *
 *   return (
 *     <div>
 *       {isListening ? 'Listening for wake word...' : 'Wake word disabled'}
 *       {error && <p>Error: {error.message}</p>}
 *     </div>
 *   );
 * }
 * ```
 */
export function useWakeWord(options: UseWakeWordOptions = {}): UseWakeWordResult {
  const { onWakeWordDetected, onError, accessKey: accessKeyOverride } = options;

  // Get settings from store
  const { wakeWordEnabled, wakeWord } = useAssistantStore((state) => state.settings);

  // Local state
  const [isListening, setIsListening] = useState(false);
  const [isInitializing, setIsInitializing] = useState(false);
  const [error, setError] = useState<WakeWordError | null>(null);
  const [isSupported] = useState(() => WakeWordDetector.isSupported());
  const [isDetectorReady, setIsDetectorReady] = useState(false);

  // Refs for detector and callbacks
  const detectorRef = useRef<WakeWordDetector | null>(null);
  const onWakeWordDetectedRef = useRef(onWakeWordDetected);
  const onErrorRef = useRef(onError);

  // Keep callback refs updated atomically (single effect prevents race conditions)
  useEffect(() => {
    onWakeWordDetectedRef.current = onWakeWordDetected;
    onErrorRef.current = onError;
  }, [onWakeWordDetected, onError]);

  // Handle wake word events
  const handleEvent = useCallback((event: WakeWordEvent) => {
    switch (event.type) {
      case 'detected':
        onWakeWordDetectedRef.current?.(event.keyword);
        break;
      case 'started':
        setIsListening(true);
        setIsInitializing(false);
        setError(null);
        break;
      case 'stopped':
        setIsListening(false);
        break;
      case 'error':
        setError(event.error);
        setIsInitializing(false);
        onErrorRef.current?.(event.error);
        break;
    }
  }, []);

  // Initialize detector on mount
  useEffect(() => {
    const accessKey = getAccessKey(accessKeyOverride);

    // Create detector instance
    detectorRef.current = new WakeWordDetector({
      accessKey,
      sensitivity: 0.5,
    });

    // Subscribe to events
    const unsubscribe = detectorRef.current.onEvent(handleEvent);

    // Signal that detector is ready
    setIsDetectorReady(true);
    console.log('[WakeWord] Detector initialized and ready');

    // Cleanup on unmount
    return () => {
      unsubscribe();
      detectorRef.current?.dispose();
      detectorRef.current = null;
      setIsDetectorReady(false);
    };
  }, [accessKeyOverride, handleEvent]);

  // Start/stop detection based on settings
  useEffect(() => {
    const detector = detectorRef.current;

    console.log('[WakeWord] Effect running - detector ready:', isDetectorReady, 'supported:', isSupported, 'enabled:', wakeWordEnabled);

    if (!detector || !isSupported || !isDetectorReady) {
      console.log('[WakeWord] Early return - detector:', !!detector, 'supported:', isSupported, 'ready:', isDetectorReady);
      return;
    }

    // Don't try to start if access key is missing
    const accessKey = getAccessKey(accessKeyOverride);
    if (!accessKey) {
      console.log('[WakeWord] No access key configured - skipping');
      return;
    }

    const keyword = mapWakeWordToKeyword(wakeWord);
    console.log('[WakeWord] Keyword mapped:', wakeWord, '->', keyword);

    if (wakeWordEnabled && !detector.getIsRunning()) {
      // Start detection
      console.log('[WakeWord] Starting detection with keyword:', keyword, 'accessKey:', accessKey.slice(0, 10) + '...');
      setIsInitializing(true);
      detector.start(keyword).catch((err) => {
        // Error is already handled via event callback
        console.error('[WakeWord] Failed to start wake word detection:', err?.message || err?.code || JSON.stringify(err));
        setIsInitializing(false);
      });
    } else if (!wakeWordEnabled && detector.getIsRunning()) {
      // Stop detection
      detector.stop().catch((err) => {
        console.error('Failed to stop wake word detection:', err);
      });
    } else if (wakeWordEnabled && detector.getIsRunning()) {
      // Keyword changed while running - restart with new keyword
      const currentKeyword = detector.getCurrentKeyword();
      if (currentKeyword !== keyword) {
        detector.stop().then(() => {
          setIsInitializing(true);
          return detector.start(keyword);
        }).catch((err) => {
          console.error('Failed to restart wake word detection:', err);
        });
      }
    }
  }, [wakeWordEnabled, wakeWord, isSupported, isDetectorReady, accessKeyOverride]);

  // Manual start method
  const start = useCallback(async () => {
    const detector = detectorRef.current;
    if (!detector || detector.getIsRunning()) {
      return;
    }

    const keyword = mapWakeWordToKeyword(wakeWord);
    setIsInitializing(true);

    try {
      await detector.start(keyword);
    } catch {
      // Error handled via event callback
    }
  }, [wakeWord]);

  // Manual stop method
  const stop = useCallback(async () => {
    const detector = detectorRef.current;
    if (!detector) {
      return;
    }

    try {
      await detector.stop();
    } catch (err) {
      console.error('Failed to stop wake word detection:', err);
    }
  }, []);

  // Clear error method
  const clearError = useCallback(() => {
    setError(null);
  }, []);

  return {
    isListening,
    isInitializing,
    error,
    isSupported,
    start,
    stop,
    clearError,
  };
}
