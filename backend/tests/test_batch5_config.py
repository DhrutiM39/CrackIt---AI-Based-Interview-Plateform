import pathlib
import warnings
import importlib
from unittest.mock import patch


REPO_ROOT = pathlib.Path(__file__).resolve().parents[2]


def test_dockerfile_compose_and_readme_node_version():
    dockerfile = REPO_ROOT / "backend" / "Dockerfile"
    compose = REPO_ROOT / "docker-compose.yml"
    readme = REPO_ROOT / "README.md"

    assert dockerfile.exists(), "backend/Dockerfile must exist"
    assert compose.exists(), "docker-compose.yml must exist"
    dockerfile_text = dockerfile.read_text(encoding="utf-8")
    assert "uvicorn" in dockerfile_text and "app.main:app" in dockerfile_text
    assert "backend:" in compose.read_text(encoding="utf-8")
    assert "22.12" in readme.read_text(encoding="utf-8")

    globals_css = (REPO_ROOT / "frontend" / "src" / "styles" / "globals.css").read_text(encoding="utf-8")
    theme_css = (REPO_ROOT / "frontend" / "src" / "styles" / "theme.css").read_text(encoding="utf-8")
    assert "overflow-x: clip" in globals_css
    assert "max-width: 100%" in globals_css
    assert "prefers-reduced-motion: reduce" in globals_css
    assert ":root.light" in theme_css
    assert ".dark {" in theme_css


def test_supabase_client_uses_sync_client_options_without_deprecation_warnings():
    with warnings.catch_warnings(record=True) as caught:
        warnings.simplefilter("always", DeprecationWarning)
        with patch("supabase.create_client") as mock_create:
            import app.database.supabase as sb_mod
            importlib.reload(sb_mod)

    supabase_dep_warnings = [
        w for w in caught
        if "timeout" in str(w.message).lower() and "supabase" in (w.filename or "").lower()
    ]
    assert supabase_dep_warnings == []
    assert mock_create.call_count >= 1
    _, kwargs = mock_create.call_args
    assert "options" in kwargs
    assert getattr(kwargs["options"], "httpx_client", None) is not None
