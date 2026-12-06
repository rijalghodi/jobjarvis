"""Command line entry points. Scraping is a command, never an HTTP request."""

from __future__ import annotations

import typer
import uvicorn

from app.db import init_db, reset_db

cli = typer.Typer(help="JobJarvis — collect, score, tailor, apply.")


@cli.command()
def serve(host: str = "0.0.0.0", port: int = 8000, reload: bool = False) -> None:
    """Run the web application."""
    uvicorn.run("app.main:app", host=host, port=port, reload=reload)


@cli.command()
def scrape() -> None:
    """Poll every active board now, instead of waiting for the scheduler."""
    from app import pipeline

    init_db()
    result = pipeline.scrape()
    typer.echo(f"{result.boards} boards, {result.jobs_found} jobs seen, {result.jobs_new} new")
    if result.error:
        typer.echo(f"last error: {result.error}", err=True)


@cli.command()
def init() -> None:
    """Create the data directory, database and default resume template."""
    init_db()
    typer.echo("ready")


@cli.command()
def reset(force: bool = typer.Option(False, "--force", help="Skip the confirmation.")) -> None:
    """Drop the database and rebuild it.

    There is no migration tool: `create_all` never alters an existing table, so a
    schema change means migrating fresh. Jobs are re-scrapable; applications are
    not, so this refuses to run quietly.
    """
    from sqlalchemy.exc import OperationalError
    from sqlmodel import Session, select

    from app.db import engine
    from app.models import Application

    with Session(engine) as session:
        try:
            applications = len(list(session.exec(select(Application)).all()))
        except OperationalError:
            # No database yet, or one predating this table: nothing to lose.
            applications = 0

    if applications and not force:
        typer.echo(
            f"Refusing: {applications} application(s) would be lost permanently.\n"
            "Re-run with --force if you are sure.",
            err=True,
        )
        raise typer.Exit(1)

    if not force:
        typer.confirm("Drop the database and rebuild it?", abort=True)

    reset_db()
    typer.echo("database rebuilt")


@cli.command()
def render(
    template: str = typer.Argument("default", help="Template bundle name."),
    out: str = typer.Option("preview.pdf", "--out", help="Where to write the PDF."),
) -> None:
    """Render a template against the sample resume. The fastest way to check a template."""
    from pathlib import Path

    from app import render as renderer
    from app import resume as resume_store
    from app import templates_store

    init_db()
    info = templates_store.info(template)
    context = renderer.context_for(resume_store.sample().model_dump(mode="json"))

    try:
        result = renderer.render(templates_store.bundle_path(template), info.entry, context)
    except renderer.RenderError as error:
        typer.echo(f"{error}", err=True)
        if error.detail:
            typer.echo(error.detail[-4000:], err=True)
        raise typer.Exit(1) from error

    Path(out).write_bytes(result.pdf)
    typer.echo(f"wrote {out} ({len(result.pdf) // 1024}KB)")


if __name__ == "__main__":
    cli()
