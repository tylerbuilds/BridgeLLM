/**
 * Example: Creating a Custom Connector
 *
 * This example demonstrates how to create a custom connector that extends
 * the BaseConnector class from @plug-in-assistant/connector-sdk.
 *
 * This example implements a simple echo connector that echoes back messages
 * with a customizable prefix.
 */

import {
  BaseConnector,
  ConnectorConfig,
  createConnectorConfig,
  validateConnectorConfig,
  extractContent,
  handleStreamingResponse,
} from '../src';

// =============================================================================
// Example 1: Simple Echo Connector
// =============================================================================

/**
 * A simple connector that echoes back messages.
 * Useful for testing and demonstration purposes.
 */
export class EchoConnector extends BaseConnector {
  private echoDelay: number;
  private prefix: string;

  constructor(config: ConnectorConfig, options?: { delay?: number; prefix?: string }) {
    super(config);
    this.echoDelay = options?.delay ?? 100;
    this.prefix = options?.prefix ?? 'Echo: ';
  }

  async connect(): Promise<void> {
    // Echo connector is always "connected" since it's local
    this.emitStatusChange('connecting');

    // Simulate connection delay
    await this.delay(50);

    this.setConnected(true);
    this.emitStatusChange('connected');
    this.emitConnect();
  }

  async disconnect(): Promise<void> {
    this.setConnected(false);
    this.emitStatusChange('disconnected');
    this.emitDisconnect();
  }

  async sendMessage(text: string): Promise<void> {
    if (!this.isConnected) {
      throw new Error('Not connected');
    }

    const response = `${this.prefix}${text}`;

    if (this.isStreamingEnabled()) {
      // Simulate streaming by sending characters one at a time
      for (let i = 0; i < response.length; i++) {
        await this.delay(this.echoDelay);
        this.emitChunk(response[i], false);
      }
      this.emitChunk('', true);
    } else {
      // Non-streaming: send complete response after delay
      await this.delay(this.echoDelay * 5);
      this.emitChunk(response, true);
    }
  }

  private delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}

// =============================================================================
// Example 2: REST API Connector
// =============================================================================

/**
 * A connector that communicates with a REST API backend.
 * This demonstrates real-world patterns for API communication.
 */
export class CustomRestConnector extends BaseConnector {
  private abortController: AbortController | null = null;

  async connect(): Promise<void> {
    this.emitStatusChange('connecting');

    try {
      // Verify the endpoint is reachable
      const headers = this.getAuthHeaders();
      const response = await fetch(this.getEndpoint(), {
        method: 'HEAD',
        headers,
      });

      // Accept 200-299 or 405 (method not allowed is fine for HEAD)
      if (!response.ok && response.status !== 405) {
        throw new Error(`Server returned ${response.status}`);
      }

      this.setConnected(true);
      this.emitStatusChange('connected');
      this.emitConnect();
    } catch (error) {
      this.emitStatusChange('error');
      this.emitError(error instanceof Error ? error : new Error(String(error)));
      throw error;
    }
  }

  async disconnect(): Promise<void> {
    // Cancel any in-flight request
    if (this.abortController) {
      this.abortController.abort();
      this.abortController = null;
    }

    this.setConnected(false);
    this.emitStatusChange('disconnected');
    this.emitDisconnect();
  }

  async sendMessage(text: string): Promise<void> {
    if (!this.isConnected) {
      throw new Error('Not connected');
    }

    // Cancel previous request if any
    if (this.abortController) {
      this.abortController.abort();
    }
    this.abortController = new AbortController();

    const headers = {
      ...this.getAuthHeaders(),
      'Content-Type': 'application/json',
    };

    try {
      const response = await fetch(this.getEndpoint(), {
        method: 'POST',
        headers,
        body: JSON.stringify({
          message: text,
          stream: this.isStreamingEnabled(),
        }),
        signal: this.abortController.signal,
      });

      if (!response.ok) {
        throw new Error(`Server returned ${response.status}`);
      }

      if (this.isStreamingEnabled() && response.body) {
        // Handle streaming response
        await handleStreamingResponse(
          response.body,
          (chunk) => this.emitChunk(chunk, false),
          () => this.emitChunk('', true),
          (error) => this.emitError(error)
        );
      } else {
        // Handle regular JSON response
        const data = await response.json();
        const content = extractContent(data);
        this.emitChunk(content, true);
      }
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') {
        return; // Request was cancelled
      }
      this.emitError(error instanceof Error ? error : new Error(String(error)));
      throw error;
    }
  }
}

