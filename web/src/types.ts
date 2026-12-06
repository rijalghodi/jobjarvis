export type Persona = {
  id: number;
  slug: string;
  name: string;
  role_keywords: string[];
  seniority: string[];
  job_types: string[];
  locations: string[];
  currency: string;
  timezone_name: string | null;
  remote_only: boolean;
  salary_floor_yearly: number | null;
  salary_floor_hourly: number | null;
  include_keywords: string[];
  exclude_keywords: string[];
  exclude_companies: string[];
  work_countries: string[];
  needs_sponsorship: boolean;
  notice_period: string;
  open_to_relocation: boolean;
  willing_to_travel: boolean;
  languages: string[];
  phone: string;
  linkedin_url: string;
  current_country: string;
  current_city: string;
  current_title: string;
  current_salary_yearly: number | null;
  current_salary_hourly: number | null;
  resume_template_name: string;
  auto_apply: boolean;
  auto_min_score: number;
  auto_daily_cap: number;
  auto_allow_cover_letter: boolean;
};

export type Job = {
  id: number;
  source: "greenhouse" | "lever";
  external_id: string;
  fingerprint: string;
  title: string;
  company: string;
  location: string | null;
  url: string;
  description: string;
  job_type: string | null;
  salary_min: number | null;
  salary_max: number | null;
  currency: string | null;
  /** "year" or "hour" when the board says; null when it does not. */
  salary_period: string | null;
  remote: boolean;
  status: "active" | "expired";
  first_seen: string;
  last_seen: string;
  posted_at: string | null;
};

export type JobDetail = {
  job: Job;
  score: number;
  reason: string;
  /** False for every current source: submitting needs a per-board key. */
  easy_apply: boolean;
  apply_reason: string;
  apply_docs: string | null;
  /** Why the persona's exclusions rule this job out, when they do. */
  excluded_reason: string | null;
};

/** What the data actually holds, so filters can show real counts. */
export type Facets = {
  job_types: [string, number][];
  sources: [string, number][];
  total: number;
  with_salary: number;
  remote: number;
  salary_range: [number, number] | null;
};

export type Answer = {
  id: number;
  persona_id: number;
  question: string;
  answer: string;
  updated_at: string;
};

export type TailorRationale = {
  kept_experience?: string[];
  dropped_experience?: string[];
  reworded?: string[];
  kept_projects?: string[];
  skill_groups?: string[];
  notes?: string;
};

export type Prepared = {
  application: Application;
  tailored_resume: ResumeDocument;
  rationale: TailorRationale;
  cover_letter: string | null;
  template: string;
  template_fell_back: boolean;
  pdf_url: string;
};

export type ScoredJob = {
  job: Job;
  score: number;
  reason: string;
  persona_id?: number | null;
  persona_name?: string | null;
};

/** One page of jobs, with the size of the whole filtered set. */
export type JobPage = {
  items: ScoredJob[];
  total: number;
  limit: number;
  offset: number;
  /** How many jobs the persona's exclusions removed before scoring. */
  excluded: number;
};

/** An application with enough of its job to be readable without another fetch. */
export type ApplicationRow = {
  application: Application;
  job_title: string;
  company: string;
  job_url: string;
  persona_name: string;
};

export type ApplicationPage = {
  items: ApplicationRow[];
  total: number;
  limit: number;
  offset: number;
};

/** A model the provider says this key can use. */
export type ModelChoice = {
  id: string;
  label: string;
};

export type Application = {
  id: number;
  persona_id: number;
  job_id: number;
  resume_version_id: number | null;
  resume_template_name: string;
  resume_pdf_path: string | null;
  cover_letter: string | null;
  status: "prepared" | "submitted" | "rejected" | "interview" | "offer";
  auto: boolean;
  score: number | null;
  notes: string;
  created_at: string;
  submitted_at: string | null;
};

export type ProviderName = "anthropic" | "openai";

export type Provider = {
  name: ProviderName;
  model: string;
  /** The key itself is never sent to the browser, only whether one is set. */
  has_api_key: boolean;
  key_from_env: boolean;
};

export type Settings = {
  scrape_hour: number;
  scrape_minute: number;
  llm_provider: ProviderName;
  provider_from_env: boolean;
  providers: Provider[];
  boards: number;
};

export type Board = {
  id: number;
  source: "greenhouse" | "lever";
  token: string;
  label: string;
  active: boolean;
  last_ok_at: string | null;
  last_error: string | null;
  last_job_count: number | null;
};

export type ResumeTemplate = {
  name: string;
  label: string;
  description: string;
  entry: string;
  resume_schema_version: number;
  builtin: boolean;
  editable: boolean;
  removable: boolean;
  files: string[];
  bundle_sha256: string;
  imported_at: string | null;
  /** An imported bundle no longer matching the hash recorded at import. */
  modified_on_disk: boolean;
};

export type ResumeTemplateFile = {
  name: string;
  path: string;
  content: string;
  editable: boolean;
};

/** The resume document. One shape for the master resume and the tailored output. */
export type ResumeDocument = {
  schema_version: number;
  basics: {
    name: string;
    headline: string;
    email: string;
    phone: string;
    location: string;
    links: { label: string; url: string }[];
  };
  summary: string;
  experience: {
    id: string;
    organisation: string;
    role: string;
    location: string;
    start: string;
    end: string | null;
    bullets: string[];
    tags: string[];
  }[];
  education: {
    id: string;
    institution: string;
    qualification: string;
    field: string;
    location: string;
    start: string;
    end: string | null;
    notes: string;
  }[];
  /** `skills`, not `items`: see DESIGN.md section 5. */
  skills: { group: string; skills: string[] }[];
  projects: {
    id: string;
    name: string;
    url: string;
    summary: string;
    bullets: string[];
    tags: string[];
  }[];
  certifications: { name: string; issuer: string; date: string; url: string }[];
  languages: { name: string; level: string }[];
  extra_sections: {
    title: string;
    entries: { heading: string; detail: string; bullets: string[] }[];
  }[];
  order: string[];
};

export type ResumeOut = {
  document: ResumeDocument;
  version_id: number | null;
  created_at: string | null;
  note: string;
};

export type ResumeVersionSummary = {
  id: number;
  schema_version: number;
  note: string;
  created_at: string;
};

export type ExtractedPersonaHints = {
  name: string;
  role_keywords: string[];
  seniority: string[];
  locations: string[];
  include_keywords: string[];
  phone: string;
  linkedin_url: string;
  current_title: string;
  languages: string[];
};

export type ExtractedResume = {
  document: ResumeDocument;
  persona: ExtractedPersonaHints;
  used_llm: boolean;
};

export type ImportedResume = {
  data: ExtractedResume;
  filename: string;
  importedAt: number;
};

export type ScrapeRun = {
  id: number;
  started_at: string;
  finished_at: string | null;
  boards: number;
  jobs_found: number;
  jobs_new: number;
  applied: number;
  skipped: number;
  error: string | null;
};
