import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { api, isValidId } from "@/api/client";
import type { Answer } from "@/types";

export type AnswerPayload = {
  question: string;
  answer: string;
};

// Keys
export const answerKeys = {
  all: ["answers"] as const,
  list: (personaId: number) => [...answerKeys.all, personaId] as const,
};

// Fetch functions
const getPersonaAnswers = (personaId: number) =>
  api.get<Answer[]>(`/personas/${personaId}/answers`);
const createPersonaAnswer = (personaId: number, data: AnswerPayload) =>
  api.post<Answer>(`/personas/${personaId}/answers`, data);

// Hooks
export const usePersonaAnswers = (personaId: number) =>
  useQuery({
    queryKey: answerKeys.list(personaId),
    queryFn: () => getPersonaAnswers(personaId),
    enabled: isValidId(personaId),
  });

export const useCreatePersonaAnswer = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: AnswerPayload }) =>
      createPersonaAnswer(id, data),
    onSuccess: (_, { id }) => {
      qc.invalidateQueries({ queryKey: answerKeys.list(id) });
    },
  });
};
