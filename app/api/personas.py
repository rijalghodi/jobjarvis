"""Personas: preferences, master resume, answer bank, auto-mode settings."""

from __future__ import annotations

import re

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from pydantic import BaseModel
from sqlmodel import Session, select

from app import config, resume_extract
from app import resume as resume_store
from app.db import get_session
from app.models import Answer, Application, Persona, ResumeVersion, persona_label
from app.resume import ResumeDocument
from app.resume_extract import ExtractedResume

router = APIRouter(prefix="/personas", tags=["personas"])


class PersonaIn(BaseModel):
    role_keywords: list[str] = []
    seniority: list[str] = []
    job_types: list[str] = []
    currency: str = "USD"
    timezone_name: str | None = None
    remote_enabled: bool = False
    onsite_enabled: bool = False
    location_remote: list[str] = []
    location_onsite: list[str] = []
    salary_floor_yearly: int | None = None
    salary_floor_hourly: int | None = None
    include_keywords: list[str] = []
    exclude_keywords: list[str] = []
    exclude_companies: list[str] = []
    work_countries: list[str] = []
    needs_sponsorship: bool = False
    notice_period: str = ""
    open_to_relocation: bool = False
    willing_to_travel: bool = False
    languages: list[str] = []
    phone: str = ""
    linkedin_url: str = ""
    current_country: str = ""
    current_city: str = ""
    current_title: str = ""
    current_salary_yearly: int | None = None
    current_salary_hourly: int | None = None
    auto_apply: bool = False
    auto_min_score: int = 80
    auto_daily_cap: int = 10
    auto_allow_cover_letter: bool = False


class AnswerIn(BaseModel):
    question: str
    answer: str


class ResumeIn(BaseModel):
    """A new version of the master resume. Saving inserts; it never overwrites."""

    document: ResumeDocument
    note: str = ""


class ResumeOut(BaseModel):
    document: ResumeDocument
    version_id: int | None
    created_at: str | None
    note: str


class VersionOut(BaseModel):
    id: int
    schema_version: int
    note: str
    created_at: str


