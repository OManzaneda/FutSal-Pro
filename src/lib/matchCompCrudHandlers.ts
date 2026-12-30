import React from 'react';
import {
  Competition,
  Formation,
  Match,
  MatchEvent,
  MatchSettings,
  Player,
  Team,
} from '../types';
import { STANDARD_FORMATIONS } from '../components/TacticsEditor';
import { saveMatchToLocal } from '../services/fileService';
import { calculateMatchStats } from './matchUtils';
import { resolveSeasonYearFromId, seasonYearToFcfTemporadaId } from './seasonUtils';
import { resolveCompetitionTerritoryAndStage } from './teamDeduplication';
import { ToastType } from '../components/Toast';

export interface MatchCompCrudParams {
  match: Match | null;
  history: Match[];
  teams: Team[];
  players: Player[];
  competitions: Competition[];
  formations: Formation[];
  matchSettings: MatchSettings;
  editingCompetitionMatch: Match | null;
  selectedCompetitionMatchForScore: Match | null;
  viewingMatchDetails: Match | null;
  editingMatch: Match | null;
  setMatch: React.Dispatch<React.SetStateAction<Match | null>>;
  setCompetitions: React.Dispatch<React.SetStateAction<Competition[]>>;
  setIsTimerRunning: React.Dispatch<React.SetStateAction<boolean>>;
  setIsCompetitionStatsModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setIsCompetitionMatchModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setIsScheduledMatchesModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setActiveTab: React.Dispatch<React.SetStateAction<'teams' | 'live' | 'stats' | 'events' | 'settings' | 'competitions'>>;
  setEditingCompetitionMatch: React.Dispatch<React.SetStateAction<Match | null>>;
  setSelectedCompetitionMatchForScore: React.Dispatch<React.SetStateAction<Match | null>>;
  setViewingMatchDetails: React.Dispatch<React.SetStateAction<Match | null>>;
  setEditingMatch: React.Dispatch<React.SetStateAction<Match | null>>;
  setEditingCompetition: React.Dispatch<React.SetStateAction<Competition | null>>;
  setSelectedCompetitionForStats: React.Dispatch<React.SetStateAction<Competition | null>>;
  setIsDeletingCompetition: React.Dispatch<React.SetStateAction<boolean>>;
  setNewCompetitionName: React.Dispatch<React.SetStateAction<string>>;
  setNewCompetitionTeamId: React.Dispatch<React.SetStateAction<string>>;
  setToast: React.Dispatch<React.SetStateAction<{ message: string; type: ToastType } | null>>;
  saveData: (collectionName: string, id: string, data: any) => Promise<void>;
  removeData: (collectionName: string, id: string) => Promise<void>;
  toggleFullscreen: () => Promise<void>;
}

