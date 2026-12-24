# Changelog (`CHANGELOG.md`)

## v1.3.0 — 2026-12-24 (Final Windows Release Prep)
- Completed full feature audit (`docs/RELEASE_AUDIT.md`) and clean-machine checklist (`docs/TEST_REPORT.md`).
- Hardened `.gitignore` against `.gguf`, `.exe`, `.sig`, `.gcode`, `docs/invoices/`, and Playwright artifacts.
- Clarified Showcase button state so unconfigured LinkedIn OAuth never mimics a live publish.
- Staged Tauri 2 + NSIS Windows installer config (`src-tauri/`) with WebView2 embedded bootstrapper, data-preserving upgrade/uninstall hooks, and tag-triggered GitHub Actions workflow (`.github/workflows/release-windows.yml`).
- Added `npm test` script, root/folder READMEs, `BUILD.md`, `CONTRIBUTING.md`, `SECURITY.md`, `LICENSE`, and `THIRD_PARTY_LICENSES.md`.

## v1.2.0 — 2026-12-24 (Hardware Workspace, Scheduler, Procurement, Lessons, Showcase)
- Added hardware repo scaffold preview, Git LFS 10 GiB warning, `.gitignore`/`.gitattributes` generators, semantic version tags, and PlatformIO/Arduino template tools.
- Added Three.js STL viewer with binary+ASCII parsing, side-by-side Motor Bracket Rev A vs Rev B comparison, dimensions readout, test coupon download, and drag-and-drop `.stl` support.
- Added multi-lane Print & Work Scheduler with unattended overnight printing, delivery gating, dependency cycle checks, reprint rescheduling, and G-code estimate parsing.
- Added Budget vs Committed vs Spent vs Remaining rollups, confirmation-gated local invoice extraction (10 fixtures), duplicate detection, order lifecycle, and courier tracking links.
- Added Errors & Lessons tracker with parametric OpenSCAD diff guard, private-by-default Skill Coach, and LinkedIn showcase draft composer.
- Added `supabase/migrations/0002_hardware_scheduler_procurement.sql` with strict owner-only RLS.

## v1.1.0 — 2026-12-24 (Accounts, Profile, Plugins, Workbench UI)
- Redesigned UI to Engineering Workbench (matte neutral + single copper accent, left tool rail, `Ctrl+K` palette, Inspector Drawer, StatusStrip with Undo, light/dark theme).
- Added Profile view (512×512 EXIF-stripping photo upload, `DELETE` account modal with shared-project guard), Plugins strict manifest validator, `docs/COSTS.md`, `docs/AUDIT.md`, and `supabase/migrations/0001_profiles_and_rls.sql`.

## v1.0.0 — 2026-12-24 (Core Maker Workspace)
- Built local-first inventory, projects, AI idea assistant, integer-paise budget roadmap, resume brief, library RAG search, and reminders.
