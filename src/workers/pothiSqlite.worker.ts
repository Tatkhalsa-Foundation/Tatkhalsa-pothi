import initSqlJs, { type Database, type SqlJsStatic } from 'sql.js';
import {
  GRANTH_CATALOG,
  SGGS_RAAG_SECTIONS,
  getRaagForSggsAng,
} from '../data/granthCatalog';
import type {
  GranthId,
  MukhvaakGranthTab,
  MukhvaakSession,
  SearchMatchType,
  SearchResult,
  Tuk,
} from '../types/pothi';
import { hashDateSeed } from '../utils/dailyMukhvaak';
import {
  type DirectAngTarget,
  formatGranthSectionLabel,
  parseDirectAngQuery,
  searchCorpus,
  transliterateGurmukhi,
} from '../utils/gurbaniSearch';

/**
 * Explicit schema of the clean-room Pothi databases:
 *  tatkhalsa_pothi_lite.sqlite
 *    tk_sources(tk_source_id, name_english, name_gurmukhi)
 *    tk_authors(tk_author_id, name_english, name_gurmukhi)
 *    tk_sections(tk_section_id, tk_source_id, seq, name_english, name_gurmukhi)
 *    tk_lines(tk_id, tk_source_id, tk_section_id, tk_author_id, shabad_num,
 *             ang, line_num, gurmukhi, first_letters_en)
 *    tk_banis(tk_bani_id, name_english, name_gurmukhi)
 *    tk_bani_lines(tk_bani_id, tk_line_id, seq)
 *  tatkhalsa_pothi_teeka_pd.sqlite  (lazy-loaded only when Teeka is toggled ON)
 *    tk_teeka_pd(tk_id, teeka_public_domain)  -- joined 1-to-1 on tk_lines.tk_id
 */
export const GRANTH_SOURCE_IDS: Record<GranthId, number[]> = {
  sggs: [7],
  dasam: [6],
  sarbloh: [8],
  bgv: [9, 5],
  bnl: [2, 3, 4, 10],
};

const SOURCE_TO_GRANTH: Record<number, GranthId> = {
  7: 'sggs',
  6: 'dasam',
  8: 'sarbloh',
  9: 'bgv',
  5: 'bgv',
  2: 'bnl',
  3: 'bnl',
  4: 'bnl',
  10: 'bnl',
  1: 'dasam',
};

export interface AngPayload {
  granth: GranthId;
  ang: number;
  maxAng: number;
  unitLabel: string;
  headingGurmukhi: string;
  headingEnglish: string;
  raag: string;
  author: string;
  tuks: Tuk[];
  source: 'sqlite' | 'bundled';
}

export interface BaniPayload {
  tkBaniId: number;
  nameEnglish: string;
  nameGurmukhi: string;
  tuks: Tuk[];
  source: 'sqlite' | 'bundled';
}

export interface MukhvaakPayload {
  granth: MukhvaakGranthTab;
  session: MukhvaakSession;
  dateKey: string;
  ang: number | null;
  sectionName: string;
  author: string;
  tuks: Tuk[];
  /** Honest provenance label shown in the UI. */
  sourceLabel: string;
  /** True only when a live Hazur Sahib daily reference was actually fetched. */
  isHazurSahibReference: boolean;
}

export interface RaagCatalogEntry {
  id: string;
  nameEnglish: string;
  nameGurmukhi: string;
  granth: GranthId;
  startAng?: number;
  endAng?: number;
  lineCount?: number;
}

export interface AuthorCatalogEntry {
  id: string;
  nameEnglish: string;
  nameGurmukhi: string;
  granth: GranthId;
  sampleAng: number;
  category: 'Guru Sahiban' | 'Bhagats' | 'Bhatts & Gursikhs' | 'Classic Panthic Poets';
}

export interface CatalogMetaPayload {
  raags: RaagCatalogEntry[];
  authors: AuthorCatalogEntry[];
  source: 'sqlite' | 'bundled';
}

export interface RandomShabadPayload {
  id: string;
  granth: GranthId;
  ang: number;
  raag: string;
  author: string;
  titleGurmukhi: string;
  titleEnglish: string;
  tuks: Tuk[];
  source: 'sqlite' | 'bundled';
}

export type PothiWorkerRequest =
  | { type: 'search'; requestId: number; query: string; granthFilter: GranthId | 'all' }
  | { type: 'getAng'; requestId: number; granth: GranthId; ang: number }
  | { type: 'getBani'; requestId: number; tkBaniId: number }
  | { type: 'getTeeka'; requestId: number; tukIds: string[] }
  | {
      type: 'getMukhvaak';
      requestId: number;
      granth: MukhvaakGranthTab;
      session: MukhvaakSession;
      dateKey: string;
      drawOffset: number;
    }
  | { type: 'getCatalogMeta'; requestId: number }
  | { type: 'getRandomShabad'; requestId: number; seed: number; granthFilter?: GranthId | 'all' }
  | { type: 'status'; requestId: number };

export type PothiWorkerResponse =
  | {
      type: 'search';
      requestId: number;
      results: SearchResult[];
      directAng: DirectAngTarget | null;
      elapsedMs: number;
      indexedShabads: number;
      indexedTuks: number;
      corpusSource: 'sqlite' | 'bundled';
    }
  | { type: 'getAng'; requestId: number; payload: AngPayload }
  | { type: 'getBani'; requestId: number; payload: BaniPayload | null }
  | {
      type: 'getTeeka';
      requestId: number;
      teekaByTukId: Record<string, string>;
      teekaAvailable: boolean;
    }
  | { type: 'getMukhvaak'; requestId: number; payload: MukhvaakPayload | null }
  | { type: 'getCatalogMeta'; requestId: number; payload: CatalogMetaPayload }
  | { type: 'getRandomShabad'; requestId: number; payload: RandomShabadPayload | null }
  | { type: 'status'; requestId: number; sqliteLoaded: boolean; teekaLoaded: boolean };

