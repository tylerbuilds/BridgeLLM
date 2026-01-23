/**
 * WakeWordDetector - Wake word detection using Porcupine Web SDK
 *
 * This class provides wake word detection functionality using Picovoice's
 * Porcupine engine. It handles microphone access, audio processing, and
 * wake word detection events.
 */

import {
  PorcupineWorker,
  BuiltInKeyword,
  type PorcupineModel,
  type PorcupineOptions,
} from '@picovoice/porcupine-web';
import { WebVoiceProcessor } from '@picovoice/web-voice-processor';

/** Event types emitted by WakeWordDetector */
export type WakeWordEvent =
  | { type: 'detected'; keyword: string; timestamp: number }
  | { type: 'started' }
  | { type: 'stopped' }
  | { type: 'error'; error: WakeWordError };

/** Custom error type for wake word detection errors */
export interface WakeWordError {
  code: 'permission_denied' | 'not_supported' | 'init_failed' | 'runtime_error';
  message: string;
  cause?: unknown;
}

/** Configuration options for WakeWordDetector */
export interface WakeWordDetectorOptions {
  /** Picovoice access key from console.picovoice.ai */
  accessKey: string;
  /** Optional: Custom sensitivity (0-1, default 0.5) */
  sensitivity?: number;
  /** Optional: Public path to the Porcupine model file (.pv) */
  modelPublicPath?: string;
  /** Optional: Base64 encoded Porcupine model */
  modelBase64?: string;
}

/** Callback type for wake word events */
export type WakeWordEventCallback = (event: WakeWordEvent) => void;

/**
 * Map of user-friendly wake word names to built-in keywords.
 * These are the wake words that come pre-built with Porcupine.
 */
const BUILT_IN_KEYWORD_MAP: Record<string, BuiltInKeyword> = {
  'alexa': BuiltInKeyword.Alexa,
  'americano': BuiltInKeyword.Americano,
  'blueberry': BuiltInKeyword.Blueberry,
  'bumblebee': BuiltInKeyword.Bumblebee,
  'computer': BuiltInKeyword.Computer,
  'grapefruit': BuiltInKeyword.Grapefruit,
  'grasshopper': BuiltInKeyword.Grasshopper,
  'hey google': BuiltInKeyword.HeyGoogle,
  'hey siri': BuiltInKeyword.HeySiri,
  'jarvis': BuiltInKeyword.Jarvis,
  'okay google': BuiltInKeyword.OkayGoogle,
  'picovoice': BuiltInKeyword.Picovoice,
  'porcupine': BuiltInKeyword.Porcupine,
  'terminator': BuiltInKeyword.Terminator,
};

/**
 * WakeWordDetector class for detecting wake words using Porcupine Web SDK.
 *
 * @example
 * ```typescript
 * const detector = new WakeWordDetector({
 *   accessKey: 'your-picovoice-access-key',
 *   sensitivity: 0.5,
 * });
 *
 * detector.onEvent((event) => {
 *   if (event.type === 'detected') {
 *     console.log('Wake word detected:', event.keyword);
 *   }
 * });
 *
 * await detector.start('porcupine');
 * // ... later
 * await detector.stop();
 * ```
 */
export class WakeWordDetector {
  private porcupine: PorcupineWorker | null = null;
  private isRunning = false;
  private eventCallbacks: WakeWordEventCallback[] = [];
  private options: WakeWordDetectorOptions;
  private currentKeyword: string | null = null;

  constructor(options: WakeWordDetectorOptions) {
    this.options = {
      sensitivity: 0.5,
      ...options,
    };
  }

  /**
   * Register a callback for wake word events.
   * @param callback Function to call when events occur
   * @returns Unsubscribe function
   */
  onEvent(callback: WakeWordEventCallback): () => void {
    this.eventCallbacks.push(callback);
    return () => {
      const index = this.eventCallbacks.indexOf(callback);
      if (index !== -1) {
        this.eventCallbacks.splice(index, 1);
      }
    };
  }

  /**
   * Emit an event to all registered callbacks.
   */
  private emit(event: WakeWordEvent): void {
    this.eventCallbacks.forEach((callback) => {
      try {
        callback(event);
      } catch (error) {
        console.error('Error in wake word event callback:', error);
      }
    });
  }

  /**
   * Get the built-in keyword enum value for a keyword string.
   */
  private getBuiltInKeyword(keyword: string): BuiltInKeyword | null {
    const normalized = keyword.toLowerCase();
    return BUILT_IN_KEYWORD_MAP[normalized] ?? null;
  }

  /**
   * Check if the browser supports wake word detection.
   */
  static isSupported(): boolean {
    return (
      typeof AudioContext !== 'undefined' &&
      typeof navigator !== 'undefined' &&
      typeof navigator.mediaDevices !== 'undefined' &&
      typeof navigator.mediaDevices.getUserMedia !== 'undefined'
    );
  }

  /**
   * Get the list of available built-in wake words.
   */
  static getAvailableKeywords(): string[] {
    return Object.keys(BUILT_IN_KEYWORD_MAP);
  }

