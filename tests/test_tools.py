import json
from pathlib import Path

import pytest

from museboard.fs_utils import safe_resolve, write_json_file


def test_safe_resolve_allows_relative():
    base = "/tmp/museboard"
    p = safe_resolve(base, "prototype/index.html")
    assert str(p).endswith("prototype/index.html")


def test_safe_resolve_rejects_absolute():
    with pytest.raises(ValueError):
        safe_resolve("/tmp/museboard", "/etc/passwd")


def test_safe_resolve_rejects_traversal():
    with pytest.raises(ValueError):
        safe_resolve("/tmp/museboard", "../secrets.txt")


def test_write_json_file_creates_parent_and_valid_json(tmp_path: Path):
    target = "content/content-pack.json"
    write_json_file(str(tmp_path), target, {"brandName": "Orbital Coffee", "faq": []})

    output = (tmp_path / target).read_text(encoding="utf-8")
    payload = json.loads(output)
    assert payload["brandName"] == "Orbital Coffee"
