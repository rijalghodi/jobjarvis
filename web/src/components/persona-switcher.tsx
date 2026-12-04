import { ChevronsUpDown, Plus, Users } from "lucide-react";
import { Link } from "react-router-dom";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { usePersonas } from "@/hooks/use-persona";
import { initials } from "@/lib/initials";

/** The active persona, always visible, and the fastest way to change it.
 *
 * Everything in the app is scoped to one persona, so which one is active can
 * never be implicit: scores, CVs and applications all change with it. Switching
 * happens here, in place — leaving the page you are on to pick a persona loses
 * the job you were reading.
 */
export function PersonaSwitcher() {
  const { selected, selectedId, personas, select } = usePersonas();

  if (personas.length === 0) return null;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label="Switch persona"
          className="flex items-center gap-2 rounded-full py-1 pr-2 pl-1 transition hover:bg-muted"
        >
          <span className="flex size-7 items-center justify-center rounded-full bg-primary/20 text-[10px] font-semibold text-primary">
            {selected ? initials(selected.name) : "?"}
          </span>
          <span className="hidden max-w-32 truncate text-sm font-medium sm:inline">
            {selected?.name ?? "Choose a persona"}
          </span>
          <ChevronsUpDown className="size-3.5 text-muted-foreground" />
        </button>
      </DropdownMenuTrigger>

      {/* The list scrolls; the two actions below it do not. With a dozen hunts
          saved, "New persona" would otherwise be a scroll away. */}
      <DropdownMenuContent align="end" className="w-64 overflow-y-hidden">
        <div className="max-h-72 overflow-y-auto">
          <DropdownMenuLabel>Personas</DropdownMenuLabel>
          <DropdownMenuRadioGroup
            value={selectedId === null ? "" : String(selectedId)}
            onValueChange={(next) => select(Number(next))}
          >
            {personas.map((persona) => (
              <DropdownMenuRadioItem key={persona.id} value={String(persona.id)}>
                <span className="truncate">{persona.name}</span>
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </div>

        <DropdownMenuSeparator />

        <DropdownMenuItem asChild>
          <Link to="/personas">
            <Users /> Manage personas
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link to="/onboarding">
            <Plus /> New persona
          </Link>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
