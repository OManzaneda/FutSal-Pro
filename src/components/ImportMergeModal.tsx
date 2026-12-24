import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  X, 
  Upload, 
  CheckCircle2, 
  RefreshCw, 
  AlertTriangle, 
  FileJson, 
  Shield, 
  Users, 
  Trophy, 
  Clock, 
  LayoutGrid,
  Filter
} from 'lucide-react';

export interface ImportPreviewData {
  fileName: string;
  exportType?: 'full' | 'segmented';
  categoryFilter?: string;
  counts: {
    teams: number;
    players: number;
    competitions: number;
    matches: number;
    formations: number;
  };
  data: any;
}

interface ImportMergeModalProps {
  isOpen: boolean;
  onClose: () => void;
  importPreview: ImportPreviewData | null;
  onConfirmImport: (mode: 'merge' | 'replace') => void;
}

export function ImportMergeModal({
  isOpen,
  onClose,
  importPreview,
  onConfirmImport
}: ImportMergeModalProps) {
  // Lock body scroll when modal is open
  React.useEffect(() => {
    if (isOpen) {
      const origOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = origOverflow;
      };
    }
  }, [isOpen]);

  if (!isOpen || !importPreview) return null;

  const { fileName, exportType, categoryFilter, counts } = importPreview;
  const totalItems = counts.teams + counts.players + counts.competitions + counts.matches + counts.formations;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[800] bg-zinc-950 flex flex-col w-full h-full overflow-hidden text-white font-sans">
        
        {/* Header */}
        <div className="p-4 sm:p-6 border-b border-white/10 flex items-center justify-between bg-zinc-900 shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-blue-500/15 border border-blue-500/30 text-blue-400">
              <FileJson className="w-5 h-5 sm:w-6 sm:h-6" />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-black text-white flex items-center gap-2">
                <span>Importar Copia de Datos</span>
              </h3>
              <p className="text-xs text-zinc-400 font-medium truncate max-w-[240px] sm:max-w-[300px]" title={fileName}>
                {fileName}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-xl bg-zinc-800 text-zinc-400 hover:text-white hover:bg-zinc-700 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Outer content container for centering contents nicely */}
        <div className="flex-1 overflow-y-auto w-full flex flex-col">
          <div className="w-full max-w-2xl mx-auto p-4 sm:p-6 space-y-4 text-left flex-1">
            {/* File Info Header */}
            <div className="p-3.5 bg-black/40 border border-white/10 rounded-2xl space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-black uppercase tracking-widest text-zinc-400">
                  Resumen del archivo
                </span>
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                  exportType === 'segmented' 
                    ? 'bg-purple-500/20 text-purple-300 border-purple-500/30' 
                    : 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                }`}>
                  {exportType === 'segmented' ? 'Exportación Segmentada' : 'Copia Completa'}
                </span>
              </div>

              {categoryFilter && categoryFilter !== 'ALL' && (
                <div className="flex items-center gap-1.5 text-xs font-bold text-amber-300 bg-amber-500/10 border border-amber-500/20 px-2.5 py-1 rounded-xl">
                  <Filter className="w-3.5 h-3.5 shrink-0 text-amber-400" />
                  <span>Categoría específica: {categoryFilter}</span>
                </div>
              )}

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-1 text-xs">
                {counts.teams > 0 && (
                  <div className="flex items-center gap-1.5 text-zinc-300 bg-zinc-900/80 p-2 rounded-xl border border-white/5">
                    <Shield className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                    <span>{counts.teams} Equipos</span>
                  </div>
                )}
                {counts.players > 0 && (
                  <div className="flex items-center gap-1.5 text-zinc-300 bg-zinc-900/80 p-2 rounded-xl border border-white/5">
                    <Users className="w-3.5 h-3.5 text-purple-400 shrink-0" />
                    <span>{counts.players} Jugadores</span>
                  </div>
                )}
                {counts.competitions > 0 && (
                  <div className="flex items-center gap-1.5 text-zinc-300 bg-zinc-900/80 p-2 rounded-xl border border-white/5">
                    <Trophy className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    <span>{counts.competitions} Torneos</span>
                  </div>
                )}
                {counts.matches > 0 && (
                  <div className="flex items-center gap-1.5 text-zinc-300 bg-zinc-900/80 p-2 rounded-xl border border-white/5">
                    <Clock className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span>{counts.matches} Partidos</span>
                  </div>
                )}
                {counts.formations > 0 && (
                  <div className="flex items-center gap-1.5 text-zinc-300 bg-zinc-900/80 p-2 rounded-xl border border-white/5">
                    <LayoutGrid className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                    <span>{counts.formations} Tácticas</span>
                  </div>
                )}
              </div>
            </div>

            {/* Selection Mode */}
            <div className="space-y-3 pt-1">
              <label className="text-xs font-black uppercase tracking-wider text-zinc-300">
                ¿Cómo deseas incorporar estos datos?
              </label>

              {/* Mode 1: Merge */}
              <button
                type="button"
                onClick={() => onConfirmImport('merge')}
                className="w-full text-left p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/40 hover:bg-emerald-500/20 transition-all cursor-pointer group space-y-1"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-emerald-400 uppercase tracking-wider flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    Fusionar / Añadir (Recomendado)
                  </span>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300">
                    CONSERVA TUS DATOS
                  </span>
                </div>
                <p className="text-xs text-zinc-300 font-medium leading-relaxed">
                  Conserva tus equipos y partidos actuales e incorpora únicamente los nuevos elementos de este archivo. Ideal para recibir datos de otros entrenadores.
                </p>
              </button>

              {/* Mode 2: Replace */}
              <button
                type="button"
                onClick={() => onConfirmImport('replace')}
                className="w-full text-left p-4 rounded-2xl bg-red-500/10 border border-red-500/30 hover:bg-red-500/20 transition-all cursor-pointer group space-y-1"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-red-400 uppercase tracking-wider flex items-center gap-1.5">
                    <RefreshCw className="w-4 h-4 text-red-400" />
                    Reemplazar todo
                  </span>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-red-500/20 text-red-300">
                    BORRA Y REEMPLAZA
                  </span>
                </div>
                <p className="text-xs text-zinc-300 font-medium leading-relaxed">
                  Sustituye por completo tu base de datos actual con la información de este archivo. (Se guardará automáticamente una copia previa de seguridad por seguridad).
                </p>
              </button>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="p-4 sm:p-5 border-t border-white/10 bg-zinc-900 flex items-center justify-end gap-3 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl text-xs font-bold text-zinc-400 hover:text-white bg-zinc-800/80 hover:bg-zinc-800 transition-colors cursor-pointer"
          >
            Cancelar
          </button>
        </div>
      </div>
    </AnimatePresence>
  );
}
