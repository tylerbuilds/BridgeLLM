import { useState, useCallback, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { MessageList } from './MessageList';
import { ConnectorForm } from './ConnectorForm';
import { useAssistantStore, type ConnectorConfig } from '../stores/assistant';
import { createConnector, type AssistantConnector } from '../connectors';
import { useWakeWord } from '../hooks/useWakeWord';
import { useNativeWakeWord } from '../hooks/useNativeWakeWord';
import { clsx } from 'clsx';

// Check if we're in Tauri
function checkIsTauri(): boolean {
  return typeof window !== 'undefined' && ('__TAURI__' in window || '__TAURI_INTERNALS__' in window);
}

// Toast notification system
interface Toast {
  id: string;
  message: string;
  type: 'success' | 'error' | 'info';
}

function useToast() {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const timeoutIds = useRef<Map<string, NodeJS.Timeout>>(new Map());

  // Cleanup all timeouts on unmount
  useEffect(() => {
    return () => {
      timeoutIds.current.forEach(id => clearTimeout(id));
    };
  }, []);

  const addToast = useCallback((message: string, type: Toast['type'] = 'info') => {
    const id = crypto.randomUUID();
    setToasts(prev => [...prev, { id, message, type }]);
    const timeoutId = setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
      timeoutIds.current.delete(id);
    }, 3000);
    timeoutIds.current.set(id, timeoutId);
  }, []);

  return { toasts, addToast };
}

// Audio player for Kokoro TTS
function useAudioPlayer() {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioQueueRef = useRef<string[]>([]);
  const isPlayingRef = useRef(false);

  const playNext = useCallback(() => {
    if (audioQueueRef.current.length === 0) {
      isPlayingRef.current = false;
      return;
    }

    isPlayingRef.current = true;
    const audioData = audioQueueRef.current.shift()!;

    try {
      // Handle both base64 data and URLs
      const src = audioData.startsWith('data:') || audioData.startsWith('http')
        ? audioData
        : `data:audio/wav;base64,${audioData}`;

      if (!audioRef.current) {
        audioRef.current = new Audio();
        audioRef.current.onended = playNext;
        audioRef.current.onerror = () => {
          console.error('Audio playback error');
          playNext();
        };
      }

      audioRef.current.src = src;
      audioRef.current.play().catch(() => playNext());
    } catch {
      playNext();
    }
  }, []);

  const playAudio = useCallback((audioData: string) => {
    audioQueueRef.current.push(audioData);
    if (!isPlayingRef.current) {
      playNext();
    }
  }, [playNext]);

  const stop = useCallback(() => {
    audioQueueRef.current = [];
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    isPlayingRef.current = false;
  }, []);

  const isPlaying = useCallback(() => isPlayingRef.current, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      audioRef.current?.pause();
    };
  }, []);

  return { playAudio, stop, isPlaying };
}

// Sound effects hook
function useSoundEffects(enabled: boolean) {
  const audioContextRef = useRef<AudioContext | null>(null);

  // Cleanup AudioContext on unmount
  useEffect(() => {
    return () => {
      audioContextRef.current?.close();
    };
  }, []);

  const playSound = useCallback((frequency: number, duration: number, type: OscillatorType = 'sine') => {
    if (!enabled) return;
    try {
      if (!audioContextRef.current) {
        audioContextRef.current = new AudioContext();
      }
      const ctx = audioContextRef.current;
      const oscillator = ctx.createOscillator();
      const gainNode = ctx.createGain();

      oscillator.connect(gainNode);
      gainNode.connect(ctx.destination);

      oscillator.frequency.value = frequency;
      oscillator.type = type;
      gainNode.gain.setValueAtTime(0.1, ctx.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + duration);

      oscillator.start(ctx.currentTime);
      oscillator.stop(ctx.currentTime + duration);
    } catch {
      // Audio not available
    }
  }, [enabled]);

  const playSend = useCallback(() => playSound(800, 0.1, 'square'), [playSound]);
  const playReceive = useCallback(() => playSound(600, 0.15, 'sine'), [playSound]);
  const playWakeWord = useCallback(() => {
    playSound(400, 0.1, 'sine');
    setTimeout(() => playSound(600, 0.1, 'sine'), 100);
  }, [playSound]);

  return { playSend, playReceive, playWakeWord };
}

