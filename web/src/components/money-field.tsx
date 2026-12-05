import { Controller, type Control, type FieldValues, type Path } from "react-hook-form";

import { Input } from "@/components/ui/input";

/** A whole-number money field that stores null, not 0, when left empty.
 *
 * Empty and zero mean different things here: "no floor set" is scored as not
 * applicable, while a floor of 0 would be a floor every job clears.
 */
export function MoneyField<T extends FieldValues>({
  control,
  name,
  unit,
  placeholder,
}: {
  control: Control<T>;
  name: Path<T>;
  unit: string;
  placeholder: string;
}) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field }) => (
        <label className="flex items-center gap-2">
          <Input
            type="number"
            min={1}
            className="w-44"
            placeholder={placeholder}
            value={(field.value as number | null) ?? ""}
            onChange={(event) =>
              field.onChange(event.target.value ? Number(event.target.value) : null)
            }
          />
          <span className="text-sm text-muted-foreground">{unit}</span>
        </label>
      )}
    />
  );
}
