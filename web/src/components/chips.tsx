import { Check, X } from "lucide-react";
import { useState } from "react";
import { cn } from "cn";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

/** Free-text tags with suggestions.
 *
 * Suggestions matter more than they look: most people cannot name a useful job
 * keyword from a blank field, but will recognise one from a list.
 */
export function Chips({
  value,
  onChange,
  placeholder,
  suggestions = [],
}: {
  value: string[];
  onChange: (next: string[]) => void;
  placeholder?: string;
  suggestions?: string[];
}) {
  const [draft, setDraft] = useState("");

  function add(item: string) {
    const clean = item.trim();
    if (!clean) return;
    if (value.some((existing) => existing.toLowerCase() === clean.toLowerCase())) return;
    onChange([...value, clean]);
    setDraft("");
  }

  const unused = suggestions.filter(
    (item) => !value.some((existing) => existing.toLowerCase() === item.toLowerCase()),
  );

  return (
    <div className="space-y-3">
      {value.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {value.map((item) => (
            <span
              key={item}
              className="inline-flex items-center gap-1 rounded-full bg-primary/10 py-1 pr-1 pl-2.5 text-xs font-medium text-primary"
            >
              {item}
              <button
                type="button"
                onClick={() => onChange(value.filter((other) => other !== item))}
                className="rounded-full p-0.5 hover:bg-card/20"
                aria-label={`Remove ${item}`}
              >
                <X className="size-3" />
              </button>
            </span>
          ))}
        </div>
      )}

      <div className="flex gap-2">
        <Input
          value={draft}
          placeholder={placeholder}
          onChange={(event) => setDraft(event.target.value)}
          // Typed-but-not-added text is the classic tag-input trap: the user types
          // "backend engineer", clicks Continue, and the word is silently dropped.
          // Committing on blur means leaving the field is enough.
          onBlur={() => add(draft)}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === ",") {
              event.preventDefault();
              add(draft);
            }
          }}
        />
        <Button variant="outline" onClick={() => add(draft)} disabled={!draft.trim()}>
          Add
        </Button>
      </div>

      {unused.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {unused.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => add(item)}
              className="rounded-full border border-dashed border-border px-2.5 py-1 text-xs text-muted-foreground transition hover:border-primary hover:text-foreground"
            >
              + {item}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** Pick none, one or several from a fixed list. */
export function Choices({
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
          <button
            key={option.value}
            type="button"
            onClick={() =>
              onChange(
                active
                  ? value.filter((item) => item !== option.value)
                  : multiple
                    ? [...value, option.value]
                    : [option.value],
              )
            }
            className={cn(
              "relative rounded-lg border px-3 py-2.5 text-left text-sm transition",
              "border-border bg-card hover:border-ring",
              active && "border-primary/50 bg-primary/5 text-primary",
            )}
          >
            <span className="block font-medium">{option.label}</span>
            {option.hint && (
              <span className={cn("block text-xs text-muted-foreground")}>{option.hint}</span>
            )}

            {active && <Check className="size-4 text-primary absolute right-2 top-3" />}
          </button>
        );
      })}
    </div>
  );
}