export function AssistantWindow() {
  const {
    status,
    setStatus,
    messages,
    addMessage,
    connected,
    setConnected,
    getActiveConnector,
    view,
    setView,
    settings,
    clearMessages,
  } = useAssistantStore();

  const [inputValue, setInputValue] = useState('');
  const [streamingContent, setStreamingContent] = useState('');
  const streamingContentRef = useRef('');
  const streamingUpdateTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const connectorRef = useRef<AssistantConnector | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const processingTranscriptionRef = useRef(false);
  const lastMessageRef = useRef<string | null>(null);
  const lastTranscriptionRef = useRef<{ text: string; timestamp: number } | null>(null);

  const [isTauri, setIsTauri] = useState(false);
  const { toasts, addToast } = useToast();
  const sounds = useSoundEffects(settings.soundEnabled ?? true);
  const audioPlayer = useAudioPlayer();
  const receivedAudioRef = useRef(false); // Track if backend sent audio (Kokoro)

  useEffect(() => {
    setIsTauri(checkIsTauri());
  }, []);

  // Apply theme to body
  useEffect(() => {
    document.body.setAttribute('data-theme', settings.theme);
  }, [settings.theme]);

  // Global keyboard shortcuts - use ref to avoid stale closure
  const handleSendMessageRef = useRef<() => void>(() => {});

  // Global keyboard shortcuts
  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      // Escape - clear input or cancel
      if (e.key === 'Escape') {
        if (inputValue) {
          setInputValue('');
        } else if (status === 'listening') {
          setStatus('idle');
        }
      }
      // Ctrl+Enter - send (when input focused)
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        handleSendMessageRef.current();
      }
    };

    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, [inputValue, status, setStatus]);

  const hasWakeWordKey = !!import.meta.env.VITE_PICOVOICE_ACCESS_KEY;
  const shouldEnableNativeWakeWord = settings.wakeWordEnabled;
  const shouldEnableBrowserWakeWord = settings.wakeWordEnabled && hasWakeWordKey;

  const handleWakeWordDetected = useCallback(() => {
    if (status === 'idle') {
      sounds.playWakeWord();
      setStatus('listening');
      inputRef.current?.focus();
    }
  }, [status, setStatus, sounds]);

  const handleTranscriptionComplete = useCallback(async (text: string) => {
    if (processingTranscriptionRef.current) return;
    if (!text.trim() || !connectorRef.current || !connected) {
      setStatus('idle');
      return;
    }

    // Prevent duplicate transcriptions (same text within 2 seconds)
    const now = Date.now();
    const lastTrans = lastTranscriptionRef.current;
    if (lastTrans && lastTrans.text === text.trim() && (now - lastTrans.timestamp) < 2000) {
      console.log('[AssistantWindow] Ignoring duplicate transcription:', text);
      return;
    }
    lastTranscriptionRef.current = { text: text.trim(), timestamp: now };

    processingTranscriptionRef.current = true;
    streamingContentRef.current = '';
    setStreamingContent('');
    lastMessageRef.current = text;
    sounds.playSend();
    addMessage({ role: 'user', content: text });
    setStatus('thinking');
    try {
      await connectorRef.current.sendMessage(text);
    } catch (error) {
      console.error(error);
      setStatus('error');
      addToast('Transmission failed', 'error');
      addMessage({ role: 'assistant', content: 'Error: Transmission Failed.' });
    } finally {
      setTimeout(() => { processingTranscriptionRef.current = false; }, 500);
    }
  }, [connected, addMessage, setStatus, sounds, addToast]);

  const handleVoiceCaptureCancelled = useCallback(() => {
    setStatus('idle');
  }, [setStatus]);

  const nativeWakeWord = useNativeWakeWord({
    onWakeWordDetected: isTauri && shouldEnableNativeWakeWord ? handleWakeWordDetected : undefined,
    onTranscriptionComplete: isTauri && shouldEnableNativeWakeWord ? handleTranscriptionComplete : undefined,
    onVoiceCaptureCancelled: isTauri && shouldEnableNativeWakeWord ? handleVoiceCaptureCancelled : undefined,
  });

  useWakeWord({
    onWakeWordDetected: !isTauri && shouldEnableBrowserWakeWord ? handleWakeWordDetected : undefined,
  });

  // Stop all voice activity (capture, playback, TTS)
  const handleStop = useCallback(() => {
    console.log('[AssistantWindow] Stop button pressed - stopping all voice activity');

    // Stop native voice capture
    if (isTauri && nativeWakeWord.isCapturing) {
      nativeWakeWord.stop();
    }

    // Stop audio playback (Kokoro TTS)
    audioPlayer.stop();

    // Stop Web Speech TTS
    if (window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }

    // Reset status
    setStatus('idle');
  }, [isTauri, nativeWakeWord, audioPlayer, setStatus]);

  // Voice output using Web Speech API
  const speakRef = useRef<((text: string) => void) | undefined>(undefined);
  speakRef.current = (text: string) => {
    if (!settings.voiceOutputEnabled || !window.speechSynthesis) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 1.0;
    utterance.pitch = 1.0;
    const voices = window.speechSynthesis.getVoices();
    const britishVoice = voices.find(v => v.lang.includes('en-GB')) || voices.find(v => v.lang.includes('en'));
    if (britishVoice) utterance.voice = britishVoice;
    setStatus('speaking');
    utterance.onend = () => { setStatus('idle'); nativeWakeWord.continueConversation?.(); };
    utterance.onerror = () => setStatus('idle');
    window.speechSynthesis.speak(utterance);
  };

  // Reconnection Logic with toast notifications
  const activeConfig = getActiveConnector();
  const reconnectAttemptRef = useRef(0);
  const reconnectTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const wasConnectedRef = useRef(false);

  useEffect(() => {
    if (!activeConfig) {
      setConnected(false);
      return;
    }
    const initConnector = async (isRetry = false) => {
      try {
        if (connectorRef.current) await connectorRef.current.disconnect();
        const connector = await createConnector(activeConfig);

        connector.setEventHandlers({
          onConnect: () => {
            setConnected(true);
            reconnectAttemptRef.current = 0;
            if (wasConnectedRef.current === false) {
              addToast(`Connected to ${activeConfig.name}`, 'success');
            } else {
              addToast('Reconnected', 'success');
            }
            wasConnectedRef.current = true;
          },
          onDisconnect: () => {
            setConnected(false);
            if (wasConnectedRef.current) {
              addToast('Connection lost', 'error');
            }
            if (activeConfig.auth?.token && reconnectAttemptRef.current < 5) {
              addToast(`Reconnecting... (${reconnectAttemptRef.current + 1}/5)`, 'info');
              reconnectTimeoutRef.current = setTimeout(() => {
                reconnectAttemptRef.current++;
                initConnector(true);
              }, 5000);
            }
          },
          onError: (err) => { console.error(err); if(!isRetry) setStatus('error'); },
        });

        // Register audio callback for Kokoro TTS (if connector supports it)
        if (connector.onAudio) {
          connector.onAudio((audioData, done) => {
            if (settings.voiceOutputEnabled && audioData) {
              receivedAudioRef.current = true;
              setStatus('speaking');
              audioPlayer.playAudio(audioData);

              if (done) {
                // Wait for audio to finish before continuing conversation
                // Max 60 seconds (600 retries * 100ms) to prevent infinite loop
                let audioCheckRetries = 0;
                const maxAudioCheckRetries = 600;
                const checkAudioDone = () => {
                  if (!audioPlayer.isPlaying() || audioCheckRetries >= maxAudioCheckRetries) {
                    setStatus('idle');
                    nativeWakeWord.continueConversation?.();
                  } else {
                    audioCheckRetries++;
                    setTimeout(checkAudioDone, 100);
                  }
                };
                setTimeout(checkAudioDone, 100);
              }
            }
          });
        }

        connector.onChunk((chunk, done) => {
          if (done) {
            const finalContent = streamingContentRef.current + (chunk || '');
            if (finalContent) {
              sounds.playReceive();
              addMessage({ role: 'assistant', content: finalContent });

              // Use Web Speech API only if backend didn't send Kokoro audio
              if (settings.voiceOutputEnabled && !receivedAudioRef.current && window.speechSynthesis) {
                speakRef.current?.(finalContent);
              } else if (!receivedAudioRef.current) {
                // No voice output, just go idle
                setStatus('idle');
                nativeWakeWord.continueConversation?.();
              }
              // If receivedAudioRef is true, audio callback handles status
            } else {
              setStatus('idle');
            }
            streamingContentRef.current = '';
            setStreamingContent('');
            receivedAudioRef.current = false; // Reset for next message
          } else {
            streamingContentRef.current += chunk;
            // Debounce streaming updates to reduce re-renders (update every 50ms max)
            if (!streamingUpdateTimeoutRef.current) {
              streamingUpdateTimeoutRef.current = setTimeout(() => {
                setStreamingContent(streamingContentRef.current);
                streamingUpdateTimeoutRef.current = null;
              }, 50);
            }
          }
        });
        await connector.connect();
        connectorRef.current = connector;
      } catch (error) {
        console.error(error);
        if (!isRetry) {
          setStatus('error');
          addToast('Connection failed', 'error');
        }
      }
    };
    initConnector();
    return () => {
      if(reconnectTimeoutRef.current) clearTimeout(reconnectTimeoutRef.current);
      if(streamingUpdateTimeoutRef.current) clearTimeout(streamingUpdateTimeoutRef.current);
      connectorRef.current?.disconnect();
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeConfig?.id, activeConfig?.name, activeConfig?.auth?.token]);

  const handleSendMessage = useCallback(async () => {
    const text = inputValue.trim();
    if (!text || !connectorRef.current || !connected) return;
    streamingContentRef.current = '';
    setStreamingContent('');
    setInputValue('');
    lastMessageRef.current = text;
    sounds.playSend();
    addMessage({ role: 'user', content: text });
    setStatus('thinking');
    try {
      await connectorRef.current.sendMessage(text);
    } catch (error) {
      setStatus('error');
      addToast('Send failed', 'error');
      addMessage({ role: 'assistant', content: 'Error: Transmission Failed.' });
    }
  }, [inputValue, connected, addMessage, setStatus, sounds, addToast]);

  // Keep ref in sync for keyboard shortcut
  useEffect(() => {
    handleSendMessageRef.current = handleSendMessage;
  }, [handleSendMessage]);

  // Regenerate last message (messageId available for future use with specific message regeneration)
  const handleRegenerate = useCallback(async (_messageId: string) => {
    if (!lastMessageRef.current || !connectorRef.current || !connected) return;
    setStatus('thinking');
    sounds.playSend();
    try {
      await connectorRef.current.sendMessage(lastMessageRef.current);
    } catch (error) {
      setStatus('error');
      addToast('Regenerate failed', 'error');
    }
  }, [connected, setStatus, sounds, addToast]);

  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  }, [handleSendMessage]);

  return (
    <div className="h-screen w-screen bg-[var(--color-bg-base)] p-1 sm:p-2 flex flex-col gap-1 sm:gap-2 font-[family-name:var(--font-main)] text-[var(--color-text-main)] overflow-hidden selection:bg-[var(--color-accent)] selection:text-black">

      {/* Toast Notifications */}
      <div className="toast-container">
        <AnimatePresence>
          {toasts.map(toast => (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, x: 50 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 50 }}
              className={clsx('toast', `toast-${toast.type}`)}
            >
              {toast.message}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {/* Conversation Mode Indicator */}
      {nativeWakeWord.isInConversation && (
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="absolute top-2 left-1/2 -translate-x-1/2 z-50 conversation-indicator"
        >
          <span className="w-2 h-2 bg-current rounded-full animate-pulse" />
          CONVERSATION MODE
        </motion.div>
      )}

      {/* Main Container: Sidebar + Chat */}
      <div className="flex-1 flex gap-1 sm:gap-2 min-h-0">

        {/* Sidebar: Playlist/History - hidden on small screens */}
        <div className="hidden md:flex w-48 lg:w-64 flex-col winamp-window shrink-0">
          <TitleBar title="SYSTEM LOG" active={true} />
          <div className="flex-1 overflow-y-auto p-1 winamp-inset m-1">
             <div className="text-sm space-y-1">
                <div className="cursor-pointer hover:bg-[var(--color-accent)] hover:text-black px-1 truncate">01. {activeConfig?.name || 'Local'}</div>
                <div className="text-xs opacity-50 px-1 mt-2 border-t border-dashed border-[var(--color-border-light)] pt-1">
                  {messages.length} messages
                </div>
             </div>
          </div>
          <div className="h-7 flex justify-between px-2 items-center text-sm bg-[var(--color-border-dark)] border-t border-[var(--color-border-light)] text-[var(--color-text-muted)]">
             <button onClick={() => setView('settings')} className="hover:text-[var(--color-text-main)]">[ OPTS ]</button>
             <button onClick={() => clearMessages()} className="hover:text-red-500 text-xs">[ CLR ]</button>
          </div>
        </div>

        {/* Main Window: Chat */}
        <div className="flex-1 flex flex-col winamp-window min-w-0">
          <TitleBar title={`MAIN VISUALIZATION - ${activeConfig?.name?.toUpperCase() || 'OFFLINE'}`} active={view === 'main'} />

          {view === 'main' ? (
            <div className="flex-1 relative m-1 winamp-inset flex flex-col overflow-hidden">
                <div className="flex-1 overflow-hidden">
                    <MessageList
                      messages={messages}
                      isThinking={status === 'thinking'}
                      onRegenerate={handleRegenerate}
                    />
                </div>
                {/* Streaming Preview */}
                {streamingContent && (
                    <div className="p-3 border-t border-[var(--color-accent)] bg-[var(--color-bg-inset)] text-[var(--color-text-main)] text-sm crt-text">
                        {streamingContent}
                        <span className="inline-block w-2 h-4 bg-[var(--color-accent)] animate-pulse ml-1"/>
                    </div>
                )}
            </div>
          ) : (
            <div className="flex-1 m-1 winamp-inset overflow-y-auto bg-[var(--color-bg-base)]">
                 <SettingsView onBack={() => setView('main')} />
            </div>
          )}
        </div>
      </div>

      {/* Control Deck: Input */}
      <div className="min-h-[80px] sm:min-h-[96px] winamp-window flex flex-col shrink-0">
        <TitleBar title="CONTROLS" active={true} />

        <div className="flex-1 p-1 sm:p-2 flex gap-2 sm:gap-4 items-center overflow-hidden">
            {/* Status Display */}
            <div className="hidden sm:flex w-28 lg:w-36 h-full bg-[var(--color-bg-inset)] border border-[var(--color-border-light)] p-1 sm:p-2 flex-col justify-center gap-1 text-[var(--color-text-secondary)] shrink-0">
                 <div className="flex justify-between text-xs sm:text-sm">
                    <span>STAT:</span>
                    <span className={connected ? "text-[var(--color-text-main)]" : "text-red-500"}>{connected ? "ON" : "OFF"}</span>
                 </div>
                 <div className="flex justify-between text-xs sm:text-sm">
                    <span>MODE:</span>
                    <span className="truncate max-w-[60px]">{status.toUpperCase()}</span>
                 </div>
                 <div className="h-2 w-full bg-[var(--color-border-dark)] mt-1 relative overflow-hidden">
                    {(status === 'listening' || status === 'thinking' || status === 'speaking') && (
                        <div className="absolute inset-y-0 left-0 bg-[var(--color-accent)] w-full animate-pulse opacity-50"/>
                    )}
                 </div>
            </div>

            {/* Mobile status indicator */}
            <div className="sm:hidden w-8 h-8 flex items-center justify-center shrink-0">
                <div className={clsx(
                    "w-3 h-3 rounded-full",
                    connected ? "bg-[var(--color-accent)]" : "bg-red-500",
                    (status === 'listening' || status === 'thinking' || status === 'speaking') && "animate-pulse"
                )} />
            </div>

            {/* Input Field */}
            <div className="flex-1 h-full flex flex-col justify-center gap-1 min-w-0">
                <div className="hidden sm:flex text-xs sm:text-sm text-[var(--color-text-secondary)] justify-between">
                    <span>INPUT {nativeWakeWord.isInConversation && '(CONV)'}</span>
                    <span className="text-[10px] opacity-50">Ctrl+Enter | Esc</span>
                </div>
                <input
                    ref={inputRef}
                    type="text"
                    value={inputValue}
                    onChange={(e) => setInputValue(e.target.value)}
                    onKeyDown={handleKeyDown}
                    disabled={!connected || status === 'thinking'}
                    className="w-full h-8 sm:h-10 bg-[var(--color-bg-inset)] border border-[var(--color-border-light)] text-[var(--color-text-main)] font-[family-name:var(--font-main)] px-2 sm:px-3 focus:outline-none focus:border-[var(--color-accent)] disabled:opacity-50 text-sm sm:text-base placeholder-[var(--color-text-muted)]"
                    placeholder={connected ? "Type..." : "Offline..."}
                />
            </div>

            {/* Buttons */}
            <div className="flex gap-1 h-full items-center shrink-0">
                 <WinampButton
                    label="SEND"
                    icon=">"
                    primary
                    onClick={handleSendMessage}
                    disabled={!inputValue.trim() || !connected}
                 />
                 <div className="hidden sm:flex gap-1">
                     <WinampButton
                        label="STOP"
                        icon="■"
                        onClick={handleStop}
                     />
                     <WinampButton
                        label="MIC"
                        icon={status === 'listening' ? "ON" : "MIC"}
                        active={status === 'listening'}
                        onClick={() => setStatus(status === 'listening' ? 'idle' : 'listening')}
                     />
                 </div>
                 <button
                    onClick={() => setView(view === 'settings' ? 'main' : 'settings')}
                    className="md:hidden w-8 h-8 flex items-center justify-center border border-[var(--color-border-light)] bg-[var(--color-bg-inset)] text-[var(--color-text-main)]"
                 >
                    {view === 'settings' ? 'X' : '⚙'}
                 </button>
            </div>
        </div>
      </div>
    </div>
  );
}

