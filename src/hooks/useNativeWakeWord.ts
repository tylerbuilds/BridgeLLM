/**
 * useNativeWakeWord - React hook for native wake word detection via Tauri
 *
 * This hook uses Porcupine running in Rust (via Tauri commands) instead of
 * the browser's getUserMedia API. This bypasses WebKitGTK's microphone
 * permission issues on Linux.
 */

import { useEffect, useState, useCallback, useRef } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { listen, UnlistenFn } from '@tauri-apps/api/event';
import { useAssistantStore } from '../stores/assistant';

interface WakeWordDetectedPayload {
  keyword: string;
  timestamp: number;
}

interface TranscriptionCompletePayload {
  text: string;
  timestamp: number;
}

interface ConversationModePayload {
  active: boolean;
  timestamp: number;
}

export interface UseNativeWakeWordOptions {
  /** Callback when wake word is detected */
  onWakeWordDetected?: (keyword: string) => void;
  /** Callback when voice command transcription is complete */
  onTranscriptionComplete?: (text: string) => void;
  /** Callback when voice capture starts (after wake word) */
  onVoiceCaptureStarted?: () => void;
  /** Callback when voice capture is cancelled (no speech detected) */
  onVoiceCaptureCancelled?: () => void;
  /** Callback when conversation mode changes */
  onConversationModeChange?: (active: boolean) => void;
  /** Callback when an error occurs */
  onError?: (error: string) => void;
  /** Path to Vosk model directory (defaults to bundled model) */
  modelPath?: string;
}

export interface UseNativeWakeWordResult {
  /** Whether wake word detection is currently active */
  isListening: boolean;
  /** Whether currently capturing voice command (after wake word) */
  isCapturing: boolean;
  /** Whether the detector is currently initializing */
  isInitializing: boolean;
  /** Whether in conversation mode (no wake word needed) */
  isInConversation: boolean;
  /** Current error state, if any */
  error: string | null;
  /** Manually start wake word detection */
  start: () => Promise<void>;
  /** Manually stop wake word detection */
  stop: () => Promise<void>;
  /** Continue conversation - start listening without wake word */
  continueConversation: () => Promise<void>;
  /** Exit conversation mode - require wake word again */
  exitConversation: () => Promise<void>;
  /** Clear the current error */
  clearError: () => void;
}

/**
 * Check if we're running inside Tauri
 * Checks for both __TAURI__ and __TAURI_INTERNALS__ (v2)
 */
function checkIsTauri(): boolean {
  if (typeof window === 'undefined') return false;
  return '__TAURI__' in window || '__TAURI_INTERNALS__' in window;
}

/**
 * Get the default Vosk model path
 * Detects environment and returns appropriate path
 */
function getDefaultModelPath(): string {
  // In development, use absolute path to local models directory
  // In production, use relative path from app bundle
  if (import.meta.env.DEV) {
    return '/mnt/data/projects/plug-in-assistant/models/vosk-model-small-en-us-0.15';
  }
  // Tauri resolves relative paths from the app resources directory
  return 'models/vosk-model-small-en-us-0.15';
}

/**
 * React hook for native wake word detection using Tauri/Rust backend.
 */
