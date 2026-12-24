# `src-tauri/`

Staged Tauri 2 desktop wrapper and NSIS Windows x64 installer configuration.

- `tauri.conf.json`: Window, CSP, bundle icons, embedded WebView2 bootstrapper, NSIS install options, sidecar binary references, and updater plugin configuration.
- `Cargo.toml` / `build.rs` / `src/main.rs`: Minimal Tauri 2 shell with updater plugin.
- `capabilities/default.json`: Core desktop and updater capability permissions.
- `icons/`: Generated Rupy.AI PNG (`32x32`, `128x128`, `128x128@2x`) and multi-resolution `icon.ico` assets.
- `nsis/hooks.nsh`: Pre-install backup copy (excludes prior `backups/` and large `models/`) and uninstall prompt asking before deleting `%APPDATA%\ai.rupy.workbench`.

Note: This directory has **not** been compiled on Windows yet because the current workspace runs on Linux. Build on GitHub Actions `windows-latest` using `.github/workflows/release-windows.yml` after staging sidecar binaries and updater signing keys.
