export interface FetchFcfActaOptions {
  codActa?: string | number | null;
  matchUrl?: string | null;
  officialActaUrl?: string | null;
  grupId?: string | number | null;
  clubId?: string | number | null;
  teamCode?: string | number | null;
  temporadaId?: string | number | null;
  force?: boolean;
  timeoutMs?: number;
  maxAttempts?: number;
  shouldAbort?: () => boolean;
}

export interface FetchFcfActaResult {
  ok: boolean;
  data: any | null;
  error?: string;
  retryable?: boolean;
  circuitOpen?: boolean;
  retryAfterMs?: number;
  stale?: boolean;
}

export interface MatchActaHints {
  codActa?: string;
  matchUrl?: string;
  grupId?: string;
  clubId?: string;
  teamCode?: string;
  temporadaId?: string;
}

function buildHintSearchParams(opts: FetchFcfActaOptions): URLSearchParams {
  const qs = new URLSearchParams();
  if (opts.matchUrl) qs.set('matchUrl', String(opts.matchUrl));
  else if (opts.officialActaUrl) qs.set('officialActaUrl', String(opts.officialActaUrl));
  if (opts.grupId !== undefined && opts.grupId !== null && String(opts.grupId).trim() !== '') {
    qs.set('grupId', String(opts.grupId).trim());
  }
  if (opts.clubId !== undefined && opts.clubId !== null && String(opts.clubId).trim() !== '') {
    qs.set('clubId', String(opts.clubId).trim());
  }
  if (opts.teamCode !== undefined && opts.teamCode !== null && String(opts.teamCode).trim() !== '') {
    qs.set('teamCode', String(opts.teamCode).trim());
  }
  if (opts.temporadaId !== undefined && opts.temporadaId !== null && String(opts.temporadaId).trim() !== '') {
    qs.set('temporadaId', String(opts.temporadaId).trim());
  }
  if (opts.force) qs.set('force', '1');
  return qs;
}

export function hasUsableActaPayload(payload: any): boolean {
  if (!payload || typeof payload !== 'object') return false;
  return Boolean(
    (Array.isArray(payload.jugadores_equipo_local) && payload.jugadores_equipo_local.length > 0) ||
    (Array.isArray(payload.jugadores_equipo_visitante) && payload.jugadores_equipo_visitante.length > 0) ||
    (Array.isArray(payload.localPlayers) && payload.localPlayers.length > 0) ||
    (Array.isArray(payload.visPlayers) && payload.visPlayers.length > 0) ||
    (Array.isArray(payload.equipo_local?.jugadores) && payload.equipo_local.jugadores.length > 0) ||
    (Array.isArray(payload.equipo_visitante?.jugadores) && payload.equipo_visitante.jugadores.length > 0) ||
    (Array.isArray(payload.goles) && payload.goles.length > 0) ||
    (Array.isArray(payload.gols) && payload.gols.length > 0) ||
    (Array.isArray(payload.goles_equipo_local) && payload.goles_equipo_local.length > 0) ||
    (Array.isArray(payload.goles_equipo_visitante) && payload.goles_equipo_visitante.length > 0) ||
    (Array.isArray(payload.tarjetas) && payload.tarjetas.length > 0) ||
    (Array.isArray(payload.tarjetas_equipo_local) && payload.tarjetas_equipo_local.length > 0) ||
    (Array.isArray(payload.tarjetas_equipo_visitante) && payload.tarjetas_equipo_visitante.length > 0) ||
    (Array.isArray(payload.arbitros) && payload.arbitros.length > 0) ||
    (Array.isArray(payload.tecnicos_equipo_local) && payload.tecnicos_equipo_local.length > 0) ||
    (Array.isArray(payload.tecnicos_equipo_visitante) && payload.tecnicos_equipo_visitante.length > 0)
  );
}

export function isFcfActaUrlString(url?: string | null): boolean {
  if (!url || typeof url !== 'string') return false;
  return url.includes('/partit/') || url.includes('/competicio/acta/');
}

