import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Shield,
  Key,
  X,
  Building2,
  Tag,
  Trophy,
  Shirt,
  Edit2,
  Check,
  Users,
  MapPin,
  Plus,
  Trash2,
  ExternalLink,
  Sparkles,
  Camera
} from 'lucide-react';
import { Team, ClubProfile, TechnicalMember, DEFAULT_TEAM_CATEGORIES } from '../types';
import { KitIcon } from './KitIcon';
import { fetchLiveFCFClub } from '../lib/fcfLookup';
import { mergeIncomingAndExistingKits, mapFcfKitPattern } from '../lib/kitUtils';
import { seasonYearToFcfTemporadaId } from '../lib/seasonUtils';
import { mergeTechnicalStaffPreservingPhotos } from '../lib/teamDeduplication';
import { cn } from '../lib/utils';

interface ActiveKitColorEditState {
  kitIdx: number;
  type: 'shirt' | 'shorts' | 'socks';
  activeColorKey?: string;
}

interface TeamFormModalProps {
  isOpen: boolean;
  isEditingTeam: string | null;
  onClose: () => void;
  handleAddTeam: (e: React.FormEvent) => void;
  teams: Team[];
  clubProfile: ClubProfile;
  newTeamName: string;
  setNewTeamName: (val: string) => void;
  newTeamAlias: string;
  setNewTeamAlias: (val: string) => void;
  newTeamDivision: string;
  setNewTeamDivision: (val: string) => void;
  newTeamSeason: string;
  setNewTeamSeason: (val: string) => void;
  newTeamCategory: string;
  setNewTeamCategory: (val: string) => void;
  newTeamLetter: string;
  setNewTeamLetter: (val: string) => void;
  newTeamAvatarDisplayMode: 'firstName' | 'firstSurname' | 'fullName' | 'alias';
  setNewTeamAvatarDisplayMode: (val: 'firstName' | 'firstSurname' | 'fullName' | 'alias') => void;
  newTeamFcfClubId: string;
  setNewTeamFcfClubId: (val: string) => void;
  newTeamFcfClubCode: string;
  setNewTeamFcfClubCode: (val: string) => void;
  newTeamFcfTeamId: string;
  setNewTeamFcfTeamId: (val: string) => void;
  newTeamFcfGroupId: string;
  setNewTeamFcfGroupId: (val: string) => void;
  newTeamVenue: string;
  setNewTeamVenue: (val: string) => void;
  newTeamStreetAddress: string;
  setNewTeamStreetAddress: (val: string) => void;
  newTeamPostalCode: string;
  setNewTeamPostalCode: (val: string) => void;
  newTeamCity: string;
  setNewTeamCity: (val: string) => void;
  newTeamProvince: string;
  setNewTeamProvince: (val: string) => void;
  newTeamLatitude: number | undefined;
  setNewTeamLatitude: (val: number | undefined) => void;
  newTeamLongitude: number | undefined;
  setNewTeamLongitude: (val: number | undefined) => void;
  newTeamGoogleMapsUrl: string;
  setNewTeamGoogleMapsUrl: (val: string) => void;
  setNewTeamCoordinates: (val: string) => void;
  generateAllRivalCategories: boolean;
  setGenerateAllRivalCategories: (val: boolean) => void;
  isRivalTeam: boolean;
  setIsRivalTeam: (val: boolean) => void;
  setIsTeamFavorite: (val: boolean) => void;
  teamLogo: string | null;
  setTeamLogo: (val: string | null) => void;
  technicalTeam: TechnicalMember[];
  setTechnicalTeam: React.Dispatch<React.SetStateAction<TechnicalMember[]>>;
  newTeamKits: any[];
  setNewTeamKits: React.Dispatch<React.SetStateAction<any[]>>;
  activeKitColorEdit: ActiveKitColorEditState | null;
  setActiveKitColorEdit: React.Dispatch<React.SetStateAction<ActiveKitColorEditState | null>>;
  setIsTeamIdsModalOpen: (val: boolean) => void;
  setIsLogoSelectorOpen: (val: boolean) => void;
  setIsClubSelectorOpen: (val: boolean) => void;
  setLocationModalInitialTab: (tab: 'available' | 'custom' | 'logos') => void;
  setIsLocationModalOpen: (val: boolean) => void;
  setIsAddingTeam: (val: boolean) => void;
  setIsEditingTeam: (val: string | null) => void;
  isUploadingImage: boolean;
  isSubmittingTeam: boolean;
  deleteTeam: (teamId: string) => void;
  openCropper: (file: File, options: { title: string; cropShape: 'round' | 'rect'; onComplete: (cropped: string) => void }) => Promise<void> | void;
  closeCropper: () => void;
  setToast: (toast: { message: string; type: 'success' | 'error' | 'info' } | null) => void;
  setConfirmation: React.Dispatch<React.SetStateAction<any>>;
  t: (key: any, params?: any) => string;
}

