# Create Your Own Connector

This guide shows you how to connect your custom AI assistant backend to BridgeLLM. We support three connector types: **WebSocket**, **REST**, and **MCP** (Model Context Protocol).

**Website:** [bridgellm.tylerbuilds.com](https://bridgellm.tylerbuilds.com)

## Connector Types Overview

| Type | Use Case | Real-time | Complexity |
|------|----------|-----------|------------|
| **WebSocket** | Bidirectional streaming, voice chat | Yes | Medium |
| **REST** | Request/response, simple APIs | Optional | Low |
| **MCP** | Standardized AI protocol, tool calling | Yes | High |

## WebSocket Connector

WebSocket connectors are ideal for real-time, bidirectional communication with streaming responses and voice capabilities.

### Server Requirements

Your WebSocket server must:
1. Accept WebSocket connections at a specific endpoint
2. Handle JSON messages from the client
3. Send JSON responses back to the client
4. Support authentication (optional but recommended)

### Message Protocol

#### Client → Server (User Message)

```json
{
  "type": "message",
  "content": "What's the weather today?",
  "timestamp": 1706024400000
}
```

**Fields:**
- `type`: Always `"message"` for user input
- `content`: The user's text or transcribed speech
- `timestamp`: Unix timestamp in milliseconds

#### Server → Client (Assistant Response)

**Streaming chunks:**
```json
{
  "type": "chunk",
  "content": "The weather ",
  "done": false
}
```

```json
{
  "type": "chunk",
  "content": "today is sunny.",
  "done": true
}
```

**Alternative formats** (also supported):
```json
{
  "type": "message",
  "text": "Complete response here",
  "finished": true
}
```

**Error:**
```json
{
  "type": "error",
  "message": "Service unavailable"
}
```

**Fields:**
- `type`: `"chunk"` for streaming, `"message"` for complete, `"error"` for errors
- `content` or `text`: The message content
- `done` or `finished`: `true` when message is complete

### Authentication

#### Option 1: Bearer Token (Query Parameter)

The client sends the token as a query parameter:
```
wss://your-server.com/assistant/ws?token=your_secret_token
```

**Server implementation (Node.js):**
```javascript
const WebSocket = require('ws');
const url = require('url');

const wss = new WebSocket.Server({ port: 8080 });

wss.on('connection', (ws, req) => {
  const params = url.parse(req.url, true).query;
  const token = params.token;

  if (!validateToken(token)) {
    ws.close(1008, 'Unauthorized');
    return;
  }

  ws.on('message', (data) => {
    const message = JSON.parse(data);
    handleMessage(ws, message);
  });
});
```

#### Option 2: Custom Header (HTTP Upgrade)

Check the `Authorization` header during the WebSocket upgrade:

```javascript
const server = http.createServer();
const wss = new WebSocket.Server({ noServer: true });

server.on('upgrade', (request, socket, head) => {
  const token = request.headers['authorization']?.split(' ')[1];

  if (!validateToken(token)) {
    socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
    socket.destroy();
    return;
  }

  wss.handleUpgrade(request, socket, head, (ws) => {
    wss.emit('connection', ws, request);
  });
});
```

### Complete Example: Node.js Server

```javascript
const WebSocket = require('ws');
const http = require('http');

const server = http.createServer();
const wss = new WebSocket.Server({ server });

wss.on('connection', (ws, req) => {
  console.log('Client connected');

  ws.on('message', async (data) => {
    try {
      const message = JSON.parse(data);

      if (message.type === 'message') {
        const userInput = message.content;

        // Process with your AI backend
        const response = await processWithAI(userInput);

        // Send streaming response
        for (const chunk of response.chunks) {
          ws.send(JSON.stringify({
            type: 'chunk',
            content: chunk,
            done: false
          }));

          // Simulate streaming delay
          await new Promise(resolve => setTimeout(resolve, 50));
        }

        // Send final chunk
        ws.send(JSON.stringify({
          type: 'chunk',
          content: '',
          done: true
        }));
      }
    } catch (error) {
      ws.send(JSON.stringify({
        type: 'error',
        message: error.message
      }));
    }
  });

  ws.on('close', () => {
    console.log('Client disconnected');
  });
});

server.listen(8080, () => {
  console.log('WebSocket server running on ws://localhost:8080');
});

async function processWithAI(userInput) {
  // Your AI logic here
  return {
    chunks: ['Hello', ', ', 'how ', 'can ', 'I ', 'help ', 'you?']
  };
}
```

**Python (FastAPI) Example:**

```python
from fastapi import FastAPI, WebSocket, WebSocketDisconnect, Query
from typing import Optional

app = FastAPI()

@app.websocket("/assistant/ws")
async def websocket_endpoint(
    websocket: WebSocket,
    token: Optional[str] = Query(None)
):
    # Validate token
    if not validate_token(token):
        await websocket.close(code=1008)
        return

    await websocket.accept()

    try:
        while True:
            data = await websocket.receive_json()

            if data.get("type") == "message":
                user_input = data.get("content", "")

                # Process with your AI
                async for chunk in process_with_ai(user_input):
                    await websocket.send_json({
                        "type": "chunk",
                        "content": chunk,
                        "done": False
                    })

                # Send completion
                await websocket.send_json({
                    "type": "chunk",
                    "content": "",
                    "done": True
                })

    except WebSocketDisconnect:
        print("Client disconnected")

async def process_with_ai(user_input: str):
    # Your AI logic here
    chunks = ["Hello", ", ", "how ", "can ", "I ", "help?"]
    for chunk in chunks:
        yield chunk

def validate_token(token: str) -> bool:
    # Your token validation logic
    return token == "your_secret_token"
```

### Testing Your WebSocket Server

Use `wscat` to test:
```bash
npm install -g wscat
wscat -c "ws://localhost:8080?token=your_secret_token"

# Send a message
> {"type":"message","content":"Hello","timestamp":1706024400000}
```

---

## REST Connector

REST connectors are simpler to implement and ideal for stateless request/response patterns.

### Endpoint Requirements

Your server must expose:
- **POST /your-endpoint**: Main chat endpoint
- **HEAD /your-endpoint** (optional): Health check

### Request Format

**Non-streaming:**
```bash
POST /assistant/chat HTTP/1.1
Content-Type: application/json
Authorization: Bearer your_token

{
  "message": "What's the weather today?",
  "stream": false
}
```

**Streaming (Server-Sent Events):**
```bash
POST /assistant/chat HTTP/1.1
Content-Type: application/json
Authorization: Bearer your_token

{
  "message": "What's the weather today?",
  "stream": true
}
```

### Response Format

#### Non-Streaming Response

```json
{
  "content": "The weather today is sunny with a high of 75°F.",
  "timestamp": 1706024400000
}
```

**Alternative formats** (also supported):
```json
{
  "response": "The weather today is sunny.",
  "message": "The weather today is sunny."
}
```

The client looks for `content`, `response`, or `message` fields.

#### Streaming Response (SSE)

Use Server-Sent Events format:

```
data: {"content": "The weather "}

data: {"content": "today is "}

data: {"content": "sunny."}

data: [DONE]
```

**Alternative JSON format:**
```
data: {"delta": {"content": "chunk text"}}

data: [DONE]
```

### Authentication

#### Bearer Token
```javascript
Authorization: Bearer your_secret_token
```

#### API Key (Custom Header)
```javascript
X-API-Key: your_api_key
```

#### Basic Auth
```javascript
Authorization: Basic base64(username:password)
```

### Complete Example: Node.js/Express Server

```javascript
const express = require('express');
const app = express();

app.use(express.json());

// Middleware for authentication
const authenticate = (req, res, next) => {
  const token = req.headers.authorization?.split(' ')[1];

  if (!validateToken(token)) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  next();
};

// Health check
app.head('/assistant/chat', authenticate, (req, res) => {
  res.sendStatus(200);
});

// Non-streaming endpoint
app.post('/assistant/chat', authenticate, async (req, res) => {
  const { message, stream } = req.body;

  if (!stream) {
    // Simple request/response
    const response = await processWithAI(message);
    return res.json({
      content: response,
      timestamp: Date.now()
    });
  }

  // Streaming response (SSE)
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');

  const chunks = await processWithAI(message);

  for (const chunk of chunks) {
    res.write(`data: ${JSON.stringify({ content: chunk })}\n\n`);
    await new Promise(resolve => setTimeout(resolve, 50));
  }

  res.write('data: [DONE]\n\n');
  res.end();
});

app.listen(3000, () => {
  console.log('REST server running on http://localhost:3000');
});

function validateToken(token) {
  return token === 'your_secret_token';
}

async function processWithAI(message) {
  // Your AI logic
  return 'This is a response from my AI';
}
```

**Python (FastAPI) Example:**

```python
from fastapi import FastAPI, Header, HTTPException, Depends
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
import asyncio

app = FastAPI()

class ChatRequest(BaseModel):
    message: str
    stream: bool = False

def validate_token(authorization: str = Header(None)):
    if not authorization or authorization != "Bearer your_secret_token":
        raise HTTPException(status_code=401, detail="Unauthorized")
    return True

@app.head("/assistant/chat")
async def health_check(_: bool = Depends(validate_token)):
    return {}

@app.post("/assistant/chat")
async def chat(
    request: ChatRequest,
    _: bool = Depends(validate_token)
):
    if not request.stream:
        # Simple response
        response = await process_with_ai(request.message)
        return {"content": response, "timestamp": int(time.time() * 1000)}

    # Streaming response
    async def generate():
        async for chunk in process_with_ai_streaming(request.message):
            yield f"data: {json.dumps({'content': chunk})}\n\n"
            await asyncio.sleep(0.05)
        yield "data: [DONE]\n\n"

    return StreamingResponse(
        generate(),
        media_type="text/event-stream"
    )

async def process_with_ai(message: str) -> str:
    # Your AI logic
    return "This is a response from my AI"

async def process_with_ai_streaming(message: str):
    chunks = ["This ", "is ", "a ", "streaming ", "response"]
    for chunk in chunks:
        yield chunk
```

### Testing Your REST Server

```bash
# Non-streaming
curl -X POST http://localhost:3000/assistant/chat \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer your_secret_token" \
  -d '{"message": "Hello", "stream": false}'

# Streaming
curl -X POST http://localhost:3000/assistant/chat \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer your_secret_token" \
  -d '{"message": "Hello", "stream": true}'
```

---

## MCP Connector

MCP (Model Context Protocol) is a standardized protocol for AI assistants with built-in support for tools, resources, and prompts.

### Server Requirements

Your MCP server must implement these HTTP endpoints:

- **GET /health**: Health check
- **POST /message**: Send messages (chat interface)
- **GET /tools** (optional): List available tools
- **POST /tools/:name** (optional): Call a specific tool

### Message Protocol

#### POST /message

**Request:**
```json
{
  "messages": [
    { "role": "user", "content": "What's the weather?" }
  ],
  "stream": true
}
```

**Response (non-streaming):**
```json
{
  "content": {
    "type": "text",
    "text": "The weather is sunny."
  }
}
```

**Response (streaming SSE):**
```
data: {"content": {"type": "text", "text": "The weather "}}

data: {"content": {"type": "text", "text": "is sunny."}}

data: [DONE]
```

### Tool Support (Optional)

#### GET /tools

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
          "location": { "type": "string" }
        },
        "required": ["location"]
      }
    }
  ]
}
```

#### POST /tools/:name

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
    "condition": "sunny"
  }
}
```

