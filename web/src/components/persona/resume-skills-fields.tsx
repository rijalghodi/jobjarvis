import { Plus, Trash2 } from "lucide-react";
import { Controller, useFieldArray, type Control, type UseFormRegister } from "react-hook-form";

import { Button } from "@/components/ui/button";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import type { ResumeForm } from "@/lib/resume-schema";

export function ResumeSkillsFields({
  control,
  register,
}: {
  control: Control<ResumeForm>;
  register: UseFormRegister<ResumeForm>;
}) {
  const skills = useFieldArray({ control, name: "document.skills" });

  return (
    <FieldGroup className="gap-2">
      {/* The rows are one table: only the first carries the column headings, and
          every row below reads up to them. */}
      {skills.fields.map((item, index) => (
        <Field key={item.id} orientation="horizontal" className="items-end gap-2">
          <Field className="w-44 shrink-0">
            {index === 0 && <FieldLabel htmlFor={`skills-${item.id}-group`}>Group</FieldLabel>}
            <Input
              id={`skills-${item.id}-group`}
              placeholder="e.g. Languages"
              aria-label={index === 0 ? undefined : "Group"}
              {...register(`document.skills.${index}.group`)}
            />
          </Field>

          <Field>
            {index === 0 && <FieldLabel htmlFor={`skills-${item.id}-skills`}>Skills</FieldLabel>}
            <Controller
              control={control}
              name={`document.skills.${index}.skills`}
              render={({ field }) => (
                <Input
                  id={`skills-${item.id}-skills`}
                  placeholder="Comma separated, e.g. Go, TypeScript, Python"
                  aria-label={index === 0 ? undefined : "Skills"}
                  value={field.value.join(", ")}
                  onChange={(event) =>
                    field.onChange(event.target.value.split(",").map((part) => part.trim()))
                  }
                />
              )}
            />
          </Field>

          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label="Remove this group"
            className="shrink-0 text-muted-foreground hover:text-destructive"
            onClick={() => skills.remove(index)}
          >
            <Trash2 />
          </Button>
        </Field>
      ))}

      <Button
        type="button"
        variant="outline"
        className="w-fit"
        onClick={() => skills.append({ group: "", skills: [] })}
      >
        <Plus /> Add a group
      </Button>
    </FieldGroup>
  );
}
