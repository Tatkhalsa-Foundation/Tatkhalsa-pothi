import React, { useEffect, useMemo, useState } from 'react';
import {
  Archive,
  ArrowRight,
  Bookmark,
  BookMarked,
  BookOpen,
  Check,
  CircleDot,
  Clock,
  ExternalLink,
  Layers,
  MonitorPlay,
  Moon,
  RefreshCw,
  ScrollText,
  Search,
  Sun,
  Trash2,
} from 'lucide-react';
import heroParchmentImg from '../assets/images/hero_pothi_parchment.webp';
import darbarFiligreeImg from '../assets/images/darbar_marble_filigree.webp';
import { GRANTH_CATALOG } from '../data/gurbaniCorpus';
import { SAMPARDAI_POTHIS } from '../data/sampardaiPothis';
import type {
  AppRoute,
  BookmarkItem,
  GranthId,
  HistoryEntry,
  MukhvaakGranthTab,
  MukhvaakSession,
  QueueItem,
  ReaderSettings,
  SehajPaathProgress,
  Shabad,
  ThemeMode,
} from '../types/pothi';
import {
  getDefaultMukhvaakSession,
  getLocalDateKey,
  getTimeOfDayNitnem,
  HAZUR_SAHIB_MUKHVAAK_URL,
  HAZUR_SAHIB_YOUTUBE_HANDLE,
  HAZUR_SAHIB_YOUTUBE_URL,
} from '../utils/dailyMukhvaak';
import { transliterateGurmukhi } from '../utils/gurbaniSearch';
import { getOrderedNitnemForPothi, getPothiById } from '../utils/pothiState';
import { pothiCorpusClient, type MukhvaakPayload } from '../utils/pothiCorpusClient';

interface HomeVaultProps {
  activePothiId: string;
  onSelectPothi: (pothiId: string) => void;
  sehajProgress: SehajPaathProgress;
  settings: ReaderSettings;
  onChangeTheme: (theme: ThemeMode) => void;
  onNavigate: (route: AppRoute) => void;
  onOpenAng: (granth: GranthId, ang: number, highlightTukId?: string) => void;
  onOpenBaani: (baaniId: string, pothiId?: string) => void;
  onOpenArdaas: (pothiId: string) => void;
  onEnqueueShabad: (shabad: Shabad) => void;
  queue: QueueItem[];
  bookmarks: BookmarkItem[];
  history: HistoryEntry[];
  onRemoveBookmark: (id: string) => void;
  onOpenBookmark: (bookmark: BookmarkItem) => void;
  onOpenHistory: (entry: HistoryEntry) => void;
}

const SEHAJ_GRANTHIS: GranthId[] = ['sggs', 'dasam', 'sarbloh'];
const SECONDARY_GRANTHIS: GranthId[] = ['bgv', 'bnl'];
const MUKHVAAK_TABS: Array<{ id: MukhvaakGranthTab; abbr: string; fullName: string }> = [
  { id: 'sggs', abbr: 'SGGSJ', fullName: 'Sri Guru Granth Sahib Ji' },
  { id: 'dasam', abbr: 'SGDGSJ', fullName: 'Sri Guru Dasam Granth Sahib Ji' },
  { id: 'sarbloh', abbr: 'SGSGSJ', fullName: 'Sri Guru Sarabloh Granth Sahib Ji' },
];

