# CI/CD Quick Reference

This project uses GitHub Actions for automated building, testing, and releases across Linux, macOS, and Windows.

## Quick Commands

### Create a Release

```bash
# Bump version
npm version patch  # or minor, major

# Tag and push
git tag v1.0.0
git push origin v1.0.0

# GitHub Actions automatically builds and publishes
```

### Test Locally Before Push

```bash
# Frontend checks
npx tsc --noEmit
npm run build

# Rust checks
cd src-tauri
cargo fmt --all -- --check
cargo clippy --all-targets --all-features
cargo test
```

## Workflows

| Workflow | Triggers | Purpose |
|----------|----------|---------|
| `build.yml` | Push to main, PRs, version tags | Cross-platform builds & releases |
| `test.yml` | Push to main, PRs | TypeScript, Rust linting & tests |

## Build Artifacts

| Platform | Files Generated |
|----------|-----------------|
| Linux | `.deb`, `.AppImage` |
| macOS | `.dmg` (Universal: Intel + Apple Silicon) |
| Windows | `.msi`, `.exe` |

## Dependabot

Automated weekly updates for:
- npm dependencies (Monday)
- Cargo dependencies (Monday)
- GitHub Actions (Monday)

## File Locations

- Workflows: `.github/workflows/`
- Dependabot: `.github/dependabot.yml`
- Full documentation: `.github/README.md`

## Platform-Specific Notes

**Linux**: Builds on Ubuntu 22.04, requires webkit2gtk-4.1
**macOS**: Universal binaries (Intel + ARM64)
**Windows**: MSVC toolchain, standard installers

## Code Signing (Optional)

For production releases with auto-update support, configure these GitHub secrets:
- `TAURI_SIGNING_PRIVATE_KEY`
- `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`

See [Tauri Updater docs](https://tauri.app/v1/guides/distribution/updater) for details.

## Troubleshooting

Common issues and solutions in `.github/README.md`
