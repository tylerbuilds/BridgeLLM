<p align="center">
  <img src="src-tauri/icons/128x128.png" alt="BridgeLLM Logo" width="128" height="128">
</p>

<h1 align="center">BridgeLLM</h1>

<p align="center">
  <strong>Bridge to any AI. Any era.</strong>
</p>

<p align="center">
  A desktop AI assistant with 6 retro themes, synthesized sounds, and universal backend support.
</p>

<p align="center">
  <a href="https://bridgellm.tylerbuilds.com">Website</a> •
  <a href="#quick-start">Quick Start</a> •
  <a href="#features">Features</a> •
  <a href="#themes">Themes</a> •
  <a href="#connect-your-ai">Connect Your AI</a> •
  <a href="docs/MARKETING_SPEC.md">Marketing</a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/License-MIT-green.svg" alt="License: MIT">
  <img src="https://img.shields.io/badge/Tauri-2.0-blue" alt="Tauri 2.0">
  <img src="https://img.shields.io/badge/React-19-blue" alt="React 19">
  <img src="https://img.shields.io/badge/TypeScript-5.6-blue" alt="TypeScript">
  <img src="https://img.shields.io/badge/Platform-Windows%20%7C%20macOS%20%7C%20Linux-lightgrey" alt="Cross Platform">
</p>

---

## Why BridgeLLM?

Modern AI assistants are powerful but sterile. They live in floating windows and speak in system fonts. They have no personality, no texture, no *warmth*.

**BridgeLLM brings it back.**

Pick your era. Hear the authentic sounds. Feel the interface respond like it did when computing was new and full of wonder.

- **Not locked in** — Connect to ChatGPT, Claude, Ollama, or your own backend
- **Not generic** — 6 authentic themes from 1970s mainframes to 2020s glassmorphism
- **Not silent** — 36 synthesized sound effects matching each era
- **Not cloud-dependent** — Offline voice recognition, local LLM support
- **Not bloated** — ~40MB (Tauri, not Electron)

---

## Quick Start

### Download

