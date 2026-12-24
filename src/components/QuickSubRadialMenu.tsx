import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Player, MatchEvent, LiveAvatarSettings } from '../types';
import { cn } from '../lib/utils';
import { X } from 'lucide-react';
import { PitchPlayer } from './FutsalPitch';

interface QuickSubRadialMenuProps {
  playerId: string | null;
  isOpen: boolean;
  benchPlayers: Player[];
  pitchPlayers?: Player[];
  onSelect: (playerId: string) => void;
  onClose: () => void;
  isHome?: boolean;
  matchStats?: Record<string, { timePlayed: number; entryCount?: number }>;
  matchEvents?: MatchEvent[];
  pendingSubstitutions?: { playerInId: string | null, playerOutId: string | null }[];
  avatarSettings?: LiveAvatarSettings;
  currentMatchTime?: number;
  viewingTeamId?: string;
  effectiveCaptainId?: string | null;
  matchId?: string;
}

export default function QuickSubRadialMenu({ 
  playerId, 
  isOpen, 
  benchPlayers, 
  pitchPlayers = [],
  onSelect, 
  onClose,
  isHome = true,
  matchStats,
  matchEvents,
  pendingSubstitutions = [],
  avatarSettings,
  currentMatchTime = 0,
  viewingTeamId,
  effectiveCaptainId,
  matchId
}: QuickSubRadialMenuProps) {
  const openedAtRef = useRef<number>(0);

  useEffect(() => {
    if (isOpen) {
      openedAtRef.current = Date.now();
    }
  }, [isOpen, playerId]);

  if (!isOpen || !playerId) return null;

  const isNotRedCarded = (p: Player) => {
    const hasRedCard =
      (matchEvents || []).some(e => e.type === 'RED_CARD' && e.playerId === p.id) ||
      ((matchStats?.[p.id] as any)?.redCards || 0) > 0;
    return !hasRedCard;
  };

  const isTargetOnPitch =
    pitchPlayers.length === 0 || pitchPlayers.some(p => p.id === playerId);

  const targetPlayer =
    pitchPlayers.find(p => p.id === playerId) ||
    benchPlayers.find(p => p.id === playerId);

  const candidatePlayers = isTargetOnPitch
    ? (benchPlayers || []).filter(p => p.id !== playerId && isNotRedCarded(p))
    : (pitchPlayers || []).filter(p => p.id !== playerId && isNotRedCarded(p));

  const subtitleText = isTargetOnPitch
    ? (targetPlayer
        ? `Sustituir a #${targetPlayer.number} ${targetPlayer.name.split(' ')[0]} • Selecciona un jugador del banquillo`
        : 'Selecciona un jugador del banquillo')
    : (targetPlayer
        ? `Dar entrada a #${targetPlayer.number} ${targetPlayer.name.split(' ')[0]} • Selecciona un jugador en pista`
        : 'Selecciona un jugador en pista');

  const emptyText = isTargetOnPitch
    ? 'No hay jugadores disponibles en el banquillo'
    : 'No hay jugadores disponibles en pista';

  const modalContent = (
    <div
      onClick={(e) => {
        e.stopPropagation();
        if (Date.now() - openedAtRef.current < 160) return;
        onClose();
      }}
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/95 p-4 select-none"
      style={{ WebkitTouchCallout: 'none', WebkitUserSelect: 'none', userSelect: 'none' }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative bg-zinc-900 p-6 sm:p-7 rounded-3xl border border-white/20 max-w-lg w-full flex flex-col items-center gap-6 shadow-2xl"
      >
        <div className="text-center space-y-1">
          <h3 className="text-white font-black text-xl uppercase tracking-wider">Cambio Rápido</h3>
          <p className="text-white/60 text-sm">{subtitleText}</p>
        </div>
        
        <div className="grid grid-cols-3 justify-items-center gap-x-6 sm:gap-x-8 gap-y-8 sm:gap-y-10 w-full max-h-[60vh] overflow-y-auto px-2 py-4 custom-scrollbar">
          {candidatePlayers.length > 0 ? (
            candidatePlayers.map((player) => {
              const isPending = pendingSubstitutions.some(
                sub => sub.playerInId === player.id || sub.playerOutId === player.id
              );
              const isCap = effectiveCaptainId !== undefined
                ? player.id === effectiveCaptainId
                : Boolean(player.isCaptain);

              return (
                <div 
                  key={player.id} 
                  onClick={(e) => {
                    e.stopPropagation();
                    e.preventDefault();
                    if (Date.now() - openedAtRef.current < 160) return;
                    onSelect(player.id);
                  }}
                  className={cn(
                    "transform transition-transform hover:scale-110 active:scale-95 cursor-pointer rounded-full p-1",
                    isPending && "ring-4 ring-orange-500 shadow-[0_0_15px_rgba(249,115,22,0.5)]"
                  )}
                >
                  <div className="pointer-events-none">
                    <PitchPlayer
                      id={`quicksub-${player.id}`}
                      player={player}
                      isHome={isHome}
                      onSwap={() => {}}
                      matchStats={matchStats?.[player.id]}
                      matchEvents={matchEvents}
                      isOnPitch={!isTargetOnPitch}
                      isPending={isPending}
                      avatarSettings={avatarSettings}
                      currentMatchTime={currentMatchTime}
                      disableStatusTrafficLight={true}
                      disableLayoutAnimation={true}
                      isCaptain={isCap}
                      viewingTeamId={viewingTeamId}
                      matchId={matchId}
                    />
                  </div>
                </div>
              );
            })
          ) : (
            <div className="col-span-3 bg-white/5 rounded-xl p-4 w-full text-center border border-white/10">
              <p className="text-white/50 text-sm font-medium">{emptyText}</p>
            </div>
          )}
        </div>
        
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            e.preventDefault();
            onClose();
          }}
          className="mt-2 px-8 py-3 bg-red-500/90 text-white rounded-full font-bold flex items-center gap-2 shadow-lg hover:bg-red-500 transition-colors border border-red-400/50 cursor-pointer"
        >
          <X className="w-5 h-5" /> Cancelar
        </button>
      </div>
    </div>
  );

  if (typeof document !== 'undefined' && document.body) {
    return createPortal(modalContent, document.body);
  }

  return modalContent;
}

