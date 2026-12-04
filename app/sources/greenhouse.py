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
    payload = response.json()

    company = token
    return [parse(entry, company) for entry in payload.get("jobs", [])]


def parse(entry: dict, company: str) -> FetchedJob:
    location = (entry.get("location") or {}).get("name")
    content = strip_html(entry.get("content", ""))

    return FetchedJob(
        source=Source.greenhouse,
        external_id=str(entry["id"]),
        title=entry.get("title", ""),
        company=company,
        url=entry.get("absolute_url", ""),
        location=location,
        description=content,
        remote=bool(location and "remote" in location.casefold()),
        posted_at=parse_time(entry.get("updated_at")),
        raw=entry,
    )


def strip_html(content: str) -> str:
    text = re.sub(r"<[^>]+>", " ", html.unescape(content or ""))
    return " ".join(text.split())


def parse_time(value: str | None) -> datetime | None:
    if not value:
        return None
    try:
        return datetime.fromisoformat(value.replace("Z", "+00:00"))
    except ValueError:
        return None
