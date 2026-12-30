import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { StickyNote, X, FileText, Check } from 'lucide-react';
import { Match, Team } from '../types';

interface MatchNotesModalProps {
  isOpen: boolean;
  match: Match | null;
  teams: Team[];
  onClose: () => void;
  onChangeNotes: (notes: string) => void;
  t: (key: any) => string;
}

export const MatchNotesModal: React.FC<MatchNotesModalProps> = ({
  isOpen,
  match,
  teams,
  onClose,
  onChangeNotes,
  t,
}) => {
  return (
    <AnimatePresence>
      {isOpen && match && (
        <motion.div
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.98 }}
          transition={{ duration: 0.15 }}
          className="fixed inset-0 z-[800] w-full h-[100dvh] bg-zinc-950 text-white flex flex-col overflow-hidden select-none"
        >
          {/* Fullscreen Header */}
          <div className="bg-zinc-900/90 border-b border-white/10 px-4 sm:px-6 py-3.5 flex items-center justify-between shrink-0 backdrop-blur-md">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-400 flex items-center justify-center shrink-0 shadow-lg shadow-emerald-500/20">
                <StickyNote className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-lg sm:text-xl font-black text-white uppercase tracking-tight">
                  {t('matchNotes')}
                </h2>
                <p className="text-zinc-400 text-xs mt-0.5">
                  {teams.find(tm => tm.id === match.teamAId)?.name || 'Local'} vs{' '}
                  {teams.find(tm => tm.id === match.teamBId)?.name || 'Visitante'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={onClose}
                className="p-2 sm:p-2.5 hover:bg-white/10 active:scale-95 rounded-2xl text-zinc-400 hover:text-white transition-all cursor-pointer border border-white/5"
                title="Cerrar"
              >
                <X className="w-6 h-6" />
              </button>
            </div>
          </div>

          {/* Fullscreen Content */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 md:p-8 flex flex-col max-w-5xl mx-auto w-full">
            <div className="flex-1 flex flex-col bg-zinc-900/40 border border-white/10 rounded-3xl p-4 sm:p-6 shadow-xl backdrop-blur-sm">
              <div className="flex items-center justify-between mb-3">
                <label className="text-xs font-bold text-zinc-400 uppercase tracking-wider flex items-center gap-2">
                  <FileText className="w-4 h-4 text-emerald-400" />
                  {t('notes')} / Anotaciones Tácticas
                </label>
                <span className="text-[11px] text-zinc-500 font-medium">
                  {(match.notes || '').length} caracteres
                </span>
              </div>

              <textarea
                value={match.notes || ''}
                onChange={(e) => onChangeNotes(e.target.value)}
                placeholder={
                  t('tacticalNotesPlaceholder') ||
                  'Escribe aquí observaciones del rival, jugadas a balón parado, correcciones tácticas, notas para el descanso o recordatorios...'
                }
                className="flex-1 w-full bg-black/40 border border-white/10 rounded-2xl p-4 sm:p-5 text-sm sm:text-base text-zinc-200 placeholder:text-zinc-600 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 outline-none resize-none leading-relaxed transition-all"
              />
            </div>
          </div>

          {/* Fullscreen Footer */}
          <div className="bg-zinc-900/80 border-t border-white/10 px-4 sm:px-6 py-3.5 flex items-center justify-end shrink-0 backdrop-blur-md">
            <div className="max-w-5xl mx-auto w-full flex items-center justify-end gap-3">
              <button
                onClick={onClose}
                className="px-6 py-3 bg-emerald-500 hover:bg-emerald-400 text-black font-black text-sm rounded-xl transition-all shadow-lg shadow-emerald-500/20 active:scale-95 cursor-pointer flex items-center gap-2"
              >
                <Check className="w-4 h-4 stroke-[3]" />
                {t('saveAndClose')}
              </button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
