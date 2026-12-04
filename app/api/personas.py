"""Personas: preferences, master CV, answer bank, auto-mode settings."""

from __future__ import annotations

import re

import yaml
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlmodel import Session, select

from app import config
from app.db import get_session
from app.models import Answer, Persona

router = APIRouter(prefix="/personas", tags=["personas"])


class PersonaIn(BaseModel):
    name: str
    role_keywords: list[str] = []
    seniority: list[str] = []
    job_types: list[str] = []
    locations: list[str] = []
    salary_floor: int | None = None
    currency: str = "USD"
    timezone_name: str | None = None
    remote_only: bool = False
    auto_apply: bool = False
    auto_min_score: int = 80
    auto_daily_cap: int = 10
    auto_allow_cover_letter: bool = False


class AnswerIn(BaseModel):
    question: str
    answer: str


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


@router.get("/{persona_id}")
def show(persona_id: int, session: Session = Depends(get_session)) -> Persona:
    return load(session, persona_id)


@router.put("/{persona_id}")
def update(
    persona_id: int, body: PersonaIn, session: Session = Depends(get_session)
) -> Persona:
    persona = load(session, persona_id)
    for field, value in body.model_dump().items():
        setattr(persona, field, value)

    session.add(persona)
    session.commit()
    session.refresh(persona)
    return persona


@router.get("/{persona_id}/cv")
def show_cv(persona_id: int, session: Session = Depends(get_session)) -> dict:
    """The master CV. A file on disk, edited through the form."""
    persona = load(session, persona_id)
    path = config.cv_path(persona.slug)
    if not path.exists():
        return {}

    return yaml.safe_load(path.read_text()) or {}


@router.put("/{persona_id}/cv")
def update_cv(
    persona_id: int, body: dict, session: Session = Depends(get_session)
) -> dict:
    persona = load(session, persona_id)
    path = config.cv_path(persona.slug)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(yaml.safe_dump(body, sort_keys=False, allow_unicode=True))

    return body


@router.get("/{persona_id}/answers")
def answers(persona_id: int, session: Session = Depends(get_session)) -> list[Answer]:
    return list(
        session.exec(select(Answer).where(Answer.persona_id == persona_id)).all()
    )


@router.post("/{persona_id}/answers", status_code=201)
def store_answer(
    persona_id: int, body: AnswerIn, session: Session = Depends(get_session)
) -> Answer:
    """Answer once, reuse forever. Re-posting the same question overwrites it."""
    load(session, persona_id)

    existing = session.exec(
        select(Answer).where(
            Answer.persona_id == persona_id, Answer.question == body.question
        )
    ).first()

    answer = existing or Answer(persona_id=persona_id, question=body.question, answer="")
    answer.answer = body.answer
    session.add(answer)
    session.commit()
    session.refresh(answer)
    return answer
