import React, { useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  X, 
  Info, 
  Calendar, 
  User, 
  Code, 
  Sparkles, 
  ShieldCheck, 
  Trophy, 
  Activity, 
  Clock, 
  FileText, 
  Smartphone, 
  Heart,
  CheckCircle2,
  Zap,
  ChevronDown,
  History
} from 'lucide-react';
import { useTranslation } from '../translations';
import { AnimatedFutSalAppLogo } from './AnimatedFutSalAppLogo';
import { APP_VERSION_TAG, APP_RELEASE_DATE, APP_CHANGELOG } from '../version';

interface AboutModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AboutModal: React.FC<AboutModalProps> = ({ isOpen, onClose }) => {
  const { t } = useTranslation();
  const [showOlderVersions, setShowOlderVersions] = React.useState(false);

  // Close on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/80 backdrop-blur-sm transition-opacity"
          />

          {/* Modal Card */}
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 15 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 15 }}
            transition={{ type: 'spring', damping: 25, stiffness: 300 }}
            className="relative w-full max-w-xl bg-zinc-950 border border-white/10 rounded-2xl sm:rounded-3xl shadow-2xl overflow-hidden z-10 my-auto flex flex-col max-h-[90vh]"
          >
            {/* Top Accent Line */}
            <div className="h-1.5 w-full bg-gradient-to-r from-emerald-500 via-teal-400 to-cyan-500" />

            {/* Header */}
            <div className="flex items-center justify-between px-5 sm:px-6 pt-5 pb-3 border-b border-white/5 shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
                  <Info className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-black text-white leading-tight">
                    {t('aboutApp')}
                  </h3>
                  <p className="text-[11px] text-zinc-400 font-medium">
                    {t('appInfo' as any) || 'Información de la versión y desarrollo'}
                  </p>
                </div>
              </div>

              <button
                onClick={onClose}
                className="p-2 rounded-xl text-zinc-400 hover:text-white bg-zinc-900/80 hover:bg-zinc-800 border border-white/5 transition-all"
                title={t('close')}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Scrollable Content */}
            <div className="px-5 sm:px-6 py-4 space-y-5 overflow-y-auto custom-scrollbar">
              
              {/* App Identity Hero */}
              <div className="bg-gradient-to-b from-zinc-900/90 to-zinc-900/40 border border-white/5 rounded-2xl p-4 sm:p-5 text-center relative overflow-hidden">
                <div className="absolute top-0 right-0 w-32 h-32 bg-emerald-500/5 rounded-full blur-2xl pointer-events-none" />
                <div className="absolute bottom-0 left-0 w-32 h-32 bg-cyan-500/5 rounded-full blur-2xl pointer-events-none" />

                {/* Animated Logo with Orbiting Ball & Saved Sample Inspection */}
                <div className="flex justify-center mb-3">
                  <AnimatedFutSalAppLogo 
                    size="lg" 
                    showTagline={true} 
                    interactive={true} 
                    showSampleToggle={true} 
                  />
                </div>
                <p className="text-xs text-zinc-400 max-w-md mx-auto mt-1 leading-relaxed">
                  {t('appDescriptionText')}
                </p>

                {/* Key Version & Date Badges */}
                <div className="flex flex-wrap items-center justify-center gap-2 mt-4">
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs font-mono font-bold">
                    <Zap className="w-3 h-3" />
                    <span>{APP_VERSION_TAG}</span>
                  </div>

                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-zinc-800/80 border border-white/10 text-zinc-300 text-xs font-semibold">
                    <Calendar className="w-3 h-3 text-cyan-400" />
                    <span>{APP_RELEASE_DATE}</span>
                  </div>

                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-zinc-800/80 border border-white/10 text-zinc-300 text-xs font-semibold">
                    <Smartphone className="w-3 h-3 text-emerald-400" />
                    <span>PWA Offline</span>
                  </div>
                </div>
              </div>

              {/* Release Notes / Changelog Section */}
              {APP_CHANGELOG.length > 0 && (
                <div className="bg-zinc-900/60 border border-white/10 rounded-2xl p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <History className="w-4 h-4 text-emerald-400 shrink-0" />
                      <h4 className="text-xs font-black uppercase tracking-wider text-white">
                        Novedades de la versión
                      </h4>
                    </div>
                    {APP_CHANGELOG.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setShowOlderVersions((prev) => !prev)}
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-zinc-400 hover:text-emerald-300 transition-colors cursor-pointer"
                      >
                        <span>{showOlderVersions ? 'Ocultar anteriores' : `Ver anteriores (${APP_CHANGELOG.length - 1})`}</span>
                        <ChevronDown className={`w-3.5 h-3.5 transition-transform ${showOlderVersions ? 'rotate-180' : ''}`} />
                      </button>
                    )}
                  </div>

                  <div className="space-y-2.5">
                    {(showOlderVersions ? APP_CHANGELOG : APP_CHANGELOG.slice(0, 1)).map((entry, idx) => (
                      <div
                        key={entry.version}
                        className={`rounded-xl border p-3 ${
                          idx === 0
                            ? 'bg-emerald-500/5 border-emerald-500/20'
                            : 'bg-black/25 border-white/5'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 flex-wrap mb-1.5">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs font-black text-emerald-400">
                              v{entry.version}
                            </span>
                            <span
                              className={`px-1.5 py-0.5 rounded text-[9px] font-black uppercase tracking-wider border ${
                                entry.type === 'feature'
                                  ? 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30'
                                  : 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                              }`}
                            >
                              {entry.type === 'feature' ? 'Nueva función' : 'Corrección'}
                            </span>
                            <span className="text-xs font-bold text-white">
                              {entry.title}
                            </span>
                          </div>
                          <span className="text-[10px] font-medium text-zinc-500">
                            {entry.date}
                          </span>
                        </div>
                        <ul className="space-y-1">
                          {entry.changes.map((line, lineIdx) => (
                            <li key={lineIdx} className="flex items-start gap-2 text-[11px] text-zinc-300 leading-relaxed">
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                              <span>{line}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Creator & Author Section */}
              <div className="bg-zinc-900/60 border border-emerald-500/20 rounded-2xl p-4 relative overflow-hidden">
                <div className="flex items-start sm:items-center gap-3.5">
                  <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-emerald-400 to-teal-600 text-black font-black font-mono text-base flex items-center justify-center shadow-lg shadow-emerald-500/20 shrink-0 border-2 border-zinc-950 ring-2 ring-emerald-400/40">
                    OM
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4 className="text-base font-black text-white">Oscar MT</h4>
                      <span className="px-2 py-0.5 rounded-md bg-emerald-500/20 border border-emerald-500/30 text-emerald-300 text-[10px] font-bold uppercase tracking-wider">
                        {t('developer')}
                      </span>
                    </div>
                    <p className="text-xs text-zinc-400 mt-0.5">
                      Dirección de Proyecto, Diseño Táctico y Desarrollo de Software
                    </p>
                  </div>
                </div>

                <div className="mt-3 pt-3 border-t border-white/5 flex items-center gap-2 text-zinc-400 text-xs italic">
                  <Heart className="w-3.5 h-3.5 text-rose-500 shrink-0 fill-rose-500" />
                  <span>{t('builtWithPassion')}</span>
                </div>
              </div>

              {/* Highlights & Modules */}
              <div className="space-y-2">
                <p className="text-[11px] font-black uppercase tracking-wider text-zinc-400 px-1 flex items-center gap-1.5">
                  <Sparkles className="w-3 h-3 text-amber-400" />
                  {t('appPurpose')}
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div className="p-3 rounded-xl bg-zinc-900/40 border border-white/5 flex items-start gap-2.5">
                    <Clock className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    <div>
                      <h5 className="text-xs font-bold text-white leading-tight">Pizarra y Minutaje en Vivo</h5>
                      <p className="text-[11px] text-zinc-400 mt-0.5 leading-relaxed">
                        Control de quintetos, cronómetro activo por jugador y rotaciones tácticas rápidas.
                      </p>
                    </div>
                  </div>

                  <div className="p-3 rounded-xl bg-zinc-900/40 border border-white/5 flex items-start gap-2.5">
                    <Activity className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
                    <div>
                      <h5 className="text-xs font-bold text-white leading-tight">Registro de Eventos</h5>
                      <p className="text-[11px] text-zinc-400 mt-0.5 leading-relaxed">
                        Goles, asistencias, faltas acumulables, tarjetas, tiempos muertos y prórroga/penaltis.
                      </p>
                    </div>
                  </div>

                  <div className="p-3 rounded-xl bg-zinc-900/40 border border-white/5 flex items-start gap-2.5">
                    <Trophy className="w-4 h-4 text-yellow-400 shrink-0 mt-0.5" />
                    <div>
                      <h5 className="text-xs font-bold text-white leading-tight">Estadísticas y Zamora</h5>
                      <p className="text-[11px] text-zinc-400 mt-0.5 leading-relaxed">
                        Métricas de rendimiento, porterías a cero, goles encajados y líderes destacados.
                      </p>
                    </div>
                  </div>

                  <div className="p-3 rounded-xl bg-zinc-900/40 border border-white/5 flex items-start gap-2.5">
                    <FileText className="w-4 h-4 text-purple-400 shrink-0 mt-0.5" />
                    <div>
                      <h5 className="text-xs font-bold text-white leading-tight">Informes y Backups</h5>
                      <p className="text-[11px] text-zinc-400 mt-0.5 leading-relaxed">
                        Exportación a PDF/CSV y copias de seguridad locales para total tranquilidad.
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Technical Stack Tags */}
              <div className="bg-black/30 border border-white/5 rounded-xl p-3">
                <div className="flex items-center gap-2 mb-2">
                  <Code className="w-3.5 h-3.5 text-zinc-400" />
                  <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">
                    Tecnología y Arquitectura
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {['React 18', 'TypeScript', 'Tailwind CSS', 'IndexedDB', 'PWA Offline', 'Vite', 'Motion'].map((tech) => (
                    <span
                      key={tech}
                      className="px-2 py-0.5 rounded-md bg-zinc-900 border border-white/10 text-[10px] font-mono text-zinc-300"
                    >
                      {tech}
                    </span>
                  ))}
                </div>
              </div>

            </div>

            {/* Footer */}
            <div className="px-5 sm:px-6 py-3.5 bg-zinc-900/80 border-t border-white/5 flex items-center justify-between gap-3 shrink-0">
              <span className="text-[11px] text-zinc-500 font-medium">
                © 2026 Oscar MT. Todos los derechos reservados.
              </span>

              <button
                onClick={onClose}
                className="px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-black font-black text-xs rounded-xl shadow-lg shadow-emerald-500/20 transition-all active:scale-95"
              >
                {t('close')}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
