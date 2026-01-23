<p align="center">
  <img src="src-tauri/icons/128x128.png" alt="BridgeLLM Logo" width="128" height="128">
</p>

<h1 align="center">BridgeLLM</h1>

<p align="center">
  <strong>Bridge to any AI. Any era.</strong>
</p>

<p align="center">
  A desktop AI assistant that connects to <em>any</em> AI backend—ChatGPT, Claude, Ollama, or your own—through a beautifully nostalgic interface with 6 retro themes and 36 synthesized sound effects.
</p>

<p align="center">
  <a href="https://bridgellm.tylerbuilds.com">Website</a> •
  <a href="#-what-is-bridgellm">What is BridgeLLM?</a> •
  <a href="#-download">Download</a> •
  <a href="#-features">Features</a> •
  <a href="#-themes">Themes</a> •
  <a href="#-connect-your-ai">Connect Your AI</a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/License-MIT-green.svg" alt="License: MIT">
  <img src="https://img.shields.io/badge/Tauri-2.0-blue" alt="Tauri 2.0">
  <img src="https://img.shields.io/badge/React-19-blue" alt="React 19">
  <img src="https://img.shields.io/badge/TypeScript-5.6-blue" alt="TypeScript">
  <img src="https://img.shields.io/badge/Platform-Windows%20%7C%20macOS%20%7C%20Linux-lightgrey" alt="Cross Platform">
</p>

---

## What is BridgeLLM?

**BridgeLLM is a universal AI assistant frontend** that runs on your desktop (Windows, macOS, Linux) and connects to any AI backend you choose. Unlike ChatGPT's app or other locked-in assistants, BridgeLLM gives you complete freedom to:

- **Use any AI provider** — OpenAI, Anthropic, Google, Mistral, or local models
- **Run local LLMs** — Connect to Ollama, LM Studio, or any self-hosted model
- **Build your own backend** — Full protocol documentation to create custom AI services
- **Switch between providers** — Configure multiple backends and switch instantly

### But Why Would I Use This?

**If you're tired of:**
- Being locked into one AI provider's interface
- Paying for multiple AI subscriptions with no unified experience
- Bland, sterile AI interfaces that all look the same
- Privacy concerns with cloud-only assistants

**BridgeLLM solves these problems:**
- **One interface, any AI** — Stop switching between apps
- **Your data stays yours** — Connect to local LLMs for complete privacy
- **Actually enjoyable to use** — 6 beautiful themes from computing history
- **Voice-first design** — Say "Computer" and start talking (Star Trek style)

---

## The Nostalgia Factor

Modern AI assistants are powerful but *boring*. They live in floating windows and speak in system fonts. They have no personality.

**BridgeLLM brings back the soul of computing.**

Remember when computers felt like magic? The amber glow of a 1970s terminal. The chiptune beeps of your first C64. The satisfying "ding" of Windows 95. We lost something when everything became a white rectangle.

BridgeLLM isn't just functional—it's *fun*. Pick your favorite era of computing history, and your AI assistant transforms to match. Every theme has its own synthesized sound effects that we created from scratch using Web Audio API. No sample packs—pure oscillators, frequency sweeps, and white noise bursts tuned to each era's sonic character.

---

## Download

Get the latest release for your platform:

