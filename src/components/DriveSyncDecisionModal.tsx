import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Cloud, CloudUpload, CloudDownload, GitMerge, Clock, ShieldCheck, CheckCircle2, AlertTriangle, Monitor, Calendar, Users, Trophy } from 'lucide-react';
import { cn } from '../lib/utils';
import { isDevEnvironment } from '../lib/environment';

export interface SyncSourceSummary {
  date: string | null;
  teamsCount: number;
  playersCount: number;
  matchesCount: number;
  competitionsCount: number;
  fileName?: string;
}

interface DriveSyncDecisionModalProps {
  isOpen: boolean;
  onClose: () => void;
  localSummary: SyncSourceSummary;
  remoteSummary: SyncSourceSummary;
  onSelectAction: (action: 'upload' | 'download' | 'merge') => Promise<void>;
  isProcessing?: boolean;
}

export const DriveSyncDecisionModal: React.FC<DriveSyncDecisionModalProps> = ({
  isOpen,
  onClose,
  localSummary,
  remoteSummary,
  onSelectAction,
  isProcessing = false
}) => {
  if (!isOpen) return null;

  const formatDate = (dateStr: string | null | undefined) => {
    if (!dateStr) return 'Fecha no disponible';
    try {
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return 'Fecha no disponible';
      return d.toLocaleString('es-ES', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'
      });
    } catch {
      return dateStr;
    }
  };

  const localTime = localSummary.date ? new Date(localSummary.date).getTime() : 0;
  const remoteTime = remoteSummary.date ? new Date(remoteSummary.date).getTime() : 0;
  const isLocalNewer = localTime > remoteTime;
  const isRemoteNewer = remoteTime > localTime;
  const isDev = isDevEnvironment();

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[500] bg-zinc-950 flex flex-col overflow-y-auto">
        {/* Top Sticky Header */}
        <div className="sticky top-0 z-20 bg-zinc-900/95 backdrop-blur-md border-b border-white/10 px-4 sm:px-8 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-sky-500/20 border border-sky-400/40 text-sky-400 flex items-center justify-center shrink-0 shadow-lg">
              <Cloud className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-lg sm:text-xl font-black text-white uppercase tracking-tight truncate">
                Sincronización con Google Drive
              </h2>
              <p className="text-xs text-zinc-400 truncate">
                Compara ambas copias y selecciona la forma de sincronizar tus datos
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isProcessing}
            className="p-2 sm:p-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-400 hover:text-white transition-colors cursor-pointer shrink-0 disabled:opacity-50"
            title="Cerrar"
          >
            <X size={20} />
          </button>
        </div>

        {/* Content Body */}
        <div className="flex-1 max-w-5xl w-full mx-auto p-4 sm:p-8 flex flex-col gap-6">
          {/* Comparison Cards Section */}
          <div>
            <h3 className="text-xs font-bold text-zinc-400 uppercase tracking-widest mb-3 flex items-center gap-2">
              <Clock className="w-3.5 h-3.5 text-zinc-400" />
              Comparativa de Fechas y Contenido
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Local Card */}
              <div className={cn(
                "rounded-2xl p-5 border transition-all flex flex-col justify-between relative overflow-hidden",
                isLocalNewer
                  ? "bg-zinc-900/90 border-emerald-500/50 shadow-xl shadow-emerald-950/20 ring-1 ring-emerald-500/30"
                  : "bg-zinc-900/60 border-white/10"
              )}>
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <div className="flex items-center gap-2">
                      <span className="p-2 rounded-xl bg-blue-500/15 border border-blue-500/30 text-blue-400">
                        <Monitor className="w-4 h-4" />
                      </span>
                      <div>
                        <h4 className="text-sm font-black text-white uppercase tracking-wider">
                          Copia en este dispositivo
                        </h4>
                        <span className="text-[10px] font-bold uppercase text-blue-400">Local</span>
                      </div>
                    </div>

                    {isLocalNewer && (
                      <span className="px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/50 text-[10px] font-black uppercase tracking-wider flex items-center gap-1 shadow-sm">
                        <CheckCircle2 className="w-3 h-3" />
                        Más reciente
                      </span>
                    )}
                  </div>

                  {/* Date Badge */}
                  <div className="bg-zinc-950/80 border border-white/5 rounded-xl p-3 mb-4">
                    <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Fecha y hora:</p>
                    <p className="text-xs sm:text-sm font-mono font-black text-white mt-0.5 flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-blue-400" />
                      {formatDate(localSummary.date)}
                    </p>
                  </div>

                  {/* Metrics Grid */}
                  <div className="grid grid-cols-4 gap-2 text-center">
                    <div className="bg-zinc-950/50 border border-white/5 rounded-xl p-2.5">
                      <p className="text-[10px] font-bold text-zinc-400 uppercase">Equipos</p>
                      <p className="text-base sm:text-lg font-black text-white mt-0.5">{localSummary.teamsCount}</p>
                    </div>
                    <div className="bg-zinc-950/50 border border-white/5 rounded-xl p-2.5">
                      <p className="text-[10px] font-bold text-zinc-400 uppercase">Jugadores</p>
                      <p className="text-base sm:text-lg font-black text-white mt-0.5">{localSummary.playersCount}</p>
                    </div>
                    <div className="bg-zinc-950/50 border border-white/5 rounded-xl p-2.5">
                      <p className="text-[10px] font-bold text-zinc-400 uppercase">Partidos</p>
                      <p className="text-base sm:text-lg font-black text-white mt-0.5">{localSummary.matchesCount}</p>
                    </div>
                    <div className="bg-zinc-950/50 border border-white/5 rounded-xl p-2.5">
                      <p className="text-[10px] font-bold text-zinc-400 uppercase">Compet.</p>
                      <p className="text-base sm:text-lg font-black text-white mt-0.5">{localSummary.competitionsCount}</p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Remote Card (Google Drive) */}
              <div className={cn(
                "rounded-2xl p-5 border transition-all flex flex-col justify-between relative overflow-hidden",
                isRemoteNewer
                  ? "bg-zinc-900/90 border-emerald-500/50 shadow-xl shadow-emerald-950/20 ring-1 ring-emerald-500/30"
                  : "bg-zinc-900/60 border-white/10"
              )}>
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <div className="flex items-center gap-2">
                      <span className="p-2 rounded-xl bg-sky-500/15 border border-sky-500/30 text-sky-400">
                        <Cloud className="w-4 h-4" />
                      </span>
                      <div>
                        <h4 className="text-sm font-black text-white uppercase tracking-wider">
                          Copia en Google Drive
                        </h4>
                        <span className="text-[10px] font-bold uppercase text-sky-400">Nube</span>
                      </div>
                    </div>

                    {isRemoteNewer && (
                      <span className="px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/50 text-[10px] font-black uppercase tracking-wider flex items-center gap-1 shadow-sm">
                        <CheckCircle2 className="w-3 h-3" />
                        Más reciente
                      </span>
                    )}
                  </div>

                  {/* Date Badge */}
                  <div className="bg-zinc-950/80 border border-white/5 rounded-xl p-3 mb-4">
                    <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Fecha y hora:</p>
                    <p className="text-xs sm:text-sm font-mono font-black text-white mt-0.5 flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-sky-400" />
                      {formatDate(remoteSummary.date)}
                    </p>
                  </div>

                  {/* Metrics Grid */}
                  <div className="grid grid-cols-4 gap-2 text-center">
                    <div className="bg-zinc-950/50 border border-white/5 rounded-xl p-2.5">
                      <p className="text-[10px] font-bold text-zinc-400 uppercase">Equipos</p>
                      <p className="text-base sm:text-lg font-black text-white mt-0.5">{remoteSummary.teamsCount}</p>
                    </div>
                    <div className="bg-zinc-950/50 border border-white/5 rounded-xl p-2.5">
                      <p className="text-[10px] font-bold text-zinc-400 uppercase">Jugadores</p>
                      <p className="text-base sm:text-lg font-black text-white mt-0.5">{remoteSummary.playersCount}</p>
                    </div>
                    <div className="bg-zinc-950/50 border border-white/5 rounded-xl p-2.5">
                      <p className="text-[10px] font-bold text-zinc-400 uppercase">Partidos</p>
                      <p className="text-base sm:text-lg font-black text-white mt-0.5">{remoteSummary.matchesCount}</p>
                    </div>
                    <div className="bg-zinc-950/50 border border-white/5 rounded-xl p-2.5">
                      <p className="text-[10px] font-bold text-zinc-400 uppercase">Compet.</p>
                      <p className="text-base sm:text-lg font-black text-white mt-0.5">{remoteSummary.competitionsCount}</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Three Decision Options Section */}
          <div>
            <h3 className="text-xs font-bold text-zinc-400 uppercase tracking-widest mb-3 flex items-center gap-2">
              <CheckCircle2 className="w-3.5 h-3.5 text-zinc-400" />
              ¿Qué acción deseas realizar?
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* Option 1: Upload Local */}
              <div className="bg-zinc-900 border border-white/10 hover:border-blue-500/50 rounded-2xl p-5 flex flex-col justify-between transition-all group hover:bg-zinc-900/90 shadow-lg">
                <div>
                  <div className="w-12 h-12 rounded-2xl bg-blue-500/15 border border-blue-400/30 text-blue-400 flex items-center justify-center mb-4 group-hover:scale-105 transition-transform">
                    <CloudUpload className="w-6 h-6" />
                  </div>
                  <h4 className="text-base font-black text-white uppercase tracking-tight">
                    Subir Copia Local a Drive
                  </h4>
                  <p className="text-xs text-blue-400 font-bold mt-0.5 mb-2">
                    Sobrescribe Google Drive
                  </p>
                  <p className="text-xs text-zinc-400 leading-relaxed">
                    Toma los datos de este dispositivo y los sube a la nube. Ideal si has trabajado aquí y quieres que Drive tenga exactamente esta versión.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => onSelectAction('upload')}
                  disabled={isProcessing || isDev}
                  className={cn(
                    "mt-6 w-full py-3 px-4 rounded-xl font-black text-xs uppercase tracking-wider transition-all shadow-lg",
                    isDev
                      ? "bg-zinc-800 text-zinc-500 cursor-not-allowed border border-white/5"
                      : "bg-blue-600 hover:bg-blue-500 text-white cursor-pointer shadow-blue-900/30 active:scale-95 disabled:opacity-50"
                  )}
                >
                  {isDev ? 'Desactivado en Desarrollo' : (isProcessing ? 'Procesando...' : 'Subir a Drive')}
                </button>
              </div>

              {/* Option 2: Download Remote */}
              <div className="bg-zinc-900 border border-white/10 hover:border-sky-500/50 rounded-2xl p-5 flex flex-col justify-between transition-all group hover:bg-zinc-900/90 shadow-lg">
                <div>
                  <div className="w-12 h-12 rounded-2xl bg-sky-500/15 border border-sky-400/30 text-sky-400 flex items-center justify-center mb-4 group-hover:scale-105 transition-transform">
                    <CloudDownload className="w-6 h-6" />
                  </div>
                  <h4 className="text-base font-black text-white uppercase tracking-tight">
                    Descargar Copia de Drive
                  </h4>
                  <p className="text-xs text-sky-400 font-bold mt-0.5 mb-2">
                    Sobrescribe este dispositivo
                  </p>
                  <p className="text-xs text-zinc-400 leading-relaxed">
                    Descarga la copia de Google Drive y reemplaza por completo la base de datos de este dispositivo. Ideal si tienes datos más recientes en otro equipo.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => onSelectAction('download')}
                  disabled={isProcessing}
                  className="mt-6 w-full py-3 px-4 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-black text-xs uppercase tracking-wider transition-all cursor-pointer shadow-lg shadow-sky-900/30 active:scale-95 disabled:opacity-50"
                >
                  {isProcessing ? 'Procesando...' : 'Descargar de Drive'}
                </button>
              </div>

              {/* Option 3: Intelligent Merge */}
              <div className="bg-zinc-900 border border-amber-500/30 hover:border-amber-400 rounded-2xl p-5 flex flex-col justify-between transition-all group hover:bg-zinc-900/90 shadow-lg ring-1 ring-amber-500/20">
                <div>
                  <div className="w-12 h-12 rounded-2xl bg-amber-500/15 border border-amber-400/30 text-amber-300 flex items-center justify-center mb-4 group-hover:scale-105 transition-transform">
                    <GitMerge className="w-6 h-6" />
                  </div>
                  <h4 className="text-base font-black text-white uppercase tracking-tight">
                    Fusión Inteligente
                  </h4>
                  <p className="text-xs text-amber-400 font-bold mt-0.5 mb-2">
                    Combina ambas sin pérdidas
                  </p>
                  <p className="text-xs text-zinc-400 leading-relaxed">
                    Une partidos y competiciones de ambos lados. Unifica automáticamente jugadores que coincidan en <strong className="text-zinc-200">Nombre, Apellidos, Equipo y Temporada</strong> para no crear duplicados.{isDev ? ' (En modo desarrollo solo se aplica en local sin modificar Drive).' : ''}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => onSelectAction('merge')}
                  disabled={isProcessing}
                  className="mt-6 w-full py-3 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-black font-black text-xs uppercase tracking-wider transition-all cursor-pointer shadow-lg shadow-amber-950/30 active:scale-95 disabled:opacity-50"
                >
                  {isProcessing ? 'Procesando...' : (isDev ? 'Fusionar en Local (Dev)' : 'Fusionar Datos')}
                </button>
              </div>
            </div>
          </div>

          {/* Safety Guarantee Banner */}
          <div className="bg-zinc-900/60 border border-white/5 rounded-2xl p-4 flex items-center gap-3">
            <ShieldCheck className="w-6 h-6 text-emerald-400 shrink-0" />
            <div className="text-xs text-zinc-400 leading-relaxed">
              <span className="font-bold text-white">Copia de seguridad de seguridad garantizada:</span> Antes de realizar cualquier cambio o reemplazo, la app guardará automáticamente una copia de respaldo en este dispositivo para que puedas <strong className="text-zinc-300">Deshacer la sincronización</strong> en un solo clic si lo deseas.
            </div>
          </div>
        </div>
      </div>
    </AnimatePresence>
  );
};
