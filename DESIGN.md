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
| CV templating | **Jinja2** with LaTeX-safe delimiters | The template is a text file you own. See §6. |
| PDF | **LaTeX** via **Tectonic** | Tectonic fetches only the packages a document uses, so the image stays small instead of 2–4 GB. Debian does not package it; the image installs the pinned static musl binary from the GitHub release, then **compiles a throwaway document at build time** to warm the package cache. |
| LLM | **Anthropic or OpenAI**, selectable | Tailoring and cover letters are well-specified transformations, not deep reasoning. The provider is a *setting*, not a dependency: one interface, two adapters. |
| Runtime | **Python 3.13**, single container | Nothing to orchestrate. |

**Rejected, and why:** Django (the weight is in settings, apps, middleware and the
admin, not in templates); Postgres and Redis (nothing here needs them for one user);
Celery/RQ (no broker, and scraping is a command, not a request); Go (no
`python-jobspy`, no Playwright bindings, no LLM-first SDKs).

**TypeScript was evaluated and rejected**, late, after the Python was working. It
was feasible — Hono, `node:sqlite` on Node 24, Zod — and would have given one
language end to end with types shared between the API and the React app. It lost on
one point: `python-jobspy`, which phase 2 depends on, has no credible TypeScript
equivalent (the nearest port serves ~1,400 downloads a week against Hono's 116M).
Recorded because the reasoning will look wrong without it.

### Migrations

There are none. `SQLModel.metadata.create_all()` creates *missing* tables and never
alters an existing one, so a new column is silently ignored on an existing database.
Schema changes are applied by **migrating fresh**: drop `data/app.db` and rebuild.
That is affordable because jobs are re-scrapable and nothing else in the database is
irreplaceable — until the first real application exists, at which point this
decision needs revisiting in favour of Alembic.

---

## 3. Storage

One rule: **SQLite for anything you query or version; files only for what a
compiler or a reader must open.**

```
data/                          # gitignored; the whole application state lives here
├── app.db                     # jobs, personas, CV versions, boards, answers,
│                              #   applications, settings
├── personas/
│   └── <persona>/
│       └── applications/      # every generated PDF, kept forever
└── templates/
    └── cv/
        ├── default/           # ships with the app; editable in the UI; not removable
        │   ├── template.json
        │   ├── main.tex
        │   ├── jobjarvis.sty
        │   ├── sections/
        │   └── assets/
        └── <imported-name>/   # imported from ZIP; immutable; removable
```

**The CV lives in the database, not in a file.** It was a `cv.yaml` on disk,
justified as something you could open, diff and commit. Two-thirds of that was
false: `data/` is gitignored to protect the API key, so the file could never reach
git. The real argument is the other way round — see §4.

**Board tokens live in the database too.** They were a `boards.yaml`, which
contradicted the Settings screen in §8 that was always meant to manage them. A row
can also record whether a token last worked.

**Template bundles stay on disk**, because Tectonic resolves `\input`,
`\usepackage` and `\includegraphics` relative to a working directory. Stored in
SQLite, every render would have to write the bundle back out to a temp folder before
handing it to a tool that wanted a folder in the first place. A template is code,
like the React components, not a record.

---

## 4. Domain model

```
Persona ─┬─ preferences         (role keywords, seniority, salary floor,
         │                       job types, timezone, locations, remote)
         ├─ cv_template_name    which template its applications default to
         ├─ CvVersion[]         append-only history of the master CV
         ├─ Answer[]            answer bank (question → stored answer)
         ├─ AutoSettings        (enabled, min score, daily cap, allow cover letter)
         ├─ Filters             (include/exclude phrases, excluded companies)
         ├─ RightToWork         (countries, needs sponsorship)
         ├─ Screening           (notice period, relocation, travel, languages,
         │                       phone, LinkedIn, location, title, current pay)
         └─ Application[]

CvVersion ┬─ persona
          ├─ content            the CV document, JSON (§5)
          ├─ schema_version     which shape `content` is in
          ├─ note               "added the Acme role"
          └─ created_at         newest row = the current CV

Board ───┬─ source              "greenhouse" | "lever"
         ├─ token               the nickname in the board URL
         ├─ active
         └─ last_ok_at / last_error / last_job_count

Job ─────┬─ source
         ├─ external_id         UNIQUE with source
         ├─ fingerprint         normalized (company, title, location)
         ├─ raw fields          title, company, location, salary, type, description
         ├─ status              active | expired
         └─ first_seen / last_seen

Application ─┬─ persona, job
             ├─ cv_version_id     the master CV it was built from
             ├─ tailored_cv       the JSON actually rendered
             ├─ tailor_rationale  what was kept, dropped, reworded
             ├─ cv_template_name  free text, no foreign key
             ├─ cv_pdf_path       the exact file that was sent
             ├─ answers_sent      snapshot, not a reference
             ├─ cover_letter      full text, kept as history
             ├─ status            prepared | submitted | rejected | interview | offer
             └─ notes
```

**Why the CV is versioned.** An `Application` recorded the PDF it sent but nothing
about the CV data behind it. Edit your CV in March and the application you sent in
January silently loses its provenance: output kept, input gone. For a table whose
whole point is permanence, that is a hole. `CvVersion` is append-only — saving the
form inserts a row rather than overwriting one — so history accrues without anyone
remembering to snapshot it. `cv_version_id`, `tailored_cv` and `tailor_rationale`
together make every application reproducible and explainable after the fact.

**`cv_template_name` has no foreign key, deliberately.** You can delete a template,
and a two-year-old application must still open. Resolution: the named bundle if it
exists, otherwise `default`, with the UI saying which it used and why. The PDF in
`cv_pdf_path` is the real record and never changes, so a missing template degrades
the preview, never the history.

**Nothing is ever removed.** A job stays in the table once scraped, and
applications are permanent. There is no retention window and no expiry sweep: a
posting that disappears from a board is still what you were looking at yesterday,
and nobody wants a scheduler quietly hiding rows.

**`fingerprint` exists from day one** even though v1 has nothing to deduplicate.
When a second source lands, the same company+title+location collapses into one job
with no backfill and no re-scrape.

---

## 5. The CV document

One JSON shape, used for both the master CV and the tailored output, so the template
only ever learns one structure.

```json
{
  "schema_version": 1,

  "basics": {
    "name": "", "headline": "", "email": "", "phone": "", "location": "",
    "links": [{ "label": "GitHub", "url": "" }]
  },

  "summary": "Two or three sentences. Rewritten per job.",

  "experience": [
    {
      "id": "acme-senior-eng",
      "organisation": "", "role": "", "location": "",
      "start": "2023-01", "end": null,
      "bullets": [""],
      "tags": ["python", "mentoring"]
    }
  ],

  "education":      [{ "id": "", "institution": "", "qualification": "", "field": "", "start": "", "end": "", "notes": "" }],
  "skills":         [{ "group": "Languages", "skills": [""] }],
  "projects":       [{ "id": "", "name": "", "url": "", "summary": "", "bullets": [], "tags": [] }],
  "certifications": [{ "name": "", "issuer": "", "date": "", "url": "" }],
  "languages":      [{ "name": "", "level": "" }],

  "extra_sections": [
    { "title": "Volunteering", "entries": [{ "heading": "", "detail": "", "bullets": [] }] }
  ],

  "order": ["summary", "experience", "skills", "education", "projects", "certifications", "languages"]
}
```

Each choice carries weight:

| Choice | Why |
|---|---|
| `organisation`, not `company` | A barista works at a café, a nurse at a hospital. Not every persona is corporate. |
| `id` on experience and projects | Tailoring *selects and rewords*. Stable ids let the review screen say "kept these three, dropped that one, reworded this bullet" instead of diffing prose. |
| `tags` | A cheap deterministic pre-filter: choose candidate entries by tag overlap with the job before calling the model. Less cost, tighter focus. |
| `end: null` means present | No magic `"present"` string to parse in three places. |
| `"YYYY-MM"` strings | Sortable as text, no timezones; the template does the formatting. |
| `order[]` | A barista leads with skills, an engineer with experience. Reordering must not need a template edit. |
| `extra_sections` | Escape hatch. The schema should never be the reason you cannot say something. |
| `skills` and `entries`, never `items` | Jinja resolves `group.items` to the dictionary method, not the key, handing the template a bound method instead of data. `items`, `keys`, `values`, `get` and `copy` are all unusable as field names. Found by rendering, not by reading. |

`schema_version` is the shape of the document. A `CvVersion` row's `id` is the
history. They are different things and must not be conflated.

---

## 6. Template contract

A template is a **folder**, and its name is the folder name.

`default` ships with the app, is editable in the browser, and cannot be removed.
Every other bundle arrives by **ZIP import**, is **immutable** — removable, never
editable — and is rejected outright if it breaks the contract below.

### `template.json`, required

```json
{
  "name": "my-barista-cv",
  "label": "Barista / Hospitality",
  "description": "One page, no tech sections.",
  "entry": "main.tex",
  "cv_schema_version": 1,
  "builtin": false
}
```

`cv_schema_version` is the contract's teeth: when §5 changes shape, a template
declaring the old version warns instead of rendering a mangled PDF.

### The entry file is a Jinja2 template

Delimiters are chosen so they cannot collide with TeX's own braces:

| Purpose | Syntax |
|---|---|
| Value | `\VAR{ cv.basics.name }` |
| Block | `\BLOCK{ for role in cv.experience }` … `\BLOCK{ endfor }` |
| Comment | `\#{ ignored }` |

```latex
\BLOCK{ for role in cv.experience }
  \role{\VAR{ role.role }}{\VAR{ role.organisation }}%
       {\VAR{ role.start }--\VAR{ role.end or "present" }}
  \begin{itemize}
  \BLOCK{ for bullet in role.bullets }
    \item \VAR{ bullet }
  \BLOCK{ endfor }
  \end{itemize}
\BLOCK{ endfor }
```

Four names are in scope, and nothing else: **`cv`** (the tailored document from §5),
**`job`**, **`persona`**, **`today`**.

**Escaping is automatic.** Every substituted value is LaTeX-escaped
(`& % $ # _ { } ~ ^ \`) on the way in, so an employer called `R&D Partners` renders
instead of exploding. A template wanting raw TeX opts out per value with
`\VAR{ value|raw }`.

**Undefined names are a hard error.** `StrictUndefined`, so `cv.basics.nmae` fails
loudly in the preview rather than quietly rendering a blank line nobody notices
until an employer has the PDF.

**Only the entry file is templated.** `.sty`, `.cls` and `\input`-ed section files
pass through verbatim; Jinja delimiters inside a `.sty` would confuse more than they
help. A section file that needs data gets it from a macro the entry file defines.

**A LaTeX `%` comment is not a Jinja comment.** Jinja substitutes inside it, so a
delimiter written in one — even as documentation — is evaluated. Use `\#{ }`.

**A control word swallows the letters after it.** `\contactsep` followed directly by
`Indonesian` is read as `\contactsepIndonesian`, which is undefined. Terminate bare
macros with braces: `\contactsep{}`.

Both of those were found by rendering the shipped template, not by reading it. They
are why the preview button is part of the design rather than a nicety.

### Import rules

An imported ZIP is untrusted input and is validated before anything is written:

- **zip-slip rejected** — any entry with an absolute path, a `..` segment or a
  symlink fails the whole import
- **extension allowlist** — `.tex .sty .cls .json .png .jpg .jpeg .pdf .ttf .otf`;
  anything else is refused *by name*, so you know why
- **caps** — 64 files, 5 MB uncompressed
- a name already taken is refused, never merged; `default` can never be the target
- extraction goes to a temp directory, is validated there, then moved into place

Immutability is **verifiable, not merely unexposed**: the API rejects writes to any
non-builtin name, and the bundle's SHA-256 is recorded so the UI can say when a
bundle was changed on disk.

### A template is executable code

Measured, not assumed:

| | |
|---|---|
| `\write18{...}` shell escape | **blocked** — Tectonic disables it, and the app never passes `-Z shell-escape` |
| `\input{/etc/hostname}` | **allowed**, warning only — the contents reached the PDF |

So an imported template cannot run commands, but it *can* read text files the
process can reach and embed them in the PDF it produces. For a single-user tool on
your own machine that is an acceptable cost, and no sandbox is planned. But
importing a template you found online deserves the caution of running a script you
found online, and the import screen says so in one line.

Tectonic also **segfaults** (exit 139) on a malformed PNG, emitting only
`libpng error` — not a LaTeX error. The preview endpoint therefore treats *any*
non-zero exit as failure, shows raw stderr verbatim, and distinguishes a signal
death from a compile error.

---

## 7. Pipeline

```
  scrape (CLI, daily 06:00)        score                tailor (LLM)           apply (ATS API)
  ──────────────────────────  →  ───────────────  →  ──────────────────  →  ────────────────
  board table → Greenhouse       weighted checks      CvVersion + job →      POST fields + PDF
  + Lever public APIs            → 0–100              tailored JSON →
  → upsert on (source, id)                            template bundle
                                                      → Tectonic → PDF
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

The `token` is the company's nickname in its board URL —
`job-boards.greenhouse.io/stripe` is `stripe`. **Neither company publishes a
directory of its customers**, so the board list is curated by hand: roughly 50
companies you would genuinely join. This is the one real cost of the ATS-first
decision — reliability and real applications, but no discovery. Phase 2 (LinkedIn)
is what fixes discovery.

A token must be real: `lever/netflix` returns 404 because Netflix does not use
Lever. `last_error` and `last_job_count` on `Board` surface a dead token in the UI
instead of failing silently at 6am forever.

### Matching

Deterministic, 0–100. Weighted checks on title keywords, seniority, salary,
location/timezone, job type and description keywords, computed in Python over rows
SQL has coarsely narrowed — SQLite has no array operators to do it in one query. No LLM and no
embeddings: scoring runs over every job on every scrape, and the model belongs where
it earns its cost, on jobs you have chosen.

A criterion the persona has not configured is **not applicable**: it scores nothing
and is removed from the denominator, so a score always means "how well does this
job meet the preferences you actually stated". Counting unset preferences as matches
would put every job near 100 and make auto mode's threshold meaningless.

The score is shown with its reasons: *"82 — title + salary + remote, missed
seniority, job type not set."* Weights are hand-tunable.

**Vetoes are not scores.** Three persona settings remove a job from the list
rather than costing it points, because they are rules about where you will work,
not preferences to weigh: an excluded company, an excluded phrase in the
description, and a location naming a country you have no right to work in. A job
you will never take is not a 40% match. The list reports how many it hid, so the
gap is accounted for rather than mysterious.

The right-to-work veto is deliberately one-directional. Boards publish "Chicago"
and "Bengaluru" far more often than they publish a country, so `app/countries.py`
blocks only when the location **names** a country that is none of yours; remote
jobs, bare city names and empty locations all pass. A country missing from that
table reads as "no country named" and lets the job through — the safe direction.

**Two salary floors, not one.** An hourly rate and a yearly salary are both plain
integers and comparing them makes every contract role look underpaid. A job is
measured against the floor matching its pay period, which Lever publishes in
`salaryRange.interval` and Greenhouse never does; where it is missing the job type
decides — freelance, part-time and temporary are hourly, everything else yearly.

### Tailoring

Current `CvVersion` + job description → LLM → **the same JSON schema**, narrowed
and reworded → Jinja2 fills the template bundle's entry file → Tectonic → PDF.

The model never produces the document. It produces content; the template produces
the layout. Changing how every CV looks is a CSS-equivalent edit in one `.tex` file,
not a re-prompt.

What the model returns, what it dropped and why, and which template rendered it are
all stored on the `Application`.

### Cover letters

Generated fresh for **every** job. The previous letter is passed to the model as a
**tone and structure reference only** — company-specific content is always
regenerated. All letters are kept as history and are visible.

The mechanism matters: pre-filling the last letter would be one distracted click
away from sending Company A's letter to Company B, by name.

### Custom questions

Postings carry their own questions ("Years with Python?", "Visa sponsorship?").
Each persona has an **answer bank**: you answer once, it's reused forever. Genuinely
new questions get a drafted answer you edit. The bank is also what makes auto mode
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

## 8. Screens

Six, and no more. Each one traces to a decision above.

1. **Onboarding** — a stepper, shown instead of Jobs while no persona exists. One
   question per step; optional steps carry a Skip button; every list offers
   suggestions. The two steps that cannot be guessed — boards, and the model
   provider — explain what the thing is and where to get it, in place. Those two
   are also the two that belong to the *installation*: the first run answers them
   (eight steps), every later persona skips them (six) and changes them in
   Settings. Asking twice would imply the first answer did not count, and the
   second would be editing the same rows.
2. **Persona** and **Switch persona** — two screens, because they answer different
   questions. `/my-persona` is the active persona's own settings, a tabbed form
   (Preferences, CV, Screening, Answers, Auto mode), each tab saving on its own; it is in the nav
   because it is the one you open daily. `/personas` is the list you go to in order
   to add, clone or delete one; opening a card edits that persona, while **Use
   this** switches to it. Switching itself happens in the header dropdown without
   leaving the page, because losing the job you were reading to change persona is
   a poor trade.

   **Screening** holds what an application form asks for as *values* — notice
   period, relocation, travel, languages, phone, LinkedIn, where you live, your
   current title and pay — next to the **Answers** tab, which holds what it asks
   for as *sentences*. The split is the point: a form wants something to put in a
   box, and "when can you start" has five real answers, not a paragraph. Right to
   work lives here too, and is the only screening field that filters the list.
3. **Jobs** — scored list, best first, 25 to a page. Filters (search, minimum
   match, job type, salary, source, remote) live behind a **Filter** button rather
   than crowding the list, and each control carries the count it would leave. The
   salary filter says outright how few postings state pay, because hiding 1,516 of
   1,517 jobs without explanation reads as a bug. Changing a filter returns to page
   one: scoring re-ranks everything, so the old page 4 is not a slice of anything.
4. **Job detail** — a fact grid (company, location, salary, type) beside the score,
   the match reasons, the description, and the apply action. **Easy apply** when the
   source supports submission, **Tailor CV and cover letter** when it does not, with
   the reason stated. The tailored CV renders *into this page* — an inline PDF with
   a download link — because a new tab loses the posting you are tailoring against.
5. **Applications** — history, status, the exact PDF sent, the CV version and
   template behind it. Paged, and each row names its job: the id is the one thing
   about an application nobody needs to see.
6. **Settings** — five sections down the left, each addressable by URL so an error
   elsewhere can link to the control that fixes it: **General** (the daily
   scrape time), **Model provider** (keys, and a model menu listed by the provider
   itself), **Boards** (add, disable, see last error), **CV templates** (import ZIP,
   remove, edit `default`, preview), **Activity** (scrape history and Scrape now).

### Theme and colour

One token set, two themes: light, dark, and `system` — the default, held as a live
`matchMedia` subscription rather than a reading taken at startup. The class is set
by an inline script before first paint, because a theme decided after hydration is
a frame of the wrong one on every load.

Personas were once colour-coded from their id. That was dropped: the colour encoded
nothing a reader could use — it was an id wearing a hat — and eight accents made the
switcher louder than everything beside it. One primary accent, spent on whatever is
currently active, carries more.

A seventh screen was planned — *Review & submit* — and dropped. Submission is not
possible on either source (§7, Applying), so the screen would have been a preview
with a disabled button; the preview belongs on the job detail next to the posting
it was written for.

---

## 9. Configuration & secrets

API keys are pasted into a **UI form** and stored in `app.db` — nobody should have
to edit a dotfile to get started. One key per provider, and a setting that chooses
which provider is active. Guards:

- `data/` is in `.gitignore` from the first commit
- keys are masked in the UI once saved
- the README says plainly that they are stored unencrypted
- `ANTHROPIC_API_KEY` / `OPENAI_API_KEY` as env vars override the stored values

Encryption at rest would be theatre: the decryption key would sit in the same folder
on the same machine.

Model ids are settings, not constants. The Anthropic default is
`claude-sonnet-5-5`. The OpenAI default must be confirmed against
`GET /v1/models` before first use — published model ids move faster than this
document.

---

## 10. Phases

| Phase | Sources | Adds |
|---|---|---|
| **1 — this design** | Greenhouse, Lever | Full pipeline end to end: scrape → score → tailor → apply |
| **2** | + LinkedIn (`python-jobspy`), Ashby | **Discovery** — find companies you didn't know were hiring, then add their board token. Deduplication switches on. LinkedIn applying needs browser automation and is fragile. |
| **3** | + Glints, Jobstreet | Indonesia/SEA coverage. Custom scrapers; the hardest work. |

Widening intake is a configuration change, not an architectural one. The pipeline is
proven narrow first, on a source that doesn't rate-limit, so that a failure is
unambiguously your own bug.

---

## 11. Decisions recorded against advice

Kept here so a future reader (or a future you) knows these were deliberate.

- **Auto mode exists.** The recommendation was review-always, on the grounds that
  these are real applications sent under your real name. Accepted with guardrails
  instead: score threshold, daily cap, per-persona scope, manual fallback on unknown
  questions.
- **API keys in the database, not `.env`.** Chosen for the clone-and-run experience.
  Mitigated by the four guards in §9.
- **Imported templates are immutable.** Asked for directly. It costs the ability to
  tweak an imported bundle in place; it buys a template whose rendering cannot
  change under an application that already used it. `default` stays editable as the
  escape hatch.

### Corrections made during design

- **ATS-first was recommended without flagging that it provides no job discovery.**
  That cost is real, is named in §7, and is what phase 2 exists to solve.
- **The CV was put in a file and justified as git-diffable, in a directory this same
  document gitignores.** Wrong on its own terms. The database was the right home all
  along, and for a better reason than convenience: application provenance (§4).
- **Board tokens were put in a YAML file while §8 promised to manage them in the
  Settings screen.** Two sources of truth, one of them unreachable from the UI.
- **Matching was described as "pure SQL".** It is Python over SQL-narrowed rows;
  SQLite has no array operators to do otherwise.
- **The empty Jobs screen told the reader to edit `data/boards.yaml`** — a file this
  design had already replaced with a table. A first-run message is the one piece of
  copy a new reader is guaranteed to follow, and it pointed nowhere. Boards are now
  a required onboarding step instead.
- **The keyword fields silently dropped typed-but-unadded text.** The classic
  tag-input trap: type "backend engineer", press Continue, lose the word. The fields
  commit on blur.
- **Every screen hard-coded `neutral-*` and `bg-white`** while a full token set with
  a `.dark` variant sat unused in `index.css`, and `<body class="dark">` pinned the
  result. There was no theme, only a palette — and the switcher could not have
  worked whatever it set.
- **The nav's Persona item went to the persona *list*.** Switching is rare; editing
  the hunt you are on is daily. The common action was two clicks behind the rare one.
- **Lists were capped at 200 rows with no total and no second page.** With 1,517
  jobs collected that is not a list, it is a silent truncation.

**Retention was cut.** The General section asked "Keep jobs for [60] days", and
nobody could say what it bought. The answer was that a nightly sweep flipped old
rows to `expired` and hid them from the list — a setting whose only effect was to
make results vanish on a timer. The sweep, the setting and its API field are gone;
`JobStatus.expired` is left in the schema so an old database still loads, but
nothing writes it any more.

**Exclusions had to be vetoes, not weights.** The first instinct was a sixth
weighted criterion for "never show". It is wrong: a 10-point penalty still leaves
a gambling job at 70, and the whole point of writing the word down was never to
see it again. Weighing a rule turns it into a suggestion.

**A single salary floor was comparing rates to salaries.** `Job.salary_min` is an
integer with no unit attached, and Lever's parser used to throw away any band that
was not yearly precisely because of it. Keeping `salaryRange.interval` and holding
two floors makes the comparison honest, and makes hourly pay visible for the first
time.

**The right-to-work filter cannot be built from the data.** The first version
tested whether a location *contained* one of your countries, and blocked "Chicago"
on the spot — a positive test that hides everything the board leaves implicit, and
that would have silently removed most of the list. Inverting it to "block only what
names a country that is not yours" needed a country table, which `app/countries.py`
holds as plain, editable data rather than a dependency. It still cannot tell which
country "Dublin" is in, and does not pretend to.
