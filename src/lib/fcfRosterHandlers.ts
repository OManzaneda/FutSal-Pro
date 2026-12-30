import React from 'react';
import {
  Player,
  Team,
  Match,
  Competition,
  ClubProfile,
  TechnicalMember,
  normalizePlayerPosition,
  normalizeCategoryFromFcf,
  toCanonicalTeamCategory,
  doesTeamMatchCategory,
  extractCompetitionCategory,
  getNormalizedCategoryKey,
  getCleanClubName,
} from '../types';
import { ToastType } from '../components/Toast';
import type { FcfCompetitionSearchResult } from '../components/FcfSearchModal';
import { localDataService } from '../services/localDataService';
import { generatePlayerAvatarPng } from '../utils/crestCanvasGenerator';
import { normalizeMatchDate } from './utils';
import { applyOfficialActaToMatch } from './matchUtils';
import {
  getCompetitionSeason,
  resolveSeasonYearFromId,
  seasonYearToFcfTemporadaId,
} from './seasonUtils';
import {
  resolveTeamSeason,
  isFemaleTeam,
  hasExplicitPlayerGender,
  isTeamInMyClub,
} from './loanRules';
import {
  extractSafeJornadaNum,
  partitionExactDuplicateMatches,
  ExactDuplicateMatchCandidate,
  isValidCodActa,
  isSyntheticCodActa,
  extractFcfGrupIdFromComp,
} from './competitionSyncUtils';
import {
  fetchFcfActaRobust,
  runBatchedActaDownloads,
  extractMatchActaHints,
  matchNeedsActaHydration,
  didActaHydrationChangeMatch,
  partitionMatchesForActaHydration,
  sortMatchesNewestFirst,
} from './fcfActaFetch';
import {
  formatFcfShieldUrl,
  FCF_ALL_CATALAN_CLUBS,
} from './fcfLookup';
import { isRealFcfId, resolveValidFcfId } from './playerDeduplication';
import {
  resolveTeamKitsForEdit,
  normalizeAndSortFcfKits,
  arePlaceholderKits,
  mergeIncomingAndExistingKits,
} from './kitUtils';
import {
  extractOfficialActaPlayersForTeam,
  isPlayerConfirmedInOfficialActas,
  syncMissingActaPlayersIntoRosters,
} from './actaRosterSync';
import {
  generatePlayerDeduplicationKey,
  formatPlayerDisplayName,
  resolveBestDorsal,
  unifyAndDeduplicatePlayers,
  arePlayersMatchingByNameAndSurname,
  isRestTeamName,
  resolveCompetitionTerritoryAndStage,
  normalizeCategoryName,
  extractCompetitiveDivision,
  mergeTechnicalStaffPreservingPhotos,
  isRipollClubName,
  isClubTokenMatch,
  isSafeTeamMatch,
  extractTeamLetterSafe,
} from './teamDeduplication';

export interface FcfRosterHandlerParams {
  teams: Team[];
  players: Player[];
  competitions: Competition[];
  history: Match[];
  matchesForLists: Match[];
  clubProfile: ClubProfile | null;
  currentUser: string;
  isEditingTeam: string | null;
  backgroundActaSyncTokenRef: React.MutableRefObject<Record<string, number>>;
  saveData: (collectionName: string, id: string, data: any) => Promise<void>;
  saveAllData: (collectionName: string, dataArray: any[]) => Promise<void>;
  removeData: (collectionName: string, id: string) => Promise<void>;
  recordDeletedEntity: (collection: any, id: string) => void;
  unrecordDeletedEntity: (collection: any, id: string) => void;
  setTeams: React.Dispatch<React.SetStateAction<Team[]>>;
  setPlayers: React.Dispatch<React.SetStateAction<Player[]>>;
  setCompetitions: React.Dispatch<React.SetStateAction<Competition[]>>;
  setHistory: React.Dispatch<React.SetStateAction<Match[]>>;
  setTechnicalTeam: React.Dispatch<React.SetStateAction<TechnicalMember[]>>;
  setFcfInitialData: React.Dispatch<React.SetStateAction<any>>;
  setIsFcfSearchModalOpen: (open: boolean) => void;
  setIsFcfRostersModalOpen: (open: boolean) => void;
  setIsClubAuditModalOpen: (open: boolean) => void;
  setActiveCompetitionsPageTab: (tab: any) => void;
  setActiveTab: (tab: any) => void;
  setPendingCompDuplicatesConfirm: React.Dispatch<React.SetStateAction<{ competitionId?: string; competitionName: string; items: ExactDuplicateMatchCandidate[] } | null>>;
  setSelectedMatchForReport: React.Dispatch<React.SetStateAction<Match | null>>;
  setToast: (toast: { message: string; type: ToastType } | null) => void;
  handleManualUnifyTeams: () => Promise<void>;
  resolveRivalFcfIdentifiers: (
    teamName: string,
    providedData?: any,
    standings?: any[],
    matches?: any[],
    competitionKits?: any[]
  ) => any;
  normalizeTeamStr: (s: string) => string;
}

export const executeSelectFcfCompetitionFromSearch = (params: FcfRosterHandlerParams, comp: FcfCompetitionSearchResult) => {
const { setFcfInitialData, setIsFcfSearchModalOpen, setIsFcfRostersModalOpen } = params;
  setFcfInitialData({
    temporadaId: comp.temporadaId,
    competicioId: comp.competicioId,
    grupId: comp.grupId
  });
  setIsFcfSearchModalOpen(false);
  setIsFcfRostersModalOpen(true);
};

