import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Plus, Minus } from 'lucide-react';
import { useTranslation } from '../translations';

interface ScoreEditModalProps {
  isOpen: boolean;
  onClose: () => void;
  teamName: string;
  score: number;
  onUpdateScore: (newScore: number) => void;
}

export const ScoreEditModal: React.FC<ScoreEditModalProps> = ({
  isOpen,
  onClose,
  teamName,
  score,
  onUpdateScore
}) => {
  const { t } = useTranslation();

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[800] flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/80 backdrop-blur-md"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.9, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: 20 }}
            className="relative w-full max-w-sm bg-zinc-900 border border-white/10 rounded-3xl overflow-hidden shadow-2xl"
          >
            <div className="p-6">
              <div className="flex items-center justify-between mb-8">
                <div>
                  <h3 className="text-xl font-black text-white">{t('editScore')}</h3>
                  <p className="text-zinc-500 text-sm font-bold uppercase tracking-wider">{teamName}</p>
                </div>
                <button
                  onClick={onClose}
                  className="p-2 hover:bg-white/10 rounded-full transition-colors"
                >
                  <X className="w-6 h-6 text-zinc-400" />
                </button>
              </div>

              <div className="flex flex-col items-center gap-8">
                <div className="text-8xl font-black text-white tabular-nums">
                  {Number(score) || 0}
                </div>

                <div className="flex items-center gap-6 w-full">
                  <button
                    onClick={() => onUpdateScore(Math.max(0, (Number(score) || 0) - 1))}
                    className="flex-1 aspect-square bg-zinc-800 hover:bg-zinc-700 border border-white/5 rounded-2xl flex items-center justify-center transition-all active:scale-95 group"
                  >
                    <Minus className="w-10 h-10 text-red-500 md:group-hover:scale-110 transition-transform" />
                  </button>
                  <button
                    onClick={() => onUpdateScore((Number(score) || 0) + 1)}
                    className="flex-1 aspect-square bg-emerald-500 hover:bg-emerald-400 rounded-2xl flex items-center justify-center transition-all active:scale-95 group"
                  >
                    <Plus className="w-10 h-10 text-black md:group-hover:scale-110 transition-transform" />
                  </button>
                </div>
              </div>

              <button
                onClick={onClose}
                className="w-full mt-8 py-4 bg-white/5 hover:bg-white/10 text-white font-black rounded-2xl transition-colors"
              >
                {t('close')}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
