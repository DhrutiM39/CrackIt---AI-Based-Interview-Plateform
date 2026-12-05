import mimetypes
import os
import tempfile
import zipfile
from pathlib import PurePosixPath
from typing import Any
from urllib.parse import urlparse

import requests

from app.core.config import GITHUB_TOKEN

IGNORED_DIRS = {".git", "node_modules", "venv", ".venv", "__pycache__", "dist", "build", ".next", "out"}
IGNORED_EXTS = {".png", ".jpg", ".jpeg", ".gif", ".ico", ".svg", ".pdf", ".zip", ".tar", ".gz", ".mp4", ".mp3", ".wav", ".lock", ".pyc", ".whl"}
MANIFEST_FILENAMES = {"package.json", "requirements.txt", "pom.xml"}
MAX_FILE_SIZE = 500 * 1024  # 500 KB limit per file
MAX_ZIP_SIZE = 20 * 1024 * 1024  # 20 MB compressed archive limit
MAX_ZIP_ENTRIES = 1000
MAX_EXTRACTED_BYTES = 50 * 1024 * 1024  # 50 MB total uncompressed bytes limit


class GitHubRateLimitError(ValueError):
    """Raised when GitHub API rate limiting prevents fetching repository contents."""


def is_text_file(filepath: str) -> bool:
    ext = os.path.splitext(filepath)[1].lower()
    if ext in IGNORED_EXTS:
        return False
    mime, _ = mimetypes.guess_type(filepath)
    if mime and mime.startswith("text/"):
        return True
    if ext in {".ts", ".tsx", ".js", ".jsx", ".json", ".md", ".py", ".java", ".c", ".cpp", ".cs", ".go", ".rs", ".php", ".rb", ".yaml", ".yml", ".toml", ".env", ".example", ".css", ".html"}:
        return True
    return False


def _has_unsafe_zip_path(filename: str) -> bool:
    normalized = filename.replace("\\", "/")
    if normalized.startswith("/"):
        return True
    parts = PurePosixPath(normalized).parts
    return ".." in parts


def parse_zip_with_metadata(zip_path: str) -> dict[str, Any]:
    """Safely extract source text and detect manifest files (package.json, requirements.txt, pom.xml)."""
    if os.path.getsize(zip_path) > MAX_ZIP_SIZE:
        raise ValueError("ZIP archive exceeds the 20MB size limit.")

    combined_code: list[str] = []
    manifests: list[str] = []
    total_extracted = 0

    with zipfile.ZipFile(zip_path, "r") as z:
        infos = z.infolist()
        if len(infos) > MAX_ZIP_ENTRIES:
            raise ValueError(f"ZIP archive exceeds maximum entry count ({MAX_ZIP_ENTRIES}).")

        declared_total = sum(max(0, info.file_size) for info in infos)
        if declared_total > MAX_EXTRACTED_BYTES:
            raise ValueError("ZIP archive exceeds maximum extracted size limit (50MB).")

        for file_info in infos:
            if file_info.is_dir():
                continue

            if _has_unsafe_zip_path(file_info.filename):
                raise ValueError("ZIP archive contains an unsafe file path.")

            parts = file_info.filename.replace("\\", "/").split("/")
            if any(part in IGNORED_DIRS for part in parts):
                continue

            basename = parts[-1].lower()
            if basename in MANIFEST_FILENAMES and basename not in manifests:
                manifests.append(basename)

            if os.path.splitext(file_info.filename)[1].lower() in IGNORED_EXTS:
                continue

            if file_info.file_size > MAX_FILE_SIZE:
                continue

            try:
                with z.open(file_info) as f:
                    raw = f.read(MAX_FILE_SIZE + 1)
                    if len(raw) > MAX_FILE_SIZE:
                        continue
                    total_extracted += len(raw)
                    if total_extracted > MAX_EXTRACTED_BYTES:
                        raise ValueError("ZIP archive exceeds maximum extracted size limit (50MB).")
                    content = raw.decode("utf-8")
                    combined_code.append(f"--- File: {file_info.filename} ---\n{content}\n")
            except UnicodeDecodeError:
                continue
            except ValueError:
                raise
            except Exception:
                pass  # skip non-utf8 files

    return {
        "codebase": "\n".join(combined_code),
        "manifest_files": sorted(manifests),
    }


