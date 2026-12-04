import { Briefcase, FileText, Settings, UserRound } from "lucide-react";
import { motion } from "motion/react";
import type { ReactNode } from "react";
import { NavLink, useLocation } from "react-router-dom";

import { PersonaSwitcher } from "@/components/persona-switcher";
import { ThemeToggle } from "@/components/theme-toggle";
import { cn } from "@/lib/utils";

/** `Persona` here means *this* persona's settings.
 *
 * Switching between personas is the switcher's job, top right; the nav item is
 * for the one thing you do far more often — editing the hunt you are on.
 */
const NAV = [
  { to: "/jobs", label: "Jobs", icon: Briefcase },
  { to: "/applications", label: "Applications", icon: FileText },
  { to: "/my-persona", label: "Persona", icon: UserRound },
  { to: "/settings", label: "Settings", icon: Settings },
];

export function AppLayout({ children, nav = true }: { children: ReactNode; nav?: boolean }) {
  const { pathname } = useLocation();

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Pinned: the persona switcher and the nav are both things you reach for
          mid-scroll, and a 1,500-row list is a long way back to the top. */}
      <header className="sticky top-0 z-40 border-b border-border bg-background/80 backdrop-blur-md supports-[backdrop-filter]:bg-background/70">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-6 px-6">
          <NavLink to="/jobs" className="font-semibold tracking-tight">
            JobJarvis
          </NavLink>

          {nav && (
            <nav className="flex items-center gap-1">
              {NAV.map(({ to, label, icon: Icon }) => (
                <NavLink
                  key={to}
                  to={to}
                  className={({ isActive }) =>
                    cn(
                      "flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm transition",
                      isActive
                        ? "bg-primary/10 text-primary"
                        : "text-muted-foreground hover:bg-muted hover:text-foreground",
                    )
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

      {/* Keyed on the path, so every navigation replays the entrance. A screen
          that snaps into place reads as a reload; a short rise reads as a move. */}
      <main className="mx-auto max-w-6xl px-6 py-8">
        <motion.div
          key={pathname}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, ease: "easeOut" }}
        >
          {children}
        </motion.div>
      </main>
    </div>
  );
}