function resolveSeasonIdHint(raw?: string | number | null): string | undefined {
  if (raw === undefined || raw === null) return undefined;
  const s = String(raw).trim();
  if (!s) return undefined;
  if (/^\d{1,2}$/.test(s)) return s;
  if (s.includes('2026-2027')) return '22';
  if (s.includes('2025-2026')) return '21';
  if (s.includes('2024-2025')) return '20';
  if (s.includes('2023-2024')) return '19';
  if (s.includes('2022-2023')) return '18';
  return undefined;
}

/**
 * Extracts normalized FCF acta identifiers and lookup hints uniformly for
 * league, cup, and friendly matches (supports numeric CODACTA and /partit/ or /competicio/acta/ URLs).
 */
export function extractMatchActaHints(
  match: any,
  teams?: any[],
  comp?: any,
  fallback?: { grupId?: string; temporadaId?: string; clubId?: string; teamCode?: string }
): MatchActaHints {
  if (!match) return {};
  const tA = Array.isArray(teams) ? teams.find(t => t && t.id === match.teamAId) : undefined;
  const tB = Array.isArray(teams) ? teams.find(t => t && t.id === match.teamBId) : undefined;

  const rawOfficialUrl = String(match?.fcfOfficialData?.officialActaUrl || '').trim();
  const rawActaUrl = String(match?.actaUrl || '').trim();
  const rawMatchUrl = String(match?.matchUrl || '').trim();

  const matchUrlCandidate =
    (isFcfActaUrlString(rawMatchUrl) ? rawMatchUrl : '') ||
    (isFcfActaUrlString(rawOfficialUrl) ? rawOfficialUrl : '') ||
    (isFcfActaUrlString(rawActaUrl) ? rawActaUrl : '') ||
    undefined;

  const extractActaIdFromText = (txt?: string | null): string | undefined => {
    if (!txt) return undefined;
    const s = String(txt).trim();
    if (/^\d{5,12}$/.test(s)) return s;
    const m = s.match(/(?:acta|codacta|actaId)[/=_:\-]?(\d{5,12})/i) || s.match(/\b(\d{6,10})\b/);
    return m ? m[1] : undefined;
  };

  const codActa =
    (match?.codActa && /^\d{4,12}$/.test(String(match.codActa).trim()) ? String(match.codActa).trim() : undefined) ||
    (match?.CODACTA && /^\d{4,12}$/.test(String(match.CODACTA).trim()) ? String(match.CODACTA).trim() : undefined) ||
    (match?.fcfActaId && /^\d{4,12}$/.test(String(match.fcfActaId).trim()) ? String(match.fcfActaId).trim() : undefined) ||
    (match?.actaId && /^\d{4,12}$/.test(String(match.actaId).trim()) ? String(match.actaId).trim() : undefined) ||
    (match?.fcfOfficialData?.codActa && /^\d{4,12}$/.test(String(match.fcfOfficialData.codActa).trim()) ? String(match.fcfOfficialData.codActa).trim() : undefined) ||
    extractActaIdFromText(rawOfficialUrl) ||
    extractActaIdFromText(rawActaUrl) ||
    extractActaIdFromText(rawMatchUrl) ||
    extractActaIdFromText(match?.id);

  const grupIdRaw =
    fallback?.grupId ||
    comp?.fcfGrupId ||
    match?.grupId ||
    match?.codGrupo ||
    tA?.fcfGroupId ||
    tA?.grupId ||
    tA?.fcfGrupId ||
    tB?.fcfGroupId ||
    tB?.grupId ||
    tB?.fcfGrupId ||
    '';
  const grupId = String(grupIdRaw || '').trim() || undefined;

  const clubId =
    String(
      fallback?.clubId ||
      match?.CODCLUB_CASA ||
      match?.CODCLUB_FUERA ||
      match?.fcfOfficialData?.CODCLUB_CASA ||
      match?.fcfOfficialData?.CODCLUB_FUERA ||
      tA?.fcfClubId ||
      tA?.fcfClubCode ||
      tB?.fcfClubId ||
      tB?.fcfClubCode ||
      ''
    ).trim() || undefined;

  const teamCode =
    String(
      fallback?.teamCode ||
      match?.CODEQUIPO_CASA ||
      match?.CODEQUIPO_FUERA ||
      match?.fcfOfficialData?.CODEQUIPO_CASA ||
      match?.fcfOfficialData?.CODEQUIPO_FUERA ||
      tA?.fcfTeamId ||
      tA?.codequipo ||
      tA?.fcfTeamCode ||
      tB?.fcfTeamId ||
      tB?.codequipo ||
      tB?.fcfTeamCode ||
      ''
    ).trim() || undefined;

  const temporadaId =
    resolveSeasonIdHint(fallback?.temporadaId) ||
    resolveSeasonIdHint(comp?.fcfSeasonId) ||
    resolveSeasonIdHint(comp?.season) ||
    resolveSeasonIdHint(match?.season) ||
    resolveSeasonIdHint(tA?.season) ||
    resolveSeasonIdHint(tB?.season);

  return { codActa, matchUrl: matchUrlCandidate, grupId, clubId, teamCode, temporadaId };
}

