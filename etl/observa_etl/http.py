"""Cliente HTTP mínimo (só biblioteca padrão) com novas tentativas e cache em disco."""

from __future__ import annotations

import hashlib
import json
import os
import time
import urllib.error
import urllib.request
from pathlib import Path

USER_AGENT = "observa-brasil-etl/1.0 (+https://github.com/Enrikenobi/observa-brasil-data)"
CACHE_DIR = Path(os.environ.get("OBSERVA_ETL_CACHE", Path(__file__).resolve().parent.parent / ".cache"))


def _cache_path(url: str) -> Path:
    return CACHE_DIR / hashlib.sha256(url.encode()).hexdigest()


def fetch_bytes(url: str, *, retries: int = 4, timeout: int = 120, use_cache: bool = True) -> bytes:
    path = _cache_path(url)
    if use_cache and path.exists():
        return path.read_bytes()

    last_error: Exception | None = None
    for attempt in range(retries):
        try:
            request = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
            with urllib.request.urlopen(request, timeout=timeout) as response:
                body = response.read()
            if use_cache:
                CACHE_DIR.mkdir(parents=True, exist_ok=True)
                path.write_bytes(body)
            return body
        except urllib.error.HTTPError as error:
            last_error = error
            # 4xx (exceto 429) não melhora com nova tentativa.
            if 400 <= error.code < 500 and error.code != 429:
                break
        except (urllib.error.URLError, TimeoutError, ConnectionError) as error:
            last_error = error
        time.sleep(2 ** attempt)
    raise RuntimeError(f"Falha ao baixar {url}: {last_error}")


def fetch_json(url: str, **kwargs):
    return json.loads(fetch_bytes(url, **kwargs))
