# Rupy.AI Release Audit (`docs/RELEASE_AUDIT.md` — Task R0)

Audit date: 2026-12-24 · Target version: `v1.3.0` · Environment: Linux container (Node/Vite/Express + Playwright headless Chromium).

Status key:
- **works**: Verified by automated unit tests, TypeScript check, production Vite build, and/or real-browser Playwright run.
- **blocked**: Staged in repo config/code, cannot run inside this Linux web container (requires Windows runner, external OAuth/cloud keys, or local desktop binaries).
- **untested**: Not executed end-to-end against live external hardware/service.
- **missing**: Explicitly out of scope or not yet implemented.

## Feature Matrix (SPEC through SPEC-03)

| Spec | Feature | Status | Evidence / Notes |
|------|---------|--------|------------------|
| SPEC F1 | Inventory CRUD, stock invariant, CSV (500 rows), Drawer Bins & Table views | works | `inventory.test.ts` passed; Undo restored delete in Playwright |
| SPEC F2 | Projects lifecycle (`idea`..`archived`), allocations, milestones, job cards | works | Verified in Playwright & `useWorkspace.ts` |
| SPEC F3 | AI Idea Assistant (validated against free stock) | works | `inventory.test.ts` + server `/api/ai/ideas` (`GEMINI_API_KEY` needed live) |
| SPEC F4 | Budget roadmap (integer paise, missed-month replanning, snapshots) | works | `budget.test.ts` passed; ruled timeline verified in Playwright |
| SPEC F5 | Resume brief & progress logs | works | Verified in `ProjectDetailView.tsx` & `/api/ai/resume-brief` |
| SPEC F6 | Git/GitHub login, clone, push, file viewer | blocked | Requires local desktop Git/OAuth credentials (outside web sandbox) |
| SPEC F7 | RAG heading-based chunking + hybrid RRF search with citations | works | `rag.test.ts` passed; verified in Library view |
| SPEC F8 | Plugins manifest validator, unsafe-path blocker, non-sandbox warning | works | `plugins.test.ts` passed; installs disabled by default |
| SPEC F9 | Reminders (due/overdue badges, snooze, dismiss) | works | Verified in Playwright Workbench overview |
| SPEC F10 | Optional cloud accounts & team sharing | blocked | Migrations staged (`0001`, `0002`); requires live Supabase project |
| SPEC-02 §3.1 | Email OTP (Supabase + Resend + Turnstile) | blocked | Requires domain, Resend SMTP key in Supabase, Turnstile setup |
| SPEC-02 §3.2 | Profile editing, 512×512 EXIF-stripping photo upload, `DELETE` account modal | works | `profile.test.ts` passed; offline guest mode retained |
| SPEC-02 §6 | Engineering Workbench UI (tool rail, cutting-mat grid, `Ctrl+K`, Inspector, StatusStrip, Undo, light/dark) | works | Verified desktop `1440×900` & mobile `390×844` (0 overflow, 0 console errors) |
| SPEC-03 §2 | Repo folder preview, LFS 10 GiB warning, `.gitignore` excluding G-code & `docs/invoices/`, semver tags | works | `workspace.test.ts` passed; verified in Playwright `r5-workspace.png` |
| SPEC-03 §2 | Three.js STL viewer (binary/ASCII parser, Rev A vs Rev B side-by-side, dimensions, test coupon, `.stl` drop) | works | `stl.test.ts` passed; WebGL render verified in `r5-3d-stl.png` |
| SPEC-03 §3 | PlatformIO / Arduino detector & starter templates + board/port confirm gate | works / blocked | Config generation & commands work; actual flashing blocked (requires local `pio`/`arduino-cli`) |
| SPEC-03 §4 | Multi-lane Print & Work Scheduler (cycle check, 2 printers, overnight print, delivery delay, reprint) | works | `scheduler.test.ts` passed; light & dark verified in `r6-scheduler-*.png` |
| SPEC-03 §4 | OctoPrint / Moonraker read-only status parser | untested | Parser implemented (read-only); no LAN printer connected |
| SPEC-03 §5 | Budget vs committed vs spent vs remaining, 10 invoice fixtures, duplicate check, orders AWB, inventory check-in | works | `procurement.test.ts` passed; confirmation modal verified in `r5-orders-invoice.png` |
| SPEC-03 §6 | Issues tracker, parametric OpenSCAD diff guard (rejects STL/STEP), Lessons library | works | `lessons.test.ts` passed; diff modal verified in `r5-lessons-diff.png` |
| SPEC-03 §7 | Private-by-default evidence-linked Skill Coach | works | `coach.test.ts` passed; verified in `r5-coach.png` |
| SPEC-03 §8 | LinkedIn Showcase draft (`short`/`story`/`technical`, no costs/invoices, Copy + Download fallback) | works / blocked | Draft & fallback work (`r6-showcase.png`); live OAuth publish blocked until LinkedIn app configured |
| SPEC-04 R2/R3 | Tauri 2 + NSIS `Rupy.AI-windows-x64-setup.exe`, WebView2, `llama-server`, MarkItDown, signing keys | blocked | Config & CI workflow staged (`src-tauri/`, `.github/workflows/release-windows.yml`); cannot compile `.exe` on Linux container |
| SPEC-04 R4 | Windows Sandbox clean-machine install/upgrade/uninstall test | blocked | Checklist prepared in `docs/TEST_REPORT.md` |
| SPEC-04 R6 | Tag `v1.3.0`, push, draft GitHub Release | blocked | Awaits Git remote, CI secrets, sidecar binaries, and user approval |
