import React, { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Check, Play, RotateCcw, Shield, Sparkles, Users, X } from 'lucide-react';
import { LiveAvatarSettings, Match, Player, Team, normalizePlayerPosition } from '../types';
import { PitchPlayer } from './FutsalPitch';
import { cn } from '../lib/utils';
import { formatTime, getMatchPlayerNumber, getMatchUncalledPlayerIds } from '../lib/matchUtils';
import {
  evaluateTacticalFormationForIds,
  isGoalkeeperPlayerHelper,
  resolveMyTeamInfo
} from '../lib/rotationEngine';

export interface PeriodStartersModalProps {
  isOpen: boolean;
  targetPeriod: number;
  fromBreak?: boolean;
  startTimerDefault?: boolean;
  match: Match;
  players: Player[];
  teams: Team[];
  currentMatchStats: Record<string, any>;
  avatarSettings?: LiveAvatarSettings;
  onClose: () => void;
  onConfirm: (selectedOutfieldIds: string[], selectedGkId: string, startTimer: boolean) => Promise<void> | void;
  onSkip: (startTimer: boolean) => Promise<void> | void;
}

function getCombinationsOfFour(ids: string[]): string[][] {
  const res: string[][] = [];
  const n = ids.length;
  for (let a = 0; a < n - 3; a++) {
    for (let b = a + 1; b < n - 2; b++) {
      for (let c = b + 1; c < n - 1; c++) {
        for (let d = c + 1; d < n; d++) {
          res.push([ids[a], ids[b], ids[c], ids[d]]);
        }
      }
    }
  }
  return res;
}

const isSecondaryGk = (p: Player): boolean => {
  if (!p.secondaryPosition) return false;
  return normalizePlayerPosition(p.secondaryPosition) === 'GK';
};

