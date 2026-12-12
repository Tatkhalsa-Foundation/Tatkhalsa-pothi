import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookMarked,
  BookOpenText,
  Check,
  ChevronUp,
  Compass,
  Flame,
  Layers,
  MonitorPlay,
  Moon,
  ShieldAlert,
  SlidersHorizontal,
  Sun,
  Trophy,
  X,
} from 'lucide-react';
import { FULL_SEARCH_CORPUS } from '../data/fullSearchCorpus';
import {
  GRANTH_CATALOG,
  GRANTH_LIST,
  getRaagForSggsAng,
} from '../data/gurbaniCorpus';
import type {
  BookmarkItem,
  GranthId,
  GurmukhiFont,
  LineSpacingMode,
  QueueItem,
  ReaderSettings,
  ReaderTarget,
  SehajPaathProgress,
  SehajStats,
  ThemeMode,
  Tuk,
} from '../types/pothi';
import { formatGranthSectionLabel } from '../utils/gurbaniSearch';
import {
  type AngPayload,
  pothiCorpusClient,
} from '../utils/pothiCorpusClient';
import { DEFAULT_SEHAJ_STATS, getBaniSequenceForPothi, getPothiById, resolveBaaniForPothi } from '../utils/pothiState';
import { SanthyaAudioBar } from './SanthyaAudioBar';
import { TukLine } from './TukLine';

interface ScriptureReaderProps {
  target: ReaderTarget;
  onChangeTarget: (next: ReaderTarget) => void;
  sehajProgress: SehajPaathProgress;
  sehajStats?: SehajStats;
  onUpdateSehajAng: (granth: GranthId, ang: number) => void;
  onRecordAngRead?: (granth: GranthId, ang: number) => void;
  settings: ReaderSettings;
  onUpdateSettings: (patch: Partial<ReaderSettings>) => void;
  queue: QueueItem[];
  onEnqueueCurrent: (item: QueueItem) => void;
  onLaunchPresenterWithItem: (item: QueueItem) => void;
  bookmarks: BookmarkItem[];
  onToggleBookmark: (candidate: Omit<BookmarkItem, 'savedAt'>) => void;
  onOpenBookmark: (bookmark: BookmarkItem) => void;
}

const GRANTH_SHABADS = FULL_SEARCH_CORPUS.filter(
  (s) => !s.baaniId && !s.pothiId,
);

const COMPACT_GRANTH_LABEL: Record<GranthId, string> = {
  sggs: 'SGGSJ',
  dasam: 'SGDGSJ',
  sarbloh: 'SGSGSJ',
  bgv: 'Bhai Gurdas Ji',
  bnl: 'Bhai Nand Lal Ji',
};

const MAX_WINDOW_ANGS = 9;

function buildBundledAngPayload(granth: GranthId, requestedAng: number): AngPayload {
  const meta = GRANTH_CATALOG[granth];
  const ang = Math.max(1, Math.min(meta.maxAng, Math.floor(requestedAng)));
  const matches = GRANTH_SHABADS.filter((s) => s.granth === granth && s.ang === ang);

  if (matches.length > 0) {
    const first = matches[0];
    return {
      granth,
      ang,
      maxAng: meta.maxAng,
      unitLabel: meta.unitLabel,
      headingGurmukhi: first.titleGurmukhi,
      headingEnglish: `${meta.shortName} — ${meta.unitLabel} ${ang}`,
      raag: first.raag,
      author: first.author,
      tuks: matches.flatMap((s) => s.tuks),
      source: 'bundled',
    };
  }

  const sggsSection = granth === 'sggs' ? getRaagForSggsAng(ang) : null;
  return {
    granth,
    ang,
    maxAng: meta.maxAng,
    unitLabel: meta.unitLabel,
    headingGurmukhi: sggsSection ? sggsSection.gurmukhi : meta.gurmukhiName,
    headingEnglish: `${meta.shortName} — ${meta.unitLabel} ${ang}`,
    raag: sggsSection ? sggsSection.raag : meta.shortName,
    author: meta.fullName,
    tuks: [],
    source: 'bundled',
  };
}

