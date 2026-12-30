import React, { useState, useMemo, useEffect } from 'react';
import { X, Trophy, Calendar, Clock, MapPin, Play, ChevronRight, CheckCircle2, Search } from 'lucide-react';
import { Match, Team, Competition, getTeamDisplayName, getMatchCategoryBadgeInfo, getGoogleMapsUrl } from '../types';
import { useTranslation } from '../translations';
import { cn, formatMatchDate } from '../lib/utils';

interface ScheduledMatchesModalProps {
  isOpen: boolean;
  onClose: () => void;
  matches: Match[];
  competitions: Competition[];
  teams: Team[];
  onPlayLiveMatch: (match: Match) => void;
  onFinishMatch?: (match: Match) => void;
}

const TeamCrest: React.FC<{ team?: Team; fallbackLabel: string }> = ({ team, fallbackLabel }) => {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [team?.logoUrl]);

  const monogram = team?.name ? team.name.trim().substring(0, 2).toUpperCase() : fallbackLabel;

  if (team?.logoUrl && !imgFailed) {
    return (
      <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-zinc-950 border border-white/10 p-1.5 flex items-center justify-center shrink-0">
        <img
          src={team.logoUrl}
          alt={team.name || fallbackLabel}
          className="w-full h-full object-contain"
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
        />
      </div>
    );
  }

  return (
    <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-zinc-800 border border-white/10 flex items-center justify-center font-bold text-sm sm:text-base text-zinc-200 shrink-0 select-none">
      {monogram}
    </div>
  );
};

