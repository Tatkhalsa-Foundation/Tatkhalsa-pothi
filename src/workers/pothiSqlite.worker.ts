import initSqlJs, { type Database, type SqlJsStatic } from 'sql.js';
import { FULL_CORPUS_STATS, FULL_SEARCH_CORPUS } from '../data/fullSearchCorpus';
import { GRANTH_CATALOG, getRaagForSggsAng } from '../data/gurbaniCorpus';
import {
  buildSearchIndex,
  parseDirectAngQuery,
  searchCorpus,
  type DirectAngTarget,
} from '../utils/gurbaniSearch';
import type { GranthId, SearchResult, Tuk } from '../types/pothi';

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

export type PothiWorkerRequest =
  | {
      type: 'search';
      requestId: number;
      query: string;
      granthFilter: GranthId | 'all';
    }
  | {
      type: 'getAng';
      requestId: number;
      granth: GranthId;
      ang: number;
    }
  | {
      type: 'getTeeka';
      requestId: number;
      tukIds: string[];
      gurmukhiLines: string[];
    }
  | {
      type: 'status';
      requestId: number;
    };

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
  | {
      type: 'getAng';
      requestId: number;
      payload: AngPayload;
    }
  | {
      type: 'getTeeka';
      requestId: number;
      teekaByTukId: Record<string, string>;
      teekaAvailable: boolean;
    }
  | {
      type: 'status';
      requestId: number;
      sqliteLoaded: boolean;
      teekaLoaded: boolean;
    };

const GRANTH_SHABADS = FULL_SEARCH_CORPUS.filter((s) => !s.baaniId && !s.pothiId);
const PRECOMPUTED_INDEX = buildSearchIndex(FULL_SEARCH_CORPUS);

const GRANTH_DB_CODES: Record<GranthId, string[]> = {
  sggs: ['sggs', 'SGGS', 'SGGSJ', 'G', '1'],
  dasam: ['dasam', 'DASAM', 'SGDGSJ', 'D', '2'],
  sarbloh: ['sarbloh', 'SARBLOH', 'sarabloh', 'SGSGSJ', 'S', '3'],
  bgv: ['bgv', 'BGV', 'B', '4'],
  bnl: ['bnl', 'BNL', 'N', '5'],
};

let sqlJsPromise: Promise<SqlJsStatic> | null = null;
let mainDbPromise: Promise<Database | null> | null = null;
let teekaDbPromise: Promise<Database | null> | null = null;
let mainDbReady = false;
let teekaDbReady = false;

interface VerseTableSchema {
  table: string;
  idCol: string;
  granthCol: string | null;
  angCol: string;
  gurmukhiCol: string;
  raagCol: string | null;
  authorCol: string | null;
  orderCol: string | null;
}

let cachedVerseSchema: VerseTableSchema | null = null;

async function getSqlJs(): Promise<SqlJsStatic> {
  if (!sqlJsPromise) {
    sqlJsPromise = initSqlJs({
      locateFile: () => '/data/sql-wasm.wasm',
    });
  }
  return sqlJsPromise;
}

