"""Extract a master resume and persona hints from an uploaded PDF.

Uses `pypdf` to read text from the PDF, then asks the configured LLM to
structure it into `ResumeDocument` + persona hints. When no API key is configured
yet (e.g. during first-run onboarding), falls back to deterministic Python
parsing so the user still gets pre-filled, editable fields.
"""

from __future__ import annotations

import io
import logging
import re

from pydantic import BaseModel, Field
from sqlmodel import Session

from app.llm import LlmError, provider_for
from app.resume import (
    DEFAULT_ORDER,
    SCHEMA_VERSION,
    Basics,
    Education,
    Experience,
    Language,
    Link,
    Project,
    ResumeDocument,
    SkillGroup,
)

log = logging.getLogger(__name__)

MAX_PDF_BYTES = 15 * 1024 * 1024
MAX_RESUME_TEXT = 24000

EXTRACT_SYSTEM = """\
You extract structured resume data and job-hunt preferences from raw resume text.

Rules you must follow:
- Extract only facts present in the resume text. Never invent employers, roles, dates,
  skills, contact details, or achievements.
- Format dates as "YYYY-MM" when month is known, or "YYYY" if only the year is given.
  Use null for `end` when a role or degree is current / "Present".
- Give every experience, education, and project entry a short kebab-case `id`
  (e.g. "stripe-senior-engineer", "mit-bsc-cs").
- Keep experience bullets concise and faithful to the original resume.
- For `persona`:
  - `name`: a concise persona/hunt name based on the candidate's target role
    (e.g. "Senior Backend Engineer", "Product Designer"), NOT the person's own name.
  - `role_keywords`: 2-5 lowercase job title phrases that match their target roles.
  - `seniority`: matching levels from ["Intern", "Junior", "Mid", "Senior", "Staff",
    "Lead", "Principal", "Manager"] when clearly indicated by their experience.
  - `locations`: city or country names mentioned as their location/preference.
  - `include_keywords`: up to 8 key technical or domain terms from their resume.
  - `phone`, `linkedin_url`, `current_title`, `languages`: extracted from the resume when present.
"""


class ExtractedPersonaHints(BaseModel):
    """Persona preferences and screening fields inferred from the resume."""

    name: str = ""
    role_keywords: list[str] = Field(default_factory=list)
    seniority: list[str] = Field(default_factory=list)
    locations: list[str] = Field(default_factory=list)
    include_keywords: list[str] = Field(default_factory=list)
    phone: str = ""
    linkedin_url: str = ""
    current_title: str = ""
    languages: list[str] = Field(default_factory=list)


class _LlmExtraction(BaseModel):
    document: ResumeDocument
    persona: ExtractedPersonaHints


class ExtractedResume(BaseModel):
    document: ResumeDocument
    persona: ExtractedPersonaHints
    used_llm: bool = False


def extract_text(pdf_bytes: bytes) -> str:
    """Read plain text from a PDF byte payload."""
    if not pdf_bytes:
        raise ValueError("The uploaded file is empty.")
    if len(pdf_bytes) > MAX_PDF_BYTES:
        raise ValueError("PDF is too large (maximum 15 MB).")
    if not pdf_bytes.lstrip().startswith(b"%PDF-"):
        raise ValueError("The uploaded file does not appear to be a valid PDF.")

    from pypdf import PdfReader

    try:
        reader = PdfReader(io.BytesIO(pdf_bytes))
    except Exception as error:
        raise ValueError(f"Could not read PDF: {error}") from error

    pages: list[str] = []
    for page in reader.pages:
        content = page.extract_text() or ""
        if content.strip():
            pages.append(content.strip())

    text = "\n\n".join(pages).strip()
    if not text:
        raise ValueError(
            "Could not extract text from this PDF. Make sure it is a text-based PDF, "
            "not a scanned image."
        )
    return text


