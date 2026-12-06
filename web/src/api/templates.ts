import { useQuery } from "@tanstack/react-query";

import { api } from "@/api/client";
import type { ResumeTemplate } from "@/types";

// Keys
export const templateKeys = {
  all: ["templates"] as const,
  lists: () => [...templateKeys.all, "list"] as const,
  detail: (name: string) => [...templateKeys.all, "detail", name] as const,
};

// Fetch functions
const getTemplates = () => api.get<ResumeTemplate[]>("/templates");
const getTemplate = (name: string) =>
  api.get<ResumeTemplate>(`/templates/${name}`);

// Hooks
export const useTemplates = () =>
  useQuery({ queryKey: templateKeys.lists(), queryFn: getTemplates });

export const useTemplate = (name: string) =>
  useQuery({
    queryKey: templateKeys.detail(name),
    queryFn: () => getTemplate(name),
    enabled: Boolean(name),
  });
