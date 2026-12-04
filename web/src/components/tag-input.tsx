import { X } from "lucide-react";
import { useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

/** Free-text tags with suggestions.
 *
 * Suggestions matter more than they look: most people cannot name a useful job
 * keyword from a blank field, but will recognise one from a list.
 */
export function TagInput({
  value,
  onChange,
  placeholder,
  suggestions = [],
  disabled,
}: {
  value: string[];
  onChange: (next: string[]) => void;
  placeholder?: string;
  suggestions?: string[];
  disabled?: boolean;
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
            <Badge key={item} className="gap-1 pr-1" variant="secondary">
              {item}
              <button
                type="button"
                onClick={() => onChange(value.filter((other) => other !== item))}
                className="rounded-full p-0.5 hover:bg-primary-foreground/20"
                aria-label={`Remove ${item}`}
              >
                <X className="size-3" />
              </button>
            </Badge>
          ))}
        </div>
      )}

      <div className="flex gap-2">
        <Input
          value={draft}
          disabled={disabled}
          placeholder={placeholder}
          onChange={(event) => setDraft(event.target.value)}
          // Typed-but-not-added text is the classic tag-input trap: type
          // "backend engineer", click Continue, and the word is silently
          // dropped. Committing on blur means leaving the field is enough.
          onBlur={() => add(draft)}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === ",") {
              event.preventDefault();
              add(draft);
            }
          }}
        />
        <Button type="button" variant="outline" onClick={() => add(draft)} disabled={!draft.trim()}>
          Add
        </Button>
      </div>

      {unused.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {unused.map((item) => (
            <Badge
              key={item}
              variant="outline"
              className="border-dashed hover:border-foreground/40 hover:text-foreground"
              asChild
            >
              <button type="button" onClick={() => add(item)}>
                + {item}
              </button>
            </Badge>
          ))}
        </div>
      )}
    </div>
  );
}
