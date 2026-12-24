import { get, set, del, keys, getMany, setMany, delMany } from 'idb-keyval';

// Tracks the exact object reference last persisted/loaded for each `${collectionName}:${id}` key
// so redundant debounced saveAll() calls skip unchanged items with 0 IDB transactions.
const persistedRefCache = new Map<string, any>();

export const localDataService = {
  async getAll<T = any>(collectionName: string): Promise<T[]> {
    try {
      const allKeys = await keys();
      const collectionKeys = allKeys.filter(
        (key): key is string => typeof key === 'string' && key.startsWith(`${collectionName}:`)
      );
      if (collectionKeys.length > 0) {
        const items = await getMany(collectionKeys);
        const results: T[] = [];
        for (let i = 0; i < collectionKeys.length; i++) {
          const item = items[i];
          if (item !== undefined && item !== null) {
            persistedRefCache.set(collectionKeys[i], item);
            results.push(item as T);
          }
        }
        if (results.length > 0) return results;
      }

      // Fallback to localStorage if IndexedDB is empty
      const fallback = localStorage.getItem(`futsal_${collectionName}`);
      if (fallback) {
        const parsed = JSON.parse(fallback);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
      return [];
    } catch (e) {
      console.warn(`Error reading ${collectionName} from IndexedDB, falling back to localStorage:`, e);
      try {
        const fallback = localStorage.getItem(`futsal_${collectionName}`);
        if (fallback) {
          const parsed = JSON.parse(fallback);
          if (Array.isArray(parsed)) return parsed;
        }
      } catch {}
      return [];
    }
  },

  async save(collectionName: string, id: string, data: any) {
    if (!data) return;
    const validId = id || data.id || ('id_' + Math.random().toString(36).substr(2, 9));
    const key = `${collectionName}:${validId}`;
    const record = data.id === validId ? data : { ...data, id: validId };

    if (persistedRefCache.get(key) === record) {
      return;
    }

    // Persist directly to IndexedDB (high capacity, avoids 5MB localStorage quota issues)
    try {
      persistedRefCache.set(key, record);
      await set(key, record);
    } catch (e) {
      persistedRefCache.delete(key);
      console.warn(`[localDataService] Error saving ${key} to IndexedDB:`, e);
    }
  },

  async remove(collectionName: string, id: string) {
    if (!id) return;
    const key = `${collectionName}:${id}`;
    persistedRefCache.delete(key);
    try {
      await del(key);
    } catch {}
    try {
      const legacy = localStorage.getItem(`futsal_${collectionName}`);
      if (legacy) {
        const parsed = JSON.parse(legacy);
        if (Array.isArray(parsed)) {
          const filtered = parsed.filter((item: any) => item && item.id !== id);
          localStorage.setItem(`futsal_${collectionName}`, JSON.stringify(filtered));
        }
      }
    } catch {}
  },

  async removeMany(collectionName: string, ids: string[]) {
    if (!Array.isArray(ids) || ids.length === 0) return;
    const uniqueIds = Array.from(new Set(ids.filter(Boolean)));
    if (uniqueIds.length === 0) return;

    const idbKeys = uniqueIds.map(id => {
      const key = `${collectionName}:${id}`;
      persistedRefCache.delete(key);
      return key;
    });

    try {
      const CHUNK_SIZE = 100;
      for (let i = 0; i < idbKeys.length; i += CHUNK_SIZE) {
        await delMany(idbKeys.slice(i, i + CHUNK_SIZE));
      }
    } catch (e) {
      console.warn(`[localDataService] Error in removeMany (IndexedDB) for ${collectionName}:`, e);
    }

    try {
      const legacy = localStorage.getItem(`futsal_${collectionName}`);
      if (legacy) {
        const idSet = new Set(uniqueIds);
        const parsed = JSON.parse(legacy);
        if (Array.isArray(parsed)) {
          const filtered = parsed.filter((item: any) => item && !idSet.has(item.id));
          localStorage.setItem(`futsal_${collectionName}`, JSON.stringify(filtered));
        }
      }
    } catch {}
  },

  async clear(collectionName: string) {
    try {
      const allKeys = await keys();
      const collectionKeys = allKeys.filter(
        (key): key is string => typeof key === 'string' && key.startsWith(`${collectionName}:`)
      );
      for (const k of collectionKeys) {
        persistedRefCache.delete(k);
      }
      if (collectionKeys.length > 0) {
        await delMany(collectionKeys);
      }
    } catch {}
    try {
      localStorage.removeItem(`futsal_${collectionName}`);
    } catch {}
  },

  async saveAll(collectionName: string, data: any[], options?: { force?: boolean }) {
    if (!Array.isArray(data) || data.length === 0) return;
    const force = Boolean(options?.force);

    const entriesToWrite: Array<[IDBValidKey, any]> = [];
    for (let i = 0; i < data.length; i++) {
      const item = data[i];
      if (!item) continue;
      const validId = item.id || ('id_' + Math.random().toString(36).substr(2, 9));
      const key = `${collectionName}:${validId}`;
      const record = item.id === validId ? item : { ...item, id: validId };
      if (!force && persistedRefCache.get(key) === record) {
        continue;
      }
      entriesToWrite.push([key, record]);
    }

    if (entriesToWrite.length === 0) return;

    // Persist dirty records in batched single-transaction setMany calls
    try {
      const CHUNK_SIZE = 100;
      for (let i = 0; i < entriesToWrite.length; i += CHUNK_SIZE) {
        const chunk = entriesToWrite.slice(i, i + CHUNK_SIZE);
        for (const [k, v] of chunk) {
          persistedRefCache.set(k as string, v);
        }
        await setMany(chunk);
        if (entriesToWrite.length > CHUNK_SIZE && i + CHUNK_SIZE < entriesToWrite.length) {
          await new Promise(resolve => setTimeout(resolve, 0));
        }
      }
    } catch (e) {
      for (const [k] of entriesToWrite) {
        persistedRefCache.delete(k as string);
      }
      console.warn(`[localDataService] Error in saveAll (IndexedDB) for ${collectionName}:`, e);
    }
  }
};
