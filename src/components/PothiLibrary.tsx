import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Check,
  FolderOpen,
  Layers,
  Plus,
  ScrollText,
  Search,
  Trash2,
} from 'lucide-react';
import { BANI_CATALOG } from '../data/baniCatalog';
import { GRANTH_CATALOG } from '../data/gurbaniCorpus';
import type {
  BaaniCollection,
  BookmarkItem,
  CustomPothi,
  CustomPothiItem,
  GranthId,
  QueueItem,
  ReaderSettings,
  SampardaiPothi,
} from '../types/pothi';
import {
  type AuthorCatalogEntry,
  type RaagCatalogEntry,
  pothiCorpusClient,
} from '../utils/pothiCorpusClient';
import { SundarGutka } from './SundarGutka';

type LibraryTab = 'sampardai' | 'collections' | 'raags-authors' | 'custom-bookmarks';

interface PothiLibraryProps {
  activePothiId: string;
  onSelectPothi: (pothiId: string) => void;
  onOpenBaani: (baaniId: string, pothiId?: string) => void;
  onOpenArdaas: (pothiId: string) => void;
  onOpenAng: (granth: GranthId, ang: number) => void;
  onEnqueueBaani: (baani: BaaniCollection, pothi: SampardaiPothi) => void;
  onEnqueueCustomItem: (item: CustomPothiItem) => void;
  queue: QueueItem[];
  bookmarks: BookmarkItem[];
  onRemoveBookmark: (id: string) => void;
  onOpenBookmark: (bookmark: BookmarkItem) => void;
  onSetBookmarkFolder: (id: string, folder: string) => void;
  customPothis: CustomPothi[];
  onSaveCustomPothi: (pothi: CustomPothi) => void;
  onDeleteCustomPothi: (id: string) => void;
  settings: ReaderSettings;
}

interface CuratedTopicCollection {
  id: string;
  titleGurmukhi: string;
  titleEnglish: string;
  subtitle: string;
  description: string;
  action:
    | { kind: 'baani'; baaniId: string }
    | { kind: 'ang'; granth: GranthId; ang: number }
    | { kind: 'ardaas' };
  includedBaaniSlugs?: string[];
}

