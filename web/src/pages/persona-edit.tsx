import { Loader2, Plus, Save, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";

import { Chips, Choices } from "@/components/chips";
import { Page } from "@/components/page";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/api";
import { usePersonas } from "@/lib/use-persona";
import type { Answer, CvDocument, CvOut, CvTemplate, CvVersionSummary, Persona } from "@/types";
import { Textarea } from "@/components/ui/textarea";

const TABS = ["Preferences", "CV", "Answers", "Auto mode"] as const;
type Tab = (typeof TABS)[number];

export function PersonaEdit({ personaId: given }: { personaId?: number } = {}) {
  // Reached two ways: /personas/:id from the switcher list, and /my-persona for
  // whichever persona is active. Both land on the same form.
  const params = useParams();
  const personaId = given ?? Number(params.personaId);
  const { refresh } = usePersonas();
  const [tab, setTab] = useState<Tab>("Preferences");
  const [persona, setPersona] = useState<Persona | null>(null);

  useEffect(() => {
    api.get<Persona>(`/personas/${personaId}`).then(setPersona);
  }, [personaId]);

  if (!persona) return <Page title="Persona">Loading…</Page>;

  async function save(changes: Partial<Persona>) {
    const next = { ...persona, ...changes } as Persona;
    setPersona(next);
    const { id: _id, slug: _slug, ...body } = next;
    await api.put<Persona>(`/personas/${personaId}`, body);
    await refresh();
  }

  return (
    <Page title={persona.name} description="Changes save as you make them.">
      <div className="flex gap-1 border-b border-border">
        {TABS.map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => setTab(item)}
            className={`-mb-px border-b-2 px-3 py-2 text-sm transition ${
              tab === item
                ? "border-primary font-medium text-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            {item}
          </button>
        ))}
      </div>

      {tab === "Preferences" && <Preferences persona={persona} save={save} />}
      {tab === "CV" && <CvTab personaId={Number(personaId)} />}
      {tab === "Answers" && <Answers personaId={Number(personaId)} />}
      {tab === "Auto mode" && <AutoMode persona={persona} save={save} />}
    </Page>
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
    <section className="rounded-lg border border-border bg-card p-5">
      <h2 className="text-sm font-semibold">{title}</h2>
      {hint && <p className="mt-1 mb-3 text-sm text-muted-foreground">{hint}</p>}
      <div className={hint ? "" : "mt-3"}>{children}</div>
    </section>
  );
}

/* ----------------------------------------------------------- preferences -- */

function Preferences({
  persona,
  save,
}: {
  persona: Persona;
  save: (changes: Partial<Persona>) => Promise<void>;
}) {
  const [templates, setTemplates] = useState<CvTemplate[]>([]);
  useEffect(() => {
    api.get<CvTemplate[]>("/templates").then(setTemplates);
  }, []);

  return (
    <div className="space-y-4">
      <Section title="Name">
        <Input value={persona.name} onChange={(event) => save({ name: event.target.value })} />
      </Section>

      <Section title="Role keywords" hint="The largest part of the match score.">
        <Chips
          value={persona.role_keywords}
          onChange={(role_keywords) => save({ role_keywords })}
          placeholder="backend engineer"
        />
      </Section>

      <Section title="Seniority" hint="Empty means seniority is not scored at all.">
        <Chips
          value={persona.seniority}
          onChange={(seniority) => save({ seniority })}
          suggestions={["Junior", "Mid", "Senior", "Staff", "Lead", "Principal"]}
        />
      </Section>

      <Section title="Job types">
        <Chips
          value={persona.job_types}
          onChange={(job_types) => save({ job_types })}
          suggestions={["Full-time", "Contract", "Freelance", "Part-time", "Internship"]}
        />
      </Section>

      <Section title="Locations">
        <Chips
          value={persona.locations}
          onChange={(locations) => save({ locations })}
          suggestions={["Remote", "Singapore", "Jakarta", "London"]}
        />
        <label className="mt-3 flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            className="size-4 accent-primary"
            checked={persona.remote_only}
            onChange={(event) => save({ remote_only: event.target.checked })}
          />
          Only remote
        </label>
      </Section>

      <Section title="Salary floor" hint="Jobs that do not state pay are not scored on it.">
        <div className="flex gap-2">
          <Input
            className="w-24"
            value={persona.currency}
            onChange={(event) => save({ currency: event.target.value })}
          />
          <Input
            type="number"
            value={persona.salary_floor ?? ""}
            onChange={(event) =>
              save({ salary_floor: event.target.value ? Number(event.target.value) : null })
            }
          />
        </div>
      </Section>

      <Section title="CV template" hint="Which layout this persona's applications render with.">
        <select
          className="h-9 rounded-md border border-border px-2 text-sm"
          value={persona.cv_template_name}
          onChange={(event) => save({ cv_template_name: event.target.value })}
        >
          {templates.map((template) => (
            <option key={template.name} value={template.name}>
              {template.label}
            </option>
          ))}
        </select>
      </Section>
    </div>
  );
}

/* -------------------------------------------------------------------- CV -- */

const EMPTY_CV: CvDocument = {
  schema_version: 1,
  basics: { name: "", headline: "", email: "", phone: "", location: "", links: [] },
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

function CvTab({ personaId }: { personaId: number }) {
  const [cv, setCv] = useState<CvDocument | null>(null);
  const [versions, setVersions] = useState<CvVersionSummary[]>([]);
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    api.get<CvOut>(`/personas/${personaId}/cv`).then((out) => setCv(out.document ?? EMPTY_CV));
    api.get<CvVersionSummary[]>(`/personas/${personaId}/cv/versions`).then(setVersions);
  }, [personaId]);

  if (!cv) return <p className="py-6 text-sm text-muted-foreground">Loading…</p>;

  async function save() {
    setSaving(true);
    try {
      await api.put<CvOut>(`/personas/${personaId}/cv`, { document: cv, note });
      setVersions(await api.get<CvVersionSummary[]>(`/personas/${personaId}/cv/versions`));
      setNote("");
      setMessage("Saved as a new version.");
    } finally {
      setSaving(false);
    }
  }

  const set = (changes: Partial<CvDocument>) => setCv({ ...cv, ...changes });

  return (
    <div className="space-y-4">
      <Section title="About you">
        <div className="grid gap-2 sm:grid-cols-2">
          {(["name", "headline", "email", "phone", "location"] as const).map((field) => (
            <label key={field} className="text-sm">
              <span className="mb-1 block text-muted-foreground capitalize">{field}</span>
              <Input
                value={cv.basics[field]}
                onChange={(event) => set({ basics: { ...cv.basics, [field]: event.target.value } })}
              />
            </label>
          ))}
        </div>
      </Section>

      <Section title="Summary" hint="Rewritten for each job; this is the starting point.">
        <textarea
          className="min-h-24 w-full rounded-md border border-border p-3 text-sm"
          value={cv.summary}
          onChange={(event) => set({ summary: event.target.value })}
        />
      </Section>

      <Section
        title="Experience"
        hint="Tailoring selects from these and rewords the bullets. It never invents a role."
      >
        <div className="space-y-3">
          {cv.experience.map((entry, index) => (
            <div key={index} className="rounded-lg border border-border p-3">
              <div className="grid gap-2 sm:grid-cols-2">
                <Input
                  placeholder="Role"
                  value={entry.role}
                  onChange={(event) => {
                    const next = [...cv.experience];
                    next[index] = { ...entry, role: event.target.value };
                    set({ experience: next });
                  }}
                />
                <Input
                  placeholder="Organisation"
                  value={entry.organisation}
                  onChange={(event) => {
                    const next = [...cv.experience];
                    next[index] = {
                      ...entry,
                      organisation: event.target.value,
                      id: entry.id || slug(event.target.value),
                    };
                    set({ experience: next });
                  }}
                />
                <Input
                  placeholder="Start — 2023-01"
                  value={entry.start}
                  onChange={(event) => {
                    const next = [...cv.experience];
                    next[index] = { ...entry, start: event.target.value };
                    set({ experience: next });
                  }}
                />
                <Input
                  placeholder="End — blank for present"
                  value={entry.end ?? ""}
                  onChange={(event) => {
                    const next = [...cv.experience];
                    next[index] = { ...entry, end: event.target.value || null };
                    set({ experience: next });
                  }}
                />
              </div>
              <textarea
                className="mt-2 min-h-20 w-full rounded-md border border-border p-2 text-sm"
                placeholder="One achievement per line"
                value={entry.bullets.join("\n")}
                onChange={(event) => {
                  const next = [...cv.experience];
                  next[index] = { ...entry, bullets: event.target.value.split("\n") };
                  set({ experience: next });
                }}
              />
              <div className="mt-2 flex items-center gap-2">
                <Chips
                  value={entry.tags}
                  onChange={(tags) => {
                    const next = [...cv.experience];
                    next[index] = { ...entry, tags };
                    set({ experience: next });
                  }}
                  placeholder="tag"
                />
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => set({ experience: cv.experience.filter((_, i) => i !== index) })}
                >
                  <Trash2 />
                </Button>
              </div>
            </div>
          ))}
          <Button
            variant="outline"
            onClick={() =>
              set({
                experience: [
                  ...cv.experience,
                  {
                    id: `entry-${cv.experience.length + 1}`,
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
            <Plus /> Add a role
          </Button>
        </div>
      </Section>

      <Section title="Skills">
        <div className="space-y-2">
          {cv.skills.map((group, index) => (
            <div key={index} className="flex gap-2">
              <Input
                className="w-44"
                placeholder="Languages"
                value={group.group}
                onChange={(event) => {
                  const next = [...cv.skills];
                  next[index] = { ...group, group: event.target.value };
                  set({ skills: next });
                }}
              />
              <Input
                placeholder="Go, Typescript, Python"
                value={group.skills.join(", ")}
                onChange={(event) => {
                  const next = [...cv.skills];
                  next[index] = {
                    ...group,
                    skills: event.target.value.split(",").map((item) => item.trim()),
                  };
                  set({ skills: next });
                }}
              />
              <Button
                variant="ghost"
                size="sm"
                onClick={() => set({ skills: cv.skills.filter((_, i) => i !== index) })}
              >
                <Trash2 />
              </Button>
            </div>
          ))}
          <Button
            variant="outline"
            onClick={() => set({ skills: [...cv.skills, { group: "", skills: [] }] })}
          >
            <Plus /> Add a group
          </Button>
        </div>
      </Section>

      <div className="flex items-center gap-2 rounded-lg border border-border bg-card p-4">
        <Input
          placeholder="What changed? (optional note for this version)"
          value={note}
          onChange={(event) => setNote(event.target.value)}
        />
        <Button onClick={save} disabled={saving}>
          {saving ? <Loader2 className="animate-spin" /> : <Save />} Save version
        </Button>
      </div>
      {message && <p className="text-sm text-muted-foreground">{message}</p>}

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
                <span className="text-muted-foreground">{version.note}</span>
              </li>
            ))}
          </ul>
        </Section>
      )}
    </div>
  );
}

const slug = (value: string) =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "") || "entry";

/* --------------------------------------------------------------- answers -- */

function Answers({ personaId }: { personaId: number }) {
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");

  const load = () => api.get<Answer[]>(`/personas/${personaId}/answers`).then(setAnswers);
  useEffect(() => {
    load();
  }, [personaId]);

  async function add() {
    if (!question.trim()) return;
    await api.post(`/personas/${personaId}/answers`, { question, answer });
    setQuestion("");
    setAnswer("");
    await load();
  }

  return (
    <div className="space-y-4">
      <Section
        title="Answer bank"
        hint="Postings ask the same things over and over. Answer once; it is reused forever."
      >
        <div className="space-y-2">
          <Input
            placeholder="Do you require visa sponsorship?"
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
          />
          <Textarea
            className="min-h-20 w-full rounded-md"
            placeholder="No — I hold permanent residency."
            value={answer}
            onChange={(event) => setAnswer(event.target.value)}
          />
          <Button onClick={add} disabled={!question.trim()}>
            <Plus /> Save answer
          </Button>
        </div>
      </Section>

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

function AutoMode({
  persona,
  save,
}: {
  persona: Persona;
  save: (changes: Partial<Persona>) => Promise<void>;
}) {
  return (
    <div className="space-y-4">
      <Section
        title="Auto apply"
        hint="Off by default, and per persona. These are real applications sent under your real name."
      >
        <Choices
          multiple={false}
          value={[persona.auto_apply ? "on" : "off"]}
          onChange={(next) => save({ auto_apply: next[0] === "on" })}
          options={[
            { value: "off", label: "Manual", hint: "Review everything before it is sent" },
            { value: "on", label: "Auto", hint: "Apply without asking, within the limits below" },
          ]}
        />
      </Section>

      <Section title="Limits">
        <div className="space-y-3">
          <label className="flex items-center gap-3 text-sm">
            <span className="w-40 text-muted-foreground">Minimum score</span>
            <Input
              type="number"
              className="w-24"
              value={persona.auto_min_score}
              onChange={(event) => save({ auto_min_score: Number(event.target.value) })}
            />
          </label>
          <label className="flex items-center gap-3 text-sm">
            <span className="w-40 text-muted-foreground">Applications per day</span>
            <Input
              type="number"
              className="w-24"
              value={persona.auto_daily_cap}
              onChange={(event) => save({ auto_daily_cap: Number(event.target.value) })}
            />
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              className="size-4 accent-primary"
              checked={persona.auto_allow_cover_letter}
              onChange={(event) => save({ auto_allow_cover_letter: event.target.checked })}
            />
            Send cover letters without reading them first
          </label>
          <p className="text-xs text-muted-foreground">
            Any posting with a question your answer bank cannot cover drops back to manual, whatever
            these say.
          </p>
        </div>
      </Section>
    </div>
  );
}
