import { BANI_CATALOG } from './baniCatalog';
import type { BaaniCollection } from '../types/pothi';

/**
 * All 29 Banis from tk_banis/tk_bani_lines. Text is NOT bundled here —
 * it loads in full from tatkhalsa_pothi_lite.sqlite via the worker.
 */
export const NITNEM_AND_COLLECTIONS: BaaniCollection[] = BANI_CATALOG.map((b, i) => ({
  id: b.slug,
  category: b.category,
  order: i + 1,
  nameGurmukhi: b.nameGurmukhi,
  nameEnglish: b.nameEnglish,
  timeOfDay: b.timeOfDay,
  granthSource: b.granthSource,
  description: b.description,
  tkBaniId: b.tkBaniId,
  lineCount: b.lineCount,
  tuks: [],
}));
