# JobJarvis

A personal job-hunting tool. It collects jobs from company ATS boards, scores them
against your preferences, tailors a CV for the ones you want, and applies.

Built for one person. See [DESIGN.md](DESIGN.md) for why every piece is the way it is.

## Run it

```bash
docker compose up --build
```

Then open <http://localhost:8000>. This is the only path where PDF rendering works
out of the box, because the image carries Tectonic and a warmed TeX cache.

To run it on your own machine instead, see [Run it without Docker](#run-it-without-docker).

Everything the app owns lives in `./data` — database, personas, CVs, generated PDFs.
Back it up by copying the folder. It is gitignored.

## First run

With no persona in the database the app opens an eight-step onboarding instead of
the Jobs screen. One question per step, optional steps carry a **Skip** button, and
every list offers suggestions, because almost nobody can name a useful job keyword
from a blank field.

| Step | Asks for | Required |
| --- | --- | --- |
| 1 | A name for the hunt — name it after the hunt, not after yourself | yes |
| 2 | Role keywords: the largest part of the match score | yes |
| 3 | Seniority | no |
| 4 | Job type | no |
| 5 | Locations, and a remote-only switch | no |
| 6 | Minimum salary | no |
| 7 | Boards to poll — seeded with three, explained in place | yes |
| 8 | A model provider and API key | no |

Steps 7 and 8 are the two things a job hunt cannot be guessed from, so each one
explains what it is and where to get it rather than assuming you know. The key is
genuinely optional: collecting and scoring jobs needs no provider at all, and only
tailoring a CV and drafting a cover letter do.

Only the *first* run asks about boards and the model. Both belong to the
installation rather than to a persona, so a second persona is six steps, not eight,
and changes to either live in Settings afterwards.

## Personas

A persona is one job hunt: its own preferences, CV, answer bank and applications.
Two places deal with them, and they are not the same place:

- **Persona** in the nav (`/my-persona`) — the settings of the one you are on. A
  tabbed form: **Preferences**, **CV**, **Answers**, **Auto mode**, saving as you
  type. This is the screen you want nine times out of ten.
- **The switcher**, top right (`/personas`) — the list you go to in order to
  *change* which hunt you are on, or to add, clone or delete one. Adding runs
  onboarding; cloning copies the preferences and leaves the name blank.

Deleting refuses with a 409 while the persona has applications, since those are the
one thing here that cannot be recreated.

## Look and feel

**Theme.** Light, dark, or **system** — the default, and a live subscription: a
machine that flips to dark at sunset takes the app with it without a reload. The
switch is the three-way control in the header; the choice is remembered per
browser, and applied before first paint so there is no flash of the wrong theme.

Every colour on every screen comes from one set of tokens, so both themes are the
same design rather than two stylesheets that drifted apart. The accent is a single
primary colour, used for the thing that is currently active and for nothing else.

**Paging.** Jobs and applications come back a page at a time (25) with the size of
the whole set, so "1–25 of 1,517" is honest rather than "200, probably". Changing a
filter returns to the first page, because re-ranking makes page 4 of the old result
set meaningless.

## Run it without Docker

The app is one Python process. It serves the API and, if the frontend has been
built, the frontend too — so there is nothing to orchestrate.

### What you need

| | Version | Needed for |
| --- | --- | --- |
| Python | 3.13 or newer | the app |
| Node | 22 (20.19+ also works) | building the frontend |
| Yarn | 1.x — the repo has a `yarn.lock` | building the frontend |
| Tectonic | any | rendering CVs to PDF, and nothing else |

### One-time setup

```bash
git clone <this repo> && cd jobjarvis

python3 -m venv .venv
source .venv/bin/activate          # .venv\Scripts\activate on Windows
pip install -e .

cd web && yarn install && yarn build && cd ..
```

`pip install -e .` puts the `jobjarvis` command on your PATH for as long as the
virtualenv is active. `yarn build` writes `web/dist`, which the Python app serves;
skip it and you get a working API with no interface.

### Start it

```bash
jobjarvis serve                    # http://localhost:8000
```

That is the whole thing: database, scheduler, API and interface in one process. The
database and everything else appear under `./data` on first start — no `jobjarvis
init` needed, though the command exists if you want it to happen now.

Useful flags: `--port 8130` to move it, `--host 127.0.0.1` to stop it listening on
the network (the default `0.0.0.0` suits the container, not a laptop).

### Working on the frontend

Two processes, because Vite serves the frontend with hot reload and proxies `/api`
to the Python app:

```bash
jobjarvis serve --reload           # :8000  — API, restarts on Python edits
cd web && yarn dev                 # :5173  <- open this one
```

Open **5173**, not 8000: in this mode 8000 serves whatever `yarn build` last wrote,
which is almost certainly stale. Run `yarn build` again before going back to the
single-process setup.

### Tectonic, for PDFs

Everything works without it — scraping, scoring, filters, tailoring the CV text —
right up to the moment a PDF is produced, where **Tailor CV and cover letter** stops
with *"tectonic is not installed"*. Install it when you want the PDF:

```bash
brew install tectonic              # macOS
cargo install tectonic             # anywhere with Rust
```

Debian and Ubuntu do not package it; take the static binary from the
[releases page](https://github.com/tectonic-typesetting/tectonic/releases) and put
it on your PATH, which is what the Dockerfile does.

The first compile downloads ~42MB of TeX support files and takes minutes; after that
it is under a second. The cache lives in `data/cache/tectonic`, so it survives
restarts — unlike a fresh container, which is why the image bakes one in.

### Optional environment

Copy `.env.example` to `.env` if you would rather keep API keys out of the database;
see [Configure](#configure). Nothing in it is required.

## Commands

```bash
jobjarvis init           # create data/, the database and the default CV template
jobjarvis scrape         # poll every active board now
jobjarvis serve          # run the web app
jobjarvis render         # render the default template to preview.pdf
jobjarvis reset          # drop the database and rebuild it
```

There is no migration tool: `create_all` never alters an existing table, so a
schema change means `jobjarvis reset`. It refuses to run if any application exists,
because applications are the one thing here that cannot be recreated.

Scraping also runs on a schedule — 06:00 daily by default, changeable in Settings.

## Configure

**Boards.** Seeded in onboarding, managed thereafter on the Settings screen. A token is the company nickname in its
board URL — `job-boards.greenhouse.io/stripe` is `stripe`. Neither Greenhouse nor
Lever publishes a directory of its customers, so the list is curated by hand, and a
token has to be real: `lever/netflix` 404s because Netflix does not use Lever. Each
board records whether its last poll worked, so a dead token is visible instead of
failing silently every morning.

An existing `data/boards.yaml` is imported once, on first run, and then ignored.

**Model provider.** Anthropic or OpenAI, chosen in onboarding or in **Settings →
Model provider**. Once a key is saved, **List models** asks the provider itself what
that key can use (`GET /v1/models` on either side) and the model field becomes a
menu — a model id is the kind of setting that is wrong only once, halfway through
tailoring a CV. OpenAI's list is filtered to models that can hold a conversation;
embeddings, speech and image models are not offered. Paste a key
there, or set `ANTHROPIC_API_KEY` / `OPENAI_API_KEY` in the environment, which take
precedence; `JOBJARVIS_LLM_PROVIDER` forces the choice. Model ids are settings, not
constants — confirm the OpenAI one against `GET /v1/models` before first use.

Keys stored through the UI are held **unencrypted** in `data/app.db`. The `data/`
folder is gitignored for that reason — do not commit it or share it as a backup.

## PDF rendering

The tailored CV is rendered from a LaTeX template by
[Tectonic](https://tectonic-typesetting.github.io/). Debian does not package it, so
the Docker image installs the pinned static binary from the project's GitHub
release (`TECTONIC_VERSION` in the Dockerfile). Tectonic downloads only the TeX
packages a document actually uses, which is why the image is small rather than the
2-4 GB a full TeX Live would add.

Tectonic downloads ~42MB of TeX support files on its first compile: cold that takes
minutes, warm it is under a second. The image warms the cache at build time and
keeps it at `/srv/tectonic-cache`, outside the data volume, so a fresh container is
fast on its first render too.

Outside Docker you install it yourself — see
[Tectonic, for PDFs](#tectonic-for-pdfs).

## CV templates

A template is a folder under `data/templates/cv/`. `default` ships with the app and
is editable in the browser; anything else is imported as a ZIP on the Settings
screen and is **immutable** — removable, never editable.

```
data/templates/cv/default/
├── template.json     name, label, entry file, CV schema version
├── main.tex          the entry file: filled by Jinja2, then compiled
├── jobjarvis.sty     your layout commands, copied through verbatim
├── sections/         \input-ed fragments, also verbatim
└── assets/           images and fonts
```

The entry file uses LaTeX-safe Jinja delimiters — `\VAR{ cv.basics.name }`,
`\BLOCK{ for ... }`, `\#{ comment }` — and has `cv`, `job`, `persona` and `today` in
scope. Values are LaTeX-escaped automatically; an undefined name is a hard error.
The full contract is in `README.md` inside the bundle and in
[DESIGN.md](DESIGN.md) section 6.

Use **Preview** after every edit. It renders the template against a worked example
and shows Tectonic's own output when it fails — which is how you find out that a
`%` comment is not a Jinja comment, or that `\contactsep` swallows the word after it.

A template is executable code. It cannot run shell commands here, but it can read
text files this app can reach and embed them in the PDF. Import templates you wrote
or have read.

## Applying

Neither Greenhouse nor Lever lets an application be submitted without a per-board
API key the company holds, so there is no honest one-click apply for a board you do
not own. The job screen says so and offers **Tailor CV and cover letter** instead:
it rewrites the CV against that posting, renders the PDF, and shows it inline with a
download link. Where a source ever does support one-click submission the same button
becomes **Easy apply** — the capability is asked per job, not assumed.

Tailoring rebuilds the document from your master CV keyed by entry id. The model
only selects and rewords; it cannot invent an employer, a date or a job title,
because nothing it returns is used as a new entry.

## Settings

Five sections down the left, each addressable: `/settings?section=model` is a link
an error message elsewhere can send you to.

| Section | Holds |
| --- | --- |
| General | Scrape time, retention |
| Model provider | Active provider, keys, model menu |
| Boards | Add, disable, last error per board |
| CV templates | Import ZIP, remove, preview, edit `default` |
| Activity | Scrape history and **Scrape now** |

Scrape history used to sit under Applications. A run log is a fact about the
machine, not about the hunt, and it had nothing to do with the list above it.

## Status

Built: the scrape pipeline (Greenhouse + Lever), scoring, onboarding, personas and
the switcher, versioned CVs, board management, CV template bundles with ZIP import
and PDF preview, paged job and application lists, job filters and the job detail
screen, CV tailoring and cover letters against Anthropic or OpenAI, inline PDF
preview and download, light/dark/system theming, sectioned settings with a live
model menu, scheduling, retention.

Not built: submitting an application. `POST /api/applications/{id}/submit` returns
501 together with the reason that source gives for refusing.
