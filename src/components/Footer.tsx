import React from 'react';
import type { AppRoute } from '../types/pothi';

interface FooterProps {
  onNavigate: (route: AppRoute) => void;
}

export const Footer: React.FC<FooterProps> = ({ onNavigate }) => {
  return (
    <footer className="mt-16 border-t pothi-divider bg-[var(--surface-card)] pb-20 md:pb-8">
      <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-8 sm:px-6 lg:px-8 lg:flex-row lg:items-center lg:justify-between">
        <div className="space-y-1 shrink-0">
          <p className="font-display text-base font-semibold text-[var(--ink-primary)]">
            Tatkhalsa Pothi Sahib
          </p>
          <p className="text-xs text-[var(--ink-muted)]">
            100% Free Seva by Tatkhalsa Foundation · pothi.tatkhalsa.in · Public-Domain Unicode Gurmukhi
          </p>
        </div>

        <nav
          aria-label="Footer navigation"
          className="flex flex-wrap lg:flex-nowrap items-center gap-x-4 xl:gap-x-5 gap-y-2 text-xs text-[var(--ink-secondary)]"
        >
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="hover:text-[var(--accent-gold)] cursor-pointer whitespace-nowrap"
          >
            Home
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/pothis')}
            className="hover:text-[var(--accent-gold)] cursor-pointer whitespace-nowrap"
          >
            Pothis
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/searcher')}
            className="hover:text-[var(--accent-gold)] cursor-pointer whitespace-nowrap"
          >
            Search
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/reader')}
            className="hover:text-[var(--accent-gold)] cursor-pointer whitespace-nowrap"
          >
            Paath
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/simran')}
            className="hover:text-[var(--accent-gold)] cursor-pointer whitespace-nowrap"
          >
            Simran
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/pothi-present')}
            className="hover:text-[var(--accent-gold)] cursor-pointer whitespace-nowrap"
          >
            Presenter
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/settings')}
            className="hover:text-[var(--accent-gold)] cursor-pointer whitespace-nowrap"
          >
            Settings
          </button>
          <a
            href="https://tatkhalsa.in"
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-[var(--accent-gold)] whitespace-nowrap"
          >
            tatkhalsa.in
          </a>
          <a
            href="https://calendar.tatkhalsa.in"
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-[var(--accent-gold)] whitespace-nowrap"
          >
            calendar.tatkhalsa.in
          </a>
          <a
            href="https://komjot.com"
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-[var(--accent-gold)] whitespace-nowrap"
          >
            Made by KomJot
          </a>
        </nav>
      </div>
    </footer>
  );
};
