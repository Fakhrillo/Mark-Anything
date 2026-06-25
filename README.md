# MarkAynthing

Browser-based converter built on [Microsoft markitdown](https://github.com/microsoft/markitdown).
Drag-drop files or paste a URL → get clean Markdown, with a live rendered preview.

![status](https://img.shields.io/badge/tests-passing-3ddc97)

## Features

- **Batch drag-drop** — queue many files, convert concurrently, per-file status.
- **Many formats** — PDF, DOCX, PPTX, XLSX/XLS, images (OCR + EXIF), audio
  (transcription), HTML, CSV, JSON, XML, ZIP, EPUB, Outlook MSG, and **URLs /
  YouTube** links.
- **Dual view** — raw Markdown alongside a sanitized live preview; split / preview / raw modes.
- **One-click output** — copy, download `.md`, or **download all as a ZIP**.
- **Optional image descriptions** — turn on OpenAI image captioning with *your own*
  API key (stored only in your browser, sent per request, never persisted server-side).
- **Light / dark** theme. Works offline (vendored JS libs).

## Run

Requires [uv](https://docs.astral.sh/uv/).

```bash
uv sync
uv run main.py
```

Then open <http://127.0.0.1:8000>.

### Docker

```bash
docker compose up --build      # or: docker build -t markaynthing . && docker run -p 8000:8000 markaynthing
```

Open <http://127.0.0.1:8000>. The image is a multi-stage uv build (~360 MB):
deps and source are separate layers, so code edits rebuild in seconds; runs as
a non-root user with `ffmpeg` for audio transcription.

## Develop

```bash
uv run pytest          # run the test suite
```

### Layout

```
src/markaynthing/
  app.py        # FastAPI app + /api/convert endpoint
  converter.py  # testable markitdown wrapper
  config.py     # limits / defaults
static/         # single-page UI (index.html, app.js, styles.css, vendored libs)
tests/          # pytest suite + fixtures
```

## Notes

- markitdown runs with the server process's privileges. This is a single-user,
  local tool; don't expose it to untrusted networks without sandboxing inputs.
- Uploads are capped (default 50 MB, see `config.MAX_UPLOAD_BYTES`).
- The OpenAI key is only used when "Image descriptions" is enabled in Settings.
