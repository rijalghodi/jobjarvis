# JobJarvis — Design

A personal job-hunting tool: it collects jobs from company ATS boards, scores them
against your preferences, tailors a CV for the ones you want, and applies.

Built for one person, but built well enough to clone and run.

---

## 1. Posture

| | |
|---|---|
| **Users** | One (you). Personas replace multi-user accounts. |
| **Hosting** | Local, Docker, one container. |
| **Budget** | No infrastructure cost. LLM usage is the only spend. |
| **Risk** | Personal use. ATS board APIs are public and documented; later phases touch sources that are less welcoming. |

The app is deliberately *not* a SaaS. There is no sign-up, no tenancy, no billing,
no abuse handling. Anyone who wants it clones the repo and runs it with their own
API key.

---

## 2. Stack

| Layer | Choice | Why |
|---|---|---|
| API | **FastAPI** | Routes are functions. No app registry, no settings module, no signals. |
| ORM | **SQLModel** | Pydantic models that are also tables. One definition, not two. |
| Database | **SQLite** (`data/app.db`) | One file. No server to run or back up separately. |
| Frontend | **React + shadcn/ui**, built by **Vite** | Composable components; the look should be good enough that cloning it is attractive. |
| Scheduling | **APScheduler**, in-process | Daily scrape. No broker, so no Celery and no Redis. |
| PDF | **LaTeX** via **Tectonic** | Your own template. Tectonic fetches only the packages the document uses, so the image stays small instead of 2–4 GB. Debian does not package it; the image installs the pinned static musl binary from the GitHub release. |
| LLM | **Claude `claude-sonnet-5-5`** | CV tailoring and cover letters are well-specified transformations, not deep reasoning. |
| Runtime | **Python 3.13**, single container | Nothing to orchestrate. |

**Rejected, and why:** Django (the weight is in settings, apps, middleware and the
admin, not in templates); Postgres and Redis (nothing here needs them for one user);
Celery/RQ (no broker, and scraping is a command, not a request); Go (no
`python-jobspy`, no Playwright bindings, no LLM-first SDKs).

---

## 3. Storage

Two homes, split by one rule: **SQLite for anything you query, files for anything you open.**

```
data/                       # gitignored; the whole app state lives here
├── app.db                  # jobs, personas, preferences, answers, applications, settings
├── boards.yaml             # curated list of ATS board tokens
├── personas/
│   └── <persona>/
│       ├── cv.yaml         # master CV — written through a form, stored as a file
│       └── applications/   # every generated PDF, kept forever
└── templates/
    └── cv.tex              # LaTeX template you own
```

`cv.yaml` is a file rather than a row so you can open it, diff it, or put it in git.
The form is the interface; the file is the truth.

---

## 4. Domain model

```
Persona ─┬─ preferences         (role keywords, seniority, salary floor,
         │                       job types, timezone, locations, remote)
         ├─ cv.yaml             (on disk)
         ├─ AnswerBank[]        (question → stored answer)
         ├─ AutoSettings        (enabled, min score, daily cap, allow cover letter)
         └─ Application[]

Job ─────┬─ source              ("greenhouse" | "lever")
         ├─ external_id         UNIQUE with source
         ├─ fingerprint         normalized (company, title, location)
         ├─ raw fields          title, company, location, salary, type, description
         ├─ status              active | expired
         └─ first_seen / last_seen

Application ─┬─ persona, job
             ├─ cv_pdf_path     the exact file that was sent
             ├─ answers_sent    snapshot, not a reference
             ├─ cover_letter    full text, kept as history
             ├─ status          prepared | submitted | rejected | interview | offer
             └─ notes
```

**Retention.** Jobs are marked `expired` after 2 months (configurable) and **never
deleted**. Applications are permanent. A posting goes stale; your history doesn't.

**`fingerprint` exists from day one** even though v1 has nothing to deduplicate.
When a second source lands, the same company+title+location collapses into one job
with no backfill and no re-scrape.

---

## 5. Pipeline

```
  scrape (CLI, daily 06:00)        score (SQL)          tailor (Claude)        apply (ATS API)
  ──────────────────────────  →  ───────────────  →  ──────────────────  →  ────────────────
  boards.yaml → Greenhouse       weighted filters      cv.yaml + job →        POST fields + PDF
  + Lever public APIs            → 0–100               JSON → cv.tex
  → upsert on (source, id)                             → Tectonic → PDF
```

### Scraping

A CLI command, never an HTTP request — it takes minutes and would time out any
browser. APScheduler runs it on a timer (default 06:00 daily, user-configurable).
The UI only ever reads what is already in the database, and shows when the last run
finished.

