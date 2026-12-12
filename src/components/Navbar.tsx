import React from 'react';
import {
  BookOpen,
  CircleDot,
  Home,
  Layers,
  MonitorPlay,
  ScrollText,
  Search,
  Settings,
} from 'lucide-react';
import type { AppRoute } from '../types/pothi';
import { PWAInstallButton } from './PWAInstallButton';

interface NavbarProps {
  currentRoute: AppRoute;
  onNavigate: (route: AppRoute) => void;
  queueCount: number;
  onOpenQueue: () => void;
}

const PRIMARY_NAV_ITEMS: Array<{
  route: AppRoute;
  label: string;
  mobileLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { route: '/', label: 'Home', mobileLabel: 'Home', icon: Home },
  { route: '/pothis', label: 'Pothis', mobileLabel: 'Pothis', icon: ScrollText },
  { route: '/searcher', label: 'Search', mobileLabel: 'Search', icon: Search },
  { route: '/reader', label: 'Paath', mobileLabel: 'Paath', icon: BookOpen },
];

export const Navbar: React.FC<NavbarProps> = ({
  currentRoute,
  onNavigate,
  queueCount,
  onOpenQueue,
}) => {
  const isRouteActive = (route: AppRoute): boolean => {
    if (route === '/pothis' && (currentRoute === '/pothis' || currentRoute === '/gutka')) {
      return true;
    }
    if (route === '/searcher' && (currentRoute === '/searcher' || currentRoute === '/gurbani')) {
      return true;
    }
    if (route === '/reader' && (currentRoute === '/reader' || currentRoute === '/sehaj-paath')) {
      return true;
    }
    return currentRoute === route;
  };

  return (
    <>
      {/* Desktop & Mobile Top Navigation Header */}
      <header className="sticky top-0 z-40 border-b pothi-divider bg-[var(--surface-card)]/95 backdrop-blur-md">
        <div className="mx-auto flex h-12 md:h-16 max-w-7xl items-center justify-between gap-2 lg:gap-6 px-3 sm:px-6 lg:px-8">
          {/* Left: Brand Title + 4 Primary Nav Links on Desktop */}
          <div className="flex items-center gap-6 lg:gap-8 min-w-0">
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/');
              }}
              className="font-display text-base sm:text-lg md:text-xl font-semibold tracking-tight text-[var(--ink-primary)] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--accent-gold)]"
            >
              <span className="sm:hidden">Tatkhalsa Pothi</span>
              <span className="hidden sm:inline">Tatkhalsa Pothi Sahib</span>
            </a>

            <nav
              aria-label="Primary navigation"
              className="hidden md:flex items-center gap-5 lg:gap-6"
            >
              {PRIMARY_NAV_ITEMS.map((item) => {
                const active = isRouteActive(item.route);
                return (
                  <a
                    key={item.route}
                    href={item.route}
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigate(item.route);
                    }}
                    aria-current={active ? 'page' : undefined}
                    className={`relative py-2 text-sm font-medium whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--accent-gold)] ${
                      active
                        ? 'text-[var(--ink-primary)]'
                        : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
                    }`}
                  >
                    {item.label}
                    {active && (
                      <span
                        aria-hidden="true"
                        className="absolute inset-x-0 -bottom-[17px] h-[2px] bg-[var(--accent-gold)]"
                      />
                    )}
                  </a>
                );
              })}
            </nav>
          </div>

          {/* Right: Compact Utilities (Mobile < 640px: ONLY Simran, Queue, Settings) */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <div className="hidden sm:block">
              <PWAInstallButton />
            </div>

            <button
              type="button"
              onClick={() => onNavigate('/simran')}
              aria-current={currentRoute === '/simran' ? 'page' : undefined}
              aria-label="Simran Counter"
              title="Simran Counter"
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg border px-2 sm:px-2.5 py-2 text-xs font-medium whitespace-nowrap shrink-0 min-h-[38px] md:min-h-[40px] min-w-[38px] md:min-w-[40px] cursor-pointer ${
                currentRoute === '/simran'
                  ? 'border-[var(--accent-gold)] bg-[var(--accent-gold-soft)] text-[var(--ink-primary)]'
                  : 'pothi-divider text-[var(--ink-secondary)] hover:border-[var(--accent-gold)] hover:text-[var(--ink-primary)]'
              }`}
            >
              <CircleDot className="h-4 w-4 text-[var(--accent-gold)] shrink-0" aria-hidden="true" />
              <span className="hidden lg:inline">Simran</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('/pothi-present')}
              aria-label="Presenter Mode"
              title="Presenter Mode"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border pothi-divider px-2.5 py-2 text-xs font-medium text-[var(--ink-secondary)] hover:border-[var(--accent-gold)] hover:text-[var(--ink-primary)] whitespace-nowrap shrink-0 min-h-[38px] md:min-h-[40px] cursor-pointer"
            >
              <MonitorPlay className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="hidden lg:inline">Presenter</span>
            </button>

            <button
              type="button"
              data-testid="navbar-queue-btn"
              onClick={onOpenQueue}
              aria-label={`Open Shabad Queue (${queueCount} queued)`}
              className="inline-flex items-center gap-1 sm:gap-1.5 rounded-lg bg-[var(--accent-navy)] px-2.5 sm:px-3 py-2 text-xs sm:text-sm font-medium text-white dark:text-[#0B1220] hover:bg-[var(--accent-navy-hover)] whitespace-nowrap shrink-0 min-h-[38px] md:min-h-[40px] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-gold)]"
            >
              <Layers className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">Queue</span>
              <span className="font-mono-nums opacity-90">({queueCount})</span>
            </button>

            <button
              type="button"
              data-testid="navbar-settings-btn"
              onClick={() => onNavigate('/settings')}
              aria-current={currentRoute === '/settings' ? 'page' : undefined}
              aria-label="Settings"
              title="Settings"
              className={`inline-flex items-center justify-center rounded-lg border px-2 sm:px-2.5 py-2 text-xs font-medium shrink-0 min-h-[38px] md:min-h-[40px] min-w-[38px] md:min-w-[40px] cursor-pointer ${
                currentRoute === '/settings'
                  ? 'border-[var(--accent-gold)] bg-[var(--accent-gold-soft)] text-[var(--ink-primary)]'
                  : 'pothi-divider text-[var(--ink-secondary)] hover:border-[var(--accent-gold)] hover:text-[var(--ink-primary)]'
              }`}
            >
              <Settings className="h-4 w-4 shrink-0" aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Bottom Thumb-Zone Navigation Bar — Strictly 4 Primary Tabs */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 border-t pothi-divider bg-[var(--surface-card)]/95 backdrop-blur-md"
      >
        <div className="grid grid-cols-4 h-14 items-center px-2">
          {PRIMARY_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isRouteActive(item.route);
            return (
              <button
                key={item.route}
                type="button"
                onClick={() => onNavigate(item.route)}
                aria-current={active ? 'page' : undefined}
                className={`flex flex-col items-center justify-center min-h-[44px] py-1 cursor-pointer ${
                  active
                    ? 'text-[var(--accent-gold)] font-semibold'
                    : 'text-[var(--ink-muted)]'
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                <span className="mt-1 text-[11px] leading-none whitespace-nowrap">
                  {item.mobileLabel}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
};
