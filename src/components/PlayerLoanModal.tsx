import React, { useState, useEffect } from 'react';
import { ArrowRightLeft, X, Check, Users, User, Shield, Undo2, ArrowRight, Sparkles, RefreshCw, AlertTriangle } from 'lucide-react';
import { Player, Team, Competition, ClubProfile, Match, getTeamFullLabel, getTeamCategoryWithLetter } from '../types';
import { cn } from '../lib/utils';
import { arePlayersMatchingByNameAndSurname } from '../lib/teamDeduplication';
import { validateLoanEligibility, resolveTeamSeason, resolveTeamCategoryInfo, resolvePlayerOriginTeam, isTeamInMyClub, getLoanBlockedShortLabel, isMixedOriginFemalePlayer, LoanEligibilityResult } from '../lib/loanRules';

interface PlayerLoanModalProps {
  isOpen: boolean;
  onClose: () => void;
  teams: Team[];
  players: Player[];
  competitions?: Competition[];
  matches?: Match[];
  clubProfile?: ClubProfile | null;
  onLoanPlayer: (playerIds: string[], targetTeamId: string, loanType: 'sporadic' | 'seasonal', startDate?: string, endDate?: string, mergeMapping?: Record<string, string>) => Promise<void>;
  onReturnPlayer: (playerId: string) => Promise<void>;
  onSyncLoans: () => Promise<void>;
  t: (key: any) => string;
  initialTargetTeamId?: string;
}

