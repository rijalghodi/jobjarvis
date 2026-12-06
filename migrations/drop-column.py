"""One-off: drop a column the model no longer declares.

`create_all` creates missing tables and never alters an existing one, so a
removed field has to be dropped by hand or SQLite keeps enforcing its NOT NULL.

Backs up first, verifies row counts and integrity after, and restores the backup
if anything at all does not match.

    python3 drop-column.py <table> <column>
"""

from __future__ import annotations

import shutil
import sqlite3
import sys
from datetime import datetime
from pathlib import Path

DB = Path("data/app.db")
TABLES = ("persona", "job", "application", "resumeversion", "answer")


def counts(connection: sqlite3.Connection) -> dict[str, int]:
    return {
        table: connection.execute(f"SELECT count(*) FROM {table}").fetchone()[0]
        for table in TABLES
    }


def columns(connection: sqlite3.Connection, table: str) -> list[str]:
    return [row[1] for row in connection.execute(f"PRAGMA table_info({table})")]


def main(table: str, column: str) -> int:
    if table not in TABLES:
        print(f"unknown table {table!r}; expected one of {', '.join(TABLES)}")
        return 1
    if not DB.exists():
        print(f"no database at {DB.resolve()}")
        return 1

    backup = DB.with_name(f"{DB.name}.bak-{datetime.now():%Y%m%d-%H%M%S}")
    shutil.copy2(DB, backup)
    print(f"backed up to {backup}")

    connection = sqlite3.connect(DB, isolation_level=None)
    try:
        if column not in columns(connection, table):
            print(f"{table}.{column} is already gone - nothing to do")
            backup.unlink()
            return 0

        before = counts(connection)
        print("before:", before)

        connection.execute("BEGIN")
        connection.execute(f"ALTER TABLE {table} DROP COLUMN {column}")
        connection.execute("COMMIT")

        after = counts(connection)
        remaining = columns(connection, table)
        integrity = connection.execute("PRAGMA integrity_check").fetchone()[0]
        orphans = connection.execute("PRAGMA foreign_key_check").fetchall()

        print("after: ", after)
        print("integrity_check:", integrity)
        print("foreign_key_check:", orphans or "clean")
        print(f"{table} columns:", ", ".join(remaining))

        problems = []
        if before != after:
            problems.append(f"row counts changed: {before} -> {after}")
        if column in remaining:
            problems.append(f"{table}.{column} is still present")
        if integrity != "ok":
            problems.append(f"integrity_check said {integrity!r}")
        if orphans:
            problems.append(f"foreign_key_check found {len(orphans)} orphan(s)")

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
    if len(sys.argv) != 3:
        print(__doc__)
        sys.exit(2)
    sys.exit(main(sys.argv[1], sys.argv[2]))
