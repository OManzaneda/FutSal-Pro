import React from 'react';
import { get } from 'idb-keyval';
import { Player, PlayerStatus, Team, Match, Competition, ClubProfile, isPlayerInjured } from '../types';
import { ToastType } from '../components/Toast';
import type { LoanSyncCandidateGroup, LoanDecision } from '../components/LoanSyncSuggestionsModal';
import { localDataService } from '../services/localDataService';
import { generatePlayerAvatarPng } from '../utils/crestCanvasGenerator';
import { syncMissingActaPlayersIntoRosters } from './actaRosterSync';
import {
  validateLoanEligibility,
  resolveTeamSeason,
  resolveTeamCategoryInfo,
  isTeamInMyClub,
  isFemaleTeam,
  hasExplicitPlayerGender,
  canInferFemaleMatchForLoanSync,
} from './loanRules';
import { arePlayersMatchingByNameAndSurname } from './teamDeduplication';

export interface LoanHandlerParams {
  players: Player[];
  teams: Team[];
  competitions: Competition[];
  matchesForLists: Match[];
  clubProfile: ClubProfile | null;
  setPlayers: React.Dispatch<React.SetStateAction<Player[]>>;
  setToast: (toast: { message: string; type: ToastType } | null) => void;
  setIsSyncingLoans: (loading: boolean) => void;
  setLoanSyncCandidateGroups: React.Dispatch<React.SetStateAction<LoanSyncCandidateGroup[]>>;
  setIsLoanSyncModalOpen: (open: boolean) => void;
  setIsLoanManagementModalOpen: (open: boolean) => void;
  saveData: (collectionName: string, id: string, data: any) => Promise<void>;
  saveAllData: (collectionName: string, dataArray: any[]) => Promise<void>;
  removeData: (collectionName: string, id: string) => Promise<void>;
  findActiveLoanCounterpart: (
    player: Player,
    teamId: string,
    allPlayers: Player[],
    teams?: Team[],
    competitions?: Competition[],
    matches?: Match[]
  ) => Player | undefined;
  isPlayerActivelyLoanedOutFromTeam: (
    player: Player,
    teamId: string,
    allPlayers: Player[],
    teams?: Team[],
    competitions?: Competition[],
    matches?: Match[]
  ) => boolean;
  t: (key: any) => string;
}

export const executeTransferPlayers = async (params: LoanHandlerParams, playerIds: string[], targetTeamId: string) => {
const { teams, players, saveData, setToast, t } = params;
  const targetTeam = teams.find(t => t.id === targetTeamId);
  if (!targetTeam || targetTeam.isRival || playerIds.length === 0) return;

  for (const playerId of playerIds) {
    const player = players.find(p => p.id === playerId);
    if (!player) continue;

    const playerTeam = teams.find(t => t.id === player.teamId);
    if (playerTeam?.isRival) continue; // Transfers are strictly between user's own teams

    const updatedPlayer: Player = {
      ...player,
      teamId: targetTeamId,
      originalTeamId: undefined
    };

    await saveData('players', playerId, updatedPlayer);
  }

  const msg = playerIds.length === 1
    ? (t('transferSuccessSingle' as any) || 'Jugador traspasado con éxito')
    : (t('transferSuccessMultiple' as any) || 'Jugadores traspasados con éxito');

  setToast({ message: msg, type: 'success' });
  setTimeout(() => setToast(null), 3000);
};

