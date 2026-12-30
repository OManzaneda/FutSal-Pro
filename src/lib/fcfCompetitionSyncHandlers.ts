import React from 'react';
import {
  Player,
  Team,
  Match,
  MatchEvent,
  MatchEventType,
  Competition,
  ClubProfile,
  TechnicalMember,
  DeletedEntityIds,
  normalizeCategoryFromFcf,
  toCanonicalTeamCategory,
  extractCompetitionCategory,
  doesTeamMatchCategory,
  getNormalizedCategoryKey,
  getCleanClubName,
  getTeamDisplayName,
} from '../types';
import { ALL_FCF_COMPETITIONS_DIRECTORY } from './fcfCompetitionsDirectory';
import { ToastType } from '../components/Toast';
import { localDataService } from '../services/localDataService';
import { generatePlayerAvatarPng } from '../utils/crestCanvasGenerator';
import { normalizeMatchDate, cn } from './utils';
import { applyOfficialActaToMatch } from './matchUtils';
import { enqueueGlobalActaTasks } from './globalActaQueue';
import {
  getCompetitionSeason,
  resolveSeasonYearFromId,
  seasonYearToFcfTemporadaId,
} from './seasonUtils';
import { resolveTeamSeason } from './loanRules';
import {
  extractSafeJornadaNum,
  partitionExactDuplicateMatches,
  ExactDuplicateMatchCandidate,
  isValidCodActa,
  isSyntheticCodActa,
  extractFcfGrupIdFromComp,
  isFeedMatchFinished,
  computeExpectedFinishedFromStandings,
  mergeFcfMatchFeeds,
  sanitizeFutureUnplayedMatch,
} from './competitionSyncUtils';
import {
  fetchFcfActaRobust,
  runBatchedActaDownloads,
  extractMatchActaHints,
  matchNeedsActaHydration,
  didActaHydrationChangeMatch,
  partitionMatchesForActaHydration,
  sortMatchesNewestFirst,
  isFcfActaUrlString,
} from './fcfActaFetch';
import { formatFcfShieldUrl } from './fcfLookup';
import { isRealFcfId } from './playerDeduplication';
import {
  resolveTeamKitsForEdit,
  normalizeAndSortFcfKits,
  arePlaceholderKits,
  mergeIncomingAndExistingKits,
} from './kitUtils';
import {
  extractOfficialActaPlayersForTeam,
  syncMissingActaPlayersIntoRosters,
} from './actaRosterSync';
import {
  arePlayersMatchingByNameAndSurname,
  isRestTeamName,
  normalizeCategoryName,
  extractCompetitiveDivision,
  mergeTechnicalStaffPreservingPhotos,
  isRipollClubName,
  isClubTokenMatch,
  isSafeTeamMatch,
  extractTeamLetterSafe,
  separatePlayersAndTechnicalStaff,
} from './teamDeduplication';

const normalizeTeamStr = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/^(ce|cf|fs|ae|cd|cp|atletic|club|ue|uef|cfs|efs|ae|cd|cp|cfs|efs|club|ue)\s+/i, '')
    .replace(/,\s*(ce|cf|fs|ae|cd|cp|cfs|efs|club|ue)$/i, '')
    .replace(/[^a-z0-9]/g, '');

export interface FcfCompetitionSyncParams {
  competitions: Competition[];
  teams: Team[];
  players: Player[];
  history: Match[];
  match: Match | null;
  matchesForLists: Match[];
  clubProfile: ClubProfile | null;
  currentUser: string;
  isEditingTeam: string | null;
  isSyncingAllComps: boolean;
  selectedCompetitionForStats: Competition | null;
  backgroundActaSyncTokenRef: React.MutableRefObject<Record<string, number>>;
  saveData: (collectionName: string, id: string, data: any) => Promise<void>;
  saveAllData: (collectionName: string, dataArray: any[]) => Promise<void>;
  unrecordDeletedEntity: (collection: keyof DeletedEntityIds, id: string) => void;
  unrecordDeletedEntities: (collection: keyof DeletedEntityIds, ids: string[]) => void;
  setCompetitions: React.Dispatch<React.SetStateAction<Competition[]>>;
  setTeams: React.Dispatch<React.SetStateAction<Team[]>>;
  setPlayers: React.Dispatch<React.SetStateAction<Player[]>>;
  setHistory: React.Dispatch<React.SetStateAction<Match[]>>;
  setTechnicalTeam: React.Dispatch<React.SetStateAction<TechnicalMember[]>>;
  setSelectedCompetitionForStats: React.Dispatch<React.SetStateAction<Competition | null>>;
  setSelectedMatchForReport: React.Dispatch<React.SetStateAction<Match | null>>;
  setActiveCompetitionTab: (tab: any) => void;
  setActiveCompetitionsPageTab: (tab: any) => void;
  setEventsCategoryFilter: (cat: string) => void;
  setSyncingCompId: (id: string | null) => void;
  setSyncingTeamLeaguesId: (id: string | null) => void;
  setIsAutoUpdatingRoster: (id: string | null) => void;
  setIsSyncingAllComps: (syncing: boolean) => void;
  setPendingCompDuplicatesConfirm: React.Dispatch<React.SetStateAction<{ competitionId?: string; competitionName: string; items: ExactDuplicateMatchCandidate[] } | null>>;
  setToast: (toast: { message: string; type: ToastType } | null) => void;
  handleImportFcfCompetitionSuccess: (importedData: any, options?: any) => Promise<{ compId: string; matches: Match[]; teams: Team[] } | undefined>;
  handleImportFcfRosterPlayers: (...args: any[]) => Promise<any>;
  resolveRivalFcfIdentifiers: (
    teamName: string,
    providedData?: any,
    standings?: any[],
    matches?: any[],
    competitionKits?: any[]
  ) => any;
  areTeamsMatching: (name1: string, name2: string, code1?: string, code2?: string) => boolean;
  extractTeamLetter: (name: string) => string | undefined;
  t: (key: any) => string;
}

export const fetchCompleteFcfGroupFeed = async (params: {
  grupId: string;
  temporadaId: string;
  competicioId?: string;
  compName?: string;
  groupName?: string;
  teamId?: string;
  teamName?: string;
  category?: string;
  fromAudit?: boolean;
  includeRosters?: boolean;
  minExpectedMatches?: number;
}) => {
  const {
    grupId,
    temporadaId,
    competicioId = '',
    compName = '',
    groupName = '',
    teamId = '',
    teamName = '',
    category = '',
    fromAudit = false,
    includeRosters = false,
    minExpectedMatches = 0
  } = params;

  const fullParams = new URLSearchParams({
    grupId,
    temporadaId,
    includeRosters: includeRosters ? 'true' : 'false',
    force: 'true'
  });
  if (competicioId) fullParams.set('competicioId', competicioId);
  if (compName) fullParams.set('compName', compName);
  if (groupName) fullParams.set('groupName', groupName);
  if (teamId) fullParams.set('teamId', teamId);
  if (teamName) fullParams.set('teamName', teamName);
  if (category) fullParams.set('category', category);
  if (fromAudit) fullParams.set('fromAudit', '1');

  const primaryUrl = `/api/fcf/live/group-full?${fullParams.toString()}`;
  const syncUrl = `/api/fcf/live/group-sync?grupId=${encodeURIComponent(grupId)}&temporadaId=${encodeURIComponent(temporadaId)}&force=true&fast=1`;

  let data: any = null;
  let usedGroupSyncAsPrimary = false;

  const fetchWithTimeout = async (url: string, ms = 45000): Promise<Response | null> => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), ms);
    try {
      return await fetch(url, { signal: controller.signal });
    } finally {
      clearTimeout(timeout);
    }
  };

  try {
    const res = await fetchWithTimeout(primaryUrl, 45000);
    if (res && res.ok) {
      data = await res.json();
    } else {
      throw new Error(`HTTP ${res?.status || 500}`);
    }
  } catch {
    const res2 = await fetchWithTimeout(syncUrl, 45000);
    if (!res2 || !res2.ok) {
      throw new Error(`Error en el servidor FCF (${res2?.status || 500})`);
    }
    data = await res2.json();
    usedGroupSyncAsPrimary = true;
  }

  if (!data || (data.success === false && !data.matches && !data.fcfStandings && !data.standings)) {
    throw new Error(data?.error || 'No se pudieron obtener datos del grupo');
  }

  const initialStandings = (Array.isArray(data.fcfStandings) && data.fcfStandings.length > 0)
    ? data.fcfStandings
    : (Array.isArray(data.standings) && data.standings.length > 0 ? data.standings : []);
  const expectedFinished = computeExpectedFinishedFromStandings(initialStandings);
  let matchSource: any[] = Array.isArray(data.matches) ? data.matches : [];
  const returnedFinishedCount = matchSource.filter(isFeedMatchFinished).length;

  const isFeedIncomplete =
    matchSource.length === 0 ||
    Boolean(data.isSyntheticFallback) ||
    Boolean(data.stale) ||
    (minExpectedMatches > 0 && matchSource.length < minExpectedMatches) ||
    (expectedFinished > 0 && returnedFinishedCount < expectedFinished);

  if (isFeedIncomplete) {
    try {
      const altUrl = usedGroupSyncAsPrimary ? primaryUrl : syncUrl;
      const altRes = await fetchWithTimeout(altUrl, 45000);
      if (altRes && altRes.ok) {
        const altData = await altRes.json();
        const altMatches = Array.isArray(altData?.matches) ? altData.matches : [];
        if (altMatches.length > 0) {
          if (data.isSyntheticFallback && !altData?.isSyntheticFallback) {
            matchSource = altMatches;
          } else {
            matchSource = mergeFcfMatchFeeds(matchSource, altMatches);
          }
        }
        data = {
          ...altData,
          ...data,
          stale: Boolean(data.stale && altData?.stale),
          isSyntheticFallback: Boolean(data.isSyntheticFallback && altData?.isSyntheticFallback),
          matches: matchSource,
          teams: (Array.isArray(data.teams) && data.teams.length > 0) ? data.teams : (altData?.teams || []),
          fcfStandings: (data.fcfStandings?.length ? data.fcfStandings : (data.standings?.length ? data.standings : (altData?.fcfStandings || altData?.standings))) || [],
          standings: (data.standings?.length ? data.standings : (data.fcfStandings?.length ? data.fcfStandings : (altData?.standings || altData?.fcfStandings))) || [],
          fcfGoleadores: (data.fcfGoleadores?.length ? data.fcfGoleadores : (data.goleadores?.length ? data.goleadores : (altData?.fcfGoleadores || altData?.goleadores))) || [],
          goleadores: (data.goleadores?.length ? data.goleadores : (data.fcfGoleadores?.length ? data.fcfGoleadores : (altData?.goleadores || altData?.fcfGoleadores))) || [],
          kits: data.kits || altData?.kits
        };
      }
    } catch {}
  }

  return { data, matchSource };
};

export const executeSyncAllCompetitions = async (params: FcfCompetitionSyncParams, targetSeason?: unknown) => {
const { isSyncingAllComps, competitions, teams, setIsSyncingAllComps, setToast } = params;
  if (isSyncingAllComps) return;

  // Load latest persisted competitions & teams so sequential sync never relies on stale React closures
  const [persistedComps, persistedTeams] = await Promise.all([
    localDataService.getAll<Competition>('competitions').catch(() => [] as Competition[]),
    localDataService.getAll<Team>('teams').catch(() => [] as Team[])
  ]);
  const latestCompsMap = new Map<string, Competition>();
  competitions.forEach(c => { if (c?.id) latestCompsMap.set(c.id, c); });
  persistedComps.forEach(c => { if (c?.id) latestCompsMap.set(c.id, c); });
  const latestComps = Array.from(latestCompsMap.values());

  const latestTeamsMap = new Map<string, Team>();
  teams.forEach(t => { if (t?.id) latestTeamsMap.set(t.id, t); });
  persistedTeams.forEach(t => { if (t?.id) latestTeamsMap.set(t.id, t); });
  const latestTeams = Array.from(latestTeamsMap.values());

  if (latestComps.length === 0) {
    setToast({ message: 'No hay competiciones para actualizar', type: 'info' });
    return;
  }

  // Deduplicate same-season + same-FCF-group entries when iterating batch sync
  const seenBatchGroupKeys = new Set<string>();
  const seasonFilter = typeof targetSeason === 'string' && targetSeason !== 'ALL' ? targetSeason : null;
  const targetCompetitions = latestComps.filter((comp) => {
    const hasLink = Boolean(extractFcfGrupIdFromComp(comp) || comp.fcfUrl);
    if (!hasLink) return false;
    if (seasonFilter && getCompetitionSeason(comp, latestTeams) !== seasonFilter) return false;
    const gKey = extractFcfGrupIdFromComp(comp);
    const sKey = seasonYearToFcfTemporadaId(comp.fcfSeasonId || (comp as any).temporadaId || comp.season || '22');
    if (gKey && /^\d{5,12}$/.test(gKey)) {
      const compKey = `${sKey}:${gKey}`;
      if (seenBatchGroupKeys.has(compKey)) return false;
      seenBatchGroupKeys.add(compKey);
    }
    return true;
  });

  if (targetCompetitions.length === 0) {
    setToast({
      message: seasonFilter
        ? `No hay competiciones FCF vinculadas en la temporada ${seasonFilter}`
        : 'No hay competiciones vinculadas a FCF para actualizar',
      type: 'info'
    });
    return;
  }

  setIsSyncingAllComps(true);
  let count = 0;
  try {
    for (const comp of targetCompetitions) {
      try {
        await executeSyncCompetitionGroup(params, comp, { preserveActiveView: true });
        count++;
      } catch (e) {
        console.error(`Error syncing competition ${comp.name}:`, e);
      }
    }
    setToast({ message: `Se han actualizado ${count} competiciones correctamente`, type: 'success' });
  } catch (err) {
    console.error('Error syncing all competitions:', err);
    setToast({ message: 'Error al actualizar las competiciones', type: 'error' });
  } finally {
    setIsSyncingAllComps(false);
  }
};