export const ScriptureReader: React.FC<ScriptureReaderProps> = ({
  target,
  onChangeTarget,
  sehajProgress,
  sehajStats = DEFAULT_SEHAJ_STATS,
  onUpdateSehajAng,
  onRecordAngRead,
  settings,
  onUpdateSettings,
  queue,
  onEnqueueCurrent,
  onLaunchPresenterWithItem,
  bookmarks,
  onToggleBookmark,
  onOpenBookmark,
}) => {
  // Mobile: controls collapsed by default so Gurbani is immediately visible.
  const [showControls, setShowControls] = useState(() => typeof window === 'undefined' || window.innerWidth >= 768);
  const [showBookmarksPanel, setShowBookmarksPanel] = useState(false);
  const [showJumpModal, setShowJumpModal] = useState(false);
  const [angInput, setAngInput] = useState('');
  const [activeTukIndex, setActiveTukIndex] = useState<number | null>(null);

  // Windowed Infinite Ang Scrolling state (active when target.mode === 'ang')
  const [loadedAngs, setLoadedAngs] = useState<AngPayload[]>(() =>
    target.mode === 'ang' ? [buildBundledAngPayload(target.granth, target.ang)] : [],
  );
  const [visibleAng, setVisibleAng] = useState<number>(
    target.mode === 'ang' ? target.ang : 1,
  );
  const [visibleRaag, setVisibleRaag] = useState<string>('');
  const [loadingEdge, setLoadingEdge] = useState<'prev' | 'next' | null>(null);

  // Lazy-loaded Public-Domain Teeka / Arth state (ONLY fetched when settings.showTeeka is ON)
  const [teekaByTukId, setTeekaByTukId] = useState<Record<string, string>>({});
  const [teekaStatus, setTeekaStatus] = useState<'idle' | 'loading' | 'ready' | 'unavailable'>('idle');
  const queriedTeekaIdsRef = useRef<Set<string>>(new Set());

  // Full Bani text from SQLite (tk_bani_lines), with continuous next-Bani scroll.
  const [loadedBanis, setLoadedBanis] = useState<Array<{ slug: string; tuks: Tuk[] }>>([]);
  const [baniLoading, setBaniLoading] = useState(false);
  const baniSentinelRef = useRef<HTMLDivElement | null>(null);
  const loadingBaniRef = useRef(false);

  const tukRefs = useRef<Array<HTMLDivElement | null>>([]);
  const angSectionRefs = useRef<Map<number, HTMLElement>>(new Map());
  const topSentinelRef = useRef<HTMLDivElement | null>(null);
  const bottomSentinelRef = useRef<HTMLDivElement | null>(null);
  const loadingEdgeRef = useRef<'prev' | 'next' | null>(null);
  const pendingPrependScrollHeightRef = useRef<number | null>(null);
  const hasUserScrolledRef = useRef(false);
  const jumpInputRef = useRef<HTMLInputElement | null>(null);

  const gurmukhiFontClass =
    settings.fontFamily === 'Noto Serif Gurmukhi'
      ? 'font-gurmukhi-serif'
      : 'font-gurmukhi-noto';

  useEffect(() => {
    setActiveTukIndex(null);
  }, [target]);

  // Nitnem / Sundar Gutka mode: ONLY original Gurmukhi by default.
  useEffect(() => {
    if (target.mode === 'baani') {
      onUpdateSettings({ showTransliteration: false, showTeeka: false });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target.mode, target.mode === 'baani' ? target.baaniId : '']);

  const loadBani = useCallback(async (slug: string, pothiId: string) => {
    const data = resolveBaaniForPothi(pothiId, slug);
    if (!data?.baani.tkBaniId) return null;
    const payload = await pothiCorpusClient.getBani(data.baani.tkBaniId);
    if (!payload) return null;
    const variant = data.pothi.baaniVariants[slug];
    return {
      slug,
      tuks: [
        data.pothi.manglacharan,
        ...(variant?.extraOpeningTuks ?? []),
        ...payload.tuks,
        ...(variant?.extraClosingTuks ?? []),
      ],
    };
  }, []);

  useEffect(() => {
    if (target.mode !== 'baani') { setLoadedBanis([]); return; }
    let cancelled = false;
    setBaniLoading(true);
    setLoadedBanis([]);
    void loadBani(target.baaniId, target.pothiId).then((loaded) => {
      if (cancelled) return;
      setLoadedBanis(loaded ? [loaded] : []);
      setBaniLoading(false);
    });
    return () => { cancelled = true; };
  }, [target, loadBani]);

  const appendNextBani = useCallback(async () => {
    if (target.mode !== 'baani' || loadingBaniRef.current || loadedBanis.length === 0) return;
    const sequence = getBaniSequenceForPothi(target.pothiId);
    const lastSlug = loadedBanis[loadedBanis.length - 1].slug;
    const idx = sequence.findIndex((b) => b.id === lastSlug);
    const next = sequence[idx + 1];
    if (!next) return;
    loadingBaniRef.current = true;
    setBaniLoading(true);
    try {
      const loaded = await loadBani(next.id, target.pothiId);
      if (loaded) setLoadedBanis((prev) => prev.some((b) => b.slug === loaded.slug) ? prev : [...prev, loaded]);
    } finally {
      loadingBaniRef.current = false;
      setBaniLoading(false);
    }
  }, [target, loadedBanis, loadBani]);

  useEffect(() => {
    if (target.mode !== 'baani' || typeof IntersectionObserver === 'undefined') return;
    const el = baniSentinelRef.current;
    if (!el) return;
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) void appendNextBani();
    }, { rootMargin: '300px 0px' });
    observer.observe(el);
    return () => observer.disconnect();
  }, [target.mode, appendNextBani]);

  useEffect(() => {
    const onScroll = () => {
      if (window.scrollY > 40) {
        hasUserScrolledRef.current = true;
      }
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (activeTukIndex !== null) {
      const el = tukRefs.current[activeTukIndex];
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }
  }, [activeTukIndex]);

  // Focus jump input when Jump-to-Ang modal opens & close on Escape
  useEffect(() => {
    if (!showJumpModal) return;
    jumpInputRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowJumpModal(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showJumpModal]);

  // Initialize / reset Ang window when entering or jumping in Ang mode
  const targetGranth = target.mode === 'ang' ? target.granth : null;
  const targetAng = target.mode === 'ang' ? target.ang : null;

  useEffect(() => {
    if (target.mode !== 'ang' || !targetGranth || targetAng === null) {
      setLoadedAngs([]);
      return;
    }

    let cancelled = false;
    hasUserScrolledRef.current = false;
    loadingEdgeRef.current = null;
    setLoadingEdge(null);

    const immediate = buildBundledAngPayload(targetGranth, targetAng);
    setLoadedAngs([immediate]);
    setVisibleAng(immediate.ang);
    setVisibleRaag(immediate.raag);

    void pothiCorpusClient.getAng(targetGranth, targetAng).then((payload) => {
      if (cancelled) return;
      setLoadedAngs((prev) => {
        if (prev.length === 0 || prev[0].granth !== payload.granth) return [payload];
        return prev.map((item) => (item.ang === payload.ang ? payload : item));
      });
      setVisibleAng(payload.ang);
      setVisibleRaag(payload.raag);
      onRecordAngRead?.(payload.granth, payload.ang);
    });

    return () => {
      cancelled = true;
    };
  }, [target.mode, targetGranth, targetAng, onRecordAngRead]);

  // Preserve viewport scroll position seamlessly after prepending Ang - 1
  useLayoutEffect(() => {
    if (pendingPrependScrollHeightRef.current === null) return;
    const prevHeight = pendingPrependScrollHeightRef.current;
    pendingPrependScrollHeightRef.current = null;
    const delta = document.documentElement.scrollHeight - prevHeight;
    if (delta > 0) {
      window.scrollBy(0, delta);
    }
  }, [loadedAngs]);

  const appendNextAng = useCallback(async () => {
    if (target.mode !== 'ang' || loadingEdgeRef.current !== null) return;
    const last = loadedAngs[loadedAngs.length - 1];
    if (!last || last.ang >= last.maxAng) return;

    const nextAngNum = last.ang + 1;
    loadingEdgeRef.current = 'next';
    setLoadingEdge('next');
    try {
      const payload = await pothiCorpusClient.getAng(last.granth, nextAngNum);
      setLoadedAngs((prev) => {
        if (prev.some((p) => p.ang === payload.ang && p.granth === payload.granth)) {
          return prev;
        }
        const next = [...prev, payload];
        return next.length > MAX_WINDOW_ANGS ? next.slice(next.length - MAX_WINDOW_ANGS) : next;
      });
    } finally {
      loadingEdgeRef.current = null;
      setLoadingEdge(null);
    }
  }, [target.mode, loadedAngs]);

  const prependPrevAng = useCallback(async () => {
    if (target.mode !== 'ang' || loadingEdgeRef.current !== null) return;
    const first = loadedAngs[0];
    if (!first || first.ang <= 1) return;

    const prevAngNum = first.ang - 1;
    loadingEdgeRef.current = 'prev';
    setLoadingEdge('prev');
    try {
      const payload = await pothiCorpusClient.getAng(first.granth, prevAngNum);
      pendingPrependScrollHeightRef.current = document.documentElement.scrollHeight;
      setLoadedAngs((prev) => {
        if (prev.some((p) => p.ang === payload.ang && p.granth === payload.granth)) {
          pendingPrependScrollHeightRef.current = null;
          return prev;
        }
        const next = [payload, ...prev];
        return next.length > MAX_WINDOW_ANGS ? next.slice(0, MAX_WINDOW_ANGS) : next;
      });
    } finally {
      loadingEdgeRef.current = null;
      setLoadingEdge(null);
    }
  }, [target.mode, loadedAngs]);

  // Bottom sentinel IntersectionObserver — seamlessly append Ang + 1
  useEffect(() => {
    if (target.mode !== 'ang' || typeof IntersectionObserver === 'undefined') return;
    const el = bottomSentinelRef.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          void appendNextAng();
        }
      },
      { rootMargin: '300px 0px' },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [target.mode, appendNextAng]);

  // Top sentinel IntersectionObserver — seamlessly prepend Ang - 1 once user scrolls up
  useEffect(() => {
    if (target.mode !== 'ang' || typeof IntersectionObserver === 'undefined') return;
    const el = topSentinelRef.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (
          hasUserScrolledRef.current &&
          entries.some((entry) => entry.isIntersecting)
        ) {
          void prependPrevAng();
        }
      },
      { rootMargin: '120px 0px' },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [target.mode, prependPrevAng]);

  // Live Sticky Ang & Raag Observer + auto-save Sehaj Paath progress
  useEffect(() => {
    if (
      target.mode !== 'ang' ||
      loadedAngs.length === 0 ||
      typeof IntersectionObserver === 'undefined'
    ) {
      return;
    }

    const granth = target.granth;
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible.length === 0) return;

        const angAttr = visible[0].target.getAttribute('data-ang-number');
        const raagAttr = visible[0].target.getAttribute('data-ang-raag') ?? '';
        const parsedAng = angAttr ? Number.parseInt(angAttr, 10) : NaN;
        if (!Number.isNaN(parsedAng)) {
          setVisibleAng(parsedAng);
          if (raagAttr) setVisibleRaag(raagAttr);
          onUpdateSehajAng(granth, parsedAng);
          onRecordAngRead?.(granth, parsedAng);
        }
      },
      { rootMargin: '-20% 0px -55% 0px', threshold: [0, 0.1, 0.35, 0.6] },
    );

    angSectionRefs.current.forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, [target, loadedAngs, onUpdateSehajAng, onRecordAngRead]);

  // Resolve active non-Ang reading content (or summary metadata for Ang mode)
  const resolved = useMemo(() => {
    if (target.mode === 'baani') {
      const data = resolveBaaniForPothi(target.pothiId, target.baaniId);
      if (data) {
        const fullTuks = loadedBanis.find((b) => b.slug === target.baaniId)?.tuks ?? [];
        const queueItem: QueueItem = {
          id: `baani:${data.pothi.id}:${data.baani.id}`,
          sourceType: 'baani',
          sourceId: data.baani.id,
          titleGurmukhi: data.baani.nameGurmukhi,
          titleEnglish: `${data.baani.nameEnglish} (${data.pothi.name})`,
          subtitle: `${data.pothi.name} · ${data.baani.timeOfDay}`,
          granth: data.baani.granthSource,
          tuks: fullTuks,
        };
        const bookmarkCandidate: Omit<BookmarkItem, 'savedAt'> = {
          id: `baani:${data.pothi.id}:${data.baani.id}`,
          kind: 'baani',
          titleGurmukhi: data.baani.nameGurmukhi,
          titleEnglish: data.baani.nameEnglish,
          subtitle: `${data.pothi.name} · ${data.baani.timeOfDay}`,
          granth: data.baani.granthSource,
          baaniId: data.baani.id,
          pothiId: data.pothi.id,
        };
        return {
          headingGurmukhi: data.baani.nameGurmukhi,
          headingEnglish: data.baani.nameEnglish,
          metaLine: `${data.pothi.name} · ${data.baani.timeOfDay} · ${GRANTH_CATALOG[data.baani.granthSource].shortName}`,
          maryadaNote: data.openingNote,
          tuks: fullTuks,
          queueItem,
          bookmarkCandidate,
          activeGranth: data.baani.granthSource,
          activeAng: null as number | null,
          activeRaag: data.baani.timeOfDay,
          highlightTukId: undefined as string | undefined,
        };
      }
    }

    if (target.mode === 'ardaas') {
      const pothi = getPothiById(target.pothiId);
      const queueItem: QueueItem = {
        id: `ardaas:${pothi.id}`,
        sourceType: 'baani',
        sourceId: `ardaas-${pothi.id}`,
        titleGurmukhi: pothi.ardaas.titleGurmukhi,
        titleEnglish: pothi.ardaas.titleEnglish,
        subtitle: `${pothi.name} Isolated Ardaas`,
        granth: 'dasam',
        tuks: pothi.ardaas.tuks,
      };
      const bookmarkCandidate: Omit<BookmarkItem, 'savedAt'> = {
        id: `ardaas:${pothi.id}`,
        kind: 'ardaas',
        titleGurmukhi: pothi.ardaas.titleGurmukhi,
        titleEnglish: pothi.ardaas.titleEnglish,
        subtitle: `${pothi.name} · Isolated Sampardai Ardaas`,
        granth: 'dasam',
        pothiId: pothi.id,
      };
      return {
        headingGurmukhi: pothi.ardaas.titleGurmukhi,
        headingEnglish: pothi.ardaas.titleEnglish,
        metaLine: `${pothi.lineage} · ${pothi.region}`,
        maryadaNote: pothi.ardaas.maryadaNote,
        tuks: pothi.ardaas.tuks,
        queueItem,
        bookmarkCandidate,
        activeGranth: 'dasam' as GranthId,
        activeAng: null as number | null,
        activeRaag: 'Sampardai Ardaas',
        highlightTukId: undefined as string | undefined,
      };
    }

    if (target.mode === 'shabad') {
      const shabad =
        FULL_SEARCH_CORPUS.find((s) => s.id === target.shabadId) ??
        GRANTH_SHABADS[0];
      const meta = GRANTH_CATALOG[shabad.granth];
      const queueItem: QueueItem = {
        id: `shabad:${shabad.id}`,
        sourceType: 'shabad',
        sourceId: shabad.id,
        titleGurmukhi: shabad.titleGurmukhi,
        titleEnglish: shabad.titleEnglish,
        subtitle: `${meta.shortName} · ${meta.unitLabel} ${shabad.ang}`,
        granth: shabad.granth,
        ang: shabad.ang,
        tuks: shabad.tuks,
      };
      const bookmarkCandidate: Omit<BookmarkItem, 'savedAt'> = {
        id: `shabad:${shabad.id}`,
        kind: 'shabad',
        titleGurmukhi: shabad.titleGurmukhi,
        titleEnglish: shabad.titleEnglish,
        subtitle: `${meta.shortName} · ${meta.unitLabel} ${shabad.ang} · ${shabad.raag}`,
        granth: shabad.granth,
        ang: shabad.ang,
        shabadId: shabad.id,
      };
      return {
        headingGurmukhi: shabad.titleGurmukhi,
        headingEnglish: shabad.titleEnglish,
        metaLine: `${meta.shortName} · ${meta.unitLabel} ${shabad.ang} · ${shabad.raag} · ${shabad.author}`,
        maryadaNote: null as string | null,
        tuks: shabad.tuks,
        queueItem,
        bookmarkCandidate,
        activeGranth: shabad.granth,
        activeAng: shabad.ang,
        activeRaag: shabad.raag,
        highlightTukId: target.highlightTukId,
      };
    }

    // Mode: 'ang' — derive active metadata from currently visible Ang in the sliding window
    const granth: GranthId = target.mode === 'ang' ? target.granth : 'sggs';
    const meta = GRANTH_CATALOG[granth];
    const currentAngPayload =
      loadedAngs.find((a) => a.ang === visibleAng) ??
      loadedAngs[0] ??
      buildBundledAngPayload(granth, target.mode === 'ang' ? target.ang : 1);

    const queueItem: QueueItem | null =
      currentAngPayload.tuks.length > 0
        ? {
            id: `ang:${granth}:${currentAngPayload.ang}`,
            sourceType: 'shabad',
            sourceId: `ang-${granth}-${currentAngPayload.ang}`,
            titleGurmukhi: currentAngPayload.headingGurmukhi,
            titleEnglish: currentAngPayload.headingEnglish,
            subtitle: `${meta.shortName} · ${meta.unitLabel} ${currentAngPayload.ang}`,
            granth,
            ang: currentAngPayload.ang,
            tuks: currentAngPayload.tuks,
          }
        : null;

    const bookmarkCandidate: Omit<BookmarkItem, 'savedAt'> = {
      id: `ang:${granth}:${currentAngPayload.ang}`,
      kind: 'ang',
      titleGurmukhi: currentAngPayload.headingGurmukhi,
      titleEnglish: currentAngPayload.headingEnglish,
      subtitle: `${meta.shortName} · ${meta.unitLabel} ${currentAngPayload.ang} of ${meta.maxAng} · ${currentAngPayload.raag}`,
      granth,
      ang: currentAngPayload.ang,
    };

    return {
      headingGurmukhi: currentAngPayload.headingGurmukhi,
      headingEnglish: currentAngPayload.headingEnglish,
      metaLine: `${meta.shortName} · ${meta.unitLabel} ${currentAngPayload.ang} of ${meta.maxAng} · ${currentAngPayload.raag}`,
      maryadaNote: null as string | null,
      tuks: currentAngPayload.tuks,
      queueItem,
      bookmarkCandidate,
      activeGranth: granth,
      activeAng: currentAngPayload.ang,
      activeRaag: visibleRaag || currentAngPayload.raag,
      highlightTukId: target.mode === 'ang' ? target.highlightTukId : undefined,
    };
  }, [target, loadedAngs, loadedBanis, visibleAng, visibleRaag]);

  // Collect all currently rendered Tuks for lazy Teeka fetching ONLY when settings.showTeeka is ON
  const allDisplayedTuks: Tuk[] = useMemo(() => {
    if (target.mode === 'ang') return loadedAngs.flatMap((a) => a.tuks);
    if (target.mode === 'baani') return loadedBanis.flatMap((b) => b.tuks);
    return resolved.tuks;
  }, [target.mode, loadedAngs, loadedBanis, resolved.tuks]);

  useEffect(() => {
    if (!settings.showTeeka) return;
    const unqueried = allDisplayedTuks.filter(
      (t) => !queriedTeekaIdsRef.current.has(t.id),
    );
    if (unqueried.length === 0) return;

    let cancelled = false;
    unqueried.forEach((t) => queriedTeekaIdsRef.current.add(t.id));
    setTeekaStatus('loading');

    void pothiCorpusClient
      .getLazyTeeka(unqueried.map((t) => t.id))
      .then((result) => {
        if (cancelled) return;
        if (Object.keys(result.teekaByTukId).length > 0) {
          setTeekaByTukId((prev) => ({ ...prev, ...result.teekaByTukId }));
        }
        setTeekaStatus(result.teekaAvailable ? 'ready' : 'unavailable');
      });

    return () => {
      cancelled = true;
    };
  }, [settings.showTeeka, allDisplayedTuks]);

  const isQueued = resolved.queueItem
    ? queue.some((q) => q.id === resolved.queueItem?.id)
    : false;

  const isBookmarked = bookmarks.some(
    (b) => b.id === resolved.bookmarkCandidate.id,
  );

  const handleSelectGranth = (granth: GranthId) => {
    const savedAng = sehajProgress[granth] ?? 1;
    onChangeTarget({ mode: 'ang', granth, ang: savedAng });
  };

  const handleStepAng = (delta: number) => {
    const granth = resolved.activeGranth;
    const current = resolved.activeAng ?? sehajProgress[granth] ?? 1;
    const meta = GRANTH_CATALOG[granth];
    const next = Math.max(1, Math.min(meta.maxAng, current + delta));
    onUpdateSehajAng(granth, next);
    onChangeTarget({ mode: 'ang', granth, ang: next });
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  const handleJumpSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const granth = resolved.activeGranth;
    const meta = GRANTH_CATALOG[granth];
    const num = Number.parseInt(angInput.trim(), 10);
    if (!Number.isNaN(num) && num >= 1 && num <= meta.maxAng) {
      onUpdateSehajAng(granth, num);
      onChangeTarget({ mode: 'ang', granth, ang: num });
      setAngInput('');
      setShowJumpModal(false);
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    }
  };

  const activeGranthMeta = GRANTH_CATALOG[resolved.activeGranth];
  const currentAngNumber = resolved.activeAng ?? sehajProgress[resolved.activeGranth];
  const firstLoadedAng = loadedAngs[0]?.ang ?? currentAngNumber;
  const lastLoadedAng = loadedAngs[loadedAngs.length - 1]?.ang ?? currentAngNumber;

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-6 md:py-9 space-y-6">
      {/* Sticky Live Ang & Raag Header */}
      <div
        data-testid="sticky-ang-header"
        className="sticky top-12 md:top-16 z-30 -mx-4 sm:-mx-6 lg:-mx-8 px-4 sm:px-6 lg:px-8 py-2.5 border-b pothi-divider bg-[var(--surface-card)]/95 backdrop-blur-md"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0 flex items-center gap-2.5">
            <span className="text-xs font-semibold text-[var(--accent-gold)] whitespace-nowrap">
              {COMPACT_GRANTH_LABEL[resolved.activeGranth]}
            </span>
            <span aria-hidden="true" className="text-[var(--border-strong)]">·</span>
            <span
              data-testid="sticky-ang-label"
              className="text-xs sm:text-sm font-mono-nums font-semibold text-[var(--ink-primary)] whitespace-nowrap"
            >
              {resolved.activeAng !== null
                ? `${activeGranthMeta.unitLabel} ${resolved.activeAng} / ${activeGranthMeta.maxAng}`
                : resolved.headingEnglish}
            </span>
            {formatGranthSectionLabel(resolved.activeGranth, resolved.activeRaag, resolved.activeAng) && (
              <>
                <span aria-hidden="true" className="hidden sm:inline text-[var(--border-strong)]">·</span>
                <span
                  data-testid="sticky-raag-label"
                  className="hidden sm:inline text-xs text-[var(--ink-muted)] truncate max-w-[240px]"
                >
                  {formatGranthSectionLabel(resolved.activeGranth, resolved.activeRaag, resolved.activeAng)}
                </span>
              </>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              data-testid="open-jump-modal-btn"
              onClick={() => setShowJumpModal(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border pothi-divider bg-[var(--surface-subtle)] px-2.5 py-1.5 text-xs font-medium text-[var(--ink-primary)] hover:border-[var(--accent-gold)] cursor-pointer min-h-[34px]"
            >
              <Compass className="h-3.5 w-3.5 text-[var(--accent-gold)]" aria-hidden="true" />
              Jump to {activeGranthMeta.unitLabel}
            </button>
            <button
              type="button"
              onClick={() => onToggleBookmark(resolved.bookmarkCandidate)}
              aria-pressed={isBookmarked}
              aria-label={isBookmarked ? 'Remove bookmark' : 'Bookmark current reading'}
              className={`inline-flex items-center justify-center rounded-lg border px-2.5 py-1.5 text-xs font-medium cursor-pointer min-h-[34px] ${
                isBookmarked
                  ? 'border-[var(--accent-gold)] bg-[var(--accent-gold-soft)] text-[var(--ink-primary)]'
                  : 'pothi-divider text-[var(--ink-secondary)] hover:border-[var(--accent-gold)]'
              }`}
            >
              <Bookmark
                className={`h-3.5 w-3.5 ${isBookmarked ? 'fill-[var(--accent-gold)] text-[var(--accent-gold)]' : ''}`}
                aria-hidden="true"
              />
            </button>
            <button
              type="button"
              onClick={() => setShowControls((v) => !v)}
              aria-expanded={showControls}
              className="inline-flex items-center gap-1 rounded-lg border pothi-divider px-2.5 py-1.5 text-xs font-medium text-[var(--ink-secondary)] hover:bg-[var(--surface-subtle)] cursor-pointer min-h-[34px]"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">{showControls ? 'Hide' : 'Controls'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* 3-Card Local Sehaj Paath Progress Stats */}
      <section
        aria-label="Sehaj Paath Progress Summary"
        data-testid="sehaj-stats-header"
        className="grid grid-cols-3 gap-3"
      >
        <div className="rounded-xl border pothi-divider pothi-surface px-4 py-3 flex items-center gap-3">
          <Flame className="h-4 w-4 text-[var(--accent-gold)] shrink-0 hidden sm:block" aria-hidden="true" />
          <div className="min-w-0">
            <p className="text-[11px] text-[var(--ink-muted)] truncate">Day Streak</p>
            <p className="font-mono-nums text-lg font-semibold text-[var(--ink-primary)]">
              {sehajStats.streakDays} {sehajStats.streakDays === 1 ? 'Day' : 'Days'}
            </p>
          </div>
        </div>
        <div className="rounded-xl border pothi-divider pothi-surface px-4 py-3 flex items-center gap-3">
          <BookOpenText className="h-4 w-4 text-[var(--accent-gold)] shrink-0 hidden sm:block" aria-hidden="true" />
          <div className="min-w-0">
            <p className="text-[11px] text-[var(--ink-muted)] truncate">Total Angs Read</p>
            <p className="font-mono-nums text-lg font-semibold text-[var(--ink-primary)]">
              {sehajStats.totalAngsRead}
            </p>
          </div>
        </div>
        <div className="rounded-xl border pothi-divider pothi-surface px-4 py-3 flex items-center gap-3">
          <Trophy className="h-4 w-4 text-[var(--accent-gold)] shrink-0 hidden sm:block" aria-hidden="true" />
          <div className="min-w-0">
            <p className="text-[11px] text-[var(--ink-muted)] truncate">Completed Paaths</p>
            <p className="font-mono-nums text-lg font-semibold text-[var(--ink-primary)]">
              {sehajStats.completedPaaths}
            </p>
          </div>
        </div>
      </section>

      {/* Granth Switcher & Independent Sehaj Paath Ang Stepper */}
      <section
        aria-label="Sehaj Paath Granth and Ang Navigation"
        className="rounded-2xl border pothi-divider pothi-surface p-4 sm:p-5 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div
            role="group"
            aria-label="Select Granth for Sehaj Paath"
            className="flex flex-wrap items-center gap-1.5"
          >
            {GRANTH_LIST.map((g) => {
              const active = resolved.activeGranth === g.id && target.mode === 'ang';
              return (
                <button
                  key={g.id}
                  type="button"
                  title={g.fullName}
                  aria-pressed={active}
                  onClick={() => handleSelectGranth(g.id)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer min-h-[36px] ${
                    active
                      ? 'bg-[var(--accent-navy)] text-white dark:text-[#0B1220]'
                      : 'bg-[var(--surface-subtle)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                  }`}
                >
                  {COMPACT_GRANTH_LABEL[g.id]}{' '}
                  <span className="font-mono-nums opacity-80">
                    ({sehajProgress[g.id]})
                  </span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setShowBookmarksPanel((v) => !v)}
            aria-expanded={showBookmarksPanel}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium cursor-pointer min-h-[36px] whitespace-nowrap ${
              showBookmarksPanel
                ? 'border-[var(--accent-gold)] bg-[var(--accent-gold-soft)] text-[var(--ink-primary)]'
                : 'pothi-divider text-[var(--ink-secondary)] hover:bg-[var(--surface-subtle)]'
            }`}
          >
            <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
            Saved ({bookmarks.length})
          </button>
        </div>

        {/* Saved Bookmarks Quick Switcher */}
        {showBookmarksPanel && (
          <div className="rounded-xl border pothi-divider bg-[var(--surface-subtle)]/70 p-3.5 space-y-2.5">
            <p className="text-xs font-semibold text-[var(--ink-primary)]">
              Saved Bookmarks ({bookmarks.length})
            </p>
            {bookmarks.length === 0 ? (
              <p className="text-xs text-[var(--ink-muted)]">
                No saved bookmarks yet. Click Bookmark on any Shabad, Ang, or Baani to pin it here.
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {bookmarks.map((bm) => (
                  <button
                    key={bm.id}
                    type="button"
                    onClick={() => {
                      onOpenBookmark(bm);
                      setShowBookmarksPanel(false);
                    }}
                    className="inline-flex items-center gap-2 rounded-lg border pothi-divider bg-[var(--surface-card)] px-3 py-1.5 text-xs text-[var(--ink-primary)] hover:border-[var(--accent-gold)] cursor-pointer"
                  >
                    <span lang="pa" className={`${gurmukhiFontClass} font-medium`}>
                      {bm.titleGurmukhi}
                    </span>
                    <span className="text-[var(--ink-muted)]">· {bm.titleEnglish}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Ang Stepper + Direct Jump */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t pothi-divider">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleStepAng(-1)}
              disabled={currentAngNumber <= 1}
              className="inline-flex items-center gap-1.5 rounded-lg border pothi-divider px-3 py-2 text-xs font-medium text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)] disabled:opacity-35 cursor-pointer min-h-[40px]"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Prev {activeGranthMeta.unitLabel}
            </button>
            <span className="px-2 text-xs font-mono-nums font-semibold text-[var(--ink-primary)]">
              {activeGranthMeta.unitLabel} {currentAngNumber} / {activeGranthMeta.maxAng}
            </span>
            <button
              type="button"
              onClick={() => handleStepAng(1)}
              disabled={currentAngNumber >= activeGranthMeta.maxAng}
              className="inline-flex items-center gap-1.5 rounded-lg border pothi-divider px-3 py-2 text-xs font-medium text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)] disabled:opacity-35 cursor-pointer min-h-[40px]"
            >
              Next {activeGranthMeta.unitLabel}
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          <form onSubmit={handleJumpSubmit} className="flex items-center gap-2">
            <div className="relative flex items-center">
              <label htmlFor="reader-ang-jump" className="sr-only">
                Jump to Ang number
              </label>
              <input
                id="reader-ang-jump"
                type="text"
                inputMode="numeric"
                value={angInput}
                onChange={(e) => setAngInput(e.target.value.replace(/[^\d]/g, ''))}
                placeholder={`Go to ${activeGranthMeta.unitLabel}...`}
                className="w-40 sm:w-44 rounded-lg border pothi-divider bg-[var(--surface-canvas)] pl-3 pr-8 py-2 text-xs font-mono-nums text-[var(--ink-primary)] min-h-[38px]"
              />
              {angInput && (
                <button
                  type="button"
                  onClick={() => setAngInput('')}
                  aria-label="Clear Ang number"
                  className="absolute right-1.5 inline-flex h-6 w-6 items-center justify-center rounded text-[var(--ink-muted)] hover:text-[var(--ink-primary)] cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
            <button
              type="submit"
              className="rounded-lg border pothi-divider bg-[var(--surface-subtle)] px-3 py-2 text-xs font-medium text-[var(--ink-primary)] hover:border-[var(--accent-gold)] cursor-pointer min-h-[38px]"
            >
              Go
            </button>
          </form>
        </div>

      </section>

      {/* Typography, Font, Larivaar, Phonetic, Lazy Teeka, Exit Guard & Theme Controls */}
      {showControls && (
        <section
          aria-label="Reading Typography and Display Controls"
          className="rounded-2xl border pothi-divider pothi-surface p-4 sm:p-5 space-y-4"
        >
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-testid="toggle-larivaar-btn"
              aria-pressed={settings.larivaar}
              onClick={() => onUpdateSettings({ larivaar: !settings.larivaar })}
              className={`rounded-lg border px-3 py-2 text-xs font-medium cursor-pointer min-h-[38px] ${
                settings.larivaar
                  ? 'border-[var(--accent-gold)] bg-[var(--accent-gold-soft)] text-[var(--accent-gold)]'
                  : 'pothi-divider text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
              }`}
            >
              Larivaar: {settings.larivaar ? 'On' : 'Off'}
            </button>

            <button
              type="button"
              aria-pressed={settings.showTransliteration}
              onClick={() =>
                onUpdateSettings({
                  showTransliteration: !settings.showTransliteration,
                })
              }
              className={`rounded-lg border px-3 py-2 text-xs font-medium cursor-pointer min-h-[38px] ${
                settings.showTransliteration
                  ? 'border-[var(--accent-gold)] bg-[var(--accent-gold-soft)] text-[var(--accent-gold)]'
                  : 'pothi-divider text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
              }`}
            >
              Phonetic: {settings.showTransliteration ? 'On' : 'Off'}
            </button>

            <button
              type="button"
              data-testid="toggle-teeka-btn"
              aria-pressed={settings.showTeeka}
              onClick={() => onUpdateSettings({ showTeeka: !settings.showTeeka })}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium cursor-pointer min-h-[38px] ${
                settings.showTeeka
                  ? 'border-[var(--accent-gold)] bg-[var(--accent-gold-soft)] text-[var(--accent-gold)]'
                  : 'pothi-divider text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
              }`}
            >
              <BookOpenText className="h-3.5 w-3.5" aria-hidden="true" />
              Teeka / Arth (PD): {settings.showTeeka ? 'On' : 'Off'}
            </button>

            <button
              type="button"
              aria-pressed={settings.showVishraam}
              onClick={() => onUpdateSettings({ showVishraam: !settings.showVishraam })}
              className={`rounded-lg border px-3 py-2 text-xs font-medium cursor-pointer min-h-[38px] ${
                settings.showVishraam
                  ? 'border-[var(--accent-gold)] bg-[var(--accent-gold-soft)] text-[var(--accent-gold)]'
                  : 'pothi-divider text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
              }`}
            >
              Vishraam: {settings.showVishraam ? 'On' : 'Off'}
            </button>

            <button
              type="button"
              aria-pressed={settings.paathExitGuard}
              onClick={() =>
                onUpdateSettings({
                  paathExitGuard: !settings.paathExitGuard,
                })
              }
              title="Prompt before accidentally reloading or closing the tab during Paath"
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium cursor-pointer min-h-[38px] ${
                settings.paathExitGuard
                  ? 'border-[var(--accent-gold)] bg-[var(--accent-gold-soft)] text-[var(--accent-gold)]'
                  : 'pothi-divider text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
              }`}
            >
              <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
              Exit Guard: {settings.paathExitGuard ? 'On' : 'Off'}
            </button>

            <div className="flex items-center gap-1 rounded-lg border pothi-divider bg-[var(--surface-subtle)] p-0.5 ml-auto">
              {(['compact', 'comfortable', 'spacious'] as LineSpacingMode[]).map((sp) => (
                <button
                  key={sp}
                  type="button"
                  aria-pressed={settings.lineSpacing === sp}
                  onClick={() => onUpdateSettings({ lineSpacing: sp })}
                  className={`rounded-md px-2 py-1 text-[11px] font-medium capitalize cursor-pointer ${
                    settings.lineSpacing === sp
                      ? 'bg-[var(--surface-card)] text-[var(--ink-primary)] shadow-xs'
                      : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
                  }`}
                >
                  {sp}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-3 border-t pothi-divider items-center">
            {/* Gurmukhi Font Switcher (Strictly Noto Sans Gurmukhi / Noto Serif Gurmukhi) */}
            <div
              className="flex items-center gap-1 rounded-lg border pothi-divider bg-[var(--surface-subtle)] p-1"
              role="group"
              aria-label="Gurmukhi typeface"
            >
              {(
                [
                  { id: 'Noto Sans Gurmukhi', label: 'Noto Sans' },
                  { id: 'Noto Serif Gurmukhi', label: 'Noto Serif' },
                ] as Array<{ id: GurmukhiFont; label: string }>
              ).map((f) => {
                const active = settings.fontFamily === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onUpdateSettings({ fontFamily: f.id })}
                    className={`flex-1 rounded-md px-2.5 py-1.5 text-xs font-medium cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-[var(--surface-card)] text-[var(--ink-primary)] shadow-xs'
                        : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
                    }`}
                  >
                    {f.label}
                  </button>
                );
              })}
            </div>

            {/* Font Size Slider */}
            <div className="flex items-center gap-3">
              <label
                htmlFor="gurmukhi-font-size"
                className="text-xs font-medium text-[var(--ink-secondary)] whitespace-nowrap"
              >
                Size ({settings.fontSize}px)
              </label>
              <input
                id="gurmukhi-font-size"
                type="range"
                min={18}
                max={48}
                step={2}
                value={settings.fontSize}
                onChange={(e) =>
                  onUpdateSettings({ fontSize: Number(e.target.value) })
                }
                className="w-full accent-[var(--accent-gold)] cursor-pointer"
              />
            </div>

            {/* Theme Selector */}
            <div
              className="flex items-center justify-end gap-1 rounded-lg border pothi-divider bg-[var(--surface-subtle)] p-1"
              role="group"
              aria-label="Reader theme"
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
                    aria-pressed={active}
                    onClick={() => onUpdateSettings({ theme: t.id as ThemeMode })}
                    className={`flex-1 inline-flex items-center justify-center gap-1 rounded-md px-2 py-1.5 text-xs font-medium cursor-pointer ${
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

          <div className="pt-2 border-t pothi-divider flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--ink-muted)]">
            <span>
              {settings.larivaar
                ? 'Larivaar active — tap or press Enter on any Tuk to peek Pad Ched word spacing.'
                : `Rendered in clean Unicode Gurmukhi (${settings.fontFamily}) with rule-based phonetic romanization.`}
            </span>
            {settings.showTeeka && (
              <span data-testid="teeka-status-note" className="text-[var(--accent-gold)] font-medium">
                {teekaStatus === 'loading'
                  ? 'Loading Public-Domain Teeka…'
                  : teekaStatus === 'ready'
                    ? 'Public-Domain Teeka DB active'
                    : 'Public-Domain Teeka ready (built-in PD notes active; drop tatkhalsa_pothi_teeka_pd.sqlite in /data/ for full Teeka)'}
              </span>
            )}
          </div>
        </section>
      )}

      {/* Offline Tanpura & Local-Only Tatkhalsa Santhya Audio Bar (Media Session Wired) */}
      <SanthyaAudioBar
        contextTitle={resolved.headingEnglish}
        tukCount={resolved.tuks.length}
        activeTukIndex={activeTukIndex}
        onActiveTukChange={setActiveTukIndex}
        canAutoAdvanceNext={
          target.mode === 'ang' &&
          (resolved.activeAng ?? 1) < activeGranthMeta.maxAng
        }
        onAutoAdvanceNext={() => handleStepAng(1)}
        onAutoAdvancePrev={
          target.mode === 'ang' && (resolved.activeAng ?? 1) > 1
            ? () => handleStepAng(-1)
            : undefined
        }
      />

      {/* Main Scripture Reading Surface: Windowed Infinite Ang Stream OR Single Baani/Shabad/Ardaas */}
      {target.mode === 'ang' ? (
        <div className="space-y-6">
          {/* Top Sentinel & Manual Previous Ang Prepend Control */}
          <div ref={topSentinelRef} className="flex justify-center">
            {firstLoadedAng > 1 && (
              <button
                type="button"
                data-testid="load-prev-ang-btn"
                disabled={loadingEdge === 'prev'}
                onClick={() => void prependPrevAng()}
                className="inline-flex items-center gap-1.5 rounded-lg border pothi-divider pothi-surface px-4 py-2 text-xs font-medium text-[var(--ink-secondary)] hover:border-[var(--accent-gold)] hover:text-[var(--ink-primary)] cursor-pointer min-h-[38px]"
              >
                <ChevronUp className="h-3.5 w-3.5 text-[var(--accent-gold)]" aria-hidden="true" />
                {loadingEdge === 'prev'
                  ? `Loading ${activeGranthMeta.unitLabel} ${firstLoadedAng - 1}…`
                  : `Load Previous ${activeGranthMeta.unitLabel} (${firstLoadedAng - 1})`}
              </button>
            )}
          </div>

          {loadedAngs.map((angBlock, blockIdx) => {
            const angQueueItem: QueueItem | null =
              angBlock.tuks.length > 0
                ? {
                    id: `ang:${angBlock.granth}:${angBlock.ang}`,
                    sourceType: 'shabad',
                    sourceId: `ang-${angBlock.granth}-${angBlock.ang}`,
                    titleGurmukhi: angBlock.headingGurmukhi,
                    titleEnglish: angBlock.headingEnglish,
                    subtitle: `${activeGranthMeta.shortName} · ${angBlock.unitLabel} ${angBlock.ang}`,
                    granth: angBlock.granth,
                    ang: angBlock.ang,
                    tuks: angBlock.tuks,
                  }
                : null;
            const angQueued = angQueueItem
              ? queue.some((q) => q.id === angQueueItem.id)
              : false;
            const angBookmarkId = `ang:${angBlock.granth}:${angBlock.ang}`;
            const angBookmarked = bookmarks.some((b) => b.id === angBookmarkId);

            return (
              <article
                key={`${angBlock.granth}:${angBlock.ang}`}
                data-ang-section="true"
                data-ang-number={angBlock.ang}
                data-ang-raag={angBlock.raag}
                ref={(el) => {
                  if (el) angSectionRefs.current.set(angBlock.ang, el);
                  else angSectionRefs.current.delete(angBlock.ang);
                }}
                className="rounded-2xl border pothi-divider pothi-surface p-6 sm:p-10 space-y-6"
              >
                <header className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b pothi-divider">
                  <div className="space-y-1.5">
                    <p className="text-xs text-[var(--ink-muted)]">
                      {activeGranthMeta.fullName} · {angBlock.unitLabel} {angBlock.ang} of{' '}
                      {angBlock.maxAng}
                      {formatGranthSectionLabel(angBlock.granth, angBlock.raag, angBlock.ang)
                        ? ` · ${formatGranthSectionLabel(angBlock.granth, angBlock.raag, angBlock.ang)}`
                        : ''}
                    </p>
                    {blockIdx === 0 ? (
                      <h1
                        lang="pa"
                        className={`${gurmukhiFontClass} text-2xl sm:text-3xl font-semibold text-[var(--ink-primary)]`}
                      >
                        {angBlock.headingGurmukhi}
                      </h1>
                    ) : (
                      <h2
                        lang="pa"
                        className={`${gurmukhiFontClass} text-2xl sm:text-3xl font-semibold text-[var(--ink-primary)]`}
                      >
                        {angBlock.headingGurmukhi}
                      </h2>
                    )}
                    <p className="text-sm font-medium text-[var(--ink-secondary)]">
                      {angBlock.headingEnglish}
                    </p>
                    {angBlock.granth === 'sarbloh' && (
                      <p className="inline-flex rounded-md border border-[var(--accent-gold)] bg-[var(--accent-gold-soft)] px-2 py-0.5 text-[11px] font-medium text-[var(--ink-primary)]">
                        Partial text available — 78 lines in Pothi database
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        onToggleBookmark({
                          id: angBookmarkId,
                          kind: 'ang',
                          titleGurmukhi: angBlock.headingGurmukhi,
                          titleEnglish: angBlock.headingEnglish,
                          subtitle: `${activeGranthMeta.shortName} · ${angBlock.unitLabel} ${angBlock.ang} of ${angBlock.maxAng} · ${angBlock.raag}`,
                          granth: angBlock.granth,
                          ang: angBlock.ang,
                        })
                      }
                      aria-pressed={angBookmarked}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium cursor-pointer min-h-[40px] whitespace-nowrap ${
                        angBookmarked
                          ? 'border-[var(--accent-gold)] bg-[var(--accent-gold-soft)] text-[var(--ink-primary)]'
                          : 'pothi-divider text-[var(--ink-secondary)] hover:border-[var(--accent-gold)] hover:text-[var(--ink-primary)]'
                      }`}
                    >
                      <Bookmark
                        className={`h-3.5 w-3.5 ${angBookmarked ? 'fill-[var(--accent-gold)] text-[var(--accent-gold)]' : ''}`}
                        aria-hidden="true"
                      />
                      {angBookmarked ? 'Bookmarked' : 'Bookmark'}
                    </button>

                    {angQueueItem && (
                      <>
                        <button
                          type="button"
                          onClick={() => onEnqueueCurrent(angQueueItem)}
                          className="inline-flex items-center gap-1.5 rounded-lg border pothi-divider px-3 py-2 text-xs font-medium text-[var(--ink-secondary)] hover:border-[var(--accent-gold)] hover:text-[var(--ink-primary)] cursor-pointer min-h-[40px] whitespace-nowrap"
                        >
                          {angQueued ? (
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
                        <button
                          type="button"
                          onClick={() => onLaunchPresenterWithItem(angQueueItem)}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent-navy)] px-3.5 py-2 text-xs font-medium text-white dark:text-[#0B1220] hover:bg-[var(--accent-navy-hover)] cursor-pointer min-h-[40px] whitespace-nowrap"
                        >
                          <MonitorPlay className="h-3.5 w-3.5" aria-hidden="true" />
                          Present
                        </button>
                      </>
                    )}
                  </div>
                </header>

                {angBlock.tuks.length > 0 ? (
                  <div className="divide-y pothi-divider">
                    {angBlock.tuks.map((tuk, index) => (
                      <div
                        key={tuk.id}
                        ref={(el) => {
                          if (blockIdx === 0) tukRefs.current[index] = el;
                        }}
                      >
                        <TukLine
                          tuk={tuk}
                          larivaar={settings.larivaar}
                          showTransliteration={settings.showTransliteration}
                          showTeeka={settings.showTeeka}
                          showVishraam={settings.showVishraam}
                          lineSpacing={settings.lineSpacing}
                          teekaText={teekaByTukId[tuk.id]}
                          fontFamily={settings.fontFamily}
                          fontSize={settings.fontSize}
                          highlighted={
                            resolved.highlightTukId === tuk.id ||
                            (blockIdx === 0 && activeTukIndex === index)
                          }
                        />
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="py-8 text-center space-y-4">
                    <p className="font-display text-xl font-medium text-[var(--ink-primary)]">
                      Sehaj Paath Bookmark Saved at {angBlock.unitLabel} {angBlock.ang}
                    </p>
                    <p className="text-sm text-[var(--ink-muted)] max-w-lg mx-auto">
                      {angBlock.granth === 'sarbloh'
                        ? 'The Pothi database currently holds only 78 Sri Guru Sarabloh Granth Sahib Ji lines in 2 sections — full Granth text is not yet in the database.'
                        : 'Loading from the Pothi database… if this persists, the database could not be loaded on this device.'}
                    </p>
                  </div>
                )}
              </article>
            );
          })}

          {/* Bottom Infinite Scroll Sentinel */}
          <div ref={bottomSentinelRef} className="flex justify-center py-2">
            {lastLoadedAng < activeGranthMeta.maxAng ? (
              <button
                type="button"
                data-testid="load-next-ang-btn"
                disabled={loadingEdge === 'next'}
                onClick={() => void appendNextAng()}
                className="rounded-lg border pothi-divider pothi-surface px-4 py-2 text-xs font-medium text-[var(--ink-secondary)] hover:border-[var(--accent-gold)] hover:text-[var(--ink-primary)] cursor-pointer min-h-[38px]"
              >
                {loadingEdge === 'next'
                  ? `Loading ${activeGranthMeta.unitLabel} ${lastLoadedAng + 1}…`
                  : `Continue to ${activeGranthMeta.unitLabel} ${lastLoadedAng + 1}`}
              </button>
            ) : (
              <p className="text-xs text-[var(--ink-muted)]">
                End of {activeGranthMeta.fullName} ({activeGranthMeta.maxAng} {activeGranthMeta.unitLabel}s)
              </p>
            )}
          </div>
        </div>
      ) : (
        <article className="rounded-2xl border pothi-divider pothi-surface p-6 sm:p-10 space-y-6">
          <header className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b pothi-divider">
            <div className="space-y-1.5">
              <p className="text-xs text-[var(--ink-muted)]">{resolved.metaLine}</p>
              <h1
                lang="pa"
                className={`${gurmukhiFontClass} text-2xl sm:text-3xl font-semibold text-[var(--ink-primary)]`}
              >
                {resolved.headingGurmukhi}
              </h1>
              <p className="text-sm font-medium text-[var(--ink-secondary)]">
                {resolved.headingEnglish}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => onToggleBookmark(resolved.bookmarkCandidate)}
                aria-pressed={isBookmarked}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium cursor-pointer min-h-[40px] whitespace-nowrap ${
                  isBookmarked
                    ? 'border-[var(--accent-gold)] bg-[var(--accent-gold-soft)] text-[var(--ink-primary)]'
                    : 'pothi-divider text-[var(--ink-secondary)] hover:border-[var(--accent-gold)] hover:text-[var(--ink-primary)]'
                }`}
              >
                <Bookmark
                  className={`h-3.5 w-3.5 ${isBookmarked ? 'fill-[var(--accent-gold)] text-[var(--accent-gold)]' : ''}`}
                  aria-hidden="true"
                />
                {isBookmarked ? 'Bookmarked' : 'Bookmark'}
              </button>

              {resolved.queueItem && (
                <>
                  <button
                    type="button"
                    onClick={() => onEnqueueCurrent(resolved.queueItem!)}
                    className="inline-flex items-center gap-1.5 rounded-lg border pothi-divider px-3 py-2 text-xs font-medium text-[var(--ink-secondary)] hover:border-[var(--accent-gold)] hover:text-[var(--ink-primary)] cursor-pointer min-h-[40px] whitespace-nowrap"
                  >
                    {isQueued ? (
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
                  <button
                    type="button"
                    onClick={() => onLaunchPresenterWithItem(resolved.queueItem!)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent-navy)] px-3.5 py-2 text-xs font-medium text-white dark:text-[#0B1220] hover:bg-[var(--accent-navy-hover)] cursor-pointer min-h-[40px] whitespace-nowrap"
                  >
                    <MonitorPlay className="h-3.5 w-3.5" aria-hidden="true" />
                    Present
                  </button>
                </>
              )}
            </div>
          </header>

          {resolved.maryadaNote && (
            <div className="rounded-xl border pothi-divider bg-[var(--surface-subtle)] px-4 py-3 text-xs leading-relaxed text-[var(--ink-secondary)]">
              <strong className="font-semibold text-[var(--ink-primary)] mr-1.5">
                Maryada Note:
              </strong>
              {resolved.maryadaNote}
            </div>
          )}

          {target.mode === 'baani' && baniLoading && loadedBanis.length === 0 && (
            <p className="py-8 text-center text-sm text-[var(--ink-muted)]">Loading full Baani from the Pothi database…</p>
          )}
          <div className="divide-y pothi-divider">
            {(target.mode === 'baani' ? loadedBanis.flatMap((b) => b.tuks) : resolved.tuks).map((tuk, index) => (
              <div
                key={tuk.id}
                ref={(el) => {
                  tukRefs.current[index] = el;
                }}
              >
                <TukLine
                  tuk={tuk}
                  larivaar={settings.larivaar}
                  showTransliteration={settings.showTransliteration}
                  showTeeka={settings.showTeeka}
                  showVishraam={settings.showVishraam}
                  lineSpacing={settings.lineSpacing}
                  teekaText={teekaByTukId[tuk.id]}
                  fontFamily={settings.fontFamily}
                  fontSize={settings.fontSize}
                  highlighted={
                    resolved.highlightTukId === tuk.id || activeTukIndex === index
                  }
                />
              </div>
            ))}
          </div>
        </article>
      )}

      {target.mode === 'baani' && (
        <div ref={baniSentinelRef} className="flex justify-center py-2">
          <button type="button" disabled={baniLoading} onClick={() => void appendNextBani()}
            className="rounded-lg border pothi-divider pothi-surface px-4 py-2 text-xs font-medium text-[var(--ink-secondary)] hover:border-[var(--accent-gold)] cursor-pointer min-h-[38px]">
            {baniLoading ? 'Loading…' : 'Continue to Next Baani'}
          </button>
        </div>
      )}

      {/* Quick Jump-to-Ang Modal */}
      {showJumpModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="jump-ang-modal-title"
          data-testid="jump-ang-modal"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowJumpModal(false);
          }}
        >
          <div className="w-full max-w-md rounded-2xl border pothi-divider pothi-surface p-6 space-y-5 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2
                  id="jump-ang-modal-title"
                  className="font-display text-xl font-semibold text-[var(--ink-primary)]"
                >
                  Jump to {activeGranthMeta.unitLabel}
                </h2>
                <p className="text-xs text-[var(--ink-muted)] mt-0.5">
                  {activeGranthMeta.fullName} (1 – {activeGranthMeta.maxAng})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowJumpModal(false)}
                aria-label="Close Jump to Ang dialog"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border pothi-divider text-[var(--ink-muted)] hover:text-[var(--ink-primary)] cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleJumpSubmit} className="space-y-3">
              <div>
                <label
                  htmlFor="modal-ang-input"
                  className="block text-xs font-medium text-[var(--ink-secondary)] mb-1.5"
                >
                  Enter {activeGranthMeta.unitLabel} Number
                </label>
                <div className="flex items-center gap-2">
                  <input
                    ref={jumpInputRef}
                    id="modal-ang-input"
                    type="number"
                    min={1}
                    max={activeGranthMeta.maxAng}
                    value={angInput}
                    onChange={(e) => setAngInput(e.target.value)}
                    placeholder={`1 – ${activeGranthMeta.maxAng}`}
                    className="flex-1 rounded-xl border border-[var(--border-strong)] bg-[var(--surface-canvas)] px-3.5 py-2.5 text-sm font-mono-nums text-[var(--ink-primary)] min-h-[44px]"
                  />
                  <button
                    type="submit"
                    className="rounded-xl bg-[var(--accent-navy)] px-5 py-2.5 text-sm font-medium text-white dark:text-[#0B1220] hover:bg-[var(--accent-navy-hover)] cursor-pointer min-h-[44px]"
                  >
                    Open
                  </button>
                </div>
              </div>
            </form>

          </div>
        </div>
      )}
    </div>
  );
};
