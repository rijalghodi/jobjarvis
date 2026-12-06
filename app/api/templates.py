"""Resume templates: list, edit the default, import a ZIP, preview a render."""

from __future__ import annotations

from fastapi import APIRouter, Depends, File, Form, HTTPException, Response, UploadFile
from pydantic import BaseModel
from sqlmodel import Session

from app import render, templates_store
from app import resume as resume_store
from app.db import get_session
from app.models import Persona, persona_label
from app.templates_store import TemplateError

router = APIRouter(prefix="/templates", tags=["templates"])

MAX_UPLOAD_BYTES = 5 * 1024 * 1024


class TemplateOut(BaseModel):
    name: str
    label: str
    description: str
    entry: str
    resume_schema_version: int
    builtin: bool
    editable: bool
    removable: bool
    files: list[str]
    bundle_sha256: str
    imported_at: str | None
    modified_on_disk: bool


class FileOut(BaseModel):
    name: str
    path: str
    content: str
    editable: bool


class FileIn(BaseModel):
    content: str


def present(info: templates_store.TemplateInfo) -> TemplateOut:
    return TemplateOut(
        name=info.name,
        label=info.label,
        description=info.description,
        entry=info.entry,
        resume_schema_version=info.resume_schema_version,
        builtin=info.builtin,
        # Imported bundles are immutable: removable, never editable.
        editable=info.builtin,
        removable=not info.builtin,
        files=info.files,
        bundle_sha256=info.bundle_sha256,
        imported_at=info.imported_at,
        modified_on_disk=info.modified_on_disk,
    )


def guard(call):
    """TemplateError messages are written to be shown to the user verbatim."""
    try:
        return call()
    except TemplateError as error:
        raise HTTPException(400, str(error)) from error


@router.get("")
def index() -> list[TemplateOut]:
    templates_store.ensure_default()
    return [present(info) for info in templates_store.catalogue()]


@router.get("/{name}")
def show(name: str) -> TemplateOut:
    return present(guard(lambda: templates_store.info(name)))


@router.get("/{name}/files/{path:path}")
def show_file(name: str, path: str) -> FileOut:
    info = guard(lambda: templates_store.info(name))
    content = guard(lambda: templates_store.read_file(name, path))

    return FileOut(name=name, path=path, content=content, editable=info.builtin)


@router.put("/{name}/files/{path:path}")
def update_file(name: str, path: str, body: FileIn) -> FileOut:
    guard(lambda: templates_store.write_file(name, path, body.content))
    info = guard(lambda: templates_store.info(name))

    return FileOut(name=name, path=path, content=body.content, editable=info.builtin)


@router.post("/import", status_code=201)
async def import_template(
    name: str = Form(...), file: UploadFile = File(...)
) -> TemplateOut:
    """Install a bundle from a ZIP. The archive is untrusted input.

    A template is executable code: LaTeX cannot run shell commands here, but it
    can read text files this process can reach and embed them in the PDF. Import
    templates you wrote or have read.
    """
    data = await file.read()
    if len(data) > MAX_UPLOAD_BYTES:
        raise HTTPException(413, f"ZIP is larger than {MAX_UPLOAD_BYTES // 1024}KB")

    return present(guard(lambda: templates_store.import_zip(name.strip().lower(), data)))


@router.delete("/{name}", status_code=204)
def remove(name: str) -> None:
    guard(lambda: templates_store.remove(name))


@router.post("/{name}/preview")
def preview(
    name: str, persona_id: int | None = None, session: Session = Depends(get_session)
) -> Response:
    """Render the template to a PDF, so a broken edit is caught here.

    Uses the persona's own resume when there is one, and a worked example otherwise,
    so the preview works before you have entered anything.
    """
    info = guard(lambda: templates_store.info(name))

    document = resume_store.sample()
    persona_context: dict = {"name": "Sample Persona", "slug": "sample", "headline": ""}

    if persona_id is not None:
        persona = session.get(Persona, persona_id)
        if persona is None:
            raise HTTPException(404, "No such persona")

        stored = resume_store.current(session, persona_id)
        if stored is not None:
            document = resume_store.document(session, persona_id)
        persona_context = {
            "name": persona_label(persona),
            "slug": persona.slug,
            "headline": "",
        }

    context = render.context_for(
        document.model_dump(mode="json"),
        job={
            "title": "Senior Engineer",
            "company": "Example Co.",
            "location": "Remote",
            "url": "https://example.com/jobs/1",
        },
        persona=persona_context,
    )

    try:
        result = render.render(templates_store.bundle_path(name), info.entry, context)
    except render.RenderError as error:
        # The detail is raw tool output on purpose: Tectonic can die by signal
        # with nothing that looks like a LaTeX error, and hiding that makes the
        # failure impossible to diagnose from the browser.
        raise HTTPException(
            422,
            detail={
                "message": str(error),
                "stage": error.stage,
                "summary": render.first_latex_error(error.detail),
                "output": error.detail[-8000:],
            },
        ) from error

    return Response(
        content=result.pdf,
        media_type="application/pdf",
        headers={"Content-Disposition": f'inline; filename="{name}-preview.pdf"'},
    )
