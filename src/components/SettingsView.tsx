import React, { useEffect, useRef, useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  BookMarked,
  Check,
  ChevronDown,
  Download,
  MonitorPlay,
  Moon,
  RotateCcw,
  ShieldCheck,
  Sun,
  Upload,
} from 'lucide-react';
import { PWAInstallButton } from './PWAInstallButton';
import { SAMPARDAI_POTHIS } from '../data/sampardaiPothis';
import type {
  BookmarkItem,
  CustomPothi,
  GurmukhiFont,
  LineSpacingMode,
  ReaderSettings,
  SehajPaathProgress,
  SehajStats,
  ThemeMode,
} from '../types/pothi';
import {
  type PothiBackupBundle,
  buildBackupPayload,
  parseBackupPayload,
} from '../utils/pothiCoreState';
import { getPothiById } from '../utils/pothiState';

interface SettingsViewProps {
  settings: ReaderSettings;
  onUpdateSettings: (patch: Partial<ReaderSettings>) => void;
  activePothiId: string;
  onSelectPothi: (pothiId: string) => void;
  sehajProgress: SehajPaathProgress;
  sehajStats: SehajStats;
  bookmarks: BookmarkItem[];
  customPothis: CustomPothi[];
  onImportBackup: (bundle: Partial<PothiBackupBundle>) => void;
  onResetDefaults: () => void;
  onLaunchPresenter?: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  onUpdateSettings,
  activePothiId,
  onSelectPothi,
  sehajProgress,
  sehajStats,
  bookmarks,
  customPothis,
  onImportBackup,
  onResetDefaults,
  onLaunchPresenter,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const sampardaiDropdownRef = useRef<HTMLDivElement | null>(null);
  const [backupNotice, setBackupNotice] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [sampardaiOpen, setSampardaiOpen] = useState(false);

