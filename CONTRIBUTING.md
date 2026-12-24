# Contributing to Rupy.AI (`CONTRIBUTING.md`)

Thank you for helping improve Rupy.AI.

## Workflow
1. Fork or branch from `main`.
2. Keep pure domain logic (dates, money, stock math, scheduling, STL parsing, diffs) in `src/core/` with `node:test` unit tests.
3. Run all verification commands before opening a pull request:
   ```bash
   npm test
   npm run lint
   npm run build
   ```
4. Never commit `.env` files, API keys, invoices (`docs/invoices/`), G-code, `.gguf` models, or `.exe` installers.
5. Follow the zero-cost rule: propose free/open-source dependencies only.
