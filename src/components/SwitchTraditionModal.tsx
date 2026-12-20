import React, { useEffect } from 'react';
import { X } from 'lucide-react';
import { HOME_SAMPARDAI_POTHIS } from '../data/homeMeta';

interface SwitchTraditionModalProps {
  activePothiId: string;
  gurmukhiFontClass: string;
  onSelectPothi: (pothiId: string) => void;
  onOpenArdaas: (pothiId: string) => void;
  onClose: () => void;
}

export const SwitchTraditionModal: React.FC<SwitchTraditionModalProps> = ({
  activePothiId,
  gurmukhiFontClass,
  onSelectPothi,
  onOpenArdaas,
  onClose,
}) => {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="switch-tradition-title"
      data-testid="switch-tradition-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[85vh] w-full max-w-2xl flex-col rounded-2xl border pothi-divider pothi-surface shadow-2xl">
        <div className="flex items-center justify-between gap-3 border-b pothi-divider px-6 py-4">
          <div>
            <h2
              id="switch-tradition-title"
              className="font-display text-xl font-semibold text-[var(--ink-primary)]"
            >
              Switch Sampardai Pothi Tradition
            </h2>
            <p className="text-xs text-[var(--ink-muted)] mt-0.5">
              Select from 15 strictly isolated Panthic &amp; Sampardai Maryadas
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close tradition switcher"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border pothi-divider text-[var(--ink-muted)] hover:text-[var(--ink-primary)] cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-2.5">
          {HOME_SAMPARDAI_POTHIS.map((p) => {
            const selected = p.id === activePothiId;
            return (
              <div
                key={p.id}
                className={`rounded-xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                  selected
                    ? 'border-[var(--accent-gold)] bg-[var(--accent-gold-soft)]/50'
                    : 'pothi-divider bg-[var(--surface-canvas)]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    onSelectPothi(p.id);
                    onClose();
                  }}
                  className="text-left flex-1 min-w-0 cursor-pointer space-y-1"
                >
                  <p className="text-xs font-mono-nums text-[var(--ink-muted)]">
                    {String(p.index).padStart(2, '0')} · {p.region}
                  </p>
                  <p
                    lang="pa"
                    className={`${gurmukhiFontClass} text-base font-medium text-[var(--ink-primary)]`}
                  >
                    {p.gurmukhiName}
                  </p>
                  <p className="text-xs font-medium text-[var(--ink-secondary)]">
                    {p.name}
                  </p>
                  <p className="text-xs text-[var(--ink-muted)] line-clamp-2">
                    {p.maryadaSummary}
                  </p>
                </button>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      onOpenArdaas(p.id);
                      onClose();
                    }}
                    className="rounded-lg border pothi-divider px-3 py-1.5 text-xs font-medium text-[var(--ink-secondary)] hover:border-[var(--accent-gold)] cursor-pointer min-h-[36px]"
                  >
                    Ardaas
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onSelectPothi(p.id);
                      onClose();
                    }}
                    className={`rounded-lg px-3.5 py-1.5 text-xs font-medium cursor-pointer min-h-[36px] ${
                      selected
                        ? 'bg-[var(--accent-gold)] text-[#0B1220]'
                        : 'bg-[var(--accent-navy)] text-white dark:text-[#0B1220]'
                    }`}
                  >
                    {selected ? 'Active' : 'Select'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
