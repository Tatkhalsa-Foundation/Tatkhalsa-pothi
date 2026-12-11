import type { GranthId } from '../types/pothi';

/**
 * The 29 Banis mapped in tatkhalsa_pothi_lite.sqlite (tk_banis / tk_bani_lines).
 * Gurmukhi text itself is loaded from SQLite at runtime — never bundled here.
 * Display name for tk_bani_id 14 is Japneesan (ਜਪੁਨੀਸਾਣੁ), not "Japji Sahib";
 * the legacy slug 'japji-sahib' is kept only for stored bookmarks/history/URLs.
 */
export interface BaniCatalogEntry {
  tkBaniId: number;
  slug: string;
  nameEnglish: string;
  nameGurmukhi: string;
  category: 'nitnem' | 'additional';
  timeOfDay: string;
  granthSource: GranthId;
  description: string;
  lineCount: number;
}

export const BANI_CATALOG: BaniCatalogEntry[] = [
  { tkBaniId: 14, slug: 'japji-sahib', nameEnglish: 'Japneesan', nameGurmukhi: 'ਜਪੁਨੀਸਾਣੁ', category: 'nitnem', timeOfDay: 'Amrit Vela (Morning)', granthSource: 'sggs', description: 'Foundational morning Baani revealed by Sri Guru Nanak Dev Ji — Mool Mantar, 38 Pauris, and closing Salok.', lineCount: 385 },
  { tkBaniId: 13, slug: 'jaap-sahib', nameEnglish: 'Jaap Sahib', nameGurmukhi: 'ਜਾਪੁ ਸਾਹਿਬ', category: 'nitnem', timeOfDay: 'Amrit Vela (Morning)', granthSource: 'dasam', description: 'Praise of the Formless, Fearless, All-Pervading Akal Purakh by Sri Guru Gobind Singh Ji.', lineCount: 801 },
  { tkBaniId: 29, slug: 'tav-prasad-savaiye', nameEnglish: 'Tav Prasad Savaiye (Sravag Sudh)', nameGurmukhi: 'ਤ੍ਵ ਪ੍ਰਸਾਦਿ ਸਵੱਯੇ', category: 'nitnem', timeOfDay: 'Amrit Vela (Morning)', granthSource: 'dasam', description: 'Savaiye from Akal Ustat affirming that only pure love and devotion reach Akal Purakh.', lineCount: 43 },
  { tkBaniId: 9, slug: 'chaupai-sahib', nameEnglish: 'Benti Chaupai Sahib', nameGurmukhi: 'ਬੇਨਤੀ ਚੌਪਈ ਸਾਹਿਬ', category: 'nitnem', timeOfDay: 'Morning & Evening', granthSource: 'dasam', description: 'Kabiyo Bach Benti Chaupai — prayer for divine protection and spiritual courage.', lineCount: 103 },
  { tkBaniId: 4, slug: 'anand-sahib', nameEnglish: 'Anand Sahib', nameGurmukhi: 'ਅਨੰਦੁ ਸਾਹਿਬ', category: 'nitnem', timeOfDay: 'Morning & Evening', granthSource: 'sggs', description: 'Song of Supreme Spiritual Bliss revealed by Sri Guru Amar Das Ji in Raag Raamkalee.', lineCount: 210 },
  { tkBaniId: 20, slug: 'rehras-sahib', nameEnglish: 'Rehras Sahib', nameGurmukhi: 'ਰਹਰਾਸਿ ਸਾਹਿਬ', category: 'nitnem', timeOfDay: 'Sandhya (Evening)', granthSource: 'sggs', description: 'Evening thanksgiving Baani (T. version in the Pothi database).', lineCount: 420 },
  { tkBaniId: 23, slug: 'kirtan-sohila', nameEnglish: 'Sohila Sahib (Kirtan Sohila)', nameGurmukhi: 'ਸੋਹਿਲਾ ਸਾਹਿਬ', category: 'nitnem', timeOfDay: 'Raat (Bedtime)', granthSource: 'sggs', description: 'Nighttime prayer of five Shabads before sleep.', lineCount: 54 },
  { tkBaniId: 25, slug: 'shabad-hazare', nameEnglish: 'Shabad Hazare', nameGurmukhi: 'ਸ਼ਬਦ ਹਜ਼ਾਰੇ', category: 'nitnem', timeOfDay: 'Morning / Devotional', granthSource: 'sggs', description: 'Deeply devotional Shabads of longing for Guru Darshan.', lineCount: 103 },
  { tkBaniId: 12, slug: 'chandi-di-var-nitnem', nameEnglish: 'Chandi Di Var', nameGurmukhi: 'ਚੰਡੀ ਦੀ ਵਾਰ', category: 'nitnem', timeOfDay: 'Amrit Vela / Puratan Nitnem', granthSource: 'dasam', description: 'Heroic Bir-Ras composition of Sri Guru Gobind Singh Ji.', lineCount: 389 },
  { tkBaniId: 1, slug: 'akal-ustat', nameEnglish: 'Akal Ustat', nameGurmukhi: 'ਅਕਾਲ ਉਸਤਤ', category: 'additional', timeOfDay: 'Amrit Vela', granthSource: 'dasam', description: 'Praise of Akal Purakh from Sri Guru Dasam Granth Sahib Ji.', lineCount: 1100 },
  { tkBaniId: 2, slug: 'alahnia', nameEnglish: 'Alahnia (Songs of Grief)', nameGurmukhi: 'ਅਲਾਹਣੀਆ', category: 'additional', timeOfDay: 'Devotional', granthSource: 'sggs', description: 'Alahnia in Raag Wadhans.', lineCount: 135 },
  { tkBaniId: 3, slug: 'anand-sahib-6-pauris', nameEnglish: 'Anand Sahib (6 Pauris and Salok)', nameGurmukhi: 'ਅਨੰਦੁ ਸਾਹਿਬ (੬ ਪਉੜੀਆਂ ਅਤੇ ਸਲੋਕੁ)', category: 'additional', timeOfDay: 'Morning & Evening', granthSource: 'sggs', description: 'Short Anand Sahib — first 5 Pauris, 40th Pauri and closing Salok.', lineCount: 41 },
  { tkBaniId: 5, slug: 'ardaas-bani', nameEnglish: 'Ardaas', nameGurmukhi: 'ਅਰਦਾਸ', category: 'additional', timeOfDay: 'Daily', granthSource: 'dasam', description: 'Ardaas as mapped in the Pothi database.', lineCount: 27 },
  { tkBaniId: 6, slug: 'aarti-sahib', nameEnglish: 'Aarti', nameGurmukhi: 'ਆਰਤੀ', category: 'additional', timeOfDay: 'Evening', granthSource: 'sggs', description: 'Aarti in Raag Dhanaasaree.', lineCount: 63 },
  { tkBaniId: 7, slug: 'aarti-longer', nameEnglish: 'Aarti (Longer)', nameGurmukhi: 'ਵੱਡੀ ਆਰਤੀ', category: 'additional', timeOfDay: 'Evening', granthSource: 'sggs', description: 'Longer Aarti compilation.', lineCount: 116 },
  { tkBaniId: 8, slug: 'asa-di-var', nameEnglish: 'Asa Ki Var', nameGurmukhi: 'ਆਸਾ ਕੀ ਵਾਰ', category: 'additional', timeOfDay: 'Amrit Vela', granthSource: 'sggs', description: 'Asa Ki Var of Sri Guru Nanak Dev Ji.', lineCount: 732 },
  { tkBaniId: 10, slug: 'barah-maha', nameEnglish: 'Barah Maha', nameGurmukhi: 'ਬਾਰਹ ਮਾਹਾ', category: 'additional', timeOfDay: 'Sangrand / Devotional', granthSource: 'sggs', description: 'Barah Maha Maajh of Sri Guru Arjan Dev Ji.', lineCount: 128 },
  { tkBaniId: 11, slug: 'bavan-akhri', nameEnglish: 'Bavan Akhri', nameGurmukhi: 'ਬਾਵਨ ਅਖਰੀ', category: 'additional', timeOfDay: 'Devotional', granthSource: 'sggs', description: 'Bavan Akhri in Raag Gauri.', lineCount: 689 },
  { tkBaniId: 15, slug: 'laavan', nameEnglish: 'Lavan (Anand Karaj)', nameGurmukhi: 'ਲਾਵਾਂ (ਅਨੰਦ ਕਾਰਜ)', category: 'additional', timeOfDay: 'Anand Karaj', granthSource: 'sggs', description: 'Four Laavan of Sri Guru Ram Das Ji.', lineCount: 25 },
  { tkBaniId: 16, slug: 'mundavani', nameEnglish: 'Paath Bhog (Mundavani)', nameGurmukhi: 'ਮੁੰਦਾਵਣੀ', category: 'additional', timeOfDay: 'Paath Bhog', granthSource: 'sggs', description: 'Mundavani Mahalla 5.', lineCount: 169 },
  { tkBaniId: 17, slug: 'oankaar', nameEnglish: 'Oankaar', nameGurmukhi: 'ਓਅੰਕਾਰੁ', category: 'additional', timeOfDay: 'Devotional', granthSource: 'sggs', description: 'Dakhni Oankaar in Raag Raamkalee.', lineCount: 399 },
  { tkBaniId: 18, slug: 'raag-mala', nameEnglish: 'Paath Bhog (Raag Mala)', nameGurmukhi: 'ਰਾਗਮਾਲਾ', category: 'additional', timeOfDay: 'Paath Bhog', granthSource: 'sggs', description: 'Raag Mala at the close of Sri Guru Granth Sahib Ji.', lineCount: 231 },
  { tkBaniId: 19, slug: 'rehras-sahib-s', nameEnglish: 'Rehras Sahib (S.)', nameGurmukhi: 'ਰਹਰਾਸਿ ਸਾਹਿਬ (ਸ:)', category: 'additional', timeOfDay: 'Sandhya (Evening)', granthSource: 'sggs', description: 'Evening thanksgiving Baani (S. version in the Pothi database).', lineCount: 339 },
  { tkBaniId: 21, slug: 'raamkali-sad', nameEnglish: 'Raamkali Sad', nameGurmukhi: 'ਰਾਮਕਲੀ ਸਦੁ', category: 'additional', timeOfDay: 'Devotional', granthSource: 'sggs', description: 'Raamkali Sad of Baba Sundar Ji.', lineCount: 38 },
  { tkBaniId: 22, slug: 'sidh-gosht', nameEnglish: 'Sidh Gosht', nameGurmukhi: 'ਸਿਧ ਗੋਸਟਿ', category: 'additional', timeOfDay: 'Devotional', granthSource: 'sggs', description: 'Sidh Gosht of Sri Guru Nanak Dev Ji.', lineCount: 406 },
  { tkBaniId: 24, slug: 'shabad-hazare-p10', nameEnglish: 'Shabad Hazare Patshahi 10', nameGurmukhi: 'ਸ਼ਬਦ ਹਜ਼ਾਰੇ ਪਾਤਿਸ਼ਾਹੀ ੧੦', category: 'additional', timeOfDay: 'Morning / Devotional', granthSource: 'dasam', description: 'Shabad Hazare of Sri Guru Gobind Singh Ji.', lineCount: 87 },
  { tkBaniId: 26, slug: 'sukhmani-sahib', nameEnglish: 'Sukhmani Sahib', nameGurmukhi: 'ਸੁਖਮਨੀ ਸਾਹਿਬ', category: 'additional', timeOfDay: 'Amrit Vela', granthSource: 'sggs', description: 'Sukhmani Sahib of Sri Guru Arjan Dev Ji.', lineCount: 2026 },
  { tkBaniId: 27, slug: 'salok-mahalla-9', nameEnglish: 'Salok Mahalla 9', nameGurmukhi: 'ਸਲੋਕ ਮਹਲਾ ੯', category: 'additional', timeOfDay: 'Devotional', granthSource: 'sggs', description: 'Salok Mahalla 9 of Sri Guru Tegh Bahadur Sahib Ji.', lineCount: 117 },
  { tkBaniId: 28, slug: 'tav-prasad-savaiye-deenan', nameEnglish: 'Tav Prasad Savaiye (Deenan Ki)', nameGurmukhi: 'ਤ੍ਵ ਪ੍ਰਸਾਦਿ ਸ੍ਵਯੇ (ਦੀਨਨ ਕੀ)', category: 'additional', timeOfDay: 'Amrit Vela', granthSource: 'dasam', description: 'Tav Prasad Savaiye (Deenan Ki).', lineCount: 43 },
];

export function getBaniCatalogEntry(slug: string): BaniCatalogEntry | null {
  return BANI_CATALOG.find((b) => b.slug === slug) ?? null;
}
