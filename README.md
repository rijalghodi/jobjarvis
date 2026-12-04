# JobJarvis

A personal job-hunting tool. It collects jobs from company ATS boards, scores them
against your preferences, tailors a CV for the ones you want, and applies.

Built for one person. See [DESIGN.md](DESIGN.md) for why every piece is the way it is.

## Run it

```bash
docker compose up --build
```

Then open <http://localhost:8000>.

Everything the app owns lives in `./data` — database, personas, CVs, generated PDFs.
Back it up by copying the folder. It is gitignored.

## Develop

Two processes, because Vite serves the frontend with hot reload and proxies `/api`
to the Python app:

```bash
pip install -e .          # once
jobjarvis serve --reload  # :8000

cd web && yarn install    # once
yarn dev                  # :5173  <- open this one
```

## Commands

```bash
jobjarvis init     # create data/ and the database
jobjarvis scrape   # poll every configured board now
jobjarvis serve    # run the web app
```

Scraping also runs on a schedule — 06:00 daily by default, changeable in Settings.

## Configure

**Boards.** `data/boards.yaml` lists the company board tokens to poll. Neither
Greenhouse nor Lever publishes a directory of its customers, so this is curated by
hand. The token is the last part of the board URL:

```yaml
greenhouse:
  - stripe       # https://job-boards.greenhouse.io/stripe
lever:
  - netflix      # https://jobs.lever.co/netflix
```

**Anthropic API key.** Paste it into the Settings screen, or set `ANTHROPIC_API_KEY`
in the environment (which takes precedence). Note: when stored through the UI it is
held **unencrypted** in `data/app.db`. The `data/` folder is gitignored for that
reason — do not commit it or share it as a backup.

## PDF rendering

The tailored CV is rendered from a LaTeX template by
[Tectonic](https://tectonic-typesetting.github.io/). Debian does not package it, so
the Docker image installs the pinned static binary from the project's GitHub
release (`TECTONIC_VERSION` in the Dockerfile). Tectonic downloads only the TeX
packages a document actually uses, which is why the image is small rather than the
2-4 GB a full TeX Live would add.

For local development outside Docker, install it yourself:

```bash
brew install tectonic        # macOS
```

## Status

Built: the scrape pipeline (Greenhouse + Lever), scoring, personas, the job list,
settings, scheduling, retention.

Not built yet: preparing an application (CV tailoring, cover letter, answers) and
submitting it. Those screens exist and say so.
