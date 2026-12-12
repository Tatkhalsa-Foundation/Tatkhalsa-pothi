import React, { useEffect, useState } from 'react';
import type { GurmukhiFont, LineSpacingMode, Tuk } from '../types/pothi';
import {
  toLarivaarWords,
  tokenizeWithVishraam,
  transliterateGurmukhi,
} from '../utils/gurbaniSearch';

interface TukLineProps {
  tuk: Tuk;
  larivaar: boolean;
  showTransliteration: boolean;
  showTeeka?: boolean;
  showVishraam?: boolean;
  lineSpacing?: LineSpacingMode;
  teekaText?: string;
  fontFamily?: GurmukhiFont;
  fontSize: number;
  highlighted?: boolean;
  centered?: boolean;
  onSelect?: () => void;
}

const SPACING_CLASSES: Record<LineSpacingMode, { article: string; text: string }> = {
  compact: { article: 'py-3', text: 'leading-[1.6]' },
  comfortable: { article: 'py-5', text: 'leading-[1.9]' },
  spacious: { article: 'py-7', text: 'leading-[2.2]' },
};

export const TukLine: React.FC<TukLineProps> = ({
  tuk,
  larivaar,
  showTransliteration,
  showTeeka = false,
  showVishraam = false,
  lineSpacing = 'comfortable',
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
  const spacing = SPACING_CLASSES[lineSpacing] ?? SPACING_CLASSES.comfortable;

  const phoneticRoman = showTransliteration ? transliterateGurmukhi(tuk.gurmukhi) : '';
  const resolvedTeeka = teekaText || tuk.faridkotTeeka;
  const larivaarWords = renderLarivaar ? toLarivaarWords(tuk.gurmukhi) : [];
  const vishraamTokens =
    !renderLarivaar && showVishraam
      ? tokenizeWithVishraam(tuk.gurmukhi, tuk.inHouseVishraam)
      : null;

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
      className={`${spacing.article} border-b border-[var(--border-hairline)]/45 last:border-b-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-gold)] ${
        highlighted || peekPadChed
          ? 'bg-[var(--accent-gold-soft)] -mx-3 sm:-mx-4 px-3 sm:px-4 rounded-xl border-transparent'
          : ''
      } ${centered ? 'text-center' : 'text-left'} ${
        isInteractive ? 'cursor-pointer select-text' : ''
      }`}
    >
      <p
        lang="pa"
        data-testid="tuk-gurmukhi"
        className={`${gurmukhiFontClass} font-semibold ${renderLarivaar ? 'larivaar-mode break-normal' : 'break-words'} ${spacing.text} text-[var(--ink-primary)]`}
        style={{ fontSize: `${fontSize}px` }}
      >
        {renderLarivaar ? (
          larivaarWords.map((word, idx) => (
            <React.Fragment key={`${tuk.id}-lw-${idx}`}>
              {word}
              <wbr />
            </React.Fragment>
          ))
        ) : vishraamTokens ? (
          vishraamTokens.map((tok, idx) => {
            const isPrimaryPause =
              tok.vishraamType === 'primary' ||
              tok.word.includes('॥') ||
              tok.word.includes('।');
            const isSecondaryPause =
              !isPrimaryPause &&
              (tok.vishraamType === 'secondary' ||
                tok.word.includes(';') ||
                tok.word.includes(',') ||
                tok.word === 'ਰਹਾਉ');
            const cls = isPrimaryPause
              ? 'text-amber-700 dark:text-[#e0be4c] font-bold'
              : isSecondaryPause
                ? 'text-[#9B2C2C] dark:text-rose-400 font-bold'
                : '';
            return (
              <React.Fragment key={`${tuk.id}-vt-${idx}`}>
                {idx > 0 ? ' ' : ''}
                {cls ? <span className={cls}>{tok.word}</span> : tok.word}
              </React.Fragment>
            );
          })
        ) : (
          tuk.gurmukhi
        )}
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
          className={`mt-2 text-sm sm:text-[15px] leading-relaxed text-[var(--accent-gold)] ${
            centered ? 'mx-auto max-w-2xl' : 'max-w-3xl'
          }`}
        >
          {phoneticRoman}
        </p>
      )}

      {tuk.inHouseTranslation && (
        <p
          className={`mt-1.5 text-sm sm:text-[15px] leading-relaxed text-[var(--ink-secondary)] ${
            centered ? 'mx-auto max-w-2xl' : 'max-w-3xl'
          }`}
        >
          {tuk.inHouseTranslation}
        </p>
      )}

      {showTeeka && resolvedTeeka && (
        <div
          data-testid="tuk-teeka"
          className={`mt-2.5 pt-2 border-t border-[var(--border-hairline)]/45 text-xs sm:text-sm leading-relaxed text-[var(--ink-muted)] ${
            centered ? 'mx-auto max-w-2xl text-center' : 'max-w-3xl text-left'
          }`}
        >
          <span className="font-semibold text-[var(--ink-secondary)] mr-1.5">
            Teeka / Arth (PD):
          </span>
          <span lang="pa" className={gurmukhiFontClass}>
            {resolvedTeeka}
          </span>
        </div>
      )}
    </article>
  );
};
