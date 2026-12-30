import {
  Match,
  Player,
  Team,
  PlayerPosition,
  ScheduledRotationSwap,
  normalizePlayerPosition
} from '../types';
import { getMatchUncalledPlayerIds } from './matchUtils';

export const ROTATION_FORMATION_TARGETS: PlayerPosition[] = ['FIXO', 'ALA', 'ALA', 'PIVO'];

const PERM_4 = [
  [0, 1, 2, 3], [0, 1, 3, 2], [0, 2, 1, 3], [0, 2, 3, 1], [0, 3, 1, 2], [0, 3, 2, 1],
  [1, 0, 2, 3], [1, 0, 3, 2], [1, 2, 0, 3], [1, 2, 3, 0], [1, 3, 0, 2], [1, 3, 2, 0],
  [2, 0, 1, 3], [2, 0, 3, 1], [2, 1, 0, 3], [2, 1, 3, 0], [2, 3, 0, 1], [2, 3, 1, 0],
  [3, 0, 1, 2], [3, 0, 2, 1], [3, 1, 0, 2], [3, 1, 2, 0], [3, 2, 0, 1], [3, 2, 1, 0]
];

export const formatRotationMinutes = (minutes: number): string => {
  if (!Number.isFinite(minutes) || minutes <= 0) return '0:00';
  const mins = Math.floor(minutes);
  const secs = Math.round((minutes - mins) * 60);
  if (secs === 60) return `${mins + 1}:00`;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
};

export const formatRotationSeconds = (seconds: number): string => {
  if (!Number.isFinite(seconds) || seconds <= 0) return '0:00';
  const rounded = Math.round(seconds);
  const mins = Math.floor(rounded / 60);
  const secs = rounded % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
};

export const shortRoleLabel = (role?: string): string => {
  const norm = role ? normalizePlayerPosition(role) : '';
  if (norm === 'FIXO') return 'Cie';
  if (norm === 'ALA') return 'Ala';
  if (norm === 'PIVO') return 'Piv';
  if (norm === 'GK') return 'Por';
  return role || 'Lib';
};

export const isGoalkeeperPlayerHelper = (p: Partial<Player> | null | undefined, match?: Match | null): boolean => {
  if (!p) return false;
  if (normalizePlayerPosition(p.position) === 'GK') return true;
  if ((p as any).isGoalkeeper === true || (p as any).role === 'GK' || (p as any).role === 'POR') return true;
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
        if (label === 'GK' || label.includes('POR') || y >= 80) return true;
      }
    }
  }
  return false;
};

