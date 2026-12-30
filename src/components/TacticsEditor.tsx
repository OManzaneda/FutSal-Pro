import React, { useState, useRef, useEffect } from 'react';
import { RotateCcw, Sparkles, Grid3x3, Move } from 'lucide-react';

import { Player } from '../types';
import { cn } from '../lib/utils';
import { PlayerAvatar } from './PlayerAvatar';
import {
  FutsalHalfPitchMarkings,
  FutsalFullPitchMarkings,
  snapToNearestVistaCSlot,
  convertTacticsForPitchView,
  getVistaCPitchBg,
  getVistaCPitchPattern,
} from './FutsalHalfPitchMarkings';

import { STANDARD_FORMATIONS, type Position } from '../lib/standardFormations';
export { STANDARD_FORMATIONS };
export type { Position };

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
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [positioningMode, setPositioningMode] = useState<'snap' | 'free'>('snap');
  const [hoveredSnapSlot, setHoveredSnapSlot] = useState<string | null>(null);

  const isFullPitch = pitchView === 'full';
  const safePositions: Position[] = React.useMemo(
    () =>
      Array.isArray(positions) && positions.length > 0
        ? positions.map((p, idx) =>
            p && typeof p === 'object' && Number.isFinite(Number(p.x)) && Number.isFinite(Number(p.y))
              ? {
                  id: typeof p.id === 'string' && p.id ? p.id : String(idx + 1),
                  x: Number(p.x),
                  y: Number(p.y),
                  label: typeof p.label === 'string' ? p.label : '',
                }
              : {
                  ...STANDARD_FORMATIONS[0].positions[idx % 5],
                  id: String(idx + 1),
                }
          )
        : convertTacticsForPitchView(STANDARD_FORMATIONS[0].positions, 'half', pitchView),
    [positions, pitchView]
  );

  const snapPositionsToGrid = (list: Position[]): Position[] =>
    list.map(p => {
      const snapped = snapToNearestVistaCSlot(p.x, p.y, pitchView);
      return { ...p, x: snapped.x, y: snapped.y };
    });

  const buildPresetPositions = (presetPositions: Position[]): Position[] => {
    const converted = convertTacticsForPitchView(presetPositions, 'half', pitchView);
    return positioningMode === 'snap' ? snapPositionsToGrid(converted) : converted;
  };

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

    x = Math.max(4, Math.min(96, x));
    y = Math.max(16, Math.min(96, y));

    if (positioningMode === 'snap') {
      const snapped = snapToNearestVistaCSlot(x, y, pitchView);
      x = snapped.x;
      y = snapped.y;
      setHoveredSnapSlot(snapped.slotKey);
    } else {
      setHoveredSnapSlot(null);
      x = Number(x.toFixed(1));
      y = Number(y.toFixed(1));
    }

    onChange(safePositions.map(p => p.id === id ? { ...p, x, y } : p));
  };

  const handleDragEnd = () => {
    setDraggingId(null);
    setHoveredSnapSlot(null);
  };

  const getPitchBg = () => getVistaCPitchBg(pitchColor);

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
  }, [draggingId, safePositions, onChange, positioningMode, pitchView]);

  const activeFormation = STANDARD_FORMATIONS.find(f => {
    const expected = convertTacticsForPitchView(f.positions, 'half', pitchView);
    return (
      expected.length === safePositions.length &&
      expected.every((p, idx) => {
        const currentP = safePositions[idx];
        return currentP && Math.abs(currentP.x - p.x) < 4 && Math.abs(currentP.y - p.y) < 4;
      })
    );
  });

  return (
    <div className="space-y-3">
      {/* Preset Formations & Reset Bar */}
      <div className="flex flex-col gap-2 bg-black/40 p-3 rounded-2xl border border-white/10 shadow-lg">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[11px] font-black uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-emerald-400" />
              Sistemas Tácticos ({STANDARD_FORMATIONS.length})
            </span>
            <span
              data-testid="tactics-pitch-view-badge"
              className={cn(
                "px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider border",
                isFullPitch
                  ? "bg-amber-500/15 text-amber-300 border-amber-500/35"
                  : "bg-emerald-500/15 text-emerald-300 border-emerald-500/35"
              )}
            >
              {isFullPitch ? 'Cancha Entera' : 'Media Cancha'}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            {/* Prioridad: Snap (Vista C) y modo Libre */}
            <div className="flex items-center bg-zinc-900 border border-white/10 rounded-lg p-0.5" data-testid="tactics-mode-toggle">
              <button
                type="button"
                data-testid="tactics-mode-snap"
                onClick={() => {
                  setPositioningMode('snap');
                  onChange(snapPositionsToGrid(safePositions));
                }}
                className={cn(
                  "flex items-center gap-1 px-2 py-1 text-[10px] font-black rounded-md transition-all cursor-pointer",
                  positioningMode === 'snap'
                    ? "bg-emerald-500 text-black shadow-sm"
                    : "text-zinc-400 hover:text-white"
                )}
                title={isFullPitch ? "Ajustar a las casillas 5×6 + POR de la cancha entera" : "Ajustar a las casillas 5×3 + POR de media cancha"}
              >
                <Grid3x3 className="w-3 h-3" />
                <span>Snap</span>
              </button>
              <button
                type="button"
                data-testid="tactics-mode-free"
                onClick={() => setPositioningMode('free')}
                className={cn(
                  "flex items-center gap-1 px-2 py-1 text-[10px] font-black rounded-md transition-all cursor-pointer",
                  positioningMode === 'free'
                    ? "bg-sky-500 text-black shadow-sm"
                    : "text-zinc-400 hover:text-white"
                )}
                title="Mover jugadores libremente por la pista"
              >
                <Move className="w-3 h-3" />
                <span>Libre</span>
              </button>
            </div>
            <button
              type="button"
              onClick={() => onChange(buildPresetPositions(STANDARD_FORMATIONS[0].positions))}
              className="flex items-center gap-1 px-2.5 py-1 text-[10px] font-bold bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded-lg transition-all border border-white/10 active:scale-95 shrink-0 cursor-pointer"
              title="Restablecer a sistema estándar (1-2-1)"
            >
              <RotateCcw className="w-3 h-3 text-emerald-400" />
              <span>1-2-1</span>
            </button>
          </div>
        </div>

        {/* Formations Grid/Buttons */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-1">
          {STANDARD_FORMATIONS.map((f) => {
            const isActive = activeFormation?.name === f.name;
            return (
              <button
                key={f.name}
                type="button"
                onClick={() => onChange(buildPresetPositions(f.positions))}
                className={cn(
                  "px-2.5 py-1.5 text-[10px] font-bold rounded-xl transition-all border shrink-0 flex items-center gap-1.5 shadow-sm active:scale-95 cursor-pointer",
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
        data-testid="tactics-pitch"
        data-pitch-view={pitchView}
        data-positioning-mode={positioningMode}
        className={cn(
          "relative w-full rounded-xl border-2 border-white/20 overflow-hidden select-none touch-none shadow-2xl transition-all duration-500 mx-auto",
          isFullPitch ? "aspect-[500/880] max-w-[440px]" : "aspect-[500/440]",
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
        {getVistaCPitchPattern(pitchColor)}
        {/* Pitch Markings (Unified Vista C half/full pitch) */}
        {isFullPitch ? (
          <FutsalFullPitchMarkings patternIdSuffix="tactics-full" />
        ) : (
          <FutsalHalfPitchMarkings patternIdSuffix="tactics" />
        )}

        {/* Grid / Zones */}
        {isFullPitch ? (
          <div className={cn(
            "absolute inset-0 grid grid-cols-5 grid-rows-[1.4fr_1fr_1fr_1fr_1fr_1fr_1fr_1.4fr] px-0.5 sm:px-1.5 py-0 gap-0.5 sm:gap-1 pointer-events-none transition-opacity",
            positioningMode === 'snap' ? "opacity-45" : "opacity-15"
          )}>
            {Array.from({ length: 40 }).map((_, i) => {
              const rowIdx = Math.floor(i / 5);
              const colIdx = i % 5;
              const isOpponentGoalRow = rowIdx === 0; // Sin posicion en porteria rival
              const isOwnGkCell = rowIdx === 7 && colIdx === 2;
              const isOutfieldCell = rowIdx >= 1 && rowIdx <= 6;
              const shouldShowDashed = !isOpponentGoalRow && (isOutfieldCell || isOwnGkCell);
              const cellKey = isOwnGkCell ? 'GK' : isOutfieldCell ? `${colIdx}-${rowIdx - 1}` : null;
              const isHoveredSnap = Boolean(cellKey && positioningMode === 'snap' && hoveredSnapSlot === cellKey);

              return (
                <div 
                  key={i}
                  data-tactics-slot={cellKey || undefined}
                  className={cn(
                    "rounded-lg flex items-center justify-center relative transition-colors",
                    !shouldShowDashed && "border-none",
                    shouldShowDashed && !isHoveredSnap && "border border-white/20 border-dashed",
                    isHoveredSnap && "border-2 border-emerald-400 bg-emerald-400/20"
                  )}
                >
                  {shouldShowDashed && (
                    <div className={cn("w-1.5 h-1.5 rounded-full", isHoveredSnap ? "bg-emerald-300" : "bg-white/30")} />
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <div className={cn(
            "absolute inset-0 grid grid-cols-5 grid-rows-[1fr_1fr_1fr_1.4fr] px-0.5 sm:px-1.5 pt-0.5 sm:pt-1.5 pb-0 gap-0.5 sm:gap-1 pointer-events-none transition-opacity",
            positioningMode === 'snap' ? "opacity-45" : "opacity-15"
          )}>
            {Array.from({ length: 20 }).map((_, i) => {
              const rowIdx = Math.floor(i / 5);
              const colIdx = i % 5;
              const isGkCell = rowIdx === 3 && colIdx === 2;
              const isOutfieldCell = rowIdx < 3;
              const shouldShowDashed = isOutfieldCell || isGkCell;
              const cellKey = isGkCell ? 'GK' : `${colIdx}-${rowIdx}`;
              const isHoveredSnap = positioningMode === 'snap' && hoveredSnapSlot === cellKey;

              return (
                <div 
                  key={i}
                  data-tactics-slot={shouldShowDashed ? cellKey : undefined}
                  className={cn(
                    "rounded-lg flex items-center justify-center relative transition-colors",
                    !shouldShowDashed && "border-none",
                    shouldShowDashed && !isHoveredSnap && "border border-white/20 border-dashed",
                    isHoveredSnap && "border-2 border-emerald-400 bg-emerald-400/20"
                  )}
                >
                  {shouldShowDashed && (
                    <div className={cn("w-1.5 h-1.5 rounded-full", isHoveredSnap ? "bg-emerald-300" : "bg-white/30")} />
                  )}
                </div>
              );
            })}
          </div>
        )}

        {safePositions.map((pos, index) => {
          const playerId = lineup[index];
          const player = players.find(p => p && p.id === playerId);

          return (
            <div
              key={pos.id}
              data-testid={`tactics-player-${pos.id}`}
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
                  "w-[46px] h-[46px] sm:w-[50px] sm:h-[50px] rounded-full bg-zinc-800 text-white font-black text-xs flex items-center justify-center cursor-grab active:cursor-grabbing shadow-lg border-2 relative transition-transform hover:scale-110 overflow-hidden",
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
                  {player ? (player.name || '').split(' ')[0] : pos.label}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
