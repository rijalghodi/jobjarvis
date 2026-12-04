"""Applications: permanent record of what was sent to whom."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlmodel import Session, select

from app.db import get_session
from app.models import Application, ApplicationStatus

router = APIRouter(prefix="/applications", tags=["applications"])


class StatusIn(BaseModel):
    status: ApplicationStatus
    notes: str | None = None


@router.get("")
def index(
    persona_id: int | None = None, session: Session = Depends(get_session)
) -> list[Application]:
    query = select(Application).order_by(Application.created_at.desc())
    if persona_id:
        query = query.where(Application.persona_id == persona_id)

    return list(session.exec(query).all())


@router.get("/{application_id}")
def show(application_id: int, session: Session = Depends(get_session)) -> Application:
    application = session.get(Application, application_id)
    if application is None:
        raise HTTPException(404, "No such application")
    return application


@router.patch("/{application_id}")
def update(
    application_id: int, body: StatusIn, session: Session = Depends(get_session)
) -> Application:
    application = show(application_id, session)
    application.status = body.status
    if body.notes is not None:
        application.notes = body.notes

    session.add(application)
    session.commit()
    session.refresh(application)
    return application


@router.post("/prepare", status_code=501)
def prepare() -> None:
    """Tailor the CV, draft the cover letter, fill the answers.

    Not built yet: this is the next milestone after the scaffolding.
    """
    raise HTTPException(501, "Preparing applications is not implemented yet")


@router.post("/{application_id}/submit", status_code=501)
def submit(application_id: int) -> None:
    """POST the application to the source's ATS API.

    Not built yet: this is the milestone after preparing.
    """
    raise HTTPException(501, "Submitting applications is not implemented yet")
