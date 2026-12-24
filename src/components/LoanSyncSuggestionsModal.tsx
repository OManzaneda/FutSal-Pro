import React, { useState, useEffect } from 'react';
import { Player, Team, Competition, ClubProfile, Match } from '../types';
import { Sparkles, Check, X, AlertCircle, RefreshCw } from 'lucide-react';
import { useTranslation } from '../translations';
import { cn } from '../lib/utils';
import { isRealFcfId } from '../lib/playerDeduplication';
import {
  validateLoanEligibility,
  resolveTeamSeason,
  resolveTeamCategoryInfo,
  isTeamInMyClub,
  getLoanBlockedShortLabel,
  canInferFemaleMatchForLoanSync,
  hasExplicitPlayerGender,
} from '../lib/loanRules';

const resolveGroupCandidateForEligibility = (
  candidateSrc: Player,
  groupPlayers: Player[],
  teams: Team[],
  competitions: Competition[]
): Player => {
  if (hasExplicitPlayerGender(candidateSrc) === 'M') return candidateSrc;
  if (hasExplicitPlayerGender(candidateSrc) === 'F') return candidateSrc;
  const tSrc = teams.find(tm => tm.id === candidateSrc.teamId);
  const inferredFem = groupPlayers.some(other => {
    if (other.id === candidateSrc.id) return false;
    const tOther = teams.find(tm => tm.id === other.teamId);
    return canInferFemaleMatchForLoanSync(candidateSrc, tSrc, other, tOther, competitions);
  });
  return inferredFem ? { ...candidateSrc, gender: 'F', isFemenino: true } : candidateSrc;
};

export interface LoanSyncCandidateGroup {
  deduplicationKey: string;
  playerName: string;
  players: Player[]; // Player records found with same name across teams
}

export interface LoanDecision {
  groupKey: string;
  sourcePlayerId: string;
  sourceTeamId: string;
  targetTeamId: string;
  loanType: 'sporadic' | 'seasonal' | 'ignore';
  mergePlayerId?: string;
}

interface LoanSyncSuggestionsModalProps {
  isOpen: boolean;
  onClose: () => void;
  candidateGroups: LoanSyncCandidateGroup[];
  teams: Team[];
  competitions?: Competition[];
  matches?: Match[];
  clubProfile?: ClubProfile | null;
  onApplyAll: (decisions: LoanDecision[]) => Promise<void>;
}

const buildInitialDecisions = (
  candidateGroups: LoanSyncCandidateGroup[],
  teams: Team[],
  competitions: Competition[],
  clubProfile: ClubProfile | null,
  matches: Match[] = []
): Record<string, LoanDecision> => {
  const initial: Record<string, LoanDecision> = {};
  candidateGroups.forEach(group => {
    if (group.players.length >= 2) {
      // Order candidate players by FCF category rank ascending so lowest category is suggested as origin
      const sortedByRank = [...group.players].sort((a, b) => {
        const tA = teams.find(tm => tm.id === a.teamId);
        const tB = teams.find(tm => tm.id === b.teamId);
        const rA = resolveTeamCategoryInfo(tA, competitions).rank ?? 99;
        const rB = resolveTeamCategoryInfo(tB, competitions).rank ?? 99;
        return rA - rB;
      });

      let chosenSrc = sortedByRank[0];
      let chosenTgt: Player | undefined;

      for (const candidateSrc of sortedByRank) {
        const tSrc = teams.find(tm => tm.id === candidateSrc.teamId);
        const effectiveCandidateSrc = resolveGroupCandidateForEligibility(candidateSrc, group.players, teams, competitions);
        const validTgt = sortedByRank.find(candidateTgt => {
          if (candidateTgt.id === candidateSrc.id || candidateTgt.teamId === candidateSrc.teamId) {
            return false;
          }
          const tTgt = teams.find(tm => tm.id === candidateTgt.teamId);
          return validateLoanEligibility(tSrc, tTgt, competitions, clubProfile, effectiveCandidateSrc, matches).allowed;
        });
        if (validTgt) {
          chosenSrc = candidateSrc;
          chosenTgt = validTgt;
          break;
        }
      }

      const fallbackMergeTarget = group.players.find(p => p.id !== chosenSrc.id);
      initial[group.deduplicationKey] = {
        groupKey: group.deduplicationKey,
        sourcePlayerId: chosenSrc.id,
        sourceTeamId: chosenSrc.teamId,
        targetTeamId: chosenTgt ? chosenTgt.teamId : '',
        loanType: chosenTgt ? 'sporadic' : 'ignore',
        mergePlayerId: chosenTgt ? chosenTgt.id : fallbackMergeTarget?.id
      };
    }
  });
  return initial;
};

