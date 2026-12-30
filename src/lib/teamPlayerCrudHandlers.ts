import React from 'react';
import { get, set } from 'idb-keyval';
import {
  ClubProfile,
  Competition,
  DEFAULT_TEAM_CATEGORIES,
  DeletedEntityIds,
  Formation,
  LiveViewLayout,
  Match,
  NavButtonPosition,
  NavIconScale,
  NavPosition,
  Player,
  PlayerPosition,
  PlayerStatus,
  Team,
  TechnicalMember,
  getCleanBaseName,
  isPlayerInjured,
} from '../types';
import { Language } from '../translations';
import { safeLocalStorage } from './storage';
import { localDataService } from '../services/localDataService';
import { saveAppStateToDrive } from '../services/googleDriveService';
import { calculateGlobalStats } from './matchUtils';
import { resolveTeamKitsForEdit } from './kitUtils';
import { validateLoanEligibility, resolveTeamSeason, isFemaleTeam, hasExplicitPlayerGender } from './loanRules';
import { unifyAndDeduplicateTeams, arePlayersMatchingByNameAndSurname } from './teamDeduplication';
import { findDuplicatePlayerGroups, executePlayerUnification, DuplicatePlayerGroup, resolveValidFcfId } from './playerDeduplication';
import { ToastType } from '../components/Toast';

export interface TeamPlayerCrudParams {
  // Core domain state
  teams: Team[];
  players: Player[];
  history: Match[];
  match: Match | null;
  matchesForLists: Match[];
  competitions: Competition[];
  formations: Formation[];
  clubProfile: ClubProfile;
  deletedEntityIds: DeletedEntityIds;

  // Settings / Drive context (for deduplication emergency snapshot + sync)
  currentUser: string;
  isDriveConnected: boolean;
  driveFolderName: string;
  lang: Language;
  pitchColor: 'blue' | 'green' | 'parquet' | 'black';
  pitchView: 'full' | 'half';
  pitchRotationDefault: 0 | 90 | 180 | 270;
  pitchRotationAlternative: 0 | 90 | 180 | 270;
  liveViewLayout: LiveViewLayout;
  eventIconSettings: Record<string, { iconName: string; iconColor: string; bgColor: string }>;
  importedFileName: string | null;
  navPosition: NavPosition;
  navButtonPosition: NavButtonPosition;
  navIconScale: NavIconScale;
  appIconId: string;
  customAppIcon: string | null;

  // Team form state
  isAddingTeam: boolean;
  isSubmittingTeam: boolean;
  isEditingTeam: string | null;
  isRivalTeam: boolean;
  isTeamFavorite: boolean;
  generateAllRivalCategories: boolean;
  newTeamName: string;
  newTeamAlias: string;
  newTeamAvatarDisplayMode: 'firstName' | 'firstSurname' | 'fullName' | 'alias';
  newTeamFcfClubId: string;
  newTeamFcfClubCode: string;
  newTeamFcfTeamId: string;
  newTeamFcfGroupId: string;
  newTeamCategory: string;
  newTeamDivision: string;
  newTeamSeason: string;
  newTeamLetter: string;
  newTeamKits: any[];
  newTeamVenue: string;
  newTeamStreetAddress: string;
  newTeamPostalCode: string;
  newTeamCity: string;
  newTeamProvince: string;
  newTeamLatitude: number | undefined;
  newTeamLongitude: number | undefined;
  newTeamGoogleMapsUrl: string;
  newTeamCoordinates: string;
  teamLogo: string | null;
  teamTactics: { id: string; x: number; y: number; label: string }[];
  technicalTeam: TechnicalMember[];
  currentTactics: { id: string; x: number; y: number; label: string }[];

  // Player form state
  isAddingPlayer: string | null;
  isEditingPlayer: string | null;
  isSubmittingPlayer: boolean;
  newPlayerName: string;
  newPlayerAlias: string;
  newPlayerNumber: number;
  newPlayerPosition: PlayerPosition;
  newPlayerSecondaryPosition: PlayerPosition | undefined;
  newPlayerSide: 'IZQ' | 'DER' | undefined;
  newPlayerIsCaptain: boolean;
  newPlayerGender: 'M' | 'F';
  initialEditPlayerGender: 'M' | 'F';
  newPlayerStrength: number;
  newPlayerStatus: PlayerStatus;
  newPlayerIsInjured: boolean;
  newPlayerOriginalTeamId: string | undefined;
  newPlayerDestinationTeamId: string | undefined;
  newPlayerSporadicOriginTeamId: string | undefined;
  newPlayerTeamId: string;
  newPlayerIdFcf: string;
  playerPhoto: string | null;
  linkedPlayerStatuses: Record<string, PlayerStatus>;

  // Setters
  setTeams: React.Dispatch<React.SetStateAction<Team[]>>;
  setPlayers: React.Dispatch<React.SetStateAction<Player[]>>;
  setHistory: React.Dispatch<React.SetStateAction<Match[]>>;
  setMatch: React.Dispatch<React.SetStateAction<Match | null>>;
  setFormations: React.Dispatch<React.SetStateAction<Formation[]>>;
  setCompetitions: React.Dispatch<React.SetStateAction<Competition[]>>;
  setExpandedTeamId: React.Dispatch<React.SetStateAction<string | null>>;
  setExpandedRivalMatchesTeamId: React.Dispatch<React.SetStateAction<string | null>>;
  setHasPreSyncBackup: React.Dispatch<React.SetStateAction<boolean>>;
  setLastBackupDate: React.Dispatch<React.SetStateAction<string | null>>;
  setPlayerDeduplicationScope: React.Dispatch<React.SetStateAction<'all_local' | 'all_rival' | 'single'>>;
  setPlayerDeduplicationTargetTeam: React.Dispatch<React.SetStateAction<Team | null>>;
  setPlayerDeduplicationGroups: React.Dispatch<React.SetStateAction<DuplicatePlayerGroup[]>>;
  setIsPlayerDeduplicationModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setIsPlayerDeduplicationProcessing: React.Dispatch<React.SetStateAction<boolean>>;
  setActiveCompetitionsPageTab: React.Dispatch<React.SetStateAction<string>>;
  setNewFormationName: React.Dispatch<React.SetStateAction<string>>;
  setIsSubmittingTeam: React.Dispatch<React.SetStateAction<boolean>>;
  setIsAddingTeam: React.Dispatch<React.SetStateAction<boolean>>;
  setIsEditingTeam: React.Dispatch<React.SetStateAction<string | null>>;
  setNewTeamName: React.Dispatch<React.SetStateAction<string>>;
  setNewTeamAlias: React.Dispatch<React.SetStateAction<string>>;
  setNewTeamDivision: React.Dispatch<React.SetStateAction<string>>;
  setNewTeamFcfClubId: React.Dispatch<React.SetStateAction<string>>;
  setNewTeamFcfClubCode: React.Dispatch<React.SetStateAction<string>>;
  setNewTeamVenue: React.Dispatch<React.SetStateAction<string>>;
  setNewTeamStreetAddress: React.Dispatch<React.SetStateAction<string>>;
  setNewTeamPostalCode: React.Dispatch<React.SetStateAction<string>>;
  setNewTeamCity: React.Dispatch<React.SetStateAction<string>>;
  setNewTeamProvince: React.Dispatch<React.SetStateAction<string>>;
  setNewTeamLatitude: React.Dispatch<React.SetStateAction<number | undefined>>;
  setNewTeamLongitude: React.Dispatch<React.SetStateAction<number | undefined>>;
  setNewTeamGoogleMapsUrl: React.Dispatch<React.SetStateAction<string>>;
  setNewTeamCoordinates: React.Dispatch<React.SetStateAction<string>>;
  setIsLocationModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setIsLogoSelectorOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setNewTeamCategory: React.Dispatch<React.SetStateAction<string>>;
  setNewTeamLetter: React.Dispatch<React.SetStateAction<string>>;
  setNewTeamAvatarDisplayMode: React.Dispatch<React.SetStateAction<'firstName' | 'firstSurname' | 'fullName' | 'alias'>>;
  setNewTeamSeason: React.Dispatch<React.SetStateAction<string>>;
  setGenerateAllRivalCategories: React.Dispatch<React.SetStateAction<boolean>>;
  setIsRivalTeam: React.Dispatch<React.SetStateAction<boolean>>;
  setIsTeamFavorite: React.Dispatch<React.SetStateAction<boolean>>;
  setTeamLogo: React.Dispatch<React.SetStateAction<string | null>>;
  setTeamTactics: React.Dispatch<React.SetStateAction<{ id: string; x: number; y: number; label: string }[]>>;
  setTechnicalTeam: React.Dispatch<React.SetStateAction<TechnicalMember[]>>;
  setIsSubmittingPlayer: React.Dispatch<React.SetStateAction<boolean>>;
  setIsAddingPlayer: React.Dispatch<React.SetStateAction<string | null>>;
  setIsEditingPlayer: React.Dispatch<React.SetStateAction<string | null>>;
  setNewPlayerName: React.Dispatch<React.SetStateAction<string>>;
  setNewPlayerAlias: React.Dispatch<React.SetStateAction<string>>;
  setNewPlayerNumber: React.Dispatch<React.SetStateAction<number>>;
  setNewPlayerSecondaryPosition: React.Dispatch<React.SetStateAction<PlayerPosition | undefined>>;
  setNewPlayerIsCaptain: React.Dispatch<React.SetStateAction<boolean>>;
  setNewPlayerIsInjured: React.Dispatch<React.SetStateAction<boolean>>;
  setNewPlayerStrength: React.Dispatch<React.SetStateAction<number>>;
  setPlayerPhoto: React.Dispatch<React.SetStateAction<string | null>>;
  setNewPlayerOriginalTeamId: React.Dispatch<React.SetStateAction<string | undefined>>;
  setNewPlayerDestinationTeamId: React.Dispatch<React.SetStateAction<string | undefined>>;
  setNewPlayerSporadicOriginTeamId: React.Dispatch<React.SetStateAction<string | undefined>>;
  setLinkedPlayerStatuses: React.Dispatch<React.SetStateAction<Record<string, PlayerStatus>>>;
  setToast: React.Dispatch<React.SetStateAction<{ message: string; type: ToastType } | null>>;
  setConfirmation: React.Dispatch<React.SetStateAction<{
    isOpen: boolean;
    title: string;
    message: string;
    onConfirm: () => void;
    type?: 'danger' | 'info' | 'warning';
    confirmText?: string;
    cancelText?: string;
  }>>;