function TitleBar({ title, active }: { title: string; active?: boolean }) {
    return (
        <div className={clsx("winamp-titlebar", active && "winamp-titlebar-active")}>
            <div className="flex items-center gap-1">
                <div className="w-2 h-2 bg-[var(--color-border-light)] border border-black shadow-inner"/>
                <span className="truncate">{title}</span>
            </div>
            <div className="flex gap-0.5">
                <div className="w-3 h-3 bg-[var(--color-border-light)] border border-white border-b-black border-r-black flex items-center justify-center text-[8px] text-black font-bold cursor-pointer hover:bg-[#888]">_</div>
                <div className="w-3 h-3 bg-[var(--color-border-light)] border border-white border-b-black border-r-black flex items-center justify-center text-[8px] text-black font-bold cursor-pointer hover:bg-[#888]">X</div>
            </div>
        </div>
    );
}

interface WinampButtonProps {
  label: string;
  icon: string;
  primary?: boolean;
  active?: boolean;
  disabled?: boolean;
  onClick?: () => void;
}

function WinampButton({ label, icon, primary, active, disabled, onClick }: WinampButtonProps) {
    return (
        <button
            onClick={onClick}
            disabled={disabled}
            className={clsx(
                "h-8 sm:h-10 min-w-[32px] sm:min-w-[40px] px-2 sm:px-3 flex flex-col items-center justify-center border border-b-black border-r-black border-t-white border-l-white bg-gradient-to-b from-[var(--color-border-light)] to-[var(--color-border-dark)] active:border-t-black active:border-l-black active:border-b-white active:border-r-white",
                primary && "w-10 sm:w-14",
                active && "bg-gradient-to-b from-[var(--color-accent)] to-[var(--color-accent-dim)] border-t-black border-l-black",
                disabled && "opacity-50 cursor-not-allowed"
            )}
        >
            <span className={clsx("text-[10px] sm:text-xs leading-none mb-0.5 hidden sm:block", active ? "text-black" : "text-[#aaa]")}>{label}</span>
            <span className={clsx("font-bold text-xs sm:text-sm leading-none", active ? "text-black" : "text-[#fff]")}>{icon}</span>
        </button>
    );
}

