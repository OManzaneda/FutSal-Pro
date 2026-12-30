import React from 'react';
import {
  Player,
  Team,
  Match,
  MatchEvent,
  MatchSettings,
  Formation,
} from '../types';
import { ToastType } from '../components/Toast';
import { STANDARD_FORMATIONS } from '../components/TacticsEditor';
import { publishLiveClock, mergeLiveClockIntoMatch } from './liveClockStore';
import { canUncallMatchPlayer, mapTacticalPosToRole, getPenaltyShooterCandidates } from './matchUtils';
import { toggleFullscreen } from './fullscreen';

export interface LiveMatchHandlerParams {
  match: Match | null;
  matchRef: React.MutableRefObject<Match | null>;
  history: Match[];
  teams: Team[];
  players: Player[];
  formations: Formation[];
  matchSettings: MatchSettings;
  currentMatchStats: any;
  matchRemovedPlayerIds: Set<string>;
  pendingSubstitutions: any[];
  selectedPlayerForSwap: string | null;
  selectedPlayerForEvent: string | null;
  selectingTeamForGoal: 'A' | 'B' | null;
  isTimerRunning: boolean;
  lastTimerStopRealTime: number | null;
  viewingMatchDetails: Match | null;
  manualEventType: MatchEvent['type'];
  manualEventPeriod: number;
  manualEventIsBreak: boolean;
  manualEventTime: number;
  manualEventFoulType: any;
  manualEventPlayerId: string;
  manualEventRelatedPlayerId: string;
  manualEventIsStarter: boolean;
  manualEventIsCaptain: boolean;
  saveData: (collectionName: string, id: string, data: any) => Promise<void>;
  updateMatchData: (updatedMatch: Match) => Promise<void>;
  resolveMatchTeamId: (currentMatch: Match, playerId?: string, explicitTeamId?: string, preferredTeamSide?: 'A' | 'B' | null) => string;
  handleDownloadBackup: (matchData?: Match, silent?: boolean) => Promise<void> | void;
  setMatch: React.Dispatch<React.SetStateAction<Match | null>>;
  setHistory: React.Dispatch<React.SetStateAction<Match[]>>;
  setMatchSettings: React.Dispatch<React.SetStateAction<MatchSettings>>;
  setIsTimerRunning: React.Dispatch<React.SetStateAction<boolean>>;
  setLastTimerStopRealTime: React.Dispatch<React.SetStateAction<number | null>>;
  setSelectedPlayerForSwap: React.Dispatch<React.SetStateAction<string | null>>;
  setSelectedPlayerForEvent: React.Dispatch<React.SetStateAction<string | null>>;
  setSelectingTeamForGoal: React.Dispatch<React.SetStateAction<'A' | 'B' | null>>;
  setPendingGoalScorerId: React.Dispatch<React.SetStateAction<string | null>>;
  setPendingSubstitutions: React.Dispatch<React.SetStateAction<any[]>>;
  setPendingPenaltyTeam: React.Dispatch<React.SetStateAction<'A' | 'B' | null>>;
  setPendingPenaltyType: React.Dispatch<React.SetStateAction<any>>;
  setIsSelectingPenaltyShooter: React.Dispatch<React.SetStateAction<boolean>>;
  setIsAskingForPenaltyGoal: React.Dispatch<React.SetStateAction<boolean>>;
  setIsPenaltyShootoutActive: React.Dispatch<React.SetStateAction<boolean>>;
  setIsEndMatchModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setIsExitMatchModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setIsRestartingMatch: React.Dispatch<React.SetStateAction<boolean>>;
  setIsSettingsOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setShowMatchFinishAnimation: React.Dispatch<React.SetStateAction<boolean>>;
  setLoanReturnPlayers: React.Dispatch<React.SetStateAction<Player[]>>;
  setIsLoanReturnModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setIsUncalledCollapsed: React.Dispatch<React.SetStateAction<boolean>>;
  setIsAddingManualEvent: React.Dispatch<React.SetStateAction<boolean>>;
  setEditingEvent: React.Dispatch<React.SetStateAction<MatchEvent | null>>;
  setViewingMatchDetails: React.Dispatch<React.SetStateAction<Match | null>>;
  setManualEventPlayerId: React.Dispatch<React.SetStateAction<string>>;
  setManualEventTime: React.Dispatch<React.SetStateAction<number>>;
  setManualEventIsStarter: React.Dispatch<React.SetStateAction<boolean>>;
  setManualEventIsCaptain: React.Dispatch<React.SetStateAction<boolean>>;
  setActiveTab: (tab: any) => void;
  setPreviousTab: (tab: any) => void;
  setToast: (toast: { message: string; type: ToastType } | null) => void;
  setConfirmation: React.Dispatch<React.SetStateAction<any>>;
  t: (key: any) => string;
}

export const executeStartMatch = async (params: LiveMatchHandlerParams, updates: Partial<Match>) => {
const { match, matchRef, history, teams, players, formations, matchSettings, currentMatchStats, matchRemovedPlayerIds, pendingSubstitutions, selectedPlayerForSwap, selectedPlayerForEvent, selectingTeamForGoal, isTimerRunning, lastTimerStopRealTime, viewingMatchDetails, manualEventType, manualEventPeriod, manualEventIsBreak, manualEventTime, manualEventFoulType, manualEventPlayerId, manualEventRelatedPlayerId, manualEventIsStarter, manualEventIsCaptain, saveData, updateMatchData, resolveMatchTeamId, handleDownloadBackup, setMatch, setHistory, setMatchSettings, setIsTimerRunning, setLastTimerStopRealTime, setSelectedPlayerForSwap, setSelectedPlayerForEvent, setSelectingTeamForGoal, setPendingGoalScorerId, setPendingSubstitutions, setPendingPenaltyTeam, setPendingPenaltyType, setIsSelectingPenaltyShooter, setIsAskingForPenaltyGoal, setIsPenaltyShootoutActive, setIsEndMatchModalOpen, setIsExitMatchModalOpen, setIsRestartingMatch, setIsSettingsOpen, setShowMatchFinishAnimation, setLoanReturnPlayers, setIsLoanReturnModalOpen, setIsUncalledCollapsed, setIsAddingManualEvent, setEditingEvent, setViewingMatchDetails, setManualEventPlayerId, setManualEventTime, setManualEventIsStarter, setManualEventIsCaptain, setActiveTab, setPreviousTab, setToast, setConfirmation, t } = params;
  console.log('startMatch players:', players);
  // No esperamos al fullscreen para evitar bloqueos en tablets/móviles
  toggleFullscreen().catch(e => console.error('Fullscreen error:', e));

  const teamAId = updates.teamAId || matchSettings.teamAId;
  const teamBId = updates.teamBId || matchSettings.teamBId;

  if (!teamAId || !teamBId) {
    setPreviousTab('live');
    setActiveTab('teams');
    return;
  }

  const teamA = teams.find(t => t.id === teamAId);
  const teamB = teams.find(t => t.id === teamBId);

  if (!teamA || !teamB) return;

  const teamAPlayers = Array(5).fill('');
  const teamBPlayers = Array(5).fill('');

  const isMyTeamLocal = updates.isMyTeamLocal !== false;
  const myTeamId = isMyTeamLocal ? teamA.id : teamB.id;

  const matchId = Math.random().toString(36).substr(2, 9);
  const matchEvents: MatchEvent[] = [];
  players.filter(p => {
    if (p.teamId !== myTeamId) return false;
    const st = p.status || 'squad';
    return st === 'squad' || st === 'loan_season' || st === 'loan_temporary';
  }).forEach(p => {
    matchEvents.push({
      id: Math.random().toString(36).substr(2, 9),
      matchId: matchId,
      type: 'CONVOCADO',
      playerId: p.id,
      teamId: myTeamId,
      period: 1,
      timestamp: 0,
      realTimestamp: Date.now()
    });
  });

  const myTeamObj = updates.isMyTeamLocal !== false ? teamA : teamB;
  const initialTeamTactics = (myTeamObj?.tactics && myTeamObj.tactics.length === 5) 
    ? myTeamObj.tactics 
    : formations.find(f => f.teamId === myTeamObj?.id)?.positions || STANDARD_FORMATIONS[0].positions;

  let newMatch: Match = {
    id: matchId,
    teamAId: teamA.id,
    teamBId: teamB.id,
    scoreA: 0,
    scoreB: 0,
    status: 'SCHEDULED',
    duration: 0,
    globalDuration: 0,
    events: matchEvents,
    lineupA: [...teamAPlayers],
    lineupB: [...teamBPlayers],
    initialLineupA: [...teamAPlayers],
    initialLineupB: [...teamBPlayers],
    tactics: initialTeamTactics,
    settings: matchSettings,
    currentPeriod: 1,
    location: updates.location || '',
    date: updates.date || new Date().toISOString().split('T')[0],
    time: updates.time || '',
    referee: updates.referee || '',
    coachingStaff: updates.coachingStaff,
    rivalLineupText: updates.rivalLineupText || '',
    eventType: updates.eventType || 'AMISTOSO',
    eventTitle: updates.eventTitle || '',
    notes: updates.notes || '',
    competitionId: updates.competitionId || undefined,
    isMyTeamLocal: updates.isMyTeamLocal !== false,
    globalTimerStarted: false,
    userId: 'offline'
  };

  try {
    await saveData('matches', newMatch.id, newMatch);
    publishLiveClock(newMatch.id, 0, 0, false, false);
    matchRef.current = newMatch;
    setMatch(newMatch);
    setIsSettingsOpen(false);
    setActiveTab('live');
    setIsTimerRunning(false);
  } catch (error: any) {
    console.error('Error starting match:', error);
  }
};


export const executeSwapAction = (params: LiveMatchHandlerParams, p1Id: string, targetId: string, currentMatchState: Match = params.match!, skipEvent: boolean = false): Match | null => {
const { match, matchRef, history, teams, players, formations, matchSettings, currentMatchStats, matchRemovedPlayerIds, pendingSubstitutions, selectedPlayerForSwap, selectedPlayerForEvent, selectingTeamForGoal, isTimerRunning, lastTimerStopRealTime, viewingMatchDetails, manualEventType, manualEventPeriod, manualEventIsBreak, manualEventTime, manualEventFoulType, manualEventPlayerId, manualEventRelatedPlayerId, manualEventIsStarter, manualEventIsCaptain, saveData, updateMatchData, resolveMatchTeamId, handleDownloadBackup, setMatch, setHistory, setMatchSettings, setIsTimerRunning, setLastTimerStopRealTime, setSelectedPlayerForSwap, setSelectedPlayerForEvent, setSelectingTeamForGoal, setPendingGoalScorerId, setPendingSubstitutions, setPendingPenaltyTeam, setPendingPenaltyType, setIsSelectingPenaltyShooter, setIsAskingForPenaltyGoal, setIsPenaltyShootoutActive, setIsEndMatchModalOpen, setIsExitMatchModalOpen, setIsRestartingMatch, setIsSettingsOpen, setShowMatchFinishAnimation, setLoanReturnPlayers, setIsLoanReturnModalOpen, setIsUncalledCollapsed, setIsAddingManualEvent, setEditingEvent, setViewingMatchDetails, setManualEventPlayerId, setManualEventTime, setManualEventIsStarter, setManualEventIsCaptain, setActiveTab, setPreviousTab, setToast, setConfirmation, t } = params;
  if (!currentMatchState || currentMatchState.status === 'FINISHED' || !targetId) return null;

  const p1 = players.find(p => p.id === p1Id);
  if (!p1) return currentMatchState;

  const isTeamA = p1.teamId === currentMatchState.teamAId;
  const lineupKey = isTeamA ? 'lineupA' : 'lineupB';
  let currentLineup = [...(currentMatchState[lineupKey] || [])];
  while (currentLineup.length < 5) currentLineup.push('');
  if (currentLineup.length > 5) currentLineup = currentLineup.slice(0, 5);

  // Handle position-based target (POS_0, POS_1, etc.)
  const isPosTarget = targetId.startsWith('POS_');
  const targetIdx = isPosTarget ? parseInt(targetId.split('_')[1]) : -1;

  const idx1 = currentLineup.indexOf(p1Id);
  let idx2 = isPosTarget ? targetIdx : currentLineup.indexOf(targetId);

  // If targetId is a player ID, check team
  if (!isPosTarget && targetId !== 'BENCH' && targetId !== 'PITCH') {
    const p2 = players.find(p => p.id === targetId);
    if (p1.teamId !== p2?.teamId) return currentMatchState;
  }

  // Perform swap
  let playerIn = '';
  let playerOut = '';

  if (idx1 !== -1 && idx2 === -1) {
    // From pitch to bench (or empty slot if idx2 was -1 but targetId was a player ID not on pitch)
    playerOut = p1Id;
    if (targetId !== 'BENCH' && !isPosTarget) {
      currentLineup[idx1] = targetId;
      playerIn = targetId;
    } else {
      currentLineup[idx1] = '';
    }
  } else if (idx1 === -1 && idx2 !== -1) {
    // From bench to pitch (specific slot)
    playerIn = p1Id;
    if (currentLineup[idx2]) {
      playerOut = currentLineup[idx2];
    }
    currentLineup[idx2] = p1Id;
  } else if (idx1 !== -1 && idx2 !== -1) {
    // Swap two positions on pitch
    const temp = currentLineup[idx1];
    currentLineup[idx1] = currentLineup[idx2];
    currentLineup[idx2] = temp;
  } else if (idx1 === -1 && idx2 === -1) {
    // Both on bench? Should not happen with this logic, but return state
    return currentMatchState;
  }

  const isSubstitution = playerIn !== '' || playerOut !== '';

  if (!isSubstitution || skipEvent) {
    return { ...currentMatchState, [lineupKey]: currentLineup };
  }

  const initialLineupKey = isTeamA ? 'initialLineupA' : 'initialLineupB';
  const isPreparation = currentMatchState.status === 'SCHEDULED';

  if (isPreparation) {
    return {
      ...currentMatchState,
      [lineupKey]: currentLineup,
      [initialLineupKey]: [...currentLineup],
    };
  }

  // Log substitution event if match is live
  const isSubIn = playerIn !== '' && playerOut === '';
  const isSubOut = playerIn === '' && playerOut !== '';
  const isSubBoth = playerIn !== '' && playerOut !== '';
  const eventType = isSubIn ? 'SUB_IN' : (isSubOut ? 'SUB_OUT' : 'SUBSTITUTION');

  const newEvent: MatchEvent = {
    id: Math.random().toString(36).substr(2, 9),
    matchId: currentMatchState.id,
    type: eventType,
    playerId: playerIn !== '' ? playerIn : playerOut, // For SUB_IN/SUBSTITUTION, playerId=IN. For SUB_OUT, playerId=OUT.
    relatedPlayerId: isSubBoth ? playerOut : undefined,
    period: currentMatchState.currentPeriod,
    timestamp: currentMatchState.isBreak ? 0 : currentMatchState.duration,
    realTimestamp: Date.now(),
    isStarter: false,
    isBreak: currentMatchState.isBreak
  };

  console.log('executeSwap: new event isBreak', newEvent.isBreak, 'currentMatchState.isBreak', currentMatchState.isBreak);

  return {
    ...currentMatchState,
    [lineupKey]: currentLineup,
    events: [newEvent, ...(currentMatchState.events || [])]
  };
};

