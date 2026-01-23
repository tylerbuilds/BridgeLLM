import { useState, useCallback, useRef, useEffect } from 'react';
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
  } = useAssistantStore();

  const [inputValue, setInputValue] = useState('');
  const [streamingContent, setStreamingContent] = useState('');
  const streamingContentRef = useRef('');
  const connectorRef = useRef<AssistantConnector | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const processingTranscriptionRef = useRef(false);

  const [isTauri, setIsTauri] = useState(false);
  useEffect(() => {
    setIsTauri(checkIsTauri());
  }, []);

  // Apply theme to body to handle global scrollbars and background
  useEffect(() => {
    document.body.setAttribute('data-theme', settings.theme);
  }, [settings.theme]);

  const hasWakeWordKey = !!import.meta.env.VITE_PICOVOICE_ACCESS_KEY;
  const shouldEnableNativeWakeWord = settings.wakeWordEnabled;
  const shouldEnableBrowserWakeWord = settings.wakeWordEnabled && hasWakeWordKey;

  const handleWakeWordDetected = useCallback(() => {
    if (status === 'idle') {
      setStatus('listening');
      inputRef.current?.focus();
    }
  }, [status, setStatus]);

  const handleTranscriptionComplete = useCallback(async (text: string) => {
    if (processingTranscriptionRef.current) return;
    if (!text.trim() || !connectorRef.current || !connected) {
      setStatus('idle');
      return;
    }
    processingTranscriptionRef.current = true;
    streamingContentRef.current = '';
    setStreamingContent('');
    addMessage({ role: 'user', content: text });
    setStatus('thinking');
    try {
      await connectorRef.current.sendMessage(text);
    } catch (error) {
      console.error(error);
      setStatus('error');
      addMessage({ role: 'assistant', content: 'Error: Transmission Failed.' });
    } finally {
      setTimeout(() => { processingTranscriptionRef.current = false; }, 500);
    }
  }, [connected, addMessage, setStatus]);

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

  // Voice output using Web Speech API (British English preferred)
  const speakRef = useRef<(text: string) => void>();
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

  // Reconnection Logic
  const activeConfig = getActiveConnector();
  const reconnectAttemptRef = useRef(0);
  const reconnectTimeoutRef = useRef<NodeJS.Timeout | null>(null);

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
          onConnect: () => { setConnected(true); reconnectAttemptRef.current = 0; },
          onDisconnect: () => { 
            setConnected(false); 
            if (activeConfig.auth?.token && reconnectAttemptRef.current < 5) {
                reconnectTimeoutRef.current = setTimeout(() => {
                    reconnectAttemptRef.current++;
                    initConnector(true);
                }, 5000);
            }
          },
          onError: (err) => { console.error(err); if(!isRetry) setStatus('error'); },
        });

        connector.onChunk((chunk, done) => {
          if (done) {
            const finalContent = streamingContentRef.current + (chunk || '');
            if (finalContent) {
              addMessage({ role: 'assistant', content: finalContent });
              // Speak the response if enabled, otherwise just continue conversation
              if (settings.voiceOutputEnabled && window.speechSynthesis) {
                speakRef.current?.(finalContent);
              } else {
                setStatus('idle');
                nativeWakeWord.continueConversation?.();
              }
            } else {
              setStatus('idle');
            }
            streamingContentRef.current = '';
            setStreamingContent('');
          } else {
            streamingContentRef.current += chunk;
            setStreamingContent(streamingContentRef.current);
          }
        });
        await connector.connect();
        connectorRef.current = connector;
      } catch (error) {
        console.error(error);
        if (!isRetry) setStatus('error');
      }
    };
    initConnector();
    return () => { 
        if(reconnectTimeoutRef.current) clearTimeout(reconnectTimeoutRef.current); 
        connectorRef.current?.disconnect(); 
    };
  }, [activeConfig?.id]);

  const handleSendMessage = useCallback(async () => {
    const text = inputValue.trim();
    if (!text || !connectorRef.current || !connected) return;
    streamingContentRef.current = '';
    setStreamingContent('');
    setInputValue('');
    addMessage({ role: 'user', content: text });
    setStatus('thinking');
    try {
      await connectorRef.current.sendMessage(text);
    } catch (error) {
      setStatus('error');
      addMessage({ role: 'assistant', content: 'Error: Transmission Failed.' });
    }
  }, [inputValue, connected, addMessage, setStatus]);

  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  }, [handleSendMessage]);

  return (
    <div className="h-screen w-screen bg-[var(--color-bg-base)] p-2 flex flex-col gap-2 font-[family-name:var(--font-main)] text-[var(--color-text-main)] overflow-hidden selection:bg-[var(--color-accent)] selection:text-black">
      
      {/* Main Container: Sidebar + Chat */}
      <div className="flex-1 flex gap-2 min-h-0">
        
        {/* Sidebar: Playlist/History */}
        <div className="w-64 flex flex-col winamp-window shrink-0">
          <TitleBar title="SYSTEM LOG" active={true} />
          <div className="flex-1 overflow-y-auto p-1 winamp-inset m-1">
             {/* Placeholder List */}
             <div className="text-sm space-y-1">
                <div className="cursor-pointer hover:bg-[var(--color-accent)] hover:text-black px-1">01. {activeConfig?.name || 'Local'}</div>
                <div className="cursor-pointer hover:bg-[var(--color-accent)] hover:text-black px-1 opacity-50">02. Saved Session A</div>
                <div className="cursor-pointer hover:bg-[var(--color-accent)] hover:text-black px-1 opacity-50">03. Debug Log</div>
             </div>
          </div>
          <div className="h-7 flex justify-between px-2 items-center text-sm bg-[var(--color-border-dark)] border-t border-[var(--color-border-light)] text-[var(--color-text-muted)]">
             <button onClick={() => setView('settings')} className="hover:text-[var(--color-text-main)]">[ OPTS ]</button>
             <span>{messages.length} TRK</span>
          </div>
        </div>

        {/* Main Window: Chat */}
        <div className="flex-1 flex flex-col winamp-window min-w-0">
          <TitleBar title={`MAIN VISUALIZATION - ${activeConfig?.name?.toUpperCase() || 'OFFLINE'}`} active={view === 'main'} />
          
          {view === 'main' ? (
            <div className="flex-1 relative m-1 winamp-inset flex flex-col overflow-hidden">
                <div className="flex-1 overflow-hidden">
                    <MessageList messages={messages} isThinking={status === 'thinking'} />
                </div>
                {/* Streaming Preview Overlay */}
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
      <div className="h-24 winamp-window flex flex-col shrink-0">
        <TitleBar title="CONTROLS" active={true} />
        
        <div className="flex-1 p-2 flex gap-4 items-center">
            {/* Status Display (Bitrate styled) */}
            <div className="w-36 h-full bg-[var(--color-bg-inset)] border border-[var(--color-border-light)] p-2 flex flex-col justify-center gap-1 text-[var(--color-text-secondary)]">
                 <div className="flex justify-between text-sm">
                    <span>STAT:</span>
                    <span className={connected ? "text-[var(--color-text-main)]" : "text-red-500"}>{connected ? "ONLINE" : "OFFLN"}</span>
                 </div>
                 <div className="flex justify-between text-sm">
                    <span>MODE:</span>
                    <span>{status.toUpperCase()}</span>
                 </div>
                 <div className="h-2 w-full bg-[var(--color-border-dark)] mt-1 relative overflow-hidden">
                    {/* Fake visualizer bar */}
                    {(status === 'listening' || status === 'thinking' || status === 'speaking') && (
                        <div className="absolute inset-y-0 left-0 bg-[var(--color-accent)] w-full animate-pulse opacity-50"/>
                    )}
                 </div>
            </div>

            {/* Input Field (Seek Bar styled) */}
            <div className="flex-1 h-full flex flex-col justify-center gap-1">
                <div className="text-sm text-[var(--color-text-secondary)] flex justify-between">
                    <span>INPUT STREAM</span>
                    <span>{inputValue.length} CHARS</span>
                </div>
                <input
                    ref={inputRef}
                    type="text"
                    value={inputValue}
                    onChange={(e) => setInputValue(e.target.value)}
                    onKeyDown={handleKeyDown}
                    disabled={!connected || status === 'thinking'}
                    className="w-full h-10 bg-[var(--color-bg-inset)] border border-[var(--color-border-light)] text-[var(--color-text-main)] font-[family-name:var(--font-main)] px-3 focus:outline-none focus:border-[var(--color-accent)] disabled:opacity-50 text-base placeholder-[var(--color-text-muted)]"
                    placeholder={connected ? "Type command..." : "Waiting for connection..."}
                />
            </div>

            {/* Play/Send Buttons */}
            <div className="flex gap-1 h-full items-center pt-3">
                 <WinampButton 
                    label="PREV" 
                    icon="<<" 
                    onClick={() => {}} 
                 />
                 <WinampButton 
                    label="PLAY" 
                    icon="SEND" 
                    primary 
                    onClick={handleSendMessage} 
                    disabled={!inputValue.trim() || !connected}
                 />
                 <WinampButton 
                    label="STOP" 
                    icon="■" 
                    onClick={() => setStatus('idle')} // Manual stop
                 />
                 <WinampButton 
                    label="MIC" 
                    icon={status === 'listening' ? "ON" : "MIC"} 
                    active={status === 'listening'}
                    onClick={() => setStatus(status === 'listening' ? 'idle' : 'listening')}
                 />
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
                <span>{title}</span>
            </div>
            <div className="flex gap-0.5">
                <div className="w-3 h-3 bg-[var(--color-border-light)] border border-white border-b-black border-r-black flex items-center justify-center text-[8px] text-black font-bold cursor-pointer hover:bg-[#888]">_</div>
                <div className="w-3 h-3 bg-[var(--color-border-light)] border border-white border-b-black border-r-black flex items-center justify-center text-[8px] text-black font-bold cursor-pointer hover:bg-[#888]">X</div>
            </div>
        </div>
    );
}

function WinampButton({ label, icon, primary, active, disabled, onClick }: any) {
    return (
        <button
            onClick={onClick}
            disabled={disabled}
            className={clsx(
                "h-10 min-w-[40px] px-3 flex flex-col items-center justify-center border border-b-black border-r-black border-t-white border-l-white bg-gradient-to-b from-[var(--color-border-light)] to-[var(--color-border-dark)] active:border-t-black active:border-l-black active:border-b-white active:border-r-white",
                primary && "w-14",
                active && "bg-gradient-to-b from-[var(--color-accent)] to-[var(--color-accent-dim)] border-t-black border-l-black",
                disabled && "opacity-50 cursor-not-allowed"
            )}
        >
            <span className={clsx("text-xs leading-none mb-0.5", active ? "text-black" : "text-[#aaa]")}>{label}</span>
            <span className={clsx("font-bold text-sm leading-none", active ? "text-black" : "text-[#fff]")}>{icon}</span>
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
    setActiveConnector,
  } = useAssistantStore();

  const [showForm, setShowForm] = useState(false);
  const [editingConnector, setEditingConnector] = useState<ConnectorConfig | null>(null);

  const handleAddConnector = (config: Omit<ConnectorConfig, 'id'>) => {
    addConnector({
      ...config,
      id: crypto.randomUUID(),
    });
    setShowForm(false);
  };

  const handleUpdateConnector = (config: Omit<ConnectorConfig, 'id'> & { id?: string }) => {
    if (config.id) {
      updateConnector(config.id, config);
    }
    setEditingConnector(null);
  };

  const handleDeleteConnector = (id: string) => {
    if (confirm('Are you sure?')) removeConnector(id);
  };

  const handleSetDefault = (id: string) => {
    connectors.forEach((c) => { if (c.isDefault) updateConnector(c.id, { isDefault: false }); });
    updateConnector(id, { isDefault: true });
    setActiveConnector(id);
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
                             <button onClick={() => handleSetDefault(c.id)} className="text-[8px] hover:text-white">[SET DEF]</button>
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