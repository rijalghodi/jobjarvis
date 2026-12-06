import {
  Controller,
  type Control,
  type FieldPathByValue,
  type FieldValues,
} from "react-hook-form";

import { TagInput } from "@/components/tag-input";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

export function TagField<T extends FieldValues>({
  control,
  name,
  placeholder,
  suggestions,
}: {
  control: Control<T>;
  name: FieldPathByValue<T, string[]>;
  placeholder: string;
  suggestions?: string[];
}) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field }) => (
        <TagInput
          value={field.value as string[]}
          onChange={field.onChange}
          placeholder={placeholder}
          suggestions={suggestions}
        />
      )}
    />
  );
}

export function CheckboxField<T extends FieldValues>({
  control,
  name,
  label,
  className,
}: {
  control: Control<T>;
  name: FieldPathByValue<T, boolean>;
  label: string;
  className?: string;
}) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field }) => (
        <Label className={cn("flex items-center gap-2 font-normal", className)}>
          <Checkbox
            checked={Boolean(field.value)}
            onCheckedChange={(next) => field.onChange(next === true)}
          />
          {label}
        </Label>
      )}
    />
  );
}
