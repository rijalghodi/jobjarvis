import type { ReactNode } from "react";
import type { UseFormReturn } from "react-hook-form";

import { ApiKeyStep } from "@/components/onboarding/api-key-step";
import { BoardsStep } from "@/components/onboarding/boards-step";
import { OnboardingResumeStep } from "@/components/onboarding/resume-step";
import { AutoFields } from "@/components/persona/auto-fields";
import { PreferencesFields } from "@/components/persona/preferences-fields";
import { ScreeningFields } from "@/components/persona/screening-fields";
import type { OnboardingForm } from "@/lib/persona-schema";
import type { ExtractedResume, ResumeDocument } from "@/types";

export type Step = {
  title: string;
  lead: string;
  optional?: boolean;
  /** Fields this step owns, so Continue only validates what is on screen. */
  fields?: (keyof OnboardingForm)[];
  body: ReactNode;
};

/** One step per thing you are setting up, not one per question.
 *
 * The four middle steps are the persona edit screen's tabs in the order you
 * would fill them, and they render the very same field groups — so nothing is
 * phrased one way here and another way there.
 */
export function buildSteps(
  form: UseFormReturn<OnboardingForm>,
  first: boolean,
  resume: {
    masterResume: ResumeDocument | null;
    setMasterResume: (next: ResumeDocument | null) => void;
    onResumeExtracted: (result: ExtractedResume) => void;
  },
): Step[] {
  const { control } = form;

  const steps: Step[] = [
    {
      title: first ? "What you are looking for" : "What this persona looks for",
      lead: first
        ? "JobJarvis collects jobs from company job boards, scores them against this, and tailors a resume for the ones you pick. Job titles matter most; leave anything else empty and it simply is not counted."
        : "How every job gets scored. Job titles matter most; leave anything else empty and it simply is not counted.",
      fields: ["role_keywords"],
      body: <PreferencesFields control={control} idPrefix="onboarding" />,
    },
    {
      title: "Your resume",
      lead: "The master copy. Each application starts here and is reworded for the job, so this never gets sent as-is. Upload a PDF to fill it in, or type it out.",
      optional: true,
      body: (
        <OnboardingResumeStep
          value={resume.masterResume}
          onChange={resume.setMasterResume}
          onExtracted={resume.onResumeExtracted}
        />
      ),
    },
    {
      title: "What application forms ask",
      lead: "The same handful of questions, every time. Answer them once and they are filled in for you.",
      optional: true,
      body: <ScreeningFields control={control} idPrefix="onboarding" currency="USD" />,
    },
    {
      title: "Applying on your behalf",
      lead: "Leave this on Manual to review everything first. You can turn it on later, once you trust the scores.",
      optional: true,
      body: <AutoFields control={control} idPrefix="onboarding" />,
    },
  ];

  // Boards and the API key belong to the installation, not to a persona. Asking
  // for them again on the second persona would imply the first one's answers did
  // not count — and the second would be editing the same rows. The first run sets
  // them up; after that both live in Settings.
  if (first) {
    steps.push(
      { title: "Where jobs come from", lead: "", body: <BoardsStep /> },
      { title: "Connect a model", lead: "", optional: true, body: <ApiKeyStep /> },
    );
  }

  return steps;
}
