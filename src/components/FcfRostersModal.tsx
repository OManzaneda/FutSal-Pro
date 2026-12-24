import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  Users,
  Shield,
  Trophy,
  Calendar,
  Download,
  Search,
  Filter,
  Check,
  Loader2,
  ExternalLink,
  ChevronRight,
  ChevronLeft,
  UserCheck,
  Layers,
  Sparkles,
  ArrowRight,
  RefreshCw,
  Award,
  FileSpreadsheet,
  FileText,
  Copy,
  Plus,
  Maximize2,
  Minimize2,
  ArrowLeft,
  MapPin,
  Clock,
  ChevronDown,
  Building2,
  Link2,
  Globe,
  HelpCircle,
  Info,
  ShieldCheck,
  Tag
} from 'lucide-react';
import { Player, Team, normalizeCategoryFromFcf, normalizePlayerPosition } from '../types';
import { getAgeCategoryInfo, formatFcfShieldUrl, FCF_SEASONS, FCF_DISCIPLINES } from '../lib/fcfLookup';
import { ALL_FCF_COMPETITIONS_DIRECTORY } from '../lib/fcfCompetitionsDirectory';
import { FcfTeamModal } from './FcfTeamModal';
import { FcfClubTeamsAuditModal } from './FcfClubTeamsAuditModal';
import { cn, normalizeMatchDate } from '../lib/utils';
import { resolveValidFcfId } from '../lib/playerDeduplication';
import { resolveSeasonYearFromId } from '../lib/seasonUtils';
import { arePlaceholderKits, normalizeAndSortFcfKits, mergeIncomingAndExistingKits } from '../lib/kitUtils';
import {
  extractCategoryAndLetter,
  normalizeStr,
  unifyAndDeduplicatePlayers,
  formatPlayerDisplayName,
  isRestTeamName,
  isRipollClubName,
  isClubTokenMatch,
  isSafeTeamMatch,
  extractTeamLetterSafe
} from '../lib/teamDeduplication';
import {
  isFeedMatchFinished,
  computeExpectedFinishedFromStandings,
  mergeFcfMatchFeeds
} from '../lib/competitionSyncUtils';

export interface FcfPlayerItem {
  id: string;
  name: string;
  number?: number;
  dorsal?: string;
  isGoalkeeper?: boolean;
  isCaptain?: boolean;
  isStarter?: boolean;
  matchesPlayed?: number;
  teamName?: string;
  dorsalsList?: number[];
  rawNames?: string[];
  goals?: number;
  assists?: number;
  yellowCards?: number;
  redCards?: number;
}

interface FcfRostersModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenSearchModal: () => void;
  onReconstructRoster: (data: { temporadaId: string; competicioId: string; grupId: string }) => Promise<void>;
  onImportPlayers?: (
    teamName: string, 
    players: Partial<Player>[], 
    category?: string, 
    venue?: string, 
    targetTeamId?: string, 
    alias?: string,
    fcfClubId?: string,
    fcfClubCode?: string,
    fcfTeamId?: string,
    importedStaff?: any[],
    importedKits?: any[],
    seasonYear?: string,
    options?: { replaceStalePlayers?: boolean; suppressToast?: boolean }
  ) => void;
  onImportCompetition?: (data: {
    competitionName: string;
    division?: string;
    category?: string;
    temporadaId?: string;
    seasonYear?: string;
    newTeams: Partial<Team>[];
    existingTeamsUpdated: Partial<Team>[];
    allParticipatingTeamIds: string[];
    fixtures?: any;
    matches?: any[];
    fcfGrupId?: string;
    fcfCompId?: string;
    fcfSeasonId?: string;
    fcfStandings?: any[];
    fcfGoleadores?: any[];
    kits?: any[];
  }) => Promise<unknown> | void;
  existingTeams?: Team[];
  initialTemporadaId?: string;
  initialCompeticioId?: string;
  initialGrupId?: string;
  initialTeamId?: string;
  initialTeamName?: string;
  initialAutoOpenTeam?: boolean;
  initialActaId?: string;
}

interface FcfSeason {
  value: string;
  label: string;
}

interface FcfDiscipline {
  value: string;
  label: string;
}

interface FcfCompetition {
  value: string;
  label: string;
  CODTEMPORADA?: string;
}

interface FcfGroup {
  value: string;
  label: string;
}

interface FcfTeam {
  id: string;
  name: string;
  value: string;
  label: string;
  alias?: string;
  aliases?: string[];
  logoUrl?: string;
  escudo?: string;
  playersCount?: number;
  players?: FcfPlayerItem[];
  fcfClubId?: string;
  fcfClubCode?: string;
  fcfTeamId?: string;
  codequipo?: string;
  clubId?: string;
  venue?: string;
}

