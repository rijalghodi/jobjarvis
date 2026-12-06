"""Fill a template bundle with a resume document and compile it to PDF.

Two halves, deliberately separate:

  * Jinja2 turns the entry `.tex` into LaTeX source. Delimiters are chosen so they
    cannot collide with TeX's braces, and every substituted value is escaped.
  * Tectonic turns that source into a PDF, in a temp copy of the bundle so
    `\\input`, `\\usepackage` and `\\includegraphics` resolve the way they do on disk.

See DESIGN.md section 6 for the contract this implements.
"""

from __future__ import annotations

import datetime as dt
import logging
import os
import re
import shutil
import signal
import subprocess
import tempfile
from dataclasses import dataclass
from pathlib import Path

import jinja2

from app import config

log = logging.getLogger(__name__)

TIMEOUT_SECONDS = 180

# Order matters: the backslash has to go first or it doubles the others' escapes.
TEX_REPLACEMENTS = [
    ("\\", r"\textbackslash{}"),
    ("&", r"\&"),
    ("%", r"\%"),
    ("$", r"\$"),
    ("#", r"\#"),
    ("_", r"\_"),
    ("{", r"\{"),
    ("}", r"\}"),
    ("~", r"\textasciitilde{}"),
    ("^", r"\textasciicircum{}"),
]


class RenderError(RuntimeError):
    """A template failed to fill or compile. Carries what the tool actually said."""

    def __init__(self, message: str, detail: str = "", *, stage: str = "compile") -> None:
        super().__init__(message)
        self.detail = detail
        self.stage = stage


class Raw(str):
    """A value that should reach the PDF as TeX, not as escaped text."""


def tex_escape(text: str) -> str:
    for character, replacement in TEX_REPLACEMENTS:
        text = text.replace(character, replacement)
    return text


def _finalize(value: object) -> object:
    """Escape every substituted value unless the template opted out with |raw.

    Without this a company called "R&D Partners" breaks the document, and the
    failure looks like a template bug rather than an escaping one.
    """
    if isinstance(value, Raw):
        return str(value)
    if value is None:
        return ""
    if isinstance(value, str):
        return tex_escape(value)
    return value


def environment(bundle: Path) -> jinja2.Environment:
    return jinja2.Environment(
        loader=jinja2.FileSystemLoader(str(bundle)),
        # LaTeX already owns {{ }} and { }, so Jinja gets its own commands.
        block_start_string=r"\BLOCK{",
        block_end_string="}",
        variable_start_string=r"\VAR{",
        variable_end_string="}",
        comment_start_string=r"\#{",
        comment_end_string="}",
        trim_blocks=True,
        lstrip_blocks=True,
        autoescape=False,
        # A typo must fail in the preview, not render a silent blank line that
        # nobody notices until an employer has the PDF.
        undefined=jinja2.StrictUndefined,
        finalize=_finalize,
        keep_trailing_newline=True,
    )


@dataclass(slots=True)
class Rendered:
    pdf: bytes
    tex: str
    log: str


def fill(bundle: Path, entry: str, context: dict) -> str:
    """Run the entry file through Jinja2 and return LaTeX source."""
    env = environment(bundle)
    env.filters["raw"] = Raw

    try:
        template = env.get_template(entry)
        return template.render(**context)
    except jinja2.TemplateSyntaxError as error:
        raise RenderError(
            f"Template syntax error in {error.filename or entry} line {error.lineno}: {error.message}",
            stage="fill",
        ) from error
    except jinja2.UndefinedError as error:
        raise RenderError(f"Template referenced something undefined: {error.message}", stage="fill") from error
    except jinja2.TemplateError as error:
        raise RenderError(f"Template failed to render: {error}", stage="fill") from error


def compile_pdf(bundle: Path, entry: str, source: str) -> Rendered:
    """Compile filled LaTeX in a throwaway copy of the bundle.

    The copy matters: Tectonic resolves relative paths against the working
    directory, and the real bundle must not collect build artefacts.
    """
    if shutil.which("tectonic") is None:
        raise RenderError(
            "tectonic is not installed",
            "Install it with `brew install tectonic`, or run the app in Docker where it is already present.",
            stage="setup",
        )

    config.TECTONIC_CACHE.mkdir(parents=True, exist_ok=True)

    with tempfile.TemporaryDirectory(prefix="jobjarvis-render-") as workspace:
        work = Path(workspace) / "bundle"
        shutil.copytree(bundle, work, symlinks=False, ignore=shutil.ignore_patterns("*.pdf"))

        tex_path = work / entry
        tex_path.parent.mkdir(parents=True, exist_ok=True)
        tex_path.write_text(source, encoding="utf-8")

        environ = {
            **os.environ,
            # Keep the 42MB package cache under DATA_DIR so a mounted volume
            # survives restarts; the image warms it at build time as well.
            "XDG_CACHE_HOME": str(config.TECTONIC_CACHE),
            "HOME": str(config.TECTONIC_CACHE),
        }

        try:
            result = subprocess.run(
                ["tectonic", "--chatter", "minimal", entry],
                cwd=work,
                env=environ,
                capture_output=True,
                text=True,
                timeout=TIMEOUT_SECONDS,
                check=False,
            )
        except subprocess.TimeoutExpired as error:
            raise RenderError(
                f"Rendering timed out after {TIMEOUT_SECONDS}s",
                "A cold Tectonic cache can take minutes on its first run.",
                stage="compile",
            ) from error

        output = (result.stdout or "") + (result.stderr or "")

        if result.returncode != 0:
            raise RenderError(_failure_message(result.returncode), output.strip(), stage="compile")

        pdf_path = tex_path.with_suffix(".pdf")
        if not pdf_path.exists():
            raise RenderError("Tectonic reported success but produced no PDF", output.strip())

        return Rendered(pdf=pdf_path.read_bytes(), tex=source, log=output.strip())


def _failure_message(returncode: int) -> str:
    """Distinguish a compile error from a crash.

    Tectonic segfaults on a malformed PNG and emits only `libpng error`, nothing
    that looks like a LaTeX error — so "it just doesn't work" has to be ruled out
    explicitly or it is impossible to debug from the UI.
    """
    if returncode < 0:
        name = signal.Signals(-returncode).name
        return f"Tectonic crashed ({name}). A malformed font or image usually causes this."
    if returncode == 139:
        return "Tectonic crashed (SIGSEGV). A malformed font or image usually causes this."

    return f"LaTeX failed to compile (exit {returncode})"


def render(bundle: Path, entry: str, context: dict) -> Rendered:
    return compile_pdf(bundle, entry, fill(bundle, entry, context))


def context_for(resume: dict, *, job: dict | None = None, persona: dict | None = None) -> dict:
    """The four names a template may use, and nothing else."""
    return {
        "resume": resume,
        "job": job or {},
        "persona": persona or {},
        "today": dt.date.today().isoformat(),
    }


def first_latex_error(output: str) -> str | None:
    """The first line LaTeX itself complained about, for a one-line UI summary."""
    for line in output.splitlines():
        if line.startswith("!") or re.match(r"^\S+\.tex:\d+:", line):
            return line.strip()
    return None
