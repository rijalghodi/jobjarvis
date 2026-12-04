import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

import { api } from '@/lib/api';
import type { Persona } from '@/types';

const STORAGE_KEY = 'jobjarvis.persona';

type PersonaState = {
  personas: Persona[];
  selected: Persona | null;
  selectedId: number | null;
  select: (id: number) => void;
  refresh: () => Promise<Persona[]>;
  loading: boolean;
};

const PersonaContext = createContext<PersonaState | null>(null);

/** One source of truth for the active persona.
 *
 * Everything in the app is scoped to a persona, so it lives in context rather
 * than in each page: the switcher in the header and the job list must never
 * disagree about which one is active.
 */
export function PersonaProvider({ children }: { children: ReactNode }) {
  const [personas, setPersonas] = useState<Persona[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(() => {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    return stored ? Number(stored) : null;
  });
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    const list = await api.get<Persona[]>('/personas');
    setPersonas(list);
    setSelectedId((current) => {
      // Keep the current choice unless it has been deleted.
      const stillThere = list.some((persona) => persona.id === current);
      return stillThere ? current : (list[0]?.id ?? null);
    });
    setLoading(false);
    return list;
  }, []);

  useEffect(() => {
    refresh().catch(() => setLoading(false));
  }, [refresh]);

  const select = useCallback((id: number) => {
    window.localStorage.setItem(STORAGE_KEY, String(id));
    setSelectedId(id);
  }, []);

  const value = useMemo<PersonaState>(
    () => ({
      personas,
      selected: personas.find((persona) => persona.id === selectedId) ?? null,
      selectedId,
      select,
      refresh,
      loading,
    }),
    [personas, selectedId, select, refresh, loading],
  );

  return <PersonaContext.Provider value={value}>{children}</PersonaContext.Provider>;
}

export function usePersonas(): PersonaState {
  const value = useContext(PersonaContext);
  if (!value) throw new Error('usePersonas must be used inside PersonaProvider');
  return value;
}
