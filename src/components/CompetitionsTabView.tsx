import React, { Suspense } from 'react';
import { motion } from 'motion/react';
import {
  Calendar,
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  Plus,
  Shield,
  RefreshCw,
  Trash2,
  Trophy,
  Layers,
  ArrowRight,
  MapPin,
  BarChart3,
  Edit2,
  X,
  FileText,
  Download,
  AlertTriangle,
  Clock,
  Play,
  CheckCircle2,
} from 'lucide-react';
import {
  Competition,
  Match,
  Player,
  Team,
  CategoryFilterOption,
  doesCompetitionMatchCategoryFilter,
  doesTeamMatchCategory,
  extractCompetitionCategory,
  getMatchCategoryBadgeInfo,
  getTeamDisplayName,
  getTeamFullCategoryName,
  getGoogleMapsUrl,
  resolveCompetitionTeam,
} from '../types';
import { cn, formatMatchDate, isMatchDatePassed } from '../lib/utils';
import {
  formatSeasonShort,
  getCompetitionSeason,
  getDefaultCompetitionName,
} from '../lib/seasonUtils';
import { CategoryWindowsTabs } from './CategoryWindowsTabs';
import { MatchStatusWindowsTabs, MatchStatusTabItem } from './MatchStatusWindowsTabs';
import { renderCompetitionTitle } from './CompetitionTitle';
import { lazyWithRetry } from '../lib/lazyWithRetry';

const CompetitionReport = lazyWithRetry(() => import('./CompetitionReport').then(m => ({ default: m.CompetitionReport })));
const CompetitionEditModal = lazyWithRetry(() => import('./CompetitionEditModal').then(m => ({ default: m.CompetitionEditModal })));

const getJornadaNumber = (title: string): number => {
  if (!title) return 9999;
  const match = title.match(/\d+/);
  return match ? parseInt(match[0], 10) : 9999;
};

export interface CompetitionsTabViewProps {
  t: any;
  clubHeaderLogoSrc: string | null | undefined;
  teams: Team[];
  players: Player[];
  competitions: Competition[];
  history: Match[];
  match: Match | null;
  matchesForLists: Match[];
  compByIdMap: Map<string, Competition>;
  matchesByCompIdMap: Map<string, Match[]>;
  teamsTabMeta: { teamMap: Map<string, Team> };
  categoryFilterOptions: CategoryFilterOption[];
  competitionCategoryTabs: Array<{
    id: string;
    category: string;
    label: string;
    count: number;
    subTeams?: Array<{ id: string; label: string; count: number }>;
  }>;
  competitionsSeasonFilter: string;
  setCompetitionsSeasonFilter: React.Dispatch<React.SetStateAction<string>>;
  competitionsSeasonFilterOptions: string[];
  competitionsCategoryFilter: string;
  setCompetitionsCategoryFilter: React.Dispatch<React.SetStateAction<string>>;
  activeCompetitionsPageTab: string;
  setActiveCompetitionsPageTab: React.Dispatch<React.SetStateAction<string>>;
  compTeamFilter: string;
  setCompTeamFilter: React.Dispatch<React.SetStateAction<string>>;
  compMatchStatusTab: 'pending' | 'played' | 'postponed' | 'rest' | 'summary' | 'all';
  setCompMatchStatusTab: React.Dispatch<React.SetStateAction<'pending' | 'played' | 'postponed' | 'rest' | 'summary' | 'all'>>;
  compSortField: 'date' | 'jornada';
  setCompSortField: React.Dispatch<React.SetStateAction<'date' | 'jornada'>>;
  compSortOrder: 'asc' | 'desc';
  setCompSortOrder: React.Dispatch<React.SetStateAction<'asc' | 'desc'>>;
  visibleCompMatchesLimit: number;
  setVisibleCompMatchesLimit: React.Dispatch<React.SetStateAction<number>>;
  editingCompetition: Competition | null;
  setEditingCompetition: React.Dispatch<React.SetStateAction<Competition | null>>;
  setNewCompetitionName: React.Dispatch<React.SetStateAction<string>>;
  setNewCompetitionTeamId: React.Dispatch<React.SetStateAction<string>>;
  setIsClubAuditModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setIsWeekendSummaryModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  isSyncingAllComps: boolean;
  syncingCompId: string | null;
  isDeletingCompetition: boolean;
  handleSyncAllCompetitions: (targetSeason?: unknown) => Promise<void> | void;
  handleSyncCompetitionGroup: (compInput: Competition, syncOptions?: { preserveActiveView?: boolean }) => Promise<void> | void;
  handleDeleteAllCompetitions: () => void;
  handleDeleteMatchWithConfirmation: (matchId: string) => void;
  handleStartCompetitionMatchLive: (compMatch: Match) => void;
  handleManualFinishMatch: (m: Match) => void;
  handleQuickAddRivalTeam: (name: string, category?: string) => Promise<Team>;
  saveCompetition: (...args: any[]) => Promise<any> | any;
  deleteCompetition: (id: string) => Promise<any> | any;
  setSelectedCompetitionForIds: React.Dispatch<React.SetStateAction<Competition | null>>;
  setIsCompetitionIdsModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setSelectedCompetitionForStats: React.Dispatch<React.SetStateAction<Competition | null>>;
  setIsCompetitionStatsModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setSelectedCompetitionForMatch: React.Dispatch<React.SetStateAction<Competition | null>>;
  setEditingCompetitionMatch: React.Dispatch<React.SetStateAction<Match | null>>;
  setIsCompetitionMatchModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setSelectedCompetitionMatchForScore: React.Dispatch<React.SetStateAction<Match | null>>;
  setIsCompetitionScoreModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setSelectedMatchForReport: React.Dispatch<React.SetStateAction<Match | null>>;
  setReportConfig: React.Dispatch<React.SetStateAction<any>>;
  setFcfInitialData: React.Dispatch<React.SetStateAction<any>>;
  setIsFcfRostersModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setIsFcfSearchModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
}