### Complete Example: Python MCP Server

```python
from fastapi import FastAPI, HTTPException, Depends, Header
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from typing import List, Dict, Any, Optional
import json
import asyncio

app = FastAPI()

class Message(BaseModel):
    role: str
    content: str

class ChatRequest(BaseModel):
    messages: List[Message]
    stream: bool = False

class ToolCall(BaseModel):
    arguments: Dict[str, Any]

def validate_token(authorization: str = Header(None)):
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Unauthorized")
    return True

@app.get("/health")
async def health():
    return {"status": "ok"}

@app.post("/message")
async def handle_message(
    request: ChatRequest,
    _: bool = Depends(validate_token)
):
    user_message = request.messages[-1].content if request.messages else ""

    if not request.stream:
        response = await process_message(user_message)
        return {
            "content": {
                "type": "text",
                "text": response
            }
        }

    # Streaming
    async def generate():
        async for chunk in process_message_streaming(user_message):
            data = {
                "content": {
                    "type": "text",
                    "text": chunk
                }
            }
            yield f"data: {json.dumps(data)}\n\n"
        yield "data: [DONE]\n\n"

    return StreamingResponse(generate(), media_type="text/event-stream")

@app.get("/tools")
async def list_tools(_: bool = Depends(validate_token)):
    return {
        "tools": [
            {
                "name": "get_weather",
                "description": "Get current weather",
                "parameters": {
                    "type": "object",
                    "properties": {
                        "location": {"type": "string"}
                    },
                    "required": ["location"]
                }
            }
        ]
    }

@app.post("/tools/{tool_name}")
async def call_tool(
    tool_name: str,
    request: ToolCall,
    _: bool = Depends(validate_token)
):
    if tool_name == "get_weather":
        location = request.arguments.get("location")
        return {
            "result": {
                "temperature": 72,
                "condition": "sunny",
                "location": location
            }
        }

    raise HTTPException(status_code=404, detail="Tool not found")

async def process_message(message: str) -> str:
    # Your AI logic
    return f"You said: {message}"

async def process_message_streaming(message: str):
    words = f"You said: {message}".split()
    for word in words:
        yield word + " "
        await asyncio.sleep(0.05)
```

