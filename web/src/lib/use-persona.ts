import { useEffect, useState } from 'react';

import { api } from '@/lib/api';
import type { Persona } from '@/types';

const STORAGE_KEY = 'jobjarvis.persona';

/** The selected persona. Everything in the app is scoped to one. */
export function usePersonas() {
  const [personas, setPersonas] = useState<Persona[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(() => {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    return stored ? Number(stored) : null;
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get<Persona[]>('/personas')
      .then((list) => {
        setPersonas(list);
        setSelectedId((current) => current ?? list[0]?.id ?? null);
      })
      .finally(() => setLoading(false));
  }, []);

  function select(id: number) {
    window.localStorage.setItem(STORAGE_KEY, String(id));
    setSelectedId(id);
  }

  const selected = personas.find((persona) => persona.id === selectedId) ?? null;

  return { personas, setPersonas, selected, selectedId, select, loading };
}
