// Global interceptor on Storage.prototype.setItem to guarantee that QuotaExceededError
// will NEVER throw an uncaught exception in any component or third-party library.
if (typeof window !== 'undefined' && window.Storage) {
  try {
    // Immediate startup purge of bulky legacy keys to prevent quota exceed errors
    const legacyKeysToPurge = ['futsal_players', 'futsal_teams', 'futsal_matches', 'futsal_formations', 'futsal_history', 'futsal_deleted_entity_ids'];
    for (const lk of legacyKeysToPurge) {
      try { localStorage.removeItem(lk); } catch (_) {}
    }

    const originalSetItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function(key: string, value: string) {
      try {
        originalSetItem.call(this, key, value);
      } catch (err: any) {
        const isQuota = 
          err?.name === 'QuotaExceededError' || 
          err?.code === 22 || 
          err?.code === 1014 || 
          err?.number === -2147024882 ||
          (typeof err?.message === 'string' && (
            err.message.toLowerCase().includes('quota') || 
            err.message.toLowerCase().includes('exceed')
          ));

        if (isQuota) {
          console.warn(`[Storage Safety] Storage quota exceeded for "${key}". Purging legacy cached items to free quota.`);
          try {
            // Remove bloated legacy items from localStorage (IndexedDB is our durable source of truth)
            const legacyKeys = [
              'futsal_players',
              'futsal_teams',
              'futsal_matches',
              'futsal_formations',
              'futsal_history',
              'futsal_custom_app_icon',
              'custom_flags',
            ];
            for (const lk of legacyKeys) {
              if (lk !== key) {
                try { originalSetItem.call(this, lk, ''); localStorage.removeItem(lk); } catch (_) {}
              }
            }
            // Retry setting the requested item
            originalSetItem.call(this, key, value);
            return;
          } catch (retryErr) {
            console.warn(`[Storage Safety] Storage quota still exceeded for "${key}". Suppressing fatal error to keep UI alive.`, retryErr);
            // Critical: Suppress error so that React never crashes and the screen never turns blank
            return;
          }
        }
        throw err;
      }
    };
  } catch (initErr) {
    console.warn('[Storage Safety] Could not attach Storage.prototype interceptor:', initErr);
  }
}

export const safeLocalStorage = {
  getItem: (key: string) => {
    try {
      return localStorage.getItem(key);
    } catch (e) {
      console.warn(`LocalStorage access blocked for key: ${key}`, e);
      return null;
    }
  },
  setItem: (key: string, value: string) => {
    try {
      localStorage.setItem(key, value);
    } catch (e) {
      console.warn(`LocalStorage setItem warning for key: ${key}`, e);
      try {
        localStorage.removeItem('futsal_teams');
        localStorage.removeItem('futsal_players');
        localStorage.removeItem('futsal_matches');
        localStorage.removeItem('futsal_formations');
        localStorage.setItem(key, value);
      } catch (retryError) {
        // Suppressed to prevent UI crash
      }
    }
  },
  removeItem: (key: string) => {
    try {
      localStorage.removeItem(key);
    } catch (e) {
      console.warn(`LocalStorage access blocked for key: ${key}`, e);
    }
  }
};

