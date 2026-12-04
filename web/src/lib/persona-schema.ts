import { z } from "zod";

/** One shape for the persona form, shared by onboarding and the edit screen.
 *
 * Only two fields are genuinely required: without a name there is nothing to
 * call the hunt, and without a keyword there is nothing to score against. The
 * rest are "not applicable" rather than "missing", and are scored as such.
 */
export const personaSchema = z.object({
  name: z.string().trim().min(1, "Give the hunt a name."),
  role_keywords: z.array(z.string()).min(1, "At least one keyword, or nothing can be scored."),
  seniority: z.array(z.string()),
  job_types: z.array(z.string()),
  locations: z.array(z.string()),
  remote_only: z.boolean(),
  salary_floor: z.number().int().positive().nullable(),
  currency: z.string().trim().min(1, "A currency code, e.g. USD."),
});

export type PersonaForm = z.infer<typeof personaSchema>;

export const BLANK_PERSONA: PersonaForm = {
  name: "",
  role_keywords: [],
  seniority: [],
  job_types: [],
  locations: [],
  remote_only: false,
  salary_floor: null,
  currency: "USD",
};
