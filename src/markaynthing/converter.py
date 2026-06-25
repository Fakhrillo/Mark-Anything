"""Thin, testable wrapper around Microsoft markitdown.

No web-framework imports here so this stays unit-testable in isolation.
"""

from __future__ import annotations

import io
import time
from dataclasses import dataclass
from urllib.parse import urlparse

from markitdown import MarkItDown, StreamInfo
from openai import OpenAI

from .config import DEFAULT_LLM_MODEL


@dataclass
class ConvertResult:
    filename: str
    markdown: str
    success: bool
    error: str | None
    ms: int


def _build_markitdown(
    openai_api_key: str | None,
    llm_model: str | None,
    llm_prompt: str | None,
) -> MarkItDown:
    """Construct a MarkItDown instance, wiring an OpenAI client only when a key is given."""
    if openai_api_key:
        client = OpenAI(api_key=openai_api_key)
        return MarkItDown(
            llm_client=client,
            llm_model=llm_model or DEFAULT_LLM_MODEL,
            llm_prompt=llm_prompt,
        )
    return MarkItDown(llm_client=None, llm_model=None, llm_prompt=None)


def convert_bytes(
    data: bytes,
    filename: str,
    *,
    openai_api_key: str | None = None,
    llm_model: str | None = None,
    llm_prompt: str | None = None,
) -> ConvertResult:
    """Convert raw file bytes to Markdown via the narrow convert_stream path."""
    start = time.perf_counter()
    try:
        md = _build_markitdown(openai_api_key, llm_model, llm_prompt)
        result = md.convert_stream(
            io.BytesIO(data),
            stream_info=StreamInfo(filename=filename),
        )
        ms = int((time.perf_counter() - start) * 1000)
        return ConvertResult(
            filename=filename,
            markdown=result.text_content,
            success=True,
            error=None,
            ms=ms,
        )
    except Exception as exc:  # markitdown raises on unsupported/corrupt input
        ms = int((time.perf_counter() - start) * 1000)
        return ConvertResult(
            filename=filename,
            markdown="",
            success=False,
            error=f"{type(exc).__name__}: {exc}",
            ms=ms,
        )


def _filename_from_url(url: str) -> str:
    host = urlparse(url).netloc or "page"
    return f"{host}.md"


def convert_url(
    url: str,
    *,
    openai_api_key: str | None = None,
    llm_model: str | None = None,
    llm_prompt: str | None = None,
) -> ConvertResult:
    """Convert a remote URL (web page, YouTube, etc.) to Markdown."""
    start = time.perf_counter()
    try:
        md = _build_markitdown(openai_api_key, llm_model, llm_prompt)
        result = md.convert(url)
        ms = int((time.perf_counter() - start) * 1000)
        return ConvertResult(
            filename=_filename_from_url(url),
            markdown=result.text_content,
            success=True,
            error=None,
            ms=ms,
        )
    except Exception as exc:
        ms = int((time.perf_counter() - start) * 1000)
        return ConvertResult(
            filename=_filename_from_url(url),
            markdown="",
            success=False,
            error=f"{type(exc).__name__}: {exc}",
            ms=ms,
        )
