import { AnimatePresence, motion } from "motion/react";
import {
  Building2,
  MapPin,
  Search,
  SlidersHorizontal,
  Wallet,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";

import { EmptyState } from "@/components/empty-state";
import { Notice } from "@/components/notice";
import { PagePagination } from "@/components/page-pagination";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Slider } from "@/components/ui/slider";
import { usePersonas } from "@/api/personas";
import { PageLayout } from "@/layouts/page-layout";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import type { Facets, Job, JobPage } from "@/types";

const PER_PAGE = 25;

type Filters = {
  personaId: number | null;
  q: string;
  minScore: number;
  jobTypes: string[];
  sources: string[];
  salaryMin: string;
  remoteOnly: boolean;
};

const BLANK: Filters = {
  personaId: null,
  q: "",
  minScore: 0,
  jobTypes: [],
  sources: [],
  salaryMin: "",
  remoteOnly: false,
};

export function Jobs() {
  const { data: personas = [], isLoading: loading } = usePersonas();
  const [page, setPage] = useState<JobPage | null>(null);
  const [facets, setFacets] = useState<Facets | null>(null);
  const [filters, setFilters] = useState<Filters>(BLANK);
  const [offset, setOffset] = useState(0);
  const [open, setOpen] = useState(false);

  const activePersona = useMemo(
    () => personas.find((persona) => persona.id === filters.personaId) ?? null,
    [personas, filters.personaId],
  );

  const active =
    (filters.q ? 1 : 0) +
    (filters.minScore > 0 ? 1 : 0) +
    filters.jobTypes.length +
    filters.sources.length +
    (filters.salaryMin ? 1 : 0) +
    (filters.remoteOnly ? 1 : 0);

  const criteria = useMemo(() => {
    const params = new URLSearchParams();
    if (filters.personaId !== null)
      params.set("persona_id", String(filters.personaId));
    if (filters.q) params.set("q", filters.q);
    if (filters.minScore) params.set("min_score", String(filters.minScore));
    if (filters.salaryMin) params.set("salary_min", filters.salaryMin);
    if (filters.remoteOnly) params.set("remote_only", "true");
    filters.jobTypes.forEach((value) => params.append("job_type", value));
    filters.sources.forEach((value) => params.append("source", value));
    return params.toString();
  }, [filters]);

  // Changing a filter re-ranks everything, so page 4 of the old result set is
  // not page 4 of the new one. Going back to the first page is the only honest
  // answer; staying put would show an arbitrary slice.
  useEffect(() => setOffset(0), [criteria]);

  useEffect(() => {
    api.get<Facets>("/jobs/facets").then(setFacets);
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
    if (offset > 0) window.scrollTo({ top: 0, behavior: "smooth" });
  }, [offset]);

  if (loading) return <PageLayout title="Jobs">{<JobsSkeleton />}</PageLayout>;

  // A persona is required to score anything; the app routes first-run users to
  // onboarding, so this only appears if every persona was deleted.
  if (personas.length === 0) {
    return (
      <PageLayout title="Jobs">
        <EmptyState title="No persona yet">
          Jobs are scored against a persona.{" "}
          <Link className="underline" to="/onboarding">
            Create one
          </Link>
          .
        </EmptyState>
      </PageLayout>
    );
  }

  return (
    <PageLayout
      title="Jobs"
      description={
        activePersona
          ? `Scored against ${activePersona.name}. Best first.`
          : "Best match across all personas."
      }
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <Select
            value={
              filters.personaId === null ? "all" : String(filters.personaId)
            }
            onValueChange={(next) =>
              setFilters({
                ...filters,
                personaId: next === "all" ? null : Number(next),
              })
            }
          >
            <SelectTrigger className="w-48" aria-label="Filter by persona">
              <SelectValue placeholder="All personas" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All personas</SelectItem>
              {personas.map((persona) => (
                <SelectItem key={persona.id} value={String(persona.id)}>
                  {persona.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Button
            variant={open || active ? "default" : "outline"}
            size="lg"
            onClick={() => setOpen(!open)}
          >
            <SlidersHorizontal />
            Filter{active > 0 && ` · ${active}`}
          </Button>
        </div>
      }
    >
      {activePersona && activePersona.role_keywords.length === 0 && (
        <Notice
          tone="warning"
          title={`${activePersona.name} has no preferences yet, so nothing can be scored.`}
        >
          Every job below shows 0 because there is nothing to match against.{" "}
          <Link className="underline" to={`/personas/${activePersona.id}`}>
            Add role keywords
          </Link>{" "}
          and the list will sort itself.
        </Notice>
      )}

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            key="filters"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.18, ease: "easeOut" }}
            className="overflow-hidden"
          >
            <FilterPanel
              filters={filters}
              setFilters={setFilters}
              facets={facets}
              onClear={() => setFilters(BLANK)}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {page === null ? (
        <JobsSkeleton />
      ) : page.items.length === 0 ? (
        <EmptyJobs
          facets={facets}
          filtered={active > 0 || filters.personaId !== null}
          onClear={() => setFilters(BLANK)}
        />
      ) : (
        <div className="space-y-2.5">
          <PagePagination
            total={page.total}
            limit={page.limit}
            offset={page.offset}
            onChange={setOffset}
            unit="job"
          />
          <ul className="space-y-3">
            {page.items.map(
              ({ job, score, reason, persona_id, persona_name }) => (
                <JobRow
                  key={job.id}
                  job={job}
                  score={score}
                  reason={reason}
                  personaId={filters.personaId ?? persona_id ?? null}
                  personaName={
                    filters.personaId === null ? (persona_name ?? null) : null
                  }
                />
              ),
            )}
          </ul>
          {page.excluded > 0 && (
            <p className="text-xs text-muted-foreground">
              {page.excluded} job{page.excluded === 1 ? "" : "s"} hidden by{" "}
              {activePersona ? `${activePersona.name}’s` : "persona"}{" "}
              exclusions.
            </p>
          )}
          <PagePagination
            total={page.total}
            limit={page.limit}
            offset={page.offset}
            onChange={setOffset}
            unit="job"
          />
        </div>
      )}
    </PageLayout>
  );
}

function JobsSkeleton() {
  return (
    <ul className="space-y-3">
      {Array.from({ length: 5 }).map((_, index) => (
        <li key={index}>
          <Card>
            <CardContent className="flex gap-4">
              <Skeleton className="size-12 rounded-xl" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-4 w-2/3" />
                <Skeleton className="h-3 w-1/3" />
                <Skeleton className="h-3 w-1/2" />
                <Skeleton className="h-3 w-1/2" />
              </div>
            </CardContent>
          </Card>
        </li>
      ))}
    </ul>
  );
}

function JobRow({
  job,
  score,
  reason,
  personaId,
  personaName,
}: {
  job: Job;
  score: number;
  reason: string;
  personaId: number | null;
  personaName: string | null;
}) {
  const to = personaId
    ? `/jobs/${job.id}?persona=${personaId}`
    : `/jobs/${job.id}`;

  return (
    <li>
      <Link to={to} className="block">
        <Card className="transition hover:ring-2 hover:ring-primary/40">
          <CardContent className="flex gap-4">
            <ScoreDial score={score} />

            <div className="min-w-0 flex-1">
              <p className="truncate font-medium text-base">{job.title}</p>

              <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
                <span className="inline-flex items-center gap-1 text-sm">
                  <Building2 className="size-3.5 opacity-60" />
                  <span className="text-trim">{job.company}</span>
                </span>
                {job.location && (
                  <span className="inline-flex items-center gap-1 text-sm">
                    <MapPin className="size-3.5 opacity-60" />
                    <span className="text-trim">{job.location}</span>
                  </span>
                )}
                {salaryLabel(job) && (
                  <span className="inline-flex items-center gap-1 text-sm">
                    <Wallet className="size-3.5 opacity-60" />
                    <span className="text-trim">{salaryLabel(job)}</span>
                  </span>
                )}
              </div>

              <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                {personaName && (
                  <Badge variant="secondary">{personaName}</Badge>
                )}
                {job.remote && (
                  <Badge className="bg-success/15 text-success">Remote</Badge>
                )}
                {job.job_type && (
                  <Badge variant="secondary">{job.job_type}</Badge>
                )}
                <Badge variant="outline">{job.source}</Badge>
                <span className="text-xs text-muted-foreground">{reason}</span>
              </div>
            </div>
          </CardContent>
        </Card>
      </Link>
    </li>
  );
}

export function ScoreDial({
  score,
  large = false,
}: {
  score: number;
  large?: boolean;
}) {
  const tone =
    score >= 80
      ? "bg-success/15 text-success"
      : score >= 50
        ? "bg-primary/10 text-primary"
        : "bg-muted text-muted-foreground";

  return (
    <div
      className={cn(
        "flex shrink-0 flex-col items-center justify-center",
        tone,
        large ? "size-20 rounded-lg" : "size-14 rounded-md",
      )}
    >
      <span
        className={cn(
          "leading-none font-semibold",
          large ? "text-3xl" : "text-base",
        )}
      >
        {score}
      </span>
      <span className="text-[10px] tracking-wide uppercase opacity-70">
        score
      </span>
    </div>
  );
}

export function salaryLabel(job: Job) {
  if (!job.salary_min && !job.salary_max) return null;
  const currency = job.currency ?? "";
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
    <Card>
      <CardContent className="space-y-5">
        <div className="relative">
          <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            className="h-9 pl-9"
            placeholder="Search by job title or company, e.g. Stripe"
            value={filters.q}
            onChange={(event) =>
              setFilters({ ...filters, q: event.target.value })
            }
          />
        </div>

        <Row label="Minimum score">
          <Slider
            className="w-48"
            min={0}
            max={100}
            step={5}
            value={[filters.minScore]}
            onValueChange={([next]) =>
              setFilters({ ...filters, minScore: next ?? 0 })
            }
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
              <span className="text-sm text-muted-foreground">
                No board published a job type.
              </span>
            )}
          </div>
        </Row>

        <Row label="Salary per year">
          <Input
            type="number"
            className="w-44"
            placeholder="Minimum, e.g. 80000"
            value={filters.salaryMin}
            onChange={(event) =>
              setFilters({ ...filters, salaryMin: event.target.value })
            }
          />
          {facets && (
            <span className="text-xs text-muted-foreground">
              {facets.with_salary === 0
                ? "No job here states a salary — this filter would hide all of them."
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
          <Label className="font-normal">
            <Checkbox
              checked={filters.remoteOnly}
              onCheckedChange={(next) =>
                setFilters({ ...filters, remoteOnly: next === true })
              }
            />
            Remote only
            {facets && (
              <span className="text-xs text-muted-foreground">
                ({facets.remote} jobs)
              </span>
            )}
          </Label>
        </Row>

        <div className="border-t border-border pt-3">
          <Button variant="ghost" size="sm" onClick={onClear}>
            <X /> Clear filters
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

function Row({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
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
    <Badge
      variant={active ? "default" : "outline"}
      aria-pressed={active}
      asChild
    >
      <button type="button" onClick={onClick}>
        {children}
      </button>
    </Badge>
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
      <EmptyState title="No jobs collected yet.">
        JobJarvis reads company job boards once a day. Run the first one now
        from{" "}
        <Link className="underline" to="/settings?section=activity">
          Settings → Activity → Scrape now
        </Link>
        , or add more boards there first.
      </EmptyState>
    );
  }

  return (
    <EmptyState title="Nothing matches these filters.">
      {filtered && (
        <p>
          <button type="button" className="underline" onClick={onClear}>
            Clear them
          </button>{" "}
          to see all {facets?.total ?? ""} jobs.
        </p>
      )}
    </EmptyState>
  );
}
