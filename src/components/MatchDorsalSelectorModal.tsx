import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Shirt, AlertTriangle } from 'lucide-react';
import { Match, Player, Team, getTeamDisplayName } from '../types';
import { getMatchPlayerNumber } from '../lib/matchUtils';
import { cn } from '../lib/utils';

interface MatchDorsalSelectorModalProps {
  isOpen: boolean;
  match: Match | null;
  players: Player[];
  teams: Team[];
  matchRemovedPlayerIds: Set<string>;
  selectedPlayerForDorsalId: string | null;
  setSelectedPlayerForDorsalId: (id: string | null) => void;
  dorsalInputValue: string;
  setDorsalInputValue: (val: string) => void;
  onAssignPlayerNumber: (playerId: string, num: number | undefined) => void;
  onClose: () => void;
  t: (key: any, params?: any) => string;
}

export const MatchDorsalSelectorModal: React.FC<MatchDorsalSelectorModalProps> = ({
  isOpen,
  match,
  players,
  teams,
  matchRemovedPlayerIds,
  selectedPlayerForDorsalId,
  setSelectedPlayerForDorsalId,
  dorsalInputValue,
  setDorsalInputValue,
  onAssignPlayerNumber,
  onClose,
  t
}) => {
  return (
    <AnimatePresence>
      {isOpen && match && (() => {
        const myTeamId = match.isMyTeamLocal !== false ? match.teamAId : match.teamBId;
        const myTeamObj = teams.find(tm => tm.id === myTeamId);
        const calledUpPlayers = players
          .filter(p => p.teamId === myTeamId && p.status !== 'dropped' && !matchRemovedPlayerIds.has(p.id))
          .sort((a, b) => {
            const numA = getMatchPlayerNumber(a.id, match, players) ?? a.number;
            const numB = getMatchPlayerNumber(b.id, match, players) ?? b.number;
            return numA - numB;
          });

        const targetPlayer = selectedPlayerForDorsalId
          ? calledUpPlayers.find(p => p.id === selectedPlayerForDorsalId)
          : null;

        const effectiveNum = targetPlayer
          ? (getMatchPlayerNumber(targetPlayer.id, match, players) ?? targetPlayer.number)
          : null;

        const isOverridden = Boolean(
          targetPlayer &&
          match.playerNumbers &&
          typeof match.playerNumbers[targetPlayer.id] === 'number'
        );

        const numValue = parseInt(dorsalInputValue, 10);
        const isDuplicate = Boolean(
          targetPlayer &&
          !isNaN(numValue) &&
          calledUpPlayers.some(p => p.id !== targetPlayer.id && (getMatchPlayerNumber(p.id, match, players) ?? p.number) === numValue)
        );

        return (
          <div
            onClick={onClose}
            className="fixed inset-0 z-[400] flex items-center justify-center p-4 bg-black/90 backdrop-blur-md"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.94 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-zinc-900 border border-sky-400/30 rounded-3xl p-5 sm:p-6 max-w-md w-full shadow-2xl flex flex-col gap-4 max-h-[85vh]"
            >
              {/* Header */}
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-full bg-sky-500/20 text-sky-300 border border-sky-400/60 font-black text-sm flex items-center justify-center shrink-0 shadow-md">
                    <Shirt className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-base sm:text-lg font-black text-white uppercase tracking-wider truncate">
                      Dorsal del Partido
                    </h3>
                    <p className="text-[11px] text-zinc-400 truncate">
                      {getTeamDisplayName(myTeamObj) || t('myTeam')}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  className="p-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-400 hover:text-white transition-colors cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Player Edit Input Card */}
              {targetPlayer ? (
                <div className="bg-zinc-950/90 border border-sky-500/30 rounded-2xl p-4 flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-full bg-zinc-800 border border-white/15 overflow-hidden flex items-center justify-center shrink-0">
                        {targetPlayer.photoUrl ? (
                          <img src={targetPlayer.photoUrl} alt={targetPlayer.name} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                        ) : (
                          <span className="text-xs font-black text-zinc-400">#{effectiveNum}</span>
                        )}
                      </div>
                      <div className="min-w-0">
                        <h4 className="text-sm font-black text-white truncate">{targetPlayer.name}</h4>
                        <p className="text-[11px] text-zinc-400">
                          Dorsal en ficha: <span className="font-mono font-bold text-zinc-300">#{targetPlayer.number}</span>
                        </p>
                      </div>
                    </div>

                    {isOverridden && (
                      <button
                        type="button"
                        onClick={() => {
                          onAssignPlayerNumber(targetPlayer.id, undefined);
                          setDorsalInputValue('');
                        }}
                        className="px-2.5 py-1.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 border border-white/15 text-[10px] font-black uppercase tracking-wider text-sky-300 shrink-0 cursor-pointer transition-colors"
                        title={`Restablecer al dorsal original de ficha (#${targetPlayer.number})`}
                      >
                        Usar ficha (#{targetPlayer.number})
                      </button>
                    )}
                  </div>

                  {/* Number Input */}
                  <div className="flex items-center gap-2 mt-1">
                    <div className="relative flex-1">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500 font-mono font-bold text-sm">#</span>
                      <input
                        type="number"
                        min="1"
                        max="99"
                        placeholder={String(targetPlayer.number)}
                        value={dorsalInputValue}
                        onChange={(e) => setDorsalInputValue(e.target.value)}
                        className="w-full pl-7 pr-3 py-2 bg-zinc-900 border border-white/15 rounded-xl text-white font-mono font-bold text-sm focus:outline-none focus:border-sky-400 transition-colors"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const val = parseInt(dorsalInputValue, 10);
                        if (!isNaN(val) && val >= 1 && val <= 99) {
                          onAssignPlayerNumber(targetPlayer.id, val);
                        } else if (dorsalInputValue.trim() === '') {
                          onAssignPlayerNumber(targetPlayer.id, undefined);
                        }
                      }}
                      disabled={dorsalInputValue.trim() !== '' && (isNaN(numValue) || numValue < 1 || numValue > 99)}
                      className="px-4 py-2 bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-black font-black text-xs uppercase tracking-wider rounded-xl transition-colors cursor-pointer shrink-0"
                    >
                      Guardar
                    </button>
                  </div>

                  {isDuplicate && (
                    <div className="flex items-center gap-1.5 text-[11px] text-amber-400 bg-amber-500/10 border border-amber-500/20 px-2.5 py-1.5 rounded-xl">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      <span>Atención: Este dorsal ya pertenece a otro convocado en este partido.</span>
                    </div>
                  )}
                </div>
              ) : (
                <div className="bg-zinc-950/90 border border-white/10 rounded-2xl p-3 text-center">
                  <p className="text-xs text-zinc-400">
                    Selecciona un jugador de la lista para cambiar su dorsal en este partido
                  </p>
                </div>
              )}

              {/* Called-up Players List */}
              <div className="overflow-y-auto space-y-1.5 pr-1 custom-scrollbar max-h-[42vh]">
                <div className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider px-1">
                  Convocados ({calledUpPlayers.length})
                </div>
                {calledUpPlayers.length > 0 ? (
                  calledUpPlayers.map(p => {
                    const pMatchNum = getMatchPlayerNumber(p.id, match, players) ?? p.number;
                    const pIsOverridden = match.playerNumbers && typeof match.playerNumbers[p.id] === 'number';
                    const isSelected = targetPlayer?.id === p.id;

                    return (
                      <div
                        key={p.id}
                        onClick={() => {
                          setSelectedPlayerForDorsalId(p.id);
                          setDorsalInputValue(pIsOverridden ? String(pMatchNum) : '');
                        }}
                        className={cn(
                          "w-full flex items-center justify-between gap-3 p-2.5 rounded-2xl border transition-all text-left cursor-pointer active:scale-[0.99]",
                          isSelected
                            ? "bg-sky-500/15 border-sky-400/70 shadow-md shadow-sky-950/20"
                            : "bg-zinc-950/60 border-white/5 hover:border-white/20 hover:bg-zinc-800/60"
                        )}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-9 h-9 rounded-full bg-zinc-800 border border-white/15 overflow-hidden flex items-center justify-center shrink-0">
                            {p.photoUrl ? (
                              <img src={p.photoUrl} alt={p.name} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                            ) : (
                              <span className="text-xs font-black text-zinc-400">#{pMatchNum}</span>
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="text-xs font-mono font-black text-sky-400">#{pMatchNum}</span>
                              <span className="text-xs sm:text-sm font-black text-white truncate">{p.name}</span>
                            </div>
                            <div className="flex items-center gap-1.5 mt-0.5">
                              <span className="text-[10px] font-bold uppercase text-zinc-400">
                                {t(p.position.toLowerCase() as any)}
                              </span>
                              {pIsOverridden && (
                                <span className="text-[9px] font-black uppercase px-1.5 py-0.2 rounded bg-sky-500/20 text-sky-300 border border-sky-400/40">
                                  Modificado (Ficha #{p.number})
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedPlayerForDorsalId(p.id);
                            setDorsalInputValue(pIsOverridden ? String(pMatchNum) : '');
                          }}
                          className="px-2 py-1 bg-zinc-800 hover:bg-zinc-700 border border-white/10 rounded-xl text-[10px] font-bold text-zinc-300 transition-colors"
                        >
                          Editar
                        </button>
                      </div>
                    );
                  })
                ) : (
                  <div className="text-center py-6 text-xs text-zinc-500 italic">
                    No hay jugadores convocados disponibles
                  </div>
                )}
              </div>
            </motion.div>
          </div>
        );
      })()}
    </AnimatePresence>
  );
};
