import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import { useUpdatePersona } from "@/api/personas";
import { PreferencesFields } from "@/components/persona/preferences-fields";
import { SaveBar } from "@/components/save-bar";
import { preferencesSchema, type PreferencesForm } from "@/lib/persona-schema";
import type { ImportedResume, Persona } from "@/types";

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
      remote_enabled: persona.remote_enabled,
      onsite_enabled: persona.onsite_enabled,
      location_remote: persona.location_remote,
      location_onsite: persona.location_onsite,
      include_keywords: persona.include_keywords,
      exclude_keywords: persona.exclude_keywords,
      exclude_companies: persona.exclude_companies,
    },
  });

  useEffect(() => {
    if (!imported) return;
    const hints = imported.data.persona;
    if (hints.role_keywords.length > 0) {
      form.setValue("role_keywords", hints.role_keywords, { shouldDirty: true });
    }
    if (hints.seniority.length > 0) {
      form.setValue("seniority", hints.seniority, { shouldDirty: true });
    }
    if (hints.locations.length > 0) {
      form.setValue("location_onsite", hints.locations, { shouldDirty: true });
      form.setValue("onsite_enabled", true, { shouldDirty: true });
    }
    if (hints.include_keywords.length > 0) {
      form.setValue("include_keywords", hints.include_keywords, { shouldDirty: true });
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

  return (
    <form onSubmit={submit} className="space-y-4">
      <PreferencesFields control={form.control} idPrefix="preferences" />
      <SaveBar dirty={form.formState.isDirty} saving={updatePersona.isPending} />
    </form>
  );
}
