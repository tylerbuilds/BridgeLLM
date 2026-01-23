/**
 * Plug-In Assistant Connector SDK
 *
 * This SDK provides the tools needed to create custom connectors for Plug-In Assistant.
 * Connectors allow the assistant to communicate with various AI backends.
 *
 * @packageDocumentation
 *
 * @example
 * Creating a simple connector:
 * ```typescript
 * import { BaseConnector, ConnectorConfig } from '@plug-in-assistant/connector-sdk';
 *
 * class MyConnector extends BaseConnector {
 *   async connect(): Promise<void> {
 *     this.emitStatusChange('connecting');
 *     // Your connection logic
 *     this.setConnected(true);
 *     this.emitStatusChange('connected');
 *     this.emitConnect();
 *   }
 *
 *   async disconnect(): Promise<void> {
 *     this.setConnected(false);
 *     this.emitStatusChange('disconnected');
 *     this.emitDisconnect();
 *   }
 *
 *   async sendMessage(text: string): Promise<void> {
 *     // Your message logic
 *     this.emitChunk('Response text', true);
 *   }
 * }
 * ```
 */

// =============================================================================
// Type Exports
// =============================================================================

export type {
  // Authentication
  AuthConfig,
  BearerAuth,
  BasicAuth,
  ApiKeyAuth,

  // Configuration
  ConnectorType,
  ConnectorConfig,
  ConnectorFeatures,

  // Events
  ConnectionStatus,
  ConnectorEvents,

  // Interface
  AssistantConnector,

  // Messages
  MessageRole,
  ChatMessage,
  MessageRequest,
  MessageResponse,
} from './types';

// =============================================================================
// Class Exports
// =============================================================================

export { BaseConnector } from './BaseConnector';

// =============================================================================
// Function Exports
// =============================================================================

export {
  // From BaseConnector module
  generateAuthHeaders,
  createConnectorConfig,
  validateConnectorConfig,
} from './BaseConnector';

export {
  // Content extraction
  extractContent,

  // SSE parsing
  parseSSELine,
  parseSSEChunks,
  handleStreamingResponse,

  // Message utilities
  createMessagePayload,
  createWebSocketPayload,

  // General utilities
  retry,
  debounce,
  isValidUrl,
} from './utils';

// =============================================================================
// Version
// =============================================================================

/**
 * The SDK version
 */
export const SDK_VERSION = '0.1.0';
