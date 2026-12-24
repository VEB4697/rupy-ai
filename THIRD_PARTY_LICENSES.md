# Third-Party Licenses (`THIRD_PARTY_LICENSES.md`)

Rupy.AI uses the following open-source libraries (verify exact installed versions in `package.json` / `Cargo.toml`):

| Package | License | Purpose |
|---------|---------|---------|
| React & React DOM | MIT | UI framework |
| Vite | MIT | Bundler & dev server |
| Tailwind CSS | MIT | Utility CSS styling |
| Lucide React | ISC | Icon library |
| Three.js | MIT | 3D STL WebGL viewer |
| Express | MIT | Local server API proxy |
| `@google/genai` | Apache-2.0 | Optional server-side Gemini API SDK |
| `dotenv` | BSD-2-Clause | Server environment loading |
| TypeScript / `tsx` / `esbuild` | Apache-2.0 / MIT | Build & test tooling |
| Tauri 2 (desktop target) | MIT OR Apache-2.0 | Windows desktop shell & NSIS bundler |
| `llama.cpp` / `llama-server` (desktop sidecar, staged separately) | MIT | Optional local GGUF inference |
| MarkItDown (desktop sidecar, staged separately) | MIT | Document-to-Markdown conversion |
