# Plug-In Assistant

A cross-platform desktop AI assistant that can connect to **any** AI backend via WebSocket, REST API, or MCP protocol.

![Tauri](https://img.shields.io/badge/Tauri-2.0-blue) ![React](https://img.shields.io/badge/React-19-blue) ![TypeScript](https://img.shields.io/badge/TypeScript-5.6-blue) ![License](https://img.shields.io/badge/License-MIT-green)

## Features

- **Universal Backend Support** - Connect to any AI assistant backend
- **Three Connection Types** - WebSocket (real-time), REST API, MCP protocol
- **Wake Word Detection** - Say "Computer" to activate (native Vosk recognition)
- **Conversation Mode** - Natural back-and-forth without repeating wake word
- **Voice Output** - Text-to-speech responses (Web Speech API)
- **Retro Themes** - 6 themes from 70s mainframe to 2020s glassmorphism
- **Keyboard Shortcuts** - `Ctrl+Space` toggle, `Ctrl+Enter` send, `Escape` clear
- **System Tray** - Always-on assistant, runs in background
- **Streaming Responses** - Real-time token streaming with typing animation
- **Cross-Platform** - Linux, macOS, Windows

## Quick Start

### Install Pre-built

Download from [Releases](https://github.com/tylerbuilds/plug-in-assistant/releases):
- **Linux**: `.deb`, `.rpm`, or `.AppImage`
- **macOS**: `.dmg` (Universal)
- **Windows**: `.msi` or `.exe`

### Build from Source

```bash
# Prerequisites: Node.js 18+, Rust 1.70+

git clone https://github.com/tylerbuilds/plug-in-assistant.git
cd plug-in-assistant
npm install
npm run tauri dev      # Development
npm run tauri build    # Production
```

---

## Adding Your AI Assistant

### Via the Settings UI (Easiest)

1. **Open Settings** - Click the gear icon or press the settings button
2. **Add Connector** - Click "Add Connector"
3. **Fill in the form**:

| Field | Description | Example |
|-------|-------------|---------|
| **Name** | Display name for your assistant | "My ChatGPT" |
| **Type** | Connection protocol | WebSocket / REST / MCP |
| **Endpoint** | Your backend URL | `wss://api.example.com/chat` |
| **Auth Type** | Authentication method | Bearer Token / Basic / API Key |
| **Token** | Your authentication token | `sk-xxx...` |
| **Streaming** | Enable real-time streaming | ✓ |
| **Voice Input** | Backend supports voice | ✓ |
| **Voice Output** | Enable TTS responses | ✓ |

4. **Set as Default** - Click [SET DEF] to make it your primary assistant
5. **Start Chatting!**

### Connector Configuration

```typescript
{
  name: "My Assistant",           // Display name
  type: "websocket",              // "websocket" | "rest" | "mcp"
  endpoint: "wss://...",          // Backend URL
  auth: {
    type: "bearer",               // "bearer" | "basic" | "apikey"
    token: "your-secret-token",   // For bearer/apikey
    username: "",                 // For basic auth
    password: "",                 // For basic auth
    header: "X-API-Key",          // Custom header for apikey type
  },
  features: {
    streaming: true,              // Real-time token streaming
    voiceInput: true,             // Voice transcription support
    voiceOutput: true,            // TTS response support
  }
}
```

---

## Protocol Specifications

### WebSocket (Recommended)

Best for real-time streaming responses.

**Your backend must:**

1. Accept WebSocket connections at your endpoint
2. Handle authentication message:
   ```json
   {"type": "auth", "token": "your-bearer-token"}
   ```
3. Respond with auth status:
   ```json
   {"type": "status", "authenticated": true}
   ```
4. Handle user messages:
   ```json
   {"type": "message", "content": "Hello!", "timestamp": 1706024400000}
   ```
5. Send streaming responses:
   ```json
   {"type": "chunk", "content": "Hello ", "done": false}
   {"type": "chunk", "content": "there!", "done": true}
   ```
6. **(Optional) Send Kokoro TTS audio** for high-quality voice:
   ```json
   {"type": "audio", "audio": "base64-encoded-wav-data", "done": false}
   {"type": "audio", "audio": "base64-encoded-wav-data", "done": true}
   ```
   Or include audio with text:
   ```json
   {"type": "chunk", "content": "Hello!", "audio": "base64...", "done": true}
   ```

### REST API

For simpler HTTP-based backends.

**Your backend must:**

1. Accept POST requests at your endpoint
2. Handle Authorization header: `Bearer your-token`
3. Request body:
   ```json
   {"message": "Hello!", "stream": true}
   ```
4. Response (Server-Sent Events for streaming):
   ```
   data: {"content": "Hello "}
   data: {"content": "there!"}
   data: [DONE]
   ```

### MCP Protocol

Standard Model Context Protocol for Claude-compatible backends.

Endpoint: `https://your-server.com/mcp`

---

## Example Backend Implementations

### Python (FastAPI + WebSocket)

```python
from fastapi import FastAPI, WebSocket, WebSocketDisconnect
import os

app = FastAPI()
TOKEN = os.environ.get("ASSISTANT_TOKEN", "your-secret")

@app.websocket("/chat")
async def chat_endpoint(websocket: WebSocket):
    await websocket.accept()
    authenticated = False

    try:
        while True:
            data = await websocket.receive_json()

            # Authentication
            if data.get("type") == "auth":
                if data.get("token") == TOKEN:
                    authenticated = True
                    await websocket.send_json({"type": "status", "authenticated": True})
                else:
                    await websocket.close(code=4001)
                    return
                continue

            if not authenticated:
                await websocket.close(code=4001)
                return

            # Handle message
            if data.get("type") == "message":
                user_text = data.get("content", "")

                # Your AI processing here
                response = await your_ai_function(user_text)

                # Stream response word by word
                words = response.split()
                for i, word in enumerate(words):
                    await websocket.send_json({
                        "type": "chunk",
                        "content": word + " ",
                        "done": i == len(words) - 1
                    })

    except WebSocketDisconnect:
        pass
```

### Node.js (Express + ws)

```javascript
const WebSocket = require('ws');
const wss = new WebSocket.Server({ port: 8080 });

const TOKEN = process.env.ASSISTANT_TOKEN || 'your-secret';

wss.on('connection', (ws) => {
  let authenticated = false;

  ws.on('message', async (message) => {
    const data = JSON.parse(message);

    // Authentication
    if (data.type === 'auth') {
      if (data.token === TOKEN) {
        authenticated = true;
        ws.send(JSON.stringify({ type: 'status', authenticated: true }));
      } else {
        ws.close(4001, 'Unauthorized');
      }
      return;
    }

    if (!authenticated) {
      ws.close(4001, 'Not authenticated');
      return;
    }

    // Handle message
    if (data.type === 'message') {
      const response = await yourAIFunction(data.content);

      // Stream response
      const words = response.split(' ');
      for (let i = 0; i < words.length; i++) {
        ws.send(JSON.stringify({
          type: 'chunk',
          content: words[i] + ' ',
          done: i === words.length - 1
        }));
      }
    }
  });
});
```

### OpenAI-Compatible Proxy

```python
from fastapi import FastAPI, WebSocket
from openai import OpenAI
import os

app = FastAPI()
client = OpenAI(api_key=os.environ["OPENAI_API_KEY"])
TOKEN = os.environ["ASSISTANT_TOKEN"]

@app.websocket("/chat")
async def chat(websocket: WebSocket):
    await websocket.accept()
    authenticated = False

    while True:
        data = await websocket.receive_json()

        if data.get("type") == "auth":
            authenticated = data.get("token") == TOKEN
            await websocket.send_json({"type": "status", "authenticated": authenticated})
            continue

        if not authenticated:
            continue

        if data.get("type") == "message":
            stream = client.chat.completions.create(
                model="gpt-4",
                messages=[{"role": "user", "content": data["content"]}],
                stream=True
            )

            for chunk in stream:
                if chunk.choices[0].delta.content:
                    await websocket.send_json({
                        "type": "chunk",
                        "content": chunk.choices[0].delta.content,
                        "done": False
                    })

            await websocket.send_json({"type": "chunk", "content": "", "done": True})
```

### With Kokoro TTS (High-Quality Voice)

```python
from fastapi import FastAPI, WebSocket
import subprocess
import base64
import os

app = FastAPI()
TOKEN = os.environ["ASSISTANT_TOKEN"]

async def generate_kokoro_audio(text: str) -> str:
    """Generate audio using Kokoro TTS and return base64."""
    # Adjust path to your Kokoro installation
    result = subprocess.run(
        ["kokoro", "--text", text, "--output", "/tmp/tts.wav"],
        capture_output=True
    )
    if result.returncode == 0:
        with open("/tmp/tts.wav", "rb") as f:
            return base64.b64encode(f.read()).decode()
    return ""

@app.websocket("/chat")
async def chat(websocket: WebSocket):
    await websocket.accept()
    authenticated = False

    while True:
        data = await websocket.receive_json()

        if data.get("type") == "auth":
            authenticated = data.get("token") == TOKEN
            await websocket.send_json({"type": "status", "authenticated": authenticated})
            continue

        if not authenticated:
            continue

        if data.get("type") == "message":
            # Your AI processing
            response = await your_ai_function(data["content"])

            # Send text chunk
            await websocket.send_json({
                "type": "chunk",
                "content": response,
                "done": False
            })

            # Generate and send Kokoro audio
            audio_b64 = await generate_kokoro_audio(response)
            if audio_b64:
                await websocket.send_json({
                    "type": "audio",
                    "audio": audio_b64,
                    "done": True
                })
            else:
                # No audio, just finish text
                await websocket.send_json({"type": "chunk", "content": "", "done": True})
```

---

## Nginx Configuration (for WSS)

```nginx
location /chat {
    proxy_pass http://127.0.0.1:8000;
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection "upgrade";
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_read_timeout 86400;
}
```

---

## Themes

6 retro-inspired themes available in Settings:

| Theme | Era | Style |
|-------|-----|-------|
| **Winamp** | 2000s | Classic green-on-black terminal |
| **Mainframe** | 1970s | Amber phosphor CRT |
| **Homebrew** | 1980s | C64 blue |
| **Desktop** | 1990s | Windows 3.1 teal |
| **Modern** | 2010s | Clean material design |
| **Futuristic** | 2020s | Glassmorphism dark |

---

## Keyboard Shortcuts

| Shortcut | Action |
|----------|--------|
| `Ctrl+Space` | Toggle window (global) |
| `Ctrl+Enter` | Send message |
| `Escape` | Clear input / cancel |
| `Enter` | Send message (when input focused) |

---

## Wake Word

Say **"Computer"** to activate the assistant (Star Trek style).

- Uses native Vosk speech recognition (works offline)
- Conversation mode: after first activation, keep talking naturally
- Toggle in Settings → Wake Word

---

## Development

```bash
npm run tauri dev       # Run development server
npm run tauri build     # Build for production
npx tsc --noEmit        # TypeScript check
npm run lint            # Lint check
```

---

## Security

- Credentials stored via Tauri secure store (not localStorage in production)
- HTTPS/WSS required for remote endpoints
- Token-based authentication (never in URLs)
- SSRF protection for private IPs

---

## License

MIT

---

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Run `npx tsc --noEmit` and `npm run lint`
5. Submit a pull request
