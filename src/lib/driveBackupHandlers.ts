import React from 'react';
import { get, set } from 'idb-keyval';
import {
  Player,
  Team,
  Match,
  Competition,
  Formation,
  AppState,
  DeletedEntityIds,
  NavPosition,
  NavButtonPosition,
  NavIconScale,
  LiveViewLayout,
  ClubProfile,
  getTeamDisplayName,
} from '../types';
import { ToastType } from '../components/Toast';
import type { ImportPreviewData } from '../components/ImportMergeModal';
import { safeLocalStorage } from './storage';
import { localDataService } from '../services/localDataService';
import { googleSignIn, logout as googleLogout, getAccessToken, clearCalendarToken, GoogleAuthUser } from './firebase';
import { saveAppStateToDrive, getLatestBackupFromDrive, downloadFileFromDrive } from '../services/googleDriveService';
import { mergeAppState } from './syncUtils';
import { createCalendarEvent, buildMatchCalendarEvent, listCalendarEvents, deleteCalendarEvent, updateCalendarEvent } from './googleCalendar';
import { updatePWAIconCacheAndManifest } from './appIconUtils';
import type { Language } from '../translations';

export interface DriveBackupHandlerParams {
  history: Match[];
  match: Match | null;
  players: Player[];
  teams: Team[];
  competitions: Competition[];
  formations: Formation[];
  currentUser: string;
  eventIconSettings: Record<string, any>;
  navPosition: NavPosition;
  navButtonPosition: NavButtonPosition;
  navIconScale: NavIconScale;
  liveViewLayout: LiveViewLayout;
  pitchColor: any;
  pitchView: any;
  pitchRotationDefault: 0 | 90 | 180 | 270;
  pitchRotationAlternative: 0 | 90 | 180 | 270;
  lang: Language;
  clubProfile: ClubProfile | null;
  appIconId: string;
  customAppIcon: string | null;
  deletedEntityIds: DeletedEntityIds;
  driveFolderName: string;
  isDriveConnected: boolean;
  lastBackupDate: string | null;
  driveSyncRemoteData: any;
  importPreview: ImportPreviewData | null;
  importedFileName: string;
  setHistory: React.Dispatch<React.SetStateAction<Match[]>>;
  setMatch: React.Dispatch<React.SetStateAction<Match | null>>;
  setPlayers: React.Dispatch<React.SetStateAction<Player[]>>;
  setTeams: React.Dispatch<React.SetStateAction<Team[]>>;
  setCompetitions: React.Dispatch<React.SetStateAction<Competition[]>>;
  setFormations: React.Dispatch<React.SetStateAction<Formation[]>>;
  setCurrentUser: React.Dispatch<React.SetStateAction<string>>;
  setEventIconSettings: React.Dispatch<React.SetStateAction<Record<string, any>>>;
  setNavPosition: React.Dispatch<React.SetStateAction<NavPosition>>;
  setNavButtonPosition: React.Dispatch<React.SetStateAction<NavButtonPosition>>;
  setNavIconScale: React.Dispatch<React.SetStateAction<NavIconScale>>;
  setLiveViewLayout: React.Dispatch<React.SetStateAction<LiveViewLayout>>;
  setPitchColor: React.Dispatch<React.SetStateAction<any>>;
  setPitchView: React.Dispatch<React.SetStateAction<any>>;
  setPitchRotationDefault: React.Dispatch<React.SetStateAction<0 | 90 | 180 | 270>>;
  setPitchRotationAlternative: React.Dispatch<React.SetStateAction<0 | 90 | 180 | 270>>;
  setClubProfile: React.Dispatch<React.SetStateAction<ClubProfile | null>>;
  setAppIconId: React.Dispatch<React.SetStateAction<string>>;
  setCustomAppIcon: React.Dispatch<React.SetStateAction<string | null>>;
  setDeletedEntityIds: React.Dispatch<React.SetStateAction<DeletedEntityIds>>;
  setIsDriveConnected: React.Dispatch<React.SetStateAction<boolean>>;
  setDriveUser: React.Dispatch<React.SetStateAction<GoogleAuthUser | null>>;
  setLastBackupDate: React.Dispatch<React.SetStateAction<string | null>>;
  setDriveSyncRemoteData: React.Dispatch<React.SetStateAction<any>>;
  setIsDriveSyncDecisionOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setIsDriveSyncProcessing: React.Dispatch<React.SetStateAction<boolean>>;
  setHasPreSyncBackup: React.Dispatch<React.SetStateAction<boolean>>;
  setIsDriveModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setIsCalendarSyncModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setImportPreview: React.Dispatch<React.SetStateAction<ImportPreviewData | null>>;
  setImportedFileName: React.Dispatch<React.SetStateAction<string>>;
  setIsImportMergeModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setToast: (toast: { message: string; type: ToastType } | null) => void;
  setConfirmation: React.Dispatch<React.SetStateAction<any>>;
  t: (key: any) => string;
}

export const executeDriveLogin = async (params: DriveBackupHandlerParams) => {
  const { history, match, players, teams, competitions, formations, currentUser, eventIconSettings, navPosition, navButtonPosition, navIconScale, liveViewLayout, pitchColor, pitchView, pitchRotationDefault, pitchRotationAlternative, lang, clubProfile, appIconId, customAppIcon, deletedEntityIds, driveFolderName, isDriveConnected, lastBackupDate, driveSyncRemoteData, importPreview, importedFileName, setHistory, setMatch, setPlayers, setTeams, setCompetitions, setFormations, setCurrentUser, setEventIconSettings, setNavPosition, setNavButtonPosition, setNavIconScale, setLiveViewLayout, setPitchColor, setPitchView, setPitchRotationDefault, setPitchRotationAlternative, setClubProfile, setAppIconId, setCustomAppIcon, setDeletedEntityIds, setIsDriveConnected, setDriveUser, setLastBackupDate, setDriveSyncRemoteData, setIsDriveSyncDecisionOpen, setIsDriveSyncProcessing, setHasPreSyncBackup, setIsDriveModalOpen, setIsCalendarSyncModalOpen, setImportPreview, setImportedFileName, setIsImportMergeModalOpen, setToast, setConfirmation, t } = params;
  try {
    const result = await googleSignIn('drive');
    if (result) {
      setDriveUser(result.user);
      setIsDriveConnected(true);
      setToast({ message: 'Conectado a Google Drive', type: 'success' });
    }
  } catch (error: any) {
    console.error('Drive login error:', error);
    const code = error?.message || '';
    if (code === 'OAUTH_ACCESS_DENIED') {
      setToast({
        message: 'Acceso 403 bloqueado por Google: revisa Usuarios de prueba / estado de publicación en Google Cloud Console.',
        type: 'error'
      });
    } else if (code === 'GIS_POPUP_CLOSED') {
      setToast({ message: 'Inicio de sesión cancelado.', type: 'info' });
    } else if (code === 'GIS_POPUP_BLOCKED') {
      setToast({
        message: 'El navegador bloqueó la ventana de Google. Permite ventanas emergentes e inténtalo de nuevo.',
        type: 'error'
      });
    } else if (code === 'GIS_ORIGIN_MISMATCH') {
      setToast({
        message: 'URL no autorizada en Google Cloud (origin_mismatch).',
        type: 'error'
      });
    } else if (code === 'GIS_SCRIPT_UNAVAILABLE') {
      setToast({
        message: 'No se pudo cargar Google Sign-In. Comprueba tu conexión o bloqueadores.',
        type: 'error'
      });
    } else {
      setToast({ message: 'Error al conectar con Google Drive', type: 'error' });
    }
  }
};

export const executeDriveLogout = async (params: DriveBackupHandlerParams) => {
  const { history, match, players, teams, competitions, formations, currentUser, eventIconSettings, navPosition, navButtonPosition, navIconScale, liveViewLayout, pitchColor, pitchView, pitchRotationDefault, pitchRotationAlternative, lang, clubProfile, appIconId, customAppIcon, deletedEntityIds, driveFolderName, isDriveConnected, lastBackupDate, driveSyncRemoteData, importPreview, importedFileName, setHistory, setMatch, setPlayers, setTeams, setCompetitions, setFormations, setCurrentUser, setEventIconSettings, setNavPosition, setNavButtonPosition, setNavIconScale, setLiveViewLayout, setPitchColor, setPitchView, setPitchRotationDefault, setPitchRotationAlternative, setClubProfile, setAppIconId, setCustomAppIcon, setDeletedEntityIds, setIsDriveConnected, setDriveUser, setLastBackupDate, setDriveSyncRemoteData, setIsDriveSyncDecisionOpen, setIsDriveSyncProcessing, setHasPreSyncBackup, setIsDriveModalOpen, setIsCalendarSyncModalOpen, setImportPreview, setImportedFileName, setIsImportMergeModalOpen, setToast, setConfirmation, t } = params;
  try {
    await googleLogout();
    setDriveUser(null);
    setIsDriveConnected(false);
    setToast({ message: 'Sesión de Google Drive cerrada', type: 'success' });
  } catch (error: any) {
    console.error('Drive logout error:', error);
  }
};

