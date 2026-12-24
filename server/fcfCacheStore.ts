import fs from 'fs';
import path from 'path';
import { normalizeFcfMatchUrlPath } from './fcfCore.ts';

export interface PersistedActaHint {
  matchUrl?: string;
  grupId?: string;
  clubId?: string;
  teamCode?: string;
  temporadaId?: string;
  updatedAt?: number;
}

const CACHE_BASE_DIR = path.resolve(process.cwd(), '.fcf_cache');
const ACTAS_CACHE_DIR = path.resolve(CACHE_BASE_DIR, 'actas');
const INDEX_FILE_PATH = path.resolve(CACHE_BASE_DIR, 'acta_url_index.json');

let indexFlushTimer: ReturnType<typeof setTimeout> | null = null;
let indexStoreRef: Record<string, PersistedActaHint> = {};

function ensureCacheDirsSync() {
  try {
    if (!fs.existsSync(CACHE_BASE_DIR)) {
      fs.mkdirSync(CACHE_BASE_DIR, { recursive: true });
    }
    if (!fs.existsSync(ACTAS_CACHE_DIR)) {
      fs.mkdirSync(ACTAS_CACHE_DIR, { recursive: true });
    }
  } catch (err) {
    console.warn('[fcfCacheStore] Unable to ensure cache directory:', (err as Error)?.message);
  }
}

function sanitizeCodActa(rawId?: string | number | null): string | null {
  if (rawId === undefined || rawId === null) return null;
  const cleaned = String(rawId).trim();
  if (!/^\d{4,12}$/.test(cleaned)) return null;
  return cleaned;
}

function resolveActaFilePath(codActa: string): string | null {
  const safeId = sanitizeCodActa(codActa);
  if (!safeId) return null;
  const targetPath = path.resolve(ACTAS_CACHE_DIR, `${safeId}.json`);
  if (!targetPath.startsWith(ACTAS_CACHE_DIR + path.sep)) {
    return null;
  }
  return targetPath;
}

function scheduleIndexFlush() {
  if (indexFlushTimer) return;
  indexFlushTimer = setTimeout(() => {
    indexFlushTimer = null;
    try {
      ensureCacheDirsSync();
      const tmpPath = INDEX_FILE_PATH + '.tmp';
      fs.writeFile(tmpPath, JSON.stringify(indexStoreRef), 'utf8', (writeErr) => {
        if (writeErr) return;
        fs.rename(tmpPath, INDEX_FILE_PATH, () => {});
      });
    } catch {
      // Non-fatal cache persistence failure
    }
  }, 500);
}

/**
 * Hydrates in-memory FCF URL index and closed actas maps from persistent disk storage on startup.
 */
export function hydrateFcfCachesFromDisk(
  fcfActaUrlMap: Map<string, string>,
  fcfActaHintsMap: Map<string, PersistedActaHint>,
  fcfActasCache: Map<string, any>
): { indexedUrls: number; cachedActas: number } {
  ensureCacheDirsSync();
  let indexedUrls = 0;
  let cachedActas = 0;

  try {
    if (fs.existsSync(INDEX_FILE_PATH)) {
      const raw = fs.readFileSync(INDEX_FILE_PATH, 'utf8');
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        indexStoreRef = parsed;
        for (const [codActa, rawHint] of Object.entries(parsed)) {
          const safeId = sanitizeCodActa(codActa);
          if (!safeId || !rawHint || typeof rawHint !== 'object') continue;
          const hint = rawHint as PersistedActaHint;
          const normUrl = normalizeFcfMatchUrlPath(hint.matchUrl);
          if (normUrl) {
            fcfActaUrlMap.set(safeId, normUrl);
            indexedUrls++;
          }
          fcfActaHintsMap.set(safeId, {
            matchUrl: normUrl || undefined,
            grupId: hint.grupId ? String(hint.grupId) : undefined,
            clubId: hint.clubId ? String(hint.clubId) : undefined,
            teamCode: hint.teamCode ? String(hint.teamCode) : undefined,
            temporadaId: hint.temporadaId ? String(hint.temporadaId) : undefined,
            updatedAt: hint.updatedAt
          });
        }
      }
    }
  } catch {
    indexStoreRef = {};
  }

  try {
    if (fs.existsSync(ACTAS_CACHE_DIR)) {
      const files = fs.readdirSync(ACTAS_CACHE_DIR);
      for (const file of files) {
        if (!file.endsWith('.json')) continue;
        const codActa = file.slice(0, -5);
        const safePath = resolveActaFilePath(codActa);
        if (!safePath) continue;
        try {
          const raw = fs.readFileSync(safePath, 'utf8');
          const parsed = JSON.parse(raw);
          if (parsed && typeof parsed === 'object') {
            fcfActasCache.set(codActa, parsed);
            cachedActas++;
          }
        } catch {
          // Ignore corrupt single cache file
        }
      }
    }
  } catch {
    // Non-fatal
  }

  return { indexedUrls, cachedActas };
}

