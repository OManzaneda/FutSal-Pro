import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { LogOut, RotateCcw } from 'lucide-react';

interface ExitMatchModalProps {
  isOpen: boolean;
  onClose: () => void;
  onRestart: () => void;
  onExit: () => void;
  t: (key: any) => string;
}

export const ExitMatchModal: React.FC<ExitMatchModalProps> = ({
  isOpen,
  onClose,
  onRestart,
  onExit,
  t,
}) => {
  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[300] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            className="bg-zinc-900 border border-white/10 rounded-3xl p-8 max-w-sm w-full shadow-2xl text-center"
          >
            <div className="w-16 h-16 bg-red-500/20 rounded-full flex items-center justify-center mx-auto mb-6">
              <LogOut className="w-8 h-8 text-red-500" />
            </div>
            <h2 className="text-2xl font-black mb-2">{t('exitMatchTitle')}</h2>
            <p className="text-zinc-400 mb-8">{t('exitMatchDesc')}</p>
            <div className="flex flex-col gap-3">
              <div className="flex gap-3">
                <button
                  onClick={onRestart}
                  className="flex-1 bg-yellow-500 hover:bg-yellow-400 text-black font-bold py-3 rounded-xl transition-all shadow-lg shadow-yellow-500/20 flex items-center justify-center gap-2"
                >
                  <RotateCcw size={18} />
                  {t('restart')}
                </button>
                <button
                  onClick={onExit}
                  className="flex-1 bg-red-500 hover:bg-red-400 text-white font-bold py-3 rounded-xl transition-all shadow-lg shadow-red-500/20 flex items-center justify-center gap-2"
                >
                  <LogOut size={18} />
                  {t('exit')}
                </button>
              </div>
              <button
                onClick={onClose}
                className="w-full bg-zinc-800 hover:bg-zinc-700 text-white font-bold py-3 rounded-xl transition-all"
              >
                {t('cancel')}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
