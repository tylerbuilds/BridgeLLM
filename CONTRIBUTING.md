# Contributing to BridgeLLM

Thank you for your interest in contributing to BridgeLLM! This document provides guidelines and information for contributors.

## Code of Conduct

Be respectful, inclusive, and constructive. We're all here to build something great together.

## How to Contribute

### Reporting Bugs

1. **Check existing issues** — Make sure the bug hasn't already been reported
2. **Create a new issue** with:
   - Clear, descriptive title
   - Steps to reproduce
   - Expected vs actual behavior
   - Your environment (OS, version, etc.)
   - Screenshots if applicable

### Suggesting Features

1. **Check existing issues** — Your idea might already be proposed
2. **Create a feature request** with:
   - Clear description of the feature
   - Why it would be useful
   - Potential implementation approach (optional)

### Pull Requests

1. **Fork the repository**
2. **Create a feature branch**
   ```bash
   git checkout -b feature/your-feature-name
   ```
3. **Make your changes**
4. **Test your changes**
   ```bash
   npm run tauri dev    # Test the app
   npx tsc --noEmit     # TypeScript check
   npm run lint         # Lint check
   ```
5. **Commit with a clear message**
   ```bash
   git commit -m "feat: Add awesome new feature"
   ```
6. **Push and create a PR**
   ```bash
   git push origin feature/your-feature-name
   ```

## Development Setup

### Prerequisites

- **Node.js** 18+
- **Rust** 1.70+
- **Platform-specific dependencies:**

**Linux (Ubuntu/Debian):**
```bash
sudo apt-get install -y \
  libwebkit2gtk-4.1-dev \
  libappindicator3-dev \
  librsvg2-dev \
  patchelf \
  libssl-dev \
  libayatana-appindicator3-dev \
  libasound2-dev
```

**macOS:** Xcode Command Line Tools
```bash
xcode-select --install
```

**Windows:** Visual Studio Build Tools with C++ workload

### Getting Started

```bash
# Clone your fork
git clone https://github.com/YOUR-USERNAME/plug-in-assistant.git
cd plug-in-assistant

# Install dependencies
npm install

# Run in development mode
npm run tauri dev
```

## Project Structure

```
plug-in-assistant/
├── src/                      # React frontend
│   ├── components/           # UI components
│   │   ├── AssistantWindow.tsx   # Main window
│   │   ├── SettingsView.tsx      # Settings panel
│   │   └── ...
│   ├── lib/                  # Utilities
│   │   ├── sounds.ts             # Synthesized audio
│   │   ├── speech.ts             # TTS/STT
│   │   └── connectors/           # Backend connectors
│   └── stores/               # Zustand state
│       └── assistant.ts
├── src-tauri/                # Rust backend
│   ├── src/
│   │   ├── main.rs               # Entry point
│   │   └── lib.rs                # Tauri commands
│   ├── Cargo.toml            # Rust dependencies
│   └── tauri.conf.json       # Tauri config
├── docs/                     # Documentation
├── packages/                 # Connector SDK
└── public/                   # Static assets
```

## Coding Guidelines

### TypeScript/React

- Use functional components with hooks
- Prefer TypeScript strict mode
- Use meaningful variable names
- Keep components focused and small
- Use Zustand for state management

### Rust

- Follow standard Rust conventions
- Use `cargo fmt` before committing
- Handle errors gracefully
- Document public functions

### Styling

- Use CSS variables for theming (see `src/index.css`)
- Theme-specific styles go in theme classes
- Mobile-first is not required (desktop app)

### Commits

Follow [Conventional Commits](https://www.conventionalcommits.org/):

| Type | Description |
|------|-------------|
| `feat` | New feature |
| `fix` | Bug fix |
| `docs` | Documentation only |
| `style` | Formatting, no code change |
| `refactor` | Code change without feature/fix |
| `test` | Adding tests |
| `chore` | Build process, dependencies |

Examples:
```
feat: Add dark mode toggle
fix: Resolve WebSocket reconnection issue
docs: Update API documentation
```

## Adding a New Theme

1. **Add theme to type definition** in `src/stores/assistant.ts`
2. **Add CSS variables** in `src/index.css` under `.theme-yourtheme`
3. **Add sound pack** in `src/lib/sounds.ts`
4. **Add to theme selector** in Settings component
5. **Document** in README.md

## Adding a New Connector Type

1. **Create connector class** in `src/lib/connectors/`
2. **Implement the connector interface**
3. **Register in connector factory**
4. **Add UI in settings**
5. **Document the protocol** in `docs/create-connector.md`

## Testing

Currently, manual testing is the primary method:

```bash
# Run the app
npm run tauri dev

# Test each feature:
# - Theme switching
# - Sound effects (all 6 themes)
# - Voice input (if microphone available)
# - WebSocket connection
# - REST API connection
# - Keyboard shortcuts
```

Automated tests are welcome contributions!

## Questions?

- **Issues:** For bugs and feature requests
- **Discussions:** For questions and ideas
- **Website:** [bridgellm.tylerbuilds.com](https://bridgellm.tylerbuilds.com)

## License

By contributing, you agree that your contributions will be licensed under the MIT License.

---

Thank you for contributing to BridgeLLM! 🎉