export const executeRemoveFromMatch = (params: LiveMatchHandlerParams, playerId: string) => {
const { match, matchRef, history, teams, players, formations, matchSettings, currentMatchStats, matchRemovedPlayerIds, pendingSubstitutions, selectedPlayerForSwap, selectedPlayerForEvent, selectingTeamForGoal, isTimerRunning, lastTimerStopRealTime, viewingMatchDetails, manualEventType, manualEventPeriod, manualEventIsBreak, manualEventTime, manualEventFoulType, manualEventPlayerId, manualEventRelatedPlayerId, manualEventIsStarter, manualEventIsCaptain, saveData, updateMatchData, resolveMatchTeamId, handleDownloadBackup, setMatch, setHistory, setMatchSettings, setIsTimerRunning, setLastTimerStopRealTime, setSelectedPlayerForSwap, setSelectedPlayerForEvent, setSelectingTeamForGoal, setPendingGoalScorerId, setPendingSubstitutions, setPendingPenaltyTeam, setPendingPenaltyType, setIsSelectingPenaltyShooter, setIsAskingForPenaltyGoal, setIsPenaltyShootoutActive, setIsEndMatchModalOpen, setIsExitMatchModalOpen, setIsRestartingMatch, setIsSettingsOpen, setShowMatchFinishAnimation, setLoanReturnPlayers, setIsLoanReturnModalOpen, setIsUncalledCollapsed, setIsAddingManualEvent, setEditingEvent, setViewingMatchDetails, setManualEventPlayerId, setManualEventTime, setManualEventIsStarter, setManualEventIsCaptain, setActiveTab, setPreviousTab, setToast, setConfirmation, t } = params;
  if (!match) return;

  const uncallCheck = canUncallMatchPlayer(match, playerId, currentMatchStats, players);
  if (!uncallCheck.canUncall) {
    const playerObj = players.find(p => p.id === playerId);
    const firstName = playerObj?.name?.split(' ')[0] || 'el jugador';
    if (uncallCheck.reason === 'on_pitch') {
      setToast({
        message: `No se puede desconvocar a ${firstName}: está en pista. Debe estar en el banquillo.`,
        type: 'error'
      });
    } else if (uncallCheck.reason === 'already_entered') {
      setToast({
        message: `No se puede desconvocar a ${firstName}: ya ha entrado a pista.`,
        type: 'error'
      });
    }
    return;
  }

  const teamId = match.isMyTeamLocal !== false ? match.teamAId : match.teamBId;
  const newRemovedPlayers = Array.from(new Set([...(match.removedPlayers || []), playerId]));
  const newIncludedPlayers = (match.includedPlayers || []).filter(id => id !== playerId);

  // Filter out previous CONVOCADO, STARTER, or UNCALLED events for this player to prevent duplicate/conflicting status
  const filteredEvents = (match.events || []).filter(
    e => !(e.playerId === playerId && (e.type === 'CONVOCADO' || e.type === 'STARTER' || e.type === 'UNCALLED'))
  );

  const uncalledEvent: MatchEvent = {
    id: Math.random().toString(36).substr(2, 9),
    matchId: match.id,
    type: 'UNCALLED',
    playerId: playerId,
    teamId,
    period: match.currentPeriod || 1,
    timestamp: -1,
    realTimestamp: Date.now()
  };

  const updatedMatch: Match = {
    ...match,
    captainId: match.captainId === playerId ? undefined : match.captainId,
    removedPlayers: newRemovedPlayers,
    includedPlayers: newIncludedPlayers,
    lineupA: (match.lineupA || []).map(id => id === playerId ? '' : id),
    lineupB: (match.lineupB || []).map(id => id === playerId ? '' : id),
    initialLineupA: (match.initialLineupA || []).map(id => id === playerId ? '' : id),
    initialLineupB: (match.initialLineupB || []).map(id => id === playerId ? '' : id),
    events: [uncalledEvent, ...filteredEvents]
  };

  setPendingSubstitutions(prev => prev.filter(s => s.playerInId !== playerId && s.playerOutId !== playerId));
  if (selectedPlayerForSwap === playerId) setSelectedPlayerForSwap(null);
  if (selectedPlayerForEvent === playerId) setSelectedPlayerForEvent(null);

  setMatch(updatedMatch);
  updateMatchData(updatedMatch);
};

export const callUpPlayerInMatchHelper = (params: LiveMatchHandlerParams, currentMatchState: Match, playerId: string): Match => {
const { match, matchRef, history, teams, players, formations, matchSettings, currentMatchStats, matchRemovedPlayerIds, pendingSubstitutions, selectedPlayerForSwap, selectedPlayerForEvent, selectingTeamForGoal, isTimerRunning, lastTimerStopRealTime, viewingMatchDetails, manualEventType, manualEventPeriod, manualEventIsBreak, manualEventTime, manualEventFoulType, manualEventPlayerId, manualEventRelatedPlayerId, manualEventIsStarter, manualEventIsCaptain, saveData, updateMatchData, resolveMatchTeamId, handleDownloadBackup, setMatch, setHistory, setMatchSettings, setIsTimerRunning, setLastTimerStopRealTime, setSelectedPlayerForSwap, setSelectedPlayerForEvent, setSelectingTeamForGoal, setPendingGoalScorerId, setPendingSubstitutions, setPendingPenaltyTeam, setPendingPenaltyType, setIsSelectingPenaltyShooter, setIsAskingForPenaltyGoal, setIsPenaltyShootoutActive, setIsEndMatchModalOpen, setIsExitMatchModalOpen, setIsRestartingMatch, setIsSettingsOpen, setShowMatchFinishAnimation, setLoanReturnPlayers, setIsLoanReturnModalOpen, setIsUncalledCollapsed, setIsAddingManualEvent, setEditingEvent, setViewingMatchDetails, setManualEventPlayerId, setManualEventTime, setManualEventIsStarter, setManualEventIsCaptain, setActiveTab, setPreviousTab, setToast, setConfirmation, t } = params;
  const teamId = currentMatchState.isMyTeamLocal !== false ? currentMatchState.teamAId : currentMatchState.teamBId;
  const newRemovedPlayers = (currentMatchState.removedPlayers || []).filter(id => id !== playerId);
  const newIncludedPlayers = Array.from(new Set([...(currentMatchState.includedPlayers || []), playerId]));
  const filteredEvents = (currentMatchState.events || []).filter(e => !(e.type === 'UNCALLED' && e.playerId === playerId));

  const hasConvocado = filteredEvents.some(e => e.type === 'CONVOCADO' && e.playerId === playerId);
  const newEvents = [...filteredEvents];
  if (!hasConvocado) {
    const playerObj = players.find(p => p.id === playerId);
    newEvents.unshift({
      id: Math.random().toString(36).substr(2, 9),
      matchId: currentMatchState.id,
      type: 'CONVOCADO',
      playerId,
      teamId,
      isCaptain: currentMatchState.captainId ? currentMatchState.captainId === playerId : !!playerObj?.isCaptain,
      period: 1,
      timestamp: 0,
      realTimestamp: Date.now()
    } as MatchEvent);
  }

  return {
    ...currentMatchState,
    removedPlayers: newRemovedPlayers,
    includedPlayers: newIncludedPlayers,
    events: newEvents
  };
};

export const executeAddToMatch = (params: LiveMatchHandlerParams, playerId: string) => {
const { match, matchRef, history, teams, players, formations, matchSettings, currentMatchStats, matchRemovedPlayerIds, pendingSubstitutions, selectedPlayerForSwap, selectedPlayerForEvent, selectingTeamForGoal, isTimerRunning, lastTimerStopRealTime, viewingMatchDetails, manualEventType, manualEventPeriod, manualEventIsBreak, manualEventTime, manualEventFoulType, manualEventPlayerId, manualEventRelatedPlayerId, manualEventIsStarter, manualEventIsCaptain, saveData, updateMatchData, resolveMatchTeamId, handleDownloadBackup, setMatch, setHistory, setMatchSettings, setIsTimerRunning, setLastTimerStopRealTime, setSelectedPlayerForSwap, setSelectedPlayerForEvent, setSelectingTeamForGoal, setPendingGoalScorerId, setPendingSubstitutions, setPendingPenaltyTeam, setPendingPenaltyType, setIsSelectingPenaltyShooter, setIsAskingForPenaltyGoal, setIsPenaltyShootoutActive, setIsEndMatchModalOpen, setIsExitMatchModalOpen, setIsRestartingMatch, setIsSettingsOpen, setShowMatchFinishAnimation, setLoanReturnPlayers, setIsLoanReturnModalOpen, setIsUncalledCollapsed, setIsAddingManualEvent, setEditingEvent, setViewingMatchDetails, setManualEventPlayerId, setManualEventTime, setManualEventIsStarter, setManualEventIsCaptain, setActiveTab, setPreviousTab, setToast, setConfirmation, t } = params;
  if (!match) return;
  
  // Check if player has a red card
  const hasRedCard = (match.events || []).some(e => e.type === 'RED_CARD' && e.playerId === playerId);
  if (hasRedCard) {
    // Cannot add back a player with a red card
    return;
  }

  const updatedMatch = callUpPlayerInMatchHelper(params, match, playerId);
  if (selectedPlayerForSwap === playerId) setSelectedPlayerForSwap(null);
  if (selectedPlayerForEvent === playerId) setSelectedPlayerForEvent(null);
  setMatch(updatedMatch);
  updateMatchData(updatedMatch);
};

