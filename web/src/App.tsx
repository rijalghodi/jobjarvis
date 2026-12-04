import { Briefcase, FileText, Settings as SettingsIcon, UserRound } from "lucide-react";
import { NavLink, Navigate, Route, Routes, useLocation } from "react-router-dom";

import { PersonaSwitcher } from "@/components/persona-switcher";
import { ThemeToggle } from "@/components/theme-toggle";
import { PersonaProvider, usePersonas } from "@/lib/use-persona";
import { ThemeProvider } from "@/lib/theme";
import { Applications } from "@/pages/applications";
import { JobDetail } from "@/pages/job-detail";
import { Jobs } from "@/pages/jobs";
import { MyPersona } from "@/pages/my-persona";
import { Onboarding } from "@/pages/onboarding";
import { PersonaEdit } from "@/pages/persona-edit";
import { Personas } from "@/pages/personas";
import { Review } from "@/pages/review";
import { Settings } from "@/pages/settings";

/** `Persona` here means *this* persona's settings.
 *
 * Switching between personas is the switcher's job, top right; the nav item is
 * for the one thing you do far more often — editing the hunt you are on.
 */
const NAV = [
  { to: "/jobs", label: "Jobs", icon: Briefcase },
  { to: "/applications", label: "Applications", icon: FileText },
  { to: "/my-persona", label: "Persona", icon: UserRound },
  { to: "/settings", label: "Settings", icon: SettingsIcon },
];

export function App() {
  return (
    <ThemeProvider>
      <PersonaProvider>
        <Shell />
      </PersonaProvider>
    </ThemeProvider>
  );
}

function Shell() {
  const { personas, loading } = usePersonas();
  const location = useLocation();

  // First run has nothing to show and nothing to score against, so it starts
  // where the decisions are rather than on an empty list.
  const needsOnboarding = !loading && personas.length === 0;
  const onOnboarding = location.pathname === "/onboarding";

  if (needsOnboarding && !onOnboarding) {
    return <Navigate to="/onboarding" replace />;
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Pinned: the persona switcher and the nav are both things you reach for
          mid-scroll, and a 1,500-row list is a long way back to the top. */}
      <header className="sticky top-0 z-40 border-b border-border bg-background/80 backdrop-blur-md supports-[backdrop-filter]:bg-background/70">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-6 px-6">
          <NavLink to="/jobs" className="font-semibold tracking-tight">
            JobJarvis
          </NavLink>

          {!needsOnboarding && (
            <nav className="flex items-center gap-1">
              {NAV.map(({ to, label, icon: Icon }) => (
                <NavLink
                  key={to}
                  to={to}
                  className={({ isActive }) =>
                    `flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm transition ${
                      isActive
                        ? "bg-primary text-primary-foreground"
                        : "text-muted-foreground hover:bg-muted hover:text-foreground"
                    }`
                  }
                >
                  <Icon className="size-4" />
                  <span className="hidden sm:inline">{label}</span>
                </NavLink>
              ))}
            </nav>
          )}

          <span className="flex-1" />
          <ThemeToggle />
          <PersonaSwitcher />
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-8">
        <Routes>
          <Route path="/" element={<Jobs />} />
          <Route path="/onboarding" element={<Onboarding />} />
          <Route path="/jobs" element={<Jobs />} />
          <Route path="/jobs/:jobId" element={<JobDetail />} />
          <Route path="/jobs/:jobId/review" element={<Review />} />
          <Route path="/applications" element={<Applications />} />
          <Route path="/my-persona" element={<MyPersona />} />
          <Route path="/personas" element={<Personas />} />
          <Route path="/personas/:personaId" element={<PersonaEdit />} />
          <Route path="/settings" element={<Settings />} />
        </Routes>
      </main>
    </div>
  );
}