### Testing Your MCP Server

```bash
# Health check
curl http://localhost:8000/health

# Send message
curl -X POST http://localhost:8000/message \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer your_token" \
  -d '{
    "messages": [{"role": "user", "content": "Hello"}],
    "stream": false
  }'

# List tools
curl http://localhost:8000/tools \
  -H "Authorization: Bearer your_token"

# Call tool
curl -X POST http://localhost:8000/tools/get_weather \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer your_token" \
  -d '{"arguments": {"location": "San Francisco"}}'
```

---

## Configuring Plug-In Assistant

After implementing your backend, configure the connector in Plug-In Assistant:

### WebSocket Example
```json
{
  "name": "My WebSocket Assistant",
  "type": "websocket",
  "endpoint": "wss://my-server.com/assistant/ws",
  "auth": {
    "type": "bearer",
    "token": "your_secret_token"
  },
  "features": {
    "streaming": true,
    "voiceInput": true,
    "voiceOutput": true
  }
}
```

### REST Example
```json
{
  "name": "My REST Assistant",
  "type": "rest",
  "endpoint": "https://my-server.com/assistant/chat",
  "auth": {
    "type": "apikey",
    "header": "X-API-Key",
    "token": "your_api_key"
  },
  "features": {
    "streaming": true,
    "voiceInput": false,
    "voiceOutput": false
  }
}
```

