import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Music2,
  RotateCcw,
  ScrollText,
  Undo2,
  Vibrate,
  Volume2,
} from 'lucide-react';
import type {
  AppRoute,
  ReaderSettings,
  SimranBeadPreset,
  SimranMantra,
  SimranState,
} from '../types/pothi';
import { getLocalDateKey } from '../utils/dailyMukhvaak';
import { transliterateGurmukhi } from '../utils/gurbaniSearch';
import {
  clearMediaSession,
  OfflineTanpuraDrone,
  type TanpuraScale,
  updateMediaSessionMetadata,
} from '../utils/tanpuraEngine';

interface SimranCounterProps {
  settings: ReaderSettings;
  onOpenBaani: (baaniId: string) => void;
  onNavigate: (route: AppRoute) => void;
}

const SIMRAN_STORAGE_KEY = 'tatkhalsa.pothi.simran';
const BEAD_PRESETS: SimranBeadPreset[] = [27, 54, 108];
const TANPURA_SCALES: TanpuraScale[] = ['C', 'C#', 'D', 'D#', 'E', 'F', 'G', 'A'];

const MANTRA_CATALOG: Record<
  SimranMantra,
  {
    label: string;
    gurmukhi: string;
    subtitle: string;
  }
> = {
  gurmantar: {
    label: 'Gurmantar',
    gurmukhi: 'ਵਾਹਿਗੁਰੂ',
    subtitle: 'Simran of the Wondrous Sovereign',
  },
  'mool-mantar': {
    label: 'Mool Mantar',
    gurmukhi:
      'ੴ ਸਤਿ ਨਾਮੁ ਕਰਤਾ ਪੁਰਖੁ ਨਿਰਭਉ ਨਿਰਵੈਰੁ ਅਕਾਲ ਮੂਰਤਿ ਅਜੂਨੀ ਸੈਭੰ ਗੁਰ ਪ੍ਰਸਾਦਿ ॥',
    subtitle: 'Foundational invocation of Sri Guru Granth Sahib Ji',
  },
};

function createDefaultSimranState(): SimranState {
  return {
    mantra: 'gurmantar',
    preset: 108,
    currentBeads: 0,
    todayMalas: 0,
    todayBeads: 0,
    totalBeads: 0,
    hapticsEnabled: true,
    lastDateKey: getLocalDateKey(),
  };
}

