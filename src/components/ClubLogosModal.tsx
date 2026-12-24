import React, { useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Shield, Upload, X, Check, Image as ImageIcon, Layers, Trash2 } from 'lucide-react';
import { Team, getCleanBaseName } from '../types';

interface ClubLogosModalProps {
  isOpen: boolean;
  onClose: () => void;
  teamName: string;
  currentLogo: string | null;
  onSelectLogo: (logoUrl: string) => void;
  onUploadFile: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onRemoveLogo?: () => void;
  onOpenCategoryShields?: () => void;
  allTeams: Team[];
}

export const ClubLogosModal: React.FC<ClubLogosModalProps> = ({
  isOpen,
  onClose,
  teamName,
  currentLogo,
  onSelectLogo,
  onUploadFile,
  onRemoveLogo,
  onOpenCategoryShields,
  allTeams = []
}) => {
  const cleanClubName = useMemo(() => {
    return getCleanBaseName(teamName).trim().toLowerCase();
  }, [teamName]);

  // Extract unique logos associated with the same club
  const sameClubLogos = useMemo(() => {
    const map = new Map<string, { logoUrl: string; teams: string[] }>();
    if (!cleanClubName) return [];

    allTeams.forEach(t => {
      if (!t.logoUrl || !t.logoUrl.trim()) return;
      const teamClub = getCleanBaseName(t.name).trim().toLowerCase();
      if (teamClub === cleanClubName || teamClub.includes(cleanClubName) || cleanClubName.includes(teamClub)) {
        if (!map.has(t.logoUrl)) {
          map.set(t.logoUrl, { logoUrl: t.logoUrl, teams: [t.name] });
        } else {
          const entry = map.get(t.logoUrl)!;
          if (!entry.teams.includes(t.name)) {
            entry.teams.push(t.name);
          }
        }
      }
    });

    return Array.from(map.values());
  }, [allTeams, cleanClubName]);

  // Extract other unique logos available across the entire database
  const otherLogos = useMemo(() => {
    const map = new Map<string, { logoUrl: string; teams: string[] }>();
    const sameClubSet = new Set(sameClubLogos.map(item => item.logoUrl));

    allTeams.forEach(t => {
      if (!t.logoUrl || !t.logoUrl.trim()) return;
      if (sameClubSet.has(t.logoUrl)) return;

      if (!map.has(t.logoUrl)) {
        map.set(t.logoUrl, { logoUrl: t.logoUrl, teams: [t.name] });
      } else {
        const entry = map.get(t.logoUrl)!;
        if (!entry.teams.includes(t.name)) {
          entry.teams.push(t.name);
        }
      }
    });

    return Array.from(map.values());
  }, [allTeams, sameClubLogos]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[800] flex items-center justify-center p-3 sm:p-4 bg-black/85 backdrop-blur-md animate-fadeIn">
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 10 }}
        className="bg-zinc-900 border border-white/10 rounded-3xl max-w-lg w-full max-h-[85vh] flex flex-col shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-white/10 flex items-center justify-between bg-zinc-950/70 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-amber-500/20 text-amber-400 border border-amber-500/30 flex items-center justify-center shrink-0">
              <Shield className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base sm:text-lg font-black text-white truncate">
                Escudos Disponibles
              </h3>
              <p className="text-xs text-zinc-400 font-bold truncate">
                {teamName ? getCleanBaseName(teamName) || teamName : 'Selección de escudo'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-zinc-400 hover:text-white rounded-xl bg-zinc-800/80 hover:bg-zinc-700 transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-5 flex-1 custom-scrollbar">
          {/* Grid de Acciones Principales: Subir, Categorías, Eliminar */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {/* Subir archivo */}
            <div className="p-3 bg-black/40 border border-white/10 rounded-2xl flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 flex items-center justify-center shrink-0">
                  <Upload className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-white truncate">Subir Escudo</p>
                  <p className="text-[10px] text-zinc-400 truncate">Desde tu dispositivo</p>
                </div>
              </div>
              <label className="px-3 py-1.5 bg-emerald-500 hover:bg-emerald-400 text-black text-xs font-black rounded-xl transition-all cursor-pointer shadow-md shadow-emerald-500/20 shrink-0">
                <span>Examinar</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/jpg,image/heic,image/heif,image/*"
                  className="hidden"
                  onChange={(e) => {
                    onUploadFile(e);
                    onClose();
                  }}
                />
              </label>
            </div>

            {/* Escudos por Categoría */}
            {onOpenCategoryShields && (
              <div className="p-3 bg-black/40 border border-white/10 rounded-2xl flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-xl bg-amber-500/15 text-amber-400 border border-amber-500/30 flex items-center justify-center shrink-0">
                    <Layers className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-white truncate">Por Categoría</p>
                    <p className="text-[10px] text-zinc-400 truncate">Sedes y escudos FCF</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onOpenCategoryShields();
                  }}
                  className="px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-black text-xs font-black rounded-xl transition-all cursor-pointer shadow-md shadow-amber-500/20 shrink-0"
                >
                  Ver
                </button>
              </div>
            )}

            {/* Eliminar Escudo Actual */}
            {currentLogo && onRemoveLogo && (
              <div className="p-3 bg-black/40 border border-red-500/20 rounded-2xl flex items-center justify-between gap-3 sm:col-span-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-xl bg-red-500/15 text-red-400 border border-red-500/30 flex items-center justify-center shrink-0">
                    <Trash2 className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-white truncate">Eliminar Escudo Actual</p>
                    <p className="text-[10px] text-zinc-400 truncate">Quitar la imagen asignada a este equipo</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onRemoveLogo();
                    onClose();
                  }}
                  className="px-3 py-1.5 bg-red-500/20 hover:bg-red-500/30 text-red-300 border border-red-500/40 text-xs font-black rounded-xl transition-all cursor-pointer shrink-0"
                >
                  Eliminar
                </button>
              </div>
            )}
          </div>

          {/* Same Club Shields */}
          {sameClubLogos.length > 0 && (
            <div className="space-y-2.5">
              <span className="text-[11px] font-black uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                <Shield className="w-3.5 h-3.5" />
                Escudos registrados de este Club ({sameClubLogos.length})
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {sameClubLogos.map((item, idx) => {
                  const isSelected = currentLogo === item.logoUrl;
                  return (
                    <button
                      key={`SAME_CLUB_LOGO_${idx}`}
                      type="button"
                      onClick={() => {
                        onSelectLogo(item.logoUrl);
                        onClose();
                      }}
                      className={`p-3 rounded-2xl border text-center flex flex-col items-center gap-2 transition-all relative group cursor-pointer ${
                        isSelected
                          ? 'bg-amber-500/20 border-amber-400 shadow-lg shadow-amber-500/20'
                          : 'bg-black/30 hover:bg-zinc-800 border-white/10 hover:border-amber-400/40'
                      }`}
                    >
                      <div className="w-16 h-16 rounded-xl bg-black/50 p-1 flex items-center justify-center overflow-hidden border border-white/5">
                        <img
                          src={item.logoUrl}
                          alt="Escudo"
                          className="w-full h-full object-contain"
                          referrerPolicy="no-referrer"
                        />
                      </div>
                      <p className="text-[10px] text-zinc-300 font-bold truncate max-w-full">
                        {item.teams[0] || 'Escudo'}
                      </p>
                      {isSelected ? (
                        <span className="text-[9px] font-black bg-amber-400 text-black px-2 py-0.5 rounded-full flex items-center gap-1">
                          <Check className="w-2.5 h-2.5 stroke-[3]" />
                          Asignado
                        </span>
                      ) : (
                        <span className="text-[9px] font-bold text-zinc-400 group-hover:text-white">
                          Elegir
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Other shields */}
          {otherLogos.length > 0 && (
            <div className="space-y-2.5 pt-2">
              <span className="text-[11px] font-black uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
                <ImageIcon className="w-3.5 h-3.5" />
                Otros escudos registrados ({otherLogos.length})
              </span>
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                {otherLogos.map((item, idx) => {
                  const isSelected = currentLogo === item.logoUrl;
                  return (
                    <button
                      key={`OTHER_LOGO_${idx}`}
                      type="button"
                      onClick={() => {
                        onSelectLogo(item.logoUrl);
                        onClose();
                      }}
                      className={`p-2 rounded-xl border text-center flex flex-col items-center gap-1.5 transition-all relative group cursor-pointer ${
                        isSelected
                          ? 'bg-amber-500/20 border-amber-400'
                          : 'bg-black/20 hover:bg-zinc-800 border-white/5 hover:border-white/20'
                      }`}
                    >
                      <div className="w-12 h-12 rounded-lg bg-black/40 p-1 flex items-center justify-center overflow-hidden">
                        <img
                          src={item.logoUrl}
                          alt="Escudo"
                          className="w-full h-full object-contain"
                          referrerPolicy="no-referrer"
                        />
                      </div>
                      <p className="text-[9px] text-zinc-400 truncate max-w-full">
                        {item.teams[0] || 'Escudo'}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {sameClubLogos.length === 0 && otherLogos.length === 0 && (
            <div className="p-6 border border-dashed border-white/10 rounded-2xl text-center space-y-2">
              <Shield className="w-8 h-8 text-zinc-600 mx-auto" />
              <p className="text-xs text-zinc-400">No hay escudos previos guardados en la aplicación.</p>
              <p className="text-[11px] text-zinc-500">Utiliza la opción de "Subir un nuevo escudo" para cargar el logo del equipo.</p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-white/10 bg-zinc-950/80 flex items-center justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 font-bold rounded-xl text-xs transition-colors"
          >
            Cerrar
          </button>
        </div>
      </motion.div>
    </div>
  );
};
