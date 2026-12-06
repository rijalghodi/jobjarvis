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

from app import countries
from app.models import Job, Persona
from app.sources.base import normalise

WEIGHTS = {
    "title": 35,
    "seniority": 20,
    "salary": 20,
    "location": 15,
    "job type": 10,
    "keywords": 10,
}

# Which floor a job is measured against when the board states no pay period.
# Freelance, part-time and temporary work is quoted by the hour; a full-time
# salary, an internship stipend and a contract day rate are quoted by the year.
HOURLY_TYPES = ("freelance", "part-time", "part time", "temporary", "temp")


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


def blocked(job: Job, persona: Persona) -> str | None:
    """Why this job can never be a match, or None.

    Separate from the score because these are not preferences to weigh. A job at
    a company you refuse to work for, or one whose description you have ruled
    out, is not a 40% match — it is not on the table, and a list that still
    shows it at any score is wasting your attention.
    """
    company = normalise(job.company)
    for name in persona.exclude_companies:
        if normalise(name) and normalise(name) in company:
            return f"company excluded: {name}"

    haystack = f"{normalise(job.title)} {normalise(job.description)}"
    for phrase in persona.exclude_keywords:
        if normalise(phrase) and normalise(phrase) in haystack:
            return f"excluded phrase: {phrase}"

    if not authorised(job, persona):
        return "outside the countries you can work in"

    return None


def authorised(job: Job, persona: Persona) -> bool:
    """Can you legally take this job?

    Deliberately one-directional: a job is blocked only when its location names
    a country outright and that country is none of yours. Remote work, an
    unstated location, and a bare city name all pass, because "Chicago" does not
    say which country it is in and guessing would hide most of the board.
    """
    if not persona.work_countries or job.remote or not job.location:
        return True

    named = countries.named_in(job.location)
    if not named:
        return True

    yours = {countries.resolve(entry) or entry for entry in persona.work_countries}
    return bool(named & yours)


def score(job: Job, persona: Persona) -> Score:
    checks = [
        ("title", title_match(job, persona)),
        ("seniority", seniority_match(job, persona)),
        ("salary", salary_match(job, persona)),
        ("location", location_match(job, persona)),
        ("job type", job_type_match(job, persona)),
        ("keywords", keyword_match(job, persona)),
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
    if job.salary_min is None and job.salary_max is None:
        # Unstated salary is common on these boards and is not evidence either way.
        return None

    floor = (
        persona.salary_floor_hourly if pays_hourly(job) else persona.salary_floor_yearly
    )
    if floor is None:
        return None

    return (job.salary_max or job.salary_min or 0) >= floor


def pays_hourly(job: Job) -> bool:
    """The board's own word first; its job type only as a fallback."""
    if job.salary_period:
        return job.salary_period == "hour"
    job_type = normalise(job.job_type or "")
    return any(hourly in job_type for hourly in HOURLY_TYPES)


def location_match(job: Job, persona: Persona) -> bool | None:
    """Remote and on-site are scored as two separate offers.

    Neither one accepted says nothing, and so does accepting both without naming
    a place: there is no preference left to measure a job against. Accept one and
    the other kind stops matching; name places under one and only those count.
    """
    remote, onsite = persona.remote_enabled, persona.onsite_enabled
    if not remote and not onsite:
        return None
    if remote and onsite and not persona.location_remote and not persona.location_onsite:
        return None

    if job.remote:
        return remote and places_match(job, persona.location_remote)
    return onsite and places_match(job, persona.location_onsite)


def places_match(job: Job, places: list[str]) -> bool:
    """Naming no place means anywhere.

    A job that states no location passes either way, for the same reason
    work_countries lets it through: the board's silence is not evidence.
    """
    if not places:
        return True
    where = normalise(job.location or "")
    if not where:
        return True
    return any(normalise(place) in where for place in places)


def job_type_match(job: Job, persona: Persona) -> bool | None:
    if not persona.job_types:
        return None
    if job.job_type is None:
        return None
    job_type = normalise(job.job_type)
    return any(normalise(wanted) in job_type for wanted in persona.job_types)


def keyword_match(job: Job, persona: Persona) -> bool | None:
    """Phrases the description must mention. Unlike the exclusions, a miss only
    costs points: a job can be right for you without using your words for it."""
    if not persona.include_keywords:
        return None
    haystack = f"{normalise(job.title)} {normalise(job.description)}"
    return any(normalise(phrase) in haystack for phrase in persona.include_keywords)
