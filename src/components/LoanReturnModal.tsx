import React, { useState, useEffect } from 'react';
import { Undo2, Check, X, ArrowRight, Shield, User } from 'lucide-react';
import { Player, Team } from '../types';
import { cn } from '../lib/utils';

interface LoanReturnModalProps {
  isOpen: boolean;
  onClose: () => void;
  loanedPlayers: Player[];
  teams: Team[];
  onConfirmReturn: (returningPlayerIds: string[]) => Promise<void>;
  t: (key: any) => string;
}

export const LoanReturnModal: React.FC<LoanReturnModalProps> = ({
  isOpen,
  onClose,
  loanedPlayers,
  teams,
  onConfirmReturn,
  t
}) => {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  useEffect(() => {
    if (isOpen && loanedPlayers.length > 0) {
      setSelectedIds(loanedPlayers.map(p => p.id));
    }
  }, [isOpen, loanedPlayers]);

  if (!isOpen || loanedPlayers.length === 0) return null;

  const toggleSelect = (id: string) => {
    setSelectedIds(prev => 
      prev.includes(id) ? prev.filter(pId => pId !== id) : [...prev, id]
    );
  };

  const handleConfirm = async () => {
    setIsSubmitting(true);
    try {
      await onConfirmReturn(selectedIds);
      onClose();
    } catch (err) {
      console.error('Error returning loaned players:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[750] bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
      <div className="bg-zinc-900 border border-amber-500/30 rounded-2xl max-w-lg w-full overflow-hidden shadow-2xl animate-in fade-in zoom-in-95 duration-150">
        
        {/* Header */}
        <div className="p-4 border-b border-white/10 flex items-center justify-between bg-zinc-950/80">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-amber-500/20 text-amber-400 border border-amber-500/30">
              <Undo2 size={20} />
            </div>
            <div>
              <h2 className="text-sm font-black text-white uppercase tracking-wider">
                {t('returnLoanedPlayers' as any) || 'Devolución de Jugadores Cedidos'}
              </h2>
              <p className="text-[11px] text-zinc-400">
                {t('matchEndedLoanPrompt' as any) || 'El partido ha finalizado. ¿Deseas devolver los jugadores cedidos a su equipo de origen?'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {/* List of Players */}
        <div className="p-4 sm:p-5 space-y-3 max-h-72 overflow-y-auto">
          {loanedPlayers.map(player => {
            const isSelected = selectedIds.includes(player.id);
            const currentTeam = teams.find(t => t.id === player.teamId);
            const originalTeam = teams.find(t => t.id === player.originalTeamId);

            return (
              <div
                key={player.id}
                onClick={() => toggleSelect(player.id)}
                className={cn(
                  "p-3 rounded-xl border flex items-center justify-between gap-3 cursor-pointer transition-all",
                  isSelected
                    ? "bg-amber-950/40 border-amber-500/60 text-white shadow-md"
                    : "bg-zinc-950/50 border-white/10 text-zinc-400 hover:text-white"
                )}
              >
                <div className="flex items-center gap-3 min-w-0">
                  {/* Checkbox */}
                  <div className={cn(
                    "w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors",
                    isSelected ? "bg-amber-500 border-amber-400 text-black" : "border-white/20 bg-zinc-800"
                  )}>
                    {isSelected && <Check size={14} strokeWidth={3} />}
                  </div>

                  {/* Avatar */}
                  <div className="relative w-10 h-10 rounded-full overflow-hidden border border-white/20 bg-zinc-800 shrink-0 flex items-center justify-center font-bold text-xs text-white">
                    {player.photoUrl ? (
                      <img src={player.photoUrl} alt={player.name} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                    ) : (
                      <span>#{player.number}</span>
                    )}
                  </div>

                  {/* Player Info */}
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-white truncate">
                      #{player.number} {player.name}
                    </div>
                    <div className="text-[10px] text-zinc-400 flex items-center gap-1.5 mt-0.5">
                      <span className="text-zinc-300 font-medium truncate">{currentTeam?.name || 'Actual'}</span>
                      <ArrowRight size={10} className="text-amber-400 shrink-0" />
                      <span className="text-amber-400 font-bold truncate">{originalTeam?.name || 'Origen'}</span>
                    </div>
                  </div>
                </div>

                <span className={cn(
                  "text-[10px] font-bold px-2 py-0.5 rounded-full uppercase shrink-0",
                  isSelected ? "bg-amber-500/20 text-amber-300 border border-amber-500/30" : "bg-zinc-800 text-zinc-500"
                )}>
                  {isSelected ? (t('willReturn' as any) || 'Volverá') : (t('willStay' as any) || 'Se queda')}
                </span>
              </div>
            );
          })}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-white/10 bg-zinc-950/80 flex flex-col sm:flex-row items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white text-xs font-bold transition-colors"
          >
            {t('keepInCurrentTeam' as any) || 'Mantener en Equipo Actual'}
          </button>

          <button
            type="button"
            disabled={isSubmitting || selectedIds.length === 0}
            onClick={handleConfirm}
            className={cn(
              "w-full sm:w-auto px-5 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg transition-all",
              selectedIds.length > 0 && !isSubmitting
                ? "bg-amber-500 hover:bg-amber-400 text-black shadow-amber-950/50 cursor-pointer active:scale-95"
                : "bg-zinc-800 text-zinc-500 cursor-not-allowed border border-white/5"
            )}
          >
            <Undo2 size={16} strokeWidth={2.5} />
            {t('returnSelected' as any) || 'Devolver Seleccionados'} ({selectedIds.length})
          </button>
        </div>

      </div>
    </div>
  );
};
