import { Navigate } from "react-router-dom";

import { Skeleton } from "@/components/ui/skeleton";
import { usePersonas } from "@/hooks/use-persona";
import { PersonaEdit } from "@/pages/persona-edit";

/** The active persona's own settings, without choosing one first.
 *
 * `/personas` is the switcher — a list you visit to change which hunt you are
 * on. This is the one you are on, which is what the nav item should mean.
 */
export function MyPersona() {
  const { selected, loading } = usePersonas();

  if (loading) return <Skeleton className="h-64 w-full rounded-xl" />;
  if (!selected) return <Navigate to="/personas" replace />;

  return <PersonaEdit personaId={selected.id} />;
}