export function useNativeWakeWord(options: UseNativeWakeWordOptions = {}): UseNativeWakeWordResult {
  const {
    onWakeWordDetected,
    onTranscriptionComplete,
    onVoiceCaptureStarted,
    onVoiceCaptureCancelled,
    onConversationModeChange,
    onError,
    modelPath: modelPathOverride,
  } = options;

  // Get settings from store
  const { wakeWordEnabled } = useAssistantStore((state) => state.settings);

  // Check if we're in Tauri (must be state for proper hydration)
  const [isTauriEnv, setIsTauriEnv] = useState(false);
  useEffect(() => {
    const result = checkIsTauri();
    console.log('[NativeWakeWord] Tauri environment check:', result);
    setIsTauriEnv(result);
  }, []);

  // Local state
  const [isListening, setIsListening] = useState(false);
  const [isCapturing, setIsCapturing] = useState(false);
  const [isInitializing, setIsInitializing] = useState(false);
  const [isInConversation, setIsInConversation] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Refs for callbacks
  const onWakeWordDetectedRef = useRef(onWakeWordDetected);
  const onTranscriptionCompleteRef = useRef(onTranscriptionComplete);
  const onVoiceCaptureStartedRef = useRef(onVoiceCaptureStarted);
  const onVoiceCaptureCancelledRef = useRef(onVoiceCaptureCancelled);
  const onConversationModeChangeRef = useRef(onConversationModeChange);
  const onErrorRef = useRef(onError);

  // Keep callback refs updated
  useEffect(() => {
    onWakeWordDetectedRef.current = onWakeWordDetected;
  }, [onWakeWordDetected]);

  useEffect(() => {
    onTranscriptionCompleteRef.current = onTranscriptionComplete;
  }, [onTranscriptionComplete]);

  useEffect(() => {
    onVoiceCaptureStartedRef.current = onVoiceCaptureStarted;
  }, [onVoiceCaptureStarted]);

  useEffect(() => {
    onVoiceCaptureCancelledRef.current = onVoiceCaptureCancelled;
  }, [onVoiceCaptureCancelled]);

  useEffect(() => {
    onConversationModeChangeRef.current = onConversationModeChange;
  }, [onConversationModeChange]);

  useEffect(() => {
    onErrorRef.current = onError;
  }, [onError]);

  // Start wake word detection
  const start = useCallback(async () => {
    // Check at call time, not capture time, to avoid stale closure
    const inTauri = checkIsTauri();
    console.log('[NativeWakeWord] start() called, inTauri:', inTauri);

    if (!inTauri) {
      console.log('[NativeWakeWord] Not in Tauri, skipping');
      return;
    }

    const modelPath = modelPathOverride || getDefaultModelPath();

    try {
      setIsInitializing(true);
      setError(null);
      console.log('[NativeWakeWord] Starting native wake word detection with model:', modelPath);
      await invoke('start_wake_word', { modelPath });
    } catch (e) {
      const errMsg = e instanceof Error ? e.message : String(e);
      console.error('[NativeWakeWord] Failed to start:', errMsg);
      setError(errMsg);
      setIsInitializing(false);
      onErrorRef.current?.(errMsg);
    }
  }, [modelPathOverride]);

  // Stop wake word detection
  const stop = useCallback(async () => {
    if (!checkIsTauri()) return;

    try {
      console.log('[NativeWakeWord] Stopping native wake word detection...');
      await invoke('stop_wake_word');
    } catch (e) {
      console.error('[NativeWakeWord] Failed to stop:', e);
    }
  }, []);

  // Clear error
  const clearError = useCallback(() => {
    setError(null);
  }, []);

  // Continue conversation - signal to start listening without wake word
  const continueConversation = useCallback(async () => {
    if (!checkIsTauri()) return;

    try {
      console.log('[NativeWakeWord] Continuing conversation...');
      await invoke('continue_conversation');
    } catch (e) {
      console.error('[NativeWakeWord] Failed to continue conversation:', e);
    }
  }, []);

  // Exit conversation mode - require wake word again
  const exitConversation = useCallback(async () => {
    if (!checkIsTauri()) return;

    try {
      console.log('[NativeWakeWord] Exiting conversation mode...');
      await invoke('exit_conversation');
      setIsInConversation(false);
    } catch (e) {
      console.error('[NativeWakeWord] Failed to exit conversation:', e);
    }
  }, []);

  // Set up event listeners
  useEffect(() => {
    // Check at effect time, not capture time
    const inTauri = checkIsTauri();
    if (!inTauri) {
      console.log('[NativeWakeWord] Not in Tauri environment, skipping listeners');
      return;
    }

    console.log('[NativeWakeWord] Setting up Tauri event listeners');
    const unlisteners: UnlistenFn[] = [];

    const setupListeners = async () => {
      // Listen for wake word detection
      const unlistenDetected = await listen<WakeWordDetectedPayload>('wake-word-detected', (event) => {
        console.log('[NativeWakeWord] Wake word detected:', event.payload);
        onWakeWordDetectedRef.current?.(event.payload.keyword);
      });
      unlisteners.push(unlistenDetected);

      // Listen for voice capture started (after wake word)
      const unlistenCaptureStarted = await listen('voice-capture-started', () => {
        console.log('[NativeWakeWord] Voice capture started');
        setIsCapturing(true);
        onVoiceCaptureStartedRef.current?.();
      });
      unlisteners.push(unlistenCaptureStarted);

      // Listen for transcription complete
      const unlistenTranscription = await listen<TranscriptionCompletePayload>('transcription-complete', (event) => {
        console.log('[NativeWakeWord] Transcription complete:', event.payload);
        setIsCapturing(false);
        onTranscriptionCompleteRef.current?.(event.payload.text);
      });
      unlisteners.push(unlistenTranscription);

      // Listen for voice capture cancelled (no speech)
      const unlistenCaptureCancelled = await listen('voice-capture-cancelled', () => {
        console.log('[NativeWakeWord] Voice capture cancelled');
        setIsCapturing(false);
        onVoiceCaptureCancelledRef.current?.();
      });
      unlisteners.push(unlistenCaptureCancelled);

      // Listen for started event
      const unlistenStarted = await listen('wake-word-started', () => {
        console.log('[NativeWakeWord] Detection started');
        setIsListening(true);
        setIsInitializing(false);
      });
      unlisteners.push(unlistenStarted);

      // Listen for stopped event
      const unlistenStopped = await listen('wake-word-stopped', () => {
        console.log('[NativeWakeWord] Detection stopped');
        setIsListening(false);
        setIsCapturing(false);
        setIsInConversation(false);
      });
      unlisteners.push(unlistenStopped);

      // Listen for conversation mode changes
      const unlistenConversation = await listen<ConversationModePayload>('conversation-mode-changed', (event) => {
        console.log('[NativeWakeWord] Conversation mode changed:', event.payload);
        setIsInConversation(event.payload.active);
        onConversationModeChangeRef.current?.(event.payload.active);
      });
      unlisteners.push(unlistenConversation);
    };

    setupListeners();

    return () => {
      unlisteners.forEach((unlisten) => unlisten());
    };
  }, []);

  // Auto start/stop based on settings
  // Note: start/stop removed from deps to prevent effect churn - they're stable refs
  useEffect(() => {
    console.log('[NativeWakeWord] Auto-start effect:', {
      isTauri: isTauriEnv,
      wakeWordEnabled,
      isListening,
      isInitializing,
    });

    if (!isTauriEnv) {
      console.log('[NativeWakeWord] Not in Tauri environment, skipping auto-start');
      return;
    }

    if (wakeWordEnabled && !isListening && !isInitializing) {
      console.log('[NativeWakeWord] Starting wake word detection...');
      start().catch(() => {}); // Error already handled in start()
    } else if (!wakeWordEnabled && isListening) {
      console.log('[NativeWakeWord] Stopping wake word detection...');
      stop().catch(() => {}); // Error already logged in stop()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isTauriEnv, wakeWordEnabled, isListening, isInitializing]);

  return {
    isListening,
    isCapturing,
    isInitializing,
    isInConversation,
    error,
    start,
    stop,
    continueConversation,
    exitConversation,
    clearError,
  };
}