export const executeHandleSwap = (params: LiveMatchHandlerParams, p1Id: string, p2Id?: string) => {
const { match, matchRef, history, teams, players, formations, matchSettings, currentMatchStats, matchRemovedPlayerIds, pendingSubstitutions, selectedPlayerForSwap, selectedPlayerForEvent, selectingTeamForGoal, isTimerRunning, lastTimerStopRealTime, viewingMatchDetails, manualEventType, manualEventPeriod, manualEventIsBreak, manualEventTime, manualEventFoulType, manualEventPlayerId, manualEventRelatedPlayerId, manualEventIsStarter, manualEventIsCaptain, saveData, updateMatchData, resolveMatchTeamId, handleDownloadBackup, setMatch, setHistory, setMatchSettings, setIsTimerRunning, setLastTimerStopRealTime, setSelectedPlayerForSwap, setSelectedPlayerForEvent, setSelectingTeamForGoal, setPendingGoalScorerId, setPendingSubstitutions, setPendingPenaltyTeam, setPendingPenaltyType, setIsSelectingPenaltyShooter, setIsAskingForPenaltyGoal, setIsPenaltyShootoutActive, setIsEndMatchModalOpen, setIsExitMatchModalOpen, setIsRestartingMatch, setIsSettingsOpen, setShowMatchFinishAnimation, setLoanReturnPlayers, setIsLoanReturnModalOpen, setIsUncalledCollapsed, setIsAddingManualEvent, setEditingEvent, setViewingMatchDetails, setManualEventPlayerId, setManualEventTime, setManualEventIsStarter, setManualEventIsCaptain, setActiveTab, setPreviousTab, setToast, setConfirmation, t } = params;
  const currentMatch = mergeLiveClockIntoMatch(matchRef.current || match) || (matchRef.current || match);
  if (!currentMatch) return;

  // Normalize p1Id/p2Id if needed
  let activePlayerId = p1Id;
  let targetId = p2Id;

  if (!targetId) {
    if (selectedPlayerForSwap && selectedPlayerForSwap !== activePlayerId) {
      const pId = selectedPlayerForSwap;
      setSelectedPlayerForSwap(null);
      executeHandleSwap(params, pId, activePlayerId);
      return;
    }
    if (selectedPlayerForSwap === activePlayerId) {
      setSelectedPlayerForSwap(null);
      return;
    }
    setSelectedPlayerForSwap(activePlayerId);
    return;
  }

  // If p1Id is a position and p2Id is a player, swap them so activePlayerId is the player
  if (activePlayerId.startsWith('POS_') && targetId && !targetId.startsWith('POS_') && targetId !== 'PITCH' && targetId !== 'BENCH') {
    const temp = activePlayerId;
    activePlayerId = targetId;
    targetId = temp;
  }

  // Check if activePlayerId has a red card
  if (!activePlayerId.startsWith('POS_')) {
    const hasRedCard = currentMatch.events.some(e => e.type === 'RED_CARD' && e.playerId === activePlayerId);
    if (hasRedCard) return;
  }

  // Check if targetId has a red card
  if (targetId && !targetId.startsWith('POS_') && targetId !== 'PITCH' && targetId !== 'BENCH') {
    const targetHasRedCard = currentMatch.events.some(e => e.type === 'RED_CARD' && e.playerId === targetId);
    if (targetHasRedCard) return;
  }

  // If activePlayerId is a position and we have a selected player, move player to that position
  if (activePlayerId.startsWith('POS_') && selectedPlayerForSwap) {
    if (!selectedPlayerForSwap.startsWith('POS_')) {
      const pId = selectedPlayerForSwap;
      setSelectedPlayerForSwap(null);
      executeHandleSwap(params, pId, activePlayerId);
      return;
    } else {
      // Both are positions, just select the new one
      setSelectedPlayerForSwap(activePlayerId);
      return;
    }
  }

  // If activePlayerId is a position and no player selected, just select the position
  if (activePlayerId.startsWith('POS_')) {
    setSelectedPlayerForSwap(activePlayerId);
    return;
  }

  // Handle direct drag and drop or explicit target
  if (targetId && targetId !== activePlayerId) {
    const p1 = players.find(p => p.id === activePlayerId);
    if (!p1) return;

    let baseMatch = currentMatch;
    if (!activePlayerId.startsWith('POS_') && matchRemovedPlayerIds.has(activePlayerId)) {
      baseMatch = callUpPlayerInMatchHelper(params, baseMatch, activePlayerId);
    }
    if (targetId && !targetId.startsWith('POS_') && targetId !== 'PITCH' && targetId !== 'BENCH' && matchRemovedPlayerIds.has(targetId)) {
      baseMatch = callUpPlayerInMatchHelper(params, baseMatch, targetId);
    }

    const isTeamA = p1.teamId === baseMatch.teamAId;
    const lineupKey = isTeamA ? 'lineupA' : 'lineupB';
    const initialLineupKey = isTeamA ? 'initialLineupA' : 'initialLineupB';
    let currentLineup = [...(baseMatch[lineupKey] || [])];
    while (currentLineup.length < 5) currentLineup.push('');
    if (currentLineup.length > 5) currentLineup = currentLineup.slice(0, 5);

    if (targetId === 'PITCH') {
      if (currentLineup.includes(activePlayerId)) return;
      
      const tactics = baseMatch.tactics || STANDARD_FORMATIONS[0].positions;
      
      let emptyIdx = -1;
      const freeIndices: number[] = [];
      for (let idx = 0; idx < currentLineup.length; idx++) {
        if (currentLineup[idx] === '') {
          const isTargeted = pendingSubstitutions.some(s => s.playerOutId === `POS_${idx}`);
          if (!isTargeted) {
            freeIndices.push(idx);
          }
        }
      }

      if (freeIndices.length > 0) {
        const primaryPos = p1.position ? String(p1.position).toUpperCase() : 'LIBRE';
        const secondaryPos = p1.secondaryPosition ? String(p1.secondaryPosition).toUpperCase() : '';
        const side = p1.side ? String(p1.side).toUpperCase() : '';

        // 1. Check primary position match
        const primaryMatches = freeIndices.filter(idx => {
          const pos = tactics[idx];
          const role = mapTacticalPosToRole(pos, primaryPos as any);
          return role === primaryPos || (primaryPos === 'ALA' && role === 'ALA');
        });

        if (primaryMatches.length > 0) {
          if (side && primaryMatches.length > 1) {
            const matchedSide = primaryMatches.find(idx => {
              const x = tactics[idx]?.x ?? 50;
              if (side === 'IZQ' && x < 50) return true;
              if (side === 'DER' && x > 50) return true;
              return false;
            });
            emptyIdx = matchedSide !== undefined ? matchedSide : primaryMatches[0];
          } else {
            emptyIdx = primaryMatches[0];
          }
        }

        // 2. Check secondary position match if no primary match found
        if (emptyIdx === -1 && secondaryPos) {
          const secondaryMatches = freeIndices.filter(idx => {
            const pos = tactics[idx];
            const role = mapTacticalPosToRole(pos, secondaryPos as any);
            return role === secondaryPos;
          });
          if (secondaryMatches.length > 0) {
            emptyIdx = secondaryMatches[0];
          }
        }

        // 3. Fallback to first available free slot (avoiding GK slot unless player is GK or no other free slot)
        if (emptyIdx === -1) {
          const nonGkFree = freeIndices.filter(idx => idx !== 0);
          if (nonGkFree.length > 0 && primaryPos !== 'GK') {
            emptyIdx = nonGkFree[0];
          } else {
            emptyIdx = freeIndices[0];
          }
        }
      }

      // If no empty spot, but lineup is not full, use the next index
      if (emptyIdx === -1 && currentLineup.length < 5) {
        emptyIdx = currentLineup.length;
      }

      // If no empty spot (5 players already on pitch), resolve target pitch player cleanly
      // so double-clicking a bench player always puts them on pitch across all layouts.
      let finalTargetId: string;
      if (emptyIdx === -1) {
        const selectedOnPitch =
          selectedPlayerForSwap &&
          selectedPlayerForSwap !== activePlayerId &&
          currentLineup.includes(selectedPlayerForSwap)
            ? selectedPlayerForSwap
            : '';

        const outfieldNonPending = currentLineup.find((id, idx) => {
          if (!id || idx === 0) return false;
          return !pendingSubstitutions.some(s => s.playerOutId === id || s.playerInId === id);
        });
        const anyNonPending = currentLineup.find(id => {
          if (!id) return false;
          return !pendingSubstitutions.some(s => s.playerOutId === id || s.playerInId === id);
        });
        const fallbackTargetId = selectedOnPitch || outfieldNonPending || anyNonPending || '';

        if (!fallbackTargetId) {
          if (baseMatch !== currentMatch) {
            matchRef.current = baseMatch;
            setMatch(baseMatch);
            updateMatchData(baseMatch);
          }
          setSelectedPlayerForSwap(activePlayerId);
          return;
        }
        finalTargetId = fallbackTargetId;
      } else {
        const targetPlayerId = currentLineup[emptyIdx];
        finalTargetId = !targetPlayerId ? `POS_${emptyIdx}` : targetPlayerId;
      }

      if (isTimerRunning) {
        if (baseMatch !== currentMatch) {
          matchRef.current = baseMatch;
          setMatch(baseMatch);
          updateMatchData(baseMatch);
        }
        setPendingSubstitutions(prev => {
          const exactMatch = prev.find(s => s.playerOutId === finalTargetId && s.playerInId === activePlayerId);
          if (exactMatch) {
            return prev.filter(s => s.playerOutId !== finalTargetId || s.playerInId !== activePlayerId);
          }
          const filtered = prev.filter(
            s =>
              s.playerOutId !== finalTargetId &&
              s.playerInId !== finalTargetId &&
              s.playerOutId !== activePlayerId &&
              s.playerInId !== activePlayerId
          );
          return [...filtered, { playerOutId: finalTargetId, playerInId: activePlayerId }];
        });
        setSelectedPlayerForSwap(null);
        return;
      }

      const updated = executeSwapAction(params, activePlayerId, finalTargetId, baseMatch);
      if (updated) {
        matchRef.current = updated;
        setMatch(updated);
        updateMatchData(updated);
      }
      setSelectedPlayerForSwap(null);
      setPendingSubstitutions(prev => prev.filter(s => s.playerOutId !== finalTargetId && s.playerInId !== activePlayerId));
      return;
    }

    if (targetId.startsWith('POS_')) {
      // Move player to specific position
      if (activePlayerId === targetId) return; // Prevent infinite loop
      
      const isP1OnPitch = currentLineup.includes(activePlayerId);
      
      if (!isP1OnPitch && isTimerRunning) {
        if (baseMatch !== currentMatch) {
          matchRef.current = baseMatch;
          setMatch(baseMatch);
          updateMatchData(baseMatch);
        }
        // Pending substitution (bench to pitch)
        setPendingSubstitutions(prev => {
          const exactMatch = prev.find(s => s.playerOutId === targetId && s.playerInId === activePlayerId);
          if (exactMatch) {
            return prev.filter(s => s.playerOutId !== targetId || s.playerInId !== activePlayerId);
          }
          const filtered = prev.filter(s => s.playerOutId !== targetId && s.playerInId !== activePlayerId);
          return [...filtered, { playerOutId: targetId, playerInId: activePlayerId }];
        });
        setSelectedPlayerForSwap(null);
        return;
      }
      
      // Immediate swap (pitch to pitch, or match hasn't started)
      const updated = executeSwapAction(params, activePlayerId, targetId, baseMatch);
      if (updated) {
        matchRef.current = updated;
        setMatch(updated);
        updateMatchData(updated);
      }
      setSelectedPlayerForSwap(null);
      return;
    }

    if (targetId === 'BENCH') {
      const isP1OnPitch = currentLineup.includes(activePlayerId);
      if (!isP1OnPitch) {
        if (baseMatch !== currentMatch) {
          matchRef.current = baseMatch;
          setMatch(baseMatch);
          updateMatchData(baseMatch);
        }
        setSelectedPlayerForSwap(null);
        return;
      }
      if (isTimerRunning) {
        setPendingSubstitutions(prev => {
          const exactMatch = prev.find(s => s.playerOutId === activePlayerId && s.playerInId === null);
          if (exactMatch) {
            return prev.filter(s => s.playerOutId !== activePlayerId || s.playerInId !== null);
          }
          const filtered = prev.filter(s => s.playerOutId !== activePlayerId && s.playerInId !== activePlayerId);
          return [...filtered, { playerOutId: activePlayerId, playerInId: null }];
        });
        setSelectedPlayerForSwap(null);
        return;
      }
      const updated = executeSwapAction(params, activePlayerId, 'BENCH', baseMatch);
      if (updated) {
        matchRef.current = updated;
        setMatch(updated);
        updateMatchData(updated);
      }
      setSelectedPlayerForSwap(null);
      setPendingSubstitutions(prev => prev.filter(s => s.playerOutId !== activePlayerId && s.playerInId !== activePlayerId));
      return;
    }

    const isP2Pos = targetId!.startsWith('POS_');
    const p2 = isP2Pos ? null : players.find(p => p.id === targetId);
    if (!isP2Pos && p1.teamId !== p2?.teamId) return;

    const isP1OnPitch = currentLineup.includes(activePlayerId);
    const isP2OnPitch = isP2Pos || currentLineup.includes(targetId!);

    // If one is on pitch and other is bench, make it pending (unless preparing)
    if (isTimerRunning && ((isP1OnPitch && !isP2OnPitch) || (!isP1OnPitch && isP2OnPitch))) {
      if (baseMatch !== currentMatch) {
        matchRef.current = baseMatch;
        setMatch(baseMatch);
        updateMatchData(baseMatch);
      }
      const playerOutId = isP1OnPitch ? activePlayerId : targetId!;
      const playerInId = isP1OnPitch ? targetId! : activePlayerId;
      
      setPendingSubstitutions(prev => {
        const exactMatch = prev.find(s => s.playerOutId === playerOutId && s.playerInId === playerInId);
        if (exactMatch) {
          return prev.filter(s => s.playerOutId !== playerOutId || s.playerInId !== playerInId);
        }
        const filtered = prev.filter(s => s.playerOutId !== playerOutId && s.playerInId !== playerOutId && s.playerOutId !== playerInId && s.playerInId !== playerInId);
        return [...filtered, { playerOutId, playerInId }];
      });
      setSelectedPlayerForSwap(null);
      return;
    }

    if (!isP1OnPitch && !isP2OnPitch) {
      if (baseMatch !== currentMatch) {
        matchRef.current = baseMatch;
        setMatch(baseMatch);
        updateMatchData(baseMatch);
      }
      setSelectedPlayerForSwap(null);
      return;
    }

    // Otherwise immediate swap (position change or preparing match)
    const updatedMatch = executeSwapAction(params, activePlayerId, targetId!, baseMatch);
    if (updatedMatch) {
      if (baseMatch.status === 'SCHEDULED') {
        const idx1 = currentLineup.indexOf(activePlayerId);
        const idx2 = isP2Pos ? parseInt(targetId!.split('_')[1]) : currentLineup.indexOf(targetId!);
        const initialLineup = [...(baseMatch[initialLineupKey] || ['', '', '', '', ''])];
        
        if (idx1 !== -1 && idx2 !== -1) {
          const temp = initialLineup[idx1];
          initialLineup[idx1] = initialLineup[idx2];
          initialLineup[idx2] = temp;
        } else if (idx1 === -1 && idx2 !== -1) {
          initialLineup[idx2] = activePlayerId;
        } else if (idx1 !== -1 && idx2 === -1) {
          initialLineup[idx1] = '';
        }
        updatedMatch[initialLineupKey] = initialLineup;
      }
      matchRef.current = updatedMatch;
      setMatch(updatedMatch);
      updateMatchData(updatedMatch);
    }
    setSelectedPlayerForSwap(null);
    return;
  }

  const player = players.find(p => p.id === activePlayerId);
  if (!player) return;
  const isOnPitch = ((currentMatch.lineupA || []).includes(activePlayerId) && activePlayerId !== '') || ((currentMatch.lineupB || []).includes(activePlayerId) && activePlayerId !== '');

  if (selectedPlayerForSwap && selectedPlayerForSwap !== activePlayerId) {
    if (selectedPlayerForSwap.startsWith('POS_')) {
      // We selected a position first, then a player
      const pId = activePlayerId;
      const posId = selectedPlayerForSwap;
      setSelectedPlayerForSwap(null);
      executeHandleSwap(params, pId, posId);
      return;
    }

    const p2 = players.find(p => p.id === selectedPlayerForSwap);
    if (p2 && p2.teamId === player.teamId) {
      const isP2OnPitch = (currentMatch.lineupA || []).includes(selectedPlayerForSwap) || (currentMatch.lineupB || []).includes(selectedPlayerForSwap);
      
      if (isTimerRunning && (isOnPitch !== isP2OnPitch)) {
        // One on pitch, one on bench -> Pending
        const playerOutId = isOnPitch ? p1Id : selectedPlayerForSwap;
        const playerInId = isOnPitch ? selectedPlayerForSwap : p1Id;
        
        setPendingSubstitutions(prev => {
          const exactMatch = prev.find(s => s.playerOutId === playerOutId && s.playerInId === playerInId);
          if (exactMatch) {
            return prev.filter(s => s.playerOutId !== playerOutId || s.playerInId !== playerInId);
          }
          const filtered = prev.filter(s => s.playerOutId !== playerOutId && s.playerInId !== playerOutId && s.playerOutId !== playerInId && s.playerInId !== playerInId);
          return [...filtered, { playerOutId, playerInId }];
        });
        setSelectedPlayerForSwap(null);
      } else if (!isOnPitch && !isP2OnPitch) {
        // Both on bench -> Select the new player
        setSelectedPlayerForSwap(p1Id);
      } else {
        // Immediate swap (both on pitch, or match is not live)
        const updatedMatch = executeSwapAction(params, selectedPlayerForSwap, p1Id, currentMatch);
        if (updatedMatch) {
          if (currentMatch.status === 'SCHEDULED') {
            const isTeamA = player.teamId === currentMatch.teamAId;
            const initialLineupKey = isTeamA ? 'initialLineupA' : 'initialLineupB';
            const initialLineup = [...(currentMatch[initialLineupKey] || ['', '', '', '', ''])];
            const i1 = initialLineup.indexOf(selectedPlayerForSwap);
            const i2 = initialLineup.indexOf(p1Id);
            if (i1 !== -1) initialLineup[i1] = p1Id;
            if (i2 !== -1) initialLineup[i2] = selectedPlayerForSwap;
            updatedMatch[initialLineupKey] = initialLineup;
          }
          matchRef.current = updatedMatch;
          setMatch(updatedMatch);
          updateMatchData(updatedMatch);
        }
        setSelectedPlayerForSwap(null);
      }
    } else {
      setSelectedPlayerForSwap(p1Id);
    }
  } else {
    setSelectedPlayerForSwap(p1Id === selectedPlayerForSwap ? null : p1Id);
  }
};

export const executeAllPendingSubstitutionsAction = (params: LiveMatchHandlerParams) => {
const { match, matchRef, history, teams, players, formations, matchSettings, currentMatchStats, matchRemovedPlayerIds, pendingSubstitutions, selectedPlayerForSwap, selectedPlayerForEvent, selectingTeamForGoal, isTimerRunning, lastTimerStopRealTime, viewingMatchDetails, manualEventType, manualEventPeriod, manualEventIsBreak, manualEventTime, manualEventFoulType, manualEventPlayerId, manualEventRelatedPlayerId, manualEventIsStarter, manualEventIsCaptain, saveData, updateMatchData, resolveMatchTeamId, handleDownloadBackup, setMatch, setHistory, setMatchSettings, setIsTimerRunning, setLastTimerStopRealTime, setSelectedPlayerForSwap, setSelectedPlayerForEvent, setSelectingTeamForGoal, setPendingGoalScorerId, setPendingSubstitutions, setPendingPenaltyTeam, setPendingPenaltyType, setIsSelectingPenaltyShooter, setIsAskingForPenaltyGoal, setIsPenaltyShootoutActive, setIsEndMatchModalOpen, setIsExitMatchModalOpen, setIsRestartingMatch, setIsSettingsOpen, setShowMatchFinishAnimation, setLoanReturnPlayers, setIsLoanReturnModalOpen, setIsUncalledCollapsed, setIsAddingManualEvent, setEditingEvent, setViewingMatchDetails, setManualEventPlayerId, setManualEventTime, setManualEventIsStarter, setManualEventIsCaptain, setActiveTab, setPreviousTab, setToast, setConfirmation, t } = params;
  const baseMatch = mergeLiveClockIntoMatch(matchRef.current || match) || (matchRef.current || match);
  if (!baseMatch || !pendingSubstitutions.length) {
    setPendingSubstitutions([]);
    return;
  }

  try {
    let updatedMatch = baseMatch;
    pendingSubstitutions.forEach(sub => {
      if (!sub) return;
      // Check if playerInId has a red card
      const hasRedCard = sub.playerInId && updatedMatch?.events?.some(e => e.type === 'RED_CARD' && e.playerId === sub.playerInId);
      if (hasRedCard) return; // Skip this substitution

      if (sub.playerInId && updatedMatch) {
        const res = executeSwapAction(params, sub.playerInId, sub.playerOutId || 'BENCH', updatedMatch);
        if (res) updatedMatch = res;
      } else if (sub.playerOutId && updatedMatch) {
        const res = executeSwapAction(params, sub.playerOutId, 'BENCH', updatedMatch);
        if (res) updatedMatch = res;
      }
    });
    if (updatedMatch && updatedMatch !== baseMatch) {
      matchRef.current = updatedMatch;
      setMatch(updatedMatch);
      updateMatchData(updatedMatch);
    }
  } catch (err) {
    console.error('Error executing pending substitutions:', err);
  } finally {
    setPendingSubstitutions([]);
  }
};


