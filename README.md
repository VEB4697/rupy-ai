# Rupy.AI

**Local-first workbench for makers, hardware builders, and students.**

Track what parts you own (and which are free to use), plan projects and month-by-month budgets, compare 3D STL revisions side-by-side, schedule prints alongside firmware work, manage orders and local invoices, capture engineering lessons, and prepare clean showcase posts.

> **Version:** `v1.3.0`  
> **Web Workbench:** Verified and working locally in this repository.  
> **Windows Installer (`Rupy.AI-windows-x64-setup.exe`):** Tauri 2 + NSIS packaging and GitHub Actions release workflow are staged in `src-tauri/` and `.github/workflows/release-windows.yml`. The signed `.exe` has not yet been compiled on a Windows runner (see `docs/RELEASE_AUDIT.md`).

## Download & Install (Windows 10/11 x64)

1. Download `Rupy.AI-windows-x64-setup.exe` and `SHA256SUMS.txt` from the GitHub Releases page once the Windows release workflow runs.
2. Verify the download integrity in PowerShell:
   ```powershell
   Get-FileHash .\Rupy.AI-windows-x64-setup.exe -Algorithm SHA256
   ```
   Confirm the hash matches `SHA256SUMS.txt`.
3. Run the installer, choose your install folder (paths with spaces are supported), and pick Start menu / optional desktop shortcut.
4. No Node.js, Rust, Python, or terminal is required for end users.

### Windows SmartScreen Note
Until the project holds an EV code-signing certificate, Windows SmartScreen may show an *"unrecognized app"* notice when running the installer. Verify the SHA-256 checksum from the official release page before proceeding. Do not disable Windows Defender or other security tools.

## First Run
- Starts immediately in **offline guest mode** — no account or credit card required.
- Optional AI model setup (desktop release): shows download size, supports resume and checksum verification, lets you pick a folder or reuse an existing `.gguf` file, or skip AI entirely. The app remains fully usable without AI.

## System Requirements
- **Web app:** Any modern Chromium, Firefox, or Safari browser (WebGL recommended for the 3D STL viewer).
- **Desktop installer (target):** Windows 10/11 x64, 4 GB RAM minimum (8 GB+ recommended for local GGUF models), ~500 MB free disk space plus model size if using local AI.

## Features
- **Parts Inventory:** Owned, reserved, damaged, and usable stock invariant; CSV import/export; Drawer Bins & Table views.
- **Projects & Hardware Workspace:** Repo scaffold preview, `.gitignore` excluding G-code & `docs/invoices/`, Git LFS 10 GiB warning, semantic version tags, PlatformIO/Arduino template generator.
- **3D STL Viewer & Revisions:** Binary + ASCII STL parser, side-by-side Rev A vs Rev B bracket comparison with exact mm bounding-box dimensions, test coupon download, drag-and-drop user `.stl`.
- **Print & Work Scheduler:** Critical-path multi-printer scheduler, unattended overnight printing parallel with human work hours, delivery date gating, reprint rescheduling, G-code estimate parser, read-only OctoPrint/Moonraker adapter.
- **Budget, Orders & Local Invoices:** Integer-paise roadmap, committed vs spent vs remaining rollups, local invoice extraction requiring explicit field confirmation, duplicate detector, courier tracking links, inventory check-in.
- **Errors, Lessons & Skill Coach:** Parametric OpenSCAD diff approval (rejects binary STL/STEP), tag-based pre-print reminders, private-by-default evidence-linked Skill Coach.
- **LinkedIn Showcase:** Drafts in `short`, `story`, and `technical` styles grounded in real project data (costs/invoices/addresses excluded) with Copy/Download fallbacks.

## Privacy & Security
- Guest data stays locally in your browser/app directory.
- Invoices, shipping addresses, and raw G-code are ignored by default in `.gitignore`.
- No API keys or secrets ship inside the client bundle. See `SECURITY.md` for reporting vulnerabilities.

## Known Limits
- Signed `Rupy.AI-windows-x64-setup.exe` requires running the staged GitHub Actions Windows workflow with `llama-server` and `markitdown-mcp` binaries plus Tauri updater signing secrets.
- Cloud OTP login (Supabase + Resend + Turnstile), LinkedIn direct posting, and automated courier polling require external keys/apps configured by the operator.
- Firmware flashing (`pio`/`arduino-cli`) and LAN printer monitoring require local desktop tools/network access.

## Local Development Commands
```bash
npm test
npm run lint
npm run build
```

See `BUILD.md` and `docs/RELEASE_AUDIT.md` for full details.
