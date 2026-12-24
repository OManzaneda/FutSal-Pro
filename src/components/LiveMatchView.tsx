import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Timer, 
  Plus, 
  Settings, 
  LogOut, 
  BarChart3, 
  FileText, 
  Flag, 
  ChevronRight, 
  Play, 
  Pause, 
  Square, 
  CreditCard, 
  AlertTriangle, 
  Trophy, 
  Shield, 
  MapPin, 
  Calendar, 
  Edit2, 
  Trash2, 
  Eye, 
  Layout, 
  Clock, 
  Skull, 
  ThumbsUp, 
  ThumbsDown, 
  Minus, 
  Calculator, 
  Upload, 
  Download, 
  User, 
  StickyNote, 
  Maximize, 
  Minimize,
  Cloud,
  Globe,
  CheckCircle,
  ExternalLink,
  RotateCw,
  FolderOpen,
  HardDrive,
  Home,
  Share2
} from 'lucide-react';
import { Match, Team, Player, MatchEvent, TechnicalMember, getTeamDisplayName } from '../types';
import { cn } from '../lib/utils';
import { FoulIndicator } from './FoulIndicator';
import { PlayerAvatar } from './PlayerAvatar';
import { getAppIconSrc } from '../lib/appIconUtils';
import { toggleFullscreen, isFullscreenActive } from '../lib/fullscreen';
import { AnimatedFutSalAppLogo } from './AnimatedFutSalAppLogo';
import { isDevEnvironment } from '../lib/environment';
import { useLiveMatchDuration, mergeLiveClockIntoMatch, publishLiveClock } from '../lib/liveClockStore';

// Official Google Drive brand icon
const GoogleDriveIcon = ({ className = "w-4 h-4" }: { className?: string }) => (
  <svg viewBox="0 0 87.3 78" className={className} aria-label="Google Drive">
    <path d="M6.6 66.85l3.85 6.65c.8 1.4 1.9 2.5 3.2 3.3l16.3-28.2H6.6c-4.4 0-6.6 4.7-3.5 8.3z" fill="#0066DA" />
    <path d="M43.65 25L29.95 1.3c-1.3.8-2.4 1.9-3.2 3.2L1.05 48.5c-2.2 3.8.5 8.5 4.9 8.5h27.4z" fill="#00AC47" />
    <path d="M73.55 76.8c1.3-.8 2.4-1.9 3.2-3.2l10-17.3c2.2-3.8-.5-8.5-4.9-8.5H54.45l13.7 23.7z" fill="#EA4335" />
    <path d="M43.65 25l13.7 23.7h27.4c4.4 0 6.6-4.7 3.5-8.3L62.55 4.5c-1.3-2.3-3.6-3.8-6.2-4.3z" fill="#FFBA00" />
    <path d="M29.95 1.3L43.65 25l13.7-23.7H29.95z" fill="#00832D" />
    <path d="M57.35 48.7H29.95L13.65 76.8h54.7z" fill="#2684FC" />
  </svg>
);

