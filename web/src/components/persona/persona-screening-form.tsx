import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect } from "react";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";

import { useUpdatePersona } from "@/api/personas";
import { CheckboxField, TagField } from "@/components/form-fields";
import { FormField, FormSection } from "@/components/form-section";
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
import { NOTICE_PERIODS, screeningSchema, type ScreeningForm } from "@/lib/persona-schema";
import type { ImportedResume, Persona } from "@/types";

const CONTACT_FIELDS = [
  { key: "phone", label: "Phone", placeholder: "e.g. +62 812 3456 7890" },
  { key: "linkedin_url", label: "LinkedIn", placeholder: "e.g. linkedin.com/in/yourname" },
  { key: "current_country", label: "Country you live in", placeholder: "e.g. Indonesia" },
  { key: "current_city", label: "City", placeholder: "e.g. Jakarta" },
  {
    key: "current_title",
    label: "Current or most recent job title",
    placeholder: "e.g. Backend Engineer",
  },
] as const;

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
    if (hints.linkedin_url) form.setValue("linkedin_url", hints.linkedin_url, { shouldDirty: true });
    if (hints.current_title) {
      form.setValue("current_title", hints.current_title, { shouldDirty: true });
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
        <div className="space-y-3">
          <TagField
            control={control}
            name="work_countries"
            placeholder="e.g. Indonesia, Singapore"
          />
          <CheckboxField
            control={control}
            name="needs_sponsorship"
            label="I will need visa sponsorship"
          />
        </div>
      </FormSection>

      <FormSection
        title="Availability"
        hint="How soon you could start, and how far you would move."
      >
        <div className="space-y-3">
          <Controller
            control={control}
            name="notice_period"
            render={({ field }) => (
              <Select value={field.value} onValueChange={field.onChange}>
                <SelectTrigger className="w-60">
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
          <CheckboxField
            control={control}
            name="open_to_relocation"
            label="Open to relocation"
          />
          <CheckboxField
            control={control}
            name="willing_to_travel"
            label="Comfortable travelling"
          />
        </div>
      </FormSection>

      <FormSection title="Contact" hint="Copied straight into application forms.">
        <div className="grid gap-3 sm:grid-cols-2">
          {CONTACT_FIELDS.map(({ key, label, placeholder }) => (
            <FormField key={key} label={label}>
              <Input placeholder={placeholder} {...register(key)} />
            </FormField>
          ))}
        </div>
      </FormSection>

      <FormSection
        title="Current pay"
        hint={`What you earn now, in ${persona.currency}. Asked by many forms; what you are looking for is the salary floor on the Preferences tab.`}
      >
        <div className="space-y-2">
          <MoneyField
            control={control}
            name="current_salary_yearly"
            placeholder="e.g. 70000"
            unit="per year"
          />
          <MoneyField
            control={control}
            name="current_salary_hourly"
            placeholder="e.g. 35"
            unit="per hour"
          />
        </div>
      </FormSection>

      <FormSection title="Languages" hint="The ones you speak fluently.">
        <TagField
          control={control}
          name="languages"
          placeholder="e.g. Indonesian, English"
        />
      </FormSection>

      <SaveBar dirty={formState.isDirty} saving={updatePersona.isPending} />
    </form>
  );
}
