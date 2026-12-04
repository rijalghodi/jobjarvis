import {
  Building2,
  Check,
  Clock,
  FileCode2,
  Loader2,
  RefreshCw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';

import { Callout, Empty, Page, Panel } from '@/components/page';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { api } from '@/lib/api';
import type {
  Board,
  CvTemplate,
  ModelChoice,
  ProviderName,
  ScrapeRun,
  Settings as SettingsShape,
} from '@/types';

const SECTIONS = [
  { id: 'general', label: 'General', icon: Clock },
  { id: 'model', label: 'Model provider', icon: Sparkles },
  { id: 'boards', label: 'Boards', icon: Building2 },
  { id: 'templates', label: 'CV templates', icon: FileCode2 },
  { id: 'activity', label: 'Activity', icon: RefreshCw },
] as const;

type SectionId = (typeof SECTIONS)[number]['id'];

/** Their own spelling. `capitalize` turns "openai" into "Openai". */
const PROVIDER_LABEL: Record<string, string> = {
  anthropic: 'Anthropic',
  openai: 'OpenAI',
};

export function Settings() {
  // The section lives in the URL so an error elsewhere can link straight to the
  // control that fixes it — "no API key" should land on the key field.
  const [params, setParams] = useSearchParams();
  const requested = params.get('section') as SectionId | null;
  const section: SectionId = SECTIONS.some((item) => item.id === requested)
    ? requested!
    : 'general';

  const [settings, setSettings] = useState<SettingsShape | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.get<SettingsShape>('/settings').then(setSettings);
  }, []);

  async function save(changes: Record<string, unknown>) {
    setBusy(true);
    try {
      setSettings(await api.put<SettingsShape>('/settings', changes));
    } finally {
      setBusy(false);
    }
  }

  if (!settings) return <Page title="Settings">Loading…</Page>;

  return (
    <Page title="Settings">
      <div className="grid gap-8 lg:grid-cols-[13rem_1fr]">
        <nav aria-label="Settings sections" className="lg:sticky lg:top-20 lg:self-start">
          <ul className="flex gap-1 overflow-x-auto lg:flex-col">
            {SECTIONS.map(({ id, label, icon: Icon }) => (
              <li key={id}>
                <button
                  type="button"
                  onClick={() => setParams({ section: id }, { replace: true })}
                  aria-current={section === id ? 'page' : undefined}
                  className={`flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm whitespace-nowrap transition ${
                    section === id
                      ? 'bg-primary text-primary-foreground'
                      : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                  }`}
                >
                  <Icon className="size-4" />
                  {label}
                </button>
              </li>
            ))}
          </ul>
        </nav>

        <div className="min-w-0 space-y-6">
          {section === 'general' && <General settings={settings} save={save} />}
          {section === 'model' && <Providers settings={settings} save={save} busy={busy} />}
          {section === 'boards' && <Boards />}
          {section === 'templates' && <Templates />}
          {section === 'activity' && <Activity />}
        </div>
      </div>
    </Page>
  );
}

/* ----------------------------------------------------------------- general -- */

function General({
  settings,
  save,
}: {
  settings: SettingsShape;
  save: (changes: Record<string, unknown>) => Promise<void>;
}) {
  return (
    <Panel title="Schedule and retention">
      <div className="space-y-5">
        <Field label="Daily scrape" hint={`${settings.boards} active boards`}>
          <Input
            type="number"
            min={0}
            max={23}
            className="w-20"
            value={settings.scrape_hour}
            onChange={(event) => save({ scrape_hour: Number(event.target.value) })}
          />
          <span className="text-sm text-muted-foreground">
            :{String(settings.scrape_minute).padStart(2, '0')}
          </span>
        </Field>

        <Field label="Keep jobs for" hint="then marked expired — never deleted">
          <Input
            type="number"
            min={1}
            className="w-24"
            value={settings.retention_days}
            onChange={(event) => save({ retention_days: Number(event.target.value) })}
          />
          <span className="text-sm text-muted-foreground">days</span>
        </Field>
      </div>
    </Panel>
  );
}

/* --------------------------------------------------------------- providers -- */

