"""Resume template bundles: the registry is the filesystem.

One directory per template, named by the template. `default` ships with the app
and is editable; everything else arrives as a ZIP, is immutable, and can only be
removed. A database table would be a second source of truth that can disagree
with the disk.

See DESIGN.md section 6 for the contract enforced here.
"""

from __future__ import annotations

import hashlib
import json
import logging
import re
import shutil
import zipfile
from dataclasses import dataclass, field
from datetime import UTC, datetime
from pathlib import Path

from app import config

log = logging.getLogger(__name__)

NAME_PATTERN = re.compile(r"^[a-z0-9][a-z0-9-]{0,47}$")
MANIFEST = "template.json"
SIDECAR = ".jobjarvis-bundle"  # written by us; excluded from the bundle hash

ALLOWED_SUFFIXES = {
    ".tex", ".sty", ".cls", ".json", ".md",
    ".png", ".jpg", ".jpeg", ".pdf",
    ".ttf", ".otf",
}

MAX_FILES = 64
MAX_TOTAL_BYTES = 5 * 1024 * 1024


class TemplateError(ValueError):
    """A bundle broke the contract. The message is meant to be shown verbatim."""


@dataclass(slots=True)
class TemplateInfo:
    name: str
    label: str
    description: str
    entry: str
    resume_schema_version: int
    builtin: bool
    files: list[str] = field(default_factory=list)
    bundle_sha256: str = ""
    recorded_sha256: str | None = None
    imported_at: str | None = None

    @property
    def modified_on_disk(self) -> bool:
        """True when an immutable bundle no longer matches what was imported.

        Immutability has to be verifiable, not merely unexposed in the UI.
        """
        if self.builtin or self.recorded_sha256 is None:
            return False
        return self.recorded_sha256 != self.bundle_sha256


# ------------------------------------------------------------------ reading --


def ensure_default() -> None:
    """Copy the shipped template into the data directory on first run.

    It lives under DATA_DIR afterwards so your edits survive an upgrade, and the
    pristine copy stays in the repo as the thing to fall back to.
    """
    config.ensure_dirs()
    target = config.template_dir(config.DEFAULT_TEMPLATE)
    if target.exists():
        return

    source = config.TEMPLATE_SOURCE / config.DEFAULT_TEMPLATE
    if not source.exists():
        log.warning("no default template to install at %s", source)
        return

    shutil.copytree(source, target)
    log.info("installed default resume template at %s", target)


def names() -> list[str]:
    if not config.RESUME_TEMPLATES_DIR.exists():
        return []

    return sorted(
        path.name
        for path in config.RESUME_TEMPLATES_DIR.iterdir()
        if path.is_dir() and (path / MANIFEST).exists()
    )


def bundle_path(name: str) -> Path:
    """The bundle directory, with the name checked so it cannot escape."""
    if not NAME_PATTERN.match(name):
        raise TemplateError(f"Invalid template name: {name!r}")

    path = config.template_dir(name)
    if path.resolve().parent != config.RESUME_TEMPLATES_DIR.resolve():
        raise TemplateError(f"Invalid template name: {name!r}")

    return path


def info(name: str) -> TemplateInfo:
    path = bundle_path(name)
    manifest_path = path / MANIFEST
    if not manifest_path.exists():
        raise TemplateError(f"No template called {name!r}")

    try:
        manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    except json.JSONDecodeError as error:
        raise TemplateError(f"{name}/{MANIFEST} is not valid JSON: {error}") from error

    sidecar = _read_sidecar(path)

    return TemplateInfo(
        name=name,
        label=manifest.get("label") or name,
        description=manifest.get("description", ""),
        entry=manifest.get("entry") or "main.tex",
        resume_schema_version=int(manifest.get("resume_schema_version", 1)),
        builtin=bool(manifest.get("builtin", False)),
        files=relative_files(path),
        bundle_sha256=bundle_hash(path),
        recorded_sha256=sidecar.get("sha256"),
        imported_at=sidecar.get("imported_at"),
    )


