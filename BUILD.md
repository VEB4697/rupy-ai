# Building Rupy.AI (`BUILD.md`)

## 1. Web App (Verified in this repository)
Prerequisites: Node.js 22 LTS and `npm`.

```bash
npm test
npm run lint
npm run build
```

To run locally in development mode:
```bash
npm run dev
```

Copy `.env.example` to `.env` only when configuring optional server-side AI (`GEMINI_API_KEY`). Never commit `.env`.

## 2. Windows x64 Installer (Staged — runs on GitHub Actions `windows-latest`)
The desktop shell configuration lives in `src-tauri/` and the release workflow lives in `.github/workflows/release-windows.yml`.

### Required before tagging a release
1. **Stage sidecar binaries** (do not commit binaries to Git; fetch verified releases in CI):
   - `src-tauri/binaries/llama-server-x86_64-pc-windows-msvc.exe`
   - `src-tauri/binaries/markitdown-mcp-x86_64-pc-windows-msvc.exe`
2. **Generate Tauri updater signing keys** once on a trusted machine:
   ```bash
   npx @tauri-apps/cli signer generate -w ~/.tauri/rupy.key
   ```
   - Store the private key content in GitHub Secret `TAURI_SIGNING_PRIVATE_KEY` (and password in `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`).
   - Put the public key into `src-tauri/tauri.conf.json` under `plugins.updater.pubkey`.
   - **Back up `~/.tauri/rupy.key` offline** — losing it prevents existing installs from verifying future auto-updates.
3. **Trigger release build:** push a tag matching `v*` (e.g., `v1.3.0`). The workflow runs tests, lint, web build, secret scan, builds `Rupy.AI-windows-x64-setup.exe`, generates `SHA256SUMS.txt`, and opens a **draft** GitHub Release for manual review before publishing.
