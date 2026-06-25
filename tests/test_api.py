from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from markaynthing.app import app
from markaynthing import config

FIXTURES = Path(__file__).parent / "fixtures"
client = TestClient(app)


def test_root_serves_html():
    resp = client.get("/")
    assert resp.status_code == 200
    assert "text/html" in resp.headers["content-type"]
    assert "MarkAynthing" in resp.text


def test_convert_file_returns_success_json():
    files = {"file": ("sample.csv", (FIXTURES / "sample.csv").read_bytes(), "text/csv")}
    resp = client.post("/api/convert", files=files)
    assert resp.status_code == 200
    body = resp.json()
    assert body["success"] is True
    assert body["filename"] == "sample.csv"
    assert "Ada" in body["markdown"]


def test_convert_url_returns_success_json(monkeypatch):
    from markaynthing.converter import ConvertResult

    def fake_convert_url(url, **kwargs):
        return ConvertResult(
            filename="example.com.md",
            markdown="# Example",
            success=True,
            error=None,
            ms=1,
        )

    monkeypatch.setattr("markaynthing.app.convert_url", fake_convert_url)
    resp = client.post("/api/convert", data={"url": "https://example.com"})
    assert resp.status_code == 200
    body = resp.json()
    assert body["success"] is True
    assert "Example" in body["markdown"]


def test_convert_no_input_returns_400():
    resp = client.post("/api/convert")
    assert resp.status_code == 400


def test_convert_oversized_file_returns_413(monkeypatch):
    monkeypatch.setattr(config, "MAX_UPLOAD_BYTES", 5)
    files = {"file": ("big.txt", b"way too many bytes here", "text/plain")}
    resp = client.post("/api/convert", files=files)
    assert resp.status_code == 413


def test_convert_failure_returns_200_with_error():
    files = {"file": ("broken.docx", b"\x00\x01\x02 not a real docx", "application/octet-stream")}
    resp = client.post("/api/convert", files=files)
    assert resp.status_code == 200
    body = resp.json()
    assert body["success"] is False
    assert body["error"]
