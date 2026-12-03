import React, { useEffect, useState } from 'react';
import type { GurmukhiFont, Tuk } from '../types/pothi';
import { toLarivaar, transliterateGurmukhi } from '../utils/gurbaniSearch';

interface TukLineProps {
  tuk: Tuk;
  larivaar: boolean;
  showTransliteration: boolean;
  showTeeka?: boolean;
  teekaText?: string;
  fontFamily?: GurmukhiFont;
  fontSize: number;
  highlighted?: boolean;
  centered?: boolean;
  onSelect?: () => void;
}

export const TukLine: React.FC<TukLineProps> = ({
  tuk,
  larivaar,
  showTransliteration,
  showTeeka = false,
  teekaText,
  fontFamily = 'Noto Sans Gurmukhi',
  fontSize,
  highlighted = false,
  centered = false,
  onSelect,
}) => {
  const [peekPadChed, setPeekPadChed] = useState(false);

  // Reset per-Tuk Pad Ched peek when global Larivaar toggles off or Tuk changes
  useEffect(() => {
    setPeekPadChed(false);
  }, [larivaar, tuk.id]);

  const isInteractive = larivaar || Boolean(onSelect);
  const renderLarivaar = larivaar && !peekPadChed;
  const gurmukhiFontClass =
    fontFamily === 'Noto Serif Gurmukhi'
      ? 'font-gurmukhi-serif'
      : 'font-gurmukhi-noto';

  const phoneticRoman = showTransliteration ? transliterateGurmukhi(tuk.gurmukhi) : '';
  const resolvedTeeka = teekaText || tuk.faridkotTeeka;

  const handleActivate = () => {
    if (larivaar) {
      setPeekPadChed((prev) => !prev);
    }
    onSelect?.();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
    if (!isInteractive) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      handleActivate();
    }
  };

  return (
    <article
      data-tuk-id={tuk.id}
      role={isInteractive ? 'button' : undefined}
      tabIndex={isInteractive ? 0 : undefined}
      aria-pressed={larivaar ? peekPadChed : undefined}
      aria-label={
        larivaar
          ? peekPadChed
            ? 'Pad Ched peek active. Activate to return to Larivaar.'
            : 'Larivaar Tuk. Activate to peek Pad Ched word spacing.'
          : undefined
      }
      onClick={isInteractive ? handleActivate : undefined}
      onKeyDown={isInteractive ? handleKeyDown : undefined}
      className={`py-5 border-b pothi-divider last:border-b-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-gold)] ${
        highlighted || peekPadChed
          ? 'bg-[var(--accent-gold-soft)] -mx-4 px-4 rounded-xl border-transparent'
          : ''
      } ${centered ? 'text-center' : 'text-left'} ${
        isInteractive ? 'cursor-pointer select-text' : ''
      }`}
    >
      <p
        lang="pa"
        data-testid="tuk-gurmukhi"
        className={`${gurmukhiFontClass} ${renderLarivaar ? 'larivaar-mode' : ''} leading-[1.85] text-[var(--ink-primary)] break-words`}
        style={{ fontSize: `${fontSize}px` }}
      >
        {renderLarivaar ? toLarivaar(tuk.gurmukhi) : tuk.gurmukhi}
      </p>

      {larivaar && peekPadChed && (
        <p
          data-testid="larivaar-peek-badge"
          className="mt-1.5 text-[11px] font-medium text-[var(--accent-gold)]"
        >
          Pad Ched peek · Tap Tuk again to restore Larivaar
        </p>
      )}

      {showTransliteration && phoneticRoman && (
        <p
          className={`mt-2.5 text-[15px] leading-relaxed text-[var(--accent-gold)] ${
            centered ? 'mx-auto max-w-3xl' : 'max-w-3xl'
          }`}
        >
          {phoneticRoman}
        </p>
      )}

      {tuk.inHouseTranslation && (
        <p
          className={`mt-1.5 text-[15px] leading-relaxed text-[var(--ink-secondary)] ${
            centered ? 'mx-auto max-w-3xl' : 'max-w-3xl'
          }`}
        >
          {tuk.inHouseTranslation}
        </p>
      )}

      {showTeeka && resolvedTeeka && (
        <div
          data-testid="tuk-teeka"
          className={`mt-3 pt-2.5 border-t pothi-divider text-sm leading-relaxed text-[var(--ink-muted)] ${
            centered ? 'mx-auto max-w-3xl' : 'max-w-3xl'
          }`}
        >
          <span className="font-semibold text-[var(--ink-secondary)] mr-2">
            Public-Domain Teeka / Arth:
          </span>
          <span lang="pa" className={gurmukhiFontClass}>
            {resolvedTeeka}
          </span>
        </div>
      )}
    </article>
  );
};
