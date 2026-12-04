import { useParams } from 'react-router-dom';

import { NotBuilt, Page } from '@/components/page';

export function Review() {
  const { jobId } = useParams();

  return (
    <Page
      title="Review & submit"
      description="Nothing is sent to an employer until you have read it here."
    >
      <NotBuilt>
        <p className="font-medium">Not built yet.</p>
        <p className="mt-2">
          This screen will show the tailored CV for job #{jobId}, the drafted cover letter,
          and every custom question with its answer — each editable — and a single Submit
          button that posts to the board&rsquo;s API.
        </p>
      </NotBuilt>
    </Page>
  );
}
