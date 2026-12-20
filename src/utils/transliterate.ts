const CONSONANT_MAP: Record<string, string> = {
  ਕ: 'k',
  ਖ: 'kh',
  ਗ: 'g',
  ਘ: 'gh',
  ਙ: 'ng',
  ਚ: 'ch',
  ਛ: 'chh',
  ਜ: 'j',
  ਝ: 'jh',
  ਞ: 'ny',
  ਟ: 't',
  ਠ: 'th',
  ਡ: 'd',
  ਢ: 'dh',
  ਣ: 'n',
  ਤ: 't',
  ਥ: 'th',
  ਦ: 'd',
  ਧ: 'dh',
  ਨ: 'n',
  ਪ: 'p',
  ਫ: 'ph',
  ਬ: 'b',
  ਭ: 'bh',
  ਮ: 'm',
  ਯ: 'y',
  ਰ: 'r',
  ਲ: 'l',
  ਲ਼: 'l',
  ਵ: 'v',
  ਸ਼: 'sh',
  ਸ: 's',
  ਹ: 'h',
  ਖ਼: 'kh',
  ਗ਼: 'gh',
  ਜ਼: 'z',
  ੜ: 'r',
  ਫ਼: 'f',
};

const NUKTA_MAP: Record<string, string> = {
  ਸ: 'sh',
  ਖ: 'kh',
  ਗ: 'gh',
  ਜ: 'z',
  ਫ: 'f',
  ਲ: 'l',
};

const INDEPENDENT_VOWEL_MAP: Record<string, string> = {
  ਅ: 'a',
  ਆ: 'aa',
  ਇ: 'i',
  ਈ: 'ee',
  ਉ: 'u',
  ਊ: 'oo',
  ਏ: 'e',
  ਐ: 'ai',
  ਓ: 'o',
  ਔ: 'au',
};

const MATRA_MAP: Record<string, string> = {
  'ਾ': 'aa',
  'ਿ': 'i',
  'ੀ': 'ee',
  'ੁ': 'u',
  'ੂ': 'oo',
  'ੇ': 'e',
  'ੈ': 'ai',
  'ੋ': 'o',
  'ੌ': 'au',
};

const DIGIT_MAP: Record<string, string> = {
  '੦': '0',
  '੧': '1',
  '੨': '2',
  '੩': '3',
  '੪': '4',
  '੫': '5',
  '੬': '6',
  '੭': '7',
  '੮': '8',
  '੯': '9',
};

const LABIAL_CONSONANTS = new Set(['ਪ', 'ਫ', 'ਬ', 'ਭ', 'ਮ']);

function transliterateWord(word: string): string {
  if (!word) return '';
  if (word === 'ੴ') return 'ik oankaar';
  if (word === '॥') return '||';
  if (word === '।') return '|';

  const chars = Array.from(word);
  let out = '';
  let unitCount = 0;

  for (let i = 0; i < chars.length; i += 1) {
    const ch = chars[i];
    if (ch === 'ੴ') {
      out += 'ik oankaar';
      continue;
    }
    if (ch === '॥') {
      out += '||';
      continue;
    }
    if (ch === '।') {
      out += '|';
      continue;
    }
    if (DIGIT_MAP[ch]) {
      out += DIGIT_MAP[ch];
      continue;
    }

    // Addak doubles the onset of the next consonant
    if (ch === 'ੱ') {
      const next = chars[i + 1];
      if (next && CONSONANT_MAP[next]) {
        out += CONSONANT_MAP[next][0];
      }
      continue;
    }

    // Independent vowels and vowel carriers (ੲ, ੳ)
    if (INDEPENDENT_VOWEL_MAP[ch] || ch === 'ੲ' || ch === 'ੳ') {
      unitCount += 1;
      let vowel = INDEPENDENT_VOWEL_MAP[ch] ?? '';
      const next = chars[i + 1];
      if (next && MATRA_MAP[next]) {
        vowel = MATRA_MAP[next];
        i += 1;
      } else if (ch === 'ੲ') {
        vowel = 'i';
      } else if (ch === 'ੳ') {
        vowel = 'u';
      }
      out += vowel;
      continue;
    }

    // Tippi / Bindi nasalization
    if (ch === 'ੰ' || ch === 'ਂ' || ch === 'ਁ') {
      const next = chars[i + 1];
      out += next && LABIAL_CONSONANTS.has(next) ? 'm' : 'n';
      continue;
    }

    // Visarga / Udaat / Yakash
    if (ch === 'ੵ') {
      out += 'y';
      continue;
    }
    if (ch === 'ਃ' || ch === 'ੑ') {
      continue;
    }

    // Consonants (with optional nukta, halant, or matra)
    if (CONSONANT_MAP[ch]) {
      unitCount += 1;
      let base = CONSONANT_MAP[ch];
      let nextIdx = i + 1;

      if (chars[nextIdx] === '਼') {
        base = NUKTA_MAP[ch] ?? base;
        nextIdx += 1;
      }

      const after = chars[nextIdx];
      if (after === '੍') {
        // Halant suppresses inherent vowel (conjunct like ਪ੍ਰ / ਮ੍ਰ)
        out += base;
        i = nextIdx;
        continue;
      }

      if (after && MATRA_MAP[after]) {
        const isLastUnit = nextIdx === chars.length - 1;
        // Omit silent grammatical final sihari/aunkar on multi-unit Gurbani words
        if (isLastUnit && unitCount > 1 && (after === 'ਿ' || after === 'ੁ')) {
          out += base;
        } else {
          out += base + MATRA_MAP[after];
        }
        i = nextIdx;
        continue;
      }

      // Inherent 'a' if followed by another Gurmukhi letter/modifier inside the word
      const hasMoreLetters =
        nextIdx < chars.length &&
        chars[nextIdx] !== '॥' &&
        chars[nextIdx] !== '।' &&
        !DIGIT_MAP[chars[nextIdx]];

      if (hasMoreLetters) {
        out += `${base}a`;
      } else {
        out += base;
      }
      i = nextIdx - 1;
      continue;
    }

    // Fallback for ASCII / punctuation
    if (!MATRA_MAP[ch] && ch !== '਼' && ch !== '੍') {
      out += ch;
    }
  }

  return out;
}

/**
 * Deterministic, self-contained Unicode Gurmukhi -> Roman phonetic transliteration.
 * Computed purely algorithmically from raw public-domain Unicode Gurmukhi text
 * without any stored third-party transliteration or translation data.
 */
export function transliterateGurmukhi(gurmukhi: string): string {
  const words = gurmukhi.trim().split(/\s+/).filter(Boolean);
  return words.map(transliterateWord).join(' ');
}
