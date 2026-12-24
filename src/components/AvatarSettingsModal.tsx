import React from 'react';
import { motion } from 'motion/react';
import { X, User, Sparkles } from 'lucide-react';
import { LiveAvatarSettings, DEFAULT_LIVE_AVATAR_SETTINGS } from '../types';
import { LiveAvatarSettingsSection } from './LiveAvatarSettingsSection';
import { useTranslation } from '../translations';

interface AvatarSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  avatarSettings: LiveAvatarSettings;
  setAvatarSettings: (settings: LiveAvatarSettings | ((prev: LiveAvatarSettings) => LiveAvatarSettings)) => void;
  pitchColor?: 'blue' | 'green' | 'parquet' | 'black';
}

export const AvatarSettingsModal: React.FC<AvatarSettingsModalProps> = ({
  isOpen,
  onClose,
  avatarSettings,
  setAvatarSettings,
  pitchColor = 'blue'
}) => {
  const { t } = useTranslation();

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[500] flex items-center justify-center p-3 sm:p-4 md:p-6 bg-black/80 backdrop-blur-md">
      <motion.div 
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.95 }}
        className="bg-zinc-900 border border-white/10 rounded-3xl max-w-4xl w-full max-h-[90vh] flex flex-col overflow-hidden shadow-2xl"
      >
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-white/10 flex items-center justify-between bg-zinc-900/90 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-500/10 border border-blue-500/20 text-blue-400 flex items-center justify-center">
              <User className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg sm:text-xl font-black text-white uppercase tracking-tight">
                {t('liveAvatarSettingsTitle' as any) || 'Configuración de Avatares en Vivo'}
              </h2>
              <p className="text-xs text-zinc-400 font-medium">
                Personaliza forma, tamaño, posición, indicadores y badges de los jugadores en pista
              </p>
            </div>
          </div>
          <button 
            onClick={onClose}
            className="p-2 text-zinc-400 hover:text-white bg-white/5 hover:bg-white/10 rounded-full transition-all"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Content */}
        <div className="flex-1 overflow-y-auto overflow-x-hidden p-3 sm:p-6 custom-scrollbar w-full max-w-full">
          <LiveAvatarSettingsSection 
            avatarSettings={avatarSettings || DEFAULT_LIVE_AVATAR_SETTINGS}
            setAvatarSettings={setAvatarSettings}
            pitchColor={pitchColor}
          />
        </div>

        {/* Modal Footer */}
        <div className="p-4 sm:p-5 border-t border-white/10 bg-zinc-900/90 flex justify-end shrink-0">
          <button
            onClick={onClose}
            className="px-6 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-black font-black rounded-xl text-xs uppercase tracking-wider transition-all shadow-lg shadow-emerald-950/20"
          >
            Guardar y Cerrar
          </button>
        </div>
      </motion.div>
    </div>
  );
};
