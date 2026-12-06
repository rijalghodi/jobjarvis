import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { api, isValidId } from "@/api/client";
import type { Persona } from "@/types";

export type PersonaCreateInput = Pick<Persona, "name"> &
  Partial<Omit<Persona, "id" | "slug" | "name">>;
export type PersonaUpdateInput = Omit<Persona, "id" | "slug">;

// Keys
export const personaKeys = {
  all: ["personas"] as const,
  lists: () => [...personaKeys.all, "list"] as const,
  details: () => [...personaKeys.all, "detail"] as const,
  detail: (id: number) => [...personaKeys.details(), id] as const,
};

// Fetch functions
const getPersonas = () => api.get<Persona[]>("/personas");
const getPersona = (id: number) => api.get<Persona>(`/personas/${id}`);
const createPersona = (data: PersonaCreateInput) =>
  api.post<Persona>("/personas", data);
const updatePersona = (id: number, data: PersonaUpdateInput) =>
  api.put<Persona>(`/personas/${id}`, data);
const deletePersona = (id: number) => api.delete(`/personas/${id}`);

// Hooks
export const usePersonas = () =>
  useQuery({ queryKey: personaKeys.lists(), queryFn: getPersonas });

export const usePersona = (id: number) =>
  useQuery({
    queryKey: personaKeys.detail(id),
    queryFn: () => getPersona(id),
    enabled: isValidId(id),
  });

export const useCreatePersona = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: createPersona,
    onSuccess: (created) => {
      qc.setQueryData(personaKeys.detail(created.id), created);
      qc.invalidateQueries({ queryKey: personaKeys.lists() });
    },
  });
};

export const useUpdatePersona = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: PersonaUpdateInput }) =>
      updatePersona(id, data),
    onSuccess: (saved) => {
      qc.setQueryData(personaKeys.detail(saved.id), saved);
      qc.invalidateQueries({ queryKey: personaKeys.lists() });
    },
  });
};

export const useDeletePersona = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: deletePersona,
    onSuccess: (_, id) => {
      qc.removeQueries({ queryKey: personaKeys.detail(id) });
      qc.invalidateQueries({ queryKey: personaKeys.lists() });
    },
  });
};