export const executeAddEvent = async (params: LiveMatchHandlerParams, type: MatchEvent['type'], playerId?: string, relatedPlayerId?: string, teamId?: string, foulType?: string, technicalMemberId?: string, isOwnGoal?: boolean) => {
const { match, matchRef, history, teams, players, formations, matchSettings, currentMatchStats, matchRemovedPlayerIds, pendingSubstitutions, selectedPlayerForSwap, selectedPlayerForEvent, selectingTeamForGoal, isTimerRunning, lastTimerStopRealTime, viewingMatchDetails, manualEventType, manualEventPeriod, manualEventIsBreak, manualEventTime, manualEventFoulType, manualEventPlayerId, manualEventRelatedPlayerId, manualEventIsStarter, manualEventIsCaptain, saveData, updateMatchData, resolveMatchTeamId, handleDownloadBackup, setMatch, setHistory, setMatchSettings, setIsTimerRunning, setLastTimerStopRealTime, setSelectedPlayerForSwap, setSelectedPlayerForEvent, setSelectingTeamForGoal, setPendingGoalScorerId, setPendingSubstitutions, setPendingPenaltyTeam, setPendingPenaltyType, setIsSelectingPenaltyShooter, setIsAskingForPenaltyGoal, setIsPenaltyShootoutActive, setIsEndMatchModalOpen, setIsExitMatchModalOpen, setIsRestartingMatch, setIsSettingsOpen, setShowMatchFinishAnimation, setLoanReturnPlayers, setIsLoanReturnModalOpen, setIsUncalledCollapsed, setIsAddingManualEvent, setEditingEvent, setViewingMatchDetails, setManualEventPlayerId, setManualEventTime, setManualEventIsStarter, setManualEventIsCaptain, setActiveTab, setPreviousTab, setToast, setConfirmation, t } = params;
  const rawMatch = matchRef.current || match;
  const currentMatch = mergeLiveClockIntoMatch(rawMatch) || rawMatch;
  if (!currentMatch || currentMatch.status === 'FINISHED') return;
  
  let resolvedPlayerId = playerId;
  let resolvedTechnicalMemberId = technicalMemberId;
  let resolvedTeamId = teamId;

  if (playerId && playerId !== 'RIVAL_TEAM' && !players.find(p => p.id === playerId)) {
    const technicalMember = teams.flatMap(t => t.technicalTeam || []).find(m => m.id === playerId);
    if (technicalMember) {
      resolvedTechnicalMemberId = technicalMember.id;
      resolvedPlayerId = undefined;
      resolvedTeamId = teamId || teams.find(t => t.technicalTeam?.some(m => m.id === technicalMember.id))?.id;
    }
  } else if (playerId) {
    resolvedTeamId = resolveMatchTeamId(currentMatch, playerId, teamId, type === 'GOAL' ? selectingTeamForGoal : null);
  } else if (!resolvedTeamId && type === 'GOAL') {
    resolvedTeamId = resolveMatchTeamId(currentMatch, undefined, teamId, selectingTeamForGoal);
  }

  // Check for 6th foul
  if (type === 'FOUL' && foulType === t('foulAccumulable')) {
    const currentFouls = (currentMatch.events || []).filter(e => 
      e.type === 'FOUL' && 
      e.teamId === resolvedTeamId && 
      e.period === currentMatch.currentPeriod &&
      e.foulType === t('foulAccumulable')
    ).length;
    
    if (currentFouls >= 5) {
      setPendingPenaltyType('DOUBLE_PENALTY');
      const receivingSide: 'A' | 'B' = resolvedTeamId === currentMatch.teamAId ? 'B' : 'A';
      setPendingPenaltyTeam(receivingSide);
      const { allCandidates } = getPenaltyShooterCandidates(currentMatch, receivingSide, players, teams);
      if (allCandidates.length > 0) {
        setIsSelectingPenaltyShooter(true);
      } else {
        setIsAskingForPenaltyGoal(true);
      }
    }
  }

  const pObj = resolvedPlayerId && resolvedPlayerId !== 'RIVAL_TEAM' ? players.find(p => p.id === resolvedPlayerId) : undefined;
  const pName = pObj ? (pObj.alias || pObj.name) : undefined;
  const pDorsal = pObj ? String(pObj.number) : undefined;

  const relObj = relatedPlayerId ? players.find(p => p.id === relatedPlayerId) : undefined;
  const relName = relObj ? (relObj.alias || relObj.name) : undefined;

  let newScoreA = Math.max(0, Number(currentMatch.scoreA) || 0);
  let newScoreB = Math.max(0, Number(currentMatch.scoreB) || 0);
  let teamIdForGoal = resolvedTeamId;

  if (type === 'GOAL') {
    teamIdForGoal = resolveMatchTeamId(currentMatch, resolvedPlayerId, resolvedTeamId, selectingTeamForGoal);
    if (teamIdForGoal) {
      resolvedTeamId = teamIdForGoal;
    }

    const scoringTeamId = isOwnGoal 
      ? (teamIdForGoal === currentMatch.teamAId ? currentMatch.teamBId : currentMatch.teamAId)
      : teamIdForGoal;

    if (scoringTeamId === currentMatch.teamAId) {
      newScoreA += 1;
    } else if (scoringTeamId === currentMatch.teamBId) {
      newScoreB += 1;
    } else {
      console.warn('Could not resolve team for goal', { teamIdForGoal, scoringTeamId, matchTeamA: currentMatch.teamAId, matchTeamB: currentMatch.teamBId });
    }
  }

  const newEvent: MatchEvent = {
    id: Math.random().toString(36).substr(2, 9),
    matchId: currentMatch.id,
    type,
    period: currentMatch.currentPeriod,
    timestamp: currentMatch.duration,
    realTimestamp: Date.now(),
    globalTimestamp: currentMatch.globalDuration,
    isBreak: currentMatch.isBreak,
    ...(isOwnGoal ? { isOwnGoal: true } : {}),
    ...(resolvedPlayerId ? { playerId: resolvedPlayerId } : {}),
    ...(pName ? { playerName: pName } : {}),
    ...(pDorsal ? { dorsal: pDorsal } : {}),
    ...(relatedPlayerId ? { relatedPlayerId } : {}),
    ...(relName ? { assistPlayerName: relName } : {}),
    ...(resolvedTechnicalMemberId ? { technicalMemberId: resolvedTechnicalMemberId } : {}),
    ...(resolvedTeamId ? { teamId: resolvedTeamId } : {}),
    ...(foulType ? { foulType } : {})
  };

  let eventsToAdd = [newEvent];
  let isRedCardTriggered = type === 'RED_CARD';
  let targetIdForRedCard = resolvedPlayerId;

  if (type === 'YELLOW_CARD') {
    const targetId = resolvedPlayerId || resolvedTechnicalMemberId;
    if (targetId && targetId !== 'RIVAL_TEAM') {
      const previousYellows = currentMatch.events.filter(e => 
        e.type === 'YELLOW_CARD' && 
        (e.playerId === targetId || e.technicalMemberId === targetId)
      ).length;
      
      if (previousYellows === 1) { // This is the second one
        const redCardEvent: MatchEvent = {
          ...newEvent,
          id: Math.random().toString(36).substr(2, 9),
          type: 'RED_CARD'
        };
        eventsToAdd = [redCardEvent, newEvent];
        isRedCardTriggered = true;
        targetIdForRedCard = resolvedPlayerId;
      }
    }
  }

  let finalMatchState: Match = {
    ...currentMatch,
    scoreA: newScoreA,
    scoreB: newScoreB,
    status: type === 'TIMEOUT' ? 'TIMEOUT' : currentMatch.status,
    events: [...eventsToAdd, ...currentMatch.events]
  };

  if (isRedCardTriggered && targetIdForRedCard) {
    const isOnPitch = (finalMatchState.lineupA || []).includes(targetIdForRedCard) || (finalMatchState.lineupB || []).includes(targetIdForRedCard);
    
    if (isOnPitch) {
      const swappedMatch = executeSwapAction(params, targetIdForRedCard, 'BENCH', finalMatchState, false);
      if (swappedMatch) {
        finalMatchState = swappedMatch;
      }
    }

    finalMatchState = {
      ...finalMatchState,
      lineupA: (finalMatchState.lineupA || []).map(id => id === targetIdForRedCard ? '' : id),
      lineupB: (finalMatchState.lineupB || []).map(id => id === targetIdForRedCard ? '' : id)
    };
  }

  if (type === 'UNCALLED' && resolvedPlayerId) {
    const uncallCheck = canUncallMatchPlayer(currentMatch, resolvedPlayerId, currentMatchStats, players);
    if (!uncallCheck.canUncall) {
      return;
    }
    finalMatchState = {
      ...finalMatchState,
      events: finalMatchState.events.filter(e => !(e.type === 'CONVOCADO' && e.playerId === resolvedPlayerId)),
      removedPlayers: [...(finalMatchState.removedPlayers || []), resolvedPlayerId],
      includedPlayers: (finalMatchState.includedPlayers || []).filter(id => id !== resolvedPlayerId)
    };
  }

  if (type === 'TIMEOUT') {
    const nowTs = Date.now();
    const d = new Date(nowTs);
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    const timeStr = `${hh}:${mm}`;
    const timeoutTeam = resolvedTeamId ? teams.find(t => t.id === resolvedTeamId) : null;
    const teamLabel = timeoutTeam ? (timeoutTeam.isRival ? 'T. Muerto Rival' : 'T. Muerto Mi Equipo') : 'T. Muerto';

    finalMatchState = {
      ...finalMatchState,
      realClockMarks: [
        ...(finalMatchState.realClockMarks || []),
        { time: timeStr, label: teamLabel, timestamp: nowTs }
      ]
    };
    setIsTimerRunning(false);
  }

  matchRef.current = finalMatchState; // Update ref immediately
  setMatch(finalMatchState);

  updateMatchData(finalMatchState);

  setSelectedPlayerForEvent(null);
  setPendingGoalScorerId(null);
  if (type === 'GOAL') {
    setSelectingTeamForGoal(null);
  }
};


export const executeAdvancePeriod = async (params: LiveMatchHandlerParams, startTimerAfter: boolean = false) => {
const { match, matchRef, history, teams, players, formations, matchSettings, currentMatchStats, matchRemovedPlayerIds, pendingSubstitutions, selectedPlayerForSwap, selectedPlayerForEvent, selectingTeamForGoal, isTimerRunning, lastTimerStopRealTime, viewingMatchDetails, manualEventType, manualEventPeriod, manualEventIsBreak, manualEventTime, manualEventFoulType, manualEventPlayerId, manualEventRelatedPlayerId, manualEventIsStarter, manualEventIsCaptain, saveData, updateMatchData, resolveMatchTeamId, handleDownloadBackup, setMatch, setHistory, setMatchSettings, setIsTimerRunning, setLastTimerStopRealTime, setSelectedPlayerForSwap, setSelectedPlayerForEvent, setSelectingTeamForGoal, setPendingGoalScorerId, setPendingSubstitutions, setPendingPenaltyTeam, setPendingPenaltyType, setIsSelectingPenaltyShooter, setIsAskingForPenaltyGoal, setIsPenaltyShootoutActive, setIsEndMatchModalOpen, setIsExitMatchModalOpen, setIsRestartingMatch, setIsSettingsOpen, setShowMatchFinishAnimation, setLoanReturnPlayers, setIsLoanReturnModalOpen, setIsUncalledCollapsed, setIsAddingManualEvent, setEditingEvent, setViewingMatchDetails, setManualEventPlayerId, setManualEventTime, setManualEventIsStarter, setManualEventIsCaptain, setActiveTab, setPreviousTab, setToast, setConfirmation, t } = params;
  const currentMatch = mergeLiveClockIntoMatch(matchRef.current || match) || (matchRef.current || match);
  if (!currentMatch) return;
  console.log('Advancing period. Current:', currentMatch.currentPeriod, 'isBreak:', currentMatch.isBreak);
  
  const now = Date.now();
  let endRealTime = lastTimerStopRealTime || now;

  // If timer is running, stop it and record the current time as the stop time
  if (isTimerRunning) {
    setIsTimerRunning(false);
    setLastTimerStopRealTime(now);
    endRealTime = now;
  }

  const formatRealTimeStr = (ts: number = Date.now()) => {
    const d = new Date(ts);
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    return `${hh}:${mm}`;
  };

  const appendMark = (currentMarks: Array<{ time: string; label: string; timestamp: number }> | undefined, label: string, ts: number = Date.now()) => {
    const timeStr = formatRealTimeStr(ts);
    const normLabel = (label || '').toLowerCase().replace(/ª\s*p(arte)?/g, 'p').replace(/[\s\-_]/g, '');
    const existing = currentMarks || [];
    const isDup = existing.some(m => {
      const normM = (m.label || '').toLowerCase().replace(/ª\s*p(arte)?/g, 'p').replace(/[\s\-_]/g, '');
      if (m.time === timeStr && normM === normLabel) return true;
      if (m.timestamp && Math.abs(m.timestamp - ts) < 5000 && normM === normLabel) return true;
      return false;
    });
    if (isDup) return existing;
    return [...existing, { time: timeStr, label, timestamp: ts }];
  };

  if (currentMatch.currentPeriod < (currentMatch.settings?.periods || 1)) {
    if (currentMatch.isBreak) {
      // End the break, start the next period
      const breakEndEvent: MatchEvent = {
        id: Math.random().toString(36).substr(2, 9),
        matchId: currentMatch.id,
        type: 'BREAK_END',
        period: currentMatch.currentPeriod,
        timestamp: currentMatch.duration,
        realTimestamp: now,
        globalTimestamp: currentMatch.globalDuration,
        isBreak: true
      };

      const periodStartEvent: MatchEvent = {
        id: Math.random().toString(36).substr(2, 9),
        matchId: currentMatch.id,
        type: 'PERIOD_START',
        period: currentMatch.currentPeriod + 1,
        timestamp: 0,
        realTimestamp: now + 1, // Start of next period is always "now"
        globalTimestamp: currentMatch.globalDuration
      };
      
      const nextPeriodNum = currentMatch.currentPeriod + 1;
      const updatedMatch = { 
        ...currentMatch, 
        isBreak: false,
        currentPeriod: nextPeriodNum,
        duration: 0,
        realClockMarks: appendMark(currentMatch.realClockMarks, `Inicio ${nextPeriodNum}ª Parte`, now),
        events: [periodStartEvent, breakEndEvent, ...(currentMatch.events || [])]
      };
      publishLiveClock(
        updatedMatch.id,
        0,
        updatedMatch.globalDuration || 0,
        startTimerAfter,
        false
      );
      matchRef.current = updatedMatch;
      setMatch(updatedMatch);
      await updateMatchData(updatedMatch);
    } else {
      // End the current period, start a break
      const periodEndEvent: MatchEvent = {
        id: Math.random().toString(36).substr(2, 9),
        matchId: currentMatch.id,
        type: 'PERIOD_END',
        period: currentMatch.currentPeriod,
        timestamp: currentMatch.duration,
        realTimestamp: endRealTime,
        globalTimestamp: currentMatch.globalDuration
      };

      const breakStartEvent: MatchEvent = {
        id: Math.random().toString(36).substr(2, 9),
        matchId: currentMatch.id,
        type: 'BREAK_START',
        period: currentMatch.currentPeriod,
        timestamp: currentMatch.duration,
        realTimestamp: now + 1,
        globalTimestamp: currentMatch.globalDuration,
        isBreak: true
      };

      const updatedMatch = { 
        ...currentMatch, 
        isBreak: true,
        realClockMarks: appendMark(currentMatch.realClockMarks, `Fin ${currentMatch.currentPeriod}ª Parte`, endRealTime),
        events: [breakStartEvent, periodEndEvent, ...(currentMatch.events || [])]
      };
      publishLiveClock(
        updatedMatch.id,
        updatedMatch.duration || 0,
        updatedMatch.globalDuration || 0,
        false,
        true
      );
      matchRef.current = updatedMatch;
      setMatch(updatedMatch);
      await updateMatchData(updatedMatch);
    }
    setIsTimerRunning(startTimerAfter);
  } else {
    setIsEndMatchModalOpen(true);
  }
};

