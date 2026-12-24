import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { AlertTriangle, X, Check, RotateCcw } from 'lucide-react';
import { cn } from '../lib/utils';
import { useTranslation } from '../translations';

interface ConfirmationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  type?: 'danger' | 'warning' | 'info';
  icon?: React.ReactNode;
}

export const ConfirmationModal: React.FC<ConfirmationModalProps> = ({
  isOpen,
  onClose,
  onConfirm,
  title,
  message,
  confirmText,
  cancelText,
  type = 'danger',
  icon
}) => {
  const { t } = useTranslation();

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/80 backdrop-blur-sm"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.9, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: 20 }}
            className="relative w-full max-w-sm bg-zinc-900 border border-white/10 rounded-3xl p-8 shadow-2xl text-center overflow-hidden"
          >
            <div className={cn(
              "w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-6",
              type === 'danger' && "bg-red-500/20 text-red-500",
              type === 'warning' && "bg-yellow-500/20 text-yellow-500",
              type === 'info' && "bg-blue-500/20 text-blue-500"
            )}>
              {icon || (type === 'danger' ? <AlertTriangle className="w-8 h-8" /> : <RotateCcw className="w-8 h-8" />)}
            </div>
            
            <h2 className="text-2xl font-black mb-2 text-white">{title}</h2>
            <p className="text-zinc-400 mb-8 text-sm leading-relaxed">
              {message}
            </p>
            
            <div className="flex flex-col gap-3">
              <button
                onClick={() => {
                  onConfirm();
                  onClose();
                }}
                className={cn(
                  "w-full py-4 rounded-2xl font-black transition-all shadow-lg active:scale-95",
                  type === 'danger' && "bg-red-500 hover:bg-red-400 text-white shadow-red-500/20",
                  type === 'warning' && "bg-yellow-500 hover:bg-yellow-400 text-black shadow-yellow-500/20",
                  type === 'info' && "bg-blue-500 hover:bg-blue-400 text-white shadow-blue-500/20"
                )}
              >
                {confirmText || t('confirm')}
              </button>
              <button
                onClick={onClose}
                className="w-full py-4 bg-zinc-800 hover:bg-zinc-700 text-white font-black rounded-2xl transition-all active:scale-95"
              >
                {cancelText || t('cancel')}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
