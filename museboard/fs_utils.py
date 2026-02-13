import json
from pathlib import Path
from typing import Any


def safe_resolve(base_dir: str, rel_path: str) -> Path:
    if not rel_path or not rel_path.strip():
        raise ValueError("Path cannot be empty")

    rel = Path(rel_path)
    if rel.is_absolute():
        raise ValueError(f"Absolute paths are not allowed: {rel_path}")

    base = Path(base_dir).resolve()
    candidate = (base / rel).resolve()

    try:
        candidate.relative_to(base)
    except ValueError as exc:
        raise ValueError(f"Path traversal is not allowed: {rel_path}") from exc

    return candidate


def write_text_file(base_dir: str, rel_path: str, content: str, overwrite: bool = True) -> tuple[str, Path]:
    full = safe_resolve(base_dir, rel_path)
    full.parent.mkdir(parents=True, exist_ok=True)

    if full.exists() and not overwrite:
        return "skipped", full

    full.write_text(content, encoding="utf-8")
    return "written", full


def write_json_file(base_dir: str, rel_path: str, data: Any, pretty: bool = True) -> Path:
    full = safe_resolve(base_dir, rel_path)
    full.parent.mkdir(parents=True, exist_ok=True)

    if pretty:
        payload = json.dumps(data, indent=2, ensure_ascii=False)
    else:
        payload = json.dumps(data, separators=(",", ":"), ensure_ascii=False)

    full.write_text(payload + "\n", encoding="utf-8")
    return full