export const executeRestorePreSyncBackup = async (params: DriveBackupHandlerParams) => {
  const { history, match, players, teams, competitions, formations, currentUser, eventIconSettings, navPosition, navButtonPosition, navIconScale, liveViewLayout, pitchColor, pitchView, pitchRotationDefault, pitchRotationAlternative, lang, clubProfile, appIconId, customAppIcon, deletedEntityIds, driveFolderName, isDriveConnected, lastBackupDate, driveSyncRemoteData, importPreview, importedFileName, setHistory, setMatch, setPlayers, setTeams, setCompetitions, setFormations, setCurrentUser, setEventIconSettings, setNavPosition, setNavButtonPosition, setNavIconScale, setLiveViewLayout, setPitchColor, setPitchView, setPitchRotationDefault, setPitchRotationAlternative, setClubProfile, setAppIconId, setCustomAppIcon, setDeletedEntityIds, setIsDriveConnected, setDriveUser, setLastBackupDate, setDriveSyncRemoteData, setIsDriveSyncDecisionOpen, setIsDriveSyncProcessing, setHasPreSyncBackup, setIsDriveModalOpen, setIsCalendarSyncModalOpen, setImportPreview, setImportedFileName, setIsImportMergeModalOpen, setToast, setConfirmation, t } = params;
  try {
    const backup = await get('futsal_pre_sync_emergency_backup');
    if (!backup) {
      setToast({ message: 'No hay copia de seguridad previa para restaurar', type: 'error' });
      return;
    }

    setConfirmation({
      isOpen: true,
      title: 'Restaurar copia de seguridad previa',
      message: `¿Deseas restaurar la copia de seguridad guardada automáticamente antes de la última sincronización (${new Date(backup.timestamp).toLocaleString()})? Esto restaurará ${backup.matches?.length || 0} partidos y ${backup.competitions?.length || 0} competiciones.`,
      type: 'warning',
      confirmText: 'Restaurar',
      cancelText: 'Cancelar',
      onConfirm: async () => {
        await localDataService.clear('teams');
        await localDataService.clear('players');
        await localDataService.clear('matches');
        await localDataService.clear('formations');
        await localDataService.clear('competitions');

        if (Array.isArray(backup.teams)) {
          await localDataService.saveAll('teams', backup.teams);
          setTeams(backup.teams);
        }
        if (Array.isArray(backup.players)) {
          await localDataService.saveAll('players', backup.players);
          setPlayers(backup.players);
        }
        if (Array.isArray(backup.matches)) {
          await localDataService.saveAll('matches', backup.matches);
          const historyMatches = backup.matches.filter((m: Match) => !['LIVE', 'PAUSED', 'TIMEOUT'].includes(m.status));
          const liveMatch = backup.matches.find((m: Match) => ['LIVE', 'PAUSED', 'TIMEOUT'].includes(m.status));
          setHistory(historyMatches);
          if (liveMatch) setMatch(liveMatch);
          else setMatch(null);
        }
        if (Array.isArray(backup.competitions)) {
          await localDataService.saveAll('competitions', backup.competitions);
          setCompetitions(backup.competitions);
        }
        if (Array.isArray(backup.formations)) {
          await localDataService.saveAll('formations', backup.formations);
          setFormations(backup.formations);
        }

        setToast({ message: 'Copia previa restaurada con éxito', type: 'success' });
      }
    });
  } catch (e) {
    console.error('Error restoring pre-sync backup:', e);
    setToast({ message: 'Error al restaurar copia previa', type: 'error' });
  }
};

export const executeSyncFromDrive = async (params: DriveBackupHandlerParams) => {
  const { history, match, players, teams, competitions, formations, currentUser, eventIconSettings, navPosition, navButtonPosition, navIconScale, liveViewLayout, pitchColor, pitchView, pitchRotationDefault, pitchRotationAlternative, lang, clubProfile, appIconId, customAppIcon, deletedEntityIds, driveFolderName, isDriveConnected, lastBackupDate, driveSyncRemoteData, importPreview, importedFileName, setHistory, setMatch, setPlayers, setTeams, setCompetitions, setFormations, setCurrentUser, setEventIconSettings, setNavPosition, setNavButtonPosition, setNavIconScale, setLiveViewLayout, setPitchColor, setPitchView, setPitchRotationDefault, setPitchRotationAlternative, setClubProfile, setAppIconId, setCustomAppIcon, setDeletedEntityIds, setIsDriveConnected, setDriveUser, setLastBackupDate, setDriveSyncRemoteData, setIsDriveSyncDecisionOpen, setIsDriveSyncProcessing, setHasPreSyncBackup, setIsDriveModalOpen, setIsCalendarSyncModalOpen, setImportPreview, setImportedFileName, setIsImportMergeModalOpen, setToast, setConfirmation, t } = params;
  try {
    setToast({ message: 'Comprobando datos en Google Drive...', type: 'info' });
    const remoteData = await getLatestBackupFromDrive(driveFolderName);

    if (!remoteData) {
      // No backup found in Drive yet: prompt to upload current state as initial backup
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

      setConfirmation({
        isOpen: true,
        title: 'Sin copias en Google Drive',
        message: 'No se ha encontrado ninguna copia de seguridad en Google Drive. ¿Deseas subir los datos actuales de este dispositivo a Google Drive como copia inicial?',
        type: 'info',
        confirmText: 'Subir a Drive',
        cancelText: 'Cancelar',
        onConfirm: async () => {
          const localState: AppState = {
            teams,
            players,
            matches: currentAllMatches,
            competitions,
            history: currentAllMatches,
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
          };
          (localState as any).formations = formations;
          const driveSaved = await saveAppStateToDrive(localState, driveFolderName);
          if (driveSaved) {
            setLastBackupDate(now);
            try {
              safeLocalStorage.setItem('futsal_last_backup', now);
            } catch (e) {}
            setToast({ message: 'Copia inicial subida a Google Drive con éxito', type: 'success' });
          } else {
            setToast({ message: 'No se pudo guardar la copia en Drive', type: 'error' });
          }
        }
      });
      return;
    }

    // Existing backup found in Google Drive: open full-screen decision modal
    setDriveSyncRemoteData(remoteData);
    setIsDriveSyncDecisionOpen(true);
  } catch (error: any) {
    if (error.message === 'BROWSER_LIMITATION') {
      console.warn('Drive sync skipped: Browser limitation (iframe)');
      setToast({ message: 'Abre la app en una pestaña nueva para usar Google Drive', type: 'error' });
    } else if (error.message === 'TOKEN_EXPIRED') {
      setIsDriveConnected(false);
      setDriveUser(null);
      setToast({ message: 'Sesión caducada. Vuelve a conectar Google Drive', type: 'error' });
    } else {
      console.error('Drive sync error:', error);
      setToast({ message: 'Error al comprobar datos en Google Drive', type: 'error' });
    }
  }
};

