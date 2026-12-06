import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";

import { usePersonas } from "@/api/personas";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeProvider } from "@/contexts/theme";
import { AppLayout } from "@/layouts/app-layout";
import { Applications } from "@/pages/applications";
import { JobDetail } from "@/pages/job-detail";
import { Jobs } from "@/pages/jobs";
import { Onboarding } from "@/pages/onboarding";
import { PersonaEdit } from "@/pages/persona-edit";
import { Personas } from "@/pages/personas";
import { Review } from "@/pages/review";
import { SettingsPage } from "@/pages/settings";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: 1,
    },
  },
});

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <TooltipProvider>
          <Shell />
          <Toaster position="bottom-right" />
        </TooltipProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

function Shell() {
  const { data: personas = [], isLoading } = usePersonas();
  const location = useLocation();

  // First run has nothing to show and nothing to score against, so it starts
  // where the decisions are rather than on an empty list.
  const needsOnboarding = !isLoading && personas.length === 0;
  const onOnboarding = location.pathname === "/onboarding";

  if (needsOnboarding && !onOnboarding) {
    return <Navigate to="/onboarding" replace />;
  }

  return (
    <AppLayout nav={!needsOnboarding}>
      <Routes>
        <Route path="/" element={<Jobs />} />
        <Route path="/onboarding" element={<Onboarding />} />
        <Route path="/jobs" element={<Jobs />} />
        <Route path="/jobs/:jobId" element={<JobDetail />} />
        <Route path="/jobs/:jobId/review" element={<Review />} />
        <Route path="/applications" element={<Applications />} />
        <Route path="/personas" element={<Personas />} />
        <Route
          path="/personas/:personaId"
          element={<PersonaEdit backTo="/personas" />}
        />
        <Route path="/settings" element={<SettingsPage />} />
      </Routes>
    </AppLayout>
  );
}
