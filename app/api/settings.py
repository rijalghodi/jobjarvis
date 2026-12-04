"""Settings: schedule, retention, API key, and the scrape run log."""

from __future__ import annotations

from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlmodel import Session, select

from app import boards, pipeline, scheduler, settings_store
from app.db import get_session
from app.models import ScrapeRun

router = APIRouter(prefix="/settings", tags=["settings"])


class SettingsOut(BaseModel):
    scrape_hour: int
    scrape_minute: int
    retention_days: int
    has_api_key: bool
    api_key_from_env: bool
    boards: int


class SettingsIn(BaseModel):
    scrape_hour: int | None = None
    scrape_minute: int | None = None
    retention_days: int | None = None
    anthropic_api_key: str | None = None


def current(session: Session) -> SettingsOut:
    from app import config

    values = settings_store.all_settings(session)
    return SettingsOut(
        scrape_hour=int(values[settings_store.SCRAPE_HOUR]),
        scrape_minute=int(values[settings_store.SCRAPE_MINUTE]),
        retention_days=int(values[settings_store.RETENTION_DAYS]),
        has_api_key=bool(settings_store.anthropic_api_key(session)),
        api_key_from_env=bool(config.ANTHROPIC_API_KEY_ENV),
        boards=len(boards.load()),
    )


@router.get("")
def show(session: Session = Depends(get_session)) -> SettingsOut:
    """The key itself is never returned, only whether one is set."""
    return current(session)


@router.put("")
def update(body: SettingsIn, session: Session = Depends(get_session)) -> SettingsOut:
    changed_schedule = False

    for field, key in (
        ("scrape_hour", settings_store.SCRAPE_HOUR),
        ("scrape_minute", settings_store.SCRAPE_MINUTE),
        ("retention_days", settings_store.RETENTION_DAYS),
    ):
        value = getattr(body, field)
        if value is not None:
            settings_store.set(session, key, str(value))
            changed_schedule |= field.startswith("scrape_")

    if body.anthropic_api_key:
        settings_store.set(session, settings_store.API_KEY, body.anthropic_api_key)

    if changed_schedule:
        scheduler.reschedule()

    return current(session)


@router.get("/runs")
def runs(session: Session = Depends(get_session)) -> list[ScrapeRun]:
    query = select(ScrapeRun).order_by(ScrapeRun.started_at.desc()).limit(30)
    return list(session.exec(query).all())


@router.post("/scrape")
def scrape_now() -> ScrapeRun:
    """Run the scrape immediately rather than waiting for the scheduler."""
    return pipeline.scrape()
