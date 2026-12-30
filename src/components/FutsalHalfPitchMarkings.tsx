import React from 'react';
import { cn } from '../lib/utils';

export type TacticPosition = { id: string; x: number; y: number; label: string };
export type PitchViewMode = 'half' | 'full';

export const VISTA_C_GRID_COLS = 5;
export const VISTA_C_OUTFIELD_ROWS = 3;
export const VISTA_C_FULL_OUTFIELD_ROWS = 6;

// Half-pitch: grid-cols-5 grid-rows-[1fr_1fr_1fr_1.4fr] (total row weight = 4.4, SVG 500x440)
const HALF_TOTAL_ROW_WEIGHT = 4.4;
export const VISTA_C_ROW_CENTERS_Y = [
  (0.5 / HALF_TOTAL_ROW_WEIGHT) * 100, // 11.36%
  (1.5 / HALF_TOTAL_ROW_WEIGHT) * 100, // 34.09%
  (2.5 / HALF_TOTAL_ROW_WEIGHT) * 100, // 56.82%
];
export const VISTA_C_GK_CENTER = {
  x: 50,
  y: ((3 + 0.7) / HALF_TOTAL_ROW_WEIGHT) * 100, // 84.09%
};

// Full-pitch: grid-cols-5 grid-rows-[1.4fr_1fr_1fr_1fr_1fr_1fr_1fr_1.4fr] (total row weight = 8.8, SVG 500x880)
// Top 1.4fr tier = opponent goal (NO opponent GK position)
// Middle 6 rows (0..5) = 30 outfield positions mirrored cleanly (1.1..5.6)
// Bottom 1.4fr tier = own goal (GK at col 2)
const FULL_TOTAL_ROW_WEIGHT = 8.8;
export const VISTA_C_FULL_ROW_CENTERS_Y = [
  ((1.4 + 0.5) / FULL_TOTAL_ROW_WEIGHT) * 100, // 21.59% (row 0 - opponent 6m zone)
  ((1.4 + 1.5) / FULL_TOTAL_ROW_WEIGHT) * 100, // 32.95% (row 1)
  ((1.4 + 2.5) / FULL_TOTAL_ROW_WEIGHT) * 100, // 44.32% (row 2 - opponent half)
  ((1.4 + 3.5) / FULL_TOTAL_ROW_WEIGHT) * 100, // 55.68% (row 3 - own half, mirror of half row 0)
  ((1.4 + 4.5) / FULL_TOTAL_ROW_WEIGHT) * 100, // 67.05% (row 4 - own half, mirror of half row 1)
  ((1.4 + 5.5) / FULL_TOTAL_ROW_WEIGHT) * 100, // 78.41% (row 5 - own half, mirror of half row 2)
];
export const VISTA_C_FULL_GK_CENTER = {
  x: 50,
  y: ((1.4 + 6 + 0.7) / FULL_TOTAL_ROW_WEIGHT) * 100, // 92.05% (exact mirror of half GK)
};

export interface VistaCGridAnchor {
  id: string;
  col: number;
  row: number;
  x: number;
  y: number;
  label: string;
  isGk?: boolean;
}

export const VISTA_C_GRID_ANCHORS: VistaCGridAnchor[] = [
  ...Array.from({ length: VISTA_C_OUTFIELD_ROWS }, (_, row) =>
    Array.from({ length: VISTA_C_GRID_COLS }, (_, col) => ({
      id: `${col}-${row}`,
      col,
      row,
      x: 10 + col * 20,
      y: VISTA_C_ROW_CENTERS_Y[row],
      label: row === 0 ? 'PIV' : row === 1 ? 'ALA' : 'CIE',
    }))
  ).flat(),
  {
    id: 'GK',
    col: 2,
    row: 3,
    x: VISTA_C_GK_CENTER.x,
    y: VISTA_C_GK_CENTER.y,
    label: 'GK',
    isGk: true,
  },
];

export const VISTA_C_FULL_GRID_ANCHORS: VistaCGridAnchor[] = [
  ...Array.from({ length: VISTA_C_FULL_OUTFIELD_ROWS }, (_, row) =>
    Array.from({ length: VISTA_C_GRID_COLS }, (_, col) => ({
      id: `${col}-${row}`,
      col,
      row,
      x: 10 + col * 20,
      y: VISTA_C_FULL_ROW_CENTERS_Y[row],
      label: row <= 1 ? 'PIV' : row <= 3 ? 'ALA' : 'CIE',
    }))
  ).flat(),
  {
    id: 'GK',
    col: 2,
    row: 6,
    x: VISTA_C_FULL_GK_CENTER.x,
    y: VISTA_C_FULL_GK_CENTER.y,
    label: 'GK',
    isGk: true,
  },
];

