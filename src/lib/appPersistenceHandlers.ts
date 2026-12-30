import React from 'react';
import { get } from 'idb-keyval';
import {
  AppState,
  Competition,
  DeletedEntityIds,
  Formation,
  Match,
  Player,
  Team,
} from '../types';
import { Language } from '../translations';
import { localDataService } from '../services/localDataService';
import { isDevEnvironment } from './environment';

export interface PersistenceDeps {
  matchRef: React.MutableRefObject<Match | null>;
  match: Match | null;
  setTeams: React.Dispatch<React.SetStateAction<Team[]>>;
  setPlayers: React.Dispatch<React.SetStateAction<Player[]>>;
  setHistory: React.Dispatch<React.SetStateAction<Match[]>>;
  setMatch: React.Dispatch<React.SetStateAction<Match | null>>;
  setFormations: React.Dispatch<React.SetStateAction<Formation[]>>;
  setCompetitions: React.Dispatch<React.SetStateAction<Competition[]>>;
  recordDeletedEntity: (collection: keyof DeletedEntityIds, id: string) => void;
  unrecordDeletedEntity: (collection: keyof DeletedEntityIds, id: string) => void;
}

export async function executeSaveData(
  deps: PersistenceDeps,
  collectionName: string,
  id: string,
  data: any
) {
  const {
    matchRef,
    setTeams,
    setPlayers,
    setHistory,
    setMatch,
    setFormations,
    setCompetitions,
    unrecordDeletedEntity,
  } = deps;

  if (['matches', 'competitions', 'teams', 'players', 'formations'].includes(collectionName)) {
    unrecordDeletedEntity(collectionName as keyof DeletedEntityIds, id);
  }
  if (collectionName === 'teams') {
    setTeams(prev => {
      const idx = prev.findIndex(t => t.id === id);
      return idx >= 0 ? [...prev.slice(0, idx), data, ...prev.slice(idx + 1)] : [...prev, data];
    });
  } else if (collectionName === 'players') {
    setPlayers(prev => {
      const idx = prev.findIndex(p => p.id === id);
      return idx >= 0 ? [...prev.slice(0, idx), data, ...prev.slice(idx + 1)] : [...prev, data];
    });
  } else if (collectionName === 'matches') {
    setHistory(prev => {
      const idx = prev.findIndex(m => m.id === id);
      return idx >= 0 ? [...prev.slice(0, idx), data, ...prev.slice(idx + 1)] : [data, ...prev];
    });
    if (matchRef.current?.id === id || ['LIVE', 'PAUSED', 'TIMEOUT'].includes(data.status)) {
      matchRef.current = data;
      setMatch(data);
    }
  } else if (collectionName === 'formations') {
    setFormations(prev => {
      const idx = prev.findIndex(f => f.id === id);
      return idx >= 0 ? [...prev.slice(0, idx), data, ...prev.slice(idx + 1)] : [...prev, data];
    });
  } else if (collectionName === 'competitions') {
    setCompetitions(prev => {
      const withoutCurrent = prev.filter(c => c.id !== id);
      return [...withoutCurrent, data];
    });
  }

  await localDataService.save(collectionName, id, data);
}

