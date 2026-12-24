import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { User, UserMinus, ArrowRightLeft, Shield, Trophy } from 'lucide-react';
import { Player, Team, MatchEvent, LiveAvatarSettings, DEFAULT_LIVE_AVATAR_SETTINGS, LiveViewLayout, getResolvedFatigueRedMinutes } from '../types';
import { cn } from '../lib/utils';
import { useTranslation } from '../translations';
import { SubstitutionLine } from './SubstitutionLine';
import QuickSubRadialMenu from './QuickSubRadialMenu';
import { STANDARD_FORMATIONS } from './TacticsEditor';
import { formatPlayerNameWithSurname, getAvatarText } from '../lib/playerNameUtils';
import { SoccerBallIcon } from './SoccerBallIcon';
import { useLiveClockForMatch } from '../lib/liveClockStore';

/**
 * Realistic Futsal Goal with Net and Red-White Striped Posts/Crossbar
 * Matches the visual design from LiveViewC
 */
const FutsalGoal: React.FC<{ orientation: 'top' | 'bottom' | 'left' | 'right'; className?: string }> = ({ orientation, className }) => {
  const patternId = `futsal-pitch-net-${orientation}`;
  
  if (orientation === 'bottom') {
    return (
      <svg 
        className={cn("w-[28%] min-w-[125px] sm:min-w-[140px] h-[22%] min-h-[72px] sm:min-h-[88px] pointer-events-none z-0 overflow-visible", className)}
        viewBox="0 0 140 90"
        preserveAspectRatio="none"
      >
        <defs>
          <pattern id={patternId} width="8" height="8" patternUnits="userSpaceOnUse">
            <path d="M 0 4 L 4 0 L 8 4 L 4 8 Z" fill="none" stroke="#ffffff" strokeWidth="0.8" strokeOpacity="0.4" />
          </pattern>
        </defs>
        {/* Net Background */}
        <rect x="0" y="0" width="140" height="90" fill="rgba(0, 0, 0, 0.35)" rx="4" />
        <rect x="0" y="0" width="140" height="90" fill={`url(#${patternId})`} rx="4" />
        
        {/* Top Crossbar */}
        <line x1="0" y1="0" x2="140" y2="0" stroke="#ffffff" strokeWidth="4.5" strokeLinecap="round" />
        <line x1="25" y1="0" x2="50" y2="0" stroke="#ef4444" strokeWidth="4.5" />
        <line x1="90" y1="0" x2="115" y2="0" stroke="#ef4444" strokeWidth="4.5" />
        
        {/* Left Post */}
        <line x1="0" y1="0" x2="0" y2="90" stroke="#ffffff" strokeWidth="4.5" strokeLinecap="round" />
        <line x1="0" y1="25" x2="0" y2="50" stroke="#ef4444" strokeWidth="4.5" />
        <line x1="0" y1="70" x2="0" y2="90" stroke="#ef4444" strokeWidth="4.5" />
        
        {/* Right Post */}
        <line x1="140" y1="0" x2="140" y2="90" stroke="#ffffff" strokeWidth="4.5" strokeLinecap="round" />
        <line x1="140" y1="25" x2="140" y2="50" stroke="#ef4444" strokeWidth="4.5" />
        <line x1="140" y1="70" x2="140" y2="90" stroke="#ef4444" strokeWidth="4.5" />
        
        {/* Goal Line */}
        <line x1="0" y1="90" x2="140" y2="90" stroke="#ffffff" strokeWidth="4" />
      </svg>
    );
  }

  if (orientation === 'top') {
    return (
      <svg 
        className={cn("w-[28%] min-w-[125px] sm:min-w-[140px] h-[22%] min-h-[72px] sm:min-h-[88px] pointer-events-none z-0 overflow-visible", className)}
        viewBox="0 0 140 90"
        preserveAspectRatio="none"
      >
        <defs>
          <pattern id={patternId} width="8" height="8" patternUnits="userSpaceOnUse">
            <path d="M 0 4 L 4 0 L 8 4 L 4 8 Z" fill="none" stroke="#ffffff" strokeWidth="0.8" strokeOpacity="0.4" />
          </pattern>
        </defs>
        {/* Net Background */}
        <rect x="0" y="0" width="140" height="90" fill="rgba(0, 0, 0, 0.35)" rx="4" />
        <rect x="0" y="0" width="140" height="90" fill={`url(#${patternId})`} rx="4" />
        
        {/* Goal Line */}
        <line x1="0" y1="0" x2="140" y2="0" stroke="#ffffff" strokeWidth="4" />
        
        {/* Left Post */}
        <line x1="0" y1="0" x2="0" y2="90" stroke="#ffffff" strokeWidth="4.5" strokeLinecap="round" />
        <line x1="0" y1="20" x2="0" y2="45" stroke="#ef4444" strokeWidth="4.5" />
        <line x1="0" y1="65" x2="0" y2="90" stroke="#ef4444" strokeWidth="4.5" />
        
        {/* Right Post */}
        <line x1="140" y1="0" x2="140" y2="90" stroke="#ffffff" strokeWidth="4.5" strokeLinecap="round" />
        <line x1="140" y1="20" x2="140" y2="45" stroke="#ef4444" strokeWidth="4.5" />
        <line x1="140" y1="65" x2="140" y2="90" stroke="#ef4444" strokeWidth="4.5" />
        
        {/* Crossbar */}
        <line x1="0" y1="90" x2="140" y2="90" stroke="#ffffff" strokeWidth="4.5" strokeLinecap="round" />
        <line x1="25" y1="90" x2="50" y2="90" stroke="#ef4444" strokeWidth="4.5" />
        <line x1="90" y1="90" x2="115" y2="90" stroke="#ef4444" strokeWidth="4.5" />
      </svg>
    );
  }

  if (orientation === 'left') {
    return (
      <svg 
        className={cn("w-[22%] min-w-[72px] sm:min-w-[88px] h-[28%] min-h-[125px] sm:min-h-[140px] pointer-events-none z-0 overflow-visible", className)}
        viewBox="0 0 90 140"
        preserveAspectRatio="none"
      >
        <defs>
          <pattern id={patternId} width="8" height="8" patternUnits="userSpaceOnUse">
            <path d="M 0 4 L 4 0 L 8 4 L 4 8 Z" fill="none" stroke="#ffffff" strokeWidth="0.8" strokeOpacity="0.4" />
          </pattern>
        </defs>
        <rect x="0" y="0" width="90" height="140" fill="rgba(0, 0, 0, 0.35)" rx="4" />
        <rect x="0" y="0" width="90" height="140" fill={`url(#${patternId})`} rx="4" />
        {/* Goal Line */}
        <line x1="0" y1="0" x2="0" y2="140" stroke="#ffffff" strokeWidth="4" />
        {/* Top Post */}
        <line x1="0" y1="0" x2="90" y2="0" stroke="#ffffff" strokeWidth="4.5" strokeLinecap="round" />
        <line x1="20" y1="0" x2="45" y2="0" stroke="#ef4444" strokeWidth="4.5" />
        <line x1="65" y1="0" x2="90" y2="0" stroke="#ef4444" strokeWidth="4.5" />
        {/* Bottom Post */}
        <line x1="0" y1="140" x2="90" y2="140" stroke="#ffffff" strokeWidth="4.5" strokeLinecap="round" />
        <line x1="20" y1="140" x2="45" y2="140" stroke="#ef4444" strokeWidth="4.5" />
        <line x1="65" y1="140" x2="90" y2="140" stroke="#ef4444" strokeWidth="4.5" />
        {/* Crossbar */}
        <line x1="90" y1="0" x2="90" y2="140" stroke="#ffffff" strokeWidth="4.5" strokeLinecap="round" />
        <line x1="90" y1="25" x2="90" y2="50" stroke="#ef4444" strokeWidth="4.5" />
        <line x1="90" y1="90" x2="90" y2="115" stroke="#ef4444" strokeWidth="4.5" />
      </svg>
    );
  }

  // right
  return (
    <svg 
      className={cn("w-[22%] min-w-[72px] sm:min-w-[88px] h-[28%] min-h-[125px] sm:min-h-[140px] pointer-events-none z-0 overflow-visible", className)}
      viewBox="0 0 90 140"
      preserveAspectRatio="none"
    >
      <defs>
        <pattern id={patternId} width="8" height="8" patternUnits="userSpaceOnUse">
          <path d="M 0 4 L 4 0 L 8 4 L 4 8 Z" fill="none" stroke="#ffffff" strokeWidth="0.8" strokeOpacity="0.4" />
        </pattern>
      </defs>
      <rect x="0" y="0" width="90" height="140" fill="rgba(0, 0, 0, 0.35)" rx="4" />
      <rect x="0" y="0" width="90" height="140" fill={`url(#${patternId})`} rx="4" />
      {/* Crossbar */}
      <line x1="0" y1="0" x2="0" y2="140" stroke="#ffffff" strokeWidth="4.5" strokeLinecap="round" />
      <line x1="0" y1="25" x2="0" y2="50" stroke="#ef4444" strokeWidth="4.5" />
      <line x1="0" y1="90" x2="0" y2="115" stroke="#ef4444" strokeWidth="4.5" />
      {/* Top Post */}
      <line x1="0" y1="0" x2="90" y2="0" stroke="#ffffff" strokeWidth="4.5" strokeLinecap="round" />
      <line x1="45" y1="0" x2="70" y2="0" stroke="#ef4444" strokeWidth="4.5" />
      {/* Bottom Post */}
      <line x1="0" y1="140" x2="90" y2="140" stroke="#ffffff" strokeWidth="4.5" strokeLinecap="round" />
      <line x1="45" y1="140" x2="70" y2="140" stroke="#ef4444" strokeWidth="4.5" />
      {/* Goal Line */}
      <line x1="90" y1="0" x2="90" y2="140" stroke="#ffffff" strokeWidth="4" />
    </svg>
  );
};