function SettingsView({ onBack }: { onBack: () => void }) {
  const {
    connectors,
    settings,
    updateSettings,
    addConnector,
    updateConnector,
    removeConnector,
    setDefaultConnector,
  } = useAssistantStore();

  const [showForm, setShowForm] = useState(false);
  const [editingConnector, setEditingConnector] = useState<ConnectorConfig | null>(null);

  const handleAddConnector = (config: Omit<ConnectorConfig, 'id'>) => {
    addConnector({ ...config, id: crypto.randomUUID() });
    setShowForm(false);
  };

  const handleUpdateConnector = (config: Omit<ConnectorConfig, 'id'> & { id?: string }) => {
    if (config.id) updateConnector(config.id, config);
    setEditingConnector(null);
  };

  const handleDeleteConnector = (id: string) => {
    if (confirm('Are you sure?')) removeConnector(id);
  };

  if (showForm || editingConnector) {
    return (
      <div className="p-4">
        <ConnectorForm
          connector={editingConnector || undefined}
          onSave={editingConnector ? handleUpdateConnector : handleAddConnector}
          onCancel={() => { setShowForm(false); setEditingConnector(null); }}
        />
      </div>
    );
  }

  return (
    <div className="p-4 text-[var(--color-text-main)] font-[family-name:var(--font-main)] space-y-4">
      <h2 className="text-lg border-b border-[var(--color-accent)] pb-2 mb-4">CONFIG.SYS</h2>

      <div className="space-y-4">
        {/* Theme Selector */}
        <div className="flex items-center gap-2">
             <span className="w-32 text-xs">SKIN SELECT:</span>
             <select
                value={settings.theme}
                onChange={(e) => updateSettings({ theme: e.target.value as any })}
                className="bg-[var(--color-bg-inset)] text-[var(--color-text-main)] border border-[var(--color-border-light)] text-xs p-1"
             >
                <option value="winamp">DEFAULT (2000s)</option>
                <option value="mainframe_70s">MAINFRAME (70s)</option>
                <option value="homebrew_80s">HOMEBREW (80s)</option>
                <option value="desktop_90s">DESKTOP (90s)</option>
                <option value="modern_10s">CLEAN (10s)</option>
                <option value="futuristic_20s">GLASS (20s)</option>
             </select>
        </div>

        <div className="flex items-center gap-2">
             <span className="w-32 text-xs">WAKE_WORD:</span>
             <button
                onClick={() => updateSettings({ wakeWordEnabled: !settings.wakeWordEnabled })}
                className={clsx("w-4 h-4 border", settings.wakeWordEnabled ? "bg-[var(--color-accent)]" : "bg-[var(--color-bg-inset)]")}
             />
             <span className="text-xs">{settings.wakeWordEnabled ? "ENABLED" : "DISABLED"}</span>
        </div>

        <div className="flex items-center gap-2">
             <span className="w-32 text-xs">VOICE_OUT:</span>
             <button
                onClick={() => updateSettings({ voiceOutputEnabled: !settings.voiceOutputEnabled })}
                className={clsx("w-4 h-4 border", settings.voiceOutputEnabled ? "bg-[var(--color-accent)]" : "bg-[var(--color-bg-inset)]")}
             />
             <span className="text-xs">{settings.voiceOutputEnabled ? "ENABLED" : "DISABLED"}</span>
        </div>

        <div className="flex items-center gap-2">
             <span className="w-32 text-xs">SOUNDS:</span>
             <button
                onClick={() => updateSettings({ soundEnabled: !(settings.soundEnabled ?? true) })}
                className={clsx("w-4 h-4 border", (settings.soundEnabled ?? true) ? "bg-[var(--color-accent)]" : "bg-[var(--color-bg-inset)]")}
             />
             <span className="text-xs">{(settings.soundEnabled ?? true) ? "ENABLED" : "DISABLED"}</span>
        </div>

        <div className="flex items-center gap-2">
             <span className="w-32 text-xs">HOTKEY:</span>
             <span className="bg-[var(--color-bg-base)] px-2 py-1 text-xs border border-[var(--color-border-light)]">{settings.hotkey}</span>
        </div>

        <div className="border border-[var(--color-border-light)] p-2 mt-4">
            <div className="text-xs bg-[var(--color-bg-base)] -mt-4 px-1 inline-block mb-2">CONNECTORS</div>
            {connectors.map(c => (
                <div key={c.id} className="text-xs flex justify-between hover:bg-[var(--color-bg-base)] p-1 items-center">
                    <div className="cursor-pointer flex-1" onClick={() => setEditingConnector(c)}>
                        <span>{c.name}</span>
                        {c.isDefault && <span className="ml-2 text-[8px] bg-[var(--color-accent)] text-black px-1">DEF</span>}
                    </div>
                    <div className="flex gap-2">
                        {!c.isDefault && (
                             <button onClick={() => setDefaultConnector(c.id)} className="text-[8px] hover:text-white">[SET DEF]</button>
                        )}
                        <button onClick={() => handleDeleteConnector(c.id)} className="text-[8px] text-red-500 hover:text-red-400">[DEL]</button>
                    </div>
                </div>
            ))}
        </div>

        <div className="flex gap-2">
             <button
                onClick={() => setShowForm(true)}
                className="flex-1 py-1 border border-[var(--color-accent)] border-dashed hover:bg-[var(--color-bg-inset)] text-xs"
             >
                + ADD MODULE
             </button>
        </div>

        <button onClick={onBack} className="mt-4 px-4 py-1 border border-[var(--color-accent)] hover:bg-[var(--color-accent)] hover:text-black">
            [ EXIT SETUP ]
        </button>
      </div>
    </div>
  );
}
