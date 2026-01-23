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