export function getVistaCAnchors(pitchView: PitchViewMode = 'half'): VistaCGridAnchor[] {
  return pitchView === 'full' ? VISTA_C_FULL_GRID_ANCHORS : VISTA_C_GRID_ANCHORS;
}

const isValidTacticPos = (pos: unknown): pos is { id?: string; x: number; y: number; label?: string } => {
  if (!pos || typeof pos !== 'object') return false;
  const p = pos as Record<string, unknown>;
  return Number.isFinite(Number(p.x)) && Number.isFinite(Number(p.y));
};

export function sanitizeTacticPositions(
  positions: unknown,
  fallback: TacticPosition[] = []
): TacticPosition[] {
  if (!Array.isArray(positions)) return fallback;
  const valid = positions
    .filter(isValidTacticPos)
    .map((p, idx) => ({
      id: typeof p.id === 'string' && p.id ? p.id : String(idx + 1),
      x: Number(p.x),
      y: Number(p.y),
      label: typeof p.label === 'string' ? p.label : '',
    }));
  if (valid.length === 0) return fallback;
  if (fallback.length === 5 && valid.length !== 5) return fallback;
  return valid;
}

export function isGkTacticPos(
  pos: { x?: number; y?: number; label?: string } | null | undefined,
  pitchView: PitchViewMode = 'half'
): boolean {
  if (!pos || typeof pos !== 'object') return false;
  const lbl = String(pos.label || '').toUpperCase().trim();
  if (lbl === 'GK' || lbl.includes('PORTER') || lbl === 'POR') return true;
  const y = Number(pos.y);
  if (!Number.isFinite(y)) return false;
  // In half pitch GK sits at 84.09% (outfield <= 56.82%).
  // In full pitch outfield row 5 sits at 78.41% and GK sits at 92.05%.
  return pitchView === 'full' ? y >= 86 : y >= 75;
}

/**
 * Exact coordinate-to-grid-slot mapping shared across Views A, B, C, and TacticsEditor.
 */
export function getVistaCSlotFromTacticPos(
  pos: { x?: number; y?: number; label?: string } | null | undefined,
  pitchView: PitchViewMode = 'half'
): string {
  if (!pos || typeof pos !== 'object') return pitchView === 'full' ? '2-4' : '2-1';
  if (isGkTacticPos(pos, pitchView)) return 'GK';
  const rawX = Number(pos.x);
  const rawY = Number(pos.y);
  const safeX = Number.isFinite(rawX) ? rawX : 50;
  const safeY = Number.isFinite(rawY) ? rawY : (pitchView === 'full' ? 67 : 34);
  const col = Math.min(4, Math.max(0, Math.round((safeX - 10) / 20)));
  if (pitchView === 'full') {
    const row = Math.min(5, Math.max(0, Math.round((safeY - VISTA_C_FULL_ROW_CENTERS_Y[0]) / 11.3636)));
    return `${col}-${row}`;
  }
  const row = Math.min(2, Math.max(0, Math.round((safeY - 15) / 22)));
  return `${col}-${row}`;
}

export function getTacticCoordsFromVistaCSlot(
  slotKey: string,
  pitchView: PitchViewMode = 'half'
): { x: number; y: number } {
  if (slotKey === 'GK') {
    const gk = pitchView === 'full' ? VISTA_C_FULL_GK_CENTER : VISTA_C_GK_CENTER;
    return { x: gk.x, y: Number(gk.y.toFixed(1)) };
  }
  const match = /^(\d)-(\d)$/.exec(slotKey);
  if (match) {
    const col = Math.min(4, Math.max(0, parseInt(match[1], 10)));
    const maxRow = pitchView === 'full' ? 5 : 2;
    const row = Math.min(maxRow, Math.max(0, parseInt(match[2], 10)));
    const centers = pitchView === 'full' ? VISTA_C_FULL_ROW_CENTERS_Y : VISTA_C_ROW_CENTERS_Y;
    return {
      x: 10 + col * 20,
      y: Number(centers[row].toFixed(1)),
    };
  }
  return { x: 50, y: 50 };
}

