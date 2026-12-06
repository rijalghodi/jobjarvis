import { Check } from "lucide-react";

import { Button } from "@/components/ui/button";

export type Choice = {
  value: string;
  label: string;
  hint?: string;
};

/** One option, and the only place the look of a choice is written down. */
function ChoiceButton({
  choice,
  active,
  onSelect,
}: {
  choice: Choice;
  active: boolean;
  onSelect: () => void;
}) {
  return (
    <Button
      type="button"
      variant={active ? "light" : "outline"}
      aria-pressed={active}
      className="relative h-auto justify-start px-3 py-2.5 text-left"
      onClick={onSelect}
    >
      <span className="block">
        <span className="block font-medium">{choice.label}</span>
        {choice.hint && (
          <span
            className={`block text-xs font-normal ${active ? "text-primary/70" : "text-muted-foreground"}`}
          >
            {choice.hint}
          </span>
        )}
      </span>

      {active && <Check className="size-4 absolute top-2 right-2" />}
    </Button>
  );
}

function ChoiceLayout({ children, cols = 2 }: { children: React.ReactNode; cols?: number }) {
  return <div className={`grid gap-2 sm:grid-cols-${cols}`}>{children}</div>;
}

/** Pick none, one or several from a fixed list. */
export function ChoiceGroup({
  options,
  value,
  onChange,
  cols = 2,
}: {
  options: Choice[] | string[];
  value: string[];
  onChange: (next: string[]) => void;
  cols?: number;
}) {
  const normalizedOptions: Choice[] = options.map((option) =>
    typeof option === "string" ? { value: option, label: option } : option,
  );
  return (
    <ChoiceLayout>
      {normalizedOptions.map((choice) => {
        const active = value.includes(choice.value);
        return (
          <ChoiceButton
            key={choice.value}
            choice={choice}
            active={active}
            onSelect={() =>
              onChange(
                active ? value.filter((item) => item !== choice.value) : [...value, choice.value],
              )
            }
          />
        );
      })}
    </ChoiceLayout>
  );
}

/** Pick exactly one.
 *
 * Separate from ChoiceGroup rather than a `multiple` flag on it: the value is a
 * string, not an array, so every caller stops wrapping and unwrapping one.
 * Clicking the active option does nothing — there is no empty state to fall to.
 */
export function ChoiceOne({
  options,
  value,
  onChange,
}: {
  options: Choice[];
  value: string;
  onChange: (next: string) => void;
}) {
  return (
    <ChoiceLayout>
      {options.map((choice) => (
        <ChoiceButton
          key={choice.value}
          choice={choice}
          active={value === choice.value}
          onSelect={() => value !== choice.value && onChange(choice.value)}
        />
      ))}
    </ChoiceLayout>
  );
}
