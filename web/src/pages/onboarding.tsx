import { zodResolver } from "@hookform/resolvers/zod";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ExternalLink,
  Loader2,
  Plus,
  Trash2,
} from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { Controller, useForm, type UseFormReturn } from "react-hook-form";
import { useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "sonner";

import { useCreatePersona, usePersonas } from "@/api/personas";
import { useUpdatePersonaResume } from "@/api/resumes";
import { ChoiceGroup, ChoiceOne } from "@/components/choice-group";
import { ResumePdfUpload } from "@/components/resume-pdf-upload";
import { MoneyField } from "@/components/money-field";
import { Notice } from "@/components/notice";
import { TagInput } from "@/components/tag-input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/lib/api";
import { EMPTY_RESUME } from "@/lib/resume-schema";
import {
  BLANK_PERSONA,
  JOB_TYPES,
  LOCATION_SUGGESTIONS,
  personaSchema,
  ROLE_SUGGESTIONS,
  SENIORITY_OPTIONS,
  type PersonaForm,
} from "@/lib/persona-schema";
import { cn } from "@/lib/utils";
import type {
  Board,
  ExtractedPersonaHints,
  ExtractedResume,
  ResumeDocument,
  Settings,
} from "@/types";

type Step = {
  title: string;
  lead: string;
  optional?: boolean;
  /** Fields this step owns, so Continue only validates what is on screen. */
  fields?: (keyof PersonaForm)[];
  body: ReactNode;
};

export function Onboarding() {
  const navigate = useNavigate();
  const { data: personas = [] } = usePersonas();
  const createPersona = useCreatePersona();
  const updateResume = useUpdatePersonaResume();
  const [params] = useSearchParams();
  const cloneFrom = params.get("clone");

  const [step, setStep] = useState(0);
  const [failure, setFailure] = useState("");
  const [masterResume, setMasterResume] = useState<ResumeDocument | null>(null);
  const [resumeFileName, setResumeFileName] = useState("");
  const [resumeHints, setResumeHints] = useState<ExtractedPersonaHints | null>(
    null,
  );

  const form = useForm<PersonaForm>({
    resolver: zodResolver(personaSchema),
    defaultValues: BLANK_PERSONA,
    mode: "onChange",
  });

  function handleResumeExtracted(result: ExtractedResume, filename: string) {
    setMasterResume(result.document);
    setResumeFileName(filename);
    setResumeHints(result.persona);

    const { persona: hints } = result;
    if (hints.name) form.setValue("name", hints.name, { shouldValidate: true });
    if (hints.role_keywords.length > 0) {
      form.setValue("role_keywords", hints.role_keywords, {
        shouldValidate: true,
      });
    }
    if (hints.seniority.length > 0) form.setValue("seniority", hints.seniority);
    if (hints.locations.length > 0) form.setValue("locations", hints.locations);
    if (hints.include_keywords.length > 0) {
      form.setValue("include_keywords", hints.include_keywords);
    }

    toast.success(
      "Resume extracted — fields pre-filled. You can edit any step.",
    );
  }

  // Cloning copies the preferences and marks the name, because a clone that
  // keeps the name is indistinguishable from the original in the list.
  useEffect(() => {
    if (!cloneFrom) return;
    const source = personas.find((persona) => persona.id === Number(cloneFrom));
    if (!source) return;
    form.reset({
      name: `${source.name} (copy)`,
      role_keywords: [...source.role_keywords],
      seniority: [...source.seniority],
      job_types: [...source.job_types],
      locations: [...source.locations],
      remote_only: source.remote_only,
      salary_floor_yearly: source.salary_floor_yearly,
      salary_floor_hourly: source.salary_floor_hourly,
      currency: source.currency,
      include_keywords: [...source.include_keywords],
      exclude_keywords: [...source.exclude_keywords],
      exclude_companies: [...source.exclude_companies],
    });
  }, [cloneFrom, personas, form]);

  const first = personas.length === 0;
  const steps = buildSteps(form, first, {
    masterResume,
    setMasterResume,
    onResumeExtracted: handleResumeExtracted,
  });
  const current = steps[step]!;
  const last = step === steps.length - 1;

  async function next() {
    if (current.fields && !(await form.trigger(current.fields))) return;
    setStep(step + 1);
  }

  const submit = form.handleSubmit(async (values) => {
    setFailure("");
    try {
      const persona = await createPersona.mutateAsync({
        ...values,
        name: values.name.trim(),
        currency: values.currency.trim() || "USD",
        ...(resumeHints
          ? {
              phone: resumeHints.phone,
              linkedin_url: resumeHints.linkedin_url,
              current_title: resumeHints.current_title,
              languages: resumeHints.languages,
            }
          : {}),
      });
      if (masterResume && persona.id) {
        await updateResume.mutateAsync({
          id: persona.id,
          data: {
            document: masterResume,
            note: resumeFileName
              ? `Imported from ${resumeFileName}`
              : "Imported during onboarding",
          },
        });
      }
      navigate("/jobs");
    } catch (problem) {
      setFailure(
        problem instanceof Error
          ? problem.message
          : "Could not save the persona.",
      );
    }
  });

  return (
    <form onSubmit={submit} className="mx-auto max-w-2xl">
      <ol className="mb-8 flex gap-1.5" aria-label="Progress">
        {steps.map((item, index) => (
          <li
            key={item.title}
            aria-current={index === step ? "step" : undefined}
            className={cn(
              "h-1 flex-1 rounded-full transition",
              index < step
                ? "bg-primary"
                : index === step
                  ? "bg-primary/40"
                  : "bg-muted",
            )}
          />
        ))}
      </ol>

      <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
        Step {step + 1} of {steps.length}
        {current.optional && " · optional"}
      </p>

      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={current.title}
          initial={{ opacity: 0, x: 12 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -12 }}
          transition={{ duration: 0.15, ease: "easeOut" }}
        >
          <h1 className="mt-1 text-2xl font-semibold tracking-tight">
            {current.title}
          </h1>
          {current.lead && (
            <p className="mt-2 text-muted-foreground">{current.lead}</p>
          )}
          <div className="mt-6">{current.body}</div>
        </motion.div>
      </AnimatePresence>

      {failure && (
        <div className="mt-4">
          <Notice tone="destructive">{failure}</Notice>
        </div>
      )}

      <div className="mt-8 flex items-center gap-2 border-t border-border pt-5">
        {step > 0 && (
          <Button
            type="button"
            variant="ghost"
            onClick={() => setStep(step - 1)}
          >
            <ArrowLeft /> Back
          </Button>
        )}
        <span className="flex-1" />

        {current.optional && !last && (
          <Button
            type="button"
            variant="ghost"
            onClick={() => setStep(step + 1)}
          >
            Skip — fill this in later
          </Button>
        )}

        {last ? (
          <Button type="submit" disabled={form.formState.isSubmitting}>
            {form.formState.isSubmitting ? (
              <Loader2 className="animate-spin" />
            ) : (
              <Check />
            )}
            {form.formState.isSubmitting ? "Creating…" : "Create persona"}
          </Button>
        ) : (
          <Button type="button" onClick={next}>
            Continue <ArrowRight />
          </Button>
        )}
      </div>
    </form>
  );
}

/* ------------------------------------------------------------------ steps -- */

function buildSteps(
  form: UseFormReturn<PersonaForm>,
  first: boolean,
  resume: {
    masterResume: ResumeDocument | null;
    setMasterResume: (next: ResumeDocument | null) => void;
    onResumeExtracted: (result: ExtractedResume, filename: string) => void;
  },
): Step[] {
  const { control, formState } = form;

  const steps: Step[] = [
    {
      title: first ? "Welcome to JobJarvis" : "New persona",
      lead: first
        ? "This app collects jobs from company job boards, scores them against what you want, and tailors a resume for the ones you pick. First, who are you applying as?"
        : "A persona is one job hunt: its own preferences, resume and answer bank.",
      fields: ["name"],
      body: (
        <div className="space-y-4">
          <ResumePdfUpload
            onExtracted={resume.onResumeExtracted}
            label="Start from an existing resume (PDF) — optional"
            hint="Upload your resume to auto-fill persona fields and store it as this persona's master resume. You can edit everything."
          />

          <div className="space-y-3">
            <Controller
              control={control}
              name="name"
              render={({ field }) => (
                <Input
                  autoFocus
                  placeholder="e.g. Backend Engineer, or Barista"
                  {...field}
                />
              )}
            />
            <FieldError message={formState.errors.name?.message} />
            <p className="text-sm text-muted-foreground">
              Name it after the hunt, not after yourself — you might run{" "}
              <em>Software Engineer</em> and <em>Barista</em> side by side, each
              with its own resume.
            </p>
          </div>
        </div>
      ),
    },
    {
      title: "What should match?",
      lead: "Words that appear in the job titles you want. This is the single biggest part of the match score.",
      fields: ["role_keywords"],
      body: (
        <div className="space-y-3">
          <Controller
            control={control}
            name="role_keywords"
            render={({ field }) => (
              <TagInput
                value={field.value}
                onChange={field.onChange}
                placeholder="e.g. backend engineer"
                suggestions={ROLE_SUGGESTIONS}
              />
            )}
          />
          <FieldError message={formState.errors.role_keywords?.message} />
        </div>
      ),
    },
    {
      title: "What level?",
      lead: "Leave it empty and seniority is simply not scored — that is better than guessing.",
      optional: true,
      body: (
        <Controller
          control={control}
          name="seniority"
          render={({ field }) => (
            <TagInput
              value={field.value}
              onChange={field.onChange}
              placeholder="e.g. Senior"
              suggestions={SENIORITY_OPTIONS}
            />
          )}
        />
      ),
    },
    {
      title: "What kind of work?",
      lead: "Most boards do not publish this. Pick anyway — it only scores when the job says.",
      optional: true,
      body: (
        <Controller
          control={control}
          name="job_types"
          render={({ field }) => (
            <ChoiceGroup
              options={JOB_TYPES}
              value={field.value}
              onChange={field.onChange}
            />
          )}
        />
      ),
    },
    {
      title: "Where?",
      lead: "Cities, countries or regions. Remote jobs always count as a match.",
      optional: true,
      body: (
        <div className="space-y-4">
          <Controller
            control={control}
            name="locations"
            render={({ field }) => (
              <TagInput
                value={field.value}
                onChange={field.onChange}
                placeholder="e.g. Jakarta"
                suggestions={LOCATION_SUGGESTIONS}
              />
            )}
          />
          <Controller
            control={control}
            name="remote_only"
            render={({ field }) => (
              <Label className="font-normal">
                <Checkbox
                  checked={field.value}
                  onCheckedChange={(next) => field.onChange(next === true)}
                />
                Only show remote jobs
              </Label>
            )}
          />
        </div>
      ),
    },
    {
      title: "Minimum salary?",
      lead: "Optional, and worth knowing: company job boards almost never publish pay. Set these and jobs that stay silent are simply not scored on it.",
      optional: true,
      fields: ["currency", "salary_floor_yearly", "salary_floor_hourly"],
      body: (
        <div className="space-y-3">
          <Controller
            control={control}
            name="currency"
            render={({ field }) => (
              <Input className="w-24" placeholder="USD" {...field} />
            )}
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
          <FieldError
            message={
              formState.errors.currency?.message ??
              formState.errors.salary_floor_yearly?.message ??
              formState.errors.salary_floor_hourly?.message
            }
          />
        </div>
      ),
    },
    {
      title: "Master resume",
      lead: "Saved as this persona's master resume. Upload a PDF to extract it, or edit any extracted fields below.",
      optional: true,
      body: (
        <OnboardingResumeStep
          value={resume.masterResume}
          onChange={resume.setMasterResume}
          onExtracted={resume.onResumeExtracted}
        />
      ),
    },
  ];

  // Boards and the API key belong to the installation, not to a persona. Asking
  // for them again on the second persona would imply the first one's answers did
  // not count — and the second would be editing the same rows. The first run sets
  // them up; after that both live in Settings.
  if (first) {
    steps.push(
      { title: "Where should jobs come from?", lead: "", body: <BoardsStep /> },
      {
        title: "Connect a model",
        lead: "",
        optional: true,
        body: <ApiKeyStep />,
      },
    );
  }

  return steps;
}

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return <p className="text-sm text-destructive">{message}</p>;
}

