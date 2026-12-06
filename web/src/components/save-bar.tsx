import { Loader2, Save } from "lucide-react";
import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";

export function SaveBar({
  dirty,
  saving,
  label = "Save changes",
  extra,
  allowCleanSubmit = false,
}: {
  dirty: boolean;
  saving: boolean;
  label?: string;
  extra?: ReactNode;
  allowCleanSubmit?: boolean;
}) {
  const disabled = saving || (!dirty && !allowCleanSubmit);

  return (
    <div className="sticky bottom-4 flex flex-wrap items-center gap-3 rounded-xl bg-card/90 p-3 ring-1 ring-foreground/10 backdrop-blur">
      {extra}
      <Button type="submit" disabled={disabled}>
        {saving ? <Loader2 className="animate-spin" /> : <Save />} {label}
      </Button>
      <span className="text-sm text-muted-foreground">
        {dirty ? "Unsaved changes." : "Everything is saved."}
      </span>
    </div>
  );
}
