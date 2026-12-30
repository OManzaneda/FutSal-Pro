import React, { useEffect, useMemo, useState } from 'react';
import { X, Trash2, AlertTriangle, Calendar, Layers, Shield, Users, CheckSquare, Square, RefreshCw, Search } from 'lucide-react';
import { Team, Player, doesTeamMatchCategory, toCanonicalTeamCategory } from '../types';
import { cn } from '../lib/utils';

interface BulkDeleteTeamsModalProps {
  isOpen: boolean;
  onClose: () => void;
  teams: Team[];
  players: Player[];
  initialScope: 'local' | 'rival' | 'all';
  initialSeason: string;
  initialCategory: string;
  onConfirmDelete: (teamIds: string[]) => Promise<void>;
}

export const getTeamFilterCategoryLabel = (team: Team): string => {
  if (!team.category || !team.category.trim()) return 'Sin categoría';
  return toCanonicalTeamCategory(team.category.trim()) || team.category.trim();
};

export const doesTeamMatchFilterCategory = (team: Team, targetCategory: string): boolean => {
  if (!targetCategory || targetCategory === 'Todas') return true;
  if (targetCategory === 'Sin categoría') return !team.category || !team.category.trim();
  const teamLabel = getTeamFilterCategoryLabel(team);
  if (teamLabel.toLowerCase() === targetCategory.toLowerCase()) return true;
  return doesTeamMatchCategory(team, targetCategory);
};

