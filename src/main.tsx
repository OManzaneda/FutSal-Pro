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

// Google Maps Platform Tier 1 auth & quota listener
(window as any).gm_authFailure = () => {
  window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
};
const origConsoleError = console.error;
console.error = (...args: unknown[]) => {
  origConsoleError.apply(console, args);
  const msg = args.map((a) => String(a)).join(' ');
  if (msg.includes('OverQuotaMapError') || msg.includes('QuotaExceededError')) {
    window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
  }
};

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

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
);