function Providers({
  settings,
  save,
  busy,
}: {
  settings: SettingsShape;
  save: (changes: Record<string, unknown>) => Promise<void>;
  busy: boolean;
}) {
  return (
    <>
      <Panel
        title="Active provider"
        hint="Collecting and scoring jobs needs no key. Tailoring a CV and drafting a cover letter do."
      >
        {settings.provider_from_env ? (
          <Callout>
            Forced to <strong>{settings.llm_provider}</strong> by{' '}
            <code>JOBJARVIS_LLM_PROVIDER</code>.
          </Callout>
        ) : (
          <div className="grid gap-2 sm:grid-cols-2">
            {settings.providers.map((provider) => (
              <button
                key={provider.name}
                type="button"
                onClick={() => save({ llm_provider: provider.name as ProviderName })}
                disabled={busy}
                className={`flex items-center justify-between rounded-lg px-3 py-2.5 text-left text-sm transition ${
                  settings.llm_provider === provider.name
                    ? 'bg-primary text-primary-foreground'
                    : 'ring-1 ring-foreground/15 hover:ring-foreground/40'
                }`}
              >
                <span>
                  <span className="block font-medium">
                    {PROVIDER_LABEL[provider.name] ?? provider.name}
                  </span>
                  <span
                    className={`block text-xs ${
                      settings.llm_provider === provider.name
                        ? 'text-primary-foreground/70'
                        : 'text-muted-foreground'
                    }`}
                  >
                    {provider.has_api_key ? 'key saved' : 'no key yet'}
                  </span>
                </span>
                {settings.llm_provider === provider.name && <Check className="size-4" />}
              </button>
            ))}
          </div>
        )}
      </Panel>

      {settings.providers.map((provider) => (
        <ProviderPanel
          key={provider.name}
          provider={provider}
          save={save}
          busy={busy}
        />
      ))}

      <p className="text-xs text-muted-foreground">
        Keys are stored unencrypted in <code>data/app.db</code>. The <code>data/</code>{' '}
        folder is gitignored — do not commit it or share it as a backup.
      </p>
    </>
  );
}