export async function executeSaveAllData(
  deps: PersistenceDeps,
  collectionName: string,
  dataArray: any[]
) {
  const {
    setTeams,
    setPlayers,
    setHistory,
    setFormations,
    setCompetitions,
    unrecordDeletedEntity,
  } = deps;

  if (!Array.isArray(dataArray) || dataArray.length === 0) return;

  if (['matches', 'competitions', 'teams', 'players', 'formations'].includes(collectionName)) {
    dataArray.forEach(item => {
      if (item && item.id) {
        unrecordDeletedEntity(collectionName as keyof DeletedEntityIds, item.id);
      }
    });
  }

  if (collectionName === 'teams') {
    setTeams(prev => {
      const next = [...prev];
      dataArray.forEach(item => {
        const idx = next.findIndex(t => t.id === item.id);
        if (idx >= 0) next[idx] = item;
        else next.push(item);
      });
      return next;
    });
  } else if (collectionName === 'players') {
    setPlayers(prev => {
      const next = [...prev];
      dataArray.forEach(item => {
        const idx = next.findIndex(p => p.id === item.id);
        if (idx >= 0) next[idx] = item;
        else next.push(item);
      });
      return next;
    });
  } else if (collectionName === 'matches') {
    setHistory(prev => {
      const next = [...prev];
      dataArray.forEach(item => {
        const idx = next.findIndex(m => m.id === item.id);
        if (idx >= 0) next[idx] = item;
        else next.unshift(item);
      });
      return next;
    });
  } else if (collectionName === 'formations') {
    setFormations(prev => {
      const next = [...prev];
      dataArray.forEach(item => {
        const idx = next.findIndex(f => f.id === item.id);
        if (idx >= 0) next[idx] = item;
        else next.push(item);
      });
      return next;
    });
  } else if (collectionName === 'competitions') {
    setCompetitions(prev => {
      const next = [...prev];
      dataArray.forEach(item => {
        const idx = next.findIndex(c => c.id === item.id);
        if (idx >= 0) next[idx] = item;
        else next.push(item);
      });
      return next;
    });
  }

  await localDataService.saveAll(collectionName, dataArray);
}

export async function executeRemoveData(
  deps: PersistenceDeps,
  collectionName: string,
  id: string
) {
  const {
    match,
    setTeams,
    setPlayers,
    setHistory,
    setMatch,
    setFormations,
    setCompetitions,
    recordDeletedEntity,
  } = deps;

  if (['matches', 'competitions', 'teams', 'players', 'formations'].includes(collectionName)) {
    recordDeletedEntity(collectionName as keyof DeletedEntityIds, id);
  }
  if (collectionName === 'teams') setTeams(prev => prev.filter(t => t.id !== id));
  else if (collectionName === 'players') setPlayers(prev => prev.filter(p => p.id !== id));
  else if (collectionName === 'matches') {
    setHistory(prev => prev.filter(m => m.id !== id));
    if (match?.id === id) setMatch(null);
  } else if (collectionName === 'formations') setFormations(prev => prev.filter(f => f.id !== id));
  else if (collectionName === 'competitions') setCompetitions(prev => prev.filter(c => c.id !== id));

  await localDataService.remove(collectionName, id);
}

export async function executeManualBackup(params: {
  match: Match | null;
  history: Match[];
  teams: Team[];
  players: Player[];
  competitions: Competition[];
  deletedEntityIds: DeletedEntityIds;
  lang: Language;
  appIconId: string;
  customAppIcon: string | null;
  currentUser: string;
  setLastBackupDate: React.Dispatch<React.SetStateAction<string | null>>;
  handleDownloadBackup: () => void;
}) {
  const {
    match,
    history,
    teams,
    players,
    competitions,
    deletedEntityIds,
    lang,
    appIconId,
    customAppIcon,
    currentUser,
    setLastBackupDate,
    handleDownloadBackup,
  } = params;

  const now = new Date().toISOString();
  const customFlags = await get('custom_flags') || (() => {
    try {
      const saved = localStorage.getItem('custom_flags');
      return saved ? JSON.parse(saved) : undefined;
    } catch (e) {
      return undefined;
    }
  })();

  const allMatches = match ? [match, ...history.filter(m => m.id !== match.id)] : history;

  const state: AppState = {
    teams,
    players,
    matches: allMatches,
    competitions,
    history: allMatches,
    deletedEntityIds,
    settings: {
      lang,
      lastBackupDate: now,
      customFlags,
      appIconId,
      customAppIcon: customAppIcon || undefined
    },
    user: currentUser
  };

  if (isDevEnvironment()) {
    handleDownloadBackup();
    return;
  }

  const { hasBackupFolder, saveAppStateToLocal } = await import('../services/fileService');
  const hasFolder = await hasBackupFolder();
  if (!hasFolder) {
    handleDownloadBackup();
    return;
  }

  const success = await saveAppStateToLocal(state);
  if (success) {
    setLastBackupDate(now);
    localStorage.setItem('futsal_last_backup', now);
  } else {
    handleDownloadBackup();
  }
}
