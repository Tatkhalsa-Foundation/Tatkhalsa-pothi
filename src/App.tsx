import React, { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { Footer } from './components/Footer';
import { HomeVault } from './components/HomeVault';
import { Navbar } from './components/Navbar';
import { OfflineIndicator } from './components/PWAInstallButton';
import { GRANTH_CATALOG } from './data/granthCatalog';
import type {
  AppRoute,
  BaaniCollection,
  BookmarkItem,
  CustomPothi,
  CustomPothiItem,
  GranthId,
  HistoryEntry,
  QueueItem,
  ReaderSettings,
  ReaderTarget,
  SampardaiPothi,
  SehajPaathProgress,
  SehajStats,
  Shabad,
} from './types/pothi';
import { pothiCorpusClient } from './utils/pothiCorpusClient';
import {
  DEFAULT_READER_SETTINGS,
  DEFAULT_SEHAJ_PROGRESS,
  DEFAULT_SEHAJ_STATS,
  type PothiBackupBundle,
  enqueueQueueItem,
  moveQueueItem,
  recordAngReadStats,
  recordHistoryEntry,
  removeBookmark,
  removeQueueItem,
  sanitizeReaderSettings,
  sanitizeSehajProgress,
  sanitizeSehajStats,
  toggleBookmark,
  updateGranthAng,
} from './utils/pothiCoreState';

const QueueDrawer = lazy(() =>
  import('./components/QueueDrawer').then((m) => ({ default: m.QueueDrawer })),
);
const GurbaniSearcher = lazy(() =>
  import('./components/GurbaniSearcher').then((m) => ({ default: m.GurbaniSearcher })),
);
const PothiLibrary = lazy(() =>
  import('./components/PothiLibrary').then((m) => ({ default: m.PothiLibrary })),
);
const ScriptureReader = lazy(() =>
  import('./components/ScriptureReader').then((m) => ({ default: m.ScriptureReader })),
);
const PresenterMode = lazy(() =>
  import('./components/PresenterMode').then((m) => ({ default: m.PresenterMode })),
);
const SimranCounter = lazy(() =>
  import('./components/SimranCounter').then((m) => ({ default: m.SimranCounter })),
);
const SettingsView = lazy(() =>
  import('./components/SettingsView').then((m) => ({ default: m.SettingsView })),
);

const RouteLoadingFallback: React.FC = () => (
  <div
    role="status"
    aria-live="polite"
    className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-16 text-center text-sm text-[var(--ink-muted)]"
  >
    Opening Pothi Sahib view…
  </div>
);

const STORAGE_KEYS = {
  pothiId: 'tatkhalsa.pothi.activePothiId',
  sehaj: 'tatkhalsa.pothi.sehajProgress',
  sehajStats: 'tatkhalsa.pothi.sehajStats',
  settings: 'tatkhalsa.pothi.readerSettings',
  queue: 'tatkhalsa.pothi.queue',
  bookmarks: 'tatkhalsa.pothi.bookmarks',
  customPothis: 'tatkhalsa.pothi.customPothis',
  history: 'tatkhalsa.pothi.history',
  lastTarget: 'tatkhalsa.pothi.lastReaderTarget',
} as const;

function getLocalDateKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

function normalizeRoute(pathname: string): AppRoute {
  const clean = pathname.replace(/\/+$/, '') || '/';
  if (clean === '/pothi' || clean.startsWith('/pothi/')) {
    return '/';
  }
  switch (clean) {
    case '/':
      return '/';
    case '/pothis':
      return '/pothis';
    case '/gutka':
      return '/gutka';
    case '/searcher':
      return '/searcher';
    case '/gurbani':
      return '/gurbani';
    case '/reader':
      return '/reader';
    case '/sehaj-paath':
      return '/sehaj-paath';
    case '/simran':
      return '/simran';
    case '/pothi-present':
      return '/pothi-present';
    case '/settings':
      return '/settings';
    default:
      return '/';
  }
}

function resolveInitialTargetFromUrl(activePothiId: string): ReaderTarget | null {
  try {
    const params = new URLSearchParams(window.location.search);
    const baaniParam = params.get('baani');
    if (baaniParam) {
      const normalizedBaani =
        baaniParam === 'japneesan' ? 'japji-sahib' : baaniParam;
      const pothiId = params.get('pothi') || activePothiId;
      return { mode: 'baani', baaniId: normalizedBaani, pothiId };
    }
    const granthParam = params.get('granth') as GranthId | null;
    const angParam = Number(params.get('ang'));
    if (
      granthParam &&
      granthParam in GRANTH_CATALOG &&
      Number.isFinite(angParam) &&
      angParam >= 1
    ) {
      const maxAng = GRANTH_CATALOG[granthParam].maxAng;
      return {
        mode: 'ang',
        granth: granthParam,
        ang: Math.max(1, Math.min(maxAng, Math.floor(angParam))),
      };
    }
    return null;
  } catch {
    return null;
  }
}

function readStoredJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return { ...fallback, ...JSON.parse(raw) };
  } catch {
    return fallback;
  }
}

