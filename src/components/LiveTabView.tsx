import React, { Suspense, useEffect, useState } from 'react';
import { useNoBounceScroll } from '../lib/useNoBounceScroll';
import { motion, AnimatePresence } from 'motion/react';
import {
  AlertTriangle,
  BarChart3,
  Calculator,
  Check,
  ChevronDown,
  ChevronUp,
  FileText,
  Flag,
  Layout,
  Lock,
  LogOut,
  Navigation,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Settings,
  Shield,
  Shirt,
  StickyNote,
  Timer,
  Undo2,
  UserMinus,
  UserPlus,
  Users,
  X,
  Zap,
} from 'lucide-react';
import {
  Match,
  Player,
  Team,
  getResolvedFatigueRedMinutes,
  getTeamFullCategoryName,
  normalizePlayerPosition,
} from '../types';
import { cn } from '../lib/utils';
import {
  canUncallMatchPlayer,
  formatTime,
  getBenchRotationState,
  getMatchPlayerNumber,
  getPenaltyShooterCandidates,
} from '../lib/matchUtils';
import { FutsalPitch, PitchPlayer, AutoRotationHint } from './FutsalPitch';
import { LiveMatchView } from './LiveMatchView';
import { LiveViewC } from './LiveViewC';
import { LiveBottomWindowsTabs, LiveBottomTabId, LiveBottomTabItem } from './LiveBottomWindowsTabs';
import { SubstitutionLine } from './SubstitutionLine';
import { STANDARD_FORMATIONS } from './TacticsEditor';
import { resolveTacticsForPitchView } from './FutsalHalfPitchMarkings';
import { lazyWithRetry } from '../lib/lazyWithRetry';
import { useLiveMatchDuration } from '../lib/liveClockStore';
import { getAvatarText, AvatarDisplayMode } from '../lib/playerNameUtils';

const FoulTypeModal = lazyWithRetry(() => import('./FoulTypeModal').then(m => ({ default: m.FoulTypeModal })));

const LiveTimeoutBar: React.FC<{
  match: Match;
  teams: Team[];
  formatTime: (seconds: number) => string;
  onResume?: () => void;
}> = ({ match, teams, formatTime, onResume }) => {
  const [elapsed, setElapsed] = React.useState(0);

  const activeTimeout = React.useMemo(() => {
    const events = (match.events || []).filter(e => e.type === 'TIMEOUT');
    return events.find(e => e.duration === undefined)
      || [...events].sort((a, b) => (b.realTimestamp || 0) - (a.realTimestamp || 0))[0];
  }, [match.events]);

  React.useEffect(() => {
    if (match.status !== 'TIMEOUT' || !activeTimeout?.realTimestamp) {
      setElapsed(0);
      return;
    }
    const update = () => {
      setElapsed(Math.max(0, Math.floor((Date.now() - activeTimeout.realTimestamp) / 1000)));
    };
    update();
    const id = setInterval(update, 1000);
    return () => clearInterval(id);
  }, [match.status, activeTimeout?.realTimestamp]);

  const timeoutTeamName = React.useMemo(() => {
    if (!activeTimeout?.teamId) return '';
    return teams.find(tm => tm.id === activeTimeout.teamId)?.name || '';
  }, [activeTimeout?.teamId, teams]);

  return (
    <div
      data-testid="live-timeout-bar"
      className="w-full px-3 py-2 rounded-xl border border-purple-500/45 bg-purple-500/15 text-purple-100 flex items-center justify-between gap-2 text-xs font-bold shadow-md"
    >
      <div className="flex items-center gap-2 min-w-0 flex-1">
        <span className="w-2.5 h-2.5 rounded-full bg-purple-400 animate-pulse shrink-0" />
        <Timer className="w-4 h-4 text-purple-300 shrink-0" />
        <span className="font-black uppercase tracking-wider text-purple-200 shrink-0">
          Tiempo muerto
        </span>
        {timeoutTeamName && (
          <span className="text-zinc-200 font-semibold truncate">
            • {timeoutTeamName}
          </span>
        )}
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <span className="font-mono font-black text-amber-300 text-xs sm:text-sm tabular-nums px-2 py-0.5 rounded-lg bg-zinc-950/70 border border-purple-400/30">
          {formatTime(elapsed)}
        </span>
        {onResume && (
          <button
            type="button"
            data-testid="timeout-bar-resume-btn"
            onClick={onResume}
            className="px-2.5 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-black text-[10px] font-black uppercase tracking-wider flex items-center gap-1 cursor-pointer active:scale-95 transition-all shadow-sm"
          >
            <Play className="w-3 h-3 fill-current" />
            <span>Reanudar</span>
          </button>
        )}
      </div>
    </div>
  );
};
const PenaltyShootoutView = lazyWithRetry(() => import('./PenaltyShootoutView').then(m => ({ default: m.PenaltyShootoutView })));

function CompactEventButton({
  label,
  icon: Icon,
  color,
  onClick,
  disabled,
  small,
  fitColumn,
}: {
  label: string;
  icon: any;
  color: string;
  onClick: () => void;
  disabled?: boolean;
  small?: boolean;
  fitColumn?: boolean;
}) {
  return (
    <button 
      onClick={onClick}
      disabled={disabled}
      title={label}
      className={cn(
        "flex flex-col items-center justify-center transition-all duration-300 group",
        fitColumn ? "flex-1 min-h-0 w-full p-0" : "shrink-0",
        !fitColumn && (small ? "p-0.5 sm:p-1" : "p-1"),
        disabled ? "opacity-30 cursor-not-allowed grayscale" : "active:scale-95 md:hover:-translate-y-1"
      )}
    >
      <div className={cn(
        "flex items-center justify-center shadow-lg shadow-black/20 border border-white/5",
        fitColumn
          ? "h-full max-h-12 md:max-h-14 aspect-square w-auto max-w-full rounded-xl md:rounded-2xl"
          : small
            ? "w-9 h-9 sm:w-10 sm:h-10 md:w-11 md:h-11 rounded-xl sm:rounded-2xl"
            : "w-12 h-12 md:w-14 md:h-14 rounded-2xl",
        color
      )}>
        <Icon className={cn(
          fitColumn
            ? "w-[48%] h-[48%] max-w-6 max-h-6 text-white"
            : small
              ? "w-4.5 h-4.5 sm:w-5 sm:h-5 md:w-6 md:h-6 text-white"
              : "w-6 h-6 md:w-7 md:h-7 text-white"
        )} />
      </div>
    </button>
  );
}

function CaptainBadgeIcon({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center justify-center rounded-full bg-amber-400 !text-black font-black text-[11px] sm:text-xs leading-none border-2 border-zinc-950 shadow-sm",
        className
      )}
    >
      C
    </span>
  );
}

export interface LiveTabViewProps {
  t: any;
  match: any;
  setMatch: any;
  teams: any;
  players: any;
  competitions: any;
  matchesForLists: any;
  pendingCompetitionMatches: any;
  clubProfile: any;
  appIconId: any;
  customAppIcon: any;
  liveViewLayout: any;
  liveAvatarSettings: any;
  effectiveLiveAvatarSettings: any;
  pitchColor: any;
  pitchView: any;
  pitchRotationDefault: any;
  pitchRotationAlternative: any;
  showRealClockInLive: any;
  showLivePassingBall?: boolean;
  isTimerRunning: any;
  setIsTimerRunning: any;
  handleToggleTimer: any;
  advancePeriod: any;
  endMatch: any;
  addEvent: any;
  updateMatchData: any;
  executeAllPendingSubstitutions: any;
  handleSwap: any;
  handleAssignToPitchSlot: any;
  handleAddToMatch: any;
  handleRemoveFromMatch: any;
  handleCaptainToolbarClick: any;
  handleDorsalToolbarClick: any;
  handleImportBackup: any;
  handleManualSyncToDrive: any;
  handleShareBackupToDrive: any;
  importedFileName: any;
  matchSettings: any;
  currentMatchStats: any;
  foulsA: any;
  foulsB: any;
  liveHomePlayers: any;
  liveViewPlayers: any;
  benchPlayers: any;
  uncalledPlayers: any;
  liveMatchTactics: any;
  teamTactics: any;
  pitchPlayerSlots: any;
  setPitchPlayerSlots: any;
  pendingSubstitutions: any;
  setPendingSubstitutions: any;
  selectedPlayerForSwap: any;
  setSelectedPlayerForSwap: any;
  selectedPlayerForEvent: any;
  setSelectedPlayerForEvent: any;
  effectiveMatchCaptainId: any;
  effectiveTechnicalTeamCollapsed: any;
  setIsTechnicalTeamCollapsed: any;
  effectiveUncalledCollapsed: any;
  setIsUncalledCollapsed: any;
  liveViewCOutOfTactics: any;
  setLiveViewCOutOfTactics: any;
  tacticsResetSignal: any;
  setTacticsResetSignal: any;
  cardModalTab: any;
  setCardModalTab: any;
  selectedCardType: any;
  setSelectedCardType: any;
  isCardSelectionOpen: any;
  setIsCardSelectionOpen: any;
  isFoulSelectionOpen: any;
  setIsFoulSelectionOpen: any;
  isOwnGoalSelected: any;
  setIsOwnGoalSelected: any;
  isAskingForAssist: any;
  setIsAskingForAssist: any;
  pendingGoalScorerId: any;
  setPendingGoalScorerId: any;
  isSelectingPlayerForGoal: any;
  setIsSelectingPlayerForGoal: any;
  isSelectingPlayerForAssist: any;
  setIsSelectingPlayerForAssist: any;
  isSelectingTeamForGoal: any;
  setIsSelectingTeamForGoal: any;
  selectingTeamForGoal: any;
  setSelectingTeamForGoal: any;
  isSelectingTeamForFoul: any;
  setIsSelectingTeamForFoul: any;
  selectingTeamForFoul: any;
  setSelectingTeamForFoul: any;
  isSelectingTeamForTimeout: any;
  setIsSelectingTeamForTimeout: any;
  isPenaltyShootoutActive: any;
  setIsPenaltyShootoutActive: any;
  setIsAskingForPenaltyGoal: any;
  setIsSelectingPenaltyShooter: any;
  setPendingPenaltyTeam: any;
  setPendingPenaltyType: any;
  setCurrentTactics: any;
  setIsDriveModalOpen: any;
  setIsEndMatchModalOpen: any;
  setIsExitMatchModalOpen: any;
  setIsFatigueControlModalOpen: any;
  setIsLiveStatsModalOpen: any;
  setIsNotesModalOpen: any;
  setIsRotationCalculatorOpen: any;
  onToggleAutoRotation?: () => void;
  onUndoLastAutoRotation?: () => void;
  onRecalculateAutoRotation?: () => void;
  canUndoAutoRotation?: boolean;
  setIsScheduledMatchesModalOpen: any;
  setIsScoreEditModalOpen: any;
  setIsSegmentedExportOpen: any;
  setIsSettingsOpen: any;
  setIsTacticsEditorOpen: any;
  setReportConfig: any;
  setScoreEditTeam: any;
  setShowMatchFinishAnimation: any;
  technicalTeam: any;
  technicalTeamMembers: any;
  rivalTechnicalTeamMembers: any;
  liveRemovedPlayersArray: any;
  matchRemovedPlayerIds: any;
  resolveMatchTeamId: any;
  currentUser: any;
  setCurrentUser: any;
  isDriveConnected: any;
  driveUser: any;
  handleDriveLogin: any;
  handleDriveLogout: any;
  handleSyncFromDrive: any;
  lastBackupDate: any;
  driveFolderName: any;
  formations: any;
  isPlayerActivelyLoanedOutFromTeam: any;
}

