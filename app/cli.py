"""Command line entry points. Scraping is a command, never an HTTP request."""

from __future__ import annotations

import typer
import uvicorn

from app.db import init_db

cli = typer.Typer(help="JobJarvis — collect, score, tailor, apply.")


@cli.command()
def serve(host: str = "0.0.0.0", port: int = 8000, reload: bool = False) -> None:
    """Run the web application."""
    uvicorn.run("app.main:app", host=host, port=port, reload=reload)


@cli.command()
def scrape() -> None:
    """Poll every configured board now, instead of waiting for the scheduler."""
    from app import pipeline

    init_db()
    result = pipeline.scrape()
    typer.echo(
        f"{result.boards} boards, {result.jobs_found} jobs seen, {result.jobs_new} new"
    )
    if result.error:
        typer.echo(f"last error: {result.error}", err=True)


@cli.command()
def init() -> None:
    """Create the data directory and database."""
    init_db()
    typer.echo("ready")


if __name__ == "__main__":
    cli()
