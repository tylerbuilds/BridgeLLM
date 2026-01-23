import { useState, useCallback, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Orb } from './Orb';
import { MessageList } from './MessageList';
import { ConnectorForm } from './ConnectorForm';
import { useAssistantStore, type ConnectorConfig } from '../stores/assistant';
import { createConnector, type AssistantConnector } from '../connectors';
import { clsx } from 'clsx';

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
  } = useAssistantStore();

  const [inputValue, setInputValue] = useState('');
  const [streamingContent, setStreamingContent] = useState('');
  const connectorRef = useRef<AssistantConnector | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Initialize connector when active connector changes
  const activeConfig = getActiveConnector();

  useEffect(() => {
    if (!activeConfig) {
      setConnected(false);
      return;
    }

    const initConnector = async () => {
      try {
        // Cleanup previous connector
        if (connectorRef.current) {
          await connectorRef.current.disconnect();
        }

        const connector = createConnector(activeConfig);

        connector.setEventHandlers({
          onConnect: () => setConnected(true),
          onDisconnect: () => setConnected(false),
          onError: (error) => {
            console.error('Connector error:', error);
            setStatus('error');
          },
        });

        connector.onChunk((chunk, done) => {
          if (done) {
            // Add the final message
            if (streamingContent || chunk) {
              addMessage({
                role: 'assistant',
                content: streamingContent + chunk,
              });
              setStreamingContent('');
            }
            setStatus('idle');
          } else {
            setStreamingContent((prev) => prev + chunk);
          }
        });

        await connector.connect();
        connectorRef.current = connector;
      } catch (error) {
        console.error('Failed to connect:', error);
        setStatus('error');
      }
    };

    initConnector();

    return () => {
      connectorRef.current?.disconnect();
    };
  }, [activeConfig?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleSendMessage = useCallback(async () => {
    const text = inputValue.trim();
    if (!text || !connectorRef.current || !connected) return;

    setInputValue('');
    addMessage({ role: 'user', content: text });
    setStatus('thinking');

    try {
      await connectorRef.current.sendMessage(text);
    } catch (error) {
      console.error('Failed to send message:', error);
      setStatus('error');
      addMessage({
        role: 'assistant',
        content: 'Sorry, I encountered an error. Please try again.',
      });
    }
  }, [inputValue, connected, addMessage, setStatus]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        handleSendMessage();
      }
    },
    [handleSendMessage]
  );

  const handleOrbClick = useCallback(() => {
    if (status === 'idle') {
      setStatus('listening');
      // TODO: Start voice capture
    } else if (status === 'listening') {
      setStatus('idle');
      // TODO: Stop voice capture and process
    }
  }, [status, setStatus]);

  return (
    <div className="h-screen flex flex-col bg-neutral-900">
      {/* Header */}
      <header className="flex items-center justify-between px-4 py-3 border-b border-neutral-800">
        <h1 className="text-sm font-medium text-neutral-300">
          {activeConfig?.name || 'Plug-In Assistant'}
        </h1>
        <div className="flex items-center gap-2">
          <ConnectionStatus connected={connected} />
          <button
            onClick={() => setView('settings')}
            className="p-1.5 rounded-lg hover:bg-neutral-800 transition-colors"
          >
            <SettingsIcon />
          </button>
        </div>
      </header>

      {/* Main Content */}
      <AnimatePresence mode="wait">
        {view === 'main' ? (
          <motion.div
            key="main"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="flex-1 flex flex-col overflow-hidden"
          >
            {/* Messages */}
            <div className="flex-1 overflow-hidden">
              <MessageList
                messages={messages}
                isThinking={status === 'thinking'}
              />
            </div>

            {/* Streaming content preview */}
            {streamingContent && (
              <div className="px-4 pb-2">
                <div className="bg-surface rounded-lg p-3 text-sm text-neutral-300">
                  {streamingContent}
                  <span className="inline-block w-1.5 h-4 bg-primary ml-0.5 animate-pulse" />
                </div>
              </div>
            )}

            {/* Input Area */}
            <div className="p-4 border-t border-neutral-800">
              <div className="flex items-center gap-3">
                {/* Orb */}
                <Orb status={status} size="sm" onClick={handleOrbClick} />

                {/* Text Input */}
                <div className="flex-1 relative">
                  <input
                    ref={inputRef}
                    type="text"
                    value={inputValue}
                    onChange={(e) => setInputValue(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder={connected ? 'Type a message...' : 'Not connected'}
                    disabled={!connected || status === 'thinking'}
                    className={clsx(
                      'w-full px-4 py-2.5 rounded-xl',
                      'bg-surface border border-neutral-700',
                      'text-sm text-white placeholder-neutral-500',
                      'focus:outline-none focus:border-primary',
                      'disabled:opacity-50 disabled:cursor-not-allowed',
                      'transition-colors'
                    )}
                  />
                </div>

                {/* Send Button */}
                <button
                  onClick={handleSendMessage}
                  disabled={!inputValue.trim() || !connected || status === 'thinking'}
                  className={clsx(
                    'p-2.5 rounded-xl',
                    'bg-primary hover:bg-primary-hover',
                    'disabled:opacity-50 disabled:cursor-not-allowed',
                    'transition-colors'
                  )}
                >
                  <SendIcon />
                </button>
              </div>
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="settings"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="flex-1 overflow-y-auto"
          >
            <SettingsView onBack={() => setView('main')} />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function ConnectionStatus({ connected }: { connected: boolean }) {
  return (
    <div className="flex items-center gap-1.5">
      <div
        className={clsx(
          'w-2 h-2 rounded-full',
          connected ? 'bg-green-500' : 'bg-neutral-500'
        )}
      />
      <span className="text-xs text-neutral-500">
        {connected ? 'Connected' : 'Disconnected'}
      </span>
    </div>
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
    if (confirm('Are you sure you want to delete this connector?')) {
      removeConnector(id);
    }
  };

  const handleSetDefault = (id: string) => {
    // Remove default from all others
    connectors.forEach((c) => {
      if (c.isDefault) {
        updateConnector(c.id, { isDefault: false });
      }
    });
    // Set this one as default
    updateConnector(id, { isDefault: true });
    setActiveConnector(id);
  };

  // If showing form or editing, render the form
  if (showForm || editingConnector) {
    return (
      <div className="p-4">
        <div className="flex items-center gap-3 mb-4">
          <button
            onClick={() => {
              setShowForm(false);
              setEditingConnector(null);
            }}
            className="p-1.5 rounded-lg hover:bg-neutral-800 transition-colors"
          >
            <BackIcon />
          </button>
          <h2 className="text-lg font-medium">
            {editingConnector ? 'Edit Connector' : 'Add Connector'}
          </h2>
        </div>
        <ConnectorForm
          connector={editingConnector || undefined}
          onSave={editingConnector ? handleUpdateConnector : handleAddConnector}
          onCancel={() => {
            setShowForm(false);
            setEditingConnector(null);
          }}
        />
      </div>
    );
  }

  return (
    <div className="p-4 space-y-6">
      <div className="flex items-center gap-3">
        <button
          onClick={onBack}
          className="p-1.5 rounded-lg hover:bg-neutral-800 transition-colors"
        >
          <BackIcon />
        </button>
        <h2 className="text-lg font-medium">Settings</h2>
      </div>

      {/* Wake Word Settings */}
      <section className="space-y-3">
        <h3 className="text-sm font-medium text-neutral-400">Voice Activation</h3>
        <div className="space-y-2">
          <label className="flex items-center justify-between">
            <span className="text-sm">Wake Word</span>
            <input
              type="text"
              value={settings.wakeWord}
              onChange={(e) => updateSettings({ wakeWord: e.target.value })}
              className="px-3 py-1.5 rounded-lg bg-surface border border-neutral-700 text-sm w-40"
            />
          </label>
          <label className="flex items-center justify-between">
            <span className="text-sm">Enable Wake Word</span>
            <input
              type="checkbox"
              checked={settings.wakeWordEnabled}
              onChange={(e) => updateSettings({ wakeWordEnabled: e.target.checked })}
              className="w-4 h-4"
            />
          </label>
        </div>
      </section>

      {/* Connectors */}
      <section className="space-y-3">
        <h3 className="text-sm font-medium text-neutral-400">Connectors</h3>
        {connectors.length === 0 ? (
          <p className="text-sm text-neutral-500">No connectors configured</p>
        ) : (
          <div className="space-y-2">
            {connectors.map((connector) => (
              <div
                key={connector.id}
                className="p-3 rounded-lg bg-surface"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium">{connector.name}</p>
                    <p className="text-xs text-neutral-500">{connector.type} - {connector.endpoint}</p>
                  </div>
                  {connector.isDefault && (
                    <span className="text-xs bg-primary/20 text-primary px-2 py-0.5 rounded">
                      Default
                    </span>
                  )}
                </div>
                <div className="flex gap-2 mt-2">
                  {!connector.isDefault && (
                    <button
                      onClick={() => handleSetDefault(connector.id)}
                      className="text-xs text-neutral-400 hover:text-white transition-colors"
                    >
                      Set Default
                    </button>
                  )}
                  <button
                    onClick={() => setEditingConnector(connector)}
                    className="text-xs text-neutral-400 hover:text-white transition-colors"
                  >
                    Edit
                  </button>
                  <button
                    onClick={() => handleDeleteConnector(connector.id)}
                    className="text-xs text-red-400 hover:text-red-300 transition-colors"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
        <button
          onClick={() => setShowForm(true)}
          className="w-full py-2 rounded-lg border border-dashed border-neutral-700 text-sm text-neutral-400 hover:border-neutral-500 hover:text-neutral-300 transition-colors"
        >
          + Add Connector
        </button>
      </section>

      {/* Hotkey */}
      <section className="space-y-3">
        <h3 className="text-sm font-medium text-neutral-400">Keyboard Shortcut</h3>
        <div className="flex items-center justify-between p-3 rounded-lg bg-surface">
          <span className="text-sm">Toggle Assistant</span>
          <kbd className="px-2 py-1 rounded bg-neutral-800 text-xs font-mono">
            {settings.hotkey}
          </kbd>
        </div>
      </section>
    </div>
  );
}

// Icons
function SettingsIcon() {
  return (
    <svg className="w-5 h-5 text-neutral-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
    </svg>
  );
}

function SendIcon() {
  return (
    <svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
    </svg>
  );
}

function BackIcon() {
  return (
    <svg className="w-5 h-5 text-neutral-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
    </svg>
  );
}