export function snapToNearestVistaCSlot(
  x: number,
  y: number,
  pitchView: PitchViewMode = 'half'
): { x: number; y: number; slotKey: string } {
  const safeX = Number.isFinite(Number(x)) ? Number(x) : 50;
  const safeY = Number.isFinite(Number(y)) ? Number(y) : 50;
  const anchors = getVistaCAnchors(pitchView);
  let best = anchors[0];
  let bestDist = Infinity;
  for (const anchor of anchors) {
    const d = Math.hypot(safeX - anchor.x, safeY - anchor.y);
    if (d < bestDist) {
      bestDist = d;
      best = anchor;
    }
  }
  return {
    x: Number(best.x.toFixed(1)),
    y: Number(best.y.toFixed(1)),
    slotKey: best.id,
  };
}

/**
 * Infers whether a legacy tactics array (without explicit pitchView tag) was authored for full or half pitch.
 */
export function detectTacticsPitchView(positions?: (TacticPosition | null | undefined)[] | null): PitchViewMode {
  if (!Array.isArray(positions) || positions.length === 0) return 'half';
  const safePositions = positions.filter(isValidTacticPos);
  if (safePositions.length === 0) return 'half';
  const gk = safePositions.find(p => {
    const lbl = String(p.label || '').toUpperCase().trim();
    return lbl === 'GK' || lbl === 'POR' || lbl.includes('PORTER');
  });
  if (gk && Number(gk.y) >= 88.5) return 'full';
  const hasLowerOutfieldBelowHalfRange = safePositions.some(p => {
    const lbl = String(p.label || '').toUpperCase().trim();
    const py = Number(p.y);
    return lbl !== 'GK' && lbl !== 'POR' && !lbl.includes('PORTER') && py > 74 && py < 86;
  });
  if (hasLowerOutfieldBelowHalfRange && safePositions.some(p => Number(p.y) >= 88.5)) return 'full';
  return 'half';
}

/**
 * Converts tactical coordinates cleanly between half pitch (500x440) and full pitch (500x880).
 * - half -> full places the half-pitch formation inside our own half (rows 3..5 + GK),
 *   so y_full = 50 + y_half / 2 (exact mirror of the grid!).
 * - full -> half maps GK to 84.1% and maps our-half outfield directly (exact inverse),
 *   or compresses opponent+own outfield rows proportionally if any outfield player sits in opponent half.
 */
export function convertTacticsForPitchView(
  positions: TacticPosition[],
  fromView: PitchViewMode,
  toView: PitchViewMode
): TacticPosition[] {
  if (!Array.isArray(positions) || positions.length === 0) {
    return [];
  }
  const safePositions = positions.map((p, idx) =>
    isValidTacticPos(p)
      ? {
          id: typeof p.id === 'string' && p.id ? p.id : String(idx + 1),
          x: Number(p.x),
          y: Number(p.y),
          label: typeof p.label === 'string' ? p.label : '',
        }
      : {
          id: String(idx + 1),
          x: 50,
          y: idx === 0 ? 85 : 50,
          label: idx === 0 ? 'GK' : 'ALA',
        }
  );
  if (fromView === toView) {
    return safePositions;
  }

  if (fromView === 'half' && toView === 'full') {
    return safePositions.map(p => ({
      ...p,
      y: Number(Math.max(4, Math.min(96, 50 + p.y / 2)).toFixed(1)),
    }));
  }

  // full -> half
  const hasOpponentHalfPlayer = safePositions.some(
    p => !isGkTacticPos(p, 'full') && p.y < 49
  );

  return safePositions.map(p => {
    if (isGkTacticPos(p, 'full')) {
      return { ...p, y: Number(VISTA_C_GK_CENTER.y.toFixed(1)) };
    }
    if (!hasOpponentHalfPlayer) {
      // Exact inverse of 50 + y/2
      return {
        ...p,
        y: Number(Math.max(8, Math.min(68, (p.y - 50) * 2)).toFixed(1)),
      };
    }
    // Map full-pitch outfield range [21.59 .. 78.41] onto half-pitch outfield range [11.36 .. 56.82]
    const norm = Math.max(0, Math.min(1, (p.y - VISTA_C_FULL_ROW_CENTERS_Y[0]) / (VISTA_C_FULL_ROW_CENTERS_Y[5] - VISTA_C_FULL_ROW_CENTERS_Y[0])));
    const mappedY = VISTA_C_ROW_CENTERS_Y[0] + norm * (VISTA_C_ROW_CENTERS_Y[2] - VISTA_C_ROW_CENTERS_Y[0]);
    return {
      ...p,
      y: Number(mappedY.toFixed(1)),
    };
  });
}

