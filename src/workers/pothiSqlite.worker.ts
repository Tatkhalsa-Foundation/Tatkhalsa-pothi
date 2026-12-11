import initSqlJs, { type Database, type SqlJsStatic } from 'sql.js';
import { GRANTH_CATALOG, getRaagForSggsAng } from '../data/gurbaniCorpus';
import { hashDateSeed } from '../utils/dailyMukhvaak';
import { parseDirectAngQuery, transliterateGurmukhi, type DirectAngTarget } from '../utils/gurbaniSearch';
import type { GranthId, MukhvaakGranthTab, MukhvaakSession, SearchMatchType, SearchResult, Tuk } from '../types/pothi';

/**
 * Explicit schema of the clean-room Pothi databases (no generic introspection):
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
 *
 * Tuk.id is always String(tk_id) so the Teeka join works.
 * Source ids: 7=SGGSJ (Ang 1-1430), 6=SGDGSJ (Ang 1-1428),
 * 8=SGSGSJ (only 78 lines, no Angs in DB), 9=Bhai Gurdas Vaaran,
 * 5=Kabit Savaiye, 2/3/4/10=Bhai Nand Lal Ji works, 1=Ardaas.
 */
export const GRANTH_SOURCE_IDS: Record<GranthId, number[]> = {
  sggs: [7],
  dasam: [6],
  sarbloh: [8],
  bgv: [9, 5],
  bnl: [2, 3, 4, 10],
};

