import { Plus, X } from "lucide-react";
import { useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "./ui/combobox";

export type TagInputProps = {
  value?: string[];
  onChange?: (next: string[]) => void;
  placeholder?: string;
  suggestions?: string[];
  disabled?: boolean;
};

/** Free-text tags with suggestions.
 *
 * Suggestions matter more than they look: most people cannot name a useful job
 * keyword from a blank field, but will recognise one from a list. They live in
 * the combobox popup, so the same field both offers them and accepts anything
 * that is not on the list.
 */
export function TagInput({
  value = [],
  onChange,
  placeholder,
  suggestions = [],
  disabled,
}: TagInputProps) {
  const [draft, setDraft] = useState("");
  // Enter means "pick the highlighted suggestion" when one is highlighted and
  // "commit what I typed" otherwise, so the two cannot both fire at once.
  const [highlighted, setHighlighted] = useState<string | undefined>(undefined);
  // Clicking a suggestion blurs the input on the way to the popup. Committing
  // the draft on blur while it is open would add the typed text as well.
  const [open, setOpen] = useState(false);

  function add(item: string) {
    const clean = item.trim();
    if (!clean) return;
    if (value?.some((existing) => existing.toLowerCase() === clean.toLowerCase())) return;
    onChange?.([...value, clean]);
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
              <span className="text-trim">{item}</span>
              <button
                type="button"
                onClick={() => onChange?.(value.filter((other) => other !== item))}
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
        <Combobox<string>
          items={unused}
          // Never hold a selection: a pick becomes a tag, and the field goes
          // back to empty, ready for the next one.
          value={null}
          inputValue={draft}
          onInputValueChange={(next) => setDraft(next)}
          onValueChange={(picked) => {
            if (picked) add(picked);
          }}
          onItemHighlighted={(item) => setHighlighted(item)}
          onOpenChange={(next) => setOpen(next)}
          openOnInputClick
        >
          <ComboboxInput
            className="flex-1"
            placeholder={placeholder}
            disabled={disabled}
            multiple
            // Typed-but-not-added text is the classic tag-input trap: type
            // "backend engineer", click Continue, and the word is silently
            // dropped. Committing on blur means leaving the field is enough.
            onBlur={() => {
              if (!open) add(draft);
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                // A highlighted suggestion wins; the combobox turns it into an
                // onValueChange, which adds it.
                if (highlighted !== undefined) return;
                event.preventDefault();
                add(draft);
                return;
              }
              if (event.key === ",") {
                event.preventDefault();
                add(draft);
              }
            }}
          />
          <ComboboxContent>
            {/* Never a dead end: with nothing left to pick, the empty state is
                itself the way to add what was typed. */}
            <ComboboxEmpty className="p-1">
              {draft.trim() ? (
                <button
                  type="button"
                  // Keep focus in the input, so blur does not also commit the
                  // draft and add the tag twice.
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => add(draft)}
                  className="flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-left text-sm text-foreground hover:bg-accent hover:text-accent-foreground"
                >
                  <Plus className="size-4 shrink-0" />
                  Add “{draft.trim()}”
                </button>
              ) : (
                <span className="py-1.5">No suggestions left — type to add your own.</span>
              )}
            </ComboboxEmpty>
            <ComboboxList>
              {(item: string) => (
                <ComboboxItem key={item} value={item}>
                  {item}
                </ComboboxItem>
              )}
            </ComboboxList>
          </ComboboxContent>
        </Combobox>
        <Button type="button" variant="outline" onClick={() => add(draft)} disabled={!draft.trim()}>
          Add
        </Button>
      </div>
    </div>
  );
}
