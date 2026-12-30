import React from 'react';
import { Users, UserMinus, Shield } from 'lucide-react';
import { cn } from '../lib/utils';

export type LiveBottomTabId = 'bench' | 'uncalled' | 'staff';

export interface LiveBottomTabItem {
  id: LiveBottomTabId;
  label: string;
  count: number;
}

interface LiveBottomWindowsTabsProps {
  tabs: LiveBottomTabItem[];
  activeTab: LiveBottomTabId;
  onSelectTab: (tabId: LiveBottomTabId) => void;
  headerLeft?: React.ReactNode;
  headerRight?: React.ReactNode;
  panelClassName?: string;
  contentClassName?: string;
  onPanelClick?: () => void;
  onPanelDragOver?: (e: React.DragEvent<HTMLDivElement>) => void;
  onPanelDragLeave?: (e: React.DragEvent<HTMLDivElement>) => void;
  onPanelDrop?: (e: React.DragEvent<HTMLDivElement>) => void;
  children: React.ReactNode;
  className?: string;
  roundedTop?: boolean;
}

const TAB_ACCENTS: Record<
  LiveBottomTabId,
  {
    activeBtn: string;
    inactiveBtn: string;
    activeIcon: string;
    inactiveIcon: string;
    activeBadge: string;
    inactiveBadge: string;
    dot: string;
  }
> = {
  bench: {
    activeBtn: 'bg-zinc-900 text-emerald-300 border-b-2 border-b-emerald-400 border-x border-white/15 shadow-md z-20',
    inactiveBtn: 'bg-zinc-950 text-zinc-400 hover:text-emerald-200 hover:bg-zinc-900/70 border-t border-t-white/10 border-b border-x border-white/5 shadow-sm',
    activeIcon: 'text-emerald-400',
    inactiveIcon: 'text-zinc-500',
    activeBadge: 'bg-emerald-500/20 text-emerald-300',
    inactiveBadge: 'bg-zinc-800/90 text-zinc-400',
    dot: 'bg-emerald-500 shadow-[0_0_6px_rgba(16,185,129,0.6)]',
  },
  uncalled: {
    activeBtn: 'bg-zinc-900 text-amber-300 border-b-2 border-b-amber-400 border-x border-white/15 shadow-md z-20',
    inactiveBtn: 'bg-zinc-950 text-zinc-400 hover:text-amber-200 hover:bg-zinc-900/70 border-t border-t-white/10 border-b border-x border-white/5 shadow-sm',
    activeIcon: 'text-amber-400',
    inactiveIcon: 'text-zinc-500',
    activeBadge: 'bg-amber-500/20 text-amber-300',
    inactiveBadge: 'bg-zinc-800/90 text-zinc-400',
    dot: 'bg-amber-500 shadow-[0_0_6px_rgba(245,158,11,0.6)]',
  },
  staff: {
    activeBtn: 'bg-zinc-900 text-purple-300 border-b-2 border-b-purple-400 border-x border-white/15 shadow-md z-20',
    inactiveBtn: 'bg-zinc-950 text-zinc-400 hover:text-purple-200 hover:bg-zinc-900/70 border-t border-t-white/10 border-b border-x border-white/5 shadow-sm',
    activeIcon: 'text-purple-400',
    inactiveIcon: 'text-zinc-500',
    activeBadge: 'bg-purple-500/20 text-purple-300',
    inactiveBadge: 'bg-zinc-800/90 text-zinc-400',
    dot: 'bg-purple-500 shadow-[0_0_6px_rgba(168,85,247,0.6)]',
  },
};

function renderTabIcon(tabId: LiveBottomTabId, className: string) {
  if (tabId === 'bench') return <Users className={className} />;
  if (tabId === 'uncalled') return <UserMinus className={className} />;
  return <Shield className={className} />;
}

export const LiveBottomWindowsTabs: React.FC<LiveBottomWindowsTabsProps> = ({
  tabs,
  activeTab,
  onSelectTab,
  headerLeft,
  headerRight,
  panelClassName,
  contentClassName,
  onPanelClick,
  onPanelDragOver,
  onPanelDragLeave,
  onPanelDrop,
  children,
  className,
  roundedTop = true,
}) => {
  const accent = TAB_ACCENTS[activeTab];

  return (
    <div className={cn('w-full flex flex-col select-none', className)} data-live-windows-tabs="true">
      {/* Connected Content Panel above the folder tabs */}
      <div
        className={cn(
          'w-full flex flex-col bg-zinc-900 border border-white/10 transition-colors relative z-0',
          roundedTop ? 'rounded-t-2xl' : 'rounded-t-none',
          panelClassName
        )}
        onClick={onPanelClick}
        onDragOver={onPanelDragOver}
        onDragLeave={onPanelDragLeave}
        onDrop={onPanelDrop}
      >
        {(headerLeft || headerRight) && (
          <div className="w-full flex items-center justify-between gap-2 px-3 py-2 border-b border-white/5 min-h-[36px] shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <div className={cn('w-2 h-2 rounded-full shrink-0', accent.dot)} />
              {headerLeft}
            </div>
            {headerRight && <div className="flex items-center gap-2 shrink-0">{headerRight}</div>}
          </div>
        )}

        <div className={cn('w-full', contentClassName)}>{children}</div>
      </div>

      {/* Bottom Attached Windows Folder Tabs (exact inverted Competiciones style) */}
      <div
        role="tablist"
        style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}
        className="grid gap-1 sm:gap-1.5 items-start -mt-px w-full relative z-10"
      >
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          const tabAccent = TAB_ACCENTS[tab.id];

          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              data-live-tab={tab.id}
              onClick={() => onSelectTab(tab.id)}
              className={cn(
                'w-full min-h-[40px] sm:min-h-[44px] flex items-center justify-center gap-1 sm:gap-1.5 px-1.5 sm:px-3 py-2 text-[11px] sm:text-xs font-black rounded-b-xl transition-all cursor-pointer relative',
                isActive ? tabAccent.activeBtn : tabAccent.inactiveBtn
              )}
            >
              {renderTabIcon(
                tab.id,
                cn('w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0', isActive ? tabAccent.activeIcon : tabAccent.inactiveIcon)
              )}
              <span className="truncate">{tab.label}</span>
              <span
                className={cn(
                  'px-1.5 py-0.5 rounded-full text-[9px] font-black tabular-nums shrink-0',
                  isActive ? tabAccent.activeBadge : tabAccent.inactiveBadge
                )}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
