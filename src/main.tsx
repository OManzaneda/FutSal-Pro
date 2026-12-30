import './lib/storage.ts';
import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import {ErrorBoundary} from './components/ErrorBoundary.tsx';
import { applyThemeMode, getStoredThemeMode } from './lib/themeUtils.ts';

// Apply initial theme immediately to prevent any flicker
applyThemeMode(getStoredThemeMode());

// Purge legacy bloated keys from localStorage on startup to prevent 5MB storage saturation
try {
  localStorage.removeItem('futsal_players');
  localStorage.removeItem('futsal_teams');
  localStorage.removeItem('futsal_matches');
  localStorage.removeItem('futsal_formations');
} catch (_) {}

window.addEventListener('error', (event) => {
  console.warn('Global error caught:', event.error);
});

window.addEventListener('unhandledrejection', (event) => {
  console.warn('Unhandled promise rejection safely handled:', event.reason);
  event.preventDefault();
});

// Register Service Worker for PWA icon persistence & offline caching
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch((err) => {
      console.warn('Service worker registration failed:', err);
    });
  });
}

const rootEl = document.getElementById('root');
if (rootEl) {
  (window as any).__FUTSAL_APP_MOUNTED__ = true;
  createRoot(rootEl).render(
    <StrictMode>
      <ErrorBoundary>
        <App />
      </ErrorBoundary>
    </StrictMode>,
  );
}
