import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import { useUpdatePersona } from "@/api/personas";
import { CheckboxField, CheckboxGroupField, TagField } from "@/components/form-fields";
import { FormSection } from "@/components/form-section";
import { SaveBar } from "@/components/save-bar";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import {
  JOB_TYPE_SUGGESTIONS,
  LOCATION_SUGGESTIONS,
  preferencesSchema,
  SENIORITY_OPTIONS,
  type PreferencesForm,
} from "@/lib/persona-schema";
import type { ImportedResume, Persona } from "@/types";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "../ui/collapsible";
import { ChevronDown } from "lucide-react";
import { Button } from "../ui/button";

export function PersonaPreferencesForm({
  persona,
  imported,
}: {
  persona: Persona;
  imported: ImportedResume | null;
}) {
  const updatePersona = useUpdatePersona();

  const form = useForm<PreferencesForm>({
    resolver: zodResolver(preferencesSchema),
    defaultValues: {
      role_keywords: persona.role_keywords,
      seniority: persona.seniority,
      job_types: persona.job_types,
      locations: persona.locations,
      remote_only: persona.remote_only,
      include_keywords: persona.include_keywords,
      exclude_keywords: persona.exclude_keywords,
      exclude_companies: persona.exclude_companies,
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

  return (
    <form onSubmit={submit} className="space-y-4">
      <FormSection title="Job titles" hint="Your dream jobs.">
        <Field>
          <TagField
            control={control}
            name="role_keywords"
            placeholder="e.g. Software Engineer"
            suggestions={["Software Engineer", "Backend Engineer"]}
          />
        </Field>
      </FormSection>

      <FormSection title="Seniority" hint="Empty means seniority is not scored at all.">
        <Field>
          <CheckboxGroupField
            control={control}
            name="seniority"
            options={SENIORITY_OPTIONS}
            variant="pill"
          />
        </Field>
      </FormSection>

      <FormSection title="Job types">
        <Field>
          <CheckboxGroupField
            control={control}
            name="job_types"
            options={JOB_TYPE_SUGGESTIONS}
            variant="pill"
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
          <Field>
            <CheckboxField control={control} name="remote_only" label="Only remote" />
          </Field>
        </FieldGroup>
      </FormSection>

      <Collapsible>
        <CollapsibleTrigger asChild className="group">
          <Button variant="link">
            Advance Criteria
            <ChevronDown className="group-data-open:rotate-180 transition-all duration-200" />
          </Button>
        </CollapsibleTrigger>
        <CollapsibleContent className="space-y-4">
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
        </CollapsibleContent>
      </Collapsible>

      <SaveBar dirty={formState.isDirty} saving={updatePersona.isPending} />
    </form>
  );
}
