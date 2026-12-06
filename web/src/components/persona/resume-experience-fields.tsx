import { Plus, Trash2 } from "lucide-react";
import { Controller, useFieldArray, type Control, type UseFormRegister } from "react-hook-form";

import { TagField } from "@/components/form-fields";
import { Button } from "@/components/ui/button";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { ResumeForm } from "@/lib/resume-schema";

export function ResumeExperienceFields({
  control,
  register,
}: {
  control: Control<ResumeForm>;
  register: UseFormRegister<ResumeForm>;
}) {
  const experience = useFieldArray({ control, name: "document.experience" });

  return (
    <div>
      {experience.fields.map((item, index) => (
        <div key={item.id} className="not-last:border-b not-last:border-border p-3 py-6">
          <p className="mb-3 text-sm font-medium">Experience {index + 1}</p>

          <FieldGroup>
            <FieldGroup className="grid gap-4 sm:grid-cols-2">
              <Field>
                <FieldLabel htmlFor={`experience-${item.id}-role`}>Role</FieldLabel>
                <Input
                  id={`experience-${item.id}-role`}
                  placeholder="e.g. Software Engineer"
                  {...register(`document.experience.${index}.role`)}
                />
              </Field>

              <Field>
                <FieldLabel htmlFor={`experience-${item.id}-organisation`}>Organisation</FieldLabel>
                <Input
                  id={`experience-${item.id}-organisation`}
                  placeholder="e.g. Stripe"
                  {...register(`document.experience.${index}.organisation`)}
                />
              </Field>

              <Field>
                <FieldLabel htmlFor={`experience-${item.id}-start`}>Start</FieldLabel>
                <Input
                  id={`experience-${item.id}-start`}
                  placeholder="e.g. 2023-01"
                  {...register(`document.experience.${index}.start`)}
                />
              </Field>

              <Field>
                <FieldLabel htmlFor={`experience-${item.id}-end`}>End</FieldLabel>
                {/* Blank is "present", and it has to stay null rather than "" so the
                    renderer can tell the two apart. */}
                <Controller
                  control={control}
                  name={`document.experience.${index}.end`}
                  render={({ field }) => (
                    <Input
                      id={`experience-${item.id}-end`}
                      placeholder="e.g. 2025-06 — blank for present"
                      value={field.value ?? ""}
                      onChange={(event) => field.onChange(event.target.value || null)}
                    />
                  )}
                />
              </Field>
            </FieldGroup>

            <Field>
              <FieldLabel htmlFor={`experience-${item.id}-bullets`}>Achievements</FieldLabel>
              <Controller
                control={control}
                name={`document.experience.${index}.bullets`}
                render={({ field }) => (
                  <Textarea
                    id={`experience-${item.id}-bullets`}
                    className="min-h-20"
                    placeholder="One achievement per line, e.g. Cut checkout latency by 40%"
                    value={field.value.join("\n")}
                    onChange={(event) => field.onChange(event.target.value.split("\n"))}
                  />
                )}
              />
            </Field>

            <Field orientation="horizontal" className="items-start">
              <Field>
                <FieldLabel>Tags</FieldLabel>
                <TagField
                  control={control}
                  name={`document.experience.${index}.tags`}
                  placeholder="e.g. Go, payments"
                />
              </Field>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label="Remove this role"
                className="shrink-0 text-muted-foreground hover:text-destructive"
                onClick={() => experience.remove(index)}
              >
                <Trash2 />
              </Button>
            </Field>
          </FieldGroup>
        </div>
      ))}

      <Button
        type="button"
        variant="outline"
        onClick={() =>
          experience.append({
            id: `entry-${experience.fields.length + 1}`,
            organisation: "",
            role: "",
            location: "",
            start: "",
            end: null,
            bullets: [],
            tags: [],
          })
        }
      >
        <Plus /> Add a role
      </Button>
    </div>
  );
}