def parse_zip_file(zip_path: str) -> str:
    return parse_zip_with_metadata(zip_path)["codebase"]


def _parse_github_owner_repo(github_url: str) -> str:
    parsed_url = urlparse(github_url if "://" in github_url else f"https://{github_url}")
    if parsed_url.scheme not in {"http", "https"} or parsed_url.hostname not in {"github.com", "www.github.com"}:
        raise ValueError("Enter a valid GitHub repository URL.")

    path_parts = [part for part in parsed_url.path.strip("/").split("/") if part]
    if len(path_parts) < 2:
        raise ValueError("Enter a GitHub URL that includes an owner and repository.")

    owner, repository = path_parts[:2]
    repository = repository.removesuffix(".git")
    if not owner or not repository:
        raise ValueError("Enter a GitHub URL that includes an owner and repository.")
    return f"{owner}/{repository}"


def _github_headers() -> dict[str, str]:
    headers = {"User-Agent": "AI-Code-Analyzer", "Accept": "application/vnd.github+json"}
    if GITHUB_TOKEN:
        headers["Authorization"] = f"Bearer {GITHUB_TOKEN}"
    return headers


def fetch_github_languages(repo_name: str, headers: dict[str, str]) -> dict[str, float]:
    """Fetch language byte breakdown from GitHub languages API as percentages."""
    lang_url = f"https://api.github.com/repos/{repo_name}/languages"
    try:
        resp = requests.get(lang_url, headers=headers, timeout=15)
        if resp.status_code != 200:
            return {}
        raw = resp.json()
        if not isinstance(raw, dict) or not raw:
            return {}
        total = sum(v for v in raw.values() if isinstance(v, (int, float)) and v > 0)
        if total <= 0:
            return {}
        return {k: round((float(v) / total) * 100.0, 2) for k, v in raw.items() if isinstance(v, (int, float)) and v > 0}
    except Exception:
        return {}


def _download_and_parse_github_zip(github_url: str) -> tuple[str, dict[str, str], dict[str, Any]]:
    repo_name = _parse_github_owner_repo(github_url)
    headers = _github_headers()
    zip_url = f"https://api.github.com/repos/{repo_name}/zipball"

    try:
        response = requests.get(zip_url, headers=headers, timeout=30)
    except requests.RequestException as exc:
        raise ValueError("Could not reach GitHub. Check your connection and try again.") from exc

    if response.status_code == 404:
        raise ValueError("GitHub repository was not found or is private.")
    if response.status_code in {403, 429}:
        raise GitHubRateLimitError("GitHub rate limit reached. Falling back to description-only analysis.")
    if response.status_code != 200:
        raise ValueError(f"GitHub could not download this repository (HTTP {response.status_code}).")

    if len(response.content) > MAX_ZIP_SIZE:
        raise ValueError("GitHub repository archive exceeds the 20MB limit.")

    with tempfile.NamedTemporaryFile(delete=False, suffix=".zip") as tmp:
        tmp.write(response.content)
        tmp_path = tmp.name

    try:
        parsed = parse_zip_with_metadata(tmp_path)
    finally:
        os.remove(tmp_path)

    return repo_name, headers, parsed


def fetch_github_repo_insights(github_url: str) -> dict[str, Any]:
    """Download repository archive, language breakdown, and manifest metadata with rate-limit fallback."""
    repo_name, headers, parsed = _download_and_parse_github_zip(github_url)
    language_breakdown = fetch_github_languages(repo_name, headers)

    return {
        "codebase": parsed["codebase"],
        "manifest_files": parsed["manifest_files"],
        "language_breakdown": language_breakdown,
    }


def download_github_repo(github_url: str) -> str:
    _, _, parsed = _download_and_parse_github_zip(github_url)
    return parsed["codebase"]
