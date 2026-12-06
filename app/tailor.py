"""Tailor a resume and draft a cover letter for one job.

The model never writes the document. It chooses which entries survive and rewords
their bullets; the document is then **rebuilt from the master resume**, so employers,
titles and dates come from your own data and cannot be invented. Only the summary
and the bullet text are model prose, and both are shown for review before anything
is sent.
"""

from __future__ import annotations

import logging

from pydantic import BaseModel, Field

from app.llm import LlmError, Provider
from app.models import Job, Persona
from app.resume import ResumeDocument

log = logging.getLogger(__name__)

MAX_DESCRIPTION = 12000

TAILOR_SYSTEM = """\
You tailor an existing resume to one job posting.

Rules you must follow:
- Never invent employers, job titles, dates, qualifications or skills. You may only
  select from, reorder and reword what the resume already contains.
- Reword bullets to foreground what this posting asks for. Keep every claim true to
  the original bullet; you may sharpen wording, not change facts.
- Keep bullets short, concrete and in the past tense for finished work.
- If the resume has nothing relevant for a requirement, say so in `notes`. Do not
  paper over the gap.
"""

LETTER_SYSTEM = """\
You draft a short cover letter for one job application.

Rules you must follow:
- Three or four paragraphs, under 300 words.
- Specific to this company and posting. Never generic praise.
- Every claim must be supported by the resume you are given.
- No invented facts, no flattery, no filler. Plain and direct.
- Return the letter body only: no addresses, no date, no subject line.
"""


class RewrittenEntry(BaseModel):
    entry_id: str = Field(description="The id of the experience or project entry.")
    bullets: list[str] = Field(description="Reworded bullets for that entry.")


class TailorResult(BaseModel):
    """What the model is allowed to decide."""

    summary: str = Field(description="A tailored two or three sentence summary.")
    keep_experience_ids: list[str] = Field(
        description="Ids of experience entries to keep, most relevant first."
    )
    keep_project_ids: list[str] = Field(description="Ids of project entries to keep.")
    rewritten: list[RewrittenEntry] = Field(
        description="Reworded bullets, keyed by entry id. Omit an entry to keep it as is."
    )
    skill_groups: list[str] = Field(
        description="Names of skill groups to keep, most relevant first."
    )
    notes: str = Field(description="Requirements the resume does not cover. Honest and brief.")


def tailor(provider: Provider, resume: ResumeDocument, job: Job) -> tuple[ResumeDocument, dict]:
    """Return a tailored copy of `resume` plus a rationale describing what changed."""
    if not resume.experience and not resume.projects and not resume.summary:
        raise LlmError("This persona has no resume yet. Fill one in before tailoring.")

    result = provider.json(
        system=TAILOR_SYSTEM,
        prompt=_prompt(resume, job),
        schema=TailorResult,
    )

    return _rebuild(resume, result), _rationale(resume, result)


def _prompt(resume: ResumeDocument, job: Job) -> str:
    return (
        f"# The job\n\n"
        f"Title: {job.title}\n"
        f"Company: {job.company}\n"
        f"Location: {job.location or 'not stated'}\n"
        f"Type: {job.job_type or 'not stated'}\n\n"
        f"Description:\n{(job.description or '')[:MAX_DESCRIPTION]}\n\n"
        f"# The candidate's resume\n\n"
        f"{resume.model_dump_json(indent=2)}\n\n"
        f"Tailor the resume to this posting. Use only ids that appear above."
    )


def _rebuild(resume: ResumeDocument, result: TailorResult) -> ResumeDocument:
    """Reassemble the document from the master, applying only what was decided.

    Anything the model names that is not in the master is ignored rather than
    trusted: that is what makes fabrication structurally impossible here.
    """
    tailored = resume.model_copy(deep=True)
    tailored.summary = result.summary.strip() or resume.summary

    bullets = {item.entry_id: item.bullets for item in result.rewritten}

    experience = {entry.id: entry for entry in resume.experience}
    kept = [experience[i] for i in result.keep_experience_ids if i in experience]
    # An empty or unusable selection means keep everything: a model that returns
    # nothing must not silently produce an empty resume.
    tailored.experience = [entry.model_copy(deep=True) for entry in (kept or resume.experience)]

    projects = {entry.id: entry for entry in resume.projects}
    kept_projects = [projects[i] for i in result.keep_project_ids if i in projects]
    tailored.projects = [entry.model_copy(deep=True) for entry in kept_projects]

    for entry in tailored.experience:
        if bullets.get(entry.id):
            entry.bullets = [line.strip() for line in bullets[entry.id] if line.strip()]

    for entry in tailored.projects:
        if bullets.get(entry.id):
            entry.bullets = [line.strip() for line in bullets[entry.id] if line.strip()]

    groups = {group.group: group for group in resume.skills}
    ordered = [groups[name] for name in result.skill_groups if name in groups]
    tailored.skills = [group.model_copy(deep=True) for group in (ordered or resume.skills)]

    return tailored


def _rationale(resume: ResumeDocument, result: TailorResult) -> dict:
    """What changed, in a form the review screen can show without diffing prose."""
    kept = {
        entry.id for entry in resume.experience if entry.id in set(result.keep_experience_ids)
    }
    reworded = {item.entry_id for item in result.rewritten if item.bullets}

    return {
        "kept_experience": sorted(kept),
        "dropped_experience": sorted(
            entry.id for entry in resume.experience if entry.id not in kept and kept
        ),
        "reworded": sorted(reworded),
        "kept_projects": sorted(result.keep_project_ids),
        "skill_groups": result.skill_groups,
        "notes": result.notes.strip(),
    }


def cover_letter(
    provider: Provider,
    resume: ResumeDocument,
    job: Job,
    persona: Persona,
    previous: str | None = None,
) -> str:
    """Draft a letter for this job.

    A previous letter is passed as a *tone reference only*. Pre-filling the last
    letter would be one distracted click away from sending company A's letter to
    company B, by name.
    """
    prompt = (
        f"# The job\n\nTitle: {job.title}\nCompany: {job.company}\n"
        f"Location: {job.location or 'not stated'}\n\n"
        f"Description:\n{(job.description or '')[:MAX_DESCRIPTION]}\n\n"
        f"# The candidate\n\nName: {resume.basics.name or persona.name}\n\n"
        f"Resume:\n{resume.model_dump_json(indent=2)}\n"
    )

    if previous:
        prompt += (
            "\n# Tone reference\n\n"
            "A letter this candidate sent to a DIFFERENT company. Match its voice and "
            "structure only. Every company-specific detail must be written fresh for the "
            "job above — never reuse a sentence that names or describes the other company.\n\n"
            f"{previous[:4000]}\n"
        )

    return provider.text(system=LETTER_SYSTEM, prompt=prompt)
