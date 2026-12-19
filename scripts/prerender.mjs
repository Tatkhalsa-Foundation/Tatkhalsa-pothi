import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const distDir = path.resolve(__dirname, '..', 'dist');
const baseHtmlPath = path.join(distDir, 'index.html');

if (!fs.existsSync(baseHtmlPath)) {
  console.error('[prerender] dist/index.html not found. Run vite build first.');
  process.exit(1);
}

const baseHtml = fs.readFileSync(baseHtmlPath, 'utf8');

const ROUTES = [
  {
    path: '/',
    title: 'Tatkhalsa Pothi Sahib – Sundar Gutka, Sehaj Paath & Gurbani Searcher',
    description:
      '100% Free Seva public-domain Unicode Gurmukhi Pothi Sahib, Sundar Gutka across 15 isolated Sampardai Maryadas, Sehaj Paath Reader, Presenter Mode, and self-contained Gurbani Searcher by Tatkhalsa Foundation.',
    canonical: 'https://pothi.tatkhalsa.in/',
    heading: 'Tatkhalsa Pothi Sahib — 15 Sampardai Pothis Vault',
    summary:
      'Read Nitnem Sundar Gutka (beginning with Japneesan) across 15 strictly isolated Sampardai Maryadas, track independent Sehaj Paath across Sri Guru Granth Sahib Ji, Sri Guru Dasam Granth Sahib Ji, and Sri Guru Sarabloh Granth Sahib Ji, and search public-domain Unicode Gurmukhi instantly.',
  },
  {
    path: '/searcher',
    title: 'Gurbani Searcher – First-Letter Gurmukhi & Five Granths | Tatkhalsa Pothi Sahib',
    description:
      'Self-contained client-side Gurbani Searcher supporting Gurmukhi first-letter (Akhar), full-word Gurmukhi, algorithmic Romanized first-letter & phonetic search, and direct Ang jump across all Five Granths.',
    canonical: 'https://pothi.tatkhalsa.in/searcher',
    heading: 'Gurbani Searcher — Five Granth Sources & Nitnem Baanis',
    summary:
      'Search Sri Guru Granth Sahib Ji (SGGSJ), Sri Guru Dasam Granth Sahib Ji (SGDGSJ), Sri Guru Sarabloh Granth Sahib Ji (SGSGSJ), Bhai Gurdas Ji Vaaran, Bhai Nand Lal Ji, and Sundar Gutka Baanis locally from clean public-domain Unicode Gurmukhi.',
  },
  {
    path: '/pothis',
    title: 'Pothi Library & Sundar Gutka – 15 Sampardai Maryadas | Tatkhalsa Pothi Sahib',
    description:
      'Browse 15 isolated Sampardai Pothis, Nitnem, Panj Granthi, Das Granthi, Raag & Author directories, and personal Custom Pothis & foldered bookmarks.',
    canonical: 'https://pothi.tatkhalsa.in/pothis',
    heading: 'Pothi Library — 15 Sampardai Gutkas, Granth Collections & Custom Pothis',
    summary:
      'Explore 15 isolated Sampardai Maryadas, curated Granth collections (Nitnem, Panj Granthi, Das Granthi, Sukhmani Sahib, Asa Di Var, Chandi Di Var, Shastar Naam Mala, Ardaas), Raag and Author directories, and Custom Pothis.',
  },
  {
    path: '/gutka',
    title: 'Sundar Gutka & 15 Sampardai Pothis – Nitnem & Ardaas | Tatkhalsa Pothi Sahib',
    description:
      'Read the 9 Foundational Nitnem Baanis including Japneesan, Sukhmani Sahib, Asa Di Var, Aarti Sahib, and isolated Sampardai Ardaas across 15 Sampardai Maryadas without mixing traditions.',
    canonical: 'https://pothi.tatkhalsa.in/gutka',
    heading: 'Sundar Gutka — 15 Isolated Sampardai Maryadas & Nitnem Baanis',
    summary:
      'Switch cleanly between 15 isolated Sampardai Pothis including Puratan Dal Panth (Buddha Dal), Damdami Taksal, Takht Sri Hazoor Sahib, Patna Sahib, SGPC, Tarna Dal, Bidhi Chand Dal, Nirmala, Udasi, Sevapanthi, Nanaksar, Rara Sahib, AKJ, Mastuana, and Puratan Darbar Sahib Gutka.',
  },
  {
    path: '/reader',
    title: 'Sehaj Paath & Scripture Reader – Larivaar & Unicode Gurmukhi | Tatkhalsa Pothi Sahib',
    description:
      'Distraction-free public-domain Unicode Gurmukhi Scripture Reader with independent per-Granth Sehaj Paath bookmarks, Larivaar continuous script toggle, and in-house Santhya audio support.',
    canonical: 'https://pothi.tatkhalsa.in/reader',
    heading: 'Sehaj Paath & Scripture Reader — Independent Multi-Granth Bookmarks',
    summary:
      'Continue Sehaj Paath independently across Sri Guru Granth Sahib Ji (Ang 1–1430), Sri Guru Dasam Granth Sahib Ji (Ang 1–1428), Sri Guru Sarabloh Granth Sahib Ji (Ang 1–1040), Bhai Gurdas Ji Vaaran, and Bhai Nand Lal Ji in clean Noto Sans Gurmukhi.',
  },
  {
    path: '/sehaj-paath',
    title: 'Sehaj Paath Tracker & Scripture Reader | Tatkhalsa Pothi Sahib',
    description:
      'Read Sehaj Paath across Sri Guru Granth Sahib Ji, Sri Guru Dasam Granth Sahib Ji, and Sri Guru Sarabloh Granth Sahib Ji with local streaks and Ang tracking.',
    canonical: 'https://pothi.tatkhalsa.in/sehaj-paath',
    heading: 'Sehaj Paath Tracker & Scripture Reader',
    summary:
      'Track daily reading streaks, unique Angs read, and completed Sehaj Paaths privately on your device across SGGSJ, SGDGSJ, and SGSGSJ.',
  },
  {
    path: '/simran',
    title: 'Simran & Mala Counter – Gurmantar & Mool Mantar | Tatkhalsa Pothi Sahib',
    description:
      '100% offline Simran and Mala counter with Gurmantar and Mool Mantar modes, 27/54/108 bead presets, haptic feedback, and built-in Tanpura drone with Lock Screen controls.',
    canonical: 'https://pothi.tatkhalsa.in/simran',
    heading: 'Offline Simran & Mala Counter — Gurmantar & Mool Mantar',
    summary:
      'Count Simran locally on your device with 27, 54, or 108 Mala presets, optional vibration haptics, and a built-in offline Tanpura drone with zero tracking.',
  },
  {
    path: '/pothi-present',
    title: 'Gurbani Presenter Mode – Full-Screen Gurdwara Projection | Tatkhalsa Pothi Sahib',
    description:
      'Clean full-screen Unicode Gurmukhi projection mode with multi-tab projector sync, Larivaar and Fullscreen keyboard shortcuts, OBS Overlay mode, and Multi-View Shabad Queue support.',
    canonical: 'https://pothi.tatkhalsa.in/pothi-present',
    heading: 'Tatkhalsa Pothi Sahib — Full-Screen Presenter Mode',
    summary:
      'Project Gurbani Shabads and Nitnem Baanis Tuk-by-Tuk in crisp Unicode Noto Sans Gurmukhi with real-time projector tab sync, OBS lower-third overlay, and keyboard navigation.',
  },
  {
    path: '/settings',
    title: 'Reader Settings & Backup | Tatkhalsa Pothi Sahib',
    description:
      'Customize Noto Sans / Noto Serif Gurmukhi typography, line spacing, Vishraam markers, themes, Keep Screen Awake, and JSON backups.',
    canonical: 'https://pothi.tatkhalsa.in/settings',
    heading: 'Reader Settings, Typography & Local JSON Backup',
    summary:
      'Configure font size, Noto Sans or Noto Serif Gurmukhi, line spacing, theme, active Sampardai tradition, and portable local JSON backups.',
  },
];

