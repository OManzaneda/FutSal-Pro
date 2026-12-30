import React from 'react';
import { motion } from 'motion/react';
import {
  Calendar,
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  Plus,
  Shield,
  Trash2,
  Trophy,
  Layers,
  ArrowRight,
  MapPin,
  Edit2,
  FileText,
  AlertTriangle,
  Clock,
  Play,
  CheckCircle2,
  Users,
  Award,
  History,
  Eye,
} from 'lucide-react';
import {
  Competition,
  Match,
  Team,
  CategoryFilterOption,
  doesCompetitionMatchCategoryFilter,
  extractCompetitionCategory,
  getMatchCategoryBadgeInfo,
  getNormalizedCategoryKey,
  getTeamDisplayName,
  getTeamFullCategoryName,
  getGoogleMapsUrl,
  resolveCompetitionTeam,
} from '../types';
import { cn, formatMatchDate, isMatchDatePassed } from '../lib/utils';
import { formatSeasonShort, getCompetitionSeason } from '../lib/seasonUtils';
import { CategoryWindowsTabs } from './CategoryWindowsTabs';
import { MatchStatusWindowsTabs, MatchStatusTabItem } from './MatchStatusWindowsTabs';

export interface EventsTabViewProps {
  t: any;
  clubHeaderLogoSrc: string | null | undefined;
  teams: Team[];
  competitions: Competition[];
  history: Match[];
  matchesForLists: Match[];
  compByIdMap: Map<string, Competition>;
  matchesByCompIdMap: Map<string, Match[]>;
  teamsTabMeta: { teamMap: Map<string, Team> };
  categoryFilterOptions: CategoryFilterOption[];
  eventsCategoryTabs: Array<{
    id: string;
    category: string;
    label: string;
    count: number;
    subTeams?: Array<{ id: string; label: string; count: number }>;
  }>;
  eventsSeasonFilter: string;
  setEventsSeasonFilter: React.Dispatch<React.SetStateAction<string>>;
  eventsSeasonFilterOptions: string[];
  eventsCategoryFilter: string;
  setEventsCategoryFilter: React.Dispatch<React.SetStateAction<string>>;
  activeCompetitionTab: string;
  setActiveCompetitionTab: React.Dispatch<React.SetStateAction<string>>;
  eventsSortField: 'date' | 'jornada';
  setEventsSortField: React.Dispatch<React.SetStateAction<'date' | 'jornada'>>;
  eventsSortOrder: 'asc' | 'desc';
  setEventsSortOrder: React.Dispatch<React.SetStateAction<'asc' | 'desc'>>;
  eventsMatchStatusTab: 'pending' | 'played' | 'postponed' | 'rest' | 'all';
  setEventsMatchStatusTab: React.Dispatch<React.SetStateAction<'pending' | 'played' | 'postponed' | 'rest' | 'all'>>;
  visibleEventsLimit: number;
  setVisibleEventsLimit: React.Dispatch<React.SetStateAction<number>>;
  getCategoryTeamIds: (filterId: string) => Set<string> | null;
  isUnlinkedMatchOfficial: (m: Match) => boolean;
  doesMatchBelongToEventsFilter: (m: Match, filterId: string, myClubTeamIds: Set<string>) => boolean;
  getMatchSeason: (m: Match) => string;
  handleNewSeasonMatches: () => void;
  handleStartCompetitionMatchLive: (compMatch: Match) => void;
  handleManualFinishMatch: (m: Match) => void;
  deleteMatch: (id: string) => Promise<void> | void;
  setToast: React.Dispatch<React.SetStateAction<any>>;
  setEditingMatch: React.Dispatch<React.SetStateAction<Match | null>>;
  setIsSettingsOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setReportConfig: React.Dispatch<React.SetStateAction<any>>;
  setViewingMatchDetails: React.Dispatch<React.SetStateAction<Match | null>>;
  setConfirmation: React.Dispatch<React.SetStateAction<any>>;
  setSelectedCompetitionMatchForScore: React.Dispatch<React.SetStateAction<Match | null>>;
  setIsCompetitionScoreModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setSelectedMatchForReport: React.Dispatch<React.SetStateAction<Match | null>>;
}

