import React, { useState, useRef, useEffect } from 'react';
import { motion } from 'motion/react';
import { RotateCcw, Shield, Zap, Sparkles } from 'lucide-react';

import { Player } from '../types';
import { cn } from '../lib/utils';
import { PlayerAvatar } from './PlayerAvatar';

export interface Position {
  id: string;
  x: number;
  y: number;
  label: string;
}

export const STANDARD_FORMATIONS: { name: string; desc: string; positions: Position[] }[] = [
  {
    name: '1-2-1 (Rombo)',
    desc: 'Estándar y equilibrado',
    positions: [
      { id: 'POS_0', x: 50, y: 84, label: 'GK' },
      { id: 'POS_1', x: 50, y: 58, label: 'Cierre' },
      { id: 'POS_2', x: 18, y: 42, label: 'Ala Izq' },
      { id: 'POS_3', x: 82, y: 42, label: 'Ala Der' },
      { id: 'POS_4', x: 50, y: 18, label: 'Pívot' }
    ]
  },
  {
    name: '2-2 (Cuadrado)',
    desc: 'Salida de presión y equilibrio',
    positions: [
      { id: 'POS_0', x: 50, y: 84, label: 'GK' },
      { id: 'POS_1', x: 28, y: 58, label: 'Cierre I' },
      { id: 'POS_2', x: 72, y: 58, label: 'Cierre D' },
      { id: 'POS_3', x: 28, y: 24, label: 'Ala-Pívot I' },
      { id: 'POS_4', x: 72, y: 24, label: 'Ala-Pívot D' }
    ]
  },
  {
    name: '3-1 (Pívot Fijo)',
    desc: 'Ataque directo y juego de cara',
    positions: [
      { id: 'POS_0', x: 50, y: 84, label: 'GK' },
      { id: 'POS_1', x: 50, y: 62, label: 'Cierre' },
      { id: 'POS_2', x: 18, y: 44, label: 'Ala Izq' },
      { id: 'POS_3', x: 82, y: 44, label: 'Ala Der' },
      { id: 'POS_4', x: 50, y: 16, label: 'Pívot Fijo' }
    ]
  },
  {
    name: '4-0 (Línea / Rotación)',
    desc: 'Posesión continua y rupturas al espacio',
    positions: [
      { id: 'POS_0', x: 50, y: 84, label: 'GK' },
      { id: 'POS_1', x: 15, y: 48, label: 'Banda I' },
      { id: 'POS_2', x: 38, y: 44, label: 'Cierre I' },
      { id: 'POS_3', x: 62, y: 44, label: 'Cierre D' },
      { id: 'POS_4', x: 85, y: 48, label: 'Banda D' }
    ]
  },
  {
    name: '5v4 (Portero-Jugador)',
    desc: 'Ataque en abanico de superioridad',
    positions: [
      { id: 'POS_0', x: 50, y: 52, label: 'PJ' },
      { id: 'POS_1', x: 18, y: 38, label: 'Ala I' },
      { id: 'POS_2', x: 82, y: 38, label: 'Ala D' },
      { id: 'POS_3', x: 22, y: 15, label: 'Esquina I' },
      { id: 'POS_4', x: 78, y: 15, label: 'Esquina D' }
    ]
  },
  {
    name: '1-1-2-1 (Embudo Y)',
    desc: 'Transición rápida y canalización en Y',
    positions: [
      { id: 'POS_0', x: 50, y: 84, label: 'GK' },
      { id: 'POS_1', x: 50, y: 64, label: 'Cierre' },
      { id: 'POS_2', x: 50, y: 44, label: 'Conector' },
      { id: 'POS_3', x: 82, y: 30, label: 'Ala Abierto' },
      { id: 'POS_4', x: 28, y: 18, label: 'Pívot Córner' }
    ]
  },
  {
    name: '1-2-1 (Rombo Bajo)',
    desc: 'Defensa replegada y salida a la contra',
    positions: [
      { id: 'POS_0', x: 50, y: 88, label: 'GK' },
      { id: 'POS_1', x: 50, y: 72, label: 'Cierre' },
      { id: 'POS_2', x: 26, y: 60, label: 'Ala Def I' },
      { id: 'POS_3', x: 74, y: 60, label: 'Ala Def D' },
      { id: 'POS_4', x: 50, y: 46, label: 'Acoso Pívot' }
    ]
  },
  {
    name: '2-1-1 (Presión Alta)',
    desc: 'Acoso asfixiante en salida rival',
    positions: [
      { id: 'POS_0', x: 50, y: 84, label: 'GK' },
      { id: 'POS_1', x: 50, y: 48, label: 'Cierre Escolta' },
      { id: 'POS_2', x: 25, y: 28, label: 'Acoso Ala I' },
      { id: 'POS_3', x: 75, y: 28, label: 'Acoso Ala D' },
      { id: 'POS_4', x: 50, y: 12, label: 'Presión Cierre' }
    ]
  }
];