Get the latest release from [GitHub Releases](https://github.com/tylerbuilds/plug-in-assistant/releases):

| Platform | Download |
|----------|----------|
| **Windows** | `.msi` or `.exe` installer |
| **macOS** | `.dmg` (Universal - Intel & Apple Silicon) |
| **Linux** | `.deb`, `.AppImage` |

### Install & Launch

1. **Install** — Double-click the installer
2. **Launch** — App appears in system tray
3. **Configure** — Click the gear icon, add your AI backend
4. **Talk** — Say "Computer" or start typing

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

## Features

### Six Authentic Themes

Every theme is researched, designed, and *sounds* authentic:

| Era | Theme | Visual Style | Sound Design |
|-----|-------|--------------|--------------|
| 1970s | **Mainframe** | Amber on black, minimal | Teletype clicks, relay tones |
| 1980s | **Homebrew** | C64 blue, pixel aesthetic | Chiptune bleeps, SID chip |
| 1990s | **Desktop** | Windows teal, beveled buttons | Warm sine waves, system sounds |
| 2000s | **Winamp** | Lime green, CRT flicker | Digital punches, MP3 vibes |
| 2010s | **Modern** | Material cards, social blue | Subtle pops, minimal |
| 2020s | **Futuristic** | Glassmorphism, gradients | Sci-fi sweeps, LCARS tones |

### Synthesized Sound Design

**No sample packs. Pure synthesis.**

Every sound is generated in real-time using Web Audio API:
- Oscillators (sine, square, sawtooth, triangle)
- Frequency sweeps and envelopes
- White noise bursts
- 6 sound events × 6 themes = **36 unique audio signatures**

Volume control built-in. Or mute entirely—your choice.

### Voice-First Design

**"Computer, search for..."**

Just say the wake word. Like Star Trek. Like Jarvis.

- **14 built-in wake words** including "Computer," "Jarvis," and "Alexa"
- **Offline recognition** — Works without internet using Vosk
- **Conversation mode** — Say the wake word once, then chat naturally
- **30-second memory** — Keeps listening so you don't repeat yourself

### Connect to Anything

**Your AI. Your rules.**

Unlike locked-in assistants, BridgeLLM connects to any backend:

- **ChatGPT** via API
- **Claude** via API or MCP
- **Local LLMs** (Ollama, LM Studio, etc.)
- **Custom backends** (your own servers)
- **Multiple connections** — Switch instantly between AI providers

Supports WebSocket, REST API, and MCP protocols.

### Text-to-Speech

- Web Speech API for instant responses
- Kokoro TTS support for premium voice quality
- British English preference (sophistication mode)
- Automatic conversation continuity after speech

### Keyboard Shortcuts

| Shortcut | Action |
|----------|--------|
| `Ctrl+Space` | Toggle window (global) |
| `Enter` | Send message |
| `Ctrl+Enter` | Send message |
| `Escape` | Clear / Cancel |

### Desktop Native

Built with Tauri (not Electron):
- **~40MB** vs Electron's ~200MB
- System tray integration
- Global hotkey support
- Native performance
- Cross-platform: Windows, macOS, Linux

---

## Connect Your AI

### Via Settings UI (Easiest)

1. **Open Settings** — Click the gear icon
2. **Add Connector** — Click `+ ADD MODULE`
3. **Configure**:

| Field | Description | Example |
|-------|-------------|---------|
| **Name** | Display name | "My ChatGPT" |
| **Type** | Protocol | WebSocket / REST / MCP |
| **Endpoint** | Backend URL | `wss://api.example.com/chat` |
| **Auth Type** | Authentication | Bearer Token / Basic / API Key |
| **Token** | Your credentials | `sk-xxx...` |

4. **Set as Default** — Click `[SET DEF]`
5. **Start chatting!**

### Supported Protocols

#### WebSocket (Recommended)

Best for real-time streaming. Your backend handles:

```json
// Auth
{"type": "auth", "token": "your-token"}
// Response
{"type": "status", "authenticated": true}

// User message
{"type": "message", "content": "Hello!", "timestamp": 1706024400000}

// Streaming response
{"type": "chunk", "content": "Hello ", "done": false}
{"type": "chunk", "content": "there!", "done": true}

// Optional: Kokoro TTS audio
{"type": "audio", "audio": "base64-wav-data", "done": true}
```

#### REST API

For simpler HTTP backends:

```
POST /your-endpoint
Authorization: Bearer your-token
Content-Type: application/json

{"message": "Hello!", "stream": true}
```

SSE Response:
```
data: {"content": "Hello "}
data: {"content": "there!"}
data: [DONE]
```

#### MCP Protocol

Standard Model Context Protocol for Claude-compatible backends.

### Example: OpenAI Proxy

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

        if authenticated and data.get("type") == "message":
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

See [docs/create-connector.md](docs/create-connector.md) for complete examples.

---

## Themes

### 1970s Mainframe
*"The amber glow of discovery"*

Transport yourself to a time when computers filled rooms and every character appeared with a satisfying clunk. Amber phosphor text on pure black.

### 1980s Homebrew
*"8-bit dreams"*

The Commodore 64. The Apple II. Electric blue on midnight backgrounds. Chiptune bleeps and square-wave melodies.

### 1990s Desktop
*"When windows had depth"*

Beveled buttons you could almost press. Teal title bars. The Windows 3.1 and 95 era with satisfying audio feedback.

### 2000s Winamp
*"It really whips the llama's ass"*

The golden age of customization. Lime-on-black aesthetic. CRT flicker effects and beveled chrome buttons.

### 2010s Modern
*"Minimal. Material. Mindful."*

Clean lines. Card-based layouts. Subtle feedback—a soft pop when you send, a gentle tone when AI responds.

### 2020s Futuristic
*"Glass and light"*

Frosted panels floating in space. Sci-fi interfaces that feel like they belong on a starship bridge.

---

## System Requirements

| Platform | Minimum | Recommended |
|----------|---------|-------------|
| **Windows** | Windows 10 64-bit | Windows 11 |
| **macOS** | macOS 11 (Big Sur) | macOS 13+ |
| **Linux** | Ubuntu 20.04+ / Debian 11+ | Ubuntu 22.04 |

**Download Sizes:**
- Windows: ~45MB (.msi)
- macOS: ~50MB (.dmg, Universal)
- Linux: ~40MB (.AppImage)

---

## Development

```bash
npm run tauri dev       # Run development server
npm run tauri build     # Build for production
npx tsc --noEmit        # TypeScript check
npm run lint            # Lint check
```

### Project Structure

```
plug-in-assistant/
├── src/                  # React frontend
│   ├── components/       # UI components
│   ├── lib/              # Utilities (sounds, speech, etc.)
│   └── stores/           # Zustand state management
├── src-tauri/            # Rust backend
│   ├── src/              # Tauri commands
│   └── Cargo.toml        # Rust dependencies
├── docs/                 # Documentation
└── packages/             # Connector SDK
```

---

## Security

- Credentials stored via Tauri secure store
- HTTPS/WSS required for remote endpoints
- Token-based authentication (never in URLs)
- SSRF protection for private IPs
- No telemetry or tracking

---

## Contributing

We welcome contributions! See [CONTRIBUTING.md](CONTRIBUTING.md) for guidelines.

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Make your changes
4. Run `npx tsc --noEmit` and `npm run lint`
5. Commit your changes
6. Push to the branch
7. Open a Pull Request

---

## License

MIT License — see [LICENSE](LICENSE) for details.

Free to use, modify, and distribute. Attribution appreciated but not required.

---

## Links

- **Website:** [bridgellm.tylerbuilds.com](https://bridgellm.tylerbuilds.com)
- **Author:** [tylerbuilds.com](https://tylerbuilds.com)
- **GitHub:** [github.com/tylerbuilds/plug-in-assistant](https://github.com/tylerbuilds/plug-in-assistant)
- **Releases:** [Download](https://github.com/tylerbuilds/plug-in-assistant/releases)

---

<p align="center">
  <strong>Built with nostalgia by <a href="https://tylerbuilds.com">Tyler Casey</a></strong>
</p>

<p align="center">
  <em>"Remember when computers felt like magic?"</em>
</p>