/**
 * Resolves the effective tactics array for a Team or Match in the requested pitchView.
 */
export function resolveTacticsForPitchView(
  source: {
    tactics?: TacticPosition[];
    tacticsPitchView?: PitchViewMode;
    tacticsHalf?: TacticPosition[];
    tacticsFull?: TacticPosition[];
  } | null | undefined,
  targetView: PitchViewMode,
  fallbackHalf: TacticPosition[]
): TacticPosition[] {
  const safeFallback = sanitizeTacticPositions(fallbackHalf, []);
  if (!source) {
    return targetView === 'full'
      ? convertTacticsForPitchView(safeFallback, 'half', 'full')
      : safeFallback;
  }

  const isCompleteValid5 = (arr: unknown): arr is TacticPosition[] =>
    Array.isArray(arr) && arr.length === 5 && arr.every(isValidTacticPos);

  if (targetView === 'full' && isCompleteValid5(source.tacticsFull)) {
    return sanitizeTacticPositions(source.tacticsFull, safeFallback);
  }
  if (targetView === 'half' && isCompleteValid5(source.tacticsHalf)) {
    return sanitizeTacticPositions(source.tacticsHalf, safeFallback);
  }

  const hasValidBase = isCompleteValid5(source.tactics);
  const base = hasValidBase ? sanitizeTacticPositions(source.tactics, safeFallback) : safeFallback;
  const sourceView: PitchViewMode = hasValidBase
    ? (source.tacticsPitchView || detectTacticsPitchView(base))
    : 'half';

  return convertTacticsForPitchView(base, sourceView, targetView);
}

/**
 * Translates an interactive grid slot key ('GK' or 'col-row') when switching between half & full pitch.
 */
export function convertSlotKeyForPitchView(
  slotKey: string,
  fromView: PitchViewMode,
  toView: PitchViewMode
): string {
  if (!slotKey || slotKey === 'GK' || fromView === toView) return slotKey;
  const match = /^(\d)-(\d)$/.exec(slotKey);
  if (!match) return slotKey;
  const col = parseInt(match[1], 10);
  const row = parseInt(match[2], 10);
  if (fromView === 'half' && toView === 'full') {
    return `${col}-${Math.min(5, Math.max(0, row + 3))}`;
  }
  return `${col}-${Math.min(2, Math.max(0, row - 3))}`;
}

export function getVistaCPitchBg(pitchColor?: 'blue' | 'green' | 'parquet' | 'black'): string {
  switch (pitchColor) {
    case 'green': return 'bg-emerald-900';
    case 'parquet': return 'bg-[#92400e]';
    case 'black': return 'bg-zinc-950';
    case 'blue':
    default: return 'bg-[#00335c]';
  }
}

export function getVistaCPitchPattern(pitchColor?: 'blue' | 'green' | 'parquet' | 'black'): React.ReactNode {
  if (pitchColor === 'parquet') {
    return (
      <div
        className="absolute inset-0 opacity-15 pointer-events-none"
        style={{
          backgroundImage: 'repeating-linear-gradient(90deg, transparent, transparent 40px, rgba(0,0,0,0.2) 40px, rgba(0,0,0,0.2) 41px)',
          backgroundSize: '80px 100%',
        }}
      />
    );
  }
  return null;
}

interface FutsalPitchMarkingsProps {
  patternIdSuffix?: string;
  className?: string;
}

/**
 * Shared futsal half-pitch SVG markings from Vista C (viewBox 0 0 500 440,
 * halfway line at top, goal with height 96 and red/white striped frame at bottom).
 */
