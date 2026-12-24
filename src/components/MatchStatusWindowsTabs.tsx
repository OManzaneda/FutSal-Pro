import React from 'react';
import { AlertTriangle, CheckCircle2, Clock, Coffee, FileText } from 'lucide-react';
import { cn } from '../lib/utils';

export type MatchStatusTabId = 'pending' | 'played' | 'postponed' | 'rest' | 'summary';

export interface MatchStatusTabItem {
  id: MatchStatusTabId;
  label: string;
  count: number;
  hideCount?: boolean;
}

interface MatchStatusWindowsTabsProps {
  tabs: MatchStatusTabItem[];
  activeTab: MatchStatusTabId | 'all';
  onSelectTab: (tabId: MatchStatusTabId) => void;
  rightSlot?: React.ReactNode;
  className?: string;
}

const SINGLE_ROW_ORDER: MatchStatusTabId[] = ['pending', 'played', 'postponed', 'rest', 'summary'];
const TOP_ROW_ORDER: MatchStatusTabId[] = ['postponed', 'rest'];
const BOTTOM_ROW_ORDER: MatchStatusTabId[] = ['pending', 'played', 'summary'];

export const MatchStatusWindowsTabs: React.FC<MatchStatusWindowsTabsProps> = ({
  tabs,
  activeTab,
  onSelectTab,
  rightSlot,
  className,
}) => {
  const visibleTabs = tabs.filter((tab) => tab.count > 0);

  if (visibleTabs.length === 0) {
    return rightSlot ? <div className={cn('flex justify-end pt-2', className)}>{rightSlot}</div> : null;
  }

  const renderTabButton = (tab: MatchStatusTabItem) => {
    const isActive = activeTab === tab.id;

    if (tab.id === 'postponed') {
      return (
        <button
          key={tab.id}
          type="button"
          onClick={() => onSelectTab(tab.id)}
          className={cn(
            'w-full flex items-center justify-center gap-1.5 px-2 py-2 text-xs sm:text-sm font-black rounded-t-xl transition-all cursor-pointer shadow-sm',
            isActive
              ? 'bg-zinc-900 text-amber-300 border-t-2 border-t-amber-400/80 border-x border-white/10 z-10'
              : 'bg-zinc-950 text-amber-400/60 hover:text-amber-300 border-t border-x border-white/5'
          )}
        >
          <AlertTriangle
            className={cn('w-4 h-4 shrink-0', isActive ? 'text-amber-400' : 'text-amber-500/70')}
          />
          <span className="truncate">{tab.label}</span>
          {!tab.hideCount && (
            <span className="px-1.5 py-0.5 rounded-full text-[9px] font-black bg-zinc-800 shrink-0 tabular-nums">
              {tab.count}
            </span>
          )}
        </button>
      );
    }

    if (tab.id === 'rest') {
      return (
        <button
          key={tab.id}
          type="button"
          onClick={() => onSelectTab(tab.id)}
          className={cn(
            'w-full flex items-center justify-center gap-1.5 px-2 py-2 text-xs sm:text-sm font-black rounded-t-xl transition-all cursor-pointer shadow-sm',
            isActive
              ? 'bg-zinc-900 text-purple-200 border-t-2 border-t-purple-400/80 border-x border-white/10 z-10'
              : 'bg-zinc-950 text-purple-300/60 hover:text-purple-200 border-t border-x border-white/5'
          )}
        >
          <Coffee
            className={cn('w-4 h-4 shrink-0', isActive ? 'text-purple-400' : 'text-purple-400/70')}
          />
          <span className="truncate">{tab.label}</span>
          {!tab.hideCount && (
            <span className="px-1.5 py-0.5 rounded-full text-[9px] font-black bg-purple-900/40 shrink-0 tabular-nums">
              {tab.count}
            </span>
          )}
        </button>
      );
    }

    if (tab.id === 'pending') {
      return (
        <button
          key={tab.id}
          type="button"
          onClick={() => onSelectTab(tab.id)}
          className={cn(
            'w-full flex items-center justify-center gap-1.5 px-2 py-2 text-xs sm:text-sm font-black rounded-t-xl transition-all cursor-pointer shadow-sm',
            isActive
              ? 'bg-zinc-900 text-amber-300 border-t-2 border-t-amber-400 border-x border-white/15 z-10'
              : 'bg-zinc-950 text-zinc-400 hover:text-zinc-200 border-t border-x border-white/5'
          )}
        >
          <Clock
            className={cn('w-4 h-4 shrink-0', isActive ? 'text-amber-400' : 'text-zinc-500')}
          />
          <span className="truncate">{tab.label}</span>
          {!tab.hideCount && (
            <span className="px-1.5 py-0.5 rounded-full text-[9px] font-black bg-zinc-800 shrink-0 tabular-nums">
              {tab.count}
            </span>
          )}
        </button>
      );
    }

    if (tab.id === 'played') {
      return (
        <button
          key={tab.id}
          type="button"
          onClick={() => onSelectTab(tab.id)}
          className={cn(
            'w-full flex items-center justify-center gap-1.5 px-2 py-2 text-xs sm:text-sm font-black rounded-t-xl transition-all cursor-pointer shadow-sm',
            isActive
              ? 'bg-zinc-900 text-emerald-300 border-t-2 border-t-emerald-400 border-x border-white/15 z-10'
              : 'bg-zinc-950 text-zinc-400 hover:text-zinc-200 border-t border-x border-white/5'
          )}
        >
          <CheckCircle2
            className={cn('w-4 h-4 shrink-0', isActive ? 'text-emerald-400' : 'text-zinc-500')}
          />
          <span className="truncate">{tab.label}</span>
          {!tab.hideCount && (
            <span className="px-1.5 py-0.5 rounded-full text-[9px] font-black bg-zinc-800 shrink-0 tabular-nums">
              {tab.count}
            </span>
          )}
        </button>
      );
    }

    // summary
    return (
      <button
        key={tab.id}
        type="button"
        onClick={() => onSelectTab(tab.id)}
        className={cn(
          'w-full flex items-center justify-center gap-1.5 px-2 py-2 text-xs sm:text-sm font-black rounded-t-xl transition-all cursor-pointer shadow-sm',
          isActive
            ? 'bg-zinc-900 text-sky-400 border-t-2 border-t-sky-400 border-x border-white/15 shadow-md z-10'
            : 'bg-zinc-950 text-sky-500/60 hover:text-sky-400 border-t border-x border-white/5'
        )}
      >
        <FileText
          className={cn('w-4 h-4 shrink-0', isActive ? 'text-sky-400' : 'text-sky-500/70')}
        />
        <span className="truncate">{tab.label}</span>
        {!tab.hideCount && (
          <span className="px-1.5 py-0.5 rounded-full text-[9px] font-black bg-sky-500/15 text-sky-300 shrink-0 tabular-nums">
            {tab.count}
          </span>
        )}
      </button>
    );
  };

  // Single clean row when 1 to 3 tabs have records
  if (visibleTabs.length <= 3) {
    const ordered = SINGLE_ROW_ORDER
      .map((id) => visibleTabs.find((t) => t.id === id))
      .filter((t): t is MatchStatusTabItem => Boolean(t));

    return (
      <div className={cn('flex flex-col sm:flex-row sm:items-end gap-1.5 pt-3 pb-0 select-none relative w-full', className)}>
        <div
          style={{ gridTemplateColumns: `repeat(${ordered.length}, minmax(0, 1fr))` }}
          className="grid gap-1.5 flex-1 items-end"
        >
          {ordered.map(renderTabButton)}
        </div>
        {rightSlot && <div className="shrink-0 flex justify-end">{rightSlot}</div>}
      </div>
    );
  }

  // Staggered brick-wall 2-row layout when 4 or 5 tabs have records
  const topTabs = TOP_ROW_ORDER
    .map((id) => visibleTabs.find((t) => t.id === id))
    .filter((t): t is MatchStatusTabItem => Boolean(t));

  const bottomTabs = BOTTOM_ROW_ORDER
    .map((id) => visibleTabs.find((t) => t.id === id))
    .filter((t): t is MatchStatusTabItem => Boolean(t));

  return (
    <div className={cn('flex flex-col gap-1.5 pt-3 pb-0 select-none relative w-full', className)}>
      {topTabs.length > 0 && (
        <div
          style={{
            width: topTabs.length === 1 ? '48%' : '75%',
            gridTemplateColumns: `repeat(${topTabs.length}, minmax(0, 1fr))`,
          }}
          className="grid gap-1.5 ml-auto items-end"
        >
          {topTabs.map(renderTabButton)}
        </div>
      )}

      {bottomTabs.length > 0 && (
        <div className="flex flex-col sm:flex-row sm:items-end gap-1.5 w-full">
          <div
            style={{
              width: !rightSlot && bottomTabs.length === 2 && topTabs.length === 2 ? '75%' : undefined,
              gridTemplateColumns: `repeat(${bottomTabs.length}, minmax(0, 1fr))`,
            }}
            className={cn(
              'grid gap-1.5 items-end',
              !rightSlot && bottomTabs.length === 2 && topTabs.length === 2 ? 'mr-auto' : 'flex-1 w-full'
            )}
          >
            {bottomTabs.map(renderTabButton)}
          </div>
          {rightSlot && <div className="shrink-0 flex justify-end">{rightSlot}</div>}
        </div>
      )}
    </div>
  );
};