interface PitchPlayerProps {
  id?: string;
  player: Player;
  isHome: boolean;
  onSwap: (playerId: string, targetId?: string) => void;
  isPending?: boolean;
  isSelected?: boolean;
  matchStats?: { timePlayed: number; entryCount?: number };
  matchEvents?: MatchEvent[];
  isOnPitch?: boolean;
  onLongPress?: (id: string) => void;
  onUncall?: (id: string) => void;
  avatarSettings?: LiveAvatarSettings;
  teamAvatarDisplayMode?: 'firstName' | 'firstSurname' | 'fullName' | 'alias';
  currentMatchTime?: number;
  teamAverageTimePlayed?: number;
  isLeastMinutesOnBench?: boolean;
  isBenchReady?: boolean;
  forceFullScale?: boolean;
  isGkPosition?: boolean;
  disableStatusTrafficLight?: boolean;
  viewingTeamId?: string;
  isUncalled?: boolean;
  disableLayoutAnimation?: boolean;
  isCaptain?: boolean;
  matchPlayerNumber?: number;
  onDoubleClick?: (id: string) => void;
  matchId?: string;
}

export function parsePositionToAngle(posString?: string | number, fallbackAngle = 0): number {
  if (posString === undefined || posString === null) return fallbackAngle;
  if (typeof posString === 'number') return posString;
  if (posString.endsWith('h')) {
    const hours = parseInt(posString.replace('h', ''), 10);
    if (!isNaN(hours)) return (hours % 12) * 30;
  }
  switch (posString) {
    case 'top': case '12h': return 0;
    case 'top-right': case '2h': return 60;
    case 'right': case '3h': return 90;
    case 'bottom-right': case '4h': return 120;
    case 'bottom': case '6h': return 180;
    case 'bottom-left': case '7h': return 210;
    case 'left-mid': case 'left': case '9h': return 270;
    case 'top-left': case '10h': return 300;
    default:
      const num = parseInt(posString, 10);
      return !isNaN(num) ? num : fallbackAngle;
  }
}

export function getBadgeOrbitStyle(angleInDegrees: number, radiusPx = 37): React.CSSProperties {
  const rad = ((angleInDegrees - 90) * Math.PI) / 180;
  const cx = 50 + (radiusPx / 70) * 100 * Math.cos(rad);
  const cy = 50 + (radiusPx / 70) * 100 * Math.sin(rad);
  return {
    position: 'absolute',
    left: `${cx}%`,
    top: `${cy}%`,
    transform: 'translate(-50%, -50%)',
  };
}

const getNumberPositionClass = (pos?: string) => {
  switch (pos) {
    case 'top-left': return 'absolute -top-1 -left-1';
    case 'top-right': return 'absolute -top-1 -right-1';
    case 'bottom-right': return 'absolute bottom-1 -right-1';
    case 'bottom-left':
    default:
      return 'absolute bottom-0 -left-1';
  }
};

const getEntryPositionClass = (pos?: string) => {
  switch (pos) {
    case 'top-left': return 'absolute -top-1 -left-0.5';
    case 'bottom-left': return 'absolute -bottom-1 -left-1';
    case 'left-mid': return 'absolute top-[24px] -left-1.5';
    case '10h':
    default:
      return 'absolute top-[18px] -left-1.5'; // lowered down along the circle arc (between top name arc and bottom dorsal)
  }
};

const formatTime = (seconds: number) => {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
};