export const FutsalHalfPitchMarkings: React.FC<FutsalPitchMarkingsProps> = ({
  patternIdSuffix = 'shared',
  className,
}) => {
  const patternId = `futsal-goal-net-${patternIdSuffix}`;
  return (
    <svg
      className={cn('absolute inset-0 w-full h-full pointer-events-none opacity-90 z-0', className)}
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
        <pattern id={patternId} width="8" height="8" patternUnits="userSpaceOnUse">
          <path d="M 0 4 L 4 0 L 8 4 L 4 8 Z" fill="none" stroke="#ffffff" strokeWidth="0.8" strokeOpacity="0.4" />
        </pattern>
      </defs>

      {/* Futsal Goal Structure behind Goalkeeper (x: 180 to 320, y: 338 to 434, height = 96) */}
      <rect x="180" y="338" width="140" height="96" fill="rgba(0, 0, 0, 0.35)" rx="4" />
      <rect x="180" y="338" width="140" height="96" fill={`url(#${patternId})`} rx="4" />

      {/* Top Crossbar (Larguero) */}
      <line x1="180" y1="338" x2="320" y2="338" stroke="#ffffff" strokeWidth="4.5" strokeLinecap="round" strokeOpacity="1" />
      <line x1="205" y1="338" x2="230" y2="338" stroke="#ef4444" strokeWidth="4.5" strokeOpacity="0.9" />
      <line x1="270" y1="338" x2="295" y2="338" stroke="#ef4444" strokeWidth="4.5" strokeOpacity="0.9" />

      {/* Left Post */}
      <line x1="180" y1="338" x2="180" y2="434" stroke="#ffffff" strokeWidth="4.5" strokeLinecap="round" strokeOpacity="1" />
      <line x1="180" y1="363" x2="180" y2="388" stroke="#ef4444" strokeWidth="4.5" strokeOpacity="0.9" />
      <line x1="180" y1="408" x2="180" y2="434" stroke="#ef4444" strokeWidth="4.5" strokeOpacity="0.9" />

      {/* Right Post */}
      <line x1="320" y1="338" x2="320" y2="434" stroke="#ffffff" strokeWidth="4.5" strokeLinecap="round" strokeOpacity="1" />
      <line x1="320" y1="363" x2="320" y2="388" stroke="#ef4444" strokeWidth="4.5" strokeOpacity="0.9" />
      <line x1="320" y1="408" x2="320" y2="434" stroke="#ef4444" strokeWidth="4.5" strokeOpacity="0.9" />

      {/* Goal Line on the floor */}
      <line x1="180" y1="434" x2="320" y2="434" stroke="#ffffff" strokeWidth="4" strokeOpacity="1" />

      {/* Corner arcs at bottom corners */}
      <path d="M 8 404 A 30 30 0 0 0 38 434" fill="none" stroke="#ffffff" strokeWidth="3" strokeOpacity="0.85" />
      <path d="M 462 434 A 30 30 0 0 0 492 404" fill="none" stroke="#ffffff" strokeWidth="3" strokeOpacity="0.85" />
    </svg>
  );
};

/**
 * Shared futsal full-pitch SVG markings (viewBox 0 0 500 880) — exact mirror of FutsalHalfPitchMarkings.
 * Both goals keep the EXACT same height (96 SVG units) as half-pitch so they never grow taller in full-pitch view.
 */