  /**
   * Start wake word detection.
   * @param keyword The wake word to detect (e.g., 'porcupine', 'computer', 'jarvis')
   * @throws WakeWordError if initialization fails
   */
  async start(keyword: string): Promise<void> {
    if (this.isRunning) {
      console.warn('WakeWordDetector is already running');
      return;
    }

    // Check browser support
    if (!WakeWordDetector.isSupported()) {
      const error: WakeWordError = {
        code: 'not_supported',
        message: 'Wake word detection is not supported in this browser',
      };
      this.emit({ type: 'error', error });
      throw error;
    }

    // Validate access key
    if (!this.options.accessKey) {
      const error: WakeWordError = {
        code: 'init_failed',
        message: 'Picovoice access key is required. Get one at console.picovoice.ai',
      };
      this.emit({ type: 'error', error });
      throw error;
    }

    // Get the built-in keyword
    const builtInKeyword = this.getBuiltInKeyword(keyword);
    if (!builtInKeyword) {
      const error: WakeWordError = {
        code: 'init_failed',
        message: `Unknown keyword "${keyword}". Available keywords: ${WakeWordDetector.getAvailableKeywords().join(', ')}`,
      };
      this.emit({ type: 'error', error });
      throw error;
    }

    try {
      console.log('[WakeWordDetector] Creating Porcupine with keyword:', builtInKeyword);

      // Create detection callback
      const keywordDetectionCallback = (detection: { label: string; index: number }) => {
        console.log('[WakeWordDetector] Wake word detected!', detection);
        this.emit({
          type: 'detected',
          keyword: detection.label,
          timestamp: Date.now(),
        });
      };

      // Build model config - Porcupine requires model files
      // publicPath should be the full path to the .pv model file
      const model: PorcupineModel = {
        publicPath: '/porcupine/porcupine_params.pv',
      };
      if (this.options.modelPublicPath) {
        model.publicPath = this.options.modelPublicPath;
      } else if (this.options.modelBase64) {
        model.base64 = this.options.modelBase64;
      }
      console.log('[WakeWordDetector] Using model path:', model.publicPath || 'base64');

      // Build options
      const options: PorcupineOptions = {
        processErrorCallback: (porcupineError) => {
          console.error('[WakeWordDetector] Porcupine processing error:', porcupineError);
          this.emit({
            type: 'error',
            error: {
              code: 'runtime_error',
              message: porcupineError.message || 'Unknown Porcupine error',
            },
          });
        },
      };

      console.log('[WakeWordDetector] Calling PorcupineWorker.create...');
      // Create Porcupine worker with built-in keyword
      this.porcupine = await PorcupineWorker.create(
        this.options.accessKey,
        [builtInKeyword],
        keywordDetectionCallback,
        model,
        options
      );
      console.log('[WakeWordDetector] Porcupine created, subscribing to WebVoiceProcessor...');

      // Subscribe to WebVoiceProcessor for microphone input
      await WebVoiceProcessor.subscribe(this.porcupine);
      console.log('[WakeWordDetector] Successfully subscribed to microphone!');

      this.isRunning = true;
      this.currentKeyword = keyword;
      this.emit({ type: 'started' });
    } catch (error) {
      console.error('[WakeWordDetector] Initialization error:', error);

      // Handle specific error types
      if (error instanceof Error) {
        console.error('[WakeWordDetector] Error name:', error.name, 'message:', error.message);
        if (error.name === 'NotAllowedError' || error.message.includes('permission')) {
          const wakeWordError: WakeWordError = {
            code: 'permission_denied',
            message: 'Microphone permission was denied. Please allow microphone access to use wake word detection.',
            cause: error,
          };
          this.emit({ type: 'error', error: wakeWordError });
          throw wakeWordError;
        }
      }

      // Extract message from various error formats
      let errorMessage = 'Failed to initialize wake word detection';
      if (error instanceof Error) {
        errorMessage = error.message;
      } else if (typeof error === 'object' && error !== null) {
        errorMessage = (error as Record<string, unknown>).message as string ||
                      (error as Record<string, unknown>).error as string ||
                      JSON.stringify(error);
      }
      console.error('[WakeWordDetector] Final error message:', errorMessage);

      const wakeWordError: WakeWordError = {
        code: 'init_failed',
        message: errorMessage,
        cause: error,
      };
      this.emit({ type: 'error', error: wakeWordError });
      throw wakeWordError;
    }
  }

  /**
   * Stop wake word detection and release resources.
   */
  async stop(): Promise<void> {
    if (!this.isRunning || !this.porcupine) {
      return;
    }

    try {
      // Unsubscribe from WebVoiceProcessor
      await WebVoiceProcessor.unsubscribe(this.porcupine);

      // Release and terminate the worker
      await this.porcupine.release();
      this.porcupine.terminate();
    } catch (error) {
      console.error('Error stopping wake word detection:', error);
    } finally {
      this.porcupine = null;
      this.isRunning = false;
      this.currentKeyword = null;
      this.emit({ type: 'stopped' });
    }
  }

  /**
   * Check if wake word detection is currently running.
   */
  getIsRunning(): boolean {
    return this.isRunning;
  }

  /**
   * Get the currently active keyword.
   */
  getCurrentKeyword(): string | null {
    return this.currentKeyword;
  }

  /**
   * Clean up all resources. Call this when the detector is no longer needed.
   */
  async dispose(): Promise<void> {
    await this.stop();
    this.eventCallbacks = [];
  }
}
