import { NITNEM_AND_COLLECTIONS } from '../data/nitnemBaanis';
import { SAMPARDAI_POTHIS } from '../data/sampardaiPothis';
import type {
  BaaniCollection,
  SampardaiPothi,
  Tuk,
} from '../types/pothi';
import {
  DEFAULT_READER_SETTINGS,
  DEFAULT_SEHAJ_PROGRESS,
  DEFAULT_SEHAJ_STATS,
  buildBackupPayload,
  enqueueQueueItem,
  moveQueueItem,
  parseBackupPayload,
  recordAngReadStats,
  recordHistoryEntry,
  removeBookmark,
  removeQueueItem,
  sanitizeReaderSettings,
  sanitizeSehajProgress,
  sanitizeSehajStats,
  toggleBookmark,
  updateGranthAng,
} from './pothiCoreState';

export {
  DEFAULT_READER_SETTINGS,
  DEFAULT_SEHAJ_PROGRESS,
  DEFAULT_SEHAJ_STATS,
  buildBackupPayload,
  enqueueQueueItem,
  moveQueueItem,
  parseBackupPayload,
  recordAngReadStats,
  recordHistoryEntry,
  removeBookmark,
  removeQueueItem,
  sanitizeReaderSettings,
  sanitizeSehajProgress,
  sanitizeSehajStats,
  toggleBookmark,
  updateGranthAng,
};

export function getPothiById(pothiId: string): SampardaiPothi {
  return SAMPARDAI_POTHIS.find((p) => p.id === pothiId) ?? SAMPARDAI_POTHIS[0];
}

/**
 * Returns the 9 Foundational Nitnem Baanis in the exact, isolated order prescribed
 * by the selected Sampardai Pothi.
 */
export function getOrderedNitnemForPothi(pothiId: string): BaaniCollection[] {
  const pothi = getPothiById(pothiId);
  const nitnemMap = new Map(
    NITNEM_AND_COLLECTIONS.filter((b) => b.category === 'nitnem').map((b) => [b.id, b]),
  );

  const ordered: BaaniCollection[] = [];
  for (const id of pothi.nitnemOrder) {
    const baani = nitnemMap.get(id);
    if (baani) {
      ordered.push(baani);
      nitnemMap.delete(id);
    }
  }
  for (const remaining of nitnemMap.values()) {
    ordered.push(remaining);
  }
  return ordered;
}

export function getAdditionalCollections(pothiId?: string): BaaniCollection[] {
  const additional = NITNEM_AND_COLLECTIONS.filter((b) => b.category === 'additional');
  if (!pothiId) return additional;
  // Sampardai variation: same Gurbani text for all, but each tradition's
  // additional-Bani selection order rotates by its Pothi index.
  const offset = (getPothiById(pothiId).index - 1) % additional.length;
  return [...additional.slice(offset), ...additional.slice(0, offset)];
}

/** Full continuous reading sequence for a Sampardai: Nitnem order + additional Banis. */
export function getBaniSequenceForPothi(pothiId: string): BaaniCollection[] {
  return [...getOrderedNitnemForPothi(pothiId), ...getAdditionalCollections(pothiId)];
}

export interface ResolvedPothiBaani {
  pothi: SampardaiPothi;
  baani: BaaniCollection;
  openingNote: string | null;
  closingNote: string | null;
  tuks: Tuk[];
}

/**
 * Strictly isolates a Baani's Manglacharan, Maryada notes, and closing Tuks
 * to ONLY the selected Sampardai Pothi without ever mixing variants.
 */
export function resolveBaaniForPothi(
  pothiId: string,
  baaniId: string,
): ResolvedPothiBaani | null {
  const pothi = getPothiById(pothiId);
  const baani = NITNEM_AND_COLLECTIONS.find((b) => b.id === baaniId);
  if (!baani) return null;

  const variant = pothi.baaniVariants[baaniId];
  const tuks: Tuk[] = [
    pothi.manglacharan,
    ...(variant?.extraOpeningTuks ?? []),
    ...baani.tuks,
    ...(variant?.extraClosingTuks ?? []),
  ];

  return {
    pothi,
    baani,
    openingNote: variant?.openingNote ?? null,
    closingNote: variant?.closingNote ?? null,
    tuks,
  };
}