export const executeApplyDriveSyncAction = async (params: DriveBackupHandlerParams, action: 'upload' | 'download' | 'merge') => {
  const { history, match, players, teams, competitions, formations, currentUser, eventIconSettings, navPosition, navButtonPosition, navIconScale, liveViewLayout, pitchColor, pitchView, pitchRotationDefault, pitchRotationAlternative, lang, clubProfile, appIconId, customAppIcon, deletedEntityIds, driveFolderName, isDriveConnected, lastBackupDate, driveSyncRemoteData, importPreview, importedFileName, setHistory, setMatch, setPlayers, setTeams, setCompetitions, setFormations, setCurrentUser, setEventIconSettings, setNavPosition, setNavButtonPosition, setNavIconScale, setLiveViewLayout, setPitchColor, setPitchView, setPitchRotationDefault, setPitchRotationAlternative, setClubProfile, setAppIconId, setCustomAppIcon, setDeletedEntityIds, setIsDriveConnected, setDriveUser, setLastBackupDate, setDriveSyncRemoteData, setIsDriveSyncDecisionOpen, setIsDriveSyncProcessing, setHasPreSyncBackup, setIsDriveModalOpen, setIsCalendarSyncModalOpen, setImportPreview, setImportedFileName, setIsImportMergeModalOpen, setToast, setConfirmation, t } = params;
  if (!driveSyncRemoteData && action !== 'upload') return;
  setIsDriveSyncProcessing(true);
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

    const localState: AppState = {
      teams,
      players,
      matches: currentAllMatches,
      competitions,
      history: currentAllMatches,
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
    };
    (localState as any).formations = formations;

    // Always create emergency snapshot before applying any sync action
    if (currentAllMatches.length > 0 || competitions.length > 0 || teams.length > 0) {
      await set('futsal_pre_sync_emergency_backup', {
        timestamp: now,
        teams,
        players,
        matches: currentAllMatches,
        competitions,
        formations,
        deletedEntityIds,
        settings: localState.settings,
        user: currentUser
      });
      setHasPreSyncBackup(true);
    }

    if (action === 'upload') {
      // Option 1: Overwrite Google Drive with Local State
      setToast({ message: 'Subiendo copia local a Google Drive...', type: 'info' });
      const driveSaved = await saveAppStateToDrive(localState, driveFolderName);
      if (driveSaved) {
        setLastBackupDate(now);
        try {
          safeLocalStorage.setItem('futsal_last_backup', now);
        } catch (e) {}
        setToast({ message: 'Copia local subida con éxito. Google Drive ha sido actualizado.', type: 'success' });
        setIsDriveSyncDecisionOpen(false);
        setDriveSyncRemoteData(null);
      } else {
        setToast({ message: 'Error al subir la copia a Drive', type: 'error' });
      }
    } else if (action === 'download') {
      // Option 2: Overwrite Local with Google Drive Copy
      setToast({ message: 'Descargando y aplicando copia de Google Drive...', type: 'info' });
      const remoteData = driveSyncRemoteData;

      await localDataService.clear('teams');
      await localDataService.clear('players');
      await localDataService.clear('matches');
      await localDataService.clear('formations');
      await localDataService.clear('competitions');

      const remoteTeams = Array.isArray(remoteData.teams) ? remoteData.teams : [];
      const remotePlayers = Array.isArray(remoteData.players) ? remoteData.players : [];
      const remoteMatches = Array.isArray(remoteData.matches) ? remoteData.matches : (Array.isArray(remoteData.history) ? remoteData.history : []);
      const remoteCompetitions = Array.isArray(remoteData.competitions) ? remoteData.competitions : [];
      const remoteFormations = Array.isArray(remoteData.formations) ? remoteData.formations : [];

      if (remoteTeams.length > 0) await localDataService.saveAll('teams', remoteTeams);
      if (remotePlayers.length > 0) await localDataService.saveAll('players', remotePlayers);
      if (remoteMatches.length > 0) await localDataService.saveAll('matches', remoteMatches);
      if (remoteCompetitions.length > 0) await localDataService.saveAll('competitions', remoteCompetitions);
      if (remoteFormations.length > 0) await localDataService.saveAll('formations', remoteFormations);

      if (remoteData.deletedEntityIds) {
        setDeletedEntityIds(remoteData.deletedEntityIds);
        try {
          safeLocalStorage.setItem('futsal_deleted_entity_ids', JSON.stringify(remoteData.deletedEntityIds));
        } catch (e) {}
      }

      setTeams(remoteTeams);
      setPlayers(remotePlayers);
      setCompetitions(remoteCompetitions);
      setFormations(remoteFormations);

      const historyMatches = remoteMatches.filter((m: Match) => !['LIVE', 'PAUSED', 'TIMEOUT'].includes(m.status));
      const liveMatch = remoteMatches.find((m: Match) => ['LIVE', 'PAUSED', 'TIMEOUT'].includes(m.status));
      setHistory(historyMatches);
      if (liveMatch) setMatch(liveMatch);
      else setMatch(null);

      const newDate = remoteData._driveModifiedTime || remoteData.settings?.lastBackupDate || now;
      setLastBackupDate(newDate);
      try {
        safeLocalStorage.setItem('futsal_last_backup', newDate);
      } catch (e) {}

      setToast({
        message: `Copia de Google Drive aplicada: ${remoteTeams.length} equipos, ${remotePlayers.length} jugadores y ${remoteMatches.length} partidos cargados.`,
        type: 'success'
      });
      setIsDriveSyncDecisionOpen(false);
      setDriveSyncRemoteData(null);
    } else if (action === 'merge') {
      // Option 3: Intelligent Merge with strict player deduplication
      setToast({ message: 'Fusionando datos inteligentemente sin duplicados...', type: 'info' });
      const { mergedState, stats } = mergeAppState(localState, driveSyncRemoteData);

      if (mergedState.deletedEntityIds) {
        setDeletedEntityIds(mergedState.deletedEntityIds);
        try {
          safeLocalStorage.setItem('futsal_deleted_entity_ids', JSON.stringify(mergedState.deletedEntityIds));
        } catch (e) {}
      }

      // Persist merged state to IndexedDB
      await localDataService.clear('teams');
      await localDataService.clear('players');
      await localDataService.clear('matches');
      await localDataService.clear('formations');
      await localDataService.clear('competitions');

      if (mergedState.teams.length > 0) await localDataService.saveAll('teams', mergedState.teams);
      if (mergedState.players.length > 0) await localDataService.saveAll('players', mergedState.players);
      if (mergedState.matches.length > 0) await localDataService.saveAll('matches', mergedState.matches);
      if (mergedState.competitions.length > 0) await localDataService.saveAll('competitions', mergedState.competitions);
      const mFormations = (mergedState as any).formations || [];
      if (mFormations.length > 0) await localDataService.saveAll('formations', mFormations);

      // Update state in memory
      setTeams(mergedState.teams);
      setPlayers(mergedState.players);
      setCompetitions(mergedState.competitions);
      setFormations(mFormations);

      const historyMatches = mergedState.matches.filter((m: Match) => !['LIVE', 'PAUSED', 'TIMEOUT'].includes(m.status));
      const liveMatch = mergedState.matches.find((m: Match) => ['LIVE', 'PAUSED', 'TIMEOUT'].includes(m.status));
      setHistory(historyMatches);
      if (liveMatch) setMatch(liveMatch);

      // Immediately write back complete merged state to Drive
      const driveSaved = await saveAppStateToDrive(mergedState, driveFolderName);
      if (driveSaved) {
        setLastBackupDate(now);
        try {
          safeLocalStorage.setItem('futsal_last_backup', now);
        } catch (e) {}
      }
      const summaryText = `Fusión completada con éxito: ${mergedState.players.length} jugadores unificados sin duplicados, ${mergedState.matches.length} partidos y ${mergedState.competitions.length} competiciones guardados.`;
      setToast({ message: summaryText, type: 'success' });
      setIsDriveSyncDecisionOpen(false);
      setDriveSyncRemoteData(null);
    }
  } catch (error: any) {
    if (error.message === 'BROWSER_LIMITATION') {
      console.warn('Drive sync skipped: Browser limitation (iframe)');
      setToast({ message: 'Abre la app en una pestaña nueva para usar Google Drive', type: 'error' });
    } else if (error.message === 'TOKEN_EXPIRED') {
      setIsDriveConnected(false);
      setDriveUser(null);
      setToast({ message: 'Sesión caducada. Vuelve a conectar Google Drive', type: 'error' });
    } else {
      console.error('Drive sync action error:', error);
      setToast({ message: 'Error durante la sincronización con Google Drive', type: 'error' });
    }
  } finally {
    setIsDriveSyncProcessing(false);
  }
};

