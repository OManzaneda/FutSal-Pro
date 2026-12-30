import React, { Suspense, useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { Player, Team, Match, MatchEvent, PlayerPosition, ScheduledRotationState, normalizePlayerPosition, Formation, Competition, AppState, DeletedEntityIds, TechnicalMember, NavPosition, NavButtonPosition, NavIconScale, LiveAvatarSettings, DEFAULT_LIVE_AVATAR_SETTINGS, LiveViewLayout, getCleanBaseName, buildCategoryFilterOptions, doesCompetitionMatchCategoryFilter, extractCompetitionCategory, toCanonicalTeamCategory, getNormalizedCategoryKey, ClubProfile, PlayerStatus, isPlayerInjured } from './types';
import { useSuperUserEditor } from './lib/superUserEditorHook';
import { lazyWithRetry, importWithRetry } from './lib/lazyWithRetry';
import { formatFcfShieldUrl } from './lib/fcfLookup';

const SuperUserToolbar = lazyWithRetry(() => import('./components/SuperUserEditorOverlay').then(m => ({ default: m.SuperUserToolbar })));
const PlayerProfileModal = lazyWithRetry(() => import('./components/PlayerProfileModal').then(m => ({ default: m.PlayerProfileModal })));
const CompetitionsTabView = lazyWithRetry(() => import('./components/CompetitionsTabView').then(m => ({ default: m.CompetitionsTabView })));
const EventsTabView = lazyWithRetry(() => import('./components/EventsTabView').then(m => ({ default: m.EventsTabView })));
const TeamsTabView = lazyWithRetry(() => import('./components/TeamsTabView').then(m => ({ default: m.TeamsTabView })));
const LiveTabView = lazyWithRetry(() => import('./components/LiveTabView').then(m => ({ default: m.LiveTabView })));
const StatsView = lazyWithRetry(() => import('./components/StatsView').then(m => ({ default: m.StatsView })));
const SettingsComponent = lazyWithRetry(() => import('./components/Settings').then(m => ({ default: m.Settings })));
const GlobalModals = lazyWithRetry(() => import('./components/GlobalModals').then(m => ({ default: m.GlobalModals })));

import {
  AVAILABLE_ICONS,
  normalizeTeamStr,
  doesTeamMatchFilterCategory,
  getPlayerFallbackFcfId,
  getPlayerStatusText,
  isPlayerActivelyLoanedOutFromTeam,
  findActiveLoanCounterpart,
  extractTeamLetter,
  areTeamsMatching,
  resolveRivalFcfIdentifiers,
  renderPlayerStatusIcon,
} from './lib/appViewHelpers';
import type { FcfIdResolutionData } from './lib/appViewHelpers';
import {
  computeAllTeamSeasons,
  computeAllTeamCategories,
  computeTeamsTabMeta,
  computePlayersByTeamLookup,
  computeMatchCountByTeamId,
  computeCalendarMatchesCountMap,
  computeCompetitionsSeasonFilterOptions,
  computeCompetitionCategoryTabs,
  isUnlinkedMatchOfficialHelper,
  computeEventsCategoryTabs,
  computeViewingMatchDetailsStats,
  computeEventColorClasses,
} from './lib/appFilters';
import {
  executeSaveData,
  executeSaveAllData,
  executeRemoveData,
  executeManualBackup,
} from './lib/appPersistenceHandlers';
export {
  getPlayerFallbackFcfId,
  getPlayerStatusText,
  isPlayerActivelyLoanedOutFromTeam,
  findActiveLoanCounterpart,
  extractTeamLetter,
  areTeamsMatching,
  resolveRivalFcfIdentifiers,
};
export type { FcfIdResolutionData };
export { resolveTeamKitsForEdit } from './lib/kitUtils';
import { safeLocalStorage } from './lib/storage';
import type { ExactDuplicateMatchCandidate } from './lib/competitionSyncUtils';
import { sanitizeFutureUnplayedMatch } from './lib/competitionSyncUtils';
import { publishLiveClock, getLiveClockSnapshot, mergeLiveClockIntoMatch } from './lib/liveClockStore';
import {
  arrangeLineupByPosition,
  computeRotationSchedule,
  buildSwapsFromSchedule,
  deriveLiveOutfieldState,
  resolveActivePeriodGkId,
  resolveMyTeamInfo,
  isGoalkeeperPlayerHelper
} from './lib/rotationEngine';
import { useTranslation } from './translations';
import { ThemeMode, getStoredThemeMode, applyThemeMode } from './lib/themeUtils';
import {
  Users,
  User,
  Trophy,
  Award,
  BarChart3,
  Play,
  Square,
  Check,
  LogIn,
  LogOut,
  Settings,
  Timer,
  Clock,
  ArrowLeftRight,
  History,
  X,
  Menu,
  Flag,
  Maximize,
  Minimize,
  AlertTriangle,
  Target,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { NavIcon } from './components/NavIcon';
import { cn } from './lib/utils';
import { calculateMatchStats, calculateGlobalStats, getEffectiveMatchCaptainId, getMatchUncalledPlayerIds, getMatchPlayerNumber } from './lib/matchUtils';
import { getDefaultSeasonString, getCompetitionSeason, resolveSeasonYearFromId, seasonYearToFcfTemporadaId } from './lib/seasonUtils';
import { validateLoanEligibility, resolveEffectivePlayerGender, isFemaleTeam, resolveTeamSeason } from './lib/loanRules';
import type { LoanSyncCandidateGroup, LoanDecision } from './components/LoanSyncSuggestionsModal';
import type { ImportPreviewData } from './components/ImportMergeModal';
import type { FcfCompetitionSearchResult } from './components/FcfSearchModal';
import { getAppIconSrc, updatePWAIconCacheAndManifest } from './lib/appIconUtils';
import { get, set } from 'idb-keyval';
import { localDataService } from './services/localDataService';
import type { GoogleAuthUser } from './lib/firebase';
import { DuplicatePlayerGroup, isRealFcfId, resolveValidFcfId } from './lib/playerDeduplication';
import { computeLocalTeamsLeagueActaAttendance, TeamLeagueActaSummary } from './lib/leagueActaAttendance';
import { resolveTeamKitsForEdit, mergeIncomingAndExistingKits } from './lib/kitUtils';
import { Toast, ToastType } from './components/Toast';
import { toggleFullscreen as toggleFS, isFullscreenActive } from './lib/fullscreen';
import { arePlayersMatchingByNameAndSurname } from './lib/teamDeduplication';
import { resolveTacticsForPitchView, convertSlotKeyForPitchView } from './components/FutsalHalfPitchMarkings';

const DEFAULT_TACTICS_POSITIONS = [
  { id: '1', x: 50, y: 85, label: 'GK' },
  { id: '2', x: 50, y: 65, label: 'FIXO' },
  { id: '3', x: 20, y: 45, label: 'ALA' },
  { id: '4', x: 80, y: 45, label: 'ALA' },
  { id: '5', x: 50, y: 25, label: 'PIVO' },
];

const DISMISSED_LINKS_STORAGE_KEY = 'futsal_dismissed_rival_history_links_v1';
const loadDismissedHistoryLinksLocal = (): string[] => {
  try {
    const raw = localStorage.getItem(DISMISSED_LINKS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
};
const saveDismissedHistoryLinksLocal = (keys: string[]): void => {
  try {
    localStorage.setItem(DISMISSED_LINKS_STORAGE_KEY, JSON.stringify(Array.from(new Set(keys))));
  } catch {}
};



export default function App() {
  const { suState, toggleSuMode, resetStyles, deleteElementSelector, updateElementText, updateElementStyle, undo, redo, canUndo, canRedo } = useSuperUserEditor();
  const { t, lang, setLanguage } = useTranslation();
  const [isLoading, setIsLoading] = useState(true);
  const [expandedTeamId, setExpandedTeamId] = useState<string | null>(null);
  const [expandedRivalMatchesTeamId, setExpandedRivalMatchesTeamId] = useState<string | null>(null);
  const [showInitialImportPrompt, setShowInitialImportPrompt] = useState(false);
  const [currentUser, setCurrentUser] = useState<string>(() => {
    try {
      return localStorage.getItem('futsal_current_user') || '';
    } catch {
      return '';
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('futsal_current_user', currentUser);
    } catch (e) {
      console.error('Error saving current user:', e);
    }
  }, [currentUser]);

  useEffect(() => {
    const handleUnhandledRejection = (event: PromiseRejectionEvent) => {
      console.warn('Handled global promise rejection:', event.reason);
      event.preventDefault();
    };
    window.addEventListener('unhandledrejection', handleUnhandledRejection);
    return () => window.removeEventListener('unhandledrejection', handleUnhandledRejection);
  }, []);

  const [match, setMatch] = useState<Match | null>(null);
  const matchRef = useRef(match);
  
  useEffect(() => {
    matchRef.current = match;
  }, [match]);

  const [lastBackupDate, setLastBackupDate] = useState<string | undefined>(() => {
    try {
      return safeLocalStorage.getItem('futsal_last_backup') || undefined;
    } catch (e) {
      return undefined;
    }
  });

  const [driveFolderName, setDriveFolderName] = useState<string>(() => {
    try {
      return safeLocalStorage.getItem('futsal_drive_folder_name') || 'backup_FutSalApp';
    } catch (e) {
      return 'backup_FutSalApp';
    }
  });

  useEffect(() => {
    try {
      safeLocalStorage.setItem('futsal_drive_folder_name', driveFolderName);
    } catch (e) {
      console.error('Error saving drive folder name:', e);
    }
  }, [driveFolderName]);

  const [deletedEntityIds, setDeletedEntityIds] = useState<DeletedEntityIds>(() => {
    try {
      const saved = safeLocalStorage.getItem('futsal_deleted_entity_ids');
      const parsed = saved ? JSON.parse(saved) : null;
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
    } catch {
      return {};
    }
  });

  const recordDeletedEntity = useCallback((collection: keyof DeletedEntityIds, id: string) => {
    setDeletedEntityIds(prev => {
      const existing = prev[collection] || [];
      if (existing.includes(id)) return prev;
      const updated = {
        ...prev,
        [collection]: [...existing, id]
      };
      try {
        safeLocalStorage.setItem('futsal_deleted_entity_ids', JSON.stringify(updated));
      } catch (e) {}
      return updated;
    });
  }, []);

  const recordDeletedEntities = useCallback((collection: keyof DeletedEntityIds, ids: string[]) => {
    if (!ids || ids.length === 0) return;
    setDeletedEntityIds(prev => {
      const existing = new Set(prev[collection] || []);
      ids.forEach(id => existing.add(id));
      const updated = {
        ...prev,
        [collection]: Array.from(existing)
      };
      try {
        safeLocalStorage.setItem('futsal_deleted_entity_ids', JSON.stringify(updated));
      } catch (e) {}
      return updated;
    });
  }, []);

  const unrecordDeletedEntity = useCallback((collection: keyof DeletedEntityIds, id: string) => {
    setDeletedEntityIds(prev => {
      const existing = prev[collection] || [];
      if (!existing.includes(id)) return prev;
      const updated = {
        ...prev,
        [collection]: existing.filter(item => item !== id)
      };
      try {
        safeLocalStorage.setItem('futsal_deleted_entity_ids', JSON.stringify(updated));
      } catch (e) {}
      return updated;
    });
  }, []);

  const unrecordDeletedEntities = useCallback((collection: keyof DeletedEntityIds, ids: string[]) => {
    const cleanIds = ids.filter(Boolean);
    if (cleanIds.length === 0) return;
    const idSet = new Set(cleanIds);
    setDeletedEntityIds(prev => {
      const existing = prev[collection] || [];
      if (!existing.some(item => idSet.has(item))) return prev;
      const updated = {
        ...prev,
        [collection]: existing.filter(item => !idSet.has(item))
      };
      try {
        safeLocalStorage.setItem('futsal_deleted_entity_ids', JSON.stringify(updated));
      } catch (e) {}
      return updated;
    });
  }, []);

  const [isDriveConnected, setIsDriveConnected] = useState(false);
  const [driveUser, setDriveUser] = useState<GoogleAuthUser | null>(null);
  const isInitialDataLoadedRef = useRef(false);
  const hasAutoSyncedDriveRef = useRef(false);

  useEffect(() => {
    let unsub: (() => void) | undefined;
    let cancelled = false;
    importWithRetry(() => import('./lib/firebase'))
      .then(({ initAuth }) => {
        if (cancelled) return;
        unsub = initAuth(
          (user) => {
            setDriveUser(user);
            setIsDriveConnected(true);
          },
          () => {
            setDriveUser(null);
            setIsDriveConnected(false);
          }
        );
      })
      .catch(() => {});
    return () => {
      cancelled = true;
      if (unsub) unsub();
    };
  }, []);

  const [hasPreSyncBackup, setHasPreSyncBackup] = useState(false);
  const [isDriveSyncDecisionOpen, setIsDriveSyncDecisionOpen] = useState(false);
  const [driveSyncRemoteData, setDriveSyncRemoteData] = useState<any | null>(null);
  const [isDriveSyncProcessing, setIsDriveSyncProcessing] = useState(false);
  const [isCalendarSyncModalOpen, setIsCalendarSyncModalOpen] = useState(false);

  useEffect(() => {
    const handleUnhandledRejection = (event: PromiseRejectionEvent) => {
      console.warn('Unhandled promise rejection caught safely:', event.reason);
      event.preventDefault();
    };
    window.addEventListener('unhandledrejection', handleUnhandledRejection);
    return () => window.removeEventListener('unhandledrejection', handleUnhandledRejection);
  }, []);

  useEffect(() => {
    get('futsal_pre_sync_emergency_backup').then(val => {
      if (val) setHasPreSyncBackup(true);
    }).catch(() => {});
  }, []);

  const getDriveBackupHandlerParams = () => ({
    history,
    match,
    players,
    teams,
    competitions,
    formations,
    currentUser,
    eventIconSettings,
    navPosition,
    navButtonPosition,
    navIconScale,
    liveViewLayout,
    pitchColor,
    pitchView,
    pitchRotationDefault,
    pitchRotationAlternative,
    lang,
    clubProfile,
    appIconId,
    customAppIcon,
    deletedEntityIds,
    driveFolderName,
    isDriveConnected,
    lastBackupDate,
    driveSyncRemoteData,
    importPreview,
    importedFileName,
    setHistory,
    setMatch,
    setPlayers,
    setTeams,
    setCompetitions,
    setFormations,
    setCurrentUser,
    setEventIconSettings,
    setNavPosition,
    setNavButtonPosition,
    setNavIconScale,
    setLiveViewLayout,
    setPitchColor,
    setPitchView,
    setPitchRotationDefault,
    setPitchRotationAlternative,
    setClubProfile,
    setAppIconId,
    setCustomAppIcon,
    setDeletedEntityIds,
    setIsDriveConnected,
    setDriveUser,
    setLastBackupDate,
    setDriveSyncRemoteData,
    setIsDriveSyncDecisionOpen,
    setIsDriveSyncProcessing,
    setHasPreSyncBackup,
    setIsDriveModalOpen,
    setIsCalendarSyncModalOpen,
    setImportPreview,
    setImportedFileName,
    setIsImportMergeModalOpen,
    setToast,
    setConfirmation,
    t,
  });

  const handleDriveLogin = async () => {
    const { executeDriveLogin } = await importWithRetry(() => import('./lib/driveBackupHandlers'));
    return executeDriveLogin(getDriveBackupHandlerParams());
  };

  const handleDriveLogout = async () => {
    const { executeDriveLogout } = await importWithRetry(() => import('./lib/driveBackupHandlers'));
    return executeDriveLogout(getDriveBackupHandlerParams());
  };

  const handleRestorePreSyncBackup = async () => {
    const { executeRestorePreSyncBackup } = await importWithRetry(() => import('./lib/driveBackupHandlers'));
    return executeRestorePreSyncBackup(getDriveBackupHandlerParams());
  };

  const handleSyncFromDrive = async () => {
    const { executeSyncFromDrive } = await importWithRetry(() => import('./lib/driveBackupHandlers'));
    return executeSyncFromDrive(getDriveBackupHandlerParams());
  };

  const handleApplyDriveSyncAction = async (action: 'upload' | 'download' | 'merge') => {
    const { executeApplyDriveSyncAction } = await importWithRetry(() => import('./lib/driveBackupHandlers'));
    return executeApplyDriveSyncAction(getDriveBackupHandlerParams(), action);
  };


  const [isPlayerDeduplicationModalOpen, setIsPlayerDeduplicationModalOpen] = useState(false);
  const [playerDeduplicationScope, setPlayerDeduplicationScope] = useState<'all_local' | 'all_rival' | 'single'>('all_local');
  const [playerDeduplicationTargetTeam, setPlayerDeduplicationTargetTeam] = useState<Team | null>(null);
  const [playerDeduplicationGroups, setPlayerDeduplicationGroups] = useState<DuplicatePlayerGroup[]>([]);
  const [isPlayerDeduplicationProcessing, setIsPlayerDeduplicationProcessing] = useState(false);

  const getTeamPlayerCrudParams = () => ({
    teams,
    players,
    history,
    match,
    matchesForLists,
    competitions,
    formations,
    clubProfile,
    deletedEntityIds,
    currentUser,
    isDriveConnected,
    driveFolderName,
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
    isAddingTeam,
    isSubmittingTeam,
    isEditingTeam,
    isRivalTeam,
    isTeamFavorite,
    generateAllRivalCategories,
    newTeamName,
    newTeamAlias,
    newTeamAvatarDisplayMode,
    newTeamFcfClubId,
    newTeamFcfClubCode,
    newTeamFcfTeamId,
    newTeamFcfGroupId,
    newTeamCategory,
    newTeamDivision,
    newTeamSeason,
    newTeamLetter,
    newTeamKits,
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
    technicalTeam,
    currentTactics,
    isAddingPlayer,
    isEditingPlayer,
    isSubmittingPlayer,
    newPlayerName,
    newPlayerAlias,
    newPlayerNumber,
    newPlayerPosition,
    newPlayerSecondaryPosition,
    newPlayerSide,
    newPlayerIsCaptain,
    newPlayerGender,
    initialEditPlayerGender,
    newPlayerStrength,
    newPlayerStatus,
    newPlayerIsInjured,
    newPlayerOriginalTeamId,
    newPlayerDestinationTeamId,
    newPlayerSporadicOriginTeamId,
    newPlayerTeamId,
    newPlayerIdFcf,
    playerPhoto,
    linkedPlayerStatuses,
    setTeams,
    setPlayers,
    setHistory,
    setMatch,
    setFormations,
    setCompetitions,
    setExpandedTeamId,
    setExpandedRivalMatchesTeamId,
    setHasPreSyncBackup,
    setLastBackupDate,
    setPlayerDeduplicationScope,
    setPlayerDeduplicationTargetTeam,
    setPlayerDeduplicationGroups,
    setIsPlayerDeduplicationModalOpen,
    setIsPlayerDeduplicationProcessing,
    setActiveCompetitionsPageTab,
    setNewFormationName,
    setIsSubmittingTeam,
    setIsAddingTeam,
    setIsEditingTeam,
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
    setIsSubmittingPlayer,
    setIsAddingPlayer,
    setIsEditingPlayer,
    setNewPlayerName,
    setNewPlayerAlias,
    setNewPlayerNumber,
    setNewPlayerSecondaryPosition,
    setNewPlayerIsCaptain,
    setNewPlayerIsInjured,
    setNewPlayerStrength,
    setPlayerPhoto,
    setNewPlayerOriginalTeamId,
    setNewPlayerDestinationTeamId,
    setNewPlayerSporadicOriginTeamId,
    setLinkedPlayerStatuses,
    setToast,
    setConfirmation,
    saveData,
    saveAllData,
    removeData,
    recordDeletedEntities,
    openCropper,
    closeCropper,
    handleReturnPlayer,
    handleLoanPlayer,
    t,
  });

  const handleOpenDeduplicationModal = async (scope: 'all_local' | 'all_rival' | 'single', team?: Team | null) => {
    const { executeOpenDeduplicationModal } = await importWithRetry(() => import('./lib/teamPlayerCrudHandlers'));
    return executeOpenDeduplicationModal(getTeamPlayerCrudParams(), scope, team);
  };

  const handleConfirmPlayerMerge = async (selectedGroups: DuplicatePlayerGroup[]) => {
    const { executeConfirmPlayerMerge } = await importWithRetry(() => import('./lib/teamPlayerCrudHandlers'));
    return executeConfirmPlayerMerge(getTeamPlayerCrudParams(), selectedGroups);
  };

  const [isDriveModalOpen, setIsDriveModalOpen] = useState(false);
/* Removed isGoogleCalendarModalOpen state */

  const [isSegmentedExportOpen, setIsSegmentedExportOpen] = useState(false);
  const [importPreview, setImportPreview] = useState<ImportPreviewData | null>(null);
  const [isImportMergeModalOpen, setIsImportMergeModalOpen] = useState(false);
  const [selectedTeamForAliases, setSelectedTeamForAliases] = useState<Team | null>(null);

  const handleSelectTeamAliasName = async (teamId: string, newName: string, updatedAliases?: string[]) => {
    const { executeSelectTeamAliasName } = await importWithRetry(() => import('./lib/teamPlayerCrudHandlers'));
    return executeSelectTeamAliasName(getTeamPlayerCrudParams(), teamId, newName, updatedAliases);
  };

  const handleManualUnifyTeams = async () => {
    const { executeManualUnifyTeams } = await importWithRetry(() => import('./lib/teamPlayerCrudHandlers'));
    return executeManualUnifyTeams(getTeamPlayerCrudParams());
  };

  const handleImportFileFromDrive = async (fileId: string) => {
    const { executeImportFileFromDrive } = await importWithRetry(() => import('./lib/driveBackupHandlers'));
    return executeImportFileFromDrive(getDriveBackupHandlerParams(), fileId);
  };

  const handleDownloadFileFromDrive = async (fileId: string, fileName: string) => {
    const { executeDownloadFileFromDrive } = await importWithRetry(() => import('./lib/driveBackupHandlers'));
    return executeDownloadFileFromDrive(getDriveBackupHandlerParams(), fileId, fileName);
  };

  const handleManualSyncToDrive = async () => {
    const { executeManualSyncToDrive } = await importWithRetry(() => import('./lib/driveBackupHandlers'));
    return executeManualSyncToDrive(getDriveBackupHandlerParams());
  };


  const [activeTab, setActiveTab] = useState<'teams' | 'live' | 'stats' | 'events' | 'settings' | 'competitions'>(() => {
    try {
      return (safeLocalStorage.getItem('futsal_active_tab') as any) || 'teams';
    } catch (e) {
      return 'teams';
    }
  });
  const [previousTab, setPreviousTab] = useState<'teams' | 'live' | 'stats' | 'events' | 'settings' | 'competitions' | null>(null);

  useEffect(() => {
    try {
      safeLocalStorage.setItem('futsal_active_tab', activeTab);
    } catch (e) {
      console.error('Error saving activeTab:', e);
    }
  }, [activeTab]);
  const [history, setHistory] = useState<Match[]>([]);
  const [players, setPlayers] = useState<Player[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);
  const [formations, setFormations] = useState<Formation[]>([]);
  const [selectedPlayerForSwap, setSelectedPlayerForSwap] = useState<string | null>(null);
  const [pitchPlayerSlots, setPitchPlayerSlots] = useState<Record<string, string>>({});

  const handleAssignToPitchSlot = async (playerId: string, targetSlotKey: string) => {
    if (!match) return;
    const isTeamA = match.isMyTeamLocal !== false;
    const lineupKey = isTeamA ? 'lineupA' : 'lineupB';
    const currentLineup = [...(match[lineupKey] || [])];
    while (currentLineup.length < 5) currentLineup.push('');
    const isOnPitch = currentLineup.includes(playerId);

    const { getAnchorForTacticsPos } = await importWithRetry(() => import('./components/FutsalPitch'));
    const tactics = liveMatchTactics && liveMatchTactics.length > 0
      ? liveMatchTactics
      : resolveTacticsForPitchView(match, pitchView, DEFAULT_TACTICS_POSITIONS);
    const used = new Set<string>();
    const defaultSlots: Record<string, string> = {};
    currentLineup.forEach((pId, index) => {
      if (!pId) return;
      const pos = tactics[index];
      const slot = pos ? getAnchorForTacticsPos(pos, used, pitchView) : (index === 0 ? 'GK' : `1-${index}`);
      used.add(slot);
      defaultSlots[pId] = slot;
    });

    if (isOnPitch) {
      const occupantId = currentLineup.find(pId => {
        if (!pId || pId === playerId) return false;
        const assigned = pitchPlayerSlots[pId] || defaultSlots[pId] || 'GK';
        return assigned === targetSlotKey;
      });

      if (occupantId) {
        const sourceSlot = pitchPlayerSlots[playerId] || defaultSlots[playerId] || 'GK';
        setPitchPlayerSlots(prev => ({
          ...prev,
          [playerId]: targetSlotKey,
          [occupantId]: sourceSlot,
        }));
      } else {
        setPitchPlayerSlots(prev => ({
          ...prev,
          [playerId]: targetSlotKey,
        }));
      }
      setSelectedPlayerForSwap(null);
    } else {
      const occupantId = currentLineup.find(pId => {
        if (!pId) return false;
        const assigned = pitchPlayerSlots[pId] || defaultSlots[pId] || 'GK';
        return assigned === targetSlotKey;
      });

      if (occupantId) {
        handleSwap(playerId, occupantId);
        setPitchPlayerSlots(prev => ({
          ...prev,
          [playerId]: targetSlotKey,
        }));
      } else {
        handleSwap(playerId, 'PITCH');
        setPitchPlayerSlots(prev => ({
          ...prev,
          [playerId]: targetSlotKey,
        }));
      }
    }
  };
  const [pendingEventType, setPendingEventType] = useState<MatchEvent['type'] | null>(null);
  const [cardModalTab, setCardModalTab] = useState<'PLAYERS' | 'STAFF' | 'RIVAL'>('PLAYERS');
  const [selectedCardType, setSelectedCardType] = useState<'YELLOW_CARD' | 'RED_CARD'>('YELLOW_CARD');
  const [teamFilter, setTeamFilter] = useState<'local' | 'rival'>('local');
  const [selectedTeamSeasonTab, setSelectedTeamSeasonTab] = useState<string>('Todas');
  const [selectedTeamCategoryTab, setSelectedTeamCategoryTab] = useState<string>('Todas');
  const [visibleRivalGroupsLimit, setVisibleRivalGroupsLimit] = useState<number>(30);
  const [visibleCompMatchesLimit, setVisibleCompMatchesLimit] = useState<number>(400);
  const [visibleEventsLimit, setVisibleEventsLimit] = useState<number>(30);
  const [isBulkDeleteTeamsModalOpen, setIsBulkDeleteTeamsModalOpen] = useState<boolean>(false);

  useEffect(() => {
    setVisibleRivalGroupsLimit(30);
  }, [teamFilter, selectedTeamSeasonTab, selectedTeamCategoryTab]);

  const allTeamSeasons = useMemo(() => computeAllTeamSeasons(teams), [teams]);

  const allTeamCategories = useMemo(
    () => computeAllTeamCategories(teams, teamFilter, selectedTeamSeasonTab),
    [teams, teamFilter, selectedTeamSeasonTab]
  );

  const teamsMatchingHeaderFilters = useMemo(() => {
    return teams.filter(t =>
      (teamFilter === 'local' ? !t.isRival : t.isRival) &&
      (selectedTeamSeasonTab === 'Todas' || (t.season || '2026-2027') === selectedTeamSeasonTab) &&
      doesTeamMatchFilterCategory(t, selectedTeamCategoryTab)
    );
  }, [teams, teamFilter, selectedTeamSeasonTab, selectedTeamCategoryTab]);

  const teamsTabMeta = useMemo(
    () => computeTeamsTabMeta(teams, teamFilter, selectedTeamSeasonTab, allTeamSeasons, allTeamCategories),
    [teams, teamFilter, selectedTeamSeasonTab, allTeamSeasons, allTeamCategories]
  );

  const teamCategoryTabs = useMemo(() => {
    return allTeamCategories
      .map((cat) => ({
        id: cat,
        category: cat === 'Todas' ? 'ALL' : cat,
        label: cat,
        count: teamsTabMeta.categoryCounts[cat] || 0,
      }))
      .filter((tab) => tab.count > 0);
  }, [allTeamCategories, teamsTabMeta]);

  useEffect(() => {
    if (teamCategoryTabs.length === 0) {
      if (selectedTeamCategoryTab !== 'Todas') {
        setSelectedTeamCategoryTab('Todas');
      }
      return;
    }
    if (!teamCategoryTabs.some((t) => t.id === selectedTeamCategoryTab)) {
      setSelectedTeamCategoryTab(teamCategoryTabs[0].id);
    }
  }, [teamCategoryTabs, selectedTeamCategoryTab]);

  const playersByTeamLookup = useMemo(() => computePlayersByTeamLookup(players), [players]);

  const matchCountByTeamId = useMemo(
    () => computeMatchCountByTeamId(match, history),
    [match?.id, match?.teamAId, match?.teamBId, history]
  );

  useEffect(() => {
    if (!pendingEventType) {
      setCardModalTab('PLAYERS');
    }
  }, [pendingEventType]);
  const [selectedPlayerForEvent, setSelectedPlayerForEvent] = useState<string | null>(null);
  const [selectedPlayerProfile, setSelectedPlayerProfile] = useState<string | null>(null);
  const [dismissedHistoryLinks, setDismissedHistoryLinks] = useState<string[]>(() => loadDismissedHistoryLinksLocal());
  const handleDismissHistoryLink = (dismissKey: string) => {
    setDismissedHistoryLinks((prev) => {
      const next = Array.from(new Set([...prev, dismissKey]));
      saveDismissedHistoryLinksLocal(next);
      return next;
    });
    setToast({ message: 'Coincidencia con equipo rival descartada del historial.', type: 'info' });
  };
  const handleRestoreHistoryLinks = () => {
    setDismissedHistoryLinks([]);
    saveDismissedHistoryLinksLocal([]);
    setToast({ message: 'Coincidencias descartadas restauradas.', type: 'success' });
  };
  const [isCompetitionIdsModalOpen, setIsCompetitionIdsModalOpen] = useState<boolean>(false);
  const [selectedCompetitionForIds, setSelectedCompetitionForIds] = useState<Competition | null>(null);
  const [isTeamIdsModalOpen, setIsTeamIdsModalOpen] = useState<boolean>(false);
  const [isCapturing, setIsCapturing] = useState(false);
  const [reportConfig, setReportConfig] = useState<{ type: 'teams' | 'stats' | 'dashboard' | 'MATCH' | 'team' | 'competition_jornada', matchId?: string, teamId?: string, compId?: string } | null>(null);
  const [toast, setToast] = useState<{ message: string, type: ToastType, duration?: number } | null>(null);
  const handleCloseToast = useCallback(() => setToast(null), []);
  const [confirmation, setConfirmation] = useState<{ 
    isOpen: boolean, 
    title: string, 
    message: string, 
    onConfirm: () => void, 
    type?: 'danger' | 'warning' | 'info',
    confirmText?: string,
    cancelText?: string,
    icon?: React.ReactNode
  }>({
    isOpen: false,
    title: '',
    message: '',
    onConfirm: () => {},
  });
  const [isAddingTeam, setIsAddingTeam] = useState(false);
  const [isDeletingCompetition, setIsDeletingCompetition] = useState(false);
  const [isEditingTeam, setIsEditingTeam] = useState<string | null>(null); // teamId
  const [isTeamFavorite, setIsTeamFavorite] = useState(false);
  const [newTeamCategory, setNewTeamCategory] = useState<string>('Senior');
  const [newTeamDivision, setNewTeamDivision] = useState<string>('');
  const [newTeamLetter, setNewTeamLetter] = useState<string>('');
  const [newTeamKits, setNewTeamKits] = useState<any[]>([]);
  const [newTeamSeason, setNewTeamSeason] = useState<string>('2026-2027');
  const [generateAllRivalCategories, setGenerateAllRivalCategories] = useState<boolean>(false);

  // Club Profile State & Modal
  const [clubProfile, setClubProfile] = useState<ClubProfile>(() => {
    try {
      const saved = safeLocalStorage.getItem('futsal_club_profile');
      return saved ? JSON.parse(saved) : { name: '' };
    } catch {
      return { name: '' };
    }
  });
  const [isClubProfileModalOpen, setIsClubProfileModalOpen] = useState(false);
  const [compStatsModalInitialTab, setCompStatsModalInitialTab] = useState<'fcf_standings' | 'standings' | 'fcf_scorers' | 'probabilities' | 'fixtures' | 'matchday_summary' | undefined>(undefined);

  const handleSyncCalendar = async (selectedTeamIds: string[]) => {
    const { executeSyncCalendar } = await importWithRetry(() => import('./lib/driveBackupHandlers'));
    return executeSyncCalendar(getDriveBackupHandlerParams(), selectedTeamIds);
  };


  const handleSaveClubProfile = async (profile: ClubProfile, applyToLocalTeams: boolean = true) => {
    setClubProfile(profile);
    try {
      safeLocalStorage.setItem('futsal_club_profile', JSON.stringify(profile));
      if (profile.name) {
        try { localStorage.setItem('club_profile_name', profile.name); } catch {}
      }
      await set('futsal_club_profile', profile);

      if (profile.appIconUrl) {
        setCustomAppIcon(profile.appIconUrl);
        safeLocalStorage.setItem('futsal_custom_app_icon', profile.appIconUrl);
        await set('futsal_custom_app_icon', profile.appIconUrl);
        await updatePWAIconCacheAndManifest(profile.appIconUrl);
      } else if (profile.logoUrl && !customAppIcon) {
        setCustomAppIcon(profile.logoUrl);
        safeLocalStorage.setItem('futsal_custom_app_icon', profile.logoUrl);
        await set('futsal_custom_app_icon', profile.logoUrl);
        await updatePWAIconCacheAndManifest(profile.logoUrl);
      }

      if (applyToLocalTeams) {
        const freshIdbTeams = await localDataService.getAll<Team>('teams');
        const mergedMap = new Map<string, Team>();
        freshIdbTeams.forEach(t => mergedMap.set(t.id, t));
        teams.forEach(t => { if (!mergedMap.has(t.id)) mergedMap.set(t.id, t); });
        const sourceTeams = Array.from(mergedMap.values());

        if (sourceTeams.length > 0) {
          const updatedTeams = sourceTeams.map(t => {
            if (!t.isRival) {
              return {
                ...t,
                fcfClubId: profile.fcfClubCode || profile.fcfClubId || t.fcfClubId,
                fcfClubCode: profile.fcfClubCode || profile.fcfClubId || t.fcfClubCode,
                logoUrl: profile.logoUrl || t.logoUrl,
                venue: profile.venue || t.venue,
                streetAddress: profile.address || t.streetAddress,
                city: profile.city || t.city,
                postalCode: profile.postalCode || t.postalCode,
                province: profile.province || t.province,
                primaryColor: profile.primaryColor || t.primaryColor,
                secondaryColor: profile.secondaryColor || t.secondaryColor,
                kits: (profile.kits && profile.kits.length > 0) ? mergeIncomingAndExistingKits(profile.kits, t.kits) : (t.kits || []),
                alias: profile.shortName || t.alias
              };
            }
            return t;
          });
          setTeams(updatedTeams);
          await localDataService.saveAll('teams', updatedTeams);
        }
      }

      setToast({ message: '✅ Datos del Club guardados correctamente', type: 'success' });
    } catch (err) {
      console.error('Error saving club profile:', err);
      setToast({ message: 'Error al guardar los datos del club', type: 'error' });
    }
  };

  const [selectedRivalGroupCategory, setSelectedRivalGroupCategory] = useState<Record<string, string>>({});
  const [collapsedRivalClubs, setCollapsedRivalClubs] = useState<Record<string, boolean>>({});
  const [addCategoryModalTeam, setAddCategoryModalTeam] = useState<Team | null>(null);
  const [modalSelectedCategory, setModalSelectedCategory] = useState<string>('Senior');
  const [modalSelectedLetter, setModalSelectedLetter] = useState<string>('');
  const [modalSelectedSeason, setModalSelectedSeason] = useState<string>('2026-2027');
  const [modalIsCustomCategory, setModalIsCustomCategory] = useState<boolean>(false);
  const [modalCustomCategoryInput, setModalCustomCategoryInput] = useState<string>('');

  const toggleTeamFavorite = async (teamId: string) => {
    const target = teams.find(t => t.id === teamId);
    if (!target) return;
    const updatedTeam: Team = { ...target, isFavorite: !target.isFavorite };
    await saveData('teams', teamId, updatedTeam);
  };
  const [isAddingPlayer, setIsAddingPlayer] = useState<string | null>(null); // teamId
  const [isEditingPlayer, setIsEditingPlayer] = useState<string | null>(null); // playerId
  const [playerPhoto, setPlayerPhoto] = useState<string | null>(null);

  // Safe Image Cropper modal state
  const [cropModalState, setCropModalState] = useState<{
    isOpen: boolean;
    imageSrc: string | null;
    cropShape?: 'round' | 'rect';
    title?: string;
    onCropComplete?: (cropped: string) => void;
  }>({
    isOpen: false,
    imageSrc: null,
    cropShape: 'round',
    title: 'Ajustar y Recortar Foto',
  });

  const openCropper = async (
    fileOrBase64: File | string,
    options: {
      title?: string;
      cropShape?: 'round' | 'rect';
      onComplete: (croppedBase64: string) => void;
    }
  ) => {
    try {
      setIsUploadingImage(true);
      const { downscaleImageBeforeCrop } = await importWithRetry(() => import('./lib/cropUtils'));
      const downscaled = await downscaleImageBeforeCrop(fileOrBase64, 800);
      setCropModalState({
        isOpen: true,
        imageSrc: downscaled,
        cropShape: options.cropShape || 'round',
        title: options.title || 'Ajustar y Recortar Foto',
        onCropComplete: options.onComplete,
      });
    } catch (err: any) {
      console.error('Error al preparar imagen para recorte:', err);
      setToast({ message: err?.message || 'Error al procesar la imagen', type: 'error' });
    } finally {
      setIsUploadingImage(false);
    }
  };

  const closeCropper = () => {
    setCropModalState({
      isOpen: false,
      imageSrc: null,
      cropShape: 'round',
      title: 'Ajustar y Recortar Foto',
      onCropComplete: undefined,
    });
  };
  const [pendingSubstitutions, setPendingSubstitutions] = useState<{ playerInId: string | null, playerOutId: string | null }[]>(() => {
    const saved = safeLocalStorage.getItem('futsal_pending_subs');
    try {
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      console.error('Error parsing futsal_pending_subs:', e);
      return [];
    }
  });

  useEffect(() => {
    try {
      safeLocalStorage.setItem('futsal_pending_subs', JSON.stringify(pendingSubstitutions));
    } catch (e) {
      console.error('Error saving futsal_pending_subs:', e);
    }
  }, [pendingSubstitutions]);

  const [eventIconSettings, setEventIconSettings] = useState<Record<string, {
    iconName: string;
    iconColor: string;
    bgColor: string;
  }>>(() => {
    try {
      const saved = safeLocalStorage.getItem('futsal_event_icons');
      return saved ? JSON.parse(saved) : {};
    } catch (e) {
      return {};
    }
  });

  useEffect(() => {
    safeLocalStorage.setItem('futsal_event_icons', JSON.stringify(eventIconSettings));
  }, [eventIconSettings]);

  const [themeMode, setThemeModeState] = useState<ThemeMode>(() => getStoredThemeMode());

  const handleThemeModeChange = (mode: ThemeMode) => {
    setThemeModeState(mode);
    applyThemeMode(mode);
  };
  const [competitions, setCompetitions] = useState<Competition[]>([]);

  // Auto-deduplicate competitions in state and local storage
  useEffect(() => {
    if (!Array.isArray(competitions) || competitions.length <= 1) return;
    const seen = new Set<string>();
    let hasDuplicates = false;
    for (const c of competitions) {
      if (c?.id && seen.has(c.id)) {
        hasDuplicates = true;
        break;
      }
      if (c?.id) seen.add(c.id);
    }
    if (hasDuplicates) {
      const unique = Array.from(new Map(competitions.map(c => [c.id, c])).values());
      setCompetitions(unique);
      localDataService.saveAll('competitions', unique).catch(() => {});
    }
  }, [competitions]);

  const compByIdMap = useMemo(() => {
    const map = new Map<string, Competition>();
    for (const c of (Array.isArray(competitions) ? competitions : [])) {
      if (c) map.set(c.id, c);
    }
    return map;
  }, [competitions]);

  // Lightweight match list dependency for competitions/events/calendar tabs (ignores 10s live clock ticks)
  const matchesForLists = useMemo(() => {
    const hist = Array.isArray(history) ? history : [];
    return match ? [match, ...hist.filter(m => m && m.id !== match.id)] : hist;
  }, [match?.id, match?.teamAId, match?.teamBId, match?.competitionId, match?.status, match?.scoreA, match?.scoreB, match?.date, match?.isPostponed, match?.isRestDay, history]);

  const matchesByCompIdMap = useMemo(() => {
    const map = new Map<string, Match[]>();
    for (const m of matchesForLists) {
      if (!m || !m.competitionId) continue;
      let list = map.get(m.competitionId);
      if (!list) {
        list = [];
        map.set(m.competitionId, list);
      }
      list.push(m);
    }
    return map;
  }, [matchesForLists]);

  const clubTeamIds = useMemo(() => new Set(teams.filter(t => !t.isRival).map(t => t.id)), [teams]);
  const clubMatchesForLists = useMemo(() => {
    return matchesForLists.filter(m => m && (clubTeamIds.size === 0 || clubTeamIds.has(m.teamAId) || clubTeamIds.has(m.teamBId)));
  }, [matchesForLists, clubTeamIds]);

  const clubMatchesByCompIdMap = useMemo(() => {
    const map = new Map<string, Match[]>();
    for (const m of clubMatchesForLists) {
      if (!m || !m.competitionId) continue;
      let list = map.get(m.competitionId);
      if (!list) {
        list = [];
        map.set(m.competitionId, list);
      }
      list.push(m);
    }
    return map;
  }, [clubMatchesForLists]);

  const leagueActaAttendanceByTeam = useMemo(() => {
    if (activeTab !== 'teams' || teamFilter !== 'local') {
      return new Map<string, TeamLeagueActaSummary>();
    }
    return computeLocalTeamsLeagueActaAttendance({
      teams,
      matches: matchesForLists,
      competitions,
      compByIdMap,
      directByTeam: playersByTeamLookup.directByTeam,
      loanedOutByOrigin: playersByTeamLookup.loanedOutByOrigin
    });
  }, [
    activeTab,
    teamFilter,
    teams,
    matchesForLists,
    competitions,
    compByIdMap,
    playersByTeamLookup.directByTeam,
    playersByTeamLookup.loanedOutByOrigin
  ]);

  const calendarMatchesCountMap = useMemo(
    () => computeCalendarMatchesCountMap(isCalendarSyncModalOpen, teams, teamsTabMeta.teamMap, matchesForLists),
    [isCalendarSyncModalOpen, teams, teamsTabMeta.teamMap, matchesForLists]
  );
  const [editingCompetition, setEditingCompetition] = useState<Competition | null>(null);
  const [compSortField, setCompSortField] = useState<'date' | 'jornada'>(() => {
    try {
      return (localStorage.getItem('comp_sort_field') as 'date' | 'jornada') || 'date';
    } catch {
      return 'date';
    }
  });
  const [compSortOrder, setCompSortOrder] = useState<'asc' | 'desc'>(() => {
    try {
      return (localStorage.getItem('comp_sort_order') as 'asc' | 'desc') || 'asc';
    } catch {
      return 'asc';
    }
  });
  const [eventsSortField, setEventsSortField] = useState<'date' | 'jornada'>(() => {
    try {
      return (localStorage.getItem('events_sort_field') as 'date' | 'jornada') || 'date';
    } catch {
      return 'date';
    }
  });
  const [eventsSortOrder, setEventsSortOrder] = useState<'asc' | 'desc'>(() => {
    try {
      return (localStorage.getItem('events_sort_order') as 'asc' | 'desc') || 'asc';
    } catch {
      return 'asc';
    }
  });
  const [compMatchStatusTab, setCompMatchStatusTab] = useState<'pending' | 'played' | 'postponed' | 'rest' | 'summary' | 'all'>(() => {
    try {
      return (localStorage.getItem('comp_match_status_tab') as 'pending' | 'played' | 'postponed' | 'rest' | 'summary' | 'all') || 'pending';
    } catch {
      return 'pending';
    }
  });
  const [eventsMatchStatusTab, setEventsMatchStatusTab] = useState<'pending' | 'played' | 'postponed' | 'rest' | 'all'>(() => {
    try {
      return (localStorage.getItem('events_match_status_tab') as 'pending' | 'played' | 'postponed' | 'rest' | 'all') || 'pending';
    } catch {
      return 'pending';
    }
  });
  const [newCompetitionName, setNewCompetitionName] = useState('');
  const [newCompetitionTeamId, setNewCompetitionTeamId] = useState<string>('');
  const [activeCompetitionTab, setActiveCompetitionTab] = useState<string>('ALL');
  const [activeCompetitionsPageTab, setActiveCompetitionsPageTab] = useState<string>('');
  const [compTeamFilter, setCompTeamFilter] = useState<string>('ALL');

  useEffect(() => {
    setCompTeamFilter('ALL');
  }, [activeCompetitionsPageTab]);

  useEffect(() => {
    setVisibleCompMatchesLimit(400);
  }, [activeCompetitionsPageTab, compMatchStatusTab, compSortField, compSortOrder, compTeamFilter]);

  useEffect(() => {
    const isSpecificComp = activeCompetitionTab !== 'ALL' && !activeCompetitionTab.startsWith('__UNLINKED_');
    setVisibleEventsLimit(isSpecificComp ? 400 : 60);
  }, [activeCompetitionTab, eventsMatchStatusTab, eventsSortField, eventsSortOrder]);

  useEffect(() => {
    if (activeCompetitionsPageTab) {
      const activeCompExists = competitions.some(c => c.id === activeCompetitionsPageTab);
      if (!activeCompExists) {
        setActiveCompetitionsPageTab('');
      }
    }
  }, [competitions, activeCompetitionsPageTab]);

  const [isExitMatchModalOpen, setIsExitMatchModalOpen] = useState(false);
  const [isUncalledCollapsed, setIsUncalledCollapsed] = useState<boolean | null>(null);
  const [isTechnicalTeamCollapsed, setIsTechnicalTeamCollapsed] = useState<boolean | null>(null);
  const [isCardSelectionOpen, setIsCardSelectionOpen] = useState(false);
  const [isFoulSelectionOpen, setIsFoulSelectionOpen] = useState(false);
  const [isSelectingTeamForFoul, setIsSelectingTeamForFoul] = useState(false);

  const [pendingPenaltyType, setPendingPenaltyType] = useState<'PENALTY' | 'DOUBLE_PENALTY' | null>(null);
  const [pendingPenaltyTeam, setPendingPenaltyTeam] = useState<'A' | 'B' | null>(null);
  const [isSelectingPenaltyShooter, setIsSelectingPenaltyShooter] = useState(false);
  const [isAskingForPenaltyGoal, setIsAskingForPenaltyGoal] = useState(false);
  const [pendingPenaltyShooterId, setPendingPenaltyShooterId] = useState<string | null>(null);
  const [selectingTeamForFoul, setSelectingTeamForFoul] = useState<'A' | 'B' | null>(null);
  const [pendingFoulType, setPendingFoulType] = useState<string | null>(null);
  const [isNavVisible, setIsNavVisible] = useState(false);
  const [isTacticsEditorOpen, setIsTacticsEditorOpen] = useState(false);
  const [isRotationCalculatorOpen, setIsRotationCalculatorOpen] = useState(false);
  const [periodStartersPrompt, setPeriodStartersPrompt] = useState<{
    targetPeriod: number;
    fromBreak: boolean;
    startTimerAfter: boolean;
  } | null>(null);
  const confirmedStartersPeriodKeyRef = useRef<string | null>(null);
  const [isCaptainSelectorOpen, setIsCaptainSelectorOpen] = useState(false);
  const [isDorsalSelectorOpen, setIsDorsalSelectorOpen] = useState(false);
  const [selectedPlayerForDorsalId, setSelectedPlayerForDorsalId] = useState<string | null>(null);
  const [dorsalInputValue, setDorsalInputValue] = useState<string>('');
  const [tacticsResetSignal, setTacticsResetSignal] = useState(0);
  const [liveViewCOutOfTactics, setLiveViewCOutOfTactics] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(() => {
    try {
      return safeLocalStorage.getItem('futsal_is_settings_open') === 'true';
    } catch (e) {
      return false;
    }
  });

  useEffect(() => {
    try {
      safeLocalStorage.setItem('futsal_is_settings_open', isSettingsOpen.toString());
    } catch (e) {
      console.error('Error saving isSettingsOpen:', e);
    }
  }, [isSettingsOpen]);
  const [isNotesModalOpen, setIsNotesModalOpen] = useState(false);
  const [isFatigueControlModalOpen, setIsFatigueControlModalOpen] = useState(false);
  const [isLiveStatsModalOpen, setIsLiveStatsModalOpen] = useState(false);
  const [isLegendModalOpen, setIsLegendModalOpen] = useState(false);
  const [isScoreEditModalOpen, setIsScoreEditModalOpen] = useState(false);
  const [scoreEditTeam, setScoreEditTeam] = useState<'A' | 'B' | null>(null);
  const [statsResetMessage, setStatsResetMessage] = useState<string | null>(null);
  const [currentTactics, setCurrentTactics] = useState<{ id: string; x: number; y: number; label: string }[]>([]);
  const [isSubmittingTeam, setIsSubmittingTeam] = useState(false);
  const [isSubmittingPlayer, setIsSubmittingPlayer] = useState(false);

  const [isLoanModalOpen, setIsLoanModalOpen] = useState(false);
  const [isLoanManagementModalOpen, setIsLoanManagementModalOpen] = useState(false);
  const [isWeekendSummaryModalOpen, setIsWeekendSummaryModalOpen] = useState(false);
  const [isLoanSyncModalOpen, setIsLoanSyncModalOpen] = useState(false);
  const [loanSyncCandidateGroups, setLoanSyncCandidateGroups] = useState<LoanSyncCandidateGroup[]>([]);
  const [loanInitialTargetTeamId, setLoanInitialTargetTeamId] = useState<string>('');
  const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);
  const [isLoanReturnModalOpen, setIsLoanReturnModalOpen] = useState(false);
  const [loanReturnPlayers, setLoanReturnPlayers] = useState<Player[]>([]);

  // Kit Color Picker Modal State
  const [activeKitColorEdit, setActiveKitColorEdit] = useState<{
    kitIdx: number;
    type: 'shirt' | 'shorts' | 'socks';
    activeColorKey?: string; // which color key is currently being picked in the palette
  } | null>(null);

  const [isFcfRostersModalOpen, setIsFcfRostersModalOpen] = useState(false);
  const [isFcfSearchModalOpen, setIsFcfSearchModalOpen] = useState(false);
  const [isClubAuditModalOpen, setIsClubAuditModalOpen] = useState(false);
  const [fcfInitialData, setFcfInitialData] = useState<{
    temporadaId?: string;
    competicioId?: string;
    grupId?: string;
    teamId?: string;
    teamName?: string;
    autoOpenTeam?: boolean;
    initialActaId?: string;
  } | null>(null);

  const getFcfRosterHandlerParams = () => ({
    teams,
    players,
    competitions,
    history,
    matchesForLists,
    clubProfile,
    currentUser,
    isEditingTeam,
    backgroundActaSyncTokenRef,
    saveData,
    saveAllData,
    removeData,
    recordDeletedEntity,
    unrecordDeletedEntity,
    setTeams,
    setPlayers,
    setCompetitions,
    setHistory,
    setTechnicalTeam,
    setFcfInitialData,
    setIsFcfSearchModalOpen,
    setIsFcfRostersModalOpen,
    setIsClubAuditModalOpen,
    setActiveCompetitionsPageTab,
    setActiveTab,
    setPendingCompDuplicatesConfirm,
    setSelectedMatchForReport,
    setToast,
    handleManualUnifyTeams,
    resolveRivalFcfIdentifiers,
    normalizeTeamStr,
  });

  const handleSelectFcfCompetitionFromSearch = async (comp: FcfCompetitionSearchResult) => {
    const { executeSelectFcfCompetitionFromSearch } = await importWithRetry(() => import('./lib/fcfRosterHandlers'));
    return executeSelectFcfCompetitionFromSearch(getFcfRosterHandlerParams(), comp);
  };

  const handleImportFcfRosterPlayers = async (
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
    const { executeImportFcfRosterPlayers } = await importWithRetry(() => import('./lib/fcfRosterHandlers'));
    return executeImportFcfRosterPlayers(
      getFcfRosterHandlerParams(),
      teamName,
      importedPlayers,
      category,
      venue,
      targetTeamId,
      alias,
      fcfClubId,
      fcfClubCode,
      fcfTeamId,
      importedStaff,
      importedKits,
      seasonYear,
      options
    );
  };

  const [isAutoUpdatingRoster, setIsAutoUpdatingRoster] = useState<string | null>(null);
  const [syncingTeamLeaguesId, setSyncingTeamLeaguesId] = useState<string | null>(null);

  const handleAutoUpdateRosterFromFcf = async (team: Team) => {
    return syncTeamFromFcfAudit(team, 'roster');
  };


  const handleReconstructRoster = async (data: { temporadaId: string; competicioId: string; grupId: string }) => {
    const { executeReconstructRoster } = await importWithRetry(() => import('./lib/fcfRosterHandlers'));
    return executeReconstructRoster(getFcfRosterHandlerParams(), data);
  };

  const handleImportFcfCompetitionSuccess = async (
    importedData: any,
    options?: any
  ) => {
    const { executeImportFcfCompetitionSuccess } = await importWithRetry(() => import('./lib/fcfRosterHandlers'));
    return executeImportFcfCompetitionSuccess(getFcfRosterHandlerParams(), importedData, options);
  };

  const getLoanHandlerParams = () => ({
    players,
    teams,
    competitions,
    matchesForLists,
    clubProfile,
    setPlayers,
    setToast,
    setIsSyncingLoans,
    setLoanSyncCandidateGroups,
    setIsLoanSyncModalOpen,
    setIsLoanManagementModalOpen,
    saveData,
    saveAllData,
    removeData,
    findActiveLoanCounterpart,
    isPlayerActivelyLoanedOutFromTeam,
    t,
  });

  const handleTransferPlayers = async (playerIds: string[], targetTeamId: string) => {
    const { executeTransferPlayers } = await importWithRetry(() => import('./lib/loanHandlers'));
    return executeTransferPlayers(getLoanHandlerParams(), playerIds, targetTeamId);
  };

  const handleLoanPlayer = async (
    playerIds: string[],
    targetTeamId: string,
    loanType: 'sporadic' | 'seasonal',
    startDate?: string,
    endDate?: string,
    mergeMapping?: Record<string, string>
  ) => {
    const { executeLoanPlayer } = await importWithRetry(() => import('./lib/loanHandlers'));
    return executeLoanPlayer(getLoanHandlerParams(), playerIds, targetTeamId, loanType, startDate, endDate, mergeMapping);
  };

  const handleReturnPlayer = async (playerId: string, explicitReturnTeamId?: string) => {
    const { executeReturnPlayer } = await importWithRetry(() => import('./lib/loanHandlers'));
    return executeReturnPlayer(getLoanHandlerParams(), playerId, explicitReturnTeamId);
  };

  const handleConfirmReturnLoanedPlayers = async (returningPlayerIds: string[]) => {
    const { executeConfirmReturnLoanedPlayers } = await importWithRetry(() => import('./lib/loanHandlers'));
    return executeConfirmReturnLoanedPlayers(getLoanHandlerParams(), returningPlayerIds);
  };

  const handleApplyAllSyncDecisions = async (decisions: LoanDecision[]) => {
    const { executeApplyAllSyncDecisions } = await importWithRetry(() => import('./lib/loanHandlers'));
    return executeApplyAllSyncDecisions(getLoanHandlerParams(), decisions);
  };

  const handleSyncAllLoans = async () => {
    const { executeSyncAllLoans } = await importWithRetry(() => import('./lib/loanHandlers'));
    return executeSyncAllLoans(getLoanHandlerParams());
  };
  const lastSavedMatchDurationRef = useRef<{ id: string | null; duration: number; status?: string }>({ id: null, duration: -1 });
  // Periodic save for live match to persist duration reliably even across background catch-ups
  useEffect(() => {
    if (!match || !['LIVE', 'PAUSED', 'TIMEOUT'].includes(match.status)) return;
    const synced = mergeLiveClockIntoMatch(match) || match;
    const curDur = synced.duration || 0;
    const prev = lastSavedMatchDurationRef.current;
    if (
      prev.id !== synced.id ||
      prev.status !== synced.status ||
      Math.abs(curDur - prev.duration) >= 5 ||
      synced.status !== 'LIVE'
    ) {
      lastSavedMatchDurationRef.current = { id: synced.id, duration: curDur, status: synced.status };
      localDataService.save('matches', synced.id, synced);
    }
  }, [match?.id, match?.status, match?.duration]);
  const currentMatchStatsSnapshot = useMemo(() => {
    if (!match) return { time: undefined as number | undefined, stats: {} as Record<string, any> };
    const snapTime = match.status === 'LIVE' ? (match.duration || 0) : undefined;
    return {
      time: snapTime,
      stats: calculateMatchStats(match, players, teams, snapTime)
    };
  }, [
    match?.id,
    match?.events,
    match?.status,
    match?.currentPeriod,
    match?.isBreak,
    match?.lineupA,
    match?.lineupB,
    match?.initialLineupA,
    match?.initialLineupB,
    match?.scoreA,
    match?.scoreB,
    match?.tactics,
    match?.removedPlayers,
    match?.includedPlayers,
    match?.fcfOfficialData,
    players,
    teams
  ]);

  const currentMatchStats = useMemo(() => {
    if (!match) return {};
    const { time: baseTime, stats: baseStats } = currentMatchStatsSnapshot;
    if (match.status !== 'LIVE' || match.isBreak || baseTime === undefined) {
      return baseStats;
    }
    const delta = Math.max(0, (match.duration || 0) - baseTime);
    if (delta === 0) return baseStats;

    const activePitchSet = new Set<string>();
    (match.lineupA || []).forEach(id => { if (id && id !== 'BENCH' && !id.startsWith('POS_')) activePitchSet.add(id); });
    (match.lineupB || []).forEach(id => { if (id && id !== 'BENCH' && !id.startsWith('POS_')) activePitchSet.add(id); });

    const nextStats: Record<string, any> = {};
    for (const id of Object.keys(baseStats)) {
      const s = baseStats[id];
      if (!s) continue;
      if (activePitchSet.has(id)) {
        nextStats[id] = {
          ...s,
          timePlayed: (s.timePlayed || 0) + delta
        };
      } else {
        nextStats[id] = {
          ...s,
          timeOnBench: (s.timeOnBench || 0) + delta
        };
      }
    }
    return nextStats;
  }, [currentMatchStatsSnapshot, match?.status, match?.isBreak, match?.duration, match?.lineupA, match?.lineupB]);

  const foulsA = useMemo(() => {
    if (!match) return 0;
    return (match.events || []).filter(e => 
      e.type === 'FOUL' && 
      e.teamId === match.teamAId && 
      e.period === match.currentPeriod &&
      e.foulType === t('foulAccumulable')
    ).length;
  }, [match?.events, match?.currentPeriod, match?.teamAId, t]);

  const foulsB = useMemo(() => {
    if (!match) return 0;
    return (match.events || []).filter(e => 
      e.type === 'FOUL' && 
      e.teamId === match.teamBId && 
      e.period === match.currentPeriod &&
      e.foulType === t('foulAccumulable')
    ).length;
  }, [match?.events, match?.currentPeriod, match?.teamBId, t]);

  const [statsCompetitionFilter, setStatsCompetitionFilter] = useState<string>('ALL');
  const [statsTeamFilter, setStatsTeamFilter] = useState<string>('ALL');
  const [statsSeasonFilter, setStatsSeasonFilter] = useState<string>(() => resolveSeasonYearFromId(getDefaultSeasonString()));

  useEffect(() => {
    setStatsCompetitionFilter('ALL');
  }, [statsTeamFilter, statsSeasonFilter]);
  const [competitionsCategoryFilter, setCompetitionsCategoryFilter] = useState<string>('ALL');
  const [competitionsSeasonFilter, setCompetitionsSeasonFilter] = useState<string>(() => resolveSeasonYearFromId(getDefaultSeasonString()));
  const [eventsCategoryFilter, setEventsCategoryFilter] = useState<string>('ALL');
  const [eventsSeasonFilter, setEventsSeasonFilter] = useState<string>(() => resolveSeasonYearFromId(getDefaultSeasonString()));

  useEffect(() => {
    setActiveCompetitionTab('ALL');
  }, [eventsCategoryFilter, eventsSeasonFilter]);

  useEffect(() => {
    setVisibleEventsLimit(30);
  }, [activeCompetitionTab, eventsCategoryFilter, eventsSeasonFilter, eventsMatchStatusTab, eventsSortField, eventsSortOrder]);

  const lastReturnCheckSigRef = useRef<string>('');

  // Auto-cleanup: restore any players wrongly marked as 'return_available' who are not actively loaned out to another team
  useEffect(() => {
    if (isLoading || !isInitialDataLoadedRef.current) return;
    if (!players || players.length === 0) return;
    let returnCount = 0;
    for (let i = 0; i < players.length; i++) {
      if (players[i].status === 'return_available') returnCount++;
    }
    if (returnCount === 0) return;
    const sig = `${players.length}:${returnCount}`;
    if (lastReturnCheckSigRef.current === sig) return;
    lastReturnCheckSigRef.current = sig;

    const invalidReturnAvailable = players.filter(p => 
      p.status === 'return_available' && !isPlayerActivelyLoanedOutFromTeam(p, p.teamId, players, teams, competitions, matchesForLists)
    );
    if (invalidReturnAvailable.length > 0) {
      setPlayers(prev => prev.map(p => {
        if (p.status === 'return_available' && !isPlayerActivelyLoanedOutFromTeam(p, p.teamId, prev, teams, competitions, matchesForLists)) {
          return { ...p, status: 'squad', originalTeamId: undefined };
        }
        return p;
      }));
      for (const inv of invalidReturnAvailable) {
        saveData('players', inv.id, { ...inv, status: 'squad', originalTeamId: undefined });
      }
    }
  }, [players, isLoading]);

  const categoryFilterOptions = useMemo(() => buildCategoryFilterOptions(teams, t, competitions), [teams, t, competitions]);

  const competitionsSeasonFilterOptions = useMemo(
    () => computeCompetitionsSeasonFilterOptions(activeTab, competitions, teams, matchesForLists),
    [activeTab, competitions, teams, matchesForLists]
  );

  const competitionCategoryTabs = useMemo(
    () => computeCompetitionCategoryTabs(activeTab, competitions, teams, matchesForLists, categoryFilterOptions, competitionsSeasonFilter),
    [activeTab, competitions, teams, matchesForLists, categoryFilterOptions, competitionsSeasonFilter]
  );

  const getCategoryTeamIds = useCallback((filterId: string) => {
    if (!filterId || filterId === 'ALL') return null;
    if (filterId.startsWith('team:')) {
      return new Set([filterId.replace('team:', '')]);
    }
    const opt = categoryFilterOptions.find(o => o.id === filterId);
    if (!opt || opt.id === 'ALL') return null;
    return new Set(opt.teamIds);
  }, [categoryFilterOptions]);

  const isUnlinkedMatchOfficial = useCallback((m: Match): boolean => isUnlinkedMatchOfficialHelper(m), []);

  const doesMatchBelongToEventsFilter = useCallback((m: Match, filterId: string, myClubTeamIds: Set<string>): boolean => {
    if (!m || (!myClubTeamIds.has(m.teamAId) && !myClubTeamIds.has(m.teamBId))) return false;
    if (filterId.startsWith('team:')) {
      const targetTid = filterId.replace('team:', '');
      return m.teamAId === targetTid || m.teamBId === targetTid;
    }
    if (filterId !== 'ALL') {
      const catTeamIds = getCategoryTeamIds(filterId);
      const opt = categoryFilterOptions.find(o => o.id === filterId);
      const targetCat = opt?.category || filterId.replace(/^cat:/, '');
      const targetKey = getNormalizedCategoryKey(targetCat);

      if (catTeamIds && (catTeamIds.has(m.teamAId) || catTeamIds.has(m.teamBId))) return true;
      if (m.competitionId) {
        const comp = compByIdMap.get(m.competitionId);
        if (comp && doesCompetitionMatchCategoryFilter(comp, filterId, categoryFilterOptions, teams, history)) {
          return true;
        }
      }
      const teamA = teamsTabMeta.teamMap.get(m.teamAId);
      const teamB = teamsTabMeta.teamMap.get(m.teamBId);
      const keyA = teamA?.category ? getNormalizedCategoryKey(teamA.category) : '';
      const keyB = teamB?.category ? getNormalizedCategoryKey(teamB.category) : '';
      if (targetKey && (keyA === targetKey || keyB === targetKey)) return true;
      return false;
    }
    return true;
  }, [getCategoryTeamIds, categoryFilterOptions, compByIdMap, teams, history, teamsTabMeta.teamMap]);

  const getMatchSeason = useCallback((m: Match): string => {
    if (m.competitionId && compByIdMap.has(m.competitionId)) {
      return getCompetitionSeason(compByIdMap.get(m.competitionId)!, teams, matchesForLists);
    }
    const rawTid = (m as any).temporadaId || (m as any).seasonId || (m as any).season;
    if (rawTid) {
      return resolveSeasonYearFromId(String(rawTid));
    }
    const dateMs = m.date ? new Date(m.date).getTime() : NaN;
    const ts = !isNaN(dateMs) && dateMs > 0 ? dateMs : (m.startTime || 0);
    if (ts > 0) {
      const d = new Date(ts);
      if (!isNaN(d.getTime())) {
        const y = d.getFullYear();
        const mo = d.getMonth();
        const startY = mo >= 6 ? y : y - 1;
        return `${startY}-${startY + 1}`;
      }
    }
    const teamA = teamsTabMeta.teamMap.get(m.teamAId);
    const teamB = teamsTabMeta.teamMap.get(m.teamBId);
    if (teamA?.season) return resolveSeasonYearFromId(teamA.season);
    if (teamB?.season) return resolveSeasonYearFromId(teamB.season);
    return resolveSeasonYearFromId(getDefaultSeasonString());
  }, [compByIdMap, teams, matchesForLists, teamsTabMeta.teamMap]);

  const eventsSeasonFilterOptions = useMemo(() => {
    if (activeTab !== 'events') return ['ALL'];
    const currentSeasonStr = resolveSeasonYearFromId(getDefaultSeasonString());
    const seasonsSet = new Set<string>([currentSeasonStr]);
    (Array.isArray(competitions) ? competitions : []).forEach(comp => {
      const seasonStr = getCompetitionSeason(comp, teams, matchesForLists);
      if (seasonStr) seasonsSet.add(seasonStr);
    });
    const myClubTeamIds = new Set(teams.filter(t => !t.isRival).map(t => t.id));
    (Array.isArray(history) ? history : []).forEach(m => {
      if (m && (myClubTeamIds.has(m.teamAId) || myClubTeamIds.has(m.teamBId))) {
        const seasonStr = getMatchSeason(m);
        if (seasonStr) seasonsSet.add(seasonStr);
      }
    });
    const sorted = Array.from(seasonsSet).sort((a, b) => b.localeCompare(a));
    return ['ALL', ...sorted];
  }, [activeTab, competitions, teams, matchesForLists, history, getMatchSeason]);

  const eventsCategoryTabs = useMemo(
    () =>
      computeEventsCategoryTabs(
        activeTab,
        competitions,
        teams,
        matchesForLists,
        categoryFilterOptions,
        history,
        compByIdMap,
        eventsSeasonFilter,
        getMatchSeason,
        doesMatchBelongToEventsFilter
      ),
    [activeTab, competitions, teams, matchesForLists, categoryFilterOptions, history, compByIdMap, eventsSeasonFilter, getMatchSeason, doesMatchBelongToEventsFilter]
  );

  useEffect(() => {
    if (activeTab !== 'competitions' || competitionCategoryTabs.length === 0) return;
    const isValid = competitionCategoryTabs.some(
      (tab) => tab.id === competitionsCategoryFilter || tab.subTeams?.some((st) => st.id === competitionsCategoryFilter)
    );
    if (!isValid) {
      if (activeCompetitionsPageTab) {
        const activeComp = competitions.find((c) => c.id === activeCompetitionsPageTab);
        if (activeComp) {
          const matchingTab = competitionCategoryTabs.find((tab) =>
            doesCompetitionMatchCategoryFilter(activeComp, tab.id, categoryFilterOptions, teams, matchesForLists)
          );
          if (matchingTab) {
            setCompetitionsCategoryFilter(matchingTab.id);
            return;
          }
        }
      }
      setCompetitionsCategoryFilter(competitionCategoryTabs[0].id);
    }
  }, [activeTab, competitionCategoryTabs, competitionsCategoryFilter, activeCompetitionsPageTab, competitions, categoryFilterOptions, teams, matchesForLists]);

  useEffect(() => {
    if (activeTab !== 'events' || eventsCategoryTabs.length === 0) return;
    const isValid = eventsCategoryTabs.some(
      (tab) => tab.id === eventsCategoryFilter || tab.subTeams?.some((st) => st.id === eventsCategoryFilter)
    );
    if (!isValid) {
      setEventsCategoryFilter(eventsCategoryTabs[0].id);
    }
  }, [activeTab, eventsCategoryTabs, eventsCategoryFilter]);

  const getRivalCategoriesParams = () => ({
    teams,
    players,
    competitions,
    match,
    history,
    clubProfile,
    categoryFilterOptions,
    addCategoryModalTeam,
    modalIsCustomCategory,
    modalCustomCategoryInput,
    modalSelectedCategory,
    modalSelectedLetter,
    modalSelectedSeason,
    setTeams,
    setSelectedRivalGroupCategory,
    setAddCategoryModalTeam,
    setModalCustomCategoryInput,
    setModalSelectedLetter,
    setToast,
    saveData,
    saveAllData,
    deleteTeamsBatch,
    t,
  });

  const syncRivalCategoriesWithMyTeams = async (notify: boolean = false) => {
    const { executeSyncRivalCategoriesWithMyTeams } = await importWithRetry(() => import('./lib/appExtrasHandlers'));
    return executeSyncRivalCategoriesWithMyTeams(getRivalCategoriesParams(), notify);
  };

  const handleAddCategoryFromModal = async () => {
    const { executeAddCategoryFromModal } = await importWithRetry(() => import('./lib/appExtrasHandlers'));
    return executeAddCategoryFromModal(getRivalCategoriesParams());
  };

  const hasMigratedRivalTeamsRef = useRef(false);
  useEffect(() => {
    if (hasMigratedRivalTeamsRef.current || teams.length === 0) return;
    hasMigratedRivalTeamsRef.current = true;

    const migrateTeamsAndCategories = async () => {
      // 1. Clean team names that still have "- Category"
      for (const team of teams) {
        const cleanBase = getCleanBaseName(team.name);
        if (cleanBase !== team.name) {
          const catMatch = team.name.match(/\s*-\s*(Escoleta|Prebenjamín|Benjamín|Alevín|Infantil|Cadete|Juvenil|Senior|Femenino|Senior Femenino|Veteranos).*/i);
          const inferredCat = catMatch ? catMatch[1] : undefined;
          const updatedTeam = {
            ...team,
            name: cleanBase,
            category: team.category || inferredCat || 'Senior'
          };
          await saveData('teams', team.id, updatedTeam);
        }
      }

      // 2. Ensure coach technical member in rivals
      const coachLower = (t('coach') || 'coach').toLowerCase();
      for (const team of teams) {
        if (team.isRival) {
          const staff = team.technicalTeam || [];
          const hasEntrenador = staff.some(s => {
            const role = (s.role || '').toLowerCase();
            const name = (s.name || '').toLowerCase();
            return role.includes('entrenador') || role.includes('coach') || role.includes('dt') || role === coachLower || name === coachLower;
          });
          if (!hasEntrenador) {
            const updatedTeam = {
              ...team,
              technicalTeam: [
                ...staff,
                { id: Math.random().toString(36).substr(2, 9), name: t('coach') || 'Entrenador', role: t('coach') || 'Entrenador' }
              ]
            };
            await saveData('teams', team.id, updatedTeam);
          }
        }
      }

      // 3. Auto-sync removed to prevent unexpected deletions of rival teams and players
    };

    migrateTeamsAndCategories();
  }, [teams.length, t]);

  const shouldComputeGlobalStats = activeTab === 'stats' || reportConfig !== null;

  const rawGlobalStats = useMemo(() => {
    if (!shouldComputeGlobalStats) return {};
    const allMatches = match ? [match, ...history] : history;
    const seasonMatches = activeTab === 'stats' && statsSeasonFilter !== 'ALL'
      ? allMatches.filter(m => getMatchSeason(m) === statsSeasonFilter)
      : allMatches;
    const resolvedTeamFilter =
      statsTeamFilter.startsWith('team:') ? statsTeamFilter.replace('team:', '') : undefined;
    return calculateGlobalStats(
      seasonMatches,
      players,
      teams,
      statsCompetitionFilter === 'ALL' ? undefined : statsCompetitionFilter,
      resolvedTeamFilter
    );
  }, [shouldComputeGlobalStats, activeTab, match?.id, match?.events, match?.status, history, players, teams, statsCompetitionFilter, statsTeamFilter, statsSeasonFilter, getMatchSeason]);

  const calculatedStats = useMemo(() => {
    if (!shouldComputeGlobalStats) return {};
    const stats: Record<string, any> = {};
    for (const [pid, val] of Object.entries(rawGlobalStats)) {
      stats[pid] = { ...val };
    }
    
    // Filter stats to only include local teams
    const localTeamIds = new Set(teams.filter(t => !t.isRival).map(t => t.id));
    const playerMap = new Map(players.map(p => [p.id, p]));
    const teamMap = new Map(teams.map(t => [t.id, t]));

    // Reconcile with official FCF competition scorers if higher than in-app events
    const relevantCompetitions = (statsCompetitionFilter === 'ALL'
      ? competitions
      : competitions.filter(c => c.id === statsCompetitionFilter)
    ).filter(c =>
      activeTab !== 'stats' ||
      statsSeasonFilter === 'ALL' ||
      getCompetitionSeason(c, teams, matchesForLists) === statsSeasonFilter
    );

    relevantCompetitions.forEach(comp => {
      if (comp.fcfGoleadores && Array.isArray(comp.fcfGoleadores)) {
        players.forEach(p => {
          if (localTeamIds.has(p.teamId) && stats[p.id]) {
            const pTeam = teamMap.get(p.teamId);
            const teamClean = pTeam?.name ? pTeam.name.toLowerCase().trim() : '';
            const pNorm = p.name.toLowerCase().trim();
            const aliasNorm = p.alias ? p.alias.toLowerCase().trim() : '';

            comp.fcfGoleadores?.forEach((g: any) => {
              const gName = (g.name || g.nombre_jugador || '').toLowerCase().trim();
              const gTeam = (g.teamName || g.nombre_equipo || '').toLowerCase().trim();
              
              const isSameTeam = !teamClean || !gTeam || teamClean.includes(gTeam) || gTeam.includes(teamClean);
              const isSamePlayer = gName === pNorm || (aliasNorm && gName === aliasNorm) || (gName.includes(pNorm) && pNorm.length > 5);
              
              if (isSameTeam && isSamePlayer) {
                const gGoals = parseInt(g.goals || g.goles || '0') || 0;
                if (gGoals > stats[p.id].goals) {
                  stats[p.id].goals = gGoals;
                }
                const gPlayed = parseInt(g.played || g.total || '0') || 0;
                if (gPlayed > stats[p.id].matchesPlayed) {
                  stats[p.id].matchesPlayed = gPlayed;
                }
              }
            });
          }
        });
      }
    });
    
    return Object.fromEntries(
      Object.entries(stats).filter(([playerId]) => {
        const player = playerMap.get(playerId);
        return player && localTeamIds.has(player.teamId);
      })
    );
  }, [shouldComputeGlobalStats, rawGlobalStats, players, teams, competitions, statsCompetitionFilter, activeTab, statsSeasonFilter, matchesForLists]);

  const [playerHistoryMod, setPlayerHistoryMod] = useState<typeof import('./lib/playerHistory') | null>(null);
  useEffect(() => {
    if (activeTab !== 'stats' && !selectedPlayerProfile) return;
    if (playerHistoryMod) return;
    let cancelled = false;
    importWithRetry(() => import('./lib/playerHistory'))
      .then((mod) => {
        if (!cancelled) setPlayerHistoryMod(mod);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [activeTab, selectedPlayerProfile, playerHistoryMod]);

  const careerProfiles = useMemo(() => {
    if ((activeTab !== 'stats' && !selectedPlayerProfile) || !playerHistoryMod) return [];
    const allMatches = match ? [match, ...history] : history;
    return playerHistoryMod.buildAllPlayerCareerProfiles({
      players,
      teams,
      competitions,
      matches: allMatches,
      clubProfile,
      dismissedKeys: dismissedHistoryLinks,
      precomputedGlobalStats:
        statsSeasonFilter === 'ALL' && statsCompetitionFilter === 'ALL' && statsTeamFilter === 'ALL'
          ? rawGlobalStats
          : undefined,
    });
  }, [activeTab, selectedPlayerProfile, playerHistoryMod, players, teams, competitions, history, match?.id, match?.status, match?.events, match?.fcfOfficialData?.fcfSyncedAt, clubProfile, dismissedHistoryLinks, statsSeasonFilter, statsCompetitionFilter, statsTeamFilter, rawGlobalStats]);

  const matchRemovedPlayerIds = useMemo(() => {
    if (!match) return new Set<string>();
    return getMatchUncalledPlayerIds(match, players, teams);
  }, [match?.id, match?.events, match?.removedPlayers, match?.includedPlayers, match?.teamAId, match?.teamBId, match?.isMyTeamLocal, players, teams]);

  const liveRemovedPlayersArray = useMemo(
    () => Array.from(matchRemovedPlayerIds),
    [matchRemovedPlayerIds]
  );

  const liveViewPlayers = useMemo(() => {
    if (!match) return [];
    const myTeamId = match.isMyTeamLocal !== false ? match.teamAId : match.teamBId;
    return players.filter(p => {
      const isLoanedOut =
        (p.status === 'loan_season' || p.status === 'loan_temporary') &&
        Boolean(p.destinationTeamId && p.destinationTeamId !== myTeamId);
      const isLoanedIn = p.destinationTeamId === myTeamId;
      const belongsToTeam = p.teamId === myTeamId;
      if (isLoanedOut) return false;
      if (isLoanedIn) return true;
      return belongsToTeam;
    });
  }, [match?.id, match?.isMyTeamLocal, match?.teamAId, match?.teamBId, players]);

  const liveHomePlayers = useMemo(() => {
    if (!match) return [];
    const lineup = match.isMyTeamLocal !== false ? (match.lineupA || []) : (match.lineupB || []);
    return lineup.map(id => players.find(p => p.id === id));
  }, [match?.isMyTeamLocal, match?.lineupA, match?.lineupB, players]);

  const benchPlayers = useMemo(() => {
    if (!match) return [];
    const teamId = match.isMyTeamLocal !== false ? match.teamAId : match.teamBId;
    const lineup = match.isMyTeamLocal !== false ? (match.lineupA || []) : (match.lineupB || []);
    const lineupSet = new Set(lineup);
    return players
      .filter(p => p.teamId === teamId && p.status !== 'dropped' && !lineupSet.has(p.id) && !matchRemovedPlayerIds.has(p.id))
      .sort((a, b) => {
        const aNum = getMatchPlayerNumber(a.id, match, players) ?? a.number;
        const bNum = getMatchPlayerNumber(b.id, match, players) ?? b.number;
        return aNum - bNum;
      });
  }, [match?.isMyTeamLocal, match?.teamAId, match?.teamBId, match?.lineupA, match?.lineupB, match?.playerNumbers, matchRemovedPlayerIds, players]);

  const uncalledPlayers = useMemo(() => {
    if (!match) return [];
    const teamId = match.isMyTeamLocal !== false ? match.teamAId : match.teamBId;
    // Loaned players (teamId !== originalTeamId) should NOT appear in the live match list for their original team
    return players.filter(p => p.teamId === teamId && p.status !== 'dropped' && matchRemovedPlayerIds.has(p.id));
  }, [match?.isMyTeamLocal, match?.teamAId, match?.teamBId, matchRemovedPlayerIds, players]);

  const effectiveMatchCaptainId = useMemo(
    () => getEffectiveMatchCaptainId(match, players),
    [match?.captainId, match?.events, match?.teamAId, match?.teamBId, match?.isMyTeamLocal, players]
  );

  const handleAssignMatchCaptain = (targetPlayerId?: string | null) => {
    if (!match) return;
    const myTeamId = match.isMyTeamLocal !== false ? match.teamAId : match.teamBId;
    const nextCaptainId = targetPlayerId || undefined;

    const updatedEvents = (match.events || []).map(e => {
      if (e.type === 'CONVOCADO' && e.playerId && (!e.teamId || e.teamId === myTeamId)) {
        if (nextCaptainId) {
          return { ...e, isCaptain: e.playerId === nextCaptainId };
        }
        const pObj = players.find(p => p.id === e.playerId);
        return { ...e, isCaptain: Boolean(pObj?.isCaptain) };
      }
      return e;
    });

    const updatedMatch: Match = {
      ...match,
      captainId: nextCaptainId,
      events: updatedEvents
    };
    setMatch(updatedMatch);
    updateMatchData(updatedMatch);
  };

  const handleAssignMatchPlayerNumber = (targetPlayerId: string, dorsalNum?: number) => {
    if (!match) return;
    const currentNumbers = { ...(match.playerNumbers || {}) };
    if (dorsalNum === undefined || dorsalNum === null || isNaN(dorsalNum)) {
      delete currentNumbers[targetPlayerId];
    } else {
      currentNumbers[targetPlayerId] = dorsalNum;
    }

    const updatedMatch: Match = {
      ...match,
      playerNumbers: Object.keys(currentNumbers).length > 0 ? currentNumbers : undefined
    };
    setMatch(updatedMatch);
    updateMatchData(updatedMatch);
  };

  const handleCaptainToolbarClick = () => {
    if (!match) return;
    const selectedId = selectedPlayerForSwap || selectedPlayerForEvent;
    const myTeamId = match.isMyTeamLocal !== false ? match.teamAId : match.teamBId;

    if (selectedId && !selectedId.startsWith('POS_')) {
      const selectedPlayer = players.find(p => p.id === selectedId);
      const isCalledUpMyPlayer =
        selectedPlayer &&
        selectedPlayer.teamId === myTeamId &&
        selectedPlayer.status !== 'dropped' &&
        !matchRemovedPlayerIds.has(selectedId);

      if (isCalledUpMyPlayer) {
        if (match.captainId === selectedId) {
          handleAssignMatchCaptain(undefined);
        } else {
          handleAssignMatchCaptain(selectedId);
        }
        setSelectedPlayerForSwap(null);
        setSelectedPlayerForEvent(null);
        return;
      }
    }

    setIsCaptainSelectorOpen(true);
  };

  const handleDorsalToolbarClick = () => {
    if (!match) return;
    const selectedId = selectedPlayerForSwap || selectedPlayerForEvent;
    const myTeamId = match.isMyTeamLocal !== false ? match.teamAId : match.teamBId;

    if (selectedId && !selectedId.startsWith('POS_')) {
      const selectedPlayer = players.find(p => p.id === selectedId);
      const isCalledUpMyPlayer =
        selectedPlayer &&
        selectedPlayer.teamId === myTeamId &&
        selectedPlayer.status !== 'dropped' &&
        !matchRemovedPlayerIds.has(selectedId);

      if (isCalledUpMyPlayer) {
        setSelectedPlayerForDorsalId(selectedId);
        const currentNum = getMatchPlayerNumber(selectedId, match, players);
        setDorsalInputValue(currentNum !== undefined ? String(currentNum) : '');
        setIsDorsalSelectorOpen(true);
        setSelectedPlayerForSwap(null);
        setSelectedPlayerForEvent(null);
        return;
      }
    }

    setSelectedPlayerForDorsalId(null);
    setDorsalInputValue('');
    setIsDorsalSelectorOpen(true);
  };

  const isMatchStarted = Boolean(match && (match.status !== 'SCHEDULED' || (match.duration && match.duration > 0) || match.globalTimerStarted));
  const effectiveUncalledCollapsed = isUncalledCollapsed !== null ? isUncalledCollapsed : isMatchStarted;
  const effectiveTechnicalTeamCollapsed = isTechnicalTeamCollapsed !== null ? isTechnicalTeamCollapsed : true;

  useEffect(() => {
    setIsUncalledCollapsed(null);
    setIsTechnicalTeamCollapsed(null);
  }, [match?.id]);

  const technicalTeamMembers = useMemo(() => {
    if (!match) return [];
    const teamId = match.isMyTeamLocal !== false ? match.teamAId : match.teamBId;
    const team = teams.find(t => t.id === teamId);
    if (!team) return [];
    const allMembers = team.technicalTeam || (team as any).technicalStaff || [];
    if (match.coachingStaff === undefined || match.coachingStaff === null || match.coachingStaff === '') return allMembers;
    const staffIds = match.coachingStaff.split(',').map(s => s.trim()).filter(Boolean);
    if (staffIds.length === 0) return allMembers;
    const filtered = allMembers.filter(m => staffIds.includes(m.id!) || staffIds.includes(m.name));
    return filtered.length > 0 ? filtered : allMembers;
  }, [match?.isMyTeamLocal, match?.teamAId, match?.teamBId, match?.coachingStaff, teams]);

  const rivalTechnicalTeamMembers = useMemo(() => {
    if (!match) return [];
    const rivalTeamId = match.isMyTeamLocal !== false ? match.teamBId : match.teamAId;
    const rivalTeam = teams.find(t => t.id === rivalTeamId);
    if (!rivalTeam) return [];
    const allMembers = rivalTeam.technicalTeam || (rivalTeam as any).technicalStaff || [];
    if (match.coachingStaff === undefined || match.coachingStaff === null || match.coachingStaff === '') return allMembers;
    const staffIds = match.coachingStaff.split(',').map(s => s.trim()).filter(Boolean);
    if (staffIds.length === 0) return allMembers;
    const filtered = allMembers.filter(m => staffIds.includes(m.id!) || staffIds.includes(m.name));
    return filtered.length > 0 ? filtered : allMembers;
  }, [match?.isMyTeamLocal, match?.teamAId, match?.teamBId, match?.coachingStaff, teams]);

  const [newTeamName, setNewTeamName] = useState('');
  const [newTeamAlias, setNewTeamAlias] = useState('');
  const [newTeamAvatarDisplayMode, setNewTeamAvatarDisplayMode] = useState<'firstName' | 'firstSurname' | 'fullName' | 'alias'>('fullName');
  const [newTeamFcfClubId, setNewTeamFcfClubId] = useState('');
  const [newTeamFcfClubCode, setNewTeamFcfClubCode] = useState('');
  const [newTeamFcfTeamId, setNewTeamFcfTeamId] = useState('');
  const [newTeamFcfGroupId, setNewTeamFcfGroupId] = useState('');
  const [isClubSelectorOpen, setIsClubSelectorOpen] = useState(false);
  const [newTeamVenue, setNewTeamVenue] = useState('');
  const [newTeamStreetAddress, setNewTeamStreetAddress] = useState('');
  const [newTeamPostalCode, setNewTeamPostalCode] = useState('');
  const [newTeamCity, setNewTeamCity] = useState('');
  const [newTeamProvince, setNewTeamProvince] = useState('');
  const [newTeamLatitude, setNewTeamLatitude] = useState<number | undefined>(undefined);
  const [newTeamLongitude, setNewTeamLongitude] = useState<number | undefined>(undefined);
  const [newTeamGoogleMapsUrl, setNewTeamGoogleMapsUrl] = useState('');
  const [newTeamCoordinates, setNewTeamCoordinates] = useState('');
  const [isLocationModalOpen, setIsLocationModalOpen] = useState(false);
  const [locationModalInitialTab, setLocationModalInitialTab] = useState<'available' | 'custom' | 'logos'>('available');
  const [isLogoSelectorOpen, setIsLogoSelectorOpen] = useState(false);
  const [newFormationName, setNewFormationName] = useState('');
  const [isRivalTeam, setIsRivalTeam] = useState(false);
  const [teamLogo, setTeamLogo] = useState<string | null>(null);
  const [teamTactics, setTeamTactics] = useState<{ id: string; x: number; y: number; label: string }[]>([]);
  const [newPlayerName, setNewPlayerName] = useState('');
  const [newPlayerAlias, setNewPlayerAlias] = useState('');
  const [newPlayerNumber, setNewPlayerNumber] = useState<number>(1);
  const [newPlayerPosition, setNewPlayerPosition] = useState<PlayerPosition>('LIBRE');
  const [newPlayerSecondaryPosition, setNewPlayerSecondaryPosition] = useState<PlayerPosition | undefined>(undefined);
  const [newPlayerSide, setNewPlayerSide] = useState<'IZQ' | 'DER' | undefined>(undefined);
  const [newPlayerIsCaptain, setNewPlayerIsCaptain] = useState(false);
  const [newPlayerGender, setNewPlayerGender] = useState<'M' | 'F'>('M');
  const [initialEditPlayerGender, setInitialEditPlayerGender] = useState<'M' | 'F'>('M');
  const [newPlayerStrength, setNewPlayerStrength] = useState<number>(5);
   const [newPlayerStatus, setNewPlayerStatus] = useState<PlayerStatus>('squad');
   const [newPlayerIsInjured, setNewPlayerIsInjured] = useState<boolean>(false);
   const [newPlayerOriginalTeamId, setNewPlayerOriginalTeamId] = useState<string | undefined>(undefined);
   const [newPlayerDestinationTeamId, setNewPlayerDestinationTeamId] = useState<string | undefined>(undefined);
   const [newPlayerSporadicOriginTeamId, setNewPlayerSporadicOriginTeamId] = useState<string | undefined>(undefined);
   const [linkedPlayerStatuses, setLinkedPlayerStatuses] = useState<Record<string, PlayerStatus>>({});
   const [newPlayerLinkedOriginPlayerId, setNewPlayerLinkedOriginPlayerId] = useState<string>('');
   const [newPlayerTeamId, setNewPlayerTeamId] = useState<string>('');
   const [newPlayerIdFcf, setNewPlayerIdFcf] = useState<string>('');
  const [isSyncingLoans, setIsSyncingLoans] = useState<boolean>(false);

   useEffect(() => {
     if (isAddingPlayer) {
       const addTeamObj = teams.find(tm => tm.id === isAddingPlayer);
       const defaultGender: 'M' | 'F' = isFemaleTeam(addTeamObj, competitions) ? 'F' : 'M';
       setNewPlayerName('');
       setNewPlayerAlias('');
       setNewPlayerNumber(1);
       setNewPlayerPosition('LIBRE');
       setNewPlayerSecondaryPosition(undefined);
       setNewPlayerSide(undefined);
       setNewPlayerIsCaptain(false);
       setNewPlayerGender(defaultGender);
       setInitialEditPlayerGender(defaultGender);
       setNewPlayerStrength(5);
       setNewPlayerStatus('squad');
       setNewPlayerIsInjured(false);
       setNewPlayerOriginalTeamId(isAddingPlayer);
       setNewPlayerDestinationTeamId(undefined);
       setNewPlayerSporadicOriginTeamId(isAddingPlayer);
       setNewPlayerLinkedOriginPlayerId('');
       setPlayerPhoto(null);
     }
   }, [isAddingPlayer]);
 
   const probableOriginMatch = useMemo(() => {
     if (!newPlayerOriginalTeamId) return null;
     const list = players.filter(p => p.teamId === newPlayerOriginalTeamId);
     const nameMatch = list.find(op => arePlayersMatchingByNameAndSurname({ name: newPlayerName }, op));
     if (nameMatch) return nameMatch;
     return null;
   }, [newPlayerOriginalTeamId, newPlayerName, players]);
 
    const openEditPlayerModal = (player: Player, statusOverride?: PlayerStatus) => {
      const isVirtual = player.id.startsWith('origin_virtual_');
      const actualId = isVirtual ? player.id.replace('origin_virtual_', '') : player.id;
      const realRecord = players.find(pl => pl.id === actualId) || player;
      const baseTeamId = realRecord.originalTeamId || realRecord.teamId;
      const baseTeamObj = teams.find(tm => tm.id === baseTeamId) || teams.find(tm => tm.id === realRecord.teamId);
      const baseSeason = baseTeamObj ? resolveTeamSeason(baseTeamObj, competitions, matchesForLists) : '';
      const effectiveGender = resolveEffectivePlayerGender(realRecord, baseTeamObj, competitions);
      const realFcf = (realRecord.idFcf || '').trim();
      const hasRealFcf = Boolean(realFcf && !realFcf.startsWith('FCF-'));
      const matchingPersonRecords = players.filter(pl => {
        if (pl.id.startsWith('origin_virtual_')) return false;
        const plFcf = (pl.idFcf || '').trim();
        const sameRealFcf = hasRealFcf && Boolean(plFcf && !plFcf.startsWith('FCF-') && plFcf === realFcf);
        if (!sameRealFcf && !arePlayersMatchingByNameAndSurname(realRecord, pl)) return false;
        if (!baseSeason) return true;
        const plTm = teams.find(x => x.id === pl.teamId);
        if (!plTm) return true;
        const explicitlyLinked =
          pl.originalTeamId === baseTeamId ||
          realRecord.originalTeamId === pl.teamId ||
          Boolean(realRecord.originalTeamId && pl.originalTeamId === realRecord.originalTeamId) ||
          pl.seasonalTeamId === baseTeamId;
        if (explicitlyLinked && !plTm.season) return true;
        return resolveTeamSeason(plTm, competitions, matchesForLists) === baseSeason;
      });
      const injuredFlag = isPlayerInjured(realRecord) || isPlayerInjured(player) || matchingPersonRecords.some(pl => isPlayerInjured(pl));

      const tempLoan = matchingPersonRecords.find(pl => pl.status === 'loan_temporary' && pl.teamId !== baseTeamId);
      const seasonLoan = matchingPersonRecords.find(pl => pl.status === 'loan_season' && pl.teamId !== baseTeamId);
      const activeLoan = tempLoan || seasonLoan;
      const resolvedSeasonalId =
        (seasonLoan?.teamId) ||
        (tempLoan?.seasonalTeamId && tempLoan.seasonalTeamId !== baseTeamId && tempLoan.seasonalTeamId !== tempLoan.teamId
          ? tempLoan.seasonalTeamId
          : undefined);

      const rawStatus = statusOverride || (isVirtual ? 'return_available' : (realRecord.status || 'squad'));
      let effectiveStatus: PlayerStatus = rawStatus === 'injured' ? (realRecord.originalTeamId && realRecord.originalTeamId !== realRecord.teamId ? 'loan_season' : 'squad') : rawStatus;
      let initialDestTeamId: string | undefined = undefined;
      let initialSporadicOriginId: string | undefined = resolvedSeasonalId || baseTeamId;

      if (effectiveStatus === 'return_available' || effectiveStatus === 'loan_available') {
        if (activeLoan) {
          effectiveStatus = activeLoan.status;
          initialDestTeamId = activeLoan.teamId;
        } else {
          effectiveStatus = 'squad';
        }
      } else if (effectiveStatus === 'loan_season') {
        if (tempLoan && realRecord.teamId !== tempLoan.teamId) {
          // Opened from seasonal team while away on temporary loan
          effectiveStatus = 'loan_temporary';
          initialDestTeamId = tempLoan.teamId;
          initialSporadicOriginId = realRecord.teamId;
        } else {
          initialDestTeamId = realRecord.teamId !== baseTeamId ? realRecord.teamId : seasonLoan?.teamId;
        }
      } else if (effectiveStatus === 'loan_temporary') {
        initialDestTeamId = realRecord.teamId !== baseTeamId ? realRecord.teamId : tempLoan?.teamId;
      } else {
        initialDestTeamId = activeLoan?.teamId || undefined;
      }

      setIsEditingPlayer(player.id);
      setNewPlayerName(realRecord.name);
      setNewPlayerAlias(realRecord.alias || '');
      setNewPlayerNumber(realRecord.number);
      setNewPlayerPosition(normalizePlayerPosition(realRecord.position));
      setNewPlayerSecondaryPosition(realRecord.secondaryPosition);
      setNewPlayerSide(realRecord.side);
      setNewPlayerIsCaptain(realRecord.isCaptain || false);
      setNewPlayerGender(effectiveGender);
      setInitialEditPlayerGender(effectiveGender);
      setNewPlayerStrength(realRecord.strength !== undefined ? realRecord.strength : 5);
      setNewPlayerStatus(effectiveStatus);
      setNewPlayerIsInjured(injuredFlag);
      setNewPlayerOriginalTeamId(baseTeamId);
      setNewPlayerDestinationTeamId(initialDestTeamId);
      setNewPlayerSporadicOriginTeamId(initialSporadicOriginId);
      const initialLinked: Record<string, PlayerStatus> = {};
      matchingPersonRecords.forEach(pl => {
        const plBase: PlayerStatus = pl.status === 'injured'
          ? (pl.originalTeamId && pl.originalTeamId !== pl.teamId ? 'loan_season' : 'squad')
          : (pl.status || 'squad');
        initialLinked[pl.id] = pl.id === realRecord.id ? effectiveStatus : plBase;
      });
      setLinkedPlayerStatuses(initialLinked);
      setNewPlayerLinkedOriginPlayerId('');
      setNewPlayerTeamId(realRecord.teamId);
      setNewPlayerIdFcf(resolveValidFcfId(realRecord.idFcf, realRecord.name));
      setPlayerPhoto(realRecord.photoUrl || null);
    };

    const handleOpenAddPlayer = (teamId: string) => {
      const targetTeamObj = teams.find(tm => tm.id === teamId);
      const defaultGender: 'M' | 'F' = isFemaleTeam(targetTeamObj, competitions) ? 'F' : 'M';
      setIsAddingPlayer(teamId);
      setNewPlayerTeamId(teamId);
      setNewPlayerName('');
      setNewPlayerAlias('');
      setNewPlayerNumber(1);
      setNewPlayerPosition('LIBRE');
      setNewPlayerSecondaryPosition(undefined);
      setNewPlayerSide(undefined);
      setNewPlayerIsCaptain(false);
      setNewPlayerGender(defaultGender);
      setInitialEditPlayerGender(defaultGender);
      setNewPlayerStrength(5);
      setNewPlayerStatus('squad');
      setNewPlayerIsInjured(false);
      setNewPlayerOriginalTeamId(teamId);
      setNewPlayerDestinationTeamId(undefined);
      setNewPlayerSporadicOriginTeamId(teamId);
      setLinkedPlayerStatuses({});
      setNewPlayerLinkedOriginPlayerId('');
      setNewPlayerIdFcf('');
      setPlayerPhoto(null);
    };
 
   const [selectedAuditTeam, setSelectedAuditTeam] = useState<Team | null>(null);
   const [technicalTeam, setTechnicalTeam] = useState<TechnicalMember[]>([]);
  const [editingEvent, setEditingEvent] = useState<MatchEvent | null>(null);
  const [matchSettings, setMatchSettings] = useState(() => {
    try {
      const saved = safeLocalStorage.getItem('futsal_match_settings');
      const parsed = saved ? JSON.parse(saved) : null;
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
        ? parsed
        : { periods: 2, periodDuration: 25 };
    } catch (e) {
      return { periods: 2, periodDuration: 25 };
    }
  });

  const [liveViewLayout, setLiveViewLayout] = useState<LiveViewLayout>(() => {
    const saved = safeLocalStorage.getItem('futsal_live_view_layout');
    if (saved === 'A' || saved === 'B' || saved === 'C') return saved as LiveViewLayout;
    return 'C';
  });

  const [pitchColor, setPitchColor] = useState<'blue' | 'green' | 'parquet' | 'black'>(() => {
    const saved = safeLocalStorage.getItem('futsal_pitch_color');
    if (saved === 'blue' || saved === 'green' || saved === 'parquet' || saved === 'black') {
      return saved;
    }
    return 'blue';
  });

  const [pitchView, setPitchView] = useState<'full' | 'half'>(() => {
    const saved = safeLocalStorage.getItem('futsal_pitch_view');
    return saved === 'full' ? 'full' : 'half';
  });

  const [pitchRotationDefault, setPitchRotationDefault] = useState<0 | 90 | 180 | 270>(() => {
    const saved = safeLocalStorage.getItem('futsal_pitch_rotation_default');
    if (saved === '0' || saved === '90' || saved === '180' || saved === '270') {
      return parseInt(saved, 10) as 0 | 90 | 180 | 270;
    }
    return 0;
  });

  const [isFullscreen, setIsFullscreen] = useState(() => isFullscreenActive());

  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(isFullscreenActive());
    };

    setIsFullscreen(isFullscreenActive());
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    document.addEventListener('webkitfullscreenchange', handleFullscreenChange);
    document.addEventListener('mozfullscreenchange', handleFullscreenChange);
    document.addEventListener('MSFullscreenChange', handleFullscreenChange);

    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      document.removeEventListener('webkitfullscreenchange', handleFullscreenChange);
      document.removeEventListener('mozfullscreenchange', handleFullscreenChange);
      document.removeEventListener('MSFullscreenChange', handleFullscreenChange);
    };
  }, []);
  const [pitchRotationAlternative, setPitchRotationAlternative] = useState<0 | 90 | 180 | 270>(() => {
    const saved = safeLocalStorage.getItem('futsal_pitch_rotation_alternative');
    if (saved === '0' || saved === '90' || saved === '180' || saved === '270') {
      return parseInt(saved, 10) as 0 | 90 | 180 | 270;
    }
    return 0;
  });

  const [navPosition, setNavPosition] = useState<NavPosition>(() => {
    return (safeLocalStorage.getItem('futsal_nav_position') as NavPosition) || 'fullscreen';
  });

  const [navButtonPosition, setNavButtonPosition] = useState<NavButtonPosition>(() => {
    return (safeLocalStorage.getItem('futsal_nav_button_position') as NavButtonPosition) || 'bottom-right';
  });

  const [navIconScale, setNavIconScale] = useState<NavIconScale>(() => {
    return (safeLocalStorage.getItem('futsal_nav_icon_scale') as NavIconScale) || 'normal';
  });

  useEffect(() => {
    safeLocalStorage.setItem('futsal_live_view_layout', liveViewLayout);
  }, [liveViewLayout]);

  useEffect(() => {
    safeLocalStorage.setItem('futsal_pitch_color', pitchColor);
  }, [pitchColor]);

  const prevPitchViewRef = useRef<'full' | 'half'>(pitchView);
  useEffect(() => {
    safeLocalStorage.setItem('futsal_pitch_view', pitchView);
    const prevView = prevPitchViewRef.current;
    if (prevView !== pitchView) {
      prevPitchViewRef.current = pitchView;
      setPitchPlayerSlots(prevSlots => {
        const keys = Object.keys(prevSlots);
        if (keys.length === 0) return prevSlots;
        const translated: Record<string, string> = {};
        for (const pId of keys) {
          translated[pId] = convertSlotKeyForPitchView(prevSlots[pId], prevView, pitchView);
        }
        return translated;
      });
    }
  }, [pitchView]);

  const liveMatchTactics = useMemo(() => {
    if (!match) return undefined;
    const isValidArray = (arr: unknown) =>
      Array.isArray(arr) &&
      arr.some(p => Boolean(p && typeof p === 'object' && Number.isFinite(Number((p as any).x)) && Number.isFinite(Number((p as any).y))));
    const myTeamId = match.isMyTeamLocal !== false ? match.teamAId : match.teamBId;
    const teamObj = teams.find(tm => tm && tm.id === myTeamId);
    const teamForm = formations.find(f => f && f.teamId === myTeamId);
    const hasMatchTactics = Boolean(
      isValidArray(match.tactics) ||
      (Array.isArray(match.tacticsHalf) && match.tacticsHalf.length === 5 && isValidArray(match.tacticsHalf)) ||
      (Array.isArray(match.tacticsFull) && match.tacticsFull.length === 5 && isValidArray(match.tacticsFull))
    );
    if (hasMatchTactics) {
      return resolveTacticsForPitchView(match, pitchView, DEFAULT_TACTICS_POSITIONS);
    }
    if (teamForm?.positions && Array.isArray(teamForm.positions) && teamForm.positions.length === 5 && isValidArray(teamForm.positions)) {
      return resolveTacticsForPitchView(
        { tactics: teamForm.positions, tacticsPitchView: teamForm.pitchView },
        pitchView,
        DEFAULT_TACTICS_POSITIONS
      );
    }
    if (teamObj && (isValidArray(teamObj.tactics) || isValidArray(teamObj.tacticsHalf) || isValidArray(teamObj.tacticsFull))) {
      return resolveTacticsForPitchView(teamObj, pitchView, DEFAULT_TACTICS_POSITIONS);
    }
    return undefined;
  }, [
    match?.tactics,
    match?.tacticsPitchView,
    match?.tacticsHalf,
    match?.tacticsFull,
    match?.isMyTeamLocal,
    match?.teamAId,
    match?.teamBId,
    formations,
    teams,
    pitchView,
  ]);

  useEffect(() => {
    safeLocalStorage.setItem('futsal_pitch_rotation_default', pitchRotationDefault.toString());
  }, [pitchRotationDefault]);

  useEffect(() => {
    safeLocalStorage.setItem('futsal_pitch_rotation_alternative', pitchRotationAlternative.toString());
  }, [pitchRotationAlternative]);

  useEffect(() => {
    safeLocalStorage.setItem('futsal_nav_position', navPosition);
  }, [navPosition]);

  useEffect(() => {
    safeLocalStorage.setItem('futsal_nav_button_position', navButtonPosition);
  }, [navButtonPosition]);

  useEffect(() => {
    safeLocalStorage.setItem('futsal_nav_icon_scale', navIconScale);
  }, [navIconScale]);

  const [liveAvatarSettings, setLiveAvatarSettings] = useState<LiveAvatarSettings>(() => {
    try {
      const saved = safeLocalStorage.getItem('futsal_live_avatar_settings');
      if (saved) {
        return { ...DEFAULT_LIVE_AVATAR_SETTINGS, ...JSON.parse(saved) };
      }
    } catch (e) {
      console.error('Error loading live avatar settings:', e);
    }
    return DEFAULT_LIVE_AVATAR_SETTINGS;
  });

  useEffect(() => {
    try {
      safeLocalStorage.setItem('futsal_live_avatar_settings', JSON.stringify(liveAvatarSettings));
    } catch (e) {
      console.error('Error saving live avatar settings:', e);
    }
  }, [liveAvatarSettings]);

  const effectiveLiveAvatarSettings = useMemo<LiveAvatarSettings>(() => {
    if (!match?.fatigueControl) return liveAvatarSettings;
    return {
      ...liveAvatarSettings,
      ...match.fatigueControl,
    };
  }, [liveAvatarSettings, match?.fatigueControl]);

  const [showRealClockInLive, setShowRealClockInLive] = useState<boolean>(() => {
    const saved = safeLocalStorage.getItem('futsal_show_real_clock_marks');
    if (saved !== null) {
      return saved === 'true';
    }
    return false;
  });

  useEffect(() => {
    safeLocalStorage.setItem('futsal_show_real_clock_marks', showRealClockInLive.toString());
  }, [showRealClockInLive]);

  const [showLivePassingBall, setShowLivePassingBall] = useState<boolean>(() => {
    const saved = safeLocalStorage.getItem('futsal_show_live_passing_ball');
    if (saved !== null) {
      return saved === 'true';
    }
    return true;
  });

  useEffect(() => {
    safeLocalStorage.setItem('futsal_show_live_passing_ball', showLivePassingBall.toString());
  }, [showLivePassingBall]);

  const [appIconId, setAppIconId] = useState<string>(() => {
    return safeLocalStorage.getItem('futsal_app_icon_id') || 'option1';
  });

  const [customAppIcon, setCustomAppIcon] = useState<string | null>(() => {
    return safeLocalStorage.getItem('futsal_custom_app_icon') || null;
  });

  useEffect(() => {
    const loadSavedAppIcon = async () => {
      try {
        const savedId = await get('futsal_app_icon_id');
        if (savedId) setAppIconId(savedId);
        const savedCustom = await get('futsal_custom_app_icon');
        if (savedCustom) setCustomAppIcon(savedCustom);
      } catch (e) {
        console.error('Error loading app icon from IDB:', e);
      }
    };
    loadSavedAppIcon();
  }, []);

  const resolvedClubLogo = useMemo(
    () => teams?.find(t => !t.isRival && t.logoUrl)?.logoUrl || teams?.find(t => t.logoUrl)?.logoUrl || null,
    [teams]
  );

  const clubHeaderLogoSrc = useMemo(() => {
    const primaryClubLogo = clubProfile?.logoUrl || clubProfile?.appIconUrl || resolvedClubLogo;
    if (appIconId === 'custom' && customAppIcon) return customAppIcon;
    return primaryClubLogo || getAppIconSrc(appIconId, customAppIcon, resolvedClubLogo);
  }, [appIconId, customAppIcon, clubProfile?.logoUrl, clubProfile?.appIconUrl, resolvedClubLogo]);

  useEffect(() => {
    safeLocalStorage.setItem('futsal_app_icon_id', appIconId);
    set('futsal_app_icon_id', appIconId).catch(console.error);

    const iconSrc = getAppIconSrc(appIconId, customAppIcon, resolvedClubLogo);
    updatePWAIconCacheAndManifest(iconSrc);
  }, [appIconId, customAppIcon, resolvedClubLogo]);

  useEffect(() => {
    if (customAppIcon) {
      safeLocalStorage.setItem('futsal_custom_app_icon', customAppIcon);
      set('futsal_custom_app_icon', customAppIcon).catch(console.error);
    }
  }, [customAppIcon]);

  const [importedFileName, setImportedFileName] = useState<string | null>(() => {
    try {
      return safeLocalStorage.getItem('futsal_imported_file_name') || null;
    } catch (e) {
      return null;
    }
  });

  useEffect(() => {
    try {
      if (importedFileName) {
        safeLocalStorage.setItem('futsal_imported_file_name', importedFileName);
      } else {
        safeLocalStorage.removeItem('futsal_imported_file_name');
      }
    } catch (e) {
      console.error('Error saving importedFileName:', e);
    }
  }, [importedFileName]);

  const [isEndMatchModalOpen, setIsEndMatchModalOpen] = useState(false);
  const [showMatchFinishAnimation, setShowMatchFinishAnimation] = useState(false);

  // Si el partido está finalizado ('FINISHED'):
  // Al salir de la pestaña 'live' (por ejemplo al ir a ajustes para exportar o a otra sección)
  // o al regresar a 'live', liberamos el partido activo (setMatch(null)) para que se muestre
  // la pantalla de bienvenida.
  useEffect(() => {
    if (match && match.status === 'FINISHED' && !showMatchFinishAnimation) {
      if (activeTab !== 'live') {
        setMatch(null);
      } else {
        // Si estamos en 'live' y no se está mostrando la animación de celebración,
        // volver a la pantalla de bienvenida si ya finalizó
        setMatch(null);
      }
    }
  }, [activeTab, match?.status, showMatchFinishAnimation]);
  const [isPenaltyShootoutActive, setIsPenaltyShootoutActive] = useState(false);
  const [isSelectingTeamForGoal, setIsSelectingTeamForGoal] = useState(false);
  const [selectingTeamForGoal, setSelectingTeamForGoal] = useState<'A' | 'B' | null>(null);
  const [isSelectingTeamForTimeout, setIsSelectingTeamForTimeout] = useState(false);
  const [isSelectingPlayerForGoal, setIsSelectingPlayerForGoal] = useState(false);
  const [isAskingForAssist, setIsAskingForAssist] = useState(false);
  const [isSelectingPlayerForAssist, setIsSelectingPlayerForAssist] = useState(false);
  const [pendingGoalScorerId, setPendingGoalScorerId] = useState<string | null>(null);
  const [isOwnGoalSelected, setIsOwnGoalSelected] = useState(false);
  const [isTimerRunning, setIsTimerRunning] = useState(() => {
    try {
      return safeLocalStorage.getItem('futsal_is_timer_running') === 'true';
    } catch (e) {
      return false;
    }
  });

  useEffect(() => {
    try {
      safeLocalStorage.setItem('futsal_is_timer_running', isTimerRunning.toString());
    } catch (e) {
      console.error('Error saving isTimerRunning:', e);
    }
  }, [isTimerRunning]);
  const [isRestartingMatch, setIsRestartingMatch] = useState(false);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [manualEventTime, setManualEventTime] = useState<number>(0);
  const [manualEventPeriod, setManualEventPeriod] = useState<number>(1);
  const [manualEventIsBreak, setManualEventIsBreak] = useState<boolean>(false);
  const [isAddingManualEvent, setIsAddingManualEvent] = useState(false);
  const [manualEventType, setManualEventType] = useState<MatchEvent['type']>('GOAL');
  const [manualEventIsStarter, setManualEventIsStarter] = useState(false);
  const [manualEventIsCaptain, setManualEventIsCaptain] = useState(false);
  const [manualEventPlayerId, setManualEventPlayerId] = useState<string>('');
  const [manualEventRelatedPlayerId, setManualEventRelatedPlayerId] = useState<string>('');
  const [manualEventFoulType, setManualEventFoulType] = useState<string>('');

  // Load from local storage on init (Optimized for instant UI render without freezing)
  useEffect(() => {
    const withTimeout = <T,>(promise: Promise<T>, ms: number, fallback: T): Promise<T> => {
      let timer: ReturnType<typeof setTimeout> | undefined;
      return Promise.race([
        promise.catch(() => fallback),
        new Promise<T>((resolve) => {
          timer = setTimeout(() => resolve(fallback), ms);
        }),
      ]).finally(() => {
        if (timer !== undefined) clearTimeout(timer);
      });
    };

    const loadData = async () => {
      try {
        setIsLoading(true);
        // Try loading from IndexedDB first with bounded timeout so stalled IDB never leaves blank/loading screen
        const [rawDbTeams, rawDbPlayers, rawDbMatches, rawDbFormations, rawDbCompetitions] = await Promise.all([
          withTimeout(localDataService.getAll('teams'), 4500, [] as Team[]),
          withTimeout(localDataService.getAll('players'), 4500, [] as Player[]),
          withTimeout(localDataService.getAll('matches'), 4500, [] as Match[]),
          withTimeout(localDataService.getAll('formations'), 4500, [] as Formation[]),
          withTimeout(localDataService.getAll('competitions'), 4500, [] as Competition[]),
        ]);
        let dbTeams = Array.isArray(rawDbTeams) ? rawDbTeams : [];
        let dbPlayers = Array.isArray(rawDbPlayers) ? rawDbPlayers : [];
        let dbMatches = Array.isArray(rawDbMatches) ? rawDbMatches : [];
        let dbFormations = Array.isArray(rawDbFormations) ? rawDbFormations : [];
        let dbCompetitions = Array.isArray(rawDbCompetitions) ? rawDbCompetitions : [];

        // Fallback to localStorage if IndexedDB is empty (migration)
        if (dbTeams.length === 0 && dbPlayers.length === 0 && dbMatches.length === 0) {
          let lsTeams = [];
          try {
            const saved = safeLocalStorage.getItem('futsal_teams');
            lsTeams = saved ? JSON.parse(saved) : [];
          } catch (e) {
            console.error('Error parsing futsal_teams:', e);
          }
          let lsPlayers = [];
          try {
            const saved = safeLocalStorage.getItem('futsal_players');
            lsPlayers = saved ? JSON.parse(saved) : [];
          } catch (e) {
            console.error('Error parsing futsal_players:', e);
          }
          let lsMatches = [];
          try {
            const saved = safeLocalStorage.getItem('futsal_matches');
            lsMatches = saved ? JSON.parse(saved) : [];
          } catch (e) {
            console.error('Error parsing futsal_matches:', e);
          }
          let lsFormations = [];
          try {
            const saved = safeLocalStorage.getItem('futsal_formations');
            lsFormations = saved ? JSON.parse(saved) : [];
          } catch (e) {
            console.error('Error parsing futsal_formations:', e);
          }
          
          if (Array.isArray(lsTeams)) dbTeams = Array.from(new Map(lsTeams.filter(Boolean).map((t: Team) => [t.id, t])).values());
          if (Array.isArray(lsPlayers)) dbPlayers = Array.from(new Map(lsPlayers.filter(Boolean).map((p: Player) => [p.id, p])).values());
          if (Array.isArray(lsMatches)) dbMatches = Array.from(new Map(lsMatches.filter(Boolean).map((m: Match) => [m.id, m])).values());
          if (Array.isArray(lsFormations)) dbFormations = Array.from(new Map(lsFormations.filter(Boolean).map((f: Formation) => [f.id, f])).values());
          
          // Migrate to IndexedDB
          if (dbTeams.length > 0) await withTimeout(localDataService.saveAll('teams', dbTeams), 2500, undefined);
          if (dbPlayers.length > 0) await withTimeout(localDataService.saveAll('players', dbPlayers), 2500, undefined);
          if (dbMatches.length > 0) await withTimeout(localDataService.saveAll('matches', dbMatches), 2500, undefined);
          if (dbFormations.length > 0) await withTimeout(localDataService.saveAll('formations', dbFormations), 2500, undefined);
        }

        // Check for backup folder and load if exists (bounded timeout so FileSystem handles never hang boot)
        try {
          const { hasBackupFolder, loadAppStateFromLocal } = await withTimeout(
            importWithRetry(() => import('./services/fileService')),
            4000,
            null as any
          ) || {};
          if (typeof hasBackupFolder === 'function' && typeof loadAppStateFromLocal === 'function') {
            const hasFolder = await withTimeout(hasBackupFolder(), 2000, false);
            if (hasFolder) {
              const savedState = await withTimeout(loadAppStateFromLocal(currentUser), 4000, null);
              if (savedState) {
                if (Array.isArray(savedState.teams)) dbTeams = Array.from(new Map(savedState.teams.filter(Boolean).map(t => [t.id, t])).values());
                if (Array.isArray(savedState.players)) dbPlayers = Array.from(new Map(savedState.players.filter(Boolean).map(p => [p.id, p])).values());
                if (Array.isArray(savedState.competitions)) dbCompetitions = Array.from(new Map(savedState.competitions.filter(Boolean).map(c => [c.id, c])).values());
                
                const allMatches = [...(Array.isArray(savedState.history) ? savedState.history : []), ...(Array.isArray(savedState.matches) ? savedState.matches : [])];
                if (allMatches.length > 0) {
                  dbMatches = Array.from(new Map(allMatches.filter(Boolean).map(m => [m.id, m])).values());
                }
              }
            }
          }
        } catch (backupError) {
          console.error('Error loading from backup:', backupError);
        }

        // Filter out previously deleted entities from loaded data
        let savedDeleted: DeletedEntityIds = {};
        try {
          const raw = safeLocalStorage.getItem('futsal_deleted_entity_ids');
          const parsed = raw ? JSON.parse(raw) : null;
          if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
            savedDeleted = parsed;
          }
        } catch (e) {}

        // Ensure Claudia Cortés or any related IDs are NEVER suppressed by deletedPlayers
        if (savedDeleted.players && Array.isArray(savedDeleted.players)) {
          const claudiaIdsInDb = dbPlayers.filter(p => /claudia/i.test(p?.name || '')).map(p => p.id);
          const claudiaIdSet = new Set(claudiaIdsInDb);
          const cleaned = savedDeleted.players.filter(id => !claudiaIdSet.has(id) && !/claudia/i.test(id));
          if (cleaned.length !== savedDeleted.players.length) {
            savedDeleted.players = cleaned;
            safeLocalStorage.setItem('futsal_deleted_entity_ids', JSON.stringify(savedDeleted));
          }
        }

        const deletedTeams = new Set(Array.isArray(savedDeleted.teams) ? savedDeleted.teams : []);
        const deletedPlayers = new Set(Array.isArray(savedDeleted.players) ? savedDeleted.players : []);
        const deletedMatches = new Set(Array.isArray(savedDeleted.matches) ? savedDeleted.matches : []);
        const deletedCompetitions = new Set(Array.isArray(savedDeleted.competitions) ? savedDeleted.competitions : []);

        dbTeams = dbTeams.filter((t: Team) => t && t.id && !deletedTeams.has(t.id));
        dbPlayers = dbPlayers.filter((p: Player) => p && p.id && (!deletedPlayers.has(p.id) || /claudia/i.test(p.name || '')));
        dbMatches = dbMatches.filter((m: Match) => m && m.id && !deletedMatches.has(m.id));
        dbMatches = await withTimeout(deduplicateGlobalMatches(dbMatches), 3000, dbMatches);
        dbCompetitions = dbCompetitions.filter((c: Competition) => c && c.id && !deletedCompetitions.has(c.id));

        // Normalize competition season IDs (22 = 2026-2027, 21 = 2025-2026)
        let compsSanitized = false;
        dbCompetitions = dbCompetitions.map((c: Competition) => {
          const rawTid = String(c.temporadaId || c.fcfSeasonId || c.season || '22').trim();
          const normTid = seasonYearToFcfTemporadaId(rawTid);
          const normSeason = resolveSeasonYearFromId(normTid);
          if (c.temporadaId !== normTid || c.fcfSeasonId !== normTid || c.season !== normSeason) {
            compsSanitized = true;
            return {
              ...c,
              temporadaId: normTid,
              fcfSeasonId: normTid,
              season: normSeason
            };
          }
          return c;
        });

        // Preserve all synced league jornadas and standings across app restarts; strip jornada from friendlies/cups and clear fabricated convocationTime
        let matchesSanitized = false;
        dbMatches = dbMatches.map((m: Match) => {
          if (!m) return m;
          let updated = m;
          const sanitizedFuture = sanitizeFutureUnplayedMatch(updated);
          if (sanitizedFuture !== updated) {
            updated = sanitizedFuture;
            matchesSanitized = true;
          }
          if (updated.convocationTime !== undefined) {
            const { convocationTime: _drop, ...rest } = updated as any;
            updated = rest;
            matchesSanitized = true;
          }
          if (!updated.hasLiveStatsRecorded) {
            const isFriendlyOrCup = updated.eventType === 'AMISTOSO' || updated.eventType === 'CAMPEONATO' || (updated.eventType as any) === 'TORNEO' || /amisto|amistós|copa/i.test(String(updated.eventTitle || ''));
            if (isFriendlyOrCup && updated.jornada !== undefined) {
              matchesSanitized = true;
              updated = { ...updated, jornada: undefined };
            }
          }
          return updated;
        });

        if (matchesSanitized) {
          localDataService.saveAll('matches', dbMatches).catch(() => {});
        }

        let teamsSanitized = false;
        dbTeams = dbTeams.map((t: Team) => {
          let updatedLogo = t.logoUrl;
          if (t.isRival && (!updatedLogo || updatedLogo.trim() === '' || updatedLogo.includes('default.png') || updatedLogo.includes('lklklk'))) {
            const resolved = formatFcfShieldUrl(t.name);
            if (resolved && !resolved.includes('default.png')) {
              updatedLogo = resolved;
            }
          }
          if (t.logoUrl?.includes('lklklk') || (t.name?.toLowerCase().includes('lloret') && !t.name?.toLowerCase().includes('femeni') && t.logoUrl?.includes('lklklk'))) {
            updatedLogo = 'https://files.fcf.cat/escudos/clubes/escudos/00100_0000756525_lloretcfs_200x200.png';
          }
          if (t.name?.toLowerCase().includes('santa susan') && (!t.logoUrl || t.logoUrl.includes('malgrat'))) {
            updatedLogo = 'https://files.fcf.cat/escudos/clubes/escudos/00100_0000830132_ss_futsal_200.png';
          }
          if (updatedLogo !== t.logoUrl) {
            teamsSanitized = true;
            return { ...t, logoUrl: updatedLogo };
          }
          return t;
        });
        if (teamsSanitized) {
          localDataService.saveAll('teams', dbTeams).catch(() => {});
        }

        dbCompetitions = dbCompetitions.map((c: Competition) => {
          if (c.fcfStandings && Array.isArray(c.fcfStandings)) {
            let modified = false;
            const updatedStandings = c.fcfStandings.map((s: any) => {
              let escudo = s.escudo;
              if (escudo?.includes('lklklk') || (s.teamName?.toLowerCase().includes('lloret') && !s.teamName?.toLowerCase().includes('femeni') && (!escudo || escudo.includes('lklklk')))) {
                escudo = 'https://files.fcf.cat/escudos/clubes/escudos/00100_0000756525_lloretcfs_200x200.png';
                modified = true;
              }
              if (s.teamName?.toLowerCase().includes('santa susan') && (!escudo || escudo.includes('malgrat'))) {
                escudo = 'https://files.fcf.cat/escudos/clubes/escudos/00100_0000830132_ss_futsal_200.png';
                modified = true;
              }
              return modified ? { ...s, escudo } : s;
            });
            if (modified) {
              compsSanitized = true;
              return { ...c, fcfStandings: updatedStandings };
            }
          }
          return c;
        });

        if (compsSanitized) {
          localDataService.saveAll('competitions', dbCompetitions).catch(() => {});
        }

        // Filter out legacy template mock players while preserving all real authentic players
        const legacyClonedNames = new Set([
          'marc vila puig', 'pol casas serra', 'jan rovira comas', 'biel prat soler',
          'alex font marti', 'nil pujol roca', 'pau masague bosch', 'oriol vidal planas',
          'arnau sala valls', 'joan costa ruiz', 'eric torres pla', 'marti ferrer colom',
          'hugo sanchez mora', 'adrian gomez vera', 'lucas navarro gil', 'david romero cano',
          'sergi molina boix'
        ]);

        const prevPlayerCount = dbPlayers.length;
        dbPlayers = dbPlayers.filter(p => !legacyClonedNames.has((p.name || '').toLowerCase().trim()));
        if (dbPlayers.length !== prevPlayerCount) {
          localDataService.saveAll('players', dbPlayers).catch(() => {});
        }

        // Sanitize orphaned players: reattach only when originalTeamId or canonical category matches explicitly (never dump onto an arbitrary club team)
        const validTeamIds = new Set(dbTeams.map((t: Team) => t.id));
        const hasAnyOrphan = dbPlayers.some((p: Player) => !p.teamId || !validTeamIds.has(p.teamId));
        if (hasAnyOrphan) {
          const orphanCount = dbPlayers.filter((p: Player) => !p.teamId || !validTeamIds.has(p.teamId)).length;
          console.log(`[FutSalApp] Sanitizing ${orphanCount} orphaned player(s) during data load`);
          const trulyOrphanIds: string[] = [];
          dbPlayers = dbPlayers.map((op: Player) => {
            if (op.teamId && validTeamIds.has(op.teamId)) return op;
            const isClaudia = /claudia/i.test(op.name || '');
            const byOriginalTeam = op.originalTeamId && validTeamIds.has(op.originalTeamId)
              ? dbTeams.find((t: Team) => t.id === op.originalTeamId && !t.isRival)
              : undefined;
            const fallbackTeam = byOriginalTeam || (isClaudia
              ? dbTeams.find((t: Team) => !t.isRival && (t.category === 'Cadete' || /cadet/i.test(t.category || '') || /cadet/i.test(t.name || '')) && (t.letter === 'B' || /\bB\b/i.test(t.name || '') || /cadet.*b/i.test(t.name || '')))
                || dbTeams.find((t: Team) => !t.isRival && (t.category === 'Cadete' || /cadet/i.test(t.category || '')))
              : ((op as any).category
                  ? dbTeams.find((t: Team) => !t.isRival && t.category && toCanonicalTeamCategory(t.category).toLowerCase() === toCanonicalTeamCategory(String((op as any).category)).toLowerCase())
                  : undefined));

            if (fallbackTeam) {
              return {
                ...op,
                teamId: fallbackTeam.id,
                originalTeamId: op.originalTeamId || fallbackTeam.id,
                ...(isClaudia ? { status: 'squad' as PlayerStatus, manuallyDropped: false } : {})
              };
            } else {
              trulyOrphanIds.push(op.id);
              return op;
            }
          });

          if (trulyOrphanIds.length > 0) {
            recordDeletedEntities('players', trulyOrphanIds);
            for (const oid of trulyOrphanIds) {
              await localDataService.remove('players', oid).catch(() => {});
            }
            const trulyOrphanSet = new Set(trulyOrphanIds);
            dbPlayers = dbPlayers.filter((p: Player) => !trulyOrphanSet.has(p.id));
          }
          await localDataService.saveAll('players', dbPlayers).catch(() => {});
        }

        // RESTORE & GUARANTEE CLAUDIA CORTÉS IN CADETE B
        let playersStatusSanitized = false;
        const cadeteBTeam = dbTeams.find((t: Team) => 
          !t.isRival && 
          (t.category === 'Cadete' || /cadet/i.test(t.category || '') || /cadet/i.test(t.name || '')) &&
          (t.letter === 'B' || /\bB\b/i.test(t.name || '') || /cadet.*b/i.test(t.name || ''))
        ) || dbTeams.find((t: Team) => !t.isRival && (t.category === 'Cadete' || /cadet/i.test(t.category || '')));

        if (cadeteBTeam) {
          const claudiaIdx = dbPlayers.findIndex(p => /claudia/i.test(p.name || ''));
          if (claudiaIdx >= 0) {
            const existingClaudia = dbPlayers[claudiaIdx];
            const validClaudiaFcf = resolveValidFcfId(existingClaudia.idFcf, existingClaudia.name);
            if (
              existingClaudia.teamId !== cadeteBTeam.id ||
              existingClaudia.originalTeamId !== cadeteBTeam.id ||
              existingClaudia.status !== 'squad' ||
              existingClaudia.manuallyDropped !== false ||
              existingClaudia.idFcf !== validClaudiaFcf
            ) {
              dbPlayers = [
                ...dbPlayers.slice(0, claudiaIdx),
                {
                  ...existingClaudia,
                  teamId: cadeteBTeam.id,
                  originalTeamId: cadeteBTeam.id,
                  status: 'squad',
                  manuallyDropped: false,
                  idFcf: validClaudiaFcf
                },
                ...dbPlayers.slice(claudiaIdx + 1)
              ];
              playersStatusSanitized = true;
            }
          } else {
            const claudiaName = 'Claudia Cortés';
            const { generatePlayerAvatarPng } = await importWithRetry(() => import('./utils/crestCanvasGenerator'));
            const recreatedClaudia: Player = {
              id: 'player_claudia_cortes_cadeteb',
              teamId: cadeteBTeam.id,
              originalTeamId: cadeteBTeam.id,
              name: claudiaName,
              number: 0,
              position: 'ALA',
              status: 'squad',
              isCaptain: false,
              photoUrl: generatePlayerAvatarPng(0, claudiaName, cadeteBTeam.primaryColor || '#10b981'),
              stats: { goals: 0, assists: 0, yellowCards: 0, redCards: 0, fouls: 0, minutesPlayed: 0, matchesPlayed: 0 },
              idFcf: resolveValidFcfId(undefined, claudiaName)
            };
            dbPlayers = [...dbPlayers, recreatedClaudia];
            playersStatusSanitized = true;
          }
        }

        let loadedClubProfile: ClubProfile | null = clubProfile;
        try {
          const savedClub = await get('futsal_club_profile');
          if (savedClub && (savedClub.name || savedClub.logoUrl || savedClub.fcfClubCode || savedClub.fcfRealCode || savedClub.fcfClubId)) {
            loadedClubProfile = savedClub;
            setClubProfile(savedClub);
          }
        } catch (e) {
          console.error('Error loading club profile from idb:', e);
        }

        // Sanitize any invalid cross-season / cross-club / downward-category loan records, wrongly labeled 'return_available' status,
        // restore any auto-dropped players, and guarantee valid idFcf
        dbPlayers = dbPlayers.map((p: Player) => {
          let updated = p;
          const hasCrossTeamOrigin = Boolean(updated.originalTeamId && updated.originalTeamId !== updated.teamId);
          if (hasCrossTeamOrigin || updated.status === 'loan_available') {
            const curTeam = dbTeams.find((tm: Team) => tm.id === updated.teamId);
            const origTeam = updated.originalTeamId ? dbTeams.find((tm: Team) => tm.id === updated.originalTeamId) : undefined;
            const eligCheck = (hasCrossTeamOrigin && origTeam && curTeam)
              ? validateLoanEligibility(origTeam, curTeam, dbCompetitions, loadedClubProfile, updated, dbMatches)
              : null;
            const invalidCrossSeasonOrCategory =
              (eligCheck && !eligCheck.allowed && Boolean(origTeam?.isRival || curTeam?.isRival || eligCheck.errorCode !== 'NOT_MY_CLUB')) ||
              (updated.status === 'loan_available' && (!updated.originalTeamId || updated.originalTeamId === updated.teamId));
            if (invalidCrossSeasonOrCategory) {
              playersStatusSanitized = true;
              const keepManuallyDropped = updated.status === 'dropped' && Boolean(updated.manuallyDropped);
              updated = {
                ...updated,
                status: keepManuallyDropped ? ('dropped' as PlayerStatus) : ('squad' as PlayerStatus),
                manuallyDropped: keepManuallyDropped ? true : updated.manuallyDropped,
                isInjured: keepManuallyDropped ? false : updated.isInjured,
                originalTeamId: undefined,
                destinationTeamId: undefined,
                seasonalTeamId: undefined,
                loanStartDate: undefined,
                loanEndDate: undefined
              };
            }
          }
          if (updated.status === 'return_available') {
            const isActivelyLoaned = isPlayerActivelyLoanedOutFromTeam(updated, updated.teamId, dbPlayers, dbTeams, dbCompetitions, dbMatches);
            if (!isActivelyLoaned) {
              playersStatusSanitized = true;
              updated = { ...updated, status: 'squad' as PlayerStatus, originalTeamId: undefined };
            }
          }
          if (/claudia/i.test(updated.name || '') && updated.status === 'dropped') {
            playersStatusSanitized = true;
            updated = { ...updated, status: 'squad' as PlayerStatus, manuallyDropped: false };
          }
          const validFcf = resolveValidFcfId(updated.idFcf, updated.name);
          if (updated.idFcf !== validFcf) {
            playersStatusSanitized = true;
            updated = { ...updated, idFcf: validFcf };
          }
          return updated;
        });
        const droppedStartupAnchors = dbPlayers.filter((p: Player) => p.status === 'dropped' && Boolean(p.manuallyDropped));
        if (droppedStartupAnchors.length > 0) {
          dbPlayers = dbPlayers.map((sib: Player) => {
            if (sib.status === 'dropped' && sib.manuallyDropped && !sib.isInjured && !sib.seasonalTeamId && !sib.destinationTeamId) {
              return sib;
            }
            const sibTeam = dbTeams.find((tm: Team) => tm.id === sib.teamId);
            const sibFcf = (sib.idFcf || '').trim();
            const matchesDroppedAnchor = droppedStartupAnchors.some((anchor: Player) => {
              if (anchor.id === sib.id) return false;
              const anchorFcf = (anchor.idFcf || '').trim();
              const sameRealFcf = Boolean(anchorFcf && !anchorFcf.startsWith('FCF-') && sibFcf && !sibFcf.startsWith('FCF-') && anchorFcf === sibFcf);
              if (!sameRealFcf && !arePlayersMatchingByNameAndSurname(anchor, sib)) return false;
              const anchorTeam = dbTeams.find((tm: Team) => tm.id === anchor.teamId) ||
                (anchor.originalTeamId ? dbTeams.find((tm: Team) => tm.id === anchor.originalTeamId) : undefined);
              const anchorSeason = anchorTeam ? resolveTeamSeason(anchorTeam, dbCompetitions, dbMatches) : '';
              if (!anchorSeason || !sibTeam) return true;
              const explicitlyLinked =
                sib.originalTeamId === anchor.teamId ||
                anchor.originalTeamId === sib.teamId ||
                Boolean(anchor.originalTeamId && sib.originalTeamId === anchor.originalTeamId) ||
                sib.seasonalTeamId === anchor.teamId;
              if (explicitlyLinked && !sibTeam.season) return true;
              return resolveTeamSeason(sibTeam, dbCompetitions, dbMatches) === anchorSeason;
            });
            if (!matchesDroppedAnchor) return sib;
            playersStatusSanitized = true;
            return {
              ...sib,
              status: 'dropped' as PlayerStatus,
              manuallyDropped: true,
              isInjured: false,
              seasonalTeamId: undefined,
              destinationTeamId: undefined,
            };
          });
        }
        if (playersStatusSanitized) {
          localDataService.saveAll('players', dbPlayers).catch(() => {});
        }

        const historyMatches = dbMatches.filter((m: Match) => m.status !== 'LIVE' && m.status !== 'PAUSED' && m.status !== 'TIMEOUT');
        const liveMatch = dbMatches.find((m: Match) => ['LIVE', 'PAUSED', 'TIMEOUT'].includes(m.status));

        // INSTANT STATE UPDATE: Render UI immediately without freezing
        setTeams(dbTeams);
        setPlayers(dbPlayers);
        setFormations(dbFormations);
        setCompetitions(dbCompetitions);
        setHistory(historyMatches);
        if (liveMatch) setMatch(liveMatch);




        // Restore viewing match details if any
        try {
          const viewingMatchId = localStorage.getItem('futsal_viewing_match_id');
          if (viewingMatchId) {
            const viewingMatch = dbMatches.find(m => m.id === viewingMatchId);
            if (viewingMatch) setViewingMatchDetails(viewingMatch);
          }
        } catch (e) {
          console.error('Error restoring viewing match details:', e);
        }

        // Check if app is completely empty and hasn't shown import prompt
        if (dbTeams.length === 0 && dbPlayers.length === 0 && dbMatches.length === 0) {
          try {
            const hasSeenPrompt = localStorage.getItem('futsal_has_seen_import_prompt');
            if (hasSeenPrompt !== 'true') {
              setShowInitialImportPrompt(true);
              localStorage.setItem('futsal_has_seen_import_prompt', 'true');
            }
          } catch (e) {
            console.error('Error with import prompt flag:', e);
          }
        }
        // club profile already loaded above prior to player loan sanitization

        // Migration logic: Force normalization of team aliases to 'EFS [City]' format (v4)
        const migrationKey = 'futsal_alias_migration_v4';
        try {
          if (localStorage.getItem(migrationKey) !== 'done') {
            const clubForMigration = await get('futsal_club_profile');
            const { normalizeAllTeamAliases } = await import('./migrateAliases');
            await normalizeAllTeamAliases(clubForMigration || undefined);
            localStorage.setItem(migrationKey, 'done');
            const updatedTeams = await localDataService.getAll('teams');
            if (updatedTeams.length > 0) setTeams(updatedTeams);
          }
        } catch (e) {
          console.error('Migration v4 error:', e);
        }

        // Clean up legacy bloated localStorage items to free storage space
        safeLocalStorage.removeItem('futsal_teams');
        safeLocalStorage.removeItem('futsal_players');
        safeLocalStorage.removeItem('futsal_matches');
      } catch (error) {
        console.error('Error loading data:', error);
      } finally {
        isInitialDataLoadedRef.current = true;
        setIsLoading(false);
      }
    };
    
    loadData();
  }, []);

  // Background auto-sync on initial load if Drive is already connected - DISABLED to prevent rate-limit crashes on boot
  // useEffect(() => {
  //   if (isDriveConnected && !isLoading && isInitialDataLoadedRef.current && !hasAutoSyncedDriveRef.current) {
  //     hasAutoSyncedDriveRef.current = true;
  //     console.log('Performing initial non-destructive sync with Google Drive...');
  //     handleSyncFromDrive();
  //   }
  // }, [isDriveConnected, isLoading]);

  // Debounced save to IndexedDB to prevent UI freezing (especially during high-frequency updates like match events)
  const teamsSaveTimeoutRef = useRef<any>(null);
  useEffect(() => {
    if (isLoading || !isInitialDataLoadedRef.current || teams.length === 0) return;
    if (teamsSaveTimeoutRef.current) clearTimeout(teamsSaveTimeoutRef.current);
    teamsSaveTimeoutRef.current = setTimeout(() => {
      localDataService.saveAll('teams', teams).catch(() => {});
    }, 2000);
    return () => { if (teamsSaveTimeoutRef.current) clearTimeout(teamsSaveTimeoutRef.current); };
  }, [teams, isLoading]);

  const playersSaveTimeoutRef = useRef<any>(null);
  useEffect(() => {
    if (isLoading || !isInitialDataLoadedRef.current || players.length === 0) return;
    if (playersSaveTimeoutRef.current) clearTimeout(playersSaveTimeoutRef.current);
    playersSaveTimeoutRef.current = setTimeout(() => {
      localDataService.saveAll('players', players).catch(() => {});
    }, 2500);
    return () => { if (playersSaveTimeoutRef.current) clearTimeout(playersSaveTimeoutRef.current); };
  }, [players, isLoading]);

  const competitionsSaveTimeoutRef = useRef<any>(null);
  useEffect(() => {
    if (isLoading || !isInitialDataLoadedRef.current || competitions.length === 0) return;
    if (competitionsSaveTimeoutRef.current) clearTimeout(competitionsSaveTimeoutRef.current);
    competitionsSaveTimeoutRef.current = setTimeout(() => {
      localDataService.saveAll('competitions', competitions).catch(() => {});
    }, 3000);
    return () => { if (competitionsSaveTimeoutRef.current) clearTimeout(competitionsSaveTimeoutRef.current); };
  }, [competitions, isLoading]);

  const formationsSaveTimeoutRef = useRef<any>(null);
  useEffect(() => {
    if (isLoading || !isInitialDataLoadedRef.current || formations.length === 0) return;
    if (formationsSaveTimeoutRef.current) clearTimeout(formationsSaveTimeoutRef.current);
    formationsSaveTimeoutRef.current = setTimeout(() => {
      localDataService.saveAll('formations', formations).catch(() => {});
    }, 4000);
    return () => { if (formationsSaveTimeoutRef.current) clearTimeout(formationsSaveTimeoutRef.current); };
  }, [formations, isLoading]);

  const matchesSaveTimeoutRef = useRef<any>(null);
  useEffect(() => {
    if (isLoading || !isInitialDataLoadedRef.current) return;
    const allMatches = match ? [match, ...history.filter(m => m.id !== match.id)] : history;
    if (allMatches.length === 0) return;
    
    if (matchesSaveTimeoutRef.current) clearTimeout(matchesSaveTimeoutRef.current);
    matchesSaveTimeoutRef.current = setTimeout(() => {
      localDataService.saveAll('matches', allMatches).catch(() => {});
    }, 3500);
    return () => { if (matchesSaveTimeoutRef.current) clearTimeout(matchesSaveTimeoutRef.current); };
  }, [match?.id, match?.status, match?.events?.length, history, isLoading]);

  // Auto-save to local file if directory is selected and to Google Drive if connected
  useEffect(() => {
    const autoSave = async () => {
      if (isLoading || !isInitialDataLoadedRef.current) return;

      const allMatches = match ? [match, ...history.filter(m => m.id !== match.id)] : history;
      if (teams.length === 0 && players.length === 0 && allMatches.length === 0 && competitions.length === 0) {
        return;
      }

      const fileMod = await importWithRetry(() => import('./services/fileService'));
      const hasFolder = await fileMod.hasBackupFolder();
      if (!hasFolder && !isDriveConnected) return;

      const now = new Date().toISOString();
      const customFlags = await get('custom_flags') || (() => {
        try {
          const saved = safeLocalStorage.getItem('custom_flags');
          return saved ? JSON.parse(saved) : undefined;
        } catch (e) {
          return undefined;
        }
      })();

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
          customAppIcon: customAppIcon || undefined
        },
        user: currentUser
      };
      (state as any).formations = formations;

      if (hasFolder) {
        const success = await fileMod.saveAppStateToLocal(state);
        if (success) {
          setLastBackupDate(now);
          safeLocalStorage.setItem('futsal_last_backup', now);
        }
      }

      if (isDriveConnected) {
        try {
          const { saveAppStateToDrive } = await importWithRetry(() => import('./services/googleDriveService'));
          const driveSaved = await saveAppStateToDrive(state, driveFolderName);
          if (driveSaved) {
            setLastBackupDate(now);
            try {
              safeLocalStorage.setItem('futsal_last_backup', now);
            } catch (e) {}
          }
        } catch (driveErr: any) {
          console.warn('Auto-save to Google Drive skipped:', driveErr);
        }
      }
    };
    
    // Debounce auto-save to avoid too many writes
    const timer = setTimeout(autoSave, 5000);
    return () => clearTimeout(timer);
  }, [teams, players, match?.id, match?.status, match?.events?.length, competitions, history, formations, deletedEntityIds, lang, isDriveConnected, driveFolderName, isLoading]);

  useEffect(() => {
    safeLocalStorage.setItem('futsal_match_settings', JSON.stringify(matchSettings));
  }, [matchSettings]);



  const handleManualBackup = () =>
    executeManualBackup({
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
    });

  const getPersistenceDeps = () => ({
    matchRef,
    match,
    setTeams,
    setPlayers,
    setHistory,
    setMatch,
    setFormations,
    setCompetitions,
    recordDeletedEntity,
    unrecordDeletedEntity,
  });

  const saveData = (collectionName: string, id: string, data: any) =>
    executeSaveData(getPersistenceDeps(), collectionName, id, data);

  const saveAllData = (collectionName: string, dataArray: any[]) =>
    executeSaveAllData(getPersistenceDeps(), collectionName, dataArray);

  const removeData = (collectionName: string, id: string) =>
    executeRemoveData(getPersistenceDeps(), collectionName, id);

  const lastOrphanCheckSigRef = useRef<string>('');
  const lastClaudiaCheckSigRef = useRef<string>('');
  const lastFcfHealSigRef = useRef<string>('');
  const lastHistoryHealSigRef = useRef<string>('');

  // Reattach orphaned players only when originalTeamId or canonical category matches explicitly (never blindly reassign onto another category)
  useEffect(() => {
    if (isLoading || !isInitialDataLoadedRef.current) return;
    if (teams.length === 0 || players.length === 0) return;
    const sig = `${teams.length}:${players.length}`;
    if (lastOrphanCheckSigRef.current === sig) return;
    lastOrphanCheckSigRef.current = sig;

    const validTeamIds = new Set(teams.map(t => t.id));
    let hasOrphan = false;
    for (let i = 0; i < players.length; i++) {
      if (!players[i].teamId || !validTeamIds.has(players[i].teamId)) {
        hasOrphan = true;
        break;
      }
    }
    if (!hasOrphan) return;

    let cancelled = false;
    (async () => {
      // Check fresh IDB teams first to avoid race conditions while teams state updates
      const idbTeams = await localDataService.getAll<Team>('teams').catch(() => [] as Team[]);
      if (cancelled) return;
      const allKnownTeams = idbTeams.length > teams.length ? idbTeams : teams;
      const knownTeamIds = new Set(allKnownTeams.map(t => t.id));

      let hasChanges = false;
      const trulyOrphans: Player[] = [];
      const updatedPlayers = players.map(p => {
        if (p.teamId && knownTeamIds.has(p.teamId)) return p;
        const isClaudia = /claudia/i.test(p.name || '');
        const byOriginalTeam = p.originalTeamId && knownTeamIds.has(p.originalTeamId)
          ? allKnownTeams.find(t => t.id === p.originalTeamId && !t.isRival)
          : undefined;
        const fallbackTeam = byOriginalTeam || (isClaudia
          ? allKnownTeams.find(t => !t.isRival && (t.category === 'Cadete' || /cadet/i.test(t.category || '') || /cadet/i.test(t.name || '')) && (t.letter === 'B' || /\bB\b/i.test(t.name || '') || /cadet.*b/i.test(t.name || '')))
            || allKnownTeams.find(t => !t.isRival && (t.category === 'Cadete' || /cadet/i.test(t.category || '')))
          : ((p as any).category
              ? allKnownTeams.find(t => !t.isRival && t.category && toCanonicalTeamCategory(t.category).toLowerCase() === toCanonicalTeamCategory(String((p as any).category)).toLowerCase())
              : undefined));

        if (fallbackTeam) {
          hasChanges = true;
          return {
            ...p,
            teamId: fallbackTeam.id,
            originalTeamId: p.originalTeamId || fallbackTeam.id,
            status: isClaudia ? ('squad' as PlayerStatus) : (p.status === 'dropped' ? ('squad' as PlayerStatus) : p.status),
            manuallyDropped: isClaudia ? false : p.manuallyDropped
          };
        }
        trulyOrphans.push(p);
        return p;
      });

      if (hasChanges) {
        const trulyOrphanIds = new Set(trulyOrphans.map(to => to.id));
        const nextList = updatedPlayers.filter(p => !trulyOrphanIds.has(p.id));
        setPlayers(nextList);
        saveAllData('players', nextList);
      }
      if (trulyOrphans.length > 0) {
        const orphanIds = trulyOrphans.map(p => p.id);
        recordDeletedEntities('players', orphanIds);
        for (const op of trulyOrphans) {
          localDataService.remove('players', op.id).catch(() => {});
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [teams, players, isLoading, recordDeletedEntities]);

  // GUARDIAN: Ensure Claudia Cortés in Cadete B is always present in active squad and has a valid ID
  useEffect(() => {
    if (isLoading || !isInitialDataLoadedRef.current || teams.length === 0) return;
    const sig = `${teams.length}:${players.length}`;
    if (lastClaudiaCheckSigRef.current === sig) return;
    lastClaudiaCheckSigRef.current = sig;

    const cadeteBTeam = teams.find(t => 
      !t.isRival && 
      (t.category === 'Cadete' || /cadet/i.test(t.category || '') || /cadet/i.test(t.name || '')) &&
      (t.letter === 'B' || /\bB\b/i.test(t.name || '') || /cadet.*b/i.test(t.name || ''))
    ) || teams.find(t => !t.isRival && (t.category === 'Cadete' || /cadet/i.test(t.category || '')));

    if (!cadeteBTeam) return;

    const claudia = players.find(p => /claudia/i.test(p.name || ''));
    if (!claudia) {
      let cancelled = false;
      importWithRetry(() => import('./utils/crestCanvasGenerator')).then(({ generatePlayerAvatarPng }) => {
        if (cancelled) return;
        const claudiaName = 'Claudia Cortés';
        const newClaudia: Player = {
          id: 'player_claudia_cortes_cadeteb',
          teamId: cadeteBTeam.id,
          originalTeamId: cadeteBTeam.id,
          name: claudiaName,
          number: 0,
          position: 'ALA',
          status: 'squad',
          isCaptain: false,
          photoUrl: generatePlayerAvatarPng(0, claudiaName, cadeteBTeam.primaryColor || '#10b981'),
          stats: { goals: 0, assists: 0, yellowCards: 0, redCards: 0, fouls: 0, minutesPlayed: 0, matchesPlayed: 0 },
          idFcf: resolveValidFcfId(undefined, claudiaName)
        };
        unrecordDeletedEntity('players', newClaudia.id);
        unrecordDeletedEntity('players', 'player_claudia_cortes_cadeteb');
        setPlayers(prev => [...prev.filter(p => p.id !== newClaudia.id), newClaudia]);
        saveData('players', newClaudia.id, newClaudia);
      }).catch(() => {});
      return () => { cancelled = true; };
    } else if (claudia.status === 'dropped' || claudia.teamId !== cadeteBTeam.id || !claudia.idFcf || !isRealFcfId(claudia.idFcf)) {
      const updatedClaudia: Player = {
        ...claudia,
        teamId: cadeteBTeam.id,
        originalTeamId: cadeteBTeam.id,
        status: 'squad',
        manuallyDropped: false,
        idFcf: resolveValidFcfId(claudia.idFcf, claudia.name)
      };
      unrecordDeletedEntity('players', claudia.id);
      setPlayers(prev => prev.map(p => p.id === claudia.id ? updatedClaudia : p));
      saveData('players', updatedClaudia.id, updatedClaudia);
    }
  }, [isLoading, teams, players, unrecordDeletedEntity]);

  // Guarantee that every player in the database ALWAYS has a valid numeric idFcf (idjugador) and valid normalized position
  useEffect(() => {
    if (isLoading || !isInitialDataLoadedRef.current) return;
    if (players.length === 0) return;
    const sig = String(players.length);
    if (lastFcfHealSigRef.current === sig) return;
    lastFcfHealSigRef.current = sig;

    const validPositions = new Set<string>(['GK', 'FIXO', 'ALA', 'PIVO', 'LIBRE']);
    const needsHealing = players.some(p => !p.idFcf || !isRealFcfId(p.idFcf) || !p.position || !validPositions.has(p.position));
    if (needsHealing) {
      const healed = players.map(p => {
        const needsFcf = !p.idFcf || !isRealFcfId(p.idFcf);
        const needsPos = !p.position || !validPositions.has(p.position);
        if (needsFcf || needsPos) {
          return {
            ...p,
            ...(needsFcf ? { idFcf: resolveValidFcfId(p.idFcf, p.name) } : {}),
            ...(needsPos ? { position: normalizePlayerPosition(p.position) } : {})
          };
        }
        return p;
      });
      setPlayers(healed);
      saveAllData('players', healed);
    }
  }, [isLoading, players]);

  // Read-only integrity audit + safe exact-grupId-only repair (never silently swaps teams)
  useEffect(() => {
    if (isLoading || !isInitialDataLoadedRef.current) return;
    if (history.length === 0 || competitions.length === 0 || teams.length === 0) return;
    const sig = `${history.length}:${competitions.length}:${teams.length}`;
    if (lastHistoryHealSigRef.current === sig) return;
    lastHistoryHealSigRef.current = sig;

    const teamsMap = new Map(teams.map(t => [t.id, t]));
    const compsMap = new Map(competitions.map(c => [c.id, c]));

    const warnings: string[] = [];
    let modified = false;
    const sanitizedHistory = history.map(m => {
      const teamA = teamsMap.get(m.teamAId);
      const teamB = teamsMap.get(m.teamBId);

      // Determine match's true category based on its local club team first
      const clubTeam = (teamA && !teamA.isRival) ? teamA : ((teamB && !teamB.isRival) ? teamB : null);
      const trueCat = clubTeam ? toCanonicalTeamCategory(clubTeam.category) : (m.competitionCategory ? toCanonicalTeamCategory(m.competitionCategory) : '');

      const currentComp = m.competitionId ? compsMap.get(m.competitionId) : null;
      const currentCompCat = currentComp ? toCanonicalTeamCategory(currentComp.category || currentComp.name) : '';

      // 1. Only repair competition assignment when an EXACT official fcfGrupId matches the exact canonical category
      if (currentComp && trueCat && currentCompCat && currentCompCat !== trueCat) {
        const matchGrupId = String((m as any).grupId || (m as any).fcfGroupId || (m as any).codGrupo || '').trim();
        const exactByGroup = matchGrupId && matchGrupId !== '0'
          ? competitions.find(c =>
              (String(c.fcfGrupId || '') === matchGrupId || String((c as any).grupId || '') === matchGrupId) &&
              toCanonicalTeamCategory(c.category || c.name) === trueCat
            )
          : undefined;

        if (exactByGroup && exactByGroup.id !== m.competitionId) {
          modified = true;
          return { ...m, competitionId: exactByGroup.id, competitionCategory: trueCat };
        }
        warnings.push(`Partido ${m.id}: categoría equipo (${trueCat}) != competición (${currentCompCat})`);
      }

      // 2. Never silently swap teamAId/teamBId on load — only record for diagnostic visibility
      if (clubTeam && trueCat) {
        if (teamA && teamA.isRival === false && toCanonicalTeamCategory(teamA.category) !== trueCat) {
          warnings.push(`Partido ${m.id}: teamA (${teamA.name}, ${teamA.category}) difiere de ${trueCat}`);
        }
        if (teamB && teamB.isRival === false && toCanonicalTeamCategory(teamB.category) !== trueCat) {
          warnings.push(`Partido ${m.id}: teamB (${teamB.name}, ${teamB.category}) difiere de ${trueCat}`);
        }
      }

      return m;
    });

    if (warnings.length > 0) {
      console.warn(`[FCF Integrity Audit] ${warnings.length} incoherencia(s) detectada(s) sin reescritura automática:`, warnings.slice(0, 10));
    }
    if (modified) {
      console.log('[FCF Integrity Audit] Reasignados partidos únicamente por coincidencia exacta de fcfGrupId');
      setHistory(sanitizedHistory);
      saveAllData('matches', sanitizedHistory);
    }
  }, [isLoading, competitions, teams]);

  const lastClockPeriodMetaRef = useRef<{ matchId: string | null; period: number }>({ matchId: null, period: 1 });

  // Keep liveClockStore synchronized with active match metadata and running flags
  useEffect(() => {
    if (!match) {
      lastClockPeriodMetaRef.current = { matchId: null, period: 1 };
      publishLiveClock(null, 0, 0, false, false);
      return;
    }
    const snap = getLiveClockSnapshot();
    const isSameMatch = snap.matchId === match.id;
    const periodChanged =
      lastClockPeriodMetaRef.current.matchId === match.id &&
      lastClockPeriodMetaRef.current.period !== (match.currentPeriod || 1);
    lastClockPeriodMetaRef.current = { matchId: match.id, period: match.currentPeriod || 1 };

    const running = Boolean(isTimerRunning && match.status === 'LIVE' && !match.isBreak);
    const isGlobalActive = Boolean(match.status !== 'SCHEDULED' && match.status !== 'FINISHED' && match.globalTimerStarted);

    const syncedDuration = isSameMatch && !periodChanged && running
      ? Math.max(match.duration || 0, snap.duration)
      : (match.duration || 0);
    const syncedGlobal = isSameMatch && isGlobalActive
      ? Math.max(match.globalDuration || 0, snap.globalDuration)
      : (match.globalDuration || 0);

    publishLiveClock(match.id, syncedDuration, syncedGlobal, running, Boolean(match.isBreak));
  }, [match?.id, match?.status, match?.isBreak, match?.currentPeriod, match?.globalTimerStarted, isTimerRunning]);

  // Combined Timer Logic with Wall-Clock Delta, Background Catch-up & Screen Wake Lock
  useEffect(() => {
    let interval: NodeJS.Timeout;
    const isGlobalRunning = Boolean(match && match.status !== 'SCHEDULED' && match.status !== 'FINISHED' && match.globalTimerStarted);
    const isMatchRunning = Boolean(isTimerRunning && match && match.status === 'LIVE' && !match.isBreak);
    
    if (!isGlobalRunning && !isMatchRunning) {
      return;
    }

    let lastTickTime = Date.now();

    const tick = () => {
      const now = Date.now();
      const elapsedSeconds = Math.floor((now - lastTickTime) / 1000);
      
      if (elapsedSeconds >= 1) {
        lastTickTime += elapsedSeconds * 1000;
        const cur = matchRef.current;
        if (cur) {
          const snap = getLiveClockSnapshot();
          const isSameMatch = snap.matchId === cur.id;
          const baseGlobal = isSameMatch ? Math.max(cur.globalDuration || 0, snap.globalDuration) : (cur.globalDuration || 0);
          const baseDuration = isSameMatch ? Math.max(cur.duration || 0, snap.duration) : (cur.duration || 0);

          const nextGlobal = isGlobalRunning ? baseGlobal + elapsedSeconds : baseGlobal;
          const nextDuration = isMatchRunning ? baseDuration + elapsedSeconds : baseDuration;

          publishLiveClock(cur.id, nextDuration, nextGlobal, isMatchRunning, Boolean(cur.isBreak));

          if (
            Math.abs(nextDuration - (cur.duration || 0)) >= 2 ||
            (!isMatchRunning && Math.abs(nextGlobal - (cur.globalDuration || 0)) >= 5)
          ) {
            const updatedCur: Match = {
              ...cur,
              duration: nextDuration,
              globalDuration: nextGlobal,
            };
            matchRef.current = updatedCur;
            setMatch(prev => {
              if (!prev || prev.id !== updatedCur.id) return prev;
              const mergedDuration = Math.max(prev.duration || 0, nextDuration);
              const mergedGlobal = Math.max(prev.globalDuration || 0, nextGlobal);
              if (mergedDuration === (prev.duration || 0) && mergedGlobal === (prev.globalDuration || 0)) {
                return prev;
              }
              return {
                ...prev,
                duration: mergedDuration,
                globalDuration: mergedGlobal,
              };
            });
          }
        }
      }
    };

    // Run tick on an interval (every 500ms for smooth precision)
    interval = setInterval(tick, 500);

    // Immediate catch-up when device wakes up or user unlocks the screen / switches back to tab
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        tick();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('focus', handleVisibilityChange);

    // Screen Wake Lock to prevent mobile screen from going to sleep while match timer is running
    let wakeLockSentinel: any = null;
    const requestWakeLock = async () => {
      try {
        if ('wakeLock' in navigator && isMatchRunning) {
          wakeLockSentinel = await (navigator as any).wakeLock.request('screen');
        }
      } catch (err) {
        // WakeLock may be rejected if low battery or permission denied; ignore gracefully
      }
    };

    requestWakeLock();

    const reacquireWakeLockOnVisible = () => {
      if (document.visibilityState === 'visible' && isMatchRunning) {
        requestWakeLock();
      }
    };
    document.addEventListener('visibilitychange', reacquireWakeLockOnVisible);

    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('focus', handleVisibilityChange);
      document.removeEventListener('visibilitychange', reacquireWakeLockOnVisible);
      if (wakeLockSentinel) {
        try {
          wakeLockSentinel.release();
        } catch (e) {}
      }
    };
  }, [isTimerRunning, match?.id, match?.status, match?.isBreak, match?.globalTimerStarted]);

  // Stop timer when max duration is reached
  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const getReportMediaParams = () => ({
    reportConfig,
    isGenerating,
    history,
    match,
    teams,
    players,
    competitions,
    setIsGenerating,
    setIsCapturing,
    setToast,
    saveData,
    openCropper,
    closeCropper,
    t,
  });

  const handleExportReportPdf = async () => {
    const { executeExportReportPdf } = await importWithRetry(() => import('./lib/appExtrasHandlers'));
    return executeExportReportPdf(getReportMediaParams());
  };

  const handlePhotoUpload = async (playerId: string, e: React.ChangeEvent<HTMLInputElement>) => {
    const { executePhotoUpload } = await importWithRetry(() => import('./lib/appExtrasHandlers'));
    return executePhotoUpload(getReportMediaParams(), playerId, e);
  };

  const handleCameraCapture = async (playerId: string) => {
    const { executeCameraCapture } = await importWithRetry(() => import('./lib/appExtrasHandlers'));
    return executeCameraCapture(getReportMediaParams(), playerId);
  };

  const handleDeletePlayerPhoto = async (playerId: string) => {
    const { executeDeletePlayerPhoto } = await importWithRetry(() => import('./lib/appExtrasHandlers'));
    return executeDeletePlayerPhoto(getReportMediaParams(), playerId);
  };

  const toggleFullscreen = async () => {
    try {
      const active = await toggleFS();
      setIsFullscreen(active);
    } catch (e) {
      console.log("Fullscreen toggle failed", e);
    }
  };

  const getLiveMatchHandlerParams = () => ({
    match,
    matchRef,
    history,
    teams,
    players,
    formations,
    matchSettings,
    currentMatchStats,
    matchRemovedPlayerIds,
    pendingSubstitutions,
    selectedPlayerForSwap,
    selectedPlayerForEvent,
    selectingTeamForGoal,
    isTimerRunning,
    lastTimerStopRealTime,
    viewingMatchDetails,
    manualEventType,
    manualEventPeriod,
    manualEventIsBreak,
    manualEventTime,
    manualEventFoulType,
    manualEventPlayerId,
    manualEventRelatedPlayerId,
    manualEventIsStarter,
    manualEventIsCaptain,
    saveData,
    updateMatchData,
    resolveMatchTeamId,
    handleDownloadBackup,
    setMatch,
    setHistory,
    setMatchSettings,
    setIsTimerRunning,
    setLastTimerStopRealTime,
    setSelectedPlayerForSwap,
    setSelectedPlayerForEvent,
    setSelectingTeamForGoal,
    setPendingGoalScorerId,
    setPendingSubstitutions,
    setPendingPenaltyTeam,
    setPendingPenaltyType,
    setIsSelectingPenaltyShooter,
    setIsAskingForPenaltyGoal,
    setIsPenaltyShootoutActive,
    setIsEndMatchModalOpen,
    setIsExitMatchModalOpen,
    setIsRestartingMatch,
    setIsSettingsOpen,
    setShowMatchFinishAnimation,
    setLoanReturnPlayers,
    setIsLoanReturnModalOpen,
    setIsUncalledCollapsed,
    setIsAddingManualEvent,
    setEditingEvent,
    setViewingMatchDetails,
    setManualEventPlayerId,
    setManualEventTime,
    setManualEventIsStarter,
    setManualEventIsCaptain,
    setActiveTab,
    setPreviousTab,
    setToast,
    setConfirmation,
    t,
  });

  const startMatch = async (updates: Partial<Match>) => {
    const { executeStartMatch } = await importWithRetry(() => import('./lib/liveMatchHandlers'));
    return executeStartMatch(getLiveMatchHandlerParams(), updates);
  };

  const updateMatchData = async (updatedMatch: Match) => {
    unrecordDeletedEntity('matches', updatedMatch.id);
    setHistory(prev => {
      const idx = prev.findIndex(m => m.id === updatedMatch.id);
      return idx >= 0 ? [...prev.slice(0, idx), updatedMatch, ...prev.slice(idx + 1)] : [updatedMatch, ...prev];
    });
    const { saveMatchToLocal } = await importWithRetry(() => import('./services/fileService'));
    await Promise.all([
      localDataService.save('matches', updatedMatch.id, updatedMatch),
      saveMatchToLocal(updatedMatch)
    ]);
  };


  const handleRemoveFromMatch = async (playerId: string) => {
    const { executeRemoveFromMatch } = await importWithRetry(() => import('./lib/liveMatchHandlers'));
    return executeRemoveFromMatch(getLiveMatchHandlerParams(), playerId);
  };

  const handleAddToMatch = async (playerId: string) => {
    const { executeAddToMatch } = await importWithRetry(() => import('./lib/liveMatchHandlers'));
    return executeAddToMatch(getLiveMatchHandlerParams(), playerId);
  };

  const handleSwap = async (p1Id: string, p2Id?: string) => {
    const { executeHandleSwap } = await importWithRetry(() => import('./lib/liveMatchHandlers'));
    return executeHandleSwap(getLiveMatchHandlerParams(), p1Id, p2Id);
  };

  const executeAllPendingSubstitutions = async () => {
    const { executeAllPendingSubstitutionsAction } = await importWithRetry(() => import('./lib/liveMatchHandlers'));
    return executeAllPendingSubstitutionsAction(getLiveMatchHandlerParams());
  };

  const [isAiReportModalOpen, setIsAiReportModalOpen] = useState(false);
  const [isCompetitionStatsModalOpen, setIsCompetitionStatsModalOpen] = useState(false);
  const [selectedCompetitionForStats, setSelectedCompetitionForStats] = useState<Competition | null>(null);
  const [isCompetitionMatchModalOpen, setIsCompetitionMatchModalOpen] = useState(false);
  const [selectedCompetitionForMatch, setSelectedCompetitionForMatch] = useState<Competition | null>(null);
  const [editingCompetitionMatch, setEditingCompetitionMatch] = useState<Match | null>(null);
  const [selectedMatchForReport, setSelectedMatchForReport] = useState<Match | null>(null);
  
  const [isCompetitionScoreModalOpen, setIsCompetitionScoreModalOpen] = useState(false);
  const [selectedCompetitionMatchForScore, setSelectedCompetitionMatchForScore] = useState<Match | null>(null);
  const [isScheduledMatchesModalOpen, setIsScheduledMatchesModalOpen] = useState(false);
  const [syncingCompId, setSyncingCompId] = useState<string | null>(null);
  const [isSyncingAllComps, setIsSyncingAllComps] = useState(false);
  const [pendingCompDuplicatesConfirm, setPendingCompDuplicatesConfirm] = useState<{
    competitionId: string;
    competitionName: string;
    items: ExactDuplicateMatchCandidate[];
  } | null>(null);
  const [isDeletingCompDuplicates, setIsDeletingCompDuplicates] = useState(false);
  const backgroundActaSyncTokenRef = useRef<Record<string, number>>({});

  // Partidos pendientes donde juega alguno de los equipos del club
  const pendingCompetitionMatches = useMemo(() => {
    return history.filter(m => {
      if (m.status === 'FINISHED' || m.status === 'POSTPONED' || m.isPostponed) return false;
      if (m.isRestDay) return false;
      const isPlayed = m.scoreA !== undefined && m.scoreB !== undefined && m.status !== 'SCHEDULED';
      if (isPlayed) return false;

      const comp = competitions.find(c => c.id === m.competitionId);
      const teamA = teams.find(t => t.id === m.teamAId);
      const teamB = teams.find(t => t.id === m.teamBId);
      const compTeamId = comp?.teamId;
      const hasMyTeam = (compTeamId && (m.teamAId === compTeamId || m.teamBId === compTeamId)) || (!teamA?.isRival || !teamB?.isRival);
      return hasMyTeam;
    });
  }, [history, competitions, teams]);

  const getMatchCompCrudParams = () => ({
    match,
    history,
    teams,
    players,
    competitions,
    formations,
    matchSettings,
    editingCompetitionMatch,
    selectedCompetitionMatchForScore,
    viewingMatchDetails,
    editingMatch,
    setMatch,
    setCompetitions,
    setIsTimerRunning,
    setIsCompetitionStatsModalOpen,
    setIsCompetitionMatchModalOpen,
    setIsScheduledMatchesModalOpen,
    setActiveTab,
    setEditingCompetitionMatch,
    setSelectedCompetitionMatchForScore,
    setViewingMatchDetails,
    setEditingMatch,
    setEditingCompetition,
    setSelectedCompetitionForStats,
    setIsDeletingCompetition,
    setNewCompetitionName,
    setNewCompetitionTeamId,
    setToast,
    saveData,
    removeData,
    toggleFullscreen,
  });

  const executeStartCompetitionMatchLive = async (compMatch: Match) => {
    const { executeStartCompetitionMatchLiveAction } = await importWithRetry(() => import('./lib/matchCompCrudHandlers'));
    return executeStartCompetitionMatchLiveAction(getMatchCompCrudParams(), compMatch);
  };

  const handleStartCompetitionMatchLive = (compMatch: Match) => {
    if (match && match.id !== compMatch.id && (match.status === 'LIVE' || match.status === 'PAUSED' || match.status === 'TIMEOUT' || isTimerRunning)) {
      setConfirmation({
        isOpen: true,
        title: 'Partido en juego activo',
        message: 'Actualmente hay un partido en curso en vivo. ¿Deseas pausarlo y cargar este partido de competición?',
        type: 'warning',
        confirmText: 'Cargar y disputar',
        cancelText: 'Cancelar',
        onConfirm: () => {
          setIsTimerRunning(false);
          executeStartCompetitionMatchLive(compMatch);
        }
      });
      return;
    }

    executeStartCompetitionMatchLive(compMatch);
  };

  const handleManualFinishMatch = (m: Match) => {
    setSelectedCompetitionMatchForScore(m);
    setIsCompetitionScoreModalOpen(true);
  };

  const deduplicateGlobalMatches = async (matchesList: Match[]): Promise<Match[]> => {
    if (!Array.isArray(matchesList) || matchesList.length <= 1) return matchesList || [];
    // Never silently delete or blacklist matches on app startup — only deduplicate identical IDs in memory.
    const seenById = new Map<string, Match>();
    for (const m of matchesList) {
      if (!m || !m.id) continue;
      if (!seenById.has(m.id)) {
        seenById.set(m.id, m);
      }
    }
    return Array.from(seenById.values());
  };

  const handleSaveCompetitionMatch = async (matchData: Match) => {
    await saveData('matches', matchData.id, matchData);
    setToast({ message: 'Partido de competición guardado con éxito', type: 'success' });
  };

  const handleSaveCompetitionMatchScore = async (
    matchId: string,
    scoreA: number | undefined,
    scoreB: number | undefined,
    status: 'FINISHED' | 'SCHEDULED' | 'POSTPONED',
    postponedReason?: string
  ) => {
    const { executeSaveCompetitionMatchScoreAction } = await importWithRetry(() => import('./lib/matchCompCrudHandlers'));
    return executeSaveCompetitionMatchScoreAction(getMatchCompCrudParams(), matchId, scoreA, scoreB, status, postponedReason);
  };

  const handleQuickAddRivalTeam = async (name: string, category?: string): Promise<Team> => {
    const { executeQuickAddRivalTeamAction } = await importWithRetry(() => import('./lib/matchCompCrudHandlers'));
    return executeQuickAddRivalTeamAction(getMatchCompCrudParams(), name, category);
  };

  const handleOpenCreateTeamModal = (isRival: boolean = true) => {
    setIsEditingTeam(null);
    setNewTeamName('');
    setNewTeamAlias('');
    setNewTeamDivision('');
    setNewTeamVenue('');
    setNewTeamStreetAddress('');
    setNewTeamCity('');
    setNewTeamLatitude(undefined);
    setNewTeamLongitude(undefined);
    setNewTeamGoogleMapsUrl('');
    setNewTeamCoordinates('');
    setIsLocationModalOpen(false);
    setIsLogoSelectorOpen(false);
    const defaultCat = selectedCompetitionForMatch ? extractCompetitionCategory(selectedCompetitionForMatch, teams) || 'Senior' : 'Senior';
    setNewTeamCategory(defaultCat);
    setNewTeamLetter('');
    setIsRivalTeam(isRival);
    setIsTeamFavorite(false);
    setTeamLogo(null);
    setTeamTactics([]);
    setTechnicalTeam([]);
    setNewTeamKits(resolveTeamKitsForEdit(null, isRival, clubProfile));
    setIsAddingTeam(true);
  };
  const [aiReportContent, setAiReportContent] = useState<string | null>(null);
  const [isGeneratingAiReport, setIsGeneratingAiReport] = useState(false);
  const [currentAiReportTitle, setCurrentAiReportTitle] = useState('');

  const resolveMatchTeamId = useCallback((currentMatch: Match, playerId?: string, explicitTeamId?: string, teamSideFallback?: 'A' | 'B' | null): string | undefined => {
    if (explicitTeamId && (explicitTeamId === currentMatch.teamAId || explicitTeamId === currentMatch.teamBId)) {
      return explicitTeamId;
    }
    if (playerId === 'RIVAL_TEAM') {
      return currentMatch.isMyTeamLocal === false ? currentMatch.teamAId : currentMatch.teamBId;
    }
    if (playerId && !playerId.startsWith('POS_')) {
      if ((currentMatch.lineupA || []).includes(playerId) || (currentMatch.initialLineupA || []).includes(playerId)) {
        return currentMatch.teamAId;
      }
      if ((currentMatch.lineupB || []).includes(playerId) || (currentMatch.initialLineupB || []).includes(playerId)) {
        return currentMatch.teamBId;
      }
      const pObj = players.find(p => p.id === playerId);
      if (pObj) {
        if (pObj.destinationTeamId && (pObj.destinationTeamId === currentMatch.teamAId || pObj.destinationTeamId === currentMatch.teamBId)) {
          return pObj.destinationTeamId;
        }
        if (pObj.teamId === currentMatch.teamAId || pObj.teamId === currentMatch.teamBId) {
          return pObj.teamId;
        }
      }
    }
    if (teamSideFallback === 'A') return currentMatch.teamAId;
    if (teamSideFallback === 'B') return currentMatch.teamBId;
    return explicitTeamId;
  }, [players]);

  const addEvent = async (
    type: MatchEvent['type'],
    playerId?: string,
    relatedPlayerId?: string,
    teamId?: string,
    foulType?: string,
    technicalMemberId?: string,
    isOwnGoal?: boolean
  ) => {
    const { executeAddEvent } = await importWithRetry(() => import('./lib/liveMatchHandlers'));
    return executeAddEvent(getLiveMatchHandlerParams(), type, playerId, relatedPlayerId, teamId, foulType, technicalMemberId, isOwnGoal);
  };

  const [lastTimerStopRealTime, setLastTimerStopRealTime] = useState<number | null>(null);

  useEffect(() => {
    if (!isTimerRunning && match?.status === 'LIVE') {
      setLastTimerStopRealTime(Date.now());
    }
  }, [isTimerRunning, match?.status]);


  const shouldPromptPeriodStarters = useCallback((m: Match | null | undefined, targetPeriod: number): boolean => {
    if (!m || m.status === 'TIMEOUT') return false;
    if (confirmedStartersPeriodKeyRef.current === `${m.id}:${targetPeriod}`) return false;
    const { myTeamId, lineupKey } = resolveMyTeamInfo(m, teams);
    const removedSet = getMatchUncalledPlayerIds(m, players, teams);
    const redCardIds = new Set(
      (m.events || []).filter(e => e.type === 'RED_CARD' && e.playerId).map(e => e.playerId!)
    );
    const rawLineup = Array.isArray(m[lineupKey]) ? m[lineupKey] : [];
    const lineupSet = new Set(rawLineup.filter(id => Boolean(id) && id !== 'BENCH' && !id.startsWith('POS_')));

    if (targetPeriod === 1) {
      let onPitchOutfieldCount = 0;
      const seenPitch = new Set<string>();
      rawLineup.forEach(id => {
        if (!id || id === 'BENCH' || id.startsWith('POS_') || seenPitch.has(id)) return;
        if (redCardIds.has(id)) return;
        const p = players.find(pl => pl.id === id);
        if (!p || p.status === 'dropped') return;
        seenPitch.add(id);
        if (!isGoalkeeperPlayerHelper(p, m)) {
          onPitchOutfieldCount++;
        }
      });
      if (onPitchOutfieldCount >= 4) {
        return false;
      }
    }

    const seen = new Set<string>();
    let outfieldCount = 0;
    players.forEach(p => {
      if (!p || !p.id || seen.has(p.id)) return;
      if (p.status === 'dropped' || redCardIds.has(p.id)) return;
      const isOnPitch = lineupSet.has(p.id);
      if (!isOnPitch && removedSet.has(p.id)) return;
      const isLoanedToOther = Boolean(
        (p.status === 'loan_season' || p.status === 'loan_temporary') &&
        p.destinationTeamId &&
        p.destinationTeamId !== myTeamId
      );
      if (isLoanedToOther && !isOnPitch) return;
      const belongs = p.teamId === myTeamId || p.destinationTeamId === myTeamId || isOnPitch;
      if (!belongs) return;
      seen.add(p.id);
      if (!isGoalkeeperPlayerHelper(p, m)) outfieldCount++;
    });
    return outfieldCount >= 4;
  }, [players, teams]);

  const handleConfirmPeriodStarters = async (
    selectedOutfieldIds: string[],
    selectedGkId: string,
    startTimer: boolean
  ) => {
    const promptState = periodStartersPrompt;
    const cur = mergeLiveClockIntoMatch(matchRef.current || match) || (matchRef.current || match);
    if (!promptState || !cur) {
      setPeriodStartersPrompt(null);
      return;
    }

    const { targetPeriod, fromBreak } = promptState;
    confirmedStartersPeriodKeyRef.current = `${cur.id}:${targetPeriod}`;
    setPeriodStartersPrompt(null);

    const { myTeamId, lineupKey } = resolveMyTeamInfo(cur, teams);
    const initialLineupKey = lineupKey === 'lineupA' ? 'initialLineupA' : 'initialLineupB';
    const prevLineup = Array.isArray(cur[lineupKey]) ? [...cur[lineupKey]] : [];
    const effectiveTactics = (cur.tactics && cur.tactics.length >= 5)
      ? cur.tactics
      : formations.find(f => f.teamId === myTeamId)?.positions;
    const nextLineup = arrangeLineupByPosition(selectedGkId || '', selectedOutfieldIds, players, effectiveTactics);
    const now = Date.now();

    let nextMatch: Match = {
      ...cur,
      [lineupKey]: nextLineup,
      ...(targetPeriod === 1 ? { [initialLineupKey]: [...nextLineup] } : {})
    };

    const extraEvents: MatchEvent[] = [];

    if (fromBreak && cur.isBreak) {
      const breakEndEvent: MatchEvent = {
        id: Math.random().toString(36).substr(2, 9),
        matchId: cur.id,
        type: 'BREAK_END',
        period: cur.currentPeriod,
        timestamp: cur.duration || 0,
        realTimestamp: now,
        globalTimestamp: cur.globalDuration,
        isBreak: true
      };
      const periodStartEvent: MatchEvent = {
        id: Math.random().toString(36).substr(2, 9),
        matchId: cur.id,
        type: 'PERIOD_START',
        period: targetPeriod,
        timestamp: 0,
        realTimestamp: now + 1,
        globalTimestamp: cur.globalDuration
      };
      extraEvents.push(periodStartEvent, breakEndEvent);

      const d = new Date(now);
      const timeStr = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
      const label = `Inicio ${targetPeriod}ª Parte`;
      const normLabel = label.toLowerCase().replace(/ª\s*p(arte)?/g, 'p').replace(/[\s\-_]/g, '');
      const existingMarks = cur.realClockMarks || [];
      const isDup = existingMarks.some(mk => {
        const normM = (mk.label || '').toLowerCase().replace(/ª\s*p(arte)?/g, 'p').replace(/[\s\-_]/g, '');
        return (mk.time === timeStr && normM === normLabel) || (mk.timestamp && Math.abs(mk.timestamp - now) < 5000 && normM === normLabel);
      });
      nextMatch = {
        ...nextMatch,
        isBreak: false,
        currentPeriod: targetPeriod,
        duration: 0,
        ...(isDup ? {} : { realClockMarks: [...existingMarks, { time: timeStr, label, timestamp: now }] })
      };
    }

    if (targetPeriod > 1) {
      const prevIds = prevLineup.filter(id => Boolean(id) && id !== 'BENCH' && !id.startsWith('POS_'));
      const nextIds = nextLineup.filter(id => Boolean(id) && id !== 'BENCH' && !id.startsWith('POS_'));
      const exitingIds = prevIds.filter(id => !nextIds.includes(id));
      const enteringIds = nextIds.filter(id => !prevIds.includes(id));
      const pairCount = Math.min(exitingIds.length, enteringIds.length);
      for (let i = 0; i < pairCount; i++) {
        extraEvents.unshift({
          id: Math.random().toString(36).substr(2, 9),
          matchId: cur.id,
          type: 'SUBSTITUTION',
          playerId: enteringIds[i],
          relatedPlayerId: exitingIds[i],
          period: targetPeriod,
          timestamp: 0,
          realTimestamp: now + 2 + i,
          isStarter: false
        });
      }
      for (let i = pairCount; i < exitingIds.length; i++) {
        extraEvents.unshift({
          id: Math.random().toString(36).substr(2, 9),
          matchId: cur.id,
          type: 'SUB_OUT',
          playerId: exitingIds[i],
          period: targetPeriod,
          timestamp: 0,
          realTimestamp: now + 2 + i
        });
      }
      for (let i = pairCount; i < enteringIds.length; i++) {
        extraEvents.unshift({
          id: Math.random().toString(36).substr(2, 9),
          matchId: cur.id,
          type: 'SUB_IN',
          playerId: enteringIds[i],
          period: targetPeriod,
          timestamp: 0,
          realTimestamp: now + 2 + i,
          isStarter: false
        });
      }
    }

    if (extraEvents.length > 0) {
      nextMatch = {
        ...nextMatch,
        events: [...extraEvents, ...(nextMatch.events || [])]
      };
    }

    // Recompute scheduled rotation swaps for targetPeriod onward using exact selected 5 starters (1 GK + 4 outfield)
    if (nextMatch.scheduledRotation) {
      const sched = nextMatch.scheduledRotation;
      const updatedPeriodStarters: Record<number, string[]> = {
        ...(sched.periodStarters || {}),
        [targetPeriod]: selectedOutfieldIds.slice(0, 4)
      };
      const updatedPeriodGkIds: Record<number, string> = {
        ...(sched.periodGkIds || {}),
        ...(selectedGkId ? { [targetPeriod]: selectedGkId } : {})
      };
      if (!selectedGkId && updatedPeriodGkIds[targetPeriod]) {
        delete updatedPeriodGkIds[targetPeriod];
      }
      const matchForDerive: Match = {
        ...nextMatch,
        currentPeriod: targetPeriod,
        duration: 0,
        isBreak: false
      };
      const derived = deriveLiveOutfieldState(matchForDerive, players, teams, 0, selectedGkId || null);
      if (derived.activeFieldPlayers.length >= 4) {
        const steps = computeRotationSchedule({
          activeFieldPlayers: derived.activeFieldPlayers,
          intervalMinutes: sched.intervalMinutes,
          periodDuration: nextMatch.settings?.periodDuration || 25,
          periods: nextMatch.settings?.periods || 2,
          baseMethodX: sched.baseMethodX,
          autoAdjustSwapCount: sched.autoAdjustSwapCount,
          strengthById: derived.strengthById,
          forcedPeriodStarters: updatedPeriodStarters,
          liveSeed: derived.seed
        });
        const newFutureSwaps = buildSwapsFromSchedule(
          steps,
          derived.activeFieldPlayers,
          targetPeriod === 1 ? 'PLAN' : 'AUTO_RECALC'
        ).filter(s => s.period >= targetPeriod);
        const historySwaps = (sched.swaps || []).filter(s => s.status !== 'PENDING' && s.period < targetPeriod);
        nextMatch = {
          ...nextMatch,
          scheduledRotation: {
            ...sched,
            ...(targetPeriod === 1 ? { initialStarters: selectedOutfieldIds.slice(0, 4), initialGkId: selectedGkId || undefined } : {}),
            periodStarters: updatedPeriodStarters,
            periodGkIds: updatedPeriodGkIds,
            swaps: [...historySwaps, ...newFutureSwaps],
            lastRecalculatedAt: Date.now(),
            lastRecalcReason: `iniciales ${targetPeriod}ª parte`,
            updatedAt: Date.now()
          }
        };
      }
    }

    const { outfieldSig, redCardSig } = computeMyOutfieldAndRedCardSig(nextMatch);
    lastOutfieldSigRef.current = outfieldSig;
    lastRedCardSigRef.current = redCardSig;

    if (fromBreak) {
      publishLiveClock(nextMatch.id, 0, nextMatch.globalDuration || 0, startTimer, false);
      setIsTimerRunning(startTimer);
      matchRef.current = nextMatch;
      setMatch(nextMatch);
      await updateMatchData(nextMatch);
      return;
    }

    matchRef.current = nextMatch;
    setMatch(nextMatch);
    if (startTimer) {
      const { executeToggleTimer } = await importWithRetry(() => import('./lib/liveMatchHandlers'));
      await executeToggleTimer({ ...getLiveMatchHandlerParams(), match: nextMatch });
    } else {
      await updateMatchData(nextMatch);
    }
  };

  const handleSkipPeriodStarters = async (startTimer: boolean) => {
    const promptState = periodStartersPrompt;
    const cur = mergeLiveClockIntoMatch(matchRef.current || match) || (matchRef.current || match);
    setPeriodStartersPrompt(null);
    if (!promptState || !cur) return;
    confirmedStartersPeriodKeyRef.current = `${cur.id}:${promptState.targetPeriod}`;
    if (promptState.fromBreak) {
      const { executeAdvancePeriod } = await importWithRetry(() => import('./lib/liveMatchHandlers'));
      await executeAdvancePeriod(getLiveMatchHandlerParams(), startTimer);
    } else if (startTimer && !isTimerRunning) {
      const { executeToggleTimer } = await importWithRetry(() => import('./lib/liveMatchHandlers'));
      await executeToggleTimer(getLiveMatchHandlerParams());
    }
  };

  const advancePeriod = async (startTimerAfter: boolean = false) => {
    const cur = mergeLiveClockIntoMatch(matchRef.current || match) || (matchRef.current || match);
    if (cur?.status !== 'TIMEOUT' && cur?.isBreak && cur.currentPeriod < (cur.settings?.periods || 1)) {
      const nextP = cur.currentPeriod + 1;
      if (shouldPromptPeriodStarters(cur, nextP)) {
        setPeriodStartersPrompt({ targetPeriod: nextP, fromBreak: true, startTimerAfter });
        return;
      }
    }
    const { executeAdvancePeriod } = await importWithRetry(() => import('./lib/liveMatchHandlers'));
    return executeAdvancePeriod(getLiveMatchHandlerParams(), startTimerAfter);
  };

  const handleStartExtraTime = async (numPeriods: number, durationMinutes: number) => {
    const { executeStartExtraTime } = await importWithRetry(() => import('./lib/liveMatchHandlers'));
    await executeStartExtraTime(getLiveMatchHandlerParams(), numPeriods, durationMinutes);
    const updated = matchRef.current;
    if (updated && shouldPromptPeriodStarters(updated, updated.currentPeriod)) {
      setPeriodStartersPrompt({ targetPeriod: updated.currentPeriod, fromBreak: false, startTimerAfter: true });
    }
  };

  const handleStartPenalties = async () => {
    const { executeStartPenalties } = await importWithRetry(() => import('./lib/liveMatchHandlers'));
    return executeStartPenalties(getLiveMatchHandlerParams());
  };

  const handleToggleTimer = async () => {
    const cur = mergeLiveClockIntoMatch(matchRef.current || match) || (matchRef.current || match);
    if (cur && cur.status !== 'FINISHED' && cur.status !== 'TIMEOUT') {
      if (cur.isBreak) {
        if (cur.currentPeriod < (cur.settings?.periods || 1)) {
          const nextP = cur.currentPeriod + 1;
          if (shouldPromptPeriodStarters(cur, nextP)) {
            setPeriodStartersPrompt({ targetPeriod: nextP, fromBreak: true, startTimerAfter: true });
            return;
          }
        }
      } else if (!isTimerRunning) {
        const curP = cur.currentPeriod || 1;
        const isFreshPeriodStart =
          (cur.duration || 0) === 0 &&
          !(cur.events || []).some(e => e.type === 'PERIOD_START' && e.period === curP);
        if (isFreshPeriodStart && shouldPromptPeriodStarters(cur, curP)) {
          setPeriodStartersPrompt({ targetPeriod: curP, fromBreak: false, startTimerAfter: true });
          return;
        }
      }
    }
    const { executeToggleTimer } = await importWithRetry(() => import('./lib/liveMatchHandlers'));
    return executeToggleTimer(getLiveMatchHandlerParams());
  };

  const endMatch = async () => {
    const { executeEndMatch } = await importWithRetry(() => import('./lib/liveMatchHandlers'));
    return executeEndMatch(getLiveMatchHandlerParams());
  };

  const restartMatch = async () => {
    const { executeRestartMatch } = await importWithRetry(() => import('./lib/liveMatchHandlers'));
    return executeRestartMatch(getLiveMatchHandlerParams());
  };

  const handleAutoDistributeTime = async () => {
    const { executeAutoDistributeTime } = await importWithRetry(() => import('./lib/liveMatchHandlers'));
    return executeAutoDistributeTime(getLiveMatchHandlerParams());
  };

  const handleAddManualEvent = async (matchId: string) => {
    const { executeAddManualEvent } = await importWithRetry(() => import('./lib/liveMatchHandlers'));
    return executeAddManualEvent(getLiveMatchHandlerParams(), matchId);
  };

  const handleUpdateEvent = async (matchId: string, updatedEvent: MatchEvent) => {
    const { executeUpdateEvent } = await importWithRetry(() => import('./lib/liveMatchHandlers'));
    return executeUpdateEvent(getLiveMatchHandlerParams(), matchId, updatedEvent);
  };

  const exportMatchHistory = async (matchToExport: Match) => {
    const cleanFilenamePart = (str: string) => (str || '').replace(/[/\\:*?"<>|]/g, '-').trim();
    const teamA = teams.find(t => t.id === matchToExport.teamAId)?.name || t('local');
    const teamB = teams.find(t => t.id === matchToExport.teamBId)?.name || t('rival');
    const eventTitle = matchToExport.eventTitle || `${teamA} vs ${teamB}`;
    const compObj = competitions.find(c => c.id === matchToExport.competitionId);
    const compName = compObj?.name || (matchToExport.eventType ? t(matchToExport.eventType.toLowerCase() as any) || matchToExport.eventType : 'Competición');
    const dateStr = matchToExport.date || new Date().toISOString().split('T')[0];
    const _filename = `${cleanFilenamePart(dateStr)}·${cleanFilenamePart(compName)}·${cleanFilenamePart(eventTitle)}`;

    // Open the official match report with complete A4 layout, light broadcast header and escudos
    setReportConfig({ type: 'MATCH', matchId: matchToExport.id });
  };

  const handleShareWhatsApp = async (matchToShare: Match) => {
    const { shareMatchViaWhatsApp } = await importWithRetry(() => import('./lib/matchExportUtils'));
    await shareMatchViaWhatsApp({ matchToShare, teams, t });
  };

  const deleteMatch = async (id: string) => {
    const { executeDeleteMatchAction } = await importWithRetry(() => import('./lib/matchCompCrudHandlers'));
    return executeDeleteMatchAction(getMatchCompCrudParams(), id);
  };

  const handleDeleteMatchWithConfirmation = (matchId: string) => {
    setConfirmation({
      isOpen: true,
      title: t('deleteMatch'),
      message: t('deleteMatchConfirm'),
      type: 'danger',
      onConfirm: () => deleteMatch(matchId)
    });
  };

  const [editingMatch, setEditingMatch] = useState<Match | null>(null);
  const saveCompetition = async (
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
  ) => {
    const { executeSaveCompetitionAction } = await importWithRetry(() => import('./lib/matchCompCrudHandlers'));
    return executeSaveCompetitionAction(
      getMatchCompCrudParams(),
      name,
      teamId,
      participatingTeamIds,
      id,
      division,
      temporadaId,
      fcfUrl,
      fcfGrupId,
      fcfCompId,
      category,
      stage
    );
  };

  const deleteCompetition = async (id: string) => {
    const { executeDeleteCompetitionAction } = await importWithRetry(() => import('./lib/matchCompCrudHandlers'));
    return executeDeleteCompetitionAction(getMatchCompCrudParams(), id);
  };

  // Shared universal fetcher for FCF group feeds (guarantees force=true, standings PJ/2 completeness validation, and unioning group-full + group-sync)
  const getFcfCompetitionSyncParams = () => ({
    competitions,
    teams,
    players,
    history,
    match,
    matchesForLists,
    clubProfile,
    currentUser,
    isEditingTeam,
    isSyncingAllComps,
    selectedCompetitionForStats,
    backgroundActaSyncTokenRef,
    saveData,
    saveAllData,
    unrecordDeletedEntity,
    unrecordDeletedEntities,
    setCompetitions,
    setTeams,
    setPlayers,
    setHistory,
    setTechnicalTeam,
    setSelectedCompetitionForStats,
    setSelectedMatchForReport,
    setActiveCompetitionTab,
    setActiveCompetitionsPageTab,
    setEventsCategoryFilter,
    setSyncingCompId,
    setSyncingTeamLeaguesId,
    setIsAutoUpdatingRoster,
    setIsSyncingAllComps,
    setPendingCompDuplicatesConfirm,
    setToast,
    handleImportFcfCompetitionSuccess,
    handleImportFcfRosterPlayers,
    resolveRivalFcfIdentifiers,
    areTeamsMatching,
    extractTeamLetter,
    t,
  });

  const handleSyncAllCompetitions = async (targetSeason?: unknown) => {
    const { executeSyncAllCompetitions } = await importWithRetry(() => import('./lib/fcfCompetitionSyncHandlers'));
    return executeSyncAllCompetitions(getFcfCompetitionSyncParams(), targetSeason);
  };

  const handleSyncCompetitionGroup = async (compInput: Competition, syncOptions?: { preserveActiveView?: boolean }) => {
    const { executeSyncCompetitionGroup } = await importWithRetry(() => import('./lib/fcfCompetitionSyncHandlers'));
    return executeSyncCompetitionGroup(getFcfCompetitionSyncParams(), compInput, syncOptions);
  };

  const handleSyncAuditGroupToCompetition = async (
    groupInfo: any,
    targetTeam?: any,
    options?: any
  ) => {
    const { executeSyncAuditGroupToCompetition } = await importWithRetry(() => import('./lib/fcfCompetitionSyncHandlers'));
    return executeSyncAuditGroupToCompetition(getFcfCompetitionSyncParams(), groupInfo, targetTeam, options);
  };

  const handleSyncAllClubAuditGroups = async (teamsWithGroups: Array<{ team: any; chosenGroup: any }>) => {
    const { executeSyncAllClubAuditGroups } = await importWithRetry(() => import('./lib/fcfCompetitionSyncHandlers'));
    return executeSyncAllClubAuditGroups(getFcfCompetitionSyncParams(), teamsWithGroups);
  };

  const syncTeamFromFcfAudit = async (team: Team, mode: 'leagues' | 'roster' = 'leagues') => {
    const { executeSyncTeamFromFcfAudit } = await importWithRetry(() => import('./lib/fcfCompetitionSyncHandlers'));
    return executeSyncTeamFromFcfAudit(getFcfCompetitionSyncParams(), team, mode);
  };

  const handleSyncTeamLeaguesAndInfoFromFcf = async (team: Team) => {
    const { executeSyncTeamLeaguesAndInfoFromFcf } = await importWithRetry(() => import('./lib/fcfCompetitionSyncHandlers'));
    return executeSyncTeamLeaguesAndInfoFromFcf(getFcfCompetitionSyncParams(), team);
  };

  const importOfficialMatches = async (matches: any[], options?: { silentToast?: boolean }) => {
    const { executeImportOfficialMatches } = await importWithRetry(() => import('./lib/fcfCompetitionSyncHandlers'));
    return executeImportOfficialMatches(getFcfCompetitionSyncParams(), matches, options);
  };

  const handleAssignPlayerToAuditTeam = async (player: any, targetTeam: any) => {
    const { executeAssignPlayerToAuditTeam } = await importWithRetry(() => import('./lib/fcfCompetitionSyncHandlers'));
    return executeAssignPlayerToAuditTeam(getFcfCompetitionSyncParams(), player, targetTeam);
  };

  const handleAssignStaffToAuditTeam = async (staff: any, targetTeam: any) => {
    const { executeAssignStaffToAuditTeam } = await importWithRetry(() => import('./lib/fcfCompetitionSyncHandlers'));
    return executeAssignStaffToAuditTeam(getFcfCompetitionSyncParams(), staff, targetTeam);
  };
  const handleNewSeasonMatches = async () => {
    const { executeNewSeasonMatches } = await importWithRetry(() => import('./lib/teamPlayerCrudHandlers'));
    return executeNewSeasonMatches(getTeamPlayerCrudParams());
  };

  const handleDeleteAllCompetitions = async () => {
    const { executeDeleteAllCompetitions } = await importWithRetry(() => import('./lib/teamPlayerCrudHandlers'));
    return executeDeleteAllCompetitions(getTeamPlayerCrudParams());
  };

  const [viewingMatchDetails, setViewingMatchDetails] = useState<Match | null>(null);

  useEffect(() => {
    try {
      if (viewingMatchDetails) {
        localStorage.setItem('futsal_viewing_match_id', viewingMatchDetails.id);
      } else {
        localStorage.removeItem('futsal_viewing_match_id');
      }
    } catch (e) {
      console.error('Error saving viewingMatchDetails ID:', e);
    }
  }, [viewingMatchDetails?.id]);
  const [matchDetailsEventTab, setMatchDetailsEventTab] = useState<'ALL' | 'GOAL' | 'CARDS' | 'SUBSTITUTION' | 'FOUL'>('ALL');

  const viewingMatchDetailsStats = useMemo(
    () => computeViewingMatchDetailsStats(viewingMatchDetails, players, teams),
    [viewingMatchDetails, players, teams]
  );

  const viewingChartPlayers = useMemo(() => {
    if (!viewingMatchDetails) return [];
    const matchTeamId = viewingMatchDetails.isMyTeamLocal !== false ? viewingMatchDetails.teamAId : viewingMatchDetails.teamBId;
    const uncalledIds = getMatchUncalledPlayerIds(viewingMatchDetails, players, teams);
    return players.filter(p => p.teamId === matchTeamId && !uncalledIds.has(p.id));
  }, [viewingMatchDetails, players, teams]);

  const getEventColorClasses = (event: MatchEvent, match: Match | null) =>
    computeEventColorClasses(event, match, players, eventIconSettings);

  const getEventIcon = (type: string, isStarter?: boolean, size = 14, event?: MatchEvent) => {
    let eventTypeKey: any = type;
    if (type === 'FOUL' && event?.foulType) {
      if (event.foulType === 'NON_ACCUMULABLE') eventTypeKey = 'FOUL_NON_ACCUMULABLE';
      else if (event.foulType === 'PENALTY' || event.foulType === 'DOUBLE_PENALTY') eventTypeKey = 'FOUL_PENALTY';
      else eventTypeKey = 'FOUL_ACCUMULABLE';
    }

    const myTeamId = match?.isMyTeamLocal !== false ? match?.teamAId : match?.teamBId;
    const eventTeamId = event?.teamId || (event?.playerId ? players.find(p => p.id === event.playerId)?.teamId : undefined);
    
    let category = 'SYSTEM';
    if (eventTeamId === myTeamId) category = 'MY_TEAM';
    else if (eventTeamId) category = 'RIVAL_TEAM';

    const custom = eventIconSettings?.[eventTypeKey + '_' + category] || eventIconSettings?.[eventTypeKey];
    if (custom) {
      const IconComp = AVAILABLE_ICONS[custom.iconName] || Trophy;
      return <IconComp size={size} style={{ color: custom.iconColor }} />;
    }

    switch (type) {
      case 'GOAL': return <Trophy size={size} />;
      case 'ASSIST': return <Award size={size} />;
      case 'YELLOW_CARD': return <div className="w-2 h-3 bg-yellow-400 rounded-sm" />;
      case 'RED_CARD': return <div className="w-2 h-3 bg-red-500 rounded-sm" />;
      case 'FOUL': return <AlertTriangle size={size} />;
      case 'SUBSTITUTION': return <ArrowLeftRight size={size} />;
      case 'SUB_IN': return <LogIn size={size} />;
      case 'SUB_OUT': return <LogOut size={size} />;
      case 'TIMEOUT': return <Clock size={size} />;
      case 'PERIOD_START': return <Play size={size} />;
      case 'PERIOD_END': return <Flag size={size} />;
      case 'BREAK_START': return <Timer size={size} />;
      case 'BREAK_END': return <Square size={size} fill="currentColor" />;
      case 'STARTER': return <User size={size} />;
      case 'CONVOCADO': return isStarter ? <User size={size} /> : <Users size={size} />;
      case 'UNCALLED': return <Users size={size} />;
      case 'PENALTY_SHOOTOUT_KICK': return <Target size={size} className="text-cyan-400" />;
      default: return null;
    }
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const { executeLogoUpload } = await importWithRetry(() => import('./lib/teamPlayerCrudHandlers'));
    return executeLogoUpload(getTeamPlayerCrudParams(), e);
  };

  const exportToCSV = async (matchToExport: Match) => {
    const { exportMatchToCSV } = await importWithRetry(() => import('./lib/matchExportUtils'));
    exportMatchToCSV({ matchToExport, players, teams, competitions, t });
  };

  const exportToText = async (matchToExport: Match) => {
    const { exportMatchToText } = await importWithRetry(() => import('./lib/matchExportUtils'));
    exportMatchToText({ matchToExport, players, teams, competitions, t });
  };

  const exportGlobalStatsToCSV = async () => {
    const { exportGlobalStatsToCSVFile } = await importWithRetry(() => import('./lib/matchExportUtils'));
    exportGlobalStatsToCSVFile({
      match,
      history,
      players,
      teams,
      calculatedStats,
      statsCompetitionFilter,
      statsTeamFilter,
      teamMap: teamsTabMeta.teamMap,
      t,
    });
  };

  const saveTacticsAsFormation = async (name: string) => {
    const { executeSaveTacticsAsFormation } = await importWithRetry(() => import('./lib/teamPlayerCrudHandlers'));
    return executeSaveTacticsAsFormation(getTeamPlayerCrudParams(), name);
  };

  const deleteFormation = async (id: string) => {
    const { executeDeleteFormation } = await importWithRetry(() => import('./lib/teamPlayerCrudHandlers'));
    return executeDeleteFormation(getTeamPlayerCrudParams(), id);
  };

  const handleAddTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    const { executeAddTeam } = await importWithRetry(() => import('./lib/teamPlayerCrudHandlers'));
    return executeAddTeam(getTeamPlayerCrudParams(), e);
  };

  const deleteTeamsBatch = async (teamIds: string[], options?: { notify?: boolean }) => {
    const { executeDeleteTeamsBatch } = await importWithRetry(() => import('./lib/teamPlayerCrudHandlers'));
    return executeDeleteTeamsBatch(getTeamPlayerCrudParams(), teamIds, options);
  };

  const deleteTeam = async (id: string, notify: boolean = true) => {
    await deleteTeamsBatch([id], { notify });
  };

  const deletePlayer = async (id: string) => {
    const { executeDeletePlayer } = await importWithRetry(() => import('./lib/teamPlayerCrudHandlers'));
    return executeDeletePlayer(getTeamPlayerCrudParams(), id);
  };

  const handleModalPhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const { executeModalPhotoUpload } = await importWithRetry(() => import('./lib/teamPlayerCrudHandlers'));
    return executeModalPhotoUpload(getTeamPlayerCrudParams(), e);
  };

  const handleAddPlayer = async (e: React.FormEvent) => {
    e.preventDefault();
    const { executeAddPlayer } = await importWithRetry(() => import('./lib/teamPlayerCrudHandlers'));
    return executeAddPlayer(getTeamPlayerCrudParams(), e);
  };

  const handleUpdatePlayerStrength = async (playerId: string, strength: number) => {
    const { executeUpdatePlayerStrength } = await importWithRetry(() => import('./lib/teamPlayerCrudHandlers'));
    return executeUpdatePlayerStrength(getTeamPlayerCrudParams(), playerId, strength);
  };

  const handleUpdatePlayerSecondaryPosition = async (playerId: string, secondaryPosition?: PlayerPosition) => {
    const { executeUpdatePlayerSecondaryPosition } = await importWithRetry(() => import('./lib/teamPlayerCrudHandlers'));
    return executeUpdatePlayerSecondaryPosition(getTeamPlayerCrudParams(), playerId, secondaryPosition);
  };

  // --- Unattended Scheduled Rotation Engine ---
  const lastOutfieldSigRef = useRef<string>('');
  const lastRedCardSigRef = useRef<string>('');
  const isExecutingAutoSwapRef = useRef<boolean>(false);

  const computeMyOutfieldAndRedCardSig = useCallback((m: Match | null | undefined) => {
    if (!m) return { outfieldSig: '', redCardSig: '' };
    const { myTeamId, lineupKey } = resolveMyTeamInfo(m, teams);
    const lineupArr = Array.isArray(m[lineupKey]) ? m[lineupKey] : [];
    const explicitGkId = resolveActivePeriodGkId(m, m.currentPeriod || 1);
    const outfieldIds = lineupArr.filter(id => {
      if (!id || id === 'BENCH' || id.startsWith('POS_')) return false;
      const p = players.find(x => x.id === id);
      if (!p) return false;
      if (explicitGkId) return p.id !== explicitGkId;
      return !isGoalkeeperPlayerHelper(p, m);
    });
    const redIds = (m.events || [])
      .filter(e => e.type === 'RED_CARD' && e.playerId)
      .filter(e => {
        if (e.teamId && myTeamId) return e.teamId === myTeamId;
        const p = players.find(x => x.id === e.playerId);
        return p ? (p.teamId === myTeamId || p.destinationTeamId === myTeamId) : false;
      })
      .map(e => e.playerId!);
    return {
      outfieldSig: `${m.id}|${Array.from(new Set(outfieldIds)).sort().join(',')}`,
      redCardSig: Array.from(new Set(redIds)).sort().join(',')
    };
  }, [players, teams]);

  const handleSaveScheduledRotation = async (state: ScheduledRotationState, applyStartersIfAtZero: boolean) => {
    const cur = matchRef.current;
    if (!cur) return;
    const synced = mergeLiveClockIntoMatch(cur) || cur;
    const curDur = synced.duration || 0;
    const curPeriod = synced.currentPeriod || 1;
    let nextMatch: Match = { ...synced };

    if (applyStartersIfAtZero && curDur === 0 && curPeriod === 1 && state.initialStarters.length === 4) {
      const { myTeamId, lineupKey } = resolveMyTeamInfo(synced, teams);
      const initialLineupKey = lineupKey === 'lineupA' ? 'initialLineupA' : 'initialLineupB';
      const existingLineup = Array.isArray(synced[lineupKey]) ? [...synced[lineupKey]] : [];
      const removedSet = getMatchUncalledPlayerIds(synced, players, teams);
      const inactiveStatuses = new Set(['dropped', 'return_available', 'loan_available']);

      const explicitP1GkId = state.periodGkIds?.[1] || state.initialGkId || '';
      let gkId = '';
      if (explicitP1GkId) {
        const chosenGk = players.find(p => p.id === explicitP1GkId);
        if (chosenGk && !removedSet.has(chosenGk.id) && !inactiveStatuses.has(chosenGk.status || '')) {
          gkId = chosenGk.id;
        }
      }
      if (!gkId && existingLineup[0]) {
        const p0 = players.find(p => p.id === existingLineup[0]);
        if (p0 && isGoalkeeperPlayerHelper(p0, synced) && !removedSet.has(p0.id) && !inactiveStatuses.has(p0.status || '')) {
          gkId = p0.id;
        }
      }
      if (!gkId && myTeamId) {
        const firstGk = players.find(
          p => p.teamId === myTeamId && isGoalkeeperPlayerHelper(p, synced) && !removedSet.has(p.id) && !inactiveStatuses.has(p.status || '')
        );
        if (firstGk) gkId = firstGk.id;
      }

      const effectiveTactics = (synced.tactics && synced.tactics.length >= 5)
        ? synced.tactics
        : formations.find(f => f.teamId === myTeamId)?.positions;
      const nextLineup = arrangeLineupByPosition(gkId, state.initialStarters, players, effectiveTactics);
      nextMatch = {
        ...nextMatch,
        [lineupKey]: nextLineup,
        [initialLineupKey]: [...nextLineup]
      };
    }

    nextMatch = {
      ...nextMatch,
      scheduledRotation: {
        ...state,
        updatedAt: Date.now()
      }
    };

    const { outfieldSig, redCardSig } = computeMyOutfieldAndRedCardSig(nextMatch);
    lastOutfieldSigRef.current = outfieldSig;
    lastRedCardSigRef.current = redCardSig;

    matchRef.current = nextMatch;
    setMatch(nextMatch);
    await updateMatchData(nextMatch);
    setToast({
      message: applyStartersIfAtZero && curDur === 0 && curPeriod === 1
        ? 'Plan y 5 iniciales guardados para En Vivo'
        : 'Plan guardado para En Vivo',
      type: 'success'
    });
  };

  const handleToggleAutoRotation = async () => {
    const cur = matchRef.current;
    if (!cur) return;
    if (!cur.scheduledRotation || !cur.scheduledRotation.swaps || cur.scheduledRotation.swaps.length === 0) {
      setIsRotationCalculatorOpen(true);
      setToast({ message: 'Configura y pulsa "Usar en En Vivo" para activar Auto Cambios', type: 'info' });
      return;
    }

    const synced = mergeLiveClockIntoMatch(cur) || cur;
    const sched = synced.scheduledRotation!;
    const nextEnabled = !sched.enabled;
    const curPeriod = synced.currentPeriod || 1;
    const curSec = synced.duration || 0;

    let nextSwaps = sched.swaps;
    if (nextEnabled) {
      // Skip strictly past pending swaps when enabling mid-match so old changes never burst-fire
      nextSwaps = sched.swaps.map(s => {
        if (s.status !== 'PENDING') return s;
        const isPast = s.period < curPeriod || (s.period === curPeriod && s.timeInPeriodSec < curSec - 2);
        return isPast ? { ...s, status: 'SKIPPED' as const } : s;
      });
    }

    const nextMatch: Match = {
      ...synced,
      scheduledRotation: {
        ...sched,
        enabled: nextEnabled,
        swaps: nextSwaps,
        updatedAt: Date.now()
      }
    };

    const { outfieldSig, redCardSig } = computeMyOutfieldAndRedCardSig(nextMatch);
    lastOutfieldSigRef.current = outfieldSig;
    lastRedCardSigRef.current = redCardSig;

    matchRef.current = nextMatch;
    setMatch(nextMatch);
    await updateMatchData(nextMatch);
    setToast({
      message: nextEnabled ? 'Auto Cambios ACTIVADO' : 'Auto Cambios en pausa',
      type: nextEnabled ? 'success' : 'info'
    });
  };

  const handleUndoLastAutoRotation = async () => {
    const cur = matchRef.current;
    if (!cur?.scheduledRotation?.lastSwapBatch) return;
    const synced = mergeLiveClockIntoMatch(cur) || cur;
    const sched = synced.scheduledRotation!;
    const batch = sched.lastSwapBatch!;
    const eventIdSet = new Set(batch.eventIds || []);

    const nextMatch: Match = {
      ...synced,
      [batch.lineupKey]: [...batch.prevLineup],
      events: (synced.events || []).filter(e => !eventIdSet.has(e.id)),
      scheduledRotation: {
        ...sched,
        // Pause auto-subs on undo so the undone swap does not immediately re-fire
        enabled: false,
        swaps: batch.prevSwapsSnapshot,
        lastSwapBatch: undefined,
        updatedAt: Date.now()
      }
    };

    const { outfieldSig, redCardSig } = computeMyOutfieldAndRedCardSig(nextMatch);
    lastOutfieldSigRef.current = outfieldSig;
    lastRedCardSigRef.current = redCardSig;

    matchRef.current = nextMatch;
    setMatch(nextMatch);
    await updateMatchData(nextMatch);
    setToast({ message: 'Cambio automático deshecho (Auto en pausa)', type: 'info', duration: 10000 });
  };

  const recalculateFutureSwaps = useCallback(async (reason: string, overrideMatch?: Match) => {
    const latest = matchRef.current;
    const base = (latest && overrideMatch && latest.id === overrideMatch.id)
      ? latest
      : (overrideMatch || latest);
    if (!base?.scheduledRotation) return;
    const synced = mergeLiveClockIntoMatch(base) || base;
    const sched = synced.scheduledRotation!;
    const curPeriod = synced.currentPeriod || 1;
    const curSec = synced.duration || 0;

    const derived = deriveLiveOutfieldState(synced, players, teams, curSec);
    if (derived.activeFieldPlayers.length < 4) return;

    const steps = computeRotationSchedule({
      activeFieldPlayers: derived.activeFieldPlayers,
      intervalMinutes: sched.intervalMinutes,
      periodDuration: synced.settings?.periodDuration || 25,
      periods: synced.settings?.periods || 2,
      baseMethodX: sched.baseMethodX,
      autoAdjustSwapCount: sched.autoAdjustSwapCount,
      strengthById: derived.strengthById,
      forcedPeriodStarters: sched.periodStarters,
      liveSeed: derived.seed
    });

    const newFutureSwaps = buildSwapsFromSchedule(steps, derived.activeFieldPlayers, 'AUTO_RECALC').filter(
      s => s.period > curPeriod || (s.period === curPeriod && s.timeInPeriodSec > curSec + 2)
    );

    const historySwaps = (sched.swaps || []).filter(s => s.status !== 'PENDING');
    const nextMatch: Match = {
      ...synced,
      scheduledRotation: {
        ...sched,
        swaps: [...historySwaps, ...newFutureSwaps],
        lastRecalculatedAt: Date.now(),
        lastRecalcReason: reason,
        updatedAt: Date.now()
      }
    };

    const { outfieldSig, redCardSig } = computeMyOutfieldAndRedCardSig(nextMatch);
    lastOutfieldSigRef.current = outfieldSig;
    lastRedCardSigRef.current = redCardSig;

    matchRef.current = nextMatch;
    setMatch(nextMatch);
    await updateMatchData(nextMatch);
    setToast({ message: `Rotación recalculada tras ${reason}`, type: 'info', duration: 10000 });
  }, [players, teams, computeMyOutfieldAndRedCardSig]);

  // Execute due scheduled swaps automatically while the live timer is running
  useEffect(() => {
    const isActive = Boolean(
      isTimerRunning &&
      match &&
      match.status === 'LIVE' &&
      !match.isBreak &&
      match.scheduledRotation?.enabled
    );
    if (!isActive) return;

    const checkAndExecuteDueSwaps = async () => {
      if (isExecutingAutoSwapRef.current) return;
      const cur = matchRef.current;
      if (!cur || cur.status !== 'LIVE' || cur.isBreak || !cur.scheduledRotation?.enabled) return;

      const synced = mergeLiveClockIntoMatch(cur) || cur;
      const sched = synced.scheduledRotation!;
      const curPeriod = synced.currentPeriod || 1;
      const curDur = synced.duration || 0;

      const dueCandidates = (sched.swaps || [])
        .filter(s => s.status === 'PENDING' && s.period === curPeriod && s.timeInPeriodSec <= curDur)
        .sort((a, b) => a.timeInPeriodSec - b.timeInPeriodSec);

      if (dueCandidates.length === 0) return;

      const targetTimeSec = dueCandidates[0].timeInPeriodSec;
      const dueGroup = dueCandidates.filter(s => s.timeInPeriodSec === targetTimeSec);
      if (dueGroup.length === 0) return;

      isExecutingAutoSwapRef.current = true;
      try {
        const { executeSwapAction } = await importWithRetry(() => import('./lib/liveMatchHandlers'));
        const { lineupKey } = resolveMyTeamInfo(synced, teams);
        const removedSet = getMatchUncalledPlayerIds(synced, players, teams);
        const inactiveStatuses = new Set(['dropped', 'return_available', 'loan_available']);
        const redCardIds = new Set(
          (synced.events || []).filter(e => e.type === 'RED_CARD' && e.playerId).map(e => e.playerId!)
        );

        const prevLineup = [...(synced[lineupKey] || [])];
        const prevEventIds = new Set((synced.events || []).map(e => e.id));
        const prevSwapsSnapshot = sched.swaps.map(s => ({ ...s }));
        const swapStatusById = new Map<string, { status: 'EXECUTED' | 'SKIPPED'; executedAt?: number }>();
        const executedLabels: string[] = [];

        let workingMatch: Match = { ...synced };
        const handlerParams = getLiveMatchHandlerParams();

        for (const sw of dueGroup) {
          const curLineupArr = Array.isArray(workingMatch[lineupKey]) ? workingMatch[lineupKey] : [];
          const inPlayer = players.find(p => p.id === sw.inId);
          const outPlayer = players.find(p => p.id === sw.outId);

          const explicitActiveGkId = resolveActivePeriodGkId(workingMatch, curPeriod);
          const isPlayerGkForPeriod = (pl: Player | undefined) => {
            if (!pl) return false;
            if (explicitActiveGkId) return pl.id === explicitActiveGkId;
            return isGoalkeeperPlayerHelper(pl, workingMatch);
          };

          const isValidIn = Boolean(
            inPlayer &&
            !isPlayerGkForPeriod(inPlayer) &&
            !removedSet.has(inPlayer.id) &&
            !inactiveStatuses.has(inPlayer.status || '') &&
            !redCardIds.has(inPlayer.id) &&
            !curLineupArr.includes(inPlayer.id)
          );
          const isValidOut = Boolean(
            outPlayer &&
            !isPlayerGkForPeriod(outPlayer) &&
            curLineupArr.includes(outPlayer.id)
          );

          if (!isValidIn || !isValidOut) {
            swapStatusById.set(sw.id, { status: 'SKIPPED' });
            continue;
          }

          const beforeLineup = [...curLineupArr];
          let swapped = executeSwapAction(handlerParams, sw.inId, sw.outId, workingMatch) || workingMatch;

          // Fallback for valid loaned players whose teamId differs from the host lineup player
          const afterLineup = Array.isArray(swapped[lineupKey]) ? swapped[lineupKey] : [];
          const changed = afterLineup.some((id, idx) => id !== beforeLineup[idx]);
          if (!changed) {
            const outIdx = beforeLineup.indexOf(sw.outId);
            if (outIdx !== -1) {
              const patchedLineup = [...beforeLineup];
              patchedLineup[outIdx] = sw.inId;
              const newEvent: MatchEvent = {
                id: Math.random().toString(36).substr(2, 9),
                matchId: workingMatch.id,
                type: 'SUBSTITUTION',
                playerId: sw.inId,
                relatedPlayerId: sw.outId,
                period: workingMatch.currentPeriod,
                timestamp: workingMatch.isBreak ? 0 : (workingMatch.duration || 0),
                realTimestamp: Date.now(),
                isStarter: false,
                isBreak: workingMatch.isBreak
              };
              swapped = {
                ...workingMatch,
                [lineupKey]: patchedLineup,
                events: [newEvent, ...(workingMatch.events || [])]
              };
            }
          }

          workingMatch = swapped;
          swapStatusById.set(sw.id, { status: 'EXECUTED', executedAt: Date.now() });
          const fmtToastName = (pl: Player | undefined, fallback: string) => {
            if (pl?.alias?.trim()) return pl.alias.trim();
            const raw = (pl?.name || fallback.replace(/^#\d+\s+/, '') || '').trim();
            if (!raw) return fallback;
            if (raw.includes(',')) {
              const [sn, fn] = raw.split(',');
              return `${(fn || '').trim().split(/\s+/)[0]} ${(sn || '').trim().split(/\s+/)[0]}`.trim();
            }
            return raw.split(/\s+/).slice(0, 2).join(' ');
          };
          executedLabels.push(`${fmtToastName(inPlayer, sw.inLabel)}→${fmtToastName(outPlayer, sw.outLabel)}`);
        }

        // Re-arrange the 4 outfield slots by established position (keeping GK strictly in slot 0)
        if (executedLabels.length > 0) {
          const curArr = Array.isArray(workingMatch[lineupKey]) ? workingMatch[lineupKey] : [];
          const { myTeamId: activeTeamId } = resolveMyTeamInfo(workingMatch, teams);
          const effectiveTactics = (workingMatch.tactics && workingMatch.tactics.length >= 5)
            ? workingMatch.tactics
            : formations.find(f => f.teamId === activeTeamId)?.positions;
          const activeGkSlot = resolveActivePeriodGkId(workingMatch, curPeriod) || curArr[0] || '';
          const outfieldAfter = curArr.filter(id => Boolean(id) && id !== activeGkSlot && id !== 'BENCH' && !id.startsWith('POS_'));
          const arranged = arrangeLineupByPosition(activeGkSlot, outfieldAfter, players, effectiveTactics);
          workingMatch = { ...workingMatch, [lineupKey]: arranged };
        }

        const newEventIds = (workingMatch.events || [])
          .filter(e => !prevEventIds.has(e.id))
          .map(e => e.id);

        const nextSwaps = sched.swaps.map(s => {
          const upd = swapStatusById.get(s.id);
          return upd ? { ...s, status: upd.status, executedAt: upd.executedAt } : s;
        });

        const nextMatch: Match = {
          ...workingMatch,
          scheduledRotation: {
            ...sched,
            swaps: nextSwaps,
            lastSwapBatch: executedLabels.length > 0 ? {
              timeFormatted: dueGroup[0].timeFormatted,
              period: dueGroup[0].period,
              swapIds: dueGroup.filter(sw => swapStatusById.get(sw.id)?.status === 'EXECUTED').map(sw => sw.id),
              executedAt: Date.now(),
              lineupKey,
              prevLineup,
              eventIds: newEventIds,
              prevSwapsSnapshot
            } : sched.lastSwapBatch,
            updatedAt: Date.now()
          }
        };

        const { outfieldSig, redCardSig } = computeMyOutfieldAndRedCardSig(nextMatch);
        lastOutfieldSigRef.current = outfieldSig;
        lastRedCardSigRef.current = redCardSig;

        matchRef.current = nextMatch;
        setMatch(nextMatch);
        await updateMatchData(nextMatch);
      } catch (err) {
        console.error('Error executing unattended rotation swap:', err);
      } finally {
        isExecutingAutoSwapRef.current = false;
      }
    };

    const timer = setInterval(checkAndExecuteDueSwaps, 500);
    return () => clearInterval(timer);
  }, [isTimerRunning, match?.id, match?.status, match?.isBreak, match?.scheduledRotation?.enabled, players, teams, computeMyOutfieldAndRedCardSig]);

  // Watch for manual substitutions or red cards while Auto Cambios is ON and dynamically recalculate future swaps
  useEffect(() => {
    const isActiveMatch = Boolean(match && ['LIVE', 'PAUSED', 'TIMEOUT'].includes(match.status));
    if (!match || !match.scheduledRotation?.enabled || !isActiveMatch) {
      const { outfieldSig, redCardSig } = computeMyOutfieldAndRedCardSig(match);
      lastOutfieldSigRef.current = outfieldSig;
      lastRedCardSigRef.current = redCardSig;
      return;
    }

    const { outfieldSig, redCardSig } = computeMyOutfieldAndRedCardSig(match);

    if (!lastOutfieldSigRef.current || lastOutfieldSigRef.current.split('|')[0] !== match.id) {
      lastOutfieldSigRef.current = outfieldSig;
      lastRedCardSigRef.current = redCardSig;
      return;
    }

    const redChanged = redCardSig !== lastRedCardSigRef.current && redCardSig.length > lastRedCardSigRef.current.length;
    const outfieldChanged = outfieldSig !== lastOutfieldSigRef.current;

    if (outfieldChanged || redChanged) {
      lastOutfieldSigRef.current = outfieldSig;
      lastRedCardSigRef.current = redCardSig;
      recalculateFutureSwaps(redChanged ? 'tarjeta roja' : 'cambio manual', match);
    }
  }, [match?.id, match?.status, match?.lineupA, match?.lineupB, match?.events?.length, match?.scheduledRotation?.enabled, computeMyOutfieldAndRedCardSig, recalculateFutureSwaps]);

  const handleDownloadBackup = async (overrideMatch?: Match | null, isAuto: boolean = false) => {
    const { executeDownloadBackup } = await importWithRetry(() => import('./lib/driveBackupHandlers'));
    return executeDownloadBackup(getDriveBackupHandlerParams(), overrideMatch, isAuto);
  };

  const handleShareBackupToDrive = async () => {
    const { executeShareBackupToDrive } = await importWithRetry(() => import('./lib/driveBackupHandlers'));
    return executeShareBackupToDrive(getDriveBackupHandlerParams());
  };

  const handleImportBackup = async (file: File) => {
    const { executeImportBackup } = await importWithRetry(() => import('./lib/driveBackupHandlers'));
    return executeImportBackup(getDriveBackupHandlerParams(), file);
  };

  const handleExecuteImport = async (mode: 'merge' | 'replace') => {
    const { executeConfirmImport } = await importWithRetry(() => import('./lib/driveBackupHandlers'));
    return executeConfirmImport(getDriveBackupHandlerParams(), mode);
  };

  const handleImportFromHandle = async (data: any) => {
    const { executeImportFromHandle } = await importWithRetry(() => import('./lib/driveBackupHandlers'));
    return executeImportFromHandle(getDriveBackupHandlerParams(), data);
  };


  const resetPlayerStats = async () => {
    const { executeResetPlayerStats } = await importWithRetry(() => import('./lib/teamPlayerCrudHandlers'));
    return executeResetPlayerStats(getTeamPlayerCrudParams());
  };

  const hasAnyGlobalModalOpen = Boolean(
    isCalendarSyncModalOpen ||
    isDriveSyncDecisionOpen ||
    isPlayerDeduplicationModalOpen ||
    isAddingPlayer ||
    isEditingPlayer ||
    isExitMatchModalOpen ||
    isTacticsEditorOpen ||
    isLegendModalOpen ||
    isNotesModalOpen ||
    isLiveStatsModalOpen ||
    isAddingTeam ||
    isLocationModalOpen ||
    isLogoSelectorOpen ||
    isClubProfileModalOpen ||
    addCategoryModalTeam ||
    isRestartingMatch ||
    viewingMatchDetails ||
    pendingEventType ||
    isSettingsOpen ||
    isRotationCalculatorOpen ||
    Boolean(periodStartersPrompt) ||
    isFatigueControlModalOpen ||
    isCaptainSelectorOpen ||
    isDorsalSelectorOpen ||
    isScoreEditModalOpen ||
    reportConfig ||
    editingEvent ||
    isCompetitionIdsModalOpen ||
    isTeamIdsModalOpen ||
    confirmation.isOpen ||
    cropModalState.isOpen ||
    isAskingForPenaltyGoal ||
    isSelectingPenaltyShooter ||
    isAiReportModalOpen ||
    isCompetitionStatsModalOpen ||
    selectedMatchForReport ||
    isDriveModalOpen ||
    isSegmentedExportOpen ||
    (isImportMergeModalOpen && importPreview) ||
    isScheduledMatchesModalOpen ||
    isCompetitionMatchModalOpen ||
    isCompetitionScoreModalOpen ||
    showInitialImportPrompt ||
    (match && isEndMatchModalOpen) ||
    showMatchFinishAnimation ||
    isTransferModalOpen ||
    isLoanSyncModalOpen ||
    isLoanModalOpen ||
    isLoanManagementModalOpen ||
    isWeekendSummaryModalOpen ||
    isLoanReturnModalOpen ||
    isFcfRostersModalOpen ||
    isClubAuditModalOpen ||
    isFcfSearchModalOpen ||
    isClubSelectorOpen ||
    selectedTeamForAliases ||
    isBulkDeleteTeamsModalOpen ||
    (pendingCompDuplicatesConfirm && pendingCompDuplicatesConfirm.items.length > 0)
  );

  if (isLoading) {
    return (
      <div className="min-h-screen bg-zinc-950 flex flex-col items-center justify-center space-y-6">
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
          className="w-16 h-16 border-4 border-emerald-500/20 border-t-emerald-500 rounded-full"
        />
        <div className="text-center space-y-2">
          <h2 className="text-xl font-black text-white uppercase tracking-widest">Futsal Pro</h2>
          <p className="text-zinc-500 text-xs font-bold uppercase tracking-[0.2em] animate-pulse">Cargando datos...</p>
        </div>
      </div>
    );
  }

  return (
    <div className={cn(
      "bg-zinc-950 text-zinc-100 font-sans selection:bg-emerald-500/30",
      activeTab === 'live' && match ? "h-[100dvh] max-h-[100dvh] overflow-hidden live-no-bounce overscroll-none" : "min-h-screen"
    )}>
      {/* Reset Stats Notification */}
      <AnimatePresence>
        {statsResetMessage && (
          <motion.div
            initial={{ opacity: 0, y: -50 }}
            animate={{ opacity: 1, y: 20 }}
            exit={{ opacity: 0, y: -50 }}
            className="fixed top-0 left-1/2 -translate-x-1/2 z-[300] bg-emerald-500 text-black px-6 py-3 rounded-full font-black shadow-2xl flex items-center gap-2"
          >
            <Check className="w-5 h-5" />
            {statsResetMessage}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Sidebar / Navigation Overlay */}
      <div 
        onClick={() => setIsNavVisible(false)}
        className={cn(
          "fixed inset-0 bg-black/60 backdrop-blur-sm z-[150] transition-opacity duration-300",
          isNavVisible ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"
        )}
      />
      
      <div
        className={cn(
          "fixed z-[500] bg-zinc-950/95 backdrop-blur-xl border-white/10 shadow-2xl flex transition-all duration-300",
          !isNavVisible && "pointer-events-none",
          navPosition === 'top' && "top-0 left-0 right-0 flex-row items-center justify-between px-2 py-1.5 sm:px-4 sm:py-2 border-b",
          navPosition === 'top' && (isNavVisible ? "translate-y-0" : "-translate-y-full"),
          
          navPosition === 'left' && "top-0 bottom-0 left-0 w-[84px] sm:w-[96px] flex-col justify-between py-6 px-2 border-r",
          navPosition === 'left' && (isNavVisible ? "translate-x-0" : "-translate-x-full"),

          navPosition === 'right' && "top-0 bottom-0 right-0 w-[84px] sm:w-[96px] flex-col justify-between py-6 px-2 border-l",
          navPosition === 'right' && (isNavVisible ? "translate-x-0" : "translate-x-full"),

          navPosition === 'fullscreen' && "inset-0 w-full h-full flex-col justify-center items-center p-6 bg-zinc-950/98 backdrop-blur-2xl",
          navPosition === 'fullscreen' && (isNavVisible ? "opacity-100 scale-100 pointer-events-auto" : "opacity-0 scale-95 pointer-events-none"),

          navPosition === 'bottom' && "bottom-0 left-0 right-0 flex-row items-center justify-between px-2 py-1.5 sm:px-4 sm:py-2 border-t",
          navPosition === 'bottom' && (isNavVisible ? "translate-y-0" : "translate-y-full")
        )}
      >
        <div className={cn(
          (navPosition === 'bottom' || navPosition === 'top') && "flex flex-row gap-1 sm:gap-1.5 w-full justify-between items-center flex-1 min-w-0",
          (navPosition === 'left' || navPosition === 'right') && "flex flex-col gap-2 w-full justify-center items-center flex-1 min-w-0",
          navPosition === 'fullscreen' && "grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-6 w-[90vw] max-w-6xl h-[80vh] max-h-[750px] my-auto items-stretch justify-items-stretch"
        )}>
          <NavIcon active={activeTab === 'live'} onClick={() => { if (match && match.status === 'FINISHED') { setMatch(null); } setActiveTab('live'); setIsNavVisible(false); }} icon={Timer} label={t('liveMatch')} scale={navIconScale} isFullScreenMode={navPosition === 'fullscreen'} />
          <NavIcon active={activeTab === 'teams'} onClick={() => { setActiveTab('teams'); setIsNavVisible(false); }} icon={Users} label={t('teams')} scale={navIconScale} isFullScreenMode={navPosition === 'fullscreen'} />
          <NavIcon active={activeTab === 'events'} onClick={() => { setActiveTab('events'); setIsNavVisible(false); }} icon={History} label={t('history')} scale={navIconScale} isFullScreenMode={navPosition === 'fullscreen'} />
          <NavIcon active={activeTab === 'competitions'} onClick={() => { setActiveTab('competitions'); setIsNavVisible(false); }} icon={Trophy} label={t('competitions')} scale={navIconScale} isFullScreenMode={navPosition === 'fullscreen'} />
          <NavIcon active={activeTab === 'stats'} onClick={() => { setActiveTab('stats'); setIsNavVisible(false); }} icon={BarChart3} label={t('stats')} scale={navIconScale} isFullScreenMode={navPosition === 'fullscreen'} />
          <NavIcon active={activeTab === 'settings'} onClick={() => { setActiveTab('settings'); setIsNavVisible(false); }} icon={Settings} label={t('settings')} scale={navIconScale} isFullScreenMode={navPosition === 'fullscreen'} />
        </div>
        
        <div className={cn(
          (navPosition === 'bottom' || navPosition === 'top') && "flex flex-row items-center gap-1 sm:gap-2 shrink-0 ml-1 sm:ml-2",
          (navPosition === 'left' || navPosition === 'right') && "flex flex-col items-center gap-2 shrink-0 mt-auto pt-4",
          navPosition === 'fullscreen' && "absolute top-6 right-6 flex flex-row items-center gap-2"
        )}>
          <button 
            onClick={toggleFullscreen}
            className={cn(
              "flex items-center justify-center p-2.5 rounded-xl transition-all duration-200",
              isFullscreen ? "text-emerald-400 bg-emerald-500/10 hover:bg-emerald-500/20" : "text-zinc-400 hover:bg-white/5 hover:text-white"
            )}
            title={isFullscreen ? (t('fullscreenDesc') || 'Salir de Pantalla Completa') : (t('fullScreenTitle') || 'Pantalla Completa')}
          >
            {isFullscreen ? <Minimize size={20} /> : <Maximize size={20} />}
          </button>

          <button 
            onClick={() => setIsNavVisible(false)}
            className="p-2 text-zinc-500 hover:text-white rounded-lg hover:bg-white/5 transition-colors"
            title={t('hideMenu')}
          >
            <X size={20} />
          </button>
        </div>
      </div>

      <button 
        onClick={() => setIsNavVisible(!isNavVisible)}
        className={cn(
          "fixed z-[600] p-4 rounded-full shadow-2xl transition-all duration-300 flex items-center justify-center",
          isNavVisible 
            ? "bg-rose-500 text-white hover:bg-rose-600 shadow-rose-950/50 scale-100" 
            : "bg-emerald-500 text-black hover:bg-emerald-400 shadow-black/50 scale-100",
          navButtonPosition === 'bottom-left' && "bottom-6 left-6",
          navButtonPosition === 'top-right' && "top-6 right-6",
          navButtonPosition === 'top-left' && "top-6 left-6",
          navButtonPosition === 'bottom-right' && "bottom-6 right-6"
        )}
        title={isNavVisible ? (t('hideMenu') || "Cerrar Menú") : (t('showMenu') || "Mostrar Menú")}
      >
        {isNavVisible ? <X size={24} /> : <Menu size={24} />}
      </button>

      <main className={cn(
        "max-w-full w-full mx-auto transition-all duration-300",
        activeTab === 'live' && match
          ? "h-[100dvh] max-h-[100dvh] overflow-hidden flex flex-col p-0 live-no-bounce overscroll-none"
          : "px-2 sm:px-4 md:px-6 pt-2 lg:pt-4 overflow-x-clip",
        activeTab === 'live' && !match
          ? "pb-6 lg:pb-4 min-h-[calc(100dvh-1.5rem)] flex flex-col justify-center"
          : activeTab === 'live' && match
            ? ""
            : "pb-24 lg:pb-8"
      )}>
        <Suspense fallback={
          <div className="min-h-[55vh] flex items-center justify-center">
            <div className="w-10 h-10 border-4 border-emerald-500/20 border-t-emerald-500 rounded-full animate-spin" />
          </div>
        }>
        <AnimatePresence mode="wait">
          {activeTab === 'live' && (
            <LiveTabView
              t={t}
              match={match}
              setMatch={setMatch}
              teams={teams}
              players={players}
              competitions={competitions}
              matchesForLists={matchesForLists}
              pendingCompetitionMatches={pendingCompetitionMatches}
              clubProfile={clubProfile}
              appIconId={appIconId}
              customAppIcon={customAppIcon}
              liveViewLayout={liveViewLayout}
              liveAvatarSettings={liveAvatarSettings}
              effectiveLiveAvatarSettings={effectiveLiveAvatarSettings}
              pitchColor={pitchColor}
              pitchView={pitchView}
              pitchRotationDefault={pitchRotationDefault}
              pitchRotationAlternative={pitchRotationAlternative}
              showRealClockInLive={showRealClockInLive}
              showLivePassingBall={showLivePassingBall}
              isTimerRunning={isTimerRunning}
              setIsTimerRunning={setIsTimerRunning}
              handleToggleTimer={handleToggleTimer}
              advancePeriod={advancePeriod}
              endMatch={endMatch}
              addEvent={addEvent}
              updateMatchData={updateMatchData}
              executeAllPendingSubstitutions={executeAllPendingSubstitutions}
              handleSwap={handleSwap}
              handleAssignToPitchSlot={handleAssignToPitchSlot}
              handleAddToMatch={handleAddToMatch}
              handleRemoveFromMatch={handleRemoveFromMatch}
              handleCaptainToolbarClick={handleCaptainToolbarClick}
              handleDorsalToolbarClick={handleDorsalToolbarClick}
              handleImportBackup={handleImportBackup}
              handleManualSyncToDrive={handleManualSyncToDrive}
              handleShareBackupToDrive={handleShareBackupToDrive}
              importedFileName={importedFileName}
              matchSettings={matchSettings}
              currentMatchStats={currentMatchStats}
              foulsA={foulsA}
              foulsB={foulsB}
              liveHomePlayers={liveHomePlayers}
              liveViewPlayers={liveViewPlayers}
              benchPlayers={benchPlayers}
              uncalledPlayers={uncalledPlayers}
              liveMatchTactics={liveMatchTactics}
              teamTactics={teamTactics}
              pitchPlayerSlots={pitchPlayerSlots}
              setPitchPlayerSlots={setPitchPlayerSlots}
              pendingSubstitutions={pendingSubstitutions}
              setPendingSubstitutions={setPendingSubstitutions}
              selectedPlayerForSwap={selectedPlayerForSwap}
              setSelectedPlayerForSwap={setSelectedPlayerForSwap}
              selectedPlayerForEvent={selectedPlayerForEvent}
              setSelectedPlayerForEvent={setSelectedPlayerForEvent}
              effectiveMatchCaptainId={effectiveMatchCaptainId}
              effectiveTechnicalTeamCollapsed={effectiveTechnicalTeamCollapsed}
              setIsTechnicalTeamCollapsed={setIsTechnicalTeamCollapsed}
              effectiveUncalledCollapsed={effectiveUncalledCollapsed}
              setIsUncalledCollapsed={setIsUncalledCollapsed}
              liveViewCOutOfTactics={liveViewCOutOfTactics}
              setLiveViewCOutOfTactics={setLiveViewCOutOfTactics}
              tacticsResetSignal={tacticsResetSignal}
              setTacticsResetSignal={setTacticsResetSignal}
              cardModalTab={cardModalTab}
              setCardModalTab={setCardModalTab}
              selectedCardType={selectedCardType}
              setSelectedCardType={setSelectedCardType}
              isCardSelectionOpen={isCardSelectionOpen}
              setIsCardSelectionOpen={setIsCardSelectionOpen}
              isFoulSelectionOpen={isFoulSelectionOpen}
              setIsFoulSelectionOpen={setIsFoulSelectionOpen}
              isOwnGoalSelected={isOwnGoalSelected}
              setIsOwnGoalSelected={setIsOwnGoalSelected}
              isAskingForAssist={isAskingForAssist}
              setIsAskingForAssist={setIsAskingForAssist}
              pendingGoalScorerId={pendingGoalScorerId}
              setPendingGoalScorerId={setPendingGoalScorerId}
              isSelectingPlayerForGoal={isSelectingPlayerForGoal}
              setIsSelectingPlayerForGoal={setIsSelectingPlayerForGoal}
              isSelectingPlayerForAssist={isSelectingPlayerForAssist}
              setIsSelectingPlayerForAssist={setIsSelectingPlayerForAssist}
              isSelectingTeamForGoal={isSelectingTeamForGoal}
              setIsSelectingTeamForGoal={setIsSelectingTeamForGoal}
              selectingTeamForGoal={selectingTeamForGoal}
              setSelectingTeamForGoal={setSelectingTeamForGoal}
              isSelectingTeamForFoul={isSelectingTeamForFoul}
              setIsSelectingTeamForFoul={setIsSelectingTeamForFoul}
              selectingTeamForFoul={selectingTeamForFoul}
              setSelectingTeamForFoul={setSelectingTeamForFoul}
              isSelectingTeamForTimeout={isSelectingTeamForTimeout}
              setIsSelectingTeamForTimeout={setIsSelectingTeamForTimeout}
              isPenaltyShootoutActive={isPenaltyShootoutActive}
              setIsPenaltyShootoutActive={setIsPenaltyShootoutActive}
              setIsAskingForPenaltyGoal={setIsAskingForPenaltyGoal}
              setIsSelectingPenaltyShooter={setIsSelectingPenaltyShooter}
              setPendingPenaltyTeam={setPendingPenaltyTeam}
              setPendingPenaltyType={setPendingPenaltyType}
              setCurrentTactics={setCurrentTactics}
              setIsDriveModalOpen={setIsDriveModalOpen}
              setIsEndMatchModalOpen={setIsEndMatchModalOpen}
              setIsExitMatchModalOpen={setIsExitMatchModalOpen}
              setIsFatigueControlModalOpen={setIsFatigueControlModalOpen}
              setIsLiveStatsModalOpen={setIsLiveStatsModalOpen}
              setIsNotesModalOpen={setIsNotesModalOpen}
              setIsRotationCalculatorOpen={setIsRotationCalculatorOpen}
              onToggleAutoRotation={handleToggleAutoRotation}
              onUndoLastAutoRotation={handleUndoLastAutoRotation}
              onRecalculateAutoRotation={() => recalculateFutureSwaps('reajuste manual')}
              canUndoAutoRotation={Boolean(match?.scheduledRotation?.lastSwapBatch)}
              setIsScheduledMatchesModalOpen={setIsScheduledMatchesModalOpen}
              setIsScoreEditModalOpen={setIsScoreEditModalOpen}
              setIsSegmentedExportOpen={setIsSegmentedExportOpen}
              setIsSettingsOpen={setIsSettingsOpen}
              setIsTacticsEditorOpen={setIsTacticsEditorOpen}
              setReportConfig={setReportConfig}
              setScoreEditTeam={setScoreEditTeam}
              setShowMatchFinishAnimation={setShowMatchFinishAnimation}
              technicalTeam={technicalTeam}
              technicalTeamMembers={technicalTeamMembers}
              rivalTechnicalTeamMembers={rivalTechnicalTeamMembers}
              liveRemovedPlayersArray={liveRemovedPlayersArray}
              matchRemovedPlayerIds={matchRemovedPlayerIds}
              resolveMatchTeamId={resolveMatchTeamId}
              currentUser={currentUser}
              setCurrentUser={setCurrentUser}
              isDriveConnected={isDriveConnected}
              driveUser={driveUser}
              handleDriveLogin={handleDriveLogin}
              handleDriveLogout={handleDriveLogout}
              handleSyncFromDrive={handleSyncFromDrive}
              lastBackupDate={lastBackupDate}
              driveFolderName={driveFolderName}
              formations={formations}
              isPlayerActivelyLoanedOutFromTeam={isPlayerActivelyLoanedOutFromTeam}
            />
          )}

          {activeTab === 'competitions' && (
            <CompetitionsTabView
              t={t}
              clubHeaderLogoSrc={clubHeaderLogoSrc}
              teams={teams}
              players={players}
              competitions={competitions}
              history={history}
              match={match}
              matchesForLists={matchesForLists}
              compByIdMap={compByIdMap}
              matchesByCompIdMap={matchesByCompIdMap}
              teamsTabMeta={teamsTabMeta}
              categoryFilterOptions={categoryFilterOptions}
              competitionCategoryTabs={competitionCategoryTabs}
              competitionsSeasonFilter={competitionsSeasonFilter}
              setCompetitionsSeasonFilter={setCompetitionsSeasonFilter}
              competitionsSeasonFilterOptions={competitionsSeasonFilterOptions}
              competitionsCategoryFilter={competitionsCategoryFilter}
              setCompetitionsCategoryFilter={setCompetitionsCategoryFilter}
              activeCompetitionsPageTab={activeCompetitionsPageTab}
              setActiveCompetitionsPageTab={setActiveCompetitionsPageTab}
              compTeamFilter={compTeamFilter}
              setCompTeamFilter={setCompTeamFilter}
              compMatchStatusTab={compMatchStatusTab}
              setCompMatchStatusTab={setCompMatchStatusTab}
              compSortField={compSortField}
              setCompSortField={setCompSortField}
              compSortOrder={compSortOrder}
              setCompSortOrder={setCompSortOrder}
              visibleCompMatchesLimit={visibleCompMatchesLimit}
              setVisibleCompMatchesLimit={setVisibleCompMatchesLimit}
              editingCompetition={editingCompetition}
              setEditingCompetition={setEditingCompetition}
              setNewCompetitionName={setNewCompetitionName}
              setNewCompetitionTeamId={setNewCompetitionTeamId}
              setIsClubAuditModalOpen={setIsClubAuditModalOpen}
              setIsWeekendSummaryModalOpen={setIsWeekendSummaryModalOpen}
              isSyncingAllComps={isSyncingAllComps}
              syncingCompId={syncingCompId}
              isDeletingCompetition={isDeletingCompetition}
              handleSyncAllCompetitions={handleSyncAllCompetitions}
              handleSyncCompetitionGroup={handleSyncCompetitionGroup}
              handleDeleteAllCompetitions={handleDeleteAllCompetitions}
              handleDeleteMatchWithConfirmation={handleDeleteMatchWithConfirmation}
              handleStartCompetitionMatchLive={handleStartCompetitionMatchLive}
              handleManualFinishMatch={handleManualFinishMatch}
              handleQuickAddRivalTeam={handleQuickAddRivalTeam}
              saveCompetition={saveCompetition}
              deleteCompetition={deleteCompetition}
              setSelectedCompetitionForIds={setSelectedCompetitionForIds}
              setIsCompetitionIdsModalOpen={setIsCompetitionIdsModalOpen}
              setSelectedCompetitionForStats={setSelectedCompetitionForStats}
              setIsCompetitionStatsModalOpen={setIsCompetitionStatsModalOpen}
              setSelectedCompetitionForMatch={setSelectedCompetitionForMatch}
              setEditingCompetitionMatch={setEditingCompetitionMatch}
              setIsCompetitionMatchModalOpen={setIsCompetitionMatchModalOpen}
              setSelectedCompetitionMatchForScore={setSelectedCompetitionMatchForScore}
              setIsCompetitionScoreModalOpen={setIsCompetitionScoreModalOpen}
              setSelectedMatchForReport={setSelectedMatchForReport}
              setReportConfig={setReportConfig}
              setFcfInitialData={setFcfInitialData}
              setIsFcfRostersModalOpen={setIsFcfRostersModalOpen}
              setIsFcfSearchModalOpen={setIsFcfSearchModalOpen}
            />
          )}

          {activeTab === 'events' && (
            <EventsTabView
              t={t}
              clubHeaderLogoSrc={clubHeaderLogoSrc}
              teams={teams}
              competitions={competitions}
              history={history}
              matchesForLists={clubMatchesForLists}
              compByIdMap={compByIdMap}
              matchesByCompIdMap={clubMatchesByCompIdMap}
              teamsTabMeta={teamsTabMeta}
              categoryFilterOptions={categoryFilterOptions}
              eventsCategoryTabs={eventsCategoryTabs}
              eventsSeasonFilter={eventsSeasonFilter}
              setEventsSeasonFilter={setEventsSeasonFilter}
              eventsSeasonFilterOptions={eventsSeasonFilterOptions}
              eventsCategoryFilter={eventsCategoryFilter}
              setEventsCategoryFilter={setEventsCategoryFilter}
              activeCompetitionTab={activeCompetitionTab}
              setActiveCompetitionTab={setActiveCompetitionTab}
              eventsSortField={eventsSortField}
              setEventsSortField={setEventsSortField}
              eventsSortOrder={eventsSortOrder}
              setEventsSortOrder={setEventsSortOrder}
              eventsMatchStatusTab={eventsMatchStatusTab}
              setEventsMatchStatusTab={setEventsMatchStatusTab}
              visibleEventsLimit={visibleEventsLimit}
              setVisibleEventsLimit={setVisibleEventsLimit}
              getCategoryTeamIds={getCategoryTeamIds}
              isUnlinkedMatchOfficial={isUnlinkedMatchOfficial}
              doesMatchBelongToEventsFilter={doesMatchBelongToEventsFilter}
              getMatchSeason={getMatchSeason}
              handleNewSeasonMatches={handleNewSeasonMatches}
              handleStartCompetitionMatchLive={handleStartCompetitionMatchLive}
              handleManualFinishMatch={handleManualFinishMatch}
              deleteMatch={deleteMatch}
              setToast={setToast}
              setEditingMatch={setEditingMatch}
              setIsSettingsOpen={setIsSettingsOpen}
              setReportConfig={setReportConfig}
              setViewingMatchDetails={setViewingMatchDetails}
              setConfirmation={setConfirmation}
              setSelectedCompetitionMatchForScore={setSelectedCompetitionMatchForScore}
              setIsCompetitionScoreModalOpen={setIsCompetitionScoreModalOpen}
              setSelectedMatchForReport={setSelectedMatchForReport}
            />
          )}

          {activeTab === 'stats' && (
            <motion.div
              key="stats"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="pt-1 sm:pt-2"
            >
              <StatsView
                players={players}
                teams={teams}
                competitions={competitions}
                history={history}
                match={match}
                calculatedStats={calculatedStats}
                statsTeamFilter={statsTeamFilter}
                setStatsTeamFilter={setStatsTeamFilter}
                statsCompetitionFilter={statsCompetitionFilter}
                setStatsCompetitionFilter={setStatsCompetitionFilter}
                statsSeasonFilter={statsSeasonFilter}
                setStatsSeasonFilter={setStatsSeasonFilter}
                clubLogoUrl={clubHeaderLogoSrc}
                onSelectPlayer={(player) => setSelectedPlayerProfile(player.id)}
                onExportCSV={exportGlobalStatsToCSV}
                onViewReport={() => setReportConfig({ type: 'stats' })}
                careerProfiles={careerProfiles}
                dismissedHistoryKeys={dismissedHistoryLinks}
                onDismissHistoryLink={handleDismissHistoryLink}
                onRestoreHistoryLinks={handleRestoreHistoryLinks}
                onOpenDeduplicationModal={handleOpenDeduplicationModal}
              />

              {Boolean(selectedPlayerProfile) && (
                <Suspense fallback={null}>
                  <PlayerProfileModal
                    selectedPlayerProfile={selectedPlayerProfile}
                    setSelectedPlayerProfile={setSelectedPlayerProfile}
                    players={players}
                    teams={teams}
                    history={history}
                    match={match}
                    calculatedStats={calculatedStats}
                    careerProfiles={careerProfiles}
                    t={t}
                    isCapturing={isCapturing}
                    handlePhotoUpload={handlePhotoUpload}
                    handleCameraCapture={handleCameraCapture}
                    handleDeletePlayerPhoto={handleDeletePlayerPhoto}
                    handleDismissHistoryLink={handleDismissHistoryLink}
                    setSelectedMatchForReport={setSelectedMatchForReport}
                  />
                </Suspense>
              )}
            </motion.div>
          )}

          {activeTab === 'teams' && (
            <TeamsTabView
              t={t}
              clubProfile={clubProfile}
              teams={teams}
              players={players}
              competitions={competitions}
              history={history}
              matchesForLists={matchesForLists}
              matchesByCompIdMap={matchesByCompIdMap}
              teamsMatchingHeaderFilters={teamsMatchingHeaderFilters}
              teamsTabMeta={teamsTabMeta}
              allTeamSeasons={allTeamSeasons}
              teamCategoryTabs={teamCategoryTabs}
              categoryFilterOptions={categoryFilterOptions}
              playersByTeamLookup={playersByTeamLookup}
              matchCountByTeamId={matchCountByTeamId}
              leagueActaAttendanceByTeam={leagueActaAttendanceByTeam}
              teamFilter={teamFilter}
              setTeamFilter={setTeamFilter}
              selectedTeamSeasonTab={selectedTeamSeasonTab}
              setSelectedTeamSeasonTab={setSelectedTeamSeasonTab}
              selectedTeamCategoryTab={selectedTeamCategoryTab}
              setSelectedTeamCategoryTab={setSelectedTeamCategoryTab}
              selectedRivalGroupCategory={selectedRivalGroupCategory}
              setSelectedRivalGroupCategory={setSelectedRivalGroupCategory}
              collapsedRivalClubs={collapsedRivalClubs}
              setCollapsedRivalClubs={setCollapsedRivalClubs}
              visibleRivalGroupsLimit={visibleRivalGroupsLimit}
              setVisibleRivalGroupsLimit={setVisibleRivalGroupsLimit}
              liveAvatarSettings={liveAvatarSettings}
              setLiveAvatarSettings={setLiveAvatarSettings}
              isAutoUpdatingRoster={isAutoUpdatingRoster}
              syncingTeamLeaguesId={syncingTeamLeaguesId}
              isSyncingLoans={isSyncingLoans}
              handleOpenDeduplicationModal={handleOpenDeduplicationModal}
              handleAutoUpdateRosterFromFcf={handleAutoUpdateRosterFromFcf}
              handleSyncTeamLeaguesAndInfoFromFcf={handleSyncTeamLeaguesAndInfoFromFcf}
              handleSyncAllLoans={handleSyncAllLoans}
              handleOpenAddPlayer={handleOpenAddPlayer}
              openEditPlayerModal={openEditPlayerModal}
              handleReturnPlayer={handleReturnPlayer}
              syncRivalCategoriesWithMyTeams={syncRivalCategoriesWithMyTeams}
              deleteTeamsBatch={deleteTeamsBatch}
              toggleTeamFavorite={toggleTeamFavorite}
              setActiveTab={setActiveTab}
              setActiveCompetitionsPageTab={setActiveCompetitionsPageTab}
              setCompetitionsCategoryFilter={setCompetitionsCategoryFilter}
              setCompetitionsSeasonFilter={setCompetitionsSeasonFilter}
              setAddCategoryModalTeam={setAddCategoryModalTeam}
              setConfirmation={setConfirmation}
              setCurrentTactics={setCurrentTactics}
              setEditingCompetition={setEditingCompetition}
              setGenerateAllRivalCategories={setGenerateAllRivalCategories}
              setIsAddingPlayer={setIsAddingPlayer}
              setIsAddingTeam={setIsAddingTeam}
              setIsBulkDeleteTeamsModalOpen={setIsBulkDeleteTeamsModalOpen}
              setIsClubAuditModalOpen={setIsClubAuditModalOpen}
              setIsEditingTeam={setIsEditingTeam}
              setIsLoanManagementModalOpen={setIsLoanManagementModalOpen}
              setIsLocationModalOpen={setIsLocationModalOpen}
              setIsLogoSelectorOpen={setIsLogoSelectorOpen}
              setIsRivalTeam={setIsRivalTeam}
              setIsTacticsEditorOpen={setIsTacticsEditorOpen}
              setIsTeamFavorite={setIsTeamFavorite}
              setIsTransferModalOpen={setIsTransferModalOpen}
              setIsWeekendSummaryModalOpen={setIsWeekendSummaryModalOpen}
              setLoanInitialTargetTeamId={setLoanInitialTargetTeamId}
              setModalCustomCategoryInput={setModalCustomCategoryInput}
              setModalIsCustomCategory={setModalIsCustomCategory}
              setModalSelectedCategory={setModalSelectedCategory}
              setModalSelectedSeason={setModalSelectedSeason}
              setNewCompetitionName={setNewCompetitionName}
              setNewCompetitionTeamId={setNewCompetitionTeamId}
              setNewPlayerTeamId={setNewPlayerTeamId}
              setNewTeamAlias={setNewTeamAlias}
              setNewTeamAvatarDisplayMode={setNewTeamAvatarDisplayMode}
              setNewTeamCategory={setNewTeamCategory}
              setNewTeamCity={setNewTeamCity}
              setNewTeamCoordinates={setNewTeamCoordinates}
              setNewTeamDivision={setNewTeamDivision}
              setNewTeamFcfClubCode={setNewTeamFcfClubCode}
              setNewTeamFcfClubId={setNewTeamFcfClubId}
              setNewTeamFcfGroupId={setNewTeamFcfGroupId}
              setNewTeamFcfTeamId={setNewTeamFcfTeamId}
              setNewTeamGoogleMapsUrl={setNewTeamGoogleMapsUrl}
              setNewTeamKits={setNewTeamKits}
              setNewTeamLatitude={setNewTeamLatitude}
              setNewTeamLetter={setNewTeamLetter}
              setNewTeamLongitude={setNewTeamLongitude}
              setNewTeamName={setNewTeamName}
              setNewTeamPostalCode={setNewTeamPostalCode}
              setNewTeamProvince={setNewTeamProvince}
              setNewTeamSeason={setNewTeamSeason}
              setNewTeamStreetAddress={setNewTeamStreetAddress}
              setNewTeamVenue={setNewTeamVenue}
              setReportConfig={setReportConfig}
              setSelectedAuditTeam={setSelectedAuditTeam}
              setTeamLogo={setTeamLogo}
              setTeamTactics={setTeamTactics}
              setTechnicalTeam={setTechnicalTeam}
              renderPlayerStatusIcon={renderPlayerStatusIcon}
              getPlayerStatusText={getPlayerStatusText}
              isPlayerActivelyLoanedOutFromTeam={isPlayerActivelyLoanedOutFromTeam}
              findActiveLoanCounterpart={findActiveLoanCounterpart}
              doesTeamMatchFilterCategory={doesTeamMatchFilterCategory}
              expandedTeamId={expandedTeamId}
              setExpandedTeamId={setExpandedTeamId}
              expandedRivalMatchesTeamId={expandedRivalMatchesTeamId}
              setExpandedRivalMatchesTeamId={setExpandedRivalMatchesTeamId}
              teamTactics={teamTactics}
              setSelectedTeamForAliases={setSelectedTeamForAliases}
              match={match}
              pitchView={pitchView}
            />
          )}

          {activeTab === 'settings' && (
            <motion.div
              key="settings"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              className="pt-8 space-y-8 w-full max-w-full overflow-x-clip"
            >
              <SettingsComponent 
                resetPlayerStats={resetPlayerStats}
                lastBackupDate={lastBackupDate}
                importedFileName={importedFileName}
                onManualBackup={handleManualBackup}
                onDownloadBackup={() => handleDownloadBackup()}
                onShareBackup={handleShareBackupToDrive}
                onOpenSegmentedExport={() => setIsSegmentedExportOpen(true)}
                onImportBackup={handleImportBackup}
                teams={teams}
                onUpdateTeam={async (updatedTeam: Team) => {
                  await saveData('teams', updatedTeam.id, updatedTeam);
                  setTeams(prev => prev.map(t => t.id === updatedTeam.id ? updatedTeam : t));
                }}
                onImportFromHandle={handleImportFromHandle}
                isDriveConnected={isDriveConnected}
                driveUser={driveUser}
                onDriveLogin={handleDriveLogin}
                onDriveLogout={handleDriveLogout}
                onSyncFromDrive={handleSyncFromDrive}
                onManualSyncToDrive={handleManualSyncToDrive}
                onOpenDriveModal={() => setIsDriveModalOpen(true)}
                hasPreSyncBackup={hasPreSyncBackup}
                onRestorePreSyncBackup={handleRestorePreSyncBackup}
                onOpenCalendarModal={() => setIsCalendarSyncModalOpen(true)}
                clubProfile={clubProfile}
                onOpenClubProfileModal={() => setIsClubProfileModalOpen(true)}
                driveFolderName={driveFolderName}
                setDriveFolderName={setDriveFolderName}
                liveViewLayout={liveViewLayout}
                setLiveViewLayout={setLiveViewLayout}
                pitchColor={pitchColor}
                setPitchColor={setPitchColor}
                pitchView={pitchView}
                setPitchView={setPitchView}
                pitchRotationDefault={pitchRotationDefault}
                setPitchRotationDefault={setPitchRotationDefault}
                pitchRotationAlternative={pitchRotationAlternative}
                setPitchRotationAlternative={setPitchRotationAlternative}
                eventIconSettings={eventIconSettings}
                setEventIconSettings={setEventIconSettings}
                navPosition={navPosition}
                setNavPosition={setNavPosition}
                navButtonPosition={navButtonPosition}
                setNavButtonPosition={setNavButtonPosition}
                navIconScale={navIconScale}
                setNavIconScale={setNavIconScale}
                appIconId={appIconId}
                setAppIconId={setAppIconId}
                customAppIcon={customAppIcon}
                setCustomAppIcon={setCustomAppIcon}
                themeMode={themeMode}
                setThemeMode={handleThemeModeChange}
                avatarSettings={liveAvatarSettings}
                setAvatarSettings={setLiveAvatarSettings}
                showRealClockInLive={showRealClockInLive}
                setShowRealClockInLive={setShowRealClockInLive}
                showLivePassingBall={showLivePassingBall}
                setShowLivePassingBall={setShowLivePassingBall}
                suEnabled={suState?.enabled}
                onToggleSu={toggleSuMode}
              />
            </motion.div>
          )}
        </AnimatePresence>
        </Suspense>
        
</main>

      <AnimatePresence>
        {toast && (
          <Toast 
            message={toast.message} 
            type={toast.type} 
            duration={toast.duration}
            onClose={handleCloseToast} 
          />
        )}
      </AnimatePresence>

      {hasAnyGlobalModalOpen && (
      <Suspense fallback={null}>
      <GlobalModals
        activeKitColorEdit={activeKitColorEdit}
        addCategoryModalTeam={addCategoryModalTeam}
        addEvent={addEvent}
        aiReportContent={aiReportContent}
        availableIcons={AVAILABLE_ICONS}
        calculatedStats={calculatedStats}
        calendarMatchesCountMap={calendarMatchesCountMap}
        cardModalTab={cardModalTab}
        closeCropper={closeCropper}
        clubProfile={clubProfile}
        compStatsModalInitialTab={compStatsModalInitialTab}
        competitions={competitions}
        confirmation={confirmation}
        cropModalState={cropModalState}
        currentAiReportTitle={currentAiReportTitle}
        currentMatchStats={currentMatchStats}
        currentTactics={currentTactics}
        currentUser={currentUser}
        deleteCompetition={deleteCompetition}
        deleteFormation={deleteFormation}
        deleteMatch={deleteMatch}
        deletePlayer={deletePlayer}
        deleteTeam={deleteTeam}
        deleteTeamsBatch={deleteTeamsBatch}
        dorsalInputValue={dorsalInputValue}
        driveFolderName={driveFolderName}
        driveSyncRemoteData={driveSyncRemoteData}
        editingCompetitionMatch={editingCompetitionMatch}
        editingEvent={editingEvent}
        editingMatch={editingMatch}
        effectiveLiveAvatarSettings={effectiveLiveAvatarSettings}
        effectiveMatchCaptainId={effectiveMatchCaptainId}
        endMatch={endMatch}
        eventIconSettings={eventIconSettings}
        exportGlobalStatsToCSV={exportGlobalStatsToCSV}
        exportMatchHistory={exportMatchHistory}
        exportToCSV={exportToCSV}
        exportToText={exportToText}
        fcfInitialData={fcfInitialData}
        formatTime={formatTime}
        formations={formations}
        generateAllRivalCategories={generateAllRivalCategories}
        getEventColorClasses={getEventColorClasses}
        getEventIcon={getEventIcon}
        getPlayerStatusText={getPlayerStatusText}
        handleAddCategoryFromModal={handleAddCategoryFromModal}
        handleAddManualEvent={handleAddManualEvent}
        handleAddPlayer={handleAddPlayer}
        handleAddTeam={handleAddTeam}
        handleApplyAllSyncDecisions={handleApplyAllSyncDecisions}
        handleApplyDriveSyncAction={handleApplyDriveSyncAction}
        handleAssignMatchCaptain={handleAssignMatchCaptain}
        handleAssignMatchPlayerNumber={handleAssignMatchPlayerNumber}
        handleAssignPlayerToAuditTeam={handleAssignPlayerToAuditTeam}
        handleAssignStaffToAuditTeam={handleAssignStaffToAuditTeam}
        handleAutoDistributeTime={handleAutoDistributeTime}
        handleConfirmPlayerMerge={handleConfirmPlayerMerge}
        handleConfirmPeriodStarters={handleConfirmPeriodStarters}
        handleConfirmReturnLoanedPlayers={handleConfirmReturnLoanedPlayers}
        handleSkipPeriodStarters={handleSkipPeriodStarters}
        handleDeleteMatchWithConfirmation={handleDeleteMatchWithConfirmation}
        handleDownloadFileFromDrive={handleDownloadFileFromDrive}
        handleExecuteImport={handleExecuteImport}
        handleExportReportPdf={handleExportReportPdf}
        handleImportBackup={handleImportBackup}
        handleImportFcfCompetitionSuccess={handleImportFcfCompetitionSuccess}
        handleImportFcfRosterPlayers={handleImportFcfRosterPlayers}
        handleImportFileFromDrive={handleImportFileFromDrive}
        handleLoanPlayer={handleLoanPlayer}
        handleLogoUpload={handleLogoUpload}
        handleManualFinishMatch={handleManualFinishMatch}
        handleModalPhotoUpload={handleModalPhotoUpload}
        handleOpenCreateTeamModal={handleOpenCreateTeamModal}
        handleQuickAddRivalTeam={handleQuickAddRivalTeam}
        handleReconstructRoster={handleReconstructRoster}
        handleReturnPlayer={handleReturnPlayer}
        handleSaveClubProfile={handleSaveClubProfile}
        handleSaveCompetitionMatch={handleSaveCompetitionMatch}
        handleSaveCompetitionMatchScore={handleSaveCompetitionMatchScore}
        handleSelectFcfCompetitionFromSearch={handleSelectFcfCompetitionFromSearch}
        handleSelectTeamAliasName={handleSelectTeamAliasName}
        handleShareWhatsApp={handleShareWhatsApp}
        handleStartCompetitionMatchLive={handleStartCompetitionMatchLive}
        handleStartExtraTime={handleStartExtraTime}
        handleStartPenalties={handleStartPenalties}
        handleSwap={handleSwap}
        handleSyncAllClubAuditGroups={handleSyncAllClubAuditGroups}
        handleSyncAllCompetitions={handleSyncAllCompetitions}
        handleSyncAllLoans={handleSyncAllLoans}
        handleSyncAuditGroupToCompetition={handleSyncAuditGroupToCompetition}
        handleSyncCalendar={handleSyncCalendar}
        handleSyncCompetitionGroup={handleSyncCompetitionGroup}
        handleTransferPlayers={handleTransferPlayers}
        handleUpdateEvent={handleUpdateEvent}
        handleUpdatePlayerSecondaryPosition={handleUpdatePlayerSecondaryPosition}
        handleUpdatePlayerStrength={handleUpdatePlayerStrength}
        handleSaveScheduledRotation={handleSaveScheduledRotation}
        history={history}
        importOfficialMatches={importOfficialMatches}
        importPreview={importPreview}
        isAddingManualEvent={isAddingManualEvent}
        isAddingPlayer={isAddingPlayer}
        isAddingTeam={isAddingTeam}
        isAiReportModalOpen={isAiReportModalOpen}
        isAskingForPenaltyGoal={isAskingForPenaltyGoal}
        isBulkDeleteTeamsModalOpen={isBulkDeleteTeamsModalOpen}
        isCalendarSyncModalOpen={isCalendarSyncModalOpen}
        isCaptainSelectorOpen={isCaptainSelectorOpen}
        isClubAuditModalOpen={isClubAuditModalOpen}
        isClubProfileModalOpen={isClubProfileModalOpen}
        isClubSelectorOpen={isClubSelectorOpen}
        isCompetitionIdsModalOpen={isCompetitionIdsModalOpen}
        isCompetitionMatchModalOpen={isCompetitionMatchModalOpen}
        isCompetitionScoreModalOpen={isCompetitionScoreModalOpen}
        isCompetitionStatsModalOpen={isCompetitionStatsModalOpen}
        isDeletingCompDuplicates={isDeletingCompDuplicates}
        isDorsalSelectorOpen={isDorsalSelectorOpen}
        isDriveModalOpen={isDriveModalOpen}
        isDriveSyncDecisionOpen={isDriveSyncDecisionOpen}
        isDriveSyncProcessing={isDriveSyncProcessing}
        isEditingPlayer={isEditingPlayer}
        isEditingTeam={isEditingTeam}
        isEndMatchModalOpen={isEndMatchModalOpen}
        isExitMatchModalOpen={isExitMatchModalOpen}
        isFatigueControlModalOpen={isFatigueControlModalOpen}
        isFcfRostersModalOpen={isFcfRostersModalOpen}
        isFcfSearchModalOpen={isFcfSearchModalOpen}
        isGenerating={isGenerating}
        isGeneratingAiReport={isGeneratingAiReport}
        isImportMergeModalOpen={isImportMergeModalOpen}
        isLegendModalOpen={isLegendModalOpen}
        isLiveStatsModalOpen={isLiveStatsModalOpen}
        isLoanManagementModalOpen={isLoanManagementModalOpen}
        isLoanModalOpen={isLoanModalOpen}
        isLoanReturnModalOpen={isLoanReturnModalOpen}
        isLoanSyncModalOpen={isLoanSyncModalOpen}
        isLocationModalOpen={isLocationModalOpen}
        isLogoSelectorOpen={isLogoSelectorOpen}
        isNotesModalOpen={isNotesModalOpen}
        isPlayerDeduplicationModalOpen={isPlayerDeduplicationModalOpen}
        isPlayerDeduplicationProcessing={isPlayerDeduplicationProcessing}
        isRestartingMatch={isRestartingMatch}
        isRivalTeam={isRivalTeam}
        isRotationCalculatorOpen={isRotationCalculatorOpen}
        isScheduledMatchesModalOpen={isScheduledMatchesModalOpen}
        isScoreEditModalOpen={isScoreEditModalOpen}
        isSegmentedExportOpen={isSegmentedExportOpen}
        isSelectingPenaltyShooter={isSelectingPenaltyShooter}
        isSettingsOpen={isSettingsOpen}
        isSubmittingPlayer={isSubmittingPlayer}
        isSubmittingTeam={isSubmittingTeam}
        isSyncingAllComps={isSyncingAllComps}
        isTacticsEditorOpen={isTacticsEditorOpen}
        isTeamIdsModalOpen={isTeamIdsModalOpen}
        isTransferModalOpen={isTransferModalOpen}
        isUploadingImage={isUploadingImage}
        isWeekendSummaryModalOpen={isWeekendSummaryModalOpen}
        lastBackupDate={lastBackupDate}
        linkedPlayerStatuses={linkedPlayerStatuses}
        liveAvatarSettings={liveAvatarSettings}
        liveViewLayout={liveViewLayout}
        loanInitialTargetTeamId={loanInitialTargetTeamId}
        loanReturnPlayers={loanReturnPlayers}
        loanSyncCandidateGroups={loanSyncCandidateGroups}
        locationModalInitialTab={locationModalInitialTab}
        manualEventFoulType={manualEventFoulType}
        manualEventIsBreak={manualEventIsBreak}
        manualEventIsCaptain={manualEventIsCaptain}
        manualEventIsStarter={manualEventIsStarter}
        manualEventPeriod={manualEventPeriod}
        manualEventPlayerId={manualEventPlayerId}
        manualEventRelatedPlayerId={manualEventRelatedPlayerId}
        manualEventTime={manualEventTime}
        manualEventType={manualEventType}
        match={match}
        matchDetailsEventTab={matchDetailsEventTab}
        matchRef={matchRef}
        matchRemovedPlayerIds={matchRemovedPlayerIds}
        matchSettings={matchSettings}
        matchesForLists={matchesForLists}
        modalCustomCategoryInput={modalCustomCategoryInput}
        modalIsCustomCategory={modalIsCustomCategory}
        modalSelectedCategory={modalSelectedCategory}
        modalSelectedLetter={modalSelectedLetter}
        modalSelectedSeason={modalSelectedSeason}
        newFormationName={newFormationName}
        newPlayerAlias={newPlayerAlias}
        newPlayerDestinationTeamId={newPlayerDestinationTeamId}
        newPlayerSporadicOriginTeamId={newPlayerSporadicOriginTeamId}
        newPlayerGender={newPlayerGender}
        newPlayerIdFcf={newPlayerIdFcf}
        newPlayerIsCaptain={newPlayerIsCaptain}
        newPlayerIsInjured={newPlayerIsInjured}
        newPlayerName={newPlayerName}
        newPlayerNumber={newPlayerNumber}
        newPlayerOriginalTeamId={newPlayerOriginalTeamId}
        newPlayerPosition={newPlayerPosition}
        newPlayerSecondaryPosition={newPlayerSecondaryPosition}
        newPlayerSide={newPlayerSide}
        newPlayerStatus={newPlayerStatus}
        newPlayerStrength={newPlayerStrength}
        newPlayerTeamId={newPlayerTeamId}
        newTeamAlias={newTeamAlias}
        newTeamAvatarDisplayMode={newTeamAvatarDisplayMode}
        newTeamCategory={newTeamCategory}
        newTeamCity={newTeamCity}
        newTeamCoordinates={newTeamCoordinates}
        newTeamDivision={newTeamDivision}
        newTeamFcfClubCode={newTeamFcfClubCode}
        newTeamFcfClubId={newTeamFcfClubId}
        newTeamFcfGroupId={newTeamFcfGroupId}
        newTeamFcfTeamId={newTeamFcfTeamId}
        newTeamGoogleMapsUrl={newTeamGoogleMapsUrl}
        newTeamKits={newTeamKits}
        newTeamLatitude={newTeamLatitude}
        newTeamLetter={newTeamLetter}
        newTeamLongitude={newTeamLongitude}
        newTeamName={newTeamName}
        newTeamPostalCode={newTeamPostalCode}
        newTeamProvince={newTeamProvince}
        newTeamSeason={newTeamSeason}
        newTeamStreetAddress={newTeamStreetAddress}
        newTeamVenue={newTeamVenue}
        openCropper={openCropper}
        pendingCompDuplicatesConfirm={pendingCompDuplicatesConfirm}
        pendingCompetitionMatches={pendingCompetitionMatches}
        pendingEventType={pendingEventType}
        pendingFoulType={pendingFoulType}
        pendingPenaltyShooterId={pendingPenaltyShooterId}
        pendingPenaltyTeam={pendingPenaltyTeam}
        pendingPenaltyType={pendingPenaltyType}
        periodStartersPrompt={periodStartersPrompt}
        pitchColor={pitchColor}
        pitchView={pitchView}
        playerDeduplicationGroups={playerDeduplicationGroups}
        playerDeduplicationScope={playerDeduplicationScope}
        playerDeduplicationTargetTeam={playerDeduplicationTargetTeam}
        playerPhoto={playerPhoto}
        players={players}
        removeData={removeData}
        renderPlayerStatusIcon={renderPlayerStatusIcon}
        reportConfig={reportConfig}
        resolveMatchTeamId={resolveMatchTeamId}
        restartMatch={restartMatch}
        rivalTechnicalTeamMembers={rivalTechnicalTeamMembers}
        saveAllData={saveAllData}
        saveData={saveData}
        saveTacticsAsFormation={saveTacticsAsFormation}
        scoreEditTeam={scoreEditTeam}
        selectedAuditTeam={selectedAuditTeam}
        selectedCompetitionForIds={selectedCompetitionForIds}
        selectedCompetitionForMatch={selectedCompetitionForMatch}
        selectedCompetitionForStats={selectedCompetitionForStats}
        selectedCompetitionMatchForScore={selectedCompetitionMatchForScore}
        selectedMatchForReport={selectedMatchForReport}
        selectedPlayerForDorsalId={selectedPlayerForDorsalId}
        selectedTeamCategoryTab={selectedTeamCategoryTab}
        selectedTeamForAliases={selectedTeamForAliases}
        selectedTeamSeasonTab={selectedTeamSeasonTab}
        setActiveKitColorEdit={setActiveKitColorEdit}
        setActiveTab={setActiveTab}
        setAddCategoryModalTeam={setAddCategoryModalTeam}
        setCardModalTab={setCardModalTab}
        setCompStatsModalInitialTab={setCompStatsModalInitialTab}
        setConfirmation={setConfirmation}
        setCurrentTactics={setCurrentTactics}
        setCurrentUser={setCurrentUser}
        setDorsalInputValue={setDorsalInputValue}
        setDriveSyncRemoteData={setDriveSyncRemoteData}
        setEditingCompetition={setEditingCompetition}
        setEditingCompetitionMatch={setEditingCompetitionMatch}
        setEditingEvent={setEditingEvent}
        setEditingMatch={setEditingMatch}
        setFcfInitialData={setFcfInitialData}
        setGenerateAllRivalCategories={setGenerateAllRivalCategories}
        setHistory={setHistory}
        setImportPreview={setImportPreview}
        setIsAddingManualEvent={setIsAddingManualEvent}
        setIsAddingPlayer={setIsAddingPlayer}
        setIsAddingTeam={setIsAddingTeam}
        setIsAiReportModalOpen={setIsAiReportModalOpen}
        setIsAskingForPenaltyGoal={setIsAskingForPenaltyGoal}
        setIsBulkDeleteTeamsModalOpen={setIsBulkDeleteTeamsModalOpen}
        setIsCalendarSyncModalOpen={setIsCalendarSyncModalOpen}
        setIsCaptainSelectorOpen={setIsCaptainSelectorOpen}
        setIsClubAuditModalOpen={setIsClubAuditModalOpen}
        setIsClubProfileModalOpen={setIsClubProfileModalOpen}
        setIsClubSelectorOpen={setIsClubSelectorOpen}
        setIsCompetitionIdsModalOpen={setIsCompetitionIdsModalOpen}
        setIsCompetitionMatchModalOpen={setIsCompetitionMatchModalOpen}
        setIsCompetitionScoreModalOpen={setIsCompetitionScoreModalOpen}
        setIsCompetitionStatsModalOpen={setIsCompetitionStatsModalOpen}
        setIsDeletingCompDuplicates={setIsDeletingCompDuplicates}
        setIsDorsalSelectorOpen={setIsDorsalSelectorOpen}
        setIsDriveModalOpen={setIsDriveModalOpen}
        setIsDriveSyncDecisionOpen={setIsDriveSyncDecisionOpen}
        setIsEditingPlayer={setIsEditingPlayer}
        setIsEditingTeam={setIsEditingTeam}
        setIsEndMatchModalOpen={setIsEndMatchModalOpen}
        setIsExitMatchModalOpen={setIsExitMatchModalOpen}
        setIsFatigueControlModalOpen={setIsFatigueControlModalOpen}
        setIsFcfRostersModalOpen={setIsFcfRostersModalOpen}
        setIsFcfSearchModalOpen={setIsFcfSearchModalOpen}
        setIsGenerating={setIsGenerating}
        setIsImportMergeModalOpen={setIsImportMergeModalOpen}
        setIsLegendModalOpen={setIsLegendModalOpen}
        setIsLiveStatsModalOpen={setIsLiveStatsModalOpen}
        setIsLoanManagementModalOpen={setIsLoanManagementModalOpen}
        setIsLoanModalOpen={setIsLoanModalOpen}
        setIsLoanReturnModalOpen={setIsLoanReturnModalOpen}
        setIsLoanSyncModalOpen={setIsLoanSyncModalOpen}
        setIsLocationModalOpen={setIsLocationModalOpen}
        setIsLogoSelectorOpen={setIsLogoSelectorOpen}
        setIsNotesModalOpen={setIsNotesModalOpen}
        setIsPlayerDeduplicationModalOpen={setIsPlayerDeduplicationModalOpen}
        setIsRestartingMatch={setIsRestartingMatch}
        setIsRivalTeam={setIsRivalTeam}
        setIsRotationCalculatorOpen={setIsRotationCalculatorOpen}
        setIsScheduledMatchesModalOpen={setIsScheduledMatchesModalOpen}
        setIsScoreEditModalOpen={setIsScoreEditModalOpen}
        setIsSegmentedExportOpen={setIsSegmentedExportOpen}
        setIsSelectingPenaltyShooter={setIsSelectingPenaltyShooter}
        setIsSettingsOpen={setIsSettingsOpen}
        setIsTacticsEditorOpen={setIsTacticsEditorOpen}
        setIsTeamFavorite={setIsTeamFavorite}
        setIsTeamIdsModalOpen={setIsTeamIdsModalOpen}
        setIsTimerRunning={setIsTimerRunning}
        setIsTransferModalOpen={setIsTransferModalOpen}
        setIsWeekendSummaryModalOpen={setIsWeekendSummaryModalOpen}
        setLinkedPlayerStatuses={setLinkedPlayerStatuses}
        setLiveAvatarSettings={setLiveAvatarSettings}
        setLoanInitialTargetTeamId={setLoanInitialTargetTeamId}
        setLocationModalInitialTab={setLocationModalInitialTab}
        setManualEventFoulType={setManualEventFoulType}
        setManualEventIsBreak={setManualEventIsBreak}
        setManualEventIsCaptain={setManualEventIsCaptain}
        setManualEventIsStarter={setManualEventIsStarter}
        setManualEventPeriod={setManualEventPeriod}
        setManualEventPlayerId={setManualEventPlayerId}
        setManualEventRelatedPlayerId={setManualEventRelatedPlayerId}
        setManualEventTime={setManualEventTime}
        setManualEventType={setManualEventType}
        setMatch={setMatch}
        setMatchDetailsEventTab={setMatchDetailsEventTab}
        setMatchSettings={setMatchSettings}
        setModalCustomCategoryInput={setModalCustomCategoryInput}
        setModalIsCustomCategory={setModalIsCustomCategory}
        setModalSelectedCategory={setModalSelectedCategory}
        setModalSelectedLetter={setModalSelectedLetter}
        setModalSelectedSeason={setModalSelectedSeason}
        setNewFormationName={setNewFormationName}
        setNewPlayerAlias={setNewPlayerAlias}
        setNewPlayerDestinationTeamId={setNewPlayerDestinationTeamId}
        setNewPlayerSporadicOriginTeamId={setNewPlayerSporadicOriginTeamId}
        setNewPlayerGender={setNewPlayerGender}
        setNewPlayerIdFcf={setNewPlayerIdFcf}
        setNewPlayerIsCaptain={setNewPlayerIsCaptain}
        setNewPlayerIsInjured={setNewPlayerIsInjured}
        setNewPlayerName={setNewPlayerName}
        setNewPlayerNumber={setNewPlayerNumber}
        setNewPlayerOriginalTeamId={setNewPlayerOriginalTeamId}
        setNewPlayerPosition={setNewPlayerPosition}
        setNewPlayerSecondaryPosition={setNewPlayerSecondaryPosition}
        setNewPlayerSide={setNewPlayerSide}
        setNewPlayerStatus={setNewPlayerStatus}
        setNewPlayerStrength={setNewPlayerStrength}
        setNewPlayerTeamId={setNewPlayerTeamId}
        setNewTeamAlias={setNewTeamAlias}
        setNewTeamAvatarDisplayMode={setNewTeamAvatarDisplayMode}
        setNewTeamCategory={setNewTeamCategory}
        setNewTeamCity={setNewTeamCity}
        setNewTeamCoordinates={setNewTeamCoordinates}
        setNewTeamDivision={setNewTeamDivision}
        setNewTeamFcfClubCode={setNewTeamFcfClubCode}
        setNewTeamFcfClubId={setNewTeamFcfClubId}
        setNewTeamFcfGroupId={setNewTeamFcfGroupId}
        setNewTeamFcfTeamId={setNewTeamFcfTeamId}
        setNewTeamGoogleMapsUrl={setNewTeamGoogleMapsUrl}
        setNewTeamKits={setNewTeamKits}
        setNewTeamLatitude={setNewTeamLatitude}
        setNewTeamLetter={setNewTeamLetter}
        setNewTeamLongitude={setNewTeamLongitude}
        setNewTeamName={setNewTeamName}
        setNewTeamPostalCode={setNewTeamPostalCode}
        setNewTeamProvince={setNewTeamProvince}
        setNewTeamSeason={setNewTeamSeason}
        setNewTeamStreetAddress={setNewTeamStreetAddress}
        setNewTeamVenue={setNewTeamVenue}
        setPendingCompDuplicatesConfirm={setPendingCompDuplicatesConfirm}
        setPendingEventType={setPendingEventType}
        setPendingFoulType={setPendingFoulType}
        setPendingPenaltyShooterId={setPendingPenaltyShooterId}
        setPendingPenaltyTeam={setPendingPenaltyTeam}
        setPendingPenaltyType={setPendingPenaltyType}
        setPeriodStartersPrompt={setPeriodStartersPrompt}
        setPitchPlayerSlots={setPitchPlayerSlots}
        setPlayerDeduplicationGroups={setPlayerDeduplicationGroups}
        setPlayerPhoto={setPlayerPhoto}
        setPlayers={setPlayers}
        setReportConfig={setReportConfig}
        setSelectedAuditTeam={setSelectedAuditTeam}
        setSelectedCompetitionForMatch={setSelectedCompetitionForMatch}
        setSelectedCompetitionForStats={setSelectedCompetitionForStats}
        setSelectedCompetitionMatchForScore={setSelectedCompetitionMatchForScore}
        setSelectedMatchForReport={setSelectedMatchForReport}
        setSelectedPlayerForDorsalId={setSelectedPlayerForDorsalId}
        setSelectedPlayerProfile={setSelectedPlayerProfile}
        setSelectedTeamForAliases={setSelectedTeamForAliases}
        setShowInitialImportPrompt={setShowInitialImportPrompt}
        setShowMatchFinishAnimation={setShowMatchFinishAnimation}
        setTacticsResetSignal={setTacticsResetSignal}
        setTeamLogo={setTeamLogo}
        setTeamTactics={setTeamTactics}
        setTeams={setTeams}
        setTechnicalTeam={setTechnicalTeam}
        setToast={setToast}
        setViewingMatchDetails={setViewingMatchDetails}
        showInitialImportPrompt={showInitialImportPrompt}
        showMatchFinishAnimation={showMatchFinishAnimation}
        startMatch={startMatch}
        syncingCompId={syncingCompId}
        t={t}
        teamFilter={teamFilter}
        teamLogo={teamLogo}
        teams={teams}
        teamsTabMeta={teamsTabMeta}
        technicalTeam={technicalTeam}
        technicalTeamMembers={technicalTeamMembers}
        updateMatchData={updateMatchData}
        viewingChartPlayers={viewingChartPlayers}
        viewingMatchDetails={viewingMatchDetails}
        viewingMatchDetailsStats={viewingMatchDetailsStats}
      />
      </Suspense>
      )}

      {suState?.enabled && (
        <Suspense fallback={null}>
          <SuperUserToolbar
            suState={suState}
            onToggle={toggleSuMode}
            onReset={resetStyles}
            onDeleteSelector={deleteElementSelector}
            onUpdateText={updateElementText}
            onUpdateStyle={updateElementStyle}
            onUndo={undo}
            onRedo={redo}
            canUndo={canUndo}
            canRedo={canRedo}
          />
        </Suspense>
      )}

    </div>
  );
}





