import { GRANTH_CATALOG } from '../data/gurbaniCorpus';
import type {
  BookmarkItem,
  GranthId,
  GurmukhiFont,
  HistoryEntry,
  QueueItem,
  ReaderSettings,
  SehajPaathProgress,
  ThemeMode,
} from '../types/pothi';

export const DEFAULT_SEHAJ_PROGRESS: SehajPaathProgress = {
  sggs: 1,
  dasam: 1,
  sarbloh: 1,
  bgv: 1,
  bnl: 1,
};

export const DEFAULT_READER_SETTINGS: ReaderSettings = {
  larivaar: false,
  showTransliteration: true,
  showTeeka: false,
  fontFamily: 'Noto Sans Gurmukhi',
  fontSize: 28,
  theme: 'parchment',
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
  const fontSize =
    typeof merged.fontSize === 'number' && Number.isFinite(merged.fontSize)
      ? Math.max(18, Math.min(48, Math.round(merged.fontSize)))
      : DEFAULT_READER_SETTINGS.fontSize;

  return {
    larivaar: Boolean(merged.larivaar),
    showTransliteration: Boolean(merged.showTransliteration),
    showTeeka: Boolean(merged.showTeeka),
    fontFamily,
    fontSize,
    theme,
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
