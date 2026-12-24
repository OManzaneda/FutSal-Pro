import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Check, Edit3, Shield, Tag, Plus } from 'lucide-react';
import { Team } from '../types';
import { formatFcfShieldUrl } from '../lib/fcfLookup';

export interface TeamAliasSelectorModalProps {
  isOpen: boolean;
  onClose: () => void;
  team: Team | null;
  onSelectName: (teamId: string, selectedName: string, updatedAliases?: string[]) => void;
}

export const TeamAliasSelectorModal: React.FC<TeamAliasSelectorModalProps> = ({
  isOpen,
  onClose,
  team,
  onSelectName,
}) => {
  const [customName, setCustomName] = useState('');
  const [showCustomInput, setShowCustomInput] = useState(false);

  if (!isOpen || !team) return null;

  const availableNames = Array.from(
    new Set([
      team.name,
      team.alias,
      ...(team.aliases || []),
    ].filter(Boolean) as string[])
  );

  const handleSelect = (name: string) => {
    const updated = Array.from(new Set([name, ...availableNames]));
    onSelectName(team.id, name, updated);
    onClose();
  };

  const handleAddCustom = () => {
    if (!customName.trim()) return;
    const trimmed = customName.trim();
    const updated = Array.from(new Set([trimmed, ...availableNames]));
    onSelectName(team.id, trimmed, updated);
    setCustomName('');
    setShowCustomInput(false);
    onClose();
  };

  const shieldUrl = formatFcfShieldUrl(team.logoUrl || team.name);

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[700] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-150">
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.95 }}
          className="bg-zinc-950 border border-white/10 rounded-3xl w-full max-w-md shadow-2xl overflow-hidden flex flex-col"
        >
          {/* Header */}
          <div className="flex items-center justify-between p-4 border-b border-white/10 bg-zinc-900/60">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 shrink-0">
                <Tag className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-black text-white leading-tight">
                  Selector de Nombre del Equipo
                </h3>
                <p className="text-xs text-zinc-400">
                  {availableNames.length} nombres/alias disponibles para este club
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-2 text-zinc-400 hover:text-white hover:bg-white/5 rounded-xl transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Team Preview Card */}
          <div className="p-4 bg-zinc-900/30 border-b border-white/5 flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-xl bg-black/50 border border-white/10 flex items-center justify-center p-1 shrink-0 overflow-hidden">
              {shieldUrl ? (
                <img src={shieldUrl} alt={team.name} className="w-full h-full object-contain" />
              ) : (
                <Shield className="w-6 h-6 text-emerald-400/70" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <span className="text-[10px] font-black uppercase text-emerald-400 tracking-wider">
                Nombre Activo
              </span>
              <p className="text-sm font-extrabold text-white truncate">
                {team.name}
              </p>
              <p className="text-[11px] text-zinc-400 truncate">
                {team.category ? `Categoría: ${team.category}` : ''} 
                {team.fcfClubId ? ` • FCF Club #${team.fcfClubId}` : ''}
              </p>
            </div>
          </div>

          {/* List of Known Names / Aliases */}
          <div className="p-4 space-y-2 max-h-[280px] overflow-y-auto">
            <span className="text-[11px] font-extrabold uppercase text-zinc-400 tracking-wider block mb-1">
              Elige el nombre oficial o abreviado:
            </span>

            {availableNames.map((nameOption) => {
              const isSelected = team.name === nameOption;
              return (
                <button
                  key={nameOption}
                  type="button"
                  onClick={() => handleSelect(nameOption)}
                  className={`w-full text-left p-3 rounded-2xl border transition-all flex items-center justify-between gap-3 cursor-pointer ${
                    isSelected
                      ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300 shadow-sm'
                      : 'bg-zinc-900/60 hover:bg-zinc-900 border-white/5 hover:border-white/15 text-zinc-200'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className={`w-3 h-3 rounded-full border shrink-0 ${
                      isSelected ? 'border-emerald-400 bg-emerald-400' : 'border-zinc-600'
                    }`} />
                    <span className="text-xs sm:text-sm font-bold truncate">
                      {nameOption}
                    </span>
                  </div>
                  {isSelected && (
                    <span className="px-2 py-0.5 rounded-md bg-emerald-500/20 text-emerald-400 text-[10px] font-black shrink-0">
                      Actual
                    </span>
                  )}
                </button>
              );
            })}

            {/* Custom Name Section */}
            {!showCustomInput ? (
              <button
                type="button"
                onClick={() => setShowCustomInput(true)}
                className="w-full mt-2 py-2.5 px-3 rounded-2xl border border-dashed border-white/15 hover:border-emerald-500/40 hover:bg-emerald-500/5 text-zinc-400 hover:text-emerald-300 text-xs font-bold transition-all flex items-center justify-center gap-2"
              >
                <Plus className="w-4 h-4" />
                <span>Añadir otro nombre personalizado</span>
              </button>
            ) : (
              <div className="mt-3 p-3 bg-zinc-900/80 rounded-2xl border border-white/10 space-y-2">
                <label className="text-[10px] font-black uppercase text-zinc-400">
                  Escribe el nuevo nombre para este equipo:
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={customName}
                    onChange={(e) => setCustomName(e.target.value)}
                    placeholder="Ej: EFS RIPOLL A"
                    className="flex-1 bg-black/60 border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                    autoFocus
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleAddCustom();
                    }}
                  />
                  <button
                    type="button"
                    onClick={handleAddCustom}
                    disabled={!customName.trim()}
                    className="px-3 py-2 bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-black font-black text-xs rounded-xl transition-all"
                  >
                    Guardar
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="p-3 border-t border-white/10 bg-zinc-900/50 flex justify-end">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-white font-bold text-xs rounded-xl transition-all"
            >
              Cerrar
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
