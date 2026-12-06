import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect } from "react";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";

import { useUpdatePersona } from "@/api/personas";
import { useTemplates } from "@/api/templates";
import { CheckboxField, TagField } from "@/components/form-fields";
import { FieldError, FormField, FormSection } from "@/components/form-section";
import { MoneyField } from "@/components/money-field";
import { SaveBar } from "@/components/save-bar";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  JOB_TYPE_SUGGESTIONS,
  LOCATION_SUGGESTIONS,
  preferencesSchema,
  SENIORITY_OPTIONS,
  type PreferencesForm,
} from "@/lib/persona-schema";
import type { ImportedResume, Persona } from "@/types";

export function PersonaPreferencesForm({
  persona,
  imported,
}: {
  persona: Persona;
  imported: ImportedResume | null;
}) {
  const { data: templates = [] } = useTemplates();
  const updatePersona = useUpdatePersona();

  const form = useForm<PreferencesForm>({
    resolver: zodResolver(preferencesSchema),
    defaultValues: {
      name: persona.name,
      role_keywords: persona.role_keywords,
      seniority: persona.seniority,
      job_types: persona.job_types,
      locations: persona.locations,
      remote_only: persona.remote_only,
      salary_floor_yearly: persona.salary_floor_yearly,
      salary_floor_hourly: persona.salary_floor_hourly,
      include_keywords: persona.include_keywords,
      exclude_keywords: persona.exclude_keywords,
      exclude_companies: persona.exclude_companies,
      currency: persona.currency,
      resume_template_name: persona.resume_template_name,
    },
  });

  useEffect(() => {
    if (!imported) return;
    const hints = imported.data.persona;
    if (hints.role_keywords.length > 0) {
      form.setValue("role_keywords", hints.role_keywords, {
        shouldDirty: true,
      });
    }
    if (hints.seniority.length > 0) {
      form.setValue("seniority", hints.seniority, { shouldDirty: true });
    }
    if (hints.locations.length > 0) {
      form.setValue("locations", hints.locations, { shouldDirty: true });
    }
    if (hints.include_keywords.length > 0) {
      form.setValue("include_keywords", hints.include_keywords, {
        shouldDirty: true,
      });
    }
  }, [imported, form]);

  const submit = form.handleSubmit(async (values) => {
    await updatePersona.mutateAsync({
      id: persona.id,
      data: { ...persona, ...values },
    });
    form.reset(values);
    toast.success("Preferences saved.");
  });

  const { control, register, formState } = form;

  return (
    <form onSubmit={submit} className="space-y-4">
      <FormSection title="Name">
        <Input placeholder="e.g. Backend Engineer" {...register("name")} />
        <FieldError message={formState.errors.name?.message} />
      </FormSection>

      <FormSection
        title="Role keywords"
        hint="The largest part of the match score."
      >
        <TagField
          control={control}
          name="role_keywords"
          placeholder="e.g. backend engineer"
        />
        <FieldError message={formState.errors.role_keywords?.message} />
      </FormSection>

      <FormSection
        title="Seniority"
        hint="Empty means seniority is not scored at all."
      >
        <TagField
          control={control}
          name="seniority"
          placeholder="e.g. Senior"
          suggestions={SENIORITY_OPTIONS}
        />
      </FormSection>

      <FormSection title="Job types">
        <TagField
          control={control}
          name="job_types"
          placeholder="e.g. Full-time"
          suggestions={JOB_TYPE_SUGGESTIONS}
        />
      </FormSection>

      <FormSection title="Locations">
        <TagField
          control={control}
          name="locations"
          placeholder="e.g. Jakarta"
          suggestions={LOCATION_SUGGESTIONS}
        />
        <CheckboxField
          control={control}
          name="remote_only"
          label="Only remote"
          className="mt-3"
        />
      </FormSection>

      <FormSection
        title="Salary floor"
        hint="Two floors, because a rate and a salary are not the same number. Which one a job is measured against follows the pay period it publishes, or failing that its job type. Jobs that state no pay are not scored on it."
      >
        <div className="space-y-2">
          <Input className="w-24" placeholder="USD" {...register("currency")} />
          <MoneyField
            control={control}
            name="salary_floor_yearly"
            placeholder="e.g. 80000"
            unit="per year — full-time, contract, internship"
          />
          <MoneyField
            control={control}
            name="salary_floor_hourly"
            placeholder="e.g. 40"
            unit="per hour — part-time, freelance, temporary"
          />
        </div>
        <FieldError message={formState.errors.currency?.message} />
      </FormSection>

      <FormSection
        title="Description must mention"
        hint="Phrases worth points when the title or description contains any of them. A miss only costs points — a job can be right for you without using your words for it."
      >
        <TagField
          control={control}
          name="include_keywords"
          placeholder="e.g. kubernetes, distributed systems"
        />
      </FormSection>

      <FormSection
        title="Never show"
        hint="Vetoes, not preferences: a match here hides the job at any score. Prefer phrases to single words — “sales” appears in half of all descriptions."
      >
        <div className="space-y-3">
          <FormField label="Phrases in the description">
            <TagField
              control={control}
              name="exclude_keywords"
              placeholder="e.g. gambling, in charge of sales"
            />
          </FormField>
          <FormField label="Companies">
            <TagField
              control={control}
              name="exclude_companies"
              placeholder="e.g. a company you have left"
            />
          </FormField>
        </div>
      </FormSection>

      <FormSection
        title="Resume template"
        hint="Which layout this persona's applications render with."
      >
        <Controller
          control={control}
          name="resume_template_name"
          render={({ field }) => (
            <Select value={field.value} onValueChange={field.onChange}>
              <SelectTrigger className="w-72">
                <SelectValue placeholder="Pick a template" />
              </SelectTrigger>
              <SelectContent>
                {templates.map((template) => (
                  <SelectItem key={template.name} value={template.name}>
                    {template.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        />
      </FormSection>

      <SaveBar dirty={formState.isDirty} saving={updatePersona.isPending} />
    </form>
  );
}
