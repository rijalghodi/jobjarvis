import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, Loader2, Plus, Save, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { Controller, useFieldArray, useForm } from "react-hook-form";
import { Link, useParams } from "react-router-dom";
import { toast } from "sonner";
import { z } from "zod";

import { ChoiceOne } from "@/components/choice-group";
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
import { cvFormSchema, EMPTY_CV, type CvForm } from "@/lib/cv-schema";
import { personaSchema } from "@/lib/persona-schema";
import type { Answer, CvOut, CvTemplate, CvVersionSummary, Persona } from "@/types";

const preferencesSchema = personaSchema.extend({ cv_template_name: z.string() });
type PreferencesForm = z.infer<typeof preferencesSchema>;

const autoSchema = z.object({
  auto_apply: z.boolean(),
  auto_min_score: z.number().int().min(0).max(100),
  auto_daily_cap: z.number().int().min(1, "At least one, or auto mode does nothing."),
  auto_allow_cover_letter: z.boolean(),
});
type AutoForm = z.infer<typeof autoSchema>;

/** The form behind both persona screens.
 *
 * Reached two ways, and the difference is a prop rather than a guess: the route
 * /personas/:id passes `backTo`, because you got there from a list and want to
 * return to it; /my-persona passes `personaId` and no `backTo`, because it is a
 * nav destination of its own with nothing behind it.
 */
export function PersonaEdit({
  personaId: given,
  backTo,
}: { personaId?: number; backTo?: string } = {}) {
  const params = useParams();
  const personaId = given ?? Number(params.personaId);
  const [persona, setPersona] = useState<Persona | null>(null);

  useEffect(() => {
    api.get<Persona>(`/personas/${personaId}`).then(setPersona);
  }, [personaId]);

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

      <PageLayout title={persona.name} description="Each tab saves on its own.">
        <Tabs defaultValue="preferences">
          <TabsList variant="line">
            <TabsTrigger value="preferences">Preferences</TabsTrigger>
            <TabsTrigger value="cv">CV</TabsTrigger>
            <TabsTrigger value="answers">Answers</TabsTrigger>
            <TabsTrigger value="auto">Auto mode</TabsTrigger>
          </TabsList>

          <TabsContent value="preferences" className="mt-6">
            <Preferences persona={persona} onSaved={setPersona} />
          </TabsContent>
          <TabsContent value="cv" className="mt-6">
            <CvTab personaId={personaId} />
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
}: {
  persona: Persona;
  onSaved: (next: Persona) => void;
}) {
  const { refresh } = usePersonas();
  const [templates, setTemplates] = useState<CvTemplate[]>([]);

  const form = useForm<PreferencesForm>({
    resolver: zodResolver(preferencesSchema),
    defaultValues: {
      name: persona.name,
      role_keywords: persona.role_keywords,
      seniority: persona.seniority,
      job_types: persona.job_types,
      locations: persona.locations,
      remote_only: persona.remote_only,
      salary_floor: persona.salary_floor,
      currency: persona.currency,
      cv_template_name: persona.cv_template_name,
    },
  });

  useEffect(() => {
    api.get<CvTemplate[]>("/templates").then(setTemplates);
  }, []);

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

      <Section title="Salary floor" hint="Jobs that do not state pay are not scored on it.">
        <div className="flex gap-2">
          <Controller
            control={control}
            name="currency"
            render={({ field }) => <Input className="w-24" placeholder="USD" {...field} />}
          />
          <Controller
            control={control}
            name="salary_floor"
            render={({ field }) => (
              <Input
                type="number"
                placeholder="e.g. 80000 a year"
                value={field.value ?? ""}
                onChange={(event) =>
                  field.onChange(event.target.value ? Number(event.target.value) : null)
                }
              />
            )}
          />
        </div>
        <FieldError message={formState.errors.currency?.message} />
      </Section>

      <Section title="CV template" hint="Which layout this persona's applications render with.">
        <Controller
          control={control}
          name="cv_template_name"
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

/* -------------------------------------------------------------------- CV -- */

function CvTab({ personaId }: { personaId: number }) {
  const [versions, setVersions] = useState<CvVersionSummary[]>([]);
  const [ready, setReady] = useState(false);

  const form = useForm<CvForm>({
    resolver: zodResolver(cvFormSchema),
    defaultValues: { document: EMPTY_CV, note: "" },
  });

  const experience = useFieldArray({ control: form.control, name: "document.experience" });
  const skills = useFieldArray({ control: form.control, name: "document.skills" });

  useEffect(() => {
    api.get<CvOut>(`/personas/${personaId}/cv`).then((out) => {
      form.reset({ document: out.document ?? EMPTY_CV, note: "" });
      setReady(true);
    });
    api.get<CvVersionSummary[]>(`/personas/${personaId}/cv/versions`).then(setVersions);
  }, [personaId, form]);

  const submit = form.handleSubmit(async (values) => {
    await api.put<CvOut>(`/personas/${personaId}/cv`, values);
    setVersions(await api.get<CvVersionSummary[]>(`/personas/${personaId}/cv/versions`));
    form.reset({ document: values.document, note: "" });
    toast.success("Saved as a new version.");
  });

  if (!ready) return <Skeleton className="h-64 w-full rounded-xl" />;

  const { control, formState } = form;

  return (
    <form onSubmit={submit} className="space-y-4">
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