function hasDuplicateOfficialCards(cards?: any[]): boolean {
  if (!Array.isArray(cards) || cards.length < 2) return false;
  const seen = new Set<string>();
  for (const c of cards) {
    if (!c) continue;
    const pKey = String(c.playerName || c.player || '')
      .replace(/\s*\([^)]*\)\s*$/, '')
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '');
    const k = `${c.minute || 0}_${c.team || (c.isHome ? 'h' : 'a')}_${c.dorsal || pKey}_${c.type || (c.isRed ? 'RED' : 'YELLOW')}`;
    if (seen.has(k)) return true;
    seen.add(k);
  }
  return false;
}

/**
 * Single unified completeness check used across Competition Sync, Team Sync,
 * Club Audit Sync, Bulk Import, and Friendly/Cup Imports.
 */
export function matchNeedsActaHydration(match: any, opts?: { allowUnfinished?: boolean }): boolean {
  if (!match) return false;
  if (match.status === 'REST' || match.isRestDay || match.status === 'POSTPONED' || match.isPostponed) {
    return false;
  }
  const hasPlayedScore = match.scoreA !== undefined && match.scoreB !== undefined && match.scoreA !== null && match.scoreB !== null;
  const isPlayed = match.status === 'FINISHED' || hasPlayedScore;
  if (!opts?.allowUnfinished && !isPlayed) return false;

  const codActa =
    (match.codActa && String(match.codActa).trim() !== '0' ? String(match.codActa).trim() : '') ||
    (match.CODACTA && String(match.CODACTA).trim() !== '0' ? String(match.CODACTA).trim() : '');
  const hasUrl = isFcfActaUrlString(match.matchUrl) || isFcfActaUrlString(match.fcfOfficialData?.officialActaUrl) || isFcfActaUrlString(match.actaUrl);
  if (!codActa && !hasUrl) return false;

  const hasLocalRoster = Array.isArray(match.fcfOfficialData?.jugadores_equipo_local) && match.fcfOfficialData.jugadores_equipo_local.length > 0;
  const hasAwayRoster = Array.isArray(match.fcfOfficialData?.jugadores_equipo_visitante) && match.fcfOfficialData.jugadores_equipo_visitante.length > 0;
  const hasLineupArrays = Boolean(
    match.lineupA?.length &&
    match.lineupB?.length &&
    match.lineupDetailsA?.length &&
    match.lineupDetailsB?.length
  );
  const hasStaffChecked = Array.isArray(match.fcfOfficialData?.tecnicos_equipo_local);
  const hasRef = Boolean(match.referee && String(match.referee).trim());
  const hasOfficialUrl = isFcfActaUrlString(match.fcfOfficialData?.officialActaUrl);

  const totalGoals = Number(match.scoreA || 0) + Number(match.scoreB || 0);
  const existingGoalEvs = Array.isArray(match.events) ? match.events.filter((e: any) => e && e.type === 'GOAL') : [];
  const hasRealGoalEvs =
    existingGoalEvs.length > 0 &&
    !existingGoalEvs.every((g: any) => !g.playerName || /^gol(\s+(local|visitante))?$/i.test(String(g.playerName).trim()));
  const hasOfficialGoals = Array.isArray(match.fcfOfficialData?.officialGoals) && match.fcfOfficialData.officialGoals.length > 0;
  const dupCards = hasDuplicateOfficialCards(match.fcfOfficialData?.officialCards);

  return (
    !hasLocalRoster ||
    !hasAwayRoster ||
    !hasLineupArrays ||
    !hasStaffChecked ||
    !hasRef ||
    !hasOfficialUrl ||
    dupCards ||
    (totalGoals > 0 && (!hasOfficialGoals || !hasRealGoalEvs))
  );
}

