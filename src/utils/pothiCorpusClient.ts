import { GRANTH_CATALOG, SGGS_RAAG_SECTIONS, getRaagForSggsAng } from '../data/gurbaniCorpus';
import type { GranthId, MukhvaakGranthTab, MukhvaakSession, SearchResult } from '../types/pothi';
import type { DirectAngTarget } from './gurbaniSearch';
import type {
  AngPayload,
  AuthorCatalogEntry,
  BaniPayload,
  CatalogMetaPayload,
  MukhvaakPayload,
  PothiWorkerRequest,
  PothiWorkerResponse,
  RaagCatalogEntry,
  RandomShabadPayload,
} from '../workers/pothiSqlite.worker';

export type {
  AngPayload,
  AuthorCatalogEntry,
  BaniPayload,
  CatalogMetaPayload,
  MukhvaakPayload,
  RaagCatalogEntry,
  RandomShabadPayload,
};

export interface WorkerSearchOutcome {
  results: SearchResult[];
  directAng: DirectAngTarget | null;
  elapsedMs: number;
  usedWorker: boolean;
  indexedShabads: number;
  indexedTuks: number;
  corpusSource: 'sqlite' | 'bundled';
}

function emptyAng(granth: GranthId, requestedAng: number): AngPayload {
  const meta = GRANTH_CATALOG[granth];
  const ang = Math.max(1, Math.min(meta.maxAng, Math.floor(requestedAng) || 1));
  const sggsSection = granth === 'sggs' ? getRaagForSggsAng(ang) : null;
  return {
    granth, ang, maxAng: meta.maxAng, unitLabel: meta.unitLabel,
    headingGurmukhi: sggsSection ? sggsSection.gurmukhi : meta.gurmukhiName,
    headingEnglish: `${meta.shortName} — ${meta.unitLabel} ${ang}`,
    raag: sggsSection ? sggsSection.raag : meta.shortName,
    author: meta.fullName, tuks: [], source: 'bundled',
  };
}

function fallbackCatalogMeta(): CatalogMetaPayload {
  return {
    raags: SGGS_RAAG_SECTIONS.map((s, idx) => ({
      id: `sggs-raag-${idx + 1}`,
      nameEnglish: s.raag,
      nameGurmukhi: s.gurmukhi,
      granth: 'sggs',
      startAng: s.start,
      endAng: s.end,
    })),
    authors: [],
    source: 'bundled',
  };
}

class PothiCorpusClient {
  private worker: Worker | null = null;
  private nextRequestId = 1;
  private pending = new Map<number, { resolve: (v: PothiWorkerResponse) => void; fallback: () => PothiWorkerResponse }>();

  private ensureWorker(): Worker | null {
    if (this.worker) return this.worker;
    if (typeof window === 'undefined' || typeof Worker === 'undefined') return null;
    try {
      const worker = new Worker(new URL('../workers/pothiSqlite.worker.ts', import.meta.url), { type: 'module' });
      worker.onmessage = (event: MessageEvent<PothiWorkerResponse>) => {
        const entry = this.pending.get(event.data.requestId);
        if (entry) {
          this.pending.delete(event.data.requestId);
          entry.resolve(event.data);
        }
      };
      worker.onerror = () => {
        worker.terminate();
        this.worker = null;
        const queued = Array.from(this.pending.values());
        this.pending.clear();
        queued.forEach((entry) => entry.resolve(entry.fallback()));
      };
      this.worker = worker;
      return worker;
    } catch {
      return null;
    }
  }

  private request(req: { type: PothiWorkerRequest['type'] } & Record<string, unknown>, fallback: (requestId: number) => PothiWorkerResponse): Promise<PothiWorkerResponse> {
    const worker = this.ensureWorker();
    const requestId = this.nextRequestId++;
    if (!worker) return Promise.resolve(fallback(requestId));
    return new Promise((resolve) => {
      this.pending.set(requestId, { resolve, fallback: () => fallback(requestId) });
      worker.postMessage({ ...req, requestId } as PothiWorkerRequest);
    });
  }

  public async getAng(granth: GranthId, ang: number): Promise<AngPayload> {
    const res = await this.request({ type: 'getAng', granth, ang },
      (requestId) => ({ type: 'getAng', requestId, payload: emptyAng(granth, ang) }));
    return res.type === 'getAng' ? res.payload : emptyAng(granth, ang);
  }

  public async getBani(tkBaniId: number): Promise<BaniPayload | null> {
    const res = await this.request({ type: 'getBani', tkBaniId },
      (requestId) => ({ type: 'getBani', requestId, payload: null }));
    return res.type === 'getBani' ? res.payload : null;
  }

  /** Lazily fetches PD Teeka from the teeka SQLite ONLY when Teeka is toggled ON. */
  public async getLazyTeeka(tukIds: string[]): Promise<{ teekaByTukId: Record<string, string>; teekaAvailable: boolean }> {
    if (!tukIds.length) return { teekaByTukId: {}, teekaAvailable: false };
    const res = await this.request({ type: 'getTeeka', tukIds },
      (requestId) => ({ type: 'getTeeka', requestId, teekaByTukId: {}, teekaAvailable: false }));
    return res.type === 'getTeeka'
      ? { teekaByTukId: res.teekaByTukId, teekaAvailable: res.teekaAvailable }
      : { teekaByTukId: {}, teekaAvailable: false };
  }

  public async search(query: string, granthFilter: GranthId | 'all'): Promise<WorkerSearchOutcome> {
    const res = await this.request({ type: 'search', query, granthFilter },
      (requestId) => ({ type: 'search', requestId, results: [], directAng: null, elapsedMs: 0, indexedShabads: 0, indexedTuks: 0, corpusSource: 'bundled' as const }));
    if (res.type !== 'search') {
      return { results: [], directAng: null, elapsedMs: 0, usedWorker: false, indexedShabads: 0, indexedTuks: 0, corpusSource: 'bundled' };
    }
    return {
      results: res.results, directAng: res.directAng, elapsedMs: res.elapsedMs,
      usedWorker: true, indexedShabads: res.indexedShabads, indexedTuks: res.indexedTuks,
      corpusSource: res.corpusSource,
    };
  }

  public async getMukhvaak(granth: MukhvaakGranthTab, session: MukhvaakSession, dateKey: string, drawOffset = 0): Promise<MukhvaakPayload | null> {
    const res = await this.request({ type: 'getMukhvaak', granth, session, dateKey, drawOffset },
      (requestId) => ({ type: 'getMukhvaak', requestId, payload: null }));
    return res.type === 'getMukhvaak' ? res.payload : null;
  }

  public async getCatalogMeta(): Promise<CatalogMetaPayload> {
    const res = await this.request({ type: 'getCatalogMeta' },
      (requestId) => ({ type: 'getCatalogMeta', requestId, payload: fallbackCatalogMeta() }));
    return res.type === 'getCatalogMeta' ? res.payload : fallbackCatalogMeta();
  }

  public async getRandomShabad(seed: number, granthFilter: GranthId | 'all' = 'all'): Promise<RandomShabadPayload | null> {
    const res = await this.request({ type: 'getRandomShabad', seed, granthFilter },
      (requestId) => ({ type: 'getRandomShabad', requestId, payload: null }));
    return res.type === 'getRandomShabad' ? res.payload : null;
  }
}

export const pothiCorpusClient = new PothiCorpusClient();
