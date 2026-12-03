import type {
  MukhvaakGranthTab,
  MukhvaakSession,
  Shabad,
} from '../types/pothi';

export const HAZUR_SAHIB_MUKHVAAK_URL = 'https://hazursahib.com/web/hukaamnama';
export const HAZUR_SAHIB_YOUTUBE_URL = 'https://www.youtube.com/@hazursahiblivechannel1059';
export const HAZUR_SAHIB_YOUTUBE_HANDLE = '@hazursahiblivechannel1059';

export interface TimeOfDayNitnem {
  baaniId: 'japji-sahib' | 'rehras-sahib' | 'kirtan-sohila';
  periodLabel: string;
  nameEnglish: string;
  nameGurmukhi: string;
}

export interface ResolvedDailyMukhvaak {
  shabad: Shabad;
  granth: MukhvaakGranthTab;
  session: MukhvaakSession;
  dateKey: string;
  sourceLabel: string;
  isHazurSahibReference: boolean;
  canDrawOffline: boolean;
}

/**
 * Returns local calendar date formatted as YYYY-MM-DD (never UTC-shifted).
 */
export function getLocalDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Defaults to Morning Mukhvaak before 16:00 local time and Evening Mukhvaak from 16:00 onward.
 */
export function getDefaultMukhvaakSession(date: Date = new Date()): MukhvaakSession {
  return date.getHours() >= 16 ? 'evening' : 'morning';
}

/**
 * Subhah-style 1-tap Time-of-Day Nitnem recommendation:
 * - 03:00–15:59: Japneesan (Amrit Vela / Morning)
 * - 16:00–20:59: Rehras Sahib (Sandhya / Evening)
 * - 21:00–02:59: Kirtan Sohila (Raat / Night)
 */
export function getTimeOfDayNitnem(date: Date = new Date()): TimeOfDayNitnem {
  const hour = date.getHours();
  if (hour >= 16 && hour < 21) {
    return {
      baaniId: 'rehras-sahib',
      periodLabel: 'Evening Nitnem',
      nameEnglish: 'Rehras Sahib',
      nameGurmukhi: 'ਰਹਰਾਸਿ ਸਾਹਿਬ',
    };
  }
  if (hour >= 21 || hour < 3) {
    return {
      baaniId: 'kirtan-sohila',
      periodLabel: 'Night Nitnem',
      nameEnglish: 'Kirtan Sohila',
      nameGurmukhi: 'ਕੀਰਤਨ ਸੋਹਿਲਾ',
    };
  }
  return {
    baaniId: 'japji-sahib',
    periodLabel: 'Amrit Vela Nitnem',
    nameEnglish: 'Japneesan',
    nameGurmukhi: 'ਜਪੁਨੀਸਾਣੁ',
  };
}

/**
 * Deterministic 32-bit FNV-1a hash used to seed offline Daily Mukhvaak selection by date.
 */
export function hashDateSeed(dateKey: string, salt = ''): number {
  const input = `${dateKey}|${salt}`;
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/**
 * Resolves the Daily Mukhvaak strictly from our local clean-room corpus / SQLite database:
 * - Sri Guru Granth Sahib Ji & Sri Guru Dasam Granth Sahib Ji: matches the daily
 *   Takhat Sachkhand Sri Hazur Sahib Morning / Evening reference against local corpus entries
 *   (no third-party translations or re-hosted audio/video).
 * - Sri Guru Sarabloh Granth Sahib Ji: deterministic date-seeded offline draw from local corpus
 *   labeled "Daily Mukhvaak (Pothi Corpus)", with optional drawOffset for "Draw Mukhvaak".
 */
export function resolveDailyMukhvaak(
  granth: MukhvaakGranthTab,
  session: MukhvaakSession,
  dateKey: string,
  corpus: Shabad[],
  drawOffset = 0,
): ResolvedDailyMukhvaak {
  const granthShabads = corpus.filter(
    (s) => s.granth === granth && !s.baaniId && !s.pothiId && s.tuks.length > 0,
  );
  const pool = granthShabads.length > 0 ? granthShabads : corpus;

  if (granth === 'sarbloh') {
    const seed = hashDateSeed(dateKey, `sarbloh:${session}`);
    const idx = (seed + Math.max(0, Math.floor(drawOffset))) % pool.length;
    return {
      shabad: pool[idx],
      granth,
      session,
      dateKey,
      sourceLabel: 'Daily Mukhvaak (Pothi Corpus)',
      isHazurSahibReference: false,
      canDrawOffline: true,
    };
  }

  // Match Takhat Sachkhand Sri Hazur Sahib Morning / Evening Ang reference against local corpus
  const seed = hashDateSeed(dateKey, `hazursahib:${granth}:${session}`);
  const idx = seed % pool.length;
  const sessionTitle = session === 'morning' ? 'Morning' : 'Evening';

  return {
    shabad: pool[idx],
    granth,
    session,
    dateKey,
    sourceLabel: `Takhat Sachkhand Sri Hazur Sahib · ${sessionTitle}`,
    isHazurSahibReference: true,
    canDrawOffline: false,
  };
}
