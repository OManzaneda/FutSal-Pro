import React, { useState, useMemo } from 'react';
import { X, Trophy, Calendar, Clock, MapPin, Play, Shield, ChevronRight, CheckCircle2 } from 'lucide-react';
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

  // Competitions with pending matches
  const availableCompetitions = useMemo(() => {
    const compIds = new Set(matches.map(m => m.competitionId).filter(Boolean));
    return competitions.filter(c => compIds.has(c.id));
  }, [matches, competitions]);

  const filteredMatches = useMemo(() => {
    let result = matches;
    if (selectedCompFilter !== 'ALL') {
      result = result.filter(m => m.competitionId === selectedCompFilter);
    }
    // Sort by date ascending
    return [...result].sort((a, b) => {
      if (!a.date && !b.date) return 0;
      if (!a.date) return 1;
      if (!b.date) return -1;
      return new Date(a.date).getTime() - new Date(b.date).getTime();
    });
  }, [matches, selectedCompFilter]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[800] flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div 
        className="bg-zinc-950 border border-white/10 rounded-2xl sm:rounded-3xl w-full max-w-2xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-white/10 flex items-center justify-between bg-zinc-900/60 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-500/30 flex items-center justify-center text-amber-400">
              <Trophy className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-black text-white leading-tight">
                Partidos Pendientes
              </h2>
              <p className="text-xs text-zinc-400">
                Selecciona la ficha del partido que va a disputar tu equipo para cargarlo en vivo
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">

            <button
              onClick={onClose}
              className="p-2 hover:bg-white/10 rounded-xl text-zinc-400 hover:text-white transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Competition Filter Pills (if more than 1 competition) */}
        {availableCompetitions.length > 1 && (
          <div className="flex items-center gap-1.5 p-3 border-b border-white/5 bg-zinc-900/30 overflow-x-auto no-scrollbar shrink-0">
            <button
              onClick={() => setSelectedCompFilter('ALL')}
              className={cn(
                "px-3 py-1 rounded-lg text-xs font-bold whitespace-nowrap transition-all cursor-pointer",
                selectedCompFilter === 'ALL'
                  ? "bg-amber-500 text-black shadow-sm"
                  : "bg-zinc-800 text-zinc-400 hover:text-white"
              )}
            >
              Todas ({matches.length})
            </button>
            {availableCompetitions.map(comp => {
              const count = matches.filter(m => m.competitionId === comp.id).length;
              return (
                <button
                  key={comp.id}
                  onClick={() => setSelectedCompFilter(comp.id)}
                  className={cn(
                    "px-3 py-1 rounded-lg text-xs font-bold whitespace-nowrap transition-all cursor-pointer flex items-center gap-1.5",
                    selectedCompFilter === comp.id
                      ? "bg-amber-500 text-black shadow-sm"
                      : "bg-zinc-800 text-zinc-400 hover:text-white"
                  )}
                >
                  <span>{comp.name}</span>
                  <span className="opacity-70 text-[10px]">({count})</span>
                </button>
              );
            })}
          </div>
        )}

        {/* Match List */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-5 space-y-3">
          {filteredMatches.length === 0 ? (
            <div className="py-12 text-center text-zinc-500 flex flex-col items-center gap-3">
              <Calendar className="w-10 h-10 opacity-30 text-zinc-600" />
              <p className="text-sm font-medium">No hay partidos pendientes para disputar en este momento.</p>
            </div>
          ) : (
            filteredMatches.map((m, idx) => {
              const comp = competitions.find(c => c.id === m.competitionId);
              const teamA = teams.find(t => t.id === m.teamAId);
              const teamB = teams.find(t => t.id === m.teamBId);
              const badge = getMatchCategoryBadgeInfo(m, teams, competitions);

              return (
                <div 
                  key={m.id ? `${m.id}-${idx}` : idx}
                  className="bg-zinc-900/70 hover:bg-zinc-900 border border-white/10 hover:border-emerald-500/40 rounded-2xl p-3.5 sm:p-4 transition-all shadow-md group flex flex-col gap-3"
                >
                  {/* Top: Competition name, Round, Category badge */}
                  <div className="flex items-center justify-between gap-2 flex-wrap text-xs">
                    <div className="flex items-center gap-2 flex-wrap">
                      {comp ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-300 font-extrabold text-[10px] uppercase">
                          <Trophy className="w-3 h-3 text-amber-400" />
                          {comp.name}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 font-extrabold text-[10px] uppercase">
                          <Trophy className="w-3 h-3 text-emerald-400" />
                          {m.eventType ? t(m.eventType as any) : 'Amistoso'}
                        </span>
                      )}
                      {m.eventTitle && (
                        <span className="font-black text-white text-[11px] uppercase tracking-wider bg-zinc-800 px-2 py-0.5 rounded-lg border border-white/5">
                          {m.eventTitle}
                        </span>
                      )}
                      {badge && (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-emerald-500/10 text-emerald-400 font-bold text-[10px]">
                          <Shield className="w-2.5 h-2.5" />
                          {badge.category} {badge.letter && `(${badge.letter})`}
                        </span>
                      )}
                      {(m.status === 'POSTPONED' || m.isPostponed) && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-red-500/15 border border-red-500/30 text-red-300 font-extrabold text-[10px] uppercase">
                          Aplazado
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Middle: Teams vs Display */}
                  <div className="flex items-center justify-between gap-3 bg-black/40 p-3 rounded-xl border border-white/5">
                    {/* Team A */}
                    <div className="flex flex-col items-center justify-start text-center flex-1 min-w-0">
                      <div className="shrink-0 mb-1">
                        {teamA?.logoUrl ? (
                          <img 
                            src={teamA.logoUrl} 
                            alt={teamA.name} 
                            className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl object-contain bg-zinc-950 p-1 shrink-0" 
                            referrerPolicy="no-referrer"
                          />
                        ) : (
                          <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl bg-zinc-800 flex items-center justify-center font-black text-sm sm:text-base text-zinc-300 shrink-0">
                            {teamA ? teamA.name.substring(0, 2).toUpperCase() : 'L'}
                          </div>
                        )}
                      </div>
                      <span className="font-black text-white text-xs sm:text-sm leading-tight text-center break-words max-w-full">
                        {getTeamDisplayName(teamA) || 'Local'}
                      </span>
                      <span className="text-[9px] text-zinc-400 uppercase font-bold mt-0.5">
                        {m.isMyTeamLocal !== false ? 'Local (Tu equipo)' : 'Local'}
                      </span>
                    </div>

                    {/* VS divider */}
                    <div className="px-2 py-0.5 rounded-lg bg-zinc-800/80 border border-white/10 text-[10px] font-black text-zinc-400 uppercase shrink-0">
                      VS
                    </div>

                    {/* Team B */}
                    <div className="flex flex-col items-center justify-start text-center flex-1 min-w-0">
                      <div className="shrink-0 mb-1">
                        {teamB?.logoUrl ? (
                          <img 
                            src={teamB.logoUrl} 
                            alt={teamB.name} 
                            className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl object-contain bg-zinc-950 p-1 shrink-0" 
                            referrerPolicy="no-referrer"
                          />
                        ) : (
                          <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl bg-zinc-800 flex items-center justify-center font-black text-sm sm:text-base text-zinc-300 shrink-0">
                            {teamB ? teamB.name.substring(0, 2).toUpperCase() : 'V'}
                          </div>
                        )}
                      </div>
                      <span className="font-black text-white text-xs sm:text-sm leading-tight text-center break-words max-w-full">
                        {getTeamDisplayName(teamB) || 'Visitante'}
                      </span>
                      <span className="text-[9px] text-zinc-400 uppercase font-bold mt-0.5">
                        {m.isMyTeamLocal === false ? 'Visitante (Tu equipo)' : 'Visitante'}
                      </span>
                    </div>
                  </div>

                  {/* Bottom info & Play button */}
                  <div className="flex items-center justify-between gap-3 pt-1">
                    <div className="flex flex-col gap-1 text-zinc-400 text-xs truncate">
                      {m.location && (
                        <a
                          href={getGoogleMapsUrl(m.location)}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="flex items-center gap-1 truncate text-emerald-400 hover:text-emerald-300 hover:underline transition-colors"
                          title={`Abrir ubicación en Google Maps: ${m.location}`}
                        >
                          <MapPin className="w-3 h-3 text-emerald-400 shrink-0" />
                          <span className="truncate">{m.location}</span>
                        </a>
                      )}
                      <div className="flex items-center gap-3 mt-1 text-[11px] font-mono">
                        {m.date && (
                          <span className="flex items-center gap-1">
                            <Calendar className="w-3 h-3 text-zinc-500" />
                            {formatMatchDate(m.date)}
                          </span>
                        )}
                        {m.time && (
                          <span className="flex items-center gap-1.5">
                            <Clock className="w-3 h-3 text-amber-400" />
                            <span className="text-zinc-200 font-bold">{m.time}</span>
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {onFinishMatch && (
                        <button
                          type="button"
                          onClick={() => onFinishMatch(m)}
                          className="px-3 py-2 bg-zinc-800 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 font-bold text-xs rounded-xl transition-all flex items-center gap-1.5 shrink-0 active:scale-95 cursor-pointer"
                          title="Finalizar partido manualmente (con resultado o no celebrado)"
                        >
                          <CheckCircle2 className="w-4 h-4 shrink-0" />
                          <span>Finalizar</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onPlayLiveMatch(m)}
                        className="px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-black font-black text-xs sm:text-sm rounded-xl shadow-lg shadow-emerald-500/20 hover:shadow-emerald-500/30 transition-all flex items-center gap-2 shrink-0 active:scale-95 cursor-pointer"
                      >
                        <Play className="w-4 h-4 fill-black shrink-0" />
                        <span>Disputar en Vivo</span>
                        <ChevronRight className="w-3.5 h-3.5 opacity-70" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="p-3 sm:p-4 border-t border-white/10 bg-zinc-900/60 flex items-center justify-between text-xs text-zinc-500">
          <span>{filteredMatches.length} partidos pendientes listos</span>
          <button
            onClick={onClose}
            className="px-3 py-1.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white rounded-xl font-bold transition-colors"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
};
