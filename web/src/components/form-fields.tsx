import { Controller, type Control, type FieldPathByValue, type FieldValues } from "react-hook-form";

import { TagInput, type TagInputProps } from "@/components/tag-input";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { Field, FieldError } from "./ui/field";
import { CheckboxGroupInput, type CheckboxGroupInputProps } from "./ui/checkbox-group-input";

export function TagField<T extends FieldValues>({
  control,
  name,
  ...props
}: {
  control: Control<T>;
  name: FieldPathByValue<T, string[]>;
} & TagInputProps) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <>
          <TagInput {...props} {...field} />
          {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
        </>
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
        <Field orientation="horizontal">
          <Label className={cn("flex items-center gap-2 font-normal", className)}>
            <Checkbox
              checked={Boolean(field.value)}
              onCheckedChange={(next) => field.onChange(next === true)}
            />
            {label}
          </Label>
        </Field>
      )}
    />
  );
}

export function SwitchField<T extends FieldValues>({
  control,
  name,
  id,
}: {
  control: Control<T>;
  name: FieldPathByValue<T, boolean>;
  id?: string;
}) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field }) => (
        <Switch
          id={id}
          checked={Boolean(field.value)}
          onCheckedChange={field.onChange}
          onBlur={field.onBlur}
        />
      )}
    />
  );
}

export function CheckboxGroupField<T extends FieldValues>({
  control,
  name,
  ...props
}: {
  control: Control<T>;
  name: FieldPathByValue<T, string[]>;
} & CheckboxGroupInputProps) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <>
          <CheckboxGroupInput {...props} {...field} />
          {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
        </>
      )}
    />
  );
}
