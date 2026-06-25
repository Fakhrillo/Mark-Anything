"""Tunables shared across the app."""

# Reject uploads larger than this (bytes).
MAX_UPLOAD_BYTES = 50 * 1024 * 1024  # 50 MB

# Default OpenAI model used for image descriptions when a key is supplied
# but no model is chosen by the user.
DEFAULT_LLM_MODEL = "gpt-4o"
