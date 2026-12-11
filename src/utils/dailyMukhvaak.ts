import type { MukhvaakSession } from '../types/pothi';

export const HAZUR_SAHIB_MUKHVAAK_URL = 'https://hazursahib.com/web/hukaamnama';
export const HAZUR_SAHIB_YOUTUBE_URL = 'https://www.youtube.com/@hazursahiblivechannel1059';
export const HAZUR_SAHIB_YOUTUBE_HANDLE = '@hazursahiblivechannel1059';

export interface TimeOfDayNitnem {
  baaniId: 'japji-sahib' | 'rehras-sahib' | 'kirtan-sohila';
  periodLabel: string;
  nameEnglish: string;
  nameGurmukhi: string;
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