const SOURCE_TO_GRANTH: Record<number, GranthId> = {
  7: 'sggs', 6: 'dasam', 8: 'sarbloh', 9: 'bgv', 5: 'bgv',
  2: 'bnl', 3: 'bnl', 4: 'bnl', 10: 'bnl', 1: 'dasam',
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

export type PothiWorkerRequest =
  | { type: 'search'; requestId: number; query: string; granthFilter: GranthId | 'all' }
  | { type: 'getAng'; requestId: number; granth: GranthId; ang: number }
  | { type: 'getBani'; requestId: number; tkBaniId: number }
  | { type: 'getTeeka'; requestId: number; tukIds: string[] }
  | { type: 'getMukhvaak'; requestId: number; granth: MukhvaakGranthTab; session: MukhvaakSession; dateKey: string; drawOffset: number }
  | { type: 'status'; requestId: number };

export type PothiWorkerResponse =
  | { type: 'search'; requestId: number; results: SearchResult[]; directAng: DirectAngTarget | null; elapsedMs: number; indexedShabads: number; indexedTuks: number; corpusSource: 'sqlite' | 'bundled' }
  | { type: 'getAng'; requestId: number; payload: AngPayload }
  | { type: 'getBani'; requestId: number; payload: BaniPayload | null }
  | { type: 'getTeeka'; requestId: number; teekaByTukId: Record<string, string>; teekaAvailable: boolean }
  | { type: 'getMukhvaak'; requestId: number; payload: MukhvaakPayload | null }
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
    if (buf.byteLength < 100 || buf[0] !== 0x53 || buf[1] !== 0x51 || buf[2] !== 0x4c || buf[3] !== 0x69) return null;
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
function sectionUnits(db: Database, granth: GranthId): Array<{ sectionId: number; name: string }> {
  const ids = GRANTH_SOURCE_IDS[granth];
  const rows = queryAll(
    db,
    `SELECT tk_section_id, name_english FROM tk_sections
     WHERE tk_source_id IN (${ids.map(() => '?').join(',')})
     ORDER BY tk_source_id, seq`,
    ids,
  );
  return rows.map((r) => ({ sectionId: Number(r[0]), name: String(r[1] ?? '') }));
}

async function queryAng(granth: GranthId, requestedAng: number): Promise<AngPayload> {
  const meta = GRANTH_CATALOG[granth];
  const ang = Math.max(1, Math.min(meta.maxAng, Math.floor(requestedAng) || 1));
  const empty: AngPayload = {
    granth, ang, maxAng: meta.maxAng, unitLabel: meta.unitLabel,
    headingGurmukhi: meta.gurmukhiName,
    headingEnglish: `${meta.shortName} — ${meta.unitLabel} ${ang}`,
    raag: meta.shortName, author: meta.fullName, tuks: [], source: 'bundled',
  };
  const db = await getMainDatabase();
  if (!db) return empty;
  try {
    let rows: Row[];
    let sectionName = '';
    if (granth === 'sggs' || granth === 'dasam') {
      // Strictly this granth's source + this Ang — never mixed with other granths/banis.
      rows = queryAll(db, `${LINE_SELECT} WHERE l.tk_source_id = ? AND l.ang = ? ORDER BY l.line_num, l.tk_id`,
        [GRANTH_SOURCE_IDS[granth][0], ang]);
    } else {
      const units = sectionUnits(db, granth);
      const unit = units[ang - 1];
      if (!unit) return empty;
      sectionName = unit.name;
      rows = queryAll(db, `${LINE_SELECT} WHERE l.tk_section_id = ? ORDER BY l.tk_id`, [unit.sectionId]);
    }
    const tuks = rowsToTuks(rows);
    if (!tuks.length) return empty;
    const sggsSection = granth === 'sggs' ? getRaagForSggsAng(ang) : null;
    return {
      granth, ang, maxAng: meta.maxAng, unitLabel: meta.unitLabel,
      headingGurmukhi: sggsSection ? sggsSection.gurmukhi : meta.gurmukhiName,
      headingEnglish: `${meta.shortName} — ${meta.unitLabel} ${ang}${sectionName ? ` · ${sectionName}` : ''}`,
      raag: sectionName || String(rows[0][5] ?? '') || sggsSection?.raag || meta.shortName,
      author: String(rows.find((r) => r[6])?.[6] ?? '') || meta.fullName,
      tuks, source: 'sqlite',
    };
  } catch {
    return empty;
  }
}

async function queryBani(tkBaniId: number): Promise<BaniPayload | null> {
  const db = await getMainDatabase();
  if (!db) return null;
  try {
    const head = queryAll(db, 'SELECT name_english, name_gurmukhi FROM tk_banis WHERE tk_bani_id = ?', [tkBaniId]);
    if (!head.length) return null;
    const rows = queryAll(db, `
      SELECT l.tk_id, l.gurmukhi FROM tk_bani_lines bl
      JOIN tk_lines l ON l.tk_id = bl.tk_line_id
      WHERE bl.tk_bani_id = ? ORDER BY bl.seq`, [tkBaniId]);
    return {
      tkBaniId,
      nameEnglish: String(head[0][0] ?? ''),
      nameGurmukhi: String(head[0][1] ?? ''),
      tuks: rowsToTuks(rows),
      source: 'sqlite',
    };
  } catch {
    return null;
  }
}

async function queryTeeka(tukIds: string[]): Promise<{ teekaByTukId: Record<string, string>; teekaAvailable: boolean }> {
  const numericIds = tukIds.map((id) => Number(id)).filter((n) => Number.isInteger(n) && n > 0);
  if (!numericIds.length) return { teekaByTukId: {}, teekaAvailable: false };
  const db = await getTeekaDatabase();
  if (!db) return { teekaByTukId: {}, teekaAvailable: false };
  const teekaByTukId: Record<string, string> = {};
  try {
    // Chunk to stay well under SQLite variable limits.
    for (let i = 0; i < numericIds.length; i += 400) {
      const chunk = numericIds.slice(i, i + 400);
      const rows = queryAll(db,
        `SELECT tk_id, teeka_public_domain FROM tk_teeka_pd WHERE tk_id IN (${chunk.map(() => '?').join(',')})`,
        chunk);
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

interface PhoneticEntry { tkId: number; roman: string }
let phoneticIndexPromise: Promise<PhoneticEntry[]> | null = null;

function getPhoneticIndex(db: Database): Promise<PhoneticEntry[]> {
  if (!phoneticIndexPromise) {
    phoneticIndexPromise = Promise.resolve().then(() => {
      const rows = queryAll(db, 'SELECT tk_id, gurmukhi FROM tk_lines');
      return rows.map((r) => ({
        tkId: Number(r[0]),
        roman: transliterateGurmukhi(String(r[1] ?? '')).toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim(),
      }));
    });
  }
  return phoneticIndexPromise;
}

function escapeLike(s: string): string {
  return s.replace(/[%_\\]/g, (c) => `\\${c}`);
}

async function querySearch(query: string, granthFilter: GranthId | 'all'): Promise<{ results: SearchResult[]; indexedTuks: number }> {
  const db = await getMainDatabase();
  if (!db) return { results: [], indexedTuks: 0 };
  const totalRows = queryAll(db, 'SELECT COUNT(*) FROM tk_lines');
  const indexedTuks = Number(totalRows[0]?.[0] ?? 0);
  const q = query.trim();
  if (!q) return { results: [], indexedTuks };

  const sourceIds = granthFilter === 'all'
    ? [7, 6, 8, 9, 5, 2, 3, 4, 10, 1]
    : GRANTH_SOURCE_IDS[granthFilter];
  const sourceClause = `l.tk_source_id IN (${sourceIds.map(() => '?').join(',')})`;
  const LIMIT = 60;

  let rows: Row[] = [];
  let matchType: SearchMatchType = 'exact-gurmukhi';

  if (GURMUKHI_RE.test(q)) {
    const compact = q.replace(/\s+/g, '');
    if (!/\s/.test(q) && compact.length >= 2 && !GURMUKHI_MATRA_RE.test(compact)) {
      // Gurmukhi first-letters: word initials in sequence.
      matchType = 'first-letter-gurmukhi';
      const pattern = Array.from(compact).map((ch) => escapeLike(ch)).join('% ') + '%';
      rows = queryAll(db, `${LINE_SELECT} WHERE ${sourceClause} AND l.gurmukhi LIKE ? ESCAPE '\\' ORDER BY l.tk_source_id, l.ang, l.tk_id LIMIT ${LIMIT}`,
        [...sourceIds, pattern]);
    } else {
      matchType = 'exact-gurmukhi';
      rows = queryAll(db, `${LINE_SELECT} WHERE ${sourceClause} AND l.gurmukhi LIKE ? ESCAPE '\\' ORDER BY l.tk_source_id, l.ang, l.tk_id LIMIT ${LIMIT}`,
        [...sourceIds, `%${escapeLike(q)}%`]);
    }
  } else {
    const roman = q.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
    const compact = roman.replace(/ /g, '');
    if (compact.length >= 2 && !roman.includes(' ')) {
      // Roman first-letters via first_letters_en, plus phonetic word match.
      const flRows = queryAll(db, `${LINE_SELECT} WHERE ${sourceClause} AND l.first_letters_en LIKE ? ESCAPE '\\' ORDER BY l.tk_source_id, l.ang, l.tk_id LIMIT ${LIMIT}`,
        [...sourceIds, `${escapeLike(compact)}%`]);
      rows = flRows;
      matchType = 'first-letter-roman';
      if (rows.length < LIMIT) {
        const phonetic = await phoneticRows(db, roman, sourceIds, LIMIT - rows.length, new Set(rows.map((r) => Number(r[0]))));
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
    if (seen.has(tkId)) continue; // dedupe
    seen.add(tkId);
    const granth = SOURCE_TO_GRANTH[Number(r[3])] ?? 'sggs';
    const meta = GRANTH_CATALOG[granth];
    const ang = r[2] === null ? 0 : Number(r[2]);
    results.push({
      shabadId: `tk-${tkId}`,
      tukId: String(tkId),
      granth,
      ang,
      raag: String(r[5] ?? '') || meta.shortName,
      author: String(r[6] ?? '') || meta.fullName,
      titleGurmukhi: String(r[1] ?? ''),
      titleEnglish: `${meta.shortName}${ang ? ` · ${meta.unitLabel} ${ang}` : ''}`,
      matchedTuk: { id: String(tkId), gurmukhi: String(r[1] ?? '') },
      matchType,
      score: 1,
    });
  }
  return { results, indexedTuks };
}

async function phoneticRows(db: Database, romanQuery: string, sourceIds: number[], limit: number, exclude: Set<number>): Promise<Row[]> {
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
  const rows = queryAll(db, `${LINE_SELECT} WHERE l.tk_id IN (${ids.map(() => '?').join(',')}) AND l.tk_source_id IN (${sourceIds.map(() => '?').join(',')})`,
    [...ids, ...sourceIds]);
  const order = new Map(ids.map((id, i) => [id, i]));
  return rows.sort((a, b) => (order.get(Number(a[0])) ?? 0) - (order.get(Number(b[0])) ?? 0)).slice(0, limit);
}

/* ---------------- Daily Mukhvaak ---------------- */

/**
 * TODO (needs a clean, permitted source): daily SGGSJ/SGDGSJ Mukhvaak from
 * Takhat Sri Hazur Sahib. No public JSON/API endpoint is configured, and we do
 * not scrape third-party sites. When Tatkhalsa Foundation provides/approves an
 * endpoint returning { date, granth, session, ang }, set it here and the fetch
 * below will use it; until then the UI honestly labels the offline
 * date-seeded draw from our own SQLite and links out to Hazur Sahib.
 */
const HAZUR_MUKHVAAK_API_URL = '';

async function fetchHazurReference(granth: MukhvaakGranthTab, session: MukhvaakSession, dateKey: string): Promise<number | null> {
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

async function queryMukhvaak(granth: MukhvaakGranthTab, session: MukhvaakSession, dateKey: string, drawOffset: number): Promise<MukhvaakPayload | null> {
  const db = await getMainDatabase();
  if (!db) return null;
  try {
    const sourceId = GRANTH_SOURCE_IDS[granth][0];
    const hazurAng = await fetchHazurReference(granth, session, dateKey);
    if (hazurAng !== null) {
      const rows = queryAll(db, `${LINE_SELECT} WHERE l.tk_source_id = ? AND l.ang = ? ORDER BY l.line_num, l.tk_id LIMIT 12`, [sourceId, hazurAng]);
      if (rows.length) {
        return {
          granth, session, dateKey, ang: hazurAng,
          sectionName: String(rows[0][5] ?? ''), author: String(rows.find((r) => r[6])?.[6] ?? ''),
          tuks: rowsToTuks(rows),
          sourceLabel: `Takhat Sri Hazur Sahib · ${session === 'morning' ? 'Morning' : 'Evening'} Mukhvaak · ${dateKey}`,
          isHazurSahibReference: true,
        };
      }
    }
    // Deterministic date-seeded offline draw: pick a shabad_num for the day.
    const shabadRows = queryAll(db, 'SELECT DISTINCT shabad_num FROM tk_lines WHERE tk_source_id = ? ORDER BY shabad_num', [sourceId]);
    if (!shabadRows.length) return null;
    const seed = hashDateSeed(dateKey, `mukhvaak:${granth}:${session}`);
    const idx = (seed + Math.max(0, Math.floor(drawOffset))) % shabadRows.length;
    const shabadNum = Number(shabadRows[idx][0]);
    const rows = queryAll(db, `${LINE_SELECT} WHERE l.tk_source_id = ? AND l.shabad_num = ? ORDER BY l.tk_id LIMIT 12`, [sourceId, shabadNum]);
    if (!rows.length) return null;
    const sessionTitle = session === 'morning' ? 'Morning' : 'Evening';
    return {
      granth, session, dateKey,
      ang: rows[0][2] === null ? null : Number(rows[0][2]),
      sectionName: String(rows[0][5] ?? ''),
      author: String(rows.find((r) => r[6])?.[6] ?? ''),
      tuks: rowsToTuks(rows),
      sourceLabel: granth === 'sarbloh'
        ? `Daily Mukhvaak (Pothi database, date-seeded offline) · ${dateKey}`
        : `${sessionTitle} Mukhvaak · ${dateKey} · offline date-seeded draw from Pothi database (Hazur Sahib daily source not yet connected)`,
      isHazurSahibReference: false,
    };
  } catch {
    return null;
  }
}

self.onmessage = async (event: MessageEvent<PothiWorkerRequest>) => {
  const msg = event.data;
  if (msg.type === 'status') {
    self.postMessage({ type: 'status', requestId: msg.requestId, sqliteLoaded: mainDbReady, teekaLoaded: teekaDbReady } satisfies PothiWorkerResponse);
    return;
  }
  if (msg.type === 'getAng') {
    self.postMessage({ type: 'getAng', requestId: msg.requestId, payload: await queryAng(msg.granth, msg.ang) } satisfies PothiWorkerResponse);
    return;
  }
  if (msg.type === 'getBani') {
    self.postMessage({ type: 'getBani', requestId: msg.requestId, payload: await queryBani(msg.tkBaniId) } satisfies PothiWorkerResponse);
    return;
  }
  if (msg.type === 'getTeeka') {
    const { teekaByTukId, teekaAvailable } = await queryTeeka(msg.tukIds);
    self.postMessage({ type: 'getTeeka', requestId: msg.requestId, teekaByTukId, teekaAvailable } satisfies PothiWorkerResponse);
    return;
  }
  if (msg.type === 'getMukhvaak') {
    self.postMessage({ type: 'getMukhvaak', requestId: msg.requestId, payload: await queryMukhvaak(msg.granth, msg.session, msg.dateKey, msg.drawOffset) } satisfies PothiWorkerResponse);
    return;
  }
  if (msg.type === 'search') {
    const startedAt = performance.now();
    const { results, indexedTuks } = await querySearch(msg.query, msg.granthFilter);
    self.postMessage({
      type: 'search', requestId: msg.requestId, results,
      directAng: parseDirectAngQuery(msg.query),
      elapsedMs: Math.max(0.1, Number((performance.now() - startedAt).toFixed(2))),
      indexedShabads: indexedTuks, indexedTuks,
      corpusSource: mainDbReady ? 'sqlite' : 'bundled',
    } satisfies PothiWorkerResponse);
  }
};