function loadSimranState(): SimranState {
  const defaults = createDefaultSimranState();
  const todayKey = getLocalDateKey();
  try {
    const raw = window.localStorage.getItem(SIMRAN_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<SimranState>;
    const sameDay = parsed.lastDateKey === todayKey;
    return {
      mantra: parsed.mantra === 'mool-mantar' ? 'mool-mantar' : 'gurmantar',
      preset:
        parsed.preset === 27 ||
        parsed.preset === 54 ||
        parsed.preset === 108
          ? parsed.preset
          : 108,
      currentBeads:
        typeof parsed.currentBeads === 'number' && parsed.currentBeads >= 0
          ? parsed.currentBeads
          : 0,
      todayMalas:
        sameDay &&
        typeof parsed.todayMalas === 'number' &&
        parsed.todayMalas >= 0
          ? parsed.todayMalas
          : 0,
      todayBeads:
        sameDay &&
        typeof parsed.todayBeads === 'number' &&
        parsed.todayBeads >= 0
          ? parsed.todayBeads
          : 0,
      totalBeads:
        typeof parsed.totalBeads === 'number' && parsed.totalBeads >= 0
          ? parsed.totalBeads
          : 0,
      hapticsEnabled:
        typeof parsed.hapticsEnabled === 'boolean' ? parsed.hapticsEnabled : true,
      lastDateKey: todayKey,
    };
  } catch {
    return defaults;
  }
}

export const SimranCounter: React.FC<SimranCounterProps> = ({
  settings,
  onOpenBaani,
  onNavigate,
}) => {
  const [state, setState] = useState<SimranState>(() => loadSimranState());
  const [malaNotice, setMalaNotice] = useState<string | null>(null);

  // Built-in Offline Tanpura Drone
  const tanpuraRef = useRef<OfflineTanpuraDrone | null>(null);
  const [tanpuraActive, setTanpuraActive] = useState(false);
  const [tanpuraScale, setTanpuraScale] = useState<TanpuraScale>('C#');
  const [tanpuraVolume, setTanpuraVolume] = useState(0.24);
  const [audioNote, setAudioNote] = useState<string | null>(null);

  const gurmukhiFontClass =
    settings.fontFamily === 'Noto Serif Gurmukhi'
      ? 'font-gurmukhi-serif'
      : 'font-gurmukhi-noto';

  // Persist local-only Simran state
  useEffect(() => {
    try {
      window.localStorage.setItem(SIMRAN_STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore localStorage quota errors
    }
  }, [state]);

  // Dispose Tanpura & clear MediaSession on unmount
  useEffect(() => {
    return () => {
      tanpuraRef.current?.dispose();
      tanpuraRef.current = null;
      clearMediaSession();
    };
  }, []);

  const ensureTanpura = () => {
    if (!tanpuraRef.current) {
      tanpuraRef.current = new OfflineTanpuraDrone();
      tanpuraRef.current.setVolume(tanpuraVolume);
    }
    return tanpuraRef.current;
  };

  const stopTanpura = useCallback(() => {
    tanpuraRef.current?.stop();
    setTanpuraActive(false);
  }, []);

  const startTanpura = useCallback(
    async (scale: TanpuraScale = tanpuraScale) => {
      setAudioNote(null);
      const drone = ensureTanpura();
      drone.setVolume(tanpuraVolume);
      const ok = await drone.start(scale);
      if (ok) {
        setTanpuraActive(true);
      } else {
        setAudioNote('Web Audio synthesis is unavailable in this browser.');
      }
    },
    [tanpuraScale, tanpuraVolume],
  );

  const toggleTanpura = useCallback(async () => {
    if (tanpuraActive) {
      stopTanpura();
    } else {
      await startTanpura(tanpuraScale);
    }
  }, [tanpuraActive, stopTanpura, startTanpura, tanpuraScale]);

  // Wire Media Session API for Lock Screen Play/Pause/Stop controls
  useEffect(() => {
    if (!tanpuraActive) {
      clearMediaSession();
      return;
    }
    const mantraTitle = MANTRA_CATALOG[state.mantra].label;
    updateMediaSessionMetadata(
      {
        title: `Simran Tanpura (${tanpuraScale}) · ${mantraTitle}`,
        artist: 'Tatkhalsa Pothi Sahib',
        album: 'Offline Simran & Naam Abhyaas',
        onPlay: () => {
          void startTanpura(tanpuraScale);
        },
        onPause: stopTanpura,
        onStop: stopTanpura,
      },
      'playing',
    );
  }, [tanpuraActive, tanpuraScale, state.mantra, startTanpura, stopTanpura]);

  const triggerHaptic = useCallback(
    (pattern: number | number[]) => {
      if (!state.hapticsEnabled) return;
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        try {
          navigator.vibrate(pattern);
        } catch {
          // ignore on unsupported devices
        }
      }
    },
    [state.hapticsEnabled],
  );

  const handleTapBead = useCallback(() => {
    const todayKey = getLocalDateKey();
    setState((prev) => {
      const sameDay = prev.lastDateKey === todayKey;
      const malasToday = sameDay ? prev.todayMalas : 0;
      const beadsToday = sameDay ? prev.todayBeads : 0;
      const nextCount = prev.currentBeads + 1;

      if (nextCount >= prev.preset) {
        triggerHaptic([45, 60, 75]);
        setMalaNotice(
          `Mala complete (${prev.preset} beads) · ${malasToday + 1} completed today`,
        );
        return {
          ...prev,
          currentBeads: 0,
          todayMalas: malasToday + 1,
          todayBeads: beadsToday + 1,
          totalBeads: prev.totalBeads + 1,
          lastDateKey: todayKey,
        };
      }

      triggerHaptic(18);
      setMalaNotice(null);
      return {
        ...prev,
        currentBeads: nextCount,
        todayMalas: malasToday,
        todayBeads: beadsToday + 1,
        totalBeads: prev.totalBeads + 1,
        lastDateKey: todayKey,
      };
    });
  }, [triggerHaptic]);

  const handleUndoBead = () => {
    setMalaNotice(null);
    setState((prev) => {
      if (prev.currentBeads <= 0) return prev;
      return {
        ...prev,
        currentBeads: prev.currentBeads - 1,
        todayBeads: Math.max(0, prev.todayBeads - 1),
        totalBeads: Math.max(0, prev.totalBeads - 1),
      };
    });
  };

  const handleResetMala = () => {
    setMalaNotice(null);
    setState((prev) => ({
      ...prev,
      currentBeads: 0,
    }));
  };

  const activeMantra = MANTRA_CATALOG[state.mantra];
  const progressRatio = Math.min(1, state.currentBeads / state.preset);
  const ringRadius = 112;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const strokeDashoffset = ringCircumference * (1 - progressRatio);

  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 py-8 md:py-10 space-y-8">
      {/* Header & Mantra Selector */}
      <section className="rounded-2xl border pothi-divider pothi-surface p-6 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="space-y-1.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--accent-gold)]">
              100% Offline · Local Device Only
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[var(--ink-primary)]">
              Simran &amp; Mala Counter
            </h1>
            <p className="text-sm text-[var(--ink-secondary)]">
              Focused Naam Simran counter with haptic bead feedback and synthesized offline Tanpura accompaniment. All counts stay strictly on your device.
            </p>
          </div>

          <div
            role="group"
            aria-label="Select Simran Mantra"
            className="inline-flex items-center rounded-xl border pothi-divider bg-[var(--surface-subtle)] p-1 shrink-0 self-start"
          >
            {(['gurmantar', 'mool-mantar'] as SimranMantra[]).map((id) => {
              const active = state.mantra === id;
              return (
                <button
                  key={id}
                  type="button"
                  data-testid={`mantra-${id}`}
                  aria-pressed={active}
                  onClick={() => setState((prev) => ({ ...prev, mantra: id }))}
                  className={`rounded-lg px-3.5 py-2 text-xs font-semibold cursor-pointer min-h-[38px] whitespace-nowrap ${
                    active
                      ? 'bg-[var(--surface-card)] text-[var(--ink-primary)] shadow-xs'
                      : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
                  }`}
                >
                  {MANTRA_CATALOG[id].label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Active Mantra Display */}
        <div className="rounded-xl border pothi-divider bg-[var(--surface-subtle)]/80 p-5 text-center space-y-2">
          <p
            lang="pa"
            data-testid="simran-mantra-text"
            className={`${gurmukhiFontClass} ${
              state.mantra === 'gurmantar'
                ? 'text-3xl sm:text-4xl'
                : 'text-xl sm:text-2xl leading-[1.8]'
            } font-semibold text-[var(--ink-primary)]`}
          >
            {activeMantra.gurmukhi}
          </p>
          <p className="text-xs sm:text-sm text-[var(--accent-gold)]">
            {transliterateGurmukhi(activeMantra.gurmukhi)}
          </p>
          <p className="text-xs text-[var(--ink-muted)]">{activeMantra.subtitle}</p>
        </div>

        {/* Preset Target Beads + Haptics Toggle */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div
            role="group"
            aria-label="Mala bead preset"
            className="inline-flex items-center gap-1 rounded-xl border pothi-divider bg-[var(--surface-subtle)] p-1"
          >
            {BEAD_PRESETS.map((preset) => {
              const active = state.preset === preset;
              return (
                <button
                  key={preset}
                  type="button"
                  data-testid={`preset-${preset}`}
                  aria-pressed={active}
                  onClick={() =>
                    setState((prev) => ({
                      ...prev,
                      preset,
                      currentBeads: prev.currentBeads >= preset ? 0 : prev.currentBeads,
                    }))
                  }
                  className={`rounded-lg px-3.5 py-1.5 text-xs font-mono-nums font-semibold cursor-pointer min-h-[36px] ${
                    active
                      ? 'bg-[var(--accent-navy)] text-white dark:text-[#0B1220]'
                      : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                  }`}
                >
                  {preset} Beads
                </button>
              );
            })}
          </div>

          <button
            type="button"
            aria-pressed={state.hapticsEnabled}
            onClick={() =>
              setState((prev) => ({
                ...prev,
                hapticsEnabled: !prev.hapticsEnabled,
              }))
            }
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium cursor-pointer min-h-[38px] ${
              state.hapticsEnabled
                ? 'border-[var(--accent-gold)] bg-[var(--accent-gold-soft)] text-[var(--ink-primary)]'
                : 'pothi-divider text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
            }`}
          >
            <Vibrate className="h-3.5 w-3.5 text-[var(--accent-gold)]" aria-hidden="true" />
            Haptics: {state.hapticsEnabled ? 'On' : 'Off'}
          </button>
        </div>

        {/* Large Center Tap Target with Circular Progress Ring */}
        <div className="flex flex-col items-center justify-center py-4 space-y-5">
          <button
            type="button"
            data-testid="simran-tap-target"
            onClick={handleTapBead}
            aria-label={`Count bead. Currently ${state.currentBeads} of ${state.preset} beads.`}
            className="relative inline-flex h-64 w-64 sm:h-72 sm:w-72 items-center justify-center rounded-full bg-[var(--surface-canvas)] border-2 border-[var(--border-strong)] hover:border-[var(--accent-gold)] active:scale-[0.98] transform cursor-pointer select-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--accent-gold)]"
          >
            <svg
              className="pointer-events-none absolute inset-0 h-full w-full -rotate-90"
              viewBox="0 0 256 256"
              aria-hidden="true"
            >
              <circle
                cx="128"
                cy="128"
                r={ringRadius}
                fill="none"
                stroke="currentColor"
                strokeWidth="8"
                className="text-[var(--surface-subtle)]"
              />
              <circle
                cx="128"
                cy="128"
                r={ringRadius}
                fill="none"
                stroke="var(--accent-gold)"
                strokeWidth="8"
                strokeLinecap="round"
                strokeDasharray={ringCircumference}
                strokeDashoffset={strokeDashoffset}
              />
            </svg>

            <div className="relative z-10 flex flex-col items-center text-center px-6">
              <span
                data-testid="simran-current-beads"
                className="font-mono-nums text-5xl sm:text-6xl font-semibold text-[var(--ink-primary)]"
              >
                {state.currentBeads}
              </span>
              <span className="mt-1 text-xs font-mono-nums font-medium text-[var(--ink-muted)]">
                of {state.preset} beads
              </span>
              <span className="mt-3 text-xs font-semibold uppercase tracking-wider text-[var(--accent-gold)]">
                Tap to Count
              </span>
            </div>
          </button>

          {malaNotice && (
            <p
              role="status"
              aria-live="polite"
              data-testid="simran-mala-notice"
              className="rounded-lg border border-[var(--accent-gold)] bg-[var(--accent-gold-soft)] px-4 py-2 text-xs font-medium text-[var(--ink-primary)]"
            >
              {malaNotice}
            </p>
          )}

          {/* Session Stats & Undo/Reset Controls */}
          <div className="grid grid-cols-3 gap-3 w-full max-w-md pt-2">
            <div className="rounded-xl border pothi-divider bg-[var(--surface-subtle)] p-3 text-center">
              <p className="text-[11px] text-[var(--ink-muted)]">Malas Today</p>
              <p
                data-testid="simran-malas-today"
                className="mt-1 font-mono-nums text-xl font-semibold text-[var(--ink-primary)]"
              >
                {state.todayMalas}
              </p>
            </div>
            <div className="rounded-xl border pothi-divider bg-[var(--surface-subtle)] p-3 text-center">
              <p className="text-[11px] text-[var(--ink-muted)]">Current Mala</p>
              <p className="mt-1 font-mono-nums text-xl font-semibold text-[var(--ink-primary)]">
                {Math.round(progressRatio * 100)}%
              </p>
            </div>
            <div className="rounded-xl border pothi-divider bg-[var(--surface-subtle)] p-3 text-center">
              <p className="text-[11px] text-[var(--ink-muted)]">Total Beads</p>
              <p
                data-testid="simran-total-beads"
                className="mt-1 font-mono-nums text-xl font-semibold text-[var(--ink-primary)]"
              >
                {state.totalBeads}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={handleUndoBead}
              disabled={state.currentBeads === 0}
              className="inline-flex items-center gap-1.5 rounded-lg border pothi-divider px-3.5 py-2 text-xs font-medium text-[var(--ink-secondary)] hover:border-[var(--accent-gold)] hover:text-[var(--ink-primary)] disabled:opacity-40 cursor-pointer min-h-[38px]"
            >
              <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
              Undo Bead
            </button>
            <button
              type="button"
              onClick={handleResetMala}
              disabled={state.currentBeads === 0}
              className="inline-flex items-center gap-1.5 rounded-lg border pothi-divider px-3.5 py-2 text-xs font-medium text-[var(--ink-secondary)] hover:border-[var(--accent-gold)] hover:text-[var(--ink-primary)] disabled:opacity-40 cursor-pointer min-h-[38px]"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Reset Current Mala
            </button>
          </div>
        </div>
      </section>

      {/* Built-In Offline Tanpura Accompaniment (Media Session Lock Screen Wired) */}
      <section
        aria-labelledby="simran-tanpura-heading"
        className="rounded-2xl border pothi-divider pothi-surface p-6 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <h2
              id="simran-tanpura-heading"
              className="font-display text-xl font-semibold text-[var(--ink-primary)]"
            >
              Offline Tanpura Drone
            </h2>
            <p className="text-xs text-[var(--ink-muted)]">
              Pure Web Audio Sa–Pa–Sa harmonic accompaniment with Lock Screen media controls. Works 100% offline.
            </p>
          </div>

          <button
            type="button"
            data-testid="simran-tanpura-toggle"
            aria-pressed={tanpuraActive}
            onClick={() => void toggleTanpura()}
            className={`inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-medium cursor-pointer min-h-[44px] ${
              tanpuraActive
                ? 'border border-[var(--accent-gold)] bg-[var(--accent-gold-soft)] text-[var(--ink-primary)]'
                : 'bg-[var(--accent-navy)] text-white dark:text-[#0B1220] hover:bg-[var(--accent-navy-hover)]'
            }`}
          >
            <Music2 className="h-4 w-4" aria-hidden="true" />
            {tanpuraActive ? 'Stop Tanpura' : 'Play Tanpura'}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t pothi-divider items-center">
          <div className="flex items-center gap-3">
            <label
              htmlFor="simran-tanpura-scale"
              className="text-xs font-medium text-[var(--ink-secondary)] whitespace-nowrap"
            >
              Pitch Scale (Sa)
            </label>
            <select
              id="simran-tanpura-scale"
              value={tanpuraScale}
              onChange={(e) => {
                const next = e.target.value as TanpuraScale;
                setTanpuraScale(next);
                tanpuraRef.current?.setScale(next);
              }}
              className="flex-1 rounded-lg border pothi-divider bg-[var(--surface-canvas)] px-3 py-2 text-xs font-mono-nums text-[var(--ink-primary)] min-h-[38px]"
            >
              {TANPURA_SCALES.map((s) => (
                <option key={s} value={s}>
                  Scale {s}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-3">
            <Volume2 className="h-4 w-4 text-[var(--ink-muted)] shrink-0" aria-hidden="true" />
            <label htmlFor="simran-tanpura-volume" className="sr-only">
              Tanpura volume
            </label>
            <input
              id="simran-tanpura-volume"
              type="range"
              min={0.05}
              max={0.5}
              step={0.05}
              value={tanpuraVolume}
              onChange={(e) => {
                const vol = Number(e.target.value);
                setTanpuraVolume(vol);
                tanpuraRef.current?.setVolume(vol);
              }}
              className="w-full accent-[var(--accent-gold)] cursor-pointer"
            />
          </div>
        </div>

        {audioNote && (
          <p role="alert" className="text-xs text-red-600 dark:text-red-400">
            {audioNote}
          </p>
        )}
      </section>

      {/* Quick Transition to Nitnem Banis */}
      <section className="rounded-2xl border pothi-divider pothi-surface p-5 flex flex-wrap items-center justify-between gap-3">
        <span className="text-xs font-medium text-[var(--ink-secondary)]">
          Continue into Daily Nitnem:
        </span>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onOpenBaani('japji-sahib')}
            className="inline-flex items-center gap-1.5 rounded-lg border pothi-divider bg-[var(--surface-subtle)] px-3 py-2 text-xs font-medium text-[var(--ink-primary)] hover:border-[var(--accent-gold)] cursor-pointer min-h-[36px]"
          >
            <ScrollText className="h-3.5 w-3.5 text-[var(--accent-gold)]" aria-hidden="true" />
            Japneesan
          </button>
          <button
            type="button"
            onClick={() => onOpenBaani('rehras-sahib')}
            className="inline-flex items-center gap-1.5 rounded-lg border pothi-divider bg-[var(--surface-subtle)] px-3 py-2 text-xs font-medium text-[var(--ink-primary)] hover:border-[var(--accent-gold)] cursor-pointer min-h-[36px]"
          >
            <ScrollText className="h-3.5 w-3.5 text-[var(--accent-gold)]" aria-hidden="true" />
            Rehras Sahib
          </button>
          <button
            type="button"
            onClick={() => onOpenBaani('kirtan-sohila')}
            className="inline-flex items-center gap-1.5 rounded-lg border pothi-divider bg-[var(--surface-subtle)] px-3 py-2 text-xs font-medium text-[var(--ink-primary)] hover:border-[var(--accent-gold)] cursor-pointer min-h-[36px]"
          >
            <ScrollText className="h-3.5 w-3.5 text-[var(--accent-gold)]" aria-hidden="true" />
            Kirtan Sohila
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/reader')}
            className="inline-flex items-center gap-1.5 rounded-lg border pothi-divider px-3 py-2 text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] cursor-pointer min-h-[36px]"
          >
            <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
            Sehaj Paath
          </button>
        </div>
      </section>
    </div>
  );
};
