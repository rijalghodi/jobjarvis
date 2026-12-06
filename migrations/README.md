# Migrations

`create_all` creates missing tables and never alters an existing one, so a field
removed from or added to a model has to be applied here by hand. Each script
backs the database up first, verifies row counts and integrity afterwards, and
restores the backup if anything does not match. Running one twice is safe: it
reports that there is nothing to do and deletes its own backup.

Run them from the project root, with the app stopped:

    .venv/bin/python -I migrations/001-split-remote-onsite.py
    .venv/bin/python -I migrations/drop-column.py resumeversion note

`compose.yaml` bind-mounts `./data`, so the container and these scripts act on
the same `data/app.db`.

## What each one is for

| Script | Applies |
| --- | --- |
| `drop-column.py persona name` | personas identified by their role keywords |
| `drop-column.py persona resume_template_name` | the per-persona template setting |
| `001-split-remote-onsite.py` | `remote_only` + `locations` becoming the four remote/on-site fields |
| `drop-column.py resumeversion note` | one resume per persona instead of a version history |

The first two have already been applied. `drop-column.py` is general: give it a
table and a column.
