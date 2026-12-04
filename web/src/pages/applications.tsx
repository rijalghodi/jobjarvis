import { useEffect, useState } from 'react';

import { Empty, Page } from '@/components/page';
import { Badge } from '@/components/ui/badge';
import { api } from '@/lib/api';
import type { Application, ScrapeRun } from '@/types';

export function Applications() {
  const [applications, setApplications] = useState<Application[]>([]);
  const [runs, setRuns] = useState<ScrapeRun[]>([]);

  useEffect(() => {
    api.get<Application[]>('/applications').then(setApplications);
    api.get<ScrapeRun[]>('/settings/runs').then(setRuns);
  }, []);

  return (
    <Page title="Applications" description="Permanent. Jobs expire; this does not.">
      {applications.length === 0 ? (
        <Empty>No applications yet.</Empty>
      ) : (
        <ul className="divide-y divide-neutral-200 overflow-hidden rounded-lg border border-neutral-200 bg-white">
          {applications.map((application) => (
            <li key={application.id} className="flex items-center gap-4 p-4 text-sm">
              <Badge variant="secondary">{application.status}</Badge>
              <span className="flex-1">Job #{application.job_id}</span>
              {application.auto && <span className="text-xs text-amber-700">auto</span>}
              <span className="text-neutral-400">
                {new Date(application.created_at).toLocaleDateString()}
              </span>
            </li>
          ))}
        </ul>
      )}

      <div>
        <h2 className="mb-2 text-sm font-medium text-neutral-500">Scrape runs</h2>
        {runs.length === 0 ? (
          <Empty>No scrape has run yet.</Empty>
        ) : (
          <ul className="divide-y divide-neutral-200 overflow-hidden rounded-lg border border-neutral-200 bg-white text-sm">
            {runs.map((run) => (
              <li key={run.id} className="flex items-center gap-4 p-3">
                <span className="text-neutral-400">
                  {new Date(run.started_at).toLocaleString()}
                </span>
                <span className="flex-1">
                  {run.boards} boards · {run.jobs_found} seen · {run.jobs_new} new
                  {run.applied ? ` · ${run.applied} applied` : ''}
                </span>
                {run.error && <span className="text-xs text-red-600">{run.error}</span>}
              </li>
            ))}
          </ul>
        )}
      </div>
    </Page>
  );
}
