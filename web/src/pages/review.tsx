import { useParams } from "react-router-dom";

import { Notice } from "@/components/notice";
import { PageLayout } from "@/layouts/page-layout";

export function Review() {
  const { jobId } = useParams();

  return (
    <PageLayout
      title="Review & submit"
      description="Nothing is sent to an employer until you have read it here."
    >
      <Notice tone="warning" title="Not built yet.">
        This screen will show the tailored resume for job #{jobId}, the drafted cover letter, and
        every custom question with its answer — each editable — and a single Submit button that
        posts to the board&rsquo;s API.
      </Notice>
    </PageLayout>
  );
}
