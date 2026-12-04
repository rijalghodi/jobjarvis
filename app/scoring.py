"""Deterministic 0-100 match score.

No LLM and no embeddings: this runs over every job on every scrape, and the model
belongs where it earns its cost, on jobs you have chosen. The weights are meant to
be edited by hand.

A criterion the persona has not configured is *not applicable*: it scores nothing
and is removed from the total, so the result is always "how well does this job meet
the preferences you actually stated". Counting unset preferences as matches would
make every job score near 100 and auto mode's threshold meaningless.
"""

from __future__ import annotations

from dataclasses import dataclass

from app.models import Job, Persona
from app.sources.base import normalise

WEIGHTS = {
    "title": 35,
    "seniority": 20,
    "salary": 20,
    "location": 15,
    "job type": 10,
}


@dataclass(slots=True)
class Score:
    total: int
    hits: list[str]
    misses: list[str]
    skipped: list[str]

    def reason(self) -> str:
        if not self.hits and not self.misses:
            return "no preferences set"

        parts = [" + ".join(self.hits) if self.hits else "nothing matched"]
        if self.misses:
            parts.append(f"missed {' and '.join(self.misses)}")
        if self.skipped:
            parts.append(f"{', '.join(self.skipped)} not set")

        return ", ".join(parts)


def score(job: Job, persona: Persona) -> Score:
    checks = [
        ("title", title_match(job, persona)),
        ("seniority", seniority_match(job, persona)),
        ("salary", salary_match(job, persona)),
        ("location", location_match(job, persona)),
        ("job type", job_type_match(job, persona)),
    ]

    hits: list[str] = []
    misses: list[str] = []
    skipped: list[str] = []
    earned = 0
    available = 0

    for name, result in checks:
        if result is None:
            skipped.append(name)
            continue

        available += WEIGHTS[name]
        if result:
            earned += WEIGHTS[name]
            hits.append(name)
        else:
            misses.append(name)

    total = round(earned / available * 100) if available else 0

    return Score(total=total, hits=hits, misses=misses, skipped=skipped)


# Each check returns True, False, or None when the persona stated no preference.


def title_match(job: Job, persona: Persona) -> bool | None:
    if not persona.role_keywords:
        return None
    title = normalise(job.title)
    return any(normalise(keyword) in title for keyword in persona.role_keywords)


def seniority_match(job: Job, persona: Persona) -> bool | None:
    if not persona.seniority:
        return None
    haystack = f"{normalise(job.title)} {normalise(job.description)}"
    return any(normalise(level) in haystack for level in persona.seniority)


def salary_match(job: Job, persona: Persona) -> bool | None:
    if persona.salary_floor is None:
        return None
    if job.salary_min is None and job.salary_max is None:
        # Unstated salary is common on these boards and is not evidence either way.
        return None
    return (job.salary_max or job.salary_min or 0) >= persona.salary_floor


def location_match(job: Job, persona: Persona) -> bool | None:
    if persona.remote_only:
        return job.remote
    if not persona.locations:
        return None
    if job.remote:
        return True
    place = normalise(job.location or "")
    return any(normalise(location) in place for location in persona.locations)


def job_type_match(job: Job, persona: Persona) -> bool | None:
    if not persona.job_types:
        return None
    if job.job_type is None:
        return None
    job_type = normalise(job.job_type)
    return any(normalise(wanted) in job_type for wanted in persona.job_types)