  // Dependencies / helpers
  saveData: (collectionName: string, id: string, data: any) => Promise<void>;
  saveAllData: (collectionName: string, dataArray: any[]) => Promise<void>;
  removeData: (collectionName: string, id: string) => Promise<void>;
  recordDeletedEntities: (collection: keyof DeletedEntityIds, ids: string[]) => void;
  openCropper: (
    fileOrBase64: File | string,
    options: { title?: string; cropShape?: 'round' | 'rect'; onComplete: (croppedBase64: string) => void }
  ) => Promise<void>;
  closeCropper: () => void;
  handleReturnPlayer: (playerId: string, explicitReturnTeamId?: string) => Promise<void> | void;
  handleLoanPlayer: (playerIds: string[], destinationTeamId: string, loanType: 'seasonal' | 'sporadic') => Promise<void> | void;
  t: (key: any) => string;
}

export function executeOpenDeduplicationModal(
  params: TeamPlayerCrudParams,
  scope: 'all_local' | 'all_rival' | 'single',
  team?: Team | null
) {
  const {
    teams,
    players,
    setPlayerDeduplicationScope,
    setPlayerDeduplicationTargetTeam,
    setPlayerDeduplicationGroups,
    setIsPlayerDeduplicationModalOpen,
  } = params;

  const groups = findDuplicatePlayerGroups(teams, players, scope, team?.id);
  setPlayerDeduplicationScope(scope);
  setPlayerDeduplicationTargetTeam(team || null);
  setPlayerDeduplicationGroups(groups);
  setIsPlayerDeduplicationModalOpen(true);
}

export async function executeConfirmPlayerMerge(
  params: TeamPlayerCrudParams,
  selectedGroups: DuplicatePlayerGroup[]
) {
  const {
    match,
    history,
    teams,
    players,
    competitions,
    formations,
    deletedEntityIds,
    lang,
    pitchColor,
    pitchView,
    pitchRotationDefault,
    pitchRotationAlternative,
    liveViewLayout,
    eventIconSettings,
    importedFileName,
    navPosition,
    navButtonPosition,
    navIconScale,
    appIconId,
    customAppIcon,
    currentUser,
    isDriveConnected,
    driveFolderName,
    setIsPlayerDeduplicationProcessing,
    setHasPreSyncBackup,
    setPlayers,
    setHistory,
    setMatch,
    setLastBackupDate,
    setToast,
    setIsPlayerDeduplicationModalOpen,
    setPlayerDeduplicationGroups,
  } = params;

  if (!selectedGroups || selectedGroups.length === 0) return;
  setIsPlayerDeduplicationProcessing(true);
  try {
    const currentAllMatches = match ? [match, ...history.filter(m => m.id !== match.id)] : history;
    const now = new Date().toISOString();

    const customFlags = await get('custom_flags') || (() => {
      try {
        const saved = safeLocalStorage.getItem('custom_flags');
        return saved ? JSON.parse(saved) : undefined;
      } catch (e) {
        return undefined;
      }
    })();

    // Emergency snapshot before merging
    await set('futsal_pre_sync_emergency_backup', {
      timestamp: now,
      teams,
      players,
      matches: currentAllMatches,
      competitions,
      formations,
      deletedEntityIds,
      settings: {
        lang,
        lastBackupDate: now,
        customFlags,
        pitchColor,
        pitchView,
        pitchRotationDefault,
        pitchRotationAlternative,
        liveViewLayout,
        eventIconSettings,
        importedFileName,
        navPosition,
        navButtonPosition,
        navIconScale,
        appIconId,
        customAppIcon: customAppIcon || undefined,
      },
      user: currentUser
    });
    setHasPreSyncBackup(true);

    const { updatedPlayers, updatedMatches, mergedPlayerCount } = executePlayerUnification(
      selectedGroups,
      players,
      currentAllMatches
    );

    // Persist to IndexedDB
    await localDataService.clear('players');
    if (updatedPlayers.length > 0) {
      await localDataService.saveAll('players', updatedPlayers);
    }
    await localDataService.clear('matches');
    if (updatedMatches.length > 0) {
      await localDataService.saveAll('matches', updatedMatches);
    }

    // Update in-memory state
    setPlayers(updatedPlayers);
    const historyMatches = updatedMatches.filter((m: Match) => !['LIVE', 'PAUSED', 'TIMEOUT'].includes(m.status));
    const liveMatch = updatedMatches.find((m: Match) => ['LIVE', 'PAUSED', 'TIMEOUT'].includes(m.status));
    setHistory(historyMatches);
    if (liveMatch) setMatch(liveMatch);

    // If Google Drive is connected, upload updated clean state
    if (isDriveConnected) {
      try {
        await saveAppStateToDrive({
          teams,
          players: updatedPlayers,
          matches: updatedMatches,
          competitions,
          history: updatedMatches,
          deletedEntityIds,
          settings: {
            lang,
            lastBackupDate: now,
            customFlags,
            pitchColor,
            pitchView,
            pitchRotationDefault,
            pitchRotationAlternative,
            liveViewLayout,
            eventIconSettings,
            importedFileName,
            navPosition,
            navButtonPosition,
            navIconScale,
            appIconId,
            customAppIcon: customAppIcon || undefined,
          },
          user: currentUser
        }, driveFolderName);
        setLastBackupDate(now);
        try {
          safeLocalStorage.setItem('futsal_last_backup', now);
        } catch (e) {}
      } catch (driveErr) {
        console.warn('Error auto-syncing merged players to Drive:', driveErr);
      }
    }

    setToast({
      message: `¡Fusión completada! Se han unificado ${mergedPlayerCount} jugadores duplicados y se han reasignado sus partidos.`,
      type: 'success'
    });
    setIsPlayerDeduplicationModalOpen(false);
    setPlayerDeduplicationGroups([]);
  } catch (err) {
    console.error('Error during player deduplication merge:', err);
    setToast({ message: 'Error al unificar jugadores duplicados', type: 'error' });
  } finally {
    setIsPlayerDeduplicationProcessing(false);
  }
}

export async function executeSelectTeamAliasName(
  params: TeamPlayerCrudParams,
  teamId: string,
  newName: string,
  updatedAliases?: string[]
) {
  const { teams, saveData, setToast } = params;
  const target = teams.find(t => t.id === teamId);
  if (!target) return;
  const updatedTeam: Team = {
    ...target,
    name: newName,
    aliases: updatedAliases || target.aliases || [newName]
  };
  await saveData('teams', teamId, updatedTeam);
  setToast({
    message: `Nombre del equipo actualizado a "${newName}"`,
    type: 'success'
  });
}

