import React, { useState } from 'react';
import { Flag, Clock, Target, X, Check } from 'lucide-react';
import { Match, Team } from '../types';

interface EndMatchModalProps {
  isOpen: boolean;
  onClose: () => void;
  match: Match;
  teamA?: Team;
  teamB?: Team;
  onFinish: () => void;
  onStartExtraTime: (numPeriods: number, durationMinutes: number) => void;
  onStartPenalties: () => void;
  t: (key: any) => string;
}

export const EndMatchModal: React.FC<EndMatchModalProps> = ({
  isOpen,
  onClose,
  match,
  teamA,
  teamB,
  onFinish,
  onStartExtraTime,
  onStartPenalties,
  t
}) => {
  const [step, setStep] = useState<'main' | 'extratime'>('main');
  const [extraPeriods, setExtraPeriods] = useState<number>(2);
  const [extraDuration, setExtraDuration] = useState<number>(3); // 3 minutes standard extra time

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[700] bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
      <div className="bg-zinc-900 border border-white/10 rounded-3xl max-w-lg w-full overflow-hidden shadow-2xl animate-in fade-in zoom-in-95 duration-150">
        
        {/* Header */}
        <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between bg-zinc-950/60">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
              <Flag size={18} />
            </div>
            <div>
              <h2 className="text-sm font-black text-white uppercase tracking-wider">
                {step === 'main' ? (t('endMatchOptions' as any) || 'Finalizar Partido') : (t('overtimeSetup' as any) || 'Configurar Prórroga')}
              </h2>
              <p className="text-[11px] text-zinc-400 font-medium">
                {teamA?.name || t('homeTeam')} <span className="font-bold text-white">{match.scoreA} - {match.scoreB}</span> {teamB?.name || t('awayTeam')}
              </p>
            </div>
          </div>
          <button
            onClick={() => {
              setStep('main');
              onClose();
            }}
            className="p-2 rounded-xl text-zinc-400 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {/* Content */}
        <div className="p-5 sm:p-6">
          {step === 'main' ? (
            /* 3 Columns: Prórroga (Left), Penaltis (Center), Finalizar (Right) */
            <div className="grid grid-cols-3 gap-3 sm:gap-4">
              {/* 1. Prórroga */}
              <button
                onClick={() => setStep('extratime')}
                className="flex flex-col items-center justify-center gap-3 p-4 sm:p-5 rounded-2xl bg-zinc-800/60 hover:bg-zinc-800 border-2 border-white/10 hover:border-amber-500/60 transition-all group hover:scale-[1.03] active:scale-95 text-center shadow-lg"
              >
                <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-amber-500/15 border border-amber-500/30 text-amber-400 flex items-center justify-center group-hover:bg-amber-500/25 group-hover:border-amber-400 group-hover:scale-110 transition-all shadow-md shadow-amber-500/10">
                  <Clock size={26} />
                </div>
                <span className="text-xs sm:text-sm font-black text-white uppercase tracking-wider group-hover:text-amber-400 transition-colors">
                  {t('extraTime' as any) || 'Prórroga'}
                </span>
              </button>

              {/* 2. Penaltis */}
              <button
                onClick={() => {
                  onClose();
                  onStartPenalties();
                }}
                className="flex flex-col items-center justify-center gap-3 p-4 sm:p-5 rounded-2xl bg-zinc-800/60 hover:bg-zinc-800 border-2 border-white/10 hover:border-cyan-500/60 transition-all group hover:scale-[1.03] active:scale-95 text-center shadow-lg"
              >
                <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-cyan-500/15 border border-cyan-500/30 text-cyan-400 flex items-center justify-center group-hover:bg-cyan-500/25 group-hover:border-cyan-400 group-hover:scale-110 transition-all shadow-md shadow-cyan-500/10">
                  <Target size={26} />
                </div>
                <span className="text-xs sm:text-sm font-black text-white uppercase tracking-wider group-hover:text-cyan-400 transition-colors">
                  {t('penaltyShootout' as any) || 'Penaltis'}
                </span>
              </button>

              {/* 3. Finalizar */}
              <button
                onClick={() => {
                  onClose();
                  onFinish();
                }}
                className="flex flex-col items-center justify-center gap-3 p-4 sm:p-5 rounded-2xl bg-zinc-800/60 hover:bg-zinc-800 border-2 border-white/10 hover:border-emerald-500/60 transition-all group hover:scale-[1.03] active:scale-95 text-center shadow-lg"
              >
                <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 flex items-center justify-center group-hover:bg-emerald-500/25 group-hover:border-emerald-400 group-hover:scale-110 transition-all shadow-md shadow-emerald-500/10">
                  <Flag size={26} />
                </div>
                <span className="text-xs sm:text-sm font-black text-white uppercase tracking-wider group-hover:text-emerald-400 transition-colors">
                  {t('finishMatch' as any) || 'Finalizar'}
                </span>
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              <div>
                <label className="text-xs font-bold text-zinc-300 block mb-2">
                  {t('howManyOvertimeParts' as any) || '¿Cuántas partes de prórroga?'}
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {[1, 2].map((num) => (
                    <button
                      key={num}
                      type="button"
                      onClick={() => setExtraPeriods(num)}
                      className={`p-3 rounded-xl border text-center transition-all flex flex-col items-center justify-center gap-1 ${
                        extraPeriods === num
                          ? 'bg-amber-500/20 border-amber-500 text-amber-400 font-bold'
                          : 'bg-zinc-800/60 border-white/5 text-zinc-400 hover:text-white'
                      }`}
                    >
                      <span className="text-sm font-black">{num} {num === 1 ? (t('part' as any) || 'Parte') : (t('parts' as any) || 'Partes')}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-zinc-300 block mb-2">
                  {t('durationPerPartMinutes' as any) || 'Duración por parte (minutos):'}
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {[3, 5, 10].map((dur) => (
                    <button
                      key={dur}
                      type="button"
                      onClick={() => setExtraDuration(dur)}
                      className={`p-2.5 rounded-xl border text-center transition-all ${
                        extraDuration === dur
                          ? 'bg-amber-500/20 border-amber-500 text-amber-400 font-bold'
                          : 'bg-zinc-800/60 border-white/5 text-zinc-400 hover:text-white'
                      }`}
                    >
                      <span className="text-xs font-bold">{dur} min</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-2 flex gap-2">
                <button
                  type="button"
                  onClick={() => setStep('main')}
                  className="flex-1 py-3 rounded-xl bg-zinc-800 text-zinc-300 hover:text-white text-xs font-bold transition-colors"
                >
                  {t('cancel' as any) || 'Atrás'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    setStep('main');
                    onStartExtraTime(extraPeriods, extraDuration);
                  }}
                  className="flex-1 py-3 rounded-xl bg-amber-500 text-black hover:bg-amber-400 text-xs font-black uppercase tracking-wider flex items-center justify-center gap-1.5 shadow-lg shadow-amber-950/50 transition-all active:scale-95"
                >
                  <Check size={16} />
                  {t('startOvertime' as any) || 'Iniciar Prórroga'}
                </button>
              </div>
            </div>
          )}
        </div>

      </div>
    </div>
  );
};