export const executeLoanPlayer = async (
params: LoanHandlerParams,
  playerIds: string[], 
  targetTeamId: string, 
  loanType: 'sporadic' | 'seasonal',
  startDate?: string,
  endDate?: string,
  mergeMapping?: Record<string, string>
) => {
const { teams, competitions, matchesForLists, clubProfile, saveAllData, setPlayers, setToast, t } = params;
let successCount = 0;
  let mergedCount = 0;

  let currentPlayers = await localDataService.getAll<Player>('players');
  if (!Array.isArray(currentPlayers)) currentPlayers = [];
  const targetTeamObj = teams.find(tm => tm.id === targetTeamId);
  const playersToSaveMap = new Map<string, Player>();

  for (const playerId of playerIds) {
    const player = currentPlayers.find(p => p.id === playerId);
    if (!player) continue;

    const origTeamId = player.originalTeamId || player.teamId;
    const origTeamObj = teams.find(tm => tm.id === origTeamId) || teams.find(tm => tm.id === player.teamId);
    const loanSeason = resolveTeamSeason(origTeamObj, competitions, matchesForLists);
    const isSameSeasonTeam = (tmId?: string) => {
      if (!tmId) return false;
      const tm = teams.find(x => x.id === tmId);
      return tm ? resolveTeamSeason(tm, competitions, matchesForLists) === loanSeason : false;
    };
    const loanEligibility = validateLoanEligibility(origTeamObj, targetTeamObj, competitions, clubProfile, player, matchesForLists);
    if (!loanEligibility.allowed) {
      setToast({
        message: loanEligibility.reason || `No se puede ceder a ${player.name} según la normativa FCF.`,
        type: 'error'
      });
      setTimeout(() => setToast(null), 4500);
      continue;
    }

    const targetDuplicateId = mergeMapping?.[playerId];
    const targetDuplicate = targetDuplicateId 
      ? currentPlayers.find(p => p.id === targetDuplicateId) 
      : currentPlayers.find(p => p.teamId === targetTeamId && p.id !== playerId && arePlayersMatchingByNameAndSurname(player, p));

    const isSeasonal = loanType === 'seasonal';

    const previousSeasonalTeamId =
      player.status === 'loan_season' && origTeamId && player.teamId !== origTeamId
        ? player.teamId
        : (player.seasonalTeamId && player.seasonalTeamId !== origTeamId ? player.seasonalTeamId : undefined);

    const targetSeasonalTeamId = isSeasonal ? targetTeamId : previousSeasonalTeamId;

    // 1. Origin team: ensure an origin record remains in origTeamId with 'return_available' status
    // IMPORTANT: Never overwrite player.id if player currently lives in a different team (e.g. a seasonal loan team B)!
    let originRecordId = player.teamId === origTeamId ? player.id : '';
    if (origTeamId && origTeamId !== targetTeamId) {
      const existingOriginRecord = player.teamId === origTeamId
        ? player
        : currentPlayers.find(p => p.teamId === origTeamId && arePlayersMatchingByNameAndSurname(player, p));

      if (existingOriginRecord) {
        originRecordId = existingOriginRecord.id;
        const updatedOrigin: Player = {
          ...existingOriginRecord,
          teamId: origTeamId,
          originalTeamId: origTeamId,
          status: 'return_available',
          isInjured: Boolean(player.isInjured || existingOriginRecord.isInjured || player.status === 'injured' || existingOriginRecord.status === 'injured')
        };
        playersToSaveMap.set(existingOriginRecord.id, updatedOrigin);
        currentPlayers = currentPlayers.map(p => p.id === existingOriginRecord.id ? updatedOrigin : p);
      } else {
        const newOriginId = 'p_' + Math.random().toString(36).substr(2, 9);
        originRecordId = newOriginId;
        const newOriginRecord: Player = {
          ...player,
          id: newOriginId,
          teamId: origTeamId,
          originalTeamId: origTeamId,
          seasonalTeamId: undefined,
          status: 'return_available',
          isInjured: isPlayerInjured(player),
          stats: { goals: 0, assists: 0, yellowCards: 0, redCards: 0, fouls: 0, minutesPlayed: 0, matchesPlayed: 0 }
        };
        playersToSaveMap.set(newOriginId, newOriginRecord);
        currentPlayers.push(newOriginRecord);
      }
    }

    // 2. Target team: update target duplicate record or create a new loan record in target team
    if (targetDuplicate) {
      const updatedTarget: Player = {
        ...targetDuplicate,
        teamId: targetTeamId,
        originalTeamId: origTeamId,
        seasonalTeamId: targetSeasonalTeamId,
        status: isSeasonal ? 'loan_season' : 'loan_temporary',
        isInjured: Boolean(isPlayerInjured(player) || isPlayerInjured(targetDuplicate)),
        loanStartDate: startDate,
        loanEndDate: endDate,
        photoUrl: targetDuplicate.photoUrl || player.photoUrl || '',
        number: targetDuplicate.number || player.number || 1,
        idFcf: targetDuplicate.idFcf || player.idFcf,
        stats: {
          goals: (player.stats?.goals || 0) + (targetDuplicate.stats?.goals || 0),
          assists: (player.stats?.assists || 0) + (targetDuplicate.stats?.assists || 0),
          yellowCards: (player.stats?.yellowCards || 0) + (targetDuplicate.stats?.yellowCards || 0),
          redCards: (player.stats?.redCards || 0) + (targetDuplicate.stats?.redCards || 0),
          fouls: (player.stats?.fouls || 0) + (targetDuplicate.stats?.fouls || 0),
          minutesPlayed: (player.stats?.minutesPlayed || 0) + (targetDuplicate.stats?.minutesPlayed || 0),
          matchesPlayed: (player.stats?.matchesPlayed || 0) + (targetDuplicate.stats?.matchesPlayed || 0)
        }
      };
      playersToSaveMap.set(targetDuplicate.id, updatedTarget);
      currentPlayers = currentPlayers.map(p => p.id === targetDuplicate.id ? updatedTarget : p);
      mergedCount++;
    } else {
      const newTargetId = 'p_' + Math.random().toString(36).substr(2, 9);
      const newTargetPlayer: Player = {
        ...player,
        id: newTargetId,
        teamId: targetTeamId,
        originalTeamId: origTeamId,
        seasonalTeamId: targetSeasonalTeamId,
        status: isSeasonal ? 'loan_season' : 'loan_temporary',
        loanStartDate: startDate,
        loanEndDate: endDate,
        stats: { goals: 0, assists: 0, yellowCards: 0, redCards: 0, fouls: 0, minutesPlayed: 0, matchesPlayed: 0 }
      };
      playersToSaveMap.set(newTargetId, newTargetPlayer);
      currentPlayers.push(newTargetPlayer);
    }

    // 3. Deactivate any duplicate entries in other 3rd teams of the SAME season to 'loan_available'
    const duplicates = currentPlayers.filter(otherP => 
      otherP.id !== originRecordId &&
      (!targetDuplicate || otherP.id !== targetDuplicate.id) &&
      otherP.teamId !== origTeamId &&
      otherP.teamId !== targetTeamId &&
      (!targetSeasonalTeamId || otherP.teamId !== targetSeasonalTeamId) &&
      isSameSeasonTeam(otherP.teamId) &&
      arePlayersMatchingByNameAndSurname(player, otherP)
    );
    for (const dup of duplicates) {
      const targetDupStatus: PlayerStatus = 'loan_available';
      if (dup.status !== targetDupStatus || dup.seasonalTeamId !== undefined) {
        const updatedDup = {
          ...dup,
          status: targetDupStatus,
          originalTeamId: dup.originalTeamId || origTeamId,
          seasonalTeamId: undefined
        };
        playersToSaveMap.set(dup.id, updatedDup);
        currentPlayers = currentPlayers.map(p => p.id === dup.id ? updatedDup : p);
      }
    }

    // 4. Preserve intermediate seasonal loan team record in 'loan_season' when chaining a sporadic loan on top of a seasonal loan
    if (targetSeasonalTeamId && targetSeasonalTeamId !== origTeamId && targetSeasonalTeamId !== targetTeamId) {
      const seasonalDup = currentPlayers.find(p => p.teamId === targetSeasonalTeamId && arePlayersMatchingByNameAndSurname(player, p));
      if (seasonalDup) {
        if (seasonalDup.status !== 'loan_season' || seasonalDup.originalTeamId !== origTeamId || seasonalDup.seasonalTeamId !== targetSeasonalTeamId) {
          const updatedSeasonal = { ...seasonalDup, status: 'loan_season' as PlayerStatus, originalTeamId: origTeamId, seasonalTeamId: targetSeasonalTeamId };
          playersToSaveMap.set(seasonalDup.id, updatedSeasonal);
          currentPlayers = currentPlayers.map(p => p.id === seasonalDup.id ? updatedSeasonal : p);
        }
      } else {
        const newSeasonalId = 'p_' + Math.random().toString(36).substr(2, 9);
        const newSeasonalPlayer: Player = {
          ...player,
          id: newSeasonalId,
          teamId: targetSeasonalTeamId,
          originalTeamId: origTeamId,
          seasonalTeamId: targetSeasonalTeamId,
          status: 'loan_season'
        };
        playersToSaveMap.set(newSeasonalId, newSeasonalPlayer);
        currentPlayers.push(newSeasonalPlayer);
      }
    }

    successCount++;
  }

  if (playersToSaveMap.size > 0) {
    await saveAllData('players', Array.from(playersToSaveMap.values()));
  }

  const freshPlayers = await localDataService.getAll<Player>('players');
  if (Array.isArray(freshPlayers) && freshPlayers.length > 0) {
    setPlayers(freshPlayers);
  }

  if (successCount > 0) {
    const msg = mergedCount > 0
      ? `Jugador cedido y vinculado con éxito (${mergedCount} avatar${mergedCount > 1 ? 'es' : ''} duplicado${mergedCount > 1 ? 's' : ''} unificado${mergedCount > 1 ? 's' : ''})`
      : (successCount === 1 ? (t('loanSuccess' as any) || 'Jugador cedido con éxito') : `${successCount} jugadores cedidos con éxito`);
    setToast({ message: msg, type: 'success' });
    setTimeout(() => setToast(null), 3000);
  }
};