export const executeStartExtraTime = async (params: LiveMatchHandlerParams, numPeriods: number, durationMinutes: number) => {
const { match, matchRef, history, teams, players, formations, matchSettings, currentMatchStats, matchRemovedPlayerIds, pendingSubstitutions, selectedPlayerForSwap, selectedPlayerForEvent, selectingTeamForGoal, isTimerRunning, lastTimerStopRealTime, viewingMatchDetails, manualEventType, manualEventPeriod, manualEventIsBreak, manualEventTime, manualEventFoulType, manualEventPlayerId, manualEventRelatedPlayerId, manualEventIsStarter, manualEventIsCaptain, saveData, updateMatchData, resolveMatchTeamId, handleDownloadBackup, setMatch, setHistory, setMatchSettings, setIsTimerRunning, setLastTimerStopRealTime, setSelectedPlayerForSwap, setSelectedPlayerForEvent, setSelectingTeamForGoal, setPendingGoalScorerId, setPendingSubstitutions, setPendingPenaltyTeam, setPendingPenaltyType, setIsSelectingPenaltyShooter, setIsAskingForPenaltyGoal, setIsPenaltyShootoutActive, setIsEndMatchModalOpen, setIsExitMatchModalOpen, setIsRestartingMatch, setIsSettingsOpen, setShowMatchFinishAnimation, setLoanReturnPlayers, setIsLoanReturnModalOpen, setIsUncalledCollapsed, setIsAddingManualEvent, setEditingEvent, setViewingMatchDetails, setManualEventPlayerId, setManualEventTime, setManualEventIsStarter, setManualEventIsCaptain, setActiveTab, setPreviousTab, setToast, setConfirmation, t } = params;
  const currentMatch = mergeLiveClockIntoMatch(matchRef.current || match) || (matchRef.current || match);
  if (!currentMatch) return;
  const now = Date.now();
  const periodStartEvent: MatchEvent = {
    id: Math.random().toString(36).substr(2, 9),
    matchId: currentMatch.id,
    type: 'PERIOD_START',
    period: currentMatch.currentPeriod + 1,
    timestamp: 0,
    realTimestamp: now,
    globalTimestamp: currentMatch.globalDuration
  };

  const formatRealTimeStr = (ts: number = Date.now()) => {
    const d = new Date(ts);
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    return `${hh}:${mm}`;
  };

  const updatedMatch: Match = {
    ...currentMatch,
    status: 'LIVE',
    isBreak: false,
    currentPeriod: currentMatch.currentPeriod + 1,
    duration: 0,
    settings: {
      ...(currentMatch.settings || { periods: 2, periodDuration: 25 }),
      periods: (currentMatch.settings?.periods || currentMatch.currentPeriod) + numPeriods,
      overtimeDuration: durationMinutes
    },
    realClockMarks: [...(currentMatch.realClockMarks || []), { time: formatRealTimeStr(now), label: 'Inicio Prórroga', timestamp: now }],
    events: [periodStartEvent, ...(currentMatch.events || [])]
  };

  publishLiveClock(updatedMatch.id, 0, updatedMatch.globalDuration || 0, false, false);
  matchRef.current = updatedMatch;
  setMatch(updatedMatch);
  await updateMatchData(updatedMatch);
  setIsTimerRunning(false);
};

export const executeStartPenalties = async (params: LiveMatchHandlerParams) => {
const { match, matchRef, history, teams, players, formations, matchSettings, currentMatchStats, matchRemovedPlayerIds, pendingSubstitutions, selectedPlayerForSwap, selectedPlayerForEvent, selectingTeamForGoal, isTimerRunning, lastTimerStopRealTime, viewingMatchDetails, manualEventType, manualEventPeriod, manualEventIsBreak, manualEventTime, manualEventFoulType, manualEventPlayerId, manualEventRelatedPlayerId, manualEventIsStarter, manualEventIsCaptain, saveData, updateMatchData, resolveMatchTeamId, handleDownloadBackup, setMatch, setHistory, setMatchSettings, setIsTimerRunning, setLastTimerStopRealTime, setSelectedPlayerForSwap, setSelectedPlayerForEvent, setSelectingTeamForGoal, setPendingGoalScorerId, setPendingSubstitutions, setPendingPenaltyTeam, setPendingPenaltyType, setIsSelectingPenaltyShooter, setIsAskingForPenaltyGoal, setIsPenaltyShootoutActive, setIsEndMatchModalOpen, setIsExitMatchModalOpen, setIsRestartingMatch, setIsSettingsOpen, setShowMatchFinishAnimation, setLoanReturnPlayers, setIsLoanReturnModalOpen, setIsUncalledCollapsed, setIsAddingManualEvent, setEditingEvent, setViewingMatchDetails, setManualEventPlayerId, setManualEventTime, setManualEventIsStarter, setManualEventIsCaptain, setActiveTab, setPreviousTab, setToast, setConfirmation, t } = params;
  if (!match) return;
  const shootoutState = match.penaltyShootout || {
    active: true,
    scoreA: 0,
    scoreB: 0,
    kicksA: [],
    kicksB: [],
    currentTurnTeamId: match.teamAId,
    isFinished: false
  };

  const updatedMatch: Match = {
    ...match,
    penaltyShootout: shootoutState
  };

  setMatch(updatedMatch);
  await updateMatchData(updatedMatch);
  setIsPenaltyShootoutActive(true);
};

export const executeToggleTimer = async (params: LiveMatchHandlerParams) => {
const { match, matchRef, history, teams, players, formations, matchSettings, currentMatchStats, matchRemovedPlayerIds, pendingSubstitutions, selectedPlayerForSwap, selectedPlayerForEvent, selectingTeamForGoal, isTimerRunning, lastTimerStopRealTime, viewingMatchDetails, manualEventType, manualEventPeriod, manualEventIsBreak, manualEventTime, manualEventFoulType, manualEventPlayerId, manualEventRelatedPlayerId, manualEventIsStarter, manualEventIsCaptain, saveData, updateMatchData, resolveMatchTeamId, handleDownloadBackup, setMatch, setHistory, setMatchSettings, setIsTimerRunning, setLastTimerStopRealTime, setSelectedPlayerForSwap, setSelectedPlayerForEvent, setSelectingTeamForGoal, setPendingGoalScorerId, setPendingSubstitutions, setPendingPenaltyTeam, setPendingPenaltyType, setIsSelectingPenaltyShooter, setIsAskingForPenaltyGoal, setIsPenaltyShootoutActive, setIsEndMatchModalOpen, setIsExitMatchModalOpen, setIsRestartingMatch, setIsSettingsOpen, setShowMatchFinishAnimation, setLoanReturnPlayers, setIsLoanReturnModalOpen, setIsUncalledCollapsed, setIsAddingManualEvent, setEditingEvent, setViewingMatchDetails, setManualEventPlayerId, setManualEventTime, setManualEventIsStarter, setManualEventIsCaptain, setActiveTab, setPreviousTab, setToast, setConfirmation, t } = params;
  const currentMatch = mergeLiveClockIntoMatch(matchRef.current || match) || (matchRef.current || match);
  if (!currentMatch) return;
  if (currentMatch.status === 'FINISHED') {
    setShowMatchFinishAnimation(true);
    return;
  }
  if (currentMatch.isBreak) {
    await executeAdvancePeriod(params, true);
    return;
  }

  const formatRealTimeStr = (ts: number = Date.now()) => {
    const d = new Date(ts);
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    return `${hh}:${mm}`;
  };

  const now = Date.now();
  const newRunning = !isTimerRunning;
  setIsTimerRunning(newRunning);
  const updatedMatch = { ...currentMatch };

  // Record real clock mark for start, resume or pause
  let markLabel = '';
  if (newRunning) {
    if (currentMatch.status === 'SCHEDULED' || !currentMatch.globalTimerStarted || currentMatch.duration === 0) {
      markLabel = `Inicio ${currentMatch.currentPeriod}ª Parte`;
    } else {
      markLabel = 'Reanudado';
    }
  } else {
    markLabel = 'Pausa';
  }

  const appendClockMark = (currentMarks: Array<{ time: string; label: string; timestamp: number }> | undefined, label: string, ts: number = Date.now()) => {
    const timeStr = formatRealTimeStr(ts);
    const normLabel = (label || '').toLowerCase().replace(/ª\s*p(arte)?/g, 'p').replace(/[\s\-_]/g, '');
    const existing = currentMarks || [];
    const isDup = existing.some(m => {
      const normM = (m.label || '').toLowerCase().replace(/ª\s*p(arte)?/g, 'p').replace(/[\s\-_]/g, '');
      if (m.time === timeStr && normM === normLabel) return true;
      if (m.timestamp && Math.abs(m.timestamp - ts) < 5000 && normM === normLabel) return true;
      return false;
    });
    if (isDup) return existing;
    return [...existing, { time: timeStr, label, timestamp: ts }];
  };

  updatedMatch.realClockMarks = appendClockMark(currentMatch.realClockMarks, markLabel, now);

  if (currentMatch.status === 'TIMEOUT' && newRunning) {
    const timeoutEvents = (updatedMatch.events || []).filter((e: MatchEvent) => e.type === 'TIMEOUT');
    const activeTimeoutEvent = timeoutEvents.find(e => e.duration === undefined)
      || [...timeoutEvents].sort((a, b) => (b.realTimestamp || 0) - (a.realTimestamp || 0))[0];
    if (activeTimeoutEvent) {
      const activeIndex = updatedMatch.events.findIndex(e => e.id === activeTimeoutEvent.id);
      if (activeIndex !== -1) {
        const duration = Math.floor((now - activeTimeoutEvent.realTimestamp) / 1000);
        updatedMatch.events = [
          ...updatedMatch.events.slice(0, activeIndex),
          { ...activeTimeoutEvent, duration },
          ...updatedMatch.events.slice(activeIndex + 1)
        ];
      }
    }
  }

  if (newRunning && (currentMatch.status === 'SCHEDULED' || !currentMatch.globalTimerStarted)) {
    updatedMatch.globalTimerStarted = true;
    updatedMatch.status = 'LIVE';
    
    const starterEvents: MatchEvent[] = [];
    
    if (currentMatch.currentPeriod === 1 && !(currentMatch.events || []).some((e: MatchEvent) => e.type === 'PERIOD_START')) {
      starterEvents.push({
        id: Math.random().toString(36).substr(2, 9),
        matchId: currentMatch.id,
        type: 'PERIOD_START',
        period: 1,
        timestamp: 0,
        realTimestamp: now,
        globalTimestamp: 0
      });
    }

    const addStarters = (lineup: string[] | undefined, teamId: string) => {
      (lineup || []).forEach(playerId => {
        if (playerId && playerId !== '') {
          starterEvents.push({
            id: Math.random().toString(36).substr(2, 9),
            matchId: currentMatch.id,
            type: 'STARTER',
            playerId,
            teamId,
            period: 1,
            timestamp: 0,
            realTimestamp: now,
            isStarter: true
          });
        }
      });
    };

    const myLineup = currentMatch.isMyTeamLocal !== false ? currentMatch.lineupA : currentMatch.lineupB;
    const myTeamId = currentMatch.isMyTeamLocal !== false ? currentMatch.teamAId : currentMatch.teamBId;
    addStarters(myLineup, myTeamId);

    const rivalLineup = currentMatch.isMyTeamLocal !== false ? currentMatch.lineupB : currentMatch.lineupA;
    const rivalTeamId = currentMatch.isMyTeamLocal !== false ? currentMatch.teamBId : currentMatch.teamAId;
    if (rivalLineup && rivalLineup.length > 0) {
      addStarters(rivalLineup, rivalTeamId);
    }
    
    updatedMatch.events = [...starterEvents, ...(updatedMatch.events || [])];
  } else {
    updatedMatch.status = newRunning ? 'LIVE' : 'PAUSED';
  }
  publishLiveClock(
    updatedMatch.id,
    updatedMatch.duration || 0,
    updatedMatch.globalDuration || 0,
    newRunning,
    Boolean(updatedMatch.isBreak)
  );
  matchRef.current = updatedMatch;
  setMatch(updatedMatch);
  await updateMatchData(updatedMatch);
};

