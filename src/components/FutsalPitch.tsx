import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { User, UserMinus, ArrowRightLeft, Shield, Trophy, ArrowUp, ArrowDown } from 'lucide-react';
import { Player, Team, MatchEvent, LiveAvatarSettings, DEFAULT_LIVE_AVATAR_SETTINGS, LiveViewLayout, getResolvedFatigueRedMinutes } from '../types';
import { cn } from '../lib/utils';
import { useTranslation } from '../translations';
import { SubstitutionLine } from './SubstitutionLine';
import QuickSubRadialMenu from './QuickSubRadialMenu';
import { STANDARD_FORMATIONS } from './TacticsEditor';
import { formatPlayerNameWithSurname, getAvatarText } from '../lib/playerNameUtils';
import { SoccerBallIcon } from './SoccerBallIcon';
import { useLiveClockForMatch } from '../lib/liveClockStore';
import {
  FutsalHalfPitchMarkings,
  FutsalFullPitchMarkings,
  FutsalFullPitchHorizontalMarkings,
  VISTA_C_GRID_ANCHORS,
  VISTA_C_FULL_GRID_ANCHORS,
  getVistaCSlotFromTacticPos,
  isGkTacticPos,
  convertTacticsForPitchView,
  detectTacticsPitchView,
  getVistaCPitchBg,
  getVistaCPitchPattern,
  PitchViewMode,
} from './FutsalHalfPitchMarkings';

export interface AutoRotationHint {
  direction: 'IN' | 'OUT';
  isImminent: boolean;
  remainingSec: number;
  timeFormatted: string;
}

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
  matchAvatarDisplayMode?: 'firstName' | 'firstSurname' | 'fullName' | 'alias';
  currentMatchTime?: number;
  teamAverageTimePlayed?: number;
  isLeastMinutesOnBench?: boolean;
  isBenchReady?: boolean;
  forceFullScale?: boolean;
  matchPitchScale?: boolean;
  isGkPosition?: boolean;
  disableStatusTrafficLight?: boolean;
  viewingTeamId?: string;
  isUncalled?: boolean;
  disableLayoutAnimation?: boolean;
  isCaptain?: boolean;
  matchPlayerNumber?: number;
  onDoubleClick?: (id: string) => void;
  matchId?: string;
  autoRotationHint?: AutoRotationHint | null;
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

const PitchPlayerComponent: React.FC<PitchPlayerProps> = (props) => {
  if (!props.player || !props.player.id) return null;
  return <PitchPlayerInner {...props} />;
};

