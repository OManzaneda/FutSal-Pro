import React, { useState, useEffect, useMemo } from 'react';
import { X, Trophy, Shield, Plus, Check, Filter, Search, Users, CheckSquare, Square, MapPin, Layers, Trash2, Calendar, Loader2 } from 'lucide-react';
import { 
  Competition, 
  Team, 
  getTeamDisplayName, 
  getTeamFullCategoryName,
  doesTeamMatchCategory,
  DEFAULT_TEAM_CATEGORIES,
  getNormalizedCategoryKey
} from '../types';
import { cn } from '../lib/utils';
import { FCF_SEASONS } from '../lib/fcfLookup.ts';
import { seasonYearToFcfTemporadaId } from '../lib/seasonUtils.ts';

interface CompetitionEditModalProps {
  isOpen: boolean;
  onClose: () => void;
  competition: Competition | null;
  teams: Team[];
  onSave: (name: string, teamId: string, participatingTeamIds: string[], id?: string, division?: string, temporadaId?: string, fcfUrl?: string, fcfGrupId?: string, fcfCompId?: string, category?: string, stage?: string) => Promise<void> | void;
  onQuickAddRivalTeam?: (name: string, category?: string) => Promise<Team> | Team;
  t?: (key: any) => string;
  onDelete?: (id: string) => void | Promise<void>;
  onOpenFcfImport?: () => void;
  onOpenFcfSearch?: () => void;
  isDeleting?: boolean;
}

