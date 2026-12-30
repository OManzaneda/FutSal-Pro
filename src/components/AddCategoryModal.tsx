import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Trophy, X, Check, Plus, Tag } from 'lucide-react';
import { DEFAULT_TEAM_CATEGORIES, Team, getCleanBaseName } from '../types';
import { cn } from '../lib/utils';

interface AddCategoryModalProps {
  team: Team | null;
  modalSelectedCategory: string;
  setModalSelectedCategory: (cat: string) => void;
  modalIsCustomCategory: boolean;
  setModalIsCustomCategory: (isCustom: boolean) => void;
  modalCustomCategoryInput: string;
  setModalCustomCategoryInput: (val: string) => void;
  modalSelectedLetter: string;
  setModalSelectedLetter: (letter: string) => void;
  modalSelectedSeason: string;
  setModalSelectedSeason: (season: string) => void;
  onClose: () => void;
  onConfirm: () => void;
}

export const AddCategoryModal: React.FC<AddCategoryModalProps> = ({
  team,
  modalSelectedCategory,
  setModalSelectedCategory,
  modalIsCustomCategory,
  setModalIsCustomCategory,
  modalCustomCategoryInput,
  setModalCustomCategoryInput,
  modalSelectedLetter,
  setModalSelectedLetter,
  modalSelectedSeason,
  setModalSelectedSeason,
  onClose,
  onConfirm,
}) => {
  return (
    <AnimatePresence>
      {team && (
        <div className="fixed inset-0 z-[250] flex items-center justify-center p-4 bg-black/90 backdrop-blur-md">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="bg-zinc-900 border border-white/10 rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-2xl space-y-6"
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center">
                  <Trophy className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-lg font-black text-white">Añadir Categoría</h2>
                  <p className="text-xs text-zinc-400 font-bold">{getCleanBaseName(team.name)}</p>
                </div>
              </div>
              <button
                onClick={onClose}
                className="p-1.5 text-zinc-400 hover:text-white rounded-lg bg-zinc-800 hover:bg-zinc-700 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4">
              <label className="text-xs font-bold text-zinc-400 uppercase tracking-wider block">
                Selecciona una categoría para crear el equipo:
              </label>

              <div className="grid grid-cols-2 gap-2 max-h-48 overflow-y-auto pr-1 custom-scrollbar">
                {DEFAULT_TEAM_CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => {
                      setModalSelectedCategory(cat);
                      setModalIsCustomCategory(false);
                    }}
                    className={cn(
                      "px-3 py-2.5 rounded-xl text-xs font-bold transition-all text-left flex items-center justify-between border",
                      !modalIsCustomCategory && modalSelectedCategory === cat
                        ? "bg-emerald-500 text-black border-emerald-400 shadow-md shadow-emerald-500/20 font-black"
                        : "bg-black/40 text-zinc-300 hover:text-white border-white/5 hover:bg-zinc-800"
                    )}
                  >
                    <span>{cat}</span>
                    {!modalIsCustomCategory && modalSelectedCategory === cat && (
                      <Check className="w-4 h-4 text-black shrink-0" />
                    )}
                  </button>
                ))}
              </div>

              {/* Custom Category Input */}
              <div className="pt-2 border-t border-white/5">
                <button
                  type="button"
                  onClick={() => setModalIsCustomCategory(!modalIsCustomCategory)}
                  className="text-xs font-bold text-emerald-400 hover:text-emerald-300 flex items-center gap-1.5 mb-2"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{modalIsCustomCategory ? 'Elegir de la lista' : 'Escribir otra categoría personalizada'}</span>
                </button>

                {modalIsCustomCategory && (
                  <input
                    type="text"
                    value={modalCustomCategoryInput}
                    onChange={(e) => setModalCustomCategoryInput(e.target.value)}
                    placeholder="Ej. Juvenil B, Veteranos, Sub-21..."
                    className="w-full bg-black/40 border border-white/10 rounded-xl p-3 text-sm text-white font-bold focus:border-emerald-500 outline-none"
                  />
                )}
              </div>

              {/* Sub-team / Letter selector (A, B, C...) */}
              <div className="pt-2 border-t border-white/5 space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-zinc-400 uppercase flex items-center gap-1.5">
                    <Tag className="w-3.5 h-3.5 text-amber-400" />
                    Equipo / Letra (Ej: A, B...)
                  </label>
                  {modalSelectedLetter && (
                    <span className="text-amber-400 font-black text-xs">Equipo {modalSelectedLetter}</span>
                  )}
                </div>
                <div className="flex items-center gap-1.5">
                  {['', 'A', 'B', 'C', 'D'].map((lettr) => (
                    <button
                      key={`ADD_MODAL_LETTER_${lettr || 'NONE'}`}
                      type="button"
                      onClick={() => setModalSelectedLetter(lettr)}
                      className={cn(
                        "flex-1 py-2 rounded-xl text-xs font-black transition-all border",
                        modalSelectedLetter.toUpperCase() === lettr
                          ? "bg-amber-500 text-black border-amber-400 shadow-md shadow-amber-500/20"
                          : "bg-black/40 text-zinc-400 border-white/10 hover:border-white/20 hover:text-white"
                      )}
                    >
                      {lettr || 'Sin'}
                    </button>
                  ))}
                </div>
              </div>

              {/* Temporada selector */}
              <div className="pt-2 border-t border-white/5 space-y-1.5">
                <label className="text-xs font-bold text-amber-300 uppercase block">
                  Temporada
                </label>
                <select
                  value={modalSelectedSeason}
                  onChange={(e) => setModalSelectedSeason(e.target.value)}
                  className="w-full bg-black/50 border border-white/10 rounded-xl px-3 py-2 text-white font-bold outline-none focus:border-blue-500 text-xs cursor-pointer"
                >
                  <option value="2026-2027" className="bg-zinc-900">Temporada 26-27</option>
                  <option value="2025-2026" className="bg-zinc-900">Temporada 25-26</option>
                  <option value="2024-2025" className="bg-zinc-900">Temporada 24-25</option>
                  <option value="2023-2024" className="bg-zinc-900">Temporada 23-24</option>
                  <option value="2022-2023" className="bg-zinc-900">Temporada 22-23</option>
                </select>
              </div>
            </div>

            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 bg-zinc-800 hover:bg-zinc-700 text-white font-bold py-3 rounded-xl transition-all text-xs"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={onConfirm}
                className="flex-1 bg-emerald-500 hover:bg-emerald-400 text-black font-black py-3 rounded-xl transition-all shadow-lg shadow-emerald-500/20 text-xs"
              >
                Añadir Categoría
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
