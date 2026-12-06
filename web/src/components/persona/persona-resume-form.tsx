import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import { usePersonaResume, usePersonaResumeVersions, useUpdatePersonaResume } from "@/api/resumes";
import { FormSection } from "@/components/form-section";
import { ResumeExperienceFields } from "@/components/persona/resume-experience-fields";
import { ResumeSkillsFields } from "@/components/persona/resume-skills-fields";
import { ResumePdfUpload } from "@/components/resume-pdf-upload";
import { SaveBar } from "@/components/save-bar";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { EMPTY_RESUME, resumeFormSchema, type ResumeForm } from "@/lib/resume-schema";
import type {
  ExtractedResume,
  ImportedResume,
  ResumeDocument,
  ResumeVersionSummary,
} from "@/types";

export function PersonaResumeForm({
  personaId,
  imported,
  onImported,
}: {
  personaId: number;
  imported: ImportedResume | null;
  onImported: (data: ExtractedResume, filename: string) => void;
}) {
  const { data: resumeOut, isLoading } = usePersonaResume(personaId);
  const { data: versions = [] } = usePersonaResumeVersions(personaId);

  if (isLoading || !resumeOut) return <Skeleton className="h-64 w-full rounded-xl" />;

  return (
    <ResumeEditor
      key={personaId}
      personaId={personaId}
      initialDocument={resumeOut.document ?? EMPTY_RESUME}
      versions={versions}
      imported={imported}
      onImported={onImported}
    />
  );
}

function ResumeEditor({
  personaId,
  initialDocument,
  versions,
  imported,
  onImported,
}: {
  personaId: number;
  initialDocument: ResumeDocument;
  versions: ResumeVersionSummary[];
  imported: ImportedResume | null;
  onImported: (data: ExtractedResume, filename: string) => void;
}) {
  const updateResume = useUpdatePersonaResume();

  const form = useForm<ResumeForm>({
    resolver: zodResolver(resumeFormSchema),
    defaultValues: { document: initialDocument, note: "" },
  });

  useEffect(() => {
    if (!imported) return;
    form.reset(
      {
        document: imported.data.document,
        note: `Imported from ${imported.filename}`,
      },
      { keepDefaultValues: true },
    );
  }, [imported, form]);

  const submit = form.handleSubmit(async (values) => {
    await updateResume.mutateAsync({ id: personaId, data: values });
    form.reset({ document: values.document, note: "" });
    toast.success("Saved as a new version.");
  });

  const { control, register, formState } = form;

  return (
    <form onSubmit={submit} className="space-y-4">
      <ResumePdfUpload
        onExtracted={onImported}
        label="Import from existing resume (PDF)"
        hint="Upload a PDF resume to extract its fields into this master resume. Review and edit anything before clicking Save version."
      />

      <FormSection title="About you">
        <FieldGroup className="grid gap-4 sm:grid-cols-2">
          <Field>
            <FieldLabel htmlFor="resume-name">Name</FieldLabel>
            <Input
              id="resume-name"
              placeholder="Full name, e.g. Rijal Ghodi"
              {...register("document.basics.name")}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="resume-headline">Headline</FieldLabel>
            <Input
              id="resume-headline"
              placeholder="e.g. Backend Engineer"
              {...register("document.basics.headline")}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="resume-email">Email</FieldLabel>
            <Input
              id="resume-email"
              placeholder="e.g. you@example.com"
              {...register("document.basics.email")}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="resume-phone">Phone</FieldLabel>
            <Input
              id="resume-phone"
              placeholder="e.g. +62 812 0000 0000"
              {...register("document.basics.phone")}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="resume-location">Location</FieldLabel>
            <Input
              id="resume-location"
              placeholder="e.g. Jakarta, Indonesia"
              {...register("document.basics.location")}
            />
          </Field>
        </FieldGroup>
      </FormSection>

      <FormSection title="Summary" hint="Rewritten for each job; this is the starting point.">
        <Field>
          <Textarea
            className="min-h-24"
            placeholder="Two or three lines on what you do and what you are after."
            {...register("document.summary")}
          />
        </Field>
      </FormSection>

      <FormSection
        title="Experience"
        hint="Tailoring selects from these and rewords the bullets. It never invents a role."
      >
        <ResumeExperienceFields control={control} register={register} />
      </FormSection>

      <FormSection title="Skills">
        <ResumeSkillsFields control={control} register={register} />
      </FormSection>

      <SaveBar
        dirty={formState.isDirty}
        saving={updateResume.isPending}
        label="Save version"
        allowCleanSubmit
        extra={
          <Input
            className="w-72"
            placeholder="What changed? e.g. Added the Stripe role"
            {...register("note")}
          />
        }
      />

      {versions.length > 0 && (
        <FormSection
          title="History"
          hint="Saving never overwrites. Every application records which version it used."
        >
          <ul className="space-y-1 text-sm">
            {versions.map((version) => (
              <li key={version.id} className="flex gap-3 text-muted-foreground">
                <span className="tabular-nums">#{version.id}</span>
                <span>{new Date(version.created_at).toLocaleString()}</span>
                <span>{version.note}</span>
              </li>
            ))}
          </ul>
        </FormSection>
      )}
    </form>
  );
}
