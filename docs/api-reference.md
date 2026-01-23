# API Reference

Complete technical reference for BridgeLLM connector interfaces, message formats, and data structures.

**Website:** [bridgellm.tylerbuilds.com](https://bridgellm.tylerbuilds.com)

## Table of Contents

- [ConnectorConfig Schema](#connectorconfig-schema)
- [Connector Interface](#connector-interface)
- [Message Formats](#message-formats)
  - [WebSocket Messages](#websocket-messages)
  - [REST Messages](#rest-messages)
  - [MCP Messages](#mcp-messages)
- [Event Types](#event-types)
- [Store Structure](#store-structure)
- [Error Handling](#error-handling)

---

## ConnectorConfig Schema

The `ConnectorConfig` object defines a connection to an AI assistant backend.

### TypeScript Definition

```typescript
interface ConnectorConfig {
  id: string;
  name: string;
  type: 'mcp' | 'websocket' | 'rest';
  endpoint: string;
  auth?: AuthConfig;
  features: FeatureConfig;
  isDefault?: boolean;
}

interface AuthConfig {
  type: 'bearer' | 'basic' | 'apikey';
  token?: string;
  username?: string;
  password?: string;
  header?: string;
}

interface FeatureConfig {
  streaming: boolean;
  voiceInput: boolean;
  voiceOutput: boolean;
}
```

### Fields

#### `id` (string, required)
Unique identifier for the connector. Generated using `crypto.randomUUID()`.

**Example:**
```typescript
id: "550e8400-e29b-41d4-a716-446655440000"
```

#### `name` (string, required)
Human-readable name displayed in the UI.

**Example:**
```typescript
name: "My Zeus Assistant"
```

#### `type` (enum, required)
Connector protocol type.

**Values:**
- `"websocket"` - WebSocket-based real-time connection
- `"rest"` - HTTP REST API with optional streaming
- `"mcp"` - Model Context Protocol over HTTP

**Example:**
```typescript
type: "websocket"
```

#### `endpoint` (string, required)
URL of the backend server.

**Format:**
- WebSocket: `ws://` or `wss://`
- REST: `http://` or `https://`
- MCP: `http://` or `https://`

**Examples:**
```typescript
// WebSocket
endpoint: "wss://assistant.example.com/ws"

// REST
endpoint: "https://api.example.com/chat"

// MCP
endpoint: "https://mcp.example.com"
```

#### `auth` (object, optional)
Authentication configuration.

**Type: Bearer Token**
```typescript
auth: {
  type: "bearer",
  token: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

**Type: Basic Auth**
```typescript
auth: {
  type: "basic",
  username: "user@example.com",
  password: "secret_password"
}
```

**Type: API Key**
```typescript
auth: {
  type: "apikey",
  token: "sk-1234567890abcdef",
  header: "X-API-Key"  // Custom header name
}
```

#### `features` (object, required)
Capability flags for the connector.

```typescript
features: {
  streaming: true,      // Supports real-time streaming responses
  voiceInput: true,     // Can process voice/audio input
  voiceOutput: true     // Can generate voice/audio output
}
```

#### `isDefault` (boolean, optional)
Whether this is the default connector. Only one connector should have `isDefault: true`.

```typescript
isDefault: true
```

### Complete Example

```typescript
const connector: ConnectorConfig = {
  id: "550e8400-e29b-41d4-a716-446655440000",
  name: "Production Assistant",
  type: "websocket",
  endpoint: "wss://assistant.mycompany.com/ws",
  auth: {
    type: "bearer",
    token: process.env.ASSISTANT_TOKEN
  },
  features: {
    streaming: true,
    voiceInput: true,
    voiceOutput: true
  },
  isDefault: true
}
```

---

## Connector Interface

All connector implementations must implement the `AssistantConnector` interface.

### TypeScript Definition

```typescript
interface AssistantConnector {
  readonly config: ConnectorConfig;
  readonly isConnected: boolean;

  connect(): Promise<void>;
  disconnect(): Promise<void>;
  sendMessage(text: string): Promise<void>;
  onChunk(callback: (chunk: string, done: boolean) => void): void;
  setEventHandlers(events: ConnectorEvents): void;
}

interface ConnectorEvents {
  onConnect?: () => void;
  onDisconnect?: () => void;
  onMessage?: (content: string, done: boolean) => void;
  onError?: (error: Error) => void;
  onStatusChange?: (status: ConnectorStatus) => void;
}

type ConnectorStatus = 'connecting' | 'connected' | 'disconnected' | 'error';
```

### Methods

#### `connect(): Promise<void>`

Establishes connection to the backend server.

**Behavior:**
- WebSocket: Opens WebSocket connection
- REST: Performs HEAD request to verify endpoint
- MCP: Calls `/health` endpoint

**Throws:**
- Connection refused
- Authentication failed
- Network timeout

**Example:**
```typescript
await connector.connect();
// connector.isConnected === true
```

#### `disconnect(): Promise<void>`

Closes connection to the backend server.

**Behavior:**
- WebSocket: Closes WebSocket, cancels reconnection
- REST: Aborts in-flight requests
- MCP: Cleanup and state reset

**Example:**
```typescript
await connector.disconnect();
// connector.isConnected === false
```

#### `sendMessage(text: string): Promise<void>`

Sends a user message to the backend.

**Parameters:**
- `text` (string): User's message text

**Behavior:**
- Formats message according to protocol
- Sends to backend
- Triggers `onMessage` events for responses

**Throws:**
- Not connected
- Network error
- Server error

**Example:**
```typescript
await connector.sendMessage("What's the weather today?");
```

#### `onChunk(callback: (chunk: string, done: boolean) => void): void`

Registers a callback for streaming response chunks.

**Parameters:**
- `callback`: Function called for each response chunk
  - `chunk` (string): Text content of the chunk
  - `done` (boolean): `true` if this is the final chunk

**Example:**
```typescript
let fullResponse = '';

connector.onChunk((chunk, done) => {
  fullResponse += chunk;

  if (done) {
    console.log('Complete response:', fullResponse);
  }
});
```

#### `setEventHandlers(events: ConnectorEvents): void`

Sets event handlers for connection lifecycle.

**Parameters:**
- `events` (ConnectorEvents): Object with optional event handlers

**Example:**
```typescript
connector.setEventHandlers({
  onConnect: () => console.log('Connected!'),
  onDisconnect: () => console.log('Disconnected'),
  onError: (error) => console.error('Error:', error),
  onStatusChange: (status) => console.log('Status:', status),
  onMessage: (content, done) => {
    if (done) console.log('Message complete:', content);
  }
});
```

### Properties

#### `config: ConnectorConfig` (readonly)

The connector's configuration object.

```typescript
console.log(connector.config.name); // "Production Assistant"
```

#### `isConnected: boolean` (readonly)

Current connection state.

```typescript
if (connector.isConnected) {
  await connector.sendMessage("Hello");
}
```

---

## Message Formats

### WebSocket Messages

#### Client → Server

**User Message:**
```json
{
  "type": "message",
  "content": "What's the weather today?",
  "timestamp": 1706024400000
}
```

**Fields:**
- `type` (string): Message type, always `"message"` for user input
- `content` (string): User's text message
- `timestamp` (number): Unix timestamp in milliseconds

#### Server → Client

**Streaming Chunk:**
```json
{
  "type": "chunk",
  "content": "The weather is ",
  "done": false
}
```

**Final Chunk:**
```json
{
  "type": "chunk",
  "content": "sunny and 75°F.",
  "done": true
}
```

**Fields:**
- `type` (string): `"chunk"`, `"message"`, or `"error"`
- `content` or `text` (string): Message content
- `done` or `finished` (boolean): Whether message is complete

**Error Message:**
```json
{
  "type": "error",
  "message": "Service temporarily unavailable"
}
```

**Alternative Formats (Supported):**

The connector also accepts these formats:

```json
// Alternative chunk format
{
  "type": "message",
  "text": "Hello",
  "finished": false
}

// Complete message
{
  "type": "message",
  "message": "Complete response here",
  "finished": true
}
```

### REST Messages

#### Request (POST /endpoint)

**Non-Streaming:**
```json
{
  "message": "What's the weather today?",
  "stream": false
}
```

**Streaming:**
```json
{
  "message": "What's the weather today?",
  "stream": true
}
```

**Headers:**
```
Content-Type: application/json
Authorization: Bearer <token>
```

#### Response (Non-Streaming)

**Success:**
```json
{
  "content": "The weather today is sunny and 75°F.",
  "timestamp": 1706024400000
}
```

**Alternative Formats (Supported):**
```json
// Using "response" field
{
  "response": "The weather today is sunny."
}

// Using "message" field
{
  "message": "The weather today is sunny."
}
```

The connector checks for `content`, `response`, or `message` fields in that order.

**Error:**
```json
{
  "error": "Service unavailable",
  "code": "SERVICE_ERROR"
}
```

#### Response (Streaming SSE)

**Format:**
```
Content-Type: text/event-stream
Cache-Control: no-cache
Connection: keep-alive

data: {"content": "The weather "}

data: {"content": "today is "}

data: {"content": "sunny."}

data: [DONE]
```

**Alternative Format:**
```
data: {"delta": {"content": "chunk text"}}

data: [DONE]
```

The connector looks for:
1. `content` field
2. `delta.content` field
3. Raw data string

**Special Marker:**
- `data: [DONE]` signals the end of the stream

### MCP Messages

#### Request (POST /message)

```json
{
  "messages": [
    { "role": "system", "content": "You are a helpful assistant." },
    { "role": "user", "content": "What's the weather today?" }
  ],
  "stream": false
}
```

**Fields:**
- `messages` (array): Conversation history
  - `role` (string): `"system"`, `"user"`, or `"assistant"`
  - `content` (string): Message text
- `stream` (boolean): Enable streaming responses

#### Response (Non-Streaming)

```json
{
  "content": {
    "type": "text",
    "text": "The weather today is sunny and 75°F."
  }
}
```

**Alternative Formats:**
```json
// Simple string
{
  "content": "The weather is sunny."
}

// Using "response" field
{
  "response": "The weather is sunny."
}
```

#### Response (Streaming SSE)

```
data: {"content": {"type": "text", "text": "The weather "}}

data: {"content": {"type": "text", "text": "is sunny."}}

data: [DONE]
```

#### Tool List (GET /tools)

**Response:**
```json
{
  "tools": [
    {
      "name": "get_weather",
      "description": "Get current weather for a location",
      "parameters": {
        "type": "object",
        "properties": {
          "location": {
            "type": "string",
            "description": "City name or zip code"
          }
        },
        "required": ["location"]
      }
    }
  ]
}
```

#### Tool Call (POST /tools/:name)

**Request:**
```json
{
  "arguments": {
    "location": "San Francisco"
  }
}
```

**Response:**
```json
{
  "result": {
    "temperature": 68,
    "condition": "partly cloudy",
    "humidity": 65
  }
}
```

---

## Event Types

### ConnectorEvents

Events emitted by connectors during their lifecycle.

#### `onConnect: () => void`

Fired when connection is successfully established.

**Example:**
```typescript
onConnect: () => {
  console.log('Connection established');
  updateUIStatus('connected');
}
```

#### `onDisconnect: () => void`

Fired when connection is closed (intentionally or due to error).

**Example:**
```typescript
onDisconnect: () => {
  console.log('Connection closed');
  updateUIStatus('disconnected');
}
```

#### `onMessage: (content: string, done: boolean) => void`

Fired for each message chunk received from the backend.

**Parameters:**
- `content` (string): Message text chunk
- `done` (boolean): `true` if this is the final chunk

**Example:**
```typescript
let buffer = '';

onMessage: (content, done) => {
  buffer += content;

  if (done) {
    displayMessage(buffer);
    buffer = '';
  }
}
```

#### `onError: (error: Error) => void`

Fired when an error occurs.

**Parameters:**
- `error` (Error): Error object with details

**Example:**
```typescript
onError: (error) => {
  console.error('Connector error:', error.message);
  showErrorNotification(error.message);
}
```

#### `onStatusChange: (status: ConnectorStatus) => void`

Fired when connection status changes.

**Parameters:**
- `status` (ConnectorStatus): New status value
  - `"connecting"` - Attempting to connect
  - `"connected"` - Successfully connected
  - `"disconnected"` - Not connected
  - `"error"` - Error state

**Example:**
```typescript
onStatusChange: (status) => {
  switch (status) {
    case 'connecting':
      showSpinner();
      break;
    case 'connected':
      hideSpinner();
      enableInput();
      break;
    case 'disconnected':
      disableInput();
      break;
    case 'error':
      showErrorState();
      break;
  }
}
```

---

## Store Structure

The application uses Zustand for state management. Here's the complete store schema:

### AssistantState Interface

```typescript
interface AssistantState {
  // Status
  status: AssistantStatus;
  setStatus: (status: AssistantStatus) => void;

  // Connection
  connected: boolean;
  setConnected: (connected: boolean) => void;
  activeConnectorId: string | null;
  setActiveConnector: (id: string | null) => void;

  // Connectors
  connectors: ConnectorConfig[];
  addConnector: (connector: ConnectorConfig) => void;
  updateConnector: (id: string, updates: Partial<ConnectorConfig>) => void;
  removeConnector: (id: string) => void;
  getActiveConnector: () => ConnectorConfig | undefined;

  // Messages
  messages: Message[];
  addMessage: (message: Omit<Message, 'id' | 'timestamp'>) => void;
  clearMessages: () => void;

  // Settings
  settings: Settings;
  updateSettings: (settings: Partial<Settings>) => void;

  // UI
  view: 'main' | 'settings' | 'connectors';
  setView: (view: AssistantState['view']) => void;
}

type AssistantStatus = 'idle' | 'listening' | 'thinking' | 'speaking' | 'error';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: number;
}

interface Settings {
  wakeWord: string;
  wakeWordEnabled: boolean;
  hotkey: string;
  voiceOutputEnabled: boolean;
  theme: 'dark' | 'light';
}
```

### Store Actions

#### Status Management

```typescript
// Get current status
const status = useAssistantStore(state => state.status);

// Update status
const setStatus = useAssistantStore(state => state.setStatus);
setStatus('listening');
```

#### Connection Management

```typescript
// Check connection state
const connected = useAssistantStore(state => state.connected);

// Update connection state
const setConnected = useAssistantStore(state => state.setConnected);
setConnected(true);

// Active connector
const activeConnectorId = useAssistantStore(state => state.activeConnectorId);
const setActiveConnector = useAssistantStore(state => state.setActiveConnector);
setActiveConnector('550e8400-e29b-41d4-a716-446655440000');

// Get active connector config
const getActiveConnector = useAssistantStore(state => state.getActiveConnector);
const connector = getActiveConnector();
```

#### Connector Management

```typescript
// Get all connectors
const connectors = useAssistantStore(state => state.connectors);

// Add connector
const addConnector = useAssistantStore(state => state.addConnector);
addConnector({
  id: crypto.randomUUID(),
  name: "My Assistant",
  type: "websocket",
  endpoint: "wss://example.com/ws",
  features: {
    streaming: true,
    voiceInput: true,
    voiceOutput: true
  }
});

// Update connector
const updateConnector = useAssistantStore(state => state.updateConnector);
updateConnector('connector-id', {
  name: "Updated Name",
  auth: {
    type: "bearer",
    token: "new-token"
  }
});

// Remove connector
const removeConnector = useAssistantStore(state => state.removeConnector);
removeConnector('connector-id');
```

#### Message Management

```typescript
// Get messages
const messages = useAssistantStore(state => state.messages);

// Add message
const addMessage = useAssistantStore(state => state.addMessage);
addMessage({
  role: 'user',
  content: 'Hello!'
});

// Clear messages
const clearMessages = useAssistantStore(state => state.clearMessages);
clearMessages();
```

#### Settings Management

```typescript
// Get settings
const settings = useAssistantStore(state => state.settings);

// Update settings
const updateSettings = useAssistantStore(state => state.updateSettings);
updateSettings({
  wakeWord: 'Hey Computer',
  theme: 'light'
});
```

### Persistence

The store persists the following to localStorage:
- `connectors` - All connector configurations
- `activeConnectorId` - Currently active connector
- `settings` - User preferences

**Storage key:** `plug-in-assistant-storage`

**Data is NOT persisted:**
- `status` - Reset to `'idle'` on app start
- `connected` - Reset to `false` on app start
- `messages` - Cleared on app restart
- `view` - Reset to `'main'` on app start

---

## Error Handling

### Error Types

#### Connection Errors

**WebSocket:**
- `Failed to connect` - Connection refused
- `WebSocket connection error` - Generic WebSocket error
- Network errors automatically trigger reconnection (up to 5 attempts)

**REST:**
- `Server returned 401` - Authentication failed
- `Server returned 403` - Forbidden
- `Server returned 404` - Endpoint not found
- `Server returned 500` - Server error

**MCP:**
- `MCP connector requires an HTTP(S) endpoint in browser mode` - Invalid protocol
- `MCP server returned <status>` - HTTP error

#### Runtime Errors

**Not Connected:**
```typescript
throw new Error('Not connected');
```

Thrown when trying to send a message without an active connection.

**Handling:**
```typescript
try {
  await connector.sendMessage(text);
} catch (error) {
  if (error.message === 'Not connected') {
    await connector.connect();
    await connector.sendMessage(text);
  }
}
```

### Error Events

Errors are propagated through the `onError` event handler:

```typescript
connector.setEventHandlers({
  onError: (error) => {
    // Log error
    console.error('Connector error:', error);

    // Update UI
    showErrorNotification(error.message);

    // Update store
    useAssistantStore.getState().setStatus('error');
  }
});
```

### Retry Logic

**WebSocket Reconnection:**

The WebSocket connector implements automatic reconnection with exponential backoff:

- Max attempts: 5
- Initial delay: 1 second
- Delay multiplier: 1x attempt number (1s, 2s, 3s, 4s, 5s)

**Disable reconnection:**
```typescript
await connector.disconnect(); // Sets shouldReconnect = false
```

**Re-enable reconnection:**
```typescript
connector.enableReconnect(); // WebSocket connector only
```

---

## Advanced Usage

### Custom Connector Implementation

To create a custom connector, extend `BaseConnector`:

```typescript
import { BaseConnector } from './base';
import type { ConnectorConfig } from '../stores/assistant';

export class CustomConnector extends BaseConnector {
  constructor(config: ConnectorConfig) {
    super(config);
  }

  async connect(): Promise<void> {
    this.emit('onStatusChange', 'connecting');

    try {
      // Your connection logic here
      this._isConnected = true;
      this.emit('onStatusChange', 'connected');
      this.emit('onConnect');
    } catch (error) {
      this.emit('onStatusChange', 'error');
      this.emit('onError', error);
      throw error;
    }
  }

  async disconnect(): Promise<void> {
    // Your disconnection logic here
    this._isConnected = false;
    this.emit('onStatusChange', 'disconnected');
    this.emit('onDisconnect');
  }

  async sendMessage(text: string): Promise<void> {
    if (!this._isConnected) {
      throw new Error('Not connected');
    }

    // Your message sending logic
    // Call this._chunkCallback for streaming
    if (this._chunkCallback) {
      this._chunkCallback('Response chunk', false);
      this._chunkCallback('', true); // Done
    }

    // Emit events
    this.emit('onMessage', 'Response chunk', true);
  }
}
```

### Factory Function

Register your custom connector:

```typescript
import { createConnector } from './connectors/base';
import { CustomConnector } from './connectors/custom';

export function createConnector(config: ConnectorConfig): AssistantConnector {
  switch (config.type) {
    case 'websocket':
      return new WebSocketConnector(config);
    case 'rest':
      return new RestConnector(config);
    case 'mcp':
      return new MCPConnector(config);
    case 'custom':
      return new CustomConnector(config);
    default:
      throw new Error(`Unknown connector type: ${config.type}`);
  }
}
```

---

## Version History

- **v1.0.0** (2026-01-23) - Initial release
  - WebSocket, REST, and MCP connectors
  - Bearer, Basic, and API Key authentication
  - Streaming and non-streaming responses
  - Event-based architecture

---

## See Also

- [Getting Started](./getting-started.md) - User guide
- [Create Connector](./create-connector.md) - Backend implementation guide
- [Examples](../examples/) - Sample implementations
