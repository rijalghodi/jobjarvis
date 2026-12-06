import { Controller, type Control, type FieldValues } from "react-hook-form";

import { CheckboxField } from "@/components/form-fields";
import { FormSection } from "@/components/form-section";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { RadioGroupInput } from "@/components/ui/radio-group-input";
import { AUTO_APPLY_OPTIONS, type AutoForm } from "@/lib/persona-schema";

/** Auto-apply and its limits, shared by the Auto mode tab and onboarding.
 *  See PreferencesFields for why the control is cast. */
export function AutoFields<T extends FieldValues>({
  control: anyControl,
  idPrefix,
}: {
  control: Control<T>;
  idPrefix: string;
}) {
  const control = anyControl as unknown as Control<AutoForm>;

  return (
    <>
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
            <Controller
              control={control}
              name="auto_min_score"
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor={`${idPrefix}-min-score`}>Minimum score</FieldLabel>
                  <Input
                    id={`${idPrefix}-min-score`}
                    type="number"
                    placeholder="e.g. 80"
                    aria-invalid={fieldState.invalid}
                    value={field.value ?? ""}
                    onChange={(event) => field.onChange(event.target.valueAsNumber)}
                    onBlur={field.onBlur}
                  />
                  <FieldError errors={[fieldState.error]} />
                </Field>
              )}
            />

            <Controller
              control={control}
              name="auto_daily_cap"
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor={`${idPrefix}-daily-cap`}>Applications per day</FieldLabel>
                  <Input
                    id={`${idPrefix}-daily-cap`}
                    type="number"
                    placeholder="e.g. 5"
                    aria-invalid={fieldState.invalid}
                    value={field.value ?? ""}
                    onChange={(event) => field.onChange(event.target.valueAsNumber)}
                    onBlur={field.onBlur}
                  />
                  <FieldError errors={[fieldState.error]} />
                </Field>
              )}
            />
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
    </>
  );
}
