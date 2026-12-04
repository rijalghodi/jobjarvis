"""Key/value settings, including the Anthropic API key.

The key is stored in the database so the app can be cloned and configured through
its own UI. An environment variable wins when present, for anyone who prefers it.
"""

from __future__ import annotations

from sqlmodel import Session, select

from app import config
from app.models import Setting

API_KEY = "anthropic_api_key"
SCRAPE_HOUR = "scrape_hour"
SCRAPE_MINUTE = "scrape_minute"
RETENTION_DAYS = "retention_days"

DEFAULTS = {
    SCRAPE_HOUR: "6",
    SCRAPE_MINUTE: "0",
    RETENTION_DAYS: "60",
}


def get(session: Session, key: str) -> str | None:
    row = session.get(Setting, key)
    if row is not None:
        return row.value
    return DEFAULTS.get(key)


def set(session: Session, key: str, value: str) -> None:
    row = session.get(Setting, key)
    if row is None:
        session.add(Setting(key=key, value=value))
    else:
        row.value = value
        session.add(row)
    session.commit()


def anthropic_api_key(session: Session) -> str | None:
    return config.ANTHROPIC_API_KEY_ENV or get(session, API_KEY)


def all_settings(session: Session) -> dict[str, str]:
    stored = {row.key: row.value for row in session.exec(select(Setting)).all()}
    return {**DEFAULTS, **stored}