export const FutsalFullPitchMarkings: React.FC<FutsalPitchMarkingsProps> = ({
  patternIdSuffix = 'shared-full',
  className,
}) => {
  const patternId = `futsal-goal-net-full-${patternIdSuffix}`;
  return (
    <svg
      className={cn('absolute inset-0 w-full h-full pointer-events-none opacity-90 z-0', className)}
      xmlns="http://www.w3.org/2000/svg"
      preserveAspectRatio="none"
      viewBox="0 0 500 880"
    >
      <defs>
        <pattern id={patternId} width="8" height="8" patternUnits="userSpaceOnUse">
          <path d="M 0 4 L 4 0 L 8 4 L 4 8 Z" fill="none" stroke="#ffffff" strokeWidth="0.8" strokeOpacity="0.4" />
        </pattern>
      </defs>

      {/* Outer court boundary */}
      <rect
        x="8"
        y="6"
        width="484"
        height="868"
        fill="none"
        stroke="#ffffff"
        strokeWidth="3.5"
        strokeOpacity="0.85"
        rx="2"
      />

      {/* Halfway line at y = 440 + full center circle + spot */}
      <line x1="8" y1="440" x2="492" y2="440" stroke="#ffffff" strokeWidth="3.5" strokeOpacity="0.85" />
      <circle cx="250" cy="440" r="70" fill="none" stroke="#ffffff" strokeWidth="3.5" strokeOpacity="0.85" />
      <circle cx="250" cy="440" r="4.5" fill="#ffffff" fillOpacity="0.9" />

      {/* TOP HALF (Opponent) */}
      {/* 10m Second Penalty Spot */}
      <circle cx="250" cy="240" r="3.5" fill="#ffffff" fillOpacity="0.85" />
      {/* 6m Penalty Area (Top - anchored to top line y = 6) */}
      <path
        d="M 95 6 A 115 115 0 0 0 210 121 H 290 A 115 115 0 0 0 405 6"
        fill="none"
        stroke="#ffffff"
        strokeWidth="3.5"
        strokeOpacity="0.85"
      />
      {/* 6m Penalty Spot at (250, 121) */}
      <circle cx="250" cy="121" r="4" fill="#ffffff" fillOpacity="0.9" />

      {/* Top Goal (Opponent) — exact height = 96 (y: 6 to 102) */}
      <rect x="180" y="6" width="140" height="96" fill="rgba(0, 0, 0, 0.35)" rx="4" />
      <rect x="180" y="6" width="140" height="96" fill={`url(#${patternId})`} rx="4" />
      <line x1="180" y1="6" x2="320" y2="6" stroke="#ffffff" strokeWidth="4" strokeOpacity="1" />
      <line x1="180" y1="102" x2="320" y2="102" stroke="#ffffff" strokeWidth="4.5" strokeLinecap="round" strokeOpacity="1" />
      <line x1="205" y1="102" x2="230" y2="102" stroke="#ef4444" strokeWidth="4.5" strokeOpacity="0.9" />
      <line x1="270" y1="102" x2="295" y2="102" stroke="#ef4444" strokeWidth="4.5" strokeOpacity="0.9" />
      <line x1="180" y1="6" x2="180" y2="102" stroke="#ffffff" strokeWidth="4.5" strokeLinecap="round" strokeOpacity="1" />
      <line x1="180" y1="26" x2="180" y2="51" stroke="#ef4444" strokeWidth="4.5" strokeOpacity="0.9" />
      <line x1="180" y1="76" x2="180" y2="102" stroke="#ef4444" strokeWidth="4.5" strokeOpacity="0.9" />
      <line x1="320" y1="6" x2="320" y2="102" stroke="#ffffff" strokeWidth="4.5" strokeLinecap="round" strokeOpacity="1" />
      <line x1="320" y1="26" x2="320" y2="51" stroke="#ef4444" strokeWidth="4.5" strokeOpacity="0.9" />
      <line x1="320" y1="76" x2="320" y2="102" stroke="#ef4444" strokeWidth="4.5" strokeOpacity="0.9" />

      {/* Top Corner arcs */}
      <path d="M 8 36 A 30 30 0 0 0 38 6" fill="none" stroke="#ffffff" strokeWidth="3" strokeOpacity="0.85" />
      <path d="M 462 6 A 30 30 0 0 0 492 36" fill="none" stroke="#ffffff" strokeWidth="3" strokeOpacity="0.85" />

      {/* BOTTOM HALF (Own Team) */}
      {/* 10m Second Penalty Spot */}
      <circle cx="250" cy="640" r="3.5" fill="#ffffff" fillOpacity="0.85" />
      {/* 6m Penalty Area (Bottom - anchored to bottom line y = 874) */}
      <path
        d="M 95 874 A 115 115 0 0 1 210 759 H 290 A 115 115 0 0 1 405 874"
        fill="none"
        stroke="#ffffff"
        strokeWidth="3.5"
        strokeOpacity="0.85"
      />
      {/* 6m Penalty Spot at (250, 759) */}
      <circle cx="250" cy="759" r="4" fill="#ffffff" fillOpacity="0.9" />

      {/* Bottom Goal (Own) — exact height = 96 (y: 778 to 874) */}
      <rect x="180" y="778" width="140" height="96" fill="rgba(0, 0, 0, 0.35)" rx="4" />
      <rect x="180" y="778" width="140" height="96" fill={`url(#${patternId})`} rx="4" />
      <line x1="180" y1="778" x2="320" y2="778" stroke="#ffffff" strokeWidth="4.5" strokeLinecap="round" strokeOpacity="1" />
      <line x1="205" y1="778" x2="230" y2="778" stroke="#ef4444" strokeWidth="4.5" strokeOpacity="0.9" />
      <line x1="270" y1="778" x2="295" y2="778" stroke="#ef4444" strokeWidth="4.5" strokeOpacity="0.9" />
      <line x1="180" y1="778" x2="180" y2="874" stroke="#ffffff" strokeWidth="4.5" strokeLinecap="round" strokeOpacity="1" />
      <line x1="180" y1="803" x2="180" y2="828" stroke="#ef4444" strokeWidth="4.5" strokeOpacity="0.9" />
      <line x1="180" y1="848" x2="180" y2="874" stroke="#ef4444" strokeWidth="4.5" strokeOpacity="0.9" />
      <line x1="320" y1="778" x2="320" y2="874" stroke="#ffffff" strokeWidth="4.5" strokeLinecap="round" strokeOpacity="1" />
      <line x1="320" y1="803" x2="320" y2="828" stroke="#ef4444" strokeWidth="4.5" strokeOpacity="0.9" />
      <line x1="320" y1="848" x2="320" y2="874" stroke="#ef4444" strokeWidth="4.5" strokeOpacity="0.9" />
      <line x1="180" y1="874" x2="320" y2="874" stroke="#ffffff" strokeWidth="4" strokeOpacity="1" />

      {/* Bottom Corner arcs */}
      <path d="M 8 844 A 30 30 0 0 0 38 874" fill="none" stroke="#ffffff" strokeWidth="3" strokeOpacity="0.85" />
      <path d="M 462 874 A 30 30 0 0 0 492 844" fill="none" stroke="#ffffff" strokeWidth="3" strokeOpacity="0.85" />
    </svg>
  );
};