function escapeAttr(str) {
  return str.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function injectRouteMetadata(html, route) {
  const safeTitle = escapeAttr(route.title);
  const safeDesc = escapeAttr(route.description);
  const safeCanonical = escapeAttr(route.canonical);

  let out = html
    .replace(/<title>[\s\S]*?<\/title>/i, `<title>${safeTitle}</title>`)
    .replace(
      /<meta\s+name="description"[\s\S]*?\/>/i,
      `<meta name="description" content="${safeDesc}" />`,
    )
    .replace(
      /<link\s+rel="canonical"[\s\S]*?\/>/i,
      `<link rel="canonical" href="${safeCanonical}" />`,
    )
    .replace(
      /<meta\s+property="og:url"[\s\S]*?\/>/i,
      `<meta property="og:url" content="${safeCanonical}" />`,
    )
    .replace(
      /<meta\s+property="og:title"[\s\S]*?\/>/i,
      `<meta property="og:title" content="${safeTitle}" />`,
    )
    .replace(
      /<meta\s+property="og:description"[\s\S]*?\/>/i,
      `<meta property="og:description" content="${safeDesc}" />`,
    )
    .replace(
      /<meta\s+name="twitter:title"[\s\S]*?\/>/i,
      `<meta name="twitter:title" content="${safeTitle}" />`,
    )
    .replace(
      /<meta\s+name="twitter:description"[\s\S]*?\/>/i,
      `<meta name="twitter:description" content="${safeDesc}" />`,
    );

  // Convert Vite-emitted CSS stylesheets to non-blocking preload + onload (with noscript fallback)
  out = out.replace(
    /<link\s+rel="stylesheet"\s+([^>]*href="\/assets\/[^"]+\.css"[^>]*)\/?>/gi,
    (_match, attrs) =>
      `<link rel="preload" as="style" ${attrs} onload="this.onload=null;this.rel='stylesheet'" /><noscript data-prerender="css-fallback"><link rel="stylesheet" ${attrs} /></noscript>`,
  );

  // Preload responsive AVIF hero LCP image right after viewport meta on the home route for earliest discovery
  if (route.path === '/') {
    const assetsDir = path.join(distDir, 'assets');
    if (fs.existsSync(assetsDir)) {
      const files = fs.readdirSync(assetsDir);
      const heroAvif480 = files.find((f) => /^hero_pothi_parchment_480.*\.avif$/i.test(f));
      const heroAvif800 = files.find((f) => /^hero_pothi_parchment_800.*\.avif$/i.test(f));
      if (heroAvif480 && heroAvif800 && !out.includes(heroAvif480)) {
        out = out.replace(
          /(<meta\s+name="viewport"[^>]*\/>)/i,
          `$1\n    <link rel="preload" as="image" type="image/avif" imagesrcset="/assets/${heroAvif480} 480w, /assets/${heroAvif800} 800w" imagesizes="(max-width: 480px) 480px, 800px" fetchpriority="high" />`,
        );
      }
    }
  }

  const crawlerFallback = `
    <noscript data-prerender="crawler">
      <main style="max-width:720px;margin:2rem auto;padding:1.5rem;font-family:system-ui,sans-serif;line-height:1.6;">
        <h1>${escapeAttr(route.heading)}</h1>
        <p>${escapeAttr(route.summary)}</p>
        <p lang="pa">ੴ ਸਤਿ ਨਾਮੁ ਕਰਤਾ ਪੁਰਖੁ ਨਿਰਭਉ ਨਿਰਵੈਰੁ ਅਕਾਲ ਮੂਰਤਿ ਅਜੂਨੀ ਸੈਭੰ ਗੁਰ ਪ੍ਰਸਾਦਿ ॥</p>
        <nav aria-label="Tatkhalsa Pothi Sahib Sections">
          <a href="/">Home</a> ·
          <a href="/pothis">Pothis</a> ·
          <a href="/searcher">Search</a> ·
          <a href="/sehaj-paath">Paath</a> ·
          <a href="/simran">Simran</a> ·
          <a href="/pothi-present">Presenter</a> ·
          <a href="/settings">Settings</a>
        </nav>
      </main>
    </noscript>`;

  out = out.replace(/<noscript\s+data-prerender="crawler">[\s\S]*?<\/noscript>/gi, '');
  out = out.replace('<div id="root"></div>', `<div id="root"></div>${crawlerFallback}`);
  return out;
}

for (const route of ROUTES) {
  const rendered = injectRouteMetadata(baseHtml, route);
  if (route.path === '/') {
    fs.writeFileSync(baseHtmlPath, rendered, 'utf8');
  } else {
    const dir = path.join(distDir, route.path.replace(/^\/+/, ''));
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'index.html'), rendered, 'utf8');
  }
}

console.log(`[prerender] Generated crawlable HTML metadata for ${ROUTES.length} routes.`);
