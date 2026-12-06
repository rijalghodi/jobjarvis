import { ArrowLeft } from "lucide-react";
import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { toast } from "sonner";

import { usePersona } from "@/api/personas";
import { PersonaAnswersPanel } from "@/components/persona/persona-answers-panel";
import { PersonaAutoForm } from "@/components/persona/persona-auto-form";
import { PersonaPreferencesForm } from "@/components/persona/persona-preferences-form";
import { PersonaResumeForm } from "@/components/persona/persona-resume-form";
import { PersonaScreeningForm } from "@/components/persona/persona-screening-form";
import { ResumePdfUpload } from "@/components/resume-pdf-upload";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PageLayout } from "@/layouts/page-layout";
import type { ExtractedResume, ImportedResume } from "@/types";

export function PersonaEdit({ backTo }: { backTo?: string } = {}) {
  const params = useParams();
  const personaId = Number(params.personaId);
  const { data: persona, isLoading } = usePersona(personaId);
  const [imported, setImported] = useState<ImportedResume | null>(null);

  function handleImported(data: ExtractedResume, filename: string) {
    setImported({ data, filename, importedAt: Date.now() });
    toast.success("Resume extracted — review and edit the fields, then save.");
  }

  if (isLoading || !persona) return <Skeleton className="h-64 w-full rounded-xl" />;

  return (
    <div className="space-y-4">
      {backTo && (
        <Link
          to={backTo}
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition hover:text-foreground"
        >
          <ArrowLeft className="size-4" /> All personas
        </Link>
      )}

      <PageLayout
        title={persona.name}
        description="Each tab saves on its own."
        actions={
          <ResumePdfUpload
            compact
            label="Import resume (PDF)"
            onExtracted={handleImported}
          />
        }
      >
        <Tabs defaultValue="preferences">
          <TabsList variant="line">
            <TabsTrigger value="preferences">Preferences</TabsTrigger>
            <TabsTrigger value="resume">Resume</TabsTrigger>
            <TabsTrigger value="screening">Screening</TabsTrigger>
            <TabsTrigger value="answers">Answers</TabsTrigger>
            <TabsTrigger value="auto">Auto mode</TabsTrigger>
          </TabsList>

          <TabsContent value="preferences" className="mt-6">
            <PersonaPreferencesForm persona={persona} imported={imported} />
          </TabsContent>
          <TabsContent value="resume" className="mt-6">
            <PersonaResumeForm
              personaId={personaId}
              imported={imported}
              onImported={handleImported}
            />
          </TabsContent>
          <TabsContent value="screening" className="mt-6">
            <PersonaScreeningForm persona={persona} imported={imported} />
          </TabsContent>
          <TabsContent value="answers" className="mt-6">
            <PersonaAnswersPanel personaId={personaId} />
          </TabsContent>
          <TabsContent value="auto" className="mt-6">
            <PersonaAutoForm persona={persona} />
          </TabsContent>
        </Tabs>
      </PageLayout>
    </div>
  );
}
