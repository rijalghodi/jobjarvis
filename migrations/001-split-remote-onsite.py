"""One-off: split persona.remote_only + persona.locations into the two offers.

    remote_only=1            -> remote_enabled=1, onsite_enabled=0
    "Remote" among locations -> remote_enabled=1, and onsite_enabled=1 too when
                                real places were named alongside it
    other locations          -> onsite_enabled=1, location_onsite=those places
    nothing at all           -> both off

location_remote starts empty either way: the old field never held a remote
region, only "Remote" as a flag.

A persona that had said nothing at all - remote_only=0 and no locations - keeps
saying nothing: both switches stay off, so location drops out of its scoring
exactly as it did before.

Backs up first, verifies, and restores the backup if anything does not match.
"""

from __future__ import annotations

import json
import shutil
import sqlite3
import sys
from datetime import datetime
from pathlib import Path

DB = Path("data/app.db")
NEW = {
    "remote_enabled": "BOOLEAN NOT NULL DEFAULT 0",
    "onsite_enabled": "BOOLEAN NOT NULL DEFAULT 0",
    "location_remote": "JSON",
    "location_onsite": "JSON",
}


def columns(connection: sqlite3.Connection) -> list[str]:
    return [row[1] for row in connection.execute("PRAGMA table_info(persona)")]


def main() -> int:
    if not DB.exists():
        print(f"no database at {DB.resolve()}")
        return 1

    backup = DB.with_name(f"{DB.name}.bak-{datetime.now():%Y%m%d-%H%M%S}")
    shutil.copy2(DB, backup)
    print(f"backed up to {backup}")

    connection = sqlite3.connect(DB, isolation_level=None)
    try:
        existing = columns(connection)
        if "remote_only" not in existing and "remote_enabled" in existing:
            print("already migrated - nothing to do")
            backup.unlink()
            return 0

        before = connection.execute("SELECT count(*) FROM persona").fetchone()[0]
        old = connection.execute(
            "SELECT id, slug, remote_only, locations FROM persona"
        ).fetchall()
        print(f"{before} persona(s) to carry across")

        connection.execute("BEGIN")
        for name, spec in NEW.items():
            if name not in existing:
                connection.execute(f"ALTER TABLE persona ADD COLUMN {name} {spec}")

        for persona_id, slug, remote_only, locations in old:
            places = json.loads(locations) if locations else []
            # The old location list offered "Remote" as a place, so that is how
            # people said it. It is the remote switch, not an on-site city.
            said_remote = any(place.strip().casefold() == "remote" for place in places)
            places = [place for place in places if place.strip().casefold() != "remote"]

            if remote_only:
                remote, onsite = 1, 0
            elif said_remote:
                remote, onsite = 1, 1 if places else 0
            elif places:
                remote, onsite = 0, 1
            else:
                # Nothing was ever stated: leave it that way.
                remote, onsite = 0, 0
            connection.execute(
                "UPDATE persona SET remote_enabled = ?, onsite_enabled = ?,"
                " location_remote = ?, location_onsite = ? WHERE id = ?",
                (remote, onsite, json.dumps([]), json.dumps(places), persona_id),
            )
            print(
                f"  #{persona_id} {slug}: remote_only={remote_only} places={places}"
                f" -> remote={remote} onsite={onsite} location_onsite={places}"
            )

        connection.execute("ALTER TABLE persona DROP COLUMN remote_only")
        connection.execute("ALTER TABLE persona DROP COLUMN locations")
        connection.execute("COMMIT")

        after = connection.execute("SELECT count(*) FROM persona").fetchone()[0]
        remaining = columns(connection)
        integrity = connection.execute("PRAGMA integrity_check").fetchone()[0]
        nulls = connection.execute(
            "SELECT count(*) FROM persona WHERE remote_enabled IS NULL"
            " OR onsite_enabled IS NULL OR location_remote IS NULL"
            " OR location_onsite IS NULL"
        ).fetchone()[0]

        print("integrity_check:", integrity)
        print("persona columns:", ", ".join(remaining))

        problems = []
        if before != after:
            problems.append(f"persona count changed: {before} -> {after}")
        for name in NEW:
            if name not in remaining:
                problems.append(f"{name} was not added")
        for gone in ("remote_only", "locations"):
            if gone in remaining:
                problems.append(f"{gone} is still present")
        if integrity != "ok":
            problems.append(f"integrity_check said {integrity!r}")
        if nulls:
            problems.append(f"{nulls} row(s) left with a NULL in the new columns")

        if problems:
            connection.close()
            shutil.copy2(backup, DB)
            print("\nFAILED, backup restored:")
            for problem in problems:
                print(f"  - {problem}")
            return 1

        print("\nok")
        return 0
    finally:
        try:
            connection.close()
        except sqlite3.ProgrammingError:
            pass


if __name__ == "__main__":
    sys.exit(main())
