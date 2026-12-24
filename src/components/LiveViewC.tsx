import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Plus, AlertTriangle, Flag, Timer, Layout, Check, X, Users, Shield, Play, Pause, Square, Clock, ThumbsUp, ChevronRight, StickyNote, Settings, Move, RotateCcw, Trophy, UserPlus, UserMinus, ChevronDown, ChevronUp, Lock, Shirt } from 'lucide-react';
import { Match, Player, MatchEvent, Team, Competition, LiveAvatarSettings, DEFAULT_LIVE_AVATAR_SETTINGS, TechnicalMember, getTeamFullCategoryName, getTeamDisplayName, getMatchCategoryBadgeInfo, getLiveTeamName, ClubProfile } from '../types';
import { PitchPlayer } from './FutsalPitch';
import { SubstitutionLine } from './SubstitutionLine';
import { TeamCrest } from './TeamCrest';
import { FoulIndicator } from './FoulIndicator';
import QuickSubRadialMenu from './QuickSubRadialMenu';
import { cn } from '../lib/utils';
import { getBenchRotationState, canUncallMatchPlayer } from '../lib/matchUtils';
import { useLiveMatchDuration } from '../lib/liveClockStore';

interface LiveViewCProps {
  match: Match;
  players: Player[];
  homePlayers: (Player | undefined)[];
  benchPlayers: Player[];
  allPlayers: Player[];
  teams?: Team[];
  competitions?: Competition[];
  foulsA?: number;
  foulsB?: number;
  currentMatchStats: Record<string, any>;
  matchEvents: MatchEvent[];
  isHome: boolean;
  onSwap: (p1Id: string, p2Id?: string) => void;
  selectedPlayerId: string | null;
  setSelectedPlayerId: (id: string | null) => void;
  pendingSubstitutions: Array<{ playerOutId: string; playerInId: string }>;
  onConfirmSubstitutions: () => void;
  onCancelSubstitutions: () => void;
  pitchColor?: 'blue' | 'green' | 'parquet' | 'black';
  liveAvatarSettings?: LiveAvatarSettings;
  currentMatchTime?: number;
  tactics?: { id: string; x: number; y: number; label: string }[];
  t: (key: any) => string;
  onGoalClick: () => void;
  onCardsClick: () => void;
  onFoulClick: () => void;
  onTimeoutClick: () => void;
  onTacticsClick: () => void;
  isTimerRunning?: boolean;
  onToggleTimer?: () => void;
  advancePeriod?: (isBreak?: boolean) => void | Promise<void>;
  onMatchSettingsClick?: () => void;
  onNotesClick?: () => void;
  onScoreEditClick?: (team: 'A' | 'B') => void;
  formatTime?: (seconds: number) => string;
  technicalTeamMembers?: TechnicalMember[];
  rivalTechnicalTeamMembers?: TechnicalMember[];
  clubProfile?: ClubProfile;
  selectedTechnicalMemberId?: string | null;
  onSelectTechnicalMember?: (id: string | null) => void;
  uncalledPlayers?: Player[];
  onAddToMatch?: (playerId: string) => void;
  onRemoveFromMatch?: (playerId: string) => void;
  showRealClockInLive?: boolean;
  effectiveCaptainId?: string | null;
  onCaptainClick?: () => void;
  matchPlayerNumbers?: Record<string, number>;
  onDorsalClick?: () => void;
  tacticsResetSignal?: number;
  onOutOfTacticalPositionChange?: (isOut: boolean) => void;
}

// 5 horizontal positions (cols: 0..4) and 3 vertical positions (rows: 0..2) = 15 outfield grid positions
const GRID_COLS = 5;
const GRID_ROWS = 3;

// Default tactical slot assignments for outfield players in half-pitch rotated 90° left
// Top: Row 0 (Ataque / Pívot)
// Middle: Row 1 (Medios / Alas)
// Bottom: Row 2 (Defensa / Cierre)
const DEFAULT_OUTFIELD_SLOTS = [
  { key: '2-2', label: 'CIE' },   // Cierre (Col 2, Row 2 - defensa central)
  { key: '0-1', label: 'ALA-I' }, // Ala Izquierda (Col 0, Row 1 - banda izquierda)
  { key: '4-1', label: 'ALA-D' }, // Ala Derecha (Col 4, Row 1 - banda derecha)
  { key: '2-0', label: 'PIV' },   // Pívot (Col 2, Row 0 - ataque central)
  { key: '1-1', label: 'MED-I' }, // Interior Izquierdo
  { key: '3-1', label: 'MED-D' }, // Interior Derecho
  { key: '1-0', label: 'PIV-I' }, // Pívot Izquierdo
  { key: '3-0', label: 'PIV-D' }, // Pívot Derecho
];

