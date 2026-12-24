import React from 'react';
import { Flag, Flame, Target, X } from 'lucide-react';
import { Match, Player, Team } from '../types';

interface FoulTypeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectFoulType: (type: string) => void;
  selectedPlayer?: Player | null;
  selectedTeam?: Team | null;
  match?: Match | null;
  t: (key: any) => string;
}

export const FoulTypeModal: React.FC<FoulTypeModalProps> = ({
  isOpen,
  onClose,
  onSelectFoulType,
  selectedPlayer,
  selectedTeam,
  match,
  t
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[700] bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
      <div className="bg-zinc-900 border border-white/10 rounded-3xl max-w-lg w-full overflow-hidden shadow-2xl animate-in fade-in zoom-in-95 duration-150">
        
        {/* Header */}
        <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between bg-zinc-950/60">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-orange-500/10 text-orange-400 border border-orange-500/20">
              <Flag size={18} />
            </div>
            <div>
              <h2 className="text-sm font-black text-white uppercase tracking-wider">
                {t('foulType' as any) || 'Tipo de Falta'}
              </h2>
              <p className="text-[11px] text-zinc-400 font-medium">
                {selectedPlayer ? (
                  <>
                    <span className="font-bold text-white">{selectedPlayer.name}</span> (#{selectedPlayer.number}) {selectedTeam ? `• ${selectedTeam.name}` : ''}
                  </>
                ) : selectedTeam ? (
                  <>
                    <span className="font-bold text-white">{selectedTeam.name}</span>
                  </>
                ) : (
                  (t('selectFoulCategory' as any) || 'Selecciona el tipo de infracción')
                )}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-zinc-400 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {/* Content - 3 Columns: Acumulable (Left), Doble Penalti (Center), Penalti (Right) */}
        <div className="p-5 sm:p-6">
          <div className="grid grid-cols-3 gap-3 sm:gap-4">
            {/* 1. Acumulable */}
            <button
              onClick={() => onSelectFoulType(t('foulAccumulable' as any) || 'Acumulable')}
              className="flex flex-col items-center justify-center gap-3 p-4 sm:p-5 rounded-2xl bg-zinc-800/60 hover:bg-zinc-800 border-2 border-white/10 hover:border-orange-500/60 transition-all group hover:scale-[1.03] active:scale-95 text-center shadow-lg cursor-pointer"
            >
              <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-orange-500/15 border border-orange-500/30 text-orange-400 flex items-center justify-center group-hover:bg-orange-500/25 group-hover:border-orange-400 group-hover:scale-110 transition-all shadow-md shadow-orange-500/10">
                <Flag size={26} />
              </div>
              <span className="text-xs sm:text-sm font-black text-white uppercase tracking-wider group-hover:text-orange-400 transition-colors">
                {t('foulAccumulable' as any) || 'Acumulable'}
              </span>
            </button>

            {/* 2. Doble Penalti */}
            <button
              onClick={() => onSelectFoulType(t('foulDoublePen' as any) || 'Doble Penalti')}
              className="flex flex-col items-center justify-center gap-3 p-4 sm:p-5 rounded-2xl bg-zinc-800/60 hover:bg-zinc-800 border-2 border-white/10 hover:border-amber-500/60 transition-all group hover:scale-[1.03] active:scale-95 text-center shadow-lg cursor-pointer"
            >
              <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-amber-500/15 border border-amber-500/30 text-amber-400 flex items-center justify-center group-hover:bg-amber-500/25 group-hover:border-amber-400 group-hover:scale-110 transition-all shadow-md shadow-amber-500/10">
                <Flame size={26} />
              </div>
              <span className="text-xs sm:text-sm font-black text-white uppercase tracking-wider group-hover:text-amber-400 transition-colors">
                {t('foulDoublePen' as any) || 'Doble Penalti'}
              </span>
            </button>

            {/* 3. Penalti */}
            <button
              onClick={() => onSelectFoulType(t('foulPenalty' as any) || 'Penalti')}
              className="flex flex-col items-center justify-center gap-3 p-4 sm:p-5 rounded-2xl bg-zinc-800/60 hover:bg-zinc-800 border-2 border-white/10 hover:border-purple-500/60 transition-all group hover:scale-[1.03] active:scale-95 text-center shadow-lg cursor-pointer"
            >
              <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-purple-500/15 border border-purple-500/30 text-purple-400 flex items-center justify-center group-hover:bg-purple-500/25 group-hover:border-purple-400 group-hover:scale-110 transition-all shadow-md shadow-purple-500/10">
                <Target size={26} />
              </div>
              <span className="text-xs sm:text-sm font-black text-white uppercase tracking-wider group-hover:text-purple-400 transition-colors">
                {t('foulPenalty' as any) || 'Penalti'}
              </span>
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};