const RealClockBadge = React.memo(() => {
  const [currentRealTime, setCurrentRealTime] = React.useState<string>(() => {
    const d = new Date();
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  });

  React.useEffect(() => {
    const timer = setInterval(() => {
      const d = new Date();
      setCurrentRealTime(d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
    }, 10000);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 font-mono font-black text-[11px] shrink-0 shadow-sm">
      <Clock className="w-3.5 h-3.5 animate-pulse" />
      <span>{currentRealTime}</span>
    </div>
  );
});

const LiveMatchViewComponent = ({ 
  match, 
  teams, 
  players, 
  t, 
  isTimerRunning, 
  setIsTimerRunning, 
  advancePeriod, 
  foulsA, 
  foulsB, 
  isSelectingTeamForFoul, 
  setIsSelectingTeamForFoul, 
  isFoulSelectionOpen, 
  setIsFoulSelectionOpen,
  isSelectingTeamForGoal,
  setIsSelectingTeamForGoal,
  isSelectingPlayerForGoal,
  setIsSelectingPlayerForGoal,
  isSelectingTeamForTimeout,
  setIsSelectingTeamForTimeout,
  isAskingForAssist,
  setIsAskingForAssist,
  isSelectingPlayerForAssist,
  setIsSelectingPlayerForAssist,
  setPendingGoalScorerId,
  pendingGoalScorerId,
  selectingTeamForGoal,
  setSelectingTeamForGoal,
  addEvent,
  formatTime,
  setMatch,
  updateMatchData,
  setIsScoreEditModalOpen,
  setIsLiveStatsModalOpen,
  setScoreEditTeam,
  setIsSettingsOpen,
  setReportConfig,
  setIsExitMatchModalOpen,
  setIsTacticsEditorOpen,
  setIsRotationCalculatorOpen,
  setIsNotesModalOpen,
  onImportBackup,
  onExportBackup,
  onShareBackup,
  currentUser,
  setCurrentUser,
  onRequestEndMatch,
  onShowFinishAnimation,
  appIconId,
  customAppIcon,
  pendingCompetitionMatchesCount = 0,
  onOpenScheduledMatchesModal,
  isDriveConnected = false,
  driveUser = null,
  onDriveLogin,
  onDriveLogout,
  onSyncFromDrive,
  onManualSyncToDrive,
  onOpenDriveModal,
  lastBackupDate = null,
  importedFileName = null,
  driveFolderName = 'backup_FutSalApp',
  showRealClockInLive = false,
}: any) => {
  const teamA = match ? teams.find((t: Team) => t.id === match.teamAId) : null;
  const teamB = match ? teams.find((t: Team) => t.id === match.teamBId) : null;
  const liveDuration = useLiveMatchDuration(match?.id, match?.duration || 0, isTimerRunning);

  const [timeoutElapsed, setTimeoutElapsed] = React.useState(0);
  const [isFullscreen, setIsFullscreen] = React.useState(() => isFullscreenActive());
  const [isInIframe, setIsInIframe] = React.useState(false);
  const [storageTab, setStorageTab] = React.useState<'local' | 'drive'>(() => isDriveConnected ? 'drive' : 'local');

  const allRealClockMarks = React.useMemo(() => {
    if (!match) return [];
    const list: { time: string; label: string; timestamp: number }[] = [];

    const formatHHMM = (ts: number) => {
      const d = new Date(ts);
      const hh = String(d.getHours()).padStart(2, '0');
      const mm = String(d.getMinutes()).padStart(2, '0');
      return `${hh}:${mm}`;
    };

    if (match.realClockMarks && Array.isArray(match.realClockMarks)) {
      match.realClockMarks.forEach((m: any) => {
        if (m && m.time) {
          list.push({
            time: m.time,
            label: (m.label || '').trim(),
            timestamp: typeof m.timestamp === 'number' ? m.timestamp : 0
          });
        }
      });
    }

    if (list.length === 0 && match.events && Array.isArray(match.events)) {
      const timeEvents = match.events.filter(
        (e: any) => e.realTimestamp && ['PERIOD_START', 'PERIOD_END', 'BREAK_START', 'BREAK_END', 'TIMEOUT'].includes(e.type)
      );
      timeEvents.forEach((e: any) => {
        let label = '';
        if (e.type === 'PERIOD_START') label = `Inicio ${e.period}ª Parte`;
        else if (e.type === 'PERIOD_END') label = `Fin ${e.period}ª Parte`;
        else if (e.type === 'BREAK_START') label = `Descanso`;
        else if (e.type === 'BREAK_END') label = `Fin Descanso`;
        else if (e.type === 'TIMEOUT') {
          const tTeam = e.teamId ? teams?.find((t: any) => t.id === e.teamId) : null;
          label = tTeam ? (tTeam.isRival ? 'T. Muerto Rival' : 'T. Muerto Mi Equipo') : 'T. Muerto';
        }
        if (label) {
          list.push({
            time: formatHHMM(e.realTimestamp),
            label,
            timestamp: e.realTimestamp
          });
        }
      });
    }

    // Strict deduplication pass
    const uniqueList: Array<{ time: string; label: string; timestamp: number }> = [];
    const normalizeLabel = (lbl: string) => {
      return (lbl || '').toLowerCase().replace(/ª\s*p(arte)?/g, 'p').replace(/[\s\-_]/g, '');
    };

    list.forEach(item => {
      const normLabel = normalizeLabel(item.label);
      const isDup = uniqueList.some(existing => {
        const normExisting = normalizeLabel(existing.label);
        if (existing.time === item.time && normExisting === normLabel) return true;
        if (item.timestamp && existing.timestamp && Math.abs(existing.timestamp - item.timestamp) < 10000 && normExisting === normLabel) return true;
        return false;
      });
      if (!isDup) {
        uniqueList.push(item);
      }
    });

    return uniqueList.sort((a, b) => a.timestamp - b.timestamp);
  }, [match?.realClockMarks, match?.events, teams]);

  React.useEffect(() => {
    try {
      setIsInIframe(window.self !== window.top);
    } catch (e) {
      setIsInIframe(true);
    }
  }, []);

  React.useEffect(() => {
    const handleFsChange = () => setIsFullscreen(isFullscreenActive());
    document.addEventListener('fullscreenchange', handleFsChange);
    document.addEventListener('webkitfullscreenchange', handleFsChange);
    document.addEventListener('mozfullscreenchange', handleFsChange);
    document.addEventListener('MSFullscreenChange', handleFsChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFsChange);
      document.removeEventListener('webkitfullscreenchange', handleFsChange);
      document.removeEventListener('mozfullscreenchange', handleFsChange);
      document.removeEventListener('MSFullscreenChange', handleFsChange);
    };
  }, []);

  const appIconSrc = getAppIconSrc(appIconId, customAppIcon);
  const displayCrest = customAppIcon || (teams?.find((t: Team) => !t.isRival && t.logoUrl)?.logoUrl) || (teams?.find((t: Team) => t.logoUrl)?.logoUrl) || appIconSrc;

  React.useEffect(() => {
    let interval: NodeJS.Timeout;
    if (match?.status === 'TIMEOUT') {
      const timeoutEvents = (match.events || []).filter((e: MatchEvent) => e.type === 'TIMEOUT');
      const lastTimeoutEvent = timeoutEvents.find(e => e.duration === undefined) 
        || [...timeoutEvents].sort((a, b) => (b.realTimestamp || 0) - (a.realTimestamp || 0))[0];
      if (lastTimeoutEvent) {
        const updateElapsed = () => {
          setTimeoutElapsed(Math.floor((Date.now() - lastTimeoutEvent.realTimestamp) / 1000));
        };
        updateElapsed();
        interval = setInterval(updateElapsed, 1000);
      }
    } else {
      setTimeoutElapsed(0);
    }
    return () => clearInterval(interval);
  }, [match?.status, match?.events]);

  const isMyTeamLocal = match?.isMyTeamLocal !== false;
  const myScore = isMyTeamLocal ? match?.scoreA : match?.scoreB;
  const rivalScore = isMyTeamLocal ? match?.scoreB : match?.scoreA;
  const isWin = myScore > rivalScore;
  const isLoss = myScore < rivalScore;

  const formattedLastBackup = React.useMemo(() => {
    if (!lastBackupDate) return null;
    try {
      const d = new Date(lastBackupDate);
      return d.toLocaleDateString() + ' ' + d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } catch (e) {
      return null;
    }
  }, [lastBackupDate]);

  return (
    <div className="flex flex-col w-full max-w-full overflow-x-clip">
      {!match ? (
        <div className="relative w-full flex-1 flex flex-col items-center justify-start min-h-[calc(100dvh-5rem)] px-3 sm:px-4 pt-2 sm:pt-4 pb-10">
          {/* Fullscreen Button in No-Match Screen */}
          <button
            type="button"
            onClick={() => toggleFullscreen()}
            className="absolute top-3 right-3 sm:top-5 sm:right-5 px-3 py-2 rounded-xl bg-zinc-900/90 hover:bg-zinc-800 border border-white/15 text-zinc-300 hover:text-white transition-all shadow-xl flex items-center gap-2 z-20 group cursor-pointer active:scale-95"
            title={isFullscreen ? (t('fullscreenDesc') || 'Salir de Pantalla Completa') : (t('fullScreenTitle') || 'Pantalla Completa')}
          >
            {isFullscreen ? (
              <Minimize className="w-4 h-4 text-emerald-400" />
            ) : (
              <Maximize className="w-4 h-4 text-zinc-400 group-hover:text-emerald-400 transition-colors" />
            )}
            <span className="text-xs font-bold uppercase tracking-wider hidden sm:inline">
              {isFullscreen ? (t('exitFullscreen' as any) || 'Salir') : (t('fullScreenTitle' as any) || 'Pantalla Completa')}
            </span>
          </button>

          {/* Team Crest / App Icon */}
          {displayCrest && (
            <div className="w-40 h-40 sm:w-52 sm:h-52 md:w-60 md:h-60 mb-1 flex items-center justify-center shrink-0">
              <img 
                src={displayCrest} 
                alt="Escudo de Equipo" 
                className="w-full h-full object-contain drop-shadow-[0_12px_30px_rgba(0,0,0,0.85)] filter brightness-105 transition-all duration-300"
                referrerPolicy="no-referrer"
              />
            </div>
          )}

          <div className="relative z-10 flex flex-col items-center justify-start py-0 px-1 sm:px-2 w-full max-w-xl mx-auto space-y-3.5">
            {/* 1. Header: Dynamic FutSalApp 3D Animated Logo + Match Actions */}
            <div className="flex flex-col items-center justify-center text-center w-full">
              {/* Dynamic 3D Logo with Orbiting Futsal Ball */}
              <div className="w-full flex items-center justify-center -my-1 sm:my-0 scale-90 sm:scale-100 transition-transform">
                <AnimatedFutSalAppLogo 
                  size="xl" 
                  showTagline={true} 
                  interactive={true} 
                />
              </div>

              {/* Match Actions (Harmonized with Logo) */}
              <div className="flex flex-col items-center gap-2.5 w-full mt-2 sm:mt-2.5">
                <button 
                  onClick={() => setIsSettingsOpen(true)}
                  className="w-full max-w-[260px] sm:max-w-[280px] bg-gradient-to-r from-emerald-500 via-emerald-400 to-teal-400 hover:from-emerald-400 hover:to-teal-300 text-black font-black px-6 py-3 rounded-xl transition-all shadow-[0_4px_20px_rgba(16,185,129,0.35)] hover:shadow-[0_6px_25px_rgba(16,185,129,0.5)] flex items-center justify-center gap-2.5 group cursor-pointer active:scale-95 text-sm sm:text-base tracking-wide"
                >
                  <Plus className="w-5 h-5 md:group-hover:rotate-90 transition-transform stroke-[3]" />
                  <span className="uppercase tracking-wider font-black">{t('newMatch')}</span>
                </button>

                {pendingCompetitionMatchesCount > 0 && onOpenScheduledMatchesModal && (
                  <button 
                    type="button"
                    onClick={onOpenScheduledMatchesModal}
                    className="w-full max-w-[260px] sm:max-w-[280px] bg-gradient-to-r from-amber-500/15 via-zinc-900 to-emerald-500/15 hover:from-amber-500/25 hover:to-emerald-500/25 border border-amber-500/40 hover:border-amber-400 text-amber-300 hover:text-white font-black px-4 py-2.5 rounded-xl transition-all shadow-md shadow-black/40 flex items-center justify-center gap-2 group cursor-pointer active:scale-95 text-xs sm:text-sm"
                  >
                    <Trophy className="w-4 h-4 text-amber-400 group-hover:scale-110 transition-transform shrink-0" />
                    <span className="uppercase tracking-wider font-black">
                      Partidos Pendientes ({pendingCompetitionMatchesCount})
                    </span>
                  </button>
                )}
              </div>
            </div>

            {/* 2. Tabs Selector: Local (Casita) / Google Drive */}
            <div className="w-full bg-black/60 p-1.5 rounded-2xl border border-white/10 grid grid-cols-2 gap-1.5 backdrop-blur-md">
              <button
                type="button"
                onClick={() => setStorageTab('local')}
                className={cn(
                  "py-2.5 px-3.5 rounded-xl font-black text-xs sm:text-sm flex items-center justify-center gap-2 transition-all cursor-pointer select-none",
                  storageTab === 'local'
                    ? "bg-zinc-800 text-white shadow-lg border border-white/15"
                    : "text-zinc-400 hover:text-zinc-200 hover:bg-white/5"
                )}
              >
                <Home className={cn("w-4 h-4 sm:w-5 sm:h-5 transition-transform", storageTab === 'local' ? "text-emerald-400 scale-110" : "text-zinc-400")} />
                <span className="uppercase tracking-wider font-black">Local</span>
              </button>

              <button
                type="button"
                onClick={() => setStorageTab('drive')}
                className={cn(
                  "py-2.5 px-3.5 rounded-xl font-black text-xs sm:text-sm flex items-center justify-center gap-2 transition-all cursor-pointer select-none relative",
                  storageTab === 'drive'
                    ? "bg-zinc-800 text-white shadow-lg border border-blue-500/30"
                    : "text-zinc-400 hover:text-zinc-200 hover:bg-white/5"
                )}
              >
                <GoogleDriveIcon className={cn("w-4 h-4 sm:w-5 sm:h-5 transition-transform shrink-0", storageTab === 'drive' && "scale-110")} />
                <span className="uppercase tracking-wider font-black flex items-center gap-1.5">
                  <span>Drive</span>
                  {isDriveConnected && (
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" title="Conectado a Google Drive" />
                  )}
                </span>
              </button>
            </div>

            {/* 3. TAB CONTENT */}
            {storageTab === 'local' ? (
              /* CARD: MODO LOCAL */
              <div className="w-full bg-zinc-900/80 border border-white/10 rounded-2xl p-4 sm:p-5 backdrop-blur-md shadow-xl space-y-3.5">
                {/* User/Trainer inline input: Label on the left, centered text inside input */}
                <div className="flex items-center gap-3 w-full bg-black/60 border border-white/10 rounded-xl px-4 py-2.5 focus-within:border-emerald-500 transition-colors">
                  <label className="text-zinc-300 text-xs sm:text-sm font-black uppercase tracking-wider flex items-center gap-2 shrink-0 select-none">
                    <User className="w-4 h-4 sm:w-4.5 sm:h-4.5 text-emerald-400 shrink-0" />
                    <span>{t('user' as any) || 'Usuario'}:</span>
                  </label>
                  <input 
                    type="text" 
                    value={currentUser || ''} 
                    onChange={(e) => setCurrentUser?.(e.target.value)}
                    placeholder={t('userPlaceholder' as any) || 'Tu nombre...'}
                    className="flex-1 bg-transparent text-white focus:outline-none font-bold text-xs sm:text-sm placeholder:text-zinc-600 text-center placeholder:text-center min-w-0"
                  />
                </div>

                {/* Local Backup Actions (Import / Export JSON) */}
                <div className="grid grid-cols-2 gap-3 w-full pt-0.5">
                  <label className="bg-black/50 border border-white/10 hover:border-blue-500/40 hover:bg-zinc-800 text-white font-bold py-2.5 sm:py-3 px-3 sm:px-4 rounded-xl transition-all flex items-center justify-center gap-2 cursor-pointer group select-none active:scale-95">
                    <Upload className="w-4 h-4 sm:w-4.5 sm:h-4.5 text-blue-400 group-hover:-translate-y-0.5 transition-transform shrink-0" />
                    <span className="uppercase tracking-wider text-xs sm:text-sm font-black whitespace-nowrap">{t('importData' as any) || 'Importar'}</span>
                    <input 
                      type="file" 
                      accept=".json" 
                      className="hidden" 
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file && onImportBackup) {
                          onImportBackup(file);
                        }
                        if (e.target) {
                          e.target.value = '';
                        }
                      }}
                    />
                  </label>

                  <button 
                    onClick={onExportBackup}
                    className="bg-black/50 border border-white/10 hover:border-emerald-500/40 hover:bg-zinc-800 text-white font-bold py-2.5 sm:py-3 px-3 sm:px-4 rounded-xl transition-all flex items-center justify-center gap-2 cursor-pointer group select-none active:scale-95"
                  >
                    <Download className="w-4 h-4 sm:w-4.5 sm:h-4.5 text-emerald-400 group-hover:-translate-y-0.5 transition-transform shrink-0" />
                    <span className="uppercase tracking-wider text-xs sm:text-sm font-black whitespace-nowrap">{t('exportData' as any) || 'Exportar'}</span>
                  </button>
                </div>

                {onShareBackup && (
                  <button
                    type="button"
                    onClick={() => onShareBackup()}
                    className="w-full bg-blue-500/10 border border-blue-500/25 hover:border-blue-500/45 hover:bg-blue-500/20 text-blue-200 hover:text-white font-bold py-2.5 px-3 rounded-xl transition-all flex items-center justify-center gap-2 cursor-pointer group select-none active:scale-95"
                  >
                    <Share2 className="w-4 h-4 text-blue-400 shrink-0" />
                    <span className="uppercase tracking-wider text-[11px] sm:text-xs font-black">Guardar en Drive / Compartir (.json)</span>
                  </button>
                )}

                <p className="text-[11px] text-zinc-500 leading-relaxed text-center px-1">
                  En móvil abre Compartir → «Guardar en Drive» sin error 403. Al pulsar Importar puedes elegir Google Drive directamente.
                </p>

                {importedFileName && (
                  <div className="text-xs text-zinc-400 flex items-center gap-2 bg-black/40 px-3 py-1.5 rounded-lg border border-white/5 truncate">
                    <span className="text-zinc-500 shrink-0 font-bold">Cargado:</span>
                    <span className="font-mono text-emerald-400 font-bold truncate text-xs" title={importedFileName}>{importedFileName}</span>
                  </div>
                )}
              </div>
            ) : (
              /* CARD: MODO GOOGLE DRIVE */
              <div className={cn(
                "w-full rounded-2xl p-4 sm:p-5 border transition-all backdrop-blur-md shadow-xl space-y-3.5 relative",
                isDriveConnected 
                  ? "bg-gradient-to-b from-blue-950/25 via-zinc-900/80 to-zinc-950 border-blue-500/30" 
                  : "bg-zinc-900/80 border-white/10"
              )}>
                {isDriveConnected ? (
                  /* Connected: User info centered at top, followed by 3 management buttons */
                  <div className="space-y-3.5">
                    {/* Centered User Info */}
                    <div className="relative flex flex-col items-center justify-center text-center bg-black/50 border border-white/10 rounded-xl py-3 px-4 w-full">
                      {/* Logout button in top-right */}
                      {onDriveLogout && (
                        <button
                          onClick={onDriveLogout}
                          className="absolute top-2.5 right-2.5 p-1.5 text-zinc-400 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-all cursor-pointer"
                          title="Cerrar sesión de Google Drive"
                        >
                          <LogOut className="w-4 h-4" />
                        </button>
                      )}

                      <div className="flex items-center gap-3">
                        {driveUser?.photoURL ? (
                          <img 
                            src={driveUser.photoURL} 
                            alt="Google Profile" 
                            className="w-11 h-11 sm:w-12 sm:h-12 rounded-full border-2 border-blue-400/60 shadow-md shrink-0 object-cover"
                            referrerPolicy="no-referrer"
                          />
                        ) : (
                          <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-full bg-blue-500/20 border-2 border-blue-500/40 text-blue-400 flex items-center justify-center font-black text-base shrink-0">
                            {driveUser?.displayName ? driveUser.displayName.charAt(0).toUpperCase() : <User className="w-5 h-5" />}
                          </div>
                        )}
                        <div className="text-left min-w-0">
                          <div className="text-sm sm:text-base font-black text-white truncate flex items-center gap-2">
                            <span>{driveUser?.displayName || 'Usuario Google'}</span>
                            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shrink-0" title="Conectado" />
                          </div>
                          <div className="text-xs text-zinc-400 truncate font-mono">
                            {driveUser?.email}
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Drive Action Buttons (3 management buttons) */}
                    <div className="grid grid-cols-3 gap-2.5 sm:gap-3 w-full">
                      {onSyncFromDrive && (
                        <button
                          onClick={() => onSyncFromDrive()}
                          className="px-3 py-2.5 sm:py-3 rounded-xl bg-blue-500/10 hover:bg-blue-500/20 border border-blue-500/30 text-blue-300 text-xs sm:text-sm font-black flex flex-col items-center justify-center gap-1.5 transition-all active:scale-95 cursor-pointer shadow-sm"
                          title="Sincronización bidireccional: combina Drive y dispositivo sin perder nada"
                        >
                          <RotateCw className="w-4 h-4 sm:w-5 sm:h-5" />
                          <span>Sincronizar</span>
                        </button>
                      )}

                      {onManualSyncToDrive && (
                        <button
                          onClick={() => onManualSyncToDrive()}
                          disabled={isDevEnvironment()}
                          className={cn(
                            "px-3 py-2.5 sm:py-3 rounded-xl border text-xs sm:text-sm font-black flex flex-col items-center justify-center gap-1.5 transition-all shadow-sm",
                            isDevEnvironment()
                              ? "bg-zinc-900/60 border-white/5 text-zinc-500 cursor-not-allowed"
                              : "bg-emerald-500/10 hover:bg-emerald-500/20 border-emerald-500/30 text-emerald-300 active:scale-95 cursor-pointer"
                          )}
                          title={isDevEnvironment()
                            ? "En desarrollo solo se permite leer de Drive para proteger tu respaldo público"
                            : "Subir datos locales a Google Drive"}
                        >
                          <Cloud className="w-4 h-4 sm:w-5 sm:h-5" />
                          <span>{isDevEnvironment() ? 'Solo Dev' : 'Guardar'}</span>
                        </button>
                      )}

                      {onOpenDriveModal && (
                        <button
                          onClick={onOpenDriveModal}
                          className="px-3 py-2.5 sm:py-3 rounded-xl bg-zinc-800/80 hover:bg-zinc-700/80 border border-white/10 text-zinc-200 hover:text-white text-xs sm:text-sm font-black flex flex-col items-center justify-center gap-1.5 transition-all active:scale-95 cursor-pointer shadow-sm"
                          title="Gestionar copias en Drive"
                        >
                          <FolderOpen className="w-4 h-4 sm:w-5 sm:h-5 text-amber-400" />
                          <span>Archivos</span>
                        </button>
                      )}
                    </div>

                    {/* Sync status info */}
                    <div className="text-xs text-zinc-400 flex items-center justify-center gap-2 pt-0.5 truncate">
                      <Clock className={cn("w-3.5 h-3.5 shrink-0", isDevEnvironment() ? "text-amber-400" : "text-emerald-400")} />
                      <span className="truncate font-medium">
                        {isDevEnvironment()
                          ? 'Modo Dev: solo lectura en Google Drive'
                          : (formattedLastBackup ? `Última copia: ${formattedLastBackup}` : 'Sincronización activa')}
                      </span>
                    </div>
                  </div>
                ) : (
                  /* Disconnected - Action to connect */
                  <div className="space-y-2.5">
                    {isInIframe ? (
                      <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <p className="text-xs sm:text-sm font-bold text-amber-300 truncate">Google Drive en la nube</p>
                          <p className="text-[10px] sm:text-xs text-zinc-400 leading-tight">Abre en pestaña nueva para conectar con Google</p>
                        </div>
                        <button 
                          onClick={() => window.open(window.location.href, '_blank')}
                          className="px-3.5 py-2 bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 text-xs font-black rounded-lg border border-amber-500/30 flex items-center gap-1.5 transition-all shrink-0 cursor-pointer"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          Abrir
                        </button>
                      </div>
                    ) : onDriveLogin ? (
                      <button
                        onClick={onDriveLogin}
                        className="w-full flex items-center justify-between gap-3 p-3.5 rounded-xl border border-blue-500/30 bg-blue-500/10 hover:bg-blue-500/20 hover:border-blue-500/50 text-zinc-200 transition-all group active:scale-98 cursor-pointer"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="p-2 rounded-lg bg-white/10 group-hover:scale-105 transition-transform shrink-0">
                            <GoogleDriveIcon className="w-5 h-5" />
                          </div>
                          <div className="text-left min-w-0">
                            <div className="text-xs sm:text-sm font-black text-white">Conectar Google Drive</div>
                            <div className="text-[10px] sm:text-xs text-zinc-400 truncate">Guarda y restaura tus partidos en la nube</div>
                          </div>
                        </div>
                        <span className="text-xs font-black text-blue-400 group-hover:translate-x-0.5 transition-transform shrink-0">
                          Conectar →
                        </span>
                      </button>
                    ) : null}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      ) : (
        <>
          <div className="flex flex-col w-full max-w-full">
            {/* Header */}
            <div className="bg-black/20 w-full pt-1 pb-2 px-1 sm:px-2 overflow-hidden rounded-xl border border-white/5">
              {(() => {
                const currentPeriod = match.currentPeriod || 1;
                const hasTeamAUsedTimeoutInPeriod = Boolean(
                  (match.events || []).some((e: MatchEvent) => e.type === 'TIMEOUT' && e.period === currentPeriod && (
                    e.teamId === match.teamAId || (!e.teamId && match.isMyTeamLocal !== false)
                  ))
                );
                const hasTeamBUsedTimeoutInPeriod = Boolean(
                  (match.events || []).some((e: MatchEvent) => e.type === 'TIMEOUT' && e.period === currentPeriod && (
                    e.teamId === match.teamBId || (!e.teamId && match.isMyTeamLocal === false)
                  ))
                );

                return (
                  <>
                    <div className="w-full flex justify-between items-center px-1 mb-1 relative">
                      <span className="text-xs sm:text-sm font-black text-zinc-300 uppercase tracking-wider truncate max-w-[38%]">{getTeamDisplayName(teamA) || t('local')}</span>
                      <button 
                        onClick={() => {
                          if (match.status === 'FINISHED' && onShowFinishAnimation) {
                            onShowFinishAnimation();
                          }
                        }}
                        className={cn(
                          "text-[10px] sm:text-xs font-black uppercase tracking-widest px-2 py-0.5 rounded-md border flex items-center gap-1 transition-all shrink-0 z-10",
                          match.status === 'FINISHED' ? "bg-amber-500/20 text-amber-300 border-amber-500/40 hover:bg-amber-500/30 cursor-pointer shadow-sm" : "bg-zinc-800/80 text-zinc-300 border-white/10"
                        )}
                      >
                        {match.status === 'FINISHED' ? (
                          <>
                            <Trophy size={11} className="text-amber-400 animate-pulse shrink-0" />
                            <span>{t('finish')}</span>
                          </>
                        ) : (
                          `${match.isBreak ? match.currentPeriod + 1 : match.currentPeriod} ${t('part')}`
                        )}
                      </button>
                      <span className="text-xs sm:text-sm font-black text-zinc-300 uppercase tracking-wider truncate max-w-[38%] text-right">{getTeamDisplayName(teamB) || t('visitor')}</span>
                    </div>

                    {/* Main Scoreboard Row: Team A | Score A | Timer | Score B | Team B */}
                    <div className="flex items-center justify-between gap-1 sm:gap-2 w-full max-w-full">
                      
                      {/* Team A (Shield + FoulIndicator + TM) */}
                      <div className="flex flex-col items-center shrink-0 w-[56px] sm:w-[68px]">
                        <button 
                          onClick={() => { setScoreEditTeam('A'); setIsScoreEditModalOpen(true); }}
                          className="w-[52px] h-[52px] sm:w-[62px] sm:h-[62px] flex items-center justify-center relative shrink-0 hover:scale-105 active:scale-95 transition-transform cursor-pointer"
                          title={`Editar goles: ${teamA?.name || 'Local'}`}
                        >
                          {teamA?.logoUrl ? (
                            <img src={teamA.logoUrl} className="w-full h-full object-contain drop-shadow-md" referrerPolicy="no-referrer" alt="" />
                          ) : (
                            <div className="w-full h-full rounded-2xl bg-zinc-800 flex items-center justify-center text-emerald-400 font-black text-xl sm:text-2xl shadow-md">
                              {teamA?.name[0] || 'A'}
                            </div>
                          )}
                        </button>
                        <FoulIndicator count={foulsA} id="A" side="left" />
                        <div 
                          title={hasTeamAUsedTimeoutInPeriod ? (t('timeoutUsedInPeriod') || 'Tiempo muerto consumido') : 'Tiempo muerto disponible'}
                          className={cn(
                            "mt-0.5 text-[8px] font-black px-1 py-0.2 rounded flex items-center gap-0.5 border transition-all select-none",
                            hasTeamAUsedTimeoutInPeriod 
                              ? "bg-zinc-800/80 text-zinc-500 border-zinc-700/50 line-through opacity-60" 
                              : "bg-purple-500/20 text-purple-300 border-purple-500/40"
                          )}
                        >
                          <Timer size={9} className={hasTeamAUsedTimeoutInPeriod ? "text-zinc-500" : "text-purple-400"} />
                          <span>TM</span>
                        </div>
                      </div>

                      {/* Team A Score */}
                      <div className="flex flex-col items-center justify-center shrink-0 min-w-[34px] sm:min-w-[48px]">
                        <button 
                          onClick={() => { setScoreEditTeam('A'); setIsScoreEditModalOpen(true); }}
                          className="text-3xl sm:text-4xl md:text-5xl font-black text-white hover:scale-110 transition-transform leading-none"
                        >
                          {match.scoreA}
                        </button>
                      </div>

                      {/* Timer Block */}
                      <div className="flex-1 min-w-[90px] max-w-[130px] sm:max-w-[160px] flex flex-col items-center justify-center gap-1">
                        
                        {/* Pause Button */}
                        <div className="flex w-full h-[24px] sm:h-[28px] shrink-0">
                          <button 
                            disabled={!isTimerRunning || match.status !== 'LIVE' || match.isBreak}
                            onClick={() => {
                              setIsTimerRunning(false);
                              if (match) {
                                const synced = mergeLiveClockIntoMatch(match) || match;
                                const updatedMatch = { ...synced, status: 'PAUSED' as const };
                                publishLiveClock(
                                  updatedMatch.id,
                                  updatedMatch.duration || 0,
                                  updatedMatch.globalDuration || 0,
                                  false,
                                  Boolean(updatedMatch.isBreak)
                                );
                                setMatch(updatedMatch);
                                updateMatchData(updatedMatch);
                              }
                            }}
                            className={cn(
                              "flex-1 h-full flex items-center justify-center rounded-lg transition-all border",
                              isTimerRunning && match.status === 'LIVE' && !match.isBreak
                                ? "bg-amber-500/20 text-amber-500 border-amber-500/30 hover:bg-amber-500/30 cursor-pointer shadow-sm"
                                : "bg-zinc-800/40 text-zinc-600 border-white/5 cursor-not-allowed opacity-50"
                            )}
                            title={isTimerRunning && match.status === 'LIVE' && !match.isBreak ? "Pausar" : "Pausa inhabilitada (crono parado)"}
                          >
                            <Pause size={12} fill="currentColor" />
                          </button>
                        </div>

                        {/* Timer Display / Button */}
                        <button
                          onClick={async () => {
                            if (match.status === 'FINISHED') {
                              if (onShowFinishAnimation) onShowFinishAnimation();
                              return;
                            }
                            if (match.isBreak) {
                              await advancePeriod(true);
                              return;
                            }
                            
                            if (!isTimerRunning) {
                              // Start / Resume Timer
                              const newRunning = true;
                              setIsTimerRunning(newRunning);
                              if (match) {
                                const synced = mergeLiveClockIntoMatch(match) || match;
                                const updatedMatch = { ...synced };
                                if (synced.status === 'SCHEDULED' || !synced.globalTimerStarted) {
                                  updatedMatch.globalTimerStarted = true;
                                  updatedMatch.status = 'LIVE';
                                  
                                  const starterEvents: MatchEvent[] = [];
                                  
                                  if (synced.currentPeriod === 1 && !(synced.events || []).some((e: MatchEvent) => e.type === 'PERIOD_START')) {
                                    starterEvents.push({
                                      id: Math.random().toString(36).substr(2, 9),
                                      matchId: synced.id,
                                      type: 'PERIOD_START',
                                      period: 1,
                                      timestamp: 0,
                                      realTimestamp: Date.now(),
                                      globalTimestamp: 0
                                    });
                                  }

                                  const addStarters = (lineup: string[] | undefined, teamId: string) => {
                                    (lineup || []).forEach(playerId => {
                                      if (playerId && playerId !== '') {
                                        starterEvents.push({
                                          id: Math.random().toString(36).substr(2, 9),
                                          matchId: synced.id,
                                          type: 'SUB_IN',
                                          playerId,
                                          teamId,
                                          period: 1,
                                          timestamp: 0,
                                          realTimestamp: Date.now(),
                                          isStarter: true
                                        });
                                        starterEvents.push({
                                          id: Math.random().toString(36).substr(2, 9),
                                          matchId: synced.id,
                                          type: 'STARTER',
                                          playerId,
                                          teamId,
                                          period: 1,
                                          timestamp: 0,
                                          realTimestamp: Date.now(),
                                          isStarter: true
                                        });
                                      }
                                    });
                                  };
                                  
                                  if (!(synced.events || []).some((e: MatchEvent) => (e.type === 'SUB_IN' || e.type === 'STARTER') && e.isStarter)) {
                                    const isMyTeamLocal = synced.isMyTeamLocal !== false;
                                    const myTeamId = isMyTeamLocal ? synced.teamAId : synced.teamBId;
                                    const myLineup = isMyTeamLocal ? synced.lineupA : synced.lineupB;
                                    addStarters(myLineup, myTeamId);
                                    
                                    const rivalTeamId = isMyTeamLocal ? synced.teamBId : synced.teamAId;
                                    const rivalLineup = isMyTeamLocal ? synced.lineupB : synced.lineupA;
                                    if (rivalLineup?.some(id => id && id !== '')) {
                                      addStarters(rivalLineup, rivalTeamId);
                                    }
                                  }
                                  
                                  updatedMatch.events = [...starterEvents, ...(updatedMatch.events || [])];
                                } else {
                                  if (synced.status === 'TIMEOUT') {
                                    const timeoutEvents = (updatedMatch.events || []).filter((e: MatchEvent) => e.type === 'TIMEOUT');
                                    const activeTimeoutEvent = timeoutEvents.find(e => e.duration === undefined) 
                                      || [...timeoutEvents].sort((a, b) => (b.realTimestamp || 0) - (a.realTimestamp || 0))[0];
                                    if (activeTimeoutEvent) {
                                      const activeIndex = updatedMatch.events.findIndex(e => e.id === activeTimeoutEvent.id);
                                      if (activeIndex !== -1) {
                                        const duration = Math.floor((Date.now() - activeTimeoutEvent.realTimestamp) / 1000);
                                        updatedMatch.events[activeIndex] = { ...activeTimeoutEvent, duration };
                                      }
                                    }
                                  }
                                  updatedMatch.status = 'LIVE';
                                }
                                publishLiveClock(
                                  updatedMatch.id,
                                  updatedMatch.duration || 0,
                                  updatedMatch.globalDuration || 0,
                                  true,
                                  Boolean(updatedMatch.isBreak)
                                );
                                setMatch(updatedMatch);
                                updateMatchData(updatedMatch);
                              }
                            } else {
                              // End Period
                              if (match.currentPeriod >= (match.settings?.periods || 1)) {
                                if (onRequestEndMatch) {
                                  onRequestEndMatch();
                                } else {
                                  advancePeriod(false);
                                }
                              } else {
                                advancePeriod(false);
                              }
                            }
                          }}
                          className={cn(
                            "w-full flex-1 flex flex-col items-center justify-center rounded-lg border py-1 px-1 transition-colors active:scale-95",
                            match.status === 'TIMEOUT' ? "bg-amber-500/10 border-amber-500/30 text-amber-500" :
                            match.status === 'FINISHED' ? "bg-zinc-800/80 border-white/10 text-white" :
                            !isTimerRunning 
                              ? "bg-emerald-500/20 text-emerald-500 border-emerald-500/50 hover:bg-emerald-500/30"
                              : "bg-red-500/20 text-red-500 border-red-500/50 hover:bg-red-500/30"
                          )}
                          title={!isTimerRunning ? "Iniciar" : "Finalizar Parte"}
                        >
                          <div className={cn(
                            "text-2xl sm:text-3xl md:text-4xl font-black font-mono tabular-nums tracking-tightest leading-none",
                            (!isTimerRunning && match.status === 'PAUSED' && !match.isBreak) ? "animate-pulse text-amber-300" : ""
                          )}>
                            {match.status === 'TIMEOUT' ? formatTime(timeoutElapsed) : formatTime(liveDuration)}
                          </div>
                        </button>
                      </div>

                      {/* Team B Score */}
                      <div className="flex flex-col items-center justify-center shrink-0 min-w-[34px] sm:min-w-[48px]">
                        <button 
                          onClick={() => { setScoreEditTeam('B'); setIsScoreEditModalOpen(true); }}
                          className="text-3xl sm:text-4xl md:text-5xl font-black text-white hover:scale-110 transition-transform leading-none"
                        >
                          {match.scoreB}
                        </button>
                      </div>

                      {/* Team B (Shield + FoulIndicator + TM) */}
                      <div className="flex flex-col items-center shrink-0 w-[56px] sm:w-[68px]">
                        <button 
                          onClick={() => { setScoreEditTeam('B'); setIsScoreEditModalOpen(true); }}
                          className="w-[52px] h-[52px] sm:w-[62px] sm:h-[62px] flex items-center justify-center relative shrink-0 hover:scale-105 active:scale-95 transition-transform cursor-pointer"
                          title={`Editar goles: ${teamB?.name || 'Visitante'}`}
                        >
                          {teamB?.logoUrl ? (
                            <img src={teamB.logoUrl} className="w-full h-full object-contain drop-shadow-md" referrerPolicy="no-referrer" alt="" />
                          ) : (
                            <div className="w-full h-full rounded-2xl bg-zinc-800 flex items-center justify-center text-blue-400 font-black text-xl sm:text-2xl shadow-md">
                              {teamB?.name[0] || 'B'}
                            </div>
                          )}
                        </button>
                        <FoulIndicator count={foulsB} id="B" side="right" />
                        <div 
                          title={hasTeamBUsedTimeoutInPeriod ? (t('timeoutUsedInPeriod') || 'Tiempo muerto consumido') : 'Tiempo muerto disponible'}
                          className={cn(
                            "mt-0.5 text-[8px] font-black px-1 py-0.2 rounded flex items-center gap-0.5 border transition-all select-none",
                            hasTeamBUsedTimeoutInPeriod 
                              ? "bg-zinc-800/80 text-zinc-500 border-zinc-700/50 line-through opacity-60" 
                              : "bg-purple-500/20 text-purple-300 border-purple-500/40"
                          )}
                        >
                          <Timer size={9} className={hasTeamBUsedTimeoutInPeriod ? "text-zinc-500" : "text-purple-400"} />
                          <span>TM</span>
                        </div>
                      </div>
                    </div>
                  </>
                );
              })()}
            </div>
            
            {/* Real Clock Marks Bar under crono - Toggleable in Settings (Pista) */}
            {showRealClockInLive && (
              <div className="w-full bg-zinc-900/95 border-t border-white/10 px-2.5 sm:px-3 py-1.5 flex items-center gap-2 overflow-x-auto no-scrollbar shrink-0 text-xs shadow-inner">
                {/* Live Real Clock Badge */}
                <RealClockBadge />

                <div className="h-4 w-[1px] bg-white/10 shrink-0" />

                <div className="flex items-center gap-1 text-zinc-400 font-bold shrink-0 text-[10px] uppercase tracking-wider">
                  <span>Marcas:</span>
                </div>

                {/* Real Clock Marks sequence */}
                <div className="flex items-center gap-1.5 flex-nowrap min-w-0">
                  {allRealClockMarks.length > 0 ? (
                    allRealClockMarks.map((mark, i) => (
                      <span 
                        key={`real-mark-${i}-${mark.timestamp}`} 
                        className="px-2 py-0.5 rounded-lg bg-zinc-950/90 text-zinc-200 border border-white/15 font-mono text-[11px] font-bold flex items-center gap-1 shrink-0 shadow-sm hover:border-emerald-500/40 transition-colors"
                        title={`${mark.time} - ${mark.label}`}
                      >
                        <span className="text-emerald-400 font-black">{mark.time}</span>
                        {mark.label && (
                          <span className="text-zinc-400 text-[10px] font-sans font-medium">({mark.label})</span>
                        )}
                        {i < allRealClockMarks.length - 1 && (
                          <span className="text-zinc-600 ml-0.5">,</span>
                        )}
                      </span>
                    ))
                  ) : (
                    <span className="text-[11px] text-zinc-500 italic flex items-center gap-1 truncate">
                      Presiona el crono para registrar la 1ª marca (HH:MM)
                    </span>
                  )}
                </div>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
};

export const LiveMatchView = React.memo(LiveMatchViewComponent);

