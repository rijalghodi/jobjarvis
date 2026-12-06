"""Applications: prepare one, review it, record what happened."""

from __future__ import annotations

import logging
from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, Query, Response
from pydantic import BaseModel
from sqlmodel import Session, desc, func, select

from app import apply, config, render, tailor, templates_store
from app import resume as resume_store
from app.db import get_session
from app.llm import LlmError, provider_for
from app.models import Application, ApplicationStatus, Job, Persona, now, persona_label
from app.resume import ResumeDocument
from app.templates_store import TemplateError

router = APIRouter(prefix="/applications", tags=["applications"])

log = logging.getLogger(__name__)


class StatusIn(BaseModel):
    status: ApplicationStatus
    notes: str | None = None


class PrepareIn(BaseModel):
    persona_id: int
    job_id: int
    with_cover_letter: bool = True


class PreparedOut(BaseModel):
    application: Application
    tailored_resume: ResumeDocument
    rationale: dict
    cover_letter: str | None
    template: str
    template_fell_back: bool
    pdf_url: str


class ApplicationRow(BaseModel):
    """An application with enough of its job to be readable.

    The list used to show "Job #42": the id is the one thing about an
    application nobody needs to see.
    """

    application: Application
    job_title: str
    company: str
    job_url: str
    persona_name: str


class ApplicationPage(BaseModel):
    items: list[ApplicationRow]
    total: int
    limit: int
    offset: int


class CapabilityOut(BaseModel):
    easy_apply: bool
    reason: str
    docs: str | None


def load(session: Session, application_id: int) -> Application:
    application = session.get(Application, application_id)
    if application is None:
        raise HTTPException(404, "No such application")
    return application