export const executeReturnPlayer = async (params: LoanHandlerParams, playerId: string, explicitReturnTeamId?: string) => {
const { players, teams, competitions, matchesForLists, saveData, removeData, setPlayers, setToast, findActiveLoanCounterpart } = params;
  let actualId = playerId;
  if (actualId.startsWith('origin_virtual_')) {
    actualId = actualId.replace('origin_virtual_', '');
  }
  const storedPlayers = await localDataService.getAll<Player>('players');
  const allCurrentPlayers = Array.isArray(storedPlayers) && storedPlayers.length > 0 ? storedPlayers : players;

  let player = allCurrentPlayers.find(p => p.id === actualId);
  if (!player) return;

  // If player is the origin record (status === 'return_available'), find the active loan record (prioritizing loan_temporary over loan_season)
  if (player.status === 'return_available') {
    const destinationRecord = findActiveLoanCounterpart(player, player.teamId, allCurrentPlayers, teams, competitions, matchesForLists);
    if (destinationRecord) {
      player = destinationRecord;
      actualId = destinationRecord.id;
    }
  } else if (player.status === 'loan_season' && !explicitReturnTeamId) {
    // Seasonal loan acts as the player's current squad: if currently away on a sporadic loan from this seasonal team,
    // returning from the seasonal team brings the sporadic loan back here instead of cancelling the seasonal loan to base.
    const seasonalTeamSeason = resolveTeamSeason(
      teams.find(tm => tm.id === player!.teamId),
      competitions,
      matchesForLists
    );
    const activeSporadicFromSeasonal = allCurrentPlayers.find(p => {
      if (p.id === actualId || p.status !== 'loan_temporary' || p.teamId === player!.teamId) return false;
      if (seasonalTeamSeason && teams.length > 0) {
        const pt = teams.find(tm => tm.id === p.teamId);
        if (pt && resolveTeamSeason(pt, competitions, matchesForLists) !== seasonalTeamSeason) return false;
      }
      if (!arePlayersMatchingByNameAndSurname(player!, p)) return false;
      return p.seasonalTeamId === player!.teamId;
    });
    if (activeSporadicFromSeasonal) {
      player = activeSporadicFromSeasonal;
      actualId = activeSporadicFromSeasonal.id;
    }
  }

  const fromTeamId = player.teamId; // The team FROM WHICH the loan is being returned
  const effectiveOriginTeamId = player.originalTeamId || player.teamId;
  const isSporadicLoan = player.status === 'loan_temporary';
  const returnOriginSeason = resolveTeamSeason(
    teams.find(tm => tm.id === effectiveOriginTeamId) || teams.find(tm => tm.id === fromTeamId),
    competitions,
    matchesForLists
  );
  const isSameReturnSeasonTeam = (tmId?: string) => {
    if (!tmId) return false;
    const tm = teams.find(x => x.id === tmId);
    return tm ? resolveTeamSeason(tm, competitions, matchesForLists) === returnOriginSeason : false;
  };

  // Determine if there is an active or referenced seasonal loan team to return to before reaching home origin
  const activeSeasonalCounterpart = isSporadicLoan
    ? allCurrentPlayers.find(p =>
        p.id !== actualId &&
        p.teamId !== fromTeamId &&
        p.teamId !== effectiveOriginTeamId &&
        p.status === 'loan_season' &&
        isSameReturnSeasonTeam(p.teamId) &&
        arePlayersMatchingByNameAndSurname(player!, p)
      )
    : undefined;

  const candidateSeasonalTeamId =
    (player.seasonalTeamId && player.seasonalTeamId !== effectiveOriginTeamId && player.seasonalTeamId !== fromTeamId
      ? player.seasonalTeamId
      : undefined) || activeSeasonalCounterpart?.teamId;

  const hasSeasonalLoan = Boolean(isSporadicLoan && candidateSeasonalTeamId);

  let targetReturnTeamId: string;
  let targetStatus: PlayerStatus;

  if (explicitReturnTeamId && explicitReturnTeamId !== fromTeamId) {
    targetReturnTeamId = explicitReturnTeamId;
    targetStatus = explicitReturnTeamId === effectiveOriginTeamId ? 'squad' : 'loan_season';
  } else if (hasSeasonalLoan && candidateSeasonalTeamId) {
    // Priority return: from sporadic 1-match loan back to the team where the player is on seasonal loan
    targetReturnTeamId = candidateSeasonalTeamId;
    targetStatus = 'loan_season';
  } else {
    // Return permanently to original home team
    targetReturnTeamId = effectiveOriginTeamId;
    targetStatus = 'squad';
  }

  const newOriginalTeamId = targetReturnTeamId === effectiveOriginTeamId ? undefined : effectiveOriginTeamId;

  // 1. Check if return team already has a record for this player
  const existingInReturnTeam = allCurrentPlayers.find(p => 
    p.id !== actualId && 
    p.teamId === targetReturnTeamId && 
    arePlayersMatchingByNameAndSurname(player!, p)
  );

  let secondaryId: string | undefined = undefined;

  if (existingInReturnTeam) {
    // Return team already has a record: ensure it is active as targetStatus
    await saveData('players', existingInReturnTeam.id, {
      ...existingInReturnTeam,
      status: targetStatus,
      isInjured: Boolean(isPlayerInjured(player) || isPlayerInjured(existingInReturnTeam)),
      originalTeamId: newOriginalTeamId,
      seasonalTeamId: targetStatus === 'loan_season' ? targetReturnTeamId : undefined
    });
    // In fromTeamId (destination team left behind), update the returned record to 'loan_available'
    if (fromTeamId && fromTeamId !== targetReturnTeamId) {
      await saveData('players', actualId, {
        ...player,
        teamId: fromTeamId,
        status: 'loan_available',
        originalTeamId: effectiveOriginTeamId,
        seasonalTeamId: undefined
      });
    }
  } else {
    // Move player back to targetReturnTeamId as active targetStatus
    const updatedPlayer: Player = {
      ...player,
      teamId: targetReturnTeamId,
      status: targetStatus,
      originalTeamId: newOriginalTeamId,
      seasonalTeamId: targetStatus === 'loan_season' ? targetReturnTeamId : undefined
    };
    await saveData('players', actualId, updatedPlayer);

    // In fromTeamId (destination team left behind), keep/create a record marked as 'loan_available' (inactive)
    if (fromTeamId && fromTeamId !== targetReturnTeamId) {
      secondaryId = 'p_' + Math.random().toString(36).substr(2, 9);
      const secondaryRecord: Player = {
        ...player,
        id: secondaryId,
        teamId: fromTeamId,
        originalTeamId: effectiveOriginTeamId,
        seasonalTeamId: undefined,
        status: 'loan_available'
      };
      await saveData('players', secondaryId, secondaryRecord);
    }
  }

  const primaryReturnId = existingInReturnTeam ? existingInReturnTeam.id : actualId;
  const primaryFromId = existingInReturnTeam ? actualId : secondaryId;

  // Clean up extra duplicate records in targetReturnTeamId (e.g. secondary return_available records)
  const extraInReturnTeam = allCurrentPlayers.filter(p =>
    p.teamId === targetReturnTeamId &&
    p.id !== primaryReturnId &&
    arePlayersMatchingByNameAndSurname(player!, p)
  );
  for (const dup of extraInReturnTeam) {
    await removeData('players', dup.id);
  }

  // Clean up extra duplicate records in fromTeamId (e.g. old squad records in destination team)
  if (primaryFromId) {
    const extraInFromTeam = allCurrentPlayers.filter(p =>
      p.teamId === fromTeamId &&
      p.id !== primaryFromId &&
      arePlayersMatchingByNameAndSurname(player!, p)
    );
    for (const dup of extraInFromTeam) {
      await removeData('players', dup.id);
    }
  }

  // 3. Deactivate any duplicate entries in other 3rd teams of the SAME season to 'loan_available',
  // EXCEPT keep absolute origin team as 'return_available' when returning to an intermediate seasonal loan team
  let hasOriginRecordForSeasonalReturn = targetStatus !== 'loan_season' || targetReturnTeamId === effectiveOriginTeamId;
  const duplicates = allCurrentPlayers.filter(otherP => 
    otherP.id !== actualId && 
    otherP.teamId !== fromTeamId &&
    otherP.teamId !== targetReturnTeamId &&
    isSameReturnSeasonTeam(otherP.teamId) &&
    arePlayersMatchingByNameAndSurname(player!, otherP)
  );
  for (const dup of duplicates) {
    if (targetStatus === 'loan_season' && dup.teamId === effectiveOriginTeamId) {
      hasOriginRecordForSeasonalReturn = true;
      if (dup.status !== 'return_available' || dup.originalTeamId !== effectiveOriginTeamId || dup.seasonalTeamId !== undefined) {
        await saveData('players', dup.id, {
          ...dup,
          status: 'return_available',
          originalTeamId: effectiveOriginTeamId,
          seasonalTeamId: undefined
        });
      }
      continue;
    }
    const isDupOrigin = dup.teamId === effectiveOriginTeamId;
    const targetDupStatus: PlayerStatus = isDupOrigin ? 'return_available' : 'loan_available';
    if (dup.status !== targetDupStatus || dup.seasonalTeamId !== undefined) {
      await saveData('players', dup.id, {
        ...dup,
        status: targetDupStatus,
        originalTeamId: effectiveOriginTeamId,
        seasonalTeamId: undefined
      });
    }
  }

  // Ensure absolute origin team still has a 'return_available' record if returning to an intermediate seasonal team
  if (!hasOriginRecordForSeasonalReturn && effectiveOriginTeamId && effectiveOriginTeamId !== targetReturnTeamId) {
    const originReturnId = 'p_' + Math.random().toString(36).substr(2, 9);
    await saveData('players', originReturnId, {
      ...player,
      id: originReturnId,
      teamId: effectiveOriginTeamId,
      originalTeamId: effectiveOriginTeamId,
      seasonalTeamId: undefined,
      status: 'return_available',
      stats: { goals: 0, assists: 0, yellowCards: 0, redCards: 0, fouls: 0, minutesPlayed: 0, matchesPlayed: 0 }
    });
  }

  const fromTeamName = teams.find(t => t.id === fromTeamId)?.name || 'Equipo';
  const targetTeamName = teams.find(t => t.id === targetReturnTeamId)?.name || 'Origen';

  const freshPlayers = await localDataService.getAll<Player>('players');
  if (Array.isArray(freshPlayers) && freshPlayers.length > 0) {
    setPlayers(freshPlayers);
  }

  setToast({ 
    message: `Jugador devuelto a ${targetTeamName}. En ${fromTeamName} queda con estado "Cesión Disponible".`, 
    type: 'success' 
  });
  setTimeout(() => setToast(null), 3000);
};

