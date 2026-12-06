import { CheckCircle2, FileUp, Loader2 } from "lucide-react";
import { useRef, useState } from "react";

import { Notice } from "@/components/notice";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import type { ExtractedResume } from "@/types";

export function ResumePdfUpload({
  onExtracted,
  compact = false,
  label = "Import existing resume (PDF)",
  hint = "Upload a PDF resume to extract your details and pre-fill the fields. You can edit everything before saving.",
}: {
  onExtracted: (result: ExtractedResume, filename: string) => void;
  compact?: boolean;
  label?: string;
  hint?: string;
}) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [busy, setBusy] = useState(false);
  const [fileName, setFileName] = useState("");
  const [usedLlm, setUsedLlm] = useState<boolean | null>(null);
  const [error, setError] = useState("");

  async function handleFile(file: File | undefined) {
    if (!file) return;
    setError("");
    setBusy(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const result = await api.upload<ExtractedResume>("/personas/extract-resume", formData);
      setFileName(file.name);
      setUsedLlm(result.used_llm);
      onExtracted(result, file.name);
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "Could not extract that PDF.");
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  const fileInput = (
    <input
      ref={inputRef}
      type="file"
      accept=".pdf,application/pdf"
      className="hidden"
      onChange={(event) => handleFile(event.target.files?.[0])}
    />
  );

  if (compact) {
    return (
      <div className="flex flex-col items-end gap-1.5">
        {fileInput}
        <Button
          type="button"
          variant="outline"
          disabled={busy}
          onClick={() => inputRef.current?.click()}
        >
          {busy ? <Loader2 className="animate-spin" /> : <FileUp />}
          {busy ? "Extracting resume…" : label}
        </Button>
        {error && <p className="text-xs text-destructive">{error}</p>}
      </div>
    );
  }

  return (
    <div className="space-y-3 rounded-xl border border-dashed border-border bg-muted/30 p-4">
      {fileInput}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 flex-1 space-y-1">
          <p className="text-sm font-medium">{label}</p>
          <p className="text-xs text-muted-foreground">{hint}</p>
        </div>
        <Button
          type="button"
          variant="outline"
          disabled={busy}
          onClick={() => inputRef.current?.click()}
        >
          {busy ? <Loader2 className="animate-spin" /> : <FileUp />}
          {busy ? "Extracting…" : fileName ? "Replace PDF" : "Upload PDF"}
        </Button>
      </div>

      {fileName && !error && (
        <p className="flex items-center gap-1.5 text-xs text-success">
          <CheckCircle2 className="size-3.5 shrink-0" />
          <span>
            Extracted from <strong>{fileName}</strong>
            {usedLlm === false &&
              " (basic parser — connect a model in Settings for richer extraction)"}
            . Review and edit any field below.
          </span>
        </p>
      )}

      {error && <Notice tone="destructive">{error}</Notice>}
    </div>
  );
}
