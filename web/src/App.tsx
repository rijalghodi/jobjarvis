import { Briefcase, FileText, Settings as SettingsIcon, UserRound } from 'lucide-react';
import { NavLink, Route, Routes } from 'react-router-dom';

import { Applications } from '@/pages/applications';
import { JobDetail } from '@/pages/job-detail';
import { Jobs } from '@/pages/jobs';
import { Personas } from '@/pages/personas';
import { Review } from '@/pages/review';
import { Settings } from '@/pages/settings';

const NAV = [
  { to: '/jobs', label: 'Jobs', icon: Briefcase },
  { to: '/applications', label: 'Applications', icon: FileText },
  { to: '/personas', label: 'Personas', icon: UserRound },
  { to: '/settings', label: 'Settings', icon: SettingsIcon },
];

export function App() {
  return (
    <div className="min-h-screen bg-neutral-50 text-neutral-900">
      <header className="border-b border-neutral-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center gap-6 px-6 py-3">
          <span className="font-semibold tracking-tight">JobJarvis</span>
          <nav className="flex items-center gap-1">
            {NAV.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                className={({ isActive }) =>
                  `flex items-center gap-2 rounded-md px-3 py-1.5 text-sm transition ${
                    isActive
                      ? 'bg-neutral-900 text-white'
                      : 'text-neutral-600 hover:bg-neutral-100'
                  }`
                }
              >
                <Icon className="size-4" />
                {label}
              </NavLink>
            ))}
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-6 py-8">
        <Routes>
          <Route path="/" element={<Jobs />} />
          <Route path="/jobs" element={<Jobs />} />
          <Route path="/jobs/:jobId" element={<JobDetail />} />
          <Route path="/jobs/:jobId/review" element={<Review />} />
          <Route path="/applications" element={<Applications />} />
          <Route path="/personas" element={<Personas />} />
          <Route path="/settings" element={<Settings />} />
        </Routes>
      </main>
    </div>
  );
}