def catalogue() -> list[TemplateInfo]:
    found = []
    for name in names():
        try:
            found.append(info(name))
        except TemplateError as error:
            log.warning("skipping template %s: %s", name, error)
    return found


def relative_files(path: Path) -> list[str]:
    return sorted(
        str(item.relative_to(path))
        for item in path.rglob("*")
        if item.is_file() and item.name != SIDECAR
    )


def bundle_hash(path: Path) -> str:
    """Hash of every file's path and contents, so a disk edit is detectable."""
    digest = hashlib.sha256()
    for relative in relative_files(path):
        digest.update(relative.encode("utf-8"))
        digest.update(b"\0")
        digest.update((path / relative).read_bytes())
    return digest.hexdigest()


def resolve(name: str | None) -> tuple[TemplateInfo, bool]:
    """The named template, or `default`. The flag says whether it fell back.

    An application records a template name without a foreign key, so a template
    can be removed and a two-year-old application must still open.
    """
    if name:
        try:
            return info(name), False
        except TemplateError:
            log.info("template %r is gone; falling back to %s", name, config.DEFAULT_TEMPLATE)

    ensure_default()
    return info(config.DEFAULT_TEMPLATE), bool(name) and name != config.DEFAULT_TEMPLATE


# ------------------------------------------------------------------ editing --


def read_file(name: str, relative: str) -> str:
    path = _member_path(name, relative)
    if not path.exists():
        raise TemplateError(f"{name}/{relative} does not exist")

    try:
        return path.read_text(encoding="utf-8")
    except UnicodeDecodeError as error:
        raise TemplateError(f"{relative} is not a text file") from error


def write_file(name: str, relative: str, content: str) -> None:
    """Only the builtin template is editable. Imported bundles are immutable."""
    detail = info(name)
    if not detail.builtin:
        raise TemplateError(
            f"{name!r} was imported and cannot be edited. Remove it and import a new version."
        )

    path = _member_path(name, relative)
    if not path.exists():
        raise TemplateError(f"{name}/{relative} does not exist")

    path.write_text(content, encoding="utf-8")


def remove(name: str) -> None:
    detail = info(name)
    if detail.builtin:
        raise TemplateError(f"{name!r} ships with the app and cannot be removed.")

    shutil.rmtree(bundle_path(name))
    log.info("removed template %s", name)


def _member_path(name: str, relative: str) -> Path:
    """Resolve a path inside a bundle, refusing anything that leaves it."""
    base = bundle_path(name).resolve()
    candidate = (base / relative).resolve()

    if candidate != base and base not in candidate.parents:
        raise TemplateError(f"Path escapes the template bundle: {relative!r}")
    if candidate.suffix.lower() not in ALLOWED_SUFFIXES:
        raise TemplateError(f"Not an allowed file type: {relative!r}")

    return candidate


# ------------------------------------------------------------------ import --


def import_zip(name: str, data: bytes) -> TemplateInfo:
    """Install a bundle from a ZIP. The archive is untrusted input.

    Validated in a temp directory and only then moved into place, so a refused
    import leaves nothing behind.
    """
    if not NAME_PATTERN.match(name):
        raise TemplateError(
            "Name must be lowercase letters, digits and hyphens, starting with a letter or digit."
        )
    if name == config.DEFAULT_TEMPLATE:
        raise TemplateError(f"{config.DEFAULT_TEMPLATE!r} is reserved.")

    target = bundle_path(name)
    if target.exists():
        raise TemplateError(f"A template called {name!r} already exists. Remove it first.")

    config.ensure_dirs()
    staging = config.RESUME_TEMPLATES_DIR / f".importing-{name}"
    shutil.rmtree(staging, ignore_errors=True)
    staging.mkdir(parents=True)

    try:
        _extract(data, staging)
        _check_manifest(staging, name)

        digest = bundle_hash(staging)
        _write_sidecar(staging, digest)

        staging.replace(target)
    except Exception:
        shutil.rmtree(staging, ignore_errors=True)
        raise

    log.info("imported template %s", name)
    return info(name)


