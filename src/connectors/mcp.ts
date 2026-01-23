import { BaseConnector } from './base';
import type { ConnectorConfig } from '../stores/assistant';
import { validateEndpointUrl } from '../lib/security';

/**
 * MCP (Model Context Protocol) Connector
 *
 * Connects to MCP servers that expose AI assistant capabilities via HTTP.
 * Note: For browser-based applications, we use HTTP transport rather than stdio.
 *
 * The MCP server should expose:
 * - GET /health - Health check endpoint
 * - POST /message - Send messages and receive responses
 * - GET /tools - List available tools (optional)
 * - POST /tools/:name - Call a specific tool (optional)
 */
export class MCPConnector extends BaseConnector {
  private baseUrl: string = '';

  constructor(config: ConnectorConfig) {
    super(config);
  }

  async connect(): Promise<void> {
    this.emit('onStatusChange', 'connecting');

    try {
      const endpoint = this._config.endpoint;

      // Ensure endpoint is a valid URL
      if (!endpoint.startsWith('http://') && !endpoint.startsWith('https://')) {
        throw new Error('MCP connector requires an HTTP(S) endpoint in browser mode');
      }

      // Security: Validate endpoint URL to prevent SSRF
      const validation = validateEndpointUrl(endpoint);
      if (!validation.valid) {
        throw new Error(validation.error);
      }

      this.baseUrl = endpoint.replace(/\/$/, ''); // Remove trailing slash

      const headers = this.getAuthHeaders();

      // Test connectivity with health endpoint
      const response = await fetch(`${this.baseUrl}/health`, {
        method: 'GET',
        headers,
      });

      if (!response.ok && response.status !== 404) {
        throw new Error(`MCP server returned ${response.status}`);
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
    this._isConnected = false;
    this.emit('onStatusChange', 'disconnected');
    this.emit('onDisconnect');
  }

  async sendMessage(text: string): Promise<void> {
    if (!this._isConnected) {
      throw new Error('Not connected');
    }

    try {
      const headers = this.getAuthHeaders();

      const response = await fetch(`${this.baseUrl}/message`, {
        method: 'POST',
        headers: {
          ...headers,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messages: [{ role: 'user', content: text }],
          stream: this._config.features.streaming,
        }),
      });

      if (!response.ok) {
        throw new Error(`MCP server returned ${response.status}`);
      }

      if (this._config.features.streaming && response.body) {
        await this.handleStreamingResponse(response.body);
      } else {
        const data = await response.json();
        const content = this.extractContent(data);

        if (this._chunkCallback) {
          this._chunkCallback(content, true);
        }
        this.emit('onMessage', content, true);
      }
    } catch (error) {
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
              const content = this.extractContent(parsed);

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

  private extractContent(data: unknown): string {
    if (typeof data === 'string') return data;
    if (typeof data !== 'object' || data === null) return '';

    const obj = data as Record<string, unknown>;

    // Try various common response formats
    if (typeof obj.content === 'string') return obj.content;
    if (typeof obj.response === 'string') return obj.response;
    if (typeof obj.message === 'string') return obj.message;
    if (typeof obj.text === 'string') return obj.text;

    // Handle MCP-style content object
    if (obj.content && typeof obj.content === 'object') {
      const content = obj.content as Record<string, unknown>;
      if (content.type === 'text' && typeof content.text === 'string') {
        return content.text;
      }
    }

    // Handle delta for streaming
    if (obj.delta && typeof obj.delta === 'object') {
      const delta = obj.delta as Record<string, unknown>;
      if (typeof delta.content === 'string') return delta.content;
    }

    return JSON.stringify(data);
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
            const credentials = btoa(
              `${this._config.auth.username}:${this._config.auth.password}`
            );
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

  /**
   * List available tools from the MCP server
   */
  async listTools(): Promise<Array<{ name: string; description?: string }>> {
    if (!this._isConnected) {
      return [];
    }

    try {
      const headers = this.getAuthHeaders();
      const response = await fetch(`${this.baseUrl}/tools`, {
        method: 'GET',
        headers,
      });

      if (!response.ok) {
        return [];
      }

      const data = await response.json();
      return data.tools || [];
    } catch {
      return [];
    }
  }

  /**
   * Call a specific tool on the MCP server
   */
  async callTool(name: string, args: Record<string, unknown>): Promise<unknown> {
    if (!this._isConnected) {
      throw new Error('Not connected');
    }

    const headers = this.getAuthHeaders();

    const response = await fetch(`${this.baseUrl}/tools/${encodeURIComponent(name)}`, {
      method: 'POST',
      headers: {
        ...headers,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ arguments: args }),
    });

    if (!response.ok) {
      throw new Error(`Tool call failed: ${response.status}`);
    }

    return response.json();
  }
}
