import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  X, RotateCcw, Check, Sparkles, Trophy, Award, AlertTriangle, ArrowLeftRight, Clock, Target, 
  Activity, Edit2, Zap, Flame, Star, Heart, Shield, Sword, ZapOff, XCircle, CheckCircle, Info, 
  User, Play, Flag, Timer, Square, Megaphone, Triangle, Footprints, Users, UserPlus, 
  UserMinus, MapPin, Calendar, History, ClipboardList, MessageSquare, Download, Circle, Disc, 
  RectangleVertical, CircleDot, Palette, Sliders
} from 'lucide-react';
import { useTranslation } from '../translations';
import { cn } from '../lib/utils';
import { SoccerBallIcon } from './SoccerBallIcon';

export const AVAILABLE_ICONS_LIST = [
  { name: 'Trophy', Icon: Trophy },
  { name: 'Award', Icon: Award },
  { name: 'AlertTriangle', Icon: AlertTriangle },
  { name: 'ArrowLeftRight', Icon: ArrowLeftRight },
  { name: 'Clock', Icon: Clock },
  { name: 'Target', Icon: Target },
  { name: 'Activity', Icon: Activity },
  { name: 'Zap', Icon: Zap },
  { name: 'Flame', Icon: Flame },
  { name: 'Star', Icon: Star },
  { name: 'Heart', Icon: Heart },
  { name: 'Shield', Icon: Shield },
  { name: 'Sword', Icon: Sword },
  { name: 'ZapOff', Icon: ZapOff },
  { name: 'XCircle', Icon: XCircle },
  { name: 'CheckCircle', Icon: CheckCircle },
  { name: 'Info', Icon: Info },
  { name: 'User', Icon: User },
  { name: 'Play', Icon: Play },
  { name: 'Flag', Icon: Flag },
  { name: 'Timer', Icon: Timer },
  { name: 'Square', Icon: Square },
  { name: 'Ball', Icon: SoccerBallIcon },
  { name: 'BallDot', Icon: CircleDot },
  { name: 'Card', Icon: RectangleVertical },
  { name: 'Whistle', Icon: Megaphone },
  { name: 'Cone', Icon: Triangle },
  { name: 'Steps', Icon: Footprints },
  { name: 'Team', Icon: Users },
  { name: 'SubIn', Icon: UserPlus },
  { name: 'SubOut', Icon: UserMinus },
  { name: 'Location', Icon: MapPin },
  { name: 'Calendar', Icon: Calendar },
  { name: 'History', Icon: History },
  { name: 'Tactics', Icon: ClipboardList },
  { name: 'Notes', Icon: MessageSquare },
  { name: 'Export', Icon: Download },
  { name: 'Circle', Icon: Circle },
  { name: 'Disc', Icon: Disc },
];

export const PRESET_COLORS = [
  '#3b82f6', // Blue
  '#ef4444', // Red
  '#10b981', // Emerald
  '#f59e0b', // Amber
  '#8b5cf6', // Violet
  '#ec4899', // Pink
  '#06b6d4', // Cyan
  '#f97316', // Orange
  '#a1a1aa', // Zinc
  '#ffffff', // White
];

export interface EventIconConfig {
  iconName: string;
  iconColor: string;
  bgColor: string;
}

interface EventIconsModalProps {
  isOpen: boolean;
  onClose: () => void;
  eventIconSettings: Record<string, EventIconConfig>;
  setEventIconSettings: React.Dispatch<React.SetStateAction<Record<string, EventIconConfig>>>;
}

