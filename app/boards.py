"""The curated list of ATS boards to poll.

Neither Greenhouse nor Lever publishes a directory of its customers, so this list
is maintained by hand: companies you would genuinely join, not every board on the
internet.
"""

from __future__ import annotations

import yaml

from app import config
from app.models import Source

EXAMPLE = """\
# Board tokens, taken from the board URL:
#   https://job-boards.greenhouse.io/<token>
#   https://jobs.lever.co/<token>
greenhouse:
  - stripe
  - anthropic
lever:
  - spotify
"""


def load() -> list[tuple[Source, str]]:
    if not config.BOARDS_FILE.exists():
        config.ensure_dirs()
        config.BOARDS_FILE.write_text(EXAMPLE)

    data = yaml.safe_load(config.BOARDS_FILE.read_text()) or {}

    boards: list[tuple[Source, str]] = []
    for source in Source:
        for token in data.get(source.value) or []:
            boards.append((source, str(token)))

    return boards