export const executeImportFileFromDrive = async (params: DriveBackupHandlerParams, fileId: string) => {
  const { history, match, players, teams, competitions, formations, currentUser, eventIconSettings, navPosition, navButtonPosition, navIconScale, liveViewLayout, pitchColor, pitchView, pitchRotationDefault, pitchRotationAlternative, lang, clubProfile, appIconId, customAppIcon, deletedEntityIds, driveFolderName, isDriveConnected, lastBackupDate, driveSyncRemoteData, importPreview, importedFileName, setHistory, setMatch, setPlayers, setTeams, setCompetitions, setFormations, setCurrentUser, setEventIconSettings, setNavPosition, setNavButtonPosition, setNavIconScale, setLiveViewLayout, setPitchColor, setPitchView, setPitchRotationDefault, setPitchRotationAlternative, setClubProfile, setAppIconId, setCustomAppIcon, setDeletedEntityIds, setIsDriveConnected, setDriveUser, setLastBackupDate, setDriveSyncRemoteData, setIsDriveSyncDecisionOpen, setIsDriveSyncProcessing, setHasPreSyncBackup, setIsDriveModalOpen, setIsCalendarSyncModalOpen, setImportPreview, setImportedFileName, setIsImportMergeModalOpen, setToast, setConfirmation, t } = params;
  try {
    const data = await downloadFileFromDrive(fileId);
    if (data) {
      const currentAllMatches = match ? [match, ...history.filter(m => m.id !== match.id)] : history;
      const now = new Date().toISOString();
      if (currentAllMatches.length > 0 || competitions.length > 0 || teams.length > 0) {
        await set('futsal_pre_sync_emergency_backup', {
          timestamp: now,
          teams,
          players,
          matches: currentAllMatches,
          competitions,
          formations,
          settings: { lang, customFlags: await get('custom_flags') },
          user: currentUser
        });
        setHasPreSyncBackup(true);
      }

      const localState: AppState = {
        teams,
        players,
        matches: currentAllMatches,
        competitions,
        history: currentAllMatches,
        deletedEntityIds,
        settings: { lang, lastBackupDate: now },
        user: currentUser
      };
      (localState as any).formations = formations;

      const { mergedState, stats } = mergeAppState(localState, data);

      if (mergedState.deletedEntityIds) {
        setDeletedEntityIds(mergedState.deletedEntityIds);
        try {
          safeLocalStorage.setItem('futsal_deleted_entity_ids', JSON.stringify(mergedState.deletedEntityIds));
        } catch (e) {}
      }

      await localDataService.clear('teams');
      await localDataService.clear('players');
      await localDataService.clear('matches');
      await localDataService.clear('formations');
      await localDataService.clear('competitions');

      if (mergedState.teams.length > 0) await localDataService.saveAll('teams', mergedState.teams);
      if (mergedState.players.length > 0) await localDataService.saveAll('players', mergedState.players);
      if (mergedState.matches.length > 0) await localDataService.saveAll('matches', mergedState.matches);
      if (mergedState.competitions.length > 0) await localDataService.saveAll('competitions', mergedState.competitions);
      const mFormations = (mergedState as any).formations || [];
      if (mFormations.length > 0) await localDataService.saveAll('formations', mFormations);

      setTeams(mergedState.teams);
      setPlayers(mergedState.players);
      setCompetitions(mergedState.competitions);
      setFormations(mFormations);

      const historyMatches = mergedState.matches.filter((m: Match) => !['LIVE', 'PAUSED', 'TIMEOUT'].includes(m.status));
      const liveMatch = mergedState.matches.find((m: Match) => ['LIVE', 'PAUSED', 'TIMEOUT'].includes(m.status));
      setHistory(historyMatches);
      if (liveMatch) setMatch(liveMatch);

      setIsDriveModalOpen(false);
      setToast({ 
        message: `Copia de Drive combinada: ${mergedState.matches.length} partidos y ${mergedState.competitions.length} competiciones disponibles`, 
        type: 'success' 
      });
    }
  } catch (error: any) {
    if (error.message === 'BROWSER_LIMITATION') {
      console.warn('Drive import skipped: Browser limitation (iframe)');
      setToast({ message: 'Abre la app en una pestaña nueva para usar Google Drive', type: 'error' });
    } else if (error.message === 'TOKEN_EXPIRED') {
      setIsDriveConnected(false);
      setDriveUser(null);
      setToast({ message: 'Sesión caducada. Vuelve a conectar Google Drive', type: 'error' });
    } else {
      console.error('Error importing file from drive:', error);
      setToast({ message: 'Error al importar desde Drive', type: 'error' });
    }
  }
};

export const executeDownloadFileFromDrive = async (params: DriveBackupHandlerParams, fileId: string, fileName: string) => {
  const { history, match, players, teams, competitions, formations, currentUser, eventIconSettings, navPosition, navButtonPosition, navIconScale, liveViewLayout, pitchColor, pitchView, pitchRotationDefault, pitchRotationAlternative, lang, clubProfile, appIconId, customAppIcon, deletedEntityIds, driveFolderName, isDriveConnected, lastBackupDate, driveSyncRemoteData, importPreview, importedFileName, setHistory, setMatch, setPlayers, setTeams, setCompetitions, setFormations, setCurrentUser, setEventIconSettings, setNavPosition, setNavButtonPosition, setNavIconScale, setLiveViewLayout, setPitchColor, setPitchView, setPitchRotationDefault, setPitchRotationAlternative, setClubProfile, setAppIconId, setCustomAppIcon, setDeletedEntityIds, setIsDriveConnected, setDriveUser, setLastBackupDate, setDriveSyncRemoteData, setIsDriveSyncDecisionOpen, setIsDriveSyncProcessing, setHasPreSyncBackup, setIsDriveModalOpen, setIsCalendarSyncModalOpen, setImportPreview, setImportedFileName, setIsImportMergeModalOpen, setToast, setConfirmation, t } = params;
  try {
    const data = await downloadFileFromDrive(fileId);
    if (data) {
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      setToast({ message: 'Archivo descargado de Drive', type: 'success' });
    }
  } catch (error) {
    console.error('Error downloading file from drive:', error);
    setToast({ message: 'Error al descargar desde Drive', type: 'error' });
  }
};

export const executeManualSyncToDrive = async (params: DriveBackupHandlerParams) => {
  const { history, match, players, teams, competitions, formations, currentUser, eventIconSettings, navPosition, navButtonPosition, navIconScale, liveViewLayout, pitchColor, pitchView, pitchRotationDefault, pitchRotationAlternative, lang, clubProfile, appIconId, customAppIcon, deletedEntityIds, driveFolderName, isDriveConnected, lastBackupDate, driveSyncRemoteData, importPreview, importedFileName, setHistory, setMatch, setPlayers, setTeams, setCompetitions, setFormations, setCurrentUser, setEventIconSettings, setNavPosition, setNavButtonPosition, setNavIconScale, setLiveViewLayout, setPitchColor, setPitchView, setPitchRotationDefault, setPitchRotationAlternative, setClubProfile, setAppIconId, setCustomAppIcon, setDeletedEntityIds, setIsDriveConnected, setDriveUser, setLastBackupDate, setDriveSyncRemoteData, setIsDriveSyncDecisionOpen, setIsDriveSyncProcessing, setHasPreSyncBackup, setIsDriveModalOpen, setIsCalendarSyncModalOpen, setImportPreview, setImportedFileName, setIsImportMergeModalOpen, setToast, setConfirmation, t } = params;
  if (!isDriveConnected) {
    setToast({ message: 'Conecta con Google Drive primero', type: 'error' });
    return;
  }

  try {
    setToast({ message: 'Sincronizando y guardando en Google Drive...', type: 'info' });
    
    const customFlags = await get('custom_flags') || (() => {
      try {
        const saved = localStorage.getItem('custom_flags');
        return saved ? JSON.parse(saved) : undefined;
      } catch (e) {
        return undefined;
      }
    })();

    const now = new Date().toISOString();
    const allMatches = match ? [match, ...history.filter(m => m.id !== match.id)] : history;

    const localState: AppState = {
      teams,
      players,
      matches: allMatches,
      history: allMatches,
      formations,
      competitions,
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
      version: '1.2.0',
      timestamp: now,
      user: currentUser
    };
    (localState as any).formations = formations;

    // Smart merge with Drive before saving to guarantee zero loss of remote or local matches
    const remoteData = await getLatestBackupFromDrive(driveFolderName);
    let dataToSave = localState;
    let summaryText = 'Copia guardada en Google Drive correctamente';

    if (remoteData) {
      const { mergedState, stats } = mergeAppState(localState, remoteData);
      dataToSave = mergedState;

      if (mergedState.deletedEntityIds) {
        setDeletedEntityIds(mergedState.deletedEntityIds);
        try {
          safeLocalStorage.setItem('futsal_deleted_entity_ids', JSON.stringify(mergedState.deletedEntityIds));
        } catch (e) {}
      }

      // Persist merged state locally to IndexedDB and memory
      if (mergedState.teams.length > 0) await localDataService.saveAll('teams', mergedState.teams);
      if (mergedState.players.length > 0) await localDataService.saveAll('players', mergedState.players);
      if (mergedState.matches.length > 0) await localDataService.saveAll('matches', mergedState.matches);
      if (mergedState.competitions.length > 0) await localDataService.saveAll('competitions', mergedState.competitions);
      const mFormations = (mergedState as any).formations || [];
      if (mFormations.length > 0) await localDataService.saveAll('formations', mFormations);

      setTeams(mergedState.teams);
      setPlayers(mergedState.players);
      setCompetitions(mergedState.competitions);
      setFormations(mFormations);

      const historyMatches = mergedState.matches.filter((m: Match) => !['LIVE', 'PAUSED', 'TIMEOUT'].includes(m.status));
      const liveMatch = mergedState.matches.find((m: Match) => ['LIVE', 'PAUSED', 'TIMEOUT'].includes(m.status));
      setHistory(historyMatches);
      if (liveMatch) setMatch(liveMatch);

      summaryText = stats.addedMatchesFromRemote > 0 || stats.addedCompetitionsFromRemote > 0
        ? `Guardado y sincronizado: +${stats.addedMatchesFromRemote} partidos y +${stats.addedCompetitionsFromRemote} competiciones combinados. Total: ${mergedState.matches.length} partidos.`
        : `Guardado en Drive: ${mergedState.matches.length} partidos y ${mergedState.competitions.length} competiciones sincronizados.`;
    }

    const driveSaved = await saveAppStateToDrive(dataToSave, driveFolderName);
    if (driveSaved) {
      setToast({ message: summaryText, type: 'success' });
      setLastBackupDate(now);
      try {
        safeLocalStorage.setItem('futsal_last_backup', now);
      } catch (e) {}
    } else {
      setToast({ message: 'No se pudo guardar en Google Drive', type: 'error' });
    }
  } catch (error: any) {
    console.error('Manual Drive sync error:', error);
    if (error.message === 'BROWSER_LIMITATION') {
      setToast({ message: 'Abre la app en una pestaña nueva para usar Google Drive', type: 'error' });
    } else {
      setToast({ message: 'Error al guardar en Drive', type: 'error' });
    }
  }
};