/**
 * Horizontal full-pitch SVG markings (viewBox 0 0 880 500) used when pitchRotation is 90° (left GK) or 270° (right GK via rotate-180).
 * Goal dimensions remain 96x140 (exact mirror of vertical full-pitch & half-pitch).
 */
export const FutsalFullPitchHorizontalMarkings: React.FC<FutsalPitchMarkingsProps> = ({
  patternIdSuffix = 'shared-full-h',
  className,
}) => {
  const patternId = `futsal-goal-net-full-h-${patternIdSuffix}`;
  return (
    <svg
      className={cn('absolute inset-0 w-full h-full pointer-events-none opacity-90 z-0', className)}
      xmlns="http://www.w3.org/2000/svg"
      preserveAspectRatio="none"
      viewBox="0 0 880 500"
    >
      <defs>
        <pattern id={patternId} width="8" height="8" patternUnits="userSpaceOnUse">
          <path d="M 0 4 L 4 0 L 8 4 L 4 8 Z" fill="none" stroke="#ffffff" strokeWidth="0.8" strokeOpacity="0.4" />
        </pattern>
      </defs>

      {/* Outer court boundary */}
      <rect
        x="6"
        y="8"
        width="868"
        height="484"
        fill="none"
        stroke="#ffffff"
        strokeWidth="3.5"
        strokeOpacity="0.85"
        rx="2"
      />

      {/* Halfway line at x = 440 + full center circle + spot */}
      <line x1="440" y1="8" x2="440" y2="492" stroke="#ffffff" strokeWidth="3.5" strokeOpacity="0.85" />
      <circle cx="440" cy="250" r="70" fill="none" stroke="#ffffff" strokeWidth="3.5" strokeOpacity="0.85" />
      <circle cx="440" cy="250" r="4.5" fill="#ffffff" fillOpacity="0.9" />

      {/* LEFT SIDE */}
      <circle cx="240" cy="250" r="3.5" fill="#ffffff" fillOpacity="0.85" />
      <path
        d="M 6 95 A 115 115 0 0 1 121 210 V 290 A 115 115 0 0 1 6 405"
        fill="none"
        stroke="#ffffff"
        strokeWidth="3.5"
        strokeOpacity="0.85"
      />
      <circle cx="121" cy="250" r="4" fill="#ffffff" fillOpacity="0.9" />

      {/* Left Goal (depth = 96, width = 140) */}
      <rect x="6" y="180" width="96" height="140" fill="rgba(0, 0, 0, 0.35)" rx="4" />
      <rect x="6" y="180" width="96" height="140" fill={`url(#${patternId})`} rx="4" />
      <line x1="6" y1="180" x2="6" y2="320" stroke="#ffffff" strokeWidth="4" strokeOpacity="1" />
      <line x1="102" y1="180" x2="102" y2="320" stroke="#ffffff" strokeWidth="4.5" strokeLinecap="round" strokeOpacity="1" />
      <line x1="102" y1="205" x2="102" y2="230" stroke="#ef4444" strokeWidth="4.5" strokeOpacity="0.9" />
      <line x1="102" y1="270" x2="102" y2="295" stroke="#ef4444" strokeWidth="4.5" strokeOpacity="0.9" />
      <line x1="6" y1="180" x2="102" y2="180" stroke="#ffffff" strokeWidth="4.5" strokeLinecap="round" strokeOpacity="1" />
      <line x1="26" y1="180" x2="51" y2="180" stroke="#ef4444" strokeWidth="4.5" strokeOpacity="0.9" />
      <line x1="76" y1="180" x2="102" y2="180" stroke="#ef4444" strokeWidth="4.5" strokeOpacity="0.9" />
      <line x1="6" y1="320" x2="102" y2="320" stroke="#ffffff" strokeWidth="4.5" strokeLinecap="round" strokeOpacity="1" />
      <line x1="26" y1="320" x2="51" y2="320" stroke="#ef4444" strokeWidth="4.5" strokeOpacity="0.9" />
      <line x1="76" y1="320" x2="102" y2="320" stroke="#ef4444" strokeWidth="4.5" strokeOpacity="0.9" />

      {/* Left Corner arcs */}
      <path d="M 36 8 A 30 30 0 0 1 6 38" fill="none" stroke="#ffffff" strokeWidth="3" strokeOpacity="0.85" />
      <path d="M 6 462 A 30 30 0 0 1 36 492" fill="none" stroke="#ffffff" strokeWidth="3" strokeOpacity="0.85" />

      {/* RIGHT SIDE */}
      <circle cx="640" cy="250" r="3.5" fill="#ffffff" fillOpacity="0.85" />
      <path
        d="M 874 95 A 115 115 0 0 0 759 210 V 290 A 115 115 0 0 0 874 405"
        fill="none"
        stroke="#ffffff"
        strokeWidth="3.5"
        strokeOpacity="0.85"
      />
      <circle cx="759" cy="250" r="4" fill="#ffffff" fillOpacity="0.9" />

      {/* Right Goal (depth = 96, width = 140) */}
      <rect x="778" y="180" width="96" height="140" fill="rgba(0, 0, 0, 0.35)" rx="4" />
      <rect x="778" y="180" width="96" height="140" fill={`url(#${patternId})`} rx="4" />
      <line x1="874" y1="180" x2="874" y2="320" stroke="#ffffff" strokeWidth="4" strokeOpacity="1" />
      <line x1="778" y1="180" x2="778" y2="320" stroke="#ffffff" strokeWidth="4.5" strokeLinecap="round" strokeOpacity="1" />
      <line x1="778" y1="205" x2="778" y2="230" stroke="#ef4444" strokeWidth="4.5" strokeOpacity="0.9" />
      <line x1="778" y1="270" x2="778" y2="295" stroke="#ef4444" strokeWidth="4.5" strokeOpacity="0.9" />
      <line x1="778" y1="180" x2="874" y2="180" stroke="#ffffff" strokeWidth="4.5" strokeLinecap="round" strokeOpacity="1" />
      <line x1="778" y1="180" x2="803" y2="180" stroke="#ef4444" strokeWidth="4.5" strokeOpacity="0.9" />
      <line x1="828" y1="180" x2="854" y2="180" stroke="#ef4444" strokeWidth="4.5" strokeOpacity="0.9" />
      <line x1="778" y1="320" x2="874" y2="320" stroke="#ffffff" strokeWidth="4.5" strokeLinecap="round" strokeOpacity="1" />
      <line x1="778" y1="320" x2="803" y2="320" stroke="#ef4444" strokeWidth="4.5" strokeOpacity="0.9" />
      <line x1="828" y1="320" x2="854" y2="320" stroke="#ef4444" strokeWidth="4.5" strokeOpacity="0.9" />

      {/* Right Corner arcs */}
      <path d="M 844 8 A 30 30 0 0 0 874 38" fill="none" stroke="#ffffff" strokeWidth="3" strokeOpacity="0.85" />
      <path d="M 874 462 A 30 30 0 0 0 844 492" fill="none" stroke="#ffffff" strokeWidth="3" strokeOpacity="0.85" />
    </svg>
  );
};
