"""Can this job be applied to in one click?

Both Greenhouse and Lever expose an application endpoint, and **both require a
per-board credential to post to it** — the public read APIs this app uses need no
key, but submitting does. Until a board key exists there is no honest one-click
apply, so the UI offers to tailor the resume and sends you to the real posting rather
than pretending.

This is the single place that decides, so adding board credentials later changes
one function rather than the interface around it.
"""

from __future__ import annotations

from dataclasses import dataclass

from app.models import Job, Source

DOCS = {
    Source.greenhouse: "https://developers.greenhouse.io/job-board.html#submit-an-application",
    Source.lever: "https://github.com/lever/postings-api#apply-to-a-posting",
}


@dataclass(slots=True)
class Capability:
    easy_apply: bool
    reason: str
    docs: str | None = None


def capability(job: Job) -> Capability:
    return Capability(
        easy_apply=False,
        reason=(
            f"{job.source.value.title()} needs a per-board API key to accept an "
            "application. Reading its jobs is public; submitting is not. Tailor your "
            "resume here, then apply on the posting itself."
        ),
        docs=DOCS.get(job.source),
    )
