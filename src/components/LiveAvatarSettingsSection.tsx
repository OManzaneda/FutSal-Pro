import React, { useState, useRef } from 'react';
import { motion } from 'motion/react';
import { User, Sparkles, RotateCcw, Compass, ChevronLeft, ChevronRight, Eye, EyeOff } from 'lucide-react';
import { LiveAvatarSettings, DEFAULT_LIVE_AVATAR_SETTINGS, Player, MatchEvent } from '../types';
import { PitchPlayer, parsePositionToAngle } from './FutsalPitch';
import { useTranslation } from '../translations';
import { cn } from '../lib/utils';

interface LiveAvatarSettingsSectionProps {
  avatarSettings: LiveAvatarSettings;
  setAvatarSettings: (settings: LiveAvatarSettings | ((prev: LiveAvatarSettings) => LiveAvatarSettings)) => void;
  pitchColor?: 'blue' | 'green' | 'parquet' | 'black';
}

type BadgeElementType = 'number' | 'entry' | 'captain' | 'goals' | 'timer' | 'cards';

interface BadgeElementInfo {
  id: BadgeElementType;
  label: string;
  badgeSymbol: string;
  colorClass: string;
  defaultAngle: number;
  showKey: keyof LiveAvatarSettings;
  angleKey: keyof LiveAvatarSettings;
  posKey: keyof LiveAvatarSettings;
}

const BADGE_ELEMENTS: BadgeElementInfo[] = [
  { id: 'number', label: 'Dorsal (#11)', badgeSymbol: '11', colorClass: 'bg-white text-black', defaultAngle: 210, showKey: 'showNumber', angleKey: 'numberAngle', posKey: 'numberPosition' },
  { id: 'entry', label: 'Entradas (3)', badgeSymbol: '3', colorClass: 'bg-emerald-500 text-black', defaultAngle: 300, showKey: 'showEntryCount', angleKey: 'entryAngle', posKey: 'entryCountPosition' },
  { id: 'captain', label: 'Capitán (C)', badgeSymbol: 'C', colorClass: 'bg-zinc-900 text-amber-400 border border-amber-500/40', defaultAngle: 120, showKey: 'showCaptain', angleKey: 'captainAngle', posKey: 'captainPosition' },
  { id: 'goals', label: 'Goles (⚽)', badgeSymbol: '⚽', colorClass: 'bg-white text-black', defaultAngle: 60, showKey: 'showGoals', angleKey: 'goalsAngle', posKey: 'goalsPosition' },
  { id: 'timer', label: 'Crono (14:25)', badgeSymbol: '⏱️', colorClass: 'bg-zinc-950 text-emerald-400 border border-emerald-500/40', defaultAngle: 150, showKey: 'showTimer', angleKey: 'timerAngle', posKey: 'timerPosition' },
  { id: 'cards', label: 'Tarjetas (🟨)', badgeSymbol: '🟨', colorClass: 'bg-yellow-400 text-black', defaultAngle: 0, showKey: 'showCards', angleKey: 'cardsAngle', posKey: 'cardsPosition' },
];

const CLOCK_PRESETS = [
  { hour: 12, angle: 0, label: '12h (Arriba)' },
  { hour: 1, angle: 30, label: '1h' },
  { hour: 2, angle: 60, label: '2h (Sup. Der)' },
  { hour: 3, angle: 90, label: '3h (Derecha)' },
  { hour: 4, angle: 120, label: '4h (Inf. Der)' },
  { hour: 5, angle: 150, label: '5h' },
  { hour: 6, angle: 180, label: '6h (Abajo)' },
  { hour: 7, angle: 210, label: '7h (Inf. Izq)' },
  { hour: 8, angle: 240, label: '8h' },
  { hour: 9, angle: 270, label: '9h (Izquierda)' },
  { hour: 10, angle: 300, label: '10h (Sup. Izq)' },
  { hour: 11, angle: 330, label: '11h' },
];

