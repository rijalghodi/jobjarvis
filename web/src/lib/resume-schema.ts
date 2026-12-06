import { z } from "zod";

import type { ResumeDocument } from "@/types";

/** The resume document, as the form sees it.
 *
 * Deliberately permissive: a half-written resume is a normal state to save in, and
 * refusing to store one would lose work. Only the shape is enforced — the parts
 * tailoring depends on (entry ids) are filled in for you.
 */
export const resumeSchema = z.object({
  schema_version: z.number(),
  basics: z.object({
    name: z.string(),
    headline: z.string(),
    email: z.string(),
    phone: z.string(),
    location: z.string(),
    links: z.array(z.object({ label: z.string(), url: z.string() })),
  }),
  summary: z.string(),
  experience: z.array(
    z.object({
      id: z.string(),
      organisation: z.string(),
      role: z.string(),
      location: z.string(),
      start: z.string(),
      end: z.string().nullable(),
      bullets: z.array(z.string()),
      tags: z.array(z.string()),
    }),
  ),
  education: z.array(
    z.object({
      id: z.string(),
      institution: z.string(),
      qualification: z.string(),
      field: z.string(),
      location: z.string(),
      start: z.string(),
      end: z.string().nullable(),
      notes: z.string(),
    }),
  ),
  /** `skills`, not `items`: see DESIGN.md section 5. */
  skills: z.array(z.object({ group: z.string(), skills: z.array(z.string()) })),
  projects: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      url: z.string(),
      summary: z.string(),
      bullets: z.array(z.string()),
      tags: z.array(z.string()),
    }),
  ),
  certifications: z.array(
    z.object({
      name: z.string(),
      issuer: z.string(),
      date: z.string(),
      url: z.string(),
    }),
  ),
  languages: z.array(z.object({ name: z.string(), level: z.string() })),
  extra_sections: z.array(
    z.object({
      title: z.string(),
      entries: z.array(
        z.object({
          heading: z.string(),
          detail: z.string(),
          bullets: z.array(z.string()),
        }),
      ),
    }),
  ),
  order: z.array(z.string()),
});

export const resumeFormSchema = z.object({
  document: resumeSchema,
  note: z.string(),
});

export type ResumeForm = z.infer<typeof resumeFormSchema>;

export const EMPTY_RESUME: ResumeDocument = {
  schema_version: 1,
  basics: {
    name: "",
    headline: "",
    email: "",
    phone: "",
    location: "",
    links: [],
  },
  summary: "",
  experience: [],
  education: [],
  skills: [],
  projects: [],
  certifications: [],
  languages: [],
  extra_sections: [],
  order: [
    "summary",
    "experience",
    "skills",
    "education",
    "projects",
    "certifications",
    "languages",
  ],
};
