import React from 'react';
import { cn } from '../lib/utils';

export type KitPattern = 'solid' | 'diagonal' | 'stripes' | 'horizontal' | 'halves' | 'sash' | 'sash-right';

interface KitIconProps {
  type: 'shirt' | 'shorts' | 'socks';
  color1: string;
  color2?: string;
  pattern?: KitPattern;
  className?: string;
}

function safeHex(hex?: string, fallback: string = '#FFFFFF'): string {
  if (!hex || typeof hex !== 'string') return fallback;
  let c = hex.trim().replace(/[^#a-fA-F0-9]/g, '');
  if (!c) return fallback;
  if (!c.startsWith('#')) c = `#${c}`;
  if (c.length === 4) c = `#${c[1]}${c[1]}${c[2]}${c[2]}${c[3]}${c[3]}`;
  return /^#[0-9A-Fa-f]{6}$/.test(c) ? c.toUpperCase() : fallback;
}

export const KitIcon: React.FC<KitIconProps> = ({ type, color1: rawColor1, color2: rawColor2, pattern = 'solid', className }) => {
  const maskId = React.useId().replace(/:/g, '');
  const color1 = safeHex(rawColor1, '#FFFFFF');
  const color2 = rawColor2 ? safeHex(rawColor2, '') : undefined;

  const getStrokeColor = (hex: string) => {
    if (!hex || hex.length < 7) return 'rgba(255,255,255,0.25)';
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    const yiq = ((r * 299) + (g * 587) + (b * 114)) / 1000;
    return (yiq >= 128) ? 'rgba(0,0,0,0.3)' : 'rgba(255,255,255,0.3)';
  };

  const stroke = getStrokeColor(color1);

  if (type === 'shirt') {
    return (
      <svg viewBox="0 0 100 100" className={cn("w-full h-full drop-shadow-md", className)} fill="none" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <mask id={`shirtMask-${maskId}`}>
            <path d="M20 20 L35 15 L50 25 L65 15 L80 20 L85 45 L75 45 L75 85 L25 85 L25 45 L15 45 Z" fill="white" />
          </mask>
        </defs>
        
        {/* Main Body (Color 1) */}
        <path 
          d="M20 20 L35 15 L50 25 L65 15 L80 20 L85 45 L75 45 L75 85 L25 85 L25 45 L15 45 Z" 
          fill={color1} 
          stroke={stroke}
          strokeWidth="2"
        />

        {/* Pattern (Color 2) */}
        {color2 && color2 !== color1 && pattern && pattern !== 'solid' && (
          <g mask={`url(#shirtMask-${maskId})`}>
            {pattern === 'diagonal' && (
              <path d="M100 0 L0 100 L100 100 Z" fill={color2} />
            )}
            {pattern === 'stripes' && (
              <>
                <rect x="30" y="0" width="10" height="100" fill={color2} />
                <rect x="50" y="0" width="10" height="100" fill={color2} />
                <rect x="70" y="0" width="10" height="100" fill={color2} />
                <rect x="10" y="0" width="10" height="100" fill={color2} />
                <rect x="90" y="0" width="10" height="100" fill={color2} />
              </>
            )}
            {pattern === 'horizontal' && (
              <>
                <rect x="0" y="30" width="100" height="10" fill={color2} />
                <rect x="0" y="50" width="100" height="10" fill={color2} />
                <rect x="0" y="70" width="100" height="10" fill={color2} />
              </>
            )}
            {pattern === 'halves' && (
              <rect x="50" y="0" width="50" height="100" fill={color2} />
            )}
            {pattern === 'sash' && (
              <polygon points="25,20 42,20 75,85 58,85" fill={color2} />
            )}
            {pattern === 'sash-right' && (
              <polygon points="58,20 75,20 42,85 25,85" fill={color2} />
            )}
          </g>
        )}

        {/* Collar and Sleeves Details */}
        <path d="M35 15 L50 25 L65 15" stroke={stroke} strokeWidth="2" />
        <path d="M25 45 L15 45 L20 20" stroke={stroke} strokeWidth="2" />
        <path d="M75 45 L85 45 L80 20" stroke={stroke} strokeWidth="2" />
      </svg>
    );
  }

  if (type === 'shorts') {
    return (
      <svg viewBox="0 0 100 100" className={cn("w-full h-full drop-shadow-md", className)} fill="none" xmlns="http://www.w3.org/2000/svg">
        <path 
          d="M20 20 H80 L85 75 L55 85 L50 65 L45 85 L15 75 Z" 
          fill={color1} 
          stroke={stroke}
          strokeWidth="2"
        />
        {color2 && color2 !== color1 && (
          <>
            <path d="M18 32 L15 75 L22 77 L24 32 Z" fill={color2} opacity="0.85" />
            <path d="M82 32 L85 75 L78 77 L76 32 Z" fill={color2} opacity="0.85" />
          </>
        )}
        <path d="M50 20 V65" stroke={stroke} strokeWidth="1" strokeDasharray="4 2" opacity="0.3" />
      </svg>
    );
  }

  if (type === 'socks') {
    return (
      <svg viewBox="0 0 100 100" className={cn("w-full h-full drop-shadow-md", className)} fill="none" xmlns="http://www.w3.org/2000/svg">
        {/* One large realistic soccer sock */}
        <path 
          d="M40 10 H60 V70 L75 85 L65 95 L35 85 L40 70 Z" 
          fill={color1} 
          stroke={stroke}
          strokeWidth="2"
        />
        {/* Top band detail */}
        {color2 && color2 !== color1 ? (
          <rect x="40" y="16" width="20" height="8" fill={color2} opacity="0.9" />
        ) : (
          <path d="M40 20 H60" stroke={stroke} strokeWidth="4" opacity="0.4" />
        )}
      </svg>
    );
  }

  return null;
};
