import React, { useEffect, useMemo, useState } from 'react';
import { X, Trash2, AlertTriangle, Calendar, Layers, Shield, Users, CheckSquare, Square, RefreshCw } from 'lucide-react';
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
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [isDeleting, setIsDeleting] = useState(false);

  // Sync filters when modal opens
  useEffect(() => {
    if (!isOpen) return;
    setScope(initialScope);
    setSeason(initialSeason || 'Todas');
    setCategory(initialCategory || 'Todas');
    setIsDeleting(false);
  }, [isOpen, initialScope, initialSeason, initialCategory]);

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
    return teams
      .filter(t => {
        if (scope === 'local' && t.isRival) return false;
        if (scope === 'rival' && !t.isRival) return false;
        if (season !== 'Todas' && (t.season || '2026-2027').trim() !== season) return false;
        if (!doesTeamMatchFilterCategory(t, category)) return false;
        return true;
      })
      .sort((a, b) => {
        const sa = a.season || '2026-2027';
        const sb = b.season || '2026-2027';
        if (sa !== sb) return sb.localeCompare(sa);
        return (a.name || '').localeCompare(b.name || '', undefined, { sensitivity: 'base' });
      });
  }, [teams, scope, season, category]);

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
    <div className="fixed inset-0 z-[120] bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
      <div className="bg-zinc-900 border border-red-500/30 rounded-2xl w-full max-w-2xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between gap-3 bg-gradient-to-r from-red-950/40 via-zinc-900 to-zinc-900">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-red-500/20 border border-red-500/40 text-red-400 flex items-center justify-center shrink-0">
              <Trash2 className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-black text-white truncate">
                Eliminación Masiva de Equipos
              </h2>
              <p className="text-xs text-zinc-400 truncate">
                Filtra por tipo, temporada y categoría antes de eliminar en lote
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            disabled={isDeleting}
            className="p-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-400 hover:text-white transition-colors shrink-0 disabled:opacity-50"
            title="Cerrar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Filters */}
        <div className="p-4 sm:p-5 space-y-4 border-b border-white/10 bg-zinc-950/50">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {/* Scope Filter */}
            <div className="space-y-1.5">
              <label className="text-[11px] font-black text-zinc-400 uppercase tracking-wider flex items-center gap-1.5">
                <Shield className="w-3.5 h-3.5 text-emerald-400" />
                <span>Tipo de Equipo</span>
              </label>
              <select
                value={scope}
                onChange={(e) => setScope(e.target.value as 'local' | 'rival' | 'all')}
                disabled={isDeleting}
                className="w-full bg-zinc-900 border border-white/10 rounded-xl px-3 py-2 text-xs font-bold text-white focus:outline-none focus:border-red-500/50"
              >
                <option value="local">Mi Equipo (Club)</option>
                <option value="rival">Rivales</option>
                <option value="all">Todos (Club y Rivales)</option>
              </select>
            </div>

            {/* Season Filter */}
            <div className="space-y-1.5">
              <label className="text-[11px] font-black text-zinc-400 uppercase tracking-wider flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-blue-400" />
                <span>Temporada</span>
              </label>
              <select
                value={season}
                onChange={(e) => setSeason(e.target.value)}
                disabled={isDeleting}
                className="w-full bg-zinc-900 border border-white/10 rounded-xl px-3 py-2 text-xs font-bold text-white focus:outline-none focus:border-red-500/50"
              >
                {availableSeasons.map(s => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>

            {/* Category Filter */}
            <div className="space-y-1.5">
              <label className="text-[11px] font-black text-zinc-400 uppercase tracking-wider flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-amber-400" />
                <span>Categoría</span>
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                disabled={isDeleting}
                className="w-full bg-zinc-900 border border-white/10 rounded-xl px-3 py-2 text-xs font-bold text-white focus:outline-none focus:border-red-500/50"
              >
                {availableCategories.map(c => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Impact Summary */}
          <div className="flex flex-wrap items-center justify-between gap-2 bg-red-500/10 border border-red-500/25 rounded-xl px-3.5 py-2.5">
            <div className="flex items-center gap-2 text-xs text-red-200 font-bold">
              <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
              <span>
                Se eliminarán <strong className="text-white">{selectedIds.size}</strong> {selectedIds.size === 1 ? 'equipo' : 'equipos'} y <strong className="text-white">{totalAffectedPlayers}</strong> {totalAffectedPlayers === 1 ? 'jugador vinculado' : 'jugadores vinculados'}.
              </span>
            </div>

            {matchingTeams.length > 0 && (
              <button
                type="button"
                onClick={toggleAll}
                disabled={isDeleting}
                className="text-[11px] font-black text-red-300 hover:text-white bg-red-500/20 hover:bg-red-500/30 px-2.5 py-1 rounded-lg border border-red-500/30 flex items-center gap-1.5 transition-colors shrink-0"
              >
                {allSelected ? <CheckSquare className="w-3.5 h-3.5" /> : <Square className="w-3.5 h-3.5" />}
                <span>{allSelected ? 'Desmarcar todos' : 'Seleccionar todos'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Preview List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-1.5 min-h-[160px]">
          {matchingTeams.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 text-center space-y-2">
              <Users className="w-8 h-8 text-zinc-600" />
              <p className="text-sm font-bold text-zinc-300">No hay equipos que coincidan con estos filtros</p>
              <p className="text-xs text-zinc-500">Prueba cambiando la temporada, categoría o tipo de equipo.</p>
            </div>
          ) : (
            matchingTeams.map(team => {
              const checked = selectedIds.has(team.id);
              const pCount = playersCountByTeam.get(team.id) || 0;
              return (
                <label
                  key={team.id}
                  className={cn(
                    "flex items-center justify-between gap-3 px-3 py-2 rounded-xl border cursor-pointer transition-all",
                    checked
                      ? "bg-red-950/25 border-red-500/40 text-white"
                      : "bg-zinc-950/60 border-white/5 text-zinc-400 hover:border-white/15"
                  )}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={isDeleting}
                      onChange={() => toggleTeam(team.id)}
                      className="w-4 h-4 rounded accent-red-500 shrink-0 cursor-pointer"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-xs sm:text-sm font-bold truncate max-w-[260px] sm:max-w-[340px]" title={team.name}>
                          {team.alias || team.name}
                        </span>
                        <span className={cn(
                          "text-[9px] px-1.5 py-0.5 rounded font-black uppercase",
                          team.isRival
                            ? "bg-red-500/20 text-red-300 border border-red-500/30"
                            : "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                        )}>
                          {team.isRival ? 'Rival' : 'Club'}
                        </span>
                        <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-blue-500/15 text-blue-300 border border-blue-500/25">
                          {team.season || '2026-2027'}
                        </span>
                        {team.category && (
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-300 border border-white/10">
                            {team.category}{team.letter ? ` ${team.letter}` : ''}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <span className="text-[11px] font-bold text-zinc-400 shrink-0 whitespace-nowrap">
                    {pCount} {pCount === 1 ? 'jug.' : 'jugs.'}
                  </span>
                </label>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-white/10 bg-zinc-950/70 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            disabled={isDeleting}
            className="px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-bold transition-colors disabled:opacity-50"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={selectedIds.size === 0 || isDeleting}
            className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-black flex items-center gap-1.5 shadow-lg shadow-red-600/20 transition-all cursor-pointer"
          >
            {isDeleting ? (
              <>
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                <span>Eliminando...</span>
              </>
            ) : (
              <>
                <Trash2 className="w-3.5 h-3.5" />
                <span>Eliminar {selectedIds.size} {selectedIds.size === 1 ? 'equipo' : 'equipos'}</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
