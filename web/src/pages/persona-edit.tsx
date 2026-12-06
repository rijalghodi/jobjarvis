import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, Loader2, Plus, Save, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { Controller, useFieldArray, useForm } from "react-hook-form";
import { Link, useParams } from "react-router-dom";
import { toast } from "sonner";
import { z } from "zod";

import { ChoiceOne } from "@/components/choice-group";
import { ResumePdfUpload } from "@/components/resume-pdf-upload";
import { MoneyField } from "@/components/money-field";
import { TagInput } from "@/components/tag-input";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { usePersonas } from "@/hooks/use-persona";
import { PageLayout } from "@/layouts/page-layout";
import { api } from "@/lib/api";
import { EMPTY_RESUME, resumeFormSchema, type ResumeForm } from "@/lib/resume-schema";
import { NOTICE_PERIODS, personaSchema, screeningSchema, type ScreeningForm } from "@/lib/persona-schema";
import type {
  Answer,
  ExtractedResume,
  Persona,
  ResumeOut,
  ResumeTemplate,
  ResumeVersionSummary,
} from "@/types";

const preferencesSchema = personaSchema.extend({ resume_template_name: z.string() });
type PreferencesForm = z.infer<typeof preferencesSchema>;

const autoSchema = z.object({
  auto_apply: z.boolean(),
  auto_min_score: z.number().int().min(0).max(100),
  auto_daily_cap: z.number().int().min(1, "At least one, or auto mode does nothing."),
  auto_allow_cover_letter: z.boolean(),
});
type AutoForm = z.infer<typeof autoSchema>;

type ImportedResumeState = {
  data: ExtractedResume;
  filename: string;
  key: number;
};

export function PersonaEdit({
  personaId: given,
  backTo,
}: { personaId?: number; backTo?: string } = {}) {
  const params = useParams();
  const personaId = given ?? Number(params.personaId);
  const [persona, setPersona] = useState<Persona | null>(null);
  const [imported, setImported] = useState<ImportedResumeState | null>(null);

  useEffect(() => {
    api.get<Persona>(`/personas/${personaId}`).then(setPersona);
  }, [personaId]);

  function handleImported(data: ExtractedResume, filename: string) {
    setImported({ data, filename, key: Date.now() });
    toast.success("Resume extracted — review and edit the fields, then save.");
  }

  if (!persona) return <Skeleton className="h-64 w-full rounded-xl" />;

  return (
    <div className="space-y-4">
      {backTo && (
        <Link
          to={backTo}
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition hover:text-foreground"
        >
          <ArrowLeft className="size-4" /> All personas
        </Link>
      )}

      <PageLayout
        title={persona.name}
        description="Each tab saves on its own."
        actions={<ResumePdfUpload compact label="Import resume (PDF)" onExtracted={handleImported} />}
      >
        <Tabs defaultValue="preferences">
          <TabsList variant="line">
            <TabsTrigger value="preferences">Preferences</TabsTrigger>
            <TabsTrigger value="resume">Resume</TabsTrigger>
            <TabsTrigger value="screening">Screening</TabsTrigger>
            <TabsTrigger value="answers">Answers</TabsTrigger>
            <TabsTrigger value="auto">Auto mode</TabsTrigger>
          </TabsList>

          <TabsContent value="preferences" className="mt-6">
            <Preferences persona={persona} onSaved={setPersona} imported={imported} />
          </TabsContent>
          <TabsContent value="resume" className="mt-6">
            <ResumeTab personaId={personaId} imported={imported} onImported={handleImported} />
          </TabsContent>
          <TabsContent value="screening" className="mt-6">
            <Screening persona={persona} onSaved={setPersona} imported={imported} />
          </TabsContent>
          <TabsContent value="answers" className="mt-6">
            <Answers personaId={personaId} />
          </TabsContent>
          <TabsContent value="auto" className="mt-6">
            <AutoMode persona={persona} onSaved={setPersona} />
          </TabsContent>
        </Tabs>
      </PageLayout>
    </div>
  );
}

function Section({
  title,
  hint,
  children,
}: {
  title: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        {hint && <CardDescription>{hint}</CardDescription>}
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

/** Label above its control. Used where several short fields sit side by side. */
function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      {children}
    </div>
  );
}