// =============================================================================
// Example 3: WebSocket Connector
// =============================================================================

/**
 * A connector that uses WebSocket for real-time bidirectional communication.
 */
export class CustomWebSocketConnector extends BaseConnector {
  private ws: WebSocket | null = null;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;
  private shouldReconnect = true;

  async connect(): Promise<void> {
    if (this.isConnected) {
      return;
    }

    this.emitStatusChange('connecting');
    this.shouldReconnect = true;

    return new Promise((resolve, reject) => {
      try {
        const url = new URL(this.getEndpoint());

        // Add auth token as query param if using bearer auth
        const auth = this.config.auth;
        if (auth?.type === 'bearer' && auth.token) {
          url.searchParams.set('token', auth.token);
        }

        this.ws = new WebSocket(url.toString());

        this.ws.onopen = () => {
          this.setConnected(true);
          this.reconnectAttempts = 0;
          this.emitStatusChange('connected');
          this.emitConnect();
          resolve();
        };

        this.ws.onmessage = (event) => {
          this.handleMessage(event.data);
        };

        this.ws.onerror = () => {
          this.emitError(new Error('WebSocket connection error'));
          if (!this.isConnected) {
            reject(new Error('Failed to connect'));
          }
        };

        this.ws.onclose = () => {
          this.setConnected(false);
          this.emitStatusChange('disconnected');
          this.emitDisconnect();
          this.attemptReconnect();
        };
      } catch (error) {
        this.emitStatusChange('error');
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

    this.setConnected(false);
    this.emitStatusChange('disconnected');
  }

  async sendMessage(text: string): Promise<void> {
    if (!this.ws || !this.isConnected) {
      throw new Error('Not connected');
    }

    const message = JSON.stringify({
      type: 'message',
      content: text,
      timestamp: Date.now(),
    });

    this.ws.send(message);
  }

  private handleMessage(data: string): void {
    try {
      const parsed = JSON.parse(data);

      if (parsed.type === 'chunk' || parsed.type === 'message') {
        const content = parsed.content || parsed.text || '';
        const done = parsed.done || parsed.finished || parsed.type === 'end';
        this.emitChunk(content, done);
      } else if (parsed.type === 'error') {
        this.emitError(new Error(parsed.message || 'Unknown error'));
      }
    } catch {
      // Not JSON, treat as plain text
      this.emitChunk(data, false);
    }
  }

  private attemptReconnect(): void {
    if (
      !this.shouldReconnect ||
      this.reconnectAttempts >= this.maxReconnectAttempts
    ) {
      return;
    }

    this.reconnectAttempts++;
    const delay = 1000 * this.reconnectAttempts;

    console.log(
      `Reconnection attempt ${this.reconnectAttempts}/${this.maxReconnectAttempts}`
    );

    setTimeout(() => {
      this.connect().catch(console.error);
    }, delay);
  }
}

// =============================================================================
// Usage Examples
// =============================================================================

/**
 * Example usage of the connectors
 */
async function exampleUsage(): Promise<void> {
  // Create a configuration
  const config = createConnectorConfig({
    id: 'my-echo-connector',
    name: 'My Echo Backend',
    type: 'rest',
    endpoint: 'https://api.example.com/chat',
    auth: {
      type: 'bearer',
      token: 'your-api-token',
    },
    features: {
      streaming: true,
      voiceInput: false,
      voiceOutput: false,
    },
  });

  // Validate the configuration
  const errors = validateConnectorConfig(config);
  if (errors.length > 0) {
    console.error('Invalid configuration:', errors);
    return;
  }

  // Create and use the connector
  const connector = new EchoConnector(config, { delay: 50, prefix: 'AI: ' });

  // Set up event handlers
  connector.setEventHandlers({
    onConnect: () => console.log('Connected!'),
    onDisconnect: () => console.log('Disconnected'),
    onMessage: (content, done) => {
      process.stdout.write(content);
      if (done) console.log('\n[Done]');
    },
    onError: (error) => console.error('Error:', error.message),
    onStatusChange: (status) => console.log('Status:', status),
  });

  // Connect and send a message
  await connector.connect();
  await connector.sendMessage('Hello, world!');
  await connector.disconnect();
}

// Run if this file is executed directly
if (typeof require !== 'undefined' && require.main === module) {
  exampleUsage().catch(console.error);
}
