/**
 * Plug-In Assistant Connector SDK - Base Connector
 *
 * Abstract base class that provides common functionality for all connectors.
 * Extend this class to create your own custom connector.
 */

import type {
  AssistantConnector,
  AuthConfig,
  ConnectorConfig,
  ConnectorEvents,
  ConnectionStatus,
} from './types';

/**
 * Abstract base class for implementing custom connectors.
 *
 * This class provides:
 * - Configuration management
 * - Event emission helpers
 * - Authentication header generation
 * - Chunk callback registration
 *
 * @example
 * ```typescript
 * import { BaseConnector, ConnectorConfig } from '@plug-in-assistant/connector-sdk';
 *
 * export class MyConnector extends BaseConnector {
 *   async connect(): Promise<void> {
 *     this.emitStatusChange('connecting');
 *     // Your connection logic here
 *     this.setConnected(true);
 *     this.emitStatusChange('connected');
 *     this.emitConnect();
 *   }
 *
 *   async disconnect(): Promise<void> {
 *     // Your disconnection logic here
 *     this.setConnected(false);
 *     this.emitStatusChange('disconnected');
 *     this.emitDisconnect();
 *   }
 *
 *   async sendMessage(text: string): Promise<void> {
 *     // Your message sending logic here
 *     // Use this.emitChunk() to send response chunks
 *     this.emitChunk('Hello!', true);
 *   }
 * }
 * ```
 */
export abstract class BaseConnector implements AssistantConnector {
  /** The connector configuration */
  protected _config: ConnectorConfig;

  /** Current connection state */
  protected _isConnected: boolean = false;

  /** Registered event handlers */
  protected _events: ConnectorEvents = {};

  /** Callback for streaming chunks */
  protected _chunkCallback?: (chunk: string, done: boolean) => void;

  /**
   * Create a new connector instance.
   * @param config - The connector configuration
   */
  constructor(config: ConnectorConfig) {
    this._config = config;
  }

  /**
   * Get the connector configuration.
   */
  get config(): ConnectorConfig {
    return this._config;
  }

  /**
   * Check if the connector is currently connected.
   */
  get isConnected(): boolean {
    return this._isConnected;
  }

  // ===========================================================================
  // Abstract Methods - Must be implemented by subclasses
  // ===========================================================================

  /**
   * Establish a connection to the backend.
   * Implementations should:
   * - Emit 'connecting' status
   * - Perform connection logic
   * - Emit 'connected' status and 'onConnect' event on success
   * - Emit 'error' status and 'onError' event on failure
   */
  abstract connect(): Promise<void>;

  /**
   * Close the connection to the backend.
   * Implementations should:
   * - Clean up any resources
   * - Emit 'disconnected' status and 'onDisconnect' event
   */
  abstract disconnect(): Promise<void>;

  /**
   * Send a message to the backend.
   * Implementations should:
   * - Format the message appropriately
   * - Send to the backend
   * - Handle response (streaming or non-streaming)
   * - Call emitChunk() for each response chunk
   * @param text - The message text to send
   */
  abstract sendMessage(text: string): Promise<void>;

  // ===========================================================================
  // Public Methods
  // ===========================================================================

  /**
   * Register a callback for streaming response chunks.
   * @param callback - Function called with each chunk and done flag
   */
  onChunk(callback: (chunk: string, done: boolean) => void): void {
    this._chunkCallback = callback;
  }

  /**
   * Set event handlers for connection lifecycle events.
   * @param events - Object containing event handler functions
   */
  setEventHandlers(events: ConnectorEvents): void {
    this._events = events;
  }

  // ===========================================================================
  // Protected Helper Methods - For use by subclasses
  // ===========================================================================

  /**
   * Set the connection state.
   * @param connected - Whether the connector is connected
   */
  protected setConnected(connected: boolean): void {
    this._isConnected = connected;
  }

  /**
   * Emit a response chunk to the registered callback and event handler.
   * @param content - The chunk content
   * @param done - Whether this is the final chunk
   */
  protected emitChunk(content: string, done: boolean): void {
    if (this._chunkCallback) {
      this._chunkCallback(content, done);
    }
    this._events.onMessage?.(content, done);
  }

  /**
   * Emit the onConnect event.
   */
  protected emitConnect(): void {
    this._events.onConnect?.();
  }

  /**
   * Emit the onDisconnect event.
   */
  protected emitDisconnect(): void {
    this._events.onDisconnect?.();
  }

  /**
   * Emit an error event.
   * @param error - The error to emit
   */
  protected emitError(error: Error): void {
    this._events.onError?.(error);
  }

  /**
   * Emit a status change event.
   * @param status - The new connection status
   */
  protected emitStatusChange(status: ConnectionStatus): void {
    this._events.onStatusChange?.(status);
  }

