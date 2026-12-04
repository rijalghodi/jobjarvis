"""Jobs: the scored, filtered list and a single posting."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlmodel import Session, select

from app import scoring
from app.db import get_session
from app.models import Job, JobStatus, Persona

router = APIRouter(prefix="/jobs", tags=["jobs"])


class ScoredJob(BaseModel):
    job: Job
    score: int
    reason: str


@router.get("")
def index(
    persona_id: int | None = None,
    status: JobStatus = JobStatus.active,
    min_score: int = 0,
    limit: int = 100,
    session: Session = Depends(get_session),
) -> list[ScoredJob]:
    """Jobs, scored against a persona when one is given, best first."""
    jobs = list(session.exec(select(Job).where(Job.status == status)).all())

    persona = session.get(Persona, persona_id) if persona_id else None
    if persona is None:
        return [ScoredJob(job=job, score=0, reason="no persona selected") for job in jobs[:limit]]

    scored = []
    for job in jobs:
        result = scoring.score(job, persona)
        if result.total >= min_score:
            scored.append(ScoredJob(job=job, score=result.total, reason=result.reason()))

    scored.sort(key=lambda entry: entry.score, reverse=True)
    return scored[:limit]


@router.get("/{job_id}")
def show(job_id: int, session: Session = Depends(get_session)) -> Job:
    job = session.get(Job, job_id)
    if job is None:
        raise HTTPException(404, "No such job")
    return job
