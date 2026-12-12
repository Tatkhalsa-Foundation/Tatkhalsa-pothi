import type { GranthId } from '../types/pothi';

export interface HomePothiSummary {
  id: string;
  index: number;
  name: string;
  gurmukhiName: string;
  region: string;
  maryadaSummary: string;
  nitnemOrder: string[];
}

export interface HomeNitnemSummary {
  id: string;
  nameGurmukhi: string;
  nameEnglish: string;
  timeOfDay: string;
  granthSource: GranthId;
}

export const HOME_NITNEM_META: HomeNitnemSummary[] = [
  {
    id: 'japji-sahib',
    nameGurmukhi: 'ਜਪੁਨੀਸਾਣੁ',
    nameEnglish: 'Japneesan',
    timeOfDay: 'Amrit Vela (Morning)',
    granthSource: 'sggs',
  },
  {
    id: 'jaap-sahib',
    nameGurmukhi: 'ਜਾਪੁ ਸਾਹਿਬ',
    nameEnglish: 'Jaap Sahib',
    timeOfDay: 'Amrit Vela (Morning)',
    granthSource: 'dasam',
  },
  {
    id: 'tav-prasad-savaiye',
    nameGurmukhi: 'ਤ੍ਵ ਪ੍ਰਸਾਦਿ ਸਵੱਯੇ',
    nameEnglish: 'Tav Prasad Savaiye',
    timeOfDay: 'Amrit Vela (Morning)',
    granthSource: 'dasam',
  },
  {
    id: 'chaupai-sahib',
    nameGurmukhi: 'ਚੌਪਈ ਸਾਹਿਬ',
    nameEnglish: 'Chaupai Sahib',
    timeOfDay: 'Morning & Evening',
    granthSource: 'dasam',
  },
  {
    id: 'anand-sahib',
    nameGurmukhi: 'ਅਨੰਦੁ ਸਾਹਿਬ',
    nameEnglish: 'Anand Sahib',
    timeOfDay: 'Morning & Evening',
    granthSource: 'sggs',
  },
  {
    id: 'rehras-sahib',
    nameGurmukhi: 'ਰਹਰਾਸਿ ਸਾਹਿਬ',
    nameEnglish: 'Rehras Sahib',
    timeOfDay: 'Sandhya (Evening)',
    granthSource: 'sggs',
  },
  {
    id: 'kirtan-sohila',
    nameGurmukhi: 'ਕੀਰਤਨ ਸੋਹਿਲਾ',
    nameEnglish: 'Kirtan Sohila',
    timeOfDay: 'Raat (Bedtime)',
    granthSource: 'sggs',
  },
  {
    id: 'shabad-hazare',
    nameGurmukhi: 'ਸ਼ਬਦ ਹਜ਼ਾਰੇ (ਪਾਤਸ਼ਾਹੀ ੧, ੫ ਤੇ ੧੦)',
    nameEnglish: 'Shabad Hazare',
    timeOfDay: 'Morning / Devotional',
    granthSource: 'sggs',
  },
  {
    id: 'chandi-di-var-nitnem',
    nameGurmukhi: 'ਚੰਡੀ ਦੀ ਵਾਰ (ਵਾਰ ਸ੍ਰੀ ਭਗਉਤੀ ਜੀ ਕੀ)',
    nameEnglish: 'Chandi Di Var',
    timeOfDay: 'Amrit Vela / Puratan Nitnem',
    granthSource: 'dasam',
  },
];

