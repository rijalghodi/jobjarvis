import { Button } from "@/components/ui/button";

/** Pick none, one or several from a fixed list. */
export function ChoiceGroup({
  options,
  value,
  onChange,
  multiple = true,
}: {
  options: { value: string; label: string; hint?: string }[];
  value: string[];
  onChange: (next: string[]) => void;
  multiple?: boolean;
}) {
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {options.map((option) => {
        const active = value.includes(option.value);
        return (
          <Button
            key={option.value}
            type="button"
            variant={active ? "default" : "outline"}
            aria-pressed={active}
            className="h-auto justify-start px-3 py-2.5 text-left"
            onClick={() =>
              onChange(
                active
                  ? value.filter((item) => item !== option.value)
                  : multiple
                    ? [...value, option.value]
                    : [option.value],
              )
            }
          >
            <span className="block">
              <span className="block font-medium">{option.label}</span>
              {option.hint && (
                <span
                  className={`block text-xs font-normal ${
                    active ? "text-primary-foreground/70" : "text-muted-foreground"
                  }`}
                >
                  {option.hint}
                </span>
              )}
            </span>
          </Button>
        );
      })}
    </div>
  );
}
