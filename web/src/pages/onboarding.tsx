import { ArrowLeft, ArrowRight, Check, ExternalLink, Loader2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';

import { Choices, Chips } from '@/components/chips';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { api } from '@/lib/api';
import { usePersonas } from '@/lib/use-persona';
import type { Board, Persona, Settings } from '@/types';

const SENIORITY = ['Intern', 'Junior', 'Mid', 'Senior', 'Staff', 'Lead', 'Principal', 'Manager'];

const JOB_TYPES = [
  { value: 'Full-time', label: 'Full-time', hint: 'Permanent employment' },
  { value: 'Contract', label: 'Contract', hint: 'Fixed term' },
  { value: 'Freelance', label: 'Freelance', hint: 'Project work' },
  { value: 'Part-time', label: 'Part-time', hint: 'Reduced hours' },
  { value: 'Internship', label: 'Internship', hint: 'Early career' },
  { value: 'Temporary', label: 'Temporary', hint: 'Short term' },
];

const ROLE_SUGGESTIONS = [
  'engineer', 'developer', 'designer', 'product manager', 'data analyst',
  'barista', 'marketing', 'support', 'operations', 'writer',
];

type Step = {
  title: string;
  lead: string;
  required: boolean;
  done: boolean;
  body: React.ReactNode;
};

type Draft = {
  name: string;
  role_keywords: string[];
  seniority: string[];
  job_types: string[];
  locations: string[];
  remote_only: boolean;
  salary_floor: number | null;
  currency: string;
};

const BLANK: Draft = {
  name: '',
  role_keywords: [],
  seniority: [],
  job_types: [],
  locations: [],
  remote_only: false,
  salary_floor: null,
  currency: 'USD',
};

export function Onboarding() {
  const navigate = useNavigate();
  const { personas, refresh, select } = usePersonas();
  const [params] = useSearchParams();
  const cloneFrom = params.get('clone');

  const [step, setStep] = useState(0);
  const [draft, setDraft] = useState<Draft>(BLANK);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  // Cloning copies the preferences and leaves the name blank: a clone that keeps
  // the name is indistinguishable from the original in the switcher.
  useEffect(() => {
    if (!cloneFrom) return;
    const source = personas.find((persona) => persona.id === Number(cloneFrom));
    if (!source) return;
    setDraft({
      name: `${source.name} (copy)`,
      role_keywords: [...source.role_keywords],
      seniority: [...source.seniority],
      job_types: [...source.job_types],
      locations: [...source.locations],
      remote_only: source.remote_only,
      salary_floor: source.salary_floor,
      currency: source.currency,
    });
  }, [cloneFrom, personas]);

  const first = personas.length === 0;

  const steps: Step[] = [
    {
      title: first ? 'Welcome to JobJarvis' : 'New persona',
      lead: first
        ? 'This app collects jobs from company job boards, scores them against what you want, and tailors a CV for the ones you pick. First, who are you applying as?'
        : 'A persona is one job hunt: its own preferences, CV and answer bank.',
      required: true,
      done: draft.name.trim().length > 0,
      body: (
        <div className="space-y-3">
          <Input
            autoFocus
            placeholder="Software Engineer"
            value={draft.name}
            onChange={(event) => setDraft({ ...draft, name: event.target.value })}
            onKeyDown={(event) => event.key === 'Enter' && draft.name.trim() && setStep(1)}
          />
          <p className="text-sm text-muted-foreground">
            Name it after the hunt, not after yourself — you might run{' '}
            <em>Software Engineer</em> and <em>Barista</em> side by side, each with its own
            CV.
          </p>
        </div>
      ),
    },
    {
      title: 'What should match?',
      lead: 'Words that appear in the job titles you want. This is the single biggest part of the match score.',
      required: true,
      done: draft.role_keywords.length > 0,
      body: (
        <Chips
          value={draft.role_keywords}
          onChange={(role_keywords) => setDraft({ ...draft, role_keywords })}
          placeholder="backend engineer"
          suggestions={ROLE_SUGGESTIONS}
        />
      ),
    },
    {
      title: 'What level?',
      lead: 'Leave it empty and seniority is simply not scored — that is better than guessing.',
      required: false,
      done: true,
      body: (
        <Chips
          value={draft.seniority}
          onChange={(seniority) => setDraft({ ...draft, seniority })}
          placeholder="Senior"
          suggestions={SENIORITY}
        />
      ),
    },
    {
      title: 'What kind of work?',
      lead: 'Most boards do not publish this. Pick anyway — it only scores when the job says.',
      required: false,
      done: true,
      body: (
        <Choices
          options={JOB_TYPES}
          value={draft.job_types}
          onChange={(job_types) => setDraft({ ...draft, job_types })}
        />
      ),
    },
    {
      title: 'Where?',
      lead: 'Cities, countries or regions. Remote jobs always count as a match.',
      required: false,
      done: true,
      body: (
        <div className="space-y-4">
          <Chips
            value={draft.locations}
            onChange={(locations) => setDraft({ ...draft, locations })}
            placeholder="Jakarta"
            suggestions={['Remote', 'Singapore', 'Jakarta', 'London', 'Berlin', 'United States']}
          />
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              className="size-4 accent-primary"
              checked={draft.remote_only}
              onChange={(event) => setDraft({ ...draft, remote_only: event.target.checked })}
            />
            Only show remote jobs
          </label>
        </div>
      ),
    },
    {
      title: 'Minimum salary?',
      lead: 'Optional, and worth knowing: company job boards almost never publish pay. Set this and jobs that stay silent are simply not scored on it.',
      required: false,
      done: true,
      body: (
        <div className="flex items-center gap-2">
          <Input
            className="w-24"
            value={draft.currency}
            onChange={(event) => setDraft({ ...draft, currency: event.target.value })}
          />
          <Input
            type="number"
            placeholder="80000"
            value={draft.salary_floor ?? ''}
            onChange={(event) =>
              setDraft({
                ...draft,
                salary_floor: event.target.value ? Number(event.target.value) : null,
              })
            }
          />
          <span className="text-sm text-muted-foreground">per year</span>
        </div>
      ),
    },
    {
      title: 'Where should jobs come from?',
      lead: '',
      required: true,
      done: true, // validated by the step itself
      body: <BoardsStep />,
    },
  ];

  // Boards and the API key belong to the installation, not to a persona. Asking
  // for them again on the second persona would imply the first one's answers did
  // not count — and the second would be editing the same rows. The first run sets
  // them up; after that both live in Settings.
  if (first) {
    steps.push({
      title: 'Connect a model',
      lead: '',
      required: false,
      done: true,
      body: <ApiKeyStep />,
    });
  } else {
    steps.splice(steps.length - 1, 1); // drop the boards step
  }

  const current = steps[step]!;
  const last = step === steps.length - 1;

  async function finish() {
    setSaving(true);
    setError('');
    try {
      const persona = await api.post<Persona>('/personas', {
        name: draft.name.trim(),
        role_keywords: draft.role_keywords,
        seniority: draft.seniority,
        job_types: draft.job_types,
        locations: draft.locations,
        remote_only: draft.remote_only,
        salary_floor: draft.salary_floor,
        currency: draft.currency.trim() || 'USD',
      });
      await refresh();
      if (persona.id) select(persona.id);
      navigate('/jobs');
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : 'Could not save the persona.');
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl">
      <ol className="mb-8 flex gap-1.5">
        {steps.map((item, index) => (
          <li
            key={item.title}
            className={`h-1 flex-1 rounded-full transition ${
              index < step ? 'bg-primary' : index === step ? 'bg-primary/40' : 'bg-muted'
            }`}
            aria-current={index === step ? 'step' : undefined}
          />
        ))}
      </ol>

      <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
        Step {step + 1} of {steps.length}
        {!current.required && ' · optional'}
      </p>
      <h1 className="mt-1 text-2xl font-semibold tracking-tight">{current.title}</h1>
      {current.lead && <p className="mt-2 text-muted-foreground">{current.lead}</p>}

      <div className="mt-6">{current.body}</div>

      {error && <p className="mt-4 text-sm text-red-600">{error}</p>}

      <div className="mt-8 flex items-center gap-2 border-t border-border pt-5">
        {step > 0 && (
          <Button variant="ghost" onClick={() => setStep(step - 1)}>
            <ArrowLeft /> Back
          </Button>
        )}
        <span className="flex-1" />

        {!current.required && !last && (
          <Button variant="ghost" onClick={() => setStep(step + 1)}>
            Skip — fill this in later
          </Button>
        )}

        {last ? (
          <Button onClick={finish} disabled={saving || !draft.name.trim()}>
            {saving ? <Loader2 className="animate-spin" /> : <Check />}
            {saving ? 'Creating…' : 'Create persona'}
          </Button>
        ) : (
          <Button onClick={() => setStep(step + 1)} disabled={current.required && !current.done}>
            Continue <ArrowRight />
          </Button>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------ boards step -- */

function BoardsStep() {
  const [boards, setBoards] = useState<Board[]>([]);
  const [token, setToken] = useState('');
  const [source, setSource] = useState<'greenhouse' | 'lever'>('greenhouse');
  const [busy, setBusy] = useState(false);

  const load = () => api.get<Board[]>('/settings/boards').then(setBoards);
  useEffect(() => {
    load();
  }, []);

  async function add() {
    if (!token.trim()) return;
    setBusy(true);
    try {
      await api.post('/settings/boards', { source, token });
      setToken('');
      await load();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="rounded-lg border border-border bg-card p-4 text-sm leading-relaxed">
        <p>
          Companies like Stripe do not build their own careers page — they rent one from{' '}
          <strong>Greenhouse</strong> or <strong>Lever</strong>. Each company gets a nickname
          in the address:
        </p>
        <pre className="mt-3 rounded bg-muted/50 p-3 text-xs">
{`job-boards.greenhouse.io/stripe   →  stripe
jobs.lever.co/spotify             →  spotify`}
        </pre>
        <p className="mt-3">
          That nickname is all JobJarvis needs — no account, no key. Every morning it asks
          each board what it has.
        </p>
        <p className="mt-3 text-muted-foreground">
          Neither company publishes a list of who rents from them, so this list is yours to
          build. Open a company&rsquo;s careers page; if the address contains{' '}
          <code>greenhouse.io</code> or <code>lever.co</code>, the last part is the nickname.
          A wrong nickname shows up as an error here rather than failing silently.
        </p>
      </div>

      <div className="flex gap-2">
        <select
          className="h-9 rounded-md border border-border px-2 text-sm"
          value={source}
          onChange={(event) => setSource(event.target.value as 'greenhouse' | 'lever')}
        >
          <option value="greenhouse">greenhouse</option>
          <option value="lever">lever</option>
        </select>
        <Input
          placeholder="stripe"
          value={token}
          onChange={(event) => setToken(event.target.value)}
          onBlur={() => add()}
          onKeyDown={(event) => event.key === 'Enter' && add()}
        />
        <Button variant="outline" onClick={add} disabled={busy || !token.trim()}>
          Add
        </Button>
      </div>

      <div>
        <p className="mb-2 text-xs font-medium tracking-wide text-muted-foreground uppercase">
          {boards.length} board{boards.length === 1 ? '' : 's'} ready
        </p>
        <ul className="flex flex-wrap gap-1.5">
          {boards.map((board) => (
            <li
              key={board.id}
              className="rounded-full bg-muted px-2.5 py-1 text-xs text-foreground"
            >
              {board.source}/{board.token}
            </li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-muted-foreground">
          A few well-known boards are already here so you can start straight away. Add or
          remove any of them later in Settings.
        </p>
      </div>
    </div>
  );
}

/* ----------------------------------------------------------- api key step -- */

function ApiKeyStep() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [key, setKey] = useState('');
  const [choice, setChoice] = useState<'anthropic' | 'openai'>('anthropic');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api.get<Settings>('/settings').then((value) => {
      setSettings(value);
      setChoice(value.llm_provider);
    });
  }, []);

  async function save() {
    setSaving(true);
    try {
      setSettings(
        await api.put<Settings>('/settings', {
          llm_provider: choice,
          [`${choice}_api_key`]: key,
        }),
      );
      setKey('');
    } finally {
      setSaving(false);
    }
  }

  const active = settings?.providers.find((provider) => provider.name === choice);

  return (
    <div className="space-y-5">
      <div className="rounded-lg border border-border bg-card p-4 text-sm leading-relaxed">
        <p>
          Collecting and scoring jobs needs no key at all — you can skip this and browse
          straight away.
        </p>
        <p className="mt-3">
          A key is needed only for the two writing jobs: <strong>tailoring your CV</strong>{' '}
          to a posting and <strong>drafting a cover letter</strong>. You pay the provider
          directly for what you use; there is no JobJarvis account.
        </p>
      </div>

      <Choices
        multiple={false}
        value={[choice]}
        onChange={(next) => next[0] && setChoice(next[0] as 'anthropic' | 'openai')}
        options={[
          { value: 'anthropic', label: 'Anthropic', hint: 'Claude models' },
          { value: 'openai', label: 'OpenAI', hint: 'GPT models' },
        ]}
      />

      <div className="space-y-2">
        <a
          className="inline-flex items-center gap-1 text-sm underline"
          href={
            choice === 'anthropic'
              ? 'https://console.anthropic.com/settings/keys'
              : 'https://platform.openai.com/api-keys'
          }
          target="_blank"
          rel="noreferrer"
        >
          {choice === 'anthropic' ? 'Get an Anthropic key' : 'Get an OpenAI key'}
          <ExternalLink className="size-3.5" />
        </a>

        {active?.key_from_env ? (
          <p className="text-sm text-muted-foreground">
            Already supplied by the <code>{choice.toUpperCase()}_API_KEY</code> environment
            variable.
          </p>
        ) : (
          <div className="flex gap-2">
            <Input
              type="password"
              placeholder={active?.has_api_key ? '••••••••  (saved)' : 'paste your key'}
              value={key}
              onChange={(event) => setKey(event.target.value)}
            />
            <Button variant="outline" onClick={save} disabled={saving || !key}>
              Save
            </Button>
          </div>
        )}

        <p className="text-xs text-muted-foreground">
          Stored unencrypted in <code>data/app.db</code> on this machine. That folder is
          gitignored — do not commit it or share it as a backup.
        </p>
      </div>
    </div>
  );
}