export async function executeManualUnifyTeams(params: TeamPlayerCrudParams) {
  const {
    match,
    history,
    teams,
    players,
    formations,
    competitions,
    setTeams,
    setPlayers,
    setFormations,
    setCompetitions,
    setHistory,
    setMatch,
    setToast,
  } = params;

  const currentAllMatches = match ? [match, ...history.filter(m => m.id !== match.id)] : history;
  const res = unifyAndDeduplicateTeams(teams, players, currentAllMatches, formations, competitions);
  if (res.mergedCount > 0) {
    await localDataService.saveAll('teams', res.unifiedTeams);
    await localDataService.saveAll('players', res.updatedPlayers);
    await localDataService.saveAll('matches', res.updatedMatches);
    await localDataService.saveAll('formations', res.updatedFormations);
    await localDataService.saveAll('competitions', res.updatedCompetitions);

    setTeams(res.unifiedTeams);
    setPlayers(res.updatedPlayers);
    setFormations(res.updatedFormations);
    setCompetitions(res.updatedCompetitions);

    const historyMatches = res.updatedMatches.filter((m: Match) => !['LIVE', 'PAUSED', 'TIMEOUT'].includes(m.status));
    const liveMatch = res.updatedMatches.find((m: Match) => ['LIVE', 'PAUSED', 'TIMEOUT'].includes(m.status));
    setHistory(historyMatches);
    if (liveMatch) setMatch(liveMatch);

    setToast({
      message: `¡Se unificaron ${res.mergedCount} equipos duplicados correctamente!`,
      type: 'success'
    });
  }
}

export function executeNewSeasonMatches(params: TeamPlayerCrudParams) {
  const {
    history,
    match,
    players,
    setToast,
    setConfirmation,
    recordDeletedEntities,
    setHistory,
    setMatch,
    setPlayers,
    t,
  } = params;

  const allMatchesCount = (history?.length || 0) + (match && match.status === 'FINISHED' ? 1 : 0);
  if (allMatchesCount === 0) {
    setToast({ message: t('noMatchesToDelete' as any), type: 'error' });
    return;
  }

  setConfirmation({
    isOpen: true,
    title: t('newSeasonConfirmTitle' as any),
    message: t('newSeasonConfirmMessage' as any),
    type: 'danger',
    confirmText: t('newSeason' as any),
    cancelText: t('cancel'),
    onConfirm: async () => {
      try {
        const matchIdsToClear = [
          ...(match && match.status === 'FINISHED' ? [match.id] : []),
          ...history.map(m => m.id)
        ];
        recordDeletedEntities('matches', matchIdsToClear);

        await localDataService.clear('matches');
        setHistory([]);
        if (match && match.status === 'FINISHED') {
          setMatch(null);
          localStorage.removeItem('futsal_active_match');
        }

        // Reset player stats for the new season
        const updatedPlayers = players.map(p => ({
          ...p,
          stats: { goals: 0, assists: 0, yellowCards: 0, redCards: 0, fouls: 0, minutesPlayed: 0, matchesPlayed: 0 }
        }));
        setPlayers(updatedPlayers);
        try {
          safeLocalStorage.removeItem('futsal_players');
          await localDataService.saveAll('players', updatedPlayers);
        } catch (e) {
          console.error('Error saving reset players stats:', e);
        }

        setToast({ message: t('newSeasonSuccess' as any), type: 'success' });
      } catch (err) {
        console.error('Error clearing matches for new season:', err);
        setToast({ message: 'Error', type: 'error' });
      }
    }
  });
}

export function executeDeleteAllCompetitions(params: TeamPlayerCrudParams) {
  const {
    competitions,
    match,
    history,
    setToast,
    setConfirmation,
    recordDeletedEntities,
    setCompetitions,
    setHistory,
    setMatch,
    setActiveCompetitionsPageTab,
    t,
  } = params;

  if (!competitions || competitions.length === 0) {
    setToast({ message: t('noCompetitionsToDelete' as any), type: 'error' });
    return;
  }

  const allMatches = match ? [match, ...history] : history;
  const compIdsToClear = competitions.map(c => c.id);
  const matchIdsToClear = allMatches.map(m => m.id);

  setConfirmation({
    isOpen: true,
    title: t('deleteAllCompetitionsConfirmTitle' as any) || '¿Eliminar todas las competiciones?',
    message: '¿Estás seguro de que quieres eliminar todas las competiciones y todos los partidos asociados a ellas? Esta acción no se puede deshacer.',
    type: 'danger',
    confirmText: t('deleteAllCompetitions' as any) || 'Eliminar todas',
    cancelText: t('cancel'),
    onConfirm: async () => {
      try {
        recordDeletedEntities('competitions', compIdsToClear);
        if (matchIdsToClear.length > 0) {
          recordDeletedEntities('matches', matchIdsToClear);
        }

        await localDataService.clear('competitions');
        await localDataService.clear('matches');

        setCompetitions([]);
        setHistory([]);
        if (match) {
          setMatch(null);
          localStorage.removeItem('futsal_active_match');
        }

        setActiveCompetitionsPageTab('');
        setToast({
          message: 'Todas las competiciones y sus partidos asociados han sido eliminados.',
          type: 'success'
        });
      } catch (err) {
        console.error('Error clearing competitions and matches:', err);
        setToast({ message: 'Error al eliminar competiciones', type: 'error' });
      }
    }
  });
}

export async function executeLogoUpload(
  params: TeamPlayerCrudParams,
  e: React.ChangeEvent<HTMLInputElement>
) {
  const { openCropper, setTeamLogo, closeCropper, t } = params;
  const file = e.target.files?.[0];
  if (file) {
    await openCropper(file, {
      title: t('cropLogo' as any) || 'Ajustar y Recortar Escudo',
      cropShape: 'round',
      onComplete: (cropped) => {
        setTeamLogo(cropped);
        closeCropper();
      }
    });
    e.target.value = '';
  }
}

export async function executeSaveTacticsAsFormation(
  params: TeamPlayerCrudParams,
  name: string
) {
  const { match, isEditingTeam, formations, currentTactics, pitchView, saveData, setNewFormationName } = params;
  const teamId = match ? (match.isMyTeamLocal !== false ? match.teamAId : match.teamBId) : (isEditingTeam || 'global');
  const targetView: 'half' | 'full' = pitchView || 'half';

  const existingFormation = formations.find(
    f => f.teamId === teamId &&
      f.name.toLowerCase() === name.toLowerCase() &&
      (f.pitchView || 'half') === targetView
  );
  const id = existingFormation ? existingFormation.id : Math.random().toString(36).substr(2, 9);

  const newFormation: Formation = {
    id,
    teamId,
    name,
    playerIds: match ? (match.isMyTeamLocal !== false ? match.lineupA : match.lineupB) : [],
    positions: currentTactics,
    pitchView: targetView,
    userId: 'offline'
  };

  try {
    await saveData('formations', newFormation.id, newFormation);
    setNewFormationName('');
  } catch (error) {
    console.error('Error saving tactics:', error);
  }
}

export async function executeSaveCurrentFormation(
  params: TeamPlayerCrudParams,
  teamId: string,
  name: string
) {
  const { match, pitchView, saveData, setNewFormationName } = params;
  if (!match) return;
  const lineup = teamId === match.teamAId ? (match.lineupA || []) : (match.lineupB || []);
  if (lineup.length !== 5) return;

  const newFormation: Formation = {
    id: Math.random().toString(36).substr(2, 9),
    teamId,
    name,
    playerIds: lineup,
    positions: match.tactics,
    pitchView: match.tacticsPitchView || pitchView || 'half',
    userId: 'offline'
  };

  try {
    await saveData('formations', newFormation.id, newFormation);
    setNewFormationName('');
  } catch (error) {
    console.error('Error saving formation:', error);
  }
}

export async function executeDeleteFormation(
  params: TeamPlayerCrudParams,
  id: string
) {
  const { removeData } = params;
  try {
    await removeData('formations', id);
  } catch (error) {
    console.error('Error deleting formation:', error);
  }
}

