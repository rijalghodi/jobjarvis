"""Filesystem layout and runtime settings.

Everything the application owns lives under one directory, so backing the app up
is copying one folder. The path is overridable so tests can point elsewhere.
"""

from __future__ import annotations

import os
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

DATA_DIR = Path(os.environ.get("JOBJARVIS_DATA", ROOT / "data"))
DB_PATH = DATA_DIR / "app.db"
PERSONAS_DIR = DATA_DIR / "personas"
TEMPLATES_DIR = DATA_DIR / "templates"
BOARDS_FILE = DATA_DIR / "boards.yaml"



def _web_dist() -> Path:
    """Where the built React app lives.

    Installed with `pip install .` the package sits in site-packages, so a path
    relative to this file points nowhere useful. Check the explicit setting, then
    the repo layout, then the working directory.
    """
    if override := os.environ.get("JOBJARVIS_WEB_DIST"):
        return Path(override)

    for candidate in (ROOT / "web" / "dist", Path.cwd() / "web" / "dist"):
        if candidate.exists():
            return candidate

    return ROOT / "web" / "dist"


WEB_DIST = _web_dist()

# Set only when the key is supplied by environment rather than the settings UI.
ANTHROPIC_API_KEY_ENV = os.environ.get("ANTHROPIC_API_KEY")

CV_MODEL = "claude-sonnet-5-5"


def ensure_dirs() -> None:
    for directory in (DATA_DIR, PERSONAS_DIR, TEMPLATES_DIR):
        directory.mkdir(parents=True, exist_ok=True)


def persona_dir(slug: str) -> Path:
    return PERSONAS_DIR / slug


def cv_path(slug: str) -> Path:
    return persona_dir(slug) / "cv.yaml"


def applications_dir(slug: str) -> Path:
    return persona_dir(slug) / "applications"