const PitchPlayerInner: React.FC<PitchPlayerProps> = ({ 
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
  matchAvatarDisplayMode,
  currentMatchTime,
  teamAverageTimePlayed,
  isLeastMinutesOnBench,
  isBenchReady,
  forceFullScale = false,
  matchPitchScale = false,
  isGkPosition,
  disableStatusTrafficLight = false,
  viewingTeamId,
  isUncalled,
  disableLayoutAnimation = false,
  isCaptain,
  matchPlayerNumber,
  onDoubleClick,
  matchId,
  autoRotationHint
}) => {
  const resolvedMatchId = React.useMemo(
    () => matchId || matchEvents?.find(e => e?.matchId)?.matchId || null,
    [matchId, matchEvents]
  );
  const liveClock = useLiveClockForMatch(resolvedMatchId);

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
    ...(teamAvatarDisplayMode ? { avatarDisplayMode: teamAvatarDisplayMode } : {}),
    ...(matchAvatarDisplayMode ? { avatarDisplayMode: matchAvatarDisplayMode } : {})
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
        forceFullScale ? "scale-100" : ((isOnPitch || matchPitchScale) && "scale-[0.84] sm:scale-95 md:scale-100"),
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

        {/* Auto-Rotation Direction Arrow at 12h (top apex of avatar circle, distinct cyan/fuchsia vs traffic light) */}
        {autoRotationHint && !hasRedCard && !isUncalledPlayer && (
          <div
            data-testid={`auto-arrow-${player.id}`}
            data-auto-dir={autoRotationHint.direction}
            title={
              autoRotationHint.direction === 'IN'
                ? `Próximo cambio (${autoRotationHint.timeFormatted}): Entra a pista`
                : `Próximo cambio (${autoRotationHint.timeFormatted}): Sale al banquillo`
            }
            className={cn(
              'absolute -top-3 left-1/2 -translate-x-1/2 z-40 pointer-events-none w-5 h-5 sm:w-6 sm:h-6 rounded-full flex items-center justify-center border-2 border-zinc-950 shadow-xl transition-transform',
              autoRotationHint.direction === 'IN'
                ? 'bg-cyan-400 text-zinc-950 ring-2 ring-cyan-300/75 shadow-[0_0_12px_rgba(34,211,238,0.9)]'
                : 'bg-fuchsia-500 text-white ring-2 ring-fuchsia-300/75 shadow-[0_0_12px_rgba(217,70,239,0.9)]',
              autoRotationHint.isImminent && 'animate-bounce'
            )}
          >
            {autoRotationHint.direction === 'IN' ? (
              <ArrowUp className="w-3 h-3 sm:w-3.5 sm:h-3.5 stroke-[3]" />
            ) : (
              <ArrowDown className="w-3 h-3 sm:w-3.5 sm:h-3.5 stroke-[3]" />
            )}
          </div>
        )}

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

export const PITCH_ANCHOR_POINTS: PitchAnchorPoint[] = VISTA_C_GRID_ANCHORS.map(anchor => ({
  id: anchor.id,
  col: anchor.col,
  row: anchor.row,
  x: anchor.x,
  y: anchor.y,
  label: anchor.isGk ? 'POR' : `${anchor.col + 1}.${anchor.row + 1}`,
  desc: anchor.isGk ? 'Portero' : `${anchor.label} (${anchor.col + 1}.${anchor.row + 1})`,
  isGk: anchor.isGk,
}));

export const PITCH_FULL_ANCHOR_POINTS: PitchAnchorPoint[] = VISTA_C_FULL_GRID_ANCHORS.map(anchor => ({
  id: anchor.id,
  col: anchor.col,
  row: anchor.row,
  x: anchor.x,
  y: anchor.y,
  label: anchor.isGk ? 'POR' : `${anchor.col + 1}.${anchor.row + 1}`,
  desc: anchor.isGk ? 'Portero' : `${anchor.label} (${anchor.col + 1}.${anchor.row + 1})`,
  isGk: anchor.isGk,
}));

export const getAnchorForTacticsPos = (
  pos: { id?: string; x: number; y: number; label?: string } | null | undefined,
  usedAnchorIds: Set<string> = new Set(),
  pitchView: PitchViewMode = 'half'
): string => {
  const anchors = pitchView === 'full' ? PITCH_FULL_ANCHOR_POINTS : PITCH_ANCHOR_POINTS;
  if (!pos || typeof pos !== 'object' || !Number.isFinite(Number(pos.x)) || !Number.isFinite(Number(pos.y))) {
    const free = anchors.find(a => !usedAnchorIds.has(a.id));
    return free ? free.id : 'GK';
  }
  const preferredSlot = getVistaCSlotFromTacticPos(pos, pitchView);
  if (!usedAnchorIds.has(preferredSlot) && anchors.some(a => a.id === preferredSlot)) {
    return preferredSlot;
  }
  if (isGkTacticPos(pos, pitchView)) {
    if (!usedAnchorIds.has('GK')) return 'GK';
  }
  let bestAnchor = 'GK';
  let bestDist = Infinity;
  for (const anchor of anchors) {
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
  autoRotationHints?: Record<string, AutoRotationHint>;
  matchAvatarDisplayMode?: 'firstName' | 'firstSurname' | 'fullName' | 'alias';
  tacticsPitchView?: 'half' | 'full';
  isTimerRunning?: boolean;
  showLivePassingBall?: boolean;
}

export interface PassingPlayerNode {
  id: string;
  x: number;
  y: number;
  isGk?: boolean;
}

interface ActivePassState {
  passId: number;
  from: { x: number; y: number };
  to: { x: number; y: number };
  fromId: string;
  toId: string;
  spinDeg: number;
  durationSec: number;
}

export const PitchPassingAnimation: React.FC<{
  activePlayers: PassingPlayerNode[];
  isTimerRunning?: boolean;
  pitchRotation?: number;
  swappedSides?: boolean;
}> = ({ activePlayers, isTimerRunning = false, pitchRotation = 0, swappedSides = false }) => {
  const [passState, setPassState] = useState<ActivePassState | null>(null);
  const playersRef = useRef<PassingPlayerNode[]>(activePlayers);
  const transformRef = useRef({ pitchRotation, swappedSides });
  const currentHolderIdRef = useRef<string | null>(null);
  const lastHolderCoordsRef = useRef<{ x: number; y: number } | null>(null);
  const remainingCycleIdsRef = useRef<Set<string>>(new Set());
  const passCounterRef = useRef<number>(0);

  playersRef.current = activePlayers;
  transformRef.current = { pitchRotation, swappedSides };

  const transformCoords = (posX: number, posY: number, rot: number, swapped: boolean) => {
    const baseX = swapped ? 100 - posX : posX;
    const baseY = swapped ? 100 - posY : posY;
    switch (rot) {
      case 90: return { x: 100 - baseY, y: baseX };
      case 180: return { x: 100 - baseX, y: 100 - baseY };
      case 270: return { x: baseY, y: 100 - baseX };
      case 0:
      default: return { x: baseX, y: baseY };
    }
  };

  useEffect(() => {
    if (!isTimerRunning) {
      setPassState(null);
      currentHolderIdRef.current = null;
      lastHolderCoordsRef.current = null;
      remainingCycleIdsRef.current.clear();
      return;
    }

    let timer: ReturnType<typeof setTimeout> | undefined;
    let isMounted = true;

    const pickNextPass = () => {
      if (!isMounted) return;
      const list = playersRef.current;

      if (!list || list.length < 2) {
        setPassState(null);
        timer = setTimeout(pickNextPass, 900);
        return;
      }

      // Resolve current ball holder (continuity: always pass FROM whoever just received it)
      let fromPlayer = currentHolderIdRef.current
        ? list.find((p) => p.id === currentHolderIdRef.current)
        : undefined;

      if (!fromPlayer) {
        if (lastHolderCoordsRef.current) {
          // If the previous holder was substituted off, hand off to the closest player (incoming sub)
          const last = lastHolderCoordsRef.current;
          fromPlayer = list.reduce((best, candidate) => {
            const dBest = Math.hypot(best.x - last.x, best.y - last.y);
            const dCand = Math.hypot(candidate.x - last.x, candidate.y - last.y);
            return dCand < dBest ? candidate : best;
          }, list[0]);
        } else {
          // Start buildup naturally from the goalkeeper when available, otherwise first player
          fromPlayer = list.find((p) => p.isGk) || list[0];
        }
      }

      // Keep rotation pool synced with active players on court (outfield + goalkeeper)
      const activeIds = new Set(list.map((p) => p.id));
      for (const id of Array.from(remainingCycleIdsRef.current)) {
        if (!activeIds.has(id) || id === fromPlayer.id) {
          remainingCycleIdsRef.current.delete(id);
        }
      }

      // When every player (including GK) has been visited in this cycle, refill for a new rotation
      if (remainingCycleIdsRef.current.size === 0) {
        list.forEach((p) => {
          if (p.id !== fromPlayer!.id) {
            remainingCycleIdsRef.current.add(p.id);
          }
        });
      }

      const candidateReceivers = list.filter((p) => remainingCycleIdsRef.current.has(p.id));
      const pool = candidateReceivers.length > 0
        ? candidateReceivers
        : list.filter((p) => p.id !== fromPlayer!.id);

      if (pool.length === 0) {
        timer = setTimeout(pickNextPass, 1200);
        return;
      }

      // Pick next receiver from unvisited rotation pool (guarantees GK & every outfield player rotate)
      const toPlayer = pool[Math.floor(Math.random() * pool.length)];
      remainingCycleIdsRef.current.delete(toPlayer.id);

      currentHolderIdRef.current = toPlayer.id;
      lastHolderCoordsRef.current = { x: toPlayer.x, y: toPlayer.y };

      const { pitchRotation: rot, swappedSides: swapped } = transformRef.current;
      const from = transformCoords(fromPlayer.x, fromPlayer.y, rot, swapped);
      const to = transformCoords(toPlayer.x, toPlayer.y, rot, swapped);

      const dist = Math.hypot(to.x - from.x, to.y - from.y);
      const durationSec = Math.min(1.15, Math.max(0.65, 0.55 + dist * 0.0075));
      const directionSign = to.x >= from.x ? 1 : -1;
      const spinDeg = directionSign * Math.round(360 + dist * 4.5);

      passCounterRef.current += 1;
      setPassState({
        passId: passCounterRef.current,
        from,
        to,
        fromId: fromPlayer.id,
        toId: toPlayer.id,
        spinDeg,
        durationSec,
      });

      // Brief control pause at receiver before launching the next pass
      const nextDelayMs = Math.round(durationSec * 1000) + 750;
      timer = setTimeout(pickNextPass, nextDelayMs);
    };

    // Short initial delay so pitch coordinates settle smoothly
    timer = setTimeout(pickNextPass, 250);

    return () => {
      isMounted = false;
      if (timer) clearTimeout(timer);
    };
  }, [isTimerRunning]);

  if (!isTimerRunning || !passState) return null;

  return (
    <div className="absolute inset-0 pointer-events-none z-30 overflow-hidden">
      {/* Passing trajectory line */}
      <svg className="absolute inset-0 w-full h-full" xmlns="http://www.w3.org/2000/svg">
        <motion.line
          key={`line-${passState.passId}`}
          initial={{ pathLength: 0, opacity: 0.7 }}
          animate={{ pathLength: [0, 1, 1], opacity: [0.65, 0.55, 0] }}
          transition={{ duration: passState.durationSec + 0.55, times: [0, 0.65, 1], ease: "easeOut" }}
          x1={`${passState.from.x}%`}
          y1={`${passState.from.y}%`}
          x2={`${passState.to.x}%`}
          y2={`${passState.to.y}%`}
          stroke="#34d399"
          strokeWidth="2.2"
          strokeDasharray="5 5"
          strokeLinecap="round"
        />
      </svg>

      {/* Subtle reception ring pulse when ball arrives at receiver */}
      <motion.div
        key={`recv-${passState.passId}`}
        initial={{ left: `${passState.to.x}%`, top: `${passState.to.y}%`, scale: 0.4, opacity: 0 }}
        animate={{ scale: [0.4, 1.45, 1.75], opacity: [0, 0.65, 0] }}
        transition={{
          delay: Math.max(0.1, passState.durationSec - 0.08),
          duration: 0.55,
          ease: "easeOut",
        }}
        className="absolute -translate-x-1/2 -translate-y-1/2 w-8 h-8 rounded-full border-2 border-emerald-400/80"
      />

      {/* Classic Soccer Ball rolling smoothly from current holder to next receiver */}
      <motion.div
        key={`ball-${passState.passId}`}
        initial={{
          left: `${passState.from.x}%`,
          top: `${passState.from.y}%`,
          scale: 0.9,
          opacity: 0.95,
        }}
        animate={{
          left: `${passState.to.x}%`,
          top: `${passState.to.y}%`,
          scale: [0.9, 1.15, 0.95],
          opacity: 1,
        }}
        transition={{
          duration: passState.durationSec,
          ease: [0.22, 1, 0.36, 1],
        }}
        className="absolute -translate-x-1/2 -translate-y-1/2 flex items-center justify-center filter drop-shadow-[0_4px_8px_rgba(0,0,0,0.75)]"
      >
        <motion.div
          initial={{ rotate: 0 }}
          animate={{ rotate: passState.spinDeg }}
          transition={{ duration: passState.durationSec, ease: [0.22, 1, 0.36, 1] }}
          className="w-5 h-5 sm:w-6 sm:h-6 rounded-full bg-white flex items-center justify-center shadow-md ring-1 ring-black/40"
        >
          <SoccerBallIcon size={20} variant="classic" className="w-full h-full" />
        </motion.div>
      </motion.div>
    </div>
  );
};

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
  matchId,
  autoRotationHints,
  matchAvatarDisplayMode,
  tacticsPitchView,
  isTimerRunning = false,
  showLivePassingBall = true,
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

  // Detect and migrate older/buggy/malformed default formations
  const isBuggyOrClusteredTactics = (t?: unknown) => {
    if (!Array.isArray(t) || t.length < 5) return true;
    if (t.some(p => !p || typeof p !== 'object' || !Number.isFinite(Number((p as any).x)) || !Number.isFinite(Number((p as any).y)))) {
      return true;
    }
    const list = t as { id: string; x: number; y: number; label: string }[];
    // Check old hardcoded default where players were crowded between y:10 and y:40
    if (list[0]?.y === 40 && list[1]?.y === 30 && list[4]?.y === 10) return true;
    // Check old Rombo preset where Cierre (y:65) and GK (y:85) overlapped
    if (list[0]?.y === 85 && list[1]?.y === 65 && list[4]?.y === 25) return true;
    return false;
  };

  const hasValidTeamTactics = Array.isArray(teamTactics) && teamTactics.length > 0 && !isBuggyOrClusteredTactics(teamTactics);
  const rawTactics = hasValidTeamTactics
    ? teamTactics
    : defaultTactics;

  const sourceTacticsPitchView: PitchViewMode = React.useMemo(() => {
    if (hasValidTeamTactics) {
      return tacticsPitchView || detectTacticsPitchView(teamTactics);
    }
    return 'half';
  }, [hasValidTeamTactics, teamTactics, tacticsPitchView]);

  const tactics = React.useMemo(
    () => convertTacticsForPitchView(rawTactics, sourceTacticsPitchView, pitchView),
    [rawTactics, sourceTacticsPitchView, pitchView]
  );

  const activeAnchors = pitchView === 'full' ? PITCH_FULL_ANCHOR_POINTS : PITCH_ANCHOR_POINTS;

  // Map of playerId -> slotKey
  // Default tactical slots for the 5 on-pitch players
  const defaultPlayerSlots = React.useMemo(() => {
    const slots: Record<string, string> = {};
    const used = new Set<string>();
    homePlayers.forEach((player, index) => {
      if (!player) return;
      const pos = tactics[index];
      const fallbackRow = pitchView === 'full' ? index + 3 : index;
      const slot = pos ? getAnchorForTacticsPos(pos, used, pitchView) : (index === 0 ? 'GK' : `1-${fallbackRow}`);
      used.add(slot);
      slots[player.id] = slot;
    });
    return slots;
  }, [homePlayers, tactics, pitchView]);

  // Combined slots: external playerSlots taking precedence over defaultPlayerSlots
  const effectiveSlots = React.useMemo(() => {
    const combined: Record<string, string> = {};
    const usedAnchors = new Set<string>();

    homePlayers.forEach((player) => {
      if (!player) return;
      const rawSlot = playerSlots?.[player.id] || defaultPlayerSlots[player.id] || 'GK';
      
      let translatedSlot = rawSlot;
      
      if (!activeAnchors.some(a => a.id === translatedSlot) || usedAnchors.has(translatedSlot)) {
        // Fallback if slot is invalid or already used
        const free = activeAnchors.find(a => !usedAnchors.has(a.id));
        translatedSlot = free ? free.id : (pitchView === 'full' ? '1-4' : '1-1');
      }
      
      usedAnchors.add(translatedSlot);
      combined[player.id] = translatedSlot;
    });
    return combined;
  }, [homePlayers, playerSlots, defaultPlayerSlots, activeAnchors, pitchView]);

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

  const activePitchPlayersForPass = React.useMemo(() => {
    const list: PassingPlayerNode[] = [];
    activeAnchors.forEach(anchor => {
      const occupant = slotToPlayerMap.get(anchor.id);
      if (occupant) {
        list.push({ id: occupant.id, x: anchor.x, y: anchor.y, isGk: Boolean(anchor.isGk) });
      }
    });
    return list;
  }, [activeAnchors, slotToPlayerMap]);

  // The active goalkeeper on pitch is the player in the 'GK' slot
  const gkPlayerOnPitch = React.useMemo(() => {
    return slotToPlayerMap.get('GK') || homePlayers.find((p, idx) => {
      const pos = tactics[idx];
      return pos && isGkTacticPos(pos, pitchView);
    }) || homePlayers[0] || null;
  }, [slotToPlayerMap, homePlayers, tactics, pitchView]);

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

  const getPitchBg = () => getVistaCPitchBg(pitchColor);

  const getPitchPattern = () => getVistaCPitchPattern(pitchColor);

  return (
    <div 
      data-testid={`futsal-pitch-${layout}`}
      data-pitch-view={pitchView}
      className={cn(
        "relative w-full max-w-[500px] sm:max-w-[540px] mx-auto rounded-2xl border-2 border-white/20 overflow-hidden shadow-2xl transition-all duration-500",
        pitchView === 'full' 
          ? (isHorizontalFull ? "aspect-[880/500]" : "aspect-[500/880]") 
          : "aspect-[500/440]",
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

      {/* Unified Vista C Markings (Half 500x440, Full Vertical 500x880, Full Horizontal 880x500) */}
      {pitchView === 'half' ? (
        <div
          className="absolute inset-0 pointer-events-none transition-transform duration-500"
          style={{
            transform: pitchRotation ? `rotate(${pitchRotation}deg)` : 'none',
          }}
        >
          <FutsalHalfPitchMarkings patternIdSuffix={`pitch-${layout}`} />
        </div>
      ) : isHorizontalFull ? (
        <div 
          className="absolute inset-0 pointer-events-none transition-transform duration-500"
          style={{ transform: pitchRotation === 270 ? 'rotate(180deg)' : 'none' }}
        >
          <FutsalFullPitchHorizontalMarkings patternIdSuffix={`pitch-full-h-${layout}`} />
        </div>
      ) : (
        <div 
          className="absolute inset-0 pointer-events-none transition-transform duration-500"
          style={{ 
            transform: pitchRotation ? `rotate(${pitchRotation}deg)` : 'none'
          }}
        >
          <FutsalFullPitchMarkings patternIdSuffix={`pitch-full-${layout}`} />
        </div>
      )}

      {/* Court Area: Exact Vista C 5x4 (Half) or 5x6+GK (Full) Grid & Anchor Points & On-Pitch Players */}
      <div className={cn(
        "absolute inset-0",
        isHorizontalFull ? "py-0.5 sm:py-1.5 px-0" : "px-0.5 sm:px-1.5 pt-0.5 sm:pt-1.5 pb-0"
      )}>
        <div className="relative h-full w-full">
          {/* Live Ball Passing Simulation Animation (aligned 1:1 with player coordinates) */}
          <PitchPassingAnimation
            activePlayers={activePitchPlayersForPass}
            isTimerRunning={Boolean(isTimerRunning && showLivePassingBall)}
            pitchRotation={pitchRotation}
            swappedSides={swappedSides}
          />
          {/* Tactical Grid Background */}
          {pitchView === 'half' ? (
            <div
              className="absolute inset-0 grid grid-cols-5 grid-rows-[1fr_1fr_1fr_1.4fr] gap-0.5 sm:gap-1 pointer-events-none opacity-25 transition-transform duration-500"
              style={{ transform: pitchRotation ? `rotate(${pitchRotation}deg)` : 'none' }}
            >
              {Array.from({ length: 20 }).map((_, i) => {
                const rowIdx = Math.floor(i / 5);
                const colIdx = i % 5;
                const isGkCell = rowIdx === 3 && colIdx === 2;
                const isOutfieldCell = rowIdx < 3;
                const showCell = isOutfieldCell || isGkCell;
                return (
                  <div
                    key={i}
                    className={cn(
                      "rounded-lg flex items-center justify-center relative",
                      showCell ? "border border-white/20 border-dashed" : "border-none"
                    )}
                  >
                    {showCell && <div className="w-1 h-1 rounded-full bg-white/35" />}
                  </div>
                );
              })}
            </div>
          ) : isHorizontalFull ? (
            <div
              className="absolute inset-0 grid grid-cols-[1.4fr_1fr_1fr_1fr_1fr_1fr_1fr_1.4fr] grid-rows-5 gap-0.5 sm:gap-1 pointer-events-none opacity-25 transition-transform duration-500"
              style={{ transform: pitchRotation === 270 ? 'rotate(180deg)' : 'none' }}
            >
              {Array.from({ length: 40 }).map((_, i) => {
                const rowIdx = Math.floor(i / 8);
                const colIdx = i % 8;
                const isOwnGkCell = colIdx === 0 && rowIdx === 2;
                const isOutfieldCell = colIdx >= 1 && colIdx <= 6;
                const showCell = isOutfieldCell || isOwnGkCell;
                return (
                  <div
                    key={i}
                    className={cn(
                      "rounded-lg flex items-center justify-center relative",
                      showCell ? "border border-white/20 border-dashed" : "border-none"
                    )}
                  >
                    {showCell && <div className="w-1 h-1 rounded-full bg-white/35" />}
                  </div>
                );
              })}
            </div>
          ) : (
            <div
              className="absolute inset-0 grid grid-cols-5 grid-rows-[1.4fr_1fr_1fr_1fr_1fr_1fr_1fr_1.4fr] gap-0.5 sm:gap-1 pointer-events-none opacity-25 transition-transform duration-500"
              style={{ transform: pitchRotation ? `rotate(${pitchRotation}deg)` : 'none' }}
            >
              {Array.from({ length: 40 }).map((_, i) => {
                const rowIdx = Math.floor(i / 5);
                const colIdx = i % 5;
                // Row 0 = opponent goal (NO opponent GK position), Rows 1..6 = outfield (0..5), Row 7 col 2 = own GK
                const isOwnGkCell = rowIdx === 7 && colIdx === 2;
                const isOutfieldCell = rowIdx >= 1 && rowIdx <= 6;
                const showCell = isOutfieldCell || isOwnGkCell;
                return (
                  <div
                    key={i}
                    className={cn(
                      "rounded-lg flex items-center justify-center relative",
                      showCell ? "border border-white/20 border-dashed" : "border-none"
                    )}
                  >
                    {showCell && <div className="w-1 h-1 rounded-full bg-white/35" />}
                  </div>
                );
              })}
            </div>
          )}

          {/* Unified Positions and Players on Pitch */}
          {activeAnchors.map(anchor => {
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
                    "absolute -translate-x-1/2 -translate-y-1/2 flex items-center justify-center rounded-full transition-all duration-200 z-10 select-none",
                    pitchView === 'full' ? "w-10 h-10 sm:w-12 sm:h-12" : "w-11 h-11 sm:w-14 sm:h-14",
                    isTarget
                      ? "border-2 border-dashed border-emerald-400 bg-emerald-500/15 hover:bg-emerald-500/30 hover:border-emerald-300 hover:scale-110 cursor-pointer shadow-lg shadow-emerald-500/20 animate-pulse"
                      : "border border-dashed border-white/20 bg-white/5 hover:bg-white/10 hover:border-white/50 opacity-60 hover:opacity-100 cursor-pointer"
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
                      "text-[8px] sm:text-[9px] font-black uppercase tracking-wider",
                      isTarget ? "text-emerald-300 font-extrabold scale-110" : "text-white/60"
                    )}>
                      {isGk ? 'POR' : anchor.label}
                    </span>
                  </div>
                </div>
              );
            }

            return (
              <div 
                key={occupant.id}
                data-pitch-slot={anchor.id}
                className={cn(
                  "absolute -translate-x-1/2 -translate-y-1/2 flex items-center justify-center rounded-full transition-all duration-300 z-20",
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
                    matchAvatarDisplayMode={matchAvatarDisplayMode}
                    currentMatchTime={currentMatchTime}
                    teamAverageTimePlayed={teamAverageTimePlayed}
                    isGkPosition={isGk}
                    viewingTeamId={viewingTeamId}
                    isCaptain={effectiveCaptainId !== undefined ? occupant.id === effectiveCaptainId : occupant.isCaptain}
                    matchPlayerNumber={matchPlayerNumbers?.[occupant.id]}
                    matchId={matchId}
                    autoRotationHint={autoRotationHints?.[occupant.id] || null}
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
