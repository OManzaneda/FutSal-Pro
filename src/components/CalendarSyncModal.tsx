import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  X, 
  Calendar, 
  Check, 
  Loader2, 
  ExternalLink, 
  Maximize2, 
  Minimize2, 
  CheckCircle2, 
  AlertCircle,
  Shield,
  Layers,
  Sparkles
} from 'lucide-react';
import { Team, getTeamDisplayName } from '../types';

interface CalendarSyncModalProps {
  isOpen: boolean;
  onClose: () => void;
  teams: Team[];
  matchesCountMap?: Record<string, number>;
  onSync: (selectedTeamIds: string[]) => Promise<void>;
}

export const CalendarSyncModal: React.FC<CalendarSyncModalProps> = ({ 
  isOpen, 
  onClose, 
  teams, 
  matchesCountMap = {},
  onSync 
}) => {
  // Pre-select all user's teams by default for frictionless sync
  const [selectedTeamIds, setSelectedTeamIds] = useState<string[]>([]);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(true);
  const [searchFilter, setSearchFilter] = useState('');

  useEffect(() => {
    if (isOpen) {
      setSearchFilter('');
    }
  }, [isOpen]);

  const toggleTeamSelection = (teamId: string) => {
    setSelectedTeamIds(prev =>
      prev.includes(teamId) ? prev.filter(id => id !== teamId) : [...prev, teamId]
    );
  };

  const handleSelectAll = () => {
    if (selectedTeamIds.length === teams.length) {
      setSelectedTeamIds([]);
    } else {
      setSelectedTeamIds(teams.map(t => t.id));
    }
  };

  const filteredTeams = useMemo(() => {
    if (!searchFilter.trim()) return teams;
    const q = searchFilter.toLowerCase().trim();
    return teams.filter(t => 
      (t.name && t.name.toLowerCase().includes(q)) ||
      (t.alias && t.alias.toLowerCase().includes(q)) ||
      (t.category && t.category.toLowerCase().includes(q)) ||
      (t.letter && t.letter.toLowerCase().includes(q))
    );
  }, [teams, searchFilter]);

  const totalMatchesToSync = useMemo(() => {
    return selectedTeamIds.reduce((acc, id) => acc + (matchesCountMap[id] || 0), 0);
  }, [selectedTeamIds, matchesCountMap]);

  const handleSync = async () => {
    if (selectedTeamIds.length === 0) return;
    setIsSyncing(true);
    try {
      await onSync(selectedTeamIds);
      onClose();
    } catch (err) {
      console.error('Calendar sync error:', err);
    } finally {
      setIsSyncing(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className={`fixed inset-0 z-[200] flex items-center justify-center bg-black/95 backdrop-blur-xl ${
          isFullscreen ? 'p-0' : 'p-3 sm:p-6'
        }`}>
          <motion.div
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.98 }}
            className={`w-full bg-zinc-950 border border-white/10 shadow-2xl flex flex-col transition-all overflow-hidden ${
              isFullscreen 
                ? 'h-full rounded-none' 
                : 'max-w-4xl h-[92vh] max-h-[850px] rounded-3xl'
            }`}
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between px-5 py-4 border-b border-white/10 bg-zinc-900/90 shrink-0">
              <div className="flex items-center gap-3.5">
                <div className="w-11 h-11 rounded-2xl bg-red-500/10 border border-red-500/20 flex items-center justify-center text-red-400 shrink-0 shadow-lg shadow-red-500/10">
                  <Calendar className="w-6 h-6" />
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="text-lg sm:text-xl font-black text-white tracking-tight">
                      Sincronizar Google Calendar
                    </h2>
                    <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-red-500/15 text-red-400 border border-red-500/30">
                      Oficial
                    </span>
                  </div>
                  <p className="text-xs text-zinc-400">
                    Exporta automáticamente todos los partidos a tu calendario de Google con rivales, sedes y horarios
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsFullscreen(!isFullscreen)}
                  className="p-2 rounded-xl text-zinc-400 hover:text-white hover:bg-white/5 transition-colors hidden sm:flex items-center justify-center"
                  title={isFullscreen ? "Reducir ventana" : "Pantalla completa"}
                >
                  {isFullscreen ? <Minimize2 className="w-5 h-5" /> : <Maximize2 className="w-5 h-5" />}
                </button>
                <button 
                  type="button"
                  onClick={onClose} 
                  className="p-2 hover:bg-white/10 rounded-xl text-zinc-400 hover:text-white transition-colors"
                  disabled={isSyncing}
                >
                  <X className="w-6 h-6" />
                </button>
              </div>
            </div>

            {/* Subheader / Selection Controls */}
            <div className="px-5 py-3 border-b border-white/5 bg-zinc-900/40 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-3 flex-wrap">
                <span className="text-xs font-bold text-zinc-300">
                  Equipos a sincronizar: <strong className="text-red-400">{selectedTeamIds.length}</strong> de {teams.length}
                </span>
                {totalMatchesToSync > 0 && (
                  <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 font-bold">
                    {totalMatchesToSync} {totalMatchesToSync === 1 ? 'partido detectado' : 'partidos detectados'}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2">
                {teams.length > 1 && (
                  <button
                    type="button"
                    onClick={handleSelectAll}
                    disabled={isSyncing}
                    className="text-xs px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white font-bold transition-all border border-white/5"
                  >
                    {selectedTeamIds.length === teams.length ? 'Deseleccionar todos' : 'Seleccionar todos'}
                  </button>
                )}
              </div>
            </div>

            {/* Teams Grid / Scrollable List */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-3 scrollbar-thin scrollbar-thumb-zinc-700">
              {teams.length === 0 ? (
                <div className="p-8 rounded-2xl border border-white/5 bg-zinc-900/50 text-center text-zinc-400 space-y-3 max-w-md mx-auto my-12">
                  <AlertCircle className="w-10 h-10 text-amber-400 mx-auto" />
                  <p className="text-sm font-bold text-white">No hay equipos registrados en el club</p>
                  <p className="text-xs text-zinc-400">
                    Crea o importa los equipos de tu club para poder sincronizar sus calendarios oficiales de partidos.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {filteredTeams.map(team => {
                    const isSelected = selectedTeamIds.includes(team.id);
                    const displayName = getTeamDisplayName(team) || team.name;
                    const matchesCount = matchesCountMap[team.id] ?? 0;
                    const aliasText = team.alias ? team.alias.trim() : '';

                    return (
                      <button
                        key={team.id}
                        type="button"
                        onClick={() => toggleTeamSelection(team.id)}
                        disabled={isSyncing}
                        className={`w-full flex items-start gap-3.5 p-4 rounded-2xl border transition-all text-left ${
                          isSelected
                            ? 'border-red-500/50 bg-red-500/10 shadow-md shadow-red-500/5 ring-1 ring-red-500/20'
                            : 'border-white/5 bg-zinc-900/60 hover:bg-zinc-900 hover:border-white/10 opacity-75'
                        }`}
                      >
                        {/* Checkbox Icon */}
                        <div className={`w-5 h-5 rounded-lg border flex items-center justify-center shrink-0 mt-0.5 transition-colors ${
                          isSelected ? 'bg-red-500 border-red-500 text-white' : 'border-zinc-700 bg-zinc-800'
                        }`}>
                          {isSelected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                        </div>

                        {/* Team Details with full multi-line visibility (no truncate) */}
                        <div className="flex-1 min-w-0 space-y-1.5">
                          {/* Full Name & Letter - No truncate, wraps onto two lines if needed */}
                          <div className="flex items-start justify-between gap-2">
                            <h3 className={`text-sm sm:text-base font-black leading-snug break-words whitespace-normal ${
                              isSelected ? 'text-white' : 'text-zinc-300'
                            }`}>
                              {displayName}
                            </h3>
                            {team.letter && (
                              <span className="shrink-0 px-2 py-0.5 rounded-md bg-zinc-800 border border-white/10 text-zinc-300 text-[11px] font-black">
                                {team.letter}
                              </span>
                            )}
                          </div>

                          {/* Alias Display if configured */}
                          {aliasText && (
                            <div className="flex items-center gap-1.5 text-xs text-amber-300 font-semibold break-words whitespace-normal">
                              <Sparkles className="w-3.5 h-3.5 shrink-0" />
                              <span>Alias: <strong className="text-white">"{aliasText}"</strong></span>
                            </div>
                          )}

                          {/* Metadata Tags: Category, Matches Count */}
                          <div className="flex items-center gap-2 flex-wrap pt-0.5">
                            {team.category && (
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-400 border border-white/5">
                                {team.category}
                              </span>
                            )}
                            {team.season && (
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-zinc-800/80 text-zinc-500 border border-white/5">
                                {team.season}
                              </span>
                            )}
                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                              matchesCount > 0 
                                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                                : 'bg-zinc-800 text-zinc-500 border-white/5'
                            }`}>
                              {matchesCount > 0 
                                ? `📅 ${matchesCount} ${matchesCount === 1 ? 'partido listo' : 'partidos listos'}` 
                                : 'Sin partidos locales'}
                            </span>
                          </div>
                        </div>

                        {isSelected && (
                          <div className="shrink-0 text-red-400 mt-1">
                            <CheckCircle2 className="w-4 h-4" />
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="p-4 sm:p-5 border-t border-white/10 bg-zinc-900/90 shrink-0 space-y-3">
              <div className="flex items-center justify-between text-xs text-zinc-400 bg-zinc-950/60 p-3 rounded-xl border border-white/5">
                <div className="flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-red-400 shrink-0" />
                  <span className="text-[11px] sm:text-xs">
                    Los partidos se añadirán como eventos detallados en tu calendario principal de Google Calendar.
                  </span>
                </div>
                <a
                  href="https://calendar.google.com"
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-1 text-xs text-red-400 hover:text-red-300 font-bold shrink-0 transition-colors"
                >
                  <span>Abrir Calendar</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>

              <div className="flex flex-col sm:flex-row items-center gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  disabled={isSyncing}
                  className="w-full sm:w-auto px-5 py-3 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-300 font-bold text-xs transition-colors"
                >
                  Cancelar
                </button>

                <button
                  type="button"
                  onClick={handleSync}
                  disabled={selectedTeamIds.length === 0 || isSyncing}
                  className="w-full sm:flex-1 py-3.5 px-6 bg-red-500 hover:bg-red-600 active:scale-[0.99] disabled:bg-zinc-800 disabled:text-zinc-600 text-white rounded-xl font-black text-sm transition-all flex items-center justify-center gap-2.5 shadow-lg shadow-red-500/20"
                >
                  {isSyncing ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                  ) : (
                    <Calendar className="w-5 h-5" />
                  )}
                  <span>
                    {isSyncing 
                      ? 'Sincronizando con Google Calendar...' 
                      : `Sincronizar ${selectedTeamIds.length} ${selectedTeamIds.length === 1 ? 'equipo' : 'equipos'} ahora`}
                  </span>
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
