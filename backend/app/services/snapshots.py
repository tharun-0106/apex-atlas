"""Saved copies of finished seasons, so a build only has to fetch the current one.

Each file holds the raw Jolpica data for one season, exactly as the sync
receives it. Refresh one with `python -m app.cli snapshot --year <year>`, for
example after a late penalty changes a result.
"""
import gzip
import json
from pathlib import Path
from typing import Any

SNAPSHOT_DIR = Path(__file__).resolve().parents[1] / "data" / "seasons"


def path_for(year: int) -> Path:
    return SNAPSHOT_DIR / f"{year}.json.gz"


def load(year: int) -> dict[str, Any] | None:
    path = path_for(year)
    if not path.exists():
        return None
    return json.loads(gzip.decompress(path.read_bytes()))


def save(year: int, data: dict[str, Any]) -> Path:
    path = path_for(year)
    path.parent.mkdir(parents=True, exist_ok=True)
    raw = json.dumps(data, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    # mtime=0 keeps the bytes identical when the data is, so git sees no change
    path.write_bytes(gzip.compress(raw, mtime=0))
    return path