/**
 * Checks whether applying a downloaded official acta meaningfully enriched or changed a match record.
 */
export function didActaHydrationChangeMatch(prev: any, next: any): boolean {
  if (!prev || !next) return Boolean(next && !prev);
  return (
    next.scoreA !== prev.scoreA ||
    next.scoreB !== prev.scoreB ||
    next.status !== prev.status ||
    next.referee !== prev.referee ||
    next.location !== prev.location ||
    next.venue !== prev.venue ||
    next.codActa !== prev.codActa ||
    (next.lineupA?.length || 0) !== (prev.lineupA?.length || 0) ||
    (next.lineupB?.length || 0) !== (prev.lineupB?.length || 0) ||
    (next.lineupDetailsA?.length || 0) !== (prev.lineupDetailsA?.length || 0) ||
    (next.lineupDetailsB?.length || 0) !== (prev.lineupDetailsB?.length || 0) ||
    (next.events?.length || 0) !== (prev.events?.length || 0) ||
    (next.fcfOfficialData?.jugadores_equipo_local?.length || 0) !== (prev.fcfOfficialData?.jugadores_equipo_local?.length || 0) ||
    (next.fcfOfficialData?.jugadores_equipo_visitante?.length || 0) !== (prev.fcfOfficialData?.jugadores_equipo_visitante?.length || 0) ||
    Array.isArray(next.fcfOfficialData?.tecnicos_equipo_local) !== Array.isArray(prev.fcfOfficialData?.tecnicos_equipo_local) ||
    (next.fcfOfficialData?.officialGoals?.length || 0) !== (prev.fcfOfficialData?.officialGoals?.length || 0) ||
    (next.fcfOfficialData?.officialCards?.length || 0) !== (prev.fcfOfficialData?.officialCards?.length || 0) ||
    JSON.stringify(next.fcfOfficialData?.officialGoals || []) !== JSON.stringify(prev.fcfOfficialData?.officialGoals || []) ||
    JSON.stringify(next.fcfOfficialData?.officialCards || []) !== JSON.stringify(prev.fcfOfficialData?.officialCards || []) ||
    next.fcfOfficialData?.officialActaUrl !== prev.fcfOfficialData?.officialActaUrl ||
    next.fcfOfficialData?.CAMPO !== prev.fcfOfficialData?.CAMPO
  );
}

/**
 * Sorts matches newest-first (by jornada descending, then date descending).
 */
export function sortMatchesNewestFirst<T extends { jornada?: any; date?: any }>(matches: T[]): T[] {
  return [...matches].sort((a, b) => {
    const jDiff = Number(b.jornada || 0) - Number(a.jornada || 0);
    if (jDiff !== 0) return jDiff;
    const da = String(a.date || '');
    const db = String(b.date || '');
    return db.localeCompare(da);
  });
}

/**
 * Partitions matches needing hydration into own-club matches (synchronous priority)
 * and remaining rival-vs-rival matches (background queue), both ordered newest-first.
 */
export function partitionMatchesForActaHydration<T extends { teamAId?: string; teamBId?: string; jornada?: any; date?: any }>(
  matches: T[],
  teams: any[],
  targetTeamIds?: Set<string>
): { priorityMatches: T[]; rivalMatches: T[] } {
  const ownTeamIds = targetTeamIds && targetTeamIds.size > 0
    ? targetTeamIds
    : new Set(teams.filter(t => t && !t.isRival && t.id).map(t => String(t.id)));

  const sorted = sortMatchesNewestFirst(matches);
  const priorityMatches: T[] = [];
  const rivalMatches: T[] = [];

  for (const m of sorted) {
    const isMine = Boolean(
      (m.teamAId && ownTeamIds.has(String(m.teamAId))) ||
      (m.teamBId && ownTeamIds.has(String(m.teamBId)))
    );
    if (isMine) priorityMatches.push(m);
    else rivalMatches.push(m);
  }

  return { priorityMatches, rivalMatches };
}