export const FcfRostersModal: React.FC<FcfRostersModalProps> = ({
  isOpen,
  onClose,
  onOpenSearchModal,
  onReconstructRoster,
  onImportPlayers,
  onImportCompetition,
  existingTeams = [],
  initialTemporadaId = '22', // 2026-2027 por defecto (FCF id:22)
  initialCompeticioId,
  initialGrupId,
  initialTeamId,
  initialTeamName,
  initialAutoOpenTeam,
  initialActaId
}) => {
  // Navigation & selectors
  const [temporadas, setTemporadas] = useState<FcfSeason[]>(FCF_SEASONS.map(s => ({ value: s.id, label: s.label })));
  const [selectedSeason, setSelectedSeason] = useState<string>(initialTemporadaId);
  const [disciplines, setDisciplines] = useState<FcfDiscipline[]>([
    { value: '19308236', label: 'Sala (Masculino / Mixto)' },
    { value: '19308236-fem', label: 'Sala Femení' }
  ]);
  const [selectedDiscipline, setSelectedDiscipline] = useState<string>('19308236'); // Futbol Sala default
  const [competitions, setCompetitions] = useState<FcfCompetition[]>([]);
  const [selectedComp, setSelectedComp] = useState<string>(initialCompeticioId || '');
  const [groups, setGroups] = useState<FcfGroup[]>([]);
  const [selectedGroup, setSelectedGroup] = useState<string>(initialGrupId || '');
  const [teams, setTeams] = useState<FcfTeam[]>([]);

  // Main Modal Tab: 'teams' (Equipos y Plantillas), 'matches' (Calendario y Jornadas), 'standings' (Clasificación Oficial)
  const [activeMainTab, setActiveMainTab] = useState<'teams' | 'matches' | 'standings'>('teams');

  // Loading states
  const [loadingInitial, setLoadingInitial] = useState<boolean>(false);
  const [loadingComps, setLoadingComps] = useState<boolean>(false);
  const [loadingGroups, setLoadingGroups] = useState<boolean>(false);
  const [loadingTeams, setLoadingTeams] = useState<boolean>(false);
  const [loadingMatches, setLoadingMatches] = useState<boolean>(false);
  const [loadingStandings, setLoadingStandings] = useState<boolean>(false);
  const [isImportingGroup, setIsImportingGroup] = useState<boolean>(false);

  // Matches / Calendar State
  const [matchesByJornada, setMatchesByJornada] = useState<Record<string, any[]>>({});
  const [selectedJornada, setSelectedJornada] = useState<string>('1');

  // Standings / Clasificación State
  const [standings, setStandings] = useState<any[]>([]);

  // Dedicated Fullscreen Team Squad Inspector Modal
  const [inspectingTeam, setInspectingTeam] = useState<FcfTeam | null>(null);
  const [loadingRoster, setLoadingRoster] = useState<boolean>(false);
  const [rosterData, setRosterData] = useState<{
    teamName: string;
    teamId?: string;
    clubId?: string;
    escudo?: string;
    venue?: string;
    players: FcfPlayerItem[];
    isFromClubCategory?: string;
  } | null>(null);
  const [selectedPlayerIds, setSelectedPlayerIds] = useState<Set<string>>(new Set());
  const [searchPlayerQuery, setSearchPlayerQuery] = useState('');
  const [rosterViewMode, setRosterViewMode] = useState<'grid' | 'table'>('grid');

  // Sede Social / Pabellón Modal
  const [inspectingTeamLocation, setInspectingTeamLocation] = useState<Team | null>(null);

  // Search queries & toasts
  const [compSearchQuery, setCompSearchQuery] = useState('');
  const [teamSearchQuery, setTeamSearchQuery] = useState('');
  const [importSuccessMsg, setImportSuccessMsg] = useState<string | null>(null);
  const [copiedMsg, setCopiedMsg] = useState(false);
  const [isReconstructing, setIsReconstructing] = useState(false);
  const [reconstructionProgress, setReconstructionProgress] = useState(0);

  // My Club Only state - default to false so general official FCF search is active first
  const [showOnlyMyClub, setShowOnlyMyClub] = useState<boolean>(false);
  const [myClubCompetitions, setMyClubCompetitions] = useState<any[]>([]);
  const [loadingMyClubComps, setLoadingMyClubComps] = useState<boolean>(false);

  // Dedicated Audit Modal for Teams Identified as My Club
  const [showAuditClubTeamsModal, setShowAuditClubTeamsModal] = useState<boolean>(false);

  const resolvedFinalClubId = useMemo(() => {
    const nonRivals = existingTeams.filter(t => !t.isRival);
    const detectedClubId = nonRivals.find(t => t.fcfClubId)?.fcfClubId || nonRivals.find(t => t.fcfClubCode)?.fcfClubCode;
    let clubProfileId = '';
    try {
      const savedProfile = localStorage.getItem('futsal_club_profile');
      if (savedProfile) {
        const parsed = JSON.parse(savedProfile);
        clubProfileId = parsed.fcfClubCode || parsed.fcfRealCode || parsed.id || '';
      }
    } catch (e) {}

    const teamNames = nonRivals.map(t => t.name);
    const clubQuery = teamNames.length > 0
      ? teamNames[0].replace(/\s+[A-D]$/i, '').trim()
      : (localStorage.getItem('club_profile_name') || localStorage.getItem('my_club_name') || 'Ripoll');

    const lowerQuery = clubQuery.toLowerCase();
    return clubProfileId || detectedClubId || (
      lowerQuery.includes('ripollet') ? '9842' :
      (isRipollClubName(clubQuery) ? '15788' : '15788')
    );
  }, [existingTeams]);

  const resolvedFinalClubName = useMemo(() => {
    return localStorage.getItem('club_profile_name') || localStorage.getItem('my_club_name') || 'Escola Futbol Sala Ripoll, Club';
  }, []);

  const [importingTeamId, setImportingTeamId] = useState<string | null>(null);
  const [targetTeamModalItem, setTargetTeamModalItem] = useState<FcfTeam | null>(null);
  const [selectedTargetTeamId, setSelectedTargetTeamId] = useState<string>('NEW');

  const handleImportClick = (teamItem: FcfTeam) => {
    if (!onImportPlayers) return;
    if (existingTeams.length > 0) {
      const targetSeasonYear = resolveSeasonYearFromId(selectedSeason);
      const incomingTid = String((teamItem as any).codequipo || teamItem.id || '').trim();
      const incomingLetter = extractTeamLetterSafe(teamItem.name);
      // Match strictly by FCF Team ID first, or non-rival same-season safe team match + compatible category & letter
      const match = existingTeams.find(t => {
        if ((t.season || '2026-2027') !== targetSeasonYear) return false;
        const tTid = String(t.fcfTeamId || t.codequipo || '').trim();
        if (incomingTid && tTid && tTid === incomingTid) return true;
        if (t.isRival) return false;
        if (!isSafeTeamMatch(t.name, teamItem.name)) return false;
        const tLetter = t.letter || extractTeamLetterSafe(t.name);
        if (incomingLetter && tLetter && incomingLetter !== tLetter) return false;
        return !detectedCategory || !t.category || t.category.toLowerCase() === detectedCategory.toLowerCase();
      });
      setSelectedTargetTeamId(match ? match.id : 'NEW');
      setTargetTeamModalItem(teamItem);
    } else {
      executeTeamImport(teamItem, undefined);
    }
  };

  const executeTeamImport = async (teamItem: FcfTeam, targetTeamId?: string) => {
    if (!onImportPlayers) return;
    setImportingTeamId(teamItem.id);
    try {
      const teamClubIdHint = teamItem.fcfClubId || teamItem.fcfClubCode || (teamItem as any).clubId || '';
      const res = await fetch(
        `/api/fcf/live/team-roster?grupId=${encodeURIComponent(selectedGroup)}&teamName=${encodeURIComponent(teamItem.name)}&teamId=${encodeURIComponent(teamItem.id)}&clubId=${encodeURIComponent(teamClubIdHint)}&compName=${encodeURIComponent(currentCompLabel)}&category=${encodeURIComponent(detectedCategory)}&competicioId=${encodeURIComponent(selectedComp)}&temporadaId=${selectedSeason}&disciplinaId=${encodeURIComponent(selectedDiscipline)}`
      );
      if (res.ok || (Array.isArray(teamItem.players) && teamItem.players.length > 0)) {
        const rawData = res.ok ? await res.json() : {};
        const returnedTeamId = String(rawData?.teamId || '').trim();
        const expectedTeamId = String(teamItem.id || (teamItem as any).codequipo || '').trim();
        const data = (returnedTeamId && expectedTeamId && returnedTeamId !== expectedTeamId) ? {} : rawData;
        const apiPlayers = Array.isArray(data.players) ? data.players : [];
        const cachedPlayers = Array.isArray(teamItem.players) ? teamItem.players : [];
        const playersList = apiPlayers.length >= cachedPlayers.length ? apiPlayers : cachedPlayers;
        if (playersList.length > 0) {
          const appPlayers = playersList.map((p: any) => {
            const validId = resolveValidFcfId(p.idFcf || p.id || p.idjugador || p.codjugador, p.name);
            return {
              id: validId,
              name: p.name,
              number: p.number || (p.dorsal ? parseInt(p.dorsal) : undefined) || 0,
              position: p.isGoalkeeper ? 'GK' : 'ALA',
              isGoalkeeper: p.isGoalkeeper,
              isCaptain: p.isCaptain,
              idFcf: validId,
              teamName: data.teamName || teamItem.name
            };
          });
          const importCat = detectedCategory || data.isFromClubCategory || currentCompLabel;
          const aliasToUse = (teamItem as any).alias || data.alias || (data.teamName && data.teamName !== teamItem.name ? teamItem.name : undefined);
          const resolvedImportedName = data.teamName || teamItem.name;
          const belongsToMyClub = Boolean(
            isClubTokenMatch(resolvedImportedName, resolvedFinalClubName) ||
            (resolvedFinalClubId === '15788' && isRipollClubName(resolvedImportedName))
          );
          const clubIdVal = data.clubId || teamItem.fcfClubId || teamItem.fcfClubCode || (teamItem as any).clubId || (belongsToMyClub ? resolvedFinalClubId : undefined);
          const teamIdVal = data.teamId || teamItem.id || (teamItem as any).codequipo;

          const rawStaff = (Array.isArray(data.technicalStaff) && data.technicalStaff.length > 0)
            ? data.technicalStaff
            : (Array.isArray(data.technicalTeam) && data.technicalTeam.length > 0)
              ? data.technicalTeam
              : ((teamItem as any).technicalStaff || (teamItem as any).staff || []);
          const seasonYearVal = resolveSeasonYearFromId(selectedSeason);
          const importedKitsList = normalizeAndSortFcfKits(
            Array.isArray(data.kits) && data.kits.length > 0
              ? data.kits
              : (Array.isArray((teamItem as any).kits) ? (teamItem as any).kits : [])
          );
          onImportPlayers(
            data.teamName || teamItem.name,
            appPlayers,
            importCat,
            data.venue || teamItem.venue,
            targetTeamId,
            aliasToUse,
            clubIdVal,
            clubIdVal,
            teamIdVal,
            rawStaff,
            importedKitsList.length > 0 ? importedKitsList : undefined,
            seasonYearVal,
            { replaceStalePlayers: appPlayers.length >= 5 }
          );
          const staffNote = rawStaff.length > 0 ? ` y ${rawStaff.length} miembros del cuerpo técnico` : '';
          setImportSuccessMsg(`¡${appPlayers.length} jugadores${staffNote} y sede de ${teamItem.name} importados correctamente!`);
          setTimeout(() => setImportSuccessMsg(null), 4000);
        } else {
          setImportSuccessMsg(`No se encontraron actas activas con jugadores para ${teamItem.name}. Pruebe a pulsar 'Reconstruir plantilla desde actas'.`);
          setTimeout(() => setImportSuccessMsg(null), 5000);
        }
      }
    } catch (err: any) {
      console.error('Error quick importing team roster:', err);
    } finally {
      setImportingTeamId(null);
    }
  };

  const handleReconstruct = async () => {
    if (!selectedGroup) return;
    setIsReconstructing(true);
    setReconstructionProgress(15);
    try {
      const res = await fetch('/api/fcf/reconstruct-roster', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ temporadaId: selectedSeason, competicioId: selectedComp, grupId: selectedGroup })
      });
      setReconstructionProgress(80);

      if (!res.ok) {
        throw new Error(`Error HTTP ${res.status}`);
      }

      const data = await res.json();
      setReconstructionProgress(100);

      if (data.success && Array.isArray(data.teams) && data.teams.length > 0) {
        setTeams(data.teams);
        const totalPlayers = data.teams.reduce((acc: number, t: any) => acc + (t.playersCount || t.players?.length || 0), 0);
        setImportSuccessMsg(`¡Reconstrucción completada con éxito! Se han recuperado ${data.teams.length} equipos y ${totalPlayers} jugadores a partir de las actas de este grupo.`);
      } else {
        setImportSuccessMsg('El proceso de reconstrucción ha finalizado. No se encontraron actas activas adicionales para este grupo.');
      }
    } catch (err: any) {
      console.error('Error during reconstruction:', err);
      setImportSuccessMsg('No se pudieron recuperar las actas de este grupo. Verifique que el grupo y la temporada contengan partidos jugados.');
    } finally {
      setIsReconstructing(false);
      setTimeout(() => setReconstructionProgress(0), 1000);
    }
  };

  // Direct FCF URL / Group ID / Match Acta Search State & Handlers
  const [isDirectUrlModalOpen, setIsDirectUrlModalOpen] = useState<boolean>(false);
  const [directUrlInput, setDirectUrlInput] = useState<string>('');
  const [isDirectSearching, setIsDirectSearching] = useState<boolean>(false);
  const [directSearchError, setDirectSearchError] = useState<string | null>(null);

  // Inspected Official Match Sheet (Acta) State
  const [inspectedActa, setInspectedActa] = useState<any | null>(null);
  const [isLoadingActa, setIsLoadingActa] = useState<boolean>(false);

  const handleOpenActaById = async (
    actaIdOrUrl: string,
    extraHints?: { matchUrl?: string; grupId?: string; clubId?: string; teamCode?: string; temporadaId?: string }
  ) => {
    setIsLoadingActa(true);
    try {
      const qs = new URLSearchParams({ query: actaIdOrUrl });
      if (extraHints?.matchUrl) qs.set('matchUrl', extraHints.matchUrl);
      if (extraHints?.grupId) qs.set('grupId', extraHints.grupId);
      if (extraHints?.clubId) qs.set('clubId', extraHints.clubId);
      if (extraHints?.teamCode) qs.set('teamCode', extraHints.teamCode);
      if (extraHints?.temporadaId) qs.set('temporadaId', extraHints.temporadaId);

      const res = await fetch(`/api/fcf/resolve-acta?${qs.toString()}`);
      if (!res.ok) throw new Error('No se pudo cargar el acta arbitral de la FCF');
      const data = await res.json();
      if (data.success && data.acta) {
        setInspectedActa(data.acta);
        if (Array.isArray(data.teams) && data.teams.length > 0) {
          setTeams(prev => {
            const map = new Map<string, FcfTeam>();
            for (const t of prev) map.set(t.name.toLowerCase().trim(), t);
            for (const t of data.teams) map.set(t.name.toLowerCase().trim(), t);
            return Array.from(map.values());
          });
        }
      } else {
        throw new Error(data.error || 'Acta no encontrada');
      }
    } catch (err: any) {
      console.error('Error opening match acta:', err);
      alert(err.message || 'Error al abrir el acta arbitral');
    } finally {
      setIsLoadingActa(false);
    }
  };

  useEffect(() => {
    if (isOpen && initialActaId) {
      handleOpenActaById(initialActaId);
    }
  }, [isOpen, initialActaId]);

  const handleDirectSearchSubmit = async (customQuery?: string) => {
    const rawQuery = (customQuery !== undefined ? customQuery : directUrlInput).trim();
    if (!rawQuery) {
      setDirectSearchError('Por favor, introduce el enlace de la FCF (acta, calendario, competición) o el ID');
      return;
    }

    setIsDirectSearching(true);
    setDirectSearchError(null);

    try {
      // 1. Check if rawQuery is an ACTA URL or match code (contains /acta, actaId, codacta, /partit/ or resolves via /api/fcf/resolve-acta)
      const isLikelyActa = /acta|partit|codacta|actaId/i.test(rawQuery);

      if (isLikelyActa) {
        try {
          const actaRes = await fetch(`/api/fcf/resolve-acta?query=${encodeURIComponent(rawQuery)}`);
          if (actaRes.ok) {
            const actaData = await actaRes.json();
            if (actaData.success && actaData.acta) {
              setInspectedActa(actaData.acta);
              if (Array.isArray(actaData.teams) && actaData.teams.length > 0) {
                setTeams(actaData.teams);
              }
              if (actaData.temporadaId) setSelectedSeason(actaData.temporadaId);
              if (actaData.disciplinaId) setSelectedDiscipline(actaData.disciplinaId);
              if (actaData.competicioId) {
                setCompetitions(prev => {
                  if (!prev.some(c => c.value === actaData.competicioId)) {
                    return [{ value: actaData.competicioId, label: actaData.acta.competitionName || `Competición ${actaData.competicioId}` }, ...prev];
                  }
                  return prev;
                });
                setSelectedComp(actaData.competicioId);
              }
              if (actaData.grupId) {
                setGroups(prev => {
                  if (!prev.some(g => g.value === actaData.grupId)) {
                    return [{ value: actaData.grupId, label: actaData.acta.groupName || `Grupo ${actaData.grupId}` }, ...prev];
                  }
                  return prev;
                });
                setSelectedGroup(actaData.grupId);
              }

              setImportSuccessMsg(`¡Acta del partido ${actaData.acta.homeTeam.name} vs ${actaData.acta.awayTeam.name} cargada con éxito! (${actaData.acta.homeTeam.players.length + actaData.acta.awayTeam.players.length} jugadores oficiales encontrados).`);
              setIsDirectUrlModalOpen(false);
              setDirectUrlInput('');
              return;
            }
          }
        } catch (actaErr) {
          console.warn('Acta resolution attempt note:', actaErr);
        }
      }

      let targetSeason = selectedSeason || '22';
      let targetDisc = selectedDiscipline || '19308236';
      let targetComp = selectedComp || '';
      let targetGroup = '';

      // Check if rawQuery is a URL or query string with params
      let searchParams: URLSearchParams | null = null;
      if (rawQuery.includes('?')) {
        try {
          const urlObj = new URL(rawQuery.startsWith('http') ? rawQuery : `https://www.fcf.cat/${rawQuery.replace(/^\/+/, '')}`);
          searchParams = urlObj.searchParams;
        } catch {
          const queryString = rawQuery.split('?')[1];
          searchParams = new URLSearchParams(queryString);
        }
      } else if (rawQuery.includes('&') || rawQuery.includes('=')) {
        searchParams = new URLSearchParams(rawQuery);
      }

      if (searchParams) {
        if (searchParams.get('temporadaId')) targetSeason = searchParams.get('temporadaId')!;
        if (searchParams.get('disciplinaId')) targetDisc = searchParams.get('disciplinaId')!;
        if (searchParams.get('competicioId')) targetComp = searchParams.get('competicioId')!;
        if (searchParams.get('grupId')) targetGroup = searchParams.get('grupId')!;
        if (searchParams.get('codgrupo')) targetGroup = searchParams.get('codgrupo')!;
        if (searchParams.get('grupoId')) targetGroup = searchParams.get('grupoId')!;
      } else {
        // Direct numeric ID (e.g. 55827439) or query itself
        const numMatch = rawQuery.match(/\d{5,12}/);
        if (numMatch) {
          targetGroup = numMatch[0];
        } else {
          // Pass the raw path URL directly to group-full to resolve
          targetGroup = rawQuery;
        }
      }

      // Update Season and Discipline state if found
      if (targetSeason) setSelectedSeason(targetSeason);
      if (targetDisc) setSelectedDiscipline(targetDisc);

      // Call group-full API to get official names, matches and teams
      const fullRes = await fetch(
        `/api/fcf/live/group-full?grupId=${encodeURIComponent(targetGroup || rawQuery)}&temporadaId=${encodeURIComponent(targetSeason)}&competicioId=${encodeURIComponent(targetComp)}&includeRosters=true`
      );

      if (fullRes.ok) {
        const fullData = await fullRes.json();
        const resolvedGrupId = fullData.grupId || targetGroup;
        const resolvedCompId = fullData.competicioId || targetComp;

        let compLabel = fullData.competitionName && fullData.competitionName !== 'Competición FCF' ? fullData.competitionName : (resolvedCompId ? `Competición ${resolvedCompId}` : 'Competición Oficial FCF');
        let grpLabel = fullData.groupName && fullData.groupName !== 'Grup Únic' ? fullData.groupName : (resolvedGrupId ? `Grupo ${resolvedGrupId}` : 'Grup Únic');

        if (Array.isArray(fullData.teams) && fullData.teams.length > 0) {
          setTeams(fullData.teams);
        }
        if (Array.isArray(fullData.matches) && fullData.matches.length > 0) {
          // Group matches by jornada
          const grouped: Record<string, any[]> = {};
          for (const m of fullData.matches) {
            const jKey = String(m.jornada || '1');
            if (!grouped[jKey]) grouped[jKey] = [];
            grouped[jKey].push({
              ...m,
              FECHA: m.date,
              COMIENZO1: m.time ? `${m.date} ${m.time}:00` : m.date,
              NOMBRE_CASA: m.homeTeamName,
              NOMBRE_FUERA: m.awayTeamName,
              GOLES_CASA: m.homeScore,
              GOLES_FUERA: m.awayScore,
              ESCUDO_CASA: m.homeTeamLogo || m.homeLogo,
              ESCUDO_FUERA: m.awayTeamLogo || m.awayLogo,
              CAMPO: m.venue,
              CODACTA: m.codActa,
              CERRADA: m.isClosed ? '1' : '0'
            });
          }
          setMatchesByJornada(grouped);
          const keys = Object.keys(grouped).sort((a, b) => parseInt(a) - parseInt(b));
          if (keys.length > 0) setSelectedJornada(keys[0]);
        }

        // Add to Competitions dropdown if missing
        if (resolvedCompId || compLabel) {
          const compVal = resolvedCompId || 'comp_fcf';
          setCompetitions(prev => {
            if (!prev.some(c => c.value === compVal)) {
              return [{ value: compVal, label: compLabel }, ...prev];
            }
            return prev;
          });
          setSelectedComp(compVal);
        }

        // Add to Groups dropdown if missing
        if (resolvedGrupId || grpLabel) {
          const grpVal = resolvedGrupId || 'grp_fcf';
          setGroups(prev => {
            if (!prev.some(g => g.value === grpVal)) {
              return [{ value: grpVal, label: grpLabel }, ...prev];
            }
            return prev;
          });
          setSelectedGroup(grpVal);
        }

        // Also fetch classification
        try {
          const classRes = await fetch(`/api/fcf/live/classificacio?grupId=${encodeURIComponent(resolvedGrupId)}&temporadaId=${encodeURIComponent(targetSeason)}`);
          if (classRes.ok) {
            const cData = await classRes.json();
            if (cData && Array.isArray(cData.data)) {
              setStandings(cData.data);
            }
          }
        } catch {}

        setImportSuccessMsg(`¡Grupo "${compLabel} - ${grpLabel}" cargado con éxito! Se obtuvieron ${fullData.teams?.length || 0} equipos y ${fullData.matches?.length || 0} partidos.`);
        setIsDirectUrlModalOpen(false);
        setDirectUrlInput('');
        setActiveMainTab('matches');
        return;
      }

      // If group-full failed, fallback to resolve-acta
      const fallbackActaRes = await fetch(`/api/fcf/resolve-acta?query=${encodeURIComponent(rawQuery)}`);
      if (fallbackActaRes.ok) {
        const fallbackActaData = await fallbackActaRes.json();
        if (fallbackActaData.success && fallbackActaData.acta) {
          setInspectedActa(fallbackActaData.acta);
          if (Array.isArray(fallbackActaData.teams) && fallbackActaData.teams.length > 0) {
            setTeams(fallbackActaData.teams);
          }
          setImportSuccessMsg(`¡Acta del partido ${fallbackActaData.acta.homeTeam.name} vs ${fallbackActaData.acta.awayTeam.name} cargada con éxito!`);
          setIsDirectUrlModalOpen(false);
          setDirectUrlInput('');
          return;
        }
      }

      setDirectSearchError('No se pudo identificar el enlace de la FCF (acta, grupo o competición). Asegúrate de pegar el enlace completo de la web de la FCF.');
    } catch (err: any) {
      console.error('Error handling direct FCF search:', err);
      setDirectSearchError(`Error al consultar el enlace: ${err.message || 'Compruebe la URL e inténtelo de nuevo'}`);
    } finally {
      setIsDirectSearching(false);
    }
  };

  // Escape key listener to close modal
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (isDirectUrlModalOpen) {
          setIsDirectUrlModalOpen(false);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose, isDirectUrlModalOpen]);

  // Track initial deep-link IDs so they are used once on open
  const initialCompRef = React.useRef(initialCompeticioId);
  const initialGroupRef = React.useRef(initialGrupId);
  const initialTeamIdRef = React.useRef(initialTeamId);
  const initialTeamNameRef = React.useRef(initialTeamName);
  const initialAutoOpenRef = React.useRef(Boolean(initialAutoOpenTeam || initialTeamId || initialTeamName));

  useEffect(() => {
    if (isOpen) {
      initialCompRef.current = initialCompeticioId;
      initialGroupRef.current = initialGrupId;
      initialTeamIdRef.current = initialTeamId;
      initialTeamNameRef.current = initialTeamName;
      initialAutoOpenRef.current = Boolean(initialAutoOpenTeam || initialTeamId || initialTeamName);
      if (initialTeamName) {
        setTeamSearchQuery(initialTeamName);
      }
    }
  }, [isOpen, initialCompeticioId, initialGrupId, initialTeamId, initialTeamName, initialAutoOpenTeam]);

  useEffect(() => {
    if (isOpen && initialTemporadaId) {
      setSelectedSeason(initialTemporadaId);
    }
  }, [isOpen, initialTemporadaId]);

  // 1. Initial Load: Sync Seasons & Disciplines
  useEffect(() => {
    if (!isOpen) return;

    const loadInitialData = async () => {
      try {
        const tRes = await fetch('/api/fcf/live/temporadas');
        if (tRes.ok) {
          const text = await tRes.text();
          let tData: any;
          try {
            tData = JSON.parse(text);
          } catch (e) {
            console.error('Failed to parse temporadas JSON:', text);
            return;
          }
          if (Array.isArray(tData) && tData.length > 0) {
            const uniqueMap = new Map<string, FcfSeason>();
            for (const item of tData) {
              const val = String(item.value || item.id || '');
              if (val && !uniqueMap.has(val)) {
                uniqueMap.set(val, {
                  value: val,
                  label: item.label || item.name || `Temporada ${val}`
                });
              }
            }
            if (uniqueMap.size > 0) {
              setTemporadas(Array.from(uniqueMap.values()));
            }
          }
        }

        // Live disciplines are bypassed to lock to Sala and Sala Femenino as requested
      } catch (err) {
        console.error('Error syncing FCF data:', err);
      }
    };

    loadInitialData();
  }, [isOpen]);

  // 2. Fetch competitions when season or discipline changes
  useEffect(() => {
    if (!isOpen || !selectedDiscipline || !selectedSeason) return;

    let isMounted = true;
    const fetchComps = async () => {
      setLoadingComps(true);
      try {
        const res = await fetch(`/api/fcf/live/competicions?disciplinaId=${selectedDiscipline}&temporadaId=${selectedSeason}`);
        if (res.ok) {
          const text = await res.text();
          let data: any;
          try {
            data = JSON.parse(text);
          } catch (e) {
            console.error('Failed to parse competitions JSON:', text);
            return;
          }
          if (isMounted && Array.isArray(data) && data.length > 0) {
            const targetCompId = initialCompRef.current || selectedComp;
            initialCompRef.current = undefined;
            const found = targetCompId ? data.find(c => String(c.value) === String(targetCompId)) : null;
            if (found) {
              setCompetitions(data);
              setSelectedComp(found.value);
            } else if (targetCompId) {
              const dirMatch = ALL_FCF_COMPETITIONS_DIRECTORY.find(d => String(d.competicioId) === String(targetCompId));
              const myClubMatch = myClubCompetitions.find(c => String(c.competicioId) === String(targetCompId));
              const compLabel = myClubMatch?.categoryName || dirMatch?.categoryName || `Competición ${targetCompId}`;
              const customCompItem = { value: targetCompId, label: compLabel };
              setCompetitions([customCompItem, ...data]);
              setSelectedComp(targetCompId);
            } else if (data.length > 0) {
              setCompetitions(data);
              setSelectedComp(data[0].value);
            }
          } else if (isMounted) {
            const targetCompId = initialCompRef.current || selectedComp;
            initialCompRef.current = undefined;
            if (targetCompId) {
              const dirMatch = ALL_FCF_COMPETITIONS_DIRECTORY.find(d => String(d.competicioId) === String(targetCompId));
              const myClubMatch = myClubCompetitions.find(c => String(c.competicioId) === String(targetCompId));
              const compLabel = myClubMatch?.categoryName || dirMatch?.categoryName || `Competición ${targetCompId}`;
              setCompetitions([{ value: targetCompId, label: compLabel }]);
              setSelectedComp(targetCompId);
            } else {
              setCompetitions([]);
              setSelectedComp('');
            }
          }
        }
      } catch (err) {
        console.error('Error fetching competitions:', err);
      } finally {
        if (isMounted) setLoadingComps(false);
      }
    };

    fetchComps();
    return () => { isMounted = false; };
  }, [isOpen, selectedDiscipline, selectedSeason]);

  // 3. Fetch groups when competition changes
  useEffect(() => {
    if (!isOpen || !selectedComp || !selectedSeason) return;

    let isMounted = true;
    const fetchGroups = async () => {
      setLoadingGroups(true);
      try {
        const res = await fetch(`/api/fcf/live/grupos?competicioId=${selectedComp}&temporadaId=${selectedSeason}`);
        if (res.ok) {
          const text = await res.text();
          let data: any;
          try {
            data = JSON.parse(text);
          } catch (e) {
            console.error('Failed to parse groups JSON:', text);
            return;
          }
          if (isMounted && Array.isArray(data) && data.length > 0) {
            const targetGroupId = initialGroupRef.current;
            initialGroupRef.current = undefined; // consume initial preference
            const found = targetGroupId ? data.find(g => String(g.value) === String(targetGroupId)) : null;
            if (found) {
              setGroups(data);
              setSelectedGroup(found.value);
            } else if (targetGroupId) {
              const dirMatch = ALL_FCF_COMPETITIONS_DIRECTORY.find(d => String(d.grupId) === String(targetGroupId));
              const customGroup = { value: targetGroupId, label: dirMatch?.groupName || `Grup ${targetGroupId}` };
              setGroups([customGroup, ...data]);
              setSelectedGroup(targetGroupId);
            } else {
              setGroups(data);
              setSelectedGroup(data[0].value);
            }
          } else if (isMounted) {
            const targetGroupId = initialGroupRef.current || selectedGroup || selectedComp || '1';
            initialGroupRef.current = undefined;
            const dirMatch = ALL_FCF_COMPETITIONS_DIRECTORY.find(d => String(d.grupId) === String(targetGroupId));
            const fallbackGroup = { value: targetGroupId, label: dirMatch?.groupName || 'Grup Únic' };
            setGroups([fallbackGroup]);
            setSelectedGroup(fallbackGroup.value);
          }
        }
      } catch (err) {
        console.error('Error fetching groups:', err);
        if (isMounted) {
          const targetGroupId = initialGroupRef.current || selectedGroup || selectedComp || '1';
          initialGroupRef.current = undefined;
          const fallbackGroup = { value: targetGroupId, label: 'Grup Únic' };
          setGroups([fallbackGroup]);
          setSelectedGroup(fallbackGroup.value);
        }
      } finally {
        if (isMounted) setLoadingGroups(false);
      }
    };

    fetchGroups();
    return () => { isMounted = false; };
  }, [isOpen, selectedComp, selectedSeason]);

  // 4. Fetch teams, matches, and standings when group changes
  useEffect(() => {
    if (!isOpen || !selectedGroup || !selectedSeason) return;

    // Fetch Teams with official crests
    const fetchTeams = async () => {
      setLoadingTeams(true);
      try {
        const res = await fetch(`/api/fcf/live/equipos?grupId=${selectedGroup}&temporadaId=${selectedSeason}&competicioId=${selectedComp}`);
        if (res.ok) {
          const text = await res.text();
          let data: any;
          try {
            data = JSON.parse(text);
          } catch (e) {
            console.error('Failed to parse teams JSON:', text);
            return;
          }
          if (Array.isArray(data)) {
            setTeams(data);
          }
        }
      } catch (err) {
        console.error('Error fetching teams:', err);
      } finally {
        setLoadingTeams(false);
      }
    };

    // Fetch Matches / Jornadas
    const fetchMatches = async () => {
      setLoadingMatches(true);
      try {
        const res = await fetch(`/api/fcf/live/partidos?grupId=${selectedGroup}&temporadaId=${selectedSeason}`);
        if (res.ok) {
          const text = await res.text();
          let data: any;
          try {
            data = JSON.parse(text);
          } catch (e) {
            console.error('Failed to parse matches JSON:', text);
            return;
          }
          if (data && typeof data === 'object') {
            const rawMap = (data.partidos && typeof data.partidos === 'object' && !Array.isArray(data.partidos))
              ? data.partidos
              : ((data.data && typeof data.data === 'object' && !Array.isArray(data.data)) ? data.data : data);
            const cleanRounds: Record<string, any[]> = {};
            for (const [k, v] of Object.entries(rawMap || {})) {
              if (Array.isArray(v)) {
                cleanRounds[k] = v;
              }
            }
            setMatchesByJornada(cleanRounds);
            const keys = Object.keys(cleanRounds).sort((a, b) => parseInt(a) - parseInt(b));
            if (keys.length > 0) {
              setSelectedJornada(keys[0]);
            }
          }
        }
      } catch (err) {
        console.error('Error fetching matches:', err);
      } finally {
        setLoadingMatches(false);
      }
    };

    // Fetch Classification
    const fetchStandings = async () => {
      setLoadingStandings(true);
      try {
        const res = await fetch(`/api/fcf/live/classificacio?grupId=${selectedGroup}&temporadaId=${selectedSeason}`);
        if (res.ok) {
          const text = await res.text();
          let data: any;
          try {
            data = JSON.parse(text);
          } catch (e) {
            console.error('Failed to parse standings JSON:', text);
            return;
          }
          if (data && Array.isArray(data.data)) {
            setStandings(data.data);
          }
        }
      } catch (err) {
        console.error('Error fetching standings:', err);
      } finally {
        setLoadingStandings(false);
      }
    };

    fetchTeams();
    fetchMatches();
    fetchStandings();
  }, [isOpen, selectedGroup, selectedSeason, selectedComp]);

  const handleSeasonChange = (direction: 'prev' | 'next') => {
    if (temporadas.length === 0) return;
    const currentIndex = temporadas.findIndex(s => s.value === selectedSeason);
    if (currentIndex === -1) return;
    
    let nextIndex = currentIndex;
    if (direction === 'next' && currentIndex > 0) nextIndex = currentIndex - 1;
    if (direction === 'prev' && currentIndex < temporadas.length - 1) nextIndex = currentIndex + 1;
    
    if (nextIndex !== currentIndex) {
      setSelectedSeason(temporadas[nextIndex].value);
    }
  };

  // 5. Fetch Squad Roster when inspecting a specific team
  const handleOpenTeamSquadModal = async (teamItem: FcfTeam) => {
    setInspectingTeam(teamItem);
    setLoadingRoster(true);
    setSearchPlayerQuery('');
    try {
      const teamClubIdHint = teamItem.fcfClubId || teamItem.fcfClubCode || (teamItem as any).clubId || '';
      const res = await fetch(
        `/api/fcf/live/team-roster?grupId=${encodeURIComponent(selectedGroup)}&teamName=${encodeURIComponent(teamItem.name)}&teamId=${encodeURIComponent(teamItem.id)}&clubId=${encodeURIComponent(teamClubIdHint)}&compName=${encodeURIComponent(currentCompLabel)}&category=${encodeURIComponent(detectedCategory)}&competicioId=${encodeURIComponent(selectedComp)}&temporadaId=${selectedSeason}&disciplinaId=${encodeURIComponent(selectedDiscipline)}`
      );
      if (res.ok || (Array.isArray(teamItem.players) && teamItem.players.length > 0)) {
        const data = res.ok ? await res.json() : {};
        const formattedShield = formatFcfShieldUrl(data.escudo || teamItem.logoUrl || teamItem.escudo || teamItem.name);
        const apiPlayers = Array.isArray(data.players) ? data.players : [];
        const preloadedPlayers = Array.isArray(teamItem.players) ? teamItem.players : [];
        const rawPlayers = apiPlayers.length > 0 ? [...preloadedPlayers, ...apiPlayers] : preloadedPlayers;
        const unifiedPlayers = unifyAndDeduplicatePlayers(rawPlayers);

        setRosterData({
          teamName: data.teamName || teamItem.name,
          teamId: data.teamId || teamItem.id,
          clubId: data.clubId || teamClubIdHint,
          escudo: formattedShield,
          venue: data.venue || teamItem.venue,
          players: unifiedPlayers,
          isFromClubCategory: data.isFromClubCategory
        });
        if (unifiedPlayers.length > 0) {
          setSelectedPlayerIds(new Set(unifiedPlayers.map((p: any) => p.id)));
        } else {
          setSelectedPlayerIds(new Set());
        }
      }
    } catch (err) {
      console.error('Error fetching team roster:', err);
    } finally {
      setLoadingRoster(false);
    }
  };

  // Auto-open requested audited team squad once the target group teams have loaded
  useEffect(() => {
    if (!isOpen || loadingTeams || teams.length === 0) return;
    if (initialGroupRef.current && String(selectedGroup) !== String(initialGroupRef.current)) return;

    const targetTid = initialTeamIdRef.current;
    const targetTName = initialTeamNameRef.current;
    if (!targetTid && !targetTName) return;

    const matched = teams.find(t => {
      const tCode = String((t as any).codequipo || t.id || '').trim();
      if (targetTid && tCode && tCode === String(targetTid).trim()) return true;
      return false;
    }) || (targetTName ? teams.find(t => isSafeTeamMatch(t.name, targetTName)) : undefined);

    if (matched) {
      initialTeamIdRef.current = undefined;
      initialTeamNameRef.current = undefined;
      if (initialAutoOpenRef.current) {
        initialAutoOpenRef.current = false;
        handleOpenTeamSquadModal(matched);
      }
    }
  }, [isOpen, loadingTeams, teams, selectedGroup]);

  // Open Sede Social / Pabellón Modal
  const handleOpenTeamLocationModal = (teamItem: FcfTeam) => {
    const teamLocationObj: Team = {
      id: teamItem.id || 'fcf_' + Math.random().toString(36).substr(2, 7),
      name: teamItem.name,
      category: detectedCategory,
      logoUrl: teamItem.logoUrl || teamItem.escudo || '',
      primaryColor: '#10b981',
      secondaryColor: '#0f172a',
      isRival: true
    };
    setInspectingTeamLocation(teamLocationObj);
  };

  // Current competition / group info
  const currentCompLabel = useMemo(() => {
    const foundComp = competitions.find(c => String(c.value) === String(selectedComp));
    if (foundComp) return foundComp.label;

    const foundMyClubComp = myClubCompetitions.find(c => String(c.competicioId || c.value) === String(selectedComp));
    if (foundMyClubComp) {
      return foundMyClubComp.categoryName || foundMyClubComp.label || 'Competición FCF';
    }

    if (selectedGroup) {
      const dirMatch = ALL_FCF_COMPETITIONS_DIRECTORY.find(d => String(d.grupId) === String(selectedGroup));
      if (dirMatch) return dirMatch.categoryName || dirMatch.name;
    }
    if (selectedComp) {
      const dirMatch = ALL_FCF_COMPETITIONS_DIRECTORY.find(d => String(d.competicioId || d.grupId) === String(selectedComp));
      if (dirMatch) return dirMatch.categoryName || dirMatch.name;
    }

    return 'Competición FCF';
  }, [competitions, selectedComp, myClubCompetitions, selectedGroup]);

  const currentGroupLabel = useMemo(() => {
    const foundGroup = groups.find(g => String(g.value) === String(selectedGroup));
    if (foundGroup) return foundGroup.label;

    const foundMyClubGroup = myClubCompetitions.find(c => String(c.grupId) === String(selectedGroup));
    if (foundMyClubGroup) {
      return foundMyClubGroup.groupName || 'Grup Únic';
    }

    if (selectedGroup) {
      const dirMatch = ALL_FCF_COMPETITIONS_DIRECTORY.find(d => String(d.grupId) === String(selectedGroup));
      if (dirMatch) return dirMatch.groupName || 'Grup Únic';
    }

    return 'Grup Únic';
  }, [groups, selectedGroup, myClubCompetitions]);

  const currentSeasonLabel = useMemo(() => {
    const found = temporadas.find(s => s.value === selectedSeason);
    if (found) return found.label;
    const staticFound = FCF_SEASONS.find(s => s.id === selectedSeason);
    return staticFound ? staticFound.label : (selectedSeason === 'ALL' ? 'Todas' : `Temporada ${selectedSeason}`);
  }, [temporadas, selectedSeason]);

  // Detected Age Category (Cadete, Juvenil, Infantil, Alevín, Benjamín, Senior...)
  const detectedCategory = useMemo(() => {
    return normalizeCategoryFromFcf(currentCompLabel);
  }, [currentCompLabel]);

  const ageCatInfo = useMemo(() => {
    return getAgeCategoryInfo(currentCompLabel);
  }, [currentCompLabel]);

  // ScrollIntoView button handlers for smooth navigation
  const handleSelectSeason = (seasonId: string, e?: React.MouseEvent<HTMLButtonElement>) => {
    setSelectedSeason(seasonId);
    if (e?.currentTarget) {
      e.currentTarget.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
    }
  };

  const handleSelectDiscipline = (disciplineId: string, e?: React.MouseEvent<HTMLButtonElement>) => {
    setSelectedDiscipline(disciplineId);
    fetchMyClubCompetitions(selectedSeason, disciplineId);
    if (e?.currentTarget) {
      e.currentTarget.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
    }
  };

  const handleSelectGroup = (groupId: string, e?: React.MouseEvent<HTMLButtonElement>) => {
    setSelectedGroup(groupId);
    if (e?.currentTarget) {
      e.currentTarget.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
    }
  };

  // Fetch ALL competitions for user's club across current & historical seasons
  const fetchMyClubCompetitions = async (seasonId = selectedSeason, disciplineId = selectedDiscipline) => {
    setLoadingMyClubComps(true);
    try {
      const nonRivals = existingTeams.filter(t => !t.isRival);
      const teamNames = nonRivals.map(t => t.name);
      const clubQuery = teamNames.length > 0
        ? teamNames[0].replace(/\s+[A-D]$/i, '').trim()
        : (localStorage.getItem('club_profile_name') || localStorage.getItem('my_club_name') || 'Ripoll');

      // Look for fcfClubId on any of my teams!
      const detectedClubId = nonRivals.find(t => t.fcfClubId)?.fcfClubId || nonRivals.find(t => t.fcfClubCode)?.fcfClubCode;
      
      // Or from futsal_club_profile in localStorage
      let clubProfileId = '';
      try {
        const savedProfile = localStorage.getItem('futsal_club_profile');
        if (savedProfile) {
          const parsed = JSON.parse(savedProfile);
          clubProfileId = parsed.fcfClubCode || parsed.fcfRealCode || parsed.id || '';
        }
      } catch (e) {}

      const lowerClubQuery = clubQuery.toLowerCase();
      const finalClubId = clubProfileId || detectedClubId || (
        lowerClubQuery.includes('ripollet') ? '9842' :
        (isRipollClubName(clubQuery) ? '15788' : '')
      );

      const params = new URLSearchParams();
      params.append('clubQuery', clubQuery);
      if (finalClubId) {
        params.append('clubId', finalClubId);
      }
      if (teamNames.length > 0) {
        params.append('teamNames', JSON.stringify(teamNames));
      }
      if (seasonId) params.append('temporadaId', seasonId);
      if (disciplineId) params.append('disciplinaId', disciplineId);

      const res = await fetch(`/api/fcf/my-club-competitions?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        const list = data.competitions || [];
        setMyClubCompetitions(list);
      }
    } catch (err) {
      console.error('Error fetching my club competitions:', err);
    } finally {
      setLoadingMyClubComps(false);
    }
  };

  // Always load club competitions immediately when modal is open or when season/discipline changes
  useEffect(() => {
    if (isOpen) {
      fetchMyClubCompetitions(selectedSeason, selectedDiscipline);
    }
  }, [isOpen, selectedSeason, selectedDiscipline]);

  const toggleMyClubOnly = () => {
    const next = !showOnlyMyClub;
    setShowOnlyMyClub(next);
    if (next) {
      fetchMyClubCompetitions(selectedSeason, selectedDiscipline);
    }
  };

  // Filtered competitions for my club based on selected season (deduplicated by competicioId)
  const displayMyClubCompetitions = useMemo(() => {
    if (!myClubCompetitions || myClubCompetitions.length === 0) return [];
    const isFemaleSelected = selectedDiscipline === '19308236-fem' || selectedDiscipline?.toLowerCase().includes('fem');
    const seenCompIds = new Set<string>();

    // Prefer discipline matches if present, otherwise show all of my club's competitions
    const disciplineMatches = myClubCompetitions.filter(c => {
      const isCompFem = Boolean(
        c.disciplinaId === '19308236-fem' ||
        c.isFemenino === true ||
        /femeni|femení|femenin|dona|noies|femenina/i.test(`${c.label || ''} ${c.categoryName || ''} ${c.teamName || ''} ${c.groupName || ''}`)
      );
      if (isFemaleSelected && !isCompFem) return false;
      if (!isFemaleSelected && isCompFem) return false;
      return true;
    });

    const source = disciplineMatches.length > 0 ? disciplineMatches : myClubCompetitions;

    return source.filter(c => {
      // 1. Season filter
      if (selectedSeason && selectedSeason !== 'ALL') {
        const cSeason = String(c.temporadaId || c.seasonId || '');
        if (cSeason && cSeason !== selectedSeason) {
          return false;
        }
      }

      // 2. Deduplicate by grupId and category+letter to show each unique team group without duplicates
      const gId = String(c.grupId || c.id || c.value || '');
      const { category, letter } = extractCategoryAndLetter(c.teamName || c.label || c.categoryName, c.category);
      const catKey = `${normalizeStr(category)}_${letter}`;
      const dedupKey = gId ? `${gId}_${catKey}` : catKey;
      if (seenCompIds.has(dedupKey) || (gId && seenCompIds.has(gId))) return false;
      seenCompIds.add(dedupKey);
      if (gId) seenCompIds.add(gId);
      return true;
    });
  }, [myClubCompetitions, selectedSeason, selectedDiscipline]);

  // List of all groups where ANY team of the club participates for the selected season and discipline
  const allMyClubGroups = useMemo(() => {
    return displayMyClubCompetitions;
  }, [displayMyClubCompetitions]);

  // Auto-select first matching group when displayMyClubCompetitions changes
  useEffect(() => {
    if (!showOnlyMyClub) return;
    if (displayMyClubCompetitions.length > 0) {
      const exists = displayMyClubCompetitions.some(c => String(c.grupId || c.value) === String(selectedGroup));
      if (!exists) {
        const first = displayMyClubCompetitions[0];
        if (first.competicioId) setSelectedComp(first.competicioId);
        if (first.grupId) setSelectedGroup(first.grupId);
      }
    }
  }, [showOnlyMyClub, displayMyClubCompetitions, selectedGroup]);

  const handleMyClubCompSelect = (groupKey: string) => {
    const found = myClubCompetitions.find(c => (
      String(c.grupId) === String(groupKey) || 
      String(c.id) === String(groupKey) || 
      String(c.competicioId || c.value) === String(groupKey)
    ));
    if (found) {
      if (found.disciplinaId && found.disciplinaId !== selectedDiscipline) {
        setSelectedDiscipline(found.disciplinaId);
      }
      if (found.temporadaId && found.temporadaId !== selectedSeason) {
        setSelectedSeason(found.temporadaId);
      }
      if (found.competicioId) setSelectedComp(found.competicioId);
      if (found.grupId) setSelectedGroup(found.grupId);
    }
  };

  // Filter groups when "Ver solo ligas de mi club" is active to only show groups containing my club
  const displayGroups = useMemo(() => {
    if (!showOnlyMyClub || !myClubCompetitions || myClubCompetitions.length === 0 || !selectedComp) {
      return groups;
    }
    const myClubGroupIds = new Set(
      myClubCompetitions
        .filter(item => String(item.competicioId || item.value) === String(selectedComp))
        .map(item => String(item.grupId))
        .filter(Boolean)
    );
    if (myClubGroupIds.size === 0) return groups;
    const filtered = groups.filter(g => myClubGroupIds.has(String(g.value)));
    return filtered.length > 0 ? filtered : groups;
  }, [groups, showOnlyMyClub, myClubCompetitions, selectedComp]);

  // Ensure valid group is selected when displayGroups updates in my-club mode
  useEffect(() => {
    if (showOnlyMyClub && displayGroups.length > 0) {
      const exists = displayGroups.some(g => String(g.value) === String(selectedGroup));
      if (!exists) {
        setSelectedGroup(displayGroups[0].value);
      }
    }
  }, [displayGroups, showOnlyMyClub, selectedGroup]);

  // Filtered competitions list for fast searching
  const filteredCompetitions = useMemo(() => {
    if (!compSearchQuery.trim()) return competitions;
    const q = compSearchQuery.toLowerCase();
    return competitions.filter(c => c.label.toLowerCase().includes(q));
  }, [competitions, compSearchQuery]);

  // Deduplicated & Unified teams list inside group (with user's club team prioritized at the top!)
  const filteredTeams = useMemo(() => {
    // 1. Deduplicate teams by FCF Club ID + letter/category or by ID/codequipo or normalized name
    const groupedMap = new Map<string, FcfTeam>();
    const namesSetMap = new Map<string, Set<string>>();

    for (const t of teams) {
      if (!t || !t.name || isRestTeamName(t.name)) continue;
      
      const { category, letter } = extractCategoryAndLetter(t.name, detectedCategory);
      const normCat = normalizeStr(category);
      const clubId = String(t.fcfClubId || t.fcfClubCode || t.clubId || '').trim();
      const teamId = String(t.fcfTeamId || t.codequipo || t.id || t.value || '').trim();
      const normName = normalizeStr(t.name);

      let key = '';
      const officialTeamId = String(t.fcfTeamId || t.codequipo || (t.id && /^\d+$/.test(String(t.id)) ? t.id : '') || '').trim();
      if (officialTeamId && !/name_comp|friendly|match/i.test(officialTeamId)) {
        key = `FCF_TEAM_${officialTeamId}`;
      } else if (clubId && teamId && teamId !== normName) {
        key = `FCF_${clubId}_${teamId}`;
      } else if (clubId) {
        key = `CLUB_${clubId}_${normCat}_${letter}`;
      } else if (teamId && teamId !== normName) {
        key = `ID_${teamId}_${normCat}_${letter}`;
      } else {
        key = `NAME_${normName}_${normCat}_${letter}`;
      }

      if (!groupedMap.has(key)) {
        groupedMap.set(key, { ...t });
        namesSetMap.set(key, new Set([t.name]));
      } else {
        const existing = groupedMap.get(key)!;
        namesSetMap.get(key)!.add(t.name);
        if (t.alias) namesSetMap.get(key)!.add(t.alias);
        if (Array.isArray(t.aliases)) t.aliases.forEach(a => a && namesSetMap.get(key)!.add(a));

        // Merge properties
        if (!existing.logoUrl && (t.logoUrl || t.escudo)) {
          existing.logoUrl = t.logoUrl || t.escudo;
          existing.escudo = t.logoUrl || t.escudo;
        }
        if (!existing.playersCount && t.playersCount) {
          existing.playersCount = t.playersCount;
        }
        if ((!existing.players || existing.players.length === 0) && (t.players && t.players.length > 0)) {
          existing.players = t.players;
        }
        if (!existing.venue && t.venue) {
          existing.venue = t.venue;
        }
        if (!existing.fcfClubId && t.fcfClubId) {
          existing.fcfClubId = t.fcfClubId;
        }
        if (!existing.fcfClubCode && t.fcfClubCode) {
          existing.fcfClubCode = t.fcfClubCode;
        }
        if (!existing.fcfTeamId && t.fcfTeamId) {
          existing.fcfTeamId = t.fcfTeamId;
        }
        if (!existing.codequipo && t.codequipo) {
          existing.codequipo = t.codequipo;
        }
      }
    }

    const unifiedList: FcfTeam[] = [];
    groupedMap.forEach((team, key) => {
      const allNames = Array.from(namesSetMap.get(key) || []).filter(Boolean);
      unifiedList.push({
        ...team,
        aliases: allNames.length > 1 ? allNames : (team.aliases || [team.name])
      });
    });

    let list = unifiedList;
    if (teamSearchQuery.trim()) {
      const q = teamSearchQuery.toLowerCase();
      list = unifiedList.filter(t => 
        t.name.toLowerCase().includes(q) || 
        (t.id && t.id.includes(q)) ||
        (t.aliases && t.aliases.some(a => a.toLowerCase().includes(q)))
      );
    }

    const isMyClubFcfTeam = (t: FcfTeam): boolean => {
      const tClubId = String(t.fcfClubId || t.clubId || t.fcfClubCode || '').trim();
      if (tClubId && resolvedFinalClubId && tClubId === String(resolvedFinalClubId).trim()) return true;
      if (resolvedFinalClubId === '15788' && isRipollClubName(t.name)) return true;
      if (isClubTokenMatch(t.name, resolvedFinalClubName)) return true;
      return existingTeams.some(et => !et.isRival && isSafeTeamMatch(et.name, t.name, et.fcfTeamId || et.codequipo, t.codequipo || t.id));
    };

    return [...list].sort((a, b) => {
      const aIsMyClub = isMyClubFcfTeam(a);
      const bIsMyClub = isMyClubFcfTeam(b);

      if (aIsMyClub && !bIsMyClub) return -1;
      if (!aIsMyClub && bIsMyClub) return 1;
      return a.name.localeCompare(b.name);
    });
  }, [teams, teamSearchQuery, resolvedFinalClubId, resolvedFinalClubName, existingTeams, detectedCategory]);

  // Filtered players inside inspected team squad
  const filteredRosterPlayers = useMemo(() => {
    if (!rosterData || !rosterData.players) return [];
    if (!searchPlayerQuery.trim()) return rosterData.players;
    const q = searchPlayerQuery.toLowerCase();
    return rosterData.players.filter(p =>
      p.name.toLowerCase().includes(q) ||
      (p.dorsal && p.dorsal.includes(q)) ||
      (p.isGoalkeeper && 'portero porter portera gk'.includes(q)) ||
      (p.isCaptain && 'capitan capità cap'.includes(q))
    );
  }, [rosterData, searchPlayerQuery]);

  // Available Jornadas list
  const availableJornadas = useMemo(() => {
    return Object.keys(matchesByJornada).sort((a, b) => parseInt(a) - parseInt(b));
  }, [matchesByJornada]);

  // 1-CLICK GROUP & COMPETITION IMPORT (WITH ACCURATE CATEGORY, ALL MATCHES AND ALL TEAM SQUADS/PLANTILLAS!)
  const handleImportFullGroup = async () => {
    if (!selectedGroup || !onImportCompetition) return;
    setIsImportingGroup(true);
    try {
      const controller = new AbortController();
      const tOut = setTimeout(() => controller.abort(), 45000);
      let groupData: any = null;
      try {
        const res = await fetch(
          `/api/fcf/live/group-full?grupId=${selectedGroup}&compName=${encodeURIComponent(currentCompLabel)}&seasonName=${encodeURIComponent(currentSeasonLabel)}&groupName=${encodeURIComponent(currentGroupLabel)}&temporadaId=${selectedSeason}&includeRosters=true&refresh=1`,
          { signal: controller.signal }
        );
        if (res.ok) {
          groupData = await res.json();
        }
      } catch {} finally {
        clearTimeout(tOut);
      }

      const initialStandings = groupData?.fcfStandings || groupData?.standings || [];
      const expectedFinished = computeExpectedFinishedFromStandings(initialStandings);
      const initialMatches = Array.isArray(groupData?.matches) ? groupData.matches : [];
      const returnedFinished = initialMatches.filter(isFeedMatchFinished).length;

      if (
        !groupData ||
        initialMatches.length === 0 ||
        Boolean(groupData?.isSyntheticFallback) ||
        (expectedFinished > 0 && returnedFinished < expectedFinished)
      ) {
        try {
          const syncRes = await fetch(
            `/api/fcf/live/group-sync?grupId=${selectedGroup}&temporadaId=${selectedSeason}&force=true&fast=1`
          );
          if (syncRes.ok) {
            const syncData = await syncRes.json();
            const syncMatches = Array.isArray(syncData?.matches) ? syncData.matches : [];
            if (syncMatches.length > 0) {
              const mergedMatches = mergeFcfMatchFeeds(initialMatches, syncMatches);
              groupData = {
                ...(syncData || {}),
                ...(groupData || {}),
                matches: mergedMatches,
                standings: (groupData?.standings?.length ? groupData.standings : syncData?.standings) || [],
                fcfStandings: (groupData?.fcfStandings?.length ? groupData.fcfStandings : syncData?.fcfStandings) || [],
                goleadores: (groupData?.goleadores?.length ? groupData.goleadores : syncData?.goleadores) || []
              };
            }
          }
        } catch {}
      }

      if (!groupData) throw new Error('Error al obtener datos completos del grupo');

      // 1. Create a reliable ID map for each team (deduplicating teams first)
      const deduplicatedGroupTeamsMap = new Map<string, any>();
      for (const t of (groupData.teams || [])) {
        if (!t || !t.name || isRestTeamName(t.name)) continue;
        const { category, letter } = extractCategoryAndLetter(t.name, detectedCategory);
        const normCat = normalizeStr(category);
        const clubId = String(t.fcfClubId || t.fcfClubCode || t.clubId || '').trim();
        const teamId = String(t.fcfTeamId || t.codequipo || t.id || t.value || '').trim();
        const normName = normalizeStr(t.name);

        let key = '';
        const officialTeamId = String(t.fcfTeamId || t.codequipo || '').trim();
        if (officialTeamId && !/name_comp|friendly|match/i.test(officialTeamId)) {
          key = `FCF_TEAM_${officialTeamId}`;
        } else if (clubId && teamId && teamId !== normName) {
          key = `FCF_${clubId}_${teamId}`;
        } else if (clubId) {
          key = `CLUB_${clubId}_${normCat}_${letter}`;
        } else {
          key = `NAME_${normName}_${normCat}_${letter}`;
        }

        if (!deduplicatedGroupTeamsMap.has(key)) {
          deduplicatedGroupTeamsMap.set(key, { ...t });
        } else {
          const existing = deduplicatedGroupTeamsMap.get(key)!;
          if (t.players && t.players.length > 0) {
            existing.players = [...(existing.players || []), ...t.players];
          }
        }
      }
      const rawGroupTeams = Array.from(deduplicatedGroupTeamsMap.values());

      const teamIdMap = new Map<string, string>();
      const newTeamsList: (Partial<Team> & { players?: any[] })[] = [];
      const updatedExistingTeamsList: (Partial<Team> & { players?: any[] })[] = [];
      let totalPlayersImported = 0;

      for (const t of rawGroupTeams) {
        if (!t || !t.name || isRestTeamName(t.name)) continue;
        const cleanName = (t.name || '').trim().toLowerCase();
        const rawPlayers = (t.players || []).map((p: any) => ({
          name: p.name,
          number: p.number || (p.dorsal ? parseInt(p.dorsal) : undefined) || 0,
          position: normalizePlayerPosition(p.position, p.isGoalkeeper),
          isGoalkeeper: p.isGoalkeeper,
          isCaptain: p.isCaptain,
          teamName: t.name
        }));
        const formattedPlayers = unifyAndDeduplicatePlayers(rawPlayers);
        totalPlayersImported += formattedPlayers.length;
        
        // Helper: Check if team belongs to My Club (strict word-boundary & Ripoll/Ripollet guard + 15788/42000224 equivalence)
        const teamClubCode = String(t.fcfClubId || t.clubId || t.fcfClubCode || '').trim();
        const resolvedClubStr = String(resolvedFinalClubId || '').trim();
        const isRipollResolvedClub = resolvedClubStr === '15788' || resolvedClubStr === '42000224';
        const isMineByCode = Boolean(
          teamClubCode && resolvedClubStr && (
            teamClubCode === resolvedClubStr ||
            (isRipollResolvedClub && (teamClubCode === '15788' || teamClubCode === '42000224'))
          )
        );
        const isMineByName = Boolean(isClubTokenMatch(t.name, resolvedFinalClubName));
        const isMineByExistingNonRival = existingTeams.some(et => !et.isRival && isSafeTeamMatch(et.name, t.name, et.fcfTeamId || et.codequipo, (t as any).codequipo || t.id));
        const isMineByClubPattern = isRipollResolvedClub && isRipollClubName(t.name);
        const isMine = isMineByCode || isMineByName || isMineByExistingNonRival || isMineByClubPattern;

        // Check if team already exists in the app (either as local club team or existing rival)
        const incomingCodequipo = String((t as any).codequipo || t.id || '').trim();
        const incomingFcfTeamId = String(t.id || (t as any).codequipo || '').trim();
        const incomingLetter = (t as any).letter || (t as any).letra_equipo || extractTeamLetterSafe(t.name);
        const incomingIsFem = Boolean((t as any).isFemenino || /femeni|femení|femenin|dona|noies|femenina/i.test(t.name || ''));

        let existingMatch = existingTeams.find(et => {
          const etCodequipo = String(et.codequipo || et.fcfTeamId || '').trim();
          const etFcfTeamId = String(et.fcfTeamId || et.codequipo || '').trim();
          
          if (incomingCodequipo && (etCodequipo === incomingCodequipo || etFcfTeamId === incomingCodequipo)) return true;
          if (incomingFcfTeamId && (etCodequipo === incomingFcfTeamId || etFcfTeamId === incomingFcfTeamId)) return true;
          
          return false;
        });

        if (!existingMatch) {
          existingMatch = existingTeams.find(et => {
            if (!isSafeTeamMatch(et.name, t.name)) return false;
            const etLetter = et.letter || extractTeamLetterSafe(et.name);
            if (incomingLetter && etLetter && incomingLetter !== etLetter) return false;
            const etIsFem = Boolean((et as any).isFemenino || /femeni|femení|femenin|dona|noies|femenina/i.test(`${et.name || ''} ${et.category || ''}`));
            if (etIsFem !== incomingIsFem) return false;
            return !et.category || !detectedCategory || et.category.toLowerCase() === detectedCategory.toLowerCase();
          });
        }

        const matchedCompetitionKits = Array.isArray(groupData.kits)
          ? groupData.kits.filter((k: any) =>
              (incomingCodequipo && String(k.CODEQUIPO || k.codequipo || k.teamId || '') === incomingCodequipo) ||
              (incomingFcfTeamId && String(k.CODEQUIPO || k.codequipo || k.teamId || '') === incomingFcfTeamId) ||
              (k.NOMBRE_EQUIPO && isSafeTeamMatch(k.NOMBRE_EQUIPO, t.name))
            )
          : [];
        const resolvedTeamKits = normalizeAndSortFcfKits(
          (Array.isArray(t.kits) && t.kits.length > 0) ? t.kits : matchedCompetitionKits
        );
        const primaryKitColor = resolvedTeamKits[0]?.COLOR_CAMISETA1;
        const secondaryKitColor = resolvedTeamKits[0]?.COLOR_CAMISETA2 || resolvedTeamKits[1]?.COLOR_CAMISETA1;

        const registerTeamIdAliases = (resolvedId: string) => {
          if (incomingCodequipo) teamIdMap.set(`code:${incomingCodequipo}`, resolvedId);
          if (incomingFcfTeamId) teamIdMap.set(`code:${incomingFcfTeamId}`, resolvedId);
          teamIdMap.set(cleanName, resolvedId);
          teamIdMap.set(cleanName.replace(/\s+/g, ' '), resolvedId);
          const normKey = normalizeStr(t.name);
          if (normKey) teamIdMap.set(`norm:${normKey}`, resolvedId);
        };

        if (existingMatch) {
          registerTeamIdAliases(existingMatch.id);
          const mergedMatchKits = resolvedTeamKits.length > 0
            ? mergeIncomingAndExistingKits(resolvedTeamKits, existingMatch.kits)
            : (existingMatch.kits || []);
          const shouldReplaceKits = mergedMatchKits.length > 0 && (!existingMatch.kits?.length || arePlaceholderKits(existingMatch.kits) || mergedMatchKits.length > (existingMatch.kits?.length || 0));
          updatedExistingTeamsList.push({
            ...existingMatch,
            isRival: isMine ? false : existingMatch.isRival,
            category: detectedCategory || existingMatch.category,
            venue: t.venue || existingMatch.venue,
            logoUrl: t.logoUrl || existingMatch.logoUrl,
            fcfClubId: t.fcfClubId || t.clubId || t.fcfClubCode || (existingMatch as any).fcfClubId,
            fcfClubCode: t.fcfClubCode || t.fcfClubId || t.clubId || (existingMatch as any).fcfClubCode,
            fcfTeamId: t.id || (t as any).codequipo || (existingMatch as any).fcfTeamId,
            codequipo: (t as any).codequipo || t.id || (existingMatch as any).codequipo,
            players: formattedPlayers,
            ...(shouldReplaceKits ? {
              kits: mergedMatchKits,
              primaryColor: mergedMatchKits[0]?.COLOR_CAMISETA1 || primaryKitColor || existingMatch.primaryColor,
              secondaryColor: mergedMatchKits[0]?.COLOR_CAMISETA2 || mergedMatchKits[1]?.COLOR_CAMISETA1 || secondaryKitColor || existingMatch.secondaryColor
            } : {})
          });
        } else {
          const teamId = isMine ? ('team_' + Math.random().toString(36).substr(2, 9)) : ('rival_' + Math.random().toString(36).substr(2, 9));
          registerTeamIdAliases(teamId);

          newTeamsList.push({
            id: teamId,
            name: t.name,
            logoUrl: t.logoUrl || '',
            category: detectedCategory, // Accurate category (Cadete, Juvenil, Infantil, Senior...)
            isRival: !isMine,
            primaryColor: primaryKitColor || (isMine ? '#10b981' : '#3b82f6'),
            secondaryColor: secondaryKitColor || '#0f172a',
            venue: t.venue || '',
            fcfClubId: t.fcfClubId || t.clubId || t.fcfClubCode,
            fcfClubCode: t.fcfClubCode || t.fcfClubId || t.clubId,
            fcfTeamId: t.id || (t as any).codequipo,
            codequipo: (t as any).codequipo || t.id,
            players: formattedPlayers,
            ...(resolvedTeamKits.length > 0 ? { kits: resolvedTeamKits } : {})
          });
        }
      }

      // 2. Map all match fixtures with proper teamAId & teamBId and deduplication
      const rawMappedMatches = (groupData.matches || []).map((m: any) => {
        const rawHome = (m.homeTeamName || '').trim();
        const rawAway = (m.awayTeamName || '').trim();

        const isHomeRest = Boolean(rawHome && isRestTeamName(rawHome));
        const isAwayRest = Boolean(rawAway && isRestTeamName(rawAway));
        const isExplicitRestFlag = String(m.descansa) === '1' || m.descansa === true || String(m.descanso) === '1' || m.descanso === true || m.isRestDay === true || m.status === 'REST';
        const isRest = isExplicitRestFlag || isHomeRest || isAwayRest;

        const parsedJornada = m.jornada
          ? Number(m.jornada)
          : (typeof m.jornadaTitle === 'string' && m.jornadaTitle.match(/\d+/)
              ? Number(m.jornadaTitle.match(/\d+/)![0])
              : undefined);
        const matchDate = normalizeMatchDate(m.date || m.data || m.data_partit || m.fecha || m.FECHA || m.FECHA_JORNADA || m.COMIENZO1, false);
        const hasScores = m.homeScore !== undefined && m.homeScore !== null && m.homeScore !== '' && m.awayScore !== undefined && m.awayScore !== null && m.awayScore !== '';
        const isPostponed = Boolean(m.isPostponed || m.status === 'POSTPONED' || m.status === 'APLAZADO');
        const isFinished = !isRest && !isPostponed && (hasScores || m.status === 'FINISHED' || m.isClosed === true);
        const resolvedCodActa = m.codActa || m.actaId || m.codi_acta || m.CODACTA || undefined;

        const resolveMappedTeamId = (rawName: string, rawCode?: string): string => {
          const code = String(rawCode || '').trim();
          if (code && teamIdMap.has(`code:${code}`)) return teamIdMap.get(`code:${code}`)!;
          const low = rawName.trim().toLowerCase();
          if (low && teamIdMap.has(low)) return teamIdMap.get(low)!;
          const squashed = low.replace(/\s+/g, ' ');
          if (squashed && teamIdMap.has(squashed)) return teamIdMap.get(squashed)!;
          const norm = normalizeStr(rawName);
          if (norm && teamIdMap.has(`norm:${norm}`)) return teamIdMap.get(`norm:${norm}`)!;
          return '';
        };

        if (isRest) {
          const restingName = isHomeRest ? (isAwayRest ? '' : rawAway) : rawHome;
          const restingCode = isHomeRest ? (isAwayRest ? '' : (m.awayTeamCode || m.CODEQUIPO_FUERA)) : (m.homeTeamCode || m.CODEQUIPO_CASA);
          const teamAId = resolveMappedTeamId(restingName, restingCode);

          return {
            id: m.id || ('m_rest_' + Math.random().toString(36).substr(2, 9)),
            teamAId,
            teamBId: '',
            isRestDay: true,
            status: 'REST',
            scoreA: undefined,
            scoreB: undefined,
            date: matchDate,
            time: '',
            location: '',
            jornada: parsedJornada,
            eventTitle: m.jornadaTitle || `Jornada ${parsedJornada || 1}`,
            eventType: 'LIGA',
            homeTeamName: rawHome,
            awayTeamName: rawAway
          };
        }

        const teamAId = resolveMappedTeamId(rawHome, m.homeTeamCode || m.CODEQUIPO_CASA);
        const teamBId = resolveMappedTeamId(rawAway, m.awayTeamCode || m.CODEQUIPO_FUERA);

        return {
          id: m.id || ('m_' + Math.random().toString(36).substr(2, 9)),
          teamAId,
          teamBId,
          scoreA: isFinished && hasScores ? Number(m.homeScore) : undefined,
          scoreB: isFinished && hasScores ? Number(m.awayScore) : undefined,
          status: isPostponed ? 'POSTPONED' : (isFinished ? 'FINISHED' : 'SCHEDULED'),
          isPostponed,
          postponedReason: isPostponed ? (m.postponedReason || 'Aplazado por la federación') : undefined,
          date: matchDate,
          time: m.time || m.hora || m.hora_partit || m.COMIENZO1 || '',
          location: m.venue || '',
          jornada: parsedJornada,
          eventTitle: m.jornadaTitle || `Jornada ${parsedJornada || 1}`,
          eventType: 'LIGA',
          homeTeamName: rawHome,
          awayTeamName: rawAway,
          homeTeamCode: m.homeTeamCode || m.CODEQUIPO_CASA,
          awayTeamCode: m.awayTeamCode || m.CODEQUIPO_FUERA,
          homeClubCode: m.homeClubCode || m.CODCLUB_CASA,
          awayClubCode: m.awayClubCode || m.CODCLUB_FUERA,
          homeShield: m.homeShield,
          awayShield: m.awayShield,
          matchUrl: m.matchUrl,
          officialActaUrl: m.officialActaUrl,
          actaId: resolvedCodActa,
          codActa: resolvedCodActa,
          events: m.events || [],
          goals: m.goals || m.officialGoals || m.fcfOfficialData?.officialGoals || [],
          cards: m.cards || m.officialCards || m.fcfOfficialData?.officialCards || [],
          lineupA: m.lineupA || [],
          lineupB: m.lineupB || [],
          initialLineupA: m.initialLineupA,
          initialLineupB: m.initialLineupB,
          lineupDetailsA: m.lineupDetailsA || (m as any).lineup_details_a,
          lineupDetailsB: m.lineupDetailsB || (m as any).lineup_details_b,
          referee: m.referee,
          coachingStaff: m.coachingStaff,
          rivalLineupText: m.rivalLineupText,
          fcfOfficialData: m.fcfOfficialData || {
            officialScoreA: isFinished && hasScores ? Number(m.homeScore) : undefined,
            officialScoreB: isFinished && hasScores ? Number(m.awayScore) : undefined,
            officialGoals: m.goals || m.officialGoals || [],
            officialCards: m.cards || m.officialCards || [],
            officialReferees: m.referee,
            officialActaUrl: m.officialActaUrl || m.matchUrl,
            jugadores_equipo_local: m.jugadores_equipo_local || m.localPlayers || [],
            jugadores_equipo_visitante: m.jugadores_equipo_visitante || m.visPlayers || [],
            tecnicos_equipo_local: m.tecnicos_equipo_local || [],
            tecnicos_equipo_visitante: m.tecnicos_equipo_visitante || [],
            fcfSyncedAt: Date.now()
          }
        };
      });

      const uniqueMatchesMap = new Map<string, any>();
      for (const m of rawMappedMatches) {
        const actaKey = m.codActa || m.actaId;
        const roundKey = m.jornada || m.eventTitle || '1';
        const key = actaKey
          ? `acta_${actaKey}`
          : `j_${roundKey}_${m.isRestDay ? 'rest' : 'match'}_${(m.homeTeamName || '').toLowerCase().trim()}___${(m.awayTeamName || '').toLowerCase().trim()}`;
        const existing = uniqueMatchesMap.get(key);
        if (!existing) {
          uniqueMatchesMap.set(key, m);
        } else {
          const existingHasScore = existing.status === 'FINISHED' || (existing.scoreA !== undefined && existing.scoreA !== null);
          const newHasScore = m.status === 'FINISHED' || (m.scoreA !== undefined && m.scoreA !== null);
          if (newHasScore && !existingHasScore) {
            uniqueMatchesMap.set(key, m);
          } else if (!existingHasScore && !newHasScore) {
            if (m.date && !existing.date) {
              uniqueMatchesMap.set(key, m);
            }
          }
        }
      }
      const mappedMatches = Array.from(uniqueMatchesMap.values());

      const dirMatch = ALL_FCF_COMPETITIONS_DIRECTORY.find(
        d => String(d.grupId) === String(selectedGroup) || String(d.competicioId || d.id) === String(selectedComp)
      );

      const officialCompName = dirMatch?.name || groupData.competitionName || currentCompLabel;
      const officialDivision = dirMatch?.delegation ? `${dirMatch.delegation} - ${dirMatch.groupName || currentGroupLabel}` : (dirMatch?.groupName || currentGroupLabel || 'FCF Oficial');
      const officialCategory = dirMatch?.categoryName ? normalizeCategoryFromFcf(dirMatch.categoryName) : (detectedCategory || normalizeCategoryFromFcf(currentCompLabel || currentGroupLabel));
      const fullCompName = officialCompName.includes(currentGroupLabel) || officialCompName.includes(dirMatch?.groupName || '')
        ? officialCompName
        : `${officialCompName}${dirMatch?.groupName ? ' - ' + dirMatch.groupName : (currentGroupLabel && currentGroupLabel !== 'Grup Únic' ? ' - ' + currentGroupLabel : '')}`;

      const mappedStandings = (groupData.standings || []).map((row: any) => {
        const teamObj = row.team || {};
        const teamName = (teamObj.name || '').trim();
        const logo = formatFcfShieldUrl(teamObj.logo || teamObj.escudo || teamName);
        return {
          position: parseInt(row.position || '0') || 0,
          teamName,
          teamCode: String(teamObj.teamId || ''),
          escudo: logo,
          points: parseInt(row.points || '0'),
          played: parseInt(row.played || '0'),
          won: parseInt(row.won || '0'),
          drawn: parseInt(row.drawn || '0'),
          lost: parseInt(row.lost || '0'),
          goalsFor: parseInt(row.goalsFor || '0'),
          goalsAgainst: parseInt(row.goalsAgainst || '0'),
          goalDiff: parseInt(row.goalsFor || '0') - parseInt(row.goalsAgainst || '0'),
          sanction: row.sanction || '0',
          promocion: row.promocion || ''
        };
      });

      const mappedGoleadores = (groupData.goleadores || []).map((g: any) => ({
        name: (g.nombre_jugador || g.name || '').trim(),
        teamName: (g.nombre_equipo || g.team || '').trim(),
        goals: parseInt(g.goles || g.goals || '0'),
        penalties: parseInt(g.penalti || g.penalties || '0'),
        played: parseInt(g.total || g.played || '0'),
        teamCode: String(g.codequipo || ''),
        playerCode: String(g.codjugador || ''),
        escudo: formatFcfShieldUrl(g.escudo || g.nombre_equipo),
        dorsal: (g.dorsal || g.numero || g.dorsal_jugador || g.num) ? String(g.dorsal || g.numero || g.dorsal_jugador || g.num).trim() : undefined
      }));

      await onImportCompetition({
        competitionName: fullCompName,
        division: officialDivision,
        category: officialCategory,
        temporadaId: selectedSeason,
        seasonYear: resolveSeasonYearFromId(selectedSeason),
        newTeams: newTeamsList,
        existingTeamsUpdated: updatedExistingTeamsList,
        allParticipatingTeamIds: Array.from(new Set(teamIdMap.values())),
        matches: mappedMatches,
        fixtures: mappedMatches,
        fcfGrupId: selectedGroup,
        fcfCompId: selectedComp,
        fcfSeasonId: selectedSeason,
        fcfStandings: mappedStandings,
        fcfGoleadores: mappedGoleadores,
        kits: Array.isArray(groupData.kits) ? groupData.kits : undefined
      });

      const playersDetail = totalPlayersImported > 0 ? `, ${totalPlayersImported} jugadores en plantillas` : '';
      setImportSuccessMsg(
        `¡Grupo "${fullCompName}" importado al 100% sin duplicidades! Se guardaron ${newTeamsList.length + updatedExistingTeamsList.length} equipos${playersDetail} y ${mappedMatches.length} partidos oficiales.`
      );
      setTimeout(() => setImportSuccessMsg(null), 7000);
    } catch (err: any) {
      console.error('Error importing full group:', err);
      alert(`Error al importar el grupo: ${err.message}`);
    } finally {
      setIsImportingGroup(false);
    }
  };

  // Toggle Player selection in Roster sub-modal
  const toggleSelectPlayer = (id: string) => {
    const next = new Set(selectedPlayerIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelectedPlayerIds(next);
  };

  const selectAllPlayers = () => {
    if (!rosterData || !rosterData.players) return;
    if (selectedPlayerIds.size === rosterData.players.length) {
      setSelectedPlayerIds(new Set());
    } else {
      setSelectedPlayerIds(new Set(rosterData.players.map(p => p.id)));
    }
  };

  // Import Inspected Team Roster into App Club
  const handleImportToApp = () => {
    if (!rosterData || !rosterData.players || !onImportPlayers || rosterData.players.length === 0) return;
    const filteredSelected = rosterData.players.filter(p => selectedPlayerIds.has(p.id));
    const selected = filteredSelected.length > 0 ? filteredSelected : rosterData.players;

    const appPlayers: (Partial<Player> & { isGoalkeeper?: boolean; teamName?: string })[] = selected.map(p => {
      const validId = resolveValidFcfId((p as any).idFcf || p.id || (p as any).idjugador || (p as any).codjugador, p.name);
      return {
        id: validId,
        name: p.name,
        number: p.number || (p.dorsal ? parseInt(p.dorsal) : undefined) || 0,
        position: p.isGoalkeeper ? 'GK' : 'ALA',
        isGoalkeeper: p.isGoalkeeper,
        isCaptain: p.isCaptain,
        idFcf: validId,
        teamName: rosterData.teamName
      };
    });

    const importCat = detectedCategory || rosterData.isFromClubCategory || currentCompLabel;
    const aliasToUse = (rosterData as any).alias || (rosterData as any).rawTeamName;
    const belongsToMyClub = Boolean(
      isClubTokenMatch(rosterData.teamName, resolvedFinalClubName) ||
      (resolvedFinalClubId === '15788' && isRipollClubName(rosterData.teamName))
    );
    const cid = (rosterData as any)?.clubId || (inspectingTeam as any)?.fcfClubId || (inspectingTeam as any)?.fcfClubCode || (inspectingTeam as any)?.clubId || (belongsToMyClub ? resolvedFinalClubId : undefined);
    const tid = (rosterData as any)?.teamId || (inspectingTeam as any)?.id || (inspectingTeam as any)?.codequipo;
    const rawStaff = (rosterData as any).technicalStaff || (rosterData as any).technicalTeam || (rosterData as any).staff || [];
    const seasonYearVal = resolveSeasonYearFromId(selectedSeason);
    const isFullRosterImport = (filteredSelected.length === 0 || filteredSelected.length === rosterData.players.length) && appPlayers.length >= 5;
    const importedKitsList = normalizeAndSortFcfKits(
      Array.isArray((rosterData as any).kits) && (rosterData as any).kits.length > 0
        ? (rosterData as any).kits
        : (Array.isArray((inspectingTeam as any)?.kits) ? (inspectingTeam as any).kits : [])
    );
    onImportPlayers(rosterData.teamName, appPlayers, importCat, rosterData.venue, undefined, aliasToUse, cid, cid, tid, rawStaff, importedKitsList.length > 0 ? importedKitsList : undefined, seasonYearVal, { replaceStalePlayers: isFullRosterImport });
    const staffNote = rawStaff.length > 0 ? ` y ${rawStaff.length} miembros del cuerpo técnico` : '';
    setImportSuccessMsg(`¡${selected.length} jugadores${staffNote} y sede de ${rosterData.teamName} importados con éxito a la aplicación!`);
    setTimeout(() => setImportSuccessMsg(null), 4000);
  };

  // Export Squad as CSV
  const handleDownloadCSV = () => {
    if (!rosterData || !rosterData.players) return;
    const selected = rosterData.players.filter(p => selectedPlayerIds.has(p.id));
    if (selected.length === 0) return;

    const headers = ['Dorsal', 'Nombre Completo', 'Posicion', 'Capitan', 'Equipo'];
    const rows = selected.map(p => [
      p.dorsal || p.number || '',
      `"${p.name.replace(/"/g, '""')}"`,
      p.isGoalkeeper ? 'Portero' : 'Jugador de Campo',
      p.isCaptain ? 'Sí' : 'No',
      `"${rosterData.teamName.replace(/"/g, '""')}"`
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,\uFEFF' + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `Plantilla_${rosterData.teamName.replace(/[^a-zA-Z0-9]/g, '_')}_FCF.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Copy Squad to Clipboard
  const handleCopyToClipboard = () => {
    if (!rosterData || !rosterData.players) return;
    const selected = rosterData.players.filter(p => selectedPlayerIds.has(p.id));
    if (selected.length === 0) return;

    const text = `📋 PLANTILLA OFICIAL FCF: ${rosterData.teamName}\n` +
      selected.map((p, idx) => `${p.dorsal ? `#${p.dorsal}` : `${idx + 1}.`} ${p.name} ${p.isGoalkeeper ? '(POR)' : ''} ${p.isCaptain ? '(C)' : ''}`).join('\n');

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).catch(err => console.error("Clipboard copy failed:", err));
    }
    setCopiedMsg(true);
    setTimeout(() => setCopiedMsg(false), 2500);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[850] bg-zinc-950 flex flex-col overflow-hidden animate-in fade-in duration-200 text-white">
      {/* 1. TOP BAR ROW 1: BRANDING + CATEGORY + AUDIT + CLOSE */}
      <div className="w-full px-3 sm:px-6 py-2 border-b border-zinc-800 bg-zinc-900/95 backdrop-blur flex items-center justify-between shrink-0 shadow-sm relative z-30">
        <div className="absolute top-0 left-0 w-full h-0.5 bg-gradient-to-r from-emerald-500 via-teal-500 to-blue-500 opacity-60" />
        
        {/* Left Column: Branding & Category */}
        <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
          <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-gradient-to-br from-emerald-500 to-teal-700 border border-emerald-400/40 flex items-center justify-center text-white shadow shrink-0">
            <Trophy className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-white" />
          </div>
          <div className="flex items-center gap-1.5 min-w-0">
            <h1 className="text-xs sm:text-sm font-black text-white tracking-tight flex items-center gap-1.5 whitespace-nowrap">
              Plantillas FCF
              <span className={`px-1.5 py-0.2 rounded text-[9px] font-black uppercase tracking-wider border shadow-sm ${ageCatInfo.badgeClass}`}>
                {detectedCategory}
              </span>
            </h1>
            <span className="text-[9px] text-zinc-500 font-bold hidden md:inline">
              • Oficial
            </span>
          </div>
        </div>

        {/* Right Column: Audit Club Teams + Close Button */}
        <div className="flex items-center gap-1.5 shrink-0">
          {/* Audit My Club Teams Button */}
          <button
            type="button"
            onClick={() => setShowAuditClubTeamsModal(true)}
            className="px-2 py-1 sm:px-2.5 sm:py-1.5 rounded-lg text-[10px] sm:text-[11px] font-black flex items-center gap-1 transition-all cursor-pointer border shrink-0 whitespace-nowrap bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border-amber-500/30 active:scale-95 shadow-sm"
            title="Comprobar y auditar los equipos federados oficiales identificados como mi club en la FCF"
          >
            <ShieldCheck className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span className="hidden xs:inline sm:inline">Equipos Mi Club</span>
            <span className="px-1 py-0.2 rounded bg-amber-500/20 text-[9px] font-mono font-bold">
              {allMyClubGroups.length > 0 ? allMyClubGroups.length : '8'}
            </span>
          </button>

          {/* Standard Modal Close Button */}
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 sm:p-2 rounded-lg bg-zinc-800/90 hover:bg-zinc-700 text-zinc-300 hover:text-white flex items-center justify-center shadow cursor-pointer active:scale-95 shrink-0 border border-zinc-700/60 transition-all"
            title="Cerrar ventana (Esc)"
          >
            <X className="w-4 h-4 stroke-[2.5]" />
          </button>
        </div>
      </div>

      {/* 2. TOP BAR ROW 2: 2 EQUAL COLUMNS (DISCIPLINE & SEASON) */}
      <div className="w-full px-3 sm:px-6 py-1.5 bg-zinc-950/95 border-b border-zinc-800/80 shrink-0">
        <div className="grid grid-cols-2 gap-2 sm:gap-3 max-w-full">
          {/* Column 1: Disciplines (Fútbol Sala Masc/Mixt | Femení) */}
          <div className="flex items-center bg-zinc-900 border border-zinc-800 rounded-lg p-0.5 shadow-inner min-w-0">
            {disciplines.length > 0 ? (
              disciplines.map((d, dIdx) => (
                <button
                  key={`roster_disc_${d.value}_${dIdx}`}
                  onClick={(e) => handleSelectDiscipline(d.value, e)}
                  className={`flex-1 min-w-0 px-1.5 py-1 rounded-md text-[10px] sm:text-xs font-black transition-all cursor-pointer text-center truncate ${
                    selectedDiscipline === d.value
                      ? 'bg-zinc-800 text-emerald-400 shadow-sm border border-emerald-500/30 font-black'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                  title={d.label}
                >
                  {d.value.includes('fem') ? 'Sala Fem' : 'Sala Masc/Mixt'}
                </button>
              ))
            ) : (
              <span className="text-[10px] text-zinc-500 font-bold px-2 py-0.5">Fútbol Sala</span>
            )}
          </div>

          {/* Column 2: Season Selector */}
          <div className="flex items-center gap-1 bg-zinc-900 border border-zinc-800 hover:border-amber-500/40 rounded-lg px-2 py-1 shadow-inner transition-colors min-w-0 relative">
            <Calendar className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <select
              value={selectedSeason}
              onChange={(e) => setSelectedSeason(e.target.value)}
              className="w-full bg-transparent text-[10px] sm:text-xs font-black text-amber-300 select-none cursor-pointer outline-none truncate pr-4"
            >
              {temporadas.map((s, sIdx) => (
                <option key={`roster_season_opt_${s.value}_${sIdx}`} value={s.value} className="bg-zinc-900 text-white">
                  {s.label}
                </option>
              ))}
            </select>
            <ChevronDown className="w-3 h-3 text-amber-400/80 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>
        </div>
      </div>

      {/* 3. COMPETITION / GROUP SELECTOR & ACTIONS ROW */}
      <div className="px-3 sm:px-6 py-2 bg-zinc-950 border-b border-zinc-800/80 flex flex-col md:flex-row md:items-center justify-between gap-2 shrink-0">
        {/* Left: Competition / Group Dropdown + Solo Mi Club toggle */}
        <div className="flex-1 flex items-center gap-2 min-w-0 w-full">
          {/* Toggle Solo Mi Club */}
          <button
            type="button"
            onClick={toggleMyClubOnly}
            className={cn(
              "px-2.5 py-1.5 rounded-lg text-[11px] font-black flex items-center gap-1.5 transition-all cursor-pointer border shrink-0 whitespace-nowrap active:scale-95",
              showOnlyMyClub
                ? "bg-amber-500 text-black border-amber-400 shadow-sm shadow-amber-500/20"
                : "bg-zinc-900 text-zinc-300 border-zinc-800 hover:border-zinc-700 hover:text-white"
            )}
            title={showOnlyMyClub ? "Mostrando únicamente los grupos de tu club. Haz clic para ver todas las competiciones y grupos de la FCF." : "Filtrar para ver únicamente los grupos de tu club"}
          >
            <Trophy className={cn("w-3.5 h-3.5", showOnlyMyClub ? "text-black fill-black" : "text-amber-400")} />
            <span>{showOnlyMyClub ? "Mi Club" : "Todas"}</span>
            {loadingMyClubComps && <Loader2 className="w-3 h-3 animate-spin text-amber-300 ml-0.5" />}
          </button>

          {/* Dropdown Selector */}
          <div className="relative flex-1 min-w-0">
            <Filter className={cn("w-3 h-3 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none", showOnlyMyClub ? "text-amber-400" : "text-emerald-500")} />
            {showOnlyMyClub ? (
              <select
                value={selectedGroup}
                onChange={(e) => handleMyClubCompSelect(e.target.value)}
                disabled={loadingMyClubComps}
                className="w-full bg-zinc-900 border border-amber-500/50 hover:border-amber-400 rounded-lg pl-8 pr-7 py-1.5 text-xs text-amber-300 focus:outline-none font-black truncate cursor-pointer shadow-sm appearance-none"
              >
                {loadingMyClubComps ? (
                  <option>Buscando grupos de tu club...</option>
                ) : displayMyClubCompetitions.length > 0 ? (
                  displayMyClubCompetitions.map((c, cIdx) => {
                    const cleanLabel = c.label || `${c.teamName ? `${c.teamName} - ` : ''}${c.categoryName || ''} (${c.groupName || `Grupo ${c.grupId}`})`;
                    return (
                      <option key={`my_club_comp_${c.grupId || c.id}_${cIdx}`} value={c.grupId || c.value}>
                        {cleanLabel}
                      </option>
                    );
                  })
                ) : (
                  <option value="">
                    {selectedDiscipline === '19308236-fem' || selectedDiscipline?.toLowerCase().includes('fem')
                      ? 'No hay grupos femeninos de tu club para la temporada seleccionada'
                      : 'No hay grupos de tu club para la temporada/disciplina seleccionada'}
                  </option>
                )}
              </select>
            ) : (
              <select
                value={selectedComp}
                onChange={(e) => {
                  setSelectedComp(e.target.value);
                  setSelectedGroup('');
                }}
                disabled={loadingComps}
                className="w-full bg-zinc-900 border border-zinc-800 hover:border-zinc-700 rounded-lg pl-8 pr-7 py-1.5 text-xs text-white focus:outline-none focus:border-emerald-500 font-black truncate cursor-pointer shadow-sm appearance-none"
              >
                {loadingComps ? (
                  <option>Cargando competiciones oficiales FCF...</option>
                ) : filteredCompetitions.length > 0 ? (
                  filteredCompetitions.map((c, cIdx) => (
                    <option key={`roster_comp_opt_${c.value}_${cIdx}`} value={c.value}>
                      {c.label}
                    </option>
                  ))
                ) : (
                  <option>No se encontraron competiciones</option>
                )}
              </select>
            )}
            <ChevronDown className="w-3.5 h-3.5 text-zinc-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>
        </div>

        {/* Right: Search by URL, Full Import, Reconstruct & Reset */}
        <div className="flex items-center gap-1.5 shrink-0 flex-wrap justify-end">
          {/* Direct Search by FCF URL / ID */}
          <button
            type="button"
            onClick={() => {
              setDirectSearchError(null);
              setIsDirectUrlModalOpen(prev => !prev);
            }}
            className={cn(
              "px-2.5 py-1 rounded-lg border text-[11px] font-black transition-all flex items-center gap-1 shrink-0 cursor-pointer active:scale-95",
              isDirectUrlModalOpen
                ? "bg-amber-500 text-black border-amber-400"
                : "bg-blue-600/20 hover:bg-blue-600/30 text-blue-300 border-blue-500/30"
            )}
            title="Buscar o cargar grupo pegando el enlace directo de la FCF (ej: https://www.fcf.cat/ca/competicio?...)"
          >
            <Link2 className="w-3 h-3 text-amber-400" />
            <span>Enlace FCF</span>
          </button>

          {/* Import Full Group Button */}
          {onImportCompetition && selectedGroup && (
            <button
              type="button"
              onClick={handleImportFullGroup}
              disabled={isImportingGroup || loadingTeams}
              className="px-2.5 py-1 rounded-lg text-[11px] font-black bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white shadow flex items-center gap-1.5 transition-all cursor-pointer active:scale-95 border border-emerald-400/30 shrink-0"
              title={`Importar todos los equipos, pabellones y partidos de ${currentGroupLabel} a tu aplicación`}
            >
              {isImportingGroup ? (
                <Loader2 className="w-3 h-3 animate-spin text-white" />
              ) : (
                <Sparkles className="w-3 h-3 text-emerald-200" />
              )}
              <span>Importar Grupo</span>
            </button>
          )}

          {/* Reconstruct from Actas */}
          <button
            type="button"
            onClick={handleReconstruct}
            className={cn(
              "px-2 py-1 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-300 hover:text-emerald-400 hover:border-emerald-400/40 transition-all flex items-center gap-1 text-[11px] font-bold shrink-0 cursor-pointer",
              isReconstructing && "pointer-events-none"
            )}
            title="Reconstruir plantilla desde actas jugadas de FCF"
          >
            {isReconstructing ? (
              <div className="flex items-center gap-1">
                <Loader2 className="w-3 h-3 animate-spin text-emerald-400" />
                <span className="text-[9px] font-mono text-emerald-300">{reconstructionProgress}%</span>
              </div>
            ) : (
              <>
                <FileText className="w-3 h-3 text-emerald-400" />
                <span className="hidden sm:inline">Actas</span>
              </>
            )}
          </button>

          {/* Reset Search Button */}
          <button
            type="button"
            onClick={() => {
              setTeamSearchQuery('');
              setShowOnlyMyClub(true);
              fetchMyClubCompetitions(selectedSeason, selectedDiscipline);
              setDirectSearchError(null);
            }}
            className="p-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-emerald-400 border border-zinc-800 transition-all cursor-pointer shrink-0"
            title="Reiniciar búsqueda y actualizar competiciones"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* 3. SLIM ROW FOR QUICK ACCESS TO ALL CLUB GROUPS */}
      <div className="px-3 sm:px-6 py-1 bg-zinc-900/80 border-b border-zinc-800/80 flex flex-col gap-1 shrink-0">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar w-full py-0.5">
          <span className="text-[9px] font-black text-amber-400 uppercase tracking-wider shrink-0 flex items-center gap-1 bg-amber-500/10 px-2 py-0.5 rounded-md border border-amber-500/20">
            <Trophy className="w-2.5 h-2.5 text-amber-400 shrink-0" />
            <span>Grupos Mi Club:</span>
          </span>

          {allMyClubGroups.length > 0 ? (
            allMyClubGroups.map((cg, cgIdx) => {
              const isSelected = String(selectedComp) === String(cg.competicioId || cg.value) && String(selectedGroup) === String(cg.grupId);
              return (
                <button
                  key={`my_club_grp_btn_${cg.competicioId || cg.value}_${cg.grupId}_${cgIdx}`}
                  type="button"
                  onClick={() => {
                    if (cg.disciplinaId && cg.disciplinaId !== selectedDiscipline) {
                      setSelectedDiscipline(cg.disciplinaId);
                    }
                    if (cg.temporadaId && cg.temporadaId !== selectedSeason) {
                      setSelectedSeason(cg.temporadaId);
                    }
                    setSelectedComp(cg.competicioId || cg.value);
                    setSelectedGroup(cg.grupId);
                  }}
                  className={cn(
                    "px-2.5 py-0.5 rounded-lg text-[10px] font-black whitespace-nowrap transition-all cursor-pointer border shadow-sm flex items-center gap-1 active:scale-95",
                    isSelected
                      ? "bg-amber-500 text-black border-amber-400 shadow-amber-500/20 font-black"
                      : "bg-zinc-950 text-zinc-300 border-zinc-800 hover:text-white hover:border-amber-500/40"
                  )}
                  title={`${cg.teamName ? `${cg.teamName} - ` : ''}${cg.categoryName || ''} (${cg.groupName || ''})`}
                >
                  <span className={cn(
                    "px-1 py-0.2 rounded text-[8px] font-bold uppercase",
                    isSelected ? "bg-black/20 text-black" : "bg-amber-500/20 text-amber-300 border border-amber-500/30"
                  )}>
                    {cg.category || 'Equipo'}
                  </span>
                  <span>{cg.groupName}</span>
                </button>
              );
            })
          ) : (
            <span className="text-[10px] text-zinc-500 italic">Buscando todos los grupos de tu club...</span>
          )}
        </div>

        {/* Sub-row: Otros grupos de la competición seleccionada si los hay (solo visible al explorar Todas las competiciones) */}
        {!showOnlyMyClub && groups.length > 1 && (
          <div className="flex items-center gap-1.5 pt-0.5 border-t border-white/5 overflow-x-auto no-scrollbar w-full">
            <span className="text-[9px] font-bold text-zinc-500 uppercase shrink-0 flex items-center gap-1">
              <Layers className="w-2.5 h-2.5 text-zinc-500 shrink-0" />
              <span>Otros grupos:</span>
            </span>
            <div className="flex items-center gap-1 overflow-x-auto no-scrollbar py-0.5">
              {groups.map((g, gIdx) => {
                const isSelected = selectedGroup === g.value;
                return (
                  <button
                    key={`roster_all_grp_btn_${g.value}_${gIdx}`}
                    type="button"
                    onClick={(e) => handleSelectGroup(g.value, e)}
                    className={cn(
                      "px-2 py-0.5 rounded text-[9px] font-bold whitespace-nowrap transition-all cursor-pointer border active:scale-95",
                      isSelected
                        ? "bg-emerald-500 text-black border-emerald-400 font-black shadow-sm"
                        : "bg-zinc-950/80 text-zinc-400 border-zinc-800 hover:text-white hover:border-zinc-700"
                    )}
                  >
                    {g.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* 3. MAIN SECTION TABS (FULL-WIDTH) */}
      <div className="px-4 sm:px-6 bg-zinc-900 border-b border-zinc-800 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-1">
          <button
            onClick={() => setActiveMainTab('teams')}
            className={`px-4 py-3 text-xs sm:text-sm font-bold flex items-center gap-2 border-b-2 transition-all cursor-pointer ${
              activeMainTab === 'teams'
                ? 'border-emerald-500 text-emerald-400 bg-emerald-500/10 font-black'
                : 'border-transparent text-zinc-400 hover:text-white'
            }`}
          >
            <Shield className="w-4 h-4" />
            <span>Equipos y Plantillas ({teams.length})</span>
          </button>

          <button
            onClick={() => setActiveMainTab('matches')}
            className={`px-4 py-3 text-xs sm:text-sm font-bold flex items-center gap-2 border-b-2 transition-all cursor-pointer ${
              activeMainTab === 'matches'
                ? 'border-emerald-500 text-emerald-400 bg-emerald-500/10 font-black'
                : 'border-transparent text-zinc-400 hover:text-white'
            }`}
          >
            <Calendar className="w-4 h-4" />
            <span>Partidos por Jornada ({availableJornadas.length} jornadas)</span>
          </button>

          <button
            onClick={() => setActiveMainTab('standings')}
            className={`px-4 py-3 text-xs sm:text-sm font-bold flex items-center gap-2 border-b-2 transition-all cursor-pointer ${
              activeMainTab === 'standings'
                ? 'border-emerald-500 text-emerald-400 bg-emerald-500/10 font-black'
                : 'border-transparent text-zinc-400 hover:text-white'
            }`}
          >
            <Trophy className="w-4 h-4" />
            <span>Clasificación Oficial ({standings.length})</span>
          </button>
        </div>

        <div className="flex items-center gap-2.5">
          {onImportCompetition && selectedGroup && (
            <button
              type="button"
              onClick={handleImportFullGroup}
              disabled={isImportingGroup || loadingTeams}
              className="hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-black bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30 transition-all cursor-pointer active:scale-95 shrink-0"
              title="Importar todos los equipos y partidos de este grupo a tu app"
            >
              <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
              <span>Importar Grupo ({teams.length} Equipos)</span>
            </button>
          )}

          {activeMainTab === 'teams' && (
            <div className="relative w-48 sm:w-64 hidden sm:block">
              <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={teamSearchQuery}
                onChange={(e) => setTeamSearchQuery(e.target.value)}
                placeholder="Buscar equipo..."
                className="w-full bg-zinc-950 border border-zinc-800 rounded-lg pl-8 pr-3 py-1.5 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-emerald-500"
              />
            </div>
          )}
        </div>
      </div>

      {/* 4. MAIN CONTENT VIEWPORT */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-6 bg-zinc-950">
        {/* Banner Informativo con Botón de Importar Grupo */}
        {selectedGroup && (
          <div className="mb-5 p-3.5 sm:p-4 rounded-2xl bg-gradient-to-r from-emerald-950/40 via-zinc-900 to-zinc-900/90 border border-emerald-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-lg">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
                <Sparkles className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs font-black text-white">{currentCompLabel}</span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                    {currentGroupLabel}
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-zinc-800 text-zinc-300 border border-white/10">
                    {teams.length} Equipos Oficiales
                  </span>
                </div>
                <p className="text-[11px] text-zinc-400 mt-0.5">
                  Importa en 1 clic todos los equipos, escudos, sedes GPS y el calendario de partidos de este grupo a tu aplicación.
                </p>
              </div>
            </div>

            {onImportCompetition && (
              <button
                type="button"
                onClick={handleImportFullGroup}
                disabled={isImportingGroup || loadingTeams}
                className="px-4 py-2 rounded-xl text-xs font-black bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-black shadow-lg shadow-emerald-950/50 flex items-center justify-center gap-2 transition-all cursor-pointer active:scale-95 shrink-0 border border-emerald-300/40 font-mono"
              >
                {isImportingGroup ? (
                  <Loader2 className="w-4 h-4 animate-spin text-black" />
                ) : (
                  <Download className="w-4 h-4 text-black stroke-[2.5]" />
                )}
                <span>Importar Grupo Completo</span>
              </button>
            )}
          </div>
        )}

        {/* TAB 1: EQUIPOS Y PLANTILLAS (FULL-WIDTH GRID) */}
        {activeMainTab === 'teams' && (
          <div>
            {loadingTeams ? (
              <div className="py-20 flex flex-col items-center justify-center text-center space-y-3">
                <Loader2 className="w-8 h-8 animate-spin text-emerald-500" />
                <p className="text-sm font-bold text-zinc-300">Cargando equipos y escudos de la FCF...</p>
              </div>
            ) : filteredTeams.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                {filteredTeams.map((teamItem, tIdx) => {
                  const shieldUrl = formatFcfShieldUrl(teamItem.logoUrl || teamItem.escudo || teamItem.name);
                  const pCount = teamItem.playersCount ?? teamItem.players?.length;
                  const isMyClub = Boolean(
                    (teamItem.fcfClubId && teamItem.fcfClubId === resolvedFinalClubId) ||
                    (teamItem.clubId && teamItem.clubId === resolvedFinalClubId) ||
                    (resolvedFinalClubId === '15788' && isRipollClubName(teamItem.name)) ||
                    isClubTokenMatch(teamItem.name, resolvedFinalClubName) ||
                    existingTeams.some(et => !et.isRival && isSafeTeamMatch(et.name, teamItem.name, et.fcfTeamId || et.codequipo, teamItem.codequipo || teamItem.id))
                  );

                  return (
                    <div
                      key={`${teamItem.id || teamItem.name}-${tIdx}`}
                      className={cn(
                        "p-4 rounded-2xl transition-all flex flex-col justify-between group shadow-md",
                        isMyClub
                          ? "bg-amber-500/10 border-2 border-amber-500/60 ring-2 ring-amber-500/20 shadow-amber-500/10"
                          : "bg-zinc-900/80 border border-zinc-800 hover:border-emerald-500/50 hover:bg-zinc-900"
                      )}
                    >
                      <div>
                        {/* Top: Shield on LEFT, Team text & info on RIGHT */}
                        <div className="flex items-center gap-3.5">
                          {/* Crest on left (frameless, enlarged) */}
                          <div className="w-14 h-14 sm:w-16 sm:h-16 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                            {shieldUrl ? (
                              <img
                                src={shieldUrl}
                                alt={teamItem.name}
                                className="w-full h-full object-contain drop-shadow-md"
                                onError={(e) => {
                                  const target = e.target as HTMLImageElement;
                                  target.style.display = 'none';
                                  if (target.parentElement && !target.parentElement.querySelector('.fallback-shield')) {
                                    const fallback = document.createElement('div');
                                    fallback.className = 'fallback-shield text-emerald-400 flex items-center justify-center';
                                    fallback.innerHTML = '<svg class="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"></path></svg>';
                                    target.parentElement.appendChild(fallback);
                                  }
                                }}
                              />
                            ) : (
                              <Shield className="w-8 h-8 text-emerald-400 drop-shadow" />
                            )}
                          </div>

                          {/* Text (Team Name, Category & Details) to the RIGHT of the Shield */}
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-1 mb-1">
                              <span className="px-1.5 py-0.5 rounded text-[9px] font-mono text-zinc-400 bg-zinc-950 border border-zinc-800">
                                ID {teamItem.value || teamItem.id}
                              </span>
                              <div className="flex items-center gap-1">
                                {isMyClub && (
                                  <span className="px-1.5 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider bg-amber-500 text-black border border-amber-400 flex items-center gap-1 shadow-sm">
                                    <Trophy className="w-2.5 h-2.5 fill-black" />
                                    <span>Mi Club</span>
                                  </span>
                                )}
                                <span className="px-1.5 py-0.5 rounded-full text-[9px] font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 flex items-center gap-1 shrink-0">
                                  <Users className="w-2.5 h-2.5 text-emerald-400" />
                                  <span>{pCount !== undefined && pCount > 0 ? `${pCount} Jug.` : 'FCF'}</span>
                                </span>
                              </div>
                            </div>

                            <h3 className={cn(
                              "text-sm font-black leading-snug transition-colors break-words",
                              isMyClub ? "text-amber-300 group-hover:text-amber-200" : "text-white group-hover:text-emerald-300"
                            )}>
                              {teamItem.name}
                            </h3>

                            {/* Selector if multiple names/aliases exist for this unified team */}
                            {teamItem.aliases && teamItem.aliases.length > 1 && (
                              <div className="mt-1.5 flex items-center gap-1">
                                <Tag className="w-3 h-3 text-amber-400 shrink-0" />
                                <select
                                  value={teamItem.name}
                                  onChange={(e) => {
                                    const selected = e.target.value;
                                    setTeams(prev => prev.map(t => 
                                      (t.id === teamItem.id || t.value === teamItem.value || (t.fcfClubId && t.fcfClubId === teamItem.fcfClubId)) 
                                        ? { ...t, name: selected } 
                                        : t
                                    ));
                                  }}
                                  className="bg-zinc-950 text-[10px] text-amber-300 font-bold border border-amber-500/40 rounded px-1.5 py-0.5 outline-none cursor-pointer max-w-full truncate shadow-sm"
                                  title="Selector de nombres y alias disponibles para este equipo"
                                >
                                  {teamItem.aliases.map((aliasName) => (
                                    <option key={aliasName} value={aliasName} className="bg-zinc-900 text-white">
                                      {aliasName}
                                    </option>
                                  ))}
                                </select>
                              </div>
                            )}

                            <p className="text-[11px] text-zinc-400 mt-1 flex items-center gap-1 flex-wrap">
                              <span className="font-semibold text-emerald-400/90 shrink-0">{detectedCategory}</span>
                              <span>•</span>
                              <span className="break-words">{currentGroupLabel}</span>
                            </p>
                          </div>
                        </div>
                      </div>

                      {/* Action Buttons */}
                      <div className="mt-4 pt-3 border-t border-zinc-800/80 grid grid-cols-3 gap-1.5">
                        <button
                          onClick={() => handleOpenTeamSquadModal(teamItem)}
                          className="px-2 py-2 rounded-xl text-[11px] font-black bg-zinc-800 hover:bg-zinc-700 text-zinc-200 border border-zinc-700 flex items-center justify-center gap-1 transition-all cursor-pointer active:scale-95"
                          title="Ver y explorar plantilla completa con jugadores, dorsales y actas"
                        >
                          <Users className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                          <span>Ver</span>
                        </button>

                        {onImportPlayers && (
                          <button
                            onClick={() => handleImportClick(teamItem)}
                            disabled={importingTeamId === teamItem.id}
                            className="px-2 py-2 rounded-xl text-[11px] font-black bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white shadow-md flex items-center justify-center gap-1 transition-all cursor-pointer active:scale-95 disabled:opacity-50"
                            title="Importar plantilla de este equipo directamente a la aplicación"
                          >
                            {importingTeamId === teamItem.id ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                            ) : (
                              <Sparkles className="w-3.5 h-3.5 shrink-0" />
                            )}
                            <span>Importar</span>
                          </button>
                        )}

                        <button
                          onClick={() => handleOpenTeamLocationModal(teamItem)}
                          className="px-2 py-2 rounded-xl text-[11px] font-bold bg-zinc-800 hover:bg-zinc-700 text-zinc-200 border border-zinc-700 flex items-center justify-center gap-1 transition-all cursor-pointer"
                          title="Ver sede social, pabellón deportivo y coordenadas GPS"
                        >
                          <MapPin className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                          <span>Sede</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="py-20 text-center text-zinc-500">
                <Shield className="w-12 h-12 text-zinc-700 mx-auto mb-2" />
                <p className="text-sm font-bold text-zinc-400">No se encontraron equipos para este grupo</p>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: PARTIDOS POR JORNADA */}
        {activeMainTab === 'matches' && (
          <div className="space-y-6">
            {/* Jornada Selector Pills */}
            <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-thin">
              {availableJornadas.map((j) => (
                <button
                  key={j}
                  onClick={() => setSelectedJornada(j)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                    selectedJornada === j
                      ? 'bg-emerald-500 text-zinc-950 font-black shadow-lg shadow-emerald-500/20'
                      : 'bg-zinc-900 text-zinc-400 border border-zinc-800 hover:text-white'
                  }`}
                >
                  Jornada {j}
                </button>
              ))}
            </div>

            {/* Matches for Selected Jornada */}
            {loadingMatches ? (
              <div className="py-20 flex flex-col items-center justify-center text-center space-y-3">
                <Loader2 className="w-8 h-8 animate-spin text-emerald-500" />
                <p className="text-sm font-bold text-zinc-300">Cargando partidos oficiales de la FCF...</p>
              </div>
            ) : matchesByJornada[selectedJornada] && matchesByJornada[selectedJornada].length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {matchesByJornada[selectedJornada].map((match: any, mIdx: number) => {
                  const isFinished = match.GOLES_CASA !== null && match.GOLES_CASA !== undefined && match.GOLES_CASA !== '' && match.GOLES_CASA !== '-';
                  const isPostponed = /aplazad|suspend|pendient|descans|aplaçat|suspes|pendent/i.test(`${match.ESTADO || match.estado || ''} ${match.observaciones || ''} ${match.cronica || ''}`);
                  const isPending = !isFinished || isPostponed;
                  const homeLogo = match.ESCUDO_CASA ? (match.ESCUDO_CASA.startsWith('http') ? match.ESCUDO_CASA : `https://files.fcf.cat/escudos/clubes/escudos/${match.ESCUDO_CASA}`) : '';
                  const awayLogo = match.ESCUDO_FUERA ? (match.ESCUDO_FUERA.startsWith('http') ? match.ESCUDO_FUERA : `https://files.fcf.cat/escudos/clubes/escudos/${match.ESCUDO_FUERA}`) : '';

                  return (
                    <div
                      key={`${match.CODACTA || mIdx}-${mIdx}`}
                      className="p-4 rounded-2xl bg-zinc-900/80 border border-zinc-800 flex flex-col justify-between gap-3 shadow-md"
                    >
                      {/* Top Match Venue & Date */}
                      <div className="flex items-center justify-between text-[11px] text-zinc-400 border-b border-zinc-800/80 pb-2">
                        <span className="flex items-center gap-1 truncate max-w-[220px]">
                          <MapPin className="w-3 h-3 text-emerald-400 shrink-0" />
                          <span className="truncate">{match.CAMPO || 'Pabellón Municipal'}</span>
                        </span>
                        <span className="flex items-center gap-1.5 font-mono text-zinc-300">
                          <Clock className="w-3 h-3 text-zinc-500" />
                          <span>
                            {(() => {
                              const rawDt = match.COMIENZO1 || match.FECHA || '';
                              const dPart = rawDt ? rawDt.split(' ')[0].split('T')[0] : '';
                              const formattedDate = dPart ? dPart.split('-').reverse().join('/') : (match.date ? normalizeMatchDate(match.date).split('-').reverse().join('/') : '');
                              const tPart = match.time || (rawDt.includes(' ') ? rawDt.split(' ')[1].substring(0, 5) : (rawDt.includes('T') ? rawDt.split('T')[1].substring(0, 5) : ''));
                              return (
                                <span className="flex items-center gap-2">
                                  {formattedDate && <span>{formattedDate}</span>}
                                  <span className="text-emerald-400 font-bold">{tPart ? tPart : '—:—'}</span>
                                </span>
                              );
                            })()}
                          </span>
                        </span>
                      </div>

                      {/* Scoreline & Teams */}
                      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
                        {/* Local */}
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-10 h-10 sm:w-12 sm:h-12 flex items-center justify-center shrink-0">
                            {homeLogo ? (
                              <img src={homeLogo} alt="" className="w-full h-full object-contain drop-shadow-sm" />
                            ) : (
                              <Shield className="w-6 h-6 text-emerald-400" />
                            )}
                          </div>
                          <span className="text-xs font-bold text-white truncate">{match.NOMBRE_CASA}</span>
                        </div>

                        {/* Result */}
                        <div className="px-3 py-1 rounded-xl bg-zinc-950 border border-zinc-800 font-mono font-black text-sm text-center">
                          {isFinished ? (
                            <span className="text-emerald-400">{match.GOLES_CASA} - {match.GOLES_FUERA}</span>
                          ) : (
                            <span className="text-zinc-500 text-xs">VS</span>
                          )}
                        </div>

                        {/* Away */}
                        <div className="flex items-center justify-end gap-2.5 min-w-0 text-right">
                          <span className="text-xs font-bold text-white truncate">{match.NOMBRE_FUERA}</span>
                          <div className="w-10 h-10 sm:w-12 sm:h-12 flex items-center justify-center shrink-0">
                            {awayLogo ? (
                              <img src={awayLogo} alt="" className="w-full h-full object-contain drop-shadow-sm" />
                            ) : (
                              <Shield className="w-6 h-6 text-emerald-400" />
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Bottom Footer: Acta link & in-app viewer button */}
                      {match.CODACTA && !isPending && (
                        <div className="pt-2 border-t border-zinc-800/80 flex items-center justify-between gap-2 text-[11px] flex-wrap">
                          <span className="text-zinc-500 font-mono">Acta: #{match.CODACTA}</span>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleOpenActaById(match.CODACTA, {
                                matchUrl: match.matchUrl || match.officialActaUrl,
                                grupId: selectedGroup,
                                clubId: match.CODCLUB_CASA || match.CODCLUB_FUERA,
                                teamCode: match.CODEQUIPO_CASA || match.CODEQUIPO_FUERA,
                                temporadaId: selectedSeason
                              })}
                              disabled={isLoadingActa}
                              className="px-2.5 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30 font-bold flex items-center gap-1.5 transition-colors cursor-pointer active:scale-95 shadow-sm"
                              title="Ver alineaciones oficiales, jugadores, goles y tarjetas de este partido"
                            >
                              <FileText className="w-3.5 h-3.5 text-emerald-400" />
                              <span>Ver Alineaciones y Acta</span>
                            </button>
                            <a
                              href={match.officialActaUrl || (match.matchUrl ? `https://www.fcf.cat/ca${match.matchUrl.startsWith('/') ? '' : '/'}${match.matchUrl}` : `https://www.fcf.cat/ca/competicio/acta/${match.CODACTA}`)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-zinc-400 hover:text-emerald-300 font-bold flex items-center gap-1 p-1 rounded-lg hover:bg-zinc-800 transition-colors"
                              title="Abrir en la web oficial de la FCF"
                            >
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="py-16 text-center text-zinc-500 space-y-3 bg-zinc-900/30 rounded-3xl border border-white/5 p-6 max-w-xl mx-auto">
                <Calendar className="w-12 h-12 text-zinc-700 mx-auto" />
                <p className="text-sm font-bold text-zinc-300">No hay partidos registrados para esta jornada o grupo</p>
                <p className="text-xs text-zinc-400 max-w-md mx-auto">
                  Si tu equipo tiene los partidos en la web de la FCF pero no aparecen aquí, puedes cargarlos directamente con el enlace oficial:
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setDirectSearchError(null);
                    setIsDirectUrlModalOpen(true);
                  }}
                  className="px-4 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-black text-xs rounded-xl shadow-lg transition-all inline-flex items-center gap-2 cursor-pointer active:scale-95 border border-blue-400/30"
                >
                  <Link2 className="w-3.5 h-3.5 text-amber-400" />
                  <span>Buscar por Enlace Directo FCF o ID</span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* TAB 3: CLASIFICACIÓN OFICIAL */}
        {activeMainTab === 'standings' && (
          <div>
            {loadingStandings ? (
              <div className="py-20 flex flex-col items-center justify-center text-center space-y-3">
                <Loader2 className="w-8 h-8 animate-spin text-emerald-500" />
                <p className="text-sm font-bold text-zinc-300">Cargando clasificación oficial de la FCF...</p>
              </div>
            ) : standings.length > 0 ? (
              <div className="rounded-2xl border border-zinc-800 overflow-hidden bg-zinc-900/60 shadow-xl">
                <table className="w-full text-left text-xs">
                  <thead className="bg-zinc-900 text-zinc-400 font-bold uppercase text-[10px] border-b border-zinc-800">
                    <tr>
                      <th className="p-3.5 w-12 text-center">Pos</th>
                      <th className="p-3.5 w-12">Escudo</th>
                      <th className="p-3.5">Equipo</th>
                      <th className="p-3.5 text-center font-black text-white">PTS</th>
                      <th className="p-3.5 text-center">PJ</th>
                      <th className="p-3.5 text-center">PG</th>
                      <th className="p-3.5 text-center">PE</th>
                      <th className="p-3.5 text-center">PP</th>
                      <th className="p-3.5 text-center">GF</th>
                      <th className="p-3.5 text-center">GC</th>
                      <th className="p-3.5 text-center font-bold">DIF</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800/60 font-medium">
                    {standings.map((row, rIdx) => {
                      const logoClean = (row.team?.logo || '').replace(/^\/+/, '');
                      const fullLogo = logoClean ? (logoClean.startsWith('http') ? logoClean : `https://files.fcf.cat/escudos/clubes/escudos/${logoClean}`) : '';
                      const pos = parseInt(row.position || `${rIdx + 1}`);
                      const gf = parseInt(row.goalsFor || '0');
                      const gc = parseInt(row.goalsAgainst || '0');
                      const dif = gf - gc;

                      return (
                        <tr
                          key={`${row.team?.teamId || rIdx}-${rIdx}`}
                          className="hover:bg-zinc-800/40 transition-colors"
                        >
                          <td className="p-3.5 text-center">
                            <span className={`w-6 h-6 rounded-lg inline-flex items-center justify-center font-black text-xs ${
                              pos === 1 ? 'bg-amber-500 text-zinc-950' : pos <= 3 ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' : 'text-zinc-400'
                            }`}>
                              {pos}
                            </span>
                          </td>
                          <td className="p-3.5">
                            <div className="w-7 h-7 rounded-lg bg-zinc-950 border border-zinc-800 p-0.5 flex items-center justify-center">
                              {fullLogo ? (
                                <img src={fullLogo} alt="" className="w-full h-full object-contain" />
                              ) : (
                                <Shield className="w-4 h-4 text-emerald-400" />
                              )}
                            </div>
                          </td>
                          <td className="p-3.5 font-bold text-white text-sm">
                            {row.team?.name || 'Equipo'}
                          </td>
                          <td className="p-3.5 text-center font-black font-mono text-emerald-400 text-sm">
                            {row.points || '0'}
                          </td>
                          <td className="p-3.5 text-center font-mono text-zinc-300">{row.played || '0'}</td>
                          <td className="p-3.5 text-center font-mono text-emerald-400/80">{row.won || '0'}</td>
                          <td className="p-3.5 text-center font-mono text-zinc-400">{row.drawn || '0'}</td>
                          <td className="p-3.5 text-center font-mono text-rose-400/80">{row.lost || '0'}</td>
                          <td className="p-3.5 text-center font-mono text-zinc-300">{gf}</td>
                          <td className="p-3.5 text-center font-mono text-zinc-400">{gc}</td>
                          <td className={`p-3.5 text-center font-mono font-bold ${dif > 0 ? 'text-emerald-400' : dif < 0 ? 'text-rose-400' : 'text-zinc-400'}`}>
                            {dif > 0 ? `+${dif}` : dif}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="py-20 text-center text-zinc-500">
                <Trophy className="w-12 h-12 text-zinc-700 mx-auto mb-2" />
                <p className="text-sm font-bold text-zinc-400">No hay datos de clasificación disponibles</p>
              </div>
            )}
          </div>
        )}
      </div>

      {/* 5. DEDICATED FULLSCREEN TEAM SQUAD & PLAYER INSPECTOR MODAL */}
      {inspectingTeam && (
        <div className="fixed inset-0 z-[860] bg-zinc-950 flex flex-col overflow-hidden animate-in fade-in duration-200">
          {/* Header Row 1: Title, Branding & Dedicated Close Button */}
          <div className="min-h-16 px-4 sm:px-6 py-3 border-b border-zinc-800 bg-zinc-900 flex items-center justify-between shrink-0 shadow-lg gap-3">
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <button
                onClick={() => setInspectingTeam(null)}
                className="p-2 sm:px-3 sm:py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white transition-all cursor-pointer flex items-center gap-1.5 text-xs font-bold shrink-0"
                title="Volver a la lista de equipos"
              >
                <ArrowLeft className="w-4 h-4" />
                <span className="hidden sm:inline">Volver</span>
              </button>

              <div className="w-12 h-12 sm:w-14 sm:h-14 flex items-center justify-center shrink-0 relative">
                {formatFcfShieldUrl(rosterData?.escudo || inspectingTeam.logoUrl || inspectingTeam.escudo || inspectingTeam.name) ? (
                  <img
                    src={formatFcfShieldUrl(rosterData?.escudo || inspectingTeam.logoUrl || inspectingTeam.escudo || inspectingTeam.name)}
                    alt={inspectingTeam.name}
                    className="w-full h-full object-contain drop-shadow-md"
                    onError={(e) => {
                      const target = e.target as HTMLImageElement;
                      target.style.display = 'none';
                      if (target.parentElement && !target.parentElement.querySelector('.fallback-shield-modal')) {
                        const fallback = document.createElement('div');
                        fallback.className = 'fallback-shield-modal text-emerald-400 flex items-center justify-center';
                        fallback.innerHTML = '<svg class="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"></path></svg>';
                        target.parentElement.appendChild(fallback);
                      }
                    }}
                  />
                ) : (
                  <Shield className="w-8 h-8 text-emerald-400 drop-shadow" />
                )}
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-base sm:text-lg font-black text-white truncate max-w-full">{inspectingTeam.name}</h2>
                  <span className="px-2 py-0.5 rounded-full text-[10px] sm:text-[11px] font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 shrink-0">
                    {rosterData?.players.length || 0} Jugadores Federados
                  </span>
                  {rosterData?.isFromClubCategory && (
                    <span className="px-2 py-0.5 rounded-full text-[9px] sm:text-[10px] font-bold bg-sky-500/15 text-sky-300 border border-sky-500/30 shrink-0">
                      Fichas Oficiales ({rosterData.isFromClubCategory})
                    </span>
                  )}
                  {(() => {
                    const cid = rosterData?.clubId || inspectingTeam.fcfClubId || inspectingTeam.fcfClubCode || (inspectingTeam as any).clubId;
                    if (!cid) return null;
                    return (
                      <span className="px-2 py-0.5 rounded-full text-[10px] sm:text-[11px] font-black font-mono bg-amber-500/15 text-amber-300 border border-amber-500/30 shrink-0 flex items-center gap-1" title={`ID Club FCF: ${cid}`}>
                        <Building2 className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                        <span>ID Club: {cid}</span>
                      </span>
                    );
                  })()}
                </div>
                <p className="text-[11px] text-zinc-400 truncate mt-0.5">
                  {currentCompLabel} • {currentGroupLabel} • {detectedCategory}
                </p>
              </div>
            </div>

            {/* Guaranteed-Visible Dedicated Close Button */}
            <button
              type="button"
              onClick={() => {
                setInspectingTeam(null);
                onClose();
              }}
              className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 active:bg-rose-700 text-white font-bold text-xs flex items-center gap-1.5 shadow-md cursor-pointer active:scale-95 shrink-0 border border-rose-400/30 transition-all"
              title="Cerrar ventana de plantillas FCF"
            >
              <X className="w-4 h-4 stroke-[3]" />
              <span>Cerrar</span>
            </button>
          </div>

          {/* Header Row 2: Action Buttons & Filter Toolbar DEBAJO DEL TÍTULO */}
          <div className="p-3 sm:px-6 bg-zinc-950/95 border-b border-zinc-800 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 shrink-0 shadow-inner">
            {/* Left: Action Buttons below title */}
            <div className="flex items-center gap-2 flex-wrap">
              {onImportPlayers && (
                <button
                  onClick={handleImportToApp}
                  disabled={selectedPlayerIds.size === 0}
                  className="px-4 py-2 rounded-xl text-xs font-black bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white shadow-lg shadow-emerald-950/40 flex items-center gap-1.5 transition-all disabled:opacity-50 cursor-pointer active:scale-95 border border-emerald-400/30"
                >
                  <Plus className="w-4 h-4" />
                  <span>Importar a Mi Club ({selectedPlayerIds.size})</span>
                </button>
              )}

              {rosterData && rosterData.players.length > 0 && (
                <button
                  onClick={selectAllPlayers}
                  className="px-3 py-2 rounded-xl text-xs font-bold bg-zinc-900 hover:bg-zinc-800 text-zinc-300 border border-zinc-800 transition-colors cursor-pointer"
                >
                  {selectedPlayerIds.size === rosterData.players.length ? 'Deseleccionar Todos' : 'Seleccionar Todos'}
                </button>
              )}

              <button
                onClick={handleDownloadCSV}
                disabled={selectedPlayerIds.size === 0}
                className="px-3 py-2 rounded-xl text-xs font-bold bg-zinc-900 hover:bg-zinc-800 text-zinc-200 border border-zinc-800 flex items-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer"
                title="Descargar plantilla seleccionada en formato CSV"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400" />
                <span>CSV</span>
              </button>

              <button
                onClick={handleCopyToClipboard}
                disabled={selectedPlayerIds.size === 0}
                className="px-3 py-2 rounded-xl text-xs font-bold bg-zinc-900 hover:bg-zinc-800 text-zinc-200 border border-zinc-800 flex items-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer"
                title="Copiar plantilla al portapapeles"
              >
                <Copy className="w-3.5 h-3.5 text-amber-400" />
                <span>{copiedMsg ? '¡Copiado!' : 'Copiar'}</span>
              </button>
            </div>

            {/* Right: Search & View Mode */}
            <div className="flex items-center gap-2.5">
              <div className="relative flex-1 md:w-56">
                <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchPlayerQuery}
                  onChange={(e) => setSearchPlayerQuery(e.target.value)}
                  placeholder="Buscar jugador, dorsal..."
                  className="w-full bg-zinc-900 border border-zinc-800 rounded-xl pl-8 pr-3 py-2 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="flex items-center bg-zinc-900 border border-zinc-800 rounded-xl p-0.5 shrink-0">
                <button
                  onClick={() => setRosterViewMode('grid')}
                  className={`px-3 py-1.5 text-xs rounded-lg font-bold transition-colors cursor-pointer ${rosterViewMode === 'grid' ? 'bg-zinc-800 text-white shadow' : 'text-zinc-400 hover:text-white'}`}
                >
                  Fichas
                </button>
                <button
                  onClick={() => setRosterViewMode('table')}
                  className={`px-3 py-1.5 text-xs rounded-lg font-bold transition-colors cursor-pointer ${rosterViewMode === 'table' ? 'bg-zinc-800 text-white shadow' : 'text-zinc-400 hover:text-white'}`}
                >
                  Tabla
                </button>
              </div>
            </div>
          </div>

          {/* Squad Players Viewport */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-6">
            {loadingRoster ? (
              <div className="py-24 flex flex-col items-center justify-center text-center space-y-3">
                <Loader2 className="w-8 h-8 animate-spin text-emerald-500" />
                <p className="text-sm font-bold text-zinc-300">Extrayendo plantilla oficial de {inspectingTeam.name}...</p>
              </div>
            ) : filteredRosterPlayers.length > 0 ? (
              rosterViewMode === 'grid' ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3.5">
                  {filteredRosterPlayers.map((player, pIdx) => {
                    const isSelected = selectedPlayerIds.has(player.id);
                    return (
                      <div
                        key={`${player.id}-${pIdx}`}
                        onClick={() => toggleSelectPlayer(player.id)}
                        className={`p-4 rounded-2xl border transition-all cursor-pointer relative overflow-hidden flex flex-col justify-between group shadow-md ${
                          isSelected
                            ? 'bg-zinc-900 border-emerald-500/60 ring-1 ring-emerald-500/40 shadow-emerald-950/20'
                            : 'bg-zinc-900/40 border-zinc-800/80 hover:bg-zinc-900/80 opacity-70'
                        }`}
                      >
                        <div>
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span 
                                title={player.dorsalsList && player.dorsalsList.length > 1 ? `Dorsales utilizados en partidos: ${player.dorsalsList.map((d: number) => `#${d}`).join(', ')}` : undefined}
                                className={`w-8 h-8 rounded-xl flex items-center justify-center font-black text-xs ${
                                player.isGoalkeeper
                                  ? 'bg-amber-500/20 text-amber-400 border border-amber-500/40'
                                  : 'bg-zinc-800 text-zinc-100 border border-zinc-700'
                              }`}>
                                {player.number && player.number > 0 ? player.number : (player.dorsal && player.dorsal !== '0' ? player.dorsal : '–')}
                              </span>
                              {player.isCaptain && (
                                <span className="px-1.5 py-0.5 rounded text-[10px] font-black bg-amber-500 text-zinc-950 shadow-sm">
                                  C
                                </span>
                              )}
                              {player.isGoalkeeper && (
                                <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-sky-500/20 text-sky-300 border border-sky-500/30">
                                  POR
                                </span>
                              )}
                            </div>

                            {/* Crest and Checkbox */}
                            <div className="flex items-center gap-1.5">
                              {formatFcfShieldUrl(rosterData?.escudo || inspectingTeam.logoUrl || inspectingTeam.escudo || inspectingTeam.name) && (
                                <img
                                  src={formatFcfShieldUrl(rosterData?.escudo || inspectingTeam.logoUrl || inspectingTeam.escudo || inspectingTeam.name)}
                                  alt=""
                                  className="w-5 h-5 object-contain opacity-80 group-hover:opacity-100 transition-opacity"
                                />
                              )}
                              <div className={`w-5 h-5 rounded-md flex items-center justify-center border transition-colors ${
                                isSelected
                                  ? 'bg-emerald-500 border-emerald-500 text-zinc-950'
                                  : 'border-zinc-700 bg-zinc-800'
                              }`}>
                                {isSelected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                              </div>
                            </div>
                          </div>

                          <h4 className="text-sm font-bold text-white mt-3 leading-snug">
                            {player.name}
                          </h4>
                          <p className="text-[11px] text-zinc-400 mt-0.5 flex items-center gap-1">
                            <span>{player.isGoalkeeper ? 'Portero' : 'Jugador de Campo'}</span>
                            <span>•</span>
                            <span className="text-zinc-500">{rosterData?.teamName}</span>
                          </p>
                        </div>

                        <div className="mt-3 pt-2.5 border-t border-zinc-800/80 flex items-center justify-between text-[11px] text-zinc-500 font-mono">
                          <span className="text-emerald-400/90 font-medium">
                            {player.matchesPlayed ? `${player.matchesPlayed} partido(s)` : 'Ficha activa'}
                          </span>
                          <span className="text-[10px]">ID {player.id}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="rounded-2xl border border-zinc-800 overflow-hidden bg-zinc-900/60 shadow-xl">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-zinc-900 border-b border-zinc-800 text-zinc-400 font-bold uppercase text-[10px]">
                      <tr>
                        <th className="p-3.5 w-10 text-center">
                          <input
                            type="checkbox"
                            checked={selectedPlayerIds.size === filteredRosterPlayers.length && filteredRosterPlayers.length > 0}
                            onChange={selectAllPlayers}
                            className="rounded border-zinc-700 bg-zinc-800 text-emerald-500 focus:ring-0 cursor-pointer"
                          />
                        </th>
                        <th className="p-3.5 w-14">Escudo</th>
                        <th className="p-3.5 w-16">Dorsal</th>
                        <th className="p-3.5">Nombre y Apellidos</th>
                        <th className="p-3.5">Posición / Rol</th>
                        <th className="p-3.5 text-center">Capitán</th>
                        <th className="p-3.5 text-right">Partidos</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-800/60">
                      {filteredRosterPlayers.map((player, pIdx) => {
                        const isSelected = selectedPlayerIds.has(player.id);
                        return (
                          <tr
                            key={`${player.id}-${pIdx}`}
                            onClick={() => toggleSelectPlayer(player.id)}
                            className={`hover:bg-zinc-800/40 cursor-pointer transition-colors ${
                              isSelected ? 'bg-emerald-500/10' : ''
                            }`}
                          >
                            <td className="p-3.5 text-center" onClick={(e) => e.stopPropagation()}>
                              <input
                                type="checkbox"
                                checked={isSelected}
                                onChange={() => toggleSelectPlayer(player.id)}
                                className="rounded border-zinc-700 bg-zinc-800 text-emerald-500 focus:ring-0 cursor-pointer"
                              />
                            </td>
                            <td className="p-3.5">
                              {formatFcfShieldUrl(rosterData?.escudo || inspectingTeam.logoUrl || inspectingTeam.escudo || inspectingTeam.name) ? (
                                <img
                                  src={formatFcfShieldUrl(rosterData?.escudo || inspectingTeam.logoUrl || inspectingTeam.escudo || inspectingTeam.name)}
                                  alt=""
                                  className="w-6 h-6 object-contain"
                                />
                              ) : (
                                <Shield className="w-5 h-5 text-emerald-400 opacity-60" />
                              )}
                            </td>
                            <td className="p-3.5 font-bold font-mono">
                              <span 
                                title={player.dorsalsList && player.dorsalsList.length > 1 ? `Dorsales utilizados en partidos: ${player.dorsalsList.map((d: number) => `#${d}`).join(', ')}` : undefined}
                                className={`px-2 py-0.5 rounded text-xs ${
                                player.isGoalkeeper ? 'bg-amber-500/20 text-amber-400 border border-amber-500/40' : 'bg-zinc-800 text-zinc-300'
                              }`}>
                                {player.number && player.number > 0 ? player.number : (player.dorsal && player.dorsal !== '0' ? player.dorsal : '–')}
                              </span>
                            </td>
                            <td className="p-3.5 font-bold text-white text-sm">{player.name}</td>
                            <td className="p-3.5">
                              {player.isGoalkeeper ? (
                                <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-sky-500/15 text-sky-300 border border-sky-500/30">
                                  Portero (GK)
                                </span>
                              ) : (
                                <span className="text-zinc-400 font-medium">Jugador de Campo</span>
                              )}
                            </td>
                            <td className="p-3.5 text-center">
                              {player.isCaptain ? (
                                <span className="px-1.5 py-0.5 rounded text-[10px] font-black bg-amber-500 text-zinc-950">
                                  Capitán
                                </span>
                              ) : (
                                <span className="text-zinc-600">–</span>
                              )}
                            </td>
                            <td className="p-3.5 text-right text-emerald-400 font-mono font-bold">
                              {player.matchesPlayed || 1}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )
            ) : (
              <div className="py-16 text-center max-w-md mx-auto space-y-4 px-4 animate-in fade-in duration-200">
                <div className="w-16 h-16 rounded-2xl bg-zinc-900 border border-zinc-800 flex items-center justify-center mx-auto text-zinc-500 shadow-inner">
                  <Users className="w-8 h-8 text-zinc-400" />
                </div>
                <div className="space-y-1.5">
                  <span className="px-2.5 py-1 rounded-full text-xs font-black bg-amber-500/15 text-amber-300 border border-amber-500/30 inline-block mb-1">
                    {detectedCategory || 'Categoría Oficial'}
                  </span>
                  <h3 className="text-base font-bold text-white">No hay fichas federadas publicadas para este equipo en {detectedCategory || 'esta categoría'}</h3>
                  <p className="text-xs text-zinc-400 leading-relaxed">
                    La FCF todavía no ha publicado fichas federadas online para esta división específica o las actas oficiales de esta categoría aún no están validadas.
                  </p>
                </div>
                <div className="p-3.5 bg-zinc-900/60 rounded-xl border border-zinc-800 text-left space-y-1.5 text-xs text-zinc-300">
                  <div className="flex items-center gap-2 text-emerald-400 font-bold">
                    <Check className="w-3.5 h-3.5" />
                    <span>Aislamiento de categoría garantizado</span>
                  </div>
                  <p className="text-[11px] text-zinc-400">
                    Se han filtrado estrictamente los jugadores para que no se mezclen jugadores seniors ni de otras categorías en este equipo cadete/base.
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 6. TEAM LOCATION & SEDE SOCIAL MODAL */}
      {inspectingTeamLocation && (
        <FcfTeamModal
          isOpen={!!inspectingTeamLocation}
          onClose={() => setInspectingTeamLocation(null)}
          team={inspectingTeamLocation}
        />
      )}

      {/* 8. OFFICIAL MATCH SHEET (ACTA FCF) FULLSCREEN VIEWER MODAL */}
      {inspectedActa && (
        <div className="fixed inset-0 z-[880] bg-zinc-950 text-white flex flex-col h-screen w-screen overflow-hidden animate-in fade-in duration-200">
          {/* Header */}
          <header className="px-4 sm:px-8 py-3.5 bg-zinc-900 border-b border-zinc-800 flex items-center justify-between shrink-0 shadow-xl relative z-30">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-600 to-indigo-700 flex items-center justify-center text-white shadow-lg shadow-blue-500/20 shrink-0">
                <FileText className="w-5 h-5 text-white" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-sm sm:text-base font-black text-white tracking-tight truncate">
                    Acta Arbitral Oficial FCF
                  </h2>
                  <span className="px-2 py-0.5 rounded-md text-[10px] font-black bg-blue-500/20 text-blue-300 border border-blue-500/30 font-mono">
                    #{inspectedActa.codActa}
                  </span>
                  <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-zinc-800 text-zinc-300 border border-white/10">
                    Jornada {inspectedActa.jornada}
                  </span>
                </div>
                <p className="text-[11px] text-zinc-400 truncate mt-0.5">
                  {inspectedActa.competitionName} • {inspectedActa.groupName}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <a
                href={inspectedActa.officialActaUrl || (inspectedActa.matchUrl ? `https://www.fcf.cat/ca${String(inspectedActa.matchUrl).startsWith('/') ? '' : '/'}${inspectedActa.matchUrl}` : (inspectedActa.codActa && !inspectedActa.codActa.startsWith('ACTA') ? `https://www.fcf.cat/ca/competicio/acta/${inspectedActa.codActa}` : 'https://www.fcf.cat/'))}
                target="_blank"
                rel="noopener noreferrer"
                className="hidden sm:flex items-center gap-1.5 px-3 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white text-xs font-bold transition-colors"
                title="Abrir en web oficial de la FCF"
              >
                <span>Ver en FCF.cat</span>
                <ExternalLink className="w-3.5 h-3.5 text-zinc-400" />
              </a>

              <button
                type="button"
                onClick={() => {
                  setInspectedActa(null);
                  if (initialActaId) onClose();
                }}
                className="px-3 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-black flex items-center gap-1.5 shadow-lg shadow-rose-950/50 cursor-pointer active:scale-95 transition-all"
                title="Cerrar acta"
              >
                <X className="w-4 h-4 stroke-[3]" />
                <span>Cerrar</span>
              </button>
            </div>
          </header>

          {/* Body Content */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-8 space-y-6 max-w-6xl mx-auto w-full">
            {/* 1. MATCH SCOREBOARD BANNER */}
            <div className="p-5 sm:p-7 rounded-3xl bg-gradient-to-br from-zinc-900 via-zinc-900/90 to-zinc-950 border border-zinc-800 shadow-2xl relative overflow-hidden">
              <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-blue-500 via-emerald-500 to-amber-500 opacity-80" />

              <div className="grid grid-cols-1 md:grid-cols-3 items-center gap-6">
                {/* Local Team */}
                <div className="flex items-center gap-4 min-w-0">
                  <div className="w-20 h-20 sm:w-24 sm:h-24 flex items-center justify-center shrink-0">
                    {inspectedActa.homeTeam.logoUrl ? (
                      <img src={inspectedActa.homeTeam.logoUrl} alt="" className="w-full h-full object-contain drop-shadow-lg" />
                    ) : (
                      <Shield className="w-14 h-14 text-emerald-400" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <span className="text-[10px] uppercase font-black tracking-widest text-emerald-400">Equipo Local</span>
                    <h3 className="text-base sm:text-xl font-black text-white leading-tight break-words">
                      {inspectedActa.homeTeam.name}
                    </h3>
                    <span className="text-xs text-zinc-400 mt-0.5 block">
                      {inspectedActa.homeTeam.players?.length || 0} jugadores en acta
                    </span>
                  </div>
                </div>

                {/* Score & Match Status Center */}
                <div className="flex flex-col items-center justify-center text-center space-y-2 py-2 border-y md:border-y-0 md:border-x border-zinc-800/80 px-4">
                  <div className="px-5 py-2 rounded-2xl bg-zinc-950 border border-zinc-800 font-mono font-black text-2xl sm:text-3xl text-emerald-400 shadow-inner flex items-center gap-3">
                    {inspectedActa.homeTeam.score !== null && inspectedActa.awayTeam.score !== null ? (
                      <>
                        <span>{inspectedActa.homeTeam.score}</span>
                        <span className="text-zinc-600 text-lg">-</span>
                        <span>{inspectedActa.awayTeam.score}</span>
                      </>
                    ) : (
                      <span className="text-sm font-sans text-zinc-400 font-bold uppercase tracking-widest">VS</span>
                    )}
                  </div>

                  <div className="flex items-center gap-2 flex-wrap justify-center text-[11px] text-zinc-300">
                    {inspectedActa.date && (
                      <span className="flex items-center gap-1 font-mono">
                        <Calendar className="w-3 h-3 text-amber-400" />
                        <span>{inspectedActa.date}</span>
                      </span>
                    )}
                    {inspectedActa.time && (
                      <span className="flex items-center gap-1 font-mono text-emerald-400 font-bold">
                        <Clock className="w-3 h-3 text-zinc-400" />
                        <span>{inspectedActa.time}</span>
                      </span>
                    )}
                  </div>

                  {inspectedActa.venue && (
                    <div className="flex items-center gap-1 text-[11px] text-zinc-400 max-w-full truncate">
                      <MapPin className="w-3 h-3 text-emerald-400 shrink-0" />
                      <span className="truncate">{inspectedActa.venue}</span>
                    </div>
                  )}
                </div>

                {/* Away Team */}
                <div className="flex items-center justify-end md:flex-row-reverse gap-4 min-w-0 text-right md:text-left">
                  <div className="min-w-0 md:text-right">
                    <span className="text-[10px] uppercase font-black tracking-widest text-blue-400">Equipo Visitante</span>
                    <h3 className="text-base sm:text-xl font-black text-white leading-tight break-words">
                      {inspectedActa.awayTeam.name}
                    </h3>
                    <span className="text-xs text-zinc-400 mt-0.5 block">
                      {inspectedActa.awayTeam.players?.length || 0} jugadores en acta
                    </span>
                  </div>
                  <div className="w-20 h-20 sm:w-24 sm:h-24 flex items-center justify-center shrink-0">
                    {inspectedActa.awayTeam.logoUrl ? (
                      <img src={inspectedActa.awayTeam.logoUrl} alt="" className="w-full h-full object-contain drop-shadow-lg" />
                    ) : (
                      <Shield className="w-14 h-14 text-blue-400" />
                    )}
                  </div>
                </div>
              </div>

              {/* Referees Bar */}
              {Array.isArray(inspectedActa.referees) && inspectedActa.referees.length > 0 && (
                <div className="mt-5 pt-4 border-t border-zinc-800/80 flex items-center gap-3 text-xs text-zinc-400 flex-wrap">
                  <span className="font-bold text-zinc-300 flex items-center gap-1.5">
                    <Award className="w-3.5 h-3.5 text-amber-400" />
                    <span>Equipo Arbitral:</span>
                  </span>
                  {inspectedActa.referees.map((ref: any, rIdx: number) => (
                    <span key={rIdx} className="px-2.5 py-1 rounded-lg bg-zinc-950 border border-zinc-800 text-[11px] text-zinc-300 font-medium">
                      <strong className="text-amber-400/90">{ref.role}:</strong> {ref.name}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* 2. LINEUPS & ROSTERS GRID (2 COLUMNS: LOCAL VS VISITANTE) */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* LOCAL TEAM LINEUP CARD */}
              <div className="p-5 rounded-3xl bg-zinc-900/80 border border-zinc-800 flex flex-col justify-between space-y-4 shadow-xl">
                <div>
                  <div className="flex items-center justify-between pb-3 border-b border-zinc-800">
                    <div className="flex items-center gap-2.5">
                      <div className="w-10 h-10 flex items-center justify-center shrink-0">
                        {inspectedActa.homeTeam.logoUrl ? (
                          <img src={inspectedActa.homeTeam.logoUrl} alt="" className="w-full h-full object-contain drop-shadow-sm" />
                        ) : (
                          <Shield className="w-6 h-6 text-emerald-400" />
                        )}
                      </div>
                      <div>
                        <h4 className="text-sm font-black text-white">{inspectedActa.homeTeam.name}</h4>
                        <span className="text-[10px] text-emerald-400 font-bold uppercase tracking-wider">Alineación Local</span>
                      </div>
                    </div>

                    {onImportPlayers && (
                      <button
                        type="button"
                        onClick={() => {
                          const actaTeamItem: FcfTeam = {
                            id: inspectedActa.homeTeam.id,
                            name: inspectedActa.homeTeam.name,
                            value: inspectedActa.homeTeam.id,
                            label: inspectedActa.homeTeam.name,
                            logoUrl: inspectedActa.homeTeam.logoUrl,
                            players: inspectedActa.homeTeam.players,
                            staff: inspectedActa.homeTeam.staff
                          } as any;
                          handleImportClick(actaTeamItem);
                        }}
                        className="px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black font-black text-xs flex items-center gap-1.5 transition-all cursor-pointer active:scale-95 shadow-md shadow-emerald-950/40"
                        title="Importar jugadores de este equipo a tu app"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Importar Plantilla</span>
                      </button>
                    )}
                  </div>

                  {/* Starters */}
                  <div className="mt-4 space-y-2">
                    <div className="text-[11px] font-black uppercase tracking-wider text-zinc-400 flex items-center justify-between">
                      <span>Titulares ({inspectedActa.homeTeam.starters?.length || 0})</span>
                      <span className="text-[10px] text-zinc-500 font-normal">5 Inicial</span>
                    </div>
                    <div className="space-y-1.5">
                      {(inspectedActa.homeTeam.starters || []).map((p: any, pIdx: number) => (
                        <div key={p.id || pIdx} className="p-2.5 rounded-xl bg-zinc-950/80 border border-zinc-800/80 flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="w-6 h-6 rounded-md bg-zinc-900 border border-zinc-800 text-emerald-400 font-mono font-black text-xs flex items-center justify-center shrink-0">
                              {p.dorsal || p.number || '•'}
                            </span>
                            <span className="text-xs font-bold text-white truncate">{p.name}</span>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            {p.isGoalkeeper && (
                              <span className="px-1.5 py-0.5 rounded text-[9px] font-black bg-amber-500/20 text-amber-300 border border-amber-500/30" title="Portero">
                                POR
                              </span>
                            )}
                            {p.isCaptain && (
                              <span className="px-1.5 py-0.5 rounded text-[9px] font-black bg-purple-500/20 text-purple-300 border border-purple-500/30" title="Capitán">
                                (C)
                              </span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Substitutes */}
                  {(inspectedActa.homeTeam.substitutes || []).length > 0 && (
                    <div className="mt-4 space-y-2">
                      <div className="text-[11px] font-black uppercase tracking-wider text-zinc-400">
                        Suplentes ({inspectedActa.homeTeam.substitutes?.length || 0})
                      </div>
                      <div className="space-y-1.5">
                        {inspectedActa.homeTeam.substitutes.map((p: any, pIdx: number) => (
                          <div key={p.id || pIdx} className="p-2.5 rounded-xl bg-zinc-950/50 border border-zinc-800/60 flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span className="w-6 h-6 rounded-md bg-zinc-900 border border-zinc-800 text-zinc-400 font-mono font-bold text-xs flex items-center justify-center shrink-0">
                                {p.dorsal || p.number || '•'}
                              </span>
                              <span className="text-xs font-medium text-zinc-200 truncate">{p.name}</span>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              {p.isGoalkeeper && (
                                <span className="px-1.5 py-0.5 rounded text-[9px] font-black bg-amber-500/20 text-amber-300 border border-amber-500/30">
                                  POR
                                </span>
                              )}
                              {p.isCaptain && (
                                <span className="px-1.5 py-0.5 rounded text-[9px] font-black bg-purple-500/20 text-purple-300 border border-purple-500/30">
                                  (C)
                                </span>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Staff */}
                  {(inspectedActa.homeTeam.staff || []).length > 0 && (
                    <div className="mt-4 pt-3 border-t border-zinc-800/80 space-y-1.5">
                      <span className="text-[10px] font-black uppercase tracking-wider text-zinc-500 block">Cuerpo Técnico</span>
                      {inspectedActa.homeTeam.staff.map((s: any, sIdx: number) => (
                        <div key={sIdx} className="text-xs text-zinc-400 flex items-center justify-between">
                          <span className="text-zinc-300 font-medium">{s.name}</span>
                          <span className="text-[10px] text-zinc-500">{s.role}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* VISITOR TEAM LINEUP CARD */}
              <div className="p-5 rounded-3xl bg-zinc-900/80 border border-zinc-800 flex flex-col justify-between space-y-4 shadow-xl">
                <div>
                  <div className="flex items-center justify-between pb-3 border-b border-zinc-800">
                    <div className="flex items-center gap-2.5">
                      <div className="w-10 h-10 flex items-center justify-center shrink-0">
                        {inspectedActa.awayTeam.logoUrl ? (
                          <img src={inspectedActa.awayTeam.logoUrl} alt="" className="w-full h-full object-contain drop-shadow-sm" />
                        ) : (
                          <Shield className="w-6 h-6 text-blue-400" />
                        )}
                      </div>
                      <div>
                        <h4 className="text-sm font-black text-white">{inspectedActa.awayTeam.name}</h4>
                        <span className="text-[10px] text-blue-400 font-bold uppercase tracking-wider">Alineación Visitante</span>
                      </div>
                    </div>

                    {onImportPlayers && (
                      <button
                        type="button"
                        onClick={() => {
                          const actaTeamItem: FcfTeam = {
                            id: inspectedActa.awayTeam.id,
                            name: inspectedActa.awayTeam.name,
                            value: inspectedActa.awayTeam.id,
                            label: inspectedActa.awayTeam.name,
                            logoUrl: inspectedActa.awayTeam.logoUrl,
                            players: inspectedActa.awayTeam.players,
                            staff: inspectedActa.awayTeam.staff
                          } as any;
                          handleImportClick(actaTeamItem);
                        }}
                        className="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-black text-xs flex items-center gap-1.5 transition-all cursor-pointer active:scale-95 shadow-md shadow-blue-950/40"
                        title="Importar jugadores de este equipo a tu app"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Importar Plantilla</span>
                      </button>
                    )}
                  </div>

                  {/* Starters */}
                  <div className="mt-4 space-y-2">
                    <div className="text-[11px] font-black uppercase tracking-wider text-zinc-400 flex items-center justify-between">
                      <span>Titulares ({inspectedActa.awayTeam.starters?.length || 0})</span>
                      <span className="text-[10px] text-zinc-500 font-normal">5 Inicial</span>
                    </div>
                    <div className="space-y-1.5">
                      {(inspectedActa.awayTeam.starters || []).map((p: any, pIdx: number) => (
                        <div key={p.id || pIdx} className="p-2.5 rounded-xl bg-zinc-950/80 border border-zinc-800/80 flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="w-6 h-6 rounded-md bg-zinc-900 border border-zinc-800 text-blue-400 font-mono font-black text-xs flex items-center justify-center shrink-0">
                              {p.dorsal || p.number || '•'}
                            </span>
                            <span className="text-xs font-bold text-white truncate">{p.name}</span>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            {p.isGoalkeeper && (
                              <span className="px-1.5 py-0.5 rounded text-[9px] font-black bg-amber-500/20 text-amber-300 border border-amber-500/30" title="Portero">
                                POR
                              </span>
                            )}
                            {p.isCaptain && (
                              <span className="px-1.5 py-0.5 rounded text-[9px] font-black bg-purple-500/20 text-purple-300 border border-purple-500/30" title="Capitán">
                                (C)
                              </span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Substitutes */}
                  {(inspectedActa.awayTeam.substitutes || []).length > 0 && (
                    <div className="mt-4 space-y-2">
                      <div className="text-[11px] font-black uppercase tracking-wider text-zinc-400">
                        Suplentes ({inspectedActa.awayTeam.substitutes?.length || 0})
                      </div>
                      <div className="space-y-1.5">
                        {inspectedActa.awayTeam.substitutes.map((p: any, pIdx: number) => (
                          <div key={p.id || pIdx} className="p-2.5 rounded-xl bg-zinc-950/50 border border-zinc-800/60 flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span className="w-6 h-6 rounded-md bg-zinc-900 border border-zinc-800 text-zinc-400 font-mono font-bold text-xs flex items-center justify-center shrink-0">
                                {p.dorsal || p.number || '•'}
                              </span>
                              <span className="text-xs font-medium text-zinc-200 truncate">{p.name}</span>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              {p.isGoalkeeper && (
                                <span className="px-1.5 py-0.5 rounded text-[9px] font-black bg-amber-500/20 text-amber-300 border border-amber-500/30">
                                  POR
                                </span>
                              )}
                              {p.isCaptain && (
                                <span className="px-1.5 py-0.5 rounded text-[9px] font-black bg-purple-500/20 text-purple-300 border border-purple-500/30">
                                  (C)
                                </span>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Staff */}
                  {(inspectedActa.awayTeam.staff || []).length > 0 && (
                    <div className="mt-4 pt-3 border-t border-zinc-800/80 space-y-1.5">
                      <span className="text-[10px] font-black uppercase tracking-wider text-zinc-500 block">Cuerpo Técnico</span>
                      {inspectedActa.awayTeam.staff.map((s: any, sIdx: number) => (
                        <div key={sIdx} className="text-xs text-zinc-400 flex items-center justify-between">
                          <span className="text-zinc-300 font-medium">{s.name}</span>
                          <span className="text-[10px] text-zinc-500">{s.role}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* 3. MATCH EVENTS: GOALS & CARDS TIMELINE */}
            {(Array.isArray(inspectedActa.goals) && inspectedActa.goals.length > 0) || (Array.isArray(inspectedActa.cards) && inspectedActa.cards.length > 0) ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Goals */}
                {Array.isArray(inspectedActa.goals) && inspectedActa.goals.length > 0 && (
                  <div className="p-5 rounded-3xl bg-zinc-900/60 border border-zinc-800 space-y-3">
                    <h4 className="text-xs font-black uppercase tracking-wider text-emerald-400 flex items-center gap-2">
                      <span>⚽ Goles del Partido ({inspectedActa.goals.length})</span>
                    </h4>
                    <div className="space-y-2">
                      {inspectedActa.goals.map((g: any, gIdx: number) => (
                        <div key={gIdx} className="p-2.5 rounded-xl bg-zinc-950 border border-zinc-800 flex items-center justify-between text-xs">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-emerald-400 font-bold">{g.minute ? `${g.minute}'` : '⚽'}</span>
                            <span className="font-bold text-white">{g.scorer}</span>
                            <span className="text-[10px] text-zinc-500">({g.teamName})</span>
                          </div>
                          {g.score && <span className="font-mono font-black text-emerald-400 bg-zinc-900 px-2 py-0.5 rounded">{g.score}</span>}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Cards */}
                {Array.isArray(inspectedActa.cards) && inspectedActa.cards.length > 0 && (
                  <div className="p-5 rounded-3xl bg-zinc-900/60 border border-zinc-800 space-y-3">
                    <h4 className="text-xs font-black uppercase tracking-wider text-amber-400 flex items-center gap-2">
                      <span>🟨 Tarjetas y Sanciones ({inspectedActa.cards.length})</span>
                    </h4>
                    <div className="space-y-2">
                      {inspectedActa.cards.map((c: any, cIdx: number) => (
                        <div key={cIdx} className="p-2.5 rounded-xl bg-zinc-950 border border-zinc-800 flex items-center justify-between text-xs">
                          <div className="flex items-center gap-2">
                            <span className={cn("px-1.5 py-0.5 rounded font-bold text-[10px]", c.type === 'RED' ? "bg-red-500 text-white" : "bg-amber-500 text-black")}>
                              {c.minute ? `${c.minute}'` : (c.type === 'RED' ? 'ROJA' : 'AMARILLA')}
                            </span>
                            <span className="font-bold text-white">{c.player}</span>
                            <span className="text-[10px] text-zinc-500">({c.teamName})</span>
                          </div>
                          {c.reason && <span className="text-[10px] text-zinc-400 truncate max-w-[150px]">{c.reason}</span>}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : null}
          </div>

          {/* Footer Actions */}
          <footer className="px-4 sm:px-8 py-3.5 bg-zinc-900 border-t border-zinc-800 flex flex-col sm:flex-row items-center justify-between gap-3 shrink-0 shadow-2xl">
            <div className="text-xs text-zinc-400 font-medium">
              Datos extraídos directamente de la Federación Catalana de Fútbol.
            </div>

            <div className="flex items-center gap-2.5 flex-wrap justify-end w-full sm:w-auto">
              <button
                type="button"
                onClick={() => {
                  const text = `📋 ACTA FCF: ${inspectedActa.homeTeam.name} (${inspectedActa.homeTeam.score}) vs ${inspectedActa.awayTeam.name} (${inspectedActa.awayTeam.score})\n` +
                    `Competición: ${inspectedActa.competitionName} - ${inspectedActa.groupName}\n` +
                    `Fecha: ${inspectedActa.date} ${inspectedActa.time} - ${inspectedActa.venue}\n\n` +
                    `--- ${inspectedActa.homeTeam.name} ---\n` +
                    (inspectedActa.homeTeam.players || []).map((p: any) => `#${p.dorsal || ''} ${p.name}`).join('\n') +
                    `\n\n--- ${inspectedActa.awayTeam.name} ---\n` +
                    (inspectedActa.awayTeam.players || []).map((p: any) => `#${p.dorsal || ''} ${p.name}`).join('\n');
                  navigator.clipboard.writeText(text);
                  alert('¡Alineaciones copiadas al portapapeles!');
                }}
                className="px-4 py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Copiar Alineaciones</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setInspectedActa(null);
                  if (initialActaId) onClose();
                }}
                className="px-6 py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-white text-xs font-bold transition-all cursor-pointer"
              >
                Cerrar
              </button>
            </div>
          </footer>
        </div>
      )}
      {targetTeamModalItem && (
        <div className="fixed inset-0 z-[870] bg-zinc-950 text-white flex flex-col h-screen w-screen overflow-hidden animate-fadeIn">
          {/* Header */}
          <header className="px-6 py-4 bg-zinc-900 border-b border-zinc-800 flex items-center justify-between shrink-0 shadow-xl">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-700 flex items-center justify-center text-zinc-950 font-black shadow-lg shadow-emerald-500/20">
                <Download className="w-6 h-6" />
              </div>
              <div>
                <h2 className="text-lg font-black text-white tracking-wide">
                  Importación de Plantilla FCF
                </h2>
                <p className="text-xs text-zinc-400 font-medium">
                  Equipo descargado: <span className="text-emerald-400 font-bold">{targetTeamModalItem.name}</span>
                </p>
              </div>
            </div>
            <button
              onClick={() => setTargetTeamModalItem(null)}
              className="p-2.5 text-zinc-400 hover:text-white rounded-xl bg-zinc-800 hover:bg-zinc-700 transition-colors cursor-pointer"
            >
              <X className="w-6 h-6" />
            </button>
          </header>

          {/* Body Content */}
          <div className="flex-1 overflow-y-auto p-6 sm:p-10 max-w-4xl mx-auto w-full space-y-8">
            {/* Overview Banner */}
            <div className="p-6 rounded-3xl bg-zinc-900/80 border border-zinc-800 flex flex-col sm:flex-row items-center gap-6 shadow-xl">
              <div className="w-20 h-20 sm:w-24 sm:h-24 flex items-center justify-center shrink-0">
                {formatFcfShieldUrl(targetTeamModalItem.logoUrl || targetTeamModalItem.escudo || targetTeamModalItem.name) ? (
                  <img src={formatFcfShieldUrl(targetTeamModalItem.logoUrl || targetTeamModalItem.escudo || targetTeamModalItem.name)} alt="" className="w-full h-full object-contain drop-shadow-lg" />
                ) : (
                  <Shield className="w-14 h-14 text-emerald-400" />
                )}
              </div>
              <div className="space-y-1.5 text-center sm:text-left min-w-0 flex-1">
                <span className="px-3 py-1 rounded-full text-xs font-black bg-emerald-500/20 text-emerald-300 border border-emerald-500/45 inline-block">
                  {detectedCategory || 'Categoría Oficial FCF'}
                </span>
                <h3 className="text-xl sm:text-2xl font-black text-white whitespace-normal break-words">
                  {targetTeamModalItem.name}
                </h3>
                <p className="text-xs text-zinc-400">
                  Selecciona abajo si deseas registrar este equipo como una entidad nueva en tu club o fusionar/guardar los jugadores en un equipo ya existente.
                </p>
              </div>
            </div>

            {/* Selection Options */}
            <div className="space-y-4">
              <h3 className="text-sm font-black uppercase tracking-wider text-zinc-300">
                1. ¿Dónde deseas guardar o fusionar esta plantilla?
              </h3>

              <div className="grid grid-cols-1 gap-3.5">
                {/* Option 1: Create New Team */}
                <label className={cn(
                  "p-5 rounded-3xl border cursor-pointer transition-all flex items-start gap-4 group",
                  selectedTargetTeamId === 'NEW'
                    ? "bg-gradient-to-r from-emerald-500/15 to-teal-500/10 border-emerald-500 ring-2 ring-emerald-500/30 shadow-xl shadow-emerald-950/20"
                    : "bg-zinc-900/60 border-zinc-800 hover:border-zinc-700"
                )}>
                  <input
                    type="radio"
                    name="fullscreenTargetTeam"
                    value="NEW"
                    checked={selectedTargetTeamId === 'NEW'}
                    onChange={() => setSelectedTargetTeamId('NEW')}
                    className="mt-1 accent-emerald-500 w-4 h-4"
                  />
                  <div className="space-y-1 min-w-0 flex-1">
                    <span className="text-base font-black text-white block group-hover:text-emerald-300 transition-colors">
                      ✨ Crear como un equipo nuevo en mi club
                    </span>
                    <p className="text-xs text-zinc-400 whitespace-normal leading-relaxed">
                      Se creará un nuevo equipo con el nombre <strong className="text-zinc-200">{targetTeamModalItem.name}</strong>, su categoría <strong className="text-zinc-200">{detectedCategory || 'Oficial'}</strong> y el escudo federativo oficial.
                    </p>
                  </div>
                </label>

                {/* Option 2+: Existing Teams */}
                {existingTeams.map(t => (
                  <label
                    key={t.id}
                    className={cn(
                      "p-5 rounded-3xl border cursor-pointer transition-all flex items-start gap-4 group",
                      selectedTargetTeamId === t.id
                        ? "bg-gradient-to-r from-emerald-500/15 to-teal-500/10 border-emerald-500 ring-2 ring-emerald-500/30 shadow-xl shadow-emerald-950/20"
                        : "bg-zinc-900/60 border-zinc-800 hover:border-zinc-700"
                    )}
                  >
                    <input
                      type="radio"
                      name="fullscreenTargetTeam"
                      value={t.id}
                      checked={selectedTargetTeamId === t.id}
                      onChange={() => setSelectedTargetTeamId(t.id)}
                      className="mt-1 accent-emerald-500 w-4 h-4"
                    />
                    <div className="space-y-1.5 min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="px-2 py-0.5 rounded-lg text-[10px] font-black bg-purple-500/20 text-purple-300 border border-purple-500/30">
                          Equipo Existente
                        </span>
                        <span className="px-2 py-0.5 rounded-lg text-[10px] font-bold bg-zinc-800 text-zinc-300 border border-zinc-700 whitespace-normal break-words">
                          Categoría: {t.category || 'Sin categoría'}
                        </span>
                      </div>
                      <h4 className="text-base sm:text-lg font-black text-white whitespace-normal break-words group-hover:text-emerald-300 transition-colors">
                        📁 {t.name}
                      </h4>
                      <p className="text-xs text-zinc-400 whitespace-normal leading-relaxed">
                        Se importarán y actualizarán los jugadores y la sede de la FCF directamente en este equipo sin crear duplicados.
                      </p>
                    </div>
                  </label>
                ))}
              </div>
            </div>
          </div>

          {/* Footer Actions */}
          <footer className="px-6 sm:px-10 py-4 bg-zinc-900 border-t border-zinc-800 flex items-center justify-end gap-4 shrink-0 shadow-2xl">
            <button
              type="button"
              onClick={() => setTargetTeamModalItem(null)}
              className="px-6 py-3 rounded-2xl text-xs font-bold bg-zinc-800 hover:bg-zinc-700 text-zinc-200 transition-colors cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={() => {
                const item = targetTeamModalItem;
                const tId = selectedTargetTeamId === 'NEW' ? undefined : selectedTargetTeamId;
                setTargetTeamModalItem(null);
                if (item) executeTeamImport(item, tId);
              }}
              className="px-8 py-3 rounded-2xl text-xs font-black bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white shadow-lg shadow-emerald-500/20 transition-all cursor-pointer active:scale-95"
            >
              Confirmar e Importar Plantilla
            </button>
          </footer>
        </div>
      )}

      {/* DEDICATED AUDIT MODAL FOR TEAMS IDENTIFIED AS MY CLUB */}
      <FcfClubTeamsAuditModal
        isOpen={showAuditClubTeamsModal}
        onClose={() => setShowAuditClubTeamsModal(false)}
        clubId={resolvedFinalClubId}
        clubName={resolvedFinalClubName}
        currentSeason={selectedSeason}
        allMyClubGroups={allMyClubGroups}
        onSelectGroup={(compId, grupId, discId, seasonId, targetTeam) => {
          const resolvedDisc = (discId === '19308236-fem' || discId === '24694879' || discId?.includes('fem')) ? '19308236-fem' : '19308236';
          const resolvedSeason = (seasonId === '2026-2027' || seasonId === '24' || seasonId === '26' || seasonId === '22') ? '22' :
                                 ((seasonId === '2025-2026' || seasonId === '23' || seasonId === '21') ? '21' :
                                 ((seasonId === '2024-2025' || seasonId === '20') ? '20' :
                                 ((seasonId === '2023-2024' || seasonId === '19') ? '19' : (seasonId || selectedSeason))));
          
          initialCompRef.current = compId || grupId;
          initialGroupRef.current = grupId;
          initialTeamIdRef.current = targetTeam?.codequipo;
          initialTeamNameRef.current = targetTeam?.name;
          initialAutoOpenRef.current = Boolean(targetTeam?.codequipo || targetTeam?.name);

          setSelectedDiscipline(resolvedDisc);
          setSelectedSeason(resolvedSeason);
          setSelectedComp(compId || grupId);
          setSelectedGroup(grupId);
          setActiveMainTab('teams');
          setTeamSearchQuery(targetTeam?.name || '');
          setShowOnlyMyClub(false);
          setShowAuditClubTeamsModal(false);
        }}
      />
    </div>
  );
};
