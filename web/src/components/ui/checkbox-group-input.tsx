import { CheckIcon } from "lucide-react";
import { useId } from "react";

import { Checkbox } from "@/components/ui/checkbox";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldGroup,
  FieldLabel,
  FieldTitle,
} from "@/components/ui/field";
import { Label } from "@/components/ui/label";
import { normalizeOptions, type Option } from "@/lib/option";
import { cn } from "@/lib/utils";

type ItemProps = {
  id: string;
  value: string;
  label: string;
  hint?: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  disabled?: boolean;
  readOnly?: boolean;
};

export type CheckboxGroupInputProps = {
  options?: Option[] | string[];
  value?: string[];
  onChange?: (next: string[]) => void;
  variant?: "card" | "pill" | "default";
  disabled?: boolean;
  readOnly?: boolean;
  className?: string;
};

export function CheckboxGroupInput({
  options = [],
  value = [],
  onChange,
  variant = "default",
  disabled,
  readOnly,
  className,
}: CheckboxGroupInputProps) {
  const baseId = useId();
  const Item =
    variant === "card" ? CheckboxCardItem : variant == "pill" ? CheckboxPillItem : CheckboxItem;

  function toggle(option: string, checked: boolean) {
    if (!onChange || readOnly) return;
    onChange(checked ? [...value, option] : value.filter((item) => item !== option));
  }

  return (
    <FieldGroup
      className={cn("gap-3", variant === "pill" && "flex-row flex-wrap gap-1", className)}
      aria-readonly={readOnly || undefined}
    >
      {normalizeOptions(options).map((option) => (
        <Item
          key={option.value}
          id={`${baseId}-${option.value}`}
          checked={value.includes(option.value)}
          onCheckedChange={(checked) => toggle(option.value, checked)}
          disabled={disabled}
          readOnly={readOnly}
          {...option}
        />
      ))}
    </FieldGroup>
  );
}

function CheckboxItem({ id, label, checked, onCheckedChange, disabled, readOnly }: ItemProps) {
  const inactive = disabled || readOnly;
  return (
    <div className="flex items-center gap-3">
      <Checkbox
        id={id}
        checked={checked}
        onCheckedChange={(next) => onCheckedChange(next === true)}
        disabled={inactive}
      />
      <Label
        htmlFor={id}
        className={cn(inactive ? "cursor-default" : "cursor-pointer", disabled && "opacity-50")}
      >
        {label}
      </Label>
    </div>
  );
}

function CheckboxCardItem({
  id,
  label,
  hint,
  checked,
  onCheckedChange,
  disabled,
  readOnly,
}: ItemProps) {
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
        {/* The card itself is the hit target, so the control carries only the
            semantics and the Check mark carries the state. */}
        <Checkbox
          id={id}
          checked={checked}
          onCheckedChange={(next) => onCheckedChange(next === true)}
          disabled={inactive}
          className="sr-only"
        />
        <CheckIcon
          strokeWidth={3}
          className={cn("size-4 shrink-0 text-primary", !checked && "invisible")}
        />
      </Field>
    </FieldLabel>
  );
}

function CheckboxPillItem({ id, label, checked, onCheckedChange, disabled, readOnly }: ItemProps) {
  const inactive = disabled || readOnly;

  return (
    <label
      htmlFor={id}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 h-8 text-sm transition-colors",
        "has-focus-visible:ring-2 has-focus-visible:ring-ring",
        checked ? "bg-secondary text-secondary-foreground" : "border-input bg-background",
        !inactive && !checked && "hover:bg-muted",
        inactive ? "cursor-default" : "cursor-pointer",
        disabled && "opacity-50",
      )}
    >
      <input
        type="checkbox"
        id={id}
        className="sr-only"
        checked={checked}
        onChange={(e) => onCheckedChange(e.target.checked)}
        disabled={disabled}
        aria-readonly={readOnly || undefined}
      />
      {checked && <CheckIcon strokeWidth={3} aria-hidden className="size-3.5" />}
      <span className="text-trim">{label}</span>
    </label>
  );
}
