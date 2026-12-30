import React, { useState } from 'react';
import {
  Activity,
  BarChart3,
  BookOpen,
  Compass,
  Crosshair,
  FlaskConical,
  Home,
  Info,
  Layers,
  Menu,
  ShieldAlert,
  Sparkles,
  UploadCloud,
  X,
} from 'lucide-react';
import { RESEARCH_DISCLAIMER } from '../data/researchData';
import type { HealthResponse, PageId } from '../types/api';

interface NavItem {
  id: PageId;
  label: string;
  group: 'Platform' | 'Analysis Views' | 'Research';
  icon: React.ComponentType<{ className?: string }>;
  requiresResult?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'landing', label: 'Home', group: 'Platform', icon: Home },
  { id: 'overview', label: 'Research Overview', group: 'Platform', icon: Compass },
  { id: 'analyze', label: 'Analysis Workspace', group: 'Platform', icon: UploadCloud },
  { id: 'landmarks', label: 'Landmark Viewer', group: 'Analysis Views', icon: Crosshair, requiresResult: true },
  { id: 'reliability', label: 'Reliability Dashboard', group: 'Analysis Views', icon: ShieldAlert, requiresResult: true },
  { id: 'geometry', label: 'Geometry Consistency', group: 'Analysis Views', icon: Layers, requiresResult: true },
  { id: 'quality', label: 'Image Quality', group: 'Analysis Views', icon: Sparkles, requiresResult: true },
  { id: 'experimental', label: 'Experimental Cell98', group: 'Analysis Views', icon: FlaskConical, requiresResult: true },
  { id: 'methodology', label: 'Methodology', group: 'Research', icon: Activity },
  { id: 'results', label: 'Results & Performance', group: 'Research', icon: BarChart3 },
  { id: 'about', label: 'About & Limitations', group: 'Research', icon: BookOpen },
];

interface Props {
  activePage: PageId;
  onNavigate: (page: PageId) => void;
  hasResult: boolean;
  health: HealthResponse | null;
  children: React.ReactNode;
}