export async function executeStartCompetitionMatchLiveAction(
  params: MatchCompCrudParams,
  compMatch: Match
) {
  const {
    teams,
    players,
    competitions,
    formations,
    matchSettings,
    saveData,
    setMatch,
    setIsTimerRunning,
    setIsCompetitionStatsModalOpen,
    setIsCompetitionMatchModalOpen,
    setIsScheduledMatchesModalOpen,
    setActiveTab,
    setToast,
    toggleFullscreen,
  } = params;

  toggleFullscreen().catch(e => console.error('Fullscreen error:', e));

  const teamA = teams.find(t => t.id === compMatch.teamAId);
  const teamB = teams.find(t => t.id === compMatch.teamBId);
  if (!teamA || !teamB) {
    setToast({ message: 'No se encontraron los equipos de este partido.', type: 'error' });
    return;
  }

  const teamAPlayers = Array(5).fill('');
  const teamBPlayers = Array(5).fill('');

  const comp = competitions.find(c => c.id === compMatch.competitionId);
  const compTeamId = comp?.teamId;
  const isMyTeamLocal = compMatch.isMyTeamLocal !== undefined
    ? compMatch.isMyTeamLocal
    : (compTeamId ? compMatch.teamAId === compTeamId : (!teamA.isRival || teamB.isRival));
  const myTeamId = isMyTeamLocal ? teamA.id : teamB.id;

  const matchEvents: MatchEvent[] = compMatch.events && compMatch.events.length > 0 ? [...compMatch.events] : [];
  const hasConvocation = matchEvents.some(e => e.type === 'CONVOCADO');
  if (!hasConvocation) {
    players.filter(p => {
      if (p.teamId !== myTeamId) return false;
      const st = p.status || 'squad';
      return st === 'squad' || st === 'loan_season' || st === 'loan_temporary';
    }).forEach(p => {
      matchEvents.push({
        id: Math.random().toString(36).substr(2, 9),
        matchId: compMatch.id,
        type: 'CONVOCADO',
        playerId: p.id,
        teamId: myTeamId,
        period: 1,
        timestamp: 0,
        realTimestamp: Date.now()
      });
    });
  }

  const myTeamObj = isMyTeamLocal ? teamA : teamB;
  const initialTeamTactics = (compMatch.tactics && compMatch.tactics.length === 5)
    ? compMatch.tactics
    : (myTeamObj?.tactics && myTeamObj.tactics.length === 5)
      ? myTeamObj.tactics
      : formations.find(f => f.teamId === myTeamObj?.id)?.positions || STANDARD_FORMATIONS[0].positions;

  const liveMatch: Match = {
    ...compMatch,
    status: (compMatch.status === 'LIVE' || compMatch.status === 'PAUSED' || compMatch.status === 'TIMEOUT') ? compMatch.status : 'SCHEDULED',
    duration: compMatch.duration || 0,
    globalDuration: compMatch.globalDuration || 0,
    scoreA: compMatch.scoreA ?? 0,
    scoreB: compMatch.scoreB ?? 0,
    events: matchEvents,
    lineupA: (compMatch.lineupA && compMatch.lineupA.length === 5) ? compMatch.lineupA : [...teamAPlayers],
    lineupB: (compMatch.lineupB && compMatch.lineupB.length === 5) ? compMatch.lineupB : [...teamBPlayers],
    initialLineupA: (compMatch.initialLineupA && compMatch.initialLineupA.length === 5) ? compMatch.initialLineupA : [...teamAPlayers],
    initialLineupB: (compMatch.initialLineupB && compMatch.initialLineupB.length === 5) ? compMatch.initialLineupB : [...teamBPlayers],
    tactics: initialTeamTactics,
    settings: compMatch.settings || matchSettings,
    currentPeriod: compMatch.currentPeriod || 1,
    isMyTeamLocal,
    globalTimerStarted: compMatch.globalTimerStarted || false,
  };

  try {
    await saveData('matches', liveMatch.id, liveMatch);
    await saveMatchToLocal(liveMatch);
    setMatch(liveMatch);
    setIsTimerRunning(false);
    setIsCompetitionStatsModalOpen(false);
    setIsCompetitionMatchModalOpen(false);
    setIsScheduledMatchesModalOpen(false);
    setActiveTab('live');
    setToast({
      message: `Partido de ${compMatch.eventTitle || 'competición'} cargado en vivo. ¡Listo para disputar!`,
      type: 'success'
    });
  } catch (error: any) {
    console.error('Error starting competition match live:', error);
    setToast({ message: 'Error al cargar el partido en vivo', type: 'error' });
  }
}

export async function executeSaveCompetitionMatchScoreAction(
  params: MatchCompCrudParams,
  matchId: string,
  scoreA: number | undefined,
  scoreB: number | undefined,
  status: 'FINISHED' | 'SCHEDULED' | 'POSTPONED',
  postponedReason?: string
) {
  const {
    history,
    match,
    viewingMatchDetails,
    saveData,
    setIsTimerRunning,
    setMatch,
    setViewingMatchDetails,
    setToast,
  } = params;

  const existing = history.find(m => m.id === matchId) || (match?.id === matchId ? match : null);
  if (!existing) return;
  const isPostponed = status === 'POSTPONED';
  const isFinished = status === 'FINISHED' && scoreA !== undefined && scoreB !== undefined;
  const updatedMatch: Match = {
    ...existing,
    scoreA: isFinished ? scoreA : undefined,
    scoreB: isFinished ? scoreB : undefined,
    status: isPostponed ? 'POSTPONED' : (isFinished ? 'FINISHED' : 'SCHEDULED'),
    isPostponed,
    postponedReason: isPostponed ? (postponedReason || existing.postponedReason || 'No celebrado / Aplazado') : undefined,
    isRestDay: false,
    duration: isFinished ? (existing.duration || 50 * 60) : 0,
    globalDuration: isFinished ? (existing.globalDuration || 50 * 60) : 0,
    currentPeriod: isFinished ? 2 : 1
  };
  await saveData('matches', matchId, updatedMatch);
  if (match?.id === matchId && (isFinished || isPostponed)) {
    setIsTimerRunning(false);
    setMatch(updatedMatch);
  }
  if (viewingMatchDetails?.id === matchId) {
    setViewingMatchDetails(updatedMatch);
  }
  setToast({
    message: isFinished
      ? 'Marcador guardado con éxito'
      : (isPostponed ? 'Partido marcado como no celebrado / aplazado' : 'Partido guardado como pendiente'),
    type: 'success'
  });
}