export const executeImportFcfRosterPlayers = async (
params: FcfRosterHandlerParams,
  teamName: string, 
  importedPlayers: Partial<Player>[], 
  category?: string, 
  venue?: string, 
  targetTeamId?: string,
  alias?: string,
  fcfClubId?: string,
  fcfClubCode?: string,
  fcfTeamId?: string,
  importedStaff?: any[],
  importedKits?: any[],
  seasonYear?: string,
  options?: { replaceStalePlayers?: boolean; suppressToast?: boolean }
) => {
const { teams, competitions, matchesForLists, players, clubProfile, isEditingTeam, saveData, saveAllData, removeData, setTeams, setTechnicalTeam, setToast } = params;
try {
    const resolvedCategory = normalizeCategoryFromFcf(category || '');
    const targetSeason = resolveSeasonYearFromId(seasonYear || '2026-2027');
    const targetLetter = extractTeamLetterSafe(teamName);
    const targetIsFem = Boolean(/femeni|femení|femenin|\bdona\b|\bdones\b|noies|femenina/i.test(`${teamName} ${resolvedCategory}`));

    const [storedTeams, storedComps, storedHistory, storedPlayers] = await Promise.all([
      localDataService.getAll<Team>('teams'),
      localDataService.getAll<Competition>('competitions'),
      localDataService.getAll<Match>('matches'),
      localDataService.getAll<Player>('players')
    ]);
    const latestTeams = storedTeams.length > 0 ? storedTeams : teams;
    const latestComps = storedComps.length > 0 ? storedComps : competitions;
    const latestHistory = storedHistory.length > 0 ? storedHistory : matchesForLists;
    // Prefer fresh IndexedDB players so deletions/updates from prior steps are never resurrected by stale React state
    const latestPlayers = storedPlayers.length > 0 ? storedPlayers : players;

    // Find or create team STRICTLY within the same season
    let targetTeam = targetTeamId ? latestTeams.find(t => t.id === targetTeamId) : null;
    const cid = fcfClubId || fcfClubCode;
    const tid = fcfTeamId;

    if (!targetTeam) {
      const seasonTeams = latestTeams.filter(t => resolveTeamSeason(t, latestComps, latestHistory) === targetSeason);

      const isCompatibleLetterAndGender = (t: Team) => {
        const tLetter = t.letter || extractTeamLetterSafe(t.name);
        if (targetLetter && tLetter && targetLetter !== tLetter) return false;
        const tIsFem = Boolean((t as any).isFemenino || /femeni|femení|femenin|dona|noies|femenina/i.test(`${t.name || ''} ${t.category || ''}`));
        return tIsFem === targetIsFem;
      };

      // 1. Try exact match by FCF Team ID first (scoped to same season)
      if (tid) {
        targetTeam = seasonTeams.find(t => String(t.fcfTeamId || '') === String(tid) || String(t.codequipo || '') === String(tid));
      }
      
      // 2. Try match by safe name/alias AND category + letter + gender
      if (!targetTeam) {
        targetTeam = seasonTeams.find(t =>
          !t.isRival &&
          isSafeTeamMatch(t.name, teamName) &&
          t.category === resolvedCategory &&
          isCompatibleLetterAndGender(t)
        );
      }
      if (!targetTeam && alias) {
        targetTeam = seasonTeams.find(t => 
          !t.isRival &&
          ((t.alias && isSafeTeamMatch(t.alias, alias)) || (t.name && isSafeTeamMatch(t.name, alias))) && 
          t.category === resolvedCategory &&
          isCompatibleLetterAndGender(t)
        );
      }

      // 3. Try match by club ID AND category + letter + gender + club name compatibility (never mix Senior A / Senior B or rivals)
      if (!targetTeam && cid) {
        targetTeam = seasonTeams.find(t => 
          !t.isRival && 
          (String(t.fcfClubId || '') === String(cid) || String(t.fcfClubCode || '') === String(cid) || String((t as any).clubId || '') === String(cid)) && 
          t.category === resolvedCategory &&
          isCompatibleLetterAndGender(t) &&
          isClubTokenMatch(t.name, teamName)
        );
      }

      const hasNoConflictingTeamId = (t: Team) => {
        const existingTid = String(t.fcfTeamId || t.codequipo || '').trim();
        return !tid || !existingTid || existingTid === String(tid).trim();
      };

      // 4. Fallback to match by exact safe name IF categories, letter, gender & teamId are compatible (never match rival teams)
      if (!targetTeam) {
        targetTeam = seasonTeams.find(t =>
          !t.isRival &&
          hasNoConflictingTeamId(t) &&
          isSafeTeamMatch(t.name, teamName) &&
          (!t.category || t.category === resolvedCategory) &&
          isCompatibleLetterAndGender(t)
        );
      }
    }

    const normalizedImportedKits = (importedKits && importedKits.length > 0) ? normalizeAndSortFcfKits(importedKits) : [];
    const rawKitsForTeam = mergeIncomingAndExistingKits(
      normalizedImportedKits,
      targetTeam?.kits,
      !targetTeam?.isRival ? clubProfile?.kits : undefined
    );
    const resolvedKitsForTeam = resolveTeamKitsForEdit({
      ...(targetTeam || {}),
      name: teamName,
      primaryColor: targetTeam?.primaryColor,
      secondaryColor: targetTeam?.secondaryColor,
      kits: rawKitsForTeam
    } as any, !!targetTeam?.isRival, clubProfile);

    const resPrimary = resolvedKitsForTeam[0]?.COLOR_CAMISETA1 || targetTeam?.primaryColor || '#10b981';
    const resSecondary = resolvedKitsForTeam[0]?.COLOR_CAMISETA2 || resolvedKitsForTeam[1]?.COLOR_CAMISETA1 || targetTeam?.secondaryColor || '#0f172a';

    if (!targetTeam) {
      const seasonSlug = targetSeason.replace(/[^a-zA-Z0-9]/g, '_');
      targetTeam = {
        id: tid ? `team_${tid}_${seasonSlug}` : ('team_' + Math.random().toString(36).substr(2, 9)),
        name: teamName,
        alias: alias || undefined,
        category: resolvedCategory || 'Cadete',
        letter: targetLetter || undefined,
        season: targetSeason,
        logoUrl: '',
        primaryColor: resPrimary,
        secondaryColor: resSecondary,
        kits: resolvedKitsForTeam,
        isRival: false,
        venue: venue || '',
        fcfClubId: cid,
        fcfClubCode: cid,
        fcfTeamId: tid,
        codequipo: tid
      };
      await saveData('teams', targetTeam.id, targetTeam);
    } else {
      let updated = { ...targetTeam };
      let hasChanges = false;
      if (targetSeason && (!targetTeam.season || resolveSeasonYearFromId(targetTeam.season) !== targetSeason)) {
        updated.season = targetSeason;
        hasChanges = true;
      }
      if (alias && (!targetTeam.alias || targetTeam.alias !== alias)) {
        updated.alias = alias;
        hasChanges = true;
      }
      if (resolvedCategory && (targetTeam.category === 'Senior' || !targetTeam.category)) {
        updated.category = resolvedCategory;
        hasChanges = true;
      }
      if (targetLetter && !targetTeam.letter) {
        updated.letter = targetLetter;
        hasChanges = true;
      }
      if (targetIsFem && !targetTeam.isFemenino) {
        updated.isFemenino = true;
        hasChanges = true;
      }
      if (venue && (!targetTeam.venue || targetTeam.venue !== venue)) {
        updated.venue = venue;
        hasChanges = true;
      }
      if (cid && (!targetTeam.fcfClubId || targetTeam.fcfClubId !== cid)) {
        updated.fcfClubId = cid;
        updated.fcfClubCode = cid;
        hasChanges = true;
      }
      if (tid && (!targetTeam.fcfTeamId || targetTeam.fcfTeamId !== tid)) {
        updated.fcfTeamId = tid;
        updated.codequipo = tid;
        hasChanges = true;
      }
      if (normalizedImportedKits.length > 0 || (arePlaceholderKits(targetTeam.kits) && !arePlaceholderKits(resolvedKitsForTeam))) {
        updated.kits = resolvedKitsForTeam;
        updated.primaryColor = resPrimary;
        updated.secondaryColor = resSecondary;
        hasChanges = true;
      }
      if (hasChanges) {
        targetTeam = updated;
        await saveData('teams', targetTeam.id, targetTeam);
      }
    }

    // Scope matching strictly to THIS team's players (members of targetTeam or players originally from targetTeam currently on loan).
    // This prevents syncing Team B from reassigning/stealing players out of Team A!
    const targetTeamScopePlayers = latestPlayers.filter(p => p.teamId === targetTeam!.id || p.originalTeamId === targetTeam!.id);
    
    // Merge any players confirmed in downloaded official match actas for this club team so partial FCF rosters never omit acta players
    const localActaPlayers = (targetTeam && !targetTeam.isRival)
      ? extractOfficialActaPlayersForTeam(targetTeam, latestHistory, latestComps)
      : [];
    const importedWithActaPlayers: Partial<Player>[] = [...importedPlayers];
    for (const ap of localActaPlayers) {
      const alreadyInIncoming = importedWithActaPlayers.some(ip => {
        const ipFcf = String(ip.idFcf || ip.id || (ip as any).idjugador || '').trim();
        return (
          (isRealFcfId(ipFcf) && isRealFcfId(ap.idFcf) && ipFcf === ap.idFcf) ||
          arePlayersMatchingByNameAndSurname({ name: ip.name || (ip as any).nombre || '', idFcf: ipFcf }, ap)
        );
      });
      if (!alreadyInIncoming) {
        importedWithActaPlayers.push({
          name: ap.name,
          idFcf: ap.idFcf,
          number: ap.number,
          position: ap.isGoalkeeper ? 'GK' : 'LIBRE',
          isGoalkeeper: ap.isGoalkeeper,
          isCaptain: ap.isCaptain
        } as Partial<Player>);
      }
    }

    const unifiedImported = unifyAndDeduplicatePlayers(importedWithActaPlayers as any);
    const syncedPlayerIds = new Set<string>();
    let countCreated = 0;
    let countUpdated = 0;
    let countDropped = 0;
    const playersToUpdate: Player[] = [];

    const targetTeamIsFemale = isFemaleTeam(targetTeam, latestComps);
    const seasonPlayersSnapshot = latestPlayers.filter(sp => {
      const spTeam = latestTeams.find(tm => tm.id === sp.teamId);
      return !spTeam || resolveTeamSeason(spTeam, latestComps, latestHistory) === targetSeason;
    });
    const findFemaleSibling = (candidate: { name?: string; idFcf?: string }): boolean => {
      return seasonPlayersSnapshot.some(sp => {
        if (!arePlayersMatchingByNameAndSurname(candidate, sp)) return false;
        if (hasExplicitPlayerGender(sp) === 'F') return true;
        const spTeam = latestTeams.find(tm => tm.id === sp.teamId);
        return Boolean(spTeam && isFemaleTeam(spTeam, latestComps) && hasExplicitPlayerGender(sp) !== 'M');
      });
    };
    const propagatedSiblingIds = new Set<string>();

    for (const p of unifiedImported) {
      const isGK = p.position === 'GK' || (p as any).isGoalkeeper;
      const pNameClean = formatPlayerDisplayName(p.name || 'Jugador FCF');
      const pKey = generatePlayerDeduplicationKey(pNameClean);

      // Match strictly within this team's scope (members of targetTeam or players originally from targetTeam)
      // so players who participate in two categories (e.g. Infantil A + Cadete B) are never stolen out of another team!
      const existingPlayer = targetTeamScopePlayers.find(ep => 
        (p.idFcf && ep.idFcf === p.idFcf) || 
        generatePlayerDeduplicationKey(ep.name) === pKey ||
        arePlayersMatchingByNameAndSurname(p, ep)
      );

      const rawFcf = p.idFcf || p.id || (p as any).idjugador || (p as any).idJugador || (p as any).codigo_jugador || (p as any).codjugador;
      const validIncomingFcf = rawFcf && isRealFcfId(String(rawFcf)) ? String(rawFcf).trim() : undefined;
      const knownFemaleInSeason = targetTeamIsFemale || findFemaleSibling({ name: pNameClean, idFcf: validIncomingFcf || existingPlayer?.idFcf });
      
      if (existingPlayer) {
        syncedPlayerIds.add(existingPlayer.id);
        const bestDorsal = resolveBestDorsal(p.number ?? (p as any).dorsal, existingPlayer.number);
        
        // Check if the player is currently playing in another team on loan
        const isLoanActive = existingPlayer.status === 'loan_season' || existingPlayer.status === 'loan_temporary';
        const isPlayingInOtherTeam = existingPlayer.teamId !== targetTeam!.id;
        const isLoanedOut = isPlayingInOtherTeam && (isLoanActive || existingPlayer.originalTeamId === targetTeam!.id);

        const validExistingFcf = existingPlayer.idFcf && isRealFcfId(existingPlayer.idFcf) ? existingPlayer.idFcf.trim() : undefined;
        const resolvedIdFcf = resolveValidFcfId(validIncomingFcf || validExistingFcf, pNameClean);
        const explicitGender = hasExplicitPlayerGender(existingPlayer);
        const resolvedGenderPatch: Partial<Player> =
          explicitGender === 'M'
            ? { gender: 'M', isFemenino: false }
            : (explicitGender === 'F' || knownFemaleInSeason)
              ? { gender: 'F', isFemenino: true }
              : {};
        
        const updatedPlayer: Player = {
          ...existingPlayer,
          ...resolvedGenderPatch,
          name: pNameClean,
          number: bestDorsal.number ?? existingPlayer.number ?? 0,
          position: normalizePlayerPosition(existingPlayer.position, isGK),
          isCaptain: p.isCaptain || existingPlayer.isCaptain,
          idFcf: resolvedIdFcf
        };

        const hasDroppedSiblingInSeason = seasonPlayersSnapshot.some(sib =>
          sib.status === 'dropped' &&
          Boolean(sib.manuallyDropped) &&
          (
            (validIncomingFcf && isRealFcfId(sib.idFcf) && sib.idFcf!.trim() === validIncomingFcf) ||
            (isRealFcfId(existingPlayer.idFcf) && isRealFcfId(sib.idFcf) && sib.idFcf!.trim() === existingPlayer.idFcf!.trim()) ||
            arePlayersMatchingByNameAndSurname(existingPlayer, sib)
          )
        );
        const isSelfOrSiblingManuallyDropped =
          (existingPlayer.status === 'dropped' && Boolean(existingPlayer.manuallyDropped)) ||
          hasDroppedSiblingInSeason;

        if (isSelfOrSiblingManuallyDropped) {
          updatedPlayer.status = 'dropped';
          updatedPlayer.manuallyDropped = true;
          updatedPlayer.isInjured = false;
          updatedPlayer.seasonalTeamId = undefined;
          updatedPlayer.destinationTeamId = undefined;
          updatedPlayer.teamId = targetTeam!.id;
        } else if (isLoanedOut) {
          // Player officially belongs to targetTeam (base squad) but is actively loaned and playing in another team!
          // Preserve their current teamId and loan status so they are NOT pulled back or duplicated.
          updatedPlayer.originalTeamId = targetTeam!.id;
          updatedPlayer.teamId = existingPlayer.teamId;
          updatedPlayer.status = existingPlayer.status;
        } else {
          // Player is in targetTeam. Since this player is on the official FCF roster for targetTeam,
          // they belong officially to targetTeam.
          // If the user explicitly set them to 'dropped' (manuallyDropped) or 'injured', preserve it.
          updatedPlayer.isInjured = Boolean(existingPlayer.isInjured || existingPlayer.status === 'injured');
          if (existingPlayer.status === 'injured') {
            updatedPlayer.status = existingPlayer.originalTeamId && existingPlayer.originalTeamId !== targetTeam!.id ? 'loan_season' : 'squad';
          } else if (existingPlayer.status === 'loan_season' || existingPlayer.status === 'loan_temporary' || existingPlayer.status === 'return_available') {
            updatedPlayer.status = existingPlayer.status;
          } else {
            updatedPlayer.status = 'squad';
          }
          updatedPlayer.teamId = targetTeam!.id;
          // Set originalTeamId to targetTeam.id as FCF confirms they belong officially to this team (base team)
          if (!['loan_season', 'loan_temporary', 'return_available'].includes(updatedPlayer.status || '')) {
            updatedPlayer.originalTeamId = targetTeam!.id;
          }
        }

        playersToUpdate.push(updatedPlayer);
        countUpdated++;

        if (targetTeamIsFemale && explicitGender !== 'M') {
          seasonPlayersSnapshot.forEach(sib => {
            if (
              sib.id !== existingPlayer.id &&
              !propagatedSiblingIds.has(sib.id) &&
              sib.teamId !== targetTeam!.id &&
              hasExplicitPlayerGender(sib) === null &&
              arePlayersMatchingByNameAndSurname(updatedPlayer, sib)
            ) {
              propagatedSiblingIds.add(sib.id);
              playersToUpdate.push({ ...sib, gender: 'F', isFemenino: true });
            }
          });
        }
      } else {
        const bestDorsal = resolveBestDorsal(p.number ?? (p as any).dorsal, 0);
        const assignedNum = bestDorsal.number ?? 0;
        const assignedId = 'p_' + Math.random().toString(36).substr(2, 9);
        const assignedFcfId = resolveValidFcfId(validIncomingFcf, pNameClean);
        const knownDroppedInSeason = seasonPlayersSnapshot.some(sib =>
          sib.status === 'dropped' &&
          Boolean(sib.manuallyDropped) &&
          (
            (validIncomingFcf && isRealFcfId(sib.idFcf) && sib.idFcf!.trim() === validIncomingFcf) ||
            arePlayersMatchingByNameAndSurname({ name: pNameClean, idFcf: validIncomingFcf }, sib)
          )
        );

        const fullPlayer: Player = {
          id: assignedId,
          teamId: targetTeam!.id,
          originalTeamId: targetTeam!.id,
          name: pNameClean,
          number: assignedNum,
          position: normalizePlayerPosition(p.position, isGK),
          isCaptain: p.isCaptain || (p as any).isCaptain,
          photoUrl: generatePlayerAvatarPng(assignedNum, pNameClean, targetTeam!.primaryColor || '#10b981'),
          stats: { goals: 0, assists: 0, yellowCards: 0, redCards: 0, fouls: 0, minutesPlayed: 0, matchesPlayed: 0 },
          status: knownDroppedInSeason ? 'dropped' : 'squad',
          ...(knownDroppedInSeason ? { manuallyDropped: true, isInjured: false } : {}),
          idFcf: assignedFcfId,
          ...(knownFemaleInSeason ? { gender: 'F' as const, isFemenino: true } : {})
        };
        playersToUpdate.push(fullPlayer);
        countCreated++;

        if (targetTeamIsFemale) {
          seasonPlayersSnapshot.forEach(sib => {
            if (
              !propagatedSiblingIds.has(sib.id) &&
              sib.teamId !== targetTeam!.id &&
              hasExplicitPlayerGender(sib) === null &&
              arePlayersMatchingByNameAndSurname(fullPlayer, sib)
            ) {
              propagatedSiblingIds.add(sib.id);
              playersToUpdate.push({ ...sib, gender: 'F', isFemenino: true });
            }
          });
        }
      }
    }

    let countRemoved = 0;
    if (playersToUpdate.length > 0) {
      await saveAllData('players', playersToUpdate);
    }

    if (options?.replaceStalePlayers && unifiedImported.length > 0 && targetTeam) {
      const protectedManualMatchPlayerIds = new Set<string>();
      latestHistory.forEach(m => {
        if (!m) return;
        const isManualLocalMatch = !m.codActa && !m.fcfActaId && !(m as any).fcfGroupId && !String(m.id || '').startsWith('m_') && !String(m.id || '').startsWith('fcf_');
        if (!isManualLocalMatch) return;
        if (m.teamAId !== targetTeam!.id && m.teamBId !== targetTeam!.id) return;
        const isSideA = m.teamAId === targetTeam!.id;
        const rosterLists = [
          ...(isSideA ? (m.lineupA || []) : (m.lineupB || [])),
          ...(isSideA ? (m.initialLineupA || []) : (m.initialLineupB || [])),
          ...(m.includedPlayers || []),
          ...(m.lineup || []),
          ...(m.substitutes || [])
        ];
        rosterLists.forEach(pid => pid && protectedManualMatchPlayerIds.add(pid));
        if (Array.isArray(m.events)) {
          m.events.forEach((ev: any) => {
            if (ev.playerId) protectedManualMatchPlayerIds.add(ev.playerId);
            if (ev.assistPlayerId) protectedManualMatchPlayerIds.add(ev.assistPlayerId);
          });
        }
      });

      const stalePlayers = targetTeamScopePlayers.filter(ep => {
        if (ep.teamId !== targetTeam!.id) return false;
        if (syncedPlayerIds.has(ep.id)) return false;
        if (['loan_season', 'loan_temporary', 'return_available', 'injured'].includes(ep.status || '')) return false;
        if (ep.isInjured) return false;
        if (ep.manuallyDropped) return false;
        if (protectedManualMatchPlayerIds.has(ep.id)) return false;
        if (isPlayerConfirmedInOfficialActas(ep, targetTeam!, latestHistory, latestComps, localActaPlayers)) return false;
        return true;
      });

      for (const sp of stalePlayers) {
        await removeData('players', sp.id);
        countRemoved++;
      }
    }

    // Process and merge imported staff / technical team while preserving existing photos & IDs for the same person
    const existingTeamStaff = targetTeam.technicalTeam || [];
    const fallbackStaffPool = latestTeams.flatMap(tm => tm.technicalTeam || []);
    const hadIncomingStaff = Array.isArray(importedStaff) && importedStaff.length > 0;
    const mergedStaff = mergeTechnicalStaffPreservingPhotos(
      existingTeamStaff,
      importedStaff || [],
      { fallbackStaffPool }
    );
    const parsedStaff = mergedStaff;

    if (hadIncomingStaff || mergedStaff.some((m, idx) => (m.photoUrl || '') !== (existingTeamStaff[idx]?.photoUrl || ''))) {
      targetTeam.technicalTeam = mergedStaff;
      await saveData('teams', targetTeam.id, targetTeam);
      setTeams(prev => prev.map(t => t.id === targetTeam!.id ? { ...t, technicalTeam: mergedStaff } : t));
      
      if (isEditingTeam === targetTeam.id) {
        setTechnicalTeam(mergedStaff);
      }
    }

    if (!options?.suppressToast) {
      // Generate detailed summary message
      let summaryMsg = `¡Sincronización de ${teamName} (${targetSeason}) completada!`;
      const parts = [];
      if (countUpdated > 0) parts.push(`${countUpdated} actualizados`);
      if (countCreated > 0) parts.push(`${countCreated} nuevas altas`);
      if (countRemoved > 0) parts.push(`${countRemoved} retirados de otra temporada`);
      if (countDropped > 0) parts.push(`${countDropped} bajas automáticas`);
      if (parts.length > 0) summaryMsg += ` (${parts.join(', ')})`;
      if (parsedStaff.length > 0) summaryMsg += `. ${parsedStaff.length} miembros del cuerpo técnico procesados.`;

      setToast({
        message: summaryMsg,
        type: 'success'
      });
    }
  } catch (err: any) {
    console.error('Error importing roster players:', err);
    setToast({
      message: `Error al importar jugadores: ${err.message}`,
      type: 'error'
    });
  }
};

export const executeUpdateTeamLocationFromFcf = async (params: FcfRosterHandlerParams, teamId: string, locationData: {
  venue?: string;
  streetAddress?: string;
  city?: string;
  postalCode?: string;
  province?: string;
  latitude?: number;
  longitude?: number;
  coordinates?: string;
  googleMapsUrl?: string;
  fcfClubId?: string;
  fcfClubCode?: string;
  fcfTeamId?: string;
  codequipo?: string;
  category?: string;
  division?: string;
  letter?: string;
  season?: string;
}) => {
const { teams, saveData, setTeams, setToast } = params;
const target = teams.find(t => t.id === teamId);
  if (!target) return;
  const cid = locationData.fcfClubId || locationData.fcfClubCode || target.fcfClubId;
  const tid = locationData.fcfTeamId || locationData.codequipo || target.fcfTeamId;
  const updated: Team = {
    ...target,
    ...locationData,
    category: locationData.category || target.category,
    division: locationData.division || target.division,
    letter: locationData.letter || target.letter,
    season: locationData.season || target.season,
    fcfClubId: cid,
    fcfClubCode: cid,
    fcfTeamId: tid,
    codequipo: tid
  };
  await saveData('teams', teamId, updated);
  setTeams(prev => prev.map(t => t.id === teamId ? updated : t));
  setToast({
    message: `Datos oficiales FCF (categoría, división y pista) actualizados en ${target.name}`,
    type: 'success'
  });
};