const PitchPlayerComponent: React.FC<PitchPlayerProps> = ({ 
  id, 
  player, 
  isHome, 
  onSwap, 
  isPending, 
  isSelected, 
  matchStats, 
  matchEvents, 
  isOnPitch = false, 
  onLongPress,
  onUncall,
  avatarSettings = DEFAULT_LIVE_AVATAR_SETTINGS,
  teamAvatarDisplayMode,
  currentMatchTime,
  teamAverageTimePlayed,
  isLeastMinutesOnBench,
  isBenchReady,
  forceFullScale = false,
  isGkPosition,
  disableStatusTrafficLight = false,
  viewingTeamId,
  isUncalled,
  disableLayoutAnimation = false,
  isCaptain,
  matchPlayerNumber,
  onDoubleClick,
  matchId
}) => {
  const resolvedMatchId = React.useMemo(
    () => matchId || matchEvents?.find(e => e?.matchId)?.matchId || null,
    [matchId, matchEvents]
  );
  const liveClock = useLiveClockForMatch(resolvedMatchId);

  if (!player || !player.id) return null;

  const propMatchTime = typeof currentMatchTime === 'number' && Number.isFinite(currentMatchTime) ? currentMatchTime : 0;
  const isLiveTickActive = Boolean(
    liveClock &&
    resolvedMatchId &&
    liveClock.matchId === resolvedMatchId &&
    liveClock.isRunning &&
    !liveClock.isBreak
  );
  const effectiveMatchTime = isLiveTickActive ? Math.max(propMatchTime, liveClock!.duration) : propMatchTime;
  const liveDelta = isLiveTickActive ? Math.max(0, liveClock!.duration - propMatchTime) : 0;
  const effectiveTimePlayed = (matchStats?.timePlayed || 0) + (isOnPitch ? liveDelta : 0);

  const effectiveNumber = matchPlayerNumber !== undefined ? matchPlayerNumber : player.number;
  const isUncalledPlayer = Boolean(isUncalled || player.status === 'uncalled');

  const stats = React.useMemo(() => {
    if (!matchEvents || !player?.id) return { yellowCards: 0, redCards: 0, goals: 0 };
    
    let yellowCards = 0;
    let redCards = 0;
    let goals = 0;
    
    for (const e of matchEvents) {
      if (e && e.playerId === player.id) {
        if (e.type === 'YELLOW_CARD') yellowCards++;
        else if (e.type === 'RED_CARD') redCards++;
        else if (e.type === 'GOAL') goals++;
      }
    }
    
    return { yellowCards, redCards, goals };
  }, [matchEvents, player?.id]);

  const { yellowCards, redCards, goals } = stats;
  const entryCount = matchStats?.entryCount || 0;

  const currentSettings = {
    ...DEFAULT_LIVE_AVATAR_SETTINGS,
    ...avatarSettings,
    ...(teamAvatarDisplayMode ? { avatarDisplayMode: teamAvatarDisplayMode } : {})
  };

  // Precompute last entry timestamp on pitch when events change (avoids scanning matchEvents every second)
  const lastInTimeMemo = React.useMemo(() => {
    if (!isOnPitch || !matchEvents || matchEvents.length === 0) return 0;

    let currentPeriodNum: number | undefined;
    for (let i = matchEvents.length - 1; i >= 0; i--) {
      const e = matchEvents[i];
      if (e && (e.type === 'PERIOD_START' || e.type === 'PERIOD_END')) {
        currentPeriodNum = e.period;
        break;
      }
    }

    let lastExitTime: number | null = null;
    let maxInTime = -1;
    let maxInAfterExit = -1;

    for (let i = 0; i < matchEvents.length; i++) {
      const e = matchEvents[i];
      if (!e || typeof e.timestamp !== 'number') continue;
      if (currentPeriodNum !== undefined && e.period !== currentPeriodNum && e.period) continue;
      if (
        (e.type === 'SUB_OUT' && e.playerId === player.id) ||
        (e.type === 'SUBSTITUTION' && e.relatedPlayerId === player.id)
      ) {
        if (lastExitTime === null || e.timestamp > lastExitTime) {
          lastExitTime = e.timestamp;
        }
      }
    }

    for (let i = 0; i < matchEvents.length; i++) {
      const e = matchEvents[i];
      if (!e || typeof e.timestamp !== 'number') continue;
      if (currentPeriodNum !== undefined && e.period !== currentPeriodNum && e.period) continue;
      const isEntry =
        ((e.type === 'STARTER' || (e.type === 'CONVOCADO' && e.isStarter)) && e.playerId === player.id) ||
        (e.type === 'SUB_IN' && e.playerId === player.id) ||
        (e.type === 'SUBSTITUTION' && e.playerId === player.id);
      if (isEntry) {
        if (e.timestamp > maxInTime) maxInTime = e.timestamp;
        if (lastExitTime !== null && e.timestamp >= lastExitTime && e.timestamp > maxInAfterExit) {
          maxInAfterExit = e.timestamp;
        }
      }
    }

    if (lastExitTime !== null) {
      return maxInAfterExit >= 0 ? maxInAfterExit : lastExitTime;
    }
    return maxInTime >= 0 ? maxInTime : 0;
  }, [matchEvents, isOnPitch, player.id]);

  // Calculate current shift duration on pitch in seconds in O(1)
  const shiftDuration = React.useMemo(() => {
    if (!isOnPitch) return 0;
    const clampedLastIn = Math.min(lastInTimeMemo, effectiveMatchTime);
    return Math.max(0, effectiveMatchTime - clampedLastIn);
  }, [isOnPitch, lastInTimeMemo, effectiveMatchTime]);

  const isGoalkeeper = isGkPosition !== undefined
    ? isGkPosition
    : (player.position === 'GK' || (player.position as string)?.toUpperCase() === 'PORTERO');

  // Red card check: players who received a red card are expelled/blocked and must be excluded from the status traffic light
  const hasRedCard = redCards > 0 || ((matchStats as any)?.redCards || 0) > 0;

  const showFatigue = !disableStatusTrafficLight && currentSettings.showFatigueIndicator !== false;
  const showFairPlay = !disableStatusTrafficLight && currentSettings.showFairPlayHighlight !== false;
  const fatigueMode = currentSettings.fatigueMode || 'mixed';
  const yellowMinutes = currentSettings.fatigueThresholdMinutes || 5;
  const redMinutes = getResolvedFatigueRedMinutes(yellowMinutes, currentSettings.fatigueRedThresholdMinutes);
  const fatigueThresholdSeconds = yellowMinutes * 60;

  // Window in yellow before turning red (controlled directly by red threshold minutes)
  const redThresholdSeconds = redMinutes * 60;
  const yellowWarningWindowSeconds = Math.max(60, redThresholdSeconds - fatigueThresholdSeconds);

  const fatigueLevel = React.useMemo(() => {
    if (disableStatusTrafficLight || !isOnPitch || !showFatigue || isGoalkeeper || hasRedCard) return null;

    const accumulatedTime = effectiveTimePlayed;
    const avgTime = teamAverageTimePlayed || 0;
    const activeTime = shiftDuration;

    // Mode 1: 'shift' (Físico por turno actual) - ignores accumulated match minutes
    if (fatigueMode === 'shift') {
      if (activeTime < fatigueThresholdSeconds) return 'fresh';
      if (activeTime < redThresholdSeconds) return 'moderate';
      return 'fatigued';
    }

    // Mode 2: 'fairplay' (Reparto por minutos totales) - accelerates warning/exit for overplayed players
    if (fatigueMode === 'fairplay' && avgTime > 60) {
      const surplus = accumulatedTime - avgTime;
      const redSurplusThreshold = Math.max(90, Math.round(fatigueThresholdSeconds * 0.6));
      if (surplus >= redSurplusThreshold && activeTime >= Math.max(60, Math.round(fatigueThresholdSeconds * 0.4))) {
        return 'fatigued';
      }
      if ((surplus >= 30 && activeTime >= 45) || activeTime >= Math.round(fatigueThresholdSeconds * 0.85)) {
        return activeTime >= redThresholdSeconds ? 'fatigued' : 'moderate';
      }
      if (activeTime >= redThresholdSeconds) return 'fatigued';
      return 'fresh';
    }

    // Mode 3: 'mixed' (Mixto equilibrado) - turn threshold + penalty if significantly over average
    if (activeTime < fatigueThresholdSeconds) {
      return 'fresh';
    }

    const hasHighTotalTime = avgTime > 120 && accumulatedTime > avgTime * 1.3;
    const effectiveRedThreshold = hasHighTotalTime 
      ? fatigueThresholdSeconds + Math.max(40, Math.round(yellowWarningWindowSeconds * 0.6))
      : redThresholdSeconds;

    if (activeTime < effectiveRedThreshold) {
      return 'moderate';
    }

    return 'fatigued';
  }, [disableStatusTrafficLight, isOnPitch, showFatigue, isGoalkeeper, hasRedCard, fatigueMode, shiftDuration, fatigueThresholdSeconds, redThresholdSeconds, yellowWarningWindowSeconds, effectiveTimePlayed, teamAverageTimePlayed]);

  // Cache last exit timestamp independently of currentMatchTime
  const lastBenchExitMemo = React.useMemo(() => {
    if (isOnPitch || isGoalkeeper || hasRedCard || !matchEvents || matchEvents.length === 0) {
      return { lastExitTimestamp: null as number | null, lastExitRealTimestamp: null as number | null };
    }
    let lastExitTimestamp: number | null = null;
    let lastExitRealTimestamp: number | null = null;

    for (let i = 0; i < matchEvents.length; i++) {
      const e = matchEvents[i];
      if (!e) continue;
      const isExit = (e.type === 'SUB_OUT' && e.playerId === player.id) ||
                     (e.type === 'SUBSTITUTION' && e.relatedPlayerId === player.id);
      if (isExit) {
        const t = typeof e.timestamp === 'number' ? e.timestamp : 0;
        const rt = typeof e.realTimestamp === 'number' ? e.realTimestamp : 0;
        if (
          lastExitTimestamp === null ||
          t > lastExitTimestamp ||
          (t === lastExitTimestamp && rt > (lastExitRealTimestamp || 0))
        ) {
          lastExitTimestamp = t;
          lastExitRealTimestamp = rt;
        }
      }
    }
    return { lastExitTimestamp, lastExitRealTimestamp };
  }, [isOnPitch, isGoalkeeper, hasRedCard, matchEvents, player.id]);

  // Check whether player on the bench has completed recovery time (minRestSeconds)
  const hasPassedBenchRecovery = React.useMemo(() => {
    if (isOnPitch || isGoalkeeper || hasRedCard) return false;
    const { lastExitTimestamp, lastExitRealTimestamp } = lastBenchExitMemo;
    if (lastExitTimestamp === null) {
      return true;
    }
    const baseMinRest = currentSettings.minRestSeconds ?? 90;
    const minRestSeconds = fatigueMode === 'fairplay' ? Math.min(45, baseMinRest) : baseMinRest;
    const matchTimeSinceExit = Math.max(0, effectiveMatchTime - lastExitTimestamp);
    const realSecondsSinceExit = lastExitRealTimestamp
      ? Math.max(0, (Date.now() - lastExitRealTimestamp) / 1000)
      : Infinity;
    const hasRestedInRealTime = realSecondsSinceExit >= Math.max(120, minRestSeconds * 1.5);

    return matchTimeSinceExit >= minRestSeconds || hasRestedInRealTime;
  }, [isOnPitch, isGoalkeeper, hasRedCard, lastBenchExitMemo, currentSettings.minRestSeconds, fatigueMode, effectiveMatchTime]);

  // Green candidate: on bench, fair play enabled, least minutes played and rested (outfield only, no red cards)
  const isFairPlayCandidate = !isOnPitch && !isGoalkeeper && !hasRedCard && showFairPlay && !!isLeastMinutesOnBench;

  // Yellow candidate: on bench, fair play enabled, NOT least minutes, but has completed recovery time (outfield only, no red cards)
  const isBenchYellowCandidate = !isOnPitch && !isGoalkeeper && !hasRedCard && showFairPlay && !isLeastMinutesOnBench && (
    isBenchReady !== undefined ? isBenchReady : hasPassedBenchRecovery
  );

  const [isDragging, setIsDragging] = useState(false);

  const longPressTimer = React.useRef<NodeJS.Timeout | null>(null);
  const longPressResetTimer = React.useRef<NodeJS.Timeout | null>(null);
  const pressStartCoords = React.useRef<{ x: number; y: number } | null>(null);
  const isLongPress = React.useRef(false);
  const touchStartPosRef = React.useRef<{ x: number; y: number } | null>(null);
  const touchMovedRef = React.useRef(false);
  const lastTouchTapRef = React.useRef<{ time: number; x: number; y: number }>({ time: 0, x: 0, y: 0 });
  const lastTouchEndTimeRef = React.useRef<number>(0);
  const suppressClickUntilRef = React.useRef<number>(0);
  const suppressDoubleClickUntilRef = React.useRef<number>(0);

  const executeDoubleAction = () => {
    if (hasRedCard) return;
    if (onDoubleClick) {
      onDoubleClick(player.id);
    } else {
      onSwap(player.id, isOnPitch ? 'BENCH' : 'PITCH');
    }
  };

  const cancelPress = React.useCallback(() => {
    if (longPressTimer.current) {
      clearTimeout(longPressTimer.current);
      longPressTimer.current = null;
    }
    pressStartCoords.current = null;
  }, []);

  React.useEffect(() => {
    return () => {
      if (longPressTimer.current) clearTimeout(longPressTimer.current);
      if (longPressResetTimer.current) clearTimeout(longPressResetTimer.current);
    };
  }, []);

  const handleDragStart = (e: React.DragEvent) => {
    cancelPress();
    setIsDragging(true);
    try {
      e.dataTransfer.setData('text/plain', player.id);
      e.dataTransfer.setData('playerId', player.id);
    } catch (_) {
      try { e.dataTransfer.setData('text', player.id); } catch (err) {}
    }
  };

  const handleDragEnd = () => {
    setIsDragging(false);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const draggedPlayerId = e.dataTransfer.getData('playerId') || e.dataTransfer.getData('text/plain') || e.dataTransfer.getData('text');
    if (draggedPlayerId && draggedPlayerId !== player.id) {
      onSwap(draggedPlayerId, player.id);
    }
  };

  const startPress = (e: React.TouchEvent | React.MouseEvent) => {
    if (hasRedCard || !onLongPress) return;
    cancelPress();
    if (longPressResetTimer.current) {
      clearTimeout(longPressResetTimer.current);
      longPressResetTimer.current = null;
    }
    isLongPress.current = false;

    if ('touches' in e && e.touches.length > 0) {
      pressStartCoords.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    } else if ('clientX' in e) {
      pressStartCoords.current = { x: e.clientX, y: e.clientY };
    }

    longPressTimer.current = setTimeout(() => {
      longPressTimer.current = null;
      pressStartCoords.current = null;
      isLongPress.current = true;
      lastTouchTapRef.current.time = 0;
      try { if (navigator.vibrate) navigator.vibrate(50); } catch (_) {}
      onLongPress(player.id);
      longPressResetTimer.current = setTimeout(() => {
        isLongPress.current = false;
      }, 450);
    }, 480);
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    const touch = e.touches[0];
    if (!touch) return;
    if (touchStartPosRef.current) {
      const tapDist = Math.hypot(touch.clientX - touchStartPosRef.current.x, touch.clientY - touchStartPosRef.current.y);
      if (tapDist > 18) {
        touchMovedRef.current = true;
        lastTouchTapRef.current.time = 0;
      }
    }
    if (!pressStartCoords.current || !longPressTimer.current) return;
    const dist = Math.hypot(touch.clientX - pressStartCoords.current.x, touch.clientY - pressStartCoords.current.y);
    if (dist > 12) {
      cancelPress();
    }
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (Date.now() - lastTouchEndTimeRef.current < 800) return;
    if (!pressStartCoords.current || !longPressTimer.current) return;
    const dist = Math.hypot(e.clientX - pressStartCoords.current.x, e.clientY - pressStartCoords.current.y);
    if (dist > 10) {
      cancelPress();
    }
  };

  const getAvatarBorderClass = () => {
    if (hasRedCard) {
      return "border-red-600/70 opacity-60 grayscale-[35%]";
    }
    if (isSelected) return "border-emerald-500 shadow-[0_0_20px_rgba(16,185,129,0.8)] scale-110 z-20";
    if (isPending) {
      return isHome 
        ? "border-blue-500 shadow-[0_0_15px_rgba(59,130,246,0.5)] ring-4 ring-blue-500/20" 
        : "border-red-500 shadow-[0_0_15px_rgba(239,68,68,0.5)] ring-4 ring-red-500/20";
    }
    if (isOnPitch && showFatigue && !isGoalkeeper && !hasRedCard && fatigueLevel) {
      if (fatigueLevel === 'fatigued') {
        return "border-red-500 shadow-[0_0_20px_rgba(239,68,68,0.95)] ring-2 ring-red-500/70 animate-pulse";
      }
      if (fatigueLevel === 'moderate') {
        return "border-yellow-400 shadow-[0_0_18px_rgba(250,204,21,0.95)] ring-2 ring-yellow-400/60";
      }
      return "border-emerald-500 shadow-[0_0_12px_rgba(16,185,129,0.7)] ring-1 ring-emerald-500/30";
    }
    if (!disableStatusTrafficLight && !hasRedCard && isFairPlayCandidate) {
      return "border-emerald-400 shadow-[0_0_24px_rgba(52,211,153,1)] ring-4 ring-emerald-400/60";
    }
    if (!disableStatusTrafficLight && !hasRedCard && isBenchYellowCandidate) {
      return "border-yellow-400 shadow-[0_0_20px_rgba(250,204,21,0.9)] ring-3 ring-yellow-400/60";
    }
    return isHome ? "border-blue-500 group-hover:border-blue-400" : "border-red-500 group-hover:border-red-400";
  };

  return (
    <motion.div
      id={id || `player-${player.id}`}
      data-player-id={player.id}
      data-on-pitch={isOnPitch ? "true" : "false"}
      layoutId={disableLayoutAnimation ? undefined : `player-avatar-${player.id}`}
      layout={disableLayoutAnimation ? false : "position"}
      initial={false}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      whileHover={{ scale: 1.04 }}
      transition={{
        type: "spring",
        stiffness: 170,
        damping: 22,
        mass: 0.8
      }}
      onTouchStart={(e) => {
        if (e.touches && e.touches.length > 0) {
          touchStartPosRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
        }
        touchMovedRef.current = false;
        startPress(e);
      }}
      onTouchEnd={(e) => {
        const now = Date.now();
        lastTouchEndTimeRef.current = now;
        cancelPress();
        setIsDragging(false);
        if (isLongPress.current) {
          e.preventDefault();
          lastTouchTapRef.current.time = 0;
          touchStartPosRef.current = null;
          setTimeout(() => {
            isLongPress.current = false;
          }, 50);
          return;
        }
        const wasMoved = touchMovedRef.current;
        const startPos = touchStartPosRef.current;
        touchStartPosRef.current = null;
        touchMovedRef.current = false;
        if (wasMoved || hasRedCard) {
          lastTouchTapRef.current.time = 0;
          return;
        }
        const touch = e.changedTouches && e.changedTouches.length > 0 ? e.changedTouches[0] : null;
        const endX = touch ? touch.clientX : (startPos?.x ?? 0);
        const endY = touch ? touch.clientY : (startPos?.y ?? 0);
        const prevTap = lastTouchTapRef.current;
        const dt = now - prevTap.time;
        const dist = Math.hypot(endX - prevTap.x, endY - prevTap.y);
        if (prevTap.time > 0 && dt <= 420 && dist <= 64) {
          lastTouchTapRef.current = { time: 0, x: 0, y: 0 };
          suppressClickUntilRef.current = now + 500;
          suppressDoubleClickUntilRef.current = now + 600;
          e.stopPropagation();
          executeDoubleAction();
          return;
        }
        lastTouchTapRef.current = { time: now, x: endX, y: endY };
      }}
      onTouchMove={handleTouchMove}
      onTouchCancel={() => {
        cancelPress();
        setIsDragging(false);
        isLongPress.current = false;
        touchStartPosRef.current = null;
        touchMovedRef.current = false;
        lastTouchTapRef.current.time = 0;
      }}
      onMouseDown={(e) => {
        if (Date.now() - lastTouchEndTimeRef.current < 800) return;
        startPress(e);
      }}
      onMouseMove={handleMouseMove}
      onMouseUp={() => {
        if (Date.now() - lastTouchEndTimeRef.current < 800) return;
        cancelPress();
        setIsDragging(false);
        if (isLongPress.current) {
          setTimeout(() => {
            isLongPress.current = false;
          }, 50);
        }
      }}
      onMouseLeave={cancelPress}
      onContextMenu={(e) => {
        if (onLongPress && !hasRedCard) {
          e.preventDefault();
          e.stopPropagation();
        }
      }}
      onClick={(e) => {
        if (hasRedCard) {
          e.stopPropagation();
          return;
        }
        if (Date.now() < suppressClickUntilRef.current) {
          e.preventDefault();
          e.stopPropagation();
          return;
        }
        if (isLongPress.current) {
          e.preventDefault();
          e.stopPropagation();
          isLongPress.current = false;
          return;
        }
        if (isDragging) {
          setIsDragging(false);
          return;
        }
        e.stopPropagation();
        onSwap(player.id);
      }}
      onDoubleClick={(e) => {
        if (hasRedCard) {
          e.stopPropagation();
          return;
        }
        e.stopPropagation();
        if (Date.now() < suppressDoubleClickUntilRef.current) {
          return;
        }
        suppressDoubleClickUntilRef.current = Date.now() + 300;
        executeDoubleAction();
      }}
      className={cn(
        "relative flex flex-col items-center select-none touch-manipulation",
        hasRedCard ? "cursor-not-allowed opacity-60" : "cursor-pointer group",
        forceFullScale ? "scale-100" : (isOnPitch && "scale-[0.84] sm:scale-95 md:scale-100"),
        isHome ? "text-blue-100" : "text-red-100",
        isPending && "scale-105",
        isSelected && "scale-105 z-10"
      )}
      style={{ WebkitTouchCallout: 'none', WebkitUserSelect: 'none', userSelect: 'none', touchAction: 'manipulation' }}
    >
      <div className="relative w-16 h-16 sm:w-[72px] sm:h-[72px] md:w-[80px] md:h-[80px] lg:w-[92px] lg:h-[92px] shrink-0">
        {isSelected && (
          <motion.div
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1, rotate: -360 }}
            transition={{ 
              rotate: { duration: 3, repeat: Infinity, ease: "linear" },
              opacity: { duration: 0.2 }
            }}
            className="absolute -inset-1.5 rounded-full border-2 border-dashed border-white z-0"
          />
        )}
        {isPending && (
          <motion.div
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1, rotate: 360 }}
            transition={{ 
              rotate: { duration: 4, repeat: Infinity, ease: "linear" },
              opacity: { duration: 0.2 }
            }}
            className={cn(
              "absolute -inset-2.5 rounded-full border-[3px] border-dotted z-0 border-orange-500"
            )}
          />
        )}
        <div 
          draggable={!hasRedCard}
          onDragStart={hasRedCard ? undefined : handleDragStart}
          onDragEnd={hasRedCard ? undefined : handleDragEnd}
          onDragOver={hasRedCard ? undefined : handleDragOver}
          onDrop={hasRedCard ? undefined : handleDrop}
          className={cn(
            "w-full h-full rounded-full border-2 overflow-hidden bg-zinc-800 shadow-lg transition-colors duration-150 flex items-center justify-center shrink-0",
            getAvatarBorderClass()
          )}
        >
          {player.photoUrl ? (
            <img 
              src={player.photoUrl} 
              alt={player.name}
              className="w-full h-full object-cover pointer-events-none"
              referrerPolicy="no-referrer"
              draggable="false"
            />
          ) : (
            <User className="w-8 h-8 text-zinc-600/70 pointer-events-none" />
          )}
        </div>

        {/* Proposed Bench Player Highlight: Animated Emerald Ring & Halo (No Heart Badge) */}
        {!disableStatusTrafficLight && isFairPlayCandidate && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: [0.35, 0.95, 0.35], scale: [1.02, 1.1, 1.02] }}
            transition={{ 
              duration: 2, 
              repeat: Infinity, 
              ease: "easeInOut" 
            }}
            className="absolute -inset-2 rounded-full border-2 border-dashed border-emerald-400 pointer-events-none z-10"
          />
        )}

        {/* Recovered Bench Player Highlight: Animated Yellow/Amber Ring & Halo */}
        {!disableStatusTrafficLight && isBenchYellowCandidate && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: [0.25, 0.85, 0.25], scale: [1.02, 1.08, 1.02] }}
            transition={{ 
              duration: 2.2, 
              repeat: Infinity, 
              ease: "easeInOut" 
            }}
            className="absolute -inset-1.5 rounded-full border-2 border-dashed border-yellow-400/80 pointer-events-none z-10"
          />
        )}

        {/* Player Name Display */}
        {(player.name || player.alias) && (() => {
          const avatarName = getAvatarText(player, currentSettings.avatarDisplayMode || 'fullName');
          const fontSize = avatarName.length > 15 ? "6" : avatarName.length > 10 ? "7" : avatarName.length > 7 ? "8" : "9";
          
          if (currentSettings.nameStyle === 'curved') {
            return (
              <svg 
                viewBox="0 0 70 70" 
                className="absolute top-0 left-0 w-full h-full pointer-events-none z-20 overflow-visible"
              >
                <defs>
                  <path 
                    id={`name-arc-${player.id}`} 
                    d="M 9 35 A 26 26 0 0 1 61 35" 
                    fill="none" 
                  />
                </defs>
                <text 
                  fill="#ffffff" 
                  stroke="#09090b" 
                  strokeWidth="2.5" 
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  paintOrder="stroke fill" 
                  fontSize={fontSize}
                  fontWeight="900"
                  letterSpacing="0.04em"
                  className="select-none uppercase drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)]"
                >
                  <textPath 
                    href={`#name-arc-${player.id}`} 
                    xlinkHref={`#name-arc-${player.id}`}
                    startOffset="50%" 
                    textAnchor="middle"
                  >
                    {avatarName}
                  </textPath>
                </text>
              </svg>
            );
          }

          if (currentSettings.nameStyle === 'horizontal') {
            return (
              <svg 
                viewBox="0 0 70 70" 
                className="absolute top-0 left-0 w-full h-full pointer-events-none z-20 overflow-visible"
              >
                <text 
                  x="35"
                  y="15"
                  textAnchor="middle"
                  fill="#ffffff" 
                  stroke="#09090b" 
                  strokeWidth="2.5" 
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  paintOrder="stroke fill" 
                  fontSize={fontSize}
                  fontWeight="900"
                  letterSpacing="0.04em"
                  className="select-none uppercase drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)]"
                >
                  {avatarName}
                </text>
              </svg>
            );
          }
          return null;
        })()}

        {/* Player Number badge: positioned based on orbital settings */}
        {currentSettings.showNumber && (
          <div 
            style={getBadgeOrbitStyle(
              currentSettings.numberAngle ?? parsePositionToAngle(currentSettings.numberPosition, 210)
            )}
            className="bg-white text-black font-black font-mono text-xs sm:text-sm w-7 h-7 min-w-[28px] rounded-full flex items-center justify-center shadow-2xl border-2 border-zinc-950 ring-2 ring-white/40 z-30 select-none pointer-events-none"
            title={`Dorsal: #${effectiveNumber}`}
          >
            {effectiveNumber}
          </div>
        )}

        {/* Timer Badge (oculto para desconvocados) */}
        {currentSettings.showTimer && !isUncalledPlayer && (
          <div 
            style={getBadgeOrbitStyle(
              currentSettings.timerAngle ?? parsePositionToAngle(currentSettings.timerPosition, 150),
              44
            )}
            className={cn(
              "z-30 pointer-events-none flex items-center justify-center gap-0.5 px-2 py-0.5 rounded-lg border shadow-2xl transition-all",
              !disableStatusTrafficLight && !hasRedCard && isOnPitch && showFatigue && !isGoalkeeper && fatigueLevel === 'fatigued' && "bg-red-950/95 border-red-500/80 text-red-300 animate-pulse ring-1 ring-red-500/50",
              !disableStatusTrafficLight && !hasRedCard && isOnPitch && showFatigue && !isGoalkeeper && fatigueLevel === 'moderate' && "bg-amber-950/90 border-amber-500/70 text-amber-300 ring-1 ring-amber-500/30",
              !disableStatusTrafficLight && !hasRedCard && isOnPitch && showFatigue && !isGoalkeeper && fatigueLevel === 'fresh' && "bg-zinc-950/90 border-emerald-500/50 text-emerald-400",
              !disableStatusTrafficLight && !hasRedCard && !isOnPitch && !isGoalkeeper && isFairPlayCandidate && "bg-zinc-950/90 border-emerald-500/70 text-emerald-400 ring-1 ring-emerald-500/40",
              !disableStatusTrafficLight && !hasRedCard && !isOnPitch && !isGoalkeeper && isBenchYellowCandidate && "bg-amber-950/90 border-yellow-400/80 text-yellow-300 ring-1 ring-yellow-400/40",
              (disableStatusTrafficLight || hasRedCard || isGoalkeeper || (!isOnPitch && !isFairPlayCandidate && !isBenchYellowCandidate) || (isOnPitch && (!showFatigue || !fatigueLevel))) && "bg-black/90 border-white/20 text-zinc-400"
            )}
          >
            <span 
              className="text-[12px] font-mono font-black leading-none tracking-tighter"
              title={isOnPitch ? `Total jugado: ${formatTime(effectiveTimePlayed)} | Turno en pista: ${formatTime(shiftDuration)}` : `Total jugado: ${formatTime(effectiveTimePlayed)}`}
            >
              {formatTime(
                currentSettings.timerDisplayMode === 'shift' && isOnPitch
                  ? shiftDuration
                  : effectiveTimePlayed
              )}
            </span>
          </div>
        )}
        {/* Goals Badge */}
        {currentSettings.showGoals && goals > 0 && (
          <div 
            style={getBadgeOrbitStyle(
              currentSettings.goalsAngle ?? parsePositionToAngle(currentSettings.goalsPosition, 60),
              38
            )}
            className="z-30 pointer-events-none flex items-center justify-center bg-emerald-500 text-zinc-950 w-6 h-6 rounded-full border-2 border-zinc-950 shadow-xl"
            title={`Goles: ${goals}`}
          >
            <SoccerBallIcon size={17} variant="classic" />
            {goals > 1 && (
              <span className="absolute -top-1 -right-1 bg-white text-zinc-950 text-[9px] font-black w-3.5 h-3.5 flex items-center justify-center rounded-full border border-black/20">
                {goals}
              </span>
            )}
          </div>
        )}

        {/* Cards Badge */}
        {currentSettings.showCards && (yellowCards > 0 || redCards > 0) && (
          <div 
            style={getBadgeOrbitStyle(
              currentSettings.cardsAngle ?? parsePositionToAngle(currentSettings.cardsPosition, 0),
              38
            )}
            className="z-30 pointer-events-none flex items-center gap-0.5"
          >
            {redCards > 0 && (
              <div className="w-3.5 h-5 bg-red-500 rounded-[2px] border border-black/40 shadow-md transform rotate-12" title="Tarjeta Roja" />
            )}
            {yellowCards > 0 && (
              <div className="relative w-3.5 h-5 bg-yellow-400 rounded-[2px] border border-black/40 shadow-md" title={`Tarjetas Amarillas: ${yellowCards}`}>
                 {yellowCards > 1 && (
                   <span className="absolute -top-1 -right-1 bg-black text-white text-[8px] font-black w-3.5 h-3.5 flex items-center justify-center rounded-full">
                     {yellowCards}
                   </span>
                 )}
              </div>
            )}
          </div>
        )}

        {/* Entries Badge */}
        {currentSettings.showEntryCount && entryCount > 0 && (
          <div 
            style={getBadgeOrbitStyle(
              currentSettings.entryAngle ?? parsePositionToAngle(currentSettings.entryCountPosition, 300),
              38
            )}
            className="z-30 pointer-events-none flex items-center justify-center bg-emerald-500 text-black font-black font-mono text-[11px] w-6 h-6 rounded-full border-2 border-zinc-950 shadow-xl"
            title={`Entradas a pista: ${entryCount}`}
          >
            {entryCount}
          </div>
        )}

        {/* Captain Badge */}
        {currentSettings.showCaptain && (isCaptain !== undefined ? isCaptain : player.isCaptain) && (
          <div 
            style={getBadgeOrbitStyle(
              currentSettings.captainAngle ?? parsePositionToAngle(currentSettings.captainPosition, 120),
              38
            )}
            className="z-30 pointer-events-none flex items-center justify-center bg-amber-400 text-black font-black text-[10px] w-6 h-6 rounded-full border-2 border-zinc-950 shadow-xl ring-2 ring-amber-400/30"
            title="Capitán"
          >
            C
          </div>
        )}
      </div>
    </motion.div>
  );
};

