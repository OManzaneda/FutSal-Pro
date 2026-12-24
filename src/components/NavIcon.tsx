import React from 'react';
import { cn } from '../lib/utils';
import { NavIconScale } from '../types';

export function NavIcon({ 
  active, 
  onClick, 
  icon: Icon, 
  label,
  scale = 'normal',
  isFullScreenMode = false
}: { 
  active: boolean; 
  onClick: () => void; 
  icon: any; 
  label: string;
  scale?: NavIconScale;
  isFullScreenMode?: boolean;
}) {
  const iconSizes = {
    compact: "w-4 h-4 sm:w-4.5 sm:h-4.5 lg:w-5 lg:h-5",
    normal: "w-5 h-5 sm:w-5.5 sm:h-5.5 lg:w-6 lg:h-6",
    large: "w-6 h-6 sm:w-7 sm:h-7 lg:w-8 lg:h-8",
  };

  const textSizes = {
    compact: "text-[6.5px] sm:text-[7.5px] lg:text-[8px]",
    normal: "text-[7.5px] sm:text-[8.5px] lg:text-[9px]",
    large: "text-[9px] sm:text-[10px] lg:text-[11px]",
  };

  const paddingSizes = {
    compact: "p-0.5 sm:p-1 lg:py-2 lg:px-1.5",
    normal: "p-1 sm:p-1.5 lg:py-3 lg:px-2",
    large: "p-1.5 sm:p-2 lg:py-4 lg:px-3",
  };

  if (isFullScreenMode) {
    return (
      <button 
        onClick={onClick}
        title={label}
        className={cn(
          "flex flex-col items-center justify-center gap-3 p-4 sm:p-6 rounded-2xl sm:rounded-3xl transition-all duration-200 group w-full h-full border shadow-lg",
          active 
            ? "text-emerald-400 bg-emerald-500/20 border-emerald-500/60 shadow-emerald-950/50 scale-[1.02]" 
            : "text-zinc-300 bg-zinc-900/80 hover:bg-zinc-800/90 border-white/10 hover:border-emerald-500/40 hover:text-white"
        )}
      >
        <Icon className={cn(
          "w-8 h-8 sm:w-12 sm:h-12 lg:w-16 lg:h-16 shrink-0 transition-transform duration-200", 
          active ? "scale-110 text-emerald-400" : "group-hover:scale-110 text-zinc-300 group-hover:text-emerald-400"
        )} />
        <span className={cn(
          "text-xs sm:text-base lg:text-lg font-bold uppercase tracking-wider text-center leading-tight truncate w-full px-1 select-none transition-all",
          active ? "opacity-100 font-black text-emerald-400" : "opacity-80 group-hover:opacity-100"
        )}>
          {label}
        </span>
      </button>
    );
  }

  return (
    <button 
      onClick={onClick}
      title={label}
      className={cn(
        "flex flex-col items-center justify-center gap-0.5 rounded-xl lg:rounded-2xl transition-all duration-200 group flex-1 min-w-0 max-w-[80px] lg:max-w-none w-full",
        paddingSizes[scale] || paddingSizes.normal,
        active ? "text-emerald-400 bg-emerald-500/15 shadow-sm" : "text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/50"
      )}
    >
      <Icon className={cn(
        iconSizes[scale] || iconSizes.normal,
        "shrink-0 transition-transform duration-200", 
        active ? "scale-110" : "group-hover:scale-105"
      )} />
      <span className={cn(
        textSizes[scale] || textSizes.normal,
        "font-bold uppercase tracking-tight sm:tracking-normal leading-tight text-center truncate w-full px-0.5 select-none transition-all",
        active ? "opacity-100 font-black text-emerald-400" : "opacity-70 group-hover:opacity-100"
      )}>
        {label}
      </span>
    </button>
  );
}



