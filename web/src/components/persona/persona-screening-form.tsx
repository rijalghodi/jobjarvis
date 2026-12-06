import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import { useUpdatePersona } from "@/api/personas";
import { ScreeningFields } from "@/components/persona/screening-fields";
import { SaveBar } from "@/components/save-bar";
import { screeningSchema, type ScreeningForm } from "@/lib/persona-schema";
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
      salary_floor_yearly: persona.salary_floor_yearly,
      salary_floor_hourly: persona.salary_floor_hourly,
    },
  });

  useEffect(() => {
    if (!imported) return;
    const hints = imported.data.persona;
    if (hints.phone) form.setValue("phone", hints.phone, { shouldDirty: true });
    if (hints.linkedin_url) {
      form.setValue("linkedin_url", hints.linkedin_url, { shouldDirty: true });
    }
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

  return (
    <form onSubmit={submit} className="space-y-4">
      <ScreeningFields control={form.control} idPrefix="screening" currency={persona.currency} />
      <SaveBar dirty={form.formState.isDirty} saving={updatePersona.isPending} />
    </form>
  );
}
