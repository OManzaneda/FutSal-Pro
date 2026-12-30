import React, { Suspense } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { User, Upload } from 'lucide-react';
import {
  Player,
  Team,
  Match,
  MatchEvent,
  MatchSettings,
  PlayerPosition,
  MatchEventType,
  Formation,
  Competition,
  TechnicalMember,
  LiveAvatarSettings,
  FatigueControlSettings,
  LiveViewLayout,
  ClubProfile,
  PlayerStatus,
} from '../types';
import { safeLocalStorage } from '../lib/storage';
import { isMatchPlayerCaptain, getMatchPlayerNumber } from '../lib/matchUtils';
import { validateLoanEligibility, resolveTeamSeason, isTeamInMyClub } from '../lib/loanRules';
import { arePlayersMatchingByNameAndSurname } from '../lib/teamDeduplication';
import { lazyWithRetry } from '../lib/lazyWithRetry';

const PlayerAvatar = lazyWithRetry(() => import('./PlayerAvatar').then(m => ({ default: m.PlayerAvatar })));
const AnimatedFutSalAppLogo = lazyWithRetry(() => import('./AnimatedFutSalAppLogo').then(m => ({ default: m.AnimatedFutSalAppLogo })));
const ConfirmationModal = lazyWithRetry(() => import('./ConfirmationModal').then(m => ({ default: m.ConfirmationModal })));
const ExitMatchModal = lazyWithRetry(() => import('./ExitMatchModal').then(m => ({ default: m.ExitMatchModal })));
const RestartMatchModal = lazyWithRetry(() => import('./RestartMatchModal').then(m => ({ default: m.RestartMatchModal })));
const MatchNotesModal = lazyWithRetry(() => import('./MatchNotesModal').then(m => ({ default: m.MatchNotesModal })));
const AddCategoryModal = lazyWithRetry(() => import('./AddCategoryModal').then(m => ({ default: m.AddCategoryModal })));
const LegendModal = lazyWithRetry(() => import('./LegendModal').then(m => ({ default: m.LegendModal })));
const TacticsEditorModal = lazyWithRetry(() => import('./TacticsEditorModal').then(m => ({ default: m.TacticsEditorModal })));
const LiveStatsModal = lazyWithRetry(() => import('./LiveStatsModal').then(m => ({ default: m.LiveStatsModal })));
const PlayerFormModal = lazyWithRetry(() => import('./PlayerFormModal').then(m => ({ default: m.PlayerFormModal })));
const TeamFormModal = lazyWithRetry(() => import('./TeamFormModal').then(m => ({ default: m.TeamFormModal })));
const MatchDetailsModal = lazyWithRetry(() => import('./MatchDetailsModal').then(m => ({ default: m.MatchDetailsModal })));
const EventPlayerSelectorModal = lazyWithRetry(() => import('./EventPlayerSelectorModal').then(m => ({ default: m.EventPlayerSelectorModal })));
const MatchCaptainSelectorModal = lazyWithRetry(() => import('./MatchCaptainSelectorModal').then(m => ({ default: m.MatchCaptainSelectorModal })));
const MatchDorsalSelectorModal = lazyWithRetry(() => import('./MatchDorsalSelectorModal').then(m => ({ default: m.MatchDorsalSelectorModal })));
const ReportPreviewModal = lazyWithRetry(() => import('./ReportPreviewModal').then(m => ({ default: m.ReportPreviewModal })));
const EditEventModal = lazyWithRetry(() => import('./EditEventModal').then(m => ({ default: m.EditEventModal })));
const CompetitionDuplicatesConfirmModal = lazyWithRetry(() => import('./CompetitionDuplicatesConfirmModal').then(m => ({ default: m.CompetitionDuplicatesConfirmModal })));

const MatchSettingsModal = lazyWithRetry(() => import('./MatchSettingsModal').then(m => ({ default: m.MatchSettingsModal })));
const ScoreEditModal = lazyWithRetry(() => import('./ScoreEditModal').then(m => ({ default: m.ScoreEditModal })));
const EndMatchModal = lazyWithRetry(() => import('./EndMatchModal').then(m => ({ default: m.EndMatchModal })));
const MatchFinishAnimationOverlay = lazyWithRetry(() => import('./MatchFinishAnimationOverlay').then(m => ({ default: m.MatchFinishAnimationOverlay })));
const CompetitionIdsModal = lazyWithRetry(() => import('./CompetitionIdsModal').then(m => ({ default: m.CompetitionIdsModal })));
const TeamIdsModal = lazyWithRetry(() => import('./TeamIdsModal').then(m => ({ default: m.TeamIdsModal })));
const BulkDeleteTeamsModal = lazyWithRetry(() => import('./BulkDeleteTeamsModal').then(m => ({ default: m.BulkDeleteTeamsModal })));
const DriveSyncDecisionModal = lazyWithRetry(() => import('./DriveSyncDecisionModal').then(m => ({ default: m.DriveSyncDecisionModal })));
const PlayerDeduplicationModal = lazyWithRetry(() => import('./PlayerDeduplicationModal').then(m => ({ default: m.PlayerDeduplicationModal })));
const CalendarSyncModal = lazyWithRetry(() => import('./CalendarSyncModal').then(m => ({ default: m.CalendarSyncModal })));
const AiReportModal = lazyWithRetry(() => import('./AiReportModal').then(m => ({ default: m.AiReportModal })));
const ImageCropModal = lazyWithRetry(() => import('./ImageCropModal').then(m => ({ default: m.ImageCropModal })));
const CompetitionStatsModal = lazyWithRetry(() => import('./CompetitionStatsModal').then(m => ({ default: m.CompetitionStatsModal })));
const DriveBackupModal = lazyWithRetry(() => import('./DriveBackupModal').then(m => ({ default: m.DriveBackupModal })));
const SegmentedExportModal = lazyWithRetry(() => import('./SegmentedExportModal').then(m => ({ default: m.SegmentedExportModal })));
const ImportMergeModal = lazyWithRetry(() => import('./ImportMergeModal').then(m => ({ default: m.ImportMergeModal })));
const ScheduledMatchesModal = lazyWithRetry(() => import('./ScheduledMatchesModal').then(m => ({ default: m.ScheduledMatchesModal })));
const CompetitionMatchModal = lazyWithRetry(() => import('./CompetitionMatchModal').then(m => ({ default: m.CompetitionMatchModal })));
const CompetitionScoreModal = lazyWithRetry(() => import('./CompetitionScoreModal').then(m => ({ default: m.CompetitionScoreModal })));
const RotationCalculatorModal = lazyWithRetry(() => import('./RotationCalculatorModal').then(m => ({ default: m.RotationCalculatorModal })));
const PlayerLoanModal = lazyWithRetry(() => import('./PlayerLoanModal').then(m => ({ default: m.PlayerLoanModal })));
const LoanSyncSuggestionsModal = lazyWithRetry(() => import('./LoanSyncSuggestionsModal').then(m => ({ default: m.LoanSyncSuggestionsModal })));
const LoanManagementModal = lazyWithRetry(() => import('./LoanManagementModal').then(m => ({ default: m.LoanManagementModal })));
const ClubWeekendSummaryModal = lazyWithRetry(() => import('./ClubWeekendSummaryModal').then(m => ({ default: m.ClubWeekendSummaryModal })));
const PlayerTransferModal = lazyWithRetry(() => import('./PlayerTransferModal').then(m => ({ default: m.PlayerTransferModal })));
const LoanReturnModal = lazyWithRetry(() => import('./LoanReturnModal').then(m => ({ default: m.LoanReturnModal })));
const TeamLocationModal = lazyWithRetry(() => import('./TeamLocationModal').then(m => ({ default: m.TeamLocationModal })));
const FcfRostersModal = lazyWithRetry(() => import('./FcfRostersModal').then(m => ({ default: m.FcfRostersModal })));
const FcfSearchModal = lazyWithRetry(() => import('./FcfSearchModal').then(m => ({ default: m.FcfSearchModal })));
const FcfClubSelectorModal = lazyWithRetry(() => import('./FcfClubSelectorModal').then(m => ({ default: m.FcfClubSelectorModal })));
const ClubLogosModal = lazyWithRetry(() => import('./ClubLogosModal').then(m => ({ default: m.ClubLogosModal })));
const ClubProfileModal = lazyWithRetry(() => import('./ClubProfileModal').then(m => ({ default: m.ClubProfileModal })));
const TeamAliasSelectorModal = lazyWithRetry(() => import('./TeamAliasSelectorModal').then(m => ({ default: m.TeamAliasSelectorModal })));
const FcfMatchReportModal = lazyWithRetry(() => import('./FcfMatchReportModal').then(m => ({ default: m.FcfMatchReportModal })));
const FcfClubTeamsAuditModal = lazyWithRetry(() => import('./FcfClubTeamsAuditModal').then(m => ({ default: m.FcfClubTeamsAuditModal })));
const FatigueControlModal = lazyWithRetry(() => import('./FatigueControlModal').then(m => ({ default: m.FatigueControlModal })));
const PeriodStartersModal = lazyWithRetry(() => import('./PeriodStartersModal').then(m => ({ default: m.PeriodStartersModal })));
const PenaltyShooterModal = lazyWithRetry(() => import('./PenaltyShooterModal').then(m => ({ default: m.PenaltyShooterModal })));

export interface GlobalModalsProps {
  [key: string]: any;
}

