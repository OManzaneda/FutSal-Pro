import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  ArrowRightLeft,
  Bug,
  CheckCircle2,
  CopyCheck,
  History,
  RefreshCw,
  RotateCcw,
  Search,
  Shield,
  Sparkles,
  UserCheck,
  UserMinus,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { Competition, Match, Player, Team } from '../types';
import { analyzeCareerHistoryDiagnostics, PlayerCareerProfile } from '../lib/playerHistory';
import { PlayerCareerTimeline } from './PlayerCareerTimeline';
import { cn } from '../lib/utils';

interface PlayerHistoryStatsPanelProps {
  careerProfiles: PlayerCareerProfile[];
  dismissedKeys: string[];
  onDismissRivalLink: (dismissKey: string) => void;
  onRestoreDismissedLinks: () => void;
  onSelectClubPlayer?: (player: Player) => void;
  players?: Player[];
  teams?: Team[];
  competitions?: Competition[];
  matches?: Match[];
  onOpenDeduplicationModal?: (scope: 'all_local' | 'all_rival' | 'single', team?: Team | null) => void;
}

export const PlayerHistoryStatsPanel: React.FC<PlayerHistoryStatsPanelProps> = ({
  careerProfiles,
  dismissedKeys,
  onDismissRivalLink,
  onRestoreDismissedLinks,
  onSelectClubPlayer,
  players = [],
  teams = [],
  competitions = [],
  matches = [],
  onOpenDeduplicationModal,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [rivalFilter, setRivalFilter] = useState<'ALL' | 'left_to_rival' | 'joined_from_rival'>('ALL');
  const [clubFilter, setClubFilter] = useState<'ALL' | 'MULTI_SEASON' | 'WITH_LOANS'>('ALL');
  const [personTypeFilter, setPersonTypeFilter] = useState<'ALL' | 'player' | 'staff'>('ALL');
  const [selectedCareerKey, setSelectedCareerKey] = useState<string | null>(null);
  const [isDebuggerOpen, setIsDebuggerOpen] = useState(false);
  const [debuggerTab, setDebuggerTab] = useState<'conflicts' | 'weak_matches' | 'duplicates' | 'leagues'>('conflicts');
  const [debugMode, setDebugMode] = useState(false);

  const diagnostics = useMemo(
    () =>
      analyzeCareerHistoryDiagnostics({
        careerProfiles,
        players,
        teams,
        competitions,
        matches,
      }),
    [careerProfiles, players, teams, competitions, matches]
  );

  const myClubCareers = useMemo(
    () => careerProfiles.filter((p) => p.hasMyClubHistory),
    [careerProfiles]
  );

  const clubPlayersCount = useMemo(
    () => myClubCareers.filter((p) => p.hasPlayerHistory).length,
    [myClubCareers]
  );

  const clubStaffCount = useMemo(
    () => myClubCareers.filter((p) => p.hasTechnicalStaffHistory).length,
    [myClubCareers]
  );

  const rivalTransitionCareers = useMemo(() => {
    return myClubCareers
      .filter((p) => p.hasRivalHistory && p.transferDirection)
      .sort((a, b) => {
        if (a.transferDirection === 'left_to_rival' && b.transferDirection !== 'left_to_rival') return -1;
        if (a.transferDirection !== 'left_to_rival' && b.transferDirection === 'left_to_rival') return 1;
        return a.displayName.localeCompare(b.displayName);
      });
  }, [myClubCareers]);

  const filteredRivalTransitions = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return rivalTransitionCareers.filter((p) => {
      if (personTypeFilter === 'player' && !p.hasPlayerHistory) return false;
      if (personTypeFilter === 'staff' && !p.hasTechnicalStaffHistory) return false;
      if (rivalFilter === 'left_to_rival' && p.transferDirection !== 'left_to_rival' && p.transferDirection !== 'both') {
        return false;
      }
      if (rivalFilter === 'joined_from_rival' && p.transferDirection !== 'joined_from_rival' && p.transferDirection !== 'both') {
        return false;
      }
      if (!q) return true;
      return (
        p.displayName.toLowerCase().includes(q) ||
        (p.idFcf || '').toLowerCase().includes(q) ||
        p.staffRoles.some((r) => r.toLowerCase().includes(q)) ||
        p.stints.some((s) => s.teamName.toLowerCase().includes(q) || s.season.toLowerCase().includes(q))
      );
    });
  }, [rivalTransitionCareers, rivalFilter, personTypeFilter, searchQuery]);

  const filteredClubCareers = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return myClubCareers
      .filter((p) => {
        if (personTypeFilter === 'player' && !p.hasPlayerHistory) return false;
        if (personTypeFilter === 'staff' && !p.hasTechnicalStaffHistory) return false;
        if (clubFilter === 'MULTI_SEASON' && p.seasonsCount < 2) return false;
        if (clubFilter === 'WITH_LOANS' && !p.hasLoanHistory) return false;
        if (!q) return true;
        return (
          p.displayName.toLowerCase().includes(q) ||
          (p.idFcf || '').toLowerCase().includes(q) ||
          p.staffRoles.some((r) => r.toLowerCase().includes(q)) ||
          p.stints.some(
            (s) =>
              s.teamName.toLowerCase().includes(q) ||
              s.category.toLowerCase().includes(q) ||
              (s.loanTypeLabel || '').toLowerCase().includes(q) ||
              (s.staffRole || '').toLowerCase().includes(q)
          )
        );
      })
      .sort((a, b) => {
        if (b.seasonsCount !== a.seasonsCount) return b.seasonsCount - a.seasonsCount;
        if (b.totalMatches !== a.totalMatches) return b.totalMatches - a.totalMatches;
        return a.displayName.localeCompare(b.displayName);
      });
  }, [myClubCareers, clubFilter, personTypeFilter, searchQuery]);

  const activeSelectedProfile = useMemo(
    () => (selectedCareerKey ? careerProfiles.find((p) => p.careerKey === selectedCareerKey) || null : null),
    [careerProfiles, selectedCareerKey]
  );

  const multiSeasonCount = useMemo(
    () => myClubCareers.filter((p) => p.seasonsCount >= 2).length,
    [myClubCareers]
  );

  return (
    <div className="space-y-6">
      {/* KPI Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-zinc-900/60 border border-white/10 rounded-2xl p-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 flex items-center justify-center shrink-0">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[10px] font-black uppercase tracking-wider text-zinc-400">
              Miembros en Historial del Club
            </p>
            <p className="text-xl font-black text-white">{myClubCareers.length}</p>
            <p className="text-[10px] text-zinc-400">
              {clubPlayersCount} jugadores • {clubStaffCount} equipo técnico
            </p>
          </div>
        </div>

        <div className="bg-zinc-900/60 border border-white/10 rounded-2xl p-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-cyan-500/15 border border-cyan-500/30 text-cyan-400 flex items-center justify-center shrink-0">
            <History className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[10px] font-black uppercase tracking-wider text-zinc-400">
              Con 2+ Temporadas Registradas
            </p>
            <p className="text-xl font-black text-white">{multiSeasonCount}</p>
          </div>
        </div>

        <div className="bg-zinc-900/60 border border-rose-500/25 rounded-2xl p-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-400 flex items-center justify-center shrink-0">
            <ArrowRightLeft className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[10px] font-black uppercase tracking-wider text-zinc-400">
              Movimientos con Equipos Rivales
            </p>
            <p className="text-xl font-black text-rose-300">{rivalTransitionCareers.length}</p>
          </div>
        </div>
      </div>

      {/* Global Search Input */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Buscar jugador, cuerpo técnico, equipo, temporada o ID FCF..."
            className="w-full bg-zinc-900/80 border border-white/10 rounded-xl pl-10 pr-10 py-2.5 text-xs font-medium text-white placeholder-zinc-500 focus:outline-none focus:border-emerald-500/50 transition-all"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-3.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => setIsDebuggerOpen((v) => !v)}
            className={cn(
              'inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl border text-xs font-black transition-all cursor-pointer shrink-0',
              isDebuggerOpen
                ? 'bg-amber-500 text-black border-amber-400 shadow-lg shadow-amber-500/20'
                : diagnostics.totalIssuesCount > 0
                  ? 'bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border-amber-500/35'
                  : 'bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
            )}
          >
            <Bug className="w-3.5 h-3.5" />
            <span>Depurar Errores</span>
            <span
              className={cn(
                'px-1.5 py-0.5 rounded-full text-[10px] font-black',
                isDebuggerOpen
                  ? 'bg-black/20 text-black'
                  : diagnostics.totalIssuesCount > 0
                    ? 'bg-amber-500/25 text-amber-200'
                    : 'bg-emerald-500/20 text-emerald-200'
              )}
            >
              {diagnostics.totalIssuesCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setDebugMode((v) => !v)}
            className={cn(
              'inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl border text-xs font-bold transition-colors cursor-pointer shrink-0',
              debugMode
                ? 'bg-cyan-500/20 text-cyan-200 border-cyan-500/40'
                : 'bg-zinc-800 hover:bg-zinc-700 text-zinc-300 border-white/10'
            )}
            title="Mostrar IDs FCF internos, claves de emparejamiento y fuentes en cada ficha"
          >
            <span>Traza IDs</span>
          </button>

          {dismissedKeys.length > 0 && (
            <button
              type="button"
              onClick={onRestoreDismissedLinks}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white border border-white/10 text-xs font-bold transition-colors cursor-pointer shrink-0"
              title="Volver a mostrar coincidencias con rivales descartadas manualmente"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Restaurar ({dismissedKeys.length})</span>
            </button>
          )}
        </div>
      </div>

      {/* INTERACTIVE ERROR DEBUGGER PANEL */}
      {isDebuggerOpen && (
        <div className="bg-zinc-900/80 border border-amber-500/30 rounded-2xl p-4 sm:p-5 space-y-4 shadow-2xl">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-3">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-400">
                <Bug className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm font-black text-white uppercase tracking-wider">
                  Depurador de Historial, Duplicados y Ligas
                </h2>
                <p className="text-[11px] text-zinc-400">
                  Auditoría automática de falsos traspasos, homónimos sin ID FCF, duplicados y ligas desactualizadas
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setIsDebuggerOpen(false)}
              className="self-end sm:self-auto px-2.5 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs font-bold cursor-pointer"
            >
              Cerrar depurador
            </button>
          </div>

          {/* Debugger Subtabs */}
          <div className="flex items-center gap-1.5 flex-wrap">
            {[
              {
                id: 'conflicts',
                label: 'Conflictos Misma Temporada',
                count: diagnostics.sameSeasonConflicts.length,
              },
              {
                id: 'weak_matches',
                label: 'Rivales sin ID FCF',
                count: diagnostics.weakRivalMatches.length,
              },
              {
                id: 'duplicates',
                label: 'Jugadores Duplicados',
                count:
                  diagnostics.duplicatePlayerGroupsLocal.length +
                  diagnostics.duplicatePlayerGroupsRival.length +
                  diagnostics.possibleDuplicateCareers.length,
              },
              {
                id: 'leagues',
                label: 'Ligas y Metadatos',
                count: diagnostics.staleCompetitions.length + diagnostics.teamsMissingMetadata.length,
              },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setDebuggerTab(tab.id as any)}
                className={cn(
                  'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer',
                  debuggerTab === tab.id
                    ? 'bg-amber-500/20 text-amber-200 border-amber-500/40'
                    : 'bg-zinc-950/70 text-zinc-400 hover:text-white border-white/10'
                )}
              >
                <span>{tab.label}</span>
                <span
                  className={cn(
                    'px-1.5 py-0.2 rounded-full text-[10px] font-black',
                    tab.count > 0 ? 'bg-amber-500/25 text-amber-300' : 'bg-white/5 text-zinc-500'
                  )}
                >
                  {tab.count}
                </span>
              </button>
            ))}
          </div>

          {/* Tab 1: Same-season Rival Conflicts */}
          {debuggerTab === 'conflicts' && (
            <div className="space-y-2.5">
              {diagnostics.sameSeasonConflicts.length === 0 ? (
                <div className="p-6 rounded-xl bg-zinc-950/50 border border-white/5 text-center text-xs text-emerald-300 flex items-center justify-center gap-2">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>No hay conflictos de jugador en club propio y rival en la misma temporada.</span>
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5 max-h-[45vh] overflow-y-auto pr-1">
                  {diagnostics.sameSeasonConflicts.map((item) => (
                    <div
                      key={item.profile.careerKey}
                      className="bg-zinc-950/80 border border-orange-500/30 rounded-xl p-3 space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-xs font-black text-white truncate">
                            {item.profile.displayName}
                          </div>
                          <div className="text-[10px] text-orange-300 font-semibold">
                            Temporada en conflicto: {item.seasons.join(', ')}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setSelectedCareerKey(item.profile.careerKey)}
                          className="px-2 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-[10px] font-bold cursor-pointer shrink-0"
                        >
                          Ver historial
                        </button>
                      </div>
                      <div className="text-[11px] text-zinc-300 space-y-0.5">
                        <div>
                          <span className="text-emerald-400 font-bold">Tu club:</span>{' '}
                          {item.myClubTeams.join(', ')}
                        </div>
                        <div>
                          <span className="text-rose-400 font-bold">Rival:</span>{' '}
                          {item.rivalTeams.join(', ')}
                        </div>
                      </div>
                      {item.dismissKeys.length > 0 && (
                        <div className="pt-1 flex justify-end">
                          <button
                            type="button"
                            onClick={() => item.dismissKeys.forEach((k) => onDismissRivalLink(k))}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-500/30 text-[10px] font-black cursor-pointer"
                          >
                            <XCircle className="w-3 h-3" />
                            <span>Descartar enlace rival (homónimo)</span>
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Tab 2: Weak Rival Matches (Name-only without matching FCF ID) */}
          {debuggerTab === 'weak_matches' && (
            <div className="space-y-2.5">
              {diagnostics.weakRivalMatches.length === 0 ? (
                <div className="p-6 rounded-xl bg-zinc-950/50 border border-white/5 text-center text-xs text-emerald-300 flex items-center justify-center gap-2">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Todos los enlaces con rivales están respaldados por un ID FCF oficial coincidente.</span>
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5 max-h-[45vh] overflow-y-auto pr-1">
                  {diagnostics.weakRivalMatches.map((item) => (
                    <div
                      key={item.profile.careerKey}
                      className="bg-zinc-950/80 border border-amber-500/25 rounded-xl p-3 space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-xs font-black text-white truncate">
                            {item.profile.displayName}
                          </div>
                          <div className="text-[10px] text-amber-300">
                            Coincidencia por nombre sin ID FCF oficial en el registro rival
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setSelectedCareerKey(item.profile.careerKey)}
                          className="px-2 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-[10px] font-bold cursor-pointer shrink-0"
                        >
                          Revisar
                        </button>
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {item.rivalStints.map((rs, idx) => (
                          <span
                            key={`${rs.stintKey}_${idx}`}
                            className="px-2 py-0.5 rounded bg-rose-500/10 border border-rose-500/25 text-rose-200 text-[10px] font-mono"
                          >
                            {rs.season} • {rs.teamShortLabel || rs.teamName} ({rs.sources.join(', ')})
                          </span>
                        ))}
                      </div>
                      {item.dismissKeys.length > 0 && (
                        <div className="pt-1 flex justify-end">
                          <button
                            type="button"
                            onClick={() => item.dismissKeys.forEach((k) => onDismissRivalLink(k))}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-500/30 text-[10px] font-black cursor-pointer"
                          >
                            <XCircle className="w-3 h-3" />
                            <span>No es el mismo jugador</span>
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Tab 3: Duplicate Players & Possible Duplicate Careers */}
          {debuggerTab === 'duplicates' && (
            <div className="space-y-3">
              {onOpenDeduplicationModal && (
                <div className="flex flex-wrap items-center gap-2 bg-zinc-950/70 p-3 rounded-xl border border-white/10">
                  <div className="flex-1 min-w-[200px]">
                    <p className="text-xs font-black text-white">Asistente de Unificación de Plantillas</p>
                    <p className="text-[11px] text-zinc-400">
                      Detectados {diagnostics.duplicatePlayerGroupsLocal.length} grupos duplicados en tu club y{' '}
                      {diagnostics.duplicatePlayerGroupsRival.length} en rivales.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenDeduplicationModal('all_local')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black text-xs font-black cursor-pointer"
                  >
                    <CopyCheck className="w-3.5 h-3.5" />
                    <span>Unificar Mi Club ({diagnostics.duplicatePlayerGroupsLocal.length})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenDeduplicationModal('all_rival')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 border border-white/10 text-xs font-bold cursor-pointer"
                  >
                    <CopyCheck className="w-3.5 h-3.5" />
                    <span>Unificar Rivales ({diagnostics.duplicatePlayerGroupsRival.length})</span>
                  </button>
                </div>
              )}

              {diagnostics.possibleDuplicateCareers.length === 0 &&
              diagnostics.duplicatePlayerGroupsLocal.length === 0 &&
              diagnostics.duplicatePlayerGroupsRival.length === 0 ? (
                <div className="p-6 rounded-xl bg-zinc-950/50 border border-white/5 text-center text-xs text-emerald-300 flex items-center justify-center gap-2">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>No se detectaron perfiles ni fichas duplicadas.</span>
                </div>
              ) : (
                diagnostics.possibleDuplicateCareers.length > 0 && (
                  <div className="space-y-2 max-h-[38vh] overflow-y-auto pr-1">
                    <p className="text-[11px] font-bold text-zinc-400 uppercase tracking-wider">
                      Posibles perfiles duplicados en Historial ({diagnostics.possibleDuplicateCareers.length})
                    </p>
                    {diagnostics.possibleDuplicateCareers.map((pair, idx) => (
                      <div
                        key={`${pair.profiles[0].careerKey}_${pair.profiles[1].careerKey}_${idx}`}
                        className="bg-zinc-950/80 border border-white/10 rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap text-xs font-black text-white">
                            <span>{pair.profiles[0].displayName}</span>
                            <span className="text-zinc-500">↔</span>
                            <span>{pair.profiles[1].displayName}</span>
                          </div>
                          <p className="text-[10px] text-amber-300">{pair.reason}</p>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => setSelectedCareerKey(pair.profiles[0].careerKey)}
                            className="px-2 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-[10px] font-bold cursor-pointer"
                          >
                            Perfil 1
                          </button>
                          <button
                            type="button"
                            onClick={() => setSelectedCareerKey(pair.profiles[1].careerKey)}
                            className="px-2 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-[10px] font-bold cursor-pointer"
                          >
                            Perfil 2
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )
              )}
            </div>
          )}

          {/* Tab 4: Leagues Sync & Team Season Metadata */}
          {debuggerTab === 'leagues' && (
            <div className="space-y-3 max-h-[45vh] overflow-y-auto pr-1">
              {diagnostics.staleCompetitions.length === 0 && diagnostics.teamsMissingMetadata.length === 0 ? (
                <div className="p-6 rounded-xl bg-zinc-950/50 border border-white/5 text-center text-xs text-emerald-300 flex items-center justify-center gap-2">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Todas las ligas vinculadas y equipos propios tienen temporada e ID FCF al día.</span>
                </div>
              ) : (
                <>
                  {diagnostics.staleCompetitions.length > 0 && (
                    <div className="space-y-2">
                      <p className="text-[11px] font-bold text-amber-300 uppercase tracking-wider flex items-center gap-1.5">
                        <RefreshCw className="w-3.5 h-3.5" />
                        Ligas FCF pendientes de actualizar ({diagnostics.staleCompetitions.length})
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {diagnostics.staleCompetitions.map((item) => (
                          <div
                            key={item.competition.id}
                            className="bg-zinc-950/80 border border-amber-500/20 rounded-xl p-2.5 text-xs space-y-0.5"
                          >
                            <div className="font-black text-white truncate">{item.competition.name}</div>
                            <div className="text-[10px] text-amber-300">{item.reason}</div>
                            <div className="text-[10px] text-zinc-500">
                              Abre la pestaña Competiciones y pulsa sincronizar FCF para actualizar goleadores y actas.
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {diagnostics.teamsMissingMetadata.length > 0 && (
                    <div className="space-y-2">
                      <p className="text-[11px] font-bold text-zinc-400 uppercase tracking-wider flex items-center gap-1.5">
                        <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
                        Equipos propios sin temporada explícita o código FCF ({diagnostics.teamsMissingMetadata.length})
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {diagnostics.teamsMissingMetadata.map((item) => (
                          <div
                            key={item.team.id}
                            className="bg-zinc-950/80 border border-white/10 rounded-xl p-2.5 text-xs space-y-0.5"
                          >
                            <div className="font-black text-white truncate">{item.team.name}</div>
                            <div className="text-[10px] text-zinc-400">
                              {item.missingSeason && `Sin temporada explícita (inferida: ${item.resolvedSeason}). `}
                              {item.missingFcfCode && 'Sin código equipo FCF.'}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </div>
      )}

      {/* SECTION 1: Radar de Traspasos entre Temporadas (Mi Club <-> Rivales) */}
      <div className="bg-zinc-900/60 border border-rose-500/20 rounded-2xl p-4 sm:p-5 space-y-4 shadow-xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-400">
              <ArrowRightLeft className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-black text-white uppercase tracking-wider">
                Traspasos y Cambios con Equipos Rivales entre Temporadas
              </h2>
              <p className="text-[11px] text-zinc-400">
                Cruce automático de tus jugadores frente a plantillas rivales, actas oficiales FCF y tablas de goleadores
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 bg-zinc-950/80 p-1 rounded-xl border border-white/10 self-start sm:self-auto">
            {[
              { id: 'ALL', label: `Todos (${rivalTransitionCareers.length})` },
              { id: 'left_to_rival', label: 'Salidas a Rival' },
              { id: 'joined_from_rival', label: 'Desde Rival' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setRivalFilter(tab.id as any)}
                className={cn(
                  'px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer',
                  rivalFilter === tab.id
                    ? 'bg-rose-500/25 text-rose-200 border border-rose-500/40'
                    : 'text-zinc-400 hover:text-white'
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {filteredRivalTransitions.length === 0 ? (
          <div className="p-8 rounded-xl border border-dashed border-white/10 bg-zinc-950/40 text-center space-y-1.5">
            <Sparkles className="w-6 h-6 text-zinc-500 mx-auto" />
            <p className="text-xs font-bold text-zinc-300">
              No se detectaron traspasos entre tu club y equipos rivales con los datos actuales
            </p>
            <p className="text-[11px] text-zinc-500 max-w-lg mx-auto">
              Cuando sincronices actas de partidos, goleadores FCF o plantillas de otras temporadas, aquí aparecerán automáticamente los jugadores que hayan pasado de tu equipo a un rival (o viceversa).
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            {filteredRivalTransitions.map((profile) => {
              const firstStint = profile.stints[0];
              const lastStint = profile.stints[profile.stints.length - 1];
              const rivalStintsWithDismiss = profile.stints.filter((s) => !s.isMyClub && s.dismissKey);

              return (
                <div
                  key={profile.careerKey}
                  className="bg-zinc-950/70 border border-white/10 hover:border-rose-500/35 rounded-xl p-3.5 space-y-3 transition-all"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-10 h-10 rounded-full overflow-hidden bg-zinc-800 border border-white/10 flex items-center justify-center shrink-0 font-black text-sm text-zinc-300">
                        {profile.photoUrl ? (
                          <img
                            src={profile.photoUrl}
                            alt={profile.displayName}
                            className="w-full h-full object-cover"
                            referrerPolicy="no-referrer"
                          />
                        ) : (
                          profile.displayName.charAt(0).toUpperCase()
                        )}
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-xs sm:text-sm font-black text-white truncate">
                          {profile.displayName}
                        </h3>
                        <div className="flex items-center gap-1.5 flex-wrap mt-0.5">
                          {profile.transferDirection === 'left_to_rival' && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-300 border border-rose-500/30 text-[9px] font-black uppercase">
                              <UserMinus className="w-2.5 h-2.5" />
                              Pasó a Rival
                            </span>
                          )}
                          {profile.transferDirection === 'joined_from_rival' && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-cyan-500/15 text-cyan-300 border border-cyan-500/30 text-[9px] font-black uppercase">
                              <UserCheck className="w-2.5 h-2.5" />
                              Llegó desde Rival
                            </span>
                          )}
                          {profile.transferDirection === 'both' && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30 text-[9px] font-black uppercase">
                              <ArrowRightLeft className="w-2.5 h-2.5" />
                              Ida y Vuelta
                            </span>
                          )}
                          {profile.hasTechnicalStaffHistory && !profile.hasPlayerHistory && (
                            <span className="px-1.5 py-0.5 rounded bg-violet-500/15 text-violet-300 border border-violet-500/30 text-[9px] font-black uppercase">
                              Cuerpo Técnico
                            </span>
                          )}
                          {profile.hasOfficialFcfId && profile.idFcf && (
                            <span className="text-[9px] font-mono text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-1.5 py-0.5 rounded">
                              FCF: {profile.idFcf}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setSelectedCareerKey(profile.careerKey)}
                      className="px-2.5 py-1.5 rounded-lg bg-zinc-800 hover:bg-emerald-500/20 text-zinc-200 hover:text-emerald-300 border border-white/10 text-[10px] font-bold transition-colors cursor-pointer shrink-0"
                    >
                      Ver historial
                    </button>
                  </div>

                  {/* Quick Visual Trajectory Row */}
                  <div className="flex items-center gap-2 text-[11px] bg-zinc-900/70 p-2 rounded-lg border border-white/5 flex-wrap">
                    <div className={cn('px-2 py-1 rounded-md border', firstStint.isMyClub ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-300' : 'bg-rose-500/10 border-rose-500/25 text-rose-300')}>
                      <span className="font-mono font-bold mr-1">{firstStint.season}</span>
                      <span className="font-black">{firstStint.teamShortLabel}</span>
                    </div>
                    <ArrowRight className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
                    <div className={cn('px-2 py-1 rounded-md border', lastStint.isMyClub ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-300' : 'bg-rose-500/10 border-rose-500/25 text-rose-300')}>
                      <span className="font-mono font-bold mr-1">{lastStint.season}</span>
                      <span className="font-black">{lastStint.teamShortLabel}</span>
                    </div>
                  </div>

                  {rivalStintsWithDismiss.length > 0 && (
                    <div className="flex items-center justify-between gap-2 pt-1 text-[10px] text-zinc-500">
                      <span>
                        {profile.hasOfficialFcfId
                          ? 'Verificado por ID FCF / Nombre'
                          : 'Detectado por nombre y apellidos'}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          rivalStintsWithDismiss.forEach((rs) => {
                            if (rs.dismissKey) onDismissRivalLink(rs.dismissKey);
                          });
                        }}
                        className="inline-flex items-center gap-1 text-zinc-400 hover:text-rose-300 cursor-pointer font-semibold"
                      >
                        <XCircle className="w-3 h-3" />
                        <span>No es el mismo jugador</span>
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* SECTION 2: Historial Completo del Club (Jugadores y Equipo Técnico) */}
      <div className="bg-zinc-900/60 border border-white/10 rounded-2xl p-4 sm:p-5 space-y-4 shadow-xl">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-white/10 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400">
              <History className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-black text-white uppercase tracking-wider">
                Historial Completo ({filteredClubCareers.length})
              </h2>
              <p className="text-[11px] text-zinc-400">
                Jugadores y equipo técnico por equipo, categoría, cesión y temporada
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {/* Person Type Filter */}
            <div className="flex items-center gap-1 bg-zinc-950/80 p-1 rounded-xl border border-white/10">
              {[
                { id: 'ALL', label: 'Todos' },
                { id: 'player', label: `Jugadores (${clubPlayersCount})` },
                { id: 'staff', label: `Equipo Técnico (${clubStaffCount})` },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setPersonTypeFilter(tab.id as any)}
                  className={cn(
                    'px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer',
                    personTypeFilter === tab.id
                      ? 'bg-violet-500/25 text-violet-200 border border-violet-500/40'
                      : 'text-zinc-400 hover:text-white'
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Stint/Loan Filters */}
            <div className="flex items-center gap-1 bg-zinc-950/80 p-1 rounded-xl border border-white/10">
              {[
                { id: 'ALL', label: 'Todos' },
                { id: 'MULTI_SEASON', label: '2+ Temporadas' },
                { id: 'WITH_LOANS', label: 'Con Cesiones' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setClubFilter(tab.id as any)}
                  className={cn(
                    'px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer',
                    clubFilter === tab.id
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                      : 'text-zinc-400 hover:text-white'
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {filteredClubCareers.length === 0 ? (
          <div className="p-8 text-center text-zinc-500 text-xs">
            No se encontraron registros con ese filtro en el historial.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 max-h-[60vh] overflow-y-auto pr-1">
            {filteredClubCareers.map((profile) => (
              <button
                key={profile.careerKey}
                type="button"
                onClick={() => setSelectedCareerKey(profile.careerKey)}
                className="text-left bg-zinc-950/60 hover:bg-zinc-800/80 border border-white/10 hover:border-emerald-500/40 rounded-xl p-3 flex items-center justify-between gap-3 transition-all cursor-pointer group"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={cn(
                      'w-10 h-10 rounded-full overflow-hidden bg-zinc-800 border flex items-center justify-center shrink-0 font-black text-xs text-zinc-300',
                      profile.personType === 'staff' ? 'border-violet-500/40' : 'border-white/10'
                    )}
                  >
                    {profile.photoUrl ? (
                      <img
                        src={profile.photoUrl}
                        alt={profile.displayName}
                        className="w-full h-full object-cover"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      profile.displayName.charAt(0).toUpperCase()
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-xs font-black text-white group-hover:text-emerald-400 transition-colors truncate">
                        {profile.displayName}
                      </span>
                      {profile.hasRivalHistory && (
                        <span className="px-1.5 py-0.2 rounded bg-rose-500/15 text-rose-300 border border-rose-500/30 text-[9px] font-black uppercase">
                          Rival
                        </span>
                      )}
                      {profile.personType === 'staff' && (
                        <span className="px-1.5 py-0.2 rounded bg-violet-500/15 text-violet-300 border border-violet-500/30 text-[9px] font-black uppercase">
                          Equipo Técnico
                        </span>
                      )}
                      {profile.personType === 'both' && (
                        <span className="px-1.5 py-0.2 rounded bg-violet-500/15 text-violet-300 border border-violet-500/30 text-[9px] font-black uppercase">
                          Jugador / Técnico
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1 flex-wrap mt-1">
                      {profile.stints.map((st, i) => {
                        const isLoanRecord = Boolean(st.isLoan || st.loanTypeLabel);
                        const isStaffRecord = Boolean(st.isTechnicalStaff);
                        const chipSuffix = isLoanRecord
                          ? ` • ${st.loanTypeLabel || st.roleLabel}`
                          : isStaffRecord
                            ? ` • ${st.staffRole || 'Técnico'}`
                            : '';

                        return (
                          <span
                            key={`${st.stintKey}_${i}`}
                            className={cn(
                              'text-[9px] px-1.5 py-0.5 rounded border font-mono font-bold',
                              !st.isMyClub
                                ? 'bg-rose-500/10 border-rose-500/20 text-rose-300'
                                : isStaffRecord
                                  ? 'bg-violet-500/10 border-violet-500/25 text-violet-300'
                                  : isLoanRecord
                                    ? 'bg-cyan-500/15 border-cyan-500/30 text-cyan-200'
                                    : 'bg-emerald-500/10 border-emerald-500/20 text-emerald-300'
                            )}
                          >
                            {st.season.replace(/20(\d{2})-20(\d{2})/, '$1-$2')} {st.teamShortLabel}
                            {chipSuffix}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                </div>

                <div className="text-right shrink-0 font-mono">
                  <div className="text-xs font-black text-white">{profile.totalMatches} PJ</div>
                  {profile.personType === 'staff' ? (
                    <div className="text-[10px] font-bold text-violet-300 truncate max-w-[90px]">
                      {profile.staffRoles[0] || 'Técnico'}
                    </div>
                  ) : (
                    <div className="text-[10px] font-bold text-amber-400">{profile.totalGoals} G</div>
                  )}
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Modal Detail for Selected Player/Staff Timeline */}
      {activeSelectedProfile && (
        <div className="fixed inset-0 z-[200] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-zinc-900 border border-white/10 rounded-3xl p-5 sm:p-6 max-w-2xl w-full max-h-[calc(100dvh-3rem)] overflow-y-auto space-y-4 shadow-2xl relative">
            <button
              type="button"
              onClick={() => setSelectedCareerKey(null)}
              className="absolute top-4 right-4 p-2 rounded-full bg-black/40 hover:bg-white/10 text-zinc-300 hover:text-white transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-4 pr-10">
              <div className="w-16 h-16 rounded-full overflow-hidden bg-zinc-800 border-2 border-emerald-500/30 flex items-center justify-center shrink-0 font-black text-xl text-zinc-300">
                {activeSelectedProfile.photoUrl ? (
                  <img
                    src={activeSelectedProfile.photoUrl}
                    alt={activeSelectedProfile.displayName}
                    className="w-full h-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  activeSelectedProfile.displayName.charAt(0).toUpperCase()
                )}
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="text-lg sm:text-xl font-black text-white truncate">
                  {activeSelectedProfile.displayName}
                </h2>
                <div className="flex items-center gap-2 flex-wrap mt-1 text-xs text-zinc-400">
                  {activeSelectedProfile.hasTechnicalStaffHistory && activeSelectedProfile.staffRoles.length > 0 && (
                    <>
                      <span className="text-violet-300 font-bold">
                        {activeSelectedProfile.staffRoles.join(' / ')}
                      </span>
                      <span>•</span>
                    </>
                  )}
                  <span>{activeSelectedProfile.totalMatches} partidos totales</span>
                  {activeSelectedProfile.hasPlayerHistory && (
                    <>
                      <span>•</span>
                      <span className="text-amber-400 font-bold">{activeSelectedProfile.totalGoals} goles</span>
                    </>
                  )}
                  {activeSelectedProfile.totalAssists > 0 && (
                    <>
                      <span>•</span>
                      <span className="text-blue-400 font-bold">{activeSelectedProfile.totalAssists} asistencias</span>
                    </>
                  )}
                </div>
              </div>
            </div>

            <PlayerCareerTimeline
              profile={activeSelectedProfile}
              onDismissRivalLink={(k) => onDismissRivalLink(k)}
              compact
              debugMode={debugMode}
            />

            <div className="pt-3 border-t border-white/10 flex items-center justify-end gap-2">
              {activeSelectedProfile.primaryClubPlayer && onSelectClubPlayer && (
                <button
                  type="button"
                  onClick={() => {
                    const target = activeSelectedProfile.primaryClubPlayer!;
                    setSelectedCareerKey(null);
                    onSelectClubPlayer(target);
                  }}
                  className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black text-xs font-black transition-colors cursor-pointer"
                >
                  Abrir Ficha Completa
                </button>
              )}
              <button
                type="button"
                onClick={() => setSelectedCareerKey(null)}
                className="px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-bold transition-colors cursor-pointer"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
