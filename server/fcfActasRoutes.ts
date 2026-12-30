import type { Express } from 'express';
import { ALL_FCF_COMPETITIONS_DIRECTORY } from '../src/lib/fcfCompetitionsDirectory.ts';
import {
  isAllowedFcfUrl,
  normalizeFcfMatchUrlPath,
  extractPartidosMap,
} from './fcfCore.ts';
import {
  persistActaHintToDisk,
  persistClosedActaToDisk,
  loadGroupSnapshotFromDisk,
} from './fcfCacheStore.ts';
import {
  detectTechnicalStaffRoleServer,
  doesMatchBelongToTeam,
  extractSeasonYearFromDateServer,
  extractTargetCategory,
  extractTeamLetter,
  formatPlayerDisplayNameServer,
  generatePlayerDeduplicationKeyServer,
  isRipollClubNameServer,
  isSameTeamFuzzyWithLetter,
  normalizeTeamText,
  resolveServerPlayerFcfId,
} from './fcfTeamIdentity.ts';

export interface FcfActaLookupHints {
  matchUrl?: string;
  grupId?: string;
  clubId?: string;
  teamCode?: string;
  temporadaId?: string;
}

export interface FcfActasDeps {
  customClubsCache: Map<string, any>;
  fcfActaHintsMap: Map<string, any>;
  fcfActaUrlMap: Map<string, string>;
  fcfActasCache: Map<string, any>;
  fcfClubSummaryCache: Map<string, any>;
  fcfGroupFullCache: Map<string, any>;
  fcfGroupSyncCache: Map<string, any>;
  fcfRawActaResponseCache: Map<string, any>;
  historicalActasResultCache: Map<string, any>;
  inFlightActaRequests: Map<string, Promise<any>>;
  enrichActaTeamIdentityFromCache: (actaObj: any, codActa: string | number | null | undefined, hints?: any) => any;
  fetchClubOverviewFromWebSsr: (clubId: string, temporadaId?: string, externalSignal?: AbortSignal) => Promise<any | null>;
  fetchClubTeamRosterFromWebSsr: (clubId: string, teamCode: string, temporadaId?: string) => Promise<any | null>;
  formatFcfShieldUrl: (urlOrName?: string) => string;
  getFcfCircuitState: () => { state: string; [key: string]: any };
  getKnownRipollGroupId: (teamCode: string, temporadaId: string) => string | undefined;
  getWafState: () => { consecutiveFcf202Count: number; lastFcf202At: number };
  isActaCompleteServer: (aData: any, expectedGoalsCount?: number) => boolean;
  parseFcfPartitHtmlToActa: (html: string, actaIdHint?: string, matchUrlHint?: string) => any | null;
  resolveFcfTemporadaId: (seasonOrTid?: string) => { primaryTid: string; fallbackTids: string[]; seasonYear: string };
  safeFetchFcf: <T = any>(url: string, fallbackValue?: T, ...rest: any[]) => Promise<T>;
  safeParseJson: <T = any>(text: string | null | undefined, fallback?: T) => T;
}

