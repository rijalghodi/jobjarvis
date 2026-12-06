import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { api, isValidId } from "@/api/client";
import type { ExtractedResume, ResumeDocument, ResumeOut } from "@/types";

export type ResumePayload = {
  document: ResumeDocument;
};

// Keys
export const resumeKeys = {
  all: ["resumes"] as const,
  detail: (personaId: number) => [...resumeKeys.all, personaId] as const,
};

// Fetch functions
const getPersonaResume = (personaId: number) => api.get<ResumeOut>(`/personas/${personaId}/resume`);
const updatePersonaResume = (personaId: number, data: ResumePayload) =>
  api.put<ResumeOut>(`/personas/${personaId}/resume`, data);
const extractResume = (file: File) => {
  const formData = new FormData();
  formData.append("file", file);
  return api.upload<ExtractedResume>("/personas/extract-resume", formData);
};

// Hooks
export const usePersonaResume = (personaId: number) =>
  useQuery({
    queryKey: resumeKeys.detail(personaId),
    queryFn: () => getPersonaResume(personaId),
    enabled: isValidId(personaId),
  });

export const useUpdatePersonaResume = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: ResumePayload }) =>
      updatePersonaResume(id, data),
    onSuccess: (_, { id }) => {
      qc.invalidateQueries({ queryKey: resumeKeys.detail(id) });
    },
  });
};

export const useExtractResume = () =>
  useMutation({
    mutationFn: extractResume,
  });
