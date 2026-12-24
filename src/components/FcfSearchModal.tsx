import React, { useState, useEffect, useMemo } from 'react';
import { 
  X, 
  Search, 
  Trophy, 
  Calendar, 
  MapPin, 
  Layers, 
  Shield, 
  Users, 
  Sparkles, 
  ChevronRight, 
  ExternalLink, 
  Check, 
  Loader2, 
  Award,
  Filter,
  ArrowRight,
  Flame,
  Building2,
  SlidersHorizontal,
  RefreshCw,
  User,
  SearchCode,
  Link2,
  Globe,
  Info
} from 'lucide-react';
import { cn } from '../lib/utils';
import { FCF_SEASONS, FCF_CATEGORIES, FCF_DELEGATIONS, FCF_DISCIPLINES, getAgeCategoryInfo } from '../lib/fcfLookup';
import { resolveSeasonYearFromId } from '../lib/seasonUtils';
import { Team } from '../types';

export interface FcfCompetitionSearchResult {
  id: string;
  name: string;
  categoryName: string;
  groupName: string;
  delegation: string;
  seasonYear: string;
  isCurrentSeason?: boolean;
  temporadaId: string;
  grupId: string;
  competicioId?: string;
  disciplinaId?: string;
  teams: string[];
  url: string;
}

interface FcfSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectCompetition: (competition: FcfCompetitionSearchResult) => void;
  teams?: Team[];
}

export interface FcfPlayerSearchResult {
  id: string;
  name: string;
  club: string;
  team: string;
}

