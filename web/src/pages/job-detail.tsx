import { motion } from "motion/react";
import {
  ArrowLeft,
  Building2,
  CalendarDays,
  Download,
  ExternalLink,
  FileText,
  Globe,
  Loader2,
  MapPin,
  Wallet,
  Wand,
  Zap,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";

import { Notice } from "@/components/notice";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { usePersonas } from "@/api/personas";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import { ScoreDial, salaryLabel } from "@/pages/jobs";
import type { JobDetail as JobDetailShape, Prepared } from "@/types";

export function JobDetail() {
  const { jobId } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const { data: personas = [] } = usePersonas();
  const [detail, setDetail] = useState<JobDetailShape | null>(null);

  const paramPersona = searchParams.get("persona");
  const personaId =
    (paramPersona && personas.some((p) => p.id === Number(paramPersona))
      ? Number(paramPersona)
      : personas[0]?.id) ?? null;

  const [prepared, setPrepared] = useState<Prepared | null>(null);
  const [working, setWorking] = useState(false);
  const [problem, setProblem] = useState<{
    message: string;
    output?: string;
  } | null>(null);

  useEffect(() => {
    const suffix = personaId ? `?persona_id=${personaId}` : "";
    api.get<JobDetailShape>(`/jobs/${jobId}${suffix}`).then(setDetail);
  }, [jobId, personaId]);

  async function tailor() {
    if (!personaId) return;
    setWorking(true);
    setProblem(null);
    setPrepared(null);
    try {
      setPrepared(
        await api.post<Prepared>("/applications/prepare", {
          persona_id: personaId,
          job_id: Number(jobId),
          with_cover_letter: true,
        }),
      );
    } catch (error) {
      setProblem(readProblem(error));
    } finally {
      setWorking(false);
    }
  }

  if (!detail) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-6 w-24" />
        <Skeleton className="h-56 w-full rounded-xl" />
        <Skeleton className="h-64 w-full rounded-xl" />
      </div>
    );
  }

  const { job } = detail;

  return (
    <div className="space-y-6">
      <Link
        to="/jobs"
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition hover:text-foreground"
      >
        <ArrowLeft className="size-4" /> All jobs
      </Link>

      {/* The decision, above the fold: who, where, what it pays, how well it
          matches, and the one button that does something. */}
      <Card className="gap-0 py-0">
        <div className="flex flex-col gap-5 p-6 sm:flex-row sm:items-start">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              {job.remote && (
                <Badge className="bg-success/15 text-success">Remote</Badge>
              )}
              {job.job_type && (
                <Badge variant="secondary">{job.job_type}</Badge>
              )}
              <Badge variant="outline">{job.source}</Badge>
            </div>

            <h1 className="font-heading mt-2 text-2xl leading-tight font-semibold tracking-tight text-balance">
              {job.title}
            </h1>

            <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
              <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
                <Building2 className="size-4 opacity-60" />
                {job.company}
              </span>
              {job.location && (
                <>
                  <span aria-hidden>·</span>
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="size-4 opacity-60" />
                    {job.location}
                  </span>
                </>
              )}
            </p>
          </div>

          <ScoreDial score={detail.score} large />
        </div>

        <dl className="grid grid-cols-2 gap-px border-t border-border bg-border lg:grid-cols-4">
          <Fact
            icon={Wallet}
            label="Salary"
            value={salaryLabel(job)}
            fallback="Not published"
          />
          <Fact
            icon={Globe}
            label="Workplace"
            value={job.remote ? "Remote" : job.location}
          />
          <Fact icon={FileText} label="Employment" value={job.job_type} />
          <Fact
            icon={CalendarDays}
            label="Posted"
            value={
              job.posted_at
                ? new Date(job.posted_at).toLocaleDateString()
                : null
            }
          />
        </dl>

        <div className="flex flex-wrap items-center gap-2 border-t border-border p-6">
          {personas.length > 0 && (
            <Select
              value={personaId ? String(personaId) : ""}
              onValueChange={(next) => {
                setSearchParams({ persona: next }, { replace: true });
                setPrepared(null);
                setProblem(null);
              }}
            >
              <SelectTrigger className="w-48" aria-label="Persona for this job">
                <SelectValue placeholder="Choose persona" />
              </SelectTrigger>
              <SelectContent>
                {personas.map((persona) => (
                  <SelectItem key={persona.id} value={String(persona.id)}>
                    {persona.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}

          {detail.easy_apply ? (
            <Button size="lg" disabled={working || !personaId}>
              <Zap /> Easy apply
            </Button>
          ) : (
            <Button size="lg" onClick={tailor} disabled={working || !personaId}>
              {working ? <Loader2 className="animate-spin" /> : <Wand />}
              {working ? "Writing…" : "Tailor resume and cover letter"}
            </Button>
          )}

          <Button size="lg" variant="ghost" asChild>
            <a href={job.url} target="_blank" rel="noreferrer">
              Open posting <ExternalLink />
            </a>
          </Button>

          <span className="flex-1" />
          <p className="text-xs text-muted-foreground">
            Scored: {detail.reason}
          </p>
        </div>

        {!detail.easy_apply && (
          <p className="border-t border-border bg-muted/40 px-6 py-3 text-xs text-muted-foreground">
            {detail.apply_reason}
          </p>
        )}
      </Card>

      {problem && <Problem problem={problem} personaId={personaId} />}
      {prepared && <Result prepared={prepared} />}

      <Card>
        <CardHeader>
          <CardTitle>Description</CardTitle>
        </CardHeader>
        <CardContent>
          <article className="max-w-prose text-sm leading-relaxed whitespace-pre-wrap text-muted-foreground">
            {job.description || "No description was returned by the board."}
          </article>
        </CardContent>
      </Card>
    </div>
  );
}

function Fact({
  icon: Icon,
  label,
  value,
  fallback = "Not stated",
}: {
  icon: typeof Building2;
  label: string;
  value?: string | null;
  fallback?: string;
}) {
  return (
    <div className="bg-card px-6 py-4">
      <dt className="flex items-center gap-1.5 text-[11px] tracking-wide text-muted-foreground uppercase">
        <Icon className="size-3.5 inline" />
        <span className="text-trim">{label}</span>
      </dt>
      <dd
        className={cn(
          "mt-1 truncate text-sm",
          value ? "font-medium" : "text-muted-foreground",
        )}
      >
        {value || fallback}
      </dd>
    </div>
  );
}

/* ----------------------------------------------------------------- result -- */

function Result({ prepared }: { prepared: Prepared }) {
  const { rationale } = prepared;

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, ease: "easeOut" }}
    >
      <Card className="gap-0 py-0 ring-2 ring-primary/40">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border p-5">
          <div>
            <h2 className="font-heading font-semibold">
              Tailored for this job
            </h2>
            <p className="text-sm text-muted-foreground">
              Nothing has been sent — this is a draft to read.
            </p>
          </div>
          <div className="flex gap-2">
            <Button size="sm" variant="secondary" asChild>
              <a href={prepared.pdf_url} download>
                <Download /> Download PDF
              </a>
            </Button>
            <Button size="sm" variant="ghost" asChild>
              <Link to="/applications">All applications</Link>
            </Button>
          </div>
        </div>

        {prepared.template_fell_back && (
          <div className="p-5 pb-0">
            <Notice tone="warning">
              Rendered with <code>{prepared.template}</code> — the template this
              persona names was removed.
            </Notice>
          </div>
        )}

        {/* The PDF itself, in the page: a resume you have to download to check is a
            resume you will not check. */}
        <object
          data={prepared.pdf_url}
          type="application/pdf"
          className="h-[620px] w-full border-b border-border bg-muted"
        >
          <p className="p-5 text-sm text-muted-foreground">
            Your browser will not display the PDF inline.{" "}
            <a className="underline" href={prepared.pdf_url} download>
              Download it instead
            </a>
            .
          </p>
        </object>

        <div className="grid gap-6 p-5 lg:grid-cols-2">
          <div>
            <h3 className="font-heading mb-2 text-sm font-semibold">
              What changed
            </h3>
            <ul className="space-y-1 text-sm text-muted-foreground">
              <Change label="Kept" items={rationale.kept_experience} />
              <Change label="Dropped" items={rationale.dropped_experience} />
              <Change label="Reworded" items={rationale.reworded} />
            </ul>
            {rationale.notes && (
              <div className="mt-3">
                <Notice tone="warning" title="Gaps against this posting">
                  {rationale.notes}
                </Notice>
              </div>
            )}
          </div>

          {prepared.cover_letter && (
            <div>
              <h3 className="font-heading mb-2 text-sm font-semibold">
                Cover letter
              </h3>
              <p className="rounded-lg bg-muted/50 p-4 text-sm leading-relaxed whitespace-pre-wrap">
                {prepared.cover_letter}
              </p>
            </div>
          )}
        </div>

        <p className="border-t border-border px-5 py-3 text-xs text-muted-foreground">
          Read it before you use it — the bullets are rewritten by a model, and
          this screen is where a wrong one gets caught.
        </p>
      </Card>
    </motion.div>
  );
}

function Change({ label, items }: { label: string; items?: string[] }) {
  if (!items || items.length === 0) return null;
  return (
    <li>
      <span className="font-medium text-foreground">{label}:</span>{" "}
      {items.join(", ")}
    </li>
  );
}

function Problem({
  problem,
  personaId,
}: {
  problem: { message: string; output?: string };
  personaId: number | null;
}) {
  // Two of the three refusals are fixed on another screen, so the message that
  // names the fix also links to it — otherwise the reader has to go hunting.
  const fix = problem.message.includes("no resume yet")
    ? {
        to: personaId ? `/personas/${personaId}` : "/personas",
        label: "Fill in the resume",
      }
    : /api key|provider/i.test(problem.message)
      ? { to: "/settings?section=model", label: "Open model settings" }
      : null;

  return (
    <Notice tone="destructive" title={problem.message}>
      {fix && (
        <Link to={fix.to} className="font-medium underline underline-offset-2">
          {fix.label}
        </Link>
      )}
      {problem.output && (
        <pre className="mt-2 max-h-48 w-full overflow-auto rounded-lg bg-background/60 p-3 text-xs">
          {problem.output}
        </pre>
      )}
    </Notice>
  );
}

/** The API returns either a plain message or a render failure with tool output. */
function readProblem(error: unknown): { message: string; output?: string } {
  if (error instanceof Error) {
    try {
      const parsed = JSON.parse(error.message);
      if (parsed && typeof parsed === "object" && "message" in parsed) {
        return { message: String(parsed.message), output: parsed.output };
      }
    } catch {
      /* not JSON: fall through to the plain message */
    }
    return { message: error.message };
  }
  return { message: "Something went wrong." };
}
