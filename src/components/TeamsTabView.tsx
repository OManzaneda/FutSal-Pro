import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ArrowRightLeft,
  BarChart3,
  Calendar,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Edit2,
  FileText,
  History,
  Info,
  Layers,
  Layout,
  MapPin,
  Plus,
  RefreshCw,
  Shield,
  Shirt,
  Sparkles,
  Star,
  Stethoscope,
  Tag,
  Trash2,
  Trophy,
  Undo2,
  Users,
} from 'lucide-react';
import {
  ClubProfile,
  Competition,
  DEFAULT_TEAM_CATEGORIES,
  LiveAvatarSettings,
  Match,
  PLAYER_STATUS_LABELS,
  POSITION_LABELS,
  Player,
  PlayerStatus,
  Team,
  CategoryFilterOption,
  doesCompetitionMatchCategoryFilter,
  getCleanBaseName,
  getEffectivePlayerDisplayStatus,
  getTeamCategoryWithLetter,
  isPlayerInjured,
  normalizePlayerPosition,
  getNormalizedClubKey,
  getNormalizedCategoryKey,
  toCanonicalTeamCategory,
  extractCompetitionCategory,
} from '../types';
import { getCompetitionSeason } from '../lib/seasonUtils';
import { cn } from '../lib/utils';
import { safeLocalStorage } from '../lib/storage';
import { getAvatarText } from '../lib/playerNameUtils';
import { extractTeamLetter, resolveTeamKitsForEdit } from '../lib/kitUtils';
import { isMixedOriginFemalePlayer, resolveTeamSeason } from '../lib/loanRules';
import { resolveValidFcfId } from '../lib/playerDeduplication';
import { arePlayersMatchingByNameAndSurname, isRestTeamName } from '../lib/teamDeduplication';
import { TeamLeagueActaSummary } from '../lib/leagueActaAttendance';
import { CategoryWindowsTabs } from './CategoryWindowsTabs';
import { PlayerAvatar } from './PlayerAvatar';
import { KitDisplay } from './KitDisplay';
import { STANDARD_FORMATIONS } from '../lib/standardFormations';
import { resolveTacticsForPitchView } from './FutsalHalfPitchMarkings';

export interface TeamsTabViewProps {
  t: any;
  clubProfile: any;
  teams: any;
  players: any;
  competitions: any;
  history: any;
  matchesForLists: any;
  matchesByCompIdMap: any;
  teamsMatchingHeaderFilters: any;
  teamsTabMeta: any;
  allTeamSeasons: any;
  teamCategoryTabs: any;
  categoryFilterOptions: any;
  playersByTeamLookup: any;
  matchCountByTeamId: any;
  leagueActaAttendanceByTeam: any;
  teamFilter: any;
  setTeamFilter: any;
  selectedTeamSeasonTab: any;
  setSelectedTeamSeasonTab: any;
  selectedTeamCategoryTab: any;
  setSelectedTeamCategoryTab: any;
  selectedRivalGroupCategory: any;
  setSelectedRivalGroupCategory: any;
  collapsedRivalClubs: any;
  setCollapsedRivalClubs: any;
  visibleRivalGroupsLimit: any;
  setVisibleRivalGroupsLimit: any;
  liveAvatarSettings: any;
  setLiveAvatarSettings: any;
  isAutoUpdatingRoster: any;
  syncingTeamLeaguesId: any;
  isSyncingLoans: any;
  handleOpenDeduplicationModal: any;
  handleAutoUpdateRosterFromFcf: any;
  handleSyncTeamLeaguesAndInfoFromFcf: any;
  handleSyncAllLoans: any;
  handleOpenAddPlayer: any;
  openEditPlayerModal: any;
  handleReturnPlayer: any;
  syncRivalCategoriesWithMyTeams: any;
  deleteTeamsBatch: any;
  toggleTeamFavorite: any;
  setActiveTab: any;
  setActiveCompetitionsPageTab: any;
  setAddCategoryModalTeam: any;
  setConfirmation: any;
  setCurrentTactics: any;
  setEditingCompetition: any;
  setGenerateAllRivalCategories: any;
  setIsAddingPlayer: any;
  setIsAddingTeam: any;
  setIsBulkDeleteTeamsModalOpen: any;
  setIsClubAuditModalOpen: any;
  setIsEditingTeam: any;
  setIsLoanManagementModalOpen: any;
  setIsLocationModalOpen: any;
  setIsLogoSelectorOpen: any;
  setIsRivalTeam: any;
  setIsTacticsEditorOpen: any;
  setIsTeamFavorite: any;
  setIsTransferModalOpen: any;
  setIsWeekendSummaryModalOpen: any;
  setLoanInitialTargetTeamId: any;
  setModalCustomCategoryInput: any;
  setModalIsCustomCategory: any;
  setModalSelectedCategory: any;
  setModalSelectedSeason: any;
  setNewCompetitionName: any;
  setNewCompetitionTeamId: any;
  setNewPlayerTeamId: any;
  setNewTeamAlias: any;
  setNewTeamAvatarDisplayMode: any;
  setNewTeamCategory: any;
  setNewTeamCity: any;
  setNewTeamCoordinates: any;
  setNewTeamDivision: any;
  setNewTeamFcfClubCode: any;
  setNewTeamFcfClubId: any;
  setNewTeamFcfGroupId: any;
  setNewTeamFcfTeamId: any;
  setNewTeamGoogleMapsUrl: any;
  setNewTeamKits: any;
  setNewTeamLatitude: any;
  setNewTeamLetter: any;
  setNewTeamLongitude: any;
  setNewTeamName: any;
  setNewTeamPostalCode: any;
  setNewTeamProvince: any;
  setNewTeamSeason: any;
  setNewTeamStreetAddress: any;
  setNewTeamVenue: any;
  setReportConfig: any;
  setSelectedAuditTeam: any;
  setTeamLogo: any;
  setTeamTactics: any;
  setTechnicalTeam: any;
  renderPlayerStatusIcon: any;
  getPlayerStatusText: any;
  isPlayerActivelyLoanedOutFromTeam: any;
  findActiveLoanCounterpart: any;
  doesTeamMatchFilterCategory: any;
  expandedTeamId: any;
  setExpandedTeamId: any;
  expandedRivalMatchesTeamId: any;
  setExpandedRivalMatchesTeamId: any;
  teamTactics: any;
  setSelectedTeamForAliases: any;
  match: any;
  pitchView?: 'full' | 'half';
  setCompetitionsCategoryFilter: any;
  setCompetitionsSeasonFilter: any;
}

