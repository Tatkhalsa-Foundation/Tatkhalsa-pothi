import type { GranthId, GranthMeta } from '../types/pothi';

export const GRANTH_CATALOG: Record<GranthId, GranthMeta> = {
  sggs: {
    id: 'sggs',
    shortName: 'Sri Guru Granth Sahib Ji',
    fullName: 'Sri Guru Granth Sahib Ji',
    gurmukhiName: 'ਸ੍ਰੀ ਗੁਰੂ ਗ੍ਰੰਥ ਸਾਹਿਬ ਜੀ',
    maxAng: 1430,
    unitLabel: 'Ang',
    description: 'Eternal Shabad Guru — 1,430 Angs across 31 classical Raags.',
  },
  dasam: {
    id: 'dasam',
    shortName: 'Sri Guru Dasam Granth Sahib Ji',
    fullName: 'Sri Guru Dasam Granth Sahib Ji',
    gurmukhiName: 'ਸ੍ਰੀ ਗੁਰੂ ਦਸਮ ਗ੍ਰੰਥ ਸਾਹਿਬ ਜੀ',
    maxAng: 1428,
    unitLabel: 'Ang',
    description: 'Baani of Sri Guru Gobind Singh Ji — Jaap Sahib, Akal Ustat, Chaupai Sahib, Chandi Di Var.',
  },
  sarbloh: {
    id: 'sarbloh',
    shortName: 'Sri Guru Sarabloh Granth Sahib Ji',
    fullName: 'Sri Guru Sarabloh Granth Sahib Ji',
    gurmukhiName: 'ਸ੍ਰੀ ਗੁਰੂ ਸਰਬਲੋਹ ਗ੍ਰੰਥ ਸਾਹਿਬ ਜੀ',
    maxAng: 2,
    unitLabel: 'Section',
    description: 'Khalsa Mahima & Furmaan Dasmesh Ji — note: the Pothi database currently holds only 78 Sarabloh lines in 2 sections (no Angs); full Granth text is not yet in the database.',
  },
  bgv: {
    id: 'bgv',
    shortName: 'Bhai Gurdas Ji Vaaran & Kabit Savaiye',
    fullName: 'Vaaran & Kabit Savaiye Bhai Gurdas Ji',
    gurmukhiName: 'ਵਾਰਾਂ ਤੇ ਕਬਿੱਤ ਸਵੱਯੇ ਭਾਈ ਗੁਰਦਾਸ ਜੀ',
    maxAng: 42,
    unitLabel: 'Vaar',
    description: 'Key to Gurbani — Vaaran (41 sections in the Pothi database) and Kabit Savaiye illuminating Gurmat philosophy and Sikh history.',
  },
  bnl: {
    id: 'bnl',
    shortName: 'Bhai Nand Lal Ji',
    fullName: 'Baani Bhai Nand Lal Ji Goya',
    gurmukhiName: 'ਬਾਣੀ ਭਾਈ ਨੰਦ ਲਾਲ ਜੀ',
    maxAng: 14,
    unitLabel: 'Section',
    description: 'Ganjnama, Zindaginama, Tankhahnama & Rehatnama of Darbari poet Bhai Nand Lal Ji.',
  },
};

export const GRANTH_LIST: GranthMeta[] = [
  GRANTH_CATALOG.sggs,
  GRANTH_CATALOG.dasam,
  GRANTH_CATALOG.sarbloh,
  GRANTH_CATALOG.bgv,
  GRANTH_CATALOG.bnl,
];

export const SGGS_RAAG_SECTIONS: Array<{ start: number; end: number; raag: string; gurmukhi: string }> = [
  { start: 1, end: 13, raag: 'Nitnem (Jap, Sodar, Sohila)', gurmukhi: 'ਨਿਤਨੇਮ ਬਾਣੀਆਂ' },
  { start: 14, end: 93, raag: 'Sri Raag', gurmukhi: 'ਸਿਰੀਰਾਗੁ' },
  { start: 94, end: 150, raag: 'Raag Maajh', gurmukhi: 'ਰਾਗੁ ਮਾਝ' },
  { start: 151, end: 346, raag: 'Raag Gauri', gurmukhi: 'ਰਾਗੁ ਗਉੜੀ' },
  { start: 347, end: 488, raag: 'Raag Aasaa', gurmukhi: 'ਰਾਗੁ ਆਸਾ' },
  { start: 489, end: 526, raag: 'Raag Goojaree', gurmukhi: 'ਰਾਗੁ ਗੂਜਰੀ' },
  { start: 527, end: 594, raag: 'Raag Devgandhari & Bihagra & Wadhans', gurmukhi: 'ਦੇਵਗੰਧਾਰੀ, ਬਿਹਾਗੜਾ, ਵਡਹੰਸ' },
  { start: 595, end: 659, raag: 'Raag Sorath', gurmukhi: 'ਰਾਗੁ ਸੋਰਠਿ' },
  { start: 660, end: 695, raag: 'Raag Dhanaasaree', gurmukhi: 'ਰਾਗੁ ਧਨਾਸਰੀ' },
  { start: 696, end: 794, raag: 'Raag Jaitsri, Todi, Tilang & Suhi', gurmukhi: 'ਜੈਤਸਰੀ, ਟੋਡੀ, ਤਿਲੰਗ, ਸੂਹੀ' },
  { start: 795, end: 875, raag: 'Raag Bilawal & Gond', gurmukhi: 'ਬਿਲਾਵਲੁ ਅਤੇ ਗੋਂਡ' },
  { start: 876, end: 974, raag: 'Raag Raamkalee', gurmukhi: 'ਰਾਗੁ ਰਾਮਕਲੀ' },
  { start: 975, end: 1167, raag: 'Raag Nat, Mali Gaura, Maru, Tukhari & Bhairo', gurmukhi: 'ਮਾਰੂ, ਤੁਖਾਰੀ, ਭੈਰਉ' },
  { start: 1168, end: 1352, raag: 'Raag Basant, Sarang, Malar, Kaanra & Prabhati', gurmukhi: 'ਬਸੰਤੁ, ਸਾਰੰਗ, ਮਲਾਰ, ਪ੍ਰਭਾਤੀ' },
  { start: 1353, end: 1430, raag: 'Salok Sahaskriti, Savaiye, Salok M.9 & Mundavani', gurmukhi: 'ਸਲੋਕ, ਸਵਈਏ, ਮੁੰਦਾਵਣੀ' },
];

export function getRaagForSggsAng(ang: number): { raag: string; gurmukhi: string } {
  const clamped = Math.max(1, Math.min(1430, Math.floor(ang)));
  const found = SGGS_RAAG_SECTIONS.find((s) => clamped >= s.start && clamped <= s.end);
  return found ?? SGGS_RAAG_SECTIONS[0];
}