export const PeriodStartersModal: React.FC<PeriodStartersModalProps> = ({
  isOpen,
  targetPeriod,
  fromBreak = false,
  startTimerDefault = true,
  match,
  players,
  teams,
  currentMatchStats,
  avatarSettings,
  onClose,
  onConfirm,
  onSkip
}) => {
  const [selectedGkId, setSelectedGkId] = useState<string>('');
  const [selectedOutfieldIds, setSelectedOutfieldIds] = useState<string[]>([]);
  const [activeSlot, setActiveSlot] = useState<'GK' | 'FIELD'>('FIELD');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { myTeamId, lineupKey } = useMemo(() => resolveMyTeamInfo(match, teams), [match, teams]);
  const myTeamObj = useMemo(() => teams.find(tm => tm.id === myTeamId), [teams, myTeamId]);
  const isHome = match.isMyTeamLocal !== false ? lineupKey === 'lineupA' : lineupKey === 'lineupB';

  const {
    squadPlayers,
    allPlayerById,
    normalizedOutfieldById,
    currentPitchOutfieldIds,
    currentPitchGkId,
    recommendedGkId,
    recommendedFour,
    recommendationLabel
  } = useMemo(() => {
    const removedSet = getMatchUncalledPlayerIds(match, players, teams);
    const redCardIds = new Set(
      (match.events || [])
        .filter(e => e.type === 'RED_CARD' && e.playerId)
        .map(e => e.playerId!)
    );

    const rawLineup = Array.isArray(match[lineupKey]) ? match[lineupKey] : [];
    const lineupSet = new Set(rawLineup.filter(id => Boolean(id) && id !== 'BENCH' && !id.startsWith('POS_')));
    const seen = new Set<string>();
    const rawSquad: Player[] = [];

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
      rawSquad.push(p);
    });

    const getDorsal = (p: Player) => getMatchPlayerNumber(p.id, match, players) ?? p.number ?? 999;

    // Sort purely for visual convenience: primary GKs -> secondary GK -> rest by dorsal (NO lockout)
    const getGkPriority = (p: Player) => {
      if (normalizePlayerPosition(p.position) === 'GK') return 0;
      if (isSecondaryGk(p)) return 1;
      if (isGoalkeeperPlayerHelper(p, match)) return 0;
      return 2;
    };

    const sortedSquad = [...rawSquad].sort((a, b) => {
      const pDiff = getGkPriority(a) - getGkPriority(b);
      if (pDiff !== 0) return pDiff;
      return getDorsal(a) - getDorsal(b);
    });

    const byId: Record<string, Player> = {};
    const outfieldNormById: Record<string, Player> = {};
    sortedSquad.forEach(p => {
      byId[p.id] = p;
      const primary = normalizePlayerPosition(p.position);
      const sec = p.secondaryPosition ? normalizePlayerPosition(p.secondaryPosition) : undefined;
      outfieldNormById[p.id] = {
        ...p,
        position: primary,
        secondaryPosition: sec && sec !== primary && sec !== 'GK' ? sec : undefined
      };
    });

    const validSet = new Set(sortedSquad.map(p => p.id));

    // Resolve current on-pitch GK & 4 outfield from rawLineup (index 0 = GK slot, 1..4 = outfield)
    const plannedGkForPeriod = match.scheduledRotation?.periodGkIds?.[targetPeriod];
    const plannedP1Gk = targetPeriod === 1 ? match.scheduledRotation?.initialGkId : undefined;
    const rawLineupGk = rawLineup[0] && validSet.has(rawLineup[0]) ? rawLineup[0] : '';
    const firstNaturalGk = sortedSquad.find(p => normalizePlayerPosition(p.position) === 'GK')?.id
      || sortedSquad.find(p => isSecondaryGk(p))?.id
      || sortedSquad.find(p => isGoalkeeperPlayerHelper(p, match))?.id
      || '';

    const recGk = (plannedGkForPeriod && validSet.has(plannedGkForPeriod))
      ? plannedGkForPeriod
      : (plannedP1Gk && validSet.has(plannedP1Gk))
        ? plannedP1Gk
        : rawLineupGk || firstNaturalGk || '';

    const pitchGk = rawLineupGk || recGk;
    const pitchOutfield = Array.from(
      new Set(rawLineup.slice(1).filter(id => Boolean(id) && validSet.has(id) && id !== pitchGk))
    ).slice(0, 4);

    // Outfield pool for smart recommendation excludes recommended GK
    const recOutfieldPool = sortedSquad.filter(p => p.id !== recGk);
    const recOutfieldPoolSet = new Set(recOutfieldPool.map(p => p.id));

    let recFour: string[] = [];
    let recLabel = 'Recomendados (1-2-1)';

    const plannedForPeriod = match.scheduledRotation?.periodStarters?.[targetPeriod];
    const validPlannedForPeriod = Array.isArray(plannedForPeriod)
      ? Array.from(new Set(plannedForPeriod.filter(id => validSet.has(id) && id !== recGk))).slice(0, 4)
      : [];

    const validP1Initial = targetPeriod === 1 && Array.isArray(match.scheduledRotation?.initialStarters)
      ? Array.from(new Set(match.scheduledRotation!.initialStarters.filter(id => validSet.has(id) && id !== recGk))).slice(0, 4)
      : [];

    if (validPlannedForPeriod.length === 4) {
      recFour = validPlannedForPeriod;
      recLabel = 'Del plan de rotación';
    } else if (validP1Initial.length === 4) {
      recFour = validP1Initial;
      recLabel = 'Del plan de rotación';
    } else if (targetPeriod === 1 && pitchOutfield.length === 4 && pitchOutfield.every(id => recOutfieldPoolSet.has(id))) {
      recFour = pitchOutfield;
      recLabel = 'Alineación actual en pista';
    } else {
      // Prefer non-natural-GKs for auto 1-2-1 recommendation, falling back to full pool if squad is small
      const preferredNonGk = recOutfieldPool.filter(p => normalizePlayerPosition(p.position) !== 'GK');
      const pool = preferredNonGk.length >= 4 ? preferredNonGk : recOutfieldPool;
      if (pool.length >= 4) {
        const ids = pool.map(p => p.id);
        const combos = ids.length <= 14 ? getCombinationsOfFour(ids) : [ids.slice(0, 4)];
        let bestScore = Infinity;
        let bestCombo = ids.slice(0, 4);

        combos.forEach(combo => {
          const tactical = evaluateTacticalFormationForIds(combo, outfieldNormById);
          const totalSec = combo.reduce((sum, id) => sum + (currentMatchStats?.[id]?.timePlayed || 0), 0);
          const score = (tactical.tacticalCost * 100.0) + (totalSec / 60) * 20.0;
          if (score < bestScore) {
            bestScore = score;
            bestCombo = combo;
          }
        });

        recFour = bestCombo;
        recLabel = targetPeriod > 1 ? 'Menos minutos + 1-2-1' : 'Óptimos 1-2-1';
      } else {
        recFour = recOutfieldPool.slice(0, 4).map(p => p.id);
      }
    }

    return {
      squadPlayers: sortedSquad,
      allPlayerById: byId,
      normalizedOutfieldById: outfieldNormById,
      currentPitchOutfieldIds: pitchOutfield,
      currentPitchGkId: pitchGk,
      recommendedGkId: recGk,
      recommendedFour: recFour,
      recommendationLabel: recLabel
    };
  }, [match, players, teams, myTeamId, lineupKey, targetPeriod, currentMatchStats]);

  // Reset selection whenever opened for a target period
  useEffect(() => {
    if (!isOpen) return;
    setSelectedGkId(recommendedGkId);
    setSelectedOutfieldIds(recommendedFour);
    setActiveSlot(recommendedGkId ? 'FIELD' : 'GK');
    setIsSubmitting(false);
  }, [isOpen, targetPeriod, match.id]);

  const tacticalEval = useMemo(() => {
    if (selectedOutfieldIds.length !== 4) return null;
    return evaluateTacticalFormationForIds(selectedOutfieldIds, normalizedOutfieldById);
  }, [selectedOutfieldIds, normalizedOutfieldById]);

  const maxOutfieldCount = Math.min(4, Math.max(0, squadPlayers.length - (selectedGkId ? 1 : 0)));
  const totalSelectedCount = (selectedGkId ? 1 : 0) + selectedOutfieldIds.length;
  const totalTargetCount = Math.min(5, squadPlayers.length);
  const canConfirm = selectedOutfieldIds.length === maxOutfieldCount && !isSubmitting;

  const periodLabel = targetPeriod > 2 && match.settings?.overtimeDuration
    ? `Prórroga (${targetPeriod - 2}ª P)`
    : `${targetPeriod}ª Parte`;

  const getPlayerShortName = (id: string): string => {
    const p = allPlayerById[id];
    if (!p) return '';
    if (p.alias?.trim()) return p.alias.trim();
    const raw = (p.name || '').trim();
    if (raw.includes(',')) {
      const [sn, fn] = raw.split(',');
      return `${(fn || '').trim().split(/\s+/)[0] || ''} ${(sn || '').trim().split(/\s+/)[0] || ''}`.trim();
    }
    return raw.split(/\s+/).slice(0, 2).join(' ');
  };

  const getRoleBadge = (p: Player) => {
    const pos = normalizePlayerPosition(p.position);
    if (pos === 'GK') return 'POR';
    if (pos === 'FIXO') return 'CIE';
    if (pos === 'ALA') return 'ALA';
    if (pos === 'PIVO') return 'PIV';
    return 'LIB';
  };

  const handlePlayerClick = (id: string) => {
    const isGk = selectedGkId === id;
    const isField = selectedOutfieldIds.includes(id);

    if (activeSlot === 'GK') {
      if (isGk) {
        // Deselect GK
        setSelectedGkId('');
        return;
      }
      // Assign to GK; if player was in field, swap out cleanly with previous GK (or free slot)
      const prevGk = selectedGkId;
      if (isField) {
        setSelectedOutfieldIds(prev => {
          const idx = prev.indexOf(id);
          const next = [...prev];
          if (prevGk && prevGk !== id) {
            next[idx] = prevGk;
          } else {
            next.splice(idx, 1);
          }
          return next;
        });
      }
      setSelectedGkId(id);
      if (selectedOutfieldIds.length < 4) {
        setActiveSlot('FIELD');
      }
      return;
    }

    // activeSlot === 'FIELD'
    if (isField) {
      setSelectedOutfieldIds(prev => prev.filter(x => x !== id));
      return;
    }

    if (isGk) {
      // Move player from GK into field (if field has room)
      if (selectedOutfieldIds.length >= 4) return;
      setSelectedGkId('');
      setSelectedOutfieldIds(prev => [...prev, id]);
      return;
    }

    if (selectedOutfieldIds.length >= 4) return;
    setSelectedOutfieldIds(prev => [...prev, id]);
  };

  const selectedGkPlayer = selectedGkId ? allPlayerById[selectedGkId] : undefined;

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          data-testid="period-starters-modal"
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.98 }}
          transition={{ duration: 0.15 }}
          className="fixed inset-0 z-[800] w-full h-[100dvh] bg-zinc-950 text-white flex flex-col overflow-hidden select-none"
        >
          {/* Header Fullscreen */}
          <div className="bg-zinc-900/90 border-b border-white/10 px-4 sm:px-6 py-3.5 flex items-center justify-between gap-3 shrink-0 backdrop-blur-md">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 border bg-emerald-500/20 border-emerald-500/50 text-emerald-400 shadow-lg shadow-emerald-500/20">
                <Users className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h2 className="text-lg sm:text-xl font-black text-white uppercase tracking-tight truncate">
                  5 Iniciales • {periodLabel}
                </h2>
                <p className="text-zinc-400 text-xs mt-0.5 truncate">
                  {fromBreak ? 'Salida de descanso (0:00)' : 'Inicio de parte (0:00)'} • 1 POR + 4 Campo • {recommendationLabel}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 sm:gap-3 shrink-0">
              {tacticalEval && (
                <span
                  className={cn(
                    'hidden sm:inline-flex px-2.5 py-1 rounded-xl text-[10px] font-black uppercase tracking-wider border',
                    tacticalEval.formationQuality === 'OFFICIAL'
                      ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                      : tacticalEval.formationQuality === 'ALTERNATIVE'
                        ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                        : 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                  )}
                >
                  1-2-1 {tacticalEval.formationQuality === 'OFFICIAL' ? 'Ideal' : tacticalEval.formationQuality === 'ALTERNATIVE' ? 'Alternativo' : 'Improvisado'}
                </span>
              )}
              <span
                className={cn(
                  'px-3 py-1 rounded-xl text-xs font-black font-mono border',
                  canConfirm && selectedGkId
                    ? 'bg-emerald-500 text-black border-emerald-300'
                    : canConfirm
                      ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                      : 'bg-zinc-800 text-zinc-300 border-white/10'
                )}
              >
                {totalSelectedCount}/{totalTargetCount}
              </span>
              <button
                type="button"
                onClick={onClose}
                className="p-2 sm:p-2.5 hover:bg-white/10 active:scale-95 rounded-2xl text-zinc-400 hover:text-white transition-all cursor-pointer border border-white/5"
                title="Cerrar"
              >
                <X className="w-6 h-6" />
              </button>
            </div>
          </div>

          {/* 5 Iniciales Slot Bar + Top Controls */}
          <div className="border-b border-white/5 bg-zinc-900/40 px-4 sm:px-6 py-3 shrink-0 space-y-2.5">
            <div className="max-w-5xl mx-auto w-full flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedGkId(recommendedGkId);
                    setSelectedOutfieldIds(recommendedFour);
                    setActiveSlot('FIELD');
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-emerald-300 text-xs font-black uppercase tracking-wider transition-all cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Recomendados
                </button>
                {targetPeriod > 1 && currentPitchOutfieldIds.length === 4 && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedGkId(currentPitchGkId);
                      setSelectedOutfieldIds(currentPitchOutfieldIds);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 border border-white/10 text-zinc-200 text-xs font-black uppercase tracking-wider transition-all cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Mantener actuales
                  </button>
                )}
                {(selectedGkId || selectedOutfieldIds.length > 0) && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedGkId('');
                      setSelectedOutfieldIds([]);
                      setActiveSlot('GK');
                    }}
                    className="px-3 py-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-white/10 text-zinc-400 hover:text-white text-xs font-bold transition-all cursor-pointer"
                  >
                    Limpiar
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2 text-xs text-zinc-400">
                {tacticalEval && (
                  <span
                    className={cn(
                      'sm:hidden px-2 py-0.5 rounded-lg text-[10px] font-black uppercase tracking-wider border',
                      tacticalEval.formationQuality === 'OFFICIAL'
                        ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                        : tacticalEval.formationQuality === 'ALTERNATIVE'
                          ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                          : 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                    )}
                  >
                    1-2-1 {tacticalEval.formationQuality === 'OFFICIAL' ? 'Ideal' : tacticalEval.formationQuality === 'ALTERNATIVE' ? 'Alternativo' : 'Improvisado'}
                  </span>
                )}
                <span className="text-[11px] font-semibold">
                  Todos los convocados ({squadPlayers.length})
                </span>
              </div>
            </div>

            {/* Interactive 5-Slot Selector (1 POR + 4 CAMPO) */}
            <div className="max-w-5xl mx-auto w-full flex flex-wrap items-center gap-2">
              <button
                type="button"
                data-testid="period-slot-gk"
                onClick={() => setActiveSlot('GK')}
                className={cn(
                  'inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-black transition-all cursor-pointer',
                  activeSlot === 'GK'
                    ? 'bg-amber-500/25 border-amber-400 text-amber-200 ring-2 ring-amber-400/40'
                    : selectedGkId
                      ? 'bg-amber-500/10 border-amber-500/35 text-amber-300 hover:bg-amber-500/20'
                      : 'bg-zinc-900 border-dashed border-amber-500/40 text-amber-300/80 hover:bg-zinc-800'
                )}
              >
                <Shield className="w-3.5 h-3.5 shrink-0" />
                <span className="uppercase text-[10px] tracking-wider">POR</span>
                <span className="text-white font-bold truncate max-w-[120px]">
                  {selectedGkPlayer
                    ? `#${getMatchPlayerNumber(selectedGkPlayer.id, match, players) ?? selectedGkPlayer.number} ${getPlayerShortName(selectedGkPlayer.id)}`
                    : 'Elegir'}
                </span>
              </button>

              <button
                type="button"
                data-testid="period-slot-field"
                onClick={() => setActiveSlot('FIELD')}
                className={cn(
                  'inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-black transition-all cursor-pointer',
                  activeSlot === 'FIELD'
                    ? 'bg-emerald-500/25 border-emerald-400 text-emerald-200 ring-2 ring-emerald-400/40'
                    : selectedOutfieldIds.length === 4
                      ? 'bg-emerald-500/10 border-emerald-500/35 text-emerald-300 hover:bg-emerald-500/20'
                      : 'bg-zinc-900 border-dashed border-emerald-500/40 text-emerald-300/80 hover:bg-zinc-800'
                )}
              >
                <Users className="w-3.5 h-3.5 shrink-0" />
                <span className="uppercase text-[10px] tracking-wider">Campo</span>
                <span className="font-mono text-white">
                  {selectedOutfieldIds.length}/4
                </span>
              </button>

              <span className="text-[11px] text-zinc-400">
                {activeSlot === 'GK'
                  ? 'Pulsa cualquier jugador para asignarlo a portería (sin bloqueo por posición).'
                  : 'Pulsa cualquier jugador para añadirlo/quitarlo de los 4 de campo.'}
              </span>
            </div>
          </div>

          {/* Unified Roster Grid - Zero Position Lockout */}
          <div className="flex-1 overflow-y-auto px-4 sm:px-6 md:px-8 py-6 custom-scrollbar">
            <div className="max-w-5xl mx-auto w-full">
              {squadPlayers.length === 0 ? (
                <div className="bg-white/5 rounded-2xl p-8 text-center border border-white/10 max-w-md mx-auto my-8">
                  <p className="text-zinc-400 text-sm font-medium">
                    No hay jugadores convocados disponibles
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-7 justify-items-center gap-x-6 sm:gap-x-8 md:gap-x-10 gap-y-8 sm:gap-y-10 w-full py-2">
                  {squadPlayers.map(p => {
                    const isSelectedGk = selectedGkId === p.id;
                    const isSelectedField = selectedOutfieldIds.includes(p.id);
                    const isSelected = isSelectedGk || isSelectedField;
                    const isDisabled = activeSlot === 'FIELD' && !isSelectedField && selectedOutfieldIds.length >= 4;
                    const wasOnPitch = (currentPitchGkId === p.id || currentPitchOutfieldIds.includes(p.id)) && targetPeriod > 1;
                    const playedSec = currentMatchStats?.[p.id]?.timePlayed || 0;
                    const roleBadge = getRoleBadge(p);
                    const hasAltGk = normalizePlayerPosition(p.position) !== 'GK' && isSecondaryGk(p);

                    return (
                      <div
                        key={`period-starter-${p.id}`}
                        role="button"
                        tabIndex={isDisabled ? -1 : 0}
                        data-period-starter-id={p.id}
                        data-assigned-role={isSelectedGk ? 'GK' : isSelectedField ? 'FIELD' : 'NONE'}
                        aria-pressed={isSelected}
                        aria-disabled={isDisabled}
                        onClick={() => {
                          if (!isDisabled) handlePlayerClick(p.id);
                        }}
                        onKeyDown={(e) => {
                          if (!isDisabled && (e.key === 'Enter' || e.key === ' ')) {
                            e.preventDefault();
                            handlePlayerClick(p.id);
                          }
                        }}
                        className={cn(
                          'relative flex flex-col items-center transition-transform',
                          isDisabled
                            ? 'opacity-40 cursor-not-allowed'
                            : 'cursor-pointer hover:scale-110 active:scale-95'
                        )}
                      >
                        <div className="relative pointer-events-none">
                          <PitchPlayer
                            id={`period-starter-avatar-${p.id}`}
                            player={p}
                            isHome={isHome}
                            onSwap={() => {}}
                            isSelected={isSelected}
                            matchStats={currentMatchStats?.[p.id]}
                            matchEvents={match.events || []}
                            isOnPitch={false}
                            isGkPosition={isSelectedGk}
                            avatarSettings={avatarSettings}
                            currentMatchTime={match.duration}
                            disableStatusTrafficLight={true}
                            disableLayoutAnimation={true}
                            forceFullScale={true}
                            teamAvatarDisplayMode={myTeamObj?.avatarDisplayMode}
                            viewingTeamId={myTeamId}
                            matchPlayerNumber={getMatchPlayerNumber(p.id, match, players)}
                            matchId={match.id}
                          />
                          {isSelectedGk && (
                            <span className="absolute -top-1 -right-1 px-1.5 h-5 rounded-full bg-amber-400 text-black text-[9px] font-black uppercase flex items-center justify-center gap-0.5 shadow-lg border border-black/30 z-30">
                              <Shield className="w-2.5 h-2.5 fill-current" />
                              POR
                            </span>
                          )}
                          {isSelectedField && (
                            <span className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-emerald-400 text-black flex items-center justify-center shadow-lg border border-black/30 z-30">
                              <Check className="w-3 h-3 stroke-[3]" />
                            </span>
                          )}
                        </div>
                        <div className="mt-1.5 flex flex-wrap items-center justify-center gap-1 pointer-events-none">
                          {wasOnPitch && (
                            <span className="px-1.5 py-0.5 rounded bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 text-[8px] font-black uppercase">
                              Pista
                            </span>
                          )}
                          <span
                            className={cn(
                              'px-1.5 py-0.5 rounded text-[8px] font-black uppercase',
                              roleBadge === 'POR'
                                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                                : 'bg-white/10 text-zinc-300'
                            )}
                          >
                            {roleBadge}
                          </span>
                          {hasAltGk && (
                            <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30 text-[8px] font-black uppercase">
                              +POR
                            </span>
                          )}
                          <span className="text-[10px] font-mono text-zinc-400">
                            Jugado: <span className="text-zinc-200 font-bold">{formatTime(playedSec)}</span>
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Sticky Footer */}
          <div className="px-4 sm:px-6 py-4 border-t border-white/10 bg-zinc-900/90 backdrop-blur-md shrink-0">
            <div className="max-w-4xl mx-auto w-full space-y-2">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={!canConfirm}
                  onClick={async () => {
                    if (!canConfirm) return;
                    setIsSubmitting(true);
                    try {
                      await onConfirm(selectedOutfieldIds, selectedGkId, true);
                    } finally {
                      setIsSubmitting(false);
                    }
                  }}
                  className={cn(
                    'w-full py-3 px-4 rounded-2xl font-black text-xs sm:text-sm uppercase tracking-wider flex items-center justify-center gap-2 transition-all shadow-lg cursor-pointer',
                    canConfirm
                      ? 'bg-emerald-500 hover:bg-emerald-400 text-black shadow-emerald-950/40 active:scale-95'
                      : 'bg-zinc-800 text-zinc-500 border border-white/5 cursor-not-allowed'
                  )}
                >
                  <Play className="w-4 h-4 fill-current" />
                  Confirmar e iniciar crono
                </button>
                <button
                  type="button"
                  disabled={!canConfirm}
                  onClick={async () => {
                    if (!canConfirm) return;
                    setIsSubmitting(true);
                    try {
                      await onConfirm(selectedOutfieldIds, selectedGkId, false);
                    } finally {
                      setIsSubmitting(false);
                    }
                  }}
                  className={cn(
                    'w-full py-3 px-4 rounded-2xl font-black text-xs sm:text-sm uppercase tracking-wider transition-all border cursor-pointer',
                    canConfirm
                      ? 'bg-zinc-800 hover:bg-zinc-700 text-white border-white/15 active:scale-95'
                      : 'bg-zinc-900 text-zinc-600 border-white/5 cursor-not-allowed'
                  )}
                >
                  Solo alinear (0:00)
                </button>
              </div>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={async () => {
                  setIsSubmitting(true);
                  try {
                    await onSkip(startTimerDefault);
                  } finally {
                    setIsSubmitting(false);
                  }
                }}
                className="w-full py-1.5 text-[11px] font-bold text-zinc-400 hover:text-zinc-200 transition-colors cursor-pointer"
              >
                Omitir y continuar sin cambiar quinteto
              </button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
