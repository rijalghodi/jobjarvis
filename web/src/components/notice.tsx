import type { ReactNode } from "react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { cn } from "@/lib/utils";

/** A message about the screen's own state: why it is empty, what it refused.
 *
 * Composes the shadcn Alert and adds the one tone it does not ship — warning —
 * rather than editing the component itself.
 */
export function Notice({
  tone = "default",
  title,
  icon,
  children,
  className,
}: {
  tone?: "default" | "warning" | "destructive";
  title?: ReactNode;
  icon?: ReactNode;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <Alert
      variant={tone === "destructive" ? "destructive" : "default"}
      className={cn(
        tone === "warning" && "border-warning/30 bg-warning/10 text-warning",
        tone === "destructive" && "border-destructive/30 bg-destructive/10",
        className,
      )}
    >
      {icon}
      {title && <AlertTitle className="line-clamp-none">{title}</AlertTitle>}
      {children && (
        <AlertDescription className={cn(tone === "warning" && "text-warning/90")}>
          {children}
        </AlertDescription>
      )}
    </Alert>
  );
}
