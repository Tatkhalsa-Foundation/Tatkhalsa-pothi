import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Bookmark,
  BookOpen,
  Check,
  Clock,
  ExternalLink,
  Layers,
  RefreshCw,
  ScrollText,
  Shuffle,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react';
import heroParchmentAvif480 from '../assets/images/hero_pothi_parchment_480.avif';
import heroParchmentAvif800 from '../assets/images/hero_pothi_parchment_800.avif';
import heroParchmentWebp480 from '../assets/images/hero_pothi_parchment_480.webp';
import heroParchmentWebp800 from '../assets/images/hero_pothi_parchment_800.webp';
import { GRANTH_CATALOG } from '../data/granthCatalog';
import { HOME_SAMPARDAI_POTHIS, getHomePothiById, getOrderedHomeNitnemForPothi } from '../data/homeMeta';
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
} from '../types/pothi';
import {
  HAZUR_SAHIB_MUKHVAAK_URL,
  HAZUR_SAHIB_YOUTUBE_HANDLE,
  HAZUR_SAHIB_YOUTUBE_URL,
  getDefaultMukhvaakSession,
  getLocalDateKey,
  getTimeOfDayNitnem,
} from '../utils/dailyMukhvaak';
import { transliterateGurmukhi } from '../utils/gurbaniSearch';
import { type MukhvaakPayload, pothiCorpusClient } from '../utils/pothiCorpusClient';

