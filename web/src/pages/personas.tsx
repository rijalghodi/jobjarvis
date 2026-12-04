import { Check, Copy, Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';

import { Callout, Page } from '@/components/page';
import { Button, buttonVariants } from '@/components/ui/button';
import { api } from '@/lib/api';
import { initials } from '@/lib/persona-color';
import { usePersonas } from '@/lib/use-persona';
import type { Persona } from '@/types';

export function Personas() {
  const { personas, selected, select, refresh, loading } = usePersonas();
  const navigate = useNavigate();
  const [problem, setProblem] = useState('');

  if (loading) return <Page title="Personas">Loading…</Page>;

  async function remove(persona: Persona) {
    setProblem('');
    try {
      await api.delete(`/personas/${persona.id}`);
      await refresh();
    } catch (error) {
      setProblem(error instanceof Error ? error.message : 'Could not remove that persona.');
    }
  }

  return (
    <Page
      title="Switch persona"
      description="One job hunt each: its own preferences, CV, answer bank and applications."
      actions={
        <Link to="/onboarding" className={buttonVariants({ size: 'lg' })}>
          <Plus /> New persona
        </Link>
      }
    >
      {problem && <Callout tone="danger">{problem}</Callout>}

      <ul className="grid gap-3 sm:grid-cols-2">
        {personas.map((persona) => (
          <PersonaCard
            key={persona.id}
            persona={persona}
            active={persona.id === selected?.id}
            onSelect={() => {
              select(persona.id);
              navigate('/jobs');
            }}
            onRemove={() => remove(persona)}
          />
        ))}
      </ul>
    </Page>
  );
}

function PersonaCard({
  persona,
  active,
  onSelect,
  onRemove,
}: {
  persona: Persona;
  active: boolean;
  onSelect: () => void;
  onRemove: () => void;
}) {
  const profile = [
    persona.role_keywords.length ? persona.role_keywords.slice(0, 3).join(', ') : null,
    persona.seniority.length ? persona.seniority.join('/') : null,
    persona.remote_only ? 'remote only' : persona.locations.slice(0, 2).join(', ') || null,
    persona.salary_floor ? `${persona.currency} ${persona.salary_floor.toLocaleString()}+` : null,
  ].filter(Boolean);

  return (
    <li
      className={`relative rounded-xl bg-card p-4 transition ${
        active ? 'ring-2 ring-primary' : 'ring-1 ring-foreground/10 hover:ring-foreground/25'
      }`}
    >
      <button
        type="button"
        onClick={onSelect}
        className="flex w-full items-start gap-3 text-left"
      >
        <span
          className={`flex size-10 shrink-0 items-center justify-center rounded-full text-sm font-semibold ${
            active ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'
          }`}
        >
          {initials(persona.name)}
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2">
            <span className="truncate font-medium">{persona.name}</span>
            {active && <Check className="size-4 shrink-0 text-primary" />}
          </span>
          <span className="mt-0.5 block text-sm text-muted-foreground">
            {profile.length ? profile.join(' · ') : 'No preferences set yet'}
          </span>
          {persona.auto_apply && (
            <span className="mt-2 inline-block rounded-full bg-warning/15 px-2 py-0.5 text-xs font-medium text-warning">
              auto apply above {persona.auto_min_score}
            </span>
          )}
        </span>
      </button>

      <div className="mt-3 flex items-center gap-2 border-t border-border pt-3">
        <Link
          to={`/personas/${persona.id}`}
          className={buttonVariants({ variant: 'outline', size: 'sm' })}
        >
          <Pencil /> Edit
        </Link>
        <Link
          to={`/onboarding?clone=${persona.id}`}
          className={buttonVariants({ variant: 'ghost', size: 'sm' })}
        >
          <Copy /> Clone
        </Link>
        <span className="flex-1" />
        {!active && (
          <Button variant="secondary" size="sm" onClick={onSelect}>
            Use this
          </Button>
        )}
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={() => {
            if (window.confirm(`Remove ${persona.name}? Its CV history and answers go with it.`)) {
              onRemove();
            }
          }}
          aria-label={`Remove ${persona.name}`}
          className="text-muted-foreground hover:text-destructive"
        >
          <Trash2 />
        </Button>
      </div>
    </li>
  );
}