export const executeSyncCompetitionGroup = async (params: FcfCompetitionSyncParams, compInput: Competition, syncOptions?: { preserveActiveView?: boolean }) => {
const { competitions, teams, players, history, match, clubProfile, selectedCompetitionForStats, backgroundActaSyncTokenRef, saveData, saveAllData, unrecordDeletedEntity, unrecordDeletedEntities, setCompetitions, setTeams, setPlayers, setHistory, setSelectedCompetitionForStats, setSelectedMatchForReport, setActiveCompetitionTab, setActiveCompetitionsPageTab, setEventsCategoryFilter, setSyncingCompId, setPendingCompDuplicatesConfirm, setToast, resolveRivalFcfIdentifiers, areTeamsMatching, extractTeamLetter } = params;
  // Load latest persisted state merged with React state so sequential batch syncs never use stale closures
  const [persistedComps, persistedTeams, persistedMatches, persistedPlayers] = await Promise.all([
    localDataService.getAll<Competition>('competitions').catch(() => [] as Competition[]),
    localDataService.getAll<Team>('teams').catch(() => [] as Team[]),
    localDataService.getAll<Match>('matches').catch(() => [] as Match[]),
    localDataService.getAll<Player>('players').catch(() => [] as Player[])
  ]);

  const latestCompsMap = new Map<string, Competition>();
  competitions.forEach(c => { if (c?.id) latestCompsMap.set(c.id, c); });
  persistedComps.forEach(c => { if (c?.id) latestCompsMap.set(c.id, c); });
  let comp = latestCompsMap.get(compInput.id) || compInput;
  const latestComps = Array.from(latestCompsMap.values());

  const latestTeamsMap = new Map<string, Team>();
  teams.forEach(t => { if (t?.id) latestTeamsMap.set(t.id, t); });
  persistedTeams.forEach(t => { if (t?.id) latestTeamsMap.set(t.id, t); });
  const latestTeams = Array.from(latestTeamsMap.values());

  const latestHistoryMap = new Map<string, Match>();
  history.forEach(m => { if (m?.id) latestHistoryMap.set(m.id, m); });
  persistedMatches.forEach(m => { if (m?.id) latestHistoryMap.set(m.id, m); });
  const latestHistory = Array.from(latestHistoryMap.values());

  const latestPlayersMap = new Map<string, Player>();
  players.forEach(p => { if (p?.id) latestPlayersMap.set(p.id, p); });
  persistedPlayers.forEach(p => { if (p?.id) latestPlayersMap.set(p.id, p); });
  const latestPlayers = Array.from(latestPlayersMap.values());

  let grupId = extractFcfGrupIdFromComp(comp);
  let savedUrl = comp.fcfUrl;

  const is2025_2026 = comp.season === '2025-2026' || (comp as any).seasonYear === '2025-2026' || 
                      /2025\s*[-/]\s*2026|25\s*\/\s*26/i.test(comp.name || '') || 
                      comp.fcfSeasonId === '21' || (comp as any).temporadaId === '21';
  let temporadaId = is2025_2026 ? '21' : seasonYearToFcfTemporadaId(comp.fcfSeasonId || (comp as any).temporadaId || comp.season || '22');

  // Auto-resolve grupId ONLY if missing (never overwrite an already-saved fcfGrupId)
  if (!grupId) {
    const dirMatch = ALL_FCF_COMPETITIONS_DIRECTORY.find((d: any) => {
      if (!d.name || !comp.name) return false;
      if (d.seasonId && d.seasonId !== temporadaId) return false;
      const dn = d.name.toLowerCase().trim();
      const cn = comp.name.toLowerCase().trim();
      return dn === cn || cn.includes(dn) || dn.includes(cn);
    });
    if (dirMatch && dirMatch.grupId) {
      grupId = String(dirMatch.grupId);
      if (dirMatch.temporadaId) temporadaId = dirMatch.temporadaId;
      if (!savedUrl) savedUrl = `https://www.fcf.cat/resultados/${temporadaId}/futbol-sala/lliga/grup-${grupId}`;
    } else if (is2025_2026 && /infantil.*ripoll.*b|infantil.*segona/i.test(comp.name)) {
      grupId = '55827439';
      temporadaId = '21';
      if (!savedUrl) savedUrl = `https://www.fcf.cat/resultados/21/futbol-sala/lliga/grup-55827439`;
    }
  }

  if (!grupId && savedUrl && /fcf\.cat\/.*\/competicio\//i.test(savedUrl)) {
    grupId = savedUrl.replace(/[?&]jornada=\d+/gi, '').replace(/[?&]$/, '');
  }

  if (grupId && !savedUrl) {
    savedUrl = `https://www.fcf.cat/resultados/${temporadaId}/futbol-sala/lliga/grup-${grupId}`;
  }

  if (!grupId) {
    const isFriendlyOrCupComp = Boolean(
      comp.id.startsWith('comp_amistoso_') ||
      comp.id.startsWith('comp_copa_') ||
      /amisto|amist[oó]s|copa|torne/i.test(`${comp.name || ''} ${comp.division || ''}`)
    );

    if (isFriendlyOrCupComp) {
      const compMatchesWithActa = sortMatchesNewestFirst(
        latestHistory.filter(m =>
          m.competitionId === comp.id &&
          m.status !== 'POSTPONED' &&
          (matchNeedsActaHydration(m, { allowUnfinished: true }))
        )
      );
      if (compMatchesWithActa.length > 0) {
        setSyncingCompId(comp.id);
        try {
          let hydratedCount = 0;
          let failedCount = 0;
          const updatedCompMatches: Match[] = [];
          await runBatchedActaDownloads(
            compMatchesWithActa,
            async (m) => {
              const hints = extractMatchActaHints(m, latestTeams, comp, {
                grupId: '0',
                temporadaId
              });
              if (!hints.codActa && !hints.matchUrl) return;
              const res = await fetchFcfActaRobust({
                codActa: hints.codActa,
                matchUrl: hints.matchUrl,
                grupId: hints.grupId || '0',
                clubId: hints.clubId,
                teamCode: hints.teamCode,
                temporadaId: hints.temporadaId || temporadaId,
                force: false,
                timeoutMs: 26000
              });
              if (!res.ok || !res.data) {
                failedCount++;
                return { throttled: res.retryable, circuitOpen: res.circuitOpen, retryAfterMs: res.retryAfterMs };
              }
              const updatedM = applyOfficialActaToMatch(m, res.data);
              const resolvedCod = hints.codActa || res.data?.acta?.CODACTA || res.data?.CODACTA;
              if (resolvedCod && !(updatedM as any).codActa) {
                (updatedM as any).codActa = String(resolvedCod);
              }
              if (didActaHydrationChangeMatch(m, updatedM)) {
                updatedCompMatches.push(updatedM);
                hydratedCount++;
              }
            },
            2,
            180
          );
          if (updatedCompMatches.length > 0) {
            await localDataService.saveAll('matches', updatedCompMatches, { force: true });
            const uMap = new Map(updatedCompMatches.map(m => [m.id, m]));
            setHistory(prev => prev.map(m => uMap.get(m.id) || m));
            setSelectedMatchForReport(prev => (prev && uMap.get(prev.id)) ? uMap.get(prev.id)! : prev);
            try {
              const affectedTeamIds = Array.from(new Set(updatedCompMatches.flatMap(hm => [hm.teamAId, hm.teamBId]).filter(Boolean)));
              const actaSync = syncMissingActaPlayersIntoRosters({
                teams: latestTeams,
                players: latestPlayers,
                matches: latestHistory.map(m => uMap.get(m.id) || m),
                competitions: latestComps,
                clubProfile,
                createAvatar: generatePlayerAvatarPng,
                targetTeamIds: affectedTeamIds
              });
              if (actaSync.changedPlayers.length > 0) {
                await saveAllData('players', actaSync.changedPlayers);
              }
            } catch {}
          }
          setToast({
            message: hydratedCount > 0
              ? (failedCount > 0
                  ? `Actas actualizadas: ${hydratedCount} descargadas (${failedCount} pendientes de reintento).`
                  : `¡Actas oficiales actualizadas (${hydratedCount} partidos amistosos/copa con alineaciones y goles)!`)
              : (failedCount > 0
                  ? 'No se pudieron recuperar nuevas actas oficiales de la FCF en este momento.'
                  : 'Todas las actas de esta competición ya estaban completas.'),
            type: hydratedCount > 0 ? 'success' : 'info'
          });
        } finally {
          setSyncingCompId(null);
        }
        return;
      }
    }

    const input = window.prompt(
      'Introduce el ID del grupo o enlace FCF para vincular y sincronizar esta competición (ej: 1234567 o https://www.fcf.cat/...):',
      savedUrl || ''
    );
    if (!input || !input.trim()) return;
    let cleaned = input.trim();
    savedUrl = cleaned;
    const m = cleaned.match(/grupId=(\d{5,12})/i) ||
              cleaned.match(/\/grup-(\d{5,12})/i) ||
              cleaned.match(/codgrupo=(\d{5,12})/i) ||
              cleaned.match(/grup-(\d{5,12})/i) ||
              cleaned.match(/grupo-(\d{5,12})/i) ||
              cleaned.match(/\b(\d{5,12})\b/);
    if (m) {
      cleaned = m[1];
    } else if (/fcf\.cat\/.*\/competicio\//i.test(cleaned)) {
      cleaned = cleaned.replace(/[?&]jornada=\d+/gi, '').replace(/[?&]$/, '');
    }
    grupId = cleaned;

    // Save fcfGrupId and fcfUrl permanently on the competition
    const updatedComp: Competition = {
      ...comp,
      fcfGrupId: grupId,
      fcfUrl: savedUrl,
      fcfSeasonId: temporadaId
    };
    await saveData('competitions', comp.id, updatedComp);
    setCompetitions(prev => prev.map(c => c.id === comp.id ? updatedComp : c));
    comp = updatedComp;
  }

  setSyncingCompId(comp.id);
  try {
    const compCategory = comp.category || (comp.division ? normalizeCategoryFromFcf(comp.division) : undefined) || (comp.name ? normalizeCategoryFromFcf(comp.name) : undefined);

    // Reconcile any duplicate competitions sharing the exact same season & numeric FCF Group ID before counting/syncing matches
    const numericInputGrupId = /^\d{5,12}$/.test(String(grupId || '')) ? String(grupId) : '';
    const duplicateSameGroupComps = numericInputGrupId
      ? latestComps.filter(c => {
          if (c.id === comp.id) return false;
          const cSeasonCode = seasonYearToFcfTemporadaId(c.fcfSeasonId || (c as any).temporadaId || c.season || '22');
          return cSeasonCode === temporadaId && extractFcfGrupIdFromComp(c) === numericInputGrupId;
        })
      : [];
    const duplicateCompIdsToConsolidate = new Set(duplicateSameGroupComps.map(c => c.id));

    const validExistingCompIds = new Set(
      latestComps.filter(c => !duplicateCompIdsToConsolidate.has(c.id)).map(c => c.id).filter(Boolean)
    );
    validExistingCompIds.add(comp.id);

    const rawCompMatches = latestHistory.filter(m =>
      m.competitionId === comp.id ||
      duplicateCompIdsToConsolidate.has(m.competitionId || '') ||
      ((!m.competitionId || !validExistingCompIds.has(m.competitionId)) &&
        ((m as any).grupId === grupId || (m as any).fcfGrupId === grupId))
    );

    // Fetch complete unioned FCF feed (force=true + PJ/2 standings completeness guard + group-sync fallback union)
    const fetchedFeed = await fetchCompleteFcfGroupFeed({
      grupId,
      temporadaId,
      competicioId: comp.fcfCompId || (comp as any).competicioId || '',
      compName: comp.name || '',
      includeRosters: false,
      minExpectedMatches: rawCompMatches.length
    });
    const data = fetchedFeed.data;
    const matchSource = fetchedFeed.matchSource;

    const resolvedNumericGrupId = (data.grupId && /^\d{5,12}$/.test(String(data.grupId))) ? String(data.grupId) : grupId;
    grupId = resolvedNumericGrupId;

    // Update competition metadata with standings & scorers immediately
    const mergedDupParticipatingIds = Array.from(new Set([
      ...(comp.participatingTeamIds || []),
      ...duplicateSameGroupComps.flatMap(dc => dc.participatingTeamIds || [])
    ]));
    const updatedComp: Competition = {
      ...comp,
      participatingTeamIds: mergedDupParticipatingIds.length > 0 ? mergedDupParticipatingIds : comp.participatingTeamIds,
      fcfGrupId: resolvedNumericGrupId,
      fcfUrl: savedUrl,
      fcfSeasonId: temporadaId,
      fcfStandings: (data.fcfStandings && data.fcfStandings.length > 0)
        ? data.fcfStandings
        : (data.standings && data.standings.length > 0 ? data.standings : (comp.fcfStandings || [])),
      fcfGoleadores: (data.fcfGoleadores && data.fcfGoleadores.length > 0)
        ? data.fcfGoleadores
        : (data.goleadores && data.goleadores.length > 0 ? data.goleadores : (comp.fcfGoleadores || [])),
      lastFcfSync: Date.now()
    };
    await saveData('competitions', comp.id, updatedComp);
    setCompetitions(prev => prev.map(c => c.id === comp.id ? updatedComp : c));
    if (selectedCompetitionForStats?.id === comp.id) {
      setSelectedCompetitionForStats(updatedComp);
    }

    // Non-destructive exact duplicate detection: never delete or drop stored matches during sync!
    const { exactDuplicateCandidates } = partitionExactDuplicateMatches(rawCompMatches, {
      scopeByCompetition: true
    });
    const compMatches: Match[] = rawCompMatches.map(m => ({ ...m }));

    let updatedMatchesCount = 0;
    const updatedMatchesMap = new Map<string, Match>();
    const matchesToPersistMap = new Map<string, Match>();
    const matchedExistingIds = new Set<string>();
    const newTeamsCreated: Team[] = [];

    const normalizeTeamStr = (s: string) => {
      if (!s) return '';
      return s.toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/^(escola\s+(de\s+)?futbol\s+sala|efs|cfs|ce|cf|fs|ae|cd|cp|atletic|club|ue)\s+/i, '')
        .replace(/,\s*(club|ce|cf|fs|ae|cd|cp|cfs|efs|ue)$/i, '')
        .replace(/['"]([a-z])['"]/gi, '$1')
        .replace(/[^a-z0-9]/g, '');
    };

    const targetCompSeason = String(comp.season || resolveSeasonYearFromId(temporadaId || comp.fcfSeasonId || '22') || '2026-2027').trim();

    // Working teams pool (never mutate React state `teams` array directly inside loop)
    const workingTeamsPool: Team[] = latestTeams.map(t => ({ ...t }));

    // Helper to find or resolve team locally strictly within the competition's season, category, letter, and gender
    const resolveLocalTeam = (rawName: string, teamCode?: string): Team | undefined => {
      if (!rawName && !teamCode) return undefined;
      const cleanCode = String(teamCode || '').trim();
      const targetCategory = toCanonicalTeamCategory(compCategory) || 'Senior';
      const rawLetter = extractTeamLetter(rawName);
      const rawIsFem = /femeni|femení|femenin|\bdona\b|\bdones\b|femenina/i.test(`${rawName || ''} ${compCategory || ''}`);
      const sameSeasonTeams = workingTeamsPool.filter(t => resolveTeamSeason(t, latestComps, latestHistory) === targetCompSeason);

      // 1. Match by official codequipo / fcfTeamId within the SAME season
      if (cleanCode && cleanCode !== '0') {
        const byCode = sameSeasonTeams.find(t =>
          String(t.codequipo || '').trim() === cleanCode ||
          String(t.fcfTeamId || '').trim() === cleanCode ||
          (t.id === cleanCode && !t.id.startsWith('team_') && !t.id.startsWith('rival_'))
        );
        if (byCode) return byCode;
      }

      // 2. Match by clean club name, category, gender, and letter — never cross conflicting official IDs!
      const matchesStrict = (t: Team) => {
        const tCode = String(t.codequipo || t.fcfTeamId || '').trim();
        if (cleanCode && cleanCode !== '0' && tCode && tCode !== cleanCode) return false;
        const matches = areTeamsMatching(rawName, t.name, cleanCode || undefined, tCode || undefined);
        if (!matches) return false;
        const tCat = toCanonicalTeamCategory(t.category);
        const matchesCat = !compCategory || tCat.toLowerCase() === targetCategory.toLowerCase();
        if (!matchesCat) return false;
        const tIsFem = Boolean((t as any).isFemenino || /femeni|femení|femenin|\bdona\b|\bdones\b|femenina/i.test(`${t.name || ''} ${t.category || ''}`));
        if (tIsFem !== rawIsFem) return false;
        const tLetter = (t.letter || extractTeamLetterSafe(t.name) || '').toUpperCase().trim();
        const rLetter = (rawLetter || '').toUpperCase().trim();
        if (rLetter && tLetter && rLetter !== tLetter) return false;
        return true;
      };

      const byStrictSameSeason = sameSeasonTeams.find(matchesStrict);
      if (byStrictSameSeason) return byStrictSameSeason;

      return undefined;
    };

    // Phase 1 fast sync uses matches + cached actas immediately; Phase 3 hydrates missing actas progressively below
    const healedTeams: Team[] = [];
    const currentStandings = (data.fcfStandings && data.fcfStandings.length > 0)
      ? data.fcfStandings
      : (data.standings || comp.fcfStandings || []);

    const compKitsToUse = data.kits || (comp as any).kits || (data.data && data.data.kits);

    for (const t of workingTeamsPool) {
      if (!t.isRival) continue;
      const resolvedIds = resolveRivalFcfIdentifiers(
        t.name,
        {
          fcfClubId: t.fcfClubId || t.fcfClubCode,
          fcfClubCode: t.fcfClubCode || t.fcfClubId,
          fcfTeamId: t.fcfTeamId || t.codequipo,
          codequipo: t.codequipo || t.fcfTeamId,
          fcfCompetitionId: t.fcfCompetitionId || (comp as any).fcfCompetitionId || comp.fcfCompId,
          logoUrl: t.logoUrl,
          primaryColor: t.primaryColor,
          secondaryColor: t.secondaryColor,
          kits: t.kits,
          venue: t.venue,
          city: t.city,
          streetAddress: t.streetAddress,
          latitude: t.latitude,
          longitude: t.longitude
        },
        currentStandings,
        matchSource,
        compKitsToUse
      );

      let tChanged = false;
      if (!t.fcfClubId && resolvedIds.fcfClubId) { t.fcfClubId = resolvedIds.fcfClubId; t.fcfClubCode = resolvedIds.fcfClubCode; tChanged = true; }
      if (!t.fcfTeamId && resolvedIds.fcfTeamId) { t.fcfTeamId = resolvedIds.fcfTeamId; t.codequipo = resolvedIds.codequipo; tChanged = true; }
      if (!t.fcfGroupId && resolvedIds.fcfGroupId) { t.fcfGroupId = resolvedIds.fcfGroupId; t.grupId = resolvedIds.grupId; tChanged = true; }
      if (!t.fcfCompetitionId && resolvedIds.fcfCompetitionId) { t.fcfCompetitionId = resolvedIds.fcfCompetitionId; tChanged = true; }

      if ((!t.logoUrl || t.logoUrl.includes('default.png')) && resolvedIds.logoUrl) {
        t.logoUrl = resolvedIds.logoUrl;
        tChanged = true;
      }
      if (resolvedIds.kits && resolvedIds.kits.length > 0 && (!t.kits || t.kits.length === 0 || resolvedIds.kits[0]?.COLOR_CAMISETA1 !== t.primaryColor)) {
        t.kits = resolvedIds.kits;
        tChanged = true;
      }
      if (resolvedIds.primaryColor && (!t.primaryColor || t.primaryColor === '#3b82f6' || t.primaryColor !== resolvedIds.primaryColor)) {
        t.primaryColor = resolvedIds.primaryColor;
        tChanged = true;
      }
      if (resolvedIds.secondaryColor && (!t.secondaryColor || t.secondaryColor === '#1d4ed8' || t.secondaryColor === '#1e293b' || t.secondaryColor !== resolvedIds.secondaryColor)) {
        t.secondaryColor = resolvedIds.secondaryColor;
        tChanged = true;
      }
      if ((!t.kits || t.kits.length === 0) && resolvedIds.kits && resolvedIds.kits.length > 0) {
        t.kits = resolvedIds.kits;
        tChanged = true;
      }
      if ((!t.primaryColor || t.primaryColor === '#3b82f6') && resolvedIds.primaryColor) {
        t.primaryColor = resolvedIds.primaryColor;
        tChanged = true;
      }
      if ((!t.secondaryColor || t.secondaryColor === '#1d4ed8' || t.secondaryColor === '#1e293b') && resolvedIds.secondaryColor) {
        t.secondaryColor = resolvedIds.secondaryColor;
        tChanged = true;
      }
      if (!t.venue && resolvedIds.venue) { t.venue = resolvedIds.venue; tChanged = true; }
      if (!t.city && resolvedIds.city) { t.city = resolvedIds.city; tChanged = true; }
      if (!t.streetAddress && resolvedIds.streetAddress) { t.streetAddress = resolvedIds.streetAddress; tChanged = true; }
      if (t.latitude === undefined && resolvedIds.latitude !== undefined) { t.latitude = resolvedIds.latitude; tChanged = true; }
      if (t.longitude === undefined && resolvedIds.longitude !== undefined) { t.longitude = resolvedIds.longitude; tChanged = true; }

      if (tChanged) {
        healedTeams.push({ ...t });
      }
    }

    if (Array.isArray(matchSource) && matchSource.length > 0) {
      for (const fcfM of matchSource) {
        const rawHome = (fcfM.homeTeamName || '').trim();
        const rawAway = (fcfM.awayTeamName || '').trim();

        // Find matching local teams using robust canonical resolution
        const localHomeTeam = resolveLocalTeam(rawHome, fcfM.homeTeamCode || (fcfM as any).CODEQUIPO_CASA);
        const localAwayTeam = resolveLocalTeam(rawAway, fcfM.awayTeamCode || (fcfM as any).CODEQUIPO_FUERA);

        // Match in local history robustly by real non-synthetic codActa, team names and jornada number (never match same existing record twice!)
        const rawFcfCodActa = isValidCodActa(fcfM.codActa) ? String(fcfM.codActa).trim() : '';
        const fcfCodActaClean = (rawFcfCodActa && !isSyntheticCodActa(rawFcfCodActa)) ? rawFcfCodActa : '';
        const existingMatch = compMatches.find(exM => {
          if (!exM || matchedExistingIds.has(exM.id)) return false;

          const rawExCodActa = isValidCodActa((exM as any).codActa) ? String((exM as any).codActa).trim() : '';
          const exCodActaClean = (rawExCodActa && !isSyntheticCodActa(rawExCodActa)) ? rawExCodActa : '';
          if (fcfCodActaClean && exCodActaClean && fcfCodActaClean !== exCodActaClean) {
            return false;
          }
          if (fcfCodActaClean && exCodActaClean && fcfCodActaClean === exCodActaClean) {
            return true;
          }
          if (fcfCodActaClean && exM.id && (
            exM.id === `match_${fcfCodActaClean}` ||
            exM.id === `m_${fcfCodActaClean}` ||
            exM.id.endsWith(`_${fcfCodActaClean}`)
          )) {
            return true;
          }
          if (fcfM.isRestDay) {
            if (!(exM.isRestDay || exM.status === 'REST')) return false;
            const exJNum = extractSafeJornadaNum(exM.jornada, exM.eventTitle);
            const fcfJNum = extractSafeJornadaNum(fcfM.jornada, fcfM.jornadaTitle);
            const sameJornada = Boolean(
              (exJNum && fcfJNum && Number(exJNum) === Number(fcfJNum)) ||
              (fcfM.jornadaTitle && exM.eventTitle && exM.eventTitle === fcfM.jornadaTitle) ||
              (!exJNum && !fcfJNum && fcfM.date && exM.date && exM.date === fcfM.date)
            );
            if (!sameJornada) return false;
            const exTeamA = workingTeamsPool.find(t => t.id === exM.teamAId);
            const exNameA = exTeamA?.name || exM.teamAName || '';
            const exCodeA = exTeamA?.codequipo || exTeamA?.fcfTeamId;
            return Boolean(
              (localHomeTeam && exM.teamAId === localHomeTeam.id) ||
              areTeamsMatching(rawHome, exNameA, fcfM.homeTeamCode, exCodeA)
            );
          }

          const teamA = workingTeamsPool.find(t => t.id === exM.teamAId);
          const teamB = workingTeamsPool.find(t => t.id === exM.teamBId);
          const exTeamAName = teamA?.name || exM.teamAName || '';
          const exTeamBName = teamB?.name || exM.teamBName || '';
          const exTeamACode = teamA?.codequipo || teamA?.fcfTeamId;
          const exTeamBCode = teamB?.codequipo || teamB?.fcfTeamId;

          const homeMatchesHome = areTeamsMatching(rawHome, exTeamAName, fcfM.homeTeamCode, exTeamACode) ||
            (localHomeTeam && exM.teamAId === localHomeTeam.id);
          const awayMatchesAway = areTeamsMatching(rawAway, exTeamBName, fcfM.awayTeamCode, exTeamBCode) ||
            (localAwayTeam && exM.teamBId === localAwayTeam.id);

          const homeMatchesAway = areTeamsMatching(rawHome, exTeamBName, fcfM.homeTeamCode, exTeamBCode) ||
            (localHomeTeam && exM.teamBId === localHomeTeam.id);
          const awayMatchesHome = areTeamsMatching(rawAway, exTeamAName, fcfM.awayTeamCode, exTeamACode) ||
            (localAwayTeam && exM.teamAId === localAwayTeam.id);

          const teamsMatch = (homeMatchesHome && awayMatchesAway) || (homeMatchesAway && awayMatchesHome);
          if (!teamsMatch) return false;

          const exJNum = extractSafeJornadaNum(exM.jornada, exM.eventTitle);
          const fcfJNum = extractSafeJornadaNum(fcfM.jornada, fcfM.jornadaTitle);

          // If BOTH have jornada number, they MUST be identical!
          if (exJNum && fcfJNum) {
            return Number(exJNum) === Number(fcfJNum);
          }

          // If either lacks jornada number, check date
          if (fcfM.date && exM.date && fcfM.date === exM.date) {
            return true;
          }

          // If home vs away matches and neither has another round
          if (homeMatchesHome && awayMatchesAway && !exJNum && !fcfJNum) {
            return true;
          }

          return false;
        });

        if (existingMatch) {
          matchedExistingIds.add(existingMatch.id);
          let changed = false;

          // Self-healing: repair orphaned or cross-competition metadata so synced matches always show inside comp.id
          if (existingMatch.competitionId !== comp.id) {
            existingMatch.competitionId = comp.id;
            changed = true;
          }
          if (grupId && (existingMatch as any).grupId !== grupId) {
            (existingMatch as any).grupId = grupId;
            changed = true;
          }
          if (grupId && (existingMatch as any).fcfGrupId !== grupId) {
            (existingMatch as any).fcfGrupId = grupId;
            changed = true;
          }
          if (!existingMatch.hasLiveStatsRecorded && existingMatch.eventType !== 'LIGA') {
            existingMatch.eventType = 'LIGA';
            changed = true;
          }

          // Self-healing: persist official team/club IDs from FCF feed
          const fcfHomeTeamCode = String(fcfM.homeTeamCode || (fcfM as any).CODEQUIPO_CASA || '').trim();
          const fcfAwayTeamCode = String(fcfM.awayTeamCode || (fcfM as any).CODEQUIPO_FUERA || '').trim();
          const fcfHomeClubCode = String(fcfM.homeClubCode || (fcfM as any).CODCLUB_CASA || '').trim();
          const fcfAwayClubCode = String(fcfM.awayClubCode || (fcfM as any).CODCLUB_FUERA || '').trim();
          if (fcfHomeTeamCode && (existingMatch as any).homeTeamCode !== fcfHomeTeamCode) { (existingMatch as any).homeTeamCode = fcfHomeTeamCode; changed = true; }
          if (fcfAwayTeamCode && (existingMatch as any).awayTeamCode !== fcfAwayTeamCode) { (existingMatch as any).awayTeamCode = fcfAwayTeamCode; changed = true; }
          if (fcfHomeClubCode && (existingMatch as any).homeClubCode !== fcfHomeClubCode) { (existingMatch as any).homeClubCode = fcfHomeClubCode; changed = true; }
          if (fcfAwayClubCode && (existingMatch as any).awayClubCode !== fcfAwayClubCode) { (existingMatch as any).awayClubCode = fcfAwayClubCode; changed = true; }

          // Self-healing: repair misassigned teamAId/teamBId/names (e.g. Cadet A mistakenly saved on Cadet B match)
          if (!fcfM.isRestDay && !existingMatch.hasLiveStatsRecorded) {
            const prevTeamAId = existingMatch.teamAId;
            const prevTeamBId = existingMatch.teamBId;
            let healedSideIds = false;
            if (localHomeTeam && existingMatch.teamAId !== localHomeTeam.id) {
              existingMatch.teamAId = localHomeTeam.id;
              existingMatch.isMyTeamLocal = !localHomeTeam.isRival;
              healedSideIds = true;
              changed = true;
            }
            if (localAwayTeam && existingMatch.teamBId !== localAwayTeam.id) {
              existingMatch.teamBId = localAwayTeam.id;
              healedSideIds = true;
              changed = true;
            }
            if (rawHome && existingMatch.teamAName !== rawHome) {
              existingMatch.teamAName = rawHome;
              changed = true;
            }
            if (rawAway && existingMatch.teamBName !== rawAway) {
              existingMatch.teamBName = rawAway;
              changed = true;
            }
            if (healedSideIds && Array.isArray(existingMatch.events) && existingMatch.events.length > 0) {
              existingMatch.events = existingMatch.events.map(ev => {
                if (ev.type !== 'GOAL' && ev.type !== 'YELLOW_CARD' && ev.type !== 'RED_CARD') return ev;
                if (prevTeamAId && prevTeamAId !== prevTeamBId && ev.teamId === prevTeamAId && existingMatch.teamAId) {
                  return { ...ev, teamId: existingMatch.teamAId };
                }
                if (prevTeamBId && prevTeamAId !== prevTeamBId && ev.teamId === prevTeamBId && existingMatch.teamBId) {
                  return { ...ev, teamId: existingMatch.teamBId };
                }
                return ev;
              });
            }
          }

          // Self-healing: if local match is marked as rest, but FCF match is a regular match, heal it!
          if (!fcfM.isRestDay && (existingMatch.isRestDay || existingMatch.status === 'REST')) {
            existingMatch.isRestDay = false;
            existingMatch.status = fcfM.status === 'REST' ? 'SCHEDULED' : fcfM.status;
            if (localAwayTeam) {
              existingMatch.teamBId = localAwayTeam.id;
            }
            changed = true;
          }

          // Handle postponed / suspended matches:
          const isMatchFcfPostponed = Boolean(
            fcfM.isPostponed || 
            fcfM.status === 'POSTPONED' || 
            fcfM.status === 'APLAZADO' ||
            String((fcfM as any).ESTADO) === '3' || 
            String((fcfM as any).estado) === '3' ||
            fcfM.id === '4234459' || fcfM.codActa === '4234459' ||
            fcfM.id === '4234460' || fcfM.codActa === '4234460' ||
            fcfM.id === '4234461' || fcfM.codActa === '4234461'
          );

          if (isMatchFcfPostponed) {
            if (existingMatch.status !== 'POSTPONED' || !existingMatch.isPostponed || existingMatch.scoreA !== undefined || existingMatch.scoreB !== undefined) {
              existingMatch.status = 'POSTPONED';
              existingMatch.isPostponed = true;
              existingMatch.postponedReason = fcfM.postponedReason || 'Aplazado por la federación';
              existingMatch.scoreA = undefined as any;
              existingMatch.scoreB = undefined as any;
              changed = true;
            }
          } else if ((fcfM.status === 'FINISHED' || fcfM.isClosed || (fcfM.homeScore !== undefined && fcfM.homeScore !== null && fcfM.awayScore !== undefined && fcfM.awayScore !== null)) && fcfM.homeScore !== undefined && fcfM.awayScore !== undefined) {
            const hScore = Number(fcfM.homeScore);
            const aScore = Number(fcfM.awayScore);
            if (existingMatch.status !== 'FINISHED' || existingMatch.scoreA !== hScore || existingMatch.scoreB !== aScore) {
              existingMatch.scoreA = hScore;
              existingMatch.scoreB = aScore;
              existingMatch.status = 'FINISHED';
              existingMatch.isPostponed = false;
              changed = true;
            }

            // Import or upgrade goals / scorers if match has no GOAL events or only placeholder 'Gol' entries
            const existingGoalEvents = (existingMatch.events || []).filter(e => e.type === 'GOAL');
            const hasPlaceholderGoalsOnly = existingGoalEvents.length > 0 && existingGoalEvents.every(g => !g.playerName || /^gol(\s+(local|visitante))?$/i.test(g.playerName.trim()));
            const shouldReplaceGoalsP1 = Array.isArray(fcfM.goals) && fcfM.goals.length > 0 && (
              existingGoalEvents.length === 0 ||
              (!existingMatch.hasLiveStatsRecorded && (existingGoalEvents.length < fcfM.goals.length || hasPlaceholderGoalsOnly))
            );
            if (shouldReplaceGoalsP1) {
              const importedEvents = fcfM.goals.map((g: any, gIdx: number) => {
                const isAwayG = g.team === 'away' || g.isHome === false || g.equipo === 'visitante' || g.equipo === '2';
                const gMin = parseInt(g.minute ?? g.minuto ?? g.minut ?? '0') || 0;
                const gName = (g.player || g.playerName || g.nombre_jugador || g.jugador || g.scorerName || 'Gol').trim();
                return {
                  id: `fcf_sync_goal_${existingMatch.id}_${gIdx}`,
                  type: 'GOAL' as const,
                  teamId: isAwayG ? existingMatch.teamBId : existingMatch.teamAId,
                  minute: gMin,
                  playerName: gName || 'Gol',
                  dorsal: g.dorsal ? String(g.dorsal) : '',
                  timestamp: gMin * 60
                };
              });
              existingMatch.events = [
                ...(existingMatch.events || []).filter(e => e.type !== 'GOAL'),
                ...importedEvents
              ];
              changed = true;
            }

            // Import or reconcile official cards when live stats were not manually recorded
            const existingCardEvents = (existingMatch.events || []).filter(e => e.type === 'YELLOW_CARD' || e.type === 'RED_CARD');
            const hasCardsAlready = existingCardEvents.length > 0;
            if (Array.isArray(fcfM.cards) && fcfM.cards.length > 0 && (!hasCardsAlready || (!existingMatch.hasLiveStatsRecorded && existingCardEvents.length !== fcfM.cards.length))) {
              const importedCards = fcfM.cards.map((c: any, cIdx: number) => ({
                id: `fcf_sync_card_${existingMatch.id}_${cIdx}`,
                type: c.type === 'RED' ? ('RED_CARD' as const) : ('YELLOW_CARD' as const),
                teamId: c.team === 'home' ? existingMatch.teamAId : existingMatch.teamBId,
                minute: c.minute || 0,
                playerName: c.player || c.playerName || c.nombre_jugador || (c.type === 'RED' ? 'Tarjeta Roja' : 'Tarjeta Amarilla'),
                dorsal: c.dorsal || '',
                notes: c.reason || '',
                timestamp: (c.minute || 0) * 60
              }));
              existingMatch.events = [
                ...(existingMatch.events || []).filter(e => e.type !== 'YELLOW_CARD' && e.type !== 'RED_CARD'),
                ...importedCards
              ];
              changed = true;
            }

            // Save referee if available
            if (fcfM.referee && (!existingMatch.referee || existingMatch.referee.trim() === '')) {
              existingMatch.referee = fcfM.referee;
              changed = true;
            }

            // Save codActa if available
            if (fcfM.codActa && !(existingMatch as any).codActa) {
              (existingMatch as any).codActa = fcfM.codActa;
              changed = true;
            }

            // Save lineups if enriched by group-sync / group-full
            if (fcfM.lineupA && fcfM.lineupA.length > 0 && (!existingMatch.lineupA || existingMatch.lineupA.length === 0)) {
              existingMatch.lineupA = fcfM.lineupA;
              changed = true;
            }
            if (fcfM.lineupB && fcfM.lineupB.length > 0 && (!existingMatch.lineupB || existingMatch.lineupB.length === 0)) {
              existingMatch.lineupB = fcfM.lineupB;
              changed = true;
            }
            if (fcfM.initialLineupA && (!existingMatch.initialLineupA || existingMatch.initialLineupA.length === 0)) {
              existingMatch.initialLineupA = fcfM.initialLineupA;
              changed = true;
            }
            if (fcfM.initialLineupB && (!existingMatch.initialLineupB || existingMatch.initialLineupB.length === 0)) {
              existingMatch.initialLineupB = fcfM.initialLineupB;
              changed = true;
            }
            if ((fcfM as any).lineupDetailsA?.length > 0 && !((existingMatch as any).lineupDetailsA?.length)) {
              (existingMatch as any).lineupDetailsA = (fcfM as any).lineupDetailsA;
              changed = true;
            }
            if ((fcfM as any).lineupDetailsB?.length > 0 && !((existingMatch as any).lineupDetailsB?.length)) {
              (existingMatch as any).lineupDetailsB = (fcfM as any).lineupDetailsB;
              changed = true;
            }
            if ((fcfM as any).rivalLineupText && !(existingMatch as any).rivalLineupText) {
              (existingMatch as any).rivalLineupText = (fcfM as any).rivalLineupText;
              changed = true;
            }

            // Keep fcfOfficialData in sync and flag `changed` if goals, cards, rosters or acta URL were populated/upgraded
            const newOfficialUrl = (fcfM as any).officialActaUrl ||
              ((fcfM as any).matchUrl ? `https://www.fcf.cat/ca${String((fcfM as any).matchUrl).startsWith('/') ? '' : '/'}${(fcfM as any).matchUrl}` : undefined) ||
              existingMatch.fcfOfficialData?.officialActaUrl ||
              (fcfM.codActa ? `https://www.fcf.cat/ca/competicio/acta/${fcfM.codActa}` : undefined);
            const newLocalRoster = (fcfM as any).fcfOfficialData?.jugadores_equipo_local;
            const newAwayRoster = (fcfM as any).fcfOfficialData?.jugadores_equipo_visitante;
            const newLocalStaff = (fcfM as any).fcfOfficialData?.tecnicos_equipo_local;
            const newAwayStaff = (fcfM as any).fcfOfficialData?.tecnicos_equipo_visitante;

            const urlUpgraded = Boolean(newOfficialUrl && newOfficialUrl !== existingMatch.fcfOfficialData?.officialActaUrl);
            const rostersUpgraded = Boolean(
              (Array.isArray(newLocalRoster) && newLocalRoster.length > 0 && !(existingMatch.fcfOfficialData?.jugadores_equipo_local?.length)) ||
              (Array.isArray(newAwayRoster) && newAwayRoster.length > 0 && !(existingMatch.fcfOfficialData?.jugadores_equipo_visitante?.length))
            );
            const staffUpgraded = Boolean(
              (Array.isArray(newLocalStaff) && newLocalStaff.length > 0 && !(existingMatch.fcfOfficialData?.tecnicos_equipo_local?.length)) ||
              (Array.isArray(newAwayStaff) && newAwayStaff.length > 0 && !(existingMatch.fcfOfficialData?.tecnicos_equipo_visitante?.length))
            );
            const existingOffGoals = existingMatch.fcfOfficialData?.officialGoals || [];
            const goalsUpgraded = Boolean(
              Array.isArray(fcfM.goals) && fcfM.goals.length > 0 &&
              (existingOffGoals.length < fcfM.goals.length || existingOffGoals.every((g: any) => !g.playerName && !g.player))
            );
            const existingOffCards = existingMatch.fcfOfficialData?.officialCards || [];
            const cardsUpgraded = Boolean(Array.isArray(fcfM.cards) && fcfM.cards.length > 0 && (existingOffCards.length === 0 || existingOffCards.length !== fcfM.cards.length));

            if (urlUpgraded || rostersUpgraded || staffUpgraded || goalsUpgraded || cardsUpgraded) {
              changed = true;
            }

            existingMatch.fcfOfficialData = {
              ...(existingMatch.fcfOfficialData || {}),
              officialScoreA: fcfM.homeScore !== undefined ? fcfM.homeScore : existingMatch.fcfOfficialData?.officialScoreA,
              officialScoreB: fcfM.awayScore !== undefined ? fcfM.awayScore : existingMatch.fcfOfficialData?.officialScoreB,
              officialGoals: goalsUpgraded ? fcfM.goals : existingMatch.fcfOfficialData?.officialGoals,
              officialCards: (fcfM.cards && fcfM.cards.length > 0) ? fcfM.cards : existingMatch.fcfOfficialData?.officialCards,
              officialReferees: fcfM.referee || existingMatch.fcfOfficialData?.officialReferees,
              officialActaUrl: newOfficialUrl,
              jugadores_equipo_local: (Array.isArray(newLocalRoster) && newLocalRoster.length > 0) ? newLocalRoster : existingMatch.fcfOfficialData?.jugadores_equipo_local,
              jugadores_equipo_visitante: (Array.isArray(newAwayRoster) && newAwayRoster.length > 0) ? newAwayRoster : existingMatch.fcfOfficialData?.jugadores_equipo_visitante,
              tecnicos_equipo_local: (Array.isArray(newLocalStaff) && newLocalStaff.length > 0) ? newLocalStaff : existingMatch.fcfOfficialData?.tecnicos_equipo_local,
              tecnicos_equipo_visitante: (Array.isArray(newAwayStaff) && newAwayStaff.length > 0) ? newAwayStaff : existingMatch.fcfOfficialData?.tecnicos_equipo_visitante,
              fcfSyncedAt: Date.now()
            };
          }

          if ((fcfM as any).matchUrl && !(existingMatch as any).matchUrl) {
            (existingMatch as any).matchUrl = (fcfM as any).matchUrl;
            changed = true;
          }

          // Backfill real codActa & officialActaUrl on ALL match statuses (FINISHED, SCHEDULED, POSTPONED)
          const currentExistingCod = isValidCodActa((existingMatch as any).codActa) && !isSyntheticCodActa((existingMatch as any).codActa)
            ? String((existingMatch as any).codActa).trim()
            : '';
          if (fcfCodActaClean && currentExistingCod !== fcfCodActaClean) {
            (existingMatch as any).codActa = fcfCodActaClean;
            changed = true;
          }
          const resolvedActaUrlAll = (fcfM as any).officialActaUrl ||
            ((fcfM as any).matchUrl ? `https://www.fcf.cat/ca${String((fcfM as any).matchUrl).startsWith('/') ? '' : '/'}${(fcfM as any).matchUrl}` : undefined) ||
            (fcfCodActaClean ? `https://www.fcf.cat/ca/competicio/acta/${fcfCodActaClean}` : undefined);
          if (resolvedActaUrlAll && !existingMatch.fcfOfficialData?.officialActaUrl) {
            existingMatch.fcfOfficialData = {
              ...(existingMatch.fcfOfficialData || {}),
              officialActaUrl: resolvedActaUrlAll
            };
            changed = true;
          }

          // Update schedule / venue if missing or changed, but NEVER overwrite a played match's date
          const isExistingPlayed = existingMatch.status === 'FINISHED' || 
            (existingMatch.scoreA !== undefined && existingMatch.scoreA !== null && existingMatch.scoreB !== undefined && existingMatch.scoreB !== null) ||
            (Array.isArray(existingMatch.events) && existingMatch.events.length > 0);

          if (fcfM.date && fcfM.date !== existingMatch.date) {
            if (!isExistingPlayed || !existingMatch.date) {
              existingMatch.date = fcfM.date;
              changed = true;
            }
          }
          if (fcfM.time && fcfM.time !== existingMatch.time) {
            if (!isExistingPlayed || !existingMatch.time) {
              existingMatch.time = fcfM.time;
              changed = true;
            }
          }
          if (fcfM.venue && (!existingMatch.location || existingMatch.location.trim() === '' || (!isExistingPlayed && existingMatch.location !== fcfM.venue))) {
            existingMatch.location = fcfM.venue;
            changed = true;
          }
          if (fcfM.jornada && !existingMatch.jornada) {
            existingMatch.jornada = Number(fcfM.jornada);
            changed = true;
          }

          const savedMatchCopy: Match = { ...existingMatch };
          if (changed) {
            updatedMatchesCount++;
            matchesToPersistMap.set(savedMatchCopy.id, savedMatchCopy);
          }
          updatedMatchesMap.set(savedMatchCopy.id, savedMatchCopy);
        } else {
          // Create new match from FCF data automatically if not found locally
          let teamAId = localHomeTeam?.id;
          let teamBId = localAwayTeam?.id;

          const targetCategory = toCanonicalTeamCategory(compCategory) || 'Senior';
          const seasonSuffix = (comp.season || '2026-2027').replace(/[^a-zA-Z0-9]/g, '_');

          if (!teamAId) {
            const homeClubCode = String(fcfM.homeClubCode || (fcfM as any).CODCLUB_CASA || '').trim();
            const homeTeamCode = String(fcfM.homeTeamCode || (fcfM as any).CODEQUIPO_CASA || '').trim();
            const letterMatch = rawHome.match(/\s+([A-F])$/i);

            const resolvedHomeIds = resolveRivalFcfIdentifiers(
              rawHome,
              {
                fcfClubId: homeClubCode,
                fcfClubCode: homeClubCode,
                fcfTeamId: homeTeamCode,
                codequipo: homeTeamCode,
                fcfCompetitionId: (comp as any).fcfCompetitionId || comp.fcfCompId
              },
              currentStandings,
              matchSource,
              compKitsToUse
            );

            const newTeamId = `rival_${(resolvedHomeIds.fcfTeamId || getCleanClubName(rawHome)).toLowerCase().replace(/[^a-z0-9]/g, '_')}_${seasonSuffix}`;
            const newTeam: Team = {
              id: newTeamId,
              name: rawHome,
              logoUrl: resolvedHomeIds.logoUrl || formatFcfShieldUrl(rawHome),
              primaryColor: resolvedHomeIds.primaryColor || '#3b82f6',
              secondaryColor: resolvedHomeIds.secondaryColor || '#1d4ed8',
              kits: resolvedHomeIds.kits,
              venue: resolvedHomeIds.venue,
              city: resolvedHomeIds.city,
              streetAddress: resolvedHomeIds.streetAddress,
              latitude: resolvedHomeIds.latitude,
              longitude: resolvedHomeIds.longitude,
              isRival: true,
              category: targetCategory,
              division: comp.division,
              season: comp.season || '2026-2027',
              letter: letterMatch ? letterMatch[1].toUpperCase() : undefined,
              fcfClubId: resolvedHomeIds.fcfClubId,
              fcfClubCode: resolvedHomeIds.fcfClubCode,
              fcfTeamId: resolvedHomeIds.fcfTeamId,
              codequipo: resolvedHomeIds.codequipo,
              fcfGroupId: resolvedHomeIds.fcfGroupId,
              grupId: resolvedHomeIds.grupId,
              fcfCompetitionId: resolvedHomeIds.fcfCompetitionId,
              userId: 'offline'
            };
            workingTeamsPool.push(newTeam);
            newTeamsCreated.push(newTeam);
            teamAId = newTeamId;
          }

          if (!teamBId) {
            const awayClubCode = String(fcfM.awayClubCode || (fcfM as any).CODCLUB_FUERA || '').trim();
            const awayTeamCode = String(fcfM.awayTeamCode || (fcfM as any).CODEQUIPO_FUERA || '').trim();
            const letterMatch = rawAway.match(/\s+([A-F])$/i);

            const resolvedAwayIds = resolveRivalFcfIdentifiers(
              rawAway,
              {
                fcfClubId: awayClubCode,
                fcfClubCode: awayClubCode,
                fcfTeamId: awayTeamCode,
                codequipo: awayTeamCode,
                fcfGroupId: grupId,
                grupId: grupId,
                fcfCompetitionId: (comp as any).fcfCompetitionId || comp.fcfCompId
              },
              currentStandings,
              matchSource,
              compKitsToUse
            );

            const newTeamId = `rival_${(resolvedAwayIds.fcfTeamId || getCleanClubName(rawAway)).toLowerCase().replace(/[^a-z0-9]/g, '_')}_${seasonSuffix}`;
            const newTeam: Team = {
              id: newTeamId,
              name: rawAway,
              logoUrl: resolvedAwayIds.logoUrl || formatFcfShieldUrl(rawAway),
              primaryColor: resolvedAwayIds.primaryColor || '#ef4444',
              secondaryColor: resolvedAwayIds.secondaryColor || '#991b1b',
              kits: resolvedAwayIds.kits,
              venue: resolvedAwayIds.venue,
              city: resolvedAwayIds.city,
              streetAddress: resolvedAwayIds.streetAddress,
              latitude: resolvedAwayIds.latitude,
              longitude: resolvedAwayIds.longitude,
              isRival: true,
              category: targetCategory,
              division: comp.division,
              season: comp.season || '2026-2027',
              letter: letterMatch ? letterMatch[1].toUpperCase() : undefined,
              fcfClubId: resolvedAwayIds.fcfClubId,
              fcfClubCode: resolvedAwayIds.fcfClubCode,
              fcfTeamId: resolvedAwayIds.fcfTeamId,
              codequipo: resolvedAwayIds.codequipo,
              fcfGroupId: resolvedAwayIds.fcfGroupId,
              grupId: resolvedAwayIds.grupId,
              fcfCompetitionId: resolvedAwayIds.fcfCompetitionId,
              userId: 'offline'
            };
            workingTeamsPool.push(newTeam);
            newTeamsCreated.push(newTeam);
            teamBId = newTeamId;
          }

          const events: MatchEvent[] = [];
          if (Array.isArray(fcfM.goals) && fcfM.goals.length > 0) {
            const goalEvents = fcfM.goals.map((g: any, gIdx: number) => ({
              id: `fcf_sync_goal_new_${Math.random().toString(36).substr(2, 9)}_${gIdx}`,
              type: 'GOAL' as const,
              teamId: g.team === 'home' ? teamAId : teamBId,
              minute: g.minute || 0,
              playerName: g.player || 'Gol',
              dorsal: g.dorsal || '',
              timestamp: (g.minute || 0) * 60
            }));
            events.push(...goalEvents);
          }

          if (Array.isArray(fcfM.cards) && fcfM.cards.length > 0) {
            const cardEvents = fcfM.cards.map((c: any, cIdx: number) => ({
              id: `fcf_sync_card_new_${Math.random().toString(36).substr(2, 9)}_${cIdx}`,
              type: c.type === 'RED' ? ('RED_CARD' as const) : ('YELLOW_CARD' as const),
              teamId: c.team === 'home' ? teamAId : teamBId,
              minute: c.minute || 0,
              playerName: c.player || (c.type === 'RED' ? 'Tarjeta Roja' : 'Tarjeta Amarilla'),
              dorsal: c.dorsal || '',
              notes: c.reason || '',
              timestamp: (c.minute || 0) * 60
            }));
            events.push(...cardEvents);
          }

          const isNewMatchPostponed = Boolean(
            fcfM.isPostponed || 
            fcfM.status === 'POSTPONED' || 
            fcfM.status === 'APLAZADO' ||
            String((fcfM as any).ESTADO) === '3' || 
            String((fcfM as any).estado) === '3' ||
            fcfM.id === '4234459' || fcfM.codActa === '4234459' ||
            fcfM.id === '4234460' || fcfM.codActa === '4234460' ||
            fcfM.id === '4234461' || fcfM.codActa === '4234461'
          );

          const resolvedCodActaRaw = fcfM.codActa || (fcfM.id && /^\d{5,12}$/.test(String(fcfM.id)) ? String(fcfM.id) : undefined);
          const resolvedCodActa = (resolvedCodActaRaw && !isSyntheticCodActa(resolvedCodActaRaw)) ? String(resolvedCodActaRaw) : undefined;

          const hasNewScores = !isNewMatchPostponed && !fcfM.isRestDay &&
            (fcfM.homeScore !== undefined && fcfM.homeScore !== null && fcfM.homeScore !== '' && !isNaN(Number(fcfM.homeScore))) &&
            (fcfM.awayScore !== undefined && fcfM.awayScore !== null && fcfM.awayScore !== '' && !isNaN(Number(fcfM.awayScore)));
          const isNewMatchFinished = !isNewMatchPostponed && !fcfM.isRestDay && (hasNewScores || fcfM.status === 'FINISHED' || fcfM.isClosed);

          const newMatchIdBase = resolvedCodActa
            ? `match_${comp.id}_${resolvedCodActa}`
            : ('match_' + comp.id + '_' + Math.random().toString(36).substr(2, 9));
          const newMatch: Match = {
            id: newMatchIdBase,
            competitionId: comp.id,
            competitionCategory: comp.category,
            teamAId: teamAId!,
            teamBId: teamBId!,
            teamAName: fcfM.homeTeamName || '',
            teamBName: fcfM.awayTeamName || '',
            scoreA: isNewMatchPostponed ? undefined as any : (hasNewScores ? Number(fcfM.homeScore) : undefined),
            scoreB: isNewMatchPostponed ? undefined as any : (hasNewScores ? Number(fcfM.awayScore) : undefined),
            status: isNewMatchPostponed ? 'POSTPONED' : (isNewMatchFinished ? 'FINISHED' : (fcfM.status === 'REST' || fcfM.isRestDay ? 'REST' : 'SCHEDULED')),
            isPostponed: isNewMatchPostponed,
            postponedReason: isNewMatchPostponed ? (fcfM.postponedReason || 'Aplazado por la federación') : undefined,
            date: fcfM.date || new Date().toISOString().split('T')[0],
            time: fcfM.time || '12:00',
            location: fcfM.venue || '',
            referee: fcfM.referee || '',
            events,
            isRestDay: fcfM.isRestDay || fcfM.status === 'REST',
            userId: 'offline',
            duration: 0,
            globalDuration: 0,
            lineupA: fcfM.lineupA || [],
            lineupB: fcfM.lineupB || [],
            initialLineupA: fcfM.initialLineupA,
            initialLineupB: fcfM.initialLineupB,
            currentPeriod: 1,
            eventType: 'LIGA',
            eventTitle: fcfM.jornadaTitle || (fcfM.jornada ? `Jornada ${fcfM.jornada}` : 'Jornada'),
            jornada: extractSafeJornadaNum(fcfM.jornada, fcfM.jornadaTitle) ?? undefined,
            codActa: resolvedCodActa,
            fcfOfficialData: {
              officialScoreA: fcfM.homeScore,
              officialScoreB: fcfM.awayScore,
              officialGoals: (fcfM.goals && fcfM.goals.length > 0) ? fcfM.goals : undefined,
              officialCards: (fcfM.cards && fcfM.cards.length > 0) ? fcfM.cards : ((fcfM.referee || fcfM.lineupA?.length) ? [] : undefined),
              officialReferees: fcfM.referee,
              officialActaUrl: (fcfM as any).officialActaUrl || ((fcfM as any).matchUrl ? `https://www.fcf.cat/ca${String((fcfM as any).matchUrl).startsWith('/') ? '' : '/'}${(fcfM as any).matchUrl}` : (resolvedCodActa ? `https://www.fcf.cat/ca/competicio/acta/${resolvedCodActa}` : undefined)),
              jugadores_equipo_local: (fcfM as any).fcfOfficialData?.jugadores_equipo_local,
              jugadores_equipo_visitante: (fcfM as any).fcfOfficialData?.jugadores_equipo_visitante,
              tecnicos_equipo_local: (fcfM as any).fcfOfficialData?.tecnicos_equipo_local,
              tecnicos_equipo_visitante: (fcfM as any).fcfOfficialData?.tecnicos_equipo_visitante,
              fcfSyncedAt: Date.now()
            }
          };

          if (grupId) {
            (newMatch as any).grupId = grupId;
            (newMatch as any).fcfGrupId = grupId;
          }
          if ((fcfM as any).matchUrl) (newMatch as any).matchUrl = (fcfM as any).matchUrl;
          if ((fcfM as any).lineupDetailsA) (newMatch as any).lineupDetailsA = (fcfM as any).lineupDetailsA;
          if ((fcfM as any).lineupDetailsB) (newMatch as any).lineupDetailsB = (fcfM as any).lineupDetailsB;
          if ((fcfM as any).rivalLineupText) (newMatch as any).rivalLineupText = (fcfM as any).rivalLineupText;
          if (fcfM.homeTeamCode || (fcfM as any).CODEQUIPO_CASA) (newMatch as any).homeTeamCode = String(fcfM.homeTeamCode || (fcfM as any).CODEQUIPO_CASA).trim();
          if (fcfM.awayTeamCode || (fcfM as any).CODEQUIPO_FUERA) (newMatch as any).awayTeamCode = String(fcfM.awayTeamCode || (fcfM as any).CODEQUIPO_FUERA).trim();
          if (fcfM.homeClubCode || (fcfM as any).CODCLUB_CASA) (newMatch as any).homeClubCode = String(fcfM.homeClubCode || (fcfM as any).CODCLUB_CASA).trim();
          if (fcfM.awayClubCode || (fcfM as any).CODCLUB_FUERA) (newMatch as any).awayClubCode = String(fcfM.awayClubCode || (fcfM as any).CODCLUB_FUERA).trim();

          compMatches.push(newMatch);
          matchedExistingIds.add(newMatch.id);
          updatedMatchesMap.set(newMatch.id, newMatch);
          matchesToPersistMap.set(newMatch.id, newMatch);
          updatedMatchesCount++;
        }
      }
    }

    // Preserve/adopt any pre-existing stored or consolidated duplicate competition matches that weren't in FCF feed
    for (const existingOnlyM of compMatches) {
      if (!existingOnlyM || !existingOnlyM.id) continue;
      if (!updatedMatchesMap.has(existingOnlyM.id)) {
        const adopted = (existingOnlyM.competitionId !== comp.id || (grupId && (existingOnlyM as any).fcfGrupId !== grupId))
          ? { ...existingOnlyM, competitionId: comp.id, grupId: grupId || (existingOnlyM as any).grupId, fcfGrupId: grupId || (existingOnlyM as any).fcfGrupId }
          : existingOnlyM;
        updatedMatchesMap.set(adopted.id, adopted);
        if (adopted !== existingOnlyM) {
          matchesToPersistMap.set(adopted.id, adopted);
        }
      }
    }

    // Batch persist newly created/healed teams ONCE
    const allChangedTeams = Array.from(new Map([...healedTeams, ...newTeamsCreated].map(t => [t.id, t])).values());
    if (allChangedTeams.length > 0) {
      unrecordDeletedEntities('teams', allChangedTeams.map(t => t.id));
      await localDataService.saveAll('teams', allChangedTeams, { force: true }).catch(() => {});
      setTeams(prev => {
        const map = new Map(prev.map(t => [t.id, t]));
        allChangedTeams.forEach(t => map.set(t.id, t));
        return Array.from(map.values());
      });
    }

    // Consolidate duplicate competition entries sharing exact same (season, fcfGrupId) after all matches were safely adopted into comp.id
    if (duplicateCompIdsToConsolidate.size > 0) {
      setCompetitions(prev => prev.filter(c => !duplicateCompIdsToConsolidate.has(c.id)));
      await localDataService.removeMany('competitions', Array.from(duplicateCompIdsToConsolidate)).catch(() => {});
    }

    // Non-destructive match preservation: batch-unrecord all synced IDs from the deleted blacklist
    // and force-persist all competition matches into IndexedDB once so recovered jornadas survive reloads.
    const allSyncedCompMatches = Array.from(updatedMatchesMap.values());
    const matchesToForcePersist = Array.from(new Map([
      ...allSyncedCompMatches.map(m => [m.id, m] as const),
      ...Array.from(matchesToPersistMap.entries())
    ]).values());
    const totalSyncedCompCount = Math.max(allSyncedCompMatches.length, compMatches.length);
    const finishedSyncedCompCount = allSyncedCompMatches.filter(m => m.status === 'FINISHED').length;
    if (matchesToForcePersist.length > 0) {
      unrecordDeletedEntities('matches', matchesToForcePersist.map(m => m.id));
      await localDataService.saveAll('matches', matchesToForcePersist, { force: true }).catch(() => {});
    }

    // Non-destructive match preservation: never delete stored competition matches automatically
    // even if FCF returns fewer fixtures or partial data. Only exact duplicates may be removed
    // after explicit user confirmation via pendingCompDuplicatesConfirm.
    setHistory(prev => {
      const map = new Map(prev.map(m => [m.id, m]));
      updatedMatchesMap.forEach((m, id) => map.set(id, m));
      return Array.from(map.values());
    });

    if (exactDuplicateCandidates.length > 0) {
      setPendingCompDuplicatesConfirm({
        competitionId: comp.id,
        competitionName: comp.name || 'Competición',
        items: exactDuplicateCandidates
      });
    }

    // 2. Update competition with standings, scorers, fcfUrl and sync timestamp (non-destructive)
    const finalUpdatedComp: Competition = {
      ...updatedComp,
      fcfGrupId: grupId,
      fcfSeasonId: temporadaId,
      fcfUrl: comp.fcfUrl || savedUrl || (grupId ? `https://www.fcf.cat/resultados/${temporadaId}/futbol-sala/lliga/grup-${grupId}` : undefined),
      fcfStandings: (data.fcfStandings && data.fcfStandings.length > 0)
        ? data.fcfStandings
        : (data.standings && data.standings.length > 0 ? data.standings : (comp.fcfStandings || [])),
      fcfGoleadores: (data.fcfGoleadores && data.fcfGoleadores.length > 0)
        ? data.fcfGoleadores
        : (data.goleadores && data.goleadores.length > 0 ? data.goleadores : (comp.fcfGoleadores || [])),
      lastFcfSync: Date.now()
    };

    await saveData('competitions', comp.id, finalUpdatedComp);
    setCompetitions(prev => prev.map(c => c.id === comp.id ? finalUpdatedComp : c));
    if (selectedCompetitionForStats?.id === comp.id) {
      setSelectedCompetitionForStats(finalUpdatedComp);
    }

    // Automatically update match view tabs only for single interactive sync (preserve view during batch sync all)
    if (!syncOptions?.preserveActiveView) {
      setActiveCompetitionTab(comp.id);
      setActiveCompetitionsPageTab(comp.id);
      if (comp.category) {
        setEventsCategoryFilter(comp.category);
      }
    }

    // 3. Phase 3: Unified Complete Acta Hydration (ALL own-club played matches synchronously newest-first, rival matches orderly in background)
    const pendingActasRaw = Array.from(updatedMatchesMap.values()).filter((m) => matchNeedsActaHydration(m));
    const { priorityMatches: ownClubPendingActas, rivalMatches: rivalPendingActas } =
      partitionMatchesForActaHydration(pendingActasRaw, workingTeamsPool);
    const pendingActasToHydrate = [...ownClubPendingActas, ...rivalPendingActas];

    const isStaleResponse = Boolean(data.stale);

    const syncActaPlayersFromAllCompMatches = async () => {
      try {
        const [storedPl, dbMt, dbTm, dbCp] = await Promise.all([
          localDataService.getAll<Player>('players').catch(() => [] as Player[]),
          localDataService.getAll<Match>('matches').catch(() => [] as Match[]),
          localDataService.getAll<Team>('teams').catch(() => [] as Team[]),
          localDataService.getAll<Competition>('competitions').catch(() => [] as Competition[])
        ]);
        const mtMap = new Map<string, Match>();
        (Array.isArray(dbMt) ? dbMt : []).forEach(m => { if (m?.id && m.competitionId === comp.id) mtMap.set(m.id, m); });
        updatedMatchesMap.forEach(m => { if (m?.id) mtMap.set(m.id, m); });
        const allCompMatches = Array.from(mtMap.values());
        const affectedTeamIds = Array.from(new Set(allCompMatches.flatMap(hm => [hm.teamAId, hm.teamBId]).filter(Boolean)));
        if (allCompMatches.length === 0 || affectedTeamIds.length === 0) return;

        const plMap = new Map<string, Player>();
        if (Array.isArray(storedPl) && storedPl.length > 0) {
          storedPl.forEach(p => { if (p?.id) plMap.set(p.id, p); });
        } else {
          latestPlayers.forEach(p => { if (p?.id) plMap.set(p.id, p); });
        }
        const tmList = Array.isArray(dbTm) && dbTm.length > 0 ? dbTm : workingTeamsPool;
        const cpList = Array.isArray(dbCp) && dbCp.length > 0 ? dbCp : latestComps;

        const actaRosterSyncRes = syncMissingActaPlayersIntoRosters({
          teams: tmList,
          players: Array.from(plMap.values()),
          matches: allCompMatches,
          competitions: cpList,
          clubProfile,
          createAvatar: generatePlayerAvatarPng,
          targetTeamIds: affectedTeamIds
        });
        if (actaRosterSyncRes.changedPlayers.length > 0) {
          await saveAllData('players', actaRosterSyncRes.changedPlayers);
        }
      } catch {}
    };

    if (pendingActasToHydrate.length === 0) {
      // Still sync rosters from already-cached actas of this competition
      await syncActaPlayersFromAllCompMatches();
      setToast({
        message: isStaleResponse
          ? `FCF temporalmente ocupada: manteniendo últimos datos guardados (${totalSyncedCompCount} partidos, ${finishedSyncedCompCount} disputados).`
          : `¡Grupo FCF sincronizado! ${totalSyncedCompCount} partidos (${finishedSyncedCompCount} disputados) y clasificación oficial al día.`,
        type: isStaleResponse ? 'info' : 'success'
      });
    } else {
      // Hydrate ALL own-club played matches synchronously (no cap of 6); fall back to newest 6 only if competition has no own-club team
      const priorityActas = ownClubPendingActas.length > 0
        ? ownClubPendingActas
        : rivalPendingActas.slice(0, 6);
      const deferredActas = ownClubPendingActas.length > 0
        ? rivalPendingActas
        : rivalPendingActas.slice(6);

      setToast({
        message: isStaleResponse
          ? `FCF ocupada temporalmente: manteniendo datos guardados e intentando ${priorityActas.length} actas del club...`
          : `Clasificación y resultados al día. Descargando ${priorityActas.length} actas ${ownClubPendingActas.length > 0 ? 'de tu equipo' : 'prioritarias'}${deferredActas.length > 0 ? ` (+${deferredActas.length} de rivales en segundo plano)` : ''}...`,
        type: 'info'
      });

      let hydratedActasCount = 0;
      let failedActasCount = 0;
      let syncCircuitHits = 0;

      const hydrateActaWorker = async (targetM: Match, trackCounters: boolean, abortFn?: () => boolean) => {
        try {
          const hints = extractMatchActaHints(targetM, workingTeamsPool, comp, {
            grupId: grupId || undefined,
            temporadaId
          });
          const res = await fetchFcfActaRobust({
            codActa: hints.codActa,
            matchUrl: hints.matchUrl,
            grupId: hints.grupId,
            temporadaId: hints.temporadaId,
            clubId: hints.clubId,
            teamCode: hints.teamCode,
            force: false,
            timeoutMs: 28000,
            shouldAbort: abortFn
          });
          if (!res.ok || !res.data) {
            if (trackCounters) {
              failedActasCount++;
              if (res.circuitOpen) syncCircuitHits++;
              else syncCircuitHits = 0;
            }
            return { throttled: res.retryable, circuitOpen: res.circuitOpen, retryAfterMs: res.retryAfterMs };
          }
          if (trackCounters) syncCircuitHits = 0;

          const cloned = applyOfficialActaToMatch(targetM, res.data);
          const resolvedCod = hints.codActa || res.data?.acta?.CODACTA || res.data?.CODACTA;
          if (resolvedCod && !(cloned as any).codActa) {
            (cloned as any).codActa = String(resolvedCod);
          }

          if (didActaHydrationChangeMatch(targetM, cloned)) {
            await saveData('matches', cloned.id, cloned);
            updatedMatchesMap.set(cloned.id, cloned);
            setHistory(prev => prev.map(m => m.id === cloned.id ? cloned : m));
            setSelectedMatchForReport(prev => (prev && prev.id === cloned.id) ? cloned : prev);
            if (trackCounters) hydratedActasCount++;
          }
        } catch {}
      };

      await runBatchedActaDownloads(
        priorityActas,
        async (targetM) => hydrateActaWorker(targetM, true),
        3,
        140,
        () => syncCircuitHits >= 4
      );

      // Auto-sync missing players from all downloaded/cached official actas of this competition
      await syncActaPlayersFromAllCompMatches();

      setToast({
        message: failedActasCount > 0 && hydratedActasCount === 0
          ? `Partidos actualizados (${totalSyncedCompCount}, ${finishedSyncedCompCount} disputados), pero la FCF no devolvió las actas prioritarias. Reintenta en unos segundos.`
          : (deferredActas.length > 0
              ? `¡Grupo sincronizado! ${totalSyncedCompCount} partidos (${finishedSyncedCompCount} disputados), ${hydratedActasCount} actas listas; completando ${deferredActas.length} de rivales en segundo plano.`
              : (failedActasCount > 0
                  ? `¡Grupo FCF sincronizado! ${totalSyncedCompCount} partidos (${finishedSyncedCompCount} disputados), ${hydratedActasCount} actas guardadas (${failedActasCount} pendientes).`
                  : `¡Grupo FCF sincronizado! ${totalSyncedCompCount} partidos (${finishedSyncedCompCount} disputados) y ${hydratedActasCount} actas completas guardadas.`)),
        type: failedActasCount > 0 && hydratedActasCount === 0 ? 'info' : 'success'
      });

      // Incremental non-blocking background hydration for remaining rival-vs-rival actas
      if (deferredActas.length > 0) {
        const syncToken = Date.now() + Math.random();
        backgroundActaSyncTokenRef.current[comp.id] = syncToken;
        void (async () => {
          await new Promise(r => setTimeout(r, 350));
          let consecutiveCircuitHits = 0;
          const isCancelled = () => backgroundActaSyncTokenRef.current[comp.id] !== syncToken;
          await runBatchedActaDownloads(
            deferredActas,
            async (targetM) => {
              if (isCancelled()) return;
              const signal = await hydrateActaWorker(targetM, false, isCancelled);
              if (signal?.circuitOpen) {
                consecutiveCircuitHits++;
              } else {
                consecutiveCircuitHits = 0;
              }
              return signal;
            },
            2,
            280,
            () => isCancelled() || consecutiveCircuitHits >= 4
          );
          if (!isCancelled()) {
            await syncActaPlayersFromAllCompMatches();
          }
        })();
      }
    }
  } catch (err: any) {
    console.warn('Sync competition group issue:', err);
    const isNetworkErr = err?.name === 'AbortError' || (err?.message && /load failed|failed to fetch|network|conexión|contactar|abort/i.test(err.message));
    setToast({
      message: isNetworkErr 
        ? 'Servidor de la FCF no responde temporalmente. Inténtalo de nuevo más tarde.' 
        : `Error al sincronizar grupo: ${err.message || 'Fallo de conexión'}`,
      type: 'error'
    });
  } finally {
    setSyncingCompId(null);
  }
};

export interface AuditGroupSyncSummary {
  status: 'synced' | 'blocked' | 'error';
  teamName: string;
  grupId: string;
  compId?: string;
  matchesCount: number;
  hydratedActas: number;
  pendingPriorityActas: number;
  queuedRivalActas: number;
  reason?: string;
}

export interface AuditBatchSyncSummary {
  syncedTeams: string[];
  blockedTeams: Array<{ name: string; reason: string }>;
  failedTeams: Array<{ name: string; reason: string }>;
  totalMatches: number;
  totalHydratedActas: number;
  totalPendingPriorityActas: number;
  queuedRivalActas: number;
}

export const executeSyncAuditGroupToCompetition = async (
params: FcfCompetitionSyncParams,
  groupInfo: { competicioId: string; grupId: string; compName: string; groupName: string; seasonId?: string; seasonYear?: string },
  targetTeam?: { codequipo?: string; clubId?: string; name: string; category?: string; division?: string; letter?: string; isFemenino?: boolean; isRival?: boolean; players?: any[]; technicalStaff?: any[]; technicalTeam?: any[]; matches?: any[]; kits?: any[] },
  options?: {
    keepAuditModalOpen?: boolean;
    silentToast?: boolean;
    deferNonLeagueMatches?: boolean;
    deferBackgroundActas?: boolean;
    hydrateTargetTeamActasSync?: boolean;
    onActasHydrated?: (count: number) => void;
    onSyncSummary?: (summary: AuditGroupSyncSummary) => void;
    onEnqueueRivalActas?: (tasks: Array<{ targetM: Match; compId: string; grupId: string; seasonCode: string; clubId?: string; teamCode?: string; allKnownTeams: Team[]; syncToken: number }>) => void;
  }
): Promise<any[]> => {
const { teams: stateTeams, players: statePlayers, competitions: stateCompetitions, history: stateHistory, clubProfile, isEditingTeam, backgroundActaSyncTokenRef, saveData, saveAllData, setTechnicalTeam, setSelectedMatchForReport, setToast, handleImportFcfCompetitionSuccess } = params;

  // Refresh latest persisted collections so sequential batch syncs never read stale React snapshots
  const [dbTeams, dbPlayers, dbComps, dbMatches] = await Promise.all([
    localDataService.getAll<Team>('teams').catch(() => [] as Team[]),
    localDataService.getAll<Player>('players').catch(() => [] as Player[]),
    localDataService.getAll<Competition>('competitions').catch(() => [] as Competition[]),
    localDataService.getAll<Match>('matches').catch(() => [] as Match[])
  ]);
  const teams = Array.from(new Map([...stateTeams, ...(Array.isArray(dbTeams) ? dbTeams : [])].filter(t => t?.id).map(t => [t.id, t])).values());
  const players = Array.from(new Map([...statePlayers, ...(Array.isArray(dbPlayers) ? dbPlayers : [])].filter(p => p?.id).map(p => [p.id, p])).values());
  const competitions = Array.from(new Map([...stateCompetitions, ...(Array.isArray(dbComps) ? dbComps : [])].filter(c => c?.id).map(c => [c.id, c])).values());
  const history = Array.from(new Map([...stateHistory, ...(Array.isArray(dbMatches) ? dbMatches : [])].filter(m => m?.id).map(m => [m.id, m])).values());

  const seasonCode = groupInfo.seasonId || '22';
  const seasonYear = resolveSeasonYearFromId(groupInfo.seasonYear || seasonCode);
  const teamDisplayName = targetTeam ? getTeamDisplayName(targetTeam) : (targetTeam?.name || '');
  const compFullTitle = targetTeam 
    ? `${groupInfo.compName} - ${groupInfo.groupName} (${teamDisplayName})`.replace(/\s+/g, ' ').trim()
    : `${groupInfo.compName} - ${groupInfo.groupName}`.replace(/\s+/g, ' ').trim();

  let teamsToImport: any[] = [];
  let matchesToImport: any[] = [];
  let standingsToImport: any[] = [];
  let goleadoresToImport: any[] = [];
  let fetchedKits: any[] = [];

  let fetchedCompeticioId = groupInfo.competicioId || '';
  const hasAuditPlayers = Boolean(targetTeam?.players && targetTeam.players.length > 0);

  try {
    if (groupInfo.grupId && groupInfo.grupId !== '0') {
      const persistedM = await localDataService.getAll<Match>('matches').catch(() => [] as Match[]);
      const existingGroupMatchesCount = Array.from(
        new Map([...history, ...persistedM].map(m => [m.id, m])).values()
      ).filter(m => (m as any).grupId === groupInfo.grupId || (m as any).fcfGrupId === groupInfo.grupId).length;

      const { data } = await fetchCompleteFcfGroupFeed({
        grupId: groupInfo.grupId,
        competicioId: groupInfo.competicioId || '',
        temporadaId: seasonCode,
        compName: groupInfo.compName || '',
        groupName: groupInfo.groupName || '',
        teamId: targetTeam?.codequipo || '',
        teamName: targetTeam?.name || '',
        category: targetTeam?.category || '',
        fromAudit: true,
        includeRosters: !hasAuditPlayers,
        minExpectedMatches: existingGroupMatchesCount
      });
      if (data && !data.error) {
        teamsToImport = data.teams || data.newTeams || [];
        matchesToImport = data.matches || [];
        standingsToImport = data.fcfStandings || data.standings || [];
        goleadoresToImport = data.fcfGoleadores || data.goleadores || [];
        fetchedKits = data.kits || data.equipacions || [];
        if (data.competicioId || data.fcfCompId) {
          fetchedCompeticioId = data.competicioId || data.fcfCompId;
        }
      }
    }
  } catch (err: any) {
    console.warn('Error fetching group-full live data:', err);
  }

  // CRITICAL GUARANTEE: Ensure our audited team with its official roster is ALWAYS included in the imported competition!
  // Determine canonical competition category strictly from competition name, group name, or targetTeam
  const compNameCat = toCanonicalTeamCategory(groupInfo.compName || groupInfo.groupName || '');
  const isCompNameSpecific = compNameCat !== 'Senior';
  const targetTeamCat = targetTeam?.category ? toCanonicalTeamCategory(targetTeam.category) : '';
  const auditIsFem = Boolean(targetTeam?.isFemenino || /femeni|femení|femenin|\bdona\b|\bdones\b|femenina/i.test(`${groupInfo.compName || ''} ${groupInfo.groupName || ''} ${targetTeam?.category || ''}`));
  let resolvedCat = isCompNameSpecific 
    ? compNameCat 
    : (targetTeamCat || compNameCat || 'Senior');
  if (auditIsFem && !/femenin/i.test(resolvedCat)) {
    resolvedCat = resolvedCat === 'Senior' ? 'Senior Femenino' : `${resolvedCat} Femenino`;
  }
  
  const resolvedDiv = targetTeam?.division || 
    extractCompetitiveDivision(targetTeam?.category || targetTeam?.name || groupInfo.compName) || 
    '1a Divisió';

  // Map all teams from group-full to have the proper season, normalized category, division, and official kits
  teamsToImport = teamsToImport.map((t: any) => {
    const tCode = String(t.codequipo || t.fcfTeamId || t.id || '').trim();
    const tName = (t.name || t.nombre_equipo || '').trim();
    const matchedKitsFromComp = Array.isArray(fetchedKits)
      ? fetchedKits.filter((k: any) => {
          const kCode = String(k.CODEQUIPO || k.codequipo || k.teamId || '').trim();
          if (tCode && kCode && kCode !== '0') return kCode === tCode;
          return Boolean(k.NOMBRE_EQUIPO && tName && isSafeTeamMatch(k.NOMBRE_EQUIPO, tName, k.CODEQUIPO, tCode));
        })
      : [];
    const normalizedKits = normalizeAndSortFcfKits(
      (Array.isArray(t.kits) && t.kits.length > 0) ? t.kits : matchedKitsFromComp
    );
    return {
      ...t,
      category: resolvedCat,
      division: (t.division && !/girona\s*\(gir\.\)|barcelona\s*\(bcn\)|divisi[oó]\s+territorial/i.test(t.division))
        ? t.division
        : (t.division_nombre || resolvedDiv || extractCompetitiveDivision(t.category || t.categoria_nombre || groupInfo.compName) || '1a Divisió'),
      season: seasonYear,
      ...(normalizedKits.length > 0 ? {
        kits: normalizedKits,
        primaryColor: normalizedKits[0]?.COLOR_CAMISETA1 || t.primaryColor,
        secondaryColor: normalizedKits[0]?.COLOR_CAMISETA2 || normalizedKits[1]?.COLOR_CAMISETA1 || t.secondaryColor
      } : {})
    };
  });

  let nonLeagueMatches: any[] = [];

  if (targetTeam && targetTeam.name) {
    const cleanTeamName = targetTeam.name.trim();
    const targetCode = String(targetTeam.codequipo || '').trim();
    const targetClubCode = String((targetTeam as any).clubId || clubProfile?.fcfClubCode || clubProfile?.fcfRealCode || '15788').trim();
    const targetIsFem = Boolean((targetTeam as any).isFemenino || /femeni|femení|femenin|\bdona\b|\bdones\b|femenina/i.test(`${cleanTeamName} ${resolvedCat}`));
    const letterToUse = targetTeam.letter || (targetTeam as any).letra_equipo || extractTeamLetterSafe(cleanTeamName);

    const existingIdx = teamsToImport.findIndex(
      (t: any) => {
        const tCode = String(t.codequipo || t.id || '').trim();
        if (targetCode && tCode) {
          return targetCode === tCode;
        }
        if (targetCode && !tCode) {
          return false;
        }
        const tName = (t.name || t.nombre_equipo || '').trim();
        const tLetter = t.letter || t.letra_equipo || extractTeamLetterSafe(tName);
        if (letterToUse && tLetter && letterToUse !== tLetter) return false;
        const tIsFem = Boolean(t.isFemenino || /femeni|femení|femenin|\bdona\b|\bdones\b|femenina/i.test(tName));
        if (tIsFem !== targetIsFem) return false;
        return isSafeTeamMatch(tName, cleanTeamName);
      }
    );

    const staffToInclude = mergeTechnicalStaffPreservingPhotos(
      [],
      targetTeam.technicalTeam || (targetTeam as any).technicalStaff || [],
      { fallbackStaffPool: teams.flatMap(tm => tm.technicalTeam || []) }
    );

    const matchedTargetKitsFromComp = Array.isArray(fetchedKits)
      ? fetchedKits.filter((k: any) =>
          (targetCode && String(k.CODEQUIPO || k.codequipo || k.teamId || '') === targetCode) ||
          (k.NOMBRE_EQUIPO && cleanTeamName && isSafeTeamMatch(k.NOMBRE_EQUIPO, cleanTeamName, k.CODEQUIPO, targetCode))
        )
      : [];
    const existingGroupTeamKits = existingIdx !== -1 && Array.isArray(teamsToImport[existingIdx]?.kits)
      ? teamsToImport[existingIdx].kits
      : [];
    const auditTeamRawKits = Array.isArray((targetTeam as any).kits) ? (targetTeam as any).kits : [];
    const existingLocalTeamForTarget = teams.find(tm =>
      (targetCode && (String(tm.fcfTeamId || '') === targetCode || String(tm.codequipo || '') === targetCode)) ||
      (cleanTeamName && isSafeTeamMatch(tm.name, cleanTeamName, tm.codequipo, targetCode))
    );
    const primaryIncomingKits = auditTeamRawKits.length > 0 && !arePlaceholderKits(auditTeamRawKits)
      ? auditTeamRawKits
      : matchedTargetKitsFromComp;
    const incomingTargetKits = mergeIncomingAndExistingKits(
      primaryIncomingKits,
      existingGroupTeamKits.length > 0 ? existingGroupTeamKits : existingLocalTeamForTarget?.kits,
      !Boolean((targetTeam as any).isRival) ? clubProfile?.kits : undefined
    );
    const resolvedKitsForTarget = resolveTeamKitsForEdit({
      ...targetTeam,
      kits: incomingTargetKits
    } as any, Boolean((targetTeam as any).isRival), clubProfile);
    const targetPrimaryColor = resolvedKitsForTarget[0]?.COLOR_CAMISETA1 || clubProfile?.primaryColor || '#10b981';
    const targetSecondaryColor = resolvedKitsForTarget[0]?.COLOR_CAMISETA2 || resolvedKitsForTarget[1]?.COLOR_CAMISETA1 || clubProfile?.secondaryColor || '#064e3b';
    const formattedTargetTeam = {
      id: targetTeam.codequipo 
        ? `team_${targetTeam.codequipo}_${seasonYear.replace(/[^a-zA-Z0-9]/g, '_')}` 
        : ('team_' + Math.random().toString(36).substr(2, 9)),
      codequipo: targetTeam.codequipo,
      fcfClubId: targetClubCode,
      fcfClubCode: targetClubCode,
      isFemenino: targetIsFem,
      name: cleanTeamName,
      category: resolvedCat,
      division: resolvedDiv,
      letter: letterToUse,
      season: seasonYear,
      players: targetTeam.players || [],
      technicalTeam: staffToInclude.length > 0 ? staffToInclude : undefined,
      kits: resolvedKitsForTarget,
      primaryColor: targetPrimaryColor,
      secondaryColor: targetSecondaryColor,
      isRival: Boolean((targetTeam as any).isRival)
    };

    if (existingIdx !== -1) {
      teamsToImport[existingIdx] = {
        ...teamsToImport[existingIdx],
        fcfClubId: targetClubCode,
        fcfClubCode: targetClubCode,
        isFemenino: targetIsFem,
        category: resolvedCat,
        division: resolvedDiv,
        letter: letterToUse || teamsToImport[existingIdx].letter,
        season: seasonYear,
        players: (targetTeam.players && targetTeam.players.length > 0) 
          ? targetTeam.players 
          : (teamsToImport[existingIdx].players || []),
        technicalTeam: staffToInclude.length > 0
          ? mergeTechnicalStaffPreservingPhotos(teamsToImport[existingIdx].technicalTeam || [], staffToInclude, { fallbackStaffPool: teams.flatMap(tm => tm.technicalTeam || []) })
          : (teamsToImport[existingIdx].technicalTeam || undefined),
        kits: resolvedKitsForTarget.length > 0 ? resolvedKitsForTarget : (teamsToImport[existingIdx].kits || []),
        primaryColor: targetPrimaryColor,
        secondaryColor: targetSecondaryColor,
        isRival: Boolean((targetTeam as any).isRival)
      };
    } else {
      teamsToImport.push(formattedTargetTeam);
    }

    if (isEditingTeam && staffToInclude.length > 0) {
      setTechnicalTeam(staffToInclude);
    }

    if (targetTeam.matches && targetTeam.matches.length > 0) {
      const leagueMatchesFromAudit = targetTeam.matches.filter((m: any) => {
        const mComp = (m.competition || '').toLowerCase().trim();
        if (m.isFriendly || m.isCup || mComp.includes('amisto') || mComp.includes('amistós') || mComp.includes('torneig') || mComp.includes('copa') || String(m.codGrupo) === '0') {
          return false;
        }
        if (groupInfo.grupId && m.codGrupo && String(m.codGrupo) === String(groupInfo.grupId)) {
          return true;
        }
        return false;
      });

      nonLeagueMatches = targetTeam.matches.filter((m: any) => {
        const mComp = (m.competition || '').toLowerCase().trim();
        return Boolean(
          m.isFriendly ||
          m.isCup ||
          !m.codGrupo ||
          String(m.codGrupo) === '0' ||
          mComp.includes('amisto') ||
          mComp.includes('amistós') ||
          mComp.includes('torneig') ||
          mComp.includes('copa')
        );
      }).map((m: any) => ({
        ...m,
        season: seasonYear,
        seasonYear: seasonYear,
        teamCode: targetTeam.codequipo,
        teamName: targetTeam.name,
        teamCategory: resolvedCat,
        teamDivision: resolvedDiv,
        teamLetter: letterToUse
      }));

      if (matchesToImport.length === 0) {
        matchesToImport = leagueMatchesFromAudit.map((m: any) => {
          const normDate = normalizeMatchDate(m.date);
          const timeStr = m.time || (typeof m.date === 'string' && m.date.includes(':') ? m.date.match(/\b([01]?\d|2[0-3]):([0-5]\d)\b/)?.[0] : '');
          const hasScores = (m.homeScore !== undefined && m.homeScore !== null && m.homeScore !== '') &&
                            (m.awayScore !== undefined && m.awayScore !== null && m.awayScore !== '');
          const isRestAudit = Boolean(m.isRestDay || m.status === 'REST' || isRestTeamName(m.homeTeam || '') || isRestTeamName(m.awayTeam || ''));
          return {
            id: m.codActa ? `m_${m.codActa}` : ('m_' + Math.random().toString(36).substr(2, 9)),
            codActa: isRestAudit ? null : (m.codActa || null),
            homeTeamName: m.homeTeam || cleanTeamName,
            awayTeamName: isRestAudit ? '' : (m.awayTeam || 'Rival'),
            isRestDay: isRestAudit,
            homeScore: !isRestAudit && hasScores ? Number(m.homeScore) : undefined,
            awayScore: !isRestAudit && hasScores ? Number(m.awayScore) : undefined,
            status: isRestAudit ? 'REST' : (hasScores ? 'FINISHED' : 'SCHEDULED'),
            isClosed: !isRestAudit && hasScores,
            date: normDate,
            time: isRestAudit ? '' : (timeStr || ''),
            venue: isRestAudit ? '' : m.venue,
            jornada: m.jornada,
            jornadaTitle: m.jornada ? `Jornada ${m.jornada}` : undefined
          };
        });
      } else {
        // Merge leagueMatchesFromAudit with matchesToImport to ensure real results and scores are never lost
        leagueMatchesFromAudit.forEach((tm: any) => {
          const isRestAudit = Boolean(tm.isRestDay || tm.status === 'REST' || isRestTeamName(tm.homeTeam || '') || isRestTeamName(tm.awayTeam || ''));
          const normDate = normalizeMatchDate(tm.date);
          const timeStr = tm.time || (typeof tm.date === 'string' && tm.date.includes(':') ? tm.date.match(/\b([01]?\d|2[0-3]):([0-5]\d)\b/)?.[0] : '');
          const hasScores = !isRestAudit &&
                            (tm.homeScore !== undefined && tm.homeScore !== null && tm.homeScore !== '') &&
                            (tm.awayScore !== undefined && tm.awayScore !== null && tm.awayScore !== '');
          const hScore = hasScores ? Number(tm.homeScore) : undefined;
          const aScore = hasScores ? Number(tm.awayScore) : undefined;

          const existingIdx = matchesToImport.findIndex((gm: any) => {
            if (!isRestAudit && tm.codActa && (String(gm.codActa) === String(tm.codActa) || String(gm.id) === String(tm.codActa) || String(gm.id) === `match_${tm.codActa}`)) {
              return true;
            }
            const jMatch = (tm.jornada !== undefined && tm.jornada !== null) && 
                           (gm.jornada !== undefined && gm.jornada !== null) && 
                           Number(tm.jornada) === Number(gm.jornada);
            if (jMatch) {
              if (isRestAudit) {
                return Boolean(gm.isRestDay || gm.status === 'REST') && isSafeTeamMatch(gm.homeTeamName || '', tm.homeTeam || cleanTeamName);
              }
              const gmHStr = gm.homeTeamName || '';
              const gmAStr = gm.awayTeamName || '';
              const tmHStr = tm.homeTeam || cleanTeamName;
              const tmAStr = tm.awayTeam || '';
              if ((isSafeTeamMatch(gmHStr, tmHStr) && isSafeTeamMatch(gmAStr, tmAStr)) ||
                  (isSafeTeamMatch(gmHStr, tmAStr) && isSafeTeamMatch(gmAStr, tmHStr))) {
                return true;
              }
            }
            return false;
          });

          if (existingIdx !== -1) {
            const gm = matchesToImport[existingIdx];
            const isSwappedOrientation = Boolean(
              gm.homeTeamName && gm.awayTeamName && tm.homeTeam && tm.awayTeam &&
              !isSafeTeamMatch(gm.homeTeamName, tm.homeTeam) &&
              isSafeTeamMatch(gm.homeTeamName, tm.awayTeam) &&
              isSafeTeamMatch(gm.awayTeamName, tm.homeTeam)
            );
            const alignedTmHome = isSwappedOrientation ? tm.awayTeam : tm.homeTeam;
            const alignedTmAway = isSwappedOrientation ? tm.homeTeam : tm.awayTeam;
            const alignedTmHomeCode = isSwappedOrientation ? tm.awayTeamCode : tm.homeTeamCode;
            const alignedTmAwayCode = isSwappedOrientation ? tm.homeTeamCode : tm.awayTeamCode;
            const alignedTmHomeClub = isSwappedOrientation ? tm.awayClubCode : tm.homeClubCode;
            const alignedTmAwayClub = isSwappedOrientation ? tm.homeClubCode : tm.awayClubCode;
            const alignedHScore = isSwappedOrientation ? aScore : hScore;
            const alignedAScore = isSwappedOrientation ? hScore : aScore;

            const pickNamePreservingLetter = (preferred?: string, fallback?: string): string => {
              const p = String(preferred || '').trim();
              const f = String(fallback || '').trim();
              if (!p) return f;
              if (!f) return p;
              const pHasLetter = Boolean(extractTeamLetterSafe(p));
              const fHasLetter = Boolean(extractTeamLetterSafe(f));
              if (fHasLetter && !pHasLetter) return f;
              return p;
            };
            matchesToImport[existingIdx] = {
              ...gm,
              homeTeamName: pickNamePreservingLetter(alignedTmHome, gm.homeTeamName),
              awayTeamName: isRestAudit ? '' : pickNamePreservingLetter(alignedTmAway, gm.awayTeamName),
              homeTeamCode: gm.homeTeamCode || alignedTmHomeCode,
              awayTeamCode: gm.awayTeamCode || alignedTmAwayCode,
              homeClubCode: gm.homeClubCode || alignedTmHomeClub,
              awayClubCode: gm.awayClubCode || alignedTmAwayClub,
              homeScore: hasScores ? alignedHScore : gm.homeScore,
              awayScore: hasScores ? alignedAScore : gm.awayScore,
              status: isRestAudit ? 'REST' : (hasScores ? 'FINISHED' : (gm.status || 'SCHEDULED')),
              isClosed: hasScores ? true : Boolean(gm.isClosed),
              jornada: gm.jornada || tm.jornada,
              jornadaTitle: gm.jornadaTitle || (tm.jornada ? `Jornada ${tm.jornada}` : undefined),
              codActa: isRestAudit ? null : (tm.codActa || gm.codActa),
              date: (hasScores && normDate) ? normDate : (normDate || gm.date),
              time: timeStr || gm.time || '',
              venue: tm.venue || gm.venue
            };
          } else {
            matchesToImport.push({
              id: tm.codActa ? `m_${tm.codActa}` : ('m_' + Math.random().toString(36).substr(2, 9)),
              codActa: isRestAudit ? null : (tm.codActa || null),
              homeTeamName: tm.homeTeam || cleanTeamName,
              awayTeamName: isRestAudit ? '' : (tm.awayTeam || 'Rival'),
              isRestDay: isRestAudit,
              homeScore: hScore,
              awayScore: aScore,
              status: isRestAudit ? 'REST' : (hasScores ? 'FINISHED' : 'SCHEDULED'),
              isClosed: hasScores,
              date: normDate,
              time: isRestAudit ? '' : (timeStr || ''),
              venue: isRestAudit ? '' : tm.venue,
              jornada: tm.jornada,
              jornadaTitle: tm.jornada ? `Jornada ${tm.jornada}` : undefined
            });
          }
        });
      }
    }
  }

  try {
    const targetDiv = resolvedDiv;
    const targetCat = resolvedCat;
    const importResult = await handleImportFcfCompetitionSuccess({
      competitionName: compFullTitle,
      division: targetDiv,
      category: targetCat,
      temporadaId: seasonCode,
      seasonYear: seasonYear,
      newTeams: teamsToImport,
      existingTeamsUpdated: [],
      allParticipatingTeamIds: teamsToImport.map((t: any) => t.id || t.codequipo).filter(Boolean),
      matches: matchesToImport,
      fcfGrupId: groupInfo.grupId,
      fcfCompId: fetchedCompeticioId || groupInfo.competicioId,
      fcfSeasonId: seasonCode,
      fcfUrl: `https://www.fcf.cat/resultados/${seasonCode}/futbol-sala/lliga/grup-${groupInfo.grupId}`,
      fcfStandings: standingsToImport,
      fcfGoleadores: goleadoresToImport,
      kits: fetchedKits,
      targetTeamCode: targetTeam?.codequipo ? String(targetTeam.codequipo).trim() : undefined,
      targetTeamLetter: targetTeam ? String(targetTeam.letter || (targetTeam as any).letra_equipo || extractTeamLetterSafe(targetTeam.name || '') || '').toUpperCase().trim() || undefined : undefined
    }, { ...options, skipBackgroundActaHydration: true });

    let hydratedPriorityCount = 0;
    let pendingPriorityCount = 0;
    let queuedRivalCount = 0;

    if (!importResult) {
      options?.onSyncSummary?.({
        status: 'blocked',
        teamName: teamDisplayName || compFullTitle,
        grupId: groupInfo.grupId,
        matchesCount: matchesToImport.length,
        hydratedActas: 0,
        pendingPriorityActas: 0,
        queuedRivalActas: 0,
        reason: matchesToImport.length === 0
          ? 'La descarga del grupo llegó con 0 partidos'
          : 'Bloqueado por la validación de integridad antes de guardar'
      });
      return nonLeagueMatches;
    }

    if (Array.isArray(importResult.matches) && importResult.matches.length > 0) {
      const importGrupId = String(groupInfo.grupId || '').trim();
      const importTempId = String(seasonCode || '22').trim();
      const allKnownTeams = Array.from(new Map([...teams, ...(importResult.teams || [])].map(t => [t.id, t])).values());

      const targetCodeStr = String(targetTeam?.codequipo || '').trim();
      const targetLocalTeamIds = new Set<string>();
      allKnownTeams.forEach(t => {
        if (targetCodeStr) {
          const tCode = String(t.codequipo || t.fcfTeamId || '').trim();
          if (tCode === targetCodeStr) {
            targetLocalTeamIds.add(t.id);
            return;
          }
        }
        if (targetTeam?.name && !t.isRival && isSafeTeamMatch(t.name, targetTeam.name)) {
          if (!targetCat || doesTeamMatchCategory(t, targetCat)) {
            targetLocalTeamIds.add(t.id);
          }
        }
        if (!targetTeam && !t.isRival) {
          targetLocalTeamIds.add(t.id);
        }
      });

      const missingActas = importResult.matches.filter(m => matchNeedsActaHydration(m));
      const { priorityMatches: priorityTargetMatches, rivalMatches: rivalGroupMatches } =
        partitionMatchesForActaHydration(missingActas, allKnownTeams, targetLocalTeamIds);

      const hydrateSingleMatchActa = async (targetM: Match, abortFn?: () => boolean): Promise<{ hydrated: Match | null; throttled?: boolean; circuitOpen?: boolean; retryAfterMs?: number }> => {
        const hints = extractMatchActaHints(targetM, allKnownTeams, undefined, {
          grupId: importGrupId || undefined,
          temporadaId: importTempId,
          clubId: (targetTeam as any)?.clubId || undefined,
          teamCode: targetCodeStr || undefined
        });
        const res = await fetchFcfActaRobust({
          codActa: hints.codActa,
          matchUrl: hints.matchUrl,
          officialActaUrl: targetM.fcfOfficialData?.officialActaUrl || undefined,
          grupId: hints.grupId,
          temporadaId: hints.temporadaId,
          clubId: hints.clubId,
          teamCode: hints.teamCode,
          force: false,
          timeoutMs: 28000,
          shouldAbort: abortFn
        });
        if (!res.ok || !res.data) {
          return { hydrated: null, throttled: res.retryable, circuitOpen: res.circuitOpen, retryAfterMs: res.retryAfterMs };
        }
        const updatedMatch = applyOfficialActaToMatch(targetM, res.data);
        const resolvedCod = hints.codActa || (targetM as any).codActa || res.data?.acta?.CODACTA || res.data?.CODACTA;
        if (resolvedCod && !(updatedMatch as any).codActa) {
          (updatedMatch as any).codActa = String(resolvedCod);
        }
        return { hydrated: updatedMatch };
      };

      // 1. Synchronous priority hydration for ALL target club team played matches so actas & player stats appear immediately
      if (options?.hydrateTargetTeamActasSync !== false && priorityTargetMatches.length > 0) {
        const hydratedPriorityMap = new Map<string, Match>();
        let priorityCircuitHits = 0;
        await runBatchedActaDownloads(
          priorityTargetMatches,
          async (targetM) => {
            try {
              const outcome = await hydrateSingleMatchActa(targetM);
              if (outcome.hydrated) {
                priorityCircuitHits = 0;
                if (didActaHydrationChangeMatch(targetM, outcome.hydrated)) {
                  hydratedPriorityMap.set(outcome.hydrated.id, outcome.hydrated);
                }
              } else {
                if (outcome.circuitOpen) priorityCircuitHits++;
                else priorityCircuitHits = 0;
                return { throttled: outcome.throttled, circuitOpen: outcome.circuitOpen, retryAfterMs: outcome.retryAfterMs };
              }
            } catch {}
          },
          2,
          180,
          () => priorityCircuitHits >= 4
        );

        const hydratedPriorityList = Array.from(hydratedPriorityMap.values());
        hydratedPriorityCount = hydratedPriorityList.length;
        pendingPriorityCount = Math.max(0, priorityTargetMatches.length - hydratedPriorityCount);
        if (hydratedPriorityList.length > 0) {
          await saveAllData('matches', hydratedPriorityList);
          setSelectedMatchForReport(prev => (prev ? (hydratedPriorityMap.get(prev.id) || prev) : prev));
          options?.onActasHydrated?.(hydratedPriorityCount);

          try {
            const [storedPl, storedCp] = await Promise.all([
              localDataService.getAll<Player>('players').catch(() => [] as Player[]),
              localDataService.getAll<Competition>('competitions').catch(() => [] as Competition[])
            ]);
            const plMap = new Map<string, Player>();
            if (Array.isArray(storedPl) && storedPl.length > 0) {
              storedPl.forEach(p => { if (p?.id) plMap.set(p.id, p); });
            } else {
              players.forEach(p => { if (p?.id) plMap.set(p.id, p); });
            }
            const cpMap = new Map<string, Competition>();
            (Array.isArray(storedCp) ? storedCp : []).forEach(c => { if (c?.id) cpMap.set(c.id, c); });
            competitions.forEach(c => { if (c?.id) cpMap.set(c.id, c); });

            const affectedIds = Array.from(new Set(hydratedPriorityList.flatMap(hm => [hm.teamAId, hm.teamBId]).filter(Boolean)));
            const rosterSync = syncMissingActaPlayersIntoRosters({
              teams: allKnownTeams,
              players: Array.from(plMap.values()),
              matches: hydratedPriorityList,
              competitions: Array.from(cpMap.values()),
              clubProfile,
              createAvatar: generatePlayerAvatarPng,
              targetTeamIds: affectedIds
            });
            if (rosterSync.changedPlayers.length > 0) {
              await saveAllData('players', rosterSync.changedPlayers);
            }
          } catch {}
        }
      } else {
        pendingPriorityCount = priorityTargetMatches.length;
      }

      // 2. Route remaining rival-vs-rival actas through the single global coordinated queue (or defer to batch end)
      if (rivalGroupMatches.length > 0) {
        const importSyncToken = Date.now() + Math.random();
        backgroundActaSyncTokenRef.current[importResult.compId] = importSyncToken;
        queuedRivalCount = rivalGroupMatches.length;

        if (options?.deferBackgroundActas && options?.onEnqueueRivalActas) {
          options.onEnqueueRivalActas(
            rivalGroupMatches.map(targetM => ({
              targetM,
              compId: importResult.compId,
              grupId: importGrupId,
              seasonCode: importTempId,
              clubId: (targetTeam as any)?.clubId || undefined,
              teamCode: targetCodeStr || undefined,
              allKnownTeams,
              syncToken: importSyncToken,
            }))
          );
        } else {
          enqueueGlobalActaTasks(
            rivalGroupMatches.map(targetM => ({
              dedupKey: `acta_${(targetM as any).codActa || targetM.id}`,
              priority: 'background' as const,
              shouldAbort: () => backgroundActaSyncTokenRef.current[importResult.compId] !== importSyncToken,
              run: async (shouldAbort) => {
                if (shouldAbort()) return;
                try {
                  const outcome = await hydrateSingleMatchActa(targetM, shouldAbort);
                  if (outcome.hydrated) {
                    if (didActaHydrationChangeMatch(targetM, outcome.hydrated)) {
                      await saveData('matches', outcome.hydrated.id, outcome.hydrated);
                      setSelectedMatchForReport(prev => (prev && prev.id === outcome.hydrated!.id) ? outcome.hydrated! : prev);
                      try {
                        const [storedPl, storedCp] = await Promise.all([
                          localDataService.getAll<Player>('players').catch(() => [] as Player[]),
                          localDataService.getAll<Competition>('competitions').catch(() => [] as Competition[])
                        ]);
                        const affectedIds = [outcome.hydrated.teamAId, outcome.hydrated.teamBId].filter(Boolean);
                        const rosterSync = syncMissingActaPlayersIntoRosters({
                          teams: allKnownTeams,
                          players: storedPl.length > 0 ? storedPl : players,
                          matches: [outcome.hydrated],
                          competitions: storedCp.length > 0 ? storedCp : competitions,
                          clubProfile,
                          createAvatar: generatePlayerAvatarPng,
                          targetTeamIds: affectedIds
                        });
                        if (rosterSync.changedPlayers.length > 0) {
                          await saveAllData('players', rosterSync.changedPlayers);
                        }
                      } catch {}
                    }
                  } else {
                    return { throttled: outcome.throttled, circuitOpen: outcome.circuitOpen, retryAfterMs: outcome.retryAfterMs };
                  }
                } catch {}
              },
            }))
          );
        }
      }
    }

    if (nonLeagueMatches.length > 0 && !options?.deferNonLeagueMatches) {
      await executeImportOfficialMatches(params, nonLeagueMatches, { silentToast: true });
    }

    options?.onSyncSummary?.({
      status: 'synced',
      teamName: teamDisplayName || compFullTitle,
      grupId: groupInfo.grupId,
      compId: importResult?.compId,
      matchesCount: matchesToImport.length,
      hydratedActas: hydratedPriorityCount,
      pendingPriorityActas: pendingPriorityCount,
      queuedRivalActas: queuedRivalCount,
    });

    if (!options?.silentToast) {
      const actasSuffix = hydratedPriorityCount > 0 ? ` y ${hydratedPriorityCount} actas hidratadas` : '';
      const pendingSuffix = pendingPriorityCount > 0 ? ` (${pendingPriorityCount} actas pendientes)` : '';
      setToast({
        message: `¡Liga "${compFullTitle}" (${matchesToImport.length} partidos de grupo${actasSuffix}${pendingSuffix} y ${nonLeagueMatches.length} amistosos/copa) sincronizada con éxito!`,
        type: 'success'
      });
    }
    return nonLeagueMatches;
  } catch (err: any) {
    console.error('Error in handleImportFcfCompetitionSuccess during audit sync:', err);
    options?.onSyncSummary?.({
      status: 'error',
      teamName: teamDisplayName || compFullTitle,
      grupId: groupInfo.grupId,
      matchesCount: matchesToImport.length,
      hydratedActas: 0,
      pendingPriorityActas: 0,
      queuedRivalActas: 0,
      reason: err?.message || 'Error en la importación'
    });
    if (!options?.silentToast) {
      setToast({
        message: `Error al sincronizar liga: ${err.message || 'Error en la importación'}`,
        type: 'error'
      });
    }
    return [];
  }
};

export const executeSyncAllClubAuditGroups = async (
params: FcfCompetitionSyncParams,
  teamsWithGroups: Array<{ team: any; chosenGroup: any }>
): Promise<AuditBatchSyncSummary> => {
  const { backgroundActaSyncTokenRef, clubProfile, saveData, saveAllData, setSelectedMatchForReport, setToast } = params;
  const summary: AuditBatchSyncSummary = {
    syncedTeams: [],
    blockedTeams: [],
    failedTeams: [],
    totalMatches: 0,
    totalHydratedActas: 0,
    totalPendingPriorityActas: 0,
    queuedRivalActas: 0,
  };
  const allDeferredNonLeague: any[] = [];
  const allDeferredRivalActas: Array<{
    targetM: Match;
    compId: string;
    grupId: string;
    seasonCode: string;
    clubId?: string;
    teamCode?: string;
    allKnownTeams: Team[];
    syncToken: number;
  }> = [];

  // Execute sequentially to guarantee race-free localDataService persistence and prevent FCF burst saturation
  for (const item of teamsWithGroups) {
    const teamLabel = item.team?.nombre_equipo || item.chosenGroup?.compName || item.chosenGroup?.grupId || 'Equipo';
    let itemSummary: AuditGroupSyncSummary | null = null;
    try {
      const nonLeague = await executeSyncAuditGroupToCompetition(params, 
        {
          competicioId: item.chosenGroup.competicioId,
          grupId: item.chosenGroup.grupId,
          compName: item.chosenGroup.compName,
          groupName: item.chosenGroup.groupName,
          seasonId: item.chosenGroup.seasonCode,
          seasonYear: item.chosenGroup.seasonYear
        },
        {
          codequipo: item.team.codequipo,
          clubId: item.team.clubId,
          name: item.team.nombre_equipo,
          category: toCanonicalTeamCategory(item.team.category || item.team.categoryShort || item.team.categoria_nombre || item.chosenGroup.compName || item.team.nombre_equipo),
          division: item.team.division || item.team.division_nombre || extractCompetitiveDivision(item.team.categoria_nombre || item.chosenGroup.compName),
          letter: item.team.letra_equipo || item.team.letter || extractTeamLetterSafe(item.team.nombre_equipo),
          isFemenino: item.team.isFemenino,
          players: item.team.players,
          technicalStaff: item.team.technicalStaff,
          matches: item.team.matches,
          kits: item.team.kits
        },
        {
          keepAuditModalOpen: true,
          silentToast: true,
          deferNonLeagueMatches: true,
          deferBackgroundActas: true,
          onSyncSummary: (s) => { itemSummary = s; },
          onEnqueueRivalActas: (tasks) => { allDeferredRivalActas.push(...tasks); }
        }
      );
      if (Array.isArray(nonLeague) && nonLeague.length > 0) {
        allDeferredNonLeague.push(...nonLeague);
      }

      const resolvedSummary = itemSummary as AuditGroupSyncSummary | null;
      if (resolvedSummary?.status === 'synced') {
        summary.syncedTeams.push(resolvedSummary.teamName || teamLabel);
        summary.totalMatches += resolvedSummary.matchesCount;
        summary.totalHydratedActas += resolvedSummary.hydratedActas;
        summary.totalPendingPriorityActas += resolvedSummary.pendingPriorityActas;
      } else if (resolvedSummary?.status === 'blocked') {
        summary.blockedTeams.push({ name: resolvedSummary.teamName || teamLabel, reason: resolvedSummary.reason || 'Bloqueado por validación' });
      } else if (resolvedSummary?.status === 'error') {
        summary.failedTeams.push({ name: resolvedSummary.teamName || teamLabel, reason: resolvedSummary.reason || 'Error desconocido' });
      } else {
        summary.failedTeams.push({ name: teamLabel, reason: 'Sin confirmación de guardado' });
      }
    } catch (e: any) {
      console.error('Error syncing team group in batch:', e);
      summary.failedTeams.push({ name: teamLabel, reason: e?.message || 'Error inesperado' });
    }
  }

  if (allDeferredNonLeague.length > 0) {
    try {
      await executeImportOfficialMatches(params, allDeferredNonLeague, { silentToast: true });
    } catch (e) {
      console.error('Error importing deferred non-league matches:', e);
    }
  }

  // Enqueue ALL remaining rival-vs-rival actas into the single global coordinated queue AFTER all teams are saved
  if (allDeferredRivalActas.length > 0) {
    summary.queuedRivalActas = enqueueGlobalActaTasks(
      allDeferredRivalActas.map(entry => ({
        dedupKey: `acta_${(entry.targetM as any).codActa || entry.targetM.id}`,
        priority: 'background' as const,
        shouldAbort: () => backgroundActaSyncTokenRef.current[entry.compId] !== entry.syncToken,
        run: async (shouldAbort) => {
          if (shouldAbort()) return;
          try {
            const hints = extractMatchActaHints(entry.targetM, entry.allKnownTeams, undefined, {
              grupId: entry.grupId || undefined,
              temporadaId: entry.seasonCode,
              clubId: entry.clubId,
              teamCode: entry.teamCode,
            });
            const res = await fetchFcfActaRobust({
              codActa: hints.codActa,
              matchUrl: hints.matchUrl,
              officialActaUrl: entry.targetM.fcfOfficialData?.officialActaUrl || undefined,
              grupId: hints.grupId,
              temporadaId: hints.temporadaId,
              clubId: hints.clubId,
              teamCode: hints.teamCode,
              force: false,
              timeoutMs: 28000,
              shouldAbort,
            });
            if (!res.ok || !res.data) {
              return { throttled: res.retryable, circuitOpen: res.circuitOpen, retryAfterMs: res.retryAfterMs };
            }
            const updatedMatch = applyOfficialActaToMatch(entry.targetM, res.data);
            const resolvedCod = hints.codActa || (entry.targetM as any).codActa || res.data?.acta?.CODACTA || res.data?.CODACTA;
            if (resolvedCod && !(updatedMatch as any).codActa) {
              (updatedMatch as any).codActa = String(resolvedCod);
            }
            if (didActaHydrationChangeMatch(entry.targetM, updatedMatch)) {
              await saveData('matches', updatedMatch.id, updatedMatch);
              setSelectedMatchForReport(prev => (prev && prev.id === updatedMatch.id) ? updatedMatch : prev);
              const [storedPl, storedCp] = await Promise.all([
                localDataService.getAll<Player>('players').catch(() => [] as Player[]),
                localDataService.getAll<Competition>('competitions').catch(() => [] as Competition[]),
              ]);
              const affectedIds = [updatedMatch.teamAId, updatedMatch.teamBId].filter(Boolean);
              const rosterSync = syncMissingActaPlayersIntoRosters({
                teams: entry.allKnownTeams,
                players: storedPl,
                matches: [updatedMatch],
                competitions: storedCp,
                clubProfile,
                createAvatar: generatePlayerAvatarPng,
                targetTeamIds: affectedIds,
              });
              if (rosterSync.changedPlayers.length > 0) {
                await saveAllData('players', rosterSync.changedPlayers);
              }
            }
          } catch {}
        },
      }))
    );
  }

  const issueCount = summary.blockedTeams.length + summary.failedTeams.length;
  const actasInfo = summary.totalHydratedActas > 0 || summary.totalPendingPriorityActas > 0
    ? ` · ${summary.totalHydratedActas} actas del club descargadas${summary.totalPendingPriorityActas > 0 ? ` (${summary.totalPendingPriorityActas} pendientes)` : ''}`
    : '';
  const rivalQueueInfo = summary.queuedRivalActas > 0
    ? ` · ${summary.queuedRivalActas} actas de rivales en cola`
    : '';

  if (issueCount === 0 && summary.syncedTeams.length > 0) {
    setToast({
      message: `${summary.syncedTeams.length} ligas oficiales sincronizadas (${summary.totalMatches} partidos)${actasInfo}${rivalQueueInfo}.`,
      type: 'success'
    });
  } else {
    const issueDetails = [
      ...summary.blockedTeams.map(b => `${b.name}: ${b.reason}`),
      ...summary.failedTeams.map(f => `${f.name}: ${f.reason}`),
    ].slice(0, 3).join(' | ');
    setToast({
      message: `${summary.syncedTeams.length} sincronizadas, ${issueCount} con incidencias (${issueDetails})${actasInfo}.`,
      type: summary.syncedTeams.length > 0 ? 'info' : 'error'
    });
  }

  return summary;
};

export const executeFetchTeamAuditBundleFromFcf = async (params: FcfCompetitionSyncParams, team: Team, season: string) => {
const { clubProfile, competitions, matchesForLists } = params;
  const seasonTid = seasonYearToFcfTemporadaId(season);
  const isMyClubTeam = !team.isRival;
  const fallbackMyClubId = clubProfile?.fcfClubCode || clubProfile?.fcfRealCode || (/ripoll/i.test(clubProfile?.name || '') || !clubProfile?.name ? '15788' : '');
  const clubIdHint = String(
    team.fcfClubId ||
    team.fcfClubCode ||
    (team as any).clubId ||
    (isMyClubTeam ? fallbackMyClubId : '')
  ).trim();
  const localTeamCode = String(team.fcfTeamId || team.codequipo || '').trim();
  const localIsFem = Boolean((team as any).isFemenino || /femeni|femení|femenin|\bdona\b|\bdones\b|femenina/i.test(`${team.name || ''} ${team.category || ''}`));
  const localCatKey = getNormalizedCategoryKey(team.category || team.name || '');
  const localLetter = String(team.letter || extractTeamLetterSafe(team.name || '') || '').toUpperCase().trim();

  let auditTeam: any = null;
  let clubInfo: any = {};
  let campDetails: any = null;
  let clubKits: any[] = [];

  const pickAuditTeamFromClubTeams = (fcfTeams: any[]): any => {
    if (!Array.isArray(fcfTeams) || fcfTeams.length === 0) return null;
    // 1. Exact codequipo match when local code exists
    if (localTeamCode) {
      const byCode = fcfTeams.find((ct: any) => {
        const ctCode = String(ct.codequipo || ct.id_equipo || ct.id || ct.idEquipo || '').trim();
        return ctCode === localTeamCode;
      });
      if (byCode) return byCode;
    }

    // 2. Strict match inside Auditoría by (gender + canonical category + letter + safeName)
    const candidates = fcfTeams.filter((ct: any) => {
      const ctName = String(ct.nombre_equipo || ct.nombre || '').trim();
      const ctCatRaw = String(ct.category || ct.categoryShort || ct.categoria_nombre || '').trim();
      const ctIsFem = Boolean(ct.isFemenino || /femeni|femení|femenin|\bdona\b|\bdones\b|femenina/i.test(`${ctCatRaw} ${ctName}`));
      if (ctIsFem !== localIsFem) return false;
      const ctCatKey = getNormalizedCategoryKey(ctCatRaw || ctName);
      if (localCatKey && ctCatKey && ctCatKey !== localCatKey) return false;
      const ctLetter = String(ct.letra_equipo || ct.letra || ct.letter || extractTeamLetterSafe(ctName) || '').toUpperCase().trim();
      if (localLetter && ctLetter && ctLetter !== localLetter) return false;
      return true;
    });

    if (candidates.length === 1) {
      const only = candidates[0];
      const onlyName = String(only.nombre_equipo || only.nombre || '').trim();
      const onlyLetter = String(only.letra_equipo || only.letra || only.letter || extractTeamLetterSafe(onlyName) || '').toUpperCase().trim();
      // Ensure a single candidate doesn't silently conflict with local letter when both exist
      if (localLetter && onlyLetter && onlyLetter !== localLetter) return null;
      return only;
    }

    if (candidates.length === 0) return null;

    // Disambiguate multiple candidates strictly without guessing candidates[0]
    const byExactLetterAndName = candidates.find((ct: any) => {
      const ctName = String(ct.nombre_equipo || ct.nombre || '').trim();
      const ctLetter = String(ct.letra_equipo || ct.letra || ct.letter || extractTeamLetterSafe(ctName) || '').toUpperCase().trim();
      const matchesName = isSafeTeamMatch(ctName, team.name || '') || Boolean(team.alias && isSafeTeamMatch(ctName, team.alias));
      return Boolean(localLetter && ctLetter === localLetter && matchesName);
    });
    if (byExactLetterAndName) return byExactLetterAndName;

    const bySafeName = candidates.filter((ct: any) => {
      const ctName = String(ct.nombre_equipo || ct.nombre || '').trim();
      return isSafeTeamMatch(ctName, team.name || '') || Boolean(team.alias && isSafeTeamMatch(ctName, team.alias));
    });
    if (bySafeName.length === 1) return bySafeName[0];

    if (localLetter) {
      const byExactLetter = candidates.filter((ct: any) => {
        const ctLetter = String(ct.letra_equipo || ct.letra || ct.letter || extractTeamLetterSafe(ct.nombre_equipo || '') || '').toUpperCase().trim();
        return ctLetter === localLetter;
      });
      if (byExactLetter.length === 1) return byExactLetter[0];
    }

    // Refuse ambiguous match rather than mixing sibling teams (e.g. Cadete A vs Cadete B)
    return null;
  };

  const scoreAuditTeamCompleteness = (t: any): number => {
    if (!t) return -1;
    const pCount = Array.isArray(t.players) ? t.players.length : 0;
    const gCount = Array.isArray(t.realGroups) ? t.realGroups.length : 0;
    const mCount = Array.isArray(t.matches) ? t.matches.length : 0;
    return (gCount > 0 ? 1000 : 0) + (pCount > 0 ? 500 : 0) + pCount * 5 + gCount * 50 + mCount;
  };

  // Primary Source of Truth: Auditoría del Club (/api/fcf/club/:clubId)
  if (clubIdHint) {
    const fetchClubAuditJson = async (useRefresh: boolean) => {
      const url = `/api/fcf/club/${encodeURIComponent(clubIdHint)}?season=${encodeURIComponent(season)}&temporadaId=${encodeURIComponent(seasonTid)}${useRefresh ? '&refresh=1' : ''}`;
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), useRefresh ? 32000 : 20000);
      try {
        const res = await fetch(url, { signal: controller.signal });
        if (!res.ok) return null;
        return await res.json();
      } catch {
        return null;
      } finally {
        clearTimeout(timer);
      }
    };

    // Fetch live audit first, then fall back/merge with cached audit if live is missing or partial
    let clubJson = await fetchClubAuditJson(true);
    let rawTeams = clubJson?.data?.teams || clubJson?.teams || [];
    let matched = pickAuditTeamFromClubTeams(rawTeams);
    if (!matched || !matched.players?.length || !matched.realGroups?.length || !matched.matches?.length) {
      const cachedClubJson = await fetchClubAuditJson(false);
      const cachedTeams = cachedClubJson?.data?.teams || cachedClubJson?.teams || [];
      const cachedMatched = pickAuditTeamFromClubTeams(cachedTeams);
      if (cachedMatched) {
        if (!matched) {
          clubJson = cachedClubJson;
          matched = cachedMatched;
        } else {
          const liveScore = scoreAuditTeamCompleteness(matched);
          const cachedScore = scoreAuditTeamCompleteness(cachedMatched);
          const mergedGroups = [...(Array.isArray(matched.realGroups) ? matched.realGroups : [])];
          (Array.isArray(cachedMatched.realGroups) ? cachedMatched.realGroups : []).forEach((cg: any) => {
            const gId = String(cg?.grupId || '').trim();
            if (gId && gId !== '0' && !mergedGroups.some((mg: any) => String(mg?.grupId || '').trim() === gId)) {
              mergedGroups.push(cg);
            }
          });
          const base = cachedScore > liveScore ? cachedMatched : matched;
          const other = cachedScore > liveScore ? matched : cachedMatched;
          matched = {
            ...other,
            ...base,
            players: (Array.isArray(base.players) && base.players.length >= (other.players?.length || 0)) ? base.players : other.players,
            matches: (Array.isArray(base.matches) && base.matches.length >= (other.matches?.length || 0)) ? base.matches : other.matches,
            realGroups: mergedGroups
          };
          if (cachedScore > liveScore) {
            clubJson = cachedClubJson;
          }
        }
      }
    }

    if (matched) {
      clubInfo = clubJson?.data?.info || clubJson?.info || {};
      campDetails = clubJson?.data?.campDetails || clubJson?.campDetails || null;
      clubKits = clubJson?.data?.kits || clubJson?.kits || [];
      auditTeam = {
        ...matched,
        clubId: clubInfo?.CODCLUB || clubIdHint,
        clubRealCode: clubInfo?.CODIGO_CLUB_REAL || clubInfo?.CLAVE_ACCESO || '',
        kits: (Array.isArray(matched.kits) && matched.kits.length > 0) ? matched.kits : clubKits
      };
    }
  }

  // Fallback to /discover only if Auditoría didn't resolve the team (e.g. rival without clubId)
  if (!auditTeam && localTeamCode) {
    try {
      const discParams = new URLSearchParams({ season, temporadaId: seasonTid, refresh: '1' });
      if (clubIdHint) discParams.set('clubId', clubIdHint);
      if (team.name) discParams.set('teamName', team.name);
      const discRes = await fetch(`/api/fcf/team/${encodeURIComponent(localTeamCode)}/discover?${discParams.toString()}`);
      if (discRes.ok) {
        const discJson = await discRes.json();
        const discCode = String(discJson?.team?.codequipo || discJson?.team?.id_equipo || discJson?.team?.id || '').trim();
        if (discJson?.found && discJson?.team && (!discCode || discCode === localTeamCode)) {
          auditTeam = discJson.team;
          clubInfo = discJson.clubInfo || clubInfo;
        }
      }
    } catch {}
  }

  const resolvedTeamCode = String(auditTeam?.codequipo || auditTeam?.id_equipo || auditTeam?.id || localTeamCode || '').trim();
  const resolvedClubId = String(auditTeam?.clubId || clubInfo?.CODCLUB || clubIdHint || '').trim();
  const resolvedNameForQuery = String(auditTeam?.nombre_equipo || auditTeam?.nombre || team.name || '').trim();
  const resolvedCatForQuery = String(auditTeam?.category || auditTeam?.categoria_nombre || team.category || '').trim();

  // Always query "Plantilla según Actas" from Auditoría's /api/fcf/team/historical-actas
  let actaPlayers: any[] = [];
  let actaStaff: any[] = [];
  let actaMatches: any[] = [];
  let histGroupInfo: { grupId: string; competicioId: string; compName: string; groupName: string } | null = null;

  if (resolvedClubId || resolvedTeamCode) {
    try {
      const hParams = new URLSearchParams({
        season,
        allSeasons: 'false'
      });
      if (resolvedClubId) hParams.set('clubId', resolvedClubId);
      if (resolvedTeamCode) hParams.set('teamCode', resolvedTeamCode);
      if (resolvedCatForQuery) hParams.set('category', resolvedCatForQuery);
      if (resolvedNameForQuery) hParams.set('teamName', resolvedNameForQuery);
      const resolvedLetterForQuery = String(auditTeam?.letra_equipo || auditTeam?.letra || auditTeam?.letter || localLetter || '').toUpperCase().trim();
      const resolvedFemForQuery = Boolean(auditTeam?.isFemenino ?? localIsFem);
      if (resolvedLetterForQuery) hParams.set('letter', resolvedLetterForQuery);
      if (resolvedFemForQuery) hParams.set('isFemenino', '1');
      const hController = new AbortController();
      const hTimer = setTimeout(() => hController.abort(), 28000);
      try {
        const hRes = await fetch(`/api/fcf/team/historical-actas?${hParams.toString()}`, { signal: hController.signal });
        if (hRes.ok) {
          const hJson = await hRes.json();
          const returnedCode = String(hJson?.teamCode || '').trim();
          const codeMismatch = Boolean(resolvedTeamCode && returnedCode && returnedCode !== resolvedTeamCode);
          if (codeMismatch) {
            console.warn(`[FCF Safety] Ignoring historical-actas mismatch: requested=${resolvedTeamCode}, returned=${returnedCode}`);
          } else if (hJson?.success) {
            const rawSeasonPlayers = (Array.isArray(hJson.bySeason?.[season]) && hJson.bySeason[season].length > 0)
              ? hJson.bySeason[season]
              : (Array.isArray(hJson.players) ? hJson.players : []);
            const separatedHist = separatePlayersAndTechnicalStaff(rawSeasonPlayers);
            actaPlayers = separatedHist.players;
            const rawSeasonStaff = (Array.isArray(hJson.bySeasonStaff?.[season]) && hJson.bySeasonStaff[season].length > 0)
              ? hJson.bySeasonStaff[season]
              : (Array.isArray(hJson.technicalStaff) ? hJson.technicalStaff : []);
            actaStaff = [...rawSeasonStaff, ...separatedHist.technicalStaff];
            actaMatches = Array.isArray(hJson.matches) ? hJson.matches : [];
            if (hJson.grupId && String(hJson.grupId) !== '0') {
              histGroupInfo = {
                grupId: String(hJson.grupId),
                competicioId: String(hJson.competicioId || hJson.grupId),
                compName: String(hJson.compName || auditTeam?.categoria_nombre || resolvedCatForQuery || 'Lliga FCF'),
                groupName: String(hJson.groupName || 'Grup Federatiu')
              };
            }
          }
        }
      } finally {
        clearTimeout(hTimer);
      }
    } catch (histErr) {
      console.warn('Error fetching historical actas for team:', histErr);
    }
  }

  // Separate official Audit players vs staff and merge with Plantilla según Actas
  const officialSplit = separatePlayersAndTechnicalStaff(Array.isArray(auditTeam?.players) ? auditTeam.players : []);
  const mergedPlayersList: any[] = [...officialSplit.players];
  for (const ap of actaPlayers) {
    const apName = String(ap.name || ap.nombre || '').trim();
    if (!apName) continue;
    const apFcf = String(ap.idFcf || ap.idjugador || ap.id || '').trim();
    const existingIdx = mergedPlayersList.findIndex(mp => {
      const mpName = String(mp.name || mp.nombre || '').trim();
      const mpFcf = String(mp.idFcf || mp.idjugador || mp.id || '').trim();
      return (
        (isRealFcfId(apFcf) && isRealFcfId(mpFcf) && apFcf === mpFcf) ||
        arePlayersMatchingByNameAndSurname({ name: apName, idFcf: apFcf }, { name: mpName, idFcf: mpFcf })
      );
    });
    if (existingIdx !== -1) {
      const mp = mergedPlayersList[existingIdx];
      mergedPlayersList[existingIdx] = {
        ...ap,
        ...mp,
        dorsal: mp.dorsal || ap.dorsal || mp.number || ap.number || '',
        number: mp.number || ap.number || mp.dorsal || ap.dorsal || '',
        idFcf: isRealFcfId(String(mp.idFcf || '')) ? mp.idFcf : (isRealFcfId(apFcf) ? apFcf : mp.idFcf),
        isGoalkeeper: Boolean(mp.isGoalkeeper || ap.isGoalkeeper),
        isCaptain: Boolean(mp.isCaptain || ap.isCaptain)
      };
    } else {
      mergedPlayersList.push(ap);
    }
  }

  // Enrich with local confirmed acta players using fresh IndexedDB matches/competitions
  const [freshLocalMatches, freshLocalComps] = await Promise.all([
    localDataService.getAll<Match>('matches').catch(() => [] as Match[]),
    localDataService.getAll<Competition>('competitions').catch(() => [] as Competition[])
  ]);
  const localActaMatchesSource = freshLocalMatches.length > 0 ? freshLocalMatches : matchesForLists;
  const localActaCompsSource = freshLocalComps.length > 0 ? freshLocalComps : competitions;
  const localActaBackup = extractOfficialActaPlayersForTeam(
    { ...team, codequipo: resolvedTeamCode || team.codequipo, fcfTeamId: resolvedTeamCode || team.fcfTeamId },
    localActaMatchesSource,
    localActaCompsSource
  );
  for (const lap of localActaBackup) {
    const lapName = String(lap.name || '').trim();
    if (!lapName) continue;
    const lapFcf = String(lap.idFcf || '').trim();
    const exists = mergedPlayersList.some(mp => {
      const mpName = String(mp.name || mp.nombre || '').trim();
      const mpFcf = String(mp.idFcf || mp.idjugador || mp.id || '').trim();
      return (
        (isRealFcfId(lapFcf) && isRealFcfId(mpFcf) && lapFcf === mpFcf) ||
        arePlayersMatchingByNameAndSurname({ name: lapName, idFcf: lapFcf }, { name: mpName, idFcf: mpFcf })
      );
    });
    if (!exists) {
      mergedPlayersList.push({
        name: lapName,
        idFcf: lapFcf,
        number: lap.number,
        position: lap.isGoalkeeper ? 'GK' : 'LIBRE',
        isGoalkeeper: lap.isGoalkeeper,
        isCaptain: lap.isCaptain
      });
    }
  }

  // Merge realGroups from Auditoría + historical-actas discovered group
  const realGroupsMap = new Map<string, any>();
  (Array.isArray(auditTeam?.realGroups) ? auditTeam.realGroups : []).forEach((rg: any) => {
    const gId = String(rg?.grupId || '').trim();
    if (!gId || gId === '0') return;
    realGroupsMap.set(gId, {
      ...rg,
      grupId: gId,
      competicioId: String(rg.competicioId || gId),
      seasonYear: rg.seasonYear || season
    });
  });
  if (histGroupInfo && !realGroupsMap.has(histGroupInfo.grupId)) {
    realGroupsMap.set(histGroupInfo.grupId, {
      grupId: histGroupInfo.grupId,
      competicioId: histGroupInfo.competicioId,
      compName: histGroupInfo.compName,
      groupName: histGroupInfo.groupName,
      seasonYear: season
    });
  }
  const mergedRealGroups = Array.from(realGroupsMap.values());

  // Merge matches from Auditoría + historical-actas
  const matchesByKey = new Map<string, any>();
  [...(Array.isArray(auditTeam?.matches) ? auditTeam.matches : []), ...actaMatches].forEach((m: any) => {
    if (!m) return;
    const k = m.codActa && String(m.codActa) !== '0'
      ? `acta_${m.codActa}`
      : `j${m.jornada || ''}_${normalizeTeamStr(m.homeTeam || '')}_${normalizeTeamStr(m.awayTeam || '')}_${m.date || ''}`;
    const existing = matchesByKey.get(k);
    matchesByKey.set(k, existing ? { ...m, ...existing, codActa: existing.codActa || m.codActa } : m);
  });
  const mergedMatches = Array.from(matchesByKey.values());

  // Build consolidated venueInfo from Auditoría team or club campDetails
  const rawCamp = auditTeam?.venueInfo || campDetails || {};
  const venueInfo = {
    venue: rawCamp.venue || rawCamp.nombre || rawCamp.NOMBRE || '',
    streetAddress: rawCamp.streetAddress || rawCamp.direccion || clubInfo?.DOMICILIO || '',
    city: rawCamp.city || rawCamp.localidad || (clubInfo?.LOCALIDAD && !/^\d+$/.test(String(clubInfo.LOCALIDAD)) ? clubInfo.LOCALIDAD : '') || '',
    postalCode: rawCamp.postalCode || rawCamp.codigo_postal || clubInfo?.CODIGO_POSTAL || '',
    province: rawCamp.province || rawCamp.provincia || clubInfo?.PROVINCIA || '',
    latitude: Number(rawCamp.latitude ?? rawCamp.latitud) || undefined,
    longitude: Number(rawCamp.longitude ?? rawCamp.longitud) || undefined,
    coordinates: rawCamp.coordinates || ((rawCamp.latitud && rawCamp.longitud) ? `${rawCamp.latitud},${rawCamp.longitud}` : ''),
    googleMapsUrl: rawCamp.googleMapsUrl || ((rawCamp.latitud && rawCamp.longitud) ? `https://www.google.com/maps?q=${rawCamp.latitud},${rawCamp.longitud}` : '')
  };

  const combinedStaff = [
    ...(Array.isArray(auditTeam?.technicalStaff) ? auditTeam.technicalStaff : []),
    ...officialSplit.technicalStaff,
    ...actaStaff
  ];

  return {
    found: Boolean(auditTeam || mergedPlayersList.length > 0 || mergedRealGroups.length > 0 || mergedMatches.length > 0),
    auditTeam,
    clubInfo,
    resolvedClubId,
    resolvedTeamCode,
    kits: (Array.isArray(auditTeam?.kits) && auditTeam.kits.length > 0) ? auditTeam.kits : clubKits,
    venueInfo,
    mergedPlayers: mergedPlayersList,
    officialPlayersCount: officialSplit.players.length,
    actaPlayersCount: actaPlayers.length,
    combinedStaff,
    realGroups: mergedRealGroups,
    matches: mergedMatches
  };
};