let sqlJsPromise: Promise<SqlJsStatic> | null = null;
let mainDbPromise: Promise<Database | null> | null = null;
let teekaDbPromise: Promise<Database | null> | null = null;
let mainDbReady = false;
let teekaDbReady = false;

function getSqlJs(): Promise<SqlJsStatic> {
  if (!sqlJsPromise) {
    sqlJsPromise = initSqlJs({ locateFile: () => '/data/sql-wasm.wasm' });
  }
  return sqlJsPromise;
}

async function openSqlite(url: string): Promise<Database | null> {
  try {
    const res = await fetch(url, { cache: 'default' });
    if (!res.ok) return null;
    if ((res.headers.get('content-type') || '').includes('text/html')) return null;
    const buf = new Uint8Array(await res.arrayBuffer());
    if (
      buf.byteLength < 100 ||
      buf[0] !== 0x53 ||
      buf[1] !== 0x51 ||
      buf[2] !== 0x4c ||
      buf[3] !== 0x69
    ) {
      return null;
    }
    const SQL = await getSqlJs();
    return new SQL.Database(buf);
  } catch {
    return null;
  }
}

function getMainDatabase(): Promise<Database | null> {
  if (!mainDbPromise) {
    mainDbPromise = openSqlite('/data/tatkhalsa_pothi_lite.sqlite').then((db) => {
      mainDbReady = Boolean(db);
      return db;
    });
  }
  return mainDbPromise;
}

/** Lazy-loaded ONLY when the user toggles Public-Domain Teeka / Arth ON. */
function getTeekaDatabase(): Promise<Database | null> {
  if (!teekaDbPromise) {
    teekaDbPromise = openSqlite('/data/tatkhalsa_pothi_teeka_pd.sqlite').then((db) => {
      teekaDbReady = Boolean(db);
      return db;
    });
  }
  return teekaDbPromise;
}

type Row = Array<string | number | null>;

function queryAll(db: Database, sql: string, params: Array<string | number> = []): Row[] {
  const stmt = db.prepare(sql);
  try {
    if (params.length) stmt.bind(params);
    const rows: Row[] = [];
    while (stmt.step()) rows.push(stmt.get() as Row);
    return rows;
  } finally {
    stmt.free();
  }
}

const LINE_SELECT = `
  SELECT l.tk_id, l.gurmukhi, l.ang, l.tk_source_id, l.shabad_num,
         COALESCE(s.name_english, ''), COALESCE(a.name_english, '')
  FROM tk_lines l
  LEFT JOIN tk_sections s ON s.tk_section_id = l.tk_section_id
  LEFT JOIN tk_authors a ON a.tk_author_id = l.tk_author_id`;

function rowsToTuks(rows: Row[]): Tuk[] {
  return rows
    .filter((r) => String(r[1] ?? '').trim())
    .map((r) => ({ id: String(r[0]), gurmukhi: String(r[1]).trim() }));
}

/** Ordered (source, section) units for granths whose lines have no Ang. */
function sectionUnits(
  db: Database,
  granth: GranthId,
): Array<{ sectionId: number; name: string }> {
  const ids = GRANTH_SOURCE_IDS[granth];
  const rows = queryAll(
    db,
    `SELECT tk_section_id, name_english FROM tk_sections
     WHERE tk_source_id IN (${ids.map(() => '?').join(',')})
     ORDER BY tk_source_id, seq`,
    ids,
  );
  return rows.map((r) => ({
    sectionId: Number(r[0]),
    name: formatGranthSectionLabel(granth, String(r[1] ?? '')),
  }));
}

async function buildBundledAngFallback(granth: GranthId, ang: number): Promise<AngPayload> {
  const { FULL_SEARCH_CORPUS } = await import('../data/fullSearchCorpus');
  const meta = GRANTH_CATALOG[granth];
  const clampedAng = Math.max(1, Math.min(meta.maxAng, Math.floor(ang) || 1));
  const matches = FULL_SEARCH_CORPUS.filter(
    (s) => !s.baaniId && !s.pothiId && s.granth === granth && s.ang === clampedAng,
  );
  if (matches.length > 0) {
    const first = matches[0];
    return {
      granth,
      ang: clampedAng,
      maxAng: meta.maxAng,
      unitLabel: meta.unitLabel,
      headingGurmukhi: first.titleGurmukhi,
      headingEnglish: `${meta.shortName} — ${meta.unitLabel} ${clampedAng}`,
      raag: formatGranthSectionLabel(granth, first.raag, clampedAng),
      author: first.author,
      tuks: matches.flatMap((s) => s.tuks),
      source: 'bundled',
    };
  }
  const sggsSection = granth === 'sggs' ? getRaagForSggsAng(clampedAng) : null;
  return {
    granth,
    ang: clampedAng,
    maxAng: meta.maxAng,
    unitLabel: meta.unitLabel,
    headingGurmukhi: sggsSection ? sggsSection.gurmukhi : meta.gurmukhiName,
    headingEnglish: `${meta.shortName} — ${meta.unitLabel} ${clampedAng}`,
    raag: sggsSection ? sggsSection.raag : meta.shortName,
    author: meta.fullName,
    tuks: [],
    source: 'bundled',
  };
}

