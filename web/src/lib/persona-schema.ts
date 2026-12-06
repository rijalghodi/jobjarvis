import { z } from "zod";

export const SENIORITY_OPTIONS = [
  "Intern",
  "Junior",
  "Mid",
  "Senior",
  "Staff",
  "Lead",
  "Principal",
  "Manager",
];

export const JOB_TYPES = [
  { value: "Full-time", label: "Full-time", hint: "Permanent employment" },
  { value: "Contract", label: "Contract", hint: "Fixed term" },
  { value: "Freelance", label: "Freelance", hint: "Project work" },
  { value: "Part-time", label: "Part-time", hint: "Reduced hours" },
  { value: "Internship", label: "Internship", hint: "Early career" },
  { value: "Temporary", label: "Temporary", hint: "Short term" },
];

export const JOB_TYPE_SUGGESTIONS = JOB_TYPES.map((item) => item.value);

export const ROLE_SUGGESTIONS = [
  "engineer",
  "developer",
  "designer",
  "product manager",
  "data analyst",
  "barista",
  "marketing",
  "support",
  "operations",
  "writer",
];

export const LOCATION_SUGGESTIONS = [
  "Remote",
  "Singapore",
  "Jakarta",
  "London",
  "Berlin",
  "United States",
];

export const NOTICE_PERIODS = [
  { value: "immediately", label: "Immediately" },
  { value: "1 week", label: "In 1 week" },
  { value: "2 weeks", label: "In 2 weeks" },
  { value: "1 month", label: "In 1 month" },
  { value: "2 months", label: "In 2 months" },
];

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
  /** Two floors: an hourly rate and a yearly salary are not the same number. */
  salary_floor_yearly: z.number().int().positive().nullable(),
  salary_floor_hourly: z.number().int().positive().nullable(),
  currency: z.string().trim().min(1, "A currency code, e.g. USD."),
  include_keywords: z.array(z.string()),
  exclude_keywords: z.array(z.string()),
  exclude_companies: z.array(z.string()),
});

export type PersonaForm = z.infer<typeof personaSchema>;

export const BLANK_PERSONA: PersonaForm = {
  name: "",
  role_keywords: [],
  seniority: [],
  job_types: [],
  locations: [],
  remote_only: false,
  salary_floor_yearly: null,
  salary_floor_hourly: null,
  currency: "USD",
  include_keywords: [],
  exclude_keywords: [],
  exclude_companies: [],
};

export const preferencesSchema = personaSchema.extend({
  resume_template_name: z.string(),
});

export type PreferencesForm = z.infer<typeof preferencesSchema>;

/** Everything an application form asks that is a value, not a sentence.
 *
 * Kept apart from the search preferences above because it answers a different
 * question: those decide which jobs are worth your time, these get typed into
 * the form once you have chosen one.
 */
export const screeningSchema = z.object({
  work_countries: z.array(z.string()),
  needs_sponsorship: z.boolean(),
  notice_period: z.string(),
  open_to_relocation: z.boolean(),
  willing_to_travel: z.boolean(),
  languages: z.array(z.string()),
  phone: z.string().trim(),
  linkedin_url: z.string().trim(),
  current_country: z.string().trim(),
  current_city: z.string().trim(),
  current_title: z.string().trim(),
  current_salary_yearly: z.number().int().positive().nullable(),
  current_salary_hourly: z.number().int().positive().nullable(),
});

export type ScreeningForm = z.infer<typeof screeningSchema>;

export const answerSchema = z.object({
  question: z.string().trim().min(1, "What does the posting ask?"),
  answer: z.string(),
});

export type AnswerForm = z.infer<typeof answerSchema>;

export const autoSchema = z.object({
  auto_apply: z.boolean(),
  auto_min_score: z.number().int().min(0).max(100),
  auto_daily_cap: z.number().int().min(1, "At least one, or auto mode does nothing."),
  auto_allow_cover_letter: z.boolean(),
});

export type AutoForm = z.infer<typeof autoSchema>;