export const executeSyncCalendar = async (params: DriveBackupHandlerParams, selectedTeamIds: string[]) => {
  const { history, match, players, teams, competitions, formations, currentUser, eventIconSettings, navPosition, navButtonPosition, navIconScale, liveViewLayout, pitchColor, pitchView, pitchRotationDefault, pitchRotationAlternative, lang, clubProfile, appIconId, customAppIcon, deletedEntityIds, driveFolderName, isDriveConnected, lastBackupDate, driveSyncRemoteData, importPreview, importedFileName, setHistory, setMatch, setPlayers, setTeams, setCompetitions, setFormations, setCurrentUser, setEventIconSettings, setNavPosition, setNavButtonPosition, setNavIconScale, setLiveViewLayout, setPitchColor, setPitchView, setPitchRotationDefault, setPitchRotationAlternative, setClubProfile, setAppIconId, setCustomAppIcon, setDeletedEntityIds, setIsDriveConnected, setDriveUser, setLastBackupDate, setDriveSyncRemoteData, setIsDriveSyncDecisionOpen, setIsDriveSyncProcessing, setHasPreSyncBackup, setIsDriveModalOpen, setIsCalendarSyncModalOpen, setImportPreview, setImportedFileName, setIsImportMergeModalOpen, setToast, setConfirmation, t } = params;
  let token = getAccessToken('calendar');
  if (!token) {
    try {
      const authRes = await googleSignIn();
      if (authRes?.accessToken) {
        token = authRes.accessToken;
        setDriveUser(authRes.user);
        setIsDriveConnected(true);
      }
    } catch (err: any) {
      console.error('Error al iniciar sesión para Google Calendar:', err);
      const code = err?.message || '';
      if (code === 'OAUTH_ACCESS_DENIED') {
        setToast({
          message: 'Acceso 403 bloqueado por Google: revisa Usuarios de prueba / estado de publicación en Google Cloud Console.',
          type: 'error'
        });
        return;
      }
      if (code === 'GIS_POPUP_CLOSED') {
        setToast({ message: 'Inicio de sesión cancelado.', type: 'info' });
        return;
      }
      if (code === 'GIS_POPUP_BLOCKED') {
        setToast({
          message: 'El navegador bloqueó la ventana de Google. Permite ventanas emergentes e inténtalo de nuevo.',
          type: 'error'
        });
        return;
      }
      if (code === 'GIS_ORIGIN_MISMATCH') {
        setToast({
          message: 'URL no autorizada en Google Cloud (origin_mismatch).',
          type: 'error'
        });
        return;
      }
    }
  }

  if (!token) {
    setToast({ message: "Inicia sesión con Google para sincronizar con tu calendario.", type: 'info' });
    return;
  }

  setToast({ message: "Sincronizando con Google Calendar...", type: 'info' });

  // 1. Fetch existing events from primary calendar (last 1 month to next 1 year)
  const now = new Date();
  const oneMonthAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  const oneYearAhead = new Date(now.getTime() + 365 * 24 * 60 * 60 * 1000);

  let existingEvents: any[] = [];
  try {
    existingEvents = await listCalendarEvents(
      token,
      'primary',
      oneMonthAgo.toISOString(),
      oneYearAhead.toISOString()
    );
  } catch (calErr: any) {
    if (String(calErr?.message || '').includes('(401)')) {
      clearCalendarToken();
      setToast({ message: "Sesión de Google Calendar caducada. Pulsa sincronizar de nuevo.", type: 'error' });
      return;
    }
    throw calErr;
  }
  
  // Create a map for quick lookup: summary + startDateTime
  const existingEventsMap = new Map<string, string>();
  existingEvents.forEach(e => {
    if (e.summary && e.start?.dateTime) {
      existingEventsMap.set(`${e.summary}_${e.start.dateTime}`, e.id!);
    }
  });
  
  // 2. Identify and delete events belonging to teams that are no longer selected
  const selectedTeams = teams.filter(t => selectedTeamIds.includes(t.id));
  const selectedTeamNames = selectedTeams.map(t => getTeamDisplayName(t).toLowerCase());

  for (const event of existingEvents) {
    if (event.description && event.description.includes("Sincronizado automáticamente desde FutSal Coach.")) {
      // Check if event belongs to an unselected team
      const isFromSelectedTeam = selectedTeamNames.some(name => event.summary.toLowerCase().includes(name));
      if (!isFromSelectedTeam) {
        try {
          await deleteCalendarEvent(token, 'primary', event.id!);
        } catch (err) {
          console.error('Error deleting calendar event:', err);
        }
      }
    }
  }

  // 3. Sync selected teams
  const allMatches = match ? [match, ...(history || []).filter(m => m.id !== match.id)] : (history || []);

  const selectedIdentifiers = new Set<string>();
  selectedTeams.forEach(t => {
    if (t.id) selectedIdentifiers.add(t.id.toLowerCase());
    if (t.fcfTeamId) selectedIdentifiers.add(String(t.fcfTeamId).toLowerCase());
    if (t.codequipo) selectedIdentifiers.add(String(t.codequipo).toLowerCase());
    if ((t as any).fcfTeamCode) selectedIdentifiers.add(String((t as any).fcfTeamCode).toLowerCase());
  });

  const matchesToSync = allMatches.filter(m => {
    if (!m) return false;
    const aId = String(m.teamAId || '').toLowerCase();
    const bId = String(m.teamBId || '').toLowerCase();
    if (selectedIdentifiers.has(aId) || selectedIdentifiers.has(bId)) return true;
    const tA = teams.find(t => t.id === m.teamAId);
    const tB = teams.find(t => t.id === m.teamBId);
    if (tA && selectedTeamIds.includes(tA.id)) return true;
    if (tB && selectedTeamIds.includes(tB.id)) return true;
    return false;
  });

  if (matchesToSync.length === 0) {
    setToast({ 
      message: "Sincronización completada. No hay partidos nuevos para los equipos seleccionados.", 
      type: 'success' 
    });
    return;
  }

  let syncedCount = 0;
  let failedCount = 0;
  for (const m of matchesToSync) {
    try {
      const comp = competitions.find(c => c.id === m.competitionId);
      const event = buildMatchCalendarEvent(m, teams, comp?.name);
      
      const eventKey = `${event.summary}_${event.start.dateTime}`;
      const existingEventId = existingEventsMap.get(eventKey);

      if (existingEventId) {
        await updateCalendarEvent(token, 'primary', existingEventId, event);
      } else {
        await createCalendarEvent(token, 'primary', event);
      }
      syncedCount++;
    } catch (err) {
      console.error('Error sincronizando partido en Google Calendar:', m, err);
      failedCount++;
    }
  }

  setToast({
    message: `Sincronización finalizada. ${syncedCount} partidos sincronizados.${failedCount > 0 ? ` (${failedCount} errores)` : ''}`,
    type: 'success'
  });
};

