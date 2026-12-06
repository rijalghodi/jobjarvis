import { Controller, type Control, type FieldValues } from "react-hook-form";

import { CheckboxField, TagField } from "@/components/form-fields";
import { FormSection } from "@/components/form-section";
import { MoneyField } from "@/components/money-field";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { NOTICE_PERIODS, type ScreeningForm } from "@/lib/persona-schema";

/** The answers application forms ask for, shared by the Screening tab and
 *  onboarding. See PreferencesFields for why the control is cast. */
export function ScreeningFields<T extends FieldValues>({
  control: anyControl,
  idPrefix,
  currency,
}: {
  control: Control<T>;
  idPrefix: string;
  currency: string;
}) {
  const control = anyControl as unknown as Control<ScreeningForm>;

  return (
    <>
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
            <FieldLabel htmlFor={`${idPrefix}-notice-period`}>Notice period</FieldLabel>
            <Controller
              control={control}
              name="notice_period"
              render={({ field }) => (
                <Select name={field.name} value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger id={`${idPrefix}-notice-period`} className="w-60">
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
            <FieldLabel htmlFor={`${idPrefix}-phone`}>Phone</FieldLabel>
            <Controller
              control={control}
              name="phone"
              render={({ field }) => (
                <Input {...field} id={`${idPrefix}-phone`} placeholder="e.g. +62 812 3456 7890" />
              )}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor={`${idPrefix}-linkedin`}>LinkedIn</FieldLabel>
            <Controller
              control={control}
              name="linkedin_url"
              render={({ field }) => (
                <Input
                  {...field}
                  id={`${idPrefix}-linkedin`}
                  placeholder="e.g. linkedin.com/in/yourname"
                />
              )}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor={`${idPrefix}-country`}>Country you live in</FieldLabel>
            <Controller
              control={control}
              name="current_country"
              render={({ field }) => (
                <Input {...field} id={`${idPrefix}-country`} placeholder="e.g. Indonesia" />
              )}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor={`${idPrefix}-city`}>City</FieldLabel>
            <Controller
              control={control}
              name="current_city"
              render={({ field }) => (
                <Input {...field} id={`${idPrefix}-city`} placeholder="e.g. Jakarta" />
              )}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor={`${idPrefix}-title`}>Current or most recent job title</FieldLabel>
            <Controller
              control={control}
              name="current_title"
              render={({ field }) => (
                <Input {...field} id={`${idPrefix}-title`} placeholder="e.g. Backend Engineer" />
              )}
            />
          </Field>
        </FieldGroup>
      </FormSection>

      <FormSection
        title="Current pay"
        hint={`What you earn now, in ${currency}. Asked by many forms; what you are looking for is the salary floor below.`}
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
    </>
  );
}