/* ------------------------------------------------------- master resume step -- */

function OnboardingResumeStep({
  value,
  onChange,
  onExtracted,
}: {
  value: ResumeDocument | null;
  onChange: (next: ResumeDocument | null) => void;
  onExtracted: (result: ExtractedResume, filename: string) => void;
}) {
  const doc = value ?? EMPTY_RESUME;

  function update(patch: Partial<ResumeDocument>) {
    onChange({ ...doc, ...patch });
  }

  function updateBasics(field: keyof ResumeDocument["basics"], next: string) {
    update({ basics: { ...doc.basics, [field]: next } });
  }

  return (
    <div className="space-y-5">
      <ResumePdfUpload
        onExtracted={onExtracted}
        label="Extract from PDF resume"
        hint="Upload a PDF resume to populate the master resume below. You can still edit every field."
      />

      {value && (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            {(
              [
                ["name", "Full name"],
                ["headline", "Headline, e.g. Backend Engineer"],
                ["email", "Email"],
                ["phone", "Phone"],
                ["location", "Location"],
              ] as const
            ).map(([field, placeholder]) => (
              <div key={field} className="space-y-1">
                <Label className="capitalize">{field}</Label>
                <Input
                  placeholder={placeholder}
                  value={doc.basics[field]}
                  onChange={(event) => updateBasics(field, event.target.value)}
                />
              </div>
            ))}
          </div>

          <div className="space-y-1">
            <Label>Summary</Label>
            <Textarea
              className="min-h-20"
              placeholder="Two or three lines on what you do."
              value={doc.summary}
              onChange={(event) => update({ summary: event.target.value })}
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>Experience ({doc.experience.length})</Label>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  update({
                    experience: [
                      ...doc.experience,
                      {
                        id: `entry-${doc.experience.length + 1}`,
                        organisation: "",
                        role: "",
                        location: "",
                        start: "",
                        end: null,
                        bullets: [],
                        tags: [],
                      },
                    ],
                  })
                }
              >
                <Plus /> Add role
              </Button>
            </div>
            {doc.experience.map((item, index) => (
              <div
                key={item.id || index}
                className="space-y-2 rounded-lg border border-border p-3"
              >
                <div className="grid gap-2 sm:grid-cols-2">
                  <Input
                    placeholder="Role"
                    value={item.role}
                    onChange={(event) => {
                      const next = [...doc.experience];
                      next[index] = { ...item, role: event.target.value };
                      update({ experience: next });
                    }}
                  />
                  <Input
                    placeholder="Organisation"
                    value={item.organisation}
                    onChange={(event) => {
                      const next = [...doc.experience];
                      next[index] = {
                        ...item,
                        organisation: event.target.value,
                      };
                      update({ experience: next });
                    }}
                  />
                  <Input
                    placeholder="Start, e.g. 2023-01"
                    value={item.start}
                    onChange={(event) => {
                      const next = [...doc.experience];
                      next[index] = { ...item, start: event.target.value };
                      update({ experience: next });
                    }}
                  />
                  <div className="flex gap-2">
                    <Input
                      placeholder="End (blank for present)"
                      value={item.end ?? ""}
                      onChange={(event) => {
                        const next = [...doc.experience];
                        next[index] = {
                          ...item,
                          end: event.target.value || null,
                        };
                        update({ experience: next });
                      }}
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label="Remove role"
                      className="text-muted-foreground hover:text-destructive"
                      onClick={() =>
                        update({
                          experience: doc.experience.filter(
                            (_, i) => i !== index,
                          ),
                        })
                      }
                    >
                      <Trash2 />
                    </Button>
                  </div>
                </div>
                <Textarea
                  className="min-h-16"
                  placeholder="One achievement per line"
                  value={item.bullets.join("\n")}
                  onChange={(event) => {
                    const next = [...doc.experience];
                    next[index] = {
                      ...item,
                      bullets: event.target.value.split("\n"),
                    };
                    update({ experience: next });
                  }}
                />
              </div>
            ))}
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>Skills ({doc.skills.length})</Label>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  update({ skills: [...doc.skills, { group: "", skills: [] }] })
                }
              >
                <Plus /> Add group
              </Button>
            </div>
            {doc.skills.map((group, index) => (
              <div key={index} className="flex gap-2">
                <Input
                  className="w-40"
                  placeholder="Group"
                  value={group.group}
                  onChange={(event) => {
                    const next = [...doc.skills];
                    next[index] = { ...group, group: event.target.value };
                    update({ skills: next });
                  }}
                />
                <Input
                  placeholder="Comma separated skills"
                  value={group.skills.join(", ")}
                  onChange={(event) => {
                    const next = [...doc.skills];
                    next[index] = {
                      ...group,
                      skills: event.target.value
                        .split(",")
                        .map((part) => part.trim()),
                    };
                    update({ skills: next });
                  }}
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Remove skill group"
                  className="text-muted-foreground hover:text-destructive"
                  onClick={() =>
                    update({ skills: doc.skills.filter((_, i) => i !== index) })
                  }
                >
                  <Trash2 />
                </Button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------ boards step -- */

function BoardsStep() {
  const [boards, setBoards] = useState<Board[]>([]);
  const [token, setToken] = useState("");
  const [source, setSource] = useState<"greenhouse" | "lever">("greenhouse");
  const [busy, setBusy] = useState(false);

  const load = () => api.get<Board[]>("/settings/boards").then(setBoards);
  useEffect(() => {
    load();
  }, []);

  async function add() {
    if (!token.trim()) return;
    setBusy(true);
    try {
      await api.post("/settings/boards", { source, token });
      setToken("");
      await load();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="rounded-lg border border-border bg-card p-4 text-sm leading-relaxed">
        <p>
          Companies like Stripe do not build their own careers page — they rent
          one from <strong>Greenhouse</strong> or <strong>Lever</strong>. Each
          company gets a nickname in the address:
        </p>
        <pre className="mt-3 rounded bg-muted/50 p-3 text-xs">
          {`job-boards.greenhouse.io/stripe   →  stripe
jobs.lever.co/spotify             →  spotify`}
        </pre>
        <p className="mt-3">
          That nickname is all JobJarvis needs — no account, no key. Every
          morning it asks each board what it has.
        </p>
        <p className="mt-3 text-muted-foreground">
          Neither company publishes a list of who rents from them, so this list
          is yours to build. Open a company&rsquo;s careers page; if the address
          contains <code>greenhouse.io</code> or <code>lever.co</code>, the last
          part is the nickname. A wrong nickname shows up as an error here
          rather than failing silently.
        </p>
      </div>

      <div className="flex gap-2">
        <Select
          value={source}
          onValueChange={(next) => setSource(next as typeof source)}
        >
          <SelectTrigger className="w-36">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="greenhouse">greenhouse</SelectItem>
            <SelectItem value="lever">lever</SelectItem>
          </SelectContent>
        </Select>
        <Input
          placeholder="Company nickname, e.g. stripe"
          value={token}
          onChange={(event) => setToken(event.target.value)}
          onBlur={() => token.trim() && add()}
          onKeyDown={(event) => event.key === "Enter" && add()}
        />
        <Button
          type="button"
          variant="outline"
          onClick={add}
          disabled={busy || !token.trim()}
        >
          Add
        </Button>
      </div>

      <div>
        <p className="mb-2 text-xs font-medium tracking-wide text-muted-foreground uppercase">
          {boards.length} board{boards.length === 1 ? "" : "s"} ready
        </p>
        <ul className="flex flex-wrap gap-1.5">
          {boards.map((board) => (
            <li key={board.id}>
              <Badge variant="secondary">
                {board.source}/{board.token}
              </Badge>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-muted-foreground">
          A few well-known boards are already here so you can start straight
          away. Add or remove any of them later in Settings.
        </p>
      </div>
    </div>
  );
}

/* ----------------------------------------------------------- api key step -- */

function ApiKeyStep() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [key, setKey] = useState("");
  const [choice, setChoice] = useState<"anthropic" | "openai">("anthropic");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api.get<Settings>("/settings").then((value) => {
      setSettings(value);
      setChoice(value.llm_provider);
    });
  }, []);

  async function save() {
    setSaving(true);
    try {
      setSettings(
        await api.put<Settings>("/settings", {
          llm_provider: choice,
          [`${choice}_api_key`]: key,
        }),
      );
      setKey("");
    } finally {
      setSaving(false);
    }
  }

  const active = settings?.providers.find(
    (provider) => provider.name === choice,
  );

  return (
    <div className="space-y-5">
      <div className="rounded-lg border border-border bg-card p-4 text-sm leading-relaxed">
        <p>
          Collecting and scoring jobs needs no key at all — you can skip this
          and browse straight away.
        </p>
        <p className="mt-3">
          A key is needed only for the two writing jobs:{" "}
          <strong>tailoring your resume</strong> to a posting and{" "}
          <strong>drafting a cover letter</strong>. You pay the provider
          directly for what you use; there is no JobJarvis account.
        </p>
      </div>

      <ChoiceOne
        value={choice}
        onChange={(next) => setChoice(next as typeof choice)}
        options={[
          { value: "anthropic", label: "Anthropic", hint: "Claude models" },
          { value: "openai", label: "OpenAI", hint: "GPT models" },
        ]}
      />

      <div className="space-y-2">
        <a
          className="inline-flex items-center gap-1 text-sm underline"
          href={
            choice === "anthropic"
              ? "https://console.anthropic.com/settings/keys"
              : "https://platform.openai.com/api-keys"
          }
          target="_blank"
          rel="noreferrer"
        >
          {choice === "anthropic"
            ? "Get an Anthropic key"
            : "Get an OpenAI key"}
          <ExternalLink className="size-3.5" />
        </a>

        {active?.key_from_env ? (
          <p className="text-sm text-muted-foreground">
            Already supplied by the <code>{choice.toUpperCase()}_API_KEY</code>{" "}
            environment variable.
          </p>
        ) : (
          <div className="flex gap-2">
            <Input
              type="password"
              placeholder="****"
              value={key}
              onChange={(event) => setKey(event.target.value)}
            />
            <Button
              type="button"
              variant="outline"
              onClick={save}
              disabled={saving || !key}
            >
              {saving ? <Loader2 className="animate-spin" /> : null}
              Save
            </Button>
          </div>
        )}

        <p className="text-xs text-muted-foreground">
          Stored unencrypted in <code>data/app.db</code> on this machine. That
          folder is gitignored — do not commit it or share it as a backup.
        </p>
      </div>
    </div>
  );
}
