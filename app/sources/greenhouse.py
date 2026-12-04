"""Greenhouse public job board API. No key required.

    https://boards-api.greenhouse.io/v1/boards/{token}/jobs?content=true
"""

from __future__ import annotations

import html
import re
from datetime import datetime

import httpx

from app.models import Source
from app.sources.base import FetchedJob

BASE = "https://boards-api.greenhouse.io/v1/boards"


def fetch(client: httpx.Client, token: str) -> list[FetchedJob]:
    response = client.get(f"{BASE}/{token}/jobs", params={"content": "true"})
    response.raise_for_status()
    jobs = response.json().get("jobs", [])

    # The board reports its own display name; the token is a URL slug, so without
    # this every card would read "anthropic" instead of "Anthropic".
    company = next((job.get("company_name") for job in jobs if job.get("company_name")), token)

    return [parse(entry, company) for entry in jobs]


def parse(entry: dict, company: str) -> FetchedJob:
    location = (entry.get("location") or {}).get("name")
    content = strip_html(entry.get("content", ""))

    # Greenhouse publishes no pay fields at all, so salary stays unset here. It
    # does publish a "Location Type" metadata entry, which is the only structured
    # remote signal the board offers.
    location_type = metadata(entry, "Location Type")
    remote = bool(location and "remote" in location.casefold())
    if location_type:
        remote = "remote" in location_type.casefold()

    return FetchedJob(
        source=Source.greenhouse,
        external_id=str(entry["id"]),
        title=entry.get("title", ""),
        company=company,
        url=entry.get("absolute_url", ""),
        location=location,
        description=content,
        remote=remote,
        posted_at=parse_time(entry.get("updated_at")),
        raw=entry,
    )


def metadata(entry: dict, name: str) -> str | None:
    for item in entry.get("metadata") or []:
        if item.get("name") == name and item.get("value"):
            value = item["value"]
            return value if isinstance(value, str) else str(value)
    return None


def strip_html(content: str) -> str:
    text = re.sub(r"<[^>]+>", " ", html.unescape(content or ""))
    return " ".join(text.split())


def parse_time(value: str | None) -> datetime | None:
    if not value:
        return None
    try:
        return datetime.fromisoformat(value)  # 3.11+ parses the Z suffix
    except ValueError:
        return None
