export type Persona = {
  id: number;
  slug: string;
  name: string;
  role_keywords: string[];
  seniority: string[];
  job_types: string[];
  locations: string[];
  salary_floor: number | null;
  currency: string;
  timezone_name: string | null;
  remote_only: boolean;
  auto_apply: boolean;
  auto_min_score: number;
  auto_daily_cap: number;
  auto_allow_cover_letter: boolean;
};

export type Job = {
  id: number;
  source: 'greenhouse' | 'lever';
  title: string;
  company: string;
  location: string | null;
  url: string;
  description: string;
  remote: boolean;
  status: 'active' | 'expired';
};

export type ScoredJob = {
  job: Job;
  score: number;
  reason: string;
};

export type Application = {
  id: number;
  persona_id: number;
  job_id: number;
  cv_pdf_path: string | null;
  cover_letter: string | null;
  status: 'prepared' | 'submitted' | 'rejected' | 'interview' | 'offer';
  auto: boolean;
  score: number | null;
  notes: string;
  created_at: string;
  submitted_at: string | null;
};

export type Settings = {
  scrape_hour: number;
  scrape_minute: number;
  retention_days: number;
  has_api_key: boolean;
  api_key_from_env: boolean;
  boards: number;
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
