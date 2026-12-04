"""The daily scrape. In-process, no broker."""

from __future__ import annotations

import logging

from apscheduler.schedulers.background import BackgroundScheduler
from apscheduler.triggers.cron import CronTrigger
from sqlmodel import Session

from app import pipeline, settings_store
from app.db import engine

log = logging.getLogger(__name__)
scheduler = BackgroundScheduler()
JOB_ID = "daily-scrape"


def start() -> None:
    scheduler.start()
    reschedule()


def stop() -> None:
    if scheduler.running:
        scheduler.shutdown(wait=False)


def reschedule() -> None:
    """Apply the hour and minute from settings. Called again when they change."""
    with Session(engine) as session:
        hour = int(settings_store.get(session, settings_store.SCRAPE_HOUR) or 6)
        minute = int(settings_store.get(session, settings_store.SCRAPE_MINUTE) or 0)

    scheduler.add_job(
        run,
        CronTrigger(hour=hour, minute=minute),
        id=JOB_ID,
        replace_existing=True,
    )
    log.info("daily scrape scheduled for %02d:%02d", hour, minute)


def run() -> None:
    log.info("scrape starting")
    result = pipeline.scrape()
    log.info("scrape finished: %d new of %d found", result.jobs_new, result.jobs_found)