const CURATED_COLLECTIONS: CuratedTopicCollection[] = [
  {
    id: 'col-nitnem',
    titleGurmukhi: 'ਨਿਤਨੇਮ ਗੁਟਕਾ',
    titleEnglish: 'Nitnem',
    subtitle: 'Amrit Vela, Sandhya & Raat Daily Prayers',
    description: 'Japneesan (ਜਪੁਨੀਸਾਣੁ), Jaap Sahib, Tav Prasad Savaiye, Chaupai Sahib, Anand Sahib, Rehras Sahib, and Kirtan Sohila.',
    action: { kind: 'baani', baaniId: 'japji-sahib' },
    includedBaaniSlugs: [
      'japji-sahib',
      'jaap-sahib',
      'tav-prasad-savaiye',
      'chaupai-sahib',
      'anand-sahib',
      'rehras-sahib',
      'kirtan-sohila',
    ],
  },
  {
    id: 'col-panj-granthi',
    titleGurmukhi: 'ਪੰਜ ਗ੍ਰੰਥੀ',
    titleEnglish: 'Panj Granthi',
    subtitle: 'Classical Anthology from Sri Guru Granth Sahib Ji',
    description: 'Essential Gurmat Banis for daily Vichar including Sukhmani Sahib, Asa Ki Var, Bavan Akhri, Oankaar, and Sidh Gosht.',
    action: { kind: 'baani', baaniId: 'sukhmani-sahib' },
    includedBaaniSlugs: ['sukhmani-sahib', 'asa-di-var', 'bavan-akhri', 'oankaar', 'sidh-gosht'],
  },
  {
    id: 'col-das-granthi',
    titleGurmukhi: 'ਦਸ ਗ੍ਰੰਥੀ',
    titleEnglish: 'Das Granthi',
    subtitle: 'Sri Guru Dasam Granth Sahib Ji Pothi Selection',
    description: 'Jaap Sahib, Akal Ustat, Benti Chaupai, Chandi Di Var, Shabad Hazare Patshahi 10, and Tav Prasad Savaiye.',
    action: { kind: 'baani', baaniId: 'jaap-sahib' },
    includedBaaniSlugs: [
      'jaap-sahib',
      'akal-ustat',
      'chaupai-sahib',
      'chandi-di-var-nitnem',
      'shabad-hazare-p10',
      'tav-prasad-savaiye-deenan',
    ],
  },
  {
    id: 'col-sukhmani',
    titleGurmukhi: 'ਸੁਖਮਨੀ ਸਾਹਿਬ',
    titleEnglish: 'Sukhmani Sahib',
    subtitle: 'Sri Guru Arjan Dev Ji · Raag Gauri (Ang 262)',
    description: '24 Ashtpadis celebrating peace of mind, Naam Simran, Brahmgyani virtue, and divine shelter.',
    action: { kind: 'baani', baaniId: 'sukhmani-sahib' },
  },
  {
    id: 'col-asa-di-var',
    titleGurmukhi: 'ਆਸਾ ਕੀ ਵਾਰ',
    titleEnglish: 'Asa Di Var',
    subtitle: 'Sri Guru Nanak Dev Ji · 24 Pauris & Saloks (Ang 462)',
    description: 'Morning Kirtan Vaar illuminating truthful living, equality, and Gurmat discipline.',
    action: { kind: 'baani', baaniId: 'asa-di-var' },
  },
  {
    id: 'col-chandi-di-var',
    titleGurmukhi: 'ਚੰਡੀ ਦੀ ਵਾਰ',
    titleEnglish: 'Chandi Di Var',
    subtitle: 'Sri Guru Gobind Singh Ji · SGDGSJ (Ang 119)',
    description: 'Vaar Sri Bhagauti Ji Ki — inspiring Bir-Ras heroism opening with Pritham Bhagauti Simar Kai.',
    action: { kind: 'baani', baaniId: 'chandi-di-var-nitnem' },
  },
  {
    id: 'col-shastar-naam-mala',
    titleGurmukhi: 'ਸ਼ਸਤ੍ਰ ਨਾਮ ਮਾਲਾ ਪੁਰਾਣ',
    titleEnglish: 'Shastar Naam Mala',
    subtitle: 'Sri Guru Gobind Singh Ji · SGDGSJ (Ang 717)',
    description: 'Classical Khalsa poetic invocation honoring Shastars and righteous defense.',
    action: { kind: 'ang', granth: 'dasam', ang: 717 },
  },
  {
    id: 'col-ardaas',
    titleGurmukhi: 'ਅਰਦਾਸ',
    titleEnglish: 'Ardaas',
    subtitle: 'Isolated Sampardai & Panthic Prayer',
    description: 'Read the active Sampardai Ardaas in isolation or open the standalone Ardaas text from the Pothi database.',
    action: { kind: 'ardaas' },
    includedBaaniSlugs: ['ardaas-bani'],
  },
];

const FOLDER_SUGGESTIONS = ['Nitnem', 'Daily Study', 'Kirtan', 'Santhya'];