export const FcfSearchModal: React.FC<FcfSearchModalProps> = ({
  isOpen,
  onClose,
  onSelectCompetition,
  teams = []
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [searchMode, setSearchMode] = useState<'competition' | 'player'>('competition');
  const [selectedSeason, setSelectedSeason] = useState<string>('22'); // Default to current season (2026-2027)
  const [selectedDisciplina, setSelectedDisciplina] = useState<string>('19308236'); // Default to Futbol Sala
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [selectedDelegation, setSelectedDelegation] = useState<string>('ALL');
  
  const [results, setResults] = useState<FcfCompetitionSearchResult[]>([]);
  const [playerResults, setPlayerResults] = useState<FcfPlayerSearchResult[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [selectedResultId, setSelectedResultId] = useState<string | null>(null);
  const [inspectingTeamName, setInspectingTeamName] = useState<string | null>(null);

  // Direct URL / Group ID Input State
  const [isDirectUrlOpen, setIsDirectUrlOpen] = useState<boolean>(false);
  const [directUrlInput, setDirectUrlInput] = useState<string>('');
  const [isDirectSearching, setIsDirectSearching] = useState<boolean>(false);
  const [directSearchError, setDirectSearchError] = useState<string | null>(null);

  const handleDirectUrlSubmit = async (customText?: string) => {
    const rawText = (customText !== undefined ? customText : directUrlInput).trim();
    if (!rawText) {
      setDirectSearchError('Por favor, introduce el enlace de la FCF o el ID del grupo');
      return;
    }

    setIsDirectSearching(true);
    setDirectSearchError(null);

    try {
      // 1. If it's an Acta URL, resolve it via /api/fcf/resolve-acta
      if (/acta|partit|codacta|actaId/i.test(rawText)) {
        try {
          const aRes = await fetch(`/api/fcf/resolve-acta?query=${encodeURIComponent(rawText)}`);
          if (aRes.ok) {
            const aData = await aRes.json();
            if (aData.success && aData.acta) {
              const teamNames = [aData.acta.homeTeam.name, aData.acta.awayTeam.name].filter(Boolean);
              const directActaResult: FcfCompetitionSearchResult = {
                id: `direct_acta_${aData.acta.codActa}`,
                name: aData.acta.competitionName || 'Competición FCF',
                categoryName: 'Futbol Sala',
                groupName: aData.acta.groupName || 'Grup Únic',
                delegation: 'Oficial FCF',
                seasonYear: resolveSeasonYearFromId(aData.temporadaId),
                isCurrentSeason: aData.temporadaId === '24' || aData.temporadaId === '22' || !aData.temporadaId,
                temporadaId: aData.temporadaId || '22',
                competicioId: aData.competicioId || undefined,
                grupId: aData.grupId || aData.acta.codActa,
                disciplinaId: aData.disciplinaId || '19308236',
                teams: teamNames,
                url: rawText.startsWith('http') ? rawText : `https://www.fcf.cat/${rawText.replace(/^\/+/, '')}`
              };

              onSelectCompetition(directActaResult);
              onClose();
              return;
            }
          }
        } catch (e) {
          console.warn('Acta search fallback:', e);
        }
      }

      let targetSeason = selectedSeason !== 'ALL' ? selectedSeason : '22';
      let targetDisc = selectedDisciplina || '19308236';
      let targetComp = '';
      let targetGroup = '';

      let searchParams: URLSearchParams | null = null;
      if (rawText.includes('?')) {
        try {
          const urlObj = new URL(rawText.startsWith('http') ? rawText : `https://www.fcf.cat/${rawText.replace(/^\/+/, '')}`);
          searchParams = urlObj.searchParams;
        } catch {
          const queryString = rawText.split('?')[1];
          searchParams = new URLSearchParams(queryString);
        }
      } else if (rawText.includes('&') || rawText.includes('=')) {
        searchParams = new URLSearchParams(rawText);
      }

      if (searchParams) {
        if (searchParams.get('temporadaId')) targetSeason = searchParams.get('temporadaId')!;
        if (searchParams.get('disciplinaId')) targetDisc = searchParams.get('disciplinaId')!;
        if (searchParams.get('competicioId')) targetComp = searchParams.get('competicioId')!;
        if (searchParams.get('grupId')) targetGroup = searchParams.get('grupId')!;
        if (searchParams.get('codgrupo')) targetGroup = searchParams.get('codgrupo')!;
      } else {
        const numMatch = rawText.match(/\d{5,12}/);
        if (numMatch) {
          targetGroup = numMatch[0];
        } else {
          targetGroup = rawText;
        }
      }

      if (!targetGroup && !targetComp && !rawText) {
        setDirectSearchError('No se pudo identificar el grupId o competicioId. Pega la URL completa de la FCF.');
        setIsDirectSearching(false);
        return;
      }

      // Fetch group-full details
      const fullRes = await fetch(`/api/fcf/live/group-full?grupId=${encodeURIComponent(targetGroup || targetComp || rawText)}&temporadaId=${encodeURIComponent(targetSeason)}&competicioId=${encodeURIComponent(targetComp)}`);
      
      let compName = targetComp ? `Competición ${targetComp}` : 'Competición FCF';
      let grpName = targetGroup ? `Grupo ${targetGroup}` : 'Grup Únic';
      let teamNames: string[] = [];

      if (fullRes.ok) {
        const fullData = await fullRes.json();
        if (fullData.competitionName && fullData.competitionName !== 'Competición FCF') compName = fullData.competitionName;
        if (fullData.groupName && fullData.groupName !== 'Grup Únic') grpName = fullData.groupName;
        if (fullData.grupId) targetGroup = fullData.grupId;
        if (fullData.competicioId) targetComp = fullData.competicioId;
        if (fullData.temporadaId) targetSeason = fullData.temporadaId;
        if (Array.isArray(fullData.teams)) {
          teamNames = fullData.teams.map((t: any) => t.name);
        }
      }

      const directResult: FcfCompetitionSearchResult = {
        id: `direct_${targetSeason}_${targetComp}_${targetGroup}`,
        name: compName,
        categoryName: 'Futbol Sala',
        groupName: grpName,
        delegation: 'Oficial FCF',
        seasonYear: resolveSeasonYearFromId(targetSeason),
        isCurrentSeason: targetSeason === '24' || targetSeason === '22' || !targetSeason,
        temporadaId: targetSeason,
        competicioId: targetComp || undefined,
        grupId: targetGroup || '1',
        disciplinaId: targetDisc,
        teams: teamNames,
        url: rawText.startsWith('http') ? rawText : `https://www.fcf.cat/ca/competicio?temporadaId=${targetSeason}&disciplinaId=${targetDisc}&competicioId=${targetComp}&grupId=${targetGroup}`
      };

      onSelectCompetition(directResult);
      onClose();
    } catch (err: any) {
      console.error('Error in direct URL search:', err);
      setDirectSearchError(`Error al cargar el grupo: ${err.message || 'Compruebe el enlace'}`);
    } finally {
      setIsDirectSearching(false);
    }
  };

  // Fetch search results from server endpoint with hierarchy params
  const fetchSearchResults = async () => {
    setIsLoading(true);
    try {
      if (searchMode === 'competition') {
        const params = new URLSearchParams();
        if (searchQuery.trim()) params.append('q', searchQuery.trim());
        if (selectedSeason && selectedSeason !== 'ALL') params.append('temporadaId', selectedSeason);
        if (selectedDisciplina) params.append('disciplinaId', selectedDisciplina);
        if (selectedCategory && selectedCategory !== 'ALL') params.append('category', selectedCategory);
        if (selectedDelegation && selectedDelegation !== 'ALL') params.append('delegation', selectedDelegation);

        const res = await fetch(`/api/fcf/search-competition?${params.toString()}`);
        if (res.ok) {
          const data = await res.json();
          setResults(data.results || []);
          if (data.results && data.results.length > 0 && !selectedResultId) {
            setSelectedResultId(data.results[0].id);
          }
        }
      } else {
        // Player Search Mode
        if (searchQuery.trim().length < 3) {
          setPlayerResults([]);
          setIsLoading(false);
          return;
        }
        const res = await fetch(`/api/fcf/search?q=${encodeURIComponent(searchQuery.trim())}`);
        if (res.ok) {
          const data = await res.json();
          setPlayerResults(data.players || []);
        }
      }
    } catch (err) {
      console.error('Error fetching search results:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchSearchResults();
    }
  }, [isOpen, selectedSeason, selectedDisciplina, selectedCategory, selectedDelegation, searchMode]);

  // Debounced search for typing query
  useEffect(() => {
    if (!isOpen) return;
    const timer = setTimeout(() => {
      fetchSearchResults();
    }, 250);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Group results by Season -> Competition -> Group
  const groupedResults = useMemo(() => {
    const seasonGroups = new Map<string, FcfCompetitionSearchResult[]>();

    results.forEach(item => {
      const sKey = item.seasonYear || `Temporada ${item.temporadaId}`;
      if (!seasonGroups.has(sKey)) {
        seasonGroups.set(sKey, []);
      }
      seasonGroups.get(sKey)!.push(item);
    });

    return Array.from(seasonGroups.entries()).map(([seasonTitle, items]) => ({
      seasonTitle,
      isCurrentSeason: items.some(i => i.isCurrentSeason || i.temporadaId === '22' || i.temporadaId === '24'),
      temporadaId: items[0]?.temporadaId || '22',
      items
    }));
  }, [results]);

  const activeSelectedComp = useMemo(() => {
    if (!selectedResultId) return results[0] || null;
    return results.find(r => r.id === selectedResultId) || results[0] || null;
  }, [results, selectedResultId]);

  // Helper for season switcher
  const handleSeasonChange = (direction: 'inc' | 'dec') => {
    const currentIndex = FCF_SEASONS.findIndex(s => s.id === selectedSeason);
    if (currentIndex === -1) return;
    
    // index 0 is most recent (24), index 4 is oldest (20)
    // decrementing season ID means going to a larger index
    if (direction === 'dec') {
      if (currentIndex < FCF_SEASONS.length - 1) {
        setSelectedSeason(FCF_SEASONS[currentIndex + 1].id);
      }
    } else {
      if (currentIndex > 0) {
        setSelectedSeason(FCF_SEASONS[currentIndex - 1].id);
      }
    }
  };

  const currentSeasonLabel = useMemo(() => {
    return FCF_SEASONS.find(s => s.id === selectedSeason)?.label || `Temporada ${selectedSeason}`;
  }, [selectedSeason]);

  // Helper to handle player selection
  const handleSelectPlayer = async (player: FcfPlayerSearchResult) => {
    setIsLoading(true);
    try {
      // Find a competition that matches the player's team name
      const params = new URLSearchParams();
      params.append('q', player.team);
      // We don't filter by season here because the player might be from an old season
      // but we try to find the best match
      const res = await fetch(`/api/fcf/search-competition?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        if (data.results && data.results.length > 0) {
          // If multiple results, prioritize exact team name match and current season
          let match = data.results.find((r: any) => 
            r.isCurrentSeason && r.teams.some((t: string) => t.toLowerCase() === player.team.toLowerCase())
          );
          
          if (!match) {
            match = data.results.find((r: any) => 
              r.teams.some((t: string) => t.toLowerCase() === player.team.toLowerCase())
            );
          }
          
          if (!match) match = data.results[0];
          
          onSelectCompetition(match);
          onClose();
        } else {
          alert(`No se encontró la competición oficial para el equipo: ${player.team}`);
        }
      }
    } catch (err) {
      console.error('Error mapping player to competition:', err);
    } finally {
      setIsLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[880] bg-zinc-950 text-white flex flex-col h-screen w-screen overflow-hidden animate-fadeIn">
      {/* Top Header Bar - INTEGRATED SELECTORS (EDGE TO EDGE) */}
      <header className="px-4 sm:px-8 py-3 bg-zinc-900 border-b border-white/10 flex flex-col md:flex-row items-center justify-between gap-4 shrink-0 shadow-xl">
        <div className="flex items-center gap-3 min-w-0 md:flex-1">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-500 to-amber-700 border border-amber-400/30 flex items-center justify-center text-black font-black shrink-0 shadow-lg shadow-amber-500/20">
            <Search className="w-5 h-5 text-black" />
          </div>
          <div className="min-w-0">
            <h1 className="text-sm font-black text-white truncate">
              Explorador FCF
            </h1>
            <p className="text-[10px] text-zinc-500 font-bold uppercase tracking-wider">
              Ligas y Plantillas Oficiales
            </p>
          </div>
        </div>

        {/* INTEGRATED SELECTORS IN HEADER - FULL WIDTH ON MOBILE */}
        <div className="flex items-center gap-2 sm:gap-4 flex-1 w-full md:w-auto justify-between md:justify-end">
          {/* Discipline Selector - SCROLLABLE */}
          <div className="flex items-center gap-1 bg-zinc-950 border border-white/10 p-0.5 rounded-xl overflow-x-auto no-scrollbar max-w-[140px] xs:max-w-[200px] sm:max-w-none shrink-0">
            {FCF_DISCIPLINES.map((disc, dIdx) => (
              <button
                key={`search_top_disc_${disc.id}_${dIdx}`}
                onClick={() => setSelectedDisciplina(disc.id)}
                className={cn(
                  "px-3 py-1.5 rounded-lg text-[10px] font-black transition-all cursor-pointer whitespace-nowrap",
                  selectedDisciplina === disc.id
                    ? "bg-purple-600 text-white shadow-md"
                    : "text-zinc-500 hover:text-zinc-300"
                )}
              >
                {disc.label}
              </button>
            ))}
          </div>

          {/* Season Selector - SCROLLABLE SLIDER */}
          <div className="flex items-center gap-1 bg-zinc-950 border border-white/10 p-0.5 rounded-xl overflow-x-auto no-scrollbar max-w-[120px] xs:max-w-[180px] sm:max-w-none shrink-0">
            {FCF_SEASONS.map((s, sIdx) => (
              <button
                key={`search_top_season_${s.id || s.seasonYear}_${sIdx}`}
                onClick={() => setSelectedSeason(s.id)}
                className={cn(
                  "px-3 py-1.5 rounded-lg text-[10px] font-black transition-all cursor-pointer whitespace-nowrap",
                  selectedSeason === s.id
                    ? "bg-zinc-800 text-amber-400 shadow shadow-amber-500/10"
                    : "text-zinc-500 hover:text-zinc-300"
                )}
              >
                {s.id === '22' ? '26-27 (ACT)' : s.label.split(' ')[1] || s.label}
              </button>
            ))}
          </div>

          <div className="h-8 w-px bg-white/10 mx-1 hidden md:block" />

          <button
            onClick={onClose}
            className="p-2 text-zinc-400 hover:text-white rounded-xl bg-zinc-800 hover:bg-zinc-700 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* Main Search Input & Categorical Filter - EDGE TO EDGE */}
      <div className="p-4 bg-zinc-900/90 border-b border-white/10 flex flex-col gap-4 shrink-0 shadow-md">
        
        {/* Search Mode Toggle & Quick Filter Pills */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 bg-zinc-950 p-1 rounded-xl w-fit border border-white/5">
            <button
              onClick={() => setSearchMode('competition')}
              className={cn(
                "px-4 py-1.5 rounded-lg text-[10px] font-black transition-all flex items-center gap-2 cursor-pointer",
                searchMode === 'competition' ? "bg-zinc-800 text-white shadow-sm" : "text-zinc-500 hover:text-zinc-400"
              )}
            >
              <Trophy className="w-3 h-3" />
              Ligas / Equipos
            </button>
            <button
              onClick={() => setSearchMode('player')}
              className={cn(
                "px-4 py-1.5 rounded-lg text-[10px] font-black transition-all flex items-center gap-2 cursor-pointer",
                searchMode === 'player' ? "bg-zinc-800 text-white shadow-sm" : "text-zinc-500 hover:text-zinc-400"
              )}
            >
              <Users className="w-3 h-3" />
              Jugadores
            </button>
          </div>

          {searchMode === 'competition' && (
            <div className="flex items-center gap-2 flex-wrap">
              {/* Delegation Quick Pills */}
              <div className="flex items-center gap-1 bg-zinc-950 p-1 rounded-xl border border-white/5 overflow-x-auto no-scrollbar">
                {[
                  { id: 'ALL', label: 'Todas las Sedes' },
                  { id: 'Girona', label: 'Girona (GIR)' },
                  { id: 'Barcelona', label: 'Barcelona (BCN)' },
                  { id: 'Lleida', label: 'Lleida (LLE)' },
                  { id: 'Tarragona', label: 'Tarragona (TGN)' }
                ].map(del => (
                  <button
                    key={del.id}
                    onClick={() => setSelectedDelegation(del.id)}
                    className={cn(
                      "px-2.5 py-1 rounded-lg text-[10px] font-black transition-all whitespace-nowrap cursor-pointer",
                      selectedDelegation === del.id
                        ? "bg-emerald-500 text-black shadow-md shadow-emerald-500/20"
                        : "text-zinc-400 hover:text-zinc-200"
                    )}
                  >
                    {del.label}
                  </button>
                ))}
              </div>

              {/* Category Quick Pills */}
              <div className="flex items-center gap-1 bg-zinc-950 p-1 rounded-xl border border-white/5 overflow-x-auto no-scrollbar">
                {[
                  { id: 'ALL', label: 'Todas Categorías' },
                  { id: 'INFANTIL', label: 'Infantil' },
                  { id: 'CADETE', label: 'Cadete' },
                  { id: 'JUVENIL', label: 'Juvenil' },
                  { id: 'ALEVIN', label: 'Alevín' },
                  { id: 'BENJAMIN', label: 'Benjamín' },
                  { id: 'SENIOR', label: 'Senior' }
                ].map(cat => (
                  <button
                    key={cat.id}
                    onClick={() => setSelectedCategory(cat.id)}
                    className={cn(
                      "px-2.5 py-1 rounded-lg text-[10px] font-black transition-all whitespace-nowrap cursor-pointer",
                      selectedCategory === cat.id
                        ? "bg-amber-500 text-black shadow-md shadow-amber-500/20"
                        : "text-zinc-400 hover:text-zinc-200"
                    )}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="flex flex-col md:flex-row gap-4">
          <div className="relative flex-1">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-amber-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={searchMode === 'competition' ? "🔍 Busca 'infantil gir', 'girona', equipo o liga..." : "🔍 Busca nombre de jugador..."}
              className="w-full pl-11 pr-10 py-3 bg-zinc-950 border border-amber-500/30 rounded-2xl text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-amber-400 font-medium shadow-inner"
              autoFocus
            />
            {isLoading && (
              <Loader2 className="absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 text-amber-400 animate-spin" />
            )}
          </div>

          {searchMode === 'competition' && (
            <div className="flex flex-col sm:flex-row items-center gap-3">
              <div className="flex items-center gap-2 w-full sm:w-auto bg-zinc-950 border border-white/10 rounded-xl px-3 py-1">
                <span className="text-[10px] font-bold uppercase text-zinc-500 whitespace-nowrap">Disciplina:</span>
                <select
                  value={selectedDisciplina}
                  onChange={(e) => setSelectedDisciplina(e.target.value)}
                  className="bg-transparent border-none rounded-xl px-2 py-1.5 text-[11px] text-zinc-300 focus:outline-none cursor-pointer w-full"
                >
                  {FCF_DISCIPLINES.map((d, dIdx) => (
                    <option key={`fcf_search_mode_disc_${d.id}_${dIdx}`} value={d.id}>{d.label}</option>
                  ))}
                </select>
              </div>

              <button
                onClick={() => setSelectedSeason(selectedSeason === 'ALL' ? '22' : 'ALL')}
                className={cn(
                  "px-4 py-2.5 rounded-xl text-[10px] font-black transition-all cursor-pointer border w-full sm:w-auto",
                  selectedSeason === 'ALL'
                    ? "bg-amber-500 text-black border-amber-400"
                    : "bg-zinc-950 text-zinc-400 border-white/10"
                )}
              >
                {selectedSeason === 'ALL' ? 'Todas las Temporadas' : 'Temporada 26-27'}
              </button>

              {/* Direct URL Button */}
              <button
                onClick={() => {
                  setDirectSearchError(null);
                  setIsDirectUrlOpen(prev => !prev);
                }}
                className={cn(
                  "px-3.5 py-2.5 rounded-xl text-[10px] font-black transition-all cursor-pointer border flex items-center gap-1.5 whitespace-nowrap",
                  isDirectUrlOpen 
                    ? "bg-blue-600 text-white border-blue-400 shadow-md"
                    : "bg-blue-950/50 hover:bg-blue-900/60 text-blue-300 border-blue-500/30"
                )}
                title="Pega un enlace directo de la FCF para cargar el grupo y sus partidos"
              >
                <Link2 className="w-3.5 h-3.5 text-amber-400" />
                <span>Pegar Enlace FCF / ID</span>
              </button>
            </div>
          )}
        </div>

        {/* DIRECT FCF URL SEARCH ACCORDION BANNER */}
        {isDirectUrlOpen && (
          <div className="p-3.5 bg-gradient-to-r from-blue-950/60 via-zinc-900 to-indigo-950/50 border border-blue-500/40 rounded-2xl space-y-2.5 animate-in slide-in-from-top-2">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <Globe className="w-4 h-4 text-blue-400 shrink-0" />
                <span className="text-xs font-black text-white">¿No encuentras el grupo o tienes el enlace directo de la FCF?</span>
              </div>
              <button onClick={() => setIsDirectUrlOpen(false)} className="text-zinc-400 hover:text-white p-1">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            
            <p className="text-[11px] text-zinc-300">
              Pega aquí el enlace de la web de la FCF (o el ID del grupo) para cargarlo al instante con todos sus partidos y plantillas:
            </p>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <input
                type="text"
                value={directUrlInput}
                onChange={(e) => setDirectUrlInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleDirectUrlSubmit();
                }}
                placeholder="https://www.fcf.cat/ca/competicio?temporadaId=21&disciplinaId=19308236&competicioId=54323032&grupId=55827439"
                className="flex-1 bg-zinc-950 border border-blue-500/40 rounded-xl px-3 py-2 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-blue-400"
              />
              <button
                type="button"
                onClick={() => handleDirectUrlSubmit()}
                disabled={isDirectSearching}
                className="px-4 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-black text-xs rounded-xl shadow-md transition-all flex items-center justify-center gap-1.5 cursor-pointer active:scale-95 disabled:opacity-50 shrink-0"
              >
                {isDirectSearching ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
                <span>Cargar Grupo y Partidos</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const sample = 'https://www.fcf.cat/ca/competicio?temporadaId=21&disciplinaId=19308236&competicioId=54323032&grupId=55827439';
                  setDirectUrlInput(sample);
                  handleDirectUrlSubmit(sample);
                }}
                className="px-3 py-2 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 hover:text-amber-300 border border-white/10 text-xs font-bold rounded-xl transition-all shrink-0 cursor-pointer"
              >
                <span>Probar Ejemplo</span>
              </button>
            </div>

            {directSearchError && (
              <div className="p-2 rounded-lg bg-red-500/15 border border-red-500/30 text-red-300 text-xs flex items-center gap-1.5 font-bold">
                <Info className="w-3.5 h-3.5 text-red-400 shrink-0" />
                <span>{directSearchError}</span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Main Dual-Pane Explorer Container */}
      <div className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden bg-zinc-950">
        
        {/* Left Pane: Hierarchical Competition Results List */}
        <div className="w-full lg:w-1/2 xl:w-5/12 border-r border-zinc-800 flex flex-col min-h-0 overflow-y-auto p-4 space-y-5 scrollbar-thin scrollbar-thumb-zinc-800">
          {isLoading && results.length === 0 && playerResults.length === 0 ? (
            <div className="py-20 flex flex-col items-center justify-center gap-3 text-zinc-400">
              <Loader2 className="w-8 h-8 animate-spin text-amber-400" />
              <p className="text-sm font-bold">Buscando en la base de datos oficial...</p>
            </div>
          ) : searchMode === 'player' ? (
            <div className="space-y-3">
              {playerResults.length === 0 ? (
                <div className="py-16 text-center bg-zinc-900/40 rounded-3xl border border-white/5 p-6 space-y-3">
                  <Users className="w-10 h-10 text-zinc-600 mx-auto" />
                  <h3 className="text-base font-black text-white">No se han encontrado jugadores</h3>
                  <p className="text-xs text-zinc-400">
                    Escribe al menos 3 caracteres del nombre o apellidos.
                  </p>
                </div>
              ) : (
                playerResults.map((player) => (
                  <div
                    key={player.id}
                    onClick={() => handleSelectPlayer(player)}
                    className="p-4 rounded-2xl bg-zinc-900/60 border border-white/5 hover:border-amber-400/50 hover:bg-zinc-900 transition-all cursor-pointer group shadow-sm flex items-center justify-between gap-4"
                  >
                    <div className="flex items-center gap-4 min-w-0">
                      <div className="w-10 h-10 rounded-full bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-500 shrink-0">
                        <User className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <h4 className="text-sm font-black text-white group-hover:text-amber-300 transition-colors truncate">
                          {player.name.split(' ')[0]}
                        </h4>
                        <p className="text-[10px] text-zinc-400 truncate font-bold uppercase tracking-tight">
                          {player.club} • <span className="text-emerald-400">{player.team}</span>
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="w-5 h-5 text-zinc-600 group-hover:text-amber-400 transition-transform group-hover:translate-x-1" />
                  </div>
                ))
              )}
            </div>
          ) : results.length === 0 ? (
            <div className="py-16 text-center bg-zinc-900/40 rounded-3xl border border-white/5 p-6 space-y-3">
              <Trophy className="w-10 h-10 text-zinc-600 mx-auto" />
              <h3 className="text-base font-black text-white">No se han encontrado competiciones</h3>
              <p className="text-xs text-zinc-400">
                Prueba con otro término de búsqueda o selecciona "Todas las Temporadas".
              </p>
              <button
                onClick={() => {
                  setSearchQuery('');
                  setSelectedSeason('ALL');
                }}
                className="px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-xs font-bold text-white rounded-xl transition-all"
              >
                Limpiar Filtros
              </button>
            </div>
          ) : (
            groupedResults.map(({ seasonTitle, isCurrentSeason, temporadaId, items }, sIdx) => (
              <div key={`${seasonTitle}-${sIdx}`} className="space-y-2.5">
                {/* 1. Season Header Card */}
                <div className="flex items-center justify-between px-3 py-1.5 bg-zinc-900/80 rounded-xl border border-white/10 sticky top-0 z-10 backdrop-blur-md">
                  <div className="flex items-center gap-2">
                    <Calendar className={cn("w-4 h-4", isCurrentSeason ? "text-emerald-400" : "text-blue-400")} />
                    <span className="text-xs font-black uppercase tracking-wider text-white">
                      Temporada {seasonTitle}
                    </span>
                    {isCurrentSeason && (
                      <span className="px-2 py-0.2 rounded-md bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 text-[9px] font-black">
                        ACTUAL
                      </span>
                    )}
                  </div>
                  <span className="text-[11px] font-mono text-zinc-400">
                    {items.length} {items.length === 1 ? 'competición' : 'competiciones'}
                  </span>
                </div>

                {/* 2. Competitions List in this Season */}
                <div className="space-y-2">
                  {items.map((comp, cIdx) => {
                    const isSelected = activeSelectedComp?.id === comp.id;
                    const ageCat = getAgeCategoryInfo(comp.categoryName || comp.name);

                    return (
                      <div
                        key={`${comp.id}-${cIdx}`}
                        onClick={() => {
                          setSelectedResultId(comp.id);
                          setInspectingTeamName(null);
                        }}
                        className={cn(
                          "p-3.5 rounded-2xl border transition-all cursor-pointer flex flex-col gap-2.5 group relative",
                          isSelected
                            ? "bg-gradient-to-br from-zinc-900 to-blue-950/40 border-amber-400/80 shadow-xl shadow-amber-500/10 ring-1 ring-amber-400/40"
                            : "bg-zinc-900/60 hover:bg-zinc-900 border-white/5 hover:border-white/20"
                        )}
                      >
                        {/* Competition Top Info */}
                        <div className="flex items-start justify-between gap-2">
                          <div className="space-y-1 min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className={cn("px-2 py-0.5 rounded-md text-[9px] font-black uppercase tracking-wider border", ageCat.badgeClass)}>
                                {ageCat.name}
                              </span>
                              <span className="px-2 py-0.5 rounded-md bg-purple-500/20 text-purple-300 border border-purple-500/30 text-[9px] font-bold">
                                {comp.groupName}
                              </span>
                              <span className="text-[10px] text-zinc-400 font-medium">
                                📍 {comp.delegation}
                              </span>
                            </div>

                            <h3 className="text-sm font-black text-white group-hover:text-amber-300 transition-colors line-clamp-2">
                              {comp.name}
                            </h3>
                          </div>

                          <ChevronRight className={cn(
                            "w-5 h-5 shrink-0 transition-transform",
                            isSelected ? "text-amber-400 translate-x-1" : "text-zinc-600 group-hover:text-zinc-400"
                          )} />
                        </div>

                        {/* Teams Preview Chips */}
                        <div className="space-y-1">
                          <div className="flex items-center justify-between text-[10px] text-zinc-400 font-bold uppercase tracking-wider">
                            <span>Equipos ({comp.teams.length})</span>
                            <span className="font-mono text-amber-400/90 text-[9px]">Haz clic para explorar</span>
                          </div>
                          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
                            {comp.teams.slice(0, 4).map((tName, tIdx) => (
                              <span
                                key={tIdx}
                                className="px-2 py-0.5 rounded-lg bg-zinc-950 border border-white/10 text-[10px] text-zinc-300 truncate max-w-[120px] shrink-0"
                              >
                                {tName}
                              </span>
                            ))}
                            {comp.teams.length > 4 && (
                              <span className="px-1.5 py-0.5 rounded-lg bg-zinc-800 text-[9px] text-zinc-400 font-mono shrink-0">
                                +{comp.teams.length - 4} más
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Direct Select Button */}
                        <div className="flex items-center justify-between pt-1 border-t border-white/5">
                          <span className="text-[10px] text-zinc-500 font-mono">
                            ID Grupo: {comp.grupId}
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onSelectCompetition(comp);
                              onClose();
                            }}
                            className="px-3 py-1.5 bg-gradient-to-r from-amber-500 to-emerald-500 hover:from-amber-400 hover:to-emerald-400 text-black font-black text-xs rounded-xl transition-all flex items-center gap-1.5 shadow-md shadow-amber-500/20 cursor-pointer active:scale-95"
                            title="Abrir este grupo para ver e importar su plantilla y partidos"
                          >
                            <span>Abrir e Importar Grupo</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </div>

        {/* Right Pane: Selected Competition Detailed Overview & Isolated Team Rosters */}
        <div className="flex-1 flex flex-col min-h-0 overflow-y-auto p-4 sm:p-6 space-y-5 scrollbar-thin scrollbar-thumb-zinc-800">
          {activeSelectedComp ? (
            <div className="space-y-5 animate-fadeIn">
              {/* Featured Competition Hero Card */}
              <div className="p-6 bg-gradient-to-br from-zinc-900 via-zinc-900/90 to-blue-950/40 rounded-3xl border border-white/10 shadow-2xl space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="px-2.5 py-1 rounded-lg bg-blue-500/20 text-blue-300 border border-blue-500/30 text-xs font-black uppercase">
                        Temporada {activeSelectedComp.seasonYear}
                      </span>
                      {activeSelectedComp.isCurrentSeason && (
                        <span className="px-2.5 py-1 rounded-lg bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 text-xs font-black">
                          🌟 TEMPORADA ACTUAL
                        </span>
                      )}
                      <span className="px-2.5 py-1 rounded-lg bg-purple-500/20 text-purple-300 border border-purple-500/30 text-xs font-bold">
                        {activeSelectedComp.groupName}
                      </span>
                    </div>

                    <h2 className="text-xl sm:text-2xl font-black text-white">
                      {activeSelectedComp.name}
                    </h2>
                    <p className="text-xs sm:text-sm text-zinc-400 flex items-center gap-2">
                      <span>Demarcación: <strong className="text-zinc-200">{activeSelectedComp.delegation}</strong></span>
                      <span>•</span>
                      <span>Categoría: <strong className="text-amber-300">{activeSelectedComp.categoryName}</strong></span>
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      onSelectCompetition(activeSelectedComp);
                      onClose();
                    }}
                    className="px-5 py-2.5 bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-400 hover:to-emerald-500 text-black font-black text-sm rounded-2xl transition-all flex items-center justify-center gap-2 shadow-xl shadow-emerald-500/25 cursor-pointer active:scale-95 shrink-0"
                    title="Abrir este grupo oficial para ver e importar todos sus equipos, sedes y partidos"
                  >
                    <Sparkles className="w-4 h-4 text-black" />
                    <span>Abrir e Importar Grupo Completo</span>
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-3 border-t border-white/10 text-center">
                  <div className="p-2.5 bg-zinc-950/60 rounded-2xl border border-white/5">
                    <span className="text-[10px] text-zinc-400 font-bold uppercase block">Equipos Registrados</span>
                    <span className="text-base font-black text-white font-mono">{activeSelectedComp.teams.length}</span>
                  </div>
                  <div className="p-2.5 bg-zinc-950/60 rounded-2xl border border-white/5">
                    <span className="text-[10px] text-zinc-400 font-bold uppercase block">ID Grupo FCF</span>
                    <span className="text-base font-black text-amber-400 font-mono">{activeSelectedComp.grupId}</span>
                  </div>
                  <div className="p-2.5 bg-zinc-950/60 rounded-2xl border border-white/5">
                    <span className="text-[10px] text-zinc-400 font-bold uppercase block">Temporada ID</span>
                    <span className="text-base font-black text-blue-400 font-mono">{activeSelectedComp.temporadaId}</span>
                  </div>
                  <div className="p-2.5 bg-zinc-950/60 rounded-2xl border border-white/5">
                    <span className="text-[10px] text-zinc-400 font-bold uppercase block">Disciplina</span>
                    <span className="text-base font-black text-purple-400 font-mono">Futbol Sala</span>
                  </div>
                </div>
              </div>

              {/* Strict Isolated Teams & Rosters Directory */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Shield className="w-5 h-5 text-amber-400" />
                    <h3 className="text-base font-black text-white">
                      Equipos y Plantillas Oficiales del Grupo
                    </h3>
                  </div>
                  <span className="text-xs text-zinc-400">
                    Cada jugador pertenece exclusivamente a su equipo
                  </span>
                </div>

                {/* Teams Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {activeSelectedComp.teams.map((teamName, idx) => {
                    const isInspecting = inspectingTeamName === teamName;

                    return (
                      <div
                        key={`${teamName}-${idx}`}
                        className={cn(
                          "p-4 rounded-2xl border transition-all space-y-3",
                          isInspecting
                            ? "bg-zinc-900 border-amber-500/50 shadow-lg ring-1 ring-amber-500/30"
                            : "bg-zinc-900/70 border-white/10 hover:border-white/20"
                        )}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-10 h-10 rounded-xl bg-blue-600/20 border border-blue-500/30 flex items-center justify-center text-blue-400 font-black text-sm shrink-0">
                            {teamName.substring(0, 2).toUpperCase()}
                          </div>
                          <div className="min-w-0 flex-1">
                            <h4 className="text-xs sm:text-sm font-black text-white truncate" title={teamName}>
                              {teamName}
                            </h4>
                            <p className="text-[11px] text-zinc-400 truncate">
                              {activeSelectedComp.delegation} • {activeSelectedComp.categoryName}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center justify-between text-xs pt-1 border-t border-white/5">
                          <span className="text-[10px] text-emerald-400 font-bold flex items-center gap-1">
                            <Check className="w-3 h-3" /> Equipo Federado
                          </span>
                          <button
                            type="button"
                            onClick={() => setInspectingTeamName(isInspecting ? null : teamName)}
                            className="text-[11px] font-bold text-amber-400 hover:text-amber-300 underline cursor-pointer"
                          >
                            {isInspecting ? 'Ocultar ficha' : 'Ver detalles'}
                          </button>
                        </div>

                        {/* Expanded Team Info */}
                        {isInspecting && (
                          <div className="p-3 bg-zinc-950 rounded-xl border border-white/10 space-y-2 text-xs animate-fadeIn">
                            <p className="text-zinc-300 font-semibold">
                              ⚽ Plantilla federativa asignada para la temporada <strong className="text-white">{activeSelectedComp.seasonYear}</strong>.
                            </p>
                            <p className="text-zinc-400 text-[11px]">
                              Al abrir la competición se importarán automáticamente su pabellón oficial, resultados de partidos y jugadores correspondientes.
                            </p>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : (
            <div className="py-24 text-center text-zinc-500">
              Selecciona una competición a la izquierda para ver todos sus detalles y equipos.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