export const TeamsTabView: React.FC<TeamsTabViewProps> = ({
  t,
  clubProfile,
  teams,
  players,
  competitions,
  history,
  matchesForLists,
  matchesByCompIdMap,
  teamsMatchingHeaderFilters,
  teamsTabMeta,
  allTeamSeasons,
  teamCategoryTabs,
  categoryFilterOptions,
  playersByTeamLookup,
  matchCountByTeamId,
  leagueActaAttendanceByTeam,
  teamFilter,
  setTeamFilter,
  selectedTeamSeasonTab,
  setSelectedTeamSeasonTab,
  selectedTeamCategoryTab,
  setSelectedTeamCategoryTab,
  selectedRivalGroupCategory,
  setSelectedRivalGroupCategory,
  collapsedRivalClubs,
  setCollapsedRivalClubs,
  visibleRivalGroupsLimit,
  setVisibleRivalGroupsLimit,
  liveAvatarSettings,
  setLiveAvatarSettings,
  isAutoUpdatingRoster,
  syncingTeamLeaguesId,
  isSyncingLoans,
  handleOpenDeduplicationModal,
  handleAutoUpdateRosterFromFcf,
  handleSyncTeamLeaguesAndInfoFromFcf,
  handleSyncAllLoans,
  handleOpenAddPlayer,
  openEditPlayerModal,
  handleReturnPlayer,
  syncRivalCategoriesWithMyTeams,
  deleteTeamsBatch,
  toggleTeamFavorite,
  setActiveTab,
  setActiveCompetitionsPageTab,
  setCompetitionsCategoryFilter,
  setCompetitionsSeasonFilter,
  setAddCategoryModalTeam,
  setConfirmation,
  setCurrentTactics,
  setEditingCompetition,
  setGenerateAllRivalCategories,
  setIsAddingPlayer,
  setIsAddingTeam,
  setIsBulkDeleteTeamsModalOpen,
  setIsClubAuditModalOpen,
  setIsEditingTeam,
  setIsLoanManagementModalOpen,
  setIsLocationModalOpen,
  setIsLogoSelectorOpen,
  setIsRivalTeam,
  setIsTacticsEditorOpen,
  setIsTeamFavorite,
  setIsTransferModalOpen,
  setIsWeekendSummaryModalOpen,
  setLoanInitialTargetTeamId,
  setModalCustomCategoryInput,
  setModalIsCustomCategory,
  setModalSelectedCategory,
  setModalSelectedSeason,
  setNewCompetitionName,
  setNewCompetitionTeamId,
  setNewPlayerTeamId,
  setNewTeamAlias,
  setNewTeamAvatarDisplayMode,
  setNewTeamCategory,
  setNewTeamCity,
  setNewTeamCoordinates,
  setNewTeamDivision,
  setNewTeamFcfClubCode,
  setNewTeamFcfClubId,
  setNewTeamFcfGroupId,
  setNewTeamFcfTeamId,
  setNewTeamGoogleMapsUrl,
  setNewTeamKits,
  setNewTeamLatitude,
  setNewTeamLetter,
  setNewTeamLongitude,
  setNewTeamName,
  setNewTeamPostalCode,
  setNewTeamProvince,
  setNewTeamSeason,
  setNewTeamStreetAddress,
  setNewTeamVenue,
  setReportConfig,
  setSelectedAuditTeam,
  setTeamLogo,
  setTeamTactics,
  setTechnicalTeam,
  renderPlayerStatusIcon,
  getPlayerStatusText,
  isPlayerActivelyLoanedOutFromTeam,
  findActiveLoanCounterpart,
  doesTeamMatchFilterCategory,
  expandedTeamId,
  setExpandedTeamId,
  expandedRivalMatchesTeamId,
  setExpandedRivalMatchesTeamId,
  teamTactics,
  setSelectedTeamForAliases,
  match,
  pitchView = 'half',
}) => {
  const [playerStatusTabByTeam, setPlayerStatusTabByTeam] = useState<Record<string, 'active' | 'inactive' | 'all'>>({});

  const handleOpenCompetitionFromTeam = (comp: Competition, allMatchesList: Match[]) => {
    const compCat = comp.category || extractCompetitionCategory(comp, teams);
    if (compCat) {
      const targetKey = getNormalizedCategoryKey(compCat);
      const catOpt = categoryFilterOptions.find(
        o => o.id.startsWith('cat:') && (getNormalizedCategoryKey(o.category) === targetKey || o.id === `cat:${compCat}`)
      );
      if (catOpt) setCompetitionsCategoryFilter(catOpt.id);
      else setCompetitionsCategoryFilter(`cat:${compCat}`);
    } else {
      setCompetitionsCategoryFilter('ALL');
    }
    const compSeason = getCompetitionSeason(comp, teams, allMatchesList);
    if (compSeason) setCompetitionsSeasonFilter(compSeason);
    else setCompetitionsSeasonFilter('ALL');

    setActiveCompetitionsPageTab(comp.id);
    setActiveTab('competitions');
  };

  return (
    <motion.div
      key="teams"
      initial={{ opacity: 0, x: -20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 20 }}
      className="pt-8 space-y-5 pb-28 sm:pb-32"
    >
      <header className="space-y-3 pb-1">
        {/* 1a línea: Título "Equipos" + selector de temporada en esquina superior derecha */}
        <div className="flex items-center justify-between gap-2">
          <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight truncate">{t('teams')}</h1>

          {/* Season Selector Filter in top-right corner */}
          <div className="relative flex items-center min-w-0 w-36 sm:w-44 shrink-0">
            <div className="absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none text-blue-400 flex items-center">
              <Calendar className="w-3.5 h-3.5" />
            </div>
            <select
              value={selectedTeamSeasonTab}
              onChange={(e) => setSelectedTeamSeasonTab(e.target.value)}
              aria-label="Filtrar equipos por temporada"
              className="w-full appearance-none bg-zinc-900/90 hover:bg-zinc-800/90 border border-white/10 hover:border-blue-500/50 rounded-xl pl-8 pr-7 py-1.5 text-xs font-bold text-white focus:outline-none focus:ring-2 focus:ring-blue-500/40 transition-all cursor-pointer shadow-sm"
            >
              {allTeamSeasons.map((season) => {
                const count = teamsTabMeta.seasonCounts[season] || 0;
                return (
                  <option
                    key={`TEAM_SEASON_FILTER_${season}`}
                    value={season}
                    className="bg-zinc-900 text-white py-1.5"
                  >
                    {season === 'Todas' ? `Todas (${count})` : `${season} (${count})`}
                  </option>
                );
              })}
            </select>
            <div className="absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none text-zinc-400">
              <ChevronDown className="w-3.5 h-3.5" />
            </div>
          </div>
        </div>

        {/* 2a línea: Club / Rivales, Nuevo equipo, Borrar Equipos */}
        <div className="flex items-center gap-2.5 flex-wrap">
          {/* Segmented Local / Rivales Switch */}
          <div className="flex bg-zinc-900 p-1 rounded-2xl border border-white/10 shadow-sm shrink-0">
              <button 
                onClick={() => {
                  setTeamFilter('local');
                  const filtered = teams.filter(t => !t.isRival).sort((a, b) => {
                    const aFav = !!a.isFavorite;
                    const bFav = !!b.isFavorite;
                    if (aFav && !bFav) return -1;
                    if (!aFav && bFav) return 1;
                    return a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
                  });
                  if (filtered.length > 0) setExpandedTeamId(filtered[0].id);
                }}
                className={cn(
                  "px-3 py-1.5 rounded-xl text-xs font-black transition-all flex items-center gap-1.5",
                  teamFilter === 'local' 
                    ? "bg-emerald-500 text-black shadow-md shadow-emerald-500/20" 
                    : "text-zinc-400 hover:text-white"
                )}
              >
                <span>{t('club') || 'Club'}</span>
                <span className={cn(
                  "px-1.5 py-0.2 rounded-md text-[10px] font-black",
                  teamFilter === 'local' ? "bg-black/20 text-black" : "bg-zinc-800 text-zinc-400"
                )}>
                  {teamsTabMeta.localCount}
                </span>
              </button>

              <button 
                onClick={() => {
                  setTeamFilter('rival');
                  const filtered = teams.filter(t => t.isRival).sort((a, b) => {
                    const aFav = !!a.isFavorite;
                    const bFav = !!b.isFavorite;
                    if (aFav && !bFav) return -1;
                    if (!aFav && bFav) return 1;
                    return a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
                  });
                  if (filtered.length > 0) setExpandedTeamId(filtered[0].id);
                }}
                className={cn(
                  "px-3 py-1.5 rounded-xl text-xs font-black transition-all flex items-center gap-1.5",
                  teamFilter === 'rival' 
                    ? "bg-emerald-500 text-black shadow-md shadow-emerald-500/20" 
                    : "text-zinc-400 hover:text-white"
                )}
              >
                <span>{t('rivals')}</span>
                <span className={cn(
                  "px-1.5 py-0.2 rounded-md text-[10px] font-black",
                  teamFilter === 'rival' ? "bg-black/20 text-black" : "bg-zinc-800 text-zinc-400"
                )}>
                  {teamsTabMeta.rivalCount}
                </span>
              </button>
            </div>

            {/* Nuevo equipo Button */}
            <button 
              onClick={() => {
                setIsEditingTeam(null);
                setNewTeamName('');
                setNewTeamAlias('');
                setNewTeamDivision('');
                setNewTeamFcfClubId('');
                setNewTeamFcfClubCode('');
                setNewTeamVenue('');
                setNewTeamStreetAddress('');
                setNewTeamCity('');
                setNewTeamLatitude(undefined);
                setNewTeamLongitude(undefined);
                setNewTeamGoogleMapsUrl('');
                setNewTeamCoordinates('');
                setIsLocationModalOpen(false);
                setIsLogoSelectorOpen(false);
                setNewTeamCategory('Senior');
                setNewTeamLetter('');
                setNewTeamSeason('2026-2027');
                setNewTeamAvatarDisplayMode('fullName');
                setGenerateAllRivalCategories(false);
                setIsRivalTeam(teamFilter === 'rival');
                setIsTeamFavorite(false);
                setTeamLogo(null);
                setTeamTactics([]);
                setTechnicalTeam([]);
                setNewTeamKits(resolveTeamKitsForEdit(null, teamFilter === 'rival', clubProfile));
                setIsAddingTeam(true);
              }}
              className="px-3.5 py-1.5 sm:px-4 sm:py-2 bg-emerald-500 hover:bg-emerald-400 text-black font-black rounded-xl transition-all shadow-md shadow-emerald-500/20 flex items-center justify-center gap-1.5 text-xs active:scale-95 shrink-0"
              title={t('newTeam')}
            >
              <Plus className="w-3.5 h-3.5 stroke-[3]" />
              <span>{t('newTeam')}</span>
            </button>

            {/* Borrar Masivamente Button */}
            <button
              onClick={() => setIsBulkDeleteTeamsModalOpen(true)}
              className="px-3 py-1.5 sm:px-3.5 sm:py-2 bg-red-500/15 hover:bg-red-500/25 text-red-400 hover:text-red-300 font-black rounded-xl transition-all border border-red-500/30 flex items-center justify-center gap-1.5 text-xs active:scale-95 shrink-0 shadow-sm cursor-pointer"
              title="Eliminar equipos masivamente según los filtros de temporada, categoría y tipo"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Borrar Equipos</span>
              {teamsMatchingHeaderFilters.length > 0 && (
                <span className="px-1.5 py-0.2 rounded-md text-[10px] font-black bg-red-500/25 text-red-200 border border-red-500/30">
                  {teamsMatchingHeaderFilters.length}
                </span>
              )}
            </button>
        </div>

        {/* 3a línea: traspasar, cesiones, informe, tácticas */}
        <div className="flex items-center gap-2 flex-wrap">
          {teamFilter === 'local' ? (
            <>
              <button 
                onClick={() => setIsTransferModalOpen(true)}
                className="bg-zinc-900 hover:bg-zinc-800 text-emerald-400 hover:text-emerald-300 font-bold px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-xl flex items-center gap-1.5 transition-all text-xs border border-emerald-500/20 active:scale-95 shrink-0 shadow-sm"
                title="Traspasar"
              >
                <ArrowRightLeft className="w-3.5 h-3.5" />
                <span>Traspasar</span>
              </button>

              <button 
                onClick={() => {
                  setLoanInitialTargetTeamId('');
                  setIsLoanManagementModalOpen(true);
                }}
                className="bg-zinc-900 hover:bg-zinc-800 text-cyan-400 hover:text-cyan-300 font-bold px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-xl flex items-center gap-1.5 transition-all text-xs border border-cyan-500/20 active:scale-95 shrink-0 shadow-sm cursor-pointer"
                title="Cesiones (Activas, Disponibles y Nueva Cesión)"
              >
                <ArrowRightLeft className="w-3.5 h-3.5" />
                <span>Cesiones</span>
              </button>

              <button 
                onClick={() => { void handleSyncAllLoans(); }}
                disabled={isSyncingLoans}
                className="bg-zinc-900 hover:bg-zinc-800 text-sky-400 hover:text-sky-300 font-bold px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-xl flex items-center gap-1.5 transition-all text-xs border border-sky-500/25 active:scale-95 shrink-0 shadow-sm cursor-pointer disabled:opacity-60"
                title="Recuperar jugadores según actas y sincronizar cesiones del club"
              >
                <RefreshCw className={cn("w-3.5 h-3.5", isSyncingLoans && "animate-spin")} />
                <span>{isSyncingLoans ? 'Sincronizando...' : 'Sincr. Cesiones'}</span>
              </button>

              <button 
                onClick={() => setIsWeekendSummaryModalOpen(true)}
                className="bg-zinc-900 hover:bg-zinc-800 text-emerald-300 hover:text-emerald-200 font-bold px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-xl flex items-center gap-1.5 transition-all text-xs border border-emerald-500/25 active:scale-95 shrink-0 shadow-sm cursor-pointer"
                title="Resumen de jornada de todos los equipos del club por fin de semana"
              >
                <Calendar className="w-3.5 h-3.5 text-emerald-400" />
                <span>Resumen Jornada</span>
              </button>

              <button 
                onClick={() => setReportConfig({ type: 'teams' })}
                className="px-3 py-1.5 sm:px-3.5 sm:py-2 bg-zinc-900 hover:bg-zinc-800 text-zinc-200 hover:text-white font-bold rounded-xl flex items-center gap-1.5 transition-all text-xs border border-white/10 active:scale-95 shadow-sm"
                title={t('report')}
              >
                <BarChart3 className="w-3.5 h-3.5 text-zinc-400" />
                <span>{t('report')}</span>
              </button>

              <button 
                onClick={() => {
                  setIsEditingTeam(null);
                  setCurrentTactics(
                    resolveTacticsForPitchView({ tactics: teamTactics }, pitchView, STANDARD_FORMATIONS[0].positions)
                  );
                  setIsTacticsEditorOpen(true);
                }}
                className="px-3.5 py-1.5 sm:px-4 sm:py-2 bg-zinc-900 hover:bg-zinc-800 text-purple-400 hover:text-purple-300 font-bold rounded-xl flex items-center justify-center gap-1.5 text-xs border border-purple-500/20 active:scale-95 shrink-0 shadow-sm"
                title={t('tacticalPositions') || "Posiciones Tácticas"}
              >
                <Layout className="w-3.5 h-3.5 text-purple-400" />
                <span>Tácticas</span>
              </button>

              <button 
                onClick={() => handleOpenDeduplicationModal('all_local')}
                className="px-3.5 py-1.5 sm:px-4 sm:py-2 bg-zinc-900 hover:bg-zinc-800 text-amber-400 hover:text-amber-300 font-bold rounded-xl flex items-center justify-center gap-1.5 text-xs border border-amber-500/20 active:scale-95 shrink-0 shadow-sm cursor-pointer"
                title="Detectar y unificar jugadores duplicados en equipos locales"
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                <span>Detectar Duplicados</span>
              </button>
            </>
          ) : (
            <>
              <button 
                onClick={() => {
                  const baseNames = teamsTabMeta.rivalBaseNames;
                  const anyExpanded = baseNames.some(bn => collapsedRivalClubs[bn] === false);
                  const nextState: Record<string, boolean> = {};
                  baseNames.forEach(bn => {
                    nextState[bn] = anyExpanded;
                  });
                  setCollapsedRivalClubs(nextState);
                }}
                className="bg-zinc-900 hover:bg-zinc-800 text-zinc-300 font-bold px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-xl flex items-center gap-1.5 transition-all text-xs border border-white/10 shrink-0 active:scale-95 shadow-sm"
                title="Plegar o desplegar todos los clubes rivales"
              >
                {(() => {
                  const anyExpanded = teamsTabMeta.rivalBaseNames.some(bn => collapsedRivalClubs[bn] === false);
                  return (
                    <>
                      {anyExpanded ? (
                        <ChevronUp className="w-3.5 h-3.5 text-zinc-400" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5 text-zinc-400" />
                      )}
                      <span>
                        {anyExpanded ? "Plegar" : "Desplegar"}
                      </span>
                    </>
                  );
                })()}
              </button>

              <button 
                onClick={() => syncRivalCategoriesWithMyTeams(true)}
                className="bg-red-500/10 hover:bg-red-500/20 text-red-300 font-bold px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-xl flex items-center gap-1.5 transition-all text-xs border border-red-500/30 shrink-0 active:scale-95 shadow-sm"
                title="Sincronizar categorías de mis equipos con todos los rivales"
              >
                <RefreshCw className="w-3.5 h-3.5 text-red-400" />
                <span>Sincronizar</span>
              </button>

              <button 
                onClick={() => setReportConfig({ type: 'teams' })}
                className="px-3 py-1.5 sm:px-3.5 sm:py-2 bg-zinc-900 hover:bg-zinc-800 text-zinc-200 hover:text-white font-bold rounded-xl flex items-center gap-1.5 transition-all text-xs border border-white/10 active:scale-95 shadow-sm"
                title={t('report')}
              >
                <BarChart3 className="w-3.5 h-3.5 text-zinc-400" />
                <span>{t('report')}</span>
              </button>

              <button 
                onClick={() => handleOpenDeduplicationModal('all_rival')}
                className="px-3.5 py-1.5 sm:px-4 sm:py-2 bg-zinc-900 hover:bg-zinc-800 text-amber-400 hover:text-amber-300 font-bold rounded-xl flex items-center justify-center gap-1.5 text-xs border border-amber-500/20 active:scale-95 shrink-0 shadow-sm cursor-pointer"
                title="Detectar y unificar jugadores duplicados en equipos rivales"
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                <span>Detectar Duplicados</span>
              </button>
            </>
          )}
        </div>
      </header>

      <div className="-mx-2 sm:-mx-4 md:-mx-6">
      <CategoryWindowsTabs
        tabs={teamCategoryTabs}
        activeFilter={selectedTeamCategoryTab}
        categoryFilterOptions={[]}
        onSelectFilter={(id) => setSelectedTeamCategoryTab(id)}
        tooltipPrefix="Mostrar equipos de"
        tabsWrapperClassName="px-1 sm:px-2"
        subTeamsClassName="px-2 sm:px-4"
        panelClassName="px-0 sm:px-0 py-2 sm:py-3 rounded-none sm:rounded-none border-x-0 space-y-3"
      >
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-3 xl:gap-2">
        {(() => {
          if (teamFilter === 'local') {
            const filteredTeams = teams.filter(t =>
              !t.isRival &&
              (selectedTeamSeasonTab === 'Todas' || (t.season || '2026-2027') === selectedTeamSeasonTab) &&
              doesTeamMatchFilterCategory(t, selectedTeamCategoryTab)
            );
            const sortedTeams = [...filteredTeams].sort((a, b) => {
              const aFav = !!a.isFavorite;
              const bFav = !!b.isFavorite;
              if (aFav && !bFav) return -1;
              if (!aFav && bFav) return 1;
              const aSeason = a.season || '2026-2027';
              const bSeason = b.season || '2026-2027';
              if (aSeason !== bSeason) {
                return bSeason.localeCompare(aSeason);
              }
              return a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
            });

            if (sortedTeams.length === 0) {
              return (
                <div className="col-span-full flex flex-col items-center justify-center py-20 space-y-6">
                  <div className="w-20 h-20 bg-zinc-800 rounded-full flex items-center justify-center">
                    <Users className="w-10 h-10 text-zinc-600" />
                  </div>
                  <div className="text-center">
                    <h3 className="text-xl font-bold mb-2">{t('noTeams')}</h3>
                    <p className="text-zinc-500 max-w-xs mx-auto">{t('noTeamsDesc')}</p>
                  </div>
                </div>
              );
            }

            return sortedTeams.map((team) => {
              const cleanBase = getCleanBaseName(team.name);
              const teamActaSummary = leagueActaAttendanceByTeam.get(team.id);
              const totalLeagueActas = teamActaSummary?.totalActas || 0;

              return (
                <React.Fragment key={team.id}>

                  <div className="bg-zinc-950/60 border-y border-x-0 border-white/10 rounded-none pt-3 sm:pt-4 pb-2 space-y-3 relative group shadow-sm transition-all">
                    <div className="flex items-start gap-3 sm:gap-4 w-full px-2.5 sm:px-4">
                      <div className="flex flex-col items-center gap-1.5 shrink-0">
                        <div 
                          className="w-16 h-16 sm:w-20 sm:h-20 flex items-center justify-center text-2xl font-black cursor-pointer hover:scale-105 transition-transform shrink-0"
                          onClick={() => setExpandedTeamId(expandedTeamId === team.id ? null : team.id)}
                        >
                          {team.logoUrl ? (
                            <img src={team.logoUrl} className="w-full h-full object-contain drop-shadow-md" referrerPolicy="no-referrer" alt="" />
                          ) : (
                            <div className="w-full h-full rounded-2xl bg-zinc-800 flex items-center justify-center text-emerald-400 font-black text-xl sm:text-2xl">
                              {cleanBase[0] || 'E'}
                            </div>
                          )}
                        </div>
                        <button 
                          onClick={(e) => {
                            e.stopPropagation();
                            setExpandedTeamId(expandedTeamId === team.id ? null : team.id);
                          }}
                          className="w-14 sm:w-16 py-1 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white rounded-lg transition-all border border-white/10 flex items-center justify-center shadow-sm"
                          title={expandedTeamId === team.id ? "Plegar ficha" : "Desplegar ficha"}
                        >
                          {expandedTeamId === team.id ? (
                            <ChevronUp className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                          ) : (
                            <ChevronDown className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                          )}
                        </button>
                      </div>

                      <div className="flex flex-col min-w-0 flex-1 py-0.5">
                        <div 
                          className="min-w-0 cursor-pointer group/header"
                          onClick={() => setExpandedTeamId(expandedTeamId === team.id ? null : team.id)}
                        >
                          <div className="flex items-center gap-2 flex-wrap">
                            <h2 className="text-base sm:text-lg md:text-xl font-black text-white group-hover/header:text-emerald-500 transition-colors line-clamp-2 break-words" title={cleanBase}>
                              {team.alias ? team.alias : cleanBase}
                            </h2>

                            {/* Temporada badge */}
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg font-mono font-black text-xs bg-blue-500/20 text-blue-300 border border-blue-500/40 shadow-sm" title={`Temporada: ${team.season || '2026-2027'}`}>
                              <Calendar className="w-3 h-3 text-blue-400 shrink-0" />
                              <span>{team.season || '2026-2027'}</span>
                            </span>

                            {/* Categoría badge */}
                            {team.category && (
                              <span className={cn(
                                "inline-flex items-center px-2 py-0.5 rounded-lg font-black text-[10px] uppercase tracking-wider shadow-sm border",
                                /femeni|femenino|femenin|dona/i.test(team.category)
                                  ? "bg-fuchsia-500/20 text-fuchsia-300 border-fuchsia-500/40"
                                  : "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                              )}>
                                {team.category}
                              </span>
                            )}

                            {/* Letra badge */}
                            {team.letter && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-amber-500/20 text-amber-300 border border-amber-500/40 rounded-lg font-black text-[10px] uppercase tracking-wider shadow-sm">
                                <Tag className="w-3 h-3 text-amber-400 shrink-0" />
                                {team.letter}
                              </span>
                            )}

                            {/* División badge */}
                            {team.division && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-blue-500/15 text-blue-300 border border-blue-500/30 rounded-lg font-black text-[10px] uppercase tracking-wider shadow-sm" title={`División: ${team.division}`}>
                                <Layers className="w-2.5 h-2.5 text-blue-400 shrink-0" />
                                <span>{team.division}</span>
                              </span>
                            )}

                            {/* Actas de liga en la temporada actual */}
                            <span
                              className="inline-flex items-center gap-1 px-2 py-0.5 bg-cyan-500/15 text-cyan-300 border border-cyan-500/30 rounded-lg font-black text-[10px] uppercase tracking-wider shadow-sm"
                              title={`Actas FCF de liga registradas en la temporada ${teamActaSummary?.season || team.season || '2026-2027'}: ${totalLeagueActas}`}
                            >
                              <FileText className="w-3 h-3 text-cyan-400 shrink-0" />
                              <span>{totalLeagueActas} {totalLeagueActas === 1 ? 'Acta Liga' : 'Actas Liga'}</span>
                            </span>

                            {team.alias && cleanBase.toLowerCase() !== team.alias.toLowerCase() && (
                              <span className="text-xs text-zinc-400 font-bold px-2 py-0.5 rounded-md bg-white/5 border border-white/10 truncate" title={`Club base: ${cleanBase}`}>
                                Club: {cleanBase}
                              </span>
                            )}
                          </div>
                        </div>

                      {/* Botones de acción del equipo (bajados por debajo del alias y nombre) */}
                      <div className="flex items-center gap-1.5 flex-wrap mt-2.5" onClick={(e) => e.stopPropagation()}>
                        <button 
                          onClick={() => handleOpenAddPlayer(team.id)}
                          className="px-2.5 py-1.5 bg-emerald-500 hover:bg-emerald-400 text-black font-black rounded-lg transition-all shadow-md shadow-emerald-500/20 flex items-center justify-center gap-1 text-xs cursor-pointer active:scale-95 shrink-0"
                          title={t('addPlayer')}
                        >
                          <Plus className="w-3.5 h-3.5 stroke-[3]" />
                          <span>{t('addPlayer')}</span>
                        </button>

                        <button 
                          onClick={() => setSelectedTeamForAliases(team)}
                          className="p-1.5 bg-amber-500/10 hover:bg-amber-500/20 rounded-lg transition-colors text-amber-400 hover:text-amber-300 border border-amber-500/20 shrink-0 relative"
                          title="Selector de Nombre / Alias del Equipo"
                        >
                          <Tag className="w-4 h-4" />
                          {team.aliases && team.aliases.length > 1 && (
                            <span className="absolute -top-1.5 -right-1.5 w-4 h-4 bg-amber-500 text-black text-[9px] font-black rounded-full flex items-center justify-center shadow-sm">
                              {team.aliases.length}
                            </span>
                          )}
                        </button>

                        <button 
                          onClick={() => {
                            setReportConfig({ type: 'team', teamId: team.id });
                          }}
                          className="p-1.5 bg-zinc-800 hover:bg-white/10 rounded-lg transition-colors text-zinc-400 hover:text-emerald-500 border border-white/5 shrink-0"
                          title={t('report')}
                        >
                          <BarChart3 className="w-4 h-4" />
                        </button>

                        <button 
                          onClick={() => {
                            setIsEditingTeam(team.id);
                            setCurrentTactics(
                              resolveTacticsForPitchView(team, pitchView, STANDARD_FORMATIONS[0].positions)
                            );
                            setIsTacticsEditorOpen(true);
                          }}
                          className="p-1.5 bg-zinc-800 hover:bg-white/10 rounded-lg transition-colors text-zinc-400 hover:text-purple-500 border border-white/5 shrink-0"
                          title={t('tacticalPositions')}
                        >
                          <Layout className="w-4 h-4" />
                        </button>

                        <button 
                          onClick={() => {
                            setIsEditingTeam(team.id);
                            setNewTeamName(getCleanBaseName(team.name));
                            setNewTeamAlias(team.alias || '');
                            setNewTeamDivision(team.division || '');
                            setNewTeamFcfClubId(team.fcfClubId || team.fcfClubCode || (team as any).clubId || '');
                            setNewTeamFcfClubCode(team.fcfClubCode || team.fcfClubId || (team as any).clubId || '');
                            setNewTeamFcfTeamId(team.fcfTeamId || team.codequipo || (team as any).idEquipo || '');
                            setNewTeamFcfGroupId(team.fcfGroupId || team.grupId || (team as any).idGrupo || '');
                            setNewTeamVenue(team.venue || '');
                            setNewTeamStreetAddress(team.streetAddress || '');
                            setNewTeamPostalCode(team.postalCode || '');
                            setNewTeamCity(team.city || '');
                            setNewTeamProvince(team.province || '');
                            setNewTeamLatitude(team.latitude);
                            setNewTeamLongitude(team.longitude);
                            setNewTeamGoogleMapsUrl(team.googleMapsUrl || '');
                            setNewTeamCoordinates(team.coordinates || (team.latitude != null && team.longitude != null ? `${team.latitude.toFixed(5)}, ${team.longitude.toFixed(5)}` : ''));
                            setIsLocationModalOpen(false);
                            setIsLogoSelectorOpen(false);
                            setNewTeamCategory(toCanonicalTeamCategory(team.category || 'Senior'));
                            setNewTeamAvatarDisplayMode(team.avatarDisplayMode || 'fullName');
                            const detectedLetter = team.letter || (team as any).letra_equipo || (team.name ? (team.name.match(/\b([A-F])\b$/i)?.[1]?.toUpperCase()) : '');
                            setNewTeamLetter(detectedLetter || '');
                            setNewTeamSeason(resolveTeamSeason(team, competitions, matchesForLists));
                            setGenerateAllRivalCategories(false);
                            setIsRivalTeam(!!team.isRival);
                            setIsTeamFavorite(!!team.isFavorite);
                            setTeamLogo(team.logoUrl || null);
                            setTechnicalTeam(team.technicalTeam || []);
                            setTeamTactics(team.tactics && team.tactics.length > 0 ? team.tactics : STANDARD_FORMATIONS[0].positions);
                            setNewTeamKits(resolveTeamKitsForEdit(team, !!team.isRival, clubProfile));
                            setIsAddingTeam(true);
                          }}
                          className="px-2.5 py-1.5 bg-blue-600 hover:bg-blue-500 text-white font-black rounded-lg transition-all shadow-md shadow-blue-600/20 flex items-center justify-center gap-1 text-xs cursor-pointer active:scale-95 shrink-0"
                          title={t("editName") || "Editar"}
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                          <span>Editar</span>
                        </button>

                        {/* Botón Verde: Importar Jugadores FCF */}
                        


                        <button 
                          onClick={() => {
                            toggleTeamFavorite(team.id);
                          }}
                          className={cn(
                            "p-1.5 rounded-lg transition-all border shrink-0",
                            team.isFavorite 
                              ? "bg-amber-500/20 text-amber-400 border-amber-500/40 shadow-sm" 
                              : "bg-zinc-800 hover:bg-white/10 text-zinc-400 hover:text-amber-400 border-white/5"
                          )}
                          title={team.isFavorite ? "Quitar de preferidos" : "Marcar como preferido"}
                        >
                          <Star className={cn("w-4 h-4", team.isFavorite && "fill-amber-400")} />
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Etiquetas de izquierda a derecha desde el margen izquierdo debajo de plegar/desplegar (igual que en equipos rivales) */}
                  <div className="flex items-center gap-2 flex-wrap pt-2.5 border-t border-white/5 w-full px-2.5 sm:px-4">
                    <span className="text-[10px] px-2 py-0.5 bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 rounded-lg font-bold uppercase whitespace-nowrap">
                      {playersByTeamLookup.cardCountByTeam.get(team.id) || 0} {t('players')}
                    </span>
                    {team.venue && (
                      <span className="text-[10px] px-2 py-0.5 bg-zinc-800/80 text-zinc-300 border border-white/10 rounded-lg font-medium whitespace-nowrap flex items-center gap-1 max-w-[220px] truncate" title={`Pabellón: ${team.venue}`}>
                        <MapPin className="w-3 h-3 text-emerald-400 shrink-0" />
                        <span className="truncate">{team.venue}</span>
                      </span>
                    )}
                    {team.isFavorite && (
                      <span className="text-[10px] px-2 py-0.5 bg-amber-500/10 text-amber-400 border border-amber-500/20 rounded-lg font-bold uppercase whitespace-nowrap flex items-center gap-1">
                        <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                        <span>Preferido</span>
                      </span>
                    )}
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleSyncTeamLeaguesAndInfoFromFcf(team);
                      }}
                      disabled={!!syncingTeamLeaguesId || !!isAutoUpdatingRoster}
                      className="text-[10px] px-2.5 py-0.5 bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-300 border border-cyan-500/30 rounded-lg font-bold uppercase whitespace-nowrap flex items-center gap-1 cursor-pointer transition-all shadow-sm ml-auto disabled:opacity-50"
                      title="Sincronizar desde Auditoría FCF: ligas, actas oficiales, plantilla y plantilla según actas"
                    >
                      {syncingTeamLeaguesId === team.id ? <RefreshCw className="w-3 h-3 animate-spin" /> : <Trophy className="w-3 h-3" />}
                      <span>{syncingTeamLeaguesId === team.id ? 'Sincronizando...' : 'Sinc. Ligas (FCF)'}</span>
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleAutoUpdateRosterFromFcf(team);
                      }}
                      disabled={!!isAutoUpdatingRoster || !!syncingTeamLeaguesId}
                      className="text-[10px] px-2.5 py-0.5 bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-400 border border-emerald-500/30 rounded-lg font-bold uppercase whitespace-nowrap flex items-center gap-1 cursor-pointer transition-all shadow-sm disabled:opacity-50"
                      title="Actualizar desde Auditoría FCF: plantilla, plantilla según actas, actas oficiales y liga"
                    >
                      {isAutoUpdatingRoster === team.id ? <RefreshCw className="w-3 h-3 animate-spin" /> : <RefreshCw className="w-3 h-3" />}
                      <span>{isAutoUpdatingRoster === team.id ? 'Actualizando...' : 'Actualizar Plantilla (FCF)'}</span>
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedAuditTeam(team);
                        setIsClubAuditModalOpen(true);
                      }}
                      className="text-[10px] px-2.5 py-0.5 bg-amber-500/20 hover:bg-amber-500/30 text-amber-400 border border-amber-500/30 rounded-lg font-bold uppercase whitespace-nowrap flex items-center gap-1 cursor-pointer transition-all shadow-sm"
                      title="Abrir Auditoría FCF para comparación manual"
                    >
                      <Shield className="w-3 h-3" />
                      <span>Auditoría</span>
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleOpenDeduplicationModal('single', team);
                      }}
                      className="text-[10px] px-2.5 py-0.5 bg-amber-500/20 hover:bg-amber-500/30 text-amber-400 border border-amber-500/30 rounded-lg font-bold uppercase whitespace-nowrap flex items-center gap-1 cursor-pointer transition-all shadow-sm"
                      title="Detectar y unificar jugadores duplicados en este equipo"
                    >
                      <Sparkles className="w-3 h-3 text-amber-400" />
                      <span>Duplicados</span>
                    </button>
                  </div>
                  
                  <AnimatePresence>
                    {expandedTeamId === team.id && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        className="overflow-hidden"
                      >
                        <div className="pt-3 border-t border-white/5 space-y-3">
                          {(() => {
                            const directTeamPlayers = playersByTeamLookup.directByTeam.get(team.id) || [];
                            // Loaned players originally from this team who are currently active in another team
                            const loanedOutPlayers = (playersByTeamLookup.loanedOutByOrigin.get(team.id) || [])
                              .filter(p => !directTeamPlayers.some(dp => arePlayersMatchingByNameAndSurname(dp, p)))
                              .map(p => ({
                                ...p,
                                id: `origin_virtual_${p.id}`,
                                teamId: team.id,
                                status: 'return_available' as PlayerStatus
                              }));

                            const teamPlayers = [...directTeamPlayers, ...loanedOutPlayers];
                            const activeStatusOrder: PlayerStatus[] = ['squad', 'loan_season', 'loan_temporary'];
                            const inactiveStatusOrder: PlayerStatus[] = ['return_available', 'loan_available', 'injured', 'uncalled', 'dropped'];
                            const allStatusOrder: PlayerStatus[] = [...activeStatusOrder, ...inactiveStatusOrder];

                            const statusContainerStyles: Record<PlayerStatus, { container: string; strip: string; count: string }> = {
                              squad: {
                                container: 'border-emerald-500/25 bg-emerald-500/[0.04]',
                                strip: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/25',
                                count: 'bg-emerald-500/25 text-emerald-200',
                              },
                              loan_temporary: {
                                container: 'border-cyan-500/25 bg-cyan-500/[0.04]',
                                strip: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/25',
                                count: 'bg-cyan-500/25 text-cyan-200',
                              },
                              loan_season: {
                                container: 'border-blue-500/25 bg-blue-500/[0.04]',
                                strip: 'bg-blue-500/15 text-blue-300 border-blue-500/25',
                                count: 'bg-blue-500/25 text-blue-200',
                              },
                              return_available: {
                                container: 'border-amber-500/25 bg-amber-500/[0.04]',
                                strip: 'bg-amber-500/15 text-amber-300 border-amber-500/25',
                                count: 'bg-amber-500/25 text-amber-200',
                              },
                              loan_available: {
                                container: 'border-indigo-500/25 bg-indigo-500/[0.04]',
                                strip: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/25',
                                count: 'bg-indigo-500/25 text-indigo-200',
                              },
                              injured: {
                                container: 'border-rose-500/25 bg-rose-500/[0.04]',
                                strip: 'bg-rose-500/15 text-rose-300 border-rose-500/25',
                                count: 'bg-rose-500/25 text-rose-200',
                              },
                              uncalled: {
                                container: 'border-orange-500/25 bg-orange-500/[0.04]',
                                strip: 'bg-orange-500/15 text-orange-300 border-orange-500/25',
                                count: 'bg-orange-500/25 text-orange-200',
                              },
                              dropped: {
                                container: 'border-zinc-500/25 bg-zinc-500/[0.05]',
                                strip: 'bg-zinc-500/15 text-zinc-300 border-zinc-500/25',
                                count: 'bg-zinc-500/25 text-zinc-200',
                              },
                            };

                            const resolveBaseTeamStatus = (p: Player): PlayerStatus => {
                              if (p.status === 'dropped' && p.manuallyDropped) {
                                return 'dropped';
                              }
                              const isOriginRec = !p.originalTeamId || p.originalTeamId === team.id;
                              let baseSt: PlayerStatus = p.status === 'injured'
                                ? (p.originalTeamId && p.originalTeamId !== team.id ? 'loan_season' : 'squad')
                                : (p.status || 'squad');

                              const isLoanedOutToOther = isPlayerActivelyLoanedOutFromTeam(p, team.id, players, teams, competitions, matchesForLists);

                              if (isLoanedOutToOther) {
                                baseSt = 'return_available';
                              } else if (baseSt === 'return_available') {
                                baseSt = 'squad';
                              } else if (isOriginRec && baseSt === 'loan_available') {
                                baseSt = 'squad';
                              }
                              return baseSt;
                            };

                            const groupedPlayersMap = new Map<PlayerStatus, Player[]>();
                            allStatusOrder.forEach(stKey => groupedPlayersMap.set(stKey, []));
                            teamPlayers.forEach(p => {
                              const baseSt = resolveBaseTeamStatus(p);
                              const effectiveStatus = getEffectivePlayerDisplayStatus(p, baseSt);
                              const list = groupedPlayersMap.get(effectiveStatus);
                              if (list) list.push(p);
                            });

                            const activeCount = activeStatusOrder.reduce((sum, k) => sum + (groupedPlayersMap.get(k)?.length || 0), 0);
                            const inactiveCount = inactiveStatusOrder.reduce((sum, k) => sum + (groupedPlayersMap.get(k)?.length || 0), 0);
                            const totalCount = activeCount + inactiveCount;

                            const currentStatusTab = playerStatusTabByTeam[team.id] || 'active';
                            const visibleStatusOrder =
                              currentStatusTab === 'active'
                                ? activeStatusOrder
                                : currentStatusTab === 'inactive'
                                  ? inactiveStatusOrder
                                  : allStatusOrder;
                            const nonEmptyVisibleStatuses = visibleStatusOrder.filter(k => (groupedPlayersMap.get(k)?.length || 0) > 0);

                            return (
                              <div className="w-full" onClick={(e) => e.stopPropagation()}>
                                {/* Windows-style Folder Tabs: Activos / No activos / Todos */}
                                <div className="grid grid-cols-3 gap-0.5 items-end select-none px-0.5 sm:px-1" role="tablist" aria-label="Estado de jugadores">
                                  {([
                                    {
                                      id: 'active' as const,
                                      label: 'Activos',
                                      count: activeCount,
                                      activeCls: 'bg-zinc-900/95 text-emerald-300 border-t-2 border-t-emerald-400 border-x border-white/15 -mb-px pb-[9px] z-10',
                                      badgeCls: 'bg-emerald-500/20 text-emerald-200',
                                    },
                                    {
                                      id: 'inactive' as const,
                                      label: 'No activos',
                                      count: inactiveCount,
                                      activeCls: 'bg-zinc-900/95 text-amber-300 border-t-2 border-t-amber-400 border-x border-white/15 -mb-px pb-[9px] z-10',
                                      badgeCls: 'bg-amber-500/20 text-amber-200',
                                    },
                                    {
                                      id: 'all' as const,
                                      label: 'Todos',
                                      count: totalCount,
                                      activeCls: 'bg-zinc-900/95 text-white border-t-2 border-t-zinc-200 border-x border-white/15 -mb-px pb-[9px] z-10',
                                      badgeCls: 'bg-white/15 text-white',
                                    },
                                  ]).map(tab => {
                                    const isTabActive = currentStatusTab === tab.id;
                                    return (
                                      <button
                                        key={`${team.id}_sttab_${tab.id}`}
                                        type="button"
                                        role="tab"
                                        aria-selected={isTabActive}
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          setPlayerStatusTabByTeam(prev => ({ ...prev, [team.id]: tab.id }));
                                        }}
                                        className={cn(
                                          'w-full min-h-[36px] flex items-center justify-center gap-1.5 px-2 py-2 text-[10px] sm:text-xs font-black uppercase tracking-wide rounded-t-xl transition-all cursor-pointer active:scale-[0.98]',
                                          isTabActive
                                            ? tab.activeCls
                                            : 'bg-zinc-950/90 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900/60 border-t border-x border-white/5 border-b border-b-white/10'
                                        )}
                                      >
                                        <span className="truncate">{tab.label}</span>
                                        <span
                                          className={cn(
                                            'px-1.5 py-0.5 rounded-md text-[9px] font-black font-mono tabular-nums leading-none shrink-0',
                                            isTabActive ? tab.badgeCls : 'bg-zinc-800 text-zinc-400'
                                          )}
                                        >
                                          {tab.count}
                                        </span>
                                      </button>
                                    );
                                  })}
                                </div>

                                {/* Connected Windows Panel with Vertical Left-Side Status Containers */}
                                <div className="bg-zinc-900/95 border-y border-x-0 border-white/15 rounded-none p-0 py-1.5 space-y-1.5 shadow-inner">
                                  {nonEmptyVisibleStatuses.length === 0 ? (
                                    <div className="py-5 px-3 mx-2 text-center text-xs text-zinc-400 border border-dashed border-white/10 rounded-xl bg-zinc-950/40">
                                      {currentStatusTab === 'active'
                                        ? 'No hay jugadores activos en este equipo.'
                                        : currentStatusTab === 'inactive'
                                          ? 'No hay jugadores no activos en este equipo.'
                                          : 'Este equipo aún no tiene jugadores.'}
                                    </div>
                                  ) : (
                                    nonEmptyVisibleStatuses.map(stKey => {
                                      const groupPlayers = groupedPlayersMap.get(stKey) || [];
                                      const statusInfo = PLAYER_STATUS_LABELS[stKey] || PLAYER_STATUS_LABELS.squad;
                                      const stStyle = statusContainerStyles[stKey] || statusContainerStyles.squad;

                                      return (
                                        <div
                                          key={stKey}
                                          className={cn(
                                            'flex items-stretch rounded-none border-y border-x-0 overflow-hidden shadow-sm',
                                            stStyle.container
                                          )}
                                        >
                                          {/* Vertical Left-Side Status Label Strip flush to visible left edge */}
                                          <div
                                            className={cn(
                                              'w-7 sm:w-8 shrink-0 border-r flex flex-col items-center justify-center gap-1.5 py-2 px-0.5 select-none min-h-[108px]',
                                              stStyle.strip
                                            )}
                                            title={`${getPlayerStatusText(stKey, t)} (${groupPlayers.length})`}
                                          >
                                            <span className={cn('text-[9px] font-black font-mono px-1 py-0.5 rounded leading-none tabular-nums', stStyle.count)}>
                                              {groupPlayers.length}
                                            </span>
                                            <span className="[writing-mode:vertical-rl] rotate-180 text-[9px] sm:text-[10px] font-black uppercase tracking-wider leading-none whitespace-nowrap">
                                              {getPlayerStatusText(stKey, t)}
                                            </span>
                                            <span className="shrink-0 opacity-90">
                                              {renderPlayerStatusIcon(statusInfo.iconName, 'w-3 h-3')}
                                            </span>
                                          </div>

                                          {/* Players Grid Container expanded to right edge */}
                                          <div className="flex-1 min-w-0 p-1 sm:p-1.5">
                                            <div className="grid grid-cols-3 xs:grid-cols-4 sm:grid-cols-5 md:grid-cols-6 lg:grid-cols-7 xl:grid-cols-6 2xl:grid-cols-8 gap-1 sm:gap-1.5">
                                              {groupPlayers.sort((a, b) => a.number - b.number).map(player => {
                                      const isOrigin = !player.originalTeamId || player.originalTeamId === team.id;
                                      const pStatus = resolveBaseTeamStatus(player);
                                      const pStatusInfo = PLAYER_STATUS_LABELS[pStatus] || PLAYER_STATUS_LABELS.squad;
                                      const playerHasInjuryPriority = isPlayerInjured(player);
                                      const playerActaStat = totalLeagueActas > 0 ? teamActaSummary?.byPlayerId.get(player.id) : undefined;
                                      return (
                                        <div 
                                          key={player.id} 
                                          onClick={() => openEditPlayerModal(player, pStatus)}
                                          className="flex flex-col items-center p-1 sm:p-1.5 pt-1.5 pb-2 bg-zinc-950/40 hover:bg-zinc-800/50 rounded-2xl border border-white/5 hover:border-emerald-500/30 transition-all relative group/player cursor-pointer select-none"
                                        >
                                          <div className="relative w-full aspect-square p-[1px]">
                                            <div className="w-full h-full rounded-full overflow-hidden border border-white/10 bg-zinc-800 flex items-center justify-center relative shadow-inner">
                                              {player.photoUrl ? (
                                                <img 
                                                  src={player.photoUrl} 
                                                  alt={player.name}
                                                  className="w-full h-full object-cover"
                                                  referrerPolicy="no-referrer"
                                                />
                                              ) : (
                                                <div className="flex flex-col items-center justify-center text-zinc-400 select-none">
                                                  <span className="text-xl sm:text-2xl font-black">
                                                    {player.name ? player.name.charAt(0).toUpperCase() : '?'}
                                                  </span>
                                                </div>
                                              )}
                                            </div>

                                            <div 
                                              className="absolute -bottom-0.5 -left-0.5 sm:bottom-0 sm:left-0 bg-emerald-400 text-black font-black font-mono text-xs sm:text-sm w-7 h-7 sm:w-8.5 sm:h-8.5 min-w-[28px] sm:min-w-[34px] rounded-full flex items-center justify-center shadow-2xl border-2 sm:border-[2.5px] border-zinc-950 ring-2 ring-emerald-400/40 z-10 select-none"
                                              title={`Dorsal: #${player.number}`}
                                            >
                                              {player.number}
                                            </div>

                                            {/* Icono Ficha Oficial por encima del dorsal */}
                                            {isOrigin && (
                                              <div 
                                                className="absolute bottom-6 left-0 sm:bottom-8 sm:left-0 bg-amber-400 text-zinc-950 p-0.5 sm:p-1 rounded-full border border-zinc-950 shadow-lg z-20 flex items-center justify-center"
                                                title="Jugador con Ficha Oficial en este equipo (Equipo Base)"
                                              >
                                                <Shield className="w-2.5 h-2.5 sm:w-3 sm:h-3 fill-zinc-950 text-zinc-950" />
                                              </div>
                                            )}

                                            {(() => {
                                              const normPos = normalizePlayerPosition(player.position);
                                              return (
                                                <div 
                                                  className="absolute -bottom-0.5 -right-0.5 sm:bottom-0 sm:right-0 bg-zinc-900/90 text-zinc-200 font-black text-[8px] sm:text-[9px] px-1.5 py-0.5 rounded-md border border-white/15 shadow-lg z-10 uppercase tracking-tight whitespace-nowrap backdrop-blur-sm select-none flex items-center gap-1"
                                                  title={`Oficial: ${POSITION_LABELS[normPos]}${player.side ? ` (${player.side})` : ''}${player.secondaryPosition ? ` • Alternativa: ${POSITION_LABELS[player.secondaryPosition] || player.secondaryPosition}` : ''}`}
                                                >
                                                  <span>
                                                    {POSITION_LABELS[normPos]}
                                                    {normPos === 'ALA' && player.side ? ` ${player.side[0]}` : ''}
                                                  </span>
                                                  {player.secondaryPosition && (
                                                    <span className="text-[7px] text-amber-400 font-normal border-l border-white/20 pl-1">
                                                      +{POSITION_LABELS[player.secondaryPosition]?.slice(0, 3) || player.secondaryPosition}
                                                    </span>
                                                  )}
                                                </div>
                                              );
                                            })()}

                                            {playerActaStat && (
                                              <div
                                                className={cn(
                                                  "absolute top-0.5 left-0.5 sm:top-1 sm:left-1 w-[18px] h-[18px] sm:w-[22px] sm:h-[22px] rotate-45 rounded-[3px] sm:rounded-[4px] flex items-center justify-center shadow-lg border-[1.5px] sm:border-2 border-zinc-950 ring-1 z-20 select-none",
                                                  playerActaStat.status === 'present'
                                                    ? "bg-emerald-500 text-zinc-950 ring-emerald-400/60"
                                                    : playerActaStat.status === 'warning'
                                                      ? "bg-orange-500 text-zinc-950 ring-orange-400/60"
                                                      : "bg-zinc-600 text-white ring-zinc-400/40"
                                                )}
                                                title={
                                                  playerActaStat.status === 'present'
                                                    ? `Actas liga: ${playerActaStat.count}/${playerActaStat.totalActas} • Presente en la última acta FCF`
                                                    : `Actas liga: ${playerActaStat.count}/${playerActaStat.totalActas} • ${playerActaStat.missedStreak} ${playerActaStat.missedStreak === 1 ? 'acta seguida' : 'actas seguidas'} sin aparecer`
                                                }
                                              >
                                                <span className="-rotate-45 font-black font-mono text-[9px] sm:text-[10px] leading-none">
                                                  {playerActaStat.count}
                                                </span>
                                              </div>
                                            )}

                                            {player.isCaptain && (
                                              <div 
                                                className={cn(
                                                  "absolute top-1 bg-amber-500 text-black font-black text-[9px] sm:text-[10px] w-5 h-5 sm:w-6 sm:h-6 rounded-full flex items-center justify-center shadow-lg border border-black/40 z-10",
                                                  playerActaStat ? "left-6 sm:left-7.5" : "left-1"
                                                )}
                                                title="Capitán"
                                              >
                                                C
                                              </div>
                                            )}

                                            <div 
                                              className="absolute top-1/2 -translate-y-1/2 right-0 bg-zinc-950/95 text-amber-300 font-black text-[8px] sm:text-[9px] px-1.5 py-0.5 rounded-full border border-amber-500/40 shadow-lg z-20 select-none flex items-center gap-0.5 leading-none backdrop-blur-xs whitespace-nowrap pointer-events-none"
                                              title={`Fuerza: ${player.strength ?? 5} / 10`}
                                            >
                                              <span>⚡</span>
                                              <span>{player.strength ?? 5}</span>
                                            </div>

                                            <div className="absolute top-0.5 right-0.5 flex items-center gap-0.5 z-20">
                                              {(pStatus !== 'dropped' && player.status !== 'dropped') && (pStatus === 'return_available' || player.status === 'return_available' || (player.originalTeamId && player.originalTeamId !== player.teamId && player.status !== 'loan_available')) && (
                                                <button 
                                                  onClick={(e) => {
                                                    e.stopPropagation();
                                                    const targetId = player.id.startsWith('origin_virtual_') 
                                                      ? player.id.replace('origin_virtual_', '') 
                                                      : player.id;
                                                    handleReturnPlayer(targetId);
                                                  }}
                                                  className="p-1 bg-zinc-900/90 hover:bg-amber-500/20 text-amber-400 rounded-full border border-white/10 transition-colors shadow-md"
                                                  title={t('returnToOriginalTeam' as any) || 'Devolver a su equipo de origen'}
                                                >
                                                  <Undo2 className="w-3 h-3" />
                                                </button>
                                              )}
                                              <button 
                                                onClick={(e) => {
                                                  e.stopPropagation();
                                                  openEditPlayerModal(player, pStatus);
                                                }}
                                                className="p-1 bg-zinc-900/90 hover:bg-blue-500/20 text-blue-400 rounded-full border border-white/10 transition-colors shadow-md"
                                                title={t('edit' as any) || 'Editar'}
                                              >
                                                <Edit2 className="w-3 h-3" />
                                              </button>
                                            </div>
                                          </div>

                                          <div className="text-center w-full min-w-0 px-0.5 mt-2 sm:mt-2.5">
                                            <p className="font-bold text-[11px] sm:text-xs uppercase truncate text-white flex items-center justify-center gap-1" title={player.name}>
                                              <span className="truncate">{getAvatarText(player, liveAvatarSettings?.avatarDisplayMode || 'fullName')}</span>
                                              {isMixedOriginFemalePlayer(player, team, competitions) && (
                                                <span className="shrink-0 px-1 py-0.2 rounded text-[8px] font-black bg-pink-500/20 text-pink-300 border border-pink-500/40 leading-tight" title="Jugadora Femenina">
                                                  FEM
                                                </span>
                                              )}
                                            </p>
                                            <p className="hidden text-[9px] font-mono font-bold text-emerald-400/90 truncate" title={`ID Jugador FCF: ${player.idFcf || resolveValidFcfId(player.idFcf, player.name)}`}>
                                              ID: {player.idFcf || resolveValidFcfId(player.idFcf, player.name)}
                                            </p>
                                            {pStatus === 'return_available' && (() => {
                                              const activeCounterpart = findActiveLoanCounterpart(player, team.id, players, teams, competitions, matchesForLists);
                                               const destTeamObj = activeCounterpart ? teams.find(t => t.id === activeCounterpart.teamId) : null;
                                               const destTeamName = destTeamObj ? getTeamCategoryWithLetter(destTeamObj) : '';
                                              return destTeamName ? (
                                                <p className="text-[9px] text-amber-300 font-bold truncate" title={`Cedido en ${destTeamName}`}>
                                                  Cedido en {destTeamName}
                                                </p>
                                              ) : null;
                                            })()}
                                            {playerHasInjuryPriority && pStatus !== 'squad' && pStatus !== 'injured' && (
                                              <div className="mt-1 flex justify-center">
                                                <span
                                                  className={cn(
                                                    "inline-flex items-center gap-1 px-1.5 py-0.2 rounded text-[8px] font-black uppercase border leading-tight max-w-full truncate",
                                                    pStatusInfo.badgeColor
                                                  )}
                                                  title={`Estado base: ${getPlayerStatusText(pStatus, t)} (con prioridad Lesionado)`}
                                                >
                                                  {renderPlayerStatusIcon(pStatusInfo.iconName, "w-2.5 h-2.5 shrink-0")}
                                                  <span className="truncate">{getPlayerStatusText(pStatus, t)}</span>
                                                </span>
                                              </div>
                                            )}
                                          </div>
                                                </div>
                                              );
                                            })}
                                            </div>
                                          </div>
                                        </div>
                                      );
                                    })
                                  )}
                                </div>
                              </div>
                            );
                          })()}
                        
                          {team.technicalTeam && team.technicalTeam.length > 0 && (
                            <div className="space-y-2 pt-3 border-t border-white/5 px-1 sm:px-2">
                              <div className="flex items-center gap-2 px-1.5">
                                <div className="px-2.5 py-1 rounded-lg border text-xs font-bold flex items-center gap-1.5 shadow-sm bg-purple-500/10 text-purple-400 border-purple-500/20">
                                  <Users className="w-3.5 h-3.5" />
                                  <span>Cuerpo Técnico</span>
                                  <span className="opacity-80 font-mono text-[10px] bg-black/30 px-1.5 py-0.2 rounded-full">
                                    {team.technicalTeam.length}
                                  </span>
                                </div>
                              </div>
                              <div className="grid grid-cols-3 xs:grid-cols-4 sm:grid-cols-5 md:grid-cols-6 lg:grid-cols-7 xl:grid-cols-6 2xl:grid-cols-8 gap-1 sm:gap-1.5">
                                {team.technicalTeam.map((member, idx) => (
                                  <div 
                                    key={`TECH_TEAM_${member.id || idx}`} 
                                    className="flex flex-col items-center p-1 sm:p-1.5 pt-1.5 pb-2 bg-zinc-950/40 rounded-2xl border border-white/5 select-none"
                                  >
                                    <div className="relative w-full aspect-square p-[1px]">
                                      <div className="w-full h-full rounded-full border border-white/10 bg-zinc-800 flex items-center justify-center overflow-hidden">
                                        {member.photoUrl ? (
                                          <img src={member.photoUrl} className="w-full h-full object-cover" referrerPolicy="no-referrer" alt="" />
                                        ) : (
                                          <Users className="w-8 h-8 sm:w-10 sm:h-10 text-zinc-500" />
                                        )}
                                      </div>
                                      {member.role && (
                                        <div 
                                          className="absolute -bottom-0.5 left-1/2 -translate-x-1/2 bg-zinc-900/90 text-zinc-200 font-bold text-[8px] sm:text-[9px] px-2 py-0.5 rounded-full flex items-center justify-center shadow-lg border border-white/15 z-10 whitespace-nowrap max-w-[90%] truncate backdrop-blur-sm"
                                          title={member.role}
                                        >
                                          {member.role}
                                        </div>
                                      )}
                                    </div>
                                    <div className="text-center w-full min-w-0 px-0.5 mt-1">
                                      <p className="font-bold text-[11px] sm:text-xs uppercase truncate text-white" title={member.name}>{member.name}</p>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}

                          {(playersByTeamLookup.loanedOutByOrigin.get(team.id)?.length || 0) > 0 && (
                            <div className="col-span-full pt-3 mt-2 border-t border-dashed border-cyan-500/20 px-2.5 sm:px-4">
                              <p className="text-[10px] font-bold text-cyan-400 uppercase tracking-wider mb-2 flex items-center gap-1">
                                <ArrowRightLeft className="w-3 h-3" />
                                {t('loanedOutPlayers' as any) || 'Jugadores cedidos a otros equipos'}
                              </p>
                              <div className="flex flex-wrap gap-2">
                                {(playersByTeamLookup.loanedOutByOrigin.get(team.id) || []).map(p => {
                                  const currentTeam = teamsTabMeta.teamMap.get(p.teamId);
                                  return (
                                    <div key={p.id} className="flex items-center gap-2 bg-cyan-950/40 border border-cyan-500/30 rounded-lg p-1.5 pr-2.5">
                                      <PlayerAvatar player={p} viewingTeamId={team.id} className="w-7 h-7 rounded-full border border-cyan-500/40 shrink-0" />
                                      <div className="text-[10px] min-w-0">
                                        <p className="font-bold text-white leading-tight truncate">#{p.number} {(p.name || '').split(' ')[0]}</p>
                                        <p className="text-[9px] text-cyan-300 truncate">{t('loanedTo' as any) || 'Cedido a'} {currentTeam ? getTeamCategoryWithLetter(currentTeam) : ''}</p>
                                      </div>
                                      <button
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          handleReturnPlayer(p.id);
                                        }}
                                        className="ml-auto p-1 bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-300 rounded text-[9px] font-bold transition-colors shrink-0"
                                        title={t('returnToOriginalTeam' as any) || 'Devolver a su equipo'}
                                      >
                                        <Undo2 className="w-3 h-3" />
                                      </button>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          )}

                           {(() => {
                             const resolvedKits = resolveTeamKitsForEdit(team, !!team.isRival, clubProfile);

                             if (!resolvedKits || resolvedKits.length === 0) return null;

                             return (
                                <div className="col-span-full pt-3 mt-3 border-t border-dashed border-white/10 space-y-2 px-2.5 sm:px-4">
                                  <div className="flex items-center gap-1.5">
                                    <Shirt className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                                    <p className="text-[10px] font-black text-amber-400 uppercase tracking-wider">
                                      Equipaciones Oficiales ({resolvedKits.length === 1 ? "1ª Equipación" : "1ª y 2ª Equipación"})
                                    </p>
                                  </div>
                                  <KitDisplay kits={resolvedKits} />
                                </div>
                           ); })()}

                          {/* Assigned Competitions / Leagues Section */}
                          {(() => {
                            const allMatchesList = matchesForLists;
                            const assignedComps = (Array.isArray(competitions) ? competitions : []).filter(comp => {
                              if (comp.teamId === team.id) return true;
                              if (comp.participatingTeamIds?.includes(team.id)) return true;
                              const cMatches = matchesByCompIdMap.get(comp.id) || [];
                              if (cMatches.some(m => m.teamAId === team.id || m.teamBId === team.id)) return true;
                              if (team.category && doesCompetitionMatchCategoryFilter(comp, `team:${team.id}`, categoryFilterOptions, teams, allMatchesList)) {
                                return true;
                              }
                              return false;
                            });

                            return (
                              <div className="col-span-full pt-3 mt-3 border-t border-dashed border-white/10 px-2.5 sm:px-4">
                                <div className="flex items-center justify-between gap-2 mb-2.5">
                                  <div className="flex items-center gap-1.5">
                                    <Trophy className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                                    <p className="text-[10px] font-black text-amber-400 uppercase tracking-wider">
                                      Ligas / Competiciones Asignadas
                                    </p>
                                    <span className="text-[9px] px-1.5 py-0.2 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30 font-black shrink-0">
                                      {assignedComps.length}
                                    </span>
                                  </div>
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setEditingCompetition({ id: '', name: `Liga ${team.category || team.name}`, userId: 'offline', createdAt: Date.now(), teamId: team.id });
                                      setNewCompetitionName(`Liga ${team.category || team.name}`);
                                      setNewCompetitionTeamId(team.id);
                                      setActiveTab('competitions');
                                    }}
                                    className="text-[10px] font-extrabold text-emerald-400 hover:text-emerald-300 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/25 px-2 py-0.5 rounded-lg flex items-center gap-1 transition-all cursor-pointer shrink-0"
                                    title="Añadir nueva competición para este equipo"
                                  >
                                    <Plus className="w-3 h-3 text-emerald-400" />
                                    <span>Añadir Liga</span>
                                  </button>
                                </div>

                                {assignedComps.length === 0 ? (
                                  <p className="text-[11px] text-zinc-500 italic">No hay ligas o competiciones asignadas directamente a este equipo.</p>
                                ) : (
                                  <div className="flex flex-wrap gap-2">
                                    {assignedComps.map(comp => {
                                      const compMatches = allMatchesList.filter(m => m.competitionId === comp.id && (m.teamAId === team.id || m.teamBId === team.id));
                                      return (
                                        <div
                                          key={`LOCAL_ASSIGNED_COMP_${team.id}_${comp.id}`}
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            handleOpenCompetitionFromTeam(comp, allMatchesList);
                                          }}
                                          className="flex items-center gap-2 bg-gradient-to-r from-zinc-950 to-zinc-900 hover:from-zinc-900 hover:to-zinc-800 border border-amber-500/30 hover:border-amber-400/60 rounded-xl p-2 pr-3 transition-all cursor-pointer shadow-sm group/comp"
                                          title="Hacer clic para abrir esta competición"
                                        >
                                          <div className="w-7 h-7 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-400 flex items-center justify-center shrink-0 group-hover/comp:scale-105 transition-transform">
                                            <Trophy className="w-3.5 h-3.5" />
                                          </div>
                                          <div className="min-w-0">
                                            <div className="flex items-center gap-1.5 flex-wrap">
                                              <span className="font-extrabold text-xs text-white group-hover/comp:text-amber-300 transition-colors line-clamp-2 leading-tight break-words max-w-[220px]" title={comp.name}>
                                                {comp.name}
                                              </span>
                                              {comp.division && (
                                                <span className="text-[9px] font-bold text-blue-300 bg-blue-500/20 border border-blue-500/30 px-1.5 py-0.2 rounded-md uppercase shrink-0">
                                                  {comp.division}
                                                </span>
                                              )}
                                            </div>
                                            <p className="text-[9px] text-zinc-400 font-medium">
                                              {compMatches.length} {compMatches.length === 1 ? 'partido' : 'partidos'}
                                            </p>
                                          </div>
                                          <ChevronRight className="w-3.5 h-3.5 text-zinc-500 group-hover/comp:text-amber-400 transition-colors shrink-0 ml-auto" />
                                        </div>
                                      );
                                    })}
                                  </div>
                                )}
                              </div>
                            );
                          })()}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </React.Fragment>
            );
            });
          }

          // RIVAL TEAMS GROUPED BY CLUB ID / BASE NAME (STRICTLY FILTERED TO THOSE WITH COMPETITIONS OR MATCHES & DEDUPLICATED)
          const allMatchesList = match ? [match, ...history] : history;
          const rawRivalTeams = teams.filter(t => {
            if (!t.isRival) return false;
            if (selectedTeamSeasonTab !== 'Todas' && (t.season || '2026-2027') !== selectedTeamSeasonTab) return false;
            if (!doesTeamMatchFilterCategory(t, selectedTeamCategoryTab)) return false;
            if (isRestTeamName(t.name) || isRestTeamName(t.alias)) return false;

            const hasComp = Array.isArray(competitions) && competitions.some(c => c && (c.teamId === t.id || (Array.isArray(c.participatingTeamIds) && c.participatingTeamIds.includes(t.id))));
            const hasMatch = Array.isArray(allMatchesList) && allMatchesList.some(m => m && !m.isRestDay && m.status !== 'REST' && (m.teamAId === t.id || m.teamBId === t.id));
            return hasComp || hasMatch;
          });

          const uniqueRivalMap = new Map<string, Team>();
          for (const rt of rawRivalTeams) {
            const clubKey = getNormalizedClubKey(rt);
            const catKey = toCanonicalTeamCategory(rt.category || '').toLowerCase();
            const letterKey = (rt.letter || extractTeamLetter(rt.name) || '').toUpperCase();
            const key = `${clubKey}__${catKey}__${letterKey}`;
            
            const existing = uniqueRivalMap.get(key);
            if (!existing) {
              uniqueRivalMap.set(key, rt);
            } else {
              const existingMatches = allMatchesList.filter(m => m.teamAId === existing.id || m.teamBId === existing.id).length;
              const rtMatches = allMatchesList.filter(m => m.teamAId === rt.id || m.teamBId === rt.id).length;
              if (rtMatches > existingMatches || (rt.logoUrl && !existing.logoUrl)) {
                uniqueRivalMap.set(key, rt);
              }
            }
          }
          const rivalTeams = Array.from(uniqueRivalMap.values());

          const groupsMap = new Map<string, { baseName: string; clubId?: string; teams: Team[] }>();

          for (const rival of rivalTeams) {
            const baseName = getCleanBaseName(rival.name);
            const clubId = rival.fcfClubId || rival.fcfClubCode || (rival as any).clubId;
            const key = clubId ? `club_${clubId}` : baseName.toLowerCase();
            if (!groupsMap.has(key)) {
              groupsMap.set(key, { baseName, clubId, teams: [] });
            }
            const grp = groupsMap.get(key)!;
            grp.teams.push(rival);
            if (!grp.clubId && clubId) grp.clubId = clubId;
          }

          for (const grp of groupsMap.values()) {
            grp.teams.sort((a, b) => {
              const catA = toCanonicalTeamCategory(a.category || '').localeCompare(toCanonicalTeamCategory(b.category || ''), undefined, { sensitivity: 'base' });
              if (catA !== 0) return catA;
              const letA = (a.letter || '').localeCompare(b.letter || '', undefined, { sensitivity: 'base' });
              if (letA !== 0) return letA;
              return a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
            });
          }

          const groups = Array.from(groupsMap.values()).sort((a, b) => {
            const aFav = a.teams.some(t => t.isFavorite);
            const bFav = b.teams.some(t => t.isFavorite);
            if (aFav && !bFav) return -1;
            if (!aFav && bFav) return 1;
            return a.baseName.localeCompare(b.baseName, undefined, { sensitivity: 'base' });
          });

          if (groups.length === 0) {
            return (
              <div className="col-span-full flex flex-col items-center justify-center py-20 space-y-6">
                <div className="w-20 h-20 bg-zinc-800 rounded-full flex items-center justify-center">
                  <Shield className="w-10 h-10 text-zinc-600" />
                </div>
                <div className="text-center">
                  <h3 className="text-xl font-bold mb-2">No hay equipos rivales</h3>
                  <p className="text-zinc-500 max-w-xs mx-auto">Añade tu primer rival o genera sus categorías para comenzar.</p>
                </div>
              </div>
            );
          }

          const visibleRivalGroups = groups.slice(0, visibleRivalGroupsLimit);

          return (
            <>
            {visibleRivalGroups.map(group => {
            const selectedSubId = selectedRivalGroupCategory[group.baseName];
            const activeSubTeam = group.teams.find(t => t.id === selectedSubId) || group.teams[0];
            const isAnyFav = group.teams.some(t => t.isFavorite);
            const isCollapsed = collapsedRivalClubs[group.baseName] !== false;
            const groupClubId = activeSubTeam.fcfClubId || activeSubTeam.fcfClubCode || (activeSubTeam as any).clubId || group.clubId;

            return (
              <div key={group.baseName + (groupClubId ? `_${groupClubId}` : '')} className="bg-zinc-950/60 border-y border-x-0 border-red-500/20 rounded-none pt-3 sm:pt-4 pb-2 space-y-3 relative group shadow-sm transition-all">
                {/* Club Header */}
                <div className="flex items-start justify-between gap-3 px-2.5 sm:px-4">
                  <div className="flex items-start gap-3 flex-1 min-w-0">
                    <div className="flex flex-col items-center gap-1.5 shrink-0">
                      <div 
                        className="w-16 h-16 sm:w-20 sm:h-20 flex items-center justify-center text-2xl font-black cursor-pointer hover:scale-105 transition-transform shrink-0"
                        onClick={() => setCollapsedRivalClubs(prev => ({ ...prev, [group.baseName]: prev[group.baseName] === false ? true : false }))}
                      >
                        {activeSubTeam.logoUrl ? (
                          <img src={activeSubTeam.logoUrl} className="w-full h-full object-contain drop-shadow-md" referrerPolicy="no-referrer" alt="" />
                        ) : (
                          <div className="w-full h-full rounded-2xl bg-zinc-800 flex items-center justify-center text-red-400 font-black text-xl sm:text-2xl">
                            {group.baseName[0] || 'R'}
                          </div>
                        )}
                      </div>
                      <button 
                        onClick={(e) => {
                          e.stopPropagation();
                          setCollapsedRivalClubs(prev => ({ ...prev, [group.baseName]: prev[group.baseName] === false ? true : false }));
                        }}
                        className="w-14 sm:w-16 py-1 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white rounded-lg transition-all border border-white/10 flex items-center justify-center shadow-sm"
                        title={isCollapsed ? "Desplegar club" : "Plegar club"}
                      >
                        {isCollapsed ? (
                          <ChevronDown className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                        ) : (
                          <ChevronUp className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                        )}
                      </button>
                    </div>

                    <div 
                      className="flex flex-col min-w-0 flex-1 cursor-pointer group/header py-0.5"
                      onClick={() => setCollapsedRivalClubs(prev => ({ ...prev, [group.baseName]: prev[group.baseName] === false ? true : false }))}
                    >
                      <div className="min-w-0">
                        <h2 className="text-base sm:text-lg md:text-xl font-black text-white group-hover/header:text-red-400 transition-colors line-clamp-2 break-words" title={group.baseName}>
                          {group.baseName}
                        </h2>
                        <div className="flex items-center gap-2 flex-wrap mt-1.5">
                          <span className="text-[10px] px-2 py-0.5 bg-red-500/10 text-red-400 border border-red-500/20 rounded-lg font-bold uppercase whitespace-nowrap">
                            Rival ({group.teams.length} {group.teams.length === 1 ? 'categoría' : 'categorías'})
                          </span>
                          {isAnyFav && (
                            <span className="text-[10px] px-2 py-0.5 bg-amber-500/10 text-amber-400 border border-amber-500/20 rounded-lg font-bold uppercase whitespace-nowrap">
                              Preferido
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col items-end gap-1.5 shrink-0">
                    <div className="flex items-center gap-1.5">
                      <button 
                        onClick={(e) => {
                          e.stopPropagation();
                          group.teams.forEach(t => toggleTeamFavorite(t.id));
                        }}
                        className={cn(
                          "p-2 rounded-lg transition-all border",
                          isAnyFav 
                            ? "bg-amber-500/20 text-amber-400 border-amber-500/40 shadow-sm" 
                            : "bg-zinc-800 hover:bg-white/10 text-zinc-400 hover:text-amber-400 border-white/5"
                        )}
                        title={isAnyFav ? "Quitar de preferidos" : "Marcar como preferido"}
                      >
                        <Star className={cn("w-4 h-4", isAnyFav && "fill-amber-400")} />
                      </button>

                      <button 
                        onClick={(e) => {
                          e.stopPropagation();
                          setConfirmation({
                            isOpen: true,
                            title: 'Borrar Club Rival',
                            message: `¿Estás seguro de que deseas eliminar el club "${group.baseName}" con todas sus categorías (${group.teams.length}) y sus jugadores?`,
                            type: 'danger',
                            onConfirm: async () => {
                              await deleteTeamsBatch(group.teams.map(t => t.id));
                            }
                          });
                        }}
                        className="p-2 rounded-lg transition-all border bg-zinc-800 hover:bg-red-500/20 text-zinc-400 hover:text-red-400 border-white/5 hover:border-red-500/30"
                        title="Borrar club completo"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    <button 
                      onClick={(e) => {
                        e.stopPropagation();
                        setAddCategoryModalTeam(activeSubTeam);
                        setModalSelectedCategory(DEFAULT_TEAM_CATEGORIES[0]);
                        setModalSelectedSeason(activeSubTeam.season || '2026-2027');
                        setModalIsCustomCategory(false);
                        setModalCustomCategoryInput('');
                      }}
                      className="px-2.5 py-1.5 bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/30 rounded-lg text-xs font-bold transition-all flex items-center gap-1 shrink-0"
                      title="Añadir categoría a este rival"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Categoría</span>
                    </button>
                  </div>
                </div>

                {/* Club Content (Pills, tools bar, roster) */}
                <AnimatePresence>
                  {!isCollapsed && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      className="overflow-hidden space-y-4 pt-1"
                    >
                      {/* Category Selector Subset Pills Grouped by Season */}
                      <div className="space-y-2 pt-2 border-t border-white/5 px-2.5 sm:px-4">
                        {(() => {
                          // Group subteams by season
                          const seasonsMap = new Map<string, Team[]>();
                          group.teams.forEach(st => {
                            const s = st.season || '2026-2027';
                            if (!seasonsMap.has(s)) seasonsMap.set(s, []);
                            seasonsMap.get(s)!.push(st);
                          });
                          const sortedSeasons = Array.from(seasonsMap.keys()).sort((a, b) => b.localeCompare(a));
                          const hasMultipleSeasons = sortedSeasons.length > 1;

                          return sortedSeasons.map(seasonKey => {
                            const seasonTeams = seasonsMap.get(seasonKey) || [];
                            return (
                              <div key={seasonKey} className="flex flex-wrap items-center gap-1.5">
                                <span className="text-[10px] font-mono font-black text-blue-300 bg-blue-500/10 border border-blue-500/25 px-2 py-0.5 rounded-lg mr-1 flex items-center gap-1 shrink-0">
                                  <Calendar className="w-2.5 h-2.5 text-blue-400" />
                                  <span>{seasonKey}:</span>
                                </span>
                                {seasonTeams.map(subTeam => {
                                  const isSelected = subTeam.id === activeSubTeam.id;
                                  const pCount = playersByTeamLookup.directByTeam.get(subTeam.id)?.length || 0;
                                  return (
                                    <button
                                      key={subTeam.id}
                                      onClick={() => setSelectedRivalGroupCategory(prev => ({ ...prev, [group.baseName]: subTeam.id }))}
                                      className={cn(
                                        "px-2.5 py-1 rounded-xl text-xs font-bold transition-all border flex items-center gap-1.5",
                                        isSelected 
                                          ? "bg-red-500 text-white border-red-400 shadow-md shadow-red-500/20" 
                                          : "bg-zinc-800 text-zinc-400 hover:text-white border-white/5 hover:bg-zinc-700"
                                      )}
                                    >
                                      <span>
                                        {subTeam.category || 'Sin Cat.'}
                                        {subTeam.division ? ` (${subTeam.division})` : ''}
                                        {subTeam.letter ? ` [${subTeam.letter}]` : ''}
                                      </span>
                                      <span className={cn("text-[9px] px-1 rounded-full", isSelected ? "bg-black/30 text-white" : "bg-zinc-700 text-zinc-400")}>
                                        {pCount}
                                      </span>
                                    </button>
                                  );
                                })}
                              </div>
                            );
                          });
                        })()}
                      </div>

                      {/* Selected Sub-Team Action Tools Bar */}
                      {(() => {
                        const subTeamMatchesCount = matchCountByTeamId.get(activeSubTeam.id) || 0;

                        return (
                          <>
                            <div className="pt-2 border-t border-white/5 space-y-2.5 px-2.5 sm:px-4">
                              <div className="flex items-center gap-2">
                                <span className="inline-flex items-center px-2.5 py-0.5 bg-blue-500/15 text-blue-300 border border-blue-500/30 rounded-lg font-black text-xs uppercase tracking-wider shadow-sm">
                                  {activeSubTeam.season || '2026-2027'}
                                </span>
                                {activeSubTeam.category && (
                                  <span className={cn(
                                    "inline-flex items-center px-2.5 py-0.5 rounded-lg font-black text-xs uppercase tracking-wider shadow-sm border",
                                    /femeni|femenino|femenin|dona/i.test(activeSubTeam.category)
                                      ? "bg-fuchsia-500/20 text-fuchsia-300 border-fuchsia-500/40"
                                      : "bg-gradient-to-r from-red-500/20 to-orange-500/20 text-red-300 border border-red-500/40"
                                  )}>
                                    {activeSubTeam.category}
                                  </span>
                                )}
                                {activeSubTeam.division && (
                                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 bg-blue-500/15 text-blue-300 border border-blue-500/30 rounded-lg font-black text-xs uppercase tracking-wider shadow-sm" title={`División: ${activeSubTeam.division}`}>
                                    <Layers className="w-3 h-3 text-blue-400 shrink-0" />
                                    {activeSubTeam.division}
                                  </span>
                                )}
                                {activeSubTeam.letter && (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-amber-500/20 text-amber-300 border border-amber-500/40 rounded-lg font-black text-xs uppercase tracking-wider">
                                    <Tag className="w-3 h-3 text-amber-400 shrink-0" />
                                    {activeSubTeam.letter}
                                  </span>
                                )}
                                
                                <span className="text-zinc-400 text-xs font-bold">
                                  {playersByTeamLookup.directByTeam.get(activeSubTeam.id)?.length || 0} {t('players')}
                                </span>
                              </div>

                              <div className="flex items-center gap-1.5 flex-wrap">


                                <button 
                                  onClick={() => setReportConfig({ type: 'team', teamId: activeSubTeam.id })}
                                  className="p-1.5 bg-zinc-800 hover:bg-white/10 rounded-lg transition-colors text-zinc-400 hover:text-emerald-500 border border-white/5"
                                  title={t('report')}
                                >
                                  <BarChart3 className="w-4 h-4" />
                                </button>

                                <button 
                                  onClick={() => {
                                    setIsEditingTeam(activeSubTeam.id);
                                    setCurrentTactics(
                                      resolveTacticsForPitchView(activeSubTeam, pitchView, STANDARD_FORMATIONS[0].positions)
                                    );
                                    setIsTacticsEditorOpen(true);
                                  }}
                                  className="p-1.5 bg-zinc-800 hover:bg-white/10 rounded-lg transition-colors text-zinc-400 hover:text-purple-500 border border-white/5"
                                  title={t('tacticalPositions')}
                                >
                                  <Layout className="w-4 h-4" />
                                </button>

                                <button 
                                  onClick={() => {
                                    setIsEditingTeam(activeSubTeam.id);
                                    setNewTeamName(getCleanBaseName(activeSubTeam.name));
                                    setNewTeamAlias(activeSubTeam.alias || '');
                                    setNewTeamDivision(activeSubTeam.division || '');
                                    setNewTeamFcfClubId(activeSubTeam.fcfClubId || activeSubTeam.fcfClubCode || (activeSubTeam as any).clubId || '');
                                    setNewTeamFcfClubCode(activeSubTeam.fcfClubCode || activeSubTeam.fcfClubId || (activeSubTeam as any).clubId || '');
                                     setNewTeamFcfTeamId(activeSubTeam.fcfTeamId || activeSubTeam.codequipo || (activeSubTeam as any).idEquipo || '');
                                     setNewTeamFcfGroupId(activeSubTeam.fcfGroupId || activeSubTeam.grupId || (activeSubTeam as any).idGrupo || '');
                                    setNewTeamVenue(activeSubTeam.venue || '');
                                    setNewTeamStreetAddress(activeSubTeam.streetAddress || '');
                                    setNewTeamPostalCode(activeSubTeam.postalCode || '');
                                    setNewTeamCity(activeSubTeam.city || '');
                                    setNewTeamProvince(activeSubTeam.province || '');
                                    setNewTeamLatitude(activeSubTeam.latitude);
                                    setNewTeamLongitude(activeSubTeam.longitude);
                                    setNewTeamGoogleMapsUrl(activeSubTeam.googleMapsUrl || '');
                                    setNewTeamCoordinates(activeSubTeam.coordinates || (activeSubTeam.latitude != null && activeSubTeam.longitude != null ? `${activeSubTeam.latitude.toFixed(5)}, ${activeSubTeam.longitude.toFixed(5)}` : ''));
                                    setIsLocationModalOpen(false);
                                    setIsLogoSelectorOpen(false);
                                    setNewTeamCategory(toCanonicalTeamCategory(activeSubTeam.category || 'Senior'));
                                    setNewTeamAvatarDisplayMode(activeSubTeam.avatarDisplayMode || 'fullName');
                                    const detectedRivalLetter = activeSubTeam.letter || (activeSubTeam as any).letra_equipo || (activeSubTeam.name ? (activeSubTeam.name.match(/\b([A-F])\b$/i)?.[1]?.toUpperCase()) : '');
                                    setNewTeamLetter(detectedRivalLetter || '');
                                    setNewTeamSeason(resolveTeamSeason(activeSubTeam, competitions, matchesForLists));
                                    setGenerateAllRivalCategories(false);
                                    setIsRivalTeam(true);
                                    setIsTeamFavorite(!!activeSubTeam.isFavorite);
                                    setTeamLogo(activeSubTeam.logoUrl || null);
                                    setTechnicalTeam(activeSubTeam.technicalTeam || []);
                                    setTeamTactics(activeSubTeam.tactics && activeSubTeam.tactics.length > 0 ? activeSubTeam.tactics : STANDARD_FORMATIONS[0].positions);
                                    setNewTeamKits(resolveTeamKitsForEdit(activeSubTeam, true, clubProfile));
                                    setIsAddingTeam(true);
                                  }}
                                  className="px-2.5 py-1.5 bg-blue-600 hover:bg-blue-500 text-white font-black rounded-lg transition-all shadow-md shadow-blue-600/20 flex items-center justify-center gap-1 text-xs cursor-pointer active:scale-95 shrink-0"
                                  title={t("editName") || "Editar"}
                                >
                                  <Edit2 className="w-3.5 h-3.5" />
                                  <span>Editar</span>
                                </button>

                                {/* Plantilla Button */}
                                <button 
                                  onClick={() => setExpandedTeamId(expandedTeamId === activeSubTeam.id ? null : activeSubTeam.id)}
                                  className={cn(
                                    "px-2.5 py-1.5 rounded-lg transition-all border flex items-center gap-1 text-[11px] font-bold",
                                    expandedTeamId === activeSubTeam.id 
                                      ? "bg-zinc-700 text-white border-white/20" 
                                      : "bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white border-white/10"
                                  )}
                                >
                                  {expandedTeamId === activeSubTeam.id ? (
                                    <ChevronUp className="w-3.5 h-3.5 text-zinc-400" />
                                  ) : (
                                    <ChevronDown className="w-3.5 h-3.5 text-zinc-400" />
                                  )}
                                  <span>Plantilla</span>
                                </button>

                                {/* Historial de Partidos Button */}
                                <button 
                                  onClick={() => setExpandedRivalMatchesTeamId(expandedRivalMatchesTeamId === activeSubTeam.id ? null : activeSubTeam.id)}
                                  className={cn(
                                    "px-2.5 py-1.5 rounded-lg transition-all border flex items-center gap-1.5 text-[11px] font-bold",
                                    expandedRivalMatchesTeamId === activeSubTeam.id 
                                      ? "bg-red-500 text-white border-red-400 shadow-md shadow-red-500/20" 
                                      : "bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white border-white/10"
                                  )}
                                  title="Historial de partidos jugados por esta categoría"
                                >
                                  <History className="w-3.5 h-3.5 text-red-400" />
                                  <span>Partidos</span>
                                  <span className={cn(
                                    "px-1.5 py-0.2 rounded-full text-[9px] font-black",
                                    expandedRivalMatchesTeamId === activeSubTeam.id
                                      ? "bg-black/30 text-white"
                                      : subTeamMatchesCount > 0 ? "bg-red-500/20 text-red-300 border border-red-500/30" : "bg-zinc-700 text-zinc-400"
                                  )}>
                                    {subTeamMatchesCount}
                                  </span>
                                </button>

                                <button 
                                  onClick={() => {
                                    setIsAddingPlayer(activeSubTeam.id);
                                    setNewPlayerTeamId(activeSubTeam.id);
                                  }}
                                  className="px-2.5 py-1.5 bg-red-500/10 hover:bg-red-500/20 text-red-400 rounded-lg transition-all border border-red-500/20 flex items-center gap-1 text-[11px] font-bold"
                                  title={t('addPlayer')}
                                >
                                  <Plus className="w-3.5 h-3.5" />
                                  <span>{t('addPlayer')}</span>
                                </button>

                                <button 
                                  onClick={() => handleOpenDeduplicationModal('single', activeSubTeam)}
                                  className="px-2.5 py-1.5 bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 rounded-lg transition-all border border-amber-500/20 flex items-center gap-1 text-[11px] font-bold cursor-pointer"
                                  title="Detectar y unificar jugadores duplicados en este equipo rival"
                                >
                                  <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                                  <span>Duplicados</span>
                                </button>

                                

                                

                                {/* GPS button removed as requested */}


                              </div>
                            </div>

                            {/* Active Sub-Team Matches History */}
                            <AnimatePresence>
                              {expandedRivalMatchesTeamId === activeSubTeam.id && (() => {
                                const allMatches = match ? [match, ...history] : history;
                                const subTeamMatches = allMatches.filter(m => m && (m.teamAId === activeSubTeam.id || m.teamBId === activeSubTeam.id));
                                return (
                                <motion.div
                                  initial={{ height: 0, opacity: 0 }}
                                  animate={{ height: 'auto', opacity: 1 }}
                                  exit={{ height: 0, opacity: 0 }}
                                  className="overflow-hidden space-y-3 pt-3 border-t border-white/5 px-1 sm:px-2"
                                >
                                  <div className="flex items-center justify-between gap-2 flex-wrap px-1">
                                    <div className="flex items-center gap-2">
                                      <History className="w-4 h-4 text-red-400" />
                                      <h4 className="text-xs font-black uppercase tracking-wider text-white">
                                        Historial de Partidos • {activeSubTeam.category || 'Senior'}{activeSubTeam.letter ? ` (${activeSubTeam.letter})` : ''}
                                      </h4>
                                    </div>
                                    {/* Summary mini-stats (PJ, V, E, D, GF, GC) */}
                                    {(() => {
                                      if (subTeamMatches.length === 0) return null;
                                      let won = 0, drawn = 0, lost = 0, gf = 0, gc = 0;
                                      for (const m of subTeamMatches) {
                                        const isA = m.teamAId === activeSubTeam.id;
                                        const myG = isA ? (m.scoreA || 0) : (m.scoreB || 0);
                                        const oppG = isA ? (m.scoreB || 0) : (m.scoreA || 0);
                                        gf += myG;
                                        gc += oppG;
                                        if (myG > oppG) won++;
                                        else if (myG === oppG) drawn++;
                                        else lost++;
                                      }
                                      return (
                                        <div className="flex items-center gap-1.5 text-[10px] font-bold">
                                          <span className="px-2 py-0.5 rounded-md bg-zinc-800 text-zinc-300 border border-white/5">
                                            {subTeamMatches.length} PJ
                                          </span>
                                          <span className="px-1.5 py-0.5 rounded-md bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                                            {won}V
                                          </span>
                                          <span className="px-1.5 py-0.5 rounded-md bg-amber-500/20 text-amber-400 border border-amber-500/30">
                                            {drawn}E
                                          </span>
                                          <span className="px-1.5 py-0.5 rounded-md bg-red-500/20 text-red-400 border border-red-500/30">
                                            {lost}D
                                          </span>
                                          <span className="px-2 py-0.5 rounded-md bg-zinc-800 text-zinc-400 border border-white/5 hidden sm:inline">
                                            {gf} GF - {gc} GC ({gf - gc >= 0 ? `+${gf - gc}` : gf - gc})
                                          </span>
                                        </div>
                                      );
                                    })()}
                                  </div>

                                  {subTeamMatches.length === 0 ? (
                                    <div className="text-center py-6 bg-zinc-950/40 border border-white/5 rounded-2xl p-4 space-y-1">
                                      <p className="text-zinc-300 font-bold text-xs">No hay partidos registrados para esta categoría</p>
                                      <p className="text-zinc-500 text-[11px]">Los partidos que dispute este equipo aparecerán aquí automáticamente con sus resultados y detalles.</p>
                                    </div>
                                  ) : (
                                    <div className="space-y-2">
                                      {(() => {
                                        const sortedMatches = [...subTeamMatches].sort((a, b) => {
                                          const dateA = a.date || new Date(a.startTime || 0).toISOString().split('T')[0];
                                          const dateB = b.date || new Date(b.startTime || 0).toISOString().split('T')[0];
                                          if (dateA !== dateB) return dateB.localeCompare(dateA);
                                          const timeA = a.time || '00:00';
                                          const timeB = b.time || '00:00';
                                          return timeB.localeCompare(timeA);
                                        });

                                        return sortedMatches.map(m => {
                                          const isTeamA = m.teamAId === activeSubTeam.id;
                                          const opponentId = isTeamA ? m.teamBId : m.teamAId;
                                          const opponentTeam = teams.find(t => t.id === opponentId);
                                          const opponentCleanName = opponentTeam ? getCleanBaseName(opponentTeam.name) : 'Rival';
                                          const opponentLetter = opponentTeam?.letter;
                                          const isOpponentLocalClub = opponentTeam ? !opponentTeam.isRival : false;
                                          const isPending = m.status === 'SCHEDULED' || (m.status as string) === 'PENDING' || m.scoreA === undefined || m.scoreB === undefined || m.scoreA === null || m.scoreB === null;
                                           const myScore = isPending ? '-' : (isTeamA ? (m.scoreA ?? 0) : (m.scoreB ?? 0));
                                           const oppScore = isPending ? '-' : (isTeamA ? (m.scoreB ?? 0) : (m.scoreA ?? 0));
                                           
                                           const isWin = !isPending && (isTeamA ? (m.scoreA! > m.scoreB!) : (m.scoreB! > m.scoreA!));
                                           const isDraw = !isPending && (m.scoreA === m.scoreB);
                                           const isLoss = !isPending && (isTeamA ? (m.scoreA! < m.scoreB!) : (m.scoreB! < m.scoreA!));
                                          
                                          const comp = competitions.find(c => c.id === m.competitionId);
                                          const compLabel = comp?.name || (m.eventType ? m.eventType.toUpperCase() : 'PARTIDO');
                                          
                                          // Date formatting
                                          let formattedDate = m.date;
                                          if (formattedDate) {
                                            try {
                                              const [y, mon, d] = formattedDate.split('-');
                                              if (y && mon && d) {
                                                formattedDate = `${d}/${mon}/${y}`;
                                              }
                                            } catch {
                                              // fallback
                                            }
                                          } else if (m.startTime) {
                                            formattedDate = new Date(m.startTime).toLocaleDateString();
                                          } else {
                                            formattedDate = 'Fecha pendiente';
                                          }

                                          return (
                                            <div 
                                              key={m.id}
                                              onClick={() => setReportConfig({ type: 'MATCH', matchId: m.id })}
                                              className="bg-zinc-950/50 hover:bg-zinc-800/60 border border-white/5 hover:border-white/15 rounded-xl p-2.5 sm:p-3 transition-all cursor-pointer group/match shadow-sm"
                                              title="Clic para ver informe del partido"
                                            >
                                              <div className="flex items-center justify-between gap-3 flex-wrap">
                                                {/* Left: Opponent Info & Match Role */}
                                                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                                                  <div className="w-10 h-10 sm:w-11 sm:h-11 flex items-center justify-center font-bold text-xs shrink-0">
                                                    {opponentTeam?.logoUrl ? (
                                                      <img src={opponentTeam.logoUrl} className="w-full h-full object-contain drop-shadow-sm" referrerPolicy="no-referrer" alt="" />
                                                    ) : (
                                                      <div className="w-full h-full rounded-lg bg-zinc-800 flex items-center justify-center text-zinc-300 font-bold text-xs">
                                                        {opponentCleanName[0] || '?'}
                                                      </div>
                                                    )}
                                                  </div>

                                                  <div className="min-w-0 flex-1">
                                                    <div className="flex items-center gap-1.5 flex-wrap">
                                                      <span className="text-xs sm:text-sm font-black text-white group-hover/match:text-red-400 transition-colors truncate" title={opponentCleanName}>
                                                        {opponentCleanName}
                                                      </span>
                                                      {opponentLetter && (
                                                        <span className="text-[9px] px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-300 font-bold border border-amber-500/30 uppercase">
                                                          ({opponentLetter})
                                                        </span>
                                                      )}
                                                      {isOpponentLocalClub ? (
                                                        <span className="text-[9px] px-1.5 py-0.2 rounded bg-emerald-500/20 text-emerald-300 font-bold border border-emerald-500/30">
                                                          Mi Club
                                                        </span>
                                                      ) : (
                                                        <span className="text-[9px] px-1.5 py-0.2 rounded bg-zinc-800 text-zinc-400 border border-white/5">
                                                          Rival
                                                        </span>
                                                      )}
                                                    </div>

                                                    <div className="flex items-center gap-2 text-[10px] text-zinc-400 mt-0.5 flex-wrap">
                                                      <span className="font-semibold text-zinc-300">{formattedDate}</span>
                                                      {m.time && (
                                                        <span>• {m.time}</span>
                                                      )}
                                                      <span className="text-zinc-500">•</span>
                                                      <span className="text-zinc-400 truncate max-w-[120px] sm:max-w-none">{compLabel}</span>
                                                      <span className="text-zinc-500">•</span>
                                                      <span className={cn(
                                                        "px-1.5 py-0.2 rounded text-[9px] font-bold uppercase",
                                                        isTeamA ? "bg-blue-500/10 text-blue-400 border border-blue-500/20" : "bg-purple-500/10 text-purple-400 border border-purple-500/20"
                                                      )}>
                                                        {isTeamA ? "Local" : "Visitante"}
                                                      </span>
                                                    </div>
                                                  </div>
                                                </div>

                                                {/* Right: Score & Result Pill */}
                                                <div className="flex items-center gap-2 shrink-0 ml-auto">
                                                  <div className="flex items-center gap-1.5">
                                                    <div className="px-2.5 py-1 bg-zinc-900 border border-white/10 rounded-lg text-xs sm:text-sm font-mono font-black text-white flex items-center gap-1">
                                                       {isPending ? (
                                                         <span className="text-zinc-400">---</span>
                                                       ) : (
                                                         <>
                                                           <span className={cn(isWin ? "text-emerald-400" : isLoss ? "text-zinc-400" : "text-amber-400")}>{myScore}</span>
                                                           <span className="text-zinc-600">-</span>
                                                           <span className={cn(isLoss ? "text-red-400" : isWin ? "text-zinc-400" : "text-amber-400")}>{oppScore}</span>
                                                         </>
                                                       )}
                                                     </div>

                                                     <span className={cn(
                                                         "w-6 h-6 rounded-lg font-black text-[11px] flex items-center justify-center border",
                                                         isPending && "bg-zinc-800 text-zinc-400 border-zinc-700",
                                                         isWin && "bg-emerald-500/20 text-emerald-400 border-emerald-500/40",
                                                         isDraw && "bg-amber-500/20 text-amber-400 border-amber-500/40",
                                                         isLoss && "bg-red-500/20 text-red-400 border-red-500/40"
                                                     )}>
                                                       {isPending ? "P" : isWin ? "V" : isDraw ? "E" : "D"}
                                                     </span>
                                                  </div>

                                                  <button
                                                    onClick={(e) => {
                                                      e.stopPropagation();
                                                      setReportConfig({ type: 'MATCH', matchId: m.id });
                                                    }}
                                                    className="p-1.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-400 hover:text-white rounded-lg transition-colors border border-white/5"
                                                    title="Ver informe detallado del partido"
                                                  >
                                                    <BarChart3 className="w-3.5 h-3.5" />
                                                  </button>
                                                </div>
                                              </div>
                                            </div>
                                          );
                                        });
                                      })()}
                                    </div>
                                  )}
                                </motion.div>
                                );
                              })()}
                            </AnimatePresence>
                          </>
                        );
                      })()}

                      {/* Active Sub-Team Player Roster */}
                      <AnimatePresence>
                        {expandedTeamId === activeSubTeam.id && (
                          <motion.div
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: 'auto', opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            className="overflow-hidden mt-3 pt-3 border-t border-white/5"
                          >
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-white/5 mb-2 px-2.5 sm:px-4">
                              <div className="flex items-center gap-1.5">
                                <Users className="w-4 h-4 text-zinc-400" />
                                <span className="text-xs font-black uppercase tracking-wider text-zinc-300">
                                  Plantilla Oficial ({players.filter(p => p.teamId === activeSubTeam.id || (p.originalTeamId === activeSubTeam.id && p.teamId !== activeSubTeam.id)).length} Jugadores)
                                </span>
                              </div>

                              {/* Avatar Display Selection Selector */}
                              <div className="flex items-center gap-2 bg-zinc-950/80 px-2.5 py-1.5 rounded-xl border border-white/5 shadow-inner">
                                <span className="text-[10px] font-black uppercase text-zinc-500 tracking-wider">
                                  Avatar:
                                </span>
                                <div className="flex items-center gap-1">
                                  {(['firstName', 'firstSurname', 'fullName', 'alias'] as const).map((mode) => {
                                    const labels: Record<string, string> = {
                                      firstName: 'Nombre',
                                      firstSurname: 'Apellido',
                                      fullName: 'Nombre+Ap',
                                      alias: 'Alias'
                                    };
                                    const isActive = (liveAvatarSettings?.avatarDisplayMode || 'fullName') === mode;
                                    return (
                                      <button
                                        key={mode}
                                        type="button"
                                        onClick={() => {
                                          const updated = { ...liveAvatarSettings, avatarDisplayMode: mode };
                                          setLiveAvatarSettings(updated);
                                          safeLocalStorage.setItem('futsal_live_avatar_settings', JSON.stringify(updated));
                                        }}
                                        className={cn(
                                          "px-2 py-0.5 rounded text-[10px] font-black uppercase transition-all select-none cursor-pointer",
                                          isActive 
                                            ? "bg-emerald-500 text-black shadow-md scale-105" 
                                            : "bg-zinc-800 text-zinc-400 hover:text-white hover:bg-zinc-700"
                                        )}
                                      >
                                        {labels[mode]}
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                            </div>

                            <div className="grid grid-cols-3 xs:grid-cols-4 sm:grid-cols-5 md:grid-cols-6 lg:grid-cols-7 xl:grid-cols-6 2xl:grid-cols-8 gap-1 sm:gap-1.5 px-1 sm:px-1.5">
                              {players.filter(p => p.teamId === activeSubTeam.id || (p.originalTeamId === activeSubTeam.id && p.teamId !== activeSubTeam.id))
                                .sort((a, b) => {
                                  // Sort by status group (active first, with injured priority) then by number
                                  const statusA = getEffectivePlayerDisplayStatus(a);
                                  const statusB = getEffectivePlayerDisplayStatus(b);
                                  const groupA = PLAYER_STATUS_LABELS[statusA]?.group === 'active' ? 0 : 1;
                                  const groupB = PLAYER_STATUS_LABELS[statusB]?.group === 'active' ? 0 : 1;
                                  
                                  if (groupA !== groupB) return groupA - groupB;
                                  return a.number - b.number;
                                })
                                .map(player => (
                                  <div 
                                    key={player.id} 
                                    onClick={() => {
                                      const isLoanedOut = isPlayerActivelyLoanedOutFromTeam(player, activeSubTeam.id, players, teams, competitions, matchesForLists);
                                      const rawBase = player.status === 'injured'
                                        ? (player.originalTeamId && player.originalTeamId !== activeSubTeam.id ? 'loan_season' : 'squad')
                                        : (player.status || 'squad');
                                      const effectivePStatus = isLoanedOut ? 'return_available' : (rawBase === 'return_available' ? 'squad' : rawBase);
                                      openEditPlayerModal(player, effectivePStatus);
                                    }}
                                    className="flex flex-col items-center p-1 sm:p-1.5 pt-1.5 pb-2 bg-zinc-950/40 hover:bg-zinc-800/50 rounded-2xl border border-white/5 hover:border-red-500/30 transition-all relative group/player cursor-pointer select-none"
                                  >
                                    <div className="relative w-full aspect-square p-[1px]">
                                      <PlayerAvatar 
                                        player={player} 
                                        viewingTeamId={activeSubTeam.id}
                                        className="w-full h-full rounded-full border border-white/10 shadow-inner" 
                                      />

                                      <div 
                                        className="absolute -bottom-0.5 -left-0.5 sm:bottom-0 sm:left-0 bg-red-500 text-white font-black font-mono text-xs sm:text-sm w-7 h-7 sm:w-8.5 sm:h-8.5 min-w-[28px] sm:min-w-[34px] rounded-full flex items-center justify-center shadow-2xl border-2 sm:border-[2.5px] border-zinc-950 ring-2 ring-red-500/40 z-10 select-none"
                                        title={`Dorsal: #${player.number}`}
                                      >
                                        {player.number}
                                      </div>

                                      {(() => {
                                        const normPos = normalizePlayerPosition(player.position);
                                        return (
                                          <div 
                                            className="absolute -bottom-0.5 -right-0.5 sm:bottom-0 sm:right-0 bg-zinc-900/90 text-zinc-200 font-black text-[8px] sm:text-[9px] px-1.5 py-0.5 rounded-md border border-white/15 shadow-lg z-10 uppercase tracking-tight whitespace-nowrap backdrop-blur-sm select-none flex items-center gap-1"
                                            title={`Oficial: ${POSITION_LABELS[normPos]}${player.side ? ` (${player.side})` : ''}${player.secondaryPosition ? ` • Alternativa: ${POSITION_LABELS[player.secondaryPosition] || player.secondaryPosition}` : ''}`}
                                          >
                                            <span>
                                              {POSITION_LABELS[normPos]}
                                              {normPos === 'ALA' && player.side ? ` ${player.side[0]}` : ''}
                                            </span>
                                            {player.secondaryPosition && (
                                              <span className="text-[7px] text-amber-400 font-normal border-l border-white/20 pl-1">
                                                +{POSITION_LABELS[player.secondaryPosition]?.slice(0, 3) || player.secondaryPosition}
                                              </span>
                                            )}
                                          </div>
                                        );
                                      })()}

                                      {/* Strength badge: bottom of avatar circle above name */}
                                      <div 
                                        className="absolute top-1/2 -translate-y-1/2 right-0 bg-zinc-950/95 text-amber-300 font-black text-[8px] sm:text-[9px] px-1.5 py-0.5 rounded-full border border-amber-500/40 shadow-lg z-20 select-none flex items-center gap-0.5 leading-none backdrop-blur-xs whitespace-nowrap pointer-events-none"
                                        title={`Fuerza: ${player.strength ?? 5} / 10`}
                                      >
                                        <span>⚡</span>
                                        <span>{player.strength ?? 5}</span>
                                      </div>

                                      <div className="absolute top-0.5 right-0.5 flex items-center gap-0.5 z-40">
                                        <button 
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            const isLoanedOut = isPlayerActivelyLoanedOutFromTeam(player, activeSubTeam.id, players, teams, competitions, matchesForLists);
                                            const effectivePStatus = isLoanedOut ? 'return_available' : (player.status === 'return_available' ? 'squad' : (player.status || 'squad'));
                                            openEditPlayerModal(player, effectivePStatus);
                                          }}
                                          className="p-1 bg-zinc-900/90 hover:bg-blue-500/20 text-blue-400 rounded-full border border-white/10 transition-colors shadow-md"
                                          title={t('edit' as any) || 'Editar'}
                                        >
                                          <Edit2 className="w-3 h-3" />
                                        </button>
                                      </div>
                                    </div>

                                    <div className="text-center w-full min-w-0 px-0.5 mt-2 sm:mt-2.5">
                                      <p className="font-bold text-[11px] sm:text-xs uppercase truncate text-white flex items-center justify-center gap-1" title={player.name}>
                                        <span className="truncate">{getAvatarText(player, liveAvatarSettings?.avatarDisplayMode || 'fullName')}</span>
                                        {isMixedOriginFemalePlayer(player, activeSubTeam, competitions) && (
                                          <span className="shrink-0 px-1 py-0.2 rounded text-[8px] font-black bg-pink-500/20 text-pink-300 border border-pink-500/40 leading-tight" title="Jugadora Femenina">
                                            FEM
                                          </span>
                                        )}
                                      </p>
                                      {isPlayerInjured(player) && (
                                        <div className="mt-1 flex justify-center">
                                          <span className={cn("inline-flex items-center gap-1 px-1.5 py-0.2 rounded text-[8px] font-black uppercase border leading-tight", PLAYER_STATUS_LABELS.injured.badgeColor)}>
                                            <Stethoscope className="w-2.5 h-2.5 shrink-0" />
                                            <span>{getPlayerStatusText('injured', t)}</span>
                                          </span>
                                        </div>
                                      )}
                                      <p className="hidden text-[9px] font-mono font-bold text-emerald-400/90 truncate" title={`ID Jugador FCF: ${player.idFcf || resolveValidFcfId(player.idFcf, player.name)}`}>
                                        ID: {player.idFcf || resolveValidFcfId(player.idFcf, player.name)}
                                      </p>
                                    </div>
                                  </div>
                                )
                              )}
                            </div>

                            {activeSubTeam.technicalTeam && activeSubTeam.technicalTeam.length > 0 && (
                              <div className="space-y-2 pt-3 mt-2 border-t border-white/5 px-1 sm:px-1.5">
                                <div className="flex items-center gap-2 px-1.5">
                                  <div className="px-2.5 py-1 rounded-lg border text-xs font-bold flex items-center gap-1.5 shadow-sm bg-purple-500/10 text-purple-400 border-purple-500/20">
                                    <Users className="w-3.5 h-3.5" />
                                    <span>Cuerpo Técnico</span>
                                    <span className="opacity-80 font-mono text-[10px] bg-black/30 px-1.5 py-0.2 rounded-full">
                                      {activeSubTeam.technicalTeam.length}
                                    </span>
                                  </div>
                                </div>
                                <div className="grid grid-cols-3 xs:grid-cols-4 sm:grid-cols-5 md:grid-cols-6 lg:grid-cols-7 xl:grid-cols-6 2xl:grid-cols-8 gap-1 sm:gap-1.5">
                                  {activeSubTeam.technicalTeam.map((member, idx) => (
                                    <div 
                                      key={`TECH_TEAM_SUB_${member.id || idx}`} 
                                      className="flex flex-col items-center p-1 sm:p-1.5 pt-1.5 pb-2 bg-zinc-950/40 rounded-2xl border border-white/5 select-none"
                                    >
                                      <div className="relative w-full aspect-square p-[1px]">
                                        <div className="w-full h-full rounded-full border border-purple-500/30 bg-zinc-800 flex items-center justify-center overflow-hidden">
                                          {member.photoUrl ? (
                                            <img src={member.photoUrl} className="w-full h-full object-cover" referrerPolicy="no-referrer" alt="" />
                                          ) : (
                                            <Users className="w-6 h-6 sm:w-7 sm:h-7 text-purple-400" />
                                          )}
                                        </div>
                                        {member.role && (
                                          <div 
                                            className="absolute -bottom-0.5 left-1/2 -translate-x-1/2 bg-zinc-900/90 text-zinc-200 font-bold text-[8px] sm:text-[9px] px-2 py-0.5 rounded-full flex items-center justify-center shadow-lg border border-white/15 z-10 whitespace-nowrap max-w-[90%] truncate backdrop-blur-sm"
                                            title={member.role}
                                          >
                                            {member.role}
                                          </div>
                                        )}
                                      </div>
                                      <div className="text-center w-full min-w-0 px-0.5 mt-1">
                                        <p className="font-bold text-[11px] sm:text-xs uppercase truncate text-white" title={member.name}>{member.name}</p>
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}

                               {(() => {
                                 const resolvedKits = resolveTeamKitsForEdit(activeSubTeam, true, clubProfile);

                                  const allMatchesList = matchesForLists;
                                  const assignedComps = (Array.isArray(competitions) ? competitions : []).filter(comp => {
                                    if (comp.teamId === activeSubTeam.id) return true;
                                    if (comp.participatingTeamIds?.includes(activeSubTeam.id)) return true;
                                    const cMatches = matchesByCompIdMap.get(comp.id) || [];
                                    if (cMatches.some(m => m.teamAId === activeSubTeam.id || m.teamBId === activeSubTeam.id)) return true;
                                    if (activeSubTeam.category && doesCompetitionMatchCategoryFilter(comp, `team:${activeSubTeam.id}`, categoryFilterOptions, teams, allMatchesList)) {
                                      return true;
                                    }
                                    return false;
                                  });
                                  return (
                                    <>
                                      <div className="col-span-full pt-3 mt-3 border-t border-dashed border-white/10 space-y-2 px-2.5 sm:px-4">
                                        <div className="flex items-center gap-1.5">
                                          <Shirt className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                                          <p className="text-[10px] font-black text-amber-400 uppercase tracking-wider">
                                            Equipaciones Oficiales ({resolvedKits.length === 1 ? "1ª Equipación" : "1ª y 2ª Equipación"})
                                          </p>
                                        </div>
                                        <KitDisplay kits={resolvedKits} />
                                      </div>
                                      {assignedComps.length > 0 && (
                                        <div className="col-span-full pt-3 mt-3 border-t border-dashed border-white/10 space-y-2 px-2.5 sm:px-4">
                                          {assignedComps.map(comp => {
                                            const compMatches = allMatchesList.filter(m => m.competitionId === comp.id && (m.teamAId === activeSubTeam.id || m.teamBId === activeSubTeam.id));
                                            return (
                                              <div
                                                key={`RIVAL_ASSIGNED_COMP_${activeSubTeam.id}_${comp.id}`}
                                                onClick={(e) => {
                                                  e.stopPropagation();
                                                  handleOpenCompetitionFromTeam(comp, allMatchesList);
                                                }}
                                                className="flex items-center gap-2 bg-gradient-to-r from-zinc-950 to-zinc-900 hover:from-zinc-900 hover:to-zinc-800 border border-red-500/30 hover:border-red-400/60 rounded-xl p-2 pr-3 transition-all cursor-pointer shadow-sm group/comp"
                                                title="Hacer clic para abrir esta competición"
                                              >
                                                <div className="w-7 h-7 rounded-lg bg-red-500/15 border border-red-500/30 text-red-400 flex items-center justify-center shrink-0 group-hover/comp:scale-105 transition-transform">
                                                  <Trophy className="w-3.5 h-3.5" />
                                                </div>
                                                <div className="min-w-0">
                                                  <div className="flex items-center gap-1.5 flex-wrap">
                                                    <span className="font-extrabold text-xs text-white group-hover/comp:text-red-300 transition-colors line-clamp-2 leading-tight break-words max-w-[220px]" title={comp.name}>
                                                      {comp.name}
                                                    </span>
                                                    {comp.division && (
                                                      <span className="text-[9px] font-bold text-blue-300 bg-blue-500/20 border border-blue-500/30 px-1.5 py-0.2 rounded-md uppercase shrink-0">
                                                        {comp.division}
                                                      </span>
                                                    )}
                                                  </div>
                                                  <p className="text-[9px] text-zinc-400 font-medium">
                                                    {compMatches.length} {compMatches.length === 1 ? "partido" : "partidos"}
                                                  </p>
                                                </div>
                                                <ChevronRight className="w-3.5 h-3.5 text-zinc-500 group-hover/comp:text-red-400 transition-colors shrink-0 ml-auto" />
                                              </div>
                                            );
                                          })}
                                        </div>
                                      )}
                                    </>
                                  );
                              })()}
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
          {groups.length > visibleRivalGroups.length && (
            <div className="col-span-full flex justify-center pt-2">
              <button
                type="button"
                onClick={() => setVisibleRivalGroupsLimit(prev => prev + 30)}
                className="w-full max-w-md py-3 bg-zinc-900 hover:bg-zinc-800 border border-red-500/20 rounded-2xl text-xs font-black uppercase tracking-wider text-red-400 transition-colors cursor-pointer"
              >
                Mostrar más clubes rivales ({groups.length - visibleRivalGroups.length} restantes)
              </button>
            </div>
          )}
          </>
          );
        })()}
        </div>
      </CategoryWindowsTabs>
      </div>
    </motion.div>
  );
};
