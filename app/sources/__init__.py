"""Job sources. Phase 1: Greenhouse and Lever public board APIs."""

from __future__ import annotations

from app.models import Source
from app.sources import greenhouse, lever
from app.sources.base import FetchedJob

FETCHERS = {
    Source.greenhouse: greenhouse.fetch,
    Source.lever: lever.fetch,
}

__all__ = ["FETCHERS", "FetchedJob"]