export const executeEndMatch = async (params: LiveMatchHandlerParams) => {
const { match, matchRef, history, teams, players, formations, matchSettings, currentMatchStats, matchRemovedPlayerIds, pendingSubstitutions, selectedPlayerForSwap, selectedPlayerForEvent, selectingTeamForGoal, isTimerRunning, lastTimerStopRealTime, viewingMatchDetails, manualEventType, manualEventPeriod, manualEventIsBreak, manualEventTime, manualEventFoulType, manualEventPlayerId, manualEventRelatedPlayerId, manualEventIsStarter, manualEventIsCaptain, saveData, updateMatchData, resolveMatchTeamId, handleDownloadBackup, setMatch, setHistory, setMatchSettings, setIsTimerRunning, setLastTimerStopRealTime, setSelectedPlayerForSwap, setSelectedPlayerForEvent, setSelectingTeamForGoal, setPendingGoalScorerId, setPendingSubstitutions, setPendingPenaltyTeam, setPendingPenaltyType, setIsSelectingPenaltyShooter, setIsAskingForPenaltyGoal, setIsPenaltyShootoutActive, setIsEndMatchModalOpen, setIsExitMatchModalOpen, setIsRestartingMatch, setIsSettingsOpen, setShowMatchFinishAnimation, setLoanReturnPlayers, setIsLoanReturnModalOpen, setIsUncalledCollapsed, setIsAddingManualEvent, setEditingEvent, setViewingMatchDetails, setManualEventPlayerId, setManualEventTime, setManualEventIsStarter, setManualEventIsCaptain, setActiveTab, setPreviousTab, setToast, setConfirmation, t } = params;
  const currentMatch = mergeLiveClockIntoMatch(matchRef.current || match) || (matchRef.current || match);
  if (!currentMatch) return;
  
  const now = Date.now();
  let endRealTime = lastTimerStopRealTime || now;

  // If timer is running, stop it and record the current time as the stop time
  if (isTimerRunning) {
    setIsTimerRunning(false);
    setLastTimerStopRealTime(now);
    endRealTime = now;
  }

  const formatRealTimeStr = (ts: number = Date.now()) => {
    const d = new Date(ts);
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    return `${hh}:${mm}`;
  };

  const periodEndEvent: MatchEvent = {
    id: Math.random().toString(36).substr(2, 9),
    matchId: currentMatch.id,
    type: 'PERIOD_END',
    period: currentMatch.currentPeriod,
    timestamp: currentMatch.duration,
    realTimestamp: endRealTime,
    globalTimestamp: currentMatch.globalDuration
  };

  const myTeamIdForEnd = currentMatch.isMyTeamLocal !== false ? currentMatch.teamAId : currentMatch.teamBId;
  const hasExplicitConvocadosForEnd = (currentMatch.events || []).some(
    e => e.type === 'CONVOCADO' && (e.teamId === myTeamIdForEnd || !e.teamId)
  );
  const missingConvocadoEvents: MatchEvent[] = hasExplicitConvocadosForEnd
    ? players
        .filter(
          p =>
            p.teamId === myTeamIdForEnd &&
            p.status !== 'dropped' &&
            !matchRemovedPlayerIds.has(p.id) &&
            !(currentMatch.events || []).some(e => e.type === 'CONVOCADO' && e.playerId === p.id)
        )
        .map(p => ({
          id: Math.random().toString(36).substr(2, 9),
          matchId: currentMatch.id,
          type: 'CONVOCADO',
          playerId: p.id,
          teamId: myTeamIdForEnd,
          period: 1,
          timestamp: 0,
          realTimestamp: endRealTime
        }))
    : [];

  const finishedMatch: Match = { 
    ...currentMatch, 
    status: 'FINISHED',
    realClockMarks: [
      ...(currentMatch.realClockMarks || []),
      { time: formatRealTimeStr(endRealTime), label: 'Final Partido', timestamp: endRealTime }
    ],
    events: [periodEndEvent, ...(currentMatch.events || []), ...missingConvocadoEvents]
  };
  
  publishLiveClock(finishedMatch.id, finishedMatch.duration || 0, finishedMatch.globalDuration || 0, false, false);
  matchRef.current = finishedMatch;
  setMatch(finishedMatch); // Keep match active but finished
  setShowMatchFinishAnimation(true);
  setIsTimerRunning(false);
  await updateMatchData(finishedMatch);
  await handleDownloadBackup(finishedMatch, true);

  // Check for sporadic 1-match loaned players in this match to prompt return
  const matchTeamIds = [match.teamAId, match.teamBId];
  const loanedInMatch = players.filter(p => 
    p.originalTeamId && 
    p.originalTeamId !== p.teamId && 
    p.status === 'loan_temporary' &&
    (matchTeamIds.includes(p.teamId) || matchTeamIds.includes(p.originalTeamId))
  );

  if (loanedInMatch.length > 0) {
    setLoanReturnPlayers(loanedInMatch);
    setIsLoanReturnModalOpen(true);
  }
};

export const executeRestartMatch = async (params: LiveMatchHandlerParams) => {
const { match, matchRef, history, teams, players, formations, matchSettings, currentMatchStats, matchRemovedPlayerIds, pendingSubstitutions, selectedPlayerForSwap, selectedPlayerForEvent, selectingTeamForGoal, isTimerRunning, lastTimerStopRealTime, viewingMatchDetails, manualEventType, manualEventPeriod, manualEventIsBreak, manualEventTime, manualEventFoulType, manualEventPlayerId, manualEventRelatedPlayerId, manualEventIsStarter, manualEventIsCaptain, saveData, updateMatchData, resolveMatchTeamId, handleDownloadBackup, setMatch, setHistory, setMatchSettings, setIsTimerRunning, setLastTimerStopRealTime, setSelectedPlayerForSwap, setSelectedPlayerForEvent, setSelectingTeamForGoal, setPendingGoalScorerId, setPendingSubstitutions, setPendingPenaltyTeam, setPendingPenaltyType, setIsSelectingPenaltyShooter, setIsAskingForPenaltyGoal, setIsPenaltyShootoutActive, setIsEndMatchModalOpen, setIsExitMatchModalOpen, setIsRestartingMatch, setIsSettingsOpen, setShowMatchFinishAnimation, setLoanReturnPlayers, setIsLoanReturnModalOpen, setIsUncalledCollapsed, setIsAddingManualEvent, setEditingEvent, setViewingMatchDetails, setManualEventPlayerId, setManualEventTime, setManualEventIsStarter, setManualEventIsCaptain, setActiveTab, setPreviousTab, setToast, setConfirmation, t } = params;
  if (!match) return;

  const isMyTeamLocal = match.isMyTeamLocal !== false;
  const myTeamId = isMyTeamLocal ? match.teamAId : match.teamBId;
  const myTeamObj = teams.find(t => t.id === myTeamId);

  // Initial convocados for active players of my team
  const matchEvents: MatchEvent[] = [];
  players.filter(p => {
    if (p.teamId !== myTeamId) return false;
    const st = p.status || 'squad';
    return st === 'squad' || st === 'loan_season' || st === 'loan_temporary';
  }).forEach(p => {
    matchEvents.push({
      id: Math.random().toString(36).substr(2, 9),
      matchId: match.id,
      type: 'CONVOCADO',
      playerId: p.id,
      teamId: myTeamId,
      period: 1,
      timestamp: 0,
      realTimestamp: Date.now()
    });
  });

  const initialTeamTactics = (myTeamObj?.tactics && myTeamObj.tactics.length === 5) 
    ? myTeamObj.tactics 
    : formations.find(f => f.teamId === myTeamObj?.id)?.positions || STANDARD_FORMATIONS[0].positions;

  const emptyLineup = ['', '', '', '', ''];

  // Restore base regular periods and remove extra time / overtime settings
  const basePeriods = match.settings?.regularPeriods || 
    (match.settings?.overtimePeriods ? Math.max(1, (match.settings.periods || 2) - (match.settings.overtimePeriods || 0)) : (matchSettings.periods || 2));

  const cleanedSettings: MatchSettings | undefined = match.settings ? {
    ...match.settings,
    periods: basePeriods,
    regularPeriods: basePeriods,
    overtimePeriods: undefined,
    overtimeDuration: undefined,
    regularScoreA: undefined,
    regularScoreB: undefined,
  } : (matchSettings ? { ...matchSettings } : undefined);

  const restartedMatch: Match = {
    ...match,
    scoreA: 0,
    scoreB: 0,
    status: 'SCHEDULED',
    duration: 0,
    globalDuration: 0,
    events: matchEvents,
    lineupA: [...emptyLineup],
    lineupB: [...emptyLineup],
    initialLineupA: [...emptyLineup],
    initialLineupB: [...emptyLineup],
    currentPeriod: 1,
    globalTimerStarted: false,
    notes: '',
    isBreak: false,
    hasExtraTime: false,
    penaltyShootout: undefined,
    removedPlayers: [],
    includedPlayers: [],
    swappedSides: false,
    tactics: initialTeamTactics,
    scheduledRotation: match.scheduledRotation ? {
      ...match.scheduledRotation,
      enabled: false,
      swaps: [],
      periodStarters: {},
      periodGkIds: {},
      lastSwapBatch: undefined,
    } : undefined,
    settings: cleanedSettings || match.settings
  };

  publishLiveClock(restartedMatch.id, 0, 0, false, false);
  matchRef.current = restartedMatch;
  setMatch(restartedMatch);
  setIsTimerRunning(false);
  setLastTimerStopRealTime(null);
  setIsRestartingMatch(false);
  setIsExitMatchModalOpen(false);
  setIsEndMatchModalOpen(false);
  setShowMatchFinishAnimation(false);
  setIsPenaltyShootoutActive(false);
  setPendingSubstitutions([]);
  setSelectedPlayerForSwap(null);
  setSelectedPlayerForEvent(null);
  setIsUncalledCollapsed(null);
  await updateMatchData(restartedMatch);
};

export const executeSwapTeams = async (params: LiveMatchHandlerParams) => {
const { match, matchRef, history, teams, players, formations, matchSettings, currentMatchStats, matchRemovedPlayerIds, pendingSubstitutions, selectedPlayerForSwap, selectedPlayerForEvent, selectingTeamForGoal, isTimerRunning, lastTimerStopRealTime, viewingMatchDetails, manualEventType, manualEventPeriod, manualEventIsBreak, manualEventTime, manualEventFoulType, manualEventPlayerId, manualEventRelatedPlayerId, manualEventIsStarter, manualEventIsCaptain, saveData, updateMatchData, resolveMatchTeamId, handleDownloadBackup, setMatch, setHistory, setMatchSettings, setIsTimerRunning, setLastTimerStopRealTime, setSelectedPlayerForSwap, setSelectedPlayerForEvent, setSelectingTeamForGoal, setPendingGoalScorerId, setPendingSubstitutions, setPendingPenaltyTeam, setPendingPenaltyType, setIsSelectingPenaltyShooter, setIsAskingForPenaltyGoal, setIsPenaltyShootoutActive, setIsEndMatchModalOpen, setIsExitMatchModalOpen, setIsRestartingMatch, setIsSettingsOpen, setShowMatchFinishAnimation, setLoanReturnPlayers, setIsLoanReturnModalOpen, setIsUncalledCollapsed, setIsAddingManualEvent, setEditingEvent, setViewingMatchDetails, setManualEventPlayerId, setManualEventTime, setManualEventIsStarter, setManualEventIsCaptain, setActiveTab, setPreviousTab, setToast, setConfirmation, t } = params;
  if (!match) return;
  const updatedMatch: Match = {
    ...match,
    swappedSides: !match.swappedSides
  };
  setMatch(updatedMatch);
  await updateMatchData(updatedMatch);
};

