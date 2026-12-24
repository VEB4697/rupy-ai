# `src-tauri/`

Staged Tauri 2 desktop wrapper and NSIS Windows x64 installer configuration.

- `tauri.conf.json`: Window, CSP, embedded WebView2 bootstrapper, NSIS install options, sidecar binary references, and updater plugin configuration.
- `Cargo.toml` / `build.rs` / `src/main.rs`: Minimal Tauri 2 shell.
- `nsis/hooks.nsh`: Pre-install backup directory and uninstall prompt asking before deleting user data.

Note: This directory has **not** been compiled on Windows yet because the current workspace runs on Linux. Build on GitHub Actions `windows-latest` using `.github/workflows/release-windows.yml` after staging sidecar binaries and updater signing keys.
