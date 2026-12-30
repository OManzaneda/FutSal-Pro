import React, { useState, useMemo, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  X as CloseIcon,
  Calculator,
  Users,
  Clock,
  RefreshCw,
  FileDown,
  Check,
  ChevronDown,
  ChevronUp,
  Shield,
  Copy,
  ArrowRight,
  CheckCircle2,
  Sliders,
  Sparkles,
  ArrowLeftRight,
  UserCheck,
  Plus,
  Minus
} from 'lucide-react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { Match, Player, Team, PlayerPosition, POSITION_LABELS, ScheduledRotationState, normalizePlayerPosition } from '../types';
import { cn } from '../lib/utils';
import { getMatchUncalledPlayerIds } from '../lib/matchUtils';
import {
  computeRotationSchedule,
  buildSwapsFromSchedule,
  isGoalkeeperPlayerHelper
} from '../lib/rotationEngine';

// Orden táctico de posiciones en fútbol sala: Cierres (FIXO), Alas (ALA), Pívots (PIVO), Posición Libre (LIBRE), Porteros (GK)
const POSITION_SORT_ORDER: Record<string, number> = {
  FIXO: 1, // Cierre
  ALA: 2,  // Ala
  PIVO: 3, // Pívot
  LIBRE: 4, // Libre
  GK: 5
};

const sortByPositionAndNumber = <T extends { position?: string; number: number }>(list: T[]): T[] => {
  return [...list].sort((a, b) => {
    const posA = POSITION_SORT_ORDER[normalizePlayerPosition(a.position)] ?? 99;
    const posB = POSITION_SORT_ORDER[normalizePlayerPosition(b.position)] ?? 99;
    if (posA !== posB) {
      return posA - posB;
    }
    return (a.number || 0) - (b.number || 0);
  });
};

// Helper to reliably detect if a player is a goalkeeper (re-exported from shared rotationEngine)
export const isGoalkeeperPlayer = isGoalkeeperPlayerHelper;

interface RotationCalculatorModalProps {
  isOpen: boolean;
  onClose: () => void;
  match: Match | null;
  players: Player[];
  teams: Team[];
  t: (key: string) => string;
  onUpdatePlayerStrength?: (playerId: string, strength: number) => Promise<void> | void;
  onUpdatePlayerSecondaryPosition?: (playerId: string, secondaryPosition: PlayerPosition | undefined) => Promise<void> | void;
  onSaveScheduledRotation?: (state: ScheduledRotationState, applyStartersIfAtZero: boolean) => Promise<void> | void;
}