/**
 * Fetches an FCF match acta with automatic retry + exponential backoff on transient WAF/5xx/timeout errors,
 * adaptive circuit-breaker delay handling, and automatic fallback to /api/fcf/resolve-acta.
 */
export async function fetchFcfActaRobust(opts: FetchFcfActaOptions): Promise<FetchFcfActaResult> {
  const codActa = opts.codActa !== undefined && opts.codActa !== null ? String(opts.codActa).trim() : '';
  const queryUrl = String(opts.matchUrl || opts.officialActaUrl || '').trim();
  if (!codActa && !queryUrl) {
    return { ok: false, data: null, error: 'Sin identificador ni URL de acta FCF' };
  }

  const timeoutMs = opts.timeoutMs ?? 28000;
  const maxAttempts = Math.max(1, Math.min(4, opts.maxAttempts ?? 3));
  const qs = buildHintSearchParams(opts);
  let lastError = 'No se pudo descargar el acta desde la FCF';
  let lastRetryable = false;
  let lastCircuitOpen = false;
  let lastRetryAfterMs = 0;

  if (codActa) {
    const liveUrl = `/api/fcf/live/acta/${encodeURIComponent(codActa)}${qs.toString() ? `?${qs.toString()}` : ''}`;
    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      if (opts.shouldAbort && opts.shouldAbort()) {
        return { ok: false, data: null, error: 'Operación cancelada' };
      }
      try {
        const res = await fetch(liveUrl, { signal: AbortSignal.timeout(timeoutMs) });
        if (res.ok) {
          const json = await res.json();
          const payload = json?.data || json;
          if (payload && !json?.error && hasUsableActaPayload(payload)) {
            return { ok: true, data: payload, stale: Boolean(json?.stale) };
          }
          lastError = 'El acta devuelta por la FCF estaba vacía o incompleta';
          break;
        } else {
          let errBody: any = null;
          try {
            errBody = await res.json();
          } catch {}
          lastError = errBody?.error || `Error HTTP ${res.status} al descargar el acta`;
          lastCircuitOpen = Boolean(errBody?.circuitOpen);
          lastRetryAfterMs = Number(errBody?.retryAfterMs || 0);
          lastRetryable = Boolean(errBody?.retryable || res.status === 429 || res.status === 502 || res.status === 503 || res.status === 504);
          if (attempt < maxAttempts - 1 && lastRetryable && !lastCircuitOpen) {
            const jitter = Math.floor(Math.random() * 250);
            const waitMs = Math.min(5000, Math.max(700 * (attempt + 1), lastRetryAfterMs || 0) + jitter);
            await new Promise(r => setTimeout(r, waitMs));
            continue;
          }
          break;
        }
      } catch (err: any) {
        lastError = err?.name === 'TimeoutError'
          ? 'Tiempo de espera agotado al conectar con FCF'
          : (err?.message || 'Error de conexión con FCF');
        lastRetryable = true;
        if (attempt < maxAttempts - 1 && !(opts.shouldAbort && opts.shouldAbort())) {
          const waitMs = Math.min(4000, 750 * (attempt + 1) + Math.floor(Math.random() * 250));
          await new Promise(r => setTimeout(r, waitMs));
          continue;
        }
      }
    }
  }

  // Fallback: universal FCF acta resolver (pass both actaId and query URL when available)
  if (!lastCircuitOpen && !(opts.shouldAbort && opts.shouldAbort())) {
    try {
      const resolveParams = new URLSearchParams(qs);
      if (codActa) resolveParams.set('actaId', codActa);
      if (queryUrl) resolveParams.set('query', queryUrl);
      const resolveRes = await fetch(`/api/fcf/resolve-acta?${resolveParams.toString()}`, {
        signal: AbortSignal.timeout(timeoutMs)
      });
      if (resolveRes.ok) {
        const rJson = await resolveRes.json();
        const payload = rJson?.data || rJson?.acta || rJson;
        if (rJson?.success && payload && hasUsableActaPayload(payload)) {
          return { ok: true, data: payload };
        }
      } else {
        try {
          const rErr = await resolveRes.json();
          if (rErr?.error) lastError = rErr.error;
          if (rErr?.circuitOpen) lastCircuitOpen = true;
          if (rErr?.retryAfterMs) lastRetryAfterMs = Number(rErr.retryAfterMs);
          if (rErr?.retryable || resolveRes.status === 429 || resolveRes.status === 503) {
            lastRetryable = true;
          }
        } catch {}
      }
    } catch (err: any) {
      lastError = err?.name === 'TimeoutError'
        ? 'Tiempo de espera agotado al resolver el acta en FCF'
        : (err?.message || lastError);
      lastRetryable = true;
    }
  }

  return {
    ok: false,
    data: null,
    error: lastError,
    retryable: lastRetryable,
    circuitOpen: lastCircuitOpen,
    retryAfterMs: lastRetryAfterMs
  };
}

