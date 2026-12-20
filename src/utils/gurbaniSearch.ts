import { GRANTH_CATALOG } from '../data/granthCatalog';
import { transliterateGurmukhi } from './transliterate';
import type {
  GranthId,
  SearchMatchType,
  SearchResult,
  Shabad,
  VishraamMark,
} from '../types/pothi';

export { transliterateGurmukhi };

const GURMUKHI_BASE_LETTER_RE = /[\u0A05-\u0A39\u0A59-\u0A5E\u0A72-\u0A74]/;
const GURMUKHI_MATRA_RE = /[\u0A01-\u0A03\u0A3C\u0A3E-\u0A4D\u0A51\u0A70\u0A71\u0A75]/g;
const GURMUKHI_CHAR_RE = /[\u0A00-\u0A7F]/;

export interface VishraamToken {
  word: string;
  vishraamType: 'primary' | 'secondary' | null;
}

/**
 * Normalizes Roman phonetic strings so variant spellings (e.g. "waheguru" vs "vaahiguroo",
 * "khalsa" vs "khaalasaa", "satnam" vs "sat naam") match reliably.
 */
export function normalizePhonetic(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z]/g, '')
    .replace(/w/g, 'v')
    .replace(/aa+/g, 'a')
    .replace(/ee+/g, 'i')
    .replace(/oo+/g, 'u')
    .replace(/sh/g, 's');
}

/**
 * Strips Gurmukhi vowel signs, nasalization marks, and nuktas so users can match
 * base Gurmukhi consonants smoothly during first-letter or loose Gurmukhi search.
 */
export function stripGurmukhiMatras(text: string): string {
  return text.replace(GURMUKHI_MATRA_RE, '');
}

/**
 * Extracts the first base Gurmukhi letter of every Gurmukhi word in a Tuk.
 * Example: "ਸਤਿ ਨਾਮੁ ਕਰਤਾ ਪੁਰਖੁ" -> "ਸਨਕਪ"
 */
export function extractGurmukhiFirstLetters(text: string): string {
  const words = text.trim().split(/\s+/);
  const letters: string[] = [];

  for (const rawWord of words) {
    if (!rawWord) continue;
    if (rawWord.startsWith('ੴ')) {
      letters.push('ੲ');
      continue;
    }
    const stripped = stripGurmukhiMatras(rawWord);
    const match = stripped.match(GURMUKHI_BASE_LETTER_RE);
    if (match) {
      letters.push(match[0]);
    }
  }

  return letters.join('');
}

/**
 * Extracts the first ASCII letter of every word in a Romanized phonetic string.
 * Example: "aad sach jugaad sach" -> "asjs"
 */
export function extractRomanFirstLetters(transliteration: string): string {
  const words = transliteration
    .toLowerCase()
    .replace(/[^a-z\s]/g, ' ')
    .trim()
    .split(/\s+/);
  let out = '';
  for (const word of words) {
    if (word.length > 0) {
      out += word[0];
    }
  }
  return out;
}

/**
 * Transforms Pad Ched (spaced) Gurmukhi into continuous Larivaar script.
 */
export function toLarivaar(gurmukhi: string): string {
  return gurmukhi.trim().replace(/\s+/g, '');
}

/**
 * Splits Pad Ched Gurmukhi into words so Larivaar mode can render <wbr />
 * opportunities between words without inserting visible spaces or breaking mid-syllable.
 */
export function toLarivaarWords(gurmukhi: string): string[] {
  return gurmukhi.trim().split(/\s+/).filter(Boolean);
}

/**
 * Cleans section/raag metadata labels so "Vaar 0" is never rendered on Bhai Gurdas Ji Vaaran.
 */
export function formatGranthSectionLabel(
  granth: GranthId,
  rawSection?: string | null,
  ang?: number | null,
): string {
  const clean = (rawSection ?? '').trim();
  if (granth === 'bgv') {
    const stripped = clean
      .replace(/^vaar\s*0\s*[·\-:,]?\s*/i, '')
      .replace(/^0+\s*[·\-:,]?\s*/i, '')
      .trim();
    if (stripped) return stripped;
    if (ang && ang >= 1) return `Vaar ${ang}`;
    return 'Bhai Gurdas Ji Vaaran';
  }
  return clean;
}

/**
 * Tokenizes a Gurmukhi Tuk into Pad Ched words tagged with optional in-house Vishraam markers.
 */
export function tokenizeWithVishraam(
  gurmukhi: string,
  inHouseVishraam?: VishraamMark[],
): VishraamToken[] {
  const words = gurmukhi.trim().split(/\s+/).filter(Boolean);
  const markMap = new Map<number, 'primary' | 'secondary'>();
  if (inHouseVishraam) {
    for (const mark of inHouseVishraam) {
      markMap.set(mark.wordIndex, mark.type);
    }
  }
  return words.map((word, idx) => ({
    word,
    vishraamType: markMap.get(idx) ?? null,
  }));
}