export const executeDownloadBackup = async (params: DriveBackupHandlerParams, overrideMatch?: Match | null, isAuto: boolean = false) => {
  const { history, match, players, teams, competitions, formations, currentUser, eventIconSettings, navPosition, navButtonPosition, navIconScale, liveViewLayout, pitchColor, pitchView, pitchRotationDefault, pitchRotationAlternative, lang, clubProfile, appIconId, customAppIcon, deletedEntityIds, driveFolderName, isDriveConnected, lastBackupDate, driveSyncRemoteData, importPreview, importedFileName, setHistory, setMatch, setPlayers, setTeams, setCompetitions, setFormations, setCurrentUser, setEventIconSettings, setNavPosition, setNavButtonPosition, setNavIconScale, setLiveViewLayout, setPitchColor, setPitchView, setPitchRotationDefault, setPitchRotationAlternative, setClubProfile, setAppIconId, setCustomAppIcon, setDeletedEntityIds, setIsDriveConnected, setDriveUser, setLastBackupDate, setDriveSyncRemoteData, setIsDriveSyncDecisionOpen, setIsDriveSyncProcessing, setHasPreSyncBackup, setIsDriveModalOpen, setIsCalendarSyncModalOpen, setImportPreview, setImportedFileName, setIsImportMergeModalOpen, setToast, setConfirmation, t } = params;
  try {
    // Robust check: ensure overrideMatch is an actual Match or null, never an Event object
    const isMatchObject = overrideMatch && typeof overrideMatch === 'object' && 'id' in overrideMatch && !('nativeEvent' in overrideMatch) && !('target' in overrideMatch);
    const activeMatch = isMatchObject ? overrideMatch : (overrideMatch === null ? null : match);
    const allMatches = activeMatch ? [activeMatch, ...history.filter(m => m.id !== activeMatch.id)] : history;
    const customFlags = await get('custom_flags') || (() => {
      try {
        const saved = localStorage.getItem('custom_flags');
        return saved ? JSON.parse(saved) : undefined;
      } catch (e) {
        return undefined;
      }
    })();

    const now = new Date().toISOString();
    setLastBackupDate(now);
    try {
      localStorage.setItem('futsal_last_backup', now);
    } catch (e) {
      console.error('Error saving futsal_last_backup to localStorage:', e);
    }

    const data = {
      teams,
      players,
      matches: allMatches,
      history: allMatches,
      formations,
      competitions,
      clubProfile,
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
        clubProfile,
      },
      version: '1.2.0',
      timestamp: now,
      user: currentUser
    };
    
    // Only download to browser if Drive is NOT connected OR if it's a manual request (not isAuto)
    if (!isDriveConnected || !isAuto) {
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      const userPart = currentUser ? `-${currentUser.replace(/\s+/g, '_')}` : '';
      link.download = `FutSalApp${userPart}-${now.split('T')[0]}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    }

    // Also attempt to save to Google Drive if connected
    if (isDriveConnected) {
      try {
        const driveSaved = await saveAppStateToDrive(data, driveFolderName);
        if (driveSaved) {
          console.log('App state also saved to Google Drive');
        }
      } catch (driveError: any) {
        if (driveError.message === 'BROWSER_LIMITATION') {
          console.warn('Google Drive auto-save failed due to browser limitation (iframe)');
        } else {
          console.error('Error auto-saving to Google Drive:', driveError);
        }
      }
    }
  } catch (error) {
    console.error('Error downloading backup:', error);
    setToast({ message: t('downloadBackupError'), type: 'error' });
  }
};

export const executeShareBackupToDrive = async (params: DriveBackupHandlerParams) => {
  const { history, match, players, teams, competitions, formations, currentUser, eventIconSettings, navPosition, navButtonPosition, navIconScale, liveViewLayout, pitchColor, pitchView, pitchRotationDefault, pitchRotationAlternative, lang, clubProfile, appIconId, customAppIcon, deletedEntityIds, driveFolderName, isDriveConnected, lastBackupDate, driveSyncRemoteData, importPreview, importedFileName, setHistory, setMatch, setPlayers, setTeams, setCompetitions, setFormations, setCurrentUser, setEventIconSettings, setNavPosition, setNavButtonPosition, setNavIconScale, setLiveViewLayout, setPitchColor, setPitchView, setPitchRotationDefault, setPitchRotationAlternative, setClubProfile, setAppIconId, setCustomAppIcon, setDeletedEntityIds, setIsDriveConnected, setDriveUser, setLastBackupDate, setDriveSyncRemoteData, setIsDriveSyncDecisionOpen, setIsDriveSyncProcessing, setHasPreSyncBackup, setIsDriveModalOpen, setIsCalendarSyncModalOpen, setImportPreview, setImportedFileName, setIsImportMergeModalOpen, setToast, setConfirmation, t } = params;
  try {
    const allMatches = match ? [match, ...history.filter(m => m.id !== match.id)] : history;
    const customFlags = await get('custom_flags') || (() => {
      try {
        const saved = localStorage.getItem('custom_flags');
        return saved ? JSON.parse(saved) : undefined;
      } catch (e) {
        return undefined;
      }
    })();

    const now = new Date().toISOString();
    const data = {
      teams,
      players,
      matches: allMatches,
      history: allMatches,
      formations,
      competitions,
      deletedEntityIds,
      clubProfile,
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
        clubProfile,
      },
      version: '1.2.0',
      timestamp: now,
      user: currentUser
    };

    const jsonString = JSON.stringify(data, null, 2);
    const userPart = currentUser ? `-${currentUser.replace(/\s+/g, '_')}` : '';
    const fileName = `FutSalApp${userPart}-${now.split('T')[0]}.json`;
    const file = new File([jsonString], fileName, { type: 'application/json' });

    const updateBackupTimestamp = () => {
      setLastBackupDate(now);
      try {
        localStorage.setItem('futsal_last_backup', now);
      } catch (e) {
        console.error('Error saving futsal_last_backup to localStorage:', e);
      }
    };

    const triggerJsonDownload = () => {
      const blob = new Blob([jsonString], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    };

    const canShareFile =
      typeof navigator !== 'undefined' &&
      typeof navigator.share === 'function' &&
      (!navigator.canShare || navigator.canShare({ files: [file] }));

    if (canShareFile) {
      try {
        await navigator.share({
          files: [file],
          title: 'Copia de seguridad FutSalApp Pro',
          text: 'Guarda esta copia en Google Drive o compártela'
        });
        updateBackupTimestamp();
        setToast({ message: 'Copia lista para guardar en Drive o compartir.', type: 'success' });
        return;
      } catch (shareError: any) {
        if (shareError?.name === 'AbortError') {
          return;
        }
        console.warn('Web Share API failed for backup JSON, falling back to download:', shareError);
        triggerJsonDownload();
        updateBackupTimestamp();
        setToast({
          message: 'Compartir directo no disponible aquí. Se descargó el .json para subirlo a Drive.',
          type: 'info'
        });
        return;
      }
    }

    triggerJsonDownload();
    updateBackupTimestamp();
    setToast({
      message: 'Copia .json descargada. En móvil puedes usar «Guardar en Drive» desde el menú compartir.',
      type: 'info'
    });
  } catch (error) {
    console.error('Error sharing backup:', error);
    setToast({ message: t('downloadBackupError'), type: 'error' });
  }
};

export const executeImportBackup = async (params: DriveBackupHandlerParams, file: File) => {
  const { history, match, players, teams, competitions, formations, currentUser, eventIconSettings, navPosition, navButtonPosition, navIconScale, liveViewLayout, pitchColor, pitchView, pitchRotationDefault, pitchRotationAlternative, lang, clubProfile, appIconId, customAppIcon, deletedEntityIds, driveFolderName, isDriveConnected, lastBackupDate, driveSyncRemoteData, importPreview, importedFileName, setHistory, setMatch, setPlayers, setTeams, setCompetitions, setFormations, setCurrentUser, setEventIconSettings, setNavPosition, setNavButtonPosition, setNavIconScale, setLiveViewLayout, setPitchColor, setPitchView, setPitchRotationDefault, setPitchRotationAlternative, setClubProfile, setAppIconId, setCustomAppIcon, setDeletedEntityIds, setIsDriveConnected, setDriveUser, setLastBackupDate, setDriveSyncRemoteData, setIsDriveSyncDecisionOpen, setIsDriveSyncProcessing, setHasPreSyncBackup, setIsDriveModalOpen, setIsCalendarSyncModalOpen, setImportPreview, setImportedFileName, setIsImportMergeModalOpen, setToast, setConfirmation, t } = params;
  try {
    const text = await file.text();
    const data = JSON.parse(text);
    
    const rawMatches = [
      ...(Array.isArray(data.matches) ? data.matches : []),
      ...(Array.isArray(data.history) ? data.history : [])
    ];
    const matchMap = new Map<string, Match>();
    rawMatches.forEach((m: Match) => {
      if (m && m.id) matchMap.set(m.id, m);
    });
    const combinedMatches = Array.from(matchMap.values());

    const preview: ImportPreviewData = {
      fileName: file.name,
      exportType: data.exportType || (data.categoryFilter ? 'segmented' : 'full'),
      categoryFilter: data.categoryFilter || 'ALL',
      counts: {
        teams: Array.isArray(data.teams) ? data.teams.length : 0,
        players: Array.isArray(data.players) ? data.players.length : 0,
        competitions: Array.isArray(data.competitions) ? data.competitions.length : 0,
        matches: combinedMatches.length,
        formations: Array.isArray(data.formations) ? data.formations.length : 0,
      },
      data
    };

    setImportPreview(preview);
    setIsImportMergeModalOpen(true);
  } catch (error) {
    console.error('Error importing backup:', error);
    setToast({ message: 'El archivo seleccionado no es un JSON válido', type: 'error' });
  }
};

export const executeConfirmImport = async (params: DriveBackupHandlerParams, mode: 'merge' | 'replace') => {
  const { history, match, players, teams, competitions, formations, currentUser, eventIconSettings, navPosition, navButtonPosition, navIconScale, liveViewLayout, pitchColor, pitchView, pitchRotationDefault, pitchRotationAlternative, lang, clubProfile, appIconId, customAppIcon, deletedEntityIds, driveFolderName, isDriveConnected, lastBackupDate, driveSyncRemoteData, importPreview, importedFileName, setHistory, setMatch, setPlayers, setTeams, setCompetitions, setFormations, setCurrentUser, setEventIconSettings, setNavPosition, setNavButtonPosition, setNavIconScale, setLiveViewLayout, setPitchColor, setPitchView, setPitchRotationDefault, setPitchRotationAlternative, setClubProfile, setAppIconId, setCustomAppIcon, setDeletedEntityIds, setIsDriveConnected, setDriveUser, setLastBackupDate, setDriveSyncRemoteData, setIsDriveSyncDecisionOpen, setIsDriveSyncProcessing, setHasPreSyncBackup, setIsDriveModalOpen, setIsCalendarSyncModalOpen, setImportPreview, setImportedFileName, setIsImportMergeModalOpen, setToast, setConfirmation, t } = params;
  if (!importPreview) return;
  const { fileName, data } = importPreview;
  setIsImportMergeModalOpen(false);
  setImportedFileName(fileName);

  try {
    // Safety: Save emergency snapshot before altering data
    const currentAllMatches = match ? [match, ...(history || []).filter(m => m && match && m.id !== match.id)] : (history || []);
    if (currentAllMatches.length > 0 || competitions.length > 0 || teams.length > 0) {
      await set('futsal_pre_sync_emergency_backup', {
        timestamp: new Date().toISOString(),
        teams,
        players,
        matches: currentAllMatches,
        competitions,
        formations,
        settings: { lang, customFlags: await get('custom_flags') },
        user: currentUser
      });
      setHasPreSyncBackup(true);
    }

    const rawMatches = [
      ...(Array.isArray(data.matches) ? data.matches : []),
      ...(Array.isArray(data.history) ? data.history : [])
    ];
    const matchMap = new Map<string, Match>();
    rawMatches.forEach((m: Match) => {
      if (m && m.id) matchMap.set(m.id, m);
    });
    const importedMatches = Array.from(matchMap.values());

    const importedTeams: Team[] = Array.isArray(data.teams) ? data.teams : [];
    let importedPlayers: Player[] = Array.isArray(data.players) ? data.players : [];
    const importedCompetitions: Competition[] = Array.isArray(data.competitions) ? data.competitions : [];
    const importedFormations: Formation[] = Array.isArray(data.formations) ? data.formations : [];

    if (mode === 'replace') {
      // Clear existing data before replacing
      await localDataService.clear('teams');
      await localDataService.clear('players');
      await localDataService.clear('matches');
      await localDataService.clear('formations');
      await localDataService.clear('competitions');

      const validImportTeamIds = new Set(importedTeams.map(t => t.id));
      const cleanImportedPlayers = importedPlayers.filter(p => p && p.teamId && validImportTeamIds.has(p.teamId));

      if (importedTeams.length > 0) await localDataService.saveAll('teams', importedTeams);
      if (cleanImportedPlayers.length > 0) await localDataService.saveAll('players', cleanImportedPlayers);
      if (importedMatches.length > 0) await localDataService.saveAll('matches', importedMatches);
      if (importedFormations.length > 0) await localDataService.saveAll('formations', importedFormations);
      if (importedCompetitions.length > 0) await localDataService.saveAll('competitions', importedCompetitions);

      setTeams(importedTeams);
      setPlayers(cleanImportedPlayers);
      setCompetitions(importedCompetitions);
      setFormations(importedFormations);

      const historyMatches = importedMatches.filter((m: Match) => !['LIVE', 'PAUSED', 'TIMEOUT'].includes(m.status));
      const liveMatch = importedMatches.find((m: Match) => ['LIVE', 'PAUSED', 'TIMEOUT'].includes(m.status));
      setHistory(historyMatches);
      setMatch(liveMatch || null);

      setToast({ message: 'Base de datos reemplazada con éxito', type: 'success' });
    } else {
      // MODE: MERGE / FUSION (Upsert items by ID)
      const mergeItems = <T extends { id: string }>(existing: T[], incoming: T[]): T[] => {
        const map = new Map<string, T>();
        existing.forEach(item => { if (item && item.id) map.set(item.id, item); });
        incoming.forEach(item => { if (item && item.id) map.set(item.id, item); });
        return Array.from(map.values());
      };

      const finalTeams = mergeItems(teams, importedTeams);
      const mergedPlayers = mergeItems(players, importedPlayers);
      const validFinalTeamIds = new Set(finalTeams.map(t => t.id));
      const finalPlayers = mergedPlayers.filter(p => p && p.teamId && validFinalTeamIds.has(p.teamId));
      const finalCompetitions = mergeItems(competitions, importedCompetitions);
      const finalFormations = mergeItems(formations, importedFormations);

      const existingAllMatches = match ? [match, ...(history || []).filter(m => m && match && m.id !== match.id)] : (history || []);
      const finalMatches = mergeItems(existingAllMatches, importedMatches);

      if (finalTeams.length > 0) await localDataService.saveAll('teams', finalTeams);
      if (finalPlayers.length > 0) await localDataService.saveAll('players', finalPlayers);
      if (finalCompetitions.length > 0) await localDataService.saveAll('competitions', finalCompetitions);
      if (finalFormations.length > 0) await localDataService.saveAll('formations', finalFormations);
      if (finalMatches.length > 0) await localDataService.saveAll('matches', finalMatches);

      setTeams(finalTeams);
      setPlayers(finalPlayers);
      setCompetitions(finalCompetitions);
      setFormations(finalFormations);

      const historyMatches = finalMatches.filter((m: Match) => !['LIVE', 'PAUSED', 'TIMEOUT'].includes(m.status));
      const liveMatch = finalMatches.find((m: Match) => ['LIVE', 'PAUSED', 'TIMEOUT'].includes(m.status));
      setHistory(historyMatches);
      if (liveMatch) setMatch(liveMatch);

      setToast({ message: 'Datos fusionados y añadidos correctamente', type: 'success' });
    }

    if (data.user) {
      setCurrentUser(data.user);
    }
    
    if (data.settings?.customFlags) {
      try {
        await set('custom_flags', data.settings.customFlags);
        localStorage.setItem('custom_flags', JSON.stringify(data.settings.customFlags));
      } catch (e) {
        console.error('Error restoring custom flags:', e);
      }
    }
    
    if (data.settings?.pitchRotationDefault !== undefined) setPitchRotationDefault(data.settings.pitchRotationDefault);
    if (data.settings?.pitchRotationAlternative !== undefined) setPitchRotationAlternative(data.settings.pitchRotationAlternative);
    if (data.settings?.pitchColor) setPitchColor(data.settings.pitchColor);
    if (data.settings?.pitchView) setPitchView(data.settings.pitchView);
    if (data.settings?.liveViewLayout) {
      const l = data.settings.liveViewLayout;
      setLiveViewLayout(l === 'default' ? 'A' : l === 'alternative' ? 'B' : l);
    }
    if (data.settings?.eventIconSettings) setEventIconSettings(data.settings.eventIconSettings);
    if (data.settings?.navPosition) setNavPosition(data.settings.navPosition);
    if (data.settings?.navButtonPosition) setNavButtonPosition(data.settings.navButtonPosition);
    if (data.settings?.navIconScale) setNavIconScale(data.settings.navIconScale);
    if (data.settings?.appIconId) {
      setAppIconId(data.settings.appIconId);
      safeLocalStorage.setItem('futsal_app_icon_id', data.settings.appIconId);
      await set('futsal_app_icon_id', data.settings.appIconId);
    }
    if (data.settings?.customAppIcon) {
      setCustomAppIcon(data.settings.customAppIcon);
      safeLocalStorage.setItem('futsal_custom_app_icon', data.settings.customAppIcon);
      await set('futsal_custom_app_icon', data.settings.customAppIcon);
    }
    const importedClubProfile = data.clubProfile || data.settings?.clubProfile;
    if (importedClubProfile && (importedClubProfile.name || importedClubProfile.logoUrl || importedClubProfile.fcfClubCode)) {
      setClubProfile(importedClubProfile);
      try {
        safeLocalStorage.setItem('futsal_club_profile', JSON.stringify(importedClubProfile));
        await set('futsal_club_profile', importedClubProfile);
      } catch (e) {
        console.error('Error restoring club profile:', e);
      }
    }
  } catch (error) {
    console.error('Error executing import:', error);
    setToast({ message: t('importError'), type: 'error' });
  } finally {
    setImportPreview(null);
  }
};

export const executeImportFromHandle = async (params: DriveBackupHandlerParams, data: any) => {
  const { history, match, players, teams, competitions, formations, currentUser, eventIconSettings, navPosition, navButtonPosition, navIconScale, liveViewLayout, pitchColor, pitchView, pitchRotationDefault, pitchRotationAlternative, lang, clubProfile, appIconId, customAppIcon, deletedEntityIds, driveFolderName, isDriveConnected, lastBackupDate, driveSyncRemoteData, importPreview, importedFileName, setHistory, setMatch, setPlayers, setTeams, setCompetitions, setFormations, setCurrentUser, setEventIconSettings, setNavPosition, setNavButtonPosition, setNavIconScale, setLiveViewLayout, setPitchColor, setPitchView, setPitchRotationDefault, setPitchRotationAlternative, setClubProfile, setAppIconId, setCustomAppIcon, setDeletedEntityIds, setIsDriveConnected, setDriveUser, setLastBackupDate, setDriveSyncRemoteData, setIsDriveSyncDecisionOpen, setIsDriveSyncProcessing, setHasPreSyncBackup, setIsDriveModalOpen, setIsCalendarSyncModalOpen, setImportPreview, setImportedFileName, setIsImportMergeModalOpen, setToast, setConfirmation, t } = params;
  try {
    console.log('Importing from file handle:', data);
    
    // If we import from Drive or a source without _fileName, we clear the manual import name
    setImportedFileName(data?._fileName || null);
    
    // Safety: Save emergency snapshot before clearing in case user needs to undo
    const currentAllMatches = match ? [match, ...history.filter(m => m.id !== match.id)] : history;
    if (currentAllMatches.length > 0 || competitions.length > 0 || teams.length > 0) {
      await set('futsal_pre_sync_emergency_backup', {
        timestamp: new Date().toISOString(),
        teams,
        players,
        matches: currentAllMatches,
        competitions,
        formations,
        settings: { lang, customFlags: await get('custom_flags') },
        user: currentUser
      });
      setHasPreSyncBackup(true);
    }

    // Clear existing data before importing to avoid duplicates
    await localDataService.clear('teams');
    await localDataService.clear('players');
    await localDataService.clear('matches');
    await localDataService.clear('formations');
    await localDataService.clear('competitions');

    // Combine matches from data.matches and data.history to ensure nothing is missed
    const rawMatches = [
      ...(Array.isArray(data.matches) ? data.matches : []),
      ...(Array.isArray(data.history) ? data.history : [])
    ];
    const matchMap = new Map<string, Match>();
    rawMatches.forEach((m: Match) => {
      if (m && m.id) matchMap.set(m.id, m);
    });
    const combinedMatches = Array.from(matchMap.values());

    // Save to local storage/IndexedDB
    const importedTeams: Team[] = Array.isArray(data.teams) ? data.teams : [];
    let importedPlayers: Player[] = Array.isArray(data.players) ? data.players : [];
    if (importedTeams.length > 0) {
      const validTeamIds = new Set(importedTeams.map(t => t.id));
      importedPlayers = importedPlayers.filter(p => p && p.teamId && validTeamIds.has(p.teamId));
    }

    if (importedTeams.length > 0) await localDataService.saveAll('teams', importedTeams);
    if (importedPlayers.length > 0) await localDataService.saveAll('players', importedPlayers);
    if (combinedMatches.length > 0) await localDataService.saveAll('matches', combinedMatches);
    if (Array.isArray(data.formations)) await localDataService.saveAll('formations', data.formations);
    if (Array.isArray(data.competitions)) await localDataService.saveAll('competitions', data.competitions);
    
    // Update state
    if (importedTeams.length > 0) setTeams(importedTeams);
    if (importedPlayers.length > 0) setPlayers(importedPlayers);
    if (combinedMatches.length > 0) {
      const historyMatches = combinedMatches.filter((m: Match) => !['LIVE', 'PAUSED', 'TIMEOUT'].includes(m.status));
      const liveMatch = combinedMatches.find((m: Match) => ['LIVE', 'PAUSED', 'TIMEOUT'].includes(m.status));
      setHistory(historyMatches);
      if (liveMatch) setMatch(liveMatch);
      else setMatch(null);
    } else {
      setHistory([]);
      setMatch(null);
    }
    if (Array.isArray(data.formations)) setFormations(data.formations);
    if (Array.isArray(data.competitions)) setCompetitions(data.competitions);
    
    if (data.user) {
      setCurrentUser(data.user);
    }
    
    if (data.settings?.customFlags) {
      try {
        await set('custom_flags', data.settings.customFlags);
        localStorage.setItem('custom_flags', JSON.stringify(data.settings.customFlags));
      } catch (e) {
        console.error('Error restoring custom flags:', e);
      }
    }

    if (data.settings?.pitchRotationDefault !== undefined) {
      setPitchRotationDefault(data.settings.pitchRotationDefault);
    }
    if (data.settings?.pitchRotationAlternative !== undefined) {
      setPitchRotationAlternative(data.settings.pitchRotationAlternative);
    }
    if (data.settings?.pitchColor) {
      setPitchColor(data.settings.pitchColor);
    }
    if (data.settings?.pitchView) {
      setPitchView(data.settings.pitchView);
    }
    if (data.settings?.liveViewLayout) {
      const l = data.settings.liveViewLayout;
      setLiveViewLayout(l === 'default' ? 'A' : l === 'alternative' ? 'B' : l);
    }
    if (data.settings?.eventIconSettings) {
      setEventIconSettings(data.settings.eventIconSettings);
    }
    if (data.settings?.navPosition) {
      setNavPosition(data.settings.navPosition);
    }
    if (data.settings?.navButtonPosition) {
      setNavButtonPosition(data.settings.navButtonPosition);
    }
    if (data.settings?.navIconScale) {
      setNavIconScale(data.settings.navIconScale);
    }
    if (data.settings?.appIconId) {
      setAppIconId(data.settings.appIconId);
      safeLocalStorage.setItem('futsal_app_icon_id', data.settings.appIconId);
      await set('futsal_app_icon_id', data.settings.appIconId);
    }
    if (data.settings?.customAppIcon) {
      setCustomAppIcon(data.settings.customAppIcon);
      safeLocalStorage.setItem('futsal_custom_app_icon', data.settings.customAppIcon);
      await set('futsal_custom_app_icon', data.settings.customAppIcon);
    }
    const importedClubProfile = data.clubProfile || data.settings?.clubProfile;
    if (importedClubProfile && (importedClubProfile.name || importedClubProfile.logoUrl || importedClubProfile.fcfClubCode)) {
      setClubProfile(importedClubProfile);
      try {
        safeLocalStorage.setItem('futsal_club_profile', JSON.stringify(importedClubProfile));
        await set('futsal_club_profile', importedClubProfile);
      } catch (e) {
        console.error('Error restoring club profile from handle:', e);
      }
    }
    
    setToast({ message: t('importSuccess'), type: 'success' });
  } catch (error) {
    console.error('Error importing from handle:', error);
    setToast({ message: t('importError'), type: 'error' });
  }
};
