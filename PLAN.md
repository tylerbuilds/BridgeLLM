# Plug-In Assistant: Implementation Plan

**Project Goal**: Build a cross-platform desktop assistant (Ubuntu/macOS/Windows) that can plug into ANY custom AI assistant backend via MCP or API.

**MVP Scope**: Always-on system tray app with wake word detection + button activation, connecting to user's Zeus assistant initially, with white-label connector system for other developers.

---

## Architecture Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                    PLUG-IN ASSISTANT (Tauri 2.0)                │
├─────────────────────────────────────────────────────────────────┤
│  UI Layer (React 18 + TypeScript + Tailwind)                    │
│  ├─ System Tray Icon (always running)                           │
│  ├─ Floating Assistant Window (overlay)                         │
│  ├─ Settings Panel (connector config)                           │
│  └─ Visual Feedback (listening/thinking/speaking states)        │
├─────────────────────────────────────────────────────────────────┤
│  Voice Layer                                                    │
│  ├─ Porcupine Web SDK (local wake word: "Hey Assistant")        │
│  ├─ Web Audio API (microphone capture)                          │
│  ├─ Whisper.cpp (local STT - optional offline mode)             │
│  └─ WebSocket audio streaming                                   │
├─────────────────────────────────────────────────────────────────┤
│  Assistant Connector Layer (PLUGIN SYSTEM)                      │
│  ├─ MCP Client (tauri-plugin-mcp-client)                        │
│  ├─ WebSocket Adapter (for real-time voice backends)            │
│  ├─ REST Adapter (for request/response backends)                │
│  └─ Provider Registry (JSON config per backend)                 │
├─────────────────────────────────────────────────────────────────┤
│  Rust Backend (Tauri Core)                                      │
│  ├─ System tray management                                      │
│  ├─ Global hotkey registration                                  │
│  ├─ Settings persistence (SQLite)                               │
│  └─ Audio device management                                     │
└─────────────────────────────────────────────────────────────────┘
```

---

## Technology Decisions

| Component | Choice | Rationale |
|-----------|--------|-----------|
| Framework | Tauri 2.0 | 2.5MB bundle, 30MB RAM, cross-platform |
| Frontend | React 18 + TypeScript | Mature ecosystem, team familiarity |
| Styling | Tailwind CSS | Rapid UI development |
| Wake Word | Porcupine Web SDK | Best accuracy, custom words, free tier |
| STT | Whisper.cpp (local) + cloud fallback | Privacy-first with cloud option |
| Plugin Protocol | MCP + WebSocket + REST | MCP for standardization, WS for real-time |
| State | Zustand | Lightweight, perfect for Tauri |
| Build | Vite | Fast dev server, Tauri integration |

---

## Work Streams (Parallelizable)

### Stream 1: Tauri Foundation
**Owner**: Backend Agent
**Files**: `src-tauri/`

1. Initialize Tauri 2.0 project with React template
2. Configure system tray with icon states (idle/listening/thinking)
3. Implement global hotkey registration (Ctrl+Space default)
4. Set up SQLite for settings persistence
5. Configure cross-platform build (Linux/macOS/Windows)

**Deliverables**:
- Working system tray that persists when window closes
- Global hotkey that toggles floating window
- Settings schema and persistence layer

---

### Stream 2: Voice Pipeline
**Owner**: Voice Agent
**Files**: `src/voice/`, `src-tauri/src/audio.rs`

1. Integrate Porcupine Web SDK for wake word
2. Implement Web Audio API microphone capture
3. Create audio visualization component (waveform)
4. Build wake word → STT → text pipeline
5. Implement voice activity detection (VAD)

**Deliverables**:
- Wake word detection ("Hey Assistant" default, configurable)
- Real-time audio capture with visualization
- Speech-to-text conversion (Whisper.cpp local)

---

### Stream 3: Assistant Connector (Plugin System)
**Owner**: Integration Agent
**Files**: `src/connectors/`, `src/lib/mcp/`

1. Implement MCP client using `@modelcontextprotocol/sdk`
2. Create WebSocket adapter for real-time backends
3. Create REST adapter for request/response backends
4. Build provider registry with JSON schema
5. Implement Zeus connector as reference implementation

**Connector Interface**:
```typescript
interface AssistantConnector {
  name: string;
  type: 'mcp' | 'websocket' | 'rest';
  connect(): Promise<void>;
  disconnect(): Promise<void>;
  sendMessage(text: string): Promise<AsyncIterable<string>>;
  onAudioStream?(callback: (audio: ArrayBuffer) => void): void;
}
```

**Provider Config Schema** (`~/.plug-in-assistant/connectors/`):
```json
{
  "name": "Zeus Assistant",
  "type": "websocket",
  "endpoint": "wss://your-vps.com/assistant/ws",
  "auth": {
    "type": "bearer",
    "token": "${ZEUS_API_TOKEN}"
  },
  "features": {
    "streaming": true,
    "voiceInput": true,
    "voiceOutput": true
  }
}
```

**Deliverables**:
- Working MCP client
- WebSocket adapter with reconnection logic
- REST adapter with streaming support
- Zeus connector reference implementation
- JSON schema for connector configs

---

### Stream 4: UI/UX
**Owner**: Frontend Agent
**Files**: `src/components/`, `src/App.tsx`

1. Design floating assistant window (minimal, always-on-top)
2. Implement state visualizations (idle/listening/thinking/speaking)
3. Build settings panel for connector configuration
4. Create conversation history view
5. Add system tray context menu

**UI States**:
- **Idle**: Small orb in tray, click to expand
- **Listening**: Pulsing animation, waveform visible
- **Thinking**: Spinner/dots animation
- **Speaking**: TTS playback with visualization

**Deliverables**:
- Floating assistant window with state animations
- Settings panel with connector CRUD
- Conversation history with markdown support
- System tray with quick actions

---

### Stream 5: Documentation & SDK
**Owner**: Docs Agent
**Files**: `docs/`, `packages/connector-sdk/`

1. Write "Create Your Own Connector" guide
2. Build connector SDK npm package
3. Create example connectors (OpenAI, Anthropic, Ollama)
4. Write deployment guide for VPS backends
5. Create video tutorial outline

**SDK Package** (`@plug-in-assistant/connector-sdk`):
```typescript
import { createConnector } from '@plug-in-assistant/connector-sdk';