function readStoredArray<T>(key: string, fallback: T[]): T[] {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : fallback;
  } catch {
    return fallback;
  }
}

function readStoredTarget(fallback: ReaderTarget): ReaderTarget {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.lastTarget);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as ReaderTarget;
    if (
      parsed &&
      (parsed.mode === 'ang' ||
        parsed.mode === 'shabad' ||
        parsed.mode === 'baani' ||
        parsed.mode === 'ardaas')
    ) {
      return parsed;
    }
    return fallback;
  } catch {
    return fallback;
  }
}

export const App: React.FC = () => {
  const [route, setRoute] = useState<AppRoute>(() =>
    normalizeRoute(window.location.pathname),
  );
  const [activePothiId, setActivePothiId] = useState<string>(() => {
    try {
      return window.localStorage.getItem(STORAGE_KEYS.pothiId) || 'buddha-dal';
    } catch {
      return 'buddha-dal';
    }
  });
  const [sehajProgress, setSehajProgress] = useState<SehajPaathProgress>(() =>
    sanitizeSehajProgress(readStoredJson(STORAGE_KEYS.sehaj, DEFAULT_SEHAJ_PROGRESS)),
  );
  const [sehajStats, setSehajStats] = useState<SehajStats>(() =>
    sanitizeSehajStats(readStoredJson(STORAGE_KEYS.sehajStats, DEFAULT_SEHAJ_STATS)),
  );
  const [settings, setSettings] = useState<ReaderSettings>(() =>
    sanitizeReaderSettings(readStoredJson(STORAGE_KEYS.settings, DEFAULT_READER_SETTINGS)),
  );
  const [queue, setQueue] = useState<QueueItem[]>(() =>
    readStoredArray<QueueItem>(STORAGE_KEYS.queue, []),
  );
  const [bookmarks, setBookmarks] = useState<BookmarkItem[]>(() =>
    readStoredArray<BookmarkItem>(STORAGE_KEYS.bookmarks, []),
  );
  const [customPothis, setCustomPothis] = useState<CustomPothi[]>(() =>
    readStoredArray<CustomPothi>(STORAGE_KEYS.customPothis, []),
  );
  const [history, setHistory] = useState<HistoryEntry[]>(() =>
    readStoredArray<HistoryEntry>(STORAGE_KEYS.history, []),
  );
  const [readerTarget, setReaderTarget] = useState<ReaderTarget>(() => {
    const fromUrl = resolveInitialTargetFromUrl(activePothiId);
    if (fromUrl) return fromUrl;
    return readStoredTarget({
      mode: 'ang',
      granth: 'sggs',
      ang: sanitizeSehajProgress(readStoredJson(STORAGE_KEYS.sehaj, DEFAULT_SEHAJ_PROGRESS)).sggs,
    });
  });
  const [queueOpen, setQueueOpen] = useState(false);
  const [presenterStartIndex, setPresenterStartIndex] = useState(0);

  // Consolidate legacy /pothi paths to / cleanly and strip consumed shortcut query params
  useEffect(() => {
    const clean = window.location.pathname.replace(/\/+$/, '') || '/';
    if (clean === '/pothi' || clean.startsWith('/pothi/')) {
      window.history.replaceState({}, '', '/');
    } else if (window.location.search && (clean === '/reader' || clean === '/sehaj-paath')) {
      window.history.replaceState({}, '', clean);
    }
  }, []);

  // Accidental Reload / Exit Guard during active Paath
  useEffect(() => {
    if ((route !== '/reader' && route !== '/sehaj-paath') || !settings.paathExitGuard) return;
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [route, settings.paathExitGuard]);

  // Keep Screen Awake (Wake Lock API) when enabled during Reading or Presentation
  useEffect(() => {
    const activeSurface =
      route === '/reader' || route === '/sehaj-paath' || route === '/pothi-present';
    if (!settings.keepScreenAwake || !activeSurface) return;
    if (typeof navigator === 'undefined' || !('wakeLock' in navigator)) return;

    let wakeSentinel: WakeLockSentinel | null = null;
    let disposed = false;

    const requestLock = async () => {
      try {
        if (disposed || document.visibilityState !== 'visible') return;
        wakeSentinel = await navigator.wakeLock.request('screen');
      } catch {
        // Wake Lock not permitted in iframe/battery saver
      }
    };

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        void requestLock();
      }
    };

    void requestLock();
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      disposed = true;
      document.removeEventListener('visibilitychange', onVisibility);
      if (wakeSentinel) {
        void wakeSentinel.release().catch(() => {});
      }
    };
  }, [route, settings.keepScreenAwake]);

  // Sync HTML root theme classes (Light / Warm Parchment / Dark Night)
  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove('dark', 'theme-parchment');
    if (settings.theme === 'dark') {
      root.classList.add('dark');
    } else if (settings.theme === 'parchment') {
      root.classList.add('theme-parchment');
    }
  }, [settings.theme]);

  // Persist states cleanly to localStorage
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.pothiId, activePothiId);
    } catch {
      // ignore
    }
  }, [activePothiId]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.sehaj, JSON.stringify(sehajProgress));
    } catch {
      // ignore
    }
  }, [sehajProgress]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.sehajStats, JSON.stringify(sehajStats));
    } catch {
      // ignore
    }
  }, [sehajStats]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(settings));
    } catch {
      // ignore
    }
  }, [settings]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.queue, JSON.stringify(queue));
    } catch {
      // ignore
    }
  }, [queue]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.bookmarks, JSON.stringify(bookmarks));
    } catch {
      // ignore
    }
  }, [bookmarks]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.customPothis, JSON.stringify(customPothis));
    } catch {
      // ignore
    }
  }, [customPothis]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.history, JSON.stringify(history));
    } catch {
      // ignore
    }
  }, [history]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.lastTarget, JSON.stringify(readerTarget));
    } catch {
      // ignore
    }
  }, [readerTarget]);

  // Browser back/forward navigation
  useEffect(() => {
    const onPopState = () => {
      setRoute(normalizeRoute(window.location.pathname));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = useCallback((nextRoute: AppRoute) => {
    setRoute(nextRoute);
    if (window.location.pathname !== nextRoute) {
      window.history.pushState({}, '', nextRoute);
    }
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, []);

  const handleUpdateSettings = useCallback((patch: Partial<ReaderSettings>) => {
    setSettings((prev) => sanitizeReaderSettings({ ...prev, ...patch }));
  }, []);

  const handleUpdateSehajAng = useCallback((granth: GranthId, ang: number) => {
    setSehajProgress((prev) => updateGranthAng(prev, granth, ang));
  }, []);

  const handleRecordAngRead = useCallback((granth: GranthId, ang: number) => {
    const dateKey = getLocalDateKey();
    setSehajStats((prev) => recordAngReadStats(prev, granth, ang, dateKey));
  }, []);

  const handleToggleBookmark = useCallback(
    (candidate: Omit<BookmarkItem, 'savedAt'>) => {
      setBookmarks((prev) => toggleBookmark(prev, candidate));
    },
    [],
  );

  const handleRemoveBookmark = useCallback((id: string) => {
    setBookmarks((prev) => removeBookmark(prev, id));
  }, []);

  const handleSetBookmarkFolder = useCallback((id: string, folder: string) => {
    setBookmarks((prev) =>
      prev.map((bm) => (bm.id === id ? { ...bm, folder: folder || undefined } : bm)),
    );
  }, []);

  const handleSaveCustomPothi = useCallback((pothi: CustomPothi) => {
    setCustomPothis((prev) => {
      const idx = prev.findIndex((p) => p.id === pothi.id);
      if (idx === -1) return [pothi, ...prev];
      const next = [...prev];
      next[idx] = pothi;
      return next;
    });
  }, []);

  const handleDeleteCustomPothi = useCallback((id: string) => {
    setCustomPothis((prev) => prev.filter((p) => p.id !== id));
  }, []);

  const handleImportBackup = useCallback((bundle: Partial<PothiBackupBundle>) => {
    if (bundle.activePothiId) setActivePothiId(bundle.activePothiId);
    if (bundle.settings) setSettings(bundle.settings);
    if (bundle.sehajProgress) setSehajProgress(bundle.sehajProgress);
    if (bundle.sehajStats) setSehajStats(bundle.sehajStats);
    if (bundle.bookmarks) setBookmarks(bundle.bookmarks);
    if (bundle.customPothis) setCustomPothis(bundle.customPothis);
  }, []);

  const handleResetDefaults = useCallback(() => {
    setSettings(DEFAULT_READER_SETTINGS);
  }, []);

  const handleOpenAng = useCallback(
    (granth: GranthId, ang: number, highlightTukId?: string) => {
      const meta = GRANTH_CATALOG[granth];
      const safeAng = Math.max(1, Math.min(meta.maxAng, Math.floor(ang)));
      setSehajProgress((prev) => updateGranthAng(prev, granth, safeAng));
      handleRecordAngRead(granth, safeAng);
      setReaderTarget({ mode: 'ang', granth, ang: safeAng, highlightTukId });
      setHistory((prev) =>
        recordHistoryEntry(prev, {
          id: `ang:${granth}:${safeAng}`,
          kind: 'ang',
          titleGurmukhi: meta.gurmukhiName,
          titleEnglish: `${meta.shortName} — ${meta.unitLabel} ${safeAng}`,
          subtitle: `${meta.shortName} · ${meta.unitLabel} ${safeAng} of ${meta.maxAng}`,
          granth,
          ang: safeAng,
        }),
      );
      navigate('/reader');
    },
    [handleRecordAngRead, navigate],
  );

  const handleOpenShabad = useCallback(
    (shabadId: string, highlightTukId?: string) => {
      const recordShabadHistory = (found: Shabad) => {
        const meta = GRANTH_CATALOG[found.granth];
        setHistory((prev) =>
          recordHistoryEntry(prev, {
            id: `shabad:${found.id}`,
            kind: 'shabad',
            titleGurmukhi: found.titleGurmukhi,
            titleEnglish: found.titleEnglish,
            subtitle: `${meta.shortName} · ${meta.unitLabel} ${found.ang} · ${found.raag}`,
            granth: found.granth,
            ang: found.ang,
            shabadId: found.id,
          }),
        );
      };

      void import('./data/gurbaniCorpus')
        .then(({ GURBANI_CORPUS }) => {
          const found = GURBANI_CORPUS.find((s) => s.id === shabadId);
          if (found) {
            recordShabadHistory(found);
            return;
          }
          return import('./data/fullSearchCorpus').then(({ FULL_SEARCH_CORPUS }) => {
            const match = FULL_SEARCH_CORPUS.find((s) => s.id === shabadId);
            if (match) recordShabadHistory(match);
          });
        })
        .catch(() => {});
      setReaderTarget({ mode: 'shabad', shabadId, highlightTukId });
      navigate('/reader');
    },
    [navigate],
  );

  const handleOpenBaani = useCallback(
    (baaniId: string, pothiId?: string) => {
      const resolvedPothiId = pothiId ?? activePothiId;
      setActivePothiId(resolvedPothiId);
      setReaderTarget({ mode: 'baani', baaniId, pothiId: resolvedPothiId });
      navigate('/reader');
      void import('./utils/pothiState')
        .then(({ resolveBaaniForPothi }) => {
          const resolved = resolveBaaniForPothi(resolvedPothiId, baaniId);
          if (resolved) {
            setHistory((prev) =>
              recordHistoryEntry(prev, {
                id: `baani:${resolved.pothi.id}:${resolved.baani.id}`,
                kind: 'baani',
                titleGurmukhi: resolved.baani.nameGurmukhi,
                titleEnglish: resolved.baani.nameEnglish,
                subtitle: `${resolved.pothi.name} · ${resolved.baani.timeOfDay}`,
                granth: resolved.baani.granthSource,
                baaniId: resolved.baani.id,
                pothiId: resolved.pothi.id,
              }),
            );
          }
        })
        .catch(() => {});
    },
    [activePothiId, navigate],
  );

  const handleOpenArdaas = useCallback(
    (pothiId: string) => {
      setActivePothiId(pothiId);
      setReaderTarget({ mode: 'ardaas', pothiId });
      navigate('/reader');
      void import('./utils/pothiState')
        .then(({ getPothiById }) => {
          const pothi = getPothiById(pothiId);
          setHistory((prev) =>
            recordHistoryEntry(prev, {
              id: `ardaas:${pothi.id}`,
              kind: 'ardaas',
              titleGurmukhi: pothi.ardaas.titleGurmukhi,
              titleEnglish: pothi.ardaas.titleEnglish,
              subtitle: `${pothi.name} · Sampardai Ardaas`,
              granth: 'dasam',
              pothiId: pothi.id,
            }),
          );
        })
        .catch(() => {});
    },
    [navigate],
  );

  const handleOpenSavedItem = useCallback(
    (item: Pick<BookmarkItem, 'kind' | 'granth' | 'ang' | 'shabadId' | 'baaniId' | 'pothiId'>) => {
      if (item.kind === 'baani' && item.baaniId) {
        handleOpenBaani(item.baaniId, item.pothiId);
      } else if (item.kind === 'ardaas' && item.pothiId) {
        handleOpenArdaas(item.pothiId);
      } else if (item.kind === 'shabad' && item.shabadId) {
        handleOpenShabad(item.shabadId);
      } else if (item.granth && item.ang) {
        handleOpenAng(item.granth, item.ang);
      }
    },
    [handleOpenAng, handleOpenArdaas, handleOpenBaani, handleOpenShabad],
  );

  const handleEnqueueShabad = useCallback((shabad: Shabad) => {
    const meta = GRANTH_CATALOG[shabad.granth];
    const item: QueueItem = {
      id: `shabad:${shabad.id}`,
      sourceType: 'shabad',
      sourceId: shabad.id,
      titleGurmukhi: shabad.titleGurmukhi,
      titleEnglish: shabad.titleEnglish,
      subtitle: `${meta.shortName} · ${meta.unitLabel} ${shabad.ang} · ${shabad.raag}`,
      granth: shabad.granth,
      ang: shabad.ang,
      tuks: shabad.tuks,
    };
    setQueue((prev) => enqueueQueueItem(prev, item));
  }, []);

  const handleEnqueueBaani = useCallback(
    (baani: BaaniCollection, pothi: SampardaiPothi) => {
      if (!baani.tkBaniId) return;
      void import('./utils/pothiState').then(({ resolveBaaniForPothi }) => {
        const resolved = resolveBaaniForPothi(pothi.id, baani.id);
        if (!resolved || !baani.tkBaniId) return;
        return pothiCorpusClient.getBani(baani.tkBaniId).then((payload) => {
          if (!payload) return;
          const item: QueueItem = {
            id: `baani:${pothi.id}:${baani.id}`,
            sourceType: 'baani',
            sourceId: baani.id,
            titleGurmukhi: baani.nameGurmukhi,
            titleEnglish: `${baani.nameEnglish} (${pothi.name})`,
            subtitle: `${pothi.name} · ${baani.timeOfDay}`,
            granth: baani.granthSource,
            tuks: [pothi.manglacharan, ...payload.tuks],
          };
          setQueue((prev) => enqueueQueueItem(prev, item));
        });
      });
    },
    [],
  );

  const handleEnqueueCustomItem = useCallback(
    (item: CustomPothiItem) => {
      if (item.baaniId) {
        void Promise.all([
          import('./data/baniCatalog'),
          import('./utils/pothiState'),
        ]).then(([{ BANI_CATALOG }, { getPothiById }]) => {
          const entry = BANI_CATALOG.find((b) => b.slug === item.baaniId);
          if (!entry) return;
          const pothi = getPothiById(activePothiId);
          return pothiCorpusClient.getBani(entry.tkBaniId).then((payload) => {
            if (!payload) return;
            setQueue((prev) =>
              enqueueQueueItem(prev, {
                id: `baani:${pothi.id}:${entry.slug}`,
                sourceType: 'baani',
                sourceId: entry.slug,
                titleGurmukhi: entry.nameGurmukhi,
                titleEnglish: `${entry.nameEnglish} (${pothi.name})`,
                subtitle: `${pothi.name} · ${entry.timeOfDay}`,
                granth: entry.granthSource,
                tuks: [pothi.manglacharan, ...payload.tuks],
              }),
            );
          });
        });
      } else if (item.ang) {
        void pothiCorpusClient.getAng(item.granth, item.ang).then((payload) => {
          const meta = GRANTH_CATALOG[item.granth];
          setQueue((prev) =>
            enqueueQueueItem(prev, {
              id: `ang:${item.granth}:${item.ang}`,
              sourceType: 'shabad',
              sourceId: `ang-${item.granth}-${item.ang}`,
              titleGurmukhi: payload.headingGurmukhi,
              titleEnglish: payload.headingEnglish,
              subtitle: `${meta.shortName} · ${meta.unitLabel} ${item.ang}`,
              granth: item.granth,
              ang: item.ang,
              tuks: payload.tuks,
            }),
          );
        });
      }
    },
    [activePothiId],
  );

  const handleEnqueueItem = useCallback((item: QueueItem) => {
    setQueue((prev) => enqueueQueueItem(prev, item));
  }, []);

  const handleLaunchPresenterWithItem = useCallback(
    (item: QueueItem) => {
      setQueue((prev) => {
        const next = enqueueQueueItem(prev, item);
        const idx = next.findIndex((q) => q.id === item.id);
        setPresenterStartIndex(Math.max(0, idx));
        return next;
      });
      navigate('/pothi-present');
    },
    [navigate],
  );

  const handleOpenQueueItemInReader = useCallback(
    (item: QueueItem) => {
      if (item.sourceType === 'shabad') {
        handleOpenShabad(item.sourceId);
      } else if (item.id.startsWith('ardaas:')) {
        handleOpenArdaas(item.id.replace('ardaas:', ''));
      } else {
        const parts = item.id.split(':');
        const pothiId = parts[1] ?? activePothiId;
        handleOpenBaani(item.sourceId, pothiId);
      }
    },
    [activePothiId, handleOpenArdaas, handleOpenBaani, handleOpenShabad],
  );

  const isPresenterRoute = route === '/pothi-present';
  const isImmersiveReaderRoute = route === '/reader' || route === '/sehaj-paath';

  return (
    <div className="min-h-screen flex flex-col bg-[var(--surface-canvas)] text-[var(--ink-primary)]">
      {!isPresenterRoute && !isImmersiveReaderRoute && (
        <>
          <Navbar
            currentRoute={route}
            onNavigate={navigate}
            queueCount={queue.length}
            onOpenQueue={() => setQueueOpen(true)}
          />
          <OfflineIndicator />
        </>
      )}

      {isPresenterRoute ? (
        <Suspense fallback={<RouteLoadingFallback />}>
          <PresenterMode
            queue={queue}
            initialQueueIndex={presenterStartIndex}
            settings={settings}
            onUpdateSettings={handleUpdateSettings}
            onOpenQueue={() => setQueueOpen(true)}
            onExit={() => navigate('/reader')}
          />
        </Suspense>
      ) : (
        <>
          {isImmersiveReaderRoute && <OfflineIndicator />}
          <main className="flex-1">
            {route === '/' && (
              <HomeVault
                activePothiId={activePothiId}
                onSelectPothi={setActivePothiId}
                sehajProgress={sehajProgress}
                settings={settings}
                onNavigate={navigate}
                onOpenAng={handleOpenAng}
                onOpenBaani={handleOpenBaani}
                onOpenArdaas={handleOpenArdaas}
                onEnqueueShabad={handleEnqueueShabad}
                queue={queue}
                bookmarks={bookmarks}
                history={history}
                onRemoveBookmark={handleRemoveBookmark}
                onOpenBookmark={handleOpenSavedItem}
                onOpenHistory={handleOpenSavedItem}
              />
            )}

            {(route === '/pothis' || route === '/gutka') && (
              <Suspense fallback={<RouteLoadingFallback />}>
                <PothiLibrary
                  activePothiId={activePothiId}
                  onSelectPothi={setActivePothiId}
                  onOpenBaani={handleOpenBaani}
                  onOpenArdaas={handleOpenArdaas}
                  onOpenAng={handleOpenAng}
                  onEnqueueBaani={handleEnqueueBaani}
                  onEnqueueCustomItem={handleEnqueueCustomItem}
                  queue={queue}
                  bookmarks={bookmarks}
                  onRemoveBookmark={handleRemoveBookmark}
                  onOpenBookmark={handleOpenSavedItem}
                  onSetBookmarkFolder={handleSetBookmarkFolder}
                  customPothis={customPothis}
                  onSaveCustomPothi={handleSaveCustomPothi}
                  onDeleteCustomPothi={handleDeleteCustomPothi}
                  settings={settings}
                />
              </Suspense>
            )}

            {(route === '/searcher' || route === '/gurbani') && (
              <Suspense fallback={<RouteLoadingFallback />}>
                <GurbaniSearcher
                  onOpenShabad={handleOpenShabad}
                  onOpenAng={handleOpenAng}
                  onOpenBaani={handleOpenBaani}
                  onOpenArdaas={handleOpenArdaas}
                  onEnqueueShabad={handleEnqueueShabad}
                  onToggleBookmark={handleToggleBookmark}
                  bookmarks={bookmarks}
                  queue={queue}
                />
              </Suspense>
            )}

            {isImmersiveReaderRoute && (
              <Suspense fallback={<RouteLoadingFallback />}>
                <ScriptureReader
                  target={readerTarget}
                  onChangeTarget={setReaderTarget}
                  sehajProgress={sehajProgress}
                  sehajStats={sehajStats}
                  onUpdateSehajAng={handleUpdateSehajAng}
                  onRecordAngRead={handleRecordAngRead}
                  settings={settings}
                  onUpdateSettings={handleUpdateSettings}
                  queue={queue}
                  onEnqueueCurrent={handleEnqueueItem}
                  onLaunchPresenterWithItem={handleLaunchPresenterWithItem}
                  bookmarks={bookmarks}
                  onToggleBookmark={handleToggleBookmark}
                  onOpenBookmark={handleOpenSavedItem}
                  onBack={() => {
                    if (window.history.length > 1) {
                      window.history.back();
                    } else {
                      navigate('/');
                    }
                  }}
                  onNavigate={navigate}
                  onOpenQueue={() => setQueueOpen(true)}
                />
              </Suspense>
            )}

            {route === '/simran' && (
              <Suspense fallback={<RouteLoadingFallback />}>
                <SimranCounter
                  settings={settings}
                  onOpenBaani={handleOpenBaani}
                  onNavigate={navigate}
                />
              </Suspense>
            )}

            {route === '/settings' && (
              <Suspense fallback={<RouteLoadingFallback />}>
                <SettingsView
                  settings={settings}
                  onUpdateSettings={handleUpdateSettings}
                  activePothiId={activePothiId}
                  onSelectPothi={setActivePothiId}
                  sehajProgress={sehajProgress}
                  sehajStats={sehajStats}
                  bookmarks={bookmarks}
                  customPothis={customPothis}
                  onImportBackup={handleImportBackup}
                  onResetDefaults={handleResetDefaults}
                  onLaunchPresenter={() => navigate('/pothi-present')}
                />
              </Suspense>
            )}
          </main>

          {!isImmersiveReaderRoute && <Footer onNavigate={navigate} />}
        </>
      )}

      {queueOpen && (
        <Suspense fallback={null}>
          <QueueDrawer
            open={queueOpen}
            onClose={() => setQueueOpen(false)}
            queue={queue}
            onRemove={(id) => setQueue((prev) => removeQueueItem(prev, id))}
            onMove={(id, dir) => setQueue((prev) => moveQueueItem(prev, id, dir))}
            onClear={() => setQueue([])}
            onOpenInReader={handleOpenQueueItemInReader}
            onLaunchPresenter={(idx = 0) => {
              setPresenterStartIndex(idx);
              navigate('/pothi-present');
            }}
          />
        </Suspense>
      )}
    </div>
  );
};

export default App;
