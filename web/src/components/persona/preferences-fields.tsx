import { ChevronDown } from "lucide-react";
import { useWatch, type Control, type FieldValues } from "react-hook-form";

import { CheckboxGroupField, SwitchField, TagField } from "@/components/form-fields";
import { FormSection } from "@/components/form-section";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldGroup,
  FieldLabel,
  FieldTitle,
} from "@/components/ui/field";
import {
  JOB_TYPE_SUGGESTIONS,
  ONSITE_LOCATION_SUGGESTIONS,
  REMOTE_LOCATION_SUGGESTIONS,
  ROLE_SUGGESTIONS,
  SENIORITY_OPTIONS,
  type PreferencesForm,
} from "@/lib/persona-schema";

/** What to match jobs on, shared by the Preferences tab and onboarding.
 *
 * `idPrefix` keeps the switch ids unique, because onboarding and the edit screen
 * each mount their own copy.
 *
 * The control is cast once, here. Every caller's form contains the preferences
 * fields - the onboarding form is a superset - but TypeScript cannot prove that
 * about an unresolved generic, so react-hook-form rejects the literal field
 * names without it.
 */
export function PreferencesFields<T extends FieldValues>({
  control: anyControl,
  idPrefix,
}: {
  control: Control<T>;
  idPrefix: string;
}) {
  const control = anyControl as unknown as Control<PreferencesForm>;

  // The places only make sense under a switch that is on, so they are mounted
  // with it rather than greyed out beside it.
  const remoteEnabled = useWatch({ control, name: "remote_enabled" });
  const onsiteEnabled = useWatch({ control, name: "onsite_enabled" });

  return (
    <>
      <FormSection title="Job titles" hint="Your dream jobs.">
        <Field>
          <TagField
            control={control}
            name="role_keywords"
            placeholder="e.g. Software Engineer"
            suggestions={ROLE_SUGGESTIONS}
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

      <FormSection
        title="Where you will work"
        hint="Two separate offers, so “remote anywhere, or on-site but only in Jakarta” is sayable. Leave both off and location stops counting towards a job's score at all."
      >
        <FieldGroup>
          <Field orientation="horizontal">
            <FieldContent>
              <FieldTitle>Remote</FieldTitle>
              <FieldDescription>Jobs the board marks as remote.</FieldDescription>
            </FieldContent>
            <SwitchField control={control} name="remote_enabled" id={`${idPrefix}-remote`} />
          </Field>
          {remoteEnabled && (
            <Field>
              <FieldLabel>Remote from</FieldLabel>
              <FieldDescription>
                Leave empty for anywhere. Boards write these as regions — “Remote (US)”.
              </FieldDescription>
              <TagField
                control={control}
                name="location_remote"
                placeholder="e.g. Worldwide"
                suggestions={REMOTE_LOCATION_SUGGESTIONS}
              />
            </Field>
          )}

          <Field orientation="horizontal">
            <FieldContent>
              <FieldTitle>On-site</FieldTitle>
              <FieldDescription>Jobs at an office.</FieldDescription>
            </FieldContent>
            <SwitchField control={control} name="onsite_enabled" id={`${idPrefix}-onsite`} />
          </Field>
          {onsiteEnabled && (
            <Field>
              <FieldLabel>On-site in</FieldLabel>
              <FieldDescription>Leave empty for anywhere.</FieldDescription>
              <TagField
                control={control}
                name="location_onsite"
                placeholder="e.g. Jakarta"
                suggestions={ONSITE_LOCATION_SUGGESTIONS}
              />
            </Field>
          )}
        </FieldGroup>
      </FormSection>

      <Collapsible>
        <CollapsibleTrigger asChild className="group">
          <Button variant="link">
            Advanced criteria
            <ChevronDown className="transition-all duration-200 group-data-open:rotate-180" />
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
    </>
  );
}
