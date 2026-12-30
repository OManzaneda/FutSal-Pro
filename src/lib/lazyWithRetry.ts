import { ComponentType, lazy, LazyExoticComponent } from 'react';

const RELOAD_STORAGE_KEY = 'futsal_lazy_chunk_reload_at';
const RELOAD_COOLDOWN_MS = 15000;

export function isChunkLoadError(err: unknown): boolean {
  const msg = String((err as any)?.message || err || '').toLowerCase();
  return (
    msg.includes('failed to fetch dynamically imported module') ||
    msg.includes('error loading dynamically imported module') ||
    msg.includes('importing a module script failed') ||
    msg.includes('loading chunk') ||
    msg.includes('loading css chunk') ||
    msg.includes('outdated optimize dep') ||
    msg.includes('cannot find module') ||
    msg.includes('module not found') ||
    msg.includes('429') ||
    msg.includes('rate') ||
    msg.includes('too many') ||
    msg.includes('failed to fetch') ||
    msg.includes('networkerror') ||
    msg.includes('load failed')
  );
}

/**
 * Dynamically imports a module with backoff retry on transient HTTP 429 / network / chunk errors.
 */
export async function importWithRetry<T>(importer: () => Promise<T>): Promise<T> {
  const delays = [0, 450, 1200, 2500];
  let lastError: unknown = null;

  for (let i = 0; i < delays.length; i++) {
    if (delays[i] > 0) {
      await new Promise((r) => setTimeout(r, delays[i]));
    }
    try {
      return await importer();
    } catch (err) {
      lastError = err;
      if (!isChunkLoadError(err) && i > 0) {
        throw err;
      }
    }
  }

  throw lastError;
}

/**
 * Wraps React.lazy with automatic retry + one-shot safe page reload if a stale
 * chunk, rate limit, or Vite optimize-dep hash causes a dynamic module load failure.
 */
export function lazyWithRetry<T extends ComponentType<any>>(
  importer: () => Promise<{ default: T }>
): LazyExoticComponent<T> {
  return lazy(async () => {
    try {
      return await importWithRetry(importer);
    } catch (lastError) {
      if (typeof window !== 'undefined' && isChunkLoadError(lastError)) {
        try {
          const lastReload = Number(sessionStorage.getItem(RELOAD_STORAGE_KEY) || '0');
          const now = Date.now();
          if (!lastReload || now - lastReload > RELOAD_COOLDOWN_MS) {
            sessionStorage.setItem(RELOAD_STORAGE_KEY, String(now));
            window.location.reload();
            await new Promise((r) => setTimeout(r, 2500));
          }
        } catch {
          // Ignore sessionStorage restrictions
        }
      }

      throw lastError;
    }
  });
}
