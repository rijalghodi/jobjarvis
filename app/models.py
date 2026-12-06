"""Database tables.

The rule from the design: SQLite holds what you query, files hold what you open.
So the master resume and generated PDFs are paths here, not blobs.
"""

from datetime import UTC, datetime
from enum import StrEnum
from typing import List, Optional

from sqlalchemy import JSON, Column, UniqueConstraint
from sqlmodel import Field, Relationship, SQLModel


def now() -> datetime:
    return datetime.now(UTC)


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


def persona_label(persona: "Persona") -> str:
    """What to call a persona on screen and in error messages.

    A persona has no name of its own: the roles it hunts for are its identity, so
    the label is derived on every read and can never drift from them. Not unique,
    and not meant to be — `slug` is the identifier that has to be.
    """
    return ", ".join(persona.role_keywords) or "Untitled persona"


class Persona(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    slug: str = Field(unique=True, index=True)
    created_at: datetime = Field(default_factory=now)

    # Preferences. Lists are stored as JSON: we filter on them in Python after a
    # coarse SQL narrowing, never with SQL array operators SQLite doesn't have.
    role_keywords: list[str] = Field(default_factory=list, sa_column=Column(JSON))
    seniority: list[str] = Field(default_factory=list, sa_column=Column(JSON))
    job_types: list[str] = Field(default_factory=list, sa_column=Column(JSON))
    currency: str = "USD"
    timezone_name: str | None = None

    # Remote and on-site are two separate offers, each with its own places, so
    # "remote anywhere, or on-site but only in Jakarta" is sayable. Both off
    # means no preference stated, and location drops out of scoring entirely.
    remote_enabled: bool = False
    onsite_enabled: bool = False
    location_remote: list[str] = Field(default_factory=list, sa_column=Column(JSON))
    location_onsite: list[str] = Field(default_factory=list, sa_column=Column(JSON))

    # Two floors, because a rate and a salary are not comparable numbers. Which
    # one applies is decided by the job's pay period, or failing that by its type
    # — see scoring.HOURLY_TYPES.
    salary_floor_yearly: int | None = None
    salary_floor_hourly: int | None = None

    # Description filters. Include is scored; exclude is a veto, because "no
    # gambling" is a rule about where you will work, not a preference to weigh.
    include_keywords: list[str] = Field(default_factory=list, sa_column=Column(JSON))
    exclude_keywords: list[str] = Field(default_factory=list, sa_column=Column(JSON))
    exclude_companies: list[str] = Field(default_factory=list, sa_column=Column(JSON))

    # Where you may legally work. A job you cannot accept is not a match at any
    # score, so this is a veto too.
    work_countries: list[str] = Field(default_factory=list, sa_column=Column(JSON))
    needs_sponsorship: bool = False

    # Screening answers that every ATS asks for. Typed rather than kept in the
    # free-text answer bank: a form field wants a value, not a sentence.
    notice_period: str = ""
    open_to_relocation: bool = False
    willing_to_travel: bool = False
    languages: list[str] = Field(default_factory=list, sa_column=Column(JSON))
    phone: str = ""
    linkedin_url: str = ""
    current_country: str = ""
    current_city: str = ""
    current_title: str = ""
    current_salary_yearly: int | None = None
    current_salary_hourly: int | None = None

    # Auto mode. Off by default, per persona, never global.
    auto_apply: bool = False
    auto_min_score: int = 80
    auto_daily_cap: int = 10
    auto_allow_cover_letter: bool = False

    answers: List["Answer"] = Relationship(back_populates="persona")
    applications: List["Application"] = Relationship(back_populates="persona")
    resume_versions: List["ResumeVersion"] = Relationship(back_populates="persona")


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
    # "year", "hour", or None when the board does not say. Without it a rate and
    # a salary are indistinguishable integers.
    salary_period: str | None = None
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
    """Permanent: what you sent to an employer is kept whatever happens to the job."""

    id: int | None = Field(default=None, primary_key=True)
    persona_id: int = Field(foreign_key="persona.id", index=True)
    job_id: int = Field(foreign_key="job.id", index=True)

    # Provenance. The PDF alone records the output and loses the input: without
    # these, editing your resume in March orphans the application you sent in January.
    resume_version_id: int | None = Field(default=None, foreign_key="resumeversion.id")
    tailored_resume: dict = Field(default_factory=dict, sa_column=Column(JSON))
    tailor_rationale: dict = Field(default_factory=dict, sa_column=Column(JSON))
    # Free text, no foreign key: a template may be removed and this must still open.
    resume_template_name: str = "default"

    resume_pdf_path: str | None = None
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


class ResumeVersion(SQLModel, table=True):
    """Append-only history of a persona's master resume. Never UPDATEd.

    Saving the resume form inserts a row rather than overwriting one, so history
    accrues without anyone remembering to snapshot it. The newest row for a
    persona is the current resume.
    """

    id: int | None = Field(default=None, primary_key=True)
    persona_id: int = Field(foreign_key="persona.id", index=True)

    # The resume document. See app/resume.py for the shape and DESIGN.md section 5.
    content: dict = Field(default_factory=dict, sa_column=Column(JSON))
    # The shape of `content`, not the position in history: that is `id`.
    schema_version: int = 1
    note: str = ""
    created_at: datetime = Field(default_factory=now)

    persona: Optional[Persona] = Relationship(back_populates="resume_versions")


class Board(SQLModel, table=True):
    """One ATS board to poll: the company nickname from its board URL.

    Was a YAML file, which contradicted the Settings screen that was always meant
    to manage these. A row can also record whether the token last worked, so a
    dead one surfaces in the UI instead of failing silently at 6am forever.
    """

    __table_args__ = (UniqueConstraint("source", "token", name="uq_board_source_token"),)

    id: int | None = Field(default=None, primary_key=True)
    source: Source
    token: str
    label: str = ""
    active: bool = True

    last_ok_at: datetime | None = None
    last_error: str | None = None
    last_job_count: int | None = None
    created_at: datetime = Field(default_factory=now)


class Setting(SQLModel, table=True):
    """Single-row key/value settings, including the LLM API keys."""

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
