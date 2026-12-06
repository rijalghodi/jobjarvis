# JobJarvis

A personal job-hunting tool. It collects jobs from company job boards, scores them
against what you want, rewrites your resume for the ones you pick, and renders a PDF.

Built for one person. [DESIGN.md](DESIGN.md) explains why each piece is the way it is.

## Run it

```bash
docker compose up --build
```

Open <http://localhost:8000>. Use this if you just want it working: the image already
has Tectonic, so PDFs render.

Everything the app owns lives in `./data` — database, resumes, PDFs. It is gitignored.
Back it up by copying the folder.

## Run it from source

You need Python 3.13+, Node 22, pnpm, and Tectonic (only for PDFs).

```bash
python3 -m venv .venv
source .venv/bin/activate      # .venv\Scripts\activate on Windows
pip install -e .

cd web && pnpm install && pnpm build && cd ..

jobjarvis serve                # http://localhost:8000
```

One process serves the API and the built frontend. `data/` is created on first start.

Flags: `--port 8130`, `--host 127.0.0.1` (the default `0.0.0.0` is for the container).

### Working on the frontend

```bash
jobjarvis serve --reload       # :8000  API, restarts on Python edits
cd web && pnpm dev             # :5173  <- open this one
```

Open **5173**. Vite proxies `/api` to 8000 and hot-reloads. Port 8000 serves whatever
`pnpm build` last wrote, which is usually stale.

### Tectonic

Needed only to turn a resume into a PDF; everything else works without it.

```bash
brew install tectonic          # macOS
cargo install tectonic         # anywhere with Rust
```

On Debian/Ubuntu take the binary from the
[releases page](https://github.com/tectonic-typesetting/tectonic/releases).
The first render downloads ~42MB of TeX files and takes minutes; after that it is
instant. The cache sits in `data/cache/tectonic`.

## Commands

```bash
jobjarvis init      # create data/, the database and the default template
jobjarvis scrape    # poll every active board now
jobjarvis serve     # run the web app
jobjarvis render    # render the default template to preview.pdf
jobjarvis reset     # drop the database and rebuild it
```

`reset` refuses while any application exists.

## Database changes

`create_all` adds missing tables but never alters an existing one, so adding or
removing a model field needs a script in [migrations/](migrations/README.md). Each one
backs up first and restores on failure. Run them from the project root with the app
stopped.

## How it is laid out

```
app/         FastAPI app, models, scraping, scoring, tailoring
web/         React + Vite frontend (see .claude/rules/code-rule-fe.md)
templates/   the default resume template, copied into data/ on first run
migrations/  hand-written schema changes
data/        everything the app writes (gitignored)
```

## First run

With no persona yet, the app opens onboarding instead of the Jobs screen:

1. What you are looking for — job titles, seniority, location, salary
2. Your resume — upload a PDF to fill it in, or type it
3. What application forms ask — the repeated questions, answered once
4. Applying on your behalf — leave on Manual

The first run also asks for job boards and a model API key. Both belong to the install,
not to a persona, so later personas skip those two steps and you change them in
Settings.

## What is where

**Personas** (`/personas`) — a persona is one job hunt: its own preferences, resume,
answers and applications. The list is where you switch, clone or delete; clicking one
opens its tabs (Preferences, Resume, Screening, Answers, Auto mode), which save as you
type. A persona has no name of its own — it is labelled by the job titles it hunts for.
Deleting returns 409 while it has applications.

**Jobs** (`/jobs`) and **Applications** (`/applications`) — paged 25 at a time with the
real total, so "1–25 of 1,517" is honest.

**Settings** (`/settings`) — General (scrape time), Model provider, Boards, Resume
templates, Activity. Each section is linkable: `/settings?section=model`.

## Configuration

**Boards.** A token is the company nickname in its board URL —
`job-boards.greenhouse.io/stripe` is `stripe`. Neither Greenhouse nor Lever lists its
customers, so you add them by hand and the token has to be real. Each board records
whether its last poll worked. Scraping also runs daily at 06:00 by default.

**Model provider.** Anthropic or OpenAI. Paste a key in Settings, or set
`ANTHROPIC_API_KEY` / `OPENAI_API_KEY` in the environment — those win. **List models**
then asks the provider what the key can use. Collecting and scoring jobs needs no key;
only rewriting a resume and drafting a cover letter do.

Keys saved through the UI are stored **unencrypted** in `data/app.db`. Do not commit or
share that folder.

## Resume templates

A template is a folder under `data/templates/resume/`. `default` ships with the app and
is editable in the browser; anything else is imported as a ZIP in Settings and is
read-only.

```
template.json    name, label, entry file, schema version
main.tex         filled by Jinja2, then compiled
jobjarvis.sty    your layout commands, copied through as-is
sections/        \input-ed fragments, also as-is
assets/          images and fonts
```

`main.tex` uses LaTeX-safe Jinja delimiters — `\VAR{ cv.basics.name }`,
`\BLOCK{ for ... }` — with `cv`, `job`, `persona` and `today` in scope. Values are
escaped for you; an unknown name is an error. Full contract in the bundle's own
`README.md` and [DESIGN.md](DESIGN.md) section 6.

Hit **Preview** after every edit — it renders against a worked example and shows
Tectonic's error when it fails.

A template is code. It cannot run shell commands, but it can read files this app can
reach and put them in the PDF. Only import templates you trust.

## Applying

Neither Greenhouse nor Lever accepts an application without a key the company holds, so
there is no honest one-click apply. The job screen says so and offers **Tailor resume
and cover letter** instead: it rewrites your resume for that posting, renders the PDF,
and shows it inline. Where a source does support submission the button becomes **Easy
apply**.

Tailoring rebuilds the document from your master resume, matched by entry id. The model
only picks and rewords — it cannot invent an employer, a date or a job title.

`POST /api/applications/{id}/submit` returns 501 with the reason that source gives.
That is the one thing not built.
