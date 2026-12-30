import React, { useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { CheckCircle, AlertCircle, X } from 'lucide-react';
import { cn } from '../lib/utils';

export type ToastType = 'success' | 'error' | 'info';

interface ToastProps {
  message: string;
  type: ToastType;
  onClose: () => void;
  duration?: number;
}

export const Toast: React.FC<ToastProps> = ({ message, type, onClose, duration = 3000 }) => {
  const onCloseRef = React.useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const timer = setTimeout(() => {
      onCloseRef.current();
    }, duration);
    return () => clearTimeout(timer);
  }, [message, type, duration]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 50, scale: 0.9 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, scale: 0.9, transition: { duration: 0.2 } }}
      className={cn(
        "fixed top-6 left-1/2 -translate-x-1/2 z-[999999] flex items-center gap-3 px-6 py-3.5 rounded-2xl shadow-2xl border backdrop-blur-md min-w-[320px] max-w-[92vw] font-bold text-sm",
        type === 'success' && "bg-zinc-900/95 border-emerald-500/60 text-emerald-400 shadow-emerald-950/40",
        type === 'error' && "bg-zinc-900/95 border-red-500/60 text-red-400 shadow-red-950/40",
        type === 'info' && "bg-zinc-900/95 border-blue-500/60 text-blue-400 shadow-blue-950/40"
      )}
    >
      {type === 'success' && <CheckCircle className="w-5 h-5 shrink-0" />}
      {type === 'error' && <AlertCircle className="w-5 h-5 shrink-0" />}
      {type === 'info' && <AlertCircle className="w-5 h-5 shrink-0" />}
      
      <p className="text-sm font-bold flex-1">{message}</p>
      
      <button 
        onClick={onClose}
        className="p-1 hover:bg-white/10 rounded-full transition-colors"
      >
        <X className="w-4 h-4" />
      </button>
    </motion.div>
  );
};
