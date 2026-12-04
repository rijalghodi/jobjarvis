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
    """Poll every configured board and record what happened."""
    run = ScrapeRun()

    with Session(engine) as session:
        session.add(run)
        session.commit()
        session.refresh(run)

        try:
            with httpx.Client(timeout=TIMEOUT, follow_redirects=True) as client:
                for source, token in boards.load():
                    run.boards += 1
                    try:
                        fetched = FETCHERS[source](client, token)
                    except httpx.HTTPError as error:
                        run.error = f"{source.value}/{token}: {error}"
                        continue

                    run.jobs_found += len(fetched)
                    for job in fetched:
                        if upsert(session, job):
                            run.jobs_new += 1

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
        existing.last_seen = now()
        existing.status = JobStatus.active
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
