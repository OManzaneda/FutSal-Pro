import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Target, X, UserX } from 'lucide-react';
import { LiveAvatarSettings, Match, Player, Team } from '../types';
import { PitchPlayer } from './FutsalPitch';
import { getMatchPlayerNumber, getPenaltyShooterCandidates } from '../lib/matchUtils';
import { cn } from '../lib/utils';

interface PenaltyShooterModalProps {
  isOpen: boolean;
  match: Match | null;
  pendingPenaltyTeam: 'A' | 'B' | null;
  pendingPenaltyType: 'PENALTY' | 'DOUBLE_PENALTY' | null;
  players: Player[];
  teams: Team[];
  currentMatchStats?: Record<string, any> | null;
  avatarSettings?: LiveAvatarSettings;
  onSelectPlayer: (playerId: string) => void;
  onSelectNoPlayer: () => void;
  onCancel: () => void;
  t: (key: any, params?: any) => string;
}

export const PenaltyShooterModal: React.FC<PenaltyShooterModalProps> = ({
  isOpen,
  match,
  pendingPenaltyTeam,
  pendingPenaltyType,
  players,
  teams,
  currentMatchStats,
  avatarSettings,
  onSelectPlayer,
  onSelectNoPlayer,
  onCancel,
  t
}) => {
  const receivingTeamId = match
    ? (pendingPenaltyTeam === 'A' ? match.teamAId : match.teamBId)
    : undefined;
  const receivingTeamObj = receivingTeamId
    ? teams.find(tm => tm.id === receivingTeamId)
    : undefined;

  const { isMyTeam, onPitchPlayers, benchPlayers, allCandidates } = match && isOpen
    ? getPenaltyShooterCandidates(match, pendingPenaltyTeam, players, teams)
    : { isMyTeam: true, onPitchPlayers: [], benchPlayers: [], allCandidates: [] };

  const [activeTab, setActiveTab] = useState<'ON_PITCH' | 'BENCH'>(() =>
    onPitchPlayers.length > 0 ? 'ON_PITCH' : 'BENCH'
  );

  // Reset default tab cleanly whenever the modal opens or target team changes
  useEffect(() => {
    if (!isOpen) return;
    setActiveTab(onPitchPlayers.length > 0 ? 'ON_PITCH' : 'BENCH');
  }, [isOpen, pendingPenaltyTeam, onPitchPlayers.length]);

  if (!match) return null;

  const displayedPlayers = activeTab === 'ON_PITCH' ? onPitchPlayers : benchPlayers;
  const isHome = pendingPenaltyTeam === 'A'
    ? match.isMyTeamLocal !== false
    : match.isMyTeamLocal === false;

  const penaltyLabel = pendingPenaltyType === 'DOUBLE_PENALTY'
    ? (t('foulDoublePen' as any) || 'Doble Penalti')
    : (t('foulPenalty' as any) || 'Penalti');

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          data-testid="penalty-shooter-modal"
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.98 }}
          transition={{ duration: 0.15 }}
          className="fixed inset-0 z-[800] w-full h-[100dvh] bg-zinc-950 text-white flex flex-col overflow-hidden select-none"
        >
          {/* Header Fullscreen */}
          <div className="bg-zinc-900/90 border-b border-white/10 px-4 sm:px-6 py-3.5 flex items-center justify-between shrink-0 backdrop-blur-md">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 border bg-emerald-500/20 border-emerald-500/50 text-emerald-400 shadow-lg shadow-emerald-500/20">
                <Target className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h2 className="text-lg sm:text-xl font-black text-white uppercase tracking-tight truncate">
                  {t('selectShooter')}
                </h2>
                <p className="text-zinc-400 text-xs mt-0.5 truncate">
                  <span className="text-emerald-400 font-bold">{penaltyLabel}</span>
                  {receivingTeamObj?.name ? ` — ${receivingTeamObj.name}` : ''}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onCancel}
              className="p-2 sm:p-2.5 hover:bg-white/10 active:scale-95 rounded-2xl text-zinc-400 hover:text-white transition-all cursor-pointer border border-white/5 shrink-0"
              title={t('cancel')}
            >
              <X className="w-6 h-6" />
            </button>
          </div>

          {/* Top Controls Bar: Tabs En Pista / Banquillo + Sin jugador específico */}
          <div className="border-b border-white/5 bg-zinc-900/40 px-4 sm:px-6 py-3 shrink-0">
            <div className="max-w-4xl mx-auto w-full flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
              <div className="flex gap-1.5 p-1 bg-zinc-800/60 rounded-xl flex-1 max-w-md border border-white/5">
                <button
                  type="button"
                  data-testid="penalty-tab-on-pitch"
                  onClick={() => setActiveTab('ON_PITCH')}
                  className={cn(
                    'flex-1 py-1.5 sm:py-2 px-3 text-xs sm:text-sm font-bold rounded-lg transition-all cursor-pointer text-center',
                    activeTab === 'ON_PITCH'
                      ? 'bg-zinc-700 text-white shadow'
                      : 'text-zinc-400 hover:text-white'
                  )}
                >
                  En Pista ({onPitchPlayers.length})
                </button>
                <button
                  type="button"
                  data-testid="penalty-tab-bench"
                  onClick={() => setActiveTab('BENCH')}
                  className={cn(
                    'flex-1 py-1.5 sm:py-2 px-3 text-xs sm:text-sm font-bold rounded-lg transition-all cursor-pointer text-center',
                    activeTab === 'BENCH'
                      ? 'bg-zinc-700 text-white shadow'
                      : 'text-zinc-400 hover:text-white'
                  )}
                >
                  {isMyTeam ? `Banquillo (${benchPlayers.length})` : `Banquillo (${benchPlayers.length})`}
                </button>
              </div>

              <button
                type="button"
                onClick={onSelectNoPlayer}
                className="flex items-center justify-center gap-2 py-2 px-4 rounded-xl bg-zinc-800/70 hover:bg-zinc-800 border border-white/10 text-zinc-300 hover:text-white text-xs sm:text-sm font-bold transition-all cursor-pointer shrink-0"
              >
                <UserX className="w-4 h-4 text-zinc-400" />
                {t('noPlayer')}
              </button>
            </div>
          </div>

          {/* Content Area Fullscreen Scrollable - Avatares sin marco */}
          <div className="flex-1 overflow-y-auto px-4 sm:px-6 md:px-8 py-6 custom-scrollbar">
            <div className="max-w-5xl mx-auto w-full">
              {allCandidates.length === 0 ? (
                <div className="bg-white/5 rounded-2xl p-8 text-center border border-white/10 max-w-md mx-auto my-12">
                  <p className="text-zinc-400 text-sm font-medium">
                    No hay jugadores disponibles para seleccionar
                  </p>
                </div>
              ) : displayedPlayers.length === 0 ? (
                <div className="bg-white/5 rounded-2xl p-8 text-center border border-white/10 max-w-md mx-auto my-12">
                  <p className="text-zinc-400 text-sm font-medium">
                    {activeTab === 'ON_PITCH'
                      ? 'No hay jugadores asignados en pista en este equipo'
                      : 'No hay jugadores disponibles en el banquillo'}
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-7 justify-items-center gap-x-6 sm:gap-x-8 md:gap-x-10 gap-y-8 sm:gap-y-10 w-full py-4">
                  {displayedPlayers.map(player => (
                    <div
                      key={player.id}
                      role="button"
                      tabIndex={0}
                      data-penalty-shooter-id={player.id}
                      onClick={() => onSelectPlayer(player.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onSelectPlayer(player.id);
                        }
                      }}
                      className="transform transition-transform hover:scale-110 active:scale-95 cursor-pointer rounded-full p-1"
                    >
                      <div className="pointer-events-none">
                        <PitchPlayer
                          id={`penalty-shooter-player-${player.id}`}
                          player={player}
                          isHome={isHome}
                          onSwap={() => {}}
                          matchStats={currentMatchStats?.[player.id]}
                          matchEvents={match.events || []}
                          isOnPitch={false}
                          avatarSettings={avatarSettings}
                          currentMatchTime={match.duration}
                          disableStatusTrafficLight={true}
                          disableLayoutAnimation={true}
                          forceFullScale={true}
                          teamAvatarDisplayMode={receivingTeamObj?.avatarDisplayMode}
                          viewingTeamId={receivingTeamId}
                          matchPlayerNumber={getMatchPlayerNumber(player.id, match, players)}
                          matchId={match.id}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
