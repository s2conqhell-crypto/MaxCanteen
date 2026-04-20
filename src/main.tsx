import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

// Force standalone mode simulation on localhost
if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
  // Override display-mode media query to report standalone
  const originalMatchMedia = window.matchMedia;
  window.matchMedia = function(query: string) {
    if (query === '(display-mode: standalone)') {
      return {
        matches: true,
        media: query,
        onchange: null,
        addListener: () => {},
        removeListener: () => {},
        addEventListener: () => {},
        removeEventListener: () => {},
        dispatchEvent: () => true,
      } as any;
    }
    return originalMatchMedia.call(window, query);
  };
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// Register service worker for PWA support.
// We use 'prompt' mode so the app controls when to apply updates.
// The updateSW function is stored on window so PWAUpdateBanner can call it.
if ('serviceWorker' in navigator) {
  import('virtual:pwa-register').then(({ registerSW }) => {
    const updateSW = registerSW({
      immediate: false,
      onNeedRefresh() {
        // Dispatch a custom event so PWAUpdateBanner can react
        window.dispatchEvent(new CustomEvent('pwa-update-available'));
      },
      onOfflineReady() {
        window.dispatchEvent(new CustomEvent('pwa-offline-ready'));
      },
    });
    // Expose so PWAUpdateBanner can trigger the update
    (window as any).__pwaUpdateSW = updateSW;
  }).catch(() => {
    // SW registration is optional — fail silently in dev
  });
}