export const LiveTabView: React.FC<LiveTabViewProps> = ({
  t,
  match,
  setMatch,
  teams,
  players,
  competitions,
  matchesForLists,
  pendingCompetitionMatches,
  clubProfile,
  appIconId,
  customAppIcon,
  liveViewLayout,
  liveAvatarSettings,
  effectiveLiveAvatarSettings,
  pitchColor,
  pitchView,
  pitchRotationDefault,
  pitchRotationAlternative,
  showRealClockInLive,
  showLivePassingBall = true,
  isTimerRunning,
  setIsTimerRunning,
  handleToggleTimer,
  advancePeriod,
  endMatch,
  addEvent,
  updateMatchData,
  executeAllPendingSubstitutions,
  handleSwap,
  handleAssignToPitchSlot,
  handleAddToMatch,
  handleRemoveFromMatch,
  handleCaptainToolbarClick,
  handleDorsalToolbarClick,
  handleImportBackup,
  handleManualSyncToDrive,
  handleShareBackupToDrive,
  importedFileName,
  matchSettings,
  currentMatchStats,
  foulsA,
  foulsB,
  liveHomePlayers,
  liveViewPlayers,
  benchPlayers,
  uncalledPlayers,
  liveMatchTactics,
  teamTactics,
  pitchPlayerSlots,
  setPitchPlayerSlots,
  pendingSubstitutions,
  setPendingSubstitutions,
  selectedPlayerForSwap,
  setSelectedPlayerForSwap,
  selectedPlayerForEvent,
  setSelectedPlayerForEvent,
  effectiveMatchCaptainId,
  effectiveTechnicalTeamCollapsed,
  setIsTechnicalTeamCollapsed,
  effectiveUncalledCollapsed,
  setIsUncalledCollapsed,
  liveViewCOutOfTactics,
  setLiveViewCOutOfTactics,
  tacticsResetSignal,
  setTacticsResetSignal,
  cardModalTab,
  setCardModalTab,
  selectedCardType,
  setSelectedCardType,
  isCardSelectionOpen,
  setIsCardSelectionOpen,
  isFoulSelectionOpen,
  setIsFoulSelectionOpen,
  isOwnGoalSelected,
  setIsOwnGoalSelected,
  isAskingForAssist,
  setIsAskingForAssist,
  pendingGoalScorerId,
  setPendingGoalScorerId,
  isSelectingPlayerForGoal,
  setIsSelectingPlayerForGoal,
  isSelectingPlayerForAssist,
  setIsSelectingPlayerForAssist,
  isSelectingTeamForGoal,
  setIsSelectingTeamForGoal,
  selectingTeamForGoal,
  setSelectingTeamForGoal,
  isSelectingTeamForFoul,
  setIsSelectingTeamForFoul,
  selectingTeamForFoul,
  setSelectingTeamForFoul,
  isSelectingTeamForTimeout,
  setIsSelectingTeamForTimeout,
  isPenaltyShootoutActive,
  setIsPenaltyShootoutActive,
  setIsAskingForPenaltyGoal,
  setIsSelectingPenaltyShooter,
  setPendingPenaltyTeam,
  setPendingPenaltyType,
  setCurrentTactics,
  setIsDriveModalOpen,
  setIsEndMatchModalOpen,
  setIsExitMatchModalOpen,
  setIsFatigueControlModalOpen,
  setIsLiveStatsModalOpen,
  setIsNotesModalOpen,
  setIsRotationCalculatorOpen,
  onToggleAutoRotation,
  onUndoLastAutoRotation,
  onRecalculateAutoRotation,
  canUndoAutoRotation,
  setIsScheduledMatchesModalOpen,
  setIsScoreEditModalOpen,
  setIsSegmentedExportOpen,
  setIsSettingsOpen,
  setIsTacticsEditorOpen,
  setReportConfig,
  setScoreEditTeam,
  setShowMatchFinishAnimation,
  technicalTeam,
  technicalTeamMembers,
  rivalTechnicalTeamMembers,
  liveRemovedPlayersArray,
  matchRemovedPlayerIds,
  resolveMatchTeamId,
  currentUser,
  setCurrentUser,
  isDriveConnected,
  driveUser,
  handleDriveLogin,
  handleDriveLogout,
  handleSyncFromDrive,
  lastBackupDate,
  driveFolderName,
  formations,
  isPlayerActivelyLoanedOutFromTeam,
}) => {
  const [liveBottomTab, setLiveBottomTab] = useState<LiveBottomTabId>('bench');
  const liveClockSec = useLiveMatchDuration(match?.id, match?.duration || 0, isTimerRunning);
  const noBounceScrollRef = useNoBounceScroll<HTMLDivElement>();
  const hasActiveMatch = Boolean(match);

  useEffect(() => {
    if (!hasActiveMatch) return;
    const html = document.documentElement;
    const body = document.body;
    const prevHtml = html.style.overscrollBehavior;
    const prevBody = body.style.overscrollBehavior;
    html.style.overscrollBehavior = 'none';
    body.style.overscrollBehavior = 'none';
    return () => {
      html.style.overscrollBehavior = prevHtml;
      body.style.overscrollBehavior = prevBody;
    };
  }, [hasActiveMatch]);

  const myLiveTeam = match
    ? teams.find(t => t.id === (match.isMyTeamLocal !== false ? match.teamAId : match.teamBId))
    : undefined;
  const resolvedMatchAvatarDisplayMode: AvatarDisplayMode =
    match?.avatarDisplayMode ||
    myLiveTeam?.avatarDisplayMode ||
    effectiveLiveAvatarSettings?.avatarDisplayMode ||
    liveAvatarSettings?.avatarDisplayMode ||
    'fullName';
  const matchEffectiveAvatarSettings = match
    ? { ...effectiveLiveAvatarSettings, avatarDisplayMode: resolvedMatchAvatarDisplayMode }
    : effectiveLiveAvatarSettings;
  const matchLiveAvatarSettings = match
    ? { ...liveAvatarSettings, avatarDisplayMode: resolvedMatchAvatarDisplayMode }
    : liveAvatarSettings;

  return (
    <motion.div
      key="live"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className={match ? "h-full w-full flex flex-col overflow-hidden min-h-0 live-no-bounce overscroll-none" : "w-full my-auto"}
    >
      {(!match || liveViewLayout !== 'C' || isPenaltyShootoutActive) && (
        <div className={cn(
          "w-full max-w-full pb-2 transition-all duration-300",
          match
            ? (isPenaltyShootoutActive
                ? "flex-1 min-h-0 overflow-y-auto live-no-bounce overscroll-none px-2 sm:px-4 md:px-6 pt-2 bg-zinc-950 z-[100]"
                : "shrink-0 px-2 sm:px-4 md:px-6 pt-2 bg-zinc-950 shadow-xl border-b border-white/10 z-[100]")
            : "relative z-0 px-2 sm:px-4 md:px-6 pt-2 lg:pt-4"
        )}>
          {isPenaltyShootoutActive && match ? (
            <Suspense fallback={null}>
              <PenaltyShootoutView
                match={match}
                teamA={teams.find(t => t.id === match.teamAId)}
                teamB={teams.find(t => t.id === match.teamBId)}
                players={players}
                onUpdateMatch={(updated) => {
                  setMatch(updated);
                  updateMatchData(updated);
                }}
                onFinishMatch={async () => {
                  setIsPenaltyShootoutActive(false);
                  await endMatch();
                }}
                onBackToMatch={() => setIsPenaltyShootoutActive(false)}
                t={t}
              />
            </Suspense>
          ) : (
            <LiveMatchView 
              showRealClockInLive={showRealClockInLive}
              match={match}
              teams={teams}
              players={liveViewPlayers}
              t={t}
              isTimerRunning={isTimerRunning}
              setIsTimerRunning={setIsTimerRunning}
              onToggleTimer={handleToggleTimer}
              advancePeriod={advancePeriod}
              onRequestEndMatch={() => setIsEndMatchModalOpen(true)}
              onShowFinishAnimation={() => setShowMatchFinishAnimation(true)}
              foulsA={foulsA}
              foulsB={foulsB}
              isSelectingTeamForFoul={isSelectingTeamForFoul}
              setIsSelectingTeamForFoul={setIsSelectingTeamForFoul}
              isFoulSelectionOpen={isFoulSelectionOpen}
              setIsFoulSelectionOpen={setIsFoulSelectionOpen}
              isSelectingTeamForGoal={isSelectingTeamForGoal}
              setIsSelectingTeamForGoal={setIsSelectingTeamForGoal}
              isSelectingPlayerForGoal={isSelectingPlayerForGoal}
              setIsSelectingPlayerForGoal={setIsSelectingPlayerForGoal}
              isSelectingTeamForTimeout={isSelectingTeamForTimeout}
              setIsSelectingTeamForTimeout={setIsSelectingTeamForTimeout}
              isAskingForAssist={isAskingForAssist}
              setIsAskingForAssist={setIsAskingForAssist}
              isSelectingPlayerForAssist={isSelectingPlayerForAssist}
              setIsSelectingPlayerForAssist={setIsSelectingPlayerForAssist}
              setPendingGoalScorerId={setPendingGoalScorerId}
              pendingGoalScorerId={pendingGoalScorerId}
              selectingTeamForGoal={selectingTeamForGoal}
              setSelectingTeamForGoal={setSelectingTeamForGoal}
              addEvent={addEvent}
              formatTime={formatTime}
              setMatch={setMatch}
              updateMatchData={updateMatchData}
              setIsScoreEditModalOpen={setIsScoreEditModalOpen}
              setIsLiveStatsModalOpen={setIsLiveStatsModalOpen}
              setScoreEditTeam={setScoreEditTeam}
              setIsSettingsOpen={setIsSettingsOpen}
              setReportConfig={setReportConfig}
              setIsExitMatchModalOpen={setIsExitMatchModalOpen}
              setIsTacticsEditorOpen={setIsTacticsEditorOpen}
              setIsRotationCalculatorOpen={setIsRotationCalculatorOpen}
              setIsNotesModalOpen={setIsNotesModalOpen}
              onImportBackup={handleImportBackup}
              onExportBackup={() => setIsSegmentedExportOpen(true)}
              onShareBackup={handleShareBackupToDrive}
              currentUser={currentUser}
              setCurrentUser={setCurrentUser}
              appIconId={appIconId}
              customAppIcon={customAppIcon}
              pendingCompetitionMatchesCount={pendingCompetitionMatches.length}
              onOpenScheduledMatchesModal={() => setIsScheduledMatchesModalOpen(true)}
              isDriveConnected={isDriveConnected}
              driveUser={driveUser}
              onDriveLogin={handleDriveLogin}
              onDriveLogout={handleDriveLogout}
              onSyncFromDrive={handleSyncFromDrive}
              onManualSyncToDrive={handleManualSyncToDrive}
              onOpenDriveModal={() => setIsDriveModalOpen(true)}
              lastBackupDate={lastBackupDate}
              importedFileName={importedFileName}
              driveFolderName={driveFolderName}
            />
          )}
        </div>
      )}

      {match && (() => {
        const sched = match?.scheduledRotation;
        const isAutoOn = Boolean(sched?.enabled);
        const pendingSwaps = (sched?.swaps || []).filter(s => s.status === 'PENDING');
        const curPeriod = match?.currentPeriod || 1;
        const nextSwap = pendingSwaps.find(s => s.period >= curPeriod) || pendingSwaps[0] || null;
        const nextTimeGroup = nextSwap
          ? pendingSwaps.filter(s => s.period === nextSwap.period && s.timeInPeriodSec === nextSwap.timeInPeriodSec)
          : [];

        const avatarDisplayMode: AvatarDisplayMode = resolvedMatchAvatarDisplayMode;

        const toSpanishTitleCase = (value: string): string => {
          return value
            .toLocaleLowerCase('es')
            .replace(/(^|[\s\-'])(\p{L})/gu, (_, sep, ch) => sep + ch.toLocaleUpperCase('es'));
        };

        const getCleanPlayerDisplayName = (playerId?: string, fallbackLabel?: string): string => {
          const p = playerId ? players.find(x => x.id === playerId) : undefined;
          const fallbackName = fallbackLabel ? fallbackLabel.replace(/^#\d+\s+/, '').trim() : '';

          if (avatarDisplayMode === 'alias' && p?.alias?.trim()) {
            const alias = p.alias.trim();
            return alias === alias.toUpperCase() && alias.length > 2 ? toSpanishTitleCase(alias) : alias;
          }

          const rawFormatted = getAvatarText(
            p || { name: fallbackName },
            avatarDisplayMode
          );
          if (!rawFormatted) return '?';
          return toSpanishTitleCase(rawFormatted);
        };

        const nextSwapTimeLabel = nextSwap ? formatTime(Math.max(0, nextSwap.timeInPeriodSec)) : '';

        const autoRotationHints: Record<string, AutoRotationHint> = {};
        if (isAutoOn && nextSwap && nextSwap.period === curPeriod) {
          const remainingSec = Math.max(0, nextSwap.timeInPeriodSec - liveClockSec);
          const isImminent = remainingSec <= 60;
          nextTimeGroup.forEach(sw => {
            const periodTimeLabel = formatTime(Math.max(0, sw.timeInPeriodSec));
            autoRotationHints[sw.inId] = {
              direction: 'IN',
              isImminent,
              remainingSec,
              timeFormatted: periodTimeLabel
            };
            autoRotationHints[sw.outId] = {
              direction: 'OUT',
              isImminent,
              remainingSec,
              timeFormatted: periodTimeLabel
            };
          });
        }

        const autoRotationActionButtons = (
          <div className="flex items-center gap-2 shrink-0">
            {canUndoAutoRotation && onUndoLastAutoRotation && (
              <button
                type="button"
                data-testid="auto-rotation-undo-btn"
                onClick={onUndoLastAutoRotation}
                title="Deshacer último cambio automático"
                aria-label="Deshacer último cambio automático"
                className="p-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/35 text-amber-200 flex items-center justify-center cursor-pointer"
              >
                <Undo2 className="w-[18px] h-[18px]" />
              </button>
            )}
            {isAutoOn && onRecalculateAutoRotation && (
              <button
                type="button"
                data-testid="auto-rotation-recalc-btn"
                onClick={onRecalculateAutoRotation}
                title="Recalcular rotación futura desde la pista actual"
                aria-label="Recalcular rotación futura desde la pista actual"
                className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-emerald-300 flex items-center justify-center cursor-pointer"
              >
                <RefreshCw className="w-[18px] h-[18px]" />
              </button>
            )}
          </div>
        );

        const autoRotationBarNode = (isAutoOn || canUndoAutoRotation) ? (
          <div
            data-testid="auto-rotation-bar"
            className={cn(
              'w-full px-3 py-1.5 rounded-xl border flex justify-between gap-2 text-[11px] font-bold shadow-md',
              isAutoOn && nextSwap ? 'items-start' : 'items-center',
              isAutoOn
                ? 'bg-emerald-500/10 border-emerald-500/35 text-emerald-200'
                : 'bg-zinc-900/95 border-white/10 text-zinc-300'
            )}
          >
            <div className={cn('flex gap-2 min-w-0 flex-1', isAutoOn && nextSwap ? 'items-start' : 'items-center')}>
              <span className={cn('w-2 h-2 rounded-full shrink-0', isAutoOn && nextSwap && 'mt-[5px]', isAutoOn ? 'bg-emerald-400 animate-pulse' : 'bg-zinc-500')} />
              {isAutoOn ? (
                nextSwap ? (
                  <div className="flex items-start gap-2.5 min-w-0 flex-1">
                    <div className="flex flex-col items-start gap-1 shrink-0" data-testid="auto-rotation-left-col">
                      <span className="shrink-0 flex items-center gap-1 leading-tight pt-[1px]">
                        <span className="text-emerald-400 font-black uppercase tracking-wider">Próx:</span>
                        <span className="font-mono font-black text-white tabular-nums">{nextSwapTimeLabel}</span>
                        {nextSwap.period !== curPeriod && (
                          <span className="text-[10px] font-bold text-emerald-300/80">({nextSwap.period}ª)</span>
                        )}
                      </span>
                      {(canUndoAutoRotation && onUndoLastAutoRotation) || (isAutoOn && onRecalculateAutoRotation)
                        ? autoRotationActionButtons
                        : null}
                    </div>
                    <div className="flex flex-col gap-0.5 min-w-0 flex-1 text-zinc-200 font-semibold leading-tight" data-testid="auto-rotation-swaps-col">
                      {nextTimeGroup.map((sw, idx) => {
                        const inName = getCleanPlayerDisplayName(sw.inId, sw.inLabel);
                        const outName = getCleanPlayerDisplayName(sw.outId, sw.outLabel);
                        return (
                          <div key={sw.id || idx} className="flex flex-wrap items-center gap-x-1 gap-y-0 min-w-0">
                            <span className="text-cyan-300 font-bold" title="Entra a pista">{inName}</span>
                            <span className="text-zinc-400 shrink-0">→</span>
                            <span className="text-fuchsia-300 font-bold" title="Sale al banquillo">{outName}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <span className="truncate text-emerald-300/90">Auto Cambios activo • sin más cambios pendientes</span>
                )
              ) : (
                <span className="truncate text-zinc-400">Auto Cambios en pausa</span>
              )}
            </div>

            {!(isAutoOn && nextSwap) && autoRotationActionButtons}
          </div>
        ) : null;

        const timeoutBarNode = match.status === 'TIMEOUT' ? (
          <LiveTimeoutBar
            match={match}
            teams={teams}
            formatTime={formatTime}
            onResume={handleToggleTimer}
          />
        ) : null;

        const pitchBottomBarNode = (timeoutBarNode || autoRotationBarNode) ? (
          <div className="flex flex-col gap-1.5 w-full">
            {timeoutBarNode}
            {autoRotationBarNode}
          </div>
        ) : null;

        const openTacticsModal = () => {
          setPitchPlayerSlots({});
          setTacticsResetSignal(s => s + 1);
          const teamId = match.isMyTeamLocal !== false ? match.teamAId : match.teamBId;
          const teamObj = teams.find(tm => tm.id === teamId);
          const teamForm = formations.find(f => f.teamId === teamId);
          const hasMatchTactics = Boolean(
            (match.tactics && match.tactics.length === 5) ||
            (match.tacticsHalf && match.tacticsHalf.length === 5) ||
            (match.tacticsFull && match.tacticsFull.length === 5)
          );
          const source = hasMatchTactics
            ? match
            : (teamForm?.positions && teamForm.positions.length === 5
                ? { tactics: teamForm.positions, tacticsPitchView: teamForm.pitchView }
                : teamObj);
          const initialTactics = resolveTacticsForPitchView(source, pitchView, STANDARD_FORMATIONS[0].positions);
          setCurrentTactics(initialTactics);
          setIsTacticsEditorOpen(true);
        };

        const matchActionButtonsNode = (
          <>
            {/* Match Action Buttons (Informe, Estadísticas, Rotación, Auto Cambios, Salir) */}
            <div className="mt-4 sm:mt-6 grid grid-cols-5 gap-1.5 sm:gap-3 md:gap-4 w-full">
              {/* 1. Informe */}
              <button 
                onClick={() => setReportConfig({ type: 'MATCH', matchId: match.id })}
                title={t('report')}
                aria-label={t('report')}
                className="h-11 sm:h-12 bg-blue-500/15 border border-blue-500/30 hover:border-blue-400 hover:bg-blue-500/25 rounded-xl flex items-center justify-center gap-2 text-blue-400 hover:scale-[1.02] active:scale-95 transition-all shadow-md shadow-blue-950/20 group p-2"
              >
                <FileText className="w-5 h-5 sm:w-6 sm:h-6 group-hover:scale-110 transition-transform" />
                <span className="hidden sm:inline text-xs font-black uppercase tracking-wider">{t('report')}</span>
              </button>

              {/* 2. Estadísticas */}
              <button 
                onClick={() => setIsLiveStatsModalOpen(true)}
                title={t('stats')}
                aria-label={t('stats')}
                className="h-11 sm:h-12 bg-indigo-500/15 border border-indigo-500/30 hover:border-indigo-400 hover:bg-indigo-500/25 rounded-xl flex items-center justify-center gap-2 text-indigo-400 hover:scale-[1.02] active:scale-95 transition-all shadow-md shadow-indigo-950/20 group p-2"
              >
                <BarChart3 className="w-5 h-5 sm:w-6 sm:h-6 group-hover:scale-110 transition-transform" />
                <span className="hidden sm:inline text-xs font-black uppercase tracking-wider">{t('stats')}</span>
              </button>

              {/* 3. Rotación */}
              <button 
                onClick={() => setIsRotationCalculatorOpen(true)}
                title="Plan de rotación"
                aria-label="Plan de rotación"
                className="h-11 sm:h-12 bg-emerald-500/15 border border-emerald-500/30 hover:border-emerald-400 hover:bg-emerald-500/25 rounded-xl flex items-center justify-center gap-2 text-emerald-400 hover:scale-[1.02] active:scale-95 transition-all shadow-md shadow-emerald-950/20 group p-2"
              >
                <Calculator className="w-5 h-5 sm:w-6 sm:h-6 group-hover:scale-110 transition-transform" />
                <span className="hidden sm:inline text-xs font-black uppercase tracking-wider">Rotación</span>
              </button>

              {/* 4. Auto Cambios (unattended) */}
              {(() => {
                const sched = match?.scheduledRotation;
                const isAutoOn = Boolean(sched?.enabled);
                const hasPlan = Boolean(sched && sched.swaps && sched.swaps.length > 0);
                return (
                  <button
                    type="button"
                    onClick={() => onToggleAutoRotation && onToggleAutoRotation()}
                    title={
                      isAutoOn
                        ? 'Auto Cambios ACTIVADO (pulsa para pausar)'
                        : hasPlan
                          ? 'Activar Auto Cambios según el plan guardado'
                          : 'Configurar plan de rotación para activar Auto Cambios'
                    }
                    aria-label={isAutoOn ? 'Desactivar Auto Cambios' : 'Activar Auto Cambios'}
                    className={cn(
                      'h-11 sm:h-12 rounded-xl flex items-center justify-center gap-1.5 hover:scale-[1.02] active:scale-95 transition-all shadow-md group p-2 border cursor-pointer',
                      isAutoOn
                        ? 'bg-emerald-500 text-black border-emerald-300 shadow-emerald-500/25'
                        : hasPlan
                          ? 'bg-amber-500/15 border-amber-500/35 text-amber-300 hover:bg-amber-500/25'
                          : 'bg-zinc-800/70 border-white/10 text-zinc-400 hover:text-white hover:bg-zinc-800'
                    )}
                  >
                    <Zap className={cn('w-5 h-5 sm:w-5 sm:h-5 shrink-0 transition-transform group-hover:scale-110', isAutoOn && 'animate-pulse fill-black/20')} />
                    <span className="hidden sm:inline text-xs font-black uppercase tracking-wider truncate">
                      {isAutoOn ? 'Auto ON' : 'Auto'}
                    </span>
                  </button>
                );
              })()}

              {/* 5. Salir de Partido */}
              <button 
                onClick={() => setIsExitMatchModalOpen(true)}
                title={t('exitMatch')}
                aria-label={t('exitMatch')}
                className="h-11 sm:h-12 bg-red-500/15 border border-red-500/30 hover:border-red-400 hover:bg-red-500/25 rounded-xl flex items-center justify-center gap-2 text-red-400 hover:scale-[1.02] active:scale-95 transition-all shadow-md shadow-red-950/20 group p-2"
              >
                <LogOut className="w-5 h-5 sm:w-6 sm:h-6 group-hover:scale-110 transition-transform" />
                <span className="hidden sm:inline text-xs font-black uppercase tracking-wider">{t('exitMatch')}</span>
              </button>
            </div>

            {/* Secondary Match Action Buttons (Posición Táctica, Notas, Semáforo, Ajustes) */}
            {(() => {
              const isOutOfTacticalPosition = liveViewLayout === 'C'
                ? liveViewCOutOfTactics
                : Object.keys(pitchPlayerSlots).length > 0;
              const isTrafficLightOff =
                effectiveLiveAvatarSettings.showFatigueIndicator === false &&
                effectiveLiveAvatarSettings.showFairPlayHighlight === false;
              const hasCustomMatchFatigue = Boolean(match.fatigueControl);
              const yellowBadgeMin = effectiveLiveAvatarSettings.fatigueThresholdMinutes ?? 5;
              const redBadgeMin = getResolvedFatigueRedMinutes(yellowBadgeMin, effectiveLiveAvatarSettings.fatigueRedThresholdMinutes);
              const fatigueQuickBadge = isTrafficLightOff
                ? 'OFF'
                : `${yellowBadgeMin}/${redBadgeMin}m`;

              return (
                <div className="mt-2 sm:mt-3 grid grid-cols-4 gap-1.5 sm:gap-3 md:gap-4 w-full">
                  {/* 1. Posición Táctica / Restablecer Táctica */}
                  <button
                    type="button"
                    onClick={() => {
                      if (isOutOfTacticalPosition) {
                        if (liveViewLayout === 'C') {
                          setTacticsResetSignal(s => s + 1);
                        } else {
                          setPitchPlayerSlots({});
                        }
                      } else {
                        openTacticsModal();
                      }
                    }}
                    title={isOutOfTacticalPosition ? "Restablecer posición táctica por defecto" : (t('tacticalPositions') || "Posición táctica")}
                    aria-label={isOutOfTacticalPosition ? "Restablecer Táctica" : (t('tacticalPositions') || "Posición táctica")}
                    className={cn(
                      "h-11 sm:h-12 border rounded-xl flex items-center justify-center gap-1.5 sm:gap-2 hover:scale-[1.02] active:scale-95 transition-all shadow-md group px-1.5 sm:px-2 cursor-pointer",
                      isOutOfTacticalPosition
                        ? "bg-amber-500/20 border-amber-400 hover:bg-amber-500/30 text-amber-300 shadow-amber-950/20 animate-pulse"
                        : "bg-blue-500/15 border-blue-500/30 hover:border-blue-400 hover:bg-blue-500/25 text-blue-400 shadow-blue-950/20"
                    )}
                  >
                    {isOutOfTacticalPosition ? (
                      <RotateCcw className="w-4 h-4 sm:w-5 sm:h-5 group-hover:scale-110 transition-transform shrink-0" />
                    ) : (
                      <Layout className="w-4 h-4 sm:w-5 sm:h-5 group-hover:scale-110 transition-transform shrink-0" />
                    )}
                    <span className="text-[10px] sm:text-xs font-black uppercase tracking-wider truncate">
                      {isOutOfTacticalPosition ? "Restablecer" : "Táctica"}
                    </span>
                  </button>

                  {/* 2. Notas */}
                  <button
                    type="button"
                    onClick={() => setIsNotesModalOpen(true)}
                    title={t('matchNotes') || "Notas del partido"}
                    aria-label={t('matchNotes') || "Notas del partido"}
                    className="h-11 sm:h-12 bg-amber-500/15 border border-amber-500/30 hover:border-amber-400 hover:bg-amber-500/25 rounded-xl flex items-center justify-center gap-1.5 sm:gap-2 text-amber-400 hover:scale-[1.02] active:scale-95 transition-all shadow-md shadow-amber-950/20 group px-1.5 sm:px-2 cursor-pointer"
                  >
                    <StickyNote className="w-4 h-4 sm:w-5 sm:h-5 group-hover:scale-110 transition-transform shrink-0" />
                    <span className="text-[10px] sm:text-xs font-black uppercase tracking-wider truncate">
                      {t('notes') || 'Notas'}
                    </span>
                  </button>

                  {/* 3. Control rápido de Semáforo y Cansancio */}
                  <button
                    type="button"
                    onClick={() => setIsFatigueControlModalOpen(true)}
                    title="Configurar semáforo de cansancio y rotaciones"
                    aria-label="Semáforo de cansancio"
                    className={cn(
                      "relative h-11 sm:h-12 border rounded-xl flex items-center justify-center gap-1 sm:gap-1.5 hover:scale-[1.02] active:scale-95 transition-all shadow-md group px-1.5 sm:px-2 cursor-pointer",
                      isTrafficLightOff
                        ? "bg-zinc-800/50 border-white/10 hover:border-white/25 text-zinc-400"
                        : "bg-emerald-500/15 border-emerald-500/35 hover:border-emerald-400 hover:bg-emerald-500/25 text-emerald-300 shadow-emerald-950/20"
                    )}
                  >
                    {hasCustomMatchFatigue && (
                      <span
                        className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-amber-400"
                        title="Personalizado en este partido"
                      />
                    )}
                    <Zap className={cn("w-4 h-4 sm:w-5 sm:h-5 group-hover:scale-110 transition-transform shrink-0", !isTrafficLightOff && "text-amber-400")} />
                    <span className="text-[10px] sm:text-xs font-black uppercase tracking-wider truncate">
                      <span className="hidden sm:inline">Semáforo </span>
                      <span className="font-mono">{fatigueQuickBadge}</span>
                    </span>
                  </button>

                  {/* 4. Ajustes */}
                  <button
                    type="button"
                    onClick={() => setIsSettingsOpen(true)}
                    title={t('matchSettings') || "Ajustes"}
                    aria-label={t('matchSettings') || "Ajustes"}
                    className="h-11 sm:h-12 bg-zinc-800/70 border border-white/15 hover:border-white/30 hover:bg-zinc-700/80 rounded-xl flex items-center justify-center gap-1.5 sm:gap-2 text-zinc-200 hover:scale-[1.02] active:scale-95 transition-all shadow-md shadow-black/30 group px-1.5 sm:px-2 cursor-pointer"
                  >
                    <Settings className="w-4 h-4 sm:w-5 sm:h-5 group-hover:scale-110 transition-transform shrink-0" />
                    <span className="text-[10px] sm:text-xs font-black uppercase tracking-wider truncate">
                      {t('settings') || 'Ajustes'}
                    </span>
                  </button>
                </div>
              );
            })()}
          </>
        );

        return (
          <>

            {/* View C: Full-width Pitch edge-to-edge (Top, Left, Right) + Bench */}
            {liveViewLayout === 'C' ? (
              <div className="w-full h-full flex-1 min-h-0 flex flex-col overflow-hidden">
                <LiveViewC
                  match={match}
                  players={players}
                  teams={teams}
                  competitions={competitions}
                  homePlayers={liveHomePlayers}
                  benchPlayers={benchPlayers}
                  allPlayers={players}
                  currentMatchStats={currentMatchStats}
                  matchEvents={match.events || []}
                  isHome={match.isMyTeamLocal !== false}
                  onSwap={handleSwap}
                  selectedPlayerId={selectedPlayerForSwap || selectedPlayerForEvent}
                  setSelectedPlayerId={(id) => {
                    setSelectedPlayerForSwap(id);
                    setSelectedPlayerForEvent(null);
                  }}
                  technicalTeamMembers={technicalTeamMembers}
                  rivalTechnicalTeamMembers={rivalTechnicalTeamMembers}
                  clubProfile={clubProfile}
                  selectedTechnicalMemberId={selectedPlayerForEvent}
                  onSelectTechnicalMember={(id) => {
                    setSelectedPlayerForEvent(id);
                    setSelectedPlayerForSwap(null);
                  }}
                  pendingSubstitutions={pendingSubstitutions}
                  onConfirmSubstitutions={executeAllPendingSubstitutions}
                  onCancelSubstitutions={() => setPendingSubstitutions([])}
                  pitchColor={pitchColor}
                  pitchView={pitchView}
                  tacticsPitchView={match.tacticsPitchView}
                  liveAvatarSettings={matchEffectiveAvatarSettings}
                  showRealClockInLive={showRealClockInLive}
                  showLivePassingBall={showLivePassingBall}
                  currentMatchTime={match.duration}
                  tactics={liveMatchTactics}
                  t={t}
                  onGoalClick={() => {
                    const candidateId = selectedPlayerForSwap || selectedPlayerForEvent;
                    const isValidPlayer = Boolean(candidateId && !candidateId.startsWith('POS_') && players.some(p => p.id === candidateId));
                    if (isValidPlayer && candidateId) {
                      const teamId = resolveMatchTeamId(match, candidateId);
                      setSelectingTeamForGoal(teamId === match.teamBId ? 'B' : 'A');
                      setPendingGoalScorerId(candidateId);
                      setIsAskingForAssist(true);
                      setSelectedPlayerForSwap(null);
                      setSelectedPlayerForEvent(null);
                    } else {
                      setIsSelectingTeamForGoal(true);
                    }
                  }}
                  onCardsClick={() => setIsCardSelectionOpen(true)}
                  onFoulClick={() => {
                    const playerId = selectedPlayerForSwap || selectedPlayerForEvent;
                    if (playerId && !playerId.startsWith('POS_')) {
                      setIsFoulSelectionOpen(true);
                    } else {
                      setIsSelectingTeamForFoul(true);
                    }
                  }}
                  onTimeoutClick={() => setIsSelectingTeamForTimeout(true)}
                  onTacticsClick={openTacticsModal}
                  isTimerRunning={isTimerRunning}
                  onToggleTimer={handleToggleTimer}
                  advancePeriod={advancePeriod}
                  onMatchSettingsClick={() => setIsSettingsOpen(true)}
                  onNotesClick={() => setIsNotesModalOpen(true)}
                  uncalledPlayers={uncalledPlayers}
                  onAddToMatch={handleAddToMatch}
                  onRemoveFromMatch={handleRemoveFromMatch}
                  foulsA={foulsA}
                  foulsB={foulsB}
                  onScoreEditClick={(team) => {
                    setScoreEditTeam(team);
                    setIsScoreEditModalOpen(true);
                  }}
                  formatTime={formatTime}
                  effectiveCaptainId={effectiveMatchCaptainId}
                  onCaptainClick={handleCaptainToolbarClick}
                  matchPlayerNumbers={match.playerNumbers}
                  onDorsalClick={handleDorsalToolbarClick}
                  tacticsResetSignal={tacticsResetSignal}
                  onOutOfTacticalPositionChange={setLiveViewCOutOfTactics}
                  autoRotationHints={autoRotationHints}
                  autoRotationBarNode={pitchBottomBarNode}
                  bottomActionsNode={matchActionButtonsNode}
                />
              </div>
            ) : (
          <div
            ref={noBounceScrollRef}
            className="flex-1 min-h-0 w-full overflow-y-auto overflow-x-hidden overscroll-none overscroll-y-none live-no-bounce px-2 sm:px-4 md:px-6 pb-24 lg:pb-8"
          >
            <div className="mt-2 flex gap-2 md:gap-4 w-full">
              {/* Bench for Layout B (formerly alternative) */}
              {liveViewLayout === 'B' && (
                <div 
                  onClick={() => {
                    const activeId = selectedPlayerForSwap || selectedPlayerForEvent;
                    if (activeId && uncalledPlayers.some(p => p.id === activeId)) {
                      handleAddToMatch(activeId);
                    }
                  }}
                  className={cn(
                    "w-[84px] sm:w-[94px] shrink-0 flex flex-col bg-zinc-800/20 rounded-xl border transition-all overflow-hidden items-center max-h-[calc(100vh-200px)] shadow-lg",
                    (selectedPlayerForSwap || selectedPlayerForEvent) && uncalledPlayers.some(p => p.id === (selectedPlayerForSwap || selectedPlayerForEvent))
                      ? "border-emerald-400/70 bg-emerald-950/15 cursor-pointer"
                      : "border-white/5"
                  )}
                >
                  <div className="relative z-[140] w-full flex items-center justify-center bg-zinc-800/50 py-1.5 border-b border-white/5 shrink-0 h-[38px]">
                    {pendingSubstitutions.length > 0 ? (
                      <div className="absolute inset-0 z-[140] flex items-center justify-between px-1 animate-in fade-in gap-1">
                        <button
                          onClick={executeAllPendingSubstitutions}
                          className="flex-1 py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded text-[9px] font-black uppercase flex items-center justify-center shadow-md active:scale-95 animate-pulse cursor-pointer relative z-[140]"
                          title={t('confirm')}
                        >
                          <Check size={12} className="stroke-[3]" />
                        </button>
                        <button
                          onClick={() => setPendingSubstitutions([])}
                          className="w-6 py-1 bg-zinc-800 hover:bg-zinc-700 text-zinc-400 hover:text-white rounded text-[9px] font-bold flex items-center justify-center shadow-md active:scale-95 cursor-pointer relative z-[140]"
                          title="Cancelar"
                        >
                          <X size={12} className="stroke-[2]" />
                        </button>
                      </div>
                    ) : (
                      <h3 className="text-[9px] font-black text-zinc-400 uppercase tracking-widest text-center">
                        {t('bench')}
                      </h3>
                    )}
                  </div>
                  <div 
                    className="flex-1 w-full flex flex-col items-center gap-4 sm:gap-5 pt-3 pb-4 px-1 overflow-y-auto overscroll-none overscroll-y-none live-no-bounce no-scrollbar"
                    onDragOver={(e) => {
                      e.preventDefault();
                      e.currentTarget.parentElement?.classList.add('border-white/10', 'bg-white/5');
                    }}
                    onDragLeave={(e) => {
                      e.currentTarget.parentElement?.classList.remove('border-white/10', 'bg-white/5');
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      e.currentTarget.parentElement?.classList.remove('border-white/10', 'bg-white/5');
                      const draggedId = e.dataTransfer.getData('playerId') || e.dataTransfer.getData('text/plain') || e.dataTransfer.getData('text');
                      if (draggedId) {
                        if (matchRemovedPlayerIds.has(draggedId)) {
                          handleAddToMatch(draggedId);
                        } else {
                          handleSwap(draggedId, 'BENCH');
                        }
                      }
                    }}
                  >
                    <AnimatePresence>
                      {(() => {
                        const currentTeamId = match.isMyTeamLocal !== false ? match.teamAId : match.teamBId;
                        const squadPlayers = players.filter(p => p.teamId === currentTeamId && !matchRemovedPlayerIds.has(p.id));
                        // Only outfield players count for rotation traffic light and average time calculations (exclude red-carded players)
                        const outfieldSquadPlayers = squadPlayers.filter(p => {
                          const isOutfield = p.position !== 'GK' && (p.position as string)?.toUpperCase() !== 'PORTERO';
                          const hasRedCard = (match.events || []).some(e => e.type === 'RED_CARD' && e.playerId === p.id) ||
                                             (currentMatchStats[p.id]?.redCards || 0) > 0;
                          return isOutfield && !hasRedCard;
                        });
                        const totalTeamTime = outfieldSquadPlayers.reduce((acc, p) => acc + (currentMatchStats[p.id]?.timePlayed || 0), 0);
                        const teamAvgTime = outfieldSquadPlayers.length > 0 ? totalTeamTime / outfieldSquadPlayers.length : 0;
                        const minRest = effectiveLiveAvatarSettings?.minRestSeconds ?? 90;
                        const fatigueMode = effectiveLiveAvatarSettings?.fatigueMode || 'mixed';
                        const benchRotation = getBenchRotationState(
                          benchPlayers,
                          match.events,
                          currentMatchStats,
                          match.duration,
                          minRest,
                          totalTeamTime > 0 || match.duration > 0,
                          fatigueMode
                        );

                        return benchPlayers.map(player => (
                          <PitchPlayer 
                            key={player.id}
                            id={`player-${player.id}`}
                            player={player}
                            isHome={match.isMyTeamLocal !== false}
                            onSwap={handleSwap}
                            onUncall={handleRemoveFromMatch}
                            isPending={pendingSubstitutions.some(s => s.playerInId === player.id || s.playerOutId === player.id)}
                            isSelected={(selectedPlayerForSwap || selectedPlayerForEvent) === player.id}
                            matchStats={currentMatchStats?.[player.id]}
                            matchEvents={match.events}
                            isOnPitch={false}
                            matchPitchScale={true}
                            avatarSettings={matchEffectiveAvatarSettings}
                            currentMatchTime={match.duration}
                            teamAverageTimePlayed={teamAvgTime}
                            isLeastMinutesOnBench={benchRotation?.proposedGreenIds?.has(player.id) ?? false}
                            isBenchReady={benchRotation?.readyYellowIds?.has(player.id) ?? false}
                            viewingTeamId={match.isMyTeamLocal !== false ? match.teamAId : match.teamBId}
                            isCaptain={effectiveMatchCaptainId === player.id}
                            matchId={match.id}
                            autoRotationHint={autoRotationHints[player.id] || null}
                          />
                        ));
                      })()}
                    </AnimatePresence>
                    {benchPlayers.length === 0 && (
                      <div className="w-full h-full flex items-center justify-center text-zinc-600 text-[10px] font-bold uppercase tracking-widest min-h-[100px] text-center px-1">
                        {t('benchEmpty')}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Pitch and Buttons Area */}
              <div className="flex-1 min-w-0 flex flex-col items-center justify-center">
                <div
                  data-testid={liveViewLayout === 'A' ? 'live-a-pitch-row' : 'live-b-pitch-row'}
                  className={cn(
                    "w-full flex justify-center",
                    liveViewLayout === 'A' ? "flex-row items-stretch max-w-[600px]" : "flex-col items-center"
                  )}
                >
                  {/* Futsal Pitch */}
                  <div className={cn(
                    "flex flex-col items-center min-w-0",
                    liveViewLayout === 'A' ? "flex-1 max-w-[500px] sm:max-w-[540px]" : "w-full max-w-[500px] sm:max-w-[540px]"
                  )}>
                    <div className="w-full flex items-center justify-center relative">
                      <FutsalPitch 
                        homePlayers={liveHomePlayers}
                        allPlayers={players}
                        onSwap={handleSwap}
                        pendingSubstitutions={pendingSubstitutions}
                        onConfirmSubstitutions={executeAllPendingSubstitutions}
                        onCancelSubstitutions={() => setPendingSubstitutions([])}
                        selectedPlayerId={selectedPlayerForSwap || selectedPlayerForEvent}
                        scoreA={match.scoreA}
                        scoreB={match.scoreB}
                        matchStats={currentMatchStats}
                        teamTactics={liveMatchTactics}
                        matchEvents={match.events || []}
                        isHome={match.isMyTeamLocal !== false}
                        swappedSides={match.swappedSides}
                        layout={liveViewLayout}
                        pitchColor={pitchColor}
                        pitchView={pitchView}
                        tacticsPitchView={match.tacticsPitchView}
                        pitchRotation={liveViewLayout === 'B' ? pitchRotationAlternative : pitchRotationDefault}
                        removedPlayers={liveRemovedPlayersArray}
                        avatarSettings={matchEffectiveAvatarSettings}
                        matchAvatarDisplayMode={match.avatarDisplayMode}
                        currentMatchTime={match.duration}
                        teams={teams}
                        playerSlots={pitchPlayerSlots}
                        onAssignToSlot={handleAssignToPitchSlot}
                        onSelectPlayer={setSelectedPlayerForSwap}
                        viewingTeamId={match.isMyTeamLocal !== false ? match.teamAId : match.teamBId}
                        effectiveCaptainId={effectiveMatchCaptainId}
                        matchPlayerNumbers={match.playerNumbers}
                        matchId={match.id}
                        autoRotationHints={autoRotationHints}
                        isTimerRunning={isTimerRunning}
                        showLivePassingBall={showLivePassingBall}
                      />
                    </div>
                  </div>

                  {/* Action / Event Buttons */}
                  <div
                    data-testid={liveViewLayout === 'A' ? 'live-a-event-buttons' : 'live-b-event-buttons'}
                    className={cn(
                      "shrink-0 z-10",
                      liveViewLayout === 'A'
                        ? "relative self-stretch w-11 sm:w-12 md:w-14 ml-2"
                        : "flex flex-row w-full max-w-[500px] sm:max-w-[540px] justify-center overflow-x-auto no-scrollbar mt-2"
                    )}
                  >
                    <div className={cn(
                      "flex items-center justify-center",
                      liveViewLayout === 'A'
                        ? "absolute inset-0 flex-col justify-between gap-1"
                        : "flex-row flex-nowrap gap-1 sm:gap-1.5"
                    )}>
                      <CompactEventButton 
                        label={t('goal')} 
                        icon={Plus} 
                        color="bg-emerald-500" 
                        small={liveViewLayout === 'B'}
                        fitColumn={liveViewLayout === 'A'}
                        onClick={() => {
                          const candidateId = selectedPlayerForSwap || selectedPlayerForEvent;
                          const isValidPlayer = Boolean(candidateId && !candidateId.startsWith('POS_') && players.some(p => p.id === candidateId));
                          if (isValidPlayer && candidateId) {
                            const teamId = resolveMatchTeamId(match, candidateId);
                            setSelectingTeamForGoal(teamId === match.teamBId ? 'B' : 'A');
                            setPendingGoalScorerId(candidateId);
                            setIsAskingForAssist(true);
                            setSelectedPlayerForSwap(null);
                            setSelectedPlayerForEvent(null);
                          } else {
                            setIsSelectingTeamForGoal(true);
                          }
                        }} 
                      />
                      <CompactEventButton 
                        label={t('cards')} 
                        icon={AlertTriangle} 
                        color="bg-yellow-500" 
                        small={liveViewLayout === 'B'}
                        fitColumn={liveViewLayout === 'A'}
                        onClick={() => {
                          setIsCardSelectionOpen(true);
                        }} 
                      />
                      <CompactEventButton 
                        label={t('foul')} 
                        icon={Flag} 
                        color="bg-orange-500" 
                        small={liveViewLayout === 'B'}
                        fitColumn={liveViewLayout === 'A'}
                        onClick={() => {
                          const playerId = selectedPlayerForSwap || selectedPlayerForEvent;
                          if (playerId && !playerId.startsWith('POS_')) {
                            setIsFoulSelectionOpen(true);
                          } else {
                            setIsSelectingTeamForFoul(true);
                          }
                        }} 
                      />
                      {(() => {
                        const currentPeriod = match?.currentPeriod || 1;
                        const hasTeamAUsed = (match?.events || []).some(
                          e => e.type === 'TIMEOUT' && e.period === currentPeriod && (
                            e.teamId === match?.teamAId || (!e.teamId && match?.isMyTeamLocal !== false)
                          )
                        );
                        const hasTeamBUsed = (match?.events || []).some(
                          e => e.type === 'TIMEOUT' && e.period === currentPeriod && (
                            e.teamId === match?.teamBId || (!e.teamId && match?.isMyTeamLocal === false)
                          )
                        );
                        const areAllTimeoutsUsed = hasTeamAUsed && hasTeamBUsed;
                        const isExtraTime = currentPeriod > 2;

                        return (
                          <CompactEventButton 
                            label={isExtraTime ? `${t('timeout')} (${t('notAllowed' as any) || 'No permitido'})` : t('timeout')} 
                            icon={Timer} 
                            color={isExtraTime ? "bg-zinc-800 text-zinc-500 border border-white/5" : "bg-purple-500"} 
                            small={liveViewLayout === 'B'}
                            fitColumn={liveViewLayout === 'A'}
                            disabled={isExtraTime || areAllTimeoutsUsed}
                            onClick={() => setIsSelectingTeamForTimeout(true)} 
                          />
                        );
                      })()}
                      {(() => {
                        const selectedId = selectedPlayerForSwap || selectedPlayerForEvent;
                        const isSelectedValid = Boolean(selectedId && !selectedId.startsWith('POS_'));
                        return (
                          <>
                            <CompactEventButton 
                              label="Capitán" 
                              icon={CaptainBadgeIcon} 
                              color={isSelectedValid ? "bg-zinc-900 border-amber-400 ring-2 ring-amber-400/70" : "bg-zinc-900 border-amber-400/50"} 
                              small={liveViewLayout === 'B'}
                              fitColumn={liveViewLayout === 'A'}
                              onClick={handleCaptainToolbarClick} 
                            />
                            <CompactEventButton 
                              label="Dorsal" 
                              icon={Shirt} 
                              color={isSelectedValid ? "bg-zinc-900 border-sky-400 ring-2 ring-sky-400/70 text-sky-300" : "bg-zinc-900 border-sky-400/50 text-sky-400"} 
                              small={liveViewLayout === 'B'}
                              fitColumn={liveViewLayout === 'A'}
                              onClick={handleDorsalToolbarClick} 
                            />
                          </>
                        );
                      })()}
                    </div>
                  </div>
                </div>

                {pitchBottomBarNode && (
                  <div className={cn(
                    "w-full mt-2",
                    liveViewLayout === 'A' ? "max-w-[600px]" : "max-w-[500px] sm:max-w-[540px]"
                  )}>
                    {pitchBottomBarNode}
                  </div>
                )}
              </div>
            </div>

            {/* Pending Substitutions Lines */}
            {pendingSubstitutions.map((sub, idx) => {
              if (!sub.playerInId || !sub.playerOutId) return null;
              const playerIn = players.find(p => p.id === sub.playerInId);
              const isTeamA = playerIn?.teamId === match.teamAId;
              const color = '#f97316'; // Vibrant orange matching pending rotation indicators
              return (
                <SubstitutionLine 
                  key={`sub-line-${sub.playerInId}-${sub.playerOutId}-${idx}`} 
                  fromId={sub.playerInId} 
                  toId={sub.playerOutId} 
                  teamColor={color} 
                />
              );
            })}

            {/* Unified Bottom Windows-Tabbed Panel for Layout A and B */}
            {liveViewLayout !== 'C' && (() => {
              const effectiveBottomTab: LiveBottomTabId =
                liveViewLayout === 'B' && liveBottomTab === 'bench' ? 'uncalled' : liveBottomTab;

              const bottomTabs: LiveBottomTabItem[] =
                liveViewLayout === 'B'
                  ? [
                      {
                        id: 'uncalled',
                        label: t('uncalledPlayers') || 'Desconvocados',
                        count: uncalledPlayers.length,
                      },
                      {
                        id: 'staff',
                        label: t('technicalTeam') || 'Equipo Técnico',
                        count: technicalTeamMembers.length + rivalTechnicalTeamMembers.length,
                      },
                    ]
                  : [
                      {
                        id: 'bench',
                        label: t('bench') || 'Banquillo',
                        count: benchPlayers.length,
                      },
                      {
                        id: 'uncalled',
                        label: t('uncalledPlayers') || 'Desconvocados',
                        count: uncalledPlayers.length,
                      },
                      {
                        id: 'staff',
                        label: t('technicalTeam') || 'Equipo Técnico',
                        count: technicalTeamMembers.length + rivalTechnicalTeamMembers.length,
                      },
                    ];

              const activeId = selectedPlayerForSwap || selectedPlayerForEvent;
              const isSelectedUncalled = Boolean(activeId && uncalledPlayers.some(p => p.id === activeId));
              const selectedUncallEligibility = activeId && !isSelectedUncalled
                ? canUncallMatchPlayer(match, activeId, currentMatchStats, players)
                : null;
              const canUncallSelected = Boolean(selectedUncallEligibility?.canUncall);
              const isSelectedStaffMember = Boolean(
                selectedPlayerForEvent &&
                (technicalTeamMembers.some(m => m.id === selectedPlayerForEvent) ||
                  rivalTechnicalTeamMembers.some(m => m.id === selectedPlayerForEvent))
              );

              const currentTeamId = match.isMyTeamLocal !== false ? match.teamAId : match.teamBId;
              const rivalTeamId = match.isMyTeamLocal !== false ? match.teamBId : match.teamAId;
              const currentTeamObj = teams.find(tm => tm.id === currentTeamId);
              const rivalTeamObj = teams.find(tm => tm.id === rivalTeamId);

              const headerLeft = (
                <span className="text-[11px] sm:text-xs font-black text-white uppercase tracking-wider truncate">
                  {effectiveBottomTab === 'bench'
                    ? (getTeamFullCategoryName(currentTeamObj) || t('bench'))
                    : effectiveBottomTab === 'uncalled'
                      ? (t('uncalledPlayers') || 'Desconvocados')
                      : (t('technicalTeam') || 'Equipo Técnico')}
                </span>
              );

              const headerRight = (() => {
                if (effectiveBottomTab === 'bench' && pendingSubstitutions.length > 0) {
                  return (
                    <div className="flex items-center gap-1.5 shrink-0 animate-in fade-in">
                      <span className="text-[10px] font-bold text-amber-400 hidden sm:inline">
                        {pendingSubstitutions.length} {pendingSubstitutions.length === 1 ? 'cambio pendiente' : 'cambios pendientes'}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          executeAllPendingSubstitutions();
                        }}
                        className="bg-emerald-600 hover:bg-emerald-500 text-white px-2.5 py-1 rounded-lg flex items-center gap-1 text-[10px] font-black uppercase tracking-wider transition-all shadow-md active:scale-95 animate-pulse cursor-pointer"
                      >
                        <Check size={12} className="stroke-[3]" />
                        <span>{t('confirm')}</span>
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setPendingSubstitutions([]);
                        }}
                        className="bg-zinc-800 hover:bg-zinc-700 text-zinc-400 hover:text-white p-1 rounded-lg transition-colors cursor-pointer"
                        title="Cancelar cambios"
                      >
                        <X size={12} className="stroke-[2.5]" />
                      </button>
                    </div>
                  );
                }

                if (effectiveBottomTab === 'uncalled') {
                  return (
                    <div className="flex items-center gap-2 shrink-0">
                      {isSelectedUncalled && activeId && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleAddToMatch(activeId);
                            setSelectedPlayerForSwap(null);
                            setSelectedPlayerForEvent(null);
                          }}
                          className="flex items-center gap-1.5 p-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg font-bold text-[10px] sm:text-xs shadow-md border border-emerald-400/40 animate-pulse transition-all cursor-pointer"
                          title={`Añadir a ${players.find(p => p.id === activeId)?.name?.split(' ')[0] || 'jugador'} al banquillo`}
                          aria-label={`Añadir a ${players.find(p => p.id === activeId)?.name?.split(' ')[0] || 'jugador'} al banquillo`}
                        >
                          <UserPlus size={14} className="stroke-[2.5]" />
                        </button>
                      )}
                      {activeId && canUncallSelected && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleRemoveFromMatch(activeId);
                            setSelectedPlayerForSwap(null);
                            setSelectedPlayerForEvent(null);
                          }}
                          className="flex items-center gap-1.5 px-2.5 py-1 bg-red-600 hover:bg-red-500 text-white rounded-lg font-bold text-[10px] sm:text-xs shadow-md border border-red-400/40 animate-pulse transition-all cursor-pointer"
                          title="Desconvocar jugador seleccionado"
                        >
                          <UserMinus size={13} className="stroke-[2.5]" />
                          <span>
                            Desconvocar {players.find(p => p.id === activeId)?.name?.split(' ')[0] || 'jugador'}
                          </span>
                        </button>
                      )}
                      {activeId && !isSelectedUncalled && !canUncallSelected && selectedUncallEligibility && (selectedUncallEligibility.reason === 'on_pitch' || selectedUncallEligibility.reason === 'already_entered') && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleRemoveFromMatch(activeId);
                          }}
                          className="flex items-center gap-1 px-2 py-1 bg-zinc-800/90 text-zinc-400 hover:text-zinc-300 rounded-lg font-bold text-[10px] sm:text-xs border border-white/10 opacity-80 cursor-not-allowed transition-colors"
                          title={
                            selectedUncallEligibility.reason === 'on_pitch'
                              ? 'Para desconvocar, el jugador debe estar en el banquillo'
                              : 'No se puede desconvocar: el jugador ya ha entrado a pista'
                          }
                        >
                          <Lock size={11} className="text-zinc-500 shrink-0" />
                          <span>
                            {selectedUncallEligibility.reason === 'on_pitch' ? 'En pista' : 'Ya entró'}
                          </span>
                        </button>
                      )}
                    </div>
                  );
                }

                if (effectiveBottomTab === 'staff' && isSelectedStaffMember) {
                  return (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedPlayerForEvent(null);
                      }}
                      className="flex items-center gap-1.5 px-2.5 py-1 bg-purple-600 hover:bg-purple-500 text-white rounded-lg font-bold text-[10px] sm:text-xs shadow-md border border-purple-400/40 animate-pulse transition-all cursor-pointer"
                      title="Deseleccionar miembro del cuerpo técnico"
                    >
                      <span>Deseleccionar</span>
                    </button>
                  );
                }

                return undefined;
              })();

              const panelClassName = cn(
                effectiveBottomTab === 'bench' && isSelectedUncalled && 'border-emerald-400/70 bg-emerald-950/15 cursor-pointer',
                effectiveBottomTab === 'uncalled' && canUncallSelected && 'border-amber-400/70 bg-amber-950/15 shadow-[0_0_15px_rgba(245,158,11,0.12)]'
              );

              return (
                <LiveBottomWindowsTabs
                  className={liveViewLayout === 'B' ? 'mt-3' : 'mt-5'}
                  tabs={bottomTabs}
                  activeTab={effectiveBottomTab}
                  onSelectTab={setLiveBottomTab}
                  headerLeft={headerLeft}
                  headerRight={headerRight}
                  panelClassName={panelClassName}
                  contentClassName="px-3 pt-[14px] pb-[20px] min-h-[120px] max-h-[420px] overflow-y-auto overscroll-none overscroll-y-none live-no-bounce custom-scrollbar"
                  onPanelClick={() => {
                    if (effectiveBottomTab === 'bench' && activeId && isSelectedUncalled) {
                      handleAddToMatch(activeId);
                      setSelectedPlayerForSwap(null);
                      setSelectedPlayerForEvent(null);
                    } else if (effectiveBottomTab === 'uncalled' && activeId && canUncallSelected) {
                      handleRemoveFromMatch(activeId);
                      setSelectedPlayerForSwap(null);
                      setSelectedPlayerForEvent(null);
                    }
                  }}
                  onPanelDragOver={(e) => {
                    if (effectiveBottomTab === 'bench' || effectiveBottomTab === 'uncalled') {
                      e.preventDefault();
                    }
                  }}
                  onPanelDrop={(e) => {
                    if (effectiveBottomTab === 'bench') {
                      e.preventDefault();
                      const draggedId = e.dataTransfer.getData('playerId') || e.dataTransfer.getData('text/plain') || e.dataTransfer.getData('text');
                      if (draggedId) {
                        if (matchRemovedPlayerIds.has(draggedId)) {
                          handleAddToMatch(draggedId);
                        } else {
                          handleSwap(draggedId, 'BENCH');
                        }
                      }
                    } else if (effectiveBottomTab === 'uncalled') {
                      e.preventDefault();
                      const draggedId = e.dataTransfer.getData('playerId') || e.dataTransfer.getData('text/plain') || e.dataTransfer.getData('text');
                      if (draggedId) {
                        const dropEligibility = canUncallMatchPlayer(match, draggedId, currentMatchStats, players);
                        handleRemoveFromMatch(draggedId);
                        if (dropEligibility.canUncall) {
                          if (selectedPlayerForSwap === draggedId) setSelectedPlayerForSwap(null);
                          if (selectedPlayerForEvent === draggedId) setSelectedPlayerForEvent(null);
                        }
                      }
                    }
                  }}
                >
                  {effectiveBottomTab === 'bench' && (
                    <div className="grid grid-cols-4 gap-x-2 gap-y-[32px] sm:gap-x-4 sm:gap-y-[34px] md:gap-x-6 justify-items-center items-center">
                      {(() => {
                        const squadPlayers = players.filter(p => p.teamId === currentTeamId && !matchRemovedPlayerIds.has(p.id));
                        const outfieldSquadPlayers = squadPlayers.filter(p => {
                          const isOutfield = p.position !== 'GK' && (p.position as string)?.toUpperCase() !== 'PORTERO';
                          const hasRedCard = (match.events || []).some(e => e.type === 'RED_CARD' && e.playerId === p.id) ||
                                             (currentMatchStats[p.id]?.redCards || 0) > 0;
                          return isOutfield && !hasRedCard;
                        });
                        const totalTeamTime = outfieldSquadPlayers.reduce((acc, p) => acc + (currentMatchStats[p.id]?.timePlayed || 0), 0);
                        const teamAvgTime = outfieldSquadPlayers.length > 0 ? totalTeamTime / outfieldSquadPlayers.length : 0;
                        const minRest = effectiveLiveAvatarSettings?.minRestSeconds ?? 90;
                        const fatigueMode = effectiveLiveAvatarSettings?.fatigueMode || 'mixed';
                        const benchRotation = getBenchRotationState(
                          benchPlayers,
                          match.events,
                          currentMatchStats,
                          match.duration,
                          minRest,
                          totalTeamTime > 0 || match.duration > 0,
                          fatigueMode
                        );

                        return benchPlayers.map(player => (
                          <div key={player.id} className="w-full flex justify-center items-center">
                            <PitchPlayer
                              id={`player-${player.id}`}
                              player={player}
                              isHome={match.isMyTeamLocal !== false}
                              onSwap={handleSwap}
                              onUncall={handleRemoveFromMatch}
                              isPending={pendingSubstitutions.some(s => s.playerInId === player.id || s.playerOutId === player.id)}
                              isSelected={(selectedPlayerForSwap || selectedPlayerForEvent) === player.id}
                              matchStats={currentMatchStats?.[player.id]}
                              matchEvents={match.events}
                              isOnPitch={false}
                              avatarSettings={matchEffectiveAvatarSettings}
                              currentMatchTime={match.duration}
                              teamAverageTimePlayed={teamAvgTime}
                              isLeastMinutesOnBench={benchRotation?.proposedGreenIds?.has(player.id) ?? false}
                              isBenchReady={benchRotation?.readyYellowIds?.has(player.id) ?? false}
                              viewingTeamId={currentTeamId}
                              isCaptain={effectiveMatchCaptainId === player.id}
                              matchId={match.id}
                              autoRotationHint={autoRotationHints[player.id] || null}
                            />
                          </div>
                        ));
                      })()}
                      {benchPlayers.length === 0 && (
                        <div className="col-span-4 w-full flex items-center justify-center text-zinc-500 text-xs font-bold uppercase tracking-widest min-h-[100px]">
                          {t('benchEmpty')}
                        </div>
                      )}
                    </div>
                  )}

                  {effectiveBottomTab === 'uncalled' && (
                    <div>
                      {uncalledPlayers.length > 0 ? (
                        <div className="grid grid-cols-4 sm:grid-cols-5 md:grid-cols-6 lg:grid-cols-8 gap-x-3 gap-y-6 sm:gap-y-7 py-2 place-items-center">
                          {uncalledPlayers.map((player) => (
                            <div
                              key={`uncalled-tab-${player.id}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                handleAddToMatch(player.id);
                              }}
                              className="flex flex-col items-center cursor-pointer transition-transform active:scale-95"
                              title={`Clic para convocar a ${player.name}`}
                            >
                              <PitchPlayer
                                id={`uncalled-tab-${player.id}`}
                                player={player}
                                isHome={match.isMyTeamLocal !== false}
                                onSwap={() => handleAddToMatch(player.id)}
                                isOnPitch={false}
                                forceFullScale={true}
                                avatarSettings={matchLiveAvatarSettings}
                                currentMatchTime={match.duration || 0}
                                disableStatusTrafficLight={true}
                                isUncalled={true}
                                isCaptain={effectiveMatchCaptainId === player.id}
                              />
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="py-6 text-center text-zinc-500 text-xs font-medium italic">
                          No hay jugadores desconvocados
                        </div>
                      )}
                    </div>
                  )}

                  {effectiveBottomTab === 'staff' && (
                    <div className="space-y-4">
                      {/* Local Staff */}
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-2 pb-1 border-b border-white/5">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <div className="w-2 h-2 rounded-full bg-emerald-500 shrink-0 shadow-[0_0_6px_rgba(16,185,129,0.6)]" />
                            <span className="text-xs font-black text-white uppercase tracking-wider truncate">
                              {currentTeamObj?.name || t('myTeam')}
                            </span>
                          </div>
                          <span className="text-[10px] font-bold text-zinc-500 shrink-0 tabular-nums">
                            ({technicalTeamMembers.length})
                          </span>
                        </div>
                        <div className="grid grid-cols-4 gap-2 sm:gap-3 place-items-center">
                          {technicalTeamMembers.map((member, idx) => {
                            const memberEvents = match?.events.filter(e => e.technicalMemberId === member.id || e.playerId === member.id) || [];
                            const yellowCards = memberEvents.filter(e => e.type === 'YELLOW_CARD').length;
                            const redCards = memberEvents.filter(e => e.type === 'RED_CARD').length;
                            const isSelected = selectedPlayerForEvent === member.id;
                            return (
                              <button
                                key={`TECH_TAB_${member.id || idx}`}
                                type="button"
                                onClick={() => setSelectedPlayerForEvent(isSelected ? null : member.id)}
                                className={cn(
                                  "flex flex-col items-center gap-1 p-1 rounded-xl transition-all w-full max-w-[85px] active:scale-95 group cursor-pointer",
                                  isSelected ? "bg-emerald-500/20 ring-2 ring-emerald-500/80" : "hover:bg-white/5"
                                )}
                                title={`${member.name} (${member.role})`}
                              >
                                <div className="relative">
                                  <div className={cn(
                                    "w-11 h-11 rounded-full bg-zinc-800 flex items-center justify-center overflow-hidden border-2 shadow-md transition-all",
                                    isSelected ? "border-emerald-500 shadow-[0_0_15px_rgba(16,185,129,0.7)] scale-105" : "border-zinc-700/80 group-hover:border-zinc-500"
                                  )}>
                                    {member.photoUrl ? (
                                      <img src={member.photoUrl} alt={member.name} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                                    ) : (
                                      <Users className="w-5 h-5 text-zinc-400" />
                                    )}
                                  </div>
                                  {(yellowCards > 0 || redCards > 0) && (
                                    <div className="absolute -top-1 left-1/2 -translate-x-1/2 flex flex-row gap-0.5 z-30 pointer-events-none">
                                      {Array.from({ length: Math.min(yellowCards, 2) }).map((_, i) => (
                                        <div key={`y-${member.id}-${i}`} className="w-2.5 h-3.5 bg-yellow-400 rounded-sm border border-black/30 shadow-sm" />
                                      ))}
                                      {Array.from({ length: Math.min(redCards, 1) }).map((_, i) => (
                                        <div key={`r-${member.id}-${i}`} className="w-2.5 h-3.5 bg-red-500 rounded-sm border border-black/30 shadow-sm" />
                                      ))}
                                    </div>
                                  )}
                                </div>
                                <span className="text-[9px] font-bold text-center truncate w-full text-zinc-200 leading-tight">
                                  {member.name.split(' ')[0]}
                                </span>
                                <span className="text-[7px] text-zinc-500 uppercase font-semibold truncate w-full text-center leading-none">
                                  {member.role}
                                </span>
                              </button>
                            );
                          })}
                          {technicalTeamMembers.length === 0 && (
                            <div className="col-span-4 w-full flex items-center justify-center text-zinc-600 text-[10px] font-bold uppercase tracking-widest py-2 italic text-center">
                              {t('coachingStaff') || 'Sin cuerpo técnico'}
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Rival Staff */}
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-2 pb-1 border-b border-white/5">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <div className="w-2 h-2 rounded-full bg-red-500 shrink-0 shadow-[0_0_6px_rgba(239,68,68,0.6)]" />
                            <span className="text-xs font-black text-white uppercase tracking-wider truncate">
                              {rivalTeamObj?.name || t('rivalTeam')}
                            </span>
                          </div>
                          <span className="text-[10px] font-bold text-zinc-500 shrink-0 tabular-nums">
                            ({rivalTechnicalTeamMembers.length})
                          </span>
                        </div>
                        <div className="grid grid-cols-4 gap-2 sm:gap-3 place-items-center">
                          {rivalTechnicalTeamMembers.map((member, idx) => {
                            const memberEvents = match?.events.filter(e => e.technicalMemberId === member.id || e.playerId === member.id) || [];
                            const yellowCards = memberEvents.filter(e => e.type === 'YELLOW_CARD').length;
                            const redCards = memberEvents.filter(e => e.type === 'RED_CARD').length;
                            const isSelected = selectedPlayerForEvent === member.id;
                            return (
                              <button
                                key={`TECH_TAB_RIVAL_${member.id || idx}`}
                                type="button"
                                onClick={() => setSelectedPlayerForEvent(isSelected ? null : member.id)}
                                className={cn(
                                  "flex flex-col items-center gap-1 p-1 rounded-xl transition-all w-full max-w-[85px] active:scale-95 group cursor-pointer",
                                  isSelected ? "bg-red-500/20 ring-2 ring-red-500/80" : "hover:bg-white/5"
                                )}
                                title={`${member.name} (${member.role})`}
                              >
                                <div className="relative">
                                  <div className={cn(
                                    "w-11 h-11 rounded-full bg-zinc-800 flex items-center justify-center overflow-hidden border-2 shadow-md transition-all",
                                    isSelected ? "border-red-500 shadow-[0_0_15px_rgba(239,68,68,0.7)] scale-105" : "border-red-500/30 group-hover:border-red-400"
                                  )}>
                                    {member.photoUrl ? (
                                      <img src={member.photoUrl} alt={member.name} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                                    ) : (
                                      <Users className="w-5 h-5 text-red-400/80" />
                                    )}
                                  </div>
                                  {(yellowCards > 0 || redCards > 0) && (
                                    <div className="absolute -top-1 left-1/2 -translate-x-1/2 flex flex-row gap-0.5 z-30 pointer-events-none">
                                      {Array.from({ length: Math.min(yellowCards, 2) }).map((_, i) => (
                                        <div key={`y-riv-${member.id}-${i}`} className="w-2.5 h-3.5 bg-yellow-400 rounded-sm border border-black/30 shadow-sm" />
                                      ))}
                                      {Array.from({ length: Math.min(redCards, 1) }).map((_, i) => (
                                        <div key={`r-riv-${member.id}-${i}`} className="w-2.5 h-3.5 bg-red-500 rounded-sm border border-black/30 shadow-sm" />
                                      ))}
                                    </div>
                                  )}
                                </div>
                                <span className="text-[9px] font-bold text-center truncate w-full text-zinc-200 leading-tight">
                                  {member.name.split(' ')[0]}
                                </span>
                                <span className="text-[7px] text-zinc-500 uppercase font-semibold truncate w-full text-center leading-none">
                                  {member.role}
                                </span>
                              </button>
                            );
                          })}
                          {rivalTechnicalTeamMembers.length === 0 && (
                            <div className="col-span-4 w-full flex items-center justify-center text-zinc-600 text-[10px] font-bold uppercase tracking-widest py-2 italic text-center">
                              {t('noStaffRegistered') || 'Sin cuerpo técnico'}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  )}
                </LiveBottomWindowsTabs>
              );
            })()}

        {matchActionButtonsNode}
          </div>
        )}
      </>
    );
  })()}

              {/* Selected Player for Event Indicator */}
              <AnimatePresence>
                {selectedPlayerForEvent && (
                  <motion.div 
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 10 }}
                    className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 bg-emerald-500 border border-emerald-400 text-black rounded-2xl p-4 flex items-center gap-4 shadow-2xl min-w-[300px]"
                  >
                    {(() => {
                      const player = players.find(p => p.id === selectedPlayerForEvent);
                      const technicalMember = teams.flatMap(t => t.technicalTeam || []).find(m => m.id === selectedPlayerForEvent);
                      const entity = player || technicalMember;
                      
                      return (
                        <>
                          <div className="w-10 h-10 rounded-full border-2 border-black/20 overflow-hidden bg-black/10 flex items-center justify-center">
                            {entity?.photoUrl ? (
                              <img src={entity.photoUrl} alt={entity.name} className="w-full h-full object-cover pointer-events-none" referrerPolicy="no-referrer" />
                            ) : (
                              <Users className="w-6 h-6 text-black/40" />
                            )}
                          </div>
                          <div className="flex flex-col flex-1">
                            <span className="text-sm font-black uppercase tracking-tight">{entity?.name}</span>
                            <span className="text-[10px] font-bold opacity-70">
                              {player ? `#${player.number} • ${t(normalizePlayerPosition(player.position).toLowerCase() as any)}` : technicalMember?.role}
                            </span>
                          </div>
                        </>
                      );
                    })()}
                    <button onClick={() => setSelectedPlayerForEvent(null)} className="p-2 hover:bg-black/10 rounded-full transition-colors">
                      <X size={20} />
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
      <AnimatePresence>
        {isSelectingTeamForFoul && (
          <div className="fixed inset-0 z-[300] flex items-center justify-center p-4 bg-black/90 backdrop-blur-md">
            <motion.div 
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="bg-zinc-900 border border-white/10 rounded-3xl p-6 max-w-sm w-full"
            >
              <div className="flex justify-between items-center mb-6">
                <h2 className="text-xl font-black">{t('whoFouled')}</h2>
                <button onClick={() => setIsSelectingTeamForFoul(false)} className="text-zinc-500 hover:text-white">
                  <X className="w-6 h-6" />
                </button>
              </div>
              <div className="grid grid-cols-1 gap-4">
                <button
                  onClick={() => {
                    setSelectingTeamForFoul('A');
                    setIsSelectingTeamForFoul(false);
                    setIsFoulSelectionOpen(true);
                  }}
                  className="flex items-center gap-4 p-4 bg-zinc-800/50 hover:bg-orange-500/20 border border-white/5 hover:border-orange-500/30 rounded-2xl transition-all group"
                >
                  <div className="w-14 h-14 flex items-center justify-center shrink-0">
                    {teams.find(t => t.id === match?.teamAId)?.logoUrl ? (
                      <img src={teams.find(t => t.id === match?.teamAId)?.logoUrl} className="w-full h-full object-contain drop-shadow-md" referrerPolicy="no-referrer" />
                    ) : (
                      <Shield className="w-8 h-8 text-zinc-500" />
                    )}
                  </div>
                  <div className="flex flex-col items-start">
                    <span className="text-sm font-bold">{teams.find(t => t.id === match?.teamAId)?.name || t('local')}</span>
                    <span className="text-[10px] text-zinc-500 uppercase font-black tracking-widest">{t('local')}</span>
                  </div>
                </button>

                <button
                  onClick={() => {
                    setSelectingTeamForFoul('B');
                    setIsSelectingTeamForFoul(false);
                    setIsFoulSelectionOpen(true);
                  }}
                  className="flex items-center gap-4 p-4 bg-zinc-800/50 hover:bg-orange-500/20 border border-white/5 hover:border-orange-500/30 rounded-2xl transition-all group"
                >
                  <div className="w-14 h-14 flex items-center justify-center shrink-0">
                    {teams.find(t => t.id === match?.teamBId)?.logoUrl ? (
                      <img src={teams.find(t => t.id === match?.teamBId)?.logoUrl} className="w-full h-full object-contain drop-shadow-md" referrerPolicy="no-referrer" />
                    ) : (
                      <Shield className="w-8 h-8 text-zinc-500" />
                    )}
                  </div>
                  <div className="flex flex-col items-start">
                    <span className="text-sm font-bold">{teams.find(t => t.id === match?.teamBId)?.name || t('rival')}</span>
                    <span className="text-[10px] text-zinc-500 uppercase font-black tracking-widest">{t('rival')}</span>
                  </div>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {isFoulSelectionOpen && (
        <Suspense fallback={null}>
          <FoulTypeModal
            isOpen={isFoulSelectionOpen}
            onClose={() => {
              setIsFoulSelectionOpen(false);
              setSelectingTeamForFoul(null);
            }}
            match={match}
            selectedPlayer={players.find(p => p.id === (selectedPlayerForSwap || selectedPlayerForEvent)) || null}
            selectedTeam={(() => {
              const pId = selectedPlayerForSwap || selectedPlayerForEvent;
              if (pId && !pId.startsWith('POS_') && match) {
                const resolvedId = resolveMatchTeamId(match, pId) || players.find(p => p.id === pId)?.teamId;
                if (resolvedId) return teams.find(tm => tm.id === resolvedId) || null;
              }
              if (selectingTeamForFoul === 'A') return teams.find(tm => tm.id === match?.teamAId) || null;
              if (selectingTeamForFoul === 'B') return teams.find(tm => tm.id === match?.teamBId) || null;
              return null;
            })()}
            t={t}
            onSelectFoulType={(foulType) => {
              const playerId = selectedPlayerForSwap || selectedPlayerForEvent;
              const hasValidPlayer = Boolean(playerId && !playerId.startsWith('POS_'));
              const resolvedFromTech = hasValidPlayer
                ? teams.find(tm => tm.technicalTeam?.some(m => m.id === playerId))?.id
                : undefined;
              const teamId = hasValidPlayer && match
                ? (resolveMatchTeamId(match, playerId!) || players.find(p => p.id === playerId)?.teamId || resolvedFromTech)
                : (selectingTeamForFoul === 'A' ? match?.teamAId : match?.teamBId);
              
              if (foulType === t('foulDoublePen') || foulType === t('foulPenalty') || foulType === 'Doble Penalti' || foulType === 'Penalti') {
                setPendingPenaltyType((foulType === t('foulDoublePen') || foulType === 'Doble Penalti') ? 'DOUBLE_PENALTY' : 'PENALTY');
                // El penalti es para el equipo contrario al que cometió la falta
                const receivingTeamId = teamId === match?.teamAId ? match?.teamBId : match?.teamAId;
                const receivingSide: 'A' | 'B' = receivingTeamId === match?.teamAId ? 'A' : 'B';
                setPendingPenaltyTeam(receivingSide);
                
                const { allCandidates } = getPenaltyShooterCandidates(match, receivingSide, players, teams);
                if (allCandidates.length > 0) {
                  setIsSelectingPenaltyShooter(true);
                } else {
                  setIsAskingForPenaltyGoal(true);
                }
                
                // Registrar la falta
                if (hasValidPlayer) {
                  addEvent('FOUL', playerId!, undefined, teamId, foulType);
                  setSelectedPlayerForSwap(null);
                  setSelectedPlayerForEvent(null);
                  setSelectingTeamForFoul(null);
                } else if (selectingTeamForFoul) {
                  addEvent('FOUL', undefined, undefined, teamId, foulType);
                  setSelectingTeamForFoul(null);
                }
              } else {
                // Regular foul flow
                if (hasValidPlayer) {
                  addEvent('FOUL', playerId!, undefined, teamId, foulType);
                  setSelectedPlayerForSwap(null);
                  setSelectedPlayerForEvent(null);
                  setSelectingTeamForFoul(null);
                } else if (selectingTeamForFoul) {
                  addEvent('FOUL', undefined, undefined, teamId, foulType);
                  setSelectingTeamForFoul(null);
                }
              }
              setIsFoulSelectionOpen(false);
            }}
          />
        </Suspense>
      )}

      <AnimatePresence>
        {isCardSelectionOpen && (
          <motion.div 
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.98 }}
            transition={{ duration: 0.15 }}
            className="fixed inset-0 z-[800] w-full h-[100dvh] bg-zinc-950 text-white flex flex-col overflow-hidden select-none"
          >
            {/* Header Fullscreen */}
            <div className="bg-zinc-900/90 border-b border-white/10 px-4 sm:px-6 py-3.5 flex items-center justify-between shrink-0 backdrop-blur-md">
              <div className="flex items-center gap-3">
                <div className={cn(
                  "w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 border transition-all",
                  selectedCardType === 'YELLOW_CARD' 
                    ? "bg-yellow-500/20 border-yellow-500/50 text-yellow-400 shadow-lg shadow-yellow-500/20" 
                    : "bg-red-500/20 border-red-500/50 text-red-400 shadow-lg shadow-red-500/20"
                )}>
                  <div className={cn(
                    "w-4 h-6 rounded-xs shadow-md",
                    selectedCardType === 'YELLOW_CARD' ? "bg-yellow-400" : "bg-red-500"
                  )} />
                </div>
                <div>
                  <h2 className="text-lg sm:text-xl font-black text-white uppercase tracking-tight">
                    {t('cards')}
                  </h2>
                  <p className="text-zinc-400 text-xs mt-0.5">
                    {selectedCardType === 'YELLOW_CARD' ? t('yellowCard') : t('redCard')} — {t('whoPerformedAction')}?
                  </p>
                </div>
              </div>

              <button 
                onClick={() => {
                  setIsCardSelectionOpen(false);
                  setSelectedPlayerForSwap(null);
                  setSelectedPlayerForEvent(null);
                }} 
                className="p-2 sm:p-2.5 hover:bg-white/10 active:scale-95 rounded-2xl text-zinc-400 hover:text-white transition-all cursor-pointer border border-white/5"
                title="Cerrar"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            {/* Top Controls Bar (Yellow / Red selector + Tabs) */}
            <div className="border-b border-white/5 bg-zinc-900/40 px-4 sm:px-6 py-3 shrink-0">
              <div className="max-w-4xl mx-auto w-full flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
                {/* Card Type Selector (Yellow / Red) */}
                <div className="grid grid-cols-2 gap-2 sm:w-80 shrink-0">
                  <button
                    type="button"
                    onClick={() => setSelectedCardType('YELLOW_CARD')}
                    className={cn(
                      "flex items-center justify-center gap-2 py-2 px-3 rounded-xl border transition-all cursor-pointer",
                      selectedCardType === 'YELLOW_CARD'
                        ? "bg-yellow-500/20 border-yellow-500 text-yellow-400 shadow-md shadow-yellow-500/10 font-black ring-1 ring-yellow-500/40"
                        : "bg-zinc-800/60 border-white/5 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800 font-bold"
                    )}
                  >
                    <div className="w-3.5 h-5 bg-yellow-400 rounded-xs shadow-xs" />
                    <span className="text-xs sm:text-sm">{t('yellowCard')}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSelectedCardType('RED_CARD')}
                    className={cn(
                      "flex items-center justify-center gap-2 py-2 px-3 rounded-xl border transition-all cursor-pointer",
                      selectedCardType === 'RED_CARD'
                        ? "bg-red-500/20 border-red-500 text-red-400 shadow-md shadow-red-500/10 font-black ring-1 ring-red-500/40"
                        : "bg-zinc-800/60 border-white/5 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800 font-bold"
                    )}
                  >
                    <div className="w-3.5 h-5 bg-red-500 rounded-xs shadow-xs" />
                    <span className="text-xs sm:text-sm">{t('redCard')}</span>
                  </button>
                </div>

                {/* Navigation Tabs (Players / Staff / Rival) */}
                <div className="flex gap-1.5 p-1 bg-zinc-800/60 rounded-xl flex-1 max-w-md border border-white/5">
                  <button
                    onClick={() => setCardModalTab('PLAYERS')}
                    className={cn(
                      "flex-1 py-1.5 sm:py-2 text-xs sm:text-sm font-bold rounded-lg transition-all cursor-pointer text-center",
                      cardModalTab === 'PLAYERS' ? "bg-zinc-700 text-white shadow" : "text-zinc-400 hover:text-white"
                    )}
                  >
                    {t('players')}
                  </button>
                  <button
                    onClick={() => setCardModalTab('STAFF')}
                    className={cn(
                      "flex-1 py-1.5 sm:py-2 text-xs sm:text-sm font-bold rounded-lg transition-all cursor-pointer text-center",
                      cardModalTab === 'STAFF' ? "bg-zinc-700 text-white shadow" : "text-zinc-400 hover:text-white"
                    )}
                  >
                    {t('technicalTeam' as any)}
                  </button>
                  <button
                    onClick={() => setCardModalTab('RIVAL')}
                    className={cn(
                      "flex-1 py-1.5 sm:py-2 text-xs sm:text-sm font-bold rounded-lg transition-all cursor-pointer text-center",
                      cardModalTab === 'RIVAL' ? "bg-zinc-700 text-white shadow" : "text-zinc-400 hover:text-white"
                    )}
                  >
                    {t('rivalTeam')}
                  </button>
                </div>
              </div>
            </div>

            {/* Content Area Fullscreen Scrollable */}
            <div className="flex-1 overflow-y-auto px-4 sm:px-6 md:px-8 py-6 custom-scrollbar">
              <div className="max-w-5xl mx-auto w-full">
                {match && cardModalTab === 'PLAYERS' && (() => {
                  const localTeamId = match.isMyTeamLocal !== false ? match.teamAId : match.teamBId;
                  const localPlayers = players.filter(p => p.teamId === localTeamId && !matchRemovedPlayerIds.has(p.id));

                  if (localPlayers.length === 0) {
                    return (
                      <div className="bg-white/5 rounded-2xl p-8 text-center border border-white/10 max-w-md mx-auto my-12">
                        <p className="text-zinc-400 text-sm font-medium">No hay jugadores convocados</p>
                      </div>
                    );
                  }

                  return (
                    <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-7 justify-items-center gap-x-6 sm:gap-x-8 md:gap-x-10 gap-y-8 sm:gap-y-10 w-full py-4">
                      {localPlayers.map(player => (
                        <div
                          key={player.id}
                          onClick={() => {
                            addEvent(selectedCardType, player.id);
                            setSelectedPlayerForSwap(null);
                            setSelectedPlayerForEvent(null);
                            setIsCardSelectionOpen(false);
                          }}
                          className="transform transition-transform hover:scale-110 active:scale-95 cursor-pointer rounded-full p-1"
                        >
                          <div className="pointer-events-none">
                            <PitchPlayer
                              player={player}
                              isHome={match ? match.isMyTeamLocal !== false : true}
                              onSwap={() => {}}
                              matchStats={currentMatchStats?.[player.id]}
                              matchEvents={match?.events || []}
                              isOnPitch={false}
                              avatarSettings={matchLiveAvatarSettings}
                              currentMatchTime={match?.duration}
                              disableStatusTrafficLight={true}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  );
                })()}

                {match && cardModalTab === 'STAFF' && (() => {
                  const localTeamId = match.isMyTeamLocal !== false ? match.teamAId : match.teamBId;
                  const staff = technicalTeamMembers;

                  if (staff.length === 0) {
                    return (
                      <div className="bg-white/5 rounded-2xl p-8 text-center border border-white/10 max-w-md mx-auto my-12">
                        <p className="text-zinc-400 text-sm font-medium">No hay cuerpo técnico convocado para este partido.</p>
                      </div>
                    );
                  }

                  return (
                    <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-7 justify-items-center gap-x-6 sm:gap-x-8 md:gap-x-10 gap-y-8 sm:gap-y-10 w-full py-4">
                      {staff.map((member, idx) => {
                        const memberEvents = match?.events.filter(e => e.technicalMemberId === member.id) || [];
                        const yCards = memberEvents.filter(e => e.type === 'YELLOW_CARD').length;
                        const rCards = memberEvents.filter(e => e.type === 'RED_CARD').length;

                        return (
                          <div
                            key={`TECH_CARD_SEL_${member.id || idx}`}
                            onClick={() => {
                              addEvent(selectedCardType, undefined, undefined, localTeamId, undefined, member.id);
                              setSelectedPlayerForSwap(null);
                              setSelectedPlayerForEvent(null);
                              setIsCardSelectionOpen(false);
                            }}
                            className="transform transition-transform hover:scale-110 active:scale-95 cursor-pointer rounded-full p-1 flex flex-col items-center group max-w-[95px]"
                          >
                            <div className="relative">
                              <div className="w-12 h-12 sm:w-13 sm:h-13 rounded-full bg-zinc-800 flex items-center justify-center overflow-hidden border-2 border-zinc-600 shadow-lg group-hover:border-emerald-400 transition-all">
                                {member.photoUrl ? (
                                  <img src={member.photoUrl} alt={member.name} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                                ) : (
                                  <span className="font-black text-xl text-zinc-300 uppercase">{member.name.charAt(0)}</span>
                                )}
                              </div>
                              {(yCards > 0 || rCards > 0) && (
                                <div className="absolute -top-1.5 right-0 flex gap-0.5 z-30 pointer-events-none">
                                  {Array.from({ length: Math.min(yCards, 2) }).map((_, i) => (
                                    <div key={`y-st-${member.id}-${i}`} className="w-2.5 h-3.5 bg-yellow-400 rounded-sm border border-black/20 shadow-sm" />
                                  ))}
                                  {Array.from({ length: Math.min(rCards, 1) }).map((_, i) => (
                                    <div key={`r-st-${member.id}-${i}`} className="w-2.5 h-3.5 bg-red-500 rounded-sm border border-black/20 shadow-sm" />
                                  ))}
                                </div>
                              )}
                            </div>
                            <span className="text-[11px] font-bold text-center leading-tight truncate w-full mt-1.5 text-white">
                              {member.name.split(' ')[0]}
                            </span>
                            <span className="text-[8px] text-zinc-400 uppercase truncate w-full text-center px-1 bg-white/5 rounded-full mt-0.5">
                              {member.role || 'Staff'}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  );
                })()}

                {match && cardModalTab === 'RIVAL' && (() => {
                  const rivalTeamId = match.isMyTeamLocal !== false ? match.teamBId : match.teamAId;
                  const rivalPlayers = players.filter(p => p.teamId === rivalTeamId && p.status !== 'dropped' && !matchRemovedPlayerIds.has(p.id));
                  const rivalStaff = rivalTechnicalTeamMembers;

                  return (
                    <div className="space-y-6 py-2">
                      <div className="max-w-xl mx-auto">
                        <button
                          onClick={() => {
                            addEvent(selectedCardType, 'RIVAL_TEAM', undefined, rivalTeamId);
                            setSelectedPlayerForSwap(null);
                            setSelectedPlayerForEvent(null);
                            setIsCardSelectionOpen(false);
                          }}
                          className="flex items-center justify-between p-4 bg-red-500/10 border border-red-500/30 rounded-2xl hover:bg-red-500/20 active:scale-[0.99] transition-all group w-full cursor-pointer shadow-lg shadow-red-950/20"
                        >
                          <div className="flex items-center gap-3.5">
                            <div className="w-12 h-12 rounded-2xl bg-red-500/20 border border-red-500/30 flex items-center justify-center shrink-0">
                              <Flag className="w-6 h-6 text-red-500" />
                            </div>
                            <div className="text-left">
                              <p className="font-bold text-base text-white md:group-hover:text-red-400 transition-colors">
                                {t('rivalTeam')} (General / Banquillo)
                              </p>
                              <p className="text-xs text-zinc-400 uppercase font-bold tracking-wider mt-0.5">
                                {match.isMyTeamLocal !== false ? teams.find(t => t.id === match.teamBId)?.name : teams.find(t => t.id === match.teamAId)?.name}
                              </p>
                            </div>
                          </div>
                          <span className="text-xs font-bold text-red-400 bg-red-500/10 border border-red-500/20 px-3 py-1.5 rounded-xl">
                            + Asignar
                          </span>
                        </button>
                      </div>

                      {rivalPlayers.length > 0 && (
                        <div className="pt-2">
                          <p className="text-xs font-bold text-zinc-400 uppercase tracking-wider mb-4 text-center">
                            {t('players')} Rivales
                          </p>
                          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-7 justify-items-center gap-x-6 sm:gap-x-8 md:gap-x-10 gap-y-8 sm:gap-y-10 w-full">
                            {rivalPlayers.map(player => (
                              <div
                                key={player.id}
                                onClick={() => {
                                  addEvent(selectedCardType, player.id, undefined, rivalTeamId);
                                  setSelectedPlayerForSwap(null);
                                  setSelectedPlayerForEvent(null);
                                  setIsCardSelectionOpen(false);
                                }}
                                className="transform transition-transform hover:scale-110 active:scale-95 cursor-pointer rounded-full p-1"
                              >
                                <div className="pointer-events-none">
                                  <PitchPlayer
                                    player={player}
                                    isHome={false}
                                    onSwap={() => {}}
                                    matchStats={currentMatchStats?.[player.id]}
                                    matchEvents={match?.events || []}
                                    isOnPitch={false}
                                    avatarSettings={matchLiveAvatarSettings}
                                    currentMatchTime={match?.duration}
                                    disableStatusTrafficLight={true}
                                  />
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {rivalStaff.length > 0 && (
                        <div className="mt-6 pt-6 border-t border-white/10">
                          <p className="text-xs font-bold text-zinc-400 uppercase tracking-wider mb-4 text-center">
                            {t('technicalTeam' as any)} Rival
                          </p>
                          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-7 justify-items-center gap-x-6 sm:gap-x-8 md:gap-x-10 gap-y-8 sm:gap-y-10 w-full">
                            {rivalStaff.map((member, idx) => {
                              const memberEvents = match?.events.filter(e => e.technicalMemberId === member.id) || [];
                              const yCards = memberEvents.filter(e => e.type === 'YELLOW_CARD').length;
                              const rCards = memberEvents.filter(e => e.type === 'RED_CARD').length;

                              return (
                                <div
                                  key={`TECH_CARD_RIVAL_SEL_${member.id || idx}`}
                                  onClick={() => {
                                    addEvent(selectedCardType, undefined, undefined, rivalTeamId, undefined, member.id);
                                    setSelectedPlayerForSwap(null);
                                    setSelectedPlayerForEvent(null);
                                    setIsCardSelectionOpen(false);
                                  }}
                                  className="transform transition-transform hover:scale-110 active:scale-95 cursor-pointer rounded-full p-1 flex flex-col items-center group max-w-[95px]"
                                >
                                  <div className="relative">
                                    <div className="w-12 h-12 sm:w-13 sm:h-13 rounded-full bg-zinc-800 flex items-center justify-center overflow-hidden border-2 border-red-500/50 shadow-lg group-hover:border-red-400 transition-all">
                                      {member.photoUrl ? (
                                        <img src={member.photoUrl} alt={member.name} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                                      ) : (
                                        <span className="font-black text-xl text-zinc-300 uppercase">{member.name.charAt(0)}</span>
                                      )}
                                    </div>
                                    {(yCards > 0 || rCards > 0) && (
                                      <div className="absolute -top-1.5 right-0 flex gap-0.5 z-30 pointer-events-none">
                                        {Array.from({ length: Math.min(yCards, 2) }).map((_, i) => (
                                          <div key={`y-rst-${member.id}-${i}`} className="w-2.5 h-3.5 bg-yellow-400 rounded-sm border border-black/20 shadow-sm" />
                                        ))}
                                        {Array.from({ length: Math.min(rCards, 1) }).map((_, i) => (
                                          <div key={`r-rst-${member.id}-${i}`} className="w-2.5 h-3.5 bg-red-500 rounded-sm border border-black/20 shadow-sm" />
                                        ))}
                                      </div>
                                    )}
                                  </div>
                                  <span className="text-[11px] font-bold text-center leading-tight truncate w-full mt-1.5 text-white">
                                    {member.name.split(' ')[0]}
                                  </span>
                                  <span className="text-[8px] text-zinc-400 uppercase truncate w-full text-center px-1 bg-white/5 rounded-full mt-0.5">
                                    {member.role || 'Staff'}
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {rivalPlayers.length === 0 && rivalStaff.length === 0 && (
                        <div className="bg-white/5 rounded-2xl p-6 text-center border border-white/10 max-w-md mx-auto">
                          <p className="text-zinc-400 text-xs">
                            No hay jugadores registrados para el equipo rival.
                          </p>
                        </div>
                      )}
                    </div>
                  );
                })()}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Team Selection for Goal */}
      <AnimatePresence>
        {isSelectingTeamForGoal && (
          <div className="fixed inset-0 z-[300] flex items-center justify-center p-4 bg-black/90 backdrop-blur-md">
            <motion.div 
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="bg-zinc-900 border border-white/10 rounded-3xl p-6 max-w-sm w-full"
            >
              <div className="flex justify-between items-center mb-6">
                <h2 className="text-xl font-black">{t('whoScored')}</h2>
                <button onClick={() => setIsSelectingTeamForGoal(false)} className="text-zinc-500 hover:text-white">
                  <Plus className="w-6 h-6 rotate-45" />
                </button>
              </div>
              <div className="grid grid-cols-1 gap-4">
                <button
                  onClick={() => {
                    setSelectingTeamForGoal('A');
                    setIsOwnGoalSelected(false);
                    setIsSelectingTeamForGoal(false);
                    setIsSelectingPlayerForGoal(true);
                  }}
                  className="flex items-center gap-4 p-4 bg-zinc-800/50 hover:bg-emerald-500/20 border border-white/5 hover:border-emerald-500/30 rounded-2xl transition-all group"
                >
                  <div className="w-14 h-14 flex items-center justify-center shrink-0">
                    {teams.find(t => t.id === match?.teamAId)?.logoUrl ? (
                      <img src={teams.find(t => t.id === match?.teamAId)?.logoUrl} className="w-full h-full object-contain drop-shadow-md" referrerPolicy="no-referrer" />
                    ) : (
                      <Shield className="w-8 h-8 text-zinc-500" />
                    )}
                  </div>
                  <div className="flex flex-col items-start">
                    <span className="text-sm font-bold">{teams.find(t => t.id === match?.teamAId)?.name || t('local')}</span>
                    <span className="text-[10px] text-zinc-500 uppercase font-black tracking-widest">{t('local')}</span>
                  </div>
                </button>

                <button
                  onClick={() => {
                    setSelectingTeamForGoal('B');
                    setIsOwnGoalSelected(false);
                    setIsSelectingTeamForGoal(false);
                    setIsSelectingPlayerForGoal(true);
                  }}
                  className="flex items-center gap-4 p-4 bg-zinc-800/50 hover:bg-emerald-500/20 border border-white/5 hover:border-emerald-500/30 rounded-2xl transition-all group"
                >
                  <div className="w-14 h-14 flex items-center justify-center shrink-0">
                    {teams.find(t => t.id === match?.teamBId)?.logoUrl ? (
                      <img src={teams.find(t => t.id === match?.teamBId)?.logoUrl} className="w-full h-full object-contain drop-shadow-md" referrerPolicy="no-referrer" />
                    ) : (
                      <Shield className="w-8 h-8 text-zinc-500" />
                    )}
                  </div>
                  <div className="flex flex-col items-start">
                    <span className="text-sm font-bold">{teams.find(t => t.id === match?.teamBId)?.name || t('rivals')}</span>
                    <span className="text-[10px] text-zinc-500 uppercase font-black tracking-widest">{t('rivals')}</span>
                  </div>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Team Selection for Timeout */}
      <AnimatePresence>
        {isSelectingTeamForTimeout && (
          <div className="fixed inset-0 z-[300] flex items-center justify-center p-4 bg-black/90 backdrop-blur-md">
            <motion.div 
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="bg-zinc-900 border border-white/10 rounded-3xl p-6 max-w-sm w-full"
            >
              <div className="flex justify-between items-center mb-6">
                <div>
                  <h2 className="text-xl font-black">{t('whoCalledTimeout')}</h2>
                  <p className="text-xs text-zinc-400 mt-0.5">
                    {t('part')} {match?.currentPeriod || 1} • Max 1 TM / equipo
                  </p>
                </div>
                <button onClick={() => setIsSelectingTeamForTimeout(false)} className="text-zinc-500 hover:text-white">
                  <Plus className="w-6 h-6 rotate-45" />
                </button>
              </div>

              {(() => {
                const currentPeriod = match?.currentPeriod || 1;
                const hasTeamAUsed = (match?.events || []).some(
                  e => e.type === 'TIMEOUT' && e.period === currentPeriod && (
                    e.teamId === match?.teamAId || (!e.teamId && match?.isMyTeamLocal !== false)
                  )
                );
                const hasTeamBUsed = (match?.events || []).some(
                  e => e.type === 'TIMEOUT' && e.period === currentPeriod && (
                    e.teamId === match?.teamBId || (!e.teamId && match?.isMyTeamLocal === false)
                  )
                );

                return (
                  <div className="grid grid-cols-1 gap-4">
                    <button
                      disabled={hasTeamAUsed}
                      onClick={() => {
                        if (!hasTeamAUsed) {
                          addEvent('TIMEOUT', undefined, undefined, match?.teamAId);
                          setIsSelectingTeamForTimeout(false);
                        }
                      }}
                      className={cn(
                        "flex items-center justify-between p-4 border rounded-2xl transition-all group",
                        hasTeamAUsed
                          ? "bg-zinc-800/30 border-white/5 opacity-50 cursor-not-allowed"
                          : "bg-zinc-800/50 hover:bg-emerald-500/20 border-white/5 hover:border-emerald-500/30 cursor-pointer"
                      )}
                    >
                      <div className="flex items-center gap-4">
                        <div className="w-14 h-14 flex items-center justify-center shrink-0">
                          {teams.find(t => t.id === match?.teamAId)?.logoUrl ? (
                            <img src={teams.find(t => t.id === match?.teamAId)?.logoUrl} className="w-full h-full object-contain drop-shadow-md" referrerPolicy="no-referrer" />
                          ) : (
                            <Shield className="w-8 h-8 text-zinc-500" />
                          )}
                        </div>
                        <div className="flex flex-col items-start">
                          <span className="text-sm font-bold">{teams.find(t => t.id === match?.teamAId)?.name || t('local')}</span>
                          <span className="text-[10px] text-zinc-500 uppercase font-black tracking-widest">{t('local')}</span>
                        </div>
                      </div>
                      {hasTeamAUsed && (
                        <span className="text-[10px] font-bold text-amber-400/90 bg-amber-500/10 border border-amber-500/20 px-2 py-1 rounded-md shrink-0">
                          {t('timeoutUsedInPeriod') || 'Consumido'}
                        </span>
                      )}
                    </button>

                    <button
                      disabled={hasTeamBUsed}
                      onClick={() => {
                        if (!hasTeamBUsed) {
                          addEvent('TIMEOUT', undefined, undefined, match?.teamBId);
                          setIsSelectingTeamForTimeout(false);
                        }
                      }}
                      className={cn(
                        "flex items-center justify-between p-4 border rounded-2xl transition-all group",
                        hasTeamBUsed
                          ? "bg-zinc-800/30 border-white/5 opacity-50 cursor-not-allowed"
                          : "bg-zinc-800/50 hover:bg-emerald-500/20 border-white/5 hover:border-emerald-500/30 cursor-pointer"
                      )}
                    >
                      <div className="flex items-center gap-4">
                        <div className="w-14 h-14 flex items-center justify-center shrink-0">
                          {teams.find(t => t.id === match?.teamBId)?.logoUrl ? (
                            <img src={teams.find(t => t.id === match?.teamBId)?.logoUrl} className="w-full h-full object-contain drop-shadow-md" referrerPolicy="no-referrer" />
                          ) : (
                            <Shield className="w-8 h-8 text-zinc-500" />
                          )}
                        </div>
                        <div className="flex flex-col items-start">
                          <span className="text-sm font-bold">{teams.find(t => t.id === match?.teamBId)?.name || t('rival')}</span>
                          <span className="text-[10px] text-zinc-500 uppercase font-black tracking-widest">{t('rival')}</span>
                        </div>
                      </div>
                      {hasTeamBUsed && (
                        <span className="text-[10px] font-bold text-amber-400/90 bg-amber-500/10 border border-amber-500/20 px-2 py-1 rounded-md shrink-0">
                          {t('timeoutUsedInPeriod') || 'Consumido'}
                        </span>
                      )}
                    </button>
                  </div>
                );
              })()}
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Quick Goal Player Selection */}
      <AnimatePresence>
        {isSelectingPlayerForGoal && (
          <div className="fixed inset-0 z-[300] flex items-center justify-center p-4 bg-black/90 backdrop-blur-md">
            <motion.div 
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="bg-zinc-900 border border-white/10 rounded-3xl p-6 max-w-lg w-full max-h-[85vh] flex flex-col"
            >
              <div className="flex justify-between items-center mb-4 shrink-0">
                <h2 className="text-xl font-black">{t('whoScored')}</h2>
                <button onClick={() => { setIsSelectingPlayerForGoal(false); setIsOwnGoalSelected(false); }} className="text-zinc-500 hover:text-white">
                  <Plus className="w-6 h-6 rotate-45" />
                </button>
              </div>

              {/* Own Goal Checkbox */}
              <div className="mb-4 shrink-0 px-1">
                <label className="flex items-center gap-2.5 cursor-pointer bg-zinc-800/80 px-4 py-3 rounded-2xl border border-white/10 hover:border-amber-400/50 transition-all w-full">
                  <input
                    type="checkbox"
                    checked={isOwnGoalSelected}
                    onChange={(e) => setIsOwnGoalSelected(e.target.checked)}
                    className="w-4 h-4 accent-amber-500 rounded cursor-pointer"
                  />
                  <span className="text-xs font-black text-amber-300 uppercase tracking-wider">Gol en propia puerta</span>
                </label>
              </div>

              <div className="grid grid-cols-3 justify-items-center gap-x-6 sm:gap-x-8 gap-y-8 sm:gap-y-10 mb-4 overflow-y-auto px-2 max-h-[55vh] custom-scrollbar py-3">
                {(() => {
                  const mySide: 'A' | 'B' = match?.isMyTeamLocal === false ? 'B' : 'A';
                  const selectedSide: 'A' | 'B' = selectingTeamForGoal === 'A' ? 'A' : (selectingTeamForGoal === 'B' ? 'B' : mySide);
                  const isMyTeamSelected = selectedSide === mySide;
                  const teamId = selectedSide === 'A' ? match?.teamAId : match?.teamBId;
                  const activeLineup = (selectedSide === 'A' ? match?.lineupA : match?.lineupB) || [];
                  const activeLineupIds = activeLineup.filter(Boolean);
                  const activeLineupSet = new Set(activeLineupIds);

                  const candidatePlayers = (
                    isMyTeamSelected
                      ? activeLineupIds
                          .map(id => players.find(p => p.id === id))
                          .filter((p): p is Player => Boolean(p))
                          .filter((p, idx, arr) => arr.findIndex(x => x.id === p.id) === idx)
                      : players.filter(p => {
                          if (!teamId || p.status === 'dropped') return false;
                          if (isPlayerActivelyLoanedOutFromTeam(p, teamId, players, teams, competitions, matchesForLists)) return false;
                          return p.teamId === teamId || p.destinationTeamId === teamId;
                        })
                  ).sort((a, b) => {
                    const numA = getMatchPlayerNumber(a.id, match, players) ?? a.number ?? 0;
                    const numB = getMatchPlayerNumber(b.id, match, players) ?? b.number ?? 0;
                    return numA - numB;
                  });

                  return candidatePlayers.map(player => {
                    const isOnPitch = activeLineupSet.has(player.id);
                    return (
                      <div
                        key={player.id}
                        onClick={() => {
                          setPendingGoalScorerId(player.id);
                          setIsSelectingPlayerForGoal(false);
                          setIsAskingForAssist(true);
                        }}
                        className="transform transition-transform hover:scale-110 active:scale-95 cursor-pointer rounded-full p-1 relative flex flex-col items-center"
                      >
                        <div className="pointer-events-none">
                          <PitchPlayer
                            id={`goal-scorer-player-${player.id}`}
                            player={player}
                            isHome={match ? (selectedSide === 'A' ? match.isMyTeamLocal !== false : match.isMyTeamLocal === false) : true}
                            onSwap={() => {}}
                            matchStats={currentMatchStats?.[player.id]}
                            matchEvents={match?.events || []}
                            isOnPitch={isOnPitch}
                            avatarSettings={matchLiveAvatarSettings}
                            currentMatchTime={match?.duration}
                            disableStatusTrafficLight={true}
                            disableLayoutAnimation={true}
                            forceFullScale={true}
                            viewingTeamId={teamId}
                            matchPlayerNumber={getMatchPlayerNumber(player.id, match, players)}
                            matchId={match?.id}
                          />
                        </div>
                        {isOnPitch && (
                          <span className="mt-1 px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 text-[9px] font-black uppercase tracking-wider">
                            En Pista
                          </span>
                        )}
                      </div>
                    );
                  });
                })()}
              </div>
              <button
                onClick={() => {
                  if (match) {
                    const teamId = selectingTeamForGoal === 'A' ? match.teamAId : match.teamBId;
                    const isRival = (selectingTeamForGoal === 'A' && match.isMyTeamLocal === false) || (selectingTeamForGoal === 'B' && match.isMyTeamLocal !== false);
                    addEvent('GOAL', isRival ? 'RIVAL_TEAM' : undefined, undefined, teamId, undefined, undefined, isOwnGoalSelected);
                  }
                  setIsSelectingPlayerForGoal(false);
                  setIsOwnGoalSelected(false);
                }}
                className="w-full py-3 bg-zinc-800 hover:bg-zinc-700 text-zinc-400 rounded-xl text-xs font-bold transition-all shrink-0"
              >
                {t('noPlayer')}
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Ask for Assist */}
      <AnimatePresence>
        {isAskingForAssist && (
          <div className="fixed inset-0 z-[300] flex items-center justify-center p-4 bg-black/90 backdrop-blur-md">
            <motion.div 
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="bg-zinc-900 border border-white/10 rounded-3xl p-6 max-w-sm w-full"
            >
              <h2 className="text-xl font-black mb-6">{t('wasThereAssist')}</h2>
              <div className="grid grid-cols-2 gap-4">
                <button
                  onClick={() => {
                    setIsAskingForAssist(false);
                    setIsSelectingPlayerForAssist(true);
                  }}
                  className="py-4 bg-emerald-500 hover:bg-emerald-400 text-black font-black rounded-2xl transition-all"
                >
                  {t('yes')}
                </button>
                <button
                  onClick={() => {
                    if (pendingGoalScorerId) {
                      const explicitGoalTeamId = match && selectingTeamForGoal
                        ? (selectingTeamForGoal === 'A' ? match.teamAId : match.teamBId)
                        : (match ? resolveMatchTeamId(match, pendingGoalScorerId) : undefined);
                      addEvent('GOAL', pendingGoalScorerId, undefined, explicitGoalTeamId, undefined, undefined, isOwnGoalSelected);
                    }
                    setIsAskingForAssist(false);
                    setIsOwnGoalSelected(false);
                    setPendingGoalScorerId(null);
                  }}
                  className="py-4 bg-zinc-800 hover:bg-zinc-700 text-white font-bold rounded-2xl transition-all"
                >
                  {t('no')}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Select Assister */}
      <AnimatePresence>
        {isSelectingPlayerForAssist && (
          <div className="fixed inset-0 z-[300] flex items-center justify-center p-4 bg-black/90 backdrop-blur-md">
            <motion.div 
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="bg-zinc-900 border border-white/10 rounded-3xl p-6 max-w-lg w-full max-h-[85vh] flex flex-col"
            >
              <div className="flex justify-between items-center mb-6 shrink-0">
                <h2 className="text-xl font-black">{t('whoAssisted')}</h2>
                <button 
                  onClick={() => {
                    if (pendingGoalScorerId) {
                      const explicitGoalTeamId = match && selectingTeamForGoal
                        ? (selectingTeamForGoal === 'A' ? match.teamAId : match.teamBId)
                        : (match ? resolveMatchTeamId(match, pendingGoalScorerId) : undefined);
                      addEvent('GOAL', pendingGoalScorerId, undefined, explicitGoalTeamId, undefined, undefined, isOwnGoalSelected);
                    }
                    setIsSelectingPlayerForAssist(false);
                    setIsOwnGoalSelected(false);
                    setPendingGoalScorerId(null);
                  }} 
                  className="text-zinc-500 hover:text-white"
                >
                  <Plus className="w-6 h-6 rotate-45" />
                </button>
              </div>
              <div className="grid grid-cols-3 justify-items-center gap-x-6 sm:gap-x-8 gap-y-8 sm:gap-y-10 max-h-[55vh] overflow-y-auto px-2 custom-scrollbar py-3">
                {(() => {
                  const mySide: 'A' | 'B' = match?.isMyTeamLocal === false ? 'B' : 'A';
                  const inferredSide: 'A' | 'B' = selectingTeamForGoal === 'A' || selectingTeamForGoal === 'B'
                    ? selectingTeamForGoal
                    : (match && pendingGoalScorerId
                        ? (resolveMatchTeamId(match, pendingGoalScorerId) === match.teamBId ? 'B' : 'A')
                        : mySide);
                  const teamId = inferredSide === 'A' ? match?.teamAId : match?.teamBId;
                  const isMyTeamSelected = inferredSide === mySide;
                  const activeLineup = (inferredSide === 'A' ? match?.lineupA : match?.lineupB) || [];
                  const activeLineupIds = activeLineup.filter(Boolean);
                  const activeLineupSet = new Set(activeLineupIds);

                  const candidatePlayers = (
                    isMyTeamSelected
                      ? activeLineupIds
                          .map(id => players.find(p => p.id === id))
                          .filter((p): p is Player => Boolean(p && p.id !== pendingGoalScorerId))
                          .filter((p, idx, arr) => arr.findIndex(x => x.id === p.id) === idx)
                      : players.filter(p => {
                          if (!teamId || p.id === pendingGoalScorerId || p.status === 'dropped') return false;
                          if (isPlayerActivelyLoanedOutFromTeam(p, teamId, players, teams, competitions, matchesForLists)) return false;
                          return p.teamId === teamId || p.destinationTeamId === teamId;
                        })
                  ).sort((a, b) => {
                    const numA = getMatchPlayerNumber(a.id, match, players) ?? a.number ?? 0;
                    const numB = getMatchPlayerNumber(b.id, match, players) ?? b.number ?? 0;
                    return numA - numB;
                  });

                  return candidatePlayers.map(player => {
                    const isOnPitch = activeLineupSet.has(player.id);
                    return (
                      <div
                        key={player.id}
                        onClick={async () => {
                          if (pendingGoalScorerId) {
                            const explicitGoalTeamId = match
                              ? (inferredSide === 'A' ? match.teamAId : match.teamBId)
                              : undefined;
                            await addEvent('GOAL', pendingGoalScorerId, undefined, explicitGoalTeamId, undefined, undefined, isOwnGoalSelected);
                            await addEvent('ASSIST', player.id, pendingGoalScorerId, explicitGoalTeamId);
                          }
                          setIsSelectingPlayerForAssist(false);
                          setIsOwnGoalSelected(false);
                          setPendingGoalScorerId(null);
                        }}
                        className="transform transition-transform hover:scale-110 active:scale-95 cursor-pointer rounded-full p-1 relative flex flex-col items-center"
                      >
                        <div className="pointer-events-none">
                          <PitchPlayer
                            id={`goal-assist-player-${player.id}`}
                            player={player}
                            isHome={match ? (inferredSide === 'A' ? match.isMyTeamLocal !== false : match.isMyTeamLocal === false) : true}
                            onSwap={() => {}}
                            matchStats={currentMatchStats?.[player.id]}
                            matchEvents={match?.events || []}
                            isOnPitch={isOnPitch}
                            avatarSettings={matchLiveAvatarSettings}
                            currentMatchTime={match?.duration}
                            disableStatusTrafficLight={true}
                            disableLayoutAnimation={true}
                            forceFullScale={true}
                            viewingTeamId={teamId}
                            matchPlayerNumber={getMatchPlayerNumber(player.id, match, players)}
                            matchId={match?.id}
                          />
                        </div>
                        {isOnPitch && (
                          <span className="mt-1 px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 text-[9px] font-black uppercase tracking-wider">
                            En Pista
                          </span>
                        )}
                      </div>
                    );
                  });
                })()}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};
