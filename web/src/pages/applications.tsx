import { Bot, ExternalLink, FileDown } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { EmptyState } from "@/components/empty-state";
import { PagePagination } from "@/components/page-pagination";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { usePersonas } from "@/api/personas";
import { PageLayout } from "@/layouts/page-layout";
import { api } from "@/lib/api";
import type { ApplicationPage } from "@/types";

const PER_PAGE = 25;

const STATUS: Record<
  string,
  "default" | "secondary" | "outline" | "destructive"
> = {
  prepared: "secondary",
  submitted: "default",
  interview: "default",
  offer: "default",
  rejected: "destructive",
};

export function Applications() {
  const { data: personas = [] } = usePersonas();
  const [page, setPage] = useState<ApplicationPage | null>(null);
  const [offset, setOffset] = useState(0);
  const [personaId, setPersonaId] = useState<number | null>(null);

  useEffect(() => setOffset(0), [personaId]);

  useEffect(() => {
    const scope = personaId !== null ? `persona_id=${personaId}&` : "";
    api
      .get<ApplicationPage>(
        `/applications?${scope}limit=${PER_PAGE}&offset=${offset}`,
      )
      .then(setPage);
  }, [offset, personaId]);

  return (
    <PageLayout
      title="Applications"
      description="Every resume and cover letter you have had drafted, newest first."
      actions={
        personas.length > 0 && (
          <Select
            value={personaId === null ? "all" : String(personaId)}
            onValueChange={(next) =>
              setPersonaId(next === "all" ? null : Number(next))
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
        )
      }
    >
      {page === null ? (
        <Skeleton className="h-40 w-full rounded-xl" />
      ) : page.items.length === 0 ? (
        <EmptyState title="No applications yet.">
          Open a job and tailor a resume for it —{" "}
          <Link className="underline" to="/jobs">
            browse jobs
          </Link>
          .
        </EmptyState>
      ) : (
        <>
          <ul className="divide-y divide-border overflow-hidden rounded-xl bg-card ring-1 ring-foreground/10">
            {page.items.map((row) => (
              <li
                key={row.application.id}
                className="flex flex-wrap items-center gap-3 p-4"
              >
                <Badge variant={STATUS[row.application.status] ?? "secondary"}>
                  {row.application.status}
                </Badge>

                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{row.job_title}</p>
                  <p className="truncate text-sm text-muted-foreground">
                    {row.company}
                    {row.persona_name && ` · as ${row.persona_name}`}
                    {` · ${row.application.resume_template_name}`}
                  </p>
                </div>

                {row.application.auto && (
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Badge className="gap-1 bg-warning/15 text-warning">
                        <Bot /> auto
                      </Badge>
                    </TooltipTrigger>
                    <TooltipContent>Sent by auto mode</TooltipContent>
                  </Tooltip>
                )}

                <time
                  className="text-sm text-muted-foreground tabular-nums"
                  dateTime={row.application.created_at}
                >
                  {new Date(row.application.created_at).toLocaleDateString()}
                </time>

                {row.application.resume_pdf_path && (
                  <a
                    href={`/api/applications/${row.application.id}/resume.pdf`}
                    download
                    className={buttonVariants({
                      variant: "outline",
                      size: "sm",
                    })}
                  >
                    <FileDown /> Resume
                  </a>
                )}
                {row.job_url && (
                  <a
                    href={row.job_url}
                    target="_blank"
                    rel="noreferrer"
                    className={buttonVariants({
                      variant: "ghost",
                      size: "icon-sm",
                    })}
                    aria-label="Open the original posting"
                  >
                    <ExternalLink />
                  </a>
                )}
              </li>
            ))}
          </ul>

          <PagePagination
            total={page.total}
            limit={page.limit}
            offset={page.offset}
            onChange={setOffset}
            unit="application"
          />
        </>
      )}
    </PageLayout>
  );
}