function SaveBar({
  dirty,
  saving,
  label = "Save changes",
}: {
  dirty: boolean;
  saving: boolean;
  label?: string;
}) {
  return (
    <div className="sticky bottom-4 flex items-center gap-3 rounded-xl bg-card/90 p-3 ring-1 ring-foreground/10 backdrop-blur">
      <Button type="submit" disabled={!dirty || saving}>
        {saving ? <Loader2 className="animate-spin" /> : <Save />} {label}
      </Button>
      <span className="text-sm text-muted-foreground">
        {dirty ? "Unsaved changes." : "Everything is saved."}
      </span>
    </div>
  );
}

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return <p className="mt-1 text-sm text-destructive">{message}</p>;
}

/* ----------------------------------------------------------- preferences -- */

function Preferences({
  persona,
  onSaved,
  imported,
}: {
  persona: Persona;
  onSaved: (next: Persona) => void;
  imported: ImportedResumeState | null;
}) {
  const { refresh } = usePersonas();
  const [templates, setTemplates] = useState<ResumeTemplate[]>([]);

  const form = useForm<PreferencesForm>({
    resolver: zodResolver(preferencesSchema),
    defaultValues: {
      name: persona.name,
      role_keywords: persona.role_keywords,
      seniority: persona.seniority,
      job_types: persona.job_types,
      locations: persona.locations,
      remote_only: persona.remote_only,
      salary_floor_yearly: persona.salary_floor_yearly,
      salary_floor_hourly: persona.salary_floor_hourly,
      include_keywords: persona.include_keywords,
      exclude_keywords: persona.exclude_keywords,
      exclude_companies: persona.exclude_companies,
      currency: persona.currency,
      resume_template_name: persona.resume_template_name,
    },
  });

  useEffect(() => {
    api.get<ResumeTemplate[]>("/templates").then(setTemplates);
  }, []);

  useEffect(() => {
    if (!imported) return;
    const hints = imported.data.persona;
    if (hints.role_keywords.length > 0) {
      form.setValue("role_keywords", hints.role_keywords, { shouldDirty: true });
    }
    if (hints.seniority.length > 0) {
      form.setValue("seniority", hints.seniority, { shouldDirty: true });
    }
    if (hints.locations.length > 0) {
      form.setValue("locations", hints.locations, { shouldDirty: true });
    }
    if (hints.include_keywords.length > 0) {
      form.setValue("include_keywords", hints.include_keywords, { shouldDirty: true });
    }
  }, [imported, form]);

  const submit = form.handleSubmit(async (values) => {
    const saved = await api.put<Persona>(`/personas/${persona.id}`, { ...persona, ...values });
    onSaved(saved);
    form.reset(values);
    await refresh();
    toast.success("Preferences saved.");
  });

  const { control, formState } = form;

  return (
    <form onSubmit={submit} className="space-y-4">
      <Section title="Name">
        <Controller
          control={control}
          name="name"
          render={({ field }) => <Input placeholder="e.g. Backend Engineer" {...field} />}
        />
        <FieldError message={formState.errors.name?.message} />
      </Section>

      <Section title="Role keywords" hint="The largest part of the match score.">
        <Controller
          control={control}
          name="role_keywords"
          render={({ field }) => (
            <TagInput
              value={field.value}
              onChange={field.onChange}
              placeholder="e.g. backend engineer"
            />
          )}
        />
        <FieldError message={formState.errors.role_keywords?.message} />
      </Section>

      <Section title="Seniority" hint="Empty means seniority is not scored at all.">
        <Controller
          control={control}
          name="seniority"
          render={({ field }) => (
            <TagInput
              value={field.value}
              onChange={field.onChange}
              placeholder="e.g. Senior"
              suggestions={["Junior", "Mid", "Senior", "Staff", "Lead", "Principal"]}
            />
          )}
        />
      </Section>

      <Section title="Job types">
        <Controller
          control={control}
          name="job_types"
          render={({ field }) => (
            <TagInput
              value={field.value}
              onChange={field.onChange}
              placeholder="e.g. Full-time"
              suggestions={["Full-time", "Contract", "Freelance", "Part-time", "Internship"]}
            />
          )}
        />
      </Section>

      <Section title="Locations">
        <Controller
          control={control}
          name="locations"
          render={({ field }) => (
            <TagInput
              value={field.value}
              onChange={field.onChange}
              placeholder="e.g. Jakarta"
              suggestions={["Remote", "Singapore", "Jakarta", "London"]}
            />
          )}
        />
        <Controller
          control={control}
          name="remote_only"
          render={({ field }) => (
            <Label className="mt-3 font-normal">
              <Checkbox
                checked={field.value}
                onCheckedChange={(next) => field.onChange(next === true)}
              />
              Only remote
            </Label>
          )}
        />
      </Section>

      <Section
        title="Salary floor"
        hint="Two floors, because a rate and a salary are not the same number. Which one a job is measured against follows the pay period it publishes, or failing that its job type. Jobs that state no pay are not scored on it."
      >
        <div className="space-y-2">
          <Controller
            control={control}
            name="currency"
            render={({ field }) => <Input className="w-24" placeholder="USD" {...field} />}
          />
          <MoneyField
            control={control}
            name="salary_floor_yearly"
            placeholder="e.g. 80000"
            unit="per year — full-time, contract, internship"
          />
          <MoneyField
            control={control}
            name="salary_floor_hourly"
            placeholder="e.g. 40"
            unit="per hour — part-time, freelance, temporary"
          />
        </div>
        <FieldError message={formState.errors.currency?.message} />
      </Section>

      <Section
        title="Description must mention"
        hint="Phrases worth points when the title or description contains any of them. A miss only costs points — a job can be right for you without using your words for it."
      >
        <Controller
          control={control}
          name="include_keywords"
          render={({ field }) => (
            <TagInput
              value={field.value}
              onChange={field.onChange}
              placeholder="e.g. kubernetes, distributed systems"
            />
          )}
        />
      </Section>

      <Section
        title="Never show"
        hint="Vetoes, not preferences: a match here hides the job at any score. Prefer phrases to single words — “sales” appears in half of all descriptions."
      >
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label>Phrases in the description</Label>
            <Controller
              control={control}
              name="exclude_keywords"
              render={({ field }) => (
                <TagInput
                  value={field.value}
                  onChange={field.onChange}
                  placeholder="e.g. gambling, in charge of sales"
                />
              )}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Companies</Label>
            <Controller
              control={control}
              name="exclude_companies"
              render={({ field }) => (
                <TagInput
                  value={field.value}
                  onChange={field.onChange}
                  placeholder="e.g. a company you have left"
                />
              )}
            />
          </div>
        </div>
      </Section>

      <Section title="Resume template" hint="Which layout this persona's applications render with.">
        <Controller
          control={control}
          name="resume_template_name"
          render={({ field }) => (
            <Select value={field.value} onValueChange={field.onChange}>
              <SelectTrigger className="w-72">
                <SelectValue placeholder="Pick a template" />
              </SelectTrigger>
              <SelectContent>
                {templates.map((template) => (
                  <SelectItem key={template.name} value={template.name}>
                    {template.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        />
      </Section>

      <SaveBar dirty={formState.isDirty} saving={formState.isSubmitting} />
    </form>
  );
}

/* ---------------------------------------------------------------- Resume -- */

function ResumeTab({
  personaId,
  imported,
  onImported,
}: {
  personaId: number;
  imported: ImportedResumeState | null;
  onImported: (data: ExtractedResume, filename: string) => void;
}) {
  const [versions, setVersions] = useState<ResumeVersionSummary[]>([]);
  const [ready, setReady] = useState(false);

  const form = useForm<ResumeForm>({
    resolver: zodResolver(resumeFormSchema),
    defaultValues: { document: EMPTY_RESUME, note: "" },
  });

  const experience = useFieldArray({ control: form.control, name: "document.experience" });
  const skills = useFieldArray({ control: form.control, name: "document.skills" });

  useEffect(() => {
    api.get<ResumeOut>(`/personas/${personaId}/resume`).then((out) => {
      if (!imported) {
        form.reset({ document: out.document ?? EMPTY_RESUME, note: "" });
      }
      setReady(true);
    });
    api.get<ResumeVersionSummary[]>(`/personas/${personaId}/resume/versions`).then(setVersions);
  }, [personaId, form]);

  useEffect(() => {
    if (!imported) return;
    form.reset({
      document: imported.data.document,
      note: `Imported from ${imported.filename}`,
    });
    setReady(true);
  }, [imported, form]);

  const submit = form.handleSubmit(async (values) => {
    await api.put<ResumeOut>(`/personas/${personaId}/resume`, values);
    setVersions(await api.get<ResumeVersionSummary[]>(`/personas/${personaId}/resume/versions`));
    form.reset({ document: values.document, note: "" });
    toast.success("Saved as a new version.");
  });

  if (!ready) return <Skeleton className="h-64 w-full rounded-xl" />;

  const { control, formState } = form;

  return (
    <form onSubmit={submit} className="space-y-4">
      <ResumePdfUpload
        onExtracted={onImported}
        label="Import from existing resume (PDF)"
        hint="Upload a PDF resume to extract its fields into this master resume. Review and edit anything before clicking Save version."
      />

      <Section title="About you">
        <div className="grid gap-3 sm:grid-cols-2">
          {(
            [
              ["name", "Full name, e.g. Rijal Ghodi"],
              ["headline", "e.g. Backend Engineer"],
              ["email", "e.g. you@example.com"],
              ["phone", "e.g. +62 812 0000 0000"],
              ["location", "e.g. Jakarta, Indonesia"],
            ] as const
          ).map(([field, placeholder]) => (
            <div key={field}>
              <Label className="mb-1 capitalize">{field}</Label>
              <Controller
                control={control}
                name={`document.basics.${field}`}
                render={({ field: input }) => <Input placeholder={placeholder} {...input} />}
              />
            </div>
          ))}
        </div>
      </Section>

      <Section title="Summary" hint="Rewritten for each job; this is the starting point.">
        <Controller
          control={control}
          name="document.summary"
          render={({ field }) => (
            <Textarea
              className="min-h-24"
              placeholder="Two or three lines on what you do and what you are after."
              {...field}
            />
          )}
        />
      </Section>

      <Section
        title="Experience"
        hint="Tailoring selects from these and rewords the bullets. It never invents a role."
      >
        <div className="space-y-3">
          {experience.fields.map((item, index) => (
            <div key={item.id} className="rounded-lg border border-border p-3">
              <div className="grid gap-2 sm:grid-cols-2">
                <Controller
                  control={control}
                  name={`document.experience.${index}.role`}
                  render={({ field }) => <Input placeholder="Role, e.g. Software Engineer" {...field} />}
                />
                <Controller
                  control={control}
                  name={`document.experience.${index}.organisation`}
                  render={({ field }) => <Input placeholder="Organisation, e.g. Stripe" {...field} />}
                />
                <Controller
                  control={control}
                  name={`document.experience.${index}.start`}
                  render={({ field }) => <Input placeholder="Start, e.g. 2023-01" {...field} />}
                />
                <Controller
                  control={control}
                  name={`document.experience.${index}.end`}
                  render={({ field }) => (
                    <Input
                      placeholder="End, e.g. 2025-06 — blank for present"
                      value={field.value ?? ""}
                      onChange={(event) => field.onChange(event.target.value || null)}
                    />
                  )}
                />
              </div>

              <Controller
                control={control}
                name={`document.experience.${index}.bullets`}
                render={({ field }) => (
                  <Textarea
                    className="mt-2 min-h-20"
                    placeholder="One achievement per line, e.g. Cut checkout latency by 40%"
                    value={field.value.join("\n")}
                    onChange={(event) => field.onChange(event.target.value.split("\n"))}
                  />
                )}
              />

              <div className="mt-2 flex items-start gap-2">
                <div className="flex-1">
                  <Controller
                    control={control}
                    name={`document.experience.${index}.tags`}
                    render={({ field }) => (
                      <TagInput
                        value={field.value}
                        onChange={field.onChange}
                        placeholder="e.g. Go, payments"
                      />
                    )}
                  />
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Remove this role"
                  className="text-muted-foreground hover:text-destructive"
                  onClick={() => experience.remove(index)}
                >
                  <Trash2 />
                </Button>
              </div>
            </div>
          ))}

          <Button
            type="button"
            variant="outline"
            onClick={() =>
              experience.append({
                id: `entry-${experience.fields.length + 1}`,
                organisation: "",
                role: "",
                location: "",
                start: "",
                end: null,
                bullets: [],
                tags: [],
              })
            }
          >
            <Plus /> Add a role
          </Button>
        </div>
      </Section>

      <Section title="Skills">
        <div className="space-y-2">
          {skills.fields.map((item, index) => (
            <div key={item.id} className="flex gap-2">
              <Controller
                control={control}
                name={`document.skills.${index}.group`}
                render={({ field }) => (
                  <Input className="w-44" placeholder="Group, e.g. Languages" {...field} />
                )}
              />
              <Controller
                control={control}
                name={`document.skills.${index}.skills`}
                render={({ field }) => (
                  <Input
                    placeholder="Comma separated, e.g. Go, TypeScript, Python"
                    value={field.value.join(", ")}
                    onChange={(event) =>
                      field.onChange(event.target.value.split(",").map((part) => part.trim()))
                    }
                  />
                )}
              />
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label="Remove this group"
                className="text-muted-foreground hover:text-destructive"
                onClick={() => skills.remove(index)}
              >
                <Trash2 />
              </Button>
            </div>
          ))}
          <Button
            type="button"
            variant="outline"
            onClick={() => skills.append({ group: "", skills: [] })}
          >
            <Plus /> Add a group
          </Button>
        </div>
      </Section>

      <div className="sticky bottom-4 flex flex-wrap items-center gap-3 rounded-xl bg-card/90 p-3 ring-1 ring-foreground/10 backdrop-blur">
        <Controller
          control={control}
          name="note"
          render={({ field }) => (
            <Input
              className="w-72"
              placeholder="What changed? e.g. Added the Stripe role"
              {...field}
            />
          )}
        />
        <Button type="submit" disabled={formState.isSubmitting}>
          {formState.isSubmitting ? <Loader2 className="animate-spin" /> : <Save />} Save version
        </Button>
        <span className="text-sm text-muted-foreground">
          {formState.isDirty ? "Unsaved changes." : "Everything is saved."}
        </span>
      </div>

      {versions.length > 0 && (
        <Section
          title="History"
          hint="Saving never overwrites. Every application records which version it used."
        >
          <ul className="space-y-1 text-sm">
            {versions.map((version) => (
              <li key={version.id} className="flex gap-3 text-muted-foreground">
                <span className="tabular-nums">#{version.id}</span>
                <span>{new Date(version.created_at).toLocaleString()}</span>
                <span>{version.note}</span>
              </li>
            ))}
          </ul>
        </Section>
      )}
    </form>
  );
}

/* --------------------------------------------------------------- answers -- */

const answerSchema = z.object({
  question: z.string().trim().min(1, "What does the posting ask?"),
  answer: z.string(),
});
type AnswerForm = z.infer<typeof answerSchema>;

function Answers({ personaId }: { personaId: number }) {
  const [answers, setAnswers] = useState<Answer[]>([]);

  const form = useForm<AnswerForm>({
    resolver: zodResolver(answerSchema),
    defaultValues: { question: "", answer: "" },
  });

  const load = () => api.get<Answer[]>(`/personas/${personaId}/answers`).then(setAnswers);
  useEffect(() => {
    load();
  }, [personaId]);

  const submit = form.handleSubmit(async (values) => {
    await api.post(`/personas/${personaId}/answers`, values);
    form.reset({ question: "", answer: "" });
    await load();
    toast.success("Answer saved.");
  });

  return (
    <div className="space-y-4">
      <form onSubmit={submit}>
        <Section
          title="Answer bank"
          hint="Postings ask the same things over and over. Answer once; it is reused forever."
        >
          <div className="space-y-2">
            <Controller
              control={form.control}
              name="question"
              render={({ field }) => (
                <Input placeholder="e.g. Do you require visa sponsorship?" {...field} />
              )}
            />
            <FieldError message={form.formState.errors.question?.message} />
            <Controller
              control={form.control}
              name="answer"
              render={({ field }) => (
                <Textarea
                  className="min-h-20"
                  placeholder="e.g. No — I hold permanent residency."
                  {...field}
                />
              )}
            />
            <Button type="submit" disabled={form.formState.isSubmitting}>
              <Plus /> Save answer
            </Button>
          </div>
        </Section>
      </form>

      {answers.length > 0 && (
        <Section title={`${answers.length} saved`}>
          <ul className="divide-y divide-border">
            {answers.map((item) => (
              <li key={item.id} className="py-2 text-sm">
                <p className="font-medium">{item.question}</p>
                <p className="text-muted-foreground">{item.answer}</p>
              </li>
            ))}
          </ul>
        </Section>
      )}
    </div>
  );
}

/* ------------------------------------------------------------- auto mode -- */

/* --------------------------------------------------------------- screening -- */

/** The answers every application form asks for.
 *
 * Typed fields rather than entries in the answer bank next door: a form wants a
 * value it can put in a box, and "when can you start" has five real answers, not
 * a paragraph. Two of them also filter the job list — see the hints.
 */
function Screening({
  persona,
  onSaved,
  imported,
}: {
  persona: Persona;
  onSaved: (next: Persona) => void;
  imported: ImportedResumeState | null;
}) {
  const form = useForm<ScreeningForm>({
    resolver: zodResolver(screeningSchema),
    defaultValues: {
      work_countries: persona.work_countries,
      needs_sponsorship: persona.needs_sponsorship,
      notice_period: persona.notice_period,
      open_to_relocation: persona.open_to_relocation,
      willing_to_travel: persona.willing_to_travel,
      languages: persona.languages,
      phone: persona.phone,
      linkedin_url: persona.linkedin_url,
      current_country: persona.current_country,
      current_city: persona.current_city,
      current_title: persona.current_title,
      current_salary_yearly: persona.current_salary_yearly,
      current_salary_hourly: persona.current_salary_hourly,
    },
  });

  useEffect(() => {
    if (!imported) return;
    const hints = imported.data.persona;
    if (hints.phone) form.setValue("phone", hints.phone, { shouldDirty: true });
    if (hints.linkedin_url) form.setValue("linkedin_url", hints.linkedin_url, { shouldDirty: true });
    if (hints.current_title) {
      form.setValue("current_title", hints.current_title, { shouldDirty: true });
    }
    if (hints.languages.length > 0) {
      form.setValue("languages", hints.languages, { shouldDirty: true });
    }
  }, [imported, form]);

  const submit = form.handleSubmit(async (values) => {
    const saved = await api.put<Persona>(`/personas/${persona.id}`, { ...persona, ...values });
    onSaved(saved);
    form.reset(values);
    toast.success("Screening answers saved.");
  });

  const { control, formState } = form;

  return (
    <form onSubmit={submit} className="space-y-4">
      <Section
        title="Right to work"
        hint="The only screening answer that filters the list: an on-site job whose location names a country you are not authorised in is hidden. Remote jobs and jobs with a vague location always pass."
      >
        <div className="space-y-3">
          <Controller
            control={control}
            name="work_countries"
            render={({ field }) => (
              <TagInput
                value={field.value}
                onChange={field.onChange}
                placeholder="e.g. Indonesia, Singapore"
              />
            )}
          />
          <Controller
            control={control}
            name="needs_sponsorship"
            render={({ field }) => (
              <Label className="flex items-center gap-2">
                <Checkbox
                  checked={field.value}
                  onCheckedChange={(next) => field.onChange(next === true)}
                />
                I will need visa sponsorship
              </Label>
            )}
          />
        </div>
      </Section>

      <Section title="Availability" hint="How soon you could start, and how far you would move.">
        <div className="space-y-3">
          <Controller
            control={control}
            name="notice_period"
            render={({ field }) => (
              <Select value={field.value} onValueChange={field.onChange}>
                <SelectTrigger className="w-60">
                  <SelectValue placeholder="Pick a notice period" />
                </SelectTrigger>
                <SelectContent>
                  {NOTICE_PERIODS.map((period) => (
                    <SelectItem key={period.value} value={period.value}>
                      {period.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
          <Controller
            control={control}
            name="open_to_relocation"
            render={({ field }) => (
              <Label className="flex items-center gap-2">
                <Checkbox
                  checked={field.value}
                  onCheckedChange={(next) => field.onChange(next === true)}
                />
                Open to relocation
              </Label>
            )}
          />
          <Controller
            control={control}
            name="willing_to_travel"
            render={({ field }) => (
              <Label className="flex items-center gap-2">
                <Checkbox
                  checked={field.value}
                  onCheckedChange={(next) => field.onChange(next === true)}
                />
                Comfortable travelling
              </Label>
            )}
          />
        </div>
      </Section>

      <Section title="Contact" hint="Copied straight into application forms.">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Phone">
            <Controller
              control={control}
              name="phone"
              render={({ field }) => <Input placeholder="e.g. +62 812 3456 7890" {...field} />}
            />
          </Field>
          <Field label="LinkedIn">
            <Controller
              control={control}
              name="linkedin_url"
              render={({ field }) => (
                <Input placeholder="e.g. linkedin.com/in/yourname" {...field} />
              )}
            />
          </Field>
          <Field label="Country you live in">
            <Controller
              control={control}
              name="current_country"
              render={({ field }) => <Input placeholder="e.g. Indonesia" {...field} />}
            />
          </Field>
          <Field label="City">
            <Controller
              control={control}
              name="current_city"
              render={({ field }) => <Input placeholder="e.g. Jakarta" {...field} />}
            />
          </Field>
          <Field label="Current or most recent job title">
            <Controller
              control={control}
              name="current_title"
              render={({ field }) => <Input placeholder="e.g. Backend Engineer" {...field} />}
            />
          </Field>
        </div>
      </Section>

      <Section
        title="Current pay"
        hint={`What you earn now, in ${persona.currency}. Asked by many forms; what you are looking for is the salary floor on the Preferences tab.`}
      >
        <div className="space-y-2">
          <MoneyField
            control={control}
            name="current_salary_yearly"
            placeholder="e.g. 70000"
            unit="per year"
          />
          <MoneyField
            control={control}
            name="current_salary_hourly"
            placeholder="e.g. 35"
            unit="per hour"
          />
        </div>
      </Section>

      <Section title="Languages" hint="The ones you speak fluently.">
        <Controller
          control={control}
          name="languages"
          render={({ field }) => (
            <TagInput
              value={field.value}
              onChange={field.onChange}
              placeholder="e.g. Indonesian, English"
            />
          )}
        />
      </Section>

      <SaveBar dirty={formState.isDirty} saving={formState.isSubmitting} />
    </form>
  );
}


function AutoMode({ persona, onSaved }: { persona: Persona; onSaved: (next: Persona) => void }) {
  const form = useForm<AutoForm>({
    resolver: zodResolver(autoSchema),
    defaultValues: {
      auto_apply: persona.auto_apply,
      auto_min_score: persona.auto_min_score,
      auto_daily_cap: persona.auto_daily_cap,
      auto_allow_cover_letter: persona.auto_allow_cover_letter,
    },
  });

  const submit = form.handleSubmit(async (values) => {
    const saved = await api.put<Persona>(`/personas/${persona.id}`, { ...persona, ...values });
    onSaved(saved);
    form.reset(values);
    toast.success("Auto mode saved.");
  });

  const { control, formState } = form;

  return (
    <form onSubmit={submit} className="space-y-4">
      <Section
        title="Auto apply"
        hint="Off by default, and per persona. These are real applications sent under your real name."
      >
        <Controller
          control={control}
          name="auto_apply"
          render={({ field }) => (
            <ChoiceOne
              value={field.value ? "on" : "off"}
              onChange={(next) => field.onChange(next === "on")}
              options={[
                { value: "off", label: "Manual", hint: "Review everything before it is sent" },
                {
                  value: "on",
                  label: "Auto",
                  hint: "Apply without asking, within the limits below",
                },
              ]}
            />
          )}
        />
      </Section>

      <Section title="Limits">
        <div className="space-y-3">
          <div className="flex items-center gap-3 text-sm">
            <span className="w-44 text-muted-foreground">Minimum score</span>
            <Controller
              control={control}
              name="auto_min_score"
              render={({ field }) => (
                <Input
                  type="number"
                  className="w-24"
                  placeholder="e.g. 80"
                  value={field.value}
                  onChange={(event) => field.onChange(Number(event.target.value))}
                />
              )}
            />
          </div>

          <div className="flex items-center gap-3 text-sm">
            <span className="w-44 text-muted-foreground">Applications per day</span>
            <Controller
              control={control}
              name="auto_daily_cap"
              render={({ field }) => (
                <Input
                  type="number"
                  className="w-24"
                  placeholder="e.g. 5"
                  value={field.value}
                  onChange={(event) => field.onChange(Number(event.target.value))}
                />
              )}
            />
          </div>
          <FieldError message={formState.errors.auto_daily_cap?.message} />

          <Controller
            control={control}
            name="auto_allow_cover_letter"
            render={({ field }) => (
              <Label className="font-normal">
                <Checkbox
                  checked={field.value}
                  onCheckedChange={(next) => field.onChange(next === true)}
                />
                Send cover letters without reading them first
              </Label>
            )}
          />

          <p className="text-xs text-muted-foreground">
            Any posting with a question your answer bank cannot cover drops back to manual,
            whatever these say.
          </p>
        </div>
      </Section>

      <SaveBar dirty={formState.isDirty} saving={formState.isSubmitting} />
    </form>
  );
}
