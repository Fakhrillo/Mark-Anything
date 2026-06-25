<div align="center">

# MarkAynthing

**Convert _anything_ to Markdown, right in your browser.**

Built on [Microsoft markitdown](https://github.com/microsoft/markitdown) — drag-drop files or paste a URL and get clean Markdown with a live rendered preview.

![tests](https://img.shields.io/badge/tests-14_passing-3ddc97) ![python](https://img.shields.io/badge/python-3.12+-3776ab) ![docker](https://img.shields.io/badge/docker-ready-2496ed) ![license](https://img.shields.io/badge/license-MIT-blue)

**English** · [Русский](README.ru.md) · [Oʻzbekcha](README.uz.md)

</div>

---

## Contents

- [Features](#features)
- [Quick start](#quick-start)
- [Docker](#docker)
- [How it works](#how-it-works)
- [Image descriptions (OpenAI)](#image-descriptions-openai)
- [Development](#development)
- [Project layout](#project-layout)
- [Configuration](#configuration)
- [Security notes](#security-notes)

## Features

- **Batch drag-drop** — queue many files at once, convert concurrently (3 at a time), with per-file status.
- **Many formats** — PDF, DOCX, PPTX, XLSX/XLS, images (OCR + EXIF), audio (transcription), HTML, CSV, JSON, XML, ZIP, EPUB, Outlook MSG, and **URL / YouTube** links.
- **Dual view** — raw Markdown next to a sanitized live preview; switch between **split / preview / raw**.
- **One-click output** — copy, download a single `.md`, or **download everything as a ZIP**.
- **Optional image descriptions** — enable OpenAI image captioning with *your own* API key.
- **Light / dark** theme, remembered across sessions.
- **Offline-friendly** — JS libraries are vendored, no CDN needed at runtime.

## Quick start

Requires [uv](https://docs.astral.sh/uv/).

```bash
uv sync
uv run main.py
```

Open <http://127.0.0.1:8000>.

## Docker

```bash
docker compose up --build
```

Then open <http://127.0.0.1:8008>.

Or without Compose:

```bash
docker build -t markaynthing .
docker run -p 8008:8008 markaynthing
```

The image is a multi-stage **uv** build (~360 MB): dependencies and source live in
separate layers, so code edits rebuild in seconds. It runs as a **non-root** user
and ships `ffmpeg` for audio transcription.

## How it works

```
Browser (drag-drop queue + dual preview)
   │  one request per file  ·  multipart file OR url field
   ▼
FastAPI  POST /api/convert
   │  → converter wraps markitdown (convert_stream / convert)
   ▼  JSON { filename, markdown, success, error, ms }
Browser renders raw + sanitized preview · ZIP built client-side
```

Each file is sent as its own request (max 3 in flight), so one failure never blocks
the rest and progress is shown per item. "Download all" is zipped in the browser —
the server keeps no session state.

## Image descriptions (OpenAI)

Open **Settings → Image descriptions**, toggle it on, and paste your OpenAI API key
(optionally a model and custom prompt). markitdown then captions images found inside
your documents.

- The key is stored **only in your browser** (localStorage).
- It is sent with each request and used transiently — the server **never** writes it anywhere.

## Development

```bash
uv run pytest          # run the test suite (14 tests)
```

## Project layout

```
src/markaynthing/
  app.py        # FastAPI app + /api/convert endpoint
  converter.py  # testable markitdown wrapper
  config.py     # limits / defaults
static/         # single-page UI (index.html, app.js, styles.css, vendored libs)
tests/          # pytest suite + fixtures
Dockerfile      # multi-stage uv build
```

## Configuration

| What | Where | Default |
|------|-------|---------|
| Max upload size | `config.MAX_UPLOAD_BYTES` | 50 MB |
| Default LLM model | `config.DEFAULT_LLM_MODEL` | `gpt-4o` |
| Local port | `main.py` | 8000 |
| Docker port | `Dockerfile` / `docker-compose.yml` | 8008 |

## Security notes

- markitdown runs with the server process's privileges. This is a single-user, local
  tool — don't expose it to untrusted networks without sandboxing inputs.
- Uploads are capped (default 50 MB) and rejected with `413` above the limit.
- The OpenAI key is only used when "Image descriptions" is enabled.

---

<div align="center">
<sub>MIT licensed. Built with FastAPI + markitdown.</sub>
</div>
