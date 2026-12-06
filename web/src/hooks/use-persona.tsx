import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import { api } from "@/lib/api";
import type { Persona } from "@/types";

type PersonaState = {
  personas: Persona[];
  refresh: () => Promise<Persona[]>;
  loading: boolean;
};

const PersonaContext = createContext<PersonaState | null>(null);

/** Shared list of personas for filters, onboarding, and management screens. */
export function PersonaProvider({ children }: { children: ReactNode }) {
  const [personas, setPersonas] = useState<Persona[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    const list = await api.get<Persona[]>("/personas");
    setPersonas(list);
    setLoading(false);
    return list;
  }, []);

  useEffect(() => {
    refresh().catch(() => setLoading(false));
  }, [refresh]);

  const value = useMemo<PersonaState>(
    () => ({
      personas,
      refresh,
      loading,
    }),
    [personas, refresh, loading],
  );

  return <PersonaContext.Provider value={value}>{children}</PersonaContext.Provider>;
}

export function usePersonas(): PersonaState {
  const value = useContext(PersonaContext);
  if (!value) throw new Error("usePersonas must be used inside PersonaProvider");
  return value;
}
