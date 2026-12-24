import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Cloud, Download, RotateCw, FileJson, Clock, CheckCircle, AlertCircle } from 'lucide-react';
import { listBackupFiles } from '../services/googleDriveService';

interface DriveFile {
  id: string;
  name: string;
  modifiedTime: string;
}

interface DriveBackupModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImport: (fileId: string) => Promise<void>;
  onDownload: (fileId: string, fileName: string) => Promise<void>;
  driveFolderName?: string;
}

export const DriveBackupModal: React.FC<DriveBackupModalProps> = ({
  isOpen,
  onClose,
  onImport,
  onDownload,
  driveFolderName
}) => {
  const [files, setFiles] = useState<DriveFile[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionInProgress, setActionInProgress] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      loadFiles();
    }
  }, [isOpen]);

  const loadFiles = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const driveFiles = await listBackupFiles(driveFolderName);
      // Sort: .json first, then .bak
      const sorted = driveFiles.sort((a, b) => {
        if (a.name.endsWith('.json') && b.name.endsWith('.bak')) return -1;
        if (a.name.endsWith('.bak') && b.name.endsWith('.json')) return 1;
        return new Date(b.modifiedTime).getTime() - new Date(a.modifiedTime).getTime();
      });
      setFiles(sorted);
    } catch (err: any) {
      if (err.message === 'BROWSER_LIMITATION') {
        setError('Limitación del navegador: abre la aplicación en una pestaña nueva para poder acceder a Google Drive.');
      } else if (err.message === 'TOKEN_EXPIRED') {
        setError('La sesión de Google Drive ha caducado. Vuelve a iniciar sesión.');
      } else {
        setError('Error al cargar archivos de Google Drive');
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleAction = async (fileId: string, fileName: string, action: 'import' | 'download') => {
    setActionInProgress(fileId + action);
    try {
      if (action === 'import') {
        await onImport(fileId);
      } else {
        await onDownload(fileId, fileName);
      }
    } finally {
      setActionInProgress(null);
    }
  };

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    return date.toLocaleString('es-ES', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/80 backdrop-blur-sm"
          />
          
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            className="relative w-full max-w-md bg-zinc-900 border border-white/10 rounded-2xl overflow-hidden shadow-2xl"
          >
            {/* Header */}
            <div className="p-4 border-b border-white/5 flex items-center justify-between bg-black/20">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-xl bg-blue-500/10 text-blue-400">
                  <Cloud className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-black text-white">Copias en Google Drive</h3>
                  <p className="text-[10px] text-zinc-500">Gestiona tus backups en la nube</p>
                </div>
              </div>
              <button
                onClick={onClose}
                className="p-2 hover:bg-white/5 rounded-full text-zinc-500 hover:text-white transition-all"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Content */}
            <div className="p-4">
              {isLoading ? (
                <div className="py-12 flex flex-col items-center justify-center gap-4">
                  <motion.div
                    animate={{ rotate: 360 }}
                    transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
                  >
                    <RotateCw className="w-8 h-8 text-blue-500" />
                  </motion.div>
                  <p className="text-[11px] font-bold text-zinc-500 uppercase tracking-widest">Buscando archivos...</p>
                </div>
              ) : error ? (
                <div className="py-8 px-4 rounded-xl bg-red-500/5 border border-red-500/20 flex flex-col items-center text-center gap-3">
                  <AlertCircle className="w-8 h-8 text-red-500" />
                  <p className="text-[11px] text-red-400 font-bold">{error}</p>
                  <button
                    onClick={loadFiles}
                    className="px-4 py-2 bg-red-500/10 hover:bg-red-500/20 text-red-400 text-[10px] font-black rounded-lg transition-all"
                  >
                    Reintentar
                  </button>
                </div>
              ) : files.length === 0 ? (
                <div className="py-12 flex flex-col items-center justify-center text-center gap-3">
                  <div className="p-4 rounded-full bg-zinc-800 text-zinc-600">
                    <Cloud className="w-8 h-8" />
                  </div>
                  <p className="text-xs text-zinc-500">No se han encontrado copias de seguridad en tu Drive.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {files.map((file) => (
                    <div
                      key={file.id}
                      className="group p-3 rounded-xl border border-white/5 bg-white/5 hover:bg-white/10 transition-all"
                    >
                      <div className="flex items-center justify-between mb-3">
                        <div className="flex items-center gap-3">
                          <div className={`p-2 rounded-lg ${file.name.endsWith('.bak') ? 'bg-amber-500/10 text-amber-500' : 'bg-emerald-500/10 text-emerald-500'}`}>
                            <FileJson className="w-4 h-4" />
                          </div>
                          <div>
                            <div className="text-[11px] font-black text-white flex items-center gap-2">
                              {file.name}
                              {file.name.endsWith('.bak') && (
                                <span className="px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-500 text-[8px] font-black uppercase">
                                  Backup
                                </span>
                              )}
                            </div>
                            <div className="text-[9px] text-zinc-500 flex items-center gap-1 mt-0.5">
                              <Clock className="w-3 h-3" />
                              {formatDate(file.modifiedTime)}
                            </div>
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <button
                          onClick={() => handleAction(file.id, file.name, 'import')}
                          disabled={!!actionInProgress}
                          className="flex items-center justify-center gap-2 py-2 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-500 text-[10px] font-black transition-all disabled:opacity-50"
                        >
                          {actionInProgress === file.id + 'import' ? (
                            <RotateCw className="w-3 h-3 animate-spin" />
                          ) : (
                            <RotateCw className="w-3 h-3" />
                          )}
                          Importar
                        </button>
                        <button
                          onClick={() => handleAction(file.id, file.name, 'download')}
                          disabled={!!actionInProgress}
                          className="flex items-center justify-center gap-2 py-2 rounded-lg bg-blue-500/10 hover:bg-blue-500/20 text-blue-400 text-[10px] font-black transition-all disabled:opacity-50"
                        >
                          {actionInProgress === file.id + 'download' ? (
                            <RotateCw className="w-3 h-3 animate-spin" />
                          ) : (
                            <Download className="w-3 h-3" />
                          )}
                          Descargar
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="p-4 bg-black/20 text-center">
              <p className="text-[9px] text-zinc-500 leading-relaxed">
                El archivo principal (.json) es la copia más reciente. El archivo .bak es la versión previa guardada por seguridad.
              </p>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