export async function executeAddTeam(
  params: TeamPlayerCrudParams,
  e: React.FormEvent
) {
  const {
    newTeamName,
    isSubmittingTeam,
    setIsSubmittingTeam,
    technicalTeam,
    isRivalTeam,
    newTeamLetter,
    isEditingTeam,
    teams,
    newTeamKits,
    clubProfile,
    saveData,
    newTeamAlias,
    newTeamFcfClubId,
    newTeamFcfClubCode,
    newTeamFcfTeamId,
    newTeamFcfGroupId,
    newTeamCategory,
    newTeamDivision,
    newTeamSeason,
    newTeamVenue,
    newTeamStreetAddress,
    newTeamPostalCode,
    newTeamCity,
    newTeamProvince,
    newTeamLatitude,
    newTeamLongitude,
    newTeamGoogleMapsUrl,
    newTeamCoordinates,
    teamLogo,
    teamTactics,
    isTeamFavorite,
    newTeamAvatarDisplayMode,
    generateAllRivalCategories,
    setNewTeamName,
    setNewTeamAlias,
    setNewTeamDivision,
    setNewTeamFcfClubId,
    setNewTeamFcfClubCode,
    setNewTeamVenue,
    setNewTeamStreetAddress,
    setNewTeamPostalCode,
    setNewTeamCity,
    setNewTeamProvince,
    setNewTeamLatitude,
    setNewTeamLongitude,
    setNewTeamGoogleMapsUrl,
    setNewTeamCoordinates,
    setIsLocationModalOpen,
    setIsLogoSelectorOpen,
    setNewTeamCategory,
    setNewTeamLetter,
    setNewTeamAvatarDisplayMode,
    setNewTeamSeason,
    setGenerateAllRivalCategories,
    setIsRivalTeam,
    setIsTeamFavorite,
    setTeamLogo,
    setTeamTactics,
    setTechnicalTeam,
    setIsAddingTeam,
    setIsEditingTeam,
    t,
  } = params;

  e.preventDefault();
  if (!newTeamName.trim() || isSubmittingTeam) return;

  setIsSubmittingTeam(true);
  try {
    let finalTechnicalTeam = [...technicalTeam];
    if (isRivalTeam) {
      const hasEntrenador = finalTechnicalTeam.some(s => s.role.toLowerCase() === t('coach').toLowerCase() || s.name.toLowerCase() === t('coach').toLowerCase());
      if (!hasEntrenador) {
        finalTechnicalTeam.push({ id: Math.random().toString(36).substr(2, 9), name: t('coach'), role: t('coach') });
      }
    }

    const cleanBase = getCleanBaseName(newTeamName);
    const letterToSave = newTeamLetter.trim().toUpperCase() || undefined;

    if (isEditingTeam) {
      const teamToUpdate = teams.find(t => t.id === isEditingTeam);
      if (teamToUpdate) {
        const rawKitsToSave = (newTeamKits && newTeamKits.length > 0) ? newTeamKits : (teamToUpdate.kits || []);
        const kitsToSave = resolveTeamKitsForEdit({ ...teamToUpdate, kits: rawKitsToSave }, isRivalTeam, clubProfile);
        const primaryColorToSave = kitsToSave[0]?.COLOR_CAMISETA1 || teamToUpdate.primaryColor || (isRivalTeam ? '#ef4444' : '#10b981');
        const secondaryColorToSave = kitsToSave[0]?.COLOR_CAMISETA2 || kitsToSave[1]?.COLOR_CAMISETA1 || teamToUpdate.secondaryColor || (isRivalTeam ? '#991b1b' : '#064e3b');

        await saveData('teams', isEditingTeam, {
          ...teamToUpdate,
          name: cleanBase,
          alias: newTeamAlias.trim() || undefined,
          fcfClubId: newTeamFcfClubId.trim() || undefined,
          fcfClubCode: newTeamFcfClubCode.trim() || undefined,
          fcfTeamId: newTeamFcfTeamId.trim() || undefined,
          codequipo: newTeamFcfTeamId.trim() || undefined,
          fcfGroupId: newTeamFcfGroupId.trim() || undefined,
          grupId: newTeamFcfGroupId.trim() || undefined,
          category: newTeamCategory,
          division: newTeamDivision.trim() || undefined,
          season: newTeamSeason.trim() || undefined,
          letter: letterToSave,
          kits: kitsToSave,
          primaryColor: primaryColorToSave,
          secondaryColor: secondaryColorToSave,
          venue: newTeamVenue.trim() || undefined,
          streetAddress: newTeamStreetAddress.trim() || undefined,
          postalCode: newTeamPostalCode.trim() || undefined,
          city: newTeamCity.trim() || undefined,
          province: newTeamProvince.trim() || undefined,
          latitude: newTeamLatitude,
          longitude: newTeamLongitude,
          googleMapsUrl: newTeamGoogleMapsUrl.trim() || undefined,
          coordinates: newTeamCoordinates.trim() || (newTeamLatitude != null && newTeamLongitude != null ? `${newTeamLatitude.toFixed(5)}, ${newTeamLongitude.toFixed(5)}` : undefined),
          logoUrl: teamLogo !== null ? teamLogo : (teamToUpdate.logoUrl || ''),
          isRival: isRivalTeam,
          tactics: teamTactics,
          technicalTeam: finalTechnicalTeam,
          isFavorite: isTeamFavorite,
          avatarDisplayMode: newTeamAvatarDisplayMode
        });
      }
    } else if (isRivalTeam && generateAllRivalCategories) {
      const myCategories = Array.from(new Set(teams.filter(t => !t.isRival && t.category).map(t => t.category!)));
      const catsToGenerate = myCategories.length > 0 ? myCategories : DEFAULT_TEAM_CATEGORIES;
      const rawKitsToSave = (newTeamKits && newTeamKits.length > 0) ? newTeamKits : [];
      const kitsToSave = resolveTeamKitsForEdit({ kits: rawKitsToSave } as any, true, clubProfile);
      const primaryColorToSave = kitsToSave[0]?.COLOR_CAMISETA1 || '#ef4444';
      const secondaryColorToSave = kitsToSave[0]?.COLOR_CAMISETA2 || kitsToSave[1]?.COLOR_CAMISETA1 || '#991b1b';

      for (const cat of catsToGenerate) {
        const newTeam: Team = {
          id: Math.random().toString(36).substr(2, 9),
          name: cleanBase,
          alias: newTeamAlias.trim() || undefined,
          fcfClubId: newTeamFcfClubId.trim() || undefined,
          fcfClubCode: newTeamFcfClubCode.trim() || undefined,
          category: cat,
          division: newTeamDivision.trim() || undefined,
          season: newTeamSeason.trim() || undefined,
          letter: letterToSave,
          venue: newTeamVenue.trim() || undefined,
          streetAddress: newTeamStreetAddress.trim() || undefined,
          postalCode: newTeamPostalCode.trim() || undefined,
          city: newTeamCity.trim() || undefined,
          province: newTeamProvince.trim() || undefined,
          latitude: newTeamLatitude,
          longitude: newTeamLongitude,
          googleMapsUrl: newTeamGoogleMapsUrl.trim() || undefined,
          coordinates: newTeamCoordinates.trim() || (newTeamLatitude != null && newTeamLongitude != null ? `${newTeamLatitude.toFixed(5)}, ${newTeamLongitude.toFixed(5)}` : undefined),
          logoUrl: teamLogo || '',
          primaryColor: primaryColorToSave,
          secondaryColor: secondaryColorToSave,
          isRival: true,
          userId: 'offline',
          tactics: teamTactics,
          technicalTeam: [...finalTechnicalTeam],
          isFavorite: isTeamFavorite,
          avatarDisplayMode: newTeamAvatarDisplayMode,
          kits: kitsToSave
        };
        await saveData('teams', newTeam.id, newTeam);
      }
    } else {
      const rawKitsToSave = (newTeamKits && newTeamKits.length > 0) ? newTeamKits : [];
      const kitsToSave = resolveTeamKitsForEdit({ kits: rawKitsToSave } as any, isRivalTeam, clubProfile);
      const primaryColorToSave = kitsToSave[0]?.COLOR_CAMISETA1 || (isRivalTeam ? '#ef4444' : '#10b981');
      const secondaryColorToSave = kitsToSave[0]?.COLOR_CAMISETA2 || kitsToSave[1]?.COLOR_CAMISETA1 || (isRivalTeam ? '#991b1b' : '#064e3b');

      const newTeam: Team = {
        id: Math.random().toString(36).substr(2, 9),
        name: cleanBase,
        alias: newTeamAlias.trim() || undefined,
        fcfClubId: newTeamFcfClubId.trim() || undefined,
        fcfClubCode: newTeamFcfClubCode.trim() || undefined,
        fcfTeamId: newTeamFcfTeamId.trim() || undefined,
        codequipo: newTeamFcfTeamId.trim() || undefined,
        fcfGroupId: newTeamFcfGroupId.trim() || undefined,
        grupId: newTeamFcfGroupId.trim() || undefined,
        category: newTeamCategory,
        division: newTeamDivision.trim() || undefined,
        season: newTeamSeason.trim() || undefined,
        letter: letterToSave,
        venue: newTeamVenue.trim() || undefined,
        streetAddress: newTeamStreetAddress.trim() || undefined,
        postalCode: newTeamPostalCode.trim() || undefined,
        city: newTeamCity.trim() || undefined,
        province: newTeamProvince.trim() || undefined,
        latitude: newTeamLatitude,
        longitude: newTeamLongitude,
        googleMapsUrl: newTeamGoogleMapsUrl.trim() || undefined,
        coordinates: newTeamCoordinates.trim() || (newTeamLatitude != null && newTeamLongitude != null ? `${newTeamLatitude.toFixed(5)}, ${newTeamLongitude.toFixed(5)}` : undefined),
        logoUrl: teamLogo || '',
        primaryColor: primaryColorToSave,
        secondaryColor: secondaryColorToSave,
        isRival: isRivalTeam,
        userId: 'offline',
        tactics: teamTactics,
        technicalTeam: finalTechnicalTeam,
        isFavorite: isTeamFavorite,
        avatarDisplayMode: newTeamAvatarDisplayMode,
        kits: kitsToSave
      };
      await saveData('teams', newTeam.id, newTeam);
    }

    setNewTeamName('');
    setNewTeamAlias('');
    setNewTeamDivision('');
    setNewTeamFcfClubId('');
    setNewTeamFcfClubCode('');
    setNewTeamVenue('');
    setNewTeamStreetAddress('');
    setNewTeamPostalCode('');
    setNewTeamCity('');
    setNewTeamProvince('');
    setNewTeamLatitude(undefined);
    setNewTeamLongitude(undefined);
    setNewTeamGoogleMapsUrl('');
    setNewTeamCoordinates('');
    setIsLocationModalOpen(false);
    setIsLogoSelectorOpen(false);
    setNewTeamCategory('Senior');
    setNewTeamLetter('');
    setNewTeamAvatarDisplayMode('fullName');
    setNewTeamSeason('2026-2027');
    setGenerateAllRivalCategories(false);
    setIsRivalTeam(false);
    setIsTeamFavorite(false);
    setTeamLogo(null);
    setTeamTactics([]);
    setTechnicalTeam([]);
  } catch (error: any) {
    console.error('Local Data Service Error: ', JSON.stringify({ error: error.message, operationType: 'write', path: 'teams' }));
  } finally {
    setIsAddingTeam(false);
    setIsEditingTeam(null);
    setIsSubmittingTeam(false);
  }
}

