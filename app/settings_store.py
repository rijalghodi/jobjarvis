"""Key/value settings, including the LLM API keys.

Keys are stored in the database so the app can be cloned and configured through
its own UI. An environment variable wins when present, for anyone who prefers it.
"""

from __future__ import annotations

from sqlmodel import Session, select

from app import config
from app.models import Setting

LLM_PROVIDER = "llm_provider"
ANTHROPIC_API_KEY = "anthropic_api_key"
OPENAI_API_KEY = "openai_api_key"
ANTHROPIC_MODEL = "anthropic_model"
OPENAI_MODEL = "openai_model"
SCRAPE_HOUR = "scrape_hour"
SCRAPE_MINUTE = "scrape_minute"
RETENTION_DAYS = "retention_days"

PROVIDERS = ("anthropic", "openai")

# Model ids are settings, not constants: published ids move faster than this code.
# Confirm the OpenAI id against GET /v1/models before first use.
DEFAULTS = {
    LLM_PROVIDER: "anthropic",
    ANTHROPIC_MODEL: "claude-sonnet-5-5",
    OPENAI_MODEL: "gpt-6.2-astra",
    SCRAPE_HOUR: "6",
    SCRAPE_MINUTE: "0",
    RETENTION_DAYS: "60",
}

# Never returned by the API, only ever reported as present or absent.
SECRET_KEYS = frozenset({ANTHROPIC_API_KEY, OPENAI_API_KEY})

ENV_KEYS = {
    ANTHROPIC_API_KEY: config.ANTHROPIC_API_KEY_ENV,
    OPENAI_API_KEY: config.OPENAI_API_KEY_ENV,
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


def clear(session: Session, key: str) -> None:
    """Forget a stored value so the default applies again."""
    row = session.get(Setting, key)
    if row is not None:
        session.delete(row)
        session.commit()


def provider(session: Session) -> str:
    """Which LLM is active. The environment overrides the stored choice."""
    chosen = config.LLM_PROVIDER_ENV or get(session, LLM_PROVIDER) or "anthropic"
    return chosen if chosen in PROVIDERS else "anthropic"


def api_key(session: Session, which: str) -> str | None:
    """The key for a provider: environment first, then what the UI stored."""
    key_name = ANTHROPIC_API_KEY if which == "anthropic" else OPENAI_API_KEY
    return ENV_KEYS.get(key_name) or get(session, key_name)


def model(session: Session, which: str) -> str:
    key_name = ANTHROPIC_MODEL if which == "anthropic" else OPENAI_MODEL
    return get(session, key_name) or DEFAULTS[key_name]


def key_from_env(which: str) -> bool:
    return bool(ENV_KEYS[ANTHROPIC_API_KEY if which == "anthropic" else OPENAI_API_KEY])


def all_settings(session: Session) -> dict[str, str]:
    """Every setting except the secrets, which never leave this module."""
    stored = {row.key: row.value for row in session.exec(select(Setting)).all()}
    merged = {**DEFAULTS, **stored}
    return {key: value for key, value in merged.items() if key not in SECRET_KEYS}