const RealClockBadgeC = React.memo(() => {
  const [currentRealTime, setCurrentRealTime] = useState<string>(() => {
    const d = new Date();
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  });

  useEffect(() => {
    const timer = setInterval(() => {
      const d = new Date();
      setCurrentRealTime(d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 font-mono font-black text-[11px] shrink-0 shadow-sm">
      <Clock className="w-3.5 h-3.5 animate-pulse" />
      <span>{currentRealTime}</span>
    </div>
  );
});

const LiveViewCComponent: React.FC<LiveViewCProps> = ({
  match,
  players,
  homePlayers,
  benchPlayers,
  allPlayers,
  teams,
  competitions,
  foulsA: propFoulsA,
  foulsB: propFoulsB,
  currentMatchStats,
  matchEvents,
  isHome,
  onSwap,
  selectedPlayerId,
  setSelectedPlayerId,
  pendingSubstitutions,
  onConfirmSubstitutions,
  onCancelSubstitutions,
  pitchColor = 'blue',
  liveAvatarSettings = DEFAULT_LIVE_AVATAR_SETTINGS,
  currentMatchTime = 0,
  tactics,
  t,
  onGoalClick,
  onCardsClick,
  onFoulClick,
  onTimeoutClick,
  onTacticsClick,
  isTimerRunning = false,
  onToggleTimer,
  advancePeriod,
  onMatchSettingsClick,
  onNotesClick,
  onScoreEditClick,
  formatTime,
  technicalTeamMembers = [],
  rivalTechnicalTeamMembers = [],
  clubProfile,
  selectedTechnicalMemberId,
  onSelectTechnicalMember,
  uncalledPlayers = [],
  onAddToMatch,
  onRemoveFromMatch,
  showRealClockInLive = false,
  effectiveCaptainId,
  onCaptainClick,
  matchPlayerNumbers,
  onDorsalClick,
  tacticsResetSignal = 0,
  onOutOfTacticalPositionChange,
}) => {
  // Mapping of playerId -> slotKey ("GK" or "col-row")
  const [playerGridSlots, setPlayerGridSlots] = useState<Record<string, string>>({});
  const [quickSubPlayerId, setQuickSubPlayerId] = useState<string | null>(null);
  const liveDuration = useLiveMatchDuration(match?.id, match?.duration || 0, isTimerRunning);
  const [isUncalledCollapsed, setIsUncalledCollapsed] = useState<boolean | null>(null);
  const [isTechnicalTeamCollapsed, setIsTechnicalTeamCollapsed] = useState(true);

  const isMatchStarted = Boolean(match && (match.status !== 'SCHEDULED' || (match.duration && match.duration > 0) || match.globalTimerStarted));
  const effectiveUncalledCollapsed = isUncalledCollapsed !== null ? isUncalledCollapsed : isMatchStarted;

  useEffect(() => {
    setIsUncalledCollapsed(null);
  }, [match?.id]);

  // Team objects and names for crests and scores
  const teamAObj = useMemo(() => teams?.find(team => team.id === match.teamAId), [teams, match.teamAId]);
  const teamBObj = useMemo(() => teams?.find(team => team.id === match.teamBId), [teams, match.teamBId]);

  // Compute all real clock marks from match.realClockMarks + match.events with strict deduplication
  const allRealClockMarks = useMemo(() => {
    const list: Array<{ time: string; label: string; timestamp: number }> = [];

    const formatHHMM = (ts: number) => {
      const d = new Date(ts);
      const hh = String(d.getHours()).padStart(2, '0');
      const mm = String(d.getMinutes()).padStart(2, '0');
      return `${hh}:${mm}`;
    };

    if (Array.isArray(match.realClockMarks)) {
      match.realClockMarks.forEach(m => {
        if (m && m.time) {
          list.push({
            time: m.time,
            label: (m.label || '').trim(),
            timestamp: typeof m.timestamp === 'number' ? m.timestamp : 0
          });
        }
      });
    }

    // Only fallback to events if realClockMarks is empty
    if (list.length === 0 && Array.isArray(match.events)) {
      const timeEvents = match.events
        .filter(e => e.realTimestamp && ['PERIOD_START', 'PERIOD_END', 'BREAK_START', 'BREAK_END', 'TIMEOUT'].includes(e.type));

      timeEvents.forEach(e => {
        let label = '';
        if (e.type === 'PERIOD_START') label = `Inicio ${e.period}ª Parte`;
        else if (e.type === 'PERIOD_END') label = `Fin ${e.period}ª Parte`;
        else if (e.type === 'BREAK_START') label = `Descanso`;
        else if (e.type === 'BREAK_END') label = `Fin Descanso`;
        else if (e.type === 'TIMEOUT') {
          const tTeam = e.teamId ? teams?.find(t => t.id === e.teamId) : null;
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
        // Case A: Same time string (HH:MM) and matching normalized label
        if (existing.time === item.time && normExisting === normLabel) return true;
        // Case B: Timestamps within 10 seconds of each other and matching normalized label
        if (item.timestamp && existing.timestamp && Math.abs(existing.timestamp - item.timestamp) < 10000 && normExisting === normLabel) return true;
        return false;
      });
      if (!isDup) {
        uniqueList.push(item);
      }
    });

    return uniqueList.sort((a, b) => a.timestamp - b.timestamp);
  }, [match.realClockMarks, match.events, teams]);

  const [timeoutElapsed, setTimeoutElapsed] = useState(0);

  useEffect(() => {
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


  const teamAName = useMemo(() => {
    if (teamAObj) {
      return getLiveTeamName(teamAObj, clubProfile);
    }
    return match.isMyTeamLocal !== false ? (t('myTeam') || 'LOCAL') : (t('visitor') || 'VISITANTE');
  }, [teamAObj, match.isMyTeamLocal, t, clubProfile]);

  const teamBName = useMemo(() => {
    if (teamBObj) {
      return getLiveTeamName(teamBObj, clubProfile);
    }
    return match.isMyTeamLocal !== false ? (t('visitor') || 'VISITANTE') : (t('myTeam') || 'LOCAL');
  }, [teamBObj, match.isMyTeamLocal, t, clubProfile]);

  // Bench Team & Category configuration
  const benchTeamObj = useMemo(() => {
    return match.isMyTeamLocal !== false ? teamAObj : teamBObj;
  }, [match.isMyTeamLocal, teamAObj, teamBObj]);

  const { benchCategoryName, benchCategoryLetter } = useMemo(() => {
    const badge = getMatchCategoryBadgeInfo(match, teams || [], competitions || []);
    let cat = benchTeamObj?.category || '';
    if (!cat && benchTeamObj?.name) {
      const matchCat = benchTeamObj.name.match(/(Escoleta|Prebenjamín|Benjamín|Alevín|Infantil|Cadete|Juvenil|Senior|Femenino|Senior Femenino|Veteranos)/i);
      if (matchCat) cat = matchCat[1];
    }
    if (!cat && badge?.category) {
      cat = badge.category;
    }
    const letter = benchTeamObj?.letter 
      ? benchTeamObj.letter.trim().toUpperCase() 
      : (badge?.letter ? badge.letter.trim().toUpperCase() : undefined);

    const finalCat = cat || (letter ? 'Equipo' : (benchTeamObj ? getTeamDisplayName(benchTeamObj) : (match.isMyTeamLocal !== false ? teamAName : teamBName)));

    return {
      benchCategoryName: finalCat,
      benchCategoryLetter: letter
    };
  }, [match, teams, benchTeamObj, teamAName, teamBName]);

  const displayFoulsA = useMemo(() => {
    if (typeof propFoulsA === 'number') return propFoulsA;
    return (matchEvents || []).filter(e => 
      e.type === 'FOUL' && 
      (e.teamId === match.teamAId || (!e.teamId && players.some(p => p.id === e.playerId && p.teamId === match.teamAId))) &&
      (e.period === match.currentPeriod || e.period === undefined)
    ).length;
  }, [propFoulsA, matchEvents, match.teamAId, match.currentPeriod, players]);

  const displayFoulsB = useMemo(() => {
    if (typeof propFoulsB === 'number') return propFoulsB;
    return (matchEvents || []).filter(e => 
      e.type === 'FOUL' && 
      (e.teamId === match.teamBId || (!e.teamId && players.some(p => p.id === e.playerId && p.teamId === match.teamBId))) &&
      (e.period === match.currentPeriod || e.period === undefined)
    ).length;
  }, [propFoulsB, matchEvents, match.teamBId, match.currentPeriod, players]);

  // Active on-pitch player IDs
  const activePitchPlayerIds = useMemo(() => {
    return homePlayers.filter((p): p is Player => !!p).map(p => p.id);
  }, [homePlayers]);

  const activeTactics = tactics || match.tactics;

  // Function to reset all players back to initial tactical formation positions
  const resetToTactics = () => {
    const next: Record<string, string> = {};
    const usedSlots = new Set<string>();

    if (activeTactics && activeTactics.length === 5) {
      homePlayers.forEach((player, index) => {
        if (!player) return;
        const pos = activeTactics[index];
        if (!pos) return;

        let targetSlot = 'GK';
        if (pos.label === 'GK' || pos.y >= 75) {
          targetSlot = 'GK';
        } else {
          const col = Math.min(4, Math.max(0, Math.round((pos.x - 10) / 20)));
          const row = Math.min(2, Math.max(0, Math.round((pos.y - 15) / 22)));
          targetSlot = `${col}-${row}`;
        }

        if (!usedSlots.has(targetSlot)) {
          next[player.id] = targetSlot;
          usedSlots.add(targetSlot);
        } else {
          for (let r = 0; r < GRID_ROWS; r++) {
            for (let c = 0; c < GRID_COLS; c++) {
              const candidate = `${c}-${r}`;
              if (!usedSlots.has(candidate)) {
                next[player.id] = candidate;
                usedSlots.add(candidate);
                break;
              }
            }
            if (next[player.id]) break;
          }
        }
      });
      setPlayerGridSlots(next);
    }
  };

  // Synchronize playerGridSlots with active on-pitch players while preserving manual custom positions
  useEffect(() => {
    setPlayerGridSlots(prev => {
      const next: Record<string, string> = {};
      const usedSlots = new Set<string>();

      // 1. Preserve existing custom/manual slot assignments for players still on pitch
      activePitchPlayerIds.forEach(id => {
        const slotKey = prev[id];
        if (slotKey && !usedSlots.has(slotKey)) {
          next[id] = slotKey;
          usedSlots.add(slotKey);
        }
      });

      // 2. Find players on pitch who do not have an assigned slot yet
      const unassignedIds = activePitchPlayerIds.filter(id => !next[id]);
      if (unassignedIds.length === 0) {
        const hasChanged = Object.keys(next).length !== Object.keys(prev).length ||
          Object.keys(next).some(k => next[k] !== prev[k]);
        return hasChanged ? next : prev;
      }

      // 3. For new/unassigned players, map using activeTactics or default slots
      unassignedIds.forEach(id => {
        const pIndex = homePlayers.findIndex(p => p?.id === id);
        if (pIndex !== -1 && activeTactics && activeTactics[pIndex]) {
          const pos = activeTactics[pIndex];
          let targetSlot = 'GK';
          if (pos.label === 'GK' || pos.y >= 75) {
            targetSlot = 'GK';
          } else {
            const col = Math.min(4, Math.max(0, Math.round((pos.x - 10) / 20)));
            const row = Math.min(2, Math.max(0, Math.round((pos.y - 15) / 22)));
            targetSlot = `${col}-${row}`;
          }

          if (!usedSlots.has(targetSlot)) {
            next[id] = targetSlot;
            usedSlots.add(targetSlot);
            return;
          }
        }

        // If Goalkeeper position ('GK') is free, prioritize assigning goalkeeper
        const p = players.find(player => player.id === id);
        const posStr = String(p?.position || '').toUpperCase();
        if (!usedSlots.has('GK') && (posStr === 'GK' || posStr === 'PORTERO' || (p as any)?.isGoalkeeper)) {
          next[id] = 'GK';
          usedSlots.add('GK');
          return;
        }

        // Otherwise assign to first available grid slot
        for (let r = 0; r < GRID_ROWS; r++) {
          for (let c = 0; c < GRID_COLS; c++) {
            const candidate = `${c}-${r}`;
            if (!usedSlots.has(candidate)) {
              next[id] = candidate;
              usedSlots.add(candidate);
              return;
            }
          }
        }

        if (!usedSlots.has('GK')) {
          next[id] = 'GK';
          usedSlots.add('GK');
        }
      });

      const hasChanged = Object.keys(next).length !== Object.keys(prev).length ||
        Object.keys(next).some(k => next[k] !== prev[k]);
      return hasChanged ? next : prev;
    });
  }, [activePitchPlayerIds.join(','), activeTactics]);

  // Compute player in each slot ("GK" or "col-row")
  const slotToPlayerMap = useMemo(() => {
    const map = new Map<string, Player>();
    activePitchPlayerIds.forEach(id => {
      const slotKey = playerGridSlots[id];
      if (slotKey) {
        const player = players.find(p => p.id === id);
        if (player) {
          map.set(slotKey, player);
        }
      }
    });
    return map;
  }, [activePitchPlayerIds, playerGridSlots, players]);

  // Check if any on-pitch player is currently out of their default tactical formation position
  const isOutOfTacticalPosition = useMemo(() => {
    if (!activeTactics || activeTactics.length !== 5) return false;
    return homePlayers.some((player, index) => {
      if (!player) return false;
      const currentSlot = playerGridSlots[player.id];
      const pos = activeTactics[index];
      if (!pos) return false;

      let defaultSlot = 'GK';
      if (pos.label === 'GK' || pos.y >= 75) {
        defaultSlot = 'GK';
      } else {
        const col = Math.min(4, Math.max(0, Math.round((pos.x - 10) / 20)));
        const row = Math.min(2, Math.max(0, Math.round((pos.y - 15) / 22)));
        defaultSlot = `${col}-${row}`;
      }
      return currentSlot && currentSlot !== defaultSlot;
    });
  }, [homePlayers, activeTactics, playerGridSlots]);

  useEffect(() => {
    onOutOfTacticalPositionChange?.(Boolean(isOutOfTacticalPosition));
  }, [isOutOfTacticalPosition, onOutOfTacticalPositionChange]);

  useEffect(() => {
    if (tacticsResetSignal > 0) {
      resetToTactics();
    }
  }, [tacticsResetSignal]);

  // Bench rotation & fatigue calculation
  // "la posición en pista es la que determina la exclusión del cansancio, en lugar de dejar fuera al portero por su ficha"
  const benchRotationData = useMemo(() => {
    const currentTeamId = match.isMyTeamLocal !== false ? match.teamAId : match.teamBId;
    const uncalledIds = new Set(uncalledPlayers.map(p => p.id));
    const squadPlayers = players.filter(p => p.teamId === currentTeamId && p.status !== 'dropped' && !uncalledIds.has(p.id));
    const gkPlayerOnPitch = slotToPlayerMap.get('GK');
    const outfieldSquadPlayers = squadPlayers.filter(p => {
      const isPlayingGK = gkPlayerOnPitch?.id === p.id;
      const hasRedCard = (match.events || []).some(e => e.type === 'RED_CARD' && e.playerId === p.id) ||
                         (currentMatchStats[p.id]?.redCards || 0) > 0;
      return !isPlayingGK && !hasRedCard;
    });
    const totalTeamTime = outfieldSquadPlayers.reduce((acc, p) => acc + (currentMatchStats[p.id]?.timePlayed || 0), 0);
    const teamAvgTime = outfieldSquadPlayers.length > 0 ? totalTeamTime / outfieldSquadPlayers.length : 0;
    const minRest = liveAvatarSettings?.minRestSeconds ?? 90;
    const fatigueMode = liveAvatarSettings?.fatigueMode || 'mixed';
    const benchRotation = getBenchRotationState(
      benchPlayers,
      match.events,
      currentMatchStats,
      match.duration,
      minRest,
      totalTeamTime > 0 || match.duration > 0,
      fatigueMode
    );
    return { benchRotation, teamAvgTime };
  }, [match.isMyTeamLocal, match.teamAId, match.teamBId, uncalledPlayers, match.events, match.duration, players, slotToPlayerMap, currentMatchStats, liveAvatarSettings, benchPlayers]);

  const { benchRotation, teamAvgTime } = benchRotationData;

  // Pitch surface background class
  const getPitchBgClass = () => {
    switch (pitchColor) {
      case 'green': return 'bg-emerald-800';
      case 'parquet': return 'bg-[#d97706]';
      case 'black': return 'bg-zinc-950';
      case 'blue':
      default: return 'bg-[#005596]';
    }
  };

  // Move or place player into target slot ("GK" or "col-row")
  const handleAssignToSlot = (playerId: string, targetSlotKey: string) => {
    const occupant = slotToPlayerMap.get(targetSlotKey);
    const isPlayerOnPitch = activePitchPlayerIds.includes(playerId);

    if (isPlayerOnPitch) {
      if (occupant && occupant.id !== playerId) {
        // Swap slots between two players on pitch
        const sourceSlot = playerGridSlots[playerId] || '0-0';
        setPlayerGridSlots(prev => ({
          ...prev,
          [playerId]: targetSlotKey,
          [occupant.id]: sourceSlot,
        }));
      } else {
        // Move player to empty target slot on pitch (out of default tactical position)
        setPlayerGridSlots(prev => ({
          ...prev,
          [playerId]: targetSlotKey,
        }));
      }
      setSelectedPlayerId(null);
    } else {
      // Player is from the bench
      if (occupant) {
        // Substitute occupant with the bench player
        onSwap(playerId, occupant.id);
        setPlayerGridSlots(prev => ({
          ...prev,
          [playerId]: targetSlotKey,
        }));
      } else if (activePitchPlayerIds.length < 5) {
        // Bench player joins pitch into empty slot
        onSwap(playerId, 'PITCH');
        setPlayerGridSlots(prev => ({
          ...prev,
          [playerId]: targetSlotKey,
        }));
      } else {
        // Pitch is full, substitute with selected or select this player
        if (selectedPlayerId && activePitchPlayerIds.includes(selectedPlayerId)) {
          onSwap(playerId, selectedPlayerId);
          const oldSlot = playerGridSlots[selectedPlayerId] || targetSlotKey;
          setPlayerGridSlots(prev => ({
            ...prev,
            [playerId]: oldSlot,
          }));
        } else {
          setSelectedPlayerId(playerId);
        }
      }
      setSelectedPlayerId(null);
    }
  };

  const handleQuickSubLongPress = React.useCallback((pId: string) => {
    setQuickSubPlayerId(pId);
  }, []);

  const swapStateRef = React.useRef({
    selectedPlayerId,
    activePitchPlayerIds,
    playerGridSlots,
    pendingSubstitutions,
    uncalledPlayers,
    onAddToMatch,
    onSwap,
    setSelectedPlayerId,
  });
  swapStateRef.current = {
    selectedPlayerId,
    activePitchPlayerIds,
    playerGridSlots,
    pendingSubstitutions,
    uncalledPlayers,
    onAddToMatch,
    onSwap,
    setSelectedPlayerId,
  };

  const handlePlayerSwapOrSelect = React.useCallback((clickedPlayerId: string, p2?: string) => {
    const st = swapStateRef.current;
    if (p2) {
      st.onSwap(clickedPlayerId, p2);
      return;
    }
    if (st.selectedPlayerId && st.selectedPlayerId !== clickedPlayerId) {
      const p1 = st.selectedPlayerId;
      const p2Id = clickedPlayerId;
      const isP1OnPitch = st.activePitchPlayerIds.includes(p1);
      const isP2OnPitch = st.activePitchPlayerIds.includes(p2Id);

      if (isP1OnPitch && isP2OnPitch) {
        const s1 = st.playerGridSlots[p1] || '0-0';
        const s2 = st.playerGridSlots[p2Id] || '0-0';
        setPlayerGridSlots(prev => ({
          ...prev,
          [p1]: s2,
          [p2Id]: s1,
        }));
      } else if (st.uncalledPlayers.some(p => p.id === p1) && !isP2OnPitch) {
        if (st.onAddToMatch) {
          st.onAddToMatch(p1);
        } else {
          st.onSwap(p1, 'BENCH');
        }
      } else {
        st.onSwap(p1, p2Id);
      }
      st.setSelectedPlayerId(null);
    } else if (st.selectedPlayerId === clickedPlayerId) {
      st.setSelectedPlayerId(null);
    } else {
      st.setSelectedPlayerId(clickedPlayerId);
    }
  }, []);

  const handlePlayerDoubleClick = React.useCallback((playerId: string) => {
    const st = swapStateRef.current;
    const isPlayerOnPitch = st.activePitchPlayerIds.includes(playerId);
    if (isPlayerOnPitch) {
      st.onSwap(playerId, 'BENCH');
      st.setSelectedPlayerId(null);
      return;
    }

    if (st.activePitchPlayerIds.length < 5) {
      st.onSwap(playerId, 'PITCH');
      st.setSelectedPlayerId(null);
      return;
    }

    const isPendingPlayer = (id: string) =>
      st.pendingSubstitutions.some(s => s.playerOutId === id || s.playerInId === id);

    const targetOutId =
      st.selectedPlayerId && st.activePitchPlayerIds.includes(st.selectedPlayerId)
        ? st.selectedPlayerId
        : (
            st.activePitchPlayerIds.find(id => st.playerGridSlots[id] !== 'GK' && !isPendingPlayer(id)) ||
            st.activePitchPlayerIds.find(id => !isPendingPlayer(id)) ||
            st.activePitchPlayerIds.find(id => st.playerGridSlots[id] !== 'GK') ||
            st.activePitchPlayerIds[0]
          );

    if (targetOutId) {
      st.onSwap(playerId, targetOutId);
    } else {
      st.onSwap(playerId, 'PITCH');
    }
    st.setSelectedPlayerId(null);
  }, []);

  const handleUncalledDoubleClick = React.useCallback((playerId: string) => {
    const st = swapStateRef.current;
    if (st.onAddToMatch) {
      st.onAddToMatch(playerId);
    } else {
      st.onSwap(playerId, 'BENCH');
    }
    st.setSelectedPlayerId(null);
  }, []);

  const gkPlayer = slotToPlayerMap.get('GK');
  const isGkSelected = !!gkPlayer && selectedPlayerId === gkPlayer.id;
  const isGkPending = !!gkPlayer && pendingSubstitutions.some(
    s => s.playerInId === gkPlayer.id || s.playerOutId === gkPlayer.id
  );

  return (
    <div className="w-full flex flex-col min-h-[580px] bg-zinc-950 select-none rounded-none sm:rounded-b-2xl border-0 sm:border-b sm:border-white/10 shadow-2xl">
      
      {/* Top Header Row: Team Names and Animated Period Label */}
      <div className="w-full h-8 flex justify-between items-center px-4 pt-1 pb-1 bg-black/40 border-b border-white/5 shrink-0 relative z-40">
        <span className="text-xs sm:text-sm md:text-base font-black text-zinc-300 uppercase tracking-[0.15em] truncate max-w-[calc(50vw-60px)]">
          {teamAName}
        </span>
        <button 
          onClick={() => {
            if (match.status === 'FINISHED' && advancePeriod) {
              advancePeriod(false);
            }
          }}
          className={cn(
            "absolute left-1/2 -translate-x-1/2 text-[10px] md:text-[11px] font-black uppercase tracking-widest px-2.5 py-0.5 rounded-md border flex items-center gap-1 transition-all",
            match.status === 'FINISHED' ? "bg-amber-500/20 text-amber-300 border-amber-500/40 hover:bg-amber-500/30 cursor-pointer shadow-sm" : "bg-zinc-800/80 text-zinc-300 border-white/10"
          )}
        >
          {match.status === 'FINISHED' ? (
            <>
              <Trophy size={11} className="text-amber-400 animate-pulse shrink-0" />
              <span>{t('finish') || 'FIN'}</span>
            </>
          ) : (
            `${match.isBreak ? match.currentPeriod + 1 : match.currentPeriod} ${t('part') || 'PARTE'}`
          )}
        </button>
        <span className="text-xs sm:text-sm md:text-base font-black text-zinc-300 uppercase tracking-[0.15em] truncate max-w-[calc(50vw-60px)]">
          {teamBName}
        </span>
      </div>

      {/* ========================================================================= */}
      {/* TOP TOOLBAR: EDGE-TO-EDGE HORIZONTAL ACTION BAR                          */}
      {/* Includes Control (Play, Period), Match Actions (Goal, Cards, Foul,        */}
      {/* Timeout, Tactics) and Header Buttons (Settings, Notes)                    */}
      {/* ========================================================================= */}
      <div className="w-full bg-zinc-950/95 border-b border-white/15 px-1 sm:px-2.5 py-1.5 sm:py-2 flex items-center justify-between gap-1 sm:gap-1.5 shadow-lg z-30 shrink-0 min-h-[46px] sm:min-h-[54px]">
        {/* Timer Start/Stop Display - Aligned directly to left margin, no grouping frame */}
        <button 
          onClick={() => {
            if (match.status === 'FINISHED') return;
            if (!isTimerRunning) {
              if (onToggleTimer) onToggleTimer();
            } else {
              if (advancePeriod) advancePeriod(false);
            }
          }}
          className={cn(
            "px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-xl flex items-center justify-center font-black transition-all active:scale-95 shrink-0 overflow-hidden border shadow-sm",
            match.status === 'TIMEOUT' ? "bg-amber-500/10 border-amber-500/30 text-amber-500" :
            match.status === 'FINISHED' ? "bg-zinc-800 border-white/10 text-white" :
            !isTimerRunning 
              ? "bg-emerald-500/20 text-emerald-400 border-emerald-500/50 hover:bg-emerald-500/30"
              : "bg-red-500/20 text-red-400 border-red-500/50 hover:bg-red-500/30"
          )}
          title={!isTimerRunning ? "Iniciar" : "Finalizar Parte"}
        >
          <span className={cn(
            "font-mono font-black tabular-nums leading-none tracking-tight text-2xl sm:text-[28px]",
            (!isTimerRunning && match.status === 'PAUSED' && !match.isBreak) ? "animate-pulse text-amber-400" : ""
          )}>
            {match.status === 'TIMEOUT' 
              ? (formatTime ? formatTime(timeoutElapsed) : `${Math.floor(timeoutElapsed / 60)}:${String(timeoutElapsed % 60).padStart(2, '0')}`) 
              : (formatTime ? formatTime(liveDuration) : `${Math.floor(liveDuration / 60)}:${String(liveDuration % 60).padStart(2, '0')}`)
            }
          </span>
        </button>

        {/* Pause Button - Always visible, disabled and grayed out when timer is stopped */}
        <button 
          disabled={!isTimerRunning || match.status !== 'LIVE' || match.isBreak}
          onClick={onToggleTimer}
          className={cn(
            "w-8 sm:w-9 h-8 sm:h-9 rounded-xl flex items-center justify-center transition-all border shrink-0",
            isTimerRunning && match.status === 'LIVE' && !match.isBreak
              ? "bg-amber-500/20 text-amber-400 border-amber-500/40 hover:bg-amber-500/30 active:scale-95 cursor-pointer shadow-sm shadow-amber-500/10"
              : "bg-zinc-800/40 text-zinc-600 border-white/5 cursor-not-allowed opacity-50"
          )}
          title={isTimerRunning && match.status === 'LIVE' && !match.isBreak ? "Pausar" : "Pausa inhabilitada (crono parado)"}
        >
          <Pause size={16} fill="currentColor" />
        </button>

        {/* Goal Button */}
        <button 
          onClick={onGoalClick}
          className="px-1.5 sm:px-2 py-1.5 sm:py-2 bg-emerald-500 hover:bg-emerald-400 text-black font-black rounded-lg sm:rounded-xl text-xs flex items-center justify-center gap-0.5 sm:gap-1 transition-all shadow-md active:scale-95 shrink-0 min-h-[38px] sm:min-h-[42px]"
          title={t('goal')}
        >
          <Plus size={20} className="stroke-[3]" />
          <span className="hidden lg:inline uppercase tracking-tight font-black">{t('goal')}</span>
        </button>

        {/* Cards Button */}
        <button 
          onClick={onCardsClick}
          className="px-1.5 sm:px-2 py-1.5 sm:py-2 bg-yellow-500 hover:bg-yellow-400 text-black font-black rounded-lg sm:rounded-xl text-xs flex items-center justify-center gap-0.5 sm:gap-1 transition-all shadow-md active:scale-95 shrink-0 min-h-[38px] sm:min-h-[42px]"
          title={t('cards')}
        >
          <AlertTriangle size={20} />
          <span className="hidden lg:inline uppercase tracking-tight font-black">{t('cards')}</span>
        </button>

        {/* Foul Button */}
        <button 
          onClick={onFoulClick}
          className="px-1.5 sm:px-2 py-1.5 sm:py-2 bg-orange-500 hover:bg-orange-400 text-white font-black rounded-lg sm:rounded-xl text-xs flex items-center justify-center gap-0.5 sm:gap-1 transition-all shadow-md active:scale-95 shrink-0 min-h-[38px] sm:min-h-[42px]"
          title={t('foul')}
        >
          <Flag size={20} />
          <span className="hidden lg:inline uppercase tracking-tight font-black">{t('foul')}</span>
        </button>

        {/* Timeout Button */}
        {(() => {
          const currentPeriod = match?.currentPeriod || 1;
          const hasTeamAUsed = (match?.events || []).some(
            (e: MatchEvent) => e.type === 'TIMEOUT' && e.period === currentPeriod && (
              e.teamId === match?.teamAId || (!e.teamId && match?.isMyTeamLocal !== false)
            )
          );
          const hasTeamBUsed = (match?.events || []).some(
            (e: MatchEvent) => e.type === 'TIMEOUT' && e.period === currentPeriod && (
              e.teamId === match?.teamBId || (!e.teamId && match?.isMyTeamLocal === false)
            )
          );
          const isExtraTime = currentPeriod > 2;
          const isTimeoutDisabled = (hasTeamAUsed && hasTeamBUsed) || isExtraTime;

          return (
            <button 
              onClick={onTimeoutClick}
              disabled={isTimeoutDisabled}
              className={cn(
                "px-1.5 sm:px-2 py-1.5 sm:py-2 text-white font-black rounded-lg sm:rounded-xl text-xs flex items-center justify-center gap-0.5 sm:gap-1 transition-all shadow-md shrink-0 min-h-[38px] sm:min-h-[42px]",
                isExtraTime
                  ? "bg-zinc-800 text-zinc-500 border border-white/5 cursor-not-allowed opacity-50"
                  : isTimeoutDisabled 
                  ? "bg-purple-500 opacity-30 cursor-not-allowed grayscale" 
                  : "bg-purple-500 hover:bg-purple-400 active:scale-95 cursor-pointer"
              )}
              title={isExtraTime ? (t('notAllowed' as any) || 'No permitido en prórroga') : isTimeoutDisabled ? (t('timeoutUsedInPeriod') || 'Tiempo muerto consumido en esta parte') : t('timeout')}
            >
              <Timer size={20} />
              <span className="hidden lg:inline uppercase tracking-tight font-black">
                {isExtraTime ? `${t('timeout')} (NP)` : t('timeout')}
              </span>
            </button>
          );
        })()}

        {/* Captain Button (Option 3: Assigns selected avatar or opens selector) */}
        {onCaptainClick && (() => {
          const isCalledUpMyPlayerSelected = Boolean(
            selectedPlayerId &&
            !selectedPlayerId.startsWith('POS_') &&
            (activePitchPlayerIds.includes(selectedPlayerId) || benchPlayers.some(p => p.id === selectedPlayerId))
          );
          return (
            <button
              type="button"
              onClick={onCaptainClick}
              className={cn(
                "px-1.5 sm:px-2 py-1.5 sm:py-2 bg-zinc-900 hover:bg-zinc-800 text-amber-300 border font-black rounded-lg sm:rounded-xl text-xs flex items-center justify-center gap-1 transition-all shadow-md active:scale-95 shrink-0 min-h-[38px] sm:min-h-[42px] cursor-pointer",
                isCalledUpMyPlayerSelected
                  ? "border-amber-400 ring-2 ring-amber-400/70 shadow-amber-400/25"
                  : "border-amber-400/50 hover:border-amber-400"
              )}
              title={
                isCalledUpMyPlayerSelected
                  ? "Asignar o quitar capitán al jugador seleccionado"
                  : "Elegir capitán del partido"
              }
            >
              <span className="w-5 h-5 rounded-full bg-amber-400 text-black font-black text-[11px] flex items-center justify-center leading-none border border-zinc-950 shrink-0 shadow-xs">
                C
              </span>
              <span className="hidden lg:inline uppercase tracking-tight font-black">Capitán</span>
            </button>
          );
        })()}

        {/* Dorsal Button (Assigns dorsal to selected avatar or opens dorsal modal) */}
        {onDorsalClick && (() => {
          const isCalledUpMyPlayerSelected = Boolean(
            selectedPlayerId &&
            !selectedPlayerId.startsWith('POS_') &&
            (activePitchPlayerIds.includes(selectedPlayerId) || benchPlayers.some(p => p.id === selectedPlayerId))
          );
          return (
            <button
              type="button"
              onClick={onDorsalClick}
              className={cn(
                "px-1.5 sm:px-2 py-1.5 sm:py-2 bg-zinc-900 hover:bg-zinc-800 text-sky-300 border font-black rounded-lg sm:rounded-xl text-xs flex items-center justify-center gap-1 transition-all shadow-md active:scale-95 shrink-0 min-h-[38px] sm:min-h-[42px] cursor-pointer",
                isCalledUpMyPlayerSelected
                  ? "border-sky-400 ring-2 ring-sky-400/70 shadow-sky-400/25"
                  : "border-sky-400/50 hover:border-sky-400"
              )}
              title={
                isCalledUpMyPlayerSelected
                  ? "Asignar dorsal para este partido al jugador seleccionado"
                  : "Gestionar dorsales del partido"
              }
            >
              <span className="w-5 h-5 rounded-full bg-sky-500/20 text-sky-300 border border-sky-400/60 font-black text-[11px] flex items-center justify-center leading-none shrink-0 shadow-xs">
                <Shirt className="w-3.5 h-3.5" />
              </span>
              <span className="hidden lg:inline uppercase tracking-tight font-black">Dorsal</span>
            </button>
          );
        })()}
      </div>

      {/* Real Clock Marks Bar under top toolbar - Toggleable in Settings */}
      {showRealClockInLive && (
        <div className="w-full bg-zinc-900/95 border-b border-white/10 px-2.5 sm:px-3 py-1 flex items-center gap-2 overflow-x-auto no-scrollbar shrink-0 text-xs shadow-inner z-20">
          {/* Live Real Clock Badge */}
          <RealClockBadgeC />

          <div className="h-4 w-[1px] bg-white/10 shrink-0" />

          <div className="flex items-center gap-1 text-zinc-400 font-bold shrink-0 text-[10px] uppercase tracking-wider">
            <span>Marcas:</span>
          </div>

          {/* Real Clock Marks sequence */}
          <div className="flex items-center gap-1.5 flex-nowrap min-w-0">
            {allRealClockMarks.length > 0 ? (
              allRealClockMarks.map((mark, i) => (
                <span 
                  key={`real-mark-c-${i}-${mark.timestamp}`} 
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

      {/* ========================================================================= */}
      {/* TOP: HALF FUTSAL COURT ROTATED 90° LEFT (ASPECT RATIO 5:4)                */}
      {/* 5 Horizontal Columns x 4 Vertical Tiers (Row 0..2 Outfield + Row 3 GK)   */}
      {/* Equidistant Grid: Spacing in vertical equals spacing in horizontal       */}
      {/* ========================================================================= */}
      <div 
        className="flex-[2] min-h-0 relative w-full flex items-start justify-center p-0 bg-zinc-950 overflow-hidden"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          const draggedId = e.dataTransfer.getData('playerId') || e.dataTransfer.getData('text/plain') || e.dataTransfer.getData('text');
          if (draggedId) {
            if (uncalledPlayers.some(p => p.id === draggedId)) {
              if (onAddToMatch) {
                onAddToMatch(draggedId);
              } else {
                onSwap(draggedId, 'PITCH');
              }
              if (selectedPlayerId === draggedId) setSelectedPlayerId(null);
            } else if (!activePitchPlayerIds.includes(draggedId)) {
              onSwap(draggedId, 'PITCH');
            }
          }
        }}
      >
        <div 
          className={cn(
            "w-full h-full max-h-full aspect-[500/440] relative overflow-hidden transition-colors duration-500 shadow-2xl rounded-none sm:rounded-b-2xl border-b border-white/20",
            getPitchBgClass()
          )}
          style={{ aspectRatio: '500 / 440' }}
        >
          {/* ==================== TEAM A CORNER (BOTTOM-LEFT) ==================== */}
          {/* Crest & Foul Indicator Column - Flush with visible left screen edge & bottom bench border */}
          <div className="absolute bottom-0 left-0 z-30 flex flex-col items-center justify-end w-[76px] pointer-events-auto">
            {/* Crest A - Width matches foul indicator to form a cohesive block */}
            <div 
              onClick={() => onScoreEditClick ? onScoreEditClick('A') : onGoalClick()}
              className="w-[76px] h-[76px] flex items-center justify-center hover:scale-105 active:scale-95 transition-all cursor-pointer group drop-shadow-2xl"
              title={`Escudo ${teamAName}`}
            >
              <TeamCrest team={teamAObj} name={teamAName} size={76} />
            </div>

            {/* Visual Foul Counter beneath Crest A - Touching bottom/bench */}
            {typeof displayFoulsA === 'number' && (
              <div className="w-[76px] flex items-center justify-center px-1.5 py-0.5 rounded-md bg-zinc-950/90 border border-white/10 backdrop-blur-xs shadow-md h-[22px] shrink-0 mt-0.5">
                <FoulIndicator count={displayFoulsA} id="LiveViewC-A" side="left" className="h-auto justify-center w-full" />
              </div>
            )}
          </div>

          {/* Team A Scoreboard - Centered with equal spacing between Crest A (76px) and Goal Left Post (36%) */}
          <div className="absolute bottom-0 left-[calc(18%+38px)] -translate-x-1/2 z-30 flex flex-col items-center justify-end pointer-events-auto">
            <button 
              onClick={() => onScoreEditClick ? onScoreEditClick('A') : onGoalClick()}
              className="w-[52px] sm:w-[60px] h-[64px] sm:h-[70px] px-1 py-1 rounded-xl bg-zinc-950/90 backdrop-blur-md border-2 border-emerald-500/60 hover:border-emerald-400 shadow-xl flex flex-col items-center justify-center hover:scale-105 active:scale-95 transition-all group shrink-0"
              title={`Editar goles: ${teamAName}`}
            >
              <span className="text-[9px] sm:text-[10px] font-mono font-bold text-emerald-400 uppercase tracking-wider leading-none mb-0.5">
                LOCAL
              </span>
              <span className="text-3xl sm:text-[34px] font-black text-white font-mono leading-none my-0.5 drop-shadow-[0_0_10px_rgba(16,185,129,0.6)]">
                {match.scoreA ?? 0}
              </span>
            </button>
          </div>

          {/* ==================== TEAM B CORNER (BOTTOM-RIGHT) ==================== */}
          {/* Crest & Foul Indicator Column - Flush with visible right screen edge & bottom bench border */}
          <div className="absolute bottom-0 right-0 z-30 flex flex-col items-center justify-end w-[76px] pointer-events-auto">
            {/* Crest B - Width matches foul indicator to form a cohesive block */}
            <div 
              onClick={() => onScoreEditClick ? onScoreEditClick('B') : onGoalClick()}
              className="w-[76px] h-[76px] flex items-center justify-center hover:scale-105 active:scale-95 transition-all cursor-pointer group drop-shadow-2xl"
              title={`Escudo ${teamBName}`}
            >
              <TeamCrest team={teamBObj} name={teamBName} size={76} />
            </div>

            {/* Visual Foul Counter beneath Crest B - Touching bottom/bench */}
            {typeof displayFoulsB === 'number' && (
              <div className="w-[76px] flex items-center justify-center px-1.5 py-0.5 rounded-md bg-zinc-950/90 border border-white/10 backdrop-blur-xs shadow-md h-[22px] shrink-0 mt-0.5">
                <FoulIndicator count={displayFoulsB} id="LiveViewC-B" side="right" className="h-auto justify-center w-full" />
              </div>
            )}
          </div>

          {/* Team B Scoreboard - Centered with equal spacing between Crest B (76px) and Goal Right Post (36%) */}
          <div className="absolute bottom-0 right-[calc(18%+38px)] translate-x-1/2 z-30 flex flex-col items-center justify-end pointer-events-auto">
            <button 
              onClick={() => onScoreEditClick ? onScoreEditClick('B') : onGoalClick()}
              className="w-[52px] sm:w-[60px] h-[64px] sm:h-[70px] px-1 py-1 rounded-xl bg-zinc-950/90 backdrop-blur-md border-2 border-red-500/60 hover:border-red-400 shadow-xl flex flex-col items-center justify-center hover:scale-105 active:scale-95 transition-all group shrink-0"
              title={`Editar goles: ${teamBName}`}
            >
              <span className="text-[9px] sm:text-[10px] font-mono font-bold text-red-400 uppercase tracking-wider leading-none mb-0.5">
                VISIT
              </span>
              <span className="text-3xl sm:text-[34px] font-black text-white font-mono leading-none my-0.5 drop-shadow-[0_0_10px_rgba(239,68,68,0.6)]">
                {match.scoreB ?? 0}
              </span>
            </button>
          </div>

          {/* Parquet texture overlay if parquet is selected */}
          {pitchColor === 'parquet' && (
            <div 
              className="absolute inset-0 opacity-20 pointer-events-none" 
              style={{ 
                backgroundImage: 'repeating-linear-gradient(90deg, transparent, transparent 40px, rgba(0,0,0,0.1) 40px, rgba(0,0,0,0.1) 41px)',
                backgroundSize: '80px 100%'
              }} 
            />
          )}

          {/* Futsal Half-Pitch Markings (SVG overlay rotated 90° left: Goal at bottom, Halfway line at top) */}
          <svg 
            className="absolute inset-0 w-full h-full pointer-events-none opacity-90 z-0" 
            xmlns="http://www.w3.org/2000/svg"
            preserveAspectRatio="none"
            viewBox="0 0 500 440"
          >
            {/* Outer court boundary */}
            <rect 
              x="8" 
              y="6" 
              width="484" 
              height="428" 
              fill="none" 
              stroke="#ffffff" 
              strokeWidth="3.5" 
              strokeOpacity="0.85" 
              rx="2" 
            />

            {/* Center circle semi-circle at top (Halfway line is y = 6) */}
            <path 
              d="M 180 6 A 70 70 0 0 0 320 6" 
              fill="none" 
              stroke="#ffffff" 
              strokeWidth="3.5" 
              strokeOpacity="0.85" 
            />
            {/* Center spot at top (250, 6) */}
            <circle cx="250" cy="6" r="4.5" fill="#ffffff" fillOpacity="0.9" />

            {/* 10m Second Penalty Spot (Doble Penalti) at (250, 200) */}
            <circle cx="250" cy="200" r="3.5" fill="#ffffff" fillOpacity="0.85" />

            {/* 6m Penalty Area (Bottom - anchored to bottom line y = 434) */}
            <path 
              d="M 95 434 A 115 115 0 0 1 210 319 H 290 A 115 115 0 0 1 405 434" 
              fill="none" 
              stroke="#ffffff" 
              strokeWidth="3.5" 
              strokeOpacity="0.85" 
            />

            {/* 6m Penalty Spot at (250, 319) */}
            <circle cx="250" cy="319" r="4" fill="#ffffff" fillOpacity="0.9" />

            {/* Net pattern definition */}
            <defs>
              <pattern id="futsal-goal-net-c" width="8" height="8" patternUnits="userSpaceOnUse">
                <path d="M 0 4 L 4 0 L 8 4 L 4 8 Z" fill="none" stroke="#ffffff" strokeWidth="0.8" strokeOpacity="0.4" />
              </pattern>
            </defs>

            {/* Futsal Goal Structure behind Goalkeeper (x: 180 to 320, y: 338 to 434) */}
            {/* Goal Net Backdrop */}
            <rect 
              x="180" 
              y="338" 
              width="140" 
              height="96" 
              fill="rgba(0, 0, 0, 0.35)" 
              rx="4"
            />
            <rect 
              x="180" 
              y="338" 
              width="140" 
              height="96" 
              fill="url(#futsal-goal-net-c)" 
              rx="4"
            />

            {/* Goal Post Red/White accents and Frame */}
            {/* Top Crossbar (Larguero) */}
            <line x1="180" y1="338" x2="320" y2="338" stroke="#ffffff" strokeWidth="4.5" strokeLinecap="round" strokeOpacity="1" />
            <line x1="205" y1="338" x2="230" y2="338" stroke="#ef4444" strokeWidth="4.5" strokeOpacity="0.9" />
            <line x1="270" y1="338" x2="295" y2="338" stroke="#ef4444" strokeWidth="4.5" strokeOpacity="0.9" />

            {/* Left Post */}
            <line x1="180" y1="338" x2="180" y2="434" stroke="#ffffff" strokeWidth="4.5" strokeLinecap="round" strokeOpacity="1" />
            <line x1="180" y1="363" x2="180" y2="388" stroke="#ef4444" strokeWidth="4.5" strokeOpacity="0.9" />
            <line x1="180" y1="408" x2="180" y2="434" stroke="#ef4444" strokeWidth="4.5" strokeOpacity="0.9" />

            {/* Right Post */}
            <line x1="320" y1="338" x2="320" y2="434" stroke="#ffffff" strokeWidth="4.5" strokeLinecap="round" strokeOpacity="1" />
            <line x1="320" y1="363" x2="320" y2="388" stroke="#ef4444" strokeWidth="4.5" strokeOpacity="0.9" />
            <line x1="320" y1="408" x2="320" y2="434" stroke="#ef4444" strokeWidth="4.5" strokeOpacity="0.9" />

            {/* Goal Line on the floor */}
            <line x1="180" y1="434" x2="320" y2="434" stroke="#ffffff" strokeWidth="4" strokeOpacity="1" />

            {/* Corner arcs at bottom corners */}
            <path d="M 8 404 A 30 30 0 0 0 38 434" fill="none" stroke="#ffffff" strokeWidth="3" strokeOpacity="0.85" />
            <path d="M 462 434 A 30 30 0 0 0 492 404" fill="none" stroke="#ffffff" strokeWidth="3" strokeOpacity="0.85" />
          </svg>

          {/* 5x4 Grid: 5 Horizontal Positions x 4 Vertical Positions */}
          {/* Outfield positions (Rows 0..2) keep exact fixed spacing, while Row 3 expands to provide ample room for the GK, goal and scoreboards */}
          <div className="absolute inset-0 grid grid-cols-5 grid-rows-[1fr_1fr_1fr_1.4fr] px-0.5 sm:px-1.5 pt-0.5 sm:pt-1.5 pb-0 gap-0.5 sm:gap-1 z-10">
            {Array.from({ length: 4 }).map((_, rowIdx) => (
              <React.Fragment key={`row-${rowIdx}`}>
                {Array.from({ length: GRID_COLS }).map((_, colIdx) => {
                  // Outfield tactical positions: Row 0, Row 1, Row 2 (Cols 0..4)
                  if (rowIdx < 3) {
                    const cellKey = `${colIdx}-${rowIdx}`;
                    const player = slotToPlayerMap.get(cellKey);
                    const isSelected = !!player && selectedPlayerId === player.id;
                    const isPending = !!player && pendingSubstitutions.some(
                      s => s.playerInId === player.id || s.playerOutId === player.id
                    );

                    return (
                      <div 
                        key={cellKey}
                        className="w-full h-full flex items-center justify-center relative min-w-0 min-h-0"
                        onDragOver={(e) => {
                          e.preventDefault();
                          e.currentTarget.classList.add('bg-white/10', 'rounded-xl');
                        }}
                        onDragLeave={(e) => {
                          e.currentTarget.classList.remove('bg-white/10', 'rounded-xl');
                        }}
                        onDrop={(e) => {
                          e.preventDefault();
                          e.currentTarget.classList.remove('bg-white/10', 'rounded-xl');
                          const draggedId = e.dataTransfer.getData('playerId') || e.dataTransfer.getData('text/plain') || e.dataTransfer.getData('text');
                          if (draggedId) {
                            handleAssignToSlot(draggedId, cellKey);
                          }
                        }}
                      >
                        {player ? (
                          /* Occupied Outfield Position (Full scale like landscape) */
                          <div className="relative flex items-center justify-center transform scale-100 transition-transform origin-center">
                            <PitchPlayer 
                              id={`c-pitch-${player.id}`}
                              player={player}
                              isHome={isHome}
                              onSwap={handlePlayerSwapOrSelect}
                              onDoubleClick={handlePlayerDoubleClick}
                              onLongPress={handleQuickSubLongPress}
                              isPending={isPending}
                              isSelected={isSelected}
                              matchStats={currentMatchStats[player.id]}
                              matchEvents={matchEvents}
                              isOnPitch={true}
                              forceFullScale={true}
                              avatarSettings={liveAvatarSettings}
                              currentMatchTime={currentMatchTime}
                              teamAverageTimePlayed={teamAvgTime}
                              isGkPosition={false}
                              isCaptain={effectiveCaptainId !== undefined ? player.id === effectiveCaptainId : player.isCaptain}
                              matchPlayerNumber={matchPlayerNumbers?.[player.id]}
                              matchId={match.id}
                            />
                          </div>
                        ) : (
                          /* Empty Outfield Position: Tactical Drop Target */
                          <div 
                            onClick={() => {
                              if (selectedPlayerId) {
                                handleAssignToSlot(selectedPlayerId, cellKey);
                              }
                            }}
                            className={cn(
                              "w-10 h-10 sm:w-12 sm:h-12 rounded-full border-2 border-dashed transition-all duration-200 flex items-center justify-center cursor-pointer select-none group",
                              selectedPlayerId 
                                ? "border-emerald-400/90 bg-emerald-500/15 hover:bg-emerald-500/30 hover:border-emerald-300 hover:scale-110 shadow-lg shadow-emerald-500/20 animate-pulse" 
                                : "border-white/20 bg-black/15 hover:border-white/60 hover:bg-white/15"
                            )}
                            title={`Posición ${colIdx + 1}.${rowIdx + 1}`}
                          >
                            <span className={cn(
                              "text-[8px] sm:text-[10px] font-mono font-black tracking-tighter",
                              selectedPlayerId ? "text-emerald-300" : "text-white/35 group-hover:text-white/80"
                            )}>
                              {colIdx + 1}.{rowIdx + 1}
                            </span>
                          </div>
                        )}
                      </div>
                    );
                  }

                  // Row 3: Goal line tier (Cols 0..4)
                  // Col 0: Corner Space Team A
                  if (colIdx === 0) {
                    return (
                      <div key="cell-corner-a" className="w-full h-full min-w-0 min-h-0" />
                    );
                  }

                  // Col 1: Empty space (Scoreboard Local is now fixed adjacent to Team A crest)
                  if (colIdx === 1) {
                    return (
                      <div key="cell-score-a" className="w-full h-full min-w-0 min-h-0" />
                    );
                  }

                  // Col 2: Dedicated Goalkeeper Position in the Goal Area
                  if (colIdx === 2) {
                    const isGkSelected = !!gkPlayer && selectedPlayerId === gkPlayer.id;
                    const isGkPending = !!gkPlayer && pendingSubstitutions.some(
                      s => s.playerInId === gkPlayer.id || s.playerOutId === gkPlayer.id
                    );

                    return (
                      <div 
                        key="cell-gk"
                        className="w-full h-full flex flex-col items-center justify-end pb-2 sm:pb-2.5 relative min-w-0 min-h-0"
                        onDragOver={(e) => {
                          e.preventDefault();
                          e.currentTarget.classList.add('bg-white/10', 'rounded-2xl');
                        }}
                        onDragLeave={(e) => {
                          e.currentTarget.classList.remove('bg-white/10', 'rounded-2xl');
                        }}
                        onDrop={(e) => {
                          e.preventDefault();
                          e.currentTarget.classList.remove('bg-white/10', 'rounded-2xl');
                          const draggedId = e.dataTransfer.getData('playerId') || e.dataTransfer.getData('text/plain') || e.dataTransfer.getData('text');
                          if (draggedId) {
                            handleAssignToSlot(draggedId, 'GK');
                          }
                        }}
                      >
                        {gkPlayer ? (
                          /* Occupied Goalkeeper Position (Full scale like landscape, raised from bottom) */
                          <div className="relative flex flex-col items-center justify-end transform scale-100 transition-transform origin-bottom pb-1 sm:pb-1.5">
                            <PitchPlayer 
                              id={`c-pitch-${gkPlayer.id}`}
                              player={gkPlayer}
                              isHome={isHome}
                              onSwap={handlePlayerSwapOrSelect}
                              onDoubleClick={handlePlayerDoubleClick}
                              onLongPress={handleQuickSubLongPress}
                              isPending={isGkPending}
                              isSelected={isGkSelected}
                              matchStats={currentMatchStats[gkPlayer.id]}
                              matchEvents={matchEvents}
                              isOnPitch={true}
                              forceFullScale={true}
                              avatarSettings={liveAvatarSettings}
                              currentMatchTime={currentMatchTime}
                              teamAverageTimePlayed={teamAvgTime}
                              isGkPosition={true}
                              isCaptain={effectiveCaptainId !== undefined ? gkPlayer.id === effectiveCaptainId : gkPlayer.isCaptain}
                              matchPlayerNumber={matchPlayerNumbers?.[gkPlayer.id]}
                              matchId={match.id}
                            />
                          </div>
                        ) : (
                          /* Empty Goalkeeper Position: Target in Goal Area */
                          <div 
                            onClick={() => {
                              if (selectedPlayerId) {
                                handleAssignToSlot(selectedPlayerId, 'GK');
                              }
                            }}
                            className={cn(
                              "w-11 h-11 sm:w-13 sm:h-13 rounded-full border-2 border-dashed transition-all duration-200 flex flex-col items-center justify-center cursor-pointer select-none group mb-3",
                              selectedPlayerId 
                                ? "border-emerald-400/90 bg-emerald-500/20 hover:bg-emerald-500/35 hover:border-emerald-300 hover:scale-110 shadow-lg shadow-emerald-500/20 animate-pulse" 
                                : "border-amber-400/40 bg-black/25 hover:border-amber-300 hover:bg-amber-500/15"
                            )}
                            title="Posición del Portero (Área de Portería)"
                          >
                            <Shield size={13} className={cn(selectedPlayerId ? "text-emerald-300" : "text-amber-400/70 group-hover:text-amber-300")} />
                            <span className={cn(
                              "text-[8px] sm:text-[9px] font-mono font-black tracking-tighter mt-0.5",
                              selectedPlayerId ? "text-emerald-300" : "text-amber-400/80 group-hover:text-amber-300"
                            )}>
                              POR
                            </span>
                          </div>
                        )}
                      </div>
                    );
                  }

                  // Col 3: Empty space (Scoreboard Visitante is now fixed adjacent to Team B crest)
                  if (colIdx === 3) {
                    return (
                      <div key="cell-score-b" className="w-full h-full min-w-0 min-h-0" />
                    );
                  }

                  // Col 4: Corner Space Team B
                  if (colIdx === 4) {
                    return (
                      <div key="cell-corner-b" className="w-full h-full min-w-0 min-h-0" />
                    );
                  }
                })}
              </React.Fragment>
            ))}
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* BOTTOM SECTION (BENCH) - NO SCROLL, ALWAYS SHOWS ALL AVATARS              */}
      {/* ========================================================================= */}
      <div 
        className={cn(
          "w-full flex flex-row bg-zinc-900 border-t transition-colors relative",
          selectedPlayerId && uncalledPlayers.some(p => p.id === selectedPlayerId)
            ? "border-emerald-400/70 bg-emerald-950/15 cursor-pointer"
            : "border-white/10"
        )}
        onClick={() => {
          if (selectedPlayerId && uncalledPlayers.some(p => p.id === selectedPlayerId)) {
            if (onAddToMatch) {
              onAddToMatch(selectedPlayerId);
            } else {
              onSwap(selectedPlayerId, 'BENCH');
            }
            setSelectedPlayerId(null);
          }
        }}
        onDragOver={(e) => {
          e.preventDefault();
        }}
        onDrop={(e) => {
          e.preventDefault();
          const draggedId = e.dataTransfer.getData('playerId') || e.dataTransfer.getData('text/plain') || e.dataTransfer.getData('text');
          if (draggedId) {
            if (uncalledPlayers.some(p => p.id === draggedId)) {
              if (onAddToMatch) {
                onAddToMatch(draggedId);
              } else {
                onSwap(draggedId, 'BENCH');
              }
              if (selectedPlayerId === draggedId) setSelectedPlayerId(null);
            } else if (activePitchPlayerIds.includes(draggedId)) {
              onSwap(draggedId, 'BENCH');
            }
          }
        }}
      >
        {/* Bench Header (Left Sidebar) */}
        <div className="flex flex-col items-center justify-center bg-zinc-800/50 px-1 w-7 sm:w-9 border-r border-white/5 shrink-0 relative py-2 gap-2">
          {pendingSubstitutions.length > 0 ? (
            <button 
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onConfirmSubstitutions();
              }}
              className="bg-emerald-600 hover:bg-emerald-500 text-white px-1 py-2 rounded-lg flex flex-col items-center justify-center gap-1 text-[10px] font-black uppercase tracking-wider transition-all shadow-lg active:scale-95 animate-pulse border border-emerald-400/50 relative z-[140] cursor-pointer"
              title={`Confirmar ${pendingSubstitutions.length} cambios preparados`}
            >
              <Check size={14} className="stroke-[3]" />
              <span 
                className="whitespace-nowrap text-[9px] font-black tracking-widest"
                style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}
              >
                {t('confirm') || 'Confirmar'}
              </span>
            </button>
          ) : (
            <h3 
              className="text-[10px] md:text-xs font-black text-zinc-500 uppercase tracking-widest whitespace-nowrap"
              style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}
            >
              {t('bench')}
            </h3>
          )}

          {selectedPlayerId && (activePitchPlayerIds.includes(selectedPlayerId) || benchPlayers.some(p => p.id === selectedPlayerId)) && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setQuickSubPlayerId(selectedPlayerId);
              }}
              className="p-1.5 bg-amber-500 hover:bg-amber-400 text-black rounded-md flex items-center justify-center shadow-md transition-all active:scale-95 animate-pulse cursor-pointer relative z-[140]"
              title="Cambio rápido para el jugador seleccionado"
            >
              <span className="text-xs leading-none">⚡</span>
            </button>
          )}
        </div>

        {/* Bench Player Avatars Grid - 4 Avatars per row, no scroll, all visible */}
        <div className="flex-1 w-full py-3 px-3 sm:px-4 flex flex-col justify-center">
          {/* Bench Category Header - Fixed height to prevent downward layout shift */}
          <div className="flex items-center justify-between gap-2 border-b border-white/5 mb-2 min-h-[32px] relative z-[140]">
            <div className="flex items-center gap-1.5 min-w-0">
              <div className="w-2 h-2 rounded-full bg-emerald-500 shrink-0 shadow-[0_0_6px_rgba(16,185,129,0.6)]" />
              <span className="text-[11px] sm:text-xs font-black text-white uppercase tracking-wider truncate">
                {benchCategoryName}
              </span>
              {benchCategoryLetter && (
                <span className="px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40 text-[9px] font-black uppercase shrink-0">
                  {benchCategoryLetter}
                </span>
              )}
            </div>
            {pendingSubstitutions.length > 0 ? (
              <div className="flex items-center gap-2 shrink-0 animate-in fade-in relative z-[140]">
                <span className="text-[10px] sm:text-xs font-black text-amber-300 hidden sm:inline uppercase tracking-wider">
                  {pendingSubstitutions.length} {pendingSubstitutions.length === 1 ? 'cambio listo' : 'cambios listos'}
                </span>
                <button 
                  onClick={onConfirmSubstitutions}
                  className="bg-emerald-600 hover:bg-emerald-500 text-white px-3 py-1 rounded-xl flex items-center gap-1.5 text-xs sm:text-sm font-black uppercase tracking-wider transition-all shadow-[0_0_18px_rgba(16,185,129,0.6)] border border-emerald-300 active:scale-95 animate-pulse cursor-pointer relative z-[140]"
                  title="Confirmar cambios preparados"
                >
                  <Check size={16} className="stroke-[3]" />
                  <span>{t('confirm') || 'Confirmar cambios'}</span>
                </button>
                <button 
                  onClick={onCancelSubstitutions}
                  className="bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white p-1.5 rounded-xl transition-colors border border-white/10 cursor-pointer relative z-[140]"
                  title="Cancelar cambios"
                >
                  <X size={14} className="stroke-[2.5]" />
                </button>
              </div>
            ) : (
              <span className="text-[9px] sm:text-[10px] font-bold text-zinc-500 uppercase tracking-widest shrink-0">
                ({benchPlayers.length})
              </span>
            )}
          </div>

          <div className="grid grid-cols-4 gap-x-2 gap-y-3.5 sm:gap-x-4 sm:gap-y-5 place-items-center w-full">
            <AnimatePresence>
              {benchPlayers.map(player => {
                const isSelected = selectedPlayerId === player.id;
                const isPending = pendingSubstitutions.some(
                  s => s.playerInId === player.id || s.playerOutId === player.id
                );

                return (
                  <div 
                    key={`bench-${player.id}`} 
                    className="shrink-0 flex items-center justify-center transform scale-100 transition-transform origin-center w-full cursor-pointer"
                    title="Doble clic para entrar a pista"
                  >
                    <PitchPlayer 
                      id={`c-bench-${player.id}`}
                      player={player}
                      isHome={isHome}
                      onSwap={handlePlayerSwapOrSelect}
                      onDoubleClick={handlePlayerDoubleClick}
                      onLongPress={handleQuickSubLongPress}
                      onUncall={onRemoveFromMatch}
                      isPending={isPending}
                      isSelected={isSelected}
                      matchStats={currentMatchStats?.[player.id]}
                      matchEvents={matchEvents}
                      isOnPitch={false}
                      forceFullScale={true}
                      avatarSettings={liveAvatarSettings}
                      currentMatchTime={currentMatchTime}
                      teamAverageTimePlayed={teamAvgTime}
                      isLeastMinutesOnBench={benchRotation?.proposedGreenIds?.has(player.id) ?? false}
                      isBenchReady={benchRotation?.readyYellowIds?.has(player.id) ?? false}
                      isCaptain={effectiveCaptainId !== undefined ? player.id === effectiveCaptainId : player.isCaptain}
                      matchPlayerNumber={matchPlayerNumbers?.[player.id]}
                      matchId={match.id}
                    />
                  </div>
                );
              })}
            </AnimatePresence>
          </div>
          {benchPlayers.length === 0 && (
            <div className="w-full h-full flex items-center justify-center text-zinc-500 text-xs font-bold uppercase tracking-wider italic min-h-[100px]">
              {t('benchEmpty') || 'Banquillo vacío'}
            </div>
          )}
        </div>
      </div>

      {/* ========================================================================= */}
      {/* UNCALLED PLAYERS (DESCONVOCADOS) - COLLAPSIBLE HEADER & EXPANDABLE GRID     */}
      {/* ========================================================================= */}
      {(() => {
        const isSelectedUncalled = Boolean(selectedPlayerId && uncalledPlayers.some(p => p.id === selectedPlayerId));
        const selectedUncallEligibility = selectedPlayerId && !isSelectedUncalled
          ? canUncallMatchPlayer(match, selectedPlayerId, currentMatchStats, allPlayers)
          : null;
        const canUncallSelected = Boolean(selectedUncallEligibility?.canUncall);

        return (
          <div 
            className={cn(
              "w-full flex flex-col bg-zinc-900/95 border-t border-white/10 backdrop-blur-md transition-all select-none",
              canUncallSelected
                ? "bg-amber-950/20 border-amber-500/40 shadow-[0_0_15px_rgba(245,158,11,0.15)]" 
                : ""
            )}
          >
            <div
              className="w-full flex flex-row items-stretch cursor-pointer hover:bg-white/[0.03] transition-colors"
              onClick={() => {
                if (selectedPlayerId && canUncallSelected && onRemoveFromMatch) {
                  onRemoveFromMatch(selectedPlayerId);
                  setSelectedPlayerId(null);
                } else {
                  setIsUncalledCollapsed(!effectiveUncalledCollapsed);
                }
              }}
              onDragOver={(e) => {
                e.preventDefault();
                e.currentTarget.classList.add('bg-amber-500/20', 'border-amber-400/80');
              }}
              onDragLeave={(e) => {
                e.currentTarget.classList.remove('bg-amber-500/20', 'border-amber-400/80');
              }}
              onDrop={(e) => {
                e.preventDefault();
                e.currentTarget.classList.remove('bg-amber-500/20', 'border-amber-400/80');
                const draggedId = e.dataTransfer.getData('playerId') || e.dataTransfer.getData('text/plain') || e.dataTransfer.getData('text');
                if (draggedId && onRemoveFromMatch) {
                  const dropEligibility = canUncallMatchPlayer(match, draggedId, currentMatchStats, allPlayers);
                  onRemoveFromMatch(draggedId);
                  if (dropEligibility.canUncall && selectedPlayerId === draggedId) {
                    setSelectedPlayerId(null);
                  }
                }
              }}
            >
              {/* Left 'D' Badge */}
              <div className="flex flex-col items-center justify-center bg-zinc-800/50 px-1 w-6 sm:w-8 border-r border-white/5 shrink-0 relative py-2">
                <h3 className="text-[10px] md:text-xs font-black text-zinc-500 uppercase tracking-widest">
                  D
                </h3>
              </div>

              {/* Header Content */}
              <div className="flex-1 w-full py-2 px-3 sm:px-4 flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <div className="w-2 h-2 rounded-full bg-zinc-500 shrink-0 shadow-[0_0_6px_rgba(113,113,122,0.6)]" />
                  <span className="text-[11px] sm:text-xs font-black text-zinc-300 uppercase tracking-wider truncate">
                    {t('uncalledPlayers') || 'Desconvocados'}
                  </span>
                  <span className="text-[9px] sm:text-[10px] font-bold text-zinc-500 uppercase tracking-widest shrink-0 ml-1">
                    ({uncalledPlayers.length})
                  </span>
                </div>

                {/* Header Actions */}
                <div className="flex items-center gap-2 shrink-0">
                  {isSelectedUncalled && selectedPlayerId && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (onAddToMatch) {
                          onAddToMatch(selectedPlayerId);
                        } else {
                          onSwap(selectedPlayerId, 'BENCH');
                        }
                        setSelectedPlayerId(null);
                      }}
                      className="flex items-center gap-1.5 px-2.5 py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg font-bold text-[10px] sm:text-xs shadow-md border border-emerald-400/40 animate-pulse transition-all cursor-pointer"
                      title="Convocar jugador seleccionado al banquillo"
                    >
                      <UserPlus size={13} className="stroke-[2.5]" />
                      <span>
                        + Convocar {allPlayers.find(p => p.id === selectedPlayerId)?.name.split(' ')[0] || 'jugador'}
                      </span>
                    </button>
                  )}

                  {selectedPlayerId && canUncallSelected && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (onRemoveFromMatch) {
                          onRemoveFromMatch(selectedPlayerId);
                          setSelectedPlayerId(null);
                        }
                      }}
                      className="flex items-center gap-1.5 px-2.5 py-1 bg-red-600 hover:bg-red-500 text-white rounded-lg font-bold text-[10px] sm:text-xs shadow-md border border-red-400/40 animate-pulse transition-all cursor-pointer"
                      title="Desconvocar jugador seleccionado"
                    >
                      <UserMinus size={13} className="stroke-[2.5]" />
                      <span>
                        Desconvocar {allPlayers.find(p => p.id === selectedPlayerId)?.name.split(' ')[0] || 'jugador'}
                      </span>
                    </button>
                  )}

                  {selectedPlayerId && !isSelectedUncalled && !canUncallSelected && selectedUncallEligibility && (selectedUncallEligibility.reason === 'on_pitch' || selectedUncallEligibility.reason === 'already_entered') && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (onRemoveFromMatch) {
                          onRemoveFromMatch(selectedPlayerId);
                        }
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
                  
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setIsUncalledCollapsed(!effectiveUncalledCollapsed);
                    }}
                    className="p-1 rounded-md hover:bg-white/10 text-zinc-400 hover:text-white transition-colors cursor-pointer flex items-center justify-center"
                    title={effectiveUncalledCollapsed ? "Desplegar desconvocados" : "Plegar desconvocados"}
                  >
                    {effectiveUncalledCollapsed ? (
                      <ChevronDown size={16} className="text-zinc-400" />
                    ) : (
                      <ChevronUp size={16} className="text-zinc-400" />
                    )}
                  </button>
                </div>
              </div>
            </div>

        {/* Collapsible Content: Uncalled Players Avatars */}
        <AnimatePresence initial={false}>
          {!effectiveUncalledCollapsed && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="w-full flex flex-row border-t border-white/5 bg-zinc-950/60 overflow-hidden"
            >
              <div className="w-6 sm:w-8 border-r border-white/5 shrink-0 bg-zinc-900/30" />
              <div className="flex-1 w-full py-2.5 px-3 sm:px-4">
                {uncalledPlayers.length > 0 ? (
                  <div className="grid grid-cols-4 sm:grid-cols-5 md:grid-cols-6 lg:grid-cols-8 gap-3 place-items-center">
                    {uncalledPlayers.map((player) => {
                      const isSelected = selectedPlayerId === player.id;
                      return (
                        <div
                          key={`uncalled-${player.id}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            if (isSelected) {
                              if (onAddToMatch) {
                                onAddToMatch(player.id);
                              } else {
                                handlePlayerSwapOrSelect(player.id, 'BENCH');
                              }
                              setSelectedPlayerId(null);
                            } else {
                              setSelectedPlayerId(player.id);
                            }
                          }}
                          className={cn(
                            "flex flex-col items-center gap-1 p-1 rounded-xl transition-all cursor-pointer group active:scale-95 border",
                            isSelected
                              ? "bg-emerald-950/50 border-emerald-400 shadow-[0_0_12px_rgba(16,185,129,0.35)] ring-1 ring-emerald-400/50 scale-105"
                              : "bg-zinc-900/40 border-white/5 hover:border-emerald-500/50 hover:bg-emerald-950/20"
                          )}
                          title={isSelected ? `Volver a hacer clic para convocar a ${player.name}` : `Clic para seleccionar o convocar a ${player.name}`}
                        >
                          <PitchPlayer
                            id={`c-uncalled-${player.id}`}
                            player={player}
                            isHome={isHome}
                            onDoubleClick={handleUncalledDoubleClick}
                            onSwap={(_p1, p2) => {
                              if (isSelected || p2 === 'PITCH' || p2 === 'BENCH') {
                                if (onAddToMatch) {
                                  onAddToMatch(player.id);
                                } else {
                                  handlePlayerSwapOrSelect(player.id, 'BENCH');
                                }
                                setSelectedPlayerId(null);
                              } else {
                                setSelectedPlayerId(player.id);
                              }
                            }}
                            isSelected={isSelected}
                            isOnPitch={false}
                            forceFullScale={true}
                            avatarSettings={liveAvatarSettings}
                            currentMatchTime={0}
                            disableStatusTrafficLight={true}
                            isUncalled={true}
                            isCaptain={effectiveCaptainId !== undefined ? player.id === effectiveCaptainId : player.isCaptain}
                            matchPlayerNumber={matchPlayerNumbers?.[player.id]}
                          />
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (onAddToMatch) {
                                onAddToMatch(player.id);
                              } else {
                                handlePlayerSwapOrSelect(player.id, 'BENCH');
                              }
                              setSelectedPlayerId(null);
                            }}
                            className={cn(
                              "text-[9px] font-bold transition-opacity whitespace-nowrap cursor-pointer px-1.5 py-0.5 rounded-md",
                              isSelected
                                ? "text-emerald-200 bg-emerald-600/60 opacity-100 font-black"
                                : "text-emerald-400 opacity-90 sm:opacity-0 sm:group-hover:opacity-100 hover:bg-emerald-500/20"
                            )}
                          >
                            + Convocar
                          </button>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="py-2.5 text-center text-zinc-500 text-[11px] font-medium italic">
                    No hay jugadores desconvocados
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
        );
      })()}

      {/* ========================================================================= */}
      {/* TECHNICAL TEAM (CUERPO TÉCNICO) - ATTACHED UNDER BENCH, SAME FORMAT       */}
      {/* 4 AVATARS PER ROW SEPARATED BY TEAMS (LOCAL & RIVAL)                      */}
      {/* ========================================================================= */}
      <div className="w-full flex flex-col bg-zinc-900/95 border-t border-white/10 backdrop-blur-md transition-all select-none">
        {/* Technical Team Header */}
        <div 
          onClick={() => setIsTechnicalTeamCollapsed(!isTechnicalTeamCollapsed)}
          className="w-full flex flex-row items-stretch cursor-pointer hover:bg-white/[0.03] transition-colors"
        >
          {/* Left Sidebar - Vertical badge */}
          <div className="flex flex-col items-center justify-center bg-zinc-800/50 px-1 w-6 sm:w-8 border-r border-white/5 shrink-0 relative py-2">
            <h3 
              className="text-[10px] md:text-xs font-black text-zinc-500 uppercase tracking-widest whitespace-nowrap"
              style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}
            >
              {isTechnicalTeamCollapsed ? 'ET' : (t('technicalTeam') || 'EQUIPO TÉCNICO')}
            </h3>
          </div>
          {/* Top Bar with title, member count, deselect button, and chevron toggle */}
          <div className="flex-1 flex items-center justify-between px-3 py-2">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-2 h-2 rounded-full bg-purple-500 shrink-0" />
              <span className="text-[10px] sm:text-xs font-black text-zinc-300 uppercase tracking-wider">
                {t('technicalTeam') || 'EQUIPO TÉCNICO'}
              </span>
              <span className="text-[9px] sm:text-[10px] font-bold text-zinc-500 uppercase tracking-widest shrink-0 ml-1">
                ({technicalTeamMembers.length + rivalTechnicalTeamMembers.length})
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {selectedTechnicalMemberId && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (onSelectTechnicalMember) onSelectTechnicalMember(null);
                  }}
                  className="flex items-center gap-1.5 px-2.5 py-1 bg-purple-600 hover:bg-purple-500 text-white rounded-lg font-bold text-[10px] sm:text-xs shadow-md border border-purple-400/40 animate-pulse transition-all cursor-pointer"
                  title="Deseleccionar miembro del cuerpo técnico"
                >
                  <span>Deseleccionar</span>
                </button>
              )}
              <div 
                className="p-1 rounded-md text-zinc-400 flex items-center justify-center"
                title={isTechnicalTeamCollapsed ? "Desplegar equipo técnico" : "Plegar equipo técnico"}
              >
                {isTechnicalTeamCollapsed ? (
                  <ChevronDown size={16} className="text-zinc-400" />
                ) : (
                  <ChevronUp size={16} className="text-zinc-400" />
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Collapsible Content: Technical Team Avatars */}
        <AnimatePresence initial={false}>
          {!isTechnicalTeamCollapsed && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="w-full flex flex-row border-t border-white/5 bg-zinc-950/60 overflow-hidden"
            >
              <div className="w-6 sm:w-8 border-r border-white/5 shrink-0 bg-zinc-900/30" />
              <div className="flex-1 w-full py-3 px-3 sm:px-4 flex flex-col gap-3 justify-center">
                {/* Team 1: Local / Mi Equipo */}
                <div className="flex flex-col w-full">
                  <div className="flex items-center justify-between gap-2 pb-1 border-b border-white/5 mb-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <div className="w-2 h-2 rounded-full bg-emerald-500 shrink-0 shadow-[0_0_6px_rgba(16,185,129,0.6)]" />
                      <span className="text-[11px] sm:text-xs font-black text-white uppercase tracking-wider truncate">
                        {teamAName || t('myTeam')}
                      </span>
                    </div>
                    <span className="text-[9px] sm:text-[10px] font-bold text-zinc-500 uppercase tracking-widest shrink-0">
                      ({technicalTeamMembers.length})
                    </span>
                  </div>

                  <div className="grid grid-cols-4 gap-x-2 gap-y-3 sm:gap-x-4 sm:gap-y-4 place-items-center w-full">
                    {technicalTeamMembers.map((member, idx) => {
                      const memberEvents = matchEvents.filter(e => e.technicalMemberId === member.id || e.playerId === member.id);
                      const yellowCards = memberEvents.filter(e => e.type === 'YELLOW_CARD').length;
                      const redCards = memberEvents.filter(e => e.type === 'RED_CARD').length;
                      const isSelected = selectedTechnicalMemberId === member.id;

                      return (
                        <button
                          key={`tech-home-${member.id || idx}`}
                          onClick={() => onSelectTechnicalMember && onSelectTechnicalMember(isSelected ? null : member.id)}
                          className={cn(
                            "flex flex-col items-center gap-1 p-1 rounded-xl transition-all w-full max-w-[85px] active:scale-95 group",
                            isSelected ? "bg-emerald-500/20 ring-2 ring-emerald-500/80" : "hover:bg-white/5"
                          )}
                          title={`${member.name} (${member.role})`}
                        >
                          <div className="relative">
                            <div className={cn(
                              "w-11 h-11 sm:w-13 sm:h-13 rounded-full bg-zinc-800 flex items-center justify-center overflow-hidden border-2 shadow-md transition-all",
                              isSelected ? "border-emerald-500 shadow-[0_0_15px_rgba(16,185,129,0.7)] scale-105" : "border-zinc-700/80 group-hover:border-zinc-500"
                            )}>
                              {member.photoUrl ? (
                                <img src={member.photoUrl} alt={member.name} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                              ) : (
                                <Users className="w-5 h-5 sm:w-6 sm:h-6 text-zinc-400" />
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
                          <span className="text-[9px] sm:text-[10px] font-bold text-center leading-tight truncate w-full text-zinc-200">
                            {member.name.split(' ')[0]}
                          </span>
                          <span className="text-[7px] sm:text-[8px] text-zinc-500 uppercase font-semibold truncate w-full text-center leading-none">
                            {member.role}
                          </span>
                        </button>
                      );
                    })}
                    {technicalTeamMembers.length === 0 && (
                      <div className="col-span-4 w-full flex items-center justify-center text-zinc-600 text-[10px] sm:text-xs font-bold uppercase tracking-widest py-2 italic text-center">
                        {t('coachingStaff') || 'Sin cuerpo técnico'}
                      </div>
                    )}
                  </div>
                </div>

                {/* Team 2: Rival / Visitante */}
                <div className="flex flex-col w-full pt-1">
                  <div className="flex items-center justify-between gap-2 pb-1 border-b border-white/5 mb-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <div className="w-2 h-2 rounded-full bg-red-500 shrink-0 shadow-[0_0_6px_rgba(239,68,68,0.6)]" />
                      <span className="text-[11px] sm:text-xs font-black text-white uppercase tracking-wider truncate">
                        {teamBName || t('rivalTeam')}
                      </span>
                    </div>
                    <span className="text-[9px] sm:text-[10px] font-bold text-zinc-500 uppercase tracking-widest shrink-0">
                      ({rivalTechnicalTeamMembers.length})
                    </span>
                  </div>

                  <div className="grid grid-cols-4 gap-x-2 gap-y-3 sm:gap-x-4 sm:gap-y-4 place-items-center w-full">
                    {rivalTechnicalTeamMembers.map((member, idx) => {
                      const memberEvents = matchEvents.filter(e => e.technicalMemberId === member.id || e.playerId === member.id);
                      const yellowCards = memberEvents.filter(e => e.type === 'YELLOW_CARD').length;
                      const redCards = memberEvents.filter(e => e.type === 'RED_CARD').length;
                      const isSelected = selectedTechnicalMemberId === member.id;

                      return (
                        <button
                          key={`tech-rival-${member.id || idx}`}
                          onClick={() => onSelectTechnicalMember && onSelectTechnicalMember(isSelected ? null : member.id)}
                          className={cn(
                            "flex flex-col items-center gap-1 p-1 rounded-xl transition-all w-full max-w-[85px] active:scale-95 group",
                            isSelected ? "bg-red-500/20 ring-2 ring-red-500/80" : "hover:bg-white/5"
                          )}
                          title={`${member.name} (${member.role})`}
                        >
                          <div className="relative">
                            <div className={cn(
                              "w-11 h-11 sm:w-13 sm:h-13 rounded-full bg-zinc-800 flex items-center justify-center overflow-hidden border-2 shadow-md transition-all",
                              isSelected ? "border-red-500 shadow-[0_0_15px_rgba(239,68,68,0.7)] scale-105" : "border-red-500/30 group-hover:border-red-400"
                            )}>
                              {member.photoUrl ? (
                                <img src={member.photoUrl} alt={member.name} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                              ) : (
                                <Users className="w-5 h-5 sm:w-6 sm:h-6 text-red-400/80" />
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
                          <span className="text-[9px] sm:text-[10px] font-bold text-center leading-tight truncate w-full text-zinc-200">
                            {member.name.split(' ')[0]}
                          </span>
                          <span className="text-[7px] sm:text-[8px] text-zinc-500 uppercase font-semibold truncate w-full text-center leading-none">
                            {member.role}
                          </span>
                        </button>
                      );
                    })}
                    {rivalTechnicalTeamMembers.length === 0 && (
                      <div className="col-span-4 w-full flex items-center justify-center text-zinc-600 text-[10px] sm:text-xs font-bold uppercase tracking-widest py-2 italic text-center">
                        {t('noStaffRegistered') || 'Sin cuerpo técnico'}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      {/* Pending Substitutions Lines (without arrows for View C) */}
      {pendingSubstitutions.map((sub, idx) => {
        if (!sub.playerInId || !sub.playerOutId) return null;
        const color = '#f97316'; // Vibrant orange
        return (
          <SubstitutionLine 
            key={`sub-line-c-${sub.playerInId}-${sub.playerOutId}-${idx}`} 
            fromId={sub.playerInId} 
            toId={sub.playerOutId} 
            teamColor={color} 
            showArrows={false}
          />
        );
      })}

      {/* Quick Substitution Radial / Modal Menu */}
      <QuickSubRadialMenu 
        playerId={quickSubPlayerId}
        isOpen={!!quickSubPlayerId}
        benchPlayers={benchPlayers}
        pitchPlayers={homePlayers.filter((p): p is Player => !!p)}
        onSelect={(targetPlayerId) => {
          if (quickSubPlayerId) {
            onSwap(quickSubPlayerId, targetPlayerId);
            setQuickSubPlayerId(null);
            setSelectedPlayerId(null);
          }
        }}
        onClose={() => setQuickSubPlayerId(null)}
        isHome={isHome}
        matchStats={currentMatchStats}
        matchEvents={matchEvents}
        pendingSubstitutions={pendingSubstitutions}
        avatarSettings={liveAvatarSettings}
        currentMatchTime={currentMatchTime}
        effectiveCaptainId={effectiveCaptainId}
        matchId={match.id}
      />

    </div>
  );
};

export const LiveViewC = React.memo(LiveViewCComponent);