export const ScheduledMatchesModal: React.FC<ScheduledMatchesModalProps> = ({
  isOpen,
  onClose,
  matches,
  competitions,
  teams,
  onPlayLiveMatch,
  onFinishMatch
}) => {
  const { t } = useTranslation();
  const [selectedCompFilter, setSelectedCompFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Close on Escape and lock background scroll while fullscreen modal is open
  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  // Reset invalid filter if competitions changed
  const availableCompetitions = useMemo(() => {
    const compIds = new Set(matches.map(m => m.competitionId).filter(Boolean));
    return competitions.filter(c => compIds.has(c.id));
  }, [matches, competitions]);

  useEffect(() => {
    if (selectedCompFilter !== 'ALL' && !availableCompetitions.some(c => c.id === selectedCompFilter)) {
      setSelectedCompFilter('ALL');
    }
  }, [availableCompetitions, selectedCompFilter]);

  const filteredMatches = useMemo(() => {
    let result = matches;
    if (selectedCompFilter !== 'ALL') {
      result = result.filter(m => m.competitionId === selectedCompFilter);
    }

    const q = searchQuery.trim().toLowerCase();
    if (q) {
      result = result.filter(m => {
        const comp = competitions.find(c => c.id === m.competitionId);
        const teamA = teams.find(t => t.id === m.teamAId);
        const teamB = teams.find(t => t.id === m.teamBId);
        const haystack = [
          getTeamDisplayName(teamA),
          getTeamDisplayName(teamB),
          comp?.name || '',
          m.eventTitle || '',
          m.location || '',
          m.date ? formatMatchDate(m.date) : '',
        ]
          .join(' ')
          .toLowerCase();
        return haystack.includes(q);
      });
    }

    return [...result].sort((a, b) => {
      if (!a.date && !b.date) return 0;
      if (!a.date) return 1;
      if (!b.date) return -1;
      const ta = new Date(a.date).getTime();
      const tb = new Date(b.date).getTime();
      if (Number.isNaN(ta) && Number.isNaN(tb)) return 0;
      if (Number.isNaN(ta)) return 1;
      if (Number.isNaN(tb)) return -1;
      return ta - tb;
    });
  }, [matches, selectedCompFilter, searchQuery, competitions, teams]);

  if (!isOpen) return null;

  const hasFilters = availableCompetitions.length > 1 || matches.length > 3;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="scheduled-matches-title"
      className="fixed inset-0 z-[800] w-full h-[100dvh] bg-zinc-950 flex flex-col overflow-hidden"
    >
      {/* Fullscreen Sticky Header */}
      <header className="shrink-0 border-b border-white/10 bg-zinc-900/70 backdrop-blur-md">
        <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-3.5 sm:py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-amber-500/15 border border-amber-500/25 flex items-center justify-center text-amber-400 shrink-0">
              <Trophy className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2
                id="scheduled-matches-title"
                className="text-lg sm:text-xl font-bold text-white leading-tight truncate"
              >
                Partidos Pendientes
              </h2>
              <p className="text-xs sm:text-sm text-zinc-400 truncate mt-0.5 tabular-nums">
                {filteredMatches.length} {filteredMatches.length === 1 ? 'partido disponible' : 'partidos disponibles'} · Selecciona uno para cargarlo en vivo
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar partidos pendientes"
            className="min-w-[44px] min-h-[44px] rounded-xl bg-zinc-800/80 hover:bg-zinc-700 border border-white/10 text-zinc-300 hover:text-white transition-colors flex items-center justify-center shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Optional Filters Bar */}
        {hasFilters && (
          <div className="border-t border-white/5 bg-zinc-950/60">
            <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-3 flex flex-col md:flex-row md:items-center gap-3">
              {matches.length > 3 && (
                <div className="relative flex-1 min-w-0 md:max-w-xs">
                  <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Buscar equipo, pabellón o fecha..."
                    className="w-full min-h-[42px] pl-9 pr-3 rounded-xl bg-zinc-900 border border-white/10 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-emerald-500/50 transition-colors"
                  />
                </div>
              )}

              {availableCompetitions.length > 1 && (
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 md:pb-0 min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={() => setSelectedCompFilter('ALL')}
                    className={cn(
                      "min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer tabular-nums",
                      selectedCompFilter === 'ALL'
                        ? "bg-amber-500 text-black"
                        : "bg-zinc-900 hover:bg-zinc-800 text-zinc-300 border border-white/10"
                    )}
                  >
                    Todas ({matches.length})
                  </button>
                  {availableCompetitions.map(comp => {
                    const count = matches.filter(m => m.competitionId === comp.id).length;
                    const isActive = selectedCompFilter === comp.id;
                    return (
                      <button
                        key={comp.id}
                        type="button"
                        onClick={() => setSelectedCompFilter(comp.id)}
                        className={cn(
                          "min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer flex items-center gap-1.5 tabular-nums",
                          isActive
                            ? "bg-amber-500 text-black"
                            : "bg-zinc-900 hover:bg-zinc-800 text-zinc-300 border border-white/10"
                        )}
                      >
                        <span className="max-w-[200px] truncate">{comp.name}</span>
                        <span className={cn("opacity-75", isActive ? "text-black" : "text-zinc-400")}>({count})</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Main Scrollable Content */}
      <main className="flex-1 overflow-y-auto overscroll-contain">
        <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-5 sm:py-6">
          {filteredMatches.length === 0 ? (
            <div className="py-20 text-center text-zinc-400 flex flex-col items-center gap-3">
              <div className="w-14 h-14 rounded-2xl bg-zinc-900 border border-white/10 flex items-center justify-center text-zinc-500">
                <Calendar className="w-7 h-7" />
              </div>
              <p className="text-base font-semibold text-zinc-200">
                {searchQuery.trim() || selectedCompFilter !== 'ALL'
                  ? 'No hay partidos que coincidan con el filtro'
                  : 'No hay partidos pendientes'}
              </p>
              <p className="text-sm text-zinc-500 max-w-sm">
                {searchQuery.trim() || selectedCompFilter !== 'ALL'
                  ? 'Prueba con otro término de búsqueda o selecciona otra competición.'
                  : 'Cuando tengas partidos programados sin resultado, aparecerán aquí listos para iniciar en vivo.'}
              </p>
              {(searchQuery.trim() || selectedCompFilter !== 'ALL') && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setSelectedCompFilter('ALL');
                  }}
                  className="mt-2 min-h-[42px] px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-sm font-semibold text-white transition-colors cursor-pointer"
                >
                  Limpiar filtros
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 2xl:grid-cols-3 gap-4 sm:gap-5 items-stretch">
              {filteredMatches.map((m, idx) => {
                const comp = competitions.find(c => c.id === m.competitionId);
                const teamA = teams.find(t => t.id === m.teamAId);
                const teamB = teams.find(t => t.id === m.teamBId);
                const badge = getMatchCategoryBadgeInfo(m, teams, competitions);
                const isPostponed = m.status === 'POSTPONED' || Boolean(m.isPostponed);
                const compLabel = comp ? comp.name : (m.eventType ? t(m.eventType as any) : 'Amistoso');
                const categoryLabel = badge ? `${badge.category}${badge.letter ? ` (${badge.letter})` : ''}` : '';

                return (
                  <article
                    key={m.id ? `${m.id}-${idx}` : idx}
                    className="bg-zinc-900/75 border border-white/10 hover:border-emerald-500/40 rounded-2xl p-4 sm:p-5 flex flex-col gap-4 transition-colors min-w-0"
                  >
                    {/* Zone 1: Clean unboxed metadata line */}
                    <div className="flex items-start justify-between gap-3 min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-zinc-400 min-w-0">
                        <span className={cn("font-semibold truncate max-w-full", comp ? "text-amber-300" : "text-emerald-400")}>
                          {compLabel}
                        </span>
                        {categoryLabel && (
                          <>
                            <span aria-hidden="true" className="text-zinc-600">·</span>
                            <span className="text-zinc-300">{categoryLabel}</span>
                          </>
                        )}
                        {m.eventTitle && (
                          <>
                            <span aria-hidden="true" className="text-zinc-600">·</span>
                            <span className="text-zinc-200 font-medium break-words">{m.eventTitle}</span>
                          </>
                        )}
                      </div>
                      {isPostponed && (
                        <span className="text-xs font-semibold text-red-400 whitespace-nowrap shrink-0">
                          Aplazado
                        </span>
                      )}
                    </div>

                    {/* Zone 2: Balanced Teams VS Grid (prevents collision on any width) */}
                    <div className="grid grid-cols-[1fr_auto_1fr] items-start gap-3 sm:gap-4 py-3 px-2 sm:px-3 rounded-xl bg-zinc-950/70 border border-white/5">
                      <div className="flex flex-col items-center text-center min-w-0 gap-2">
                        <TeamCrest team={teamA} fallbackLabel="L" />
                        <div className="min-w-0 w-full">
                          <p className="font-bold text-white text-sm leading-snug break-words line-clamp-2">
                            {getTeamDisplayName(teamA) || 'Local'}
                          </p>
                          <p className="text-xs text-zinc-400 mt-0.5 truncate">
                            {m.isMyTeamLocal !== false ? 'Local · Tu equipo' : 'Local'}
                          </p>
                        </div>
                      </div>

                      <div className="self-center px-2 py-1 text-xs font-bold text-zinc-500 select-none shrink-0">
                        VS
                      </div>

                      <div className="flex flex-col items-center text-center min-w-0 gap-2">
                        <TeamCrest team={teamB} fallbackLabel="V" />
                        <div className="min-w-0 w-full">
                          <p className="font-bold text-white text-sm leading-snug break-words line-clamp-2">
                            {getTeamDisplayName(teamB) || 'Visitante'}
                          </p>
                          <p className="text-xs text-zinc-400 mt-0.5 truncate">
                            {m.isMyTeamLocal === false ? 'Visitante · Tu equipo' : 'Visitante'}
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Zone 3: Date, time and venue cleanly stacked above actions */}
                    {(m.date || m.time || m.location) && (
                      <div className="flex flex-col gap-1.5 text-xs sm:text-sm text-zinc-400 min-w-0">
                        {(m.date || m.time) && (
                          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 tabular-nums">
                            {m.date && (
                              <span className="inline-flex items-center gap-1.5 text-zinc-300 whitespace-nowrap">
                                <Calendar className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
                                {formatMatchDate(m.date)}
                              </span>
                            )}
                            {m.time && (
                              <span className="inline-flex items-center gap-1.5 text-zinc-200 font-semibold whitespace-nowrap">
                                <Clock className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                                {m.time}
                              </span>
                            )}
                          </div>
                        )}
                        {m.location && (
                          <a
                            href={getGoogleMapsUrl(m.location)}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            className="inline-flex items-start gap-1.5 text-emerald-400 hover:text-emerald-300 hover:underline transition-colors min-w-0 max-w-full"
                            title={`Abrir ubicación en Google Maps: ${m.location}`}
                          >
                            <MapPin className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                            <span className="break-words line-clamp-2">{m.location}</span>
                          </a>
                        )}
                      </div>
                    )}

                    {/* Zone 4: Separated Action Bar (never overlaps date/venue) */}
                    <div
                      className={cn(
                        "mt-auto pt-3 border-t border-white/10",
                        onFinishMatch ? "grid grid-cols-1 sm:grid-cols-2 gap-2.5" : "flex"
                      )}
                    >
                      {onFinishMatch && (
                        <button
                          type="button"
                          onClick={() => onFinishMatch(m)}
                          className="min-h-[44px] w-full px-4 py-2.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-100 border border-white/10 font-semibold text-sm rounded-xl transition-colors flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
                          title="Finalizar partido manualmente (con resultado o no celebrado)"
                        >
                          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                          <span>Finalizar</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onPlayLiveMatch(m)}
                        className="min-h-[44px] w-full px-4 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-black font-bold text-sm rounded-xl transition-colors flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300"
                      >
                        <Play className="w-4 h-4 fill-black shrink-0" />
                        <span>Disputar en Vivo</span>
                        <ChevronRight className="w-4 h-4 opacity-75 shrink-0" />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </main>

      {/* Fullscreen Sticky Footer */}
      <footer className="shrink-0 border-t border-white/10 bg-zinc-900/70 backdrop-blur-md">
        <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-3 flex items-center justify-between gap-4">
          <span className="text-xs sm:text-sm text-zinc-400 tabular-nums truncate">
            {filteredMatches.length} {filteredMatches.length === 1 ? 'partido pendiente listo' : 'partidos pendientes listos'}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] px-5 py-2 bg-zinc-800 hover:bg-zinc-700 border border-white/10 text-zinc-200 hover:text-white rounded-xl text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Cerrar
          </button>
        </div>
      </footer>
    </div>
  );
};