export const executeAutoDistributeTime = async (params: LiveMatchHandlerParams) => {
const { match, matchRef, history, teams, players, formations, matchSettings, currentMatchStats, matchRemovedPlayerIds, pendingSubstitutions, selectedPlayerForSwap, selectedPlayerForEvent, selectingTeamForGoal, isTimerRunning, lastTimerStopRealTime, viewingMatchDetails, manualEventType, manualEventPeriod, manualEventIsBreak, manualEventTime, manualEventFoulType, manualEventPlayerId, manualEventRelatedPlayerId, manualEventIsStarter, manualEventIsCaptain, saveData, updateMatchData, resolveMatchTeamId, handleDownloadBackup, setMatch, setHistory, setMatchSettings, setIsTimerRunning, setLastTimerStopRealTime, setSelectedPlayerForSwap, setSelectedPlayerForEvent, setSelectingTeamForGoal, setPendingGoalScorerId, setPendingSubstitutions, setPendingPenaltyTeam, setPendingPenaltyType, setIsSelectingPenaltyShooter, setIsAskingForPenaltyGoal, setIsPenaltyShootoutActive, setIsEndMatchModalOpen, setIsExitMatchModalOpen, setIsRestartingMatch, setIsSettingsOpen, setShowMatchFinishAnimation, setLoanReturnPlayers, setIsLoanReturnModalOpen, setIsUncalledCollapsed, setIsAddingManualEvent, setEditingEvent, setViewingMatchDetails, setManualEventPlayerId, setManualEventTime, setManualEventIsStarter, setManualEventIsCaptain, setActiveTab, setPreviousTab, setToast, setConfirmation, t } = params;
  if (!viewingMatchDetails) return;
  
  const matchToUpdate = viewingMatchDetails;
  const myTeamId = matchToUpdate.isMyTeamLocal !== false ? matchToUpdate.teamAId : matchToUpdate.teamBId;
  const myPlayers = players.filter(p => p.teamId === myTeamId);
  
  const uncalledIds = new Set(matchToUpdate.events.filter(e => e.type === 'UNCALLED').map(e => e.playerId));
  const fieldPlayers = myPlayers.filter(p => p.position !== 'GK' && !uncalledIds.has(p.id));
  const gkPlayers = myPlayers.filter(p => p.position === 'GK' && !uncalledIds.has(p.id));
  
  if (fieldPlayers.length <= 4) {
    setToast({ message: t('notEnoughPlayersToRotate') || 'No hay suficientes jugadores de campo para rotar', type: 'error' });
    return;
  }

  setConfirmation({
    isOpen: true,
    title: t('autoDistribute') || 'Repartir Minutos',
    message: 'Esto borrará las sustituciones actuales de TODOS tus jugadores (incluidos porteros) y generará unas nuevas equitativas con marcadores de tiempo. ¿Continuar?',
    type: 'warning',
    onConfirm: () => {
      const myPlayerIds = new Set(myPlayers.map(p => p.id));
      let newEvents = matchToUpdate.events.filter(e => {
        if (!e.playerId || !myPlayerIds.has(e.playerId)) {
          // También limpiar marcadores de periodo globales para evitar duplicados
          if (['PERIOD_START', 'PERIOD_END', 'BREAK_START', 'BREAK_END'].includes(e.type)) return false;
          return true;
        }
        if (['SUB_IN', 'SUB_OUT', 'SUBSTITUTION', 'PERIOD_START', 'PERIOD_END', 'BREAK_START', 'BREAK_END'].includes(e.type)) return false;
        return true;
      });

      const existingStarters = new Set<string>();
      newEvents.forEach(e => {
        if (e.type === 'STARTER' && e.playerId) existingStarters.add(e.playerId);
        if (e.type === 'CONVOCADO' && e.isStarter && e.playerId) existingStarters.add(e.playerId);
      });

      const timePlayed = new Map<string, number>();
      const currentShiftLength = new Map<string, number>();
      myPlayers.forEach(p => {
        timePlayed.set(p.id, 0);
        currentShiftLength.set(p.id, 0);
      });
      const bannedPlayers = new Set<string>();
      let onPitch = new Set<string>();
      let currentGK: string | null = null;
      let wasInBreak = false;
      
      const periods = matchToUpdate.settings?.periods || 2;
      const periodDuration = matchToUpdate.settings?.periodDuration || 25;
      const totalMinutes = periods * periodDuration;
      
      const generatedEvents: MatchEvent[] = [];

      for (let p = 1; p <= periods; p++) {
        // Marcador de inicio de parte
        generatedEvents.push({
          id: Math.random().toString(36).substr(2, 9),
          matchId: matchToUpdate.id,
          type: 'PERIOD_START',
          period: p,
          timestamp: 0,
          realTimestamp: Date.now()
        });

        let prevOnPitch = new Set(onPitch);
        wasInBreak = false;

        for (let m = 0; m < periodDuration; m++) {
          const minuteStart = m * 60;
          const minuteEnd = minuteStart + 59;

          const isBreakOrTimeout = newEvents.some(e => {
            if (e.period !== p) return false;
            if (e.type === 'TIMEOUT') {
              return e.timestamp <= minuteEnd && e.timestamp + (e.duration || 0) > minuteStart;
            }
            if (e.type === 'BREAK_START') {
              const breakEnd = newEvents.find(e2 => e2.period === p && e2.type === 'BREAK_END' && e2.timestamp > e.timestamp);
              if (breakEnd) {
                return e.timestamp <= minuteEnd && breakEnd.timestamp > minuteStart;
              }
              return e.timestamp <= minuteEnd;
            }
            return false;
          });

          const isFirstMinuteOfBreak = isBreakOrTimeout && !wasInBreak;
          wasInBreak = isBreakOrTimeout;

          const isBreakOrTimeoutSoon = [1, 2].some(offset => {
            const nextM = m + offset;
            if (nextM >= periodDuration) return false;
            const nextMinuteStart = nextM * 60;
            const nextMinuteEnd = nextMinuteStart + 59;
            return newEvents.some(e => {
              if (e.period !== p) return false;
              if (e.type === 'TIMEOUT') {
                return e.timestamp <= nextMinuteEnd && e.timestamp + (e.duration || 0) > nextMinuteStart;
              }
              if (e.type === 'BREAK_START') {
                const breakEnd = newEvents.find(e2 => e2.period === p && e2.type === 'BREAK_END' && e2.timestamp > e.timestamp);
                if (breakEnd) {
                  return e.timestamp <= nextMinuteEnd && breakEnd.timestamp > nextMinuteStart;
                }
                return e.timestamp <= nextMinuteEnd;
              }
              return false;
            });
          });

          const mandatory = new Set<string>();
          // Enforce minimum playing time of 3 minutes (excluding breaks)
          prevOnPitch.forEach(id => {
            if ((currentShiftLength.get(id) || 0) < 3) {
              mandatory.add(id);
            }
          });

          newEvents.forEach(e => {
            if (e.period === p && e.timestamp >= minuteStart && e.timestamp <= minuteEnd && e.playerId && myPlayerIds.has(e.playerId)) {
              if (['GOAL', 'ASSIST', 'YELLOW_CARD', 'RED_CARD', 'FOUL'].includes(e.type)) {
                mandatory.add(e.playerId);
              }
              if (e.type === 'RED_CARD') {
                bannedPlayers.add(e.playerId);
              }
            }
          });

          // Ventana de cambio cada 4 minutos para reducir cambios
          const isSubWindow = (m % 4 === 0) || (m === 0) || isFirstMinuteOfBreak;
          
          let selected: Set<string>;
          
          // Lógica de Porteros
          let nextGK = currentGK;
          if (gkPlayers.length > 0) {
            const gkRotationTime = Math.ceil(totalMinutes / gkPlayers.length);
            const currentTotalTime = (p - 1) * periodDuration + m;
            const gkIndex = Math.floor(currentTotalTime / gkRotationTime) % gkPlayers.length;
            nextGK = gkPlayers[gkIndex].id;
          }

          if (p === 1 && m === 0 && existingStarters.size > 0) {
            selected = new Set();
            const startersArray = Array.from(existingStarters);
            for(let i=0; i<5 && i<startersArray.length; i++) {
              selected.add(startersArray[i]);
            }
            if (selected.size < 5) {
               const candidates = myPlayers.map(pl => pl.id).filter(id => !selected.has(id) && !bannedPlayers.has(id));
               for(let i=0; selected.size < 5 && i < candidates.length; i++) {
                  selected.add(candidates[i]);
               }
            }
          } else if (!isSubWindow && mandatory.size === 0 && nextGK === currentGK) {
            selected = new Set(Array.from(prevOnPitch).filter(id => !bannedPlayers.has(id)));
            if (selected.size < 5) {
              const candidates = myPlayers
                .map(pl => pl.id)
                .filter(id => !bannedPlayers.has(id) && !selected.has(id))
                .sort((a, b) => (timePlayed.get(a) || 0) - (timePlayed.get(b) || 0));
              for (let i = 0; i < (5 - selected.size) && i < candidates.length; i++) {
                selected.add(candidates[i]);
              }
            }
          } else {
            const fieldCandidates = fieldPlayers
              .map(pl => pl.id)
              .filter(id => !bannedPlayers.has(id) && !mandatory.has(id));

            fieldCandidates.sort((a, b) => {
              const timeA = timePlayed.get(a) || 0;
              const timeB = timePlayed.get(b) || 0;
              const shiftA = currentShiftLength.get(a) || 0;
              const shiftB = currentShiftLength.get(b) || 0;

              const aNeedsRest = (prevOnPitch.has(a) && shiftA >= 8) ? 1 : 0;
              const bNeedsRest = (prevOnPitch.has(b) && shiftB >= 8) ? 1 : 0;
              if (aNeedsRest !== bNeedsRest) return aNeedsRest - bNeedsRest;

              const aTooShort = (prevOnPitch.has(a) && shiftA < 3) ? 1 : 0;
              const bTooShort = (prevOnPitch.has(b) && shiftB < 3) ? 1 : 0;
              if (aTooShort !== bTooShort) return bTooShort - aTooShort;

              // Diferencia de tiempo: si es >= 3 min, priorizar al que ha jugado menos
              if (Math.abs(timeA - timeB) >= 3) return timeA - timeB;

              // Bonus de continuity MUCHO más alto para evitar cambios innecesarios
              const aBonus = prevOnPitch.has(a) ? (isBreakOrTimeout ? 5 : 20) : 0;
              const bBonus = prevOnPitch.has(b) ? (isBreakOrTimeout ? 5 : 20) : 0;
              return (timeA - aBonus) - (timeB - bBonus);
            });

            selected = new Set();
            if (nextGK) selected.add(nextGK);
            
            // Añadir obligatorios (si son de campo)
            mandatory.forEach(id => {
              if (selected.size < 5) selected.add(id);
            });

            for (let i = 0; i < fieldCandidates.length && selected.size < 5; i++) {
              selected.add(fieldCandidates[i]);
            }
          }

          if (p === 1 && m === 0) {
            selected.forEach(id => {
              const convEvent = newEvents.find(e => e.type === 'CONVOCADO' && e.playerId === id);
              if (convEvent) {
                convEvent.isStarter = true;
              } else if (!existingStarters.has(id)) {
                generatedEvents.push({
                  id: Math.random().toString(36).substr(2, 9),
                  matchId: matchToUpdate.id,
                  type: 'STARTER',
                  playerId: id,
                  teamId: myTeamId,
                  period: 1,
                  timestamp: 0,
                  realTimestamp: Date.now()
                });
              }
            });
          } else {
            // Calculate players entering and leaving
            const playersIn = Array.from(selected).filter(id => !prevOnPitch.has(id));
            const playersOut = Array.from(prevOnPitch).filter(id => !selected.has(id));
            
            // Correctly identify net changes:
            // A player is truly entering if they are in 'selected' but not in 'prevOnPitch'
            // A player is truly leaving if they are in 'prevOnPitch' but not in 'selected'
            const actualIn = playersIn;
            const actualOut = playersOut;
            
            const pairsCount = Math.min(actualIn.length, actualOut.length);

            for (let i = 0; i < pairsCount; i++) {
              generatedEvents.push({
                id: Math.random().toString(36).substr(2, 9),
                matchId: matchToUpdate.id,
                type: 'SUBSTITUTION',
                playerId: actualIn[i],
                relatedPlayerId: actualOut[i],
                teamId: myTeamId,
                period: (m === 0 && p > 1) ? p - 1 : p,
                timestamp: (m === 0 && p > 1) ? periodDuration * 60 : minuteStart,
                isBreak: (m === 0 && p > 1) || isBreakOrTimeout,
                realTimestamp: Date.now()
              });
            }
            for (let i = pairsCount; i < actualIn.length; i++) {
              generatedEvents.push({
                id: Math.random().toString(36).substr(2, 9),
                matchId: matchToUpdate.id,
                type: 'SUB_IN',
                playerId: actualIn[i],
                teamId: myTeamId,
                period: (m === 0 && p > 1) ? p - 1 : p,
                timestamp: (m === 0 && p > 1) ? periodDuration * 60 : minuteStart,
                isBreak: (m === 0 && p > 1) || isBreakOrTimeout,
                realTimestamp: Date.now()
              });
            }
            for (let i = pairsCount; i < actualOut.length; i++) {
              generatedEvents.push({
                id: Math.random().toString(36).substr(2, 9),
                matchId: matchToUpdate.id,
                type: 'SUB_OUT',
                playerId: actualOut[i],
                teamId: myTeamId,
                period: (m === 0 && p > 1) ? p - 1 : p,
                timestamp: (m === 0 && p > 1) ? periodDuration * 60 : minuteStart,
                isBreak: (m === 0 && p > 1) || isBreakOrTimeout,
                realTimestamp: Date.now()
              });
            }
          }

          prevOnPitch = selected;
          currentGK = nextGK;
          if (!isBreakOrTimeout) {
            selected.forEach(id => {
              timePlayed.set(id, (timePlayed.get(id) || 0) + 1);
              currentShiftLength.set(id, (currentShiftLength.get(id) || 0) + 1);
            });
            myPlayers.forEach(pl => {
              if (!selected.has(pl.id)) {
                currentShiftLength.set(pl.id, 0);
              }
            });
          }
        }

        // Marcador de final de parte
        generatedEvents.push({
          id: Math.random().toString(36).substr(2, 9),
          matchId: matchToUpdate.id,
          type: 'PERIOD_END',
          period: p,
          timestamp: periodDuration * 60,
          realTimestamp: Date.now()
        });

        // Marcador de descanso (si no es la última parte)
        if (p < periods) {
          generatedEvents.push({
            id: Math.random().toString(36).substr(2, 9),
            matchId: matchToUpdate.id,
            type: 'BREAK_START',
            period: p,
            timestamp: periodDuration * 60,
            realTimestamp: Date.now()
          });
          generatedEvents.push({
            id: Math.random().toString(36).substr(2, 9),
            matchId: matchToUpdate.id,
            type: 'BREAK_END',
            period: p,
            timestamp: periodDuration * 60,
            realTimestamp: Date.now()
          });
        }
        onPitch = prevOnPitch;
      }

      const finalEvents = [...newEvents, ...generatedEvents];
      
      const updatedMatch = { ...matchToUpdate, events: finalEvents };
      setViewingMatchDetails(updatedMatch);
      if (match?.id === updatedMatch.id) {
        setMatch(updatedMatch);
      }
      updateMatchData(updatedMatch);
      setConfirmation(prev => ({ ...prev, isOpen: false }));
      setToast({ message: 'Minutos repartidos correctamente', type: 'success' });
      setTimeout(() => setToast(null), 5000);
    }
  });
};

