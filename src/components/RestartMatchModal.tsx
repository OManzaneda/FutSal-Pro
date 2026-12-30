import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { RotateCcw } from 'lucide-react';

interface RestartMatchModalProps {
  isOpen: boolean;
  onCancel: () => void;
  onConfirm: () => void;
  t: (key: any) => string;
}

export const RestartMatchModal: React.FC<RestartMatchModalProps> = ({
  isOpen,
  onCancel,
  onConfirm,
  t,
}) => {
  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/90 backdrop-blur-md">
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            className="bg-zinc-900 border border-white/10 rounded-3xl p-8 max-w-sm w-full text-center"
          >
            <div className="w-16 h-16 bg-yellow-500/20 rounded-full flex items-center justify-center mx-auto mb-6">
              <RotateCcw className="w-8 h-8 text-yellow-500" />
            </div>
            <h2 className="text-2xl font-black mb-2">{t('restartMatch')}</h2>
            <p className="text-zinc-400 mb-8">{t('restartMatchConfirm')}</p>
            <div className="flex gap-3">
              <button
                onClick={onCancel}
                className="flex-1 bg-zinc-800 hover:bg-zinc-700 text-white font-bold py-3 rounded-xl transition-all"
              >
                {t('cancel')}
              </button>
              <button
                onClick={onConfirm}
                className="flex-1 bg-yellow-500 hover:bg-yellow-400 text-black font-bold py-3 rounded-xl transition-all shadow-lg shadow-yellow-500/20"
              >
                {t('restart')}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
