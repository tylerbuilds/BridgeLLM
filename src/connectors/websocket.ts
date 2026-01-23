import { BaseConnector } from './base';
import type { ConnectorConfig } from '../stores/assistant';
import { validateEndpointUrl } from '../lib/security';

export class WebSocketConnector extends BaseConnector {
  private ws: WebSocket | null = null;
  private reconnectAttempts = 0;
  private failedReconnects = 0;
  private maxReconnectAttempts = 5;
  private reconnectDelay = 1000;
  private shouldReconnect = true;
  private _audioCallback: ((audioData: string, done: boolean) => void) | null = null;

  constructor(config: ConnectorConfig) {
    super(config);
  }

  // Register callback for audio data (Kokoro TTS)
  onAudio(callback: (audioData: string, done: boolean) => void): void {
    this._audioCallback = callback;
  }

  async connect(): Promise<void> {
    if (this._isConnected) {
      return;
    }

    this.emit('onStatusChange', 'connecting');

    return new Promise((resolve, reject) => {
      try {
        // Security: Validate endpoint URL to prevent SSRF
        const validation = validateEndpointUrl(this._config.endpoint);
        if (!validation.valid) {
          this.emit('onStatusChange', 'error');
          reject(new Error(validation.error));
          return;
        }

        const url = new URL(this._config.endpoint);

        // Security: Prefer message-based auth over URL params.
        // URL params can be logged by proxies, load balancers, and server access logs.
        // We send auth as the first message after connection opens (see onopen handler).
        // Fallback: If server requires URL auth (legacy), set useUrlAuth in config.
        // Note: Message-based auth is handled in onopen below.

        this.ws = new WebSocket(url.toString());

        this.ws.onopen = () => {
          // Security: Send auth token as first message instead of URL param.
          // This prevents tokens from appearing in server logs and proxy logs.
          if (this._config.auth?.type === 'bearer') {
            if (this._config.auth.token) {
              this.ws?.send(JSON.stringify({
                type: 'auth',
                token: this._config.auth.token,
              }));
            } else {
              // Token is missing (likely stripped from localStorage for security)
              // Emit error to notify UI, but don't block connection - server will enforce auth
              console.warn('WebSocket: Bearer auth configured but token is missing. Please re-enter credentials in settings.');
              this.emit('onError', new Error('Authentication token missing. Please re-enter credentials in settings.'));
            }
          }

          this._isConnected = true;
          this.reconnectAttempts = 0;
          this.emit('onStatusChange', 'connected');
          this.emit('onConnect');
          resolve();
        };

        this.ws.onmessage = (event) => {
          try {
            const data = JSON.parse(event.data);

            // Handle Zeus-specific message types
            if (data.type === 'auth_success') {
              console.log('WebSocket: Authentication successful');
              return; // Don't process as content
            }

            if (data.type === 'auth_error') {
              console.error('WebSocket: Authentication failed:', data.message);
              // Stop auto-reconnect on auth failure - user needs to fix credentials
              this.shouldReconnect = false;
              this.emit('onError', new Error(data.message || 'Authentication failed'));
              return;
            }

            // Handle audio data (Kokoro TTS from Zeus)
            if (data.type === 'audio' || data.audio) {
              const audioData = data.audio || data.data || data.content;
              const done = data.done === true || data.finished === true;

              if (this._audioCallback && audioData) {
                this._audioCallback(audioData, done);
              }

              // If audio message also has text content, emit it
              if (data.text || data.content) {
                const content = data.text || data.content;
                if (this._chunkCallback) {
                  this._chunkCallback(content, done);
                }
                this.emit('onMessage', content, done);
              }
              return;
            }

            // Handle streaming content
            if (data.type === 'chunk' || data.type === 'message') {
              const content = data.content || data.text || data.message || '';
              const done = data.done === true || data.finished === true;

              if (this._chunkCallback) {
                this._chunkCallback(content, done);
              }

              this.emit('onMessage', content, done);

              // If chunk includes audio URL, fetch and play it
              if (data.audio_url && this._audioCallback) {
                this._audioCallback(data.audio_url, done);
              }
            } else if (data.type === 'end' || data.type === 'done') {
              // Explicit end message
              if (this._chunkCallback) {
                this._chunkCallback('', true);
              }
              this.emit('onMessage', '', true);
            } else if (data.type === 'error') {
              this.emit('onError', new Error(data.message || 'Unknown error'));
            }
            // Ignore other message types (pings, status updates, etc.)
          } catch {
            // Not JSON, treat as plain text (protocol mismatch or legacy server)
            if (import.meta.env.DEV) {
              console.debug('WebSocket: Received non-JSON message, treating as plain text');
            }
            if (this._chunkCallback) {
              this._chunkCallback(event.data, false);
            }
            this.emit('onMessage', event.data, false);
          }
        };

        this.ws.onerror = (error) => {
          console.error('WebSocket error:', error);
          this.emit('onError', new Error('WebSocket connection error'));
          if (!this._isConnected) {
            reject(new Error('Failed to connect'));
          }
        };

        this.ws.onclose = () => {
          this._isConnected = false;
          this.emit('onStatusChange', 'disconnected');
          this.emit('onDisconnect');

          // Attempt reconnection with capped delay and jitter
          if (this.shouldReconnect && this.reconnectAttempts < this.maxReconnectAttempts) {
            this.reconnectAttempts++;
            // Cap delay at 30 seconds, add jitter to prevent thundering herd
            const baseDelay = Math.min(this.reconnectDelay * this.reconnectAttempts, 30000);
            const jitter = Math.random() * 1000;
            const delayWithJitter = baseDelay + jitter;

            setTimeout(() => {
              console.log(`Reconnection attempt ${this.reconnectAttempts}/${this.maxReconnectAttempts}`);
              this.connect().catch((err) => {
                console.error('Reconnection failed:', err);
                this.failedReconnects++;
                if (this.failedReconnects >= this.maxReconnectAttempts) {
                  this.emit('onError', new Error(`Reconnection failed after ${this.maxReconnectAttempts} attempts`));
                  this.shouldReconnect = false;
                }
              });
            }, delayWithJitter);
          }
        };
      } catch (error) {
        this.emit('onStatusChange', 'error');
        reject(error);
      }
    });
  }

  async disconnect(): Promise<void> {
    this.shouldReconnect = false;

    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }

    this._isConnected = false;
    this.emit('onStatusChange', 'disconnected');
  }

  async sendMessage(text: string): Promise<void> {
    if (!this.ws || !this._isConnected) {
      throw new Error('Not connected');
    }

    const message = JSON.stringify({
      type: 'message',
      content: text,
      timestamp: Date.now(),
    });

    this.ws.send(message);
  }

  // Allow manual reconnection
  enableReconnect(): void {
    this.shouldReconnect = true;
    this.reconnectAttempts = 0;
    this.failedReconnects = 0;
  }
}
