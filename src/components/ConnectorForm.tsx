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

  const inputClass = "w-full px-2 py-1 bg-[var(--color-bg-inset)] border border-[var(--color-border-light)] text-[var(--color-text-main)] text-xs font-[family-name:var(--font-main)] focus:outline-none focus:border-[var(--color-accent)]";
  const labelClass = "block text-xs text-[var(--color-text-secondary)] mb-1 font-[family-name:var(--font-main)] uppercase";

  return (
    <motion.form
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      onSubmit={handleSubmit}
      className="space-y-3 font-[family-name:var(--font-main)] border border-[var(--color-border-light)] p-2 bg-[var(--color-bg-base)]"
    >
      {/* Name */}
      <div>
        <label className={labelClass}>Name</label>
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="My Assistant"
          required
          className={inputClass}
        />
      </div>

      {/* Type */}
      <div>
        <label className={labelClass}>Connection Type</label>
        <select
          value={type}
          onChange={(e) => setType(e.target.value as 'websocket' | 'rest' | 'mcp')}
          className={inputClass}
        >
          <option value="websocket">WebSocket (Real-time)</option>
          <option value="rest">REST API</option>
          <option value="mcp">MCP (HTTP)</option>
        </select>
      </div>

      {/* Endpoint */}
      <div>
        <label className={labelClass}>
          {type === 'websocket' ? 'WebSocket URL' : 'API Endpoint'}
        </label>
        <input
          type="url"
          value={endpoint}
          onChange={(e) => {
            setEndpoint(e.target.value);
            setUrlError(null);
          }}
          placeholder={type === 'websocket' ? 'wss://your-server.com/ws' : 'https://api.your-server.com'}
          required
          className={clsx(
            inputClass,
            urlError ? 'border-red-500' : 'border-[var(--color-border-light)]'
          )}
        />
        {urlError && (
          <p className="mt-1 text-[10px] text-red-500">{urlError}</p>
        )}
      </div>

      {/* Authentication */}
      <div>
        <label className={labelClass}>Authentication</label>
        <select
          value={authType}
          onChange={(e) => setAuthType(e.target.value as 'none' | 'bearer' | 'basic' | 'apikey')}
          className={inputClass}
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
          <label className={labelClass}>Bearer Token</label>
          <input
            type="password"
            value={authToken}
            onChange={(e) => setAuthToken(e.target.value)}
            placeholder="your-token"
            className={inputClass}
          />
        </div>
      )}

      {authType === 'basic' && (
        <>
          <div>
            <label className={labelClass}>Username</label>
            <input
              type="text"
              value={authUsername}
              onChange={(e) => setAuthUsername(e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>Password</label>
            <input
              type="password"
              value={authPassword}
              onChange={(e) => setAuthPassword(e.target.value)}
              className={inputClass}
            />
          </div>
        </>
      )}

      {authType === 'apikey' && (
        <>
          <div>
            <label className={labelClass}>Header Name</label>
            <input
              type="text"
              value={authHeader}
              onChange={(e) => setAuthHeader(e.target.value)}
              placeholder="X-API-Key"
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>API Key</label>
            <input
              type="password"
              value={authToken}
              onChange={(e) => setAuthToken(e.target.value)}
              className={inputClass}
            />
          </div>
        </>
      )}

      {/* Features */}
      <div className="space-y-1">
        <label className={labelClass}>Features</label>
        <label className="flex items-center gap-2 text-xs text-[var(--color-text-main)] hover:text-white cursor-pointer">
          <input
            type="checkbox"
            checked={streaming}
            onChange={(e) => setStreaming(e.target.checked)}
            className="accent-[var(--color-accent)]"
          />
          <span>Streaming responses</span>
        </label>
        <label className="flex items-center gap-2 text-xs text-[var(--color-text-main)] hover:text-white cursor-pointer">
          <input
            type="checkbox"
            checked={voiceInput}
            onChange={(e) => setVoiceInput(e.target.checked)}
            className="accent-[var(--color-accent)]"
          />
          <span>Voice input</span>
        </label>
        <label className="flex items-center gap-2 text-xs text-[var(--color-text-main)] hover:text-white cursor-pointer">
          <input
            type="checkbox"
            checked={voiceOutput}
            onChange={(e) => setVoiceOutput(e.target.checked)}
            className="accent-[var(--color-accent)]"
          />
          <span>Voice output</span>
        </label>
      </div>

      {/* Default */}
      <label className="flex items-center gap-2 text-xs text-[var(--color-text-main)] hover:text-white cursor-pointer pt-2 border-t border-[var(--color-border-light)]">
        <input
          type="checkbox"
          checked={isDefault}
          onChange={(e) => setIsDefault(e.target.checked)}
          className="accent-[var(--color-accent)]"
        />
        <span>Set as default connector</span>
      </label>

      {/* Actions */}
      <div className="flex gap-2 pt-2">
        <button
          type="button"
          onClick={onCancel}
          className="flex-1 py-1 text-xs border border-[var(--color-border-light)] text-[var(--color-text-muted)] hover:text-white hover:border-white transition-colors"
        >
          [ CANCEL ]
        </button>
        <button
          type="submit"
          className="flex-1 py-1 text-xs border border-[var(--color-accent)] text-[var(--color-accent)] hover:bg-[var(--color-accent)] hover:text-black transition-colors font-bold"
        >
          [ {connector ? 'UPDATE' : 'ADD'} SYSTEM ]
        </button>
      </div>
    </motion.form>
  );
}