export const LiveAvatarSettingsSection: React.FC<LiveAvatarSettingsSectionProps> = ({
  avatarSettings,
  setAvatarSettings,
  pitchColor = 'blue'
}) => {
  const { t } = useTranslation();

  // Selected element for orbital rotation
  const [selectedElement, setSelectedElement] = useState<BadgeElementType>('number');

  // Interactive ring state & drag ref
  const ringRef = useRef<HTMLDivElement>(null);
  const isDraggingRing = useRef(false);

  // Mock test player for the live interactive preview
  const [hasCustomPhoto, setHasCustomPhoto] = useState(false);
  const [testYellowCards, setTestYellowCards] = useState(1);
  const [testRedCards, setTestRedCards] = useState(0);
  const [testGoals, setTestGoals] = useState(1);
  const [testCaptain, setTestCaptain] = useState(true);
  const [testEntryCount, setTestEntryCount] = useState(3);
  const [testTimePlayed, setTestTimePlayed] = useState(865); // 14:25
  const [testIsOnPitch, setTestIsOnPitch] = useState(true);
  const [testBenchState, setTestBenchState] = useState<'proposed' | 'recovered' | 'normal'>('proposed');

  const previewPlayer: Player = {
    id: 'preview-player-1',
    teamId: 'team-preview',
    name: 'FERRÃO',
    number: 11,
    position: 'PIVO',
    photoUrl: hasCustomPhoto 
      ? 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80'
      : '',
    stats: {
      goals: testGoals,
      assists: 1,
      yellowCards: testYellowCards,
      redCards: testRedCards,
      fouls: 0,
      minutesPlayed: 14,
      matchesPlayed: 1
    },
    isCaptain: testCaptain
  };

  const previewEvents: MatchEvent[] = [
    ...Array(testGoals).fill(null).map((_, i) => ({
      id: `preview-goal-${i}`,
      matchId: 'm1',
      type: 'GOAL' as const,
      playerId: 'preview-player-1',
      period: 1,
      timestamp: 400,
      realTimestamp: Date.now()
    })),
    ...Array(testYellowCards).fill(null).map((_, i) => ({
      id: `preview-yellow-${i}`,
      matchId: 'm1',
      type: 'YELLOW_CARD' as const,
      playerId: 'preview-player-1',
      period: 1,
      timestamp: 500,
      realTimestamp: Date.now()
    })),
    ...Array(testRedCards).fill(null).map((_, i) => ({
      id: `preview-red-${i}`,
      matchId: 'm1',
      type: 'RED_CARD' as const,
      playerId: 'preview-player-1',
      period: 1,
      timestamp: 600,
      realTimestamp: Date.now()
    }))
  ];

  const updateSettings = (key: keyof LiveAvatarSettings, value: any) => {
    setAvatarSettings(prev => ({
      ...DEFAULT_LIVE_AVATAR_SETTINGS,
      ...prev,
      [key]: value
    }));
  };

  const resetToDefaults = () => {
    setAvatarSettings(DEFAULT_LIVE_AVATAR_SETTINGS);
  };

  const activeSettings = {
    ...DEFAULT_LIVE_AVATAR_SETTINGS,
    ...avatarSettings
  };

  const activeBadgeInfo = BADGE_ELEMENTS.find(b => b.id === selectedElement) || BADGE_ELEMENTS[0];

  const getCurrentAngle = (elemType: BadgeElementType): number => {
    const info = BADGE_ELEMENTS.find(b => b.id === elemType);
    if (!info) return 0;
    const customAngle = activeSettings[info.angleKey] as number | undefined;
    if (customAngle !== undefined) return customAngle;
    const posStr = activeSettings[info.posKey] as string | undefined;
    return parsePositionToAngle(posStr, info.defaultAngle);
  };

  const setCurrentAngle = (elemType: BadgeElementType, angle: number) => {
    const info = BADGE_ELEMENTS.find(b => b.id === elemType);
    if (!info) return;
    const normalizedAngle = (Math.round(angle) % 360 + 360) % 360;
    updateSettings(info.angleKey, normalizedAngle);
  };

  const activeAngle = getCurrentAngle(selectedElement);

  // Calculate angle from touch / mouse pointer position relative to circular ring center
  const updateAngleFromPointer = (clientX: number, clientY: number) => {
    if (!ringRef.current) return;
    const rect = ringRef.current.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = clientX - cx;
    const dy = clientY - cy;
    let deg = Math.atan2(dy, dx) * (180 / Math.PI) + 90;
    if (deg < 0) deg += 360;
    setCurrentAngle(selectedElement, Math.round(deg));
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    isDraggingRing.current = true;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    updateAngleFromPointer(e.clientX, e.clientY);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (isDraggingRing.current) {
      updateAngleFromPointer(e.clientX, e.clientY);
    }
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    if (isDraggingRing.current) {
      isDraggingRing.current = false;
      try { (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId); } catch (_) {}
    }
  };

  const getPitchBgClass = () => {
    switch (pitchColor) {
      case 'green': return 'bg-emerald-950/80 border-emerald-500/20';
      case 'parquet': return 'bg-[#451a03]/80 border-amber-500/20';
      case 'black': return 'bg-zinc-950 border-white/10';
      case 'blue':
      default:
        return 'bg-[#002244]/80 border-blue-500/20';
    }
  };

  // Convert current angle into approximate clock hour label
  const getClockHourLabel = (angle: number) => {
    const hour = Math.round((angle % 360) / 30);
    const displayHour = hour === 0 ? 12 : hour;
    return `${displayHour}h (${angle}°)`;
  };

  return (
    <div className="bg-zinc-900/50 border border-white/5 rounded-xl p-4 space-y-4 w-full max-w-full overflow-x-clip">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h2 className="text-[11px] font-black uppercase tracking-widest text-emerald-400 flex items-center gap-2">
          <User className="w-3.5 h-3.5" />
          {t('liveAvatarSettings' as any) || 'Avatares en Vivo'}
        </h2>
        <button
          onClick={resetToDefaults}
          className="flex items-center gap-1 text-[9px] font-bold text-zinc-400 hover:text-white bg-black/40 hover:bg-zinc-800 px-2 py-1 rounded-md border border-white/5 transition-all"
          title={t('resetAvatarSettings' as any)}
        >
          <RotateCcw className="w-2.5 h-2.5" />
          {t('resetAvatarSettings' as any) || 'Restablecer'}
        </button>
      </div>

      <p className="text-[10px] text-zinc-400 leading-relaxed">
        Selecciona un elemento y **gíralo 360°** alrededor del círculo del jugador para colocarlo en cualquier ángulo o posición.
      </p>

      {/* Interactive Orbital Preview Area */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-[9px] font-black text-zinc-400 uppercase tracking-widest flex items-center gap-1.5">
            <Compass className="w-3.5 h-3.5 text-emerald-400" />
            Posicionamiento Circular Interactivo
          </span>
          <span className="text-[9px] font-black text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded-full">
            {getClockHourLabel(activeAngle)}
          </span>
        </div>

        {/* Live Pitch Canvas Preview with Touch Wheel Ring */}
        <div className={cn(
          "relative rounded-2xl border p-4 sm:p-6 flex flex-col md:flex-row items-center justify-around gap-6 overflow-hidden shadow-inner min-h-[220px]",
          getPitchBgClass()
        )}>
          {/* Pitch lines background visual */}
          <div className="absolute inset-0 pointer-events-none opacity-15 bg-[radial-gradient(#ffffff_1px,transparent_1px)] [background-size:16px_16px]" />
          <div className="absolute top-1/2 left-0 right-0 h-px bg-white/10 pointer-events-none -translate-y-1/2" />

          {/* Player Avatar Circle + Interactive Circular Touch Ring */}
          <div className="relative z-10 flex flex-col items-center justify-center py-4">
            {/* Circular Orbit Ring (Touch & Drag target) */}
            <div 
              ref={ringRef}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              className="relative w-44 h-44 rounded-full border-2 border-dashed border-emerald-500/40 bg-black/20 flex items-center justify-center cursor-grab active:cursor-grabbing touch-none select-none shadow-2xl transition-all hover:border-emerald-400/70"
            >
              {/* Radial angle guide lines */}
              <div className="absolute inset-0 rounded-full border border-white/5 pointer-events-none" />
              <div className="absolute inset-2 rounded-full border border-white/5 pointer-events-none" />

              {/* 12 Clock Hour Touch Nodes on Ring Perimeter */}
              {CLOCK_PRESETS.map((p) => {
                const rad = ((p.angle - 90) * Math.PI) / 180;
                const r = 78; // distance from center in px
                const x = 88 + r * Math.cos(rad);
                const y = 88 + r * Math.sin(rad);
                const isCurrentHour = Math.abs((activeAngle % 360) - p.angle) < 15 || Math.abs((activeAngle % 360) - p.angle) > 345;

                return (
                  <button
                    key={p.hour}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setCurrentAngle(selectedElement, p.angle);
                    }}
                    style={{ left: `${x}px`, top: `${y}px` }}
                    className={cn(
                      "absolute -translate-x-1/2 -translate-y-1/2 w-5 h-5 rounded-full text-[8px] font-mono font-black flex items-center justify-center transition-all z-20 shadow-md",
                      isCurrentHour 
                        ? "bg-emerald-500 text-black scale-125 ring-2 ring-white shadow-emerald-500/50" 
                        : "bg-zinc-900/90 text-zinc-400 hover:bg-zinc-700 hover:text-white border border-white/10"
                    )}
                    title={`${p.hour}h (${p.angle}°)`}
                  >
                    {p.hour}
                  </button>
                );
              })}

              {/* Orbital Target Indicator Pointer (Active selected badge position) */}
              {(() => {
                const rad = ((activeAngle - 90) * Math.PI) / 180;
                const r = 78;
                const px = 88 + r * Math.cos(rad);
                const py = 88 + r * Math.sin(rad);

                return (
                  <div
                    style={{ left: `${px}px`, top: `${py}px` }}
                    className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-none z-30"
                  >
                    <div className="relative flex items-center justify-center">
                      <div className="w-8 h-8 rounded-full bg-emerald-500/30 animate-ping absolute" />
                      <div className="w-4 h-4 rounded-full bg-emerald-400 border-2 border-white shadow-[0_0_12px_rgba(16,185,129,0.9)] flex items-center justify-center" />
                    </div>
                  </div>
                );
              })()}

              {/* Centered PitchPlayer Avatar */}
              <div className="relative z-10 pointer-events-auto">
                <PitchPlayer
                  player={previewPlayer}
                  isHome={true}
                  onSwap={() => {}}
                  isSelected={false}
                  matchStats={{
                    timePlayed: testTimePlayed,
                    entryCount: testEntryCount
                  }}
                  matchEvents={previewEvents}
                  isOnPitch={testIsOnPitch}
                  isLeastMinutesOnBench={!testIsOnPitch && testBenchState === 'proposed'}
                  isBenchReady={!testIsOnPitch && testBenchState === 'recovered'}
                  avatarSettings={activeSettings}
                  currentMatchTime={testTimePlayed}
                  teamAverageTimePlayed={400}
                />
              </div>
            </div>

            <span className="text-[8px] font-bold text-zinc-400 tracking-wider mt-2 flex items-center gap-1">
              👈 Toca o arrastra sobre el anillo para girar el elemento 👉
            </span>
          </div>

          {/* Test Player Toggles */}
          <div className="relative z-10 bg-black/60 backdrop-blur-md rounded-xl p-3 border border-white/10 space-y-2 text-[9px] w-full md:w-auto shrink-0">
            <span className="text-[8px] font-black uppercase text-zinc-400 tracking-wider block border-b border-white/10 pb-1">
              Ver / Ocultar en prueba:
            </span>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => {
                  const nextOnPitch = !testIsOnPitch;
                  setTestIsOnPitch(nextOnPitch);
                  if (!nextOnPitch) setTestBenchState('proposed');
                }}
                className={cn(
                  "px-2 py-1 rounded border text-[8px] font-bold transition-all flex items-center justify-center gap-1",
                  testIsOnPitch ? "bg-emerald-500/20 border-emerald-500 text-emerald-300" : "bg-purple-500/20 border-purple-500 text-purple-300"
                )}
              >
                {testIsOnPitch ? 'En Pista 🏃' : 'Banquillo 🪑'}
              </button>
              <button
                type="button"
                onClick={() => {
                  if (testIsOnPitch) {
                    if (testTimePlayed <= 200) {
                      setTestTimePlayed(390); // Yellow (Aviso cambio)
                    } else if (testTimePlayed <= 450) {
                      setTestTimePlayed(600); // Red (Fatiga alta)
                    } else {
                      setTestTimePlayed(120); // Green (Fresco)
                    }
                  } else {
                    if (testBenchState === 'proposed') setTestBenchState('recovered');
                    else if (testBenchState === 'recovered') setTestBenchState('normal');
                    else setTestBenchState('proposed');
                  }
                }}
                className={cn(
                  "px-2 py-1 rounded border text-[8px] font-bold transition-all flex items-center justify-center gap-1",
                  testIsOnPitch 
                    ? (testTimePlayed > 450 
                        ? "bg-red-500/20 border-red-500 text-red-300 animate-pulse" 
                        : testTimePlayed > 200 
                          ? "bg-yellow-500/20 border-yellow-500 text-yellow-300"
                          : "bg-emerald-500/20 border-emerald-500 text-emerald-300")
                    : (testBenchState === 'proposed' 
                        ? "bg-emerald-500/20 border-emerald-500 text-emerald-300" 
                        : testBenchState === 'recovered' 
                          ? "bg-yellow-500/20 border-yellow-500 text-yellow-300 ring-1 ring-yellow-400/40" 
                          : "bg-black/30 border-white/5 text-zinc-400")
                )}
              >
                {testIsOnPitch 
                  ? (testTimePlayed > 450 ? 'Fatiga: Alta 🪫' : testTimePlayed > 200 ? 'Aviso Cambio ⚡' : 'Fatiga: Fresco 🟢') 
                  : (testBenchState === 'proposed' 
                      ? 'Banquillo Propuesto 🟢' 
                      : testBenchState === 'recovered' 
                        ? 'Banquillo Recuperado ⚡' 
                        : 'Banquillo Descanso')}
              </button>
              <button
                type="button"
                onClick={() => setHasCustomPhoto(!hasCustomPhoto)}
                className={cn(
                  "px-2 py-1 rounded border text-[8px] font-bold transition-all flex items-center justify-center gap-1",
                  hasCustomPhoto ? "bg-emerald-500/20 border-emerald-500 text-emerald-300" : "bg-black/30 border-white/5 text-zinc-400"
                )}
              >
                {hasCustomPhoto ? 'Foto Persona' : 'Silueta'}
              </button>
              <button
                type="button"
                onClick={() => setTestCaptain(!testCaptain)}
                className={cn(
                  "px-2 py-1 rounded border text-[8px] font-bold transition-all flex items-center justify-center gap-1",
                  testCaptain ? "bg-amber-500/20 border-amber-500 text-amber-300" : "bg-black/30 border-white/5 text-zinc-400"
                )}
              >
                Capitán (C)
              </button>
              <button
                type="button"
                onClick={() => setTestGoals(testGoals > 0 ? 0 : 1)}
                className={cn(
                  "px-2 py-1 rounded border text-[8px] font-bold transition-all flex items-center justify-center gap-1",
                  testGoals > 0 ? "bg-emerald-500/20 border-emerald-500 text-emerald-300" : "bg-black/30 border-white/5 text-zinc-400"
                )}
              >
                Gol ⚽
              </button>
              <button
                type="button"
                onClick={() => setTestYellowCards(testYellowCards > 0 ? 0 : 1)}
                className={cn(
                  "px-2 py-1 rounded border text-[8px] font-bold transition-all flex items-center justify-center gap-1",
                  testYellowCards > 0 ? "bg-yellow-500/20 border-yellow-500 text-yellow-300" : "bg-black/30 border-white/5 text-zinc-400"
                )}
              >
                Tarjeta 🟨
              </button>
              <button
                type="button"
                onClick={() => setTestEntryCount(testEntryCount > 0 ? 0 : 3)}
                className={cn(
                  "px-2 py-1 rounded border text-[8px] font-bold transition-all flex items-center justify-center gap-1",
                  testEntryCount > 0 ? "bg-emerald-500/20 border-emerald-500 text-emerald-300" : "bg-black/30 border-white/5 text-zinc-400"
                )}
              >
                Entradas ({testEntryCount})
              </button>
              <button
                type="button"
                onClick={() => setTestTimePlayed(testTimePlayed > 0 ? 0 : 865)}
                className={cn(
                  "px-2 py-1 rounded border text-[8px] font-bold transition-all flex items-center justify-center gap-1",
                  testTimePlayed > 0 ? "bg-blue-500/20 border-blue-500 text-blue-300" : "bg-black/30 border-white/5 text-zinc-400"
                )}
              >
                Crono
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Selector of Element to Rotate Around Avatar */}
      <div className="space-y-2 bg-black/40 p-3 rounded-xl border border-white/5">
        <span className="text-[9px] font-black text-zinc-400 uppercase tracking-widest block">
          1. Selecciona el elemento que deseas girar:
        </span>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {BADGE_ELEMENTS.map((badge) => {
            const isSelected = selectedElement === badge.id;
            const currentAngle = getCurrentAngle(badge.id);
            const isVisible = !!activeSettings[badge.showKey];

            return (
              <div
                key={badge.id}
                role="button"
                tabIndex={0}
                onClick={() => setSelectedElement(badge.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setSelectedElement(badge.id);
                  }
                }}
                className={cn(
                  "p-2.5 rounded-xl border text-left transition-all flex items-center justify-between gap-2 cursor-pointer select-none",
                  isSelected
                    ? "bg-emerald-500/20 border-emerald-500 text-white shadow-lg ring-1 ring-emerald-500/30"
                    : "bg-zinc-950/60 border-white/5 text-zinc-400 hover:border-white/10 hover:bg-zinc-900"
                )}
              >
                <div className="flex items-center gap-2">
                  <div className={cn("w-6 h-6 rounded-full font-black text-[10px] flex items-center justify-center shrink-0 shadow", badge.colorClass)}>
                    {badge.badgeSymbol}
                  </div>
                  <div>
                    <div className="text-[9px] font-black uppercase text-white truncate">
                      {badge.label}
                    </div>
                    <div className="text-[8px] font-mono text-emerald-400">
                      {getClockHourLabel(currentAngle)}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    updateSettings(badge.showKey, !isVisible);
                  }}
                  className={cn(
                    "p-1 rounded text-[8px] transition-all shrink-0",
                    isVisible ? "text-emerald-400 hover:bg-emerald-500/20" : "text-zinc-600 hover:bg-zinc-800"
                  )}
                  title={isVisible ? "Ocultar en avatar" : "Mostrar en avatar"}
                >
                  {isVisible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Rotational Control Wheel & Dial for Active Element */}
      <div className="space-y-3 bg-black/40 p-3.5 rounded-xl border border-white/5">
        <div className="flex items-center justify-between">
          <span className="text-[9px] font-black text-zinc-400 uppercase tracking-widest flex items-center gap-1.5">
            <Compass className="w-3.5 h-3.5 text-emerald-400" />
            2. Ajuste de Ángulo de Giro: <span className="text-emerald-400">{activeBadgeInfo.label}</span>
          </span>
          <span className="text-[10px] font-mono font-black text-emerald-400">
            {activeAngle}°
          </span>
        </div>

        {/* Continuous Range Angle Slider */}
        <div className="space-y-1">
          <input
            type="range"
            min="0"
            max="355"
            step="5"
            value={activeAngle}
            onChange={(e) => setCurrentAngle(selectedElement, parseInt(e.target.value, 10))}
            className="w-full h-2 bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-emerald-500"
          />
          <div className="flex justify-between text-[7px] font-mono text-zinc-500 uppercase tracking-widest">
            <span>0° (12h)</span>
            <span>90° (3h)</span>
            <span>180° (6h)</span>
            <span>270° (9h)</span>
            <span>360°</span>
          </div>
        </div>

        {/* Fine Steps & Rotate Controls */}
        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          <button
            type="button"
            onClick={() => setCurrentAngle(selectedElement, activeAngle - 15)}
            className="px-2.5 py-1.5 bg-zinc-950 hover:bg-zinc-800 border border-white/10 rounded-lg text-[9px] font-bold text-zinc-300 hover:text-white transition-all flex items-center gap-1"
          >
            <ChevronLeft className="w-3 h-3" />
            -15°
          </button>
          <button
            type="button"
            onClick={() => setCurrentAngle(selectedElement, activeAngle + 15)}
            className="px-2.5 py-1.5 bg-zinc-950 hover:bg-zinc-800 border border-white/10 rounded-lg text-[9px] font-bold text-zinc-300 hover:text-white transition-all flex items-center gap-1"
          >
            +15°
            <ChevronRight className="w-3 h-3" />
          </button>
          <button
            type="button"
            onClick={() => setCurrentAngle(selectedElement, activeAngle + 180)}
            className="px-2.5 py-1.5 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-300 rounded-lg text-[9px] font-bold transition-all ml-auto"
          >
            Invertir (180°)
          </button>
        </div>

        {/* Clock Presets Fast Grid */}
        <div className="space-y-1.5 pt-1 border-t border-white/5">
          <span className="text-[8px] font-black text-zinc-500 uppercase tracking-widest">
            Posiciones rápidas de reloj:
          </span>
          <div className="grid grid-cols-4 sm:grid-cols-6 gap-1">
            {CLOCK_PRESETS.map((p) => {
              const isSelected = Math.abs((activeAngle % 360) - p.angle) < 15 || Math.abs((activeAngle % 360) - p.angle) > 345;
              return (
                <button
                  key={p.hour}
                  type="button"
                  onClick={() => setCurrentAngle(selectedElement, p.angle)}
                  className={cn(
                    "py-1.5 px-1 rounded border text-[8px] font-bold transition-all text-center truncate",
                    isSelected
                      ? "bg-emerald-500/20 border-emerald-500 text-emerald-300 shadow-sm"
                      : "bg-zinc-950 border-white/5 text-zinc-400 hover:border-white/10 hover:bg-zinc-900"
                  )}
                >
                  {p.hour}h ({p.angle}°)
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Name Style & Display Mode Settings */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 bg-black/30 p-3 rounded-xl border border-white/5">
        <div className="space-y-1.5">
          <span className="text-[9px] font-black text-zinc-400 uppercase tracking-widest block">
            Estilo del Nombre del Jugador:
          </span>
          <div className="grid grid-cols-3 gap-1.5">
            {[
              { id: 'curved' as const, label: t('avatarNameCurved' as any) || 'Curvado' },
              { id: 'horizontal' as const, label: t('avatarNameHorizontal' as any) || 'Horizontal' },
              { id: 'none' as const, label: t('avatarNameNone' as any) || 'Sin Nombre' }
            ].map(opt => (
              <button
                key={opt.id}
                type="button"
                onClick={() => updateSettings('nameStyle', opt.id)}
                className={cn(
                  "py-2 px-1 rounded-md border text-[9px] font-bold uppercase transition-all text-center cursor-pointer",
                  activeSettings.nameStyle === opt.id
                    ? "bg-emerald-500/20 border-emerald-500 text-emerald-400 shadow-sm font-black"
                    : "bg-black/40 border-white/5 text-zinc-400 hover:border-white/10"
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <span className="text-[9px] font-black text-zinc-400 uppercase tracking-widest block">
            Texto del Avatar (Nombre / Apellido / Alias):
          </span>
          <div className="grid grid-cols-2 gap-1.5">
            {[
              { id: 'fullName' as const, label: 'Nombre + Apellido', example: 'POL BOBER' },
              { id: 'firstName' as const, label: 'Solo Nombre', example: 'POL' },
              { id: 'firstSurname' as const, label: 'Solo Apellido', example: 'BOBER' },
              { id: 'alias' as const, label: 'Alias Jugador', example: 'ALIAS' }
            ].map(opt => (
              <button
                key={opt.id}
                type="button"
                onClick={() => updateSettings('avatarDisplayMode', opt.id)}
                className={cn(
                  "p-1.5 rounded-md border text-[9px] font-bold uppercase transition-all flex items-center justify-between gap-1 cursor-pointer",
                  (activeSettings.avatarDisplayMode || 'fullName') === opt.id
                    ? "bg-emerald-500/20 border-emerald-500 text-emerald-400 shadow-sm font-black"
                    : "bg-black/40 border-white/5 text-zinc-400 hover:border-white/10"
                )}
              >
                <span className="truncate">{opt.label}</span>
                <span className="text-[8px] font-mono opacity-70 shrink-0">({opt.example})</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Timer Mode Setting: Accumulated vs Shift */}
      <div className="bg-black/30 p-3 rounded-xl border border-white/5 space-y-1.5">
        <span className="text-[9px] font-black text-zinc-400 uppercase tracking-widest block">
          Modo del Crono de los Avatares (Tiempo Jugado):
        </span>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => updateSettings('timerDisplayMode', 'accumulated')}
            className={cn(
              "p-2 rounded-md border text-[9px] font-bold uppercase transition-all flex flex-col text-left cursor-pointer",
              (activeSettings.timerDisplayMode !== 'shift')
                ? "bg-emerald-500/20 border-emerald-500 text-emerald-400 shadow-sm font-black"
                : "bg-black/40 border-white/5 text-zinc-400 hover:border-white/10"
            )}
          >
            <div className="flex items-center justify-between">
              <span>Acumulado Total Partido</span>
              <span className="text-[8px] font-mono px-1.5 py-0.2 rounded bg-emerald-500/20 text-emerald-300">Recomendado</span>
            </div>
            <span className="text-[8px] font-normal opacity-70 normal-case mt-0.5">
              Continúa sumando los minutos jugados al cambiar de parte o de turno (no se reinicia a 0).
            </span>
          </button>
          <button
            type="button"
            onClick={() => updateSettings('timerDisplayMode', 'shift')}
            className={cn(
              "p-2 rounded-md border text-[9px] font-bold uppercase transition-all flex flex-col text-left cursor-pointer",
              activeSettings.timerDisplayMode === 'shift'
                ? "bg-emerald-500/20 border-emerald-500 text-emerald-400 shadow-sm font-black"
                : "bg-black/40 border-white/5 text-zinc-400 hover:border-white/10"
            )}
          >
            <span>Turno Continuo en Pista</span>
            <span className="text-[8px] font-normal opacity-70 normal-case mt-0.5">
              Mide solo los minutos del turno continuo actual en pista (se reinicia al salir o cambiar de parte).
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