export async function executeQuickAddRivalTeamAction(
  params: MatchCompCrudParams,
  name: string,
  category?: string
): Promise<Team> {
  const { saveData, setToast } = params;
  const newRival: Team = {
    id: `rival_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
    name,
    category: category || undefined,
    isRival: true,
    logoUrl: '',
    primaryColor: '#ef4444',
    secondaryColor: '#ffffff',
    userId: 'offline'
  };
  await saveData('teams', newRival.id, newRival);
  setToast({ message: `Equipo rival "${name}" creado`, type: 'success' });
  return newRival;
}

export async function executeDeleteMatchAction(
  params: MatchCompCrudParams,
  id: string
) {
  const {
    editingCompetitionMatch,
    selectedCompetitionMatchForScore,
    viewingMatchDetails,
    editingMatch,
    match,
    history,
    players,
    teams,
    setEditingCompetitionMatch,
    setSelectedCompetitionMatchForScore,
    setViewingMatchDetails,
    setEditingMatch,
    setMatch,
    saveData,
    removeData,
    setToast,
  } = params;

  if (editingCompetitionMatch?.id === id) setEditingCompetitionMatch(null);
  if (selectedCompetitionMatchForScore?.id === id) setSelectedCompetitionMatchForScore(null);
  if (viewingMatchDetails?.id === id) setViewingMatchDetails(null);
  if (editingMatch?.id === id) setEditingMatch(null);
  if (match?.id === id) setMatch(null);

  const matchToDelete = history.find(m => m.id === id) || (match?.id === id ? match : null);
  if (matchToDelete && matchToDelete.status === 'FINISHED') {
    const matchStats = calculateMatchStats(matchToDelete, players, teams);
    const allInvolvedIds = new Set([
      ...(matchToDelete.initialLineupA || []),
      ...(matchToDelete.initialLineupB || []),
      ...matchToDelete.events.map(e => e.playerId).filter(Boolean),
      ...matchToDelete.events.map(e => e.relatedPlayerId).filter(Boolean)
    ]);

    const updatedPlayers = players.map(p => {
      if (allInvolvedIds.has(p.id)) {
        const pMatchStats = matchStats[p.id];
        return {
          ...p,
          stats: {
            ...p.stats,
            goals: Math.max(0, (p.stats?.goals || 0) - (pMatchStats?.goals || 0)),
            assists: Math.max(0, (p.stats?.assists || 0) - (pMatchStats?.assists || 0)),
            yellowCards: Math.max(0, (p.stats?.yellowCards || 0) - (pMatchStats?.yellowCards || 0)),
            redCards: Math.max(0, (p.stats?.redCards || 0) - (pMatchStats?.redCards || 0)),
            fouls: Math.max(0, (p.stats?.fouls || 0) - (pMatchStats?.fouls || 0)),
            minutesPlayed: Math.max(0, (p.stats?.minutesPlayed || 0) - (pMatchStats?.timePlayed || 0)),
            matchesPlayed: Math.max(0, (p.stats?.matchesPlayed || 0) - 1)
          }
        };
      }
      return p;
    });

    try {
      for (const p of updatedPlayers) {
        if (allInvolvedIds.has(p.id)) {
          await saveData('players', p.id, p);
        }
      }
    } catch (error: any) {
      console.error('Error updating players:', error);
    }
  }

  try {
    await removeData('matches', id);
    setToast({ message: 'Partido eliminado correctamente', type: 'info' });
  } catch (error: any) {
    console.error('Error deleting match:', error);
    setToast({ message: 'Error al eliminar el partido', type: 'error' });
  }
}

export async function executeSaveCompetitionAction(
  params: MatchCompCrudParams,
  name: string,
  teamId?: string,
  participatingTeamIds?: string[],
  id?: string,
  division?: string,
  temporadaId?: string,
  fcfUrl?: string,
  fcfGrupId?: string,
  fcfCompId?: string,
  category?: string,
  stage?: string
) {
  const {
    competitions,
    teams,
    saveData,
    setCompetitions,
    setEditingCompetition,
    setNewCompetitionName,
    setNewCompetitionTeamId,
  } = params;

  const compId = id || Math.random().toString(36).substr(2, 9);
  const existing = id ? competitions.find(c => c.id === id) : undefined;
  const selectedTeam = teamId ? teams.find(t => t.id === teamId) : undefined;
  const resolvedTid = seasonYearToFcfTemporadaId(temporadaId || existing?.temporadaId || '22');
  const resolvedSeason = resolveSeasonYearFromId(resolvedTid);

  const { territorialDivision, stage: autoStage } = resolveCompetitionTerritoryAndStage({
    compName: name,
    rawDivision: division,
    category: category || existing?.category,
    groupName: fcfGrupId
  });

  const newComp: Competition = {
    ...(existing || {}),
    id: compId,
    name,
    category: category || existing?.category || selectedTeam?.category,
    division: territorialDivision,
    stage: stage && stage.trim() ? stage.trim() : (autoStage || existing?.stage),
    teamId,
    participatingTeamIds: participatingTeamIds && participatingTeamIds.length > 0 ? participatingTeamIds : undefined,
    userId: 'offline',
    createdAt: existing?.createdAt || Date.now(),
    temporadaId: resolvedTid,
    fcfSeasonId: resolvedTid,
    season: resolvedSeason,
    fcfGrupId: fcfGrupId && fcfGrupId.trim() ? fcfGrupId.trim() : existing?.fcfGrupId,
    fcfCompId: fcfCompId && fcfCompId.trim() ? fcfCompId.trim() : existing?.fcfCompId,
    fcfUrl: fcfUrl && fcfUrl.trim() ? fcfUrl.trim() : existing?.fcfUrl
  };

  if (newComp.fcfUrl && !newComp.fcfGrupId) {
    const m = newComp.fcfUrl.match(/grupId=(\d+)/i) ||
      newComp.fcfUrl.match(/\/grup-(\d+)/i) ||
      newComp.fcfUrl.match(/codgrupo=(\d+)/i) ||
      newComp.fcfUrl.match(/grup-(\d+)/i) ||
      newComp.fcfUrl.match(/grupo-(\d+)/i) ||
      newComp.fcfUrl.match(/(\d+)/);
    if (m) newComp.fcfGrupId = m[1];
  }

  await saveData('competitions', compId, newComp);
  setCompetitions(prev => {
    const idx = prev.findIndex(c => c.id === compId);
    if (idx >= 0) {
      const copy = [...prev];
      copy[idx] = newComp;
      return copy;
    }
    return [...prev, newComp];
  });
  setEditingCompetition(null);
  setNewCompetitionName('');
  setNewCompetitionTeamId('');
}

export async function executeDeleteCompetitionAction(
  params: MatchCompCrudParams,
  id: string
) {
  const {
    history,
    removeData,
    setIsDeletingCompetition,
    setEditingCompetition,
    setSelectedCompetitionForStats,
    setIsCompetitionStatsModalOpen,
    setToast,
  } = params;

  setIsDeletingCompetition(true);
  try {
    await removeData('competitions', id);

    const matchesToDelete = history.filter(m => m.competitionId === id);
    for (const m of matchesToDelete) {
      await removeData('matches', m.id);
    }

    setEditingCompetition(null);
    setSelectedCompetitionForStats(null);
    setIsCompetitionStatsModalOpen(false);
    setToast({ message: 'Competición eliminada con éxito', type: 'success' });
  } finally {
    setIsDeletingCompetition(false);
  }
}
