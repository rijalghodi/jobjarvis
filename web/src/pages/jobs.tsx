import { Building2, MapPin, Search, SlidersHorizontal, Wallet, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';

import { Callout, Empty, Page, Panel } from '@/components/page';
import { Pagination } from '@/components/pagination';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { api } from '@/lib/api';
import { usePersonas } from '@/lib/use-persona';
import type { Facets, Job, JobPage } from '@/types';

const PER_PAGE = 25;

type Filters = {
  q: string;
  minScore: number;
  jobTypes: string[];
  sources: string[];
  salaryMin: string;
  remoteOnly: boolean;
};

const BLANK: Filters = {
  q: '',
  minScore: 0,
  jobTypes: [],
  sources: [],
  salaryMin: '',
  remoteOnly: false,
};

export function Jobs() {
  const { personas, selected, loading } = usePersonas();
  const [page, setPage] = useState<JobPage | null>(null);
  const [facets, setFacets] = useState<Facets | null>(null);
  const [filters, setFilters] = useState<Filters>(BLANK);
  const [offset, setOffset] = useState(0);
  const [open, setOpen] = useState(false);

  const active =
    (filters.q ? 1 : 0) +
    (filters.minScore > 0 ? 1 : 0) +
    filters.jobTypes.length +
    filters.sources.length +
    (filters.salaryMin ? 1 : 0) +
    (filters.remoteOnly ? 1 : 0);

  const criteria = useMemo(() => {
    const params = new URLSearchParams();
    if (selected) params.set('persona_id', String(selected.id));
    if (filters.q) params.set('q', filters.q);
    if (filters.minScore) params.set('min_score', String(filters.minScore));
    if (filters.salaryMin) params.set('salary_min', filters.salaryMin);
    if (filters.remoteOnly) params.set('remote_only', 'true');
    filters.jobTypes.forEach((value) => params.append('job_type', value));
    filters.sources.forEach((value) => params.append('source', value));
    return params.toString();
  }, [selected, filters]);

  // Changing a filter re-ranks everything, so page 4 of the old result set is
  // not page 4 of the new one. Going back to the first page is the only honest
  // answer; staying put would show an arbitrary slice.
  useEffect(() => setOffset(0), [criteria]);

  useEffect(() => {
    api.get<Facets>('/jobs/facets').then(setFacets);
  }, []);

  useEffect(() => {
    if (loading) return;
    setPage(null);
    const timer = setTimeout(() => {
      api
        .get<JobPage>(`/jobs?${criteria}&limit=${PER_PAGE}&offset=${offset}`)
        .then(setPage);
    }, 200);
    return () => clearTimeout(timer);
  }, [criteria, offset, loading]);

  useEffect(() => {
    if (offset > 0) window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [offset]);

  if (loading) return <Page title="Jobs">Loading…</Page>;

  // A persona is required to score anything; the app routes first-run users to
  // onboarding, so this only appears if every persona was deleted.
  if (personas.length === 0) {
    return (
      <Page title="Jobs">
        <Empty>
          Jobs are scored against a persona, and there is none yet.{' '}
          <Link className="underline" to="/onboarding">
            Create one
          </Link>
          .
        </Empty>
      </Page>
    );
  }

  return (
    <Page
      title="Jobs"
      description={
        selected
          ? `Scored against ${selected.name}. Best first.`
          : 'Pick a persona to see scores.'
      }
      actions={
        <Button
          variant={open || active ? 'default' : 'outline'}
          size="lg"
          onClick={() => setOpen(!open)}
        >
          <SlidersHorizontal />
          Filter{active > 0 && ` · ${active}`}
        </Button>
      }
    >
      {selected && selected.role_keywords.length === 0 && (
        <Callout
          tone="warn"
          title={`${selected.name} has no preferences yet, so nothing can be scored.`}
        >
          Every job below shows 0 because there is nothing to match against.{' '}
          <Link className="underline" to="/my-persona">
            Add role keywords
          </Link>{' '}
          and the list will sort itself.
        </Callout>
      )}

      {open && (
        <FilterPanel
          filters={filters}
          setFilters={setFilters}
          facets={facets}
          onClear={() => setFilters(BLANK)}
        />
      )}

      {page === null ? (
        <p className="py-10 text-center text-sm text-muted-foreground">Loading…</p>
      ) : page.items.length === 0 ? (
        <EmptyJobs facets={facets} filtered={active > 0} onClear={() => setFilters(BLANK)} />
      ) : (
        <>
          <Pagination
            total={page.total}
            limit={page.limit}
            offset={page.offset}
            onChange={setOffset}
            unit="job"
          />
          <ul className="space-y-2">
            {page.items.map(({ job, score, reason }) => (
              <JobRow key={job.id} job={job} score={score} reason={reason} />
            ))}
          </ul>
          <Pagination
            total={page.total}
            limit={page.limit}
            offset={page.offset}
            onChange={setOffset}
            unit="job"
          />
        </>
      )}
    </Page>
  );
}

function JobRow({ job, score, reason }: { job: Job; score: number; reason: string }) {
  return (
    <li>
      <Link
        to={`/jobs/${job.id}`}
        className="flex gap-4 rounded-xl bg-card p-4 ring-1 ring-foreground/10 transition hover:ring-2 hover:ring-primary/40"
      >
        <ScoreDial score={score} />

        <div className="min-w-0 flex-1">
          <p className="truncate font-medium">{job.title}</p>

          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
            <span className="inline-flex items-center gap-1">
              <Building2 className="size-3.5 opacity-60" />
              {job.company}
            </span>
            {job.location && (
              <span className="inline-flex items-center gap-1">
                <MapPin className="size-3.5 opacity-60" />
                {job.location}
              </span>
            )}
            {salaryLabel(job) && (
              <span className="inline-flex items-center gap-1">
                <Wallet className="size-3.5 opacity-60" />
                {salaryLabel(job)}
              </span>
            )}
          </div>

          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            {job.remote && <Tag tone="success">Remote</Tag>}
            {job.job_type && <Tag>{job.job_type}</Tag>}
            <Tag tone="outline">{job.source}</Tag>
            <span className="text-xs text-muted-foreground">{reason}</span>
          </div>
        </div>
      </Link>
    </li>
  );
}

export function ScoreDial({ score, large = false }: { score: number; large?: boolean }) {
  const tone =
    score >= 80
      ? 'bg-success/15 text-success'
      : score >= 50
        ? 'bg-primary/10 text-primary'
        : 'bg-muted text-muted-foreground';

  return (
    <div
      className={`flex shrink-0 flex-col items-center justify-center rounded-xl ${tone} ${
        large ? 'size-20' : 'size-12'
      }`}
    >
      <span
        className={`leading-none font-semibold tabular-nums ${large ? 'text-3xl' : 'text-base'}`}
      >
        {score}
      </span>
      <span className="mt-1 text-[10px] tracking-wide uppercase opacity-70">match</span>
    </div>
  );
}

export function Tag({
  children,
  tone = 'muted',
}: {
  children: React.ReactNode;
  tone?: 'muted' | 'success' | 'outline';
}) {
  const styles = {
    muted: 'bg-muted text-muted-foreground',
    success: 'bg-success/15 text-success',
    outline: 'ring-1 ring-foreground/15 text-muted-foreground',
  } as const;

  return (
    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${styles[tone]}`}>
      {children}
    </span>
  );
}

export function salaryLabel(job: Job) {
  if (!job.salary_min && !job.salary_max) return null;
  const currency = job.currency ?? '';
  const format = (value: number) => value.toLocaleString();
  if (job.salary_min && job.salary_max && job.salary_min !== job.salary_max) {
    return `${currency} ${format(job.salary_min)}–${format(job.salary_max)}`.trim();
  }
  return `${currency} ${format(job.salary_max ?? job.salary_min ?? 0)}`.trim();
}

/* ---------------------------------------------------------------- filters -- */

function FilterPanel({
  filters,
  setFilters,
  facets,
  onClear,
}: {
  filters: Filters;
  setFilters: (next: Filters) => void;
  facets: Facets | null;
  onClear: () => void;
}) {
  return (
    <Panel className="space-y-5">
      <div className="relative">
        <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          className="h-9 pl-9"
          placeholder="Search title or company"
          value={filters.q}
          onChange={(event) => setFilters({ ...filters, q: event.target.value })}
        />
      </div>

      <Row label="Minimum match">
        <input
          type="range"
          min={0}
          max={100}
          step={5}
          value={filters.minScore}
          onChange={(event) => setFilters({ ...filters, minScore: Number(event.target.value) })}
          className="w-48 accent-primary"
        />
        <span className="w-10 text-sm tabular-nums">{filters.minScore}</span>
      </Row>

      <Row label="Job type">
        <div className="flex flex-wrap gap-1.5">
          {(facets?.job_types ?? []).map(([value, count]) => (
            <Toggle
              key={value}
              active={filters.jobTypes.includes(value)}
              onClick={() =>
                setFilters({
                  ...filters,
                  jobTypes: filters.jobTypes.includes(value)
                    ? filters.jobTypes.filter((item) => item !== value)
                    : [...filters.jobTypes, value],
                })
              }
            >
              {value} <span className="opacity-60">{count}</span>
            </Toggle>
          ))}
          {facets && facets.job_types.length === 0 && (
            <span className="text-sm text-muted-foreground">No board published a job type.</span>
          )}
        </div>
      </Row>

      <Row label="Salary">
        <Input
          type="number"
          className="w-36"
          placeholder="Minimum"
          value={filters.salaryMin}
          onChange={(event) => setFilters({ ...filters, salaryMin: event.target.value })}
        />
        {facets && (
          <span className="text-xs text-muted-foreground">
            {facets.with_salary === 0
              ? 'No job here states a salary — this filter would hide all of them.'
              : `Only ${facets.with_salary} of ${facets.total} jobs state one; the rest will be hidden.`}
          </span>
        )}
      </Row>

      <Row label="Source">
        <div className="flex flex-wrap gap-1.5">
          {(facets?.sources ?? []).map(([value, count]) => (
            <Toggle
              key={value}
              active={filters.sources.includes(value)}
              onClick={() =>
                setFilters({
                  ...filters,
                  sources: filters.sources.includes(value)
                    ? filters.sources.filter((item) => item !== value)
                    : [...filters.sources, value],
                })
              }
            >
              {value} <span className="opacity-60">{count}</span>
            </Toggle>
          ))}
        </div>
      </Row>

      <Row label="Remote">
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            className="size-4 accent-primary"
            checked={filters.remoteOnly}
            onChange={(event) => setFilters({ ...filters, remoteOnly: event.target.checked })}
          />
          Remote only
          {facets && (
            <span className="text-xs text-muted-foreground">({facets.remote} jobs)</span>
          )}
        </label>
      </Row>

      <div className="border-t border-border pt-3">
        <Button variant="ghost" size="sm" onClick={onClear}>
          <X /> Clear filters
        </Button>
      </div>
    </Panel>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <span className="w-28 shrink-0 text-sm font-medium">{label}</span>
      {children}
    </div>
  );
}

function Toggle({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`rounded-full px-2.5 py-1 text-xs transition ${
        active
          ? 'bg-primary text-primary-foreground'
          : 'text-muted-foreground ring-1 ring-foreground/15 hover:ring-foreground/40'
      }`}
    >
      {children}
    </button>
  );
}

function EmptyJobs({
  facets,
  filtered,
  onClear,
}: {
  facets: Facets | null;
  filtered: boolean;
  onClear: () => void;
}) {
  if (facets && facets.total === 0) {
    return (
      <Empty>
        <p className="font-medium text-foreground">No jobs collected yet.</p>
        <p className="mt-2">
          JobJarvis reads company job boards once a day. Run the first one now from{' '}
          <Link className="underline" to="/settings?section=activity">
            Settings → Activity → Scrape now
          </Link>
          , or add more boards there first.
        </p>
      </Empty>
    );
  }

  return (
    <Empty>
      <p className="font-medium text-foreground">Nothing matches these filters.</p>
      {filtered && (
        <p className="mt-2">
          <button type="button" className="underline" onClick={onClear}>
            Clear them
          </button>{' '}
          to see all {facets?.total ?? ''} jobs.
        </p>
      )}
    </Empty>
  );
}