export interface PitchAnchorPoint {
  id: string;
  col: number;
  row: number;
  x: number;
  y: number;
  label: string;
  desc: string;
  isGk?: boolean;
}

export const PITCH_ANCHOR_POINTS: PitchAnchorPoint[] = [
  // 3 rows of outfield players, wing players aligned with central players, GK at bottom (Total 4 in central column counting GK)
  { id: '0-0', col: 0, row: 0, x: 12, y: 8, label: '1.1', desc: 'Ala Izq Sup' },
  { id: '1-0', col: 1, row: 0, x: 50, y: 8, label: '2.1', desc: 'Pívot' },
  { id: '2-0', col: 2, row: 0, x: 88, y: 8, label: '3.1', desc: 'Ala Der Sup' },

  { id: '0-1', col: 0, row: 1, x: 12, y: 35, label: '1.2', desc: 'Medio Izq' },
  { id: '1-1', col: 1, row: 1, x: 50, y: 35, label: '2.2', desc: 'Centro' },
  { id: '2-1', col: 2, row: 1, x: 88, y: 35, label: '3.2', desc: 'Medio Der' },

  { id: '0-2', col: 0, row: 2, x: 12, y: 62, label: '1.3', desc: 'Cierre Izq' },
  { id: '1-2', col: 1, row: 2, x: 50, y: 62, label: '2.3', desc: 'Cierre' },
  { id: '2-2', col: 2, row: 2, x: 88, y: 62, label: '3.3', desc: 'Cierre Der' },

  // Bottom goalkeeper anchor point (4th position in central column)
  { id: 'GK', col: 1, row: 3, x: 50, y: 92, label: '2.4', desc: 'Portero', isGk: true },
];

