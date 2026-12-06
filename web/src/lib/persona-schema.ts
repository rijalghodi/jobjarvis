import { z } from "zod";

export const SENIORITY_OPTIONS = ["Entry level", "Mid level", "Senior level", "Leadership"];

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
  "Software Engineer",
  "Backend Engineer",
  "Frontend Developer",
  "Product Manager",
  "Data Analyst",
  "Data Scientist",
  "Machine Learning Enineer",
  "Devops Engineer",
  "Cyber Security",
  "Site Realiability Engineer",
];

/** Places to work from, for the on-site switch. "Remote" is deliberately not
 *  here any more: it is a switch of its own, not a city. */
export const ONSITE_LOCATION_SUGGESTIONS = [
  "Singapore",
  "Jakarta",
  "London",
  "Berlin",
  "United States",
];

/** Where a remote job may be based. Boards write remote roles as "Remote (US)"
 *  or "Remote - EMEA", so these are regions rather than cities. */
export const REMOTE_LOCATION_SUGGESTIONS = [
  "Worldwide",
  "United States",
  "Europe",
  "EMEA",
  "APAC",
  "Indonesia",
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
 * Only one field is genuinely required: without a keyword there is nothing to
 * score against, and nothing to call the hunt either — the keywords are the
 * persona's identity. The rest are "not applicable" rather than "missing", and
 * are scored as such.
 */
export const personaSchema = z.object({
  role_keywords: z.array(z.string()).min(1, "At least one keyword, or nothing can be scored."),
  seniority: z.array(z.string()),
  job_types: z.array(z.string()),
  remote_enabled: z.boolean(),
  onsite_enabled: z.boolean(),
  location_remote: z.array(z.string()),
  location_onsite: z.array(z.string()),
  include_keywords: z.array(z.string()),
  exclude_keywords: z.array(z.string()),
  exclude_companies: z.array(z.string()),
});

export type PersonaForm = z.infer<typeof personaSchema>;

export const BLANK_PERSONA: PersonaForm = {
  role_keywords: [],
  seniority: [],
  job_types: [],
  remote_enabled: false,
  onsite_enabled: false,
  location_remote: [],
  location_onsite: [],
  include_keywords: [],
  exclude_keywords: [],
  exclude_companies: [],
};

export const preferencesSchema = personaSchema;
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
  salary_floor_yearly: z.number().int().positive().nullable(),
  salary_floor_hourly: z.number().int().positive().nullable(),
});

export type ScreeningForm = z.infer<typeof screeningSchema>;

export const BLANK_SCREENING: ScreeningForm = {
  work_countries: [],
  needs_sponsorship: false,
  notice_period: "",
  open_to_relocation: false,
  willing_to_travel: false,
  languages: [],
  phone: "",
  linkedin_url: "",
  current_country: "",
  current_city: "",
  current_title: "",
  current_salary_yearly: null,
  current_salary_hourly: null,
  salary_floor_yearly: null,
  salary_floor_hourly: null,
};

export const answerSchema = z.object({
  question: z.string().trim().min(1, "What does the posting ask?"),
  answer: z.string(),
});

export type AnswerForm = z.infer<typeof answerSchema>;

export const AUTO_APPLY_OPTIONS = [
  { value: "off", label: "Manual", hint: "Review everything before it is sent" },
  { value: "on", label: "Auto", hint: "Apply without asking, within the limits below" },
];

export const autoSchema = z.object({
  auto_apply: z.boolean(),
  auto_min_score: z.number().int().min(0).max(100),
  auto_daily_cap: z.number().int().min(1, "At least one, or auto mode does nothing."),
  auto_allow_cover_letter: z.boolean(),
});

export type AutoForm = z.infer<typeof autoSchema>;

export const BLANK_AUTO: AutoForm = {
  auto_apply: false,
  auto_min_score: 80,
  auto_daily_cap: 10,
  auto_allow_cover_letter: false,
};

/** Onboarding fills in all three groups at once, so it needs one shape that
 *  covers them. The edit screen keeps them apart: there each tab saves alone. */
export const onboardingSchema = personaSchema.extend({
  ...screeningSchema.shape,
  ...autoSchema.shape,
});

export type OnboardingForm = z.infer<typeof onboardingSchema>;

export const BLANK_ONBOARDING: OnboardingForm = {
  ...BLANK_PERSONA,
  ...BLANK_SCREENING,
  ...BLANK_AUTO,
};