export const executeConfirmReturnLoanedPlayers = async (params: LoanHandlerParams, returningPlayerIds: string[]) => {
const { setToast, t } = params;
  for (const pId of returningPlayerIds) {
    await executeReturnPlayer(params, pId);
  }
  setToast({ message: t('returnSuccess' as any) || 'Jugadores devueltos correctamente', type: 'success' });
  setTimeout(() => setToast(null), 3000);
};

export const executeApplyAllSyncDecisions = async (params: LoanHandlerParams, decisions: LoanDecision[]) => {
const { players, teams, competitions, matchesForLists, clubProfile, saveData, setPlayers, setToast } = params;
  let appliedCount = 0;
  const storedPlayers = await localDataService.getAll<Player>('players').catch(() => [] as Player[]);
  const mergedPMap = new Map<string, Player>();
  players.forEach(p => { if (p?.id) mergedPMap.set(p.id, p); });
  (Array.isArray(storedPlayers) ? storedPlayers : []).forEach(p => { if (p?.id) mergedPMap.set(p.id, p); });
  let currentPlayers = Array.from(mergedPMap.values());

  for (const dec of decisions) {
    if (!dec.sourcePlayerId) continue;
    if (dec.loanType !== 'ignore' && !dec.targetTeamId) continue;
    
    if (dec.loanType === 'ignore') {
      const p1 = currentPlayers.find(p => p.id === dec.sourcePlayerId);
      const p2 = dec.mergePlayerId ? currentPlayers.find(p => p.id === dec.mergePlayerId) : null;
      if (p1) {
        const ignoreTags = [dec.targetTeamId, ...(p2 ? [p2.id, p2.teamId] : [])].filter(Boolean);
        const updated1: Player = {
          ...p1,
          ignoredLoanSyncIds: Array.from(new Set([...(p1.ignoredLoanSyncIds || []), ...ignoreTags]))
        };
        await saveData('players', p1.id, updated1);
        currentPlayers = currentPlayers.map(p => p.id === p1.id ? updated1 : p);
      }
      if (p2) {
        const ignoreTags2 = [dec.sourceTeamId, dec.sourcePlayerId].filter(Boolean);
        const updated2: Player = {
          ...p2,
          ignoredLoanSyncIds: Array.from(new Set([...(p2.ignoredLoanSyncIds || []), ...ignoreTags2]))
        };
        await saveData('players', p2.id, updated2);
        currentPlayers = currentPlayers.map(p => p.id === p2.id ? updated2 : p);
      }
      appliedCount++;
    } else {
      const pSource = currentPlayers.find(p => p.id === dec.sourcePlayerId);
      if (!pSource) continue;

      const origTeamId = dec.sourceTeamId || pSource.originalTeamId || pSource.teamId;
      const targetTeamId = dec.targetTeamId;
      const origTeamObj = teams.find(tm => tm.id === origTeamId);
      const targetTeamObj = teams.find(tm => tm.id === targetTeamId);
      const mergeCandidate = dec.mergePlayerId
        ? currentPlayers.find(p => p.id === dec.mergePlayerId)
        : currentPlayers.find(p => p.teamId === targetTeamId && p.id !== pSource.id && arePlayersMatchingByNameAndSurname(pSource, p));
      const shouldMarkFemale =
        (isFemaleTeam(targetTeamObj, competitions) || canInferFemaleMatchForLoanSync(pSource, origTeamObj, mergeCandidate, targetTeamObj, competitions)) &&
        hasExplicitPlayerGender(pSource) !== 'M';
      const genderPatch: Partial<Player> = shouldMarkFemale ? { gender: 'F', isFemenino: true } : {};
      const effectiveSourceForCheck: Player = shouldMarkFemale ? { ...pSource, ...genderPatch } : pSource;

      const syncSeason = resolveTeamSeason(origTeamObj, competitions, matchesForLists);
      const isSameSyncSeasonTeam = (tmId?: string) => {
        if (!tmId) return false;
        const tm = teams.find(x => x.id === tmId);
        return tm ? resolveTeamSeason(tm, competitions, matchesForLists) === syncSeason : false;
      };
      const eligibility = validateLoanEligibility(origTeamObj, targetTeamObj, competitions, clubProfile, effectiveSourceForCheck, matchesForLists);
      if (!eligibility.allowed) {
        setToast({
          message: eligibility.reason || `Cesión omitida para ${pSource.name} por normativa FCF.`,
          type: 'error'
        });
        continue;
      }
      const isSeasonal = dec.loanType === 'seasonal';
      const prevSeasonalId =
        pSource.status === 'loan_season' && origTeamId && pSource.teamId !== origTeamId
          ? pSource.teamId
          : (pSource.seasonalTeamId && pSource.seasonalTeamId !== origTeamId ? pSource.seasonalTeamId : undefined);
      const targetSeasonalTeamId = isSeasonal ? targetTeamId : prevSeasonalId;

      // 1. Origin player: Keep/create origin record in origTeamId with status 'return_available'
      const existingOriginRec = pSource.teamId === origTeamId
        ? pSource
        : currentPlayers.find(p => p.teamId === origTeamId && arePlayersMatchingByNameAndSurname(pSource, p));
      let originRecordId = '';
      let updatedSource: Player = {
        ...pSource,
        ...genderPatch,
        teamId: origTeamId,
        originalTeamId: origTeamId,
        status: 'return_available'
      };

      if (existingOriginRec) {
        originRecordId = existingOriginRec.id;
        updatedSource = {
          ...existingOriginRec,
          ...genderPatch,
          teamId: origTeamId,
          originalTeamId: origTeamId,
          status: 'return_available'
        };
        await saveData('players', existingOriginRec.id, updatedSource);
        currentPlayers = currentPlayers.map(p => p.id === existingOriginRec.id ? updatedSource : p);
      } else {
        originRecordId = 'p_' + Math.random().toString(36).substr(2, 9);
        updatedSource = { ...updatedSource, id: originRecordId, seasonalTeamId: undefined };
        await saveData('players', originRecordId, updatedSource);
        currentPlayers.push(updatedSource);
      }

      // 2. Destination player: Either update the existing candidate in targetTeamId or create one
      const targetDuplicate = dec.mergePlayerId 
        ? currentPlayers.find(p => p.id === dec.mergePlayerId)
        : currentPlayers.find(p => p.teamId === targetTeamId && p.id !== originRecordId && arePlayersMatchingByNameAndSurname(pSource, p));

      if (targetDuplicate) {
        const updatedTarget: Player = {
          ...targetDuplicate,
          ...genderPatch,
          teamId: targetTeamId,
          originalTeamId: origTeamId,
          seasonalTeamId: targetSeasonalTeamId,
          status: isSeasonal ? 'loan_season' : 'loan_temporary',
          number: targetDuplicate.number || updatedSource.number || 1,
          idFcf: targetDuplicate.idFcf || updatedSource.idFcf,
          photoUrl: targetDuplicate.photoUrl || updatedSource.photoUrl || ''
        };
        await saveData('players', updatedTarget.id, updatedTarget);
        currentPlayers = currentPlayers.map(p => p.id === updatedTarget.id ? updatedTarget : p);
      } else {
        const newTargetId = 'p_' + Math.random().toString(36).substr(2, 9);
        const newTargetPlayer: Player = {
          ...pSource,
          ...genderPatch,
          id: newTargetId,
          teamId: targetTeamId,
          originalTeamId: origTeamId,
          seasonalTeamId: targetSeasonalTeamId,
          status: isSeasonal ? 'loan_season' : 'loan_temporary',
          stats: { goals: 0, assists: 0, yellowCards: 0, redCards: 0, fouls: 0, minutesPlayed: 0, matchesPlayed: 0 }
        };
        await saveData('players', newTargetId, newTargetPlayer);
        currentPlayers.push(newTargetPlayer);
      }

      // 3. Mark duplicate entries in other 3rd teams of the SAME season to 'uncalled' or 'loan_available'
      const otherDuplicates = currentPlayers.filter(otherP => 
        otherP.id !== originRecordId &&
        (!targetDuplicate || otherP.id !== targetDuplicate.id) &&
        otherP.teamId !== origTeamId &&
        otherP.teamId !== targetTeamId &&
        (!targetSeasonalTeamId || otherP.teamId !== targetSeasonalTeamId) &&
        isSameSyncSeasonTeam(otherP.teamId) &&
        arePlayersMatchingByNameAndSurname(updatedSource, otherP)
      );
      for (const dup of otherDuplicates) {
        const isDupOrigin = !dup.originalTeamId || dup.originalTeamId === dup.teamId;
        const targetDupStatus: PlayerStatus = isDupOrigin ? 'uncalled' : 'loan_available';
        const needGenderSync = shouldMarkFemale && hasExplicitPlayerGender(dup) !== 'F';
        if (dup.status !== targetDupStatus || needGenderSync) {
          const updatedDup = { ...dup, ...genderPatch, status: targetDupStatus };
          await saveData('players', dup.id, updatedDup);
          currentPlayers = currentPlayers.map(p => p.id === dup.id ? updatedDup : p);
        }
      }

      if (targetSeasonalTeamId && targetSeasonalTeamId !== origTeamId && targetSeasonalTeamId !== targetTeamId) {
        const seasonalDup = currentPlayers.find(p => p.teamId === targetSeasonalTeamId && arePlayersMatchingByNameAndSurname(updatedSource, p));
        if (seasonalDup) {
          if (seasonalDup.status !== 'loan_season' || (shouldMarkFemale && hasExplicitPlayerGender(seasonalDup) !== 'F')) {
            const updatedSeasonal = { ...seasonalDup, ...genderPatch, status: 'loan_season' as PlayerStatus, originalTeamId: origTeamId, seasonalTeamId: targetSeasonalTeamId };
            await saveData('players', seasonalDup.id, updatedSeasonal);
            currentPlayers = currentPlayers.map(p => p.id === seasonalDup.id ? updatedSeasonal : p);
          }
        } else {
          const newSeasonalId = 'p_' + Math.random().toString(36).substr(2, 9);
          const newSeasonalPlayer: Player = {
            ...updatedSource,
            ...genderPatch,
            id: newSeasonalId,
            teamId: targetSeasonalTeamId,
            originalTeamId: origTeamId,
            seasonalTeamId: targetSeasonalTeamId,
            status: 'loan_season'
          };
          await saveData('players', newSeasonalId, newSeasonalPlayer);
          currentPlayers.push(newSeasonalPlayer);
        }
      }

      appliedCount++;
    }
  }

  const freshPlayers = await localDataService.getAll<Player>('players');
  if (Array.isArray(freshPlayers) && freshPlayers.length > 0) {
    setPlayers(freshPlayers);
  }

  setToast({ 
    message: appliedCount > 0 
      ? `¡${appliedCount} vinculaciones de cesión aplicadas con éxito!` 
      : 'Sincronización de cesiones guardada correctamente.', 
    type: 'success' 
  });
};

