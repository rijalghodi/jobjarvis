import type { Persona } from "@/types";

/** What to call a persona on screen.
 *
 * A persona has no name of its own: the roles it hunts for are its identity, so
 * the label is derived on every read and can never drift from them. Not unique,
 * and not meant to be — `slug` is the identifier that has to be.
 */
export function personaLabel(persona: Pick<Persona, "role_keywords">): string {
  return persona.role_keywords.join(", ") || "Untitled persona";
}