export const executeReconstructRoster = async (params: FcfRosterHandlerParams, data: { temporadaId: string; competicioId: string; grupId: string }) => {
const { setToast } = params;
  try {
    const res = await fetch('/api/fcf/reconstruct-roster', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    const result = await res.json();
    setToast({ message: result.message || 'Proceso de reconstrucción iniciado', type: 'info' });
  } catch (err) {
    console.error('Error reconstructing roster:', err);
    setToast({ message: 'Error al iniciar la reconstrucción', type: 'error' });
  }
};

export const executeImportFcfCompetitionSuccess = async (
params: FcfRosterHandlerParams,
importedData: {
  competitionName: string;
  division?: string;
  category?: string;
  temporadaId?: string;
  newTeams: Partial<Team>[];
  existingTeamsUpdated: Partial<Team>[];
  allParticipatingTeamIds: string[];
  fixtures?: any;
  matches?: Partial<Match>[];
  fcfGrupId?: string;
  fcfCompId?: string;
  fcfSeasonId?: string;
  fcfUrl?: string;
  fcfStandings?: any[];
  fcfGoleadores?: any[];
  seasonYear?: string;
  kits?: any[];
  targetTeamCode?: string;
  targetTeamLetter?: string;
}, options?: { keepAuditModalOpen?: boolean; silentToast?: boolean; skipBackgroundActaHydration?: boolean }): Promise<{ compId: string; matches: Match[]; teams: Team[] } | undefined> => {
const { teams, players, competitions, history, clubProfile, currentUser, isEditingTeam, backgroundActaSyncTokenRef, saveData, saveAllData, removeData, recordDeletedEntity, unrecordDeletedEntity, setTeams, setPlayers, setCompetitions, setHistory, setTechnicalTeam, setPendingCompDuplicatesConfirm, setSelectedMatchForReport, setIsFcfRostersModalOpen, setIsClubAuditModalOpen, setActiveCompetitionsPageTab, setActiveTab, setToast, handleManualUnifyTeams, resolveRivalFcfIdentifiers } = params;
  // Load latest persisted state merged with React state so sequential batch calls never use stale state
  const [persistedTeams, persistedPlayers, persistedComps, persistedMatches] = await Promise.all([
    localDataService.getAll<Team>('teams').catch(() => [] as Team[]),
    localDataService.getAll<Player>('players').catch(() => [] as Player[]),
    localDataService.getAll<Competition>('competitions').catch(() => [] as Competition[]),
    localDataService.getAll<Match>('matches').catch(() => [] as Match[])
  ]);

  const latestTeamsMap = new Map<string, Team>();
  teams.forEach(t => latestTeamsMap.set(t.id, t));
  persistedTeams.forEach(t => { if (t && t.id) latestTeamsMap.set(t.id, t); });
  const latestTeams = Array.from(latestTeamsMap.values());

  const latestPlayersMap = new Map<string, Player>();
  players.forEach(p => latestPlayersMap.set(p.id, p));
  persistedPlayers.forEach(p => { if (p && p.id) latestPlayersMap.set(p.id, p); });
  const latestPlayers = Array.from(latestPlayersMap.values());

  const latestCompsMap = new Map<string, Competition>();
  competitions.forEach(c => latestCompsMap.set(c.id, c));
  persistedComps.forEach(c => { if (c && c.id) latestCompsMap.set(c.id, c); });
  const latestComps = Array.from(latestCompsMap.values());

  const latestHistoryMap = new Map<string, Match>();
  history.forEach(m => latestHistoryMap.set(m.id, m));
  persistedMatches.forEach(m => { if (m && m.id) latestHistoryMap.set(m.id, m); });
  const latestHistory = Array.from(latestHistoryMap.values());

  const compCategory = extractCompetitionCategory({
    name: importedData.competitionName,
    division: importedData.division,
    category: importedData.category
  } as any, latestTeams);
  const compDivision = (importedData.division && !/girona\s*\(gir\.\)|barcelona\s*\(bcn\)|divisi[oó]\s+territorial/i.test(importedData.division)) 
    ? importedData.division 
    : extractCompetitiveDivision(importedData.competitionName || importedData.division || '');
  const compSeasonId = importedData.temporadaId || importedData.fcfSeasonId || '22';
  const rawCompSeasonYear =
    importedData.seasonYear ||
    (importedData.fcfSeasonId && importedData.fcfSeasonId.includes('-') ? importedData.fcfSeasonId : undefined) ||
    (importedData.temporadaId && importedData.temporadaId.includes('-') ? importedData.temporadaId : undefined) ||
    compSeasonId;
  const compSeasonYear = resolveSeasonYearFromId(rawCompSeasonYear);
  const teamIdMapping = new Map<string, string>();

  const updatedTeamsList: Team[] = [];
  const updatedPlayersList: Player[] = [];
  const stalePlayerIdsToDelete: string[] = [];
  const createdMatchesList: Match[] = [];
  const savedClubName = (
    clubProfile?.name ||
    localStorage.getItem('club_profile_name') ||
    localStorage.getItem('my_club_name') ||
    'ripoll'
  ).toLowerCase().replace(/,\s*club/gi, '').replace(/\s+club/gi, '').trim();

  // Helper for normalizing team string for fuzzy matching
  const normalizeTeamStr = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/^(ce|cf|fs|ae|cd|cp|atletic|club|ue)\s+/i, '').replace(/[^a-z0-9]/g, '');

  const targetCompSeason = String(compSeasonYear || '2026-2027').trim();
  const normalizedCompKits = Array.isArray(importedData.kits) ? normalizeAndSortFcfKits(importedData.kits) : [];
  const incomingTeamsMerged: Partial<Team>[] = [];
  const seenIncomingKeys = new Set<string>();
  const duplicateIncomingCodes: string[] = [];
  for (const rawTeam of [...(importedData.newTeams || []), ...(importedData.existingTeamsUpdated || [])]) {
    if (!rawTeam || !rawTeam.name) continue;
    const codeKey = String((rawTeam as any).codequipo || rawTeam.fcfTeamId || rawTeam.id || '').trim();
    const isOfficialCode = Boolean(codeKey && !codeKey.startsWith('team_') && !codeKey.startsWith('rival_') && codeKey !== '0');
    const dedupKey = isOfficialCode ? `${targetCompSeason}:code:${codeKey}` : `${targetCompSeason}:name:${normalizeTeamStr(rawTeam.name)}`;
    if (seenIncomingKeys.has(dedupKey)) {
      if (isOfficialCode && (rawTeam as any)._fromSameList) duplicateIncomingCodes.push(codeKey);
      continue;
    }
    seenIncomingKeys.add(dedupKey);
    incomingTeamsMerged.push(rawTeam);
  }

  // Pre-save integrity gate: validate incoming data before mutating teams, competitions, or matches
  const incomingIntegrityErrors: string[] = [];
  const incomingCats = new Set<string>();
  const incomingGenders = new Set<boolean>();
  for (const rt of incomingTeamsMerged) {
    const rtCatRaw = rt.category ? toCanonicalTeamCategory(rt.category) : '';
    if (rtCatRaw) incomingCats.add(rtCatRaw);
    const rtFem = Boolean((rt as any).isFemenino || /femeni|femení|femenin|\bdona\b|\bdones\b|femenina/i.test(`${rt.name || ''} ${rt.category || ''}`));
    incomingGenders.add(rtFem);
  }
  if (incomingCats.size > 1) {
    incomingIntegrityErrors.push(`Categorías mezcladas (${Array.from(incomingCats).join(', ')})`);
  }
  if (incomingGenders.size > 1 && incomingCats.size > 0) {
    console.warn('[FCF Integrity] Mixed/federated gender teams in group, continuing safely:', importedData.competitionName);
  }
  if (duplicateIncomingCodes.length > 0) {
    incomingIntegrityErrors.push(`Códigos duplicados (${duplicateIncomingCodes.join(', ')})`);
  }
  const existingSameComp = importedData.fcfGrupId
    ? latestComps.find(c => extractFcfGrupIdFromComp(c) === String(importedData.fcfGrupId).trim() && resolveSeasonYearFromId(c.season || c.fcfSeasonId || targetCompSeason) === targetCompSeason)
    : undefined;
  const incomingMatchesCount = Array.isArray(importedData.matches) ? importedData.matches.length : (importedData.fixtures ? Object.values(importedData.fixtures).flat().length : 0);
  if (existingSameComp && incomingMatchesCount === 0) {
    const existingMatchCount = latestHistory.filter(m => m.competitionId === existingSameComp.id).length;
    if (existingMatchCount > 0) {
      incomingIntegrityErrors.push(`La descarga llegó con 0 partidos (se conservan los ${existingMatchCount} existentes)`);
    }
  }
  if (incomingIntegrityErrors.length > 0) {
    console.warn('[FCF Integrity] Import blocked before saving:', importedData.competitionName, incomingIntegrityErrors);
    setToast({
      message: `Importación bloqueada para proteger tus datos: ${incomingIntegrityErrors.join(' · ')}`,
      type: 'error'
    });
    return;
  }

  // Process new and updated teams
  for (const t of incomingTeamsMerged) {
    if (!t) continue; // Skip invalid entries
    const cleanName = (t.name || '').trim().toLowerCase();
    if (!cleanName) continue;

    const officialIncomingCode = String((t as any).codequipo || (t as any).fcfTeamId || '').trim();
    const isOfficialIncomingCode = Boolean(officialIncomingCode && !officialIncomingCode.startsWith('team_') && !officialIncomingCode.startsWith('rival_') && officialIncomingCode !== '0');
    const teamIdToMatch = isOfficialIncomingCode
      ? officialIncomingCode
      : String(t.id || '').trim();
    const tOwnCat = t.category ? toCanonicalTeamCategory(t.category) : (toCanonicalTeamCategory(t.name || '') !== 'Senior' ? toCanonicalTeamCategory(t.name || '') : '');
    const compCatCanon = compCategory ? toCanonicalTeamCategory(compCategory) : '';
    const tIsFemFlag = Boolean((t as any).isFemenino || /femeni|femení|femenin|\bdona\b|\bdones\b|femenina/i.test(`${t.name || ''} ${t.category || ''} ${compCatCanon}`));
    let targetCategory = (compCatCanon && compCatCanon !== 'Senior')
      ? compCatCanon
      : (tOwnCat && tOwnCat !== 'Senior' ? tOwnCat : (compCatCanon || tOwnCat || 'Senior'));
    if (tIsFemFlag && !/femenin/i.test(targetCategory)) {
      targetCategory = targetCategory === 'Senior' ? 'Senior Femenino' : `${targetCategory} Femenino`;
    }
    const targetDivision = (t.division && !/girona\s*\(gir\.\)|barcelona\s*\(bcn\)|divisi[oó]\s+territorial/i.test(t.division))
      ? t.division
      : (compDivision || extractCompetitiveDivision(t.category || compCategory || importedData.competitionName) || '1a Divisió');

    const allKnownTeams = [...latestTeams, ...updatedTeamsList];
    // 1. FIRST: exact official FCF Team ID within the SAME season (auto-heals previously miscategorized teams instead of duplicating!)
    const existingByExactId = teamIdToMatch
      ? allKnownTeams.find(et => {
          if (resolveTeamSeason(et, latestComps, latestHistory) !== targetCompSeason) return false;
          return String(et.fcfTeamId || '').trim() === teamIdToMatch ||
                 String(et.codequipo || '').trim() === teamIdToMatch ||
                 (et.id === teamIdToMatch && !et.id.startsWith('team_') && !et.id.startsWith('rival_'));
        })
      : undefined;

    const existingTeam = existingByExactId || allKnownTeams.find(et => {
      // CRITICAL: Strictly isolate teams by season! FCF reuses the exact same codequipo across seasons.
      const etSeason = resolveTeamSeason(et, latestComps, latestHistory);
      if (etSeason !== targetCompSeason) {
        return false;
      }
      // Prevent name collision with a team that explicitly owns a different official FCF ID
      const etOfficialId = String(et.fcfTeamId || et.codequipo || '').trim();
      if (teamIdToMatch && etOfficialId && etOfficialId !== teamIdToMatch) {
        return false;
      }

      // Prevent cross-category clashes on name matching
      const etCat = et.category ? toCanonicalTeamCategory(et.category) : '';
      if (etCat && targetCategory && etCat.toLowerCase() !== targetCategory.toLowerCase()) {
        return false;
      }

      // 2. Match by safe name, gender (isFemenino), and team letter (within the SAME season)
      const etName = (et.name || '').trim().toLowerCase();
      const tName = cleanName;
      const etIsFem = Boolean((et as any).isFemenino || /femeni|femení|femenin|\bdona\b|\bdones\b|femenina/i.test(`${et.name || ''} ${et.category || ''}`));
      const tIsFem = tIsFemFlag;
      const etLetter = (et.letter || extractTeamLetterSafe(et.name) || '').toUpperCase().trim();
      const tLetter = (t.letter || (t as any).letra_equipo || extractTeamLetterSafe(t.name) || '').toUpperCase().trim();
      if (etLetter && tLetter && etLetter !== tLetter) return false;
      
      if ((etName === tName || isSafeTeamMatch(et.name, t.name)) && etIsFem === tIsFem) {
        return true;
      }
      return false;
    }) || allKnownTeams.find(et => {
      // 3. Fallback only if no category is defined, no conflicting official ID, and season, gender, and letter match strictly
      if (resolveTeamSeason(et, latestComps, latestHistory) !== targetCompSeason || et.category) return false;
      const etOfficialId = String(et.fcfTeamId || et.codequipo || '').trim();
      if (teamIdToMatch && etOfficialId && etOfficialId !== teamIdToMatch) return false;
      const etIsFem = Boolean((et as any).isFemenino || /femeni|femení|femenin|\bdona\b|\bdones\b|femenina/i.test(et.name || ''));
      if (etIsFem !== tIsFemFlag) return false;
      const etLetter = (et.letter || extractTeamLetterSafe(et.name) || '').toUpperCase().trim();
      const tLetter = (t.letter || (t as any).letra_equipo || extractTeamLetterSafe(t.name) || '').toUpperCase().trim();
      if (etLetter && tLetter && etLetter !== tLetter) return false;
      return et.name.trim().toLowerCase() === cleanName || isSafeTeamMatch(et.name, t.name);
    });

    const letterMatch = (t.name || '').match(/(?:^|\s|["'])([A-F])(?:["']|$)/i);
    const teamLetter = t.letter || (t as any).letra_equipo || (letterMatch ? letterMatch[1].toUpperCase() : undefined);

    const teamClubCode = String(t.fcfClubId || t.fcfClubCode || (t as any).clubId || '').trim();
    let myClubCode = String(clubProfile?.fcfClubCode || clubProfile?.fcfRealCode || clubProfile?.fcfClubId || '').trim();
    if (!myClubCode) {
      try {
        const savedProfile = localStorage.getItem('futsal_club_profile');
        if (savedProfile) {
          const parsed = JSON.parse(savedProfile);
          myClubCode = String(parsed.fcfClubCode || parsed.fcfRealCode || parsed.fcfClubId || parsed.id || '').trim();
        }
      } catch (e) {}
    }
    if (!myClubCode) myClubCode = '15788';

    const isRipollMyClub = myClubCode === '15788' || myClubCode === '42000224';
    const isMine = (t.isRival === false) ||
                   Boolean(teamClubCode && myClubCode && (teamClubCode === myClubCode || (isRipollMyClub && (teamClubCode === '15788' || teamClubCode === '42000224')))) ||
                   Boolean(isClubTokenMatch(t.name, savedClubName)) ||
                   Boolean(isRipollMyClub && isRipollClubName(t.name));

    let targetTeamId: string;
    let finalTeam: Team;

    const logoUrl = t.logoUrl || (t as any).escudo || formatFcfShieldUrl(t.name || '');

    if (existingTeam) {
      targetTeamId = existingTeam.id;
      const matchedCompKits = normalizedCompKits.filter((k: any) => {
        const kCode = String(k.CODEQUIPO || k.codequipo || k.teamId || '').trim();
        if (teamIdToMatch && kCode && kCode !== '0') {
          return kCode === teamIdToMatch;
        }
        return Boolean(k.NOMBRE_EQUIPO && t.name && isSafeTeamMatch(k.NOMBRE_EQUIPO, t.name, k.CODEQUIPO, teamIdToMatch));
      });
      const directIncomingKits = (t.kits && t.kits.length > 0)
        ? t.kits
        : ((t as any).equipaciones && (t as any).equipaciones.length > 0)
          ? (t as any).equipaciones
          : matchedCompKits;
      const normalizedDirectKits = normalizeAndSortFcfKits(directIncomingKits);
      const existingIsPlaceholder = arePlaceholderKits(existingTeam.kits);
      const incomingIsReal = normalizedDirectKits.length > 0 && !arePlaceholderKits(normalizedDirectKits);
      const incomingKitsRaw = mergeIncomingAndExistingKits(
        normalizedDirectKits,
        existingTeam.kits,
        isMine ? clubProfile?.kits : undefined
      );
      const resolvedKitsToSave = resolveTeamKitsForEdit({
        ...t,
        primaryColor: (incomingIsReal && existingIsPlaceholder) ? undefined : (t.primaryColor || existingTeam.primaryColor || (isMine ? '#10b981' : '#3b82f6')),
        secondaryColor: (incomingIsReal && existingIsPlaceholder) ? undefined : (t.secondaryColor || existingTeam.secondaryColor || (isMine ? '#064e3b' : '#1e293b')),
        kits: incomingKitsRaw
      } as any, !isMine, clubProfile);
      const resolvedPrimary = resolvedKitsToSave[0]?.COLOR_CAMISETA1 || existingTeam.primaryColor || (isMine ? '#10b981' : '#3b82f6');
      const resolvedSecondary = resolvedKitsToSave[0]?.COLOR_CAMISETA2 || resolvedKitsToSave[1]?.COLOR_CAMISETA1 || existingTeam.secondaryColor || (isMine ? '#064e3b' : '#1e293b');
      finalTeam = {
        ...existingTeam,
        isRival: isMine ? false : (existingTeam ? existingTeam.isRival : !isMine),
        category: targetCategory || (existingTeam.category ? toCanonicalTeamCategory(existingTeam.category) : 'Senior'),
        division: targetDivision || existingTeam.division || '1a Divisió',
        letter: teamLetter || existingTeam.letter,
        venue: t.venue || existingTeam.venue,
        streetAddress: t.streetAddress || existingTeam.streetAddress,
        city: t.city || existingTeam.city,
        postalCode: t.postalCode || existingTeam.postalCode,
        province: t.province || existingTeam.province,
        latitude: t.latitude ?? existingTeam.latitude,
        longitude: t.longitude ?? existingTeam.longitude,
        coordinates: t.coordinates || existingTeam.coordinates,
        googleMapsUrl: t.googleMapsUrl || existingTeam.googleMapsUrl,
        logoUrl: logoUrl || existingTeam.logoUrl,
        season: compSeasonYear || existingTeam.season || '2026-2027',
        fcfClubId: t.fcfClubId || t.fcfClubCode || (t as any).clubId || teamClubCode || (isMine ? myClubCode : undefined) || existingTeam.fcfClubId,
        fcfClubCode: t.fcfClubCode || t.fcfClubId || (t as any).clubId || teamClubCode || (isMine ? myClubCode : undefined) || existingTeam.fcfClubCode,
        fcfTeamId: t.id || (t as any).codequipo || (t as any).fcfTeamId || existingTeam.fcfTeamId,
        codequipo: (t as any).codequipo || t.id || (t as any).fcfTeamId || existingTeam.codequipo,
        fcfGroupId: importedData.fcfGrupId || (t as any).fcfGroupId || (t as any).grupId || existingTeam.fcfGroupId,
        grupId: importedData.fcfGrupId || (t as any).fcfGroupId || (t as any).grupId || existingTeam.grupId,
        fcfCompetitionId: importedData.fcfCompId || (t as any).fcfCompId || (t as any).competicioId || existingTeam.fcfCompetitionId,
        primaryColor: resolvedPrimary,
        secondaryColor: resolvedSecondary,
        kits: resolvedKitsToSave
      };

      const rawIncomingStaff = isMine ? (t.technicalTeam || (t as any).technicalStaff || (t as any).staff || []) : [];
      if (Array.isArray(rawIncomingStaff) && rawIncomingStaff.length > 0) {
        const mergedStaff = mergeTechnicalStaffPreservingPhotos(
          existingTeam.technicalTeam || [],
          rawIncomingStaff,
          { fallbackStaffPool: latestTeams.flatMap(lt => lt.technicalTeam || []) }
        );
        finalTeam.technicalTeam = mergedStaff;
      }

      if (isEditingTeam === targetTeamId && finalTeam.technicalTeam) {
        setTechnicalTeam(finalTeam.technicalTeam);
      }
    } else {
      // Guarantee season-scoped unique ID so teams across seasons never overwrite or collide with each other
      const seasonSuffix = String(compSeasonYear || '2026-2027').replace(/[^a-zA-Z0-9]/g, '_');
      const codequipoPart = (t as any).codequipo || (t.id && /^\d+$/.test(String(t.id)) ? t.id : '') || '';
      const candidateSeasonId = codequipoPart
        ? `${isMine ? 'team' : 'rival'}_${codequipoPart}_${seasonSuffix}`
        : `${isMine ? 'team' : 'rival'}_${seasonSuffix}_${Math.random().toString(36).substr(2, 6)}`;
      const idExistsAnywhere = (idToCheck: string) =>
        latestTeams.some(et => et.id === idToCheck) || updatedTeamsList.some(et => et.id === idToCheck);
      const incomingHasOwnSeasonId = Boolean(t.id && !/^\d+$/.test(String(t.id).trim()) && !idExistsAnywhere(t.id));

      targetTeamId = incomingHasOwnSeasonId
        ? t.id!
        : (!idExistsAnywhere(candidateSeasonId)
            ? candidateSeasonId
            : `${candidateSeasonId}_${Math.random().toString(36).substr(2, 5)}`);

      const rawIncomingStaffNew = isMine ? (t.technicalTeam || (t as any).technicalStaff || (t as any).staff || []) : [];
      const incomingStaff: TechnicalMember[] = mergeTechnicalStaffPreservingPhotos(
        [],
        rawIncomingStaffNew,
        { fallbackStaffPool: latestTeams.flatMap(lt => lt.technicalTeam || []) }
      );

      const clubCatalogEntry = FCF_ALL_CATALAN_CLUBS.find(c =>
        (teamClubCode && c.fcfClubCode === teamClubCode) ||
        isClubTokenMatch(t.name, c.name) ||
        Boolean(c.shortName && isClubTokenMatch(t.name, c.shortName))
      );
      
      const matchedCompKitsNew = normalizedCompKits.filter((k: any) =>
        (teamIdToMatch && String(k.CODEQUIPO || k.codequipo || k.teamId || '') === String(teamIdToMatch)) ||
        (k.NOMBRE_EQUIPO && t.name && isSafeTeamMatch(k.NOMBRE_EQUIPO, t.name, k.CODEQUIPO, teamIdToMatch))
      );
      const incomingKitsRawNew = mergeIncomingAndExistingKits(
        (t.kits && t.kits.length > 0)
          ? t.kits
          : ((t as any).equipaciones && (t as any).equipaciones.length > 0 ? (t as any).equipaciones : matchedCompKitsNew),
        undefined,
        isMine ? clubProfile?.kits : undefined
      );
      const resolvedKitsToSaveNew = resolveTeamKitsForEdit({
        ...t,
        primaryColor: isMine ? (clubProfile?.primaryColor || '#10b981') : (t.primaryColor || clubCatalogEntry?.primaryColor || '#3b82f6'),
        secondaryColor: isMine ? (clubProfile?.secondaryColor || '#064e3b') : (t.secondaryColor || clubCatalogEntry?.secondaryColor || '#1e293b'),
        kits: incomingKitsRawNew
      } as any, !isMine, clubProfile);
      const resolvedPrimaryNew = resolvedKitsToSaveNew[0]?.COLOR_CAMISETA1 || (isMine ? (clubProfile?.primaryColor || '#10b981') : (t.primaryColor || clubCatalogEntry?.primaryColor || '#3b82f6'));
      const resolvedSecondaryNew = resolvedKitsToSaveNew[0]?.COLOR_CAMISETA2 || resolvedKitsToSaveNew[1]?.COLOR_CAMISETA1 || (isMine ? (clubProfile?.secondaryColor || '#064e3b') : (t.secondaryColor || clubCatalogEntry?.secondaryColor || '#1e293b'));
      finalTeam = {
        id: targetTeamId,
        name: t.name || (isMine ? 'Mi Equipo' : 'Rival FCF'),
        category: targetCategory,
        division: targetDivision,
        letter: teamLetter,
        logoUrl: logoUrl,
        primaryColor: resolvedPrimaryNew,
        secondaryColor: resolvedSecondaryNew,
        isRival: isMine ? false : (t.isRival !== undefined ? t.isRival : true),
        venue: t.venue || '',
        streetAddress: t.streetAddress || '',
        city: t.city || '',
        postalCode: t.postalCode || '',
        province: t.province || '',
        latitude: t.latitude,
        longitude: t.longitude,
        coordinates: t.coordinates || '',
        googleMapsUrl: t.googleMapsUrl || '',
        season: compSeasonYear || '2026-2027',
        fcfClubId: t.fcfClubId || t.fcfClubCode || (t as any).clubId || teamClubCode || (isMine ? myClubCode : undefined),
        fcfClubCode: t.fcfClubCode || t.fcfClubId || (t as any).clubId || teamClubCode || (isMine ? myClubCode : undefined),
        fcfTeamId: t.id || (t as any).codequipo || (t as any).fcfTeamId,
        codequipo: (t as any).codequipo || t.id || (t as any).fcfTeamId,
        fcfGroupId: importedData.fcfGrupId || (t as any).fcfGroupId || (t as any).grupId,
        grupId: importedData.fcfGrupId || (t as any).fcfGroupId || (t as any).grupId,
        fcfCompetitionId: importedData.fcfCompId || (t as any).fcfCompId || (t as any).competicioId,
        technicalTeam: incomingStaff.length > 0 ? incomingStaff : undefined,
        kits: resolvedKitsToSaveNew
      };
    }

    updatedTeamsList.push(finalTeam);

    if (t.id) teamIdMapping.set(t.id, targetTeamId);
    if ((t as any).codequipo) teamIdMapping.set(String((t as any).codequipo), targetTeamId);
    teamIdMapping.set(cleanName, targetTeamId);
    teamIdMapping.set(normalizeTeamStr(t.name || ''), targetTeamId);

    // Save team players if present
    const teamPlayers = (t as any).players || (t as any).playersList;
    if (Array.isArray(teamPlayers) && teamPlayers.length > 0) {
      // Scope matching to THIS team's players only to prevent cross-team pollution
      const existingInTarget = latestPlayers.filter(p => p.teamId === targetTeamId || p.originalTeamId === targetTeamId);
      const syncedPlayerIdsForTeam = new Set<string>();
      const compTeamIsFemale = isFemaleTeam(finalTeam, latestComps);

      for (const p of teamPlayers) {
        const isGK = p.position === 'GK' || p.isGoalkeeper || p.portero || (p.posicion && p.posicion.toLowerCase().includes('porter'));
        const pNameClean = formatPlayerDisplayName(p.name || p.nombre || 'Jugador FCF');
        if (!pNameClean) continue;
        
        const pKey = generatePlayerDeduplicationKey(pNameClean);

        // Match strictly within this team's scope (members of targetTeam or originally from targetTeam)
        // so players who play in multiple categories are never stolen from their other team!
        const existingPlayer = existingInTarget.find(ep => 
          (p.idFcf && ep.idFcf === p.idFcf) || 
          generatePlayerDeduplicationKey(ep.name) === pKey ||
          arePlayersMatchingByNameAndSurname({ name: pNameClean, idFcf: p.idFcf }, ep)
        );

        const rawFcf = p.idFcf || p.id || (p as any).idjugador || (p as any).idJugador || (p as any).codigo_jugador || (p as any).codjugador;
        const validIncomingFcf = rawFcf && isRealFcfId(String(rawFcf)) ? String(rawFcf).trim() : undefined;
        const knownFemaleInCompSeason = compTeamIsFemale || [...latestPlayers, ...updatedPlayersList].some(sp => {
          const spTm = [...latestTeams, ...updatedTeamsList].find(tm => tm.id === sp.teamId);
          if (spTm && resolveTeamSeason(spTm, latestComps, latestHistory) !== (compSeasonYear || '2026-2027')) return false;
          if (!arePlayersMatchingByNameAndSurname({ name: pNameClean, idFcf: validIncomingFcf || existingPlayer?.idFcf }, sp)) return false;
          if (hasExplicitPlayerGender(sp) === 'F') return true;
          return Boolean(spTm && isFemaleTeam(spTm, latestComps) && hasExplicitPlayerGender(sp) !== 'M');
        });

        const knownDroppedInCompSeason = [...latestPlayers, ...updatedPlayersList].some(sp => {
          const spTm = [...latestTeams, ...updatedTeamsList].find(tm => tm.id === sp.teamId);
          if (spTm && resolveTeamSeason(spTm, latestComps, latestHistory) !== (compSeasonYear || '2026-2027')) return false;
          if (sp.status !== 'dropped' || !sp.manuallyDropped) return false;
          return (
            (validIncomingFcf && isRealFcfId(sp.idFcf) && sp.idFcf!.trim() === validIncomingFcf) ||
            arePlayersMatchingByNameAndSurname({ name: pNameClean, idFcf: validIncomingFcf || existingPlayer?.idFcf }, sp)
          );
        });

        if (existingPlayer) {
          syncedPlayerIdsForTeam.add(existingPlayer.id);
          const bestDorsal = resolveBestDorsal(p.number || p.dorsal, existingPlayer.number);
          const validExistingFcf = existingPlayer.idFcf && isRealFcfId(existingPlayer.idFcf) ? existingPlayer.idFcf.trim() : undefined;
          const resolvedIdFcf = resolveValidFcfId(validIncomingFcf || validExistingFcf, pNameClean);

          const isLoanActive = existingPlayer.status === 'loan_season' || existingPlayer.status === 'loan_temporary';
          const isPlayingInOtherTeam = existingPlayer.teamId !== targetTeamId;
          const isLoanedOut = isPlayingInOtherTeam && (isLoanActive || existingPlayer.originalTeamId === targetTeamId);
          const isCompBaja = (existingPlayer.status === 'dropped' && Boolean(existingPlayer.manuallyDropped)) || knownDroppedInCompSeason;
          const explicitGender = hasExplicitPlayerGender(existingPlayer);
          const resolvedGenderPatch: Partial<Player> =
            explicitGender === 'M'
              ? { gender: 'M', isFemenino: false }
              : (explicitGender === 'F' || knownFemaleInCompSeason)
                ? { gender: 'F', isFemenino: true }
                : {};

          const updatedPlayer: Player = {
            ...existingPlayer,
            ...resolvedGenderPatch,
            name: pNameClean,
            number: bestDorsal.number ?? existingPlayer.number ?? 0,
            position: normalizePlayerPosition(existingPlayer.position, isGK),
            isCaptain: p.isCaptain || p.capitan || existingPlayer.isCaptain,
            idFcf: resolvedIdFcf,
            status: isCompBaja
              ? 'dropped'
              : isLoanedOut
                ? existingPlayer.status
                : (existingPlayer.status === 'dropped' && !existingPlayer.manuallyDropped ? 'squad' : (existingPlayer.status || 'squad')),
            ...(isCompBaja ? { manuallyDropped: true, isInjured: false, seasonalTeamId: undefined, destinationTeamId: undefined } : {}),
            originalTeamId: existingPlayer.originalTeamId || targetTeamId,
            teamId: (!isCompBaja && isLoanedOut) ? existingPlayer.teamId : targetTeamId
          };
          updatedPlayersList.push(updatedPlayer);
        } else {
          const assignedId = 'p_' + Math.random().toString(36).substr(2, 9);
          const assignedFcfId = resolveValidFcfId(validIncomingFcf, pNameClean);
          const fullPlayer: Player = {
            id: assignedId,
            idFcf: assignedFcfId,
            teamId: targetTeamId,
            originalTeamId: targetTeamId,
            name: pNameClean,
            number: p.number || (p.dorsal ? parseInt(p.dorsal) : 0) || 0,
            position: normalizePlayerPosition(p.position, isGK),
            isCaptain: p.isCaptain || p.capitan,
            photoUrl: generatePlayerAvatarPng(p.number || 0, pNameClean, finalTeam.primaryColor || '#10b981'),
            stats: { goals: 0, assists: 0, yellowCards: 0, redCards: 0, fouls: 0, minutesPlayed: 0, matchesPlayed: 0 },
            status: knownDroppedInCompSeason ? 'dropped' : 'squad',
            ...(knownDroppedInCompSeason ? { manuallyDropped: true, isInjured: false } : {}),
            ...(knownFemaleInCompSeason ? { gender: 'F' as const, isFemenino: true } : {})
          };
          updatedPlayersList.push(fullPlayer);
        }

        if (compTeamIsFemale) {
          latestPlayers.forEach(sib => {
            const sibTm = [...latestTeams, ...updatedTeamsList].find(tm => tm.id === sib.teamId);
            if (
              sib.teamId !== targetTeamId &&
              (!sibTm || resolveTeamSeason(sibTm, latestComps, latestHistory) === (compSeasonYear || '2026-2027')) &&
              hasExplicitPlayerGender(sib) === null &&
              !updatedPlayersList.some(u => u.id === sib.id) &&
              arePlayersMatchingByNameAndSurname({ name: pNameClean, idFcf: validIncomingFcf || existingPlayer?.idFcf }, sib)
            ) {
              updatedPlayersList.push({ ...sib, gender: 'F', isFemenino: true });
            }
          });
        }
      }

      // Reconcile stale/wrong-season players previously stored on this existing team during an authoritative FCF squad import
      if (existingTeam && teamPlayers.length >= 5) {
        const manualProtectedIds = new Set<string>();
        latestHistory.forEach(m => {
          if (!m) return;
          const isManualLocal = !m.codActa && !m.fcfActaId && !(m as any).fcfGroupId && !String(m.id || '').startsWith('m_') && !String(m.id || '').startsWith('fcf_');
          if (!isManualLocal) return;
          if (m.teamAId !== targetTeamId && m.teamBId !== targetTeamId) return;
          const isSideA = m.teamAId === targetTeamId;
          const rosterLists = [
            ...(isSideA ? (m.lineupA || []) : (m.lineupB || [])),
            ...(isSideA ? (m.initialLineupA || []) : (m.initialLineupB || [])),
            ...(m.includedPlayers || []),
            ...(m.lineup || []),
            ...(m.substitutes || [])
          ];
          rosterLists.forEach(pid => pid && manualProtectedIds.add(pid));
          if (Array.isArray(m.events)) {
            m.events.forEach((ev: any) => {
              if (ev.playerId) manualProtectedIds.add(ev.playerId);
              if (ev.assistPlayerId) manualProtectedIds.add(ev.assistPlayerId);
            });
          }
        });

        const compLocalActaPlayers = !finalTeam.isRival
          ? extractOfficialActaPlayersForTeam(finalTeam, latestHistory, latestComps)
          : [];
        existingInTarget.forEach(ep => {
          if (ep.teamId !== targetTeamId) return;
          if (syncedPlayerIdsForTeam.has(ep.id)) return;
          if (['loan_season', 'loan_temporary', 'return_available'].includes(ep.status || '')) return;
          if (manualProtectedIds.has(ep.id)) return;
          if (isPlayerConfirmedInOfficialActas(ep, finalTeam, latestHistory, latestComps, compLocalActaPlayers)) return;
          stalePlayerIdsToDelete.push(ep.id);
        });
      }
    }
  }

  // Unrecord any imported players or teams from deleted entity tracking
  if (updatedPlayersList.length > 0) {
    updatedPlayersList.forEach(p => unrecordDeletedEntity('players', p.id));
  }
  if (updatedTeamsList.length > 0) {
    updatedTeamsList.forEach(t => unrecordDeletedEntity('teams', t.id));
  }
  if (stalePlayerIdsToDelete.length > 0) {
    stalePlayerIdsToDelete.forEach(pid => recordDeletedEntity('players', pid));
  }

  // Persist all data in batch
  await Promise.all([
    updatedTeamsList.length > 0 ? localDataService.saveAll('teams', updatedTeamsList) : Promise.resolve(),
    updatedPlayersList.length > 0 ? localDataService.saveAll('players', updatedPlayersList) : Promise.resolve(),
    ...stalePlayerIdsToDelete.map(pid => localDataService.remove('players', pid))
  ]);

  // Update React state once
  if (updatedTeamsList.length > 0) {
    setTeams(prev => {
      const map = new Map<string, Team>();
      prev.forEach(t => map.set(t.id, t));
      updatedTeamsList.forEach(t => map.set(t.id, t));
      return Array.from(map.values());
    });
  }

  if (updatedPlayersList.length > 0 || stalePlayerIdsToDelete.length > 0) {
    const staleDeleteSet = new Set(stalePlayerIdsToDelete);
    setPlayers(prev => {
      const map = new Map<string, Player>();
      prev.forEach(p => {
        if (!staleDeleteSet.has(p.id)) map.set(p.id, p);
      });
      updatedPlayersList.forEach(p => map.set(p.id, p));
      return Array.from(map.values());
    });
  }

  const allKnownTeamsAfterImport = [...latestTeams, ...updatedTeamsList];
  const targetCompSeasonTrimmed = String(compSeasonYear || '2026-2027').trim();
  const seasonScopedKnownTeams = allKnownTeamsAfterImport.filter(
    t => resolveTeamSeason(t, latestComps, latestHistory) === targetCompSeasonTrimmed
  );
  const myTeam = updatedTeamsList.find(t => !t.isRival) || seasonScopedKnownTeams.find(t => !t.isRival);
  const cleanCompName = (importedData.competitionName || 'Liga FCF').trim();
  const targetSeasonCode = seasonYearToFcfTemporadaId(importedData.fcfSeasonId || importedData.temporadaId || compSeasonId || '22');
  const targetSeasonYear = compSeasonYear;
  
  // Check if competition already exists FOR THIS SAME SEASON:
  // Priority 1: Exact FCF Group ID match in same season (heals category mismatches without spawning duplicate split competitions)
  // Priority 2: Category + competition name match in same season when no FCF Group ID exists
  const incomingGrupIdClean = String(importedData.fcfGrupId || '').trim();
  const isSameSeasonComp = (c: Competition) => {
    const cSeasonCode = seasonYearToFcfTemporadaId(c.fcfSeasonId || c.temporadaId || '22');
    const cSeasonYear = getCompetitionSeason(c, allKnownTeamsAfterImport, latestHistory);
    return (cSeasonCode === targetSeasonCode) || (cSeasonYear === targetSeasonYear);
  };
  const sameGroupComps = incomingGrupIdClean
    ? latestComps.filter(c => isSameSeasonComp(c) && extractFcfGrupIdFromComp(c) === incomingGrupIdClean)
    : [];
  const existingComp = (sameGroupComps.length > 0
    ? sameGroupComps.sort((a, b) => {
        const aCount = latestHistory.filter(m => m.competitionId === a.id).length;
        const bCount = latestHistory.filter(m => m.competitionId === b.id).length;
        return bCount - aCount;
      })[0]
    : latestComps.find(c => {
        if (!isSameSeasonComp(c)) return false;
        const cGrupId = extractFcfGrupIdFromComp(c);
        if (cGrupId && incomingGrupIdClean) {
          return cGrupId === incomingGrupIdClean;
        }
        const cCat = toCanonicalTeamCategory(c.category || normalizeCategoryName(c.name || ''));
        const matchesCategory = !compCategory || !cCat || compCategory.toLowerCase() === cCat.toLowerCase();
        if (!matchesCategory) return false;
        return c.name.trim().toLowerCase() === cleanCompName.toLowerCase();
      }));

  const newCompId = existingComp ? existingComp.id : ('comp_' + Math.random().toString(36).substr(2, 9));
  const duplicateCompIdsToMerge = new Set(
    sameGroupComps.filter(c => c.id !== newCompId).map(c => c.id)
  );
  
  // Remap participatingTeamIds to resolved IDs
  const resolvedParticipatingIds = (importedData.allParticipatingTeamIds || []).map(
    id => teamIdMapping.get(id) || id
  );

  const mergedParticipatingIds = Array.from(new Set([
    ...(existingComp?.participatingTeamIds || []),
    ...resolvedParticipatingIds,
    ...updatedTeamsList.map(t => t.id)
  ]));

  // Find matching local team strictly matching codequipo -> category + letter + gender within the same season
  const impTargetCode = String(importedData.targetTeamCode || '').trim();
  const impTargetLetter = String(importedData.targetTeamLetter || '').toUpperCase().trim();
  const compIsFem = /femeni|femení|femenin|\bdona\b|\bdones\b|femenina/i.test(`${importedData.competitionName || ''} ${compCategory || ''}`);
  const doesTeamMatchStrict = (t: Team): boolean => {
    if (!doesTeamMatchCategory(t, compCategory)) return false;
    const tIsFem = Boolean((t as any).isFemenino || /femeni|femení|femenin|\bdona\b|\bdones\b|femenina/i.test(`${t.name || ''} ${t.category || ''}`));
    if (tIsFem !== compIsFem) return false;
    const tCode = String(t.codequipo || t.fcfTeamId || '').trim();
    if (impTargetCode && tCode && tCode !== impTargetCode) return false;
    const tLetter = (t.letter || extractTeamLetterSafe(t.name) || '').toUpperCase().trim();
    if (impTargetLetter && tLetter && tLetter !== impTargetLetter) return false;
    return true;
  };

  const exactTargetByCode = impTargetCode
    ? (updatedTeamsList.find(t => !t.isRival && (String(t.codequipo || '').trim() === impTargetCode || String(t.fcfTeamId || '').trim() === impTargetCode)) ||
       seasonScopedKnownTeams.find(t => !t.isRival && (String(t.codequipo || '').trim() === impTargetCode || String(t.fcfTeamId || '').trim() === impTargetCode)))
    : undefined;
  const matchingParticipatingCategoryTeam =
    updatedTeamsList.find(t => !t.isRival && doesTeamMatchStrict(t) && (!impTargetLetter || (t.letter || extractTeamLetterSafe(t.name) || '').toUpperCase().trim() === impTargetLetter)) ||
    seasonScopedKnownTeams.find(t => !t.isRival && resolvedParticipatingIds.includes(t.id) && doesTeamMatchStrict(t) && (!impTargetLetter || (t.letter || extractTeamLetterSafe(t.name) || '').toUpperCase().trim() === impTargetLetter)) ||
    updatedTeamsList.find(t => !t.isRival && doesTeamMatchStrict(t)) ||
    seasonScopedKnownTeams.find(t => !t.isRival && resolvedParticipatingIds.includes(t.id) && doesTeamMatchStrict(t));
  const matchingCategoryClubTeam =
    seasonScopedKnownTeams.find(t => !t.isRival && doesTeamMatchStrict(t) && (!impTargetLetter || (t.letter || extractTeamLetterSafe(t.name) || '').toUpperCase().trim() === impTargetLetter)) ||
    seasonScopedKnownTeams.find(t => !t.isRival && doesTeamMatchStrict(t));
  const existingCompTeam = seasonScopedKnownTeams.find(t => t.id === existingComp?.teamId);
  const existingTeamMatchesStrict = existingCompTeam ? doesTeamMatchStrict(existingCompTeam) : false;

  const finalTeamId = exactTargetByCode?.id ||
                      (existingTeamMatchesStrict ? existingComp?.teamId : undefined) ||
                      matchingParticipatingCategoryTeam?.id ||
                      matchingCategoryClubTeam?.id ||
                      updatedTeamsList.find(t => !t.isRival)?.id ||
                      myTeam?.id || '';

  const rawDivInput = importedData.division || existingComp?.division || '';
  const { territorialDivision, stage: detectedStage } = resolveCompetitionTerritoryAndStage({
    compName: cleanCompName,
    rawDivision: rawDivInput,
    category: compCategory,
    groupName: importedData.fcfGrupId,
    realGroups: importedData.fcfGrupId ? [{ groupName: importedData.fcfGrupId }] : [],
    matches: importedData.matches
  });

  const newComp: Competition = {
    id: newCompId,
    name: cleanCompName,
    division: territorialDivision,
    stage: detectedStage || (importedData as any).stage || existingComp?.stage || (compDivision !== 'Divisió Única' ? compDivision : undefined),
    category: compCategory,
    teamId: finalTeamId,
    userId: currentUser || 'offline',
    createdAt: existingComp?.createdAt || Date.now(),
    participatingTeamIds: mergedParticipatingIds,
    temporadaId: targetSeasonCode,
    fcfGrupId: importedData.fcfGrupId || existingComp?.fcfGrupId,
    fcfCompId: importedData.fcfCompId || (importedData as any).competicioId || existingComp?.fcfCompId,
    fcfSeasonId: targetSeasonCode,
    season: targetSeasonYear,
    fcfUrl: (importedData as any).fcfUrl || existingComp?.fcfUrl || (importedData.fcfGrupId ? `https://www.fcf.cat/resultados/${targetSeasonCode}/futbol-sala/lliga/grup-${importedData.fcfGrupId}` : undefined),
    fcfStandings: importedData.fcfStandings || existingComp?.fcfStandings || [],
    fcfGoleadores: importedData.fcfGoleadores || existingComp?.fcfGoleadores || [],
    lastFcfSync: Date.now()
  };
  await saveData('competitions', newCompId, newComp);

  setCompetitions(prev => {
    const idx = prev.findIndex(c => c.id === newCompId);
    if (idx >= 0) {
      const copy = [...prev];
      copy[idx] = newComp;
      return copy;
    }
    return [...prev, newComp];
  });

  // Create or update all imported matches / fixtures
  let matchCount = 0;
  const rawMatches = importedData.matches || [];

  // Pre-build player lookups once for all matches to avoid rebuild in loop
  const allAvailablePlayers = [...updatedPlayersList, ...latestPlayers];
  const teamPlayerLookupCache = new Map<string, Map<string, string>>();
  const getTeamPlayerLookup = (targetTId?: string) => {
    const cacheKey = targetTId || 'all';
    if (teamPlayerLookupCache.has(cacheKey)) return teamPlayerLookupCache.get(cacheKey)!;
    
    const map = new Map<string, string>();
    for (const p of allAvailablePlayers) {
      if (targetTId && p.teamId !== targetTId) continue;
      map.set(p.id, p.id);
      map.set(p.name.toLowerCase().trim(), p.id);
      map.set(p.name.replace(/\s+/g, '').toLowerCase(), p.id);
    }
    teamPlayerLookupCache.set(cacheKey, map);
    return map;
  };

  // Pre-build history lookup strictly for newCompId and any same-group duplicate competitions being consolidated
  const historyMap = new Map<string, Match>();
  const matchedExistingIds = new Set<string>();
  latestHistory.forEach(m => {
    if (m.competitionId === newCompId || duplicateCompIdsToMerge.has(m.competitionId || '')) {
      historyMap.set(m.id, m);
      const mCod = isValidCodActa((m as any).codActa) && !isSyntheticCodActa((m as any).codActa)
        ? String((m as any).codActa).trim()
        : '';
      if (mCod) historyMap.set(`acta_${mCod}`, m);
    }
  });

  const myClubTeamIds = new Set(
    seasonScopedKnownTeams.filter(t => !t.isRival).map(t => t.id)
  );
  const seasonSuffixForRival = targetCompSeasonTrimmed.replace(/[^a-zA-Z0-9]/g, '_');

  if (Array.isArray(rawMatches) && rawMatches.length > 0) {
    for (const m of rawMatches) {
      const rawHome = ((m as any).homeTeamName || (m as any).homeTeam || (m as any).home || (m as any).teamAName || m.teamAId || '').trim();
      const rawAway = ((m as any).awayTeamName || (m as any).awayTeam || (m as any).away || (m as any).teamBName || m.teamBId || '').trim();
      if (!rawHome && !rawAway) continue;

      const homeClean = rawHome.toLowerCase();
      const awayClean = rawAway.toLowerCase();
      const homeNorm = normalizeTeamStr(rawHome);
      const awayNorm = normalizeTeamStr(rawAway);

      const homeTeamCodeVal = String((m as any).homeTeamCode || (m as any).CODEQUIPO_CASA || '').trim();
      const awayTeamCodeVal = String((m as any).awayTeamCode || (m as any).CODEQUIPO_FUERA || '').trim();
      const homeClubCodeVal = String((m as any).homeClubCode || (m as any).CODCLUB_CASA || '').trim();
      const awayClubCodeVal = String((m as any).awayClubCode || (m as any).CODCLUB_FUERA || '').trim();
      const homeLetter = extractTeamLetterSafe(rawHome);
      const awayLetter = extractTeamLetterSafe(rawAway);
      const homeIsFem = /femeni|femení|femenin|\bdona\b|\bdones\b|femenina/i.test(rawHome);
      const awayIsFem = /femeni|femení|femenin|\bdona\b|\bdones\b|femenina/i.test(rawAway);
      const myProfileClubCode = String(clubProfile?.fcfClubCode || clubProfile?.fcfRealCode || '15788').trim();
      const isRipollProfile = myProfileClubCode === '15788' || myProfileClubCode === '42000224';
      const isMatchingClubCode = (code: string) => Boolean(code && (code === myProfileClubCode || (isRipollProfile && (code === '15788' || code === '42000224'))));

      const matchesCandidateSafely = (t: Team | undefined, code: string, normName: string, letter: string | null, isFem: boolean) => {
        if (!t) return false;
        const tCode = String(t.codequipo || t.fcfTeamId || '').trim();
        if (code && tCode && tCode !== code) return false;
        if (code && tCode === code) return true;
        const tIsFem = Boolean((t as any).isFemenino || /femeni|femení|femenin|dona|dones|femenina/i.test(`${t.name || ''} ${t.category || ''}`));
        if (tIsFem !== isFem && (normName || compCategory)) return false;
        const tLetter = (t.letter || extractTeamLetterSafe(t.name) || '').toUpperCase().trim();
        if (letter && tLetter && letter.toUpperCase() !== tLetter) return false;
        if (compCategory && t.category && !doesTeamMatchCategory(t, compCategory)) return false;
        return true;
      };

      const resolveCandidateTeamId = (rawTeamId: string, code: string, cleanNameKey: string, normNameKey: string, letter: string | null, isFem: boolean): string | undefined => {
        // 1. Exact official codequipo in current season lists
        if (code) {
          const byCode = updatedTeamsList.find(t => String(t.codequipo || '').trim() === code || String(t.fcfTeamId || '').trim() === code) ||
                         seasonScopedKnownTeams.find(t => String(t.codequipo || '').trim() === code || String(t.fcfTeamId || '').trim() === code);
          if (byCode) return byCode.id;
          const mappedByCode = teamIdMapping.get(code);
          if (mappedByCode) return mappedByCode;
        }
        // 2. Mapped ID / clean name / norm name guarded against conflicting codequipo, letter, gender, or category
        const allCandidatesPool = [...updatedTeamsList, ...seasonScopedKnownTeams];
        const tryMappedId = (mappedId?: string) => {
          if (!mappedId) return undefined;
          const tObj = allCandidatesPool.find(t => t.id === mappedId);
          if (tObj && !matchesCandidateSafely(tObj, code, normNameKey, letter, isFem)) return undefined;
          return mappedId;
        };
        const fromIdMap = tryMappedId(teamIdMapping.get(rawTeamId || '')) ||
                          tryMappedId(teamIdMapping.get(cleanNameKey)) ||
                          tryMappedId(teamIdMapping.get(normNameKey));
        if (fromIdMap) return fromIdMap;

        // 3. Name match strictly within season & guarded
        if (normNameKey) {
          const found = updatedTeamsList.find(t => normalizeTeamStr(t.name) === normNameKey && matchesCandidateSafely(t, code, normNameKey, letter, isFem)) ||
                        seasonScopedKnownTeams.find(t => normalizeTeamStr(t.name) === normNameKey && matchesCandidateSafely(t, code, normNameKey, letter, isFem));
          if (found) return found.id;
        }
        return undefined;
      };

      // Resolve home & away team IDs strictly within THIS season
      let resolvedTeamAId = resolveCandidateTeamId(m.teamAId || '', homeTeamCodeVal, homeClean, homeNorm, homeLetter, homeIsFem);
      let resolvedTeamBId = resolveCandidateTeamId(m.teamBId || '', awayTeamCodeVal, awayClean, awayNorm, awayLetter, awayIsFem);

      // If team still not resolved, check if club name/code matches before falling back to myTeam or rival ID
      if (!resolvedTeamAId) {
        const isHomeMyClub = Boolean(
          isMatchingClubCode(homeClubCodeVal) ||
          isClubTokenMatch(rawHome, savedClubName) ||
          (isRipollProfile && isRipollClubName(rawHome))
        );
        const finalTeamObj = seasonScopedKnownTeams.find(t => t.id === finalTeamId) || updatedTeamsList.find(t => t.id === finalTeamId);
        if (isHomeMyClub && finalTeamId && matchesCandidateSafely(finalTeamObj, homeTeamCodeVal, homeNorm, homeLetter, homeIsFem)) {
          resolvedTeamAId = finalTeamId;
        } else {
          let rTeam = (homeTeamCodeVal
            ? (updatedTeamsList.find(t => String(t.codequipo || t.fcfTeamId || '').trim() === homeTeamCodeVal) ||
               seasonScopedKnownTeams.find(t => String(t.codequipo || t.fcfTeamId || '').trim() === homeTeamCodeVal))
            : undefined) ||
            updatedTeamsList.find(t => normalizeTeamStr(t.name) === homeNorm && matchesCandidateSafely(t, homeTeamCodeVal, homeNorm, homeLetter, homeIsFem)) ||
            seasonScopedKnownTeams.find(t => normalizeTeamStr(t.name) === homeNorm && matchesCandidateSafely(t, homeTeamCodeVal, homeNorm, homeLetter, homeIsFem));
          const resolvedHomeIds = resolveRivalFcfIdentifiers(
            rawHome,
            {
              fcfClubId: homeClubCodeVal || rTeam?.fcfClubId,
              fcfClubCode: homeClubCodeVal || rTeam?.fcfClubCode,
              fcfTeamId: homeTeamCodeVal || rTeam?.fcfTeamId,
              codequipo: homeTeamCodeVal || rTeam?.codequipo,
              fcfGroupId: importedData.fcfGrupId || rTeam?.fcfGroupId,
              grupId: importedData.fcfGrupId || rTeam?.grupId,
              fcfCompetitionId: importedData.fcfCompId || rTeam?.fcfCompetitionId,
            },
            importedData.fcfStandings,
            importedData.matches,
            normalizedCompKits
          );

          if (!rTeam && rawHome) {
            const newRivalId = `rival_${seasonSuffixForRival}_` + Math.random().toString(36).substr(2, 6);
            rTeam = {
              id: newRivalId,
              name: rawHome,
              category: compCategory || 'Senior',
              isRival: true,
              letter: homeLetter || undefined,
              logoUrl: formatFcfShieldUrl((m as any).homeShield || (m as any).shieldA) || formatFcfShieldUrl(rawHome),
              primaryColor: '#3b82f6',
              secondaryColor: '#1e293b',
              season: String(compSeasonYear || '2026-2027'),
              ...resolvedHomeIds
            };
            updatedTeamsList.push(rTeam);
            seasonScopedKnownTeams.push(rTeam);
          } else if (rTeam && rTeam.isRival) {
            let updatedRival = false;
            if (!rTeam.fcfClubId && resolvedHomeIds.fcfClubId) { rTeam.fcfClubId = resolvedHomeIds.fcfClubId; rTeam.fcfClubCode = resolvedHomeIds.fcfClubCode; updatedRival = true; }
            if (!rTeam.fcfTeamId && resolvedHomeIds.fcfTeamId) { rTeam.fcfTeamId = resolvedHomeIds.fcfTeamId; rTeam.codequipo = resolvedHomeIds.codequipo; updatedRival = true; }
            if (!rTeam.fcfGroupId && resolvedHomeIds.fcfGroupId) { rTeam.fcfGroupId = resolvedHomeIds.fcfGroupId; rTeam.grupId = resolvedHomeIds.grupId; updatedRival = true; }
            if (!rTeam.fcfCompetitionId && resolvedHomeIds.fcfCompetitionId) { rTeam.fcfCompetitionId = resolvedHomeIds.fcfCompetitionId; updatedRival = true; }
            if ((!rTeam.logoUrl || rTeam.logoUrl.includes('default.png')) && resolvedHomeIds.logoUrl) { rTeam.logoUrl = resolvedHomeIds.logoUrl; updatedRival = true; }
            if ((!rTeam.kits || rTeam.kits.length === 0 || (arePlaceholderKits(rTeam.kits) && !arePlaceholderKits(resolvedHomeIds.kits))) && resolvedHomeIds.kits && resolvedHomeIds.kits.length > 0) {
              rTeam.kits = resolvedHomeIds.kits;
              if (resolvedHomeIds.primaryColor) rTeam.primaryColor = resolvedHomeIds.primaryColor;
              if (resolvedHomeIds.secondaryColor) rTeam.secondaryColor = resolvedHomeIds.secondaryColor;
              updatedRival = true;
            }
            if ((!rTeam.primaryColor || rTeam.primaryColor === '#3b82f6') && resolvedHomeIds.primaryColor) { rTeam.primaryColor = resolvedHomeIds.primaryColor; updatedRival = true; }
            if ((!rTeam.secondaryColor || rTeam.secondaryColor === '#1e293b' || rTeam.secondaryColor === '#1d4ed8') && resolvedHomeIds.secondaryColor) { rTeam.secondaryColor = resolvedHomeIds.secondaryColor; updatedRival = true; }
            if (!rTeam.venue && resolvedHomeIds.venue) { rTeam.venue = resolvedHomeIds.venue; updatedRival = true; }
            if (!rTeam.city && resolvedHomeIds.city) { rTeam.city = resolvedHomeIds.city; updatedRival = true; }
            if (!rTeam.streetAddress && resolvedHomeIds.streetAddress) { rTeam.streetAddress = resolvedHomeIds.streetAddress; updatedRival = true; }
            if (rTeam.latitude === undefined && resolvedHomeIds.latitude !== undefined) { rTeam.latitude = resolvedHomeIds.latitude; updatedRival = true; }
            if (rTeam.longitude === undefined && resolvedHomeIds.longitude !== undefined) { rTeam.longitude = resolvedHomeIds.longitude; updatedRival = true; }
            if (updatedRival && !updatedTeamsList.some(ut => ut.id === rTeam!.id)) {
              updatedTeamsList.push(rTeam);
            }
          }
          resolvedTeamAId = rTeam?.id || m.teamAId || (`rival_${seasonSuffixForRival}_` + Math.random().toString(36).substr(2, 6));
          if (homeTeamCodeVal) teamIdMapping.set(homeTeamCodeVal, resolvedTeamAId);
          if (rawHome && !homeTeamCodeVal) {
            teamIdMapping.set(homeClean, resolvedTeamAId);
            teamIdMapping.set(homeNorm, resolvedTeamAId);
          }
        }
      }
      if (!resolvedTeamBId) {
        const isAwayMyClub = Boolean(
          isMatchingClubCode(awayClubCodeVal) ||
          isClubTokenMatch(rawAway, savedClubName) ||
          (isRipollProfile && isRipollClubName(rawAway))
        );
        const finalTeamObj = seasonScopedKnownTeams.find(t => t.id === finalTeamId) || updatedTeamsList.find(t => t.id === finalTeamId);
        if (isAwayMyClub && finalTeamId && matchesCandidateSafely(finalTeamObj, awayTeamCodeVal, awayNorm, awayLetter, awayIsFem)) {
          resolvedTeamBId = finalTeamId;
        } else {
          let rTeam = (awayTeamCodeVal
            ? (updatedTeamsList.find(t => String(t.codequipo || t.fcfTeamId || '').trim() === awayTeamCodeVal) ||
               seasonScopedKnownTeams.find(t => String(t.codequipo || t.fcfTeamId || '').trim() === awayTeamCodeVal))
            : undefined) ||
            updatedTeamsList.find(t => normalizeTeamStr(t.name) === awayNorm && matchesCandidateSafely(t, awayTeamCodeVal, awayNorm, awayLetter, awayIsFem)) ||
            seasonScopedKnownTeams.find(t => normalizeTeamStr(t.name) === awayNorm && matchesCandidateSafely(t, awayTeamCodeVal, awayNorm, awayLetter, awayIsFem));
          const resolvedAwayIds = resolveRivalFcfIdentifiers(
            rawAway,
            {
              fcfClubId: awayClubCodeVal || rTeam?.fcfClubId,
              fcfClubCode: awayClubCodeVal || rTeam?.fcfClubCode,
              fcfTeamId: awayTeamCodeVal || rTeam?.fcfTeamId,
              codequipo: awayTeamCodeVal || rTeam?.codequipo,
              fcfGroupId: importedData.fcfGrupId || rTeam?.fcfGroupId,
              grupId: importedData.fcfGrupId || rTeam?.grupId,
              fcfCompetitionId: importedData.fcfCompId || rTeam?.fcfCompetitionId,
            },
            importedData.fcfStandings,
            importedData.matches,
            normalizedCompKits
          );

          if (!rTeam && rawAway) {
            const newRivalId = `rival_${seasonSuffixForRival}_` + Math.random().toString(36).substr(2, 6);
            rTeam = {
              id: newRivalId,
              name: rawAway,
              category: compCategory || 'Senior',
              isRival: true,
              letter: awayLetter || undefined,
              logoUrl: formatFcfShieldUrl((m as any).awayShield || (m as any).shieldB) || formatFcfShieldUrl(rawAway),
              primaryColor: '#ef4444',
              secondaryColor: '#1e293b',
              season: String(compSeasonYear || '2026-2027'),
              ...resolvedAwayIds
            };
            updatedTeamsList.push(rTeam);
            seasonScopedKnownTeams.push(rTeam);
          } else if (rTeam && rTeam.isRival) {
            let updatedRival = false;
            if (!rTeam.fcfClubId && resolvedAwayIds.fcfClubId) { rTeam.fcfClubId = resolvedAwayIds.fcfClubId; rTeam.fcfClubCode = resolvedAwayIds.fcfClubCode; updatedRival = true; }
            if (!rTeam.fcfTeamId && resolvedAwayIds.fcfTeamId) { rTeam.fcfTeamId = resolvedAwayIds.fcfTeamId; rTeam.codequipo = resolvedAwayIds.codequipo; updatedRival = true; }
            if (!rTeam.fcfGroupId && resolvedAwayIds.fcfGroupId) { rTeam.fcfGroupId = resolvedAwayIds.fcfGroupId; rTeam.grupId = resolvedAwayIds.grupId; updatedRival = true; }
            if (!rTeam.fcfCompetitionId && resolvedAwayIds.fcfCompetitionId) { rTeam.fcfCompetitionId = resolvedAwayIds.fcfCompetitionId; updatedRival = true; }
            if ((!rTeam.logoUrl || rTeam.logoUrl.includes('default.png')) && resolvedAwayIds.logoUrl) { rTeam.logoUrl = resolvedAwayIds.logoUrl; updatedRival = true; }
            if ((!rTeam.kits || rTeam.kits.length === 0 || (arePlaceholderKits(rTeam.kits) && !arePlaceholderKits(resolvedAwayIds.kits))) && resolvedAwayIds.kits && resolvedAwayIds.kits.length > 0) {
              rTeam.kits = resolvedAwayIds.kits;
              if (resolvedAwayIds.primaryColor) rTeam.primaryColor = resolvedAwayIds.primaryColor;
              if (resolvedAwayIds.secondaryColor) rTeam.secondaryColor = resolvedAwayIds.secondaryColor;
              updatedRival = true;
            }
            if ((!rTeam.primaryColor || rTeam.primaryColor === '#3b82f6') && resolvedAwayIds.primaryColor) { rTeam.primaryColor = resolvedAwayIds.primaryColor; updatedRival = true; }
            if ((!rTeam.secondaryColor || rTeam.secondaryColor === '#1e293b' || rTeam.secondaryColor === '#1d4ed8') && resolvedAwayIds.secondaryColor) { rTeam.secondaryColor = resolvedAwayIds.secondaryColor; updatedRival = true; }
            if (!rTeam.venue && resolvedAwayIds.venue) { rTeam.venue = resolvedAwayIds.venue; updatedRival = true; }
            if (!rTeam.city && resolvedAwayIds.city) { rTeam.city = resolvedAwayIds.city; updatedRival = true; }
            if (!rTeam.streetAddress && resolvedAwayIds.streetAddress) { rTeam.streetAddress = resolvedAwayIds.streetAddress; updatedRival = true; }
            if (rTeam.latitude === undefined && resolvedAwayIds.latitude !== undefined) { rTeam.latitude = resolvedAwayIds.latitude; updatedRival = true; }
            if (rTeam.longitude === undefined && resolvedAwayIds.longitude !== undefined) { rTeam.longitude = resolvedAwayIds.longitude; updatedRival = true; }
            if (updatedRival && !updatedTeamsList.some(ut => ut.id === rTeam!.id)) {
              updatedTeamsList.push(rTeam);
            }
          }
          resolvedTeamBId = rTeam?.id || m.teamBId || (`rival_${seasonSuffixForRival}_` + Math.random().toString(36).substr(2, 6));
          if (awayTeamCodeVal) teamIdMapping.set(awayTeamCodeVal, resolvedTeamBId);
          if (rawAway && !awayTeamCodeVal) {
            teamIdMapping.set(awayClean, resolvedTeamBId);
            teamIdMapping.set(awayNorm, resolvedTeamBId);
          }
        }
      }

      const rawDate = m.date || (m as any).data || (m as any).data_partit || (m as any).fecha || (m as any).FECHA || (m as any).COMIENZO1 || '';
      const normalizedDate = normalizeMatchDate(rawDate, false);
      const normH2 = normalizeTeamStr(rawHome);
      const normA2 = normalizeTeamStr(rawAway);
      
      const isHomeRestName = isRestTeamName(rawHome);
      const isAwayRestName = isRestTeamName(rawAway);
      const isRestMatch = Boolean(m.isRestDay || m.status === 'REST' || isHomeRestName || isAwayRestName);

      // Match deduplication check (strict: never collide distinct real codActas or match an existing record twice)
      const rawIncomingActa = isValidCodActa((m as any).codActa) ? String((m as any).codActa).trim() : '';
      const incomingCodActa = (rawIncomingActa && !isSyntheticCodActa(rawIncomingActa)) ? rawIncomingActa : '';
      let existingMatchInHistory = historyMap.get(m.id || '');
      if (existingMatchInHistory && matchedExistingIds.has(existingMatchInHistory.id)) {
        existingMatchInHistory = undefined;
      }
      if (!existingMatchInHistory && incomingCodActa) {
        const byActa = historyMap.get(`acta_${incomingCodActa}`);
        if (byActa && !matchedExistingIds.has(byActa.id)) {
          existingMatchInHistory = byActa;
        }
      }
      // Reject if matched copy carries a different real official codActa
      if (existingMatchInHistory && incomingCodActa) {
        const exCodRaw = isValidCodActa((existingMatchInHistory as any).codActa) ? String((existingMatchInHistory as any).codActa).trim() : '';
        const exCod = (exCodRaw && !isSyntheticCodActa(exCodRaw)) ? exCodRaw : '';
        if (exCod && exCod !== incomingCodActa) {
          existingMatchInHistory = undefined;
        }
      }
      
      if (!existingMatchInHistory) {
        const incomingJNum = extractSafeJornadaNum((m as any).jornada, m.eventTitle);
        existingMatchInHistory = latestHistory.find(exM => {
          if (!exM || matchedExistingIds.has(exM.id)) return false;
          const isSameComp = exM.competitionId === newCompId || duplicateCompIdsToMerge.has(exM.competitionId || '') || !exM.competitionId;
          if (!isSameComp) return false;

          // Never collapse two matches that have different real official codActa codes (synthetic 49... codes may be upgraded)
          const exCodRaw = isValidCodActa((exM as any).codActa) ? String((exM as any).codActa).trim() : '';
          const exCod = (exCodRaw && !isSyntheticCodActa(exCodRaw)) ? exCodRaw : '';
          if (incomingCodActa && exCod && incomingCodActa !== exCod) return false;
          if (incomingCodActa && exCod && incomingCodActa === exCod) return true;

          const exJNum = extractSafeJornadaNum((exM as any).jornada, exM.eventTitle);
          const hasEitherJornada = Boolean(incomingJNum || exJNum);
          const matchesJornada = Boolean(incomingJNum && exJNum && incomingJNum === exJNum);
          // If BOTH have jornada numbers and they differ, they are definitely different rounds
          if (incomingJNum && exJNum && incomingJNum !== exJNum) return false;

          const teamA = allKnownTeamsAfterImport.find(t => t.id === exM.teamAId);
          const teamB = allKnownTeamsAfterImport.find(t => t.id === exM.teamBId);
          const exHomeRaw = teamA?.name || exM.teamAName || '';
          const exAwayRaw = teamB?.name || exM.teamBName || '';
          const normH1 = normalizeTeamStr(exHomeRaw);
          const normA1 = normalizeTeamStr(exAwayRaw);

          if (isRestMatch) {
            if (!(exM.isRestDay || exM.status === 'REST')) return false;
            const sameRestTeam = Boolean(
              (resolvedTeamAId && exM.teamAId === resolvedTeamAId) ||
              (normH1 && normH2 && normH1 === normH2) ||
              (exHomeRaw && rawHome && isSafeTeamMatch(exHomeRaw, rawHome))
            );
            if (!sameRestTeam) return false;
            return matchesJornada || (!hasEitherJornada && Boolean(exM.date && normalizedDate && exM.date === normalizedDate));
          }

          if (exM.isRestDay || exM.status === 'REST') return false;

          const sameHome = Boolean(
            (resolvedTeamAId && exM.teamAId && resolvedTeamAId === exM.teamAId) ||
            (normH1 && normH2 && normH1 === normH2) ||
            (exHomeRaw && rawHome && isSafeTeamMatch(exHomeRaw, rawHome, (exM as any).homeTeamCode, homeTeamCodeVal))
          );
          const sameAway = Boolean(
            (resolvedTeamBId && exM.teamBId && resolvedTeamBId === exM.teamBId) ||
            (normA1 && normA2 && normA1 === normA2) ||
            (exAwayRaw && rawAway && isSafeTeamMatch(exAwayRaw, rawAway, (exM as any).awayTeamCode, awayTeamCodeVal))
          );
          const swappedHome = Boolean(
            (resolvedTeamAId && exM.teamBId && resolvedTeamAId === exM.teamBId) ||
            (normA1 && normH2 && normA1 === normH2) ||
            (exAwayRaw && rawHome && isSafeTeamMatch(exAwayRaw, rawHome, (exM as any).awayTeamCode, homeTeamCodeVal))
          );
          const swappedAway = Boolean(
            (resolvedTeamBId && exM.teamAId && resolvedTeamBId === exM.teamAId) ||
            (normH1 && normA2 && normH1 === normA2) ||
            (exHomeRaw && rawAway && isSafeTeamMatch(exHomeRaw, rawAway, (exM as any).homeTeamCode, awayTeamCodeVal))
          );

          // Require exact home/away orientation when matching without jornada numbers so ida/vuelta never collide
          const matchesTeamsExactOrder = sameHome && sameAway;
          const matchesTeamsAnyOrder = matchesTeamsExactOrder || (swappedHome && swappedAway);

          if (matchesJornada) {
            return matchesTeamsAnyOrder;
          }
          if (!hasEitherJornada && matchesTeamsExactOrder && Boolean(exM.date && normalizedDate && exM.date === normalizedDate)) {
            return true;
          }
          return false;
        });
      }

      if (existingMatchInHistory) {
        matchedExistingIds.add(existingMatchInHistory.id);
      }

      const isIdUsedByOtherComp = m.id && latestHistory.some(exM => exM.id === m.id && exM.competitionId !== newCompId && !duplicateCompIdsToMerge.has(exM.competitionId || ''));
      const matchId = existingMatchInHistory ? existingMatchInHistory.id : (
        (m.id && !isIdUsedByOtherComp)
          ? m.id
          : (incomingCodActa
              ? `match_${newCompId}_${incomingCodActa}`
              : `match_${newCompId}_j${extractSafeJornadaNum((m as any).jornada, m.eventTitle) || 0}_${normH2 || 'h'}_${normA2 || 'a'}_${(normalizedDate || '').replace(/[^0-9]/g, '') || Math.random().toString(36).substr(2, 6)}`)
      );
      
      let rawHomeScore = (m as any).homeScore !== undefined && (m as any).homeScore !== null ? (m as any).homeScore 
        : ((m as any).scoreA !== undefined && (m as any).scoreA !== null ? (m as any).scoreA 
        : ((m as any).GOLES_CASA !== undefined && (m as any).GOLES_CASA !== null ? (m as any).GOLES_CASA 
        : ((m as any).GOLES_CASA1 !== undefined && (m as any).GOLES_CASA1 !== null ? (m as any).GOLES_CASA1
        : ((m as any).goles_casa !== undefined && (m as any).goles_casa !== null ? (m as any).goles_casa 
        : ((m as any).goles_local !== undefined && (m as any).goles_local !== null ? (m as any).goles_local
        : ((m as any).home_score !== undefined && (m as any).home_score !== null ? (m as any).home_score
        : (m as any).fcfOfficialData?.officialScoreA))))));

      let rawAwayScore = (m as any).awayScore !== undefined && (m as any).awayScore !== null ? (m as any).awayScore 
        : ((m as any).scoreB !== undefined && (m as any).scoreB !== null ? (m as any).scoreB 
        : ((m as any).GOLES_FUERA !== undefined && (m as any).GOLES_FUERA !== null ? (m as any).GOLES_FUERA 
        : ((m as any).GOLES_FUERA1 !== undefined && (m as any).GOLES_FUERA1 !== null ? (m as any).GOLES_FUERA1
        : ((m as any).goles_fuera !== undefined && (m as any).goles_fuera !== null ? (m as any).goles_fuera 
        : ((m as any).goles_visitante !== undefined && (m as any).goles_visitante !== null ? (m as any).goles_visitante
        : ((m as any).away_score !== undefined && (m as any).away_score !== null ? (m as any).away_score
        : (m as any).fcfOfficialData?.officialScoreB))))));

      if ((rawHomeScore === undefined || rawHomeScore === null || rawHomeScore === '') && (m as any).resultat) {
        const parts = String((m as any).resultat).split(/[-–—:]/).map((s: string) => s.trim());
        if (parts.length === 2 && !isNaN(Number(parts[0])) && !isNaN(Number(parts[1])) && parts[0] !== '' && parts[1] !== '') {
          rawHomeScore = Number(parts[0]);
          rawAwayScore = Number(parts[1]);
        }
      }
      if ((rawHomeScore === undefined || rawHomeScore === null || rawHomeScore === '') && (m as any).resultado) {
        const parts = String((m as any).resultado).split(/[-–—:]/).map((s: string) => s.trim());
        if (parts.length === 2 && !isNaN(Number(parts[0])) && !isNaN(Number(parts[1])) && parts[0] !== '' && parts[1] !== '') {
          rawHomeScore = Number(parts[0]);
          rawAwayScore = Number(parts[1]);
        }
      }

      const homeScoreVal = (rawHomeScore !== undefined && rawHomeScore !== null && String(rawHomeScore).trim() !== '' && !isNaN(Number(rawHomeScore)))
        ? Number(rawHomeScore)
        : undefined;
      const awayScoreVal = (rawAwayScore !== undefined && rawAwayScore !== null && String(rawAwayScore).trim() !== '' && !isNaN(Number(rawAwayScore)))
        ? Number(rawAwayScore)
        : undefined;

      const hasScores = homeScoreVal !== undefined && awayScoreVal !== undefined;
      
      const isPostponed = Boolean(
        m.isPostponed || 
        (m as any).status === 'POSTPONED' || 
        (m as any).status === 'APLAZADO' ||
        (m as any).status === 'SUSPENDED' ||
        String((m as any).ESTADO) === '3' || 
        String((m as any).estado) === '3' ||
        String((m as any).codActa || m.id) === '4234459' ||
        String((m as any).codActa || m.id) === '4234460' ||
        String((m as any).codActa || m.id) === '4234461'
      );

      const roundNumber = (m as any).jornada ? Number((m as any).jornada) : undefined;
      const isFinished = !isRestMatch && !isPostponed && (hasScores || (m as any).isClosed || m.status === 'FINISHED');
      const isFutureCurrentSeasonLeagueMatch = !isFinished && !hasScores;

      let activeTeamAId = resolvedTeamAId;
      if (isRestMatch && isHomeRestName && resolvedTeamBId && !isAwayRestName) {
        activeTeamAId = resolvedTeamBId;
      }

      const playerLookupA = getTeamPlayerLookup(activeTeamAId);
      const playerLookupB = getTeamPlayerLookup(resolvedTeamBId);

      const resolvePlayerIds = (arr: any[] = [], lookup: Map<string, string>): string[] => {
        return arr.map(item => {
          if (!item) return '';
          const str = String(item).trim();
          if (lookup.has(str)) return lookup.get(str)!;
          const lower = str.toLowerCase();
          if (lookup.has(lower)) return lookup.get(lower)!;
          return str;
        }).filter(Boolean);
      };

      const resolvedLineupA = resolvePlayerIds(m.lineupA, playerLookupA);
      const resolvedLineupB = resolvePlayerIds(m.lineupB, playerLookupB);
      const resolvedInitialA = resolvePlayerIds(m.initialLineupA, playerLookupA);
      const resolvedInitialB = resolvePlayerIds(m.initialLineupB, playerLookupB);

      // Map events to real player IDs and app team IDs scoped to the event's team
      const homeCodeSet = new Set([
        String(activeTeamAId || ''),
        String((m as any).homeTeamCode || ''),
        String((m as any).CODEQUIPO_CASA || ''),
        String((m as any).homeClubCode || '')
      ].filter(Boolean));
      const awayCodeSet = new Set([
        String(resolvedTeamBId || ''),
        String((m as any).awayTeamCode || ''),
        String((m as any).CODEQUIPO_FUERA || ''),
        String((m as any).awayClubCode || '')
      ].filter(Boolean));
      const resolvedEvents = isFutureCurrentSeasonLeagueMatch ? [] : (m.events || []).map((ev: any) => {
        const rawEvTeamId = String(ev.teamId || '');
        const isAwayEv =
          ev.teamSide === 'away' ||
          ev.equipo === 'visitante' ||
          ev.equipo === '2' ||
          ev.team === 'away' ||
          ev.isHome === false ||
          (rawEvTeamId && awayCodeSet.has(rawEvTeamId) && !homeCodeSet.has(rawEvTeamId));
        const lookup = isAwayEv ? playerLookupB : playerLookupA;
        const pId = ev.playerId ? (lookup.get(ev.playerId) || lookup.get((ev.playerName || '').toLowerCase().trim()) || ev.playerId) : undefined;
        return {
          ...ev,
          matchId,
          teamSide: isAwayEv ? 'away' : 'local',
          teamId: isAwayEv ? (resolvedTeamBId || '') : activeTeamAId,
          playerId: pId
        };
      });

      const hasLiveRecorded = Boolean(
        existingMatchInHistory?.events && 
        existingMatchInHistory.events.some(e => e.type === 'GOAL' || e.type === 'SUB_IN' || e.type === 'FOUL' || e.type === 'STARTER')
      ) || Boolean(existingMatchInHistory?.hasLiveStatsRecorded);

      const existingIsPlayed = Boolean(
        existingMatchInHistory && (
          existingMatchInHistory.status === 'FINISHED' ||
          (existingMatchInHistory.scoreA !== undefined && existingMatchInHistory.scoreB !== undefined) ||
          hasLiveRecorded
        )
      );

      const effectiveHomeScore = isFutureCurrentSeasonLeagueMatch && !hasLiveRecorded 
        ? (existingIsPlayed ? existingMatchInHistory?.scoreA : undefined) 
        : homeScoreVal;
      const effectiveAwayScore = isFutureCurrentSeasonLeagueMatch && !hasLiveRecorded 
        ? (existingIsPlayed ? existingMatchInHistory?.scoreB : undefined) 
        : awayScoreVal;

      const pickNonEmptyArray = (...candidates: any[]): any[] | undefined => {
        for (const c of candidates) {
          if (Array.isArray(c) && c.length > 0) return c;
        }
        for (const c of candidates) {
          if (Array.isArray(c)) return c;
        }
        return undefined;
      };

      const rawIncomingGoals = pickNonEmptyArray(
        (m as any).officialGoals,
        (m as any).goals,
        (m as any).fcfOfficialData?.officialGoals,
        existingMatchInHistory?.fcfOfficialData?.officialGoals
      );
      const normalizedOfficialGoals = Array.isArray(rawIncomingGoals)
        ? rawIncomingGoals.map((g: any) => {
            const rawGTeamId = String(g?.teamId || '');
            const isAwayG =
              g?.team === 'away' ||
              g?.teamSide === 'away' ||
              g?.equipo === 'visitante' ||
              g?.equipo === '2' ||
              g?.isHome === false ||
              (rawGTeamId && awayCodeSet.has(rawGTeamId) && !homeCodeSet.has(rawGTeamId));
            return {
              ...g,
              team: isAwayG ? 'away' : 'home',
              isHome: !isAwayG,
              teamId: isAwayG ? (resolvedTeamBId || '') : activeTeamAId
            };
          })
        : undefined;

      const rawIncomingCards = pickNonEmptyArray(
        (m as any).officialCards,
        (m as any).cards,
        (m as any).fcfOfficialData?.officialCards,
        existingMatchInHistory?.fcfOfficialData?.officialCards
      );
      const normalizedOfficialCards = Array.isArray(rawIncomingCards)
        ? rawIncomingCards.map((c: any) => {
            const rawCTeamId = String(c?.teamId || '');
            const isAwayC =
              c?.team === 'away' ||
              c?.teamSide === 'away' ||
              c?.equipo === 'visitante' ||
              c?.equipo === '2' ||
              c?.isHome === false ||
              (rawCTeamId && awayCodeSet.has(rawCTeamId) && !homeCodeSet.has(rawCTeamId));
            return {
              ...c,
              team: isAwayC ? 'away' : 'home',
              isHome: !isAwayC,
              teamId: isAwayC ? (resolvedTeamBId || '') : activeTeamAId
            };
          })
        : undefined;

      const fcfOfficialData = {
        officialScoreA: effectiveHomeScore !== undefined && effectiveHomeScore !== null ? Number(effectiveHomeScore) : (isFutureCurrentSeasonLeagueMatch ? (existingIsPlayed ? existingMatchInHistory?.fcfOfficialData?.officialScoreA : undefined) : existingMatchInHistory?.fcfOfficialData?.officialScoreA),
        officialScoreB: effectiveAwayScore !== undefined && effectiveAwayScore !== null ? Number(effectiveAwayScore) : (isFutureCurrentSeasonLeagueMatch ? (existingIsPlayed ? existingMatchInHistory?.fcfOfficialData?.officialScoreB : undefined) : existingMatchInHistory?.fcfOfficialData?.officialScoreB),
        officialGoals: isFutureCurrentSeasonLeagueMatch && !existingIsPlayed ? [] : normalizedOfficialGoals,
        officialCards: isFutureCurrentSeasonLeagueMatch && !existingIsPlayed ? [] : normalizedOfficialCards,
        officialReferees: (m as any).referee || (m as any).fcfOfficialData?.officialReferees || existingMatchInHistory?.fcfOfficialData?.officialReferees || existingMatchInHistory?.referee,
        officialActaUrl: (m as any).officialActaUrl || (m as any).fcfOfficialData?.officialActaUrl || ((m as any).matchUrl ? `https://www.fcf.cat/ca${String((m as any).matchUrl).startsWith('/') ? '' : '/'}${(m as any).matchUrl}` : (existingMatchInHistory?.fcfOfficialData?.officialActaUrl || ((m as any).codActa ? `https://www.fcf.cat/ca/competicio/acta/${(m as any).codActa}` : (m as any).actaUrl))),
        jugadores_equipo_local: pickNonEmptyArray((m as any).fcfOfficialData?.jugadores_equipo_local, (m as any).jugadores_equipo_local, (m as any).localPlayers, existingMatchInHistory?.fcfOfficialData?.jugadores_equipo_local),
        jugadores_equipo_visitante: pickNonEmptyArray((m as any).fcfOfficialData?.jugadores_equipo_visitante, (m as any).jugadores_equipo_visitante, (m as any).visPlayers, existingMatchInHistory?.fcfOfficialData?.jugadores_equipo_visitante),
        tecnicos_equipo_local: pickNonEmptyArray((m as any).fcfOfficialData?.tecnicos_equipo_local, (m as any).tecnicos_equipo_local, existingMatchInHistory?.fcfOfficialData?.tecnicos_equipo_local),
        tecnicos_equipo_visitante: pickNonEmptyArray((m as any).fcfOfficialData?.tecnicos_equipo_visitante, (m as any).tecnicos_equipo_visitante, existingMatchInHistory?.fcfOfficialData?.tecnicos_equipo_visitante),
        fcfSyncedAt: Date.now()
      };

      const finalStatus = isRestMatch ? 'REST' : (isPostponed ? 'POSTPONED' : ((isFinished || existingIsPlayed || hasScores) ? 'FINISHED' : (hasLiveRecorded && existingMatchInHistory?.status === 'FINISHED' ? 'FINISHED' : 'SCHEDULED')));
      const finalScoreA = isRestMatch || isPostponed ? undefined : ((isFinished || hasScores) ? (effectiveHomeScore !== undefined ? Number(effectiveHomeScore) : existingMatchInHistory?.scoreA) : (existingIsPlayed ? existingMatchInHistory?.scoreA : (hasLiveRecorded ? existingMatchInHistory?.scoreA : undefined)));
      const finalScoreB = isRestMatch || isPostponed ? undefined : ((isFinished || hasScores) ? (effectiveAwayScore !== undefined ? Number(effectiveAwayScore) : existingMatchInHistory?.scoreB) : (existingIsPlayed ? existingMatchInHistory?.scoreB : (hasLiveRecorded ? existingMatchInHistory?.scoreB : undefined)));
      const finalDate = (existingIsPlayed && existingMatchInHistory?.date) ? existingMatchInHistory.date : (normalizedDate || existingMatchInHistory?.date || '');

      const kickoffTime = m.time || (m as any).hora || (m as any).hora_partit || (m as any).COMIENZO1 || existingMatchInHistory?.time || '';

      const fullMatch: Match = {
        ...(existingMatchInHistory || {}),
        id: matchId,
        teamAId: activeTeamAId,
        teamBId: isRestMatch ? '' : (resolvedTeamBId || ''),
        scoreA: finalScoreA,
        scoreB: finalScoreB,
        status: finalStatus,
        isRestDay: isRestMatch,
        isPostponed: isPostponed,
        postponedReason: isPostponed ? ((m as any).postponedReason || (m as any).OBSERVACIONES || (m as any).observaciones || (m as any).ESTADO_ACTA || existingMatchInHistory?.postponedReason || 'Aplazado por la federación') : undefined,
        duration: existingMatchInHistory?.duration || m.duration || 0,
        globalDuration: existingMatchInHistory?.globalDuration || m.globalDuration || 0,
        events: (hasLiveRecorded && existingMatchInHistory?.events && existingMatchInHistory.events.length > 0) ? existingMatchInHistory.events : (resolvedEvents.length > 0 ? resolvedEvents : (isFutureCurrentSeasonLeagueMatch && !existingIsPlayed ? [] : (m.events || []))),
        lineupA: (existingMatchInHistory?.lineupA && existingMatchInHistory.lineupA.length > 0) ? existingMatchInHistory.lineupA : (resolvedLineupA.length > 0 ? resolvedLineupA : (m.lineupA || [])),
        lineupB: (existingMatchInHistory?.lineupB && existingMatchInHistory.lineupB.length > 0) ? existingMatchInHistory.lineupB : (resolvedLineupB.length > 0 ? resolvedLineupB : (m.lineupB || [])),
        initialLineupA: existingMatchInHistory?.initialLineupA || (resolvedInitialA.length > 0 ? resolvedInitialA : undefined),
        initialLineupB: existingMatchInHistory?.initialLineupB || (resolvedInitialB.length > 0 ? resolvedInitialB : undefined),
        referee: (m as any).referee || existingMatchInHistory?.referee || '',
        coachingStaff: (m as any).coachingStaff || existingMatchInHistory?.coachingStaff || '',
        rivalLineupText: (m as any).rivalLineupText || existingMatchInHistory?.rivalLineupText || '',
        currentPeriod: existingMatchInHistory?.currentPeriod || m.currentPeriod || 1,
        location: (m as any).venue || m.location || existingMatchInHistory?.location || '',
        coordinates: m.coordinates || existingMatchInHistory?.coordinates || '',
        latitude: m.latitude ?? existingMatchInHistory?.latitude,
        longitude: m.longitude ?? existingMatchInHistory?.longitude,
        date: finalDate,
        time: kickoffTime,
        convocationTime: undefined,
        codActa: (m as any).codActa || (m as any).CODACTA || (existingMatchInHistory as any)?.codActa || undefined,
        eventType: 'LIGA',
        eventTitle: (m as any).jornadaTitle || m.eventTitle || ((m as any).jornada ? `Jornada ${(m as any).jornada}` : 'Jornada'),
        jornada: roundNumber,
        teamAName: isRestMatch ? (isHomeRestName ? rawAway : rawHome) : rawHome,
        teamBName: isRestMatch ? (isHomeRestName ? rawHome : rawAway) : rawAway,
        competitionId: newCompId,
        competitionCategory: compCategory,
        isMyTeamLocal: m.isMyTeamLocal !== undefined ? m.isMyTeamLocal : (existingMatchInHistory?.isMyTeamLocal !== undefined ? existingMatchInHistory.isMyTeamLocal : (myClubTeamIds.has(activeTeamAId) || (finalTeamId ? activeTeamAId === finalTeamId : false))),
        userId: currentUser || 'offline',
        hasLiveStatsRecorded: hasLiveRecorded,
        fcfOfficialData: fcfOfficialData
      };
      if ((m as any).lineupDetailsA || (m as any).lineup_details_a || (existingMatchInHistory as any)?.lineupDetailsA) {
        (fullMatch as any).lineupDetailsA = (m as any).lineupDetailsA || (m as any).lineup_details_a || (existingMatchInHistory as any)?.lineupDetailsA;
      }
      if ((m as any).lineupDetailsB || (m as any).lineup_details_b || (existingMatchInHistory as any)?.lineupDetailsB) {
        (fullMatch as any).lineupDetailsB = (m as any).lineupDetailsB || (m as any).lineup_details_b || (existingMatchInHistory as any)?.lineupDetailsB;
      }
      if ((m as any).matchUrl || (existingMatchInHistory as any)?.matchUrl) {
        (fullMatch as any).matchUrl = (m as any).matchUrl || (existingMatchInHistory as any)?.matchUrl;
      }
      if (homeTeamCodeVal) (fullMatch as any).homeTeamCode = homeTeamCodeVal;
      if (awayTeamCodeVal) (fullMatch as any).awayTeamCode = awayTeamCodeVal;
      if (homeClubCodeVal) (fullMatch as any).homeClubCode = homeClubCodeVal;
      if (awayClubCodeVal) (fullMatch as any).awayClubCode = awayClubCodeVal;
      createdMatchesList.push(fullMatch);
      matchCount++;
    }
  }

  // Consolidate any stray matches left inside duplicate same-group competitions without losing anything
  if (duplicateCompIdsToMerge.size > 0) {
    for (const oldM of latestHistory) {
      if (oldM && duplicateCompIdsToMerge.has(oldM.competitionId || '') && !matchedExistingIds.has(oldM.id)) {
        createdMatchesList.push({ ...oldM, competitionId: newCompId });
        matchedExistingIds.add(oldM.id);
      }
    }
    setCompetitions(prev => prev.filter(c => !duplicateCompIdsToMerge.has(c.id)));
    await localDataService.removeMany('competitions', Array.from(duplicateCompIdsToMerge)).catch(() => {});
  }

  // FINAL BATCH PERSISTENCE for handleImportFcfCompetitionSuccess
  // Unrecord restored official match IDs from deleted entity blacklist so synced matches never disappear on reload
  createdMatchesList.forEach(m => {
    if (m?.id) unrecordDeletedEntity('matches', m.id);
  });
  updatedTeamsList.forEach(t => {
    if (t?.id) unrecordDeletedEntity('teams', t.id);
  });
  await Promise.all([
    localDataService.saveAll('matches', createdMatchesList, { force: true }),
    updatedTeamsList.length > 0 ? localDataService.saveAll('teams', updatedTeamsList, { force: true }) : Promise.resolve()
  ]);

  // Auto-sync missing players from imported official actas into club team rosters
  try {
    const [storedPl, dbMt] = await Promise.all([
      localDataService.getAll<Player>('players').catch(() => [] as Player[]),
      localDataService.getAll<Match>('matches').catch(() => [] as Match[])
    ]);
    const mtMap = new Map<string, Match>();
    (Array.isArray(dbMt) ? dbMt : []).forEach(m => { if (m?.id && m.competitionId === newCompId) mtMap.set(m.id, m); });
    createdMatchesList.forEach(m => { if (m?.id) mtMap.set(m.id, m); });
    const allCompMatches = Array.from(mtMap.values());
    const affectedTeamIds = Array.from(new Set(allCompMatches.flatMap(hm => [hm.teamAId, hm.teamBId]).filter(Boolean)));
    if (allCompMatches.length > 0 && affectedTeamIds.length > 0) {
      const plMap = new Map<string, Player>();
      if (Array.isArray(storedPl) && storedPl.length > 0) {
        storedPl.forEach(p => { if (p?.id) plMap.set(p.id, p); });
      } else {
        players.forEach(p => { if (p?.id) plMap.set(p.id, p); });
      }
      const allTeamsList = Array.from(new Map([...teams, ...updatedTeamsList].map(t => [t.id, t])).values());
      const actaRosterSyncRes = syncMissingActaPlayersIntoRosters({
        teams: allTeamsList,
        players: Array.from(plMap.values()),
        matches: allCompMatches,
        competitions: [newComp, ...competitions],
        clubProfile,
        createAvatar: generatePlayerAvatarPng,
        targetTeamIds: affectedTeamIds
      });
      if (actaRosterSyncRes.changedPlayers.length > 0) {
        await saveAllData('players', actaRosterSyncRes.changedPlayers);
      }
    }
  } catch (e) {
    console.warn('Could not sync acta players during competition import:', e);
  }

  if (updatedTeamsList.length > 0) {
    setTeams(prev => {
      const map = new Map<string, Team>();
      prev.forEach(t => map.set(t.id, t));
      updatedTeamsList.forEach(t => map.set(t.id, t));
      return Array.from(map.values());
    });
  }

  // Non-destructive match history merge: NEVER silently delete or blacklist existing competition matches/jornadas during import or sync.
  // Surface exact duplicate candidates for explicit user confirmation instead.
  const mergedForDupCheckMap = new Map<string, Match>();
  latestHistory.forEach(m => { if (m?.id) mergedForDupCheckMap.set(m.id, m); });
  createdMatchesList.forEach(m => { if (m?.id) mergedForDupCheckMap.set(m.id, m); });
  const compMatchesAfterMerge = Array.from(mergedForDupCheckMap.values()).filter(m => m.competitionId === newCompId);
  const { exactDuplicateCandidates: importDupCandidates } = partitionExactDuplicateMatches(compMatchesAfterMerge, {
    scopeByCompetition: true
  });

  setHistory(prev => {
    const map = new Map<string, Match>();
    prev.forEach(m => { if (m?.id) map.set(m.id, m); });
    createdMatchesList.forEach(m => { if (m?.id) map.set(m.id, m); });
    return Array.from(map.values());
  });

  if (importDupCandidates.length > 0) {
    setPendingCompDuplicatesConfirm({
      competitionId: newCompId,
      competitionName: newComp.name || 'Competición',
      items: importDupCandidates
    });
  }

  setActiveCompetitionsPageTab(newCompId);
  if (!options?.keepAuditModalOpen) {
    setActiveTab('competitions');
    setIsClubAuditModalOpen(false);
  }

  if (!options?.silentToast) {
    const matchesMsg = matchCount > 0 ? ` y ${matchCount} partidos del calendario oficial` : '';
    setToast({
      message: `¡Liga FCF importada con éxito! Se añadieron ${updatedTeamsList.length} equipos${matchesMsg} con sus pistas oficiales y clasificación.`,
      type: 'success'
    });
  }

  // Phase 2: progressive non-blocking hydration for any imported finished matches missing full actas (goals, lineups, cards, staff, refs)
  try {
    const importGrupId = String(importedData.fcfGrupId || (newComp as any).fcfGrupId || '');
    const importTempId = String((importedData as any).fcfSeasonId || (newComp as any).fcfSeasonId || (String(newComp.season || '').includes('2025-2026') ? '21' : (String(newComp.season || '').includes('2024-2025') ? '20' : '22')));
    const allKnownTeamsForHydrate = Array.from(new Map([...teams, ...updatedTeamsList].map(t => [t.id, t])).values());
    const missingRawAfterImport = createdMatchesList.filter(m => matchNeedsActaHydration(m));
    const { priorityMatches: ownMissingAfterImport, rivalMatches: rivalMissingAfterImport } =
      partitionMatchesForActaHydration(missingRawAfterImport, allKnownTeamsForHydrate);
    const missingActasAfterImport = [...ownMissingAfterImport, ...rivalMissingAfterImport];

    if (!options?.skipBackgroundActaHydration && missingActasAfterImport.length > 0) {
      const importSyncToken = Date.now() + Math.random();
      backgroundActaSyncTokenRef.current[newCompId] = importSyncToken;
      void (async () => {
        await new Promise(r => setTimeout(r, 350));
        const hydratedMap = new Map<string, Match>();
        let consecutiveCircuitHits = 0;
        await runBatchedActaDownloads(
          missingActasAfterImport,
          async (targetM) => {
            if (backgroundActaSyncTokenRef.current[newCompId] !== importSyncToken) return;
            try {
              const hints = extractMatchActaHints(targetM, allKnownTeamsForHydrate, newComp, {
                grupId: importGrupId || undefined,
                temporadaId: importTempId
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
                shouldAbort: () => backgroundActaSyncTokenRef.current[newCompId] !== importSyncToken
              });
              if (!res.ok || !res.data) {
                if (res.circuitOpen) consecutiveCircuitHits++;
                else consecutiveCircuitHits = 0;
                return { throttled: res.retryable, circuitOpen: res.circuitOpen, retryAfterMs: res.retryAfterMs };
              }
              consecutiveCircuitHits = 0;
              const cloned = applyOfficialActaToMatch(targetM, res.data);
              const resolvedCod = hints.codActa || res.data?.acta?.CODACTA || res.data?.CODACTA;
              if (resolvedCod && !(cloned as any).codActa) {
                (cloned as any).codActa = String(resolvedCod);
              }

              if (didActaHydrationChangeMatch(targetM, cloned)) {
                await saveData('matches', cloned.id, cloned);
                hydratedMap.set(cloned.id, cloned);
                setHistory(prev => prev.map(hm => hm.id === cloned.id ? cloned : hm));
                setSelectedMatchForReport(prev => (prev && prev.id === cloned.id) ? cloned : prev);
              }
            } catch {}
          },
          2,
          280,
          () => backgroundActaSyncTokenRef.current[newCompId] !== importSyncToken || consecutiveCircuitHits >= 4
        );

        if (hydratedMap.size > 0 && backgroundActaSyncTokenRef.current[newCompId] === importSyncToken) {
          try {
            const [storedPl, dbMt, dbTm, dbCp] = await Promise.all([
              localDataService.getAll<Player>('players').catch(() => [] as Player[]),
              localDataService.getAll<Match>('matches').catch(() => [] as Match[]),
              localDataService.getAll<Team>('teams').catch(() => [] as Team[]),
              localDataService.getAll<Competition>('competitions').catch(() => [] as Competition[])
            ]);
            const plMap = new Map<string, Player>();
            if (Array.isArray(storedPl) && storedPl.length > 0) {
              storedPl.forEach(p => { if (p?.id) plMap.set(p.id, p); });
            } else {
              players.forEach(p => { if (p?.id) plMap.set(p.id, p); });
            }
            const mtMap = new Map<string, Match>();
            (Array.isArray(dbMt) ? dbMt : []).forEach(m => { if (m?.id && m.competitionId === newCompId) mtMap.set(m.id, m); });
            hydratedMap.forEach(m => { if (m?.id) mtMap.set(m.id, m); });
            const hList = Array.from(mtMap.values());
            const tmMap = new Map<string, Team>();
            (Array.isArray(dbTm) && dbTm.length > 0 ? dbTm : allKnownTeamsForHydrate).forEach(t => { if (t?.id) tmMap.set(t.id, t); });
            const cpMap = new Map<string, Competition>();
            (Array.isArray(dbCp) ? dbCp : []).forEach(c => { if (c?.id) cpMap.set(c.id, c); });
            cpMap.set(newComp.id, newComp);
            const affectedIds = Array.from(new Set(hList.flatMap(hm => [hm.teamAId, hm.teamBId]).filter(Boolean)));
            const rosterRes = syncMissingActaPlayersIntoRosters({
              teams: Array.from(tmMap.values()),
              players: Array.from(plMap.values()),
              matches: hList,
              competitions: Array.from(cpMap.values()),
              clubProfile,
              createAvatar: generatePlayerAvatarPng,
              targetTeamIds: affectedIds
            });
            if (rosterRes.changedPlayers.length > 0) {
              await saveAllData('players', rosterRes.changedPlayers);
            }
          } catch {}
        }
      })();
    }
  } catch {}

  // Run automatic deduplication pass to unify any existing team duplicates
  if (!options?.keepAuditModalOpen) {
    setTimeout(() => {
      handleManualUnifyTeams().catch(() => {});
    }, 400);
  }

  return {
    compId: newCompId,
    matches: createdMatchesList,
    teams: allKnownTeamsAfterImport
  };
};
