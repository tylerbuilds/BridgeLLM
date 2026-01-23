# Plug-In Assistant

A cross-platform desktop AI assistant that can connect to **any** AI backend via WebSocket, REST API, or MCP protocol.

![Tauri](https://img.shields.io/badge/Tauri-2.0-blue) ![React](https://img.shields.io/badge/React-19-blue) ![TypeScript](https://img.shields.io/badge/TypeScript-5.6-blue) ![License](https://img.shields.io/badge/License-MIT-green)

## Features

- **Universal Backend Support** - Connect to any AI assistant backend
- **Three Connection Types** - WebSocket (real-time), REST API, MCP protocol
- **System Tray** - Always-on assistant, runs in background
- **Global Hotkey** - `Ctrl+Space` to toggle window
- **Wake Word** - "Hey Porcupine" voice activation (optional)
- **Streaming Responses** - Real-time token streaming
- **Cross-Platform** - Linux, macOS, Windows

## Quick Start

### Install Pre-built

Download from [Releases](https://github.com/tylerbuilds/plug-in-assistant/releases):
- **Linux**: `.deb` or `.AppImage`
- **macOS**: `.dmg` (Universal)
- **Windows**: `.msi` or `.exe`

### Build from Source

```bash
# Prerequisites: Node.js 18+, Rust 1.70+

git clone https://github.com/tylerbuilds/plug-in-assistant.git
cd plug-in-assistant
npm install
npm run tauri dev
```

## Connect Your Backend

The Plug-In Assistant can connect to any AI backend that implements one of these protocols:

### WebSocket (Recommended for Real-time)

Your backend needs a WebSocket endpoint that:

1. **Accepts connections** at `wss://your-server.com/ws`
2. **Authenticates** via first message: `{"type": "auth", "token": "..."}`
3. **Receives messages**: `{"type": "message", "content": "user text", "timestamp": 123}`
4. **Sends streaming responses**:
   ```json
   {"type": "chunk", "content": "Hello ", "done": false}
   {"type": "chunk", "content": "world!", "done": true}
   ```

### REST API

Your backend needs an HTTP endpoint that:

1. **POST** to `https://your-server.com/chat`
2. **Request**: `{"message": "user text", "stream": true}`
3. **Response** (SSE): `data: {"content": "chunk"}\n\n`

### MCP Protocol

Standard Model Context Protocol over HTTP at `https://your-server.com/mcp`.

---

## Zeus Backend Integration

If you're running a Zeus assistant on your VPS, here's how to connect it:

### What Zeus Needs

Zeus needs to expose a **WebSocket endpoint** that the desktop app can connect to. This involves:

1. A WebSocket server (Python/Node.js) that handles real-time chat
2. A secure endpoint URL (wss://) with SSL certificate
3. Token-based authentication for security
4. Integration with your Zeus AI processing logic

### Zeus Agent Setup Prompt

Copy this prompt to your Zeus agent to set up the integration:

```
Set up a WebSocket endpoint for the Plug-In Assistant desktop app to connect to.

Requirements:
1. Create a FastAPI WebSocket endpoint at /assistant/ws
2. Accept bearer token authentication (check query param or first message)
3. Handle incoming messages: {"type": "message", "content": "...", "timestamp": ...}
4. Handle auth messages: {"type": "auth", "token": "..."}
5. Send streaming responses as chunks: {"type": "chunk", "content": "...", "done": bool}
6. Integrate with the existing Zeus AI processing pipeline
7. Add nginx configuration for wss:// proxy
8. Create a systemd service for the WebSocket server
9. Generate a secure bearer token and store in environment

The desktop app will connect via:
wss://your-domain.com/assistant/ws

First message after connect will be auth:
{"type": "auth", "token": "BEARER_TOKEN"}

Then user messages:
{"type": "message", "content": "Hello Zeus", "timestamp": 1706024400000}

Respond with streaming chunks:
{"type": "chunk", "content": "Hello! ", "done": false}
{"type": "chunk", "content": "How can I help?", "done": true}
```

### Example Zeus Implementation (Python)

```python
# zeus_ws.py
from fastapi import FastAPI, WebSocket, WebSocketDisconnect
import os

app = FastAPI()
TOKEN = os.environ["ZEUS_ASSISTANT_TOKEN"]

@app.websocket("/assistant/ws")
async def websocket_endpoint(websocket: WebSocket):
    await websocket.accept()
    authenticated = False

    try:
        while True:
            data = await websocket.receive_json()

            # Handle authentication
            if data.get("type") == "auth":
                if data.get("token") == TOKEN:
                    authenticated = True
                    await websocket.send_json({"type": "status", "authenticated": True})
                else:
                    await websocket.close(code=4001, reason="Unauthorized")
                    return
                continue

            if not authenticated:
                await websocket.close(code=4001, reason="Not authenticated")
                return

            # Handle user message
            if data.get("type") == "message":
                user_message = data.get("content", "")

                # Your Zeus AI processing here
                response = await your_zeus_ai_function(user_message)

                # Stream response
                for i, word in enumerate(response.split()):
                    await websocket.send_json({
                        "type": "chunk",
                        "content": word + " ",
                        "done": i == len(response.split()) - 1
                    })

    except WebSocketDisconnect:
        pass
```

### Nginx Configuration

```nginx
location /assistant/ws {
    proxy_pass http://127.0.0.1:8000;
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection "upgrade";
    proxy_set_header Host $host;
    proxy_read_timeout 86400;
}
```

### Desktop App Configuration

1. Open Plug-In Assistant
2. Click Settings (gear icon)
3. Add Connector:
   - **Name**: Zeus Assistant
   - **Type**: WebSocket
   - **Endpoint**: `wss://your-domain.com/assistant/ws`
   - **Auth**: Bearer Token → `your-secret-token`
4. Set as Default
5. Start chatting!

---

## Development

```bash
# Run development server
npm run tauri dev

# Build for production
npm run tauri build

# Run tests
npm test

# Lint
npm run lint
```

## Documentation

- [Getting Started](./docs/getting-started.md) - Installation and usage
- [Create a Connector](./docs/create-connector.md) - Build your own backend
- [API Reference](./docs/api-reference.md) - TypeScript API docs

## Connector SDK

Build custom connectors with the SDK:

```bash
npm install @plug-in-assistant/connector-sdk
```

```typescript
import { BaseConnector, ConnectorConfig } from '@plug-in-assistant/connector-sdk';

class MyConnector extends BaseConnector {
  async connect() { /* ... */ }
  async disconnect() { /* ... */ }
  async sendMessage(text: string) { /* ... */ }
}
```

See [packages/connector-sdk](./packages/connector-sdk) for details.

## Security

- All credentials stored securely (not in localStorage)
- HTTPS/WSS required in production
- Private IP endpoints blocked (SSRF protection)
- Protocol-level authentication (tokens not in URLs)

## License

MIT
