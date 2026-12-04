"""The ATS boards to poll, held in the database.

A board token is the company's nickname in its board URL:

    job-boards.greenhouse.io/stripe   ->  stripe
    jobs.lever.co/spotify             ->  spotify

Neither Greenhouse nor Lever publishes a directory of its customers, so this list
is curated by hand: companies you would genuinely join, not every board on the
internet. That is the real cost of the ATS-first decision, and phase 2 is what
fixes discovery.

This was a YAML file, which contradicted the Settings screen that was always meant
to manage it. The file is still read once, to seed the table for anyone upgrading.
"""

from __future__ import annotations

import logging

import yaml
from sqlmodel import Session, select

from app import config
from app.models import Board, Source, now

log = logging.getLogger(__name__)

# Known-good tokens, verified against the live APIs. `lever/netflix` is the
# cautionary example: it 404s, because Netflix does not use Lever.
SEED: list[tuple[Source, str]] = [
    (Source.greenhouse, "stripe"),
    (Source.greenhouse, "anthropic"),
    (Source.lever, "spotify"),
]


def active(session: Session) -> list[Board]:
    return list(
        session.exec(select(Board).where(Board.active == True).order_by(Board.source, Board.token)).all()
    )


def all_boards(session: Session) -> list[Board]:
    return list(session.exec(select(Board).order_by(Board.source, Board.token)).all())


def add(session: Session, source: Source, token: str, label: str = "") -> Board:
    token = token.strip().lower()
    if not token:
        raise ValueError("A board token cannot be empty")

    existing = session.exec(
        select(Board).where(Board.source == source, Board.token == token)
    ).first()
    if existing is not None:
        return existing

    board = Board(source=source, token=token, label=label)
    session.add(board)
    session.commit()
    session.refresh(board)
    return board


def record_result(
    session: Session, board: Board, *, count: int | None = None, error: str | None = None
) -> None:
    """Remember how the last poll went, so a dead token shows up in the UI."""
    board.last_error = error
    if error is None:
        board.last_ok_at = now()
        board.last_job_count = count

    session.add(board)
    session.commit()


def seed(session: Session) -> int:
    """Populate an empty board table, preferring an existing boards.yaml."""
    if session.exec(select(Board)).first() is not None:
        return 0

    pairs = _from_yaml() or SEED
    for source, token in pairs:
        add(session, source, token)

    log.info("seeded %d boards", len(pairs))
    return len(pairs)


def _from_yaml() -> list[tuple[Source, str]]:
    """Read the legacy file, if someone is upgrading from the YAML version."""
    if not config.BOARDS_FILE.exists():
        return []

    try:
        data = yaml.safe_load(config.BOARDS_FILE.read_text()) or {}
    except yaml.YAMLError as error:
        log.warning("ignoring unreadable %s: %s", config.BOARDS_FILE, error)
        return []

    pairs: list[tuple[Source, str]] = []
    for source in Source:
        for token in data.get(source.value) or []:
            pairs.append((source, str(token)))

    if pairs:
        log.info("importing %d boards from %s", len(pairs), config.BOARDS_FILE)

    return pairs