export const myAssistant = createConnector({
  name: 'My Assistant',
  type: 'websocket',
  endpoint: process.env.ASSISTANT_URL,
  handlers: {
    onConnect: () => console.log('Connected!'),
    onMessage: (msg) => processMessage(msg),
    onError: (err) => handleError(err)
  }
});
```

**Deliverables**:
- Complete connector SDK with TypeScript types
- Example connectors for 3+ backends
- Comprehensive documentation
- Quick-start guide

---

## Dependency Graph

```
Stream 1 (Foundation) ──┬──► Stream 4 (UI)
                        │
Stream 2 (Voice) ───────┼──► Integration Tests
                        │
Stream 3 (Connectors) ──┘

Stream 5 (Docs) runs in parallel throughout
```

**Critical Path**: Stream 1 → Stream 3 → Integration
**Parallel Work**: Streams 2, 4, 5 can proceed independently

---

## Acceptance Criteria

### MVP Must-Haves
- [ ] System tray app runs on Ubuntu, macOS, Windows
- [ ] Wake word "Hey Assistant" activates listening
- [ ] Button/hotkey alternative to wake word
- [ ] Connect to Zeus assistant via WebSocket
- [ ] Display streamed responses in floating window
- [ ] Settings UI to configure connector endpoint/auth
- [ ] Installer under 10MB for all platforms

### Nice-to-Haves (Post-MVP)
- [ ] TTS for voice responses
- [ ] Multiple connector profiles
- [ ] MCP server discovery
- [ ] Mobile companion app (Android)
- [ ] Ollama local model support

---

## File Structure

```
plug-in-assistant/
├── src/                          # React frontend
│   ├── components/
│   │   ├── AssistantWindow.tsx   # Main floating window
│   │   ├── Orb.tsx               # State visualization
│   │   ├── Settings.tsx          # Config panel
│   │   └── Tray.tsx              # Tray menu
│   ├── connectors/
│   │   ├── base.ts               # Connector interface
│   │   ├── mcp.ts                # MCP adapter
│   │   ├── websocket.ts          # WebSocket adapter
│   │   ├── rest.ts               # REST adapter
│   │   └── zeus.ts               # Zeus reference impl
│   ├── voice/
│   │   ├── wakeword.ts           # Porcupine integration
│   │   ├── stt.ts                # Speech-to-text
│   │   ├── vad.ts                # Voice activity detection
│   │   └── visualizer.ts         # Audio waveform
│   ├── lib/
│   │   └── mcp/                  # MCP client wrapper
│   ├── stores/
│   │   └── assistant.ts          # Zustand state
│   └── App.tsx
├── src-tauri/                    # Rust backend
│   ├── src/
│   │   ├── main.rs
│   │   ├── tray.rs               # System tray logic
│   │   ├── hotkey.rs             # Global shortcuts
│   │   ├── settings.rs           # SQLite persistence
│   │   └── audio.rs              # Audio device mgmt
│   ├── Cargo.toml
│   └── tauri.conf.json
├── packages/
│   └── connector-sdk/            # npm package for devs
│       ├── src/
│       │   ├── index.ts
│       │   ├── types.ts
│       │   └── adapters/
│       └── package.json
├── docs/
│   ├── getting-started.md
│   ├── create-connector.md
│   ├── deploy-backend.md
│   └── api-reference.md
├── examples/
│   ├── zeus-connector/
│   ├── openai-connector/
│   └── ollama-connector/
└── package.json
```

---

## Research References

### Boilerplate Sources
1. **Handy** (github.com/cjpais/Handy) - Tauri voice foundation, 13k stars
2. **Witsy** (github.com/nbonamy/witsy) - MCP client patterns, 1.8k stars
3. **Voquill** (github.com/josiahsrc/voquill) - Tauri voice, monorepo structure
4. **tauri-plugin-mcp-client** - Production MCP for Tauri

### Technical Docs
- Porcupine Web SDK: picovoice.ai/docs/api/porcupine-web/
- Tauri 2.0 System Tray: v2.tauri.app/learn/system-tray/
- MCP Specification: modelcontextprotocol.io/specification

---

## Agent Assignments

| Agent | Stream | Skills Required |
|-------|--------|-----------------|
| `backend-rust` | Stream 1 | Tauri, Rust, SQLite |
| `voice-specialist` | Stream 2 | Web Audio, Porcupine, Whisper |
| `integration-architect` | Stream 3 | MCP, WebSocket, TypeScript |
| `frontend-designer` | Stream 4 | React, Tailwind, animations |
| `docs-writer` | Stream 5 | Technical writing, SDK design |

---

## Change Budget

- **Files**: 25-30 (new project, acceptable)
- **LOC**: ~3,000-4,000 for MVP
- **External Dependencies**: ~15 npm packages, ~10 Rust crates
- **Iterations**: Target <20 quality loops

---

## Risk Mitigation

| Risk | Mitigation |
|------|------------|
| Porcupine Web SDK issues in Tauri WebView | Fallback to button-only activation |
| Cross-platform audio permission issues | Clear onboarding flow, retry prompts |
| Zeus API latency | Local caching, optimistic UI |
| Installer size creep | Bundle analysis, lazy loading |

---

## Next Steps

1. **Create Tauri project** with React + TypeScript template
2. **Fork Handy** and extract voice pipeline patterns
3. **Study Witsy** MCP client implementation
4. **Set up CI/CD** for Linux/macOS/Windows builds
5. **Begin Stream 1** (Foundation) as critical path

---

*Plan Version: 1.0*
*Created: 2026-01-23*
*Status: Awaiting Approval*
