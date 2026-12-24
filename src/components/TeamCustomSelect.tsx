import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Search, Users, Check, ArrowRightLeft } from 'lucide-react';
import { cn } from '../lib/utils';
import { Team } from '../types';

export interface TeamCustomSelectProps {
  id: string;
  title: string;
  value: string;
  teams: Team[];
  allTeams?: Team[];
  onChange: (teamId: string) => void;
  placeholder: string;
  getTeamCategory: (team?: Team | null) => string;
  accentColor?: string;
  disabledTeamId?: string;
  onOpenLoanModal?: (targetTeamId: string) => void;
}

export const TeamCustomSelect: React.FC<TeamCustomSelectProps> = ({
  id,
  title,
  value,
  teams,
  allTeams,
  onChange,
  placeholder,
  getTeamCategory,
  accentColor = '#3b82f6',
  disabledTeamId,
  onOpenLoanModal,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Lock body overflow when modal is open
  React.useEffect(() => {
    if (isOpen) {
      const origOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = origOverflow;
      };
    }
  }, [isOpen]);

  // Ordenar lista de equipos al abrir: 1. Nombre, 2. Categoría, 3. Letra
  const sortedTeams = React.useMemo(() => {
    return [...teams].sort((a, b) => {
      // 1. Nombre
      const nameA = a.name.trim();
      const nameB = b.name.trim();
      const nameCompare = nameA.localeCompare(nameB, 'es', { sensitivity: 'base' });
      if (nameCompare !== 0) return nameCompare;

      // 2. Categoría
      const catA = getTeamCategory(a) || '';
      const catB = getTeamCategory(b) || '';
      const catCompare = catA.localeCompare(catB, 'es', { sensitivity: 'base' });
      if (catCompare !== 0) return catCompare;

      // 3. Letra
      const letterA = a.letter ? a.letter.trim().toUpperCase() : '';
      const letterB = b.letter ? b.letter.trim().toUpperCase() : '';
      return letterA.localeCompare(letterB, 'es', { sensitivity: 'base' });
    });
  }, [teams, getTeamCategory]);

  const filteredTeams = React.useMemo(() => {
    if (!searchQuery.trim()) return sortedTeams;
    const q = searchQuery.toLowerCase().trim();
    return sortedTeams.filter(team => {
      const nameMatch = team.name.toLowerCase().includes(q);
      const catMatch = (getTeamCategory(team) || '').toLowerCase().includes(q);
      const letterMatch = (team.letter || '').toLowerCase().includes(q);
      return nameMatch || catMatch || letterMatch;
    });
  }, [sortedTeams, searchQuery, getTeamCategory]);

  const selectedTeam = (allTeams || teams).find(t => t.id === value);
  const selectedCat = getTeamCategory(selectedTeam);
  const selectedLetter = selectedTeam?.letter ? selectedTeam.letter.trim().toUpperCase() : '';

  return (
    <>
      {/* Tarjeta del selector: Escudo arriba y nombre de equipo debajo */}
      <button
        type="button"
        id={id}
        onClick={() => {
          setSearchQuery('');
          setIsOpen(true);
        }}
        style={{
          borderColor: `${accentColor}40`,
        }}
        className="w-full bg-black/40 hover:bg-zinc-900/60 border rounded-2xl p-4 sm:p-5 flex flex-col items-center justify-center text-center transition-all cursor-pointer group shadow-sm relative min-h-[160px]"
      >
        {/* Escudo / Logo arriba */}
        <div 
          className="w-20 h-20 sm:w-24 sm:h-24 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform duration-200"
        >
          {selectedTeam ? (
            selectedTeam.logoUrl ? (
              <img src={selectedTeam.logoUrl} alt={selectedTeam.name} className="w-full h-full object-contain drop-shadow-md" />
            ) : (
              <div 
                className="w-full h-full rounded-2xl bg-zinc-800 flex items-center justify-center text-2xl sm:text-3xl font-black"
                style={{ color: accentColor }}
              >
                {selectedTeam.name[0]?.toUpperCase() || '?'}
              </div>
            )
          ) : (
            <div className="w-full h-full rounded-2xl bg-zinc-800/80 flex items-center justify-center">
              <Users className="w-8 h-8 text-zinc-600" />
            </div>
          )}
        </div>

        {/* Nombre de equipo debajo del escudo */}
        <div className="mt-3 w-full px-1">
          <span className={cn("text-sm sm:text-base font-black line-clamp-2 leading-tight block", selectedTeam ? "text-white" : "text-zinc-500")}>
            {selectedTeam ? selectedTeam.name : placeholder}
          </span>

          {/* Etiquetas de categoría y letra */}
          {selectedTeam && (selectedCat || selectedLetter) && (
            <div className="flex items-center justify-center gap-1.5 mt-2 flex-wrap">
              {selectedCat && (
                <span 
                  className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-bold border"
                  style={{
                    backgroundColor: `${accentColor}15`,
                    color: accentColor,
                    borderColor: `${accentColor}30`
                  }}
                >
                  {selectedCat}
                </span>
              )}
              {selectedLetter && (
                <span 
                  className="inline-flex items-center px-1.5 py-0.5 rounded-md text-[11px] font-black uppercase border"
                  style={{
                    backgroundColor: `${accentColor}20`,
                    color: accentColor,
                    borderColor: `${accentColor}35`
                  }}
                >
                  {selectedLetter}
                </span>
              )}
            </div>
          )}
        </div>

        {/* Indicador sutil de cambio */}
        <span className="text-[10px] text-zinc-500 group-hover:text-zinc-300 mt-2 font-semibold transition-colors">
          Toca para cambiar
        </span>
      </button>

      {/* Desplegable a PANTALLA COMPLETA */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[300] bg-zinc-950 flex flex-col overscroll-contain"
          >
            {/* Cabecera del modal a pantalla completa */}
            <div className="p-4 sm:p-6 border-b border-white/10 flex items-center justify-between max-w-4xl mx-auto w-full gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-3 h-3 rounded-full animate-pulse shadow-sm shrink-0" style={{ backgroundColor: accentColor }} />
                <h3 className="text-lg sm:text-xl font-black text-white tracking-tight truncate">
                  {title}
                </h3>
              </div>
              <div className="flex items-center gap-2.5 shrink-0">
                {onOpenLoanModal && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsOpen(false);
                      onOpenLoanModal(value || '');
                    }}
                    className="px-3 sm:px-3.5 py-1.5 sm:py-2 bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-400 font-bold rounded-xl flex items-center gap-1.5 transition-all text-xs border border-cyan-500/30 active:scale-95 shadow-sm cursor-pointer"
                    title="Ceder Jugador"
                  >
                    <ArrowRightLeft className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Ceder Jugador</span>
                    <span className="sm:hidden">Ceder</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Barra de búsqueda */}
            <div className="p-4 sm:px-6 max-w-4xl mx-auto w-full">
              <div className="relative">
                <Search className="w-5 h-5 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Buscar por nombre, categoría o letra..."
                  className="w-full bg-zinc-900 border border-white/10 rounded-xl py-3 pl-11 pr-4 text-white placeholder:text-zinc-500 outline-none focus:ring-1 transition-all text-sm sm:text-base"
                  style={{
                    borderColor: `${accentColor}40`,
                  }}
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>

            {/* Lista de equipos amplia, sin solapamientos */}
            <div className="flex-1 overflow-y-auto overscroll-contain p-4 sm:px-6 max-w-4xl mx-auto w-full space-y-2.5 pb-8 scrollbar-thin scrollbar-thumb-zinc-800">
              {filteredTeams.length === 0 ? (
                <div className="p-12 text-center text-zinc-500">
                  <Users className="w-12 h-12 mx-auto mb-3 text-zinc-700" />
                  <p className="text-base font-semibold">No se encontraron equipos</p>
                </div>
              ) : (
                filteredTeams.map((team) => {
                  const isSelected = team.id === value;
                  const isDisabled = Boolean(disabledTeamId && team.id === disabledTeamId);
                  const cat = getTeamCategory(team);
                  const letter = team.letter ? team.letter.trim().toUpperCase() : '';

                  return (
                    <button
                      key={team.id}
                      type="button"
                      disabled={isDisabled}
                      onClick={() => {
                        if (!isDisabled) {
                          onChange(team.id);
                          setIsOpen(false);
                        }
                      }}
                      className={cn(
                        "w-full p-3.5 sm:p-4 rounded-xl flex items-center justify-between gap-3 sm:gap-4 transition-all text-left border",
                        isDisabled
                          ? "opacity-30 cursor-not-allowed bg-zinc-900/40 border-white/5 text-zinc-500"
                          : isSelected
                          ? "shadow-lg text-white cursor-pointer"
                          : "bg-zinc-900/80 hover:bg-zinc-800 border-white/10 text-zinc-200 cursor-pointer"
                      )}
                      style={isSelected && !isDisabled ? {
                        backgroundColor: `${accentColor}20`,
                        borderColor: `${accentColor}60`,
                        boxShadow: `0 4px 20px ${accentColor}20`
                      } : undefined}
                    >
                      {/* Logo / Escudo + Nombre */}
                      <div className="flex items-center gap-3 sm:gap-4 min-w-0 flex-1">
                        <div 
                          className="w-12 h-12 sm:w-14 sm:h-14 shrink-0 flex items-center justify-center font-black text-sm"
                          style={{ color: accentColor }}
                        >
                          {team.logoUrl ? (
                            <img src={team.logoUrl} alt={team.name} className="w-full h-full object-contain drop-shadow-sm" />
                          ) : (
                            <div className="w-full h-full rounded-xl bg-zinc-800 flex items-center justify-center">
                              {team.name[0]?.toUpperCase() || '?'}
                            </div>
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <span 
                            className="text-base sm:text-lg font-bold block truncate"
                            style={isSelected ? { color: accentColor } : undefined}
                          >
                            {team.name}
                          </span>
                        </div>
                      </div>

                      {/* Etiquetas de categoría y letra */}
                      <div className="flex items-center gap-2 shrink-0">
                        {cat && (
                          <span 
                            className="inline-flex items-center px-2.5 py-1 rounded-md text-xs font-bold shrink-0 border"
                            style={{
                              backgroundColor: `${accentColor}15`,
                              color: accentColor,
                              borderColor: `${accentColor}30`
                            }}
                          >
                            {cat}
                          </span>
                        )}
                        {letter && (
                          <span 
                            className="inline-flex items-center px-2 py-1 rounded-md text-xs font-black uppercase shrink-0 border"
                            style={{
                              backgroundColor: `${accentColor}20`,
                              color: accentColor,
                              borderColor: `${accentColor}35`
                            }}
                          >
                            {letter}
                          </span>
                        )}
                        {isSelected && (
                          <div 
                            className="w-7 h-7 rounded-full text-white flex items-center justify-center shrink-0 ml-1 shadow-sm"
                            style={{ backgroundColor: accentColor }}
                          >
                            <Check className="w-4 h-4 stroke-[3]" />
                          </div>
                        )}
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};