export interface RotationShiftStep {
  period: number; // 1-indexed
  timeStart: number; // absolute minutes from match start
  timeEnd: number; // absolute minutes from match start
  timeStartInPeriod: number; // minutes inside current period
  timeEndInPeriod: number; // minutes inside current period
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

export interface LiveRotationSeed {
  startPeriod: number; // 1-indexed current period
  startTimeInPeriodMin: number; // elapsed minutes inside startPeriod
  currentOnPitchIds: string[]; // exact outfield IDs currently on pitch (up to 4)
  timePlayedMin: Record<string, number>;
  currentStintMin: Record<string, number>;
  benchWaitMin: Record<string, number>;
  benchQueueOrder: Record<string, number>;
  pitchEntryOrder: Record<string, number>;
  periodEntriesCount: Record<string, number>;
  totalEntriesCount: Record<string, number>;
}

export interface RotationEngineParams {
  activeFieldPlayers: Player[];
  intervalMinutes: number;
  periodDuration: number;
  periods: number;
  baseMethodX: number;
  autoAdjustSwapCount: boolean;
  strengthById: Record<string, number>;
  forcedInitialStarters?: string[]; // optional 4 outfield player IDs for 0:00
  forcedPeriodStarters?: Record<number, string[]>; // optional 4 outfield player IDs per period (1-indexed)
  liveSeed?: LiveRotationSeed; // optional seed for mid-match dynamic recalculation
}

function getCombinations<T>(arr: T[], k: number): T[][] {
  if (k === 0) return [[]];
  if (arr.length === 0) return [];
  const head = arr[0];
  const tail = arr.slice(1);
  const withHead = getCombinations(tail, k - 1).map(c => [head, ...c]);
  const withoutHead = getCombinations(tail, k);
  return [...withHead, ...withoutHead];
}

function getPermutations(n: number): number[][] {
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
}

export function evaluateTacticalFormationForIds(
  pitchIds: string[],
  playerById: Record<string, Player>
) {
  if (pitchIds.length !== 4 || new Set(pitchIds).size !== 4) {
    return {
      tacticalCost: 1000000,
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
      const targetRole = ROTATION_FORMATION_TARGETS[slot];
      const player = playerById[pitchIds[perm[slot]]];
      const primary = normalizePlayerPosition(player?.position);
      const secondary = player?.secondaryPosition ? normalizePlayerPosition(player.secondaryPosition) : undefined;

      if (primary === targetRole) {
        permCost += 0;
        currentSlotMatches.push({ role: targetRole, isSecondary: false, matchType: 'OFFICIAL' });
      } else if (secondary === targetRole) {
        permCost += 1.0;
        currentSlotMatches.push({ role: targetRole, isSecondary: true, matchType: 'ALTERNATIVE' });
      } else if (primary === 'LIBRE') {
        permCost += 4.0;
        currentSlotMatches.push({ role: targetRole, isSecondary: false, matchType: 'LIBRE' });
      } else if (secondary === 'LIBRE') {
        permCost += 6.0;
        currentSlotMatches.push({ role: targetRole, isSecondary: true, matchType: 'LIBRE' });
      } else {
        permCost += 100000.0;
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
    assignments[pitchIds[bestPerm[slot]]] = bestSlotMatches[slot];
  }

  const formationQuality: 'OFFICIAL' | 'ALTERNATIVE' | 'IMPROVISED' =
    bestTotalCost === 0 ? 'OFFICIAL' : bestTotalCost < 1000.0 ? 'ALTERNATIVE' : 'IMPROVISED';

  return {
    tacticalCost: bestTotalCost,
    formationQuality,
    assignments
  };
}

export interface TacticalSlotLike {
  id?: string;
  x?: number;
  y?: number;
  label?: string;
}

const DEFAULT_OUTFIELD_SLOTS: TacticalSlotLike[] = [
  { id: 'POS_0', x: 50, y: 84, label: 'GK' },
  { id: 'POS_1', x: 50, y: 58, label: 'Cierre' },
  { id: 'POS_2', x: 18, y: 42, label: 'Ala Izq' },
  { id: 'POS_3', x: 82, y: 42, label: 'Ala Der' },
  { id: 'POS_4', x: 50, y: 18, label: 'Pívot' }
];

const inferSlotTargetRoles = (slot: TacticalSlotLike | undefined): {
  primary: PlayerPosition;
  altPrimary?: PlayerPosition;
  side?: 'IZQ' | 'DER';
} => {
  const rawLabel = String(slot?.label || '')
    .toUpperCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
  const x = typeof slot?.x === 'number' ? slot.x : 50;
  const y = typeof slot?.y === 'number' ? slot.y : 42;

  let side: 'IZQ' | 'DER' | undefined;
  if (/\bIZQ\b|\bI\b|IZQUIERD/.test(rawLabel) || x <= 38) side = 'IZQ';
  else if (/\bDER\b|\bD\b|DERECH/.test(rawLabel) || x >= 62) side = 'DER';

  if (rawLabel.includes('ALA') && rawLabel.includes('PIV')) {
    return { primary: 'ALA', altPrimary: 'PIVO', side };
  }
  if ((rawLabel.includes('CIERRE') || rawLabel.includes('FIXO') || rawLabel.includes('TANCA') || rawLabel.includes('ESCOLTA')) && !rawLabel.includes('PRESION')) {
    return { primary: 'FIXO', side };
  }
  if (rawLabel.includes('PIV')) {
    return { primary: 'PIVO', side };
  }
  if (rawLabel.includes('ALA') || rawLabel.includes('BANDA') || rawLabel.includes('ESQUINA')) {
    return { primary: 'ALA', side };
  }
  // Fallback from court vertical coordinate (higher y = closer to own goal)
  if (y >= 54) return { primary: 'FIXO', side };
  if (y <= 26) return { primary: 'PIVO', side };
  return { primary: 'ALA', side };
};

/**
 * Places the chosen goalkeeper strictly in slot 0 (POS_0) and arranges up to 4 outfield players
 * across slots 1..4 to best match their established positions:
 *   1. Primary position match (plus left/right side preference when available)
 *   2. Secondary position match
 *   3. LIBRE (wildcard)
 *   4. Remaining open slots ("donde quepan")
 */
export function arrangeLineupByPosition(
  gkId: string,
  outfieldIds: string[],
  players: Player[],
  tactics?: TacticalSlotLike[] | null
): string[] {
  const uniqueOutfield = Array.from(
    new Set(outfieldIds.filter(id => Boolean(id) && id !== gkId && id !== 'BENCH' && !id.startsWith('POS_')))
  ).slice(0, 4);

  if (uniqueOutfield.length === 0) {
    return [gkId || '', '', '', '', ''];
  }

  const slots = Array.isArray(tactics) && tactics.length >= 5 ? tactics : DEFAULT_OUTFIELD_SLOTS;
  const slotTargets = [1, 2, 3, 4].map(i => inferSlotTargetRoles(slots[i]));

  const playerMap = new Map<string, Player>();
  for (const p of players) {
    if (p && p.id) playerMap.set(p.id, p);
  }

  // Pad candidate list to 4 entries with empty strings so PERM_4 handles <4 outfield players cleanly
  const padded: string[] = [...uniqueOutfield];
  while (padded.length < 4) padded.push('');

  let bestCost = Infinity;
  let bestPerm = PERM_4[0];

  for (const perm of PERM_4) {
    let cost = 0;
    for (let slotIdx = 0; slotIdx < 4; slotIdx++) {
      const pid = padded[perm[slotIdx]];
      const target = slotTargets[slotIdx];
      if (!pid) {
        cost += 10;
        continue;
      }
      const p = playerMap.get(pid);
      const primary = normalizePlayerPosition(p?.position);
      const secondary = p?.secondaryPosition ? normalizePlayerPosition(p.secondaryPosition) : undefined;

      if (primary === target.primary) {
        cost += 0;
      } else if (target.altPrimary && primary === target.altPrimary) {
        cost += 0.25;
      } else if (secondary === target.primary) {
        cost += 1.0;
      } else if (target.altPrimary && secondary === target.altPrimary) {
        cost += 1.25;
      } else if (primary === 'LIBRE') {
        cost += 3.0;
      } else if (secondary === 'LIBRE') {
        cost += 4.0;
      } else if (primary === 'GK') {
        cost += 20.0;
      } else {
        cost += 100.0;
      }

      // Subtle left/right side preference when player and slot both specify a side
      if (p?.side && target.side) {
        cost += p.side === target.side ? -0.15 : 0.15;
      }

      // Deterministic tie-breaker preserving caller order
      cost += perm[slotIdx] * 0.001;
    }

    if (cost < bestCost) {
      bestCost = cost;
      bestPerm = perm;
    }
  }

  const orderedOutfield = bestPerm.map(idx => padded[idx]);
  return [gkId || '', orderedOutfield[0], orderedOutfield[1], orderedOutfield[2], orderedOutfield[3]];
}

export function computeRotationSchedule(params: RotationEngineParams): RotationShiftStep[] {
  const {
    activeFieldPlayers,
    intervalMinutes: interval,
    periodDuration,
    periods,
    baseMethodX: X,
    autoAdjustSwapCount,
    strengthById,
    forcedInitialStarters,
    forcedPeriodStarters,
    liveSeed
  } = params;

  const N = activeFieldPlayers.length;
  if (N < 4 || interval <= 0 || periodDuration <= 0 || periods <= 0) return [];

  const totalMatchTime = periods * periodDuration;
  const courtSpots = 4;
  const playerIds = activeFieldPlayers.map(p => p.id);
  const playerById: Record<string, Player> = {};
  const entriesCount: Record<string, number> = {};
  const periodEntriesCount: Record<string, number> = {};
  const timePlayed: Record<string, number> = {};
  const currentStintMinutes: Record<string, number> = {};
  const benchWaitMinutes: Record<string, number> = {};
  const benchQueueOrder: Record<string, number> = {};
  const pitchEntryOrder: Record<string, number> = {};

  activeFieldPlayers.forEach(p => {
    playerById[p.id] = p;
    entriesCount[p.id] = liveSeed?.totalEntriesCount[p.id] ?? 0;
    periodEntriesCount[p.id] = liveSeed?.periodEntriesCount[p.id] ?? 0;
    timePlayed[p.id] = liveSeed?.timePlayedMin[p.id] ?? 0;
    currentStintMinutes[p.id] = liveSeed?.currentStintMin[p.id] ?? 0;
    benchWaitMinutes[p.id] = liveSeed?.benchWaitMin[p.id] ?? 0;
    benchQueueOrder[p.id] = liveSeed?.benchQueueOrder[p.id] ?? 0;
    pitchEntryOrder[p.id] = liveSeed?.pitchEntryOrder[p.id] ?? 0;
  });

  let nextQueueTicket = Math.max(1, ...Object.values(benchQueueOrder)) + 1;
  let nextPitchTicket = Math.max(1, ...Object.values(pitchEntryOrder)) + 1;

  const targetAvgStrength = activeFieldPlayers.reduce((acc, p) => acc + (strengthById[p.id] ?? 5), 0) / Math.max(1, N);
  const isShortInterval = interval <= 3.51;
  const preferredMinStint = isShortInterval ? interval * 2 : interval;
  const hardMinStint = Math.max(0.1, Math.min(interval - 0.05, 3.0));

  const steps: RotationShiftStep[] = [];
  let currentOnPitch: string[] = [];
  let currentBench: string[] = [];
  let prevOnPitch: string[] = [];

  const startPeriodIdx = liveSeed ? Math.max(0, Math.min(periods - 1, liveSeed.startPeriod - 1)) : 0;

  for (let p = startPeriodIdx; p < periods; p++) {
    const pStart = p * periodDuration;
    const pEnd = (p + 1) * periodDuration;
    const isSeededStartPeriod = Boolean(liveSeed && p === startPeriodIdx);

    if (isSeededStartPeriod && liveSeed) {
      // Mid-match live recalculation: start strictly from real current on-pitch players
      const validSeeded = Array.from(new Set(liveSeed.currentOnPitchIds.filter(id => playerIds.includes(id)))).slice(0, 4);
      if (validSeeded.length < 4) {
        const fill = playerIds.filter(id => !validSeeded.includes(id));
        while (validSeeded.length < 4 && fill.length > 0) {
          validSeeded.push(fill.shift()!);
        }
      }
      currentOnPitch = validSeeded;
      currentBench = playerIds.filter(id => !currentOnPitch.includes(id));
    } else if (p === 0) {
      // Opening period: respect user-selected 4 starters if valid, else compute optimal 1-2-1 quartet
      const p1ForcedRaw = forcedPeriodStarters?.[1] ?? forcedInitialStarters;
      const validForced = Array.isArray(p1ForcedRaw)
        ? Array.from(new Set(p1ForcedRaw.filter(id => playerIds.includes(id)))).slice(0, 4)
        : [];

      let bestStarters: string[];
      if (validForced.length === 4) {
        bestStarters = validForced;
      } else {
        bestStarters = playerIds.slice(0, 4);
        const allStartersCombos = getCombinations(playerIds, 4);
        let minStarterCost = Infinity;
        for (const combo of allStartersCombos) {
          const tacticalEval = evaluateTacticalFormationForIds(combo, playerById);
          const avg = combo.reduce((s, id) => s + (strengthById[id] ?? 5), 0) / 4;
          const diff = Math.abs(avg - targetAvgStrength);
          const cost = (tacticalEval.tacticalCost * 100.0) + (diff * 2.0);
          if (cost < minStarterCost) {
            minStarterCost = cost;
            bestStarters = combo;
          }
        }
      }

      currentOnPitch = bestStarters.slice(0, 4);
      currentBench = playerIds.filter(id => !currentOnPitch.includes(id));
      currentOnPitch.forEach(id => {
        entriesCount[id] = 1;
        periodEntriesCount[id] = 1;
        currentStintMinutes[id] = 0;
        benchWaitMinutes[id] = 0;
        pitchEntryOrder[id] = nextPitchTicket++;
      });
      currentBench.forEach(id => {
        periodEntriesCount[id] = 0;
        benchWaitMinutes[id] = 0;
        benchQueueOrder[id] = nextQueueTicket++;
      });
    } else {
      // Period 2+: honor user-selected period starters if 4 valid IDs are provided, else prioritize least minutes + 1-2-1
      const pForcedRaw = forcedPeriodStarters?.[p + 1];
      const validForcedP = Array.isArray(pForcedRaw)
        ? Array.from(new Set(pForcedRaw.filter(id => playerIds.includes(id)))).slice(0, 4)
        : [];

      let bestStarters: string[];
      if (validForcedP.length === 4) {
        bestStarters = validForcedP;
      } else {
        const allCombos = getCombinations(playerIds, 4);
        let bestScore = Infinity;
        bestStarters = playerIds.slice(0, 4);

        for (const combo of allCombos) {
          const evalT = evaluateTacticalFormationForIds(combo, playerById);
          const timeSum = combo.reduce((s, id) => s + (timePlayed[id] || 0), 0);
          const avg = combo.reduce((s, id) => s + (strengthById[id] ?? 5), 0) / 4;
          const diff = Math.abs(avg - targetAvgStrength);
          const score = (evalT.tacticalCost * 100.0) + (timeSum * 20.0) + (diff * 2.0);
          if (score < bestScore) {
            bestScore = score;
            bestStarters = combo;
          }
        }
      }

      currentOnPitch = bestStarters.slice(0, 4);
      currentBench = playerIds.filter(id => !currentOnPitch.includes(id));
      currentOnPitch.forEach(id => {
        entriesCount[id] = (entriesCount[id] || 0) + 1;
        periodEntriesCount[id] = 1;
        currentStintMinutes[id] = 0;
        benchWaitMinutes[id] = 0;
        pitchEntryOrder[id] = nextPitchTicket++;
      });
      [...currentBench]
        .sort((a, b) => (timePlayed[a] || 0) - (timePlayed[b] || 0))
        .forEach(id => {
          periodEntriesCount[id] = 0;
          currentStintMinutes[id] = 0;
          benchWaitMinutes[id] = 0;
          benchQueueOrder[id] = nextQueueTicket++;
        });
    }

    // Determine starting clock inside this period (aligned to next interval tick when recalculating live)
    let curTime = pStart;
    if (isSeededStartPeriod && liveSeed && liveSeed.startTimeInPeriodMin > 0.01) {
      curTime = pStart + Math.min(periodDuration, liveSeed.startTimeInPeriodMin);
    }

    let maxStepsInPeriod = 60;
    while (curTime < pEnd - 0.01 && maxStepsInPeriod > 0) {
      maxStepsInPeriod--;
      const relCur = curTime - pStart;
      // Snap to clean interval grid inside the period (e.g. if live manual sub happened at 7:30 with 3:00 interval, next boundary is 9:00)
      let nextTime: number;
      if (isSeededStartPeriod && curTime === pStart + liveSeed!.startTimeInPeriodMin && relCur > 0.01) {
        const nextGridRel = (Math.floor(relCur / interval) + 1) * interval;
        const deltaToGrid = nextGridRel - relCur;
        // If less than 1.0 min away from the next grid mark, step through to the following mark so we don't emit a noisy immediate sub
        nextTime = deltaToGrid < 1.0 ? pStart + nextGridRel + interval : pStart + nextGridRel;
      } else {
        nextTime = curTime + interval;
      }

      if (nextTime > pEnd - 1.2) {
        nextTime = pEnd;
      }

      const isPeriodBoundary = Math.abs(nextTime - pEnd) < 0.01 && p < periods - 1;
      const stepDuration = Math.max(0.1, nextTime - curTime);

      const normalizedOnPitch = Array.from(new Set(currentOnPitch)).slice(0, 4);

      normalizedOnPitch.forEach(id => {
        timePlayed[id] = (timePlayed[id] || 0) + stepDuration;
        currentStintMinutes[id] = (currentStintMinutes[id] || 0) + stepDuration;
        benchWaitMinutes[id] = 0;
      });
      playerIds.forEach(id => {
        if (!normalizedOnPitch.includes(id)) {
          benchWaitMinutes[id] = (benchWaitMinutes[id] || 0) + stepDuration;
        }
      });

      const leaving = prevOnPitch.length > 0 ? prevOnPitch.filter(x => !normalizedOnPitch.includes(x)) : [];
      const entering = prevOnPitch.length > 0 ? normalizedOnPitch.filter(x => !prevOnPitch.includes(x)) : [];

      const pitchStrengthTotal = normalizedOnPitch.reduce((sum, id) => sum + (strengthById[id] ?? 5), 0);
      const pitchStrengthAverage = Math.round((pitchStrengthTotal / 4) * 10) / 10;
      const tacticalEval = evaluateTacticalFormationForIds(normalizedOnPitch, playerById);

      steps.push({
        period: p + 1,
        timeStart: curTime,
        timeEnd: nextTime,
        timeStartInPeriod: curTime - pStart,
        timeEndInPeriod: nextTime - pStart,
        onPitch: [...normalizedOnPitch],
        offPitch: playerIds.filter(id => !normalizedOnPitch.includes(id)),
        isPeriodBoundary,
        leaving,
        entering,
        pitchStrengthTotal,
        pitchStrengthAverage,
        tacticalCost: tacticalEval.tacticalCost,
        formationQuality: tacticalEval.formationQuality,
        roleAssignments: tacticalEval.assignments
      });

      prevOnPitch = [...normalizedOnPitch];

      const isLastStepOfPeriod = Math.abs(nextTime - pEnd) < 0.01;
      const remainingInPeriod = pEnd - nextTime;
      const nextStepDuration = Math.max(0.1, Math.min(interval, remainingInPeriod));
      const remainingInMatch = totalMatchTime - nextTime;

      if (!isLastStepOfPeriod && currentBench.length > 0) {
        const eligibleToLeave = normalizedOnPitch.filter(id => (currentStintMinutes[id] || 0) >= hardMinStint - 0.01);
        const strictEligible = normalizedOnPitch.filter(id => (currentStintMinutes[id] || 0) >= preferredMinStint - 0.05);
        const canEnter = remainingInMatch >= hardMinStint - 0.01 || p < periods - 1;

        if (canEnter && eligibleToLeave.length > 0) {
          const maxK = Math.min(courtSpots, eligibleToLeave.length, currentBench.length);
          const candidateKs: number[] = [];

          if (autoAdjustSwapCount) {
            for (let k = 0; k <= maxK; k++) candidateKs.push(k);
          } else {
            const fixedK = Math.min(X, maxK);
            if (fixedK > 0) candidateKs.push(fixedK);
          }

          let bestPair: { leavers: string[]; enterers: string[] } = { leavers: [], enterers: [] };
          let bestCost = Infinity;

          for (const k of candidateKs) {
            const leaverCombos = k === 0 ? [[]] : getCombinations(eligibleToLeave, k);
            const entererCombos = k === 0 ? [[]] : getCombinations(currentBench, k);

            for (const L of leaverCombos) {
              let shortStintCount = 0;
              if (isShortInterval) {
                for (const id of L) {
                  if ((currentStintMinutes[id] || 0) < preferredMinStint - 0.05) {
                    shortStintCount++;
                  }
                }
              }
              const shortStintPenalty = shortStintCount * 8500.0;

              for (const E of entererCombos) {
                const hypPitch = k === 0
                  ? normalizedOnPitch
                  : normalizedOnPitch.filter(id => !L.includes(id)).concat(E);

                if (hypPitch.length !== 4 || new Set(hypPitch).size !== 4) continue;
                const hypTactical = evaluateTacticalFormationForIds(hypPitch, playerById);
                const hypAvg = hypPitch.reduce((acc, id) => acc + (strengthById[id] ?? 5), 0) / 4;
                const balanceDiff = Math.abs(hypAvg - targetAvgStrength);

                const totalProjectedTimeAll = playerIds.reduce((sum, id) => {
                  return sum + (timePlayed[id] || 0) + (hypPitch.includes(id) ? nextStepDuration : 0);
                }, 0);
                const avgProjectedTime = totalProjectedTimeAll / Math.max(1, N);

                let timeEquityPenalty = 0;
                let maxProjTime = -Infinity;
                let minProjTime = Infinity;
                playerIds.forEach(id => {
                  const projectedTime = (timePlayed[id] || 0) + (hypPitch.includes(id) ? nextStepDuration : 0);
                  const dev = projectedTime - avgProjectedTime;
                  timeEquityPenalty += dev * dev;
                  if (projectedTime > maxProjTime) maxProjTime = projectedTime;
                  if (projectedTime < minProjTime) minProjTime = projectedTime;
                });
                const spreadPenalty = (maxProjTime - minProjTime) * 20.0;

                const hypBench = playerIds.filter(id => !hypPitch.includes(id));
                let benchWaitPenalty = 0;
                hypBench.forEach(id => {
                  const projWait = (benchWaitMinutes[id] || 0) + nextStepDuration;
                  benchWaitPenalty += projWait * projWait * 18.0;
                });

                let fifoBenchJumpPenalty = 0;
                for (const enteredId of E) {
                  const eWait = benchWaitMinutes[enteredId] || 0;
                  const eTicket = benchQueueOrder[enteredId] || 0;
                  for (const stillBenchId of hypBench) {
                    if (!currentBench.includes(stillBenchId)) continue;
                    const bWait = benchWaitMinutes[stillBenchId] || 0;
                    const bTicket = benchQueueOrder[stillBenchId] || 0;
                    if (bWait > eWait + 0.05 || (Math.abs(bWait - eWait) <= 0.05 && bTicket < eTicket)) {
                      fifoBenchJumpPenalty += 450.0;
                    }
                  }
                }

                let fifoPitchJumpPenalty = 0;
                const stayingOnPitch = normalizedOnPitch.filter(id => !L.includes(id));
                for (const leavingId of L) {
                  const lStint = currentStintMinutes[leavingId] || 0;
                  const lTicket = pitchEntryOrder[leavingId] || 0;
                  for (const stayId of stayingOnPitch) {
                    const sStint = currentStintMinutes[stayId] || 0;
                    const sTicket = pitchEntryOrder[stayId] || 0;
                    if (sStint > lStint + 0.05 || (Math.abs(sStint - lStint) <= 0.05 && sTicket < lTicket)) {
                      fifoPitchJumpPenalty += 250.0;
                    }
                  }
                }

                let enterPriority = 0;
                E.forEach(id => { enterPriority += (timePlayed[id] || 0) * 12.0; });
                let leavePriority = 0;
                L.forEach(id => { leavePriority -= (timePlayed[id] || 0) * 12.0; });

                let excessEntriesPenalty = 0;
                E.forEach(id => {
                  const nextPeriodEntries = (periodEntriesCount[id] || 0) + 1;
                  if (nextPeriodEntries >= 4) excessEntriesPenalty += 4500.0;
                  else if (nextPeriodEntries === 3 && isShortInterval) excessEntriesPenalty += 60.0;
                });

                const projectedStints: Record<string, number> = {};
                playerIds.forEach(id => {
                  projectedStints[id] = (entriesCount[id] || 0) + (E.includes(id) ? 1 : 0);
                });
                const stintValues = Object.values(projectedStints);
                const stintEquityPenalty = (Math.max(...stintValues) - Math.min(...stintValues)) * 18.0;

                let stintFatiguePenalty = 0;
                hypPitch.forEach(id => {
                  const projectedContinuous = (currentStintMinutes[id] || 0) + nextStepDuration;
                  if (projectedContinuous > preferredMinStint + 0.1 && currentBench.length > 0) {
                    stintFatiguePenalty += (projectedContinuous - preferredMinStint) * 45.0;
                  }
                });
                let stintFatigueBonus = 0;
                L.forEach(id => {
                  stintFatigueBonus -= (currentStintMinutes[id] || 0) * 6.0;
                });

                const methodDeviationPenalty = autoAdjustSwapCount
                  ? (k === 0 && strictEligible.length === 0 ? 0 : Math.abs(k - X) * 3.0)
                  : 0;

                const tacticalPenalty = hypTactical.tacticalCost * 100.0;

                const totalCost = tacticalPenalty +
                  shortStintPenalty +
                  excessEntriesPenalty +
                  benchWaitPenalty +
                  fifoBenchJumpPenalty +
                  fifoPitchJumpPenalty +
                  (timeEquityPenalty * 14.0) +
                  spreadPenalty +
                  enterPriority +
                  leavePriority +
                  stintEquityPenalty +
                  stintFatiguePenalty +
                  stintFatigueBonus +
                  methodDeviationPenalty +
                  (balanceDiff * 2.0);

                if (totalCost < bestCost) {
                  bestCost = totalCost;
                  bestPair = { leavers: L, enterers: E };
                }
              }
            }
          }

          const toLeave = bestPair.leavers;
          const toEnter = bestPair.enterers;

          if (toLeave.length > 0 && toEnter.length > 0) {
            toLeave.forEach(id => {
              currentStintMinutes[id] = 0;
              benchWaitMinutes[id] = 0;
              benchQueueOrder[id] = nextQueueTicket++;
            });
            toEnter.forEach(id => {
              entriesCount[id] = (entriesCount[id] || 0) + 1;
              periodEntriesCount[id] = (periodEntriesCount[id] || 0) + 1;
              currentStintMinutes[id] = 0;
              benchWaitMinutes[id] = 0;
              pitchEntryOrder[id] = nextPitchTicket++;
            });

            currentOnPitch = normalizedOnPitch.filter(id => !toLeave.includes(id)).concat(toEnter).slice(0, 4);
            currentBench = playerIds.filter(id => !currentOnPitch.includes(id));
          }
        }
      }

      curTime = nextTime;
    }
  }

  return steps;
}

export function buildSwapsFromSchedule(
  steps: RotationShiftStep[],
  activeFieldPlayers: Player[],
  source: 'PLAN' | 'AUTO_RECALC' = 'PLAN'
): ScheduledRotationSwap[] {
  const playerMap = new Map(activeFieldPlayers.map(p => [p.id, p]));
  const swaps: ScheduledRotationSwap[] = [];

  for (let idx = 1; idx < steps.length; idx++) {
    const prevStep = steps[idx - 1];
    const step = steps[idx];
    // Period transitions are handled as period starter alignments, not mid-play swaps
    if (prevStep.isPeriodBoundary) continue;

    const leavingIds = prevStep.onPitch.filter(id => !step.onPitch.includes(id));
    const enteringIds = step.onPitch.filter(id => !prevStep.onPitch.includes(id));
    if (leavingIds.length === 0 || enteringIds.length === 0) continue;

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

    const timeInPeriodSec = Math.round(step.timeStartInPeriod * 60);
    const absoluteTimeSec = Math.round(step.timeStart * 60);
    const timeFormatted = formatRotationMinutes(step.timeStart);

    for (let i = 0; i < pairCount; i++) {
      const outId = leavingIds[i];
      const inId = enteringIds[bestPerm[i]];
      const outPlayer = playerMap.get(outId);
      const inPlayer = playerMap.get(inId);
      const outRole = shortRoleLabel(prevStep.roleAssignments?.[outId]?.role || outPlayer?.position);
      const inRole = shortRoleLabel(step.roleAssignments?.[inId]?.role || inPlayer?.position);

      swaps.push({
        id: `rot_${step.period}_${timeInPeriodSec}_${inId}_${outId}`,
        period: step.period,
        timeInPeriodSec,
        absoluteTimeSec,
        timeFormatted,
        inId,
        inLabel: inPlayer ? `#${inPlayer.number} ${inPlayer.name}` : inId,
        inRole,
        outId,
        outLabel: outPlayer ? `#${outPlayer.number} ${outPlayer.name}` : outId,
        outRole,
        status: 'PENDING',
        source
      });
    }
  }

  return swaps;
}

export function resolveMyTeamInfo(match: Match | null | undefined, teams: Team[]) {
  if (!match) return { isLocal: true, myTeamId: null as string | null, lineupKey: 'lineupA' as const };
  const teamAObj = teams.find(tm => tm.id === match.teamAId);
  const teamBObj = teams.find(tm => tm.id === match.teamBId);
  const isTeamAOur = Boolean(teamAObj && !teamAObj.isRival);
  const isTeamBOur = Boolean(teamBObj && !teamBObj.isRival);
  let isLocal = match.isMyTeamLocal !== false;
  if (isTeamBOur && !isTeamAOur) isLocal = false;
  else if (isTeamAOur && !isTeamBOur) isLocal = true;
  return {
    isLocal,
    myTeamId: isLocal ? match.teamAId : match.teamBId,
    lineupKey: (isLocal ? 'lineupA' : 'lineupB') as 'lineupA' | 'lineupB'
  };
}

/**
 * Resolves the goalkeeper explicitly assigned for a given period in scheduledRotation
 * (falling back to initialGkId). Returns null when no explicit assignment exists.
 */
export function resolveActivePeriodGkId(
  match: Match | null | undefined,
  period?: number
): string | null {
  if (!match?.scheduledRotation) return null;
  const p = period ?? match.currentPeriod ?? 1;
  const explicitForPeriod = match.scheduledRotation.periodGkIds?.[p];
  if (explicitForPeriod) return explicitForPeriod;
  if (match.scheduledRotation.initialGkId) return match.scheduledRotation.initialGkId;
  return null;
}

/**
 * Computes real accumulated minutes, current continuous stint, bench wait time, and FIFO queue tickets
 * from the actual live match lineup & events — used for dynamic mid-match recalculation after manual swaps.
 */
export function deriveLiveOutfieldState(
  match: Match,
  players: Player[],
  teams: Team[],
  currentDurationInPeriodSec: number,
  activeGkIdOverride?: string | null
): {
  activeFieldPlayers: Player[];
  currentOnPitchOutfieldIds: string[];
  goalkeeperIds: Set<string>;
  redCardIds: Set<string>;
  seed: LiveRotationSeed;
  strengthById: Record<string, number>;
} {
  const { myTeamId, lineupKey } = resolveMyTeamInfo(match, teams);
  const removedSet = getMatchUncalledPlayerIds(match, players, teams);
  const redCardIds = new Set(
    (match.events || [])
      .filter(e => e.type === 'RED_CARD' && e.playerId)
      .map(e => e.playerId!)
  );

  const myLineupArr = Array.isArray(match[lineupKey]) ? match[lineupKey] : [];
  const myLineupSet = new Set(myLineupArr.filter(id => Boolean(id) && id !== 'BENCH' && !id.startsWith('POS_')));
  const seen = new Set<string>();

  const teamPlayers = players.filter(p => {
    if (!p || !p.id || seen.has(p.id)) return false;
    if (p.status === 'dropped' || redCardIds.has(p.id)) return false;
    const isOnPitch = myLineupSet.has(p.id);
    if (!isOnPitch && removedSet.has(p.id)) return false;
    const isLoanedToOther = Boolean(
      (p.status === 'loan_season' || p.status === 'loan_temporary') &&
      p.destinationTeamId &&
      p.destinationTeamId !== myTeamId
    );
    if (isLoanedToOther && !isOnPitch) return false;
    const belongsToMyTeam = p.teamId === myTeamId || p.destinationTeamId === myTeamId;
    if (!belongsToMyTeam && !isOnPitch) return false;
    seen.add(p.id);
    return true;
  });

  const goalkeeperIds = new Set<string>();
  const resolvedGkId = activeGkIdOverride !== undefined
    ? activeGkIdOverride
    : resolveActivePeriodGkId(match, match.currentPeriod || 1);

  if (resolvedGkId && teamPlayers.some(p => p.id === resolvedGkId)) {
    // Explicit period GK assignment: ONLY this player is treated as GK (natural GKs not in goal can rotate on field)
    goalkeeperIds.add(resolvedGkId);
  } else {
    teamPlayers.forEach(p => {
      if (isGoalkeeperPlayerHelper(p, match)) goalkeeperIds.add(p.id);
    });
  }

  const activeFieldPlayers = teamPlayers
    .filter(p => !goalkeeperIds.has(p.id))
    .map(p => {
      const primary = normalizePlayerPosition(p.position);
      const secNorm = p.secondaryPosition ? normalizePlayerPosition(p.secondaryPosition) : undefined;
      return {
        ...p,
        position: primary,
        secondaryPosition: secNorm && secNorm !== primary && secNorm !== 'GK' ? secNorm : undefined
      };
    });

  const outfieldIdSet = new Set(activeFieldPlayers.map(p => p.id));
  const currentOnPitchOutfieldIds = myLineupArr.filter(id => Boolean(id) && outfieldIdSet.has(id));

  const periodDuration = match.settings?.periodDuration || 25;
  const currentPeriod = match.currentPeriod || 1;
  const nowAbsSec = (currentPeriod - 1) * periodDuration * 60 + Math.max(0, currentDurationInPeriodSec);

  const timePlayedSec: Record<string, number> = {};
  const lastEnteredAbsSec: Record<string, number> = {};
  const lastExitedAbsSec: Record<string, number> = {};
  const benchQueueOrder: Record<string, number> = {};
  const pitchEntryOrder: Record<string, number> = {};
  const totalEntriesCount: Record<string, number> = {};
  const periodEntriesCount: Record<string, number> = {};
  const strengthById: Record<string, number> = {};

  activeFieldPlayers.forEach((p, idx) => {
    timePlayedSec[p.id] = 0;
    lastEnteredAbsSec[p.id] = currentOnPitchOutfieldIds.includes(p.id) ? (currentPeriod - 1) * periodDuration * 60 : -1;
    lastExitedAbsSec[p.id] = currentOnPitchOutfieldIds.includes(p.id) ? -1 : (currentPeriod - 1) * periodDuration * 60;
    benchQueueOrder[p.id] = idx + 1;
    pitchEntryOrder[p.id] = idx + 1;
    totalEntriesCount[p.id] = currentOnPitchOutfieldIds.includes(p.id) ? 1 : 0;
    periodEntriesCount[p.id] = currentOnPitchOutfieldIds.includes(p.id) ? 1 : 0;
    const rawStr = typeof p.strength === 'number' && !isNaN(p.strength) ? p.strength : 5;
    strengthById[p.id] = Math.max(0, Math.min(10, Math.round(rawStr)));
  });

  // Walk substitution events chronologically to compute accurate real play time & queue order
  let qTicket = activeFieldPlayers.length + 1;
  let pTicket = activeFieldPlayers.length + 1;
  const sortedEvents = [...(match.events || [])]
    .filter(e => e.type === 'SUBSTITUTION' || e.type === 'SUB_IN' || e.type === 'SUB_OUT')
    .map(e => ({
      e,
      absSec: ((e.period || 1) - 1) * periodDuration * 60 + Math.max(0, e.timestamp || 0)
    }))
    .sort((a, b) => a.absSec - b.absSec || (a.e.realTimestamp || 0) - (b.e.realTimestamp || 0));

  const initialLineupForTeam = lineupKey === 'lineupA' ? match.initialLineupA : match.initialLineupB;
  const runningOnPitch = new Set<string>(
    (initialLineupForTeam || [])
      .filter(Boolean)
      .filter(id => outfieldIdSet.has(id))
  );
  // Seed initial timers for detected starters
  const inEvent = new Map<string, number>();
  runningOnPitch.forEach(id => inEvent.set(id, 0));

  for (const { e, absSec } of sortedEvents) {
    if (absSec > nowAbsSec + 1) continue;
    const inId = (e.type === 'SUBSTITUTION' || e.type === 'SUB_IN') ? e.playerId : undefined;
    const outId = e.type === 'SUBSTITUTION' ? e.relatedPlayerId : (e.type === 'SUB_OUT' ? e.playerId : undefined);

    if (outId && outfieldIdSet.has(outId)) {
      const enteredAt = inEvent.get(outId);
      if (enteredAt !== undefined) {
        timePlayedSec[outId] = (timePlayedSec[outId] || 0) + Math.max(0, absSec - enteredAt);
        inEvent.delete(outId);
      }
      runningOnPitch.delete(outId);
      lastExitedAbsSec[outId] = absSec;
      benchQueueOrder[outId] = qTicket++;
    }
    if (inId && outfieldIdSet.has(inId)) {
      if (!inEvent.has(inId)) {
        inEvent.set(inId, absSec);
      }
      runningOnPitch.add(inId);
      lastEnteredAbsSec[inId] = absSec;
      pitchEntryOrder[inId] = pTicket++;
      totalEntriesCount[inId] = (totalEntriesCount[inId] || 0) + 1;
      if ((e.period || 1) === currentPeriod) {
        periodEntriesCount[inId] = (periodEntriesCount[inId] || 0) + 1;
      }
    }
  }

  // Close open stints up to nowAbsSec for players currently on pitch
  currentOnPitchOutfieldIds.forEach(id => {
    const startSec = inEvent.get(id);
    if (startSec !== undefined) {
      timePlayedSec[id] = (timePlayedSec[id] || 0) + Math.max(0, nowAbsSec - startSec);
    } else if ((timePlayedSec[id] || 0) === 0 && currentDurationInPeriodSec > 0) {
      timePlayedSec[id] = currentDurationInPeriodSec;
    }
  });

  const periodStartAbsSec = (currentPeriod - 1) * periodDuration * 60;
  const timePlayedMin: Record<string, number> = {};
  const currentStintMin: Record<string, number> = {};
  const benchWaitMin: Record<string, number> = {};

  activeFieldPlayers.forEach(p => {
    const isOn = currentOnPitchOutfieldIds.includes(p.id);
    timePlayedMin[p.id] = (timePlayedSec[p.id] || 0) / 60;
    if (isOn) {
      const enteredAt = Math.max(periodStartAbsSec, lastEnteredAbsSec[p.id] >= 0 ? lastEnteredAbsSec[p.id] : periodStartAbsSec);
      currentStintMin[p.id] = Math.max(0, (nowAbsSec - enteredAt) / 60);
      benchWaitMin[p.id] = 0;
    } else {
      const exitedAt = Math.max(periodStartAbsSec, lastExitedAbsSec[p.id] >= 0 ? lastExitedAbsSec[p.id] : periodStartAbsSec);
      benchWaitMin[p.id] = Math.max(0, (nowAbsSec - exitedAt) / 60);
      currentStintMin[p.id] = 0;
    }
  });

  return {
    activeFieldPlayers,
    currentOnPitchOutfieldIds,
    goalkeeperIds,
    redCardIds,
    strengthById,
    seed: {
      startPeriod: currentPeriod,
      startTimeInPeriodMin: Math.max(0, currentDurationInPeriodSec) / 60,
      currentOnPitchIds: currentOnPitchOutfieldIds,
      timePlayedMin,
      currentStintMin,
      benchWaitMin,
      benchQueueOrder,
      pitchEntryOrder,
      periodEntriesCount,
      totalEntriesCount
    }
  };
}
