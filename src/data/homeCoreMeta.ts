import type { GranthId } from '../types/pothi';

export interface HomeNitnemSummary {
  id: string;
  nameGurmukhi: string;
  nameEnglish: string;
  timeOfDay: string;
  granthSource: GranthId;
}

export interface HomePothiCoreSummary {
  id: string;
  name: string;
  nitnemOrder: readonly string[];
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

const ORDER_DAL_PANTH = [
  'japji-sahib',
  'jaap-sahib',
  'tav-prasad-savaiye',
  'chaupai-sahib',
  'anand-sahib',
  'chandi-di-var-nitnem',
  'shabad-hazare',
  'rehras-sahib',
  'kirtan-sohila',
] as const;

const ORDER_STANDARD = [
  'japji-sahib',
  'jaap-sahib',
  'tav-prasad-savaiye',
  'chaupai-sahib',
  'anand-sahib',
  'rehras-sahib',
  'kirtan-sohila',
  'shabad-hazare',
  'chandi-di-var-nitnem',
] as const;

const ORDER_AKJ = [
  'japji-sahib',
  'jaap-sahib',
  'tav-prasad-savaiye',
  'chaupai-sahib',
  'anand-sahib',
  'shabad-hazare',
  'rehras-sahib',
  'kirtan-sohila',
  'chandi-di-var-nitnem',
] as const;

const ORDER_HAZURI_DARBAR = [
  'japji-sahib',
  'shabad-hazare',
  'jaap-sahib',
  'tav-prasad-savaiye',
  'chaupai-sahib',
  'anand-sahib',
  'rehras-sahib',
  'kirtan-sohila',
  'chandi-di-var-nitnem',
] as const;

export const HOME_POTHI_CORE: HomePothiCoreSummary[] = [
  { id: 'buddha-dal', name: 'Puratan Dal Panth (Buddha Dal)', nitnemOrder: ORDER_DAL_PANTH },
  { id: 'damdami-taksal', name: 'Damdami Taksal (Bhindran Mehta)', nitnemOrder: ORDER_STANDARD },
  { id: 'hazoor-sahib', name: 'Takht Sachkhand Sri Hazoor Sahib', nitnemOrder: ORDER_DAL_PANTH },
  { id: 'patna-sahib', name: 'Takht Sri Harimandir Ji Patna Sahib', nitnemOrder: ORDER_STANDARD },
  { id: 'sgpc-maryada', name: 'SGPC (Sikh Rehat Maryada)', nitnemOrder: ORDER_STANDARD },
  { id: 'tarna-dal', name: 'Tarna Dal (Harian Velan / Baba Bakala)', nitnemOrder: ORDER_DAL_PANTH },
  { id: 'bidhi-chand-dal', name: 'Bidhi Chand Samparda (Sur Singh Dal)', nitnemOrder: ORDER_DAL_PANTH },
  { id: 'nirmala-samparda', name: 'Nirmala Samparda (Kankhal Puratan Pothi)', nitnemOrder: ORDER_STANDARD },
  { id: 'udasi-samparda', name: 'Udasi Samparda (Baba Sri Chand Ji Gutka)', nitnemOrder: ORDER_STANDARD },
  { id: 'sevapanthi-samparda', name: 'Sevapanthi Samparda (Bhai Kanhaiya Ji)', nitnemOrder: ORDER_STANDARD },
  { id: 'nanaksar-samparda', name: 'Nanaksar Samparda (Kaleran Maryada)', nitnemOrder: ORDER_STANDARD },
  { id: 'rara-sahib', name: 'Rara Sahib Samparda (Karamsar)', nitnemOrder: ORDER_STANDARD },
  { id: 'akj-maryada', name: 'Akhand Kirtani Jatha (AKJ)', nitnemOrder: ORDER_AKJ },
  { id: 'hoti-mardan-mastuana', name: 'Hoti Mardan / Mastuana Maryada', nitnemOrder: ORDER_STANDARD },
  { id: 'puratan-hazuri-darbar', name: 'Puratan Darbar Sahib Hazuri Gutka', nitnemOrder: ORDER_HAZURI_DARBAR },
];

export function getHomePothiCoreById(pothiId: string): HomePothiCoreSummary {
  return HOME_POTHI_CORE.find((p) => p.id === pothiId) ?? HOME_POTHI_CORE[0];
}

export function getOrderedHomeNitnemForPothi(pothiId: string): HomeNitnemSummary[] {
  const pothi = getHomePothiCoreById(pothiId);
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