function ProviderPanel({
  provider,
  save,
  busy,
}: {
  provider: SettingsShape['providers'][number];
  save: (changes: Record<string, unknown>) => Promise<void>;
  busy: boolean;
}) {
  const [key, setKey] = useState('');
  const [models, setModels] = useState<ModelChoice[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function loadModels() {
    setLoading(true);
    setError('');
    try {
      setModels(await api.get<ModelChoice[]>(`/settings/providers/${provider.name}/models`));
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : 'Could not list models.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <Panel title={PROVIDER_LABEL[provider.name] ?? provider.name}>
      <div className="space-y-4">
        <Field label="API key">
          {provider.key_from_env ? (
            <span className="text-sm text-muted-foreground">
              Supplied by <code>{provider.name.toUpperCase()}_API_KEY</code>.
            </span>
          ) : (
            <>
              <Input
                type="password"
                className="w-72"
                placeholder={provider.has_api_key ? '••••••••  (saved)' : 'paste a key'}
                value={key}
                onChange={(event) => setKey(event.target.value)}
              />
              <Button
                onClick={async () => {
                  await save({ [`${provider.name}_api_key`]: key });
                  setKey('');
                  setModels(null);
                }}
                disabled={busy || !key}
              >
                Save
              </Button>
            </>
          )}
        </Field>

        <Field
          label="Model"
          hint="Listed by the provider itself, so a typo cannot reach a render."
        >
          {models ? (
            <select
              className="h-8 max-w-full rounded-lg border border-input bg-transparent px-2 text-sm"
              value={provider.model}
              onChange={(event) => save({ [`${provider.name}_model`]: event.target.value })}
            >
              {models.some((model) => model.id === provider.model) ? null : (
                <option value={provider.model}>{provider.model} (not in the list)</option>
              )}
              {models.map((model) => (
                <option key={model.id} value={model.id}>
                  {model.label}
                </option>
              ))}
            </select>
          ) : (
            <Input
              className="w-72"
              defaultValue={provider.model}
              onBlur={(event) =>
                event.target.value !== provider.model &&
                save({ [`${provider.name}_model`]: event.target.value })
              }
            />
          )}

          <Button variant="outline" size="sm" onClick={loadModels} disabled={loading}>
            {loading ? <Loader2 className="animate-spin" /> : <RefreshCw />}
            {models ? 'Refresh' : 'List models'}
          </Button>
        </Field>

        {error && <Callout tone="danger">{error}</Callout>}
        {models && models.length === 0 && (
          <Callout tone="warn">
            The provider returned no usable chat models for this key.
          </Callout>
        )}
      </div>
    </Panel>
  );
}

/* ------------------------------------------------------------------ boards -- */

function Boards() {
  const [boards, setBoards] = useState<Board[]>([]);
  const [token, setToken] = useState('');
  const [source, setSource] = useState<'greenhouse' | 'lever'>('greenhouse');
  const [error, setError] = useState('');

  const load = () => api.get<Board[]>('/settings/boards').then(setBoards);
  useEffect(() => {
    load();
  }, []);

  async function add() {
    if (!token.trim()) return;
    setError('');
    try {
      await api.post<Board>('/settings/boards', { source, token });
      setToken('');
      await load();
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : 'Could not add that board.');
    }
  }

  return (
    <Panel
      title="Boards"
      hint={
        <>
          A token is the company nickname in its board URL —{' '}
          <code>job-boards.greenhouse.io/stripe</code> is <code>stripe</code>. Neither
          Greenhouse nor Lever publishes a directory, so this list is curated by hand.
        </>
      }
    >
      <div className="flex flex-wrap gap-2">
        <select
          className="h-8 rounded-lg border border-input bg-transparent px-2 text-sm"
          value={source}
          onChange={(event) => setSource(event.target.value as 'greenhouse' | 'lever')}
        >
          <option value="greenhouse">greenhouse</option>
          <option value="lever">lever</option>
        </select>
        <Input
          className="w-48"
          placeholder="stripe"
          value={token}
          onChange={(event) => setToken(event.target.value)}
          onBlur={() => token.trim() && add()}
          onKeyDown={(event) => event.key === 'Enter' && add()}
        />
        <Button onClick={add} disabled={!token.trim()}>
          Add
        </Button>
      </div>

      {error && (
        <div className="mt-3">
          <Callout tone="danger">{error}</Callout>
        </div>
      )}

      <ul className="mt-4 divide-y divide-border">
        {boards.map((board) => (
          <li key={board.id} className="flex items-center gap-3 py-2.5 text-sm">
            <span className="w-24 shrink-0 text-muted-foreground">{board.source}</span>
            <span
              className={board.active ? 'font-medium' : 'text-muted-foreground line-through'}
            >
              {board.token}
            </span>
            <span className="flex-1 truncate text-xs">
              {board.last_error ? (
                <span className="text-destructive">{board.last_error}</span>
              ) : board.last_job_count !== null ? (
                <span className="text-muted-foreground">{board.last_job_count} jobs</span>
              ) : (
                <span className="text-muted-foreground opacity-60">not polled yet</span>
              )}
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={async () => {
                await api.patch(`/settings/boards/${board.id}`, { active: !board.active });
                await load();
              }}
            >
              {board.active ? 'Disable' : 'Enable'}
            </Button>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

/* --------------------------------------------------------------- templates -- */

function Templates() {
  const [templates, setTemplates] = useState<CvTemplate[]>([]);
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const fileInput = useRef<HTMLInputElement>(null);

  const load = () => api.get<CvTemplate[]>('/templates').then(setTemplates);
  useEffect(() => {
    load();
  }, []);

  async function importZip() {
    const file = fileInput.current?.files?.[0];
    if (!file || !name) return;

    setError('');
    const body = new FormData();
    body.append('name', name);
    body.append('file', file);

    const response = await fetch('/api/templates/import', { method: 'POST', body });
    if (!response.ok) {
      const detail = await response.json().catch(() => ({}));
      setError(typeof detail.detail === 'string' ? detail.detail : 'Import failed.');
      return;
    }

    setName('');
    if (fileInput.current) fileInput.current.value = '';
    await load();
  }

  return (
    <Panel title="CV templates">
      <ul className="divide-y divide-border">
        {templates.map((template) => (
          <li key={template.name} className="flex flex-wrap items-center gap-3 py-2.5 text-sm">
            <span className="w-40 shrink-0 font-medium">{template.name}</span>
            <span className="flex-1 text-xs text-muted-foreground">
              {template.label}
              {template.builtin ? ' — ships with the app, editable' : ' — imported, read-only'}
              {template.modified_on_disk && (
                <span className="ml-2 text-warning">changed on disk since import</span>
              )}
            </span>
            <button
              type="button"
              className="text-xs underline"
              onClick={() => {
                fetch(`/api/templates/${template.name}/preview`, { method: 'POST' })
                  .then(async (response) =>
                    response.ok
                      ? window.open(URL.createObjectURL(await response.blob()), '_blank')
                      : setError(
                          (await response.json().catch(() => ({}))).detail?.message ??
                            'Preview failed.',
                        ),
                  )
                  .catch(() => setError('Preview failed.'));
              }}
            >
              Preview
            </button>
            {template.removable && (
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={`Remove ${template.name}`}
                className="text-muted-foreground hover:text-destructive"
                onClick={async () => {
                  await fetch(`/api/templates/${template.name}`, { method: 'DELETE' });
                  await load();
                }}
              >
                <Trash2 />
              </Button>
            )}
          </li>
        ))}
      </ul>

      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border pt-4">
        <Input
          className="w-48"
          placeholder="my-barista-cv"
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
        <input ref={fileInput} type="file" accept=".zip" className="text-sm" />
        <Button onClick={importZip} disabled={!name}>
          Import ZIP
        </Button>
      </div>

      {error && (
        <div className="mt-3">
          <Callout tone="danger">{error}</Callout>
        </div>
      )}

      <p className="mt-3 text-xs text-muted-foreground">
        An imported template is immutable: remove and re-import to change one. A template is
        executable code — it cannot run shell commands, but it can read files this app can
        reach. Import templates you wrote or have read.
      </p>
    </Panel>
  );
}

/* ---------------------------------------------------------------- activity -- */

/** Scrape history. It lived on the Applications screen, where it had nothing to
 *  do with the applications above it: a run log is a fact about the machine, not
 *  about the hunt. */
function Activity() {
  const [runs, setRuns] = useState<ScrapeRun[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  const load = () => api.get<ScrapeRun[]>('/settings/runs').then(setRuns);
  useEffect(() => {
    load();
  }, []);

  async function scrapeNow() {
    setBusy(true);
    setMessage('Scraping…');
    try {
      const run = await api.post<ScrapeRun>('/settings/scrape');
      setMessage(
        `${run.boards} boards, ${run.jobs_found} jobs seen, ${run.jobs_new} new` +
          (run.error ? ` — last error: ${run.error}` : ''),
      );
      await load();
    } finally {
      setBusy(false);
    }
  }

  return (
    <Panel
      title="Scrape history"
      hint="Every poll of every board, newest first. The last 30."
      actions={
        <Button onClick={scrapeNow} disabled={busy}>
          {busy ? <Loader2 className="animate-spin" /> : <RefreshCw />}
          Scrape now
        </Button>
      }
    >
      {message && <p className="mb-3 text-sm text-muted-foreground">{message}</p>}

      {runs === null ? (
        <p className="text-sm text-muted-foreground">Loading…</p>
      ) : runs.length === 0 ? (
        <Empty>No scrape has run yet.</Empty>
      ) : (
        <ul className="divide-y divide-border text-sm">
          {runs.map((run) => (
            <li key={run.id} className="flex flex-wrap items-center gap-3 py-2.5">
              <time
                className="w-44 shrink-0 text-muted-foreground tabular-nums"
                dateTime={run.started_at}
              >
                {new Date(run.started_at).toLocaleString()}
              </time>
              <span className="flex-1 tabular-nums">
                {run.boards} boards · {run.jobs_found} seen ·{' '}
                <span className={run.jobs_new ? 'font-medium' : ''}>{run.jobs_new} new</span>
                {run.applied ? ` · ${run.applied} applied` : ''}
              </span>
              {run.error && (
                <span className="truncate text-xs text-destructive">{run.error}</span>
              )}
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

/* ------------------------------------------------------------------ shared -- */

/** Label above, controls below.
 *
 * A label column fixed wide enough for the longest hint wastes the width every
 * other row needs; one narrow enough for the labels wraps the hints to four
 * lines. Stacking sidesteps the choice and survives a narrow window.
 */
function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <div>
        <span className="block text-sm font-medium">{label}</span>
        {hint && <span className="block text-xs text-muted-foreground">{hint}</span>}
      </div>
      <div className="flex flex-wrap items-center gap-2">{children}</div>
    </div>
  );
}
