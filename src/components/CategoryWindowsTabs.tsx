import React, { useEffect, useMemo, useState } from 'react';
import { Shield, Trophy } from 'lucide-react';
import { cn } from '../lib/utils';
import { CategoryFilterOption, getNormalizedCategoryKey } from '../types';

export interface CategoryTabItem {
  id: string;
  category: string;
  label: string;
  count: number;
  subTeams?: Array<{ id: string; label: string; count: number }>;
}

interface CategoryWindowsTabsProps {
  tabs: CategoryTabItem[];
  activeFilter: string;
  categoryFilterOptions: CategoryFilterOption[];
  onSelectFilter: (filterId: string) => void;
  tooltipPrefix?: string;
  panelClassName?: string;
  tabsWrapperClassName?: string;
  subTeamsClassName?: string;
  children?: React.ReactNode;
}

const getColsForWidth = (width: number): number => {
  if (width >= 1280) return 6; // xl+
  if (width >= 1024) return 5; // lg
  if (width >= 640) return 4;  // sm / md
  return 3;                    // mobile
};

export const CategoryWindowsTabs: React.FC<CategoryWindowsTabsProps> = ({
  tabs,
  activeFilter,
  categoryFilterOptions,
  onSelectFilter,
  tooltipPrefix = 'Mostrar',
  panelClassName,
  tabsWrapperClassName,
  subTeamsClassName,
  children,
}) => {
  const [colsPerRow, setColsPerRow] = useState<number>(() =>
    typeof window !== 'undefined' ? getColsForWidth(window.innerWidth) : 3
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleResize = () => {
      const next = getColsForWidth(window.innerWidth);
      setColsPerRow((prev) => (prev === next ? prev : next));
    };
    handleResize();
    window.addEventListener('resize', handleResize, { passive: true });
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const visibleTabs = useMemo(() => {
    return tabs
      .filter((tab) => tab.count > 0)
      .map((tab) => {
        if (!tab.subTeams) return tab;
        const nonEmptySubTeams = tab.subTeams.filter((st) => st.count > 0);
        return {
          ...tab,
          subTeams: nonEmptySubTeams.length > 1 ? nonEmptySubTeams : undefined,
        };
      });
  }, [tabs]);

  const rows = useMemo(() => {
    const chunks: CategoryTabItem[][] = [];
    for (let i = 0; i < visibleTabs.length; i += colsPerRow) {
      chunks.push(visibleTabs.slice(i, i + colsPerRow));
    }
    return chunks;
  }, [visibleTabs, colsPerRow]);

  const isTabActive = (tab: CategoryTabItem) => {
    if (tab.id === 'ALL' || tab.category === 'ALL') return activeFilter === tab.id;
    if (activeFilter === tab.id) return true;
    if (activeFilter.startsWith('team:')) {
      return Boolean(
        categoryFilterOptions.find(
          (o) =>
            o.id === activeFilter &&
            getNormalizedCategoryKey(o.category) === getNormalizedCategoryKey(tab.category)
        )
      );
    }
    return false;
  };

  const activeCategoryTab = useMemo(
    () => visibleTabs.find((tab) => tab.id !== 'ALL' && tab.category !== 'ALL' && isTabActive(tab)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [visibleTabs, activeFilter, categoryFilterOptions]
  );

  const hasMultipleRows = rows.length > 1;
  // Width ratio K / (K + 0.5) guarantees even rows (ml-auto) offset by exactly 0.5 tab width vs odd rows (mr-auto)
  const staggeredRowWidthPercent = `${(colsPerRow / (colsPerRow + 0.5)) * 100}%`;
  const singleRowCols = Math.min(Math.max(visibleTabs.length, 1), colsPerRow);

  if (visibleTabs.length === 0) {
    return (
      <div className={cn("bg-zinc-900/90 border border-white/10 rounded-2xl sm:rounded-3xl p-3 sm:p-5 space-y-4 shadow-xl", panelClassName)}>
        {children}
      </div>
    );
  }

  return (
    <div className="w-full">
      {/* Windows-style staggered brick-wall folder tabs */}
      <div className={cn("flex flex-col gap-1 pt-1 pb-0 select-none w-full", tabsWrapperClassName)}>
        {rows.map((rowTabs, rowIdx) => {
          const isOddRow = rowIdx % 2 === 0; // 1st, 3rd, 5th... -> Right; 2nd, 4th, 6th... -> Left
          const gridCols = hasMultipleRows ? colsPerRow : singleRowCols;

          return (
            <div
              key={`cat-tab-row-${rowIdx}`}
              style={{
                width: hasMultipleRows ? staggeredRowWidthPercent : '100%',
                gridTemplateColumns: `repeat(${gridCols}, minmax(0, 1fr))`,
              }}
              className={cn(
                'grid gap-1 sm:gap-1.5 items-end',
                hasMultipleRows ? (isOddRow ? 'ml-auto' : 'mr-auto') : ''
              )}
            >
              {rowTabs.map((tab) => {
                const isAll = tab.id === 'ALL' || tab.category === 'ALL';
                const active = isTabActive(tab);

                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => onSelectFilter(tab.id)}
                    className={cn(
                      'w-full min-h-[40px] sm:min-h-[44px] flex items-center justify-center gap-1 sm:gap-1.5 px-1.5 sm:px-2.5 py-2 text-[11px] sm:text-xs font-black rounded-t-xl transition-all cursor-pointer active:scale-[0.98]',
                      active
                        ? 'bg-zinc-900 text-emerald-300 border-t-2 border-t-emerald-400 border-x border-white/15 shadow-md z-10'
                        : 'bg-zinc-950 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900/70 border-t border-x border-white/5 shadow-sm'
                    )}
                    title={`${tooltipPrefix} ${isAll ? 'Todas las Categorías' : tab.label}`}
                  >
                    {isAll ? (
                      <Trophy
                        className={cn(
                          'w-3.5 h-3.5 shrink-0',
                          active ? 'text-emerald-400' : 'text-zinc-500'
                        )}
                      />
                    ) : (
                      <Shield
                        className={cn(
                          'w-3.5 h-3.5 shrink-0',
                          active ? 'text-emerald-400 fill-emerald-400/20' : 'text-zinc-500'
                        )}
                      />
                    )}
                    <span className="truncate">{tab.label}</span>
                    <span
                      className={cn(
                        'px-1.5 py-0.5 rounded-full text-[9px] font-black tabular-nums shrink-0',
                        active
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : 'bg-zinc-800/90 text-zinc-400'
                      )}
                    >
                      {tab.count}
                    </span>
                  </button>
                );
              })}
            </div>
          );
        })}
      </div>

      {/* Connected Windows panel */}
      <div className={cn("bg-zinc-900/90 border border-white/10 rounded-b-2xl sm:rounded-b-3xl p-3 sm:p-5 space-y-4 shadow-xl", panelClassName)}>
        {/* Sub-teams bar when active category has multiple teams */}
        {activeCategoryTab && activeCategoryTab.subTeams && activeCategoryTab.subTeams.length > 1 && (
          <div className={cn("flex items-center gap-2 overflow-x-auto pb-3 border-b border-white/10 scrollbar-none", subTeamsClassName)}>
            <span className="text-[11px] font-black uppercase text-zinc-500 tracking-wider shrink-0">
              Equipos {activeCategoryTab.label}:
            </span>
            <button
              type="button"
              onClick={() => onSelectFilter(activeCategoryTab.id)}
              className={cn(
                'px-2.5 py-1 rounded-xl text-xs font-black transition-all border shrink-0 cursor-pointer',
                activeFilter === activeCategoryTab.id
                  ? 'bg-amber-500 border-amber-400 text-black shadow-md shadow-amber-500/20'
                  : 'bg-zinc-800/80 border-white/5 text-zinc-400 hover:text-white hover:bg-zinc-700'
              )}
            >
              Todos ({activeCategoryTab.count})
            </button>
            {activeCategoryTab.subTeams.map((st) => {
              const isStActive = activeFilter === st.id;
              return (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => onSelectFilter(st.id)}
                  className={cn(
                    'px-2.5 py-1 rounded-xl text-xs font-black transition-all border shrink-0 flex items-center gap-1.5 cursor-pointer',
                    isStActive
                      ? 'bg-amber-500 border-amber-400 text-black shadow-md shadow-amber-500/20'
                      : 'bg-zinc-800/80 border-white/5 text-zinc-400 hover:text-white hover:bg-zinc-700'
                  )}
                >
                  <span>{st.label}</span>
                  <span
                    className={cn(
                      'text-[10px] px-1 py-0.2 rounded font-bold tabular-nums',
                      isStActive ? 'bg-black/20 text-black' : 'bg-white/10 text-zinc-400'
                    )}
                  >
                    {st.count}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {children}
      </div>
    </div>
  );
};
