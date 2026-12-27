import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type Request, type Response } from 'express';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

async function startServer(): Promise<void> {
  const app = express();
  app.disable('x-powered-by');

  app.use((_req: Request, res: Response, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(self)');
    if (IS_PROD) {
      res.setHeader(
        'Content-Security-Policy',
        "default-src 'self'; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' blob: https://static.cloudflareinsights.com https://challenges.cloudflare.com; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' data: https://fonts.gstatic.com; img-src 'self' data: blob:; media-src 'self' blob:; connect-src 'self' data: blob: https://fonts.googleapis.com https://fonts.gstatic.com https://cloudflareinsights.com; worker-src 'self' blob:; child-src 'self' blob:; frame-src 'self' blob: https://challenges.cloudflare.com; manifest-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'self'; upgrade-insecure-requests",
      );
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains; preload');
      res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    }
    next();
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      status: 'ok',
      service: 'tatkhalsa-pothi-sahib',
    });
  });

  // Consolidate legacy /pothi paths cleanly to root
  app.use((req: Request, res: Response, next) => {
    if (req.path === '/pothi' || req.path.startsWith('/pothi/')) {
      const target = req.path.replace(/^\/pothi\/?/, '/') || '/';
      res.redirect(301, target);
      return;
    }
    next();
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    const allowedPrerenderRoutes = new Set([
      'pothis',
      'searcher',
      'gurbani',
      'gutka',
      'reader',
      'sehaj-paath',
      'simran',
      'pothi-present',
      'settings',
    ]);

    app.use(
      '/assets',
      express.static(path.join(distDir, 'assets'), {
        maxAge: '1y',
        immutable: true,
        fallthrough: false,
      }),
    );

    app.use((req: Request, res: Response, next) => {
      if ((req.method !== 'GET' && req.method !== 'HEAD') || req.path.startsWith('/api/')) {
        next();
        return;
      }
      if (req.path.startsWith('/data/')) {
        next();
        return;
      }
      const cleanSeg = req.path.replace(/^\/+|\/+$/g, '');
      if (cleanSeg === '' || allowedPrerenderRoutes.has(cleanSeg)) {
        const candidateHtml =
          cleanSeg === ''
            ? path.join(distDir, 'index.html')
            : path.join(distDir, cleanSeg, 'index.html');
        const resolvedHtml = fs.existsSync(candidateHtml)
          ? candidateHtml
          : path.join(distDir, 'index.html');
        res.setHeader(
          'Cache-Control',
          'public, max-age=0, s-maxage=300, must-revalidate, stale-while-revalidate=86400',
        );
        res.setHeader('CDN-Cache-Control', 'public, max-age=300, stale-while-revalidate=86400');
        res.setHeader(
          'Cloudflare-CDN-Cache-Control',
          'public, max-age=300, stale-while-revalidate=86400',
        );
        res.sendFile(resolvedHtml);
        return;
      }
      next();
    });

    app.use(
      express.static(distDir, {
        index: false,
        redirect: false,
        setHeaders(res, filePath) {
          if (/\.(avif|webp|png|jpe?g|svg|ico|woff2?|wasm)$/i.test(filePath)) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          } else if (/\.(xml|txt)$/i.test(filePath)) {
            res.setHeader('Cache-Control', 'public, max-age=3600');
          } else if (/\.webmanifest$/i.test(filePath)) {
            res.setHeader('Cache-Control', 'public, max-age=86400, stale-while-revalidate=604800');
            res.setHeader(
              'CDN-Cache-Control',
              'public, max-age=86400, stale-while-revalidate=604800',
            );
          } else if (/(?:^|[\\/])(sw|registerSW)\.js$/i.test(filePath)) {
            res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate, max-age=0');
          }
        },
      }),
    );

    app.use((req: Request, res: Response, next) => {
      if ((req.method !== 'GET' && req.method !== 'HEAD') || req.path.startsWith('/api/')) {
        next();
        return;
      }
      if (req.path.startsWith('/data/')) {
        if (req.path.endsWith('.sqlite')) {
          res.status(204).end();
          return;
        }
        res.status(404).end();
        return;
      }
      res.setHeader(
        'Cache-Control',
        'public, max-age=0, s-maxage=300, must-revalidate, stale-while-revalidate=86400',
      );
      res.setHeader('CDN-Cache-Control', 'public, max-age=300, stale-while-revalidate=86400');
      res.setHeader(
        'Cloudflare-CDN-Cache-Control',
        'public, max-age=300, stale-while-revalidate=86400',
      );
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Tatkhalsa Pothi Sahib server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Tatkhalsa Pothi Sahib server:', err);
  process.exit(1);
});