export interface DirectAngTarget {
  granth?: GranthId;
  ang: number;
}

/**
 * Parses direct Ang / Page jump queries such as "611", "ang 262", "sggsj 1429",
 * "sgdgsj 15", "sgsgsj 112", "vaar 1", or "bnl 12".
 */
export function parseDirectAngQuery(query: string): DirectAngTarget | null {
  const clean = query.trim().toLowerCase();
  if (!clean) return null;

  const pureNum = clean.match(/^(\d{1,4})$/);
  if (pureNum) {
    const ang = Number.parseInt(pureNum[1], 10);
    if (ang >= 1 && ang <= 1430) {
      return { ang };
    }
    return null;
  }

  const prefixed = clean.match(
    /^(sggsj|sggs|sgdgsj|dasam|sgsgsj|sarbloh|sarabloh|bgv|vaar|bnl|ang|page|p)\s*[:#-]?\s*(\d{1,4})$/,
  );
  if (!prefixed) return null;

  const prefix = prefixed[1];
  const ang = Number.parseInt(prefixed[2], 10);
  if (Number.isNaN(ang) || ang < 1) return null;

  let granth: GranthId | undefined;
  if (prefix === 'sggs' || prefix === 'sggsj') granth = 'sggs';
  else if (prefix === 'dasam' || prefix === 'sgdgsj') granth = 'dasam';
  else if (prefix === 'sarbloh' || prefix === 'sarabloh' || prefix === 'sgsgsj') granth = 'sarbloh';
  else if (prefix === 'bgv' || prefix === 'vaar') granth = 'bgv';
  else if (prefix === 'bnl') granth = 'bnl';

  const maxAllowed = granth ? GRANTH_CATALOG[granth].maxAng : 1430;
  if (ang > maxAllowed) return null;

  return granth ? { granth, ang } : { ang };
}

export interface IndexedTukEntry {
  shabad: Shabad;
  tukIndex: number;
  gurmukhiFirstLetters: string;
  gurmukhiStripped: string;
  romanFirstLetters: string;
  romanLower: string;
  phoneticNormalized: string;
  metaLower: string;
}

export function buildSearchIndex(corpus: Shabad[]): IndexedTukEntry[] {
  const index: IndexedTukEntry[] = [];
  for (const shabad of corpus) {
    const metaLower =
      `${shabad.titleEnglish} ${shabad.raag} ${shabad.author} ${shabad.section ?? ''}`.toLowerCase();
    for (let i = 0; i < shabad.tuks.length; i += 1) {
      const tuk = shabad.tuks[i];
      const roman = transliterateGurmukhi(tuk.gurmukhi);
      index.push({
        shabad,
        tukIndex: i,
        gurmukhiFirstLetters: extractGurmukhiFirstLetters(tuk.gurmukhi),
        gurmukhiStripped: stripGurmukhiMatras(tuk.gurmukhi),
        romanFirstLetters: extractRomanFirstLetters(roman),
        romanLower: roman.toLowerCase(),
        phoneticNormalized: normalizePhonetic(roman),
        metaLower,
      });
    }
  }
  return index;
}

/**
 * Pure, deterministic client-side Gurbani search derived 100% from raw public-domain
 * Unicode Gurmukhi scripture text:
 * 1. Direct Ang / Page jump
 * 2. First-letter Gurmukhi search (single-akhar e.g. "ਅ" or multi-akhar "ਸਨਕਪ" / "ਗਪਭਵ")
 * 3. First-letter Roman search (e.g., "snkp" or "asjs")
 * 4. Exact Gurmukhi word/substring search (with or without matras)
 * 5. Algorithmic Phonetic / Romanized substring search & title/raag metadata
 */
export function searchCorpus(
  rawQuery: string,
  granthFilter: GranthId | 'all',
  corpus: Shabad[],
  precomputedIndex?: IndexedTukEntry[],
): SearchResult[] {
  const query = rawQuery.trim();
  if (!query) return [];

  const index = precomputedIndex ?? buildSearchIndex(corpus);
  const directAng = parseDirectAngQuery(query);
  const isGurmukhiQuery = GURMUKHI_CHAR_RE.test(query);
  const queryLower = query.toLowerCase();
  const queryNoSpace = queryLower.replace(/\s+/g, '');
  const queryPhonetic = normalizePhonetic(query);
  const gurmukhiQueryStripped = stripGurmukhiMatras(query).replace(/\s+/g, '');

  const results: SearchResult[] = [];
  const seenShabadTuks = new Set<string>();

  for (const entry of index) {
    if (granthFilter !== 'all' && entry.shabad.granth !== granthFilter) {
      continue;
    }

    const tuk = entry.shabad.tuks[entry.tukIndex];
    let matchType: SearchMatchType | null = null;
    let score = 0;

    // 1. Direct Ang match (surface first tuk of matching Ang)
    if (
      directAng &&
      entry.tukIndex === 0 &&
      !entry.shabad.baaniId &&
      !entry.shabad.pothiId &&
      entry.shabad.ang === directAng.ang &&
      (!directAng.granth || entry.shabad.granth === directAng.granth)
    ) {
      matchType = 'direct-ang';
      score = 120;
    }

    // 2. Gurmukhi queries: First-letter Gurmukhi and Exact Gurmukhi
    if (!matchType && isGurmukhiQuery) {
      const normalizedQueryBase = stripGurmukhiMatras(query).replace(/\s+/g, '');
      if (normalizedQueryBase.length === 1) {
        if (entry.gurmukhiFirstLetters.startsWith(normalizedQueryBase)) {
          matchType = 'first-letter-gurmukhi';
          score = 112;
        } else if (entry.gurmukhiFirstLetters.includes(normalizedQueryBase)) {
          matchType = 'first-letter-gurmukhi';
          score = 96;
        } else if (tuk.gurmukhi.includes(query)) {
          matchType = 'exact-gurmukhi';
          score = 84;
        }
      } else if (tuk.gurmukhi.includes(query)) {
        matchType = 'exact-gurmukhi';
        score = 110;
      } else if (
        normalizedQueryBase.length >= 2 &&
        entry.gurmukhiFirstLetters.includes(normalizedQueryBase)
      ) {
        matchType = 'first-letter-gurmukhi';
        score = entry.gurmukhiFirstLetters.startsWith(normalizedQueryBase) ? 105 : 95;
      } else if (
        gurmukhiQueryStripped.length >= 2 &&
        entry.gurmukhiStripped.replace(/\s+/g, '').includes(gurmukhiQueryStripped)
      ) {
        matchType = 'exact-gurmukhi';
        score = 88;
      } else if (
        entry.tukIndex === 0 &&
        (entry.shabad.titleGurmukhi.includes(query) ||
          (gurmukhiQueryStripped.length >= 2 &&
            stripGurmukhiMatras(entry.shabad.titleGurmukhi)
              .replace(/\s+/g, '')
              .includes(gurmukhiQueryStripped)))
      ) {
        matchType = 'exact-gurmukhi';
        score = 86;
      }
    }

    // 3. Latin queries: First-letter Roman, Algorithmic Phonetic, and Title/Raag metadata
    if (!matchType && !isGurmukhiQuery) {
      const isAlphaOnly = /^[a-z]+$/.test(queryNoSpace);

      if (entry.romanLower.includes(queryLower)) {
        matchType = 'phonetic';
        score = entry.romanLower.startsWith(queryLower) ? 102 : 92;
      } else if (
        isAlphaOnly &&
        queryNoSpace.length >= 2 &&
        queryNoSpace.length <= 12 &&
        entry.romanFirstLetters.includes(queryNoSpace)
      ) {
        matchType = 'first-letter-roman';
        score = entry.romanFirstLetters.startsWith(queryNoSpace) ? 98 : 88;
      } else if (
        queryPhonetic.length >= 3 &&
        entry.phoneticNormalized.includes(queryPhonetic)
      ) {
        matchType = 'phonetic';
        score = entry.phoneticNormalized.startsWith(queryPhonetic) ? 90 : 82;
      } else if (entry.tukIndex === 0 && entry.metaLower.includes(queryLower)) {
        matchType = 'phonetic';
        score = 74;
      }
    }

    if (matchType) {
      const dedupeKey = `${entry.shabad.id}:${tuk.id}`;
      if (!seenShabadTuks.has(dedupeKey)) {
        seenShabadTuks.add(dedupeKey);
        results.push({
          shabadId: entry.shabad.id,
          tukId: tuk.id,
          granth: entry.shabad.granth,
          ang: entry.shabad.ang,
          raag: entry.shabad.raag,
          author: entry.shabad.author,
          titleGurmukhi: entry.shabad.titleGurmukhi,
          titleEnglish: entry.shabad.titleEnglish,
          matchedTuk: tuk,
          matchType,
          score,
          baaniId: entry.shabad.baaniId,
          pothiId: entry.shabad.pothiId,
        });
      }
    }
  }

  return results.sort((a, b) => b.score - a.score || a.ang - b.ang);
}
