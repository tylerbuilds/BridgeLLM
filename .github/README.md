# GitHub Actions CI/CD

This directory contains the GitHub Actions workflows for automated building, testing, and releasing of the Plug-In Assistant Tauri app.

## Workflows

### 1. Build & Release (`build.yml`)

**Triggers:**
- Push to `main` branch
- Pull requests to `main` branch
- Git tags starting with `v*` (e.g., `v1.0.0`)

**Build Matrix:**

| Platform | OS | Target | Artifacts |
|----------|----|---------| --------- |
| Linux | Ubuntu 22.04 | x86_64-unknown-linux-gnu | `.deb`, `.AppImage` |
| macOS | macOS-latest | universal-apple-darwin | `.dmg` (Universal Binary: Intel + Apple Silicon) |
| Windows | Windows-latest | x86_64-pc-windows-msvc | `.msi`, `.exe` |

**Features:**
- Cargo caching for faster builds
- npm dependency caching
- Universal macOS binaries (Intel + Apple Silicon)
- Automated GitHub releases on version tags
- Code signing support (configure secrets for production)

**Required Secrets (Optional, for Code Signing):**
- `TAURI_SIGNING_PRIVATE_KEY` - Tauri updater private key
- `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` - Password for the private key

### 2. Test & Lint (`test.yml`)

**Triggers:**
- Push to `main` branch
- Pull requests to `main` branch

**Test Jobs:**

#### Frontend Tests
- TypeScript type checking
- Frontend build verification
- Node.js 20 LTS

#### Rust Tests
- `cargo fmt` formatting check
- `cargo clippy` linting (treats warnings as errors)
- `cargo test` unit tests
- Rust cache for faster CI runs

### 3. Dependabot (`dependabot.yml`)

**Automated Dependency Updates:**

| Ecosystem | Directory | Schedule | Groups |
|-----------|-----------|----------|--------|
| npm | `/` | Weekly (Monday) | Tauri, React, Dev dependencies |
| Cargo | `/src-tauri` | Weekly (Monday) | Tauri, Tokio |
| GitHub Actions | `/` | Weekly (Monday) | All actions |

**Grouping Strategy:**
- Related dependencies are grouped together to reduce PR noise
- Dev dependencies are grouped separately
- Maximum 10 PRs for npm/cargo, 5 for GitHub Actions

## Creating a Release

To create a new release:

```bash
# 1. Update version in package.json and src-tauri/Cargo.toml
npm version patch  # or minor, major

# 2. Create and push a version tag
git tag v1.0.0
git push origin v1.0.0

# 3. GitHub Actions will automatically:
#    - Build for all platforms
#    - Create a draft release
#    - Upload artifacts to the release
```

## Local Testing

Before pushing, test locally:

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

## Platform-Specific Notes

### Linux
- Requires `libwebkit2gtk-4.1-dev` and related libraries
- Generates `.deb` for Debian/Ubuntu and `.AppImage` for universal compatibility

### macOS
- Creates universal binaries (Intel + Apple Silicon)
- Requires separate Rust targets: `aarch64-apple-darwin` and `x86_64-apple-darwin`
- Generates `.dmg` installer

### Windows
- Uses MSVC toolchain
- Generates `.msi` installer and `.exe` portable executable

## Optimization Features

1. **Cargo Cache**: Speeds up Rust builds by caching dependencies
2. **npm Cache**: Reuses node_modules between runs
3. **Parallel Builds**: All platforms build simultaneously
4. **Fail-Fast Disabled**: One platform failure doesn't stop others

## Security Considerations

- Code signing is optional but recommended for production releases
- Configure `TAURI_SIGNING_PRIVATE_KEY` for secure auto-updates
- Dependabot automatically flags security vulnerabilities
- Clippy runs with `-D warnings` to enforce code quality

## Troubleshooting

### Build Fails on Linux
- Ensure all system dependencies are listed in the workflow
- Check webkit2gtk version compatibility

### macOS Universal Binary Issues
- Verify both `aarch64-apple-darwin` and `x86_64-apple-darwin` targets are added
- Check Rust toolchain supports universal binary creation

### Windows MSVC Errors
- Ensure Visual Studio Build Tools are properly configured
- Check Windows-specific dependencies in Cargo.toml

## References

- [Tauri CI/CD Guide](https://tauri.app/v1/guides/building/cross-platform)
- [tauri-action Documentation](https://github.com/tauri-apps/tauri-action)
- [GitHub Actions Documentation](https://docs.github.com/en/actions)
