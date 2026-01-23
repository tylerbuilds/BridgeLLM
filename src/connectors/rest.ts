import { BaseConnector } from './base';
import type { ConnectorConfig } from '../stores/assistant';
import { validateEndpointUrl } from '../lib/security';

export class RestConnector extends BaseConnector {
  private abortController: AbortController | null = null;

  constructor(config: ConnectorConfig) {
    super(config);
  }

  async connect(): Promise<void> {
    // REST connections are stateless, just verify the endpoint is reachable
    this.emit('onStatusChange', 'connecting');

    try {
      // Security: Validate endpoint URL to prevent SSRF
      const validation = validateEndpointUrl(this._config.endpoint);
      if (!validation.valid) {
        throw new Error(validation.error);
      }

      const headers = this.getAuthHeaders();

      // Try a HEAD request to verify connectivity
      const response = await fetch(this._config.endpoint, {
        method: 'HEAD',
        headers,
      });

      if (!response.ok && response.status !== 405) {
        throw new Error(`Server returned ${response.status}`);
      }

      this._isConnected = true;
      this.emit('onStatusChange', 'connected');
      this.emit('onConnect');
    } catch (error) {
      this.emit('onStatusChange', 'error');
      this.emit('onError', error instanceof Error ? error : new Error(String(error)));
      throw error;
    }
  }

  async disconnect(): Promise<void> {
    if (this.abortController) {
      this.abortController.abort();
      this.abortController = null;
    }

    this._isConnected = false;
    this.emit('onStatusChange', 'disconnected');
    this.emit('onDisconnect');
  }

  async sendMessage(text: string): Promise<void> {
    if (this.abortController) {
      this.abortController.abort();
    }

    this.abortController = new AbortController();
    const headers = this.getAuthHeaders();

    try {
      const response = await fetch(this._config.endpoint, {
        method: 'POST',
        headers: {
          ...headers,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          message: text,
          stream: this._config.features.streaming,
        }),
        signal: this.abortController.signal,
      });

      if (!response.ok) {
        throw new Error(`Server returned ${response.status}`);
      }

      if (this._config.features.streaming && response.body) {
        // Handle streaming response
        await this.handleStreamingResponse(response.body);
      } else {
        // Handle regular JSON response
        const data = await response.json();
        const content = data.content || data.response || data.message || '';

        if (this._chunkCallback) {
          this._chunkCallback(content, true);
        }
        this.emit('onMessage', content, true);
      }
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') {
        return; // Request was cancelled
      }
      this.emit('onError', error instanceof Error ? error : new Error(String(error)));
      throw error;
    }
  }

  private async handleStreamingResponse(body: ReadableStream<Uint8Array>): Promise<void> {
    const reader = body.getReader();
    const decoder = new TextDecoder();

    try {
      while (true) {
        const { done, value } = await reader.read();

        if (done) {
          if (this._chunkCallback) {
            this._chunkCallback('', true);
          }
          this.emit('onMessage', '', true);
          break;
        }

        const text = decoder.decode(value, { stream: true });

        // Handle Server-Sent Events format
        const lines = text.split('\n');
        for (const line of lines) {
          if (line.startsWith('data: ')) {
            const data = line.slice(6);
            if (data === '[DONE]') {
              if (this._chunkCallback) {
                this._chunkCallback('', true);
              }
              this.emit('onMessage', '', true);
              return;
            }

            try {
              const parsed = JSON.parse(data);
              const content = parsed.content || parsed.delta?.content || '';

              if (this._chunkCallback) {
                this._chunkCallback(content, false);
              }
              this.emit('onMessage', content, false);
            } catch {
              // Not JSON, use raw data
              if (this._chunkCallback) {
                this._chunkCallback(data, false);
              }
              this.emit('onMessage', data, false);
            }
          }
        }
      }
    } finally {
      reader.releaseLock();
    }
  }

  private getAuthHeaders(): Record<string, string> {
    const headers: Record<string, string> = {};

    if (this._config.auth) {
      switch (this._config.auth.type) {
        case 'bearer':
          if (this._config.auth.token) {
            headers['Authorization'] = `Bearer ${this._config.auth.token}`;
          }
          break;
        case 'basic':
          if (this._config.auth.username && this._config.auth.password) {
            const credentials = btoa(`${this._config.auth.username}:${this._config.auth.password}`);
            headers['Authorization'] = `Basic ${credentials}`;
          }
          break;
        case 'apikey':
          if (this._config.auth.token && this._config.auth.header) {
            headers[this._config.auth.header] = this._config.auth.token;
          }
          break;
      }
    }

    return headers;
  }
}