export const PothiLibrary: React.FC<PothiLibraryProps> = ({
  activePothiId,
  onSelectPothi,
  onOpenBaani,
  onOpenArdaas,
  onOpenAng,
  onEnqueueBaani,
  onEnqueueCustomItem,
  queue,
  bookmarks,
  onRemoveBookmark,
  onOpenBookmark,
  onSetBookmarkFolder,
  customPothis,
  onSaveCustomPothi,
  onDeleteCustomPothi,
  settings,
}) => {
  const [activeTab, setActiveTab] = useState<LibraryTab>('sampardai');

  // Raag & Author directory state
  const [raags, setRaags] = useState<RaagCatalogEntry[]>([]);
  const [authors, setAuthors] = useState<AuthorCatalogEntry[]>([]);
  const [metaView, setMetaView] = useState<'raags' | 'authors'>('raags');
  const [metaFilter, setMetaFilter] = useState('');

  // Custom Pothi builder state
  const [builderOpen, setBuilderOpen] = useState(false);
  const [newPothiName, setNewPothiName] = useState('');
  const [newPothiDesc, setNewPothiDesc] = useState('');
  const [selectedSlugs, setSelectedSlugs] = useState<string[]>(['japji-sahib', 'rehras-sahib']);
  const [folderFilter, setFolderFilter] = useState<string>('all');

  useEffect(() => {
    let cancelled = false;
    void pothiCorpusClient.getCatalogMeta().then((meta) => {
      if (cancelled) return;
      setRaags(meta.raags);
      setAuthors(meta.authors);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const gurmukhiFontClass =
    settings.fontFamily === 'Noto Serif Gurmukhi'
      ? 'font-gurmukhi-serif'
      : 'font-gurmukhi-noto';

  const filteredRaags = useMemo(() => {
    const q = metaFilter.trim().toLowerCase();
    if (!q) return raags;
    return raags.filter(
      (r) =>
        r.nameEnglish.toLowerCase().includes(q) ||
        r.nameGurmukhi.toLowerCase().includes(q),
    );
  }, [raags, metaFilter]);

  const filteredAuthors = useMemo(() => {
    const q = metaFilter.trim().toLowerCase();
    if (!q) return authors;
    return authors.filter(
      (a) =>
        a.nameEnglish.toLowerCase().includes(q) ||
        a.nameGurmukhi.toLowerCase().includes(q) ||
        a.category.toLowerCase().includes(q),
    );
  }, [authors, metaFilter]);

  const availableFolders = useMemo(() => {
    const set = new Set<string>(FOLDER_SUGGESTIONS);
    bookmarks.forEach((b) => {
      if (b.folder) set.add(b.folder);
    });
    return Array.from(set);
  }, [bookmarks]);

  const filteredBookmarks = useMemo(() => {
    if (folderFilter === 'all') return bookmarks;
    if (folderFilter === 'unfiled') return bookmarks.filter((b) => !b.folder);
    return bookmarks.filter((b) => b.folder === folderFilter);
  }, [bookmarks, folderFilter]);

  const handleCreateCustomPothi = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = newPothiName.trim();
    if (!trimmedName || selectedSlugs.length === 0) return;
    const now = Date.now();
    const items: CustomPothiItem[] = selectedSlugs
      .map((slug) => BANI_CATALOG.find((b) => b.slug === slug))
      .filter((b): b is NonNullable<typeof b> => Boolean(b))
      .map((b) => ({
        id: `baani:${b.slug}`,
        kind: 'baani',
        titleGurmukhi: b.nameGurmukhi,
        titleEnglish: b.nameEnglish,
        subtitle: `${GRANTH_CATALOG[b.granthSource].shortName} · ${b.timeOfDay}`,
        granth: b.granthSource,
        baaniId: b.slug,
      }));

    onSaveCustomPothi({
      id: `custom-pothi-${now}`,
      name: trimmedName,
      description: newPothiDesc.trim() || `${items.length} selected Banis`,
      items,
      createdAt: now,
      updatedAt: now,
    });
    setNewPothiName('');
    setNewPothiDesc('');
    setBuilderOpen(false);
  };

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-6 md:py-10 space-y-6">
      {/* Library Header & 4 Segmented Sub-Tabs */}
      <header className="space-y-4">
        <div>
          <p className="text-xs font-medium tracking-wider uppercase text-[var(--accent-gold)]">
            Tatkhalsa Pothi Library
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[var(--ink-primary)] mt-1">
            Pothis &amp; Sundar Gutka
          </h1>
        </div>

        <div
          role="tablist"
          aria-label="Pothi Library sections"
          className="flex flex-nowrap items-center gap-1.5 overflow-x-auto pb-1"
        >
          {(
            [
              { id: 'sampardai', label: 'Sampardai Gutkas (15)' },
              { id: 'collections', label: 'Granth & Topic Pothis' },
              { id: 'raags-authors', label: 'Raag & Author Pothis' },
              { id: 'custom-bookmarks', label: 'My Custom Pothis & Bookmarks' },
            ] as Array<{ id: LibraryTab; label: string }>
          ).map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                data-testid={`pothi-tab-${tab.id}`}
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={`rounded-lg px-4 py-2 text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer min-h-[40px] ${
                  active
                    ? 'bg-[var(--accent-navy)] text-white dark:text-[#0B1220]'
                    : 'border pothi-divider bg-[var(--surface-card)] text-[var(--ink-secondary)] hover:border-[var(--accent-gold)] hover:text-[var(--ink-primary)]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </header>

      {/* TAB 1: Sampardai Gutkas (15) */}
      {activeTab === 'sampardai' && (
        <SundarGutka
          embedded
          activePothiId={activePothiId}
          onSelectPothi={onSelectPothi}
          onOpenBaani={onOpenBaani}
          onOpenArdaas={onOpenArdaas}
          onEnqueueBaani={onEnqueueBaani}
          queue={queue}
        />
      )}

      {/* TAB 2: Granth & Topic Pothis */}
      {activeTab === 'collections' && (
        <section aria-label="Curated Granth and Topic Pothis" className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {CURATED_COLLECTIONS.map((col) => (
            <article
              key={col.id}
              className="rounded-2xl border pothi-divider pothi-surface p-6 flex flex-col justify-between gap-4"
            >
              <div className="space-y-2">
                <p className="text-xs text-[var(--ink-muted)]">{col.subtitle}</p>
                <p
                  lang="pa"
                  className={`${gurmukhiFontClass} text-2xl font-semibold text-[var(--ink-primary)]`}
                >
                  {col.titleGurmukhi}
                </p>
                <h2 className="font-display text-lg font-semibold text-[var(--ink-secondary)]">
                  {col.titleEnglish}
                </h2>
                <p className="text-xs leading-relaxed text-[var(--ink-muted)]">
                  {col.description}
                </p>

                {col.includedBaaniSlugs && (
                  <div className="flex flex-wrap gap-1.5 pt-2">
                    {col.includedBaaniSlugs.map((slug) => {
                      const entry = BANI_CATALOG.find((b) => b.slug === slug);
                      if (!entry) return null;
                      return (
                        <button
                          key={slug}
                          type="button"
                          onClick={() => onOpenBaani(slug, activePothiId)}
                          className="rounded-md border pothi-divider bg-[var(--surface-subtle)] px-2.5 py-1 text-[11px] font-medium text-[var(--ink-primary)] hover:border-[var(--accent-gold)] cursor-pointer"
                        >
                          {entry.nameEnglish}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="pt-3 border-t pothi-divider flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    if (col.action.kind === 'baani') {
                      onOpenBaani(col.action.baaniId, activePothiId);
                    } else if (col.action.kind === 'ang') {
                      onOpenAng(col.action.granth, col.action.ang);
                    } else {
                      onOpenArdaas(activePothiId);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent-navy)] px-4 py-2 text-xs font-medium text-white dark:text-[#0B1220] hover:bg-[var(--accent-navy-hover)] cursor-pointer min-h-[38px]"
                >
                  Open {col.titleEnglish}
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </article>
          ))}
        </section>
      )}

      {/* TAB 3: Raag & Author Pothis */}
      {activeTab === 'raags-authors' && (
        <section aria-label="Raag and Author Directory" className="space-y-5">
          <div className="rounded-2xl border pothi-divider pothi-surface p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="inline-flex items-center rounded-lg border pothi-divider bg-[var(--surface-subtle)] p-1 self-start">
              <button
                type="button"
                aria-pressed={metaView === 'raags'}
                onClick={() => setMetaView('raags')}
                className={`rounded-md px-3.5 py-1.5 text-xs font-medium cursor-pointer min-h-[36px] ${
                  metaView === 'raags'
                    ? 'bg-[var(--surface-card)] text-[var(--ink-primary)] shadow-xs'
                    : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
                }`}
              >
                Raags &amp; Sections ({raags.length})
              </button>
              <button
                type="button"
                aria-pressed={metaView === 'authors'}
                onClick={() => setMetaView('authors')}
                className={`rounded-md px-3.5 py-1.5 text-xs font-medium cursor-pointer min-h-[36px] ${
                  metaView === 'authors'
                    ? 'bg-[var(--surface-card)] text-[var(--ink-primary)] shadow-xs'
                    : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
                }`}
              >
                Authors &amp; Poets ({authors.length})
              </button>
            </div>

            <div className="relative flex-1 max-w-sm">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--ink-muted)]"
                aria-hidden="true"
              />
              <label htmlFor="raag-author-filter" className="sr-only">
                Filter Raags and Authors
              </label>
              <input
                id="raag-author-filter"
                type="text"
                value={metaFilter}
                onChange={(e) => setMetaFilter(e.target.value)}
                placeholder={metaView === 'raags' ? 'Filter Raag or section...' : 'Filter Guru, Bhagat, Bhatt...'}
                className="w-full rounded-lg border pothi-divider bg-[var(--surface-canvas)] pl-9 pr-3 py-2 text-xs text-[var(--ink-primary)] min-h-[38px]"
              />
            </div>
          </div>

          {metaView === 'raags' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {filteredRaags.map((raag) => (
                <button
                  key={raag.id}
                  type="button"
                  onClick={() => onOpenAng(raag.granth, raag.startAng ?? 1)}
                  className="rounded-xl border pothi-divider pothi-surface p-4 text-left hover:border-[var(--accent-gold)] cursor-pointer space-y-1.5"
                >
                  <p className="text-[11px] font-mono-nums text-[var(--ink-muted)]">
                    {GRANTH_CATALOG[raag.granth].shortName}
                    {raag.startAng ? ` · Ang ${raag.startAng}${raag.endAng && raag.endAng !== raag.startAng ? `–${raag.endAng}` : ''}` : ''}
                  </p>
                  <p
                    lang="pa"
                    className={`${gurmukhiFontClass} text-lg font-medium text-[var(--ink-primary)]`}
                  >
                    {raag.nameGurmukhi}
                  </p>
                  <p className="text-xs font-medium text-[var(--ink-secondary)]">
                    {raag.nameEnglish}
                  </p>
                </button>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {filteredAuthors.map((auth) => (
                <button
                  key={auth.id}
                  type="button"
                  onClick={() => onOpenAng(auth.granth, auth.sampleAng)}
                  className="rounded-xl border pothi-divider pothi-surface p-4 text-left hover:border-[var(--accent-gold)] cursor-pointer space-y-1.5"
                >
                  <p className="text-[11px] text-[var(--accent-gold)] font-medium">
                    {auth.category} · {GRANTH_CATALOG[auth.granth].shortName}
                  </p>
                  <p
                    lang="pa"
                    className={`${gurmukhiFontClass} text-lg font-medium text-[var(--ink-primary)]`}
                  >
                    {auth.nameGurmukhi}
                  </p>
                  <p className="text-xs font-medium text-[var(--ink-secondary)]">
                    {auth.nameEnglish}
                  </p>
                </button>
              ))}
            </div>
          )}
        </section>
      )}

      {/* TAB 4: My Custom Pothis & Foldered Bookmarks */}
      {activeTab === 'custom-bookmarks' && (
        <div className="space-y-8">
          {/* Custom Pothi Builder Section */}
          <section aria-labelledby="custom-pothis-heading" className="rounded-2xl border pothi-divider pothi-surface p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2
                  id="custom-pothis-heading"
                  className="font-display text-xl font-semibold text-[var(--ink-primary)]"
                >
                  My Custom Pothis ({customPothis.length})
                </h2>
                <p className="text-xs text-[var(--ink-muted)] mt-0.5">
                  Combine any Nitnem or Granth Banis into your personal local Pothi collection.
                </p>
              </div>
              <button
                type="button"
                data-testid="create-custom-pothi-btn"
                onClick={() => setBuilderOpen((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent-navy)] px-4 py-2 text-xs font-medium text-white dark:text-[#0B1220] hover:bg-[var(--accent-navy-hover)] cursor-pointer min-h-[40px]"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                {builderOpen ? 'Close Builder' : 'Create Custom Pothi'}
              </button>
            </div>

            {builderOpen && (
              <form
                onSubmit={handleCreateCustomPothi}
                data-testid="custom-pothi-builder-form"
                className="rounded-xl border pothi-divider bg-[var(--surface-subtle)] p-4 sm:p-5 space-y-4"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="custom-pothi-name" className="block text-xs font-medium text-[var(--ink-primary)] mb-1">
                      Custom Pothi Name
                    </label>
                    <input
                      id="custom-pothi-name"
                      type="text"
                      required
                      value={newPothiName}
                      onChange={(e) => setNewPothiName(e.target.value)}
                      placeholder="e.g. Morning Santhya Gutka"
                      className="w-full rounded-lg border pothi-divider bg-[var(--surface-card)] px-3 py-2 text-xs text-[var(--ink-primary)] min-h-[38px]"
                    />
                  </div>
                  <div>
                    <label htmlFor="custom-pothi-desc" className="block text-xs font-medium text-[var(--ink-primary)] mb-1">
                      Note (optional)
                    </label>
                    <input
                      id="custom-pothi-desc"
                      type="text"
                      value={newPothiDesc}
                      onChange={(e) => setNewPothiDesc(e.target.value)}
                      placeholder="Personal reading order"
                      className="w-full rounded-lg border pothi-divider bg-[var(--surface-card)] px-3 py-2 text-xs text-[var(--ink-primary)] min-h-[38px]"
                    />
                  </div>
                </div>

                <div>
                  <p className="text-xs font-medium text-[var(--ink-primary)] mb-2">
                    Select Banis to include ({selectedSlugs.length} selected):
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5 max-h-56 overflow-y-auto p-1">
                    {BANI_CATALOG.map((b) => {
                      const checked = selectedSlugs.includes(b.slug);
                      return (
                        <button
                          key={b.slug}
                          type="button"
                          aria-pressed={checked}
                          onClick={() =>
                            setSelectedSlugs((prev) =>
                              prev.includes(b.slug)
                                ? prev.filter((s) => s !== b.slug)
                                : [...prev, b.slug],
                            )
                          }
                          className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left text-xs cursor-pointer ${
                            checked
                              ? 'border-[var(--accent-gold)] bg-[var(--accent-gold-soft)]/70 text-[var(--ink-primary)] font-medium'
                              : 'pothi-divider bg-[var(--surface-card)] text-[var(--ink-secondary)]'
                          }`}
                        >
                          <span className="truncate">{b.nameEnglish}</span>
                          {checked && <Check className="h-3.5 w-3.5 text-[var(--accent-gold)] shrink-0" aria-hidden="true" />}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setBuilderOpen(false)}
                    className="rounded-lg border pothi-divider px-4 py-2 text-xs font-medium text-[var(--ink-secondary)] cursor-pointer min-h-[38px]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={!newPothiName.trim() || selectedSlugs.length === 0}
                    className="rounded-lg bg-[var(--accent-navy)] px-4 py-2 text-xs font-medium text-white dark:text-[#0B1220] disabled:opacity-40 cursor-pointer min-h-[38px]"
                  >
                    Save Custom Pothi
                  </button>
                </div>
              </form>
            )}

            {customPothis.length === 0 ? (
              <p className="text-xs text-[var(--ink-muted)] py-3">
                No custom Pothis created yet. Click “Create Custom Pothi” to build your own ordered Nitnem or study compilation.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {customPothis.map((cp) => (
                  <article
                    key={cp.id}
                    className="rounded-xl border pothi-divider bg-[var(--surface-canvas)] p-4 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="font-display text-base font-semibold text-[var(--ink-primary)]">
                          {cp.name}
                        </h3>
                        <p className="text-xs text-[var(--ink-muted)]">{cp.description}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onDeleteCustomPothi(cp.id)}
                        aria-label={`Delete custom Pothi ${cp.name}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[var(--ink-muted)] hover:text-red-600 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {cp.items.map((item) => (
                        <div key={item.id} className="inline-flex items-center gap-1 rounded-md border pothi-divider bg-[var(--surface-card)] px-2.5 py-1 text-xs">
                          <button
                            type="button"
                            onClick={() => {
                              if (item.baaniId) onOpenBaani(item.baaniId, activePothiId);
                              else if (item.ang) onOpenAng(item.granth, item.ang);
                            }}
                            className="inline-flex items-center gap-1 font-medium text-[var(--ink-primary)] hover:text-[var(--accent-gold)] cursor-pointer"
                          >
                            <ScrollText className="h-3 w-3 text-[var(--accent-gold)]" aria-hidden="true" />
                            {item.titleEnglish}
                          </button>
                          <button
                            type="button"
                            onClick={() => onEnqueueCustomItem(item)}
                            aria-label={`Add ${item.titleEnglish} to queue`}
                            className="ml-1 text-[var(--ink-muted)] hover:text-[var(--accent-gold)] cursor-pointer"
                          >
                            <Layers className="h-3 w-3" aria-hidden="true" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>

          {/* Foldered Bookmarks Section */}
          <section aria-labelledby="foldered-bookmarks-heading" className="rounded-2xl border pothi-divider pothi-surface p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2
                  id="foldered-bookmarks-heading"
                  className="font-display text-xl font-semibold text-[var(--ink-primary)]"
                >
                  Saved Bookmarks ({bookmarks.length})
                </h2>
                <p className="text-xs text-[var(--ink-muted)] mt-0.5">
                  Organize your pinned Angs, Shabads, and Banis into personal folders.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setFolderFilter('all')}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer ${
                    folderFilter === 'all'
                      ? 'bg-[var(--accent-navy)] text-white dark:text-[#0B1220]'
                      : 'bg-[var(--surface-subtle)] text-[var(--ink-secondary)]'
                  }`}
                >
                  All
                </button>
                {availableFolders.map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setFolderFilter(f)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer ${
                      folderFilter === f
                        ? 'bg-[var(--accent-navy)] text-white dark:text-[#0B1220]'
                        : 'bg-[var(--surface-subtle)] text-[var(--ink-secondary)]'
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>
            </div>

            {filteredBookmarks.length === 0 ? (
              <p className="text-xs text-[var(--ink-muted)] py-4">
                No bookmarks in this folder yet.
              </p>
            ) : (
              <div className="divide-y pothi-divider">
                {filteredBookmarks.map((bm) => (
                  <div
                    key={bm.id}
                    className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <button
                      type="button"
                      onClick={() => onOpenBookmark(bm)}
                      className="text-left flex-1 min-w-0 cursor-pointer"
                    >
                      <p
                        lang="pa"
                        className={`${gurmukhiFontClass} text-lg font-medium text-[var(--ink-primary)] truncate`}
                      >
                        {bm.titleGurmukhi}
                      </p>
                      <p className="text-xs text-[var(--ink-muted)] truncate">
                        {bm.titleEnglish} · {bm.subtitle}
                      </p>
                    </button>

                    <div className="flex items-center gap-2 shrink-0">
                      <label htmlFor={`bm-folder-${bm.id}`} className="sr-only">
                        Bookmark folder
                      </label>
                      <div className="inline-flex items-center gap-1 rounded-lg border pothi-divider bg-[var(--surface-subtle)] px-2 py-1">
                        <FolderOpen className="h-3.5 w-3.5 text-[var(--accent-gold)]" aria-hidden="true" />
                        <select
                          id={`bm-folder-${bm.id}`}
                          value={bm.folder ?? ''}
                          onChange={(e) => onSetBookmarkFolder(bm.id, e.target.value)}
                          className="bg-transparent text-xs text-[var(--ink-primary)] focus:outline-none cursor-pointer"
                        >
                          <option value="">Unfiled</option>
                          {availableFolders.map((f) => (
                            <option key={f} value={f} className="text-slate-900">
                              {f}
                            </option>
                          ))}
                        </select>
                      </div>

                      <button
                        type="button"
                        onClick={() => onOpenBookmark(bm)}
                        className="inline-flex items-center gap-1 rounded-lg border pothi-divider px-3 py-1.5 text-xs font-medium text-[var(--ink-primary)] hover:border-[var(--accent-gold)] cursor-pointer min-h-[34px]"
                      >
                        <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                        Open
                      </button>

                      <button
                        type="button"
                        onClick={() => onRemoveBookmark(bm.id)}
                        aria-label={`Remove bookmark ${bm.titleEnglish}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[var(--ink-muted)] hover:text-red-600 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
};
