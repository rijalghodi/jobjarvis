"""Jobs: the scored, filtered list and a single posting."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlmodel import Session, func, select

from app import apply, scoring
from app.db import get_session
from app.models import Job, JobStatus, Persona, Source, persona_label

router = APIRouter(prefix="/jobs", tags=["jobs"])


class ScoredJob(BaseModel):
    job: Job
    score: int
    reason: str
    persona_id: int | None = None
    persona_name: str | None = None


class Facets(BaseModel):
    """What the data actually contains, so the filter UI offers real options.

    Boards leave `job_type` and salary unset far more often than you would expect,
    so the counts are shown next to each filter: a filter that would hide almost
    everything should say so before you apply it.
    """

    job_types: list[tuple[str, int]]
    sources: list[tuple[str, int]]
    total: int
    with_salary: int
    remote: int
    salary_range: tuple[int, int] | None


class JobPage(BaseModel):
    """One page of results, plus the size of the whole set.

    The total has to come back with the page: scoring happens in Python after
    SQL has narrowed the rows, so the browser cannot work out how many results
    exist from the page alone.
    """

    items: list[ScoredJob]
    total: int
    limit: int
    offset: int
    # Hidden by the persona's exclusions, so the UI can account for the gap
    # instead of leaving you to wonder where a job went.
    excluded: int


class JobDetail(BaseModel):
    job: Job
    score: int
    reason: str
    easy_apply: bool
    apply_reason: str
    apply_docs: str | None
    # Set when the persona's exclusions rule this job out. The list hides those,
    # but a link straight to one should say why it is not among them.
    excluded_reason: str | None = None


@router.get("")
def index(
    persona_id: int | None = None,
    status: JobStatus = JobStatus.active,
    min_score: int = 0,
    q: str | None = None,
    job_type: list[str] | None = Query(default=None),
    source: list[Source] | None = Query(default=None),
    salary_min: int | None = None,
    remote_only: bool = False,
    limit: int = Query(default=25, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    session: Session = Depends(get_session),
) -> JobPage:
    """Jobs, scored against a persona when one is given, best first."""
    query = select(Job).where(Job.status == status)

    if q:
        pattern = f"%{q.strip()}%"
        query = query.where(
            func.lower(Job.title).like(pattern.lower())
            | func.lower(Job.company).like(pattern.lower())
        )
    if source:
        query = query.where(Job.source.in_(source))
    if remote_only:
        query = query.where(Job.remote.is_(True))
    if salary_min is not None:
        # A job with no stated salary is not evidence either way, but someone who
        # sets a floor is asking to see only jobs that clear it.
        query = query.where(
            func.coalesce(Job.salary_max, Job.salary_min, 0) >= salary_min
        )

    jobs = list(session.exec(query).all())

    if job_type:
        wanted = {value.casefold() for value in job_type}
        jobs = [job for job in jobs if (job.job_type or "").casefold() in wanted]

    persona = session.get(Persona, persona_id) if persona_id else None

    excluded = 0

    if persona is not None:
        scored = []
        for job in jobs:
            if scoring.blocked(job, persona):
                excluded += 1
                continue
            result = scoring.score(job, persona)
            if result.total >= min_score:
                scored.append(
                    ScoredJob(
                        job=job,
                        score=result.total,
                        reason=result.reason(),
                        persona_id=persona.id,
                        persona_name=persona_label(persona),
                    )
                )
        scored.sort(key=lambda entry: entry.score, reverse=True)
    else:
        all_personas = list(session.exec(select(Persona)).all())
        if not all_personas:
            scored = [ScoredJob(job=job, score=0, reason="no persona yet") for job in jobs]
        else:
            scored = []
            for job in jobs:
                best: tuple[int, str, Persona] | None = None
                for candidate in all_personas:
                    if scoring.blocked(job, candidate):
                        continue
                    result = scoring.score(job, candidate)
                    if best is None or result.total > best[0]:
                        best = (result.total, result.reason(), candidate)
                if best is None:
                    excluded += 1
                    continue
                if best[0] >= min_score:
                    scored.append(
                        ScoredJob(
                            job=job,
                            score=best[0],
                            reason=best[1],
                            persona_id=best[2].id,
                            persona_name=best[2].name,
                        )
                    )
            scored.sort(key=lambda entry: entry.score, reverse=True)

    return JobPage(
        items=scored[offset : offset + limit],
        total=len(scored),
        limit=limit,
        offset=offset,
        excluded=excluded,
    )


@router.get("/facets")
def facets(
    status: JobStatus = JobStatus.active, session: Session = Depends(get_session)
) -> Facets:
    jobs = list(session.exec(select(Job).where(Job.status == status)).all())

    types: dict[str, int] = {}
    sources: dict[str, int] = {}
    salaries: list[int] = []

    for job in jobs:
        if job.job_type:
            types[job.job_type] = types.get(job.job_type, 0) + 1
        sources[job.source.value] = sources.get(job.source.value, 0) + 1
        value = job.salary_max or job.salary_min
        if value:
            salaries.append(value)

    return Facets(
        job_types=sorted(types.items(), key=lambda item: -item[1]),
        sources=sorted(sources.items(), key=lambda item: -item[1]),
        total=len(jobs),
        with_salary=len(salaries),
        remote=sum(1 for job in jobs if job.remote),
        salary_range=(min(salaries), max(salaries)) if salaries else None,
    )


@router.get("/{job_id}")
def show(
    job_id: int, persona_id: int | None = None, session: Session = Depends(get_session)
) -> JobDetail:
    job = session.get(Job, job_id)
    if job is None:
        raise HTTPException(404, "No such job")

    persona = session.get(Persona, persona_id) if persona_id else None
    result = scoring.score(job, persona) if persona else None
    capability = apply.capability(job)

    return JobDetail(
        job=job,
        score=result.total if result else 0,
        reason=result.reason() if result else "no persona selected",
        easy_apply=capability.easy_apply,
        apply_reason=capability.reason,
        apply_docs=capability.docs,
        excluded_reason=scoring.blocked(job, persona) if persona else None,
    )
