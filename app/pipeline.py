"""scrape -> upsert -> expire. One command, run by the scheduler or by hand."""

from __future__ import annotations

from datetime import timedelta

import httpx
from sqlmodel import Session, select

from app import boards, settings_store
from app.db import engine
from app.models import Job, JobStatus, ScrapeRun, now
from app.sources import FETCHERS
from app.sources.base import FetchedJob

TIMEOUT = httpx.Timeout(30.0)


def scrape() -> ScrapeRun:
    """Poll every active board and record what happened, per board and overall."""
    run = ScrapeRun()

    with Session(engine) as session:
        session.add(run)
        session.commit()
        session.refresh(run)

        try:
            with httpx.Client(timeout=TIMEOUT, follow_redirects=True) as client:
                for board in boards.active(session):
                    run.boards += 1
                    try:
                        fetched = FETCHERS[board.source](client, board.token)
                    except httpx.HTTPError as error:
                        message = f"{board.source.value}/{board.token}: {error}"
                        run.error = message
                        # Remembered on the board too, so a permanently dead token
                        # is visible in the UI instead of failing silently daily.
                        boards.record_result(session, board, error=str(error))
                        continue

                    run.jobs_found += len(fetched)
                    new = 0
                    for job in fetched:
                        if upsert(session, job):
                            new += 1

                    run.jobs_new += new
                    boards.record_result(session, board, count=len(fetched))

            expire_old(session)
        finally:
            run.finished_at = now()
            session.add(run)
            session.commit()
            session.refresh(run)

    return run


def upsert(session: Session, fetched: FetchedJob) -> bool:
    """Insert the job, or refresh last_seen if we already have it. True when new."""
    existing = session.exec(
        select(Job).where(Job.source == fetched.source, Job.external_id == fetched.external_id)
    ).first()

    if existing is not None:
        # A board can retitle a job, add a salary, or flip it to remote. Refreshing
        # the mutable fields also means an improvement to a parser reaches existing
        # rows on the next scrape instead of only new ones.
        existing.last_seen = now()
        existing.status = JobStatus.active
        existing.title = fetched.title
        existing.company = fetched.company
        existing.location = fetched.location
        existing.description = fetched.description
        existing.job_type = fetched.job_type
        existing.salary_min = fetched.salary_min
        existing.salary_max = fetched.salary_max
        existing.currency = fetched.currency
        existing.remote = fetched.remote
        existing.fingerprint = fetched.fingerprint
        session.add(existing)
        session.commit()
        return False

    session.add(
        Job(
            source=fetched.source,
            external_id=fetched.external_id,
            fingerprint=fetched.fingerprint,
            title=fetched.title,
            company=fetched.company,
            location=fetched.location,
            url=fetched.url,
            description=fetched.description,
            job_type=fetched.job_type,
            salary_min=fetched.salary_min,
            salary_max=fetched.salary_max,
            currency=fetched.currency,
            remote=fetched.remote,
            posted_at=fetched.posted_at,
        )
    )
    session.commit()
    return True


def expire_old(session: Session) -> int:
    """Mark stale jobs expired. Nothing is ever deleted."""
    days = int(settings_store.get(session, settings_store.RETENTION_DAYS) or 60)
    cutoff = now() - timedelta(days=days)

    stale = session.exec(
        select(Job).where(Job.status == JobStatus.active, Job.last_seen < cutoff)
    ).all()

    for job in stale:
        job.status = JobStatus.expired
        session.add(job)

    session.commit()
    return len(stale)
