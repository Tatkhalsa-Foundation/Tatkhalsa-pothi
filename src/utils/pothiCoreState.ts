import { GRANTH_CATALOG } from '../data/granthCatalog';
import type {
  BookmarkItem,
  CustomPothi,
  GranthId,
  GurmukhiFont,
  HistoryEntry,
  LineSpacingMode,
  QueueItem,
  ReaderSettings,
  SehajPaathProgress,
  SehajStats,
  TextAlignMode,
  ThemeMode,
} from '../types/pothi';

export const DEFAULT_SEHAJ_PROGRESS: SehajPaathProgress = {
  sggs: 1,
  dasam: 1,
  sarbloh: 1,
  bgv: 1,
  bnl: 1,
};

export const DEFAULT_SEHAJ_STATS: SehajStats = {
  streakDays: 0,
  lastReadDateKey: '',
  totalAngsRead: 0,
  completedPaaths: 0,
  visitedAngKeys: [],
};

export const DEFAULT_READER_SETTINGS: ReaderSettings = {
  larivaar: false,
  showTransliteration: false,
  showTeeka: false,
  showVishraam: true,
  fontFamily: 'Noto Sans Gurmukhi',
  fontSize: 28,
  lineSpacing: 'comfortable',
  textAlign: 'center',
  theme: 'parchment',
  keepScreenAwake: false,
  paathExitGuard: true,
};

export const ALLOWED_GURMUKHI_FONTS: readonly GurmukhiFont[] = [
  'Noto Sans Gurmukhi',
  'Noto Serif Gurmukhi',
];

export function sanitizeReaderSettings(
  raw: Partial<ReaderSettings> | null | undefined,
): ReaderSettings {
  const merged = { ...DEFAULT_READER_SETTINGS, ...(raw ?? {}) };
  const fontFamily: GurmukhiFont =
    merged.fontFamily === 'Noto Serif Gurmukhi'
      ? 'Noto Serif Gurmukhi'
      : 'Noto Sans Gurmukhi';
  const theme: ThemeMode =
    merged.theme === 'dark' || merged.theme === 'light' || merged.theme === 'parchment'
      ? merged.theme
      : 'parchment';
  const lineSpacing: LineSpacingMode =
    merged.lineSpacing === 'compact' ||
    merged.lineSpacing === 'comfortable' ||
    merged.lineSpacing === 'spacious'
      ? merged.lineSpacing
      : 'comfortable';
  const textAlign: TextAlignMode = merged.textAlign === 'left' ? 'left' : 'center';
  const fontSize =
    typeof merged.fontSize === 'number' && Number.isFinite(merged.fontSize)
      ? Math.max(18, Math.min(48, Math.round(merged.fontSize)))
      : DEFAULT_READER_SETTINGS.fontSize;

  return {
    larivaar: Boolean(merged.larivaar),
    showTransliteration: Boolean(merged.showTransliteration),
    showTeeka: Boolean(merged.showTeeka),
    showVishraam: Boolean(merged.showVishraam),
    fontFamily,
    fontSize,
    lineSpacing,
    textAlign,
    theme,
    keepScreenAwake: Boolean(merged.keepScreenAwake),
    paathExitGuard:
      typeof merged.paathExitGuard === 'boolean'
        ? merged.paathExitGuard
        : DEFAULT_READER_SETTINGS.paathExitGuard,
  };
}

export function sanitizeSehajProgress(
  raw: Partial<SehajPaathProgress> | null | undefined,
): SehajPaathProgress {
  const next: SehajPaathProgress = { ...DEFAULT_SEHAJ_PROGRESS };
  (Object.keys(DEFAULT_SEHAJ_PROGRESS) as GranthId[]).forEach((granth) => {
    const val = raw?.[granth];
    if (typeof val === 'number' && Number.isFinite(val) && val >= 1) {
      next[granth] = Math.max(
        1,
        Math.min(GRANTH_CATALOG[granth].maxAng, Math.floor(val)),
      );
    } else {
      next[granth] = 1;
    }
  });
  return next;
}

export function sanitizeSehajStats(
  raw: Partial<SehajStats> | null | undefined,
): SehajStats {
  const visited = Array.isArray(raw?.visitedAngKeys)
    ? raw.visitedAngKeys.filter((k): k is string => typeof k === 'string').slice(-5000)
    : [];
  return {
    streakDays:
      typeof raw?.streakDays === 'number' && Number.isFinite(raw.streakDays) && raw.streakDays >= 0
        ? Math.floor(raw.streakDays)
        : 0,
    lastReadDateKey: typeof raw?.lastReadDateKey === 'string' ? raw.lastReadDateKey : '',
    totalAngsRead:
      typeof raw?.totalAngsRead === 'number' && Number.isFinite(raw.totalAngsRead) && raw.totalAngsRead >= 0
        ? Math.floor(raw.totalAngsRead)
        : visited.length,
    completedPaaths:
      typeof raw?.completedPaaths === 'number' && Number.isFinite(raw.completedPaaths) && raw.completedPaaths >= 0
        ? Math.floor(raw.completedPaaths)
        : 0,
    visitedAngKeys: visited,
  };
}

function getPreviousDateKey(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  if (!y || !m || !d) return '';
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() - 1);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
}