export const HOME_SAMPARDAI_POTHIS: HomePothiSummary[] = [
  {
    id: 'buddha-dal',
    index: 1,
    name: 'Puratan Dal Panth (Buddha Dal)',
    gurmukhiName: 'ਪੁਰਾਤਨ ਦਲ ਪੰਥ (ਬੁੱਢਾ ਦਲ)',
    region: 'Anandpur Sahib & Panthic Chhaunis',
    maryadaSummary:
      'Complete Puratan Nihang Singh Nitnem including Shastar Naam Mala, Chandi Di Var, full Rehras with Sri Guru Dasam Granth Sahib Ji Baanis, and Akali Dal Ardaas.',
    nitnemOrder: [
      'japji-sahib',
      'jaap-sahib',
      'tav-prasad-savaiye',
      'chaupai-sahib',
      'anand-sahib',
      'chandi-di-var-nitnem',
      'shabad-hazare',
      'rehras-sahib',
      'kirtan-sohila',
    ],
  },
  {
    id: 'damdami-taksal',
    index: 2,
    name: 'Damdami Taksal (Bhindran Mehta)',
    gurmukhiName: 'ਦਮਦਮੀ ਟਕਸਾਲ (ਭਿੰਡਰਾਂ ਮਹਿਤਾ)',
    region: 'Chowk Mehta / Talwandi Sabo',
    maryadaSummary:
      'Santhya-exact Pad Ched discipline, full Chaupai Sahib up to "Dusat Dokh Te Lehu Bachai", and complete 40 Pauris Anand Sahib.',
    nitnemOrder: [
      'japji-sahib',
      'jaap-sahib',
      'tav-prasad-savaiye',
      'chaupai-sahib',
      'anand-sahib',
      'rehras-sahib',
      'kirtan-sohila',
      'shabad-hazare',
      'chandi-di-var-nitnem',
    ],
  },
  {
    id: 'hazoor-sahib',
    index: 3,
    name: 'Takht Sachkhand Sri Hazoor Sahib',
    gurmukhiName: 'ਤਖ਼ਤ ਸੱਚਖੰਡ ਸ੍ਰੀ ਹਜ਼ੂਰ ਸਾਹਿਬ',
    region: 'Nanded, Maharashtra',
    maryadaSummary:
      'Takht Hazoor Sahib Maryada honoring Prakash of both Sri Guru Granth Sahib Ji and Sri Guru Dasam Granth Sahib Ji, Takht Sri Hazoor Sahib Rehras, and Aarti Aarta.',
    nitnemOrder: [
      'japji-sahib',
      'jaap-sahib',
      'tav-prasad-savaiye',
      'chaupai-sahib',
      'anand-sahib',
      'chandi-di-var-nitnem',
      'shabad-hazare',
      'rehras-sahib',
      'kirtan-sohila',
    ],
  },
  {
    id: 'patna-sahib',
    index: 4,
    name: 'Takht Sri Harimandir Ji Patna Sahib',
    gurmukhiName: 'ਤਖ਼ਤ ਸ੍ਰੀ ਹਰਿਮੰਦਰ ਜੀ ਪਟਨਾ ਸਾਹਿਬ',
    region: 'Patna Sahib, Bihar',
    maryadaSummary:
      'Preserves Puratan Eastern Takht Nitnem sequence, traditional Aarti Sahib, and Patna Sahib Ardaas.',
    nitnemOrder: [
      'japji-sahib',
      'jaap-sahib',
      'tav-prasad-savaiye',
      'chaupai-sahib',
      'anand-sahib',
      'rehras-sahib',
      'kirtan-sohila',
      'shabad-hazare',
      'chandi-di-var-nitnem',
    ],
  },
  {
    id: 'sgpc-maryada',
    index: 5,
    name: 'SGPC (Sikh Rehat Maryada)',
    gurmukhiName: 'ਸ਼੍ਰੋਮਣੀ ਕਮੇਟੀ (ਸਿੱਖ ਰਹਿਤ ਮਰਯਾਦਾ)',
    region: 'Sri Amritsar Sahib',
    maryadaSummary:
      'Standard Panthic Sikh Rehat Maryada Nitnem (5 morning Baanis, Rehras Sahib, Kirtan Sohila) and standard Panthic Ardaas.',
    nitnemOrder: [
      'japji-sahib',
      'jaap-sahib',
      'tav-prasad-savaiye',
      'chaupai-sahib',
      'anand-sahib',
      'rehras-sahib',
      'kirtan-sohila',
      'shabad-hazare',
      'chandi-di-var-nitnem',
    ],
  },
  {
    id: 'tarna-dal',
    index: 6,
    name: 'Tarna Dal (Harian Velan / Baba Bakala)',
    gurmukhiName: 'ਤਰਨਾ ਦਲ (ਹਰੀਆਂ ਵੇਲਾਂ / ਬਾਬਾ ਬਕਾਲਾ)',
    region: 'Hoshiarpur & Baba Bakala',
    maryadaSummary:
      'Puratan Misal Shaheedan Nitnem featuring full Chaupai Sahib, Chandi Di Var, Shastar Naam Mala, and Tarna Dal Ardaas.',
    nitnemOrder: [
      'japji-sahib',
      'jaap-sahib',
      'tav-prasad-savaiye',
      'chaupai-sahib',
      'anand-sahib',
      'chandi-di-var-nitnem',
      'shabad-hazare',
      'rehras-sahib',
      'kirtan-sohila',
    ],
  },
  {
    id: 'bidhi-chand-dal',
    index: 7,
    name: 'Bidhi Chand Samparda (Sur Singh Dal)',
    gurmukhiName: 'ਬਿਧੀ ਚੰਦ ਸੰਪਰਦਾ (ਸੁਰਸਿੰਘ ਦਲ)',
    region: 'Sur Singh, Tarn Taran',
    maryadaSummary:
      'Preserves Baba Bidhi Chand Dal Puratan Gutka sequence, full Chaupai Sahib, Chandi Di Var, and Sur Singh Samparda Ardaas.',
    nitnemOrder: [
      'japji-sahib',
      'jaap-sahib',
      'tav-prasad-savaiye',
      'chaupai-sahib',
      'anand-sahib',
      'chandi-di-var-nitnem',
      'shabad-hazare',
      'rehras-sahib',
      'kirtan-sohila',
    ],
  },
  {
    id: 'nirmala-samparda',
    index: 8,
    name: 'Nirmala Samparda (Kankhal Puratan Pothi)',
    gurmukhiName: 'ਨਿਰਮਲਾ ਸੰਪਰਦਾ (ਕਨਖਲ ਪੁਰਾਤਨ ਪੋਥੀ)',
    region: 'Kankhal, Haridwar & Punjab Akharas',
    maryadaSummary:
      'Scholarly Puratan Teeka-oriented Gutka order featuring full Nitnem, Shabad Hazare, and classical Nirmala Ardaas.',
    nitnemOrder: [
      'japji-sahib',
      'jaap-sahib',
      'tav-prasad-savaiye',
      'chaupai-sahib',
      'anand-sahib',
      'rehras-sahib',
      'kirtan-sohila',
      'shabad-hazare',
      'chandi-di-var-nitnem',
    ],
  },
  {
    id: 'udasi-samparda',
    index: 9,
    name: 'Udasi Samparda (Baba Sri Chand Ji Gutka)',
    gurmukhiName: 'ਉਦਾਸੀ ਸੰਪਰਦਾ (ਬਾਬਾ ਸ੍ਰੀ ਚੰਦ ਜੀ ਪੋਥੀ)',
    region: 'Barath Sahib & Puratan Akharas',
    maryadaSummary:
      'Preserves Puratan Gutka sequence featuring Japneesan, Sukhmani Sahib, Aarti, and traditional Udasi Ardaas.',
    nitnemOrder: [
      'japji-sahib',
      'jaap-sahib',
      'tav-prasad-savaiye',
      'chaupai-sahib',
      'anand-sahib',
      'rehras-sahib',
      'kirtan-sohila',
      'shabad-hazare',
      'chandi-di-var-nitnem',
    ],
  },
  {
    id: 'sevapanthi-samparda',
    index: 10,
    name: 'Sevapanthi Samparda (Bhai Kanhaiya Ji)',
    gurmukhiName: 'ਸੇਵਾਪੰਥੀ ਸੰਪਰਦਾ (ਭਾਈ ਘਨ੍ਹੱਈਆ ਜੀ)',
    region: 'Goniana Mandi, Bathinda & Anandpur Sahib',
    maryadaSummary:
      'Centered on Nishkam Seva, compassionate Gurbani Vichar, full Nitnem, Sukhmani Sahib, and Sevapanthi Ardaas.',
    nitnemOrder: [
      'japji-sahib',
      'jaap-sahib',
      'tav-prasad-savaiye',
      'chaupai-sahib',
      'anand-sahib',
      'rehras-sahib',
      'kirtan-sohila',
      'shabad-hazare',
      'chandi-di-var-nitnem',
    ],
  },
  {
    id: 'nanaksar-samparda',
    index: 11,
    name: 'Nanaksar Samparda (Kaleran Maryada)',
    gurmukhiName: 'ਨਾਨਕਸਰ ਸੰਪਰਦਾ (ਕਲੇਰਾਂ ਮਰਯਾਦਾ)',
    region: 'Nanaksar Kaleran, Jagraon',
    maryadaSummary:
      'Deep reverence for Pratyakh Guru Sri Guru Granth Sahib Ji, Sampat Paath discipline, Puratan Nitnem, and Nanaksar Ardaas.',
    nitnemOrder: [
      'japji-sahib',
      'jaap-sahib',
      'tav-prasad-savaiye',
      'chaupai-sahib',
      'anand-sahib',
      'rehras-sahib',
      'kirtan-sohila',
      'shabad-hazare',
      'chandi-di-var-nitnem',
    ],
  },
  {
    id: 'rara-sahib',
    index: 12,
    name: 'Rara Sahib Samparda (Karamsar)',
    gurmukhiName: 'ਰਾੜਾ ਸਾਹਿਬ ਸੰਪਰਦਾ (ਕਰਮਸਰ)',
    region: 'Karamsar Rara Sahib, Ludhiana',
    maryadaSummary:
      'Amrit Vela Simran focus, complete Nitnem & Sukhmani Sahib daily schedule, and Rara Sahib Sampardai Ardaas.',
    nitnemOrder: [
      'japji-sahib',
      'jaap-sahib',
      'tav-prasad-savaiye',
      'chaupai-sahib',
      'anand-sahib',
      'rehras-sahib',
      'kirtan-sohila',
      'shabad-hazare',
      'chandi-di-var-nitnem',
    ],
  },
  {
    id: 'akj-maryada',
    index: 13,
    name: 'Akhand Kirtani Jatha (AKJ)',
    gurmukhiName: 'ਅਖੰਡ ਕੀਰਤਨੀ ਜਥਾ (ਭਾਈ ਰਣਧੀਰ ਸਿੰਘ ਜੀ)',
    region: 'Narangwal, Ludhiana & Global Sangats',
    maryadaSummary:
      'Larivaar Darshan emphasis, 7-Baani Amrit Vela Nitnem (including Asa Di Var / Shabad Hazare), Rehras with Rakhiya De Shabad, and AKJ Ardaas.',
    nitnemOrder: [
      'japji-sahib',
      'jaap-sahib',
      'tav-prasad-savaiye',
      'chaupai-sahib',
      'anand-sahib',
      'shabad-hazare',
      'rehras-sahib',
      'kirtan-sohila',
      'chandi-di-var-nitnem',
    ],
  },
  {
    id: 'hoti-mardan-mastuana',
    index: 14,
    name: 'Hoti Mardan / Mastuana Maryada',
    gurmukhiName: 'ਹੋਤੀ ਮਰਦਾਨ / ਮਸਤੂਆਣਾ ਮਰਯਾਦਾ',
    region: 'Mastuana Sahib, Sangrur',
    maryadaSummary:
      'Preserves Sant Attar Singh Ji Mastuana’s devotional Nitnem schedule, Sukhmani Sahib emphasis, and Mastuana Ardaas.',
    nitnemOrder: [
      'japji-sahib',
      'jaap-sahib',
      'tav-prasad-savaiye',
      'chaupai-sahib',
      'anand-sahib',
      'rehras-sahib',
      'kirtan-sohila',
      'shabad-hazare',
      'chandi-di-var-nitnem',
    ],
  },
  {
    id: 'puratan-hazuri-darbar',
    index: 15,
    name: 'Puratan Darbar Sahib Hazuri Gutka',
    gurmukhiName: 'ਪੁਰਾਤਨ ਦਰਬਾਰ ਸਾਹਿਬ ਹਜ਼ੂਰੀ ਗੁਟਕਾ',
    region: 'Sri Amritsar Sahib',
    maryadaSummary:
      'Archival Puratan Sundar Gutka sequence preserving classical Darbar Sahib Kram (Japneesan, Shabad Hazare, Jaap, Savaiye, Chaupai, Anand, Rehras, Sohila).',
    nitnemOrder: [
      'japji-sahib',
      'shabad-hazare',
      'jaap-sahib',
      'tav-prasad-savaiye',
      'chaupai-sahib',
      'anand-sahib',
      'rehras-sahib',
      'kirtan-sohila',
      'chandi-di-var-nitnem',
    ],
  },
];

export function getHomePothiById(pothiId: string): HomePothiSummary {
  return (
    HOME_SAMPARDAI_POTHIS.find((p) => p.id === pothiId) ??
    HOME_SAMPARDAI_POTHIS[0]
  );
}

export function getOrderedHomeNitnemForPothi(
  pothiId: string,
): HomeNitnemSummary[] {
  const pothi = getHomePothiById(pothiId);
  const nitnemMap = new Map(HOME_NITNEM_META.map((b) => [b.id, b]));
  const ordered: HomeNitnemSummary[] = [];
  for (const id of pothi.nitnemOrder) {
    const baani = nitnemMap.get(id);
    if (baani) {
      ordered.push(baani);
      nitnemMap.delete(id);
    }
  }
  for (const remaining of nitnemMap.values()) {
    ordered.push(remaining);
  }
  return ordered;
}