export function Layout({ activePage, onNavigate, hasResult, health, children }: Props) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const isLanding = activePage === 'landing';

  const handleNav = (id: PageId) => {
    onNavigate(id);
    setMobileOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const apiBadge = health ? (
    health.status === 'ok' ? (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-50 px-2.5 py-1 text-[11px] font-semibold text-teal-700 border border-teal-200/80">
        <span className="h-1.5 w-1.5 rounded-full bg-teal-500" />
        API Ready
      </span>
    ) : (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-700 border border-amber-200/80">
        <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
        API Degraded
      </span>
    )
  ) : (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600 border border-slate-200">
      <span className="h-1.5 w-1.5 rounded-full bg-slate-400" />
      Backend Offline
    </span>
  );

  const Wordmark = (
    <button
      type="button"
      onClick={() => handleNav('landing')}
      className="flex items-center gap-2.5 text-left group"
    >
      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-navy-800 text-teal-300 shadow-sm transition-colors group-hover:bg-navy-900">
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.9">
          <circle cx="12" cy="12" r="8.5" strokeOpacity="0.45" />
          <path d="M12 3.5v3M12 17.5v3M3.5 12h3M17.5 12h3" strokeLinecap="round" />
          <circle cx="12" cy="12" r="2.2" fill="currentColor" stroke="none" />
          <circle cx="15.5" cy="9" r="1.2" fill="currentColor" stroke="none" opacity="0.7" />
        </svg>
      </div>
      <div className="leading-tight">
        <div className="text-sm font-bold tracking-tight text-navy-900">
          CephAI<span className="text-teal-600">-Reliable</span>
        </div>
        <div className="text-[10px] font-medium uppercase tracking-wider text-slate-500">
          Research Platform
        </div>
      </div>
    </button>
  );

  const groupedNav = (['Platform', 'Analysis Views', 'Research'] as const).map((group) => ({
    group,
    items: NAV_ITEMS.filter((item) => item.group === group),
  }));

  return (
    <div className="min-h-screen flex flex-col bg-[#f6f8fb]">
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            {!isLanding && (
              <button
                type="button"
                aria-label="Open navigation menu"
                onClick={() => setMobileOpen(true)}
                className="inline-flex lg:hidden h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50"
              >
                <Menu className="h-5 w-5" />
              </button>
            )}
            {Wordmark}
          </div>

          {/* Primary desktop links */}
          <nav className="hidden md:flex items-center gap-1" aria-label="Primary navigation">
            {(
              [
                ['landing', 'Home'],
                ['overview', 'Overview'],
                ['analyze', 'Analyze'],
                ['methodology', 'Methodology'],
                ['results', 'Results'],
                ['about', 'About'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => handleNav(id)}
                className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                  activePage === id
                    ? 'bg-navy-50 text-navy-900 font-semibold'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-navy-900'
                }`}
              >
                {label}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-3">
            <div className="hidden sm:block">{apiBadge}</div>
            {isLanding ? (
              <button
                type="button"
                onClick={() => handleNav('analyze')}
                className="btn-primary py-2 px-4 text-xs sm:text-sm"
              >
                Start Analysis
              </button>
            ) : (
              <button
                type="button"
                onClick={() => handleNav('analyze')}
                className="hidden sm:inline-flex btn-teal py-2 px-3.5 text-xs"
              >
                <UploadCloud className="h-3.5 w-3.5" />
                New Upload
              </button>
            )}
            {isLanding && (
              <button
                type="button"
                aria-label="Open navigation menu"
                onClick={() => setMobileOpen(true)}
                className="inline-flex md:hidden h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50"
              >
                <Menu className="h-5 w-5" />
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Mobile navigation drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="fixed inset-0 bg-navy-950/40 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="fixed inset-y-0 left-0 flex w-72 flex-col bg-white shadow-2xl">
            <div className="flex h-16 items-center justify-between border-b border-slate-200 px-4">
              {Wordmark}
              <button
                type="button"
                aria-label="Close navigation menu"
                onClick={() => setMobileOpen(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
              {groupedNav.map(({ group, items }) => (
                <div key={group}>
                  <div className="px-3 mb-1.5 text-[10px] font-semibold uppercase tracking-widest text-slate-400">
                    {group}
                  </div>
                  <div className="space-y-0.5">
                    {items.map((item) => {
                      const Icon = item.icon;
                      const isActive = activePage === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => handleNav(item.id)}
                          className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-sm font-medium transition-colors ${
                            isActive
                              ? 'bg-navy-800 text-white'
                              : 'text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          <span className="flex items-center gap-2.5">
                            <Icon className="h-4 w-4 shrink-0" />
                            {item.label}
                          </span>
                          {item.requiresResult && hasResult && (
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${
                                isActive ? 'bg-teal-300' : 'bg-teal-500'
                              }`}
                            />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
            <div className="border-t border-slate-200 p-4">{apiBadge}</div>
          </aside>
        </div>
      )}

      {/* Body */}
      <div className="flex-1 flex mx-auto w-full max-w-[1440px]">
        {!isLanding && (
          <aside className="hidden lg:flex w-64 shrink-0 flex-col border-r border-slate-200/80 bg-white/60 px-3 py-6">
            <div className="space-y-6 sticky top-22">
              {groupedNav.map(({ group, items }) => (
                <div key={group}>
                  <div className="px-3 mb-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">
                    {group}
                  </div>
                  <div className="space-y-0.5">
                    {items.map((item) => {
                      const Icon = item.icon;
                      const isActive = activePage === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => handleNav(item.id)}
                          className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-sm font-medium transition-all ${
                            isActive
                              ? 'bg-navy-800 text-white shadow-sm'
                              : 'text-slate-600 hover:bg-slate-100 hover:text-navy-900'
                          }`}
                        >
                          <span className="flex items-center gap-2.5">
                            <Icon
                              className={`h-4 w-4 shrink-0 ${
                                isActive ? 'text-teal-300' : 'text-slate-400'
                              }`}
                            />
                            {item.label}
                          </span>
                          {item.requiresResult && hasResult && (
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${
                                isActive ? 'bg-teal-300' : 'bg-teal-500'
                              }`}
                              title="Active session data available"
                            />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}

              <div className="mx-1 rounded-xl border border-slate-200/80 bg-navy-50/60 p-3.5 text-xs leading-relaxed text-slate-600">
                <div className="mb-1 flex items-center gap-1.5 font-semibold text-navy-800">
                  <Info className="h-3.5 w-3.5 text-teal-600" />
                  Research Prototype
                </div>
                Not a clinical diagnostic system. Review outputs independently alongside the source radiograph.
              </div>
            </div>
          </aside>
        )}

        <main className={`flex-1 min-w-0 ${isLanding ? '' : 'px-4 py-6 sm:px-6 lg:px-10 lg:py-8'}`}>
          {children}
        </main>
      </div>

      {/* Footer */}
      <footer className="border-t border-slate-200/80 bg-white mt-auto">
        <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs leading-relaxed text-slate-500 max-w-3xl">
            <strong className="font-semibold text-navy-800">Disclaimer:</strong>{' '}
            {RESEARCH_DISCLAIMER}
          </p>
          <div className="text-xs text-slate-400 shrink-0">
            CephAI-Reliable v2 · Pretrained CephTrace v4
          </div>
        </div>
      </footer>
    </div>
  );
}
