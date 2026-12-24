import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Zap,
  X,
  Check,
  Minus,
  Plus,
  Flame,
  Scale,
  Shield,
  BellOff,
  BookmarkCheck,
  RotateCcw,
  Timer,
  Users,
  AlertTriangle
} from 'lucide-react';
import {
  FatigueControlSettings,
  FatigueTrafficLightMode,
  FATIGUE_PRESETS,
  DEFAULT_LIVE_AVATAR_SETTINGS,
  LiveAvatarSettings,
  getResolvedFatigueRedMinutes
} from '../types';
import { cn } from '../lib/utils';

interface FatigueControlModalProps {
  isOpen: boolean;
  onClose: () => void;
  effectiveSettings: LiveAvatarSettings;
  defaultSettings: LiveAvatarSettings;
  hasMatchOverride: boolean;
  onApplyToMatch: (settings: FatigueControlSettings) => void;
  onSaveAsDefault: (settings: FatigueControlSettings) => void;
  onResetToDefault: () => void;
}

const formatSecondsCompact = (seconds: number) => {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return secs > 0 ? `${mins}m ${secs}s` : `${mins}m`;
};

const MODE_OPTIONS: Array<{
  id: FatigueTrafficLightMode;
  label: string;
  desc: string;
}> = [
  {
    id: 'shift',
    label: 'Físico (Turno)',
    desc: 'Solo mide tiempo seguido en pista y quién descansó más en banquillo.'
  },
  {
    id: 'mixed',
    label: 'Mixto',
    desc: 'Combina desgaste del turno, descanso mínimo y reparto equilibrado.'
  },
  {
    id: 'fairplay',
    label: 'Reparto (Fair Play)',
    desc: 'Prioriza equilibrar los minutos totales de toda la plantilla.'
  }
];

const buildInitialDraft = (settings: LiveAvatarSettings): FatigueControlSettings => {
  const yellow = settings.fatigueThresholdMinutes ?? DEFAULT_LIVE_AVATAR_SETTINGS.fatigueThresholdMinutes ?? 5;
  const red = getResolvedFatigueRedMinutes(yellow, settings.fatigueRedThresholdMinutes);
  return {
    showFatigueIndicator: settings.showFatigueIndicator !== false,
    showFairPlayHighlight: settings.showFairPlayHighlight !== false,
    fatigueThresholdMinutes: yellow,
    fatigueRedThresholdMinutes: red,
    minRestSeconds: settings.minRestSeconds ?? DEFAULT_LIVE_AVATAR_SETTINGS.minRestSeconds ?? 90,
    fatigueMode: settings.fatigueMode || DEFAULT_LIVE_AVATAR_SETTINGS.fatigueMode || 'mixed'
  };
};