Greenhouse and Lever board endpoints are public and need no key:

```
https://boards-api.greenhouse.io/v1/boards/{token}/jobs
https://api.lever.co/v0/postings/{token}?mode=json
```

**Neither publishes a directory of its customers**, so `boards.yaml` is curated by
hand — roughly 50 companies you'd genuinely join. This is the one real cost of the
ATS-first decision: reliability and real applications, but no discovery. Phase 2
(LinkedIn) is what fixes discovery.

### Matching

Deterministic, 0–100, pure SQL. Weighted points for title-keyword hits, seniority
match, salary inside range, location/timezone fit, job type. No LLM, no embeddings:
scoring runs over every job on every scrape, and the LLM belongs where it earns its
cost — on jobs you've chosen.

The score is shown with its reasons: *"82 — title + salary + remote, missed seniority."*
Weights are hand-tunable.

### Tailoring

`cv.yaml` + job description → Claude → **structured JSON** (tailored summary,
selected and reworded bullets, reordered skills) → fills `cv.tex` → Tectonic → PDF.

The model never produces the document. It produces content; the template produces
the layout. Changing how every CV looks is then a CSS-equivalent edit in one `.tex`
file, not a re-prompt.

### Cover letters

Generated fresh for **every** job. The previous letter is passed to Claude as a
**tone and structure reference only** — company-specific content is always
regenerated. All letters are kept as history and are visible.

The mechanism matters: pre-filling the last letter would be one distracted click
away from sending Company A's letter to Company B, by name.

### Custom questions

Postings carry their own questions ("Years with Python?", "Visa sponsorship?").
Each persona has an **answer bank**: you answer once, it's reused forever. Genuinely
new questions get a Claude draft you edit. The bank is also what makes auto mode
safe — see below.

### Applying

Greenhouse and Lever expose application APIs, so this is a POST of fields and the
PDF, not browser form-filling.

**Manual mode (default).** The app prepares everything — tailored CV, filled fields,
drafted answers — and you review and submit. The review screen is the point: it's
where a hallucinated bullet gets caught before an employer reads it.

**Auto mode.** Per persona, never global. Gated on:

- minimum match score
- maximum applications per day (default 10)
- **any unanswered custom question drops the application into the manual queue**
- sending a cover letter without review requires explicit per-persona opt-in

Every scheduled run logs what it scraped, applied to, and skipped, visible on the
Applications screen. The UI is the notification; there is no email or push.

---

## 6. Screens

Six, and no more. Each one traces to a decision above.

1. **Personas** — list, CV form, preferences, answer bank, auto settings
2. **Jobs** — filtered list with scores and match reasons
3. **Job detail** — description, and *Prepare application*
4. **Review & submit** — tailored CV preview, answers, cover letter, Submit
5. **Applications** — history, status, the exact PDF sent, auto-run log
6. **Settings** — schedule, retention, sources, API key

---

## 7. Configuration & secrets

The Anthropic API key is pasted into a **UI form** and stored in `app.db` — nobody
should have to edit a dotfile to get started. Guards:

- `data/` is in `.gitignore` from the first commit
- the key is masked in the UI once saved
- the README says plainly that it is stored unencrypted
- `ANTHROPIC_API_KEY` as an env var overrides it

Encryption at rest would be theatre: the decryption key would sit in the same folder
on the same machine.

---

## 8. Phases

| Phase | Sources | Adds |
|---|---|---|
| **1 — this design** | Greenhouse, Lever | Full pipeline end to end: scrape → score → tailor → apply |
| **2** | + LinkedIn (`python-jobspy`), Ashby | **Discovery** — find companies you didn't know were hiring, then add their board token. Deduplication switches on. LinkedIn applying needs browser automation and is fragile. |
| **3** | + Glints, Jobstreet | Indonesia/SEA coverage. Custom scrapers; the hardest work. |

Widening intake is a configuration change, not an architectural one. The pipeline is
proven narrow first, on a source that doesn't rate-limit, so that a failure is
unambiguously your own bug.

---

## 9. Decisions recorded against advice

Kept here so a future reader (or a future you) knows these were deliberate.

- **Auto mode exists.** The recommendation was review-always, on the grounds that
  these are real applications sent under your real name. Accepted with guardrails
  instead: score threshold, daily cap, per-persona scope, manual fallback on unknown
  questions.
- **API key in the database, not `.env`.** Chosen for the clone-and-run experience.
  Mitigated by the four guards in §7.

And one correction made during design: ATS-first was recommended for reliability
without initially flagging that it provides **no job discovery**. That cost is real,
is named in §5, and is what phase 2 exists to solve.
