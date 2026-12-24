import React from 'react';
import { MapPin, Layers, Shield, Calendar, BarChart3, FileText, RefreshCw, Edit2 } from 'lucide-react';
import { cn } from '../lib/utils';
import { renderCompetitionTitle } from './CompetitionTitle';

// Aquí importaría las funciones auxiliares. 
// Como están en App.tsx, tendré que pasarlas como props o moverlas a un archivo de utilidades.

export const CompetitionCardHeader = ({
  comp,
  teams,
  compMatches,
  syncingCompId,
  handleSyncCompetitionGroup,
  setEditingCompetition,
  setNewCompetitionName,
  setNewCompetitionTeamId,
  setSelectedCompetitionForIds,
  setIsCompetitionIdsModalOpen,
  setSelectedCompetitionForStats,
  setIsCompetitionStatsModalOpen,
  setStatsCompetitionFilter,
  setReportConfig,
  resolveCompetitionTeam,
  getTeamFullCategoryName,
  extractCompetitionCategory,
  getCompetitionSeason
}: any) => {
  return (
    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center border-b border-white/5 pb-4 gap-4">
      <div className="flex items-center gap-4">
        <div>
          <div className="flex flex-col gap-2">
            <h2 className="text-base sm:text-2xl font-black text-white leading-snug break-words w-full sm:w-auto">{renderCompetitionTitle(comp.name)}</h2>
            
            {/* Top row tags: Temporada (without text), Division, Fase from left to right */}
            <div className="flex flex-wrap items-center gap-2">
              {(() => {
                const compSeason = getCompetitionSeason(comp, teams, compMatches);
                if (!compSeason) return null;
                return (
                  <span className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg bg-blue-500/10 border border-blue-500/20 text-blue-400 font-bold text-xs" title="Temporada">
                    <Calendar className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                    <span className="font-black uppercase tracking-tight">{compSeason}</span>
                  </span>
                );
              })()}
              {comp.division && (
                <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-blue-500/10 border border-blue-500/20 text-blue-400 font-bold text-xs" title="División Territorial">
                  <MapPin className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                  <span>{comp.division}</span>
                </span>
              )}
              {comp.stage && (
                <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-300 font-bold text-xs" title="Fase de la competición">
                  <Layers className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span>{comp.stage}</span>
                </span>
              )}
              {/* Botón IDs (Mover aquí) */}
              <button 
                type="button"
                onClick={() => {
                  setSelectedCompetitionForIds(comp);
                  setIsCompetitionIdsModalOpen(true);
                }}
                className="inline-flex items-center justify-center gap-1 px-2 py-1 bg-zinc-900 hover:bg-zinc-800 text-amber-300 hover:text-amber-200 border border-amber-500/30 hover:border-amber-400/60 rounded-lg text-[10px] font-black transition-all shadow-sm active:scale-95 cursor-pointer group"
                title="Consultar Identificadores"
              >
                IDs
              </button>
            </div>
          </div>

          {/* Below: Category + letter centered x2 larger */}
          <div className="flex justify-center w-full mt-3">
            {(() => {
              const compTeam = resolveCompetitionTeam(comp, teams, compMatches);
              const detectedCat = compTeam
                ? (compTeam.category || getTeamFullCategoryName(compTeam))
                : extractCompetitionCategory(comp, teams);
              if (!detectedCat) return null;
              return (
                <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 font-black text-sm sm:text-base shadow-sm">
                  <Shield className="w-5 h-5 text-emerald-400 shrink-0" />
                  <span className="font-black uppercase tracking-tight text-sm sm:text-base">{detectedCat}</span>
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
      
      {/* Contenedor de botones */}
      <div className="grid grid-cols-3 gap-2 mt-4 sm:mt-0">
        {/* Botones principales */}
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
  );
};
