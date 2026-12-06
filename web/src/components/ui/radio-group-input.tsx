import { useId } from "react";

import {
  Field,
  FieldContent,
  FieldDescription,
  FieldLabel,
  FieldTitle,
} from "@/components/ui/field";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { normalizeOptions, type Option } from "@/lib/option";
import { cn } from "@/lib/utils";

type ItemProps = {
  id: string;
  value: string;
  label: string;
  hint?: string;
  disabled?: boolean;
  readOnly?: boolean;
};

export function RadioGroupInput({
  options = [],
  value,
  onChange,
  defaultValue,
  variant = "default",
  disabled,
  readOnly,
  className,
}: {
  options?: Option[] | string[];
  value?: string;
  onChange?: (next: string) => void;
  defaultValue?: string;
  variant?: "card" | "default";
  disabled?: boolean;
  readOnly?: boolean;
  className?: string;
}) {
  const baseId = useId();
  const Item = variant === "card" ? RadioCardItem : RadioItem;

  return (
    <RadioGroup
      defaultValue={readOnly ? undefined : defaultValue}
      value={readOnly ? (value ?? defaultValue ?? "") : value}
      onValueChange={readOnly ? undefined : onChange}
      disabled={disabled}
      aria-readonly={readOnly || undefined}
      className={className}
    >
      {normalizeOptions(options).map((option) => (
        <Item
          key={option.value}
          id={`${baseId}-${option.value}`}
          disabled={disabled}
          readOnly={readOnly}
          {...option}
        />
      ))}
    </RadioGroup>
  );
}

function RadioItem({ id, value, label, disabled, readOnly }: ItemProps) {
  const inactive = disabled || readOnly;
  return (
    <div className="flex items-center gap-3">
      <RadioGroupItem value={value} id={id} />
      <Label
        htmlFor={id}
        className={cn(inactive ? "cursor-default" : "cursor-pointer", disabled && "opacity-50")}
      >
        {label}
      </Label>
    </div>
  );
}

function RadioCardItem({ id, value, label, hint, disabled, readOnly }: ItemProps) {
  const inactive = disabled || readOnly;
  return (
    <FieldLabel
      htmlFor={id}
      className={cn(!inactive && "hover:bg-muted", inactive && "cursor-default")}
    >
      <Field orientation="horizontal" data-disabled={disabled || undefined}>
        <FieldContent>
          <FieldTitle>{label}</FieldTitle>
          {hint && <FieldDescription>{hint}</FieldDescription>}
        </FieldContent>
        <RadioGroupItem value={value} id={id} />
      </Field>
    </FieldLabel>
  );
}