export const HomeVault: React.FC<HomeVaultProps> = ({
  activePothiId,
  onSelectPothi,
  sehajProgress,
  settings,
  onChangeTheme,
  onNavigate,
  onOpenAng,
  onOpenBaani,
  onOpenArdaas,
  onEnqueueShabad,
  queue,
  bookmarks,
  history,
  onRemoveBookmark,
  onOpenBookmark,
  onOpenHistory,
}) => {
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [vaultImgFailed, setVaultImgFailed] = useState(false);
  const [savedTab, setSavedTab] = useState<'bookmarks' | 'history'>('bookmarks');
  const [mukhvaakGranth, setMukhvaakGranth] = useState<MukhvaakGranthTab>('sggs');
  const [mukhvaakSession, setMukhvaakSession] = useState<MukhvaakSession>(() =>
    getDefaultMukhvaakSession(),
  );
  const [sarblohDrawOffset, setSarblohDrawOffset] = useState(0);

  const activePothi = getPothiById(activePothiId);
  const nitnemList = getOrderedNitnemForPothi(activePothiId);
  const todayDateKey = useMemo(() => getLocalDateKey(), []);
  const timeOfDayNitnem = useMemo(() => getTimeOfDayNitnem(), []);

  const [mukhvaakPayload, setMukhvaakPayload] = useState<MukhvaakPayload | null>(null);
  useEffect(() => {
    let cancelled = false;
    void pothiCorpusClient
      .getMukhvaak(mukhvaakGranth, mukhvaakSession, todayDateKey, mukhvaakGranth === 'sarbloh' ? sarblohDrawOffset : 0)
      .then((payload) => { if (!cancelled) setMukhvaakPayload(payload); });
    return () => { cancelled = true; };
  }, [mukhvaakGranth, mukhvaakSession, todayDateKey, sarblohDrawOffset]);

  const mukhvaakGranthMeta = GRANTH_CATALOG[mukhvaakGranth];
  const isMukhvaakQueued = queue.some((q) => q.sourceId === `mukhvaak-${mukhvaakGranth}-${todayDateKey}-${mukhvaakSession}`);

  const latestBaaniHistory = history.find((h) => h.kind === 'baani') ?? null;
  const latestHistory = history[0] ?? null;
  const resumeEntry = latestBaaniHistory ?? latestHistory;

  const gurmukhiFontClass =
    settings.fontFamily === 'Noto Serif Gurmukhi'
      ? 'font-gurmukhi-serif'
      : 'font-gurmukhi-noto';

  // Choose two non-title Tuks for the compact Daily Mukhvaak preview
  const previewTuks = useMemo(() => (mukhvaakPayload?.tuks ?? []).slice(0, 4), [mukhvaakPayload]);

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 md:py-12 space-y-14">
      {/* Editorial Hero Split — Focal Anchor + Daily Mukhvaak */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-7 relative overflow-hidden rounded-2xl border pothi-divider pothi-surface flex flex-col justify-between p-6 sm:p-10">
          {!heroImgFailed && (
            <img
              src={heroParchmentImg}
              alt=""
              aria-hidden="true"
              width={800}
              height={446}
              fetchPriority="high"
              decoding="sync"
              referrerPolicy="no-referrer"
              onError={() => setHeroImgFailed(true)}
              className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-20 dark:opacity-12"
            />
          )}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-br from-[var(--surface-card)]/85 via-[var(--surface-card)]/75 to-[var(--surface-card)]/95"
          />

          <div className="relative z-10 space-y-5">
            <p className="text-xs font-medium tracking-wider uppercase text-[var(--accent-gold)]">
              Tatkhalsa Foundation · 100% Free Seva
            </p>
            <h1 className="font-display text-3xl sm:text-4xl lg:text-[2.75rem] leading-[1.15] font-semibold text-[var(--ink-primary)] max-w-xl">
              Tatkhalsa Pothi Sahib &amp; Sampardai Vault
            </h1>
            <p className="text-sm sm:text-base leading-relaxed text-[var(--ink-secondary)] max-w-xl">
              Read 29 Banis across 15 strictly isolated Sampardai traditions, continue infinite-scroll Sehaj Paath across all 5 Granths, practice offline Simran with Tanpura, or search public-domain Unicode Gurmukhi instantly.
            </p>

            {/* Subhah-Style 1-Tap Time-of-Day Nitnem & Resume Last Bani */}
            <div className="pt-1 flex flex-wrap items-center gap-3">
              <button
                type="button"
                data-testid="tod-nitnem-btn"
                onClick={() => onOpenBaani(timeOfDayNitnem.baaniId, activePothiId)}
                className="inline-flex items-center gap-2.5 rounded-lg bg-[var(--accent-navy)] px-5 py-2.5 text-sm font-medium text-white dark:text-[#0B1220] hover:bg-[var(--accent-navy-hover)] cursor-pointer min-h-[44px]"
              >
                <ScrollText className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  {timeOfDayNitnem.nameEnglish}{' '}
                  <span className="opacity-85 text-xs font-normal">
                    · {timeOfDayNitnem.periodLabel}
                  </span>
                </span>
              </button>

              {resumeEntry && (
                <button
                  type="button"
                  data-testid="resume-last-bani-chip"
                  onClick={() => onOpenHistory(resumeEntry)}
                  className="inline-flex items-center gap-2 rounded-lg border border-[var(--accent-gold)] bg-[var(--accent-gold-soft)]/70 px-4 py-2.5 text-sm font-medium text-[var(--ink-primary)] hover:bg-[var(--accent-gold-soft)] cursor-pointer min-h-[44px]"
                >
                  <Clock className="h-4 w-4 text-[var(--accent-gold)] shrink-0" aria-hidden="true" />
                  <span className="truncate max-w-[230px]">
                    Resume: {resumeEntry.titleEnglish}
                  </span>
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => onNavigate('/searcher')}
                className="inline-flex items-center gap-2 rounded-lg border pothi-divider bg-[var(--surface-card)] px-4 py-2 text-xs sm:text-sm font-medium text-[var(--ink-primary)] hover:border-[var(--accent-gold)] hover:bg-[var(--surface-subtle)] cursor-pointer min-h-[42px]"
              >
                <Search className="h-4 w-4 text-[var(--accent-gold)]" aria-hidden="true" />
                Gurbani Searcher
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/gutka')}
                className="inline-flex items-center gap-2 rounded-lg border pothi-divider bg-[var(--surface-card)] px-4 py-2 text-xs sm:text-sm font-medium text-[var(--ink-primary)] hover:border-[var(--accent-gold)] hover:bg-[var(--surface-subtle)] cursor-pointer min-h-[42px]"
              >
                <BookOpen className="h-4 w-4 text-[var(--accent-gold)]" aria-hidden="true" />
                Sundar Gutka (29 Banis)
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/simran')}
                className="inline-flex items-center gap-2 rounded-lg border pothi-divider bg-[var(--surface-card)] px-4 py-2 text-xs sm:text-sm font-medium text-[var(--ink-primary)] hover:border-[var(--accent-gold)] hover:bg-[var(--surface-subtle)] cursor-pointer min-h-[42px]"
              >
                <CircleDot className="h-4 w-4 text-[var(--accent-gold)]" aria-hidden="true" />
                Simran Counter
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/pothi-present')}
                className="inline-flex items-center gap-2 rounded-lg border pothi-divider bg-[var(--surface-card)] px-4 py-2 text-xs sm:text-sm font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)] cursor-pointer min-h-[42px]"
              >
                <MonitorPlay className="h-4 w-4" aria-hidden="true" />
                Presenter Mode
              </button>
            </div>
          </div>

          <div className="relative z-10 mt-8 pt-5 border-t pothi-divider flex flex-wrap items-center justify-between gap-4">
            <div className="text-xs text-[var(--ink-muted)]">
              Active Pothi:{' '}
              <span className="font-medium text-[var(--ink-primary)]">
                {activePothi.name}
              </span>
            </div>

            <div
              className="inline-flex items-center gap-1 rounded-lg border pothi-divider bg-[var(--surface-subtle)] p-1"
              role="group"
              aria-label="Reading theme"
            >
              {(
                [
                  { id: 'light', label: 'Light', icon: Sun },
                  { id: 'parchment', label: 'Parchment', icon: BookMarked },
                  { id: 'dark', label: 'Night', icon: Moon },
                ] as const
              ).map((t) => {
                const Icon = t.icon;
                const active = settings.theme === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => onChangeTheme(t.id)}
                    aria-pressed={active}
                    className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-[var(--surface-card)] text-[var(--ink-primary)] shadow-xs'
                        : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                    {t.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Daily Mukhvaak Card — Morning / Evening Toggle + 3 Granth Tabs */}
        <article
          aria-labelledby="daily-mukhvaak-heading"
          className="lg:col-span-5 rounded-2xl border pothi-divider pothi-surface p-6 sm:p-7 flex flex-col justify-between gap-5"
        >
          <div className="space-y-4">
            {/* Header Row + Morning / Evening Toggle */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2
                  id="daily-mukhvaak-heading"
                  className="text-xs font-semibold uppercase tracking-wider text-[var(--accent-gold)]"
                >
                  Daily Mukhvaak · <span lang="pa" className="font-gurmukhi-noto normal-case">ਮੁੱਖਵਾਕ</span>
                </h2>
                <p className="text-[11px] text-[var(--ink-muted)] mt-0.5">
                  {mukhvaakPayload?.sourceLabel ?? 'Loading Mukhvaak from Pothi database…'}
                </p>
              </div>

              <div
                className="inline-flex items-center rounded-lg border pothi-divider bg-[var(--surface-subtle)] p-0.5"
                role="group"
                aria-label="Mukhvaak time of day"
              >
                {(
                  [
                    { id: 'morning', label: 'Morning' },
                    { id: 'evening', label: 'Evening' },
                  ] as const
                ).map((sess) => {
                  const active = mukhvaakSession === sess.id;
                  return (
                    <button
                      key={sess.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setMukhvaakSession(sess.id)}
                      className={`rounded-md px-2.5 py-1 text-xs font-medium cursor-pointer min-h-[30px] ${
                        active
                          ? 'bg-[var(--surface-card)] text-[var(--ink-primary)] shadow-xs'
                          : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
                      }`}
                    >
                      {sess.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 3 Granth Tabs (SGGSJ / SGDGSJ / SGSGSJ) */}
            <div
              role="tablist"
              aria-label="Daily Mukhvaak Granth"
              className="grid grid-cols-3 gap-1 rounded-lg border pothi-divider bg-[var(--surface-subtle)] p-1"
            >
              {MUKHVAAK_TABS.map((tab) => {
                const active = mukhvaakGranth === tab.id;
                return (
                  <button
                    key={tab.id}
                    id={`mukhvaak-tab-${tab.id}`}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    aria-controls="daily-mukhvaak-panel"
                    aria-label={tab.fullName}
                    title={tab.fullName}
                    onClick={() => setMukhvaakGranth(tab.id)}
                    className={`rounded-md px-2 py-1.5 text-xs font-semibold cursor-pointer min-h-[34px] ${
                      active
                        ? 'bg-[var(--surface-card)] text-[var(--ink-primary)] shadow-xs'
                        : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
                    }`}
                  >
                    {tab.abbr}
                  </button>
                );
              })}
            </div>

            {/* Tab Panel Content */}
            <div
              id="daily-mukhvaak-panel"
              role="tabpanel"
              aria-labelledby={`mukhvaak-tab-${mukhvaakGranth}`}
              className="space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--ink-muted)]">
                <span className="font-medium text-[var(--ink-secondary)]">
                  {mukhvaakGranthMeta.fullName}
                </span>
                <span className="font-mono-nums">
                  {mukhvaakPayload?.ang ? `${mukhvaakGranthMeta.unitLabel} ${mukhvaakPayload.ang}` : mukhvaakPayload?.sectionName ?? ''} · {todayDateKey}
                </span>
              </div>

              <div className="space-y-3 pt-1">
                {previewTuks.map((tuk) => (
                  <div key={tuk.id} className="space-y-1">
                    <p
                      lang="pa"
                      className={`${gurmukhiFontClass} text-xl sm:text-[1.4rem] leading-[1.7] font-medium text-[var(--ink-primary)]`}
                    >
                      {tuk.gurmukhi}
                    </p>
                    <p className="text-xs sm:text-sm leading-relaxed text-[var(--ink-secondary)]">
                      {transliterateGurmukhi(tuk.gurmukhi)}
                    </p>
                  </div>
                ))}
              </div>

              {/* Takhat Sachkhand Sri Hazur Sahib Outbound Links OR Sarabloh Draw Mukhvaak */}
              {mukhvaakGranth !== 'sarbloh' ? (
                <div className="pt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs">
                  <a
                    href={HAZUR_SAHIB_MUKHVAAK_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-medium text-[var(--accent-gold)] hover:underline"
                  >
                    Hazur Sahib Mukhvaak
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                  <a
                    href={HAZUR_SAHIB_YOUTUBE_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-medium text-[var(--ink-secondary)] hover:text-[var(--accent-gold)] hover:underline"
                  >
                    Live {HAZUR_SAHIB_YOUTUBE_HANDLE}
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                </div>
              ) : (
                <div className="pt-2 flex items-center justify-between gap-2">
                  <span className="text-[11px] text-[var(--ink-muted)]">
                    Date-seeded offline draw · {todayDateKey}
                  </span>
                  <button
                    type="button"
                    data-testid="draw-sarbloh-mukhvaak"
                    onClick={() => setSarblohDrawOffset((n) => n + 1)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--accent-gold)] bg-[var(--accent-gold-soft)]/70 px-3 py-1.5 text-xs font-semibold text-[var(--ink-primary)] hover:bg-[var(--accent-gold-soft)] cursor-pointer min-h-[34px]"
                  >
                    <RefreshCw className="h-3.5 w-3.5 text-[var(--accent-gold)]" aria-hidden="true" />
                    Draw Mukhvaak
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="pt-4 border-t pothi-divider flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs text-[var(--ink-muted)]">
              {mukhvaakPayload?.author ?? ''}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => mukhvaakPayload && onEnqueueShabad({ id: `mukhvaak-${mukhvaakGranth}-${todayDateKey}-${mukhvaakSession}`, granth: mukhvaakGranth, ang: mukhvaakPayload.ang ?? 0, titleGurmukhi: mukhvaakPayload.tuks[0]?.gurmukhi ?? 'ਮੁੱਖਵਾਕ', titleEnglish: `Daily Mukhvaak · ${todayDateKey}`, raag: mukhvaakPayload.sectionName, author: mukhvaakPayload.author, tuks: mukhvaakPayload.tuks })}
                className="inline-flex items-center gap-1.5 rounded-lg border pothi-divider px-3 py-2 text-xs font-medium text-[var(--ink-secondary)] hover:bg-[var(--surface-subtle)] cursor-pointer min-h-[38px]"
              >
                {isMukhvaakQueued ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-[var(--accent-gold)]" aria-hidden="true" />
                    Queued
                  </>
                ) : (
                  <>
                    <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                    Queue
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => mukhvaakPayload?.ang ? onOpenAng(mukhvaakGranth, mukhvaakPayload.ang, mukhvaakPayload.tuks[0]?.id) : onNavigate('/reader')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent-navy)] px-3.5 py-2 text-xs font-medium text-white dark:text-[#0B1220] hover:bg-[var(--accent-navy-hover)] cursor-pointer min-h-[38px]"
              >
                Read Full Shabad
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </article>
      </section>

      {/* Saved Bookmarks & Reading History */}
      <section aria-labelledby="saved-history-heading" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2
              id="saved-history-heading"
              className="font-display text-2xl font-semibold text-[var(--ink-primary)]"
            >
              Saved Bookmarks &amp; Reading History
            </h2>
            <p className="mt-1 text-sm text-[var(--ink-muted)]">
              Quickly reopen bookmarked Shabads, Nitnem Baanis, and recently read Angs stored locally on your device.
            </p>
          </div>
          <div
            className="inline-flex items-center gap-1 rounded-lg border pothi-divider bg-[var(--surface-subtle)] p-1"
            role="tablist"
            aria-label="Filter saved bookmarks or reading history"
          >
            <button
              id="tab-saved-bookmarks"
              type="button"
              role="tab"
              aria-selected={savedTab === 'bookmarks'}
              aria-controls="panel-saved-history"
              onClick={() => setSavedTab('bookmarks')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
                savedTab === 'bookmarks'
                  ? 'bg-[var(--surface-card)] text-[var(--ink-primary)] shadow-xs'
                  : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
              }`}
            >
              <Bookmark className="h-3.5 w-3.5 text-[var(--accent-gold)]" aria-hidden="true" />
              Saved / Bookmarks ({bookmarks.length})
            </button>
            <button
              id="tab-recent-history"
              type="button"
              role="tab"
              aria-selected={savedTab === 'history'}
              aria-controls="panel-saved-history"
              onClick={() => setSavedTab('history')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
                savedTab === 'history'
                  ? 'bg-[var(--surface-card)] text-[var(--ink-primary)] shadow-xs'
                  : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
              }`}
            >
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              Recent History ({history.length})
            </button>
          </div>
        </div>

        <div
          id="panel-saved-history"
          role="tabpanel"
          aria-labelledby={
            savedTab === 'bookmarks' ? 'tab-saved-bookmarks' : 'tab-recent-history'
          }
        >
        {savedTab === 'bookmarks' ? (
          bookmarks.length === 0 ? (
            <div className="rounded-xl border pothi-divider pothi-surface p-5 flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-[var(--ink-muted)]">
                No Shabads or Baanis bookmarked yet. Save any Shabad in the Searcher or Reader for one-tap access.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('/searcher')}
                className="rounded-lg border pothi-divider px-3.5 py-2 text-xs font-medium text-[var(--ink-primary)] hover:border-[var(--accent-gold)] cursor-pointer"
              >
                Explore Gurbani Searcher
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {bookmarks.slice(0, 6).map((bm) => (
                <div
                  key={bm.id}
                  className="rounded-xl border pothi-divider pothi-surface p-4 flex flex-col justify-between gap-3"
                >
                  <button
                    type="button"
                    onClick={() => onOpenBookmark(bm)}
                    className="text-left group cursor-pointer"
                  >
                    <p
                      lang="pa"
                      className="font-gurmukhi-noto text-lg font-semibold text-[var(--ink-primary)] group-hover:text-[var(--accent-gold)]"
                    >
                      {bm.titleGurmukhi}
                    </p>
                    <p className="text-xs font-medium text-[var(--ink-secondary)] mt-0.5">
                      {bm.titleEnglish}
                    </p>
                    <p className="text-xs text-[var(--ink-muted)] mt-1">{bm.subtitle}</p>
                  </button>
                  <div className="pt-2 border-t pothi-divider flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => onOpenBookmark(bm)}
                      className="text-xs font-medium text-[var(--accent-gold)] hover:underline cursor-pointer"
                    >
                      Open in Reader
                    </button>
                    <button
                      type="button"
                      onClick={() => onRemoveBookmark(bm.id)}
                      aria-label={`Remove bookmark ${bm.titleEnglish}`}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[var(--ink-muted)] hover:text-red-600 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )
        ) : history.length === 0 ? (
          <div className="rounded-xl border pothi-divider pothi-surface p-5 text-sm text-[var(--ink-muted)]">
            Your recently opened Shabads, Nitnem Baanis, and Sehaj Paath Angs will appear here automatically.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {history.slice(0, 6).map((entry) => (
              <button
                key={entry.id}
                type="button"
                onClick={() => onOpenHistory(entry)}
                className="group text-left rounded-xl border pothi-divider pothi-surface p-4 hover:border-[var(--accent-gold)] cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--ink-muted)]">
                  <span className="uppercase tracking-wider">{entry.kind}</span>
                  <ArrowRight
                    className="h-3.5 w-3.5 group-hover:text-[var(--accent-gold)]"
                    aria-hidden="true"
                  />
                </div>
                <p
                  lang="pa"
                  className="mt-1.5 font-gurmukhi-noto text-base font-semibold text-[var(--ink-primary)]"
                >
                  {entry.titleGurmukhi}
                </p>
                <p className="text-xs font-medium text-[var(--ink-secondary)] mt-0.5">
                  {entry.titleEnglish}
                </p>
                <p className="text-xs text-[var(--ink-muted)] mt-1">{entry.subtitle}</p>
              </button>
            ))}
          </div>
        )}
        </div>
      </section>

      {/* Sehaj Paath Independent Resume Cards */}
      <section aria-labelledby="sehaj-paath-heading" className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2
              id="sehaj-paath-heading"
              className="font-display text-2xl font-semibold text-[var(--ink-primary)]"
            >
              Continue Sehaj Paath
            </h2>
            <p className="mt-1 text-sm text-[var(--ink-muted)]">
              Independent local Ang bookmarks saved separately for all 5 Granths.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('/reader')}
            className="text-sm font-medium text-[var(--accent-gold)] hover:underline cursor-pointer"
          >
            Open Scripture Reader
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {SEHAJ_GRANTHIS.map((granthId) => {
            const meta = GRANTH_CATALOG[granthId];
            const currentAng = sehajProgress[granthId];
            const pct = Math.min(100, Math.max(1, Math.round((currentAng / meta.maxAng) * 100)));

            return (
              <div
                key={granthId}
                className="rounded-xl border pothi-divider pothi-surface p-5 flex flex-col justify-between gap-4"
              >
                <div>
                  <p lang="pa" className="font-gurmukhi-noto text-lg font-semibold text-[var(--ink-primary)]">
                    {meta.gurmukhiName}
                  </p>
                  <p className="text-sm font-medium text-[var(--ink-secondary)] mt-0.5">
                    {meta.fullName}
                  </p>
                  <div className="mt-4 flex items-center justify-between text-xs text-[var(--ink-muted)]">
                    <span>Saved Bookmark</span>
                    <span className="font-mono-nums font-medium text-[var(--ink-primary)]">
                      {meta.unitLabel} {currentAng} / {meta.maxAng}
                    </span>
                  </div>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[var(--surface-subtle)]">
                    <div
                      className="h-full w-full origin-left rounded-full bg-[var(--accent-gold)]"
                      style={{ transform: `scaleX(${pct / 100})` }}
                    />
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onOpenAng(granthId, currentAng)}
                  className="inline-flex items-center justify-between rounded-lg border pothi-divider bg-[var(--surface-subtle)] px-4 py-2.5 text-xs font-medium text-[var(--ink-primary)] hover:border-[var(--accent-gold)] cursor-pointer min-h-[42px]"
                >
                  <span>Continue {meta.unitLabel} {currentAng}</span>
                  <BookOpen className="h-4 w-4 text-[var(--accent-gold)]" aria-hidden="true" />
                </button>
              </div>
            );
          })}
        </div>

        {/* Independent Progress Bar for Bhai Gurdas Ji Vaaran & Bhai Nand Lal Ji */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {SECONDARY_GRANTHIS.map((granthId) => {
            const meta = GRANTH_CATALOG[granthId];
            const currentUnit = sehajProgress[granthId];
            return (
              <button
                key={granthId}
                type="button"
                onClick={() => onOpenAng(granthId, currentUnit)}
                className="flex items-center justify-between gap-3 rounded-xl border pothi-divider pothi-surface px-4 py-3 text-left hover:border-[var(--accent-gold)] cursor-pointer"
              >
                <div>
                  <p lang="pa" className="font-gurmukhi-noto text-base font-semibold text-[var(--ink-primary)]">
                    {meta.gurmukhiName}
                  </p>
                  <p className="text-xs text-[var(--ink-secondary)]">
                    {meta.shortName} · {meta.unitLabel} {currentUnit} / {meta.maxAng}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent-gold)] whitespace-nowrap">
                  Continue {meta.unitLabel} {currentUnit}
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Quick Access: 9 Foundational Nitnem Baanis */}
      <section aria-labelledby="nitnem-quick-heading" className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2
              id="nitnem-quick-heading"
              className="font-display text-2xl font-semibold text-[var(--ink-primary)]"
            >
              Sundar Gutka — 9 Foundational Nitnem Baanis
            </h2>
            <p className="mt-1 text-sm text-[var(--ink-muted)]">
              Ordered according to <strong className="font-medium text-[var(--ink-primary)]">{activePothi.name}</strong> tradition.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('/gutka')}
            className="text-sm font-medium text-[var(--accent-gold)] hover:underline cursor-pointer"
          >
            Switch Pothi Version &amp; View Ardaas
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {nitnemList.map((baani, index) => (
            <button
              key={baani.id}
              type="button"
              onClick={() => onOpenBaani(baani.id, activePothiId)}
              className="group text-left rounded-xl border pothi-divider pothi-surface p-5 hover:border-[var(--accent-gold)] cursor-pointer"
            >
              <div className="flex items-center justify-between text-xs text-[var(--ink-muted)]">
                <span className="font-mono-nums">
                  {String(index + 1).padStart(2, '0')} · {baani.timeOfDay}
                </span>
                <ArrowRight
                  className="h-4 w-4 text-[var(--ink-muted)] group-hover:text-[var(--accent-gold)]"
                  aria-hidden="true"
                />
              </div>
              <p
                lang="pa"
                className="mt-2 font-gurmukhi-noto text-xl font-semibold text-[var(--ink-primary)]"
              >
                {baani.nameGurmukhi}
              </p>
              <p className="mt-0.5 text-sm font-medium text-[var(--ink-secondary)]">
                {baani.nameEnglish}
              </p>
            </button>
          ))}
        </div>
      </section>

      {/* 15 Sampardai Pothis Vault */}
      <section aria-labelledby="sampardai-vault-heading" className="space-y-6">
        <div className="relative overflow-hidden rounded-2xl border pothi-divider bg-[#0B1220] text-white">
          {!vaultImgFailed && (
            <img
              src={darbarFiligreeImg}
              alt=""
              aria-hidden="true"
              width={960}
              height={536}
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
              onError={() => setVaultImgFailed(true)}
              className="absolute inset-0 h-full w-full object-cover opacity-30"
            />
          )}
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-[#0B1220]/95 via-[#0B1220]/82 to-[#0B1220]/55"
          />
          <div className="relative z-10 p-6 sm:p-9 max-w-2xl space-y-2">
            <p className="text-xs uppercase tracking-widest text-[#D4AF37]">
              Strict Maryada Isolation
            </p>
            <h2
              id="sampardai-vault-heading"
              className="font-display text-2xl sm:text-3xl font-semibold text-white"
            >
              15 Sampardai Pothis Vault
            </h2>
            <p className="text-sm leading-relaxed text-slate-200">
              Each Sampardai Pothi preserves its own authentic Manglacharan, Nitnem order, Baani text boundaries, and Sampardai Ardaas in strict isolation without mixing traditions.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {SAMPARDAI_POTHIS.map((pothi) => {
            const isSelected = pothi.id === activePothiId;
            return (
              <div
                key={pothi.id}
                className={`rounded-xl border p-5 flex flex-col justify-between gap-4 ${
                  isSelected
                    ? 'border-[var(--accent-gold)] bg-[var(--accent-gold-soft)]/50'
                    : 'pothi-divider pothi-surface'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs text-[var(--ink-muted)]">
                    <span className="font-mono-nums">
                      Pothi {String(pothi.index).padStart(2, '0')} · {pothi.region}
                    </span>
                    {isSelected && (
                      <span className="font-semibold text-[var(--accent-gold)]">
                        Active
                      </span>
                    )}
                  </div>
                  <p
                    lang="pa"
                    className="mt-2 font-gurmukhi-noto text-lg font-semibold text-[var(--ink-primary)]"
                  >
                    {pothi.gurmukhiName}
                  </p>
                  <h3 className="mt-0.5 text-sm font-semibold text-[var(--ink-secondary)]">
                    {pothi.name}
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-[var(--ink-muted)]">
                    {pothi.maryadaSummary}
                  </p>
                </div>

                <div className="pt-3 border-t pothi-divider flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onSelectPothi(pothi.id);
                      onNavigate('/gutka');
                    }}
                    className="text-xs font-medium text-[var(--accent-gold)] hover:underline cursor-pointer min-h-[36px] px-1"
                  >
                    {isSelected ? 'Open Sundar Gutka' : 'Select & Open Gutka'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onSelectPothi(pothi.id);
                      onOpenArdaas(pothi.id);
                    }}
                    className="text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] cursor-pointer min-h-[36px] px-1"
                  >
                    Sampardai Ardaas
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Original Manuscript Archive Placeholder (Zero Third-Party Scans) */}
      <section
        aria-labelledby="manuscript-archive-heading"
        className="rounded-2xl border pothi-divider pothi-surface p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-5"
      >
        <div className="flex items-start gap-4 max-w-2xl">
          <div
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border pothi-divider bg-[var(--surface-subtle)] text-[var(--accent-gold)]"
            aria-hidden="true"
          >
            <Archive className="h-5 w-5" />
          </div>
          <div className="space-y-1">
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--accent-gold)]">
              Original Manuscript Archive · Coming Soon
            </p>
            <h2
              id="manuscript-archive-heading"
              className="font-display text-xl font-semibold text-[var(--ink-primary)]"
            >
              Puratan Bir &amp; Pothi Photographic Archive
            </h2>
            <p className="text-xs sm:text-sm leading-relaxed text-[var(--ink-secondary)]">
              Reserved exclusively for historical Sikh manuscripts photographed directly by Tatkhalsa Foundation with permission. No third-party digitized scans or external PDFs are hosted here.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
};