async function queryAng(granth: GranthId, requestedAng: number): Promise<AngPayload> {
  const meta = GRANTH_CATALOG[granth];
  const ang = Math.max(1, Math.min(meta.maxAng, Math.floor(requestedAng) || 1));
  const db = await getMainDatabase();
  if (!db) return buildBundledAngFallback(granth, ang);
  try {
    let rows: Row[];
    let sectionName = '';
    if (granth === 'sggs' || granth === 'dasam') {
      rows = queryAll(
        db,
        `${LINE_SELECT} WHERE l.tk_source_id = ? AND l.ang = ? ORDER BY l.line_num, l.tk_id`,
        [GRANTH_SOURCE_IDS[granth][0], ang],
      );
    } else {
      const units = sectionUnits(db, granth);
      const unit = units[ang - 1];
      if (!unit) return buildBundledAngFallback(granth, ang);
      sectionName = formatGranthSectionLabel(granth, unit.name, ang);
      rows = queryAll(db, `${LINE_SELECT} WHERE l.tk_section_id = ? ORDER BY l.tk_id`, [
        unit.sectionId,
      ]);
    }
    const tuks = rowsToTuks(rows);
    if (!tuks.length) return buildBundledAngFallback(granth, ang);
    const sggsSection = granth === 'sggs' ? getRaagForSggsAng(ang) : null;
    const rawRaag = sectionName || String(rows[0][5] ?? '') || sggsSection?.raag || meta.shortName;
    const cleanRaag = formatGranthSectionLabel(granth, rawRaag, ang);
    return {
      granth,
      ang,
      maxAng: meta.maxAng,
      unitLabel: meta.unitLabel,
      headingGurmukhi: sggsSection ? sggsSection.gurmukhi : meta.gurmukhiName,
      headingEnglish: `${meta.shortName} — ${meta.unitLabel} ${ang}${sectionName ? ` · ${sectionName}` : ''}`,
      raag: cleanRaag,
      author: String(rows.find((r) => r[6])?.[6] ?? '') || meta.fullName,
      tuks,
      source: 'sqlite',
    };
  } catch {
    return buildBundledAngFallback(granth, ang);
  }
}

const BUNDLED_BANI_SHABAD_MAP: Record<number, string[]> = {
  14: ['sggs-1-japji', 'sggs-2-hukami'],
  13: ['dasam-1-jaap'],
  29: ['dasam-13-savaiye'],
  9: ['dasam-15-chaupai'],
  4: ['sggs-917-anand'],
  20: ['sggs-8-sodar'],
  23: ['sggs-12-sohila', 'sggs-13-gagan'],
  25: ['dasam-710-shabad-hazare'],
  12: ['dasam-119-chandi'],
  26: ['sggs-262-sukhmani'],
  8: ['sggs-462-asa-di-var'],
  27: ['sggs-1426-salok-m9'],
  16: ['sggs-1429-mundavani'],
  18: ['sggs-1430-raag-mala'],
  6: ['sggs-13-gagan'],
  1: ['dasam-11-akal-ustat'],
};

async function buildBundledBaniFallback(tkBaniId: number): Promise<BaniPayload | null> {
  const [{ BANI_CATALOG }, { FULL_SEARCH_CORPUS }] = await Promise.all([
    import('../data/baniCatalog'),
    import('../data/fullSearchCorpus'),
  ]);
  const entry = BANI_CATALOG.find((b) => b.tkBaniId === tkBaniId);
  if (!entry) return null;
  const mappedIds = BUNDLED_BANI_SHABAD_MAP[tkBaniId] ?? [];
  const tuks = mappedIds.flatMap(
    (id) => FULL_SEARCH_CORPUS.find((s) => s.id === id)?.tuks ?? [],
  );
  const fallbackTuks =
    tuks.length > 0
      ? tuks
      : FULL_SEARCH_CORPUS.find((s) => s.granth === entry.granthSource && s.tuks.length > 0)?.tuks ??
        [];
  return {
    tkBaniId,
    nameEnglish: entry.nameEnglish,
    nameGurmukhi: entry.nameGurmukhi,
    tuks: fallbackTuks,
    source: 'bundled',
  };
}

async function queryBani(tkBaniId: number): Promise<BaniPayload | null> {
  const db = await getMainDatabase();
  if (!db) return buildBundledBaniFallback(tkBaniId);
  try {
    const head = queryAll(db, 'SELECT name_english, name_gurmukhi FROM tk_banis WHERE tk_bani_id = ?', [
      tkBaniId,
    ]);
    if (!head.length) return buildBundledBaniFallback(tkBaniId);
    const rows = queryAll(
      db,
      `SELECT l.tk_id, l.gurmukhi FROM tk_bani_lines bl
       JOIN tk_lines l ON l.tk_id = bl.tk_line_id
       WHERE bl.tk_bani_id = ? ORDER BY bl.seq`,
      [tkBaniId],
    );
    return {
      tkBaniId,
      nameEnglish: String(head[0][0] ?? ''),
      nameGurmukhi: String(head[0][1] ?? ''),
      tuks: rowsToTuks(rows),
      source: 'sqlite',
    };
  } catch {
    return buildBundledBaniFallback(tkBaniId);
  }
}

async function queryTeeka(
  tukIds: string[],
): Promise<{ teekaByTukId: Record<string, string>; teekaAvailable: boolean }> {
  const numericIds = tukIds.map((id) => Number(id)).filter((n) => Number.isInteger(n) && n > 0);
  if (!numericIds.length) return { teekaByTukId: {}, teekaAvailable: false };
  const db = await getTeekaDatabase();
  if (!db) return { teekaByTukId: {}, teekaAvailable: false };
  const teekaByTukId: Record<string, string> = {};
  try {
    for (let i = 0; i < numericIds.length; i += 400) {
      const chunk = numericIds.slice(i, i + 400);
      const rows = queryAll(
        db,
        `SELECT tk_id, teeka_public_domain FROM tk_teeka_pd WHERE tk_id IN (${chunk.map(() => '?').join(',')})`,
        chunk,
      );
      for (const r of rows) {
        const text = String(r[1] ?? '').trim();
        if (text) teekaByTukId[String(r[0])] = text;
      }
    }
  } catch {
    return { teekaByTukId, teekaAvailable: false };
  }
  return { teekaByTukId, teekaAvailable: true };
}

