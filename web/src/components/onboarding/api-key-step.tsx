import { ExternalLink, Loader2 } from "lucide-react";
import { useEffect, useState } from "react";

import { api } from "@/api/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Settings } from "@/types";
import { RadioGroupInput } from "../ui/radio-group-input";

export function ApiKeyStep() {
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

  const active = settings?.providers.find((provider) => provider.name === choice);

  return (
    <div className="space-y-5">
      <div className="rounded-lg border border-border bg-card p-4 text-sm leading-relaxed">
        <p>
          Collecting and scoring jobs needs no key at all — you can skip this and browse straight
          away.
        </p>
        <p className="mt-3">
          A key is needed only for the two writing jobs: <strong>tailoring your resume</strong> to a
          posting and <strong>drafting a cover letter</strong>. You pay the provider directly for
          what you use; there is no JobJarvis account.
        </p>
      </div>

      <RadioGroupInput
        value={choice}
        onChange={(next) => setChoice(next as typeof choice)}
        options={[
          { value: "anthropic", label: "Anthropic", hint: "Claude models" },
          { value: "openai", label: "OpenAI", hint: "GPT models" },
        ]}
        variant="card"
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
          {choice === "anthropic" ? "Get an Anthropic key" : "Get an OpenAI key"}
          <ExternalLink className="size-3.5" />
        </a>

        {active?.key_from_env ? (
          <p className="text-sm text-muted-foreground">
            Already supplied by the <code>{choice.toUpperCase()}_API_KEY</code> environment
            variable.
          </p>
        ) : (
          <div className="flex gap-2">
            <Input
              type="password"
              placeholder="****"
              value={key}
              onChange={(event) => setKey(event.target.value)}
            />
            <Button type="button" variant="outline" onClick={save} disabled={saving || !key}>
              {saving ? <Loader2 className="animate-spin" /> : null}
              Save
            </Button>
          </div>
        )}

        <p className="text-xs text-muted-foreground">
          Stored unencrypted in <code>data/app.db</code> on this machine. That folder is gitignored
          — do not commit it or share it as a backup.
        </p>
      </div>
    </div>
  );
}