export const RotationCalculatorModal: React.FC<RotationCalculatorModalProps> = ({
  isOpen,
  onClose,
  match,
  players,
  teams,
  onUpdatePlayerStrength,
  onUpdatePlayerSecondaryPosition,
  onSaveScheduledRotation
}) => {
  // 1. Identify myTeam robustly
  const isEffectiveLocal = useMemo(() => {
    if (!match) return true;
    const teamAObj = teams.find(tm => tm.id === match.teamAId);
    const teamBObj = teams.find(tm => tm.id === match.teamBId);
    const isTeamAOur = Boolean(teamAObj && !teamAObj.isRival);
    const isTeamBOur = Boolean(teamBObj && !teamBObj.isRival);
    if (isTeamBOur && !isTeamAOur) return false;
    if (isTeamAOur && !isTeamBOur) return true;
    return match.isMyTeamLocal !== false;
  }, [match, teams]);

  const myTeamId = match ? (isEffectiveLocal ? match.teamAId : match.teamBId) : null;
  const myTeam = teams.find(t => t.id === myTeamId);

  // 2. Identify match convocados strictly for my team (excluding opponent lineup, removed/uncalled, and inactive statuses)
  const myConvocados = useMemo(() => {
    if (!match || !myTeamId) return [];

    const removedSet = getMatchUncalledPlayerIds(match, players, teams);
    const myLineupSet = new Set<string>(isEffectiveLocal ? (match.lineupA || []) : (match.lineupB || []));
    const inactiveStatuses = new Set(['dropped', 'return_available', 'loan_available']);

    const seenIds = new Set<string>();
    const teamPlayers = players.filter(p => {
      if (!p || !p.id || seenIds.has(p.id)) return false;
      if (removedSet.has(p.id)) return false;
      if (inactiveStatuses.has(p.status || '')) return false;
      const belongsToMyTeam = p.teamId === myTeamId || myLineupSet.has(p.id);
      if (!belongsToMyTeam) return false;
      seenIds.add(p.id);
      return true;
    });

    if (teamPlayers.length === 0) {
      return players.filter(p => p && p.teamId === myTeamId && !removedSet.has(p.id) && !inactiveStatuses.has(p.status || ''));
    }

    return teamPlayers;
  }, [match, myTeamId, isEffectiveLocal, players, teams]);

  // Match timing (needed early for period-scoped GK selection)
  const periods = match?.settings?.periods || 2;
  const periodDuration = match?.settings?.periodDuration || 25; // minutes
  const totalMatchTime = periods * periodDuration; // e.g. 50 minutes

  // Excluded outfield player IDs (ej. lesión puntual o desconvocatoria de última hora)
  const [excludedPlayerIds, setExcludedPlayerIds] = useState<Set<string>>(new Set());

  // Selección manual de los 5 iniciales por parte (1 POR + 4 de campo) sin bloqueo por posición
  const [starterPickerPeriod, setStarterPickerPeriod] = useState<number>(1);
  const [starterPickerSlot, setStarterPickerSlot] = useState<'GK' | 'FIELD'>('FIELD');
  const [forcedPeriodGkIds, setForcedPeriodGkIds] = useState<Record<number, string>>(() => {
    const saved = match?.scheduledRotation;
    const init: Record<number, string> = {};
    if (saved?.periodGkIds) {
      Object.entries(saved.periodGkIds).forEach(([k, v]) => {
        const pNum = Number(k);
        if (Number.isFinite(pNum) && typeof v === 'string' && v) {
          init[pNum] = v;
        }
      });
    }
    if (!init[1] && saved?.initialGkId) {
      init[1] = saved.initialGkId;
    }
    return init;
  });

  const activePickerPeriod = Math.min(Math.max(1, starterPickerPeriod), periods);

  const cleanForcedPeriodGkIds = useMemo(() => {
    const validSet = new Set(myConvocados.filter(p => !excludedPlayerIds.has(p.id)).map(p => p.id));
    const cleaned: Record<number, string> = {};
    Object.entries(forcedPeriodGkIds).forEach(([k, gkId]) => {
      const pNum = Number(k);
      if (Number.isFinite(pNum) && gkId && validSet.has(gkId)) {
        cleaned[pNum] = gkId;
      }
    });
    return cleaned;
  }, [forcedPeriodGkIds, myConvocados, excludedPlayerIds]);

  // Goalkeeper manual overrides (legacy toggle support when no explicit period GK is assigned)
  const [goalkeeperOverrides, setGoalkeeperOverrides] = useState<Record<string, boolean>>({});

  const effectiveActivePeriodGkId = useMemo(() => {
    const explicit = cleanForcedPeriodGkIds[activePickerPeriod];
    if (explicit) return explicit;
    // Check if there is an explicit P1 fallback from saved plan
    if (cleanForcedPeriodGkIds[1] && activePickerPeriod === 1) return cleanForcedPeriodGkIds[1];
    // Check lineup slot 0 if valid
    const myLineup = isEffectiveLocal ? (match?.lineupA || []) : (match?.lineupB || []);
    const validSet = new Set(myConvocados.filter(p => !excludedPlayerIds.has(p.id)).map(p => p.id));
    if (myLineup[0] && validSet.has(myLineup[0]) && isGoalkeeperPlayer(myConvocados.find(p => p.id === myLineup[0]), match)) {
      return myLineup[0];
    }
    return '';
  }, [cleanForcedPeriodGkIds, activePickerPeriod, isEffectiveLocal, match, myConvocados, excludedPlayerIds]);

  const checkIsGoalkeeper = (p: Player): boolean => {
    // When a goalkeeper is explicitly assigned for the active period, ONLY that player is locked in goal
    if (cleanForcedPeriodGkIds[activePickerPeriod]) {
      return p.id === cleanForcedPeriodGkIds[activePickerPeriod];
    }
    if (goalkeeperOverrides[p.id] !== undefined) {
      return goalkeeperOverrides[p.id];
    }
    return isGoalkeeperPlayer(p, match);
  };

  const handleTogglePlayerGoalkeeper = (playerId: string, makeGoalkeeper: boolean) => {
    setGoalkeeperOverrides(prev => ({ ...prev, [playerId]: makeGoalkeeper }));
    if (makeGoalkeeper) {
      setForcedPeriodGkIds(prev => ({ ...prev, [activePickerPeriod]: playerId }));
    } else if (forcedPeriodGkIds[activePickerPeriod] === playerId) {
      setForcedPeriodGkIds(prev => {
        const copy = { ...prev };
        delete copy[activePickerPeriod];
        return copy;
      });
    }
  };

  // All non-excluded convocados ordered visually for the 5 Iniciales picker (GKs -> secondary GK -> field by position/dorsal)
  const allPickerConvocados = useMemo(() => {
    const nonExcluded = myConvocados.filter(p => !excludedPlayerIds.has(p.id));
    const getPri = (p: Player) => {
      if (normalizePlayerPosition(p.position) === 'GK') return 0;
      if (p.secondaryPosition && normalizePlayerPosition(p.secondaryPosition) === 'GK') return 1;
      if (isGoalkeeperPlayer(p, match)) return 0;
      return 2;
    };
    return [...nonExcluded].sort((a, b) => {
      const pd = getPri(a) - getPri(b);
      if (pd !== 0) return pd;
      return (a.number || 0) - (b.number || 0);
    });
  }, [myConvocados, excludedPlayerIds, match]);

  // Goalkeepers (fijos en portería, no rotan con los 4 jugadores de campo)
  const goalkeepers = useMemo(() => {
    return myConvocados.filter(p => checkIsGoalkeeper(p));
  }, [myConvocados, goalkeeperOverrides, match, cleanForcedPeriodGkIds, activePickerPeriod]);

  // Outfield convocados (los que participan en la rotación de pista de 4 jugadores), ordenados por posición (Cierres, Alas, Pívots) y dorsal
  const allFieldConvocados = useMemo(() => {
    const outfield = myConvocados.filter(p => !checkIsGoalkeeper(p));
    return sortByPositionAndNumber(outfield);
  }, [myConvocados, goalkeeperOverrides, match, cleanForcedPeriodGkIds, activePickerPeriod]);
  const [isConvocadosExpanded, setIsConvocadosExpanded] = useState(false);
  const [copiedGuide, setCopiedGuide] = useState(false);

  // Strength overrides for interactive adjustments in the modal
  const [strengthOverrides, setStrengthOverrides] = useState<Record<string, number>>({});

  const getEffectiveStrength = (playerId: string): number => {
    if (strengthOverrides[playerId] !== undefined) {
      return strengthOverrides[playerId];
    }
    const p = players.find(x => x.id === playerId);
    if (!p || p.strength === undefined || typeof p.strength !== 'number' || isNaN(p.strength)) {
      return 5;
    }
    return Math.max(0, Math.min(10, Math.round(p.strength)));
  };

  const handleAdjustPlayerStrength = async (playerId: string, delta: number) => {
    const current = getEffectiveStrength(playerId);
    const nextVal = Math.max(0, Math.min(10, current + delta));
    setStrengthOverrides(prev => ({ ...prev, [playerId]: nextVal }));
    if (onUpdatePlayerStrength) {
      await onUpdatePlayerStrength(playerId, nextVal);
    }
  };

  // Overrides de posición alternativa para ajuste interactivo en el calculador
  const [secondaryPositionOverrides, setSecondaryPositionOverrides] = useState<Record<string, PlayerPosition | undefined>>({});

  const getEffectiveSecondaryPosition = (playerId: string): PlayerPosition | undefined => {
    if (secondaryPositionOverrides[playerId] !== undefined) {
      return secondaryPositionOverrides[playerId];
    }
    const p = players.find(x => x.id === playerId);
    return p?.secondaryPosition;
  };

  const handleUpdateSecondaryPosition = async (playerId: string, pos: PlayerPosition | undefined) => {
    setSecondaryPositionOverrides(prev => ({ ...prev, [playerId]: pos }));
    if (onUpdatePlayerSecondaryPosition) {
      await onUpdatePlayerSecondaryPosition(playerId, pos);
    }
  };

  // Active view tab: 'OVERVIEW' | 'SCHEDULE' | 'CHANGES'
  const [activeTab, setActiveTab] = useState<'OVERVIEW' | 'SCHEDULE' | 'CHANGES'>('OVERVIEW');
  const [copiedChanges, setCopiedChanges] = useState(false);

  // Active outfield players in rotation, ordenados estrictamente por Cierres -> Alas -> Pívots -> Otros, y por número de dorsal
  const activeFieldPlayers = useMemo(() => {
    const list = allFieldConvocados
      .filter(p => !excludedPlayerIds.has(p.id) && !checkIsGoalkeeper(p))
      .map(p => {
        const primaryPos = normalizePlayerPosition(p.position);
        const rawSec = getEffectiveSecondaryPosition(p.id);
        const secNorm = rawSec ? normalizePlayerPosition(rawSec) : undefined;
        const cleanSec = secNorm && secNorm !== primaryPos && secNorm !== 'GK' ? secNorm : undefined;
        return {
          ...p,
          position: primaryPos,
          secondaryPosition: cleanSec
        };
      });
    return sortByPositionAndNumber(list);
  }, [allFieldConvocados, excludedPlayerIds, myTeamId, secondaryPositionOverrides, players, goalkeeperOverrides, match, cleanForcedPeriodGkIds, activePickerPeriod]);

  // Number of outfield players in rotation (N)
  const N = activeFieldPlayers.length;
  const courtSpots = 4; // Futsal outfield spots on pitch
  const benchSpots = Math.max(0, N - courtSpots);

  // Core Futsal Math:
  // Total court minutes produced by the 4 positions
  const totalCourtMinutes = courtSpots * totalMatchTime;
  // Total time on court per outfield player (mathematically identical for all N)
  const totalTimePerPlayer = totalCourtMinutes / N;
  const playingPercentage = (courtSpots / N) * 100;

  // Math per period
  const timePerPlayerPerPeriod = (courtSpots * periodDuration) / N;

  // Max players that can be changed at once
  const maxChangeable = Math.min(courtSpots, Math.max(1, benchSpots));

  // Mode: which variable is driving the calculation? 'BY_INTERVAL' | 'BY_ENTRIES' | 'BY_METHOD'
  // When the user adjusts interval (Crono), X and entries are calculated.
  // When the user adjusts X (Método), entries and recommended interval are calculated.
  // When the user adjusts entries (Entradas/parte), X and interval are calculated.

  // --- LAS 3 VARIABLES PRINCIPALES ---
  // VARIABLE 1: Frecuencia de cambio en el cronómetro (mínimo 3:00, pasos de 30 seg)
  const minChangeInterval = 3.0;
  const [selectedInterval, setSelectedInterval] = useState<number>(() => {
    if (periodDuration >= 25) return 5.0;
    return 4.0;
  });
  const changeInterval = Math.max(minChangeInterval, selectedInterval);

  // VARIABLE 3: Método base: cambios de 1, 2, 3 o 4 jugadores
  const [playersToChange, setPlayersToChange] = useState<number>(() => {
    if (maxChangeable >= 2) return 2; // Por defecto parejas (estándar futsal)
    return 1;
  });
  const X = Math.min(playersToChange, maxChangeable);

  // Interruptor para permitir cambiar dinámicamente el nº de jugadores por ventana (por defecto automático)
  const [autoAdjustSwapCount, setAutoAdjustSwapCount] = useState<boolean>(true);

  // Selección manual de los 4 jugadores de campo iniciales por parte (1-indexed); ausente = automático
  const [forcedPeriodStarters, setForcedPeriodStarters] = useState<Record<number, string[]>>(() => {
    const saved = match?.scheduledRotation;
    const init: Record<number, string[]> = {};
    if (saved?.periodStarters) {
      Object.entries(saved.periodStarters).forEach(([k, v]) => {
        const pNum = Number(k);
        if (Number.isFinite(pNum) && Array.isArray(v) && v.length === 4) {
          init[pNum] = v;
        }
      });
    }
    if (!init[1] && Array.isArray(saved?.initialStarters) && saved.initialStarters.length === 4) {
      init[1] = saved.initialStarters;
    }
    return init;
  });

  // Precargar configuración guardada en el partido cuando se reabre el modal
  useEffect(() => {
    if (!isOpen) return;
    const saved = match?.scheduledRotation;
    if (!saved) return;
    if (typeof saved.intervalMinutes === 'number' && saved.intervalMinutes >= 3.0) {
      setSelectedInterval(saved.intervalMinutes);
    }
    if (typeof saved.baseMethodX === 'number' && saved.baseMethodX >= 1) {
      setPlayersToChange(saved.baseMethodX);
    }
    if (typeof saved.autoAdjustSwapCount === 'boolean') {
      setAutoAdjustSwapCount(saved.autoAdjustSwapCount);
    }
    const nextMap: Record<number, string[]> = {};
    if (saved.periodStarters) {
      Object.entries(saved.periodStarters).forEach(([k, v]) => {
        const pNum = Number(k);
        if (Number.isFinite(pNum) && Array.isArray(v) && v.length === 4) {
          nextMap[pNum] = v;
        }
      });
    }
    if (!nextMap[1] && Array.isArray(saved.initialStarters) && saved.initialStarters.length === 4) {
      nextMap[1] = saved.initialStarters;
    }
    const nextGkMap: Record<number, string> = {};
    if (saved.periodGkIds) {
      Object.entries(saved.periodGkIds).forEach(([k, v]) => {
        const pNum = Number(k);
        if (Number.isFinite(pNum) && typeof v === 'string' && v) {
          nextGkMap[pNum] = v;
        }
      });
    }
    if (!nextGkMap[1] && saved.initialGkId) {
      nextGkMap[1] = saved.initialGkId;
    }
    setForcedPeriodStarters(nextMap);
    setForcedPeriodGkIds(nextGkMap);
    setStarterPickerPeriod(Math.min(Math.max(1, match?.currentPeriod || 1), periods));
    setStarterPickerSlot('FIELD');
  }, [isOpen, match?.id]);

  // Limpiar IDs de titulares que ya no estén disponibles en campo por cada parte
  const cleanForcedPeriodStarters = useMemo(() => {
    const validAllSet = new Set(myConvocados.filter(p => !excludedPlayerIds.has(p.id)).map(p => p.id));
    const cleaned: Record<number, string[]> = {};
    Object.entries(forcedPeriodStarters).forEach(([k, ids]) => {
      const pNum = Number(k);
      if (!Number.isFinite(pNum) || !Array.isArray(ids)) return;
      const gkForP = cleanForcedPeriodGkIds[pNum];
      const filtered = ids.filter(id => validAllSet.has(id) && id !== gkForP).slice(0, 4);
      if (filtered.length > 0) cleaned[pNum] = filtered;
    });
    return cleaned;
  }, [forcedPeriodStarters, myConvocados, excludedPlayerIds, cleanForcedPeriodGkIds]);

  const currentPeriodManualIds = cleanForcedPeriodStarters[activePickerPeriod] || null;

  const handleAssignPlayerInStarterPicker = (playerId: string) => {
    const currentGk = cleanForcedPeriodGkIds[activePickerPeriod] || effectiveActivePeriodGkId || '';
    const isGk = currentGk === playerId;
    const currentField = cleanForcedPeriodStarters[activePickerPeriod] || null;

    if (starterPickerSlot === 'GK') {
      if (isGk && cleanForcedPeriodGkIds[activePickerPeriod]) {
        // Clear explicit GK selection
        setForcedPeriodGkIds(prev => {
          const copy = { ...prev };
          delete copy[activePickerPeriod];
          return copy;
        });
        return;
      }
      // Assign player to GK; if they were in field starters, swap with previous GK cleanly
      setForcedPeriodGkIds(prev => ({ ...prev, [activePickerPeriod]: playerId }));
      setForcedPeriodStarters(prev => {
        const existing = prev[activePickerPeriod];
        if (!existing || !existing.includes(playerId)) return prev;
        const idx = existing.indexOf(playerId);
        const next = [...existing];
        if (currentGk && currentGk !== playerId) {
          next[idx] = currentGk;
        } else {
          next.splice(idx, 1);
        }
        if (next.length === 0) {
          const copy = { ...prev };
          delete copy[activePickerPeriod];
          return copy;
        }
        return { ...prev, [activePickerPeriod]: next };
      });
      setStarterPickerSlot('FIELD');
      return;
    }

    // starterPickerSlot === 'FIELD'
    // If clicking the current GK while in field mode, move them out of GK into field starters
    if (isGk) {
      setForcedPeriodGkIds(prev => {
        const copy = { ...prev };
        delete copy[activePickerPeriod];
        return copy;
      });
      setForcedPeriodStarters(prev => {
        const existing = prev[activePickerPeriod];
        if (!existing) {
          const periodFirstStep = rotationSchedule.find(s => s.period === activePickerPeriod);
          const autoFour = (periodFirstStep?.onPitch?.slice(0, 4) || []).filter(id => id !== playerId);
          if (autoFour.length < 4) return { ...prev, [activePickerPeriod]: [...autoFour, playerId] };
          return prev;
        }
        if (existing.includes(playerId) || existing.length >= 4) return prev;
        return { ...prev, [activePickerPeriod]: [...existing, playerId] };
      });
      return;
    }

    const validSet = new Set(allPickerConvocados.map(p => p.id).filter(id => id !== cleanForcedPeriodGkIds[activePickerPeriod]));
    setForcedPeriodStarters(prev => {
      const existing = prev[activePickerPeriod];
      if (!existing) {
        const periodFirstStep = rotationSchedule.find(s => s.period === activePickerPeriod);
        const autoFour = (periodFirstStep?.onPitch?.slice(0, 4) || []).filter(id => validSet.has(id));
        if (autoFour.includes(playerId)) {
          const next = autoFour.filter(id => id !== playerId);
          if (next.length === 0) {
            const copy = { ...prev };
            delete copy[activePickerPeriod];
            return copy;
          }
          return { ...prev, [activePickerPeriod]: next };
        }
        return { ...prev, [activePickerPeriod]: [playerId] };
      }
      const base = existing.filter(id => validSet.has(id));
      if (base.includes(playerId)) {
        const next = base.filter(id => id !== playerId);
        if (next.length === 0) {
          const copy = { ...prev };
          delete copy[activePickerPeriod];
          return copy;
        }
        return { ...prev, [activePickerPeriod]: next };
      }
      if (base.length >= 4) return prev;
      return { ...prev, [activePickerPeriod]: [...base, playerId] };
    });
  };

  const handleToggleForcedStarter = (playerId: string) => {
    handleAssignPlayerInStarterPicker(playerId);
  };

  // Matched cycle and entries calculation:
  // Si en cada cambio salen X jugadores cada 'changeInterval':
  // El tiempo continuo en pista por cada turno es (courtSpots / X) * changeInterval
  // La duración de una vuelta o ciclo completo (pista + banquillo) es (N / X) * changeInterval
  // Por tanto, el número matemático de ciclos o entradas por parte es:
  // entriesCalculated = periodDuration / cycleDuration = (periodDuration * X) / (N * changeInterval)
  const cycleDuration = (N / Math.max(1, X)) * changeInterval;
  const continuousShiftDuration = (courtSpots / Math.max(1, X)) * changeInterval;
  const calculatedEntriesPerPeriod = Math.max(1, Math.round((periodDuration / cycleDuration) * 10) / 10);

  // Average squad strength of active outfield players
  const averageSquadStrength = useMemo(() => {
    if (activeFieldPlayers.length === 0) return 5;
    const sum = activeFieldPlayers.reduce((acc, p) => acc + getEffectiveStrength(p.id), 0);
    return Math.round((sum / activeFieldPlayers.length) * 10) / 10;
  }, [activeFieldPlayers, strengthOverrides, players]);

  // VARIABLE 2: Número de entradas por parte
  // El usuario puede seleccionar fijar un número entero de entradas, o seguir el cálculo derivado
  const [manualEntries, setManualEntries] = useState<number | null>(null);

  // Las entradas efectivas por parte: si no hay override manual, se toma el valor derivado redondeado
  const entriesPerPeriod = manualEntries !== null ? manualEntries : Math.max(1, Math.round(calculatedEntriesPerPeriod));
  const totalEntries = entriesPerPeriod * periods;

  // RESULTADO INFORMATIVO:
  // Tiempo en pista por entrada resultante (no es condición, es información real sin redondeo forzado)
  const timeOnPitchPerEntry = timePerPlayerPerPeriod / Math.max(1, entriesPerPeriod);

  // Rotation stats
  const rotationStats = useMemo(() => {
    const interval = changeInterval;
    const totalChangeWindows = Math.round(totalMatchTime / interval);
    const windowsPerPeriod = Math.round(periodDuration / interval);

    return {
      changeInterval: interval,
      continuousShiftDuration,
      cycleDuration,
      totalChangeWindows,
      windowsPerPeriod
    };
  }, [changeInterval, continuousShiftDuration, cycleDuration, periodDuration, totalMatchTime]);

  // Handler: When user changes crono interval
  const handleSelectInterval = (newInterval: number) => {
    const clamped = Math.max(minChangeInterval, newInterval);
    setSelectedInterval(clamped);
    // When interval changes, automatically sync entries to the new mathematical reality
    const newCycle = (N / Math.max(1, X)) * clamped;
    const newEntries = Math.max(1, Math.round(periodDuration / newCycle));
    setManualEntries(newEntries);
  };

  // Handler: When user changes X (Método unificado)
  const handleSelectMethod = (newX: number) => {
    const clampedX = Math.min(newX, maxChangeable);
    setPlayersToChange(clampedX);
    // When X changes, recalculate the entries based on current interval
    const newCycle = (N / Math.max(1, clampedX)) * changeInterval;
    const newEntries = Math.max(1, Math.round(periodDuration / newCycle));
    setManualEntries(newEntries);
  };

  // Handler: When user selects entries per period
  const handleSelectEntries = (targetEntries: number) => {
    const validTarget = Math.max(1, targetEntries);
    setManualEntries(validTarget);
    // Si queremos 'validTarget' entradas por parte con el método X:
    // periodDuration / ((N / X) * interval) = validTarget => interval = (periodDuration * X) / (N * validTarget)
    // Buscamos el intervalo más cercano (redondeado a 0.5 min = 30 seg, mínimo 3.0 min)
    const idealInterval = (periodDuration * X) / (N * validTarget);
    // Redondear al paso de 0.5 más cercano
    const steppedInterval = Math.max(minChangeInterval, Math.round(idealInterval * 2) / 2);
    setSelectedInterval(steppedInterval);
  };

  // Propuestas por frecuencia de cambio (mínimo 3:00, incrementos de 30 seg)
  // Calculadas directamente con el método X activo para que el entrenador vea cuántas entradas da cada tiempo
  const frequencyProposals = useMemo(() => {
    const list: Array<{
      interval: number;
      intervalFormatted: string;
      entries: number;
      isExactFit: boolean;
      isRecommended: boolean;
      tag: string;
    }> = [];

    const minI = 3.0;
    const maxI = Math.max(6.5, Math.min(periodDuration / 2 + 1.0, 8.0));

    for (let i = minI; i <= maxI + 0.01; i += 0.5) {
      const roundedI = Math.round(i * 10) / 10;
      const divisions = periodDuration / roundedI;
      const isExactFit = Math.abs(divisions - Math.round(divisions)) < 0.05;

      const propCycle = (N / Math.max(1, X)) * roundedI;
      const propEntries = Math.round((periodDuration / propCycle) * 10) / 10;
      const isIntegerEntries = Math.abs(propEntries - Math.round(propEntries)) < 0.15;

      const isRecommended =
        (isExactFit && isIntegerEntries) ||
        (periodDuration === 20 && roundedI === 4.0) ||
        (periodDuration === 25 && roundedI === 5.0);

      let tag = `${Math.round(propEntries)} ent/pte`;
      if (isRecommended) {
        tag = `Ideal • ${Math.round(propEntries)} ent`;
      } else if (isExactFit) {
        tag = `Exacto • ${Math.round(propEntries)} ent`;
      }

      list.push({
        interval: roundedI,
        intervalFormatted: `${Math.floor(roundedI)}:${Math.round((roundedI % 1) * 60).toString().padStart(2, '0')}`,
        entries: Math.round(propEntries),
        isExactFit,
        isRecommended,
        tag
      });
    }

    return list;
  }, [periodDuration, N, X]);

  // Format minutes into mm:ss
  const formatMinutes = (minutes: number) => {
    if (minutes <= 0) return "0:00";
    const mins = Math.floor(minutes);
    const secs = Math.round((minutes - mins) * 60);
    if (secs === 60) return `${mins + 1}:00`;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  // Toggle single player inclusion in rotation
  const togglePlayerInclusion = (playerId: string) => {
    setExcludedPlayerIds(prev => {
      const next = new Set(prev);
      if (next.has(playerId)) {
        next.delete(playerId);
      } else {
        if (allFieldConvocados.length - next.size > 4) {
          next.add(playerId);
        }
      }
      return next;
    });
  };

  // Generate the clean schedule where substitutions happen according to changeInterval and balance Fuerza
  const rotationSchedule = useMemo(() => {
    const strengthById: Record<string, number> = {};
    activeFieldPlayers.forEach(p => {
      strengthById[p.id] = getEffectiveStrength(p.id);
    });
    const fullForcedPeriods: Record<number, string[]> = {};
    Object.entries(cleanForcedPeriodStarters).forEach(([k, ids]) => {
      if (ids.length === 4) fullForcedPeriods[Number(k)] = ids;
    });
    return computeRotationSchedule({
      activeFieldPlayers,
      intervalMinutes: rotationStats.changeInterval,
      periodDuration,
      periods,
      baseMethodX: X,
      autoAdjustSwapCount,
      strengthById,
      forcedInitialStarters: fullForcedPeriods[1],
      forcedPeriodStarters: Object.keys(fullForcedPeriods).length > 0 ? fullForcedPeriods : undefined
    });
  }, [activeFieldPlayers, rotationStats.changeInterval, periodDuration, periods, X, autoAdjustSwapCount, strengthOverrides, secondaryPositionOverrides, players, cleanForcedPeriodStarters]);

  const effectiveStarterIds = useMemo(() => {
    if (cleanForcedPeriodStarters[1]?.length === 4) {
      return cleanForcedPeriodStarters[1];
    }
    return rotationSchedule[0]?.onPitch?.slice(0, 4) || [];
  }, [cleanForcedPeriodStarters, rotationSchedule]);

  const effectiveActivePeriodStarterIds = useMemo(() => {
    if (currentPeriodManualIds && currentPeriodManualIds.length === 4) {
      return currentPeriodManualIds;
    }
    const step = rotationSchedule.find(s => s.period === activePickerPeriod);
    return step?.onPitch?.slice(0, 4) || [];
  }, [currentPeriodManualIds, rotationSchedule, activePickerPeriod]);

  const handleUseInLive = async () => {
    if (!onSaveScheduledRotation || N < 4 || rotationSchedule.length === 0) return;
    const swaps = buildSwapsFromSchedule(rotationSchedule, activeFieldPlayers, 'PLAN');
    const prevEnabled = Boolean(match?.scheduledRotation?.enabled);
    const savedPeriodStarters: Record<number, string[]> = {};
    Object.entries(cleanForcedPeriodStarters).forEach(([k, ids]) => {
      if (ids.length === 4) savedPeriodStarters[Number(k)] = ids;
    });
    const savedPeriodGkIds: Record<number, string> = { ...cleanForcedPeriodGkIds };
    const effectiveInitialGkId = savedPeriodGkIds[1] || effectiveActivePeriodGkId || undefined;
    if (effectiveInitialGkId && !savedPeriodGkIds[1]) {
      savedPeriodGkIds[1] = effectiveInitialGkId;
    }
    const state: ScheduledRotationState = {
      enabled: prevEnabled,
      intervalMinutes: rotationStats.changeInterval,
      baseMethodX: X,
      autoAdjustSwapCount,
      initialStarters: effectiveStarterIds,
      ...(effectiveInitialGkId ? { initialGkId: effectiveInitialGkId } : {}),
      ...(Object.keys(savedPeriodStarters).length > 0 ? { periodStarters: savedPeriodStarters } : {}),
      ...(Object.keys(savedPeriodGkIds).length > 0 ? { periodGkIds: savedPeriodGkIds } : {}),
      swaps,
      updatedAt: Date.now()
    };
    await onSaveScheduledRotation(state, true);
    onClose();
  };

  // Actual summary metrics from generated schedule (keyed by player.id)
  const playerMinutesSummary = useMemo(() => {
    const summary: Record<string, { minutes: number; shiftsCount: number }> = {};
    activeFieldPlayers.forEach(p => {
      summary[p.id] = { minutes: 0, shiftsCount: 0 };
    });

    let prevStepPitch: string[] = [];

    rotationSchedule.forEach((step, idx) => {
      const duration = step.timeEnd - step.timeStart;
      step.onPitch.forEach(pId => {
        if (summary[pId]) {
          summary[pId].minutes += duration;
          // Count distinct entry (turn)
          if (idx === 0 || !prevStepPitch.includes(pId)) {
            summary[pId].shiftsCount += 1;
          }
        }
      });
      prevStepPitch = step.onPitch;
    });

    return summary;
  }, [rotationSchedule, activeFieldPlayers]);

  // Resumen de cumplimiento táctico 1-2-1
  const tacticalSummary = useMemo(() => {
    if (!rotationSchedule || rotationSchedule.length === 0) {
      return { official: 0, alternative: 0, improvised: 0, total: 0 };
    }
    let official = 0;
    let alternative = 0;
    let improvised = 0;
    rotationSchedule.forEach(s => {
      if (s.formationQuality === 'OFFICIAL') official++;
      else if (s.formationQuality === 'ALTERNATIVE') alternative++;
      else improvised++;
    });
    return { official, alternative, improvised, total: rotationSchedule.length };
  }, [rotationSchedule]);

  // Métricas reales obtenidas de la matriz de pista (salidas reales por parte y duración media por turno continuo)
  const actualRotationMetrics = useMemo(() => {
    if (rotationSchedule.length === 0 || activeFieldPlayers.length === 0) {
      return {
        avgStintDuration: timeOnPitchPerEntry,
        minEntriesPerPlayer: entriesPerPeriod,
        maxEntriesPerPlayer: entriesPerPeriod,
        hasShortBlocksRule: changeInterval <= 3.51
      };
    }

    const stints: number[] = [];
    const activeStart: Record<string, number> = {};
    const totalEntriesByPlayer: Record<string, number> = {};
    activeFieldPlayers.forEach(p => { totalEntriesByPlayer[p.id] = 0; });

    let prevPitch: string[] = [];
    rotationSchedule.forEach((step, idx) => {
      const prevStep = idx > 0 ? rotationSchedule[idx - 1] : null;
      const isNewPeriod = Boolean(prevStep?.isPeriodBoundary);

      if (isNewPeriod && prevStep) {
        // Cerrar estancias de la parte anterior
        prevPitch.forEach(id => {
          if (activeStart[id] !== undefined) {
            stints.push(prevStep.timeEnd - activeStart[id]);
            delete activeStart[id];
          }
        });
        prevPitch = [];
      }

      prevPitch.forEach(id => {
        if (!step.onPitch.includes(id) && activeStart[id] !== undefined) {
          stints.push(step.timeStart - activeStart[id]);
          delete activeStart[id];
        }
      });

      step.onPitch.forEach(id => {
        if (!prevPitch.includes(id)) {
          activeStart[id] = step.timeStart;
          totalEntriesByPlayer[id] = (totalEntriesByPlayer[id] || 0) + 1;
        }
      });

      if (idx === rotationSchedule.length - 1) {
        step.onPitch.forEach(id => {
          if (activeStart[id] !== undefined) {
            stints.push(step.timeEnd - activeStart[id]);
            delete activeStart[id];
          }
        });
      }

      prevPitch = step.onPitch;
    });

    const avgStintDuration = stints.length > 0 ? stints.reduce((a, b) => a + b, 0) / stints.length : timeOnPitchPerEntry;
    const perPeriodVals = activeFieldPlayers.map(p => (totalEntriesByPlayer[p.id] || 0) / Math.max(1, periods));
    return {
      avgStintDuration,
      minEntriesPerPlayer: Math.min(...perPeriodVals),
      maxEntriesPerPlayer: Math.max(...perPeriodVals),
      hasShortBlocksRule: changeInterval <= 3.51
    };
  }, [rotationSchedule, activeFieldPlayers, periods, changeInterval, timeOnPitchPerEntry, entriesPerPeriod]);

  // Informe sencillo de cambios derivado directamente de rotationSchedule (exactamente los mismos cambios que la Matriz de Pista)
  const changeLogByPeriod = useMemo(() => {
    const playerMap = new Map(activeFieldPlayers.map(p => [p.id, p]));
    const shortRole = (role?: string) =>
      role === 'FIXO' ? 'Cie' : role === 'ALA' ? 'Ala' : role === 'PIVO' ? 'Piv' : (role || 'Lib');

    const getPermutations = (n: number): number[][] => {
      if (n <= 1) return [[0]];
      const res: number[][] = [];
      const arr = Array.from({ length: n }, (_, i) => i);
      const permute = (l: number) => {
        if (l === n - 1) {
          res.push([...arr]);
          return;
        }
        for (let i = l; i < n; i++) {
          [arr[l], arr[i]] = [arr[i], arr[l]];
          permute(l + 1);
          [arr[l], arr[i]] = [arr[i], arr[l]];
        }
      };
      permute(0);
      return res;
    };

    type ChangeRow = {
      timeFormatted: string;
      timeStart: number;
      outId: string;
      outLabel: string;
      outRole: string;
      inId: string;
      inLabel: string;
      inRole: string;
    };

    type PeriodChangesGroup = {
      periodNumber: number;
      startTimeFormatted: string;
      starters: Array<{ id: string; label: string; role: string }>;
      swaps: ChangeRow[];
    };

    const groups: PeriodChangesGroup[] = [];
    let currentGroup: PeriodChangesGroup | null = null;

    rotationSchedule.forEach((step, idx) => {
      const prevStep = idx > 0 ? rotationSchedule[idx - 1] : null;
      const isStartOfPeriod = idx === 0 || Boolean(prevStep?.isPeriodBoundary);

      if (isStartOfPeriod) {
        const periodNumber = Math.floor(step.timeStart / Math.max(1, periodDuration)) + 1;
        const starters = step.onPitch.map(id => {
          const p = playerMap.get(id);
          const role = step.roleAssignments?.[id]?.role || p?.position;
          return {
            id,
            label: p ? `#${p.number} ${p.name}` : id,
            role: shortRole(role)
          };
        });
        currentGroup = {
          periodNumber,
          startTimeFormatted: formatMinutes(step.timeStart),
          starters,
          swaps: []
        };
        groups.push(currentGroup);
        return;
      }

      if (!prevStep || !currentGroup) return;
      const leavingIds = prevStep.onPitch.filter(id => !step.onPitch.includes(id));
      const enteringIds = step.onPitch.filter(id => !prevStep.onPitch.includes(id));
      if (leavingIds.length === 0 || enteringIds.length === 0) return;

      // Emparejar cada jugador que sale con el que entra en el mismo rol táctico (si hay varios cambios a la vez)
      const pairCount = Math.min(leavingIds.length, enteringIds.length);
      let bestPerm = Array.from({ length: pairCount }, (_, i) => i);
      if (pairCount > 1 && pairCount <= 4) {
        const perms = getPermutations(enteringIds.length);
        let bestMatches = -1;
        for (const perm of perms) {
          let matches = 0;
          for (let i = 0; i < pairCount; i++) {
            const outRole = prevStep.roleAssignments?.[leavingIds[i]]?.role || playerMap.get(leavingIds[i])?.position;
            const inRole = step.roleAssignments?.[enteringIds[perm[i]]]?.role || playerMap.get(enteringIds[perm[i]])?.position;
            if (outRole === inRole) matches++;
          }
          if (matches > bestMatches) {
            bestMatches = matches;
            bestPerm = perm;
          }
        }
      }

      const timeFormatted = formatMinutes(step.timeStart);
      for (let i = 0; i < pairCount; i++) {
        const outId = leavingIds[i];
        const inId = enteringIds[bestPerm[i]];
        const outPlayer = playerMap.get(outId);
        const inPlayer = playerMap.get(inId);
        const outRole = shortRole(prevStep.roleAssignments?.[outId]?.role || outPlayer?.position);
        const inRole = shortRole(step.roleAssignments?.[inId]?.role || inPlayer?.position);

        currentGroup.swaps.push({
          timeFormatted,
          timeStart: step.timeStart,
          outId,
          outLabel: outPlayer ? `#${outPlayer.number} ${outPlayer.name}` : outId,
          outRole,
          inId,
          inLabel: inPlayer ? `#${inPlayer.number} ${inPlayer.name}` : inId,
          inRole
        });
      }
    });

    return groups;
  }, [rotationSchedule, activeFieldPlayers, periodDuration]);

  // Copy plan summary to clipboard
  const handleCopyPlan = () => {
    let text = `📋 PLAN DE ROTACIÓN DE LOS 4 JUGADORES DE CAMPO\n`;
    text += `Equipo: ${myTeam?.name || 'Mi Equipo'}\n`;
    if (goalkeepers.length > 0) {
      text += `🧤 Portería Fija: ${goalkeepers.map(g => `#${g.number} ${g.name}`).join(', ')} (no rotan con pista)\n`;
    }
    text += `🏃 Convocados de campo: ${N} jugadores (4 en pista + ${benchSpots} en banquillo)\n`;
    text += `Duración: ${totalMatchTime} min (${periods} partes de ${periodDuration} min)\n\n`;
    text += `--- CONFIGURACIÓN DE LAS 3 VARIABLES ---\n`;
    text += `1️⃣ Frecuencia de cambio (reloj): Cada ${formatMinutes(changeInterval)} (mínimo 3:00)\n`;
    text += `2️⃣ Entradas por parte: ${entriesPerPeriod} por parte (${totalEntries} en total)\n`;
    text += `3️⃣ Método unificado: Cambios de ${X} jugador${X > 1 ? 'es' : ''} a la vez\n\n`;
    text += `--- INFORMACIÓN RESULTANTE ---\n`;
    text += `⏱️ Tiempo en pista por entrada: ${formatMinutes(timeOnPitchPerEntry)} (${timeOnPitchPerEntry.toFixed(2)} min)\n`;
    text += `⚖️ Tiempo por parte por jugador: ${formatMinutes(timePerPlayerPerPeriod)} (${formatMinutes(totalTimePerPlayer)} total, ${playingPercentage.toFixed(1)}% del partido)\n`;
    text += `🛡️ Táctica 1-2-1: ${tacticalSummary.official} turnos 100% oficiales${tacticalSummary.alternative > 0 ? `, ${tacticalSummary.alternative} con posición alternativa` : ''}\n\n`;
    text += `--- TIEMPO POR JUGADOR DE CAMPO (${N} CONVOCADOS) ---\n`;
    activeFieldPlayers.forEach(p => {
      const pos = POSITION_LABELS[p.position || ''] || p.position || 'Libre';
      const sec = p.secondaryPosition ? ` (Alt: ${POSITION_LABELS[p.secondaryPosition] || p.secondaryPosition})` : '';
      text += `#${p.number} ${p.name} [${pos}${sec}]: ${formatMinutes(timePerPlayerPerPeriod)} por parte (${formatMinutes(totalTimePerPlayer)} total) • ${entriesPerPeriod} entradas/parte\n`;
    });

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).catch(err => console.error("Clipboard copy failed:", err));
    }
    setCopiedGuide(true);
    setTimeout(() => setCopiedGuide(false), 2500);
  };

  // Export clean printable PDF in A4 Landscape (White Background)
  const exportToPDF = () => {
    try {
      // Create landscape A4 document (297 x 210 mm)
      const doc = new jsPDF({
        orientation: 'landscape',
        unit: 'mm',
        format: 'a4'
      });

      const pageWidth = doc.internal.pageSize.getWidth();
      const pageHeight = doc.internal.pageSize.getHeight();

      // Printable Pure White Background
      doc.setFillColor(255, 255, 255);
      doc.rect(0, 0, pageWidth, pageHeight, 'F');

      // Title & Match Meta Header
      doc.setFontSize(14);
      doc.setTextColor(15, 23, 42); // slate-900
      doc.setFont('helvetica', 'bold');
      doc.text(
        `PLAN DE ROTACIÓN Y MATRIZ DE PISTA — 4 JUGADORES EN PISTA`,
        14,
        13
      );

      doc.setFontSize(8.5);
      doc.setTextColor(71, 85, 105); // slate-600
      doc.setFont('helvetica', 'normal');
      const rivalTeamId = match ? (match.isMyTeamLocal !== false ? match.teamBId : match.teamAId) : null;
      const rivalTeam = teams.find(t => t.id === rivalTeamId);
      const matchLabel = rivalTeam ? `Partido vs ${rivalTeam.name}` : 'Partido';
      const gkText = goalkeepers.length > 0 ? ` • 🧤 Portero(s) fijo(s): ${goalkeepers.map(g => `#${g.number} ${g.name}`).join(', ')}` : '';
      doc.text(
        `${myTeam?.name || 'Mi Equipo'} • ${matchLabel} • ${N} Jugadores de Campo (${benchSpots} en Banquillo)${gkText} • ${periods} partes de ${periodDuration} min (${totalMatchTime} min totales)`,
        14,
        18.5
      );

      // Summary Info Box (Clean white card with subtle border)
      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(203, 213, 225);
      doc.setLineWidth(0.3);
      doc.roundedRect(14, 21, pageWidth - 28, 16, 2, 2, 'FD');

      doc.setFontSize(8);
      doc.setTextColor(30, 41, 59); // slate-800
      doc.setFont('helvetica', 'bold');

      // Col 1: Config
      doc.text(`1. Frecuencia de cambio:`, 18, 25.5);
      doc.setFont('helvetica', 'normal');
      doc.text(`Cada ${formatMinutes(changeInterval)} en cronómetro`, 56, 25.5);

      doc.setFont('helvetica', 'bold');
      doc.text(`2. Método de rotación:`, 18, 29.8);
      doc.setFont('helvetica', 'normal');
      doc.text(`Cambios de ${X} jugador${X > 1 ? 'es' : ''} a la vez`, 56, 29.8);

      doc.setFont('helvetica', 'bold');
      doc.text(`3. Entradas al partido:`, 18, 34);
      doc.setFont('helvetica', 'normal');
      doc.text(`${entriesPerPeriod} por parte (${totalEntries} stints en total)`, 56, 34);

      // Col 2: Times
      doc.setFont('helvetica', 'bold');
      doc.text(`Tiempo por entrada continua:`, 114, 25.5);
      doc.setFont('helvetica', 'normal');
      doc.text(`${formatMinutes(timeOnPitchPerEntry)} (~${timeOnPitchPerEntry.toFixed(1)} min)`, 164, 25.5);

      doc.setFont('helvetica', 'bold');
      doc.text(`Tiempo por parte/jugador:`, 114, 29.8);
      doc.setFont('helvetica', 'normal');
      doc.text(`${formatMinutes(timePerPlayerPerPeriod)} (${formatMinutes(totalTimePerPlayer)} total, ${playingPercentage.toFixed(1)}%)`, 166, 29.8);

      doc.setFont('helvetica', 'bold');
      doc.text(`Equidad de minutos:`, 114, 34);
      doc.setFont('helvetica', 'normal');
      doc.text(`100% Equitativo entre los ${N} convocados`, 164, 34);

      // Col 3: Tactical
      doc.setFont('helvetica', 'bold');
      doc.text(`Cumplimiento Táctico 1-2-1:`, 212, 25.5);
      doc.setFont('helvetica', 'normal');
      doc.text(`${tacticalSummary.official} turnos 100% oficiales (Cie/Ala/Piv)`, 212, 29.8);
      if (tacticalSummary.alternative > 0) {
        doc.text(`${tacticalSummary.alternative} turnos con posición alternativa`, 212, 34);
      } else {
        doc.text(`0 turnos improvisados`, 212, 34);
      }

      // Matrix Table Columns
      const tableHeaders = [
        '#',
        'Jugador',
        'Posición',
        '⚡',
        ...rotationSchedule.map(step => `${formatMinutes(step.timeStart)}\n(${step.formationQuality === 'OFFICIAL' ? '1-2-1' : step.formationQuality === 'ALTERNATIVE' ? 'Alt' : '*'})`),
        'Min/Parte',
        'Entradas'
      ];

      // Matrix Table Rows
      const tableBody = activeFieldPlayers.map(p => {
        const stats = playerMinutesSummary[p.id] || { minutes: totalTimePerPlayer, shiftsCount: totalEntries };
        const primaryLabel = POSITION_LABELS[p.position || ''] || p.position || 'Libre';
        const secondaryLabel = p.secondaryPosition ? ` (+${POSITION_LABELS[p.secondaryPosition] || p.secondaryPosition})` : '';

        const row = [
          `#${p.number}`,
          p.name,
          `${primaryLabel}${secondaryLabel}`,
          `${getEffectiveStrength(p.id)}`,
          ...rotationSchedule.map(step => {
            const isOnPitch = step.onPitch.includes(p.id);
            if (!isOnPitch) return '—';
            const roleInfo = step.roleAssignments?.[p.id];
            const activeRole = roleInfo?.role || p.position;
            const roleDisplay = activeRole === 'FIXO' ? 'Cie' : activeRole === 'ALA' ? 'Ala' : activeRole === 'PIVO' ? 'Piv' : (activeRole || 'Lib');
            return roleDisplay;
          }),
          formatMinutes(stats.minutes / periods),
          `${stats.shiftsCount} ent.`
        ];
        return row;
      });

      // Footer row for Pitch Strength
      const footerRow = [
        '⚡',
        'Fuerza en Pista',
        '1-2-1 Media',
        `${averageSquadStrength.toFixed(1)}`,
        ...rotationSchedule.map(step => `${step.pitchStrengthAverage.toFixed(1)}`),
        `${averageSquadStrength.toFixed(1)}`,
        '—'
      ];

      autoTable(doc, {
        startY: 39,
        margin: { left: 14, right: 14 },
        head: [tableHeaders],
        body: [...tableBody, footerRow],
        theme: 'grid',
        styles: {
          fontSize: 7.5,
          cellPadding: 1.5,
          halign: 'center',
          valign: 'middle',
          textColor: [30, 41, 59],
          lineColor: [226, 232, 240],
          lineWidth: 0.2
        },
        headStyles: {
          fillColor: [241, 245, 249],
          textColor: [15, 23, 42],
          fontStyle: 'bold',
          fontSize: 7,
          halign: 'center'
        },
        columnStyles: {
          0: { cellWidth: 10, halign: 'center', fontStyle: 'bold' },
          1: { cellWidth: 32, halign: 'left', fontStyle: 'bold' },
          2: { cellWidth: 26, halign: 'left', fontSize: 6.5 },
          3: { cellWidth: 8, halign: 'center', fontStyle: 'bold' }
        },
        didParseCell: (data) => {
          const { row, column, cell, section } = data;
          if (section === 'head') {
            cell.styles.fillColor = [241, 245, 249];
            cell.styles.textColor = [15, 23, 42];
            return;
          }
          if (section === 'body') {
            const isFooter = row.index === tableBody.length;
            if (isFooter) {
              cell.styles.fillColor = [254, 243, 199]; // amber-100
              cell.styles.textColor = [180, 83, 9]; // amber-700
              cell.styles.fontStyle = 'bold';
              return;
            }

            // Is a timeline step cell
            const stepColIndex = column.index - 4;
            if (stepColIndex >= 0 && stepColIndex < rotationSchedule.length) {
              const step = rotationSchedule[stepColIndex];
              const player = activeFieldPlayers[row.index];
              if (player) {
                const isOnPitch = step.onPitch.includes(player.id);
                const roleInfo = step.roleAssignments?.[player.id];
                const activeRole = roleInfo?.role || player.position;
                const isUnnatural = roleInfo?.matchType === 'UNNATURAL';
                const isAlt = !isUnnatural && (Boolean(roleInfo?.isSecondary) || (activeRole !== normalizePlayerPosition(player.position)));

                if (isOnPitch) {
                  if (isUnnatural) {
                    // Soft amber warning when forced outside player's official/alternative positions
                    cell.styles.fillColor = [254, 243, 199]; // amber-100
                    cell.styles.textColor = [180, 83, 9]; // amber-700
                    cell.styles.fontStyle = 'bold';
                  } else if (isAlt) {
                    // Soft blue for alternative position
                    cell.styles.fillColor = [219, 234, 254]; // blue-100
                    cell.styles.textColor = [29, 78, 216]; // blue-700
                    cell.styles.fontStyle = 'bold';
                  } else {
                    // Soft green for official position
                    cell.styles.fillColor = [220, 252, 231]; // emerald-100
                    cell.styles.textColor = [21, 128, 61]; // emerald-700
                    cell.styles.fontStyle = 'bold';
                  }
                } else {
                  // White background, light gray dash for bench
                  cell.styles.fillColor = [255, 255, 255];
                  cell.styles.textColor = [156, 163, 175]; // zinc-400
                  cell.styles.fontStyle = 'normal';
                }
              }
            } else if (column.index >= tableHeaders.length - 2) {
              // Total time and entries columns
              cell.styles.fillColor = [248, 250, 252];
              cell.styles.textColor = [15, 23, 42];
              cell.styles.fontStyle = 'bold';
            }
          }
        }
      });

      // Legend & Notes at Bottom
      const finalY = (doc as any).lastAutoTable?.finalY || 180;
      doc.setFontSize(7.5);
      doc.setTextColor(71, 85, 105);

      // Legend markers
      doc.setFillColor(220, 252, 231);
      doc.rect(14, finalY + 4, 4, 3, 'F');
      doc.setTextColor(21, 128, 61);
      doc.setFont('helvetica', 'bold');
      doc.text('Posición Oficial (Cie / Ala / Piv)', 20, finalY + 6.5);

      doc.setFillColor(219, 234, 254);
      doc.rect(68, finalY + 4, 4, 3, 'F');
      doc.setTextColor(29, 78, 216);
      doc.setFont('helvetica', 'bold');
      doc.text('Posición Alternativa', 74, finalY + 6.5);

      doc.setFillColor(254, 243, 199);
      doc.rect(108, finalY + 4, 4, 3, 'F');
      doc.setTextColor(180, 83, 9);
      doc.setFont('helvetica', 'bold');
      doc.text('Fuera de posición', 114, finalY + 6.5);

      doc.setTextColor(148, 163, 184);
      doc.setFont('helvetica', 'normal');
      doc.text('— : Banquillo', 146, finalY + 6.5);

      doc.setTextColor(100, 116, 139);
      doc.text(
        'A4 Horizontal optimizado para impresión.',
        175,
        finalY + 6.5
      );

      const teamNameClean = (myTeam?.name || 'Equipo').replace(/[^a-zA-Z0-9_-]/g, '_');
      doc.save(`Matriz_Rotacion_${teamNameClean}_A4_Horizontal.pdf`);
    } catch (err) {
      console.error('Error generating PDF:', err);
    }
  };

  // Copiar informe sencillo de cambios: incluye los iniciales que entran primero y el orden min - jugador entra - cambiar por - jugador sale
  const handleCopyChanges = () => {
    let text = `📋 INFORME DE CAMBIOS — ${myTeam?.name || 'Mi Equipo'}\n`;
    if (goalkeepers.length > 0) {
      text += `🧤 Portero(s): ${goalkeepers.map(g => `#${g.number} ${g.name}`).join(', ')}\n`;
    }
    text += `⚙️ Intervalo: ${formatMinutes(changeInterval)} | Cambios: ${autoAdjustSwapCount ? `Automático (base ${X})` : `Fijo de ${X}`} | Rueda secuencial\n\n`;

    changeLogByPeriod.forEach(group => {
      text += `=== ${group.periodNumber}ª PARTE ===\n`;
      group.starters.forEach(s => {
        text += `${group.startTimeFormatted} - ${s.label} (${s.role}) - entra inicial\n`;
      });
      if (group.swaps.length === 0) {
        text += `Sin cambios en esta parte.\n`;
      } else {
        group.swaps.forEach(sw => {
          text += `${sw.timeFormatted} - ${sw.inLabel} (${sw.inRole}) - cambiar por - ${sw.outLabel} (${sw.outRole})\n`;
        });
      }
      text += `\n`;
    });

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).catch(err => console.error('Clipboard copy failed:', err));
    }
    setCopiedChanges(true);
    setTimeout(() => setCopiedChanges(false), 2500);
  };

  // Exportar PDF sencillo A4 Vertical de cambios (fondo blanco, primero quien entra y a la derecha quien sale)
  const exportChangesPDF = () => {
    try {
      const doc = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4'
      });

      const pageWidth = doc.internal.pageSize.getWidth();
      const pageHeight = doc.internal.pageSize.getHeight();
      doc.setFillColor(255, 255, 255);
      doc.rect(0, 0, pageWidth, pageHeight, 'F');

      doc.setFontSize(14);
      doc.setTextColor(15, 23, 42);
      doc.setFont('helvetica', 'bold');
      doc.text('INFORME DE CAMBIOS (MATRIZ DE PISTA)', 14, 15);

      doc.setFontSize(9);
      doc.setTextColor(71, 85, 105);
      doc.setFont('helvetica', 'normal');
      const rivalTeamId = match ? (match.isMyTeamLocal !== false ? match.teamBId : match.teamAId) : null;
      const rivalTeam = teams.find(t => t.id === rivalTeamId);
      const gkText = goalkeepers.length > 0 ? ` • Portero(s): ${goalkeepers.map(g => `#${g.number} ${g.name}`).join(', ')}` : '';
      doc.text(
        `${myTeam?.name || 'Mi Equipo'}${rivalTeam ? ` vs ${rivalTeam.name}` : ''} • ${N} jugadores de campo${gkText}`,
        14,
        21
      );
      doc.text(
        `Intervalo: ${formatMinutes(changeInterval)} • Modo: ${autoAdjustSwapCount ? `Automático (base ${X})` : `Fijo de ${X} jugadores`} • Rueda secuencial • ${periods} partes de ${periodDuration} min`,
        14,
        26
      );

      let cursorY = 32;

      changeLogByPeriod.forEach(group => {
        if (cursorY > pageHeight - 45) {
          doc.addPage();
          cursorY = 16;
        }

        doc.setFontSize(11);
        doc.setTextColor(15, 23, 42);
        doc.setFont('helvetica', 'bold');
        doc.text(`${group.periodNumber}ª PARTE`, 14, cursorY);

        const starterRows = group.starters.map(s => [
          group.startTimeFormatted,
          `${s.label} (${s.role})`,
          'entra inicial',
          '—'
        ]);

        const swapRows = group.swaps.map(sw => [
          sw.timeFormatted,
          `${sw.inLabel} (${sw.inRole})`,
          'cambiar por',
          `${sw.outLabel} (${sw.outRole})`
        ]);

        const bodyRows = [...starterRows, ...(swapRows.length > 0 ? swapRows : [['—', 'Sin más cambios', '', '']])];

        autoTable(doc, {
          startY: cursorY + 3,
          margin: { left: 14, right: 14 },
          head: [['MIN', 'JUGADOR ENTRA', '', 'JUGADOR SALE']],
          body: bodyRows,
          theme: 'grid',
          styles: {
            fontSize: 9.5,
            cellPadding: 3,
            valign: 'middle',
            textColor: [15, 23, 42],
            lineColor: [203, 213, 225],
            lineWidth: 0.25
          },
          headStyles: {
            fillColor: [241, 245, 249],
            textColor: [15, 23, 42],
            fontStyle: 'bold',
            fontSize: 8.5,
            halign: 'center'
          },
          columnStyles: {
            0: { cellWidth: 20, halign: 'center', fontStyle: 'bold' },
            1: { cellWidth: 66, halign: 'left', textColor: [21, 128, 61], fontStyle: 'bold' },
            2: { cellWidth: 30, halign: 'center', textColor: [100, 116, 139], fontSize: 8 },
            3: { cellWidth: 66, halign: 'left', textColor: [185, 28, 28], fontStyle: 'bold' }
          },
          didParseCell: (data) => {
            if (data.section === 'body' && data.row.index < starterRows.length) {
              data.cell.styles.fillColor = [240, 253, 244]; // emerald-50 highlight for initial entrants
              if (data.column.index === 3) {
                data.cell.styles.textColor = [148, 163, 184];
                data.cell.styles.halign = 'center';
              }
            }
          }
        });

        cursorY = ((doc as any).lastAutoTable?.finalY || cursorY + 25) + 10;
      });

      const teamNameClean = (myTeam?.name || 'Equipo').replace(/[^a-zA-Z0-9_-]/g, '_');
      doc.save(`Informe_Cambios_${teamNameClean}_A4.pdf`);
    } catch (err) {
      console.error('Error generating changes PDF:', err);
    }
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-[800] bg-zinc-950 flex flex-col w-full h-full overflow-hidden text-white font-sans animate-fade-in"
      >
        {/* Header */}
        <div className="flex justify-between items-center px-4 py-3 sm:px-6 sm:py-4 bg-zinc-900 border-b border-white/10 shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2 sm:p-2.5 bg-emerald-500/15 border border-emerald-500/30 rounded-xl sm:rounded-2xl text-emerald-400">
              <Calculator className="w-5 h-5 sm:w-6 sm:h-6" />
            </div>
            <div>
              <h2 className="text-base sm:text-xl md:text-2xl font-black text-white tracking-tight">
                Calculadora de Rotación y Cambios
              </h2>
              <p className="text-[10px] sm:text-xs text-zinc-400 mt-0.5">
                Plan simplificado • 3 variables configurables • Tiempo 100% equitativo
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {onSaveScheduledRotation && (
              <button
                type="button"
                onClick={handleUseInLive}
                disabled={N < 4 || rotationSchedule.length === 0}
                title="Guardar este plan y los 5 iniciales (1 POR + 4 campo) para Auto Cambios en En Vivo"
                className="p-1.5 sm:px-3 sm:py-2 bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-black rounded-lg sm:rounded-xl transition-all cursor-pointer flex items-center gap-1.5 text-[10px] sm:text-xs font-black uppercase tracking-wider shadow-md shadow-emerald-500/20"
              >
                <CheckCircle2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                <span className="hidden sm:inline">{match?.scheduledRotation ? 'Actualizar En Vivo' : 'Usar en En Vivo'}</span>
              </button>
            )}
            <button
              onClick={handleCopyPlan}
              title="Copiar resumen del plan"
              className="p-1.5 sm:p-2 hover:bg-zinc-800 bg-zinc-800/80 border border-white/10 text-zinc-300 hover:text-white rounded-lg sm:rounded-xl transition-all cursor-pointer flex items-center gap-1.5 text-[10px] sm:text-xs font-bold"
            >
              {copiedGuide ? <Check className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-emerald-400" /> : <Copy className="w-3.5 h-3.5 sm:w-4 sm:h-4" />}
              <span className="hidden sm:inline">{copiedGuide ? 'Copiado' : 'Copiar Plan'}</span>
            </button>
            <button
              onClick={exportToPDF}
              title="Descargar PDF imprimible"
              className="p-1.5 sm:p-2 hover:bg-emerald-500/20 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 rounded-lg sm:rounded-xl transition-all cursor-pointer flex items-center gap-1.5 text-[10px] sm:text-xs font-bold"
            >
              <FileDown className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              <span className="hidden sm:inline">PDF</span>
            </button>
            <button
              onClick={onClose}
              className="p-1.5 sm:p-2 hover:bg-white/10 rounded-lg sm:rounded-xl transition-colors cursor-pointer text-zinc-400 hover:text-white"
            >
              <CloseIcon className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6 custom-scrollbar bg-zinc-950">
          {/* 1. INFORMACIÓN DE CONVOCADOS REALES */}
          <div className="bg-zinc-800/40 rounded-2xl border border-white/10 p-4 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <UserCheck className="w-4 h-4 text-emerald-400" />
                <span className="text-xs font-black text-white uppercase tracking-wider">
                  Jugadores de Campo en Rotación: {N} Jugadores
                </span>
                <span className="text-[11px] text-zinc-400">
                  (Exactamente 4 en pista + {benchSpots} en banquillo)
                </span>
              </div>

              <div className="flex items-center gap-2.5 flex-wrap">
                {goalkeepers.length > 0 && (
                  <span className="text-[11px] text-amber-300 bg-amber-500/10 border border-amber-500/30 px-2.5 py-1 rounded-lg flex items-center gap-1.5 font-bold">
                    <Shield className="w-3.5 h-3.5 text-amber-400" />
                    {goalkeepers.length} portero{goalkeepers.length > 1 ? 's' : ''} fijo{goalkeepers.length > 1 ? 's' : ''} (no rotan)
                  </span>
                )}
                <button
                  onClick={() => setIsConvocadosExpanded(!isConvocadosExpanded)}
                  className="text-[11px] font-bold text-emerald-400 hover:text-emerald-300 flex items-center gap-1 cursor-pointer bg-emerald-500/10 hover:bg-emerald-500/20 px-2.5 py-1 rounded-lg border border-emerald-500/20"
                >
                  <span>{isConvocadosExpanded ? 'Ocultar ajustes' : 'Modificar plantilla / Porteros'}</span>
                  {isConvocadosExpanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                </button>
              </div>
            </div>

            {/* Tarjeta de Porteros Fijos (no participan en la rotación de los 4 de campo) */}
            {goalkeepers.length > 0 && (
              <div className="p-3 bg-amber-500/10 border border-amber-500/25 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2.5">
                  <span className="text-base">🧤</span>
                  <div>
                    <span className="font-black text-amber-300 uppercase tracking-wide text-[11px]">
                      Portería Fija:
                    </span>{' '}
                    <span className="text-zinc-200 font-bold">
                      {goalkeepers.map(g => `#${g.number} ${g.name}`).join(', ')}
                    </span>
                    <span className="text-zinc-400 text-[10px] block sm:inline sm:ml-2">
                      (Los porteros no rotan en la matriz de pista, juegan el partido bajo palos)
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* Equilibrio y Fuerza de Plantilla */}
            <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 bg-amber-500/10 border border-amber-500/20 rounded-xl">
              <div className="flex items-center gap-2">
                <div className="w-6 h-6 rounded-lg bg-amber-500/20 text-amber-400 flex items-center justify-center text-xs font-black">
                  ⚡
                </div>
                <div>
                  <span className="text-xs font-black text-amber-300 uppercase tracking-wider">
                    Fuerza Media de Campo: <span className="font-mono font-black text-white text-sm">{averageSquadStrength.toFixed(1)}</span> / 10
                  </span>
                  <span className="text-[10px] text-zinc-400 block">
                    El algoritmo equilibra cada cambio para mantener la fuerza de los 4 en pista estable en ~{averageSquadStrength.toFixed(1)}
                  </span>
                </div>
              </div>
            </div>

            {/* Selector de los 5 Iniciales (1 Portero + 4 Campo) por Parte — sin bloqueo por posición */}
            {allPickerConvocados.length >= 4 && (
              <div className="p-3 bg-emerald-500/5 border border-emerald-500/25 rounded-xl space-y-2.5" data-testid="starter-picker-panel">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-black text-emerald-300 uppercase tracking-wider">
                      5 Iniciales ({activePickerPeriod === 1 ? '0:00' : `${activePickerPeriod}ª Parte`})
                    </span>
                    {periods > 1 && (
                      <div className="inline-flex items-center gap-1 bg-zinc-900/90 p-0.5 rounded-lg border border-white/10">
                        {Array.from({ length: periods }, (_, idx) => idx + 1).map(pNum => {
                          const hasCustom = cleanForcedPeriodStarters[pNum]?.length === 4 || Boolean(cleanForcedPeriodGkIds[pNum]);
                          return (
                            <button
                              key={`starter-period-tab-${pNum}`}
                              type="button"
                              onClick={() => setStarterPickerPeriod(pNum)}
                              className={cn(
                                'px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer',
                                activePickerPeriod === pNum
                                  ? 'bg-emerald-500 text-black'
                                  : hasCustom
                                    ? 'text-emerald-300 hover:bg-white/5'
                                    : 'text-zinc-400 hover:text-white hover:bg-white/5'
                              )}
                            >
                              {pNum}ª P{hasCustom ? ' •' : ''}
                            </button>
                          );
                        })}
                      </div>
                    )}
                    <span className="text-[10px] text-zinc-400">
                      {starterPickerSlot === 'GK'
                        ? 'Pulsa cualquier jugador para asignarlo como PORTERO'
                        : currentPeriodManualIds === null
                          ? activePickerPeriod === 1
                            ? 'Selección automática (1-2-1)'
                            : 'Automático (menos minutos + 1-2-1)'
                          : currentPeriodManualIds.length === 4
                            ? '4 de campo fijados manualmente'
                            : `Elige ${4 - currentPeriodManualIds.length} más (mientras tanto se usa Auto)`}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setForcedPeriodStarters(prev => {
                        const copy = { ...prev };
                        delete copy[activePickerPeriod];
                        return copy;
                      });
                      setForcedPeriodGkIds(prev => {
                        const copy = { ...prev };
                        delete copy[activePickerPeriod];
                        return copy;
                      });
                    }}
                    className={cn(
                      'px-2.5 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider border transition-all cursor-pointer',
                      currentPeriodManualIds === null && !cleanForcedPeriodGkIds[activePickerPeriod]
                        ? 'bg-emerald-500 text-black border-emerald-300'
                        : 'bg-zinc-900 text-zinc-300 border-white/10 hover:text-white hover:bg-zinc-800'
                    )}
                  >
                    Auto (1-2-1)
                  </button>
                </div>

                {/* Slot selector: 1 POR + 4 CAMPO */}
                <div className="flex flex-wrap items-center gap-2">
                  {(() => {
                    const activeGkObj = myConvocados.find(p => p.id === (cleanForcedPeriodGkIds[activePickerPeriod] || effectiveActivePeriodGkId));
                    return (
                      <button
                        type="button"
                        data-testid="calc-slot-gk"
                        onClick={() => setStarterPickerSlot('GK')}
                        className={cn(
                          'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-black transition-all cursor-pointer',
                          starterPickerSlot === 'GK'
                            ? 'bg-amber-500/25 border-amber-400 text-amber-200 ring-2 ring-amber-400/35'
                            : activeGkObj
                              ? 'bg-amber-500/10 border-amber-500/35 text-amber-300 hover:bg-amber-500/20'
                              : 'bg-zinc-900 border-dashed border-amber-500/40 text-amber-300/80 hover:bg-zinc-800'
                        )}
                      >
                        <Shield className="w-3 h-3 shrink-0" />
                        <span className="uppercase text-[9px] tracking-wider">POR</span>
                        <span className="text-white font-bold truncate max-w-[110px]">
                          {activeGkObj ? `#${activeGkObj.number} ${activeGkObj.name.split(' ')[0]}` : 'Elegir'}
                        </span>
                      </button>
                    );
                  })()}
                  <button
                    type="button"
                    data-testid="calc-slot-field"
                    onClick={() => setStarterPickerSlot('FIELD')}
                    className={cn(
                      'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-black transition-all cursor-pointer',
                      starterPickerSlot === 'FIELD'
                        ? 'bg-emerald-500/25 border-emerald-400 text-emerald-200 ring-2 ring-emerald-400/35'
                        : 'bg-emerald-500/10 border-emerald-500/35 text-emerald-300 hover:bg-emerald-500/20'
                    )}
                  >
                    <Users className="w-3 h-3 shrink-0" />
                    <span className="uppercase text-[9px] tracking-wider">Campo</span>
                    <span className="font-mono text-white">
                      {currentPeriodManualIds !== null ? currentPeriodManualIds.length : effectiveActivePeriodStarterIds.length}/4
                    </span>
                  </button>
                </div>

                {/* Unified player list: zero position lockout */}
                <div className="flex flex-wrap gap-1.5">
                  {allPickerConvocados.map(p => {
                    const activeGkId = cleanForcedPeriodGkIds[activePickerPeriod] || effectiveActivePeriodGkId || '';
                    const isSelectedGk = activeGkId === p.id;
                    const isManualMode = currentPeriodManualIds !== null;
                    const isSelectedField = !isSelectedGk && (isManualMode
                      ? currentPeriodManualIds.includes(p.id)
                      : effectiveActivePeriodStarterIds.includes(p.id));
                    const isDisabled = starterPickerSlot === 'FIELD' && isManualMode && !isSelectedField && !isSelectedGk && currentPeriodManualIds.length >= 4;
                    const normPos = normalizePlayerPosition(p.position);
                    const hasAltGk = normPos !== 'GK' && Boolean(p.secondaryPosition && normalizePlayerPosition(p.secondaryPosition) === 'GK');
                    const posLabel = normPos === 'GK' ? 'POR' : normPos === 'FIXO' ? 'CIE' : normPos === 'ALA' ? 'ALA' : normPos === 'PIVO' ? 'PIV' : 'LIB';

                    return (
                      <button
                        key={`starter-pick-${activePickerPeriod}-${p.id}`}
                        type="button"
                        disabled={isDisabled}
                        onClick={() => handleToggleForcedStarter(p.id)}
                        data-starter-id={p.id}
                        data-assigned-role={isSelectedGk ? 'GK' : isSelectedField ? 'FIELD' : 'NONE'}
                        aria-pressed={isSelectedGk || isSelectedField}
                        className={cn(
                          'inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs font-bold transition-all cursor-pointer',
                          isSelectedGk
                            ? 'bg-amber-400 text-black border-amber-300 shadow-sm shadow-amber-500/20'
                            : isSelectedField
                              ? isManualMode
                                ? 'bg-emerald-500 text-black border-emerald-300 shadow-sm shadow-emerald-500/20'
                                : 'bg-emerald-500/20 text-emerald-200 border-emerald-500/40'
                              : 'bg-zinc-900/80 text-zinc-400 border-white/10 hover:text-white hover:bg-zinc-800',
                          isDisabled && 'opacity-35 cursor-not-allowed'
                        )}
                      >
                        {isSelectedGk && <Shield className="w-3 h-3 shrink-0 fill-current" />}
                        <span className={cn('font-black', (isSelectedGk || (isSelectedField && isManualMode)) ? 'text-black' : posLabel === 'POR' ? 'text-amber-400' : 'text-emerald-400')}>
                          #{p.number}
                        </span>
                        <span className="truncate max-w-[90px]">{p.name}</span>
                        <span className={cn('text-[9px] font-black uppercase opacity-80')}>
                          {posLabel}{hasAltGk ? '/POR' : ''}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Lista de dorsales, nombres y fuerza interactiva */}
            <div className="flex flex-wrap gap-1.5 pt-1">
              {activeFieldPlayers.map(p => {
                const pStrength = getEffectiveStrength(p.id);
                return (
                  <div
                    key={p.id}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-zinc-900/90 border border-white/5 rounded-xl text-xs font-bold text-zinc-200"
                  >
                    <span className="text-emerald-400 font-black">#{p.number}</span>
                    <span className="truncate max-w-[90px]">{p.name}</span>
                    <span
                      className={cn(
                        "text-[8px] font-black uppercase px-1 py-0.5 rounded",
                        p.position === 'FIXO'
                          ? "bg-blue-500/20 text-blue-300 border border-blue-500/30"
                          : p.position === 'ALA'
                            ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                            : p.position === 'PIVO'
                              ? "bg-amber-500/20 text-amber-300 border border-amber-500/30"
                              : "bg-zinc-800 text-zinc-400 border border-white/5"
                      )}
                      title={p.position === 'FIXO' ? 'Cierre' : p.position === 'ALA' ? 'Ala' : p.position === 'PIVO' ? 'Pívot' : p.position}
                    >
                      {p.position === 'FIXO' ? 'CIE' : p.position === 'ALA' ? 'ALA' : p.position === 'PIVO' ? 'PIV' : (p.position || 'LIB')}
                    </span>
                    {p.secondaryPosition && (
                      <span
                        className="text-[7px] font-black uppercase px-1 py-0.5 rounded bg-blue-500/20 text-blue-300 border border-blue-500/30"
                        title={`Posición Alternativa: ${POSITION_LABELS[p.secondaryPosition] || p.secondaryPosition}`}
                      >
                        +{p.secondaryPosition === 'FIXO' ? 'CIE' : p.secondaryPosition === 'ALA' ? 'ALA' : p.secondaryPosition === 'PIVO' ? 'PIV' : p.secondaryPosition}
                      </span>
                    )}
                    <div className="flex items-center gap-1 bg-black/40 px-1.5 py-0.5 rounded-md border border-amber-500/20 text-[11px] font-black">
                      <span className="text-amber-400">⚡</span>
                      <span className="font-mono text-amber-300 min-w-[12px] text-center">
                        {pStrength}
                      </span>
                      {onUpdatePlayerStrength && (
                        <div className="flex items-center gap-0.5 ml-0.5">
                          <button
                            type="button"
                            disabled={pStrength <= 0}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleAdjustPlayerStrength(p.id, -1);
                            }}
                            className="w-4 h-4 rounded bg-zinc-800 hover:bg-zinc-700 disabled:opacity-30 text-zinc-300 hover:text-white flex items-center justify-center text-[10px] cursor-pointer"
                            title="Bajar fuerza (-1)"
                          >
                            -
                          </button>
                          <button
                            type="button"
                            disabled={pStrength >= 10}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleAdjustPlayerStrength(p.id, 1);
                            }}
                            className="w-4 h-4 rounded bg-zinc-800 hover:bg-zinc-700 disabled:opacity-30 text-zinc-300 hover:text-white flex items-center justify-center text-[10px] cursor-pointer"
                            title="Subir fuerza (+1)"
                          >
                            +
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desplegable para excluir jugadores puntuales o modificar asignación de porteros */}
            {isConvocadosExpanded && (
              <div className="pt-3 border-t border-white/5 space-y-4">
                {/* Sección Porteros Fijos */}
                <div className="space-y-2">
                  <span className="text-[10px] font-black text-amber-400 uppercase tracking-wider block">
                    🧤 Porteros Fijos (No participan en la rotación de pista de 4 jugadores):
                  </span>
                  {goalkeepers.length === 0 ? (
                    <p className="text-[11px] text-zinc-500 italic">No hay porteros asignados. Puedes pasar cualquier jugador a portero a continuación.</p>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                      {goalkeepers.map(g => (
                        <div key={g.id} className="flex items-center justify-between p-2 rounded-xl bg-amber-500/15 border border-amber-500/30 text-xs font-bold">
                          <div className="flex items-center gap-2 truncate">
                            <span className="w-5 h-5 rounded-md bg-amber-500/30 text-amber-300 flex items-center justify-center text-[10px] font-black shrink-0">
                              {g.number}
                            </span>
                            <span className="truncate text-amber-200">{g.name}</span>
                          </div>
                          <button
                            onClick={() => handleTogglePlayerGoalkeeper(g.id, false)}
                            className="text-[9px] px-2 py-1 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white border border-white/10 shrink-0 cursor-pointer"
                            title="Mover a la rotación de pista de 4 jugadores"
                          >
                            Mover a Pista
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Sección Jugadores de Campo */}
                <div className="space-y-2">
                  <span className="text-[10px] font-black text-emerald-400 uppercase tracking-wider block">
                    🏃 Jugadores de Campo en Rotación (Pulsa para incluir/excluir de la rotación de los 4 en pista):
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                    {allFieldConvocados.map(p => {
                      const isExcluded = excludedPlayerIds.has(p.id);
                      return (
                        <div
                          key={p.id}
                          className={cn(
                            "flex items-center justify-between p-2 rounded-xl border text-xs font-bold transition-all",
                            !isExcluded
                              ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-300"
                              : "bg-zinc-900/60 border-white/5 text-zinc-500 opacity-60"
                          )}
                        >
                          <button
                            onClick={() => togglePlayerInclusion(p.id)}
                            className="flex items-center gap-2 truncate text-left cursor-pointer flex-1"
                            title={isExcluded ? "Incluir en rotación" : "Excluir de rotación"}
                          >
                            <span className="w-5 h-5 rounded-md bg-black/40 flex items-center justify-center text-[10px] font-black shrink-0">
                              {p.number}
                            </span>
                            <span className={cn("truncate", isExcluded && "line-through")}>{p.name}</span>
                          </button>
                          <button
                            onClick={() => handleTogglePlayerGoalkeeper(p.id, true)}
                            className="text-[9px] px-1.5 py-0.5 rounded bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/30 shrink-0 ml-1 cursor-pointer"
                            title="Marcar como Portero Fijo (no rotará en la matriz de pista)"
                          >
                            🧤 A Portero
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>

            {/* 2. PANEL DE LAS 3 VARIABLES DE CONFIGURACIÓN */}
            <div className="bg-zinc-800/60 rounded-2xl border border-white/10 p-5 space-y-5">
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <div>
                  <h3 className="text-sm font-black text-white uppercase tracking-wider flex items-center gap-2">
                    <Sliders className="w-4 h-4 text-emerald-400" />
                    Configuración de Rotación (3 Variables)
                  </h3>
                  <p className="text-xs text-zinc-400 mt-0.5">
                    Ajusta la frecuencia, las entradas por parte y el método unificado para el partido
                  </p>
                </div>
              </div>

              {/* VARIABLE 1: Frecuencia de cambio en el cronómetro (mínimo 3:00, incrementos de 30s) */}
              <div className="space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5">
                  <div>
                    <label className="text-xs font-black text-white uppercase tracking-wider flex items-center gap-2">
                      <Clock className="w-4 h-4 text-emerald-400" />
                      1. Frecuencia de Cambio (Cronómetro)
                    </label>
                    <p className="text-[11px] text-zinc-400 mt-0.5">
                      Frecuencia mínima 3:00 con incrementos de 30 seg en el cronómetro
                    </p>
                  </div>

                  {/* Control paso a paso de 30 segundos */}
                  <div className="flex items-center gap-1.5 bg-zinc-900/90 border border-white/10 rounded-xl p-1 shrink-0">
                    <button
                      type="button"
                      disabled={changeInterval <= minChangeInterval + 0.01}
                      onClick={() => handleSelectInterval(Math.max(minChangeInterval, Math.round((changeInterval - 0.5) * 10) / 10))}
                      className={cn(
                        "w-8 h-8 rounded-lg flex items-center justify-center font-bold text-xs transition-colors cursor-pointer",
                        changeInterval <= minChangeInterval + 0.01
                          ? "text-zinc-600 bg-transparent cursor-not-allowed"
                          : "text-zinc-200 hover:text-white bg-zinc-800 hover:bg-zinc-700"
                      )}
                      title="Restar 30 segundos"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>

                    <div className="px-3 py-1 text-center min-w-[75px]">
                      <span className="text-xs font-black text-emerald-400 font-mono">
                        {formatMinutes(changeInterval)}
                      </span>
                      <span className="text-[9px] block text-zinc-400 leading-none">reloj</span>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleSelectInterval(Math.round((changeInterval + 0.5) * 10) / 10)}
                      className="w-8 h-8 rounded-lg flex items-center justify-center font-bold text-xs text-zinc-200 hover:text-white bg-zinc-800 hover:bg-zinc-700 transition-colors cursor-pointer"
                      title="Sumar 30 segundos"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Grid de Propuestas de Cambio (mínimo 3:00, pasos de 30s) */}
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2">
                  {frequencyProposals.map(prop => {
                    const isSelected = Math.abs(changeInterval - prop.interval) < 0.01;

                    return (
                      <button
                        key={prop.interval}
                        type="button"
                        onClick={() => handleSelectInterval(prop.interval)}
                        className={cn(
                          "relative p-2.5 rounded-xl border flex flex-col items-center justify-center transition-all cursor-pointer text-center min-h-[68px]",
                          isSelected
                            ? "bg-emerald-500 text-black border-emerald-400 shadow-lg shadow-emerald-500/20 scale-[1.02] font-black"
                            : "bg-zinc-900/80 hover:bg-zinc-800/90 text-zinc-300 border-white/5 hover:border-white/20"
                        )}
                      >
                        {/* Etiqueta / Recomendado */}
                        {prop.isRecommended && (
                          <span className={cn(
                            "absolute -top-2 px-1.5 py-0.2 rounded-full text-[8px] font-black uppercase tracking-wider shadow-sm",
                            isSelected ? "bg-black text-emerald-400" : "bg-emerald-500 text-black"
                          )}>
                            Ideal
                          </span>
                        )}

                        <div>
                          <span className={cn(
                            "text-lg sm:text-xl font-black font-mono leading-tight block",
                            isSelected ? "text-black" : "text-white"
                          )}>
                            {prop.intervalFormatted}
                          </span>
                          <span className={cn(
                            "text-[9px] uppercase tracking-wider block font-bold mt-0.5",
                            isSelected ? "text-emerald-950" : prop.isExactFit ? "text-emerald-400" : "text-zinc-500"
                          )}>
                            {prop.tag}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* VARIABLE 2: Número (int) de entradas por parte */}
              <div className="pt-4 border-t border-white/5 space-y-2">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5">
                  <div>
                    <label className="text-xs font-black text-white uppercase tracking-wider flex items-center gap-2">
                      <RefreshCw className="w-4 h-4 text-emerald-400" />
                      2. Número de Entradas por Parte (Entero)
                    </label>
                    <p className="text-[11px] text-zinc-400 mt-0.5">
                      Número entero de veces que entra cada jugador a pista (~{calculatedEntriesPerPeriod.toFixed(1)} calculadas a {formatMinutes(changeInterval)})
                    </p>
                  </div>

                  {/* Stepper numérico */}
                  <div className="flex items-center gap-1.5 bg-zinc-900/90 border border-white/10 rounded-xl p-1 shrink-0">
                    <button
                      type="button"
                      disabled={entriesPerPeriod <= 1}
                      onClick={() => handleSelectEntries(Math.max(1, entriesPerPeriod - 1))}
                      className={cn(
                        "w-8 h-8 rounded-lg flex items-center justify-center font-bold text-xs transition-colors cursor-pointer",
                        entriesPerPeriod <= 1
                          ? "text-zinc-600 bg-transparent cursor-not-allowed"
                          : "text-zinc-200 hover:text-white bg-zinc-800 hover:bg-zinc-700"
                      )}
                      title="Restar 1 entrada"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>

                    <div className="px-3 py-1 text-center min-w-[75px]">
                      <span className="text-base font-black text-emerald-400 font-mono">
                        {entriesPerPeriod}
                      </span>
                      <span className="text-[9px] block text-zinc-400 leading-none">
                        {entriesPerPeriod === 1 ? 'entrada' : 'entradas'}
                      </span>
                    </div>

                    <button
                      type="button"
                      disabled={entriesPerPeriod >= 6}
                      onClick={() => handleSelectEntries(Math.min(6, entriesPerPeriod + 1))}
                      className={cn(
                        "w-8 h-8 rounded-lg flex items-center justify-center font-bold text-xs transition-colors cursor-pointer",
                        entriesPerPeriod >= 6
                          ? "text-zinc-600 bg-transparent cursor-not-allowed"
                          : "text-zinc-200 hover:text-white bg-zinc-800 hover:bg-zinc-700"
                      )}
                      title="Sumar 1 entrada"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Botones rápidos de selección entera: 1, 2, 3, 4, 5 */}
                <div className="grid grid-cols-5 gap-2">
                  {[1, 2, 3, 4, 5].map(val => {
                    const isSelected = entriesPerPeriod === val;
                    return (
                      <button
                        key={val}
                        type="button"
                        onClick={() => handleSelectEntries(val)}
                        className={cn(
                          "py-2.5 px-2 rounded-xl border flex flex-col items-center justify-center transition-all cursor-pointer font-bold",
                          isSelected
                            ? "bg-emerald-500 text-black border-emerald-400 shadow-md scale-102"
                            : "bg-zinc-900/80 hover:bg-zinc-800 text-zinc-300 border-white/5 hover:border-white/20"
                        )}
                      >
                        <span className="text-base sm:text-lg font-black leading-none font-mono">
                          {val}
                        </span>
                        <span className={cn("text-[9px] uppercase tracking-wider mt-1 font-bold", isSelected ? "text-emerald-950" : "text-zinc-500")}>
                          {val === 1 ? '1 vez' : `${val} veces`}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* VARIABLE 3: Método unificado para todo el partido (cambios de 1, 2, 3 o 4) */}
              <div className="pt-4 border-t border-white/5 space-y-2">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <label className="text-xs font-black text-white uppercase tracking-wider flex items-center gap-2">
                      <ArrowLeftRight className="w-4 h-4 text-emerald-400" />
                      3. Método de Cambio {autoAdjustSwapCount ? '(Preferencia Base)' : '(Fijo)'}
                    </label>
                    <p className="text-[11px] text-zinc-400 mt-0.5">
                      {autoAdjustSwapCount
                        ? 'En modo automático puede variar el nº de cambios por ventana para respetar 2 bloques seguidos en 3:00/3:30 y cuadrar tiempos.'
                        : 'Número constante de jugadores cambiados en cada sustitución.'}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 self-start sm:self-center">
                    <button
                      type="button"
                      role="switch"
                      aria-checked={autoAdjustSwapCount}
                      aria-label="Ajuste automático del número de cambios"
                      onClick={() => setAutoAdjustSwapCount(prev => !prev)}
                      className={cn(
                        "flex items-center gap-2 px-2.5 py-1.5 rounded-xl border text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer shrink-0",
                        autoAdjustSwapCount
                          ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-300"
                          : "bg-zinc-900 border-white/10 text-zinc-400 hover:text-zinc-200"
                      )}
                    >
                      <span
                        className={cn(
                          "w-7 h-4 rounded-full p-0.5 transition-colors flex items-center",
                          autoAdjustSwapCount ? "bg-emerald-500 justify-end" : "bg-zinc-700 justify-start"
                        )}
                      >
                        <span className="w-3 h-3 rounded-full bg-white shadow-sm block" />
                      </span>
                      <span>Auto</span>
                    </button>
                    <span className="text-xs text-emerald-400 font-bold hidden sm:inline font-mono">
                      Base: {X}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {[1, 2, 3, 4].map(val => {
                    const isAllowed = val <= maxChangeable;
                    const isSelected = X === val;

                    return (
                      <button
                        key={val}
                        disabled={!isAllowed}
                        onClick={() => handleSelectMethod(val)}
                        className={cn(
                          "py-3 px-3 rounded-xl border flex flex-col items-center justify-center transition-all cursor-pointer font-bold",
                          isSelected
                            ? "bg-emerald-500 text-black border-emerald-400 shadow-lg shadow-emerald-500/20 scale-102"
                            : isAllowed
                              ? "bg-zinc-900/80 hover:bg-zinc-800 text-zinc-300 border-white/5 hover:border-white/20"
                              : "bg-zinc-900/30 text-zinc-600 border-transparent cursor-not-allowed opacity-40"
                        )}
                      >
                        <span className="text-base sm:text-lg font-black leading-none">
                          {val} {val === 1 ? 'Jugador' : 'Jugadores'}
                        </span>
                        <span className={cn("text-[9px] uppercase tracking-wider mt-1 font-bold", isSelected ? "text-emerald-950" : "text-zinc-500")}>
                          {val === 1 ? 'Individual' : val === 2 ? 'Por Parejas' : val === 3 ? 'Triple' : 'Cuarteto'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* 3. INFORMACIÓN RESULTANTE */}
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-emerald-400" />
                <h3 className="text-xs font-black text-white uppercase tracking-wider">
                  Información Resultante de la Rotación
                </h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {/* 1. Tiempo en pista por entrada resultante (Informativo, sin redondear) */}
                <div className="bg-emerald-500/10 border-2 border-emerald-500/40 rounded-2xl p-4 relative overflow-hidden shadow-lg shadow-emerald-950/20 sm:col-span-2">
                  <div className="flex justify-between items-start">
                    <div>
                      <span className="text-[10px] font-black text-emerald-400 uppercase tracking-widest block">
                        Tiempo en Pista por Entrada Resultante
                      </span>
                      <span className="text-[10px] text-zinc-400 font-medium">
                        Dato informativo resultante (no es condición)
                      </span>
                    </div>
                    <Clock className="w-4 h-4 text-emerald-400 shrink-0" />
                  </div>
                  <div className="my-2.5 flex items-baseline gap-3 flex-wrap">
                    <span className="text-3xl sm:text-4xl font-black text-white font-mono tracking-tight">
                      {formatMinutes(timeOnPitchPerEntry)}
                    </span>
                    <span className="text-sm font-bold text-emerald-400 font-mono">
                      ({timeOnPitchPerEntry.toFixed(2)} min por entrada)
                    </span>
                  </div>
                  <p className="text-xs text-zinc-300 leading-snug">
                    Con <strong>{entriesPerPeriod} entradas por parte</strong> y tiempo equitativo ({formatMinutes(timePerPlayerPerPeriod)} por parte), cada jugador disputa <strong>{formatMinutes(timeOnPitchPerEntry)}</strong> ({timeOnPitchPerEntry.toFixed(2)} minutos) en cada salida.
                  </p>
                </div>

                {/* 2. Resumen de Entradas */}
                <div className="bg-zinc-800/40 border border-white/10 rounded-2xl p-4 flex flex-col justify-between">
                  <div className="flex justify-between items-start">
                    <span className="text-[10px] font-black text-zinc-400 uppercase tracking-widest">
                      Entradas al Partido
                    </span>
                    <RefreshCw className="w-4 h-4 text-emerald-400" />
                  </div>
                  <div className="my-2">
                    <div className="text-2xl sm:text-3xl font-black text-white font-mono">
                      {entriesPerPeriod} <span className="text-xs font-bold text-emerald-400">/ parte</span>
                    </div>
                    <span className="text-xs text-zinc-400 font-mono">
                      {totalEntries} entradas en total
                    </span>
                  </div>
                  <p className="text-[11px] text-zinc-400 leading-tight">
                    {periods} partes de {periodDuration} min cada una.
                  </p>
                </div>
              </div>

              {/* Resumen de estructura táctica 1-2-1 y minutos equitativos */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div className="p-3 bg-zinc-800/40 border border-white/10 rounded-xl flex items-center justify-between gap-2.5 text-xs">
                  <div className="flex items-center gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span className="text-zinc-300">
                      <strong>Reparto 100% Equitativo:</strong> {formatMinutes(timePerPlayerPerPeriod)} por parte ({formatMinutes(totalTimePerPlayer)} total, {playingPercentage.toFixed(1)}%).
                    </span>
                  </div>
                  <div className="text-zinc-400 text-[10px] shrink-0 font-mono">
                    {N} Jugadores
                  </div>
                </div>

                <div className="p-3 bg-zinc-800/40 border border-white/10 rounded-xl flex items-center justify-between gap-2.5 text-xs">
                  <div className="flex items-center gap-2">
                    <Shield className="w-4 h-4 text-blue-400 shrink-0" />
                    <span className="text-zinc-300">
                      <strong className="text-white">Táctica 1-2-1:</strong> 1 Cierre, 2 Alas y 1 Pívot.
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-[10px] font-black px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30" title="Turnos con 1-2-1 de posiciones oficiales">
                      {tacticalSummary.official} Oficial
                    </span>
                    {tacticalSummary.alternative > 0 && (
                      <span className="text-[10px] font-black px-1.5 py-0.5 rounded bg-blue-500/20 text-blue-300 border border-blue-500/30" title="Turnos con 1-2-1 completado con posición alternativa">
                        {tacticalSummary.alternative} Alternativa
                      </span>
                    )}
                  </div>
                </div>

                <div className="p-3 bg-zinc-800/40 border border-white/10 rounded-xl flex items-center justify-between gap-2.5 text-xs sm:col-span-2">
                  <div className="flex items-center gap-2.5">
                    <Clock className="w-4 h-4 text-amber-400 shrink-0" />
                    <span className="text-zinc-300">
                      <strong className="text-white">Regla de Permanencia:</strong>{' '}
                      {actualRotationMetrics.hasShortBlocksRule
                        ? <>Intervalos de <strong>{formatMinutes(rotationStats.changeInterval)}</strong> agrupados en salidas de <strong>2 bloques seguidos ({formatMinutes(rotationStats.changeInterval * 2)})</strong> siempre que cuadre con los minutos y la táctica 1-2-1.</>
                        : <>Intervalos de <strong>{formatMinutes(rotationStats.changeInterval)}</strong> por turno. El cálculo aprovecha las posiciones alternativas para garantizar que todos los jugadores jueguen minutos homogéneos.</>}
                    </span>
                  </div>
                  <div className="text-amber-400 font-bold text-[10px] shrink-0 font-mono px-2 py-0.5 rounded bg-amber-500/10 border border-amber-500/30">
                    ~{formatMinutes(actualRotationMetrics.avgStintDuration)} / salida
                  </div>
                </div>
              </div>
            </div>

            {/* 4. PESTAÑAS: RESUMEN POR JUGADOR / MATRIZ DE PISTA / INFORME DE CAMBIOS */}
            <div className="flex bg-zinc-800/70 p-1 rounded-2xl border border-white/10 gap-1">
              <button
                onClick={() => setActiveTab('OVERVIEW')}
                className={cn(
                  "flex-1 py-2.5 px-2 rounded-xl text-[11px] sm:text-xs font-black uppercase tracking-wider transition-all cursor-pointer flex items-center justify-center gap-1.5",
                  activeTab === 'OVERVIEW'
                    ? "bg-emerald-500 text-black shadow-md"
                    : "text-zinc-400 hover:text-white hover:bg-white/5"
                )}
              >
                <Sliders className="w-3.5 h-3.5 shrink-0" />
                <span>Resumen</span>
              </button>
              <button
                onClick={() => setActiveTab('SCHEDULE')}
                className={cn(
                  "flex-1 py-2.5 px-2 rounded-xl text-[11px] sm:text-xs font-black uppercase tracking-wider transition-all cursor-pointer flex items-center justify-center gap-1.5",
                  activeTab === 'SCHEDULE'
                    ? "bg-emerald-500 text-black shadow-md"
                    : "text-zinc-400 hover:text-white hover:bg-white/5"
                )}
              >
                <Users className="w-3.5 h-3.5 shrink-0" />
                <span>Matriz de Pista</span>
              </button>
              <button
                onClick={() => setActiveTab('CHANGES')}
                className={cn(
                  "flex-1 py-2.5 px-2 rounded-xl text-[11px] sm:text-xs font-black uppercase tracking-wider transition-all cursor-pointer flex items-center justify-center gap-1.5",
                  activeTab === 'CHANGES'
                    ? "bg-emerald-500 text-black shadow-md"
                    : "text-zinc-400 hover:text-white hover:bg-white/5"
                )}
              >
                <ArrowLeftRight className="w-3.5 h-3.5 shrink-0" />
                <span>Cambios</span>
              </button>
            </div>

            {/* TAB 1: RESUMEN INDIVIDUAL POR JUGADOR */}
            {activeTab === 'OVERVIEW' && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-zinc-300 uppercase tracking-wider">
                    Minutos y Entradas de los {N} Jugadores Convocados
                  </span>
                  <span className="text-[10px] text-zinc-400 font-medium">
                    Orden: Cierres → Alas → Pívots
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {activeFieldPlayers.map(p => {
                    return (
                      <div
                        key={p.id}
                        className="flex items-center justify-between p-3 bg-zinc-800/40 rounded-xl border border-white/5"
                      >
                        <div className="flex items-center gap-2.5">
                          <span className="w-7 h-7 rounded-lg bg-emerald-500/20 text-emerald-400 flex items-center justify-center font-black text-xs shrink-0">
                            {p.number}
                          </span>
                          <div>
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="text-xs font-bold text-zinc-200">{p.name}</span>
                              <span
                                className={cn(
                                  "text-[8px] font-black uppercase px-1.5 py-0.5 rounded shrink-0",
                                  p.position === 'FIXO'
                                    ? "bg-blue-500/20 text-blue-300 border border-blue-500/30"
                                    : p.position === 'ALA'
                                      ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                                      : p.position === 'PIVO'
                                        ? "bg-amber-500/20 text-amber-300 border border-amber-500/30"
                                        : "bg-zinc-800 text-zinc-400 border border-white/5"
                                )}
                              >
                                {p.position === 'FIXO' ? 'Cierre' : p.position === 'ALA' ? 'Ala' : p.position === 'PIVO' ? 'Pívot' : (p.position || 'Libre')}
                              </span>
                              {/* Selector o indicador de Posición Alternativa */}
                              {onUpdatePlayerSecondaryPosition ? (
                                <select
                                  value={p.secondaryPosition || ''}
                                  onChange={(e) => {
                                    const val = (e.target.value as PlayerPosition) || undefined;
                                    handleUpdateSecondaryPosition(p.id, val);
                                  }}
                                  className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-zinc-900 border border-white/10 text-zinc-300 cursor-pointer focus:outline-none focus:border-blue-500 hover:border-white/20"
                                  title="Posición alternativa (usada con prioridad inferior para mantener la lógica táctica 1-2-1)"
                                >
                                  <option value="">Sin Alt.</option>
                                  <option value="FIXO" disabled={p.position === 'FIXO'}>Alt: Cierre</option>
                                  <option value="ALA" disabled={p.position === 'ALA'}>Alt: Ala</option>
                                  <option value="PIVO" disabled={p.position === 'PIVO'}>Alt: Pívot</option>
                                  <option value="LIBRE" disabled={p.position === 'LIBRE'}>Alt: Libre</option>
                                </select>
                              ) : p.secondaryPosition ? (
                                <span className="text-[8px] font-bold px-1.5 py-0.5 rounded bg-blue-500/20 text-blue-300 border border-blue-500/30">
                                  Alt: {POSITION_LABELS[p.secondaryPosition] || p.secondaryPosition}
                                </span>
                              ) : null}
                              <span className="px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30 text-[9px] font-black font-mono flex items-center gap-0.5">
                                <span>⚡</span>
                                <span>{getEffectiveStrength(p.id)}/10</span>
                              </span>
                            </div>
                            <div className="text-[10px] text-zinc-400 font-bold mt-0.5">
                              {entriesPerPeriod} entradas/parte ({totalEntries} total) • ~{formatMinutes(timeOnPitchPerEntry)} por entrada
                            </div>
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="text-sm font-mono font-black text-emerald-400">
                            {formatMinutes(timePerPlayerPerPeriod)}
                          </div>
                          <div className="text-[10px] text-zinc-500 font-semibold">
                            {playingPercentage.toFixed(1)}% por parte
                          </div>
                          <div className="text-[9px] text-zinc-600 font-bold font-mono">
                            ({formatMinutes(totalTimePerPlayer)} total)
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* TAB 2: CRONOGRAMA EN MATRIZ DE PISTA */}
            {activeTab === 'SCHEDULE' && (
              <div className="space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <span className="text-xs font-black text-zinc-300 uppercase tracking-wider block">
                      Matriz de Turnos: 4 en Pista (Cie / Ala / Piv) vs Banquillo (—)
                    </span>
                    <span className="text-[10px] text-zinc-400 font-medium">
                      Posición en cada turno: <strong className="text-emerald-400">Verde</strong> = Oficial • <strong className="text-blue-400">Azul</strong> = Alternativa • <strong className="text-amber-400">Ámbar</strong> = Fuera de posición
                    </span>
                  </div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <div className="flex items-center gap-2 text-[10px] font-bold text-zinc-400 shrink-0 flex-wrap">
                      <span className="flex items-center gap-1.5">
                        <span className="px-1.5 py-0.5 rounded text-[9px] font-black bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">Cie / Ala / Piv</span> Oficial
                      </span>
                      <span className="flex items-center gap-1.5">
                        <span className="px-1.5 py-0.5 rounded text-[9px] font-black bg-blue-500/20 text-blue-300 border border-blue-500/30">Cie / Ala / Piv</span> Alternativa
                      </span>
                      <span className="flex items-center gap-1.5">
                        <span className="px-1.5 py-0.5 rounded text-[9px] font-black bg-amber-500/20 text-amber-300 border border-amber-500/40">Cie / Ala / Piv</span> Fuera pos.
                      </span>
                      <span className="flex items-center gap-1">
                        <span className="text-zinc-600 font-mono font-bold">—</span> Banquillo
                      </span>
                    </div>
                    <button
                      onClick={exportToPDF}
                      title="Descargar matriz en PDF A4 Horizontal (fondo blanco para imprimir)"
                      className="px-2.5 py-1 hover:bg-emerald-500/20 bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 rounded-lg transition-all cursor-pointer flex items-center gap-1.5 text-xs font-bold shrink-0 ml-auto sm:ml-2"
                    >
                      <FileDown className="w-3.5 h-3.5" />
                      <span>PDF A4 Horizontal</span>
                    </button>
                  </div>
                </div>

                <div className="bg-black/40 rounded-2xl border border-white/10 overflow-hidden">
                  <div className="overflow-x-auto custom-scrollbar">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-zinc-800/80">
                          <th className="p-3 text-[10px] font-black text-zinc-400 uppercase border-b border-white/10 sticky left-0 bg-zinc-800/95 z-20 min-w-[145px]">
                            Jugador
                          </th>
                          {rotationSchedule.map((step, i) => (
                            <th
                              key={i}
                              className={cn(
                                "p-2 text-[9px] font-black text-center border-b border-white/10 min-w-[52px]",
                                step.isPeriodBoundary ? "border-r-2 border-r-amber-400/50 bg-amber-500/10" : ""
                              )}
                            >
                              <div className="text-zinc-300">{formatMinutes(step.timeStart)}</div>
                              <div className="text-[8px] text-zinc-500 font-normal">
                                {formatMinutes(step.timeEnd - step.timeStart)}
                              </div>
                              <div className="mt-1 flex justify-center">
                                <span
                                  className={cn(
                                    "text-[7px] font-black px-1 py-0.5 rounded leading-none whitespace-nowrap",
                                    step.formationQuality === 'OFFICIAL'
                                      ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                                      : step.formationQuality === 'ALTERNATIVE'
                                        ? "bg-blue-500/20 text-blue-300 border border-blue-500/30"
                                        : "bg-amber-500/20 text-amber-300 border border-amber-500/30"
                                  )}
                                  title={
                                    step.formationQuality === 'OFFICIAL'
                                      ? "Táctica 1-2-1 con posiciones oficiales (1 Cierre, 2 Alas, 1 Pívot)"
                                      : step.formationQuality === 'ALTERNATIVE'
                                        ? "Táctica 1-2-1 completada usando posición alternativa"
                                        : "Táctica 1-2-1 adaptada"
                                  }
                                >
                                  {step.formationQuality === 'OFFICIAL' ? '1-2-1' : step.formationQuality === 'ALTERNATIVE' ? '1-2-1 Alt' : '1-2-1*'}
                                </span>
                              </div>
                            </th>
                          ))}
                          <th className="p-3 text-[10px] font-black text-emerald-400 uppercase text-center border-b border-white/10 bg-zinc-800/95 sticky right-0 z-20 min-w-[85px]">
                            Min/Parte
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {activeFieldPlayers.map((p) => {
                          const stats = playerMinutesSummary[p.id] || { minutes: totalTimePerPlayer, shiftsCount: totalEntries };

                          return (
                            <tr key={p.id} className="border-b border-white/5 hover:bg-white/5 transition-colors">
                              <td className="p-2.5 text-xs font-bold text-zinc-300 sticky left-0 bg-zinc-900/95 z-10 border-r border-white/5">
                                <div className="flex items-center justify-between gap-2">
                                  <div className="flex items-center gap-2 truncate">
                                    <span className="w-5 h-5 rounded bg-zinc-800 text-zinc-300 flex items-center justify-center text-[10px] font-mono font-bold shrink-0">
                                      {p.number}
                                    </span>
                                    <span className="truncate max-w-[95px] sm:max-w-[120px] font-semibold text-zinc-200" title={p.name}>
                                      {p.name}
                                    </span>
                                  </div>
                                  <span className="text-[9px] font-black text-amber-400 font-mono flex items-center gap-0.5 shrink-0 bg-amber-500/10 px-1 py-0.5 rounded border border-amber-500/20" title={`Fuerza: ${getEffectiveStrength(p.id)}/10`}>
                                    ⚡{getEffectiveStrength(p.id)}
                                  </span>
                                </div>
                              </td>

                              {rotationSchedule.map((step, sIdx) => {
                                const isOnPitch = step.onPitch.includes(p.id);
                                const roleInfo = step.roleAssignments?.[p.id];
                                const activeRole = roleInfo?.role || p.position;
                                const isUnnatural = roleInfo?.matchType === 'UNNATURAL';
                                const isAlt = !isUnnatural && (Boolean(roleInfo?.isSecondary) || (activeRole !== normalizePlayerPosition(p.position)));
                                const roleDisplay = activeRole === 'FIXO' ? 'Cie' : activeRole === 'ALA' ? 'Ala' : activeRole === 'PIVO' ? 'Piv' : (activeRole || 'Lib');

                                return (
                                  <td
                                    key={sIdx}
                                    className={cn(
                                      "p-1.5 text-center",
                                      step.isPeriodBoundary ? "border-r-2 border-r-amber-400/50" : ""
                                    )}
                                  >
                                    <div
                                      className={cn(
                                        "h-7 rounded-lg flex items-center justify-center font-black text-[10px] transition-all",
                                        isOnPitch
                                          ? isUnnatural
                                            ? "bg-amber-500/20 text-amber-300 border border-amber-500/40 shadow-sm"
                                            : isAlt
                                              ? "bg-blue-500/20 text-blue-300 border border-blue-500/40 shadow-sm"
                                              : "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30"
                                          : "bg-zinc-800/20 text-zinc-600 border border-transparent"
                                      )}
                                      title={
                                        isOnPitch
                                          ? isUnnatural
                                            ? `${p.name} de ${POSITION_LABELS[activeRole] || activeRole} (Fuera de posición habitual/alternativa)`
                                            : isAlt
                                              ? `${p.name} de ${POSITION_LABELS[activeRole] || activeRole} (Posición Alternativa)`
                                              : `${p.name} de ${POSITION_LABELS[activeRole] || activeRole} (Posición Oficial)`
                                          : `${p.name} en Banquillo`
                                      }
                                    >
                                      {isOnPitch ? (
                                        <span className="tracking-tight">{roleDisplay}</span>
                                      ) : (
                                        <span className="text-zinc-600 font-mono text-[10px] font-bold">—</span>
                                      )}
                                    </div>
                                  </td>
                                );
                              })}

                              <td className="p-2.5 text-center font-mono sticky right-0 bg-zinc-900/95 z-10 border-l border-white/5 min-w-[85px]">
                                <div className="text-xs font-black text-emerald-400">
                                  {formatMinutes(stats.minutes / periods)}
                                </div>
                                <div className="text-[9px] text-zinc-500 font-bold">
                                  ({formatMinutes(stats.minutes)} total)
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                        {/* Fila de Equilibrio y Fuerza en Pista */}
                        <tr className="bg-amber-500/10 border-t-2 border-amber-500/30 font-black">
                          <td className="p-2.5 text-xs font-black text-amber-300 sticky left-0 bg-zinc-900/95 z-10 border-r border-white/5">
                            <div className="flex items-center gap-1.5">
                              <span className="text-amber-400">⚡</span>
                              <span>Fuerza en Pista</span>
                            </div>
                          </td>
                          {rotationSchedule.map((step, sIdx) => {
                            const isBalanced = Math.abs(step.pitchStrengthAverage - averageSquadStrength) <= 0.7;
                            return (
                              <td
                                key={sIdx}
                                className={cn(
                                  "p-1.5 text-center text-[10px] font-mono",
                                  step.isPeriodBoundary ? "border-r-2 border-r-amber-400/50" : ""
                                )}
                              >
                                <div
                                  className={cn(
                                    "px-1 py-1 rounded-md border flex flex-col items-center justify-center leading-none",
                                    isBalanced
                                      ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
                                      : "bg-amber-500/15 text-amber-300 border-amber-500/30"
                                  )}
                                  title={`Fuerza en pista: Total ${step.pitchStrengthTotal} (Media ${step.pitchStrengthAverage.toFixed(1)})`}
                                >
                                  <span className="font-black text-[10px]">{step.pitchStrengthAverage.toFixed(1)}</span>
                                  <span className="text-[8px] text-zinc-400 opacity-80">{step.pitchStrengthTotal}t</span>
                                </div>
                              </td>
                            );
                          })}
                          <td className="p-2.5 text-center font-mono font-black text-xs text-amber-400 sticky right-0 bg-zinc-900/95 z-10 border-l border-white/5">
                            {averageSquadStrength.toFixed(1)}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 3: INFORME SENCILLO DE CAMBIOS */}
            {activeTab === 'CHANGES' && (
              <div className="space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <span className="text-xs font-black text-zinc-300 uppercase tracking-wider block">
                      Informe de Cambios (mismos cambios que la Matriz de Pista)
                    </span>
                    <span className="text-[10px] text-zinc-400 font-medium">
                      Formato directo de banquillo: <strong className="text-zinc-200">min - jugador entra - cambiar por - jugador sale</strong>
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={handleCopyChanges}
                      className="px-2.5 py-1.5 bg-zinc-800 hover:bg-zinc-700 border border-white/10 text-zinc-200 rounded-lg transition-all cursor-pointer flex items-center gap-1.5 text-xs font-bold"
                    >
                      {copiedChanges ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedChanges ? 'Copiado' : 'Copiar Lista'}</span>
                    </button>
                    <button
                      onClick={exportChangesPDF}
                      title="Descargar informe de cambios en PDF A4 Vertical (fondo blanco)"
                      className="px-2.5 py-1.5 hover:bg-emerald-500/20 bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 rounded-lg transition-all cursor-pointer flex items-center gap-1.5 text-xs font-bold"
                    >
                      <FileDown className="w-3.5 h-3.5" />
                      <span>PDF Cambios</span>
                    </button>
                  </div>
                </div>

                {changeLogByPeriod.map(group => (
                  <div key={group.periodNumber} className="bg-black/40 rounded-2xl border border-white/10 overflow-hidden">
                    <div className="px-3.5 py-2.5 bg-zinc-800/80 border-b border-white/10 flex items-center justify-between gap-2">
                      <span className="text-xs font-black text-emerald-400 uppercase tracking-wider">
                        {group.periodNumber}ª Parte
                      </span>
                      <span className="text-[10px] text-zinc-400 font-bold uppercase tracking-wider">
                        {group.starters.length} iniciales • {group.swaps.length} cambios
                      </span>
                    </div>

                    <div className="divide-y divide-white/5">
                      {/* Filas de los 4 jugadores iniciales que entran al comienzo de la parte */}
                      {group.starters.map((st, idx) => (
                        <div
                          key={`starter-${group.periodNumber}-${st.id}-${idx}`}
                          className="px-3.5 py-2.5 bg-emerald-500/5 flex flex-wrap sm:flex-nowrap items-center gap-x-2 gap-y-1 text-xs"
                        >
                          <span className="font-mono font-black text-emerald-300 bg-emerald-500/15 border border-emerald-500/30 px-2 py-0.5 rounded-md min-w-[46px] text-center shrink-0">
                            {group.startTimeFormatted}
                          </span>
                          <span className="text-zinc-600 hidden sm:inline">-</span>
                          <span className="font-bold text-emerald-300 truncate max-w-[180px] sm:max-w-none">
                            {st.label} <span className="text-[10px] font-semibold text-emerald-400/80">({st.role})</span>
                          </span>
                          <span className="text-[10px] font-black uppercase tracking-wider text-emerald-300/90 px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/25 shrink-0">
                            entra inicial
                          </span>
                        </div>
                      ))}

                      {/* Filas de cambios: min - jugador entra - cambiar por - jugador sale */}
                      {group.swaps.length === 0 ? (
                        <div className="p-4 text-xs text-zinc-500 text-center font-medium">
                          Sin más cambios programados en esta parte.
                        </div>
                      ) : (
                        group.swaps.map((sw, idx) => (
                          <div
                            key={`${sw.timeFormatted}-${sw.inId}-${sw.outId}-${idx}`}
                            className="px-3.5 py-2.5 flex flex-wrap sm:flex-nowrap items-center gap-x-2 gap-y-1 text-xs"
                          >
                            <span className="font-mono font-black text-amber-300 bg-amber-500/10 border border-amber-500/25 px-2 py-0.5 rounded-md min-w-[46px] text-center shrink-0">
                              {sw.timeFormatted}
                            </span>
                            <span className="text-zinc-600 hidden sm:inline">-</span>
                            <span className="font-bold text-emerald-300 truncate max-w-[180px] sm:max-w-none">
                              {sw.inLabel} <span className="text-[10px] font-semibold text-emerald-400/80">({sw.inRole})</span>
                            </span>
                            <span className="text-[10px] font-black uppercase tracking-wider text-zinc-500 px-1.5 py-0.5 rounded bg-zinc-800/80 shrink-0">
                              cambiar por
                            </span>
                            <span className="font-bold text-rose-300 truncate max-w-[180px] sm:max-w-none">
                              {sw.outLabel} <span className="text-[10px] font-semibold text-rose-400/80">({sw.outRole})</span>
                            </span>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
        </div>

        {/* Footer */}
        <div className="p-4 bg-zinc-900 border-t border-white/10 shrink-0 flex flex-col sm:flex-row gap-2.5">
          {onSaveScheduledRotation && (
            <button
              type="button"
              onClick={handleUseInLive}
              disabled={N < 4 || rotationSchedule.length === 0}
              data-testid="use-rotation-in-live-btn"
              className="flex-1 bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-black font-black py-3.5 rounded-2xl transition-all uppercase tracking-widest text-xs cursor-pointer shadow-lg shadow-emerald-500/15 flex items-center justify-center gap-2"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{match?.scheduledRotation ? 'Actualizar Plan en En Vivo' : 'Usar en En Vivo'}</span>
            </button>
          )}
          <button
            onClick={onClose}
            className={cn(
              'font-black py-3.5 rounded-2xl transition-all uppercase tracking-widest text-xs cursor-pointer',
              onSaveScheduledRotation
                ? 'sm:w-48 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 border border-white/10'
                : 'w-full bg-emerald-500 hover:bg-emerald-400 text-black shadow-lg shadow-emerald-500/10'
            )}
          >
            {onSaveScheduledRotation ? 'Cerrar' : 'Cerrar Plan de Rotación'}
          </button>
        </div>
      </motion.div>
    </AnimatePresence>
  );
};
