import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";

import { useUpdatePersona } from "@/api/personas";
import { ChoiceOne } from "@/components/choice-group";
import { CheckboxField } from "@/components/form-fields";
import { FormField, FormSection } from "@/components/form-section";
import { SaveBar } from "@/components/save-bar";
import { Input } from "@/components/ui/input";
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

  const { control, register, formState } = form;

  return (
    <form onSubmit={submit} className="space-y-4">
      <FormSection
        title="Auto apply"
        hint="Off by default, and per persona. These are real applications sent under your real name."
      >
        <Controller
          control={control}
          name="auto_apply"
          render={({ field }) => (
            <ChoiceOne
              value={field.value ? "on" : "off"}
              onChange={(next) => field.onChange(next === "on")}
              options={[
                {
                  value: "off",
                  label: "Manual",
                  hint: "Review everything before it is sent",
                },
                {
                  value: "on",
                  label: "Auto",
                  hint: "Apply without asking, within the limits below",
                },
              ]}
            />
          )}
        />
      </FormSection>

      <FormSection title="Limits">
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <FormField label="Minimum score" error={formState.errors.auto_min_score?.message}>
              <Input
                type="number"
                className="w-32"
                placeholder="e.g. 80"
                {...register("auto_min_score", { valueAsNumber: true })}
              />
            </FormField>

            <FormField
              label="Applications per day"
              error={formState.errors.auto_daily_cap?.message}
            >
              <Input
                type="number"
                className="w-32"
                placeholder="e.g. 5"
                {...register("auto_daily_cap", { valueAsNumber: true })}
              />
            </FormField>
          </div>

          <CheckboxField
            control={control}
            name="auto_allow_cover_letter"
            label="Send cover letters without reading them first"
          />

          <p className="text-xs text-muted-foreground">
            Any posting with a question your answer bank cannot cover drops back to manual, whatever
            these say.
          </p>
        </div>
      </FormSection>

      <SaveBar dirty={formState.isDirty} saving={updatePersona.isPending} />
    </form>
  );
}
