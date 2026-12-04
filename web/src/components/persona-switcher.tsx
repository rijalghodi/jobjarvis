import { ChevronsUpDown } from 'lucide-react';
import { Link } from 'react-router-dom';

import { initials } from '@/lib/persona-color';
import { usePersonas } from '@/lib/use-persona';

/** The active persona, always visible.
 *
 * Everything in the app is scoped to one persona, so which one is active can
 * never be implicit: scores, CVs and applications all change with it. This goes
 * to `/personas`, the list you switch from — the nav's own Persona item goes to
 * the active one's settings instead.
 */
export function PersonaSwitcher() {
  const { selected, personas } = usePersonas();

  if (personas.length === 0) return null;

  if (!selected) {
    return (
      <Link to="/personas" className="text-sm text-muted-foreground hover:text-foreground">
        Choose a persona
      </Link>
    );
  }

  return (
    <Link
      to="/personas"
      title={`Switch persona — ${personas.length} available`}
      className="flex items-center gap-2 rounded-full border border-border py-1 pr-2 pl-1 transition hover:bg-muted"
    >
      <span className="flex size-6 items-center justify-center rounded-full bg-primary text-[10px] font-semibold text-primary-foreground">
        {initials(selected.name)}
      </span>
      <span className="hidden max-w-32 truncate text-sm font-medium sm:inline">
        {selected.name}
      </span>
      <ChevronsUpDown className="size-3.5 text-muted-foreground" />
    </Link>
  );
}