export async function executeDeleteTeamsBatch(
  params: TeamPlayerCrudParams,
  teamIds: string[],
  options?: { notify?: boolean }
) {
  const {
    players,
    recordDeletedEntities,
    setTeams,
    setPlayers,
    setExpandedTeamId,
    setExpandedRivalMatchesTeamId,
    setToast,
  } = params;

  const uniqueTeamIds = Array.from(new Set((teamIds || []).filter(Boolean)));
  if (uniqueTeamIds.length === 0) return { deletedTeams: 0, deletedPlayers: 0 };
  const notify = options?.notify !== false;
  try {
    const teamIdSet = new Set(uniqueTeamIds);
    const playerIdsToDelete = players
      .filter(p => p.teamId && teamIdSet.has(p.teamId))
      .map(p => p.id);

    // Record deletions in batch before updating states
    recordDeletedEntities('teams', uniqueTeamIds);
    if (playerIdsToDelete.length > 0) {
      recordDeletedEntities('players', playerIdsToDelete);
    }

    // Atomically remove teams + their players so orphan-player cleanup never sees partial state
    setTeams(prev => prev.filter(t => !teamIdSet.has(t.id)));
    if (playerIdsToDelete.length > 0) {
      setPlayers(prev => prev.filter(p => !p.teamId || !teamIdSet.has(p.teamId)));
    }
    setExpandedTeamId(prev => (prev && teamIdSet.has(prev) ? null : prev));
    setExpandedRivalMatchesTeamId(prev => (prev && teamIdSet.has(prev) ? null : prev));

    await Promise.all([
      localDataService.removeMany('teams', uniqueTeamIds),
      playerIdsToDelete.length > 0 ? localDataService.removeMany('players', playerIdsToDelete) : Promise.resolve()
    ]);

    if (notify) {
      if (uniqueTeamIds.length === 1) {
        setToast({ message: 'Equipo y jugadores eliminados correctamente', type: 'info' });
      } else {
        setToast({
          message: `Se eliminaron ${uniqueTeamIds.length} equipos y ${playerIdsToDelete.length} jugadores correctamente`,
          type: 'success'
        });
      }
    }
    return { deletedTeams: uniqueTeamIds.length, deletedPlayers: playerIdsToDelete.length };
  } catch (error: any) {
    console.error('Error deleting teams batch:', error);
    if (notify) {
      setToast({ message: 'Error al eliminar equipos', type: 'error' });
    }
    return { deletedTeams: 0, deletedPlayers: 0 };
  }
}

export async function executeDeletePlayer(
  params: TeamPlayerCrudParams,
  id: string
) {
  const { removeData } = params;
  try {
    await removeData('players', id);
  } catch (error: any) {
    console.error('Error deleting player:', error);
  }
}

export async function executeModalPhotoUpload(
  params: TeamPlayerCrudParams,
  e: React.ChangeEvent<HTMLInputElement>
) {
  const { openCropper, setPlayerPhoto, closeCropper, t } = params;
  const file = e.target.files?.[0];
  if (file) {
    await openCropper(file, {
      title: t('cropPhoto' as any) || 'Ajustar y Recortar Foto',
      cropShape: 'round',
      onComplete: (cropped) => {
        setPlayerPhoto(cropped);
        closeCropper();
      }
    });
    e.target.value = '';
  }
}