  useEffect(() => {
    if (!sampardaiOpen) return;
    const onMouseDown = (e: MouseEvent) => {
      if (
        sampardaiDropdownRef.current &&
        !sampardaiDropdownRef.current.contains(e.target as Node)
      ) {
        setSampardaiOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSampardaiOpen(false);
    };
    document.addEventListener('mousedown', onMouseDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onMouseDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [sampardaiOpen]);

  const activePothi = getPothiById(activePothiId);
  const gurmukhiFontClass =
    settings.fontFamily === 'Noto Serif Gurmukhi'
      ? 'font-gurmukhi-serif'
      : 'font-gurmukhi-noto';

  const handleDownloadBackup = () => {
    const payload = buildBackupPayload({
      activePothiId,
      settings,
      sehajProgress,
      sehajStats,
      bookmarks,
      customPothis,
    });
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const dateSlug = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = `tatkhalsa-pothi-backup-${dateSlug}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setBackupNotice('Backup JSON downloaded to your device.');
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseBackupPayload(text);
      if (!parsed) {
        setBackupNotice('Could not read that JSON file. Please choose a valid Pothi Sahib backup.');
        return;
      }
      onImportBackup(parsed);
      setBackupNotice('Backup imported cleanly into this browser.');
    } catch {
      setBackupNotice('Could not read that file. Please try again.');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 py-6 md:py-10 space-y-6">
      <header className="space-y-1.5">
        <p className="text-xs font-medium tracking-wider uppercase text-[var(--accent-gold)]">
          Tatkhalsa Pothi Sahib
        </p>
        <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[var(--ink-primary)]">
          Reader Settings &amp; Backup
        </h1>
        <p className="text-sm text-[var(--ink-secondary)]">
          Customize typography, meanings, display theme, active Sampardai tradition, and local backups.
        </p>
      </header>

      {/* 1. Typography & Display */}
      <section
        aria-labelledby="settings-typography-heading"
        className="rounded-2xl border pothi-divider pothi-surface p-6 space-y-5"
      >
        <h2
          id="settings-typography-heading"
          className="font-display text-xl font-semibold text-[var(--ink-primary)]"
        >
          1. Typography &amp; Display
        </h2>

        {/* Live Preview */}
        <div className="rounded-xl border pothi-divider bg-[var(--surface-subtle)] p-4">
          <p className="text-[11px] uppercase tracking-wider text-[var(--ink-muted)] mb-2">
            Live Gurmukhi Preview ({settings.fontFamily} · {settings.fontSize}px · {settings.lineSpacing})
          </p>
          <p
            lang="pa"
            className={`${gurmukhiFontClass} text-[var(--ink-primary)] ${
              settings.textAlign === 'center' ? 'text-center' : 'text-left'
            } ${
              settings.lineSpacing === 'compact'
                ? 'leading-[1.6]'
                : settings.lineSpacing === 'spacious'
                  ? 'leading-[2.2]'
                  : 'leading-[1.9]'
            }`}
            style={{ fontSize: `${settings.fontSize}px` }}
          >
            {settings.larivaar
              ? 'ੴਸਤਿਨਾਮੁਕਰਤਾਪੁਰਖੁਨਿਰਭਉਨਿਰਵੈਰੁ॥'
              : 'ੴ ਸਤਿ ਨਾਮੁ ਕਰਤਾ ਪੁਰਖੁ ਨਿਰਭਉ ਨਿਰਵੈਰੁ ॥'}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-2">
            <span className="block text-xs font-semibold text-[var(--ink-primary)]">
              Gurmukhi Typeface
            </span>
            <div className="flex items-center gap-1 rounded-lg border pothi-divider bg-[var(--surface-subtle)] p-1">
              {(
                [
                  { id: 'Noto Sans Gurmukhi', label: 'Noto Sans (Default)' },
                  { id: 'Noto Serif Gurmukhi', label: 'Noto Serif' },
                ] as Array<{ id: GurmukhiFont; label: string }>
              ).map((font) => {
                const active = settings.fontFamily === font.id;
                return (
                  <button
                    key={font.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onUpdateSettings({ fontFamily: font.id })}
                    className={`flex-1 rounded-md px-3 py-2 text-xs font-medium cursor-pointer ${
                      active
                        ? 'bg-[var(--surface-card)] text-[var(--ink-primary)] shadow-xs'
                        : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
                    }`}
                  >
                    {font.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <label
              htmlFor="settings-font-size"
              className="block text-xs font-semibold text-[var(--ink-primary)]"
            >
              Font Size ({settings.fontSize}px)
            </label>
            <input
              id="settings-font-size"
              type="range"
              min={18}
              max={48}
              step={2}
              value={settings.fontSize}
              onChange={(e) => onUpdateSettings({ fontSize: Number(e.target.value) })}
              className="w-full accent-[var(--accent-gold)] cursor-pointer mt-2"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-2">
            <span className="block text-xs font-semibold text-[var(--ink-primary)]">
              Line Spacing
            </span>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'compact', label: 'Compact' },
                  { id: 'comfortable', label: 'Comfortable' },
                  { id: 'spacious', label: 'Spacious' },
                ] as Array<{ id: LineSpacingMode; label: string }>
              ).map((opt) => {
                const active = settings.lineSpacing === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onUpdateSettings({ lineSpacing: opt.id })}
                    className={`rounded-lg border px-3 py-2 text-xs font-medium cursor-pointer min-h-[40px] ${
                      active
                        ? 'border-[var(--accent-gold)] bg-[var(--accent-gold-soft)] text-[var(--ink-primary)]'
                        : 'pothi-divider text-[var(--ink-secondary)] hover:border-[var(--accent-gold)]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <span className="block text-xs font-semibold text-[var(--ink-primary)]">
              Pothi Alignment
            </span>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                aria-pressed={settings.textAlign === 'center'}
                onClick={() => onUpdateSettings({ textAlign: 'center' })}
                className={`inline-flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium cursor-pointer min-h-[40px] ${
                  settings.textAlign === 'center'
                    ? 'border-[var(--accent-gold)] bg-[var(--accent-gold-soft)] text-[var(--ink-primary)]'
                    : 'pothi-divider text-[var(--ink-secondary)] hover:border-[var(--accent-gold)]'
                }`}
              >
                <AlignCenter className="h-3.5 w-3.5" aria-hidden="true" />
                Centered (Pothi)
              </button>
              <button
                type="button"
                aria-pressed={settings.textAlign === 'left'}
                onClick={() => onUpdateSettings({ textAlign: 'left' })}
                className={`inline-flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium cursor-pointer min-h-[40px] ${
                  settings.textAlign === 'left'
                    ? 'border-[var(--accent-gold)] bg-[var(--accent-gold-soft)] text-[var(--ink-primary)]'
                    : 'pothi-divider text-[var(--ink-secondary)] hover:border-[var(--accent-gold)]'
                }`}
              >
                <AlignLeft className="h-3.5 w-3.5" aria-hidden="true" />
                Left-Aligned
              </button>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t pothi-divider">
          <button
            type="button"
            aria-pressed={settings.larivaar}
            onClick={() => onUpdateSettings({ larivaar: !settings.larivaar })}
            className={`flex items-center justify-between rounded-xl border px-4 py-3 text-left cursor-pointer ${
              settings.larivaar
                ? 'border-[var(--accent-gold)] bg-[var(--accent-gold-soft)]/60'
                : 'pothi-divider bg-[var(--surface-canvas)]'
            }`}
          >
            <div>
              <p className="text-xs font-semibold text-[var(--ink-primary)]">Larivaar Script</p>
              <p className="text-[11px] text-[var(--ink-muted)]">Continuous text with Tap-to-Peek spacing</p>
            </div>
            <span className="text-xs font-semibold text-[var(--accent-gold)]">
              {settings.larivaar ? 'ON' : 'OFF'}
            </span>
          </button>

          <button
            type="button"
            aria-pressed={settings.showVishraam}
            onClick={() => onUpdateSettings({ showVishraam: !settings.showVishraam })}
            className={`flex items-center justify-between rounded-xl border px-4 py-3 text-left cursor-pointer ${
              settings.showVishraam
                ? 'border-[var(--accent-gold)] bg-[var(--accent-gold-soft)]/60'
                : 'pothi-divider bg-[var(--surface-canvas)]'
            }`}
          >
            <div>
              <p className="text-xs font-semibold text-[var(--ink-primary)]">Coloured Vishraam</p>
              <p className="text-[11px] text-[var(--ink-muted)]">Subtle pause markers in Pad Ched mode</p>
            </div>
            <span className="text-xs font-semibold text-[var(--accent-gold)]">
              {settings.showVishraam ? 'ON' : 'OFF'}
            </span>
          </button>
        </div>
      </section>

      {/* 2. Meanings & Phonetics */}
      <section
        aria-labelledby="settings-meanings-heading"
        className="rounded-2xl border pothi-divider pothi-surface p-6 space-y-4"
      >
        <div>
          <h2
            id="settings-meanings-heading"
            className="font-display text-xl font-semibold text-[var(--ink-primary)]"
          >
            2. Meanings &amp; Phonetics
          </h2>
          <p className="text-xs text-[var(--ink-muted)] mt-0.5">
            In Nitnem / Sundar Gutka mode, both Phonetic Romanization and Teeka/Arth reset to OFF so original Gurmukhi remains primary.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            aria-pressed={settings.showTransliteration}
            onClick={() => onUpdateSettings({ showTransliteration: !settings.showTransliteration })}
            className={`flex items-center justify-between rounded-xl border px-4 py-3 text-left cursor-pointer ${
              settings.showTransliteration
                ? 'border-[var(--accent-gold)] bg-[var(--accent-gold-soft)]/60'
                : 'pothi-divider bg-[var(--surface-canvas)]'
            }`}
          >
            <div>
              <p className="text-xs font-semibold text-[var(--ink-primary)]">Phonetic Romanization</p>
              <p className="text-[11px] text-[var(--ink-muted)]">Rule-based Latin transliteration</p>
            </div>
            <span className="text-xs font-semibold text-[var(--accent-gold)]">
              {settings.showTransliteration ? 'ON' : 'OFF'}
            </span>
          </button>

          <button
            type="button"
            aria-pressed={settings.showTeeka}
            onClick={() => onUpdateSettings({ showTeeka: !settings.showTeeka })}
            className={`flex items-center justify-between rounded-xl border px-4 py-3 text-left cursor-pointer ${
              settings.showTeeka
                ? 'border-[var(--accent-gold)] bg-[var(--accent-gold-soft)]/60'
                : 'pothi-divider bg-[var(--surface-canvas)]'
            }`}
          >
            <div>
              <p className="text-xs font-semibold text-[var(--ink-primary)]">Public-Domain Teeka / Arth</p>
              <p className="text-[11px] text-[var(--ink-muted)]">Lazy-loaded Faridkot Vala Teeka</p>
            </div>
            <span className="text-xs font-semibold text-[var(--accent-gold)]">
              {settings.showTeeka ? 'ON' : 'OFF'}
            </span>
          </button>
        </div>
      </section>

      {/* 3. Theme & Screen */}
      <section
        aria-labelledby="settings-theme-heading"
        className="rounded-2xl border pothi-divider pothi-surface p-6 space-y-4"
      >
        <h2
          id="settings-theme-heading"
          className="font-display text-xl font-semibold text-[var(--ink-primary)]"
        >
          3. Theme &amp; Screen
        </h2>

        <div className="grid grid-cols-3 gap-2.5">
          {(
            [
              { id: 'light', label: 'Light', icon: Sun },
              { id: 'parchment', label: 'Warm Parchment', icon: BookMarked },
              { id: 'dark', label: 'Midnight Night', icon: Moon },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            const active = settings.theme === t.id;
            return (
              <button
                key={t.id}
                type="button"
                aria-pressed={active}
                onClick={() => onUpdateSettings({ theme: t.id as ThemeMode })}
                className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-3 text-xs font-medium cursor-pointer min-h-[44px] ${
                  active
                    ? 'border-[var(--accent-gold)] bg-[var(--accent-gold-soft)] text-[var(--ink-primary)]'
                    : 'pothi-divider bg-[var(--surface-canvas)] text-[var(--ink-secondary)] hover:border-[var(--accent-gold)]'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t pothi-divider">
          <button
            type="button"
            aria-pressed={settings.keepScreenAwake}
            onClick={() => onUpdateSettings({ keepScreenAwake: !settings.keepScreenAwake })}
            className={`flex items-center justify-between rounded-xl border px-4 py-3 text-left cursor-pointer ${
              settings.keepScreenAwake
                ? 'border-[var(--accent-gold)] bg-[var(--accent-gold-soft)]/60'
                : 'pothi-divider bg-[var(--surface-canvas)]'
            }`}
          >
            <div>
              <p className="text-xs font-semibold text-[var(--ink-primary)]">Keep Screen Awake</p>
              <p className="text-[11px] text-[var(--ink-muted)]">Prevent sleep during Paath &amp; Projection</p>
            </div>
            <span className="text-xs font-semibold text-[var(--accent-gold)]">
              {settings.keepScreenAwake ? 'ON' : 'OFF'}
            </span>
          </button>

          <button
            type="button"
            aria-pressed={settings.paathExitGuard}
            onClick={() => onUpdateSettings({ paathExitGuard: !settings.paathExitGuard })}
            className={`flex items-center justify-between rounded-xl border px-4 py-3 text-left cursor-pointer ${
              settings.paathExitGuard
                ? 'border-[var(--accent-gold)] bg-[var(--accent-gold-soft)]/60'
                : 'pothi-divider bg-[var(--surface-canvas)]'
            }`}
          >
            <div>
              <p className="text-xs font-semibold text-[var(--ink-primary)]">Paath Exit Guard</p>
              <p className="text-[11px] text-[var(--ink-muted)]">Confirm before leaving active Sehaj Paath</p>
            </div>
            <span className="text-xs font-semibold text-[var(--accent-gold)]">
              {settings.paathExitGuard ? 'ON' : 'OFF'}
            </span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t pothi-divider">
          {onLaunchPresenter && (
            <button
              type="button"
              onClick={onLaunchPresenter}
              className="inline-flex items-center gap-1.5 rounded-xl border pothi-divider bg-[var(--surface-canvas)] px-4 py-2.5 text-xs font-medium text-[var(--ink-primary)] hover:border-[var(--accent-gold)] cursor-pointer min-h-[40px]"
            >
              <MonitorPlay className="h-4 w-4 text-[var(--accent-gold)]" aria-hidden="true" />
              Open Presenter / OBS Overlay
            </button>
          )}
          <PWAInstallButton />
        </div>
      </section>

      {/* 4. Active Sampardai */}
      <section
        aria-labelledby="settings-sampardai-heading"
        className="rounded-2xl border pothi-divider pothi-surface p-6 space-y-4"
      >
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2
              id="settings-sampardai-heading"
              className="font-display text-xl font-semibold text-[var(--ink-primary)]"
            >
              4. Active Sampardai Tradition
            </h2>
            <p className="text-xs text-[var(--ink-muted)] mt-0.5">
              {activePothi.lineage} · {activePothi.region}
            </p>
          </div>
          <ShieldCheck className="h-5 w-5 text-[var(--accent-gold)] shrink-0" aria-hidden="true" />
        </div>

        <div ref={sampardaiDropdownRef} className="relative">
          <span id="settings-sampardai-label" className="sr-only">
            Active Sampardai Tradition
          </span>
          <button
            id="settings-sampardai-select"
            type="button"
            data-testid="settings-sampardai-trigger"
            aria-labelledby="settings-sampardai-heading settings-sampardai-label"
            aria-haspopup="listbox"
            aria-expanded={sampardaiOpen}
            onClick={() => setSampardaiOpen((v) => !v)}
            className="w-full flex items-center justify-between gap-3 rounded-xl border pothi-divider bg-[var(--surface-canvas)] px-4 py-3 text-left text-sm font-medium text-[var(--ink-primary)] hover:border-[var(--accent-gold)] cursor-pointer min-h-[48px] focus-visible:outline-2 focus-visible:outline-[var(--accent-gold)]"
          >
            <span className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5 min-w-0">
              <span className="font-mono-nums text-xs text-[var(--accent-gold)]">
                {String(activePothi.index).padStart(2, '0')}.
              </span>
              <span className="font-semibold text-[var(--ink-primary)]">
                {activePothi.name}
              </span>
              <span lang="pa" className="font-gurmukhi-noto text-base text-[var(--ink-secondary)]">
                {activePothi.gurmukhiName}
              </span>
            </span>
            <ChevronDown
              className={`h-4 w-4 shrink-0 text-[var(--ink-muted)] transition-transform ${
                sampardaiOpen ? 'rotate-180' : ''
              }`}
              aria-hidden="true"
            />
          </button>

          {sampardaiOpen && (
            <ul
              role="listbox"
              aria-labelledby="settings-sampardai-heading"
              data-testid="settings-sampardai-listbox"
              className="mt-2 max-h-72 overflow-y-auto rounded-xl border pothi-divider bg-[var(--surface-card)] shadow-xl divide-y pothi-divider z-20 relative"
            >
              {SAMPARDAI_POTHIS.map((p) => {
                const selected = p.id === activePothiId;
                return (
                  <li key={p.id} role="presentation">
                    <button
                      type="button"
                      role="option"
                      aria-selected={selected}
                      onClick={() => {
                        onSelectPothi(p.id);
                        setSampardaiOpen(false);
                      }}
                      className={`w-full flex items-center justify-between gap-3 px-4 py-3 text-left cursor-pointer ${
                        selected
                          ? 'bg-[var(--accent-gold-soft)]/70'
                          : 'hover:bg-[var(--surface-subtle)]/60'
                      }`}
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                          <span className="font-mono-nums text-xs text-[var(--accent-gold)]">
                            {String(p.index).padStart(2, '0')}.
                          </span>
                          <span className="text-sm font-medium text-[var(--ink-primary)]">
                            {p.name}
                          </span>
                          <span lang="pa" className="font-gurmukhi-noto text-sm text-[var(--ink-secondary)]">
                            {p.gurmukhiName}
                          </span>
                        </div>
                        <p className="text-[11px] text-[var(--ink-muted)] truncate">
                          {p.lineage} · {p.region}
                        </p>
                      </div>
                      {selected && (
                        <Check className="h-4 w-4 shrink-0 text-[var(--accent-gold)]" aria-hidden="true" />
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
        <p className="text-xs text-[var(--ink-secondary)] leading-relaxed">
          {activePothi.maryadaSummary}
        </p>
      </section>

      {/* 5. Backup & Offline Data */}
      <section
        aria-labelledby="settings-backup-heading"
        className="rounded-2xl border pothi-divider pothi-surface p-6 space-y-4"
      >
        <div>
          <h2
            id="settings-backup-heading"
            className="font-display text-xl font-semibold text-[var(--ink-primary)]"
          >
            5. Backup &amp; Offline Data
          </h2>
          <p className="text-xs text-[var(--ink-muted)] mt-0.5">
            All Sehaj Paath progress, bookmarks, custom Pothis, and settings stay strictly local on your device.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleDownloadBackup}
            className="inline-flex items-center gap-2 rounded-xl bg-[var(--accent-navy)] px-4 py-2.5 text-xs font-medium text-white dark:text-[#0B1220] hover:bg-[var(--accent-navy-hover)] cursor-pointer min-h-[42px]"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Export JSON Backup
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleFileChange}
            className="sr-only"
            id="import-backup-file"
          />
          <label
            htmlFor="import-backup-file"
            className="inline-flex items-center gap-2 rounded-xl border pothi-divider bg-[var(--surface-canvas)] px-4 py-2.5 text-xs font-medium text-[var(--ink-primary)] hover:border-[var(--accent-gold)] cursor-pointer min-h-[42px]"
          >
            <Upload className="h-4 w-4 text-[var(--accent-gold)]" aria-hidden="true" />
            Import JSON Backup
          </label>

          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center gap-2 rounded-xl border pothi-divider px-4 py-2.5 text-xs font-medium text-[var(--ink-secondary)] hover:border-red-500 hover:text-red-600 cursor-pointer min-h-[42px]"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              Reset Display Defaults
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                onResetDefaults();
                setConfirmReset(false);
                setBackupNotice('Reader display settings restored to defaults.');
              }}
              className="inline-flex items-center gap-2 rounded-xl border border-red-500 bg-red-500/10 px-4 py-2.5 text-xs font-semibold text-red-600 dark:text-red-400 cursor-pointer min-h-[42px]"
            >
              <Check className="h-4 w-4" aria-hidden="true" />
              Confirm Reset Defaults
            </button>
          )}
        </div>

        {backupNotice && (
          <p role="status" className="text-xs font-medium text-[var(--accent-gold)]">
            {backupNotice}
          </p>
        )}
      </section>
    </div>
  );
};