export const FatigueControlModal: React.FC<FatigueControlModalProps> = ({
  isOpen,
  onClose,
  effectiveSettings,
  defaultSettings,
  hasMatchOverride,
  onApplyToMatch,
  onSaveAsDefault,
  onResetToDefault
}) => {
  const [draft, setDraft] = useState<FatigueControlSettings>(() => buildInitialDraft(effectiveSettings));

  useEffect(() => {
    if (isOpen) {
      setDraft(buildInitialDraft(effectiveSettings));
    }
  }, [isOpen, effectiveSettings]);

  const showPitch = draft.showFatigueIndicator !== false;
  const showBench = draft.showFairPlayHighlight !== false;
  const yellowMinutes = draft.fatigueThresholdMinutes ?? 5;
  const redMinutes = getResolvedFatigueRedMinutes(yellowMinutes, draft.fatigueRedThresholdMinutes);
  const restSeconds = draft.minRestSeconds ?? 90;
  const mode: FatigueTrafficLightMode = draft.fatigueMode || 'mixed';

  const activePresetId = (() => {
    if (!showPitch && !showBench) return 'off';
    if (showPitch && showBench) {
      if (yellowMinutes === 3 && redMinutes === 4 && restSeconds === 60) return 'intense';
      if (yellowMinutes === 5 && redMinutes === 7 && restSeconds === 90) return 'standard';
      if (yellowMinutes === 8 && redMinutes === 10 && restSeconds === 120) return 'conservative';
    }
    return null;
  })();

  const handlePresetClick = (presetId: 'intense' | 'standard' | 'conservative' | 'off') => {
    const preset = FATIGUE_PRESETS.find(p => p.id === presetId);
    if (!preset) return;
    setDraft(prev => ({
      ...prev,
      ...preset.settings
    }));
  };

  const adjustYellowMinutes = (delta: number) => {
    setDraft(prev => {
      const currentYellow = prev.fatigueThresholdMinutes ?? 5;
      const nextYellow = Math.min(15, Math.max(2, currentYellow + delta));
      const currentRed = getResolvedFatigueRedMinutes(currentYellow, prev.fatigueRedThresholdMinutes);
      const nextRed = Math.min(20, Math.max(nextYellow + 1, currentRed));
      return {
        ...prev,
        showFatigueIndicator: true,
        fatigueThresholdMinutes: nextYellow,
        fatigueRedThresholdMinutes: nextRed
      };
    });
  };

  const adjustRedMinutes = (delta: number) => {
    setDraft(prev => {
      const currentYellow = prev.fatigueThresholdMinutes ?? 5;
      const currentRed = getResolvedFatigueRedMinutes(currentYellow, prev.fatigueRedThresholdMinutes);
      const nextRed = Math.min(20, Math.max(3, currentRed + delta));
      const nextYellow = nextRed <= currentYellow ? Math.max(2, nextRed - 1) : currentYellow;
      return {
        ...prev,
        showFatigueIndicator: true,
        fatigueThresholdMinutes: nextYellow,
        fatigueRedThresholdMinutes: nextRed
      };
    });
  };

  const adjustRest = (delta: number) => {
    setDraft(prev => ({
      ...prev,
      showFairPlayHighlight: true,
      minRestSeconds: Math.min(180, Math.max(30, (prev.minRestSeconds ?? 90) + delta))
    }));
  };

  const defYellow = defaultSettings.fatigueThresholdMinutes ?? 5;
  const defRed = getResolvedFatigueRedMinutes(defYellow, defaultSettings.fatigueRedThresholdMinutes);
  const defaultSummary = `${
    defaultSettings.showFatigueIndicator === false && defaultSettings.showFairPlayHighlight === false
      ? 'Apagado'
      : `${defYellow}m/${defRed}m · ${formatSecondsCompact(defaultSettings.minRestSeconds ?? 90)}`
  }`;

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-[260] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/80 backdrop-blur-md"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.98 }}
            transition={{ duration: 0.18 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-md bg-zinc-900 border-t sm:border border-white/15 rounded-t-3xl sm:rounded-3xl p-4 sm:p-5 shadow-2xl max-h-[90vh] overflow-y-auto space-y-4"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <div className="w-8 h-8 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400 shrink-0">
                    <Zap className="w-4 h-4" />
                  </div>
                  <h2 className="text-base sm:text-lg font-black text-white tracking-tight">
                    Semáforo y Cansancio
                  </h2>
                  {hasMatchOverride ? (
                    <span className="px-2 py-0.5 rounded-md text-[10px] font-bold uppercase bg-amber-500/15 text-amber-300 border border-amber-500/30">
                      Este partido
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded-md text-[10px] font-bold uppercase bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                      Por defecto
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-zinc-400">
                  Ajusta al instante cómo avisan pista y banquillo. Predeterminado actual: <span className="text-zinc-200 font-semibold">{defaultSummary}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-xl bg-zinc-800/80 hover:bg-zinc-700 text-zinc-400 hover:text-white transition-colors shrink-0 cursor-pointer"
                aria-label="Cerrar"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* 1. Perfiles rápidos */}
            <div className="space-y-1.5">
              <div className="text-[10px] font-black uppercase tracking-wider text-zinc-400">
                1. Perfil de partido (1 toque)
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {FATIGUE_PRESETS.map((preset) => {
                  const isActive = activePresetId === preset.id;
                  const icon =
                    preset.id === 'intense' ? <Flame className="w-4 h-4" /> :
                    preset.id === 'standard' ? <Scale className="w-4 h-4" /> :
                    preset.id === 'conservative' ? <Shield className="w-4 h-4" /> :
                    <BellOff className="w-4 h-4" />;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => handlePresetClick(preset.id)}
                      className={cn(
                        "p-2.5 rounded-2xl border text-left transition-all flex flex-col gap-1 cursor-pointer active:scale-95",
                        isActive
                          ? preset.id === 'off'
                            ? "bg-zinc-700/80 border-zinc-400 text-white shadow-lg"
                            : "bg-emerald-500/20 border-emerald-400 text-white shadow-lg shadow-emerald-950/30"
                          : "bg-black/30 border-white/10 text-zinc-300 hover:border-white/25 hover:bg-black/45"
                      )}
                    >
                      <div className={cn(
                        "flex items-center justify-between",
                        isActive ? (preset.id === 'off' ? "text-zinc-200" : "text-emerald-300") : "text-zinc-400"
                      )}>
                        {icon}
                        {isActive && <Check className="w-3.5 h-3.5" />}
                      </div>
                      <div className="text-xs font-black leading-tight">{preset.label}</div>
                      <div className="text-[10px] font-mono text-zinc-400">{preset.subtitle}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 2. Criterio de ejecución */}
            <div className="space-y-1.5">
              <div className="text-[10px] font-black uppercase tracking-wider text-zinc-400">
                2. Criterio del semáforo
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {MODE_OPTIONS.map((opt) => {
                  const selected = mode === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setDraft(prev => ({ ...prev, fatigueMode: opt.id }))}
                      className={cn(
                        "px-2.5 py-2 rounded-xl border text-center transition-all cursor-pointer active:scale-95",
                        selected
                          ? "bg-amber-500/20 border-amber-400 text-amber-200 shadow-md"
                          : "bg-black/30 border-white/10 text-zinc-400 hover:text-zinc-200 hover:border-white/20"
                      )}
                    >
                      <div className="text-[11px] font-black leading-tight">{opt.label}</div>
                    </button>
                  );
                })}
              </div>
              <p className="text-[11px] text-zinc-400 bg-black/25 border border-white/5 rounded-xl px-3 py-2 leading-snug">
                {MODE_OPTIONS.find(o => o.id === mode)?.desc}
              </p>
            </div>

            {/* 3. Ajuste fino táctil + interruptores */}
            <div className="space-y-2">
              <div className="text-[10px] font-black uppercase tracking-wider text-zinc-400">
                3. Ajuste rápido
              </div>

              {/* Pista: Semáforo Amarillo y Rojo */}
              <div className="p-3 rounded-2xl bg-black/35 border border-white/10 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <Timer className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    <span className="text-xs font-black text-white truncate">Semáforo en pista</span>
                    <button
                      type="button"
                      onClick={() => setDraft(prev => ({ ...prev, showFatigueIndicator: !showPitch }))}
                      className={cn(
                        "px-2 py-0.5 rounded-md text-[9px] font-black uppercase cursor-pointer transition-colors",
                        showPitch ? "bg-emerald-500 text-black" : "bg-zinc-800 text-zinc-400"
                      )}
                    >
                      {showPitch ? 'ON' : 'OFF'}
                    </button>
                  </div>
                  <div className="text-[10px] font-mono text-zinc-400 shrink-0">
                    <span className="text-emerald-400">0–{yellowMinutes}m</span>
                    <span className="mx-1">·</span>
                    <span className="text-amber-400">{yellowMinutes}–{redMinutes}m</span>
                    <span className="mx-1">·</span>
                    <span className="text-red-400">≥{redMinutes}m</span>
                  </div>
                </div>

                {/* Amarillo: Aviso cambio */}
                <div className="flex items-center justify-between gap-3 pt-1 border-t border-white/5">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-full bg-yellow-400 shadow-[0_0_8px_rgba(250,204,21,0.8)] shrink-0" />
                      <span className="text-[11px] font-bold text-zinc-100 truncate">Aviso cambio (Amarillo)</span>
                    </div>
                    <div className="text-[10px] text-zinc-400 pl-4">
                      Empieza la ventana recomendada de cambio
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => adjustYellowMinutes(-1)}
                      disabled={yellowMinutes <= 2}
                      className="w-8 h-8 rounded-xl bg-zinc-800 hover:bg-zinc-700 disabled:opacity-40 text-white flex items-center justify-center border border-white/10 cursor-pointer active:scale-95"
                      aria-label="Restar 1 minuto aviso amarillo"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <div className={cn(
                      "w-12 text-center font-mono font-black text-sm",
                      showPitch ? "text-amber-400" : "text-zinc-500 line-through"
                    )}>
                      {yellowMinutes}m
                    </div>
                    <button
                      type="button"
                      onClick={() => adjustYellowMinutes(1)}
                      disabled={yellowMinutes >= 15}
                      className="w-8 h-8 rounded-xl bg-zinc-800 hover:bg-zinc-700 disabled:opacity-40 text-white flex items-center justify-center border border-white/10 cursor-pointer active:scale-95"
                      aria-label="Sumar 1 minuto aviso amarillo"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Rojo: Cansancio máximo */}
                <div className="flex items-center justify-between gap-3 pt-1.5 border-t border-white/5">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-full bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.85)] shrink-0" />
                      <span className="text-[11px] font-bold text-zinc-100 truncate">Cansado / Fatiga (Rojo)</span>
                    </div>
                    <div className="text-[10px] text-zinc-400 pl-4 flex items-center gap-1">
                      <AlertTriangle className="w-2.5 h-2.5 text-red-400/80 shrink-0 hidden xs:inline" />
                      <span>Cambio urgente (siempre mayor que amarillo)</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => adjustRedMinutes(-1)}
                      disabled={redMinutes <= 3}
                      className="w-8 h-8 rounded-xl bg-zinc-800 hover:bg-zinc-700 disabled:opacity-40 text-white flex items-center justify-center border border-white/10 cursor-pointer active:scale-95"
                      aria-label="Restar 1 minuto fatiga roja"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <div className={cn(
                      "w-12 text-center font-mono font-black text-sm",
                      showPitch ? "text-red-400" : "text-zinc-500 line-through"
                    )}>
                      {redMinutes}m
                    </div>
                    <button
                      type="button"
                      onClick={() => adjustRedMinutes(1)}
                      disabled={redMinutes >= 20}
                      className="w-8 h-8 rounded-xl bg-zinc-800 hover:bg-zinc-700 disabled:opacity-40 text-white flex items-center justify-center border border-white/10 cursor-pointer active:scale-95"
                      aria-label="Sumar 1 minuto fatiga roja"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Banquillo */}
              <div className="p-3 rounded-2xl bg-black/35 border border-white/10 flex items-center justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <Users className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span className="text-xs font-black text-white truncate">Banquillo (propuesto)</span>
                    <button
                      type="button"
                      onClick={() => setDraft(prev => ({ ...prev, showFairPlayHighlight: !showBench }))}
                      className={cn(
                        "px-2 py-0.5 rounded-md text-[9px] font-black uppercase cursor-pointer transition-colors",
                        showBench ? "bg-emerald-500 text-black" : "bg-zinc-800 text-zinc-400"
                      )}
                    >
                      {showBench ? 'ON' : 'OFF'}
                    </button>
                  </div>
                  <div className="text-[10px] text-zinc-400 mt-0.5">
                    Descanso mínimo antes de proponer
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => adjustRest(-15)}
                    disabled={restSeconds <= 30}
                    className="w-8 h-8 rounded-xl bg-zinc-800 hover:bg-zinc-700 disabled:opacity-40 text-white flex items-center justify-center border border-white/10 cursor-pointer active:scale-95"
                    aria-label="Restar 15 segundos"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <div className={cn(
                    "w-14 text-center font-mono font-black text-xs sm:text-sm",
                    showBench ? "text-emerald-400" : "text-zinc-500 line-through"
                  )}>
                    {formatSecondsCompact(restSeconds)}
                  </div>
                  <button
                    type="button"
                    onClick={() => adjustRest(15)}
                    disabled={restSeconds >= 180}
                    className="w-8 h-8 rounded-xl bg-zinc-800 hover:bg-zinc-700 disabled:opacity-40 text-white flex items-center justify-center border border-white/10 cursor-pointer active:scale-95"
                    aria-label="Sumar 15 segundos"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>

            {/* 4. Botones de guardado */}
            <div className="pt-1 space-y-2">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onApplyToMatch(draft);
                    onClose();
                  }}
                  className="w-full py-3 px-4 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-black font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg shadow-emerald-950/30 transition-all cursor-pointer active:scale-98"
                >
                  <Check className="w-4 h-4 stroke-[2.5]" />
                  <span>Aplicar a este partido</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onSaveAsDefault(draft);
                    onClose();
                  }}
                  className="w-full py-3 px-4 rounded-2xl bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 border border-amber-400/50 font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-all cursor-pointer active:scale-98"
                >
                  <BookmarkCheck className="w-4 h-4" />
                  <span>Guardar por defecto</span>
                </button>
              </div>
              {hasMatchOverride && (
                <button
                  type="button"
                  onClick={() => {
                    onResetToDefault();
                    onClose();
                  }}
                  className="w-full py-2 px-3 rounded-xl bg-zinc-800/70 hover:bg-zinc-800 text-zinc-300 hover:text-white text-[11px] font-bold flex items-center justify-center gap-1.5 border border-white/10 transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Volver a valores por defecto ({defaultSummary})</span>
                </button>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};

