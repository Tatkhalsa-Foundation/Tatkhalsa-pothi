import { FULL_SEARCH_CORPUS } from '../data/fullSearchCorpus';
import { GRANTH_CATALOG, getRaagForSggsAng } from '../data/gurbaniCorpus';
import type { GranthId } from '../types/pothi';
import type {
  AngPayload,
  PothiWorkerRequest,
  PothiWorkerResponse,
} from '../workers/pothiSqlite.worker';

export type { AngPayload };

const GRANTH_SHABADS = FULL_SEARCH_CORPUS.filter((s) => !s.baaniId && !s.pothiId);

function fallbackGetAng(granth: GranthId, requestedAng: number): AngPayload {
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

class PothiCorpusClient {
  private worker: Worker | null = null;
  private nextRequestId = 1;
  private pending = new Map<
    number,
    { resolve: (value: PothiWorkerResponse) => void; fallback: () => PothiWorkerResponse }
  >();

  private ensureWorker(): Worker | null {
    if (this.worker) return this.worker;
    if (typeof window === 'undefined' || typeof Worker === 'undefined') return null;

    try {
      const worker = new Worker(
        new URL('../workers/pothiSqlite.worker.ts', import.meta.url),
        { type: 'module' },
      );
      worker.onmessage = (event: MessageEvent<PothiWorkerResponse>) => {
        const res = event.data;
        const entry = this.pending.get(res.requestId);
        if (entry) {
          this.pending.delete(res.requestId);
          entry.resolve(res);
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

  public getAng(granth: GranthId, ang: number): Promise<AngPayload> {
    const worker = this.ensureWorker();
    if (!worker) {
      return Promise.resolve(fallbackGetAng(granth, ang));
    }
    const requestId = this.nextRequestId++;
    return new Promise((resolve) => {
      this.pending.set(requestId, {
        resolve: (res) => {
          if (res.type === 'getAng') resolve(res.payload);
          else resolve(fallbackGetAng(granth, ang));
        },
        fallback: () => ({
          type: 'getAng',
          requestId,
          payload: fallbackGetAng(granth, ang),
        }),
      });
      const req: PothiWorkerRequest = { type: 'getAng', requestId, granth, ang };
      worker.postMessage(req);
    });
  }

  /**
   * Lazily fetches public-domain Teeka / Arth from /data/tatkhalsa_pothi_teeka_pd.sqlite
   * ONLY when the user toggles Teeka/Arth ON inside /reader.
   */
  public getLazyTeeka(
    tukIds: string[],
    gurmukhiLines: string[],
  ): Promise<{ teekaByTukId: Record<string, string>; teekaAvailable: boolean }> {
    const worker = this.ensureWorker();
    if (!worker || tukIds.length === 0) {
      return Promise.resolve({ teekaByTukId: {}, teekaAvailable: false });
    }
    const requestId = this.nextRequestId++;
    return new Promise((resolve) => {
      this.pending.set(requestId, {
        resolve: (res) => {
          if (res.type === 'getTeeka') {
            resolve({
              teekaByTukId: res.teekaByTukId,
              teekaAvailable: res.teekaAvailable,
            });
          } else {
            resolve({ teekaByTukId: {}, teekaAvailable: false });
          }
        },
        fallback: () => ({
          type: 'getTeeka',
          requestId,
          teekaByTukId: {},
          teekaAvailable: false,
        }),
      });
      const req: PothiWorkerRequest = {
        type: 'getTeeka',
        requestId,
        tukIds,
        gurmukhiLines,
      };
      worker.postMessage(req);
    });
  }
}

export const pothiCorpusClient = new PothiCorpusClient();
