"""Shared shape for everything a source returns."""

from __future__ import annotations

import re
from dataclasses import dataclass, field
from datetime import datetime

from app.models import Source


@dataclass(slots=True)
class FetchedJob:
    source: Source
    external_id: str
    title: str
    company: str
    url: str
    location: str | None = None
    description: str = ""
    job_type: str | None = None
    salary_min: int | None = None
    salary_max: int | None = None
    currency: str | None = None
    salary_period: str | None = None
    remote: bool = False
    posted_at: datetime | None = None
    raw: dict = field(default_factory=dict)

    @property
    def fingerprint(self) -> str:
        return fingerprint(self.company, self.title, self.location)


def fingerprint(company: str, title: str, location: str | None) -> str:
    """Identity of a job independent of which board it came from.

    Unused while there is a single source; it is what lets a LinkedIn posting and
    the same company's Greenhouse posting collapse into one row later.
    """
    parts = [normalise(company), normalise(title), normalise(location or "")]
    return "|".join(parts)


def normalise(text: str) -> str:
    text = text.casefold()
    text = re.sub(r"[^a-z0-9]+", " ", text)
    return " ".join(text.split())
