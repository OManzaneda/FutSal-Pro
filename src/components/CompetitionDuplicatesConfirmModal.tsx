import React from 'react';
import { AlertTriangle, Trash2, X } from 'lucide-react';
import { Team } from '../types';
import { ExactDuplicateMatchCandidate, extractSafeJornadaNum } from '../lib/competitionSyncUtils';

interface CompetitionDuplicatesConfirmModalProps {
  competitionName: string;
  items: ExactDuplicateMatchCandidate[];
  teams: Team[];
  isDeleting: boolean;
  onKeepAll: () => void;
  onConfirmDelete: (items: ExactDuplicateMatchCandidate[]) => Promise<void> | void;
}

export const CompetitionDuplicatesConfirmModal: React.FC<CompetitionDuplicatesConfirmModalProps> = ({
  competitionName,
  items,
  teams,
  isDeleting,
  onKeepAll,
  onConfirmDelete
}) => {
  if (!items || items.length === 0) return null;

  return (
    <div className="fixed inset-0 z-[1100] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
      <div className="bg-zinc-900 border border-amber-500/30 rounded-2xl max-w-lg w-full shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-zinc-800 flex items-center justify-between gap-3 bg-amber-500/10">
          <div className="flex items-center gap-2.5 min-w-0">
            <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0" />
            <div className="min-w-0">
              <h3 className="text-sm font-black text-white truncate">
                Duplicados exactos detectados ({items.length})
              </h3>
              <p className="text-[11px] text-zinc-400 truncate">{competitionName}</p>
            </div>
          </div>
          <button
            onClick={() => !isDeleting && onKeepAll()}
            disabled={isDeleting}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors disabled:opacity-40"
            title="Conservar todos"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-3">
          <p className="text-xs text-zinc-300 leading-relaxed">
            No se ha borrado ningún partido automáticamente. Se han encontrado{' '}
            <strong className="text-white">{items.length}</strong> registro(s) duplicado(s) exacto(s) en el calendario guardado. ¿Quieres eliminar únicamente las copias sobrantes?
          </p>

          <div className="max-h-60 overflow-y-auto space-y-2 pr-1">
            {items.map(({ keep, duplicate, reason }) => {
              const jNum = extractSafeJornadaNum(duplicate.jornada, duplicate.eventTitle);
              const teamA = teams.find(t => t.id === duplicate.teamAId)?.name || duplicate.teamAName || 'Local';
              const teamB = teams.find(t => t.id === duplicate.teamBId)?.name || duplicate.teamBName || 'Visitante';
              const dupScore = (duplicate.scoreA !== undefined && duplicate.scoreB !== undefined)
                ? `${duplicate.scoreA}-${duplicate.scoreB}`
                : 'Sin marcador';
              const keepScore = (keep.scoreA !== undefined && keep.scoreB !== undefined)
                ? `${keep.scoreA}-${keep.scoreB}`
                : 'Sin marcador';
              return (
                <div key={duplicate.id} className="rounded-xl bg-black/40 border border-zinc-800 p-3 text-xs space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-zinc-100 truncate">
                      {jNum ? `J${jNum} · ` : ''}{duplicate.isRestDay ? `${teamA} (Descansa)` : `${teamA} vs ${teamB}`}
                    </span>
                    {(duplicate as any).codActa && (
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-300 shrink-0">
                        Acta {(duplicate as any).codActa}
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-zinc-400 flex flex-wrap items-center gap-x-3 gap-y-0.5">
                    <span>{reason}</span>
                    <span>· Copia a eliminar: {duplicate.date || 'sin fecha'} ({dupScore})</span>
                    <span className="text-emerald-400">· Se conserva: {keep.date || 'sin fecha'} ({keepScore})</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="px-5 py-3.5 border-t border-zinc-800 bg-zinc-950/60 flex items-center justify-end gap-2.5">
          <button
            onClick={onKeepAll}
            disabled={isDeleting}
            className="px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-bold transition-colors disabled:opacity-40"
          >
            Conservar todos
          </button>
          <button
            onClick={() => onConfirmDelete(items)}
            disabled={isDeleting}
            className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-black transition-colors flex items-center gap-1.5 disabled:opacity-50"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>
              {isDeleting
                ? 'Eliminando...'
                : `Eliminar duplicados exactos (${items.length})`}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
