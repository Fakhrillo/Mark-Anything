from pathlib import Path
from unittest.mock import MagicMock

import pytest

from markaynthing.converter import convert_bytes, convert_url, ConvertResult

FIXTURES = Path(__file__).parent / "fixtures"


def _read(name: str) -> bytes:
    return (FIXTURES / name).read_bytes()


def test_convert_csv_produces_markdown_table():
    result = convert_bytes(_read("sample.csv"), "sample.csv")
    assert isinstance(result, ConvertResult)
    assert result.success is True
    assert result.error is None
    assert "Ada" in result.markdown
    assert "|" in result.markdown  # markdown table syntax
    assert result.ms >= 0


def test_convert_html_extracts_heading():
    result = convert_bytes(_read("sample.html"), "sample.html")
    assert result.success is True
    assert "Hello Heading" in result.markdown
    assert "bold" in result.markdown


def test_convert_json_includes_values():
    result = convert_bytes(_read("sample.json"), "sample.json")
    assert result.success is True
    assert "MarkAynthing" in result.markdown


def test_convert_corrupt_docx_returns_failure():
    # A .docx must be a valid zip; garbage bytes cannot be parsed.
    result = convert_bytes(b"\x00\x01\x02 not a real docx", "broken.docx")
    assert result.success is False
    assert result.error
    assert result.markdown == ""


def test_filename_is_preserved_in_result():
    result = convert_bytes(_read("sample.csv"), "sample.csv")
    assert result.filename == "sample.csv"


def test_llm_client_wired_when_api_key_present(monkeypatch):
    created = {}

    class FakeOpenAI:
        def __init__(self, api_key=None):
            created["api_key"] = api_key

    captured = {}

    class FakeMarkItDown:
        def __init__(self, **kwargs):
            captured["kwargs"] = kwargs

        def convert_stream(self, stream, stream_info=None):
            return MagicMock(text_content="# ok")

    monkeypatch.setattr("markaynthing.converter.OpenAI", FakeOpenAI)
    monkeypatch.setattr("markaynthing.converter.MarkItDown", FakeMarkItDown)

    result = convert_bytes(
        b"hello",
        "note.txt",
        openai_api_key="sk-test",
        llm_model="gpt-4o",
    )

    assert result.success is True
    assert created["api_key"] == "sk-test"
    assert captured["kwargs"].get("llm_model") == "gpt-4o"
    assert captured["kwargs"].get("llm_client") is not None


def test_no_llm_client_when_no_api_key(monkeypatch):
    captured = {}

    class FakeMarkItDown:
        def __init__(self, **kwargs):
            captured["kwargs"] = kwargs

        def convert_stream(self, stream, stream_info=None):
            return MagicMock(text_content="# ok")

    monkeypatch.setattr("markaynthing.converter.MarkItDown", FakeMarkItDown)

    convert_bytes(b"hello", "note.txt")

    assert captured["kwargs"].get("llm_client") is None


def test_convert_url_returns_markdown(monkeypatch):
    class FakeMarkItDown:
        def __init__(self, **kwargs):
            pass

        def convert(self, source):
            assert source == "https://example.com"
            return MagicMock(text_content="# Example Domain")

    monkeypatch.setattr("markaynthing.converter.MarkItDown", FakeMarkItDown)

    result = convert_url("https://example.com")
    assert result.success is True
    assert "Example Domain" in result.markdown
    assert result.filename == "example.com.md"