async function openSqliteIfValid(url: string): Promise<Database | null> {
  try {
    const res = await fetch(url, { cache: 'default' });
    if (!res.ok) return null;
    const contentType = res.headers.get('content-type') || '';
    if (contentType.includes('text/html')) return null;
    const buf = new Uint8Array(await res.arrayBuffer());
    // Verify SQLite magic header "SQLite format 3\0"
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

function discoverVerseSchema(db: Database): VerseTableSchema | null {
  if (cachedVerseSchema) return cachedVerseSchema;
  try {
    const tablesRes = db.exec(
      "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'",
    );
    const tables = (tablesRes[0]?.values ?? []).map((r) => String(r[0]));
    const preferredOrder = ['verses', 'lines', 'tuks', 'gurbani', 'panktis'];
    const sortedTables = [
      ...preferredOrder.filter((t) => tables.includes(t)),
      ...tables.filter((t) => !preferredOrder.includes(t)),
    ];

    for (const table of sortedTables) {
      const colsRes = db.exec(`PRAGMA table_info("${table.replace(/"/g, '""')}")`);
      const cols = (colsRes[0]?.values ?? []).map((r) => String(r[1]));
      const lowerMap = new Map(cols.map((c) => [c.toLowerCase(), c]));
      const pick = (...candidates: string[]) => {
        for (const c of candidates) {
          const hit = lowerMap.get(c);
          if (hit) return hit;
        }
        return null;
      };

      const gurmukhiCol = pick('gurmukhi', 'gurmukhi_unicode', 'unicode', 'text', 'tuk', 'line');
      const angCol = pick('ang', 'page_no', 'page', 'ang_no', 'vaar_no');
      if (gurmukhiCol && angCol) {
        cachedVerseSchema = {
          table,
          idCol: pick('id', 'verse_id', 'line_id', 'tuk_id') ?? 'rowid',
          granthCol: pick('granth', 'granth_id', 'source_id', 'source', 'scripture'),
          angCol,
          gurmukhiCol,
          raagCol: pick('raag', 'raag_name', 'section'),
          authorCol: pick('author', 'writer', 'writer_name'),
          orderCol: pick('line_no', 'seq', 'order_id', 'id') ?? 'rowid',
        };
        return cachedVerseSchema;
      }
    }
  } catch {
    // ignore introspection errors
  }
  return null;
}

async function getMainDatabase(): Promise<Database | null> {
  if (!mainDbPromise) {
    mainDbPromise = openSqliteIfValid('/data/tatkhalsa_pothi_lite.sqlite').then((db) => {
      mainDbReady = Boolean(db);
      if (db) discoverVerseSchema(db);
      return db;
    });
  }
  return mainDbPromise;
}

/**
 * Lazy-loaded ONLY when the user toggles Public-Domain Teeka / Arth ON in /reader.
 */
async function getTeekaDatabase(): Promise<Database | null> {
  if (!teekaDbPromise) {
    teekaDbPromise = openSqliteIfValid('/data/tatkhalsa_pothi_teeka_pd.sqlite').then((db) => {
      teekaDbReady = Boolean(db);
      return db;
    });
  }
  return teekaDbPromise;
}

function queryBundledAng(granth: GranthId, requestedAng: number): AngPayload {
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

async function queryAng(granth: GranthId, requestedAng: number): Promise<AngPayload> {
  const meta = GRANTH_CATALOG[granth];
  const ang = Math.max(1, Math.min(meta.maxAng, Math.floor(requestedAng)));
  const db = await getMainDatabase();

  if (db) {
    const schema = discoverVerseSchema(db);
    if (schema) {
      try {
        const codes = GRANTH_DB_CODES[granth];
        const placeholders = codes.map(() => '?').join(', ');
        const whereClause = schema.granthCol
          ? `WHERE "${schema.angCol}" = ? AND CAST("${schema.granthCol}" AS TEXT) IN (${placeholders})`
          : `WHERE "${schema.angCol}" = ?`;
        const params: Array<string | number> = schema.granthCol ? [ang, ...codes] : [ang];

        const selectCols = [
          `"${schema.idCol}"`,
          `"${schema.gurmukhiCol}"`,
          schema.raagCol ? `"${schema.raagCol}"` : "''",
          schema.authorCol ? `"${schema.authorCol}"` : "''",
        ].join(', ');

        const stmt = db.prepare(
          `SELECT ${selectCols} FROM "${schema.table}" ${whereClause} ORDER BY "${schema.orderCol}" ASC LIMIT 200`,
        );
        stmt.bind(params);
        const tuks: Tuk[] = [];
        let firstRaag = '';
        let firstAuthor = '';
        while (stmt.step()) {
          const row = stmt.get();
          const gurmukhi = String(row[1] ?? '').trim();
          if (!gurmukhi) continue;
          tuks.push({
            id: `sql-${granth}-${ang}-${String(row[0] ?? tuks.length + 1)}`,
            gurmukhi,
          });
          if (!firstRaag && row[2]) firstRaag = String(row[2]);
          if (!firstAuthor && row[3]) firstAuthor = String(row[3]);
        }
        stmt.free();

        if (tuks.length > 0) {
          const sggsSection = granth === 'sggs' ? getRaagForSggsAng(ang) : null;
          return {
            granth,
            ang,
            maxAng: meta.maxAng,
            unitLabel: meta.unitLabel,
            headingGurmukhi: sggsSection ? sggsSection.gurmukhi : meta.gurmukhiName,
            headingEnglish: `${meta.shortName} — ${meta.unitLabel} ${ang}`,
            raag: firstRaag || sggsSection?.raag || meta.shortName,
            author: firstAuthor || meta.fullName,
            tuks,
            source: 'sqlite',
          };
        }
      } catch {
        // Fall through cleanly to bundled corpus
      }
    }
  }

  return queryBundledAng(granth, ang);
}

async function queryLazyTeeka(
  tukIds: string[],
  gurmukhiLines: string[],
): Promise<{ teekaByTukId: Record<string, string>; teekaAvailable: boolean }> {
  const db = await getTeekaDatabase();
  if (!db) {
    return { teekaByTukId: {}, teekaAvailable: false };
  }

  const teekaByTukId: Record<string, string> = {};
  try {
    const tablesRes = db.exec(
      "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'",
    );
    const tables = (tablesRes[0]?.values ?? []).map((r) => String(r[0]));
    for (const table of tables) {
      const colsRes = db.exec(`PRAGMA table_info("${table.replace(/"/g, '""')}")`);
      const cols = (colsRes[0]?.values ?? []).map((r) => String(r[1]));
      const lowerMap = new Map(cols.map((c) => [c.toLowerCase(), c]));
      const teekaCol =
        lowerMap.get('teeka') ||
        lowerMap.get('arth') ||
        lowerMap.get('faridkot_teeka') ||
        lowerMap.get('meaning');
      const keyIdCol = lowerMap.get('tuk_id') || lowerMap.get('verse_id') || lowerMap.get('id');
      const keyGurmukhiCol = lowerMap.get('gurmukhi') || lowerMap.get('unicode');

      if (!teekaCol || (!keyIdCol && !keyGurmukhiCol)) continue;

      for (let i = 0; i < tukIds.length; i += 1) {
        const tukId = tukIds[i];
        const line = gurmukhiLines[i];
        if (teekaByTukId[tukId]) continue;

        if (keyIdCol) {
          const stmt = db.prepare(
            `SELECT "${teekaCol}" FROM "${table}" WHERE CAST("${keyIdCol}" AS TEXT) = ? LIMIT 1`,
          );
          stmt.bind([tukId]);
          if (stmt.step()) {
            const val = String(stmt.get()[0] ?? '').trim();
            if (val) teekaByTukId[tukId] = val;
          }
          stmt.free();
        }
        if (!teekaByTukId[tukId] && keyGurmukhiCol && line) {
          const stmt = db.prepare(
            `SELECT "${teekaCol}" FROM "${table}" WHERE "${keyGurmukhiCol}" = ? LIMIT 1`,
          );
          stmt.bind([line]);
          if (stmt.step()) {
            const val = String(stmt.get()[0] ?? '').trim();
            if (val) teekaByTukId[tukId] = val;
          }
          stmt.free();
        }
      }
      if (Object.keys(teekaByTukId).length > 0) break;
    }
  } catch {
    // Non-fatal
  }

  return { teekaByTukId, teekaAvailable: true };
}

self.onmessage = async (event: MessageEvent<PothiWorkerRequest>) => {
  const msg = event.data;

  if (msg.type === 'status') {
    const response: PothiWorkerResponse = {
      type: 'status',
      requestId: msg.requestId,
      sqliteLoaded: mainDbReady,
      teekaLoaded: teekaDbReady,
    };
    self.postMessage(response);
    return;
  }

  if (msg.type === 'getAng') {
    const payload = await queryAng(msg.granth, msg.ang);
    const response: PothiWorkerResponse = {
      type: 'getAng',
      requestId: msg.requestId,
      payload,
    };
    self.postMessage(response);
    return;
  }

  if (msg.type === 'getTeeka') {
    const { teekaByTukId, teekaAvailable } = await queryLazyTeeka(
      msg.tukIds,
      msg.gurmukhiLines,
    );
    const response: PothiWorkerResponse = {
      type: 'getTeeka',
      requestId: msg.requestId,
      teekaByTukId,
      teekaAvailable,
    };
    self.postMessage(response);
    return;
  }

  if (msg.type === 'search') {
    const startedAt = performance.now();
    // Ensure main SQLite DB check is attempted lazily without blocking bundled search
    void getMainDatabase();
    const results = searchCorpus(
      msg.query,
      msg.granthFilter,
      FULL_SEARCH_CORPUS,
      PRECOMPUTED_INDEX,
    );
    const directAng = parseDirectAngQuery(msg.query);
    const elapsedMs = Math.max(0.1, Number((performance.now() - startedAt).toFixed(2)));
    const response: PothiWorkerResponse = {
      type: 'search',
      requestId: msg.requestId,
      results,
      directAng,
      elapsedMs,
      indexedShabads: FULL_CORPUS_STATS.totalShabads,
      indexedTuks: FULL_CORPUS_STATS.totalTuks,
      corpusSource: mainDbReady ? 'sqlite' : 'bundled',
    };
    self.postMessage(response);
  }
};
