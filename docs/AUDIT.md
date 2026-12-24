# Rupy.AI Audit (`docs/AUDIT.md` — Task E0)

## Working in this web workbench
- **Parts (Inventory)**: CRUD, search, category filter, CSV import/export (500-row tested), Drawer Bins + Table views, strict invariant `free = owned - damaged - allocated`.
- **Projects**: Status filter, job cards, parts allocation/release, milestones, BOM with dependency cycle detection & perishable/price warnings, expenses, progress logs & resume briefs.
- **Roadmap**: Deterministic integer-paise engine, missed-month replanning, partial funding, team contributions, version snapshots.
- **Assistant & Library**: Server-side Gemini endpoints (`ai.interactions.create`), strict validation of free parts for ideas, approval-gated write proposals, heading-based RAG chunking + hybrid RRF search with citations.
- **Profile, Photo EXIF strip, Plugins**: 512×512 square crop + EXIF removal, `DELETE` + shared-project deletion guard, external `plugin.json` validation + unsafe path blocking + non-sandbox warning.
- **Engineering Workbench UI**: Left tool rail, cutting-mat center grid, right Inspector drawer, `Ctrl+K` command palette, bottom status strip with Undo, light/dark matte copper theme.

## Requires external setup before live cloud/desktop use
- **E2 / E3 (Cloudflare, Resend, Supabase Auth OTP)**: Requires claiming a domain, configuring Cloudflare DNS/Turnstile, entering the Resend SMTP key inside Supabase Auth settings (never in Git or client).
- **E5 (Live Edge Function Deletion)**: SQL migration is staged in `supabase/migrations/0001_profiles_and_rls.sql`; deploy to Supabase once project keys exist.
- **Desktop Packaging (Tauri 2, llama-server sidecar, local Git, Windows Credential Manager, NSIS installer)**: Desktop-shell items outside browser scope.

## Prompt 03 (v1.2.0 — Hardware Workspace, Scheduler, Procurement, Lessons, Showcase)
### Working locally in browser
- **Hardware Workspace & Repo Link**: Folder preview/scaffold (`rupy.json`, `mechanical/*`, `electronics/*`, `firmware/`, `software/`, `docs/*`, `tests/`, `CHANGELOG.md`), `.gitignore` excluding `*.gcode` and `docs/invoices/` by default, `.gitattributes` Git LFS tracking with 10 GiB warning, semantic version tags, PlatformIO/Arduino template generator + explicit board/port confirm gate.
- **3D STL Viewer & Revisions**: Real Three.js viewer (`RoomEnvironment`, OrbitControls, wireframe toggle, reset camera, drag-and-drop user `.stl`), binary+ASCII STL parser, side-by-side Motor Bracket Rev A (5.0 mm) vs Rev B (6.0 mm) comparison with dimensions and 18×18 mm tolerance test coupon download.
- **Print & Work Scheduler**: Deterministic critical-path engine supporting multiple printers, unattended overnight printing parallel with human work hours, delivery date gating, dependency cycle detection, "What can I do now?", failed print → reprint rescheduling, G-code estimate parser, and read-only OctoPrint/Moonraker status policy.
- **Budget, Orders & Invoices**: Budget vs committed vs spent vs remaining rollup, local invoice extraction with **mandatory field confirmation before saving**, duplicate detector (tested against 10 sample fixtures), order lifecycle (`planned → ordered → shipped → delivered → checked`), courier AWB tracking link, and check-in to inventory unblocking dependent tasks.
- **Errors & Lessons**: Issue lifecycle (`reported → diagnosed → new_revision → reprinting → verified → closed`), parametric CAD source guard (OpenSCAD/CadQuery diffs only; binary STL/STEP rejected with manual task notice), and tag-based pre-print lesson reminders.
- **Skill Coach**: Private-by-default, evidence-linked skills used & to improve with linked projects/tasks/issues, hide toggle, editable self-ratings, one small practice task, and free resource links (no automated numeric scores).
- **LinkedIn Showcase**: Draft composer (`short`, `story`, `technical`) grounded strictly in real project fields with costs/invoices/addresses excluded, 5-photo cap, and Copy Post + Download `.txt` fallback.
- **Non-destructive Upgrade & SQL Migration**: `localStorage` merges new arrays cleanly on top of existing v1/v1.1 data; `supabase/migrations/0002_hardware_scheduler_procurement.sql` enables strict owner-only RLS on all new tables.

### Requires external keys / local desktop tools
- **Local CLI Execution**: `pio`, `arduino-cli`, `git`, `FreeCAD`, and `LibreCAD` must be installed on the user's machine; web mode generates valid configs, templates, and commands.
- **LAN Printer Telemetry**: OctoPrint/Moonraker endpoints require local network/desktop bridge access (read-only; never auto-starts or heats printers).
- **LinkedIn OAuth Publishing**: Requires creating a free LinkedIn Developer App (`openid profile w_member_social`), storing the client secret in Supabase Edge Function secrets, and reconnecting every 60 days when tokens expire.
- **Optional TrackCourier API**: Confirm free-tier terms before enabling automated courier polling; manual courier tracking page links work with zero keys.