export function createFcfActasModule(deps: FcfActasDeps) {
  const {
    customClubsCache,
    fcfActaHintsMap,
    fcfActaUrlMap,
    fcfActasCache,
    fcfClubSummaryCache,
    fcfGroupFullCache,
    fcfGroupSyncCache,
    fcfRawActaResponseCache,
    historicalActasResultCache,
    inFlightActaRequests,
    enrichActaTeamIdentityFromCache,
    fetchClubOverviewFromWebSsr,
    fetchClubTeamRosterFromWebSsr,
    formatFcfShieldUrl,
    getFcfCircuitState,
    getKnownRipollGroupId,
    getWafState,
    isActaCompleteServer,
    parseFcfPartitHtmlToActa,
    resolveFcfTemporadaId,
    safeFetchFcf,
    safeParseJson,
  } = deps;

  async function resolveFcfMatchUrlForCodActa(
    actaId: string,
    hints?: FcfActaLookupHints,
    externalSignal?: AbortSignal
  ): Promise<string> {
    const hintUrl = normalizeFcfMatchUrlPath(hints?.matchUrl);
    if (hintUrl) {
      if (actaId) fcfActaUrlMap.set(actaId, hintUrl);
      return hintUrl;
    }

    if (actaId && actaId.includes('/partit/')) {
      const direct = normalizeFcfMatchUrlPath(actaId);
      if (direct) return direct;
    }

    if (actaId && fcfActaUrlMap.has(actaId)) {
      return fcfActaUrlMap.get(actaId)!;
    }

    const cachedHint = actaId ? fcfActaHintsMap.get(actaId) : undefined;
    if (cachedHint?.matchUrl) {
      fcfActaUrlMap.set(actaId, cachedHint.matchUrl);
      return cachedHint.matchUrl;
    }

    // Check in-memory group & club caches (instant, 0 network calls)
    for (const cachedGroup of fcfGroupSyncCache.values()) {
      const found = (cachedGroup?.payload?.matches || []).find((m: any) => String(m?.codActa || '') === actaId && m?.matchUrl);
      if (found?.matchUrl) {
        const norm = normalizeFcfMatchUrlPath(found.matchUrl);
        if (norm) {
          fcfActaUrlMap.set(actaId, norm);
          return norm;
        }
      }
    }
    for (const cachedFull of fcfGroupFullCache.values()) {
      const found = (cachedFull?.payload?.matches || []).find((m: any) => String(m?.codActa || '') === actaId && m?.matchUrl);
      if (found?.matchUrl) {
        const norm = normalizeFcfMatchUrlPath(found.matchUrl);
        if (norm) {
          fcfActaUrlMap.set(actaId, norm);
          return norm;
        }
      }
    }

    const grupIdToUse = hints?.grupId || cachedHint?.grupId || '';
    const tidToUse = hints?.temporadaId || cachedHint?.temporadaId || '22';
    // Friendly matches (grupId === '0' or /competicio/acta/) use SSR /ca/competicio/acta/<CODACTA> directly
    if (grupIdToUse === '0' || (hints?.matchUrl && hints.matchUrl.includes('/competicio/acta/'))) {
      return '';
    }
    if (grupIdToUse && !externalSignal?.aborted) {
      await safeFetchFcf<any>(`https://www.fcf.cat/api/competition/partidos?grupId=${encodeURIComponent(grupIdToUse)}&temporadaId=${encodeURIComponent(tidToUse)}`, null, 6000, externalSignal);
      if (fcfActaUrlMap.has(actaId)) return fcfActaUrlMap.get(actaId)!;
    }

    const clubIdToUse = hints?.clubId || cachedHint?.clubId || '';
    const teamCodeToUse = hints?.teamCode || cachedHint?.teamCode || '';
    if (clubIdToUse && teamCodeToUse && !externalSignal?.aborted) {
      await safeFetchFcf<any>(`https://www.fcf.cat/api/clubs/${encodeURIComponent(clubIdToUse)}/team/${encodeURIComponent(teamCodeToUse)}?temporadaId=${encodeURIComponent(tidToUse)}`, null, 6000, externalSignal);
      if (fcfActaUrlMap.has(actaId)) return fcfActaUrlMap.get(actaId)!;
    }

    return '';
  }

  async function fetchActaFromWebSsr(
    actaId: string,
    externalSignal?: AbortSignal,
    hints?: FcfActaLookupHints
  ): Promise<any> {
    if (externalSignal?.aborted) return null;

    const dedupKey = actaId && /^\d{4,12}$/.test(actaId)
      ? `acta_${actaId}`
      : (hints?.matchUrl ? `url_${normalizeFcfMatchUrlPath(hints.matchUrl)}` : '');

    if (dedupKey && inFlightActaRequests.has(dedupKey) && !externalSignal) {
      return inFlightActaRequests.get(dedupKey)!;
    }

    const runFetch = async (): Promise<any> => {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 30000);
      const onAbort = () => controller.abort();
      if (externalSignal) externalSignal.addEventListener('abort', onAbort, { once: true });

      const rscRequestHeaders: Record<string, string> = {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
        'Accept': '*/*',
        'Accept-Language': 'ca,es;q=0.9,en;q=0.8',
        'RSC': '1'
      };

      try {
        let resolvedMatchUrl = await resolveFcfMatchUrlForCodActa(actaId, hints, controller.signal);
        const urlsToTry: string[] = [];
        const pushUniqueUrl = (u: string) => {
          if (u && !urlsToTry.includes(u)) urlsToTry.push(u);
        };

        if (resolvedMatchUrl) {
          pushUniqueUrl(`https://www.fcf.cat/ca${resolvedMatchUrl}?_rsc`);
          pushUniqueUrl(`https://www.fcf.cat/ca${resolvedMatchUrl}?_rsc=`);
        }
        if (/^\d{5,12}$/.test(actaId)) {
          pushUniqueUrl(`https://www.fcf.cat/ca/competicio/acta/${encodeURIComponent(actaId)}?_rsc`);
          pushUniqueUrl(`https://www.fcf.cat/es/competicio/acta/${encodeURIComponent(actaId)}?_rsc`);
        }
        if (resolvedMatchUrl) {
          pushUniqueUrl(`https://www.fcf.cat/es${resolvedMatchUrl}?_rsc`);
        }

        for (const url of urlsToTry) {
          if (controller.signal.aborted) break;
          const res = await fetch(url, {
            headers: rscRequestHeaders,
            signal: controller.signal
          });
          if (!res.ok) continue;
          let payloadText = await res.text();
          let effectiveUrl = url;

          // Follow Next.js RSC NEXT_REDIRECT (e.g. /ca/competicio/acta/:id -> /ca/partit/...)
          const redirMatch = payloadText.match(/NEXT_REDIRECT;(?:replace|push);((?:\/ca|\/es)?\/partit\/[^"}\s\\;]+)/i);
          if (redirMatch) {
            const normalizedRedir = normalizeFcfMatchUrlPath(redirMatch[1]);
            if (normalizedRedir) {
              resolvedMatchUrl = normalizedRedir;
              if (/^\d{5,12}$/.test(actaId)) {
                fcfActaUrlMap.set(String(actaId), normalizedRedir);
                persistActaHintToDisk(String(actaId), {
                  matchUrl: normalizedRedir,
                  grupId: hints?.grupId || undefined,
                  temporadaId: hints?.temporadaId || undefined
                });
              }
              const redirCandidates = [
                `https://www.fcf.cat/ca${normalizedRedir}?_rsc`,
                `https://www.fcf.cat/ca${normalizedRedir}?_rsc=`
              ];
              for (const redirUrl of redirCandidates) {
                if (controller.signal.aborted) break;
                effectiveUrl = redirUrl;
                const redirRes = await fetch(redirUrl, {
                  headers: rscRequestHeaders,
                  signal: controller.signal
                });
                if (!redirRes.ok) continue;
                const redirText = await redirRes.text();
                if (redirText && (redirText.includes('TITULARS') || redirText.includes('lg:grid-cols-12') || redirText.includes('ÀRBITRES'))) {
                  payloadText = redirText;
                  break;
                }
              }
            }
          }

          const parsed = parseFcfPartitHtmlToActa(payloadText, actaId, resolvedMatchUrl);
          if (parsed?.data) {
            const hasRealContent =
              (parsed.data.jugadores_equipo_local?.length || 0) > 0 ||
              (parsed.data.jugadores_equipo_visitante?.length || 0) > 0 ||
              (parsed.data.goles?.length || 0) > 0 ||
              (parsed.data.tarjetas?.length || 0) > 0 ||
              (parsed.data.arbitros?.length || 0) > 0;
            if (hasRealContent) {
              const cacheKey = String(parsed.data.acta?.CODACTA || actaId);
              if (cacheKey) {
                enrichActaTeamIdentityFromCache(parsed.data, cacheKey, hints);
                fcfActasCache.set(cacheKey, parsed.data);
                persistClosedActaToDisk(cacheKey, parsed.data);
                if (resolvedMatchUrl) {
                  persistActaHintToDisk(cacheKey, {
                    matchUrl: resolvedMatchUrl,
                    grupId: hints?.grupId || parsed.data.CODGRUPO || undefined,
                    temporadaId: hints?.temporadaId || undefined
                  });
                }
              }
              return parsed;
            }
          }
        }
        return null;
      } catch {
        return null;
      } finally {
        clearTimeout(timeout);
        if (externalSignal) externalSignal.removeEventListener('abort', onAbort);
      }
    };

    if (dedupKey && !externalSignal) {
      const p = runFetch().finally(() => {
        inFlightActaRequests.delete(dedupKey);
      });
      inFlightActaRequests.set(dedupKey, p);
      return p;
    }

    return runFetch();
  }

  // Helper: Extract verified real players from historical match actas of past seasons
  interface HistoricalRosterResult {
    players: any[];
    technicalStaff?: any[];
    recoveredSeason: string;
    temporadaId?: string;
    source: string;
    actasCount: number;
    clubId?: string;
    teamCode?: string;
    teamName?: string;
    grupId?: string;
    competicioId?: string;
    compName?: string;
    groupName?: string;
    category?: string;
    matches?: any[];
  }

  async function extractPlayersFromHistoricalActas(params: {
    clubId: string;
    teamCode?: string;
    teamName?: string;
    category?: string;
    letter?: string;
    isFemenino?: boolean;
    targetSeason?: string;
    preferredSeasons?: string[];
    allSeasons?: boolean;
    signal?: AbortSignal;
  }): Promise<HistoricalRosterResult & { bySeason?: Record<string, any[]>; bySeasonStaff?: Record<string, any[]> }> {
    const { clubId, teamCode, teamName, category, letter, isFemenino, targetSeason, allSeasons, signal } = params;
    const normKeyName = normalizeTeamText(teamName || '').slice(0, 60);
    const normKeyLetter = String(letter || extractTeamLetter(teamName || '') || '').toUpperCase().trim();
    const normKeyFem = Boolean(isFemenino || /femeni|femení|femenin|\bdona\b|\bdones\b|femenina/i.test(`${category || ''} ${teamName || ''}`));
    const histCacheKey = `${clubId}_${teamCode || ''}_${normKeyName}_${category || ''}_${normKeyLetter}_${normKeyFem ? 'F' : 'M'}_${targetSeason || ''}_${Boolean(allSeasons)}`;
    const cachedHist = historicalActasResultCache.get(histCacheKey);
    if (cachedHist && (Date.now() - cachedHist.timestamp) < 5 * 60 * 1000) {
      return cachedHist.data;
    }

    let seasonsToTry: string[];
    if (targetSeason && !allSeasons) {
      const resSeason = resolveFcfTemporadaId(targetSeason);
      seasonsToTry = [resSeason.primaryTid];
    } else if (targetSeason && allSeasons) {
      const primaryTid = resolveFcfTemporadaId(targetSeason).primaryTid;
      const baseTids = params.preferredSeasons || ['22', '21'];
      seasonsToTry = [primaryTid, ...baseTids.filter(t => t !== primaryTid)];
    } else {
      seasonsToTry = params.preferredSeasons || ['22', '21'];
    }

    const playersMap = new Map<string, any>();
    const technicalStaffMap = new Map<string, any>();
    const bySeasonMap: Record<string, Map<string, any>> = {};
    const bySeasonStaffMap: Record<string, Map<string, any>> = {};
    let recoveredSeason = '';
    let recoveredSeasonId = '';
    let actasFoundCount = 0;
    let resolvedGrupId = '';
    let resolvedCompId = '';
    let resolvedCompName = '';
    let resolvedGroupName = '';
    let resolvedTeamCode = teamCode || '';
    let resolvedTeamName = teamName || '';
    const collectedMatches: any[] = [];

    if ((!clubId && !teamCode) || signal?.aborted) return { players: [], technicalStaff: [], recoveredSeason: '', source: '', actasCount: 0, bySeason: {}, bySeasonStaff: {} };

    const isCleanPlayerName = (n?: string) => {
      if (!n) return false;
      const s = n.trim().toLowerCase();
      if (s.length < 3) return false;
      if (/^(jugador|jugadora|jugador\/a|desconegut|sense nom|vacante|cap jugador|n\/a|null|undefined|---|\.|\?)$/i.test(s)) return false;
      if (/^(entrenador|delegat|delegat de camp|delegat de club|auxiliar|metge|fisioterapeuta|preparador|cos tècnic|encarregat|president|vicepresident|secretari|tresorer|vocal|arbitre|àrbitre)/i.test(s)) return false;
      if (/^(entrenador:|delegat:|auxiliar:|d:|e:)/i.test(s)) return false;
      return true;
    };

    for (const tid of seasonsToTry) {
      if (signal?.aborted) break;
      if (!allSeasons && playersMap.size >= 10) break;

      try {
        const rawInputCode = String(teamCode || '').trim();
        const hasExplicitTeamCode = Boolean(rawInputCode && !rawInputCode.startsWith('local_') && !rawInputCode.includes('infantil_b') && /^\d+$/.test(rawInputCode));
        let targetCode = hasExplicitTeamCode ? rawInputCode : '';

        let clubTeams: any[] = [];
        if (clubId) {
          const clubSummaryKey = `${clubId}_${tid}`;
          const cachedSummary = fcfClubSummaryCache.get(clubSummaryKey);
          let clubRes: any;
          if (cachedSummary && (Date.now() - cachedSummary.timestamp) < 5 * 60 * 1000) {
            clubRes = cachedSummary.data;
          } else {
            clubRes = await safeFetchFcf<any>(`https://www.fcf.cat/api/clubs/${encodeURIComponent(clubId)}?temporadaId=${encodeURIComponent(tid)}`, {}, 7000, signal);
            if ((!clubRes?.data?.teams || clubRes.data.teams.length === 0) && !signal?.aborted) {
              const ssrClubRes = await fetchClubOverviewFromWebSsr(clubId, tid, signal);
              if (ssrClubRes?.data?.teams?.length > 0) {
                clubRes = ssrClubRes;
              }
            }
            if (clubRes?.data && (Array.isArray(clubRes.data.teams) && clubRes.data.teams.length > 0)) {
              fcfClubSummaryCache.set(clubSummaryKey, { timestamp: Date.now(), data: clubRes });
            }
          }
          if (signal?.aborted) break;
          clubTeams = clubRes?.data?.teams || [];
        }

        const expectedCat = extractTargetCategory('', category || '', teamName || '');
        const expectedLetter = String(letter || extractTeamLetter(teamName || '') || '').toUpperCase().trim();
        const expectedIsFem = Boolean(isFemenino || /femeni|femení|femenin|\bdona\b|\bdones\b|femenina/i.test(`${category || ''} ${teamName || ''}`));

        const findMatchingTeamInClub = (teamsList: any[]) => teamsList.find((ct: any) => {
          const cat = String(ct.categoria_nombre || ct.category || '');
          const name = String(ct.nombre_equipo || ct.nombre || '');
          const ctLetter = String(ct.letra_equipo || ct.letra || ct.letter || extractTeamLetter(name) || 'A').toUpperCase().trim();
          const ctIsFem = Boolean(ct.isFemenino || /femeni|femení|femenin|\bdona\b|\bdones\b|femenina/i.test(`${cat} ${name}`));
          if (expectedIsFem !== ctIsFem) return false;
          if (expectedLetter && ctLetter !== expectedLetter) return false;
          const ctCat = extractTargetCategory('', cat, name);
          if (expectedCat && ctCat && expectedCat !== ctCat) return false;
          if (teamName) {
            return isSameTeamFuzzyWithLetter(name, teamName, category || '', expectedLetter);
          }
          return Boolean(expectedCat && ctCat === expectedCat);
        });

        if (Array.isArray(clubTeams) && clubTeams.length > 0) {
          if (hasExplicitTeamCode) {
            const exactInClub = clubTeams.find((ct: any) => String(ct.codequipo || ct.id || '') === rawInputCode);
            if (exactInClub && !resolvedTeamName && exactInClub.nombre_equipo) {
              resolvedTeamName = exactInClub.nombre_equipo;
            }
            // NEVER overwrite an explicit numeric teamCode with a different team from clubTeams (prevents rival or cross-category leaks!)
          } else if (expectedCat || teamName) {
            const match = findMatchingTeamInClub(clubTeams);
            if (match?.codequipo) {
              targetCode = String(match.codequipo);
              if (!resolvedTeamName && match.nombre_equipo) resolvedTeamName = match.nombre_equipo;
            }
          }
        }

        if (!targetCode && hasExplicitTeamCode) {
          targetCode = rawInputCode;
        }

        // If still no explicit code and club is Ripoll (15788) looking explicitly for Ripoll Infantil:
        const catAndNameStr = `${category || ''} ${teamName || ''}`.toLowerCase();
        if (!hasExplicitTeamCode && !targetCode && clubId === '15788' && isRipollClubNameServer(teamName || '') && catAndNameStr.includes('infantil')) {
          targetCode = /\b(b|segona)\b/i.test(catAndNameStr) ? '50906215' : '48440825';
        }

        if (!targetCode) continue;
        if (!resolvedTeamCode) resolvedTeamCode = targetCode;

        const tRes = clubId
          ? await safeFetchFcf<any>(`https://www.fcf.cat/api/clubs/${encodeURIComponent(clubId)}/team/${encodeURIComponent(targetCode)}?temporadaId=${encodeURIComponent(tid)}`, {}, 7000, signal)
          : null;
        if (signal?.aborted) break;
        let tData = tRes?.data || {};
        const tApiCode = String(tData?.info?.CODEQUIPO || tData?.info?.codequipo || '').trim();
        if (tApiCode && tApiCode !== '0' && tApiCode !== String(targetCode).trim()) {
          tData = {};
        }
        const expectedTidSeason = resolveFcfTemporadaId(tid).seasonYear;

        if ((!Array.isArray(tData.matches) || tData.matches.length === 0) && clubId && !signal?.aborted) {
          const ssrTeam = await fetchClubTeamRosterFromWebSsr(clubId, targetCode, tid);
          const ssrCode = String(ssrTeam?.data?.info?.CODEQUIPO || ssrTeam?.data?.info?.codequipo || '').trim();
          if (ssrTeam?.data && (!ssrCode || ssrCode === '0' || ssrCode === String(targetCode).trim())) {
            tData = {
              ...tData,
              ...ssrTeam.data,
              players: (Array.isArray(tData.players) && tData.players.length > 0) ? tData.players : (ssrTeam.data.players || []),
              matches: (Array.isArray(tData.matches) && tData.matches.length > 0) ? tData.matches : (ssrTeam.data.matches || []),
              tecnicos: (Array.isArray(tData.tecnicos) && tData.tecnicos.length > 0) ? tData.tecnicos : (ssrTeam.data.tecnicos || [])
            };
          }
        }

        let rawMatches = (tData.matches || []).filter((m: any) => {
          if (!targetSeason || allSeasons) return true;
          const mSeason = extractSeasonYearFromDateServer(m.COMIENZO1 || m.FECHA || m.FECHA_JORNADA || m.COMIENZO);
          if (!mSeason) return expectedTidSeason === '2026-2027';
          return mSeason === expectedTidSeason;
        });

        // Fallback / supplement: if /team/:code has fewer than 14 matches with CODACTA, look up group matches via /api/competition/partidos & disk cache
        if (rawMatches.filter((m: any) => m.CODACTA && m.CODACTA !== '0').length < 14 && !signal?.aborted) {
          const candGroupIds = new Set<string>();
          for (const tm of (tData.matches || [])) {
            if (tm?.CODGRUPO && String(tm.CODGRUPO) !== '0') candGroupIds.add(String(tm.CODGRUPO));
          }
          const knownRipollGrpCand = getKnownRipollGroupId(targetCode, String(tid));
          if (knownRipollGrpCand) {
            candGroupIds.add(knownRipollGrpCand);
          }
          for (const cVal of customClubsCache.values()) {
            const foundT = (cVal?.teams || []).find((ct: any) => String(ct.codequipo || ct.id || '') === String(targetCode));
            for (const rg of (foundT?.realGroups || [])) {
              if (rg?.grupId && (!rg.seasonYear || rg.seasonYear === expectedTidSeason)) {
                candGroupIds.add(String(rg.grupId));
              }
            }
          }
          if (candGroupIds.size === 0 && (category || teamName)) {
            const normCatLower = `${category || ''} ${teamName || ''}`.toLowerCase();
            const dirMatches = ALL_FCF_COMPETITIONS_DIRECTORY.filter((d: any) => {
              if (d.seasonId && d.seasonId !== tid) return false;
              const dFem = d.disciplinaId === '19308236-fem' || /femeni|femení|femenin/i.test(d.name || d.categoryName || '');
              if (expectedIsFem !== dFem) return false;
              const dName = `${d.name || ''} ${d.categoryName || ''}`.toLowerCase();
              if (expectedCat && extractTargetCategory('', dName, '') !== expectedCat) return false;
              if (normCatLower.includes('preferent') && dName.includes('preferent')) return true;
              if (normCatLower.includes('primera') && dName.includes('primera')) return true;
              if (normCatLower.includes('segona') && dName.includes('segona')) return true;
              return Boolean(expectedCat);
            });
            for (const dm of dirMatches.slice(0, 2)) {
              if (dm.grupId) candGroupIds.add(String(dm.grupId));
            }
          }

          const existingHistActas = new Set<string>(
            rawMatches.map((rm: any) => String(rm.CODACTA || rm.codActa || '').trim()).filter((c: string) => c && c !== '0')
          );
          const extraGroupMatches: any[] = [];
          for (const gId of Array.from(candGroupIds).slice(0, 2)) {
            if (signal?.aborted) break;
            let pMap: Record<string, any[]> = {};
            const snapKey = `${gId}_${tid}`;
            const cachedSnap =
              fcfGroupSyncCache.get(snapKey) ||
              loadGroupSnapshotFromDisk('sync', snapKey) ||
              loadGroupSnapshotFromDisk('full', `${snapKey}_0_F`) ||
              loadGroupSnapshotFromDisk('full', `${snapKey}_1_F`);
            const snapMatches = cachedSnap?.payload?.matches;
            if (Array.isArray(snapMatches) && snapMatches.length > 0) {
              for (const m of snapMatches) {
                const mActa = String(m.CODACTA || m.codActa || '').trim();
                if (mActa && existingHistActas.has(mActa)) continue;
                if (doesMatchBelongToTeam(m, targetCode, resolvedTeamName || teamName || '', category || '', expectedLetter)) {
                  if (mActa) existingHistActas.add(mActa);
                  extraGroupMatches.push({
                    ...m,
                    CODACTA: m.CODACTA || m.codActa,
                    MATCH_URL: m.MATCH_URL || m.matchUrl,
                    CODGRUPO: m.CODGRUPO || m.codGrupo || gId,
                    NOMBRE_CASA: m.NOMBRE_CASA || m.homeTeam,
                    NOMBRE_FUERA: m.NOMBRE_FUERA || m.awayTeam,
                    CODEQUIPO_CASA: m.CODEQUIPO_CASA || m.codEquipoCasa,
                    CODEQUIPO_FUERA: m.CODEQUIPO_FUERA || m.codEquipoFuera,
                    GOLES_CASA: m.GOLES_CASA ?? m.homeScore,
                    GOLES_FUERA: m.GOLES_FUERA ?? m.awayScore,
                    COMIENZO1: m.COMIENZO1 || m.FECHA || m.date,
                    CERRADA: m.CERRADA ?? (m.status === 'FINISHED' ? '1' : '0')
                  });
                }
              }
            }
            if (extraGroupMatches.length === 0) {
              const pRes = await safeFetchFcf<any>(`https://www.fcf.cat/api/competition/partidos?grupId=${encodeURIComponent(gId)}&temporadaId=${encodeURIComponent(tid)}`, {}, 7000, signal);
              pMap = extractPartidosMap(pRes);
              for (const roundList of Object.values(pMap)) {
                for (const m of roundList) {
                  if (doesMatchBelongToTeam(m, targetCode, resolvedTeamName || teamName || '', category || '', expectedLetter)) {
                    const mS = extractSeasonYearFromDateServer(m.COMIENZO1 || m.FECHA || m.FECHA_JORNADA || m.COMIENZO);
                    if (!mS || mS === expectedTidSeason) {
                      extraGroupMatches.push(m);
                    }
                  }
                }
              }
            }
          }
          if (extraGroupMatches.length > 0) {
            rawMatches = extraGroupMatches;
          }
        }

        const playedMatches = rawMatches.filter((m: any) => m.CODACTA && m.CODACTA !== '0' && (m.GOLES_CASA !== null || m.GOLES_FUERA !== null || String(m.CERRADA) === '1' || String(m.ESTADO) === '1'));
        const maxActasPerSeason = allSeasons ? 8 : 12;
        let actasMatches = (playedMatches.length > 0 ? playedMatches : rawMatches.filter((m: any) => m.CODACTA && m.CODACTA !== '0')).slice(0, maxActasPerSeason);

        // Build strict set of known group IDs belonging to targetCode (used to block cross-team disk-cache leaks!)
        const knownGroupsForTarget = new Set<string>();
        for (const tm of (tData.matches || [])) {
          if (tm?.CODGRUPO && String(tm.CODGRUPO) !== '0') knownGroupsForTarget.add(String(tm.CODGRUPO));
        }
        const knownRipollGrpForTarget = getKnownRipollGroupId(targetCode, String(tid));
        if (knownRipollGrpForTarget) {
          knownGroupsForTarget.add(knownRipollGrpForTarget);
        }
        for (const cVal of customClubsCache.values()) {
          const foundT = (cVal?.teams || []).find((ct: any) => String(ct.codequipo || ct.id || '') === String(targetCode));
          for (const rg of (foundT?.realGroups || [])) {
            if (rg?.grupId && String(rg.grupId) !== '0' && (!rg.seasonYear || rg.seasonYear === expectedTidSeason)) {
              knownGroupsForTarget.add(String(rg.grupId));
            }
          }
        }
        for (const [snapKey, snapEntry] of fcfGroupFullCache.entries()) {
          const gTeams = snapEntry?.payload?.teams || [];
          if (gTeams.some((gt: any) => String(gt?.codequipo || gt?.id || '') === String(targetCode))) {
            const gId = String(snapEntry?.payload?.grupId || snapKey.split('_')[0] || '').trim();
            if (gId && gId !== '0') knownGroupsForTarget.add(gId);
          }
        }

        // Final disk-cache acta fallback: scan cached closed actas for matching season + STRICT team identity
        if (actasMatches.length === 0) {
          const cachedActasForTeam: any[] = [];
          for (const [cActaId, cActaData] of fcfActasCache.entries()) {
            if (!cActaData || !isActaCompleteServer(cActaData)) continue;
            const aDt = cActaData.partido?.FECHA || cActaData.acta?.FECHA || cActaData.FECHA || '';
            const aS = extractSeasonYearFromDateServer(aDt);
            if (aS && aS !== expectedTidSeason) continue;

            // Enrich missing team codes from verified group/match identity maps before matching
            enrichActaTeamIdentityFromCache(cActaData, cActaId);

            const lCode = String(cActaData.equipo_local?.CODEQUIPO || cActaData.CODEQUIPO_CASA || '').trim();
            const vCode = String(cActaData.equipo_visitante?.CODEQUIPO || cActaData.CODEQUIPO_FUERA || '').trim();
            const lName = String(cActaData.equipo_local?.NOMBRE_EQUIPO || '');
            const vName = String(cActaData.equipo_visitante?.NOMBRE_EQUIPO || '');
            const actaCompStr = `${cActaData.COMPETICION || cActaData.acta?.COMPETICION || ''} ${cActaData.nombre_competicion || ''} ${cActaData.nombre_grupo || ''} ${cActaData.acta?.GRUPO || ''} ${cActaData.MATCH_URL || ''}`;
            const actaGrupId = String(cActaData.CODGRUPO || cActaData.acta?.CODGRUPO || '').trim();

            const matchByCode = (lCode && lCode !== '0' && lCode === targetCode) || (vCode && vCode !== '0' && vCode === targetCode);

            let matchByName = false;
            if (!matchByCode && !lCode && !vCode && (resolvedTeamName || teamName)) {
              // 1. If we know the target team's real group(s), NEVER pull an uncoded acta from a different group
              if (knownGroupsForTarget.size > 0 && actaGrupId && actaGrupId !== '0' && !knownGroupsForTarget.has(actaGrupId)) {
                continue;
              }
              // 2. If targetCode is explicitly numeric and the cached acta belongs to a league group NOT verified for targetCode, skip!
              if (hasExplicitTeamCode && actaGrupId && actaGrupId !== '0' && !knownGroupsForTarget.has(actaGrupId)) {
                continue;
              }
              // 3. Strictly verify category & gender compatibility against the acta's competition metadata
              const actaCat = extractTargetCategory(actaCompStr, '', '');
              if (expectedCat && (!actaCat || expectedCat !== actaCat)) continue;
              const actaIsFem = /femeni|femení|femenin|\bdona\b|\bdones\b|femenina/i.test(actaCompStr);
              if (actaCompStr.trim() && expectedIsFem !== actaIsFem && (expectedIsFem || actaIsFem)) continue;

              matchByName = Boolean(
                isSameTeamFuzzyWithLetter(lName, resolvedTeamName || teamName || '', category || '', expectedLetter) ||
                isSameTeamFuzzyWithLetter(vName, resolvedTeamName || teamName || '', category || '', expectedLetter)
              );
            }

            if (matchByCode || matchByName) {
              cachedActasForTeam.push({
                CODACTA: String(cActaData.acta?.CODACTA || cActaId),
                MATCH_URL: cActaData.MATCH_URL || cActaData.matchUrl,
                CODGRUPO: actaGrupId,
                NOMBRE_CASA: lName,
                NOMBRE_FUERA: vName,
                CODEQUIPO_CASA: lCode,
                CODEQUIPO_FUERA: vCode,
                GOLES_CASA: cActaData.GOLES_CASA,
                GOLES_FUERA: cActaData.GOLES_FUERA,
                FECHA: aDt,
                CERRADA: '1',
                ESTADO: '1'
              });
            }
            if (cachedActasForTeam.length >= maxActasPerSeason) break;
          }
          actasMatches = cachedActasForTeam;
        }

        if (actasMatches.length === 0) continue;

        actasFoundCount += actasMatches.length;

        const histWafTripped = () => ((getWafState().consecutiveFcf202Count >= 3 && Date.now() - getWafState().lastFcf202At < 15000));
        const actasData: Array<PromiseSettledResult<any>> = new Array(actasMatches.length);
        const histBatchSize = 3;
        for (let b = 0; b < actasMatches.length; b += histBatchSize) {
          if (signal?.aborted) break;
          const slice = actasMatches.slice(b, b + histBatchSize);
          const batchResults = await Promise.allSettled(
            slice.map(async (m: any) => {
              if (signal?.aborted) return null;
              const cachedA = fcfActasCache.get(String(m.CODACTA));
              if (cachedA && isActaCompleteServer(cachedA)) return { data: cachedA };
              if (histWafTripped()) return null;
              const ssr = await fetchActaFromWebSsr(String(m.CODACTA), signal, {
                matchUrl: m.MATCH_URL || m.matchUrl,
                grupId: m.CODGRUPO ? String(m.CODGRUPO) : undefined,
                clubId,
                teamCode: targetCode,
                temporadaId: tid
              });
              if (ssr || signal?.aborted || histWafTripped()) return ssr;
              return await safeFetchFcf<any>(`https://www.fcf.cat/api/acta/${encodeURIComponent(m.CODACTA)}`, null, 7000, signal);
            })
          );
          for (let k = 0; k < batchResults.length; k++) {
            actasData[b + k] = batchResults[k];
          }
        }
        if (signal?.aborted) break;

        const seasonLabelFallback = resolveFcfTemporadaId(tid).seasonYear;

        for (let i = 0; i < actasData.length; i++) {
          const item = actasData[i];
          if (item && item.status === 'fulfilled' && item.value) {
            const a = item.value.data || item.value;
            const m = actasMatches[i];

            const dateStr = m.COMIENZO1 || m.FECHA || m.FECHA_JORNADA || m.COMIENZO || a.partido?.FECHA || a.acta?.FECHA || a.info?.FECHA || a.FECHA || '';
            const matchSeasonLabel = extractSeasonYearFromDateServer(dateStr) || seasonLabelFallback;

            if (targetSeason && !allSeasons && matchSeasonLabel !== targetSeason) {
              continue;
            }

            if (!bySeasonMap[matchSeasonLabel]) {
              bySeasonMap[matchSeasonLabel] = new Map<string, any>();
            }

            // Ensure cached acta payload has verified team codes before choosing home vs away side
            enrichActaTeamIdentityFromCache(a, m.CODACTA);

            const localName = a.equipo_local?.NOMBRE_EQUIPO || m.NOMBRE_CASA || '';
            const awayName = a.equipo_visitante?.NOMBRE_EQUIPO || m.NOMBRE_FUERA || '';
            const aLocalCode = String(a.equipo_local?.CODEQUIPO || a.CODEQUIPO_CASA || '').trim();
            const aAwayCode = String(a.equipo_visitante?.CODEQUIPO || a.CODEQUIPO_FUERA || '').trim();
            const mLocalCode = String(m.CODEQUIPO_CASA || '').trim();
            const mAwayCode = String(m.CODEQUIPO_FUERA || '').trim();
            const hasTeamIds = Boolean((mLocalCode && mLocalCode !== '0') || (mAwayCode && mAwayCode !== '0') || (aLocalCode && aLocalCode !== '0') || (aAwayCode && aAwayCode !== '0'));
            const codeMatchHome = (mLocalCode && mLocalCode === String(targetCode)) || (aLocalCode && aLocalCode === String(targetCode));
            const codeMatchAway = (mAwayCode && mAwayCode === String(targetCode)) || (aAwayCode && aAwayCode === String(targetCode));
            const actaCompStrCheck = `${a.COMPETICION || a.acta?.COMPETICION || ''} ${a.nombre_competicion || ''} ${a.nombre_grupo || ''} ${a.acta?.GRUPO || ''} ${a.MATCH_URL || m.MATCH_URL || ''}`;
            if (!hasTeamIds) {
              const actaCatCheck = extractTargetCategory(actaCompStrCheck, '', '');
              if (expectedCat && (!actaCatCheck || expectedCat !== actaCatCheck)) continue;
              const actaIsFemCheck = /femeni|femení|femenin|\bdona\b|\bdones\b|femenina/i.test(actaCompStrCheck);
              if (actaCompStrCheck.trim() && expectedIsFem !== actaIsFemCheck && (expectedIsFem || actaIsFemCheck)) continue;
            }
            const isHome = hasTeamIds
              ? Boolean(codeMatchHome)
              : Boolean((resolvedTeamName || teamName) && isSameTeamFuzzyWithLetter(localName, resolvedTeamName || teamName || '', category || '', expectedLetter));
            const isAway = hasTeamIds
              ? Boolean(codeMatchAway)
              : Boolean((resolvedTeamName || teamName) && isSameTeamFuzzyWithLetter(awayName, resolvedTeamName || teamName || '', category || '', expectedLetter));

            if ((!isHome && !isAway) || (isHome && isAway)) continue;

            if (!resolvedTeamName) {
              resolvedTeamName = isHome ? localName : awayName;
            }
            if (!resolvedGrupId) {
              resolvedGrupId = String(a.acta?.CODGRUPO || m.CODGRUPO || '');
            }
            if (!resolvedCompId) {
              resolvedCompId = String(a.acta?.CODCOMPETICION || m.CODCOMPETICION || '');
            }
            if (!resolvedCompName) {
              resolvedCompName = String(m.NOMBRE_COMPETICION || a.acta?.COMPETICION || category || '');
            }
            if (!resolvedGroupName) {
              resolvedGroupName = String(m.GRUPO || a.acta?.GRUPO || 'Grup Únic');
            }

            const resolvedMatchUrlPath = normalizeFcfMatchUrlPath(m.MATCH_URL || m.matchUrl || a.MATCH_URL || a.matchUrl) || (m.CODACTA ? fcfActaUrlMap.get(String(m.CODACTA)) || '' : '');
            collectedMatches.push({
              codActa: m.CODACTA,
              matchUrl: resolvedMatchUrlPath || undefined,
              officialActaUrl: resolvedMatchUrlPath
                ? `https://www.fcf.cat/ca${resolvedMatchUrlPath}`
                : (m.CODACTA && String(m.CODACTA) !== '0' ? `https://www.fcf.cat/ca/competicio/acta/${encodeURIComponent(String(m.CODACTA))}` : undefined),
              jornada: m.JORNADA || '',
              date: dateStr,
              homeTeam: localName,
              awayTeam: awayName,
              homeScore: m.GOLES_CASA !== undefined && m.GOLES_CASA !== null ? String(m.GOLES_CASA) : undefined,
              awayScore: m.GOLES_FUERA !== undefined && m.GOLES_FUERA !== null ? String(m.GOLES_FUERA) : undefined,
              venue: m.CAMPO || '',
              isHome,
              seasonLabel: matchSeasonLabel
            });

            // 1. Process technical staff from match acta
            const staffList = isHome 
              ? (a.tecnicos_equipo_local || a.oficiales_equipo_local || []) 
              : (a.tecnicos_equipo_visitante || a.oficiales_equipo_visitante || []);

            for (const s of staffList) {
              let sRawName = (s.nombre || s.nom || s.NOMBRE || '').trim();
              if (!isCleanPlayerName(sRawName)) continue;
              const sRoleCode = String(s.tipo_nombre || s.cargo || s.carrec || s.tipo_licencia || s.rol || '').trim();
              const { cleanName, role } = detectTechnicalStaffRoleServer(sRawName, sRoleCode);
              const cleanStaffName = formatPlayerDisplayNameServer(cleanName || sRawName);
              if (cleanStaffName && cleanStaffName.length >= 2) {
                const staffKey = generatePlayerDeduplicationKeyServer(cleanStaffName);
                const finalRole = role || (sRoleCode === 'D' || sRoleCode === 'DS' || sRoleCode === 'DCS' ? 'Delegado' : (sRoleCode === 'EST' || sRoleCode === 'E' ? 'Entrenador' : 'Cuerpo Técnico'));
                const staffObj = {
                  id: String(s.id || staffKey),
                  name: cleanStaffName,
                  role: finalRole,
                  license: s.licencia || s.llicencia || s.tipo_licencia || '',
                  matchesPlayed: 1,
                  sourceSeason: matchSeasonLabel
                };

                if (!technicalStaffMap.has(staffKey)) {
                  technicalStaffMap.set(staffKey, { ...staffObj });
                } else {
                  technicalStaffMap.get(staffKey).matchesPlayed = (technicalStaffMap.get(staffKey).matchesPlayed || 1) + 1;
                }

                if (!bySeasonStaffMap[matchSeasonLabel]) {
                  bySeasonStaffMap[matchSeasonLabel] = new Map<string, any>();
                }
                const seasonStaffMap = bySeasonStaffMap[matchSeasonLabel];
                if (!seasonStaffMap.has(staffKey)) {
                  seasonStaffMap.set(staffKey, { ...staffObj });
                } else {
                  seasonStaffMap.get(staffKey).matchesPlayed = (seasonStaffMap.get(staffKey).matchesPlayed || 1) + 1;
                }
              }
            }

            // 2. Process players from match acta (strictly separating anyone with staff role)
            const pList = isHome ? (a.jugadores_equipo_local || []) : (a.jugadores_equipo_visitante || []);

            for (const p of pList) {
              let rawName = (p.nombre || p.nom || p.NOMBRE || '').trim();
              if (!isCleanPlayerName(rawName)) continue;

              const pRole = String(p.posicion || p.posicio || p.cargo || p.carrec || p.tipo_nombre || p.tipo || '').trim();
              const staffCheck = detectTechnicalStaffRoleServer(rawName, pRole);
              if (staffCheck.isStaff) {
                const cleanStaffName = formatPlayerDisplayNameServer(staffCheck.cleanName || rawName);
                if (cleanStaffName && cleanStaffName.length >= 2) {
                  const staffKey = generatePlayerDeduplicationKeyServer(cleanStaffName);
                  const staffObj = {
                    id: String(p.id || staffKey),
                    name: cleanStaffName,
                    role: staffCheck.role || 'Cuerpo Técnico',
                    matchesPlayed: 1,
                    sourceSeason: matchSeasonLabel
                  };
                  if (!technicalStaffMap.has(staffKey)) {
                    technicalStaffMap.set(staffKey, { ...staffObj });
                  } else {
                    technicalStaffMap.get(staffKey).matchesPlayed = (technicalStaffMap.get(staffKey).matchesPlayed || 1) + 1;
                  }
                  if (!bySeasonStaffMap[matchSeasonLabel]) {
                    bySeasonStaffMap[matchSeasonLabel] = new Map<string, any>();
                  }
                  const seasonStaffMap = bySeasonStaffMap[matchSeasonLabel];
                  if (!seasonStaffMap.has(staffKey)) {
                    seasonStaffMap.set(staffKey, { ...staffObj });
                  } else {
                    seasonStaffMap.get(staffKey).matchesPlayed = (seasonStaffMap.get(staffKey).matchesPlayed || 1) + 1;
                  }
                }
                continue; // Do NOT add as player!
              }

              const formattedName = formatPlayerDisplayNameServer(rawName);
              const pKey = generatePlayerDeduplicationKeyServer(formattedName);
              if (technicalStaffMap.has(pKey) || bySeasonStaffMap[matchSeasonLabel]?.has(pKey)) continue;

              const pIdVal = resolveServerPlayerFcfId(p.id || p.codjugador || p.idjugador || p.id_jugador, formattedName);
              const isGK = p.portero === 1 || p.portero === '1' || p.posicion === 'Porter' || p.posicio === 'Porter';
              const dorsalVal = p.dorsal && p.dorsal !== '0' ? String(p.dorsal) : '';

              // Global map
              if (!playersMap.has(pKey)) {
                playersMap.set(pKey, {
                  id: pIdVal,
                  idFcf: pIdVal,
                  idjugador: pIdVal,
                  name: formattedName,
                  dorsal: dorsalVal,
                  number: dorsalVal ? parseInt(dorsalVal, 10) : undefined,
                  position: isGK ? 'Portero' : 'Jugador de Campo',
                  isGoalkeeper: isGK,
                  isCaptain: p.capitan === 1 || p.capitan === '1',
                  isStarter: p.titular === 1 || p.titular === '1',
                  matchesPlayed: 1,
                  sourceSeason: matchSeasonLabel
                });
                if (!recoveredSeason) {
                  recoveredSeason = matchSeasonLabel;
                  recoveredSeasonId = tid;
                }
              } else {
                const existing = playersMap.get(pKey);
                existing.matchesPlayed = (existing.matchesPlayed || 1) + 1;
                if (!existing.dorsal && dorsalVal) {
                  existing.dorsal = dorsalVal;
                  existing.number = parseInt(dorsalVal, 10);
                }
                if (isGK) {
                  existing.isGoalkeeper = true;
                  existing.position = 'Portero';
                }
              }

              // Per-season map
              const seasonMap = bySeasonMap[matchSeasonLabel];
              if (seasonMap) {
                if (!seasonMap.has(pKey)) {
                  seasonMap.set(pKey, {
                    id: pIdVal,
                    idFcf: pIdVal,
                    idjugador: pIdVal,
                    name: formattedName,
                    dorsal: dorsalVal,
                    number: dorsalVal ? parseInt(dorsalVal, 10) : undefined,
                    position: isGK ? 'Portero' : 'Jugador de Campo',
                    isGoalkeeper: isGK,
                    matchesPlayed: 1,
                    sourceSeason: matchSeasonLabel
                  });
                } else {
                  const sExisting = seasonMap.get(pKey);
                  sExisting.matchesPlayed = (sExisting.matchesPlayed || 1) + 1;
                }
              }
            }
          }
        }
      } catch (e) {
        console.warn(`Error scanning historical actas season ${tid}:`, e);
      }
    }

    // Remove any person from playersMap and bySeasonMap if they were recorded as technical staff
    for (const staffKey of technicalStaffMap.keys()) {
      playersMap.delete(staffKey);
      for (const sMap of Object.values(bySeasonMap)) {
        sMap.delete(staffKey);
      }
    }

    const players = Array.from(playersMap.values()).sort((a, b) => {
      if (a.isGoalkeeper && !b.isGoalkeeper) return -1;
      if (!a.isGoalkeeper && b.isGoalkeeper) return 1;
      return (b.matchesPlayed || 0) - (a.matchesPlayed || 0);
    });

    const technicalStaff = Array.from(technicalStaffMap.values()).sort((a, b) => (b.matchesPlayed || 0) - (a.matchesPlayed || 0));

    const bySeasonResult: Record<string, any[]> = {};
    Object.keys(bySeasonMap).forEach(sKey => {
      // Also filter staff out of bySeason players
      const sStaffMap = bySeasonStaffMap[sKey];
      const sPlayers = Array.from(bySeasonMap[sKey].values()).filter(p => {
        const pK = generatePlayerDeduplicationKeyServer(p.name || '');
        return !technicalStaffMap.has(pK) && (!sStaffMap || !sStaffMap.has(pK));
      });
      bySeasonResult[sKey] = sPlayers.sort((a, b) => (b.matchesPlayed || 0) - (a.matchesPlayed || 0));
    });

    const bySeasonStaffResult: Record<string, any[]> = {};
    Object.keys(bySeasonStaffMap).forEach(sKey => {
      bySeasonStaffResult[sKey] = Array.from(bySeasonStaffMap[sKey].values()).sort((a, b) => (b.matchesPlayed || 0) - (a.matchesPlayed || 0));
    });

    const finalPlayers = (targetSeason && !allSeasons)
      ? (bySeasonResult[targetSeason] || [])
      : ((targetSeason && bySeasonResult[targetSeason]) ? bySeasonResult[targetSeason] : players);

    const rawFinalStaff = (targetSeason && !allSeasons)
      ? (bySeasonStaffResult[targetSeason] || [])
      : ((targetSeason && bySeasonStaffResult[targetSeason]) ? bySeasonStaffResult[targetSeason] : technicalStaff);

    const finalStaff = rawFinalStaff.filter((st: any) => {
      const stNameLower = (st.name || '').toLowerCase();
      const stRoleLower = (st.role || '').toLowerCase();
      if (/arbitre|àrbitre|comit[eé]|delegat\s*de\s*camp|federaci[oó]|comité|arbitral/i.test(stNameLower) ||
          /arbitre|àrbitre|comit[eé]|delegat\s*de\s*camp|federaci[oó]|comité|arbitral/i.test(stRoleLower)) {
        return false;
      }
      return true;
    });

    const finalResult = {
      players: finalPlayers,
      technicalStaff: finalStaff,
      bySeason: bySeasonResult,
      bySeasonStaff: bySeasonStaffResult,
      recoveredSeason: targetSeason || recoveredSeason || 'temporadas pasadas',
      temporadaId: targetSeason ? resolveFcfTemporadaId(targetSeason).primaryTid : (recoveredSeasonId || '22'),
      source: 'actas_historicas',
      actasCount: actasFoundCount,
      clubId,
      teamCode: resolvedTeamCode,
      teamName: resolvedTeamName,
      grupId: resolvedGrupId,
      competicioId: resolvedCompId,
      compName: resolvedCompName,
      groupName: resolvedGroupName,
      category,
      matches: collectedMatches
    };

    if (!signal?.aborted && (finalResult.actasCount > 0 || finalResult.players.length > 0)) {
      historicalActasResultCache.set(histCacheKey, { timestamp: Date.now(), data: finalResult });
    }

    return finalResult;
  }


  function registerFcfActasRoutes(app: Express) {
    // 8. Live Official Match Act
    app.get('/api/fcf/live/acta/:id', async (req, res) => {
      try {
        const { id } = req.params;
        const hints: FcfActaLookupHints = {
          matchUrl: typeof req.query.matchUrl === 'string' ? req.query.matchUrl : (typeof req.query.officialActaUrl === 'string' ? req.query.officialActaUrl : undefined),
          grupId: typeof req.query.grupId === 'string' ? req.query.grupId : undefined,
          clubId: typeof req.query.clubId === 'string' ? req.query.clubId : undefined,
          teamCode: typeof req.query.teamCode === 'string' ? req.query.teamCode : undefined,
          temporadaId: typeof req.query.temporadaId === 'string' ? req.query.temporadaId : undefined
        };

        const rawId = String(id || '').trim();
        const hintActaFromUrl = hints.matchUrl ? String(hints.matchUrl).match(/\/(?:competicio\/)?acta\/(?:[^/\s?#]+\/)?(\d{5,12})/i)?.[1] : undefined;
        const normalizedHintPartit = normalizeFcfMatchUrlPath(hints.matchUrl);
        let lookupId = rawId;
        if (!/^\d{4,12}$/.test(lookupId)) {
          if (hintActaFromUrl) {
            lookupId = hintActaFromUrl;
          } else if (normalizedHintPartit) {
            for (const [k, v] of fcfActaUrlMap.entries()) {
              if (normalizeFcfMatchUrlPath(v) === normalizedHintPartit && /^\d{4,12}$/.test(k)) {
                lookupId = k;
                break;
              }
            }
          }
        }

        const refreshExplicit = req.query.refresh === '1' || req.query.refresh === 'true';
        const force = (req.query.force === '1' || req.query.force === 'true') && !refreshExplicit;
        const cachedEntry = fcfActasCache.get(String(lookupId)) || fcfActasCache.get(rawId);
        const cachedIsComplete = isActaCompleteServer(cachedEntry);
        const cachedMissingPartitUrl = Boolean(cachedEntry && normalizedHintPartit && !String(cachedEntry.officialActaUrl || '').includes('/partit/'));

        let data: any = (!refreshExplicit && cachedEntry && cachedIsComplete && !cachedMissingPartitUrl) ? { data: cachedEntry } : null;
        if (!data && !force && fcfRawActaResponseCache.has(`/api/acta/${lookupId}`)) {
          const cachedRaw = safeParseJson<any>(fcfRawActaResponseCache.get(`/api/acta/${lookupId}`), null);
          if (cachedRaw && isActaCompleteServer(cachedRaw?.data || cachedRaw)) data = cachedRaw;
        }
        if (!data) {
          data = await fetchActaFromWebSsr(lookupId, undefined, hints);
        }
        if (!data && /^\d{4,12}$/.test(lookupId)) {
          data = await safeFetchFcf<any>(`https://www.fcf.cat/api/acta/${encodeURIComponent(lookupId)}`, null);
        }
        let usedStaleFallback = false;
        if (!data && cachedEntry && ((cachedEntry.jugadores_equipo_local?.length || 0) > 0 || (cachedEntry.jugadores_equipo_visitante?.length || 0) > 0 || (cachedEntry.goles?.length || 0) > 0)) {
          data = { data: cachedEntry, stale: true };
          usedStaleFallback = true;
        }
        if (!data) {
          const circuit = getFcfCircuitState();
          const wafThrottled = circuit.state === 'open' || ((getWafState().consecutiveFcf202Count > 0 && Date.now() - getWafState().lastFcf202At < 20000));
          const retryAfterMs = circuit.cooldownRemainingMs > 0 ? circuit.cooldownRemainingMs : (wafThrottled ? 4000 : 0);
          return res.status(wafThrottled ? 503 : 404).json({
            error: circuit.state === 'open'
              ? 'FCF temporalmente saturado. Usando pausa automática de protección.'
              : (wafThrottled ? 'FCF WAF temporalmente ocupado, reintentando...' : 'Acta not found'),
            wafThrottled,
            circuitOpen: circuit.state === 'open',
            retryAfterMs,
            retryable: wafThrottled
          });
        }
        if (usedStaleFallback && data && typeof data === 'object') {
          data.stale = true;
        }

        // Enrich cards and goals with resolved player names and dorsals from the official rosters
        try {
          const actaObj = (data as any)?.data || data;
          const playerLookup = new Map<string, { name: string; dorsal: string }>();
          const addRosterList = (list: any[]) => {
            if (!Array.isArray(list)) return;
            list.forEach((p: any) => {
              if (!p) return;
              const name = (p.nombre || p.name || p.nom || p.label || p.NOMBRE || p.NOM || '').trim();
              const dorsal = String(p.dorsal || p.number || '').trim();
              const ids = [p.id, p.id_jugador, p.codjugador, p.id_persona, p.playerId, p.code, p.id_tecnico, p.id_oficial, p.licencia, p.cod_licencia].filter(Boolean);
              ids.forEach(id => playerLookup.set(String(id), { name, dorsal }));
              if (dorsal) {
                if (!playerLookup.has(`dorsal_${dorsal}`)) playerLookup.set(`dorsal_${dorsal}`, { name, dorsal });
              }
            });
          };

          addRosterList(actaObj.jugadores_equipo_local);
          addRosterList(actaObj.jugadores_equipo_visitante);
          addRosterList(actaObj.localPlayers);
          addRosterList(actaObj.visPlayers);
          addRosterList(actaObj.equipo_local?.jugadores);
          addRosterList(actaObj.equipo_visitante?.jugadores);
          addRosterList(actaObj.tecnicos_equipo_local);
          addRosterList(actaObj.tecnicos_equipo_visitante);

          const isPlaceholderName = (n?: string) => {
            if (!n) return true;
            const l = n.trim().toLowerCase();
            return (
              l === '' ||
              l === 'jugador amonestado' ||
              l === 'jugador' ||
              l === 'amonestado' ||
              l === 'jugador local' ||
              l === 'jugador visitante' ||
              l === 'jugador/a' ||
              l.startsWith('amonestado (')
            );
          };

          const enrichCards = (cards: any[]) => {
            if (!Array.isArray(cards)) return;
            cards.forEach((c: any) => {
              if (!c) return;
              const cId = String(c.id_jugador || c.id || c.playerId || c.codjugador || c.id_persona || '').trim();
              const dorsal = String(c.dorsal || c.numero || c.number || '').trim();
              const found = (cId ? playerLookup.get(cId) : undefined) || (dorsal ? playerLookup.get(`dorsal_${dorsal}`) : undefined);
              if (found && found.name) {
                const currentName = c.playerName || c.nombre_jugador || c.nombre || c.jugador;
                if (isPlaceholderName(currentName)) {
                  c.playerName = found.name;
                  c.nombre_jugador = found.name;
                  c.nombre = found.name;
                  c.jugador = found.name;
                }
                if (!c.dorsal && found.dorsal) {
                  c.dorsal = found.dorsal;
                }
              }
            });
          };

          enrichCards(actaObj.tarjetas_equipo_local);
          enrichCards(actaObj.tarjetas_equipo_visitante);
          enrichCards(actaObj.tarjetas);
          enrichCards(actaObj.targetes_local);
          enrichCards(actaObj.targetes_visitant);

          const deduplicateCardsArray = (cards: any[]) => {
            if (!Array.isArray(cards)) return cards;
            const seen = new Set<string>();
            return cards.filter(c => {
              if (!c) return false;
              const min = String(c.minuto || c.minut || c.minute || '0');
              const id = String(c.id_jugador || c.id || c.codjugador || c.playerId || '');
              const dorsal = String(c.dorsal || c.numero || c.number || '');
              const name = String(c.playerName || c.nombre_jugador || c.nombre || c.jugador || '').toLowerCase().replace(/[^a-z0-9]/g, '');
              const isRed = c.cardType === 'RED' || c.type === 'RED' || c.tipo_tarjeta === '101' || c.tipo_tarjeta === '102' || c.tipo_tarjeta === '200' || c.segunda_amarilla === '1' || /roja|vermell|red/i.test(c.tarjeta || c.targeta || c.tipo || '');
              const key = `${min}_${id || (dorsal ? `d_${dorsal}` : name)}_${isRed ? 'r' : 'y'}`;
              if (seen.has(key)) return false;
              seen.add(key);
              return true;
            });
          };

          if (actaObj.tarjetas_equipo_local) actaObj.tarjetas_equipo_local = deduplicateCardsArray(actaObj.tarjetas_equipo_local);
          if (actaObj.tarjetas_equipo_visitante) actaObj.tarjetas_equipo_visitante = deduplicateCardsArray(actaObj.tarjetas_equipo_visitante);
          if (actaObj.tarjetas) actaObj.tarjetas = deduplicateCardsArray(actaObj.tarjetas);
          if (actaObj.targetes_local) actaObj.targetes_local = deduplicateCardsArray(actaObj.targetes_local);
          if (actaObj.targetes_visitant) actaObj.targetes_visitant = deduplicateCardsArray(actaObj.targetes_visitant);
          enrichActaTeamIdentityFromCache(actaObj, id, hints);
        } catch (enrichErr) {
          console.warn('Could not enrich acta cards with player names:', enrichErr);
        }

        return res.json(data);
      } catch (err: any) {
        console.error('Error in /api/fcf/live/acta/:id:', err);
        return res.status(500).json({ error: err.message });
      }
    });

    // 8.5 Full Universal FCF Acta Resolver by URL, Slug or ID
    app.all('/api/fcf/resolve-acta', async (req, res) => {
      try {
        const rawQuery = String(req.query.query || req.query.url || req.query.actaId || req.body?.query || req.body?.url || req.body?.actaId || '').trim();
        if (!rawQuery) {
          return res.status(400).json({ success: false, error: 'Falta la URL o identificador del acta' });
        }

        const hints: FcfActaLookupHints = {
          matchUrl: typeof (req.query.matchUrl || req.body?.matchUrl) === 'string' ? String(req.query.matchUrl || req.body?.matchUrl) : undefined,
          grupId: typeof (req.query.grupId || req.body?.grupId) === 'string' ? String(req.query.grupId || req.body?.grupId) : undefined,
          clubId: typeof (req.query.clubId || req.body?.clubId) === 'string' ? String(req.query.clubId || req.body?.clubId) : undefined,
          teamCode: typeof (req.query.teamCode || req.body?.teamCode) === 'string' ? String(req.query.teamCode || req.body?.teamCode) : undefined,
          temporadaId: typeof (req.query.temporadaId || req.body?.temporadaId) === 'string' ? String(req.query.temporadaId || req.body?.temporadaId) : undefined
        };

        let codActa = '';
        let fetchedHtml = '';
        let apiData: any = null;
        let extractedParams: Record<string, string> = {};

        const normalizedPartitFromQuery = normalizeFcfMatchUrlPath(rawQuery);
        if (normalizedPartitFromQuery && !hints.matchUrl) {
          hints.matchUrl = normalizedPartitFromQuery;
        }

        const explicitActaId = String(req.query.actaId || req.body?.actaId || '').trim();
        if (/^\d{5,12}$/.test(explicitActaId)) {
          codActa = explicitActaId;
        }

        // 1. Direct numeric ID (e.g. 55827439 or 34567890)
        if (!codActa && /^\d{5,12}$/.test(rawQuery)) {
          codActa = rawQuery;
        } else if (!codActa) {
          // 2. Parse from query string or URL path if present
          const matchNumInUrl = rawQuery.match(/(?:api\/acta|acta|codacta|actaId)[/=_:\-\s]+["']?(\d{5,12})["']?/i);
          if (matchNumInUrl) {
            codActa = matchNumInUrl[1];
          }

          // Check query params in rawQuery
          try {
            const parsedUrl = new URL(rawQuery.startsWith('http') ? rawQuery : `https://www.fcf.cat/${rawQuery.replace(/^\/+/, '')}`);
            if (parsedUrl.searchParams.get('actaId')) codActa = parsedUrl.searchParams.get('actaId')!;
            if (parsedUrl.searchParams.get('codacta')) codActa = parsedUrl.searchParams.get('codacta')!;
            if (parsedUrl.searchParams.get('acta')) codActa = parsedUrl.searchParams.get('acta')!;
            if (parsedUrl.searchParams.get('temporadaId')) extractedParams.temporadaId = parsedUrl.searchParams.get('temporadaId')!;
            if (parsedUrl.searchParams.get('disciplinaId')) extractedParams.disciplinaId = parsedUrl.searchParams.get('disciplinaId')!;
            if (parsedUrl.searchParams.get('competicioId')) extractedParams.competicioId = parsedUrl.searchParams.get('competicioId')!;
            if (parsedUrl.searchParams.get('grupId')) extractedParams.grupId = parsedUrl.searchParams.get('grupId')!;
          } catch (e) {}

          // 3. If it's a web URL or /partit/ slug, fetch SSR HTML directly and parse it
          if (normalizedPartitFromQuery || rawQuery.startsWith('http') || rawQuery.includes('fcf.cat') || rawQuery.includes('acta')) {
            const baseFetchUrl = normalizedPartitFromQuery
              ? `https://www.fcf.cat/ca${normalizedPartitFromQuery}`
              : (rawQuery.startsWith('http') ? rawQuery : `https://www.fcf.cat/${rawQuery.replace(/^\/+/, '')}`);
            if (!isAllowedFcfUrl(baseFetchUrl)) {
              return res.status(400).json({ success: false, error: 'URL de FCF no válida' });
            }
            const fullFetchUrl = /(?:^|[?&])_rsc(?:=|&|$)/.test(baseFetchUrl)
              ? baseFetchUrl
              : `${baseFetchUrl}${baseFetchUrl.includes('?') ? '&' : '?'}_rsc`;
            try {
              const rscHeaders: Record<string, string> = {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
                'Accept': '*/*',
                'Accept-Language': 'ca,es;q=0.9,en;q=0.8',
                'RSC': '1'
              };
              const pageRes = await fetch(fullFetchUrl, { headers: rscHeaders });
              if (pageRes.ok) {
                fetchedHtml = await pageRes.text();
                let activePartitHint = normalizedPartitFromQuery;
                const redirM = fetchedHtml.match(/NEXT_REDIRECT;(?:replace|push);((?:\/ca|\/es)?\/partit\/[^"}\s\\;]+)/i);
                if (redirM) {
                  const normRedir = normalizeFcfMatchUrlPath(redirM[1]);
                  if (normRedir) {
                    activePartitHint = normRedir;
                    if (!hints.matchUrl) hints.matchUrl = normRedir;
                    const redirRes = await fetch(`https://www.fcf.cat/ca${normRedir}?_rsc`, { headers: rscHeaders });
                    if (redirRes.ok) {
                      fetchedHtml = await redirRes.text();
                    }
                  }
                }
                let parsedPartit = parseFcfPartitHtmlToActa(fetchedHtml, codActa, activePartitHint);
                if (!parsedPartit?.data && activePartitHint) {
                  const altRes = await fetch(`https://www.fcf.cat/ca${activePartitHint}?_rsc=`, { headers: rscHeaders });
                  if (altRes.ok) {
                    const altText = await altRes.text();
                    const altParsed = parseFcfPartitHtmlToActa(altText, codActa, activePartitHint);
                    if (altParsed?.data) {
                      fetchedHtml = altText;
                      parsedPartit = altParsed;
                    }
                  }
                }
                if (parsedPartit?.data && (isActaCompleteServer(parsedPartit.data) || (parsedPartit.data.jugadores_equipo_local?.length || 0) > 0 || (parsedPartit.data.jugadores_equipo_visitante?.length || 0) > 0 || (parsedPartit.data.arbitros?.length || 0) > 0)) {
                  apiData = parsedPartit.data;
                  if (apiData.acta?.CODACTA) codActa = String(apiData.acta.CODACTA);
                }
                if (!codActa) {
                  const htmlMatch = fetchedHtml.match(/(?:api\/acta|acta|codacta|actaId|data-acta|data-codacta)[/=_:\s"'=]+(\d{5,12})/i) ||
                                     fetchedHtml.match(/["']CODACTA["']\s*:\s*["']?(\d{5,12})["']?/i) ||
                                     fetchedHtml.match(/["']codacta["']\s*:\s*["']?(\d{5,12})["']?/i) ||
                                     fetchedHtml.match(/\/acta\/[^\s"'<>]+\/(\d{5,12})/i);
                  if (htmlMatch) {
                    codActa = htmlMatch[1];
                  }
                }
                // Also look for competition links in the HTML
                const compLinkMatch = fetchedHtml.match(/href=["'][^"']*competicio\?([^"']+)["']/i);
                if (compLinkMatch) {
                  try {
                    const sp = new URLSearchParams(compLinkMatch[1]);
                    if (sp.get('temporadaId')) extractedParams.temporadaId = sp.get('temporadaId')!;
                    if (sp.get('disciplinaId')) extractedParams.disciplinaId = sp.get('disciplinaId')!;
                    if (sp.get('competicioId')) extractedParams.competicioId = sp.get('competicioId')!;
                    if (sp.get('grupId')) extractedParams.grupId = sp.get('grupId')!;
                  } catch (e) {}
                }
              }
            } catch (e) {
              console.warn('Error fetching FCF acta page html:', e);
            }
          }
        }

        // 4. Check caches, SSR /partit/ resolver, then legacy API as fallback
        if (!apiData) {
          const cachedByCod = codActa ? fcfActasCache.get(String(codActa)) : null;
          const cachedByRaw = fcfActasCache.get(rawQuery);
          if (cachedByCod && isActaCompleteServer(cachedByCod)) {
            apiData = cachedByCod;
          } else if (cachedByRaw && isActaCompleteServer(cachedByRaw)) {
            codActa = rawQuery;
            apiData = cachedByRaw;
          } else if (codActa) {
            const ssrRes = await fetchActaFromWebSsr(codActa, undefined, hints);
            apiData = ssrRes?.data || ssrRes || null;
            if (!apiData) {
              const rawActa = await safeFetchFcf<any>(`https://www.fcf.cat/api/acta/${encodeURIComponent(codActa)}`, null);
              apiData = rawActa?.data || rawActa;
            }
            if (!apiData && cachedByCod) {
              apiData = cachedByCod;
            }
          }
        }

        if (apiData) {
          enrichActaTeamIdentityFromCache(apiData, codActa, hints);
        }
        if (codActa && apiData) {
          fcfActasCache.set(String(codActa), apiData);
          persistClosedActaToDisk(String(codActa), apiData);
        }

        // If API & SSR returned nothing, return descriptive error (503 when circuit/WAF throttled)
        if (!apiData && !fetchedHtml) {
          const circuit = getFcfCircuitState();
          const wafThrottled = circuit.state === 'open' || ((getWafState().consecutiveFcf202Count > 0 && Date.now() - getWafState().lastFcf202At < 20000));
          const retryAfterMs = circuit.cooldownRemainingMs > 0 ? circuit.cooldownRemainingMs : (wafThrottled ? 4000 : 0);
          return res.status(wafThrottled ? 503 : 404).json({
            success: false,
            wafThrottled,
            circuitOpen: circuit.state === 'open',
            retryAfterMs,
            retryable: wafThrottled,
            error: circuit.state === 'open'
              ? 'FCF temporalmente saturado. Usando pausa automática de protección.'
              : (wafThrottled ? 'FCF WAF temporalmente ocupado, reintentando...' : 'No se pudo encontrar o cargar el acta del partido. Asegúrate de que el enlace de la FCF es correcto.')
          });
        }

        // 5. Structure rich Acta payload
        const localRaw = apiData?.equipo_local || {};
        const visRaw = apiData?.equipo_visitante || {};

        const localName = (localRaw.NOMBRE_EQUIPO || localRaw.nombre || localRaw.label || localRaw.NOMBRE || '').trim();
        const visName = (visRaw.NOMBRE_EQUIPO || visRaw.nombre || visRaw.label || visRaw.NOMBRE || '').trim();

        const localLogo = formatFcfShieldUrl(localRaw.escudo || localRaw.logo || localName);
        const visLogo = formatFcfShieldUrl(visRaw.escudo || visRaw.logo || visName);

        // Process Local Players
        const localPlayersList: any[] = [];
        const localStarters: any[] = [];
        const localSubstitutes: any[] = [];
        if (Array.isArray(apiData?.jugadores_equipo_local)) {
          for (const p of apiData.jugadores_equipo_local) {
            const name = (p.nombre || p.nom || p.label || p.NOMBRE || '').trim();
            if (!name) continue;
            const isGK = p.portero === 1 || p.portero === '1' || p.posicion === 'POR' || p.posicion === 'P';
            const isCap = p.capitan === 1 || p.capitan === '1';
            const isStart = p.titular === 1 || p.titular === '1';
            const pObj = {
              id: String(p.id || p.codjugador || name.toLowerCase().replace(/\s+/g, '_')),
              name,
              number: p.dorsal && p.dorsal !== '0' ? parseInt(p.dorsal) : undefined,
              dorsal: p.dorsal || '',
              isGoalkeeper: isGK,
              isCaptain: isCap,
              isStarter: isStart,
              position: isGK ? 'Portero' : 'Jugador de Campo',
              teamName: localName
            };
            localPlayersList.push(pObj);
            if (isStart) localStarters.push(pObj);
            else localSubstitutes.push(pObj);
          }
        }

        // Process Visitor Players
        const visPlayersList: any[] = [];
        const visStarters: any[] = [];
        const visSubstitutes: any[] = [];
        if (Array.isArray(apiData?.jugadores_equipo_visitante)) {
          for (const p of apiData.jugadores_equipo_visitante) {
            const name = (p.nombre || p.nom || p.label || p.NOMBRE || '').trim();
            if (!name) continue;
            const isGK = p.portero === 1 || p.portero === '1' || p.posicion === 'POR' || p.posicion === 'P';
            const isCap = p.capitan === 1 || p.capitan === '1';
            const isStart = p.titular === 1 || p.titular === '1';
            const pObj = {
              id: String(p.id || p.codjugador || name.toLowerCase().replace(/\s+/g, '_')),
              name,
              number: p.dorsal && p.dorsal !== '0' ? parseInt(p.dorsal) : undefined,
              dorsal: p.dorsal || '',
              isGoalkeeper: isGK,
              isCaptain: isCap,
              isStarter: isStart,
              position: isGK ? 'Portero' : 'Jugador de Campo',
              teamName: visName
            };
            visPlayersList.push(pObj);
            if (isStart) visStarters.push(pObj);
            else visSubstitutes.push(pObj);
          }
        }

        // Process Technical Staff
        const localStaff: any[] = (apiData?.oficiales_equipo_local || apiData?.tecnicos_equipo_local || []).map((s: any) => ({
          name: (s.nombre || s.nom || s.NOMBRE || '').trim(),
          role: s.cargo || s.carrec || s.CARGO || 'Cuerpo Técnico',
          license: s.licencia || s.llicencia || ''
        })).filter((s: any) => s.name);

        const visStaff: any[] = (apiData?.oficiales_equipo_visitante || apiData?.tecnicos_equipo_visitante || []).map((s: any) => ({
          name: (s.nombre || s.nom || s.NOMBRE || '').trim(),
          role: s.cargo || s.carrec || s.CARGO || 'Cuerpo Técnico',
          license: s.licencia || s.llicencia || ''
        })).filter((s: any) => s.name);

        // Process Goals
        const rawGoals = apiData?.goles || apiData?.gols || [];
        const goalsList = Array.isArray(rawGoals) ? rawGoals.map((g: any) => {
          const isHome = g.equipo === 'local' || g.equipo === '1' || g.team === 'home' || g.CODEQUIPO === localRaw.CODEQUIPO;
          return {
            minute: String(g.minuto || g.minut || g.min || ''),
            teamName: isHome ? localName : visName,
            isHome,
            scorer: (g.jugador || g.jugador_nombre || g.nombre || g.nom || '').trim(),
            score: g.resultado || g.resultat || '',
            type: g.tipo || g.tipus || 'Normal'
          };
        }) : [];

        // Process Cards
        const localRawCards = Array.isArray(apiData?.tarjetas_equipo_local) ? apiData.tarjetas_equipo_local : [];
        const visRawCards = Array.isArray(apiData?.tarjetas_equipo_visitante) ? apiData.tarjetas_equipo_visitante : [];
        const rawCards = (localRawCards.length > 0 || visRawCards.length > 0)
          ? [
              ...localRawCards.map((c: any) => ({ ...c, isHome: true })),
              ...visRawCards.map((c: any) => ({ ...c, isHome: false }))
            ]
          : (Array.isArray(apiData?.tarjetas || apiData?.targetes) ? (apiData.tarjetas || apiData.targetes) : []);

        const resolvePersonLookup = new Map<string, { name: string; dorsal: string }>();
        const registerResolveList = (list: any[]) => {
          if (!Array.isArray(list)) return;
          list.forEach((p: any) => {
            if (!p) return;
            const name = (p.nombre || p.name || p.nom || p.label || p.NOMBRE || p.NOM || '').trim();
            const dorsal = String(p.dorsal || p.number || '').trim();
            const ids = [p.id, p.id_jugador, p.codjugador, p.id_persona, p.playerId, p.code, p.id_tecnico, p.id_oficial, p.licencia, p.cod_licencia].filter(Boolean);
            ids.forEach(id => resolvePersonLookup.set(String(id), { name, dorsal }));
            if (dorsal) {
              if (!resolvePersonLookup.has(`dorsal_${dorsal}`)) resolvePersonLookup.set(`dorsal_${dorsal}`, { name, dorsal });
            }
          });
        };
        registerResolveList(apiData?.jugadores_equipo_local);
        registerResolveList(apiData?.jugadores_equipo_visitante);
        registerResolveList(localPlayersList);
        registerResolveList(visPlayersList);
        registerResolveList(apiData?.tecnicos_equipo_local);
        registerResolveList(apiData?.tecnicos_equipo_visitante);

        const cardsList = rawCards.map((c: any) => {
          const isHome = c.isHome !== undefined ? c.isHome : (c.equipo === 'local' || c.equipo === '1' || c.team === 'home' || c.CODEQUIPO === localRaw.CODEQUIPO);
          const isRed = /roja|vermell|red/i.test(c.tarjeta || c.targeta || c.tipo || '') || c.tipo_tarjeta === '101' || c.tipo_tarjeta === '102' || c.segunda_amarilla === '1';
          const cId = String(c.id_jugador || c.id || c.playerId || c.codjugador || c.id_persona || '').trim();
          let dorsal = String(c.dorsal || c.numero || c.number || '').trim();
          const found = (cId ? resolvePersonLookup.get(cId) : undefined) || (dorsal ? resolvePersonLookup.get(`dorsal_${dorsal}`) : undefined);
          if (!dorsal && found?.dorsal) dorsal = found.dorsal;

          let pName = (c.playerName || c.nombre_jugador || c.jugador || c.player || c.nombre || c.nom || found?.name || '').trim();
          if (!pName || /^(jugador amonestado|jugador|amonestado|pendiente)$/i.test(pName)) {
            if (found?.name) pName = found.name;
          }
          return {
            minute: String(c.minuto || c.minut || c.min || ''),
            teamName: isHome ? localName : visName,
            isHome,
            player: pName,
            playerName: pName,
            dorsal,
            type: isRed ? 'RED' : 'YELLOW',
            reason: c.motivo || c.motiu || ''
          };
        });

        // Process Referees
        const rawReferees = apiData?.arbitros || apiData?.arbitres || [];
        const refereesList = Array.isArray(rawReferees) ? rawReferees.map((a: any) => ({
          name: (a.nombre || a.nom || a.NOMBRE || '').trim(),
          role: a.cargo || a.carrec || a.tipo || a.ROL || 'Árbitro'
        })).filter((a: any) => a.name) : [];

        const info = apiData?.acta || apiData?.partido || apiData?.info || apiData?.match || {};
        const compName = info.COMPETICION || info.competicio || info.nombre_competicion || apiData?.COMPETICION || extractedParams.competicioId || 'Competición FCF';
        const grpName = info.GRUPO || info.grup || info.nombre_grupo || apiData?.nombre_grupo || extractedParams.grupId || 'Grup Únic';
        const jornadaStr = String(info.JORNADA || info.jornada || info.num_jornada || apiData?.JORNADA || '1');
        const dateStr = info.FECHA || info.data || info.fecha || apiData?.FECHA || '';
        const timeStr = info.HORA || info.COMIENZO1 || info.hora || info.time || apiData?.HORA || '';
        const venueStr = info.CAMPO || info.camp || info.pabellon || info.instalacion || apiData?.CAMPO || 'Pabellón Municipal';
        const cityStr = info.LOCALIDAD || info.localitat || info.municipio || '';

        // Create normalized FcfTeam objects ready to be added to the teams list
        const reconstructedTeams = [
          {
            id: String(localRaw.CODEQUIPO || localRaw.CODEQUIP || 'team_local_' + Math.random().toString(36).substr(2, 6)),
            name: localName || 'Equipo Local',
            value: String(localRaw.CODEQUIPO || localRaw.CODEQUIP || localName),
            label: localName || 'Equipo Local',
            logoUrl: localLogo,
            escudo: localLogo,
            playersCount: localPlayersList.length,
            players: localPlayersList,
            venue: venueStr,
            fcfClubId: String(localRaw.CODCLUB || localRaw.codclub || '')
          },
          {
            id: String(visRaw.CODEQUIPO || visRaw.CODEQUIP || 'team_vis_' + Math.random().toString(36).substr(2, 6)),
            name: visName || 'Equipo Visitante',
            value: String(visRaw.CODEQUIPO || visRaw.CODEQUIP || visName),
            label: visName || 'Equipo Visitante',
            logoUrl: visLogo,
            escudo: visLogo,
            playersCount: visPlayersList.length,
            players: visPlayersList,
            venue: venueStr,
            fcfClubId: String(visRaw.CODCLUB || visRaw.codclub || '')
          }
        ];

        const homeScore = apiData?.goles_local !== undefined ? apiData.goles_local : (info.GOLES_CASA !== undefined ? info.GOLES_CASA : (info.goles_local !== undefined ? info.goles_local : null));
        const awayScore = apiData?.goles_visitante !== undefined ? apiData.goles_visitante : (info.GOLES_FUERA !== undefined ? info.GOLES_FUERA : (info.goles_visitante !== undefined ? info.goles_visitante : null));

        const resultPayload = {
          success: true,
          type: 'acta',
          data: apiData,
          acta: {
            codActa: codActa || 'ACTA_FCF',
            officialActaUrl: apiData?.officialActaUrl || (info.MATCH_URL ? `https://www.fcf.cat/ca${info.MATCH_URL}` : undefined),
            competitionName: compName,
            groupName: grpName,
            jornada: jornadaStr,
            date: dateStr,
            time: timeStr,
            venue: venueStr,
            city: cityStr,
            referees: refereesList,
            status: (homeScore !== null && awayScore !== null) ? 'FINISHED' : 'SCHEDULED',
            homeTeam: {
              id: reconstructedTeams[0].id,
              name: localName,
              logoUrl: localLogo,
              score: homeScore,
              starters: localStarters,
              substitutes: localSubstitutes,
              staff: localStaff,
              players: localPlayersList
            },
            awayTeam: {
              id: reconstructedTeams[1].id,
              name: visName,
              logoUrl: visLogo,
              score: awayScore,
              starters: visStarters,
              substitutes: visSubstitutes,
              staff: visStaff,
              players: visPlayersList
            },
            goals: goalsList,
            cards: cardsList
          },
          teams: reconstructedTeams,
          temporadaId: resolveFcfTemporadaId(extractedParams.temporadaId || info.CODTEMPORADA || '22').primaryTid,
          disciplinaId: extractedParams.disciplinaId || '19308236',
          competicioId: extractedParams.competicioId || info.CODCOMPETICION || '',
          grupId: extractedParams.grupId || info.CODGRUPO || ''
        };

        return res.json(resultPayload);
      } catch (err: any) {
        console.error('Error in /api/fcf/resolve-acta:', err);
        return res.status(500).json({ success: false, error: err.message || 'Error al resolver el acta' });
      }
    });

    app.get('/api/fcf/team/historical-actas', async (req, res) => {
      const reqAbortController = new AbortController();
      res.on('close', () => {
        if (!res.writableFinished) {
          reqAbortController.abort();
        }
      });
      try {
        const teamCode = String(req.query.teamCode || '').trim();
        const clubId = String(req.query.clubId || (teamCode ? '' : '15788')).trim();
        const teamName = String(req.query.teamName || '').trim();
        const category = String(req.query.category || '').trim();
        const letter = String(req.query.letter || '').trim();
        const isFemenino = req.query.isFemenino === 'true' || req.query.isFemenino === '1';
        const targetSeason = String(req.query.season || req.query.targetSeason || '').trim();
        const allSeasonsParam = req.query.allSeasons === 'true' || req.query.allSeasons === '1' || !targetSeason;

        const result = await extractPlayersFromHistoricalActas({
          clubId,
          teamCode,
          teamName,
          category,
          letter: letter || undefined,
          isFemenino: isFemenino || undefined,
          targetSeason: targetSeason || undefined,
          preferredSeasons: ['22', '21'],
          allSeasons: allSeasonsParam,
          signal: reqAbortController.signal
        });

        if (reqAbortController.signal.aborted || res.writableEnded) return;

        return res.json({
          success: true,
          clubId: result.clubId || clubId,
          teamCode: result.teamCode || teamCode,
          teamName: result.teamName || teamName,
          category: result.category || category,
          grupId: result.grupId || '',
          competicioId: result.competicioId || '',
          compName: result.compName || '',
          groupName: result.groupName || '',
          temporadaId: result.temporadaId || (targetSeason ? resolveFcfTemporadaId(targetSeason).primaryTid : '22'),
          recoveredSeason: result.recoveredSeason,
          players: result.players,
          technicalStaff: result.technicalStaff || [],
          bySeason: result.bySeason || {},
          bySeasonStaff: result.bySeasonStaff || {},
          matches: result.matches || [],
          actasCount: result.actasCount
        });
      } catch (err: any) {
        if (reqAbortController.signal.aborted || res.writableEnded) return;
        console.error('Error in /api/fcf/team/historical-actas:', err);
        return res.status(500).json({ success: false, error: err.message, players: [], technicalStaff: [] });
      }
    });
  }

  return {
    fetchActaFromWebSsr,
    extractPlayersFromHistoricalActas,
    registerFcfActasRoutes,
  };
}
