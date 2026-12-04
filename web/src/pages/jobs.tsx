import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

import { Empty, Page } from '@/components/page';
import { Input } from '@/components/ui/input';
import { api } from '@/lib/api';
import { usePersonas } from '@/lib/use-persona';
import type { ScoredJob } from '@/types';

export function Jobs() {
  const { personas, selected, select, loading } = usePersonas();
  const [jobs, setJobs] = useState<ScoredJob[]>([]);
  const [minScore, setMinScore] = useState(0);

  useEffect(() => {
    if (!selected) return;
    api
      .get<ScoredJob[]>(`/jobs?persona_id=${selected.id}&min_score=${minScore}`)
      .then(setJobs);
  }, [selected, minScore]);

  if (loading) return <Page title="Jobs">Loading…</Page>;

  if (personas.length === 0) {
    return (
      <Page title="Jobs">
        <Empty>
          Create a persona first — jobs are scored against one.{' '}
          <Link className="underline" to="/personas">
            Personas
          </Link>
        </Empty>
      </Page>
    );
  }

  return (
    <Page
      title="Jobs"
      description="Scored against the selected persona. Best first."
      actions={
        <div className="flex items-center gap-2">
          <select
            className="rounded-md border border-neutral-300 bg-white px-2 py-1.5 text-sm"
            value={selected?.id ?? ''}
            onChange={(event) => select(Number(event.target.value))}
          >
            {personas.map((persona) => (
              <option key={persona.id} value={persona.id}>
                {persona.name}
              </option>
            ))}
          </select>
          <label className="flex items-center gap-2 text-sm text-neutral-500">
            min score
            <Input
              type="number"
              className="w-20"
              value={minScore}
              onChange={(event) => setMinScore(Number(event.target.value))}
            />
          </label>
        </div>
      }
    >
      {jobs.length === 0 ? (
        <Empty>
          Nothing yet. Add board tokens to <code>data/boards.yaml</code>, then run a scrape
          from Settings.
        </Empty>
      ) : (
        <ul className="divide-y divide-neutral-200 overflow-hidden rounded-lg border border-neutral-200 bg-white">
          {jobs.map(({ job, score, reason }) => (
            <li key={job.id}>
              <Link to={`/jobs/${job.id}`} className="flex gap-4 p-4 hover:bg-neutral-50">
                <span className="w-10 shrink-0 text-lg font-semibold tabular-nums">
                  {score}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{job.title}</span>
                  <span className="block truncate text-sm text-neutral-500">
                    {job.company}
                    {job.location ? ` · ${job.location}` : ''} · {job.source}
                  </span>
                  <span className="mt-1 block text-xs text-neutral-400">{reason}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Page>
  );
}
