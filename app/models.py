"""Database tables.

The rule from the design: SQLite holds what you query, files hold what you open.
So the master CV and generated PDFs are paths here, not blobs.
"""

from datetime import datetime, timezone
from enum import StrEnum
from typing import List, Optional

from sqlalchemy import JSON, Column, UniqueConstraint
from sqlmodel import Field, Relationship, SQLModel


def now() -> datetime:
    return datetime.now(timezone.utc)


class Source(StrEnum):
    greenhouse = "greenhouse"
    lever = "lever"


class JobStatus(StrEnum):
    active = "active"
    expired = "expired"


class ApplicationStatus(StrEnum):
    prepared = "prepared"
    submitted = "submitted"
    rejected = "rejected"
    interview = "interview"
    offer = "offer"


class Persona(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    slug: str = Field(unique=True, index=True)
    name: str
    created_at: datetime = Field(default_factory=now)

    # Preferences. Lists are stored as JSON: we filter on them in Python after a
    # coarse SQL narrowing, never with SQL array operators SQLite doesn't have.
    role_keywords: list[str] = Field(default_factory=list, sa_column=Column(JSON))
    seniority: list[str] = Field(default_factory=list, sa_column=Column(JSON))
    job_types: list[str] = Field(default_factory=list, sa_column=Column(JSON))
    locations: list[str] = Field(default_factory=list, sa_column=Column(JSON))
    salary_floor: int | None = None
    currency: str = "USD"
    timezone_name: str | None = None
    remote_only: bool = False

    # Auto mode. Off by default, per persona, never global.
    auto_apply: bool = False
    auto_min_score: int = 80
    auto_daily_cap: int = 10
    auto_allow_cover_letter: bool = False

    answers: List["Answer"] = Relationship(back_populates="persona")
    applications: List["Application"] = Relationship(back_populates="persona")


class Job(SQLModel, table=True):
    __table_args__ = (UniqueConstraint("source", "external_id", name="uq_job_source_external"),)

    id: int | None = Field(default=None, primary_key=True)
    source: Source
    external_id: str

    # Normalised (company, title, location). Unused while there is one source;
    # it is what collapses duplicates once a second source lands.
    fingerprint: str = Field(index=True)

    title: str
    company: str
    location: str | None = None
    url: str
    description: str = ""
    job_type: str | None = None
    salary_min: int | None = None
    salary_max: int | None = None
    currency: str | None = None
    remote: bool = False

    status: JobStatus = Field(default=JobStatus.active, index=True)
    first_seen: datetime = Field(default_factory=now)
    last_seen: datetime = Field(default_factory=now)
    posted_at: datetime | None = None


class Answer(SQLModel, table=True):
    """One stored answer in a persona's answer bank, reused across applications."""

    id: int | None = Field(default=None, primary_key=True)
    persona_id: int = Field(foreign_key="persona.id", index=True)
    question: str
    answer: str
    updated_at: datetime = Field(default_factory=now)

    persona: Optional[Persona] = Relationship(back_populates="answers")


class Application(SQLModel, table=True):
    """Permanent. Jobs expire; what you sent to an employer does not."""

    id: int | None = Field(default=None, primary_key=True)
    persona_id: int = Field(foreign_key="persona.id", index=True)
    job_id: int = Field(foreign_key="job.id", index=True)

    cv_pdf_path: str | None = None
    # A snapshot, not a reference: the answer bank may change, this must not.
    answers_sent: dict = Field(default_factory=dict, sa_column=Column(JSON))
    cover_letter: str | None = None

    status: ApplicationStatus = Field(default=ApplicationStatus.prepared, index=True)
    auto: bool = False
    score: int | None = None
    notes: str = ""
    created_at: datetime = Field(default_factory=now)
    submitted_at: datetime | None = None

    persona: Optional[Persona] = Relationship(back_populates="applications")


class Setting(SQLModel, table=True):
    """Single-row key/value settings, including the Anthropic API key."""

    key: str = Field(primary_key=True)
    value: str


class ScrapeRun(SQLModel, table=True):
    """What the scheduler did while you were asleep."""

    id: int | None = Field(default=None, primary_key=True)
    started_at: datetime = Field(default_factory=now)
    finished_at: datetime | None = None
    boards: int = 0
    jobs_found: int = 0
    jobs_new: int = 0
    applied: int = 0
    skipped: int = 0
    error: str | None = None
