/**
 * Plug-In Assistant Connector SDK Types
 *
 * This module contains all the type definitions for creating custom connectors.
 */

// =============================================================================
// Authentication Types
// =============================================================================

/**
 * Bearer token authentication (OAuth2, JWT, etc.)
 */
export interface BearerAuth {
  type: 'bearer';
  /** The bearer token */
  token: string;
}

/**
 * Basic HTTP authentication
 */
export interface BasicAuth {
  type: 'basic';
  /** Username for basic auth */
  username: string;
  /** Password for basic auth */
  password: string;
}

/**
 * API key authentication (custom header)
 */
export interface ApiKeyAuth {
  type: 'apikey';
  /** The API key value */
  token: string;
  /** The header name to use (e.g., 'X-API-Key') */
  header: string;
}

/**
 * Union type for all supported authentication methods
 */
export type AuthConfig = BearerAuth | BasicAuth | ApiKeyAuth;

// =============================================================================
// Connector Configuration
// =============================================================================

/**
 * Supported connector transport types
 */
export type ConnectorType = 'websocket' | 'rest' | 'mcp';

/**
 * Feature flags for connector capabilities
 */
export interface ConnectorFeatures {
  /** Whether the connector supports streaming responses */
  streaming: boolean;
  /** Whether voice input is supported (requires Speech Recognition API) */
  voiceInput: boolean;
  /** Whether voice output is supported (requires Speech Synthesis API) */
  voiceOutput: boolean;
}

/**
 * Configuration for a connector instance
 */
export interface ConnectorConfig {
  /** Unique identifier for this connector configuration */
  id: string;
  /** Human-readable name for the connector */
  name: string;
  /** Transport type (websocket, rest, or mcp) */
  type: ConnectorType;
  /** The endpoint URL to connect to */
  endpoint: string;
  /** Optional authentication configuration */
  auth?: AuthConfig;
  /** Feature flags for this connector */
  features: ConnectorFeatures;
  /** Whether this is the default connector to use */
  isDefault?: boolean;
}

// =============================================================================
// Event Types
// =============================================================================

/**
 * Connection status states
 */
export type ConnectionStatus = 'connecting' | 'connected' | 'disconnected' | 'error';

/**
 * Event handlers that can be registered on a connector
 */
export interface ConnectorEvents {
  /** Called when the connection is established */
  onConnect?: () => void;
  /** Called when the connection is closed */
  onDisconnect?: () => void;
  /** Called when a message (or chunk) is received */
  onMessage?: (content: string, done: boolean) => void;
  /** Called when an error occurs */
  onError?: (error: Error) => void;
  /** Called when connection status changes */
  onStatusChange?: (status: ConnectionStatus) => void;
}

// =============================================================================
// Connector Interface
// =============================================================================

/**
 * The main interface that all connectors must implement.
 *
 * @example
 * ```typescript
 * class MyConnector implements AssistantConnector {
 *   readonly config: ConnectorConfig;
 *   readonly isConnected: boolean = false;
 *
 *   async connect(): Promise<void> {
 *     // Implementation
 *   }
 *
 *   async disconnect(): Promise<void> {
 *     // Implementation
 *   }
 *
 *   async sendMessage(text: string): Promise<void> {
 *     // Implementation
 *   }
 *
 *   // ... other methods
 * }
 * ```
 */
export interface AssistantConnector {
  /** The configuration for this connector */
  readonly config: ConnectorConfig;

  /** Whether the connector is currently connected */
  readonly isConnected: boolean;

  /**
   * Establish a connection to the backend.
   * Should emit 'onConnect' event when successful.
   */
  connect(): Promise<void>;

  /**
   * Close the connection to the backend.
   * Should emit 'onDisconnect' event.
   */
  disconnect(): Promise<void>;

  /**
   * Send a message to the backend.
   * @param text - The message text to send
   */
  sendMessage(text: string): Promise<void>;

  /**
   * Register a callback for streaming response chunks.
   * @param callback - Function called with each chunk and done flag
   */
  onChunk(callback: (chunk: string, done: boolean) => void): void;

  /**
   * Set event handlers for connection lifecycle events.
   * @param events - Object containing event handler functions
   */
  setEventHandlers(events: ConnectorEvents): void;
}

// =============================================================================
// Message Types
// =============================================================================

/**
 * Role of a message sender
 */
export type MessageRole = 'user' | 'assistant' | 'system';

/**
 * A chat message
 */
export interface ChatMessage {
  /** The role of the sender */
  role: MessageRole;
  /** The message content */
  content: string;
  /** Optional timestamp (epoch ms) */
  timestamp?: number;
}

/**
 * Standard request format for sending messages
 */
export interface MessageRequest {
  /** The message or messages to send */
  message?: string;
  messages?: ChatMessage[];
  /** Whether to stream the response */
  stream?: boolean;
}

/**
 * Standard response format for non-streaming responses
 */
export interface MessageResponse {
  /** The response content (may be in various fields) */
  content?: string;
  response?: string;
  message?: string;
  text?: string;
}
