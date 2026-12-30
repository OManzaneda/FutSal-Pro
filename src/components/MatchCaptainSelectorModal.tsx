import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X } from 'lucide-react';
import { Match, Player, Team, getTeamDisplayName } from '../types';
import { cn } from '../lib/utils';

interface MatchCaptainSelectorModalProps {
  isOpen: boolean;
  match: Match | null;
  players: Player[];
  teams: Team[];
  matchRemovedPlayerIds: Set<string>;
  effectiveMatchCaptainId: string | null | undefined;
  onAssignCaptain: (playerId: string | undefined) => void;
  onClose: () => void;
  t: (key: any, params?: any) => string;
}

export const MatchCaptainSelectorModal: React.FC<MatchCaptainSelectorModalProps> = ({
  isOpen,
  match,
  players,
  teams,
  matchRemovedPlayerIds,
  effectiveMatchCaptainId,
  onAssignCaptain,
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
          .sort((a, b) => a.number - b.number);
        const currentCaptainObj = effectiveMatchCaptainId
          ? calledUpPlayers.find(p => p.id === effectiveMatchCaptainId)
          : null;
        const fichaCaptainObj = calledUpPlayers.find(p => p.isCaptain);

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
              className="bg-zinc-900 border border-amber-400/30 rounded-3xl p-5 sm:p-6 max-w-md w-full shadow-2xl flex flex-col gap-4 max-h-[85vh]"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-full bg-amber-400 text-black font-black text-sm flex items-center justify-center border-2 border-zinc-950 shadow-md shrink-0">
                    C
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-base sm:text-lg font-black text-white uppercase tracking-wider truncate">
                      Capitán del Partido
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

              {/* Active Captain Banner */}
              <div className="bg-zinc-950/90 border border-white/10 rounded-2xl p-3 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                    {match.captainId ? 'Asignado para este partido' : 'Por defecto según ficha'}
                  </div>
                  <div className="text-xs sm:text-sm font-black text-amber-300 truncate mt-0.5">
                    {currentCaptainObj
                      ? `#${currentCaptainObj.number} ${currentCaptainObj.name}`
                      : 'Sin capitán asignado'}
                  </div>
                </div>

                {match.captainId && (
                  <button
                    type="button"
                    onClick={() => {
                      onAssignCaptain(undefined);
                      onClose();
                    }}
                    className="px-2.5 py-1.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 border border-white/15 text-[10px] font-black uppercase tracking-wider text-zinc-200 shrink-0 cursor-pointer transition-colors"
                    title={fichaCaptainObj ? `Volver a ${fichaCaptainObj.name} (ficha)` : 'Quitar asignación de este partido'}
                  >
                    {fichaCaptainObj ? `Usar ficha (#${fichaCaptainObj.number})` : 'Quitar'}
                  </button>
                )}
              </div>

              {/* Called-up Players List */}
              <div className="overflow-y-auto space-y-1.5 pr-1 custom-scrollbar max-h-[48vh]">
                {calledUpPlayers.length > 0 ? (
                  calledUpPlayers.map(p => {
                    const isActiveCap = p.id === effectiveMatchCaptainId;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          onAssignCaptain(p.id);
                          onClose();
                        }}
                        className={cn(
                          "w-full flex items-center justify-between gap-3 p-2.5 rounded-2xl border transition-all text-left cursor-pointer active:scale-[0.99]",
                          isActiveCap
                            ? "bg-amber-500/15 border-amber-400/70 shadow-md shadow-amber-950/20"
                            : "bg-zinc-950/60 border-white/5 hover:border-white/20 hover:bg-zinc-800/60"
                        )}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-9 h-9 rounded-full bg-zinc-800 border border-white/15 overflow-hidden flex items-center justify-center shrink-0">
                            {p.photoUrl ? (
                              <img src={p.photoUrl} alt={p.name} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                            ) : (
                              <span className="text-xs font-black text-zinc-400">#{p.number}</span>
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="text-xs font-mono font-black text-amber-400">#{p.number}</span>
                              <span className="text-xs sm:text-sm font-black text-white truncate">{p.name}</span>
                            </div>
                            <div className="flex items-center gap-1.5 mt-0.5">
                              <span className="text-[10px] font-bold uppercase text-zinc-400">
                                {t(p.position.toLowerCase() as any)}
                              </span>
                              {p.isCaptain && (
                                <span className="text-[9px] font-black uppercase px-1.5 py-0.2 rounded bg-zinc-800 text-amber-300 border border-amber-400/30">
                                  Ficha
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        {isActiveCap && (
                          <span className="w-6 h-6 rounded-full bg-amber-400 text-black font-black text-xs flex items-center justify-center border border-zinc-950 shrink-0 shadow-sm">
                            C
                          </span>
                        )}
                      </button>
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
