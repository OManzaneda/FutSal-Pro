import React, { useState, useEffect, useMemo, useRef } from 'react';
import { 
  Check, 
  X, 
  Copy, 
  Shirt, 
  Info, 
  Trophy, 
  ChevronDown, 
  Sparkles,
  RotateCcw,
  RefreshCw,
  Search,
  Calendar,
  Maximize2,
  Minimize2,
  AlertCircle,
  Clock,
  MapPin,
  ChevronRight,
  History,
  CheckCircle2,
  UserPlus,
  ArrowRightLeft,
  GraduationCap,
  ShieldCheck,
  AlertTriangle,
  Layers,
  UserCheck
} from 'lucide-react';
import { cn, formatMatchDate } from '../lib/utils';
import { 
  unifyAndDeduplicatePlayers, 
  normalizeCategoryName, 
  calculateAgeCategoryProgression,
  generatePlayerDeduplicationKey,
  extractTerritorialDivision,
  extractCompetitiveDivision,
  separatePlayersAndTechnicalStaff,
  detectTechnicalStaffRole
} from '../lib/teamDeduplication';
import { seasonYearToFcfTemporadaId } from '../lib/seasonUtils';
import { formatFcfShieldUrl } from '../lib/fcfLookup';
import { toCanonicalTeamCategory, Team } from '../types';
import { KitIcon } from './KitIcon';
import { mapFcfKitPattern, normalizeAndSortFcfKits, normalizeHexColor } from '../lib/kitUtils';

export interface FcfAuditStaffItem {
  id?: string;
  name: string;
  role?: string;
  roleCode?: string;
  license?: string;
  matchesPlayed?: number;
}

export interface FcfAuditPlayerItem {
  id?: string;
  name: string;
  dorsal?: string;
  number?: number;
  position?: string;
  matchesPlayed?: number;
  sourceSeason?: string;
  isGoalkeeper?: boolean;
  isCaptain?: boolean;
  projectedCategory?: string;
  yearsElapsed?: number;
  isGraduated?: boolean;
}

export interface FcfAuditMatchItem {
  codActa?: string;
  jornada?: string;
  date?: string;
  time?: string;
  homeTeam?: string;
  awayTeam?: string;
  homeScore?: string;
  awayScore?: string;
  venue?: string;
  competition?: string;
  group?: string;
  codGrupo?: string;
  codCompeticion?: string;
  codEquipoCasa?: string;
  codEquipoFuera?: string;
  isHome?: boolean;
  isFriendly?: boolean;
  isCup?: boolean;
  status?: string;
  homeShield?: string;
  awayShield?: string;
  matchUrl?: string;
  officialActaUrl?: string;
}

export interface FcfAuditRealGroupItem {
  grupId: string;
  groupName: string;
  compName: string;
  competicioId?: string;
  seasonYear: string;
  isFemenino?: boolean;
  firstMatchDate?: string;
  matchesCount?: number;
}

export interface FcfAuditTeamItem {
  codequipo: string;
  nombre_equipo: string;
  letra_equipo?: string;
  letter?: string;
  categoria_nombre: string;
  division_nombre?: string;
  division?: string;
  category?: string;
  isFemenino?: boolean;
  categoryShort?: string;
  seasonYear?: string;
  seasons?: string[];
  players: FcfAuditPlayerItem[];
  technicalStaff?: FcfAuditStaffItem[];
  playerSource?: 'official' | 'actas' | 'historical_actas' | 'local' | 'pending';
  historicalSeason?: string;
  isHistoricalRecovered?: boolean;
  matches?: FcfAuditMatchItem[];
  realGroups: FcfAuditRealGroupItem[];
  matchedCompeticioId?: string;
  matchedGrupId?: string;
  matchedGroupName?: string;
  isFutsal?: boolean;
  kits?: any[];
  logoUrl?: string;
}

interface FcfClubTeamsAuditModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedTeam?: Team;
  clubId?: string;
  clubName?: string;
  currentSeason?: string;
  onSelectGroup?: (compId: string, grupId: string, discId?: string, seasonId?: string, targetTeam?: { codequipo?: string; clubId?: string; name: string; category?: string; letter?: string; players: FcfAuditPlayerItem[] }) => void;
  onSyncGroupToCompetition?: (groupInfo: { competicioId: string; grupId: string; compName: string; groupName: string; seasonId?: string; seasonYear?: string }, targetTeam?: { codequipo?: string; clubId?: string; name: string; category?: string; division?: string; letter?: string; isFemenino?: boolean; players?: any[]; technicalStaff?: any[]; technicalTeam?: any[]; matches?: any[]; kits?: any[] }) => Promise<any> | void;
  onSyncAllClubGroups?: (teamsWithGroups: Array<{ team: FcfAuditTeamItem; chosenGroup: any }>) => Promise<any> | void;
  allMyClubGroups?: any[];
  allLocalTeams?: any[];
  allLocalPlayers?: any[];
  onAssignPlayerToTeam?: (player: any, targetTeam: FcfAuditTeamItem) => Promise<void> | void;
  onAssignStaffToTeam?: (staff: any, targetTeam: FcfAuditTeamItem) => Promise<void> | void;
  onImportHistoricalPlayerToTeam?: (player: any, targetTeam: FcfAuditTeamItem) => Promise<void> | void;
  onImportOfficialMatches?: (matches: any[]) => Promise<void> | void;
}

