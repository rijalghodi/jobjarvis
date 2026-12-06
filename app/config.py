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

# Resume template bundles, one directory each. `default` is copied out of the repo on
# first run so your edits survive an upgrade; see TEMPLATE_SOURCE below.
RESUME_TEMPLATES_DIR = DATA_DIR / "templates" / "resume"
DEFAULT_TEMPLATE = "default"

def _template_source() -> Path:
    """The pristine template bundles that ship with the app.

    Tracked in git: they are code, not state. Same trap as WEB_DIST — installed
    with `pip install .` the package sits in site-packages, so a path relative to
    this file points nowhere useful.
    """
    if override := os.environ.get("JOBJARVIS_TEMPLATE_SOURCE"):
        return Path(override)

    for candidate in (ROOT / "templates" / "resume", Path.cwd() / "templates" / "resume"):
        if candidate.exists():
            return candidate

    return ROOT / "templates" / "resume"


TEMPLATE_SOURCE = _template_source()

# Tectonic downloads ~42MB of TeX support files on its first compile: cold, that
# is minutes; warm, under a second. The Docker image warms it at build time and
# points this at a baked path, because DATA_DIR is a mounted volume and would
# start empty on every fresh container.
TECTONIC_CACHE = Path(
    os.environ.get("JOBJARVIS_TECTONIC_CACHE", DATA_DIR / "cache" / "tectonic")
)

# Legacy: read once to seed the board table, then irrelevant. See app/boards.py.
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

# Set only when a key is supplied by environment rather than the settings UI.
ANTHROPIC_API_KEY_ENV = os.environ.get("ANTHROPIC_API_KEY")
OPENAI_API_KEY_ENV = os.environ.get("OPENAI_API_KEY")
LLM_PROVIDER_ENV = os.environ.get("JOBJARVIS_LLM_PROVIDER")


def ensure_dirs() -> None:
    for directory in (DATA_DIR, PERSONAS_DIR, RESUME_TEMPLATES_DIR, TECTONIC_CACHE):
        directory.mkdir(parents=True, exist_ok=True)


def persona_dir(slug: str) -> Path:
    return PERSONAS_DIR / slug


def applications_dir(slug: str) -> Path:
    return persona_dir(slug) / "applications"


def template_dir(name: str) -> Path:
    return RESUME_TEMPLATES_DIR / name
