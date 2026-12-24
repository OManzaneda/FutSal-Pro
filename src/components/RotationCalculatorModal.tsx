import React, { useState, useMemo } from 'react';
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
import { Match, Player, Team, PlayerPosition, POSITION_LABELS } from '../types';
import { cn } from '../lib/utils';
import { getMatchUncalledPlayerIds } from '../lib/matchUtils';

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
    const posA = POSITION_SORT_ORDER[a.position || ''] ?? 99;
    const posB = POSITION_SORT_ORDER[b.position || ''] ?? 99;
    if (posA !== posB) {
      return posA - posB;
    }
    return (a.number || 0) - (b.number || 0);
  });
};

// Helper to reliably detect if a player is a goalkeeper
export const isGoalkeeperPlayer = (p: Partial<Player> | null | undefined, match?: Match | null): boolean => {
  if (!p) return false;
  const pos = (p.position || '').toUpperCase().trim();
  if (
    pos === 'GK' ||
    pos === 'POR' ||
    pos === 'PORTERO' ||
    pos === 'PO' ||
    pos === 'GOALKEEPER' ||
    pos === 'ARQUERO' ||
    pos === 'GUARDAMETA' ||
    pos.startsWith('PORT') ||
    pos.includes('PORTER')
  ) {
    return true;
  }
  if ((p as any).isGoalkeeper === true || (p as any).role === 'GK' || (p as any).role === 'POR') {
    return true;
  }
  if (match) {
    const m = match as any;
    if (m.goalkeeperAId === p.id || m.goalkeeperBId === p.id) return true;
    const formationPositions = m.formationPositions || {};
    const slotPos = formationPositions[p.id || ''];
    if (slotPos) {
      if (typeof slotPos === 'string') {
        const s = slotPos.toUpperCase().trim();
        if (s === 'GK' || s.includes('POR') || s.includes('GK') || s === '2-3') return true;
      } else if (typeof slotPos === 'object') {
        const label = (slotPos.label || '').toUpperCase();
        const y = slotPos.y !== undefined ? slotPos.y : 50;
        if (label === 'GK' || label.includes('POR') || y >= 75) return true;
      }
    }
  }
  return false;
};

interface RotationCalculatorModalProps {
  isOpen: boolean;
  onClose: () => void;
  match: Match | null;
  players: Player[];
  teams: Team[];
  t: (key: string) => string;
  onUpdatePlayerStrength?: (playerId: string, strength: number) => Promise<void> | void;
  onUpdatePlayerSecondaryPosition?: (playerId: string, secondaryPosition: PlayerPosition | undefined) => Promise<void> | void;
}

