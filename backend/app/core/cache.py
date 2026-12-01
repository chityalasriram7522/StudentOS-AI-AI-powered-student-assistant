import hashlib
import json
import threading
import time
from typing import Any, Optional

_LOCK = threading.Lock()
_STORE: dict[str, tuple[float, Any]] = {}


def make_cache_key(namespace: str, payload: Any) -> str:
    raw = json.dumps(payload, sort_keys=True, default=str)
    digest = hashlib.sha256(raw.encode("utf-8")).hexdigest()[:24]
    return f"{namespace}:{digest}"


def ttl_cache_get(key: str) -> Optional[Any]:
    now = time.monotonic()
    with _LOCK:
        entry = _STORE.get(key)
        if not entry:
            return None
        expires_at, value = entry
        if now > expires_at:
            _STORE.pop(key, None)
            return None
        return value


def ttl_cache_set(key: str, value: Any, ttl_seconds: int = 300) -> None:
    with _LOCK:
        if len(_STORE) > 256:
            # Evict oldest quarter to bound memory
            for k in list(_STORE.keys())[:64]:
                _STORE.pop(k, None)
        _STORE[key] = (time.monotonic() + ttl_seconds, value)
