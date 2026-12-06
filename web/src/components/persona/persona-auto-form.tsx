import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";

import { useUpdatePersona } from "@/api/personas";
import { CheckboxField } from "@/components/form-fields";
import { FormSection } from "@/components/form-section";
import { SaveBar } from "@/components/save-bar";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { RadioGroupInput } from "@/components/ui/radio-group-input";
import { AUTO_APPLY_OPTIONS, autoSchema, type AutoForm } from "@/lib/persona-schema";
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
  const { errors } = formState;

  return (
    <form onSubmit={submit} className="space-y-4">
      <FormSection
        title="Auto apply"
        hint="Off by default, and per persona. These are real applications sent under your real name."
      >
        <Field>
          {/* A boolean on the wire, two options on screen: the mapping lives here
              so the radio group stays a plain list of strings. */}
          <Controller
            control={control}
            name="auto_apply"
            render={({ field }) => (
              <RadioGroupInput
                options={AUTO_APPLY_OPTIONS}
                value={field.value ? "on" : "off"}
                onChange={(next) => field.onChange(next === "on")}
                variant="card"
                className="grid gap-3 sm:grid-cols-2"
              />
            )}
          />
        </Field>
      </FormSection>

      <FormSection title="Limits">
        <FieldGroup>
          <FieldGroup className="grid gap-4 sm:grid-cols-2">
            <Field data-invalid={Boolean(errors.auto_min_score)}>
              <FieldLabel htmlFor="auto-min-score">Minimum score</FieldLabel>
              <Input
                id="auto-min-score"
                type="number"
                placeholder="e.g. 80"
                aria-invalid={Boolean(errors.auto_min_score)}
                {...register("auto_min_score", { valueAsNumber: true })}
              />
              <FieldError errors={[errors.auto_min_score]} />
            </Field>

            <Field data-invalid={Boolean(errors.auto_daily_cap)}>
              <FieldLabel htmlFor="auto-daily-cap">Applications per day</FieldLabel>
              <Input
                id="auto-daily-cap"
                type="number"
                placeholder="e.g. 5"
                aria-invalid={Boolean(errors.auto_daily_cap)}
                {...register("auto_daily_cap", { valueAsNumber: true })}
              />
              <FieldError errors={[errors.auto_daily_cap]} />
            </Field>
          </FieldGroup>

          <CheckboxField
            control={control}
            name="auto_allow_cover_letter"
            label="Send cover letters without reading them first"
          />

          <FieldDescription>
            Any posting with a question your answer bank cannot cover drops back to manual, whatever
            these say.
          </FieldDescription>
        </FieldGroup>
      </FormSection>

      <SaveBar dirty={formState.isDirty} saving={updatePersona.isPending} />
    </form>
  );
}
