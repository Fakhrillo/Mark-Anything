# MarkAynthing — Design Spec

**Date:** 2026-06-25
**Status:** Approved (pending spec review)

## Summary

A browser-based web app wrapping [Microsoft markitdown](https://github.com/microsoft/markitdown) to convert many file formats (and URLs) into Markdown. A FastAPI backend serves a single polished single-page app. Users drag-drop multiple files or paste a URL, watch a per-file conversion queue, and view each result as raw Markdown alongside a live rendered preview, with copy, per-file download, and "download all as ZIP".

## Goals

- Use markitdown's full offline conversion surface from the browser.
- Optional OpenAI-powered image descriptions using a user-supplied API key.
- Premium, modern UI (dark/light, drag-drop, refined layout).
- Zero external services beyond optional OpenAI; runs fully local via `uv run`.

## Non-Goals (YAGNI)

- Azure Document Intelligence / Content Understanding (explicitly out of scope).
- User accounts, auth, persistence, or a database.
- Server-side storage of files or API keys.
- markitdown third-party plugin management UI.
- Production hosting / multi-user concerns (single-user local tool).

## Feature Scope

**Included:**

- All markitdown offline conversions: PDF, Word (DOCX), PowerPoint (PPTX), Excel (XLSX/XLS), images (EXIF + OCR), audio (metadata + transcription), HTML, YouTube URLs, CSV, JSON, XML, ZIP (iterates contents), EPUB, Outlook (MSG).
- Optional OpenAI image descriptions: user pastes their own API key + chooses model; passed per request, never persisted server-side.
- Batch input: multiple files queued and converted; URL input.
- Dual output: raw Markdown + live rendered HTML preview.
- Copy, per-file `.md` download, "download all" as client-side ZIP.

## Architecture

```
Browser (SPA: dropzone + queue + dual preview + settings)
   │  one request per queued input
   │  multipart file  OR  form field `url`
   │  + optional openai_api_key / llm_model / llm_prompt
   ▼
FastAPI
   GET  /                → static/index.html
   GET  /static/*        → assets (css, js, vendored libs)
   POST /api/convert     → converter.convert_one(...) → JSON result
   │
   ▼
converter.py → MarkItDown.convert_stream(BytesIO, StreamInfo)
               if openai key present → OpenAI client + llm_model wired in
   ▼
JSON { filename, markdown, success, error, ms }
   ▼
Browser renders raw pane + sanitized preview; client-side ZIP for "download all"
```

**Data flow notes:**

- Frontend fires **one request per file** (with a small concurrency cap, e.g. 3) so each item shows independent progress and one failure doesn't block others.
- "Download all" builds the ZIP **client-side** (JSZip) from already-converted results — no server-side session state.
- API key lives only in the browser (localStorage) and is sent per request; the server uses it transiently and never writes it anywhere.

## Components

### `src/markaynthing/config.py`

- Constants: `MAX_UPLOAD_BYTES` (default ~50 MB), allowed concurrency hints, default LLM model string.
- Single source for tunables consumed by `app.py` and `converter.py`.

### `src/markaynthing/converter.py`

- **Purpose:** Wrap markitdown behind a small, testable interface. No FastAPI imports here.
- **Interface:**
  - `convert_bytes(data: bytes, filename: str, *, openai_api_key=None, llm_model=None, llm_prompt=None) -> ConvertResult`
  - `convert_url(url: str, *, openai_api_key=None, llm_model=None, llm_prompt=None) -> ConvertResult`
  - `ConvertResult` dataclass: `filename, markdown, success, error, ms`.
- **Behavior:**
  - Uses `MarkItDown.convert_stream` with a `BytesIO` + `StreamInfo(filename=...)` for uploads (narrowest/safest conversion path per markitdown security guidance).
  - Builds an `OpenAI` client + passes `llm_client`/`llm_model`/`llm_prompt` only when a key is supplied.
  - Wraps conversion in try/except; on failure returns `success=False` with a human-readable `error` string (never raises to the caller).
  - Measures elapsed ms.
- **Depends on:** `markitdown`, optional `openai` (already pulled by `markitdown[all]`).

### `src/markaynthing/app.py`

- **Purpose:** FastAPI app, routing, request parsing, static serving.
- **Routes:**
  - `GET /` → serve `static/index.html`.
  - mount `GET /static/*`.
  - `POST /api/convert` → parse multipart: optional `file` upload OR `url` form field, plus optional `openai_api_key`, `llm_model`, `llm_prompt`. Enforce size limit (reject > `MAX_UPLOAD_BYTES` with HTTP 413). Delegate to `converter`. Return JSON `ConvertResult`.
- **Error handling:** validation errors → 4xx with JSON `{success:false, error}`; conversion failures returned as 200 with `success:false` so the frontend renders a per-item error badge rather than a thrown request.

### `static/index.html` + `app.js` + `styles.css`

- **index.html:** layout shell — header (title, dark/light toggle, settings button), dropzone + URL input, queue column, dual-pane viewer.
- **app.js:** queue state machine (pending → converting → done/error), concurrency-capped fetch loop, marked.js + DOMPurify rendering, copy/download/zip actions, settings drawer persistence to localStorage.
- **styles.css:** premium theme, CSS variables for light/dark, drag-drop affordance, responsive dual-pane.
- **static/vendor/**: vendored minified `marked`, `dompurify`, `jszip` so the app works offline.

### `main.py`

- Launches uvicorn against `markaynthing.app:app` so `uv run main.py` starts the server and prints the local URL.

## Error Handling

- Per-file isolation: each queue item converts independently; one failure shows a red badge + message, others proceed.
- Oversized upload → HTTP 413 + JSON error → item marked failed with size message.
- Unsupported format / corrupt file / URL fetch failure → caught in `converter`, surfaced as `success:false`.
- Missing/invalid OpenAI key while image description requested → conversion still attempted; if markitdown/OpenAI errors, surfaced as item error (core text conversion not silently dropped).
- Frontend renders preview through DOMPurify to neutralize hostile HTML from converted/untrusted documents.

## Testing (TDD)

- **`tests/test_converter.py`:** convert fixture files (CSV, HTML, DOCX, JSON) → assert expected Markdown substrings; unsupported/garbage bytes → `success=False`; LLM path with a mocked OpenAI client → asserts client wired through (no real network call).
- **`tests/test_api.py`:** FastAPI `TestClient` — `GET /` returns HTML; `POST /api/convert` with a small file returns success JSON; with a `url` field (mocked) returns success; oversized payload → 413; missing input → 4xx.
- **fixtures/**: small committed sample files (csv, html, json) + a tiny generated docx.
- Follow superpowers TDD: write failing test → implement → pass, per unit.

## Dependencies to Add

- `fastapi`
- `uvicorn[standard]`
- `python-multipart` (multipart form parsing)
- (`markitdown[all]` and `openai` already present)

## File Structure

```
MarkAynthing/
  pyproject.toml          # add fastapi, uvicorn[standard], python-multipart
  main.py                 # uv run entrypoint → uvicorn
  src/markaynthing/
    __init__.py
    app.py
    converter.py
    config.py
  static/
    index.html
    app.js
    styles.css
    vendor/{marked.min.js, purify.min.js, jszip.min.js}
  tests/
    test_converter.py
    test_api.py
    fixtures/{sample.csv, sample.html, sample.json, sample.docx}
  docs/superpowers/specs/2026-06-25-markaynthing-design.md
```