export const getAnchorForTacticsPos = (
  pos: { id?: string; x: number; y: number; label?: string },
  usedAnchorIds: Set<string> = new Set()
): string => {
  if (pos.label === 'GK' || pos.y >= 75) {
    if (!usedAnchorIds.has('GK')) return 'GK';
  }
  let bestAnchor = 'GK';
  let bestDist = Infinity;
  for (const anchor of PITCH_ANCHOR_POINTS) {
    if (usedAnchorIds.has(anchor.id)) continue;
    const dist = Math.hypot(anchor.x - pos.x, anchor.y - pos.y);
    if (dist < bestDist) {
      bestDist = dist;
      bestAnchor = anchor.id;
    }
  }
  return bestAnchor;
};

export const PitchPlayer = React.memo(PitchPlayerComponent);

interface FutsalPitchProps {
  homePlayers: (Player | undefined)[];
  allPlayers: Player[];
  onSwap: (playerId: string, targetId?: string) => void;
  pendingSubstitutions?: { playerInId: string | null, playerOutId: string | null }[];
  onConfirmSubstitutions?: () => void;
  onCancelSubstitutions?: () => void;
  selectedPlayerId?: string | null;
  scoreA?: number;
  scoreB?: number;
  matchStats?: Record<string, { timePlayed: number; entryCount?: number }>;
  teamTactics?: { id: string; x: number; y: number; label: string }[];
  matchEvents?: MatchEvent[];
  isHome?: boolean;
  swappedSides?: boolean;
  layout?: 'default' | 'alternative' | 'A' | 'B' | 'C' | LiveViewLayout;
  pitchColor?: 'blue' | 'green' | 'parquet' | 'black';
  pitchView?: 'full' | 'half';
  pitchRotation?: 0 | 90 | 180 | 270;
  removedPlayers?: string[];
  avatarSettings?: LiveAvatarSettings;
  currentMatchTime?: number;
  playerSlots?: Record<string, string>;
  onAssignToSlot?: (playerId: string, targetSlotKey: string) => void;
  onSelectPlayer?: (playerId: string | null) => void;
  teams?: Team[];
  viewingTeamId?: string;
  effectiveCaptainId?: string | null;
  matchPlayerNumbers?: Record<string, number>;
  matchId?: string;
}

