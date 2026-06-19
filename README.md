# AutoResume

AI + Obsidian local-first resume generator for Windows.

AutoResume reads a dedicated `Resume/` folder inside an Obsidian vault, keeps private career data local, previews exactly what would be sent to an AI provider, and renders a one-page PDF resume through a controlled LaTeX template.

## MVP Status

- React + Vite desktop UI with Tauri v2 project structure.
- Local-first data model for profile, experience items, AI payload previews, resume drafts, and immutable history.
- Privacy filter: `privacy_level: private` notes are excluded from outbound AI payloads by default.
- Markdown + YAML frontmatter parser for Obsidian notes.
- LaTeX renderer with escaping and one-page budget helpers.
- Tauri Rust backend scaffold for vault scanning, SQLite-backed history, AI providers, and PDF compilation.

## Development

```powershell
npm install
npm run dev
npm test
npm run build
```

The current machine needs Rust installed before Tauri desktop commands can run:

```powershell
npm run tauri:dev
npm run tauri:build
```

## Privacy Boundary

All vault scans, indexing, version history, LaTeX files, and generated PDFs are intended to stay under `%APPDATA%\AutoResume`. Cloud AI calls are explicit: the UI shows a payload preview and requires confirmation before any selected content leaves the machine.

## AI Provider

The default provider is DeepSeek using the OpenAI-compatible Chat Completions API:

```text
AUTORESUME_AI_BASE_URL=https://api.deepseek.com
AUTORESUME_AI_MODEL=deepseek-v4-flash
```

Do not commit API keys. In the desktop app, save the key from Settings so it goes to Windows Credential Manager. For development-only runs, `AUTORESUME_AI_API_KEY` is supported as an environment fallback.