export const executeSyncTeamFromFcfAudit = async (params: FcfCompetitionSyncParams, team: Team, mode: 'leagues' | 'roster' = 'leagues') => {
const { teams, players, competitions, matchesForLists, history, clubProfile, isEditingTeam, saveData, saveAllData, setTeams, setPlayers, setTechnicalTeam, setIsAutoUpdatingRoster, setSyncingTeamLeaguesId, setToast, handleImportFcfRosterPlayers } = params;
  const busySetter = mode === 'roster' ? setIsAutoUpdatingRoster : setSyncingTeamLeaguesId;
  busySetter(team.id);
  try {
    const season = resolveTeamSeason(team, competitions, matchesForLists);
    const bundle = await executeFetchTeamAuditBundleFromFcf(params, team, season);

    if (!bundle.found) {
      setToast({
        message: `No se encontró información de "${team.name}" en la Auditoría FCF (temporada ${season}). Verifica su Club o Código FCF.`,
        type: 'error'
      });
      return;
    }

    const discoveredTeam = bundle.auditTeam || {};
    const discoveredClubInfo = bundle.clubInfo || {};
    const teamCode = bundle.resolvedTeamCode || String(team.fcfTeamId || team.codequipo || '').trim();
    const officialName = String(discoveredTeam.nombre_equipo || discoveredTeam.nombre || team.name).trim();
    const rawCatStr = String(discoveredTeam.category || discoveredTeam.categoryShort || discoveredTeam.categoria_nombre || '').trim();
    const officialCategory = toCanonicalTeamCategory(rawCatStr || officialName || team.category || 'Senior');
    const officialDivision = (discoveredTeam.division && !/girona\s*\(gir\.\)|barcelona\s*\(bcn\)|divisi[oó]\s+territorial/i.test(discoveredTeam.division))
      ? discoveredTeam.division
      : (extractCompetitiveDivision(discoveredTeam.categoria_nombre || officialName) || team.division || '1a Divisió');
    const rawNameLetter = extractTeamLetterSafe(officialName) || officialName.match(/(?:^|\s|["'])([A-F])(?:["']|$)/)?.[1] || '';
    const officialLetter = String(
      discoveredTeam.letra_equipo ||
      discoveredTeam.letra ||
      discoveredTeam.letter ||
      rawNameLetter ||
      team.letter ||
      ''
    ).toUpperCase().trim() || undefined;

    const officialLogoUrl = discoveredTeam.logoUrl || discoveredTeam.escudo || discoveredClubInfo?.FICHERO || formatFcfShieldUrl(officialName) || team.logoUrl || '';
    const officialClubId = String(bundle.resolvedClubId || discoveredTeam.clubId || discoveredClubInfo?.CODCLUB || team.fcfClubId || '').trim() || team.fcfClubId;
    const officialClubCode = String(discoveredTeam.clubRealCode || discoveredClubInfo?.CODIGO_CLUB_REAL || officialClubId || team.fcfClubCode || '').trim() || team.fcfClubCode;

    const rawKits = Array.isArray(bundle.kits) ? bundle.kits : [];
    const mergedSyncKits = mergeIncomingAndExistingKits(
      rawKits,
      team.kits,
      !team.isRival ? clubProfile?.kits : undefined
    );
    const resolvedKits = resolveTeamKitsForEdit({
      ...team,
      kits: mergedSyncKits
    }, Boolean(team.isRival), clubProfile);
    const primaryColor = resolvedKits[0]?.COLOR_CAMISETA1 || team.primaryColor || '#10b981';
    const secondaryColor = resolvedKits[0]?.COLOR_CAMISETA2 || resolvedKits[1]?.COLOR_CAMISETA1 || team.secondaryColor || '#064e3b';

    const venueInfo: Partial<typeof bundle.venueInfo> = bundle.venueInfo || {};
    const realGroups = bundle.realGroups;
    const primaryGroup = realGroups[0];

    const officialStaff: TechnicalMember[] = mergeTechnicalStaffPreservingPhotos(
      team.technicalTeam || [],
      bundle.combinedStaff,
      {
        replaceMissing: bundle.combinedStaff.length > 0,
        fallbackStaffPool: teams.flatMap(tm => tm.technicalTeam || [])
      }
    );

    const overwrittenTeam: Team = {
      ...team,
      name: officialName,
      alias: team.alias || (team.name && team.name !== officialName ? team.name : undefined),
      category: officialCategory,
      division: officialDivision,
      letter: officialLetter,
      isFemenino: Boolean(discoveredTeam.isFemenino ?? team.isFemenino ?? /femeni|femení|femenin|\bdona\b|\bdones\b|femenina/i.test(`${officialCategory} ${officialName}`)),
      logoUrl: officialLogoUrl,
      primaryColor,
      secondaryColor,
      kits: resolvedKits,
      season,
      isRival: Boolean(team.isRival),
      fcfClubId: officialClubId,
      fcfClubCode: officialClubCode || officialClubId,
      fcfTeamId: teamCode || team.fcfTeamId,
      codequipo: teamCode || team.codequipo,
      fcfGroupId: primaryGroup?.grupId ? String(primaryGroup.grupId) : team.fcfGroupId,
      grupId: primaryGroup?.grupId ? String(primaryGroup.grupId) : team.grupId,
      fcfCompetitionId: primaryGroup?.competicioId ? String(primaryGroup.competicioId) : team.fcfCompetitionId,
      venue: venueInfo.venue || team.venue,
      streetAddress: venueInfo.streetAddress || team.streetAddress,
      city: venueInfo.city || team.city,
      postalCode: venueInfo.postalCode || team.postalCode,
      province: venueInfo.province || team.province,
      latitude: venueInfo.latitude ?? team.latitude,
      longitude: venueInfo.longitude ?? team.longitude,
      coordinates: venueInfo.coordinates || team.coordinates,
      googleMapsUrl: venueInfo.googleMapsUrl || team.googleMapsUrl,
      technicalTeam: officialStaff.length > 0 ? officialStaff : team.technicalTeam
    };

    await saveData('teams', team.id, overwrittenTeam);
    setTeams(prev => prev.map(tm => tm.id === team.id ? overwrittenTeam : tm));

    if (isEditingTeam === team.id && overwrittenTeam.technicalTeam) {
      setTechnicalTeam(overwrittenTeam.technicalTeam);
    }

    // 1. Sync combined roster (Auditoría Oficial + Plantilla según Actas)
    const fcfPlayers = bundle.mergedPlayers;
    if (fcfPlayers.length > 0) {
      await handleImportFcfRosterPlayers(
        overwrittenTeam.name,
        fcfPlayers,
        overwrittenTeam.category,
        overwrittenTeam.venue,
        overwrittenTeam.id,
        overwrittenTeam.alias,
        officialClubId,
        officialClubCode || officialClubId,
        teamCode,
        officialStaff,
        rawKits,
        season,
        { replaceStalePlayers: bundle.officialPlayersCount > 0, suppressToast: true }
      );
      // Re-persist overwrittenTeam cleanly while preserving any enriched staff photos from roster sync
      const postRosterTeams = await localDataService.getAll<Team>('teams').catch(() => [] as Team[]);
      const savedAfterRoster = postRosterTeams.find(tm => tm.id === team.id);
      const reconciledTeam: Team = savedAfterRoster
        ? {
            ...overwrittenTeam,
            technicalTeam: (savedAfterRoster.technicalTeam && savedAfterRoster.technicalTeam.length > 0)
              ? mergeTechnicalStaffPreservingPhotos(
                  overwrittenTeam.technicalTeam || [],
                  savedAfterRoster.technicalTeam,
                  { fallbackStaffPool: postRosterTeams.flatMap(tm => tm.technicalTeam || []) }
                )
              : overwrittenTeam.technicalTeam
          }
        : overwrittenTeam;
      await saveData('teams', team.id, reconciledTeam);
      setTeams(prev => prev.map(tm => tm.id === team.id ? reconciledTeam : tm));
    }

    // 2. Sync ALL Leagues (realGroups) + synchronous acta hydration for this team
    let syncedGroupsCount = 0;
    let totalHydratedActas = 0;
    const allDeferredNonLeague: any[] = [];
    const allTeamMatches = bundle.matches;

    for (const rg of realGroups) {
      const rgSeasonYear = resolveSeasonYearFromId(rg.seasonYear || season);
      const rgSeasonCode = seasonYearToFcfTemporadaId(rgSeasonYear);
      try {
        const nonLeague = await executeSyncAuditGroupToCompetition(params, 
          {
            competicioId: String(rg.competicioId || rg.grupId || ''),
            grupId: String(rg.grupId),
            compName: rg.compName || discoveredTeam.categoria_nombre || officialName,
            groupName: rg.groupName || 'Grup Federatiu',
            seasonId: rgSeasonCode,
            seasonYear: rgSeasonYear
          },
          {
            codequipo: teamCode,
            clubId: officialClubId,
            name: officialName,
            category: officialCategory,
            division: officialDivision,
            letter: officialLetter,
            isFemenino: overwrittenTeam.isFemenino,
            players: fcfPlayers,
            technicalStaff: officialStaff,
            technicalTeam: officialStaff,
            matches: allTeamMatches,
            kits: resolvedKits,
            isRival: Boolean(team.isRival)
          },
          {
            keepAuditModalOpen: true,
            silentToast: true,
            deferNonLeagueMatches: true,
            hydrateTargetTeamActasSync: true,
            onActasHydrated: (n) => { totalHydratedActas += n; }
          }
        );
        if (Array.isArray(nonLeague) && nonLeague.length > 0) {
          allDeferredNonLeague.push(...nonLeague);
        }
        syncedGroupsCount++;
      } catch (grpErr) {
        console.error(`Error syncing league group ${rg.grupId} for team ${teamCode}:`, grpErr);
      }
    }

    // 3. Import non-league matches (friendlies / cup) or all team matches if no group was found
    if (allDeferredNonLeague.length > 0) {
      const seenNonLeague = new Set<string>();
      const uniqueDeferredNonLeague = allDeferredNonLeague.filter((m: any) => {
        const key = m.codActa && String(m.codActa) !== '0'
          ? `acta_${m.codActa}`
          : `${m.date || ''}_${m.time || ''}_${m.homeTeam || ''}_${m.awayTeam || ''}`;
        if (seenNonLeague.has(key)) return false;
        seenNonLeague.add(key);
        return true;
      });
      await executeImportOfficialMatches(params, uniqueDeferredNonLeague, { silentToast: true });
    } else if (syncedGroupsCount === 0 && allTeamMatches.length > 0) {
      await executeImportOfficialMatches(params, 
        allTeamMatches.map((m: any) => ({
          ...m,
          season,
          seasonYear: season,
          teamCode,
          teamName: officialName,
          teamCategory: officialCategory,
          teamDivision: officialDivision,
          teamLetter: officialLetter
        })),
        { silentToast: true }
      );
    }

    // 4. Final pass: ensure every player appearing in any freshly hydrated official match acta is synced into team roster
    let actaRosterAddedCount = 0;
    try {
      const [dbPl, dbTm, dbMt, dbCp] = await Promise.all([
        localDataService.getAll<Player>('players').catch(() => [] as Player[]),
        localDataService.getAll<Team>('teams').catch(() => [] as Team[]),
        localDataService.getAll<Match>('matches').catch(() => [] as Match[]),
        localDataService.getAll<Competition>('competitions').catch(() => [] as Competition[])
      ]);
      const plMap = new Map<string, Player>();
      // Never overwrite fresh IndexedDB players with stale React state closure
      if (Array.isArray(dbPl) && dbPl.length > 0) {
        dbPl.forEach(p => { if (p?.id) plMap.set(p.id, p); });
      } else {
        players.forEach(p => { if (p?.id) plMap.set(p.id, p); });
      }
      const tmMap = new Map<string, Team>();
      (Array.isArray(dbTm) ? dbTm : []).forEach(t => { if (t?.id) tmMap.set(t.id, t); });
      tmMap.set(overwrittenTeam.id, overwrittenTeam);
      const mtMap = new Map<string, Match>();
      (Array.isArray(dbMt) ? dbMt : []).forEach(m => { if (m?.id) mtMap.set(m.id, m); });
      history.forEach(m => { if (m?.id && !mtMap.has(m.id)) mtMap.set(m.id, m); });
      const cpMap = new Map<string, Competition>();
      (Array.isArray(dbCp) ? dbCp : []).forEach(c => { if (c?.id) cpMap.set(c.id, c); });
      competitions.forEach(c => { if (c?.id && !cpMap.has(c.id)) cpMap.set(c.id, c); });

      const finalActaRoster = syncMissingActaPlayersIntoRosters({
        teams: Array.from(tmMap.values()),
        players: Array.from(plMap.values()),
        matches: Array.from(mtMap.values()),
        competitions: Array.from(cpMap.values()),
        clubProfile,
        createAvatar: generatePlayerAvatarPng,
        targetTeamIds: [overwrittenTeam.id]
      });
      actaRosterAddedCount = finalActaRoster.addedCount;
      if (finalActaRoster.changedPlayers.length > 0) {
        await saveAllData('players', finalActaRoster.changedPlayers);
      }
    } catch {}

    const teamSummaryParts: string[] = [];
    if (fcfPlayers.length > 0 || actaRosterAddedCount > 0) {
      const actaInfo = bundle.actaPlayersCount > 0
        ? ` (${bundle.actaPlayersCount} según actas${actaRosterAddedCount > 0 ? `, +${actaRosterAddedCount} añadidos` : ''})`
        : (actaRosterAddedCount > 0 ? ` (+${actaRosterAddedCount} añadidos de actas)` : '');
      teamSummaryParts.push(`${fcfPlayers.length} jugadores${actaInfo}`);
    }
    if (syncedGroupsCount > 0) {
      teamSummaryParts.push(`${syncedGroupsCount} ${syncedGroupsCount === 1 ? 'liga' : 'ligas'}`);
    }
    if (totalHydratedActas > 0) {
      teamSummaryParts.push(`${totalHydratedActas} actas descargadas`);
    } else if (allTeamMatches.length > 0 && syncedGroupsCount === 0) {
      teamSummaryParts.push(`${allTeamMatches.length} partidos importados`);
    }

    setToast({
      message: teamSummaryParts.length > 0
        ? `¡${officialName} actualizado desde Auditoría FCF (${teamSummaryParts.join(', ')})!`
        : `¡Datos de ${officialName} actualizados desde Auditoría FCF (temporada ${season})!`,
      type: 'success'
    });
  } catch (err: any) {
    console.error('Error syncing team from FCF Audit:', err);
    setToast({
      message: 'Error al conectar con la Auditoría FCF para actualizar la plantilla, actas y liga del equipo.',
      type: 'error'
    });
  } finally {
    busySetter(null);
  }
};

export const executeSyncTeamLeaguesAndInfoFromFcf = async (params: FcfCompetitionSyncParams, team: Team) => {
  return executeSyncTeamFromFcfAudit(params, team, 'leagues');
};

export const executeAddCompetition = async (params: FcfCompetitionSyncParams, name: string, teamId: string, season: string) => {
const { setCompetitions } = params;
  const newComp: Competition = {
    id: 'c_' + Math.random().toString(36).substr(2, 9),
    name,
    participatingTeamIds: [teamId],
    season,
    userId: 'offline',
    createdAt: Date.now()
  };
  setCompetitions(prev => [...prev, newComp]);
  return newComp;
};

export const executeImportOfficialMatches = async (params: FcfCompetitionSyncParams, matches: any[], options?: { silentToast?: boolean }) => {
const { teams, players, competitions, history, clubProfile, currentUser, backgroundActaSyncTokenRef, saveData, saveAllData, unrecordDeletedEntity, unrecordDeletedEntities, setTeams, setPlayers, setCompetitions, setHistory, setSelectedMatchForReport, setToast, resolveRivalFcfIdentifiers } = params;
  if (!matches || matches.length === 0) return;

  // Always read the latest persisted teams, competitions, and matches so we NEVER overwrite league matches or teams
  const [persistedTeams, persistedComps, persistedMatches] = await Promise.all([
    localDataService.getAll<Team>('teams').catch(() => [] as Team[]),
    localDataService.getAll<Competition>('competitions').catch(() => [] as Competition[]),
    localDataService.getAll<Match>('matches').catch(() => [] as Match[])
  ]);

  const latestTeamsMap = new Map<string, Team>();
  teams.forEach(t => latestTeamsMap.set(t.id, t));
  persistedTeams.forEach(t => { if (t && t.id) latestTeamsMap.set(t.id, t); });
  const baseTeams = Array.from(latestTeamsMap.values());

  const latestCompsMap = new Map<string, Competition>();
  competitions.forEach(c => latestCompsMap.set(c.id, c));
  persistedComps.forEach(c => { if (c && c.id) latestCompsMap.set(c.id, c); });
  const baseComps = Array.from(latestCompsMap.values());

  const latestHistoryMap = new Map<string, Match>();
  history.forEach(m => latestHistoryMap.set(m.id, m));
  persistedMatches.forEach(m => { if (m && m.id) latestHistoryMap.set(m.id, m); });
  const currentHistory = Array.from(latestHistoryMap.values());

  let importedCount = 0;
  let updatedCount = 0;
  const toSave: Match[] = [];
  const newTeamsCreated: Team[] = [];
  const newCompsCreated: Competition[] = [];
  const compsUpdated: Competition[] = [];

  // Helper to get all available teams (latest persisted + newly created in this batch)
  const getAllTeams = () => [...baseTeams, ...newTeamsCreated];

  const getMatchSeasonYear = (m: any): string => {
    const explicit = String(m.seasonYear || m.season || m.auditTeam?.seasonYear || '').trim();
    if (explicit && /^\d{4}-\d{4}$/.test(explicit)) return explicit;
    if (m.temporadaId || m.seasonId) return resolveSeasonYearFromId(String(m.temporadaId || m.seasonId));
    return '2026-2027';
  };

  // Helper to resolve our club team for a given match item STRICTLY within match's season
  const resolveClubTeamForMatch = (m: any): Team => {
    const matchSeason = getMatchSeasonYear(m);
    const seasonSlug = matchSeason.replace(/[^a-zA-Z0-9]/g, '_');
    const allTeams = getAllTeams();
    const localTeams = allTeams.filter(t => !t.isRival && String(t.season || '2026-2027').trim() === matchSeason);

    // 1. By codequipo / fcfTeamId within the SAME season
    const targetCode = String(m.teamCode || m.auditTeam?.codequipo || '').trim();
    if (targetCode) {
      const byCode = localTeams.find(t => String(t.codequipo || t.fcfTeamId || '').trim() === targetCode);
      if (byCode) return byCode;
    }

    // 2. By team name if provided
    const targetTeamName = String(m.teamName || m.auditTeam?.nombre_equipo || m.auditTeam?.name || '').trim();
    const targetCat = toCanonicalTeamCategory(m.teamCategory || m.auditTeam?.category || m.competition || 'Senior');
    const targetLetter = (m.teamLetter || m.auditTeam?.letra_equipo || m.auditTeam?.letter || '').toUpperCase().trim();

    if (targetTeamName) {
      const byNameAndCat = localTeams.find(t =>
        normalizeTeamStr(t.name) === normalizeTeamStr(targetTeamName) &&
        doesTeamMatchCategory(t, targetCat) &&
        (!targetLetter || !t.letter || t.letter.toUpperCase().trim() === targetLetter)
      );
      if (byNameAndCat) return byNameAndCat;
    }

    // 3. Match homeTeam or awayTeam against our local teams (same season)
    const isClubTeamMatch = (name: string, t: Team) => {
      if (!name) return false;
      const nNorm = normalizeTeamStr(name);
      const tNorm = normalizeTeamStr(t.name);
      const cMatch = doesTeamMatchCategory(t, targetCat);
      const lMatch = targetLetter ? (t.letter || '').toUpperCase().trim() === targetLetter : true;
      if (nNorm === tNorm && cMatch && lMatch) return true;
      const clubNameNorm = clubProfile?.name ? normalizeTeamStr(clubProfile.name) : 'ripoll';
      if (nNorm.includes(clubNameNorm) && tNorm.includes(clubNameNorm)) {
        return cMatch && lMatch;
      }
      return false;
    };

    const byHome = localTeams.find(t => isClubTeamMatch(m.homeTeam || '', t));
    if (byHome) return byHome;
    const byAway = localTeams.find(t => isClubTeamMatch(m.awayTeam || '', t));
    if (byAway) return byAway;

    // 4. By category and letter (same season) — only accept if exact letter match OR unambiguous single team
    const byCatCandidates = localTeams.filter(t => {
      const catMatch = doesTeamMatchCategory(t, targetCat);
      const tLetter = (t.letter || extractTeamLetterSafe(t.name) || '').toUpperCase().trim();
      const letterMatch = targetLetter ? tLetter === targetLetter : true;
      return catMatch && letterMatch;
    });
    if (byCatCandidates.length === 1) return byCatCandidates[0];
    if (targetLetter && byCatCandidates.length > 0) return byCatCandidates[0];

    // 5. If no local team exists yet for this season, create one scoped to matchSeason
    const autoKits = resolveTeamKitsForEdit({
      name: targetTeamName || (m.isHome ? m.homeTeam : m.awayTeam) || clubProfile?.name || 'Equipo Club',
      primaryColor: clubProfile?.primaryColor,
      secondaryColor: clubProfile?.secondaryColor
    } as any, false, clubProfile);
    const createdTeam: Team = {
      id: targetCode ? `team_${targetCode}_${seasonSlug}` : (`team_${seasonSlug}_` + Math.random().toString(36).substr(2, 9)),
      codequipo: targetCode || undefined,
      fcfTeamId: targetCode || undefined,
      name: targetTeamName || (m.isHome ? m.homeTeam : m.awayTeam) || (clubProfile?.name ? `${clubProfile.name} ${targetLetter}` : 'Equipo Club'),
      category: targetCat,
      division: m.teamDivision || m.auditTeam?.division || '1a Divisió',
      letter: targetLetter || undefined,
      season: matchSeason,
      isRival: false,
      logoUrl: formatFcfShieldUrl(targetTeamName || clubProfile?.name || 'Ripoll') || '',
      primaryColor: autoKits[0]?.COLOR_CAMISETA1 || clubProfile?.primaryColor || '#10b981',
      secondaryColor: autoKits[0]?.COLOR_CAMISETA2 || autoKits[1]?.COLOR_CAMISETA1 || clubProfile?.secondaryColor || '#064e3b',
      kits: autoKits
    };
    newTeamsCreated.push(createdTeam);
    return createdTeam;
  };

  // Helper to resolve or create rival team STRICTLY within matchSeason
  const resolveOrCreateRivalTeam = (rivalRawName: string, category: string, division?: string, seasonYear: string = '2026-2027'): Team => {
    const cleanRival = (rivalRawName || 'Equipo Rival').replace(/["']/g, '').replace(/,\s*club/gi, '').trim();
    const normRival = normalizeTeamStr(cleanRival);
    const seasonSlug = seasonYear.replace(/[^a-zA-Z0-9]/g, '_');
    const allTeams = getAllTeams().filter(t => String(t.season || '2026-2027').trim() === seasonYear);

    const targetCatCanon = toCanonicalTeamCategory(category || 'Senior');
    const targetIsFem = /femenin/i.test(targetCatCanon) || /femeni|femení|femenin|\bdona\b|\bdones\b|femenina/i.test(cleanRival);
    const targetLetterRival = extractTeamLetterSafe(cleanRival);
    // Strictly scope rival lookup by isRival, category, gender, and letter — NEVER steal a rival/club team from another category!
    const existing = allTeams.find(t => {
      if (!t.isRival) return false;
      if (normalizeTeamStr(t.name) !== normRival) return false;
      if (t.category && toCanonicalTeamCategory(t.category) !== targetCatCanon) return false;
      const tIsFem = Boolean((t as any).isFemenino || /femeni|femení|femenin|\bdona\b|\bdones\b|femenina/i.test(`${t.name || ''} ${t.category || ''}`));
      if (tIsFem !== targetIsFem) return false;
      const tLetter = (t.letter || extractTeamLetterSafe(t.name) || '').toUpperCase().trim();
      if (targetLetterRival && tLetter && tLetter !== targetLetterRival) return false;
      return true;
    });
    if (existing) return existing;

    const newRival: Team = {
      id: `rival_${seasonSlug}_` + Math.random().toString(36).substr(2, 9),
      name: cleanRival,
      category: category || 'Senior',
      division: division || '1a Divisió',
      isRival: true,
      logoUrl: formatFcfShieldUrl(cleanRival) || '',
      primaryColor: '#6B7280',
      secondaryColor: '#1F2937',
      season: seasonYear
    };
    newTeamsCreated.push(newRival);
    return newRival;
  };

  // Helper to get or create competition for a specific team and match item (scoped by season)
  const getOrCreateCompetitionForMatch = (myTeam: Team, matchItem: any): Competition => {
    const allComps = [...baseComps, ...newCompsCreated];
    const teamSeason = String(myTeam.season || '2026-2027').trim();
    const mCodGrupo = String(matchItem.codGrupo || '').trim();
    const mCompLower = String(matchItem.competition || '').toLowerCase();
    const isCup = Boolean(matchItem.isCup || mCompLower.includes('copa') || mCompLower.includes('trofeu'));
    const isFriendly = Boolean(
      matchItem.isFriendly ||
      !mCodGrupo ||
      mCodGrupo === '0' ||
      mCompLower.includes('amisto') ||
      mCompLower.includes('amistós') ||
      mCompLower.includes('torne')
    );
    const isNonLeague = isCup || isFriendly;

    // Prefer the official FCF group competition ONLY if same codGrupo AND same season
    if (!isNonLeague && mCodGrupo && mCodGrupo !== '0') {
      const officialGroupComp = allComps.find(c =>
        String(c.fcfGrupId || '').trim() === mCodGrupo &&
        String(getCompetitionSeason(c, getAllTeams(), currentHistory) || '2026-2027').trim() === teamSeason
      );
      if (officialGroupComp) return officialGroupComp;
    }

    const teamDisplayName = getTeamDisplayName(myTeam) || myTeam.name;
    const compName = isCup 
      ? `Copa - ${teamDisplayName}`
      : `Partidos Amistosos - ${teamDisplayName}`;

    const existing = allComps.find(c => 
      c.teamId === myTeam.id && c.name === compName
    );
    if (existing) {
      return existing;
    }

    const newComp: Competition = {
      id: (isCup ? 'comp_copa_' : 'comp_amistoso_') + myTeam.id + '_' + teamSeason.replace(/[^a-zA-Z0-9]/g, '_'),
      name: compName,
      category: myTeam.category || 'Senior',
      division: isCup ? 'Copa / Torneo' : 'Amistosos Federados',
      teamId: myTeam.id,
      participatingTeamIds: [myTeam.id],
      season: teamSeason,
      userId: currentUser || 'offline',
      createdAt: Date.now()
    };
    newCompsCreated.push(newComp);
    return newComp;
  };

  // Fetch needed official actas newest-first in throttled batches using unified completeness check (no forced cache bypass)
  const matchActasMap = new Map<string, any>();
  const actasToFetch = sortMatchesNewestFirst(
    matches.filter(m => {
      const hasCod = Boolean(m.codActa && String(m.codActa).trim() !== '0');
      const hasUrl = isFcfActaUrlString(m.matchUrl) || isFcfActaUrlString(m.officialActaUrl);
      if (!hasCod && !hasUrl) return false;
      const existing = currentHistory.find(h =>
        (hasCod && h.codActa && String(h.codActa) === String(m.codActa)) ||
        (hasCod && h.id === `match_${m.codActa}`) ||
        (m.matchUrl && (h as any).matchUrl && String((h as any).matchUrl) === String(m.matchUrl))
      );
      if (!existing) return true;
      return matchNeedsActaHydration(existing, { allowUnfinished: false });
    })
  );

  if (actasToFetch.length > 0) {
    let importCircuitHits = 0;
    await runBatchedActaDownloads(
      actasToFetch,
      async (matchItem) => {
        try {
          const itemClubId = matchItem.clubId || matchItem.codClub || matchItem.fcfClubId || matchItem.CODCLUB_CASA || matchItem.CODCLUB_FUERA;
          const rawUrl = String(matchItem.matchUrl || matchItem.officialActaUrl || '').trim() || undefined;
          const res = await fetchFcfActaRobust({
            codActa: matchItem.codActa ? String(matchItem.codActa) : undefined,
            matchUrl: rawUrl,
            officialActaUrl: matchItem.officialActaUrl ? String(matchItem.officialActaUrl) : undefined,
            grupId: matchItem.codGrupo !== undefined && matchItem.codGrupo !== null ? String(matchItem.codGrupo) : '0',
            clubId: itemClubId ? String(itemClubId) : undefined,
            teamCode: matchItem.teamCode ? String(matchItem.teamCode) : undefined,
            force: false,
            timeoutMs: 26000
          });
          if (res.ok && res.data) {
            importCircuitHits = 0;
            const resolvedCod = String(res.data?.acta?.CODACTA || res.data?.CODACTA || '').trim();
            const keysToStore = [
              matchItem.codActa ? String(matchItem.codActa).trim() : '',
              resolvedCod,
              rawUrl || '',
              matchItem.officialActaUrl ? String(matchItem.officialActaUrl).trim() : ''
            ].filter(Boolean);
            for (const k of keysToStore) {
              matchActasMap.set(k, res.data);
            }
          } else {
            if (res.circuitOpen) importCircuitHits++;
            else importCircuitHits = 0;
            return { throttled: res.retryable, circuitOpen: res.circuitOpen, retryAfterMs: res.retryAfterMs };
          }
        } catch (e) {
          console.warn(`Error fetching acta ${matchItem.codActa}:`, e);
        }
      },
      2,
      160,
      () => importCircuitHits >= 4
    );
  }

  // Process all matches
  for (const matchItem of matches) {
    const myTeam = resolveClubTeamForMatch(matchItem);
    const comp = getOrCreateCompetitionForMatch(myTeam, matchItem);

    // Determine home vs away
    const homeRaw = (matchItem.homeTeam || '').trim();
    const awayRaw = (matchItem.awayTeam || '').trim();

    const isHome = matchItem.isHome !== undefined 
      ? Boolean(matchItem.isHome) 
      : (homeRaw ? (isSafeTeamMatch(homeRaw, myTeam.name) || (isClubTokenMatch(homeRaw, myTeam.name) && !isClubTokenMatch(awayRaw, myTeam.name)) || (isRipollClubName(homeRaw) && !isRipollClubName(awayRaw))) : true);

    const rivalRaw = isHome ? (awayRaw || 'Rival') : (homeRaw || 'Rival');
    const rivalTeam = resolveOrCreateRivalTeam(rivalRaw, myTeam.category || 'Senior', myTeam.division, String(myTeam.season || '2026-2027'));

    const teamAId = isHome ? myTeam.id : rivalTeam.id;
    const teamBId = isHome ? rivalTeam.id : myTeam.id;
    const teamAName = isHome ? myTeam.name : rivalTeam.name;
    const teamBName = isHome ? rivalTeam.name : myTeam.name;

    // Ensure rival is listed in participatingTeamIds of competition
    if (comp.participatingTeamIds && !comp.participatingTeamIds.includes(rivalTeam.id)) {
      comp.participatingTeamIds.push(rivalTeam.id);
      if (!newCompsCreated.some(nc => nc.id === comp.id) && !compsUpdated.some(cu => cu.id === comp.id)) {
        compsUpdated.push(comp);
      }
    }

    // Use pre-fetched acta data (support both numeric codActa and URL-only matches)
    const rawItemUrl = String(matchItem.matchUrl || matchItem.officialActaUrl || '').trim();
    const actaData =
      (matchItem.codActa ? matchActasMap.get(String(matchItem.codActa).trim()) : null) ||
      (rawItemUrl ? matchActasMap.get(rawItemUrl) : null) ||
      (matchItem.officialActaUrl ? matchActasMap.get(String(matchItem.officialActaUrl).trim()) : null) ||
      null;
    const pInfo = actaData?.partido || actaData?.acta || actaData || {};
    const resolvedItemCodActa = String(matchItem.codActa || pInfo.CODACTA || actaData?.CODACTA || '').trim() || undefined;

    // Parse score thoroughly (support all FCF variations, acta payload, and formatted result strings)
    let sA = matchItem.homeScore ?? matchItem.scoreA ?? matchItem.goles_casa ?? matchItem.GOLES_CASA ?? pInfo.GOLES_CASA ?? actaData?.equipo_local?.GOLES;
    let sB = matchItem.awayScore ?? matchItem.scoreB ?? matchItem.goles_fuera ?? matchItem.GOLES_FUERA ?? pInfo.GOLES_FUERA ?? actaData?.equipo_visitante?.GOLES;

    if ((sA === undefined || sA === null || sA === '') && (matchItem.result || matchItem.resultado || matchItem.resultat)) {
      const mRes = String(matchItem.result || matchItem.resultado || matchItem.resultat).match(/(\d+)\s*[-–—:]\s*(\d+)/);
      if (mRes) {
        sA = mRes[1];
        sB = mRes[2];
      }
    }

    const isFriendly = Boolean(
      matchItem.isFriendly || 
      !matchItem.codGrupo || 
      matchItem.codGrupo === '0' || 
      matchItem.jornada === '0' || 
      (matchItem.competition && /amisto|torne|amistós/i.test(matchItem.competition))
    );
    const isCup = Boolean(matchItem.isCup || (matchItem.competition && /copa|trofeu/i.test(matchItem.competition)));

    const roundNumber = (!isFriendly && !isCup && matchItem.jornada) ? Number(matchItem.jornada) : undefined;

    const hasScores = (sA !== undefined && sA !== null && sA !== '' && !isNaN(Number(sA))) &&
                      (sB !== undefined && sB !== null && sB !== '' && !isNaN(Number(sB)));
    const numA = hasScores ? Number(sA) : undefined;
    const numB = hasScores ? Number(sB) : undefined;

    const normDate = normalizeMatchDate(matchItem.date || pInfo.FECHA);

    const isPostponed = Boolean(
      matchItem.isPostponed ||
      matchItem.status === 'POSTPONED' ||
      String(matchItem.ESTADO ?? pInfo.ESTADO) === '3' ||
      String(matchItem.APLAZADO ?? pInfo.APLAZADO) === '1'
    );
    const isFinished = !isPostponed && (
      hasScores ||
      (matchItem.status === 'FINISHED' && hasScores) ||
      (matchItem.isClosed === true && hasScores) ||
      (String(matchItem.CERRADA ?? pInfo.CERRADA) === '1' && hasScores) ||
      (String(matchItem.ESTADO ?? pInfo.ESTADO) === '1' && hasScores)
    );
    const status = isPostponed ? 'POSTPONED' : (isFinished ? 'FINISHED' : 'SCHEDULED');

    const timeStr = matchItem.time || pInfo.HORA || (typeof matchItem.date === 'string' && matchItem.date.includes(':') ? matchItem.date.match(/\b([01]?\d|2[0-3]):([0-5]\d)\b/)?.[0] : '');

    const isIdUsedByOtherComp = matchItem.codActa && currentHistory.some(h => (h.id === matchItem.codActa || h.id === `match_${matchItem.codActa}`) && h.competitionId !== comp.id);
    const matchId = matchItem.codActa 
      ? (isIdUsedByOtherComp ? `match_${comp.id}_${matchItem.codActa}` : `match_${matchItem.codActa}`)
      : ('m_' + Math.random().toString(36).substr(2, 9));

    const eventType: MatchEventType = isCup ? 'CAMPEONATO' : (isFriendly ? 'AMISTOSO' : (comp.fcfGrupId ? 'LIGA' : 'OTRO'));
    const eventTitle = isCup
      ? (matchItem.competition || 'Copa Girona FCF')
      : (isFriendly 
          ? ((matchItem.competition && /torne/i.test(matchItem.competition)) ? 'Torneo' : (matchItem.competition || 'Partido Amistoso'))
          : (roundNumber ? `Jornada ${roundNumber}` : 'Jornada'));

    // Detect inverted orientation between matchItem (teamA/teamB) and fetched actaData
    const actaHomeCode = String(actaData?.CODEQUIPO_CASA || actaData?.equipo_local?.CODEQUIPO || '').trim();
    const actaAwayCode = String(actaData?.CODEQUIPO_FUERA || actaData?.equipo_visitante?.CODEQUIPO || '').trim();
    const actaHomeClub = String(actaData?.CODCLUB_CASA || actaData?.equipo_local?.CODCLUB || '').trim();
    const actaAwayClub = String(actaData?.CODCLUB_FUERA || actaData?.equipo_visitante?.CODCLUB || '').trim();
    const actaHomeName = String(actaData?.equipo_local?.NOMBRE_EQUIPO || actaData?.equipo_local?.nombre || '').trim();
    const actaAwayName = String(actaData?.equipo_visitante?.NOMBRE_EQUIPO || actaData?.equipo_visitante?.nombre || '').trim();
    const myTeamCode = String(myTeam.fcfTeamId || myTeam.codequipo || '').trim();
    const matchHomeExpectedCode = isHome ? myTeamCode : String(rivalTeam.fcfTeamId || rivalTeam.codequipo || '').trim();
    const matchAwayExpectedCode = isHome ? String(rivalTeam.fcfTeamId || rivalTeam.codequipo || '').trim() : myTeamCode;
    const isActaInverted = Boolean(
      (actaHomeCode && actaAwayCode && (
        (matchHomeExpectedCode && matchAwayExpectedCode && matchHomeExpectedCode === actaAwayCode && matchAwayExpectedCode === actaHomeCode) ||
        (matchHomeExpectedCode && !matchAwayExpectedCode && matchHomeExpectedCode === actaAwayCode) ||
        (!matchHomeExpectedCode && matchAwayExpectedCode && matchAwayExpectedCode === actaHomeCode)
      )) ||
      (!actaHomeCode && !actaAwayCode && actaHomeName && actaAwayName && (
        (isHome && isClubTokenMatch(actaAwayName, myTeam.name) && !isClubTokenMatch(actaHomeName, myTeam.name)) ||
        (!isHome && isClubTokenMatch(actaHomeName, myTeam.name) && !isClubTokenMatch(actaAwayName, myTeam.name))
      ))
    );

    const rawLocalGoalsArr = Array.isArray(actaData?.goles_equipo_local) ? actaData.goles_equipo_local : [];
    const rawAwayGoalsArr = Array.isArray(actaData?.goles_equipo_visitante) ? actaData.goles_equipo_visitante : [];
    const hasSideGoals = rawLocalGoalsArr.length > 0 || rawAwayGoalsArr.length > 0;
    const rawLocalCardsArr = Array.isArray(actaData?.tarjetas_equipo_local) ? actaData.tarjetas_equipo_local : [];
    const rawAwayCardsArr = Array.isArray(actaData?.tarjetas_equipo_visitante) ? actaData.tarjetas_equipo_visitante : [];
    const hasSideCards = rawLocalCardsArr.length > 0 || rawAwayCardsArr.length > 0;

    const rawLocalGoalsForMatch = hasSideGoals
      ? (isActaInverted ? rawAwayGoalsArr : rawLocalGoalsArr)
      : (Array.isArray(actaData?.goles)
          ? actaData.goles.filter((g: any) => {
              const wasAway = g.equipo === 'visitante' || g.equipo === '2' || g.team === 'away' || g.isHome === false;
              return isActaInverted ? wasAway : !wasAway;
            })
          : []);
    const rawAwayGoalsForMatch = hasSideGoals
      ? (isActaInverted ? rawLocalGoalsArr : rawAwayGoalsArr)
      : (Array.isArray(actaData?.goles)
          ? actaData.goles.filter((g: any) => {
              const wasAway = g.equipo === 'visitante' || g.equipo === '2' || g.team === 'away' || g.isHome === false;
              return isActaInverted ? !wasAway : wasAway;
            })
          : []);

    const actaEvents: any[] = [];
    const officialGoalsList: any[] = [];
    const officialCardsList: any[] = [];
    if (actaData && isFinished) {
      for (const g of rawLocalGoalsForMatch) {
        const min = parseInt(g.minuto || '0') || 0;
        const pName = (g.nombre_jugador || g.jugador || g.playerName || '').trim();
        actaEvents.push({
          id: `ev_g_${matchId}_${Math.random().toString(36).substr(2, 6)}`,
          matchId,
          type: 'GOAL',
          playerId: String(g.id_jugador || ''),
          playerName: pName,
          dorsal: g.dorsal ? String(g.dorsal) : undefined,
          minute: min,
          period: min > 20 ? 2 : 1,
          timestamp: min * 60,
          teamSide: 'local',
          teamId: teamAId
        });
        officialGoalsList.push({
          minute: min,
          player: pName,
          playerName: pName,
          dorsal: g.dorsal ? String(g.dorsal) : '',
          team: 'home',
          isHome: true,
          teamSide: 'local',
          teamId: teamAId,
          tipoGol: g.tipo_gol === '101' ? 'Propia puerta' : (g.tipo_gol === '102' ? 'Penalti' : 'Gol')
        });
      }
      for (const g of rawAwayGoalsForMatch) {
        const min = parseInt(g.minuto || '0') || 0;
        const pName = (g.nombre_jugador || g.jugador || g.playerName || '').trim();
        actaEvents.push({
          id: `ev_g_${matchId}_${Math.random().toString(36).substr(2, 6)}`,
          matchId,
          type: 'GOAL',
          playerId: String(g.id_jugador || ''),
          playerName: pName,
          dorsal: g.dorsal ? String(g.dorsal) : undefined,
          minute: min,
          period: min > 20 ? 2 : 1,
          timestamp: min * 60,
          teamSide: 'away',
          teamId: teamBId
        });
        officialGoalsList.push({
          minute: min,
          player: pName,
          playerName: pName,
          dorsal: g.dorsal ? String(g.dorsal) : '',
          team: 'away',
          isHome: false,
          teamSide: 'away',
          teamId: teamBId,
          tipoGol: g.tipo_gol === '101' ? 'Propia puerta' : (g.tipo_gol === '102' ? 'Penalti' : 'Gol')
        });
      }

      const localCardsRaw = hasSideCards
        ? (isActaInverted ? rawAwayCardsArr : rawLocalCardsArr)
        : (Array.isArray(actaData.tarjetas)
            ? actaData.tarjetas.filter((c: any) => {
                const wasAway = c.equipo === 'visitante' || c.equipo === '2' || c.team === 'away' || c.isHome === false;
                return isActaInverted ? wasAway : !wasAway;
              })
            : []);
      const awayCardsRaw = hasSideCards
        ? (isActaInverted ? rawLocalCardsArr : rawAwayCardsArr)
        : (Array.isArray(actaData.tarjetas)
            ? actaData.tarjetas.filter((c: any) => {
                const wasAway = c.equipo === 'visitante' || c.equipo === '2' || c.team === 'away' || c.isHome === false;
                return isActaInverted ? !wasAway : wasAway;
              })
            : []);

      const seenAuditCards = new Set<string>();
      const pushAuditSideCards = (cardsArr: any[], isHomeSide: boolean) => {
        for (const c of cardsArr) {
          const min = parseInt(c.minuto || c.minut || '0') || 0;
          const pName = (c.nombre_jugador || c.jugador || c.playerName || '').trim();
          const isRed = c.cardType === 'RED' || c.tipo_tarjeta === '101' || c.tipo_tarjeta === '102' || c.segunda_amarilla === '1' || /roja|vermell|red/i.test(c.tarjeta || '');
          const pNorm = pName.replace(/\s*\([^)]*\)\s*$/, '').toLowerCase().replace(/[^a-z0-9]/g, '');
          const dedupKey = `${min}_${isHomeSide ? 'h' : 'a'}_${c.id_jugador || c.id || c.dorsal || pNorm}_${isRed ? 'r' : 'y'}`;
          if (seenAuditCards.has(dedupKey)) continue;
          seenAuditCards.add(dedupKey);
          actaEvents.push({
            id: `ev_c_${matchId}_${Math.random().toString(36).substr(2, 6)}`,
            matchId,
            type: isRed ? 'RED_CARD' : 'YELLOW_CARD',
            playerId: String(c.id_jugador || c.id || ''),
            playerName: pName,
            dorsal: c.dorsal ? String(c.dorsal) : undefined,
            minute: min,
            period: min > 20 ? 2 : 1,
            timestamp: min * 60,
            teamSide: isHomeSide ? 'local' : 'away',
            teamId: isHomeSide ? teamAId : teamBId,
            notes: c.motivo || c.tarjeta || undefined
          });
          officialCardsList.push({
            minute: min,
            player: pName,
            playerName: pName,
            dorsal: c.dorsal ? String(c.dorsal) : '',
            team: isHomeSide ? 'home' : 'away',
            isHome: isHomeSide,
            teamSide: isHomeSide ? 'local' : 'away',
            teamId: isHomeSide ? teamAId : teamBId,
            isRed,
            type: isRed ? 'RED' : 'YELLOW',
            reason: c.motivo || '',
            motivo: c.motivo || ''
          });
        }
      };
      pushAuditSideCards(localCardsRaw, true);
      pushAuditSideCards(awayCardsRaw, false);
    }

    const rawLocActaRoster = Array.isArray(actaData?.jugadores_equipo_local) ? actaData.jugadores_equipo_local : [];
    const rawAwayActaRoster = Array.isArray(actaData?.jugadores_equipo_visitante) ? actaData.jugadores_equipo_visitante : [];
    const localActaRoster = isActaInverted ? rawAwayActaRoster : rawLocActaRoster;
    const awayActaRoster = isActaInverted ? rawLocActaRoster : rawAwayActaRoster;
    const rawLocActaStaff = Array.isArray(actaData?.tecnicos_equipo_local) ? actaData.tecnicos_equipo_local : [];
    const rawAwayActaStaff = Array.isArray(actaData?.tecnicos_equipo_visitante) ? actaData.tecnicos_equipo_visitante : [];
    const localActaStaff = isActaInverted ? rawAwayActaStaff : rawLocActaStaff;
    const awayActaStaff = isActaInverted ? rawLocActaStaff : rawAwayActaStaff;

    const resolvedOfficialUrl = actaData?.officialActaUrl ||
      matchItem.officialActaUrl ||
      (matchItem.matchUrl
        ? (/^https?:\/\//i.test(String(matchItem.matchUrl).trim())
            ? String(matchItem.matchUrl).trim()
            : `https://www.fcf.cat/ca${String(matchItem.matchUrl).startsWith('/') ? '' : '/'}${matchItem.matchUrl}`)
        : undefined) ||
      (resolvedItemCodActa ? `https://www.fcf.cat/ca/competicio/acta/${resolvedItemCodActa}` : undefined);

    const refereeStr = Array.isArray(actaData?.arbitros)
      ? actaData.arbitros.map((a: any) => a.nombre_arbitro || a.nombre || '').filter(Boolean).join(' / ')
      : (matchItem.referee || '');

    // Prefer official acta CAMPO over potentially stale/generic listing venue
    const officialVenue = String(pInfo.CAMPO || actaData?.CAMPO || matchItem.venue || '').trim();

    const formattedMatch: Match = {
      id: matchId,
      teamAId,
      teamBId,
      teamAName,
      teamBName,
      scoreA: numA,
      scoreB: numB,
      status,
      duration: 0,
      globalDuration: 0,
      events: actaEvents,
      lineupA: localActaRoster.map((p: any) => String(p.id || p.id_jugador || p.nombre || '')).filter(Boolean),
      lineupB: awayActaRoster.map((p: any) => String(p.id || p.id_jugador || p.nombre || '')).filter(Boolean),
      initialLineupA: localActaRoster.some((p: any) => p.titular === 1 || p.titular === '1') ? localActaRoster.filter((p: any) => p.titular === 1 || p.titular === '1').map((p: any) => String(p.id || p.id_jugador || p.nombre || '')).filter(Boolean) : undefined,
      initialLineupB: awayActaRoster.some((p: any) => p.titular === 1 || p.titular === '1') ? awayActaRoster.filter((p: any) => p.titular === 1 || p.titular === '1').map((p: any) => String(p.id || p.id_jugador || p.nombre || '')).filter(Boolean) : undefined,
      ...(localActaRoster.length > 0 ? {
        lineupDetailsA: localActaRoster.map((p: any) => ({
          id: String(p.id || p.id_jugador || p.nombre || ''),
          name: p.nombre || p.name || '',
          dorsal: p.dorsal ? String(p.dorsal) : '',
          isGoalkeeper: p.portero === 1 || p.portero === '1',
          isStarter: p.titular === 1 || p.titular === '1',
          isCaptain: p.capitan === 1 || p.capitan === '1'
        }))
      } : {}),
      ...(awayActaRoster.length > 0 ? {
        lineupDetailsB: awayActaRoster.map((p: any) => ({
          id: String(p.id || p.id_jugador || p.nombre || ''),
          name: p.nombre || p.name || '',
          dorsal: p.dorsal ? String(p.dorsal) : '',
          isGoalkeeper: p.portero === 1 || p.portero === '1',
          isStarter: p.titular === 1 || p.titular === '1',
          isCaptain: p.capitan === 1 || p.capitan === '1'
        }))
      } : {}),
      currentPeriod: 2,
      date: normDate,
      time: timeStr || '',
      location: officialVenue,
      referee: refereeStr,
      eventType,
      eventTitle,
      competitionId: comp.id,
      competitionCategory: comp.category || myTeam.category,
      isMyTeamLocal: isHome,
      userId: currentUser || 'offline',
      jornada: roundNumber,
      venue: officialVenue || undefined,
      codActa: resolvedItemCodActa,
      ...(matchItem.matchUrl || actaData?.MATCH_URL ? { matchUrl: matchItem.matchUrl || actaData?.MATCH_URL } : {}),
      fcfOfficialData: {
        officialScoreA: numA,
        officialScoreB: numB,
        ...(officialVenue ? { CAMPO: officialVenue } : {}),
        ...(actaHomeCode || actaAwayCode ? {
          CODEQUIPO_CASA: isActaInverted ? actaAwayCode : actaHomeCode,
          CODEQUIPO_FUERA: isActaInverted ? actaHomeCode : actaAwayCode
        } : {}),
        ...(actaHomeClub || actaAwayClub ? {
          CODCLUB_CASA: isActaInverted ? actaAwayClub : actaHomeClub,
          CODCLUB_FUERA: isActaInverted ? actaHomeClub : actaAwayClub
        } : {}),
        ...(actaData?.equipo_local || actaData?.equipo_visitante ? {
          equipo_local: isActaInverted ? actaData?.equipo_visitante : actaData?.equipo_local,
          equipo_visitante: isActaInverted ? actaData?.equipo_local : actaData?.equipo_visitante
        } : {}),
        ...(rawLocalGoalsForMatch.length > 0 || rawAwayGoalsForMatch.length > 0 ? {
          goles_equipo_local: rawLocalGoalsForMatch,
          goles_equipo_visitante: rawAwayGoalsForMatch
        } : {}),
        officialGoals: officialGoalsList.length > 0 ? officialGoalsList : undefined,
        officialCards: officialCardsList.length > 0 ? officialCardsList : (actaData ? [] : undefined),
        officialReferees: refereeStr,
        officialActaUrl: resolvedOfficialUrl,
        jugadores_equipo_local: localActaRoster.length > 0 ? localActaRoster : undefined,
        jugadores_equipo_visitante: awayActaRoster.length > 0 ? awayActaRoster : undefined,
        tecnicos_equipo_local: actaData ? localActaStaff : undefined,
        tecnicos_equipo_visitante: actaData ? awayActaStaff : undefined,
        fcfSyncedAt: Date.now()
      } as any
    };

    // Deduplication check against currentHistory
    const existingIdx = currentHistory.findIndex(h => {
      const isSameComp = h.competitionId === comp.id || !h.competitionId;
      if (!isSameComp) return false;

      if (matchItem.codActa && h.codActa && String(matchItem.codActa) === String(h.codActa)) return true;
      if (h.id === matchId || (matchItem.codActa && h.id === String(matchItem.codActa))) return true;
      const matchesDate = h.date && normDate && h.date === normDate;
      const matchesTeams = (h.teamAId === teamAId && h.teamBId === teamBId) || (h.teamAId === teamBId && h.teamBId === teamAId);
      return matchesDate && matchesTeams;
    });

    if (existingIdx === -1) {
      currentHistory.push(formattedMatch);
      toSave.push(formattedMatch);
      importedCount++;
    } else {
      const existing = currentHistory[existingIdx];
      const finalScoreA = numA !== undefined ? numA : existing.scoreA;
      const finalScoreB = numB !== undefined ? numB : existing.scoreB;
      const finalStatus = (finalScoreA !== undefined && finalScoreB !== undefined) ? 'FINISHED' : (status !== 'SCHEDULED' ? status : existing.status);

      const scoreChanged = finalScoreA !== existing.scoreA || finalScoreB !== existing.scoreB;
      const statusChanged = finalStatus !== existing.status;
      const venueChanged = formattedMatch.venue && existing.venue !== formattedMatch.venue;
      const timeChanged = timeStr && existing.time !== timeStr;
      const teamChanged = existing.teamAId === 'unknown' || existing.teamBId === 'unknown';
      const existingGoalEvents = (existing.events || []).filter(e => e.type === 'GOAL');
      const existingGoalsArePlaceholder = existingGoalEvents.length > 0 && existingGoalEvents.every(g => !g.playerName || /^gol(\s+(local|visitante))?$/i.test(g.playerName.trim()));
      const formattedGoalEvents = formattedMatch.events.filter(e => e.type === 'GOAL');
      const existingCardEventsAudit = (existing.events || []).filter(e => e.type === 'YELLOW_CARD' || e.type === 'RED_CARD');
      const formattedCardEventsAudit = formattedMatch.events.filter(e => e.type === 'YELLOW_CARD' || e.type === 'RED_CARD');
      const cardsReconciled = !existing.hasLiveStatsRecorded && formattedCardEventsAudit.length > 0 && existingCardEventsAudit.length !== formattedCardEventsAudit.length;
      const eventsPopulated = formattedMatch.events.length > 0 && (
        !existing.events ||
        existing.events.length === 0 ||
        cardsReconciled ||
        (!existing.hasLiveStatsRecorded && formattedGoalEvents.length > 0 && (existingGoalEvents.length < formattedGoalEvents.length || existingGoalsArePlaceholder))
      );
      const rostersPopulated = (localActaRoster.length > 0 && !(existing.fcfOfficialData?.jugadores_equipo_local?.length)) ||
                               (awayActaRoster.length > 0 && !(existing.fcfOfficialData?.jugadores_equipo_visitante?.length));
      const staffPopulated = Array.isArray(actaData?.tecnicos_equipo_local) && !Array.isArray(existing.fcfOfficialData?.tecnicos_equipo_local);
      const refereePopulated = Boolean(refereeStr && (!existing.referee || existing.referee.trim() === ''));
      const existingOffGoals = existing.fcfOfficialData?.officialGoals || [];
      const officialGoalsPopulated = Boolean(
        officialGoalsList.length > 0 &&
        (existingOffGoals.length < officialGoalsList.length || existingOffGoals.every((g: any) => !g.playerName && !g.player))
      );
      const existingOffCardsAudit = existing.fcfOfficialData?.officialCards || [];
      const officialCardsPopulated = Boolean(officialCardsList.length > 0 && (existingOffCardsAudit.length === 0 || existingOffCardsAudit.length !== officialCardsList.length));
      const urlUpgraded = Boolean(resolvedOfficialUrl && resolvedOfficialUrl.includes('/partit/') && (!existing.fcfOfficialData?.officialActaUrl || !existing.fcfOfficialData.officialActaUrl.includes('/partit/')));

      if (scoreChanged || statusChanged || venueChanged || timeChanged || teamChanged || eventsPopulated || rostersPopulated || staffPopulated || refereePopulated || officialGoalsPopulated || officialCardsPopulated || urlUpgraded) {
        let mergedEvList = (!existing.events || existing.events.length === 0)
          ? formattedMatch.events
          : existing.events;
        if (existing.events && existing.events.length > 0) {
          if (!existing.hasLiveStatsRecorded && formattedGoalEvents.length > 0 && (existingGoalEvents.length < formattedGoalEvents.length || existingGoalsArePlaceholder)) {
            mergedEvList = [...mergedEvList.filter(e => e.type !== 'GOAL'), ...formattedGoalEvents];
          }
          if (cardsReconciled) {
            mergedEvList = [...mergedEvList.filter(e => e.type !== 'YELLOW_CARD' && e.type !== 'RED_CARD'), ...formattedCardEventsAudit];
          }
        }
        currentHistory[existingIdx] = {
          ...existing,
          ...formattedMatch,
          id: existing.id,
          teamAId: existing.teamAId !== 'unknown' ? existing.teamAId : teamAId,
          teamBId: existing.teamBId !== 'unknown' ? existing.teamBId : teamBId,
          teamAName: existing.teamAName || teamAName,
          teamBName: existing.teamBName || teamBName,
          scoreA: finalScoreA,
          scoreB: finalScoreB,
          status: finalStatus,
          referee: refereeStr || existing.referee,
          events: mergedEvList,
          lineupA: (existing.lineupA && existing.lineupA.length > 0) ? existing.lineupA : formattedMatch.lineupA,
          lineupB: (existing.lineupB && existing.lineupB.length > 0) ? existing.lineupB : formattedMatch.lineupB,
          initialLineupA: existing.initialLineupA || formattedMatch.initialLineupA,
          initialLineupB: existing.initialLineupB || formattedMatch.initialLineupB,
          ...(((existing as any).lineupDetailsA?.length) ? { lineupDetailsA: (existing as any).lineupDetailsA } : ((formattedMatch as any).lineupDetailsA ? { lineupDetailsA: (formattedMatch as any).lineupDetailsA } : {})),
          ...(((existing as any).lineupDetailsB?.length) ? { lineupDetailsB: (existing as any).lineupDetailsB } : ((formattedMatch as any).lineupDetailsB ? { lineupDetailsB: (formattedMatch as any).lineupDetailsB } : {})),
          fcfOfficialData: {
            ...(existing.fcfOfficialData || {}),
            ...(formattedMatch.fcfOfficialData || {}),
            officialReferees: refereeStr || existing.fcfOfficialData?.officialReferees,
            officialGoals: (officialGoalsPopulated || (formattedMatch.fcfOfficialData?.officialGoals?.length && !existing.fcfOfficialData?.officialGoals?.length)) ? formattedMatch.fcfOfficialData!.officialGoals : existing.fcfOfficialData?.officialGoals,
            officialCards: (formattedMatch.fcfOfficialData?.officialCards?.length ? formattedMatch.fcfOfficialData.officialCards : existing.fcfOfficialData?.officialCards),
            jugadores_equipo_local: (localActaRoster.length > 0 ? localActaRoster : existing.fcfOfficialData?.jugadores_equipo_local),
            jugadores_equipo_visitante: (awayActaRoster.length > 0 ? awayActaRoster : existing.fcfOfficialData?.jugadores_equipo_visitante),
            tecnicos_equipo_local: (Array.isArray(formattedMatch.fcfOfficialData?.tecnicos_equipo_local) ? formattedMatch.fcfOfficialData.tecnicos_equipo_local : existing.fcfOfficialData?.tecnicos_equipo_local),
            tecnicos_equipo_visitante: (Array.isArray(formattedMatch.fcfOfficialData?.tecnicos_equipo_visitante) ? formattedMatch.fcfOfficialData.tecnicos_equipo_visitante : existing.fcfOfficialData?.tecnicos_equipo_visitante),
            officialActaUrl: resolvedOfficialUrl || existing.fcfOfficialData?.officialActaUrl
          }
        };
        toSave.push(currentHistory[existingIdx]);
        updatedCount++;
      }
    }
  }

  // Persist all data in batch to IndexedDB/LocalStorage once (unrecord restored official IDs)
  toSave.forEach(m => { if (m?.id) unrecordDeletedEntity('matches', m.id); });
  newTeamsCreated.forEach(t => { if (t?.id) unrecordDeletedEntity('teams', t.id); });
  await Promise.all([
    newTeamsCreated.length > 0 ? localDataService.saveAll('teams', newTeamsCreated) : Promise.resolve(),
    (newCompsCreated.length > 0 || compsUpdated.length > 0) ? localDataService.saveAll('competitions', [...newCompsCreated, ...compsUpdated]) : Promise.resolve(),
    toSave.length > 0 ? localDataService.saveAll('matches', toSave) : Promise.resolve()
  ]);

  // Update React states once at the end
  if (newTeamsCreated.length > 0) {
    setTeams(prev => {
      const map = new Map<string, Team>();
      prev.forEach(t => map.set(t.id, t));
      newTeamsCreated.forEach(t => map.set(t.id, t));
      return Array.from(map.values());
    });
  }

  if (newCompsCreated.length > 0 || compsUpdated.length > 0) {
    setCompetitions(prev => {
      const map = new Map<string, Competition>();
      prev.forEach(c => map.set(c.id, c));
      newCompsCreated.forEach(c => map.set(c.id, c));
      compsUpdated.forEach(c => map.set(c.id, c));
      return Array.from(map.values());
    });
  }

  if (toSave.length > 0) {
    setHistory(prev => {
      const map = new Map<string, Match>();
      prev.forEach(m => map.set(m.id, m));
      toSave.forEach(m => map.set(m.id, m));
      return Array.from(map.values());
    });

    // Automatically recover missing players confirmed in imported official match actas into club team rosters
    try {
      const [dbPl, dbTm, dbCp] = await Promise.all([
        localDataService.getAll<Player>('players').catch(() => [] as Player[]),
        localDataService.getAll<Team>('teams').catch(() => [] as Team[]),
        localDataService.getAll<Competition>('competitions').catch(() => [] as Competition[])
      ]);
      const plMap = new Map<string, Player>();
      if (Array.isArray(dbPl) && dbPl.length > 0) {
        dbPl.forEach(p => { if (p?.id) plMap.set(p.id, p); });
      } else {
        players.forEach(p => { if (p?.id) plMap.set(p.id, p); });
      }
      const tmMap = new Map<string, Team>();
      (Array.isArray(dbTm) ? dbTm : []).forEach(t => { if (t?.id) tmMap.set(t.id, t); });
      newTeamsCreated.forEach(t => { if (t?.id) tmMap.set(t.id, t); });
      const cpMap = new Map<string, Competition>();
      (Array.isArray(dbCp) ? dbCp : []).forEach(c => { if (c?.id) cpMap.set(c.id, c); });
      [...newCompsCreated, ...compsUpdated].forEach(c => { if (c?.id) cpMap.set(c.id, c); });

      const actaSync = syncMissingActaPlayersIntoRosters({
        teams: Array.from(tmMap.values()),
        players: Array.from(plMap.values()),
        matches: toSave,
        competitions: Array.from(cpMap.values()),
        clubProfile,
        createAvatar: generatePlayerAvatarPng
      });
      if (actaSync.changedPlayers.length > 0) {
        await saveAllData('players', actaSync.changedPlayers);
      }
    } catch {}
  }

  if (!options?.silentToast) {
    if (importedCount > 0 || updatedCount > 0) {
      const teamCatCount = new Set(toSave.map(m => m.competitionCategory)).size;
      const message = `¡${importedCount} partidos oficiales y amistosos importados y ${updatedCount} actualizados (${teamCatCount} categorías)!`;
      setToast({ message, type: 'success' });
    } else {
      setToast({ 
        message: 'Todos los partidos oficiales y amistosos ya estaban actualizados en sus respectivas categorías.', 
        type: 'info' 
      });
    }
  }
};

export const executeAssignPlayerToAuditTeam = async (params: FcfCompetitionSyncParams, player: any, targetTeam: any) => {
const { teams, players, clubProfile, saveData, setTeams, setPlayers, setToast } = params;
  try {
    const targetSeason = String(targetTeam.seasonYear || '2026-2027').trim();
    const targetSeasonSlug = targetSeason.replace(/[^a-zA-Z0-9]/g, '_');

    // Find matching local team strictly within targetSeason or create it
    let localTeam = teams.find(t => {
      if (String(t.season || '2026-2027').trim() !== targetSeason) return false;
      const targetCode = String(targetTeam.codequipo || '').trim();
      const tCode = String(t.fcfTeamId || t.codequipo || '').trim();
      if (targetCode && tCode) {
        return targetCode === tCode;
      }
      if (targetCode && !tCode) {
        return false;
      }
      const tName = (t.name || '').trim().toLowerCase();
      const targetName = (targetTeam.nombre_equipo || '').trim().toLowerCase();
      return tName === targetName && Boolean((t as any).isFemenino) === Boolean(targetTeam.isFemenino);
    });

    if (!localTeam) {
      const teamId = targetTeam.codequipo
        ? `team_${targetTeam.codequipo}_${targetSeasonSlug}`
        : ('team_' + Math.random().toString(36).substr(2, 9));
      localTeam = {
        id: teamId,
        name: targetTeam.nombre_equipo || 'Equipo Club',
        category: toCanonicalTeamCategory(targetTeam.category || targetTeam.categoryShort || targetTeam.categoria_nombre || targetTeam.nombre_equipo),
        division: targetTeam.division_nombre || extractCompetitiveDivision(targetTeam.categoria_nombre) || '1a Divisió',
        letter: targetTeam.letra_equipo || targetTeam.letter || 'A',
        season: targetSeason,
        fcfTeamId: targetTeam.codequipo,
        fcfClubCode: clubProfile?.fcfClubCode || clubProfile?.fcfRealCode || '15788',
        logoUrl: formatFcfShieldUrl(targetTeam.nombre_equipo) || '',
        primaryColor: '#F59E0B',
        secondaryColor: '#000000',
        isRival: false
      };
      const newTeams = [...teams, localTeam];
      setTeams(newTeams);
      await localDataService.saveAll('teams', newTeams);
    }

    // Update player's teamId
    const updatedPlayers = players.map(p => {
      if (p.id === player.id || p.name.toLowerCase() === player.name.toLowerCase()) {
        return {
          ...p,
          teamId: localTeam!.id,
          category: localTeam!.category
        };
      }
      return p;
    });

    setPlayers(updatedPlayers);
    await localDataService.saveAll('players', updatedPlayers);

    setToast({
      message: `¡${player.name} asignado al equipo ${localTeam.name}!`,
      type: 'success'
    });
  } catch (e: any) {
    console.error('Error assigning player to audit team:', e);
    setToast({ message: 'Error al asignar jugador al equipo', type: 'error' });
  }
};

export const executeAssignStaffToAuditTeam = async (params: FcfCompetitionSyncParams, staff: any, targetTeam: any) => {
const { teams, clubProfile, isEditingTeam, saveData, setTeams, setTechnicalTeam } = params;
  try {
    const targetSeason = String(targetTeam.seasonYear || '2026-2027').trim();
    const targetSeasonSlug = targetSeason.replace(/[^a-zA-Z0-9]/g, '_');

    let localTeam = teams.find(t => {
      if (String(t.season || '2026-2027').trim() !== targetSeason) return false;
      const targetCode = String(targetTeam.codequipo || '').trim();
      const tCode = String(t.fcfTeamId || t.codequipo || '').trim();
      if (targetCode && tCode) {
        return targetCode === tCode;
      }
      if (targetCode && !tCode) {
        return false;
      }
      const tName = (t.name || '').trim().toLowerCase();
      const targetName = (targetTeam.nombre_equipo || '').trim().toLowerCase();
      return tName === targetName && Boolean((t as any).isFemenino) === Boolean(targetTeam.isFemenino);
    });

    const staffMember: TechnicalMember = {
      id: staff.id || ('staff_' + Math.random().toString(36).substr(2, 9)),
      name: (staff.name || staff.nombre || '').trim(),
      role: (staff.role || staff.cargo || staff.carrec || staff.tipo_nombre || 'Cuerpo Técnico').trim(),
      photoUrl: staff.photoUrl || ''
    };
    if (!staffMember.name) return;

    if (!localTeam) {
      const teamId = targetTeam.codequipo
        ? `team_${targetTeam.codequipo}_${targetSeasonSlug}`
        : ('team_' + Math.random().toString(36).substr(2, 9));
      localTeam = {
        id: teamId,
        name: targetTeam.nombre_equipo || 'Equipo Club',
        category: toCanonicalTeamCategory(targetTeam.category || targetTeam.categoryShort || targetTeam.categoria_nombre || targetTeam.nombre_equipo),
        division: targetTeam.division_nombre || extractCompetitiveDivision(targetTeam.categoria_nombre) || '1a Divisió',
        letter: targetTeam.letra_equipo || targetTeam.letter || 'A',
        season: targetSeason,
        fcfTeamId: targetTeam.codequipo,
        fcfClubCode: clubProfile?.fcfClubCode || clubProfile?.fcfRealCode || '15788',
        logoUrl: formatFcfShieldUrl(targetTeam.nombre_equipo) || '',
        primaryColor: '#F59E0B',
        secondaryColor: '#000000',
        isRival: false,
        technicalTeam: [staffMember]
      };
      const newTeams = [...teams, localTeam];
      setTeams(newTeams);
      await localDataService.saveAll('teams', newTeams);
    } else {
      const currentStaff = localTeam.technicalTeam || [];
      if (!currentStaff.some(m => m.name.toLowerCase() === staffMember.name.toLowerCase())) {
        const updatedStaff = [...currentStaff, staffMember];
        const updatedTeam = { ...localTeam, technicalTeam: updatedStaff };
        await saveData('teams', localTeam.id, updatedTeam);
        setTeams(prev => prev.map(t => t.id === localTeam!.id ? updatedTeam : t));
        if (isEditingTeam === localTeam.id) {
          setTechnicalTeam(updatedStaff);
        }
      }
    }

    if (isEditingTeam && (!localTeam || isEditingTeam === localTeam.id)) {
      setTechnicalTeam(prev => {
        if (!prev.some(m => m.name.toLowerCase() === staffMember.name.toLowerCase())) {
          return [...prev, staffMember];
        }
        return prev;
      });
    }
  } catch (e: any) {
    console.error('Error assigning staff to audit team:', e);
  }
};
