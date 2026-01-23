import type { ConnectorConfig } from '../stores/assistant';

export interface ConnectorEvents {
  onConnect?: () => void;
  onDisconnect?: () => void;
  onMessage?: (content: string, done: boolean) => void;
  onError?: (error: Error) => void;
  onStatusChange?: (status: 'connecting' | 'connected' | 'disconnected' | 'error') => void;
}

export interface AssistantConnector {
  readonly config: ConnectorConfig;
  readonly isConnected: boolean;

  connect(): Promise<void>;
  disconnect(): Promise<void>;
  sendMessage(text: string): Promise<void>;

  // For streaming responses
  onChunk(callback: (chunk: string, done: boolean) => void): void;

  // Event handlers
  setEventHandlers(events: ConnectorEvents): void;
}

export abstract class BaseConnector implements AssistantConnector {
  protected _config: ConnectorConfig;
  protected _isConnected: boolean = false;
  protected _events: ConnectorEvents = {};
  protected _chunkCallback?: (chunk: string, done: boolean) => void;

  constructor(config: ConnectorConfig) {
    this._config = config;
  }

  get config(): ConnectorConfig {
    return this._config;
  }

  get isConnected(): boolean {
    return this._isConnected;
  }

  abstract connect(): Promise<void>;
  abstract disconnect(): Promise<void>;
  abstract sendMessage(text: string): Promise<void>;

  onChunk(callback: (chunk: string, done: boolean) => void): void {
    this._chunkCallback = callback;
  }

  setEventHandlers(events: ConnectorEvents): void {
    this._events = events;
  }

  protected emit<K extends keyof ConnectorEvents>(
    event: K,
    ...args: Parameters<NonNullable<ConnectorEvents[K]>>
  ): void {
    const handler = this._events[event];
    if (handler) {
      // @ts-expect-error - TypeScript can't infer the correct type here
      handler(...args);
    }
  }
}

// Import connectors directly (avoid circular dependencies with barrel exports)
import { WebSocketConnector } from './websocket';
import { RestConnector } from './rest';
import { MCPConnector } from './mcp';

// Factory function to create connectors based on type
export function createConnector(config: ConnectorConfig): AssistantConnector {
  switch (config.type) {
    case 'websocket':
      return new WebSocketConnector(config);
    case 'rest':
      return new RestConnector(config);
    case 'mcp':
      return new MCPConnector(config);
    default:
      throw new Error(`Unknown connector type: ${config.type}`);
  }
}
