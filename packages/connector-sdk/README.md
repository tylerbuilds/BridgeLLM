# @plug-in-assistant/connector-sdk

SDK for creating custom connectors for [Plug-In Assistant](https://github.com/your-org/plug-in-assistant).

Connectors allow Plug-In Assistant to communicate with various AI backends. This SDK provides the base classes, types, and utilities needed to build your own connector.

## Installation

```bash
npm install @plug-in-assistant/connector-sdk
```

```bash
yarn add @plug-in-assistant/connector-sdk
```

```bash
pnpm add @plug-in-assistant/connector-sdk
```

## Quick Start

### 1. Create a Custom Connector

Extend the `BaseConnector` class and implement the required methods:

```typescript
import {
  BaseConnector,
  ConnectorConfig,
} from '@plug-in-assistant/connector-sdk';

export class MyConnector extends BaseConnector {
  async connect(): Promise<void> {
    this.emitStatusChange('connecting');

    // Your connection logic here
    // e.g., establish WebSocket, verify REST endpoint, etc.

    this.setConnected(true);
    this.emitStatusChange('connected');
    this.emitConnect();
  }

  async disconnect(): Promise<void> {
    // Clean up resources

    this.setConnected(false);
    this.emitStatusChange('disconnected');
    this.emitDisconnect();
  }

  async sendMessage(text: string): Promise<void> {
    if (!this.isConnected) {
      throw new Error('Not connected');
    }

    // Send message to your backend
    const response = await this.callYourBackend(text);

    // For streaming responses, call emitChunk multiple times
    this.emitChunk(response, true);
  }

  private async callYourBackend(text: string): Promise<string> {
    // Your implementation
    return `Response to: ${text}`;
  }
}
```

### 2. Configure and Use

```typescript
import { createConnectorConfig } from '@plug-in-assistant/connector-sdk';
import { MyConnector } from './my-connector';

// Create configuration
const config = createConnectorConfig({
  id: 'my-backend',
  name: 'My AI Backend',
  type: 'rest',
  endpoint: 'https://api.example.com/chat',
  auth: {
    type: 'bearer',
    token: process.env.API_TOKEN,
  },
});

// Create connector instance
const connector = new MyConnector(config);

// Set up event handlers
connector.setEventHandlers({
  onConnect: () => console.log('Connected!'),
  onDisconnect: () => console.log('Disconnected'),
  onMessage: (content, done) => {
    process.stdout.write(content);
    if (done) console.log();
  },
  onError: (error) => console.error('Error:', error),
  onStatusChange: (status) => console.log('Status:', status),
});

// Use the connector
await connector.connect();
await connector.sendMessage('Hello, AI!');
await connector.disconnect();
```

## API Reference

### Classes

#### `BaseConnector`

Abstract base class for all connectors. Provides common functionality including:

- Configuration management
- Event emission helpers
- Authentication header generation
- Connection state tracking

**Protected methods available to subclasses:**

| Method | Description |
|--------|-------------|
| `setConnected(connected)` | Update the connection state |
| `emitChunk(content, done)` | Emit a response chunk |
| `emitConnect()` | Emit the connect event |
| `emitDisconnect()` | Emit the disconnect event |
| `emitError(error)` | Emit an error event |
| `emitStatusChange(status)` | Emit a status change event |
| `getAuthHeaders()` | Get auth headers from config |
| `getEndpoint()` | Get the endpoint URL |
| `isStreamingEnabled()` | Check if streaming is enabled |

### Types

#### `ConnectorConfig`

Configuration object for a connector instance.

```typescript
interface ConnectorConfig {
  id: string;                    // Unique identifier
  name: string;                  // Display name
  type: 'websocket' | 'rest' | 'mcp';  // Transport type
  endpoint: string;              // Backend URL
  auth?: AuthConfig;             // Authentication config
  features: ConnectorFeatures;   // Feature flags
  isDefault?: boolean;           // Set as default connector
}
```

#### `ConnectorFeatures`

```typescript
interface ConnectorFeatures {
  streaming: boolean;    // Supports streaming responses
  voiceInput: boolean;   // Supports voice input
  voiceOutput: boolean;  // Supports voice output
}
```

#### `AuthConfig`

Authentication configuration (union type):

```typescript
// Bearer token (OAuth2, JWT)
type BearerAuth = {
  type: 'bearer';
  token: string;
};

// Basic HTTP auth
type BasicAuth = {
  type: 'basic';
  username: string;
  password: string;
};

// API key in custom header
type ApiKeyAuth = {
  type: 'apikey';
  token: string;
  header: string;  // e.g., 'X-API-Key'
};
```

#### `ConnectorEvents`

Event handlers for connector lifecycle:

```typescript
interface ConnectorEvents {
  onConnect?: () => void;
  onDisconnect?: () => void;
  onMessage?: (content: string, done: boolean) => void;
  onError?: (error: Error) => void;
  onStatusChange?: (status: ConnectionStatus) => void;
}
```

#### `ConnectionStatus`

```typescript
type ConnectionStatus = 'connecting' | 'connected' | 'disconnected' | 'error';
```

### Utility Functions

#### `createConnectorConfig(partial)`

Create a connector config with sensible defaults:

```typescript
const config = createConnectorConfig({
  id: 'my-connector',
  name: 'My Backend',
  type: 'rest',
  endpoint: 'https://api.example.com',
  // features defaults to: { streaming: true, voiceInput: false, voiceOutput: false }
});
```

#### `validateConnectorConfig(config)`

Validate a configuration and return any errors:

```typescript
const errors = validateConnectorConfig(config);
if (errors.length > 0) {
  console.error('Invalid config:', errors);
}
```

#### `generateAuthHeaders(auth)`

Generate HTTP headers for authentication:

```typescript
const headers = generateAuthHeaders({ type: 'bearer', token: 'abc123' });
// { Authorization: 'Bearer abc123' }
```

#### `extractContent(data)`

Extract text content from various response formats:

```typescript
extractContent({ content: 'Hello' });      // 'Hello'
extractContent({ response: 'Hi' });        // 'Hi'
extractContent({ delta: { content: 'A' }}); // 'A'
```

#### `handleStreamingResponse(body, onChunk, onDone, onError?)`

Process a streaming fetch response:

```typescript
const response = await fetch(url, { method: 'POST', body: data });

if (response.body) {
  await handleStreamingResponse(
    response.body,
    (chunk) => console.log('Chunk:', chunk),
    () => console.log('Done!'),
    (error) => console.error('Error:', error)
  );
}
```

#### `retry(fn, options?)`

Retry a function with exponential backoff:

```typescript
const result = await retry(
  () => fetch(url),
  { maxAttempts: 3, baseDelay: 1000 }
);
```

#### `isValidUrl(url, allowedProtocols?)`

Validate a URL:

```typescript
isValidUrl('https://api.example.com');  // true
isValidUrl('ws://localhost:8080');       // true
isValidUrl('ftp://files.example.com');  // false
```

## Examples

See the [examples directory](./examples) for complete connector implementations:

- **EchoConnector**: Simple echo connector for testing
- **CustomRestConnector**: REST API connector with streaming
- **CustomWebSocketConnector**: WebSocket connector with auto-reconnect

## Connector Types

### REST Connector

Best for stateless HTTP API backends. Supports both streaming (SSE) and non-streaming responses.

```typescript
const config = createConnectorConfig({
  id: 'openai',
  name: 'OpenAI API',
  type: 'rest',
  endpoint: 'https://api.openai.com/v1/chat/completions',
  auth: { type: 'bearer', token: process.env.OPENAI_API_KEY },
});
```

### WebSocket Connector

Best for real-time bidirectional communication with persistent connections.

```typescript
const config = createConnectorConfig({
  id: 'realtime',
  name: 'Realtime Backend',
  type: 'websocket',
  endpoint: 'wss://api.example.com/ws',
});
```

### MCP Connector

For Model Context Protocol servers that expose HTTP endpoints.

```typescript
const config = createConnectorConfig({
  id: 'mcp-server',
  name: 'MCP Server',
  type: 'mcp',
  endpoint: 'http://localhost:3000',
});
```

## Best Practices

1. **Always emit status changes**: Call `emitStatusChange()` during connection lifecycle
2. **Handle errors gracefully**: Wrap async operations in try/catch and emit errors
3. **Support cancellation**: For REST connectors, use `AbortController` to cancel in-flight requests
4. **Implement reconnection**: For WebSocket connectors, implement auto-reconnect with backoff
5. **Clean up resources**: In `disconnect()`, clean up all resources (close connections, cancel timers)

## TypeScript Support

This package is written in TypeScript and includes full type definitions. All exports are properly typed.

```typescript
import type {
  AssistantConnector,
  ConnectorConfig,
  ConnectorEvents,
  ConnectionStatus,
  AuthConfig,
} from '@plug-in-assistant/connector-sdk';
```

## License

MIT
