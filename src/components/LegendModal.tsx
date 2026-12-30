import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Info, X, Settings } from 'lucide-react';

interface LegendModalProps {
  isOpen: boolean;
  onClose: () => void;
  onEditIcons: () => void;
  eventIconSettings: Record<string, any>;
  availableIcons: Record<string, any>;
  getEventIcon: (type: string, isStarter?: boolean, size?: number, event?: any) => React.ReactNode;
  t: (key: any) => string;
}

export const LegendModal: React.FC<LegendModalProps> = ({
  isOpen,
  onClose,
  onEditIcons,
  eventIconSettings,
  availableIcons,
  getEventIcon,
  t,
}) => {
  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[400] flex items-center justify-center p-4 bg-black/90 backdrop-blur-md">
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            className="bg-zinc-900 border border-white/10 rounded-3xl p-6 max-w-lg w-full max-h-[calc(100dvh-2rem)] overflow-y-auto"
          >
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-xl font-black flex items-center gap-2">
                <Info className="text-emerald-500" />
                {t('legend')}
              </h2>
              <button onClick={onClose} className="text-zinc-500 hover:text-white">
                <X className="w-6 h-6" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-8">
              {[
                { type: 'GOAL', label: t('goal') },
                { type: 'ASSIST', label: t('assist') },
                { type: 'YELLOW_CARD', label: t('yellowCard') },
                { type: 'RED_CARD', label: t('redCard') },
                { type: 'FOUL_ACCUMULABLE', label: t('foulAccumulable') },
                { type: 'FOUL_NON_ACCUMULABLE', label: t('foulNonAccumulable') },
                { type: 'FOUL_PENALTY', label: t('foulPenalty') },
                { type: 'SUBSTITUTION', label: t('substitution') },
                { type: 'TIMEOUT', label: t('timeout') },
                { type: 'PERIOD_START', label: t('periodStart') },
                { type: 'PERIOD_END', label: t('periodEnd') },
                { type: 'BREAK_START', label: t('breakStart') },
                { type: 'BREAK_END', label: t('breakEnd') },
              ].map((item) => {
                const custom = eventIconSettings?.[item.type + '_MY_TEAM'] || eventIconSettings?.[item.type];
                const IconComp = custom ? availableIcons[custom.iconName] : null;

                return (
                  <div key={item.type} className="flex items-center gap-3 p-3 bg-black/40 rounded-2xl border border-white/5">
                    <div
                      className="w-8 h-8 rounded-lg flex items-center justify-center border border-white/10 shrink-0"
                      style={custom ? { backgroundColor: custom.bgColor, borderColor: custom.bgColor } : {}}
                    >
                      {custom && IconComp ? (
                        <IconComp size={16} style={{ color: custom.iconColor }} />
                      ) : (
                        getEventIcon(
                          item.type === 'FOUL_ACCUMULABLE' || item.type === 'FOUL_NON_ACCUMULABLE' || item.type === 'FOUL_PENALTY'
                            ? 'FOUL'
                            : item.type,
                          false,
                          16,
                          {
                            type: 'FOUL',
                            foulType:
                              item.type === 'FOUL_NON_ACCUMULABLE'
                                ? 'NON_ACCUMULABLE'
                                : item.type === 'FOUL_PENALTY'
                                  ? 'PENALTY'
                                  : 'ACCUMULABLE',
                          } as any
                        )
                      )}
                    </div>
                    <span className="text-xs font-bold text-zinc-300">{item.label}</span>
                  </div>
                );
              })}
            </div>

            <div className="space-y-3">
              <button
                onClick={onEditIcons}
                className="w-full bg-blue-500 hover:bg-blue-400 text-black font-black py-4 rounded-xl transition-all flex items-center justify-center gap-2"
              >
                <Settings className="w-5 h-5" />
                {t('editIcons')}
              </button>
              <button
                onClick={onClose}
                className="w-full bg-zinc-800 hover:bg-zinc-700 text-white font-black py-4 rounded-xl transition-all"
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
