"""FastAPI app: serves the SPA and the /api/convert endpoint."""

from __future__ import annotations

from dataclasses import asdict
from pathlib import Path

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles

from . import config
from .converter import convert_bytes, convert_url

STATIC_DIR = Path(__file__).resolve().parent.parent.parent / "static"

app = FastAPI(title="MarkAynthing")
app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")


@app.get("/")
def index() -> FileResponse:
    return FileResponse(STATIC_DIR / "index.html")


@app.post("/api/convert")
async def api_convert(
    file: UploadFile | None = File(default=None),
    url: str | None = Form(default=None),
    openai_api_key: str | None = Form(default=None),
    llm_model: str | None = Form(default=None),
    llm_prompt: str | None = Form(default=None),
) -> JSONResponse:
    llm_kwargs = dict(
        openai_api_key=openai_api_key or None,
        llm_model=llm_model or None,
        llm_prompt=llm_prompt or None,
    )

    if file is not None:
        data = await file.read()
        if len(data) > config.MAX_UPLOAD_BYTES:
            raise HTTPException(
                status_code=413,
                detail=f"File exceeds {config.MAX_UPLOAD_BYTES} byte limit.",
            )
        result = convert_bytes(data, file.filename or "upload", **llm_kwargs)
        return JSONResponse(asdict(result))

    if url:
        result = convert_url(url, **llm_kwargs)
        return JSONResponse(asdict(result))

    raise HTTPException(status_code=400, detail="Provide a file or a url.")
