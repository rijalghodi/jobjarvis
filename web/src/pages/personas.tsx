import { Copy, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";

import { useDeletePersona, usePersonas } from "@/api/personas";
import { Notice } from "@/components/notice";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardFooter } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { PageLayout } from "@/layouts/page-layout";
import { initials } from "@/lib/initials";
import { personaLabel } from "@/lib/persona-label";
import type { Persona } from "@/types";

export function Personas() {
  const { data: personas = [], isLoading } = usePersonas();
  const deletePersona = useDeletePersona();
  const [problem, setProblem] = useState("");

  if (isLoading) return <Skeleton className="h-40 w-full rounded-xl" />;

  async function remove(persona: Persona) {
    setProblem("");
    try {
      await deletePersona.mutateAsync(persona.id);
    } catch (error) {
      setProblem(error instanceof Error ? error.message : "Could not remove that persona.");
    }
  }

  return (
    <PageLayout
      title="Personas"
      description="One job hunt each: its own preferences, resume, answer bank and applications. Open one to edit it."
      actions={
        <Link to="/onboarding" className={buttonVariants({ size: "lg" })}>
          <Plus /> New persona
        </Link>
      }
    >
      {problem && <Notice tone="destructive">{problem}</Notice>}

      <ul className="grid gap-3 sm:grid-cols-2">
        {personas.map((persona) => (
          <PersonaCard key={persona.id} persona={persona} onRemove={() => remove(persona)} />
        ))}
      </ul>
    </PageLayout>
  );
}

/** "remote or on-site (Jakarta)" — the two offers as one phrase. */
function whereLabel(persona: Persona): string | null {
  const places = (names: string[]) => (names.length ? ` (${names.slice(0, 2).join(", ")})` : "");

  const offers = [
    persona.remote_enabled ? `remote${places(persona.location_remote)}` : null,
    persona.onsite_enabled ? `on-site${places(persona.location_onsite)}` : null,
  ].filter(Boolean);

  return offers.length ? offers.join(" or ") : null;
}

function PersonaCard({ persona, onRemove }: { persona: Persona; onRemove: () => void }) {
  const label = personaLabel(persona);
  const profile = [
    persona.role_keywords.length ? persona.role_keywords.slice(0, 3).join(", ") : null,
    persona.seniority.length ? persona.seniority.join("/") : null,
    whereLabel(persona),
    persona.salary_floor_yearly
      ? `${persona.currency} ${persona.salary_floor_yearly.toLocaleString()}/yr+`
      : null,
    persona.salary_floor_hourly
      ? `${persona.currency} ${persona.salary_floor_hourly.toLocaleString()}/hr+`
      : null,
  ].filter(Boolean);

  return (
    <li>
      <Card className="h-full transition hover:ring-2 hover:ring-primary/30">
        <CardContent>
          <Link to={`/personas/${persona.id}`} className="flex w-full items-start gap-3 text-left">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/15 text-sm font-semibold text-primary">
              {initials(label)}
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-2">
                <span className="truncate font-medium">{label}</span>
              </span>
              <span className="mt-0.5 block text-sm text-muted-foreground">
                {profile.length ? profile.join(" · ") : "No preferences set yet"}
              </span>
              {persona.auto_apply && (
                <Badge className="mt-2 bg-warning/15 text-warning">
                  auto apply above {persona.auto_min_score}
                </Badge>
              )}
            </span>
          </Link>
        </CardContent>

        <CardFooter className="gap-2">
          <Button variant="ghost" size="sm" asChild>
            <Link to={`/onboarding?clone=${persona.id}`}>
              <Copy /> Clone
            </Link>
          </Button>
          <span className="flex-1" />

          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={`Remove ${label}`}
                className="text-muted-foreground hover:text-destructive"
              >
                <Trash2 />
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Remove {label}?</AlertDialogTitle>
                <AlertDialogDescription>
                  Its resume history and answer bank go with it. A persona that already has
                  applications cannot be removed at all.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Keep it</AlertDialogCancel>
                <AlertDialogAction onClick={onRemove}>Remove</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </CardFooter>
      </Card>
    </li>
  );
}