export const CompetitionsTabView: React.FC<CompetitionsTabViewProps> = ({
  t,
  clubHeaderLogoSrc,
  teams,
  players,
  competitions,
  history,
  match,
  matchesForLists,
  compByIdMap,
  matchesByCompIdMap,
  teamsTabMeta,
  categoryFilterOptions,
  competitionCategoryTabs,
  competitionsSeasonFilter,
  setCompetitionsSeasonFilter,
  competitionsSeasonFilterOptions,
  competitionsCategoryFilter,
  setCompetitionsCategoryFilter,
  activeCompetitionsPageTab,
  setActiveCompetitionsPageTab,
  compTeamFilter,
  setCompTeamFilter,
  compMatchStatusTab,
  setCompMatchStatusTab,
  compSortField,
  setCompSortField,
  compSortOrder,
  setCompSortOrder,
  visibleCompMatchesLimit,
  setVisibleCompMatchesLimit,
  editingCompetition,
  setEditingCompetition,
  setNewCompetitionName,
  setNewCompetitionTeamId,
  setIsClubAuditModalOpen,
  setIsWeekendSummaryModalOpen,
  isSyncingAllComps,
  syncingCompId,
  isDeletingCompetition,
  handleSyncAllCompetitions,
  handleSyncCompetitionGroup,
  handleDeleteAllCompetitions,
  handleDeleteMatchWithConfirmation,
  handleStartCompetitionMatchLive,
  handleManualFinishMatch,
  handleQuickAddRivalTeam,
  saveCompetition,
  deleteCompetition,
  setSelectedCompetitionForIds,
  setIsCompetitionIdsModalOpen,
  setSelectedCompetitionForStats,
  setIsCompetitionStatsModalOpen,
  setSelectedCompetitionForMatch,
  setEditingCompetitionMatch,
  setIsCompetitionMatchModalOpen,
  setSelectedCompetitionMatchForScore,
  setIsCompetitionScoreModalOpen,
  setSelectedMatchForReport,
  setReportConfig,
  setFcfInitialData,
  setIsFcfRostersModalOpen,
  setIsFcfSearchModalOpen,
}) => {
  return (
    <motion.div
      key="competitions"
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.95 }}
      className="pt-1 sm:pt-2 space-y-3 sm:space-y-4"
    >
      <header className="flex items-center gap-2.5 sm:gap-4">
        {clubHeaderLogoSrc && (
          <div className="h-[96px] w-[80px] sm:h-[116px] sm:w-[96px] flex items-center justify-center shrink-0">
            <img
              src={clubHeaderLogoSrc}
              alt="Escudo del Club"
              className="h-full w-full object-contain drop-shadow-md"
              referrerPolicy="no-referrer"
            />
          </div>
        )}

        <div className="flex-1 min-w-0 flex flex-col justify-between gap-2 sm:gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <h1 className="text-xl sm:text-3xl font-black text-white tracking-tight leading-none truncate">
              {t('competitions')}
            </h1>

            {/* Season Selector Filter in top-right corner */}
            <div className="relative flex items-center min-w-0 w-36 sm:w-44 shrink-0">
              <div className="absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none text-blue-400 flex items-center">
                <Calendar className="w-3.5 h-3.5" />
              </div>
              <select
                value={competitionsSeasonFilter}
                onChange={(e) => {
                  setCompetitionsSeasonFilter(e.target.value);
                  setActiveCompetitionsPageTab('');
                }}
                aria-label="Filtrar por temporada"
                className="w-full appearance-none bg-zinc-900/90 hover:bg-zinc-800/90 border border-white/10 hover:border-blue-500/50 rounded-xl pl-8 pr-7 py-1.5 text-xs font-bold text-white focus:outline-none focus:ring-2 focus:ring-blue-500/40 transition-all cursor-pointer shadow-sm"
              >
                <option value="ALL" className="bg-zinc-900 text-white py-1.5">
                  Todas las temp.
                </option>
                {competitionsSeasonFilterOptions.filter(s => s !== 'ALL').map((seasonStr, idx) => (
                  <option 
                    key={`COMP_SEASON_FILTER_${seasonStr}_${idx}`} 
                    value={seasonStr}
                    className="bg-zinc-900 text-white py-1.5"
                  >
                    {formatSeasonShort(seasonStr)}
                  </option>
                ))}
              </select>
              <div className="absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none text-zinc-400">
                <ChevronDown className="w-3.5 h-3.5" />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-5 gap-1.5 sm:gap-2 w-full">
            <button 
              onClick={() => {
                const opt = categoryFilterOptions.find(o => o.id === competitionsCategoryFilter);
                const targetCat = opt && opt.id !== 'ALL' ? opt.category : '';
                const initialTeam = competitionsCategoryFilter.startsWith('team:')
                  ? teams.find(t => t.id === competitionsCategoryFilter.replace('team:', ''))
                  : (targetCat ? teams.find(t => !t.isRival && doesTeamMatchCategory(t, targetCat)) : null);

                setEditingCompetition({ id: '', name: '', userId: 'offline', createdAt: Date.now() });
                setNewCompetitionName(targetCat ? `Liga ${targetCat}` : getDefaultCompetitionName(t('defaultLeagueName' as any) || 'Liga'));
                setNewCompetitionTeamId(initialTeam?.id || '');
              }}
              className="h-11 sm:h-12 w-full px-1 xl:px-3 bg-emerald-500 hover:bg-emerald-400 text-black rounded-xl transition-all shadow-lg shadow-emerald-500/20 flex items-center justify-center gap-1.5 text-xs font-black cursor-pointer active:scale-95"
              title={t('newCompetition' as any)}
            >
              <Plus className="w-5 h-5 shrink-0" />
              <span className="hidden xl:inline truncate">{t('newCompetition' as any)}</span>
            </button>
            <button 
              onClick={() => setIsClubAuditModalOpen(true)}
              className="h-11 sm:h-12 w-full px-1 xl:px-3 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-black rounded-xl transition-all shadow-lg shadow-amber-500/25 flex items-center justify-center gap-1.5 text-xs font-black cursor-pointer active:scale-95"
              title="Auditoría oficial de los equipos de mi club y sus ligas FCF"
            >
              <Shield className="w-5 h-5 fill-black shrink-0" />
              <span className="hidden xl:inline truncate">Auditoría Mi Club</span>
            </button>
            <button 
              onClick={() => setIsWeekendSummaryModalOpen(true)}
              className="h-11 sm:h-12 w-full px-1 xl:px-3 bg-zinc-900 hover:bg-zinc-800 text-emerald-400 hover:text-emerald-300 border border-emerald-500/25 rounded-xl transition-all shadow-lg flex items-center justify-center gap-1.5 text-xs font-black cursor-pointer active:scale-95"
              title="Resumen de la jornada del club por fin de semana"
            >
              <Calendar className="w-5 h-5 shrink-0" />
              <span className="hidden xl:inline truncate">Resumen Jornada</span>
            </button>
            <button 
              onClick={handleSyncAllCompetitions}
              disabled={isSyncingAllComps}
              className="h-11 sm:h-12 w-full px-1 xl:px-3 bg-blue-600 hover:bg-blue-500 text-white rounded-xl transition-all shadow-lg shadow-blue-500/25 flex items-center justify-center gap-1.5 text-xs font-black cursor-pointer active:scale-95 disabled:opacity-50"
              title="Actualizar todas las competiciones vinculadas a FCF"
            >
              <RefreshCw className={cn("w-5 h-5 shrink-0", isSyncingAllComps && "animate-spin")} />
              <span className="hidden xl:inline truncate">{isSyncingAllComps ? 'Actualizando...' : 'Actualizar Todas'}</span>
            </button>
            <button 
              onClick={handleDeleteAllCompetitions}
              className="h-11 sm:h-12 w-full px-1 xl:px-3 bg-zinc-800 hover:bg-red-500/20 text-zinc-400 hover:text-red-400 border border-white/5 hover:border-red-500/30 rounded-xl transition-all shadow-lg flex items-center justify-center gap-1.5 text-xs font-bold cursor-pointer active:scale-95"
              title={t('deleteAllCompetitions' as any)}
            >
              <Trash2 className="w-5 h-5 text-red-400 shrink-0" />
              <span className="hidden xl:inline truncate">{t('deleteAllCompetitions' as any)}</span>
            </button>
          </div>
        </div>
      </header>

      {competitions.length > 0 && (
        <CategoryWindowsTabs
          tabs={competitionCategoryTabs}
          activeFilter={competitionsCategoryFilter}
          categoryFilterOptions={categoryFilterOptions}
          onSelectFilter={(id) => {
            setCompetitionsCategoryFilter(id);
            setActiveCompetitionsPageTab('');
          }}
          tooltipPrefix="Mostrar ligas de"
        >
          <div className="space-y-4 sm:space-y-5">
          {(() => {
            const allMatches = matchesForLists;
            if (!activeCompetitionsPageTab) {
              const uniqueCompsList = Array.from(compByIdMap.values());
              const filteredComps = uniqueCompsList.filter(comp => {
                const matchesCategory = doesCompetitionMatchCategoryFilter(comp, competitionsCategoryFilter, categoryFilterOptions, teams, allMatches);
                const matchesSeason = competitionsSeasonFilter === 'ALL' || getCompetitionSeason(comp, teams, allMatches) === competitionsSeasonFilter;
                return matchesCategory && matchesSeason;
              });

              if (filteredComps.length === 0) {
                return (
                  <div className="text-center py-12 bg-zinc-900/50 border border-white/5 rounded-3xl p-6">
                    <Trophy className="w-10 h-10 text-zinc-600 mx-auto mb-3" />
                    <p className="text-zinc-400 font-bold text-sm">No hay competiciones para este filtro</p>
                    <button
                      onClick={() => {
                        setCompetitionsCategoryFilter('ALL');
                        setCompetitionsSeasonFilter('ALL');
                      }}
                      className="mt-3 text-xs font-black text-emerald-400 hover:underline cursor-pointer"
                    >
                      Restablecer filtros
                    </button>
                  </div>
                );
              }

              return (
                <div className="space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-2 border-b border-white/5">
                    <div>
                      <h2 className="text-base sm:text-xl font-black text-white flex items-center gap-2 flex-wrap">
                        <span>Fichas de Competiciones</span>
                        <span className="text-xs font-bold text-emerald-400 px-2.5 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/20">
                          {(() => {
                            if (competitionsCategoryFilter === 'ALL') return 'Todas las Categorías';
                            const opt = categoryFilterOptions.find(o => o.id === competitionsCategoryFilter);
                            return opt?.label || competitionsCategoryFilter.replace(/^cat:/, '');
                          })()}
                        </span>
                      </h2>
                      <p className="text-xs text-zinc-400 mt-1">
                        Pulsa sobre una ficha de liga para abrir sus jornadas, actas oficiales y clasificaciones.
                      </p>
                    </div>
                    <span className="text-xs font-black text-zinc-400 bg-zinc-900 border border-white/10 px-3 py-1.5 rounded-xl shrink-0 self-start sm:self-auto">
                      {filteredComps.length} {filteredComps.length === 1 ? 'liga disponible' : 'ligas disponibles'}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {filteredComps.map(c => {
                      const cMatches = matchesByCompIdMap.get(c.id) || [];
                      const compTeam = resolveCompetitionTeam(c, teams, allMatches);
                      const detectedCat = compTeam 
                        ? (compTeam.category || getTeamFullCategoryName(compTeam))
                        : extractCompetitionCategory(c, teams);
                      const compSeason = getCompetitionSeason(c, teams, allMatches);
                      const playedCount = cMatches.filter(m => m.status === 'FINISHED' || (m.scoreA !== undefined && m.scoreB !== undefined && m.scoreA !== null && m.scoreB !== null)).length;

                      return (
                        <button
                          key={c.id}
                          onClick={() => setActiveCompetitionsPageTab(c.id)}
                          className="bg-zinc-900 border border-white/10 hover:border-emerald-500/50 rounded-3xl p-5 sm:p-6 hover:bg-zinc-800 transition-all text-left group flex flex-col justify-between shadow-lg hover:shadow-emerald-500/10 active:scale-[0.99] cursor-pointer"
                        >
                          <div>
                            <div className="flex items-start gap-3.5 mb-3">
                              <div className="w-12 h-12 bg-emerald-500/10 border border-emerald-500/20 rounded-2xl flex items-center justify-center text-emerald-400 group-hover:scale-105 transition-transform shrink-0">
                                {compTeam?.logoUrl ? (
                                  <img src={compTeam.logoUrl} alt={compTeam.name} className="w-8 h-8 object-contain drop-shadow" />
                                ) : (
                                  <Trophy className="w-6 h-6 text-emerald-400" />
                                )}
                              </div>
                              <div className="min-w-0 flex-1">
                                <h3 className="text-base sm:text-lg font-black text-white line-clamp-2 leading-snug group-hover:text-emerald-300 transition-colors break-words">
                                  {c.name}
                                </h3>
                                <div className="flex items-center gap-2 mt-1 text-xs text-zinc-400 flex-wrap">
                                  <span className="font-bold">{cMatches.length} {t('matches')}</span>
                                  {cMatches.length > 0 && (
                                    <>
                                      <span className="text-zinc-600">•</span>
                                      <span className="text-emerald-400 font-bold">{playedCount} jugados</span>
                                      <span className="text-zinc-600">•</span>
                                      <span className="text-zinc-500">{cMatches.length - playedCount} pendientes</span>
                                    </>
                                  )}
                                </div>
                              </div>
                            </div>

                            <div className="flex flex-wrap gap-1.5 mt-2">
                              {c.division && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-blue-500/10 border border-blue-500/20 text-blue-400 font-bold text-[10px]">
                                  <Layers className="w-2.5 h-2.5 text-blue-400 shrink-0" />
                                  <span>{c.division}</span>
                                </span>
                              )}
                              {compSeason && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-blue-500/10 border border-blue-500/20 text-blue-400 font-bold text-[10px]">
                                  <Calendar className="w-2.5 h-2.5 text-blue-400 shrink-0" />
                                  <span className="font-black uppercase tracking-tight">{compSeason}</span>
                                </span>
                              )}
                              {detectedCat && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 font-bold text-[10px]">
                                  <Shield className="w-2.5 h-2.5 text-emerald-400 shrink-0" />
                                  <span className="font-black uppercase tracking-tight">{detectedCat}</span>
                                  {compTeam?.letter && (
                                    <span className="px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40 text-[9px] font-black uppercase">
                                      {compTeam.letter.toUpperCase()}
                                    </span>
                                  )}
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center justify-between pt-3 mt-4 border-t border-white/5 text-xs font-black text-zinc-400 group-hover:text-emerald-400 transition-colors">
                            <span>Abrir ficha y jornadas</span>
                            <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform text-emerald-400" />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            }
            const comp = compByIdMap.get(activeCompetitionsPageTab) || competitions.find(c => c.id === activeCompetitionsPageTab);
            if (!comp) return null;
            const compMatches = matchesByCompIdMap.get(comp.id) || [];
            const normCompTeamName = (value?: string | null) =>
              String(value || '')
                .trim()
                .toLowerCase()
                .normalize('NFD')
                .replace(/[\u0300-\u036f]/g, '')
                .replace(/["'«»]/g, '')
                .replace(/\s+/g, ' ');
            const compTeamOptionMap = new Map<string, {
              key: string;
              label: string;
              isMyClub: boolean;
              teamIds: Set<string>;
              normNames: Set<string>;
            }>();
            const registerCompTeamOption = (
              sideId?: string,
              sideTeam?: Team,
              sideName?: string
            ) => {
              const displayLabel = sideTeam
                ? (getTeamDisplayName(sideTeam) || sideTeam.name || sideName || '').trim()
                : (sideName || '').trim();
              if (!displayLabel) return;
              const normDisplay = normCompTeamName(displayLabel);
              if (!normDisplay || normDisplay === 'descansa' || normDisplay === 'rest' || normDisplay === 'bye') return;
              const canonicalSource = (sideTeam?.name || displayLabel).trim();
              const key = normCompTeamName(canonicalSource) || (sideId ? `id:${sideId}` : normDisplay);
              if (!key) return;
              const sideIsMyClub = Boolean(sideTeam && (!sideTeam.isRival || sideTeam.id === comp.teamId));
              let existing = compTeamOptionMap.get(key);
              if (!existing) {
                existing = {
                  key,
                  label: displayLabel,
                  isMyClub: sideIsMyClub,
                  teamIds: new Set<string>(),
                  normNames: new Set<string>(),
                };
                compTeamOptionMap.set(key, existing);
              } else if (sideIsMyClub && !existing.isMyClub) {
                existing.isMyClub = true;
                existing.label = displayLabel;
              }
              if (sideId) existing.teamIds.add(sideId);
              if (normDisplay) existing.normNames.add(normDisplay);
              const normRawTeamName = normCompTeamName(sideTeam?.name);
              if (normRawTeamName) existing.normNames.add(normRawTeamName);
              const normSideName = normCompTeamName(sideName);
              if (normSideName) existing.normNames.add(normSideName);
            };
            for (const m of compMatches) {
              const isRest = Boolean(m.isRestDay || m.status === 'REST');
              const tA = m.teamAId ? teamsTabMeta.teamMap.get(m.teamAId) : undefined;
              registerCompTeamOption(m.teamAId, tA, m.teamAName);
              if (!isRest) {
                const tB = m.teamBId ? teamsTabMeta.teamMap.get(m.teamBId) : undefined;
                registerCompTeamOption(m.teamBId, tB, m.teamBName);
              }
            }
            const compTeamFilterOptions = Array.from(compTeamOptionMap.values()).sort((a, b) => {
              if (a.isMyClub !== b.isMyClub) return a.isMyClub ? -1 : 1;
              return a.label.localeCompare(b.label, 'es', { sensitivity: 'base' });
            });
            const selectedCompTeamOption = compTeamFilter !== 'ALL'
              ? compTeamFilterOptions.find(opt => opt.key === compTeamFilter)
              : undefined;
            const effectiveCompTeamFilter = selectedCompTeamOption ? selectedCompTeamOption.key : 'ALL';
            const teamFilteredCompMatches = selectedCompTeamOption
              ? compMatches.filter(m => {
                  const isRest = Boolean(m.isRestDay || m.status === 'REST');
                  const tA = m.teamAId ? teamsTabMeta.teamMap.get(m.teamAId) : undefined;
                  const matchesA = Boolean(
                    (m.teamAId && selectedCompTeamOption.teamIds.has(m.teamAId)) ||
                    (m.teamAName && selectedCompTeamOption.normNames.has(normCompTeamName(m.teamAName))) ||
                    (tA && (
                      selectedCompTeamOption.normNames.has(normCompTeamName(tA.name)) ||
                      selectedCompTeamOption.normNames.has(normCompTeamName(getTeamDisplayName(tA)))
                    ))
                  );
                  if (matchesA) return true;
                  if (isRest) return false;
                  const tB = m.teamBId ? teamsTabMeta.teamMap.get(m.teamBId) : undefined;
                  return Boolean(
                    (m.teamBId && selectedCompTeamOption.teamIds.has(m.teamBId)) ||
                    (m.teamBName && selectedCompTeamOption.normNames.has(normCompTeamName(m.teamBName))) ||
                    (tB && (
                      selectedCompTeamOption.normNames.has(normCompTeamName(tB.name)) ||
                      selectedCompTeamOption.normNames.has(normCompTeamName(getTeamDisplayName(tB)))
                    ))
                  );
                })
              : compMatches;
            const postponedMatches = teamFilteredCompMatches.filter(m => {
              return Boolean(m.isPostponed || m.status === 'POSTPONED');
            });
            const pendingMatches = teamFilteredCompMatches.filter(m => {
              const isRest = Boolean(m.isRestDay || m.status === 'REST');
              const isPostponed = Boolean(m.isPostponed || m.status === 'POSTPONED');
              if (isRest || isPostponed) return false;
              const hasScores = m.scoreA !== undefined && m.scoreB !== undefined && m.scoreA !== null && m.scoreB !== null;
              return m.status !== 'FINISHED' && !hasScores;
            });
            const playedMatches = teamFilteredCompMatches.filter(m => {
              const isRest = Boolean(m.isRestDay || m.status === 'REST');
              const isPostponed = Boolean(m.isPostponed || m.status === 'POSTPONED');
              if (isRest || isPostponed) return false;
              const hasScores = m.scoreA !== undefined && m.scoreB !== undefined && m.scoreA !== null && m.scoreB !== null;
              return m.status === 'FINISHED' || hasScores;
            });
            const restMatches = teamFilteredCompMatches.filter(m => {
              return Boolean(m.isRestDay || m.status === 'REST');
            });
            const compStatusTabs: MatchStatusTabItem[] = [
              { id: 'pending', label: 'Pendientes', count: pendingMatches.length },
              { id: 'played', label: 'Disputados', count: playedMatches.length },
              { id: 'postponed', label: 'Aplazados', count: postponedMatches.length },
              { id: 'rest', label: 'Descanso', count: restMatches.length },
              { id: 'summary', label: 'Resumen', count: teamFilteredCompMatches.length, hideCount: true },
            ];
            const visibleCompStatusTabs = compStatusTabs.filter(t => t.count > 0);
            const effectiveCompMatchStatusTab = visibleCompStatusTabs.some(t => t.id === compMatchStatusTab)
              ? compMatchStatusTab
              : (visibleCompStatusTabs[0]?.id ?? compMatchStatusTab);
            const displayedCompMatches = effectiveCompMatchStatusTab === 'pending'
              ? pendingMatches
              : effectiveCompMatchStatusTab === 'played'
                ? playedMatches
                : effectiveCompMatchStatusTab === 'postponed'
                  ? postponedMatches
                  : effectiveCompMatchStatusTab === 'rest'
                    ? restMatches
                    : teamFilteredCompMatches;
            return (
              <>
                {/* Navigation bar to return to leagues cards or switch between same-category leagues */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-white/10">
                  <button
                    onClick={() => setActiveCompetitionsPageTab('')}
                    className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-zinc-800/90 hover:bg-emerald-500/20 text-zinc-300 hover:text-emerald-400 border border-white/10 hover:border-emerald-500/40 text-xs font-bold transition-all active:scale-95 cursor-pointer shadow-sm group w-fit"
                    title="Volver a las fichas de ligas de esta categoría"
                  >
                    <ChevronLeft className="w-4 h-4 text-emerald-400 group-hover:-translate-x-0.5 transition-transform" />
                    <span>Volver a las fichas de ligas</span>
                  </button>

                  {(() => {
                    const sameCategoryComps = (Array.isArray(competitions) ? competitions : []).filter(otherC => {
                      if (otherC.id === comp.id) return false;
                      const matchesCategory = doesCompetitionMatchCategoryFilter(otherC, competitionsCategoryFilter, categoryFilterOptions, teams, allMatches);
                      const matchesSeason = competitionsSeasonFilter === 'ALL' || getCompetitionSeason(otherC, teams, allMatches) === competitionsSeasonFilter;
                      return matchesCategory && matchesSeason;
                    });

                    if (sameCategoryComps.length === 0) return null;

                    return (
                      <div className="flex items-center gap-1.5 overflow-x-auto py-1 max-w-full">
                        <span className="text-[11px] font-bold text-zinc-500 uppercase tracking-wider shrink-0 hidden md:inline">Otras ligas:</span>
                        {sameCategoryComps.map(otherC => (
                          <button
                            key={otherC.id}
                            onClick={() => setActiveCompetitionsPageTab(otherC.id)}
                            className="px-2.5 py-1 rounded-lg text-xs font-bold bg-zinc-800/60 hover:bg-zinc-700 text-zinc-300 hover:text-white border border-white/5 truncate max-w-[180px] shrink-0 transition-all cursor-pointer"
                            title={otherC.name}
                          >
                            {otherC.name}
                          </button>
                        ))}
                      </div>
                    );
                  })()}
                </div>

                <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center border-b border-white/5 pb-4 gap-4">
                  <div className="flex-1 w-full">
                    <div className="flex flex-col gap-2">
                      <h2 className="text-base sm:text-2xl font-black text-white leading-snug break-words w-full sm:w-auto">
                        {renderCompetitionTitle(comp.name)}
                      </h2>

                      {/* Etiquetas de cabecera ordenadas de izquierda a derecha: Temporada (sin texto), división, fase y botón IDs */}
                      <div className="flex flex-wrap items-center gap-2">
                        {(() => {
                          const compSeason = getCompetitionSeason(comp, teams, compMatches);
                          if (!compSeason) return null;
                          return (
                            <span 
                              className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg bg-blue-500/10 border border-blue-500/20 text-blue-400 font-bold text-xs" 
                              title="Temporada"
                            >
                              <Calendar className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                              <span className="font-black uppercase tracking-tight">{compSeason}</span>
                            </span>
                          );
                        })()}

                        {comp.division && (
                          <span 
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-blue-500/10 border border-blue-500/20 text-blue-400 font-bold text-xs" 
                            title="División Territorial (Zona física donde se juega)"
                          >
                            <MapPin className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                            <span>{comp.division}</span>
                          </span>
                        )}

                        {comp.stage && (
                          <span 
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-300 font-bold text-xs" 
                            title="Fase de la competición"
                          >
                            <Layers className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                            <span>{comp.stage}</span>
                          </span>
                        )}

                        {/* Botón IDs situado junto a las etiquetas */}
                        <button 
                          type="button"
                          onClick={() => {
                            setSelectedCompetitionForIds(comp);
                            setIsCompetitionIdsModalOpen(true);
                          }}
                          className="inline-flex items-center justify-center gap-1 px-2.5 py-1 bg-zinc-900 hover:bg-zinc-800 text-amber-300 hover:text-amber-200 border border-amber-500/30 hover:border-amber-400/60 rounded-lg text-[10px] font-black transition-all shadow-sm active:scale-95 cursor-pointer group"
                          title="Consultar Identificadores"
                        >
                          IDs
                        </button>
                      </div>

                      {/* Debajo centrado a la pantalla visible: Categoría + Letra x2 más grande */}
                      <div className="flex justify-center w-full my-2.5">
                        {(() => {
                          const compTeam = resolveCompetitionTeam(comp, teams, compMatches);
                          const detectedCat = compTeam
                            ? (compTeam.category || getTeamFullCategoryName(compTeam))
                            : extractCompetitionCategory(comp, teams);
                          if (!detectedCat) return null;
                          return (
                            <span className="inline-flex items-center gap-2.5 px-4 py-2 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 font-black text-sm sm:text-base shadow-sm">
                              <Shield className="w-5 h-5 text-emerald-400 shrink-0" />
                              <span className="font-black uppercase tracking-tight text-sm sm:text-base">
                                {detectedCat}
                              </span>
                              {compTeam?.letter && (
                                <span className="px-2 py-0.5 rounded-lg bg-amber-500/25 text-amber-200 border border-amber-500/50 text-xs sm:text-sm font-black uppercase">
                                  {compTeam.letter.toUpperCase()}
                                </span>
                              )}
                            </span>
                          );
                        })()}
                      </div>
                    </div>
                  </div>

                  {/* Contenedor de botones de acción rápida (Stats, Sync, Edit) */}
                  <div className="grid grid-cols-3 gap-2 shrink-0 w-full sm:w-auto">
                    <button 
                      onClick={() => {
                        setSelectedCompetitionForStats(comp);
                        setIsCompetitionStatsModalOpen(true);
                      }}
                      className="col-span-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 bg-emerald-500 hover:bg-emerald-400 text-black font-black text-[11px] rounded-xl shadow-lg shadow-emerald-500/20 active:scale-95 transition-all cursor-pointer"
                      title="Ver Clasificación, Estadísticas y Probabilidades"
                    >
                      <BarChart3 className="w-3.5 h-3.5 text-black shrink-0" />
                      <span>Stats</span>
                    </button>

                    <button 
                      onClick={() => handleSyncCompetitionGroup(comp)}
                      disabled={syncingCompId === comp.id}
                      className="col-span-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 bg-blue-500 hover:bg-blue-400 text-white font-black text-[11px] rounded-xl shadow-lg shadow-blue-500/20 active:scale-95 transition-all cursor-pointer disabled:opacity-50"
                      title="Actualizar datos del grupo FCF"
                    >
                      <RefreshCw className={cn("w-3.5 h-3.5 shrink-0", syncingCompId === comp.id && "animate-spin")} />
                      <span>Sync</span>
                    </button>

                    <button 
                      onClick={() => {
                        setEditingCompetition(comp);
                        setNewCompetitionName(comp.name);
                        setNewCompetitionTeamId(comp.teamId || '');
                      }}
                      className="col-span-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 hover:text-white font-black text-[11px] rounded-xl border border-white/5 active:scale-95 transition-all cursor-pointer"
                      title="Editar competición"
                    >
                      <Edit2 className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                      <span>Edit</span>
                    </button>
                  </div>
                </div>
                  
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5 w-full">
                  {/* Selector desplegable para filtrar partidos por equipo */}
                  <div className="flex items-center gap-2 w-full md:w-auto md:min-w-[260px] md:max-w-sm">
                    <div className="relative flex items-center flex-1 min-w-0">
                      <div className="absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none text-emerald-400 flex items-center">
                        <Shield className="w-3.5 h-3.5" />
                      </div>
                      <select
                        value={effectiveCompTeamFilter}
                        onChange={(e) => {
                          const nextVal = e.target.value;
                          setCompTeamFilter(nextVal);
                          if (nextVal !== 'ALL' && compMatchStatusTab === 'summary') {
                            setCompMatchStatusTab('pending');
                            localStorage.setItem('comp_match_status_tab', 'pending');
                          }
                        }}
                        aria-label="Filtrar partidos por equipo"
                        className={cn(
                          "w-full appearance-none bg-zinc-900/90 hover:bg-zinc-800/90 border rounded-xl pl-8 pr-7 py-2 text-xs font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500/40 transition-all cursor-pointer shadow-sm truncate",
                          effectiveCompTeamFilter !== 'ALL'
                            ? "border-emerald-500/50 bg-emerald-950/25 text-emerald-200"
                            : "border-white/10 hover:border-emerald-500/40 text-white"
                        )}
                      >
                        <option value="ALL" className="bg-zinc-900 text-white">
                          Todos los equipos ({compTeamFilterOptions.length})
                        </option>
                        {compTeamFilterOptions.map((opt) => (
                          <option
                            key={opt.key}
                            value={opt.key}
                            className="bg-zinc-900 text-white"
                          >
                            {opt.isMyClub ? `★ ${opt.label}` : opt.label}
                          </option>
                        ))}
                      </select>
                      <div className="absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none text-zinc-400">
                        <ChevronDown className="w-3.5 h-3.5" />
                      </div>
                    </div>
                    {effectiveCompTeamFilter !== 'ALL' && (
                      <button
                        type="button"
                        onClick={() => setCompTeamFilter('ALL')}
                        className="px-2.5 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-white/10 text-zinc-400 hover:text-white transition-all cursor-pointer shrink-0"
                        title="Mostrar todos los equipos"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center items-stretch gap-2 shrink-0 w-full md:w-auto justify-end">
                    {/* Botón Añadir Partido */}
                    <button
                      onClick={() => {
                        setSelectedCompetitionForMatch(comp);
                        setEditingCompetitionMatch(null);
                        setIsCompetitionMatchModalOpen(true);
                      }}
                      className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-black font-black text-xs rounded-xl shadow-lg shadow-emerald-500/20 transition-all active:scale-95 w-full sm:w-auto justify-center cursor-pointer uppercase tracking-tight"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Añadir Partido</span>
                    </button>

                    {/* Bloque de Ordenación de la competición */}
                    <div className="flex items-center gap-1 bg-zinc-900/80 p-1 rounded-xl border border-white/5 shadow-inner w-full sm:w-auto justify-between sm:justify-start">
                      <span className="text-[10px] font-black text-zinc-500 uppercase tracking-wider px-1.5">Ordenar por:</span>
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => {
                            setCompSortField('date');
                            localStorage.setItem('comp_sort_field', 'date');
                          }}
                          className={cn(
                            "px-2.5 py-0.5 rounded-lg text-[10px] font-extrabold transition-all border cursor-pointer",
                            compSortField === 'date'
                              ? "bg-emerald-500 text-black border-emerald-400 shadow-sm"
                              : "bg-transparent border-transparent text-zinc-400 hover:text-white"
                          )}
                        >
                          Fecha
                        </button>
                        <button
                          onClick={() => {
                            setCompSortField('jornada');
                            localStorage.setItem('comp_sort_field', 'jornada');
                          }}
                          className={cn(
                            "px-2.5 py-0.5 rounded-lg text-[10px] font-extrabold transition-all border cursor-pointer",
                            compSortField === 'jornada'
                              ? "bg-emerald-500 text-black border-emerald-400 shadow-sm"
                              : "bg-transparent border-transparent text-zinc-400 hover:text-white"
                          )}
                        >
                          Jornada
                        </button>
                        <span className="h-3 w-[1px] bg-white/10 mx-0.5"></span>
                        <button
                          onClick={() => {
                            const next = compSortOrder === 'asc' ? 'desc' : 'asc';
                            setCompSortOrder(next);
                            localStorage.setItem('comp_sort_order', next);
                          }}
                          className="px-2 py-0.5 rounded-lg bg-zinc-950 border border-white/10 hover:bg-zinc-800 text-zinc-300 hover:text-white transition-all text-[10px] font-black flex items-center gap-1 cursor-pointer"
                          title={compSortOrder === 'asc' ? "Invertir Orden (Descendente)" : "Invertir Orden (Ascendente)"}
                        >
                          <span>{compSortOrder === 'asc' ? "Asc" : "Desc"}</span>
                          {compSortOrder === 'asc' ? (
                            <ChevronUp size={12} className="text-emerald-400 shrink-0" />
                          ) : (
                            <ChevronDown size={12} className="text-emerald-400 shrink-0" />
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                <MatchStatusWindowsTabs
                  tabs={compStatusTabs}
                  activeTab={effectiveCompMatchStatusTab}
                  onSelectTab={(tabId) => {
                    setCompMatchStatusTab(tabId);
                    localStorage.setItem('comp_match_status_tab', tabId);
                  }}
                />

                {effectiveCompMatchStatusTab === 'summary' ? (
                  <div className="pt-2 bg-zinc-900/60 rounded-b-2xl p-3 sm:p-4 border border-t-0 border-white/10 space-y-3">
                    <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/5 flex-wrap">
                      <div className="flex items-center gap-2">
                        <FileText className="w-4 h-4 text-sky-400" />
                        <span className="text-xs sm:text-sm font-black uppercase tracking-wider text-white">Acta y Resumen por Jornada</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setReportConfig({ type: 'competition_jornada', compId: comp.id })}
                        className="px-3 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-black text-xs flex items-center gap-1.5 shadow-md transition-all active:scale-95 cursor-pointer"
                        title="Abrir vista previa imprimible y descargar PDF"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Exportar / Imprimir PDF</span>
                      </button>
                    </div>
                    <div className="bg-white rounded-2xl p-3 sm:p-4 shadow-xl border border-zinc-200">
                      <Suspense fallback={<div className="py-10 text-center text-zinc-500 text-xs font-bold">Cargando informe...</div>}>
                        <CompetitionReport comp={comp} teams={teams} matches={match ? [...history, match] : history} players={players} />
                      </Suspense>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2 pt-2">
                  {displayedCompMatches.length > 0 ? (() => {
                    const sortedCompMatches = [...displayedCompMatches]
                      .sort((a, b) => {
                        let comparison = 0;
                        const resolveMatchJornada = (matchItem: Match) =>
                          (matchItem.jornada && Number(matchItem.jornada) > 0)
                            ? Number(matchItem.jornada)
                            : getJornadaNumber(matchItem.eventTitle || '');
                        if (compSortField === 'jornada') {
                          const numA = resolveMatchJornada(a);
                          const numB = resolveMatchJornada(b);
                          if (numA !== numB) {
                            comparison = numA - numB;
                          } else {
                            comparison = new Date(a.date || 0).getTime() - new Date(b.date || 0).getTime();
                          }
                        } else {
                          comparison = new Date(a.date || 0).getTime() - new Date(b.date || 0).getTime();
                          if (comparison === 0) {
                            comparison = resolveMatchJornada(a) - resolveMatchJornada(b);
                          }
                        }
                        return compSortOrder === 'asc' ? comparison : -comparison;
                      });
                    const visibleCompMatches = sortedCompMatches.slice(0, visibleCompMatchesLimit);
                    return (
                    <>
                    {visibleCompMatches.map(m => {
                        const isRest = Boolean(m.isRestDay || m.status === 'REST');
                        const isPostponed = Boolean(m.isPostponed || m.status === 'POSTPONED');
                        const hasScores = m.scoreA !== undefined && m.scoreB !== undefined && m.scoreA !== null && m.scoreB !== null;
                        const isFinished = !isRest && !isPostponed && (m.status === 'FINISHED' || hasScores);
                        const isPending = !isRest && !isPostponed && !isFinished;
                        const isPastDue = isPending && isMatchDatePassed(m.date, m.time);
                        const teamA = teamsTabMeta.teamMap.get(m.teamAId);
                        const teamB = teamsTabMeta.teamMap.get(m.teamBId);

                        if (isRest) {
                          return (
                            <div key={m.id} className="flex flex-col p-3.5 sm:p-4 bg-amber-950/10 hover:bg-amber-950/15 rounded-2xl border border-amber-500/20 gap-3 transition-all group shadow-md w-full relative">
                              <div className="flex items-center justify-between gap-3 md:gap-4 w-full">
                                
                                {/* Left Column: The resting team (No other team is shown!) */}
                                <div className="flex flex-col items-center justify-start text-center flex-1 min-w-0">
                                  <div className="shrink-0 mb-1">
                                    {teamA?.logoUrl ? (
                                      <img 
                                        src={teamA.logoUrl} 
                                        alt={teamA.name} 
                                        className="w-12 h-12 md:w-16 md:h-16 rounded-2xl object-contain bg-zinc-900 p-1 border border-amber-500/30 shadow-sm shrink-0" 
                                        referrerPolicy="no-referrer" 
                                      />
                                    ) : (
                                      <div className="w-12 h-12 md:w-16 md:h-16 rounded-2xl bg-zinc-900 border border-amber-500/30 flex items-center justify-center font-black text-sm md:text-base text-amber-400 shadow-sm shrink-0">
                                        {teamA ? teamA.name.substring(0, 2).toUpperCase() : 'EQP'}
                                      </div>
                                    )}
                                  </div>
                                  <span className="font-bold text-white text-[11px] md:text-xs leading-tight text-center break-words max-w-full" title={getTeamDisplayName(teamA) || t('local')}>
                                    {getTeamDisplayName(teamA) || t('local')}
                                  </span>
                                  <span className="text-[8px] md:text-[9px] text-amber-400/80 uppercase font-black tracking-tight mt-0.5">
                                    Descansa
                                  </span>
                                </div>
 
                                {/* Center Column: Rest themed status */}
                                <div className="flex flex-col items-center gap-1 shrink-0 px-2 flex-1">
                                  <div className="px-3.5 py-1.5 rounded-xl font-black text-[10px] md:text-xs bg-amber-500/10 border border-amber-500/30 text-amber-400 flex items-center justify-center shadow-sm">
                                    <span>JORNADA DE DESCANSO</span>
                                  </div>
                                  {m.eventTitle && (
                                    <span className="text-[9px] md:text-[10px] font-black uppercase text-zinc-500 tracking-wider">
                                      {m.eventTitle}
                                    </span>
                                  )}
                                </div>
 
                                {/* Right Column: Actions & Date to balance the layout perfectly */}
                                <div className="flex flex-col items-end justify-between flex-1 gap-2 text-right min-w-0 h-full">
                                  <div className="flex items-center gap-1 font-mono text-[9px] md:text-[10px] text-zinc-400">
                                    <Calendar className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
                                    <span>{m.date ? formatMatchDate(m.date) : 'Sin fecha'}</span>
                                  </div>
                                  <div className="flex items-center gap-1.5">
                                    <button
                                      onClick={() => {
                                        setEditingCompetitionMatch(m);
                                        setIsCompetitionMatchModalOpen(true);
                                      }}
                                      className="p-1.5 hover:bg-white/10 rounded-xl text-zinc-400 hover:text-white transition-colors"
                                      title="Editar jornada"
                                    >
                                      <Edit2 className="w-3.5 h-3.5" />
                           <span>Editar</span>
                                    </button>
                                    <button
                                      onClick={() => handleDeleteMatchWithConfirmation(m.id)}
                                      className="p-1.5 hover:bg-red-500/15 rounded-xl text-zinc-400 hover:text-red-400 transition-colors"
                                      title="Eliminar jornada"
                                    >
                                      <Trash2 className="w-4 h-4" />
                                    </button>
                                  </div>
                                </div>
 
                              </div>
                            </div>
                          );
                        }

                        return (
                          <div key={m.id} className="flex flex-col p-3 md:p-3.5 bg-zinc-950/70 hover:bg-zinc-900/90 rounded-2xl border border-white/10 hover:border-emerald-500/30 gap-2.5 transition-all group shadow-md w-full">
                          <div className="flex items-center justify-between gap-2.5 md:gap-4 w-full">
                            {/* Left Band: Team A Shield (Top) + Name (Below, non-truncated) */}
                            <div className="flex flex-col items-center justify-start text-center flex-1 min-w-0">
                              <div className="w-16 h-16 sm:w-20 sm:h-20 flex items-center justify-center shrink-0 mb-1.5">
                                {teamA?.logoUrl ? (
                                  <img 
                                    src={teamA.logoUrl} 
                                    alt={teamA.name} 
                                    className="w-full h-full object-contain drop-shadow-md" 
                                    referrerPolicy="no-referrer" 
                                  />
                                ) : (
                                  <div className="w-full h-full rounded-2xl bg-zinc-800 flex items-center justify-center font-black text-base md:text-lg text-emerald-400 shadow-sm">
                                    {teamA ? teamA.name.substring(0, 2).toUpperCase() : 'LOC'}
                                  </div>
                                )}
                              </div>
                              <span className="font-bold text-white text-[11px] md:text-xs leading-tight text-center break-words max-w-full" title={getTeamDisplayName(teamA) || t('local')}>
                                {getTeamDisplayName(teamA) || t('local')}
                              </span>
                              <span className="text-[8px] md:text-[9px] text-zinc-400 uppercase font-black tracking-tight mt-0.5">
                                'Local'
                              </span>
                            </div>
                            
                            {/* Center: Score / Pending Button + Round / Title */}
                            <div className="flex flex-col items-center gap-0.5 shrink-0 px-1">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setSelectedCompetitionMatchForScore(m);
                                  setIsCompetitionScoreModalOpen(true);
                                }}
                                className={cn(
                                  "px-3 py-1 md:px-4 md:py-1.5 rounded-xl font-black text-xs md:text-base shadow-lg border transition-all cursor-pointer flex items-center gap-1.5",
                                  isPostponed
                                    ? "bg-amber-950/70 border-amber-500/50 text-amber-300 hover:border-amber-400 hover:bg-amber-900/70 hover:scale-105 shadow-amber-500/10"
                                    : (isPastDue
                                        ? "bg-amber-950/40 border-amber-500/60 text-amber-300 hover:border-amber-400 hover:bg-amber-900/50 hover:scale-105 shadow-amber-500/10"
                                        : (isPending 
                                            ? "bg-zinc-900 border-dashed border-amber-500/40 text-amber-400 hover:border-amber-400 hover:bg-amber-500/10 hover:scale-105"
                                            : "bg-zinc-900/90 border-emerald-500/30 text-emerald-400 hover:border-emerald-400 hover:bg-emerald-500/10 hover:scale-105 shadow-emerald-500/5"))
                                )}
                                title={
                                  isPostponed 
                                    ? (m.postponedReason || "Partido aplazado. Clic para registrar resultado o cambiar estado") 
                                    : (isPastDue 
                                        ? "La fecha de este partido ya ha pasado. A la espera de acta arbitral o de registrar resultado. Clic para registrar resultado o marcar aplazado" 
                                        : (isPending ? "Hacer clic para registrar resultado" : "Hacer clic para editar resultado"))
                                }
                              >
                                {isPostponed ? (
                                  <>
                                    <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                                    <span>Aplazado</span>
                                  </>
                                ) : isPastDue ? (
                                  <div className="flex items-center gap-1.5 text-amber-300">
                                    <Clock className="w-3 h-3 text-amber-400 animate-pulse shrink-0" />
                                    <span className="text-[11px] md:text-xs font-black">Pendiente acta</span>
                                  </div>
                                ) : isFinished ? (
                                  hasScores ? `${m.scoreA} - ${m.scoreB}` : (
                                    <span className="text-[11px] md:text-xs font-black text-emerald-400">Finalizado</span>
                                  )
                                ) : (
                                  "- - -"
                                )}
                              </button>
                              <div className="flex items-center gap-1 mt-1 flex-wrap justify-center">
                                {!isPending && !isPostponed && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setSelectedMatchForReport(m);
                                    }}
                                    className="px-2.5 py-1 rounded-xl bg-amber-500 hover:bg-amber-400 text-black font-black text-[10px] flex items-center gap-1 transition-all cursor-pointer shadow-lg shadow-amber-500/20 active:scale-95 shrink-0"
                                    title="Ver informe de acta oficial del partido"
                                  >
                                    <FileText className="w-3.5 h-3.5" />
                                    <span>Informe</span>
                                  </button>
                                )}

                              </div>
                              {m.eventTitle && (
                                <span className="text-[8px] md:text-[9px] font-black uppercase text-zinc-400 tracking-wider">
                                  {m.eventTitle}
                                </span>
                              )}
                              {!isPostponed && isPending && (!teamA?.isRival || !teamB?.isRival || m.teamAId === comp.teamId || m.teamBId === comp.teamId) && (
                                <div className="mt-1 flex items-center justify-center gap-1.5 flex-wrap">
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleStartCompetitionMatchLive(m);
                                    }}
                                    className="px-2.5 py-1 rounded-lg font-black text-[10px] md:text-xs bg-emerald-500 hover:bg-emerald-400 text-black shadow-md shadow-emerald-500/20 flex items-center gap-1.5 transition-all hover:scale-105 active:scale-95 cursor-pointer shrink-0"
                                    title="Cargar y disputar este partido en vivo con cronómetro, cambios y eventos"
                                  >
                                    <Play className="w-3 h-3 fill-black shrink-0" />
                                    <span>Disputar en Vivo</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleManualFinishMatch(m);
                                    }}
                                    className="px-2.5 py-1 rounded-lg font-bold text-[10px] md:text-xs bg-zinc-800 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 flex items-center gap-1 transition-all hover:scale-105 active:scale-95 cursor-pointer shrink-0"
                                    title="Finalizar partido manualmente (con resultado sin acta o marcar no celebrado)"
                                  >
                                    <CheckCircle2 className="w-3 h-3 shrink-0" />
                                    <span>Finalizar</span>
                                  </button>
                                </div>
                              )}
                            </div>

                            {/* Right Band: Team B Shield (Top) + Name (Below, non-truncated) */}
                            <div className="flex flex-col items-center justify-start text-center flex-1 min-w-0">
                              <div className="w-16 h-16 sm:w-20 sm:h-20 flex items-center justify-center shrink-0 mb-1.5">
                                {teamB?.logoUrl ? (
                                  <img 
                                    src={teamB.logoUrl} 
                                    alt={teamB.name} 
                                    className="w-full h-full object-contain drop-shadow-md" 
                                    referrerPolicy="no-referrer" 
                                  />
                                ) : (
                                  <div className="w-full h-full rounded-2xl bg-zinc-800 flex items-center justify-center font-black text-base md:text-lg text-blue-400 shadow-sm">
                                    {teamB ? teamB.name.substring(0, 2).toUpperCase() : 'VIS'}
                                  </div>
                                )}
                              </div>
                              <span className="font-bold text-white text-[11px] md:text-xs leading-tight text-center break-words max-w-full" title={getTeamDisplayName(teamB) || t('rival')}>
                                {getTeamDisplayName(teamB) || t('rival')}
                              </span>
                              <span className="text-[8px] md:text-[9px] text-zinc-400 uppercase font-black tracking-tight mt-0.5">
                                'Visitante'
                              </span>
                            </div>
                          </div>

                          {/* Ficha de registro de partido: debajo a la derecha categoría, letra y acciones */}
                          <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-white/5 text-[9px] md:text-[10px] text-zinc-500">
                            <div className="flex items-center gap-2 flex-wrap">
                              {isPostponed ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500/20 border border-amber-500/40 text-amber-300 font-black text-[8px] md:text-[9px] uppercase tracking-wider shadow-sm" title={m.postponedReason || 'Aplazado oficialmente por la federación'}>
                                  <AlertTriangle className="w-2.5 h-2.5 text-amber-400 shrink-0" />
                                  <span>Aplazado</span>
                                </span>
                              ) : isPastDue ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500/25 border border-amber-500/50 text-amber-300 font-black text-[8px] md:text-[9px] uppercase tracking-wider shadow-sm" title="La fecha del partido ya ha pasado. A la espera de que el árbitro valide el acta / resultado oficial, o regístralo manualmente.">
                                  <Clock className="w-2.5 h-2.5 text-amber-400 shrink-0 animate-pulse" />
                                  <span>Fecha pasada · Pendiente acta</span>
                                </span>
                              ) : (isPending && (
                                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-500/30 text-amber-300 font-black text-[8px] md:text-[9px] uppercase tracking-wider">
                                  <Clock className="w-2.5 h-2.5 text-amber-400" />
                                  Pendiente
                                </span>
                              ))}
                              {m.date && (
                                <span className="flex items-center gap-1 font-mono">
                                  <Calendar className="w-3 h-3" />
                                  {formatMatchDate(m.date)}
                                </span>
                              )}
                              {m.time && (
                                <span className="flex items-center gap-1.5 font-mono">
                                  <Clock className="w-3 h-3 text-amber-400" />
                                  <span className="font-bold text-white">{m.time}</span>
                                </span>
                              )}
                              {m.location && (
                                <a
                                  href={getGoogleMapsUrl(m.location)}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  onClick={(e) => e.stopPropagation()}
                                  className="hidden sm:flex items-center gap-1 truncate max-w-[140px] text-emerald-400 hover:underline transition-colors"
                                  title={`Abrir en Google Maps: ${m.location}`}
                                >
                                  <MapPin className="w-3 h-3 text-emerald-400 shrink-0" />
                                  <span className="truncate">{m.location}</span>
                                </a>
                              )}
                            </div>

                            <div className="flex items-center gap-2">
                              {(() => {
                                const badge = getMatchCategoryBadgeInfo(m, teams, competitions);
                                if (!badge) return null;
                                return (
                                  <div className="flex items-center gap-1.5 shrink-0" title={badge.fullLabel}>
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 font-bold text-[9px] md:text-[10px]">
                                      <Shield className="w-2.5 h-2.5 md:w-3 md:h-3 text-emerald-400 shrink-0" />
                                      <span className="font-extrabold uppercase tracking-tight">{badge.category || badge.fullLabel}</span>
                                      {badge.letter && (
                                        <span className="px-1 py-0.1 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40 text-[8px] md:text-[9px] font-black uppercase">
                                          {badge.letter}
                                        </span>
                                      )}
                                    </span>
                                  </div>
                                );
                              })()}

                              <div className="flex items-center gap-1 opacity-80 group-hover:opacity-100 transition-opacity">
                                <button
                                  onClick={() => {
                                    setSelectedCompetitionForMatch(comp);
                                    setEditingCompetitionMatch(m);
                                    setIsCompetitionMatchModalOpen(true);
                                  }}
                                  className="p-1 hover:bg-white/10 rounded-md text-zinc-400 hover:text-emerald-400 transition-colors"
                                  title="Editar datos del partido (equipos, fecha, jornada)"
                                >
                                  <Edit2 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleDeleteMatchWithConfirmation(m.id);
                                  }}
                                  className="p-1 hover:bg-red-500/20 rounded-md text-zinc-400 hover:text-red-400 transition-colors"
                                  title="Eliminar partido"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                      })}
                      {sortedCompMatches.length > visibleCompMatches.length && (
                        <button
                          type="button"
                          onClick={() => setVisibleCompMatchesLimit(prev => prev + 200)}
                          className="w-full py-3 mt-2 bg-zinc-900 hover:bg-zinc-800 border border-white/10 rounded-2xl text-xs font-black uppercase tracking-wider text-emerald-400 transition-colors cursor-pointer"
                        >
                          Mostrar más jornadas ({sortedCompMatches.length - visibleCompMatches.length} restantes)
                        </button>
                      )}
                    </>
                    );
                  })() : (
                    <div className="text-center py-12 text-zinc-500 flex flex-col items-center gap-3 bg-zinc-900/40 rounded-2xl border border-white/5 p-6 my-2">
                      {effectiveCompMatchStatusTab === 'pending' ? (
                        <>
                          <CheckCircle2 className="w-10 h-10 text-emerald-400/60" />
                          <p className="text-sm font-bold text-zinc-300">¡No hay partidos pendientes!</p>
                          <p className="text-xs text-zinc-500 text-center max-w-sm">
                            Todos los partidos de esta competición han sido disputados y cuentan con marcador final registrado.
                          </p>
                          <button
                            onClick={() => {
                              setCompMatchStatusTab('played');
                              localStorage.setItem('comp_match_status_tab', 'played');
                            }}
                            className="px-4 py-2 bg-emerald-500/20 border border-emerald-500/30 hover:bg-emerald-500/30 text-emerald-300 font-bold text-xs rounded-xl transition-all"
                          >
                            Ver partidos disputados
                          </button>
                        </>
                      ) : effectiveCompMatchStatusTab === 'played' ? (
                        <>
                          <Clock className="w-10 h-10 text-amber-400/60" />
                          <p className="text-sm font-bold text-zinc-300">No hay partidos disputados todavía</p>
                          <p className="text-xs text-zinc-500 text-center max-w-sm">
                            Registra los marcadores de las jornadas completadas para ver las actas y estadísticas.
                          </p>
                          <button
                            onClick={() => {
                              setCompMatchStatusTab('pending');
                              localStorage.setItem('comp_match_status_tab', 'pending');
                            }}
                            className="px-4 py-2 bg-amber-500/20 border border-amber-500/30 hover:bg-amber-500/30 text-amber-300 font-bold text-xs rounded-xl transition-all"
                          >
                            Ver partidos pendientes
                          </button>
                        </>
                      ) : effectiveCompMatchStatusTab === 'postponed' ? (
                        <>
                          <AlertTriangle className="w-10 h-10 text-amber-400/60" />
                          <p className="text-sm font-bold text-zinc-300">No hay partidos aplazados</p>
                          <p className="text-xs text-zinc-500 text-center max-w-sm">
                            Todos los partidos de esta competición siguen su calendario programado o ya han sido disputados.
                          </p>
                          <button
                            onClick={() => {
                              setCompMatchStatusTab('pending');
                              localStorage.setItem('comp_match_status_tab', 'pending');
                            }}
                            className="px-4 py-2 bg-amber-500/20 border border-amber-500/30 hover:bg-amber-500/30 text-amber-300 font-bold text-xs rounded-xl transition-all"
                          >
                            Ver partidos pendientes
                          </button>
                        </>
                      ) : (
                        <>
                          <Trophy className="w-8 h-8 opacity-40 text-zinc-600" />
                          <p className="text-sm font-medium">Aún no hay partidos registrados en esta competición.</p>
                          <button
                            onClick={() => {
                              setSelectedCompetitionForMatch(comp);
                              setEditingCompetitionMatch(null);
                              setIsCompetitionMatchModalOpen(true);
                            }}
                            className="px-4 py-2 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 font-bold text-xs rounded-xl transition-all flex items-center gap-1.5"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            Registrar Primer Partido
                          </button>
                        </>
                      )}
                    </div>
                  )}
                </div>
              )}
              </>
            );
          })()}
          </div>
        </CategoryWindowsTabs>
      )}

      {editingCompetition && (
        <Suspense fallback={null}>
          <CompetitionEditModal
            isOpen={!!editingCompetition}
            onClose={() => setEditingCompetition(null)}
            competition={editingCompetition}
            teams={teams}
            onSave={(name, teamId, participatingTeamIds, id, division, temporadaId, fcfUrl, fcfGrupId, fcfCompId, category, stage) => saveCompetition(name, teamId, participatingTeamIds, id, division, temporadaId, fcfUrl, fcfGrupId, fcfCompId, category, stage)}
            onQuickAddRivalTeam={(name, category) => handleQuickAddRivalTeam(name, category)}
            t={t}
            onDelete={deleteCompetition}
            isDeleting={isDeletingCompetition}
            onOpenFcfImport={() => {
              setFcfInitialData(null);
              setEditingCompetition(null);
              setIsFcfRostersModalOpen(true);
            }}
            onOpenFcfSearch={() => {
              setEditingCompetition(null);
              setIsFcfSearchModalOpen(true);
            }}
          />
        </Suspense>
      )}
    </motion.div>
  );
};
