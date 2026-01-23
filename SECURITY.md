# Security Policy

## Supported Versions

| Version | Supported          |
| ------- | ------------------ |
| 1.x.x   | :white_check_mark: |
| < 1.0   | :x:                |

## Reporting a Vulnerability

We take security seriously. If you discover a security vulnerability in BridgeLLM, please report it responsibly.

### How to Report

1. **Do not** open a public GitHub issue for security vulnerabilities
2. Email security concerns to the maintainer via [tylerbuilds.com](https://tylerbuilds.com)
3. Include:
   - Description of the vulnerability
   - Steps to reproduce
   - Potential impact
   - Any suggested fixes (optional)

### What to Expect

- **Acknowledgment:** Within 48 hours
- **Initial Assessment:** Within 1 week
- **Resolution Timeline:** Depends on severity, typically 2-4 weeks
- **Credit:** We'll credit you in the release notes (unless you prefer anonymity)

## Security Best Practices for Users

### Credentials

- Store API keys securely (BridgeLLM uses Tauri's secure store)
- Never share your connector tokens publicly
- Use environment variables for server-side secrets

### Network

- Always use HTTPS/WSS for remote endpoints
- Avoid connecting to untrusted backends
- Review backend code before connecting to self-hosted instances

### Updates

- Keep BridgeLLM updated to receive security patches
- Enable auto-updates when available

## Security Features

BridgeLLM includes several security measures:

- **Secure Storage:** Credentials stored via platform-native secure store (Keychain, Credential Manager, Secret Service)
- **No Telemetry:** No data collection or tracking
- **SSRF Protection:** Private IP addresses are blocked for remote connections
- **Token Security:** Auth tokens are never included in URLs
- **Content Security:** Input sanitization to prevent XSS

## Known Limitations

- **Development Mode:** In development builds, credentials may be stored in localStorage for convenience. Production builds use secure storage.
- **Local LLM:** When connecting to local LLMs (localhost), security is dependent on your local setup.

## Scope

The following are in scope for security reports:

- BridgeLLM desktop application (Windows, macOS, Linux)
- Official connector implementations
- Build/release pipeline

Out of scope:

- Third-party backends you connect to
- Custom connector implementations
- Your own server-side code

---

Thank you for helping keep BridgeLLM secure!