/* ---------------- Search over full tk_lines ---------------- */

const GURMUKHI_RE = /[\u0A00-\u0A7F]/;
const GURMUKHI_MATRA_RE = /[\u0A01-\u0A03\u0A3C\u0A3E-\u0A4D\u0A51\u0A70\u0A71\u0A75]/;

interface PhoneticEntry {
  tkId: number;
  roman: string;
}
let phoneticIndexPromise: Promise<PhoneticEntry[]> | null = null;

function getPhoneticIndex(db: Database): Promise<PhoneticEntry[]> {
  if (!phoneticIndexPromise) {
    phoneticIndexPromise = Promise.resolve().then(() => {
      const rows = queryAll(db, 'SELECT tk_id, gurmukhi FROM tk_lines');
      return rows.map((r) => ({
        tkId: Number(r[0]),
        roman: transliterateGurmukhi(String(r[1] ?? ''))
          .toLowerCase()
          .replace(/[^a-z0-9 ]/g, ' ')
          .replace(/\s+/g, ' ')
          .trim(),
      }));
    });
  }
  return phoneticIndexPromise;
}

function escapeLike(s: string): string {
  return s.replace(/[%_\\]/g, (c) => `\\${c}`);
}

async function querySearch(
  query: string,
  granthFilter: GranthId | 'all',
): Promise<{ results: SearchResult[]; indexedTuks: number; source: 'sqlite' | 'bundled' }> {
  const db = await getMainDatabase();
  if (!db) {
    const { FULL_SEARCH_CORPUS } = await import('../data/fullSearchCorpus');
    const bundledResults = searchCorpus(query, granthFilter, FULL_SEARCH_CORPUS).map((r) => ({
      ...r,
      raag: formatGranthSectionLabel(r.granth, r.raag, r.ang),
    }));
    const indexedTuks = FULL_SEARCH_CORPUS.reduce((acc, s) => acc + s.tuks.length, 0);
    return { results: bundledResults, indexedTuks, source: 'bundled' };
  }
  const totalRows = queryAll(db, 'SELECT COUNT(*) FROM tk_lines');
  const indexedTuks = Number(totalRows[0]?.[0] ?? 0);
  const q = query.trim();
  if (!q) return { results: [], indexedTuks, source: 'sqlite' };

  const sourceIds =
    granthFilter === 'all' ? [7, 6, 8, 9, 5, 2, 3, 4, 10, 1] : GRANTH_SOURCE_IDS[granthFilter];
  const sourceClause = `l.tk_source_id IN (${sourceIds.map(() => '?').join(',')})`;
  const LIMIT = 60;

  let rows: Row[] = [];
  let matchType: SearchMatchType = 'exact-gurmukhi';

  if (GURMUKHI_RE.test(q)) {
    const compact = q.replace(/\s+/g, '');
    if (!/\s/.test(q) && compact.length >= 2 && !GURMUKHI_MATRA_RE.test(compact)) {
      matchType = 'first-letter-gurmukhi';
      const pattern = Array.from(compact).map((ch) => escapeLike(ch)).join('% ') + '%';
      rows = queryAll(
        db,
        `${LINE_SELECT} WHERE ${sourceClause} AND l.gurmukhi LIKE ? ESCAPE '\\' ORDER BY l.tk_source_id, l.ang, l.tk_id LIMIT ${LIMIT}`,
        [...sourceIds, pattern],
      );
    } else {
      matchType = 'exact-gurmukhi';
      rows = queryAll(
        db,
        `${LINE_SELECT} WHERE ${sourceClause} AND l.gurmukhi LIKE ? ESCAPE '\\' ORDER BY l.tk_source_id, l.ang, l.tk_id LIMIT ${LIMIT}`,
        [...sourceIds, `%${escapeLike(q)}%`],
      );
    }
  } else {
    const roman = q
      .toLowerCase()
      .replace(/[^a-z0-9 ]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    const compact = roman.replace(/ /g, '');
    if (compact.length >= 2 && !roman.includes(' ')) {
      const flRows = queryAll(
        db,
        `${LINE_SELECT} WHERE ${sourceClause} AND l.first_letters_en LIKE ? ESCAPE '\\' ORDER BY l.tk_source_id, l.ang, l.tk_id LIMIT ${LIMIT}`,
        [...sourceIds, `${escapeLike(compact)}%`],
      );
      rows = flRows;
      matchType = 'first-letter-roman';
      if (rows.length < LIMIT) {
        const phonetic = await phoneticRows(
          db,
          roman,
          sourceIds,
          LIMIT - rows.length,
          new Set(rows.map((r) => Number(r[0]))),
        );
        if (phonetic.length && rows.length === 0) matchType = 'phonetic';
        rows = [...rows, ...phonetic];
      }
    } else if (roman) {
      matchType = 'phonetic';
      rows = await phoneticRows(db, roman, sourceIds, LIMIT, new Set());
    }
  }

  const seen = new Set<number>();
  const results: SearchResult[] = [];
  for (const r of rows) {
    const tkId = Number(r[0]);
    if (seen.has(tkId)) continue;
    seen.add(tkId);
    const granth = SOURCE_TO_GRANTH[Number(r[3])] ?? 'sggs';
    const meta = GRANTH_CATALOG[granth];
    const ang = r[2] === null ? 0 : Number(r[2]);
    const cleanRaag = formatGranthSectionLabel(granth, String(r[5] ?? '') || meta.shortName, ang);
    results.push({
      shabadId: `tk-${tkId}`,
      tukId: String(tkId),
      granth,
      ang,
      raag: cleanRaag,
      author: String(r[6] ?? '') || meta.fullName,
      titleGurmukhi: String(r[1] ?? ''),
      titleEnglish: `${meta.shortName}${ang ? ` · ${meta.unitLabel} ${ang}` : ''}`,
      matchedTuk: { id: String(tkId), gurmukhi: String(r[1] ?? '') },
      matchType,
      score: 1,
    });
  }
  return { results, indexedTuks, source: 'sqlite' };
}

async function phoneticRows(
  db: Database,
  romanQuery: string,
  sourceIds: number[],
  limit: number,
  exclude: Set<number>,
): Promise<Row[]> {
  if (limit <= 0) return [];
  const index = await getPhoneticIndex(db);
  const ids: number[] = [];
  for (const entry of index) {
    if (exclude.has(entry.tkId)) continue;
    if (entry.roman.includes(romanQuery)) {
      ids.push(entry.tkId);
      if (ids.length >= limit * 3) break;
    }
  }
  if (!ids.length) return [];
  const rows = queryAll(
    db,
    `${LINE_SELECT} WHERE l.tk_id IN (${ids.map(() => '?').join(',')}) AND l.tk_source_id IN (${sourceIds.map(() => '?').join(',')})`,
    [...ids, ...sourceIds],
  );
  const order = new Map(ids.map((id, i) => [id, i]));
  return rows
    .sort((a, b) => (order.get(Number(a[0])) ?? 0) - (order.get(Number(b[0])) ?? 0))
    .slice(0, limit);
}

/* ---------------- Daily Mukhvaak ---------------- */

const HAZUR_MUKHVAAK_API_URL = '';

async function fetchHazurReference(
  granth: MukhvaakGranthTab,
  session: MukhvaakSession,
  dateKey: string,
): Promise<number | null> {
  if (!HAZUR_MUKHVAAK_API_URL || granth === 'sarbloh') return null;
  try {
    const url = `${HAZUR_MUKHVAAK_API_URL}?granth=${granth}&session=${session}&date=${dateKey}`;
    const res = await fetch(url);
    if (!res.ok) return null;
    const data = (await res.json()) as { ang?: number };
    return typeof data.ang === 'number' && data.ang >= 1 ? Math.floor(data.ang) : null;
  } catch {
    return null;
  }
}

async function buildBundledMukhvaakFallback(
  granth: MukhvaakGranthTab,
  session: MukhvaakSession,
  dateKey: string,
  drawOffset: number,
): Promise<MukhvaakPayload> {
  const [{ FULL_SEARCH_CORPUS }, { GURBANI_CORPUS }] = await Promise.all([
    import('../data/fullSearchCorpus'),
    import('../data/gurbaniCorpus'),
  ]);
  const candidates = FULL_SEARCH_CORPUS.filter(
    (s) => !s.baaniId && !s.pothiId && s.granth === granth && s.tuks.length > 0,
  );
  const pool = candidates.length > 0 ? candidates : GURBANI_CORPUS;
  const seed = hashDateSeed(dateKey, `mukhvaak:${granth}:${session}`);
  const idx = (seed + Math.max(0, Math.floor(drawOffset))) % pool.length;
  const chosen = pool[idx];
  const sessionTitle = session === 'morning' ? 'Morning' : 'Evening';
  const labelPrefix = drawOffset > 0 ? 'Random Mukhvaak' : `${sessionTitle} Mukhvaak`;
  return {
    granth,
    session,
    dateKey,
    ang: chosen.ang,
    sectionName: formatGranthSectionLabel(chosen.granth, chosen.raag, chosen.ang),
    author: chosen.author,
    tuks: chosen.tuks,
    sourceLabel:
      granth === 'sarbloh'
        ? `${labelPrefix} · ${dateKey} · offline date-seeded draw`
        : `${labelPrefix} · ${dateKey} · offline date-seeded draw (Takhat Sri Hazur Sahib reference link below)`,
    isHazurSahibReference: false,
  };
}

async function queryMukhvaak(
  granth: MukhvaakGranthTab,
  session: MukhvaakSession,
  dateKey: string,
  drawOffset: number,
): Promise<MukhvaakPayload | null> {
  const db = await getMainDatabase();
  if (!db) return buildBundledMukhvaakFallback(granth, session, dateKey, drawOffset);
  try {
    const sourceId = GRANTH_SOURCE_IDS[granth][0];
    if (drawOffset === 0) {
      const hazurAng = await fetchHazurReference(granth, session, dateKey);
      if (hazurAng !== null) {
        const rows = queryAll(
          db,
          `${LINE_SELECT} WHERE l.tk_source_id = ? AND l.ang = ? ORDER BY l.line_num, l.tk_id LIMIT 12`,
          [sourceId, hazurAng],
        );
        if (rows.length) {
          return {
            granth,
            session,
            dateKey,
            ang: hazurAng,
            sectionName: String(rows[0][5] ?? ''),
            author: String(rows.find((r) => r[6])?.[6] ?? ''),
            tuks: rowsToTuks(rows),
            sourceLabel: `Takhat Sri Hazur Sahib · ${session === 'morning' ? 'Morning' : 'Evening'} Mukhvaak · ${dateKey}`,
            isHazurSahibReference: true,
          };
        }
      }
    }
    const shabadRows = queryAll(
      db,
      'SELECT DISTINCT shabad_num FROM tk_lines WHERE tk_source_id = ? ORDER BY shabad_num',
      [sourceId],
    );
    if (!shabadRows.length) {
      return buildBundledMukhvaakFallback(granth, session, dateKey, drawOffset);
    }
    const seed = hashDateSeed(dateKey, `mukhvaak:${granth}:${session}`);
    const idx = (seed + Math.max(0, Math.floor(drawOffset)) * 17) % shabadRows.length;
    const shabadNum = Number(shabadRows[idx][0]);
    const rows = queryAll(
      db,
      `${LINE_SELECT} WHERE l.tk_source_id = ? AND l.shabad_num = ? ORDER BY l.tk_id LIMIT 12`,
      [sourceId, shabadNum],
    );
    if (!rows.length) return buildBundledMukhvaakFallback(granth, session, dateKey, drawOffset);
    const sessionTitle = session === 'morning' ? 'Morning' : 'Evening';
    const labelPrefix = drawOffset > 0 ? 'Random Mukhvaak' : `${sessionTitle} Mukhvaak`;
    return {
      granth,
      session,
      dateKey,
      ang: rows[0][2] === null ? null : Number(rows[0][2]),
      sectionName: String(rows[0][5] ?? ''),
      author: String(rows.find((r) => r[6])?.[6] ?? ''),
      tuks: rowsToTuks(rows),
      sourceLabel:
        granth === 'sarbloh'
          ? `${labelPrefix} (Pothi database, date-seeded offline) · ${dateKey}`
          : `${labelPrefix} · ${dateKey} · Pothi database offline draw`,
      isHazurSahibReference: false,
    };
  } catch {
    return buildBundledMukhvaakFallback(granth, session, dateKey, drawOffset);
  }
}

/* ---------------- Dynamic Catalog Meta (Raags & Authors) ---------------- */

const BUNDLED_AUTHORS: AuthorCatalogEntry[] = [
  { id: 'auth-g1', nameEnglish: 'Sri Guru Nanak Dev Ji (Mahalla 1)', nameGurmukhi: 'ਸ੍ਰੀ ਗੁਰੂ ਨਾਨਕ ਦੇਵ ਜੀ', granth: 'sggs', sampleAng: 1, category: 'Guru Sahiban' },
  { id: 'auth-g2', nameEnglish: 'Sri Guru Angad Dev Ji (Mahalla 2)', nameGurmukhi: 'ਸ੍ਰੀ ਗੁਰੂ ਅੰਗਦ ਦੇਵ ਜੀ', granth: 'sggs', sampleAng: 462, category: 'Guru Sahiban' },
  { id: 'auth-g3', nameEnglish: 'Sri Guru Amar Das Ji (Mahalla 3)', nameGurmukhi: 'ਸ੍ਰੀ ਗੁਰੂ ਅਮਰਦਾਸ ਜੀ', granth: 'sggs', sampleAng: 917, category: 'Guru Sahiban' },
  { id: 'auth-g4', nameEnglish: 'Sri Guru Ram Das Ji (Mahalla 4)', nameGurmukhi: 'ਸ੍ਰੀ ਗੁਰੂ ਰਾਮਦਾਸ ਜੀ', granth: 'sggs', sampleAng: 773, category: 'Guru Sahiban' },
  { id: 'auth-g5', nameEnglish: 'Sri Guru Arjan Dev Ji (Mahalla 5)', nameGurmukhi: 'ਸ੍ਰੀ ਗੁਰੂ ਅਰਜਨ ਦੇਵ ਜੀ', granth: 'sggs', sampleAng: 262, category: 'Guru Sahiban' },
  { id: 'auth-g9', nameEnglish: 'Sri Guru Tegh Bahadur Sahib Ji (Mahalla 9)', nameGurmukhi: 'ਸ੍ਰੀ ਗੁਰੂ ਤੇਗ ਬਹਾਦਰ ਜੀ', granth: 'sggs', sampleAng: 1426, category: 'Guru Sahiban' },
  { id: 'auth-g10', nameEnglish: 'Sri Guru Gobind Singh Ji (Dasam & Sarabloh)', nameGurmukhi: 'ਸ੍ਰੀ ਗੁਰੂ ਗੋਬਿੰਦ ਸਿੰਘ ਜੀ', granth: 'dasam', sampleAng: 1, category: 'Guru Sahiban' },
  { id: 'auth-kabir', nameEnglish: 'Bhagat Kabir Ji', nameGurmukhi: 'ਭਗਤ ਕਬੀਰ ਜੀ', granth: 'sggs', sampleAng: 1349, category: 'Bhagats' },
  { id: 'auth-farid', nameEnglish: 'Baba Sheikh Farid Ji', nameGurmukhi: 'ਬਾਬਾ ਫਰੀਦ ਜੀ', granth: 'sggs', sampleAng: 1377, category: 'Bhagats' },
  { id: 'auth-namdev', nameEnglish: 'Bhagat Namdev Ji', nameGurmukhi: 'ਭਗਤ ਨਾਮਦੇਵ ਜੀ', granth: 'sggs', sampleAng: 1163, category: 'Bhagats' },
  { id: 'auth-ravidas', nameEnglish: 'Bhagat Ravidas Ji', nameGurmukhi: 'ਭਗਤ ਰਵਿਦਾਸ ਜੀ', granth: 'sggs', sampleAng: 658, category: 'Bhagats' },
  { id: 'auth-bhatts', nameEnglish: 'Bhatts Savaiye (Kalashar, Nalh, Mathura & Companions)', nameGurmukhi: 'ਭੱਟ ਸਵਈਏ', granth: 'sggs', sampleAng: 1389, category: 'Bhatts & Gursikhs' },
  { id: 'auth-sundar', nameEnglish: 'Baba Sundar Ji (Raamkalee Sad)', nameGurmukhi: 'ਬਾਬਾ ਸੁੰਦਰ ਜੀ', granth: 'sggs', sampleAng: 923, category: 'Bhatts & Gursikhs' },
  { id: 'auth-bgv', nameEnglish: 'Bhai Gurdas Ji (Vaaran & Kabit Savaiye)', nameGurmukhi: 'ਭਾਈ ਗੁਰਦਾਸ ਜੀ', granth: 'bgv', sampleAng: 1, category: 'Classic Panthic Poets' },
  { id: 'auth-bnl', nameEnglish: 'Bhai Nand Lal Ji Goya (Ganjnama & Rehatnama)', nameGurmukhi: 'ਭਾਈ ਨੰਦ ਲਾਲ ਜੀ ਗੋਯਾ', granth: 'bnl', sampleAng: 1, category: 'Classic Panthic Poets' },
];

function buildBundledCatalogMeta(): CatalogMetaPayload {
  const raags: RaagCatalogEntry[] = SGGS_RAAG_SECTIONS.map((s, idx) => ({
    id: `sggs-raag-${idx + 1}`,
    nameEnglish: s.raag,
    nameGurmukhi: s.gurmukhi,
    granth: 'sggs',
    startAng: s.start,
    endAng: s.end,
  }));
  return { raags, authors: BUNDLED_AUTHORS, source: 'bundled' };
}

function classifyAuthorCategory(nameEnglish: string, granth: GranthId): AuthorCatalogEntry['category'] {
  if (granth === 'bgv' || granth === 'bnl') return 'Classic Panthic Poets';
  if (/guru|mahalla|patshahi/i.test(nameEnglish)) return 'Guru Sahiban';
  if (/bhagat|farid|kabir|namdev|ravidas|beni|trilochan|sain|dhanna|pipa|bhikhan|surdas|jaidev|parmanand|sadhna|ramanand/i.test(nameEnglish)) {
    return 'Bhagats';
  }
  return 'Bhatts & Gursikhs';
}

async function queryCatalogMeta(): Promise<CatalogMetaPayload> {
  const db = await getMainDatabase();
  if (!db) return buildBundledCatalogMeta();
  try {
    const secRows = queryAll(
      db,
      `SELECT s.tk_section_id, s.tk_source_id, s.name_english, s.name_gurmukhi,
              MIN(l.ang), MAX(l.ang), COUNT(l.tk_id)
       FROM tk_sections s
       LEFT JOIN tk_lines l ON l.tk_section_id = s.tk_section_id
       GROUP BY s.tk_section_id
       ORDER BY s.tk_source_id, s.seq`,
    );

    const raags: RaagCatalogEntry[] = [];
    for (const r of secRows) {
      const sourceId = Number(r[1]);
      const granth = SOURCE_TO_GRANTH[sourceId] ?? 'sggs';
      const rawEn = String(r[2] ?? '').trim();
      const rawPa = String(r[3] ?? '').trim();
      const startAng = r[4] !== null ? Number(r[4]) : undefined;
      const endAng = r[5] !== null ? Number(r[5]) : undefined;
      const lineCount = Number(r[6] ?? 0);
      if (lineCount === 0 && !rawEn) continue;
      const cleanEn = formatGranthSectionLabel(granth, rawEn, startAng);
      if (!cleanEn || /^vaar\s*0$/i.test(cleanEn)) continue;
      raags.push({
        id: `sec-${r[0]}`,
        nameEnglish: cleanEn,
        nameGurmukhi: rawPa || cleanEn,
        granth,
        startAng: startAng && startAng > 0 ? startAng : undefined,
        endAng: endAng && endAng > 0 ? endAng : undefined,
        lineCount,
      });
    }

    const authRows = queryAll(
      db,
      `SELECT a.tk_author_id, a.name_english, a.name_gurmukhi,
              MIN(l.tk_source_id), MIN(COALESCE(l.ang, 1))
       FROM tk_authors a
       JOIN tk_lines l ON l.tk_author_id = a.tk_author_id
       GROUP BY a.tk_author_id
       ORDER BY a.tk_author_id`,
    );

    const authors: AuthorCatalogEntry[] = authRows
      .filter((r) => String(r[1] ?? '').trim())
      .map((r) => {
        const nameEnglish = String(r[1]).trim();
        const nameGurmukhi = String(r[2] ?? '').trim() || nameEnglish;
        const granth = SOURCE_TO_GRANTH[Number(r[3])] ?? 'sggs';
        const sampleAng = Math.max(1, Number(r[4] ?? 1));
        return {
          id: `auth-${r[0]}`,
          nameEnglish,
          nameGurmukhi,
          granth,
          sampleAng,
          category: classifyAuthorCategory(nameEnglish, granth),
        };
      });

    return {
      raags: raags.length > 0 ? raags : buildBundledCatalogMeta().raags,
      authors: authors.length > 0 ? authors : BUNDLED_AUTHORS,
      source: 'sqlite',
    };
  } catch {
    return buildBundledCatalogMeta();
  }
}

/* ---------------- Random Shabad ("Shabad of the Moment") ---------------- */

async function buildBundledRandomShabad(
  seed: number,
  granthFilter: GranthId | 'all',
): Promise<RandomShabadPayload> {
  const [{ FULL_SEARCH_CORPUS }, { GURBANI_CORPUS }] = await Promise.all([
    import('../data/fullSearchCorpus'),
    import('../data/gurbaniCorpus'),
  ]);
  const candidates = FULL_SEARCH_CORPUS.filter(
    (s) =>
      !s.baaniId &&
      !s.pothiId &&
      s.tuks.length > 0 &&
      (granthFilter === 'all' || s.granth === granthFilter),
  );
  const pool = candidates.length > 0 ? candidates : GURBANI_CORPUS;
  const idx = Math.abs(Math.floor(seed)) % pool.length;
  const chosen = pool[idx];
  return {
    id: chosen.id,
    granth: chosen.granth,
    ang: chosen.ang,
    raag: formatGranthSectionLabel(chosen.granth, chosen.raag, chosen.ang),
    author: chosen.author,
    titleGurmukhi: chosen.titleGurmukhi,
    titleEnglish: chosen.titleEnglish,
    tuks: chosen.tuks,
    source: 'bundled',
  };
}

async function queryRandomShabad(
  seed: number,
  granthFilter: GranthId | 'all' = 'all',
): Promise<RandomShabadPayload | null> {
  const db = await getMainDatabase();
  if (!db) return buildBundledRandomShabad(seed, granthFilter);
  try {
    const sourceIds =
      granthFilter === 'all' ? [7, 6, 8, 9, 5, 2, 3, 4, 10] : GRANTH_SOURCE_IDS[granthFilter];
    const shabads = queryAll(
      db,
      `SELECT DISTINCT tk_source_id, shabad_num FROM tk_lines
       WHERE tk_source_id IN (${sourceIds.map(() => '?').join(',')})
       ORDER BY tk_source_id, shabad_num`,
      sourceIds,
    );
    if (!shabads.length) return buildBundledRandomShabad(seed, granthFilter);
    const chosen = shabads[Math.abs(Math.floor(seed)) % shabads.length];
    const srcId = Number(chosen[0]);
    const shabadNum = Number(chosen[1]);
    const rows = queryAll(
      db,
      `${LINE_SELECT} WHERE l.tk_source_id = ? AND l.shabad_num = ? ORDER BY l.tk_id LIMIT 10`,
      [srcId, shabadNum],
    );
    const tuks = rowsToTuks(rows);
    if (!tuks.length) return buildBundledRandomShabad(seed, granthFilter);
    const granth = SOURCE_TO_GRANTH[srcId] ?? 'sggs';
    const meta = GRANTH_CATALOG[granth];
    const ang = Math.max(1, Number(rows[0][2] ?? 1));
    const raag = formatGranthSectionLabel(
      granth,
      String(rows[0][5] ?? '') || meta.shortName,
      ang,
    );
    const author = String(rows.find((r) => r[6])?.[6] ?? '') || meta.fullName;
    return {
      id: `tk-shabad-${srcId}-${shabadNum}`,
      granth,
      ang,
      raag,
      author,
      titleGurmukhi: tuks[0].gurmukhi,
      titleEnglish: `${meta.shortName} · ${meta.unitLabel} ${ang}`,
      tuks,
      source: 'sqlite',
    };
  } catch {
    return buildBundledRandomShabad(seed, granthFilter);
  }
}

self.onmessage = async (event: MessageEvent<PothiWorkerRequest>) => {
  const msg = event.data;
  if (msg.type === 'status') {
    self.postMessage({
      type: 'status',
      requestId: msg.requestId,
      sqliteLoaded: mainDbReady,
      teekaLoaded: teekaDbReady,
    } satisfies PothiWorkerResponse);
    return;
  }
  if (msg.type === 'getAng') {
    self.postMessage({
      type: 'getAng',
      requestId: msg.requestId,
      payload: await queryAng(msg.granth, msg.ang),
    } satisfies PothiWorkerResponse);
    return;
  }
  if (msg.type === 'getBani') {
    self.postMessage({
      type: 'getBani',
      requestId: msg.requestId,
      payload: await queryBani(msg.tkBaniId),
    } satisfies PothiWorkerResponse);
    return;
  }
  if (msg.type === 'getTeeka') {
    const { teekaByTukId, teekaAvailable } = await queryTeeka(msg.tukIds);
    self.postMessage({
      type: 'getTeeka',
      requestId: msg.requestId,
      teekaByTukId,
      teekaAvailable,
    } satisfies PothiWorkerResponse);
    return;
  }
  if (msg.type === 'getMukhvaak') {
    self.postMessage({
      type: 'getMukhvaak',
      requestId: msg.requestId,
      payload: await queryMukhvaak(msg.granth, msg.session, msg.dateKey, msg.drawOffset),
    } satisfies PothiWorkerResponse);
    return;
  }
  if (msg.type === 'getCatalogMeta') {
    self.postMessage({
      type: 'getCatalogMeta',
      requestId: msg.requestId,
      payload: await queryCatalogMeta(),
    } satisfies PothiWorkerResponse);
    return;
  }
  if (msg.type === 'getRandomShabad') {
    self.postMessage({
      type: 'getRandomShabad',
      requestId: msg.requestId,
      payload: await queryRandomShabad(msg.seed, msg.granthFilter ?? 'all'),
    } satisfies PothiWorkerResponse);
    return;
  }
  if (msg.type === 'search') {
    const startedAt = performance.now();
    const { results, indexedTuks } = await querySearch(msg.query, msg.granthFilter);
    self.postMessage({
      type: 'search',
      requestId: msg.requestId,
      results,
      directAng: parseDirectAngQuery(msg.query),
      elapsedMs: Math.max(0.1, Number((performance.now() - startedAt).toFixed(2))),
      indexedShabads: indexedTuks,
      indexedTuks,
      corpusSource: mainDbReady ? 'sqlite' : 'bundled',
    } satisfies PothiWorkerResponse);
  }
};
