import { Bot, ExternalLink, FileDown } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

import { Empty, Page } from '@/components/page';
import { Pagination } from '@/components/pagination';
import { Badge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';
import { api } from '@/lib/api';
import { usePersonas } from '@/lib/use-persona';
import type { ApplicationPage } from '@/types';

const PER_PAGE = 25;

const STATUS: Record<string, 'default' | 'secondary' | 'outline' | 'destructive'> = {
  prepared: 'secondary',
  submitted: 'default',
  interview: 'default',
  offer: 'default',
  rejected: 'destructive',
};

export function Applications() {
  const { selected } = usePersonas();
  const [page, setPage] = useState<ApplicationPage | null>(null);
  const [offset, setOffset] = useState(0);
  const [mine, setMine] = useState(true);

  useEffect(() => setOffset(0), [mine, selected?.id]);

  useEffect(() => {
    const scope = mine && selected ? `persona_id=${selected.id}&` : '';
    api
      .get<ApplicationPage>(`/applications?${scope}limit=${PER_PAGE}&offset=${offset}`)
      .then(setPage);
  }, [offset, mine, selected?.id]);

  return (
    <Page
      title="Applications"
      description="Permanent. Jobs expire; this does not."
      actions={
        selected && (
          <label className="flex items-center gap-2 text-sm text-muted-foreground">
            <input
              type="checkbox"
              className="size-4 accent-primary"
              checked={mine}
              onChange={(event) => setMine(event.target.checked)}
            />
            Only {selected.name}
          </label>
        )
      }
    >
      {page === null ? (
        <p className="py-10 text-center text-sm text-muted-foreground">Loading…</p>
      ) : page.items.length === 0 ? (
        <Empty>
          <p className="font-medium text-foreground">No applications yet.</p>
          <p className="mt-2">
            Open a job and tailor a CV for it —{' '}
            <Link className="underline" to="/jobs">
              browse jobs
            </Link>
            .
          </p>
        </Empty>
      ) : (
        <>
          <ul className="divide-y divide-border overflow-hidden rounded-xl bg-card ring-1 ring-foreground/10">
            {page.items.map((row) => (
              <li key={row.application.id} className="flex flex-wrap items-center gap-3 p-4">
                <Badge variant={STATUS[row.application.status] ?? 'secondary'}>
                  {row.application.status}
                </Badge>

                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{row.job_title}</p>
                  <p className="truncate text-sm text-muted-foreground">
                    {row.company}
                    {row.persona_name && ` · as ${row.persona_name}`}
                    {` · ${row.application.cv_template_name}`}
                  </p>
                </div>

                {row.application.auto && (
                  <span
                    title="Sent by auto mode"
                    className="inline-flex items-center gap-1 rounded-full bg-warning/15 px-2 py-0.5 text-xs font-medium text-warning"
                  >
                    <Bot className="size-3" /> auto
                  </span>
                )}

                <time
                  className="text-sm text-muted-foreground tabular-nums"
                  dateTime={row.application.created_at}
                >
                  {new Date(row.application.created_at).toLocaleDateString()}
                </time>

                {row.application.cv_pdf_path && (
                  <a
                    href={`/api/applications/${row.application.id}/cv.pdf`}
                    download
                    className={buttonVariants({ variant: 'outline', size: 'sm' })}
                  >
                    <FileDown /> CV
                  </a>
                )}
                {row.job_url && (
                  <a
                    href={row.job_url}
                    target="_blank"
                    rel="noreferrer"
                    className={buttonVariants({ variant: 'ghost', size: 'icon-sm' })}
                    aria-label="Open the original posting"
                  >
                    <ExternalLink />
                  </a>
                )}
              </li>
            ))}
          </ul>

          <Pagination
            total={page.total}
            limit={page.limit}
            offset={page.offset}
            onChange={setOffset}
            unit="application"
          />
        </>
      )}
    </Page>
  );
}