def extract_resume(pdf_bytes: bytes, session: Session) -> ExtractedResume:
    """Extract a `ResumeDocument` and persona hints from PDF bytes."""
    text = extract_text(pdf_bytes)

    try:
        provider = provider_for(session)
    except LlmError:
        return _heuristic_extract(text)

    try:
        result = provider.json(
            system=EXTRACT_SYSTEM,
            prompt=(
                "Extract the structured resume document and persona hints from the following "
                f"resume text:\n\n{text[:MAX_RESUME_TEXT]}"
            ),
            schema=_LlmExtraction,
        )
    except LlmError as error:
        log.warning("LLM resume extraction failed, falling back to heuristic parser: %s", error)
        return _heuristic_extract(text)

    doc = _normalise_document(result.document)
    return ExtractedResume(document=doc, persona=result.persona, used_llm=True)


def _slug(value: str, fallback: str) -> str:
    cleaned = re.sub(r"[^a-z0-9]+", "-", value.casefold()).strip("-")
    return cleaned[:48] or fallback


def _normalise_document(doc: ResumeDocument) -> ResumeDocument:
    """Ensure required ids and defaults are filled in."""
    doc.schema_version = SCHEMA_VERSION
    if not doc.order:
        doc.order = list(DEFAULT_ORDER)

    for index, item in enumerate(doc.experience, start=1):
        if not item.id:
            item.id = _slug(f"{item.organisation}-{item.role}", f"exp-{index}")
        item.bullets = [line.strip() for line in item.bullets if line.strip()]

    for index, item in enumerate(doc.education, start=1):
        if not item.id:
            item.id = _slug(f"{item.institution}-{item.qualification}", f"edu-{index}")

    for index, item in enumerate(doc.projects, start=1):
        if not item.id:
            item.id = _slug(item.name, f"proj-{index}")
        item.bullets = [line.strip() for line in item.bullets if line.strip()]

    return doc


# --------------------------------------------------------- heuristic parser --

_EMAIL_RE = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}")
_PHONE_RE = re.compile(r"(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{2,4}\)?[\s.-]?)?\d{3,4}[\s.-]?\d{3,5}")
_URL_RE = re.compile(r"(?:https?://)?(?:www\.)?(?:linkedin\.com/in/[\w-]+|github\.com/[\w-]+|[\w-]+\.[a-z]{2,}/[\w./-]*)", re.IGNORECASE)
_DATE_RANGE_RE = re.compile(
    r"((?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\.?\s+\d{4}|\d{4}-\d{2}|\d{4})"
    r"\s*(?:-|\u2013|\u2014|to)\s*"
    r"(Present|Current|Now|(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\.?\s+\d{4}|\d{4}-\d{2}|\d{4})",
    re.IGNORECASE,
)

_SECTION_MAP = {
    "summary": "summary",
    "professional summary": "summary",
    "profile": "summary",
    "about": "summary",
    "about me": "summary",
    "objective": "summary",
    "experience": "experience",
    "work experience": "experience",
    "professional experience": "experience",
    "employment": "experience",
    "employment history": "experience",
    "career history": "experience",
    "education": "education",
    "academic background": "education",
    "skills": "skills",
    "technical skills": "skills",
    "core skills": "skills",
    "technologies": "skills",
    "competencies": "skills",
    "projects": "projects",
    "selected projects": "projects",
    "personal projects": "projects",
    "certifications": "certifications",
    "certificates": "certifications",
    "licenses & certifications": "certifications",
    "languages": "languages",
}

_SENIORITY_LEVELS = ["Intern", "Junior", "Mid", "Senior", "Staff", "Lead", "Principal", "Manager"]
_MONTHS = {
    "jan": "01", "feb": "02", "mar": "03", "apr": "04",
    "may": "05", "jun": "06", "jul": "07", "aug": "08",
    "sep": "09", "oct": "10", "nov": "11", "dec": "12",
}


def _normalise_date(raw: str) -> str | None:
    cleaned = raw.strip()
    if cleaned.casefold() in {"present", "current", "now"}:
        return None
    if re.fullmatch(r"\d{4}-\d{2}", cleaned) or re.fullmatch(r"\d{4}", cleaned):
        return cleaned
    match = re.match(r"([A-Za-z]{3})[a-z]*\.?\s+(\d{4})", cleaned)
    if match:
        month = _MONTHS.get(match.group(1).casefold())
        if month:
            return f"{match.group(2)}-{month}"
    return cleaned