interface HomeVaultProps {
  activePothiId: string;
  onSelectPothi: (pothiId: string) => void;
  sehajProgress: SehajPaathProgress;
  settings: ReaderSettings;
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

const MUKHVAAK_TABS: Array<{ id: MukhvaakGranthTab; abbr: string; fullName: string }> = [
  { id: 'sggs', abbr: 'SGGSJ', fullName: 'Sri Guru Granth Sahib Ji' },
  { id: 'dasam', abbr: 'SGDGSJ', fullName: 'Sri Guru Dasam Granth Sahib Ji' },
  { id: 'sarbloh', abbr: 'SGSGSJ', fullName: 'Sri Guru Sarabloh Granth Sahib Ji' },
];

const SEHAJ_GRANTHIS: GranthId[] = ['sggs', 'dasam', 'sarbloh'];

function getTimeOfDayBaaniIds(periodLabel: string): string[] {
  if (periodLabel.includes('Evening')) {
    return ['rehras-sahib', 'anand-sahib', 'chaupai-sahib', 'kirtan-sohila'];
  }
  if (periodLabel.includes('Night')) {
    return ['kirtan-sohila', 'rehras-sahib', 'shabad-hazare'];
  }
  return ['japji-sahib', 'jaap-sahib', 'tav-prasad-savaiye', 'chaupai-sahib', 'anand-sahib'];
}

export const HomeVault: React.FC<HomeVaultProps> = ({
  activePothiId,
  onSelectPothi,
  sehajProgress,
  settings,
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
  const [traditionModalOpen, setTraditionModalOpen] = useState(false);
  const [mukhvaakGranth, setMukhvaakGranth] = useState<MukhvaakGranthTab>('sggs');
  const [mukhvaakSession, setMukhvaakSession] = useState<MukhvaakSession>(() =>
    getDefaultMukhvaakSession(),
  );
  const [mukhvaakOffset, setMukhvaakOffset] = useState<Record<MukhvaakGranthTab, number>>({
    sggs: 0,
    dasam: 0,
    sarbloh: 0,
  });
  const [mukhvaakPayload, setMukhvaakPayload] = useState<MukhvaakPayload | null>(null);

  const activePothi = useMemo(() => getHomePothiById(activePothiId), [activePothiId]);
  const orderedNitnem = useMemo(
    () => getOrderedHomeNitnemForPothi(activePothiId),
    [activePothiId],
  );
  const todayDateKey = useMemo(() => getLocalDateKey(), []);
  const timeOfDayNitnem = useMemo(() => getTimeOfDayNitnem(), []);

  const currentDrawOffset = mukhvaakOffset[mukhvaakGranth];

  useEffect(() => {
    let cancelled = false;
    void pothiCorpusClient
      .getMukhvaak(mukhvaakGranth, mukhvaakSession, todayDateKey, currentDrawOffset)
      .then((payload) => {
        if (!cancelled) setMukhvaakPayload(payload);
      });
    return () => {
      cancelled = true;
    };
  }, [mukhvaakGranth, mukhvaakSession, todayDateKey, currentDrawOffset]);

  useEffect(() => {
    if (!traditionModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setTraditionModalOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [traditionModalOpen]);

  const gurmukhiFontClass =
    settings.fontFamily === 'Noto Serif Gurmukhi'
      ? 'font-gurmukhi-serif'
      : 'font-gurmukhi-noto';

  const focusedNitnemList = useMemo(() => {
    const priorityIds = new Set(getTimeOfDayBaaniIds(timeOfDayNitnem.periodLabel));
    const filtered = orderedNitnem.filter((b) => priorityIds.has(b.id));
    return filtered.length > 0 ? filtered : orderedNitnem.slice(0, 5);
  }, [orderedNitnem, timeOfDayNitnem.periodLabel]);

  const resumeEntry = history.find((h) => h.kind === 'baani') ?? history[0] ?? null;
  const mukhvaakGranthMeta = GRANTH_CATALOG[mukhvaakGranth];
  const mukhvaakSourceId = `mukhvaak-${mukhvaakGranth}-${todayDateKey}-${mukhvaakSession}-${currentDrawOffset}`;
  const isMukhvaakQueued = queue.some((q) => q.sourceId === mukhvaakSourceId);
  const previewTuks = useMemo(() => (mukhvaakPayload?.tuks ?? []).slice(0, 4), [mukhvaakPayload]);

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-6 md:py-10 space-y-8">
      {/* SECTION 1: Time-of-Day Nitnem Card */}
      <section
        aria-labelledby="home-nitnem-heading"
        className="relative overflow-hidden rounded-2xl border pothi-divider pothi-surface p-6 sm:p-8 space-y-6"
      >
        {!heroImgFailed && (
          <picture className="pointer-events-none absolute inset-0 block h-full w-full">
            <source
              type="image/avif"
              srcSet={`${heroParchmentAvif480} 480w, ${heroParchmentAvif800} 800w`}
              sizes="(max-width: 480px) 480px, 800px"
            />
            <source
              type="image/webp"
              srcSet={`${heroParchmentWebp480} 480w, ${heroParchmentWebp800} 800w`}
              sizes="(max-width: 480px) 480px, 800px"
            />
            <img
              src={heroParchmentWebp800}
              alt=""
              aria-hidden="true"
              width={800}
              height={446}
              fetchPriority="high"
              decoding="sync"
              referrerPolicy="no-referrer"
              onError={() => setHeroImgFailed(true)}
              className="h-full w-full object-cover opacity-18 dark:opacity-10"
            />
          </picture>
        )}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-br from-[var(--surface-card)]/90 via-[var(--surface-card)]/82 to-[var(--surface-card)]/96"
        />

        <div className="relative z-10 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div className="space-y-2 max-w-2xl">
              <p className="text-xs font-medium tracking-wider uppercase text-[var(--accent-gold)]">
                Tatkhalsa Foundation · {timeOfDayNitnem.periodLabel}
              </p>
              <h1
                id="home-nitnem-heading"
                className="font-display text-2xl sm:text-4xl font-semibold text-[var(--ink-primary)]"
              >
                {timeOfDayNitnem.nameEnglish}{' '}
                <span lang="pa" className={`${gurmukhiFontClass} text-[var(--accent-gold)] font-medium`}>
                  ({timeOfDayNitnem.nameGurmukhi})
                </span>
              </h1>
              <p className="text-sm text-[var(--ink-secondary)]">
                Active Tradition:{' '}
                <span className="font-semibold text-[var(--ink-primary)]">{activePothi.name}</span>
                <span className="text-[var(--ink-muted)]"> · Isolated Sampardai Maryada</span>
              </p>
            </div>

            <button
              type="button"
              data-testid="switch-tradition-btn"
              onClick={() => setTraditionModalOpen(true)}
              className="inline-flex items-center gap-2 self-start rounded-lg border pothi-divider bg-[var(--surface-card)] px-3.5 py-2 text-xs font-medium text-[var(--ink-primary)] hover:border-[var(--accent-gold)] cursor-pointer min-h-[40px] whitespace-nowrap shrink-0"
            >
              <SlidersHorizontal className="h-3.5 w-3.5 text-[var(--accent-gold)]" aria-hidden="true" />
              Switch Tradition
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              data-testid="tod-nitnem-btn"
              onClick={() => onOpenBaani(timeOfDayNitnem.baaniId, activePothiId)}
              className="inline-flex items-center gap-2 rounded-lg bg-[var(--accent-navy)] px-5 py-2.5 text-sm font-medium text-white dark:text-[#0B1220] hover:bg-[var(--accent-navy-hover)] cursor-pointer min-h-[44px]"
            >
              <ScrollText className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Begin {timeOfDayNitnem.nameEnglish}</span>
            </button>

            {resumeEntry ? (
              <button
                type="button"
                data-testid="resume-last-bani-chip"
                onClick={() => onOpenHistory(resumeEntry)}
                className="inline-flex items-center gap-2 rounded-lg border border-[var(--accent-gold)] bg-[var(--accent-gold-soft)]/70 px-4 py-2.5 text-sm font-medium text-[var(--ink-primary)] hover:bg-[var(--accent-gold-soft)] cursor-pointer min-h-[44px]"
              >
                <Clock className="h-4 w-4 text-[var(--accent-gold)] shrink-0" aria-hidden="true" />
                <span className="truncate max-w-[240px]">Resume: {resumeEntry.titleEnglish}</span>
              </button>
            ) : (
              <button
                type="button"
                data-testid="resume-last-bani-chip"
                onClick={() => onOpenBaani(orderedNitnem[0]?.id ?? 'japji-sahib', activePothiId)}
                className="inline-flex items-center gap-2 rounded-lg border pothi-divider bg-[var(--surface-card)] px-4 py-2.5 text-sm font-medium text-[var(--ink-primary)] hover:border-[var(--accent-gold)] cursor-pointer min-h-[44px]"
              >
                <BookOpen className="h-4 w-4 text-[var(--accent-gold)] shrink-0" aria-hidden="true" />
                <span>Resume Last Bani</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => onNavigate('/pothis')}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--accent-gold)] hover:underline cursor-pointer min-h-[40px] px-2"
            >
              All 15 Pothis &amp; 29 Banis
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          {/* Ordered Nitnem List for Current Time of Day */}
          <div className="pt-4 border-t pothi-divider">
            <p className="text-xs font-medium text-[var(--ink-muted)] mb-2.5">
              Ordered {timeOfDayNitnem.periodLabel} Schedule ({activePothi.name}):
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {focusedNitnemList.map((baani, idx) => (
                <button
                  key={baani.id}
                  type="button"
                  onClick={() => onOpenBaani(baani.id, activePothiId)}
                  className="flex items-center justify-between gap-3 rounded-xl border pothi-divider bg-[var(--surface-card)]/90 px-4 py-3 text-left hover:border-[var(--accent-gold)] cursor-pointer min-h-[54px]"
                >
                  <div className="min-w-0">
                    <p className="text-xs text-[var(--ink-muted)] font-mono-nums">
                      {String(idx + 1).padStart(2, '0')} · {baani.timeOfDay}
                    </p>
                    <p
                      lang="pa"
                      className={`${gurmukhiFontClass} text-base font-medium leading-snug break-words text-[var(--ink-primary)]`}
                    >
                      {baani.nameGurmukhi}{' '}
                      <span className="font-sans text-xs font-normal text-[var(--ink-secondary)]">
                        · {baani.nameEnglish}
                      </span>
                    </p>
                  </div>
                  <ArrowRight className="h-3.5 w-3.5 text-[var(--ink-muted)] shrink-0" aria-hidden="true" />
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 2: Daily Mukhvaak Card */}
      <section
        aria-labelledby="home-mukhvaak-heading"
        className="rounded-2xl border pothi-divider pothi-surface p-6 sm:p-8 space-y-5"
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b pothi-divider pb-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2
                id="home-mukhvaak-heading"
                className="font-display text-2xl font-semibold text-[var(--ink-primary)]"
              >
                Daily Mukhvaak{' '}
                <span lang="pa" className={`${gurmukhiFontClass} text-lg text-[var(--accent-gold)] font-medium`}>
                  (ਮੁੱਖਵਾਕ)
                </span>
              </h2>
            </div>
            <p className="text-xs text-[var(--ink-muted)]">
              {mukhvaakGranthMeta.fullName}
              {mukhvaakPayload?.ang ? ` · Ang ${mukhvaakPayload.ang}` : ''}
              {mukhvaakPayload?.sectionName ? ` · ${mukhvaakPayload.sectionName}` : ''}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* 3 Granth Tabs: SGGSJ, SGDGSJ, SGSGSJ */}
            <div
              role="tablist"
              aria-label="Select Granth for Daily Mukhvaak"
              className="inline-flex items-center rounded-lg border pothi-divider bg-[var(--surface-subtle)] p-1"
            >
              {MUKHVAAK_TABS.map((tab) => {
                const active = mukhvaakGranth === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    title={tab.fullName}
                    onClick={() => setMukhvaakGranth(tab.id)}
                    className={`rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer whitespace-nowrap min-h-[34px] ${
                      active
                        ? 'bg-[var(--accent-navy)] text-white dark:text-[#0B1220]'
                        : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                    }`}
                  >
                    {tab.abbr}
                  </button>
                );
              })}
            </div>

            {/* Morning / Evening Toggle */}
            <div
              role="group"
              aria-label="Mukhvaak session"
              className="inline-flex items-center rounded-lg border pothi-divider bg-[var(--surface-subtle)] p-1"
            >
              {(['morning', 'evening'] as const).map((sess) => {
                const active = mukhvaakSession === sess;
                return (
                  <button
                    key={sess}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setMukhvaakSession(sess)}
                    className={`rounded-md px-2.5 py-1.5 text-xs font-medium capitalize cursor-pointer min-h-[34px] ${
                      active
                        ? 'bg-[var(--surface-card)] text-[var(--ink-primary)] shadow-xs'
                        : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
                    }`}
                  >
                    {sess}
                  </button>
                );
              })}
            </div>

            {/* Random Mukhvaak Button */}
            <button
              type="button"
              data-testid="random-mukhvaak-btn"
              onClick={() =>
                setMukhvaakOffset((prev) => ({
                  ...prev,
                  [mukhvaakGranth]: prev[mukhvaakGranth] + 1,
                }))
              }
              className="inline-flex items-center gap-1.5 rounded-lg border pothi-divider px-3 py-1.5 text-xs font-medium text-[var(--ink-primary)] hover:border-[var(--accent-gold)] cursor-pointer min-h-[36px] whitespace-nowrap"
            >
              <Shuffle className="h-3.5 w-3.5 text-[var(--accent-gold)]" aria-hidden="true" />
              Random Mukhvaak
            </button>
          </div>
        </div>

        {/* Mukhvaak Verses */}
        <div className="space-y-4">
          {previewTuks.length > 0 ? (
            <div className="space-y-3.5">
              {previewTuks.map((tuk) => (
                <div key={tuk.id} className="space-y-1">
                  <p
                    lang="pa"
                    data-testid="mukhvaak-gurmukhi"
                    className={`${gurmukhiFontClass} text-xl sm:text-2xl leading-[1.8] text-[var(--ink-primary)]`}
                  >
                    {tuk.gurmukhi}
                  </p>
                  {settings.showTransliteration && (
                    <p className="text-xs sm:text-sm text-[var(--accent-gold)]">
                      {transliterateGurmukhi(tuk.gurmukhi)}
                    </p>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <p className="py-6 text-sm text-[var(--ink-muted)]">
              Loading {mukhvaakGranthMeta.fullName} Mukhvaak…
            </p>
          )}

          {mukhvaakPayload?.sourceLabel && (
            <p className="text-[11px] text-[var(--ink-muted)]">{mukhvaakPayload.sourceLabel}</p>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t pothi-divider">
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() =>
                onOpenAng(
                  mukhvaakGranth,
                  mukhvaakPayload?.ang ?? (mukhvaakGranth === 'sggs' ? 611 : 1),
                )
              }
              className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent-navy)] px-4 py-2 text-xs font-medium text-white dark:text-[#0B1220] hover:bg-[var(--accent-navy-hover)] cursor-pointer min-h-[40px]"
            >
              <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
              Read Full Shabad
            </button>

            <button
              type="button"
              disabled={!mukhvaakPayload || mukhvaakPayload.tuks.length === 0}
              onClick={() => {
                if (!mukhvaakPayload) return;
                onEnqueueShabad({
                  id: mukhvaakSourceId,
                  granth: mukhvaakGranth,
                  ang: mukhvaakPayload.ang ?? 1,
                  titleGurmukhi: mukhvaakPayload.tuks[0]?.gurmukhi ?? mukhvaakGranthMeta.gurmukhiName,
                  titleEnglish: `Mukhvaak — ${mukhvaakGranthMeta.shortName}${mukhvaakPayload.ang ? ` (Ang ${mukhvaakPayload.ang})` : ''}`,
                  raag: mukhvaakPayload.sectionName || mukhvaakGranthMeta.shortName,
                  author: mukhvaakPayload.author || mukhvaakGranthMeta.fullName,
                  tuks: mukhvaakPayload.tuks,
                });
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border pothi-divider px-3.5 py-2 text-xs font-medium text-[var(--ink-secondary)] hover:border-[var(--accent-gold)] hover:text-[var(--ink-primary)] disabled:opacity-40 cursor-pointer min-h-[40px]"
            >
              {isMukhvaakQueued ? (
                <>
                  <Check className="h-3.5 w-3.5 text-[var(--accent-gold)]" aria-hidden="true" />
                  In Queue
                </>
              ) : (
                <>
                  <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                  Add to Queue
                </>
              )}
            </button>

            {currentDrawOffset > 0 && (
              <button
                type="button"
                onClick={() =>
                  setMukhvaakOffset((prev) => ({ ...prev, [mukhvaakGranth]: 0 }))
                }
                className="inline-flex items-center gap-1 text-xs text-[var(--ink-muted)] hover:text-[var(--accent-gold)] cursor-pointer px-2"
              >
                <RefreshCw className="h-3 w-3" aria-hidden="true" />
                Reset to Today’s
              </button>
            )}
          </div>

          {mukhvaakGranth !== 'sarbloh' && (
            <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--ink-muted)]">
              <a
                href={HAZUR_SAHIB_MUKHVAAK_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 hover:text-[var(--accent-gold)]"
              >
                Takhat Sri Hazur Sahib
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
              <a
                href={HAZUR_SAHIB_YOUTUBE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 hover:text-[var(--accent-gold)]"
              >
                {HAZUR_SAHIB_YOUTUBE_HANDLE}
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
            </div>
          )}
        </div>
      </section>

      {/* SECTION 3: Compact 2-Column Continue Reading Strip */}
      <section
        aria-label="Continue reading and recent bookmarks"
        className="grid grid-cols-1 md:grid-cols-2 gap-6"
      >
        {/* Left: Active Sehaj Paath Progress */}
        <div className="rounded-2xl border pothi-divider pothi-surface p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-lg font-semibold text-[var(--ink-primary)]">
              Sehaj Paath Progress
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('/reader')}
              className="text-xs font-medium text-[var(--accent-gold)] hover:underline cursor-pointer"
            >
              Open Reader
            </button>
          </div>

          <div className="space-y-3">
            {SEHAJ_GRANTHIS.map((gId) => {
              const meta = GRANTH_CATALOG[gId];
              const currentAng = sehajProgress[gId] ?? 1;
              const pct = Math.min(100, Math.max(1, Math.round((currentAng / meta.maxAng) * 100)));
              return (
                <div
                  key={gId}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3 rounded-xl border pothi-divider bg-[var(--surface-subtle)]/60 px-3.5 py-3"
                >
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5 text-xs">
                      <span className="font-medium text-[var(--ink-primary)] leading-snug">
                        {meta.shortName}
                      </span>
                      <span className="font-mono-nums text-[var(--ink-muted)] whitespace-nowrap">
                        {meta.unitLabel} {currentAng} / {meta.maxAng}
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-[var(--surface-card)] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[var(--accent-gold)]"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenAng(gId, currentAng)}
                    className="self-start sm:self-auto rounded-lg border pothi-divider bg-[var(--surface-card)] px-3 py-1.5 text-xs font-medium text-[var(--ink-primary)] hover:border-[var(--accent-gold)] cursor-pointer whitespace-nowrap min-h-[36px]"
                  >
                    Continue
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right: Recent Bookmarks */}
        <div className="rounded-2xl border pothi-divider pothi-surface p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-lg font-semibold text-[var(--ink-primary)]">
              Recent Bookmarks ({bookmarks.length})
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('/pothis')}
              className="text-xs font-medium text-[var(--accent-gold)] hover:underline cursor-pointer"
            >
              Manage in Pothis
            </button>
          </div>

          {bookmarks.length === 0 ? (
            <div className="rounded-xl border pothi-divider bg-[var(--surface-subtle)]/50 p-5 text-center space-y-1.5">
              <Bookmark className="h-5 w-5 text-[var(--accent-gold)] mx-auto" aria-hidden="true" />
              <p className="text-xs font-medium text-[var(--ink-primary)]">
                No bookmarks saved yet
              </p>
              <p className="text-xs text-[var(--ink-muted)]">
                Tap Bookmark while reading any Shabad, Ang, or Baani to pin it here.
              </p>
            </div>
          ) : (
            <ul className="divide-y pothi-divider">
              {bookmarks.slice(0, 4).map((bm) => (
                <li key={bm.id} className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenBookmark(bm)}
                    className="min-w-0 flex-1 text-left cursor-pointer group"
                  >
                    <p
                      lang="pa"
                      className={`${gurmukhiFontClass} text-sm font-medium text-[var(--ink-primary)] group-hover:text-[var(--accent-gold)] truncate`}
                    >
                      {bm.titleGurmukhi}
                    </p>
                    <p className="text-xs text-[var(--ink-muted)] truncate">
                      {bm.titleEnglish} · {bm.subtitle}
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemoveBookmark(bm.id)}
                    aria-label={`Remove bookmark ${bm.titleEnglish}`}
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-[var(--ink-muted)] hover:bg-[var(--surface-subtle)] hover:text-red-600 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {/* Switch Tradition Modal (All 15 Isolated Sampardai Maryadas) */}
      {traditionModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="switch-tradition-title"
          data-testid="switch-tradition-modal"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget) setTraditionModalOpen(false);
          }}
        >
          <div className="flex max-h-[85vh] w-full max-w-2xl flex-col rounded-2xl border pothi-divider pothi-surface shadow-2xl">
            <div className="flex items-center justify-between gap-3 border-b pothi-divider px-6 py-4">
              <div>
                <h2
                  id="switch-tradition-title"
                  className="font-display text-xl font-semibold text-[var(--ink-primary)]"
                >
                  Switch Sampardai Pothi Tradition
                </h2>
                <p className="text-xs text-[var(--ink-muted)] mt-0.5">
                  Select from 15 strictly isolated Panthic &amp; Sampardai Maryadas
                </p>
              </div>
              <button
                type="button"
                onClick={() => setTraditionModalOpen(false)}
                aria-label="Close tradition switcher"
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border pothi-divider text-[var(--ink-muted)] hover:text-[var(--ink-primary)] cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-2.5">
              {HOME_SAMPARDAI_POTHIS.map((p) => {
                const selected = p.id === activePothiId;
                return (
                  <div
                    key={p.id}
                    className={`rounded-xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                      selected
                        ? 'border-[var(--accent-gold)] bg-[var(--accent-gold-soft)]/50'
                        : 'pothi-divider bg-[var(--surface-canvas)]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onSelectPothi(p.id);
                        setTraditionModalOpen(false);
                      }}
                      className="text-left flex-1 min-w-0 cursor-pointer space-y-1"
                    >
                      <p className="text-xs font-mono-nums text-[var(--ink-muted)]">
                        {String(p.index).padStart(2, '0')} · {p.region}
                      </p>
                      <p
                        lang="pa"
                        className={`${gurmukhiFontClass} text-base font-medium text-[var(--ink-primary)]`}
                      >
                        {p.gurmukhiName}
                      </p>
                      <p className="text-xs font-medium text-[var(--ink-secondary)]">
                        {p.name}
                      </p>
                      <p className="text-xs text-[var(--ink-muted)] line-clamp-2">
                        {p.maryadaSummary}
                      </p>
                    </button>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          onOpenArdaas(p.id);
                          setTraditionModalOpen(false);
                        }}
                        className="rounded-lg border pothi-divider px-3 py-1.5 text-xs font-medium text-[var(--ink-secondary)] hover:border-[var(--accent-gold)] cursor-pointer min-h-[36px]"
                      >
                        Ardaas
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onSelectPothi(p.id);
                          setTraditionModalOpen(false);
                        }}
                        className={`rounded-lg px-3.5 py-1.5 text-xs font-medium cursor-pointer min-h-[36px] ${
                          selected
                            ? 'bg-[var(--accent-gold)] text-[#0B1220]'
                            : 'bg-[var(--accent-navy)] text-white dark:text-[#0B1220]'
                        }`}
                      >
                        {selected ? 'Active' : 'Select'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