export async function executeAddPlayer(
  params: TeamPlayerCrudParams,
  e: React.FormEvent
) {
  const {
    isAddingPlayer,
    isEditingPlayer,
    newPlayerName,
    isSubmittingPlayer,
    setIsSubmittingPlayer,
    newPlayerIdFcf,
    players,
    setToast,
    newPlayerGender,
    initialEditPlayerGender,
    newPlayerStatus,
    newPlayerIsInjured,
    handleReturnPlayer,
    playerPhoto,
    saveData,
    saveAllData,
    newPlayerOriginalTeamId,
    newPlayerTeamId,
    newPlayerDestinationTeamId,
    newPlayerSporadicOriginTeamId,
    teams,
    competitions,
    clubProfile,
    matchesForLists,
    newPlayerAlias,
    newPlayerNumber,
    newPlayerPosition,
    newPlayerSecondaryPosition,
    newPlayerSide,
    newPlayerIsCaptain,
    newPlayerStrength,
    handleLoanPlayer,
    setIsEditingPlayer,
    setNewPlayerOriginalTeamId,
    setLinkedPlayerStatuses,
    linkedPlayerStatuses,
    removeData,
    setNewPlayerDestinationTeamId,
    setNewPlayerSporadicOriginTeamId,
    setNewPlayerName,
    setNewPlayerAlias,
    setNewPlayerNumber,
    setNewPlayerSecondaryPosition,
    setNewPlayerIsCaptain,
    setNewPlayerIsInjured,
    setNewPlayerStrength,
    setPlayerPhoto,
    setIsAddingPlayer,
    t,
  } = params;

  e.preventDefault();
  if ((!isAddingPlayer && !isEditingPlayer) || !newPlayerName.trim() || isSubmittingPlayer) return;
  setIsSubmittingPlayer(true);
  let shouldCloseModal = false;
  try {
    const actualPlayerId = isEditingPlayer
      ? (isEditingPlayer.startsWith('origin_virtual_')
          ? isEditingPlayer.replace('origin_virtual_', '')
          : isEditingPlayer)
      : null;

    // Validate ID FCF duplicate: only trigger if another completely different person in the club has this ID FCF.
    // A player on loan can naturally have the same ID FCF in both origin and destination team records.
    if (newPlayerIdFcf && newPlayerIdFcf.trim()) {
      const trimmedFcf = newPlayerIdFcf.trim();
      const hasCollisionWithDifferentPlayer = players.some(p => {
        if (!p.idFcf || p.idFcf.trim() !== trimmedFcf) return false;
        if (p.id === actualPlayerId) return false;
        // If this is the loan counterpart or the exact same person, it's not a collision
        if (actualPlayerId) {
          const editingPlayerObj = players.find(ep => ep.id === actualPlayerId);
          if (editingPlayerObj && arePlayersMatchingByNameAndSurname(editingPlayerObj, p)) {
            return false;
          }
        }
        return true;
      });

      if (hasCollisionWithDifferentPlayer) {
        setToast({ message: 'Ya existe un jugador con este ID FCF', type: 'error' });
        setIsSubmittingPlayer(false);
        return;
      }
    }

    const storedPlayers = await localDataService.getAll<Player>('players').catch(() => [] as Player[]);
    const mergedPlayersMap = new Map<string, Player>();
    if (Array.isArray(storedPlayers)) {
      storedPlayers.forEach(p => { if (p && p.id) mergedPlayersMap.set(p.id, p); });
    }
    players.forEach(p => { if (p && p.id) mergedPlayersMap.set(p.id, p); });
    const latestAllPlayers = Array.from(mergedPlayersMap.values());

    if (isEditingPlayer && actualPlayerId) {
      const playerToUpdate = latestAllPlayers.find(p => p.id === actualPlayerId);
      if (playerToUpdate) {
        const hasExplicitBefore = hasExplicitPlayerGender(playerToUpdate) !== null;
        const shouldPersistExplicitGender = hasExplicitBefore || newPlayerGender !== initialEditPlayerGender || newPlayerGender === 'F';
        const editGenderPatch: Partial<Player> = shouldPersistExplicitGender
          ? { gender: newPlayerGender, isFemenino: newPlayerGender === 'F' }
          : {};

        const effectiveBaseStatus: PlayerStatus = newPlayerStatus === 'injured' ? 'squad' : newPlayerStatus;
        const injuredPatch = { isInjured: effectiveBaseStatus === 'dropped' ? false : newPlayerIsInjured };
        const oldBaseTeamId = playerToUpdate.originalTeamId || playerToUpdate.teamId;
        const selectedBaseTeamId = newPlayerOriginalTeamId || newPlayerTeamId || oldBaseTeamId;
        const finalIdFcf = resolveValidFcfId(newPlayerIdFcf.trim() || playerToUpdate.idFcf, newPlayerName);
        const finalPhotoUrl = playerPhoto !== null ? playerPhoto : (playerToUpdate.photoUrl || '');
        const clampedStrength = Math.max(0, Math.min(10, typeof newPlayerStrength === 'number' ? newPlayerStrength : 5));
        const commonBioPatch: Partial<Player> = {
          ...editGenderPatch,
          ...injuredPatch,
          name: newPlayerName,
          idFcf: finalIdFcf,
          alias: newPlayerAlias.trim() || undefined,
          number: newPlayerNumber,
          position: newPlayerPosition,
          secondaryPosition: newPlayerSecondaryPosition || undefined,
          side: newPlayerPosition === 'ALA' ? newPlayerSide : undefined,
          photoUrl: finalPhotoUrl,
          isCaptain: newPlayerIsCaptain,
          strength: clampedStrength,
        };

        const editedSeason = resolveTeamSeason(
          teams.find(tm => tm.id === selectedBaseTeamId) || teams.find(tm => tm.id === playerToUpdate.teamId),
          competitions,
          matchesForLists
        );
        const editedIdentityDraft = {
          ...playerToUpdate,
          name: newPlayerName,
          idFcf: finalIdFcf,
          alias: newPlayerAlias.trim() || playerToUpdate.alias,
        };
        const allPersonRecords = latestAllPlayers.filter(p => {
          if (p.id.startsWith('origin_virtual_')) return false;
          const fcfOld = (playerToUpdate.idFcf || '').trim();
          const fcfCand = (p.idFcf || '').trim();
          const sameRealFcf = Boolean(
            (finalIdFcf && fcfCand && finalIdFcf === fcfCand && !finalIdFcf.startsWith('FCF-') && !fcfCand.startsWith('FCF-')) ||
            (fcfOld && fcfCand && fcfOld === fcfCand && !fcfOld.startsWith('FCF-') && !fcfCand.startsWith('FCF-'))
          );
          const matchesPerson =
            p.id === actualPlayerId ||
            sameRealFcf ||
            arePlayersMatchingByNameAndSurname(playerToUpdate, p) ||
            arePlayersMatchingByNameAndSurname(editedIdentityDraft, p);
          if (!matchesPerson) return false;
          if (!editedSeason) return true;
          const cpTeam = teams.find(tm => tm.id === p.teamId);
          if (!cpTeam) return true;
          const explicitlyLoanLinked =
            p.originalTeamId === selectedBaseTeamId ||
            p.originalTeamId === oldBaseTeamId ||
            p.seasonalTeamId === selectedBaseTeamId ||
            playerToUpdate.originalTeamId === p.teamId ||
            Boolean(playerToUpdate.originalTeamId && p.originalTeamId === playerToUpdate.originalTeamId);
          if (explicitlyLoanLinked && !cpTeam.season) return true;
          return resolveTeamSeason(cpTeam, competitions, matchesForLists) === editedSeason;
        });

        const isActiveLoanStatus = effectiveBaseStatus === 'loan_season' || effectiveBaseStatus === 'loan_temporary';

        if (effectiveBaseStatus === 'dropped') {
          // 1. Baja applies to this player across ALL teams of this season where they appear (including past/present loan_temporary)
          const batchMap = new Map<string, Player>();
          for (const rec of allPersonRecords) {
            batchMap.set(rec.id, {
              ...rec,
              ...commonBioPatch,
              alias: newPlayerAlias.trim() || rec.alias,
              status: 'dropped',
              manuallyDropped: true,
              isInjured: false,
              seasonalTeamId: undefined,
              destinationTeamId: undefined,
              originalTeamId: rec.teamId === selectedBaseTeamId ? undefined : selectedBaseTeamId,
            });
          }
          if (selectedBaseTeamId && !allPersonRecords.some(r => r.teamId === selectedBaseTeamId)) {
            const newBaseId = 'p_' + Math.random().toString(36).substr(2, 9);
            batchMap.set(newBaseId, {
              ...playerToUpdate,
              ...commonBioPatch,
              id: newBaseId,
              teamId: selectedBaseTeamId,
              originalTeamId: undefined,
              seasonalTeamId: undefined,
              destinationTeamId: undefined,
              status: 'dropped',
              manuallyDropped: true,
              isInjured: false,
              stats: { goals: 0, assists: 0, yellowCards: 0, redCards: 0, fouls: 0, minutesPlayed: 0, matchesPlayed: 0 },
            });
          }
          await saveAllData('players', Array.from(batchMap.values()));
          setToast({ message: 'Jugador marcado como Baja en todos sus equipos', type: 'success' });
          setTimeout(() => setToast(null), 3000);
        } else if (isActiveLoanStatus) {
          const existingSeasonalRec = allPersonRecords.find(r => r.status === 'loan_season' && r.teamId !== selectedBaseTeamId);
          const effectiveSendingTeamId =
            effectiveBaseStatus === 'loan_temporary' &&
            newPlayerSporadicOriginTeamId &&
            newPlayerSporadicOriginTeamId !== selectedBaseTeamId &&
            (existingSeasonalRec?.teamId === newPlayerSporadicOriginTeamId ||
              allPersonRecords.some(r => r.teamId === newPlayerSporadicOriginTeamId) ||
              playerToUpdate.seasonalTeamId === newPlayerSporadicOriginTeamId)
              ? newPlayerSporadicOriginTeamId
              : selectedBaseTeamId;
          const selectedDestTeamId = newPlayerDestinationTeamId || '';

          if (
            !selectedDestTeamId ||
            selectedDestTeamId === selectedBaseTeamId ||
            selectedDestTeamId === effectiveSendingTeamId
          ) {
            setToast({
              message: 'Selecciona un equipo destino distinto al equipo de origen para realizar la cesión.',
              type: 'error'
            });
            setIsSubmittingPlayer(false);
            return;
          }

          const sendingTeamObj = teams.find(tm => tm.id === effectiveSendingTeamId);
          const destTeamObj = teams.find(tm => tm.id === selectedDestTeamId);
          const playerWithSelectedGender: Player = {
            ...playerToUpdate,
            gender: newPlayerGender,
            isFemenino: newPlayerGender === 'F'
          };
          const check = validateLoanEligibility(sendingTeamObj, destTeamObj, competitions, clubProfile, playerWithSelectedGender, matchesForLists);
          if (!check.allowed) {
            setToast({
              message: check.reason || 'Cesión no permitida según la normativa FCF (misma temporada, categoría igual o superior y sin jugadores masculinos en equipos femeninos).',
              type: 'error'
            });
            setIsSubmittingPlayer(false);
            return;
          }

          const isChainedSporadicOverSeasonal =
            effectiveBaseStatus === 'loan_temporary' && effectiveSendingTeamId !== selectedBaseTeamId;
          const targetSeasonalTeamId =
            effectiveBaseStatus === 'loan_season'
              ? selectedDestTeamId
              : isChainedSporadicOverSeasonal
                ? effectiveSendingTeamId
                : undefined;

          const batchMap = new Map<string, Player>();
          const idsToRemove: string[] = [];

          // 1. Origin / Base record -> return_available
          const baseRecs = allPersonRecords.filter(r => r.teamId === selectedBaseTeamId);
          const primaryBaseRec = baseRecs[0];
          if (primaryBaseRec) {
            batchMap.set(primaryBaseRec.id, {
              ...primaryBaseRec,
              ...commonBioPatch,
              alias: newPlayerAlias.trim() || primaryBaseRec.alias,
              teamId: selectedBaseTeamId,
              originalTeamId: selectedBaseTeamId,
              seasonalTeamId: undefined,
              destinationTeamId: undefined,
              manuallyDropped: false,
              status: 'return_available',
            });
            for (const extra of baseRecs.slice(1)) {
              idsToRemove.push(extra.id);
            }
          } else {
            const newBaseOriginId = 'p_' + Math.random().toString(36).substr(2, 9);
            batchMap.set(newBaseOriginId, {
              ...playerToUpdate,
              ...commonBioPatch,
              id: newBaseOriginId,
              teamId: selectedBaseTeamId,
              originalTeamId: selectedBaseTeamId,
              seasonalTeamId: undefined,
              destinationTeamId: undefined,
              manuallyDropped: false,
              status: 'return_available',
              stats: { goals: 0, assists: 0, yellowCards: 0, redCards: 0, fouls: 0, minutesPlayed: 0, matchesPlayed: 0 },
            });
          }

          // 2. If chained sporadic over seasonal, preserve intermediate seasonal team as loan_season
          if (isChainedSporadicOverSeasonal) {
            const seasonalRecs = allPersonRecords.filter(r => r.teamId === effectiveSendingTeamId);
            const primarySeasonal = seasonalRecs[0];
            if (primarySeasonal) {
              batchMap.set(primarySeasonal.id, {
                ...primarySeasonal,
                ...commonBioPatch,
                alias: newPlayerAlias.trim() || primarySeasonal.alias,
                teamId: effectiveSendingTeamId,
                originalTeamId: selectedBaseTeamId,
                seasonalTeamId: effectiveSendingTeamId,
                destinationTeamId: undefined,
                manuallyDropped: false,
                status: 'loan_season',
              });
              for (const extra of seasonalRecs.slice(1)) {
                idsToRemove.push(extra.id);
              }
            } else {
              const newSeasonalId = 'p_' + Math.random().toString(36).substr(2, 9);
              batchMap.set(newSeasonalId, {
                ...playerToUpdate,
                ...commonBioPatch,
                id: newSeasonalId,
                teamId: effectiveSendingTeamId,
                originalTeamId: selectedBaseTeamId,
                seasonalTeamId: effectiveSendingTeamId,
                destinationTeamId: undefined,
                manuallyDropped: false,
                status: 'loan_season',
                stats: { goals: 0, assists: 0, yellowCards: 0, redCards: 0, fouls: 0, minutesPlayed: 0, matchesPlayed: 0 },
              });
            }
          }

          // 3. Destination team record -> loan_season or loan_temporary
          const destRecs = allPersonRecords.filter(r => r.teamId === selectedDestTeamId);
          const primaryDest = destRecs[0];
          if (primaryDest) {
            batchMap.set(primaryDest.id, {
              ...primaryDest,
              ...commonBioPatch,
              alias: newPlayerAlias.trim() || primaryDest.alias,
              teamId: selectedDestTeamId,
              originalTeamId: selectedBaseTeamId,
              seasonalTeamId: targetSeasonalTeamId,
              destinationTeamId: undefined,
              manuallyDropped: false,
              status: effectiveBaseStatus,
            });
            for (const extra of destRecs.slice(1)) {
              idsToRemove.push(extra.id);
            }
          } else {
            const newDestId = 'p_' + Math.random().toString(36).substr(2, 9);
            batchMap.set(newDestId, {
              ...playerToUpdate,
              ...commonBioPatch,
              id: newDestId,
              teamId: selectedDestTeamId,
              originalTeamId: selectedBaseTeamId,
              seasonalTeamId: targetSeasonalTeamId,
              destinationTeamId: undefined,
              manuallyDropped: false,
              status: effectiveBaseStatus,
              stats: { goals: 0, assists: 0, yellowCards: 0, redCards: 0, fouls: 0, minutesPlayed: 0, matchesPlayed: 0 },
            });
          }

          // 4. All other same-season teams -> loan_available (inactive)
          for (const other of allPersonRecords) {
            if (
              other.teamId === selectedBaseTeamId ||
              other.teamId === selectedDestTeamId ||
              (isChainedSporadicOverSeasonal && other.teamId === effectiveSendingTeamId) ||
              idsToRemove.includes(other.id)
            ) {
              continue;
            }
            batchMap.set(other.id, {
              ...other,
              ...editGenderPatch,
              ...injuredPatch,
              name: newPlayerName,
              alias: newPlayerAlias.trim() || other.alias,
              idFcf: finalIdFcf || other.idFcf,
              photoUrl: finalPhotoUrl,
              status: 'loan_available',
              manuallyDropped: false,
              originalTeamId: selectedBaseTeamId,
              seasonalTeamId: undefined,
              destinationTeamId: undefined,
            });
          }

          for (const rid of idsToRemove) {
            await removeData('players', rid);
          }
          await saveAllData('players', Array.from(batchMap.values()));

          const destName = destTeamObj?.name || 'equipo destino';
          setToast({
            message: effectiveBaseStatus === 'loan_season'
              ? `Cesión de temporada guardada en ${destName}`
              : `Cesión puntual guardada en ${destName}`,
            type: 'success'
          });
          setTimeout(() => setToast(null), 3000);
        } else {
          // 'squad' (Plantilla) or 'uncalled' (Desconvocado) on Base Team
          const targetBaseStatus: PlayerStatus = effectiveBaseStatus === 'uncalled' ? 'uncalled' : 'squad';
          const batchMap = new Map<string, Player>();
          const idsToRemove: string[] = [];

          const baseRecs = allPersonRecords.filter(r => r.teamId === selectedBaseTeamId);
          // Prefer keeping the edited record's id if it's already in base, or reuse existing base record
          const primaryBaseRec = baseRecs[0];
          if (primaryBaseRec) {
            batchMap.set(primaryBaseRec.id, {
              ...primaryBaseRec,
              ...commonBioPatch,
              alias: newPlayerAlias.trim() || primaryBaseRec.alias,
              teamId: selectedBaseTeamId,
              originalTeamId: undefined,
              seasonalTeamId: undefined,
              destinationTeamId: undefined,
              manuallyDropped: false,
              status: targetBaseStatus,
            });
            for (const extra of baseRecs.slice(1)) {
              idsToRemove.push(extra.id);
            }
          } else if (oldBaseTeamId === playerToUpdate.teamId && allPersonRecords.length === 1) {
            // Simple transfer of sole squad player to new selectedBaseTeamId
            batchMap.set(actualPlayerId, {
              ...playerToUpdate,
              ...commonBioPatch,
              teamId: selectedBaseTeamId,
              originalTeamId: undefined,
              seasonalTeamId: undefined,
              destinationTeamId: undefined,
              manuallyDropped: false,
              status: targetBaseStatus,
            });
          } else {
            const newBaseId = 'p_' + Math.random().toString(36).substr(2, 9);
            batchMap.set(newBaseId, {
              ...playerToUpdate,
              ...commonBioPatch,
              id: newBaseId,
              teamId: selectedBaseTeamId,
              originalTeamId: undefined,
              seasonalTeamId: undefined,
              destinationTeamId: undefined,
              manuallyDropped: false,
              status: targetBaseStatus,
              stats: playerToUpdate.stats || { goals: 0, assists: 0, yellowCards: 0, redCards: 0, fouls: 0, minutesPlayed: 0, matchesPlayed: 0 },
            });
          }

          // Any other records in same season become loan_available (returning any active loans or dropped state)
          for (const other of allPersonRecords) {
            if (batchMap.has(other.id) || idsToRemove.includes(other.id)) continue;
            if (other.teamId === selectedBaseTeamId) {
              idsToRemove.push(other.id);
              continue;
            }
            if (other.teamId === oldBaseTeamId && other.status === 'return_available' && selectedBaseTeamId !== oldBaseTeamId) {
              idsToRemove.push(other.id);
              continue;
            }
            batchMap.set(other.id, {
              ...other,
              ...editGenderPatch,
              ...injuredPatch,
              name: newPlayerName,
              alias: newPlayerAlias.trim() || other.alias,
              idFcf: finalIdFcf || other.idFcf,
              photoUrl: finalPhotoUrl,
              status: 'loan_available',
              manuallyDropped: false,
              originalTeamId: selectedBaseTeamId,
              seasonalTeamId: undefined,
              destinationTeamId: undefined,
            });
          }

          for (const rid of idsToRemove) {
            await removeData('players', rid);
          }
          await saveAllData('players', Array.from(batchMap.values()));

          if (selectedBaseTeamId !== oldBaseTeamId || playerToUpdate.status !== targetBaseStatus) {
            const newTeamLabel = teams.find(tm => tm.id === selectedBaseTeamId)?.name || 'equipo';
            setToast({
              message: `Ficha actualizada en ${newTeamLabel}`,
              type: 'success'
            });
            setTimeout(() => setToast(null), 3000);
          }
        }
      }
      setIsEditingPlayer(null);
      setNewPlayerOriginalTeamId(undefined);
      setNewPlayerDestinationTeamId(undefined);
      setNewPlayerSporadicOriginTeamId(undefined);
      setLinkedPlayerStatuses({});
    } else {
      const originTeamId = newPlayerOriginalTeamId || newPlayerTeamId || isAddingPlayer!;
      const originTeamObj = teams.find(tm => tm.id === originTeamId);
      const addGenderChanged = newPlayerGender !== (isFemaleTeam(originTeamObj, competitions) ? 'F' : 'M');
      const addGenderPatch: Partial<Player> = (addGenderChanged || newPlayerGender === 'F')
        ? { gender: newPlayerGender, isFemenino: newPlayerGender === 'F' }
        : {};
      const effectiveAddStatus: PlayerStatus = newPlayerStatus === 'injured' ? 'squad' : newPlayerStatus;
      const isActiveLoanAdd = effectiveAddStatus === 'loan_season' || effectiveAddStatus === 'loan_temporary';

      if (isActiveLoanAdd) {
        const destTeamId = newPlayerDestinationTeamId || '';
        if (!destTeamId || destTeamId === originTeamId) {
          setToast({
            message: 'Selecciona un equipo destino distinto al equipo de origen para realizar la cesión.',
            type: 'error'
          });
          setIsSubmittingPlayer(false);
          return;
        }
        const destTeamObj = teams.find(tm => tm.id === destTeamId);
        const candidateForCheck = { name: newPlayerName, gender: newPlayerGender, isFemenino: newPlayerGender === 'F' } as Player;
        const check = validateLoanEligibility(originTeamObj, destTeamObj, competitions, clubProfile, candidateForCheck, matchesForLists);
        if (!check.allowed) {
          setToast({
            message: check.reason || 'Cesión no permitida según la normativa FCF (misma temporada, categoría igual o superior y sin jugadores masculinos en equipos femeninos).',
            type: 'error'
          });
          setIsSubmittingPlayer(false);
          return;
        }

        const finalIdFcf = resolveValidFcfId(newPlayerIdFcf.trim(), newPlayerName);
        const clampedStrength = Math.max(0, Math.min(10, typeof newPlayerStrength === 'number' ? newPlayerStrength : 5));
        const originBaseId = 'p_' + Math.random().toString(36).substr(2, 9);
        const destId = 'p_' + Math.random().toString(36).substr(2, 9);

        const originRec: Player = {
          id: originBaseId,
          teamId: originTeamId,
          name: newPlayerName,
          idFcf: finalIdFcf,
          alias: newPlayerAlias.trim() || undefined,
          number: newPlayerNumber,
          position: newPlayerPosition,
          secondaryPosition: newPlayerSecondaryPosition || undefined,
          side: newPlayerPosition === 'ALA' ? newPlayerSide : undefined,
          photoUrl: playerPhoto || '',
          stats: { goals: 0, assists: 0, yellowCards: 0, redCards: 0, fouls: 0, minutesPlayed: 0, matchesPlayed: 0 },
          isCaptain: newPlayerIsCaptain,
          strength: clampedStrength,
          manuallyDropped: false,
          status: 'return_available',
          isInjured: newPlayerIsInjured,
          originalTeamId: originTeamId,
          ...addGenderPatch,
          userId: 'offline'
        };
        const destRec: Player = {
          ...originRec,
          id: destId,
          teamId: destTeamId,
          status: effectiveAddStatus,
          originalTeamId: originTeamId,
          seasonalTeamId: effectiveAddStatus === 'loan_season' ? destTeamId : undefined,
        };
        await saveAllData('players', [originRec, destRec]);
      } else {
        const duplicateExisting = players.find(p =>
          p.teamId === originTeamId &&
          arePlayersMatchingByNameAndSurname(p, { name: newPlayerName })
        );
        if (duplicateExisting) {
          setToast({
            message: `Aviso: Ya existe "${duplicateExisting.name}" (#${duplicateExisting.number || (duplicateExisting as any).dorsal || '-'}) en este equipo.`,
            type: 'info'
          });
        }

        const assignedId = Math.random().toString(36).substr(2, 9);
        const finalIdFcf = resolveValidFcfId(newPlayerIdFcf.trim(), newPlayerName);
        const isAddDropped = effectiveAddStatus === 'dropped';
        const newPlayer: Player = {
          id: assignedId,
          teamId: originTeamId,
          name: newPlayerName,
          idFcf: finalIdFcf,
          alias: newPlayerAlias.trim() || undefined,
          number: newPlayerNumber,
          position: newPlayerPosition,
          secondaryPosition: newPlayerSecondaryPosition || undefined,
          side: newPlayerPosition === 'ALA' ? newPlayerSide : undefined,
          photoUrl: playerPhoto || '',
          stats: { goals: 0, assists: 0, yellowCards: 0, redCards: 0, fouls: 0, minutesPlayed: 0, matchesPlayed: 0 },
          isCaptain: newPlayerIsCaptain,
          strength: Math.max(0, Math.min(10, typeof newPlayerStrength === 'number' ? newPlayerStrength : 5)),
          manuallyDropped: isAddDropped,
          status: effectiveAddStatus,
          isInjured: isAddDropped ? false : newPlayerIsInjured,
          ...addGenderPatch,
          userId: 'offline'
        };
        if (isAddDropped) {
          const originSeason = originTeamObj ? resolveTeamSeason(originTeamObj, competitions, matchesForLists) : '';
          const addHasRealFcf = Boolean(finalIdFcf && !finalIdFcf.startsWith('FCF-'));
          const addBatch: Player[] = [newPlayer];
          for (const sib of latestAllPlayers) {
            if (sib.id === newPlayer.id || sib.id.startsWith('origin_virtual_')) continue;
            const sibFcf = (sib.idFcf || '').trim();
            const sameRealFcf = addHasRealFcf && Boolean(sibFcf && !sibFcf.startsWith('FCF-') && sibFcf === finalIdFcf);
            if (!sameRealFcf && !arePlayersMatchingByNameAndSurname(newPlayer, sib)) continue;
            const sibTeam = teams.find(tm => tm.id === sib.teamId);
            if (originSeason && sibTeam && resolveTeamSeason(sibTeam, competitions, matchesForLists) !== originSeason) {
              continue;
            }
            addBatch.push({
              ...sib,
              status: 'dropped',
              manuallyDropped: true,
              isInjured: false,
              seasonalTeamId: undefined,
              destinationTeamId: undefined,
            });
          }
          await saveAllData('players', addBatch);
        } else {
          await saveData('players', newPlayer.id, newPlayer);
        }
      }
    }

    shouldCloseModal = true;
    setNewPlayerName('');
    setNewPlayerAlias('');
    setNewPlayerNumber(1);
    setNewPlayerSecondaryPosition(undefined);
    setNewPlayerIsCaptain(false);
    setNewPlayerIsInjured(false);
    setNewPlayerStrength(5);
    setPlayerPhoto(null);
  } catch (error: any) {
    console.error('Error saving player:', error);
  } finally {
    setIsSubmittingPlayer(false);
    if (shouldCloseModal) {
      setIsAddingPlayer(null);
      setIsEditingPlayer(null);
      setNewPlayerOriginalTeamId(undefined);
      setNewPlayerDestinationTeamId(undefined);
      setNewPlayerSporadicOriginTeamId(undefined);
    }
  }
}