interface TacticsEditorProps {
  positions: Position[];
  onChange: (positions: Position[]) => void;
  players?: Player[];
  lineup?: string[];
  onSwap?: (playerId: string, targetId: string) => void;
  pitchColor?: 'blue' | 'green' | 'parquet' | 'black';
  pitchView?: 'full' | 'half';
  layout?: 'A' | 'B' | 'C';
}

export const TacticsEditor: React.FC<TacticsEditorProps> = ({ 
  positions, 
  onChange, 
  players = [], 
  lineup = [],
  onSwap,
  pitchColor = 'blue',
  pitchView = 'half',
  layout = 'A'
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);

  const handleDragStart = (id: string) => {
    setDraggingId(id);
  };

  const handleDrag = (e: React.MouseEvent | React.TouchEvent | MouseEvent | TouchEvent, id: string) => {
    if (draggingId !== id || !containerRef.current) return;
    
    let clientX, clientY;
    if ('touches' in e) {
      clientX = e.touches[0].clientX;
      clientY = e.touches[0].clientY;
    } else {
      clientX = (e as React.MouseEvent).clientX;
      clientY = (e as React.MouseEvent).clientY;
    }

    const rect = containerRef.current.getBoundingClientRect();
    let x = ((clientX - rect.left) / rect.width) * 100;
    let y = ((clientY - rect.top) / rect.height) * 100;

    // Define anchor points for snapping
    const anchorPoints = layout === 'C' ? [
      // 15 outfield cells (5 columns x 3 rows) matching LiveViewC
      { x: 10, y: 11.4 }, { x: 30, y: 11.4 }, { x: 50, y: 11.4 }, { x: 70, y: 11.4 }, { x: 90, y: 11.4 },
      { x: 10, y: 34.1 }, { x: 30, y: 34.1 }, { x: 50, y: 34.1 }, { x: 70, y: 34.1 }, { x: 90, y: 34.1 },
      { x: 10, y: 56.8 }, { x: 30, y: 56.8 }, { x: 50, y: 56.8 }, { x: 70, y: 56.8 }, { x: 90, y: 56.8 },
      // GK cell centered in Row 3 (Row index 3, Col index 2)
      { x: 50, y: 84.1 }
    ] : [
      // 12 pitch anchor points matching court layout
      { x: 18, y: 14 }, { x: 50, y: 14 }, { x: 82, y: 14 },
      { x: 18, y: 38 }, { x: 50, y: 38 }, { x: 82, y: 38 },
      { x: 20, y: 62 }, { x: 50, y: 60 }, { x: 80, y: 62 },
      { x: 18, y: 85 }, { x: 50, y: 85 }, { x: 82, y: 85 },
      // Grid intersections (3x4 grid)
      { x: 33.33, y: 25 }, { x: 66.66, y: 25 },
      { x: 33.33, y: 50 }, { x: 66.66, y: 50 },
      { x: 33.33, y: 75 }, { x: 66.66, y: 75 },
      // Midpoints of cells
      { x: 16.66, y: 12.5 }, { x: 50, y: 12.5 }, { x: 83.33, y: 12.5 },
      { x: 16.66, y: 37.5 }, { x: 50, y: 37.5 }, { x: 83.33, y: 37.5 },
      { x: 16.66, y: 62.5 }, { x: 50, y: 62.5 }, { x: 83.33, y: 62.5 },
      { x: 16.66, y: 87.5 }, { x: 50, y: 87.5 }, { x: 83.33, y: 87.5 },
      // Key tactical spots
      { x: 50, y: 50 },
      { x: 50, y: 18 }, { x: 50, y: 58 }, { x: 50, y: 84 },
      { x: 28, y: 24 }, { x: 72, y: 24 }, { x: 28, y: 58 }, { x: 72, y: 58 },
      { x: 15, y: 48 }, { x: 38, y: 44 }, { x: 62, y: 44 }, { x: 85, y: 48 },
    ];

    // Snap to nearest anchor point if within threshold
    const snapThreshold = 5;
    const nearestAnchor = anchorPoints.reduce((prev, curr) => {
      const prevDist = Math.sqrt(Math.pow(x - prev.x, 2) + Math.pow(y - prev.y, 2));
      const currDist = Math.sqrt(Math.pow(x - curr.x, 2) + Math.pow(y - curr.y, 2));
      return currDist < prevDist ? curr : prev;
    });

    const distToNearest = Math.sqrt(Math.pow(x - nearestAnchor.x, 2) + Math.pow(y - nearestAnchor.y, 2));
    if (distToNearest < snapThreshold) {
      x = nearestAnchor.x;
      y = nearestAnchor.y;
    }

    x = Math.max(0, Math.min(100, x));
    y = Math.max(0, Math.min(100, y));

    onChange(positions.map(p => p.id === id ? { ...p, x, y } : p));
  };

  const handleDragEnd = () => {
    setDraggingId(null);
  };

  const getPitchBg = () => {
    switch (pitchColor) {
      case 'green': return 'bg-emerald-900';
      case 'parquet': return 'bg-[#92400e]';
      case 'black': return 'bg-zinc-950';
      case 'blue':
      default: return 'bg-[#00335c]';
    }
  };

  const getPitchPattern = () => {
    if (pitchColor === 'parquet') {
      return (
        <div className="absolute inset-0 opacity-10 pointer-events-none" style={{ 
          backgroundImage: 'repeating-linear-gradient(90deg, transparent, transparent 40px, rgba(0,0,0,0.2) 40px, rgba(0,0,0,0.2) 41px)',
          backgroundSize: '80px 100%'
        }} />
      );
    }
    return null;
  };

  const getIntersectionColor = () => {
    switch (pitchColor) {
      case 'green': return 'bg-emerald-500/30';
      case 'parquet': return 'bg-amber-500/30';
      case 'black': return 'bg-zinc-500/30';
      case 'blue':
      default: return 'bg-blue-400/30';
    }
  };

  const getBorderColor = () => {
    switch (pitchColor) {
      case 'green': return 'border-emerald-500';
      case 'parquet': return 'border-amber-500';
      case 'black': return 'border-zinc-500';
      case 'blue':
      default: return 'border-blue-500';
    }
  };

  useEffect(() => {
    const handleGlobalMouseMove = (e: MouseEvent) => {
      if (draggingId) handleDrag(e, draggingId);
    };
    const handleGlobalTouchMove = (e: TouchEvent) => {
      if (draggingId) handleDrag(e, draggingId);
    };
    const handleGlobalMouseUp = () => {
      if (draggingId) handleDragEnd();
    };

    if (draggingId) {
      window.addEventListener('mousemove', handleGlobalMouseMove);
      window.addEventListener('touchmove', handleGlobalTouchMove, { passive: false });
      window.addEventListener('mouseup', handleGlobalMouseUp);
      window.addEventListener('touchend', handleGlobalMouseUp);
    }

    return () => {
      window.removeEventListener('mousemove', handleGlobalMouseMove);
      window.removeEventListener('touchmove', handleGlobalTouchMove);
      window.removeEventListener('mouseup', handleGlobalMouseUp);
      window.removeEventListener('touchend', handleGlobalMouseUp);
    };
  }, [draggingId, positions, onChange]);

  const activeFormation = STANDARD_FORMATIONS.find(f => 
    f.positions.length === positions.length &&
    f.positions.every((p, idx) => {
      const currentP = positions[idx];
      return currentP && Math.abs(currentP.x - p.x) < 3 && Math.abs(currentP.y - p.y) < 3;
    })
  );

  return (
    <div className="space-y-3">
      {/* Preset Formations & Reset Bar */}
      <div className="flex flex-col gap-2 bg-black/40 p-3 rounded-2xl border border-white/10 shadow-lg">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-black uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-emerald-400" />
            Sistemas Tácticos ({STANDARD_FORMATIONS.length})
          </span>
          <button
            type="button"
            onClick={() => onChange(STANDARD_FORMATIONS[0].positions)}
            className="flex items-center gap-1 px-2.5 py-1 text-[10px] font-bold bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded-lg transition-all border border-white/10 active:scale-95 shrink-0"
            title="Restablecer a sistema estándar (1-2-1)"
          >
            <RotateCcw className="w-3 h-3 text-emerald-400" />
            Reiniciar (1-2-1)
          </button>
        </div>

        {/* Formations Grid/Buttons */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-1">
          {STANDARD_FORMATIONS.map((f) => {
            const isActive = activeFormation?.name === f.name;
            return (
              <button
                key={f.name}
                type="button"
                onClick={() => onChange(f.positions)}
                className={cn(
                  "px-2.5 py-1.5 text-[10px] font-bold rounded-xl transition-all border shrink-0 flex items-center gap-1.5 shadow-sm active:scale-95",
                  isActive
                    ? "bg-emerald-500 text-black border-emerald-400 font-black shadow-emerald-500/20"
                    : "bg-zinc-900 hover:bg-zinc-800 text-zinc-300 border-white/10 hover:border-white/20"
                )}
                title={`${f.name} — ${f.desc}`}
              >
                <span>{f.name}</span>
              </button>
            );
          })}
        </div>

        {/* Description of current/selected tactical system */}
        {activeFormation && (
          <div className="text-[10px] text-zinc-400 font-medium px-1 flex items-center gap-1.5 bg-white/5 py-1 px-2.5 rounded-lg border border-white/5">
            <span className="font-bold text-emerald-400">{activeFormation.name}:</span>
            <span>{activeFormation.desc}</span>
          </div>
        )}
      </div>

      <div 
        ref={containerRef}
        className={cn(
          "relative w-full rounded-xl border-4 border-white/20 overflow-hidden select-none touch-none shadow-2xl transition-all duration-500",
          layout === 'C' ? "aspect-[500/440]" : (pitchView === 'full' ? "aspect-[2/3]" : "aspect-[4/4]"),
          getPitchBg()
        )}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          const playerId = e.dataTransfer.getData('playerId') || e.dataTransfer.getData('text/plain') || e.dataTransfer.getData('text');
          if (playerId && onSwap) {
            onSwap(playerId, 'PITCH');
          }
        }}
      >
        {getPitchPattern()}
        {/* Pitch Markings */}
        {layout === 'C' ? (
          <div className="absolute inset-0 pointer-events-none">
            {/* Futsal Half-Pitch Markings (SVG overlay: Goal at bottom, Halfway line at top) */}
            <svg 
              className="absolute inset-0 w-full h-full pointer-events-none opacity-90 z-0" 
              xmlns="http://www.w3.org/2000/svg"
              preserveAspectRatio="none"
              viewBox="0 0 500 440"
            >
              {/* Outer court boundary */}
              <rect 
                x="8" 
                y="6" 
                width="484" 
                height="428" 
                fill="none" 
                stroke="#ffffff" 
                strokeWidth="3.5" 
                strokeOpacity="0.85" 
                rx="2" 
              />

              {/* Center circle semi-circle at top (Halfway line is y = 6) */}
              <path 
                d="M 180 6 A 70 70 0 0 0 320 6" 
                fill="none" 
                stroke="#ffffff" 
                strokeWidth="3.5" 
                strokeOpacity="0.85" 
              />
              {/* Center spot at top (250, 6) */}
              <circle cx="250" cy="6" r="4.5" fill="#ffffff" fillOpacity="0.9" />

              {/* 10m Second Penalty Spot (Doble Penalti) at (250, 200) */}
              <circle cx="250" cy="200" r="3.5" fill="#ffffff" fillOpacity="0.85" />

              {/* 6m Penalty Area (Bottom - anchored to bottom line y = 434) */}
              <path 
                d="M 95 434 A 115 115 0 0 1 210 319 H 290 A 115 115 0 0 1 405 434" 
                fill="none" 
                stroke="#ffffff" 
                strokeWidth="3.5" 
                strokeOpacity="0.85" 
              />

              {/* 6m Penalty Spot at (250, 319) */}
              <circle cx="250" cy="319" r="4" fill="#ffffff" fillOpacity="0.9" />

              {/* Net pattern definition */}
              <defs>
                <pattern id="futsal-goal-net-tactics" width="8" height="8" patternUnits="userSpaceOnUse">
                  <path d="M 0 4 L 4 0 L 8 4 L 4 8 Z" fill="none" stroke="#ffffff" strokeWidth="0.8" strokeOpacity="0.4" />
                </pattern>
              </defs>

              {/* Futsal Goal Structure behind Goalkeeper (x: 180 to 320, y: 338 to 434) */}
              {/* Goal Net Backdrop */}
              <rect 
                x="180" 
                y="338" 
                width="140" 
                height="96" 
                fill="rgba(0, 0, 0, 0.35)" 
                rx="4"
              />
              <rect 
                x="180" 
                y="338" 
                width="140" 
                height="96" 
                fill="url(#futsal-goal-net-tactics)" 
                rx="4"
              />

              {/* Goal Post Red/White accents and Frame */}
              {/* Top Crossbar (Larguero) */}
              <line x1="180" y1="338" x2="320" y2="338" stroke="#ffffff" strokeWidth="4.5" strokeLinecap="round" strokeOpacity="1" />
              <line x1="205" y1="338" x2="230" y2="338" stroke="#ef4444" strokeWidth="4.5" strokeOpacity="0.9" />
              <line x1="270" y1="338" x2="295" y2="338" stroke="#ef4444" strokeWidth="4.5" strokeOpacity="0.9" />

              {/* Left Post (Poste Izquierdo) */}
              <line x1="180" y1="338" x2="180" y2="434" stroke="#ffffff" strokeWidth="4.5" strokeOpacity="1" />
              <line x1="180" y1="363" x2="180" y2="388" stroke="#ef4444" strokeWidth="4.5" strokeOpacity="0.9" />
              <line x1="180" y1="408" x2="180" y2="434" stroke="#ef4444" strokeWidth="4.5" strokeOpacity="0.9" />

              {/* Right Post (Poste Derecho) */}
              <line x1="320" y1="338" x2="320" y2="434" stroke="#ffffff" strokeWidth="4.5" strokeLinecap="round" strokeOpacity="1" />
              <line x1="320" y1="363" x2="320" y2="388" stroke="#ef4444" strokeWidth="4.5" strokeOpacity="0.9" />
              <line x1="320" y1="408" x2="320" y2="434" stroke="#ef4444" strokeWidth="4.5" strokeOpacity="0.9" />

              {/* Goal Line on the floor */}
              <line x1="180" y1="434" x2="320" y2="434" stroke="#ffffff" strokeWidth="4" strokeOpacity="1" />

              {/* Corner arcs at bottom corners */}
              <path d="M 8 404 A 30 30 0 0 0 38 434" fill="none" stroke="#ffffff" strokeWidth="3" strokeOpacity="0.85" />
              <path d="M 462 434 A 30 30 0 0 0 492 404" fill="none" stroke="#ffffff" strokeWidth="3" strokeOpacity="0.85" />
            </svg>
          </div>
        ) : (
          <div className={cn(
            "absolute inset-0 pointer-events-none",
            pitchView === 'half' && "transform rotate-180"
          )}>
            {/* Pitch Markings (Outer lines) */}
            <div className={cn(
              "absolute inset-2 border-2 border-white/30",
              pitchView === 'half' && "border-b-0"
            )} />
            
            {/* Top Goal */}
            {pitchView === 'full' && (
              <div className="absolute top-0 left-1/2 -translate-x-1/2 w-12 h-2 border-x-2 border-t-2 border-white/80 z-10 overflow-hidden">
                 <div className="absolute inset-0 opacity-50" style={{
                    backgroundImage: 'repeating-linear-gradient(45deg, transparent, transparent 2px, white 2px, white 3px), repeating-linear-gradient(-45deg, transparent, transparent 2px, white 2px, white 3px)'
                 }} />
              </div>
            )}

            {/* Bottom Goal */}
            <div className={cn(
              "absolute left-1/2 -translate-x-1/2 w-12 h-2 border-x-2 border-white/80 z-10 overflow-hidden",
              pitchView === 'half' ? "top-0 border-t-2" : "bottom-0 border-b-2"
            )}>
               <div className="absolute inset-0 opacity-50" style={{
                  backgroundImage: 'repeating-linear-gradient(45deg, transparent, transparent 2px, white 2px, white 3px), repeating-linear-gradient(-45deg, transparent, transparent 2px, white 2px, white 3px)'
               }} />
            </div>
            
            {/* Center Line */}
            <div className={cn(
              "absolute left-2 right-2 h-0.5 bg-white/30",
              pitchView === 'half' ? "bottom-0" : "top-1/2 -translate-y-1/2"
            )} />
            
            {/* Center Circle */}
            {layout === 'A' && (
              <div className={cn(
                "absolute left-1/2 -translate-x-1/2 border-2 border-white/30",
                pitchView === 'half' ? "bottom-0 w-32 h-16 border-b-0 rounded-t-full" : "top-1/2 -translate-y-1/2 w-32 h-32 rounded-full"
              )} />
            )}
            
            {/* Center Mark */}
            {layout === 'A' && (
              <div className={cn(
                "absolute left-1/2 -translate-x-1/2 w-1.5 h-1.5 bg-white/30 rounded-full",
                pitchView === 'half' ? "bottom-0 translate-y-1/2" : "top-1/2 -translate-y-1/2"
              )} />
            )}
            
            {/* Penalty Area (Top) */}
            {pitchView === 'full' && (
              <>
                <div className="absolute top-2 left-1/2 -translate-x-1/2 w-48 h-24 border-2 border-white/30 border-t-0 rounded-b-[60px]" />
                {/* Penalty Mark (6m) */}
                <div className="absolute top-[15%] left-1/2 -translate-x-1/2 w-1.5 h-1.5 bg-white/30 rounded-full" />
                {/* Second Penalty Mark (10m) */}
                <div className="absolute top-[25%] left-1/2 -translate-x-1/2 w-1.5 h-1.5 bg-white/30 rounded-full" />
                
                {/* Corner Arcs */}
                <div className="absolute top-2 left-2 w-4 h-4 border-b-2 border-r-2 border-white/30 rounded-br-full" />
                <div className="absolute top-2 right-2 w-4 h-4 border-b-2 border-l-2 border-white/30 rounded-bl-full" />
                
                {/* Substitution Zones */}
                <div className="absolute top-[37.5%] left-1 w-2 h-0.5 bg-white/30" />
                <div className="absolute top-[25%] left-1 w-2 h-0.5 bg-white/30" />
                <div className="absolute top-[37.5%] right-1 w-2 h-0.5 bg-white/30" />
                <div className="absolute top-[25%] right-1 w-2 h-0.5 bg-white/30" />
              </>
            )}

            {/* Penalty Area (Bottom) */}
            <div className={cn(
              "absolute left-1/2 -translate-x-1/2 w-48 h-24 border-2 border-white/30 rounded-b-[60px]",
              pitchView === 'half' ? "top-2 border-t-0" : "bottom-2 border-b-0 transform rotate-180"
            )} />
            
            {/* Penalty Mark (6m) Bottom */}
            <div className={cn(
              "absolute left-1/2 -translate-x-1/2 w-1.5 h-1.5 bg-white/30 rounded-full",
              pitchView === 'half' ? "top-[30%]" : "bottom-[15%]"
            )} />
            
            {/* Second Penalty Mark (10m) Bottom */}
            <div className={cn(
              "absolute left-1/2 -translate-x-1/2 w-1.5 h-1.5 bg-white/30 rounded-full",
              pitchView === 'half' ? "top-[50%]" : "bottom-[25%]"
            )} />
            
            {/* Corner Arcs Bottom */}
            <div className={cn(
              "absolute w-4 h-4 border-white/30",
              pitchView === 'half' ? "top-2 left-2 border-b-2 border-r-2 rounded-br-full" : "bottom-2 left-2 border-t-2 border-r-2 rounded-tr-full"
            )} />
            <div className={cn(
              "absolute w-4 h-4 border-white/30",
              pitchView === 'half' ? "top-2 right-2 border-b-2 border-l-2 rounded-bl-full" : "bottom-2 right-2 border-t-2 border-l-2 rounded-tl-full"
            )} />
            
            {/* Substitution Zones Bottom */}
            <div className={cn(
              "absolute left-1 w-2 h-0.5 bg-white/30",
              pitchView === 'half' ? "bottom-[25%]" : "bottom-[37.5%]"
            )} />
            <div className={cn(
              "absolute left-1 w-2 h-0.5 bg-white/30",
              pitchView === 'half' ? "bottom-[50%]" : "bottom-[25%]"
            )} />
            <div className={cn(
              "absolute right-1 w-2 h-0.5 bg-white/30",
              pitchView === 'half' ? "bottom-[25%]" : "bottom-[37.5%]"
            )} />
            <div className={cn(
              "absolute right-1 w-2 h-0.5 bg-white/30",
              pitchView === 'half' ? "bottom-[50%]" : "bottom-[25%]"
            )} />
          </div>
        )}

        {/* Grid / Zones */}
        {layout === 'C' ? (
          <div className="absolute inset-0 grid grid-cols-5 grid-rows-[1fr_1fr_1fr_1.4fr] pointer-events-none opacity-20">
            {Array.from({ length: 20 }).map((_, i) => {
              const rowIdx = Math.floor(i / 5);
              const colIdx = i % 5;
              const isGkCell = rowIdx === 3 && colIdx === 2;
              const isOutfieldCell = rowIdx < 3;
              const shouldShowDashed = isOutfieldCell || isGkCell;

              return (
                <div 
                  key={i} 
                  className={cn(
                    "border border-white/10 border-dashed flex items-center justify-center relative",
                    !shouldShowDashed && "border-none"
                  )}
                >
                  {shouldShowDashed && (
                    <div className="w-1 h-1 rounded-full bg-white/20" />
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="absolute inset-0 grid grid-cols-3 grid-rows-4 pointer-events-none opacity-20">
            {Array.from({ length: 12 }).map((_, i) => (
              <div key={i} className="border border-white/10 border-dashed flex items-center justify-center relative">
                {/* Cell Center Dot */}
                <div className="w-1 h-1 rounded-full bg-white/20" />
                
                {/* Intersection Dots (only for inner lines) */}
                {i % 3 < 2 && i < 9 && (
                  <div className={cn("absolute -right-1 -bottom-1 w-1.5 h-1.5 rounded-full z-0", getIntersectionColor())} />
                )}
              </div>
            ))}
          </div>
        )}

        {positions.map((pos, index) => {
          const playerId = lineup[index];
          const player = players.find(p => p.id === playerId);

          return (
            <div
              key={pos.id}
              style={{ left: `${pos.x}%`, top: `${pos.y}%` }}
              className="absolute -translate-x-1/2 -translate-y-1/2 z-10 group"
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const draggedId = e.dataTransfer.getData('playerId') || e.dataTransfer.getData('text/plain') || e.dataTransfer.getData('text');
                if (draggedId && onSwap) {
                  onSwap(draggedId, pos.id);
                }
              }}
            >
              <div
                onMouseDown={() => handleDragStart(pos.id)}
                onTouchStart={() => handleDragStart(pos.id)}
                className={cn(
                  "w-[50px] h-[50px] rounded-full bg-zinc-800 text-white font-black text-xs flex items-center justify-center cursor-grab active:cursor-grabbing shadow-lg border-2 relative transition-transform hover:scale-110 overflow-hidden",
                  getBorderColor()
                )}
              >
                {player ? (
                  <div 
                    draggable 
                    onDragStart={(e) => {
                      try {
                        e.dataTransfer.setData('text/plain', player.id);
                        e.dataTransfer.setData('playerId', player.id);
                      } catch (_) {
                        try { e.dataTransfer.setData('text', player.id); } catch (err) {}
                      }
                    }}
                    className="w-full h-full"
                  >
                    <PlayerAvatar player={player} className="w-full h-full rounded-full" />
                  </div>
                ) : (
                  pos.label
                )}
                <div className="absolute -bottom-4 left-1/2 -translate-x-1/2 whitespace-nowrap bg-black/80 text-white text-[8px] px-1 rounded opacity-0 group-hover:opacity-100 transition-opacity">
                  {player ? player.name.split(' ')[0] : pos.label}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
