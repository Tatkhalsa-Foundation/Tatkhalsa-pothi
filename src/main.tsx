import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App';
import { ErrorBoundary } from './components/ErrorBoundary';

// Reload once (with a 15-second cooldown) if a stale hashed asset/chunk fails to load
const CHUNK_RELOAD_KEY = 'pothi_chunk_reload_at';
const CHUNK_RELOAD_COOLDOWN_MS = 15_000;

function triggerChunkRecoveryReload(): void {
  try {
    const lastReloadRaw = window.sessionStorage.getItem(CHUNK_RELOAD_KEY);
    const lastReloadAt = lastReloadRaw ? Number(lastReloadRaw) : 0;
    const now = Date.now();
    if (!Number.isFinite(lastReloadAt) || now - lastReloadAt >= CHUNK_RELOAD_COOLDOWN_MS) {
      window.sessionStorage.setItem(CHUNK_RELOAD_KEY, String(now));
      window.location.reload();
    }
  } catch {
    window.location.reload();
  }
}

window.addEventListener('vite:preloadError', (event) => {
  event.preventDefault();
  triggerChunkRecoveryReload();
});

window.addEventListener(
  'error',
  (event) => {
    const target = event.target;
    if (target instanceof HTMLScriptElement) {
      const src = target.getAttribute('src') || target.src || '';
      if (src.includes('/assets/')) {
        triggerChunkRecoveryReload();
      }
    } else if (target instanceof HTMLLinkElement) {
      const href = target.getAttribute('href') || target.href || '';
      if (href.includes('/assets/')) {
        triggerChunkRecoveryReload();
      }
    }
  },
  true,
);

// Defer PWA service worker registration and legacy cache cleanup until after initial load/LCP
if (typeof window !== 'undefined') {
  const SW_CACHE_VERSION = 'tatkhalsa-pothi-v4';
  const SW_RELOAD_GUARD_KEY = 'pothi_sw_reloaded_v4';

  const registerDeferredPWA = () => {
    if ('caches' in window) {
      window.caches
        .keys()
        .then((keys) => {
          keys
            .filter(
              (k) =>
                k.startsWith('tatkhalsa-pwa-') ||
                k.startsWith('tatkhalsa-gurbani-db-') ||
                (k.startsWith('workbox-precache-') && !k.includes(SW_CACHE_VERSION)),
            )
            .forEach((k) => {
              window.caches.delete(k).catch(() => {});
            });
        })
        .catch(() => {});
    }

    if ('serviceWorker' in navigator && import.meta.env.PROD) {
      const hadController = Boolean(navigator.serviceWorker.controller);
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (!hadController) return;
        try {
          if (window.sessionStorage.getItem(SW_RELOAD_GUARD_KEY)) return;
          window.sessionStorage.setItem(SW_RELOAD_GUARD_KEY, '1');
        } catch {
          // ignore storage errors
        }
        window.location.reload();
      });

      import('virtual:pwa-register')
        .then(({ registerSW }) => {
          registerSW({
            immediate: true,
            onRegisteredSW(_swUrl, registration) {
              registration?.update().catch(() => {});
            },
            onRegisterError() {
              // Non-fatal in preview iframes or restricted environments
            },
          });
        })
        .catch(() => {});
    }
  };

  if (document.readyState === 'complete') {
    registerDeferredPWA();
  } else {
    window.addEventListener('load', registerDeferredPWA, { once: true });
  }
}

const rootEl = document.getElementById('root');
if (rootEl) {
  createRoot(rootEl).render(
    <StrictMode>
      <ErrorBoundary>
        <App />
      </ErrorBoundary>
    </StrictMode>,
  );
}