export const PlayerLoanModal: React.FC<PlayerLoanModalProps> = ({
  isOpen,
  onClose,
  teams,
  players,
  competitions = [],
  matches = [],
  clubProfile = null,
  onLoanPlayer,
  onReturnPlayer,
  onSyncLoans,
  t,
  initialTargetTeamId
}) => {
  const [sourceTeamFilter, setSourceTeamFilter] = useState<string>('ALL');
  const [selectedPlayerIds, setSelectedPlayerIds] = useState<string[]>([]);
  const [targetTeamId, setTargetTeamId] = useState<string>(initialTargetTeamId || '');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [loanType, setLoanType] = useState<'sporadic' | 'seasonal'>('sporadic');
  const [mergeMapping, setMergeMapping] = useState<Record<string, string>>({});
  const [validationError, setValidationError] = useState<string | null>(null);

  if (!isOpen) return null;

  const initialTargetTeam = initialTargetTeamId ? teams.find(tm => tm.id === initialTargetTeamId) : undefined;

  const selectedOriginAnchorTeam = selectedPlayerIds.length > 0
    ? (() => {
        const firstP = players.find(p => p.id === selectedPlayerIds[0]);
        return firstP ? resolvePlayerOriginTeam(firstP, teams) : undefined;
      })()
    : undefined;
  const selectedOriginSeason = selectedOriginAnchorTeam ? resolveTeamSeason(selectedOriginAnchorTeam, competitions, matches) : null;

  const handleTogglePlayer = (playerId: string) => {
    setValidationError(null);
    const candidateP = players.find(p => p.id === playerId);
    const candidateOrigin = candidateP ? resolvePlayerOriginTeam(candidateP, teams) : undefined;

    if (initialTargetTeam && candidateOrigin) {
      const check = validateLoanEligibility(candidateOrigin, initialTargetTeam, competitions, clubProfile, candidateP, matches);
      if (!check.allowed) {
        setValidationError(check.reason || 'Este jugador no cumple la normativa FCF para ser cedido a este equipo.');
        return;
      }
    }

    setSelectedPlayerIds(prev => {
      const isSelected = prev.includes(playerId);
      if (isSelected) {
        const next = prev.filter(id => id !== playerId);
        if (next.length === 0 && !initialTargetTeamId) {
          setTargetTeamId('');
        }
        return next;
      } else {
        if (prev.length > 0 && selectedOriginSeason && candidateOrigin) {
          const candSeason = resolveTeamSeason(candidateOrigin, competitions, matches);
          if (candSeason !== selectedOriginSeason) {
            setValidationError(`Todos los jugadores seleccionados deben pertenecer a la misma temporada (${selectedOriginSeason}).`);
            return prev;
          }
        }
        const next = [...prev, playerId];
        if (initialTargetTeamId) {
          setTargetTeamId(initialTargetTeamId);
        }
        return next;
      }
    });
  };

  // Filter club teams only (loans are strictly between teams of my club). Exclude the target team if pre-selected,
  // and when initialTargetTeamId is set, list source teams eligible at team level OR containing an eligible female-marked player.
  const localTeams = teams.filter(team => {
    if (!isTeamInMyClub(team, clubProfile)) return false;
    if (initialTargetTeam) {
      if (team.id === initialTargetTeam.id) return false;
      if (validateLoanEligibility(team, initialTargetTeam, competitions, clubProfile, null, matches).allowed) return true;
      return players.some(p => {
        if (p.teamId !== team.id && p.originalTeamId !== team.id) return false;
        const pOrigin = resolvePlayerOriginTeam(p, teams) || team;
        return validateLoanEligibility(pOrigin, initialTargetTeam, competitions, clubProfile, p, matches).allowed;
      });
    }
    return true;
  });

  // Filter club players who can be loaned (same season, <= target category & compatible gender when target is pre-selected)
  const localPlayers = players.filter(player => {
    const playerTeam = teams.find(t => t.id === player.teamId);
    if (!playerTeam || !isTeamInMyClub(playerTeam, clubProfile)) return false;

    const originTeam = resolvePlayerOriginTeam(player, teams);
    if (initialTargetTeam) {
      if (player.teamId === initialTargetTeam.id || originTeam?.id === initialTargetTeam.id) return false;
      if (!originTeam || !validateLoanEligibility(originTeam, initialTargetTeam, competitions, clubProfile, player, matches).allowed) {
        return false;
      }
    }

    if (sourceTeamFilter === 'ALL') return true;
    return player.teamId === sourceTeamFilter || player.originalTeamId === sourceTeamFilter;
  });

  // Filter players who belong to the selected source team but are currently loaned elsewhere
  const loanedOutPlayers = players.filter(player => {
    const isLoaned = !!player.originalTeamId && player.teamId !== player.originalTeamId;
    if (!isLoaned) return false;
    if (player.status !== 'loan_season' && player.status !== 'loan_temporary') return false;

    const belongsToSourceTeam = sourceTeamFilter === 'ALL'
      ? true
      : player.originalTeamId === sourceTeamFilter;
    return belongsToSourceTeam;
  });

  const selectedPlayers = players.filter(p => selectedPlayerIds.includes(p.id));
  const selectedTargetTeam = teams.find(t => t.id === targetTeamId);

  // Target teams in Step 2: ONLY club teams from the same season as selected players, with FCF category & gender eligibility status
  const allLocalNonRivalTeams = teams.filter(t => isTeamInMyClub(t, clubProfile));
  const candidateTargetTeams = selectedPlayers.length > 0
    ? allLocalNonRivalTeams
        .filter(team => {
          const isCurrentOrOrigin = selectedPlayers.some(p => p.teamId === team.id || p.originalTeamId === team.id);
          if (isCurrentOrOrigin) return false;
          // Enforce STRICT same-season filter (never show teams from other seasons)
          const targetSeason = resolveTeamSeason(team, competitions, matches);
          return selectedOriginSeason ? targetSeason === selectedOriginSeason : true;
        })
        .map(team => {
          let blockedResult: LoanEligibilityResult | null = null;
          for (const sp of selectedPlayers) {
            const origTeam = resolvePlayerOriginTeam(sp, teams);
            const check = validateLoanEligibility(origTeam, team, competitions, clubProfile, sp, matches);
            if (!check.allowed) {
              blockedResult = check;
              break;
            }
          }
          return { team, blockedReason: blockedResult?.reason || null, blockedResult };
        })
    : allLocalNonRivalTeams.map(team => ({ team, blockedReason: null as string | null, blockedResult: null as LoanEligibilityResult | null }));

  const targetTeamPlayers = targetTeamId ? players.filter(p => p.teamId === targetTeamId) : [];

  const normalizeStr = (s?: string) => (s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
  const getCleanNameKey = (s?: string) => normalizeStr(s).replace(/[^a-z0-9]/g, '');

  const getProbableMatch = (sourceP: Player, targetList: Player[]): Player | null => {
    if (!sourceP || !targetList || targetList.length === 0) return null;
    return targetList.find(tp => tp.id !== sourceP.id && arePlayersMatchingByNameAndSurname(sourceP, tp)) || null;
  };

  // Automatically link for fusion whenever target team and source players are selected
  // Crucially, never discard fusion based on dorsal; always merge when name and surname match
  useEffect(() => {
    if (!targetTeamId || selectedPlayerIds.length === 0) return;
    const targetPlayers = players.filter(p => p.teamId === targetTeamId);
    if (targetPlayers.length === 0) return;

    setMergeMapping(prev => {
      let changed = false;
      const updated = { ...prev };
      for (const pId of selectedPlayerIds) {
        if (!updated[pId]) {
          const sourceP = players.find(p => p.id === pId);
          if (sourceP) {
            const match = getProbableMatch(sourceP, targetPlayers);
            if (match) {
              updated[pId] = match.id;
              changed = true;
            }
          }
        }
      }
      return changed ? updated : prev;
    });
  }, [targetTeamId, selectedPlayerIds, players]);

  const handleConfirm = async () => {
    if (selectedPlayerIds.length === 0 || !targetTeamId || !selectedTargetTeam) return;
    setValidationError(null);
    for (const sp of selectedPlayers) {
      const originTeam = resolvePlayerOriginTeam(sp, teams);
      const check = validateLoanEligibility(originTeam, selectedTargetTeam, competitions, clubProfile, sp, matches);
      if (!check.allowed) {
        setValidationError(check.reason || 'Cesión no permitida según la normativa FCF.');
        return;
      }
    }
    setIsSubmitting(true);
    try {
      await onLoanPlayer(selectedPlayerIds, targetTeamId, loanType, undefined, undefined, mergeMapping);
      setSelectedPlayerIds([]);
      setMergeMapping({});
      setTargetTeamId('');
      onClose();
    } catch (err) {
      console.error('Error loaning players:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleReturn = async (playerId: string) => {
    setIsSubmitting(true);
    try {
      await onReturnPlayer(playerId);
      setSelectedPlayerIds(prev => {
        const next = prev.filter(id => id !== playerId);
        if (next.length === 0 && !initialTargetTeamId) {
          setTargetTeamId('');
        }
        return next;
      });
    } catch (err) {
      console.error('Error returning player:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[700] w-full h-[100dvh] bg-zinc-950 text-white flex flex-col overflow-hidden animate-in fade-in duration-150">
      <div className="max-w-4xl w-full mx-auto flex flex-col h-full overflow-hidden">
        
        {/* Header */}
        <div className="p-4 border-b border-white/10 flex items-center justify-between bg-zinc-950/80 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="p-2.5 rounded-xl bg-cyan-500/20 text-cyan-400 border border-cyan-500/30">
              <ArrowRightLeft size={20} />
            </div>
            <div>
              <h2 className="text-base font-black text-white uppercase tracking-wider">
                {t('loanPlayerTitle' as any) || 'Cesión de Jugadores'}
              </h2>
              <p className="text-xs text-zinc-400">
                {t('loanPlayerDesc' as any) || 'Ceder temporalmente jugadores a otro equipo local'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={async () => {
                setIsSubmitting(true);
                await onSyncLoans();
                setIsSubmitting(false);
              }}
              className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white text-[10px] font-bold border border-white/5 transition-colors mr-2"
              title="Sincronizar estados de cesión"
            >
              <RefreshCw size={14} className={isSubmitting ? "animate-spin" : ""} />
              <span>Sincronizar</span>
            </button>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 transition-colors"
            >
              <X size={20} />
            </button>
          </div>
        </div>

        <div className="p-4 sm:p-6 overflow-y-auto space-y-6 flex-1 text-white">

          <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/25 text-amber-200 text-xs flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <div>
              <span className="font-black uppercase tracking-wider text-amber-300">Normativa FCF de Cesiones: </span>
              Solo se permiten cesiones dentro de la <strong>misma temporada</strong>, hacia un equipo de la <strong>misma categoría o superior</strong> (ej. Cadete → Cadete o Juvenil; nunca Cadete → Infantil) y <strong>sin jugadores masculinos a equipos femeninos</strong>.
            </div>
          </div>

          {validationError && (
            <div className="p-3 rounded-xl bg-red-500/15 border border-red-500/40 text-red-200 text-xs flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
                <span className="font-bold">{validationError}</span>
              </div>
              <button type="button" onClick={() => setValidationError(null)} className="text-red-300 hover:text-white">
                <X size={14} />
              </button>
            </div>
          )}
          
          {/* Section: Currently Loaned Players (Recovery) - Show at top if any exist for the filtered team */}
          {loanedOutPlayers.length > 0 && (
            <div className="space-y-3 pb-6 border-b border-white/10">
              <label className="text-xs font-bold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                <Undo2 size={15} />
                {t('loanedOutPlayers' as any) || 'Jugadores Cedidos Actualmente (Fuera):'}
              </label>
              
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                {loanedOutPlayers.map((player) => {
                  const currentTeam = teams.find(t => t.id === player.teamId);
                  const originalTeam = teams.find(t => t.id === player.originalTeamId);
                  
                  return (
                    <div
                      key={`loaned_${player.id}`}
                      className="p-2.5 rounded-xl border bg-zinc-900/40 border-white/10 flex items-center gap-3 group"
                    >
                      <div className="relative w-10 h-10 rounded-full overflow-hidden border border-white/10 bg-zinc-800 shrink-0">
                        {player.photoUrl ? (
                          <img src={player.photoUrl} alt={player.name} className="w-full h-full object-cover grayscale opacity-60" referrerPolicy="no-referrer" />
                        ) : (
                          <span className="text-xs font-black text-zinc-500 flex items-center justify-center h-full">{player.number}</span>
                        )}
                      </div>
                      
                      <div className="flex-1 min-w-0">
                        <div className="text-[11px] font-bold truncate text-zinc-200">{player.name}</div>
                        <div className="text-[9px] text-zinc-500 font-medium truncate">
                          {originalTeam ? `${originalTeam.category || ''} ${originalTeam.letter || ''}`.trim() : 'Origen'} → <span className="text-cyan-400">{currentTeam ? `${currentTeam.category || ''} ${currentTeam.letter || ''}`.trim() : 'Destino'}</span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleReturn(player.id)}
                        disabled={isSubmitting}
                        className="p-2 rounded-lg bg-zinc-800 hover:bg-amber-500/20 text-zinc-400 hover:text-amber-400 transition-all border border-white/5 disabled:opacity-50"
                        title="Finalizar cesión y recuperar jugador"
                      >
                        <Undo2 size={14} />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Step 1: Filter & Select Player */}
          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <label className="text-xs font-bold uppercase tracking-wider text-cyan-400 flex items-center gap-1.5">
                <User size={15} />
                {initialTargetTeamId
                  ? (t('selectPlayerToLoanTo' as any) || `Selecciona los jugadores a ceder a ${teams.find(t => t.id === initialTargetTeamId)?.name || ''}:`)
                  : (t('selectPlayerToLoan' as any) || '1. Selecciona los jugadores a ceder:')}
              </label>

              {/* Source Team Filter */}
              <select
                value={sourceTeamFilter}
                onChange={(e) => {
                  setSourceTeamFilter(e.target.value);
                  setSelectedPlayerIds([]);
                  setTargetTeamId(initialTargetTeamId || '');
                }}
                className="bg-zinc-800 border border-white/10 rounded-lg px-2.5 py-1 text-xs text-zinc-200 font-medium focus:outline-none focus:border-cyan-500"
              >
                <option value="ALL">{t('allTeams' as any) || 'Todos los equipos locales'}</option>
                {localTeams.map(t => (
                  <option key={t.id} value={t.id}>{getTeamFullLabel(t)}</option>
                ))}
              </select>
            </div>

            {/* Players Grid */}
            {localPlayers.length === 0 ? (
              <div className="p-6 text-center border border-dashed border-white/10 rounded-xl bg-zinc-950/40 text-zinc-500 text-xs">
                {t('noPlayersFound' as any) || 'No hay jugadores disponibles en los equipos locales.'}
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5 max-h-[60vh] overflow-y-auto pr-1">
                {localPlayers.map((player) => {
                  const isSelected = selectedPlayerIds.includes(player.id);
                  const playerTeam = teams.find(t => t.id === player.teamId);
                  const originTeam = resolvePlayerOriginTeam(player, teams);
                  const playerSeason = originTeam ? resolveTeamSeason(originTeam, competitions, matches) : null;
                  const seasonBlocked = Boolean(!isSelected && selectedOriginSeason && playerSeason && playerSeason !== selectedOriginSeason);
                  const isCurrentlyLoaned = !!player.originalTeamId && player.originalTeamId !== player.teamId;
                  const originalTeam = isCurrentlyLoaned ? teams.find(t => t.id === player.originalTeamId) : null;

                  return (
                    <div
                      key={player.id}
                      onClick={() => {
                        if (seasonBlocked) {
                          setValidationError(`No se pueden mezclar jugadores de distintas temporadas (${selectedOriginSeason} vs ${playerSeason}).`);
                          return;
                        }
                        handleTogglePlayer(player.id);
                      }}
                      className={cn(
                        "relative p-2.5 rounded-xl border flex flex-col items-center justify-between gap-2 transition-all text-center group",
                        isSelected
                          ? "bg-cyan-950/80 border-cyan-400 ring-2 ring-cyan-400/50 shadow-lg shadow-cyan-950/50 scale-[1.02] cursor-pointer"
                          : seasonBlocked
                            ? "bg-zinc-950/30 border-white/5 opacity-45 cursor-not-allowed"
                            : "bg-zinc-950/60 hover:bg-zinc-800/80 border-white/10 hover:border-zinc-600 cursor-pointer"
                      )}
                    >
                      {/* Avatar */}
                      <div className="relative w-12 h-12 rounded-full overflow-hidden border-2 border-white/20 bg-zinc-800 flex items-center justify-center shrink-0">
                        {player.photoUrl ? (
                          <img src={player.photoUrl} alt={player.name} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                        ) : (
                          <span className="text-sm font-black text-white">{player.number}</span>
                        )}
                        <div className="absolute bottom-0 inset-x-0 bg-black/80 text-[9px] font-black text-cyan-300 text-center py-0.2">
                          #{player.number}
                        </div>
                      </div>

                      {/* Info */}
                      <div className="w-full truncate px-0.5">
                        <div className="text-xs font-bold truncate text-white flex items-center justify-center gap-1">
                          <span className="truncate">{player.name}</span>
                          {isMixedOriginFemalePlayer(player, originTeam || playerTeam, competitions) && (
                            <span className="shrink-0 px-1 py-0.2 rounded text-[8px] font-black bg-pink-500/20 text-pink-300 border border-pink-500/40 leading-tight">
                              FEM
                            </span>
                          )}
                        </div>
                        <div className="text-[10px] text-zinc-400 font-semibold truncate flex items-center justify-center gap-1 mt-0.5">
                          <span className="truncate max-w-[80px]">{playerTeam?.name || ''}</span>
                        </div>
                      </div>

                      {/* Loaned Badge / Action */}
                      {isCurrentlyLoaned && (
                        <div className="w-full pt-1 border-t border-white/5 flex flex-col items-center gap-1">
                          <span className="text-[9px] font-bold text-amber-400 bg-amber-500/10 px-1.5 py-0.5 rounded border border-amber-500/20 truncate max-w-full">
                            {t('loanedFrom' as any) || 'Cedido de'}: {originalTeam ? getTeamCategoryWithLetter(originalTeam) : 'Origen'}
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleReturn(player.id);
                            }}
                            className="text-[9px] font-bold text-zinc-300 hover:text-white bg-zinc-800 hover:bg-zinc-700 px-2 py-0.5 rounded flex items-center gap-1 transition-colors"
                            title={t('returnToOriginalTeam' as any) || 'Devolver a su equipo'}
                          >
                            <Undo2 size={10} />
                            {t('return' as any) || 'Devolver'}
                          </button>
                        </div>
                      )}

                      {/* Selection Checkmark */}
                      {isSelected && (
                        <div className="absolute top-1.5 right-1.5 bg-cyan-400 text-black rounded-full p-0.5 shadow-sm">
                          <Check size={12} strokeWidth={3} />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Step 2: Target Team Selection */}
          {selectedPlayers.length > 0 && !initialTargetTeamId && (
            <div className="space-y-3 pt-2 border-t border-white/10 animate-in fade-in duration-200">
              <label className="text-xs font-bold uppercase tracking-wider text-cyan-400 flex items-center gap-1.5">
                <Shield size={15} />
                {t('selectTargetTeam' as any) || '2. Selecciona el equipo de destino:'}
              </label>

              <div className="p-3 rounded-xl bg-zinc-950/60 border border-white/5 flex flex-col gap-2">
                <div className="text-[10px] uppercase font-black tracking-widest text-zinc-500">
                  {selectedPlayers.length === 1 ? 'Jugador seleccionado:' : 'Jugadores seleccionados:'}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {selectedPlayers.map(p => {
                    const pTeam = teams.find(t => t.id === p.teamId);
                    return (
                      <span key={p.id} className="text-xs bg-zinc-800 px-2 py-1 rounded-lg text-white font-bold flex items-center gap-1 border border-white/5">
                        <span className="text-cyan-400 font-extrabold">#{p.number}</span>
                        <span>{p.name}</span>
                        <span className="text-[10px] text-zinc-400">({pTeam?.name})</span>
                      </span>
                    );
                  })}
                </div>
                <div className="flex items-center gap-2 text-xs font-bold text-zinc-300 border-t border-white/5 pt-2 mt-1">
                  <span className="text-zinc-400">Destino:</span>
                  <ArrowRight size={14} className="text-cyan-400 shrink-0" />
                  <span className="text-xs font-black text-cyan-400">
                    {selectedTargetTeam ? getTeamFullLabel(selectedTargetTeam) : (t('selectTeamPrompt' as any) || 'Elige destino...')}
                  </span>
                </div>
              </div>

              {candidateTargetTeams.length === 0 ? (
                <div className="p-4 rounded-xl border border-dashed border-amber-500/30 bg-amber-500/5 text-amber-200 text-xs">
                  No hay otros equipos disponibles en la temporada <strong>{selectedOriginSeason || ''}</strong> para ceder a los jugadores seleccionados.
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {candidateTargetTeams.map(({ team, blockedReason, blockedResult }) => {
                    const isSelected = targetTeamId === team.id;
                    const teamCat = resolveTeamCategoryInfo(team, competitions);
                    const teamSeason = resolveTeamSeason(team, competitions, matches);
                    const isDisabled = Boolean(blockedReason);
                    return (
                      <button
                        key={team.id}
                        type="button"
                        disabled={isDisabled}
                        title={blockedReason || `${getTeamFullLabel(team)} • ${teamSeason}`}
                        onClick={() => {
                          if (!isDisabled) {
                            setValidationError(null);
                            setTargetTeamId(team.id);
                          }
                        }}
                        className={cn(
                          "p-3 rounded-xl border flex items-center gap-3 transition-all text-left",
                          isDisabled
                            ? "bg-zinc-950/30 border-white/5 text-zinc-500 opacity-50 cursor-not-allowed"
                            : isSelected
                              ? "bg-cyan-950/90 border-cyan-400 ring-2 ring-cyan-400/50 text-white shadow-md cursor-pointer"
                              : "bg-zinc-950/60 hover:bg-zinc-800 border-white/10 text-zinc-300 hover:text-white cursor-pointer"
                        )}
                      >
                        <div className="w-10 h-10 flex items-center justify-center font-bold text-sm shrink-0">
                          {team.logoUrl ? (
                            <img src={team.logoUrl} alt={team.name} className="w-full h-full object-contain drop-shadow-sm" referrerPolicy="no-referrer" />
                          ) : (
                            <div className="w-full h-full rounded-lg bg-zinc-800 flex items-center justify-center">
                              {team.name[0]}
                            </div>
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <span className="text-xs font-bold block truncate">{getTeamFullLabel(team)}</span>
                          <span className="text-[10px] text-zinc-400 block truncate">
                            {teamSeason} • {teamCat.label}
                          </span>
                          {isDisabled && (
                            <span className="inline-block mt-0.5 text-[9px] font-bold text-red-400">
                              {getLoanBlockedShortLabel(blockedResult)}
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
          {/* Step: Fusionar con jugador existente en equipo destino (Opcional) */}
          {selectedPlayers.length > 0 && targetTeamId && targetTeamPlayers.length > 0 && (
            <div className="space-y-3 pt-3 border-t border-white/10 animate-in fade-in duration-200">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                <label className="text-xs font-bold uppercase tracking-wider text-cyan-400 flex items-center gap-1.5">
                  <Sparkles size={15} className="text-amber-400" />
                  <span>Fusionar con jugador existente en destino (Opcional)</span>
                </label>
                <span className="text-[10px] text-zinc-400">
                  Unifica estadísticas y evita avatares duplicados
                </span>
              </div>

              <p className="text-xs text-zinc-400">
                Si el jugador ya fue importado o creado en el equipo destino (por ejemplo, desde actas de la FCF), selecciónalo abajo para unificar su historial y no tener dos fichas para la misma persona.
              </p>

              <div className="space-y-3">
                {selectedPlayers.map((player) => {
                  const probableMatch = getProbableMatch(player, targetTeamPlayers);
                  const selectedMergedId = mergeMapping[player.id] || '';
                  const mergedPlayerObj = targetTeamPlayers.find(p => p.id === selectedMergedId);

                  return (
                    <div key={`merge_${player.id}`} className="p-3 bg-zinc-950/80 rounded-xl border border-white/10 space-y-2">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-extrabold text-cyan-400 font-mono">#{player.number}</span>
                          <span className="text-xs font-bold text-white">{player.name}</span>
                        </div>
                        {selectedMergedId && (
                          <button
                            type="button"
                            onClick={() => {
                              setMergeMapping(prev => {
                                const next = { ...prev };
                                delete next[player.id];
                                return next;
                              });
                            }}
                            className="text-[10px] text-zinc-400 hover:text-white underline cursor-pointer"
                          >
                            Quitar fusión
                          </button>
                        )}
                      </div>

                      {/* Proposal suggestion banner - suggested by Name and Surnames */}
                      {probableMatch && selectedMergedId === probableMatch.id && (
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs">
                          <div className="flex items-center gap-1.5">
                            <Sparkles className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                            <span>
                              Fusión automática por coincidencia de nombre y apellidos: <strong>#{probableMatch.number} {probableMatch.name}</strong> en {selectedTargetTeam?.name || 'destino'}.
                              {probableMatch.number !== player.number && (
                                <span className="text-zinc-400 ml-1 font-normal">(dorsal en destino #{probableMatch.number})</span>
                              )}
                            </span>
                          </div>
                          <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-200 text-[10px] font-bold border border-emerald-500/40 shrink-0">
                            Vinculado
                          </span>
                        </div>
                      )}

                      {probableMatch && selectedMergedId !== probableMatch.id && (
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs">
                          <div className="flex items-center gap-1.5">
                            <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                            <span>
                              Coincidencia por Nombre y Apellidos: <strong>#{probableMatch.number} {probableMatch.name}</strong> en {selectedTargetTeam?.name || 'destino'}.
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => setMergeMapping(prev => ({ ...prev, [player.id]: probableMatch.id }))}
                            className="px-2.5 py-1 rounded-md bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 text-[10px] font-bold border border-amber-500/40 shrink-0 transition-all cursor-pointer active:scale-95"
                          >
                            Re-vincular
                          </button>
                        </div>
                      )}

                      {/* Target player selector */}
                      <div className="space-y-1">
                        <label className="text-[10px] text-zinc-400 font-bold block">
                          Seleccionar jugador de la plantilla del equipo destino a fusionar:
                        </label>
                        <select
                          value={selectedMergedId}
                          onChange={(e) => {
                            const val = e.target.value;
                            setMergeMapping(prev => {
                              const next = { ...prev };
                              if (!val) {
                                delete next[player.id];
                              } else {
                                next[player.id] = val;
                              }
                              return next;
                            });
                          }}
                          className="w-full bg-zinc-900 border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white font-medium focus:outline-none focus:border-cyan-500 cursor-pointer"
                        >
                          <option value="">Ninguno (Mantener como nuevo jugador cedido independiente)</option>
                          {targetTeamPlayers.map(tp => (
                            <option key={tp.id} value={tp.id}>
                              #{tp.number} {tp.name} {probableMatch?.id === tp.id ? '★ (Coincidencia por Nombre y Apellidos)' : ''}
                            </option>
                          ))}
                        </select>
                      </div>

                      {mergedPlayerObj && (
                        <div className="text-[11px] text-emerald-400 flex items-center gap-1.5 font-bold pt-0.5">
                          <Check size={13} className="text-emerald-400 stroke-[3]" />
                          <span>Se fusionará con #{mergedPlayerObj.number} {mergedPlayerObj.name} (se unifican estadísticas y se elimina duplicado).</span>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Step: Loan Type */}
          {selectedPlayers.length > 0 && targetTeamId && (
            <div className="space-y-3 pt-3 border-t border-white/10 animate-in fade-in duration-200">
              <label className="text-xs font-bold uppercase tracking-wider text-cyan-400 flex items-center gap-1.5">
                <Shield size={15} />
                <span>{t('selectLoanType' as any) || 'Modo de cesión:'}</span>
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setLoanType('sporadic')}
                  className={cn(
                    "p-3.5 rounded-2xl border text-left transition-all flex flex-col justify-between gap-2 cursor-pointer",
                    loanType === 'sporadic'
                      ? "bg-cyan-950/90 border-cyan-400 ring-2 ring-cyan-400/50 text-white shadow-lg"
                      : "bg-zinc-950/60 hover:bg-zinc-800 border-white/10 text-zinc-300 hover:text-white"
                  )}
                >
                  <div className="flex items-center justify-between w-full">
                    <span className="text-xs font-black uppercase text-cyan-300">
                      {t('sporadicLoan' as any) || t('loan_temporary' as any) || 'Cesión Puntual'}
                    </span>
                    <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">
                      1 Partido
                    </span>
                  </div>
                  <p className="text-[11px] text-zinc-400 leading-snug">
                    Válida únicamente para el próximo partido. Al finalizar el partido se solicitará la devolución al equipo de origen.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setLoanType('seasonal')}
                  className={cn(
                    "p-3.5 rounded-2xl border text-left transition-all flex flex-col justify-between gap-2 cursor-pointer",
                    loanType === 'seasonal'
                      ? "bg-cyan-950/90 border-cyan-400 ring-2 ring-cyan-400/50 text-white shadow-lg"
                      : "bg-zinc-950/60 hover:bg-zinc-800 border-white/10 text-zinc-300 hover:text-white"
                  )}
                >
                  <div className="flex items-center justify-between w-full">
                    <span className="text-xs font-black uppercase text-blue-300">
                      {t('seasonalLoan' as any) || t('loan_season' as any) || 'Cesión Temporada'}
                    </span>
                    <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-blue-500/20 text-blue-300 border border-blue-500/30">
                      Toda la Temporada
                    </span>
                  </div>
                  <p className="text-[11px] text-zinc-400 leading-snug">
                    Cesión permanente para el resto de la temporada actual. El jugador pasa a formar parte de la plantilla de destino.
                  </p>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-white/10 bg-zinc-950/80 flex items-center justify-end gap-3 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white text-xs font-bold transition-colors"
          >
            {t('cancel' as any) || 'Cancelar'}
          </button>

          <button
            type="button"
            disabled={selectedPlayerIds.length === 0 || !targetTeamId || isSubmitting}
            onClick={handleConfirm}
            className={cn(
              "px-5 py-2 rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-2 shadow-lg transition-all",
              selectedPlayerIds.length > 0 && targetTeamId && !isSubmitting
                ? "bg-cyan-500 hover:bg-cyan-400 text-black shadow-cyan-950/50 cursor-pointer active:scale-95"
                : "bg-zinc-800 text-zinc-500 cursor-not-allowed border border-white/5"
            )}
          >
            <Check size={16} strokeWidth={2.5} />
            {t('confirmLoan' as any) || 'Confirmar Cesión'}
          </button>
        </div>

      </div>
    </div>
  );
};
