# BridgeLLM CI/CD

GitHub Actions workflows for automated building, testing, and releasing of BridgeLLM.

## Workflows

### Build & Release (`build.yml`)

**Triggers:**
- Push to `main` branch
- Pull requests to `main` branch
- Git tags starting with `v*` (e.g., `v1.0.0`)

**Build Matrix:**

| Platform | OS | Target | Artifacts |
|----------|----|---------| --------- |
| Linux | Ubuntu 22.04 | x86_64-unknown-linux-gnu | `.deb`, `.AppImage` |
| macOS | macOS-latest | universal-apple-darwin | `.dmg` (Universal: Intel + Apple Silicon) |
| Windows | Windows-latest | x86_64-pc-windows-msvc | `.msi`, `.exe` |

**Features:**
- Cargo caching for faster builds
- npm dependency caching
- Universal macOS binaries
- Automated GitHub releases on version tags
- Code signing support (configure secrets for production)

### Dependabot (`dependabot.yml`)

Weekly automated updates for:
- npm dependencies
- Cargo dependencies
- GitHub Actions

---

## Creating a Release

```bash
# 1. Update version in package.json and src-tauri/Cargo.toml
npm version patch  # or minor, major

# 2. Create and push a version tag
git tag v1.0.0
git push origin v1.0.0

# 3. GitHub Actions will automatically:
#    - Build for all platforms
#    - Create a draft release
#    - Upload artifacts
```

---

## Local Testing

```bash
# TypeScript check
npx tsc --noEmit

# Frontend build
npm run build

# Rust checks
cd src-tauri
cargo fmt --all -- --check
cargo clippy --all-targets --all-features
cargo test --all-features
```

---

## Secrets (Optional)

For code signing and auto-updates:

| Secret | Purpose |
|--------|---------|
| `TAURI_SIGNING_PRIVATE_KEY` | Tauri updater private key |
| `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` | Password for the private key |

---

## Links

- **Main README:** [github.com/tylerbuilds/BridgeLLM](https://github.com/tylerbuilds/BridgeLLM)
- **Tauri CI/CD Guide:** [tauri.app/v1/guides/building/](https://tauri.app/v1/guides/building/)
- **tauri-action:** [github.com/tauri-apps/tauri-action](https://github.com/tauri-apps/tauri-action)
