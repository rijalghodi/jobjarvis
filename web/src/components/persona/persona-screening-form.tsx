import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect } from "react";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";

import { useUpdatePersona } from "@/api/personas";
import { CheckboxField, TagField } from "@/components/form-fields";
import { FormSection } from "@/components/form-section";
import { MoneyField } from "@/components/money-field";
import { SaveBar } from "@/components/save-bar";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { NOTICE_PERIODS, screeningSchema, type ScreeningForm } from "@/lib/persona-schema";
import type { ImportedResume, Persona } from "@/types";

export function PersonaScreeningForm({
  persona,
  imported,
}: {
  persona: Persona;
  imported: ImportedResume | null;
}) {
  const updatePersona = useUpdatePersona();

  const form = useForm<ScreeningForm>({
    resolver: zodResolver(screeningSchema),
    defaultValues: {
      work_countries: persona.work_countries,
      needs_sponsorship: persona.needs_sponsorship,
      notice_period: persona.notice_period,
      open_to_relocation: persona.open_to_relocation,
      willing_to_travel: persona.willing_to_travel,
      languages: persona.languages,
      phone: persona.phone,
      linkedin_url: persona.linkedin_url,
      current_country: persona.current_country,
      current_city: persona.current_city,
      current_title: persona.current_title,
      current_salary_yearly: persona.current_salary_yearly,
      current_salary_hourly: persona.current_salary_hourly,
    },
  });

  useEffect(() => {
    if (!imported) return;
    const hints = imported.data.persona;
    if (hints.phone) form.setValue("phone", hints.phone, { shouldDirty: true });
    if (hints.linkedin_url)
      form.setValue("linkedin_url", hints.linkedin_url, { shouldDirty: true });
    if (hints.current_title) {
      form.setValue("current_title", hints.current_title, {
        shouldDirty: true,
      });
    }
    if (hints.languages.length > 0) {
      form.setValue("languages", hints.languages, { shouldDirty: true });
    }
  }, [imported, form]);

  const submit = form.handleSubmit(async (values) => {
    await updatePersona.mutateAsync({
      id: persona.id,
      data: { ...persona, ...values },
    });
    form.reset(values);
    toast.success("Screening answers saved.");
  });

  const { control, register, formState } = form;

  return (
    <form onSubmit={submit} className="space-y-4">
      <FormSection
        title="Right to work"
        hint="The only screening answer that filters the list: an on-site job whose location names a country you are not authorised in is hidden. Remote jobs and jobs with a vague location always pass."
      >
        <FieldGroup>
          <Field>
            <TagField
              control={control}
              name="work_countries"
              placeholder="e.g. Indonesia, Singapore"
            />
          </Field>
          <CheckboxField
            control={control}
            name="needs_sponsorship"
            label="I will need visa sponsorship"
          />
        </FieldGroup>
      </FormSection>

      <FormSection
        title="Availability"
        hint="How soon you could start, and how far you would move."
      >
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor="screening-notice-period">Notice period</FieldLabel>
            <Controller
              control={control}
              name="notice_period"
              render={({ field }) => (
                <Select name={field.name} value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger id="screening-notice-period" className="w-60">
                    <SelectValue placeholder="Pick a notice period" />
                  </SelectTrigger>
                  <SelectContent>
                    {NOTICE_PERIODS.map((period) => (
                      <SelectItem key={period.value} value={period.value}>
                        {period.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </Field>
          <CheckboxField control={control} name="open_to_relocation" label="Open to relocation" />
          <CheckboxField
            control={control}
            name="willing_to_travel"
            label="Comfortable travelling"
          />
        </FieldGroup>
      </FormSection>

      <FormSection title="Contact" hint="Copied straight into application forms.">
        <FieldGroup className="grid gap-4 sm:grid-cols-2">
          <Field>
            <FieldLabel htmlFor="screening-phone">Phone</FieldLabel>
            <Input
              id="screening-phone"
              placeholder="e.g. +62 812 3456 7890"
              {...register("phone")}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="screening-linkedin">LinkedIn</FieldLabel>
            <Input
              id="screening-linkedin"
              placeholder="e.g. linkedin.com/in/yourname"
              {...register("linkedin_url")}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="screening-country">Country you live in</FieldLabel>
            <Input
              id="screening-country"
              placeholder="e.g. Indonesia"
              {...register("current_country")}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="screening-city">City</FieldLabel>
            <Input id="screening-city" placeholder="e.g. Jakarta" {...register("current_city")} />
          </Field>
          <Field>
            <FieldLabel htmlFor="screening-title">Current or most recent job title</FieldLabel>
            <Input
              id="screening-title"
              placeholder="e.g. Backend Engineer"
              {...register("current_title")}
            />
          </Field>
        </FieldGroup>
      </FormSection>

      <FormSection
        title="Current pay"
        hint={`What you earn now, in ${persona.currency}. Asked by many forms; what you are looking for is the salary floor on the Preferences tab.`}
      >
        <FieldGroup>
          <Field>
            <MoneyField
              control={control}
              name="current_salary_yearly"
              placeholder="e.g. 70000"
              unit="per year — full-time, contract"
            />
          </Field>
          <Field>
            <MoneyField
              control={control}
              name="current_salary_hourly"
              placeholder="e.g. 35"
              unit="per hour — part-time, freelance"
            />
          </Field>
        </FieldGroup>
      </FormSection>

      <FormSection
        title="Salary floor"
        hint="Two floors, because a rate and a salary are not the same number. Which one a job is measured against follows the pay period it publishes, or failing that its job type. Jobs that state no pay are not scored on it."
      >
        <FieldGroup>
          <Field>
            <MoneyField
              control={control}
              name="salary_floor_yearly"
              placeholder="e.g. 70000"
              unit="per year — full-time, contract, internship"
            />
          </Field>
          <Field>
            <MoneyField
              control={control}
              name="salary_floor_hourly"
              placeholder="e.g. 35"
              unit="per hour — part-time, freelance, temporary"
            />
          </Field>
        </FieldGroup>
      </FormSection>

      <FormSection title="Languages" hint="The ones you speak fluently.">
        <Field>
          <TagField control={control} name="languages" placeholder="e.g. Indonesian, English" />
        </Field>
      </FormSection>

      <SaveBar dirty={formState.isDirty} saving={updatePersona.isPending} />
    </form>
  );
}
