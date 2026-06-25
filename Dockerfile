# syntax=docker/dockerfile:1.7
# ---------------------------------------------------------------------------
# Builder: resolve + install dependencies with uv into a self-contained .venv.
# Same base image as runtime so the venv's interpreter path stays valid.
# ---------------------------------------------------------------------------
FROM python:3.12-slim-bookworm AS builder

# uv binary (pinned) — fast, reproducible installs.
COPY --from=ghcr.io/astral-sh/uv:0.5.11 /uv /bin/uv

ENV UV_COMPILE_BYTECODE=1 \
    UV_LINK_MODE=copy \
    UV_PYTHON=/usr/local/bin/python3.12 \
    UV_PYTHON_DOWNLOADS=0

WORKDIR /app

# Layer 1 — dependencies only. Cached unless pyproject.toml / uv.lock change,
# so source edits don't trigger a full reinstall of markitdown[all].
RUN --mount=type=cache,target=/root/.cache/uv \
    --mount=type=bind,source=pyproject.toml,target=pyproject.toml \
    --mount=type=bind,source=uv.lock,target=uv.lock \
    uv sync --frozen --no-install-project --no-dev

# Layer 2 — project source + install the package itself.
COPY pyproject.toml uv.lock README.md ./
COPY src ./src
COPY static ./static
COPY main.py ./main.py
RUN --mount=type=cache,target=/root/.cache/uv \
    uv sync --frozen --no-dev

# ---------------------------------------------------------------------------
# Runtime: slim image with only ffmpeg (audio transcription) + the venv.
# ---------------------------------------------------------------------------
FROM python:3.12-slim-bookworm AS runtime

RUN apt-get update \
    && apt-get install -y --no-install-recommends ffmpeg \
    && rm -rf /var/lib/apt/lists/* \
    && useradd --create-home --uid 10001 app

WORKDIR /app

# Bring over the built app (venv + source) owned by the unprivileged user.
COPY --from=builder --chown=app:app /app /app

ENV PATH="/app/.venv/bin:$PATH" \
    PYTHONUNBUFFERED=1

USER app
EXPOSE 8008

CMD ["uvicorn", "markaynthing.app:app", "--host", "0.0.0.0", "--port", "8008"]
