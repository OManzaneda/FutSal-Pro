import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  X, 
  Download, 
  Database, 
  Filter, 
  Users, 
  Shield, 
  Trophy, 
  Clock, 
  CheckSquare, 
  Square,
  Sparkles,
  Layers,
  LayoutGrid
} from 'lucide-react';
import { Team, Player, Competition, Match, Formation, doesTeamMatchCategory, extractCompetitionCategory, getTeamFullCategoryName } from '../types';
import { cn } from '../lib/utils';

interface SegmentedExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  teams: Team[];
  players: Player[];
  competitions: Competition[];
  matches: Match[];
  formations: Formation[];
  currentUser?: string;
  onExecuteExport?: (data: any, fileName: string) => void;
}

export function SegmentedExportModal({
  isOpen,
  onClose,
  teams = [],
  players = [],
  competitions = [],
  matches = [],
  formations = [],
  currentUser = '',
  onExecuteExport
}: SegmentedExportModalProps) {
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

  // Selected Category filter
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');

  // Included sections
  const [includeTeams, setIncludeTeams] = useState<boolean>(true);
  const [includePlayers, setIncludePlayers] = useState<boolean>(true);
  const [includeCompetitions, setIncludeCompetitions] = useState<boolean>(true);
  const [includeMatches, setIncludeMatches] = useState<boolean>(true);
  const [includeFormations, setIncludeFormations] = useState<boolean>(true);

  // Extract all available categories from teams and competitions
  const availableCategories = useMemo(() => {
    const catsSet = new Set<string>();
    const safeTeams = Array.isArray(teams) ? teams.filter(Boolean) : [];
    const safeComps = Array.isArray(competitions) ? competitions.filter(Boolean) : [];
    
    safeTeams.forEach(t => {
      if (!t) return;
      const cat = t.category || getTeamFullCategoryName(t);
      if (cat && typeof cat === 'string' && cat.trim()) catsSet.add(cat.trim());
    });

    safeComps.forEach(c => {
      if (!c) return;
      const cat = extractCompetitionCategory(c, safeTeams);
      if (cat && typeof cat === 'string' && cat.trim()) catsSet.add(cat.trim());
    });

    return Array.from(catsSet).sort();
  }, [teams, competitions]);

  // 1. Primary teams matching selectedCategory
  const primaryCategoryTeams = useMemo(() => {
    const safeTeams = Array.isArray(teams) ? teams.filter(Boolean) : [];
    if (selectedCategory === 'ALL') return safeTeams;
    return safeTeams.filter(t => t && doesTeamMatchCategory(t, selectedCategory));
  }, [teams, selectedCategory]);

  const primaryTeamIds = useMemo(() => {
    return new Set(primaryCategoryTeams.map(t => t.id).filter(Boolean));
  }, [primaryCategoryTeams]);

  // 2. Filtered Competitions
  const filteredCompetitions = useMemo(() => {
    const safeComps = Array.isArray(competitions) ? competitions.filter(Boolean) : [];
    const safeTeams = Array.isArray(teams) ? teams.filter(Boolean) : [];
    if (selectedCategory === 'ALL') return safeComps;

    return safeComps.filter(c => {
      if (!c) return false;
      const compCat = extractCompetitionCategory(c, safeTeams);
      if (compCat && compCat.trim()) {
        // If the competition has an explicit detected category, it MUST match selectedCategory!
        return doesTeamMatchCategory({ category: compCat }, selectedCategory);
      }
      
      // If competition has no explicit category string detected, check associated team or name or participating teams
      if (c.teamId && primaryTeamIds.has(c.teamId)) return true;
      if (c.name && doesTeamMatchCategory({ name: c.name }, selectedCategory)) return true;
      if (c.participatingTeamIds && Array.isArray(c.participatingTeamIds) && c.participatingTeamIds.some(id => primaryTeamIds.has(id))) return true;

      return false;
    });
  }, [competitions, selectedCategory, teams, primaryTeamIds]);

  const filteredCompIds = useMemo(() => {
    return new Set(filteredCompetitions.map(c => c.id).filter(Boolean));
  }, [filteredCompetitions]);

  // 3. Filtered Matches
  const filteredMatches = useMemo(() => {
    const safeMatches = Array.isArray(matches) ? matches.filter(Boolean) : [];
    const safeTeamsMap = new Map((Array.isArray(teams) ? teams.filter(Boolean) : []).map(t => [t.id, t]));

    if (selectedCategory === 'ALL') return safeMatches;

    return safeMatches.filter(m => {
      if (!m) return false;
      
      const teamAIsPrimary = m.teamAId ? primaryTeamIds.has(m.teamAId) : false;
      const teamBIsPrimary = m.teamBId ? primaryTeamIds.has(m.teamBId) : false;

      // If at least one team in the match is a primary category team, include match
      if (teamAIsPrimary || teamBIsPrimary) return true;

      // If match belongs to an exported competition AND both teams exist in safeTeams
      if (m.competitionId && filteredCompIds.has(m.competitionId)) {
        const teamA = m.teamAId ? safeTeamsMap.get(m.teamAId) : null;
        const teamB = m.teamBId ? safeTeamsMap.get(m.teamBId) : null;
        if (teamA && doesTeamMatchCategory(teamA, selectedCategory)) return true;
        if (teamB && doesTeamMatchCategory(teamB, selectedCategory)) return true;
      }

      return false;
    });
  }, [matches, selectedCategory, primaryTeamIds, filteredCompIds, teams]);

  // 4. Referenced Team IDs (include primary teams + any teams referenced in filteredMatches or filteredCompetitions)
  const filteredTeams = useMemo(() => {
    const safeTeams = Array.isArray(teams) ? teams.filter(Boolean) : [];
    if (selectedCategory === 'ALL') return safeTeams;

    const referencedTeamIds = new Set<string>(primaryTeamIds);

    // Collect team IDs from filtered matches
    filteredMatches.forEach(m => {
      if (m.teamAId) referencedTeamIds.add(m.teamAId);
      if (m.teamBId) referencedTeamIds.add(m.teamBId);
    });

    // Collect team IDs from filtered competitions
    filteredCompetitions.forEach(c => {
      if (c.teamId) referencedTeamIds.add(c.teamId);
      if (c.participatingTeamIds && Array.isArray(c.participatingTeamIds)) {
        c.participatingTeamIds.forEach(id => { if (id) referencedTeamIds.add(id); });
      }
    });

    return safeTeams.filter(t => t && t.id && referencedTeamIds.has(t.id));
  }, [teams, selectedCategory, primaryTeamIds, filteredMatches, filteredCompetitions]);

  const filteredTeamIds = useMemo(() => {
    return new Set(filteredTeams.map(t => t.id).filter(Boolean));
  }, [filteredTeams]);

  // 5. Filtered Players
  const filteredPlayers = useMemo(() => {
    const safePlayers = Array.isArray(players) ? players.filter(Boolean) : [];
    if (selectedCategory === 'ALL') return safePlayers;
    return safePlayers.filter(p => 
      p && (
        (p.teamId && filteredTeamIds.has(p.teamId)) || 
        (p.originalTeamId && filteredTeamIds.has(p.originalTeamId))
      )
    );
  }, [players, selectedCategory, filteredTeamIds]);

  // 6. Filtered Formations
  const filteredFormations = useMemo(() => {
    const safeFormations = Array.isArray(formations) ? formations.filter(Boolean) : [];
    if (selectedCategory === 'ALL') return safeFormations;
    return safeFormations.filter(f => f && (!f.teamId || f.teamId === 'global' || filteredTeamIds.has(f.teamId)));
  }, [formations, selectedCategory, filteredTeamIds]);

  // Final count of exported items
  const exportCounts = useMemo(() => {
    return {
      teams: includeTeams ? filteredTeams.length : 0,
      players: includePlayers ? filteredPlayers.length : 0,
      competitions: includeCompetitions ? filteredCompetitions.length : 0,
      matches: includeMatches ? filteredMatches.length : 0,
      formations: includeFormations ? filteredFormations.length : 0,
    };
  }, [
    includeTeams, filteredTeams,
    includePlayers, filteredPlayers,
    includeCompetitions, filteredCompetitions,
    includeMatches, filteredMatches,
    includeFormations, filteredFormations
  ]);

  const totalExportedItems = useMemo(() => {
    return exportCounts.teams + exportCounts.players + exportCounts.competitions + exportCounts.matches + exportCounts.formations;
  }, [exportCounts]);

  const handleExport = () => {
    const now = new Date().toISOString();
    const dateStr = now.split('T')[0];

    const finalTeams = includeTeams ? filteredTeams : [];
    const finalPlayers = includePlayers ? filteredPlayers : [];
    const finalCompetitions = includeCompetitions ? filteredCompetitions : [];
    const finalMatches = includeMatches ? filteredMatches : [];
    const finalFormations = includeFormations ? filteredFormations : [];

    const isFullExport = selectedCategory === 'ALL' && includeTeams && includePlayers && includeCompetitions && includeMatches && includeFormations;

    const data = {
      version: '1.2.0',
      exportType: isFullExport ? 'full' : 'segmented',
      categoryFilter: selectedCategory,
      exportedSections: {
        teams: includeTeams,
        players: includePlayers,
        competitions: includeCompetitions,
        matches: includeMatches,
        formations: includeFormations,
      },
      teams: finalTeams,
      players: finalPlayers,
      competitions: finalCompetitions,
      matches: finalMatches,
      history: finalMatches,
      formations: finalFormations,
      timestamp: now,
      user: currentUser || 'FutSalApp'
    };

    // Construct filename
    const catPart = selectedCategory === 'ALL' ? 'Completo' : selectedCategory.replace(/[^a-zA-Z0-9_\-]/g, '_');
    const userPart = currentUser ? `-${currentUser.replace(/\s+/g, '_')}` : '';
    const fileName = `FutSalApp-${catPart}${userPart}-${dateStr}.json`;

    if (onExecuteExport) {
      onExecuteExport(data, fileName);
    } else {
      // Default direct browser download
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    }

    onClose();
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[800] bg-zinc-950 flex flex-col w-full h-full overflow-hidden text-white font-sans">
        {/* Header */}
        <div className="p-4 sm:p-6 border-b border-white/10 flex items-center justify-between bg-zinc-900 shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400">
              <Database className="w-5 h-5 sm:w-6 sm:h-6" />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-black text-white flex items-center gap-2">
                <span>Exportación Segmentada</span>
                <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                  NUEVO
                </span>
              </h3>
              <p className="text-xs text-zinc-400 font-medium">
                Selecciona categoría y bloques para compartir o respaldar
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
          <div className="w-full max-w-4xl mx-auto p-4 sm:p-6 space-y-5 text-left flex-1">
            {/* 1. Categoría Selector */}
            <div className="space-y-3 bg-black/40 border border-white/5 rounded-2xl p-4">
              <label className="text-xs font-black uppercase tracking-wider text-emerald-400 flex items-center gap-2">
                <Filter className="w-4 h-4" />
                <span>1. Filtrar por Categoría</span>
              </label>

              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setSelectedCategory('ALL')}
                  className={cn(
                    "px-4 py-2 rounded-xl text-xs font-black transition-all cursor-pointer border flex items-center gap-1.5",
                    selectedCategory === 'ALL'
                      ? "bg-emerald-500 border-emerald-500 text-black shadow-md shadow-emerald-500/10 scale-[1.02]"
                      : "bg-zinc-950/70 hover:bg-zinc-900 border-white/10 text-zinc-400 hover:text-white"
                  )}
                >
                  🌟 Todas
                </button>
                {availableCategories.map((cat) => {
                  const isActive = selectedCategory === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setSelectedCategory(cat)}
                      className={cn(
                        "px-4 py-2 rounded-xl text-xs font-black transition-all cursor-pointer border flex items-center gap-1.5 uppercase",
                        isActive
                          ? "bg-emerald-500 border-emerald-500 text-black shadow-md shadow-emerald-500/10 scale-[1.02]"
                          : "bg-zinc-950/70 hover:bg-zinc-900 border-white/10 text-zinc-400 hover:text-white"
                      )}
                    >
                      📂 {cat}
                    </button>
                  );
                })}
              </div>

              <p className="text-[11px] text-zinc-400 font-medium pt-1">
                {selectedCategory === 'ALL'
                  ? 'Se incluirán todos los datos registrados sin distinción de categoría.'
                  : `Se exportarán únicamente los elementos asociados a la categoría "${selectedCategory}".`}
              </p>
            </div>

            {/* 2. Secciones a incluir */}
            <div className="space-y-3">
              <div className="flex items-center justify-between px-1">
                <label className="text-xs font-black uppercase tracking-wider text-zinc-300 flex items-center gap-2">
                  <Layers className="w-4 h-4 text-emerald-400" />
                  <span>2. Bloques de Información</span>
                </label>
                <button
                  type="button"
                  onClick={() => {
                    const allChecked = includeTeams && includePlayers && includeCompetitions && includeMatches && includeFormations;
                    setIncludeTeams(!allChecked);
                    setIncludePlayers(!allChecked);
                    setIncludeCompetitions(!allChecked);
                    setIncludeMatches(!allChecked);
                    setIncludeFormations(!allChecked);
                  }}
                  className="text-[10px] font-bold text-emerald-400 hover:underline cursor-pointer"
                >
                  {includeTeams && includePlayers && includeCompetitions && includeMatches && includeFormations ? 'Desmarcar todo' : 'Marcar todo'}
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {/* Checkbox Equipos */}
                <div
                  onClick={() => setIncludeTeams(!includeTeams)}
                  className={`p-3 rounded-2xl border transition-all cursor-pointer flex items-center justify-between ${
                    includeTeams
                      ? 'bg-emerald-500/10 border-emerald-500/40 text-white'
                      : 'bg-black/30 border-white/5 text-zinc-500'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Shield className={`w-4 h-4 shrink-0 ${includeTeams ? 'text-blue-400' : 'text-zinc-600'}`} />
                    <div>
                      <p className="text-xs font-bold truncate">Equipos</p>
                      <p className="text-[10px] opacity-70 font-mono">{filteredTeams.length} elementos</p>
                    </div>
                  </div>
                  {includeTeams ? <CheckSquare className="w-4 h-4 text-emerald-400 shrink-0" /> : <Square className="w-4 h-4 shrink-0" />}
                </div>

                {/* Checkbox Jugadores */}
                <div
                  onClick={() => setIncludePlayers(!includePlayers)}
                  className={`p-3 rounded-2xl border transition-all cursor-pointer flex items-center justify-between ${
                    includePlayers
                      ? 'bg-emerald-500/10 border-emerald-500/40 text-white'
                      : 'bg-black/30 border-white/5 text-zinc-500'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Users className={`w-4 h-4 shrink-0 ${includePlayers ? 'text-purple-400' : 'text-zinc-600'}`} />
                    <div>
                      <p className="text-xs font-bold truncate">Jugadores / Plantillas</p>
                      <p className="text-[10px] opacity-70 font-mono">{filteredPlayers.length} elementos</p>
                    </div>
                  </div>
                  {includePlayers ? <CheckSquare className="w-4 h-4 text-emerald-400 shrink-0" /> : <Square className="w-4 h-4 shrink-0" />}
                </div>

                {/* Checkbox Competiciones */}
                <div
                  onClick={() => setIncludeCompetitions(!includeCompetitions)}
                  className={`p-3 rounded-2xl border transition-all cursor-pointer flex items-center justify-between ${
                    includeCompetitions
                      ? 'bg-emerald-500/10 border-emerald-500/40 text-white'
                      : 'bg-black/30 border-white/5 text-zinc-500'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Trophy className={`w-4 h-4 shrink-0 ${includeCompetitions ? 'text-amber-400' : 'text-zinc-600'}`} />
                    <div>
                      <p className="text-xs font-bold truncate">Competiciones</p>
                      <p className="text-[10px] opacity-70 font-mono">{filteredCompetitions.length} elementos</p>
                    </div>
                  </div>
                  {includeCompetitions ? <CheckSquare className="w-4 h-4 text-emerald-400 shrink-0" /> : <Square className="w-4 h-4 shrink-0" />}
                </div>

                {/* Checkbox Partidos */}
                <div
                  onClick={() => setIncludeMatches(!includeMatches)}
                  className={`p-3 rounded-2xl border transition-all cursor-pointer flex items-center justify-between ${
                    includeMatches
                      ? 'bg-emerald-500/10 border-emerald-500/40 text-white'
                      : 'bg-black/30 border-white/5 text-zinc-500'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Clock className={`w-4 h-4 shrink-0 ${includeMatches ? 'text-emerald-400' : 'text-zinc-600'}`} />
                    <div>
                      <p className="text-xs font-bold truncate">Partidos e Histórico</p>
                      <p className="text-[10px] opacity-70 font-mono">{filteredMatches.length} elementos</p>
                    </div>
                  </div>
                  {includeMatches ? <CheckSquare className="w-4 h-4 text-emerald-400 shrink-0" /> : <Square className="w-4 h-4 shrink-0" />}
                </div>

                {/* Checkbox Formaciones */}
                <div
                  onClick={() => setIncludeFormations(!includeFormations)}
                  className={`p-3 rounded-2xl border transition-all cursor-pointer flex items-center justify-between sm:col-span-2 ${
                    includeFormations
                      ? 'bg-emerald-500/10 border-emerald-500/40 text-white'
                      : 'bg-black/30 border-white/5 text-zinc-500'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <LayoutGrid className={`w-4 h-4 shrink-0 ${includeFormations ? 'text-cyan-400' : 'text-zinc-600'}`} />
                    <div>
                      <p className="text-xs font-bold truncate">Formaciones y Tácticas</p>
                      <p className="text-[10px] opacity-70 font-mono">{filteredFormations.length} elementos</p>
                    </div>
                  </div>
                  {includeFormations ? <CheckSquare className="w-4 h-4 text-emerald-400 shrink-0" /> : <Square className="w-4 h-4 shrink-0" />}
                </div>
              </div>
            </div>

            {/* Resumen del paquete a exportar */}
            <div className="p-3.5 bg-zinc-950 border border-white/10 rounded-2xl flex items-center justify-between">
              <div className="space-y-0.5">
                <span className="text-[10px] font-extrabold uppercase tracking-widest text-zinc-400">
                  Resumen de exportación
                </span>
                <p className="text-xs font-bold text-white flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Total: {totalExportedItems} elementos incluidos</span>
                </p>
              </div>
              <div className="text-right">
                <span className="text-[10px] font-bold px-2 py-1 rounded-lg bg-zinc-800 text-zinc-300 border border-white/10 font-mono">
                  {selectedCategory === 'ALL' ? 'FULL JSON' : `CAT: ${selectedCategory}`}
                </span>
              </div>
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
          <button
            type="button"
            onClick={handleExport}
            disabled={totalExportedItems === 0}
            className="px-5 py-2.5 rounded-xl text-xs font-black bg-emerald-500 hover:bg-emerald-400 text-black transition-all shadow-lg shadow-emerald-500/20 flex items-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <Download className="w-4 h-4 stroke-[2.5]" />
            <span>Exportar JSON ({totalExportedItems})</span>
          </button>
        </div>
      </div>
    </AnimatePresence>
  );
}