export const RotationCalculatorModal: React.FC<RotationCalculatorModalProps> = ({
  isOpen,
  onClose,
  match,
  players,
  teams,
  onUpdatePlayerStrength,
  onUpdatePlayerSecondaryPosition
}) => {
  // 1. Identify myTeam
  const myTeamId = match ? (match.isMyTeamLocal !== false ? match.teamAId : match.teamBId) : null;
  const myTeam = teams.find(t => t.id === myTeamId);

  // 2. Identify match convocados for my team (excluding removed / uncalled)
  const myConvocados = useMemo(() => {
    if (!match || !myTeamId) return [];

    const removedSet = getMatchUncalledPlayerIds(match, players, teams);

    const teamPlayers = players.filter(p => {
      if (removedSet.has(p.id)) return false;
      if (p.teamId === myTeamId) return true;
      if ((match.lineupA || []).includes(p.id) || (match.lineupB || []).includes(p.id)) return true;
      return false;
    });

    if (teamPlayers.length === 0) {
      return players.filter(p => p.teamId === myTeamId && !removedSet.has(p.id));
    }

    return teamPlayers;
  }, [match, myTeamId, players, teams]);

  // Goalkeeper manual overrides (permite al usuario marcar/desmarcar porteros fijos al vuelo)
  const [goalkeeperOverrides, setGoalkeeperOverrides] = useState<Record<string, boolean>>({});

  const checkIsGoalkeeper = (p: Player): boolean => {
    if (goalkeeperOverrides[p.id] !== undefined) {
      return goalkeeperOverrides[p.id];
    }
    return isGoalkeeperPlayer(p, match);
  };

  const handleTogglePlayerGoalkeeper = (playerId: string, makeGoalkeeper: boolean) => {
    setGoalkeeperOverrides(prev => ({ ...prev, [playerId]: makeGoalkeeper }));
  };

  // Goalkeepers (fijos en portería, no rotan con los 4 jugadores de campo)
  const goalkeepers = useMemo(() => {
    return myConvocados.filter(p => checkIsGoalkeeper(p));
  }, [myConvocados, goalkeeperOverrides, match]);

  // Outfield convocados (los que participan en la rotación de pista de 4 jugadores), ordenados por posición (Cierres, Alas, Pívots) y dorsal
  const allFieldConvocados = useMemo(() => {
    const outfield = myConvocados.filter(p => !checkIsGoalkeeper(p));
    return sortByPositionAndNumber(outfield);
  }, [myConvocados, goalkeeperOverrides, match]);

  // Excluded outfield player IDs (ej. lesión puntual o desconvocatoria de última hora)
  const [excludedPlayerIds, setExcludedPlayerIds] = useState<Set<string>>(new Set());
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

  // Active view tab: 'OVERVIEW' | 'SCHEDULE' (Guía minuto a minuto eliminada)
  const [activeTab, setActiveTab] = useState<'OVERVIEW' | 'SCHEDULE'>('OVERVIEW');

  // Active outfield players in rotation, ordenados estrictamente por Cierres -> Alas -> Pívots -> Otros, y por número de dorsal
  const activeFieldPlayers = useMemo(() => {
    const list = allFieldConvocados.filter(p => !excludedPlayerIds.has(p.id)).map(p => ({
      ...p,
      secondaryPosition: getEffectiveSecondaryPosition(p.id)
    }));
    return sortByPositionAndNumber(list);
  }, [allFieldConvocados, excludedPlayerIds, myTeamId, secondaryPositionOverrides, players]);

  // Number of outfield players in rotation (N)
  const N = activeFieldPlayers.length;
  const courtSpots = 4; // Futsal outfield spots on pitch
  const benchSpots = Math.max(0, N - courtSpots);

  // Match timing
  const periods = match?.settings?.periods || 2;
  const periodDuration = match?.settings?.periodDuration || 25; // minutes
  const totalMatchTime = periods * periodDuration; // e.g. 50 minutes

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

  // VARIABLE 3: Método unificado para todo el partido: cambios de 1, 2, 3 o 4 jugadores
  const [playersToChange, setPlayersToChange] = useState<number>(() => {
    if (maxChangeable >= 2) return 2; // Por defecto parejas (estándar futsal)
    return 1;
  });
  const X = Math.min(playersToChange, maxChangeable);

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
    if (N < 4) return [];

    interface ShiftStep {
      timeStart: number;
      timeEnd: number;
      onPitch: string[];
      offPitch: string[];
      isPeriodBoundary?: boolean;
      leaving?: string[];
      entering?: string[];
      pitchStrengthTotal: number;
      pitchStrengthAverage: number;
      tacticalCost: number;
      formationQuality: 'OFFICIAL' | 'ALTERNATIVE' | 'IMPROVISED';
      roleAssignments: Record<string, { role: PlayerPosition; isSecondary: boolean; matchType: 'OFFICIAL' | 'ALTERNATIVE' | 'LIBRE' | 'UNNATURAL' }>;
    }

    const steps: ShiftStep[] = [];
    const playerLabels = activeFieldPlayers.map(p => String(p.number));
    const interval = rotationStats.changeInterval;

    if (interval <= 0) return [];

    // Track entries (stints), time played, continuous minutes in current stint, and player info
    const entriesCount: Record<string, number> = {};
    const timePlayed: Record<string, number> = {};
    const currentStintMinutes: Record<string, number> = {};
    const strengthByNum: Record<string, number> = {};
    const playerByNum: Record<string, typeof activeFieldPlayers[0]> = {};

    activeFieldPlayers.forEach(p => {
      const numStr = String(p.number);
      entriesCount[numStr] = 0;
      timePlayed[numStr] = 0;
      currentStintMinutes[numStr] = 0;
      strengthByNum[numStr] = getEffectiveStrength(p.id);
      playerByNum[numStr] = p;
    });

    // Helper combinations
    function getCombinations<T>(arr: T[], k: number): T[][] {
      if (k === 0) return [[]];
      if (arr.length === 0) return [];
      const head = arr[0];
      const tail = arr.slice(1);
      const withHead = getCombinations(tail, k - 1).map(c => [head, ...c]);
      const withoutHead = getCombinations(tail, k);
      return [...withHead, ...withoutHead];
    }

    // Formación táctica estándar fútbol sala (1-2-1): 1 Cierre, 2 Alas, 1 Pívot
    const FORMATION_TARGETS: PlayerPosition[] = ['FIXO', 'ALA', 'ALA', 'PIVO'];

    // 24 permutaciones para 4 jugadores
    const PERM_4 = [
      [0, 1, 2, 3], [0, 1, 3, 2], [0, 2, 1, 3], [0, 2, 3, 1], [0, 3, 1, 2], [0, 3, 2, 1],
      [1, 0, 2, 3], [1, 0, 3, 2], [1, 2, 0, 3], [1, 2, 3, 0], [1, 3, 0, 2], [1, 3, 2, 0],
      [2, 0, 1, 3], [2, 0, 3, 1], [2, 1, 0, 3], [2, 1, 3, 0], [2, 3, 0, 1], [2, 3, 1, 0],
      [3, 0, 1, 2], [3, 0, 2, 1], [3, 1, 0, 2], [3, 1, 2, 0], [3, 2, 0, 1], [3, 2, 1, 0]
    ];

    // Evalúa la idoneidad táctica de 4 jugadores en pista para cumplir 1 Cierre, 2 Alas y 1 Pívot
    // Un jugador solo puede ocupar un máximo de DOS posiciones: Oficial y Alternativa.
    // Posición oficial: coste 0 (se muestra en VERDE)
    // Posición alternativa: coste 0.2 (se muestra en AZUL)
    // Posición Libre: coste 0.5 - 0.8
    // Posición no autorizada (3ª posición): coste prohibitivo 10000.0 (se marca como alternativa / AZUL si se da algún caso extremo)
    const evaluateTacticalFormation = (pitchNums: string[]) => {
      if (pitchNums.length !== 4) {
        return {
          tacticalCost: 999,
          formationQuality: 'IMPROVISED' as const,
          assignments: {} as Record<string, { role: PlayerPosition; isSecondary: boolean; matchType: 'OFFICIAL' | 'ALTERNATIVE' | 'LIBRE' | 'UNNATURAL' }>
        };
      }

      let bestTotalCost = Infinity;
      let bestPerm = PERM_4[0];
      let bestSlotMatches: { role: PlayerPosition; isSecondary: boolean; matchType: 'OFFICIAL' | 'ALTERNATIVE' | 'LIBRE' | 'UNNATURAL' }[] = [];

      for (const perm of PERM_4) {
        let permCost = 0;
        const currentSlotMatches: { role: PlayerPosition; isSecondary: boolean; matchType: 'OFFICIAL' | 'ALTERNATIVE' | 'LIBRE' | 'UNNATURAL' }[] = [];

        for (let slot = 0; slot < 4; slot++) {
          const targetRole = FORMATION_TARGETS[slot];
          const player = playerByNum[pitchNums[perm[slot]]];
          const primary = player?.position;
          const secondary = player?.secondaryPosition;

          if (primary === targetRole) {
            permCost += 0;
            currentSlotMatches.push({ role: targetRole, isSecondary: false, matchType: 'OFFICIAL' });
          } else if (secondary === targetRole) {
            permCost += 0.2;
            currentSlotMatches.push({ role: targetRole, isSecondary: true, matchType: 'ALTERNATIVE' });
          } else if (primary === 'LIBRE') {
            permCost += 0.5;
            currentSlotMatches.push({ role: targetRole, isSecondary: false, matchType: 'LIBRE' });
          } else if (secondary === 'LIBRE') {
            permCost += 0.8;
            currentSlotMatches.push({ role: targetRole, isSecondary: true, matchType: 'LIBRE' });
          } else {
            // Posición fuera de sus 2 posiciones permitidas (oficial y secundaria)
            permCost += 10000.0;
            currentSlotMatches.push({ role: targetRole, isSecondary: true, matchType: 'UNNATURAL' });
          }
        }

        if (permCost < bestTotalCost) {
          bestTotalCost = permCost;
          bestPerm = perm;
          bestSlotMatches = currentSlotMatches;
        }
      }

      const assignments: Record<string, { role: PlayerPosition; isSecondary: boolean; matchType: 'OFFICIAL' | 'ALTERNATIVE' | 'LIBRE' | 'UNNATURAL' }> = {};
      for (let slot = 0; slot < 4; slot++) {
        const pNum = pitchNums[bestPerm[slot]];
        assignments[pNum] = bestSlotMatches[slot];
      }

      const formationQuality: 'OFFICIAL' | 'ALTERNATIVE' | 'IMPROVISED' =
        bestTotalCost === 0 ? 'OFFICIAL' : bestTotalCost < 10.0 ? 'ALTERNATIVE' : 'IMPROVISED';

      return {
        tacticalCost: bestTotalCost,
        formationQuality,
        assignments
      };
    };

    const targetAvgStrength = activeFieldPlayers.reduce((acc, p) => acc + (strengthByNum[String(p.number)] ?? 5), 0) / Math.max(1, N);
    const targetTotalMinutes = (4 * totalMatchTime) / Math.max(1, N);
    const minStintDuration = Math.max(0.1, Math.min(interval - 0.05, 3.0));

    let currentOnPitch: string[] = [];
    let currentBench: string[] = [];
    let prevOnPitch: string[] = [];

    // Build timeline by periods so period boundaries (halftime) align cleanly
    for (let p = 0; p < periods; p++) {
      const pStart = p * periodDuration;
      const pEnd = (p + 1) * periodDuration;

      // Starter selection per period:
      // En la 1ª parte: titulares con máxima idoneidad táctica 1-2-1
      // En la 2ª parte: seleccionar como titulares a los 4 jugadores con MENOS minutos en la 1ª parte, manteniendo la estructura táctica 1-2-1
      if (p === 0) {
        let bestStarters = playerLabels.slice(0, 4);
        if (playerLabels.length >= 4) {
          const allStartersCombos = getCombinations(playerLabels, 4);
          let minStarterCost = Infinity;
          for (const combo of allStartersCombos) {
            const tacticalEval = evaluateTacticalFormation(combo);
            const avg = combo.reduce((s, num) => s + (strengthByNum[num] ?? 5), 0) / 4;
            const diff = Math.abs(avg - targetAvgStrength);

            const cost = (tacticalEval.tacticalCost * 15.0) + (diff * 2.0);
            if (cost < minStarterCost) {
              minStarterCost = cost;
              bestStarters = combo;
            }
          }
        }
        currentOnPitch = [...bestStarters];
        currentBench = playerLabels.filter(num => !bestStarters.includes(num));
        currentOnPitch.forEach(num => {
          entriesCount[num] = 1;
          currentStintMinutes[num] = 0;
        });
      } else {
        // Period 2+ (2ª parte):
        // Se eligen titulares priorizando a quienes menos minutos han jugado en la 1ª parte
        const allCombos = getCombinations(playerLabels, 4);
        let bestScore = Infinity;
        let bestStarters = playerLabels.slice(0, 4);

        for (const combo of allCombos) {
          const evalT = evaluateTacticalFormation(combo);
          const timeSum = combo.reduce((s, num) => s + (timePlayed[num] || 0), 0);
          const avg = combo.reduce((s, num) => s + (strengthByNum[num] ?? 5), 0) / 4;
          const diff = Math.abs(avg - targetAvgStrength);

          const score = (timeSum * 20.0) + (evalT.tacticalCost * 5.0) + (diff * 2.0);
          if (score < bestScore) {
            bestScore = score;
            bestStarters = combo;
          }
        }

        currentOnPitch = [...bestStarters];
        currentBench = playerLabels.filter(num => !bestStarters.includes(num));
        playerLabels.forEach(num => {
          if (bestStarters.includes(num)) {
            entriesCount[num] = (entriesCount[num] || 0) + 1;
          }
          currentStintMinutes[num] = 0;
        });
      }

      let curTime = pStart;
      let maxStepsInPeriod = 60;
      while (curTime < pEnd - 0.01 && maxStepsInPeriod > 0) {
        maxStepsInPeriod--;
        let nextTime = curTime + interval;
        if (nextTime > pEnd - 1.2) {
          nextTime = pEnd;
        }

        const isPeriodBoundary = Math.abs(nextTime - pEnd) < 0.01 && p < periods - 1;
        const stepDuration = Math.max(0.1, nextTime - curTime);

        // Add time played and continuous stint minutes
        currentOnPitch.forEach(num => {
          timePlayed[num] = (timePlayed[num] || 0) + stepDuration;
          currentStintMinutes[num] = (currentStintMinutes[num] || 0) + stepDuration;
        });

        const leaving = prevOnPitch.length > 0 ? prevOnPitch.filter(x => !currentOnPitch.includes(x)) : [];
        const entering = prevOnPitch.length > 0 ? currentOnPitch.filter(x => !prevOnPitch.includes(x)) : [];

        const pitchStrengthTotal = currentOnPitch.reduce((sum, num) => sum + (strengthByNum[num] ?? 5), 0);
        const pitchStrengthAverage = Math.round((pitchStrengthTotal / 4) * 10) / 10;
        const tacticalEval = evaluateTacticalFormation(currentOnPitch);

        steps.push({
          timeStart: curTime,
          timeEnd: nextTime,
          onPitch: [...currentOnPitch],
          offPitch: [...currentBench],
          isPeriodBoundary,
          leaving,
          entering,
          pitchStrengthTotal,
          pitchStrengthAverage,
          tacticalCost: tacticalEval.tacticalCost,
          formationQuality: tacticalEval.formationQuality,
          roleAssignments: tacticalEval.assignments
        });

        prevOnPitch = [...currentOnPitch];

        const isLastStepOfPeriod = Math.abs(nextTime - pEnd) < 0.01;
        const remainingInMatch = totalMatchTime - nextTime;

        if (!isLastStepOfPeriod && currentBench.length > 0) {
          const eligibleToLeave = currentOnPitch.filter(num => (currentStintMinutes[num] || 0) >= minStintDuration - 0.01);
          const canEnter = remainingInMatch >= minStintDuration - 0.01 || p < periods - 1;

          if (canEnter && eligibleToLeave.length > 0) {
            const actualSwapCount = Math.min(X, eligibleToLeave.length, currentBench.length);
            if (actualSwapCount > 0) {
              const leaverCombos = getCombinations(eligibleToLeave, actualSwapCount);
              const entererCombos = getCombinations(currentBench, actualSwapCount);

              let bestPair: { leavers: string[]; enterers: string[] } = {
                leavers: leaverCombos[0],
                enterers: entererCombos[0]
              };
              let bestCost = Infinity;

              for (const L of leaverCombos) {
                for (const E of entererCombos) {
                  const hypPitch = currentOnPitch.filter(num => !L.includes(num)).concat(E);
                  const hypTactical = evaluateTacticalFormation(hypPitch);
                  const hypAvg = hypPitch.reduce((acc, num) => acc + (strengthByNum[num] ?? 5), 0) / 4;
                  const balanceDiff = Math.abs(hypAvg - targetAvgStrength);

                  // Projected total time for all N players
                  const totalProjectedTimeAll = playerLabels.reduce((sum, num) => {
                    return sum + (timePlayed[num] || 0) + (hypPitch.includes(num) ? stepDuration : 0);
                  }, 0);
                  const avgProjectedTime = totalProjectedTimeAll / Math.max(1, N);

                  // 1. Time equity penalty: Variance from expected average time played across squad
                  let timeEquityPenalty = 0;
                  let maxProjTime = -Infinity;
                  let minProjTime = Infinity;
                  playerLabels.forEach(num => {
                    const projectedTime = (timePlayed[num] || 0) + (hypPitch.includes(num) ? stepDuration : 0);
                    const dev = projectedTime - avgProjectedTime;
                    timeEquityPenalty += dev * dev;
                    if (projectedTime > maxProjTime) maxProjTime = projectedTime;
                    if (projectedTime < minProjTime) minProjTime = projectedTime;
                  });
                  const spreadPenalty = (maxProjTime - minProjTime) * 30.0;

                  // 2. Prioridad de entrada: los jugadores con menos minutos entran antes
                  let enterPriority = 0;
                  E.forEach(num => {
                    enterPriority += (timePlayed[num] || 0) * 20.0;
                  });

                  // 3. Prioridad de salida: los jugadores con más minutos descansan antes
                  let leavePriority = 0;
                  L.forEach(num => {
                    leavePriority -= (timePlayed[num] || 0) * 20.0;
                  });

                  // 4. Equidad de entradas (stints)
                  const projectedStints: Record<string, number> = {};
                  playerLabels.forEach(num => {
                    projectedStints[num] = (entriesCount[num] || 0) + (E.includes(num) ? 1 : 0);
                  });
                  const stintValues = Object.values(projectedStints);
                  const maxStints = Math.max(...stintValues);
                  const minStints = Math.min(...stintValues);
                  const stintEquityPenalty = (maxStints - minStints) * 15.0;

                  // 5. Fatiga por permanencia continua en pista
                  let stintFatigueBonus = 0;
                  L.forEach(num => {
                    stintFatigueBonus -= (currentStintMinutes[num] || 0) * 3.0;
                  });

                  // 6. Cumplimiento táctico 1-2-1 con posiciones alternativas
                  const tacticalPenalty = hypTactical.tacticalCost * 6.0;

                  const totalCost = (timeEquityPenalty * 20.0) +
                    spreadPenalty +
                    enterPriority +
                    leavePriority +
                    stintEquityPenalty +
                    stintFatigueBonus +
                    tacticalPenalty +
                    (balanceDiff * 2.0);

                  if (totalCost < bestCost) {
                    bestCost = totalCost;
                    bestPair = { leavers: L, enterers: E };
                  }
                }
              }

              const toLeave = bestPair.leavers;
              const toEnter = bestPair.enterers;

              // Reset continuous stint minutes for leaving and entering
              toLeave.forEach(num => {
                currentStintMinutes[num] = 0;
              });
              toEnter.forEach(num => {
                entriesCount[num] = (entriesCount[num] || 0) + 1;
                currentStintMinutes[num] = 0;
              });

              currentOnPitch = currentOnPitch.filter(num => !toLeave.includes(num)).concat(toEnter);
              currentBench = currentBench.filter(num => !toEnter.includes(num)).concat(toLeave);
            }
          }
        }

        curTime = nextTime;
      }
    }

    return steps;
  }, [N, activeFieldPlayers, rotationStats.changeInterval, periodDuration, periods, X, strengthOverrides, secondaryPositionOverrides, players, totalMatchTime]);

  // Actual summary metrics from generated schedule
  const playerMinutesSummary = useMemo(() => {
    const summary: Record<string, { minutes: number; shiftsCount: number }> = {};
    activeFieldPlayers.forEach(p => {
      const pNum = String(p.number);
      summary[pNum] = { minutes: 0, shiftsCount: 0 };
    });

    let prevStepPitch: string[] = [];

    rotationSchedule.forEach((step, idx) => {
      const duration = step.timeEnd - step.timeStart;
      step.onPitch.forEach(pNum => {
        if (summary[pNum]) {
          summary[pNum].minutes += duration;
          // Count distinct entry (turn)
          if (idx === 0 || !prevStepPitch.includes(pNum)) {
            summary[pNum].shiftsCount += 1;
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
        const pNum = String(p.number);
        const stats = playerMinutesSummary[pNum] || { minutes: totalTimePerPlayer, shiftsCount: totalEntries };
        const primaryLabel = POSITION_LABELS[p.position || ''] || p.position || 'Libre';
        const secondaryLabel = p.secondaryPosition ? ` (+${POSITION_LABELS[p.secondaryPosition] || p.secondaryPosition})` : '';

        const row = [
          `#${p.number}`,
          p.name,
          `${primaryLabel}${secondaryLabel}`,
          `${getEffectiveStrength(p.id)}`,
          ...rotationSchedule.map(step => {
            const isOnPitch = step.onPitch.includes(pNum);
            if (!isOnPitch) return '—';
            const roleInfo = step.roleAssignments?.[pNum];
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
                const pNum = String(player.number);
                const isOnPitch = step.onPitch.includes(pNum);
                const roleInfo = step.roleAssignments?.[pNum];
                const activeRole = roleInfo?.role || player.position;
                const isAlt = Boolean(roleInfo?.isSecondary) || (activeRole !== player.position);

                if (isOnPitch) {
                  if (isAlt) {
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
      doc.rect(72, finalY + 4, 4, 3, 'F');
      doc.setTextColor(29, 78, 216);
      doc.setFont('helvetica', 'bold');
      doc.text('Posición Alternativa (Cie / Ala / Piv)', 78, finalY + 6.5);

      doc.setTextColor(148, 163, 184);
      doc.setFont('helvetica', 'normal');
      doc.text('— : Banquillo', 136, finalY + 6.5);

      doc.setTextColor(100, 116, 139);
      doc.text(
        'Documento en formato A4 Horizontal con fondo blanco optimizado para impresión directa en papel.',
        170,
        finalY + 6.5
      );

      const teamNameClean = (myTeam?.name || 'Equipo').replace(/[^a-zA-Z0-9_-]/g, '_');
      doc.save(`Matriz_Rotacion_${teamNameClean}_A4_Horizontal.pdf`);
    } catch (err) {
      console.error('Error generating PDF:', err);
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
                <div className="flex items-center justify-between">
                  <div>
                    <label className="text-xs font-black text-white uppercase tracking-wider flex items-center gap-2">
                      <ArrowLeftRight className="w-4 h-4 text-emerald-400" />
                      3. Método Unificado para Todo el Partido
                    </label>
                    <p className="text-[11px] text-zinc-400 mt-0.5">
                      Número constante de jugadores cambiados en cada sustitución
                    </p>
                  </div>
                  <span className="text-xs text-emerald-400 font-bold hidden sm:inline font-mono">
                    {X} {X === 1 ? 'jugador' : 'jugadores'} por cambio
                  </span>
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
                      <strong className="text-white">Regla de Permanencia:</strong> Intervalos de <strong>{formatMinutes(rotationStats.changeInterval)}</strong> por turno. El cálculo aprovecha las posiciones alternativas para garantizar que todos los jugadores jueguen minutos homogéneos.
                    </span>
                  </div>
                  <div className="text-amber-400 font-bold text-[10px] shrink-0 font-mono px-2 py-0.5 rounded bg-amber-500/10 border border-amber-500/30">
                    {formatMinutes(rotationStats.changeInterval)} / salida
                  </div>
                </div>
              </div>
            </div>

            {/* 4. PESTAÑAS: RESUMEN POR JUGADOR / MATRIZ DE PISTA */}
            <div className="flex bg-zinc-800/70 p-1 rounded-2xl border border-white/10 gap-1">
              <button
                onClick={() => setActiveTab('OVERVIEW')}
                className={cn(
                  "flex-1 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer flex items-center justify-center gap-1.5",
                  activeTab === 'OVERVIEW'
                    ? "bg-emerald-500 text-black shadow-md"
                    : "text-zinc-400 hover:text-white hover:bg-white/5"
                )}
              >
                <Sliders className="w-3.5 h-3.5" />
                <span>Resumen por Jugador</span>
              </button>
              <button
                onClick={() => setActiveTab('SCHEDULE')}
                className={cn(
                  "flex-1 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer flex items-center justify-center gap-1.5",
                  activeTab === 'SCHEDULE'
                    ? "bg-emerald-500 text-black shadow-md"
                    : "text-zinc-400 hover:text-white hover:bg-white/5"
                )}
              >
                <Users className="w-3.5 h-3.5" />
                <span>Matriz de Pista</span>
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
                      Posición en cada turno: <strong className="text-emerald-400">Verde</strong> = Posición Oficial • <strong className="text-blue-400">Azul</strong> = Posición Alternativa
                    </span>
                  </div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <div className="flex items-center gap-2 text-[10px] font-bold text-zinc-400 shrink-0 flex-wrap">
                      <span className="flex items-center gap-1.5">
                        <span className="px-1.5 py-0.5 rounded text-[9px] font-black bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">Cie / Ala / Piv</span> Posición Oficial
                      </span>
                      <span className="flex items-center gap-1.5">
                        <span className="px-1.5 py-0.5 rounded text-[9px] font-black bg-blue-500/20 text-blue-300 border border-blue-500/30">Cie / Ala / Piv</span> Posición Alternativa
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
                          const pNum = String(p.number);
                          const stats = playerMinutesSummary[pNum] || { minutes: totalTimePerPlayer, shiftsCount: totalEntries };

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
                                const isOnPitch = step.onPitch.includes(pNum);
                                const roleInfo = step.roleAssignments?.[pNum];
                                const activeRole = roleInfo?.role || p.position;
                                const isAlt = Boolean(roleInfo?.isSecondary) || (activeRole !== p.position);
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
                                          ? isAlt
                                            ? "bg-blue-500/20 text-blue-300 border border-blue-500/40 shadow-sm"
                                            : "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30"
                                          : "bg-zinc-800/20 text-zinc-600 border border-transparent"
                                      )}
                                      title={
                                        isOnPitch
                                          ? isAlt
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
        </div>

        {/* Footer */}
        <div className="p-4 bg-zinc-900 border-t border-white/10 shrink-0">
          <button
            onClick={onClose}
            className="w-full bg-emerald-500 hover:bg-emerald-400 text-black font-black py-3.5 rounded-2xl transition-all uppercase tracking-widest text-xs cursor-pointer shadow-lg shadow-emerald-500/10"
          >
            Cerrar Plan de Rotación
          </button>
        </div>
      </motion.div>
    </AnimatePresence>
  );
};