export interface AdaptiveBatchSignal {
  throttled?: boolean;
  circuitOpen?: boolean;
  retryAfterMs?: number;
}

/**
 * Executes batch acta downloads with bounded concurrency, adaptive pacing
 * that backs off when FCF WAF throttling is detected, and one automatic
 * cool-down retry pass for transiently throttled items.
 */
export async function runBatchedActaDownloads<T>(
  items: T[],
  worker: (item: T, index: number) => Promise<void | AdaptiveBatchSignal>,
  batchSize = 2,
  interBatchDelayMs = 150,
  shouldAbort?: () => boolean,
  options?: { retryThrottledPass?: boolean }
): Promise<void> {
  if (!Array.isArray(items) || items.length === 0) return;
  let currentDelayMs = Math.max(0, interBatchDelayMs);
  const retryQueue: Array<{ item: T; index: number }> = [];
  const enableRetryPass = options?.retryThrottledPass !== false;

  const runQueue = async (entries: Array<{ item: T; index: number }>, collectRetries: boolean) => {
    for (let i = 0; i < entries.length; i += batchSize) {
      if (shouldAbort && shouldAbort()) break;
      const batch = entries.slice(i, i + batchSize);
      const results = await Promise.allSettled(batch.map((entry) => worker(entry.item, entry.index)));

      let sawThrottle = false;
      let maxRetryAfterMs = 0;
      results.forEach((r, idx) => {
        if (r.status === 'fulfilled' && r.value && typeof r.value === 'object') {
          const isTransient = Boolean(r.value.circuitOpen || r.value.throttled);
          if (isTransient) {
            sawThrottle = true;
            if (collectRetries) retryQueue.push(batch[idx]);
          }
          if (r.value.retryAfterMs && r.value.retryAfterMs > maxRetryAfterMs) {
            maxRetryAfterMs = r.value.retryAfterMs;
          }
        }
      });

      if (sawThrottle) {
        currentDelayMs = Math.min(4500, Math.max(850, currentDelayMs * 1.8));
      } else if (currentDelayMs > interBatchDelayMs) {
        currentDelayMs = Math.max(interBatchDelayMs, Math.round(currentDelayMs * 0.75));
      }

      if (i + batchSize < entries.length && !(shouldAbort && shouldAbort())) {
        const waitMs = sawThrottle && maxRetryAfterMs > 0
          ? Math.min(6000, Math.max(currentDelayMs, maxRetryAfterMs))
          : currentDelayMs;
        if (waitMs > 0) {
          await new Promise(r => setTimeout(r, waitMs));
        }
      }
    }
  };

  await runQueue(items.map((item, index) => ({ item, index })), enableRetryPass);

  if (enableRetryPass && retryQueue.length > 0 && !(shouldAbort && shouldAbort())) {
    const cooldownMs = Math.min(5000, Math.max(1800, currentDelayMs));
    await new Promise(r => setTimeout(r, cooldownMs));
    currentDelayMs = Math.max(350, interBatchDelayMs * 2);
    await runQueue(retryQueue, false);
  }
}