def _split_sections(lines: list[str]) -> tuple[list[str], dict[str, list[str]]]:
    header: list[str] = []
    sections: dict[str, list[str]] = {}
    current: str | None = None

    for line in lines:
        key = re.sub(r"[^a-z& ]+", "", line.casefold()).strip()
        if len(line) <= 45 and key in _SECTION_MAP:
            current = _SECTION_MAP[key]
            sections.setdefault(current, [])
            continue
        if current is None:
            header.append(line)
        else:
            sections[current].append(line)

    return header, sections


def _parse_skills(lines: list[str]) -> list[SkillGroup]:
    groups: list[SkillGroup] = []
    ungrouped: list[str] = []

    for line in lines:
        cleaned = line.lstrip("•-*· ").strip()
        if not cleaned:
            continue
        if ":" in cleaned and cleaned.index(":") < 35:
            label, rest = cleaned.split(":", 1)
            items = [part.strip() for part in re.split(r"[,|•·]", rest) if part.strip()]
            if items:
                groups.append(SkillGroup(group=label.strip(), skills=items))
                continue
        parts = [part.strip() for part in re.split(r"[,|•·]", cleaned) if part.strip()]
        ungrouped.extend(parts)

    if ungrouped:
        groups.append(SkillGroup(group="Skills", skills=ungrouped[:30]))

    return groups


def _parse_experience(lines: list[str]) -> list[Experience]:
    entries: list[Experience] = []
    current: Experience | None = None

    for line in lines:
        is_bullet = bool(re.match(r"^[•\-*▪◦]\s+", line))
        cleaned = re.sub(r"^[•\-*▪◦]\s+", "", line).strip()
        if not cleaned:
            continue

        date_match = _DATE_RANGE_RE.search(cleaned)
        if not is_bullet and date_match:
            start = _normalise_date(date_match.group(1)) or ""
            end = _normalise_date(date_match.group(2))
            rest = (cleaned[: date_match.start()] + " " + cleaned[date_match.end() :]).strip(
                " |-\u2013\u2014,"
            )
            role, org = rest, ""
            for sep in (" at ", " | ", " \u2014 ", " \u2013 ", " - ", ", "):
                if sep in rest:
                    left, right = rest.split(sep, 1)
                    role, org = left.strip(), right.strip()
                    break
            current = Experience(
                id=_slug(f"{org}-{role}", f"exp-{len(entries) + 1}"),
                role=role,
                organisation=org,
                start=start,
                end=end,
                bullets=[],
                tags=[],
            )
            entries.append(current)
        elif current is not None:
            if not current.organisation and not is_bullet and len(cleaned) < 80:
                current.organisation = cleaned
            else:
                current.bullets.append(cleaned)

    return entries


def _parse_education(lines: list[str]) -> list[Education]:
    entries: list[Education] = []
    for line in lines:
        cleaned = line.lstrip("•-* ").strip()
        if not cleaned:
            continue
        date_match = _DATE_RANGE_RE.search(cleaned)
        if date_match or not entries:
            start = _normalise_date(date_match.group(1)) or "" if date_match else ""
            end = _normalise_date(date_match.group(2)) if date_match else None
            rest = (
                (cleaned[: date_match.start()] + " " + cleaned[date_match.end() :]).strip(
                    " |-\u2013\u2014,"
                )
                if date_match
                else cleaned
            )
            entries.append(
                Education(
                    id=_slug(rest, f"edu-{len(entries) + 1}"),
                    institution=rest,
                    start=start,
                    end=end,
                )
            )
        elif not entries[-1].qualification:
            entries[-1].qualification = cleaned
    return entries


def _parse_projects(lines: list[str]) -> list[Project]:
    entries: list[Project] = []
    for line in lines:
        is_bullet = bool(re.match(r"^[•\-*▪◦]\s+", line))
        cleaned = re.sub(r"^[•\-*▪◦]\s+", "", line).strip()
        if not cleaned:
            continue
        if not is_bullet and len(cleaned) < 80:
            entries.append(Project(id=_slug(cleaned, f"proj-{len(entries) + 1}"), name=cleaned))
        elif entries:
            entries[-1].bullets.append(cleaned)
    return entries


