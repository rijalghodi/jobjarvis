import { useEffect, useState } from 'react';

import { Page } from '@/components/page';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { api } from '@/lib/api';
import type { ScrapeRun, Settings as SettingsShape } from '@/types';

export function Settings() {
  const [settings, setSettings] = useState<SettingsShape | null>(null);
  const [apiKey, setApiKey] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    api.get<SettingsShape>('/settings').then(setSettings);
  }, []);

  async function save(changes: Partial<SettingsShape> & { anthropic_api_key?: string }) {
    setBusy(true);
    try {
      setSettings(await api.put<SettingsShape>('/settings', changes));
      setApiKey('');
      setMessage('Saved.');
    } finally {
      setBusy(false);
    }
  }

  async function scrapeNow() {
    setBusy(true);
    setMessage('Scraping…');
    try {
      const run = await api.post<ScrapeRun>('/settings/scrape');
      setMessage(
        `${run.boards} boards, ${run.jobs_found} jobs seen, ${run.jobs_new} new` +
          (run.error ? ` — last error: ${run.error}` : ''),
      );
    } finally {
      setBusy(false);
    }
  }

  if (!settings) return <Page title="Settings">Loading…</Page>;

  return (
    <Page title="Settings">
      <div className="space-y-6 rounded-lg border border-neutral-200 bg-white p-6">
        <Field label="Daily scrape">
          <Input
            type="number"
            min={0}
            max={23}
            className="w-20"
            value={settings.scrape_hour}
            onChange={(event) => save({ scrape_hour: Number(event.target.value) })}
          />
          <span className="text-sm text-neutral-500">
            :{String(settings.scrape_minute).padStart(2, '0')} — {settings.boards} boards
            configured
          </span>
        </Field>

        <Field label="Keep jobs for">
          <Input
            type="number"
            min={1}
            className="w-24"
            value={settings.retention_days}
            onChange={(event) => save({ retention_days: Number(event.target.value) })}
          />
          <span className="text-sm text-neutral-500">
            days, then marked expired — never deleted
          </span>
        </Field>

        <Field label="Anthropic API key">
          {settings.api_key_from_env ? (
            <span className="text-sm text-neutral-500">
              Supplied by the <code>ANTHROPIC_API_KEY</code> environment variable.
            </span>
          ) : (
            <>
              <Input
                type="password"
                placeholder={settings.has_api_key ? '••••••••  (saved)' : 'sk-ant-…'}
                value={apiKey}
                onChange={(event) => setApiKey(event.target.value)}
              />
              <Button onClick={() => save({ anthropic_api_key: apiKey })} disabled={busy || !apiKey}>
                Save
              </Button>
            </>
          )}
        </Field>
        <p className="text-xs text-neutral-400">
          Stored unencrypted in <code>data/app.db</code>. The <code>data/</code> folder is
          gitignored.
        </p>
      </div>

      <div className="flex items-center gap-3">
        <Button variant="outline" onClick={scrapeNow} disabled={busy}>
          Scrape now
        </Button>
        {message && <span className="text-sm text-neutral-500">{message}</span>}
      </div>
    </Page>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3">
      <span className="w-40 shrink-0 text-sm font-medium">{label}</span>
      {children}
    </div>
  );
}
