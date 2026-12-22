import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { ErrorBoundary } from './components/ErrorBoundary';
import { I18nProvider } from './i18n/I18nContext';
import App from './App.tsx';
import './index.css';

async function syncServiceWorkerSafely() {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;
  try {
    if (import.meta.env.DEV) {
      // Unregister any leftover dev-sw.js from prior sessions so dev previews never get stuck on stale HTML
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(
        regs
          .filter((r) => {
            const url = r.active?.scriptURL || r.installing?.scriptURL || r.waiting?.scriptURL || '';
            return url.includes('dev-sw') || url.includes('sw.js');
          })
          .map((r) => r.unregister())
      );
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(
          keys
            .filter((k) => k.includes('workbox-precache'))
            .map((k) => caches.delete(k))
        );
      }
    } else if (import.meta.env.PROD) {
      await navigator.serviceWorker.register('sw.js', { scope: './' });
    }
  } catch {
    // Non-fatal: app stays fully usable even if SW is blocked inside restricted iframes
  }
}

const rootElement = document.getElementById('root');
if (rootElement) {
  createRoot(rootElement).render(
    <StrictMode>
      <ErrorBoundary>
        <I18nProvider>
          <App />
        </I18nProvider>
      </ErrorBoundary>
    </StrictMode>
  );
}

// Register/cleanup SW after initial render so startup is never blocked
void syncServiceWorkerSafely();
