import { Check, Copy, Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";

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
import { usePersonas } from "@/hooks/use-persona";
import { PageLayout } from "@/layouts/page-layout";
import { api } from "@/lib/api";
import { initials } from "@/lib/initials";
import { cn } from "@/lib/utils";
import type { Persona } from "@/types";

export function Personas() {
  const { personas, selected, select, refresh, loading } = usePersonas();
  const navigate = useNavigate();
  const [problem, setProblem] = useState("");

  if (loading) return <Skeleton className="h-40 w-full rounded-xl" />;

  async function remove(persona: Persona) {
    setProblem("");
    try {
      await api.delete(`/personas/${persona.id}`);
      await refresh();
    } catch (error) {
      setProblem(error instanceof Error ? error.message : "Could not remove that persona.");
    }
  }

  return (
    <PageLayout
      title="Switch persona"
      description="One job hunt each: its own preferences, CV, answer bank and applications."
      actions={
        <Link to="/onboarding" className={buttonVariants({ size: "lg" })}>
          <Plus /> New persona
        </Link>
      }
    >
      {problem && <Notice tone="destructive">{problem}</Notice>}

      <ul className="grid gap-3 sm:grid-cols-2">
        {personas.map((persona) => (
          <PersonaCard
            key={persona.id}
            persona={persona}
            active={persona.id === selected?.id}
            onSelect={() => {
              select(persona.id);
              navigate("/jobs");
            }}
            onRemove={() => remove(persona)}
          />
        ))}
      </ul>
    </PageLayout>
  );
}

function PersonaCard({
  persona,
  active,
  onSelect,
  onRemove,
}: {
  persona: Persona;
  active: boolean;
  onSelect: () => void;
  onRemove: () => void;
}) {
  const profile = [
    persona.role_keywords.length ? persona.role_keywords.slice(0, 3).join(", ") : null,
    persona.seniority.length ? persona.seniority.join("/") : null,
    persona.remote_only ? "remote only" : persona.locations.slice(0, 2).join(", ") || null,
    persona.salary_floor ? `${persona.currency} ${persona.salary_floor.toLocaleString()}+` : null,
  ].filter(Boolean);

  return (
    <li>
      <Card className={cn("h-full", active && "ring-2 ring-primary/40")}>
        <CardContent>
          <button
            type="button"
            onClick={onSelect}
            className="flex w-full items-start gap-3 text-left"
          >
            <span
              className={cn(
                "flex size-10 shrink-0 items-center justify-center rounded-full text-sm font-semibold",
                active ? "bg-primary/20 text-primary" : "bg-muted text-muted-foreground",
              )}
            >
              {initials(persona.name)}
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-2">
                <span className="truncate font-medium">{persona.name}</span>
                {active && <Check className="size-4 shrink-0 text-primary" />}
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
          </button>
        </CardContent>

        <CardFooter className="gap-2">
          <Link
            to={`/personas/${persona.id}`}
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            <Pencil /> Edit
          </Link>
          <Link
            to={`/onboarding?clone=${persona.id}`}
            className={buttonVariants({ variant: "ghost", size: "sm" })}
          >
            <Copy /> Clone
          </Link>
          <span className="flex-1" />
          {!active && (
            <Button variant="secondary" size="sm" onClick={onSelect}>
              Use this
            </Button>
          )}

          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={`Remove ${persona.name}`}
                className="text-muted-foreground hover:text-destructive"
              >
                <Trash2 />
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Remove {persona.name}?</AlertDialogTitle>
                <AlertDialogDescription>
                  Its CV history and answer bank go with it. A persona that already has applications
                  cannot be removed at all.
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
