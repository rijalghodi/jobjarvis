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
    salary_low, salary_high, currency = salary_range(entry)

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
        remote=workplace == "remote" or bool(location and "remote" in location.casefold()),
        posted_at=parse_epoch(entry.get("createdAt")),
        raw=entry,
    )


def salary_range(entry: dict) -> tuple[int | None, int | None, str | None]:
    """Lever publishes `salaryRange` when a company fills it in — rarely.

    Only yearly figures are taken: an hourly rate compared against a yearly floor
    would make every contract role look wildly underpaid.
    """
    band = entry.get("salaryRange") or {}
    if "year" not in (band.get("interval") or "").casefold():
        return None, None, None

    def amount(key: str) -> int | None:
        value = band.get(key)
        return int(value) if isinstance(value, int | float) and value > 0 else None

    return amount("min"), amount("max"), band.get("currency")


def parse_epoch(value: int | None) -> datetime | None:
    if not value:
        return None
    return datetime.fromtimestamp(value / 1000, tz=UTC)
