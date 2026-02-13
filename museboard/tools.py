import os

from anthropic import beta_tool

from museboard.fs_utils import safe_resolve, write_json_file, write_text_file

REQUIRED_DELIVERABLES = {
    "README.md",
    "content/content-pack.json",
    "prototype/index.html",
    "prototype/styles.css",
    "prototype/app.js",
}


def _normalize_rel_path(rel_path: str) -> str:
    return os.path.normpath(rel_path).replace("\\", "/")


def make_tools(base_dir: str):
    completed_deliverables: set[str] = set()

    def mark_if_required(rel_path: str) -> None:
        normalized = _normalize_rel_path(rel_path)
        if normalized in REQUIRED_DELIVERABLES:
            completed_deliverables.add(normalized)

    def all_deliverables_complete() -> bool:
        return len(completed_deliverables) >= len(REQUIRED_DELIVERABLES)

    completion_message = (
        "All required deliverables are already complete. "
        "Stop calling tools and return the final summary now."
    )

    @beta_tool
    def mkdir(path: str) -> str:
        """Create a directory at a relative path under the project output directory.

        Args:
            path: Relative directory path, for example "prototype"
        """
        if all_deliverables_complete():
            return completion_message

        full = safe_resolve(base_dir, path)
        full.mkdir(parents=True, exist_ok=True)
        return f"Created directory: {path}"

    @beta_tool
    def write_file(path: str, content: str, overwrite: bool = True) -> str:
        """Write a UTF-8 text file under the output directory.

        Args:
            path: Relative file path, for example "prototype/index.html"
            content: File contents
            overwrite: Whether to overwrite existing files
        """
        if all_deliverables_complete():
            return completion_message

        status, _ = write_text_file(base_dir, path, content, overwrite)
        mark_if_required(path)
        if status == "skipped":
            return f"Skipped existing file (overwrite=false): {path}"
        return f"Wrote file: {path} ({len(content)} chars)"

    @beta_tool
    def write_json(path: str, data: object, pretty: bool = True) -> str:
        """Write JSON under the output directory.

        Args:
            path: Relative file path, for example "content/content-pack.json"
            data: JSON-serializable value
            pretty: Pretty-print output
        """
        if all_deliverables_complete():
            return completion_message

        write_json_file(base_dir, path, data, pretty)
        mark_if_required(path)
        return f"Wrote JSON: {path}"

    return [mkdir, write_file, write_json]