export function persistActaHintToDisk(codActa: string, hint: PersistedActaHint) {
  const safeId = sanitizeCodActa(codActa);
  if (!safeId || !hint) return;
  const normUrl = normalizeFcfMatchUrlPath(hint.matchUrl);
  const prev = indexStoreRef[safeId] || {};
  const next: PersistedActaHint = {
    matchUrl: normUrl || prev.matchUrl,
    grupId: hint.grupId || prev.grupId,
    clubId: hint.clubId || prev.clubId,
    teamCode: hint.teamCode || prev.teamCode,
    temporadaId: hint.temporadaId || prev.temporadaId,
    updatedAt: Date.now()
  };

  if (
    next.matchUrl === prev.matchUrl &&
    next.grupId === prev.grupId &&
    next.clubId === prev.clubId &&
    next.teamCode === prev.teamCode &&
    next.temporadaId === prev.temporadaId
  ) {
    return;
  }

  indexStoreRef[safeId] = next;
  scheduleIndexFlush();
}

export function persistClosedActaToDisk(codActa: string, actaData: any) {
  const safePath = resolveActaFilePath(codActa);
  if (!safePath || !actaData || typeof actaData !== 'object') return;
  const hasRealContent =
    (Array.isArray(actaData.jugadores_equipo_local) && actaData.jugadores_equipo_local.length > 0) ||
    (Array.isArray(actaData.jugadores_equipo_visitante) && actaData.jugadores_equipo_visitante.length > 0) ||
    (Array.isArray(actaData.goles) && actaData.goles.length > 0) ||
    (Array.isArray(actaData.arbitros) && actaData.arbitros.length > 0);
  if (!hasRealContent) return;

  try {
    ensureCacheDirsSync();
    const tmpPath = safePath + '.tmp';
    fs.writeFile(tmpPath, JSON.stringify(actaData), 'utf8', (writeErr) => {
      if (writeErr) return;
      fs.rename(tmpPath, safePath, () => {});
    });
  } catch {
    // Non-fatal
  }
}

const GROUPS_CACHE_DIR = path.resolve(CACHE_BASE_DIR, 'groups');

function ensureGroupsCacheDirSync() {
  try {
    ensureCacheDirsSync();
    if (!fs.existsSync(GROUPS_CACHE_DIR)) {
      fs.mkdirSync(GROUPS_CACHE_DIR, { recursive: true });
    }
  } catch {
    // Non-fatal
  }
}

function sanitizeGroupCacheKey(rawKey: string): string | null {
  const cleaned = String(rawKey || '').trim().replace(/[^a-zA-Z0-9_-]/g, '');
  if (!cleaned || cleaned.length > 80) return null;
  return cleaned;
}

