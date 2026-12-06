import { ArrowLeft, ArrowRight, Check, Loader2 } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { useNavigate, useSearchParams } from "react-router-dom";

import { zodResolver } from "@hookform/resolvers/zod";

import { useCreatePersona, usePersonas } from "@/api/personas";
import { useUpdatePersonaResume } from "@/api/resumes";
import { Notice } from "@/components/notice";
import { buildSteps } from "@/components/onboarding/steps";
import { Button } from "@/components/ui/button";
import { BLANK_ONBOARDING, onboardingSchema, type OnboardingForm } from "@/lib/persona-schema";
import { cn } from "@/lib/utils";
import type { ExtractedResume, ResumeDocument } from "@/types";

export function Onboarding() {
  const navigate = useNavigate();
  const { data: personas = [] } = usePersonas();
  const createPersona = useCreatePersona();
  const updateResume = useUpdatePersonaResume();

  const [params] = useSearchParams();
  const cloneFrom = params.get("clone");

  const [step, setStep] = useState(0);
  const [failure, setFailure] = useState("");
  const [masterResume, setMasterResume] = useState<ResumeDocument | null>(null);

  const form = useForm<OnboardingForm>({
    resolver: zodResolver(onboardingSchema),
    defaultValues: BLANK_ONBOARDING,
  });

  function handleResumeExtracted(result: ExtractedResume) {
    setMasterResume(result.document);

    // The upload lives in the resume step, which comes after the preferences
    // one, so anything already answered is left alone: a guess from a PDF must
    // never overwrite what someone typed on purpose.
    const { persona: hints } = result;
    const values = form.getValues();

    if (hints.role_keywords.length > 0 && values.role_keywords.length === 0) {
      form.setValue("role_keywords", hints.role_keywords);
    }
    if (hints.seniority.length > 0 && values.seniority.length === 0) {
      form.setValue("seniority", hints.seniority);
    }
    if (hints.locations.length > 0 && values.location_onsite.length === 0) {
      form.setValue("location_onsite", hints.locations);
      form.setValue("onsite_enabled", true);
    }
    if (hints.include_keywords.length > 0 && values.include_keywords.length === 0) {
      form.setValue("include_keywords", hints.include_keywords);
    }
    if (hints.phone && !values.phone) form.setValue("phone", hints.phone);
    if (hints.linkedin_url && !values.linkedin_url) {
      form.setValue("linkedin_url", hints.linkedin_url);
    }
    if (hints.current_title && !values.current_title) {
      form.setValue("current_title", hints.current_title);
    }
    if (hints.languages.length > 0 && values.languages.length === 0) {
      form.setValue("languages", hints.languages);
    }
  }

  // A clone starts as a copy of the preferences and nothing else. It is told
  // apart by its keywords, so the person editing them is the one who makes it
  // distinct — there is no name to mark.
  useEffect(() => {
    if (!cloneFrom) return;
    const source = personas.find((persona) => persona.id === Number(cloneFrom));
    if (!source) return;
    form.reset({
      ...BLANK_ONBOARDING,
      role_keywords: [...source.role_keywords],
      seniority: [...source.seniority],
      job_types: [...source.job_types],
      remote_enabled: source.remote_enabled,
      onsite_enabled: source.onsite_enabled,
      location_remote: [...source.location_remote],
      location_onsite: [...source.location_onsite],
      include_keywords: [...source.include_keywords],
      exclude_keywords: [...source.exclude_keywords],
      exclude_companies: [...source.exclude_companies],
    });
  }, [cloneFrom, personas, form]);

  const first = personas.length === 0;
  const steps = buildSteps(form, first, {
    masterResume,
    setMasterResume,
    onResumeExtracted: handleResumeExtracted,
  });
  const current = steps[step]!;
  const last = step === steps.length - 1;

  async function next() {
    if (current.fields && !(await form.trigger(current.fields))) return;
    setStep(step + 1);
  }

  const submit = form.handleSubmit(async (values) => {
    setFailure("");
    try {
      const persona = await createPersona.mutateAsync(values);
      if (masterResume && persona.id) {
        await updateResume.mutateAsync({ id: persona.id, data: { document: masterResume } });
      }
      navigate("/jobs");
    } catch (problem) {
      setFailure(problem instanceof Error ? problem.message : "Could not save the persona.");
    }
  });

  return (
    <form onSubmit={submit} className="mx-auto max-w-2xl">
      <ol className="mb-8 flex gap-1.5" aria-label="Progress">
        {steps.map((item, index) => (
          <li
            key={item.title}
            aria-current={index === step ? "step" : undefined}
            className={cn(
              "h-1 flex-1 rounded-full transition",
              index < step ? "bg-primary" : index === step ? "bg-primary/40" : "bg-muted",
            )}
          />
        ))}
      </ol>

      <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
        Step {step + 1} of {steps.length}
        {current.optional && " · optional"}
      </p>

      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={current.title}
          initial={{ opacity: 0, x: 12 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -12 }}
          transition={{ duration: 0.15, ease: "easeOut" }}
        >
          <h1 className="mt-1 text-2xl font-semibold tracking-tight">{current.title}</h1>
          {current.lead && <p className="mt-2 text-muted-foreground">{current.lead}</p>}
          <div className="mt-6 space-y-4">{current.body}</div>
        </motion.div>
      </AnimatePresence>

      {failure && (
        <div className="mt-4">
          <Notice tone="destructive">{failure}</Notice>
        </div>
      )}

      <div className="mt-8 flex items-center gap-2 border-t border-border pt-5">
        {step > 0 && (
          <Button type="button" variant="ghost" onClick={() => setStep(step - 1)}>
            <ArrowLeft /> Back
          </Button>
        )}
        <span className="flex-1" />

        {current.optional && !last && (
          <Button type="button" variant="ghost" onClick={() => setStep(step + 1)}>
            Skip — fill this in later
          </Button>
        )}

        {last ? (
          <Button type="submit" disabled={form.formState.isSubmitting}>
            {form.formState.isSubmitting ? <Loader2 className="animate-spin" /> : <Check />}
            {form.formState.isSubmitting ? "Creating…" : "Create persona"}
          </Button>
        ) : (
          <Button type="button" onClick={next}>
            Continue <ArrowRight />
          </Button>
        )}
      </div>
    </form>
  );
}
