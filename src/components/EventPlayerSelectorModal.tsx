import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Flag } from 'lucide-react';
import { Match, MatchEvent, Player, Team, TechnicalMember, LiveAvatarSettings } from '../types';
import { PitchPlayer } from './FutsalPitch';
import { cn } from '../lib/utils';

interface EventPlayerSelectorModalProps {
  pendingEventType: MatchEvent['type'] | null;
  setPendingEventType: React.Dispatch<React.SetStateAction<MatchEvent['type'] | null>>;
  pendingFoulType: string | null;
  setPendingFoulType: React.Dispatch<React.SetStateAction<string | null>>;
  cardModalTab: 'PLAYERS' | 'STAFF' | 'RIVAL';
  setCardModalTab: (tab: 'PLAYERS' | 'STAFF' | 'RIVAL') => void;
  match: Match | null;
  players: Player[];
  teams: Team[];
  technicalTeamMembers: TechnicalMember[];
  rivalTechnicalTeamMembers: TechnicalMember[];
  currentMatchStats: Record<string, any> | null | undefined;
  liveAvatarSettings: LiveAvatarSettings;
  addEvent: (
    type: MatchEvent['type'],
    playerId?: string,
    relatedPlayerId?: string,
    teamId?: string,
    foulType?: string,
    technicalMemberId?: string
  ) => void | Promise<void>;
  t: (key: any, params?: any) => string;
}

