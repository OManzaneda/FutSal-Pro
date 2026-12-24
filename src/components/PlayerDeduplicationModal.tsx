import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Sparkles, CheckCircle2, ShieldCheck, Check, Users, AlertCircle, Loader2, Shield } from 'lucide-react';
import { Team } from '../types';
import { DuplicatePlayerGroup, isRealPhoto, isRealFcfId } from '../lib/playerDeduplication';
import { PlayerAvatar } from './PlayerAvatar';
import { cn } from '../lib/utils';

interface PlayerDeduplicationModalProps {
  isOpen: boolean;
  onClose: () => void;
  scope: 'all_local' | 'all_rival' | 'single';
  targetTeam?: Team | null;
  duplicateGroups: DuplicatePlayerGroup[];
  onConfirmMerge: (groups: DuplicatePlayerGroup[]) => Promise<void>;
  isProcessing?: boolean;
}

export const PlayerDeduplicationModal: React.FC<PlayerDeduplicationModalProps> = ({
  isOpen,
  onClose,
  scope,
  targetTeam,
  duplicateGroups: initialGroups,
  onConfirmMerge,
  isProcessing = false
}) => {
  const [groups, setGroups] = useState<DuplicatePlayerGroup[]>(initialGroups);

  // Sync state if initialGroups changes
  React.useEffect(() => {
    setGroups(initialGroups);
  }, [initialGroups]);

  if (!isOpen) return null;

  const totalDuplicatesCount = groups.reduce((acc, g) => acc + (g.players.length - 1), 0);
  const selectedGroups = groups.filter(g => g.selected);
  const selectedDuplicatesCount = selectedGroups.reduce((acc, g) => acc + (g.players.length - 1), 0);

  const toggleGroupSelection = (groupId: string) => {
    setGroups(prev => prev.map(g => g.groupId === groupId ? { ...g, selected: !g.selected } : g));
  };

  const setGroupCanonicalPlayer = (groupId: string, playerId: string) => {
    setGroups(prev => prev.map(g => g.groupId === groupId ? { ...g, canonicalPlayerId: playerId } : g));
  };

  const toggleSelectAll = () => {
    const allSelected = groups.every(g => g.selected);
    setGroups(prev => prev.map(g => ({ ...g, selected: !allSelected })));
  };

  const getScopeLabel = () => {
    if (scope === 'single' && targetTeam) {
      return `Equipo: ${targetTeam.name}`;
    }
    if (scope === 'all_local') {
      return 'Todos los Equipos Propios (Locales)';
    }
    return 'Todos los Equipos Rivales';
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[500] bg-zinc-950 flex flex-col overflow-hidden animate-in fade-in duration-200">
        {/* Header */}
        <header className="px-4 sm:px-8 py-4 border-b border-white/10 flex items-center justify-between bg-zinc-900/95 backdrop-blur-md shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-500/30 flex items-center justify-center text-amber-400 shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg sm:text-xl font-black text-white tracking-tight">
                  Detección y Fusión de Jugadores Duplicados
                </h1>
                <span className={cn(
                  "text-[10px] font-black px-2 py-0.5 rounded-full border uppercase tracking-wider",
                  scope === 'all_rival'
                    ? "bg-red-500/10 text-red-400 border-red-500/20"
                    : "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
                )}>
                  {scope === 'all_rival' ? 'Rivales' : 'Club / Locales'}
                </span>
              </div>
              <p className="text-xs text-zinc-400">
                {getScopeLabel()}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            disabled={isProcessing}
            className="p-2 rounded-xl text-zinc-400 hover:text-white hover:bg-white/10 transition-colors disabled:opacity-50"
            title="Cerrar"
          >
            <X className="w-5 h-5" />
          </button>
        </header>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 space-y-6 max-w-5xl mx-auto w-full">
          {groups.length === 0 ? (
            /* Empty State: No Duplicates */
            <div className="flex flex-col items-center justify-center py-20 text-center space-y-4">
              <div className="w-16 h-16 rounded-2xl bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shadow-lg shadow-emerald-500/10">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <div className="space-y-1">
                <h2 className="text-xl font-bold text-white">¡No se han encontrado jugadores duplicados!</h2>
                <p className="text-sm text-zinc-400 max-w-md">
                  Todas las plantillas analizadas están en orden y sin duplicidades por nombre, apellidos ni temporada.
                </p>
              </div>
              <button
                onClick={onClose}
                className="mt-4 px-6 py-2.5 bg-zinc-800 hover:bg-zinc-700 text-white font-bold rounded-xl transition-all cursor-pointer"
              >
                Cerrar
              </button>
            </div>
          ) : (
            /* Found Duplicates */
            <>
              {/* Summary Bar */}
              <div className="bg-zinc-900 border border-amber-500/20 rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4 shadow-sm">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400">
                    <AlertCircle className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-white">
                      Se han detectado {groups.length} {groups.length === 1 ? 'grupo' : 'grupos'} con {totalDuplicatesCount} {totalDuplicatesCount === 1 ? 'jugador duplicado' : 'jugadores duplicados'}
                    </h3>
                    <p className="text-xs text-zinc-400">
                      Revisa cada grupo. Puedes seleccionar qué ficha conservar como principal antes de fusionar.
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={toggleSelectAll}
                    disabled={isProcessing}
                    className="text-xs font-bold px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 transition-colors cursor-pointer"
                  >
                    {groups.every(g => g.selected) ? 'Desmarcar todos' : 'Marcar todos'}
                  </button>
                </div>
              </div>

              {/* Group Cards List */}
              <div className="space-y-4">
                {groups.map((group, groupIdx) => {
                  const isChecked = group.selected;
                  const canonical = group.players.find(p => p.id === group.canonicalPlayerId) || group.players[0];

                  return (
                    <div
                      key={group.groupId}
                      className={cn(
                        "rounded-2xl border transition-all p-4 sm:p-5 space-y-4",
                        isChecked
                          ? "bg-zinc-900/90 border-amber-500/30 shadow-lg shadow-amber-500/5"
                          : "bg-zinc-900/40 border-white/5 opacity-60"
                      )}
                    >
                      {/* Group Header */}
                      <div className="flex items-center justify-between gap-3 border-b border-white/5 pb-3">
                        <div className="flex items-center gap-3">
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => toggleGroupSelection(group.groupId)}
                            disabled={isProcessing}
                            className="w-4 h-4 rounded border-zinc-700 text-amber-500 focus:ring-amber-500 bg-zinc-800 cursor-pointer"
                          />
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-black px-2 py-0.5 rounded-md bg-zinc-800 text-zinc-300 border border-white/10">
                              Grupo #{groupIdx + 1}
                            </span>
                            <span className="text-xs font-bold text-white flex items-center gap-1.5">
                              <Users className="w-3.5 h-3.5 text-zinc-400" />
                              {group.teamName}
                            </span>
                          </div>
                        </div>

                        <span className="text-[11px] text-amber-400 font-medium">
                          {group.players.length} fichas detectadas
                        </span>
                      </div>

                      {/* Players Comparison Grid */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {group.players.map((p) => {
                          const isCanonical = p.id === group.canonicalPlayerId;
                          const hasPhoto = isRealPhoto(p.photoUrl);
                          const pNumber = p.number && p.number > 0 ? p.number : ((p as any).dorsal || '-');
                          const matchesCount = p.stats?.matchesPlayed || (p as any).matchesPlayed || 0;
                          const goalsCount = p.stats?.goals || (p as any).goals || 0;
                          const assistsCount = p.stats?.assists || (p as any).assists || 0;
                          const yellowCount = p.stats?.yellowCards || (p as any).yellowCards || 0;

                          return (
                            <div
                              key={p.id}
                              onClick={() => {
                                if (!isProcessing) {
                                  setGroupCanonicalPlayer(group.groupId, p.id);
                                }
                              }}
                              className={cn(
                                "p-3 rounded-xl border flex items-center gap-3 cursor-pointer transition-all",
                                isCanonical
                                  ? "bg-amber-500/10 border-amber-500/40 ring-1 ring-amber-500/30"
                                  : "bg-zinc-950/60 border-white/5 hover:border-white/10"
                              )}
                            >
                              <div className="relative shrink-0">
                                <PlayerAvatar player={p} className="w-10 h-10" />
                                {hasPhoto && (
                                  <span className="absolute -bottom-1 -right-1 w-3.5 h-3.5 rounded-full bg-emerald-500 border border-black flex items-center justify-center text-[8px] text-black font-black" title="Foto real">
                                    ✓
                                  </span>
                                )}
                              </div>

                              <div className="flex-1 min-w-0">
                                <div className="flex items-center justify-between gap-1">
                                  <div className="text-sm font-bold text-white truncate" title={p.name}>
                                    {p.name}
                                  </div>
                                  {isCanonical ? (
                                    <span className="text-[10px] font-black px-2 py-0.5 rounded bg-amber-500 text-black shrink-0 flex items-center gap-1">
                                      {isRealFcfId(p.idFcf) && <Shield className="w-2.5 h-2.5 fill-black text-black" />}
                                      <span>{isRealFcfId(p.idFcf) ? 'Oficial FCF (Prioritaria)' : 'Principal'}</span>
                                    </span>
                                  ) : (
                                    <span className="text-[10px] font-bold text-zinc-500 hover:text-amber-400 shrink-0">
                                      Hacer principal
                                    </span>
                                  )}
                                </div>

                                <div className="flex items-center gap-2 mt-1 text-[11px] text-zinc-400 flex-wrap">
                                  <span className="px-1.5 py-0.2 bg-white/5 rounded font-mono font-bold text-zinc-300">
                                    #{pNumber}
                                  </span>
                                  <span>{p.position || 'JUGADOR'}</span>
                                  {isRealFcfId(p.idFcf) ? (
                                    <span className="inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.2 rounded bg-blue-500/15 text-blue-300 border border-blue-500/30">
                                      <Shield className="w-2.5 h-2.5 text-blue-400" />
                                      <span>FCF: {p.idFcf}</span>
                                    </span>
                                  ) : (
                                    <span className="text-[10px] text-zinc-500 italic px-1.5 py-0.2 rounded bg-white/5 border border-white/5">
                                      Sin ficha FCF
                                    </span>
                                  )}
                                </div>

                                <div className="flex items-center gap-3 mt-1.5 text-[10px] text-zinc-500">
                                  <span>Partidos: <strong className="text-zinc-300">{matchesCount}</strong></span>
                                  <span>Goles: <strong className="text-emerald-400">{goalsCount}</strong></span>
                                  <span>Asist.: <strong className="text-blue-400">{assistsCount}</strong></span>
                                  {yellowCount > 0 && <span>Tarjetas: <strong className="text-amber-400">{yellowCount}</strong></span>}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      {/* Explanation note */}
                      <p className="text-[11px] text-zinc-500 italic">
                        Al fusionar, se conservará la ficha marcada como <strong>Principal</strong> ({canonical.name}) y se consolidarán las estadísticas y partidos de las demás fichas en ella.
                      </p>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>

        {/* Footer Actions */}
        {groups.length > 0 && (
          <footer className="px-4 sm:px-8 py-4 border-t border-white/10 bg-zinc-900/95 backdrop-blur-md flex flex-col sm:flex-row items-center justify-between gap-4 shrink-0">
            <div className="flex items-center gap-2 text-xs text-zinc-400">
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>
                Se creará automáticamente una copia de seguridad antes de fusionar. Ningún dato ni partido se perderá.
              </span>
            </div>

            <div className="flex items-center gap-3 w-full sm:w-auto">
              <button
                onClick={onClose}
                disabled={isProcessing}
                className="flex-1 sm:flex-none px-4 py-2.5 rounded-xl border border-white/10 hover:bg-white/5 text-zinc-300 text-xs font-bold transition-all disabled:opacity-50 cursor-pointer"
              >
                Cancelar
              </button>

              <button
                onClick={() => onConfirmMerge(groups.filter(g => g.selected))}
                disabled={isProcessing || selectedDuplicatesCount === 0}
                className="flex-1 sm:flex-none px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black text-xs font-black shadow-lg shadow-emerald-500/20 flex items-center justify-center gap-2 transition-all disabled:opacity-50 active:scale-95 cursor-pointer"
              >
                {isProcessing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Fusionando jugadores...</span>
                  </>
                ) : (
                  <>
                    <Check className="w-4 h-4 stroke-[3]" />
                    <span>Fusionar {selectedDuplicatesCount} {selectedDuplicatesCount === 1 ? 'jugador duplicado' : 'jugadores duplicados'}</span>
                  </>
                )}
              </button>
            </div>
          </footer>
        )}
      </div>
    </AnimatePresence>
  );
};
