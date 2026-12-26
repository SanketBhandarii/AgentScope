"""Gemini API key resolution with automatic primary -> backup failover."""
import os
from typing import Callable, List, Optional, TypeVar
from google import genai
from google.genai import types

T = TypeVar("T")


def get_gemini_keys() -> List[str]:
    """Return deduplicated configured Gemini keys in priority order (primary, then backup)."""
    keys: List[str] = []
    for var in ("GEMINI_API_KEY", "GEMINI_API_KEY_BACKUP"):
        val = (os.getenv(var) or "").strip()
        if val and val not in keys:
            keys.append(val)
    return keys


def has_gemini_key() -> bool:
    return bool(get_gemini_keys())


def call_with_gemini_fallback(fn: Callable[[genai.Client], T], timeout_ms: int = 30000) -> T:
    """Invoke fn(client) with GEMINI_API_KEY, falling back to GEMINI_API_KEY_BACKUP on error."""
    keys = get_gemini_keys()
    if not keys:
        raise RuntimeError("No Gemini API key configured.")
    last_exc: Optional[Exception] = None
    for idx, key in enumerate(keys):
        try:
            client = genai.Client(api_key=key, http_options=types.HttpOptions(timeout=timeout_ms))
            return fn(client)
        except Exception as exc:
            last_exc = exc
            if idx + 1 < len(keys):
                print(
                    f"[AgentScope] Primary Gemini key failed ({type(exc).__name__}); switching to backup key"
                )
    assert last_exc is not None
    raise last_exc
