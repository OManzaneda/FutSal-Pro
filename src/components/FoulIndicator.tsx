import React from 'react';
import { cn } from '../lib/utils';

export function FoulIndicator({ 
  count, 
  id, 
  side = 'left',
  orientation = 'horizontal',
  className
}: { 
  count: number; 
  id: string; 
  side?: 'left' | 'right';
  orientation?: 'horizontal' | 'vertical';
  className?: string;
}) {
  const isVertical = orientation === 'vertical';

  return (
    <div className={cn(
      "flex items-center justify-center",
      isVertical ? "flex-col-reverse h-full py-1 gap-1" : "flex-col h-6 gap-1",
      className
    )}>
      {count > 5 && (
        <span className="text-[9px] font-black text-red-500 animate-pulse leading-none">
          +{count - 5}
        </span>
      )}
      <div className={cn(
        "flex items-center",
        isVertical ? "flex-col-reverse gap-1.5" : "flex-row gap-1"
      )}>
        {[1, 2, 3, 4, 5].map((i) => (
          <div
            key={`foul-${id}-${i}`}
            className={cn(
              "rounded-full transition-colors shrink-0",
              isVertical ? "w-2 h-2" : "w-2.5 h-2.5",
              i <= count 
                ? (i === 5 ? "bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.5)]" : "bg-orange-500") 
                : "bg-white/10"
            )}
          />
        ))}
      </div>
    </div>
  );
}
