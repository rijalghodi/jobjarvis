import { zodResolver } from "@hookform/resolvers/zod";
import {
  Bot,
  Building2,
  Check,
  Clock,
  FileCode2,
  Loader2,
  RefreshCw,
  Save,
  Trash2,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { z } from "zod";

import { EmptyState } from "@/components/empty-state";
import { Notice } from "@/components/notice";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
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
import { PageLayout } from "@/layouts/page-layout";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import type { Board, CvTemplate, ModelChoice, ProviderName, ScrapeRun, Settings } from "@/types";

const SECTIONS = [
  { id: "general", label: "General", icon: Clock },
  { id: "model", label: "Model provider", icon: Bot },
  { id: "boards", label: "Boards", icon: Building2 },
  { id: "templates", label: "CV templates", icon: FileCode2 },
  { id: "activity", label: "Activity", icon: RefreshCw },
] as const;

type SectionId = (typeof SECTIONS)[number]["id"];

/** Their own spelling. `capitalize` turns "openai" into "Openai". */
const PROVIDER_LABEL: Record<string, string> = {
  anthropic: "Anthropic",
  openai: "OpenAI",
};

export function SettingsPage() {
  // The section lives in the URL so an error elsewhere can link straight to the
  // control that fixes it — "no API key" should land on the key field.
  const [params, setParams] = useSearchParams();
  const requested = params.get("section") as SectionId | null;
  const section: SectionId = SECTIONS.some((item) => item.id === requested)
    ? requested!
    : "general";

  const [settings, setSettings] = useState<Settings | null>(null);

  useEffect(() => {
    api.get<Settings>("/settings").then(setSettings);
  }, []);

  async function save(changes: Record<string, unknown>) {
    setSettings(await api.put<Settings>("/settings", changes));
  }

  if (!settings) return <Skeleton className="h-64 w-full rounded-xl" />;

  return (
    <PageLayout title="Settings">
      <div className="grid gap-8 lg:grid-cols-[13rem_1fr]">
        <nav aria-label="Settings sections" className="lg:sticky lg:top-20 lg:self-start">
          <ul className="flex gap-1 overflow-x-auto lg:flex-col">
            {SECTIONS.map(({ id, label, icon: Icon }) => (
              <li key={id}>
                <Button
                  variant={section === id ? "secondary" : "ghost"}
                  className="w-full justify-start"
                  aria-current={section === id ? "page" : undefined}
                  onClick={() => setParams({ section: id }, { replace: true })}
                >
                  <Icon />
                  {label}
                </Button>
              </li>
            ))}
          </ul>
        </nav>

        <div className="min-w-0 space-y-6">
          {section === "general" && <General settings={settings} save={save} />}
          {section === "model" && <Providers settings={settings} save={save} />}
          {section === "boards" && <Boards />}
          {section === "templates" && <Templates />}
          {section === "activity" && <Activity />}
        </div>
      </div>
    </PageLayout>
  );
}

type Save = (changes: Record<string, unknown>) => Promise<void>;

function Panel({
  title,
  hint,
  actions,
  children,
}: {
  title: React.ReactNode;
  hint?: React.ReactNode;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        {hint && <CardDescription>{hint}</CardDescription>}
        {actions && (
          <div className="col-start-2 row-span-2 row-start-1 justify-self-end">{actions}</div>
        )}
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

/** Label above, controls below.
 *
 * A label column fixed wide enough for the longest hint wastes the width every
 * other row needs; one narrow enough for the labels wraps the hints to four
 * lines. Stacking sidesteps the choice and survives a narrow window.
 */
function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <div>
        <Label>{label}</Label>
        {hint && <span className="block text-xs text-muted-foreground">{hint}</span>}
      </div>
      <div className="flex flex-wrap items-center gap-2">{children}</div>
    </div>
  );
}

/* ----------------------------------------------------------------- general -- */

const generalSchema = z.object({
  scrape_hour: z.number().int().min(0).max(23),
  scrape_minute: z.number().int().min(0).max(59),
  retention_days: z.number().int().min(1, "At least a day, or jobs expire on arrival."),
});
type GeneralForm = z.infer<typeof generalSchema>;

function General({ settings, save }: { settings: Settings; save: Save }) {
  const form = useForm<GeneralForm>({
    resolver: zodResolver(generalSchema),
    defaultValues: {
      scrape_hour: settings.scrape_hour,
      scrape_minute: settings.scrape_minute,
      retention_days: settings.retention_days,
    },
  });

  const submit = form.handleSubmit(async (values) => {
    await save(values);
    form.reset(values);
    toast.success("Schedule saved.");
  });

  const { control, formState } = form;

  return (
    <form onSubmit={submit} className="space-y-6">
      <Panel title="Schedule and retention" hint={`${settings.boards} active boards`}>
        <div className="space-y-5">
          <Field label="Daily scrape" hint="24-hour clock, in this machine's timezone.">
            <Controller
              control={control}
              name="scrape_hour"
              render={({ field }) => (
                <Input
                  type="number"
                  min={0}
                  max={23}
                  className="w-20"
                  placeholder="e.g. 6"
                  value={field.value}
                  onChange={(event) => field.onChange(Number(event.target.value))}
                />
              )}
            />
            <span className="text-sm text-muted-foreground">:</span>
            <Controller
              control={control}
              name="scrape_minute"
              render={({ field }) => (
                <Input
                  type="number"
                  min={0}
                  max={59}
                  className="w-20"
                  placeholder="e.g. 0"
                  value={field.value}
                  onChange={(event) => field.onChange(Number(event.target.value))}
                />
              )}
            />
          </Field>

          <Field label="Keep jobs for" hint="Then marked expired — never deleted.">
            <Controller
              control={control}
              name="retention_days"
              render={({ field }) => (
                <Input
                  type="number"
                  min={1}
                  className="w-24"
                  placeholder="e.g. 60"
                  value={field.value}
                  onChange={(event) => field.onChange(Number(event.target.value))}
                />
              )}
            />
            <span className="text-sm text-muted-foreground">days</span>
          </Field>
          {formState.errors.retention_days && (
            <p className="text-sm text-destructive">{formState.errors.retention_days.message}</p>
          )}
        </div>
      </Panel>

      <Button type="submit" disabled={!formState.isDirty || formState.isSubmitting}>
        {formState.isSubmitting ? <Loader2 className="animate-spin" /> : <Save />} Save changes
      </Button>
    </form>
  );
}

/* --------------------------------------------------------------- providers -- */

function Providers({ settings, save }: { settings: Settings; save: Save }) {
  return (
    <>
      <Panel
        title="Active provider"
        hint="Collecting and scoring jobs needs no key. Tailoring a CV and drafting a cover letter do."
      >
        {settings.provider_from_env ? (
          <Notice>
            Forced to <strong>{settings.llm_provider}</strong> by{" "}
            <code>JOBJARVIS_LLM_PROVIDER</code>.
          </Notice>
        ) : (
          <div className="grid gap-2 sm:grid-cols-2">
            {settings.providers.map((provider) => {
              const active = settings.llm_provider === provider.name;
              return (
                <Button
                  key={provider.name}
                  variant={active ? "secondary" : "outline"}
                  className="h-auto justify-between px-3 py-2.5 text-left"
                  onClick={() => save({ llm_provider: provider.name as ProviderName })}
                >
                  <span className="block">
                    <span className="block font-medium">
                      {PROVIDER_LABEL[provider.name] ?? provider.name}
                    </span>
                    <span className={cn("block text-xs font-normal text-muted-foreground")}>
                      {provider.has_api_key ? "key saved" : "no key yet"}
                    </span>
                  </span>
                  {active && <Check />}
                </Button>
              );
            })}
          </div>
        )}
      </Panel>

      {settings.providers.map((provider) => (
        <ProviderPanel key={provider.name} provider={provider} save={save} />
      ))}

      <p className="text-xs text-muted-foreground">
        Keys are stored unencrypted in <code>data/app.db</code>. The <code>data/</code> folder is
        gitignored — do not commit it or share it as a backup.
      </p>
    </>
  );
}

function ProviderPanel({
  provider,
  save,
}: {
  provider: Settings["providers"][number];
  save: Save;
}) {
  const [key, setKey] = useState("");
  const [models, setModels] = useState<ModelChoice[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function loadModels() {
    setLoading(true);
    setError("");
    try {
      setModels(await api.get<ModelChoice[]>(`/settings/providers/${provider.name}/models`));
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "Could not list models.");
    } finally {
      setLoading(false);
    }
  }

  async function saveKey() {
    setSaving(true);
    try {
      await save({ [`${provider.name}_api_key`]: key });
      setKey("");
      setModels(null);
      toast.success(`${PROVIDER_LABEL[provider.name]} key saved.`);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Panel title={PROVIDER_LABEL[provider.name] ?? provider.name}>
      <div className="space-y-5">
        <Field label="API key">
          {provider.key_from_env ? (
            <span className="text-sm text-muted-foreground">
              Supplied by <code>{provider.name.toUpperCase()}_API_KEY</code>.
            </span>
          ) : (
            <>
              <Input
                type="password"
                className="w-72"
                placeholder="****"
                value={key}
                onChange={(event) => setKey(event.target.value)}
              />
              <Button onClick={saveKey} disabled={saving || !key}>
                {saving ? <Loader2 className="animate-spin" /> : null}
                {provider.has_api_key ? "Replace" : "Save"}
              </Button>
              {provider.has_api_key && (
                <span className="text-xs text-muted-foreground">A key is already saved.</span>
              )}
            </>
          )}
        </Field>

        <Field label="Model" hint="Listed by the provider itself, so a typo cannot reach a render.">
          {models ? (
            <Select
              value={provider.model}
              onValueChange={(next) => save({ [`${provider.name}_model`]: next })}
            >
              <SelectTrigger className="w-72">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {models.some((model) => model.id === provider.model) ? null : (
                  <SelectItem value={provider.model}>{provider.model} (not in the list)</SelectItem>
                )}
                {models.map((model) => (
                  <SelectItem key={model.id} value={model.id}>
                    {model.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : (
            <Input
              className="w-72"
              placeholder="e.g. claude-sonnet-5-5"
              defaultValue={provider.model}
              onBlur={(event) =>
                event.target.value !== provider.model &&
                save({ [`${provider.name}_model`]: event.target.value })
              }
            />
          )}

          <Button variant="outline" size="sm" onClick={loadModels} disabled={loading}>
            {loading ? <Loader2 className="animate-spin" /> : <RefreshCw />}
            {models ? "Refresh" : "List models"}
          </Button>
        </Field>

        {error && <Notice tone="destructive">{error}</Notice>}
        {models && models.length === 0 && (
          <Notice tone="warning">The provider returned no usable chat models for this key.</Notice>
        )}
      </div>
    </Panel>
  );
}

/* ------------------------------------------------------------------ boards -- */

const boardSchema = z.object({
  source: z.enum(["greenhouse", "lever"]),
  token: z.string().trim().min(1, "The company nickname from its board URL."),
});
type BoardForm = z.infer<typeof boardSchema>;

function Boards() {
  const [boards, setBoards] = useState<Board[]>([]);
  const [error, setError] = useState("");

  const form = useForm<BoardForm>({
    resolver: zodResolver(boardSchema),
    defaultValues: { source: "greenhouse", token: "" },
  });

  const load = () => api.get<Board[]>("/settings/boards").then(setBoards);
  useEffect(() => {
    load();
  }, []);

  const submit = form.handleSubmit(async (values) => {
    setError("");
    try {
      await api.post<Board>("/settings/boards", values);
      form.reset({ source: values.source, token: "" });
      await load();
      toast.success(`Added ${values.source}/${values.token}.`);
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "Could not add that board.");
    }
  });

  return (
    <Panel
      title="Boards"
      hint={
        <>
          A token is the company nickname in its board URL —{" "}
          <code>job-boards.greenhouse.io/stripe</code> is <code>stripe</code>. Neither Greenhouse
          nor Lever publishes a directory, so this list is curated by hand.
        </>
      }
    >
      <form onSubmit={submit} className="flex flex-wrap gap-2">
        <Controller
          control={form.control}
          name="source"
          render={({ field }) => (
            <Select value={field.value} onValueChange={field.onChange}>
              <SelectTrigger className="w-40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="greenhouse">greenhouse</SelectItem>
                <SelectItem value="lever">lever</SelectItem>
              </SelectContent>
            </Select>
          )}
        />
        <Controller
          control={form.control}
          name="token"
          render={({ field }) => (
            <Input className="w-56" placeholder="Nickname, e.g. stripe" {...field} />
          )}
        />
        <Button type="submit" disabled={form.formState.isSubmitting}>
          Add
        </Button>
      </form>

      {form.formState.errors.token && (
        <p className="mt-2 text-sm text-destructive">{form.formState.errors.token.message}</p>
      )}
      {error && (
        <div className="mt-3">
          <Notice tone="destructive">{error}</Notice>
        </div>
      )}

      <ul className="mt-4 divide-y divide-border">
        {boards.map((board) => (
          <li key={board.id} className="flex items-center gap-3 py-2.5 text-sm">
            <span className="w-24 shrink-0 text-muted-foreground">{board.source}</span>
            <span className={board.active ? "font-medium" : "text-muted-foreground line-through"}>
              {board.token}
            </span>
            <span className="flex-1 truncate text-xs">
              {board.last_error ? (
                <span className="text-destructive">{board.last_error}</span>
              ) : board.last_job_count !== null ? (
                <span className="text-muted-foreground">{board.last_job_count} jobs</span>
              ) : (
                <span className="text-muted-foreground opacity-60">not polled yet</span>
              )}
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={async () => {
                await api.patch(`/settings/boards/${board.id}`, { active: !board.active });
                await load();
              }}
            >
              {board.active ? "Disable" : "Enable"}
            </Button>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

/* --------------------------------------------------------------- templates -- */

function Templates() {
  const [templates, setTemplates] = useState<CvTemplate[]>([]);
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);

  const load = () => api.get<CvTemplate[]>("/templates").then(setTemplates);
  useEffect(() => {
    load();
  }, []);

  async function importZip() {
    const file = fileInput.current?.files?.[0];
    if (!file || !name) return;

    setError("");
    const body = new FormData();
    body.append("name", name);
    body.append("file", file);

    const response = await fetch("/api/templates/import", { method: "POST", body });
    if (!response.ok) {
      const detail = await response.json().catch(() => ({}));
      setError(typeof detail.detail === "string" ? detail.detail : "Import failed.");
      return;
    }

    setName("");
    if (fileInput.current) fileInput.current.value = "";
    await load();
    toast.success("Template imported.");
  }

  return (
    <Panel title="CV templates">
      <ul className="divide-y divide-border">
        {templates.map((template) => (
          <li key={template.name} className="flex flex-wrap items-center gap-3 py-2.5 text-sm">
            <span className="w-40 shrink-0 font-medium">{template.name}</span>
            <span className="flex-1 text-xs text-muted-foreground">
              {template.label}
              {template.builtin ? " — ships with the app, editable" : " — imported, read-only"}
              {template.modified_on_disk && (
                <span className="ml-2 text-warning">changed on disk since import</span>
              )}
            </span>
            <Button
              variant="link"
              size="sm"
              onClick={() => {
                fetch(`/api/templates/${template.name}/preview`, { method: "POST" })
                  .then(async (response) =>
                    response.ok
                      ? window.open(URL.createObjectURL(await response.blob()), "_blank")
                      : setError(
                          (await response.json().catch(() => ({}))).detail?.message ??
                            "Preview failed.",
                        ),
                  )
                  .catch(() => setError("Preview failed."));
              }}
            >
              Preview
            </Button>
            {template.removable && (
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={`Remove ${template.name}`}
                className="text-muted-foreground hover:text-destructive"
                onClick={async () => {
                  await fetch(`/api/templates/${template.name}`, { method: "DELETE" });
                  await load();
                }}
              >
                <Trash2 />
              </Button>
            )}
          </li>
        ))}
      </ul>

      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border pt-4">
        <Input
          className="w-56"
          placeholder="Name it, e.g. my-barista-cv"
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
        <input ref={fileInput} type="file" accept=".zip" className="text-sm" />
        <Button onClick={importZip} disabled={!name}>
          Import ZIP
        </Button>
      </div>

      {error && (
        <div className="mt-3">
          <Notice tone="destructive">{error}</Notice>
        </div>
      )}

      <p className="mt-3 text-xs text-muted-foreground">
        An imported template is immutable: remove and re-import to change one. A template is
        executable code — it cannot run shell commands, but it can read files this app can reach.
        Import templates you wrote or have read.
      </p>
    </Panel>
  );
}

/* ---------------------------------------------------------------- activity -- */

/** Scrape history. It lived on the Applications screen, where it had nothing to
 *  do with the applications above it: a run log is a fact about the machine, not
 *  about the hunt. */
function Activity() {
  const [runs, setRuns] = useState<ScrapeRun[] | null>(null);
  const [busy, setBusy] = useState(false);

  const load = () => api.get<ScrapeRun[]>("/settings/runs").then(setRuns);
  useEffect(() => {
    load();
  }, []);

  async function scrapeNow() {
    setBusy(true);
    const running = toast.loading("Polling every active board…");
    try {
      const run = await api.post<ScrapeRun>("/settings/scrape");
      toast.success(`${run.boards} boards, ${run.jobs_found} jobs seen, ${run.jobs_new} new`, {
        id: running,
        description: run.error ?? undefined,
      });
      await load();
    } catch (problem) {
      toast.error(problem instanceof Error ? problem.message : "Scrape failed.", { id: running });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Panel
      title="Scrape history"
      hint="Every poll of every board, newest first. The last 30."
      actions={
        <Button onClick={scrapeNow} disabled={busy}>
          {busy ? <Loader2 className="animate-spin" /> : <RefreshCw />}
          Scrape now
        </Button>
      }
    >
      {runs === null ? (
        <Skeleton className="h-24 w-full" />
      ) : runs.length === 0 ? (
        <EmptyState title="No scrape has run yet." />
      ) : (
        <ul className="divide-y divide-border text-sm">
          {runs.map((run) => (
            <li key={run.id} className="flex flex-wrap items-center gap-3 py-2.5">
              <time
                className="w-44 shrink-0 text-muted-foreground tabular-nums"
                dateTime={run.started_at}
              >
                {new Date(run.started_at).toLocaleString()}
              </time>
              <span className="flex-1 tabular-nums">
                {run.boards} boards · {run.jobs_found} seen ·{" "}
                <span className={run.jobs_new ? "font-medium" : ""}>{run.jobs_new} new</span>
                {run.applied ? ` · ${run.applied} applied` : ""}
              </span>
              {run.error && <span className="truncate text-xs text-destructive">{run.error}</span>}
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
