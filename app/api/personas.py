"""Personas: preferences, master CV, answer bank, auto-mode settings."""

from __future__ import annotations

import re

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from pydantic import BaseModel
from sqlmodel import Session, select

from app import config, cv_extract
from app import cv as cv_store
from app.cv import CvDocument
from app.cv_extract import ExtractedCv
from app.db import get_session
from app.models import Answer, Application, CvVersion, Persona

router = APIRouter(prefix="/personas", tags=["personas"])


class PersonaIn(BaseModel):
    name: str
    role_keywords: list[str] = []
    seniority: list[str] = []
    job_types: list[str] = []
    locations: list[str] = []
    currency: str = "USD"
    timezone_name: str | None = None
    remote_only: bool = False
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
    cv_template_name: str = config.DEFAULT_TEMPLATE
    auto_apply: bool = False
    auto_min_score: int = 80
    auto_daily_cap: int = 10
    auto_allow_cover_letter: bool = False


class AnswerIn(BaseModel):
    question: str
    answer: str


class CvIn(BaseModel):
    """A new version of the master CV. Saving inserts; it never overwrites."""

    document: CvDocument
    note: str = ""


class CvOut(BaseModel):
    document: CvDocument
    version_id: int | None
    created_at: str | None
    note: str


class VersionOut(BaseModel):
    id: int
    schema_version: int
    note: str
    created_at: str


def slugify(name: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", name.casefold()).strip("-") or "persona"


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
    persona = Persona(slug=slugify(body.name), **body.model_dump())
    session.add(persona)
    session.commit()
    session.refresh(persona)

    config.applications_dir(persona.slug).mkdir(parents=True, exist_ok=True)
    return persona


@router.post("/extract-cv")
async def extract_cv(
    file: UploadFile = File(...),
    session: Session = Depends(get_session),
) -> ExtractedCv:
    """Extract a structured master CV and persona hints from an uploaded PDF."""
    raw = await file.read()
    try:
        return cv_extract.extract_cv(raw, session)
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
            f"{persona.name} has {len(applications)} application(s). "
            "Applications are permanent, so the persona behind them cannot be removed.",
        )

    for answer in session.exec(select(Answer).where(Answer.persona_id == persona_id)).all():
        session.delete(answer)
    for version in session.exec(select(CvVersion).where(CvVersion.persona_id == persona_id)).all():
        session.delete(version)

    session.delete(persona)
    session.commit()


# ------------------------------------------------------------- the master CV --


@router.get("/{persona_id}/cv")
def show_cv(persona_id: int, session: Session = Depends(get_session)) -> CvOut:
    """The current CV: the newest version, or an empty document."""
    load(session, persona_id)
    version = cv_store.current(session, persona_id)

    if version is None:
        return CvOut(document=CvDocument(), version_id=None, created_at=None, note="")

    return CvOut(
        document=CvDocument.model_validate(version.content),
        version_id=version.id,
        created_at=version.created_at.isoformat(),
        note=version.note,
    )


@router.put("/{persona_id}/cv", status_code=201)
def update_cv(persona_id: int, body: CvIn, session: Session = Depends(get_session)) -> CvOut:
    """Insert a new version. History accrues without anyone remembering to snapshot."""
    load(session, persona_id)
    version = cv_store.save(session, persona_id, body.document, note=body.note)

    return CvOut(
        document=CvDocument.model_validate(version.content),
        version_id=version.id,
        created_at=version.created_at.isoformat(),
        note=version.note,
    )


@router.get("/{persona_id}/cv/versions")
def cv_versions(persona_id: int, session: Session = Depends(get_session)) -> list[VersionOut]:
    load(session, persona_id)

    return [
        VersionOut(
            id=version.id or 0,
            schema_version=version.schema_version,
            note=version.note,
            created_at=version.created_at.isoformat(),
        )
        for version in cv_store.history(session, persona_id)
    ]


@router.get("/{persona_id}/cv/versions/{version_id}")
def cv_version(
    persona_id: int, version_id: int, session: Session = Depends(get_session)
) -> CvOut:
    """An older version, for comparison. Versions are never edited, only read."""
    load(session, persona_id)
    version = session.get(CvVersion, version_id)

    if version is None or version.persona_id != persona_id:
        raise HTTPException(404, "No such CV version")

    return CvOut(
        document=CvDocument.model_validate(version.content),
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