export function recordAngReadStats(
  stats: SehajStats,
  granth: GranthId,
  ang: number,
  dateKey: string,
): SehajStats {
  const meta = GRANTH_CATALOG[granth];
  const safeAng = Math.max(1, Math.min(meta.maxAng, Math.floor(ang)));
  const angKey = `${granth}:${safeAng}`;

  let streakDays = stats.streakDays;
  if (stats.lastReadDateKey !== dateKey) {
    const yesterday = getPreviousDateKey(dateKey);
    streakDays = stats.lastReadDateKey === yesterday ? Math.max(1, stats.streakDays + 1) : 1;
  } else if (streakDays === 0) {
    streakDays = 1;
  }

  const alreadyVisited = stats.visitedAngKeys.includes(angKey);
  const visitedAngKeys = alreadyVisited
    ? stats.visitedAngKeys
    : [...stats.visitedAngKeys, angKey].slice(-5000);
  const totalAngsRead = alreadyVisited ? stats.totalAngsRead : stats.totalAngsRead + 1;

  // Increment completedPaaths if the user reaches the final Ang of SGGSJ/SGDGSJ and hadn't logged it yet
  let completedPaaths = stats.completedPaaths;
  if (!alreadyVisited && safeAng === meta.maxAng && (granth === 'sggs' || granth === 'dasam')) {
    completedPaaths += 1;
  }

  return {
    streakDays,
    lastReadDateKey: dateKey,
    totalAngsRead,
    completedPaaths,
    visitedAngKeys,
  };
}

/**
 * Updates the Sehaj Paath bookmark for a single Granth independently,
 * clamping to that Granth's valid Ang/Vaar bounds without modifying other Granths.
 */
export function updateGranthAng(
  current: SehajPaathProgress,
  granth: GranthId,
  nextAng: number,
): SehajPaathProgress {
  const meta = GRANTH_CATALOG[granth];
  const safeAng = Math.max(1, Math.min(meta.maxAng, Math.floor(nextAng)));
  return {
    ...current,
    [granth]: safeAng,
  };
}

export function enqueueQueueItem(queue: QueueItem[], item: QueueItem): QueueItem[] {
  if (queue.some((existing) => existing.id === item.id)) {
    return queue;
  }
  return [...queue, item];
}

export function removeQueueItem(queue: QueueItem[], id: string): QueueItem[] {
  return queue.filter((item) => item.id !== id);
}

export function moveQueueItem(
  queue: QueueItem[],
  id: string,
  direction: 'up' | 'down',
): QueueItem[] {
  const index = queue.findIndex((item) => item.id === id);
  if (index === -1) return queue;
  const targetIndex = direction === 'up' ? index - 1 : index + 1;
  if (targetIndex < 0 || targetIndex >= queue.length) return queue;
  const next = [...queue];
  const [moved] = next.splice(index, 1);
  next.splice(targetIndex, 0, moved);
  return next;
}

export function toggleBookmark(
  bookmarks: BookmarkItem[],
  candidate: Omit<BookmarkItem, 'savedAt'>,
  now: number = Date.now(),
): BookmarkItem[] {
  if (bookmarks.some((b) => b.id === candidate.id)) {
    return bookmarks.filter((b) => b.id !== candidate.id);
  }
  return [{ ...candidate, savedAt: now }, ...bookmarks];
}

export function removeBookmark(bookmarks: BookmarkItem[], id: string): BookmarkItem[] {
  return bookmarks.filter((b) => b.id !== id);
}

export function recordHistoryEntry(
  history: HistoryEntry[],
  candidate: Omit<HistoryEntry, 'visitedAt'>,
  now: number = Date.now(),
  maxEntries = 25,
): HistoryEntry[] {
  const filtered = history.filter((item) => item.id !== candidate.id);
  return [{ ...candidate, visitedAt: now }, ...filtered].slice(0, maxEntries);
}

export interface PothiBackupBundle {
  version: 1;
  exportedAt: string;
  activePothiId: string;
  settings: ReaderSettings;
  sehajProgress: SehajPaathProgress;
  sehajStats: SehajStats;
  bookmarks: BookmarkItem[];
  customPothis: CustomPothi[];
}

export function buildBackupPayload(data: Omit<PothiBackupBundle, 'version' | 'exportedAt'>): PothiBackupBundle {
  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    ...data,
  };
}

export function parseBackupPayload(jsonText: string): Partial<PothiBackupBundle> | null {
  try {
    const parsed = JSON.parse(jsonText) as Partial<PothiBackupBundle>;
    if (!parsed || typeof parsed !== 'object') return null;
    return {
      activePothiId: typeof parsed.activePothiId === 'string' ? parsed.activePothiId : undefined,
      settings: parsed.settings ? sanitizeReaderSettings(parsed.settings) : undefined,
      sehajProgress: parsed.sehajProgress ? sanitizeSehajProgress(parsed.sehajProgress) : undefined,
      sehajStats: parsed.sehajStats ? sanitizeSehajStats(parsed.sehajStats) : undefined,
      bookmarks: Array.isArray(parsed.bookmarks) ? parsed.bookmarks : undefined,
      customPothis: Array.isArray(parsed.customPothis) ? parsed.customPothis : undefined,
    };
  } catch {
    return null;
  }
}