export const TeamFormModal: React.FC<TeamFormModalProps> = ({
  isOpen,
  isEditingTeam,
  handleAddTeam,
  teams,
  clubProfile,
  newTeamName,
  setNewTeamName,
  newTeamAlias,
  setNewTeamAlias,
  newTeamDivision,
  setNewTeamDivision,
  newTeamSeason,
  setNewTeamSeason,
  newTeamCategory,
  setNewTeamCategory,
  newTeamLetter,
  setNewTeamLetter,
  newTeamAvatarDisplayMode,
  setNewTeamAvatarDisplayMode,
  newTeamFcfClubId,
  setNewTeamFcfClubId,
  newTeamFcfClubCode,
  setNewTeamFcfClubCode,
  newTeamFcfTeamId,
  setNewTeamFcfTeamId,
  newTeamFcfGroupId,
  setNewTeamFcfGroupId,
  newTeamVenue,
  setNewTeamVenue,
  newTeamStreetAddress,
  setNewTeamStreetAddress,
  newTeamPostalCode,
  setNewTeamPostalCode,
  newTeamCity,
  setNewTeamCity,
  newTeamProvince,
  setNewTeamProvince,
  newTeamLatitude,
  setNewTeamLatitude,
  setNewTeamLongitude,
  newTeamGoogleMapsUrl,
  setNewTeamGoogleMapsUrl,
  setNewTeamCoordinates,
  generateAllRivalCategories,
  setGenerateAllRivalCategories,
  isRivalTeam,
  setIsRivalTeam,
  setIsTeamFavorite,
  teamLogo,
  setTeamLogo,
  technicalTeam,
  setTechnicalTeam,
  newTeamKits,
  setNewTeamKits,
  activeKitColorEdit,
  setActiveKitColorEdit,
  setIsTeamIdsModalOpen,
  setIsLogoSelectorOpen,
  setIsClubSelectorOpen,
  setLocationModalInitialTab,
  setIsLocationModalOpen,
  setIsAddingTeam,
  setIsEditingTeam,
  isUploadingImage,
  isSubmittingTeam,
  deleteTeam,
  openCropper,
  closeCropper,
  setToast,
  setConfirmation,
  t
}) => {
  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[800] bg-zinc-950 flex flex-col w-full h-full min-h-screen max-h-screen overflow-hidden animate-fadeIn">
          <motion.div 
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 15 }}
            className="flex flex-col w-full h-full flex-1 overflow-hidden"
          >
            {/* Header */}
            <div className="px-4 sm:px-8 py-3.5 border-b border-white/10 bg-zinc-900/90 backdrop-blur-md flex items-center justify-between gap-4 shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="p-2.5 rounded-xl bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                  <Shield size={20} />
                </div>
                <div>
                  <h2 className="text-base sm:text-lg font-black text-white uppercase tracking-wider">
                    {isEditingTeam ? t('editTeam') : t('newTeam')}
                  </h2>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsTeamIdsModalOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-zinc-800 hover:bg-zinc-700 text-amber-300 border border-amber-500/30 hover:border-amber-400/60 rounded-xl text-xs font-black transition-all cursor-pointer shadow-sm active:scale-95"
                  title="Consultar y gestionar identificadores (ID Club, ID Equipo, ID Grupo, ID Local)"
                >
                  <Key className="w-3.5 h-3.5 text-amber-400" />
                  <span>Identificadores</span>
                  {(newTeamFcfClubId || newTeamFcfTeamId || newTeamFcfGroupId) && (
                    <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsAddingTeam(false);
                    setIsEditingTeam(null);
                    setNewTeamName('');
                    setNewTeamAlias('');
                    setNewTeamDivision('');
                    setNewTeamFcfClubId('');
                    setNewTeamFcfClubCode('');
                    setNewTeamFcfTeamId('');
                    setNewTeamFcfGroupId('');
                    setNewTeamVenue('');
                    setNewTeamCategory('Senior');
                    setNewTeamLetter('');
                    setNewTeamAvatarDisplayMode('fullName');
                    setGenerateAllRivalCategories(false);
                    setIsRivalTeam(false);
                    setIsTeamFavorite(false);
                    setTeamLogo(null);
                    setTechnicalTeam([]);
                    setNewTeamKits([]);
                  }}
                  className="p-2 text-zinc-400 hover:text-white rounded-xl hover:bg-white/10 transition-colors cursor-pointer"
                >
                  <X size={20} />
                </button>
              </div>
            </div>

            <form onSubmit={handleAddTeam} className="flex flex-col h-full overflow-hidden w-full">
              <div className="max-w-4xl mx-auto p-4 sm:p-8 space-y-5 flex-1 overflow-y-auto w-full custom-scrollbar">
                
                {/* Top Section: Shield and controls on left, 3 stacked fields on right */}
                <div className="flex flex-row items-stretch justify-start gap-4 bg-black/40 p-3 sm:p-4 rounded-2xl w-full shadow-lg">
                  {/* Left: Shield + Controls (Buttons on top row, Modal de IDs button on bottom row) */}
                  <div className="flex flex-col items-center sm:items-start gap-2.5 shrink-0 pl-0 ml-0 w-24 sm:w-32">
                    {/* Shield (Enlarged back to x1.5, i.e., w-24 h-24 sm:w-32 sm:h-32) */}
                    <div className="w-24 h-24 sm:w-32 sm:h-32 flex items-center justify-center overflow-hidden relative">
                      {teamLogo ? (
                        <img src={teamLogo} alt="Logo" className="w-full h-full object-contain" />
                      ) : (
                        <Shield className="w-12 h-12 sm:w-16 sm:h-16 text-zinc-600" />
                      )}
                    </div>

                    {/* Buttons Row (Shield + Directory) */}
                    <div className="flex items-center gap-2 w-full">
                      {/* 1. Shield Management Button */}
                      <button
                        type="button"
                        onClick={() => setIsLogoSelectorOpen(true)}
                        className="flex-1 p-2 bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/30 rounded-xl transition-all cursor-pointer shadow-sm active:scale-95 flex items-center justify-center"
                        title="Gestión de escudos"
                      >
                        <Shield className="w-4 h-4 text-amber-400" />
                      </button>

                      {/* 2. FCF Club Directory Button */}
                      <button
                        type="button"
                        onClick={() => setIsClubSelectorOpen(true)}
                        className="flex-1 p-2 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30 rounded-xl transition-all cursor-pointer shadow-sm active:scale-95 flex items-center justify-center"
                        title="Directorio de Clubes FCF"
                      >
                        <Building2 className="w-4 h-4 text-emerald-400" />
                      </button>
                    </div>

                    {/* Botón para Modal de Identificadores */}
                    <div className="w-full">
                      <button
                        type="button"
                        onClick={() => setIsTeamIdsModalOpen(true)}
                        className="w-full py-1.5 px-2 bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/30 rounded-xl text-[10px] sm:text-xs font-black flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-sm active:scale-95"
                        title="Abrir modal de identificadores del equipo (ID Club, ID Equipo, ID Grupo, ID Local)"
                      >
                        <Key className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                        <span>ID's / FCF</span>
                      </button>
                    </div>
                  </div>

                  {/* Right: Alias, Temporada, Categoría with prominent Letter Buttons */}
                  <div className="flex-1 flex flex-col gap-2.5 min-w-0">
                    {/* 1. Alias & Temporada in 2-column grid */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <label className="text-[10px] sm:text-xs font-bold text-zinc-400 uppercase tracking-wider block truncate">Alias</label>
                        <input 
                          type="text" 
                          value={newTeamAlias || newTeamName}
                          onChange={(e) => {
                            setNewTeamAlias(e.target.value.toUpperCase());
                            if (!newTeamName) setNewTeamName(e.target.value);
                          }}
                          placeholder="ALIAS"
                          className="w-full bg-black/60 border border-white/10 rounded-xl px-2.5 py-1.5 text-white font-black uppercase text-xs sm:text-sm focus:border-amber-500 outline-none truncate"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="text-[10px] sm:text-xs font-bold text-amber-300 uppercase block truncate">Temporada</label>
                        <select
                          value={newTeamSeason}
                          onChange={(e) => setNewTeamSeason(e.target.value)}
                          className="w-full bg-black/50 border border-white/10 rounded-xl px-2 py-1.5 text-white font-bold outline-none focus:border-blue-500 text-xs sm:text-sm truncate cursor-pointer"
                        >
                          <option value="2026-2027" className="bg-zinc-900">Temporada 26-27</option>
                          <option value="2025-2026" className="bg-zinc-900">Temporada 25-26</option>
                          <option value="2024-2025" className="bg-zinc-900">Temporada 24-25</option>
                          <option value="2023-2024" className="bg-zinc-900">Temporada 23-24</option>
                          <option value="2022-2023" className="bg-zinc-900">Temporada 22-23</option>
                          {newTeamSeason && !['2026-2027', '2025-2026', '2024-2025', '2023-2024', '2022-2023'].includes(newTeamSeason) && (
                            <option value={newTeamSeason} className="bg-zinc-900">Temporada {newTeamSeason}</option>
                          )}
                        </select>
                      </div>
                    </div>

                    {/* 2. Categoría Dropdown */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <label className="text-[10px] sm:text-xs font-bold text-zinc-400 uppercase block truncate">Categoría</label>
                        {newTeamLetter && (
                          <span className="text-[10px] sm:text-xs font-black text-amber-400 bg-amber-500/15 border border-amber-500/30 px-2 py-0.5 rounded-full">
                            Equipo {newTeamLetter}
                          </span>
                        )}
                      </div>
                      <select
                        value={newTeamCategory}
                        onChange={(e) => setNewTeamCategory(e.target.value)}
                        className="w-full bg-black/50 border border-white/10 rounded-xl px-2.5 py-1.5 text-white font-bold outline-none focus:border-emerald-500 text-xs sm:text-sm truncate cursor-pointer"
                      >
                        {DEFAULT_TEAM_CATEGORIES.map(cat => (
                          <option key={cat} value={cat} className="bg-zinc-900">{cat}</option>
                        ))}
                        {newTeamCategory && !DEFAULT_TEAM_CATEGORIES.includes(newTeamCategory) && (
                          <option value={newTeamCategory} className="bg-zinc-900">{newTeamCategory}</option>
                        )}
                      </select>

                      {/* 3. Botones de letras de categoría - Claros y colocados debajo de categoría */}
                      <div className="pt-1.5 space-y-1 bg-black/30 p-2 rounded-xl border border-white/5">
                        <div className="flex items-center justify-between">
                          <label className="text-[10px] font-bold text-amber-400 uppercase flex items-center gap-1.5">
                            <Tag className="w-3 h-3 text-amber-400 shrink-0" />
                            <span>Letra de equipo / categoría:</span>
                          </label>
                          {newTeamLetter && (
                            <button
                              type="button"
                              onClick={() => setNewTeamLetter('')}
                              className="text-[10px] text-zinc-400 hover:text-zinc-200 underline cursor-pointer"
                            >
                              Quitar letra
                            </button>
                          )}
                        </div>
                        <div className="flex items-center gap-1 sm:gap-1.5">
                          {['', 'A', 'B', 'C', 'D', 'E', 'F'].map((lettr) => {
                            const isSelected = (newTeamLetter || '').toUpperCase() === lettr;
                            return (
                              <button
                                key={`EDIT_TEAM_LETTER_${lettr || 'NONE'}`}
                                type="button"
                                onClick={() => setNewTeamLetter(isSelected && lettr !== '' ? '' : lettr)}
                                className={cn(
                                  "flex-1 py-1.5 rounded-lg text-xs font-black transition-all border cursor-pointer active:scale-95 text-center shadow-sm",
                                  isSelected
                                    ? "bg-amber-500 text-black border-amber-400 shadow-md shadow-amber-500/20 ring-1 ring-amber-400"
                                    : "bg-zinc-900 text-zinc-400 border-white/10 hover:border-white/20 hover:text-white"
                                )}
                                title={lettr ? `Equipo ${lettr}` : "Sin letra"}
                              >
                                {lettr || 'Sin'}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-zinc-400 uppercase tracking-wider block">
                      {t('teamName')} *
                    </label>
                    <input 
                      type="text" 
                      value={newTeamName}
                      onChange={(e) => setNewTeamName(e.target.value)}
                      placeholder={t('teamNamePlaceholder')}
                      className="w-full bg-black/50 border border-white/10 rounded-xl p-2.5 text-white font-bold focus:border-emerald-500 outline-none text-xs"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-emerald-400 uppercase tracking-wider block flex items-center gap-1.5">
                      <Trophy className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      <span>División / Liga (FCF)</span>
                    </label>
                    <input 
                      type="text" 
                      value={newTeamDivision}
                      onChange={(e) => setNewTeamDivision(e.target.value)}
                      placeholder="Ej: 1ª Divisió Catalana, Preferent..."
                      className="w-full bg-black/50 border border-emerald-500/30 rounded-xl p-2.5 text-white font-bold focus:border-emerald-500 outline-none text-xs"
                    />
                  </div>
                </div>

                {/* Sección de Equipaciones Rediseñada con Iconos y Paleta de Colores */}
                <div className="p-4 bg-zinc-900/50 rounded-2xl border border-white/10 space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-black text-zinc-400 uppercase tracking-wider flex items-center gap-2">
                      <Shirt className="w-4 h-4 text-emerald-400" />
                      Gestionar Equipaciones (1ª y 2ª)
                    </h3>
                    <button
                      type="button"
                      onClick={async () => {
                        const clubId = newTeamFcfClubId || newTeamFcfClubCode;
                        if (!clubId) {
                          setToast({ message: 'Necesitas un ID de club FCF para cargar los datos oficiales', type: 'error' });
                          return;
                        }
                        setToast({ message: 'Cargando datos oficiales...', type: 'info' });
                        try {
                          const res = await fetchLiveFCFClub(clubId);
                          if (res && res.kits && res.kits.length > 0) {
                            const normalizedOfficial = mergeIncomingAndExistingKits(
                              res.kits,
                              newTeamKits,
                              !isRivalTeam ? clubProfile?.kits : undefined
                            );
                            setNewTeamKits(normalizedOfficial.map((k: any, idx: number) => ({
                              ...k,
                              PRINCIPAL: k.PRINCIPAL || (idx === 0 ? '1' : '2'),
                              COLOR_CAMISETA1: k.COLOR_CAMISETA1 || '#FFFFFF',
                              COLOR_CAMISETA2: k.COLOR_CAMISETA2 || undefined,
                              COLOR_PANTALON1: k.COLOR_PANTALON1 || k.COLOR_CAMISETA1 || '#FFFFFF',
                              COLOR_MEDIAS1: k.COLOR_MEDIAS1 || k.COLOR_CAMISETA1 || '#FFFFFF',
                              pattern: mapFcfKitPattern(k)
                            })));
                            setToast({ message: res.kits.length === 1 ? '1ª equipación oficial FCF cargada (2ª local conservada)' : 'Equipaciones oficiales cargadas', type: 'success' });
                          } else {
                            setToast({ message: 'No se encontraron equipaciones para este club', type: 'info' });
                          }
                        } catch (err) {
                          setToast({ message: 'Error al cargar equipaciones', type: 'error' });
                        }
                      }}
                      className="px-2.5 py-1.5 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 text-[10px] font-black rounded-lg border border-emerald-500/30 transition-all flex items-center gap-1.5 cursor-pointer"
                    >
                      <Shield className="w-3.5 h-3.5" />
                      <span>Cargar Oficiales FCF</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    {[0, 1].map((kitIdx) => {
                      const kit = {
                        PRINCIPAL: kitIdx === 0 ? '1' : '0',
                        NOMBRE_CAMISETA: kitIdx === 0 ? '1ª Equipación Oficial' : '2ª Equipación Oficial',
                        COLOR_CAMISETA1: kitIdx === 0 ? (isRivalTeam ? '#EF4444' : '#10B981') : (isRivalTeam ? '#991B1B' : '#FFFFFF'),
                        COLOR_CAMISETA2: undefined,
                        COLOR_PANTALON1: isRivalTeam ? '#991B1B' : '#064E3B',
                        COLOR_MEDIAS1: kitIdx === 0 ? (isRivalTeam ? '#EF4444' : '#10B981') : (isRivalTeam ? '#991B1B' : '#FFFFFF'),
                        pattern: 'solid',
                        ...(newTeamKits[kitIdx] || {})
                      };
                      return (
                        <div key={kitIdx} className="space-y-3 p-4 bg-black/40 rounded-2xl border border-white/5 shadow-inner">
                          <div className="flex items-center justify-between">
                            <div className="space-y-0.5">
                              <span className="text-[10px] font-black text-emerald-400 uppercase tracking-wider block">
                                {kitIdx === 0 ? '1ª Equipación' : '2ª Equipación'}
                              </span>
                              <span className="text-[8px] font-bold text-zinc-500 uppercase tracking-widest px-1.5 py-0.5 bg-white/5 rounded">
                                {kitIdx === 0 ? 'Principal' : 'Alternativa'}
                              </span>
                            </div>
                          </div>

                          <div className="flex items-center justify-center py-1">
                            <button
                              type="button"
                              onClick={() => setActiveKitColorEdit({
                                kitIdx,
                                type: 'shirt',
                                activeColorKey: 'COLOR_CAMISETA1'
                              })}
                              className="p-4 rounded-2xl bg-zinc-900/50 hover:bg-zinc-800 border border-white/5 hover:border-emerald-500/40 transition-all active:scale-95 cursor-pointer shadow-lg group relative"
                            >
                              <KitIcon
                                type="shirt"
                                color1={kit.COLOR_CAMISETA1 || '#FFFFFF'}
                                color2={kit.COLOR_CAMISETA2}
                                pattern={mapFcfKitPattern(kit)}
                                className="w-20 h-20 transition-transform group-hover:scale-110"
                              />
                              <div className="absolute -bottom-1 -right-1 w-7 h-7 bg-emerald-500 text-black rounded-full flex items-center justify-center shadow-lg border-2 border-zinc-900 group-hover:scale-110 transition-transform">
                                <Edit2 className="w-3.5 h-3.5" />
                              </div>
                            </button>
                          </div>
                          <p className="text-center text-[9px] font-black text-zinc-500 uppercase tracking-widest">Editar Equipación Completa</p>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Full Kit Editor Modal */}
                {activeKitColorEdit && (() => {
                  const { kitIdx, type: activeType } = activeKitColorEdit;
                  const kit = {
                    PRINCIPAL: kitIdx === 0 ? '1' : '0',
                    NOMBRE_CAMISETA: kitIdx === 0 ? '1ª Equipación Oficial' : '2ª Equipación Oficial',
                    COLOR_CAMISETA1: kitIdx === 0 ? (isRivalTeam ? '#EF4444' : '#10B981') : (isRivalTeam ? '#991B1B' : '#FFFFFF'),
                    COLOR_CAMISETA2: undefined,
                    COLOR_PANTALON1: isRivalTeam ? '#991B1B' : '#064E3B',
                    COLOR_MEDIAS1: kitIdx === 0 ? (isRivalTeam ? '#EF4444' : '#10B981') : (isRivalTeam ? '#991B1B' : '#FFFFFF'),
                    pattern: 'solid',
                    ...(newTeamKits[kitIdx] || {})
                  };
                  const activeKey = activeKitColorEdit.activeColorKey || (activeType === 'shirt' ? 'COLOR_CAMISETA1' : activeType === 'shorts' ? 'COLOR_PANTALON1' : 'COLOR_MEDIAS1');
                  const currentColor = kit[activeKey] || '#FFFFFF';

                  return (
                    <div className="fixed inset-0 z-[300] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fadeIn">
                      <div className="bg-zinc-900 border border-white/10 rounded-3xl p-6 max-w-lg w-full shadow-2xl space-y-5 overflow-y-auto max-h-[90vh]">
                        <div className="flex items-center justify-between border-b border-white/10 pb-3">
                          <div className="flex items-center gap-2">
                            <div className="w-8 h-8 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center">
                              <Shirt className="w-4 h-4" />
                            </div>
                            <h3 className="text-sm font-black text-white uppercase tracking-wider">
                              Editor de Equipación ({kitIdx === 0 ? '1ª' : '2ª'})
                            </h3>
                          </div>
                          <button 
                            type="button"
                            onClick={() => setActiveKitColorEdit(null)}
                            className="p-1.5 text-zinc-400 hover:text-white rounded-lg bg-zinc-800 cursor-pointer transition-colors"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>

                        {/* Full Preview Row */}
                        <div className="grid grid-cols-3 gap-3 bg-black/30 rounded-2xl p-4 border border-white/5">
                          <button 
                            type="button"
                            onClick={() => setActiveKitColorEdit({ kitIdx, type: 'shirt', activeColorKey: 'COLOR_CAMISETA1' })}
                            className={cn(
                              "flex flex-col items-center gap-2 p-2 rounded-xl border transition-all",
                              activeType === 'shirt' ? "bg-white/5 border-emerald-500/50 shadow-md" : "border-transparent opacity-60 grayscale-[0.5]"
                            )}
                          >
                            <KitIcon type="shirt" color1={kit.COLOR_CAMISETA1 || '#FFFFFF'} color2={kit.COLOR_CAMISETA2} pattern={mapFcfKitPattern(kit)} className="w-16 h-16" />
                            <span className="text-[8px] font-black uppercase text-zinc-500">Camiseta</span>
                          </button>
                          <button 
                            type="button"
                            onClick={() => setActiveKitColorEdit({ kitIdx, type: 'shorts', activeColorKey: 'COLOR_PANTALON1' })}
                            className={cn(
                              "flex flex-col items-center gap-2 p-2 rounded-xl border transition-all",
                              activeType === 'shorts' ? "bg-white/5 border-emerald-500/50 shadow-md" : "border-transparent opacity-60 grayscale-[0.5]"
                            )}
                          >
                            <KitIcon type="shorts" color1={kit.COLOR_PANTALON1 || '#FFFFFF'} className="w-16 h-16" />
                            <span className="text-[8px] font-black uppercase text-zinc-500">Pantalón</span>
                          </button>
                          <button 
                            type="button"
                            onClick={() => setActiveKitColorEdit({ kitIdx, type: 'socks', activeColorKey: 'COLOR_MEDIAS1' })}
                            className={cn(
                              "flex flex-col items-center gap-2 p-2 rounded-xl border transition-all",
                              activeType === 'socks' ? "bg-white/5 border-emerald-500/50 shadow-md" : "border-transparent opacity-60 grayscale-[0.5]"
                            )}
                          >
                            <KitIcon type="socks" color1={kit.COLOR_MEDIAS1 || '#FFFFFF'} className="w-16 h-16" />
                            <span className="text-[8px] font-black uppercase text-zinc-500">Medias</span>
                          </button>
                        </div>

                        {/* Specific Editor Area */}
                        <div className="space-y-5 animate-slideUp">
                          {activeType === 'shirt' && (
                            <>
                              <div className="space-y-2">
                                <label className="text-[10px] font-black text-zinc-400 uppercase tracking-widest ml-1">Diseño de la Camiseta</label>
                                <div className="grid grid-cols-6 gap-1.5">
                                  {(['solid', 'diagonal', 'stripes', 'horizontal', 'halves', 'sash'] as const).map((p) => (
                                    <button
                                      key={p}
                                      type="button"
                                      onClick={() => {
                                        const nextKits = [...newTeamKits];
                                        if (!nextKits[kitIdx]) nextKits[kitIdx] = { ...kit };
                                        nextKits[kitIdx] = { ...kit, ...nextKits[kitIdx], pattern: p, isCustomPattern: true, isUserCustomized: true };
                                        setNewTeamKits(nextKits);
                                      }}
                                      className={cn(
                                        "py-2 rounded-lg text-[8px] font-black uppercase border transition-all active:scale-95",
                                        mapFcfKitPattern(kit) === p
                                          ? "bg-emerald-600 text-white border-emerald-500 shadow-lg shadow-emerald-600/20"
                                          : "bg-zinc-800 text-zinc-500 border-white/5 hover:border-white/10"
                                      )}
                                    >
                                      {p === 'solid' ? 'Liso' : p === 'diagonal' ? 'Diag' : p === 'stripes' ? 'Rayas' : p === 'horizontal' ? 'Horiz' : p === 'halves' ? 'Mitad' : 'Banda'}
                                    </button>
                                  ))}
                                </div>
                              </div>

                              <div className="flex items-center gap-2 p-1 bg-black/40 rounded-xl border border-white/5">
                                <button
                                  type="button"
                                  onClick={() => setActiveKitColorEdit({ ...activeKitColorEdit, activeColorKey: 'COLOR_CAMISETA1' })}
                                  className={cn(
                                    "flex-1 py-2 rounded-lg text-[10px] font-black uppercase transition-all flex flex-col items-center",
                                    activeKey === 'COLOR_CAMISETA1' ? "bg-emerald-600 text-white" : "text-zinc-500 hover:text-zinc-300"
                                  )}
                                >
                                  <span>Color 1</span>
                                  <span className="text-[8px] opacity-60">Principal</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setActiveKitColorEdit({ ...activeKitColorEdit, activeColorKey: 'COLOR_CAMISETA2' })}
                                  className={cn(
                                    "flex-1 py-2 rounded-lg text-[10px] font-black uppercase transition-all flex flex-col items-center",
                                    activeKey === 'COLOR_CAMISETA2' ? "bg-emerald-600 text-white" : "text-zinc-500 hover:text-zinc-300"
                                  )}
                                >
                                  <span>Color 2</span>
                                  <span className="text-[8px] opacity-60">Secundario</span>
                                </button>
                              </div>
                            </>
                          )}

                          <div className="space-y-3">
                            <label className="text-[10px] font-black text-zinc-400 uppercase tracking-widest ml-1">
                              Paleta de Colores ({activeKey.includes('CAMISETA1') ? 'Color 1' : activeKey.includes('CAMISETA2') ? 'Color 2' : 'Color'})
                            </label>
                            <div className="grid grid-cols-5 gap-2">
                              {[
                                '#FFFFFF', '#000000', '#EF4444', '#DC2626', '#991B1B',
                                '#3B82F6', '#1D4ED8', '#1E3A8A', '#10B981', '#059669', 
                                '#F59E0B', '#D97706', '#8B5CF6', '#6D28D9', '#4C1D95',
                                '#EC4899', '#BE185D', '#06B6D4', '#0E7490', '#71717A'
                              ].map(hex => (
                                <button
                                  key={hex}
                                  type="button"
                                  onClick={() => {
                                    const nextKits = [...newTeamKits];
                                    if (!nextKits[kitIdx]) nextKits[kitIdx] = { ...kit };
                                    nextKits[kitIdx] = { ...kit, ...nextKits[kitIdx], [activeKey]: hex, isUserCustomized: true };
                                    setNewTeamKits(nextKits);
                                  }}
                                  className={cn(
                                    "h-10 rounded-lg border-2 transition-all flex items-center justify-center shadow-md cursor-pointer active:scale-95",
                                    currentColor.toLowerCase() === hex.toLowerCase() ? "border-emerald-400 ring-2 ring-emerald-400/50 scale-110" : "border-white/10 hover:border-white/30"
                                  )}
                                  style={{ backgroundColor: hex }}
                                  title={hex}
                                >
                                  {currentColor.toLowerCase() === hex.toLowerCase() && (
                                    <Check className={cn("w-4 h-4 drop-shadow", ['#FFFFFF', '#F59E0B', '#10B981'].includes(hex) ? "text-black" : "text-white")} />
                                  )}
                                </button>
                              ))}
                            </div>

                            <div className="pt-2 border-t border-white/5 flex items-center justify-between gap-3">
                              <span className="text-[10px] font-bold text-zinc-500 uppercase">Personalizado</span>
                              <div className="flex items-center gap-2">
                                <input
                                  type="color"
                                  value={currentColor}
                                  onChange={(e) => {
                                    const val = e.target.value;
                                    const nextKits = [...newTeamKits];
                                    if (!nextKits[kitIdx]) nextKits[kitIdx] = { ...kit };
                                    nextKits[kitIdx] = { ...kit, ...nextKits[kitIdx], [activeKey]: val, isUserCustomized: true };
                                    setNewTeamKits(nextKits);
                                  }}
                                  className="w-10 h-10 rounded-xl cursor-pointer border border-white/20 bg-transparent"
                                />
                                <span className="text-xs font-mono font-bold text-white uppercase">{currentColor}</span>
                              </div>
                            </div>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => setActiveKitColorEdit(null)}
                          className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs rounded-2xl transition-all shadow-lg shadow-emerald-600/20 cursor-pointer active:scale-[0.98] uppercase tracking-widest"
                        >
                          Finalizar Edición
                        </button>
                      </div>
                    </div>
                  );
                })()}

                {/* Visualización de Avatares en la Pista */}
                <div className="p-4 bg-black/40 rounded-2xl border border-white/10 space-y-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-purple-500/20 text-purple-400 border border-purple-500/30 flex items-center justify-center shrink-0">
                      <Users className="w-4 h-4" />
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-zinc-300 uppercase tracking-wider">
                        Visualización de Nombres en los Avatares
                      </h4>
                      <p className="text-[11px] text-zinc-500">
                        Configura cómo se mostrarán los nombres de los jugadores de este equipo en la pizarra táctica
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap sm:flex-nowrap items-center gap-1.5 sm:gap-2">
                    {(['firstName', 'firstSurname', 'fullName', 'alias'] as const).map((mode) => {
                      const labels: Record<string, string> = {
                        firstName: 'Nombre',
                        firstSurname: 'Apellido',
                        fullName: 'Nombre + Apellido',
                        alias: 'Alias / Apodo'
                      };
                      const isSelected = newTeamAvatarDisplayMode === mode;
                      return (
                        <button
                          key={`TEAM_AVATAR_MODE_${mode}`}
                          type="button"
                          onClick={() => setNewTeamAvatarDisplayMode(mode)}
                          className={cn(
                            "flex-1 py-2 rounded-xl text-[10px] sm:text-xs font-black uppercase transition-all border cursor-pointer active:scale-95 text-center shadow-sm select-none",
                            isSelected
                              ? "bg-purple-600 text-white border-purple-500 shadow-md shadow-purple-500/20 ring-1 ring-purple-400"
                              : "bg-zinc-900 text-zinc-400 border-white/10 hover:border-white/20 hover:text-white"
                          )}
                        >
                          {labels[mode]}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Pabellón y Sede de Juego */}
                <div className="p-4 bg-black/40 rounded-2xl border border-white/10 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 rounded-xl bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 flex items-center justify-center shrink-0">
                        <MapPin className="w-4 h-4" />
                      </div>
                      <div>
                        <h4 className="text-xs font-bold text-zinc-300 uppercase tracking-wider flex items-center gap-2">
                          <span>Pabellón / Pista de Juego</span>
                          {newTeamVenue && (
                            <span className="bg-emerald-500/20 text-emerald-300 text-[10px] font-black px-2 py-0.5 rounded-full border border-emerald-500/30">
                              Asignada
                            </span>
                          )}
                        </h4>
                        <p className="text-[11px] text-zinc-500">
                          {newTeamVenue ? 'Sede configurada para este equipo' : 'Sin pista ni pabellón asignado'}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setLocationModalInitialTab(newTeamVenue || newTeamLatitude != null ? 'available' : 'custom');
                          setIsLocationModalOpen(true);
                        }}
                        className="px-3.5 py-1.5 bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/30 rounded-xl text-xs font-black transition-colors flex items-center gap-1.5 cursor-pointer"
                      >
                        {newTeamVenue || newTeamLatitude != null ? (
                          <>
                            <Edit2 className="w-3.5 h-3.5" />
                            <span>Modificar Pista</span>
                          </>
                        ) : (
                          <>
                            <Plus className="w-3.5 h-3.5 stroke-[3]" />
                            <span>Asignar Pista</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  {newTeamVenue || newTeamLatitude != null ? (
                    <div className="p-3 bg-zinc-900/90 rounded-xl border border-white/5 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-sm font-black text-white truncate flex items-center gap-1.5">
                            <Building2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                            <span>{newTeamVenue || 'Pabellón habitual'}</span>
                          </p>
                          {(newTeamStreetAddress || newTeamPostalCode || newTeamCity || newTeamProvince) && (
                            <p className="text-xs text-zinc-400 truncate mt-0.5 ml-5">
                              {[
                                newTeamStreetAddress, 
                                newTeamPostalCode ? `CP ${newTeamPostalCode}` : '', 
                                newTeamCity, 
                                newTeamProvince
                              ].filter(Boolean).join(', ')}
                            </p>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setNewTeamVenue('');
                            setNewTeamStreetAddress('');
                            setNewTeamPostalCode('');
                            setNewTeamCity('');
                            setNewTeamProvince('');
                            setNewTeamLatitude(undefined);
                            setNewTeamLongitude(undefined);
                            setNewTeamGoogleMapsUrl('');
                            setNewTeamCoordinates('');
                          }}
                          className="p-1.5 text-zinc-500 hover:text-red-400 rounded-lg hover:bg-red-500/10 transition-colors cursor-pointer"
                          title="Quitar ubicación de este equipo"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      {newTeamGoogleMapsUrl && (
                        <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-white/5 text-[10px]">
                          <a
                            href={newTeamGoogleMapsUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-emerald-400 hover:text-emerald-300 underline flex items-center gap-1 font-bold"
                          >
                            <span>Ver en Google Maps</span>
                            <ExternalLink className="w-2.5 h-2.5" />
                          </a>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div 
                      onClick={() => setIsLocationModalOpen(true)}
                      className="p-3.5 border border-dashed border-white/10 hover:border-emerald-500/40 rounded-xl flex items-center justify-center gap-2 text-xs text-zinc-400 hover:text-zinc-200 cursor-pointer transition-colors bg-black/20"
                    >
                      <MapPin className="w-4 h-4 text-emerald-400" />
                      <span>Haz clic para asignar el pabellón o seleccionar una pista del club</span>
                    </div>
                  )}
                </div>

                {/* Technical Team Section */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <label className="text-xs font-bold text-zinc-400 uppercase flex items-center gap-2">
                      <Users className="w-3.5 h-3.5 text-purple-400" />
                      <span>{t('technicalTeam')}</span>
                      {technicalTeam.length > 0 && (
                        <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-purple-500/20 text-purple-300 border border-purple-500/30">
                          {technicalTeam.length}
                        </span>
                      )}
                    </label>
                    <button
                      type="button"
                      onClick={async () => {
                        const queryName = newTeamName || newTeamAlias;
                        const queryClubId = newTeamFcfClubId || newTeamFcfClubCode;
                        const queryTeamId = newTeamFcfTeamId;
                        if (!queryName && !queryClubId && !queryTeamId) {
                          setToast({
                            message: 'Introduce primero el nombre del equipo o el ID FCF para buscar su cuerpo técnico.',
                            type: 'error'
                          });
                          return;
                        }
                        try {
                          setToast({ message: 'Buscando cuerpo técnico federativo...', type: 'info' });
                          const staffParams = new URLSearchParams({
                            teamName: queryName || '',
                            teamId: queryTeamId || '',
                            clubId: queryClubId || '',
                            category: newTeamCategory || '',
                            temporadaId: seasonYearToFcfTemporadaId(newTeamSeason)
                          });
                          if (newTeamFcfGroupId) staffParams.set('grupId', newTeamFcfGroupId);
                          const res = await fetch(`/api/fcf/live/team-roster?${staffParams.toString()}`);
                          if (res.ok) {
                            const d = await res.json();
                            if (queryTeamId && d?.teamId && String(d.teamId) !== String(queryTeamId)) {
                              setToast({ message: `La FCF devolvió un equipo distinto (${d.teamId}). Operación cancelada.`, type: 'error' });
                              return;
                            }
                            const staffList = d.technicalStaff || d.technicalTeam || [];
                            if (staffList.length > 0) {
                              setTechnicalTeam(prev =>
                                mergeTechnicalStaffPreservingPhotos(prev, staffList, {
                                  fallbackStaffPool: teams.flatMap(tm => tm.technicalTeam || [])
                                })
                              );
                              setToast({
                                message: `¡${staffList.length} miembros del cuerpo técnico sincronizados conservando sus imágenes!`,
                                type: 'success'
                              });
                            } else {
                              setToast({
                                message: 'No se encontraron actas con técnicos oficiales para este equipo en la FCF.',
                                type: 'info'
                              });
                            }
                          } else {
                            setToast({ message: 'No se pudo consultar el cuerpo técnico en la FCF.', type: 'error' });
                          }
                        } catch (err: any) {
                          setToast({ message: `Error: ${err.message}`, type: 'error' });
                        }
                      }}
                      className="px-2.5 py-1 bg-purple-500/20 hover:bg-purple-500/30 text-purple-300 border border-purple-500/30 hover:border-purple-400 rounded-lg text-[10px] sm:text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer active:scale-95 shadow-sm"
                      title="Importar cuerpo técnico desde las actas oficiales de la FCF"
                    >
                      <Sparkles className="w-3 h-3 text-purple-400" />
                      <span>Importar Cuerpo Técnico FCF</span>
                    </button>
                  </div>
                  <div className="space-y-2 max-h-48 overflow-y-auto pr-2 custom-scrollbar">
                    {technicalTeam.map((member, idx) => (
                      <div key={`TECH_EDIT_${member.id || idx}`} className="flex items-center gap-2 bg-white/5 p-2 rounded-xl border border-white/5">
                        <div className="relative shrink-0">
                          <label className="w-10 h-10 rounded-lg bg-zinc-800 flex items-center justify-center cursor-pointer overflow-hidden relative group block">
                            {member.photoUrl ? (
                              <img src={member.photoUrl} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                            ) : (
                              <Camera className="w-4 h-4 text-zinc-500 md:group-hover:text-white" />
                            )}
                            <input 
                              type="file" 
                              accept="image/png,image/jpeg,image/webp,image/jpg,image/heic,image/heif,image/*" 
                              className="hidden" 
                              onChange={async (e) => {
                                const file = e.target.files?.[0];
                                if (file) {
                                  await openCropper(file, {
                                    title: 'Ajustar Foto Cuerpo Técnico',
                                    cropShape: 'round',
                                    onComplete: (cropped) => {
                                      const updated = [...technicalTeam];
                                      updated[idx].photoUrl = cropped;
                                      setTechnicalTeam(updated);
                                      closeCropper();
                                    }
                                  });
                                  e.target.value = '';
                                }
                              }}
                            />
                          </label>
                          {member.photoUrl && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                const updated = [...technicalTeam];
                                updated[idx].photoUrl = '';
                                setTechnicalTeam(updated);
                              }}
                              className="absolute -top-1.5 -right-1.5 p-0.5 bg-red-600 hover:bg-red-700 text-white rounded-full shadow-md z-10 transition-colors"
                              title={t('deletePhoto' as any) || 'Eliminar foto'}
                            >
                              <X className="w-2.5 h-2.5" />
                            </button>
                          )}
                        </div>
                        <div className="flex-1 grid grid-cols-2 gap-2">
                          <input 
                            type="text" 
                            value={member.name}
                            onChange={(e) => {
                              const updated = [...technicalTeam];
                              updated[idx].name = e.target.value;
                              setTechnicalTeam(updated);
                            }}
                            placeholder={t('playerName')}
                            className="bg-transparent border-none text-sm font-bold focus:ring-0 p-0 text-white"
                          />
                          <input 
                            type="text" 
                            value={member.role}
                            onChange={(e) => {
                              const updated = [...technicalTeam];
                              updated[idx].role = e.target.value;
                              setTechnicalTeam(updated);
                            }}
                            placeholder={t('role')}
                            className="bg-transparent border-none text-xs text-zinc-400 focus:ring-0 p-0"
                          />
                        </div>
                        <button 
                          type="button"
                          onClick={() => setTechnicalTeam(prev => prev.filter((_, i) => i !== idx))}
                          className="p-1 hover:bg-red-500/20 text-zinc-500 hover:text-red-500 rounded-lg transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                    <button 
                      type="button"
                      onClick={() => setTechnicalTeam(prev => [...prev, { id: Math.random().toString(36).substr(2, 9), name: '', role: '' }])}
                      className="w-full py-2 border border-dashed border-white/10 rounded-xl text-xs font-bold text-zinc-500 hover:text-white hover:border-white/20 transition-all flex items-center justify-center gap-2"
                    >
                      <Plus className="w-3 h-3" />
                      {t('addMember')}
                    </button>
                  </div>
                </div>
                
                <div className="flex items-center justify-between p-4 bg-black/20 rounded-2xl border border-white/5">
                  <div className="flex items-center gap-3">
                    <div className={cn(
                      "w-10 h-10 rounded-xl flex items-center justify-center",
                      isRivalTeam ? "bg-red-500/20 text-red-500" : "bg-emerald-500/20 text-emerald-400"
                    )}>
                      {isRivalTeam ? <Shield className="w-5 h-5" /> : <Building2 className="w-5 h-5" />}
                    </div>
                    <div>
                      <p className="text-sm font-bold">{isRivalTeam ? (t('rivalTeam') || 'Equipo Rival') : (t('teamBelongsToClub') || 'Equipo de mi Club')}</p>
                      <p className="text-[10px] text-zinc-500 uppercase">
                        {isRivalTeam 
                          ? 'Equipo rival de otra entidad deportiva' 
                          : (clubProfile.name ? `Equipo del club (${clubProfile.name})` : 'Equipo perteneciente a la estructura de mi club')}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-black text-zinc-400">{isRivalTeam ? 'Rival' : 'Club'}</span>
                    <button 
                      type="button"
                      onClick={() => setIsRivalTeam(!isRivalTeam)}
                      className={cn(
                        "w-12 h-6 rounded-full transition-all relative cursor-pointer",
                        isRivalTeam ? "bg-red-500" : "bg-emerald-500"
                      )}
                    >
                      <div className={cn(
                        "absolute top-1 w-4 h-4 bg-white rounded-full transition-all",
                        isRivalTeam ? "left-7" : "left-1"
                      )} />
                    </button>
                  </div>
                </div>

                {isRivalTeam && !isEditingTeam && (() => {
                  const myCategories = Array.from(new Set(teams.filter(t => !t.isRival && t.category).map(t => t.category!)));
                  return (
                    <div className="flex items-center justify-between p-4 bg-red-500/10 rounded-2xl border border-red-500/20">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-red-500/20 text-red-400 flex items-center justify-center shrink-0">
                          <Shield className="w-5 h-5" />
                        </div>
                        <div>
                          <p className="text-sm font-bold text-white">Generar categorías coincidentes</p>
                          <p className="text-[10px] text-zinc-400">
                            {myCategories.length > 0 
                              ? `Genera equipos para tus categorías (${myCategories.join(', ')})`
                              : 'Genera equipos rivales para las categorías principales'}
                          </p>
                        </div>
                      </div>
                      <button 
                        type="button"
                        onClick={() => setGenerateAllRivalCategories(!generateAllRivalCategories)}
                        className={cn(
                          "w-12 h-6 rounded-full transition-all relative shrink-0",
                          generateAllRivalCategories ? "bg-red-500" : "bg-zinc-700"
                        )}
                      >
                        <div className={cn(
                          "absolute top-1 w-4 h-4 bg-white rounded-full transition-all",
                          generateAllRivalCategories ? "left-7" : "left-1"
                        )} />
                      </button>
                    </div>
                  );
                })()}

                {/* Footer */}
                <div className="p-4 border-t border-white/10 bg-zinc-950/80 shrink-0 space-y-2">
                  <div className="flex gap-3">
                    <button 
                      type="button"
                      onClick={() => {
                        setIsAddingTeam(false);
                        setIsEditingTeam(null);
                        setNewTeamName('');
                        setNewTeamAlias('');
                        setNewTeamFcfClubId('');
                        setNewTeamFcfClubCode('');
                        setNewTeamFcfTeamId('');
                        setNewTeamFcfGroupId('');
                        setNewTeamVenue('');
                        setNewTeamCategory('Senior');
                        setNewTeamLetter('');
                        setGenerateAllRivalCategories(false);
                        setIsRivalTeam(false);
                        setIsTeamFavorite(false);
                        setTeamLogo(null);
                        setTechnicalTeam([]);
                      }}
                      className="flex-1 bg-zinc-800 hover:bg-zinc-700 text-white font-bold py-3 rounded-xl transition-all"
                    >
                      {t('cancel')}
                    </button>
                    <button 
                      type="submit"
                      disabled={!newTeamName.trim() || isUploadingImage || isSubmittingTeam}
                      className="flex-1 bg-emerald-500 hover:bg-emerald-400 text-black font-bold py-3 rounded-xl transition-all shadow-lg shadow-emerald-500/20 disabled:opacity-50"
                    >
                      {isUploadingImage || isSubmittingTeam ? t('processing') : t('accept')}
                    </button>
                  </div>

                  {isEditingTeam && (
                    <div className="pt-2">
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmation({
                            isOpen: true,
                            title: t('deleteTeam'),
                            message: t('deleteTeamConfirm'),
                            type: 'danger',
                            onConfirm: () => {
                              deleteTeam(isEditingTeam);
                              setIsAddingTeam(false);
                              setIsEditingTeam(null);
                            }
                          });
                        }}
                        className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl text-red-400 hover:text-red-300 bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 text-xs font-bold transition-all"
                      >
                        <Trash2 className="w-4 h-4" />
                        <span>{t('deleteTeam')}</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
