import React, { useState, useEffect, useMemo } from 'react';
import { X, Calendar, Trophy, ArrowLeftRight, Plus, Check, Shield, Hash, Coffee, Trash2, Filter, Clock } from 'lucide-react';
import { 
  Match, 
  Team, 
  Competition, 
  getTeamDisplayName, 
  extractCompetitionCategory,
  doesTeamMatchCategory,
  DEFAULT_TEAM_CATEGORIES,
  buildCategoryFilterOptions,
  doesCompetitionMatchCategoryFilter,
  formatTeamLocation
} from '../types';
import { cn, normalizeMatchDate } from '../lib/utils';
import { TeamCrest } from './TeamCrest';
import { TeamCustomSelect } from './TeamCustomSelect';
import { useTranslation } from '../translations';

interface CompetitionMatchModalProps {
  isOpen: boolean;
  onClose: () => void;
  competition: Competition | null;
  competitions: Competition[];
  teams: Team[];
  initialMatch?: Match | null;
  onSaveMatch: (match: Match) => Promise<void> | void;
  onDeleteMatch?: (match: Match) => void;
  onOpenCreateTeam?: () => void;
  onQuickAddRivalTeam?: (name: string, category?: string) => Promise<Team> | Team;
}

export const CompetitionMatchModal: React.FC<CompetitionMatchModalProps> = ({
  isOpen,
  onClose,
  competition,
  competitions,
  teams,
  initialMatch,
  onSaveMatch,
  onDeleteMatch,
  onOpenCreateTeam,
  onQuickAddRivalTeam
}) => {
  const { t } = useTranslation();

  // Selected competition
  const [selectedCompId, setSelectedCompId] = useState<string>('');

  // Mode: regular match vs rest day (jornada de descanso)
  const [isRestMode, setIsRestMode] = useState<boolean>(false);

  // Match info
  const [jornadaTitle, setJornadaTitle] = useState<string>('Jornada 1');
  const [matchDate, setMatchDate] = useState<string>(() => new Date().toISOString().split('T')[0]);
  const [teamAId, setTeamAId] = useState<string>('');
  const [teamBId, setTeamBId] = useState<string>('');
  const [location, setLocation] = useState<string>('');
  const [matchTime, setMatchTime] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [scoreA, setScoreA] = useState<string>('');
  const [scoreB, setScoreB] = useState<string>('');
  const [matchStatus, setMatchStatus] = useState<string>('SCHEDULED');

  // Selector de categoría manual / sincronizado con el campeonato
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');

  // Número de jornadas configurables para el acceso rápido
  const [numJornadas, setNumJornadas] = useState<number>(() => {
    const saved = localStorage.getItem('futsal_num_jornadas');
    return saved ? parseInt(saved, 10) : 14;
  });

  const handleNumJornadasChange = (val: number) => {
    const clamped = Math.max(1, Math.min(50, val));
    setNumJornadas(clamped);
    localStorage.setItem('futsal_num_jornadas', clamped.toString());
  };

  // Quick rival creator inline fallback
  const [showQuickAddRival, setShowQuickAddRival] = useState<'A' | 'B' | null>(null);
  const [newRivalName, setNewRivalName] = useState<string>('');

  // Active editing match ID (cleared on "Guardar y continuar" so next match gets a unique ID)
  const [activeEditingMatchId, setActiveEditingMatchId] = useState<string | null>(null);
  const [saveSuccessMessage, setSaveSuccessMessage] = useState<string | null>(null);

  const currentComp = useMemo(() => {
    return competitions.find(c => c.id === selectedCompId) || competition || competitions[0] || null;
  }, [competitions, selectedCompId, competition]);

  // Category of current competition
  const compCategory = useMemo(() => {
    return extractCompetitionCategory(currentComp, teams);
  }, [currentComp, teams]);

  // Lock body scroll when modal is open
  useEffect(() => {
    if (isOpen) {
      const origOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = origOverflow;
      };
    }
  }, [isOpen]);

  // Distinct categories available in database for filtering dropdown
  const availableCategories = useMemo(() => {
    const set = new Set<string>();
    DEFAULT_TEAM_CATEGORIES.forEach(c => set.add(c));
    teams.forEach(t => {
      if (t.category) set.add(t.category);
    });
    return Array.from(set);
  }, [teams]);

  // Sincronizar la categoría por defecto cuando cambia la competición
  useEffect(() => {
    if (!currentComp) return;
    const cat = extractCompetitionCategory(currentComp, teams);
    setSelectedCategory(cat || 'ALL');
  }, [currentComp, teams]);

  // Active effective category to filter teams
  const effectiveCategory = useMemo(() => {
    return selectedCategory || 'ALL';
  }, [selectedCategory]);

  // Teams automatically filtered by championship category and/or participatingTeamIds
  const filteredTeams = useMemo(() => {
    // 1. If currentComp has participatingTeamIds defined and not empty, show ONLY those teams
    if (currentComp?.participatingTeamIds && currentComp.participatingTeamIds.length > 0) {
      const partic = teams.filter(t => currentComp.participatingTeamIds!.includes(t.id));
      if (partic.length > 0) {
        // Also ensure the host team is included if defined
        if (currentComp.teamId && !partic.some(t => t.id === currentComp.teamId)) {
          const hostTeam = teams.find(t => t.id === currentComp.teamId);
          if (hostTeam) {
            return [hostTeam, ...partic];
          }
        }
        return partic;
      }
    }

    // 2. Otherwise, filter strictly by the active category selected in the dropdown
    if (effectiveCategory && effectiveCategory !== 'ALL' && effectiveCategory !== 'Sin categoría') {
      return teams.filter(t => doesTeamMatchCategory(t, effectiveCategory));
    }

    return teams;
  }, [teams, currentComp, effectiveCategory]);

  // Alphabetically sorted teams (top-to-bottom)
  const allSortedTeams = useMemo(() => {
    return [...filteredTeams].sort((a, b) => 
      getTeamDisplayName(a).localeCompare(getTeamDisplayName(b), 'es', { sensitivity: 'base' })
    );
  }, [filteredTeams]);

  const categoryFilterOptions = useMemo(() => {
    return buildCategoryFilterOptions(teams, t, competitions);
  }, [teams, t, competitions]);

  const filteredCompetitions = useMemo(() => {
    if (!Array.isArray(competitions)) return [];
    if (!selectedCategory || selectedCategory === 'ALL' || selectedCategory === 'Sin categoría') {
      return competitions;
    }
    const matchingOpt = categoryFilterOptions.find(o => 
      o.category.toLowerCase() === selectedCategory.toLowerCase() || 
      o.id.toLowerCase() === selectedCategory.toLowerCase() ||
      o.label.toLowerCase() === selectedCategory.toLowerCase()
    );
    const filterId = matchingOpt ? matchingOpt.id : `cat:${selectedCategory}`;

    const filtered = competitions.filter(c => 
      doesCompetitionMatchCategoryFilter(c, filterId, categoryFilterOptions, teams)
    );

    if (selectedCompId) {
      const currentComp = competitions.find(c => c.id === selectedCompId);
      if (currentComp && !filtered.some(c => c.id === currentComp.id)) {
        return [currentComp, ...filtered];
      }
    }

    return filtered;
  }, [competitions, selectedCategory, categoryFilterOptions, teams, selectedCompId]);

  // Reset or initialize state on open
  useEffect(() => {
    if (!isOpen) return;

    if (initialMatch) {
      setActiveEditingMatchId(initialMatch.id);
      const matchCompId = initialMatch.competitionId || competition?.id || (competitions[0]?.id || '');
      setSelectedCompId(matchCompId);

      const isRest = Boolean(initialMatch.isRestDay || initialMatch.status === 'REST');
      setIsRestMode(isRest);

      setJornadaTitle(initialMatch.eventTitle || 'Jornada 1');
      setMatchDate(normalizeMatchDate(initialMatch.date, true));
      setTeamAId(initialMatch.teamAId || '');
      setTeamBId(initialMatch.teamBId || '');
      setLocation(initialMatch.location || '');
      const initKickoff = initialMatch.time || '';
      setMatchTime(initKickoff);
      setNotes(initialMatch.notes || '');
      setScoreA(initialMatch.scoreA !== undefined && initialMatch.scoreA !== null ? String(initialMatch.scoreA) : '');
      setScoreB(initialMatch.scoreB !== undefined && initialMatch.scoreB !== null ? String(initialMatch.scoreB) : '');
      setMatchStatus(initialMatch.status || (initialMatch.scoreA !== undefined && initialMatch.scoreB !== undefined ? 'FINISHED' : 'SCHEDULED'));
      
      const matchedCat = initialMatch.competitionCategory || extractCompetitionCategory(competitions.find(c => c.id === matchCompId) || competition, teams);
      setSelectedCategory(matchedCat || 'ALL');
    } else {
      setActiveEditingMatchId(null);
      const activeComp = competition || competitions[0];
      const compId = activeComp?.id || '';
      setSelectedCompId(compId);
      setIsRestMode(false);

      setJornadaTitle('Jornada 1');
      setMatchDate(new Date().toISOString().split('T')[0]);
      setLocation('');
      setMatchTime('');
      setScoreA('');
      setScoreB('');
      setMatchStatus('SCHEDULED');
      
      const newCat = extractCompetitionCategory(activeComp, teams);
      setSelectedCategory(newCat || 'ALL');
      
      let candidateTeams = teams;
      if (activeComp?.participatingTeamIds && activeComp.participatingTeamIds.length > 0) {
        const partic = teams.filter(t => activeComp.participatingTeamIds!.includes(t.id));
        if (partic.length > 0) candidateTeams = partic;
      } else if (newCat && newCat !== 'ALL') {
        const catTeams = teams.filter(t => doesTeamMatchCategory(t, newCat));
        if (catTeams.length > 0) candidateTeams = catTeams;
      }

      let defaultTeamA = activeComp?.teamId || '';
      if (!defaultTeamA || !candidateTeams.some(t => t.id === defaultTeamA)) {
        defaultTeamA = candidateTeams.find(t => !t.isRival)?.id || candidateTeams[0]?.id || '';
      }
      
      const defaultTeamB = candidateTeams.find(t => t.id !== defaultTeamA)?.id || '';
      
      setTeamAId(defaultTeamA);
      setTeamBId(defaultTeamB);
      const teamAObj = teams.find(t => t.id === defaultTeamA);
      setLocation(formatTeamLocation(teamAObj));
      setNotes('');
    }
    setShowQuickAddRival(null);
    setNewRivalName('');
    setSaveSuccessMessage(null);
  }, [isOpen, initialMatch, competition, competitions, teams]);

  // Competition change handler
  const handleCompetitionChange = (newCompId: string) => {
    setSelectedCompId(newCompId);
    const newComp = competitions.find(c => c.id === newCompId);
    const newCat = extractCompetitionCategory(newComp, teams);

    setSelectedCategory(newCat || 'ALL');

    let candidateTeams = teams;
    if (newComp?.participatingTeamIds && newComp.participatingTeamIds.length > 0) {
      const partic = teams.filter(t => newComp.participatingTeamIds!.includes(t.id));
      if (partic.length > 0) candidateTeams = partic;
    } else if (newCat && newCat !== 'ALL') {
      const catTeams = teams.filter(t => doesTeamMatchCategory(t, newCat));
      if (catTeams.length > 0) candidateTeams = catTeams;
    }

    let nextTeamA = newComp?.teamId || '';
    if (!nextTeamA || !candidateTeams.some(t => t.id === nextTeamA)) {
      nextTeamA = candidateTeams.find(t => !t.isRival)?.id || candidateTeams[0]?.id || '';
    }
    const nextTeamB = candidateTeams.find(t => t.id !== nextTeamA)?.id || '';

    setTeamAId(nextTeamA);
    setTeamBId(nextTeamB);
  };

  if (!isOpen) return null;

  const teamA = teams.find(t => t.id === teamAId);
  const teamB = teams.find(t => t.id === teamBId);

  const getTeamCategory = (team?: Team | null): string => {
    if (!team) return '';
    if (team.category) return team.category;
    const matchCat = team.name.match(/(Escoleta|Prebenjamín|Benjamín|Alevín|Infantil|Cadete|Juvenil|Senior|Femenino|Senior Femenino|Veteranos)/i);
    return matchCat ? matchCat[1] : '';
  };

  // Colores estándar de partidos: Azul Local (#3b82f6) / Rojo Visitante (#ef4444)
  const colorA = '#3b82f6';
  const colorB = '#ef4444';

  // Swap teams
  const handleSwapTeams = () => {
    setTeamAId(teamBId);
    setTeamBId(teamAId);
  };

  // Trigger create team
  const handleTriggerCreateTeam = (target: 'A' | 'B') => {
    if (onOpenCreateTeam) {
      onOpenCreateTeam();
    } else if (onQuickAddRivalTeam) {
      setShowQuickAddRival(target);
    }
  };

  // Quick add rival handler
  const handleCreateRival = async (target: 'A' | 'B') => {
    const trimmed = newRivalName.trim();
    if (!trimmed) return;

    if (onQuickAddRivalTeam) {
      const targetCategory = effectiveCategory !== 'ALL' ? effectiveCategory : compCategory || undefined;
      const created = await onQuickAddRivalTeam(trimmed, targetCategory);
      if (created?.id) {
        if (target === 'A') setTeamAId(created.id);
        else setTeamBId(created.id);
      }
    }
    setShowQuickAddRival(null);
    setNewRivalName('');
  };

  // Build match object
  const buildMatchObject = (): Match => {
    const matchId = activeEditingMatchId || `match_comp_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const isMyTeamLocal = currentComp?.teamId ? teamAId === currentComp.teamId : !teamA?.isRival;

    if (isRestMode) {
      return {
        id: matchId,
        teamAId: teamAId,
        teamBId: '',
        scoreA: 0,
        scoreB: 0,
        status: 'REST',
        isRestDay: true,
        duration: 0,
        globalDuration: 0,
        events: [],
        lineupA: [],
        lineupB: [],
        currentPeriod: 1,
        eventType: 'LIGA',
        eventTitle: jornadaTitle.trim() ? `${jornadaTitle.trim()} (Descanso)` : 'Jornada de Descanso',
        competitionId: selectedCompId || currentComp?.id,
        competitionCategory: effectiveCategory !== 'ALL' ? effectiveCategory : undefined,
        date: matchDate,
        location: location.trim() || undefined,
        notes: notes.trim() || undefined,
        isMyTeamLocal: true,
        userId: currentComp?.userId || 'offline'
      };
    }

    const hasScores = scoreA.trim() !== '' && scoreB.trim() !== '';
    const numScoreA = scoreA.trim() !== '' ? Number(scoreA) : undefined;
    const numScoreB = scoreB.trim() !== '' ? Number(scoreB) : undefined;
    const resolvedStatus = hasScores 
      ? (matchStatus === 'POSTPONED' ? 'POSTPONED' : 'FINISHED') 
      : (matchStatus as any || 'SCHEDULED');

    return {
      id: matchId,
      teamAId: teamAId,
      teamBId: teamBId,
      scoreA: numScoreA,
      scoreB: numScoreB,
      status: resolvedStatus,
      isRestDay: false,
      duration: initialMatch?.duration || 0,
      globalDuration: initialMatch?.globalDuration || 0,
      events: initialMatch?.events || [],
      lineupA: initialMatch?.lineupA || [],
      lineupB: initialMatch?.lineupB || [],
      currentPeriod: initialMatch?.currentPeriod || 1,
      eventType: 'LIGA',
      eventTitle: jornadaTitle.trim() || 'Jornada 1',
      competitionId: selectedCompId || currentComp?.id,
      competitionCategory: effectiveCategory !== 'ALL' ? effectiveCategory : undefined,
      date: matchDate,
      time: matchTime || undefined,
      convocationTime: undefined,
      location: location.trim() || undefined,
      notes: notes.trim() || undefined,
      isMyTeamLocal,
      userId: currentComp?.userId || 'offline'
    };
  };

  const handleSave = async (andAddAnother: boolean = false) => {
    if (!teamAId) return;
    if (!isRestMode && (!teamBId || teamAId === teamBId)) return;

    const matchToSave = buildMatchObject();
    await onSaveMatch(matchToSave);

    if (andAddAnother) {
      // Clear active editing match ID so next save creates a NEW match
      setActiveEditingMatchId(null);

      // NO HACER AVANCE DE JORNADA AUTOMÁTICO (mantenemos la jornada actual para seguir añadiendo partidos)
      // Seleccionar el siguiente rival disponible para el equipo B
      if (!isRestMode) {
        const nextRivals = allSortedTeams.filter(t => t.id !== teamAId && t.id !== teamBId);
        if (nextRivals.length > 0) {
          setTeamBId(nextRivals[0].id);
        }
      }

      setSaveSuccessMessage(`¡${matchToSave.eventTitle} guardado con éxito! Listo para añadir otro partido a esta jornada.`);
      setTimeout(() => setSaveSuccessMessage(null), 3500);
      setShowQuickAddRival(null);
    } else {
      onClose();
    }
  };

  const quickJornadas = Array.from({ length: numJornadas }, (_, i) => `Jornada ${i + 1}`);

  return (
    <div className="fixed inset-0 z-[600] bg-zinc-950 flex flex-col w-full h-full overflow-x-hidden overflow-y-hidden select-none animate-in fade-in duration-150">
      {/* 1. Header */}
      <div className="flex items-center justify-between px-4 sm:px-8 py-3.5 border-b border-white/10 bg-zinc-900/90 backdrop-blur-md shrink-0 w-full min-w-0">
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
          <div className="w-9 h-9 sm:w-10 sm:h-10 bg-emerald-500/10 border border-emerald-500/20 rounded-xl flex items-center justify-center text-emerald-400 shrink-0">
            <Trophy className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h2 className="text-base sm:text-xl font-black text-white truncate">
              {initialMatch ? 'Editar partido' : 'Añadir partido'}
            </h2>
            {currentComp && (
              <p className="text-xs text-zinc-400 truncate flex items-center gap-1.5 font-semibold">
                <span>{currentComp.name}</span>
                {effectiveCategory && effectiveCategory !== 'ALL' && (
                  <span className="px-1.5 py-0.2 bg-emerald-500/20 text-emerald-300 rounded text-[10px] font-bold">
                    {effectiveCategory}
                  </span>
                )}
              </p>
            )}
          </div>
        </div>

        <button 
          onClick={onClose} 
          className="p-2 sm:p-2.5 hover:bg-white/10 rounded-2xl text-zinc-400 hover:text-white transition-colors flex items-center gap-1.5 font-bold text-xs cursor-pointer shrink-0"
          title="Cerrar"
        >
          <span className="hidden sm:inline">Cerrar</span>
          <X size={20} />
        </button>
      </div>

      {/* Main Fullscreen Scrollable Content */}
      <div className="flex-1 overflow-y-auto overflow-x-hidden custom-scrollbar p-3 sm:p-5 md:p-6 space-y-5 w-full max-w-full min-w-0">
        {saveSuccessMessage && (
          <div className="fixed bottom-6 right-6 z-[999] max-w-sm p-4 bg-emerald-500 text-black font-extrabold text-xs rounded-2xl flex items-center gap-2 shadow-2xl animate-in fade-in slide-in-from-bottom-5">
            <Check className="w-4 h-4 text-black shrink-0" />
            <span>{saveSuccessMessage}</span>
          </div>
        )}

        <div className="max-w-6xl mx-auto space-y-6 w-full min-w-0">
          
          {/* 1. Panel de Control Superior (Ultra-compacto) */}
          <div className="bg-zinc-900/40 p-3 rounded-2xl border border-white/5 shadow-lg flex flex-col md:flex-row items-stretch md:items-center gap-3 w-full min-w-0">
            
            {/* Fecha Encuentro y Tipo de Partido lado a lado */}
            <div className="flex items-center gap-2 shrink-0">
              {/* Fecha */}
              <div className="space-y-1 shrink-0">
                <label className="block text-[10px] font-black text-emerald-400 uppercase tracking-wider flex items-center gap-1">
                  <Calendar className="w-3 h-3 text-blue-400" />
                  <span>Fecha</span>
                </label>
                <input
                  type="date"
                  value={matchDate}
                  onChange={(e) => setMatchDate(e.target.value)}
                  style={{ colorScheme: 'dark' }}
                  className="bg-zinc-950 border border-white/15 focus:border-emerald-500 rounded-xl px-2 py-1.5 text-xs font-black text-white focus:outline-none w-[130px] text-center cursor-pointer"
                />
              </div>

              {/* Tipo de Partido (Vertical, ultra-estrecho) */}
              <div className="space-y-1 shrink-0">
                <label className="block text-[10px] font-black text-zinc-400 uppercase tracking-wider">
                  Tipo
                </label>
                <div className="flex bg-zinc-950 p-0.5 rounded-xl border border-white/10">
                  <button
                    type="button"
                    onClick={() => setIsRestMode(false)}
                    className={cn(
                      "px-2 py-1 rounded-lg text-[10px] font-black transition-all flex items-center gap-1 cursor-pointer",
                      !isRestMode ? "bg-emerald-500 text-black font-extrabold" : "text-zinc-400 hover:text-white"
                    )}
                  >
                    <Shield className="w-2.5 h-2.5" />
                    <span>Partido</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsRestMode(true)}
                    className={cn(
                      "px-2 py-1 rounded-lg text-[10px] font-black transition-all flex items-center gap-1 cursor-pointer",
                      isRestMode ? "bg-amber-500 text-black font-extrabold" : "text-zinc-400 hover:text-white"
                    )}
                  >
                    <Coffee className="w-2.5 h-2.5" />
                    <span>Descanso</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Separador vertical para md/lg */}
            <div className="hidden md:block h-10 w-[1px] bg-white/10 shrink-0"></div>

            {/* Jornada / Ronda (Campo Principal) */}
            <div className="flex-1 min-w-0 space-y-1">
              <label className="block text-[10px] font-black text-zinc-300 uppercase tracking-wider flex items-center justify-between">
                <span>Jornada / Ronda</span>
                {!isRestMode && (
                  <button
                    type="button"
                    onClick={handleSwapTeams}
                    className="px-1.5 py-0.5 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-300 border border-white/10 transition-all text-[9px] font-extrabold flex items-center gap-1 cursor-pointer"
                    title="Invertir Local / Visitante"
                  >
                    <ArrowLeftRight className="w-2.5 h-2.5 text-emerald-400" />
                    <span>Invertir</span>
                  </button>
                )}
              </label>
              <input
                type="text"
                value={jornadaTitle}
                onChange={(e) => setJornadaTitle(e.target.value)}
                placeholder="Ej. Jornada 1"
                className="w-full bg-zinc-950 border border-white/15 focus:border-emerald-500 rounded-xl px-2.5 py-1.5 text-xs font-bold text-white focus:outline-none transition-all shadow-sm"
              />
            </div>

            {/* Separador vertical para md/lg */}
            <div className="hidden md:block h-10 w-[1px] bg-white/10 shrink-0"></div>

            {/* Acceso Rápido de Jornada Cuadrado */}
            <div className="flex flex-col gap-1 shrink-0 bg-zinc-950 p-1.5 rounded-xl border border-white/10 min-w-[210px]">
              <div className="flex items-center justify-between gap-1 pb-1 border-b border-white/5">
                <span className="text-[9px] font-black uppercase tracking-wider text-amber-400 flex items-center gap-1">
                  <Hash className="w-2.5 h-2.5" />
                  <span>Acceso Rápido</span>
                </span>
                <div className="flex items-center gap-1 bg-black/40 px-1 py-0.2 rounded border border-white/5">
                  <span className="text-[8px] font-bold text-zinc-500 uppercase">Total:</span>
                  <input
                    type="number"
                    min={1}
                    max={50}
                    value={numJornadas}
                    onChange={(e) => handleNumJornadasChange(parseInt(e.target.value, 10) || 14)}
                    className="w-8 bg-zinc-950 border border-white/20 rounded py-0.5 px-0.5 text-[10px] font-black text-center text-emerald-400 focus:outline-none"
                  />
                </div>
              </div>
              
              <div className="grid grid-cols-7 gap-1">
                {quickJornadas.map((j, idx) => {
                  const isSelected = jornadaTitle === j;
                  const numStr = (idx + 1).toString();
                  return (
                    <button
                      key={j}
                      type="button"
                      onClick={() => setJornadaTitle(j)}
                      className={cn(
                        "w-[22px] h-[22px] rounded-md text-[10px] font-black flex items-center justify-center transition-all border cursor-pointer",
                        isSelected
                          ? "bg-emerald-500 text-black border-emerald-400 shadow-sm"
                          : "bg-zinc-900 border-white/5 text-zinc-400 hover:text-white hover:bg-zinc-800"
                      )}
                      title={j}
                    >
                      {numStr}
                    </button>
                  );
                })}
              </div>
            </div>

          </div>

          {/* 2. Selector de Equipos con Títulos adaptados a los Colores del Sistema */}
          <div className="space-y-4 w-full min-w-0">
            <div className="flex items-center justify-between gap-2.5 pb-2 border-b border-white/10 min-w-0">
              <div className="flex items-center gap-2 min-w-0">
                <Shield className="w-4 h-4 text-emerald-400 shrink-0" />
                <h3 className="text-xs sm:text-sm font-black text-white uppercase tracking-wider truncate">
                  Equipos del Encuentro ({filteredTeams.length} disponibles)
                </h3>
              </div>
            </div>

            {/* MODO JORNADA DE DESCANSO */}
            {isRestMode ? (
              <div className="space-y-4 w-full min-w-0">
                <TeamCustomSelect
                  id="compRestTeam"
                  title="Equipo que descansa"
                  value={teamAId}
                  teams={allSortedTeams}
                  onChange={setTeamAId}
                  placeholder="Seleccionar equipo que descansa..."
                  getTeamCategory={getTeamCategory}
                  accentColor="#f59e0b"
                />
              </div>
            ) : (
              /* MODO PARTIDO ESTÁNDAR: 2 COLUMNAS EN PARALELO (LOCAL VS VISITANTE) */
              <div className="space-y-3 w-full min-w-0">
                {/* Botón único para crear equipo nuevo por encima de los títulos de los equipos */}
                <div className="flex items-center justify-between px-1">
                  <span className="text-[11px] sm:text-xs font-extrabold uppercase tracking-wider text-zinc-400">
                    Equipos del encuentro
                  </span>
                  <button
                    type="button"
                    onClick={() => handleTriggerCreateTeam('B')}
                    className="px-2.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer shrink-0 shadow-sm bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-400 border border-emerald-500/30"
                    title="Crear un equipo nuevo en el sistema"
                  >
                    <Plus className="w-3.5 h-3.5 stroke-[3]" />
                    <span>+ Crear equipo nuevo</span>
                  </button>
                </div>

                {/* Formulario rápido para añadir equipo si está activo */}
                {showQuickAddRival && (
                  <div className="flex items-center gap-1.5 bg-zinc-950 p-2 rounded-2xl border border-emerald-500/50 min-w-0">
                    <input
                      type="text"
                      placeholder="Nombre nuevo rival..."
                      value={newRivalName}
                      onChange={(e) => setNewRivalName(e.target.value)}
                      className="flex-1 bg-transparent px-2.5 py-1.5 text-xs font-bold text-white focus:outline-none min-w-0"
                    />
                    <button type="button" onClick={() => handleCreateRival(showQuickAddRival)} disabled={!newRivalName.trim()} className="p-1.5 bg-emerald-500 text-black rounded-xl font-bold disabled:opacity-50 shrink-0 cursor-pointer">
                      <Check className="w-3.5 h-3.5" />
                    </button>
                    <button type="button" onClick={() => setShowQuickAddRival(null)} className="p-1.5 bg-zinc-800 text-zinc-400 rounded-xl hover:text-white shrink-0 cursor-pointer">
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                {/* 2 columnas paralelas: Local vs Visitante */}
                <div className="grid grid-cols-2 gap-3 sm:gap-6 w-full min-w-0">
                  {/* Columna Equipo Local */}
                  <div className="space-y-2 min-w-0">
                    <div className="flex items-center justify-between px-1">
                      <span className="text-[10px] sm:text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 truncate" style={{ color: colorA }}>
                        <Shield className="w-3.5 h-3.5 shrink-0" />
                        LOCAL {teamA ? `— ${getTeamDisplayName(teamA)}` : ''}
                      </span>
                    </div>

                    <TeamCustomSelect
                      id="compTeamA"
                      title="Equipo Local"
                      value={teamAId}
                      teams={allSortedTeams}
                      allTeams={teams}
                      onChange={(newId) => {
                        setTeamAId(newId);
                        const selTeam = teams.find(t => t.id === newId);
                        const loc = formatTeamLocation(selTeam);
                        if (loc) setLocation(loc);
                      }}
                      placeholder="Seleccionar equipo local..."
                      getTeamCategory={getTeamCategory}
                      accentColor={colorA}
                      disabledTeamId={teamBId}
                    />

                    {/* Fila de Ubicación y Hora Partido */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2">
                      <div className="space-y-1 sm:col-span-1">
                        <label className="text-[10px] font-black text-zinc-400 uppercase tracking-wider">Ubicación</label>
                        <input
                          type="text"
                          value={location}
                          onChange={(e) => setLocation(e.target.value)}
                          className="w-full bg-zinc-950 border border-white/10 rounded-xl p-2 text-xs font-bold text-white focus:border-emerald-500 outline-none"
                          placeholder="Nombre pista..."
                        />
                      </div>
                      <div className="space-y-1">
                        <div className="flex items-center justify-between">
                          <label className="text-[10px] font-black text-zinc-400 uppercase tracking-wider flex items-center gap-1">
                            <Clock className="w-3 h-3 text-amber-400" />
                            Hora Partido
                          </label>
                          <span className="text-[9px] text-zinc-500 font-mono">Oficial</span>
                        </div>
                        <input
                          type="time"
                          value={matchTime}
                          onChange={(e) => setMatchTime(e.target.value)}
                          className="w-full bg-zinc-950 border border-white/10 rounded-xl p-2 text-xs font-bold text-white focus:border-emerald-500 outline-none font-mono"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Columna Equipo Visitante */}
                  <div className="space-y-2 min-w-0">
                    <div className="flex items-center justify-between px-1">
                      <span className="text-[10px] sm:text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 truncate" style={{ color: colorB }}>
                        <Shield className="w-3.5 h-3.5 shrink-0" />
                        VISITANTE {teamB ? `— ${getTeamDisplayName(teamB)}` : ''}
                      </span>
                    </div>

                    <TeamCustomSelect
                      id="compTeamB"
                      title="Equipo Visitante"
                      value={teamBId}
                      teams={allSortedTeams}
                      allTeams={teams}
                      onChange={setTeamBId}
                      placeholder="Seleccionar equipo visitante..."
                      getTeamCategory={getTeamCategory}
                      accentColor={colorB}
                      disabledTeamId={teamAId}
                    />
                  </div>
                </div>

                {/* 3. Indicador y Edición de Resultado del Partido en Ficha */}
                <div className="bg-zinc-900/60 p-3 sm:p-4 rounded-2xl border border-white/10 space-y-3">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div className="flex items-center gap-2">
                      <Trophy className="w-4 h-4 text-emerald-400 shrink-0" />
                      <span className="text-xs sm:text-sm font-black text-white uppercase tracking-wider">
                        Resultado del Partido
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-bold text-zinc-400 uppercase">Estado:</span>
                      <select
                        value={matchStatus}
                        onChange={(e) => setMatchStatus(e.target.value)}
                        className="bg-zinc-950 border border-white/15 text-white rounded-xl px-2.5 py-1 text-xs font-bold outline-none cursor-pointer focus:border-emerald-500"
                      >
                        <option value="SCHEDULED">Programado / Por jugar</option>
                        <option value="FINISHED">Finalizado / Jugado</option>
                        <option value="POSTPONED">Aplazado</option>
                      </select>
                    </div>
                  </div>

                  <div className="flex items-center justify-center gap-4 sm:gap-8 py-2 bg-zinc-950/60 rounded-xl border border-white/5">
                    {/* Goles Local */}
                    <div className="flex flex-col items-center gap-1.5 min-w-[90px]">
                      <span className="text-[10px] sm:text-xs font-black uppercase truncate max-w-[140px]" style={{ color: colorA }}>
                        {teamA ? getTeamDisplayName(teamA) : 'Local'}
                      </span>
                      <input
                        type="number"
                        min={0}
                        max={99}
                        placeholder="-"
                        value={scoreA}
                        onChange={(e) => {
                          const val = e.target.value;
                          setScoreA(val);
                          if (val !== '' && scoreB !== '') {
                            setMatchStatus('FINISHED');
                          }
                        }}
                        className="w-16 h-12 text-center text-2xl font-black text-white bg-zinc-900 border border-white/20 rounded-xl focus:border-emerald-500 outline-none shadow-inner"
                      />
                      <span className="text-[9px] font-bold text-zinc-500 uppercase">Goles Local</span>
                    </div>

                    <div className="flex flex-col items-center justify-center pt-3">
                      <span className="text-2xl font-black text-zinc-600">-</span>
                      {scoreA !== '' && scoreB !== '' && (
                        <span className="text-[9px] px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-400 font-black uppercase mt-1">
                          {matchStatus === 'POSTPONED' ? 'Aplazado' : 'Jugado'}
                        </span>
                      )}
                    </div>

                    {/* Goles Visitante */}
                    <div className="flex flex-col items-center gap-1.5 min-w-[90px]">
                      <span className="text-[10px] sm:text-xs font-black uppercase truncate max-w-[140px]" style={{ color: colorB }}>
                        {teamB ? getTeamDisplayName(teamB) : 'Visitante'}
                      </span>
                      <input
                        type="number"
                        min={0}
                        max={99}
                        placeholder="-"
                        value={scoreB}
                        onChange={(e) => {
                          const val = e.target.value;
                          setScoreB(val);
                          if (val !== '' && scoreA !== '') {
                            setMatchStatus('FINISHED');
                          }
                        }}
                        className="w-16 h-12 text-center text-2xl font-black text-white bg-zinc-900 border border-white/20 rounded-xl focus:border-emerald-500 outline-none shadow-inner"
                      />
                      <span className="text-[9px] font-bold text-zinc-500 uppercase">Goles Visitante</span>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Sticky Compact Footer with 3 buttons side-by-side & clean labels */}
      <div className="px-3 sm:px-6 py-3 border-t border-white/10 bg-zinc-950/95 backdrop-blur-md shrink-0 w-full min-w-0">
        <div className="max-w-6xl mx-auto flex items-center justify-between sm:justify-end gap-2.5 sm:gap-6 flex-wrap w-full">
          
          {/* Button 1: Cancelar / Eliminar */}
          {initialMatch && onDeleteMatch ? (
            <div className="flex items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={() => {
                  onDeleteMatch(initialMatch);
                  onClose();
                }}
                className="p-2 sm:p-2.5 bg-red-500/10 hover:bg-red-500/20 text-red-400 rounded-xl border border-red-500/20 transition-all cursor-pointer"
                title="Eliminar partido"
              >
                <Trash2 className="w-4 h-4" />
              </button>
              <span className="text-xs font-bold text-red-400/80">Eliminar</span>
            </div>
          ) : (
            <div className="flex items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={onClose}
                className="p-2 sm:p-2.5 bg-white/5 hover:bg-white/10 text-zinc-400 hover:text-white rounded-xl border border-white/10 transition-all cursor-pointer"
                title="Cancelar"
              >
                <X className="w-4 h-4" />
              </button>
              <span className="text-xs font-bold text-zinc-400">Cancelar</span>
            </div>
          )}

          {/* Button 2: Guardar y continuar (Sin avance automático de jornada) */}
          {!initialMatch && !isRestMode && (
            <div className="flex items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={() => handleSave(true)}
                disabled={!teamAId || !teamBId || teamAId === teamBId}
                className="p-2 sm:p-2.5 bg-zinc-800 hover:bg-zinc-700 text-emerald-400 hover:text-emerald-300 rounded-xl border border-emerald-500/30 transition-all cursor-pointer disabled:opacity-40 flex items-center justify-center"
                title="Guardar este partido y continuar añadiendo partidos en esta misma jornada"
              >
                <Plus className="w-4 h-4" />
              </button>
              <span className="text-xs font-bold text-zinc-300">Guardar y continuar</span>
            </div>
          )}

          {/* Button 3: Guardar Partido */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => handleSave(false)}
              disabled={!teamAId || (!isRestMode && (!teamBId || teamAId === teamBId))}
              className={cn(
                "p-2 sm:p-2.5 rounded-xl shadow-md transition-all cursor-pointer disabled:opacity-40 flex items-center justify-center",
                isRestMode
                  ? "bg-amber-500 hover:bg-amber-400 text-black shadow-amber-500/20"
                  : "bg-emerald-500 hover:bg-emerald-400 text-black shadow-emerald-500/20"
              )}
              title="Guardar y cerrar"
            >
              <Check className="w-4 h-4 stroke-[3]" />
            </button>
            <span className="text-xs font-black text-white">
              {initialMatch ? 'Guardar Cambios' : (isRestMode ? 'Guardar Descanso' : 'Guardar Partido')}
            </span>
          </div>

        </div>
      </div>
    </div>
  );
};
