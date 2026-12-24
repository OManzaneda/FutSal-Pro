import React, { useState, useEffect } from 'react';
import { ArrowRightLeft, X, Check, User, Shield, ArrowRight, Users, CheckSquare, Square } from 'lucide-react';
import { Player, Team, getTeamFullLabel } from '../types';
import { cn } from '../lib/utils';

interface PlayerTransferModalProps {
  isOpen: boolean;
  onClose: () => void;
  teams: Team[];
  players: Player[];
  onTransferPlayers: (playerIds: string[], targetTeamId: string) => Promise<void>;
  t: (key: any) => string;
}

export const PlayerTransferModal: React.FC<PlayerTransferModalProps> = ({
  isOpen,
  onClose,
  teams,
  players,
  onTransferPlayers,
  t
}) => {
  const [sourceTeamId, setSourceTeamId] = useState<string>('');
  const [targetTeamId, setTargetTeamId] = useState<string>('');
  const [selectedPlayerIds, setSelectedPlayerIds] = useState<string[]>([]);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  // Filter out rival teams - player transfers are strictly between own/local teams
  const localTeams = teams.filter(t => !t.isRival);

  // Auto select default source team if local teams are available
  useEffect(() => {
    if (isOpen && localTeams.length > 0) {
      if (!sourceTeamId || !localTeams.some(t => t.id === sourceTeamId)) {
        setSourceTeamId(localTeams[0].id);
      }
    }
  }, [isOpen, localTeams]);

  // Reset selected players and target team when source team changes
  useEffect(() => {
    setSelectedPlayerIds([]);
    if (targetTeamId === sourceTeamId) {
      setTargetTeamId('');
    }
  }, [sourceTeamId]);

  if (!isOpen) return null;

  // Available source players from selected local source team
  const sourceTeamPlayers = players.filter(p => p.teamId === sourceTeamId);
  const sourceTeam = localTeams.find(t => t.id === sourceTeamId);
  const targetTeam = localTeams.find(t => t.id === targetTeamId);

  // Available target teams (excluding source team, strictly local teams)
  const availableTargetTeams = localTeams.filter(t => t.id !== sourceTeamId);

  const handleTogglePlayer = (playerId: string) => {
    setSelectedPlayerIds(prev => 
      prev.includes(playerId) 
        ? prev.filter(id => id !== playerId)
        : [...prev, playerId]
    );
  };

  const handleToggleSelectAll = () => {
    if (selectedPlayerIds.length === sourceTeamPlayers.length) {
      setSelectedPlayerIds([]);
    } else {
      setSelectedPlayerIds(sourceTeamPlayers.map(p => p.id));
    }
  };

  const handleConfirm = async () => {
    if (selectedPlayerIds.length === 0 || !targetTeamId) return;
    setIsSubmitting(true);
    try {
      await onTransferPlayers(selectedPlayerIds, targetTeamId);
      setSelectedPlayerIds([]);
      setTargetTeamId('');
      onClose();
    } catch (err) {
      console.error('Error transferring players:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[700] bg-zinc-950 flex flex-col w-full h-full overflow-hidden">
      <div className="w-full h-full flex flex-col bg-zinc-900/40 overflow-hidden animate-in fade-in slide-in-from-bottom-4 duration-200">
        
        {/* Header */}
        <div className="p-5 sm:px-8 border-b border-white/10 flex items-center justify-between bg-zinc-950/90 shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
              <ArrowRightLeft size={24} />
            </div>
            <div>
              <h2 className="text-lg font-black text-white uppercase tracking-wider">
                {t('transferPlayerTitle' as any) || 'Traspaso de Jugadores'}
              </h2>
              <p className="text-xs text-zinc-400">
                {t('transferPlayerDesc' as any) || 'Mover permanentemente jugadores entre tus equipos (ej. de Infantil a Cadete)'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-zinc-400 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X size={24} />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 sm:p-8 overflow-y-auto space-y-8 flex-1 text-white scrollbar-thin scrollbar-thumb-zinc-800">
          
          {/* If user has fewer than 2 teams */}
          {localTeams.length < 2 && (
            <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-300 text-sm flex items-center gap-2.5">
              <Shield size={18} className="text-amber-400 shrink-0" />
              <span>{t('needAtLeastTwoTeams' as any) || 'Necesitas tener al menos 2 equipos propios para realizar traspasos entre ellos.'}</span>
            </div>
          )}

          {/* Step 1 & 2: Teams Selection */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            
            {/* Source Team */}
            <div className="space-y-2.5">
              <label className="text-xs font-black uppercase tracking-wider text-emerald-400 flex items-center gap-2">
                <Shield size={15} />
                {t('selectSourceTeam' as any) || '1. Equipo de Origen:'}
              </label>
              <select
                value={sourceTeamId}
                onChange={(e) => setSourceTeamId(e.target.value)}
                className="w-full bg-black/40 border border-white/10 rounded-xl p-3.5 text-sm text-zinc-200 font-bold focus:outline-none focus:border-emerald-500 transition-all cursor-pointer"
              >
                {localTeams.map(tm => (
                  <option key={tm.id} value={tm.id}>
                    {getTeamFullLabel(tm)}
                  </option>
                ))}
              </select>
            </div>

            {/* Target Team */}
            <div className="space-y-2.5">
              <label className="text-xs font-black uppercase tracking-wider text-emerald-400 flex items-center gap-2">
                <Shield size={15} />
                {t('selectTargetTeam' as any) || '2. Equipo de Destino:'}
              </label>
              <select
                value={targetTeamId}
                onChange={(e) => setTargetTeamId(e.target.value)}
                className="w-full bg-black/40 border border-white/10 rounded-xl p-3.5 text-sm text-zinc-200 font-bold focus:outline-none focus:border-emerald-500 transition-all cursor-pointer"
              >
                <option value="">{t('selectTeamPrompt' as any) || '-- Selecciona equipo de destino --'}</option>
                {availableTargetTeams.map(tm => (
                  <option key={tm.id} value={tm.id}>
                    {getTeamFullLabel(tm)}
                  </option>
                ))}
              </select>
            </div>

          </div>

          {/* Transfer Preview Badge if teams selected */}
          {sourceTeam && targetTeam && (
            <div className="p-4 rounded-xl bg-emerald-950/20 border border-emerald-500/20 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3 text-sm font-bold">
                <span className="text-zinc-300">{getTeamFullLabel(sourceTeam)}</span>
                <ArrowRight size={16} className="text-emerald-400 shrink-0 animate-pulse" />
                <span className="text-emerald-400 font-black">{getTeamFullLabel(targetTeam)}</span>
              </div>
              <span className="text-xs font-bold text-zinc-400 bg-zinc-950/60 px-3.5 py-1.5 rounded-lg border border-white/5">
                {selectedPlayerIds.length} {selectedPlayerIds.length === 1 ? 'jugador seleccionado' : 'jugadores seleccionados'}
              </span>
            </div>
          )}

          {/* Step 3: Select Players */}
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-4">
              <label className="text-xs font-black uppercase tracking-wider text-emerald-400 flex items-center gap-2">
                <User size={16} />
                {t('selectPlayersToTransfer' as any) || '3. Selecciona los jugadores a traspasar:'}
              </label>

              {sourceTeamPlayers.length > 0 && (
                <button
                  type="button"
                  onClick={handleToggleSelectAll}
                  className="text-xs font-bold text-zinc-400 hover:text-white flex items-center gap-1.5 transition-colors"
                >
                  {selectedPlayerIds.length === sourceTeamPlayers.length ? (
                    <>
                      <CheckSquare size={16} className="text-emerald-400" />
                      {t('deselectAll' as any) || 'Deseleccionar todos'}
                    </>
                  ) : (
                    <>
                      <Square size={16} />
                      {t('selectAll' as any) || 'Seleccionar todos'}
                    </>
                  )}
                </button>
              )}
            </div>

            {/* Players Grid */}
            {sourceTeamPlayers.length === 0 ? (
              <div className="p-12 text-center border border-dashed border-white/10 rounded-2xl bg-zinc-950/40 text-zinc-500 text-sm">
                {t('noPlayersInTeam' as any) || 'No hay jugadores registrados en el equipo de origen.'}
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-8 gap-4 pr-1">
                {sourceTeamPlayers.map((player) => {
                  const isSelected = selectedPlayerIds.includes(player.id);

                  return (
                    <div
                      key={player.id}
                      onClick={() => handleTogglePlayer(player.id)}
                      className={cn(
                        "relative p-4 rounded-2xl border flex flex-col items-center justify-between gap-3 transition-all cursor-pointer text-center group select-none",
                        isSelected
                          ? "bg-emerald-950/40 border-emerald-400 ring-2 ring-emerald-400/30 shadow-lg scale-[1.02]"
                          : "bg-zinc-950/40 hover:bg-zinc-800/50 border-white/5 hover:border-white/10"
                      )}
                    >
                      {/* Selection Checkmark / Box */}
                      <div className="absolute top-2.5 right-2.5 z-10">
                        {isSelected ? (
                          <div className="bg-emerald-400 text-black rounded-full p-0.5 shadow-sm">
                            <Check size={14} strokeWidth={3} />
                          </div>
                        ) : (
                          <div className="w-4 h-4 rounded-md border border-white/10 bg-zinc-900 group-hover:border-zinc-400 transition-colors" />
                        )}
                      </div>

                      {/* Avatar */}
                      <div className="relative w-14 h-14 rounded-full overflow-hidden border-2 border-white/10 bg-zinc-800 flex items-center justify-center shrink-0 mt-1">
                        {player.photoUrl ? (
                          <img src={player.photoUrl} alt={player.name} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                        ) : (
                          <span className="text-base font-black text-white">{player.number}</span>
                        )}
                        <div className="absolute bottom-0 inset-x-0 bg-black/80 text-[10px] font-black text-emerald-300 text-center py-0.5">
                          #{player.number}
                        </div>
                      </div>

                      {/* Info */}
                      <div className="w-full truncate px-0.5">
                        <div className="text-xs font-black truncate text-white group-hover:text-emerald-400 transition-colors">
                          {player.name}
                        </div>
                        <div className="text-[10px] text-zinc-400 font-bold truncate mt-0.5">
                          {player.position || 'Jugador'}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

        </div>

        {/* Footer */}
        <div className="p-5 sm:px-8 border-t border-white/10 bg-zinc-950/90 flex items-center justify-end gap-3.5 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white text-xs font-black uppercase tracking-wider transition-colors"
          >
            {t('cancel' as any) || 'Cancelar'}
          </button>

          <button
            type="button"
            disabled={selectedPlayerIds.length === 0 || !targetTeamId || isSubmitting}
            onClick={handleConfirm}
            className={cn(
              "px-6 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-2 shadow-lg transition-all",
              selectedPlayerIds.length > 0 && targetTeamId && !isSubmitting
                ? "bg-emerald-500 hover:bg-emerald-400 text-black shadow-emerald-950/50 cursor-pointer active:scale-95"
                : "bg-zinc-800 text-zinc-500 cursor-not-allowed border border-white/5"
            )}
          >
            <Check size={16} strokeWidth={2.5} />
            {t('confirmTransfer' as any) || 'Confirmar Traspaso'}
          </button>
        </div>

      </div>
    </div>
  );
};