def _extract(data: bytes, destination: Path) -> None:
    import io

    try:
        archive = zipfile.ZipFile(io.BytesIO(data))
    except zipfile.BadZipFile as error:
        raise TemplateError("That file is not a valid ZIP archive.") from error

    with archive:
        entries = [item for item in archive.infolist() if not item.is_dir()]

        if len(entries) > MAX_FILES:
            raise TemplateError(f"Too many files: {len(entries)}, limit is {MAX_FILES}.")

        total = sum(item.file_size for item in entries)
        if total > MAX_TOTAL_BYTES:
            raise TemplateError(
                f"Bundle is {total // 1024}KB uncompressed, limit is {MAX_TOTAL_BYTES // 1024}KB."
            )

        root = _common_root(entries)

        for item in entries:
            relative = _safe_member(item.filename, root)

            if Path(relative).suffix.lower() not in ALLOWED_SUFFIXES:
                raise TemplateError(f"File type not allowed: {relative}")

            out = destination / relative
            out.parent.mkdir(parents=True, exist_ok=True)
            with archive.open(item) as source, out.open("wb") as sink:
                shutil.copyfileobj(source, sink, length=64 * 1024)


def _common_root(entries: list[zipfile.ZipInfo]) -> str:
    """Strip a single wrapping folder, which is how most ZIPs are made."""
    tops = {entry.filename.split("/", 1)[0] for entry in entries}
    if len(tops) != 1:
        return ""

    only = tops.pop()
    if any(entry.filename == only for entry in entries):
        return ""  # it is a file at the root, not a wrapper folder

    return only


def _safe_member(filename: str, root: str) -> str:
    """Reject zip-slip: absolute paths, parent traversal, drive letters, symlinks."""
    name = filename.replace("\\", "/")

    if root and name.startswith(f"{root}/"):
        name = name[len(root) + 1 :]

    if not name or name.endswith("/"):
        raise TemplateError(f"Refusing archive entry: {filename!r}")
    if name.startswith("/") or ":" in name.split("/")[0]:
        raise TemplateError(f"Refusing absolute path in archive: {filename!r}")
    if any(part in ("..", "") for part in name.split("/")):
        raise TemplateError(f"Refusing path traversal in archive: {filename!r}")
    if name.startswith("."):
        raise TemplateError(f"Refusing hidden entry in archive: {filename!r}")

    return name


def _check_manifest(path: Path, name: str) -> None:
    manifest_path = path / MANIFEST
    if not manifest_path.exists():
        raise TemplateError(f"The bundle has no {MANIFEST} at its root.")

    try:
        manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    except json.JSONDecodeError as error:
        raise TemplateError(f"{MANIFEST} is not valid JSON: {error}") from error

    entry = manifest.get("entry") or "main.tex"
    if not (path / entry).exists():
        raise TemplateError(f"{MANIFEST} names entry {entry!r}, which is not in the bundle.")
    if Path(entry).suffix.lower() != ".tex":
        raise TemplateError(f"Entry must be a .tex file, got {entry!r}.")

    # An imported bundle is never builtin, whatever it claims about itself.
    manifest["name"] = name
    manifest["builtin"] = False
    manifest.setdefault("label", name)
    manifest.setdefault("resume_schema_version", 1)
    manifest_path.write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")


def _read_sidecar(path: Path) -> dict:
    sidecar = path / SIDECAR
    if not sidecar.exists():
        return {}
    try:
        return json.loads(sidecar.read_text(encoding="utf-8"))
    except json.JSONDecodeError:
        return {}


def _write_sidecar(path: Path, digest: str) -> None:
    payload = {
        "sha256": digest,
        "imported_at": datetime.now(UTC).isoformat(),
    }
    (path / SIDECAR).write_text(json.dumps(payload, indent=2) + "\n", encoding="utf-8")
