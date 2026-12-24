# Security Policy (`SECURITY.md`)

## Supported Versions
- `1.3.x`: Active release branch.

## Core Security Rules
- **No secrets in Git or client bundles:** Private API keys (`GEMINI_API_KEY`, Resend SMTP key, Supabase service role key, LinkedIn client secret, Tauri signing private key) live only in server/CI secret stores.
- **Confirm-before-action:** Invoices are never saved until the user confirms extracted fields; firmware uploads require board/port confirmation; CAD revisions propose diffs on parametric source only; LinkedIn drafts never auto-post; printers are never auto-heated or started.
- **Local privacy defaults:** `docs/invoices/`, shipping addresses, `.env*`, `*.gcode`, and `*.gguf` are ignored via `.gitignore`.
- **Database isolation:** Supabase migrations (`0001`, `0002`) enforce Row Level Security (`auth.uid() = owner_id`). Invoices and skill coach ratings remain strictly private.

## Reporting a Vulnerability
Please report security issues privately via a GitHub Security Advisory on the repository before public disclosure. Include steps to reproduce and affected version.
