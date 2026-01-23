# Getting Started with BridgeLLM

BridgeLLM is a cross-platform desktop AI assistant that bridges you to any AI backend through a beautifully retro interface. This guide will help you install and start using the application.

**Website:** [bridgellm.tylerbuilds.com](https://bridgellm.tylerbuilds.com)

## Installation

### Linux (Ubuntu/Debian)

**Option 1: Download .deb Package**
```bash
# Download the latest release
wget https://github.com/tylerbuilds/plug-in-assistant/releases/latest/download/plug-in-assistant_amd64.deb

# Install
sudo dpkg -i plug-in-assistant_amd64.deb

# Fix dependencies if needed
sudo apt-get install -f
```

**Option 2: Download AppImage**
```bash
# Download AppImage
wget https://github.com/tylerbuilds/plug-in-assistant/releases/latest/download/plug-in-assistant.AppImage

# Make executable
chmod +x plug-in-assistant.AppImage

# Run
./plug-in-assistant.AppImage
```

### macOS

**Option 1: Download DMG**
1. Download `plug-in-assistant.dmg` from the [releases page](https://github.com/tylerbuilds/plug-in-assistant/releases)
2. Open the DMG file
3. Drag "Plug-In Assistant" to your Applications folder
4. Launch from Applications

**Option 2: Homebrew (Coming Soon)**
```bash
brew install --cask plug-in-assistant
```

### Windows

**Download Installer**
1. Download `plug-in-assistant-setup.exe` from the [releases page](https://github.com/tylerbuilds/plug-in-assistant/releases)
2. Run the installer
3. Follow the installation wizard
4. Launch from Start Menu or Desktop shortcut

### Build from Source

If you prefer to build from source:
```bash
# Clone repository
git clone https://github.com/tylerbuilds/plug-in-assistant.git
cd plug-in-assistant

# Install dependencies
npm install

# Development mode
npm run tauri dev

# Build for production
npm run tauri build
```

## First Run

### 1. Launch the Application

After installation, launch Plug-In Assistant. You'll see:
- A system tray icon (look for the assistant icon in your taskbar/menu bar)
- A small floating window (optional, can be hidden)

### 2. System Tray Icon

The system tray icon shows the assistant's current status:
- **Gray/Idle**: Ready to accept input
- **Blue/Pulsing**: Listening for voice input
- **Yellow/Spinning**: Processing your request
- **Green/Speaking**: Providing a response
- **Red**: Error state

Right-click the tray icon to access:
- **Show/Hide Window**: Toggle the floating assistant window
- **Settings**: Configure connectors and preferences
- **Quit**: Exit the application

### 3. Global Hotkey

By default, press **Ctrl+Space** (or **⌘+Space** on macOS) to:
- Activate voice input
- Show the assistant window if hidden
- Focus the text input

You can customize this hotkey in Settings.

## Adding Your First Connector

To use Plug-In Assistant, you need to connect it to an AI assistant backend.

### Step 1: Open Settings

Click the system tray icon → **Settings**, or use the hotkey **Ctrl+,**

### Step 2: Navigate to Connectors

In the Settings panel, click the **Connectors** tab.

### Step 3: Add a New Connector

Click **Add Connector** and fill in the details:

#### Example: WebSocket Backend
```
Name: My Assistant
Type: WebSocket
Endpoint: wss://your-server.com/assistant/ws
```

**Authentication (if required):**
- **Type**: Bearer Token
- **Token**: your_api_token_here

**Features:**
- ✓ Streaming responses
- ✓ Voice input
- ✓ Voice output

#### Example: REST API Backend
```
Name: My Assistant API
Type: REST
Endpoint: https://your-server.com/assistant/chat
```

**Authentication:**
- **Type**: API Key
- **Header**: X-API-Key
- **Token**: your_api_key_here

**Features:**
- ✓ Streaming responses
- □ Voice input (server must support)
- □ Voice output (server must support)

#### Example: MCP Server
```
Name: My MCP Assistant
Type: MCP
Endpoint: https://your-server.com/mcp
```

**Authentication:**
- **Type**: Bearer Token
- **Token**: your_mcp_token

**Features:**
- ✓ Streaming responses
- ✓ Voice input
- ✓ Voice output

### Step 4: Test Connection

Click **Test Connection** to verify the connector works. You should see:
- ✓ **Connected**: Your backend is reachable
- ✗ **Failed**: Check endpoint URL and authentication

### Step 5: Set as Default

If you have multiple connectors, check **Set as Default** for the one you want to use by default.

Click **Save** to store your configuration.

## Basic Usage

### Voice Input

**Method 1: Wake Word**
1. Say "Hey Assistant" (default wake word)
2. Wait for the pulsing animation
3. Speak your request
4. The assistant will stop listening when you pause

**Method 2: Global Hotkey**
1. Press **Ctrl+Space** anywhere
2. The assistant window appears
3. Speak your request
4. Press **Ctrl+Space** again to stop

**Method 3: Click to Talk**
1. Click the system tray icon
2. Click the microphone button in the window
3. Speak your request
4. Click again to stop

### Text Input

1. Open the assistant window (click tray icon or press hotkey)
2. Type your message in the text box
3. Press **Enter** or click **Send**
4. View the response in the conversation area

### Managing Conversations

- **Clear History**: Click the trash icon to clear conversation
- **Copy Response**: Click any message to copy to clipboard
- **Scroll**: Use mouse wheel or touchpad to scroll through history

## Settings Reference

### General Settings

| Setting | Description | Default |
|---------|-------------|---------|
| **Theme** | Dark or Light mode | Dark |
| **Launch on Startup** | Start app when you log in | Enabled |
| **Show Window on Launch** | Display window at startup | Disabled |
| **Minimize to Tray** | Hide window when minimized | Enabled |

### Voice Settings

| Setting | Description | Default |
|---------|-------------|---------|
| **Wake Word** | Phrase to activate listening | "Hey Assistant" |
| **Wake Word Enabled** | Use wake word detection | Enabled |
| **Voice Output** | Enable text-to-speech responses | Enabled |
| **Microphone** | Select input device | Default |

### Hotkeys

| Action | Default | Customizable |
|--------|---------|--------------|
| **Activate** | Ctrl+Space | Yes |
| **Show/Hide** | Ctrl+Shift+A | Yes |
| **Settings** | Ctrl+, | Yes |
| **Clear Chat** | Ctrl+Shift+C | Yes |

### Connectors

Manage your AI assistant backends:
- **Add**: Create new connector
- **Edit**: Modify existing connector
- **Delete**: Remove connector
- **Test**: Verify connectivity
- **Set Default**: Choose primary connector

## Troubleshooting

### Microphone Not Working

**Linux:**
```bash
# Check permissions
pactl list sources

# Grant access if needed
sudo usermod -a -G audio $USER
```

**macOS:**
1. System Preferences → Security & Privacy → Privacy
2. Select Microphone
3. Check "Plug-In Assistant"

**Windows:**
1. Settings → Privacy → Microphone
2. Enable "Allow apps to access your microphone"
3. Enable for Plug-In Assistant

### Connection Failed

1. Verify the endpoint URL is correct
2. Check authentication credentials
3. Ensure your backend is running and accessible
4. Test with `curl` or Postman first:

```bash
# Test WebSocket
curl -i --http1.1 -H "Connection: Upgrade" -H "Upgrade: websocket" \
  wss://your-server.com/assistant/ws

# Test REST
curl -X POST https://your-server.com/assistant/chat \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -d '{"message": "Hello"}'

# Test MCP
curl https://your-server.com/mcp/health
```

### Wake Word Not Detected

1. Check microphone permissions (see above)
2. Verify wake word is correct in Settings
3. Try speaking louder and more clearly
4. Reduce background noise
5. Use hotkey or button activation as alternative

### High Memory/CPU Usage

1. Disable wake word detection (Settings → Voice → Wake Word Enabled)
2. Disable voice output if not needed
3. Clear conversation history regularly
4. Restart the application

### App Won't Start

**Linux:**
```bash
# Check logs
journalctl -xe | grep plug-in-assistant

# Run from terminal to see errors
./plug-in-assistant.AppImage
```

**macOS:**
```bash
# Check logs
log show --predicate 'subsystem == "com.your-org.plug-in-assistant"' --last 5m
```

**Windows:**
```powershell
# Check Event Viewer
eventvwr.msc
# Look under: Windows Logs → Application
```

## Next Steps

- [Create Your Own Connector](./create-connector.md) - Connect to your custom AI backend
- [API Reference](./api-reference.md) - Technical details of connector interfaces
- [Examples](../examples/) - Sample connector implementations

## Getting Help

- **Documentation**: [GitHub Docs](https://github.com/tylerbuilds/plug-in-assistant/docs)
- **Issues**: [Report a Bug](https://github.com/tylerbuilds/plug-in-assistant/issues)
- **Discussions**: [Community Forum](https://github.com/tylerbuilds/plug-in-assistant/discussions)
- **Discord**: [Join our server](https://discord.gg/your-invite)

## Privacy & Data

Plug-In Assistant respects your privacy:
- **No telemetry**: We don't collect usage data
- **Local processing**: Wake word detection runs locally
- **Your data**: Messages are sent only to your configured backend
- **Open source**: Audit the code yourself

## License

Plug-In Assistant is open source software licensed under MIT. See [LICENSE](../LICENSE) for details.