export const GlobalModals: React.FC<GlobalModalsProps> = ({
  activeKitColorEdit,
  addCategoryModalTeam,
  addEvent,
  aiReportContent,
  availableIcons,
  calculatedStats,
  calendarMatchesCountMap,
  cardModalTab,
  closeCropper,
  clubProfile,
  compStatsModalInitialTab,
  competitions,
  confirmation,
  cropModalState,
  currentAiReportTitle,
  currentMatchStats,
  currentTactics,
  currentUser,
  deleteCompetition,
  deleteFormation,
  deleteMatch,
  deletePlayer,
  deleteTeam,
  deleteTeamsBatch,
  dorsalInputValue,
  driveFolderName,
  driveSyncRemoteData,
  editingCompetitionMatch,
  editingEvent,
  editingMatch,
  effectiveLiveAvatarSettings,
  effectiveMatchCaptainId,
  endMatch,
  eventIconSettings,
  exportGlobalStatsToCSV,
  exportMatchHistory,
  exportToCSV,
  exportToText,
  fcfInitialData,
  formatTime,
  formations,
  generateAllRivalCategories,
  getEventColorClasses,
  getEventIcon,
  getPlayerStatusText,
  handleAddCategoryFromModal,
  handleAddManualEvent,
  handleAddPlayer,
  handleAddTeam,
  handleApplyAllSyncDecisions,
  handleApplyDriveSyncAction,
  handleAssignMatchCaptain,
  handleAssignMatchPlayerNumber,
  handleAssignPlayerToAuditTeam,
  handleAssignStaffToAuditTeam,
  handleAutoDistributeTime,
  handleConfirmPlayerMerge,
  handleConfirmPeriodStarters,
  handleConfirmReturnLoanedPlayers,
  handleSkipPeriodStarters,
  handleDeleteMatchWithConfirmation,
  handleDownloadFileFromDrive,
  handleExecuteImport,
  handleExportReportPdf,
  handleImportBackup,
  handleImportFcfCompetitionSuccess,
  handleImportFcfRosterPlayers,
  handleImportFileFromDrive,
  handleLoanPlayer,
  handleLogoUpload,
  handleManualFinishMatch,
  handleModalPhotoUpload,
  handleOpenCreateTeamModal,
  handleQuickAddRivalTeam,
  handleReconstructRoster,
  handleReturnPlayer,
  handleSaveClubProfile,
  handleSaveCompetitionMatch,
  handleSaveCompetitionMatchScore,
  handleSelectFcfCompetitionFromSearch,
  handleSelectTeamAliasName,
  handleShareWhatsApp,
  handleStartCompetitionMatchLive,
  handleStartExtraTime,
  handleStartPenalties,
  handleSwap,
  handleSyncAllClubAuditGroups,
  handleSyncAllCompetitions,
  handleSaveScheduledRotation,
  handleSyncAllLoans,
  handleSyncAuditGroupToCompetition,
  handleSyncCalendar,
  handleSyncCompetitionGroup,
  handleTransferPlayers,
  handleUpdateEvent,
  handleUpdatePlayerSecondaryPosition,
  handleUpdatePlayerStrength,
  history,
  importOfficialMatches,
  importPreview,
  isAddingManualEvent,
  isAddingPlayer,
  isAddingTeam,
  isAiReportModalOpen,
  isAskingForPenaltyGoal,
  isBulkDeleteTeamsModalOpen,
  isCalendarSyncModalOpen,
  isCaptainSelectorOpen,
  isClubAuditModalOpen,
  isClubProfileModalOpen,
  isClubSelectorOpen,
  isCompetitionIdsModalOpen,
  isCompetitionMatchModalOpen,
  isCompetitionScoreModalOpen,
  isCompetitionStatsModalOpen,
  isDeletingCompDuplicates,
  isDorsalSelectorOpen,
  isDriveModalOpen,
  isDriveSyncDecisionOpen,
  isDriveSyncProcessing,
  isEditingPlayer,
  isEditingTeam,
  isEndMatchModalOpen,
  isExitMatchModalOpen,
  isFatigueControlModalOpen,
  isFcfRostersModalOpen,
  isFcfSearchModalOpen,
  isGenerating,
  isGeneratingAiReport,
  isImportMergeModalOpen,
  isLegendModalOpen,
  isLiveStatsModalOpen,
  isLoanManagementModalOpen,
  isLoanModalOpen,
  isLoanReturnModalOpen,
  isLoanSyncModalOpen,
  isLocationModalOpen,
  isLogoSelectorOpen,
  isNotesModalOpen,
  isPlayerDeduplicationModalOpen,
  isPlayerDeduplicationProcessing,
  isRestartingMatch,
  isRivalTeam,
  isRotationCalculatorOpen,
  isScheduledMatchesModalOpen,
  isScoreEditModalOpen,
  isSegmentedExportOpen,
  isSelectingPenaltyShooter,
  isSettingsOpen,
  isSubmittingPlayer,
  isSubmittingTeam,
  isSyncingAllComps,
  isTacticsEditorOpen,
  isTeamIdsModalOpen,
  isTransferModalOpen,
  isUploadingImage,
  isWeekendSummaryModalOpen,
  lastBackupDate,
  linkedPlayerStatuses,
  liveAvatarSettings,
  liveViewLayout,
  loanInitialTargetTeamId,
  loanReturnPlayers,
  loanSyncCandidateGroups,
  locationModalInitialTab,
  manualEventFoulType,
  manualEventIsBreak,
  manualEventIsCaptain,
  manualEventIsStarter,
  manualEventPeriod,
  manualEventPlayerId,
  manualEventRelatedPlayerId,
  manualEventTime,
  manualEventType,
  match,
  matchDetailsEventTab,
  matchRef,
  matchRemovedPlayerIds,
  matchSettings,
  matchesForLists,
  modalCustomCategoryInput,
  modalIsCustomCategory,
  modalSelectedCategory,
  modalSelectedLetter,
  modalSelectedSeason,
  newFormationName,
  newPlayerAlias,
  newPlayerDestinationTeamId,
  newPlayerGender,
  newPlayerIdFcf,
  newPlayerIsCaptain,
  newPlayerIsInjured,
  newPlayerName,
  newPlayerNumber,
  newPlayerOriginalTeamId,
  newPlayerSporadicOriginTeamId,
  newPlayerPosition,
  newPlayerSecondaryPosition,
  newPlayerSide,
  newPlayerStatus,
  newPlayerStrength,
  newPlayerTeamId,
  newTeamAlias,
  newTeamAvatarDisplayMode,
  newTeamCategory,
  newTeamCity,
  newTeamCoordinates,
  newTeamDivision,
  newTeamFcfClubCode,
  newTeamFcfClubId,
  newTeamFcfGroupId,
  newTeamFcfTeamId,
  newTeamGoogleMapsUrl,
  newTeamKits,
  newTeamLatitude,
  newTeamLetter,
  newTeamLongitude,
  newTeamName,
  newTeamPostalCode,
  newTeamProvince,
  newTeamSeason,
  newTeamStreetAddress,
  newTeamVenue,
  openCropper,
  pendingCompDuplicatesConfirm,
  pendingCompetitionMatches,
  pendingEventType,
  pendingFoulType,
  pendingPenaltyShooterId,
  pendingPenaltyTeam,
  pendingPenaltyType,
  periodStartersPrompt,
  pitchColor,
  pitchView,
  playerDeduplicationGroups,
  playerDeduplicationScope,
  playerDeduplicationTargetTeam,
  playerPhoto,
  players,
  removeData,
  renderPlayerStatusIcon,
  reportConfig,
  resolveMatchTeamId,
  restartMatch,
  rivalTechnicalTeamMembers,
  saveAllData,
  saveData,
  saveTacticsAsFormation,
  scoreEditTeam,
  selectedAuditTeam,
  selectedCompetitionForIds,
  selectedCompetitionForMatch,
  selectedCompetitionForStats,
  selectedCompetitionMatchForScore,
  selectedMatchForReport,
  selectedPlayerForDorsalId,
  selectedTeamCategoryTab,
  selectedTeamForAliases,
  selectedTeamSeasonTab,
  setActiveKitColorEdit,
  setActiveTab,
  setAddCategoryModalTeam,
  setCardModalTab,
  setCompStatsModalInitialTab,
  setConfirmation,
  setCurrentTactics,
  setCurrentUser,
  setDorsalInputValue,
  setDriveSyncRemoteData,
  setEditingCompetition,
  setEditingCompetitionMatch,
  setEditingEvent,
  setEditingMatch,
  setFcfInitialData,
  setGenerateAllRivalCategories,
  setHistory,
  setImportPreview,
  setIsAddingManualEvent,
  setIsAddingPlayer,
  setIsAddingTeam,
  setIsAiReportModalOpen,
  setIsAskingForPenaltyGoal,
  setIsBulkDeleteTeamsModalOpen,
  setIsCalendarSyncModalOpen,
  setIsCaptainSelectorOpen,
  setIsClubAuditModalOpen,
  setIsClubProfileModalOpen,
  setIsClubSelectorOpen,
  setIsCompetitionIdsModalOpen,
  setIsCompetitionMatchModalOpen,
  setIsCompetitionScoreModalOpen,
  setIsCompetitionStatsModalOpen,
  setIsDeletingCompDuplicates,
  setIsDorsalSelectorOpen,
  setIsDriveModalOpen,
  setIsDriveSyncDecisionOpen,
  setIsEditingPlayer,
  setIsEditingTeam,
  setIsEndMatchModalOpen,
  setIsExitMatchModalOpen,
  setIsFatigueControlModalOpen,
  setIsFcfRostersModalOpen,
  setIsFcfSearchModalOpen,
  setIsGenerating,
  setIsImportMergeModalOpen,
  setIsLegendModalOpen,
  setIsLiveStatsModalOpen,
  setIsLoanManagementModalOpen,
  setIsLoanModalOpen,
  setIsLoanReturnModalOpen,
  setIsLoanSyncModalOpen,
  setIsLocationModalOpen,
  setIsLogoSelectorOpen,
  setIsNotesModalOpen,
  setIsPlayerDeduplicationModalOpen,
  setIsRestartingMatch,
  setIsRivalTeam,
  setIsRotationCalculatorOpen,
  setIsScheduledMatchesModalOpen,
  setIsScoreEditModalOpen,
  setIsSegmentedExportOpen,
  setIsSelectingPenaltyShooter,
  setIsSettingsOpen,
  setIsTacticsEditorOpen,
  setIsTeamFavorite,
  setIsTeamIdsModalOpen,
  setIsTimerRunning,
  setIsTransferModalOpen,
  setIsWeekendSummaryModalOpen,
  setLinkedPlayerStatuses,
  setLiveAvatarSettings,
  setLoanInitialTargetTeamId,
  setLocationModalInitialTab,
  setManualEventFoulType,
  setManualEventIsBreak,
  setManualEventIsCaptain,
  setManualEventIsStarter,
  setManualEventPeriod,
  setManualEventPlayerId,
  setManualEventRelatedPlayerId,
  setManualEventTime,
  setManualEventType,
  setMatch,
  setMatchDetailsEventTab,
  setMatchSettings,
  setModalCustomCategoryInput,
  setModalIsCustomCategory,
  setModalSelectedCategory,
  setModalSelectedLetter,
  setModalSelectedSeason,
  setNewFormationName,
  setNewPlayerAlias,
  setNewPlayerDestinationTeamId,
  setNewPlayerGender,
  setNewPlayerIdFcf,
  setNewPlayerIsCaptain,
  setNewPlayerIsInjured,
  setNewPlayerName,
  setNewPlayerNumber,
  setNewPlayerOriginalTeamId,
  setNewPlayerSporadicOriginTeamId,
  setNewPlayerPosition,
  setNewPlayerSecondaryPosition,
  setNewPlayerSide,
  setNewPlayerStatus,
  setNewPlayerStrength,
  setNewPlayerTeamId,
  setNewTeamAlias,
  setNewTeamAvatarDisplayMode,
  setNewTeamCategory,
  setNewTeamCity,
  setNewTeamCoordinates,
  setNewTeamDivision,
  setNewTeamFcfClubCode,
  setNewTeamFcfClubId,
  setNewTeamFcfGroupId,
  setNewTeamFcfTeamId,
  setNewTeamGoogleMapsUrl,
  setNewTeamKits,
  setNewTeamLatitude,
  setNewTeamLetter,
  setNewTeamLongitude,
  setNewTeamName,
  setNewTeamPostalCode,
  setNewTeamProvince,
  setNewTeamSeason,
  setNewTeamStreetAddress,
  setNewTeamVenue,
  setPendingCompDuplicatesConfirm,
  setPendingEventType,
  setPendingFoulType,
  setPendingPenaltyShooterId,
  setPendingPenaltyTeam,
  setPendingPenaltyType,
  setPeriodStartersPrompt,
  setPitchPlayerSlots,
  setPlayerDeduplicationGroups,
  setPlayerPhoto,
  setPlayers,
  setReportConfig,
  setSelectedAuditTeam,
  setSelectedCompetitionForMatch,
  setSelectedCompetitionForStats,
  setSelectedCompetitionMatchForScore,
  setSelectedMatchForReport,
  setSelectedPlayerForDorsalId,
  setSelectedPlayerProfile,
  setSelectedTeamForAliases,
  setShowInitialImportPrompt,
  setShowMatchFinishAnimation,
  setTacticsResetSignal,
  setTeamLogo,
  setTeamTactics,
  setTeams,
  setTechnicalTeam,
  setToast,
  setViewingMatchDetails,
  showInitialImportPrompt,
  showMatchFinishAnimation,
  startMatch,
  syncingCompId,
  t,
  teamFilter,
  teamLogo,
  teams,
  teamsTabMeta,
  technicalTeam,
  technicalTeamMembers,
  updateMatchData,
  viewingChartPlayers,
  viewingMatchDetails,
  viewingMatchDetailsStats
}) => {
  return (
    <>
        <AnimatePresence>
          {isCalendarSyncModalOpen && (
            <Suspense fallback={null}>
              <CalendarSyncModal
                isOpen={isCalendarSyncModalOpen}
                onClose={() => setIsCalendarSyncModalOpen(false)}
                teams={teams.filter(t => !t.isRival)}
                matchesCountMap={calendarMatchesCountMap}
                onSync={handleSyncCalendar}
              />
            </Suspense>
          )}
        </AnimatePresence>

        {/* Full-Screen Google Drive Sync Decision Modal */}
        {isDriveSyncDecisionOpen && (
          <Suspense fallback={null}>
            <DriveSyncDecisionModal
              isOpen={isDriveSyncDecisionOpen}
              onClose={() => {
                if (!isDriveSyncProcessing) {
                  setIsDriveSyncDecisionOpen(false);
                  setDriveSyncRemoteData(null);
                }
              }}
              localSummary={{
                date: lastBackupDate || (safeLocalStorage.getItem('futsal_last_backup') || null),
                teamsCount: teams.length,
                playersCount: players.length,
                matchesCount: (match ? [match, ...history.filter(m => m.id !== match.id)] : history).length,
                competitionsCount: competitions.length,
                fileName: 'Dispositivo Actual (Local)'
              }}
              remoteSummary={{
                date: driveSyncRemoteData?._driveModifiedTime || driveSyncRemoteData?.settings?.lastBackupDate || null,
                teamsCount: driveSyncRemoteData?.teams?.length || 0,
                playersCount: driveSyncRemoteData?.players?.length || 0,
                matchesCount: (driveSyncRemoteData?.matches?.length || driveSyncRemoteData?.history?.length || 0),
                competitionsCount: driveSyncRemoteData?.competitions?.length || 0,
                fileName: driveSyncRemoteData?._driveFileName || 'Google Drive'
              }}
              onSelectAction={handleApplyDriveSyncAction}
              isProcessing={isDriveSyncProcessing}
            />
          </Suspense>
        )}

        {/* Player Deduplication Modal */}
        {isPlayerDeduplicationModalOpen && (
          <Suspense fallback={null}>
            <PlayerDeduplicationModal
              isOpen={isPlayerDeduplicationModalOpen}
              onClose={() => {
                if (!isPlayerDeduplicationProcessing) {
                  setIsPlayerDeduplicationModalOpen(false);
                  setPlayerDeduplicationGroups([]);
                }
              }}
              scope={playerDeduplicationScope}
              targetTeam={playerDeduplicationTargetTeam}
              duplicateGroups={playerDeduplicationGroups}
              onConfirmMerge={handleConfirmPlayerMerge}
              isProcessing={isPlayerDeduplicationProcessing}
            />
          </Suspense>
        )}
        
        {(Boolean(isAddingPlayer) || Boolean(isEditingPlayer)) && (
          <Suspense fallback={null}>
            <PlayerFormModal
              isAddingPlayer={isAddingPlayer}
              setIsAddingPlayer={setIsAddingPlayer}
              isEditingPlayer={isEditingPlayer}
              setIsEditingPlayer={setIsEditingPlayer}
              players={players}
              teams={teams}
              competitions={competitions}
              matchesForLists={matchesForLists}
              clubProfile={clubProfile}
              playerPhoto={playerPhoto}
              setPlayerPhoto={setPlayerPhoto}
              newPlayerName={newPlayerName}
              setNewPlayerName={setNewPlayerName}
              newPlayerIdFcf={newPlayerIdFcf}
              setNewPlayerIdFcf={setNewPlayerIdFcf}
              newPlayerAlias={newPlayerAlias}
              setNewPlayerAlias={setNewPlayerAlias}
              newPlayerNumber={newPlayerNumber}
              setNewPlayerNumber={setNewPlayerNumber}
              newPlayerPosition={newPlayerPosition}
              setNewPlayerPosition={setNewPlayerPosition}
              newPlayerSecondaryPosition={newPlayerSecondaryPosition}
              setNewPlayerSecondaryPosition={setNewPlayerSecondaryPosition}
              newPlayerSide={newPlayerSide}
              setNewPlayerSide={setNewPlayerSide}
              newPlayerGender={newPlayerGender}
              setNewPlayerGender={setNewPlayerGender}
              newPlayerIsCaptain={newPlayerIsCaptain}
              setNewPlayerIsCaptain={setNewPlayerIsCaptain}
              newPlayerStatus={newPlayerStatus}
              setNewPlayerStatus={setNewPlayerStatus}
              newPlayerIsInjured={newPlayerIsInjured}
              setNewPlayerIsInjured={setNewPlayerIsInjured}
              newPlayerStrength={newPlayerStrength}
              setNewPlayerStrength={setNewPlayerStrength}
              newPlayerTeamId={newPlayerTeamId}
              setNewPlayerTeamId={setNewPlayerTeamId}
              newPlayerOriginalTeamId={newPlayerOriginalTeamId}
              setNewPlayerOriginalTeamId={setNewPlayerOriginalTeamId}
              newPlayerDestinationTeamId={newPlayerDestinationTeamId}
              setNewPlayerDestinationTeamId={setNewPlayerDestinationTeamId}
              newPlayerSporadicOriginTeamId={newPlayerSporadicOriginTeamId}
              setNewPlayerSporadicOriginTeamId={setNewPlayerSporadicOriginTeamId}
              linkedPlayerStatuses={linkedPlayerStatuses}
              setLinkedPlayerStatuses={setLinkedPlayerStatuses}
              isUploadingImage={isUploadingImage}
              isSubmittingPlayer={isSubmittingPlayer}
              handleAddPlayer={handleAddPlayer}
              handleModalPhotoUpload={handleModalPhotoUpload}
              handleReturnPlayer={handleReturnPlayer}
              deletePlayer={deletePlayer}
              renderPlayerStatusIcon={renderPlayerStatusIcon}
              getPlayerStatusText={getPlayerStatusText}
              setConfirmation={setConfirmation}
              setToast={setToast}
              t={t}
            />
          </Suspense>
        )}

        {isExitMatchModalOpen && (
          <Suspense fallback={null}>
            <ExitMatchModal
              isOpen={isExitMatchModalOpen}
              onClose={() => setIsExitMatchModalOpen(false)}
              onRestart={() => {
                setIsRestartingMatch(true);
                setIsExitMatchModalOpen(false);
              }}
              onExit={() => {
                setMatch(null);
                setIsExitMatchModalOpen(false);
                setActiveTab('live');
              }}
              t={t}
            />
          </Suspense>
        )}

        {isTacticsEditorOpen && (
          <Suspense fallback={null}>
            <TacticsEditorModal
              isOpen={isTacticsEditorOpen}
              match={match}
              teams={teams}
              players={players}
              formations={formations}
              currentTactics={currentTactics}
              setCurrentTactics={setCurrentTactics}
              newFormationName={newFormationName}
              setNewFormationName={setNewFormationName}
              isAddingTeam={isAddingTeam}
              isEditingTeam={isEditingTeam}
              setIsEditingTeam={setIsEditingTeam}
              pitchColor={pitchColor}
              pitchView={pitchView}
              liveViewLayout={liveViewLayout}
              handleSwap={handleSwap}
              saveTacticsAsFormation={saveTacticsAsFormation}
              deleteFormation={deleteFormation}
              setMatch={setMatch}
              updateMatchData={updateMatchData}
              setPitchPlayerSlots={setPitchPlayerSlots}
              setTacticsResetSignal={setTacticsResetSignal}
              saveData={saveData}
              setTeams={setTeams}
              setTeamTactics={setTeamTactics}
              onClose={() => {
                setIsTacticsEditorOpen(false);
                if (!isAddingTeam) setIsEditingTeam(null);
              }}
              t={t}
            />
          </Suspense>
        )}

        {isLegendModalOpen && (
          <Suspense fallback={null}>
            <LegendModal
              isOpen={isLegendModalOpen}
              onClose={() => setIsLegendModalOpen(false)}
              onEditIcons={() => {
                setIsLegendModalOpen(false);
                setViewingMatchDetails(null);
                setActiveTab('settings');
                setTimeout(() => {
                  const el = document.getElementById('icon-editor-section');
                  if (el) el.scrollIntoView({ behavior: 'smooth' });
                }, 100);
              }}
              eventIconSettings={eventIconSettings}
              availableIcons={availableIcons}
              getEventIcon={getEventIcon}
              t={t}
            />
          </Suspense>
        )}

        {isNotesModalOpen && (
          <Suspense fallback={null}>
            <MatchNotesModal
              isOpen={isNotesModalOpen}
              match={match}
              teams={teams}
              onClose={() => setIsNotesModalOpen(false)}
              onChangeNotes={(notes) => {
                if (!match) return;
                const updated = { ...match, notes };
                setMatch(updated);
                updateMatchData(updated);
              }}
              t={t}
            />
          </Suspense>
        )}

        {isLiveStatsModalOpen && (
          <Suspense fallback={null}>
            <LiveStatsModal
              isOpen={isLiveStatsModalOpen}
              match={match}
              viewingMatchDetails={viewingMatchDetails}
              teams={teams}
              players={players}
              currentMatchStats={currentMatchStats}
              matchRemovedPlayerIds={matchRemovedPlayerIds}
              eventIconSettings={eventIconSettings}
              formatTime={formatTime}
              getMatchPlayerNumber={getMatchPlayerNumber}
              isMatchPlayerCaptain={isMatchPlayerCaptain}
              getEventColorClasses={getEventColorClasses}
              getEventIcon={getEventIcon}
              onClose={() => setIsLiveStatsModalOpen(false)}
              onSaveReport={(matchId) => {
                setReportConfig({ type: 'MATCH', matchId });
                setIsLiveStatsModalOpen(false);
              }}
              t={t}
            />
          </Suspense>
        )}

        {isAddingTeam && (
          <Suspense fallback={null}>
            <TeamFormModal
              isOpen={isAddingTeam}
              isEditingTeam={isEditingTeam}
              onClose={() => {
                setIsAddingTeam(false);
                setIsEditingTeam(null);
              }}
              handleAddTeam={handleAddTeam}
              teams={teams}
              clubProfile={clubProfile}
              newTeamName={newTeamName}
              setNewTeamName={setNewTeamName}
              newTeamAlias={newTeamAlias}
              setNewTeamAlias={setNewTeamAlias}
              newTeamDivision={newTeamDivision}
              setNewTeamDivision={setNewTeamDivision}
              newTeamSeason={newTeamSeason}
              setNewTeamSeason={setNewTeamSeason}
              newTeamCategory={newTeamCategory}
              setNewTeamCategory={setNewTeamCategory}
              newTeamLetter={newTeamLetter}
              setNewTeamLetter={setNewTeamLetter}
              newTeamAvatarDisplayMode={newTeamAvatarDisplayMode}
              setNewTeamAvatarDisplayMode={setNewTeamAvatarDisplayMode}
              newTeamFcfClubId={newTeamFcfClubId}
              setNewTeamFcfClubId={setNewTeamFcfClubId}
              newTeamFcfClubCode={newTeamFcfClubCode}
              setNewTeamFcfClubCode={setNewTeamFcfClubCode}
              newTeamFcfTeamId={newTeamFcfTeamId}
              setNewTeamFcfTeamId={setNewTeamFcfTeamId}
              newTeamFcfGroupId={newTeamFcfGroupId}
              setNewTeamFcfGroupId={setNewTeamFcfGroupId}
              newTeamVenue={newTeamVenue}
              setNewTeamVenue={setNewTeamVenue}
              newTeamStreetAddress={newTeamStreetAddress}
              setNewTeamStreetAddress={setNewTeamStreetAddress}
              newTeamPostalCode={newTeamPostalCode}
              setNewTeamPostalCode={setNewTeamPostalCode}
              newTeamCity={newTeamCity}
              setNewTeamCity={setNewTeamCity}
              newTeamProvince={newTeamProvince}
              setNewTeamProvince={setNewTeamProvince}
              newTeamLatitude={newTeamLatitude}
              setNewTeamLatitude={setNewTeamLatitude}
              newTeamLongitude={newTeamLongitude}
              setNewTeamLongitude={setNewTeamLongitude}
              newTeamGoogleMapsUrl={newTeamGoogleMapsUrl}
              setNewTeamGoogleMapsUrl={setNewTeamGoogleMapsUrl}
              setNewTeamCoordinates={setNewTeamCoordinates}
              generateAllRivalCategories={generateAllRivalCategories}
              setGenerateAllRivalCategories={setGenerateAllRivalCategories}
              isRivalTeam={isRivalTeam}
              setIsRivalTeam={setIsRivalTeam}
              setIsTeamFavorite={setIsTeamFavorite}
              teamLogo={teamLogo}
              setTeamLogo={setTeamLogo}
              technicalTeam={technicalTeam}
              setTechnicalTeam={setTechnicalTeam}
              newTeamKits={newTeamKits}
              setNewTeamKits={setNewTeamKits}
              activeKitColorEdit={activeKitColorEdit}
              setActiveKitColorEdit={setActiveKitColorEdit}
              setIsTeamIdsModalOpen={setIsTeamIdsModalOpen}
              setIsLogoSelectorOpen={setIsLogoSelectorOpen}
              setIsClubSelectorOpen={setIsClubSelectorOpen}
              setLocationModalInitialTab={setLocationModalInitialTab}
              setIsLocationModalOpen={setIsLocationModalOpen}
              setIsAddingTeam={setIsAddingTeam}
              setIsEditingTeam={setIsEditingTeam}
              isUploadingImage={isUploadingImage}
              isSubmittingTeam={isSubmittingTeam}
              deleteTeam={deleteTeam}
              openCropper={openCropper}
              closeCropper={closeCropper}
              setToast={setToast}
              setConfirmation={setConfirmation}
              t={t}
            />
          </Suspense>
        )}

        {/* Modal de Ubicación y Pistas del Equipo */}
        {isLocationModalOpen && (
          <Suspense fallback={null}>
            <TeamLocationModal
              isOpen={isLocationModalOpen}
              onClose={() => setIsLocationModalOpen(false)}
              teamName={newTeamName}
              isRival={isRivalTeam}
              initialTab={locationModalInitialTab}
              currentTeamId={isEditingTeam || undefined}
              currentCategory={newTeamCategory}
              currentLogo={teamLogo || undefined}
              initialData={{
                venue: newTeamVenue,
                streetAddress: newTeamStreetAddress,
                postalCode: newTeamPostalCode,
                city: newTeamCity,
                province: newTeamProvince,
                latitude: newTeamLatitude,
                longitude: newTeamLongitude,
                googleMapsUrl: newTeamGoogleMapsUrl,
                coordinates: newTeamCoordinates
              }}
              onSave={(loc) => {
                setNewTeamVenue(loc.venue);
                setNewTeamStreetAddress(loc.streetAddress || '');
                setNewTeamPostalCode(loc.postalCode || '');
                setNewTeamCity(loc.city || '');
                setNewTeamProvince(loc.province || '');
                setNewTeamLatitude(loc.latitude);
                setNewTeamLongitude(loc.longitude);
                setNewTeamGoogleMapsUrl(loc.googleMapsUrl || '');
                setNewTeamCoordinates(loc.coordinates || (loc.latitude != null && loc.longitude != null ? `${loc.latitude.toFixed(5)}, ${loc.longitude.toFixed(5)}` : ''));
              }}
              allTeams={teams}
              onSelectCurrentTeamLogo={(logoUrl) => {
                setTeamLogo(logoUrl);
              }}
              onUpdateTeamLogo={async (teamId, logoUrl) => {
                const target = teams.find(t => t.id === teamId);
                if (target) {
                  const updated = { ...target, logoUrl };
                  await saveData('teams', teamId, updated);
                  if (isEditingTeam === teamId) {
                    setTeamLogo(logoUrl);
                  }
                }
              }}
              onBatchUpdateLogos={async (teamIds, logoUrl) => {
                for (const id of teamIds) {
                  const target = teams.find(t => t.id === id);
                  if (target) {
                    const updated = { ...target, logoUrl };
                    await saveData('teams', id, updated);
                  }
                }
                if (isEditingTeam && teamIds.includes(isEditingTeam)) {
                  setTeamLogo(logoUrl);
                }
              }}
              onAssignVenueToTeams={async (teamIds, venueData) => {
                for (const id of teamIds) {
                  const target = teams.find(t => t.id === id);
                  if (target) {
                    const updated = {
                      ...target,
                      venue: venueData.venue,
                      streetAddress: venueData.streetAddress,
                      postalCode: venueData.postalCode,
                      city: venueData.city,
                      province: venueData.province,
                      latitude: venueData.latitude,
                      longitude: venueData.longitude,
                      googleMapsUrl: venueData.googleMapsUrl,
                      coordinates: venueData.coordinates
                    };
                    await saveData('teams', id, updated);
                    if (isEditingTeam === id) {
                      setNewTeamVenue(venueData.venue);
                      setNewTeamStreetAddress(venueData.streetAddress);
                      setNewTeamPostalCode(venueData.postalCode || '');
                      setNewTeamCity(venueData.city);
                      setNewTeamProvince(venueData.province || '');
                      setNewTeamLatitude(venueData.latitude);
                      setNewTeamLongitude(venueData.longitude);
                      setNewTeamGoogleMapsUrl(venueData.googleMapsUrl || '');
                      setNewTeamCoordinates(venueData.coordinates || '');
                    }
                  }
                }
              }}
              onUploadLogoForCategory={(file, callback) => {
                openCropper(file, {
                  title: 'Ajustar y Recortar Escudo de Categoría',
                  cropShape: 'round',
                  onComplete: (cropped) => {
                    callback(cropped);
                    closeCropper();
                  }
                });
              }}
            />
          </Suspense>
        )}

        {/* Modal de Selección y Carga de Escudos del Club */}
        {isLogoSelectorOpen && (
          <Suspense fallback={null}>
            <ClubLogosModal
              isOpen={isLogoSelectorOpen}
              onClose={() => setIsLogoSelectorOpen(false)}
              teamName={newTeamName || newTeamAlias}
              currentLogo={teamLogo}
              onSelectLogo={(logoUrl) => {
                setTeamLogo(logoUrl);
              }}
              onUploadFile={handleLogoUpload}
              onRemoveLogo={() => {
                setTeamLogo('');
              }}
              onOpenCategoryShields={() => {
                setIsLogoSelectorOpen(false);
                setLocationModalInitialTab('logos');
                setIsLocationModalOpen(true);
              }}
              allTeams={teams}
            />
          </Suspense>
        )}

        {/* Modal de Datos Oficiales y Ficha del Club */}
        {isClubProfileModalOpen && (
          <Suspense fallback={null}>
            <ClubProfileModal
              isOpen={isClubProfileModalOpen}
              onClose={() => setIsClubProfileModalOpen(false)}
              clubProfile={clubProfile}
              onSaveClubProfile={handleSaveClubProfile}
              teams={teams}
              players={players}
              setTeams={setTeams}
              setPlayers={setPlayers}
              setToast={setToast}
              t={t}
            />
          </Suspense>
        )}

        {Boolean(addCategoryModalTeam) && (
          <Suspense fallback={null}>
            <AddCategoryModal
              team={addCategoryModalTeam}
              modalSelectedCategory={modalSelectedCategory}
              setModalSelectedCategory={setModalSelectedCategory}
              modalIsCustomCategory={modalIsCustomCategory}
              setModalIsCustomCategory={setModalIsCustomCategory}
              modalCustomCategoryInput={modalCustomCategoryInput}
              setModalCustomCategoryInput={setModalCustomCategoryInput}
              modalSelectedLetter={modalSelectedLetter}
              setModalSelectedLetter={setModalSelectedLetter}
              modalSelectedSeason={modalSelectedSeason}
              setModalSelectedSeason={setModalSelectedSeason}
              onClose={() => setAddCategoryModalTeam(null)}
              onConfirm={handleAddCategoryFromModal}
            />
          </Suspense>
        )}

        {isRestartingMatch && (
          <Suspense fallback={null}>
            <RestartMatchModal
              isOpen={isRestartingMatch}
              onCancel={() => setIsRestartingMatch(false)}
              onConfirm={restartMatch}
              t={t}
            />
          </Suspense>
        )}

        {/* Edit Match Modal */}
        {/* View Match Details Modal */}
        {Boolean(viewingMatchDetails) && (
          <Suspense fallback={null}>
            <MatchDetailsModal
              viewingMatchDetails={viewingMatchDetails}
              setViewingMatchDetails={setViewingMatchDetails}
              viewingMatchDetailsStats={viewingMatchDetailsStats}
              viewingChartPlayers={viewingChartPlayers}
              match={match}
              history={history}
              players={players}
              teams={teams}
              competitions={competitions}
              eventIconSettings={eventIconSettings}
              isGenerating={isGenerating}
              setIsGenerating={setIsGenerating}
              isAddingManualEvent={isAddingManualEvent}
              setIsAddingManualEvent={setIsAddingManualEvent}
              manualEventType={manualEventType}
              setManualEventType={setManualEventType}
              manualEventPeriod={manualEventPeriod}
              setManualEventPeriod={setManualEventPeriod}
              manualEventIsBreak={manualEventIsBreak}
              setManualEventIsBreak={setManualEventIsBreak}
              manualEventTime={manualEventTime}
              setManualEventTime={setManualEventTime}
              manualEventFoulType={manualEventFoulType}
              setManualEventFoulType={setManualEventFoulType}
              manualEventPlayerId={manualEventPlayerId}
              setManualEventPlayerId={setManualEventPlayerId}
              manualEventRelatedPlayerId={manualEventRelatedPlayerId}
              setManualEventRelatedPlayerId={setManualEventRelatedPlayerId}
              manualEventIsStarter={manualEventIsStarter}
              setManualEventIsStarter={setManualEventIsStarter}
              manualEventIsCaptain={manualEventIsCaptain}
              setManualEventIsCaptain={setManualEventIsCaptain}
              matchDetailsEventTab={matchDetailsEventTab}
              setMatchDetailsEventTab={setMatchDetailsEventTab}
              setSelectedCompetitionMatchForScore={setSelectedCompetitionMatchForScore}
              setIsCompetitionScoreModalOpen={setIsCompetitionScoreModalOpen}
              setIsLegendModalOpen={setIsLegendModalOpen}
              setSelectedPlayerProfile={setSelectedPlayerProfile}
              setEditingEvent={setEditingEvent}
              handleAddManualEvent={handleAddManualEvent}
              handleAutoDistributeTime={handleAutoDistributeTime}
              exportToCSV={exportToCSV}
              handleShareWhatsApp={handleShareWhatsApp}
              exportMatchHistory={exportMatchHistory}
              getEventColorClasses={getEventColorClasses}
              getEventIcon={getEventIcon}
              resolveMatchTeamId={resolveMatchTeamId}
              saveData={saveData}
              formatTime={formatTime}
              t={t}
            />
          </Suspense>
        )}

    {/* Modal de Selección de Jugador para Evento */}
    {Boolean(pendingEventType) && (
      <Suspense fallback={null}>
        <EventPlayerSelectorModal
          pendingEventType={pendingEventType}
          setPendingEventType={setPendingEventType}
          pendingFoulType={pendingFoulType}
          setPendingFoulType={setPendingFoulType}
          cardModalTab={cardModalTab}
          setCardModalTab={setCardModalTab}
          match={match}
          players={players}
          teams={teams}
          technicalTeamMembers={technicalTeamMembers}
          rivalTechnicalTeamMembers={rivalTechnicalTeamMembers}
          currentMatchStats={currentMatchStats}
          liveAvatarSettings={liveAvatarSettings}
          addEvent={addEvent}
          t={t}
        />
      </Suspense>
    )}

        {/* Match Settings Modal */}
        {isSettingsOpen && (
          <Suspense fallback={null}>
            <MatchSettingsModal
              isOpen={isSettingsOpen}
              onClose={() => {
                setIsSettingsOpen(false);
                setEditingMatch(null);
              }}
              matchSettings={matchSettings}
              setMatchSettings={setMatchSettings}
              onStart={(updates) => {
                startMatch(updates);
                setIsSettingsOpen(false);
                setEditingMatch(null);
              }}
              onSave={async (updates) => {
                try {
                  localStorage.setItem('futsal_match_settings', JSON.stringify(matchSettings));
                } catch (e) {
                  console.error('Error saving futsal_match_settings:', e);
                }
                
                if (editingMatch) {
                  const updatedMatch = { 
                    ...editingMatch, 
                    ...updates,
                    settings: {
                      ...editingMatch.settings,
                      periods: matchSettings.periods,
                      periodDuration: matchSettings.periodDuration
                    }
                  };
                  
                  if (updates.status === 'FINISHED' || updates.status === 'POSTPONED') {
                    if (match && match.id === editingMatch.id) {
                      setIsTimerRunning(false);
                    }
                    await saveData('matches', updatedMatch.id, updatedMatch);
                  }

                  if (match && match.id === editingMatch.id) {
                    setMatch(updatedMatch);
                    updateMatchData(updatedMatch);
                  } else {
                    if (history.some(m => m.id === updatedMatch.id)) {
                      setHistory(prev => prev.map(m => m.id === updatedMatch.id ? updatedMatch : m));
                    } else {
                      setHistory(prev => [updatedMatch, ...prev]);
                    }
                    await saveData('matches', updatedMatch.id, updatedMatch);
                  }
                  setEditingMatch(null);
                } else if (match) {
                  const updatedMatch = { 
                    ...match, 
                    ...updates,
                    settings: matchSettings
                  };
                  if (updates.status === 'FINISHED' || updates.status === 'POSTPONED') {
                    setIsTimerRunning(false);
                  }
                  setMatch(updatedMatch);
                  updateMatchData(updatedMatch);
                }
                setIsSettingsOpen(false);
              }}
              t={t}
              teams={teams}
              match={editingMatch || match}
              competitions={competitions}
              eventIconSettings={eventIconSettings}
              onUpdateTeam={async (teamId, teamUpdates) => {
                const teamToUpdate = teams.find(t => t.id === teamId);
                if (teamToUpdate) {
                  const updated = { ...teamToUpdate, ...teamUpdates };
                  await saveData('teams', teamId, updated);
                  setTeams(prev => prev.map(t => t.id === teamId ? updated : t));
                }
              }}
              onOpenLoanModal={(targetTeamId) => {
                setLoanInitialTargetTeamId(targetTeamId);
                setIsLoanManagementModalOpen(true);
              }}
            />
          </Suspense>
        )}

        {isRotationCalculatorOpen && (
          <Suspense fallback={null}>
            <RotationCalculatorModal
              isOpen={isRotationCalculatorOpen}
              onClose={() => setIsRotationCalculatorOpen(false)}
              match={match}
              players={players}
              teams={teams}
              t={t}
              onUpdatePlayerStrength={handleUpdatePlayerStrength}
              onUpdatePlayerSecondaryPosition={handleUpdatePlayerSecondaryPosition}
              onSaveScheduledRotation={handleSaveScheduledRotation}
            />
          </Suspense>
        )}

        {isFatigueControlModalOpen && (
          <Suspense fallback={null}>
            <FatigueControlModal
              isOpen={isFatigueControlModalOpen}
              onClose={() => setIsFatigueControlModalOpen(false)}
              effectiveSettings={effectiveLiveAvatarSettings}
              defaultSettings={liveAvatarSettings}
              hasMatchOverride={Boolean(match?.fatigueControl)}
              onApplyToMatch={(settings: FatigueControlSettings) => {
                if (!match) return;
                const updatedMatch: Match = {
                  ...match,
                  fatigueControl: settings,
                };
                setMatch(updatedMatch);
                updateMatchData(updatedMatch);
                setToast({ message: 'Semáforo actualizado solo para este partido', type: 'success' });
              }}
              onSaveAsDefault={(settings: FatigueControlSettings) => {
                setLiveAvatarSettings((prev) => ({
                  ...prev,
                  ...settings,
                }));
                if (match?.fatigueControl) {
                  const { fatigueControl: _removed, ...restMatch } = match;
                  setMatch(restMatch);
                  updateMatchData(restMatch);
                }
                setToast({ message: 'Semáforo guardado como predeterminado en Ajustes', type: 'success' });
              }}
              onResetToDefault={() => {
                if (!match) return;
                const { fatigueControl: _removed, ...restMatch } = match;
                setMatch(restMatch);
                updateMatchData(restMatch);
                setToast({ message: 'Semáforo restaurado a los valores por defecto', type: 'info' });
              }}
            />
          </Suspense>
        )}

        {/* Match Captain Selector Modal */}
        {isCaptainSelectorOpen && (
          <Suspense fallback={null}>
            <MatchCaptainSelectorModal
              isOpen={isCaptainSelectorOpen}
              match={match}
              players={players}
              teams={teams}
              matchRemovedPlayerIds={matchRemovedPlayerIds}
              effectiveMatchCaptainId={effectiveMatchCaptainId}
              onAssignCaptain={handleAssignMatchCaptain}
              onClose={() => setIsCaptainSelectorOpen(false)}
              t={t}
            />
          </Suspense>
        )}

        {/* Match Dorsal Selector Modal */}
        {isDorsalSelectorOpen && (
          <Suspense fallback={null}>
            <MatchDorsalSelectorModal
              isOpen={isDorsalSelectorOpen}
              match={match}
              players={players}
              teams={teams}
              matchRemovedPlayerIds={matchRemovedPlayerIds}
              selectedPlayerForDorsalId={selectedPlayerForDorsalId}
              setSelectedPlayerForDorsalId={setSelectedPlayerForDorsalId}
              dorsalInputValue={dorsalInputValue}
              setDorsalInputValue={setDorsalInputValue}
              onAssignPlayerNumber={handleAssignMatchPlayerNumber}
              onClose={() => {
                setIsDorsalSelectorOpen(false);
                setSelectedPlayerForDorsalId(null);
              }}
              t={t}
            />
          </Suspense>
        )}

        {isScoreEditModalOpen && (
          <Suspense fallback={null}>
            <ScoreEditModal
              isOpen={isScoreEditModalOpen}
              onClose={() => {
                setIsScoreEditModalOpen(false);
                setEditingMatch(null);
              }}
              teamName={scoreEditTeam === 'A' ? (teams.find(t => t.id === (editingMatch || match)?.teamAId)?.name || t('teamA')) : (teams.find(t => t.id === (editingMatch || match)?.teamBId)?.name || t('teamB'))}
              score={scoreEditTeam === 'A' ? (Number((editingMatch || match)?.scoreA) || 0) : (Number((editingMatch || match)?.scoreB) || 0)}
              onUpdateScore={(newScore) => {
                const targetMatch = editingMatch || matchRef.current || match;
                if (targetMatch && scoreEditTeam) {
                  const safeScore = Math.max(0, Number(newScore) || 0);
                  const updated = { ...targetMatch, [scoreEditTeam === 'A' ? 'scoreA' : 'scoreB']: safeScore };
                  if (editingMatch) {
                    setEditingMatch(updated);
                    setViewingMatchDetails(updated);
                    // Also update in history if it's there
                    setHistory(prev => prev.map(m => m.id === updated.id ? updated : m));
                  } else {
                    matchRef.current = updated;
                    setMatch(updated);
                  }
                  updateMatchData(updated);
                }
              }}
            />
          </Suspense>
        )}

        {/* Report Preview Modal */}
        {Boolean(reportConfig) && (
          <Suspense fallback={null}>
            <ReportPreviewModal
              reportConfig={reportConfig}
              onClose={() => setReportConfig(null)}
              history={history}
              match={match}
              teams={teams}
              players={players}
              competitions={competitions}
              calculatedStats={calculatedStats}
              isGenerating={isGenerating}
              exportToText={exportToText}
              exportToCSV={exportToCSV}
              exportGlobalStatsToCSV={exportGlobalStatsToCSV}
              handleExportReportPdf={handleExportReportPdf}
              t={t}
            />
          </Suspense>
        )}

        {Boolean(editingEvent) && (
          <Suspense fallback={null}>
            <EditEventModal
              editingEvent={editingEvent}
              setEditingEvent={setEditingEvent}
              viewingMatchDetails={viewingMatchDetails}
              match={match}
              history={history}
              players={players}
              teams={teams}
              onSaveEvent={handleUpdateEvent}
              t={t}
            />
          </Suspense>
        )}

      {isCompetitionIdsModalOpen && (
        <Suspense fallback={null}>
          <CompetitionIdsModal
            isOpen={isCompetitionIdsModalOpen}
            onClose={() => setIsCompetitionIdsModalOpen(false)}
            competition={selectedCompetitionForIds}
            teams={teams}
            matches={history.concat(match ? [match] : [])}
          />
        </Suspense>
      )}

      {isTeamIdsModalOpen && (
        <Suspense fallback={null}>
          <TeamIdsModal
            isOpen={isTeamIdsModalOpen}
            onClose={() => setIsTeamIdsModalOpen(false)}
            teamName={newTeamAlias || newTeamName || 'Equipo'}
            category={newTeamCategory}
            teamId={isEditingTeam || undefined}
            fcfClubId={newTeamFcfClubId}
            fcfClubCode={newTeamFcfClubCode}
            fcfTeamId={newTeamFcfTeamId}
            fcfGroupId={newTeamFcfGroupId}
            season={newTeamSeason}
            onSave={(updatedIds) => {
              setNewTeamFcfClubId(updatedIds.fcfClubId);
              setNewTeamFcfClubCode(updatedIds.fcfClubCode);
              setNewTeamFcfTeamId(updatedIds.fcfTeamId);
              setNewTeamFcfGroupId(updatedIds.fcfGroupId);
              setToast({
                message: '¡Identificadores del equipo actualizados!',
                type: 'success'
              });
            }}
          />
        </Suspense>
      )}



      {confirmation.isOpen && (
        <Suspense fallback={null}>
          <ConfirmationModal
            isOpen={confirmation.isOpen}
            onClose={() => setConfirmation(prev => ({ ...prev, isOpen: false }))}
            onConfirm={confirmation.onConfirm}
            title={confirmation.title}
            message={confirmation.message}
            type={confirmation.type}
            confirmText={confirmation.confirmText}
            cancelText={confirmation.cancelText}
            icon={confirmation.icon}
          />
        </Suspense>
      )}

      {/* Safe Image Crop Modal */}
      {cropModalState.isOpen && (
        <Suspense fallback={null}>
          <ImageCropModal
            isOpen={cropModalState.isOpen}
            imageSrc={cropModalState.imageSrc}
            title={cropModalState.title}
            initialCropShape={cropModalState.cropShape}
            onCancel={closeCropper}
            onCropComplete={(cropped) => {
              if (cropModalState.onCropComplete) {
                cropModalState.onCropComplete(cropped);
              }
              closeCropper();
            }}
          />
        </Suspense>
      )}



      {isAskingForPenaltyGoal && (
        <Suspense fallback={null}>
          <ConfirmationModal
            isOpen={isAskingForPenaltyGoal}
            onClose={() => {
              setIsAskingForPenaltyGoal(false);
              setPendingPenaltyTeam(null);
              setPendingPenaltyType(null);
              setPendingPenaltyShooterId(null);
            }}
            onConfirm={() => {
              setIsAskingForPenaltyGoal(false);
              // Si es gol, registrarlo
              const teamId = pendingPenaltyTeam === 'A' ? match?.teamAId : match?.teamBId;
              const mySide: 'A' | 'B' = match?.isMyTeamLocal === false ? 'B' : 'A';
              const isRivalSide = pendingPenaltyTeam && pendingPenaltyTeam !== mySide;

              if (teamId) {
                const scorerId = pendingPenaltyShooterId || (isRivalSide ? 'RIVAL_TEAM' : undefined);
                addEvent('GOAL', scorerId, undefined, teamId);
              }

              setPendingPenaltyTeam(null);
              setPendingPenaltyType(null);
              setPendingPenaltyShooterId(null);
            }}
            title={t('goal') || 'Gol'}
            message="¿Ha sido gol?"
            confirmText={t('yes') || 'Sí, Gol'}
            cancelText={t('no') || 'No / Fallado'}
            type="info"
          />
        </Suspense>
      )}

      {isSelectingPenaltyShooter && match && (
        <Suspense fallback={null}>
          <PenaltyShooterModal
            isOpen={isSelectingPenaltyShooter}
            match={match}
            pendingPenaltyTeam={pendingPenaltyTeam}
            pendingPenaltyType={pendingPenaltyType}
            players={players}
            teams={teams}
            currentMatchStats={currentMatchStats}
            avatarSettings={effectiveLiveAvatarSettings || liveAvatarSettings}
            onSelectPlayer={(playerId) => {
              setPendingPenaltyShooterId(playerId);
              setIsSelectingPenaltyShooter(false);
              setIsAskingForPenaltyGoal(true);
            }}
            onSelectNoPlayer={() => {
              setPendingPenaltyShooterId(null);
              setIsSelectingPenaltyShooter(false);
              setIsAskingForPenaltyGoal(true);
            }}
            onCancel={() => {
              setIsSelectingPenaltyShooter(false);
              setPendingPenaltyTeam(null);
              setPendingPenaltyType(null);
            }}
            t={t}
          />
        </Suspense>
      )}

      {isAiReportModalOpen && (
        <Suspense fallback={null}>
          <AiReportModal
            isOpen={isAiReportModalOpen}
            onClose={() => setIsAiReportModalOpen(false)}
            reportContent={aiReportContent}
            isLoading={isGeneratingAiReport}
            title={currentAiReportTitle}
          />
        </Suspense>
      )}

      {isCompetitionStatsModalOpen && (
        <Suspense fallback={null}>
          <CompetitionStatsModal
            isOpen={isCompetitionStatsModalOpen}
            onClose={() => {
              setIsCompetitionStatsModalOpen(false);
              setCompStatsModalInitialTab(undefined);
            }}
            initialTab={compStatsModalInitialTab}
            competition={selectedCompetitionForStats}
            matches={history}
            teams={teams}
            players={players}
            myTeamId={selectedCompetitionForStats?.teamId || teams.find(t => !t.isRival)?.id || teams[0]?.id || ''}
            onOpenAddMatch={() => {
              setSelectedCompetitionForMatch(selectedCompetitionForStats);
              setEditingCompetitionMatch(null);
              setIsCompetitionMatchModalOpen(true);
            }}
            onEditMatch={(m) => {
              setSelectedCompetitionForMatch(competitions.find(c => c.id === m.competitionId) || selectedCompetitionForStats);
              setEditingCompetitionMatch(m);
              setIsCompetitionMatchModalOpen(true);
            }}
            onOpenScoreModal={(m) => {
              setSelectedCompetitionMatchForScore(m);
              setIsCompetitionScoreModalOpen(true);
            }}
            onPlayLiveMatch={handleStartCompetitionMatchLive}
            onDeleteMatch={(m) => handleDeleteMatchWithConfirmation(m.id)}
            onDeleteCompetition={deleteCompetition}
            onEditCompetition={(comp) => setEditingCompetition(comp)}
            onSyncGroup={handleSyncCompetitionGroup}
            isSyncingGroup={syncingCompId === selectedCompetitionForStats?.id}
            onUpdateMatch={async (updated) => {
              await saveData('matches', updated.id, updated);
              setHistory(prev => prev.map(m => m.id === updated.id ? updated : m));
              if (match?.id === updated.id) {
                setMatch(updated);
              }
              setSelectedMatchForReport(prev => (prev && prev.id === updated.id) ? updated : prev);
              setToast({ message: 'Datos del acta oficial guardados en el partido con éxito', type: 'success' });
            }}
          />
        </Suspense>
      )}

      {Boolean(selectedMatchForReport) && (
        <Suspense fallback={null}>
          <FcfMatchReportModal
            isOpen={Boolean(selectedMatchForReport)}
            onClose={() => setSelectedMatchForReport(null)}
            match={selectedMatchForReport}
            competition={competitions.find(c => c.id === selectedMatchForReport?.competitionId)}
            competitionName={competitions.find(c => c.id === selectedMatchForReport?.competitionId)?.name}
            teams={teams}
            players={players}
            onUpdateMatch={async (updated) => {
              await saveData('matches', updated.id, updated);
              setHistory(prev => prev.map(m => m.id === updated.id ? updated : m));
              if (match?.id === updated.id) {
                setMatch(updated);
              }
              setSelectedMatchForReport(updated);
              setToast({ message: 'Datos del acta oficial guardados en el partido con éxito', type: 'success' });
            }}
          />
        </Suspense>
      )}

      {/* Drive Backup Modal */}
      {isDriveModalOpen && (
        <Suspense fallback={null}>
          <DriveBackupModal
            isOpen={isDriveModalOpen}
            onClose={() => setIsDriveModalOpen(false)}
            onImport={handleImportFileFromDrive}
            onDownload={handleDownloadFileFromDrive}
            driveFolderName={driveFolderName}
          />
        </Suspense>
      )}

      {/* Google Calendar Sync Modal REMOVED */}

      {/* Segmented Export Modal */}
      {isSegmentedExportOpen && (
        <Suspense fallback={null}>
          <SegmentedExportModal
            isOpen={isSegmentedExportOpen}
            onClose={() => setIsSegmentedExportOpen(false)}
            teams={teams || []}
            players={players || []}
            competitions={competitions || []}
            matches={match ? [match, ...(history || []).filter(m => m && match && m.id !== match.id)] : (history || [])}
            formations={formations || []}
            currentUser={currentUser || ''}
          />
        </Suspense>
      )}

      {/* Import Merge Modal */}
      {isImportMergeModalOpen && importPreview && (
        <Suspense fallback={null}>
          <ImportMergeModal
            isOpen={isImportMergeModalOpen}
            onClose={() => {
              setIsImportMergeModalOpen(false);
              setImportPreview(null);
            }}
            importPreview={importPreview}
            onConfirmImport={handleExecuteImport}
          />
        </Suspense>
      )}

      {isScheduledMatchesModalOpen && (
        <Suspense fallback={null}>
          <ScheduledMatchesModal
            isOpen={isScheduledMatchesModalOpen}
            onClose={() => setIsScheduledMatchesModalOpen(false)}
            matches={pendingCompetitionMatches}
            competitions={competitions}
            teams={teams}
            onPlayLiveMatch={handleStartCompetitionMatchLive}
            onFinishMatch={handleManualFinishMatch}
          />
        </Suspense>
      )}

      {isCompetitionMatchModalOpen && (
        <Suspense fallback={null}>
          <CompetitionMatchModal
            isOpen={isCompetitionMatchModalOpen}
            onClose={() => {
              setIsCompetitionMatchModalOpen(false);
              setEditingCompetitionMatch(null);
            }}
            competition={selectedCompetitionForMatch || selectedCompetitionForStats || competitions[0] || null}
            competitions={competitions}
            teams={teams}
            initialMatch={editingCompetitionMatch}
            onSaveMatch={handleSaveCompetitionMatch}
            onDeleteMatch={(m) => handleDeleteMatchWithConfirmation(m.id)}
            onOpenCreateTeam={() => handleOpenCreateTeamModal(true)}
            onQuickAddRivalTeam={handleQuickAddRivalTeam}
          />
        </Suspense>
      )}

      {isCompetitionScoreModalOpen && (
        <Suspense fallback={null}>
          <CompetitionScoreModal
            isOpen={isCompetitionScoreModalOpen}
            onClose={() => {
              setIsCompetitionScoreModalOpen(false);
              setSelectedCompetitionMatchForScore(null);
            }}
            match={selectedCompetitionMatchForScore}
            teams={teams}
            competitions={competitions}
            onSaveScore={handleSaveCompetitionMatchScore}
          />
        </Suspense>
      )}

      <AnimatePresence>
        {showInitialImportPrompt && (
          <div className="fixed inset-0 z-[1000] flex items-center justify-center p-4 bg-black/90 backdrop-blur-md">
            <motion.div 
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="bg-zinc-900 border border-emerald-500/30 rounded-3xl p-6 max-w-sm w-full shadow-2xl relative overflow-hidden"
            >
              <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-emerald-500 to-blue-500" />
              
              <div className="flex justify-center mb-4">
                <Suspense fallback={null}>
                  <AnimatedFutSalAppLogo size="md" showTagline={true} interactive={true} />
                </Suspense>
              </div>
              
              <h2 className="text-xl font-black mb-2 text-center text-white">¡Bienvenido a FutSalApp!</h2>
              <p className="text-zinc-400 text-center text-sm mb-6">
                Parece que es la primera vez que usas la app o no tienes datos. ¿Quieres importar un archivo de copia de seguridad anterior para continuar donde lo dejaste?
              </p>
              
              <div className="mb-6 space-y-2">
                <label className="text-xs font-bold text-zinc-400 uppercase flex items-center justify-center gap-1.5">
                  <User className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Nombre / Entrenador</span>
                </label>
                <input 
                  type="text" 
                  value={currentUser} 
                  onChange={(e) => setCurrentUser(e.target.value)}
                  placeholder="Ej: Míster Carlos"
                  className="w-full bg-black/50 border border-white/10 rounded-xl px-4 py-3 text-sm font-bold text-white text-center focus:outline-none focus:border-emerald-500 transition-colors"
                />
              </div>
              
              <div className="flex flex-col gap-3">
                <label className="w-full bg-emerald-500 hover:bg-emerald-400 text-black font-black px-4 py-4 rounded-xl transition-all shadow-lg flex items-center justify-center gap-3 cursor-pointer group">
                  <Upload className="w-5 h-5 transition-transform md:group-hover:-translate-y-1" />
                  <span className="uppercase tracking-widest">Importar Datos</span>
                  <input 
                    type="file" 
                    accept=".json" 
                    className="hidden" 
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) {
                        handleImportBackup(file);
                        setShowInitialImportPrompt(false);
                      }
                      if (e.target) e.target.value = '';
                    }}
                  />
                </label>
                
                <button 
                  onClick={() => setShowInitialImportPrompt(false)}
                  className="w-full bg-zinc-800 hover:bg-zinc-700 text-white font-bold px-4 py-4 rounded-xl transition-all uppercase tracking-widest text-sm border border-zinc-700"
                >
                  Comenzar desde cero
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {match && isEndMatchModalOpen && (
        <Suspense fallback={null}>
          <EndMatchModal
            isOpen={isEndMatchModalOpen}
            onClose={() => setIsEndMatchModalOpen(false)}
            match={match}
            teamA={teams.find(t => t.id === match.teamAId)}
            teamB={teams.find(t => t.id === match.teamBId)}
            onFinish={async () => {
              setIsEndMatchModalOpen(false);
              await endMatch();
            }}
            onStartExtraTime={handleStartExtraTime}
            onStartPenalties={handleStartPenalties}
            t={t}
          />
        </Suspense>
      )}

      {showMatchFinishAnimation && (
        <Suspense fallback={null}>
          <MatchFinishAnimationOverlay
            isOpen={showMatchFinishAnimation}
            onClose={() => {
              setShowMatchFinishAnimation(false);
              setActiveTab('events');
            }}
            match={match}
            teams={teams}
            players={players}
            t={t}
            onOpenReport={() => {
              if (match) {
                setReportConfig({ type: 'MATCH', matchId: match.id });
              }
            }}
          />
        </Suspense>
      )}

      {isTransferModalOpen && (
        <Suspense fallback={null}>
          <PlayerTransferModal
            isOpen={isTransferModalOpen}
            onClose={() => setIsTransferModalOpen(false)}
            players={players.filter(p => !teamsTabMeta.teamMap.get(p.teamId)?.isRival)}
            teams={teams.filter(t => !t.isRival)}
            onTransferPlayers={handleTransferPlayers}
            t={t}
          />
        </Suspense>
      )}



      {isLoanSyncModalOpen && (
        <Suspense fallback={null}>
          <LoanSyncSuggestionsModal
            isOpen={isLoanSyncModalOpen}
            onClose={() => setIsLoanSyncModalOpen(false)}
            candidateGroups={loanSyncCandidateGroups}
            teams={teams}
            competitions={competitions}
            matches={matchesForLists}
            clubProfile={clubProfile}
            onApplyAll={handleApplyAllSyncDecisions}
          />
        </Suspense>
      )}

      {isLoanModalOpen && (
        <Suspense fallback={null}>
          <PlayerLoanModal
            isOpen={isLoanModalOpen}
            onClose={() => {
              setIsLoanModalOpen(false);
              setLoanInitialTargetTeamId('');
            }}
            players={players.filter(p => isTeamInMyClub(teamsTabMeta.teamMap.get(p.teamId), clubProfile))}
            teams={teams.filter(t => isTeamInMyClub(t, clubProfile))}
            competitions={competitions}
            matches={matchesForLists}
            clubProfile={clubProfile}
            onLoanPlayer={handleLoanPlayer}
            onReturnPlayer={handleReturnPlayer}
            onSyncLoans={handleSyncAllLoans}
            t={t}
            initialTargetTeamId={loanInitialTargetTeamId}
          />
        </Suspense>
      )}

      {isLoanManagementModalOpen && (
        <Suspense fallback={null}>
          <LoanManagementModal
            isOpen={isLoanManagementModalOpen}
            onClose={() => {
              setIsLoanManagementModalOpen(false);
              setLoanInitialTargetTeamId('');
            }}
            players={players}
            teams={teams}
            competitions={competitions}
            matches={matchesForLists}
            clubProfile={clubProfile}
            onLoanPlayer={handleLoanPlayer}
            onReturnPlayer={handleReturnPlayer}
            onBulkReturnPlayers={handleConfirmReturnLoanedPlayers}
            onUpdatePlayer={async (updatedP) => {
              if (updatedP.status !== 'dropped' && updatedP.originalTeamId && updatedP.originalTeamId !== updatedP.teamId && updatedP.status !== 'return_available') {
                const origTm = teams.find(tm => tm.id === updatedP.originalTeamId);
                const tgtTm = teams.find(tm => tm.id === updatedP.teamId);
                const check = validateLoanEligibility(origTm, tgtTm, competitions, clubProfile, updatedP, matchesForLists);
                if (!check.allowed) {
                  setToast({
                    message: check.reason || 'Cesión no permitida según la normativa FCF.',
                    type: 'error'
                  });
                  return;
                }
              }
              const prevP = players.find(p => p.id === updatedP.id);
              const normalizedUpdatedP: Player = updatedP.status === 'dropped'
                ? { ...updatedP, manuallyDropped: true, isInjured: false, seasonalTeamId: undefined, destinationTeamId: undefined }
                : updatedP;
              await saveData('players', normalizedUpdatedP.id, normalizedUpdatedP);

              // Keep linked origin/sibling records synchronized ONLY within the SAME season
              const updatedSeason = resolveTeamSeason(
                teams.find(tm => tm.id === normalizedUpdatedP.originalTeamId) || teams.find(tm => tm.id === normalizedUpdatedP.teamId),
                competitions,
                matchesForLists
              );
              const updatedFcf = (normalizedUpdatedP.idFcf || '').trim();
              const hasUpdatedRealFcf = Boolean(updatedFcf && !updatedFcf.startsWith('FCF-'));
              const siblings = players.filter(p => {
                if (p.id === normalizedUpdatedP.id) return false;
                const pFcf = (p.idFcf || '').trim();
                const sameRealFcf = hasUpdatedRealFcf && Boolean(pFcf && !pFcf.startsWith('FCF-') && pFcf === updatedFcf);
                if (!sameRealFcf && !arePlayersMatchingByNameAndSurname(normalizedUpdatedP, p)) return false;
                const sibTm = teams.find(tm => tm.id === p.teamId);
                if (!sibTm) return true;
                const explicitlyLinked =
                  p.originalTeamId === normalizedUpdatedP.originalTeamId ||
                  p.originalTeamId === normalizedUpdatedP.teamId ||
                  normalizedUpdatedP.originalTeamId === p.teamId;
                if (explicitlyLinked && !sibTm.season) return true;
                return resolveTeamSeason(sibTm, competitions, matchesForLists) === updatedSeason;
              });
              const originChanged = !!(prevP && normalizedUpdatedP.originalTeamId && normalizedUpdatedP.originalTeamId !== prevP.originalTeamId);
              let hasNewBase = normalizedUpdatedP.teamId === normalizedUpdatedP.originalTeamId;

              for (const sib of siblings) {
                const genderChanged = normalizedUpdatedP.gender !== prevP?.gender || normalizedUpdatedP.isFemenino !== prevP?.isFemenino;
                const syncedSibBase: Player = {
                  ...sib,
                  photoUrl: normalizedUpdatedP.photoUrl !== undefined ? normalizedUpdatedP.photoUrl : sib.photoUrl,
                  ...(genderChanged ? { gender: normalizedUpdatedP.gender, isFemenino: normalizedUpdatedP.isFemenino } : {}),
                  ...(originChanged ? { originalTeamId: normalizedUpdatedP.originalTeamId } : {})
                };
                if (normalizedUpdatedP.status === 'dropped') {
                  await saveData('players', sib.id, {
                    ...syncedSibBase,
                    status: 'dropped',
                    manuallyDropped: true,
                    isInjured: false,
                    seasonalTeamId: undefined,
                    destinationTeamId: undefined,
                  });
                } else if (originChanged) {
                  if (sib.teamId === normalizedUpdatedP.originalTeamId) {
                    hasNewBase = true;
                    await saveData('players', sib.id, { ...syncedSibBase, status: 'return_available' });
                  } else if (prevP?.originalTeamId && sib.teamId === prevP.originalTeamId && sib.status === 'return_available') {
                    if (!hasNewBase) {
                      hasNewBase = true;
                      await saveData('players', sib.id, { ...syncedSibBase, teamId: normalizedUpdatedP.originalTeamId!, status: 'return_available' });
                    } else {
                      await removeData('players', sib.id);
                    }
                  } else {
                    await saveData('players', sib.id, syncedSibBase);
                  }
                } else if (normalizedUpdatedP.photoUrl !== prevP?.photoUrl || genderChanged) {
                  await saveData('players', sib.id, syncedSibBase);
                }
              }

              if (normalizedUpdatedP.status !== 'dropped' && originChanged && !hasNewBase && normalizedUpdatedP.originalTeamId && normalizedUpdatedP.teamId !== normalizedUpdatedP.originalTeamId) {
                const newBaseId = 'p_' + Math.random().toString(36).substr(2, 9);
                await saveData('players', newBaseId, {
                  ...normalizedUpdatedP,
                  id: newBaseId,
                  teamId: normalizedUpdatedP.originalTeamId,
                  originalTeamId: normalizedUpdatedP.originalTeamId,
                  seasonalTeamId: undefined,
                  status: 'return_available',
                  stats: { goals: 0, assists: 0, yellowCards: 0, redCards: 0, fouls: 0, minutesPlayed: 0, matchesPlayed: 0 }
                });
              }
            }}
            onUpdateLinkedPlayersBatch={async (updatedBatch) => {
              if (!updatedBatch || updatedBatch.length === 0) return;
              const primary = updatedBatch[0];
              const hasAnyDropped = updatedBatch.some(r => r.status === 'dropped');
              for (const rec of updatedBatch) {
                if (
                  !hasAnyDropped &&
                  rec.status !== 'dropped' &&
                  rec.originalTeamId &&
                  rec.originalTeamId !== rec.teamId &&
                  (rec.status === 'loan_season' || rec.status === 'loan_temporary' || rec.status === 'loan_available')
                ) {
                  const origTm = teams.find(tm => tm.id === rec.originalTeamId);
                  const tgtTm = teams.find(tm => tm.id === rec.teamId);
                  const check = validateLoanEligibility(origTm, tgtTm, competitions, clubProfile, rec, matchesForLists);
                  if (!check.allowed) {
                    setToast({
                      message: check.reason || 'Cesión no permitida según la normativa FCF.',
                      type: 'error'
                    });
                    return;
                  }
                }
              }

              const normalizedBatch = hasAnyDropped
                ? updatedBatch.map(rec => ({
                    ...rec,
                    status: 'dropped' as PlayerStatus,
                    manuallyDropped: true,
                    isInjured: false,
                    seasonalTeamId: undefined,
                    destinationTeamId: undefined,
                  }))
                : updatedBatch;

              const updatedIds = new Set(normalizedBatch.map(r => r.id));

              // Propagate avatar, gender, origin, and Baja updates ONLY to sibling records in the SAME season
              const primarySeason = resolveTeamSeason(
                teams.find(tm => tm.id === primary.originalTeamId) || teams.find(tm => tm.id === primary.teamId),
                competitions,
                matchesForLists
              );
              const primaryFcf = (primary.idFcf || '').trim();
              const hasPrimaryRealFcf = Boolean(primaryFcf && !primaryFcf.startsWith('FCF-'));
              const remainingSiblings = players.filter(p => {
                if (updatedIds.has(p.id)) return false;
                const pFcf = (p.idFcf || '').trim();
                const sameRealFcf = hasPrimaryRealFcf && Boolean(pFcf && !pFcf.startsWith('FCF-') && pFcf === primaryFcf);
                if (!sameRealFcf && !arePlayersMatchingByNameAndSurname(primary, p)) return false;
                const sibTm = teams.find(tm => tm.id === p.teamId);
                if (!sibTm) return true;
                const explicitlyLinked =
                  p.originalTeamId === primary.originalTeamId ||
                  p.originalTeamId === primary.teamId ||
                  primary.originalTeamId === p.teamId;
                if (explicitlyLinked && !sibTm.season) return true;
                return resolveTeamSeason(sibTm, competitions, matchesForLists) === primarySeason;
              });
              const allToSave: Player[] = [...normalizedBatch];
              for (const sib of remainingSiblings) {
                allToSave.push({
                  ...sib,
                  photoUrl: primary.photoUrl !== undefined ? primary.photoUrl : sib.photoUrl,
                  ...(primary.gender !== undefined ? { gender: primary.gender, isFemenino: primary.isFemenino } : {}),
                  ...(primary.originalTeamId ? { originalTeamId: primary.originalTeamId } : {}),
                  ...(hasAnyDropped
                    ? {
                        status: 'dropped' as PlayerStatus,
                        manuallyDropped: true,
                        isInjured: false,
                        seasonalTeamId: undefined,
                        destinationTeamId: undefined,
                      }
                    : {}),
                });
              }
              await saveAllData('players', allToSave);

              setToast({
                message: 'Cesión, estados de equipos vinculados y avatar actualizados con éxito',
                type: 'success'
              });
            }}
            onSyncLoans={handleSyncAllLoans}
            t={t}
            initialTargetTeamId={loanInitialTargetTeamId}
          />
        </Suspense>
      )}

      {isWeekendSummaryModalOpen && (
        <Suspense fallback={null}>
          <ClubWeekendSummaryModal
            isOpen={isWeekendSummaryModalOpen}
            onClose={() => setIsWeekendSummaryModalOpen(false)}
            teams={teams}
            players={players}
            competitions={competitions}
            matches={match ? [match, ...(history || []).filter((m) => m && m.id !== match.id)] : (history || [])}
            clubProfile={clubProfile}
            isSyncing={isSyncingAllComps}
            onSyncFcf={(season) => handleSyncAllCompetitions(season)}
            onOpenMatchReport={(m) => setSelectedMatchForReport(m)}
            onPlayLiveMatch={handleStartCompetitionMatchLive}
            onOpenCompetition={(comp) => {
              setIsWeekendSummaryModalOpen(false);
              setSelectedCompetitionForStats(comp);
              setIsCompetitionStatsModalOpen(true);
            }}
          />
        </Suspense>
      )}

      {isLoanReturnModalOpen && (
        <Suspense fallback={null}>
          <LoanReturnModal
            isOpen={isLoanReturnModalOpen}
            onClose={() => setIsLoanReturnModalOpen(false)}
            loanedPlayers={loanReturnPlayers}
            teams={teams}
            onConfirmReturn={handleConfirmReturnLoanedPlayers}
            t={t}
          />
        </Suspense>
      )}

      {/* FCF Official Integration Modals */}
      {isFcfRostersModalOpen && (
        <Suspense fallback={null}>
          <FcfRostersModal
            isOpen={isFcfRostersModalOpen}
            onClose={() => setIsFcfRostersModalOpen(false)}
            onOpenSearchModal={() => { setIsFcfRostersModalOpen(false); setIsFcfSearchModalOpen(true); }}
            onReconstructRoster={handleReconstructRoster}
            onImportPlayers={handleImportFcfRosterPlayers}
            onImportCompetition={handleImportFcfCompetitionSuccess}
            existingTeams={teams}
            initialTemporadaId={fcfInitialData?.temporadaId}
            initialCompeticioId={fcfInitialData?.competicioId}
            initialGrupId={fcfInitialData?.grupId}
            initialTeamId={fcfInitialData?.teamId}
            initialTeamName={fcfInitialData?.teamName}
            initialAutoOpenTeam={fcfInitialData?.autoOpenTeam}
            initialActaId={fcfInitialData?.initialActaId}
          />
        </Suspense>
      )}

      {isClubAuditModalOpen && (
        <Suspense fallback={null}>
          <FcfClubTeamsAuditModal
            isOpen={isClubAuditModalOpen}
            onClose={() => {
              setIsClubAuditModalOpen(false);
              setSelectedAuditTeam(null);
            }}
            selectedTeam={selectedAuditTeam || undefined}
            clubId={clubProfile?.fcfClubCode || clubProfile?.fcfRealCode || '15788'}
            clubName={clubProfile?.name || 'Escola Futbol Sala Ripoll, Club'}
            currentSeason="24"
            allLocalTeams={teams}
            allLocalPlayers={players}
            onAssignPlayerToTeam={handleAssignPlayerToAuditTeam}
            onAssignStaffToTeam={handleAssignStaffToAuditTeam}
            onImportOfficialMatches={importOfficialMatches}
            onSelectGroup={(compId, grupId, _discId, seasonId, targetTeam) => {
              setIsClubAuditModalOpen(false);
              setFcfInitialData({
                competicioId: compId,
                grupId,
                temporadaId: seasonId,
                teamId: targetTeam?.codequipo,
                teamName: targetTeam?.name,
                autoOpenTeam: Boolean(targetTeam?.codequipo || targetTeam?.name)
              });
              setIsFcfRostersModalOpen(true);
            }}
            onSyncGroupToCompetition={handleSyncAuditGroupToCompetition}
            onSyncAllClubGroups={handleSyncAllClubAuditGroups}
            allMyClubGroups={competitions}
          />
        </Suspense>
      )}

      {isFcfSearchModalOpen && (
        <Suspense fallback={null}>
          <FcfSearchModal
            isOpen={isFcfSearchModalOpen}
            onClose={() => setIsFcfSearchModalOpen(false)}
            onSelectCompetition={handleSelectFcfCompetitionFromSearch}
            teams={teams}
          />
        </Suspense>
      )}

      {isClubSelectorOpen && (
        <Suspense fallback={null}>
          <FcfClubSelectorModal
            isOpen={isClubSelectorOpen}
            onClose={() => setIsClubSelectorOpen(false)}
            teamName={newTeamName}
            onSelectClub={(club) => {
              if (club.fcfClubCode) {
                setNewTeamFcfClubId(club.fcfClubCode);
                setNewTeamFcfClubCode(club.fcfClubCode);
              } else if (club.id) {
                setNewTeamFcfClubId(club.id);
                setNewTeamFcfClubCode(club.id);
              }
              if (club.name && !newTeamName) {
                setNewTeamName(club.name);
              }
              if (club.venue) setNewTeamVenue(club.venue);
              if (club.streetAddress) setNewTeamStreetAddress(club.streetAddress);
              if (club.city) setNewTeamCity(club.city);
              if (club.postalCode) setNewTeamPostalCode(club.postalCode);
              if (club.logoUrl) setTeamLogo(club.logoUrl);
              setToast({
                message: `¡Club "${club.name}" seleccionado correctamente del directorio FCF!`,
                type: 'success'
              });
            }}
            onApplyFcfData={(data) => {
              if (data.logoUrl) setTeamLogo(data.logoUrl);
              if (data.fcfClubId) {
                setNewTeamFcfClubId(data.fcfClubId);
                setNewTeamFcfClubCode(data.fcfClubId);
              }
              if ((data as any).teamName) setNewTeamName((data as any).teamName);
              if ((data as any).division) setNewTeamDivision((data as any).division);
              if ((data as any).category) setNewTeamCategory((data as any).category);
              if ((data as any).season) setNewTeamSeason((data as any).season);
              if ((data as any).letter) setNewTeamLetter((data as any).letter);
              if (data.venue) setNewTeamVenue(data.venue);
              if (data.streetAddress) setNewTeamStreetAddress(data.streetAddress);
              if (data.city) setNewTeamCity(data.city);
              if (data.postalCode) setNewTeamPostalCode(data.postalCode);
              if (data.province) setNewTeamProvince(data.province);
              if (data.latitude != null) setNewTeamLatitude(data.latitude);
              if (data.longitude != null) setNewTeamLongitude(data.longitude);
              if (data.coordinates) setNewTeamCoordinates(data.coordinates);
              if (data.googleMapsUrl) setNewTeamGoogleMapsUrl(data.googleMapsUrl);
              if (data.technicalMember) {
                setTechnicalTeam(prev => [
                  ...prev.filter(m => m.name !== data.technicalMember?.name),
                  { id: Math.random().toString(36).substr(2, 9), name: data.technicalMember.name, role: data.technicalMember.role }
                ]);
              }
              setToast({
                message: '¡Datos e información oficial de la FCF aplicados al equipo!',
                type: 'success'
              });
            }}
          />
        </Suspense>
      )}

      {Boolean(selectedTeamForAliases) && (
        <Suspense fallback={null}>
          <TeamAliasSelectorModal
            isOpen={Boolean(selectedTeamForAliases)}
            onClose={() => setSelectedTeamForAliases(null)}
            team={selectedTeamForAliases}
            onSelectName={handleSelectTeamAliasName}
          />
        </Suspense>
      )}

      {isBulkDeleteTeamsModalOpen && (
        <Suspense fallback={null}>
          <BulkDeleteTeamsModal
            isOpen={isBulkDeleteTeamsModalOpen}
            onClose={() => setIsBulkDeleteTeamsModalOpen(false)}
            teams={teams}
            players={players}
            initialScope={teamFilter}
            initialSeason={selectedTeamSeasonTab}
            initialCategory={selectedTeamCategoryTab}
            onConfirmDelete={async (teamIds) => {
              await deleteTeamsBatch(teamIds, { notify: true });
            }}
          />
        </Suspense>
      )}

      {pendingCompDuplicatesConfirm && pendingCompDuplicatesConfirm.items.length > 0 && (
        <Suspense fallback={null}>
          <CompetitionDuplicatesConfirmModal
            competitionName={pendingCompDuplicatesConfirm.competitionName}
            items={pendingCompDuplicatesConfirm.items}
            teams={teams}
            isDeleting={isDeletingCompDuplicates}
            onKeepAll={() => setPendingCompDuplicatesConfirm(null)}
            onConfirmDelete={async (itemsToDelete) => {
              setIsDeletingCompDuplicates(true);
              try {
                let deletedCount = 0;
                for (const item of itemsToDelete) {
                  try {
                    await deleteMatch(item.duplicate.id);
                    deletedCount++;
                  } catch {}
                }
                setPendingCompDuplicatesConfirm(null);
                if (deletedCount > 0) {
                  setToast({
                    message: `Se eliminaron ${deletedCount} partido(s) duplicado(s) exacto(s).`,
                    type: 'success'
                  });
                }
              } finally {
                setIsDeletingCompDuplicates(false);
              }
            }}
          />
        </Suspense>
      )}

      {Boolean(periodStartersPrompt && match) && (
        <Suspense fallback={null}>
          <PeriodStartersModal
            isOpen={Boolean(periodStartersPrompt && match)}
            targetPeriod={periodStartersPrompt.targetPeriod}
            fromBreak={periodStartersPrompt.fromBreak}
            startTimerDefault={periodStartersPrompt.startTimerAfter}
            match={match}
            players={players}
            teams={teams}
            currentMatchStats={currentMatchStats}
            avatarSettings={effectiveLiveAvatarSettings || liveAvatarSettings}
            onClose={() => setPeriodStartersPrompt?.(null)}
            onConfirm={handleConfirmPeriodStarters}
            onSkip={handleSkipPeriodStarters}
          />
        </Suspense>
      )}
    </>
  );
};
