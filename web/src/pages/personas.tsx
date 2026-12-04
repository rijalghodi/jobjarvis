import { useState } from 'react';

import { Empty, NotBuilt, Page } from '@/components/page';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { api } from '@/lib/api';
import { usePersonas } from '@/lib/use-persona';
import type { Persona } from '@/types';

export function Personas() {
  const { personas, setPersonas, loading } = usePersonas();
  const [name, setName] = useState('');
  const [saving, setSaving] = useState(false);

  async function create() {
    if (!name.trim()) return;
    setSaving(true);
    try {
      const persona = await api.post<Persona>('/personas', { name });
      setPersonas([...personas, persona]);
      setName('');
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <Page title="Personas">Loading…</Page>;

  return (
    <Page
      title="Personas"
      description="Each persona has its own preferences, CV and answer bank."
    >
      <div className="flex gap-2">
        <Input
          placeholder="Software engineer"
          value={name}
          onChange={(event) => setName(event.target.value)}
          onKeyDown={(event) => event.key === 'Enter' && create()}
        />
        <Button onClick={create} disabled={saving}>
          Add persona
        </Button>
      </div>

      {personas.length === 0 ? (
        <Empty>No personas yet.</Empty>
      ) : (
        <ul className="divide-y divide-neutral-200 overflow-hidden rounded-lg border border-neutral-200 bg-white">
          {personas.map((persona) => (
            <li key={persona.id} className="flex items-center gap-4 p-4">
              <span className="flex-1">
                <span className="block font-medium">{persona.name}</span>
                <span className="block text-sm text-neutral-500">
                  {persona.role_keywords.length
                    ? persona.role_keywords.join(', ')
                    : 'no keywords yet'}
                </span>
              </span>
              {persona.auto_apply && (
                <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs text-amber-800">
                  auto
                </span>
              )}
            </li>
          ))}
        </ul>
      )}

      <NotBuilt>
        The preference form, the CV form (writing <code>cv.yaml</code>) and the answer bank
        editor are designed but not built. The API endpoints behind them exist.
      </NotBuilt>
    </Page>
  );
}
