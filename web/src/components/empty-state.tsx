import type { ReactNode } from "react";

/** Nothing to show, and why. */
export function EmptyState({ title, children }: { title?: ReactNode; children?: ReactNode }) {
  return (
    <div className="rounded-xl border border-dashed border-border bg-card/50 p-10 text-center text-sm text-muted-foreground">
      {title && <p className="font-medium text-foreground">{title}</p>}
      {children && <div className={title ? "mt-2" : ""}>{children}</div>}
    </div>
  );
}