export const LoanSyncSuggestionsModal: React.FC<LoanSyncSuggestionsModalProps> = ({
  isOpen,
  onClose,
  candidateGroups,
  teams,
  competitions = [],
  matches = [],
  clubProfile = null,
  onApplyAll
}) => {
  const { t } = useTranslation();
  const [decisions, setDecisions] = useState<Record<string, LoanDecision>>(() =>
    buildInitialDecisions(candidateGroups, teams, competitions, clubProfile, matches)
  );

  const [isSubmitting, setIsSubmitting] = useState(false);

  const groupSignature = candidateGroups
    .map(g => `${g.deduplicationKey}:${g.players.map(p => p.id).join(',')}`)
    .join('|');

  useEffect(() => {
    if (!isOpen) return;
    setDecisions(buildInitialDecisions(candidateGroups, teams, competitions, clubProfile, matches));
  }, [isOpen, groupSignature]);

  if (!isOpen || candidateGroups.length === 0) return null;

  const updateDecision = (groupKey: string, partial: Partial<LoanDecision>) => {
    setDecisions(prev => {
      const current = prev[groupKey] || {
        groupKey,
        sourcePlayerId: '',
        sourceTeamId: '',
        targetTeamId: '',
        loanType: 'sporadic'
      };
      return {
        ...prev,
        [groupKey]: { ...current, ...partial }
      };
    });
  };

  const handleConfirmAll = async () => {
    setIsSubmitting(true);
    try {
      const allGroupPlayers = candidateGroups.flatMap(g => g.players);
      const validList = Object.values(decisions)
        .filter(d => {
          if (!d.sourcePlayerId) return false;
          if (d.loanType === 'ignore') return true;
          if (!d.targetTeamId || d.sourceTeamId === d.targetTeamId) return false;
          const srcTeam = teams.find(tm => tm.id === d.sourceTeamId);
          const tgtTeam = teams.find(tm => tm.id === d.targetTeamId);
          const srcGroup = candidateGroups.find(g => g.deduplicationKey === d.groupKey);
          const srcPlayer = (srcGroup?.players || allGroupPlayers).find(p => p.id === d.sourcePlayerId) || null;
          const effectiveSrcPlayer = srcPlayer && srcGroup
            ? resolveGroupCandidateForEligibility(srcPlayer, srcGroup.players, teams, competitions)
            : srcPlayer;
          return validateLoanEligibility(srcTeam, tgtTeam, competitions, clubProfile, effectiveSrcPlayer, matches).allowed;
        })
        .map(d => {
          if (d.loanType === 'ignore' && !d.mergePlayerId) {
            const srcGroup = candidateGroups.find(g => g.deduplicationKey === d.groupKey);
            const fallbackTarget = srcGroup?.players.find(p => p.id !== d.sourcePlayerId);
            return fallbackTarget ? { ...d, mergePlayerId: fallbackTarget.id } : d;
          }
          return d;
        });
      await onApplyAll(validList);
      onClose();
    } catch (err) {
      console.error('Error applying loan decisions:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[950] w-full h-[100dvh] bg-zinc-950 text-white flex flex-col overflow-hidden animate-in fade-in duration-200 select-none">
      
      {/* Header */}
      <div className="px-4 sm:px-8 py-4 border-b border-white/10 flex items-center justify-between bg-zinc-900/95 backdrop-blur-md shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-amber-500/15 border border-amber-500/30 text-amber-400 flex items-center justify-center font-black">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-black tracking-tight text-white uppercase flex items-center gap-2">
              <span>Sincronización de Cesiones</span>
              <span className="text-xs px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-400 border border-amber-500/30 font-mono font-bold">
                {candidateGroups.length} {candidateGroups.length === 1 ? 'coincidencia' : 'coincidencias'}
              </span>
            </h2>
            <p className="text-xs text-zinc-400">
              Se han detectado jugadores de tu club registrados en distintas plantillas de la misma temporada. Configura la vinculación según la normativa FCF (misma temporada, categoría igual o superior y sin jugadores masculinos a equipos femeninos):
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="p-2.5 rounded-xl text-zinc-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          title="Cerrar modal"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Body List */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-6 sm:px-8 space-y-5">
        <div className="max-w-4xl mx-auto space-y-4 pb-8">
          {candidateGroups.map((group) => {
            const dec = decisions[group.deduplicationKey] || {
              groupKey: group.deduplicationKey,
              sourcePlayerId: group.players[0]?.id || '',
              sourceTeamId: group.players[0]?.teamId || '',
              targetTeamId: '',
              loanType: 'sporadic'
            };

            const selectedSourcePlayer = group.players.find(p => p.id === dec.sourcePlayerId) || group.players[0];
            const effectiveSelectedSourcePlayer = selectedSourcePlayer
              ? resolveGroupCandidateForEligibility(selectedSourcePlayer, group.players, teams, competitions)
              : selectedSourcePlayer;
            const sourceTeam = teams.find(t => t.id === dec.sourceTeamId);
            const sourceSeason = sourceTeam ? resolveTeamSeason(sourceTeam, competitions, matches) : '';

            // Only allow target teams from my club in the SAME season, SAME OR HIGHER FCF category, and compatible FCF gender
            const availableTargetTeams = teams.filter(t =>
              isTeamInMyClub(t, clubProfile) &&
              t.id !== dec.sourceTeamId &&
              validateLoanEligibility(sourceTeam, t, competitions, clubProfile, effectiveSelectedSourcePlayer, matches).allowed
            );

            return (
              <div 
                key={group.deduplicationKey}
                className="bg-zinc-900/90 border border-white/10 rounded-2xl p-4 sm:p-5 space-y-4 shadow-xl relative overflow-hidden"
              >
                {/* Header of Candidate */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-white/10">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-full overflow-hidden border-2 border-amber-500/40 bg-zinc-800 shrink-0">
                      {selectedSourcePlayer?.photoUrl ? (
                        <img src={selectedSourcePlayer.photoUrl} alt={group.playerName} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center font-black text-amber-400 text-sm">
                          #{selectedSourcePlayer?.number || '?'}
                        </div>
                      )}
                    </div>
                    <div>
                      <h3 className="text-sm sm:text-base font-black uppercase text-white tracking-wide flex items-center gap-2 flex-wrap">
                        <span>{group.playerName}</span>
                        {hasExplicitPlayerGender(effectiveSelectedSourcePlayer) === 'F' && (
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-black bg-pink-500/20 text-pink-300 border border-pink-500/40">
                            FEM
                          </span>
                        )}
                      </h3>
                      <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                        {isRealFcfId(selectedSourcePlayer?.idFcf) && (
                          <span className="text-[9px] font-mono font-bold px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                            FCF: {selectedSourcePlayer?.idFcf}
                          </span>
                        )}
                        {sourceSeason && (
                          <span className="text-[9px] font-mono font-bold px-1.5 py-0.5 rounded bg-cyan-500/10 text-cyan-300 border border-cyan-500/20">
                            Temp. {sourceSeason}
                          </span>
                        )}
                        <span className="text-[10px] text-zinc-400">
                          Encontrado en {group.players.length} equipos del club
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => updateDecision(group.deduplicationKey, { loanType: 'sporadic' })}
                      className={cn(
                        "px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer flex items-center gap-1.5",
                        dec.loanType === 'sporadic'
                          ? "bg-cyan-500/20 border-cyan-500 text-cyan-300 ring-1 ring-cyan-500/40"
                          : "bg-zinc-800/60 border-white/5 text-zinc-400 hover:text-white"
                      )}
                    >
                      <span>Cesión Puntual</span>
                      <span className="text-[9px] font-mono px-1 py-0.2 rounded bg-cyan-900/60 text-cyan-200">1 Partido</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => updateDecision(group.deduplicationKey, { loanType: 'seasonal' })}
                      className={cn(
                        "px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer flex items-center gap-1.5",
                        dec.loanType === 'seasonal'
                          ? "bg-blue-500/20 border-blue-500 text-blue-300 ring-1 ring-blue-500/40"
                          : "bg-zinc-800/60 border-white/5 text-zinc-400 hover:text-white"
                      )}
                    >
                      <span>Cesión Temporada</span>
                      <span className="text-[9px] font-mono px-1 py-0.2 rounded bg-blue-900/60 text-blue-200">Permanente</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => updateDecision(group.deduplicationKey, {
                        loanType: 'ignore',
                        mergePlayerId: dec.mergePlayerId || group.players.find(p => p.id !== dec.sourcePlayerId)?.id
                      })}
                      className={cn(
                        "px-2.5 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer",
                        dec.loanType === 'ignore'
                          ? "bg-zinc-700/80 border-zinc-500 text-zinc-200"
                          : "bg-zinc-800/40 border-white/5 text-zinc-500 hover:text-zinc-300"
                      )}
                      title="Ignorar esta coincidencia y mantener jugadores independientes"
                    >
                      Ignorar
                    </button>
                  </div>
                </div>

                {/* Team Assignment Selectors */}
                {dec.loanType !== 'ignore' && (
                  <div className="space-y-3 pt-1">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {/* Source / Origin Team */}
                      <div className="space-y-1.5 bg-zinc-950/50 p-3 rounded-xl border border-white/5">
                        <label className="text-[10px] font-black uppercase tracking-wider text-amber-400 block">
                          Equipo de Origen (Plantilla Base):
                        </label>
                        <select
                          value={dec.sourcePlayerId}
                          onChange={(e) => {
                            const srcP = group.players.find(p => p.id === e.target.value);
                            if (srcP) {
                              const srcTeamObj = teams.find(t => t.id === srcP.teamId);
                              const effectiveSrcP = resolveGroupCandidateForEligibility(srcP, group.players, teams, competitions);
                              const validTargetsForSrc = teams.filter(t =>
                                isTeamInMyClub(t, clubProfile) &&
                                t.id !== srcP.teamId &&
                                validateLoanEligibility(srcTeamObj, t, competitions, clubProfile, effectiveSrcP, matches).allowed
                              );
                              const otherGroupTargetP = group.players.find(
                                p => p.id !== srcP.id && validTargetsForSrc.some(vt => vt.id === p.teamId)
                              );
                              const currentTargetStillValid =
                                dec.targetTeamId && validTargetsForSrc.some(vt => vt.id === dec.targetTeamId);
                              const newTargetTeamId =
                                otherGroupTargetP?.teamId ||
                                (currentTargetStillValid ? dec.targetTeamId : validTargetsForSrc[0]?.id || '');
                              const targetP = group.players.find(p => p.teamId === newTargetTeamId && p.id !== srcP.id);
                              updateDecision(group.deduplicationKey, {
                                sourcePlayerId: srcP.id,
                                sourceTeamId: srcP.teamId,
                                targetTeamId: newTargetTeamId,
                                mergePlayerId: targetP?.id || group.players.find(p => p.id !== srcP.id)?.id,
                                loanType: !newTargetTeamId ? 'ignore' : dec.loanType,
                              });
                            }
                          }}
                          className="w-full bg-zinc-900 border border-white/10 rounded-lg px-3 py-2 text-xs text-white font-bold focus:outline-none focus:border-amber-500 cursor-pointer"
                        >
                          {group.players.map(p => {
                            const tObj = teams.find(t => t.id === p.teamId);
                            const tSeason = tObj ? resolveTeamSeason(tObj, competitions, matches) : '';
                            return (
                              <option key={p.id} value={p.id}>
                                #{p.number} {p.name} - {tObj?.name || 'Equipo'} ({tObj?.category || ''} · {tSeason})
                              </option>
                            );
                          })}
                        </select>
                        <p className="text-[10px] text-zinc-400">
                          Equipo oficial donde pertenece la ficha del jugador.
                        </p>
                      </div>

                      {/* Target / Destination Team */}
                      <div className="space-y-1.5 bg-zinc-950/50 p-3 rounded-xl border border-white/5">
                        <label className="text-[10px] font-black uppercase tracking-wider text-cyan-400 block">
                          Equipo de Destino (Cesión):
                        </label>
                        <select
                          value={dec.targetTeamId}
                          onChange={(e) => {
                            const targetTId = e.target.value;
                            const targetP = group.players.find(p => p.teamId === targetTId);
                            updateDecision(group.deduplicationKey, {
                              targetTeamId: targetTId,
                              mergePlayerId: targetP?.id
                            });
                          }}
                          className="w-full bg-zinc-900 border border-white/10 rounded-lg px-3 py-2 text-xs text-white font-bold focus:outline-none focus:border-cyan-500 cursor-pointer"
                        >
                          <option value="">Seleccionar equipo de destino...</option>
                          {availableTargetTeams.map(t => {
                            const tSeason = resolveTeamSeason(t, competitions, matches);
                            return (
                              <option key={t.id} value={t.id}>
                                {t.name} ({t.category || 'Categoría'} · {tSeason}) {group.players.some(p => p.teamId === t.id) ? '★ (Ficha en esta plantilla)' : ''}
                              </option>
                            );
                          })}
                        </select>
                        <p className="text-[10px] text-zinc-400">
                          Equipo al que se cederá el jugador ({dec.loanType === 'sporadic' ? 'Cesión puntual para 1 partido' : 'Cesión para toda la temporada'}).
                        </p>
                      </div>
                    </div>

                    {!dec.targetTeamId && (() => {
                      const blockedCandidate = group.players
                        .filter(p => p.id !== selectedSourcePlayer?.id && p.teamId !== dec.sourceTeamId)
                        .map(p =>
                          validateLoanEligibility(
                            sourceTeam,
                            teams.find(t => t.id === p.teamId),
                            competitions,
                            clubProfile,
                            effectiveSelectedSourcePlayer,
                            matches
                          )
                        )
                        .find(res => !res.allowed);
                      return (
                        <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-200 text-[11px] flex items-center gap-2">
                          <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
                          <span>
                            <strong>{getLoanBlockedShortLabel(blockedCandidate)}:</strong>{' '}
                            {blockedCandidate?.reason || 'No hay ningún equipo de destino compatible en la misma temporada según la normativa FCF.'}
                          </span>
                        </div>
                      );
                    })()}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Footer */}
      <div className="px-4 sm:px-8 py-4 border-t border-white/10 bg-zinc-950/95 backdrop-blur-md flex items-center justify-between gap-4 shrink-0">
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white text-xs font-bold transition-colors cursor-pointer"
        >
          Cancelar
        </button>

        <button
          type="button"
          disabled={
            isSubmitting ||
            candidateGroups.length === 0 ||
            Object.values(decisions).some(d => d.loanType !== 'ignore' && !d.targetTeamId)
          }
          onClick={handleConfirmAll}
          className="px-6 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-2 bg-emerald-500 hover:bg-emerald-400 text-black shadow-lg shadow-emerald-500/20 disabled:opacity-50 cursor-pointer transition-all active:scale-95"
        >
          {isSubmitting ? (
            <>
              <RefreshCw className="w-4 h-4 animate-spin" />
              <span>Aplicando Vinculaciones...</span>
            </>
          ) : (
            <>
              <Check className="w-4 h-4 stroke-[3]" />
              <span>Aplicar Todas las Vinculaciones</span>
            </>
          )}
        </button>
      </div>

    </div>
  );
};