export const EventsTabView: React.FC<EventsTabViewProps> = ({
  t,
  clubHeaderLogoSrc,
  teams,
  competitions,
  history,
  matchesForLists,
  compByIdMap,
  matchesByCompIdMap,
  teamsTabMeta,
  categoryFilterOptions,
  eventsCategoryTabs,
  eventsSeasonFilter,
  setEventsSeasonFilter,
  eventsSeasonFilterOptions,
  eventsCategoryFilter,
  setEventsCategoryFilter,
  activeCompetitionTab,
  setActiveCompetitionTab,
  eventsSortField,
  setEventsSortField,
  eventsSortOrder,
  setEventsSortOrder,
  eventsMatchStatusTab,
  setEventsMatchStatusTab,
  visibleEventsLimit,
  setVisibleEventsLimit,
  getCategoryTeamIds,
  isUnlinkedMatchOfficial,
  doesMatchBelongToEventsFilter,
  getMatchSeason,
  handleNewSeasonMatches,
  handleStartCompetitionMatchLive,
  handleManualFinishMatch,
  deleteMatch,
  setToast,
  setEditingMatch,
  setIsSettingsOpen,
  setReportConfig,
  setViewingMatchDetails,
  setConfirmation,
  setSelectedCompetitionMatchForScore,
  setIsCompetitionScoreModalOpen,
  setSelectedMatchForReport,
}) => {
  const myClubTeamIds = React.useMemo(
    () => new Set(teams.filter(tm => !tm.isRival).map(tm => tm.id)),
    [teams]
  );

  const isClubMatch = React.useCallback(
    (m: Match): boolean => Boolean(m && (myClubTeamIds.has(m.teamAId) || myClubTeamIds.has(m.teamBId))),
    [myClubTeamIds]
  );

  const isMatchRest = (m: Match): boolean => Boolean(m.isRestDay || m.status === 'REST');
  const isMatchPostponed = (m: Match): boolean => Boolean(m.isPostponed || m.status === 'POSTPONED');
  const isMatchPlayed = (m: Match): boolean => {
    if (isMatchRest(m) || isMatchPostponed(m)) return false;
    if (m.status === 'SCHEDULED' || m.status === 'LIVE' || m.status === 'PAUSED' || m.status === 'TIMEOUT') return false;
    if (m.status === 'FINISHED') return true;
    return m.scoreA !== undefined && m.scoreB !== undefined && m.scoreA !== null && m.scoreB !== null;
  };
  const isMatchPending = (m: Match): boolean => !isMatchRest(m) && !isMatchPostponed(m) && !isMatchPlayed(m);

  return (
    <motion.div
      key="events"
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
              {t('history')}
            </h1>

            {/* Season Selector Filter in top-right corner */}
            <div className="relative flex items-center min-w-0 w-36 sm:w-44 shrink-0">
              <div className="absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none text-blue-400 flex items-center">
                <Calendar className="w-3.5 h-3.5" />
              </div>
              <select
                value={eventsSeasonFilter}
                onChange={(e) => setEventsSeasonFilter(e.target.value)}
                aria-label="Filtrar partidos por temporada"
                className="w-full appearance-none bg-zinc-900/90 hover:bg-zinc-800/90 border border-white/10 hover:border-blue-500/50 rounded-xl pl-8 pr-7 py-1.5 text-xs font-bold text-white focus:outline-none focus:ring-2 focus:ring-blue-500/40 transition-all cursor-pointer shadow-sm"
              >
                <option value="ALL" className="bg-zinc-900 text-white py-1.5">
                  Todas las temp.
                </option>
                {eventsSeasonFilterOptions.filter(s => s !== 'ALL').map((seasonStr, idx) => (
                  <option
                    key={`EVENTS_SEASON_FILTER_${seasonStr}_${idx}`}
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

          <div className="grid grid-cols-2 gap-1.5 sm:gap-2 w-full">
            <button 
              onClick={() => {
                if (teams.length < 2) {
                  setToast({ message: t('needTwoTeams'), type: 'error' });
                  return;
                }
                const newMatch: Match = {
                  id: Math.random().toString(36).substr(2, 9),
                  teamAId: teams[0].id,
                  teamBId: teams[1].id,
                  scoreA: 0,
                  scoreB: 0,
                  status: 'FINISHED',
                  duration: 2400,
                  globalDuration: 2400,
                  events: [],
                  lineupA: [],
                  lineupB: [],
                  startTime: Date.now(),
                  currentPeriod: 1,
                  settings: {
                    periodDuration: 25,
                    periods: 2,
                    overtimeDuration: 5,
                    maxFouls: 5
                  },
                  eventType: 'AMISTOSO',
                  referee: t('referee'),
                  eventTitle: t('matchDay')
                };
                setEditingMatch(newMatch);
                setIsSettingsOpen(true);
              }}
              className="h-11 sm:h-12 w-full px-2 sm:px-3.5 bg-emerald-500 hover:bg-emerald-400 text-black rounded-xl transition-all shadow-lg shadow-emerald-500/20 flex items-center justify-center gap-1.5 text-xs sm:text-sm font-black cursor-pointer active:scale-95"
              title={t('addMatch')}
            >
              <Plus className="w-5 h-5 shrink-0" />
              <span className="truncate">{t('addMatch')}</span>
            </button>
            <button
              onClick={handleNewSeasonMatches}
              className="h-11 sm:h-12 w-full px-2 sm:px-3.5 bg-zinc-800 hover:bg-red-500/20 text-zinc-400 hover:text-red-400 border border-white/5 hover:border-red-500/30 rounded-xl transition-all shadow-lg flex items-center justify-center gap-1.5 text-xs sm:text-sm font-bold cursor-pointer active:scale-95"
              title={`${t('newSeason' as any)}: ${t('deleteAllMatches' as any)}`}
            >
              <Trash2 className="w-5 h-5 text-red-400 shrink-0" />
              <span className="truncate">{t('newSeason' as any)}</span>
            </button>
          </div>
        </div>
      </header>

      {(() => {
        const eventsCompsCardsSection = (() => {
            const allMatches = matchesForLists;
            const uniqueCompsList = Array.from(compByIdMap.values());
            const filteredComps = uniqueCompsList.filter(comp => {
              const compClubMatches = (matchesByCompIdMap.get(comp.id) || []).filter(isClubMatch);
              const belongsToClub = compClubMatches.length > 0 || Boolean(comp.teamId && myClubTeamIds.has(comp.teamId));
              if (!belongsToClub) return false;
              const matchesSeason = eventsSeasonFilter === 'ALL' || getCompetitionSeason(comp, teams, allMatches) === eventsSeasonFilter;
              return matchesSeason && doesCompetitionMatchCategoryFilter(comp, eventsCategoryFilter, categoryFilterOptions, teams, allMatches);
            });

            const sourceMatches = Array.isArray(matchesForLists) && matchesForLists.length > 0
              ? matchesForLists
              : (Array.isArray(history) ? history : []);
            const unlinkedMatchesInCat = Array.from(
              new Map(
                sourceMatches
                  .filter(m =>
                    m &&
                    (!m.competitionId || !compByIdMap.has(m.competitionId)) &&
                    (eventsSeasonFilter === 'ALL' || getMatchSeason(m) === eventsSeasonFilter) &&
                    doesMatchBelongToEventsFilter(m, eventsCategoryFilter, myClubTeamIds)
                  )
                  .map(m => [m.id, m])
              ).values()
            );
            const unlinkedFriendlyMatches = unlinkedMatchesInCat.filter(m => !isUnlinkedMatchOfficial(m));
            const unlinkedOfficialMatches = unlinkedMatchesInCat.filter(m => isUnlinkedMatchOfficial(m));

            const totalSelectableCards =
              filteredComps.length +
              (unlinkedFriendlyMatches.length > 0 ? 1 : 0) +
              (unlinkedOfficialMatches.length > 0 ? 1 : 0);

            if (totalSelectableCards === 0) return null;

            const activeCatOpt = categoryFilterOptions.find(o => o.id === eventsCategoryFilter);
            const activeCatLabel = activeCatOpt?.label || eventsCategoryFilter.replace(/^cat:/, '');

            return (
              <div className="space-y-3 pt-1">
                <div className="flex items-center justify-between gap-2 pb-1 border-b border-white/5">
                  <span className="text-xs font-black uppercase text-zinc-400 tracking-wider">
                    Competiciones y Partidos ({totalSelectableCards})
                  </span>
                  <span className="text-[11px] font-bold text-zinc-500 hidden sm:inline">
                    Haz clic en una ficha para ver sus partidos
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {filteredComps.map(c => {
                    const cMatches = (matchesByCompIdMap.get(c.id) || []).filter(isClubMatch);
                    const compTeam = resolveCompetitionTeam(c, teams, allMatches);
                    const detectedCat = compTeam 
                      ? (compTeam.category || getTeamFullCategoryName(compTeam))
                      : extractCompetitionCategory(c, teams);
                    const compSeason = getCompetitionSeason(c, teams, allMatches);
                    const playedCount = cMatches.filter(isMatchPlayed).length;

                    return (
                      <button
                        key={c.id}
                        onClick={() => setActiveCompetitionTab(c.id)}
                        className="bg-zinc-950/60 border border-white/10 hover:border-emerald-500/50 rounded-3xl p-5 hover:bg-zinc-800 transition-all text-left group flex flex-col justify-between shadow-lg hover:shadow-emerald-500/10 active:scale-[0.99] cursor-pointer"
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
                              <h3 className="text-base font-black text-white line-clamp-2 leading-snug group-hover:text-emerald-300 transition-colors break-words">
                                {c.name}
                              </h3>
                              <div className="flex items-center gap-2 mt-1 text-xs text-zinc-400 flex-wrap">
                                <span className="font-bold">{cMatches.length} partidos</span>
                                {cMatches.length > 0 && (
                                  <>
                                    <span className="text-zinc-600">•</span>
                                    <span className="text-emerald-400 font-bold">{playedCount} jugados</span>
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
                                  <span className="px-1.5 py-0.2 rounded bg-amber-500/25 text-amber-200 border border-amber-500/50 text-[9px] font-black uppercase">
                                    {compTeam.letter.toUpperCase()}
                                  </span>
                                )}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center justify-between pt-3 mt-4 border-t border-white/5 text-xs font-black text-zinc-400 group-hover:text-emerald-400 transition-colors">
                          <span>Ver partidos de esta liga</span>
                          <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform text-emerald-400" />
                        </div>
                      </button>
                    );
                  })}

                  {unlinkedFriendlyMatches.length > 0 && (() => {
                    const playedCount = unlinkedFriendlyMatches.filter(isMatchPlayed).length;
                    return (
                      <button
                        key="__UNLINKED_FRIENDLY__"
                        onClick={() => setActiveCompetitionTab('__UNLINKED_FRIENDLY__')}
                        className="bg-zinc-950/60 border border-sky-500/25 hover:border-sky-400/60 rounded-3xl p-5 hover:bg-zinc-800 transition-all text-left group flex flex-col justify-between shadow-lg hover:shadow-sky-500/10 active:scale-[0.99] cursor-pointer"
                      >
                        <div>
                          <div className="flex items-start gap-3.5 mb-3">
                            <div className="w-12 h-12 bg-sky-500/10 border border-sky-500/25 rounded-2xl flex items-center justify-center text-sky-400 group-hover:scale-105 transition-transform shrink-0">
                              <Users className="w-6 h-6 text-sky-400" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <h3 className="text-base font-black text-white line-clamp-2 leading-snug group-hover:text-sky-300 transition-colors">
                                Partidos Amistosos
                              </h3>
                              <div className="flex items-center gap-2 mt-1 text-xs text-zinc-400 flex-wrap">
                                <span className="font-bold">{unlinkedFriendlyMatches.length} {unlinkedFriendlyMatches.length === 1 ? 'partido' : 'partidos'}</span>
                                <span className="text-zinc-600">•</span>
                                <span className="text-sky-400 font-bold">{playedCount} jugados</span>
                              </div>
                            </div>
                          </div>

                          <div className="flex flex-wrap gap-1.5 mt-2">
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-sky-500/10 border border-sky-500/25 text-sky-300 font-bold text-[10px]">
                              <span>Amistosos</span>
                            </span>
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-zinc-800 border border-white/10 text-zinc-400 font-bold text-[10px]">
                              <span>Sin competición</span>
                            </span>
                            {activeCatLabel && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 font-bold text-[10px]">
                                <Shield className="w-2.5 h-2.5 text-emerald-400 shrink-0" />
                                <span className="font-black uppercase tracking-tight">{activeCatLabel}</span>
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center justify-between pt-3 mt-4 border-t border-white/5 text-xs font-black text-zinc-400 group-hover:text-sky-300 transition-colors">
                          <span>Ver partidos amistosos</span>
                          <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform text-sky-400" />
                        </div>
                      </button>
                    );
                  })()}

                  {unlinkedOfficialMatches.length > 0 && (() => {
                    const playedCount = unlinkedOfficialMatches.filter(isMatchPlayed).length;
                    return (
                      <button
                        key="__UNLINKED_OFFICIAL__"
                        onClick={() => setActiveCompetitionTab('__UNLINKED_OFFICIAL__')}
                        className="bg-zinc-950/60 border border-amber-500/25 hover:border-amber-400/60 rounded-3xl p-5 hover:bg-zinc-800 transition-all text-left group flex flex-col justify-between shadow-lg hover:shadow-amber-500/10 active:scale-[0.99] cursor-pointer"
                      >
                        <div>
                          <div className="flex items-start gap-3.5 mb-3">
                            <div className="w-12 h-12 bg-amber-500/10 border border-amber-500/25 rounded-2xl flex items-center justify-center text-amber-400 group-hover:scale-105 transition-transform shrink-0">
                              <Award className="w-6 h-6 text-amber-400" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <h3 className="text-base font-black text-white line-clamp-2 leading-snug group-hover:text-amber-300 transition-colors">
                                Partidos Oficiales
                              </h3>
                              <div className="flex items-center gap-2 mt-1 text-xs text-zinc-400 flex-wrap">
                                <span className="font-bold">{unlinkedOfficialMatches.length} {unlinkedOfficialMatches.length === 1 ? 'partido' : 'partidos'}</span>
                                <span className="text-zinc-600">•</span>
                                <span className="text-amber-400 font-bold">{playedCount} jugados</span>
                              </div>
                            </div>
                          </div>

                          <div className="flex flex-wrap gap-1.5 mt-2">
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-amber-500/10 border border-amber-500/25 text-amber-300 font-bold text-[10px]">
                              <span>Oficiales</span>
                            </span>
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-zinc-800 border border-white/10 text-zinc-400 font-bold text-[10px]">
                              <span>Sin competición</span>
                            </span>
                            {activeCatLabel && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 font-bold text-[10px]">
                                <Shield className="w-2.5 h-2.5 text-emerald-400 shrink-0" />
                                <span className="font-black uppercase tracking-tight">{activeCatLabel}</span>
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center justify-between pt-3 mt-4 border-t border-white/5 text-xs font-black text-zinc-400 group-hover:text-amber-300 transition-colors">
                          <span>Ver partidos oficiales</span>
                          <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform text-amber-400" />
                        </div>
                      </button>
                    );
                  })()}
                </div>
              </div>
            );
          })();

        const eventsMatchesSection = (
          <div className="space-y-4 sm:space-y-6">
          {(() => {
            const sourceMatches = Array.isArray(matchesForLists) && matchesForLists.length > 0
              ? matchesForLists
              : (Array.isArray(history) ? history : []);

            // Always show only matches where a team of my club participates
            let filteredHistory = sourceMatches.filter(m =>
              isClubMatch(m) &&
              (eventsSeasonFilter === 'ALL' || getMatchSeason(m) === eventsSeasonFilter)
            );

            if (activeCompetitionTab === '__UNLINKED_FRIENDLY__') {
              filteredHistory = filteredHistory.filter(
                m => (!m.competitionId || !compByIdMap.has(m.competitionId)) && !isUnlinkedMatchOfficial(m)
              );
            } else if (activeCompetitionTab === '__UNLINKED_OFFICIAL__') {
              filteredHistory = filteredHistory.filter(
                m => (!m.competitionId || !compByIdMap.has(m.competitionId)) && isUnlinkedMatchOfficial(m)
              );
            } else if (activeCompetitionTab !== 'ALL') {
              filteredHistory = filteredHistory.filter(m => m.competitionId === activeCompetitionTab);
            }

            if (eventsCategoryFilter.startsWith('team:')) {
              const targetTid = eventsCategoryFilter.replace('team:', '');
              filteredHistory = filteredHistory.filter(m => m.teamAId === targetTid || m.teamBId === targetTid);
            } else if (eventsCategoryFilter !== 'ALL') {
              const catTeamIds = getCategoryTeamIds(eventsCategoryFilter);
              const opt = categoryFilterOptions.find(o => o.id === eventsCategoryFilter);
              const targetCat = opt?.category || eventsCategoryFilter.replace(/^cat:/, '');
              const targetKey = getNormalizedCategoryKey(targetCat);

              filteredHistory = filteredHistory.filter(m => {
                if (catTeamIds && (catTeamIds.has(m.teamAId) || catTeamIds.has(m.teamBId))) return true;
                if (m.competitionId) {
                  const comp = compByIdMap.get(m.competitionId);
                  if (comp && doesCompetitionMatchCategoryFilter(comp, eventsCategoryFilter, categoryFilterOptions, teams, history)) {
                    return true;
                  }
                }
                const teamA = teamsTabMeta.teamMap.get(m.teamAId);
                const teamB = teamsTabMeta.teamMap.get(m.teamBId);
                const keyA = teamA?.category ? getNormalizedCategoryKey(teamA.category) : '';
                const keyB = teamB?.category ? getNormalizedCategoryKey(teamB.category) : '';
                if (targetKey && (keyA === targetKey || keyB === targetKey)) return true;

                return false;
              });
            }

            // Ensure unique matches by ID
            filteredHistory = Array.from(new Map(filteredHistory.map(m => [m.id, m])).values());

            filteredHistory.sort((a, b) => {
              if (eventsSortField === 'jornada') {
                const jA = parseInt((a as any).jornada || (a as any).jornadaNumber || a.eventTitle?.replace(/[^0-9]/g, '') || '0') || 0;
                const jB = parseInt((b as any).jornada || (b as any).jornadaNumber || b.eventTitle?.replace(/[^0-9]/g, '') || '0') || 0;
                if (jA !== jB) {
                  return eventsSortOrder === 'asc' ? jA - jB : jB - jA;
                }
              }
              const dateA = a.date || (a.startTime ? new Date(a.startTime).toISOString().split('T')[0] : '0000-00-00');
              const dateB = b.date || (b.startTime ? new Date(b.startTime).toISOString().split('T')[0] : '0000-00-00');
              if (dateA !== dateB) {
                return eventsSortOrder === 'asc' ? dateA.localeCompare(dateB) : dateB.localeCompare(dateA);
              }
              const timeA = a.time || '00:00';
              const timeB = b.time || '00:00';
              return eventsSortOrder === 'asc' ? timeA.localeCompare(timeB) : timeB.localeCompare(timeA);
            });

            const eventsPendingMatches = filteredHistory.filter(isMatchPending);

            const eventsPlayedMatches = filteredHistory.filter(isMatchPlayed);

            const eventsPostponedMatches = filteredHistory.filter(isMatchPostponed);

            const eventsRestMatches = filteredHistory.filter(isMatchRest);

            const eventsStatusTabs: MatchStatusTabItem[] = [
              { id: 'pending', label: 'Pendientes', count: eventsPendingMatches.length },
              { id: 'played', label: 'Disputados', count: eventsPlayedMatches.length },
              { id: 'postponed', label: 'Aplazados', count: eventsPostponedMatches.length },
              { id: 'rest', label: 'Descanso', count: eventsRestMatches.length },
            ];
            const visibleEventsStatusTabs = eventsStatusTabs.filter(t => t.count > 0);
            const effectiveEventsMatchStatusTab = visibleEventsStatusTabs.some(t => t.id === eventsMatchStatusTab)
              ? eventsMatchStatusTab
              : (visibleEventsStatusTabs[0]?.id ?? eventsMatchStatusTab);

            const displayedHistory = effectiveEventsMatchStatusTab === 'pending'
              ? eventsPendingMatches
              : effectiveEventsMatchStatusTab === 'played'
                ? eventsPlayedMatches
                : effectiveEventsMatchStatusTab === 'postponed'
                  ? eventsPostponedMatches
                  : effectiveEventsMatchStatusTab === 'rest'
                    ? eventsRestMatches
                    : filteredHistory;

            return (
              <div className="space-y-4">
                {/* Bloque de Ordenación de Partidos encima de las Pestañas Windows */}
                <div className="flex items-center gap-1 bg-zinc-900/80 p-1 rounded-xl border border-white/5 shadow-inner w-full sm:w-auto justify-between sm:justify-start">
                  <span className="text-[10px] font-black text-zinc-500 uppercase tracking-wider px-1.5">Ordenar por:</span>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => {
                        setEventsSortField('date');
                        localStorage.setItem('events_sort_field', 'date');
                      }}
                      className={cn(
                        "px-2.5 py-0.5 rounded-lg text-[10px] font-extrabold transition-all border cursor-pointer",
                        eventsSortField === 'date'
                          ? "bg-emerald-500 text-black border-emerald-400 shadow-sm"
                          : "bg-transparent border-transparent text-zinc-400 hover:text-white"
                      )}
                    >
                      Fecha
                    </button>
                    <button
                      onClick={() => {
                        setEventsSortField('jornada');
                        localStorage.setItem('events_sort_field', 'jornada');
                      }}
                      className={cn(
                        "px-2.5 py-0.5 rounded-lg text-[10px] font-extrabold transition-all border cursor-pointer",
                        eventsSortField === 'jornada'
                          ? "bg-emerald-500 text-black border-emerald-400 shadow-sm"
                          : "bg-transparent border-transparent text-zinc-400 hover:text-white"
                      )}
                    >
                      Jornada
                    </button>
                    <span className="h-3 w-[1px] bg-white/10 mx-0.5"></span>
                    <button
                      onClick={() => {
                        const next = eventsSortOrder === 'asc' ? 'desc' : 'asc';
                        setEventsSortOrder(next);
                        localStorage.setItem('events_sort_order', next);
                      }}
                      className="px-2 py-0.5 rounded-lg bg-zinc-950 border border-white/10 hover:bg-zinc-800 text-zinc-300 hover:text-white transition-all text-[10px] font-black flex items-center gap-1 cursor-pointer"
                      title={eventsSortOrder === 'asc' ? "Invertir Orden (Descendente)" : "Invertir Orden (Ascendente)"}
                    >
                      <span>{eventsSortOrder === 'asc' ? "Asc" : "Desc"}</span>
                      {eventsSortOrder === 'asc' ? (
                        <ChevronUp size={12} className="text-emerald-400 shrink-0" />
                      ) : (
                        <ChevronDown size={12} className="text-emerald-400 shrink-0" />
                      )}
                    </button>
                  </div>
                </div>

                <MatchStatusWindowsTabs
                  tabs={eventsStatusTabs}
                  activeTab={effectiveEventsMatchStatusTab}
                  onSelectTab={(tabId) => {
                    if (tabId !== 'summary') {
                      setEventsMatchStatusTab(tabId);
                      localStorage.setItem('events_match_status_tab', tabId);
                    }
                  }}
                />

                {displayedHistory.length === 0 ? (
                  <div className="text-center py-12 bg-zinc-900/40 border border-white/5 rounded-3xl p-6 space-y-3">
                    {effectiveEventsMatchStatusTab === 'pending' ? (
                      <>
                        <CheckCircle2 className="w-10 h-10 text-emerald-400/60 mx-auto" />
                        <p className="text-zinc-200 font-bold text-sm">¡No hay partidos pendientes!</p>
                        <p className="text-zinc-500 text-xs max-w-sm mx-auto">
                          Todos los partidos registrados cuentan con marcador final y han sido disputados.
                        </p>
                        <button
                          onClick={() => {
                            setEventsMatchStatusTab('played');
                            localStorage.setItem('events_match_status_tab', 'played');
                          }}
                          className="px-4 py-2 bg-emerald-500/20 border border-emerald-500/30 hover:bg-emerald-500/30 text-emerald-300 font-bold text-xs rounded-xl transition-all inline-block"
                        >
                          Ver partidos disputados
                        </button>
                      </>
                    ) : effectiveEventsMatchStatusTab === 'played' ? (
                      <>
                        <Clock className="w-10 h-10 text-amber-400/60 mx-auto" />
                        <p className="text-zinc-200 font-bold text-sm">No hay partidos disputados todavía</p>
                        <p className="text-zinc-500 text-xs max-w-sm mx-auto">
                          Registra o disputa los partidos pendientes para que aparezcan en el historial.
                        </p>
                        <button
                          onClick={() => {
                            setEventsMatchStatusTab('pending');
                            localStorage.setItem('events_match_status_tab', 'pending');
                          }}
                          className="px-4 py-2 bg-amber-500/20 border border-amber-500/30 hover:bg-amber-500/30 text-amber-300 font-bold text-xs rounded-xl transition-all inline-block"
                        >
                          Ver partidos pendientes
                        </button>
                      </>
                    ) : (
                      <>
                        <History className="w-10 h-10 text-zinc-600 mx-auto mb-2" />
                        <p className="text-zinc-300 font-bold text-sm">No hay partidos de los equipos de tu club</p>
                        <p className="text-zinc-500 text-xs">Añade un nuevo partido o cambia los filtros de categoría y competición.</p>
                      </>
                    )}
                  </div>
                ) : (() => {
                  const visibleEventsHistory = displayedHistory.slice(0, visibleEventsLimit);
                  return (
                  <div className="grid grid-cols-1 gap-4">
                    {visibleEventsHistory.map((m, idx) => {
                  const matchTitle = m.eventTitle || (m.eventType ? t(m.eventType as any) : t('friendly'));
                  const isRest = Boolean(m.isRestDay || m.status === 'REST');
                  const uniqueKey = m.id ? `${m.id}-${idx}` : idx;
                  
                  if (isRest) {
                    const teamA = teamsTabMeta.teamMap.get(m.teamAId);
                    return (
                      <div key={uniqueKey} className="bg-zinc-900 border border-amber-500/20 rounded-2xl p-4 flex flex-col gap-3 hover:border-amber-500/30 transition-all group shadow-md w-full text-left">
                        {/* Top: Title and Actions */}
                        <div className="flex items-center justify-between gap-4 border-b border-white/5 pb-3">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <h3 className="font-black text-sm sm:text-base text-amber-500 uppercase tracking-wider truncate">
                              {matchTitle}
                            </h3>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button 
                              onClick={() => setReportConfig({ type: 'MATCH', matchId: m.id })}
                              className="p-1.5 hover:bg-white/5 rounded-lg text-zinc-500 hover:text-blue-500 transition-all"
                              title={t('generateReport')}
                            >
                              <FileText className="w-4 h-4" />
                            </button>
                            <button 
                              onClick={() => {
                                setEditingMatch(m);
                                setIsSettingsOpen(true);
                              }}
                              className="p-1.5 hover:bg-white/5 rounded-lg text-zinc-500 hover:text-emerald-500 transition-all"
                              title={t('edit')}
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                           <span>Editar</span>
                            </button>
                            <button 
                              onClick={() => {
                                setConfirmation({
                                  isOpen: true,
                                  title: t('deleteMatch'),
                                  message: t('deleteMatchConfirm'),
                                  type: 'danger',
                                  onConfirm: () => deleteMatch(m.id)
                                });
                              }}
                              className="p-1.5 hover:bg-red-500/10 rounded-lg text-zinc-500 hover:text-red-500 transition-all"
                              title={t('delete')}
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>

                        {/* Middle: Resting Team and Info */}
                        <div className="flex items-center justify-between gap-3 md:gap-4 py-2 w-full">
                          {/* Left: resting team */}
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
                                <div className="w-full h-full rounded-2xl bg-zinc-800 flex items-center justify-center font-black text-base md:text-lg text-amber-400 shadow-sm">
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

                          {/* Center: Status text banner */}
                          <div className="flex flex-col items-center gap-1 shrink-0 px-2 flex-1">
                            <div className="px-3.5 py-1.5 rounded-xl font-black text-[10px] md:text-xs bg-amber-500/10 border border-amber-500/20 text-amber-400 flex items-center justify-center shadow-sm">
                              <span>JORNADA DE DESCANSO</span>
                            </div>
                          </div>

                          {/* Right side spacer to balance the team logo on left */}
                          <div className="flex-1 hidden md:block"></div>
                        </div>

                        {/* Bottom: Metadata */}
                        <div className="flex items-center justify-between gap-3 border-t border-white/5 pt-3">
                          <div className="flex items-center gap-3 sm:gap-4 text-[10px] text-zinc-500 overflow-hidden min-w-0 flex-wrap">
                            <div className="flex items-center gap-1.5 shrink-0">
                              <Calendar className="w-3 h-3" />
                              <span>{m.date ? formatMatchDate(m.date) : new Date(m.startTime || 0).toLocaleDateString(undefined, { day: '2-digit', month: '2-digit' })}</span>
                            </div>
                            {m.competitionId && (
                              <div className="flex items-center gap-1.5 truncate">
                                <Trophy className="w-3 h-3" />
                                <span className="truncate">{competitions.find(c => c.id === m.competitionId)?.name}</span>
                              </div>
                            )}
                          </div>

                          {(() => {
                            const badge = getMatchCategoryBadgeInfo(m, teams);
                            if (!badge) return null;
                            return (
                              <div className="flex items-center gap-1.5 shrink-0 ml-auto" title={badge.fullLabel}>
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 font-bold text-[10px] shadow-sm">
                                  <Shield className="w-3 h-3 text-emerald-400 shrink-0" />
                                  <span className="font-black uppercase tracking-tight">{badge.category || badge.fullLabel}</span>
                                  {badge.letter && (
                                    <span className="px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40 text-[9px] font-black uppercase">
                                      {badge.letter}
                                    </span>
                                  )}
                                </span>
                              </div>
                            );
                          })()}
                        </div>
                      </div>
                    );
                  }

                  const isPostponed = isMatchPostponed(m);
                  const isPending = isMatchPending(m);
                  const isPastDue = isPending && isMatchDatePassed(m.date, m.time);
                  return (
                    <div key={uniqueKey} className="bg-zinc-900 border border-white/10 rounded-2xl p-4 flex flex-col gap-3 hover:border-white/20 transition-all group">
                      {/* Top: Title and Actions */}
                      <div className="flex items-center justify-between gap-4 border-b border-white/5 pb-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <h3 className="font-black text-sm sm:text-base text-emerald-500 uppercase tracking-wider truncate">
                            {matchTitle}
                          </h3>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          {isPending && (
                            <>
                              <button 
                                onClick={() => handleStartCompetitionMatchLive(m)}
                                className="p-1.5 bg-emerald-500 hover:bg-emerald-400 text-black rounded-lg transition-all shadow-md shadow-emerald-500/20 flex items-center gap-1.5 px-2.5 text-xs font-black shrink-0 cursor-pointer"
                                title="Disputar en vivo"
                              >
                                <Play className="w-3.5 h-3.5 fill-black shrink-0" />
                                <span className="hidden xs:inline">Disputar</span>
                              </button>
                              <button 
                                type="button"
                                onClick={() => handleManualFinishMatch(m)}
                                className="p-1.5 bg-zinc-800 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 rounded-lg transition-all flex items-center gap-1 px-2.5 text-xs font-bold shrink-0 mr-1 cursor-pointer"
                                title="Finalizar partido manualmente (sin acta o no celebrado)"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                                <span className="hidden xs:inline">Finalizar</span>
                              </button>
                            </>
                          )}
                          <button 
                            onClick={() => setReportConfig({ type: 'MATCH', matchId: m.id })}
                            className="p-1.5 hover:bg-white/5 rounded-lg text-zinc-500 hover:text-blue-500 transition-all"
                            title={t('generateReport')}
                          >
                            <FileText className="w-4 h-4" />
                          </button>
                          <button 
                            onClick={() => setViewingMatchDetails(m)}
                            className="p-1.5 hover:bg-white/5 rounded-lg text-zinc-500 hover:text-white transition-all"
                            title={t('viewDetails')}
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button 
                            onClick={() => {
                              setEditingMatch(m);
                              setIsSettingsOpen(true);
                            }}
                            className="p-1.5 hover:bg-white/5 rounded-lg text-zinc-500 hover:text-emerald-500 transition-all"
                            title={t('edit')}
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                           <span>Editar</span>
                          </button>
                          <button 
                            onClick={() => {
                              setConfirmation({
                                isOpen: true,
                                title: t('deleteMatch'),
                                message: t('deleteMatchConfirm'),
                                type: 'danger',
                                onConfirm: () => deleteMatch(m.id)
                              });
                            }}
                            className="p-1.5 hover:bg-red-500/10 rounded-lg text-zinc-500 hover:text-red-500 transition-all"
                            title={t('delete')}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      {/* Middle: Teams and Scores */}
                      {(() => {
                        const teamA = teamsTabMeta.teamMap.get(m.teamAId);
                        const teamB = teamsTabMeta.teamMap.get(m.teamBId);

                        return (
                          <div className="flex items-center justify-between gap-2.5 md:gap-4 py-2 w-full">
                            {/* Left: Team A Shield (Top) + Name (Below, non-truncated) */}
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

                            {/* Center: Interactive Score / Pending Button */}
                            <div className="flex flex-col items-center gap-1 shrink-0 px-1">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setSelectedCompetitionMatchForScore(m);
                                  setIsCompetitionScoreModalOpen(true);
                                }}
                                className={cn(
                                  "px-3 py-1.5 md:px-4 md:py-2 rounded-xl font-black text-xs md:text-base shadow-lg border transition-all cursor-pointer",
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
                                  <div className="flex items-center gap-1.5 text-amber-300">
                                    <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                                    <span>Aplazado</span>
                                  </div>
                                ) : isPastDue ? (
                                  <div className="flex items-center gap-1.5 text-amber-300">
                                    <Clock className="w-3 h-3 text-amber-400 animate-pulse shrink-0" />
                                    <span className="text-[11px] md:text-xs font-black">Pendiente acta</span>
                                  </div>
                                ) : (isPending ? "- - -" : `${m.scoreA} - ${m.scoreB}`)}
                              </button>
                              {!isPending && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setSelectedMatchForReport(m);
                                  }}
                                  className="mt-1 px-2.5 py-0.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 font-bold text-[9px] flex items-center gap-1 border border-amber-500/30 transition-all cursor-pointer shadow-sm"
                                  title="Ver informe de acta oficial del partido"
                                >
                                  <FileText className="w-3 h-3" />
                                  <span>Informe</span>
                                </button>
                              )}
                              {m.eventTitle && (
                                <span className="text-[8px] md:text-[9px] font-black uppercase text-zinc-400 tracking-wider">
                                  {m.eventTitle}
                                </span>
                              )}
                              {isPending && (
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

                            {/* Right: Team B Shield (Top) + Name (Below, non-truncated) */}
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
                        );
                      })()}

                      {/* Bottom: Metadata */}
                      <div className="flex items-center justify-between gap-3 border-t border-white/5 pt-3">
                        <div className="flex items-center gap-3 sm:gap-4 text-[10px] text-zinc-500 overflow-hidden min-w-0 flex-wrap">
                          {isPostponed ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/20 border border-amber-500/40 text-amber-300 font-extrabold text-[9px] md:text-[10px] uppercase tracking-wider shrink-0 shadow-sm" title={m.postponedReason || 'Aplazado por causa mayor'}>
                              <AlertTriangle className="w-2.5 h-2.5 text-amber-400" />
                              Aplazado
                            </span>
                          ) : isPastDue ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/25 border border-amber-500/50 text-amber-300 font-extrabold text-[9px] md:text-[10px] uppercase tracking-wider shrink-0 shadow-sm" title="La fecha del partido ya ha pasado. A la espera de acta arbitral o de registrar resultado.">
                              <Clock className="w-2.5 h-2.5 text-amber-400 animate-pulse" />
                              Fecha pasada · Pendiente acta
                            </span>
                          ) : isPending ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-yellow-400/20 border border-yellow-400/50 text-yellow-300 font-extrabold text-[9px] md:text-[10px] uppercase tracking-wider shrink-0 shadow-sm shadow-yellow-500/10">
                              <Clock className="w-2.5 h-2.5 text-yellow-400" />
                              Pendiente
                            </span>
                          ) : null}
                          <div className="flex items-center gap-1.5 shrink-0">
                            <Calendar className="w-3 h-3" />
                            <span>{m.date ? formatMatchDate(m.date) : new Date(m.startTime || 0).toLocaleDateString(undefined, { day: '2-digit', month: '2-digit' })}</span>
                          </div>
                          {m.time && (
                            <div className="flex items-center gap-1.5 shrink-0 font-mono">
                              <Clock className="w-3 h-3 text-amber-400" />
                              <span className="font-bold text-white">{m.time}</span>
                            </div>
                          )}
                          {m.location && (
                            <a
                              href={getGoogleMapsUrl(m.location)}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              className="flex items-center gap-1.5 truncate max-w-[100px] sm:max-w-[150px] text-emerald-400 hover:underline transition-colors"
                              title={`Abrir en Google Maps: ${m.location}`}
                            >
                              <MapPin className="w-3 h-3 text-emerald-400 shrink-0" />
                              <span className="truncate">{m.location}</span>
                            </a>
                          )}
                          {m.competitionId && (
                            <div className="flex items-center gap-1.5 truncate">
                              <Trophy className="w-3 h-3" />
                              <span className="truncate">{compByIdMap.get(m.competitionId)?.name}</span>
                            </div>
                          )}
                        </div>

                        {/* Debajo a la derecha: Categoría y Letra */}
                        {(() => {
                          const badge = getMatchCategoryBadgeInfo(m, teams);
                          if (!badge) return null;
                          return (
                            <div className="flex items-center gap-1.5 shrink-0 ml-auto" title={badge.fullLabel}>
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 font-bold text-[10px] shadow-sm">
                                <Shield className="w-3 h-3 text-emerald-400 shrink-0" />
                                <span className="font-black uppercase tracking-tight">{badge.category || badge.fullLabel}</span>
                                {badge.letter && (
                                  <span className="px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40 text-[9px] font-black uppercase">
                                    {badge.letter}
                                  </span>
                                )}
                              </span>
                            </div>
                          );
                        })()}
                      </div>
                    </div>
                  );
                })}
                    {displayedHistory.length > visibleEventsHistory.length && (
                      <button
                        type="button"
                        onClick={() => setVisibleEventsLimit(prev => prev + 30)}
                        className="w-full py-3 bg-zinc-900 hover:bg-zinc-800 border border-white/10 rounded-2xl text-xs font-black uppercase tracking-wider text-emerald-400 transition-colors cursor-pointer"
                      >
                        Mostrar más partidos ({displayedHistory.length - visibleEventsHistory.length} restantes)
                      </button>
                    )}
                  </div>
                  );
                })()}
                </div>
              );
          })()}
        </div>
        );

        if (activeCompetitionTab === 'ALL') {
          return (
            <CategoryWindowsTabs
              tabs={eventsCategoryTabs}
              activeFilter={eventsCategoryFilter}
              categoryFilterOptions={categoryFilterOptions}
              onSelectFilter={(id) => {
                setEventsCategoryFilter(id);
                setActiveCompetitionTab('ALL');
              }}
              tooltipPrefix="Mostrar partidos de"
            >
              {eventsCompsCardsSection || (
                <div className="text-center py-12 bg-zinc-900/50 border border-white/5 rounded-3xl p-6 space-y-2">
                  <Trophy className="w-10 h-10 text-zinc-600 mx-auto" />
                  <p className="text-zinc-300 font-bold text-sm">No hay competiciones ni partidos en esta categoría o temporada</p>
                  <p className="text-zinc-500 text-xs">
                    Selecciona otra categoría o temporada arriba, o añade una competición para ver sus partidos.
                  </p>
                </div>
              )}
            </CategoryWindowsTabs>
          );
        }

        const isUnlinkedFriendlyTab = activeCompetitionTab === '__UNLINKED_FRIENDLY__';
        const isUnlinkedOfficialTab = activeCompetitionTab === '__UNLINKED_OFFICIAL__';
        const comp = !isUnlinkedFriendlyTab && !isUnlinkedOfficialTab ? compByIdMap.get(activeCompetitionTab) : undefined;
        const selectedCompHeader = (isUnlinkedFriendlyTab || isUnlinkedOfficialTab) ? (() => {
          const sourceMatches = Array.isArray(matchesForLists) && matchesForLists.length > 0
            ? matchesForLists
            : (Array.isArray(history) ? history : []);
          const bucketMatches = Array.from(
            new Map(
              sourceMatches
                .filter(m =>
                  m &&
                  (!m.competitionId || !compByIdMap.has(m.competitionId)) &&
                  (eventsSeasonFilter === 'ALL' || getMatchSeason(m) === eventsSeasonFilter) &&
                  doesMatchBelongToEventsFilter(m, eventsCategoryFilter, myClubTeamIds) &&
                  (isUnlinkedOfficialTab ? isUnlinkedMatchOfficial(m) : !isUnlinkedMatchOfficial(m))
                )
                .map(m => [m.id, m])
            ).values()
          );
          const playedCount = bucketMatches.filter(isMatchPlayed).length;
          const pendingCount = bucketMatches.filter(isMatchPending).length;
          const activeCatOpt = categoryFilterOptions.find(o => o.id === eventsCategoryFilter);
          const activeCatLabel = activeCatOpt?.label || eventsCategoryFilter.replace(/^cat:/, '');

          return (
            <div className="bg-zinc-900 border border-white/10 rounded-3xl p-5 sm:p-6 space-y-4 shadow-xl">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3.5 border-b border-white/10">
                <button
                  onClick={() => setActiveCompetitionTab('ALL')}
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black text-xs font-black transition-all active:scale-95 cursor-pointer shadow-md w-fit"
                  title="Volver a seleccionar competición"
                >
                  <ChevronLeft className="w-4 h-4 stroke-[3]" />
                  <span>Volver a seleccionar competición</span>
                </button>

                <div className="flex items-center gap-2 text-xs font-bold text-zinc-400">
                  <span className="px-2.5 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 font-bold">
                    {bucketMatches.length} partidos
                  </span>
                  <span className="px-2.5 py-1 rounded-lg bg-blue-500/10 border border-blue-500/20 text-blue-400 font-bold">
                    {playedCount} disputados
                  </span>
                  <span className="px-2.5 py-1 rounded-lg bg-zinc-800 border border-white/10 text-zinc-400 font-bold">
                    {pendingCount} pendientes
                  </span>
                </div>
              </div>

              <div className="flex items-start gap-4">
                <div className={cn(
                  "w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 border",
                  isUnlinkedOfficialTab
                    ? "bg-amber-500/10 border-amber-500/25 text-amber-400"
                    : "bg-sky-500/10 border-sky-500/25 text-sky-400"
                )}>
                  {isUnlinkedOfficialTab ? (
                    <Award className="w-6 h-6 text-amber-400" />
                  ) : (
                    <Users className="w-6 h-6 text-sky-400" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <h2 className="text-lg sm:text-xl font-black text-white leading-snug">
                    {isUnlinkedOfficialTab ? 'Partidos Oficiales' : 'Partidos Amistosos'}
                  </h2>
                  <div className="flex flex-wrap items-center gap-2 mt-2">
                    {activeCatLabel && (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 font-black text-xs shadow-sm">
                        <Shield className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        <span className="uppercase">{activeCatLabel}</span>
                      </span>
                    )}
                    <span className={cn(
                      "inline-flex items-center gap-1 px-2.5 py-1 rounded-xl font-bold text-xs border",
                      isUnlinkedOfficialTab
                        ? "bg-amber-500/10 border-amber-500/25 text-amber-300"
                        : "bg-sky-500/10 border-sky-500/25 text-sky-300"
                    )}>
                      <span>{isUnlinkedOfficialTab ? 'Oficiales · Sin competición' : 'Amistosos · Sin competición'}</span>
                    </span>
                  </div>
                </div>
              </div>
            </div>
          );
        })() : comp ? (() => {
          const compTeam = comp.teamId ? teamsTabMeta.teamMap.get(comp.teamId) || null : null;
          const detectedCat = compTeam 
            ? (compTeam.category || getTeamFullCategoryName(compTeam))
            : extractCompetitionCategory(comp, teams);
          const teamLetter = compTeam?.letter;
          const compMatches = (matchesByCompIdMap.get(comp.id) || []).filter(isClubMatch);
          const playedCount = compMatches.filter(isMatchPlayed).length;
          const pendingCount = compMatches.filter(isMatchPending).length;

          return (
            <div className="bg-zinc-900 border border-white/10 rounded-3xl p-5 sm:p-6 space-y-4 shadow-xl">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3.5 border-b border-white/10">
                <button
                  onClick={() => setActiveCompetitionTab('ALL')}
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black text-xs font-black transition-all active:scale-95 cursor-pointer shadow-md w-fit"
                  title="Volver a seleccionar competición"
                >
                  <ChevronLeft className="w-4 h-4 stroke-[3]" />
                  <span>Volver a seleccionar competición</span>
                </button>

                <div className="flex items-center gap-2 text-xs font-bold text-zinc-400">
                  <span className="px-2.5 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 font-bold">
                    {compMatches.length} partidos
                  </span>
                  <span className="px-2.5 py-1 rounded-lg bg-blue-500/10 border border-blue-500/20 text-blue-400 font-bold">
                    {playedCount} disputados
                  </span>
                  <span className="px-2.5 py-1 rounded-lg bg-zinc-800 border border-white/10 text-zinc-400 font-bold">
                    {pendingCount} pendientes
                  </span>
                </div>
              </div>

              <div className="flex items-start gap-4">
                <div className="w-12 h-12 bg-emerald-500/10 border border-emerald-500/20 rounded-2xl flex items-center justify-center text-emerald-400 shrink-0">
                  {compTeam?.logoUrl ? (
                    <img src={compTeam.logoUrl} alt={compTeam.name} className="w-8 h-8 object-contain drop-shadow" />
                  ) : (
                    <Trophy className="w-6 h-6 text-emerald-400" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <h2 className="text-lg sm:text-xl font-black text-white leading-snug">
                    {comp.name}
                  </h2>
                  <div className="flex flex-wrap items-center gap-2 mt-2">
                    {(detectedCat || compTeam) && (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 font-black text-xs shadow-sm">
                        <Shield className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        <span className="uppercase">{detectedCat || compTeam?.name}</span>
                        {teamLetter && (
                          <span className="px-1.5 py-0.2 rounded bg-amber-500/25 text-amber-200 border border-amber-500/50 text-[10px] font-black uppercase">
                            {teamLetter.toUpperCase()}
                          </span>
                        )}
                      </span>
                    )}
                    {comp.division && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-blue-500/10 border border-blue-500/20 text-blue-400 font-bold text-xs">
                        <Layers className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                        <span>{comp.division}</span>
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          );
        })() : null;

        return (
          <>
            {selectedCompHeader}
            {eventsMatchesSection}
          </>
        );
      })()}
    </motion.div>
  );
};