def slugify(value: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", value.casefold()).strip("-") or "persona"


def unique_slug(session: Session, base: str) -> str:
    """A free slug starting from `base`.

    Two personas may hunt the same role, so the keywords they derive from are not
    unique. The slug has to be: it names a directory under data/personas.
    """
    slug = base
    suffix = 2
    while session.exec(select(Persona).where(Persona.slug == slug)).first() is not None:
        slug = f"{base}-{suffix}"
        suffix += 1
    return slug


def load(session: Session, persona_id: int) -> Persona:
    persona = session.get(Persona, persona_id)
    if persona is None:
        raise HTTPException(404, "No such persona")
    return persona


@router.get("")
def index(session: Session = Depends(get_session)) -> list[Persona]:
    return list(session.exec(select(Persona)).all())


@router.post("", status_code=201)
def store(body: PersonaIn, session: Session = Depends(get_session)) -> Persona:
    base = slugify(" ".join(body.role_keywords))
    persona = Persona(slug=unique_slug(session, base), **body.model_dump())
    session.add(persona)
    session.commit()
    session.refresh(persona)

    config.applications_dir(persona.slug).mkdir(parents=True, exist_ok=True)
    return persona


@router.post("/extract-resume")
async def extract_resume(
    file: UploadFile = File(...),
    session: Session = Depends(get_session),
) -> ExtractedResume:
    """Extract a structured master resume and persona hints from an uploaded PDF."""
    raw = await file.read()
    try:
        return resume_extract.extract_resume(raw, session)
    except ValueError as error:
        raise HTTPException(422, str(error)) from error


@router.get("/{persona_id}")
def show(persona_id: int, session: Session = Depends(get_session)) -> Persona:
    return load(session, persona_id)


@router.put("/{persona_id}")
def update(persona_id: int, body: PersonaIn, session: Session = Depends(get_session)) -> Persona:
    persona = load(session, persona_id)
    for field, value in body.model_dump().items():
        setattr(persona, field, value)

    session.add(persona)
    session.commit()
    session.refresh(persona)
    return persona


@router.delete("/{persona_id}", status_code=204)
def destroy(persona_id: int, session: Session = Depends(get_session)) -> None:
    """Remove a persona and everything scoped to it.

    Refused once it has applications: those are permanent by design, and a
    deleted persona would orphan the record of what an employer received.
    """
    persona = load(session, persona_id)

    applications = session.exec(
        select(Application).where(Application.persona_id == persona_id)
    ).all()
    if applications:
        raise HTTPException(
            409,
            f"{persona_label(persona)} has {len(applications)} application(s). "
            "Applications are permanent, so the persona behind them cannot be removed.",
        )

    for answer in session.exec(select(Answer).where(Answer.persona_id == persona_id)).all():
        session.delete(answer)
    for version in session.exec(
        select(ResumeVersion).where(ResumeVersion.persona_id == persona_id)
    ).all():
        session.delete(version)

    session.delete(persona)
    session.commit()


# --------------------------------------------------------- the master resume --


@router.get("/{persona_id}/resume")
def show_resume(persona_id: int, session: Session = Depends(get_session)) -> ResumeOut:
    """The current resume: the newest version, or an empty document."""
    load(session, persona_id)
    version = resume_store.current(session, persona_id)

    if version is None:
        return ResumeOut(document=ResumeDocument(), version_id=None, created_at=None, note="")

    return ResumeOut(
        document=ResumeDocument.model_validate(version.content),
        version_id=version.id,
        created_at=version.created_at.isoformat(),
        note=version.note,
    )


@router.put("/{persona_id}/resume", status_code=201)
def update_resume(
    persona_id: int, body: ResumeIn, session: Session = Depends(get_session)
) -> ResumeOut:
    """Insert a new version. History accrues without anyone remembering to snapshot."""
    load(session, persona_id)
    version = resume_store.save(session, persona_id, body.document, note=body.note)

    return ResumeOut(
        document=ResumeDocument.model_validate(version.content),
        version_id=version.id,
        created_at=version.created_at.isoformat(),
        note=version.note,
    )


@router.get("/{persona_id}/resume/versions")
def resume_versions(persona_id: int, session: Session = Depends(get_session)) -> list[VersionOut]:
    load(session, persona_id)

    return [
        VersionOut(
            id=version.id or 0,
            schema_version=version.schema_version,
            note=version.note,
            created_at=version.created_at.isoformat(),
        )
        for version in resume_store.history(session, persona_id)
    ]


@router.get("/{persona_id}/resume/versions/{version_id}")
def resume_version(
    persona_id: int, version_id: int, session: Session = Depends(get_session)
) -> ResumeOut:
    """An older version, for comparison. Versions are never edited, only read."""
    load(session, persona_id)
    version = session.get(ResumeVersion, version_id)

    if version is None or version.persona_id != persona_id:
        raise HTTPException(404, "No such resume version")

    return ResumeOut(
        document=ResumeDocument.model_validate(version.content),
        version_id=version.id,
        created_at=version.created_at.isoformat(),
        note=version.note,
    )


# -------------------------------------------------------------- answer bank --


@router.get("/{persona_id}/answers")
def answers(persona_id: int, session: Session = Depends(get_session)) -> list[Answer]:
    return list(session.exec(select(Answer).where(Answer.persona_id == persona_id)).all())


@router.post("/{persona_id}/answers", status_code=201)
def store_answer(
    persona_id: int, body: AnswerIn, session: Session = Depends(get_session)
) -> Answer:
    """Answer once, reuse forever. Re-posting the same question overwrites it."""
    load(session, persona_id)

    existing = session.exec(
        select(Answer).where(Answer.persona_id == persona_id, Answer.question == body.question)
    ).first()

    answer = existing or Answer(persona_id=persona_id, question=body.question, answer="")
    answer.answer = body.answer
    session.add(answer)
    session.commit()
    session.refresh(answer)
    return answer
