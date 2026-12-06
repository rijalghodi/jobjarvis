import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect } from "react";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";

import { useUpdatePersona } from "@/api/personas";
import { useTemplates } from "@/api/templates";
import { CheckboxField, TagField } from "@/components/form-fields";
import { FormSection } from "@/components/form-section";
import { MoneyField } from "@/components/money-field";
import { SaveBar } from "@/components/save-bar";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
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

  const { control, formState } = form;
  const { errors } = formState;

  return (
    <form onSubmit={submit} className="space-y-4">
      <FormSection title="Name">
        <Controller
          control={control}
          name="name"
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="preferences-name" className="sr-only">
                Name
              </FieldLabel>
              <Input
                {...field}
                id="preferences-name"
                placeholder="e.g. Backend Engineer"
                aria-invalid={fieldState.invalid}
              />
              {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
            </Field>
          )}
        />
      </FormSection>

      <FormSection title="Role keywords" hint="The largest part of the match score.">
        <Field data-invalid={Boolean(errors.role_keywords)}>
          <TagField control={control} name="role_keywords" placeholder="e.g. backend engineer" />
          {errors.role_keywords && <FieldError errors={[errors.role_keywords]} />}
        </Field>
      </FormSection>

      <FormSection title="Seniority" hint="Empty means seniority is not scored at all.">
        <Field>
          <TagField
            control={control}
            name="seniority"
            placeholder="e.g. Senior"
            suggestions={SENIORITY_OPTIONS}
          />
        </Field>
      </FormSection>

      <FormSection title="Job types">
        <Field>
          <TagField
            control={control}
            name="job_types"
            placeholder="e.g. Full-time"
            suggestions={JOB_TYPE_SUGGESTIONS}
          />
        </Field>
      </FormSection>

      <FormSection title="Locations">
        <FieldGroup>
          <Field>
            <TagField
              control={control}
              name="locations"
              placeholder="e.g. Jakarta"
              suggestions={LOCATION_SUGGESTIONS}
            />
          </Field>
          <Field orientation="horizontal">
            <CheckboxField control={control} name="remote_only" label="Only remote" />
          </Field>
        </FieldGroup>
      </FormSection>

      <FormSection
        title="Salary floor"
        hint="Two floors, because a rate and a salary are not the same number. Which one a job is measured against follows the pay period it publishes, or failing that its job type. Jobs that state no pay are not scored on it."
      >
        <FieldGroup>
          <Controller
            control={control}
            name="currency"
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="preferences-currency">Currency</FieldLabel>
                <Input
                  {...field}
                  id="preferences-currency"
                  className="w-24"
                  placeholder="USD"
                  aria-invalid={fieldState.invalid}
                />
                {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
              </Field>
            )}
          />
          <Field>
            <MoneyField
              control={control}
              name="salary_floor_yearly"
              placeholder="e.g. 80000"
              unit="per year — full-time, contract, internship"
            />
          </Field>
          <Field>
            <MoneyField
              control={control}
              name="salary_floor_hourly"
              placeholder="e.g. 40"
              unit="per hour — part-time, freelance, temporary"
            />
          </Field>
        </FieldGroup>
      </FormSection>

      <FormSection
        title="Description must mention"
        hint="Phrases worth points when the title or description contains any of them. A miss only costs points — a job can be right for you without using your words for it."
      >
        <Field>
          <TagField
            control={control}
            name="include_keywords"
            placeholder="e.g. kubernetes, distributed systems"
          />
        </Field>
      </FormSection>

      <FormSection
        title="Never show"
        hint="Vetoes, not preferences: a match here hides the job at any score. Prefer phrases to single words — “sales” appears in half of all descriptions."
      >
        <FieldGroup>
          <Field>
            <FieldLabel>Phrases in the description</FieldLabel>
            <TagField
              control={control}
              name="exclude_keywords"
              placeholder="e.g. gambling, in charge of sales"
            />
          </Field>
          <Field>
            <FieldLabel>Companies</FieldLabel>
            <TagField
              control={control}
              name="exclude_companies"
              placeholder="e.g. a company you have left"
            />
          </Field>
        </FieldGroup>
      </FormSection>

      <FormSection
        title="Resume template"
        hint="Which layout this persona's applications render with."
      >
        <Controller
          control={control}
          name="resume_template_name"
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="preferences-resume-template" className="sr-only">
                Resume template
              </FieldLabel>
              <Select name={field.name} value={field.value} onValueChange={field.onChange}>
                <SelectTrigger
                  id="preferences-resume-template"
                  className="w-72"
                  aria-invalid={fieldState.invalid}
                >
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
              {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
            </Field>
          )}
        />
      </FormSection>

      <SaveBar dirty={formState.isDirty} saving={updatePersona.isPending} />
    </form>
  );
}
