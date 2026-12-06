"""SQLite engine, session handling, and first-run setup.

There is no migration tool. `create_all` creates missing tables and never alters
an existing one, so a changed field has to be applied by hand - see
migrations/README.md. Starting over with `jobjarvis reset` is the other option,
affordable only while jobs are re-scrapable and no real application exists.
"""

from __future__ import annotations

from collections.abc import Iterator

from sqlmodel import Session, SQLModel, create_engine

from app import config

# check_same_thread=False: APScheduler runs the scrape on another thread.
engine = create_engine(
    f"sqlite:///{config.DB_PATH}",
    connect_args={"check_same_thread": False},
)


def init_db() -> None:
    config.ensure_dirs()
    # Imported for the side effect of registering the tables on SQLModel.metadata.
    from app import models  # noqa: F401

    SQLModel.metadata.create_all(engine)

    from app import boards, templates_store

    templates_store.ensure_default()
    with Session(engine) as session:
        boards.seed(session)


def reset_db() -> None:
    """Drop the database and rebuild it. The documented way to change the schema."""
    config.DB_PATH.unlink(missing_ok=True)
    engine.dispose()
    init_db()


def get_session() -> Iterator[Session]:
    with Session(engine) as session:
        yield session
