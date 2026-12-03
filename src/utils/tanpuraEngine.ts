/**
 * 100% Offline Synthesized Tanpura Drone (Web Audio API) + Media Session Lock Screen Controls.
 * Uses pure mathematical harmonic synthesis (zero third-party copyrighted audio files).
 */

export type TanpuraScale = 'C' | 'C#' | 'D' | 'D#' | 'E' | 'F' | 'G' | 'A';

const SA_FREQ_HZ: Record<TanpuraScale, number> = {
  C: 130.81,
  'C#': 138.59,
  D: 146.83,
  'D#': 155.56,
  E: 164.81,
  F: 174.61,
  G: 196.0,
  A: 220.0,
};

export interface MediaSessionHandlers {
  title: string;
  artist?: string;
  album?: string;
  onPlay?: () => void;
  onPause?: () => void;
  onStop?: () => void;
  onNextTrack?: () => void;
  onPreviousTrack?: () => void;
}

export function updateMediaSessionMetadata(
  handlers: MediaSessionHandlers,
  playbackState: 'playing' | 'paused' | 'none',
): void {
  if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
  try {
    const ms = navigator.mediaSession;
    if (typeof MediaMetadata !== 'undefined') {
      ms.metadata = new MediaMetadata({
        title: handlers.title,
        artist: handlers.artist ?? 'Tatkhalsa Pothi Sahib',
        album: handlers.album ?? '100% Free Seva · pothi.tatkhalsa.in',
        artwork: [
          { src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: '/pwa-512x512.png', sizes: '512x512', type: 'image/png' },
        ],
      });
    }
    ms.playbackState = playbackState;

    const bind = (action: MediaSessionAction, fn?: () => void) => {
      try {
        ms.setActionHandler(action, fn ?? null);
      } catch {
        // Ignore unsupported actions in older browsers
      }
    };

    bind('play', handlers.onPlay);
    bind('pause', handlers.onPause);
    bind('stop', handlers.onStop);
    bind('nexttrack', handlers.onNextTrack);
    bind('previoustrack', handlers.onPreviousTrack);
  } catch {
    // Non-fatal in restricted browser environments
  }
}

export function clearMediaSession(): void {
  if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
  try {
    navigator.mediaSession.playbackState = 'none';
    const actions: MediaSessionAction[] = ['play', 'pause', 'stop', 'nexttrack', 'previoustrack'];
    for (const action of actions) {
      try {
        navigator.mediaSession.setActionHandler(action, null);
      } catch {
        // ignore
      }
    }
  } catch {
    // ignore
  }
}

export class OfflineTanpuraDrone {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private pluckTimer: number | null = null;
  private running = false;
  private scale: TanpuraScale = 'C#';
  private volume = 0.22;
  private stringStep = 0;

  public isRunning(): boolean {
    return this.running;
  }

  public getScale(): TanpuraScale {
    return this.scale;
  }

  public setScale(nextScale: TanpuraScale): void {
    this.scale = nextScale;
  }

  public setVolume(nextVol: number): void {
    this.volume = Math.max(0.02, Math.min(0.6, nextVol));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.08);
    }
  }

  private pluckString(): void {
    if (!this.ctx || !this.masterGain || !this.running) return;
    const now = this.ctx.currentTime;
    const sa = SA_FREQ_HZ[this.scale];
    // Classical 4-string Tanpura cycle: Pa (lower/middle), Sa (upper), Sa (upper), Sa (kharaj)
    const freqs = [sa * 1.4983, sa * 2.0, sa * 2.003, sa];
    const freq = freqs[this.stringStep % freqs.length];
    this.stringStep = (this.stringStep + 1) % freqs.length;

    const osc = this.ctx.createOscillator();
    const overtone = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const env = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, now);

    overtone.type = 'triangle';
    overtone.frequency.setValueAtTime(freq * 2, now);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(920, now);
    filter.frequency.exponentialRampToValueAtTime(340, now + 3.2);
    filter.Q.setValueAtTime(1.4, now);

    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(0.28, now + 0.14);
    env.gain.exponentialRampToValueAtTime(0.001, now + 3.8);

    const overtoneGain = this.ctx.createGain();
    overtoneGain.gain.setValueAtTime(0.18, now);

    osc.connect(filter);
    overtone.connect(overtoneGain);
    overtoneGain.connect(filter);
    filter.connect(env);
    env.connect(this.masterGain);

    osc.start(now);
    overtone.start(now);
    osc.stop(now + 4.0);
    overtone.stop(now + 4.0);
  }

  public async start(scale?: TanpuraScale): Promise<boolean> {
    if (scale) this.scale = scale;
    if (typeof window === 'undefined') return false;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return false;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(this.volume, this.ctx.currentTime);
      this.masterGain.connect(this.ctx.destination);
    }

    if (this.ctx.state === 'suspended') {
      await this.ctx.resume();
    }

    if (this.running) return true;
    this.running = true;
    this.stringStep = 0;
    this.pluckString();
    this.pluckTimer = window.setInterval(() => {
      this.pluckString();
    }, 1050);
    return true;
  }

  public stop(): void {
    this.running = false;
    if (this.pluckTimer !== null) {
      window.clearInterval(this.pluckTimer);
      this.pluckTimer = null;
    }
    if (this.ctx && this.ctx.state === 'running') {
      void this.ctx.suspend();
    }
  }

  public dispose(): void {
    this.stop();
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
      this.masterGain = null;
    }
  }
}
