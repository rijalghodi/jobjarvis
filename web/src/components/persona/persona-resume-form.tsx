import { zodResolver } from "@hookform/resolvers/zod";
import { Plus, Trash2 } from "lucide-react";
import { useEffect } from "react";
import { Controller, useFieldArray, useForm } from "react-hook-form";
import { toast } from "sonner";

import { usePersonaResume, usePersonaResumeVersions, useUpdatePersonaResume } from "@/api/resumes";
import { TagField } from "@/components/form-fields";
import { FormField, FormSection } from "@/components/form-section";
import { ResumePdfUpload } from "@/components/resume-pdf-upload";
import { SaveBar } from "@/components/save-bar";
import { Button } from "@/components/ui/button";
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

const BASICS_FIELDS = [
  { key: "name", label: "Name", placeholder: "Full name, e.g. Rijal Ghodi" },
  { key: "headline", label: "Headline", placeholder: "e.g. Backend Engineer" },
  { key: "email", label: "Email", placeholder: "e.g. you@example.com" },
  { key: "phone", label: "Phone", placeholder: "e.g. +62 812 0000 0000" },
  {
    key: "location",
    label: "Location",
    placeholder: "e.g. Jakarta, Indonesia",
  },
] as const;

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

  const experience = useFieldArray({
    control: form.control,
    name: "document.experience",
  });
  const skills = useFieldArray({
    control: form.control,
    name: "document.skills",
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
        <div className="grid gap-3 sm:grid-cols-2">
          {BASICS_FIELDS.map(({ key, label, placeholder }) => (
            <FormField key={key} label={label}>
              <Input placeholder={placeholder} {...register(`document.basics.${key}`)} />
            </FormField>
          ))}
        </div>
      </FormSection>

      <FormSection title="Summary" hint="Rewritten for each job; this is the starting point.">
        <Textarea
          className="min-h-24"
          placeholder="Two or three lines on what you do and what you are after."
          {...register("document.summary")}
        />
      </FormSection>

      <FormSection
        title="Experience"
        hint="Tailoring selects from these and rewords the bullets. It never invents a role."
      >
        <div className="space-y-3">
          {experience.fields.map((item, index) => (
            <div key={item.id} className="rounded-lg border border-border p-3">
              <div className="grid gap-2 sm:grid-cols-2">
                <Input
                  placeholder="Role, e.g. Software Engineer"
                  {...register(`document.experience.${index}.role`)}
                />
                <Input
                  placeholder="Organisation, e.g. Stripe"
                  {...register(`document.experience.${index}.organisation`)}
                />
                <Input
                  placeholder="Start, e.g. 2023-01"
                  {...register(`document.experience.${index}.start`)}
                />
                <Controller
                  control={control}
                  name={`document.experience.${index}.end`}
                  render={({ field }) => (
                    <Input
                      placeholder="End, e.g. 2025-06 — blank for present"
                      value={field.value ?? ""}
                      onChange={(event) => field.onChange(event.target.value || null)}
                    />
                  )}
                />
              </div>

              <Controller
                control={control}
                name={`document.experience.${index}.bullets`}
                render={({ field }) => (
                  <Textarea
                    className="mt-2 min-h-20"
                    placeholder="One achievement per line, e.g. Cut checkout latency by 40%"
                    value={field.value.join("\n")}
                    onChange={(event) => field.onChange(event.target.value.split("\n"))}
                  />
                )}
              />

              <div className="mt-2 flex items-start gap-2">
                <div className="flex-1">
                  <TagField
                    control={control}
                    name={`document.experience.${index}.tags`}
                    placeholder="e.g. Go, payments"
                  />
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Remove this role"
                  className="text-muted-foreground hover:text-destructive"
                  onClick={() => experience.remove(index)}
                >
                  <Trash2 />
                </Button>
              </div>
            </div>
          ))}

          <Button
            type="button"
            variant="outline"
            onClick={() =>
              experience.append({
                id: `entry-${experience.fields.length + 1}`,
                organisation: "",
                role: "",
                location: "",
                start: "",
                end: null,
                bullets: [],
                tags: [],
              })
            }
          >
            <Plus /> Add a role
          </Button>
        </div>
      </FormSection>

      <FormSection title="Skills">
        <div className="space-y-2">
          {skills.fields.map((item, index) => (
            <div key={item.id} className="flex gap-2">
              <Input
                className="w-44"
                placeholder="Group, e.g. Languages"
                {...register(`document.skills.${index}.group`)}
              />
              <Controller
                control={control}
                name={`document.skills.${index}.skills`}
                render={({ field }) => (
                  <Input
                    placeholder="Comma separated, e.g. Go, TypeScript, Python"
                    value={field.value.join(", ")}
                    onChange={(event) =>
                      field.onChange(event.target.value.split(",").map((part) => part.trim()))
                    }
                  />
                )}
              />
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label="Remove this group"
                className="text-muted-foreground hover:text-destructive"
                onClick={() => skills.remove(index)}
              >
                <Trash2 />
              </Button>
            </div>
          ))}
          <Button
            type="button"
            variant="outline"
            onClick={() => skills.append({ group: "", skills: [] })}
          >
            <Plus /> Add a group
          </Button>
        </div>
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
