import { useState } from 'react';
import { motion } from 'framer-motion';
import { clsx } from 'clsx';
import type { ConnectorConfig } from '../stores/assistant';
import { validateEndpointUrl } from '../lib/security';

interface ConnectorFormProps {
  connector?: ConnectorConfig;
  onSave: (connector: Omit<ConnectorConfig, 'id'> & { id?: string }) => void;
  onCancel: () => void;
}

export function ConnectorForm({ connector, onSave, onCancel }: ConnectorFormProps) {
  const [name, setName] = useState(connector?.name || '');
  const [type, setType] = useState<'websocket' | 'rest' | 'mcp'>(connector?.type || 'websocket');
  const [endpoint, setEndpoint] = useState(connector?.endpoint || '');
  const [authType, setAuthType] = useState<'none' | 'bearer' | 'basic' | 'apikey'>(
    connector?.auth?.type || 'none'
  );
  const [authToken, setAuthToken] = useState(connector?.auth?.token || '');
  const [authUsername, setAuthUsername] = useState(connector?.auth?.username || '');
  const [authPassword, setAuthPassword] = useState(connector?.auth?.password || '');
  const [authHeader, setAuthHeader] = useState(connector?.auth?.header || 'X-API-Key');
  const [streaming, setStreaming] = useState(connector?.features.streaming ?? true);
  const [voiceInput, setVoiceInput] = useState(connector?.features.voiceInput ?? true);
  const [voiceOutput, setVoiceOutput] = useState(connector?.features.voiceOutput ?? true);
  const [isDefault, setIsDefault] = useState(connector?.isDefault ?? false);
  const [urlError, setUrlError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    // Security: Validate endpoint URL before saving
    const validation = validateEndpointUrl(endpoint);
    if (!validation.valid) {
      setUrlError(validation.error || 'Invalid URL');
      return;
    }
    setUrlError(null);

    const config: Omit<ConnectorConfig, 'id'> & { id?: string } = {
      ...(connector?.id && { id: connector.id }),
      name,
      type,
      endpoint,
      features: {
        streaming,
        voiceInput,
        voiceOutput,
      },
      isDefault,
    };

    if (authType !== 'none') {
      config.auth = {
        type: authType,
        ...(authType === 'bearer' && { token: authToken }),
        ...(authType === 'basic' && { username: authUsername, password: authPassword }),
        ...(authType === 'apikey' && { token: authToken, header: authHeader }),
      };
    }

    onSave(config);
  };

  return (
    <motion.form
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      onSubmit={handleSubmit}
      className="space-y-4"
    >
      {/* Name */}
      <div>
        <label className="block text-sm text-neutral-400 mb-1">Name</label>
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="My Assistant"
          required
          className="w-full px-3 py-2 rounded-lg bg-surface border border-neutral-700 text-sm focus:outline-none focus:border-primary"
        />
      </div>

      {/* Type */}
      <div>
        <label className="block text-sm text-neutral-400 mb-1">Connection Type</label>
        <select
          value={type}
          onChange={(e) => setType(e.target.value as 'websocket' | 'rest' | 'mcp')}
          className="w-full px-3 py-2 rounded-lg bg-surface border border-neutral-700 text-sm focus:outline-none focus:border-primary"
        >
          <option value="websocket">WebSocket (Real-time)</option>
          <option value="rest">REST API</option>
          <option value="mcp">MCP (HTTP)</option>
        </select>
      </div>

      {/* Endpoint */}
      <div>
        <label className="block text-sm text-neutral-400 mb-1">
          {type === 'websocket' ? 'WebSocket URL' : 'API Endpoint'}
        </label>
        <input
          type="url"
          value={endpoint}
          onChange={(e) => {
            setEndpoint(e.target.value);
            setUrlError(null); // Clear error on change
          }}
          placeholder={type === 'websocket' ? 'wss://your-server.com/ws' : 'https://api.your-server.com'}
          required
          className={clsx(
            'w-full px-3 py-2 rounded-lg bg-surface border text-sm font-mono focus:outline-none',
            urlError ? 'border-red-500 focus:border-red-500' : 'border-neutral-700 focus:border-primary'
          )}
        />
        {urlError && (
          <p className="mt-1 text-xs text-red-500">{urlError}</p>
        )}
      </div>

      {/* Authentication */}
      <div>
        <label className="block text-sm text-neutral-400 mb-1">Authentication</label>
        <select
          value={authType}
          onChange={(e) => setAuthType(e.target.value as 'none' | 'bearer' | 'basic' | 'apikey')}
          className="w-full px-3 py-2 rounded-lg bg-surface border border-neutral-700 text-sm focus:outline-none focus:border-primary"
        >
          <option value="none">None</option>
          <option value="bearer">Bearer Token</option>
          <option value="basic">Basic Auth</option>
          <option value="apikey">API Key</option>
        </select>
      </div>

      {/* Auth fields based on type */}
      {authType === 'bearer' && (
        <div>
          <label className="block text-sm text-neutral-400 mb-1">Bearer Token</label>
          <input
            type="password"
            value={authToken}
            onChange={(e) => setAuthToken(e.target.value)}
            placeholder="your-token"
            className="w-full px-3 py-2 rounded-lg bg-surface border border-neutral-700 text-sm font-mono focus:outline-none focus:border-primary"
          />
        </div>
      )}

      {authType === 'basic' && (
        <>
          <div>
            <label className="block text-sm text-neutral-400 mb-1">Username</label>
            <input
              type="text"
              value={authUsername}
              onChange={(e) => setAuthUsername(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-surface border border-neutral-700 text-sm focus:outline-none focus:border-primary"
            />
          </div>
          <div>
            <label className="block text-sm text-neutral-400 mb-1">Password</label>
            <input
              type="password"
              value={authPassword}
              onChange={(e) => setAuthPassword(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-surface border border-neutral-700 text-sm focus:outline-none focus:border-primary"
            />
          </div>
        </>
      )}

      {authType === 'apikey' && (
        <>
          <div>
            <label className="block text-sm text-neutral-400 mb-1">Header Name</label>
            <input
              type="text"
              value={authHeader}
              onChange={(e) => setAuthHeader(e.target.value)}
              placeholder="X-API-Key"
              className="w-full px-3 py-2 rounded-lg bg-surface border border-neutral-700 text-sm font-mono focus:outline-none focus:border-primary"
            />
          </div>
          <div>
            <label className="block text-sm text-neutral-400 mb-1">API Key</label>
            <input
              type="password"
              value={authToken}
              onChange={(e) => setAuthToken(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-surface border border-neutral-700 text-sm font-mono focus:outline-none focus:border-primary"
            />
          </div>
        </>
      )}

      {/* Features */}
      <div className="space-y-2">
        <label className="block text-sm text-neutral-400">Features</label>
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={streaming}
            onChange={(e) => setStreaming(e.target.checked)}
            className="w-4 h-4 rounded"
          />
          <span className="text-sm">Streaming responses</span>
        </label>
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={voiceInput}
            onChange={(e) => setVoiceInput(e.target.checked)}
            className="w-4 h-4 rounded"
          />
          <span className="text-sm">Voice input</span>
        </label>
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={voiceOutput}
            onChange={(e) => setVoiceOutput(e.target.checked)}
            className="w-4 h-4 rounded"
          />
          <span className="text-sm">Voice output</span>
        </label>
      </div>

      {/* Default */}
      <label className="flex items-center gap-2">
        <input
          type="checkbox"
          checked={isDefault}
          onChange={(e) => setIsDefault(e.target.checked)}
          className="w-4 h-4 rounded"
        />
        <span className="text-sm">Set as default connector</span>
      </label>

      {/* Actions */}
      <div className="flex gap-2 pt-2">
        <button
          type="button"
          onClick={onCancel}
          className="flex-1 py-2 rounded-lg border border-neutral-700 text-sm hover:bg-neutral-800 transition-colors"
        >
          Cancel
        </button>
        <button
          type="submit"
          className={clsx(
            'flex-1 py-2 rounded-lg text-sm font-medium transition-colors',
            'bg-primary hover:bg-primary-hover'
          )}
        >
          {connector ? 'Update' : 'Add'} Connector
        </button>
      </div>
    </motion.form>
  );
}