export const FcfClubTeamsAuditModal: React.FC<FcfClubTeamsAuditModalProps> = ({
  isOpen,
  onClose,
  selectedTeam,
  clubId = '15788',
  clubName = 'Escola Futbol Sala Ripoll, Club',
  onSelectGroup,
  onSyncGroupToCompetition,
  onSyncAllClubGroups,
  allMyClubGroups = [],
  allLocalTeams = [],
  allLocalPlayers = [],
  onAssignPlayerToTeam,
  onAssignStaffToTeam,
  onImportHistoricalPlayerToTeam,
  onImportOfficialMatches
}) => {
  const [loading, setLoading] = useState(false);
  const [syncingTeamCode, setSyncingTeamCode] = useState<string | null>(null);
  const [isSyncingAll, setIsSyncingAll] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(true);
  const [clubInfo, setClubInfo] = useState<any>(null);
  const [clubKits, setClubKits] = useState<any[]>([]);
  const [teams, setTeams] = useState<FcfAuditTeamItem[]>([]);
  const [expandedMatchesTeamId, setExpandedMatchesTeamId] = useState<string | null>(null);
  
  // Cache season data in memory for instant switching without re-fetching
  const [seasonDataCache, setSeasonDataCache] = useState<Record<string, { info: any; teams: FcfAuditTeamItem[]; kits?: any[] }>>({});
  const seasonDataCacheRef = useRef<Record<string, { info: any; teams: FcfAuditTeamItem[]; kits?: any[] }>>({});

  // Filters State - Default to current sports season
  const [filterSeason, setFilterSeason] = useState<string>('2026-2027');
  const [filterCategory, setFilterCategory] = useState<string>('all');
  const [filterGroup, setFilterGroup] = useState<string>('all');
  const [filterGender, setFilterGender] = useState<'all' | 'female' | 'male'>('all');
  const [filterStatus, setFilterStatus] = useState<'all' | 'confirmed' | 'rejected' | 'pending'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const [copiedReport, setCopiedReport] = useState(false);
  const [copiedTeamId, setCopiedTeamId] = useState<string | null>(null);
  const [selectedGroupMap, setSelectedGroupMap] = useState<Record<string, string>>({});

  // Comparison modal state
  const [comparingTeam, setComparingTeam] = useState<FcfAuditTeamItem | null>(null);
  const [comparingHistoryData, setComparingHistoryData] = useState<{
    bySeason: Record<string, any[]>;
    bySeasonStaff?: Record<string, any[]>;
    actasCount: number;
    recoveredSeason: string;
  } | null>(null);
  const [loadingHistoryComp, setLoadingHistoryComp] = useState(false);

  // Quick Assign Unassigned Player Modal
  const [assigningPlayer, setAssigningPlayer] = useState<any | null>(null);

  // User feedback stored by codequipo -> 'confirmed' | 'rejected'
  const storageKey = `fcf_club_teams_audit_feedback_${clubId}`;
  const [userFeedback, setUserFeedback] = useState<Record<string, { status: 'confirmed' | 'rejected'; note?: string }>>(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) return JSON.parse(saved);
    } catch (e) {
      console.warn("Failed to parse userFeedback from localStorage, resetting:", e);
      localStorage.removeItem(storageKey);
    }
    return {};
  });

  const [excludedPlayersMap, setExcludedPlayersMap] = useState<Record<string, Record<string, boolean>>>(() => {
    try {
      const saved = localStorage.getItem(`fcf_audit_excluded_players_${clubId}`);
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  const toggleExcludePlayer = (teamCode: string, playerName: string) => {
    setExcludedPlayersMap(prev => {
      const teamEx = prev[teamCode] || {};
      const nextEx = { ...teamEx, [playerName]: !teamEx[playerName] };
      const updated = { ...prev, [teamCode]: nextEx };
      try {
        localStorage.setItem(`fcf_audit_excluded_players_${clubId}`, JSON.stringify(updated));
      } catch {}
      return updated;
    });
  };

  const [excludedStaffMap, setExcludedStaffMap] = useState<Record<string, Record<string, boolean>>>(() => {
    try {
      const saved = localStorage.getItem(`fcf_audit_excluded_staff_${clubId}`);
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  const toggleExcludeStaff = (teamCode: string, staffName: string) => {
    setExcludedStaffMap(prev => {
      const teamEx = prev[teamCode] || {};
      const nextEx = { ...teamEx, [staffName]: !teamEx[staffName] };
      const updated = { ...prev, [teamCode]: nextEx };
      try {
        localStorage.setItem(`fcf_audit_excluded_staff_${clubId}`, JSON.stringify(updated));
      } catch {}
      return updated;
    });
  };

  const [expandedMatchMeta, setExpandedMatchMeta] = useState<Record<string, boolean>>({});
  const toggleMatchMeta = (matchKey: string) => {
    setExpandedMatchMeta(prev => ({ ...prev, [matchKey]: !prev[matchKey] }));
  };

  const [matchTypeFilterMap, setMatchTypeFilterMap] = useState<Record<string, 'all' | 'official' | 'friendly'>>({});

  // Keep persisted audit feedback and exclusions synchronized when switching clubs
  useEffect(() => {
    try {
      const savedFb = localStorage.getItem(`fcf_club_teams_audit_feedback_${clubId}`);
      setUserFeedback(savedFb ? JSON.parse(savedFb) : {});
    } catch {
      setUserFeedback({});
    }
    try {
      const savedExP = localStorage.getItem(`fcf_audit_excluded_players_${clubId}`);
      setExcludedPlayersMap(savedExP ? JSON.parse(savedExP) : {});
    } catch {
      setExcludedPlayersMap({});
    }
    try {
      const savedExS = localStorage.getItem(`fcf_audit_excluded_staff_${clubId}`);
      setExcludedStaffMap(savedExS ? JSON.parse(savedExS) : {});
    } catch {
      setExcludedStaffMap({});
    }
    setMatchTypeFilterMap({});
    setExpandedMatchesTeamId(null);
  }, [clubId]);

  const selectedTeamCardRef = useRef<HTMLDivElement | null>(null);
  const lastScrolledTeamKeyRef = useRef<string>('');

  const isAuditTeamMatchingSelected = (auditTeam: FcfAuditTeamItem, localTeam?: Team): boolean => {
    if (!localTeam) return false;
    const localCode = String(localTeam.fcfTeamId || localTeam.codequipo || '').trim();
    const auditCode = String(auditTeam.codequipo || '').trim();
    if (localCode && auditCode) {
      return localCode === auditCode;
    }
    const localIsFem = Boolean((localTeam as any).isFemenino || /femeni|femení|femenin|\bdona\b|\bdones\b|femenina/i.test(`${localTeam.name || ''} ${localTeam.category || ''}`));
    if (Boolean(auditTeam.isFemenino) !== localIsFem) return false;
    const localCat = toCanonicalTeamCategory(localTeam.category || localTeam.name || '').toLowerCase().trim();
    const auditCat = toCanonicalTeamCategory(auditTeam.category || auditTeam.categoryShort || auditTeam.categoria_nombre || auditTeam.nombre_equipo || '').toLowerCase().trim();
    if (localCat && auditCat && localCat !== auditCat) return false;
    const localLetter = String(localTeam.letter || '').toUpperCase().trim();
    const auditLetter = String(auditTeam.letra_equipo || auditTeam.letter || '').toUpperCase().trim();
    if (localLetter && auditLetter && localLetter !== auditLetter) return false;
    return true;
  };

  const [recoveringTeamCode, setRecoveringTeamCode] = useState<string | null>(null);
  const [auditNotification, setAuditNotification] = useState<{ type: 'success' | 'error' | 'info'; message: string } | null>(null);
  const [syncScope, setSyncScope] = useState<'all' | 'leagues' | 'official'>('all');
  const clubFetchAbortRef = useRef<AbortController | null>(null);
  const historyCompAbortRef = useRef<AbortController | null>(null);

  const safeFetchJson = async <T = any>(url: string, signal?: AbortSignal): Promise<T> => {
    const res = await fetch(url, { signal });
    const text = await res.text();
    const trimmed = text.trim();
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}${trimmed && !trimmed.startsWith('<') ? `: ${trimmed.slice(0, 120)}` : ''}`);
    }
    if (!trimmed || trimmed.startsWith('<')) {
      throw new Error('La respuesta del servidor no contiene JSON válido');
    }
    try {
      return JSON.parse(trimmed) as T;
    } catch {
      throw new Error('Respuesta JSON incompleta o con formato inválido');
    }
  };

  // Auto-clear notification after 5 seconds
  useEffect(() => {
    if (!auditNotification) return;
    const timer = setTimeout(() => setAuditNotification(null), 5000);
    return () => clearTimeout(timer);
  }, [auditNotification]);

  // Open full historical actas comparison dialog
  const handleOpenHistoricalComparison = async (team: FcfAuditTeamItem) => {
    const activeId = clubId || '15788';
    if (historyCompAbortRef.current) {
      historyCompAbortRef.current.abort();
    }
    const controller = new AbortController();
    historyCompAbortRef.current = controller;

    setComparingTeam(team);
    setComparingHistoryData(null);
    setLoadingHistoryComp(true);
    try {
      const url = `/api/fcf/team/historical-actas?clubId=${encodeURIComponent(activeId)}&teamCode=${encodeURIComponent(team.codequipo)}&category=${encodeURIComponent(team.categoryShort || team.categoria_nombre)}&teamName=${encodeURIComponent(team.nombre_equipo)}&letter=${encodeURIComponent((team as any).letter || '')}&isFemenino=${team.isFemenino ? 'true' : 'false'}&allSeasons=true`;
      const json = await safeFetchJson(url, controller.signal);
      if (controller.signal.aborted) return;
      if (json.success) {
        setComparingHistoryData({
          bySeason: json.bySeason || {},
          bySeasonStaff: json.bySeasonStaff || {},
          actasCount: json.actasCount || 0,
          recoveredSeason: json.recoveredSeason || 'Histórico'
        });
      } else {
        setComparingHistoryData(null);
        setAuditNotification({
          type: 'info',
          message: 'No se encontraron actas históricas en servidores FCF para este equipo.'
        });
      }
    } catch (e: any) {
      if (e?.name === 'AbortError' || controller.signal.aborted) return;
      console.error('Error fetching historical actas comparison:', e);
      setAuditNotification({
        type: 'error',
        message: 'Error al consultar actas históricas en servidores de la FCF.'
      });
    } finally {
      if (historyCompAbortRef.current === controller) {
        setLoadingHistoryComp(false);
      }
    }
  };

  const handleRecoverHistoricalActas = async (
    team: FcfAuditTeamItem,
    targetSeason?: string,
    isSilent: boolean = false,
    signal?: AbortSignal
  ): Promise<boolean> => {
    if (signal?.aborted) return false;
    const activeId = clubId || '15788';
    setRecoveringTeamCode(team.codequipo);
    try {
      const seasonToSearch = targetSeason || filterSeason;
      const shouldScanAllSeasons = seasonToSearch === 'all';
      const url = `/api/fcf/team/historical-actas?clubId=${encodeURIComponent(activeId)}&teamCode=${encodeURIComponent(team.codequipo)}&category=${encodeURIComponent(team.categoryShort || team.categoria_nombre)}&teamName=${encodeURIComponent(team.nombre_equipo)}&letter=${encodeURIComponent((team as any).letter || '')}&isFemenino=${team.isFemenino ? 'true' : 'false'}&season=${encodeURIComponent(seasonToSearch !== 'all' ? seasonToSearch : '')}&allSeasons=${shouldScanAllSeasons ? 'true' : 'false'}`;
      const json = await safeFetchJson(url, signal);
      if (signal?.aborted) return false;
      if (json.success) {
        const rawPlayers = Array.isArray(json.players) ? json.players : [];
        const rawStaff = Array.isArray(json.technicalStaff) ? json.technicalStaff : [];

        // If target season has specific data in bySeason, prioritize that season's players & staff!
        // In past seasons, NEVER fallback to rawPlayers (current season squad)!
        const seasonCandidates = (seasonToSearch !== 'all' && json.bySeason && json.bySeason[seasonToSearch] && json.bySeason[seasonToSearch].length > 0)
          ? json.bySeason[seasonToSearch]
          : (seasonToSearch !== '2026-2027' ? [] : rawPlayers);

        const seasonStaffCandidates = (seasonToSearch !== 'all' && json.bySeasonStaff && json.bySeasonStaff[seasonToSearch] && json.bySeasonStaff[seasonToSearch].length > 0)
          ? json.bySeasonStaff[seasonToSearch]
          : (seasonToSearch !== '2026-2027' ? [] : rawStaff);

        const { players: onlyPlayers, technicalStaff: separatedFromPlayersStaff } = separatePlayersAndTechnicalStaff(seasonCandidates);
        const mergedStaff = [...seasonStaffCandidates, ...separatedFromPlayersStaff];
        const staffMap = new Map<string, FcfAuditStaffItem>();
        mergedStaff.forEach((s: any) => {
          const k = (s.name || '').toLowerCase().trim();
          if (k && !staffMap.has(k)) {
            staffMap.set(k, {
              id: s.id,
              name: s.name,
              role: s.role || 'Cuerpo Técnico',
              roleCode: s.roleCode || (s.role ? (s.role.toLowerCase().includes('entrenador') ? 'E' : s.role.toLowerCase().includes('delegad') ? 'D' : 'CT') : 'CT'),
              license: s.license || '',
              matchesPlayed: s.matchesPlayed || 1
            });
          }
        });

        const recoveredStaff = Array.from(staffMap.values());

        const recoveredPlayers: FcfAuditPlayerItem[] = onlyPlayers.map((p: any) => {
          const sourceS = p.sourceSeason || (json.bySeason && json.bySeason[seasonToSearch] ? seasonToSearch : json.recoveredSeason);
          const progression = calculateAgeCategoryProgression(
            team.categoryShort || team.categoria_nombre,
            sourceS,
            filterSeason
          );
          return {
            name: p.name,
            dorsal: p.dorsal ? String(p.dorsal) : '',
            position: p.position === 'Portero' || p.isGoalkeeper ? 'Porter' : 'Jugador',
            matchesPlayed: p.matchesPlayed || 1,
            sourceSeason: sourceS,
            isGoalkeeper: p.position === 'Portero' || p.isGoalkeeper,
            projectedCategory: progression.projectedCategory,
            yearsElapsed: progression.yearsElapsed,
            isGraduated: progression.isGraduated
          };
        });

        const recoveredMatches: FcfAuditMatchItem[] = Array.isArray(json.matches)
          ? json.matches
              .filter((m: any) => !seasonToSearch || seasonToSearch === 'all' || !m.seasonLabel || m.seasonLabel === seasonToSearch)
              .map((m: any) => ({
                codActa: String(m.codActa || ''),
                matchUrl: m.matchUrl,
                officialActaUrl: m.officialActaUrl,
                jornada: String(m.jornada || ''),
                date: String(m.date || ''),
                time: '',
                homeTeam: String(m.homeTeam || ''),
                awayTeam: String(m.awayTeam || ''),
                homeScore: m.homeScore,
                awayScore: m.awayScore,
                venue: String(m.venue || ''),
                competition: json.compName || team.categoria_nombre || '',
                group: json.groupName || '',
                codGrupo: json.grupId || team.matchedGrupId || '',
                isHome: Boolean(m.isHome),
                status: (m.homeScore !== undefined && m.awayScore !== undefined) ? 'FINISHED' as const : 'SCHEDULED' as const
              }))
          : [];

        if (recoveredPlayers.length > 0 || recoveredStaff.length > 0 || recoveredMatches.length > 0) {
          const applyRecovery = (list: FcfAuditTeamItem[]) => list.map(t => {
            if (t.codequipo === team.codequipo) {
              const hasOfficialRoster = t.playerSource === 'official' && Array.isArray(t.players) && t.players.length > 0;
              const shouldReplacePlayers = recoveredPlayers.length > 0 && !hasOfficialRoster;
              return {
                ...t,
                players: shouldReplacePlayers ? recoveredPlayers : t.players,
                technicalStaff: (t.technicalStaff && t.technicalStaff.length > 0) ? t.technicalStaff : (recoveredStaff.length > 0 ? recoveredStaff : t.technicalStaff),
                matches: (t.matches && t.matches.some(m => m.codActa && !String(m.codActa).startsWith('m_'))) ? t.matches : (recoveredMatches.length > 0 ? recoveredMatches : t.matches),
                playerSource: (shouldReplacePlayers ? 'historical_actas' : t.playerSource) as any,
                historicalSeason: shouldReplacePlayers ? (seasonToSearch !== 'all' ? seasonToSearch : (json.recoveredSeason || 'Histórico')) : t.historicalSeason,
                isHistoricalRecovered: shouldReplacePlayers || t.isHistoricalRecovered
              };
            }
            return t;
          });

          setTeams(prevTeams => applyRecovery(prevTeams));
          const cKey = `${activeId}_${seasonToSearch}`;
          if (seasonDataCacheRef.current[cKey]) {
            seasonDataCacheRef.current[cKey] = {
              ...seasonDataCacheRef.current[cKey],
              teams: applyRecovery(seasonDataCacheRef.current[cKey].teams)
            };
          }

          if (!isSilent && (recoveredPlayers.length > 0 || recoveredStaff.length > 0)) {
            setAuditNotification({
              type: 'success',
              message: `¡Plantilla recuperada! Se han verificado ${recoveredPlayers.length} jugadores y ${recoveredStaff.length} miembros del cuerpo técnico en actas oficiales (${seasonToSearch !== 'all' ? seasonToSearch : json.recoveredSeason}).`
            });
          }
          return recoveredPlayers.length > 0 || recoveredStaff.length > 0;
        } else {
          if (!isSilent) {
            setAuditNotification({
              type: 'info',
              message: `No se encontraron actas con jugadores registrados en temporadas anteriores para ${team.nombre_equipo}.`
            });
          }
          return false;
        }
      } else {
        if (!isSilent) {
          setAuditNotification({
            type: 'info',
            message: `No se encontraron actas con jugadores registrados en temporadas anteriores para ${team.nombre_equipo}.`
          });
        }
        return false;
      }
    } catch (err: any) {
      if (err?.name === 'AbortError' || signal?.aborted) {
        return false;
      }
      console.error('Error recovering historical actas:', err);
      if (!isSilent) {
        setAuditNotification({
          type: 'error',
          message: 'Error al consultar las actas históricas en los servidores de la FCF.'
        });
      }
      return false;
    } finally {
      setRecoveringTeamCode(prev => (prev === team.codequipo ? null : prev));
    }
  };

  const saveFeedback = (newFeedback: Record<string, { status: 'confirmed' | 'rejected'; note?: string }>) => {
    setUserFeedback(newFeedback);
    try {
      localStorage.setItem(storageKey, JSON.stringify(newFeedback));
    } catch {}
  };

  const handleToggleStatus = (codequipo: string, newStatus: 'confirmed' | 'rejected') => {
    const updated = { ...userFeedback };
    if (updated[codequipo]?.status === newStatus) {
      delete updated[codequipo];
    } else {
      updated[codequipo] = { status: newStatus };
    }
    saveFeedback(updated);
  };

  const handleResetFilters = () => {
    setFilterCategory('all');
    setFilterGroup('all');
    setFilterGender('all');
    setFilterStatus('all');
    setSearchQuery('');
  };

  const hasActiveFilters = filterCategory !== 'all' || filterGroup !== 'all' || filterGender !== 'all' || filterStatus !== 'all' || searchQuery.trim() !== '';

  // Fetch official FCF club details for specific season
  const fetchClubSeasonData = async (seasonToFetch: string, forceRefresh = false) => {
    const activeId = clubId || '15788';
    const cacheKey = `${activeId}_${seasonToFetch}`;

    if (clubFetchAbortRef.current) {
      clubFetchAbortRef.current.abort();
    }

    if (!forceRefresh) {
      const memCached = seasonDataCacheRef.current[cacheKey];
      if (memCached && memCached.teams.length > 0) {
        setClubInfo(memCached.info);
        setClubKits(memCached.kits || []);
        setTeams(memCached.teams);
        setLoading(false);
        return;
      }
    }

    const controller = new AbortController();
    clubFetchAbortRef.current = controller;

    setLoading(true);
    try {
      const seasonParam = seasonToFetch !== 'all' ? `?season=${encodeURIComponent(seasonToFetch)}` : '';
      const url = `/api/fcf/club/${encodeURIComponent(activeId)}${seasonParam}${forceRefresh ? (seasonParam ? '&refresh=1' : '?refresh=1') : ''}`;
      const json = await safeFetchJson(url, controller.signal);
      if (controller.signal.aborted) return;
      {
        const data = json.data || {};
        const info = data.info || {};
        setClubInfo(info);
        const rawKits: any[] = Array.isArray(data.kits) ? data.kits : [];
        setClubKits(rawKits);

        const rawTeams: any[] = Array.isArray(data.teams) ? data.teams : [];
        
        // Deduplicate strictly by codequipo
        const seenCodes = new Set<string>();
        const uniqueRawTeams = rawTeams.filter(t => {
          const code = String(t.codequipo || '');
          if (!code || seenCodes.has(code)) return false;
          seenCodes.add(code);
          return true;
        });

        // ONLY keep Fútbol Sala and Futsal Femenino (strictly excluding grass / 11-a-side)
        const futsalRawTeams = uniqueRawTeams.filter(t => {
          const cat = (t.categoria_nombre || '').toLowerCase();
          const name = (t.nombre_equipo || t.nombre || '').toLowerCase();
          const isGrass = cat.includes('futbol 11') || cat.includes('futbol 7') || cat.includes('camp') || name.includes('f.c.') || name.includes('u.e.');
          if (isGrass && !cat.includes('sala') && !name.includes('sala') && !name.includes('fs')) return false;
          return true;
        });

        const targetSeasonDisplay = seasonToFetch !== 'all' ? seasonToFetch : '2026-2027';

        const parsedTeams: FcfAuditTeamItem[] = futsalRawTeams.map(t => {
          const rawCat = t.categoria_nombre || '';
          const rawName = t.nombre_equipo || t.nombre || '';
          const isFem = Boolean(/femeni|femení|femenin|\bdona\b|\bdones\b|chicas/i.test(`${rawCat} ${rawName}`));

          // Canonical category normalization: NEVER set "Divisió Territorial", sets proper Sènior/Sènior Femení, etc.
          const shortCat = normalizeCategoryName(rawCat, rawName);

          const rawStaff = Array.isArray(t.technicalStaff) ? t.technicalStaff : [];
          const rawPlayers = Array.isArray(t.players) ? t.players : [];
          const { players: separatedRawPlayers, technicalStaff: separatedFromPlayersStaff } = separatePlayersAndTechnicalStaff(rawPlayers);
          const mergedInitialStaff = [...rawStaff, ...separatedFromPlayersStaff];
          const initialStaffMap = new Map<string, FcfAuditStaffItem>();
          mergedInitialStaff.forEach((s: any) => {
            const k = (s.name || '').toLowerCase().trim();
            if (k && !initialStaffMap.has(k)) {
              initialStaffMap.set(k, {
                id: s.id,
                name: s.name,
                role: s.role || 'Cuerpo Técnico',
                roleCode: s.roleCode || (s.role ? (s.role.toLowerCase().includes('entrenador') ? 'E' : s.role.toLowerCase().includes('delegad') ? 'D' : 'CT') : 'CT'),
                license: s.license || '',
                matchesPlayed: s.matchesPlayed || 1
              });
            }
          });
          const teamStaffList = Array.from(initialStaffMap.values());

          const playersList: FcfAuditPlayerItem[] = Array.isArray(separatedRawPlayers) 
            ? unifyAndDeduplicatePlayers(separatedRawPlayers).map(p => ({
                ...p,
                sourceSeason: p.sourceSeason || targetSeasonDisplay
              })) 
            : [];
          
          // Filter groups for target season
          const rawGroups: FcfAuditRealGroupItem[] = Array.isArray(t.realGroups) ? t.realGroups : [];
          const realGroupsList = rawGroups.filter(rg => !rg.seasonYear || rg.seasonYear === targetSeasonDisplay);

          const seasonsList: string[] = Array.isArray(t.seasons) && t.seasons.length > 0
            ? t.seasons
            : [targetSeasonDisplay];

          const rawMatchesList: FcfAuditMatchItem[] = Array.isArray(t.matches)
            ? t.matches.map((m: any) => ({
                ...m,
                homeShield: m.homeShield || formatFcfShieldUrl(m.homeTeam || ''),
                awayShield: m.awayShield || formatFcfShieldUrl(m.awayTeam || '')
              }))
            : [];

          const teamLetterAudit = String(t.letra_equipo || t.letra || t.letter || '').toUpperCase().trim();
          const matchedGroup = allMyClubGroups.find(g => {
            const gIsFem = Boolean(g.isFemenino || /femeni|femení|femenin|dona|dones|femenina/i.test(`${g.category || ''} ${g.categoryName || ''} ${g.name || ''}`));
            if (gIsFem !== isFem) return false;
            const gLetter = String(g.teamLetter || '').toUpperCase().trim();
            const letterMatch = (teamLetterAudit && gLetter) ? gLetter === teamLetterAudit : true;
            const gCat = normalizeCategoryName(g.category || g.categoryName || '');
            const catMatch = Boolean(gCat && shortCat && gCat.toLowerCase() === shortCat.toLowerCase());
            return letterMatch && catMatch;
          });

          const competitiveDivision = t.division || (t.division_nombre && !/girona\s*\(gir\.\)|barcelona\s*\(bcn\)|divisi[oó]\s+territorial/i.test(t.division_nombre) ? t.division_nombre : extractCompetitiveDivision(rawCat));

          const resolvedAuditCategory = toCanonicalTeamCategory(shortCat || rawCat || rawName);

          return {
            codequipo: String(t.codequipo || ''),
            nombre_equipo: String(rawName),
            letra_equipo: teamLetterAudit,
            letter: teamLetterAudit,
            categoria_nombre: rawCat,
            division_nombre: competitiveDivision,
            division: competitiveDivision,
            isFemenino: isFem,
            categoryShort: shortCat,
            category: resolvedAuditCategory,
            seasonYear: targetSeasonDisplay,
            seasons: seasonsList,
            players: playersList,
            technicalStaff: teamStaffList,
            playerSource: (t.playerSource as any) || (playersList.length > 0 ? 'official' : 'pending'),
            historicalSeason: t.historicalSeason || undefined,
            isHistoricalRecovered: t.playerSource === 'historical_actas',
            matches: rawMatchesList,
            realGroups: seasonToFetch === 'all' ? rawGroups : realGroupsList,
            matchedCompeticioId: realGroupsList[0]?.competicioId || matchedGroup?.competicioId || realGroupsList[0]?.grupId || matchedGroup?.value,
            matchedGrupId: realGroupsList[0]?.grupId || matchedGroup?.grupId,
            matchedGroupName: realGroupsList[0]?.groupName || matchedGroup?.groupName,
            isFutsal: true,
            kits: normalizeAndSortFcfKits((Array.isArray(t.kits) && t.kits.length > 0) ? t.kits : (rawKits.length > 0 ? rawKits : []))
          };
        });

        const cachedEntry = { info, teams: parsedTeams, kits: normalizeAndSortFcfKits(rawKits) };
        if (parsedTeams.some(pt => pt.players.length > 0)) {
          seasonDataCacheRef.current[cacheKey] = cachedEntry;
          setSeasonDataCache(prev => ({
            ...prev,
            [cacheKey]: cachedEntry
          }));
        }
        setTeams(parsedTeams);

        // Recover official match actas in small throttled batches (respecting abort) for any teams still missing players
        {
          const teamsNeedingActas = parsedTeams.filter(pt => pt.players.length === 0 || pt.playerSource === 'pending');
          if (teamsNeedingActas.length > 0 && !controller.signal.aborted) {
            (async () => {
              setAuditNotification({
                type: 'info',
                message: `Consultando actas oficiales de la temporada ${targetSeasonDisplay} (${teamsNeedingActas.length} equipos pendientes)...`
              });
              let recoveredCount = 0;
              const batchSize = 2;
              for (let i = 0; i < teamsNeedingActas.length; i += batchSize) {
                if (controller.signal.aborted) return;
                const batch = teamsNeedingActas.slice(i, i + batchSize);
                await Promise.allSettled(
                  batch.map(async (teamToRecover) => {
                    if (controller.signal.aborted) return;
                    try {
                      const ok = await handleRecoverHistoricalActas(teamToRecover, targetSeasonDisplay, true, controller.signal);
                      if (ok) recoveredCount++;
                    } catch (recErr) {
                      if (!controller.signal.aborted) {
                        console.warn(`[Auto-Compare Actas] Could not auto-recover ${teamToRecover.nombre_equipo}:`, recErr);
                      }
                    }
                  })
                );
              }
              if (!controller.signal.aborted && recoveredCount > 0) {
                setAuditNotification({
                  type: 'success',
                  message: `¡Actas oficiales de la temporada ${targetSeasonDisplay} recuperadas (${recoveredCount} equipos)! Plantillas y cuerpos técnicos actualizados.`
                });
              }
            })();
          }
        }
      }
    } catch (err: any) {
      if (err?.name === 'AbortError' || controller.signal.aborted) {
        return;
      }
      console.error('Error loading club audit data:', err);
      setAuditNotification({
        type: 'error',
        message: 'No se pudieron cargar los datos de auditoría del club desde la FCF. Inténtalo de nuevo.'
      });
    } finally {
      if (!controller.signal.aborted && clubFetchAbortRef.current === controller) {
        setLoading(false);
      }
    }
  };

  // Clear club cache only when clubId changes
  useEffect(() => {
    seasonDataCacheRef.current = {};
    setSeasonDataCache({});
  }, [clubId]);

  // Fetch official FCF data when modal opens or when filterSeason changes
  useEffect(() => {
    if (isOpen) {
      setSelectedGroupMap({});
      lastScrolledTeamKeyRef.current = '';
      fetchClubSeasonData(filterSeason, false);
    } else {
      lastScrolledTeamKeyRef.current = '';
      if (clubFetchAbortRef.current) clubFetchAbortRef.current.abort();
      if (historyCompAbortRef.current) historyCompAbortRef.current.abort();
    }
    return () => {
      if (clubFetchAbortRef.current) {
        clubFetchAbortRef.current.abort();
      }
      if (historyCompAbortRef.current) {
        historyCompAbortRef.current.abort();
      }
    };
  }, [isOpen, filterSeason, clubId]);

  // Smoothly scroll to the team card opened from "Auditoría" on the Team Card
  useEffect(() => {
    if (!isOpen || !selectedTeam || loading || teams.length === 0) return;
    const key = `${selectedTeam.id}_${filterSeason}`;
    if (lastScrolledTeamKeyRef.current === key) return;
    if (selectedTeamCardRef.current) {
      lastScrolledTeamKeyRef.current = key;
      setTimeout(() => {
        selectedTeamCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 150);
    }
  }, [isOpen, selectedTeam, loading, teams, filterSeason]);

  const handleSeasonChange = (newSeason: string) => {
    setSelectedGroupMap({});
    setFilterSeason(newSeason);
    setFilterCategory('all');
    setFilterGroup('all');
  };

  const handleCategoryChange = (newCategory: string) => {
    setFilterCategory(newCategory);
    setFilterGroup('all');
  };

  const availableSeasonsList = ['2026-2027', '2025-2026'];

  const availableCategoriesList = useMemo(() => {
    const set = new Set<string>();
    teams.forEach(t => {
      if (t.categoryShort) set.add(t.categoryShort);
    });
    return Array.from(set).filter(Boolean).sort();
  }, [teams]);

  // Dynamically filter leagues/groups according to the selected Category and Gender
  const availableGroupsList = useMemo(() => {
    const eligibleTeams = teams.filter(t => {
      if (filterGender === 'female' && !t.isFemenino) return false;
      if (filterGender === 'male' && t.isFemenino) return false;
      if (filterCategory !== 'all') {
        const catQ = filterCategory.toLowerCase().trim();
        const shortCat = (t.categoryShort || '').toLowerCase().trim();
        if (shortCat !== catQ) return false;
      }
      return true;
    });

    const groupsMap = new Map<string, { grupId: string; name: string; compName: string; count: number }>();
    eligibleTeams.forEach(t => {
      (t.realGroups || []).forEach(rg => {
        if (!rg.grupId) return;
        const key = `${rg.compName} - ${rg.groupName}`;
        if (!groupsMap.has(rg.grupId)) {
          groupsMap.set(rg.grupId, {
            grupId: rg.grupId,
            name: key,
            compName: rg.compName,
            count: 1
          });
        }
      });
    });

    return Array.from(groupsMap.values());
  }, [teams, filterCategory, filterGender]);

  // Filtered Teams List
  const filteredTeams = useMemo(() => {
    return teams.filter(t => {
      // 1. Gender Filter
      if (filterGender === 'female' && !t.isFemenino) return false;
      if (filterGender === 'male' && t.isFemenino) return false;

      // 2. Category Filter (exact match so "Sènior" never shows "Sènior Femení" and "Infantil" never shows "Infantil Femení")
      if (filterCategory !== 'all') {
        const catQ = filterCategory.toLowerCase().trim();
        const shortCat = (t.categoryShort || '').toLowerCase().trim();
        if (shortCat !== catQ) return false;
      }

      // 3. League / Group Filter
      if (filterGroup !== 'all') {
        const hasGroup = (t.realGroups || []).some(rg => rg.grupId === filterGroup);
        if (!hasGroup) return false;
      }

      // 4. Audit Status Filter
      if (filterStatus !== 'all') {
        const status = userFeedback[t.codequipo]?.status || 'pending';
        if (status !== filterStatus) return false;
      }

      // 5. Search Query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchTeam = (t.nombre_equipo || '').toLowerCase().includes(q) || (t.categoria_nombre || '').toLowerCase().includes(q) || t.codequipo.includes(q);
        const matchPlayer = (t.players || []).some(p => (p.name || '').toLowerCase().includes(q) || (p.dorsal || '').includes(q));
        const matchMatch = (t.matches || []).some(m => (m.homeTeam || '').toLowerCase().includes(q) || (m.awayTeam || '').toLowerCase().includes(q) || (m.venue || '').toLowerCase().includes(q));
        if (!matchTeam && !matchPlayer && !matchMatch) return false;
      }

      return true;
    });
  }, [teams, filterGender, filterCategory, filterGroup, filterStatus, searchQuery, userFeedback]);

  // Statistics
  const confirmedCount = teams.filter(t => userFeedback[t.codequipo]?.status === 'confirmed').length;
  const rejectedCount = teams.filter(t => userFeedback[t.codequipo]?.status === 'rejected').length;
  const totalPlayersCount = teams.reduce((acc, t) => acc + t.players.length, 0);
  const totalMatchesCount = teams.reduce((acc, t) => acc + (t.matches?.length || 0), 0);

  const handleSyncAll = async () => {
    if (!onSyncAllClubGroups) return;

    const targetTeams = syncScope === 'all' ? teams : filteredTeams;
    const skippedNoGroupTeams: string[] = [];

    const teamsWithGroups = targetTeams.map(team => {
      const displayGroupOptions = (team.realGroups || []).map(rg => ({
        grupId: rg.grupId,
        groupName: rg.groupName,
        compName: rg.compName,
        competicioId: rg.competicioId || '',
        seasonYear: filterSeason !== 'all' ? filterSeason : (rg.seasonYear || '2026-2027'),
        discCode: team.isFemenino ? '19308236-fem' : '19308236',
        seasonCode: seasonYearToFcfTemporadaId(filterSeason !== 'all' ? filterSeason : (rg.seasonYear || '2026-2027'))
      }));
      const selectedGrupId = selectedGroupMap[team.codequipo] || (syncScope !== 'all' && filterGroup !== 'all' ? filterGroup : displayGroupOptions[0]?.grupId);
      const chosen = displayGroupOptions.find(g => g.grupId === selectedGrupId) || displayGroupOptions[0];
      if (!chosen) {
        skippedNoGroupTeams.push(team.nombre_equipo || team.codequipo);
      }
      const activePlayers = (team.players || []).filter(p => !excludedPlayersMap[team.codequipo]?.[p.name]);
      const activeStaff = (team.technicalStaff || []).filter(s => !excludedStaffMap[team.codequipo]?.[s.name]);
      return {
        team: {
          ...team,
          clubId: clubInfo?.CODCLUB || clubId || '15788',
          players: activePlayers,
          technicalStaff: activeStaff
        },
        chosenGroup: chosen
      };
    }).filter(item => item.chosenGroup);

    setIsSyncingAll(true);
    try {
      let leaguesSynced = 0;
      let officialSynced = 0;
      let friendliesSynced = 0;
      let blockedCount = 0;
      let failedCount = 0;
      let issueDetails: string[] = [];
      let hydratedActasCount = 0;
      let pendingActasCount = 0;
      let queuedRivalActasCount = 0;

      if ((syncScope === 'all' || syncScope === 'leagues' || syncScope === 'official') && teamsWithGroups.length > 0) {
        const batchResult = await onSyncAllClubGroups(teamsWithGroups);
        if (batchResult && Array.isArray(batchResult.syncedTeams)) {
          leaguesSynced = batchResult.syncedTeams.length;
          blockedCount = Array.isArray(batchResult.blockedTeams) ? batchResult.blockedTeams.length : 0;
          failedCount = Array.isArray(batchResult.failedTeams) ? batchResult.failedTeams.length : 0;
          issueDetails = [
            ...(batchResult.blockedTeams || []).map((b: any) => `${b.name}: ${b.reason}`),
            ...(batchResult.failedTeams || []).map((f: any) => `${f.name}: ${f.reason}`)
          ];
          hydratedActasCount = Number(batchResult.totalHydratedActas || 0);
          pendingActasCount = Number(batchResult.totalPendingPriorityActas || 0);
          queuedRivalActasCount = Number(batchResult.queuedRivalActas || 0);
        } else {
          leaguesSynced = teamsWithGroups.length;
        }
      }

      if ((syncScope === 'all' || syncScope === 'official') && onImportOfficialMatches) {
        const syncedTeamGroupSet = new Set(
          syncScope === 'all'
            ? teamsWithGroups.map(twg => `${twg.team.codequipo}__${String(twg.chosenGroup?.grupId || '').trim()}`)
            : []
        );
        const syncedTeamCodes = new Set(
          syncScope === 'all' ? teamsWithGroups.map(twg => String(twg.team.codequipo)) : []
        );

        const targetTeamsForMatches = targetTeams.length > 0 ? targetTeams : teams;
        const allMatchesToImport = targetTeamsForMatches.flatMap(t => {
          const teamSeason = filterSeason !== 'all' ? filterSeason : (t.seasonYear || '2026-2027');
          return (t.matches || []).filter(m => {
            if (syncScope !== 'all' || !syncedTeamCodes.has(String(t.codequipo))) return true;
            // onSyncAllClubGroups already imports league matches for chosenGroup AND non-league (friendly/cup/codGrupo=0) matches!
            const mComp = (m.competition || '').toLowerCase().trim();
            const isNonLeague = Boolean(
              m.isFriendly ||
              m.isCup ||
              !m.codGrupo ||
              String(m.codGrupo) === '0' ||
              mComp.includes('amisto') ||
              mComp.includes('amistós') ||
              mComp.includes('torneig') ||
              mComp.includes('copa')
            );
            if (isNonLeague) return false;
            return !syncedTeamGroupSet.has(`${t.codequipo}__${String(m.codGrupo || '').trim()}`);
          }).map(m => ({
            ...m,
            season: teamSeason,
            seasonYear: teamSeason,
            homeShield: m.homeShield || formatFcfShieldUrl(m.homeTeam || ''),
            awayShield: m.awayShield || formatFcfShieldUrl(m.awayTeam || ''),
            auditTeam: t,
            teamCode: t.codequipo,
            teamName: t.nombre_equipo,
            teamCategory: t.category,
            teamDivision: t.division,
            teamLetter: t.letra_equipo
          }));
        });

        if (allMatchesToImport.length > 0) {
          await onImportOfficialMatches(allMatchesToImport);
          officialSynced = allMatchesToImport.length;
          friendliesSynced = allMatchesToImport.filter(m => {
            const c = (m.competition || '').toLowerCase();
            return Boolean(m.isFriendly || m.isCup || c.includes('amisto') || c.includes('amistós') || c.includes('copa') || String(m.codGrupo) === '0' || String(m.jornada) === '0');
          }).length;
        }
      }

      const totalIssues = blockedCount + failedCount;
      const skippedText = skippedNoGroupTeams.length > 0
        ? ` · ${skippedNoGroupTeams.length} sin grupo de liga (${skippedNoGroupTeams.slice(0, 2).join(', ')})`
        : '';
      const actasText = hydratedActasCount > 0 || pendingActasCount > 0
        ? ` · ${hydratedActasCount} actas propias descargadas${pendingActasCount > 0 ? ` (${pendingActasCount} pendientes)` : ''}`
        : '';
      const rivalText = queuedRivalActasCount > 0 ? ` · ${queuedRivalActasCount} actas de rivales en cola` : '';

      if (totalIssues > 0) {
        setAuditNotification({
          type: 'error',
          message: `${leaguesSynced} ligas sincronizadas, ${totalIssues} con incidencias (${issueDetails.slice(0, 2).join(' | ')})${skippedText}${actasText}.`
        });
      } else if (leaguesSynced > 0 || officialSynced > 0) {
        setAuditNotification({
          type: 'success',
          message: `Sincronización completada: ${leaguesSynced > 0 ? `${leaguesSynced} ligas oficiales` : ''}${leaguesSynced > 0 && officialSynced > 0 ? ' y ' : ''}${officialSynced > 0 ? `${officialSynced} partidos sueltos (${friendliesSynced} amistosos/copa)` : ''}${skippedText}${actasText}${rivalText}.`
        });
      } else {
        setAuditNotification({ type: 'info', message: `No se encontraron nuevos datos para sincronizar${skippedText}.` });
      }
    } finally {
      setIsSyncingAll(false);
    }
  };

  const handleCopyTeamRoster = (team: FcfAuditTeamItem) => {
    const names = team.players.map((p, idx) => `${idx + 1}. ${p.name} ${p.dorsal ? `(#${p.dorsal})` : ''}`).join('\n');
    const header = `Plantilla Oficial FCF #${team.codequipo} - ${team.nombre_equipo} "${team.letra_equipo || 'A'}" (${team.categoria_nombre} - Temporada: ${filterSeason})\n`;
    navigator.clipboard.writeText(header + (names || 'Sin jugadores registrados'));
    setCopiedTeamId(team.codequipo);
    setTimeout(() => setCopiedTeamId(null), 2500);
  };

  const handleCopyReport = () => {
    const lines: string[] = [
      `=== INFORME DE AUDITORÍA FCF (FÚTBOL SALA #${clubId}) ===`,
      `Club: ${clubInfo?.NOMBRE || clubName}`,
      `Temporada: ${filterSeason}`,
      `Pabellón: ${clubInfo?.campDetails?.nombre || "Pavelló Municipal de l'Avellaneda"}`,
      `Equipos Federados FS: ${teams.length} | Jugadores Registrados: ${totalPlayersCount} | Partidos Recuperados: ${totalMatchesCount}`,
      `Confirmados: ${confirmedCount} | Descartados: ${rejectedCount}`,
      ``,
      `LISTADO DE EQUIPOS Y JUGADORES (${filteredTeams.length}):`
    ];

    filteredTeams.forEach((t, i) => {
      const status = userFeedback[t.codequipo]?.status;
      const statusText = status === 'confirmed' ? '✓ CONFIRMADO' : (status === 'rejected' ? '✗ DESCARTADO' : '? PENDIENTE');
      const letter = t.letra_equipo ? ` "${t.letra_equipo}"` : '';
      lines.push(``);
      lines.push(`${i + 1}. [#${t.codequipo}] ${t.nombre_equipo}${letter} (${t.categoria_nombre})`);
      lines.push(`   Categoría Canónica: ${t.categoryShort} | Disciplina: ${t.isFemenino ? 'Futbol Sala Femení' : 'Futbol Sala Masculí'} | Auditoría: ${statusText}`);

      if (t.realGroups.length > 0) {
        lines.push(`   Liga Oficial:`);
        t.realGroups.forEach(rg => {
          lines.push(`     • ${rg.compName} - ${rg.groupName} (Grup #${rg.grupId}${rg.competicioId ? ` · Comp #${rg.competicioId}` : ''})`);
        });
      } else {
        lines.push(`   Liga Oficial: Sin grupo asignado en FCF para ${filterSeason}`);
      }

      if (t.matches && t.matches.length > 0) {
        const friCount = t.matches.filter(m => {
          const cl = (m.competition || '').toLowerCase();
          return Boolean(m.isFriendly || cl.includes('amisto') || cl.includes('amistós') || String(m.codGrupo) === '0');
        }).length;
        const offCount = t.matches.length - friCount;
        lines.push(`   Partidos Calendario FCF: ${t.matches.length} total (${offCount} oficiales · ${friCount} amistosos)`);
      }

      if (t.players.length > 0) {
        lines.push(`   Jugadores (${t.players.length}): ${t.players.map((p, idx) => `${idx + 1}. ${p.name}`).join(', ')}`);
      }
    });

    navigator.clipboard.writeText(lines.join('\n'));
    setCopiedReport(true);
    setTimeout(() => setCopiedReport(false), 3000);
  };

  if (!isOpen) return null;

  return (
    <div 
      className={cn(
        "fixed inset-0 z-[950] bg-black/90 backdrop-blur-md flex flex-col animate-fadeIn text-white",
        isFullscreen ? "p-0" : "p-2 sm:p-4"
      )}
    >
      <div className={cn(
        "bg-zinc-950 border border-amber-500/40 w-full h-full flex flex-col shadow-2xl overflow-hidden",
        isFullscreen ? "rounded-none" : "rounded-2xl"
      )}>
        
        {/* HEADER & CONTROLS - Fixed at top */}
        <div className="px-3 py-2 bg-zinc-900 border-b border-zinc-800 flex flex-col gap-2 shrink-0 shadow-xl z-10">
          
          {/* Top Line: Club identity and Action Buttons in Two Rows */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div className="flex items-center justify-between gap-2 min-w-0">
              <div className="flex items-center gap-2 min-w-0">
                <img 
                  src={clubInfo?.FICHERO ? formatFcfShieldUrl(clubInfo.FICHERO) : "https://files.fcf.cat/escudos/clubes/escudos/00100_0000913908_ripoll_200.png"} 
                  alt="Escudo"
                  className="w-6 h-6 object-contain drop-shadow shrink-0"
                />
                <div className="min-w-0 flex items-center gap-1.5 flex-wrap">
                  <h2 className="text-xs sm:text-sm font-black text-white truncate">
                    {clubInfo?.NOMBRE || clubName}
                  </h2>
                  <span className="px-1.5 py-0.2 rounded text-[9px] font-black uppercase bg-amber-500/20 text-amber-300 border border-amber-500/30 shrink-0">
                    ⚽ Sala y Fem
                  </span>
                  <span className="text-[10px] text-zinc-400 font-mono hidden md:inline">
                    FCF #{clubInfo?.CODCLUB || clubId}
                  </span>
                </div>
              </div>
            </div>

            {/* Action Buttons organized clearly in TWO ROWS so all buttons are always visible */}
            <div className="flex flex-col gap-1.5 shrink-0 w-full sm:w-auto">
              {/* Row 1 of buttons: Sincronizar + Informe */}
              <div className="flex items-center justify-end gap-1.5 w-full">
                {onSyncAllClubGroups && (
                  <div className="flex items-center gap-0.5 bg-zinc-800 rounded-lg p-0.5 border border-zinc-700 shadow-inner flex-1 sm:flex-initial">
                    <select
                      value={syncScope}
                      onChange={(e) => setSyncScope(e.target.value as any)}
                      className="bg-transparent text-[11px] font-black text-amber-300 outline-none px-1.5 py-1 cursor-pointer border-r border-zinc-700"
                    >
                      <option value="all" className="bg-zinc-900">Todo</option>
                      <option value="leagues" className="bg-zinc-900">Ligas</option>
                      <option value="official" className="bg-zinc-900">Oficial / Amist.</option>
                    </select>
                    <button
                      type="button"
                      disabled={isSyncingAll}
                      onClick={handleSyncAll}
                      className="flex-1 px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-black text-[11px] flex items-center justify-center gap-1 cursor-pointer transition-all"
                    >
                      <Trophy className={cn("w-3.5 h-3.5 fill-white", isSyncingAll && "animate-spin")} />
                      <span>{isSyncingAll ? "Sincronizando..." : `Sincronizar (${syncScope === 'all' ? teams.length : filteredTeams.length})`}</span>
                    </button>
                  </div>
                )}

                <button
                  type="button"
                  onClick={handleCopyReport}
                  className="px-2.5 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-[11px] font-bold flex items-center justify-center gap-1 border border-zinc-700 cursor-pointer shrink-0"
                >
                  <Copy className="w-3.5 h-3.5 text-amber-400" />
                  <span>Informe</span>
                </button>
              </div>

              {/* Row 2 of buttons: Refrescar, Reiniciar, Pantalla Completa, Cerrar */}
              <div className="flex items-center justify-end gap-1.5 w-full">
                <button
                  type="button"
                  onClick={() => fetchClubSeasonData(filterSeason, true)}
                  className="flex-1 sm:flex-none px-2.5 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-[10px] font-bold cursor-pointer border border-zinc-700 flex items-center justify-center gap-1"
                  title="Refrescar datos FCF"
                >
                  <RefreshCw className={cn("w-3.5 h-3.5", loading && "animate-spin text-amber-400")} />
                  <span>Refrescar</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    seasonDataCacheRef.current = {};
                    setSeasonDataCache({});
                    setUserFeedback({});
                    setSelectedGroupMap({});
                    fetchClubSeasonData(filterSeason, true);
                  }}
                  className="flex-1 sm:flex-none px-2.5 py-1.5 rounded-lg bg-zinc-800 hover:bg-amber-900/40 text-amber-400 text-[10px] font-bold cursor-pointer border border-amber-500/30 flex items-center justify-center gap-1"
                  title="Reiniciar auditoría"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reiniciar</span>
                </button>

                <button
                  type="button"
                  onClick={() => setIsFullscreen(!isFullscreen)}
                  className="p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 cursor-pointer border border-zinc-700 flex items-center justify-center"
                  title={isFullscreen ? "Salir de pantalla completa" : "Pantalla completa"}
                >
                  {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                </button>
                
                <button
                  type="button"
                  onClick={onClose}
                  className="px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[10px] font-black cursor-pointer border border-rose-400/50 shadow-lg flex items-center justify-center gap-1"
                  title="Cerrar"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Cerrar</span>
                </button>
              </div>
            </div>
          </div>

          {/* Bottom Line: Instant Filter Controls (Temporada, Categoría, Ligas/Grupos, Disciplina) */}
          <div className="flex items-center justify-between gap-1.5 flex-wrap pt-1 border-t border-zinc-800/60">
            
            <div className="flex items-center gap-1.5 flex-wrap">
              
              {/* 1. Temporada Selector */}
              <div className="flex items-center gap-1 bg-zinc-950 border border-amber-500/50 rounded-lg px-2 py-0.5">
                <Calendar className="w-3 h-3 text-amber-400 shrink-0" />
                <span className="text-[10px] font-bold text-zinc-400 uppercase hidden sm:inline">Temp:</span>
                <select
                  value={filterSeason}
                  onChange={(e) => handleSeasonChange(e.target.value)}
                  className="bg-transparent text-amber-300 font-black text-xs outline-none cursor-pointer"
                >
                  {availableSeasonsList.map(s => (
                    <option key={s} value={s} className="bg-zinc-900 text-white font-bold">
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              {/* 2. Categoría Selector */}
              <select
                value={filterCategory}
                onChange={(e) => handleCategoryChange(e.target.value)}
                className={cn(
                  "bg-zinc-950 border rounded-lg px-2 py-0.5 text-[11px] font-bold outline-none cursor-pointer",
                  filterCategory !== 'all' ? "border-amber-400 text-amber-300" : "border-zinc-800 text-zinc-300"
                )}
              >
                <option value="all" className="bg-zinc-900 text-white">Todas las Categorías</option>
                {availableCategoriesList.map(cat => (
                  <option key={cat} value={cat} className="bg-zinc-900 text-white">
                    {cat}
                  </option>
                ))}
              </select>

              {/* 3. Ligas / Grupos */}
              {availableGroupsList.length > 0 && (
                <select
                  value={filterGroup}
                  onChange={(e) => setFilterGroup(e.target.value)}
                  className={cn(
                    "bg-zinc-950 border rounded-lg px-2 py-0.5 text-[11px] font-bold outline-none cursor-pointer max-w-[170px] sm:max-w-[220px] truncate",
                    filterGroup !== 'all' ? "border-amber-400 text-amber-300" : "border-zinc-800 text-zinc-300"
                  )}
                  title={filterCategory !== 'all' ? `Ligas oficiales para ${filterCategory}` : 'Todas las Ligas Oficiales'}
                >
                  <option value="all" className="bg-zinc-900 text-white">
                    {filterCategory !== 'all' ? `Todas las ligas (${filterCategory})` : 'Todas las Ligas'}
                  </option>
                  {availableGroupsList.map(grp => (
                    <option key={grp.grupId} value={grp.grupId} className="bg-zinc-900 text-white">
                      {grp.name}
                    </option>
                  ))}
                </select>
              )}

              {/* 4. Disciplina: Fútbol Sala Masculí vs Femení */}
              <div className="flex items-center bg-zinc-950 border border-zinc-800 rounded-lg p-0.5 text-[10px] font-bold">
                <button
                  type="button"
                  onClick={() => setFilterGender('all')}
                  className={cn("px-1.5 py-0.5 rounded transition-all cursor-pointer", filterGender === 'all' ? "bg-zinc-700 text-white font-black" : "text-zinc-400 hover:text-white")}
                  title="Todas las disciplinas de fútbol sala"
                >
                  Tots
                </button>
                <button
                  type="button"
                  onClick={() => setFilterGender('female')}
                  className={cn("px-1.5 py-0.5 rounded transition-all cursor-pointer", filterGender === 'female' ? "bg-fuchsia-600 text-white font-black" : "text-zinc-400 hover:text-white")}
                  title="Solo Fútbol Sala Femenino"
                >
                  Sala Fem
                </button>
                <button
                  type="button"
                  onClick={() => setFilterGender('male')}
                  className={cn("px-1.5 py-0.5 rounded transition-all cursor-pointer", filterGender === 'male' ? "bg-blue-600 text-white font-black" : "text-zinc-400 hover:text-white")}
                  title="Solo Fútbol Sala Masculino"
                >
                  Sala Masc
                </button>
              </div>

              {/* 5. Estado de Auditoría */}
              <div className="hidden xl:flex items-center bg-zinc-950 border border-zinc-800 rounded-lg p-0.5 text-[10px] font-bold">
                <button
                  type="button"
                  onClick={() => setFilterStatus('all')}
                  className={cn("px-1.5 py-0.5 rounded", filterStatus === 'all' ? "bg-zinc-700 text-white" : "text-zinc-400 hover:text-white")}
                >
                  Todos
                </button>
                <button
                  type="button"
                  onClick={() => setFilterStatus('confirmed')}
                  className={cn("px-1.5 py-0.5 rounded", filterStatus === 'confirmed' ? "bg-emerald-600 text-white" : "text-zinc-400 hover:text-white")}
                >
                  Confirmados
                </button>
                <button
                  type="button"
                  onClick={() => setFilterStatus('pending')}
                  className={cn("px-1.5 py-0.5 rounded", filterStatus === 'pending' ? "bg-amber-600 text-white" : "text-zinc-400 hover:text-white")}
                >
                  Pendientes
                </button>
              </div>

              {/* Active count & clear */}
              <span className="text-[10px] font-bold text-zinc-400 hidden sm:inline">
                {filteredTeams.length} / {teams.length} Eq ({totalPlayersCount} Jug, {totalMatchesCount} Part)
              </span>

              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[10px] font-bold border border-amber-500/30 cursor-pointer"
                  title="Limpiar filtros"
                >
                  <RotateCcw className="w-2.5 h-2.5" />
                  <span>Limpiar</span>
                </button>
              )}
            </div>

            {/* Search Input */}
            <div className="relative min-w-[130px] sm:min-w-[180px]">
              <Search className="w-3 h-3 text-zinc-400 absolute left-2 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar jugador, rival, equipo..."
                className="w-full pl-6 pr-6 py-0.5 bg-zinc-950 border border-zinc-800 rounded-lg text-[11px] text-white placeholder-zinc-500 focus:outline-none focus:border-amber-400 font-medium"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-white"
                >
                  <X className="w-2.5 h-2.5" />
                </button>
              )}
            </div>

          </div>

        </div>

        {/* NOTIFICATION TOAST */}
        {auditNotification && (
          <div className={cn(
            "mx-3 mt-2 p-2 rounded-xl text-xs font-bold flex items-center justify-between shadow-lg border animate-fadeIn",
            auditNotification.type === 'success' && "bg-emerald-500/20 border-emerald-500/50 text-emerald-300",
            auditNotification.type === 'error' && "bg-rose-500/20 border-rose-500/50 text-rose-300",
            auditNotification.type === 'info' && "bg-sky-500/20 border-sky-500/50 text-sky-300"
          )}>
            <div className="flex items-center gap-2">
              {auditNotification.type === 'success' && <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />}
              {auditNotification.type === 'error' && <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />}
              {auditNotification.type === 'info' && <Info className="w-4 h-4 text-sky-400 shrink-0" />}
              <span>{auditNotification.message}</span>
            </div>
            <button 
              type="button" 
              onClick={() => setAuditNotification(null)}
              className="text-zinc-400 hover:text-white p-1 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* TEAMS LIST BODY */}
        <div className="flex-1 overflow-y-auto p-2.5 sm:p-4 space-y-2.5 custom-scrollbar bg-zinc-950">
          {loading ? (
            <div className="py-20 text-center space-y-2.5">
              <RefreshCw className="w-7 h-7 text-amber-500 animate-spin mx-auto" />
              <p className="text-xs font-bold text-zinc-300">Cargando plantillas, calendarios y partidos de Fútbol Sala para la Temporada {filterSeason}...</p>
            </div>
          ) : filteredTeams.length > 0 ? (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
              {filteredTeams.map((team) => {
                const status = userFeedback[team.codequipo]?.status;
                const isConfirmed = status === 'confirmed';
                const isRejected = status === 'rejected';
                const isMatchesExpanded = expandedMatchesTeamId === team.codequipo;

                const matchingPlayers = searchQuery.trim() 
                  ? team.players.filter(p => p.name.toLowerCase().includes(searchQuery.toLowerCase().trim()))
                  : [];

                const displayGroupOptions = (team.realGroups || []).map(rg => ({
                  grupId: rg.grupId,
                  groupName: rg.groupName,
                  compName: rg.compName,
                  competicioId: rg.competicioId || '',
                  seasonYear: filterSeason !== 'all' ? filterSeason : (rg.seasonYear || '2026-2027'),
                  discCode: team.isFemenino ? '19308236-fem' : '19308236',
                  seasonCode: seasonYearToFcfTemporadaId(filterSeason !== 'all' ? filterSeason : (rg.seasonYear || '2026-2027'))
                }));

                const currentSelectedGrupId = selectedGroupMap[team.codequipo] || (filterGroup !== 'all' ? filterGroup : displayGroupOptions[0]?.grupId);
                const teamMatches = team.matches || [];

                const terrInfo = extractTerritorialDivision(
                  {
                    categoria_nombre: team.categoria_nombre,
                    division_nombre: team.division_nombre,
                    nombre_equipo: team.nombre_equipo,
                    realGroups: team.realGroups,
                    matches: team.matches,
                    delegacion: clubInfo?.DELEGACION,
                    provincia: clubInfo?.PROVINCIA
                  },
                  clubInfo
                );

                const isSelectedFromTeamCard = isAuditTeamMatchingSelected(team, selectedTeam);

                return (
                  <div
                    key={`audit_team_${team.codequipo}`}
                    ref={isSelectedFromTeamCard ? selectedTeamCardRef : undefined}
                    className={cn(
                      "p-3 rounded-2xl border transition-all flex flex-col justify-between gap-2.5 relative shadow-lg",
                      isSelectedFromTeamCard && "ring-2 ring-amber-400/70 border-amber-400 bg-amber-950/20 shadow-amber-950/30",
                      !isSelectedFromTeamCard && isConfirmed && "bg-emerald-950/20 border-emerald-500/50 shadow-emerald-950/20",
                      !isSelectedFromTeamCard && isRejected && "bg-rose-950/20 border-rose-500/40 opacity-70",
                      !isSelectedFromTeamCard && !isConfirmed && !isRejected && "bg-zinc-900/90 border-zinc-800/90 hover:border-zinc-700"
                    )}
                  >
                    {/* Team Header: Badge, Name, Canonical Category, Code, Actions */}
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2.5 min-w-0">
                        {team.logoUrl ? (
                          <img src={team.logoUrl} alt="" className="w-8 h-8 object-contain shrink-0 drop-shadow-sm bg-white/5 p-0.5 rounded-lg border border-white/10" />
                        ) : (
                          <div className="w-8 h-8 rounded-lg bg-zinc-950 border border-zinc-800 flex items-center justify-center font-black text-xs text-amber-400 shrink-0 shadow">
                            {team.letra_equipo || 'A'}
                          </div>
                        )}

                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <h3 className="font-black text-sm text-white truncate">
                              {team.nombre_equipo} {team.letra_equipo ? `"${team.letra_equipo}"` : ''}
                            </h3>

                            {isSelectedFromTeamCard && (
                              <span className="px-2 py-0.2 rounded-full text-[10px] font-black uppercase tracking-wider bg-amber-400/20 text-amber-300 border border-amber-400/50 shrink-0">
                                Ficha seleccionada
                              </span>
                            )}

                            {/* CANONICAL CATEGORY BADGE */}
                            <span className={cn(
                              "px-2 py-0.2 rounded-full text-[10px] font-black uppercase tracking-wider border shrink-0",
                              team.isFemenino 
                                ? "bg-fuchsia-500/20 text-fuchsia-300 border-fuchsia-500/40" 
                                : "bg-sky-500/20 text-sky-300 border-sky-500/40"
                            )}>
                              {team.categoryShort || 'Sènior'}
                            </span>

                            {/* COMPETITIVE DIVISION BADGE */}
                            <span className="px-2 py-0.2 rounded-full text-[10px] font-black uppercase tracking-wider bg-blue-500/20 text-blue-300 border border-blue-500/40 flex items-center gap-1 shrink-0" title={`División: ${team.division_nombre || team.division || '1a Divisió'}`}>
                              <Layers className="w-2.5 h-2.5 text-blue-400" />
                              <span>{team.division_nombre || team.division || '1a Divisió'}</span>
                            </span>

                            {/* TERRITORIAL DIVISION BADGE */}
                            <span className="px-2 py-0.2 rounded-full text-[10px] font-black uppercase tracking-wider bg-amber-500/20 text-amber-300 border border-amber-500/40 flex items-center gap-1 shrink-0" title={`Delegación: ${terrInfo.fullLabel}`}>
                              <MapPin className="w-2.5 h-2.5 text-amber-400" />
                              <span>{terrInfo.fullLabel}</span>
                            </span>

                            {/* SOURCE BADGE */}
                            {team.isHistoricalRecovered && (
                              <span className="px-1.5 py-0.2 rounded text-[9px] font-black bg-purple-500/20 text-purple-300 border border-purple-500/40 flex items-center gap-0.5">
                                <History className="w-2.5 h-2.5" />
                                {team.historicalSeason || 'Acta Histórica'}
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-2 text-[10px] text-zinc-400 font-mono mt-0.5 flex-wrap">
                            <span>Eq #{team.codequipo}</span>
                            {displayGroupOptions[0]?.grupId && (
                              <>
                                <span>•</span>
                                <span className="text-amber-300/90">Grp #{displayGroupOptions[0].grupId}</span>
                              </>
                            )}
                            {displayGroupOptions[0]?.competicioId && (
                              <>
                                <span>•</span>
                                <span className="text-cyan-300/90">Comp #{displayGroupOptions[0].competicioId}</span>
                              </>
                            )}
                            <span>•</span>
                            <span className="text-zinc-300 font-semibold">{team.categoria_nombre}</span>
                          </div>
                          {team.kits && team.kits.length > 0 && (() => {
                            const orderedKits = normalizeAndSortFcfKits(team.kits);
                            const k0 = orderedKits[0];
                            const k1 = orderedKits[1];
                            if (!k0) return null;
                            const k0Code = k0.COD_EQUIPACION ? `#${k0.COD_EQUIPACION}` : '';
                            return (
                              <div className="flex items-center gap-2 mt-1.5 bg-black/40 px-2 py-1 rounded-lg border border-white/5 w-fit flex-wrap">
                                <div className="flex items-center gap-1" title={`${k0.NOMBRE_CAMISETA || '1ª Equipación Oficial FCF'}${k0Code ? ` (${k0Code})` : ''}`}>
                                  <span className="text-[8px] font-black text-amber-400 uppercase tracking-wider">1ª:</span>
                                  <KitIcon
                                    type="shirt"
                                    color1={normalizeHexColor(k0.COLOR_CAMISETA1 || k0.COLOR_CAMISETA, '#10B981')}
                                    color2={normalizeHexColor(k0.COLOR_CAMISETA2, '') || undefined}
                                    pattern={mapFcfKitPattern(k0)}
                                    className="w-4 h-4 shrink-0"
                                  />
                                  <KitIcon
                                    type="shorts"
                                    color1={normalizeHexColor(k0.COLOR_PANTALON1 || k0.COLOR_PANTALON, '#064E3B')}
                                    color2={normalizeHexColor(k0.COLOR_PANTALON2, '') || undefined}
                                    className="w-3.5 h-3.5 shrink-0"
                                  />
                                  <KitIcon
                                    type="socks"
                                    color1={normalizeHexColor(k0.COLOR_MEDIAS1 || k0.COLOR_MEDIAS || k0.COLOR_CAMISETA1, '#10B981')}
                                    color2={normalizeHexColor(k0.COLOR_MEDIAS2, '') || undefined}
                                    className="w-3.5 h-3.5 shrink-0"
                                  />
                                </div>
                                {k1 ? (
                                  <>
                                    <span className="text-zinc-600 text-[9px]">•</span>
                                    <div className="flex items-center gap-1" title={k1.NOMBRE_CAMISETA || '2ª Equipación Oficial FCF'}>
                                      <span className="text-[8px] font-black text-zinc-400 uppercase tracking-wider">2ª:</span>
                                      <KitIcon
                                        type="shirt"
                                        color1={normalizeHexColor(k1.COLOR_CAMISETA1 || k1.COLOR_CAMISETA, '#FFFFFF')}
                                        color2={normalizeHexColor(k1.COLOR_CAMISETA2, '') || undefined}
                                        pattern={mapFcfKitPattern(k1)}
                                        className="w-4 h-4 shrink-0"
                                      />
                                      <KitIcon
                                        type="shorts"
                                        color1={normalizeHexColor(k1.COLOR_PANTALON1 || k1.COLOR_PANTALON || k0.COLOR_CAMISETA1, '#10B981')}
                                        color2={normalizeHexColor(k1.COLOR_PANTALON2, '') || undefined}
                                        className="w-3.5 h-3.5 shrink-0"
                                      />
                                      <KitIcon
                                        type="socks"
                                        color1={normalizeHexColor(k1.COLOR_MEDIAS1 || k1.COLOR_MEDIAS || k1.COLOR_CAMISETA1, '#FFFFFF')}
                                        color2={normalizeHexColor(k1.COLOR_MEDIAS2, '') || undefined}
                                        className="w-3.5 h-3.5 shrink-0"
                                      />
                                    </div>
                                  </>
                                ) : (
                                  <span
                                    className="text-[8.5px] font-mono text-zinc-400 border-l border-white/10 pl-1.5"
                                    title={`La FCF solo tiene registrada esta equipación oficial${k0Code ? ` (${k0Code})` : ''} para el club`}
                                  >
                                    1 kit en FCF{k0Code ? ` ${k0Code}` : ''}
                                  </span>
                                )}
                              </div>
                            );
                          })()}
                        </div>
                      </div>

                      {/* Audit Confirmation Toggle */}
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleToggleStatus(team.codequipo, 'confirmed')}
                          className={cn(
                            "px-2 py-0.5 rounded-lg text-[11px] font-black transition-all flex items-center gap-1 cursor-pointer",
                            isConfirmed 
                              ? "bg-emerald-500 text-black font-black shadow-md shadow-emerald-500/30" 
                              : "bg-zinc-800 hover:bg-zinc-700 text-zinc-400 hover:text-emerald-300"
                          )}
                          title="Confirmar este equipo como correcto"
                        >
                          <Check className="w-3 h-3" />
                          <span>{isConfirmed ? "Es del Club ✓" : "Sí"}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleToggleStatus(team.codequipo, 'rejected')}
                          className={cn(
                            "px-2 py-0.5 rounded-lg text-[11px] font-black transition-all flex items-center gap-1 cursor-pointer",
                            isRejected
                              ? "bg-rose-500 text-white font-black"
                              : "bg-zinc-800 hover:bg-zinc-700 text-zinc-400 hover:text-rose-300"
                          )}
                          title="Descartar este equipo"
                        >
                          <X className="w-3 h-3" />
                          <span>{isRejected ? "No es ✗" : "No"}</span>
                        </button>
                      </div>
                    </div>

                    {/* Squad Players Chips */}
                    <div className="rounded-xl bg-zinc-950/80 border border-zinc-800/80 p-2 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 text-[11px] font-bold text-sky-400 flex-wrap">
                          <Shirt className="w-3 h-3" />
                          <span>Plantilla {filterSeason} ({team.players.length} jugadores):</span>
                          {team.isHistoricalRecovered && (
                            <span className="px-1.5 py-0.2 rounded bg-sky-500/20 text-sky-300 border border-sky-500/30 font-mono text-[9px] font-bold flex items-center gap-0.5">
                              <ShieldCheck className="w-2.5 h-2.5 text-sky-400" />
                              <span>Actas FCF</span>
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={recoveringTeamCode === team.codequipo}
                            onClick={() => handleRecoverHistoricalActas(team)}
                            className="text-[10px] text-amber-300 hover:text-amber-200 flex items-center gap-0.5 cursor-pointer bg-amber-500/10 hover:bg-amber-500/20 px-1.5 py-0.5 rounded border border-amber-500/30"
                            title="Consultar actas oficiales FCF para verificar plantilla"
                          >
                            <History className={cn("w-2.5 h-2.5", recoveringTeamCode === team.codequipo && "animate-spin")} />
                            <span>{recoveringTeamCode === team.codequipo ? "Actas..." : "Actas FCF"}</span>
                          </button>
                          {team.players.length > 0 && (
                            <button
                              type="button"
                              onClick={() => handleCopyTeamRoster(team)}
                              className="text-[10px] text-zinc-400 hover:text-white flex items-center gap-0.5 cursor-pointer"
                              title="Copiar lista de jugadores"
                            >
                              <Copy className="w-2.5 h-2.5" />
                              <span>{copiedTeamId === team.codequipo ? "¡Copiados!" : "Copiar"}</span>
                            </button>
                          )}
                        </div>
                      </div>

                      {matchingPlayers.length > 0 && (
                        <div className="p-1 rounded bg-amber-500/10 border border-amber-500/30 text-[10px] text-amber-300 font-bold flex items-center gap-1">
                          <Search className="w-2.5 h-2.5 text-amber-400" />
                          <span>Coincidencias ({matchingPlayers.length}): {matchingPlayers.map(p => p.name).join(', ')}</span>
                        </div>
                      )}

                      {team.players.length > 0 ? (
                        <div className="space-y-1.5">
                          <div className="flex flex-wrap gap-1 max-h-32 overflow-y-auto pr-1 custom-scrollbar">
                            {team.players.map((p, pIdx) => {
                              const isExcluded = Boolean(excludedPlayersMap[team.codequipo]?.[p.name]);
                              const isMatched = searchQuery.trim() && p.name.toLowerCase().includes(searchQuery.toLowerCase().trim());
                              return (
                                <span
                                  key={`p_${team.codequipo}_${pIdx}`}
                                  className={cn(
                                    "px-1.5 py-0.5 rounded border text-[10px] font-semibold flex items-center gap-1 transition-all",
                                    isExcluded 
                                      ? "bg-zinc-900/40 border-zinc-800 text-zinc-500 line-through opacity-60" 
                                      : (isMatched ? "bg-amber-500 text-black border-amber-400 font-black" : "bg-zinc-900 border-white/5 text-zinc-200")
                                  )}
                                >
                                  <span className={cn("text-[9px] font-black", isMatched ? "text-black" : "text-amber-400")}>
                                    {pIdx + 1}.
                                  </span>
                                  {p.dorsal && p.dorsal !== '0' && (
                                    <span className={cn(
                                      "px-1 py-0.2 rounded text-[8px] font-mono font-black",
                                      isMatched ? "bg-black/20 text-black" : "bg-zinc-800 text-amber-300"
                                    )}>
                                      #{p.dorsal}
                                    </span>
                                  )}
                                  <span className="uppercase font-bold">{p.name}</span>
                                  {p.position === 'Porter' && (
                                    <span className={cn(
                                      "text-[8px] font-black px-1 rounded",
                                      isMatched ? "bg-black/20 text-black" : "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                                    )}>
                                      POR
                                    </span>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => toggleExcludePlayer(team.codequipo, p.name)}
                                    className={cn(
                                      "ml-1 w-3.5 h-3.5 rounded-full flex items-center justify-center text-[9px] font-bold cursor-pointer transition-colors",
                                      isExcluded ? "bg-emerald-600 text-white hover:bg-emerald-500" : "bg-zinc-800 text-zinc-400 hover:bg-rose-600 hover:text-white"
                                    )}
                                    title={isExcluded ? "Incluir jugador en auditoría" : "Excluir jugador de auditoría"}
                                  >
                                    {isExcluded ? "+" : "×"}
                                  </button>
                                </span>
                              );
                            })}
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center justify-between py-1 text-[10px] text-amber-400/90 font-medium">
                          <div className="flex items-center gap-1.5">
                            <AlertCircle className="w-3 h-3 text-amber-400 shrink-0" />
                            <span>
                              {team.playerSource === 'pending'
                                ? `Plantilla pendiente de respuesta FCF (${filterSeason}).`
                                : `0 jugadores en actas oficiales recuperadas para ${filterSeason}.`}
                            </span>
                          </div>
                          
                          <button
                            type="button"
                            disabled={recoveringTeamCode === team.codequipo}
                            onClick={() => handleRecoverHistoricalActas(team)}
                            className="px-2 py-0.5 rounded bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 text-[10px] font-bold flex items-center gap-1 cursor-pointer transition-all"
                          >
                            <History className={cn("w-2.5 h-2.5", recoveringTeamCode === team.codequipo && "animate-spin")} />
                            <span>{recoveringTeamCode === team.codequipo ? "Recuperando..." : "Recuperar de Actas"}</span>
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Technical Staff / Cuerpo Técnico Section */}
                    {team.technicalStaff && team.technicalStaff.length > 0 && (
                      <div className="rounded-xl bg-purple-950/20 border border-purple-500/30 p-2 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1 text-[11px] font-bold text-purple-300">
                            <UserCheck className="w-3.5 h-3.5 text-purple-400" />
                            <span>Cuerpo Técnico / Staff ({team.technicalStaff.length}):</span>
                          </div>
                          <span className="text-[9px] text-purple-400 font-mono">Oficial FCF</span>
                        </div>

                        <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto pr-1 custom-scrollbar pt-0.5">
                          {team.technicalStaff.map((staff, sIdx) => {
                            const isExcluded = Boolean(excludedStaffMap[team.codequipo]?.[staff.name]);
                            const rCode = (staff.roleCode || (staff.role?.toLowerCase().includes('entrenador') ? 'E' : staff.role?.toLowerCase().includes('delegad') ? 'D' : 'CT')).toUpperCase();
                            const isCoach = rCode === 'E' || rCode === '1E';
                            const is2Coach = rCode === '2E';
                            const isDelegat = rCode === 'D' || rCode === 'DEL' || rCode === 'DS' || rCode === 'DCS';
                            const isAux = rCode === 'AUX' || rCode === 'EM';
                            const isPrep = rCode === 'PF';
                            const isMed = rCode === 'FT' || rCode === 'ME' || rCode === 'M';

                            return (
                              <span
                                key={`staff_${team.codequipo}_${sIdx}`}
                                className={cn(
                                  "px-2 py-0.5 rounded-lg border text-[10px] flex items-center gap-1.5 font-medium shadow-sm transition-all",
                                  isExcluded 
                                    ? "bg-zinc-900/40 border-zinc-800 text-zinc-500 line-through opacity-60" 
                                    : "bg-purple-900/40 border-purple-500/30 text-purple-200"
                                )}
                              >
                                <span className={cn(
                                  "px-1.5 py-0.2 rounded font-mono text-[9px] font-black border tracking-wider",
                                  isExcluded ? "bg-zinc-800 border-zinc-700 text-zinc-500" : (
                                    isCoach ? "bg-amber-500/25 text-amber-300 border-amber-500/50" :
                                    is2Coach ? "bg-sky-500/25 text-sky-300 border-sky-500/50" :
                                    isDelegat ? "bg-purple-500/30 text-purple-200 border-purple-500/50" :
                                    isAux ? "bg-teal-500/25 text-teal-300 border-teal-500/50" :
                                    isPrep ? "bg-orange-500/25 text-orange-300 border-orange-500/50" :
                                    isMed ? "bg-rose-500/25 text-rose-300 border-rose-500/50" :
                                    "bg-zinc-800 text-zinc-300 border-zinc-700"
                                  )
                                )}>
                                  [{rCode}] {staff.role || 'Cuerpo Técnico'}
                                </span>
                                <span className="font-black uppercase tracking-wide">{staff.name}</span>
                                <button
                                  type="button"
                                  onClick={() => toggleExcludeStaff(team.codequipo, staff.name)}
                                  className={cn(
                                    "ml-1 w-3.5 h-3.5 rounded-full flex items-center justify-center text-[9px] font-bold cursor-pointer transition-colors",
                                    isExcluded ? "bg-emerald-600 text-white hover:bg-emerald-500" : "bg-zinc-800 text-zinc-400 hover:bg-rose-600 hover:text-white"
                                  )}
                                  title={isExcluded ? "Incluir técnico en auditoría" : "Excluir técnico de auditoría"}
                                >
                                  {isExcluded ? "+" : "×"}
                                </button>
                              </span>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Recovered Matches Calendar Section */}
                    {(() => {
                      const isMatchFriendlyCheck = (m: FcfAuditMatchItem) => {
                        const cl = (m.competition || '').toLowerCase();
                        return Boolean(m.isFriendly || cl.includes('amisto') || cl.includes('amistós') || String(m.codGrupo) === '0');
                      };
                      const isMatchCupCheck = (m: FcfAuditMatchItem) => {
                        if (isMatchFriendlyCheck(m)) return false;
                        const cl = (m.competition || '').toLowerCase();
                        return Boolean(m.isCup || cl.includes('copa') || cl.includes('torne') || cl.includes('trofeu'));
                      };
                      const friendlyMatchesCount = teamMatches.filter(isMatchFriendlyCheck).length;
                      const cupMatchesCount = teamMatches.filter(isMatchCupCheck).length;
                      const officialMatchesCount = teamMatches.length - friendlyMatchesCount;
                      const playedMatchesCount = teamMatches.filter(m => m.homeScore !== undefined && m.awayScore !== undefined && m.homeScore !== '').length;
                      const currentMatchTypeFilter = matchTypeFilterMap[team.codequipo] || 'all';
                      const visibleMatches = teamMatches.filter(m => {
                        if (currentMatchTypeFilter === 'friendly') return isMatchFriendlyCheck(m);
                        if (currentMatchTypeFilter === 'official') return !isMatchFriendlyCheck(m);
                        return true;
                      });

                      return (
                    <div className="rounded-xl bg-zinc-950/80 border border-zinc-800/80 p-2 space-y-1.5">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-1.5 text-[11px] font-bold text-cyan-400 flex-wrap">
                          <Calendar className="w-3 h-3 text-cyan-400 shrink-0" />
                          <span>Partidos FCF ({teamMatches.length}):</span>
                          <span className="px-1.5 py-0.2 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 font-mono text-[9px]">
                            {officialMatchesCount} Oficiales{cupMatchesCount > 0 ? ` (${cupMatchesCount} copa)` : ''}
                          </span>
                          <span className={cn(
                            "px-1.5 py-0.2 rounded font-mono text-[9px] border",
                            friendlyMatchesCount > 0
                              ? "bg-purple-500/20 text-purple-300 border-purple-500/40"
                              : "bg-zinc-900 text-zinc-500 border-zinc-800"
                          )}>
                            {friendlyMatchesCount} Amistosos
                          </span>
                          <span className="text-[9px] text-zinc-400 font-mono">
                            {playedMatchesCount} jug.
                          </span>
                        </div>

                        {teamMatches.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setExpandedMatchesTeamId(isMatchesExpanded ? null : team.codequipo)}
                            className="text-[10px] font-bold text-cyan-400 hover:text-cyan-300 bg-cyan-950/50 hover:bg-cyan-900/50 px-2 py-0.5 rounded border border-cyan-500/30 flex items-center gap-1 cursor-pointer transition-all"
                          >
                            <span>{isMatchesExpanded ? "Ocultar partidos ▲" : `Ver partidos (${teamMatches.length}) ▼`}</span>
                          </button>
                        )}
                      </div>

                      {teamMatches.length > 0 ? (
                        isMatchesExpanded ? (
                          <div className="space-y-1.5 pt-0.5">
                            <div className="flex items-center gap-1 flex-wrap">
                              {([
                                { key: 'all', label: `Todos (${teamMatches.length})` },
                                { key: 'official', label: `Oficiales (${officialMatchesCount})` },
                                { key: 'friendly', label: `Amistosos (${friendlyMatchesCount})` }
                              ] as const).map(opt => (
                                <button
                                  key={opt.key}
                                  type="button"
                                  onClick={() => setMatchTypeFilterMap(prev => ({ ...prev, [team.codequipo]: opt.key }))}
                                  className={cn(
                                    "px-2 py-0.5 rounded text-[9px] font-bold border transition-all cursor-pointer",
                                    currentMatchTypeFilter === opt.key
                                      ? (opt.key === 'friendly'
                                          ? "bg-purple-500/30 text-purple-200 border-purple-400/60"
                                          : "bg-cyan-500/25 text-cyan-200 border-cyan-400/60")
                                      : "bg-zinc-900 text-zinc-400 border-zinc-800 hover:text-zinc-200"
                                  )}
                                >
                                  {opt.label}
                                </button>
                              ))}
                            </div>
                          <div className="space-y-1.5 max-h-64 overflow-y-auto pr-1 custom-scrollbar pt-0.5">
                            {visibleMatches.length === 0 ? (
                              <p className="text-[10px] text-zinc-500 italic py-2 text-center">
                                No hay partidos de tipo &quot;{currentMatchTypeFilter === 'friendly' ? 'Amistoso' : 'Oficial'}&quot; para este equipo en {filterSeason}.
                              </p>
                            ) : visibleMatches.map((m, mIdx) => {
                              const isPlayed = m.homeScore !== undefined && m.awayScore !== undefined && m.homeScore !== '' && m.awayScore !== '';
                              const isPostponed = m.status === 'POSTPONED';
                              const isMyHome = m.isHome;
                              const isFriendly = isMatchFriendlyCheck(m);
                              const isCup = isMatchCupCheck(m);
                              const resolvedHomeShield = m.homeShield || formatFcfShieldUrl(m.homeTeam || '');
                              const resolvedAwayShield = m.awayShield || formatFcfShieldUrl(m.awayTeam || '');
                              const matchKey = `m_${team.codequipo}_${mIdx}_${m.codActa || m.jornada}`;
                              const isMetaExpanded = Boolean(expandedMatchMeta[matchKey]);
                              const badgeLabel = isFriendly
                                ? (m.competition && !/^amistoso oficial/i.test(m.competition.trim()) ? `⚽ ${m.competition}` : '⚽ Amistoso Oficial')
                                : isCup
                                ? `🏆 ${m.competition || 'Copa / Torneig'}`
                                : (m.jornada && m.jornada !== '0' ? `Jornada ${m.jornada}` : 'Partido Oficial');

                              return (
                                <div 
                                  key={matchKey}
                                  className="p-1.5 rounded-lg bg-zinc-900 border border-zinc-800/70 text-[10px] flex flex-col gap-1"
                                >
                                  <div className="flex items-center justify-between gap-1 text-zinc-400 font-mono text-[9px]">
                                    <div className="flex items-center gap-1.5 min-w-0">
                                      <span className={cn(
                                        "font-bold px-1.5 py-0.2 rounded truncate max-w-[180px]",
                                        isFriendly ? "bg-purple-500/20 text-purple-300 border border-purple-500/30" :
                                        isCup ? "bg-amber-500/20 text-amber-300 border border-amber-500/30" :
                                        "text-amber-400"
                                      )}>
                                        {badgeLabel}
                                      </span>
                                      {m.date && (
                                        <span className="flex items-center gap-0.5 text-zinc-400 shrink-0">
                                          <Clock className="w-2.5 h-2.5 text-zinc-500" />
                                          {m.date} {m.time ? `· ${m.time}` : ''}
                                        </span>
                                      )}
                                    </div>

                                    <button
                                      type="button"
                                      onClick={() => toggleMatchMeta(matchKey)}
                                      className={cn(
                                        "px-1.5 py-0.2 rounded text-[8px] font-mono flex items-center gap-0.5 border cursor-pointer transition-all",
                                        isMetaExpanded 
                                          ? "bg-amber-500/20 text-amber-300 border-amber-500/40 font-bold" 
                                          : "bg-zinc-800 hover:bg-zinc-700 text-zinc-400 border-zinc-700"
                                      )}
                                      title="Ver identificadores FCF y acta oficial"
                                    >
                                      <Info className="w-2.5 h-2.5" />
                                      <span>FCF IDs {isMetaExpanded ? '▲' : '▼'}</span>
                                    </button>
                                  </div>

                                  <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
                                    <div className={cn("flex items-center gap-1.5 min-w-0", isMyHome ? "text-amber-300 font-black" : "text-zinc-200")}>
                                      {resolvedHomeShield ? (
                                        <img src={resolvedHomeShield} alt="" className="w-4 h-4 object-contain shrink-0 bg-white/5 rounded-sm p-0.5" />
                                      ) : (
                                        <ShieldCheck className="w-4 h-4 text-zinc-600 shrink-0" />
                                      )}
                                      <span className="truncate">{m.homeTeam || 'Local'}</span>
                                    </div>
                                    
                                    <div className={cn(
                                      "px-1.5 py-0.2 rounded border text-center font-mono font-black text-[11px] shrink-0 min-w-[42px] shadow-inner",
                                      isPlayed ? "bg-emerald-950/80 border-emerald-500/50 text-emerald-300" :
                                      isPostponed ? "bg-rose-950/70 border-rose-500/40 text-rose-300 text-[9px]" :
                                      "bg-black border-zinc-800 text-zinc-400"
                                    )}>
                                      {isPlayed ? `${m.homeScore} - ${m.awayScore}` : (isPostponed ? 'Aplaz.' : 'vs')}
                                    </div>

                                    <div className={cn("flex items-center justify-end gap-1.5 min-w-0", !isMyHome ? "text-amber-300 font-black" : "text-zinc-200")}>
                                      <span className="truncate text-right">{m.awayTeam || 'Visitant'}</span>
                                      {resolvedAwayShield ? (
                                        <img src={resolvedAwayShield} alt="" className="w-4 h-4 object-contain shrink-0 bg-white/5 rounded-sm p-0.5" />
                                      ) : (
                                        <ShieldCheck className="w-4 h-4 text-zinc-600 shrink-0" />
                                      )}
                                    </div>
                                  </div>

                                  {m.venue && (
                                    <div className="flex items-center gap-1 text-[9px] text-zinc-500 truncate">
                                      <MapPin className="w-2.5 h-2.5 shrink-0 text-zinc-600" />
                                      <span className="truncate">{m.venue}</span>
                                    </div>
                                  )}

                                  {isMetaExpanded && (
                                    <div className="mt-1 pt-1.5 border-t border-zinc-800/80 bg-zinc-950/70 p-1.5 rounded space-y-1 text-[9px] font-mono text-zinc-400">
                                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1">
                                        <div><span className="text-zinc-500">ID Acta:</span> <span className="text-amber-300 font-bold">{m.codActa || 'N/A'}</span></div>
                                        <div><span className="text-zinc-500">ID Local:</span> <span className="text-zinc-200">{m.codEquipoCasa || '0'}</span></div>
                                        <div><span className="text-zinc-500">ID Visit:</span> <span className="text-zinc-200">{m.codEquipoFuera || '0'}</span></div>
                                        <div><span className="text-zinc-500">ID Grupo:</span> <span className="text-zinc-200">{m.codGrupo || '0'}</span></div>
                                      </div>
                                      <div className="flex items-center justify-between gap-2 flex-wrap pt-0.5">
                                        <span className="truncate text-[8.5px] text-zinc-400">
                                          Competición: <span className="text-zinc-300">{m.competition || 'Oficial FCF'}</span> {m.codCompeticion ? `(#${m.codCompeticion})` : ''}
                                        </span>
                                        {m.codActa && m.codActa !== '0' && (
                                          <a 
                                            href={m.officialActaUrl || (m.matchUrl ? `https://www.fcf.cat/ca${String(m.matchUrl).startsWith('/') ? '' : '/'}${m.matchUrl}` : `https://www.fcf.cat/ca/competicio/acta/${encodeURIComponent(m.codActa)}`)}
                                            target="_blank" 
                                            rel="noopener noreferrer"
                                            className="text-cyan-400 hover:text-cyan-300 hover:underline flex items-center gap-0.5 shrink-0 font-sans font-bold"
                                          >
                                            <span>Abrir acta en fcf.cat ↗</span>
                                          </a>
                                        )}
                                      </div>
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                          </div>
                        ) : (
                          <div className="flex items-center justify-between text-[10px] text-zinc-400 py-0.5 px-1 bg-zinc-900/40 rounded">
                            <span className="truncate">
                              {officialMatchesCount} oficiales · {friendlyMatchesCount} amistosos{cupMatchesCount > 0 ? ` · ${cupMatchesCount} copa` : ''} · {playedMatchesCount} jugados
                            </span>
                            <span className="text-emerald-400 font-bold text-[9px] shrink-0 ml-1">
                              Actas y escudos listos
                            </span>
                          </div>
                        )
                      ) : (
                        <p className="text-[10px] text-zinc-500 italic">
                          Calendario de partidos pendiente de publicación federativa para la temporada {filterSeason}.
                        </p>
                      )}
                    </div>
                      );
                    })()}

                          {/* Official League & Sync Actions */}
                    <div className="rounded-xl bg-amber-500/10 border border-amber-500/30 p-2 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1 text-[11px] font-black text-amber-300">
                          <Trophy className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                          <span>Liga Oficial FCF:</span>
                        </div>
                        <span className="text-[9px] font-mono font-bold text-amber-300 bg-amber-500/20 px-1.5 py-0.2 rounded-full border border-amber-500/30">
                          {displayGroupOptions.length} Ligas
                        </span>
                      </div>

                      {displayGroupOptions.length > 0 ? (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <div className="relative col-span-1 sm:col-span-2">
                            <select
                              value={currentSelectedGrupId}
                              onChange={(e) => setSelectedGroupMap(prev => ({ ...prev, [team.codequipo]: e.target.value }))}
                              className="w-full bg-zinc-950 border border-amber-500/50 hover:border-amber-400 text-amber-300 font-bold text-[11px] rounded-lg pl-2.5 pr-7 py-1.5 outline-none cursor-pointer truncate appearance-none shadow"
                            >
                              {displayGroupOptions.map((grp) => (
                                <option key={grp.grupId} value={grp.grupId} className="bg-zinc-900 text-white">
                                  📍 {terrInfo.fullLabel} • {grp.compName} - {grp.groupName} (Grp #{grp.grupId}{grp.competicioId ? ` · Comp #${grp.competicioId}` : ''})
                                </option>
                              ))}
                            </select>
                            <ChevronDown className="w-3.5 h-3.5 text-amber-400 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                          </div>

                          <div className="flex items-center gap-1.5">
                            {onSyncGroupToCompetition && (
                              <button
                                type="button"
                                disabled={syncingTeamCode === team.codequipo}
                                onClick={async () => {
                                  const chosen = displayGroupOptions.find(g => g.grupId === currentSelectedGrupId) || displayGroupOptions[0];
                                  const activePlayers = (team.players || []).filter(p => !excludedPlayersMap[team.codequipo]?.[p.name]);
                                  const activeStaff = (team.technicalStaff || []).filter(s => !excludedStaffMap[team.codequipo]?.[s.name]);
                                  setSyncingTeamCode(team.codequipo);
                                  try {
                                    await onSyncGroupToCompetition(
                                      {
                                        competicioId: chosen.competicioId,
                                        grupId: chosen.grupId,
                                        compName: chosen.compName,
                                        groupName: chosen.groupName,
                                        seasonId: chosen.seasonCode,
                                        seasonYear: chosen.seasonYear || (filterSeason !== 'all' ? filterSeason : '2026-2027')
                                      },
                                      {
                                        codequipo: team.codequipo,
                                        clubId: clubInfo?.CODCLUB || clubId || '15788',
                                        name: team.nombre_equipo,
                                        category: toCanonicalTeamCategory(team.category || team.categoryShort || team.categoria_nombre || chosen.compName || chosen.groupName || ''),
                                        division: team.division || team.division_nombre || extractCompetitiveDivision(team.categoria_nombre || chosen.compName),
                                        letter: team.letra_equipo || (team as any).letter,
                                        isFemenino: Boolean(team.isFemenino),
                                        players: activePlayers,
                                        technicalStaff: activeStaff,
                                        matches: team.matches,
                                        kits: (team.kits && team.kits.length > 0) ? team.kits : clubKits,
                                      }
                                    );
                                  } finally {
                                    setSyncingTeamCode(null);
                                  }
                                }}
                                className="flex-1 px-2 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-black font-black text-[11px] flex items-center justify-center gap-1 shadow-md transition-all active:scale-95"
                              >
                                {syncingTeamCode === team.codequipo ? <RefreshCw className="w-3 h-3 animate-spin" /> : <Trophy className="w-3 h-3 fill-black" />}
                                <span>Sinc. Liga</span>
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() => handleOpenHistoricalComparison(team)}
                              className="flex-1 px-2 py-1.5 rounded-lg bg-purple-900/60 hover:bg-purple-800 text-purple-200 border border-purple-500/40 font-bold text-[11px] flex items-center justify-center gap-1 shadow transition-all"
                            >
                              <History className="w-3 h-3" />
                              <span>Comparar</span>
                            </button>
                            
                            {onSelectGroup && (
                              <button
                                type="button"
                                onClick={() => {
                                  const chosen = displayGroupOptions.find(g => g.grupId === currentSelectedGrupId) || displayGroupOptions[0];
                                  const activePlayers = (team.players || []).filter(p => !excludedPlayersMap[team.codequipo]?.[p.name]);
                                  onSelectGroup(chosen.competicioId, chosen.grupId, chosen.discCode, chosen.seasonCode, {
                                    codequipo: team.codequipo,
                                    clubId: clubInfo?.CODCLUB || clubId || '15788',
                                    name: team.nombre_equipo,
                                    category: toCanonicalTeamCategory(team.category || team.categoryShort || chosen.compName || chosen.groupName || ''),
                                    letter: team.letra_equipo || (team as any).letter,
                                    players: activePlayers
                                  });
                                }}
                                className="flex-1 px-2 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-amber-300 font-bold text-[11px] flex items-center justify-center gap-1 shadow transition-all"
                              >
                                <Sparkles className="w-3 h-3" />
                                <span>Ver Plant.</span>
                              </button>
                            )}
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <p className="text-[10px] text-zinc-400 italic">Competición en proceso de asignación.</p>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleOpenHistoricalComparison(team)}
                              className="px-2 py-1 rounded-lg bg-purple-900/60 hover:bg-purple-800 text-purple-200 border border-purple-500/40 font-bold text-[10px] flex items-center gap-1 shadow transition-all cursor-pointer"
                            >
                              <History className="w-3 h-3" />
                              <span>Comparar</span>
                            </button>
                            {onImportOfficialMatches && teamMatches.length > 0 && (
                            <button
                              type="button"
                              disabled={syncingTeamCode === team.codequipo}
                              onClick={async () => {
                                setSyncingTeamCode(team.codequipo);
                                try {
                                  const teamSeason = filterSeason !== 'all' ? filterSeason : (team.seasonYear || '2026-2027');
                                  await onImportOfficialMatches(teamMatches.map(m => ({
                                    ...m,
                                    season: teamSeason,
                                    seasonYear: teamSeason,
                                    homeShield: m.homeShield || formatFcfShieldUrl(m.homeTeam || ''),
                                    awayShield: m.awayShield || formatFcfShieldUrl(m.awayTeam || ''),
                                    auditTeam: team,
                                    teamCode: team.codequipo,
                                    teamName: team.nombre_equipo,
                                    teamCategory: team.category,
                                    teamDivision: team.division,
                                    teamLetter: team.letra_equipo
                                  })));
                                  setAuditNotification({
                                    type: 'success',
                                    message: `Importados ${teamMatches.length} partidos oficiales de ${team.categoryShort || team.nombre_equipo}.`
                                  });
                                } finally {
                                  setSyncingTeamCode(null);
                                }
                              }}
                              className="px-2 py-1 rounded-lg bg-purple-500/20 hover:bg-purple-500/30 text-purple-200 border border-purple-500/40 font-bold text-[10px] flex items-center gap-1 cursor-pointer shrink-0 transition-all"
                            >
                              {syncingTeamCode === team.codequipo ? <RefreshCw className="w-3 h-3 animate-spin" /> : <Calendar className="w-3 h-3" />}
                              <span>Sinc. Partidos ({teamMatches.length})</span>
                            </button>
                          )}
                          </div>
                        </div>
                      )}
                    </div>

                  </div>
                );
              })}
            </div>
          ) : (
            <div className="py-16 text-center space-y-3 bg-zinc-900/50 rounded-2xl border border-zinc-800 p-6">
              <AlertCircle className="w-10 h-10 text-amber-400 mx-auto" />
              <h3 className="text-base font-bold text-white">No se encontraron equipos para los filtros seleccionados</h3>
              <p className="text-xs text-zinc-400 max-w-md mx-auto">
                No hay equipos que coincidan con la categoría "{filterCategory}", la liga "{filterGroup}" o la búsqueda actual.
              </p>
              <button
                type="button"
                onClick={handleResetFilters}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500 text-black font-black text-xs cursor-pointer shadow hover:bg-amber-400"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Restablecer Filtros</span>
              </button>
            </div>
          )}
        </div>

        {/* HISTORICAL ACTAS COMPARISON & AGE PROGRESSION MODAL */}
        {comparingTeam && (
          <div className="fixed inset-0 z-[1000] bg-black/85 backdrop-blur-md flex items-center justify-center p-2 sm:p-4 animate-fadeIn">
            <div className="bg-zinc-950 border border-purple-500/50 w-full max-w-4xl max-h-[90vh] rounded-2xl flex flex-col overflow-hidden shadow-2xl">
              
              {/* Modal Header */}
              <div className="p-3.5 bg-zinc-900 border-b border-zinc-800 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div className="p-2 rounded-xl bg-purple-500/20 text-purple-300 border border-purple-500/30">
                    <History className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-black text-sm sm:text-base text-white">
                      Comparativa de Actas Históricas: {comparingTeam.nombre_equipo}
                    </h3>
                    <p className="text-xs text-zinc-400">
                      Categoría: <strong className="text-amber-300">{comparingTeam.categoryShort}</strong> ({filterSeason}) • Actas registradas por temporada oficial FCF
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    if (historyCompAbortRef.current) {
                      historyCompAbortRef.current.abort();
                    }
                    setComparingTeam(null);
                  }}
                  className="p-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-400 hover:text-white cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Modal Body */}
              <div className="flex-1 overflow-y-auto p-4 space-y-4 custom-scrollbar">
                {loadingHistoryComp ? (
                  <div className="py-16 text-center space-y-3">
                    <RefreshCw className="w-8 h-8 text-purple-400 animate-spin mx-auto" />
                    <p className="text-sm font-bold text-zinc-300">Consultando actas históricas en servidores FCF y calculando progresión de edad...</p>
                  </div>
                ) : comparingHistoryData && Object.keys(comparingHistoryData.bySeason).length > 0 ? (
                  <div className="space-y-4">
                    {Object.entries(comparingHistoryData.bySeason).map(([seasonKey, rawSeasonPlayers]) => {
                      const { players: histPlayers, technicalStaff: histExtractedStaff } = separatePlayersAndTechnicalStaff(rawSeasonPlayers);
                      const rawApiStaff = (comparingHistoryData as any)?.bySeasonStaff?.[seasonKey] || [];
                      const staffMap = new Map<string, FcfAuditStaffItem>();
                      [...rawApiStaff, ...histExtractedStaff].forEach((s: any) => {
                        const k = (s.name || '').toLowerCase().trim();
                        if (k && !staffMap.has(k)) {
                          staffMap.set(k, {
                            id: s.id,
                            name: s.name,
                            role: s.role || 'Cuerpo Técnico',
                            license: s.license || '',
                            matchesPlayed: s.matchesPlayed || 1
                          });
                        }
                      });
                      const unifiedSeasonStaff = Array.from(staffMap.values());

                      return (
                        <div key={seasonKey} className="p-3 rounded-xl bg-zinc-900/90 border border-zinc-800 space-y-2">
                          <div className="flex items-center justify-between border-b border-zinc-800 pb-1.5 flex-wrap gap-2">
                            <div className="flex items-center gap-2 flex-wrap">
                              <Calendar className="w-4 h-4 text-purple-400" />
                              <span className="font-black text-sm text-white">Temporada {seasonKey}</span>
                              <span className="text-xs text-sky-400 font-mono font-bold">({histPlayers.length} jugadores en actas)</span>
                              {unifiedSeasonStaff.length > 0 && (
                                <span className="text-xs text-purple-300 font-mono font-bold">• ({unifiedSeasonStaff.length} cuerpo técnico)</span>
                              )}
                            </div>

                            {(histPlayers.length > 0 || unifiedSeasonStaff.length > 0) && (
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <button
                                  type="button"
                                  onClick={() => {
                                    const formatted = histPlayers.map((p: any) => ({
                                      name: p.name,
                                      dorsal: p.dorsal ? String(p.dorsal) : '',
                                      position: p.isGoalkeeper ? 'Porter' : 'Jugador',
                                      matchesPlayed: p.matchesPlayed || 1,
                                      sourceSeason: seasonKey,
                                      isGoalkeeper: p.isGoalkeeper
                                    }));
                                    setTeams(prev => prev.map(t => t.codequipo === comparingTeam.codequipo ? { 
                                      ...t, 
                                      players: formatted, 
                                      technicalStaff: unifiedSeasonStaff,
                                      isHistoricalRecovered: true, 
                                      historicalSeason: seasonKey 
                                    } : t));
                                    if (onAssignStaffToTeam && unifiedSeasonStaff.length > 0) {
                                      unifiedSeasonStaff.forEach(s => onAssignStaffToTeam(s, comparingTeam));
                                    }
                                    setComparingTeam(null);
                                    setAuditNotification({
                                      type: 'success',
                                      message: `¡Plantilla y cuerpo técnico de la temporada ${seasonKey} asignados a ${comparingTeam.nombre_equipo}!`
                                    });
                                  }}
                                  className="px-2.5 py-1 rounded bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold flex items-center gap-1 cursor-pointer transition-all"
                                >
                                  <UserPlus className="w-3.5 h-3.5" />
                                  <span>Usar esta plantilla para {filterSeason}</span>
                                </button>

                                {onSyncGroupToCompetition && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const formatted = histPlayers.map((p: any) => ({
                                        name: p.name,
                                        dorsal: p.dorsal ? String(p.dorsal) : '',
                                        position: p.isGoalkeeper ? 'Porter' : 'Jugador',
                                        matchesPlayed: p.matchesPlayed || 1,
                                        sourceSeason: seasonKey,
                                        isGoalkeeper: p.isGoalkeeper
                                      }));
                                      
                                      const displayGroupOptions = (comparingTeam.realGroups || []).map(rg => ({
                                        grupId: rg.grupId,
                                        groupName: rg.groupName,
                                        compName: rg.compName,
                                        competicioId: rg.competicioId || '',
                                        seasonYear: filterSeason !== 'all' ? filterSeason : (rg.seasonYear || '2026-2027'),
                                        seasonCode: seasonYearToFcfTemporadaId(filterSeason !== 'all' ? filterSeason : (rg.seasonYear || '2026-2027'))
                                      }));

                                      const chosen = displayGroupOptions[0] || {
                                        competicioId: comparingTeam.matchedCompeticioId || '',
                                        grupId: comparingTeam.matchedGrupId || '',
                                        compName: comparingTeam.categoria_nombre || 'Liga',
                                        groupName: comparingTeam.matchedGroupName || 'Grup Únic',
                                        seasonYear: filterSeason !== 'all' ? filterSeason : '2026-2027',
                                        seasonCode: seasonYearToFcfTemporadaId(filterSeason !== 'all' ? filterSeason : '2026-2027')
                                      };

                                      onSyncGroupToCompetition(
                                        {
                                          competicioId: chosen.competicioId,
                                          grupId: chosen.grupId,
                                          compName: chosen.compName,
                                          groupName: chosen.groupName,
                                          seasonId: chosen.seasonCode,
                                          seasonYear: chosen.seasonYear || (filterSeason !== 'all' ? filterSeason : '2026-2027')
                                        },
                                        {
                                          codequipo: comparingTeam.codequipo,
                                          clubId: clubInfo?.CODCLUB || clubId || '15788',
                                          name: comparingTeam.nombre_equipo,
                                          category: (() => {
                                            const chosenCat = toCanonicalTeamCategory(chosen.compName || chosen.groupName || '');
                                            return chosenCat !== 'Senior' ? chosenCat : toCanonicalTeamCategory(comparingTeam.category || comparingTeam.categoryShort || comparingTeam.categoria_nombre || comparingTeam.nombre_equipo);
                                          })(),
                                          division: comparingTeam.division || comparingTeam.division_nombre || extractCompetitiveDivision(comparingTeam.categoria_nombre || chosen.compName),
                                          letter: comparingTeam.letra_equipo || comparingTeam.letter || (comparingTeam.nombre_equipo?.match(/(?:^|\s|["'])([A-F])(?:["']|$)/i)?.[1]?.toUpperCase()) || undefined,
                                          isFemenino: comparingTeam.isFemenino,
                                          players: formatted,
                                          technicalTeam: unifiedSeasonStaff.map(s => ({
                                            id: s.id || ('staff_' + Math.random().toString(36).substr(2, 9)),
                                            name: s.name,
                                            role: s.role || 'Cuerpo Técnico',
                                            photoUrl: (s as any).photoUrl || ''
                                          })),
                                          matches: comparingTeam.matches,
                                          kits: (comparingTeam.kits && comparingTeam.kits.length > 0) ? comparingTeam.kits : clubKits,
                                        }
                                      );
                                      setComparingTeam(null);
                                    }}
                                    className="px-2.5 py-1 rounded bg-emerald-500 hover:bg-emerald-400 text-black text-xs font-black flex items-center gap-1 cursor-pointer transition-all shadow"
                                    title="Importar esta plantilla histórica directamente a Competiciones"
                                  >
                                    <Trophy className="w-3.5 h-3.5 fill-black shrink-0" />
                                    <span>Sincronizar a Competiciones</span>
                                  </button>
                                )}
                              </div>
                            )}
                          </div>

                          {/* Players List */}
                          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2 pt-1">
                            {histPlayers.map((p: any, pIdx: number) => {
                              const progression = calculateAgeCategoryProgression(
                                comparingTeam.categoryShort || comparingTeam.categoria_nombre,
                                seasonKey,
                                filterSeason
                              );
                              const isAlreadyInCurrent = comparingTeam.players.some(cp => generatePlayerDeduplicationKey(cp.name) === generatePlayerDeduplicationKey(p.name));

                              return (
                                <div 
                                  key={`hist_${seasonKey}_${pIdx}`}
                                  className={cn(
                                    "p-2 rounded-lg border text-xs flex flex-col justify-between gap-1",
                                    isAlreadyInCurrent ? "bg-emerald-950/20 border-emerald-500/40 text-emerald-200" : "bg-zinc-950 border-zinc-800 text-zinc-200"
                                  )}
                                >
                                  <div className="flex items-start justify-between gap-1">
                                    <span className="font-black uppercase truncate">{p.name}</span>
                                    {p.dorsal && (
                                      <span className="px-1 py-0.2 rounded bg-zinc-800 font-mono text-[9px] text-amber-300 font-bold shrink-0">
                                        #{p.dorsal}
                                      </span>
                                    )}
                                  </div>

                                  <div className="flex items-center gap-1 flex-wrap text-[10px]">
                                    {p.isGoalkeeper && (
                                      <span className="px-1 rounded bg-emerald-500/20 text-emerald-300 font-bold">
                                        Porter
                                      </span>
                                    )}
                                    <span className="text-zinc-400">
                                      {p.matchesPlayed || 1} part. en {seasonKey}
                                    </span>
                                  </div>

                                  {/* Season Tag */}
                                  <div className="mt-1 pt-1 border-t border-white/5 flex items-center justify-between gap-1">
                                    <span className="text-[9px] font-bold text-sky-300 flex items-center gap-0.5">
                                      <ShieldCheck className="w-3 h-3 text-sky-400" />
                                      <span>Acta {seasonKey}</span>
                                    </span>

                                    {isAlreadyInCurrent ? (
                                      <span className="text-[9px] font-black text-emerald-400">En plantilla ✓</span>
                                    ) : (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setTeams(prev => prev.map(t => {
                                            if (t.codequipo === comparingTeam.codequipo) {
                                              return {
                                                ...t,
                                                players: [...t.players, {
                                                  name: p.name,
                                                  dorsal: p.dorsal ? String(p.dorsal) : '',
                                                  position: p.isGoalkeeper ? 'Porter' : 'Jugador',
                                                  matchesPlayed: p.matchesPlayed || 1,
                                                  sourceSeason: seasonKey,
                                                  isGoalkeeper: p.isGoalkeeper
                                                }]
                                              };
                                            }
                                            return t;
                                          }));
                                          setAuditNotification({
                                            type: 'success',
                                            message: `¡${p.name} añadido a la plantilla de ${comparingTeam.nombre_equipo}!`
                                          });
                                        }}
                                        className="text-[9px] font-bold text-purple-300 hover:text-white px-1.5 py-0.5 rounded bg-purple-900/40 hover:bg-purple-800 border border-purple-500/30 cursor-pointer"
                                      >
                                        + Añadir Jugador
                                      </button>
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>

                          {/* Technical Staff Section in Historical Comparison */}
                          {unifiedSeasonStaff.length > 0 && (
                            <div className="mt-2 pt-2 border-t border-purple-500/20 space-y-1.5">
                              <div className="flex items-center gap-1.5 text-xs font-bold text-purple-300">
                                <UserCheck className="w-3.5 h-3.5 text-purple-400" />
                                <span>Cuerpo Técnico / Staff ({unifiedSeasonStaff.length}) en Temporada {seasonKey}:</span>
                              </div>
                              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                                {unifiedSeasonStaff.map((staff, sIdx) => {
                                  const isAlreadyStaff = comparingTeam.technicalStaff?.some(cs => generatePlayerDeduplicationKey(cs.name) === generatePlayerDeduplicationKey(staff.name));
                                  return (
                                    <div
                                      key={`hist_staff_${seasonKey}_${sIdx}`}
                                      className="p-2 rounded-lg border border-purple-500/30 bg-purple-950/20 text-xs flex flex-col justify-between gap-1 shadow-sm"
                                    >
                                      <div className="flex items-start justify-between gap-1">
                                        <span className="font-black uppercase text-purple-200 truncate">{staff.name}</span>
                                        <span className="px-1.5 py-0.2 rounded bg-purple-500/25 border border-purple-500/30 text-purple-200 font-mono text-[9px] font-bold shrink-0">
                                          {staff.role || 'Cuerpo Técnico'}
                                        </span>
                                      </div>
                                      <div className="mt-1 pt-1 border-t border-purple-500/20 flex items-center justify-between gap-1">
                                        <span className="text-[9px] text-purple-400 font-bold">Acta {seasonKey}</span>
                                        {isAlreadyStaff ? (
                                          <span className="text-[9px] font-black text-purple-300">En staff ✓</span>
                                        ) : (
                                          <button
                                            type="button"
                                            onClick={() => {
                                              setTeams(prev => prev.map(t => {
                                                if (t.codequipo === comparingTeam.codequipo) {
                                                  const currentStaff = t.technicalStaff || [];
                                                  return {
                                                    ...t,
                                                    technicalStaff: [...currentStaff, staff]
                                                  };
                                                }
                                                return t;
                                              }));
                                              if (onAssignStaffToTeam) {
                                                onAssignStaffToTeam(staff, comparingTeam);
                                              }
                                              setAuditNotification({
                                                type: 'success',
                                                message: `¡${staff.name} (${staff.role || 'Cuerpo Técnico'}) añadido al staff de ${comparingTeam.nombre_equipo}!`
                                              });
                                            }}
                                            className="text-[9px] font-bold text-purple-200 hover:text-white px-2 py-0.5 rounded bg-purple-800 hover:bg-purple-700 border border-purple-400/40 cursor-pointer"
                                          >
                                            + Añadir al Staff
                                          </button>
                                        )}
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="py-12 text-center space-y-2">
                    <Info className="w-8 h-8 text-zinc-500 mx-auto" />
                    <p className="text-sm font-bold text-zinc-300">No se encontraron actas históricas con jugadores para este equipo.</p>
                  </div>
                )}
              </div>

              {/* Modal Footer */}
              <div className="p-3 bg-zinc-900 border-t border-zinc-800 flex items-center justify-between">
                <span className="text-xs text-zinc-400">
                  Las actas históricas reflejan jugadores que disputaron partidos oficiales con ficha federativa.
                </span>
                <button
                  type="button"
                  onClick={() => setComparingTeam(null)}
                  className="px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-white font-bold text-xs cursor-pointer"
                >
                  Cerrar
                </button>
              </div>

            </div>
          </div>
        )}

        {/* FOOTER - Fixed at bottom */}
        <div className="px-3 py-2 bg-zinc-900 border-t border-zinc-800 flex items-center justify-between shrink-0 shadow-2xl z-10 sm:hidden">
          <p className="text-[10px] text-zinc-500 font-medium max-w-[50%]">
            Auditoría FCF Club
          </p>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-black text-[10px] shadow-lg flex items-center gap-2 border border-rose-400/50 transition-all active:scale-95 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
            CERRAR AUDITORÍA
          </button>
        </div>

      </div>
    </div>
  );
};
