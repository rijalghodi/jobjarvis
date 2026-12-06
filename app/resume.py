"""The resume document: one shape, used for both the master resume and the tailored output.

The template only ever learns one structure, so tailoring is "the same document,
narrowed and reworded" rather than a second schema to keep in step.

See DESIGN.md section 5 for why each field is shaped the way it is.
"""

from __future__ import annotations

from pydantic import BaseModel, Field
from sqlmodel import Session, desc, select

from app.models import ResumeVersion, now

SCHEMA_VERSION = 1


class Link(BaseModel):
    label: str = ""
    url: str = ""


class Basics(BaseModel):
    name: str = ""
    headline: str = ""
    email: str = ""
    phone: str = ""
    location: str = ""
    links: list[Link] = Field(default_factory=list)


class Experience(BaseModel):
    # Stable across tailoring, so the review screen can say which entries were
    # kept, dropped or reworded instead of diffing prose.
    id: str = ""
    # Not "company": a barista works at a cafe, a nurse at a hospital.
    organisation: str = ""
    role: str = ""
    location: str = ""
    start: str = ""          # "YYYY-MM": sortable as text, no timezones
    end: str | None = None   # None means present
    bullets: list[str] = Field(default_factory=list)
    # A cheap deterministic pre-filter: pick entries by overlap with the job
    # before spending a model call on them.
    tags: list[str] = Field(default_factory=list)


class Education(BaseModel):
    id: str = ""
    institution: str = ""
    qualification: str = ""
    field: str = ""
    location: str = ""
    start: str = ""
    end: str | None = None
    notes: str = ""


class SkillGroup(BaseModel):
    group: str = ""
    # Not "items": Jinja resolves `group.items` to the dict method, not the key,
    # so a template silently gets a bound method instead of the skills.
    skills: list[str] = Field(default_factory=list)


class Project(BaseModel):
    id: str = ""
    name: str = ""
    url: str = ""
    summary: str = ""
    bullets: list[str] = Field(default_factory=list)
    tags: list[str] = Field(default_factory=list)


class Certification(BaseModel):
    name: str = ""
    issuer: str = ""
    date: str = ""
    url: str = ""


class Language(BaseModel):
    name: str = ""
    level: str = ""


class ExtraItem(BaseModel):
    heading: str = ""
    detail: str = ""
    bullets: list[str] = Field(default_factory=list)


class ExtraSection(BaseModel):
    """Escape hatch. The schema must never be the reason you cannot say something."""

    title: str = ""
    # "entries", not "items", for the same reason as SkillGroup.skills.
    entries: list[ExtraItem] = Field(default_factory=list)


DEFAULT_ORDER = [
    "summary",
    "experience",
    "skills",
    "education",
    "projects",
    "certifications",
    "languages",
]


class ResumeDocument(BaseModel):
    schema_version: int = SCHEMA_VERSION

    basics: Basics = Field(default_factory=Basics)
    summary: str = ""

    experience: list[Experience] = Field(default_factory=list)
    education: list[Education] = Field(default_factory=list)
    skills: list[SkillGroup] = Field(default_factory=list)
    projects: list[Project] = Field(default_factory=list)
    certifications: list[Certification] = Field(default_factory=list)
    languages: list[Language] = Field(default_factory=list)
    extra_sections: list[ExtraSection] = Field(default_factory=list)

    # A barista leads with skills, an engineer with experience. Reordering must
    # not require a template edit.
    order: list[str] = Field(default_factory=lambda: list(DEFAULT_ORDER))


# ---------------------------------------------------------------- versioning --


def current(session: Session, persona_id: int) -> ResumeVersion | None:
    """The newest version is the current resume."""
    return session.exec(
        select(ResumeVersion)
        .where(ResumeVersion.persona_id == persona_id)
        .order_by(desc(ResumeVersion.id))
    ).first()


def document(session: Session, persona_id: int) -> ResumeDocument:
    """The current resume, or an empty one when the persona has never saved."""
    version = current(session, persona_id)
    if version is None:
        return ResumeDocument()

    return ResumeDocument.model_validate(version.content)


def save(session: Session, persona_id: int, doc: ResumeDocument, note: str = "") -> ResumeVersion:
    """Insert a new version. Never updates: that is the whole point."""
    version = ResumeVersion(
        persona_id=persona_id,
        content=doc.model_dump(mode="json"),
        schema_version=doc.schema_version,
        note=note,
        created_at=now(),
    )
    session.add(version)
    session.commit()
    session.refresh(version)
    return version


def history(session: Session, persona_id: int, limit: int = 50) -> list[ResumeVersion]:
    return list(
        session.exec(
            select(ResumeVersion)
            .where(ResumeVersion.persona_id == persona_id)
            .order_by(desc(ResumeVersion.id))
            .limit(limit)
        ).all()
    )


def sample() -> ResumeDocument:
    """A filled-in resume, so the template preview works before you have entered one."""
    return ResumeDocument(
        basics=Basics(
            name="Ada Lovelace",
            headline="Senior Software Engineer",
            email="ada@example.com",
            phone="+62 811 0000 000",
            location="Jakarta, Indonesia",
            links=[Link(label="GitHub", url="https://github.com/example")],
        ),
        summary=(
            "Engineer with eight years building data-heavy web systems. "
            "Comfortable owning a service end to end, from schema to on-call."
        ),
        experience=[
            Experience(
                id="analytical-engines-senior",
                organisation="Analytical Engines & Co.",
                role="Senior Engineer",
                location="Remote",
                start="2023-01",
                end=None,
                bullets=[
                    "Cut median query latency 40% by reshaping the reporting schema.",
                    "Mentored three engineers; two were promoted within a year.",
                ],
                tags=["python", "sql", "mentoring"],
            ),
            Experience(
                id="difference-ltd-engineer",
                organisation="Difference Ltd",
                role="Engineer",
                location="London, UK",
                start="2019-04",
                end="2022-12",
                bullets=["Built the billing pipeline that still runs unattended."],
                tags=["python", "billing"],
            ),
        ],
        education=[
            Education(
                id="uni-maths",
                institution="University of London",
                qualification="BSc Mathematics",
                field="Mathematics",
                location="London, UK",
                start="2015-09",
                end="2018-06",
            )
        ],
        skills=[
            SkillGroup(group="Languages", skills=["Python", "TypeScript", "SQL"]),
            SkillGroup(group="Infrastructure", skills=["Docker", "SQLite", "Postgres"]),
        ],
        projects=[
            Project(
                id="jobjarvis",
                name="JobJarvis",
                url="https://example.com/jobjarvis",
                summary="Personal job-hunting tool: collect, score, tailor, apply.",
                bullets=["Deterministic match scoring with explainable reasons."],
                tags=["python", "fastapi"],
            )
        ],
        certifications=[
            Certification(name="AWS Solutions Architect", issuer="Amazon", date="2024-03")
        ],
        languages=[
            Language(name="English", level="Professional"),
            Language(name="Indonesian", level="Native"),
        ],
    )