### MCP Example
```json
{
  "name": "My MCP Assistant",
  "type": "mcp",
  "endpoint": "https://my-server.com/mcp",
  "auth": {
    "type": "bearer",
    "token": "your_mcp_token"
  },
  "features": {
    "streaming": true,
    "voiceInput": true,
    "voiceOutput": true
  }
}
```

---

## Gotchas

### WebSocket
- **Reconnection**: Implement ping/pong to keep connections alive
- **Binary data**: Voice data may come as ArrayBuffer, handle separately from JSON
- **Token expiry**: Handle re-authentication if tokens expire

### REST
- **Timeouts**: Set appropriate timeouts for long-running requests
- **Streaming**: Must use SSE format with `data:` prefix
- **CORS**: Enable CORS headers for browser clients

### MCP
- **Schema validation**: MCP expects specific JSON schemas
- **Tool calling**: Complex tool responses must match the schema
- **Streaming**: Use MCP-specific content format with `type` field

### All Types
- **Authentication**: Never hardcode tokens in the client, use environment variables
- **Error handling**: Always send structured error messages
- **Rate limiting**: Implement rate limiting to prevent abuse
- **HTTPS**: Use TLS/SSL in production (wss:// and https://)

---

## Next Steps

- [API Reference](./api-reference.md) - Complete technical specification
- [Examples](../examples/) - Sample implementations
- [Deploy Guide](./deploy-backend.md) - Host your backend in production

## Need Help?

- [GitHub Discussions](https://github.com/your-org/plug-in-assistant/discussions)
- [Discord Community](https://discord.gg/your-invite)
- [Stack Overflow](https://stackoverflow.com/questions/tagged/plug-in-assistant)
