// Re-export types and base class
export { BaseConnector } from './base';
export type { AssistantConnector, ConnectorEvents } from './base';

// Import connector implementations
import type { ConnectorConfig } from '../stores/assistant';
import type { AssistantConnector } from './base';

// Lazy-load connectors to avoid circular dependency issues
export async function createConnector(config: ConnectorConfig): Promise<AssistantConnector> {
  switch (config.type) {
    case 'websocket': {
      const { WebSocketConnector } = await import('./websocket');
      return new WebSocketConnector(config);
    }
    case 'rest': {
      const { RestConnector } = await import('./rest');
      return new RestConnector(config);
    }
    case 'mcp': {
      const { MCPConnector } = await import('./mcp');
      return new MCPConnector(config);
    }
    default:
      throw new Error(`Unknown connector type: ${config.type}`);
  }
}

// Synchronous factory for when modules are already loaded
export function createConnectorSync(config: ConnectorConfig): AssistantConnector {
  // Dynamic require at runtime - modules should be loaded by now
  switch (config.type) {
    case 'websocket': {
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const { WebSocketConnector } = require('./websocket');
      return new WebSocketConnector(config);
    }
    case 'rest': {
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const { RestConnector } = require('./rest');
      return new RestConnector(config);
    }
    case 'mcp': {
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const { MCPConnector } = require('./mcp');
      return new MCPConnector(config);
    }
    default:
      throw new Error(`Unknown connector type: ${config.type}`);
  }
}