export async function executeUpdatePlayerStrength(
  params: TeamPlayerCrudParams,
  playerId: string,
  strength: number
) {
  const { players, saveData } = params;
  const target = players.find(p => p.id === playerId);
  if (!target) return;
  const clamped = Math.max(0, Math.min(10, Math.round(strength)));
  const updated = { ...target, strength: clamped };
  await saveData('players', playerId, updated);
}

export async function executeUpdatePlayerSecondaryPosition(
  params: TeamPlayerCrudParams,
  playerId: string,
  secondaryPosition?: PlayerPosition
) {
  const { players, saveData } = params;
  const target = players.find(p => p.id === playerId);
  if (!target) return;
  const updated = { ...target, secondaryPosition };
  await saveData('players', playerId, updated);
}

export async function executeResetPlayerStats(params: TeamPlayerCrudParams) {
  const { history, players, teams, setPlayers, setConfirmation, setToast, t } = params;
  setConfirmation({
    isOpen: true,
    title: t('resetStats'),
    message: t('resetStatsConfirm'),
    type: 'danger',
    onConfirm: async () => {
      const globalStats = calculateGlobalStats(history, players, teams);

      const updatedPlayers = players.map(p => ({
        ...p,
        stats: globalStats[p.id] || { goals: 0, assists: 0, yellowCards: 0, redCards: 0, fouls: 0, minutesPlayed: 0, matchesPlayed: 0 }
      }));

      setPlayers(updatedPlayers);
      try {
        safeLocalStorage.removeItem('futsal_players');
        localDataService.saveAll('players', updatedPlayers).catch(e => console.error(e));
      } catch (e) {
        console.error('Error saving futsal_players to IndexedDB:', e);
      }
      setToast({ message: t('statsResetSuccess'), type: 'success' });
    }
  });
}