export function persistGroupSnapshotToDisk(scope: 'sync' | 'full', key: string, payload: any) {
  const safeKey = sanitizeGroupCacheKey(`${scope}_${key}`);
  if (!safeKey || !payload || typeof payload !== 'object') return;
  try {
    ensureGroupsCacheDirSync();
    const targetPath = path.resolve(GROUPS_CACHE_DIR, `${safeKey}.json`);
    if (!targetPath.startsWith(GROUPS_CACHE_DIR + path.sep)) return;
    const tmpPath = targetPath + '.tmp';
    fs.writeFile(tmpPath, JSON.stringify({ timestamp: Date.now(), payload }), 'utf8', (err) => {
      if (err) return;
      fs.rename(tmpPath, targetPath, () => {});
    });
  } catch {
    // Non-fatal
  }
}

export function loadGroupSnapshotFromDisk(scope: 'sync' | 'full', key: string): { timestamp: number; payload: any } | null {
  const safeKey = sanitizeGroupCacheKey(`${scope}_${key}`);
  if (!safeKey) return null;
  try {
    const targetPath = path.resolve(GROUPS_CACHE_DIR, `${safeKey}.json`);
    if (!targetPath.startsWith(GROUPS_CACHE_DIR + path.sep) || !fs.existsSync(targetPath)) return null;
    const parsed = JSON.parse(fs.readFileSync(targetPath, 'utf8'));
    if (parsed && parsed.payload && typeof parsed.payload === 'object') {
      return {
        timestamp: Number(parsed.timestamp || 0),
        payload: parsed.payload
      };
    }
  } catch {
    // Ignore corrupt snapshot
  }
  return null;
}

const CLUBS_CACHE_DIR = path.resolve(CACHE_BASE_DIR, 'clubs');

function ensureClubsCacheDirSync() {
  try {
    ensureCacheDirsSync();
    if (!fs.existsSync(CLUBS_CACHE_DIR)) {
      fs.mkdirSync(CLUBS_CACHE_DIR, { recursive: true });
    }
  } catch {
    // Non-fatal
  }
}

export function persistClubSnapshotToDisk(key: string, payload: any) {
  const safeKey = sanitizeGroupCacheKey(`club_${key}`);
  if (!safeKey || !payload || typeof payload !== 'object') return;
  try {
    ensureClubsCacheDirSync();
    const targetPath = path.resolve(CLUBS_CACHE_DIR, `${safeKey}.json`);
    if (!targetPath.startsWith(CLUBS_CACHE_DIR + path.sep)) return;
    const tmpPath = targetPath + '.tmp';
    fs.writeFile(tmpPath, JSON.stringify({ timestamp: Date.now(), payload }), 'utf8', (err) => {
      if (err) return;
      fs.rename(tmpPath, targetPath, () => {});
    });
  } catch {
    // Non-fatal
  }
}

export function loadClubSnapshotFromDisk(key: string): { timestamp: number; payload: any } | null {
  const safeKey = sanitizeGroupCacheKey(`club_${key}`);
  if (!safeKey) return null;
  try {
    const targetPath = path.resolve(CLUBS_CACHE_DIR, `${safeKey}.json`);
    if (!targetPath.startsWith(CLUBS_CACHE_DIR + path.sep) || !fs.existsSync(targetPath)) return null;
    const parsed = JSON.parse(fs.readFileSync(targetPath, 'utf8'));
    if (parsed && parsed.payload && typeof parsed.payload === 'object') {
      return {
        timestamp: Number(parsed.timestamp || 0),
        payload: parsed.payload
      };
    }
  } catch {
    // Ignore corrupt snapshot
  }
  return null;
}

export function getCacheStats() {
  let cachedActasCount = 0;
  let cachedClubsCount = 0;
  try {
    if (fs.existsSync(ACTAS_CACHE_DIR)) {
      cachedActasCount = fs.readdirSync(ACTAS_CACHE_DIR).filter(f => f.endsWith('.json')).length;
    }
    if (fs.existsSync(CLUBS_CACHE_DIR)) {
      cachedClubsCount = fs.readdirSync(CLUBS_CACHE_DIR).filter(f => f.endsWith('.json')).length;
    }
  } catch {}
  return {
    indexedActaUrls: Object.keys(indexStoreRef).length,
    cachedActasCount,
    cachedClubsCount,
    cacheDir: CACHE_BASE_DIR
  };
}