export const EventIconsModal: React.FC<EventIconsModalProps> = ({
  isOpen,
  onClose,
  eventIconSettings,
  setEventIconSettings
}) => {
  const { t } = useTranslation();
  const [selectedType, setSelectedType] = useState<string>('GOAL');
  const [activeTab, setActiveTab] = useState<'MATCH' | 'FOULS' | 'TEAMS' | 'SYSTEM'>('MATCH');
  const [teamScope, setTeamScope] = useState<'ALL' | 'MY_TEAM' | 'RIVAL_TEAM'>('ALL');

  if (!isOpen) return null;

  const eventCategories = {
    MATCH: [
      { type: 'GOAL', label: t('goal'), defaultIcon: Trophy, defaultColor: '#3b82f6', defaultBg: '#3b82f633' },
      { type: 'ASSIST', label: t('assist'), defaultIcon: Award, defaultColor: '#3b82f6', defaultBg: '#3b82f633' },
      { type: 'PENALTY_SHOOTOUT_KICK', label: t('penaltyShootout') || 'Tanda de Penaltis', defaultIcon: Target, defaultColor: '#06b6d4', defaultBg: '#06b6d433' },
      { type: 'YELLOW_CARD', label: t('yellowCard'), defaultIcon: RectangleVertical, defaultColor: '#fbbf24', defaultBg: '#fbbf2433' },
      { type: 'RED_CARD', label: t('redCard'), defaultIcon: RectangleVertical, defaultColor: '#ef4444', defaultBg: '#ef444433' },
      { type: 'SUBSTITUTION', label: t('substitution'), defaultIcon: ArrowLeftRight, defaultColor: '#a1a1aa', defaultBg: '#a1a1aa33' },
      { type: 'TIMEOUT', label: t('timeout'), defaultIcon: Clock, defaultColor: '#a1a1aa', defaultBg: '#a1a1aa33' },
    ],
    FOULS: [
      { type: 'FOUL_PENALTY', label: t('foulPenalty') || 'Penalti / Doble Penalti', defaultIcon: Target, defaultColor: '#ef4444', defaultBg: '#ef444433' },
      { type: 'FOUL_ACCUMULABLE', label: t('foulAccumulable'), defaultIcon: AlertTriangle, defaultColor: '#f59e0b', defaultBg: '#f59e0b33' },
      { type: 'FOUL_NON_ACCUMULABLE', label: t('foulNonAccumulable'), defaultIcon: Activity, defaultColor: '#a1a1aa', defaultBg: '#a1a1aa33' },
    ],
    TEAMS: [
      { type: 'MY_TEAM', label: t('myTeam') || 'Equipo Local (Por defecto)', defaultIcon: User, defaultColor: '#3b82f6', defaultBg: '#3b82f633' },
      { type: 'RIVAL_TEAM', label: t('rival') || 'Equipo Rival (Por defecto)', defaultIcon: User, defaultColor: '#ef4444', defaultBg: '#ef444433' },
    ],
    SYSTEM: [
      { type: 'PERIOD_START', label: t('periodStart'), defaultIcon: Play, defaultColor: '#10b981', defaultBg: '#10b98133' },
      { type: 'PERIOD_END', label: t('periodEnd'), defaultIcon: Flag, defaultColor: '#a1a1aa', defaultBg: '#a1a1aa33' },
      { type: 'BREAK_START', label: t('breakStart'), defaultIcon: Timer, defaultColor: '#f59e0b', defaultBg: '#f59e0b33' },
      { type: 'BREAK_END', label: t('breakEnd'), defaultIcon: Square, defaultColor: '#a1a1aa', defaultBg: '#a1a1aa33' },
    ]
  };

  const allItems = [...eventCategories.MATCH, ...eventCategories.FOULS, ...eventCategories.TEAMS, ...eventCategories.SYSTEM];
  const currentItem = allItems.find(i => i.type === selectedType) || eventCategories.MATCH[0];

  const canHaveTeamScope = activeTab === 'MATCH' || activeTab === 'FOULS';
  const effectiveScope = canHaveTeamScope ? teamScope : 'ALL';
  const activeKey = effectiveScope === 'ALL' ? selectedType : `${selectedType}_${effectiveScope}`;

  const baseConfig = eventIconSettings?.[selectedType];
  const customConfig = eventIconSettings?.[activeKey];

  const defaultScopeColor = effectiveScope === 'MY_TEAM' ? '#3b82f6' : effectiveScope === 'RIVAL_TEAM' ? '#ef4444' : currentItem.defaultColor;
  const defaultScopeBg = effectiveScope === 'MY_TEAM' ? '#3b82f633' : effectiveScope === 'RIVAL_TEAM' ? '#ef444433' : currentItem.defaultBg;

  const activeIconName = customConfig?.iconName || baseConfig?.iconName || currentItem.defaultIcon.name || 'Trophy';
  const activeIconColor = customConfig?.iconColor || (effectiveScope === 'ALL' ? (baseConfig?.iconColor || defaultScopeColor) : defaultScopeColor);
  const activeBgColor = customConfig?.bgColor || (effectiveScope === 'ALL' ? (baseConfig?.bgColor || defaultScopeBg) : defaultScopeBg);

  const ActiveIconComp = AVAILABLE_ICONS_LIST.find(i => i.name === activeIconName)?.Icon || currentItem.defaultIcon;

  const updateSelectedConfig = (updates: Partial<EventIconConfig>) => {
    setEventIconSettings(prev => {
      const current = prev[activeKey] || {
        iconName: activeIconName,
        iconColor: activeIconColor,
        bgColor: activeBgColor
      };
      return {
        ...prev,
        [activeKey]: {
          ...current,
          ...updates
        }
      };
    });
  };

  const applyPresetLocalBlueRivalRed = () => {
    setEventIconSettings(prev => ({
      ...prev,
      [`${selectedType}_MY_TEAM`]: {
        iconName: activeIconName,
        iconColor: '#3b82f6',
        bgColor: '#3b82f633'
      },
      [`${selectedType}_RIVAL_TEAM`]: {
        iconName: activeIconName,
        iconColor: '#ef4444',
        bgColor: '#ef444433'
      }
    }));
  };

  const resetCurrentScope = () => {
    setEventIconSettings(prev => {
      const copy = { ...prev };
      delete copy[activeKey];
      return copy;
    });
  };

  const resetAllScopesForEvent = () => {
    setEventIconSettings(prev => {
      const copy = { ...prev };
      delete copy[selectedType];
      delete copy[`${selectedType}_MY_TEAM`];
      delete copy[`${selectedType}_RIVAL_TEAM`];
      delete copy[`${selectedType}_SYSTEM`];
      return copy;
    });
  };

  const resetAllTypes = () => {
    if (window.confirm('¿Deseas restablecer todos los iconos de eventos a los valores por defecto?')) {
      setEventIconSettings({});
    }
  };

  return (
    <div className="fixed inset-0 z-[800] flex items-center justify-center p-3 sm:p-4 md:p-6 bg-black/80 backdrop-blur-md">
      <motion.div 
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.95 }}
        className="bg-zinc-900 border border-white/10 rounded-3xl max-w-3xl w-full max-h-[90vh] flex flex-col overflow-hidden shadow-2xl"
      >
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-white/10 flex items-center justify-between bg-zinc-900/90 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center">
              <Palette className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg sm:text-xl font-black text-white uppercase tracking-tight">
                {t('editIcon') || 'Iconos y Colores de Eventos'}
              </h2>
              <p className="text-xs text-zinc-400 font-medium">
                Personaliza la apariencia visual de eventos, tarjetas y acciones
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

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6 custom-scrollbar">
          {/* Category Tabs */}
          <div className="flex gap-2 p-1 bg-black/40 rounded-2xl border border-white/5 overflow-x-auto no-scrollbar">
            {[
              { id: 'MATCH' as const, label: t('matchEvents') || 'Eventos' },
              { id: 'FOULS' as const, label: t('fouls') || 'Faltas' },
              { id: 'TEAMS' as const, label: 'Equipos' },
              { id: 'SYSTEM' as const, label: t('systemIcons') || 'Sistema' },
            ].map(tab => (
              <button
                key={tab.id}
                onClick={() => {
                  setActiveTab(tab.id);
                  const firstInCat = eventCategories[tab.id][0]?.type;
                  if (firstInCat) setSelectedType(firstInCat);
                }}
                className={cn(
                  "flex-1 py-2 px-3 rounded-xl text-xs font-black uppercase tracking-wider transition-all whitespace-nowrap text-center",
                  activeTab === tab.id
                    ? "bg-emerald-500 text-black shadow-lg shadow-emerald-950/20"
                    : "text-zinc-400 hover:text-white hover:bg-white/5"
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Event Selector Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2">
            {eventCategories[activeTab].map(item => {
              const baseC = eventIconSettings?.[item.type];
              const localC = eventIconSettings?.[`${item.type}_MY_TEAM`];
              const rivalC = eventIconSettings?.[`${item.type}_RIVAL_TEAM`];
              
              const activeC = canHaveTeamScope && teamScope === 'MY_TEAM' ? (localC || baseC) :
                              canHaveTeamScope && teamScope === 'RIVAL_TEAM' ? (rivalC || baseC) : baseC;

              const ItemIcon = activeC ? (AVAILABLE_ICONS_LIST.find(i => i.name === activeC.iconName)?.Icon || item.defaultIcon) : item.defaultIcon;
              const iColor = activeC?.iconColor || (teamScope === 'MY_TEAM' ? '#3b82f6' : teamScope === 'RIVAL_TEAM' ? '#ef4444' : item.defaultColor);
              const bColor = activeC?.bgColor || (teamScope === 'MY_TEAM' ? '#3b82f633' : teamScope === 'RIVAL_TEAM' ? '#ef444433' : item.defaultBg);
              const isSelected = selectedType === item.type;

              const hasCustomTeamOverrides = !!(localC || rivalC);

              return (
                <button
                  key={item.type}
                  onClick={() => setSelectedType(item.type)}
                  className={cn(
                    "p-2.5 rounded-2xl border flex flex-col items-center gap-2 transition-all relative group text-center",
                    isSelected
                      ? "bg-emerald-500/10 border-emerald-500 shadow-lg shadow-emerald-950/30 ring-2 ring-emerald-500/20"
                      : "bg-black/30 border-white/5 hover:border-white/20 hover:bg-black/50"
                  )}
                >
                  {/* Indicator for customized local/rival team styles */}
                  {canHaveTeamScope && hasCustomTeamOverrides && (
                    <div className="absolute top-1.5 right-1.5 flex items-center gap-0.5" title="Personalizado por equipo">
                      {localC && <div className="w-1.5 h-1.5 rounded-full bg-blue-500" />}
                      {rivalC && <div className="w-1.5 h-1.5 rounded-full bg-red-500" />}
                    </div>
                  )}

                  <div 
                    className="w-10 h-10 rounded-xl border flex items-center justify-center transition-transform group-hover:scale-110"
                    style={{ backgroundColor: bColor, borderColor: iColor + '44' }}
                  >
                    <ItemIcon size={20} style={{ color: iColor }} />
                  </div>
                  <span className="text-[10px] font-bold text-zinc-300 leading-tight line-clamp-1 w-full">
                    {item.label}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Customization Editor Area */}
          <div className="bg-black/40 border border-white/10 rounded-2xl p-4 sm:p-5 space-y-5">
            {/* Team Scope Selector (Local vs Rival vs General) */}
            {canHaveTeamScope && (
              <div className="space-y-2 pb-2 border-b border-white/10">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <label className="text-xs font-black uppercase tracking-wider text-zinc-300 flex items-center gap-1.5">
                    <Sliders className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Personalizar por Equipo:</span>
                  </label>

                  <button
                    type="button"
                    onClick={applyPresetLocalBlueRivalRed}
                    className="text-[11px] font-bold text-emerald-400 hover:text-emerald-300 bg-emerald-500/10 hover:bg-emerald-500/20 px-2.5 py-1 rounded-lg border border-emerald-500/20 transition-all flex items-center gap-1 self-start sm:self-auto"
                    title="Aplica azul al equipo local y rojo al rival para este evento"
                  >
                    <Sparkles className="w-3 h-3" />
                    <span>Azul Local / Rojo Rival</span>
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-2 p-1 bg-zinc-950/80 rounded-xl border border-white/5">
                  <button
                    type="button"
                    onClick={() => setTeamScope('ALL')}
                    className={cn(
                      "py-2 px-3 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5",
                      teamScope === 'ALL'
                        ? "bg-zinc-700 text-white shadow-sm"
                        : "text-zinc-400 hover:text-white hover:bg-white/5"
                    )}
                  >
                    <span className="w-2 h-2 rounded-full bg-zinc-400" />
                    <span>General (Ambos)</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setTeamScope('MY_TEAM')}
                    className={cn(
                      "py-2 px-3 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5",
                      teamScope === 'MY_TEAM'
                        ? "bg-blue-600 text-white shadow-sm"
                        : "text-blue-400 hover:text-white hover:bg-blue-500/10"
                    )}
                  >
                    <span className="w-2 h-2 rounded-full bg-blue-400" />
                    <span>Equipo Local</span>
                    {eventIconSettings?.[`${selectedType}_MY_TEAM`] && (
                      <Check className="w-3 h-3 ml-0.5 text-blue-200" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => setTeamScope('RIVAL_TEAM')}
                    className={cn(
                      "py-2 px-3 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5",
                      teamScope === 'RIVAL_TEAM'
                        ? "bg-red-600 text-white shadow-sm"
                        : "text-red-400 hover:text-white hover:bg-red-500/10"
                    )}
                  >
                    <span className="w-2 h-2 rounded-full bg-red-400" />
                    <span>Equipo Rival</span>
                    {eventIconSettings?.[`${selectedType}_RIVAL_TEAM`] && (
                      <Check className="w-3 h-3 ml-0.5 text-red-200" />
                    )}
                  </button>
                </div>
              </div>
            )}

            {/* Live Preview Box */}
            <div className="flex flex-col sm:flex-row items-center justify-between p-4 bg-zinc-900/80 rounded-2xl border border-white/5 gap-4">
              <div className="flex items-center gap-4">
                <div 
                  className="w-16 h-16 rounded-2xl border-2 flex items-center justify-center shadow-xl transition-all"
                  style={{ backgroundColor: activeBgColor, borderColor: activeIconColor }}
                >
                  <ActiveIconComp size={32} style={{ color: activeIconColor }} />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-black text-white">{currentItem.label}</h3>
                    {canHaveTeamScope && (
                      <span className={cn(
                        "text-[10px] font-black px-2 py-0.5 rounded-full uppercase tracking-wider",
                        effectiveScope === 'MY_TEAM' ? "bg-blue-500/20 text-blue-400 border border-blue-500/30" :
                        effectiveScope === 'RIVAL_TEAM' ? "bg-red-500/20 text-red-400 border border-red-500/30" :
                        "bg-zinc-800 text-zinc-400"
                      )}>
                        {effectiveScope === 'MY_TEAM' ? 'Local' : effectiveScope === 'RIVAL_TEAM' ? 'Rival' : 'Ambos'}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-zinc-400 font-mono mt-0.5">Clave: {activeKey}</p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={resetCurrentScope}
                  className="px-3 py-1.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all"
                  title="Restablecer este modo"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Restablecer ({effectiveScope === 'ALL' ? 'General' : effectiveScope === 'MY_TEAM' ? 'Local' : 'Rival'})</span>
                </button>
              </div>
            </div>

            {/* Icon Picker Grid */}
            <div className="space-y-2">
              <label className="text-xs font-black uppercase tracking-wider text-zinc-400 block">
                Seleccionar Icono / Símbolo
              </label>
              <div className="grid grid-cols-6 sm:grid-cols-10 gap-2 max-h-36 overflow-y-auto p-1.5 bg-zinc-950/60 rounded-xl border border-white/5 custom-scrollbar">
                {AVAILABLE_ICONS_LIST.map(({ name, Icon }) => {
                  const isCurrentIcon = activeIconName === name;
                  return (
                    <button
                      key={name}
                      onClick={() => updateSelectedConfig({ iconName: name })}
                      title={name}
                      className={cn(
                        "aspect-square rounded-xl flex items-center justify-center transition-all p-2",
                        isCurrentIcon 
                          ? "bg-emerald-500 text-black shadow-md shadow-emerald-500/20 scale-105" 
                          : "bg-zinc-800/80 text-zinc-400 hover:bg-zinc-700 hover:text-white"
                      )}
                    >
                      <Icon size={18} />
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Color Controls */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Icon Color Picker */}
              <div className="space-y-2 bg-zinc-900/60 p-3 rounded-xl border border-white/5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-black uppercase tracking-wider text-zinc-400">
                    Color del Icono
                  </label>
                  <input 
                    type="color" 
                    value={activeIconColor.slice(0, 7)}
                    onChange={(e) => updateSelectedConfig({ iconColor: e.target.value })}
                    className="w-6 h-6 rounded border-0 bg-transparent cursor-pointer"
                  />
                </div>
                <div className="flex flex-wrap gap-2">
                  {PRESET_COLORS.map(color => (
                    <button
                      key={color}
                      onClick={() => updateSelectedConfig({ iconColor: color })}
                      className={cn(
                        "w-6 h-6 rounded-full border-2 transition-transform hover:scale-110",
                        activeIconColor.toLowerCase() === color.toLowerCase() ? "border-white scale-110 shadow-md" : "border-transparent"
                      )}
                      style={{ backgroundColor: color }}
                    />
                  ))}
                </div>
              </div>

              {/* Background Color Picker */}
              <div className="space-y-2 bg-zinc-900/60 p-3 rounded-xl border border-white/5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-black uppercase tracking-wider text-zinc-400">
                    Color de Fondo
                  </label>
                  <input 
                    type="color" 
                    value={activeBgColor.slice(0, 7)}
                    onChange={(e) => updateSelectedConfig({ bgColor: e.target.value + '33' })}
                    className="w-6 h-6 rounded border-0 bg-transparent cursor-pointer"
                  />
                </div>
                <div className="flex flex-wrap gap-2">
                  {PRESET_COLORS.map(color => (
                    <button
                      key={color}
                      onClick={() => updateSelectedConfig({ bgColor: color + '33' })}
                      className={cn(
                        "w-6 h-6 rounded-full border-2 transition-transform hover:scale-110",
                        activeBgColor.toLowerCase().startsWith(color.toLowerCase()) ? "border-white scale-110 shadow-md" : "border-transparent"
                      )}
                      style={{ backgroundColor: color + '44' }}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="p-4 sm:p-5 border-t border-white/10 bg-zinc-900/90 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <button
            onClick={resetAllTypes}
            className="px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-400 hover:text-white rounded-xl text-xs font-bold transition-all"
          >
            Restablecer Todos
          </button>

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