export const executeAddManualEvent = async (params: LiveMatchHandlerParams, matchId: string) => {
const { match, matchRef, history, teams, players, formations, matchSettings, currentMatchStats, matchRemovedPlayerIds, pendingSubstitutions, selectedPlayerForSwap, selectedPlayerForEvent, selectingTeamForGoal, isTimerRunning, lastTimerStopRealTime, viewingMatchDetails, manualEventType, manualEventPeriod, manualEventIsBreak, manualEventTime, manualEventFoulType, manualEventPlayerId, manualEventRelatedPlayerId, manualEventIsStarter, manualEventIsCaptain, saveData, updateMatchData, resolveMatchTeamId, handleDownloadBackup, setMatch, setHistory, setMatchSettings, setIsTimerRunning, setLastTimerStopRealTime, setSelectedPlayerForSwap, setSelectedPlayerForEvent, setSelectingTeamForGoal, setPendingGoalScorerId, setPendingSubstitutions, setPendingPenaltyTeam, setPendingPenaltyType, setIsSelectingPenaltyShooter, setIsAskingForPenaltyGoal, setIsPenaltyShootoutActive, setIsEndMatchModalOpen, setIsExitMatchModalOpen, setIsRestartingMatch, setIsSettingsOpen, setShowMatchFinishAnimation, setLoanReturnPlayers, setIsLoanReturnModalOpen, setIsUncalledCollapsed, setIsAddingManualEvent, setEditingEvent, setViewingMatchDetails, setManualEventPlayerId, setManualEventTime, setManualEventIsStarter, setManualEventIsCaptain, setActiveTab, setPreviousTab, setToast, setConfirmation, t } = params;
  const needsPlayer = !['TIMEOUT', 'PERIOD_START', 'PERIOD_END', 'BREAK_START', 'BREAK_END'].includes(manualEventType);
  if (needsPlayer && !manualEventPlayerId) return;
  
  const matchToUpdate = history.find(m => m.id === matchId) || (match?.id === matchId ? match : null);
  
  let resolvedTeamId = undefined;
  let resolvedTechnicalMemberId = undefined;
  let resolvedPlayerId = manualEventPlayerId;

  if (manualEventPlayerId === 'RIVAL_TEAM') {
    resolvedTeamId = matchToUpdate?.isMyTeamLocal === false ? matchToUpdate?.teamAId : matchToUpdate?.teamBId;
    resolvedPlayerId = 'RIVAL_TEAM';
  } else if (manualEventPlayerId) {
    const player = players.find(p => p.id === manualEventPlayerId);
    if (player) {
      resolvedTeamId = player.teamId;
    } else {
      const technicalMember = teams.flatMap(t => t.technicalTeam || []).find(m => m.id === manualEventPlayerId);
      if (technicalMember) {
        resolvedTechnicalMemberId = technicalMember.id;
        resolvedPlayerId = undefined;
        resolvedTeamId = teams.find(t => t.technicalTeam?.some(m => m.id === technicalMember.id))?.id;
      }
    }
  }

  const isPreMatchEvent = manualEventType === 'CONVOCADO' || manualEventType === 'STARTER' || manualEventType === 'UNCALLED';
  const eventPeriod = manualEventPeriod || (isPreMatchEvent ? 1 : (matchToUpdate?.currentPeriod || 1));
  console.log('handleAddManualEvent: eventPeriod', eventPeriod, 'matchToUpdate.currentPeriod', matchToUpdate?.currentPeriod, 'matchToUpdate.isBreak', matchToUpdate?.isBreak);
  const periodOffset = (eventPeriod - 1) * (matchToUpdate?.settings?.periodDuration || 25) * 60;
  const relativeTimestamp = isPreMatchEvent ? -1 : (manualEventType === 'PERIOD_START' || manualEventIsBreak ? 0 : Math.max(0, (manualEventTime || 0) - periodOffset));

  const newEvent: MatchEvent = {
    id: Math.random().toString(36).substr(2, 9),
    matchId,
    type: manualEventType,
    isStarter: manualEventType === 'STARTER' || manualEventIsStarter,
    isCaptain: manualEventIsCaptain,
    playerId: resolvedPlayerId,
    relatedPlayerId: manualEventType === 'SUBSTITUTION' ? manualEventRelatedPlayerId : undefined,
    technicalMemberId: resolvedTechnicalMemberId,
    teamId: resolvedTeamId,
    period: eventPeriod,
    timestamp: relativeTimestamp,
    realTimestamp: Date.now(),
    foulType: manualEventType === 'FOUL' ? manualEventFoulType : undefined,
    isBreak: manualEventIsBreak
  };

  let eventsToAdd = [newEvent];
  let isRedCardTriggered = manualEventType === 'RED_CARD';
  let targetIdForRedCard = resolvedPlayerId;

  if (matchToUpdate && manualEventType === 'YELLOW_CARD') {
    const targetId = resolvedPlayerId || resolvedTechnicalMemberId;
    if (targetId && targetId !== 'RIVAL_TEAM') {
      const previousYellows = matchToUpdate.events.filter(e => 
        e.type === 'YELLOW_CARD' && 
        (e.playerId === targetId || e.technicalMemberId === targetId)
      ).length;
      
      if (previousYellows === 1) { // This is the second one
        const redCardEvent: MatchEvent = {
          ...newEvent,
          id: Math.random().toString(36).substr(2, 9),
          type: 'RED_CARD'
        };
        eventsToAdd = [redCardEvent, newEvent];
        isRedCardTriggered = true;
        targetIdForRedCard = resolvedPlayerId;
      }
    }
  }

  if (matchToUpdate) {
    let newScoreA = Math.max(0, Number(matchToUpdate.scoreA) || 0);
    let newScoreB = Math.max(0, Number(matchToUpdate.scoreB) || 0);
    
    if (manualEventType === 'GOAL') {
      const goalTeamId = resolveMatchTeamId(matchToUpdate, manualEventPlayerId, resolvedTeamId);
      if (goalTeamId === matchToUpdate.teamAId) newScoreA++;
      else if (goalTeamId === matchToUpdate.teamBId) newScoreB++;
    }

    let updatedMatch = {
      ...matchToUpdate,
      scoreA: newScoreA,
      scoreB: newScoreB,
      events: [...eventsToAdd, ...matchToUpdate.events].sort((a, b) => {
        // Use consistent sorting logic
        const periodA = (a.type === 'PENALTY_SHOOTOUT_KICK' || a.period === 99) ? 99 : a.period;
        const periodB = (b.type === 'PENALTY_SHOOTOUT_KICK' || b.period === 99) ? 99 : b.period;
        if (periodA !== periodB) return periodA - periodB;
        
        const getGroup = (type: string, isBreak?: boolean) => {
          if (['UNCALLED', 'CONVOCADO', 'STARTER'].includes(type)) return 0;
          if (type === 'PERIOD_START') return 1;
          if (type === 'PERIOD_END') return 3;
          if (type === 'BREAK_START') return 4;
          if (type === 'BREAK_END') return 6;
          if (type === 'PENALTY_SHOOTOUT_KICK') return 7;
          if (isBreak) return 5;
          return 2;
        };
        
        const groupA = getGroup(a.type, a.isBreak);
        const groupB = getGroup(b.type, b.isBreak);
        if (groupA !== groupB) return groupA - groupB;
        if (a.timestamp !== b.timestamp) return a.timestamp - b.timestamp;
        
        const getPriority = (e: any) => {
          if (e.type === 'STARTER' || (e.type === 'CONVOCADO' && e.isStarter)) return 1;
          if (e.type === 'CONVOCADO') return 2;
          if (e.type === 'UNCALLED') return 3;
          return 50;
        };
        const priorityDiff = getPriority(a) - getPriority(b);
        if (priorityDiff !== 0) return priorityDiff;
        
        const pA = players.find(p => p.id === a.playerId);
        const pB = players.find(p => p.id === b.playerId);
        return (pA?.number || 0) - (pB?.number || 0);
      })
    };

    if (manualEventType === 'UNCALLED' && resolvedPlayerId) {
      updatedMatch.events = updatedMatch.events.filter(e => !(e.type === 'CONVOCADO' && e.playerId === resolvedPlayerId));
      updatedMatch.removedPlayers = [...(updatedMatch.removedPlayers || []), resolvedPlayerId];
    }

    if (isRedCardTriggered && targetIdForRedCard) {
      const isOnPitch = (updatedMatch.lineupA || []).includes(targetIdForRedCard) || (updatedMatch.lineupB || []).includes(targetIdForRedCard);
      
      if (isOnPitch) {
        const swappedMatch = executeSwapAction(params, targetIdForRedCard, 'BENCH', updatedMatch, false);
        if (swappedMatch) {
          updatedMatch = swappedMatch;
        }
      }

      updatedMatch = {
        ...updatedMatch,
        lineupA: (updatedMatch.lineupA || []).map(id => id === targetIdForRedCard ? '' : id),
        lineupB: (updatedMatch.lineupB || []).map(id => id === targetIdForRedCard ? '' : id)
      };
    }

    try {
      await saveData('matches', matchId, updatedMatch);
    } catch (error: any) {
      console.error('Error updating match:', error);
    }
  }

  if (viewingMatchDetails?.id === matchId) {
    setViewingMatchDetails(prev => {
      if (!prev) return null;
      let newScoreA = Math.max(0, Number(prev.scoreA) || 0);
      let newScoreB = Math.max(0, Number(prev.scoreB) || 0);
      
      if (manualEventType === 'GOAL') {
        const goalTeamId = resolveMatchTeamId(prev, manualEventPlayerId, resolvedTeamId);
        if (goalTeamId === prev.teamAId) newScoreA++;
        else if (goalTeamId === prev.teamBId) newScoreB++;
      }

      let updatedPrev = {
        ...prev,
        scoreA: newScoreA,
        scoreB: newScoreB,
        events: [...eventsToAdd, ...prev.events].sort((a, b) => {
          // Use consistent sorting logic
          const periodA = (a.type === 'PENALTY_SHOOTOUT_KICK' || a.period === 99) ? 99 : a.period;
          const periodB = (b.type === 'PENALTY_SHOOTOUT_KICK' || b.period === 99) ? 99 : b.period;
          if (periodA !== periodB) return periodA - periodB;
          
          const getGroup = (type: string, isBreak?: boolean) => {
            if (['UNCALLED', 'CONVOCADO', 'STARTER'].includes(type)) return 0;
            if (type === 'PERIOD_START') return 1;
            if (type === 'PERIOD_END') return 3;
            if (type === 'BREAK_START') return 4;
            if (type === 'BREAK_END') return 6;
            if (type === 'PENALTY_SHOOTOUT_KICK') return 7;
            if (isBreak) return 5;
            return 2;
          };
          
          const groupA = getGroup(a.type, a.isBreak);
          const groupB = getGroup(b.type, b.isBreak);
          if (groupA !== groupB) return groupA - groupB;
          if (a.timestamp !== b.timestamp) return a.timestamp - b.timestamp;
          
          const getPriority = (e: any) => {
            if (e.type === 'STARTER' || (e.type === 'CONVOCADO' && e.isStarter)) return 1;
            if (e.type === 'CONVOCADO') return 2;
            if (e.type === 'UNCALLED') return 3;
            return 50;
          };
          const priorityDiff = getPriority(a) - getPriority(b);
          if (priorityDiff !== 0) return priorityDiff;
          
          const pA = players.find(p => p.id === a.playerId);
          const pB = players.find(p => p.id === b.playerId);
          return (pA?.number || 0) - (pB?.number || 0);
        })
      };

      if (isRedCardTriggered && targetIdForRedCard) {
        const isOnPitch = (updatedPrev.lineupA || []).includes(targetIdForRedCard) || (updatedPrev.lineupB || []).includes(targetIdForRedCard);
        
        if (isOnPitch) {
          const swappedMatch = executeSwapAction(params, targetIdForRedCard, 'BENCH', updatedPrev, false);
          if (swappedMatch) {
            updatedPrev = swappedMatch;
          }
        }

        updatedPrev = {
          ...updatedPrev,
          lineupA: (updatedPrev.lineupA || []).map(id => id === targetIdForRedCard ? '' : id),
          lineupB: (updatedPrev.lineupB || []).map(id => id === targetIdForRedCard ? '' : id)
        };
      }

      return updatedPrev;
    });
  }

  setIsAddingManualEvent(false);
  setManualEventPlayerId('');
  setManualEventTime(0);
  setManualEventIsStarter(false);
  setManualEventIsCaptain(false);
};

export const executeUpdateEvent = async (params: LiveMatchHandlerParams, matchId: string, updatedEvent: MatchEvent) => {
const { match, matchRef, history, teams, players, formations, matchSettings, currentMatchStats, matchRemovedPlayerIds, pendingSubstitutions, selectedPlayerForSwap, selectedPlayerForEvent, selectingTeamForGoal, isTimerRunning, lastTimerStopRealTime, viewingMatchDetails, manualEventType, manualEventPeriod, manualEventIsBreak, manualEventTime, manualEventFoulType, manualEventPlayerId, manualEventRelatedPlayerId, manualEventIsStarter, manualEventIsCaptain, saveData, updateMatchData, resolveMatchTeamId, handleDownloadBackup, setMatch, setHistory, setMatchSettings, setIsTimerRunning, setLastTimerStopRealTime, setSelectedPlayerForSwap, setSelectedPlayerForEvent, setSelectingTeamForGoal, setPendingGoalScorerId, setPendingSubstitutions, setPendingPenaltyTeam, setPendingPenaltyType, setIsSelectingPenaltyShooter, setIsAskingForPenaltyGoal, setIsPenaltyShootoutActive, setIsEndMatchModalOpen, setIsExitMatchModalOpen, setIsRestartingMatch, setIsSettingsOpen, setShowMatchFinishAnimation, setLoanReturnPlayers, setIsLoanReturnModalOpen, setIsUncalledCollapsed, setIsAddingManualEvent, setEditingEvent, setViewingMatchDetails, setManualEventPlayerId, setManualEventTime, setManualEventIsStarter, setManualEventIsCaptain, setActiveTab, setPreviousTab, setToast, setConfirmation, t } = params;
  const matchToUpdate = history.find(m => m.id === matchId) || (match?.id === matchId ? match : null);
  if (!matchToUpdate) return;

  const oldEvent = matchToUpdate.events.find(e => e.id === updatedEvent.id);
  if (!oldEvent) return;

  let newScoreA = Math.max(0, Number(matchToUpdate.scoreA) || 0);
  let newScoreB = Math.max(0, Number(matchToUpdate.scoreB) || 0);

  if (oldEvent.type === 'GOAL' || updatedEvent.type === 'GOAL') {
    if (oldEvent.type === 'GOAL') {
      const teamId = resolveMatchTeamId(matchToUpdate, oldEvent.playerId, oldEvent.teamId);
      if (teamId === matchToUpdate.teamAId) newScoreA--;
      else if (teamId === matchToUpdate.teamBId) newScoreB--;
    }
    if (updatedEvent.type === 'GOAL') {
      const teamId = resolveMatchTeamId(matchToUpdate, updatedEvent.playerId, updatedEvent.teamId);
      if (teamId === matchToUpdate.teamAId) newScoreA++;
      else if (teamId === matchToUpdate.teamBId) newScoreB++;
    }
  }

  let updatedMatch = {
    ...matchToUpdate,
    scoreA: Math.max(0, newScoreA),
    scoreB: Math.max(0, newScoreB),
    events: matchToUpdate.events.map(e => e.id === updatedEvent.id ? updatedEvent : e).sort((a, b) => {
      // Use consistent sorting logic
      const periodA = (a.type === 'PENALTY_SHOOTOUT_KICK' || a.period === 99) ? 99 : a.period;
      const periodB = (b.type === 'PENALTY_SHOOTOUT_KICK' || b.period === 99) ? 99 : b.period;
      if (periodA !== periodB) return periodA - periodB;
      
      const getGroup = (type: string, isBreak?: boolean) => {
        if (['UNCALLED', 'CONVOCADO', 'STARTER'].includes(type)) return 0;
        if (type === 'PERIOD_START') return 1;
        if (type === 'PERIOD_END') return 3;
        if (type === 'BREAK_START') return 4;
        if (type === 'BREAK_END') return 6;
        if (type === 'PENALTY_SHOOTOUT_KICK') return 7;
        if (isBreak) return 5;
        return 2;
      };
      
      const groupA = getGroup(a.type, a.isBreak);
      const groupB = getGroup(b.type, b.isBreak);
      if (groupA !== groupB) return groupA - groupB;
      if (a.timestamp !== b.timestamp) return a.timestamp - b.timestamp;
      
      const getPriority = (e: any) => {
        if (e.type === 'STARTER' || (e.type === 'CONVOCADO' && e.isStarter)) return 1;
        if (e.type === 'CONVOCADO') return 2;
        if (e.type === 'UNCALLED') return 3;
        return 50;
      };
      const priorityDiff = getPriority(a) - getPriority(b);
      if (priorityDiff !== 0) return priorityDiff;
      
      const pA = players.find(p => p.id === a.playerId);
      const pB = players.find(p => p.id === b.playerId);
      return (pA?.number || 0) - (pB?.number || 0);
    })
  };

  // Update initialLineup if isStarter changed in a CONVOCADO event
  if (['CONVOCADO', 'STARTER', 'SUB_IN', 'SUB_OUT', 'SUBSTITUTION'].includes(updatedEvent.type) && updatedEvent.playerId) {
    const player = players.find(p => p.id === updatedEvent.playerId);
    if (player) {
      const isLocalA = player.teamId === updatedMatch.teamAId;
      const lineupKey = isLocalA ? 'initialLineupA' : 'initialLineupB';
      const currentLineup = (updatedMatch[lineupKey] || []) as string[];
      
      if (updatedEvent.isStarter && !currentLineup.includes(updatedEvent.playerId)) {
        updatedMatch = { ...updatedMatch, [lineupKey]: [...currentLineup, updatedEvent.playerId] };
      } else if (!updatedEvent.isStarter && currentLineup.includes(updatedEvent.playerId)) {
        updatedMatch = { ...updatedMatch, [lineupKey]: currentLineup.filter(id => id !== updatedEvent.playerId) };
      }
    }
  }

  try {
    await saveData('matches', matchId, updatedMatch);
    if (match?.id === matchId) setMatch(updatedMatch);
    if (viewingMatchDetails?.id === matchId) setViewingMatchDetails(updatedMatch);
    setHistory(prev => prev.map(m => m.id === matchId ? updatedMatch : m));
    setEditingEvent(null);
  } catch (error: any) {
    console.error('Firestore Error: ', JSON.stringify({ error: error.message, operationType: 'update', path: `matches/${matchId}` }));
  }
};
