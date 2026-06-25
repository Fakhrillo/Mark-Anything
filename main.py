"""Entrypoint: `uv run main.py` starts the MarkAynthing web server."""

import uvicorn


def main() -> None:
    host, port = "127.0.0.1", 8000
    print(f"\n  MarkAynthing → http://{host}:{port}\n")
    uvicorn.run("markaynthing.app:app", host=host, port=port, reload=False)


if __name__ == "__main__":
    main()