| Platform | Download | Size |
|----------|----------|------|
| **Windows** | [.msi installer](https://github.com/tylerbuilds/BridgeLLM/releases) | ~45 MB |
| **macOS** | [.dmg (Universal)](https://github.com/tylerbuilds/BridgeLLM/releases) | ~50 MB |
| **Linux** | [.AppImage](https://github.com/tylerbuilds/BridgeLLM/releases) or [.deb](https://github.com/tylerbuilds/BridgeLLM/releases) | ~40 MB |

### Quick Start

1. **Download** the installer for your platform
2. **Install** — Double-click and follow prompts
3. **Launch** — BridgeLLM appears in your system tray
4. **Configure** — Click the gear icon, add your AI backend (see [Connect Your AI](#-connect-your-ai))
5. **Use it** — Type a message or say "Computer" to start talking

---

## Features

### Universal Backend Support

Connect to **any** AI service:

| Provider | Connection Type | Streaming |
|----------|----------------|-----------|
| **OpenAI (ChatGPT)** | REST API | Yes |
| **Anthropic (Claude)** | REST API / MCP | Yes |
| **Google (Gemini)** | REST API | Yes |
| **Ollama** | REST API | Yes |
| **LM Studio** | REST API | Yes |
| **Your own server** | WebSocket / REST / MCP | Yes |

**Multiple backends** — Configure several AI providers and switch between them instantly. Compare responses, use different models for different tasks, or have a backup when one service is down.

### Six Authentic Themes

Every theme is meticulously designed to capture its era:

| Era | Theme | Visual Style | Sound Design |
|-----|-------|--------------|--------------|
| 1970s | **Mainframe** | Amber phosphor on black | Teletype clicks, relay tones |
| 1980s | **Homebrew** | C64 blue, pixel aesthetic | Chiptune bleeps, SID chip sounds |
| 1990s | **Desktop** | Windows teal, beveled buttons | Warm sine waves, system sounds |
| 2000s | **Winamp** | Lime green, CRT flicker | Digital punches, MP3 era vibes |
| 2010s | **Modern** | Material cards, clean blue | Subtle pops, minimal feedback |
| 2020s | **Futuristic** | Glassmorphism, gradients | Sci-fi sweeps, LCARS tones |

**36 unique sounds** — 6 sound events × 6 themes, all synthesized in real-time. Adjust volume or mute entirely.

### Voice-First Design

**"Computer, what's the weather like?"**

Just say the wake word and start talking. No button pressing, no typing.

- **14 wake words** — "Computer", "Jarvis", "Alexa", "Hey Google", and more
- **Offline recognition** — Uses Vosk speech recognition, works without internet
- **Conversation mode** — After activation, keep talking naturally for 30 seconds without repeating the wake word
- **Text-to-speech** — Hear responses read aloud (Web Speech API or Kokoro TTS for premium quality)

### Keyboard-Driven

Power users will love the keyboard shortcuts:

| Shortcut | Action |
|----------|--------|
| `Ctrl+Space` | Toggle window visibility (global hotkey) |
| `Enter` | Send message |
| `Ctrl+Enter` | Send message (alternative) |
| `Escape` | Clear input / Cancel operation |

### Lightweight & Native

Built with **Tauri** (Rust + Web), not Electron:

- **~40 MB** total size (vs Electron apps at 150-200 MB)
- **Native performance** — Rust backend, no Node.js runtime
- **System tray integration** — Always accessible, runs in background
- **Cross-platform** — Same codebase for Windows, macOS, and Linux

### Privacy Focused

- **No telemetry** — We don't collect any data
- **No accounts** — No sign-up required
- **Local LLM support** — Run completely offline with Ollama
- **Secure storage** — Credentials stored in platform-native secure store (Keychain, Credential Manager, Secret Service)

---

## Themes

### 1970s Mainframe
*"The amber glow of discovery"*

Transport yourself to a time when computers filled entire rooms. Amber phosphor text glows against pure black. Every character appears with a satisfying mechanical rhythm. The teletype punches when you send a message. Data tones confirm when the AI responds.

### 1980s Homebrew
*"8-bit dreams"*

The Commodore 64. The Apple II. The BBC Micro. An era when hobbyists built the future in their garages. Electric blue text on midnight backgrounds. Chiptune bleeps and square-wave melodies. Every interaction sounds like a video game because back then, every interaction *was* a game.

### 1990s Desktop
*"When windows had depth"*

Beveled buttons you could almost press. Teal title bars with depth. The Windows 3.1 and 95 era—when personal computing went mainstream and every action had satisfying audio feedback. Warm sine wave tones and friendly system chimes. Computing with personality.

### 2000s Winamp
*"It really whips the llama's ass"*

The golden age of customization. Skins, visualizations, and that signature lime-on-black aesthetic. Digital and punchy. Square wave beeps that feel like MP3 artifacts in the best way. CRT flicker effects and beveled chrome buttons.

### 2010s Modern
*"Minimal. Material. Mindful."*

Clean lines. Card-based layouts. The refined aesthetic that defined the smartphone era. Subtle feedback—a soft pop when you send, a gentle tone when AI responds. No visual noise. Maximum focus.

### 2020s Futuristic
*"Glass and light"*

Frosted panels floating in space. Subtle gradients and translucent layers. Sci-fi interfaces that feel like they belong on a starship bridge. Sweeping synthesizer tones that rise and fall. The future we were promised.

---

## Connect Your AI

### Option 1: Via Settings UI (Easiest)

1. **Open Settings** — Click the gear icon in BridgeLLM
2. **Click "+ ADD MODULE"**
3. **Fill in the form:**

| Field | Description | Example |
|-------|-------------|---------|
| **Name** | What you want to call this backend | "My ChatGPT" |
| **Type** | Connection protocol | WebSocket / REST / MCP |
| **Endpoint** | The URL of your AI backend | `https://api.openai.com/v1/chat/completions` |
| **Auth Type** | How to authenticate | Bearer Token |
| **Token** | Your API key or access token | `sk-...` |

4. **Click "SET DEF"** to make it your default backend
5. **Start chatting!**

### Option 2: Connect to OpenAI

1. Get an API key from [platform.openai.com](https://platform.openai.com/api-keys)
2. In BridgeLLM settings, add a new connector:
   - **Name:** ChatGPT
   - **Type:** REST
   - **Endpoint:** `https://api.openai.com/v1/chat/completions`
   - **Auth:** Bearer Token → paste your API key

### Option 3: Connect to Ollama (Local LLM)

1. Install [Ollama](https://ollama.ai/) on your machine
2. Pull a model: `ollama pull llama2` (or any model)
3. In BridgeLLM settings:
   - **Name:** Ollama
   - **Type:** REST
   - **Endpoint:** `http://localhost:11434/api/chat`
   - **Auth:** None

### Option 4: Build Your Own Backend

BridgeLLM supports three protocols. Choose based on your needs:

| Protocol | Best For | Streaming | Complexity |
|----------|----------|-----------|------------|
| **WebSocket** | Real-time chat, voice | Yes | Medium |
| **REST API** | Simple request/response | Yes (SSE) | Low |
| **MCP** | Claude-compatible tools | Yes | High |

#### WebSocket Example (Python)

```python
from fastapi import FastAPI, WebSocket
import os

app = FastAPI()
TOKEN = os.environ["ASSISTANT_TOKEN"]

@app.websocket("/chat")
async def chat(websocket: WebSocket):
    await websocket.accept()
    authenticated = False

    while True:
        data = await websocket.receive_json()

        # Handle authentication
        if data.get("type") == "auth":
            if data.get("token") == TOKEN:
                authenticated = True
                await websocket.send_json({"type": "status", "authenticated": True})
            else:
                await websocket.close(code=4001)
            continue

        # Handle messages
        if authenticated and data.get("type") == "message":
            response = await your_ai_function(data["content"])

            # Stream response word by word
            for i, word in enumerate(response.split()):
                await websocket.send_json({
                    "type": "chunk",
                    "content": word + " ",
                    "done": i == len(response.split()) - 1
                })
```

See the [complete documentation](docs/create-connector.md) for REST API, MCP, and advanced examples.

---

## System Requirements

| Platform | Minimum | Recommended |
|----------|---------|-------------|
| **Windows** | Windows 10 64-bit | Windows 11 |
| **macOS** | macOS 11 (Big Sur) | macOS 13+ |
| **Linux** | Ubuntu 20.04+ / Debian 11+ | Ubuntu 22.04 |

**Hardware:**
- 4 GB RAM minimum
- Microphone (for voice features)
- Audio output (for sounds and TTS)

---

## Building from Source

```bash
# Prerequisites: Node.js 18+, Rust 1.70+

# Clone the repository
git clone https://github.com/tylerbuilds/BridgeLLM.git
cd BridgeLLM

# Install dependencies
npm install

# Run in development mode
npm run tauri dev

# Build for production
npm run tauri build
```

### Project Structure

```
BridgeLLM/
├── src/                      # React frontend
│   ├── components/           # UI components (AssistantWindow, Settings, etc.)
│   ├── lib/                  # Utilities
│   │   ├── sounds.ts         # Synthesized audio system
│   │   ├── speech.ts         # Voice recognition and TTS
│   │   └── connectors/       # Backend connection handlers
│   └── stores/               # Zustand state management
├── src-tauri/                # Rust backend
│   ├── src/                  # Tauri commands and system integration
│   └── Cargo.toml            # Rust dependencies
├── docs/                     # Documentation
│   ├── create-connector.md   # Backend integration guide
│   ├── api-reference.md      # Complete API reference
│   └── getting-started.md    # Installation guide
└── packages/                 # Connector SDK for developers
```

---

## Comparison with Other AI Assistants

| Feature | ChatGPT App | Siri | Alexa | **BridgeLLM** |
|---------|-------------|------|-------|---------------|
| Multiple AI backends | No | No | No | **Yes** |
| Local LLM support | No | No | No | **Yes** |
| Custom themes | No | No | No | **6 themes** |
| Era-matched audio | No | No | No | **36 sounds** |
| Offline voice recognition | No | No | No | **Yes (Vosk)** |
| Open protocol | No | No | No | **Yes** |
| Cross-platform desktop | No | macOS only | No | **Win/Mac/Linux** |
| Lightweight | ~150 MB | — | — | **~40 MB** |
| No account required | No | No | No | **Yes** |
| Open source | No | No | No | **MIT License** |

---

## Contributing

We welcome contributions! See [CONTRIBUTING.md](CONTRIBUTING.md) for guidelines.

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Make your changes
4. Run tests: `npx tsc --noEmit && npm run lint`
5. Commit and push
6. Open a Pull Request

---

## Security

See [SECURITY.md](SECURITY.md) for our security policy and how to report vulnerabilities.

**Key security features:**
- Credentials stored in platform-native secure storage
- HTTPS/WSS required for remote connections
- No telemetry or data collection
- SSRF protection for backend connections

---

## License

**MIT License** — Free to use, modify, and distribute.

See [LICENSE](LICENSE) for the full text.

---

## Links

- **Website:** [bridgellm.tylerbuilds.com](https://bridgellm.tylerbuilds.com)
- **GitHub:** [github.com/tylerbuilds/BridgeLLM](https://github.com/tylerbuilds/BridgeLLM)
- **Releases:** [Download](https://github.com/tylerbuilds/BridgeLLM/releases)
- **Author:** [tylerbuilds.com](https://tylerbuilds.com)

---

## Support the Project

If BridgeLLM is useful to you:
- **Star the repo** — It helps others discover the project
- **Share it** — Tell your friends, post on social media
- **Contribute** — Bug reports, feature requests, and PRs are welcome
- **Build something** — Create a custom backend or theme and share it

---

<p align="center">
  <strong>Built with nostalgia by <a href="https://tylerbuilds.com">Tyler Casey</a></strong>
</p>

<p align="center">
  <em>"Remember when computers felt like magic?"</em>
</p>

<p align="center">
  <sub>BridgeLLM is not affiliated with OpenAI, Anthropic, or any AI provider. All trademarks belong to their respective owners.</sub>
</p>