@router.get("")
def index(
    persona_id: int | None = None,
    limit: int = Query(default=25, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    session: Session = Depends(get_session),
) -> ApplicationPage:
    query = select(Application).order_by(desc(Application.created_at))
    if persona_id:
        query = query.where(Application.persona_id == persona_id)

    total = session.exec(
        select(func.count()).select_from(query.subquery())
    ).one()
    page = list(session.exec(query.offset(offset).limit(limit)).all())

    rows = []
    for application in page:
        job = session.get(Job, application.job_id)
        persona = session.get(Persona, application.persona_id)
        rows.append(
            ApplicationRow(
                application=application,
                job_title=job.title if job else "Job no longer on file",
                company=job.company if job else "",
                job_url=job.url if job else "",
                persona_name=persona_label(persona) if persona else "",
            )
        )

    return ApplicationPage(items=rows, total=total, limit=limit, offset=offset)


@router.post("/prepare")
def prepare(body: PrepareIn, session: Session = Depends(get_session)) -> PreparedOut:
    """Tailor the resume, draft the letter, render the PDF, record all of it.

    Nothing is sent anywhere: this produces something to review.
    """
    persona = session.get(Persona, body.persona_id)
    if persona is None:
        raise HTTPException(404, "No such persona")

    job = session.get(Job, body.job_id)
    if job is None:
        raise HTTPException(404, "No such job")

    version = resume_store.current(session, persona.id or 0)
    if version is None:
        raise HTTPException(
            400,
            f"{persona_label(persona)} has no resume yet. Fill one in on the persona screen first.",
        )

    master = ResumeDocument.model_validate(version.content)

    try:
        provider = provider_for(session)
        tailored, rationale = tailor.tailor(provider, master, job)

        letter = None
        if body.with_cover_letter:
            letter = tailor.cover_letter(
                provider, tailored, job, persona, previous=_previous_letter(session, persona)
            )
    except LlmError as error:
        raise HTTPException(422, str(error)) from error

    info, fell_back = templates_store.resolve(persona.resume_template_name)

    context = render.context_for(
        tailored.model_dump(mode="json"),
        job={
            "title": job.title,
            "company": job.company,
            "location": job.location or "",
            "url": job.url,
        },
        persona={
            "name": persona_label(persona),
            "slug": persona.slug,
            "headline": master.basics.headline,
        },
    )

    try:
        result = render.render(templates_store.bundle_path(info.name), info.entry, context)
    except (render.RenderError, TemplateError) as error:
        detail = getattr(error, "detail", "")
        raise HTTPException(
            422,
            detail={
                "message": str(error),
                "stage": getattr(error, "stage", "compile"),
                "summary": render.first_latex_error(detail),
                "output": detail[-8000:],
            },
        ) from error

    application = Application(
        persona_id=persona.id or 0,
        job_id=job.id or 0,
        resume_version_id=version.id,
        tailored_resume=tailored.model_dump(mode="json"),
        tailor_rationale=rationale,
        resume_template_name=info.name,
        cover_letter=letter,
        status=ApplicationStatus.prepared,
        created_at=now(),
    )
    session.add(application)
    session.commit()
    session.refresh(application)

    application.resume_pdf_path = str(_write_pdf(persona.slug, application, job, result.pdf))
    session.add(application)
    session.commit()
    session.refresh(application)

    return PreparedOut(
        application=application,
        tailored_resume=tailored,
        rationale=rationale,
        cover_letter=letter,
        template=info.name,
        template_fell_back=fell_back,
        pdf_url=f"/api/applications/{application.id}/resume.pdf",
    )


def _write_pdf(slug: str, application: Application, job: Job, pdf: bytes):
    """Keep every PDF forever: it is the only record of what an employer actually saw."""
    directory = config.applications_dir(slug)
    directory.mkdir(parents=True, exist_ok=True)

    stamp = datetime.now().strftime("%Y%m%d-%H%M%S")
    safe = "".join(ch if ch.isalnum() else "-" for ch in job.company.lower()).strip("-")
    path = directory / f"{stamp}-{safe or 'company'}-{application.id}.pdf"
    path.write_bytes(pdf)
    return path


def _previous_letter(session: Session, persona: Persona) -> str | None:
    """The last letter, as a tone reference only. Never pre-filled."""
    previous = session.exec(
        select(Application)
        .where(Application.persona_id == persona.id, Application.cover_letter.is_not(None))
        .order_by(desc(Application.created_at))
    ).first()

    return previous.cover_letter if previous else None


@router.get("/{application_id}")
def show(application_id: int, session: Session = Depends(get_session)) -> Application:
    return load(session, application_id)


@router.get("/{application_id}/resume.pdf")
def resume_pdf(application_id: int, session: Session = Depends(get_session)) -> Response:
    application = load(session, application_id)

    if not application.resume_pdf_path:
        raise HTTPException(404, "No PDF was rendered for this application")

    from pathlib import Path

    path = Path(application.resume_pdf_path)
    if not path.exists():
        raise HTTPException(404, f"The PDF is missing from disk: {path}")

    return Response(
        content=path.read_bytes(),
        media_type="application/pdf",
        headers={"Content-Disposition": f'inline; filename="{path.name}"'},
    )


@router.patch("/{application_id}")
def update(
    application_id: int, body: StatusIn, session: Session = Depends(get_session)
) -> Application:
    application = load(session, application_id)
    application.status = body.status
    if body.notes is not None:
        application.notes = body.notes
    if body.status == ApplicationStatus.submitted and application.submitted_at is None:
        application.submitted_at = now()

    session.add(application)
    session.commit()
    session.refresh(application)
    return application


@router.get("/{application_id}/capability")
def application_capability(
    application_id: int, session: Session = Depends(get_session)
) -> CapabilityOut:
    application = load(session, application_id)
    job = session.get(Job, application.job_id)
    if job is None:
        raise HTTPException(404, "No such job")

    result = apply.capability(job)
    return CapabilityOut(easy_apply=result.easy_apply, reason=result.reason, docs=result.docs)


@router.post("/{application_id}/submit", status_code=501)
def submit(application_id: int, session: Session = Depends(get_session)) -> None:
    """One-click submission. Not available while no board credentials exist."""
    application = load(session, application_id)
    job = session.get(Job, application.job_id)
    result = apply.capability(job) if job else None

    raise HTTPException(501, result.reason if result else "Submitting is not implemented yet")