  /**
   * Generate authentication headers based on the configured auth method.
   * @returns An object containing the appropriate auth headers
   */
  protected getAuthHeaders(): Record<string, string> {
    const auth = this._config.auth;
    if (!auth) {
      return {};
    }

    return generateAuthHeaders(auth);
  }

  /**
   * Get the endpoint URL from the configuration.
   * @returns The endpoint URL
   */
  protected getEndpoint(): string {
    return this._config.endpoint;
  }

  /**
   * Check if streaming is enabled for this connector.
   * @returns Whether streaming is enabled
   */
  protected isStreamingEnabled(): boolean {
    return this._config.features.streaming;
  }
}

// =============================================================================
// Utility Functions
// =============================================================================

/**
 * Generate authentication headers for the given auth configuration.
 *
 * @param auth - The authentication configuration
 * @returns An object containing the appropriate headers
 *
 * @example
 * ```typescript
 * const headers = generateAuthHeaders({ type: 'bearer', token: 'abc123' });
 * // { Authorization: 'Bearer abc123' }
 *
 * const headers = generateAuthHeaders({ type: 'basic', username: 'user', password: 'pass' });
 * // { Authorization: 'Basic dXNlcjpwYXNz' }
 *
 * const headers = generateAuthHeaders({ type: 'apikey', token: 'key', header: 'X-API-Key' });
 * // { 'X-API-Key': 'key' }
 * ```
 */
export function generateAuthHeaders(auth: AuthConfig): Record<string, string> {
  const headers: Record<string, string> = {};

  switch (auth.type) {
    case 'bearer':
      headers['Authorization'] = `Bearer ${auth.token}`;
      break;

    case 'basic': {
      // Use btoa for browser, Buffer for Node.js
      const credentials =
        typeof btoa !== 'undefined'
          ? btoa(`${auth.username}:${auth.password}`)
          : Buffer.from(`${auth.username}:${auth.password}`).toString('base64');
      headers['Authorization'] = `Basic ${credentials}`;
      break;
    }

    case 'apikey':
      headers[auth.header] = auth.token;
      break;
  }

  return headers;
}

/**
 * Create a default connector configuration with sensible defaults.
 *
 * @param partial - Partial configuration to merge with defaults
 * @returns A complete connector configuration
 *
 * @example
 * ```typescript
 * const config = createConnectorConfig({
 *   id: 'my-connector',
 *   name: 'My Backend',
 *   type: 'rest',
 *   endpoint: 'https://api.example.com/chat',
 * });
 * ```
 */
export function createConnectorConfig(
  partial: Partial<ConnectorConfig> & Pick<ConnectorConfig, 'id' | 'name' | 'type' | 'endpoint'>
): ConnectorConfig {
  return {
    ...partial,
    features: {
      streaming: partial.features?.streaming ?? true,
      voiceInput: partial.features?.voiceInput ?? false,
      voiceOutput: partial.features?.voiceOutput ?? false,
    },
  };
}

/**
 * Validate a connector configuration.
 *
 * @param config - The configuration to validate
 * @returns An array of validation errors (empty if valid)
 *
 * @example
 * ```typescript
 * const errors = validateConnectorConfig(config);
 * if (errors.length > 0) {
 *   console.error('Invalid config:', errors);
 * }
 * ```
 */
export function validateConnectorConfig(config: Partial<ConnectorConfig>): string[] {
  const errors: string[] = [];

  if (!config.id) {
    errors.push('id is required');
  }

  if (!config.name) {
    errors.push('name is required');
  }

  if (!config.type) {
    errors.push('type is required');
  } else if (!['websocket', 'rest', 'mcp'].includes(config.type)) {
    errors.push(`type must be one of: websocket, rest, mcp (got: ${config.type})`);
  }

  if (!config.endpoint) {
    errors.push('endpoint is required');
  } else {
    try {
      new URL(config.endpoint);
    } catch {
      errors.push(`endpoint must be a valid URL (got: ${config.endpoint})`);
    }
  }

  if (config.auth) {
    switch (config.auth.type) {
      case 'bearer':
        if (!config.auth.token) {
          errors.push('auth.token is required for bearer auth');
        }
        break;
      case 'basic':
        if (!config.auth.username) {
          errors.push('auth.username is required for basic auth');
        }
        if (!config.auth.password) {
          errors.push('auth.password is required for basic auth');
        }
        break;
      case 'apikey':
        if (!config.auth.token) {
          errors.push('auth.token is required for apikey auth');
        }
        if (!config.auth.header) {
          errors.push('auth.header is required for apikey auth');
        }
        break;
    }
  }

  return errors;
}
