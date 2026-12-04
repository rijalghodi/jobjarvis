import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';

import { NotBuilt, Page } from '@/components/page';
import { buttonVariants } from '@/components/ui/button';
import { api } from '@/lib/api';
import type { Job } from '@/types';

export function JobDetail() {
  const { jobId } = useParams();
  const [job, setJob] = useState<Job | null>(null);

  useEffect(() => {
    api.get<Job>(`/jobs/${jobId}`).then(setJob);
  }, [jobId]);

  if (!job) return <Page title="Job">Loading…</Page>;

  return (
    <Page
      title={job.title}
      description={`${job.company}${job.location ? ` · ${job.location}` : ''} · ${job.source}`}
      actions={
        <Link
          to={`/jobs/${job.id}/review`}
          className={buttonVariants()}
        >
          Prepare application
        </Link>
      }
    >
      <a className="text-sm underline" href={job.url} target="_blank" rel="noreferrer">
        Original posting
      </a>
      <article className="whitespace-pre-wrap rounded-lg border border-neutral-200 bg-white p-6 text-sm leading-relaxed">
        {job.description || 'No description was returned by the board.'}
      </article>
      <NotBuilt>
        Preparing an application — tailoring the CV, drafting the cover letter, filling the
        answers — is the next milestone and is not built yet.
      </NotBuilt>
    </Page>
  );
}