def _parse_languages(lines: list[str]) -> list[Language]:
    items: list[Language] = []
    for line in lines:
        cleaned = line.lstrip("•-* ").strip()
        for part in re.split(r"[,|•·]", cleaned):
            part = part.strip()
            if not part:
                continue
            if "(" in part and ")" in part:
                name, level = part.split("(", 1)
                items.append(Language(name=name.strip(), level=level.rstrip(")").strip()))
            elif "-" in part:
                name, level = part.split("-", 1)
                items.append(Language(name=name.strip(), level=level.strip()))
            else:
                items.append(Language(name=part, level=""))
    return items


def _heuristic_extract(text: str) -> ExtractedResume:
    lines = [line.strip() for line in text.splitlines() if line.strip()]
    header, sections = _split_sections(lines)
    header_text = "\n".join(header)

    email_match = _EMAIL_RE.search(text)
    email = email_match.group(0) if email_match else ""

    phone = ""
    for match in _PHONE_RE.finditer(header_text or text[:600]):
        candidate = match.group(0).strip()
        digits = re.sub(r"\D", "", candidate)
        if 8 <= len(digits) <= 15:
            phone = candidate
            break

    links: list[Link] = []
    linkedin_url = ""
    seen_urls: set[str] = set()
    for match in _URL_RE.finditer(header_text or text[:1000]):
        raw_url = match.group(0).rstrip(".,;)")
        if "@" in raw_url:
            continue
        url = raw_url if raw_url.startswith(("http://", "https://")) else f"https://{raw_url}"
        if url.casefold() in seen_urls:
            continue
        seen_urls.add(url.casefold())
        label = (
            "LinkedIn"
            if "linkedin.com" in url.casefold()
            else "GitHub"
            if "github.com" in url.casefold()
            else "Website"
        )
        if label == "LinkedIn" and not linkedin_url:
            linkedin_url = url
        links.append(Link(label=label, url=url))

    # First clean header line is usually the candidate's name; second is often headline/location.
    plain_header = [
        line
        for line in header
        if not _EMAIL_RE.search(line)
        and "linkedin.com" not in line.casefold()
        and "github.com" not in line.casefold()
    ]
    person_name = plain_header[0] if plain_header else ""
    headline = plain_header[1] if len(plain_header) > 1 and len(plain_header[1]) < 80 else ""

    summary = " ".join(sections.get("summary", [])).strip()
    experience = _parse_experience(sections.get("experience", []))
    education = _parse_education(sections.get("education", []))
    skills = _parse_skills(sections.get("skills", []))
    projects = _parse_projects(sections.get("projects", []))
    languages = _parse_languages(sections.get("languages", []))

    current_title = headline or (experience[0].role if experience else "")
    role_keywords: list[str] = []
    for candidate in [current_title, *(entry.role for entry in experience[:2])]:
        cleaned = candidate.strip()
        if cleaned and cleaned.casefold() not in {k.casefold() for k in role_keywords}:
            role_keywords.append(cleaned)

    seniority = [
        level
        for level in _SENIORITY_LEVELS
        if re.search(rf"\b{re.escape(level)}\b", current_title, re.IGNORECASE)
    ]

    flat_skills = [skill for group in skills for skill in group.skills]
    include_keywords = flat_skills[:8]

    doc = _normalise_document(
        ResumeDocument(
            basics=Basics(
                name=person_name,
                headline=headline,
                email=email,
                phone=phone,
                location="",
                links=links,
            ),
            summary=summary,
            experience=experience,
            education=education,
            skills=skills,
            projects=projects,
            languages=languages,
        )
    )

    hints = ExtractedPersonaHints(
        name=current_title or "",
        role_keywords=role_keywords[:4],
        seniority=seniority,
        locations=[],
        include_keywords=include_keywords,
        phone=phone,
        linkedin_url=linkedin_url,
        current_title=current_title,
        languages=[lang.name for lang in languages if lang.name],
    )

    return ExtractedResume(document=doc, persona=hints, used_llm=False)