const FutsalPitchComponent: React.FC<FutsalPitchProps> = ({ 
  homePlayers, 
  allPlayers,
  onSwap, 
  pendingSubstitutions = [], 
  onConfirmSubstitutions,
  onCancelSubstitutions,
  selectedPlayerId, 
  scoreA = 0, 
  scoreB = 0,
  matchStats,
  teamTactics,
  matchEvents,
  isHome = true,
  swappedSides = false,
  layout = 'default',
  pitchColor = 'blue',
  pitchView = 'half',
  pitchRotation = 0,
  removedPlayers = [],
  avatarSettings,
  currentMatchTime,
  playerSlots,
  onAssignToSlot,
  onSelectPlayer,
  teams = [],
  viewingTeamId,
  effectiveCaptainId,
  matchPlayerNumbers,
  matchId
}) => {
  const { t } = useTranslation();
  const isPending = (playerId: string) => pendingSubstitutions.some(s => s.playerOutId === playerId || s.playerInId === playerId);

  const [quickSubPlayerId, setQuickSubPlayerId] = useState<string | null>(null);
  const handleQuickSubLongPress = React.useCallback((id: string) => setQuickSubPlayerId(id), []);

  const benchPlayers = React.useMemo(() => {
    const currentTeamId = homePlayers.find(p => p)?.teamId;
    if (!currentTeamId) return [];
    const homeSet = new Set(homePlayers.filter(Boolean).map(p => p!.id));
    const removedSet = new Set(removedPlayers || []);
    return allPlayers
      .filter(p => 
        p.teamId === currentTeamId && 
        p.status !== 'dropped' &&
        !homeSet.has(p.id) &&
        !removedSet.has(p.id)
      )
      .sort((a, b) => {
        const aNum = matchPlayerNumbers?.[a.id] ?? a.number;
        const bNum = matchPlayerNumbers?.[b.id] ?? b.number;
        return aNum - bNum;
      });
  }, [allPlayers, homePlayers, removedPlayers, matchPlayerNumbers]);

  const defaultTactics = STANDARD_FORMATIONS[0].positions;

  // Detect and migrate older/buggy default formations where players overlapped
  const isBuggyOrClusteredTactics = (t?: { id: string; x: number; y: number; label: string }[]) => {
    if (!t || t.length < 5) return false;
    // Check old hardcoded default where players were crowded between y:10 and y:40
    if (t[0]?.y === 40 && t[1]?.y === 30 && t[4]?.y === 10) return true;
    // Check old Rombo preset where Cierre (y:65) and GK (y:85) overlapped
    if (t[0]?.y === 85 && t[1]?.y === 65 && t[4]?.y === 25) return true;
    return false;
  };

  const tactics = teamTactics && teamTactics.length > 0 && !isBuggyOrClusteredTactics(teamTactics)
    ? teamTactics 
    : defaultTactics;

  // Map of playerId -> slotKey
  // Default tactical slots for the 5 on-pitch players
  const defaultPlayerSlots = React.useMemo(() => {
    const slots: Record<string, string> = {};
    const used = new Set<string>();
    homePlayers.forEach((player, index) => {
      if (!player) return;
      const pos = tactics[index];
      const slot = pos ? getAnchorForTacticsPos(pos, used) : (index === 0 ? 'GK' : `1-${index}`);
      used.add(slot);
      slots[player.id] = slot;
    });
    return slots;
  }, [homePlayers, tactics]);

  // Combined slots: external playerSlots taking precedence over defaultPlayerSlots
  const effectiveSlots = React.useMemo(() => {
    const combined: Record<string, string> = {};
    const usedAnchors = new Set<string>();

    homePlayers.forEach((player) => {
      if (!player) return;
      const rawSlot = playerSlots?.[player.id] || defaultPlayerSlots[player.id] || 'GK';
      
      let translatedSlot = rawSlot;
      
      if (!PITCH_ANCHOR_POINTS.some(a => a.id === translatedSlot) || usedAnchors.has(translatedSlot)) {
        // Fallback if slot is invalid or already used
        const free = PITCH_ANCHOR_POINTS.find(a => !usedAnchors.has(a.id));
        translatedSlot = free ? free.id : '1-1';
      }
      
      usedAnchors.add(translatedSlot);
      combined[player.id] = translatedSlot;
    });
    return combined;
  }, [homePlayers, playerSlots, defaultPlayerSlots]);

  // Slot to Player map
  const slotToPlayerMap = React.useMemo(() => {
    const map = new Map<string, Player>();
    homePlayers.forEach(p => {
      if (p && effectiveSlots[p.id]) {
        map.set(effectiveSlots[p.id], p);
      }
    });
    return map;
  }, [homePlayers, effectiveSlots]);

  // The active goalkeeper on pitch is the player in the 'GK' slot
  const gkPlayerOnPitch = React.useMemo(() => {
    return slotToPlayerMap.get('GK') || homePlayers.find((p, idx) => {
      const pos = tactics[idx];
      return pos && (pos.label === 'GK' || pos.y >= 75);
    }) || homePlayers[0] || null;
  }, [slotToPlayerMap, homePlayers, tactics]);

  // Exclude whoever is currently playing in the goalkeeper position on pitch from team average time and fatigue
  const teamAverageTimePlayed = React.useMemo(() => {
    const activeSquad = [...homePlayers.filter((p): p is Player => !!p), ...benchPlayers].filter(
      p => {
        const isPlayingGk = gkPlayerOnPitch?.id === p.id;
        return !isPlayingGk;
      }
    );
    if (activeSquad.length === 0) return 0;
    const totalTime = activeSquad.reduce((acc, p) => acc + (matchStats?.[p.id]?.timePlayed || 0), 0);
    return totalTime / activeSquad.length;
  }, [homePlayers, benchPlayers, matchStats, gkPlayerOnPitch]);

  const handleAssignToSlot = (playerId: string, targetSlotKey: string) => {
    if (onAssignToSlot) {
      onAssignToSlot(playerId, targetSlotKey);
      return;
    }
    const occupant = slotToPlayerMap.get(targetSlotKey);
    const isPlayerOnPitch = homePlayers.some(p => p?.id === playerId);
    if (isPlayerOnPitch) {
      if (occupant && occupant.id !== playerId) {
        onSwap(playerId, occupant.id);
      } else {
        onSwap(playerId, `POS_${targetSlotKey}`);
      }
    } else {
      if (occupant) {
        onSwap(playerId, occupant.id);
      } else {
        onSwap(playerId, 'PITCH');
      }
    }
  };

  const isHorizontalFull = pitchView === 'full' && (pitchRotation === 90 || pitchRotation === 270);

  const getTransformedCoords = (posX: number, posY: number) => {
    const baseX = swappedSides ? 100 - posX : posX;
    const baseY = swappedSides ? 100 - posY : posY;

    switch (pitchRotation) {
      case 90:
        return { x: 100 - baseY, y: baseX };
      case 180:
        return { x: 100 - baseX, y: 100 - baseY };
      case 270:
        return { x: baseY, y: 100 - baseX };
      case 0:
      default:
        return { x: baseX, y: baseY };
    }
  };

  const getPitchBg = () => {
    switch (pitchColor) {
      case 'green': return 'bg-emerald-700';
      case 'parquet': return 'bg-[#d97706]';
      case 'black': return 'bg-zinc-900';
      case 'blue':
      default: return 'bg-[#005596]';
    }
  };

  const getPitchPattern = () => {
    if (pitchColor === 'parquet') {
      return (
        <div className="absolute inset-0 opacity-20 pointer-events-none" style={{ 
          backgroundImage: 'repeating-linear-gradient(90deg, transparent, transparent 40px, rgba(0,0,0,0.1) 40px, rgba(0,0,0,0.1) 41px)',
          backgroundSize: '80px 100%'
        }} />
      );
    }
    return null;
  };

  const getSelectionColor = () => {
    switch (pitchColor) {
      case 'green': return 'border-emerald-500/30 text-emerald-500/30 bg-emerald-500/5';
      case 'parquet': return 'border-amber-500/30 text-amber-500/30 bg-amber-500/5';
      case 'black': return 'border-zinc-500/30 text-zinc-500/30 bg-zinc-500/5';
      case 'blue':
      default: return 'border-blue-500/30 text-blue-500/30 bg-blue-500/5';
    }
  };

  const getIntersectionColor = () => {
    switch (pitchColor) {
      case 'green': return 'bg-emerald-500/40';
      case 'parquet': return 'bg-amber-500/40';
      case 'black': return 'bg-zinc-500/40';
      case 'blue':
      default: return 'bg-blue-400/40';
    }
  };

  return (
    <div 
      className={cn(
        "relative w-full max-w-[500px] sm:max-w-[540px] mx-auto rounded-2xl border-4 border-white/20 overflow-hidden shadow-2xl transition-all duration-500",
        pitchView === 'full' 
          ? (isHorizontalFull ? "aspect-[3/2]" : "aspect-[2/3]") 
          : "aspect-square",
        getPitchBg()
      )}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        const draggedPlayerId = e.dataTransfer.getData('playerId') || e.dataTransfer.getData('text/plain') || e.dataTransfer.getData('text');
        if (draggedPlayerId) {
          onSwap(draggedPlayerId, 'PITCH');
        }
      }}
    >
      {getPitchPattern()}
      
      {/* Rotated Pitch Markings */}
      {isHorizontalFull ? (
        <div 
          className="absolute inset-0 pointer-events-none transition-transform duration-500"
          style={{ transform: pitchRotation === 270 ? 'rotate(180deg)' : 'none' }}
        >
          {/* Pitch Markings (Outer lines) */}
          <div className="absolute inset-2 border-2 border-white/30" />
          
          {/* Left Goal */}
          <FutsalGoal orientation="left" className="absolute left-2 top-1/2 -translate-y-1/2" />

          {/* Right Goal */}
          <FutsalGoal orientation="right" className="absolute right-2 top-1/2 -translate-y-1/2" />
          
          {/* Center Line */}
          <div className="absolute top-2 bottom-2 left-1/2 -translate-x-1/2 w-0.5 bg-white/30" />
          
          {/* Center Circle */}
          {(layout === 'default' || layout === 'A') && (
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-28 h-28 border-2 border-white/30 rounded-full" />
          )}
          
          {/* Center Mark */}
          {(layout === 'default' || layout === 'A') && (
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-1.5 h-1.5 bg-white/30 rounded-full" />
          )}
          
          {/* Left Penalty Area */}
          <div className="absolute top-1/2 left-2 -translate-y-1/2 w-20 h-44 border-2 border-white/30 border-l-0 rounded-r-[50px]" />
          <div className="absolute top-1/2 left-[15%] -translate-x-1/2 -translate-y-1/2 w-1.5 h-1.5 bg-white/30 rounded-full" />
          <div className="absolute top-1/2 left-[25%] -translate-x-1/2 -translate-y-1/2 w-1.5 h-1.5 bg-white/30 rounded-full" />
          
          {/* Right Penalty Area */}
          <div className="absolute top-1/2 right-2 -translate-y-1/2 w-20 h-44 border-2 border-white/30 border-r-0 rounded-l-[50px]" />
          <div className="absolute top-1/2 right-[15%] translate-x-1/2 -translate-y-1/2 w-1.5 h-1.5 bg-white/30 rounded-full" />
          <div className="absolute top-1/2 right-[25%] translate-x-1/2 -translate-y-1/2 w-1.5 h-1.5 bg-white/30 rounded-full" />
          
          {/* Corner Arcs */}
          <div className="absolute top-2 left-2 w-4 h-4 border-b-2 border-r-2 border-white/30 rounded-br-full" />
          <div className="absolute top-2 right-2 w-4 h-4 border-b-2 border-l-2 border-white/30 rounded-bl-full" />
          <div className="absolute bottom-2 left-2 w-4 h-4 border-t-2 border-r-2 border-white/30 rounded-tr-full" />
          <div className="absolute bottom-2 right-2 w-4 h-4 border-t-2 border-l-2 border-white/30 rounded-tl-full" />
          
          {/* Substitution Zones */}
          <div className="absolute top-1 left-[37.5%] w-0.5 h-2 bg-white/30" />
          <div className="absolute top-1 left-[25%] w-0.5 h-2 bg-white/30" />
          <div className="absolute top-1 right-[37.5%] w-0.5 h-2 bg-white/30" />
          <div className="absolute top-1 right-[25%] w-0.5 h-2 bg-white/30" />
          <div className="absolute bottom-1 left-[37.5%] w-0.5 h-2 bg-white/30" />
          <div className="absolute bottom-1 left-[25%] w-0.5 h-2 bg-white/30" />
          <div className="absolute bottom-1 right-[37.5%] w-0.5 h-2 bg-white/30" />
          <div className="absolute bottom-1 right-[25%] w-0.5 h-2 bg-white/30" />
        </div>
      ) : (
        <div 
          className="absolute inset-0 pointer-events-none transition-transform duration-500"
          style={{ 
            transform: pitchView === 'half' 
              ? `rotate(${(180 + pitchRotation) % 360}deg)` 
              : `rotate(${pitchRotation}deg)` 
          }}
        >
          {/* Pitch Markings (Outer lines) */}
          <div className={cn(
            "absolute inset-2 border-2 border-white/30",
            pitchView === 'half' && "border-b-0"
          )} />
          
          {/* Top Goal */}
          {pitchView === 'full' && (
            <FutsalGoal orientation="top" className="absolute top-2 left-1/2 -translate-x-1/2" />
          )}

          {/* Bottom Goal / Half Pitch Goal */}
          <FutsalGoal 
            orientation={pitchView === 'half' ? "top" : "bottom"} 
            className={cn(
              "absolute left-1/2 -translate-x-1/2",
              pitchView === 'half' ? "top-2" : "bottom-2"
            )} 
          />
          
          {/* Center Line */}
          <div className={cn(
            "absolute left-2 right-2 h-0.5 bg-white/30",
            pitchView === 'half' ? "bottom-0" : "top-1/2 -translate-y-1/2"
          )} />
          
          {/* Center Circle */}
          {(layout === 'default' || layout === 'A') && (
            <div className={cn(
              "absolute left-1/2 -translate-x-1/2 border-2 border-white/30",
              pitchView === 'half' ? "bottom-0 w-32 h-16 border-b-0 rounded-t-full" : "top-1/2 -translate-y-1/2 w-32 h-32 rounded-full"
            )} />
          )}
          
          {/* Center Mark */}
          {(layout === 'default' || layout === 'A') && (
            <div className={cn(
              "absolute left-1/2 -translate-x-1/2 w-1.5 h-1.5 bg-white/30 rounded-full",
              pitchView === 'half' ? "bottom-0 translate-y-1/2" : "top-1/2 -translate-y-1/2"
            )} />
          )}
          
          {/* Penalty Area (Top) */}
          {pitchView === 'full' && (
            <>
              <div className="absolute top-2 left-1/2 -translate-x-1/2 w-48 h-24 border-2 border-white/30 border-t-0 rounded-b-[60px]" />
              {/* Penalty Mark (6m) */}
              <div className="absolute top-[15%] left-1/2 -translate-x-1/2 w-1.5 h-1.5 bg-white/30 rounded-full" />
              {/* Second Penalty Mark (10m) */}
              <div className="absolute top-[25%] left-1/2 -translate-x-1/2 w-1.5 h-1.5 bg-white/30 rounded-full" />
              
              {/* Corner Arcs */}
              <div className="absolute top-2 left-2 w-4 h-4 border-b-2 border-r-2 border-white/30 rounded-br-full" />
              <div className="absolute top-2 right-2 w-4 h-4 border-b-2 border-l-2 border-white/30 rounded-bl-full" />
              
              {/* Substitution Zones */}
              <div className="absolute top-[37.5%] left-1 w-2 h-0.5 bg-white/30" />
              <div className="absolute top-[25%] left-1 w-2 h-0.5 bg-white/30" />
              <div className="absolute top-[37.5%] right-1 w-2 h-0.5 bg-white/30" />
              <div className="absolute top-[25%] right-1 w-2 h-0.5 bg-white/30" />
            </>
          )}

          {/* Penalty Area (Bottom) */}
          <div className={cn(
            "absolute left-1/2 -translate-x-1/2 w-48 h-24 border-2 border-white/30 rounded-b-[60px]",
            pitchView === 'half' ? "top-2 border-t-0" : "bottom-2 border-b-0 transform rotate-180"
          )} />
          
          {/* Penalty Mark (6m) Bottom */}
          <div className={cn(
            "absolute left-1/2 -translate-x-1/2 w-1.5 h-1.5 bg-white/30 rounded-full",
            pitchView === 'half' ? "top-[30%]" : "bottom-[15%]"
          )} />
          
          {/* Second Penalty Mark (10m) Bottom */}
          <div className={cn(
            "absolute left-1/2 -translate-x-1/2 w-1.5 h-1.5 bg-white/30 rounded-full",
            pitchView === 'half' ? "top-[50%]" : "bottom-[25%]"
          )} />
          
          {/* Corner Arcs Bottom */}
          <div className={cn(
            "absolute w-4 h-4 border-white/30",
            pitchView === 'half' ? "top-2 left-2 border-b-2 border-r-2 rounded-br-full" : "bottom-2 left-2 border-t-2 border-r-2 rounded-tr-full"
          )} />
          <div className={cn(
            "absolute w-4 h-4 border-white/30",
            pitchView === 'half' ? "top-2 right-2 border-b-2 border-l-2 rounded-bl-full" : "bottom-2 right-2 border-t-2 border-l-2 rounded-tl-full"
          )} />
          
          {/* Substitution Zones Bottom */}
          <div className={cn(
            "absolute left-1 w-2 h-0.5 bg-white/30",
            pitchView === 'half' ? "bottom-[25%]" : "bottom-[37.5%]"
          )} />
          <div className={cn(
            "absolute left-1 w-2 h-0.5 bg-white/30",
            pitchView === 'half' ? "bottom-[50%]" : "bottom-[25%]"
          )} />
          <div className={cn(
            "absolute right-1 w-2 h-0.5 bg-white/30",
            pitchView === 'half' ? "bottom-[25%]" : "bottom-[37.5%]"
          )} />
          <div className={cn(
            "absolute right-1 w-2 h-0.5 bg-white/30",
            pitchView === 'half' ? "bottom-[50%]" : "bottom-[25%]"
          )} />
        </div>
      )}

      {/* Court Area: Tactical Grid & Anchor Points & On-Pitch Players */}
      <div className="absolute inset-6 sm:inset-7">
        <div className="relative h-full w-full">
          {/* Tactical Grid Background (Visual Aid 3x3) */}
          <div 
            className="absolute inset-x-0 top-0 bottom-12 grid grid-cols-3 grid-rows-3 pointer-events-none opacity-25 transition-transform duration-500 rounded-lg overflow-hidden"
            style={{ transform: pitchView === 'half' ? `rotate(${pitchRotation}deg)` : (pitchRotation === 180 ? 'rotate(180deg)' : 'none') }}
          >
            {Array.from({ length: 9 }).map((_, i) => (
              <div key={i} className="border border-white/15 border-dashed flex items-center justify-center relative">
                {/* Cell Center Dot */}
                <div className="w-1.5 h-1.5 rounded-full bg-white/40" />
                
                {/* Intersection Dots */}
                {i % 3 < 2 && i < 6 && (
                  <div className={cn("absolute -right-1 -bottom-1 w-2 h-2 rounded-full z-0", getIntersectionColor())} />
                )}
              </div>
            ))}
          </div>

          {/* Unified New Positions (x.x circles) and Players on Pitch */}
          {PITCH_ANCHOR_POINTS.map(anchor => {
            const occupant = slotToPlayerMap.get(anchor.id);
            const coords = getTransformedCoords(anchor.x, anchor.y);
            const isTarget = !!selectedPlayerId;
            const isGk = anchor.isGk;

            if (!occupant) {
              return (
                <div
                  key={`anchor-${anchor.id}`}
                  id={`anchor-${anchor.id}`}
                  data-anchor-id={anchor.id}
                  className={cn(
                    "absolute w-[68px] h-[68px] -translate-x-1/2 -translate-y-1/2 flex items-center justify-center rounded-full transition-all duration-200 z-10 select-none",
                    isTarget
                      ? "border-2 border-dashed border-emerald-400 bg-emerald-500/15 hover:bg-emerald-500/30 hover:border-emerald-300 hover:scale-110 cursor-pointer shadow-lg shadow-emerald-500/20 animate-pulse"
                      : "border-2 border-dashed border-white/25 bg-white/5 hover:bg-white/10 hover:border-white/50 opacity-70 hover:opacity-100 cursor-pointer"
                  )}
                  style={{ left: `${coords.x}%`, top: `${coords.y}%` }}
                  onClick={() => {
                    if (selectedPlayerId) {
                      handleAssignToSlot(selectedPlayerId, anchor.id);
                    }
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    e.currentTarget.classList.add('bg-emerald-500/30', 'scale-110', 'border-emerald-300');
                  }}
                  onDragLeave={(e) => {
                    e.currentTarget.classList.remove('bg-emerald-500/30', 'scale-110', 'border-emerald-300');
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    e.currentTarget.classList.remove('bg-emerald-500/30', 'scale-110', 'border-emerald-300');
                    const draggedId = e.dataTransfer.getData('playerId') || e.dataTransfer.getData('text/plain') || e.dataTransfer.getData('text');
                    if (draggedId) {
                      handleAssignToSlot(draggedId, anchor.id);
                    }
                  }}
                  title={`${anchor.label}: ${anchor.desc}`}
                >
                  <div className="flex flex-col items-center justify-center text-center">
                    <span className={cn(
                      "text-[10px] font-black uppercase tracking-wider",
                      isTarget ? "text-emerald-300 font-extrabold scale-110" : "text-white/70"
                    )}>
                      {anchor.label}
                    </span>
                    {isGk && (
                      <span className={cn("text-[8px] font-bold -mt-0.5", isTarget ? "text-emerald-400" : "text-white/60")}>POR</span>
                    )}
                  </div>
                </div>
              );
            }

            return (
              <div 
                key={occupant.id}
                className={cn(
                  "absolute w-[70px] h-[70px] -translate-x-1/2 -translate-y-1/2 flex items-center justify-center rounded-full transition-all duration-300 z-20",
                  "hover:scale-105"
                )}
                style={{ 
                  left: `${coords.x}%`, 
                  top: `${coords.y}%` 
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  e.currentTarget.classList.add('scale-110');
                }}
                onDragLeave={(e) => {
                  e.currentTarget.classList.remove('scale-110');
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  e.currentTarget.classList.remove('scale-110');
                  const draggedId = e.dataTransfer.getData('playerId') || e.dataTransfer.getData('text/plain') || e.dataTransfer.getData('text');
                  if (draggedId && draggedId !== occupant.id) {
                    handleAssignToSlot(draggedId, anchor.id);
                  }
                }}
              >
                <AnimatePresence>
                  <PitchPlayer 
                    key={occupant.id}
                    id={`player-${occupant.id}`}
                    player={occupant} 
                    isHome={isHome} 
                    onSwap={(pId, targetId) => {
                      if (!targetId && selectedPlayerId && selectedPlayerId !== occupant.id) {
                        handleAssignToSlot(selectedPlayerId, anchor.id);
                      } else {
                        onSwap(pId, targetId);
                      }
                    }} 
                    isPending={isPending(occupant.id)} 
                    isSelected={selectedPlayerId === occupant.id} 
                    matchStats={matchStats?.[occupant.id]} 
                    matchEvents={matchEvents}
                    isOnPitch={true}
                    onLongPress={handleQuickSubLongPress}
                    avatarSettings={avatarSettings}
                    teamAvatarDisplayMode={teams.find(t => t.id === occupant.teamId)?.avatarDisplayMode}
                    currentMatchTime={currentMatchTime}
                    teamAverageTimePlayed={teamAverageTimePlayed}
                    isGkPosition={isGk}
                    viewingTeamId={viewingTeamId}
                    isCaptain={effectiveCaptainId !== undefined ? occupant.id === effectiveCaptainId : occupant.isCaptain}
                    matchPlayerNumber={matchPlayerNumbers?.[occupant.id]}
                    matchId={matchId}
                  />
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      </div>

      {/* Quick Sub Radial Menu */}
      <QuickSubRadialMenu
        playerId={quickSubPlayerId}
        isOpen={!!quickSubPlayerId}
        benchPlayers={benchPlayers}
        pitchPlayers={homePlayers.filter((p): p is Player => !!p)}
        onSelect={(targetPlayerId) => {
          if (quickSubPlayerId) {
            onSwap(quickSubPlayerId, targetPlayerId);
          }
          setQuickSubPlayerId(null);
          onSelectPlayer?.(null);
        }}
        onClose={() => setQuickSubPlayerId(null)}
        isHome={isHome}
        matchStats={matchStats}
        matchEvents={matchEvents}
        pendingSubstitutions={pendingSubstitutions}
        avatarSettings={avatarSettings}
        currentMatchTime={currentMatchTime}
        viewingTeamId={viewingTeamId}
        effectiveCaptainId={effectiveCaptainId}
        matchId={matchId}
      />

    </div>
  );
};

export const FutsalPitch = React.memo(FutsalPitchComponent);
