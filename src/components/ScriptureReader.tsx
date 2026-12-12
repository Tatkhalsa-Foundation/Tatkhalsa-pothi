import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  AlignCenter,
  AlignLeft,
  ArrowUp,
  Bookmark,
  BookMarked,
  BookOpenText,
  Check,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Compass,
  Flame,
  Layers,
  Maximize2,
  Minimize2,
  MonitorPlay,
  Moon,
  MoreHorizontal,
  Music2,
  Search,
  Settings2,
  ShieldAlert,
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
  AppRoute,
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
import {
  DEFAULT_SEHAJ_STATS,
  getBaniSequenceForPothi,
  getPothiById,
  resolveBaaniForPothi,
} from '../utils/pothiState';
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
  onBack?: () => void;
  onNavigate?: (route: AppRoute) => void;
  onOpenQueue?: () => void;
}

const GRANTH_SHABADS = FULL_SEARCH_CORPUS.filter(
  (s) => !s.baaniId && !s.pothiId,
);

const COMPACT_GRANTH_LABEL: Record<GranthId, string> = {
  sggs: 'SGGSJ',
  dasam: 'SGDGSJ',
  sarbloh: 'SGSGSJ',
  bgv: 'BGV',
  bnl: 'BNL',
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

/**
 * 100% original geometric Tatkhalsa Foundation Marigold Gold ornamental arch header.
 */
const PothiOrnament: React.FC = () => (
  <div className="flex items-center justify-center py-2 text-[#D4AF37]" aria-hidden="true">
    <svg
      width="220"
      height="26"
      viewBox="0 0 220 26"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="w-48 sm:w-56 h-auto opacity-90"
    >
      <path
        d="M8 16H74C82 16 88 12 94 7C100 2 106 1.5 110 1.5C114 1.5 120 2 126 7C132 12 138 16 146 16H212"
        stroke="currentColor"
        strokeWidth="1.15"
        strokeLinecap="round"
      />
      <path
        d="M36 20H88C96 20 103 17 110 11C117 17 124 20 132 20H184"
        stroke="currentColor"
        strokeWidth="0.85"
        strokeOpacity="0.65"
        strokeLinecap="round"
      />
      <circle cx="110" cy="6.5" r="2.2" fill="currentColor" />
      <circle cx="74" cy="16" r="1.4" fill="currentColor" fillOpacity="0.8" />
      <circle cx="146" cy="16" r="1.4" fill="currentColor" fillOpacity="0.8" />
    </svg>
  </div>
);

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
  onBack,
  onNavigate,
  onOpenQueue,
}) => {
  const [showDisplaySheet, setShowDisplaySheet] = useState(false);
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const [showBookmarksModal, setShowBookmarksModal] = useState(false);
  const [showJumpModal, setShowJumpModal] = useState(false);
  const [focusMode, setFocusMode] = useState(false);
  const [scrollPct, setScrollPct] = useState(0);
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
  const moreMenuRef = useRef<HTMLDivElement | null>(null);

  const gurmukhiFontClass =
    settings.fontFamily === 'Noto Serif Gurmukhi'
      ? 'font-gurmukhi-serif'
      : 'font-gurmukhi-noto';

  const isCentered = settings.textAlign === 'center';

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

  // Close More popover on outside click / Escape
  useEffect(() => {
    if (!showMoreMenu) return;
    const onMouseDown = (e: MouseEvent) => {
      if (moreMenuRef.current && !moreMenuRef.current.contains(e.target as Node)) {
        setShowMoreMenu(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowMoreMenu(false);
    };
    document.addEventListener('mousedown', onMouseDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onMouseDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [showMoreMenu]);

  // Close Display sheet / Bookmarks modal on Escape
  useEffect(() => {
    if (!showDisplaySheet && !showBookmarksModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowDisplaySheet(false);
        setShowBookmarksModal(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showDisplaySheet, showBookmarksModal]);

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
    if (target.mode !== 'baani') {
      setLoadedBanis([]);
      return;
    }
    let cancelled = false;
    setBaniLoading(true);
    setLoadedBanis([]);
    void loadBani(target.baaniId, target.pothiId).then((loaded) => {
      if (cancelled) return;
      setLoadedBanis(loaded ? [loaded] : []);
      setBaniLoading(false);
    });
    return () => {
      cancelled = true;
    };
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
      if (loaded) {
        setLoadedBanis((prev) =>
          prev.some((b) => b.slug === loaded.slug) ? prev : [...prev, loaded],
        );
      }
    } finally {
      loadingBaniRef.current = false;
      setBaniLoading(false);
    }
  }, [target, loadedBanis, loadBani]);

  useEffect(() => {
    if (target.mode !== 'baani' || typeof IntersectionObserver === 'undefined') return;
    const el = baniSentinelRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) void appendNextBani();
      },
      { rootMargin: '300px 0px' },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [target.mode, appendNextBani]);

  // Track user scroll & compute scroll percentage for Reading Progress Pill
  useEffect(() => {
    const computeProgress = () => {
      if (window.scrollY > 40) {
        hasUserScrolledRef.current = true;
      }
      const doc = document.documentElement;
      const maxScroll = Math.max(0, doc.scrollHeight - window.innerHeight);
      if (maxScroll <= 0) {
        setScrollPct(100);
      } else {
        const pct = Math.round((window.scrollY / maxScroll) * 100);
        setScrollPct(Math.max(1, Math.min(100, pct)));
      }
    };
    computeProgress();
    window.addEventListener('scroll', computeProgress, { passive: true });
    window.addEventListener('resize', computeProgress, { passive: true });
    return () => {
      window.removeEventListener('scroll', computeProgress);
      window.removeEventListener('resize', computeProgress);
    };
  }, [target, loadedBanis.length]);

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
          accentHeading: `${GRANTH_CATALOG[data.baani.granthSource].fullName} · ${data.pothi.name} · ${data.baani.timeOfDay}`,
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
        accentHeading: `${pothi.name} · ${pothi.lineage}`,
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
        accentHeading: `${meta.fullName} · ${meta.unitLabel} ${shabad.ang} · ${shabad.raag}`,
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
      accentHeading: `${meta.fullName} · ${meta.unitLabel} ${currentAngPayload.ang} of ${meta.maxAng}`,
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
    setShowMoreMenu(false);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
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

  // Previous / Next navigation across either Ang mode or Sampardai Baani sequence
  const baniSequence = useMemo(
    () => (target.mode === 'baani' ? getBaniSequenceForPothi(target.pothiId) : []),
    [target],
  );
  const currentBaaniIndex =
    target.mode === 'baani'
      ? baniSequence.findIndex((b) => b.id === target.baaniId)
      : -1;

  const activeGranthMeta = GRANTH_CATALOG[resolved.activeGranth];
  const currentAngNumber = resolved.activeAng ?? sehajProgress[resolved.activeGranth];

  const canStepPrev =
    target.mode === 'baani'
      ? currentBaaniIndex > 0
      : target.mode === 'ardaas'
        ? false
        : currentAngNumber > 1;

  const canStepNext =
    target.mode === 'baani'
      ? currentBaaniIndex !== -1 && currentBaaniIndex < baniSequence.length - 1
      : target.mode === 'ardaas'
        ? false
        : currentAngNumber < activeGranthMeta.maxAng;

  const handleStepPrev = () => {
    if (target.mode === 'baani' && currentBaaniIndex > 0) {
      const prevBaani = baniSequence[currentBaaniIndex - 1];
      onChangeTarget({ mode: 'baani', baaniId: prevBaani.id, pothiId: target.pothiId });
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
      return;
    }
    if (canStepPrev) {
      handleStepAng(-1);
    }
  };

  const handleStepNext = () => {
    if (
      target.mode === 'baani' &&
      currentBaaniIndex !== -1 &&
      currentBaaniIndex < baniSequence.length - 1
    ) {
      const nextBaani = baniSequence[currentBaaniIndex + 1];
      onChangeTarget({ mode: 'baani', baaniId: nextBaani.id, pothiId: target.pothiId });
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
      return;
    }
    if (canStepNext) {
      handleStepAng(1);
    }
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

  const handleBack = () => {
    if (onBack) {
      onBack();
    } else if (window.history.length > 1) {
      window.history.back();
    } else {
      onNavigate?.('/');
    }
  };

  const firstLoadedAng = loadedAngs[0]?.ang ?? currentAngNumber;
  const lastLoadedAng = loadedAngs[loadedAngs.length - 1]?.ang ?? currentAngNumber;
  const angPct = Math.max(1, Math.min(100, Math.round((currentAngNumber / activeGranthMeta.maxAng) * 100)));

  const topBarTitle =
    target.mode === 'ang'
      ? `${COMPACT_GRANTH_LABEL[resolved.activeGranth]} · ${activeGranthMeta.unitLabel} ${currentAngNumber}`
      : resolved.headingEnglish;

  return (
    <div className="min-h-screen w-full bg-[var(--surface-canvas)] text-[var(--ink-primary)] pb-28">
      {/* Ultra-Clean Single Sticky 48px Top Bar */}
      {!focusMode && (
        <header
          data-testid="sticky-ang-header"
          className="sticky top-0 z-40 h-12 border-b border-[var(--border-hairline)]/65 bg-[var(--surface-canvas)]/95 backdrop-blur-md"
        >
          <div className="mx-auto flex h-full max-w-4xl items-center justify-between gap-2 px-1.5 sm:px-6">
            <button
              type="button"
              onClick={handleBack}
              aria-label="Back"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)] cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--accent-gold)]"
            >
              <ChevronLeft className="h-5 w-5" aria-hidden="true" />
            </button>

            <p
              data-testid="sticky-ang-label"
              className="min-w-0 flex-1 text-center text-sm font-semibold text-[var(--ink-primary)] truncate px-1"
            >
              {topBarTitle}
            </p>

            <div ref={moreMenuRef} className="relative flex items-center gap-0.5 shrink-0">
              <button
                type="button"
                onClick={() => onNavigate?.('/searcher')}
                aria-label="Search Gurbani"
                title="Search Gurbani"
                className="inline-flex h-10 w-10 items-center justify-center rounded-full text-[var(--ink-secondary)] hover:bg-[var(--surface-subtle)] hover:text-[var(--ink-primary)] cursor-pointer"
              >
                <Search className="h-[18px] w-[18px]" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() => onToggleBookmark(resolved.bookmarkCandidate)}
                aria-pressed={isBookmarked}
                aria-label={isBookmarked ? 'Remove bookmark' : 'Bookmark current reading'}
                title={isBookmarked ? 'Remove bookmark' : 'Bookmark'}
                className="inline-flex h-10 w-10 items-center justify-center rounded-full text-[var(--ink-secondary)] hover:bg-[var(--surface-subtle)] hover:text-[var(--ink-primary)] cursor-pointer"
              >
                <Bookmark
                  className={`h-[18px] w-[18px] ${
                    isBookmarked
                      ? 'fill-[var(--accent-gold)] text-[var(--accent-gold)]'
                      : ''
                  }`}
                  aria-hidden="true"
                />
              </button>

              <button
                type="button"
                data-testid="reader-more-btn"
                aria-haspopup="menu"
                aria-expanded={showMoreMenu}
                aria-label="More reading tools"
                title="Queue, Tanpura, Jump & Stats"
                onClick={() => setShowMoreMenu((v) => !v)}
                className="inline-flex h-10 w-10 items-center justify-center rounded-full text-[var(--ink-secondary)] hover:bg-[var(--surface-subtle)] hover:text-[var(--ink-primary)] cursor-pointer"
              >
                <MoreHorizontal className="h-[18px] w-[18px]" aria-hidden="true" />
              </button>

              {/* More Menu Popover: Queue, Tanpura, Jump to Ang, Granths, Bookmarks, Present & Paath Stats */}
              {showMoreMenu && (
                <div
                  role="menu"
                  aria-label="Reader options"
                  className="absolute right-1 top-12 z-50 w-72 sm:w-80 rounded-2xl border pothi-divider bg-[var(--surface-card)] shadow-2xl p-3.5 space-y-3.5 text-left"
                >
                  {/* Paath Stats Summary */}
                  <div
                    data-testid="sehaj-stats-header"
                    className="grid grid-cols-3 gap-2 rounded-xl border pothi-divider bg-[var(--surface-subtle)]/70 p-2.5 text-center"
                  >
                    <div>
                      <p className="inline-flex items-center justify-center gap-1 text-[10px] text-[var(--ink-muted)]">
                        <Flame className="h-3 w-3 text-[var(--accent-gold)]" aria-hidden="true" />
                        Streak
                      </p>
                      <p className="font-mono-nums text-xs font-semibold text-[var(--ink-primary)]">
                        {sehajStats.streakDays}d
                      </p>
                    </div>
                    <div>
                      <p className="inline-flex items-center justify-center gap-1 text-[10px] text-[var(--ink-muted)]">
                        <BookOpenText className="h-3 w-3 text-[var(--accent-gold)]" aria-hidden="true" />
                        Angs
                      </p>
                      <p className="font-mono-nums text-xs font-semibold text-[var(--ink-primary)]">
                        {sehajStats.totalAngsRead}
                      </p>
                    </div>
                    <div>
                      <p className="inline-flex items-center justify-center gap-1 text-[10px] text-[var(--ink-muted)]">
                        <Trophy className="h-3 w-3 text-[var(--accent-gold)]" aria-hidden="true" />
                        Paaths
                      </p>
                      <p className="font-mono-nums text-xs font-semibold text-[var(--ink-primary)]">
                        {sehajStats.completedPaaths}
                      </p>
                    </div>
                  </div>

                  {/* Quick Actions */}
                  <div className="space-y-1">
                    <button
                      type="button"
                      data-testid="open-jump-modal-btn"
                      onClick={() => {
                        setShowMoreMenu(false);
                        setShowJumpModal(true);
                      }}
                      className="w-full flex items-center justify-between rounded-xl px-3 py-2 text-xs font-medium text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)] cursor-pointer min-h-[38px]"
                    >
                      <span className="inline-flex items-center gap-2">
                        <Compass className="h-4 w-4 text-[var(--accent-gold)]" aria-hidden="true" />
                        Jump to {activeGranthMeta.unitLabel}
                      </span>
                      <span className="font-mono-nums text-[11px] text-[var(--ink-muted)]">
                        {currentAngNumber} / {activeGranthMeta.maxAng}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setShowMoreMenu(false);
                        setShowDisplaySheet(true);
                      }}
                      className="w-full flex items-center justify-between rounded-xl px-3 py-2 text-xs font-medium text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)] cursor-pointer min-h-[38px]"
                    >
                      <span className="inline-flex items-center gap-2">
                        <Music2 className="h-4 w-4 text-[var(--accent-gold)]" aria-hidden="true" />
                        Tanpura &amp; Display Sheet
                      </span>
                    </button>

                    {resolved.queueItem && (
                      <button
                        type="button"
                        onClick={() => {
                          onEnqueueCurrent(resolved.queueItem!);
                          setShowMoreMenu(false);
                        }}
                        className="w-full flex items-center justify-between rounded-xl px-3 py-2 text-xs font-medium text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)] cursor-pointer min-h-[38px]"
                      >
                        <span className="inline-flex items-center gap-2">
                          {isQueued ? (
                            <Check className="h-4 w-4 text-[var(--accent-gold)]" aria-hidden="true" />
                          ) : (
                            <Layers className="h-4 w-4 text-[var(--accent-gold)]" aria-hidden="true" />
                          )}
                          {isQueued ? 'In Queue' : 'Add Current to Queue'}
                        </span>
                      </button>
                    )}

                    {onOpenQueue && (
                      <button
                        type="button"
                        onClick={() => {
                          setShowMoreMenu(false);
                          onOpenQueue();
                        }}
                        className="w-full flex items-center justify-between rounded-xl px-3 py-2 text-xs font-medium text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)] cursor-pointer min-h-[38px]"
                      >
                        <span className="inline-flex items-center gap-2">
                          <Layers className="h-4 w-4 text-[var(--ink-secondary)]" aria-hidden="true" />
                          View Queue
                        </span>
                        <span className="font-mono-nums text-[11px] text-[var(--accent-gold)]">
                          {queue.length}
                        </span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        setShowMoreMenu(false);
                        setShowBookmarksModal(true);
                      }}
                      className="w-full flex items-center justify-between rounded-xl px-3 py-2 text-xs font-medium text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)] cursor-pointer min-h-[38px]"
                    >
                      <span className="inline-flex items-center gap-2">
                        <Bookmark className="h-4 w-4 text-[var(--ink-secondary)]" aria-hidden="true" />
                        Saved Bookmarks
                      </span>
                      <span className="font-mono-nums text-[11px] text-[var(--ink-muted)]">
                        {bookmarks.length}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setShowMoreMenu(false);
                        if (resolved.queueItem) {
                          onLaunchPresenterWithItem(resolved.queueItem);
                        } else {
                          onNavigate?.('/pothi-present');
                        }
                      }}
                      className="w-full flex items-center justify-between rounded-xl px-3 py-2 text-xs font-medium text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)] cursor-pointer min-h-[38px]"
                    >
                      <span className="inline-flex items-center gap-2">
                        <MonitorPlay className="h-4 w-4 text-[var(--accent-gold)]" aria-hidden="true" />
                        Present / OBS Overlay
                      </span>
                    </button>
                  </div>

                  {/* Switch Granth */}
                  <div className="pt-2.5 border-t pothi-divider space-y-2">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                      Switch Granth
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {GRANTH_LIST.map((g) => {
                        const active = resolved.activeGranth === g.id && target.mode === 'ang';
                        return (
                          <button
                            key={g.id}
                            type="button"
                            title={g.fullName}
                            onClick={() => handleSelectGranth(g.id)}
                            className={`rounded-lg px-2.5 py-1.5 text-[11px] font-medium cursor-pointer ${
                              active
                                ? 'bg-[var(--accent-navy)] text-white dark:text-[#0B1220]'
                                : 'bg-[var(--surface-subtle)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                            }`}
                          >
                            {COMPACT_GRANTH_LABEL[g.id]} ({sehajProgress[g.id]})
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>
      )}

      {/* Subtle Floating Reading Progress Pill */}
      {!focusMode && (
        <div
          data-testid="reading-progress-pill"
          aria-live="off"
          className="fixed top-14 right-3 sm:right-6 z-30 pointer-events-none rounded-full border border-[var(--border-hairline)]/80 bg-[var(--surface-subtle)]/90 px-2.5 py-0.5 text-[11px] font-mono-nums font-medium text-[var(--ink-muted)] backdrop-blur-xs shadow-xs"
        >
          {target.mode === 'ang'
            ? `${activeGranthMeta.unitLabel} ${currentAngNumber} · ${angPct}%`
            : `${scrollPct}%`}
        </div>
      )}

      {/* Full-Bleed Edge-to-Edge Pothi Sahib Reading Canvas */}
      <main className="mx-auto w-full max-w-3xl px-5 sm:px-8 md:px-12 pt-4 md:pt-8">
        {target.mode === 'ang' ? (
          <div className="space-y-10">
            {/* Top Infinite Prepend Trigger */}
            <div ref={topSentinelRef} className="flex justify-center">
              {firstLoadedAng > 1 && (
                <button
                  type="button"
                  data-testid="load-prev-ang-btn"
                  disabled={loadingEdge === 'prev'}
                  onClick={() => void prependPrevAng()}
                  className="inline-flex items-center gap-1.5 rounded-full border pothi-divider bg-[var(--surface-subtle)]/70 px-4 py-1.5 text-xs font-medium text-[var(--ink-secondary)] hover:border-[var(--accent-gold)] cursor-pointer min-h-[36px]"
                >
                  <ChevronUp className="h-3.5 w-3.5 text-[var(--accent-gold)]" aria-hidden="true" />
                  {loadingEdge === 'prev'
                    ? `Loading ${activeGranthMeta.unitLabel} ${firstLoadedAng - 1}…`
                    : `Previous ${activeGranthMeta.unitLabel} (${firstLoadedAng - 1})`}
                </button>
              )}
            </div>

            {loadedAngs.map((angBlock, blockIdx) => {
              const sectionLabel = formatGranthSectionLabel(
                angBlock.granth,
                angBlock.raag,
                angBlock.ang,
              );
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
                  className="space-y-4"
                >
                  {/* Original Tatkhalsa Ornamental Header */}
                  <header className="text-center space-y-2 pb-4 border-b border-[var(--border-hairline)]/50">
                    <PothiOrnament />
                    <p className="text-xs sm:text-sm font-semibold tracking-wide text-[#9B2C2C] dark:text-[#F4A261]">
                      {activeGranthMeta.fullName} · {angBlock.unitLabel} {angBlock.ang} of{' '}
                      {angBlock.maxAng}
                      {sectionLabel ? ` · ${sectionLabel}` : ''}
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
                    <p className="text-xs text-[var(--ink-muted)]">
                      {angBlock.headingEnglish}
                    </p>
                    {angBlock.granth === 'sarbloh' && (
                      <p className="inline-flex rounded-full border border-[var(--accent-gold)]/50 bg-[var(--accent-gold-soft)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--ink-primary)]">
                        Partial text available — 78 lines in Pothi database
                      </p>
                    )}
                  </header>

                  {angBlock.tuks.length > 0 ? (
                    <div>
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
                            centered={isCentered}
                            highlighted={
                              resolved.highlightTukId === tuk.id ||
                              (blockIdx === 0 && activeTukIndex === index)
                            }
                          />
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="py-10 text-center space-y-3">
                      <p className="font-display text-lg font-medium text-[var(--ink-primary)]">
                        Sehaj Paath Bookmark at {angBlock.unitLabel} {angBlock.ang}
                      </p>
                      <p className="text-sm text-[var(--ink-muted)] max-w-md mx-auto">
                        {angBlock.granth === 'sarbloh'
                          ? 'The Pothi database currently holds 78 Sri Guru Sarabloh Granth Sahib Ji lines in 2 sections.'
                          : 'Loading from the Pothi database… if this persists, the offline database could not be loaded.'}
                      </p>
                    </div>
                  )}
                </article>
              );
            })}

            {/* Bottom Infinite Scroll Sentinel */}
            <div ref={bottomSentinelRef} className="flex justify-center py-4">
              {lastLoadedAng < activeGranthMeta.maxAng ? (
                <button
                  type="button"
                  data-testid="load-next-ang-btn"
                  disabled={loadingEdge === 'next'}
                  onClick={() => void appendNextAng()}
                  className="rounded-full border pothi-divider bg-[var(--surface-subtle)]/70 px-4 py-2 text-xs font-medium text-[var(--ink-secondary)] hover:border-[var(--accent-gold)] cursor-pointer min-h-[38px]"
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
          <article className="space-y-4">
            {/* Original Tatkhalsa Ornamental Header */}
            <header className="text-center space-y-2 pb-4 border-b border-[var(--border-hairline)]/50">
              <PothiOrnament />
              <p className="text-xs sm:text-sm font-semibold tracking-wide text-[#9B2C2C] dark:text-[#F4A261]">
                {resolved.accentHeading}
              </p>
              <h1
                lang="pa"
                className={`${gurmukhiFontClass} text-2xl sm:text-3xl font-semibold text-[var(--ink-primary)]`}
              >
                {resolved.headingGurmukhi}
              </h1>
              <p className="text-xs sm:text-sm text-[var(--ink-muted)]">
                {resolved.headingEnglish}
              </p>
            </header>

            {resolved.maryadaNote && (
              <p className="mx-auto max-w-2xl text-center text-xs leading-relaxed text-[var(--ink-muted)] italic px-2">
                {resolved.maryadaNote}
              </p>
            )}

            {target.mode === 'baani' && baniLoading && loadedBanis.length === 0 && (
              <p className="py-10 text-center text-sm text-[var(--ink-muted)]">
                Loading full Baani from the Pothi database…
              </p>
            )}

            <div>
              {(target.mode === 'baani'
                ? loadedBanis.flatMap((b) => b.tuks)
                : resolved.tuks
              ).map((tuk, index) => (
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
                    centered={isCentered}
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
          <div ref={baniSentinelRef} className="flex justify-center py-6">
            <button
              type="button"
              disabled={baniLoading}
              onClick={() => void appendNextBani()}
              className="rounded-full border pothi-divider bg-[var(--surface-subtle)]/70 px-4 py-2 text-xs font-medium text-[var(--ink-secondary)] hover:border-[var(--accent-gold)] cursor-pointer min-h-[38px]"
            >
              {baniLoading ? 'Loading…' : 'Continue to Next Baani'}
            </button>
          </div>
        )}
      </main>

      {/* 5 Floating Circular Bottom Controls (Hidden in Focus Mode) */}
      {!focusMode ? (
        <nav
          aria-label="Reader quick controls"
          data-testid="reader-floating-controls"
          className="fixed bottom-4 inset-x-0 z-40 pointer-events-none px-4 sm:px-6"
        >
          <div className="mx-auto max-w-2xl flex items-center justify-between gap-2">
            {/* 1. Scroll to Top */}
            <button
              type="button"
              onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
              aria-label="Scroll to top"
              title="Scroll to top"
              className="pointer-events-auto inline-flex h-11 w-11 items-center justify-center rounded-full bg-[#0B1220] text-[#FAF5E8] border border-[#D4AF37]/40 shadow-lg hover:bg-[#16233b] cursor-pointer"
            >
              <ArrowUp className="h-4 w-4" aria-hidden="true" />
            </button>

            {/* 2 & 3. Previous / Next Bani or Ang */}
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={handleStepPrev}
                disabled={!canStepPrev}
                aria-label={target.mode === 'baani' ? 'Previous Baani' : `Previous ${activeGranthMeta.unitLabel}`}
                title={target.mode === 'baani' ? 'Previous Baani' : `Previous ${activeGranthMeta.unitLabel}`}
                className="pointer-events-auto inline-flex h-11 w-11 items-center justify-center rounded-full bg-[#0B1220] text-[#FAF5E8] border border-[#D4AF37]/40 shadow-lg hover:bg-[#16233b] disabled:opacity-35 cursor-pointer"
              >
                <ChevronLeft className="h-5 w-5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={handleStepNext}
                disabled={!canStepNext}
                aria-label={target.mode === 'baani' ? 'Next Baani' : `Next ${activeGranthMeta.unitLabel}`}
                title={target.mode === 'baani' ? 'Next Baani' : `Next ${activeGranthMeta.unitLabel}`}
                className="pointer-events-auto inline-flex h-11 w-11 items-center justify-center rounded-full bg-[#0B1220] text-[#FAF5E8] border border-[#D4AF37]/40 shadow-lg hover:bg-[#16233b] disabled:opacity-35 cursor-pointer"
              >
                <ChevronRight className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            {/* 4 & 5. Display & Tanpura Sheet + Focus Mode */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                data-testid="reader-display-sheet-btn"
                onClick={() => setShowDisplaySheet(true)}
                aria-label="Display settings and Tanpura audio"
                title="Display & Tanpura"
                className="pointer-events-auto inline-flex h-11 w-11 items-center justify-center rounded-full bg-[#0B1220] text-[#FAF5E8] border border-[#D4AF37]/40 shadow-lg hover:bg-[#16233b] cursor-pointer"
              >
                <Settings2 className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                data-testid="reader-focus-mode-btn"
                onClick={() => setFocusMode(true)}
                aria-label="Enter distraction-free focus mode"
                title="Focus Mode"
                className="pointer-events-auto inline-flex h-11 w-11 items-center justify-center rounded-full bg-[#0B1220] text-[#FAF5E8] border border-[#D4AF37]/40 shadow-lg hover:bg-[#16233b] cursor-pointer"
              >
                <Maximize2 className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </nav>
      ) : (
        <button
          type="button"
          data-testid="reader-exit-focus-btn"
          onClick={() => setFocusMode(false)}
          aria-label="Exit focus mode"
          title="Show Reader Controls"
          className="fixed bottom-4 right-4 z-40 inline-flex h-11 w-11 items-center justify-center rounded-full bg-[#0B1220]/70 text-[#FAF5E8] border border-[#D4AF37]/35 backdrop-blur-xs opacity-60 hover:opacity-100 shadow-lg cursor-pointer"
        >
          <Minimize2 className="h-4 w-4" aria-hidden="true" />
        </button>
      )}

      {/* Persistent Bottom Display & Tanpura Sheet (keeps Tanpura alive when dismissed) */}
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Display settings and Tanpura audio"
        aria-hidden={!showDisplaySheet}
        data-testid="reader-display-sheet"
        className={
          showDisplaySheet
            ? 'fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs sm:p-4'
            : 'hidden'
        }
        onClick={(e) => {
          if (e.target === e.currentTarget) setShowDisplaySheet(false);
        }}
      >
        <div className="w-full sm:max-w-2xl max-h-[88vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl border pothi-divider bg-[var(--surface-card)] p-5 sm:p-6 shadow-2xl space-y-5">
          <div className="w-10 h-1 rounded-full bg-[var(--border-strong)] mx-auto sm:hidden" aria-hidden="true" />

          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-lg font-semibold text-[var(--ink-primary)]">
              Display &amp; Tanpura
            </h2>
            <button
              type="button"
              onClick={() => setShowDisplaySheet(false)}
              aria-label="Close display sheet"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border pothi-divider text-[var(--ink-muted)] hover:text-[var(--ink-primary)] cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          {/* Font Size */}
          <div className="flex items-center gap-3">
            <label
              htmlFor="gurmukhi-font-size"
              className="text-xs font-semibold text-[var(--ink-secondary)] whitespace-nowrap"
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

          {/* Typeface + Text Alignment + Spacing */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div
              className="flex items-center gap-1 rounded-lg border pothi-divider bg-[var(--surface-subtle)] p-1"
              role="group"
              aria-label="Gurmukhi typeface"
            >
              {(
                [
                  { id: 'Noto Sans Gurmukhi', label: 'Sans' },
                  { id: 'Noto Serif Gurmukhi', label: 'Serif' },
                ] as Array<{ id: GurmukhiFont; label: string }>
              ).map((f) => {
                const active = settings.fontFamily === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onUpdateSettings({ fontFamily: f.id })}
                    className={`flex-1 rounded-md px-2 py-1.5 text-xs font-medium cursor-pointer ${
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

            <div
              className="flex items-center gap-1 rounded-lg border pothi-divider bg-[var(--surface-subtle)] p-1"
              role="group"
              aria-label="Text alignment"
            >
              <button
                type="button"
                aria-pressed={settings.textAlign === 'center'}
                onClick={() => onUpdateSettings({ textAlign: 'center' })}
                className={`flex-1 inline-flex items-center justify-center gap-1 rounded-md px-2 py-1.5 text-xs font-medium cursor-pointer ${
                  settings.textAlign === 'center'
                    ? 'bg-[var(--surface-card)] text-[var(--ink-primary)] shadow-xs'
                    : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
                }`}
              >
                <AlignCenter className="h-3.5 w-3.5" aria-hidden="true" />
                Center
              </button>
              <button
                type="button"
                aria-pressed={settings.textAlign === 'left'}
                onClick={() => onUpdateSettings({ textAlign: 'left' })}
                className={`flex-1 inline-flex items-center justify-center gap-1 rounded-md px-2 py-1.5 text-xs font-medium cursor-pointer ${
                  settings.textAlign === 'left'
                    ? 'bg-[var(--surface-card)] text-[var(--ink-primary)] shadow-xs'
                    : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
                }`}
              >
                <AlignLeft className="h-3.5 w-3.5" aria-hidden="true" />
                Left
              </button>
            </div>

            <div
              className="flex items-center gap-1 rounded-lg border pothi-divider bg-[var(--surface-subtle)] p-1"
              role="group"
              aria-label="Line spacing"
            >
              {(['compact', 'comfortable', 'spacious'] as LineSpacingMode[]).map((sp) => (
                <button
                  key={sp}
                  type="button"
                  aria-pressed={settings.lineSpacing === sp}
                  onClick={() => onUpdateSettings({ lineSpacing: sp })}
                  className={`flex-1 rounded-md px-1.5 py-1.5 text-[11px] font-medium capitalize cursor-pointer ${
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

          {/* Script & Meaning Toggles */}
          <div className="flex flex-wrap gap-2">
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
              aria-pressed={settings.showVishraam}
              onClick={() => onUpdateSettings({ showVishraam: !settings.showVishraam })}
              className={`rounded-lg border px-3 py-2 text-xs font-medium cursor-pointer min-h-[38px] ${
                settings.showVishraam
                  ? 'border-[var(--accent-gold)] bg-[var(--accent-gold-soft)] text-[var(--accent-gold)]'
                  : 'pothi-divider text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
              }`}
            >
              Coloured Vishraams: {settings.showVishraam ? 'On' : 'Off'}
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
              aria-pressed={settings.paathExitGuard}
              onClick={() =>
                onUpdateSettings({
                  paathExitGuard: !settings.paathExitGuard,
                })
              }
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium cursor-pointer min-h-[38px] ${
                settings.paathExitGuard
                  ? 'border-[var(--accent-gold)] bg-[var(--accent-gold-soft)] text-[var(--accent-gold)]'
                  : 'pothi-divider text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
              }`}
            >
              <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
              Exit Guard: {settings.paathExitGuard ? 'On' : 'Off'}
            </button>
          </div>

          {settings.showTeeka && (
            <p data-testid="teeka-status-note" className="text-[11px] text-[var(--accent-gold)] font-medium">
              {teekaStatus === 'loading'
                ? 'Loading Public-Domain Teeka…'
                : teekaStatus === 'ready'
                  ? 'Public-Domain Teeka DB active'
                  : 'Public-Domain Teeka ready (built-in PD notes active)'}
            </p>
          )}

          {/* Theme Selector */}
          <div
            className="flex items-center gap-1 rounded-lg border pothi-divider bg-[var(--surface-subtle)] p-1"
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
                  className={`flex-1 inline-flex items-center justify-center gap-1.5 rounded-md px-2 py-2 text-xs font-medium cursor-pointer ${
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

          {/* Offline Tanpura & Local Santhya Audio Bar */}
          <div className="pt-2 border-t pothi-divider">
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
          </div>
        </div>
      </div>

      {/* Saved Bookmarks Quick Switcher Modal */}
      {showBookmarksModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Saved Bookmarks"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowBookmarksModal(false);
          }}
        >
          <div className="w-full max-w-md rounded-2xl border pothi-divider bg-[var(--surface-card)] p-5 space-y-4 shadow-xl">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-lg font-semibold text-[var(--ink-primary)]">
                Saved Bookmarks ({bookmarks.length})
              </h2>
              <button
                type="button"
                onClick={() => setShowBookmarksModal(false)}
                aria-label="Close bookmarks dialog"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border pothi-divider text-[var(--ink-muted)] hover:text-[var(--ink-primary)] cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            {bookmarks.length === 0 ? (
              <p className="text-xs text-[var(--ink-muted)]">
                No saved bookmarks yet. Tap the Bookmark icon in the top bar on any Baani or Ang.
              </p>
            ) : (
              <div className="max-h-72 overflow-y-auto space-y-2">
                {bookmarks.map((bm) => (
                  <button
                    key={bm.id}
                    type="button"
                    onClick={() => {
                      onOpenBookmark(bm);
                      setShowBookmarksModal(false);
                    }}
                    className="w-full flex items-center justify-between gap-3 rounded-xl border pothi-divider bg-[var(--surface-subtle)]/60 px-3.5 py-2.5 text-left hover:border-[var(--accent-gold)] cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p lang="pa" className={`${gurmukhiFontClass} text-sm font-medium text-[var(--ink-primary)] truncate`}>
                        {bm.titleGurmukhi}
                      </p>
                      <p className="text-xs text-[var(--ink-muted)] truncate">
                        {bm.titleEnglish}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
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
          <div className="w-full max-w-md rounded-2xl border pothi-divider bg-[var(--surface-card)] p-6 space-y-5 shadow-xl">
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
