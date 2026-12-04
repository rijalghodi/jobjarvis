"""Settings: schedule, retention, boards, LLM provider and keys, scrape log."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlmodel import Session, select

from app import boards, pipeline, scheduler, settings_store
from app.db import get_session
from app.llm import LlmError, catalogue
from app.models import Board, ScrapeRun, Source

router = APIRouter(prefix="/settings", tags=["settings"])


class ProviderOut(BaseModel):
    name: str
    model: str
    has_api_key: bool
    key_from_env: bool


class SettingsOut(BaseModel):
    scrape_hour: int
    scrape_minute: int
    retention_days: int
    llm_provider: str
    provider_from_env: bool
    providers: list[ProviderOut]
    boards: int


class SettingsIn(BaseModel):
    scrape_hour: int | None = None
    scrape_minute: int | None = None
    retention_days: int | None = None
    llm_provider: str | None = None
    anthropic_api_key: str | None = None
    openai_api_key: str | None = None
    anthropic_model: str | None = None
    openai_model: str | None = None


class BoardIn(BaseModel):
    source: Source
    token: str
    label: str = ""


class BoardPatch(BaseModel):
    active: bool | None = None
    label: str | None = None


def current(session: Session) -> SettingsOut:
    from app import config

    values = settings_store.all_settings(session)

    return SettingsOut(
        scrape_hour=int(values[settings_store.SCRAPE_HOUR]),
        scrape_minute=int(values[settings_store.SCRAPE_MINUTE]),
        retention_days=int(values[settings_store.RETENTION_DAYS]),
        llm_provider=settings_store.provider(session),
        provider_from_env=bool(config.LLM_PROVIDER_ENV),
        providers=[
            ProviderOut(
                name=name,
                model=settings_store.model(session, name),
                # The key itself is never returned, only whether one is set.
                has_api_key=bool(settings_store.api_key(session, name)),
                key_from_env=settings_store.key_from_env(name),
            )
            for name in settings_store.PROVIDERS
        ],
        boards=len(boards.active(session)),
    )


@router.get("")
def show(session: Session = Depends(get_session)) -> SettingsOut:
    return current(session)


@router.put("")
def update(body: SettingsIn, session: Session = Depends(get_session)) -> SettingsOut:
    changed_schedule = False

    for field, key in (
        ("scrape_hour", settings_store.SCRAPE_HOUR),
        ("scrape_minute", settings_store.SCRAPE_MINUTE),
        ("retention_days", settings_store.RETENTION_DAYS),
        ("anthropic_model", settings_store.ANTHROPIC_MODEL),
        ("openai_model", settings_store.OPENAI_MODEL),
    ):
        value = getattr(body, field)
        if value is None:
            continue
        # A cleared model field means "use the default", not "use the empty
        # string": storing "" here would hide the default behind a blank row.
        if isinstance(value, str) and not value.strip():
            settings_store.clear(session, key)
            continue

        settings_store.set(session, key, str(value))
        changed_schedule |= field.startswith("scrape_")

    if body.llm_provider is not None:
        if body.llm_provider not in settings_store.PROVIDERS:
            raise HTTPException(400, f"Unknown provider: {body.llm_provider}")
        settings_store.set(session, settings_store.LLM_PROVIDER, body.llm_provider)

    # Empty string means "leave it alone", not "clear it": the UI masks the field.
    if body.anthropic_api_key:
        settings_store.set(session, settings_store.ANTHROPIC_API_KEY, body.anthropic_api_key)
    if body.openai_api_key:
        settings_store.set(session, settings_store.OPENAI_API_KEY, body.openai_api_key)

    if changed_schedule:
        scheduler.reschedule()

    return current(session)


@router.get("/providers/{name}/models")
def provider_models(name: str, session: Session = Depends(get_session)) -> list[dict]:
    """Ask the provider what this key can use, so the model field is a menu."""
    if name not in settings_store.PROVIDERS:
        raise HTTPException(404, f"Unknown provider: {name}")

    key = settings_store.api_key(session, name)
    if not key:
        raise HTTPException(400, f"No API key for {name} yet. Add one first.")

    try:
        return catalogue.models(name, key)
    except LlmError as error:
        raise HTTPException(502, str(error)) from error


# ----------------------------------------------------------------- boards --


@router.get("/boards")
def index_boards(session: Session = Depends(get_session)) -> list[Board]:
    return boards.all_boards(session)


@router.post("/boards", status_code=201)
def add_board(body: BoardIn, session: Session = Depends(get_session)) -> Board:
    """A token is the company nickname in its board URL, e.g. `stripe`."""
    try:
        return boards.add(session, body.source, body.token, body.label)
    except ValueError as error:
        raise HTTPException(400, str(error)) from error


@router.patch("/boards/{board_id}")
def patch_board(
    board_id: int, body: BoardPatch, session: Session = Depends(get_session)
) -> Board:
    board = session.get(Board, board_id)
    if board is None:
        raise HTTPException(404, "No such board")

    if body.active is not None:
        board.active = body.active
    if body.label is not None:
        board.label = body.label

    session.add(board)
    session.commit()
    session.refresh(board)
    return board


@router.delete("/boards/{board_id}", status_code=204)
def remove_board(board_id: int, session: Session = Depends(get_session)) -> None:
    board = session.get(Board, board_id)
    if board is None:
        raise HTTPException(404, "No such board")

    session.delete(board)
    session.commit()


# ------------------------------------------------------------------- runs --


@router.get("/runs")
def runs(session: Session = Depends(get_session)) -> list[ScrapeRun]:
    query = select(ScrapeRun).order_by(ScrapeRun.started_at.desc()).limit(30)
    return list(session.exec(query).all())


@router.post("/scrape")
def scrape_now() -> ScrapeRun:
    """Run the scrape immediately rather than waiting for the scheduler."""
    return pipeline.scrape()