export const executeSyncAllLoans = async (params: LoanHandlerParams) => {
const { players, teams, competitions, matchesForLists, clubProfile, saveData, saveAllData, setPlayers, setToast, setIsSyncingLoans, setLoanSyncCandidateGroups, setIsLoanSyncModalOpen, setIsLoanManagementModalOpen, isPlayerActivelyLoanedOutFromTeam } = params;
  setIsSyncingLoans(true);
  try {
    const [storedPlayers, storedMatches, storedTeams, storedComps] = await Promise.all([
      localDataService.getAll<Player>('players').catch(() => [] as Player[]),
      localDataService.getAll<Match>('matches').catch(() => [] as Match[]),
      localDataService.getAll<Team>('teams').catch(() => [] as Team[]),
      localDataService.getAll<Competition>('competitions').catch(() => [] as Competition[])
    ]);

    const mergedPlayersMap = new Map<string, Player>();
    (Array.isArray(storedPlayers) ? storedPlayers : []).forEach(p => { if (p?.id) mergedPlayersMap.set(p.id, p); });
    players.forEach(p => { if (p?.id) mergedPlayersMap.set(p.id, p); });
    let currentPlayers = Array.from(mergedPlayersMap.values());

    const mergedMatchesMap = new Map<string, Match>();
    (Array.isArray(storedMatches) ? storedMatches : []).forEach(m => { if (m?.id) mergedMatchesMap.set(m.id, m); });
    matchesForLists.forEach(m => { if (m?.id) mergedMatchesMap.set(m.id, m); });
    const effectiveMatches = Array.from(mergedMatchesMap.values());

    const effectiveTeams = storedTeams.length >= teams.length ? storedTeams : teams;
    const effectiveComps = storedComps.length >= competitions.length ? storedComps : competitions;

    const today = new Date().toISOString().split('T')[0];
    let count = 0;

    let effectiveClubProfile: ClubProfile | null = clubProfile;
    if (!effectiveClubProfile?.name && !effectiveClubProfile?.fcfClubCode && !effectiveClubProfile?.fcfClubId && !effectiveClubProfile?.fcfRealCode) {
      try {
        const idbClub = await get('futsal_club_profile');
        if (idbClub) effectiveClubProfile = idbClub;
      } catch {}
    }

    // 0a. Backfill any missing players from downloaded official match actas into club team rosters BEFORE cross-team loan detection
    const actaSyncResult = syncMissingActaPlayersIntoRosters({
      teams: effectiveTeams,
      players: currentPlayers,
      matches: effectiveMatches,
      competitions: effectiveComps,
      clubProfile: effectiveClubProfile,
      createAvatar: generatePlayerAvatarPng
    });
    if (actaSyncResult.changedPlayers.length > 0) {
      await saveAllData('players', actaSyncResult.changedPlayers);
      currentPlayers = actaSyncResult.allPlayers;
    }

    // 0b. Sanitize only clear FCF normative violations (rival teams, cross-season, gender mismatch, or downward category)
    // Never strip valid loans merely because clubProfile metadata hasn't been configured yet.
    for (let idx = 0; idx < currentPlayers.length; idx++) {
      const p = currentPlayers[idx];
      const hasCrossTeamOrigin = Boolean(p.originalTeamId && p.originalTeamId !== p.teamId);
      const isLoanTagged = p.status === 'loan_season' || p.status === 'loan_temporary' || p.status === 'loan_available' || p.status === 'return_available';
      if (!hasCrossTeamOrigin && p.status !== 'loan_available') continue;

      const curTeam = effectiveTeams.find(tm => tm.id === p.teamId);
      const origTeam = p.originalTeamId ? effectiveTeams.find(tm => tm.id === p.originalTeamId) : undefined;
      let isInvalidLoan = false;
      if (hasCrossTeamOrigin && origTeam && curTeam) {
        const elig = validateLoanEligibility(origTeam, curTeam, effectiveComps, effectiveClubProfile, p, effectiveMatches);
        if (!elig.allowed) {
          isInvalidLoan = Boolean(origTeam.isRival || curTeam.isRival || elig.errorCode !== 'NOT_MY_CLUB');
        }
      } else if (p.status === 'loan_available' && (!p.originalTeamId || p.originalTeamId === p.teamId)) {
        isInvalidLoan = true;
      } else if (isLoanTagged && hasCrossTeamOrigin && (!origTeam || !curTeam)) {
        isInvalidLoan = true;
      }

      if (isInvalidLoan) {
        const isKeepBaja = p.status === 'dropped' && Boolean(p.manuallyDropped);
        const cleaned: Player = {
          ...p,
          status: isKeepBaja ? 'dropped' : 'squad',
          manuallyDropped: isKeepBaja ? true : p.manuallyDropped,
          isInjured: isKeepBaja ? false : p.isInjured,
          originalTeamId: undefined,
          destinationTeamId: undefined,
          seasonalTeamId: undefined,
          loanStartDate: undefined,
          loanEndDate: undefined
        };
        await saveData('players', p.id, cleaned);
        currentPlayers[idx] = cleaned;
        count++;
      }
    }

    // 0c. Propagate explicit Baja (status === 'dropped' && manuallyDropped) across ALL same-season team appearances
    // (including active loan_temporary, past loan_available, loan_season, return_available, squad, uncalled)
    const droppedAnchors = currentPlayers.filter(p => p.status === 'dropped' && Boolean(p.manuallyDropped));
    for (const anchor of droppedAnchors) {
      const anchorTeam = effectiveTeams.find(tm => tm.id === anchor.teamId) ||
        (anchor.originalTeamId ? effectiveTeams.find(tm => tm.id === anchor.originalTeamId) : undefined);
      const anchorSeason = anchorTeam ? resolveTeamSeason(anchorTeam, effectiveComps, effectiveMatches) : '';
      const anchorFcf = (anchor.idFcf || '').trim();
      const anchorHasRealFcf = Boolean(anchorFcf && !anchorFcf.startsWith('FCF-'));

      for (let idx = 0; idx < currentPlayers.length; idx++) {
        const sib = currentPlayers[idx];
        if (sib.id === anchor.id) continue;
        const sibFcf = (sib.idFcf || '').trim();
        const sameRealFcf = anchorHasRealFcf && Boolean(sibFcf && !sibFcf.startsWith('FCF-') && sibFcf === anchorFcf);
        if (!sameRealFcf && !arePlayersMatchingByNameAndSurname(anchor, sib)) continue;

        const sibTeam = effectiveTeams.find(tm => tm.id === sib.teamId);
        if (anchorSeason && sibTeam) {
          const explicitlyLinked =
            sib.originalTeamId === anchor.teamId ||
            anchor.originalTeamId === sib.teamId ||
            Boolean(anchor.originalTeamId && sib.originalTeamId === anchor.originalTeamId) ||
            sib.seasonalTeamId === anchor.teamId ||
            anchor.seasonalTeamId === sib.teamId;
          if (!(explicitlyLinked && !sibTeam.season) && resolveTeamSeason(sibTeam, effectiveComps, effectiveMatches) !== anchorSeason) {
            continue;
          }
        }

        if (sib.status !== 'dropped' || !sib.manuallyDropped || sib.isInjured || sib.seasonalTeamId || sib.destinationTeamId) {
          const propagated: Player = {
            ...sib,
            status: 'dropped',
            manuallyDropped: true,
            isInjured: false,
            seasonalTeamId: undefined,
            destinationTeamId: undefined
          };
          await saveData('players', sib.id, propagated);
          currentPlayers[idx] = propagated;
          count++;
        }
      }
    }
    
    // 1. Sync by Date (Return players whose loan has expired)
    const playersToReturn = currentPlayers.filter(p => (p.status === 'loan_season' || p.status === 'loan_temporary') && p.loanEndDate && p.loanEndDate < today && p.originalTeamId && p.teamId !== p.originalTeamId);
    for (const player of playersToReturn) {
      await executeReturnPlayer(params, player.id);
      count++;
    }
    if (playersToReturn.length > 0) {
      const postReturn = await localDataService.getAll<Player>('players').catch(() => [] as Player[]);
      if (postReturn.length > 0) currentPlayers = postReturn;
    }

    // 2. Sync by Status Consistency:
    // In their original team (where !p.originalTeamId || p.originalTeamId === p.teamId):
    // - If actively loaned out in another team of the SAME season: status = 'return_available' (Devolución disponible)
    // - If NOT actively loaned out in another team: status = 'squad' (plantilla activa)
    const mislabeledInOrigin = currentPlayers.filter(p => 
      (!p.originalTeamId || p.originalTeamId === p.teamId) &&
      (p.status === 'loan_season' || p.status === 'loan_temporary' || p.status === 'loan_available' || p.status === 'return_available' || p.status === 'uncalled' || (p.status === 'dropped' && !p.manuallyDropped))
    );

    for (const p of mislabeledInOrigin) {
      const isActivelyLoanedOut = isPlayerActivelyLoanedOutFromTeam(p, p.teamId, currentPlayers, effectiveTeams, effectiveComps, effectiveMatches);
      const correctStatus: PlayerStatus = isActivelyLoanedOut ? 'return_available' : 'squad';
      if (p.status !== correctStatus) {
        const updated = { ...p, status: correctStatus, originalTeamId: isActivelyLoanedOut ? p.teamId : undefined };
        await saveData('players', p.id, updated);
        currentPlayers = currentPlayers.map(item => item.id === p.id ? updated : item);
        count++;
      }
    }

    // 2a. Ensure all actively loaned players have an available record in their origin team in 'return_available' status
    const activelyLoanedPlayers = currentPlayers.filter(p => 
      (p.status === 'loan_season' || p.status === 'loan_temporary') &&
      p.originalTeamId && 
      p.teamId !== p.originalTeamId
    );

    for (const loanedP of activelyLoanedPlayers) {
      const originTeamId = loanedP.originalTeamId!;
      const existingInOrigin = currentPlayers.find(p => 
        p.id !== loanedP.id && 
        p.teamId === originTeamId && 
        arePlayersMatchingByNameAndSurname(loanedP, p)
      );

      if (existingInOrigin) {
        if (existingInOrigin.status !== 'return_available') {
          const updated = {
            ...existingInOrigin,
            status: 'return_available' as PlayerStatus,
            originalTeamId: originTeamId
          };
          await saveData('players', existingInOrigin.id, updated);
          currentPlayers = currentPlayers.map(item => item.id === existingInOrigin.id ? updated : item);
          count++;
        }
      } else {
        // Create origin record in status 'return_available'
        const originSecondaryId = 'p_' + Math.random().toString(36).substr(2, 9);
        const originRecord: Player = {
          ...loanedP,
          id: originSecondaryId,
          teamId: originTeamId,
          originalTeamId: originTeamId,
          status: 'return_available'
        };
        await saveData('players', originSecondaryId, originRecord);
        currentPlayers.push(originRecord);
        count++;
      }
    }

    // 2b. Sync DESTINATION teams (where p.originalTeamId && p.originalTeamId !== p.teamId):
    // In destination teams, if they are not active on loan ('loan_season' | 'loan_temporary')
    // and NOT explicitly marked as Baja (status === 'dropped' && manuallyDropped),
    // their status should be 'loan_available' (Cesión Disponible).
    const mislabeledInDestination = currentPlayers.filter(p => 
      p.originalTeamId && 
      p.teamId !== p.originalTeamId && 
      p.status !== 'loan_season' && 
      p.status !== 'loan_temporary' && 
      p.status !== 'loan_available' &&
      !(p.status === 'dropped' && p.manuallyDropped)
    );

    for (const p of mislabeledInDestination) {
      const curTeam = effectiveTeams.find(tm => tm.id === p.teamId);
      const origTeam = effectiveTeams.find(tm => tm.id === p.originalTeamId);
      if (origTeam && curTeam && !validateLoanEligibility(origTeam, curTeam, effectiveComps, effectiveClubProfile, p, effectiveMatches).allowed) {
        continue;
      }
      const updated = { ...p, status: 'loan_available' as PlayerStatus };
      await saveData('players', p.id, updated);
      currentPlayers = currentPlayers.map(item => item.id === p.id ? updated : item);
      count++;
    }

    // 3. Search across club teams IN THE SAME SEASON for UNLINKED duplicate players (including newly discovered acta appearances
    // of a player whose base record is either unlinked or already linked to another team)
    const localTeamsList = effectiveTeams.filter(t => isTeamInMyClub(t, effectiveClubProfile));
    const localTeamIds = new Set(localTeamsList.map(t => t.id));
    const teamByIdMap = new Map(localTeamsList.map(t => [t.id, t]));

    const isUnlinkedCandidate = (p: Player) =>
      localTeamIds.has(p.teamId) &&
      (!p.status || p.status === 'squad' || p.status === 'injured' || (p.status === 'dropped' && !p.manuallyDropped) || isPlayerInjured(p)) &&
      (!p.originalTeamId || p.originalTeamId === p.teamId);

    const isCanonicalOriginCandidate = (p: Player) =>
      localTeamIds.has(p.teamId) &&
      p.status === 'return_available' &&
      (!p.originalTeamId || p.originalTeamId === p.teamId);

    const unlinkedPlayers = currentPlayers.filter(isUnlinkedCandidate);
    const allLinkablePool = currentPlayers.filter(p => isUnlinkedCandidate(p) || isCanonicalOriginCandidate(p));

    const detectedCandidateGroups: LoanSyncCandidateGroup[] = [];
    const consumedUnlinkedIds = new Set<string>();

    for (const anchor of unlinkedPlayers) {
      if (consumedUnlinkedIds.has(anchor.id)) continue;
      const tAnchor = teamByIdMap.get(anchor.teamId);
      if (!tAnchor) continue;
      const sAnchor = resolveTeamSeason(tAnchor, effectiveComps, effectiveMatches);

      // Find all matching same-season records in other club teams (both unlinked & canonical origin records)
      const group: Player[] = [anchor];
      const groupTeamIds = new Set<string>([anchor.teamId]);

      for (const other of allLinkablePool) {
        if (other.id === anchor.id || groupTeamIds.has(other.teamId)) continue;
        const tOther = teamByIdMap.get(other.teamId);
        if (!tOther) continue;
        const sOther = resolveTeamSeason(tOther, effectiveComps, effectiveMatches);
        if (sAnchor !== sOther) continue;

        if (anchor.originalTeamId === other.teamId || other.originalTeamId === anchor.teamId) continue;
        if (
          anchor.ignoredLoanSyncIds?.includes(other.id) ||
          anchor.ignoredLoanSyncIds?.includes(other.teamId) ||
          other.ignoredLoanSyncIds?.includes(anchor.id) ||
          other.ignoredLoanSyncIds?.includes(anchor.teamId)
        ) {
          continue;
        }

        if (!arePlayersMatchingByNameAndSurname(anchor, other)) continue;

        const inferredFemalePair = canInferFemaleMatchForLoanSync(anchor, tAnchor, other, tOther, effectiveComps);
        const pAnchorForCheck: Player = inferredFemalePair && hasExplicitPlayerGender(anchor) !== 'M' ? { ...anchor, gender: 'F', isFemenino: true } : anchor;
        const pOtherForCheck: Player = inferredFemalePair && hasExplicitPlayerGender(other) !== 'M' ? { ...other, gender: 'F', isFemenino: true } : other;
        const fwdAllowed = validateLoanEligibility(tAnchor, tOther, effectiveComps, effectiveClubProfile, pAnchorForCheck, effectiveMatches).allowed;
        const revAllowed = validateLoanEligibility(tOther, tAnchor, effectiveComps, effectiveClubProfile, pOtherForCheck, effectiveMatches).allowed;
        if (!fwdAllowed && !revAllowed) continue;

        group.push(other);
        groupTeamIds.add(other.teamId);
      }

      if (group.length > 1) {
        const hasEligiblePair = group.some(pSrc => {
          const tSrc = teamByIdMap.get(pSrc.teamId);
          return group.some(pTgt => {
            if (pSrc.id === pTgt.id || pSrc.teamId === pTgt.teamId) return false;
            const tTgt = teamByIdMap.get(pTgt.teamId);
            const inferFem = canInferFemaleMatchForLoanSync(pSrc, tSrc, pTgt, tTgt, effectiveComps);
            const pSrcForCheck: Player = inferFem && hasExplicitPlayerGender(pSrc) !== 'M' ? { ...pSrc, gender: 'F', isFemenino: true } : pSrc;
            return validateLoanEligibility(tSrc, tTgt, effectiveComps, effectiveClubProfile, pSrcForCheck, effectiveMatches).allowed;
          });
        });
        if (!hasEligiblePair) continue;

        // Order: canonical 'return_available' origin first if present, then by category rank ascending
        const orderedGroup = [...group].sort((a, b) => {
          const aOriginLoaned = isCanonicalOriginCandidate(a) ? 0 : 1;
          const bOriginLoaned = isCanonicalOriginCandidate(b) ? 0 : 1;
          if (aOriginLoaned !== bOriginLoaned) return aOriginLoaned - bOriginLoaned;
          const ta = teamByIdMap.get(a.teamId);
          const tb = teamByIdMap.get(b.teamId);
          const ra = resolveTeamCategoryInfo(ta, effectiveComps).rank ?? 99;
          const rb = resolveTeamCategoryInfo(tb, effectiveComps).rank ?? 99;
          return ra - rb;
        });
        detectedCandidateGroups.push({
          deduplicationKey: `name_${orderedGroup[0].id}`,
          playerName: orderedGroup.map(p => p.name).sort((a, b) => b.length - a.length)[0],
          players: orderedGroup
        });
        group.forEach(gp => {
          if (isUnlinkedCandidate(gp)) consumedUnlinkedIds.add(gp.id);
        });
      }
    }

    setPlayers(currentPlayers);

    // If matches detected, open Full-Screen LoanSyncSuggestionsModal
    if (detectedCandidateGroups.length > 0) {
      setLoanSyncCandidateGroups(detectedCandidateGroups);
      setIsLoanSyncModalOpen(true);
      const actaMsg = actaSyncResult.addedCount > 0 ? ` (+${actaSyncResult.addedCount} añadidos desde actas)` : '';
      setToast({ 
        message: `¡Sincronización completada${actaMsg}! Se detectaron ${detectedCandidateGroups.length} sugerencias de cesión/fusión por nombre y apellidos.`, 
        type: 'success' 
      });
    } else {
      setIsLoanManagementModalOpen(true);
      const actaInfo = actaSyncResult.addedCount > 0
        ? `Se recuperaron ${actaSyncResult.addedCount} jugadores desde actas a sus plantillas. `
        : '';
      setToast({ message: `${actaInfo}Sincronización de cesiones completada.`, type: actaSyncResult.addedCount > 0 ? 'success' : 'info' });
    }
  } catch (err) {
    console.error('Error syncing loans:', err);
    setToast({ message: 'Error al sincronizar cesiones.', type: 'error' });
  } finally {
    setIsSyncingLoans(false);
  }
};
