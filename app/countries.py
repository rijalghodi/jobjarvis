"""Which country a job's location names, when it names one at all.

Deliberately a plain table rather than a dependency: the only question asked of
it is "does this free-text location mention a country", and the answer has to be
conservative. Boards publish locations like "Chicago", "Bengaluru" or
"San Francisco, CA | Seattle, WA" far more often than they publish a country, so
a lookup that guessed a country from a city would hide most of the board.

A country missing from this table is read as "no country named", which lets the
job through. That is the safe direction: the cost of an omission is a job you
still have to judge yourself, not a job you never see. Add to it freely.
"""

from __future__ import annotations

import re

# name -> the aliases that stand for it in a location string. Codes are only
# listed where they are unambiguous in running text: "US" is safe, "IN" is not,
# because it is also a word.
COUNTRIES: dict[str, tuple[str, ...]] = {
    "Argentina": (),
    "Australia": (),
    "Austria": (),
    "Bangladesh": (),
    "Belgium": (),
    "Brazil": (),
    "Bulgaria": (),
    "Canada": ("CAN",),
    "Chile": (),
    "China": (),
    "Colombia": (),
    "Croatia": (),
    "Czechia": ("Czech Republic",),
    "Denmark": (),
    "Egypt": (),
    "Estonia": (),
    "Finland": (),
    "France": (),
    "Germany": ("Deutschland",),
    "Ghana": (),
    "Greece": (),
    "Hong Kong": (),
    "Hungary": (),
    "Iceland": (),
    "India": (),
    "Indonesia": (),
    "Ireland": (),
    "Israel": (),
    "Italy": (),
    "Japan": (),
    "Kenya": (),
    "Latvia": (),
    "Lithuania": (),
    "Luxembourg": (),
    "Malaysia": (),
    "Mexico": (),
    "Morocco": (),
    "Netherlands": ("The Netherlands", "Holland"),
    "New Zealand": (),
    "Nigeria": (),
    "Norway": (),
    "Pakistan": (),
    "Peru": (),
    "Philippines": (),
    "Poland": (),
    "Portugal": (),
    "Qatar": (),
    "Romania": (),
    "Saudi Arabia": (),
    "Serbia": (),
    "Singapore": (),
    "Slovakia": (),
    "Slovenia": (),
    "South Africa": (),
    "South Korea": ("Republic of Korea",),
    "Spain": (),
    "Sri Lanka": (),
    "Sweden": (),
    "Switzerland": (),
    "Taiwan": (),
    "Thailand": (),
    "Turkey": ("Türkiye",),
    "Ukraine": (),
    "United Arab Emirates": ("UAE",),
    "United Kingdom": ("UK", "Great Britain", "England", "Scotland", "Wales"),
    "United States": ("USA", "US", "U.S.", "U.S.A.", "United States of America"),
    "Uruguay": (),
    "Vietnam": (),
}


def _patterns() -> list[tuple[str, re.Pattern[str]]]:
    compiled = []
    for country, aliases in COUNTRIES.items():
        names = sorted((country, *aliases), key=len, reverse=True)
        joined = "|".join(re.escape(name) for name in names)
        compiled.append((country, re.compile(rf"(?<!\w){joined}(?!\w)", re.IGNORECASE)))
    return compiled


PATTERNS = _patterns()


def named_in(text: str) -> set[str]:
    """Every country this text names. Empty when it names none."""
    if not text:
        return set()
    return {country for country, pattern in PATTERNS if pattern.search(text)}


def resolve(name: str) -> str | None:
    """A user's spelling of a country, as the canonical name. None if unknown."""
    found = named_in(name)
    return next(iter(found)) if len(found) == 1 else None