export const EventPlayerSelectorModal: React.FC<EventPlayerSelectorModalProps> = ({
  pendingEventType,
  setPendingEventType,
  pendingFoulType,
  setPendingFoulType,
  cardModalTab,
  setCardModalTab,
  match,
  players,
  teams,
  technicalTeamMembers,
  rivalTechnicalTeamMembers,
  currentMatchStats,
  liveAvatarSettings,
  addEvent,
  t
}) => {
  return (
    <AnimatePresence>
      {pendingEventType && (
        <div className="fixed inset-0 z-[300] flex items-center justify-center p-4">
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setPendingEventType(null)}
            className="absolute inset-0 bg-black/80 backdrop-blur-sm"
          />
          <motion.div 
            initial={{ opacity: 0, scale: 0.9, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: 20 }}
            className="relative w-full max-w-lg bg-zinc-900 border border-white/10 rounded-3xl p-6 shadow-2xl flex flex-col max-h-[85vh]"
          >
            <div className="flex items-center justify-between mb-4 shrink-0">
              <div>
                <h2 className="text-xl font-black text-white uppercase tracking-tight">
                  {t('selectPlayer')}
                </h2>
                <p className="text-zinc-400 text-xs mt-0.5">
                  {t('whoPerformedAction')} {pendingEventType === 'GOAL' ? t('goal') : pendingEventType === 'ASSIST' ? t('assist') : pendingEventType === 'YELLOW_CARD' ? t('yellowCard') : pendingEventType === 'RED_CARD' ? t('redCard') : t('foul')}?
                </p>
              </div>
              <button 
                onClick={() => setPendingEventType(null)}
                className="p-2 hover:bg-white/5 rounded-xl text-zinc-400 hover:text-white transition-colors"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            {(pendingEventType === 'YELLOW_CARD' || pendingEventType === 'RED_CARD' || pendingEventType === 'FOUL') && (
              <div className="flex gap-2 mb-4 p-1 bg-zinc-800/50 rounded-xl shrink-0">
                <button
                  onClick={() => setCardModalTab('PLAYERS')}
                  className={cn(
                    "flex-1 py-2 text-xs sm:text-sm font-bold rounded-lg transition-all cursor-pointer",
                    cardModalTab === 'PLAYERS' ? "bg-zinc-700 text-white shadow" : "text-zinc-400 hover:text-white"
                  )}
                >
                  {t('players')}
                </button>
                <button
                  onClick={() => setCardModalTab('STAFF')}
                  className={cn(
                    "flex-1 py-2 text-xs sm:text-sm font-bold rounded-lg transition-all cursor-pointer",
                    cardModalTab === 'STAFF' ? "bg-zinc-700 text-white shadow" : "text-zinc-400 hover:text-white"
                  )}
                >
                  {t('technicalTeam' as any)}
                </button>
                <button
                  onClick={() => setCardModalTab('RIVAL')}
                  className={cn(
                    "flex-1 py-2 text-xs sm:text-sm font-bold rounded-lg transition-all cursor-pointer",
                    cardModalTab === 'RIVAL' ? "bg-zinc-700 text-white shadow" : "text-zinc-400 hover:text-white"
                  )}
                >
                  {t('rivalTeam')}
                </button>
              </div>
            )}

            <div className="overflow-y-auto px-2 max-h-[55vh] custom-scrollbar py-2">
              {match && cardModalTab === 'RIVAL' && (() => {
                const rivalTeamId = match.isMyTeamLocal !== false ? match.teamBId : match.teamAId;
                const rivalPlayers = players.filter(p => p.teamId === rivalTeamId);
                const rivalStaff = rivalTechnicalTeamMembers;

                return (
                  <div className="space-y-4">
                    <button
                      onClick={() => {
                        addEvent(pendingEventType, 'RIVAL_TEAM', undefined, rivalTeamId, pendingFoulType || undefined);
                        setPendingEventType(null);
                        setPendingFoulType(null);
                      }}
                      className="flex items-center justify-between p-3 bg-red-500/10 border border-red-500/20 rounded-2xl hover:bg-red-500/20 transition-all group w-full cursor-pointer"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-red-500/20 border border-red-500/30 flex items-center justify-center shrink-0">
                          <Flag className="w-5 h-5 text-red-500" />
                        </div>
                        <div className="text-left">
                          <p className="font-bold text-sm text-white md:group-hover:text-red-400 transition-colors">
                            {t('rivalTeam')} (General / Banquillo)
                          </p>
                          <p className="text-[10px] text-zinc-400 uppercase font-bold tracking-wider">
                            {match.isMyTeamLocal !== false ? teams.find(t => t.id === match.teamBId)?.name : teams.find(t => t.id === match.teamAId)?.name}
                          </p>
                        </div>
                      </div>
                    </button>

                    {rivalPlayers.length > 0 && (
                      <div className="grid grid-cols-3 justify-items-center gap-x-6 sm:gap-x-8 gap-y-8 sm:gap-y-10 w-full">
                        {rivalPlayers.map(player => (
                          <div
                            key={player.id}
                            onClick={() => {
                              addEvent(pendingEventType, player.id, undefined, undefined, pendingFoulType || undefined);
                              setPendingEventType(null);
                              setPendingFoulType(null);
                            }}
                            className="transform transition-transform hover:scale-110 active:scale-95 cursor-pointer rounded-full p-1"
                          >
                            <div className="pointer-events-none">
                              <PitchPlayer
                                player={player}
                                isHome={false}
                                onSwap={() => {}}
                                matchStats={currentMatchStats?.[player.id]}
                                matchEvents={match?.events || []}
                                isOnPitch={false}
                                avatarSettings={liveAvatarSettings}
                                currentMatchTime={match?.duration}
                                disableStatusTrafficLight={true}
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {rivalStaff.length > 0 && (
                      <div className="mt-4 pt-4 border-t border-white/10">
                        <p className="text-[11px] font-bold text-zinc-400 uppercase tracking-wider mb-3 text-center">
                          {t('technicalTeam' as any)} Rival
                        </p>
                        <div className="grid grid-cols-3 justify-items-center gap-x-6 sm:gap-x-8 gap-y-8 sm:gap-y-10 w-full">
                          {rivalStaff.map((member, idx) => {
                            const memberEvents = match?.events.filter(e => e.technicalMemberId === member.id) || [];
                            const yCards = memberEvents.filter(e => e.type === 'YELLOW_CARD').length;
                            const rCards = memberEvents.filter(e => e.type === 'RED_CARD').length;

                            return (
                              <div
                                key={`TECH_CARD_RIVAL_${member.id || idx}`}
                                onClick={() => {
                                  addEvent(pendingEventType, undefined, undefined, rivalTeamId, pendingFoulType || undefined, member.id);
                                  setPendingEventType(null);
                                  setPendingFoulType(null);
                                }}
                                className="transform transition-transform hover:scale-110 active:scale-95 cursor-pointer rounded-full p-1 flex flex-col items-center group max-w-[95px]"
                              >
                                <div className="relative">
                                  <div className="w-12 h-12 sm:w-13 sm:h-13 rounded-full bg-zinc-800 flex items-center justify-center overflow-hidden border-2 border-red-500/50 shadow-lg group-hover:border-red-400 transition-all">
                                    <span className="font-black text-xl text-zinc-300 uppercase">{member.name.charAt(0)}</span>
                                  </div>
                                  {(yCards > 0 || rCards > 0) && (
                                    <div className="absolute -top-1.5 right-0 flex gap-0.5 z-30 pointer-events-none">
                                      {Array.from({ length: Math.min(yCards, 2) }).map((_, i) => (
                                        <div key={`y-rst-${member.id}-${i}`} className="w-2.5 h-3.5 bg-yellow-400 rounded-sm border border-black/20 shadow-sm" />
                                      ))}
                                      {Array.from({ length: Math.min(rCards, 1) }).map((_, i) => (
                                        <div key={`r-rst-${member.id}-${i}`} className="w-2.5 h-3.5 bg-red-500 rounded-sm border border-black/20 shadow-sm" />
                                      ))}
                                    </div>
                                  )}
                                </div>
                                <span className="text-[11px] font-bold text-center leading-tight truncate w-full mt-1.5 text-white">
                                  {member.name.split(' ')[0]}
                                </span>
                                <span className="text-[8px] text-zinc-400 uppercase truncate w-full text-center px-1 bg-white/5 rounded-full mt-0.5">
                                  {member.role || 'Staff'}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {rivalPlayers.length === 0 && rivalStaff.length === 0 && (
                      <div className="bg-white/5 rounded-xl p-4 text-center border border-white/10">
                        <p className="text-zinc-400 text-xs">
                          No hay jugadores individuales registrados para el equipo rival.
                        </p>
                      </div>
                    )}
                  </div>
                );
              })()}

              {match && cardModalTab === 'PLAYERS' && (() => {
                const localTeamId = match.isMyTeamLocal !== false ? match.teamAId : match.teamBId;
                const localPlayers = players.filter(p => {
                  if (p.teamId !== localTeamId) return false;
                  const isCard = pendingEventType === 'YELLOW_CARD' || pendingEventType === 'RED_CARD';
                  const isFoul = pendingEventType === 'FOUL';
                  if ((isCard || isFoul)) return true;
                  return (match.lineupA || []).includes(p.id) || (match.lineupB || []).includes(p.id);
                });

                if (localPlayers.length === 0) {
                  return (
                    <div className="bg-white/5 rounded-xl p-6 text-center border border-white/10">
                      <p className="text-zinc-400 text-sm font-medium">No hay jugadores disponibles</p>
                    </div>
                  );
                }

                return (
                  <div className="grid grid-cols-3 justify-items-center gap-x-6 sm:gap-x-8 gap-y-8 sm:gap-y-10 w-full">
                    {localPlayers.map(player => (
                      <div
                        key={player.id}
                        onClick={() => {
                          addEvent(pendingEventType, player.id, undefined, undefined, pendingFoulType || undefined);
                          setPendingEventType(null);
                          setPendingFoulType(null);
                        }}
                        className="transform transition-transform hover:scale-110 active:scale-95 cursor-pointer rounded-full p-1"
                      >
                        <div className="pointer-events-none">
                          <PitchPlayer
                            player={player}
                            isHome={match ? match.isMyTeamLocal !== false : true}
                            onSwap={() => {}}
                            matchStats={currentMatchStats?.[player.id]}
                            matchEvents={match?.events || []}
                            isOnPitch={false}
                            avatarSettings={liveAvatarSettings}
                            currentMatchTime={match?.duration}
                            disableStatusTrafficLight={true}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                );
              })()}

              {match && cardModalTab === 'STAFF' && (pendingEventType === 'YELLOW_CARD' || pendingEventType === 'RED_CARD') && (
                (() => {
                  const localTeamId = match.isMyTeamLocal !== false ? match.teamAId : match.teamBId;
                  const staff = technicalTeamMembers;
                  
                  if (staff.length === 0) {
                    return (
                      <div className="bg-white/5 rounded-xl p-6 text-center border border-white/10">
                        <p className="text-zinc-400 text-sm font-medium">No hay cuerpo técnico convocado para este partido.</p>
                      </div>
                    );
                  }

                  return (
                    <div className="grid grid-cols-3 justify-items-center gap-x-6 sm:gap-x-8 gap-y-8 sm:gap-y-10 w-full">
                      {staff.map((member, idx) => {
                        const memberEvents = match?.events.filter(e => e.technicalMemberId === member.id) || [];
                        const yCards = memberEvents.filter(e => e.type === 'YELLOW_CARD').length;
                        const rCards = memberEvents.filter(e => e.type === 'RED_CARD').length;

                        return (
                          <div
                            key={`TECH_CARD_${member.id || idx}`}
                            onClick={() => {
                              addEvent(pendingEventType, undefined, undefined, localTeamId, undefined, member.id);
                              setPendingEventType(null);
                              setPendingFoulType(null);
                            }}
                            className="transform transition-transform hover:scale-110 active:scale-95 cursor-pointer rounded-full p-1 flex flex-col items-center group max-w-[95px]"
                          >
                            <div className="relative">
                              <div className="w-12 h-12 sm:w-13 sm:h-13 rounded-full bg-zinc-800 flex items-center justify-center overflow-hidden border-2 border-zinc-600 shadow-lg group-hover:border-emerald-400 transition-all">
                                {member.photoUrl ? (
                                  <img src={member.photoUrl} alt={member.name} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                                ) : (
                                  <span className="font-black text-xl text-zinc-300 uppercase">{member.name.charAt(0)}</span>
                                )}
                              </div>
                              {(yCards > 0 || rCards > 0) && (
                                <div className="absolute -top-1.5 right-0 flex gap-0.5 z-30 pointer-events-none">
                                  {Array.from({ length: Math.min(yCards, 2) }).map((_, i) => (
                                    <div key={`y-st-${member.id}-${i}`} className="w-2.5 h-3.5 bg-yellow-400 rounded-sm border border-black/20 shadow-sm" />
                                  ))}
                                  {Array.from({ length: Math.min(rCards, 1) }).map((_, i) => (
                                    <div key={`r-st-${member.id}-${i}`} className="w-2.5 h-3.5 bg-red-500 rounded-sm border border-black/20 shadow-sm" />
                                  ))}
                                </div>
                              )}
                            </div>
                            <span className="text-[11px] font-bold text-center leading-tight truncate w-full mt-1.5 text-white">
                              {member.name.split(' ')[0]}
                            </span>
                            <span className="text-[8px] text-zinc-400 uppercase truncate w-full text-center px-1 bg-white/5 rounded-full mt-0.5">
                              {member.role || 'Staff'}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  );
                })()
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
