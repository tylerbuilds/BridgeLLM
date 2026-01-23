# CI/CD Pipeline Overview

```
┌─────────────────────────────────────────────────────────────────────┐
│                         GitHub Actions CI/CD                         │
└─────────────────────────────────────────────────────────────────────┘

┌─────────────────┐
│  Code Push/PR   │
└────────┬────────┘
         │
         ├──────────────────────────────────────────────────────────┐
         │                                                          │
         v                                                          v
┌─────────────────┐                                    ┌─────────────────┐
│  Test & Lint    │                                    │  Build & Release │
│  (test.yml)     │                                    │  (build.yml)     │
└────────┬────────┘                                    └────────┬─────────┘
         │                                                      │
         v                                                      v
┌─────────────────┐                              ┌──────────────────────┐
│ Frontend Tests  │                              │   Build Matrix       │
├─────────────────┤                              ├──────────────────────┤
│ • TypeScript    │                              │ • Linux (Ubuntu)     │
│ • npm build     │                              │ • macOS (Universal)  │
└─────────────────┘                              │ • Windows (MSVC)     │
         │                                       └──────────┬───────────┘
         v                                                  │
┌─────────────────┐                                        v
│  Rust Tests     │                              ┌──────────────────────┐
├─────────────────┤                              │   Artifacts          │
│ • cargo fmt     │                              ├──────────────────────┤
│ • cargo clippy  │                              │ Linux:               │
│ • cargo test    │                              │   • .deb             │
└─────────────────┘                              │   • .AppImage        │
                                                 │                      │
┌─────────────────┐                              │ macOS:               │
│  Dependabot     │                              │   • .dmg (Universal) │
│ (dependabot.yml)│                              │                      │
├─────────────────┤                              │ Windows:             │
│ Weekly Updates: │                              │   • .msi             │
│ • npm           │                              │   • .exe             │
│ • cargo         │                              └──────────┬───────────┘
│ • actions       │                                         │
└─────────────────┘                                         v
                                                 ┌──────────────────────┐
                                                 │   Tag Push (v*)      │
                                                 └──────────┬───────────┘
                                                            │
                                                            v
                                                 ┌──────────────────────┐
                                                 │  GitHub Release      │
                                                 │  (Draft Created)     │
                                                 └──────────────────────┘
```

## Trigger Matrix

| Event              | test.yml | build.yml | Release |
|--------------------|----------|-----------|---------|
| Push to main       | ✓        | ✓         | ✗       |
| Pull Request       | ✓        | ✓         | ✗       |
| Tag push (v*)      | ✗        | ✓         | ✓       |

## Build Matrix Details

| Platform | Runner | Target | Outputs |
|----------|--------|--------|---------|
| **Linux** | ubuntu-22.04 | x86_64-unknown-linux-gnu | .deb, .AppImage |
| **macOS** | macos-latest | universal-apple-darwin | .dmg (Intel + ARM) |
| **Windows** | windows-latest | x86_64-pc-windows-msvc | .msi, .exe |

## Caching Strategy

```
┌─────────────────┐
│   npm cache     │──► node_modules cached by package-lock.json
└─────────────────┘

┌─────────────────┐
│  Cargo cache    │──► target/ cached by Cargo.lock
└─────────────────┘
```

## Security & Quality Gates

1. **TypeScript**: Type checking with --noEmit
2. **Rust Format**: cargo fmt --check (enforces style)
3. **Rust Lint**: cargo clippy -D warnings (treats warnings as errors)
4. **Rust Tests**: cargo test --all-features
5. **Dependabot**: Weekly security updates

## Release Process

```bash
# 1. Version bump
npm version patch  # Updates package.json and package-lock.json

# 2. Update Rust version manually
# Edit src-tauri/Cargo.toml: version = "0.1.1"

# 3. Commit and tag
git add .
git commit -m "Bump version to v0.1.1"
git tag v0.1.1
git push origin main --tags

# 4. GitHub Actions automatically:
#    - Builds all platforms
#    - Creates draft release
#    - Uploads artifacts
```

## Performance Optimizations

- ⚡ **Parallel Builds**: All platforms build simultaneously
- ⚡ **Cargo Cache**: Reuses compiled dependencies
- ⚡ **npm Cache**: Reuses node_modules
- ⚡ **Fail-Fast Disabled**: One platform failure doesn't stop others

## Monitoring & Debugging

- **Build Logs**: GitHub Actions → Actions tab
- **Artifacts**: Available for 90 days after build
- **Test Results**: Inline in PR checks
- **Dependabot PRs**: Automatic pull requests for updates
