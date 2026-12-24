# Rupy.AI Test Report (`docs/TEST_REPORT.md` — Task R4)

## 1. Automated & Browser Checks Executed (Linux Container, 2026-12-24)

| Check | Command / Tool | Result |
|-------|----------------|--------|
| Unit tests (all pure engines) | `npm test` (`tsx --test src/core/*.test.ts`) | PASS — 46/46 tests, 7 suites, 0 failed (`1.99s`) |
| TypeScript check | `npm run lint` (`tsc --noEmit`) | PASS — exit 0 |
| Production web build | `npm run build` (`vite build`) | PASS — built in `645ms` (`dist/assets/index-xT4L5Lck.js`, `1,455.31 kB`; non-fatal chunk-size & `__dirname` notes) |
| Artifact & secret scan | `find` + `grep` across repo (excluding `node_modules`, `dist`, `.playwright-cli`) | PASS — 0 `.env`/`.gguf`/`.exe`/`.sig`/`docs/invoices/`/keys; 0 leaked secrets (only substring `re_` in `hardware_scheduler_procurement.sql` doc refs) |
| Dead control scan | `grep` for empty handlers, `alert`/`confirm`/`prompt`, `TODO`/`FIXME` | PASS — 0 dead controls found |
| Real-browser desktop walkthrough (`1440×900`) | `playwright-cli` (`r5-*`, `r6-*`) | PASS — 0 console errors, 0 warnings |
| Three.js WebGL STL compare (Rev A vs Rev B) | `playwright-cli` (`r5-3d-stl.png`) | PASS — side-by-side meshes + exact mm bounds |
| Light & dark theme consistency | `playwright-cli` (`r6-scheduler-light/dark.png`) | PASS — `footerBg: rgb(23, 26, 32)` in dark mode |
| Mobile horizontal overflow (`390×844`) | `playwright-cli` | PASS — `scrollWidth: 390, innerWidth: 390` |

## 2. Clean-Machine Windows Test Checklist (Task R4 — Status: `blocked`)

This environment is a Linux container without Windows Sandbox, Rust/Cargo, or Windows sidecar binaries. Run every item below on Windows Sandbox or a clean Windows 10/11 x64 PC after GitHub Actions produces `Rupy.AI-windows-x64-setup.exe`:

- [ ] Verify SHA-256 checksum matches `SHA256SUMS.txt` (`Get-FileHash .\Rupy.AI-windows-x64-setup.exe -Algorithm SHA256`).
- [ ] Install to a non-default folder containing spaces (e.g., `D:\Maker Apps\Rupy AI\`).
- [ ] Confirm Start menu shortcut exists and desktop shortcut prompt is respected.
- [ ] Start **offline** (disconnect network) in guest mode; verify no crash or blank screen.
- [ ] Add a part in Parts, create a project in Projects, plan a budget in Roadmap, schedule a print in Scheduler.
- [ ] On first run, verify AI model download dialog shows size, supports pause/resume, checks SHA-256, allows choosing folder or existing `.gguf`, and allows skipping AI cleanly.
- [ ] Download a model and generate one project idea grounded in free parts.
- [ ] Restart Rupy.AI and verify progress resumes intact.
- [ ] Upgrade from the previous version; verify a database backup is created before migration and existing data survives.
- [ ] Uninstall; verify the prompt asks before deleting `%APPDATA%\ai.rupy.workbench`.
- [ ] With internet: test email OTP login (Supabase + Resend), cloud sync, and Git push to a disposable test repo.
