import React, { useState, useEffect } from 'react';
import { X, Copy, Check, Shield, Hash, Key, Layers, Building2, HelpCircle, Save, RotateCcw } from 'lucide-react';

export interface TeamIdsModalProps {
  isOpen: boolean;
  onClose: () => void;
  teamName: string;
  category?: string;
  teamId?: string;
  fcfClubId: string;
  fcfClubCode?: string;
  fcfTeamId: string;
  fcfGroupId: string;
  fcfCompetitionId?: string;
  season?: string;
  onSave?: (updatedIds: {
    fcfClubId: string;
    fcfClubCode: string;
    fcfTeamId: string;
    fcfGroupId: string;
  }) => void;
}

export const TeamIdsModal: React.FC<TeamIdsModalProps> = ({
  isOpen,
  onClose,
  teamName,
  category,
  teamId,
  fcfClubId,
  fcfClubCode,
  fcfTeamId,
  fcfGroupId,
  fcfCompetitionId,
  season,
  onSave,
}) => {
  const [localClubId, setLocalClubId] = useState(fcfClubId || fcfClubCode || '');
  const [localTeamFcfId, setLocalTeamFcfId] = useState(fcfTeamId || '');
  const [localGroupId, setLocalGroupId] = useState(fcfGroupId || '');
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [isSavedRecently, setIsSavedRecently] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setLocalClubId(fcfClubId || fcfClubCode || '');
      setLocalTeamFcfId(fcfTeamId || '');
      setLocalGroupId(fcfGroupId || '');
      setIsSavedRecently(false);
      setCopiedField(null);
    }
  }, [isOpen, fcfClubId, fcfClubCode, fcfTeamId, fcfGroupId]);

  if (!isOpen) return null;

  const handleCopy = (text: string | undefined, label: string) => {
    if (!text) return;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(text);
      } else {
        const textArea = document.createElement('textarea');
        textArea.value = text;
        textArea.style.position = 'fixed';
        textArea.style.left = '-999999px';
        textArea.style.top = '-999999px';
        document.body.appendChild(textArea);
        textArea.focus();
        textArea.select();
        document.execCommand('copy');
        textArea.remove();
      }
      setCopiedField(label);
      setTimeout(() => setCopiedField(null), 2000);
    } catch (err) {
      console.error('Error copying text:', err);
    }
  };

  const handleSaveAndClose = () => {
    if (onSave) {
      onSave({
        fcfClubId: localClubId.trim(),
        fcfClubCode: localClubId.trim(),
        fcfTeamId: localTeamFcfId.trim(),
        fcfGroupId: localGroupId.trim(),
      });
    }
    setIsSavedRecently(true);
    setTimeout(() => {
      onClose();
    }, 300);
  };

  const handleClearAll = () => {
    setLocalClubId('');
    setLocalTeamFcfId('');
    setLocalGroupId('');
  };

  return (
    <div className="fixed inset-0 z-[900] bg-black/85 backdrop-blur-md flex flex-col p-3 sm:p-6 overflow-y-auto animate-fadeIn">
      <div className="max-w-2xl w-full mx-auto bg-zinc-900 border border-white/10 rounded-3xl shadow-2xl overflow-hidden flex flex-col my-auto max-h-[92vh]">
        {/* Modal Header */}
        <div className="p-4 sm:p-5 bg-gradient-to-r from-zinc-900 via-zinc-800 to-zinc-900 border-b border-white/10 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400 shrink-0 shadow-inner">
              <Key className="w-5 h-5 sm:w-6 sm:h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 font-black text-[10px] uppercase border border-amber-500/30">
                  Identificadores del Equipo
                </span>
                {category && (
                  <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-black text-[10px] uppercase border border-emerald-500/30">
                    {category}
                  </span>
                )}
                {season && (
                  <span className="px-2 py-0.5 rounded bg-blue-500/20 text-blue-300 font-bold text-[10px] uppercase border border-blue-500/30">
                    {season}
                  </span>
                )}
              </div>
              <h2 className="text-base sm:text-xl font-black text-white leading-snug line-clamp-1 break-words mt-0.5">
                {teamName || 'Equipo'}
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 sm:p-2.5 rounded-2xl bg-zinc-800 hover:bg-zinc-700 text-zinc-400 hover:text-white transition-all border border-white/10 shrink-0 cursor-pointer"
            title="Cerrar modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Content */}
        <div className="p-4 sm:p-6 space-y-4 overflow-y-auto custom-scrollbar flex-1">
          {/* Info Banner */}
          <div className="bg-zinc-950/60 border border-white/5 rounded-2xl p-3 flex items-start gap-3">
            <HelpCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <p className="text-xs text-zinc-400 leading-relaxed">
              Consulta o modifica los identificadores federativos de la <strong className="text-zinc-200">FCF</strong> y el identificador interno del sistema. Los cambios se aplicarán a la ficha del equipo.
            </p>
          </div>

          {/* Grid de Identificadores */}
          <div className="space-y-3.5">
            {/* 1. ID Local Interno */}
            <div className="bg-zinc-950/80 border border-emerald-500/30 rounded-2xl p-3.5 space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Hash className="w-4 h-4 text-emerald-400" />
                  <span className="text-xs font-black uppercase text-zinc-300 tracking-wider">
                    ID Local del Sistema
                  </span>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                    Sistema
                  </span>
                </div>
                {teamId && (
                  <button
                    type="button"
                    onClick={() => handleCopy(teamId, 'localId')}
                    className="px-2.5 py-1 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
                  >
                    {copiedField === 'localId' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedField === 'localId' ? '¡Copiado!' : 'Copiar'}</span>
                  </button>
                )}
              </div>
              <div className="bg-zinc-900 border border-white/5 rounded-xl p-2.5 text-xs sm:text-sm font-mono font-bold text-emerald-300 break-all select-all">
                {teamId || 'Se asignará automáticamente al guardar'}
              </div>
              <p className="text-[11px] text-zinc-500">
                Identificador único del equipo en la base de datos de la aplicación.
              </p>
            </div>

            {/* 2. ID Club FCF */}
            <div className="bg-zinc-950/80 border border-amber-500/30 rounded-2xl p-3.5 space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Building2 className="w-4 h-4 text-amber-400" />
                  <span className="text-xs font-black uppercase text-zinc-300 tracking-wider">
                    ID / Código Club FCF
                  </span>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                    localClubId.trim()
                      ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                      : 'bg-zinc-800 text-zinc-500 border-white/5'
                  }`}>
                    {localClubId.trim() ? 'Configurado' : 'Sin asignar'}
                  </span>
                </div>
                {localClubId.trim() && (
                  <button
                    type="button"
                    onClick={() => handleCopy(localClubId.trim(), 'clubId')}
                    className="px-2.5 py-1 bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border border-amber-500/30 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
                  >
                    {copiedField === 'clubId' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedField === 'clubId' ? '¡Copiado!' : 'Copiar'}</span>
                  </button>
                )}
              </div>
              <div className="relative">
                <input
                  type="text"
                  value={localClubId}
                  onChange={(e) => setLocalClubId(e.target.value)}
                  placeholder="Ej: 15788"
                  className="w-full bg-zinc-900 border border-white/10 rounded-xl px-3 py-2 text-sm font-mono font-bold text-amber-300 outline-none focus:border-amber-500 transition-colors"
                />
              </div>
              <p className="text-[11px] text-zinc-500">
                Código del club en la Federació Catalana de Futbol. Permite consultar el directorio y calendarios oficiales.
              </p>
            </div>

            {/* 3. ID Equipo FCF */}
            <div className="bg-zinc-950/80 border border-blue-500/30 rounded-2xl p-3.5 space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Shield className="w-4 h-4 text-blue-400" />
                  <span className="text-xs font-black uppercase text-zinc-300 tracking-wider">
                    ID Equipo FCF (codequipo)
                  </span>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                    localTeamFcfId.trim()
                      ? 'bg-blue-500/15 text-blue-300 border-blue-500/30'
                      : 'bg-zinc-800 text-zinc-500 border-white/5'
                  }`}>
                    {localTeamFcfId.trim() ? 'Configurado' : 'Sin asignar'}
                  </span>
                </div>
                {localTeamFcfId.trim() && (
                  <button
                    type="button"
                    onClick={() => handleCopy(localTeamFcfId.trim(), 'teamFcfId')}
                    className="px-2.5 py-1 bg-blue-500/10 hover:bg-blue-500/20 text-blue-300 border border-blue-500/30 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
                  >
                    {copiedField === 'teamFcfId' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedField === 'teamFcfId' ? '¡Copiado!' : 'Copiar'}</span>
                  </button>
                )}
              </div>
              <div className="relative">
                <input
                  type="text"
                  value={localTeamFcfId}
                  onChange={(e) => setLocalTeamFcfId(e.target.value)}
                  placeholder="Ej: 1002345"
                  className="w-full bg-zinc-900 border border-white/10 rounded-xl px-3 py-2 text-sm font-mono font-bold text-blue-300 outline-none focus:border-blue-500 transition-colors"
                />
              </div>
              <p className="text-[11px] text-zinc-500">
                Identificador federativo único del equipo en la FCF. Usado para sincronización de plantillas y actas digitales.
              </p>
            </div>

            {/* 4. ID Grupo FCF */}
            <div className="bg-zinc-950/80 border border-purple-500/30 rounded-2xl p-3.5 space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Layers className="w-4 h-4 text-purple-400" />
                  <span className="text-xs font-black uppercase text-zinc-300 tracking-wider">
                    ID Grupo FCF (grupId)
                  </span>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                    localGroupId.trim()
                      ? 'bg-purple-500/15 text-purple-300 border-purple-500/30'
                      : 'bg-zinc-800 text-zinc-500 border-white/5'
                  }`}>
                    {localGroupId.trim() ? 'Configurado' : 'Sin asignar'}
                  </span>
                </div>
                {localGroupId.trim() && (
                  <button
                    type="button"
                    onClick={() => handleCopy(localGroupId.trim(), 'groupId')}
                    className="px-2.5 py-1 bg-purple-500/10 hover:bg-purple-500/20 text-purple-300 border border-purple-500/30 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
                  >
                    {copiedField === 'groupId' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedField === 'groupId' ? '¡Copiado!' : 'Copiar'}</span>
                  </button>
                )}
              </div>
              <div className="relative">
                <input
                  type="text"
                  value={localGroupId}
                  onChange={(e) => setLocalGroupId(e.target.value)}
                  placeholder="Ej: 3456"
                  className="w-full bg-zinc-900 border border-white/10 rounded-xl px-3 py-2 text-sm font-mono font-bold text-purple-300 outline-none focus:border-purple-500 transition-colors"
                />
              </div>
              <p className="text-[11px] text-zinc-500">
                Identificador del grupo o liga federativa de la competición en la que participa este equipo.
              </p>
            </div>

            {/* 5. ID Competición FCF (si existe) */}
            {fcfCompetitionId && (
              <div className="bg-zinc-950/80 border border-white/10 rounded-2xl p-3.5 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Hash className="w-4 h-4 text-zinc-400" />
                    <span className="text-xs font-black uppercase text-zinc-300 tracking-wider">
                      ID Competición FCF
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy(fcfCompetitionId, 'compId')}
                    className="px-2.5 py-1 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 border border-white/10 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
                  >
                    {copiedField === 'compId' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedField === 'compId' ? '¡Copiado!' : 'Copiar'}</span>
                  </button>
                </div>
                <div className="bg-zinc-900 border border-white/5 rounded-xl p-2.5 text-xs sm:text-sm font-mono font-bold text-zinc-300 break-all select-all">
                  {fcfCompetitionId}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Modal Footer */}
        <div className="p-4 bg-zinc-900/90 border-t border-white/10 flex items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            onClick={handleClearAll}
            className="px-3 py-2 bg-zinc-800/80 hover:bg-zinc-800 text-zinc-400 hover:text-rose-400 border border-white/10 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer active:scale-95"
            title="Borrar valores de IDs federativos"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Limpiar IDs</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded-xl text-xs font-bold transition-all border border-white/10 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={handleSaveAndClose}
              className="px-5 py-2 bg-amber-500 hover:bg-amber-400 text-black font-black text-xs rounded-xl shadow-lg shadow-amber-500/20 active:scale-95 transition-all flex items-center gap-1.5 cursor-pointer"
            >
              {isSavedRecently ? (
                <>
                  <Check className="w-4 h-4 stroke-[3]" />
                  <span>¡Guardado!</span>
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  <span>Aplicar IDs</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
