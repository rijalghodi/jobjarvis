"""Lever public postings API. No key required.

    https://api.lever.co/v0/postings/{token}?mode=json
"""

from __future__ import annotations

from datetime import UTC, datetime

import httpx

from app.models import Source
from app.sources.base import FetchedJob
from app.sources.greenhouse import strip_html

BASE = "https://api.lever.co/v0/postings"


def fetch(client: httpx.Client, token: str) -> list[FetchedJob]:
    response = client.get(f"{BASE}/{token}", params={"mode": "json"})
    response.raise_for_status()

    return [parse(entry, token) for entry in response.json()]


def parse(entry: dict, company: str) -> FetchedJob:
    categories = entry.get("categories") or {}
    location = categories.get("location")
    workplace = (entry.get("workplaceType") or "").casefold()
    salary_low, salary_high, currency, period = salary_range(entry)

    return FetchedJob(
        source=Source.lever,
        external_id=str(entry["id"]),
        title=entry.get("text", ""),
        company=company,
        url=entry.get("hostedUrl", ""),
        location=location,
        description=strip_html(entry.get("descriptionPlain") or entry.get("description", "")),
        job_type=categories.get("commitment"),
        salary_min=salary_low,
        salary_max=salary_high,
        currency=currency,
        salary_period=period,
        remote=workplace == "remote" or bool(location and "remote" in location.casefold()),
        posted_at=parse_epoch(entry.get("createdAt")),
        raw=entry,
    )


PERIODS = ("year", "month", "week", "day", "hour")


def salary_range(entry: dict) -> tuple[int | None, int | None, str | None, str | None]:
    """Lever publishes `salaryRange` when a company fills it in — rarely.

    The period comes back with the figures rather than being thrown away. An
    hourly rate and a yearly salary are both plain integers, so a band with no
    period is unusable and is dropped: comparing the two makes every contract
    role look wildly underpaid.
    """
    band = entry.get("salaryRange") or {}
    interval = (band.get("interval") or "").casefold()
    period = next((name for name in PERIODS if name in interval), None)
    if period is None:
        return None, None, None, None

    def amount(key: str) -> int | None:
        value = band.get(key)
        return int(value) if isinstance(value, int | float) and value > 0 else None

    return amount("min"), amount("max"), band.get("currency"), period


def parse_epoch(value: int | None) -> datetime | None:
    if not value:
        return None
    return datetime.fromtimestamp(value / 1000, tz=UTC)