export const CompetitionEditModal: React.FC<CompetitionEditModalProps> = ({
  isOpen,
  onClose,
  competition,
  teams,
  onSave,
  onQuickAddRivalTeam,
  t,
  onDelete,
  onOpenFcfImport,
  onOpenFcfSearch,
  isDeleting
}) => {
  const [compName, setCompName] = useState<string>('');
  const [division, setDivision] = useState<string>('');
  const [stage, setStage] = useState<string>('');
  const [category, setCategory] = useState<string>('ALL');
  const [selectedMyTeamId, setSelectedMyTeamId] = useState<string>('');
  const [selectedTeamIds, setSelectedTeamIds] = useState<Set<string>>(new Set());
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [selectedSeason, setSelectedSeason] = useState<string>('22');
  const [fcfUrl, setFcfUrl] = useState<string>('');
  const [fcfGrupId, setFcfGrupId] = useState<string>('');
  const [fcfCompId, setFcfCompId] = useState<string>('');

  // Quick add rival state
  const [showQuickAddRival, setShowQuickAddRival] = useState<boolean>(false);
  const [newRivalName, setNewRivalName] = useState<string>('');
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<boolean>(false);
  const [isAddingRivalLoading, setIsAddingRivalLoading] = useState<boolean>(false);

  // My team object
  const selectedMyTeam = useMemo(() => {
    return teams.find(t => t.id === selectedMyTeamId && !t.isRival) || null;
  }, [teams, selectedMyTeamId]);

  // Detected category of selected My Team
  const myTeamCategory = useMemo(() => {
    if (!selectedMyTeam) return '';
    return selectedMyTeam.category || getTeamFullCategoryName(selectedMyTeam);
  }, [selectedMyTeam]);

  // Valid selected team IDs (only IDs that exist in the teams array)
  const validSelectedTeamIds = useMemo(() => {
    const teamSet = new Set(teams.map(t => t.id));
    return Array.from(selectedTeamIds).filter(id => teamSet.has(id));
  }, [teams, selectedTeamIds]);

  // Synchronize initial state when modal opens
  useEffect(() => {
    if (!isOpen) return;

    if (competition) {
      setCompName(competition.name || '');
      setDivision(competition.division || '');
      setStage(competition.stage || '');
      const initSeason = seasonYearToFcfTemporadaId(competition.fcfSeasonId || competition.temporadaId || competition.season);
      setSelectedSeason(initSeason);
      setFcfGrupId(competition.fcfGrupId || '');
      setFcfCompId(competition.fcfCompId || '');
      setFcfUrl(competition.fcfUrl || (competition.fcfGrupId ? `https://www.fcf.cat/resultados/${initSeason}/futbol-sala/lliga/grup-${competition.fcfGrupId}` : ''));
      const teamId = competition.teamId || (teams || []).find(t => !t.isRival)?.id || '';
      setSelectedMyTeamId(teamId);

      const teamObj = (teams || []).find(t => t.id === teamId);
      const cat = competition.category || teamObj?.category || getTeamFullCategoryName(teamObj) || 'ALL';
      setCategory(cat);

      // Existing participating team IDs filtered to valid existing teams
      if (competition.participatingTeamIds && competition.participatingTeamIds.length > 0) {
        const validExisting = competition.participatingTeamIds.filter(id => (teams || []).some(t => t.id === id));
        setSelectedTeamIds(new Set(validExisting));
      } else {
        // Just select my team by default
        setSelectedTeamIds(new Set(teamId ? [teamId] : []));
      }
    } else {
      // New competition default
      const defaultTeam = (teams || []).find(t => !t.isRival);
      const defaultTeamId = defaultTeam?.id || '';
      setSelectedMyTeamId(defaultTeamId);
      setDivision('');
      setSelectedSeason('22');
      setFcfGrupId('');
      setFcfCompId('');
      setFcfUrl('');

      const cat = defaultTeam?.category || getTeamFullCategoryName(defaultTeam) || 'ALL';
      setCategory(cat);

      const defaultCompName = cat && cat !== 'ALL' ? `Liga ${cat}` : 'Nueva Liga';
      setCompName(defaultCompName);

      // Just select my team by default to fix the "counts 3 should be 1" bug
      setSelectedTeamIds(new Set(defaultTeamId ? [defaultTeamId] : []));
    }

    setSearchTerm('');
    setShowQuickAddRival(false);
    setNewRivalName('');
  }, [isOpen, competition, teams]);

  // Keyboard shortcut: Escape to close
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  // When My Team changes, update category and preselect matching teams if creating new
  const handleMyTeamChange = (newTeamId: string) => {
    setSelectedMyTeamId(newTeamId);
    const newTeam = (teams || []).find(t => t.id === newTeamId);
    const cat = newTeam?.category || getTeamFullCategoryName(newTeam) || 'ALL';
    setCategory(cat);

    // If name is default, adjust name according to category
    if (!competition || !compName || compName.startsWith('Liga ')) {
      setCompName(cat && cat !== 'ALL' ? `Liga ${cat}` : 'Nueva Liga');
    }

    // Auto-select teams of the new category
    if (cat && cat !== 'ALL') {
      const matchingIds = (teams || []).filter(t => doesTeamMatchCategory(t, cat)).map(t => t.id);
      setSelectedTeamIds(new Set(matchingIds));
    } else {
      // If no category, just select my team
      setSelectedTeamIds(new Set(newTeamId ? [newTeamId] : []));
    }
  };

  // Handle Competition Category manual change
  const handleCategoryChange = (newCat: string) => {
    setCategory(newCat);
    // Auto-select teams of the new category
    if (newCat && newCat !== 'ALL') {
      const matchingIds = (teams || []).filter(t => doesTeamMatchCategory(t, newCat)).map(t => t.id);
      // Ensure my team is always included if it exists
      if (selectedMyTeamId) matchingIds.push(selectedMyTeamId);
      setSelectedTeamIds(new Set(matchingIds));
    }
  };

  // Toggle single team selection
  const toggleTeamSelection = (teamId: string) => {
    setSelectedTeamIds(prev => {
      const next = new Set(prev);
      if (next.has(teamId)) {
        next.delete(teamId);
      } else {
        next.add(teamId);
      }
      return next;
    });
  };

  // Filtered teams shown in the selector grid
  const visibleTeams = useMemo(() => {
    let result = teams || [];

    // Filter by category
    if (category && category !== 'ALL') {
      result = result.filter(t => doesTeamMatchCategory(t, category));
    }

    // Filter by search term
    if (searchTerm.trim()) {
      const term = searchTerm.toLowerCase();
      result = result.filter(t => 
        t.name.toLowerCase().includes(term) || 
        (t.category && t.category.toLowerCase().includes(term))
      );
    }

    // Sort: My team first, then selected, then rivals alphabetically
    return [...result].sort((a, b) => {
      if (a.id === selectedMyTeamId) return -1;
      if (b.id === selectedMyTeamId) return 1;
      const aSel = selectedTeamIds.has(a.id);
      const bSel = selectedTeamIds.has(b.id);
      if (aSel && !bSel) return -1;
      if (!aSel && bSel) return 1;
      return a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
    });
  }, [teams, category, searchTerm, selectedMyTeamId, selectedTeamIds]);

  // Count of currently visible teams that are selected
  const visibleSelectedCount = useMemo(() => {
    return visibleTeams.filter(t => selectedTeamIds.has(t.id)).length;
  }, [visibleTeams, selectedTeamIds]);

  // Select all visible teams
  const handleSelectAllVisible = () => {
    setSelectedTeamIds(prev => {
      const next = new Set(prev);
      visibleTeams.forEach(t => next.add(t.id));
      return next;
    });
  };

  // Deselect all visible teams (keep my team selected)
  const handleDeselectAllVisible = () => {
    setSelectedTeamIds(prev => {
      const next = new Set(prev);
      visibleTeams.forEach(t => {
        if (t.id !== selectedMyTeamId) {
          next.delete(t.id);
        }
      });
      return next;
    });
  };

  // Handle quick adding a rival
  const handleCreateRival = async () => {
    if (!newRivalName.trim() || !onQuickAddRivalTeam) return;
    try {
      setIsAddingRivalLoading(true);
      const targetCategory = category !== 'ALL' ? category : myTeamCategory || undefined;
      const created = await onQuickAddRivalTeam(newRivalName.trim(), targetCategory);
      if (created && created.id) {
        setSelectedTeamIds(prev => {
          const next = new Set(prev);
          next.add(created.id);
          return next;
        });
      }
      setNewRivalName('');
      setShowQuickAddRival(false);
    } catch (err) {
      console.error('Error creating rival:', err);
    } finally {
      setIsAddingRivalLoading(false);
    }
  };

  // Submit modal
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!compName.trim()) return;

    // Filter valid team IDs from state
    const validSet = new Set(validSelectedTeamIds);
    if (selectedMyTeamId && teams.some(t => t.id === selectedMyTeamId)) {
      validSet.add(selectedMyTeamId);
    }

    await onSave(
      compName.trim(),
      selectedMyTeamId,
      Array.from(validSet),
      competition?.id,
      division.trim() || undefined,
      selectedSeason,
      fcfUrl.trim() || undefined,
      fcfGrupId.trim() || undefined,
      fcfCompId.trim() || undefined,
      category !== 'ALL' ? category : undefined,
      stage.trim() || undefined
    );
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[800] flex flex-col bg-zinc-950 text-white w-full h-full overflow-hidden animate-in fade-in duration-200">
      
      {/* Top Header Bar */}
      <div className="flex items-center justify-between px-4 sm:px-6 md:px-8 py-3.5 sm:py-4 bg-zinc-900/90 border-b border-white/10 shrink-0 z-10 backdrop-blur-md">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center border border-emerald-500/30 shrink-0">
            <Trophy className="w-5 h-5 sm:w-6 sm:h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg sm:text-2xl font-black text-white">
                {competition?.id ? 'Editar Competición' : 'Nueva Competición'}
              </h2>
              {division && (
                <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-500/15 border border-emerald-500/30 text-emerald-300">
                  <Layers className="w-3 h-3 text-emerald-400" />
                  {division}
                </span>
              )}
            </div>
            <p className="text-xs text-zinc-400 hidden xs:block">
              Configura el nombre, la división territorial, tu equipo y los clubes participantes.
            </p>
          </div>
        </div>

        <button 
          type="button" 
          onClick={onClose}
          className="p-2 sm:p-2.5 rounded-2xl bg-zinc-800 hover:bg-zinc-700 text-zinc-400 hover:text-white transition-all hover:scale-105 active:scale-95"
          title="Cerrar modal (Esc)"
        >
          <X className="w-5 h-5 sm:w-6 sm:h-6" />
        </button>
      </div>

      {/* Main Full-Screen Form */}
      <form onSubmit={handleSubmit} className="flex-1 flex flex-col min-h-0 overflow-hidden">
        
        {/* Scrollable Form Content */}
        <div className="flex-1 overflow-y-auto custom-scrollbar p-4 sm:p-6 md:p-8 space-y-6">
          <div className="max-w-6xl mx-auto space-y-6">
            
            {/* Card 1: Datos principales de la competición */}
            <div className="bg-zinc-900/80 border border-white/10 rounded-3xl p-4 sm:p-6 shadow-xl space-y-4">
              <div className="flex items-center justify-between pb-2 border-b border-white/5 flex-wrap gap-2">
                <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-emerald-400">
                  <Trophy className="w-4 h-4 text-emerald-400" />
                  <span>Información de la Competición</span>
                </div>
                  {/* Buttons removed as requested */}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
                {/* Nombre de la Competición */}
                <div className="space-y-1.5">
                  <label className="text-xs font-black text-zinc-300 uppercase tracking-wider flex items-center gap-1.5">
                    Nombre de la Competición *
                  </label>
                  <input 
                    type="text" 
                    value={compName}
                    onChange={(e) => setCompName(e.target.value)}
                    placeholder="Ej. Liga Cadete Primera"
                    className="w-full bg-black/60 border border-white/15 rounded-2xl px-4 py-3 text-sm font-bold text-white placeholder:text-zinc-600 focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 transition-all"
                    required
                  />
                </div>

                {/* Temporada */}
                <div className="space-y-1.5">
                  <label className="text-xs font-black text-zinc-300 uppercase tracking-wider flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-emerald-400" />
                    Temporada
                  </label>
                  <select
                    value={selectedSeason}
                    onChange={(e) => setSelectedSeason(e.target.value)}
                    className="w-full bg-black/60 border border-white/15 rounded-2xl px-4 py-3 text-sm font-bold text-white focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 transition-all appearance-none cursor-pointer"
                  >
                    {FCF_SEASONS.map(s => (
                      <option key={s.id} value={s.id}>{s.label.replace(' (Actual)', '')}</option>
                    ))}
                  </select>
                </div>

                {/* Categoría de la Competición */}
                <div className="space-y-1.5">
                  <label className="text-xs font-black text-zinc-300 uppercase tracking-wider flex items-center gap-1.5">
                    <Filter className="w-3.5 h-3.5 text-emerald-400" />
                    Categoría de Competición
                  </label>
                  <select
                    value={category}
                    onChange={(e) => handleCategoryChange(e.target.value)}
                    className="w-full bg-black/60 border border-white/15 rounded-2xl px-4 py-3 text-sm font-bold text-white focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 transition-all appearance-none cursor-pointer"
                  >
                    <option value="ALL">Todas las categorías</option>
                    {DEFAULT_TEAM_CATEGORIES.map(cat => (
                      <option key={cat} value={cat}>{cat}</option>
                    ))}
                    {category && category !== 'ALL' && !DEFAULT_TEAM_CATEGORIES.includes(category) && (
                      <option value={category}>{category}</option>
                    )}
                  </select>
                </div>

                {/* División Territorial */}
                <div className="space-y-1.5">
                  <label className="text-xs font-black text-zinc-300 uppercase tracking-wider flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-emerald-400" />
                    División Territorial (Zona física)
                  </label>
                  <input 
                    type="text" 
                    value={division}
                    onChange={(e) => setDivision(e.target.value)}
                    placeholder="Ej. Girona (Gir.), Barcelona (BCN), Lleida, Maresme..."
                    className="w-full bg-black/60 border border-white/15 rounded-2xl px-4 py-3 text-sm font-bold text-white placeholder:text-zinc-600 focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 transition-all"
                  />
                  <p className="text-[11px] text-zinc-500 font-medium">
                    Zona o región geográfica donde se juega físicamente. No debe ser una fase (ej. Fase previa).
                  </p>
                </div>

                {/* Fase de la Competición */}
                <div className="space-y-1.5">
                  <label className="text-xs font-black text-zinc-300 uppercase tracking-wider flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5 text-amber-400" />
                    Fase de la Competición (Opcional)
                  </label>
                  <input 
                    type="text" 
                    value={stage}
                    onChange={(e) => setStage(e.target.value)}
                    placeholder="Ej. Fase Prèvia, Lliga Regular, Fase Classificatòria..."
                    className="w-full bg-black/60 border border-white/15 rounded-2xl px-4 py-3 text-sm font-bold text-white placeholder:text-zinc-600 focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 transition-all"
                  />
                  <p className="text-[11px] text-zinc-500 font-medium">
                    Etapa del torneo (ej. Fase Prèvia, 1a Divisió, Lliga Regular).
                  </p>
                </div>

                {/* Mi Equipo (Club) */}
                <div className="space-y-1.5">
                  <label className="text-xs font-black text-zinc-300 uppercase tracking-wider flex items-center gap-1.5">
                    <Shield className="w-3.5 h-3.5 text-emerald-400" />
                    Mi Equipo (Club)
                  </label>
                  <select
                    value={selectedMyTeamId}
                    onChange={(e) => handleMyTeamChange(e.target.value)}
                    className="w-full bg-black/60 border border-white/15 rounded-2xl px-4 py-3 text-sm font-bold text-white focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 transition-all appearance-none cursor-pointer"
                  >
                    <option value="">-- Sin equipo local asignado --</option>
                    {(teams || []).filter(t => !t.isRival).map(team => (
                      <option key={team.id} value={team.id}>
                        {getTeamDisplayName(team)} {team.category ? `(${team.category}${team.letter ? ` ${team.letter}` : ''})` : ''}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Enlace/ID FCF (para actualización posterior) */}
                <div className="space-y-1.5 sm:col-span-2 md:col-span-3 lg:col-span-5">
                  <label className="text-xs font-black text-zinc-300 uppercase tracking-wider flex items-center gap-1.5">
                    🌐 Enlace FCF del Grupo (Opcional)
                  </label>
                  <input 
                    type="text" 
                    value={fcfUrl}
                    onChange={(e) => setFcfUrl(e.target.value)}
                    placeholder="Ej. https://www.fcf.cat/resultados/2025-2026/futbol-sala/lliga/grup-1234567"
                    className="w-full bg-black/60 border border-white/15 rounded-2xl px-4 py-3 text-sm font-bold text-white placeholder:text-zinc-600 focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 transition-all"
                  />
                  <p className="text-[10px] text-zinc-500">
                    Si guardas el enlace del grupo, podrás actualizar la clasificación, goleadores y partidos con un solo clic.
                  </p>
                </div>

                {/* Card 2: Campos de Identificación (IDs) de Competición y FCF */}
                <div className="space-y-3 sm:col-span-2 md:col-span-3 lg:col-span-5 pt-3 border-t border-white/5">
                  <span className="text-xs font-black text-emerald-400 uppercase tracking-wider block">
                    🔑 Identificadores del Sistema e ID de la FCF
                  </span>
                  <div className="grid grid-cols-1 xs:grid-cols-2 md:grid-cols-4 gap-3 bg-black/40 p-3.5 rounded-2xl border border-white/10">
                    <div>
                      <label className="text-[10px] font-bold text-zinc-400 uppercase block mb-1">ID Competición Local</label>
                      <div className="px-3 py-2 rounded-xl bg-zinc-950 border border-white/10 text-xs font-mono text-emerald-300 truncate">
                        {competition?.id || 'Auto-generado'}
                      </div>
                    </div>
                    <div>
                      <label className="text-[10px] font-bold text-zinc-400 uppercase block mb-1">ID Grupo FCF (fcfGrupId)</label>
                      <input 
                        type="text"
                        value={fcfGrupId}
                        onChange={(e) => setFcfGrupId(e.target.value)}
                        placeholder="Ej. 58162651"
                        className="w-full bg-zinc-950 border border-white/15 rounded-xl px-3 py-2 text-xs font-mono font-bold text-amber-300 placeholder:text-zinc-600 focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-bold text-zinc-400 uppercase block mb-1">ID Competición FCF (fcfCompId)</label>
                      <input 
                        type="text"
                        value={fcfCompId}
                        onChange={(e) => setFcfCompId(e.target.value)}
                        placeholder="Ej. 58162645"
                        className="w-full bg-zinc-950 border border-white/15 rounded-xl px-3 py-2 text-xs font-mono font-bold text-blue-300 placeholder:text-zinc-600 focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-bold text-zinc-400 uppercase block mb-1">ID Temporada FCF</label>
                      <div className="px-3 py-2 rounded-xl bg-zinc-950 border border-white/10 text-xs font-mono text-blue-400 font-bold">
                        Còdig: {selectedSeason} (20{parseInt(selectedSeason) + 2}-20{parseInt(selectedSeason) + 3})
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Card 3: Selección de Escudos de Equipos Participantes */}
            <div className="bg-zinc-900/80 border border-white/10 rounded-3xl p-4 sm:p-6 shadow-xl space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-white/5">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <div className="flex items-center gap-2">
                    <Users className="w-5 h-5 text-emerald-400" />
                    <span className="text-sm font-black uppercase tracking-wider text-white">
                      Equipos Participantes
                    </span>
                  </div>
                  <span className="px-3 py-1 rounded-full text-xs font-black bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 shadow-sm flex items-center gap-1.5">
                    {validSelectedTeamIds.length} seleccionados en total
                    {category !== 'ALL' && (
                      <span className="text-[10px] opacity-80 font-semibold border-l border-emerald-500/40 pl-1.5">
                        ({visibleSelectedCount} / {visibleTeams.length} en {category})
                      </span>
                    )}
                  </span>
                </div>

                {/* Botones de acción masiva + Quick Add Rival */}
                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={handleSelectAllVisible}
                    className="px-3 py-1.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 rounded-xl text-xs font-bold border border-white/10 transition-colors flex items-center gap-1.5"
                  >
                    <CheckSquare className="w-3.5 h-3.5 text-emerald-400" />
                    Seleccionar Visibles
                  </button>
                  <button
                    type="button"
                    onClick={handleDeselectAllVisible}
                    className="px-3 py-1.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded-xl text-xs font-bold border border-white/10 transition-colors flex items-center gap-1.5"
                  >
                    <Square className="w-3.5 h-3.5 text-zinc-400" />
                    Deseleccionar
                  </button>
                  {onQuickAddRivalTeam && (
                    <button
                      type="button"
                      onClick={() => setShowQuickAddRival(!showQuickAddRival)}
                      className="px-3 py-1.5 bg-emerald-500 hover:bg-emerald-400 text-black rounded-xl text-xs font-black transition-all flex items-center gap-1.5 shadow-md shadow-emerald-500/20 hover:scale-105 active:scale-95"
                    >
                      <Plus className="w-4 h-4" />
                      Nuevo Rival
                    </button>
                  )}
                </div>
              </div>

              {/* Quick Add Rival Form */}
              {showQuickAddRival && (
                <div className="p-4 bg-emerald-500/10 border border-emerald-500/30 rounded-2xl flex flex-col sm:flex-row items-center gap-3 animate-fadeIn">
                  <input
                    type="text"
                    value={newRivalName}
                    onChange={(e) => setNewRivalName(e.target.value)}
                    placeholder={`Nombre del nuevo rival (${category !== 'ALL' ? category : myTeamCategory || 'General'})...`}
                    className="flex-1 w-full bg-zinc-950 border border-white/15 rounded-xl px-4 py-2.5 text-sm font-bold text-white focus:outline-none focus:border-emerald-500"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleCreateRival();
                      }
                    }}
                  />
                  <div className="flex items-center gap-2 w-full sm:w-auto shrink-0">
                    <button
                      type="button"
                      onClick={handleCreateRival}
                      disabled={!newRivalName.trim() || isAddingRivalLoading}
                      className="flex-1 sm:flex-initial px-5 py-2.5 bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-black text-xs font-black rounded-xl transition-all shadow-md"
                    >
                      Guardar y Añadir
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowQuickAddRival(false)}
                      className="px-4 py-2.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs font-bold rounded-xl"
                    >
                      Cancelar
                    </button>
                  </div>
                </div>
              )}

              {/* Buscador de equipos */}
              <div className="relative">
                <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Buscar equipo por nombre o categoría..."
                  className="w-full bg-black/50 border border-white/10 rounded-2xl pl-10 pr-4 py-2.5 text-sm font-bold text-white focus:outline-none focus:border-emerald-500 transition-all placeholder:text-zinc-600"
                />
              </div>

              {/* Grid Ampliado de Escudos sin marcos pesados */}
              <div className="pt-2">
                {visibleTeams.length === 0 ? (
                  <div className="text-center py-16 bg-black/30 border border-white/5 rounded-2xl p-6 text-zinc-500 text-sm">
                    No hay equipos disponibles en esta categoría. Puedes crear un nuevo club rival rápidamente con el botón superior.
                  </div>
                ) : (
                  <div className="grid grid-cols-2 xs:grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-3 sm:gap-4">
                    {visibleTeams.map(t => {
                      const isSelected = selectedTeamIds.has(t.id);
                      const isMyTeam = t.id === selectedMyTeamId;
                      const catName = t.category || getTeamFullCategoryName(t);

                      return (
                        <div
                          key={t.id}
                          onClick={() => toggleTeamSelection(t.id)}
                          role="button"
                          tabIndex={0}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              toggleTeamSelection(t.id);
                            }
                          }}
                          className={cn(
                            "relative p-3.5 sm:p-4 rounded-2xl transition-all duration-150 flex flex-col items-center justify-between gap-2.5 cursor-pointer select-none group outline-none",
                            isSelected
                              ? "bg-emerald-500/15 text-white shadow-xl shadow-emerald-500/10 scale-[1.02] ring-2 ring-emerald-500/50"
                              : "bg-zinc-950/70 text-zinc-400 hover:text-white hover:bg-zinc-900/90"
                          )}
                        >
                          {/* Badge "Mi Equipo" */}
                          {isMyTeam && (
                            <span className="absolute top-2 left-2 px-2 py-0.5 rounded-md text-[9px] font-black uppercase tracking-wider bg-blue-500/20 text-blue-300 border border-blue-500/40 z-10">
                              Mi Club
                            </span>
                          )}

                          {/* Checkmark Top-Right Indicator */}
                          <div className={cn(
                            "absolute top-2 right-2 w-6 h-6 rounded-full flex items-center justify-center transition-all z-10",
                            isSelected 
                              ? "bg-emerald-500 text-black scale-100 shadow-md shadow-emerald-500/40" 
                              : "bg-zinc-800/80 text-zinc-500 border border-white/10 scale-90 group-hover:scale-100 group-hover:text-zinc-300"
                          )}>
                            <Check className="w-3.5 h-3.5 stroke-[3]" />
                          </div>

                          {/* Escudo Ampliado sin marcos pesados */}
                          <div className="w-20 h-20 sm:w-24 sm:h-24 flex items-center justify-center mt-1">
                            {t.logoUrl ? (
                              <img 
                                src={t.logoUrl} 
                                alt={t.name} 
                                className="w-full h-full object-contain drop-shadow-md group-hover:scale-110 transition-transform" 
                                referrerPolicy="no-referrer" 
                              />
                            ) : (
                              <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-zinc-800/80 flex items-center justify-center font-black text-base sm:text-lg text-emerald-400 shadow-inner">
                                {t.name.substring(0, 2).toUpperCase()}
                              </div>
                            )}
                          </div>

                          {/* Info del Equipo */}
                          <div className="w-full text-center space-y-0.5">
                            <span className="text-xs sm:text-sm font-extrabold leading-tight line-clamp-2 w-full text-white">
                              {getTeamDisplayName(t)}
                            </span>

                            {catName && (
                              <span className="block text-[10px] font-bold text-zinc-400 uppercase tracking-tight truncate w-full">
                                {catName}
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

          </div>
        </div>

        {/* Fixed Sticky Footer */}
        <div className="px-4 sm:px-6 md:px-8 py-4 bg-zinc-900/95 border-t border-white/10 flex flex-wrap items-center justify-between gap-4 shrink-0 backdrop-blur-md">
          <div className="flex items-center gap-2">
            {competition?.id && onDelete && (
              !showDeleteConfirm ? (
                <button
                  type="button"
                  onClick={() => setShowDeleteConfirm(true)}
                  className="px-4 py-2.5 bg-red-500/10 hover:bg-red-500 text-red-400 hover:text-white font-extrabold rounded-2xl transition-all text-xs sm:text-sm flex items-center gap-1.5 border border-red-500/20 active:scale-95 cursor-pointer"
                  title="Eliminar esta competición permanentemente"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Eliminar Competición</span>
                </button>
              ) : (
                <div className="flex items-center gap-2 bg-red-950/80 border border-red-500/50 p-1.5 rounded-2xl animate-fadeIn">
                  <span className="text-xs font-bold text-red-200 px-1.5">¿Eliminar esta competición?</span>
                  <button
                    type="button"
                    onClick={async () => {
                      await onDelete(competition.id);
                      onClose();
                    }}
                    disabled={isDeleting}
                    className="px-3 py-1.5 bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white font-black text-xs rounded-xl transition-all cursor-pointer shadow-md active:scale-95 flex items-center gap-2"
                  >
                    {isDeleting ? (
                      <>
                        <Loader2 className="w-3 h-3 animate-spin" />
                        Eliminando...
                      </>
                    ) : (
                      'Sí, eliminar'
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowDeleteConfirm(false)}
                    className="px-2.5 py-1.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 font-bold text-xs rounded-xl transition-all cursor-pointer"
                  >
                    Cancelar
                  </button>
                </div>
              )
            )}
            <div className="text-xs text-zinc-400 font-bold hidden md:block">
              {validSelectedTeamIds.length} equipos formarán parte de la competición
            </div>
          </div>

          <div className="flex items-center gap-3 w-full sm:w-auto ml-auto">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 sm:flex-initial px-6 py-3 bg-zinc-800 hover:bg-zinc-700 text-white font-bold rounded-2xl transition-all text-xs sm:text-sm"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={!compName.trim()}
              className="flex-1 sm:flex-initial px-8 py-3 bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-black font-black rounded-2xl transition-all shadow-xl shadow-emerald-500/20 text-xs sm:text-sm hover:scale-105 active:scale-95"
            >
              Guardar Competición ({validSelectedTeamIds.length} equipos)
            </button>
          </div>
        </div>

      </form>
    </div>
  );
};
