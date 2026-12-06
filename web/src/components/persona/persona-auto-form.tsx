import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import { useUpdatePersona } from "@/api/personas";
import { AutoFields } from "@/components/persona/auto-fields";
import { SaveBar } from "@/components/save-bar";
import { autoSchema, type AutoForm } from "@/lib/persona-schema";
import type { Persona } from "@/types";

export function PersonaAutoForm({ persona }: { persona: Persona }) {
  const updatePersona = useUpdatePersona();

  const form = useForm<AutoForm>({
    resolver: zodResolver(autoSchema),
    defaultValues: {
      auto_apply: persona.auto_apply,
      auto_min_score: persona.auto_min_score,
      auto_daily_cap: persona.auto_daily_cap,
      auto_allow_cover_letter: persona.auto_allow_cover_letter,
    },
  });

  const submit = form.handleSubmit(async (values) => {
    await updatePersona.mutateAsync({
      id: persona.id,
      data: { ...persona, ...values },
    });
    form.reset(values);
    toast.success("Auto mode saved.");
  });

  return (
    <form onSubmit={submit} className="space-y-4">
      <AutoFields control={form.control} idPrefix="auto" />
      <SaveBar dirty={form.formState.isDirty} saving={updatePersona.isPending} />
    </form>
  );
}