export const BulkDeleteTeamsModal: React.FC<BulkDeleteTeamsModalProps> = ({
  isOpen,
  onClose,
  teams,
  players,
  initialScope,
  initialSeason,
  initialCategory,
  onConfirmDelete
}) => {
  const [scope, setScope] = useState<'local' | 'rival' | 'all'>(initialScope);
  const [season, setSeason] = useState<string>(initialSeason || 'Todas');
  const [category, setCategory] = useState<string>(initialCategory || 'Todas');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [isDeleting, setIsDeleting] = useState(false);

  // Sync filters when modal opens
  useEffect(() => {
    if (!isOpen) return;
    setScope(initialScope);
    setSeason(initialSeason || 'Todas');
    setCategory(initialCategory || 'Todas');
    setSearchQuery('');
    setIsDeleting(false);
  }, [isOpen, initialScope, initialSeason, initialCategory]);

  // Lock background scroll and allow Escape key to close while not deleting
  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isDeleting) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, isDeleting, onClose]);

  const availableSeasons = useMemo(() => {
    const sSet = new Set<string>();
    teams.forEach(t => {
      if (scope === 'local' && t.isRival) return;
      if (scope === 'rival' && !t.isRival) return;
      sSet.add((t.season || '2026-2027').trim());
    });
    const sorted = Array.from(sSet).sort((a, b) => b.localeCompare(a));
    if (season !== 'Todas' && !sorted.includes(season)) sorted.unshift(season);
    return ['Todas', ...sorted];
  }, [teams, scope, season]);

  const availableCategories = useMemo(() => {
    const cSet = new Set<string>();
    teams.forEach(t => {
      if (scope === 'local' && t.isRival) return;
      if (scope === 'rival' && !t.isRival) return;
      if (season !== 'Todas' && (t.season || '2026-2027').trim() !== season) return;
      cSet.add(getTeamFilterCategoryLabel(t));
    });
    const sorted = Array.from(cSet).sort((a, b) => {
      if (a === 'Sin categoría') return 1;
      if (b === 'Sin categoría') return -1;
      return a.localeCompare(b, undefined, { sensitivity: 'base' });
    });
    if (category !== 'Todas' && !sorted.includes(category)) sorted.unshift(category);
    return ['Todas', ...sorted];
  }, [teams, scope, season, category]);

  const matchingTeams = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return teams
      .filter(t => {
        if (scope === 'local' && t.isRival) return false;
        if (scope === 'rival' && !t.isRival) return false;
        if (season !== 'Todas' && (t.season || '2026-2027').trim() !== season) return false;
        if (!doesTeamMatchFilterCategory(t, category)) return false;
        if (q) {
          const hay = `${t.alias || ''} ${t.name || ''} ${t.category || ''} ${t.season || ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const sa = a.season || '2026-2027';
        const sb = b.season || '2026-2027';
        if (sa !== sb) return sb.localeCompare(sa);
        return (a.name || '').localeCompare(b.name || '', undefined, { sensitivity: 'base' });
      });
  }, [teams, scope, season, category, searchQuery]);

  // Select all matching teams whenever filter criteria change while open
  useEffect(() => {
    if (!isOpen) return;
    setSelectedIds(new Set(matchingTeams.map(t => t.id)));
  }, [isOpen, matchingTeams]);

  const playersCountByTeam = useMemo(() => {
    const counts = new Map<string, number>();
    players.forEach(p => {
      if (p.teamId) {
        counts.set(p.teamId, (counts.get(p.teamId) || 0) + 1);
      }
    });
    return counts;
  }, [players]);

  const totalAffectedPlayers = useMemo(() => {
    let count = 0;
    selectedIds.forEach(tid => {
      count += playersCountByTeam.get(tid) || 0;
    });
    return count;
  }, [selectedIds, playersCountByTeam]);

  if (!isOpen) return null;

  const allSelected = matchingTeams.length > 0 && selectedIds.size === matchingTeams.length;

  const toggleAll = () => {
    if (allSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(matchingTeams.map(t => t.id)));
    }
  };

  const toggleTeam = (id: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleConfirm = async () => {
    if (selectedIds.size === 0 || isDeleting) return;
    setIsDeleting(true);
    try {
      await onConfirmDelete(Array.from(selectedIds));
      onClose();
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="bulk-delete-teams-title"
      className="fixed inset-0 z-[800] w-full h-[100dvh] bg-zinc-950 flex flex-col overflow-hidden"
    >
      {/* Fullscreen Sticky Header */}
      <header className="shrink-0 border-b border-white/10 bg-zinc-900/70 backdrop-blur-md">
        <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-3.5 sm:py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-red-500/15 border border-red-500/30 text-red-400 flex items-center justify-center shrink-0">
              <Trash2 className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2
                id="bulk-delete-teams-title"
                className="text-lg sm:text-xl font-bold text-white leading-tight truncate"
              >
                Eliminación Masiva de Equipos
              </h2>
              <p className="text-xs sm:text-sm text-zinc-400 truncate mt-0.5">
                Filtra por tipo, temporada, categoría o nombre antes de eliminar en lote
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isDeleting}
            aria-label="Cerrar eliminación masiva de equipos"
            className="min-w-[44px] min-h-[44px] rounded-xl bg-zinc-800/80 hover:bg-zinc-700 border border-white/10 text-zinc-300 hover:text-white transition-colors flex items-center justify-center shrink-0 disabled:opacity-50 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Filters & Impact Summary */}
        <div className="border-t border-white/5 bg-zinc-950/70">
          <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-3.5 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {/* Scope Filter */}
              <div className="space-y-1">
                <label className="text-xs font-semibold text-zinc-400 flex items-center gap-1.5">
                  <Shield className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span>Tipo de equipo</span>
                </label>
                <select
                  value={scope}
                  onChange={(e) => setScope(e.target.value as 'local' | 'rival' | 'all')}
                  disabled={isDeleting}
                  className="w-full min-h-[42px] bg-zinc-900 border border-white/10 rounded-xl px-3 text-sm font-medium text-white focus:outline-none focus:border-red-500/50 transition-colors"
                >
                  <option value="local">Mi Equipo (Club)</option>
                  <option value="rival">Rivales</option>
                  <option value="all">Todos (Club y Rivales)</option>
                </select>
              </div>

              {/* Season Filter */}
              <div className="space-y-1">
                <label className="text-xs font-semibold text-zinc-400 flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                  <span>Temporada</span>
                </label>
                <select
                  value={season}
                  onChange={(e) => setSeason(e.target.value)}
                  disabled={isDeleting}
                  className="w-full min-h-[42px] bg-zinc-900 border border-white/10 rounded-xl px-3 text-sm font-medium text-white focus:outline-none focus:border-red-500/50 transition-colors"
                >
                  {availableSeasons.map(s => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>

              {/* Category Filter */}
              <div className="space-y-1">
                <label className="text-xs font-semibold text-zinc-400 flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span>Categoría</span>
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  disabled={isDeleting}
                  className="w-full min-h-[42px] bg-zinc-900 border border-white/10 rounded-xl px-3 text-sm font-medium text-white focus:outline-none focus:border-red-500/50 transition-colors"
                >
                  {availableCategories.map(c => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>

              {/* Search Filter */}
              <div className="space-y-1">
                <label className="text-xs font-semibold text-zinc-400 flex items-center gap-1.5">
                  <Search className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                  <span>Buscar</span>
                </label>
                <div className="relative">
                  <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    disabled={isDeleting}
                    placeholder="Nombre del equipo..."
                    className="w-full min-h-[42px] bg-zinc-900 border border-white/10 rounded-xl pl-9 pr-3 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-red-500/50 transition-colors"
                  />
                </div>
              </div>
            </div>

            {/* Impact Summary Bar */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 bg-red-500/10 border border-red-500/25 rounded-xl px-3.5 py-2.5">
              <div className="flex items-start sm:items-center gap-2 text-xs sm:text-sm text-red-200 font-medium tabular-nums min-w-0">
                <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5 sm:mt-0" />
                <span>
                  Se eliminarán <strong className="text-white">{selectedIds.size}</strong> {selectedIds.size === 1 ? 'equipo' : 'equipos'} y <strong className="text-white">{totalAffectedPlayers}</strong> {totalAffectedPlayers === 1 ? 'jugador vinculado' : 'jugadores vinculados'}.
                </span>
              </div>

              {matchingTeams.length > 0 && (
                <button
                  type="button"
                  onClick={toggleAll}
                  disabled={isDeleting}
                  className="min-h-[38px] px-3 py-1.5 rounded-lg bg-red-500/20 hover:bg-red-500/30 border border-red-500/30 text-xs font-semibold text-red-100 hover:text-white flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {allSelected ? <CheckSquare className="w-3.5 h-3.5 shrink-0" /> : <Square className="w-3.5 h-3.5 shrink-0" />}
                  <span>{allSelected ? 'Desmarcar todos' : 'Seleccionar todos'}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Scrollable Team Selection Grid */}
      <main className="flex-1 overflow-y-auto overscroll-contain">
        <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-4 sm:py-6">
          {matchingTeams.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 text-center space-y-2.5">
              <div className="w-14 h-14 rounded-2xl bg-zinc-900 border border-white/10 flex items-center justify-center text-zinc-500">
                <Users className="w-7 h-7" />
              </div>
              <p className="text-base font-semibold text-zinc-200">No hay equipos que coincidan con estos filtros</p>
              <p className="text-sm text-zinc-500 max-w-sm">Prueba cambiando la temporada, categoría, tipo de equipo o término de búsqueda.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 2xl:grid-cols-3 gap-2.5 sm:gap-3">
              {matchingTeams.map(team => {
                const checked = selectedIds.has(team.id);
                const pCount = playersCountByTeam.get(team.id) || 0;
                const displayName = team.alias || team.name;
                const seasonLabel = team.season || '2026-2027';
                const catLabel = team.category ? `${team.category}${team.letter ? ` ${team.letter}` : ''}` : '';

                return (
                  <label
                    key={team.id}
                    className={cn(
                      "min-h-[60px] flex items-center justify-between gap-3 px-4 py-3 rounded-xl border cursor-pointer transition-colors min-w-0",
                      checked
                        ? "bg-red-950/30 border-red-500/45 text-white"
                        : "bg-zinc-900/60 border-white/10 text-zinc-300 hover:border-white/20"
                    )}
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <input
                        type="checkbox"
                        checked={checked}
                        disabled={isDeleting}
                        onChange={() => toggleTeam(team.id)}
                        className="w-4 h-4 rounded accent-red-500 shrink-0 cursor-pointer"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-white truncate" title={team.name}>
                          {displayName}
                        </p>
                        <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-zinc-400 mt-0.5 tabular-nums">
                          <span className={team.isRival ? "text-red-300 font-medium" : "text-emerald-400 font-medium"}>
                            {team.isRival ? 'Rival' : 'Club'}
                          </span>
                          <span aria-hidden="true" className="text-zinc-600">·</span>
                          <span>{seasonLabel}</span>
                          {catLabel && (
                            <>
                              <span aria-hidden="true" className="text-zinc-600">·</span>
                              <span className="truncate max-w-[180px]">{catLabel}</span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    <span className="text-xs font-medium text-zinc-400 tabular-nums whitespace-nowrap shrink-0">
                      {pCount} {pCount === 1 ? 'jug.' : 'jugs.'}
                    </span>
                  </label>
                );
              })}
            </div>
          )}
        </div>
      </main>

      {/* Fixed Bottom Action Bar */}
      <footer className="shrink-0 border-t border-white/10 bg-zinc-900/90 backdrop-blur-md">
        <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2.5 sm:gap-4">
          <span className="hidden sm:inline text-sm text-zinc-400 tabular-nums truncate">
            {selectedIds.size} de {matchingTeams.length} {matchingTeams.length === 1 ? 'equipo seleccionado' : 'equipos seleccionados'}
          </span>

          <div className="grid grid-cols-2 sm:flex sm:items-center gap-2.5 w-full sm:w-auto">
            <button
              type="button"
              onClick={onClose}
              disabled={isDeleting}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 border border-white/10 text-zinc-200 hover:text-white text-sm font-semibold transition-colors whitespace-nowrap disabled:opacity-50 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={handleConfirm}
              disabled={selectedIds.size === 0 || isDeleting}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 disabled:opacity-40 disabled:cursor-not-allowed text-white text-sm font-bold flex items-center justify-center gap-2 whitespace-nowrap transition-colors cursor-pointer"
            >
              {isDeleting ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin shrink-0" />
                  <span>Eliminando...</span>
                </>
              ) : (
                <>
                  <Trash2 className="w-4 h-4 shrink-0" />
                  <span>Eliminar ({selectedIds.size})</span>
                </>
              )}
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};
