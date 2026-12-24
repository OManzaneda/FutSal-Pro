import React, { useState, useEffect, useMemo } from 'react';
import { Match, Team, getTeamDisplayName, MatchEvent } from '../types';
import { 
  Trophy, 
  Award, 
  AlertTriangle, 
  Calendar, 
  Clock, 
  MapPin, 
  X, 
  FileText, 
  Printer, 
  Check, 
  Copy, 
  Download, 
  Loader2, 
  Shield, 
  UserCheck, 
  Users, 
  AlertCircle,
  ExternalLink,
  Sparkles,
  ArrowRightLeft,
  User,
  RefreshCw,
  Link2
} from 'lucide-react';
import { cn } from '../lib/utils';
import { formatFcfShieldUrl } from '../lib/fcfLookup';
import { fetchFcfActaRobust } from '../lib/fcfActaFetch';

interface FcfMatchReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  match: Match | null;
  competition?: any;
  competitionName?: string;
  teams: Team[];
  players?: any[];
  onUpdateMatch?: (updatedMatch: Match) => Promise<void> | void;
}

const isTruthyActaFlag = (v: any): boolean =>
  v === 1 || v === '1' || v === true || String(v || '').toLowerCase() === 'true';

const isStarterActaPlayer = (p: any): boolean =>
  Boolean(p && (isTruthyActaFlag(p.titular) || isTruthyActaFlag(p.isStarter) || isTruthyActaFlag(p.starter) || isTruthyActaFlag(p.es_titular)));

const isCaptainActaPlayer = (p: any): boolean =>
  Boolean(p && (isTruthyActaFlag(p.capitan) || isTruthyActaFlag(p.isCaptain) || isTruthyActaFlag(p.captain)));

const isGkActaPlayer = (p: any): boolean =>
  Boolean(p && (isTruthyActaFlag(p.portero) || isTruthyActaFlag(p.isGoalkeeper) || p.posicion === 'Porter' || p.posicion === 'POR'));

export const FcfMatchReportModal: React.FC<FcfMatchReportModalProps> = ({
  isOpen,
  onClose,
  match,
  competition,
  competitionName,
  teams,
  players,
  onUpdateMatch
}) => {
  const [copied, setCopied] = useState(false);
  const [loadingLive, setLoadingLive] = useState(false);
  const [liveError, setLiveError] = useState<string | null>(null);
  const [retryNonce, setRetryNonce] = useState(0);
  const [forceReloadNext, setForceReloadNext] = useState(false);
  const [liveActaData, setLiveActaData] = useState<any | null>(null);
  const [showManualUrlInput, setShowManualUrlInput] = useState(false);
  const [manualActaUrlInput, setManualActaUrlInput] = useState('');
  const [manualUrlLoading, setManualUrlLoading] = useState(false);
  const [manualUrlError, setManualUrlError] = useState<string | null>(null);
  const [customMatchUrl, setCustomMatchUrl] = useState('');
  const [activeTab, setActiveTab] = useState<'events' | 'lineups' | 'referees' | 'subs'>('events');
  const [isImporting, setIsImporting] = useState(false);
  const [importSuccess, setImportSuccess] = useState(false);
  const [viewMode, setViewMode] = useState<'interactive' | 'pro'>('interactive');

  const teamA = useMemo(() => match ? teams.find(t => t.id === match.teamAId) : undefined, [match, teams]);
  const teamB = useMemo(() => match ? teams.find(t => t.id === match.teamBId) : undefined, [match, teams]);

  useEffect(() => {
    if (!isOpen || !match) {
      setLiveActaData(null);
      setLiveError(null);
      setImportSuccess(false);
      setShowManualUrlInput(false);
      setManualActaUrlInput('');
      setManualUrlError(null);
      setCustomMatchUrl('');
      return;
    }

    let cancelled = false;

    // Fetch fresh official live acta data with retries & fallback resolver
    const fetchLiveActa = async () => {
      const codActa = (match as any)?.codActa ||
        (match as any)?.CODACTA ||
        (match as any)?.fcfOfficialData?.codActa ||
        ((match as any)?.fcfOfficialData?.officialActaUrl ? String((match as any).fcfOfficialData.officialActaUrl).match(/\d{5,12}/)?.[0] : null) ||
        ((match as any)?.actaUrl ? String((match as any).actaUrl).match(/\d{5,12}/)?.[0] : null) ||
        (match?.id ? String(match.id).match(/\d{5,12}/)?.[0] : null);

      const tA = teams.find(t => t.id === match.teamAId);
      const tB = teams.find(t => t.id === match.teamBId);
      const rawMatchUrl = customMatchUrl ||
        (match as any)?.matchUrl ||
        ((match as any)?.fcfOfficialData?.officialActaUrl && String((match as any).fcfOfficialData.officialActaUrl).includes('/partit/') ? (match as any).fcfOfficialData.officialActaUrl : '') ||
        ((match as any)?.actaUrl && String((match as any).actaUrl).includes('/partit/') ? (match as any).actaUrl : '');
      if (!codActa && !rawMatchUrl) return;

      const grupIdHint = competition?.fcfGrupId || (match as any)?.grupId || (match as any)?.codGrupo || (tA as any)?.fcfGroupId || (tA as any)?.grupId || (tA as any)?.fcfGrupId || (tB as any)?.fcfGroupId || (tB as any)?.grupId || (tB as any)?.fcfGrupId || '';
      const clubIdHint = (tA as any)?.fcfClubId || (tA as any)?.fcfClubCode || (tB as any)?.fcfClubId || (tB as any)?.fcfClubCode || '';
      const teamCodeHint = (tA as any)?.fcfTeamId || (tA as any)?.codequipo || (tA as any)?.fcfTeamCode || (tB as any)?.fcfTeamId || (tB as any)?.codequipo || (tB as any)?.fcfTeamCode || '';
      const seasonRaw = competition?.fcfSeasonId || (competition?.season) || (tA as any)?.season || (tB as any)?.season || '';
      const temporadaHint = /^\d+$/.test(String(seasonRaw)) ? String(seasonRaw) : (String(seasonRaw).includes('2025-2026') ? '21' : (String(seasonRaw).includes('2024-2025') ? '20' : ''));

      const useForce = forceReloadNext;
      if (forceReloadNext) setForceReloadNext(false);
      setLoadingLive(true);
      setLiveError(null);
      try {
        const res = await fetchFcfActaRobust({
          codActa,
          matchUrl: rawMatchUrl,
          grupId: grupIdHint,
          clubId: clubIdHint,
          teamCode: teamCodeHint,
          temporadaId: temporadaHint,
          force: useForce,
          timeoutMs: 25000
        });
        if (cancelled) return;
        if (res.ok && res.data) {
          setLiveActaData(res.data);
          setLiveError(null);
        } else {
          setLiveError(res.error || 'No se pudo descargar el acta oficial desde la FCF');
        }
      } catch (err: any) {
        if (!cancelled) {
          console.warn('Could not fetch live official match report:', err);
          setLiveError(err?.message || 'Error al consultar el acta oficial en la FCF');
        }
      } finally {
        if (!cancelled) {
          setLoadingLive(false);
        }
      }
    };

    fetchLiveActa();
    return () => {
      cancelled = true;
    };
  }, [isOpen, match?.id, (match as any)?.codActa, (match as any)?.matchUrl, competition?.id, retryNonce]);

  const teamAName = useMemo(() => {
    const rawLiveLocal = (liveActaData?.data || liveActaData)?.equipo_local;
    const liveLocalStr = typeof rawLiveLocal === 'string'
      ? rawLiveLocal
      : (rawLiveLocal?.nombre || rawLiveLocal?.NOMBRE_EQUIPO || rawLiveLocal?.label || '');
    return getTeamDisplayName(teamA) || teamA?.name || (match as any)?.teamAName || (match as any)?.homeTeamName || liveLocalStr || 'Equipo Local';
  }, [teamA, match, liveActaData]);

  const teamBName = useMemo(() => {
    const rawLiveVis = (liveActaData?.data || liveActaData)?.equipo_visitante;
    const liveVisStr = typeof rawLiveVis === 'string'
      ? rawLiveVis
      : (rawLiveVis?.nombre || rawLiveVis?.NOMBRE_EQUIPO || rawLiveVis?.label || '');
    return getTeamDisplayName(teamB) || teamB?.name || (match as any)?.teamBName || (match as any)?.awayTeamName || liveVisStr || 'Equipo Visitante';
  }, [teamB, match, liveActaData]);

  const shieldA = useMemo(() => formatFcfShieldUrl(teamA?.logoUrl || (liveActaData?.data || liveActaData)?.equipo_local?.escudo || teamAName), [teamA, liveActaData, teamAName]);
  const shieldB = useMemo(() => formatFcfShieldUrl(teamB?.logoUrl || (liveActaData?.data || liveActaData)?.equipo_visitante?.escudo || teamBName), [teamB, liveActaData, teamBName]);

  // Helper to resolve lineup IDs into full player objects when fcfOfficialData rosters aren't present
  const resolveFallbackRoster = (lineupIds?: string[], lineupDetails?: any[], teamPlayers?: any[]) => {
    if (Array.isArray(lineupDetails) && lineupDetails.length > 0) {
      return lineupDetails.map((d: any) => ({
        id: d.id,
        nombre: d.name || d.nombre || String(d.id || 'Jugador/a'),
        dorsal: d.dorsal || (d.number ? String(d.number) : ''),
        titular: d.isStarter ? 1 : 0,
        portero: d.isGoalkeeper ? 1 : 0,
        capitan: d.isCaptain ? 1 : 0
      }));
    }
    if (!Array.isArray(lineupIds) || lineupIds.length === 0) return [];
    const lookup = new Map<string, any>();
    (Array.isArray(players) ? players : []).forEach((p: any) => {
      if (p?.id) lookup.set(String(p.id), p);
    });
    (Array.isArray(teamPlayers) ? teamPlayers : []).forEach((p: any) => {
      if (p?.id && !lookup.has(String(p.id))) lookup.set(String(p.id), p);
    });
    return lineupIds.map((pId: string) => {
      const pObj = lookup.get(String(pId));
      return {
        id: pId,
        nombre: pObj ? (pObj.name || pObj.nombre || pObj.alias || pId) : pId,
        dorsal: pObj ? String(pObj.number || pObj.dorsal || '') : ''
      };
    });
  };

  // Normalize acta payload structure with robust fallback to match.fcfOfficialData and match events/properties
  const acta = useMemo(() => {
    const live = liveActaData?.data || liveActaData;
    const isHomeEntry = (x: any) => {
      if (x?.equipo === 'visitante' || x?.equipo === '2' || x?.team === 'away' || x?.isHome === false || x?.teamSide === 'away') return false;
      if (match?.teamBId && x?.teamId && String(x.teamId) === String(match.teamBId)) return false;
      if (x?.equipo === 'local' || x?.equipo === '1' || x?.team === 'home' || x?.isHome === true || x?.teamSide === 'local') return true;
      if (match?.teamAId && x?.teamId && String(x.teamId) === String(match.teamAId)) return true;
      return !match?.teamBId || true;
    };
    const splitRefs = (rawRef?: string) => {
      if (!rawRef || typeof rawRef !== 'string') return [];
      return rawRef.split(/\s*[\/;]\s*/).map(s => s.trim()).filter(Boolean);
    };
    const nonEmpty = <T,>(arr: any): T[] => (Array.isArray(arr) && arr.length > 0 ? arr : []);

    const offData: any = match?.fcfOfficialData || null;
    const offGoals = nonEmpty<any>(offData?.officialGoals);
    const offCards = nonEmpty<any>(offData?.officialCards);

    const eventLocalGoals = (match?.events || [])
      .filter(e => e.type === 'GOAL' && (e.teamId ? e.teamId === match?.teamAId : (e as any).teamSide !== 'away'))
      .map(e => ({ minuto: e.minute, nombre_jugador: e.playerName, dorsal: e.dorsal }));
    const eventVisGoals = (match?.events || [])
      .filter(e => e.type === 'GOAL' && (e.teamId ? e.teamId === match?.teamBId : (e as any).teamSide === 'away'))
      .map(e => ({ minuto: e.minute, nombre_jugador: e.playerName, dorsal: e.dorsal }));
    const eventLocalCards = (match?.events || [])
      .filter(e => (e.type === 'YELLOW_CARD' || e.type === 'RED_CARD') && (e.teamId ? e.teamId === match?.teamAId : (e as any).teamSide !== 'away'))
      .map(e => ({ minuto: e.minute, nombre_jugador: e.playerName, dorsal: e.dorsal, tipo_tarjeta: e.type === 'RED_CARD' ? '101' : '0', motivo: e.notes }));
    const eventVisCards = (match?.events || [])
      .filter(e => (e.type === 'YELLOW_CARD' || e.type === 'RED_CARD') && (e.teamId ? e.teamId === match?.teamBId : (e as any).teamSide === 'away'))
      .map(e => ({ minuto: e.minute, nombre_jugador: e.playerName, dorsal: e.dorsal, tipo_tarjeta: e.type === 'RED_CARD' ? '101' : '0', motivo: e.notes }));

    const fallbackLocalRoster = nonEmpty<any>(offData?.jugadores_equipo_local).length > 0
      ? nonEmpty<any>(offData?.jugadores_equipo_local)
      : resolveFallbackRoster(match?.lineupA, (match as any)?.lineupDetailsA, (teamA as any)?.players);
    const fallbackVisRoster = nonEmpty<any>(offData?.jugadores_equipo_visitante).length > 0
      ? nonEmpty<any>(offData?.jugadores_equipo_visitante)
      : resolveFallbackRoster(match?.lineupB, (match as any)?.lineupDetailsB, (teamB as any)?.players);

    const savedLocalGoals = nonEmpty<any>(offData?.goles_equipo_local).length > 0
      ? offData.goles_equipo_local
      : (offGoals.filter(g => isHomeEntry(g)).length > 0 ? offGoals.filter(g => isHomeEntry(g)) : eventLocalGoals);
    const savedVisGoals = nonEmpty<any>(offData?.goles_equipo_visitante).length > 0
      ? offData.goles_equipo_visitante
      : (offGoals.filter(g => !isHomeEntry(g)).length > 0 ? offGoals.filter(g => !isHomeEntry(g)) : eventVisGoals);

    const savedLocalCards = nonEmpty<any>(offData?.tarjetas_equipo_local).length > 0
      ? offData.tarjetas_equipo_local
      : (offCards.filter(c => isHomeEntry(c)).length > 0 ? offCards.filter(c => isHomeEntry(c)) : eventLocalCards);
    const savedVisCards = nonEmpty<any>(offData?.tarjetas_equipo_visitante).length > 0
      ? offData.tarjetas_equipo_visitante
      : (offCards.filter(c => !isHomeEntry(c)).length > 0 ? offCards.filter(c => !isHomeEntry(c)) : eventVisCards);

    const savedArbitros = nonEmpty<any>(offData?.arbitros).length > 0
      ? offData.arbitros
      : splitRefs(offData?.officialReferees || match?.referee);

    const resolveTeamCode = (t: any, rawId?: string, extra?: any) => {
      const candidates = [t?.fcfTeamId, t?.codequipo, extra];
      for (const c of candidates) {
        const s = String(c || '').trim();
        if (s && /^\d{4,}$/.test(s)) return s;
      }
      const mId = String(rawId || '').match(/^(?:team|rival)_(\d{4,})(?:_|$)/);
      return mId ? mId[1] : '';
    };
    const matchHomeCode = resolveTeamCode(teamA, match?.teamAId, (match as any)?.homeTeamCode || offData?.CODEQUIPO_CASA || offData?.equipo_local?.CODEQUIPO);
    const matchAwayCode = resolveTeamCode(teamB, match?.teamBId, (match as any)?.awayTeamCode || offData?.CODEQUIPO_FUERA || offData?.equipo_visitante?.CODEQUIPO);
    const fallbackVenue = offData?.CAMPO || offData?.acta?.CAMPO || match?.venue || match?.location || (teamA as any)?.venue || '';

    if (live && (live.goles_equipo_local || live.jugadores_equipo_local || live.goles || live.tarjetas || live.arbitros || live.equipo_local)) {
      const liveHomeCode = String(live.CODEQUIPO_CASA || live.equipo_local?.CODEQUIPO || '').trim();
      const liveAwayCode = String(live.CODEQUIPO_FUERA || live.equipo_visitante?.CODEQUIPO || '').trim();
      const isLiveInverted = Boolean(
        liveHomeCode && liveAwayCode && (
          (matchHomeCode && matchAwayCode && matchHomeCode === liveAwayCode && matchAwayCode === liveHomeCode) ||
          (matchHomeCode && !matchAwayCode && matchHomeCode === liveAwayCode) ||
          (!matchHomeCode && matchAwayCode && matchAwayCode === liveHomeCode)
        )
      );

      const rawLiveLocPlayers = nonEmpty<any>(live.jugadores_equipo_local).length > 0 ? live.jugadores_equipo_local : nonEmpty<any>(live.localPlayers);
      const rawLiveVisPlayers = nonEmpty<any>(live.jugadores_equipo_visitante).length > 0 ? live.jugadores_equipo_visitante : nonEmpty<any>(live.visPlayers);
      const liveLocalPlayers = (isLiveInverted ? rawLiveVisPlayers : rawLiveLocPlayers).length > 0
        ? (isLiveInverted ? rawLiveVisPlayers : rawLiveLocPlayers)
        : fallbackLocalRoster;
      const liveVisPlayers = (isLiveInverted ? rawLiveLocPlayers : rawLiveVisPlayers).length > 0
        ? (isLiveInverted ? rawLiveLocPlayers : rawLiveVisPlayers)
        : fallbackVisRoster;

      const rawLiveLocStaff = nonEmpty<any>(live.tecnicos_equipo_local);
      const rawLiveVisStaff = nonEmpty<any>(live.tecnicos_equipo_visitante);
      const rawLiveLocSubs = nonEmpty<any>(live.sustituciones_equipo_local);
      const rawLiveVisSubs = nonEmpty<any>(live.sustituciones_equipo_visitante);

      const rawLiveLocGoals = nonEmpty<any>(live.goles_equipo_local);
      const rawLiveVisGoals = nonEmpty<any>(live.goles_equipo_visitante);
      const rawLiveFlatGoals = nonEmpty<any>(live.goles);
      const hasLiveSideGoals = rawLiveLocGoals.length > 0 || rawLiveVisGoals.length > 0;
      const hasLiveGoles = hasLiveSideGoals || rawLiveFlatGoals.length > 0;
      const alignedLiveFlatGoals = isLiveInverted
        ? rawLiveFlatGoals.map((g: any) => {
            const wasAway = g.equipo === 'visitante' || g.equipo === '2' || g.team === 'away' || g.teamSide === 'away' || g.isHome === false;
            return { ...g, equipo: wasAway ? 'local' : 'visitante', team: wasAway ? 'home' : 'away', teamSide: wasAway ? 'local' : 'away', isHome: wasAway };
          })
        : rawLiveFlatGoals;

      const rawLiveLocCards = nonEmpty<any>(live.tarjetas_equipo_local);
      const rawLiveVisCards = nonEmpty<any>(live.tarjetas_equipo_visitante);
      const rawLiveFlatCards = nonEmpty<any>(live.tarjetas);
      const hasLiveSideCards = rawLiveLocCards.length > 0 || rawLiveVisCards.length > 0;
      const hasLiveCards = hasLiveSideCards || rawLiveFlatCards.length > 0;
      const alignedLiveFlatCards = isLiveInverted
        ? rawLiveFlatCards.map((c: any) => {
            const wasAway = c.equipo === 'visitante' || c.equipo === '2' || c.team === 'away' || c.teamSide === 'away' || c.isHome === false;
            return { ...c, equipo: wasAway ? 'local' : 'visitante', team: wasAway ? 'home' : 'away', teamSide: wasAway ? 'local' : 'away', isHome: wasAway };
          })
        : rawLiveFlatCards;

      const alignedScoreA = isLiveInverted ? (live.GOLES_FUERA ?? live.goles_fuera) : (live.GOLES_CASA ?? live.goles_casa);
      const alignedScoreB = isLiveInverted ? (live.GOLES_CASA ?? live.goles_casa) : (live.GOLES_FUERA ?? live.goles_fuera);

      return {
        ...(offData || {}),
        ...live,
        ...(alignedScoreA !== undefined ? { GOLES_CASA: alignedScoreA } : {}),
        ...(alignedScoreB !== undefined ? { GOLES_FUERA: alignedScoreB } : {}),
        CODEQUIPO_CASA: isLiveInverted ? liveAwayCode : (liveHomeCode || offData?.CODEQUIPO_CASA),
        CODEQUIPO_FUERA: isLiveInverted ? liveHomeCode : (liveAwayCode || offData?.CODEQUIPO_FUERA),
        CODCLUB_CASA: isLiveInverted ? (live.CODCLUB_FUERA || live.equipo_visitante?.CODCLUB) : (live.CODCLUB_CASA || live.equipo_local?.CODCLUB || offData?.CODCLUB_CASA),
        CODCLUB_FUERA: isLiveInverted ? (live.CODCLUB_CASA || live.equipo_local?.CODCLUB) : (live.CODCLUB_FUERA || live.equipo_visitante?.CODCLUB || offData?.CODCLUB_FUERA),
        equipo_local: isLiveInverted ? live.equipo_visitante : live.equipo_local,
        equipo_visitante: isLiveInverted ? live.equipo_local : live.equipo_visitante,
        COMIENZO1: live.COMIENZO1 || live.acta?.COMIENZO1,
        FECHA: live.FECHA || live.acta?.FECHA,
        HORA: live.HORA || live.acta?.HORA,
        CAMPO: live.CAMPO || live.acta?.CAMPO || fallbackVenue,
        JORNADA: live.JORNADA || live.acta?.JORNADA || match?.jornada,
        nombre_competicion: live.nombre_competicion || live.COMPETICION || live.acta?.COMPETICION || competitionName,
        nombre_grupo: live.nombre_grupo || live.acta?.GRUPO,
        temporada: live.temporada || live.acta?.TEMPORADA || competition?.season,
        CODDELEGADO_CAMPO: live.CODDELEGADO_CAMPO || live.acta?.CODDELEGADO_CAMPO,
        CODDELEGADO_CASA: isLiveInverted ? (live.CODDELEGADO_FUERA || live.acta?.CODDELEGADO_FUERA) : (live.CODDELEGADO_CASA || live.acta?.CODDELEGADO_CASA),
        CODDELEGADO_FUERA: isLiveInverted ? (live.CODDELEGADO_CASA || live.acta?.CODDELEGADO_CASA) : (live.CODDELEGADO_FUERA || live.acta?.CODDELEGADO_FUERA),
        jugadores_equipo_local: liveLocalPlayers,
        jugadores_equipo_visitante: liveVisPlayers,
        tecnicos_equipo_local: (isLiveInverted ? rawLiveVisStaff : rawLiveLocStaff).length > 0 ? (isLiveInverted ? rawLiveVisStaff : rawLiveLocStaff) : (Array.isArray(offData?.tecnicos_equipo_local) ? offData.tecnicos_equipo_local : []),
        tecnicos_equipo_visitante: (isLiveInverted ? rawLiveLocStaff : rawLiveVisStaff).length > 0 ? (isLiveInverted ? rawLiveLocStaff : rawLiveVisStaff) : (Array.isArray(offData?.tecnicos_equipo_visitante) ? offData.tecnicos_equipo_visitante : []),
        sustituciones_equipo_local: isLiveInverted ? rawLiveVisSubs : rawLiveLocSubs,
        sustituciones_equipo_visitante: isLiveInverted ? rawLiveLocSubs : rawLiveVisSubs,
        goles_equipo_local: hasLiveGoles ? (isLiveInverted ? rawLiveVisGoals : rawLiveLocGoals) : savedLocalGoals,
        goles_equipo_visitante: hasLiveGoles ? (isLiveInverted ? rawLiveLocGoals : rawLiveVisGoals) : savedVisGoals,
        goles: hasLiveSideGoals ? [] : alignedLiveFlatGoals,
        tarjetas_equipo_local: hasLiveCards ? (isLiveInverted ? rawLiveVisCards : rawLiveLocCards) : savedLocalCards,
        tarjetas_equipo_visitante: hasLiveCards ? (isLiveInverted ? rawLiveLocCards : rawLiveVisCards) : savedVisCards,
        tarjetas: hasLiveSideCards ? [] : alignedLiveFlatCards,
        arbitros: nonEmpty<any>(live.arbitros).length > 0 ? live.arbitros : savedArbitros,
      };
    }

    if (offData) {
      return {
        ...offData,
        GOLES_CASA: offData.officialScoreA ?? match?.scoreA ?? 0,
        GOLES_FUERA: offData.officialScoreB ?? match?.scoreB ?? 0,
        goles_equipo_local: savedLocalGoals,
        goles_equipo_visitante: savedVisGoals,
        tarjetas_equipo_local: savedLocalCards,
        tarjetas_equipo_visitante: savedVisCards,
        arbitros: savedArbitros,
        jugadores_equipo_local: fallbackLocalRoster,
        jugadores_equipo_visitante: fallbackVisRoster,
        tecnicos_equipo_local: Array.isArray(offData.tecnicos_equipo_local) ? offData.tecnicos_equipo_local : [],
        tecnicos_equipo_visitante: Array.isArray(offData.tecnicos_equipo_visitante) ? offData.tecnicos_equipo_visitante : [],
        JORNADA: match?.jornada,
        CAMPO: fallbackVenue,
        temporada: competition?.season,
      };
    }
    // Fallback built from match properties & events
    return {
      GOLES_CASA: match?.scoreA ?? 0,
      GOLES_FUERA: match?.scoreB ?? 0,
      goles_equipo_local: eventLocalGoals,
      goles_equipo_visitante: eventVisGoals,
      tarjetas_equipo_local: eventLocalCards,
      tarjetas_equipo_visitante: eventVisCards,
      arbitros: savedArbitros,
      jugadores_equipo_local: fallbackLocalRoster,
      jugadores_equipo_visitante: fallbackVisRoster,
      JORNADA: match?.jornada,
      CAMPO: fallbackVenue,
      temporada: competition?.season
    };
  }, [liveActaData, match, competition, competitionName, players, teamA, teamB]);

  const cleanDt = useMemo(() => {
    const rawD = acta.COMIENZO1 || acta.FECHA || match?.date || '';
    const rawT = match?.time || acta.HORA || acta.hora || (typeof rawD === 'string' && rawD.includes(':') ? rawD.match(/\b([01]?\d|2[0-3]):([0-5]\d)\b/)?.[0] : '');
    let timePart = '';
    if (rawT && rawT !== '00:00' && rawT !== '0:00' && rawT !== '00:00:00') {
      const tMatch = rawT.match(/\b([01]?\d|2[0-3]):([0-5]\d)\b/);
      if (tMatch && !(tMatch[1] === '00' && tMatch[2] === '00')) {
        timePart = `${tMatch[1].padStart(2, '0')}:${tMatch[2]}`;
      }
    }
    let datePart = '';
    const dMatch = typeof rawD === 'string' ? rawD.match(/(\d{4})[-\/\.](\d{1,2})[-\/\.](\d{1,2})/) : null;
    if (dMatch) {
      datePart = `${dMatch[1]}-${dMatch[2].padStart(2, '0')}-${dMatch[3].padStart(2, '0')}`;
    } else {
      datePart = typeof rawD === 'string' ? rawD.split(' ')[0] : '';
    }
    return {
      dateText: datePart || match?.date || 'Sin fecha',
      timeText: timePart || match?.time || ''
    };
  }, [acta, match]);

  const localPlayers = useMemo(() => Array.isArray(acta.jugadores_equipo_local) ? acta.jugadores_equipo_local : (Array.isArray(acta.localPlayers) ? acta.localPlayers : []), [acta]);
  const visPlayers = useMemo(() => Array.isArray(acta.jugadores_equipo_visitante) ? acta.jugadores_equipo_visitante : (Array.isArray(acta.visPlayers) ? acta.visPlayers : []), [acta]);

  const localStaff = useMemo(() => Array.isArray(acta.tecnicos_equipo_local) ? acta.tecnicos_equipo_local : [], [acta]);
  const visStaff = useMemo(() => Array.isArray(acta.tecnicos_equipo_visitante) ? acta.tecnicos_equipo_visitante : [], [acta]);

  const localSubs = useMemo(() => Array.isArray(acta.sustituciones_equipo_local) ? acta.sustituciones_equipo_local : [], [acta]);
  const visSubs = useMemo(() => Array.isArray(acta.sustituciones_equipo_visitante) ? acta.sustituciones_equipo_visitante : [], [acta]);

  // Build ID lookup maps for players and technical staff
  const playerMap = useMemo(() => {
    const map = new Map<string, { name: string; dorsal: string; team: 'local' | 'visitante' }>();
    localPlayers.forEach((p: any) => {
      const pName = (p.nombre || p.name || p.nom || p.label || 'Jugador/a').trim();
      const pDorsal = String(p.dorsal || p.number || '');
      const ids = [p.id, p.id_jugador, p.codjugador, p.id_persona, p.playerId, p.code].filter(Boolean);
      ids.forEach(id => map.set(String(id), { name: pName, dorsal: pDorsal, team: 'local' }));
      if (pDorsal) map.set(`local_dorsal_${pDorsal}`, { name: pName, dorsal: pDorsal, team: 'local' });
    });
    visPlayers.forEach((p: any) => {
      const pName = (p.nombre || p.name || p.nom || p.label || 'Jugador/a').trim();
      const pDorsal = String(p.dorsal || p.number || '');
      const ids = [p.id, p.id_jugador, p.codjugador, p.id_persona, p.playerId, p.code].filter(Boolean);
      ids.forEach(id => map.set(String(id), { name: pName, dorsal: pDorsal, team: 'visitante' }));
      if (pDorsal) map.set(`vis_dorsal_${pDorsal}`, { name: pName, dorsal: pDorsal, team: 'visitante' });
    });
    localStaff.forEach((s: any) => {
      const sName = (s.nombre || s.name || s.nom || 'Técnico').trim();
      const ids = [s.id, s.id_tecnico, s.id_oficial, s.id_persona].filter(Boolean);
      ids.forEach(id => {
        if (String(id) !== '0') map.set(String(id), { name: sName, dorsal: '', team: 'local' });
      });
    });
    visStaff.forEach((s: any) => {
      const sName = (s.nombre || s.name || s.nom || 'Técnico').trim();
      const ids = [s.id, s.id_tecnico, s.id_oficial, s.id_persona].filter(Boolean);
      ids.forEach(id => {
        if (String(id) !== '0') map.set(String(id), { name: sName, dorsal: '', team: 'visitante' });
      });
    });
    if (Array.isArray(players)) {
      players.forEach((p: any) => {
        if (p && p.id && (p.teamId === match?.teamAId || p.teamId === match?.teamBId)) {
          const isHome = p.teamId === match?.teamAId;
          const pName = (p.name || p.nombre || 'Jugador/a').trim();
          const pDorsal = String(p.number || p.dorsal || '');
          map.set(String(p.id), { name: pName, dorsal: pDorsal, team: isHome ? 'local' : 'visitante' });
          if (pDorsal) map.set(`${isHome ? 'local' : 'vis'}_dorsal_${pDorsal}`, { name: pName, dorsal: pDorsal, team: isHome ? 'local' : 'visitante' });
        }
      });
    }
    if (Array.isArray((teamA as any)?.players)) {
      (teamA as any).players.forEach((p: any) => {
        const pName = (p.name || p.nombre || 'Jugador/a').trim();
        const pDorsal = String(p.number || p.dorsal || '');
        if (p && p.id) map.set(String(p.id), { name: pName, dorsal: pDorsal, team: 'local' });
        if (pDorsal) map.set(`local_dorsal_${pDorsal}`, { name: pName, dorsal: pDorsal, team: 'local' });
      });
    }
    if (Array.isArray((teamB as any)?.players)) {
      (teamB as any).players.forEach((p: any) => {
        const pName = (p.name || p.nombre || 'Jugador/a').trim();
        const pDorsal = String(p.number || p.dorsal || '');
        if (p && p.id) map.set(String(p.id), { name: pName, dorsal: pDorsal, team: 'visitante' });
        if (pDorsal) map.set(`vis_dorsal_${pDorsal}`, { name: pName, dorsal: pDorsal, team: 'visitante' });
      });
    }
    if (Array.isArray(match?.events)) {
      match.events.forEach((e: any) => {
        if (e && e.playerId && e.playerName && !map.has(String(e.playerId))) {
          map.set(String(e.playerId), {
            name: e.playerName,
            dorsal: String(e.dorsal || ''),
            team: e.teamId === match?.teamAId ? 'local' : 'visitante'
          });
        }
      });
    }
    return map;
  }, [localPlayers, visPlayers, localStaff, visStaff, players, teamA, teamB, match]);

  // 1. Process Goals
  const parsedGoals = useMemo(() => {
    const list: Array<{
      minuto: number;
      jugador: string;
      dorsal: string;
      team: 'local' | 'visitante';
      teamName: string;
      tipoGol: string;
      isHome: boolean;
      scoreAtGoal?: string;
    }> = [];

    const seenGoals = new Set<string>();
    const addGoal = (min: number, player: string, dorsal: string, isHome: boolean, teamName: string, tipoGol: string) => {
      const key = `${min}_${(player || '').toLowerCase()}_${isHome ? 'h' : 'a'}`;
      if (seenGoals.has(key)) return;
      seenGoals.add(key);
      list.push({
        minuto: min || 0,
        jugador: player || (isHome ? 'Jugador Local' : 'Jugador Visitante'),
        dorsal: dorsal || '',
        team: isHome ? 'local' : 'visitante',
        teamName,
        tipoGol: tipoGol || 'Gol',
        isHome
      });
    };

    const localGoals = acta.goles_equipo_local || acta.goles_local || acta.golesLocal || [];
    const visGoals = acta.goles_equipo_visitante || acta.goles_visitante || acta.golesVisitante || [];
    const combinedGoles = acta.goles || acta.gols || acta.goals || [];
    const hasSeparateGoals = (Array.isArray(localGoals) && localGoals.length > 0) || (Array.isArray(visGoals) && visGoals.length > 0);

    if (hasSeparateGoals) {
      if (Array.isArray(localGoals)) {
        localGoals.forEach((g: any) => {
          const pInfo = playerMap.get(String(g.id_jugador || g.playerId || g.id));
          const min = parseInt(g.minuto || g.minut || g.minute || '0') || 0;
          const pName = (g.nombre_jugador || g.jugador || g.playerName || g.player || g.scorerName || g.scorer || g.name || pInfo?.name || '').trim();
          const dorsal = String(g.dorsal || pInfo?.dorsal || '');
          const rawTipo = String(g.tipo_gol || g.tipoGol || g.type || '');
          const tipoGol = rawTipo === '101' || /propia/i.test(rawTipo) ? 'Propia puerta' : (rawTipo === '102' || /penalt/i.test(rawTipo) ? 'Penalti' : 'Gol');
          if (pName) addGoal(min, pName, dorsal, true, teamAName, tipoGol);
        });
      }

      if (Array.isArray(visGoals)) {
        visGoals.forEach((g: any) => {
          const pInfo = playerMap.get(String(g.id_jugador || g.playerId || g.id));
          const min = parseInt(g.minuto || g.minut || g.minute || '0') || 0;
          const pName = (g.nombre_jugador || g.jugador || g.playerName || g.player || g.scorerName || g.scorer || g.name || pInfo?.name || '').trim();
          const dorsal = String(g.dorsal || pInfo?.dorsal || '');
          const rawTipo = String(g.tipo_gol || g.tipoGol || g.type || '');
          const tipoGol = rawTipo === '101' || /propia/i.test(rawTipo) ? 'Propia puerta' : (rawTipo === '102' || /penalt/i.test(rawTipo) ? 'Penalti' : 'Gol');
          if (pName) addGoal(min, pName, dorsal, false, teamBName, tipoGol);
        });
      }
    } else if (Array.isArray(combinedGoles) && combinedGoles.length > 0) {
      combinedGoles.forEach((g: any) => {
        const gCode = String(g.CODEQUIPO || g.codequipo || '').trim();
        const awayCode = String(acta.CODEQUIPO_FUERA || acta.equipo_visitante?.CODEQUIPO || '').trim();
        const homeCode = String(acta.CODEQUIPO_CASA || acta.equipo_local?.CODEQUIPO || '').trim();
        const pInfo = playerMap.get(String(g.id_jugador || g.playerId || g.id));
        const isAway =
          g.equipo === 'visitante' || g.equipo === '2' || g.team === 'away' || g.teamSide === 'away' || g.isHome === false ||
          (match?.teamBId && g.teamId && String(g.teamId) === String(match.teamBId)) ||
          (gCode && awayCode && gCode === awayCode && awayCode !== homeCode) ||
          (pInfo?.team === 'visitante');
        const isHome = !isAway;
        const min = parseInt(g.minuto || g.minut || g.minute || '0') || 0;
        const pName = (g.nombre_jugador || g.jugador || g.playerName || g.player || g.scorerName || g.scorer || g.name || pInfo?.name || '').trim();
        const dorsal = String(g.dorsal || pInfo?.dorsal || '');
        if (pName) addGoal(min, pName, dorsal, isHome, isHome ? teamAName : teamBName, g.tipo || g.tipoGol || g.tipo_gol || 'Gol');
      });
    }

    // Fallback or merge from match.fcfOfficialData and match.events if list is empty
    if (list.length === 0) {
      if (Array.isArray(match?.fcfOfficialData?.officialGoals)) {
        match.fcfOfficialData.officialGoals.forEach((g: any) => {
          const isAway = g.team === 'away' || g.isHome === false || g.teamSide === 'away' || g.equipo === 'visitante' || g.equipo === '2' || (match?.teamBId && g.teamId && String(g.teamId) === String(match.teamBId));
          const isHome = !isAway;
          const min = parseInt(g.minute || g.minuto || '0') || 0;
          const pName = (g.playerName || g.player || g.scorerName || g.scorer || g.nombre_jugador || g.jugador || g.name || '').trim();
          if (pName) addGoal(min, pName, String(g.dorsal || ''), isHome, isHome ? teamAName : teamBName, g.tipoGol || g.tipo || 'Gol');
        });
      }
      if (Array.isArray(match?.events)) {
        match.events.filter(e => e.type === 'GOAL').forEach(e => {
          const isHome = e.teamId ? (e.teamId === match?.teamAId) : (e.playerId !== 'RIVAL_TEAM');
          const min = e.minute || (e.timestamp ? Math.floor(e.timestamp / 60) : 0) || 0;
          let pName = (e.playerName || '').trim();
          let dorsal = String(e.dorsal || '');

          if (!pName && e.playerId) {
            const p = playerMap.get(e.playerId) || (Array.isArray(players) ? players.find(player => player.id === e.playerId) : undefined);
            if (p) {
              pName = p.alias || p.name;
              if (!dorsal && p.number) dorsal = String(p.number);
            }
          }

          if (!pName && e.playerId === 'RIVAL_TEAM') {
            pName = isHome ? teamAName : teamBName;
          }

          if (pName) {
            addGoal(min, pName, dorsal, isHome, isHome ? teamAName : teamBName, e.notes || 'Gol');
          }
        });
      }
    }

    // Sort by minute ascending and compute score progression
    list.sort((a, b) => a.minuto - b.minuto);
    let runLocal = 0;
    let runVis = 0;
    list.forEach(g => {
      if (g.isHome) runLocal++;
      else runVis++;
      g.scoreAtGoal = `${runLocal} - ${runVis}`;
    });

    return list;
  }, [acta, teamAName, teamBName, playerMap, match]);

  // 2. Process Cards
  const parsedCards = useMemo(() => {
    const list: Array<{
      minuto: number;
      jugador: string;
      dorsal: string;
      team: 'local' | 'visitante';
      teamName: string;
      isRed: boolean;
      motivo: string;
      isHome: boolean;
    }> = [];

    const isPlaceholder = (name?: string) => {
      if (!name) return true;
      const lower = name.trim().toLowerCase();
      return (
        lower === '' ||
        lower === 'jugador amonestado' ||
        lower === 'jugador local' ||
        lower === 'jugador visitante' ||
        lower === 'jugador' ||
        lower === 'jugador/a' ||
        lower === 'tarjeta amarilla' ||
        lower === 'tarjeta roja' ||
        lower === 'tarjeta' ||
        lower === 'local' ||
        lower === 'visitante' ||
        lower === 'pendiente' ||
        lower === 'amonestado'
      );
    };

    const resolveCard = (c: any, isHome: boolean, teamTargetName: string) => {
      const cardPlayerId = String(c.id_jugador || c.id || c.playerId || c.codjugador || '').trim();
      let dorsal = String(c.dorsal || c.numero || c.number || '').trim();
      
      const pInfo = (cardPlayerId ? playerMap.get(cardPlayerId) : undefined) || 
                    (dorsal ? playerMap.get(`${isHome ? 'local' : 'vis'}_dorsal_${dorsal}`) : undefined);
      
      const isRed = c.tipo_tarjeta === '101' || c.tipo_tarjeta === '102' || c.segunda_amarilla === '1' || c.cardType === 'RED' || c.type === 'RED' || /roja|vermell|red/i.test(c.tarjeta || c.targeta || '');
      const min = parseInt(c.minuto || c.minut || c.minute || '0') || 0;

      if (!dorsal && pInfo?.dorsal) dorsal = pInfo.dorsal;

      let rawP =        c.nombre_jugador ||        c.jugador ||        c.playerName ||        c.player ||        c.nombre ||        c.name ||        pInfo?.name ||        '';
      if (typeof rawP === 'object' && rawP !== null) {
        rawP = rawP.nombre || rawP.nom || rawP.name || rawP.NOMBRE || '';
      }
      let pName = String(rawP).trim();
      if (pName === '[object Object]') pName = '';

      if (isPlaceholder(pName)) {
        if (pInfo?.name && !isPlaceholder(pInfo.name)) {
          pName = pInfo.name;
        }

        const roster = isHome ? localPlayers : visPlayers;
        
        // 1. Look up by ID across all FCF player ID fields
        if (isPlaceholder(pName) && cardPlayerId) {
          const foundById = roster.find((p: any) => 
            [p.id, p.id_jugador, p.codjugador, p.id_persona, p.playerId].filter(Boolean).map(String).includes(cardPlayerId)
          );
          if (foundById) {
            pName = (foundById.nombre || foundById.name || foundById.nom || '').trim();
            if (!dorsal && (foundById.dorsal || foundById.number)) {
              dorsal = String(foundById.dorsal || foundById.number);
            }
          }
        }

        // 2. Look up by dorsal in team roster
        if (isPlaceholder(pName) && dorsal) {
          const foundByDorsal = roster.find((p: any) => String(p.dorsal || p.number || '') === dorsal);
          if (foundByDorsal) {
            pName = (foundByDorsal.nombre || foundByDorsal.name || foundByDorsal.nom || '').trim();
          }
        }

        // 3. Look up in technical staff
        if (isPlaceholder(pName) && cardPlayerId) {
          const staff = isHome ? localStaff : visStaff;
          const foundStaff = staff.find((s: any) => 
            [s.id, s.id_tecnico, s.id_oficial, s.id_persona].filter(Boolean).map(String).includes(cardPlayerId)
          );
          if (foundStaff) {
            const role = foundStaff.tipo_nombre || foundStaff.cargo || foundStaff.carrec || 'Cuerpo Técnico';
            pName = `${(foundStaff.nombre || foundStaff.name || '').trim()} (${role})`;
          }
        }

        // 4. Look up in app registered team players
        if (isPlaceholder(pName)) {
          const targetTeamId = isHome ? match?.teamAId : match?.teamBId;
          const allTeamPlayers = Array.isArray(players) ? players.filter(p => p.teamId === targetTeamId) : [];
          if (dorsal) {
            const foundTeamP = allTeamPlayers.find((p: any) => String(p.number || p.dorsal || '') === dorsal);
            if (foundTeamP && foundTeamP.name && !isPlaceholder(foundTeamP.name)) {
              pName = foundTeamP.name;
            }
          }
          if (isPlaceholder(pName) && cardPlayerId) {
            const foundTeamP = allTeamPlayers.find((p: any) => String(p.id) === cardPlayerId);
            if (foundTeamP && foundTeamP.name && !isPlaceholder(foundTeamP.name)) {
              pName = foundTeamP.name;
              if (!dorsal && foundTeamP.number) dorsal = String(foundTeamP.number);
            }
          }
        }

        // 5. Look up in match events
        if (isPlaceholder(pName) && Array.isArray(match?.events)) {
          const matchingEvent = match.events.find((e: any) => {
            if (e.type !== 'YELLOW_CARD' && e.type !== 'RED_CARD') return false;
            const sameTeam = isHome ? (e.teamId === match.teamAId) : (e.teamId === match.teamBId);
            const closeMin = Math.abs((e.minute || 0) - min) <= 2;
            return sameTeam && closeMin && !isPlaceholder(e.playerName);
          });
          if (matchingEvent && matchingEvent.playerName) {
            pName = matchingEvent.playerName;
            if (!dorsal && matchingEvent.dorsal) dorsal = String(matchingEvent.dorsal);
          }
        }

        // 6. Check if player name is specified in note / reason / motivo
        if (isPlaceholder(pName) && (c.motivo || c.motiu || c.reason || c.notes)) {
          const reasonText = String(c.motivo || c.motiu || c.reason || c.notes);
          const nameInParens = reasonText.match(/\(([^)]+)\)/);
          if (nameInParens && nameInParens[1] && nameInParens[1].length > 3 && !/minuto|fase|parte|grup|acta/i.test(nameInParens[1])) {
            pName = nameInParens[1].trim();
          }
        }

        // Fallbacks if still not resolved
        if (isPlaceholder(pName)) {
          if (dorsal) {
            pName = `Jugador #${dorsal}`;
          } else {
            pName = isHome ? `Amonestado (${teamAName})` : `Amonestado (${teamBName})`;
          }
        }
      }

      return {
        minuto: min,
        jugador: pName,
        dorsal,
        team: isHome ? ('local' as const) : ('visitante' as const),
        teamName: teamTargetName,
        isRed,
        motivo: c.motivo || c.motiu || c.reason || c.notes || '',
        isHome
      };
    };

    const addCardObj = (min: number, player: string, dorsal: string, isHome: boolean, teamName: string, isRed: boolean, motivo: string) => {
      const pName = (player || 'Jugador').trim();
      const dors = (dorsal || '').trim();
      const mot = (motivo || '').trim();

      // Check for duplicate card in the match (must be same team side!)
      const existingIdx = list.findIndex(existing => {
        if (existing.isHome !== Boolean(isHome)) return false;
        const minDiff = Math.abs((existing.minuto || 0) - (min || 0));
        if (minDiff > 2 && (existing.minuto || 0) > 0 && (min || 0) > 0) return false;
        if (existing.isRed !== Boolean(isRed) && minDiff > 0) return false;

        if (dors && existing.dorsal && dors === existing.dorsal) return true;

        const norm1 = pName.replace(/\s*\([^)]*\)\s*$/, '').toLowerCase().replace(/[^a-z0-9]/g, '');
        const norm2 = existing.jugador.replace(/\s*\([^)]*\)\s*$/, '').toLowerCase().replace(/[^a-z0-9]/g, '');
        if (norm1 && norm2 && !isPlaceholder(pName) && !isPlaceholder(existing.jugador)) {
          if (norm1 === norm2) return true;
          const words1 = pName.replace(/\s*\([^)]*\)\s*$/, '').toLowerCase().split(/[\s,]+/).filter(w => w.length > 2);
          const words2 = existing.jugador.replace(/\s*\([^)]*\)\s*$/, '').toLowerCase().split(/[\s,]+/).filter(w => w.length > 2);
          if (words1.length >= 2 && words2.length >= 2) {
            const all1In2 = words1.every(w => words2.includes(w));
            const all2In1 = words2.every(w => words1.includes(w));
            if (all1In2 || all2In1) return true;
          }
        }

        return false;
      });

      if (existingIdx >= 0) {
        // Merge richer info into existing item
        const existing = list[existingIdx];
        if (isPlaceholder(existing.jugador) && !isPlaceholder(pName)) {
          existing.jugador = pName;
        }
        const existingIsGeneric = !existing.teamName || /^(local|visitante|casa|fuera)$/i.test(existing.teamName) || existing.teamName === teamAName || existing.teamName === teamBName;
        const candidateIsGeneric = !teamName || /^(local|visitante|casa|fuera)$/i.test(teamName) || teamName === teamAName || teamName === teamBName;
        if (existingIsGeneric && !candidateIsGeneric) {
          existing.teamName = teamName;
          existing.team = isHome ? 'local' : 'visitante';
          existing.isHome = isHome;
        }
        if (!existing.dorsal && dors) {
          existing.dorsal = dors;
        }
        if (!existing.motivo && mot) {
          existing.motivo = mot;
        } else if (mot.length > existing.motivo.length) {
          existing.motivo = mot;
        }
        if (isRed) {
          existing.isRed = true;
        }
        if ((existing.minuto === 0 || existing.minuto === undefined) && min) {
          existing.minuto = min;
        }
        return;
      }

      list.push({
        minuto: min || 0,
        jugador: pName,
        dorsal: dors,
        team: isHome ? 'local' : 'visitante',
        teamName,
        isRed: Boolean(isRed),
        motivo: mot,
        isHome
      });
    };

    const localCards = acta.tarjetas_equipo_local || acta.tarjetas_local || acta.tarjetasLocal || [];
    const visCards = acta.tarjetas_equipo_visitante || acta.tarjetas_visitante || acta.tarjetasVisitante || [];
    const combinedCards = acta.tarjetas || acta.cards || acta.tarjetes || [];
    const hasSeparateCards = (Array.isArray(localCards) && localCards.length > 0) || (Array.isArray(visCards) && visCards.length > 0);

    if (hasSeparateCards) {
      if (Array.isArray(localCards)) {
        localCards.forEach((c: any) => {
          const res = resolveCard(c, true, teamAName);
          if (res && res.jugador && !isPlaceholder(res.jugador)) {
            addCardObj(res.minuto, res.jugador, res.dorsal, true, teamAName, res.isRed, res.motivo);
          }
        });
      }

      if (Array.isArray(visCards)) {
        visCards.forEach((c: any) => {
          const res = resolveCard(c, false, teamBName);
          if (res && res.jugador && !isPlaceholder(res.jugador)) {
            addCardObj(res.minuto, res.jugador, res.dorsal, false, teamBName, res.isRed, res.motivo);
          }
        });
      }
    } else if (Array.isArray(combinedCards) && combinedCards.length > 0) {
      combinedCards.forEach((c: any) => {
        const isHome = c.equipo === 'local' || c.equipo === '1' || c.team === 'home' || c.isHome || String(c.teamId) === String(match?.teamAId);
        const res = resolveCard(c, isHome, isHome ? teamAName : teamBName);
        if (res && res.jugador && !isPlaceholder(res.jugador)) {
          addCardObj(res.minuto, res.jugador, res.dorsal, isHome, isHome ? teamAName : teamBName, res.isRed, res.motivo);
        }
      });
    }

    // Fallback or merge from match.fcfOfficialData and match.events if list is empty
    if (list.length === 0) {
      if (Array.isArray(match?.fcfOfficialData?.officialCards)) {
        match.fcfOfficialData.officialCards.forEach((c: any) => {
          const isAway = c.team === 'away' || c.isHome === false || c.teamSide === 'away';
          const isHome = !isAway;
          const res = resolveCard(c, isHome, isHome ? teamAName : teamBName);
          if (res && res.jugador && !isPlaceholder(res.jugador)) {
            addCardObj(res.minuto, res.jugador, res.dorsal, isHome, isHome ? teamAName : teamBName, res.isRed, res.motivo);
          }
        });
      }
      if (Array.isArray(match?.events)) {
        match.events.filter(e => e.type === 'YELLOW_CARD' || e.type === 'RED_CARD').forEach(e => {
          const isHome = e.teamId === match?.teamAId;
          const min = e.minute || 0;
          const pName = (e.playerName || '').trim();
          if (pName) addCardObj(min, pName, String(e.dorsal || ''), isHome, isHome ? teamAName : teamBName, e.type === 'RED_CARD', e.notes || '');
        });
      }
    }

    list.sort((a, b) => a.minuto - b.minuto);
    return list;
  }, [acta, teamAName, teamBName, playerMap, localPlayers, visPlayers, localStaff, visStaff, players, teamA, teamB, match]);

  // 3. Process Referees
  const parsedReferees = useMemo(() => {
    const rawRefs = Array.isArray(acta.arbitros) ? acta.arbitros :
                    Array.isArray(acta.arbitres) ? acta.arbitres :
                    Array.isArray(acta.colegiats) ? acta.colegiats :
                    acta.arbitro ? [acta.arbitro] : [];

    return rawRefs.map((r: any, idx: number) => {
      if (typeof r === 'string') {
        return {
          nombre: r,
          rol: idx === 0 ? 'Árbitro Principal' : (idx === 1 ? 'Árbitro Asistente' : 'Árbitro Oficial'),
          delegacion: ''
        };
      }
      const nombre = r.nombre_arbitro || r.nombre || r.nom || r.name || 'Árbitro';
      let rol = r.rol || r.role || '';
      if (!rol) {
        if (r.TIPO_ARBITRO === '1' || r.CODTIPO_ARBITRO === '1') rol = 'Árbitro Principal';
        else if (r.TIPO_ARBITRO === '2' || r.CODTIPO_ARBITRO === '2') rol = 'Árbitro Asistente 1';
        else if (r.TIPO_ARBITRO === '3' || r.CODTIPO_ARBITRO === '3') rol = 'Árbitro de Mesa / Cronometrador';
        else rol = 'Árbitro Oficial';
      }
      return {
        nombre,
        rol,
        delegacion: r.delegacion || r.codigo_delegacion || ''
      };
    });
  }, [acta]);

  const primaryRefereeName = useMemo(() => {
    return parsedReferees.length > 0 
      ? `${parsedReferees[0].nombre}${parsedReferees[0].delegacion ? ` (${parsedReferees[0].delegacion})` : ''}`
      : (match?.referee || 'Pendiente de designación');
  }, [parsedReferees, match]);

  // Official Scores
  const officialScoreA = useMemo(() => {
    return acta.GOLES_CASA !== undefined && acta.GOLES_CASA !== null ? parseInt(acta.GOLES_CASA) :
           acta.goles_casa !== undefined && acta.goles_casa !== null ? parseInt(acta.goles_casa) :
           match?.scoreA ?? 0;
  }, [acta, match]);

  const officialScoreB = useMemo(() => {
    return acta.GOLES_FUERA !== undefined && acta.GOLES_FUERA !== null ? parseInt(acta.GOLES_FUERA) :
           acta.goles_fuera !== undefined && acta.goles_fuera !== null ? parseInt(acta.goles_fuera) :
           match?.scoreB ?? 0;
  }, [acta, match]);

  const savedEvents = useMemo(() => match?.events || [], [match]);

  // UNCONDITIONAL early return AFTER all hooks
  if (!isOpen || !match) return null;

  // Handle saving live acta data back into match
  const handleImportActaToMatch = async () => {
    if (!onUpdateMatch || !match) return;

    setIsImporting(true);
    try {
      const updatedEvents: MatchEvent[] = [];

      // 1. Process goals
      parsedGoals.forEach((g, idx) => {
        updatedEvents.push({
          id: `acta_goal_${match.id}_${idx}_${Date.now()}`,
          matchId: match.id,
          type: 'GOAL',
          teamId: g.isHome ? match.teamAId : match.teamBId,
          minute: g.minuto,
          period: g.minuto > 20 ? 2 : 1,
          timestamp: g.minuto * 60,
          realTimestamp: Date.now(),
          playerName: g.jugador,
          dorsal: g.dorsal,
          notes: g.tipoGol !== 'Gol' ? g.tipoGol : undefined
        });
      });

      // 2. Process cards
      parsedCards.forEach((c, idx) => {
        updatedEvents.push({
          id: `acta_card_${match.id}_${idx}_${Date.now()}`,
          matchId: match.id,
          type: c.isRed ? 'RED_CARD' : 'YELLOW_CARD',
          teamId: c.isHome ? match.teamAId : match.teamBId,
          minute: c.minuto,
          period: c.minuto > 20 ? 2 : 1,
          timestamp: c.minuto * 60,
          realTimestamp: Date.now(),
          playerName: c.jugador,
          dorsal: c.dorsal,
          notes: c.motivo || undefined
        });
      });

      const finalEvents = updatedEvents.length > 0 ? updatedEvents : savedEvents;

      const officialUrlResolved = acta?.officialActaUrl ||
        (acta?.MATCH_URL ? `https://www.fcf.cat/ca${String(acta.MATCH_URL).startsWith('/') ? '' : '/'}${acta.MATCH_URL}` : undefined) ||
        match.fcfOfficialData?.officialActaUrl;

      const resolvedCampo = String(acta.CAMPO || acta.acta?.CAMPO || '').trim();
      const updatedMatch: Match = {
        ...match,
        codActa: (match as any).codActa || acta?.acta?.CODACTA || undefined,
        ...(acta?.MATCH_URL ? { matchUrl: acta.MATCH_URL } : {}),
        ...(resolvedCampo ? { location: resolvedCampo, venue: resolvedCampo } : {}),
        events: finalEvents,
        referee: primaryRefereeName || match.referee,
        scoreA: officialScoreA,
        scoreB: officialScoreB,
        status: 'FINISHED',
        lineupA: localPlayers.length > 0 ? localPlayers.map((p: any) => String(p.id || p.codjugador || p.nombre || '')).filter(Boolean) : match.lineupA,
        lineupB: visPlayers.length > 0 ? visPlayers.map((p: any) => String(p.id || p.codjugador || p.nombre || '')).filter(Boolean) : match.lineupB,
        initialLineupA: localPlayers.some(isStarterActaPlayer) ? localPlayers.filter(isStarterActaPlayer).map((p: any) => String(p.id || p.codjugador || p.nombre || '')).filter(Boolean) : match.initialLineupA,
        initialLineupB: visPlayers.some(isStarterActaPlayer) ? visPlayers.filter(isStarterActaPlayer).map((p: any) => String(p.id || p.codjugador || p.nombre || '')).filter(Boolean) : match.initialLineupB,
        ...(localPlayers.length > 0 ? {
          lineupDetailsA: localPlayers.map((p: any) => ({
            id: String(p.id || p.codjugador || p.nombre || ''),
            name: p.nombre || p.name || '',
            dorsal: p.dorsal ? String(p.dorsal) : '',
            isGoalkeeper: isGkActaPlayer(p),
            isStarter: isStarterActaPlayer(p),
            isCaptain: isCaptainActaPlayer(p)
          }))
        } : {}),
        ...(visPlayers.length > 0 ? {
          lineupDetailsB: visPlayers.map((p: any) => ({
            id: String(p.id || p.codjugador || p.nombre || ''),
            name: p.nombre || p.name || '',
            dorsal: p.dorsal ? String(p.dorsal) : '',
            isGoalkeeper: isGkActaPlayer(p),
            isStarter: isStarterActaPlayer(p),
            isCaptain: isCaptainActaPlayer(p)
          }))
        } : {}),
        fcfOfficialData: {
          ...(match.fcfOfficialData || {}),
          officialScoreA,
          officialScoreB,
          officialReferees: primaryRefereeName || match.fcfOfficialData?.officialReferees,
          officialActaUrl: officialUrlResolved,
          ...(resolvedCampo ? { CAMPO: resolvedCampo } : {}),
          ...(acta.CODEQUIPO_CASA ? { CODEQUIPO_CASA: String(acta.CODEQUIPO_CASA) } : {}),
          ...(acta.CODEQUIPO_FUERA ? { CODEQUIPO_FUERA: String(acta.CODEQUIPO_FUERA) } : {}),
          ...(acta.CODCLUB_CASA ? { CODCLUB_CASA: String(acta.CODCLUB_CASA) } : {}),
          ...(acta.CODCLUB_FUERA ? { CODCLUB_FUERA: String(acta.CODCLUB_FUERA) } : {}),
          ...(acta.equipo_local ? { equipo_local: acta.equipo_local } : {}),
          ...(acta.equipo_visitante ? { equipo_visitante: acta.equipo_visitante } : {}),
          goles_equipo_local: parsedGoals.filter(g => g.isHome).map(g => ({ minuto: g.minuto, nombre_jugador: g.jugador, dorsal: g.dorsal, equipo: 'local', team: 'home', isHome: true, tipo_gol: g.tipoGol })),
          goles_equipo_visitante: parsedGoals.filter(g => !g.isHome).map(g => ({ minuto: g.minuto, nombre_jugador: g.jugador, dorsal: g.dorsal, equipo: 'visitante', team: 'away', isHome: false, tipo_gol: g.tipoGol })),
          tarjetas_equipo_local: parsedCards.filter(c => c.isHome).map(c => ({ minuto: c.minuto, nombre_jugador: c.jugador, dorsal: c.dorsal, equipo: 'local', team: 'home', isHome: true, isRed: c.isRed, tipo_tarjeta: c.isRed ? '101' : '0', motivo: c.motivo })),
          tarjetas_equipo_visitante: parsedCards.filter(c => !c.isHome).map(c => ({ minuto: c.minuto, nombre_jugador: c.jugador, dorsal: c.dorsal, equipo: 'visitante', team: 'away', isHome: false, isRed: c.isRed, tipo_tarjeta: c.isRed ? '101' : '0', motivo: c.motivo })),
          officialGoals: parsedGoals.map(g => ({
            minute: g.minuto,
            player: g.jugador,
            playerName: g.jugador,
            dorsal: g.dorsal,
            team: g.isHome ? 'home' : 'away',
            isHome: g.isHome,
            tipoGol: g.tipoGol
          })),
          officialCards: parsedCards.map(c => ({
            minute: c.minuto,
            player: c.jugador,
            playerName: c.jugador,
            dorsal: c.dorsal,
            team: c.isHome ? 'home' : 'away',
            isHome: c.isHome,
            isRed: c.isRed,
            type: c.isRed ? 'RED' : 'YELLOW',
            reason: c.motivo,
            motivo: c.motivo
          })),
          jugadores_equipo_local: localPlayers.length > 0 ? localPlayers : match.fcfOfficialData?.jugadores_equipo_local,
          jugadores_equipo_visitante: visPlayers.length > 0 ? visPlayers : match.fcfOfficialData?.jugadores_equipo_visitante,
          tecnicos_equipo_local: localStaff.length > 0 ? localStaff : match.fcfOfficialData?.tecnicos_equipo_local,
          tecnicos_equipo_visitante: visStaff.length > 0 ? visStaff : match.fcfOfficialData?.tecnicos_equipo_visitante,
          fcfSyncedAt: Date.now()
        } as any
      };

      await onUpdateMatch(updatedMatch);
      setImportSuccess(true);
      setTimeout(() => setImportSuccess(false), 3000);
    } catch (e) {
      console.error('Error updating match from acta:', e);
    } finally {
      setIsImporting(false);
    }
  };

  const handleCopyReport = () => {
    if (!match) return;
    const lines = [
      `=== ACTA OFICIAL PARTIDO FCF ===`,
      `Competición: ${acta.nombre_competicion || competitionName || 'Competición Oficial'}`,
      `Jornada: ${acta.JORNADA ? 'Jornada ' + acta.JORNADA : (match.eventTitle || 'Jornada')}`,
      `Fecha: ${cleanDt.dateText} ${cleanDt.timeText ? '(' + cleanDt.timeText + ')' : ''}`,
      `Lugar: ${acta.CAMPO || match.venue || match.location || (teamA as any)?.venue || 'Campo FCF'}`,
      `Equipo Arbitral: ${primaryRefereeName}`,
      `Resultado: ${teamAName} ${officialScoreA} - ${officialScoreB} ${teamBName}`,
      ``,
      `GOLES (${parsedGoals.length}):`
    ];

    if (parsedGoals.length > 0) {
      parsedGoals.forEach((g, idx) => {
        lines.push(`${idx + 1}. [${g.minuto}'] GOL de ${g.jugador} (${g.teamName}) ${g.dorsal ? '#' + g.dorsal : ''} - Marcador: ${g.scoreAtGoal} ${g.tipoGol !== 'Gol' ? '(' + g.tipoGol + ')' : ''}`);
      });
    } else {
      lines.push(`(Sin goles registrados)`);
    }

    lines.push(``, `AMONESTACIONES Y EXPULSIONES (${parsedCards.length}):`);
    if (parsedCards.length > 0) {
      parsedCards.forEach((c, idx) => {
        lines.push(`${idx + 1}. [${c.minuto}'] ${c.isRed ? 'TARJETA ROJA' : 'TARJETA AMARILLA'} - ${c.jugador} (${c.teamName}) ${c.dorsal ? '#' + c.dorsal : ''} ${c.motivo ? '• Motivo: ' + c.motivo : ''}`);
      });
    } else {
      lines.push(`(Sin tarjetas registradas)`);
    }

    if (parsedReferees.length > 0) {
      lines.push(``, `DESIGNACIÓN ARBITRAL:`);
      parsedReferees.forEach((r, idx) => {
        lines.push(`  ${idx + 1}. ${r.nombre} (${r.rol}${r.delegacion ? ' - ' + r.delegacion : ''})`);
      });
    }

    navigator.clipboard.writeText(lines.join('\n'));
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const handlePrint = () => {
    window.print();
  };

  const handleLoadManualActaUrl = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const raw = manualActaUrlInput.trim();
    if (!raw || !match) return;
    setManualUrlLoading(true);
    setManualUrlError(null);
    try {
      const isNumeric = /^\d{4,12}$/.test(raw);
      const tA = teams.find(t => t.id === match.teamAId);
      const tB = teams.find(t => t.id === match.teamBId);
      const grupIdHint = competition?.fcfGrupId || (match as any)?.grupId || (tA as any)?.fcfGroupId || (tB as any)?.fcfGroupId || '';
      const seasonRaw = competition?.fcfSeasonId || competition?.season || '';
      const temporadaHint = /^\d+$/.test(String(seasonRaw)) ? String(seasonRaw) : (String(seasonRaw).includes('2025-2026') ? '21' : '');

      const res = await fetchFcfActaRobust({
        codActa: isNumeric ? raw : ((match as any)?.codActa || undefined),
        matchUrl: !isNumeric ? raw : undefined,
        grupId: grupIdHint,
        temporadaId: temporadaHint,
        force: true,
        timeoutMs: 28000
      });
      if (res.ok && res.data) {
        setLiveActaData(res.data);
        setLiveError(null);
        setManualUrlError(null);
        if (!isNumeric) setCustomMatchUrl(raw);
        setShowManualUrlInput(false);
      } else {
        setManualUrlError(res.error || 'No se pudo cargar el acta desde ese enlace o código.');
      }
    } catch (err: any) {
      setManualUrlError(err?.message || 'Error al cargar el enlace manual.');
    } finally {
      setManualUrlLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 w-full h-full bg-zinc-950 z-[999] flex flex-col text-white overflow-hidden animate-fadeIn">
      <div className="w-full h-full bg-zinc-950 flex flex-col overflow-hidden">
        
        {/* Header Bar */}
        <div className="px-4 sm:px-6 py-4 bg-zinc-900 border-b border-zinc-800 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400 shrink-0">
              <FileText className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[10px] font-black uppercase tracking-wider text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/25">
                  Acta Oficial FCF
                </span>
                <span className="text-[10px] font-mono text-zinc-400 font-bold">
                  {acta.JORNADA && String(acta.JORNADA) !== '0' ? `Jornada ${acta.JORNADA}` : (match.eventTitle || 'Amistoso Oficial')}
                </span>
                {loadingLive && (
                  <span className="inline-flex items-center gap-1 text-[9px] font-bold text-amber-300 bg-amber-500/20 px-2 py-0.5 rounded-full">
                    <Loader2 className="w-3 h-3 animate-spin" />
                    Consultando FCF...
                  </span>
                )}
              </div>
              <h2 className="text-xs sm:text-sm font-black line-clamp-2 leading-snug break-words text-white mt-0.5">
                {acta.nombre_competicion || competitionName || 'Competición FCF'} {acta.nombre_grupo ? `• ${acta.nombre_grupo}` : ''}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={loadingLive}
              onClick={() => {
                setForceReloadNext(true);
                setRetryNonce(n => n + 1);
              }}
              className="px-2.5 py-1.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 disabled:opacity-50 text-sky-300 font-bold text-xs flex items-center gap-1.5 cursor-pointer transition-all border border-sky-500/30"
              title="Volver a descargar acta en vivo desde la FCF"
            >
              <RefreshCw className={cn("w-3.5 h-3.5", loadingLive && "animate-spin")} />
              <span className="hidden sm:inline">Actualizar FCF</span>
            </button>

            {onUpdateMatch && (
              <button
                type="button"
                onClick={handleImportActaToMatch}
                disabled={isImporting}
                className={cn(
                  "px-3 py-1.5 rounded-xl font-bold text-xs flex items-center gap-1.5 cursor-pointer transition-all border shadow-md active:scale-95",
                  importSuccess 
                    ? "bg-emerald-500 text-black border-emerald-400"
                    : "bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border-emerald-500/30"
                )}
                title="Guardar árbitro, goles y tarjetas directamente en los datos del partido"
              >
                {isImporting ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : importSuccess ? (
                  <Check className="w-3.5 h-3.5" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5" />
                )}
                <span className="hidden sm:inline">
                  {importSuccess ? '¡Guardado!' : 'Guardar en Partido'}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={handleCopyReport}
              className="px-3 py-1.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-amber-400 font-bold text-xs flex items-center gap-1.5 cursor-pointer transition-all border border-amber-500/30"
              title="Copiar informe de acta"
            >
              {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
              <span className="hidden sm:inline">{copied ? '¡Copiado!' : 'Copiar'}</span>
            </button>

            <button
              type="button"
              onClick={handlePrint}
              className="p-2 sm:px-3 sm:py-1.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 font-bold text-xs flex items-center gap-1.5 cursor-pointer transition-all border border-white/10"
              title="Imprimir acta"
            >
              <Printer className="w-4 h-4" />
              <span className="hidden sm:inline">Imprimir</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-2 text-zinc-400 hover:text-white rounded-xl bg-zinc-800 hover:bg-rose-900/50 hover:text-rose-300 transition-all cursor-pointer"
              title="Cerrar"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Content Body */}
        <div className="p-4 sm:p-6 overflow-y-auto flex-1 space-y-5 custom-scrollbar bg-zinc-950">
          {liveError && !loadingLive && (
            <div className="space-y-2.5 px-3.5 py-3 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-200 text-xs">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>{liveError}</span>
                </div>
                <div className="flex items-center gap-2 shrink-0 self-start sm:self-auto">
                  <button
                    type="button"
                    onClick={() => setShowManualUrlInput(v => !v)}
                    className="px-3 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 font-bold text-[11px] border border-white/15 flex items-center gap-1.5 cursor-pointer"
                  >
                    <Link2 className="w-3.5 h-3.5" />
                    Pegar enlace FCF
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setForceReloadNext(true);
                      setRetryNonce(n => n + 1);
                    }}
                    className="px-3 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 font-bold text-[11px] border border-amber-400/30 cursor-pointer"
                  >
                    Reintentar descarga
                  </button>
                </div>
              </div>
              {showManualUrlInput && (
                <form onSubmit={handleLoadManualActaUrl} className="pt-2 border-t border-amber-500/20 space-y-2">
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={manualActaUrlInput}
                      onChange={(e) => setManualActaUrlInput(e.target.value)}
                      placeholder="https://www.fcf.cat/ca/partit/... o código de acta"
                      className="flex-1 bg-zinc-950/90 border border-amber-500/30 rounded-xl px-3 py-1.5 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-amber-400"
                    />
                    <button
                      type="submit"
                      disabled={manualUrlLoading || !manualActaUrlInput.trim()}
                      className="px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-black font-black text-xs flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
                    >
                      {manualUrlLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
                      <span>Cargar acta</span>
                    </button>
                  </div>
                  {manualUrlError && (
                    <p className="text-[11px] text-rose-300">{manualUrlError}</p>
                  )}
                </form>
              )}
            </div>
          )}
          
          {/* View Mode Toggle: Interactive vs Pro Report Preview */}
          <div className="flex items-center justify-center p-1 bg-zinc-900 border border-white/10 rounded-2xl max-w-xs sm:max-w-sm mx-auto shadow-md shrink-0">
            <button
              type="button"
              onClick={() => setViewMode('interactive')}
              className={cn(
                "flex-1 py-1.5 sm:py-2 text-[10px] sm:text-xs font-black uppercase tracking-wider rounded-xl transition-all cursor-pointer select-none",
                viewMode === 'interactive'
                  ? "bg-amber-500 text-black shadow"
                  : "text-zinc-400 hover:text-white"
              )}
            >
              📊 Vista Interactiva
            </button>
            <button
              type="button"
              onClick={() => setViewMode('pro')}
              className={cn(
                "flex-1 py-1.5 sm:py-2 text-[10px] sm:text-xs font-black uppercase tracking-wider rounded-xl transition-all cursor-pointer select-none",
                viewMode === 'pro'
                  ? "bg-amber-500 text-black shadow"
                  : "text-zinc-400 hover:text-white"
              )}
            >
              📄 Acta Pro FManager
            </button>
          </div>

          {viewMode === 'interactive' ? (
          <>
          {/* Match Scoreboard Card */}
          <div className="bg-gradient-to-b from-zinc-900 to-zinc-950 border border-white/10 rounded-2xl sm:rounded-3xl p-4 sm:p-6 shadow-xl flex flex-col sm:flex-row items-center justify-between gap-4 relative overflow-hidden">
            
            {/* Team A */}
            <div className="flex-1 flex flex-col items-center text-center sm:items-start sm:text-left min-w-0">
              <div className="flex items-center gap-3">
                <img 
                  src={shieldA} 
                  alt={teamAName} 
                  className="w-12 h-12 sm:w-16 sm:h-16 rounded-2xl object-contain bg-zinc-900 p-1.5 border border-white/10 shadow"
                  onError={(e) => { (e.target as HTMLElement).style.display = 'none'; }}
                />
                <div>
                  <h3 className="text-sm sm:text-base font-black text-white leading-tight">
                    {teamAName}
                  </h3>
                  <span className="text-[10px] font-bold text-emerald-400 uppercase tracking-wider">Equipo Local</span>
                </div>
              </div>
            </div>

            {/* Score Center */}
            <div className="flex flex-col items-center gap-1.5 shrink-0 px-3">
              <div className="px-5 py-2 rounded-2xl bg-zinc-950 border border-amber-500/40 shadow-inner flex items-center gap-3">
                <span className="text-2xl sm:text-3xl font-black text-amber-400 font-mono tracking-wider">
                  {officialScoreA}
                </span>
                <span className="text-lg font-bold text-zinc-600">-</span>
                <span className="text-2xl sm:text-3xl font-black text-amber-400 font-mono tracking-wider">
                  {officialScoreB}
                </span>
              </div>
              <span className="text-[9px] font-bold uppercase tracking-widest text-zinc-400 bg-zinc-900 px-2.5 py-0.5 rounded-full border border-white/5">
                {acta.ESTADO && acta.ESTADO !== '1' && acta.ESTADO !== '0' ? acta.ESTADO : (match.status === 'FINISHED' || acta.ESTADO === '1' ? 'Finalizado (Oficial)' : (match.status === 'POSTPONED' ? 'Aplazado' : 'Programado'))}
              </span>
            </div>

            {/* Team B */}
            <div className="flex-1 flex flex-col items-center text-center sm:items-end sm:text-right min-w-0">
              <div className="flex items-center sm:flex-row-reverse gap-3">
                <img 
                  src={shieldB} 
                  alt={teamBName} 
                  className="w-12 h-12 sm:w-16 sm:h-16 rounded-2xl object-contain bg-zinc-900 p-1.5 border border-white/10 shadow"
                  onError={(e) => { (e.target as HTMLElement).style.display = 'none'; }}
                />
                <div>
                  <h3 className="text-sm sm:text-base font-black text-white leading-tight">
                    {teamBName}
                  </h3>
                  <span className="text-[10px] font-bold text-blue-400 uppercase tracking-wider">Equipo Visitante</span>
                </div>
              </div>
            </div>

          </div>

          {/* Match Metadata Ribbon */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div className="bg-zinc-900/60 border border-white/5 rounded-2xl p-3 flex items-center gap-3">
              <Calendar className="w-4 h-4 text-amber-400 shrink-0" />
              <div className="min-w-0">
                <span className="text-[9px] text-zinc-500 uppercase font-bold block">Fecha y Hora</span>
                <span className="text-xs font-bold text-zinc-200 truncate block">
                  {cleanDt.dateText} {cleanDt.timeText ? `• ${cleanDt.timeText}` : ''}
                </span>
              </div>
            </div>

            <div className="bg-zinc-900/60 border border-white/5 rounded-2xl p-3 flex items-center gap-3">
              <MapPin className="w-4 h-4 text-rose-400 shrink-0" />
              <div className="min-w-0">
                <span className="text-[9px] text-zinc-500 uppercase font-bold block">Campo / Pavelló</span>
                <span className="text-xs font-bold text-zinc-200 truncate block">
                  {acta.CAMPO || match.venue || match.location || (teamA as any)?.venue || 'Pabellón Oficial FCF'}
                </span>
              </div>
            </div>

            <div className="bg-zinc-900/60 border border-white/5 rounded-2xl p-3 flex items-center gap-3">
              <UserCheck className="w-4 h-4 text-cyan-400 shrink-0" />
              <div className="min-w-0">
                <span className="text-[9px] text-zinc-500 uppercase font-bold block">Árbitro Principal</span>
                <span className="text-xs font-bold text-cyan-200 truncate block">
                  {primaryRefereeName}
                </span>
              </div>
            </div>
          </div>

          {/* Navigation Tabs Selector */}
          <div className="flex items-center gap-1.5 sm:gap-2 border-b border-white/10 pb-2 overflow-x-auto">
            <button
              type="button"
              onClick={() => setActiveTab('events')}
              className={cn(
                "px-3 py-1.5 rounded-xl font-black text-xs flex items-center gap-2 transition-all cursor-pointer shrink-0",
                activeTab === 'events'
                  ? "bg-amber-500 text-black shadow-md shadow-amber-500/20"
                  : "bg-zinc-900 text-zinc-400 hover:text-white"
              )}
            >
              <Award className="w-3.5 h-3.5" />
              <span>Goles y Tarjetas</span>
              <span className="px-1.5 py-0.2 rounded-full text-[9px] bg-black/30 text-current font-mono">
                {parsedGoals.length + parsedCards.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('lineups')}
              className={cn(
                "px-3 py-1.5 rounded-xl font-black text-xs flex items-center gap-2 transition-all cursor-pointer shrink-0",
                activeTab === 'lineups'
                  ? "bg-amber-500 text-black shadow-md shadow-amber-500/20"
                  : "bg-zinc-900 text-zinc-400 hover:text-white"
              )}
            >
              <Users className="w-3.5 h-3.5" />
              <span>Alineaciones y Técnicos</span>
              <span className="px-1.5 py-0.2 rounded-full text-[9px] bg-black/30 text-current font-mono">
                {localPlayers.length + visPlayers.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('referees')}
              className={cn(
                "px-3 py-1.5 rounded-xl font-black text-xs flex items-center gap-2 transition-all cursor-pointer shrink-0",
                activeTab === 'referees'
                  ? "bg-amber-500 text-black shadow-md shadow-amber-500/20"
                  : "bg-zinc-900 text-zinc-400 hover:text-white"
              )}
            >
              <UserCheck className="w-3.5 h-3.5" />
              <span>Equipo Arbitral</span>
              <span className="px-1.5 py-0.2 rounded-full text-[9px] bg-black/30 text-current font-mono">
                {parsedReferees.length || 1}
              </span>
            </button>

            {(localSubs.length > 0 || visSubs.length > 0) && (
              <button
                type="button"
                onClick={() => setActiveTab('subs')}
                className={cn(
                  "px-3 py-1.5 rounded-xl font-black text-xs flex items-center gap-2 transition-all cursor-pointer shrink-0",
                  activeTab === 'subs'
                    ? "bg-amber-500 text-black shadow-md shadow-amber-500/20"
                    : "bg-zinc-900 text-zinc-400 hover:text-white"
                )}
              >
                <ArrowRightLeft className="w-3.5 h-3.5" />
                <span>Sustituciones</span>
              </button>
            )}
          </div>

          {/* TAB 1: Events (Goles y Tarjetas) */}
          {activeTab === 'events' && (
            <div className="space-y-4">
              {/* GOALS SECTION */}
              <div className="bg-zinc-900/40 border border-white/10 rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between border-b border-white/5 pb-2">
                  <div className="flex items-center gap-2">
                    <span className="text-base">⚽</span>
                    <h4 className="text-xs font-black text-white uppercase tracking-wider">Goles del Encuentro</h4>
                  </div>
                  <span className="text-[10px] text-zinc-400 font-mono font-bold">
                    Total: {parsedGoals.length}
                  </span>
                </div>

                {parsedGoals.length > 0 ? (
                  <div className="space-y-2">
                    {parsedGoals.map((g, idx) => (
                      <div 
                        key={`goal_${idx}`}
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 p-2.5 rounded-xl bg-zinc-900 border border-white/5 text-xs transition-all hover:border-white/10"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="px-2 py-0.5 rounded bg-zinc-950 font-mono font-bold text-amber-400 text-xs border border-white/5 shrink-0">
                            {g.minuto}&apos;
                          </span>
                          <span className="font-black text-white uppercase truncate">
                            {g.jugador}
                          </span>
                          {g.dorsal && (
                            <span className="px-1.5 py-0.2 rounded text-[10px] font-mono font-bold bg-zinc-800 text-amber-300 shrink-0">
                              #{g.dorsal}
                            </span>
                          )}
                          {g.tipoGol !== 'Gol' && (
                            <span className="px-1.5 py-0.2 rounded text-[9px] font-black uppercase bg-amber-500/20 text-amber-300 border border-amber-500/30 shrink-0">
                              {g.tipoGol}
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-2 shrink-0 self-end sm:self-auto">
                          <span className={cn(
                            "px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider",
                            g.isHome ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30" : "bg-blue-500/20 text-blue-300 border border-blue-500/30"
                          )}>
                            {g.teamName}
                          </span>
                          {g.scoreAtGoal && (
                            <span className="px-2.5 py-0.5 rounded-lg bg-zinc-950 text-amber-400 font-mono font-black text-xs border border-amber-500/40">
                              {g.scoreAtGoal}
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-5 text-zinc-500 text-xs italic">
                    Sin goles registrados en el acta oficial de este encuentro.
                  </div>
                )}
              </div>

              {/* CARDS SECTION */}
              <div className="bg-zinc-900/40 border border-white/10 rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between border-b border-white/5 pb-2">
                  <div className="flex items-center gap-2">
                    <span className="text-base">🟨</span>
                    <h4 className="text-xs font-black text-white uppercase tracking-wider">Amonestaciones y Expulsiones</h4>
                  </div>
                  <span className="text-[10px] text-zinc-400 font-mono font-bold">
                    Total: {parsedCards.length}
                  </span>
                </div>

                {parsedCards.length > 0 ? (
                  <div className="space-y-2">
                    {parsedCards.map((c, idx) => (
                      <div 
                        key={`card_${idx}`}
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-2.5 rounded-xl bg-zinc-900 border border-white/5 text-xs transition-all hover:border-white/10"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className={cn(
                            "px-2 py-0.5 rounded font-mono font-bold text-xs border shrink-0",
                            c.isRed ? "bg-red-500/20 text-red-300 border-red-500/40" : "bg-amber-400/20 text-amber-300 border-amber-400/40"
                          )}>
                            {c.minuto}&apos;
                          </span>
                          <span className="font-black text-white uppercase truncate">
                            {c.jugador}
                          </span>
                          {c.dorsal && (
                            <span className="px-1.5 py-0.2 rounded text-[10px] font-mono font-bold bg-zinc-800 text-amber-300 shrink-0">
                              #{c.dorsal}
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-2 shrink-0 self-end sm:self-auto">
                          <span className={cn(
                            "px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider",
                            c.isHome ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30" : "bg-blue-500/20 text-blue-300 border border-blue-500/30"
                          )}>
                            {c.teamName}
                          </span>
                          <span className={cn(
                            "px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider",
                            c.isRed ? "bg-red-600 text-white shadow-sm" : "bg-amber-400 text-black shadow-sm"
                          )}>
                            {c.isRed ? 'Roja' : 'Amarilla'}
                          </span>
                        </div>

                        {c.motivo && (
                          <p className="text-[10px] text-zinc-400 italic w-full pl-8 border-t border-white/5 pt-1 mt-1">
                            Motivo: {c.motivo}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-5 text-zinc-500 text-xs italic">
                    Sin amonestaciones registradas en el acta oficial de este encuentro.
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 2: Official Lineups & Technical Staff */}
          {activeTab === 'lineups' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              
              {/* Local Team Lineup */}
              <div className="bg-zinc-900/50 border border-white/10 rounded-2xl p-4 space-y-3">
                <div className="flex items-center gap-2 border-b border-white/10 pb-2">
                  <img src={shieldA} alt={teamAName} className="w-6 h-6 object-contain" />
                  <h4 className="text-xs font-black text-white truncate">{teamAName}</h4>
                  <span className="text-[10px] text-emerald-400 font-bold ml-auto uppercase bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">
                    Local ({localPlayers.length})
                  </span>
                </div>

                {/* Players List */}
                <div className="space-y-1.5 max-h-72 overflow-y-auto pr-1 custom-scrollbar text-xs">
                  {localPlayers.map((p: any, idx: number) => (
                    <div key={`lp_${idx}`} className="flex items-center justify-between p-2 rounded-lg bg-zinc-900 border border-white/5">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="w-5 text-center font-mono font-bold text-amber-400 shrink-0">
                          {p.dorsal || p.number || '—'}
                        </span>
                        <span className="font-bold text-white uppercase truncate">{p.nombre || p.name || 'Jugador/a'}</span>
                      </div>
                      <div className="flex items-center gap-1 shrink-0 text-[10px]">
                        {(p.portero === 1 || p.portero === '1' || p.isGoalkeeper) && (
                          <span className="px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-300 font-black">POR</span>
                        )}
                        {(p.capitan === 1 || p.capitan === '1' || p.isCaptain) && (
                          <span className="px-1.5 py-0.2 rounded bg-yellow-500/20 text-yellow-300 font-black">C</span>
                        )}
                        {(p.titular === 1 || p.titular === '1' || p.isStarter) ? (
                          <span className="text-emerald-400 font-bold">Titular</span>
                        ) : (
                          <span className="text-zinc-500">Suplente</span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Local Technical Staff */}
                {localStaff.length > 0 && (
                  <div className="pt-2 border-t border-white/10 space-y-1.5">
                    <span className="text-[10px] font-black uppercase text-amber-400 tracking-wider block">Cuerpo Técnico:</span>
                    <div className="space-y-1">
                      {localStaff.map((s: any, sIdx: number) => (
                        <div key={`ls_${sIdx}`} className="p-1.5 rounded bg-zinc-950 border border-white/5 text-[11px] flex items-center justify-between gap-2">
                          <span className="font-bold text-zinc-200 uppercase truncate">{s.nombre || s.name}</span>
                          <span className="text-[9px] font-bold text-amber-300/80 shrink-0 bg-amber-500/10 px-1.5 py-0.2 rounded">
                            {s.tipo_nombre || s.cargo || s.carrec || 'Cuerpo Técnico'}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Visitor Team Lineup */}
              <div className="bg-zinc-900/50 border border-white/10 rounded-2xl p-4 space-y-3">
                <div className="flex items-center gap-2 border-b border-white/10 pb-2">
                  <img src={shieldB} alt={teamBName} className="w-6 h-6 object-contain" />
                  <h4 className="text-xs font-black text-white truncate">{teamBName}</h4>
                  <span className="text-[10px] text-blue-400 font-bold ml-auto uppercase bg-blue-500/10 px-2 py-0.5 rounded border border-blue-500/20">
                    Visitante ({visPlayers.length})
                  </span>
                </div>

                {/* Players List */}
                <div className="space-y-1.5 max-h-72 overflow-y-auto pr-1 custom-scrollbar text-xs">
                  {visPlayers.map((p: any, idx: number) => (
                    <div key={`vp_${idx}`} className="flex items-center justify-between p-2 rounded-lg bg-zinc-900 border border-white/5">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="w-5 text-center font-mono font-bold text-amber-400 shrink-0">
                          {p.dorsal || p.number || '—'}
                        </span>
                        <span className="font-bold text-white uppercase truncate">{p.nombre || p.name || 'Jugador/a'}</span>
                      </div>
                      <div className="flex items-center gap-1 shrink-0 text-[10px]">
                        {(p.portero === 1 || p.portero === '1' || p.isGoalkeeper) && (
                          <span className="px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-300 font-black">POR</span>
                        )}
                        {(p.capitan === 1 || p.capitan === '1' || p.isCaptain) && (
                          <span className="px-1.5 py-0.2 rounded bg-yellow-500/20 text-yellow-300 font-black">C</span>
                        )}
                        {(p.titular === 1 || p.titular === '1' || p.isStarter) ? (
                          <span className="text-emerald-400 font-bold">Titular</span>
                        ) : (
                          <span className="text-zinc-500">Suplente</span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Visitor Technical Staff */}
                {visStaff.length > 0 && (
                  <div className="pt-2 border-t border-white/10 space-y-1.5">
                    <span className="text-[10px] font-black uppercase text-amber-400 tracking-wider block">Cuerpo Técnico:</span>
                    <div className="space-y-1">
                      {visStaff.map((s: any, sIdx: number) => (
                        <div key={`vs_${sIdx}`} className="p-1.5 rounded bg-zinc-950 border border-white/5 text-[11px] flex items-center justify-between gap-2">
                          <span className="font-bold text-zinc-200 uppercase truncate">{s.nombre || s.name}</span>
                          <span className="text-[9px] font-bold text-amber-300/80 shrink-0 bg-amber-500/10 px-1.5 py-0.2 rounded">
                            {s.tipo_nombre || s.cargo || s.carrec || 'Cuerpo Técnico'}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

            </div>
          )}

          {/* TAB 3: Referees & Match Officials Details */}
          {activeTab === 'referees' && (
            <div className="bg-zinc-900/40 border border-white/10 rounded-2xl p-4 space-y-4">
              <div className="flex items-center justify-between border-b border-white/5 pb-2">
                <div className="flex items-center gap-2">
                  <UserCheck className="w-4 h-4 text-cyan-400" />
                  <h4 className="text-xs font-black text-white uppercase tracking-wider">Designación Arbitral Oficial FCF</h4>
                </div>
                <span className="text-[10px] font-mono text-zinc-400 font-bold">
                  {parsedReferees.length} Árbitros
                </span>
              </div>

              {parsedReferees.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {parsedReferees.map((r, idx) => (
                    <div key={`ref_${idx}`} className="p-3.5 rounded-2xl bg-zinc-900 border border-white/5 flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-cyan-500/15 border border-cyan-500/30 text-cyan-400 flex items-center justify-center font-black text-sm shrink-0">
                        {idx + 1}
                      </div>
                      <div className="min-w-0 flex-1">
                        <span className="text-xs font-black text-white block uppercase truncate">{r.nombre}</span>
                        <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                          <span className="text-[10px] text-cyan-300 font-bold bg-cyan-500/10 px-2 py-0.2 rounded border border-cyan-500/20">
                            {r.rol}
                          </span>
                          {r.delegacion && (
                            <span className="text-[10px] text-zinc-400 font-medium">
                              Delegación: {r.delegacion}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-4 rounded-xl bg-zinc-900 border border-white/5 text-xs text-zinc-300 flex items-center gap-2">
                  <UserCheck className="w-4 h-4 text-cyan-400 shrink-0" />
                  <span>Árbitro Principal: <strong>{primaryRefereeName}</strong></span>
                </div>
              )}

              {/* Extra Delegate Info if provided */}
              {(acta.CODDELEGADO_CAMPO || acta.CODDELEGADO_CASA || acta.CODDELEGADO_FUERA) && (
                <div className="p-3 rounded-xl bg-zinc-950 border border-white/5 text-[11px] text-zinc-400 space-y-1">
                  <span className="font-bold text-amber-400 uppercase block">Delegados de Partido:</span>
                  {acta.CODDELEGADO_CAMPO && <div>• Delegado de Campo: #{acta.CODDELEGADO_CAMPO}</div>}
                  {acta.CODDELEGADO_CASA && <div>• Delegado Equipo Local: #{acta.CODDELEGADO_CASA}</div>}
                  {acta.CODDELEGADO_FUERA && <div>• Delegado Equipo Visitante: #{acta.CODDELEGADO_FUERA}</div>}
                </div>
              )}
            </div>
          )}

          {/* TAB 4: Substitutions */}
          {activeTab === 'subs' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-zinc-900/40 border border-white/10 rounded-2xl p-4 space-y-3">
                <h4 className="text-xs font-black text-emerald-400 uppercase tracking-wider border-b border-white/5 pb-2">
                  Sustituciones {teamAName}
                </h4>
                {localSubs.length > 0 ? (
                  <div className="space-y-1.5 text-xs">
                    {localSubs.map((s: any, idx: number) => (
                      <div key={idx} className="p-2 rounded-lg bg-zinc-900 border border-white/5 flex items-center justify-between">
                        <span className="font-mono text-amber-400 font-bold">{s.minuto}&apos;</span>
                        <div className="text-right">
                          <div className="text-emerald-400 font-bold">Entra: {s.entra || s.jugador_entra}</div>
                          <div className="text-rose-400 font-medium">Sale: {s.sale || s.jugador_sale}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-zinc-500 italic">Sin sustituciones registradas en el acta.</p>
                )}
              </div>

              <div className="bg-zinc-900/40 border border-white/10 rounded-2xl p-4 space-y-3">
                <h4 className="text-xs font-black text-blue-400 uppercase tracking-wider border-b border-white/5 pb-2">
                  Sustituciones {teamBName}
                </h4>
                {visSubs.length > 0 ? (
                  <div className="space-y-1.5 text-xs">
                    {visSubs.map((s: any, idx: number) => (
                      <div key={idx} className="p-2 rounded-lg bg-zinc-900 border border-white/5 flex items-center justify-between">
                        <span className="font-mono text-amber-400 font-bold">{s.minuto}&apos;</span>
                        <div className="text-right">
                          <div className="text-emerald-400 font-bold">Entra: {s.entra || s.jugador_entra}</div>
                          <div className="text-rose-400 font-medium">Sale: {s.sale || s.jugador_sale}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-zinc-500 italic">Sin sustituciones registradas en el acta.</p>
                )}
              </div>
            </div>
          )}
          </>
          ) : (
            /* viewMode === 'pro' White-Paper Pro Layout */
            <div 
              id="fcf-pro-report-content"
              className="w-full max-w-[820px] mx-auto bg-white rounded-2xl border border-zinc-200 shadow-2xl text-zinc-900 font-sans p-6 sm:p-8 space-y-6 box-border animate-in fade-in"
            >
              {/* Report Title */}
              <div className="border-b border-zinc-200 pb-3 text-center">
                <div className="flex items-center justify-between text-[10px] text-zinc-400 font-bold uppercase tracking-wider mb-2">
                  <div className="flex items-center gap-1.5 text-emerald-800">
                    <FileText size={14} className="shrink-0" />
                    <span>Acta Oficial Pro • Futsal Pro Manager</span>
                  </div>
                  <span className="font-mono text-zinc-500">
                    {acta.FECHA || match.date || new Date().toLocaleDateString()}
                  </span>
                </div>
                <h1 className="text-xl sm:text-2xl font-black text-zinc-950 tracking-wider uppercase text-center">
                  ACTA OFICIAL DE PARTIDO
                </h1>
                <p className="text-xs text-zinc-500 font-medium uppercase tracking-wide mt-1">
                  Federació Catalana de Futbol • Futbol Sala
                </p>
              </div>

              {/* Competition Metadata */}
              <div className="bg-zinc-50 rounded-xl p-4 border border-zinc-200 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs font-medium text-zinc-800">
                <div className="space-y-1">
                  <div>
                    <span className="text-[10px] text-zinc-400 uppercase font-bold block">Competición</span>
                    <span className="font-black text-zinc-950">{acta.nombre_competicion || competitionName || 'Liga FCF'}</span>
                  </div>
                  {acta.nombre_grupo && (
                    <div>
                      <span className="text-[10px] text-zinc-400 uppercase font-bold block">Grupo</span>
                      <span className="font-black text-zinc-950">{acta.nombre_grupo}</span>
                    </div>
                  )}
                  <div>
                    <span className="text-[10px] text-zinc-400 uppercase font-bold block">Temporada</span>
                    <span className="font-black text-zinc-950">{acta.temporada || competition?.season || '2026-2027'}</span>
                  </div>
                </div>

                <div className="space-y-1">
                  <div>
                    <span className="text-[10px] text-zinc-400 uppercase font-bold block">Pabellón / Sede</span>
                    <span className="font-black text-zinc-950">{acta.CAMPO || match.venue || match.location || (teamA as any)?.venue || 'Pabellón Oficial'}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-zinc-400 uppercase font-bold block">Fecha y Hora</span>
                    <span className="font-black text-zinc-950">{cleanDt.dateText} {cleanDt.timeText ? `• ${cleanDt.timeText}` : ''}</span>
                  </div>
                  {acta.JORNADA && (
                    <div>
                      <span className="text-[10px] text-zinc-400 uppercase font-bold block">Jornada</span>
                      <span className="font-black text-zinc-950 font-mono">Jornada {acta.JORNADA}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Scoreboard Block */}
              <div className="border border-zinc-200 rounded-2xl p-4 bg-zinc-50/50 flex items-center justify-between gap-4">
                <div className="text-center flex-1 min-w-0 flex flex-col items-center">
                  <img 
                    src={shieldA} 
                    alt={teamAName} 
                    className="w-14 h-14 object-contain mb-1.5 p-1 bg-white border border-zinc-200 rounded-xl"
                    onError={(e) => { (e.target as HTMLElement).style.display = 'none'; }}
                  />
                  <p className="text-xs sm:text-sm font-extrabold text-zinc-950 truncate max-w-full">
                    {teamAName}
                  </p>
                  <span className="text-[8px] font-black uppercase text-zinc-500 tracking-wider">Local</span>
                </div>

                <div className="text-center px-4 flex flex-col items-center justify-center shrink-0">
                  <div className="text-3xl sm:text-4xl md:text-5xl font-black flex items-center justify-center gap-3 text-zinc-950 tracking-tight leading-none">
                    <span>{officialScoreA}</span>
                    <span className="text-zinc-300 font-light">-</span>
                    <span>{officialScoreB}</span>
                  </div>
                  <span className="text-[9px] font-bold text-zinc-500 uppercase tracking-widest mt-2 bg-white px-2 py-0.5 rounded border border-zinc-200">
                    {acta.ESTADO && acta.ESTADO !== '1' && acta.ESTADO !== '0' ? acta.ESTADO : 'FINALIZADO'}
                  </span>
                </div>

                <div className="text-center flex-1 min-w-0 flex flex-col items-center">
                  <img 
                    src={shieldB} 
                    alt={teamBName} 
                    className="w-14 h-14 object-contain mb-1.5 p-1 bg-white border border-zinc-200 rounded-xl"
                    onError={(e) => { (e.target as HTMLElement).style.display = 'none'; }}
                  />
                  <p className="text-xs sm:text-sm font-extrabold text-zinc-950 truncate max-w-full">
                    {teamBName}
                  </p>
                  <span className="text-[8px] font-black uppercase text-zinc-500 tracking-wider">Visitante</span>
                </div>
              </div>

              {/* Side-By-Side Lineups Section */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
                {/* Local Roster */}
                <div className="space-y-3">
                  <div className="flex items-center gap-1.5 border-b border-zinc-200 pb-1.5">
                    <div className="w-2.5 h-2.5 rounded-full bg-emerald-600" />
                    <h3 className="text-xs font-black uppercase tracking-wider text-zinc-950">
                      Alineación Local: {teamAName}
                    </h3>
                  </div>

                  <div className="space-y-1.5">
                    <p className="text-[9px] font-bold uppercase text-zinc-400">Titulares (Starters)</p>
                    {localPlayers.filter(isStarterActaPlayer).length > 0 ? (
                      <div className="space-y-1 text-xs">
                        {localPlayers.filter(isStarterActaPlayer).map((p: any, idx: number) => (
                          <div key={idx} className="flex items-center justify-between py-1 px-2 bg-zinc-50 rounded border border-zinc-200/60">
                            <div className="flex items-center gap-2">
                              <span className="font-mono font-black text-zinc-600 w-5">#{p.dorsal || p.number || '—'}</span>
                              <span className="font-bold text-zinc-900">{p.nombre || p.name}</span>
                            </div>
                            <div className="flex items-center gap-1">
                              {isCaptainActaPlayer(p) && <span className="text-[8px] font-black text-amber-700 bg-amber-100 border border-amber-300 px-1 rounded">C</span>}
                              {isGkActaPlayer(p) && <span className="text-[8px] font-black text-blue-700 bg-blue-100 border border-blue-300 px-1 rounded">GK</span>}
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-[10px] text-zinc-400 italic">No especificados en el acta.</p>
                    )}
                  </div>

                  <div className="space-y-1.5 pt-1">
                    <p className="text-[9px] font-bold uppercase text-zinc-400">Suplentes (Bench)</p>
                    {localPlayers.filter((p: any) => !isStarterActaPlayer(p)).length > 0 ? (
                      <div className="space-y-1 text-xs">
                        {localPlayers.filter((p: any) => !isStarterActaPlayer(p)).map((p: any, idx: number) => (
                          <div key={idx} className="flex items-center gap-2 py-1 px-2 bg-zinc-50/50 rounded border border-zinc-200/40">
                            <span className="font-mono font-bold text-zinc-500 w-5">#{p.dorsal || p.number || '—'}</span>
                            <span className="text-zinc-800">{p.nombre || p.name}</span>
                            {isCaptainActaPlayer(p) && <span className="text-[8px] font-black text-amber-700 bg-amber-100 border border-amber-300 px-1 rounded ml-auto">C</span>}
                            {isGkActaPlayer(p) && <span className="text-[8px] font-black text-blue-700 bg-blue-100 border border-blue-300 px-1 rounded ml-auto">GK</span>}
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-[10px] text-zinc-400 italic">No especificados en el acta o plantilla vacía.</p>
                    )}
                  </div>

                  {localStaff.length > 0 && (
                    <div className="space-y-1.5 pt-2">
                      <p className="text-[9px] font-bold uppercase text-zinc-400">Cuerpo Técnico</p>
                      <div className="space-y-1 text-xs">
                        {localStaff.map((s: any, idx: number) => (
                          <div key={idx} className="py-1 px-2 bg-zinc-50 rounded flex items-center justify-between text-[11px] border border-zinc-200/50">
                            <span className="font-medium text-zinc-800">{s.nombre || s.name}</span>
                            <span className="text-[9px] font-black uppercase text-zinc-500">{s.cargo || s.role || 'Asistente'}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Visitor Roster */}
                <div className="space-y-3">
                  <div className="flex items-center gap-1.5 border-b border-zinc-200 pb-1.5">
                    <div className="w-2.5 h-2.5 rounded-full bg-blue-600" />
                    <h3 className="text-xs font-black uppercase tracking-wider text-zinc-950">
                      Alineación Visitante: {teamBName}
                    </h3>
                  </div>

                  <div className="space-y-1.5">
                    <p className="text-[9px] font-bold uppercase text-zinc-400">Titulares (Starters)</p>
                    {visPlayers.filter(isStarterActaPlayer).length > 0 ? (
                      <div className="space-y-1 text-xs">
                        {visPlayers.filter(isStarterActaPlayer).map((p: any, idx: number) => (
                          <div key={idx} className="flex items-center justify-between py-1 px-2 bg-zinc-50 rounded border border-zinc-200/60">
                            <div className="flex items-center gap-2">
                              <span className="font-mono font-black text-zinc-600 w-5">#{p.dorsal || p.number || '—'}</span>
                              <span className="font-bold text-zinc-900">{p.nombre || p.name}</span>
                            </div>
                            <div className="flex items-center gap-1">
                              {isCaptainActaPlayer(p) && <span className="text-[8px] font-black text-amber-700 bg-amber-100 border border-amber-300 px-1 rounded">C</span>}
                              {isGkActaPlayer(p) && <span className="text-[8px] font-black text-blue-700 bg-blue-100 border border-blue-300 px-1 rounded">GK</span>}
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-[10px] text-zinc-400 italic">No especificados en el acta.</p>
                    )}
                  </div>

                  <div className="space-y-1.5 pt-1">
                    <p className="text-[9px] font-bold uppercase text-zinc-400">Suplentes (Bench)</p>
                    {visPlayers.filter((p: any) => !isStarterActaPlayer(p)).length > 0 ? (
                      <div className="space-y-1 text-xs">
                        {visPlayers.filter((p: any) => !isStarterActaPlayer(p)).map((p: any, idx: number) => (
                          <div key={idx} className="flex items-center gap-2 py-1 px-2 bg-zinc-50/50 rounded border border-zinc-200/40">
                            <span className="font-mono font-bold text-zinc-500 w-5">#{p.dorsal || p.number || '—'}</span>
                            <span className="text-zinc-800">{p.nombre || p.name}</span>
                            {isCaptainActaPlayer(p) && <span className="text-[8px] font-black text-amber-700 bg-amber-100 border border-amber-300 px-1 rounded ml-auto">C</span>}
                            {isGkActaPlayer(p) && <span className="text-[8px] font-black text-blue-700 bg-blue-100 border border-blue-300 px-1 rounded ml-auto">GK</span>}
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-[10px] text-zinc-400 italic">No especificados en el acta o plantilla vacía.</p>
                    )}
                  </div>

                  {visStaff.length > 0 && (
                    <div className="space-y-1.5 pt-2">
                      <p className="text-[9px] font-bold uppercase text-zinc-400">Cuerpo Técnico</p>
                      <div className="space-y-1 text-xs">
                        {visStaff.map((s: any, idx: number) => (
                          <div key={idx} className="py-1 px-2 bg-zinc-50 rounded flex items-center justify-between text-[11px] border border-zinc-200/50">
                            <span className="font-medium text-zinc-800">{s.nombre || s.name}</span>
                            <span className="text-[9px] font-black uppercase text-zinc-500">{s.cargo || s.role || 'Asistente'}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Goals Chronology Table */}
              <div className="space-y-3 pt-3 border-t border-zinc-200">
                <div className="flex items-center gap-1.5">
                  <Award size={16} className="text-emerald-700" />
                  <h3 className="text-xs font-black uppercase tracking-wider text-zinc-950">
                    Goles Oficiales Registrados
                  </h3>
                </div>

                {parsedGoals.length > 0 ? (
                  <div className="border border-zinc-200 rounded-xl overflow-hidden text-xs">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-zinc-50 border-b border-zinc-200 text-zinc-500 font-bold">
                          <th className="p-2.5 font-mono text-center w-12">Min</th>
                          <th className="p-2.5">Equipo</th>
                          <th className="p-2.5">Jugador</th>
                          <th className="p-2.5 text-center w-16">Dorsal</th>
                          <th className="p-2.5 text-right pr-4 w-24">Resultado</th>
                        </tr>
                      </thead>
                      <tbody>
                        {parsedGoals.map((g, idx) => (
                          <tr key={idx} className="border-b border-zinc-100 hover:bg-zinc-50/50 text-zinc-800">
                            <td className="p-2.5 font-mono font-bold text-center text-amber-700">{g.minuto}&apos;</td>
                            <td className="p-2.5 font-extrabold uppercase text-[10px] tracking-wider text-zinc-900">
                              <span className={cn(
                                "px-1.5 py-0.5 rounded",
                                g.isHome ? "bg-emerald-50 text-emerald-800 border border-emerald-100" : "bg-blue-50 text-blue-800 border border-blue-100"
                              )}>
                                {g.isHome ? 'LOCAL' : 'VISITANTE'}
                              </span>
                            </td>
                            <td className="p-2.5 font-semibold">{g.jugador}</td>
                            <td className="p-2.5 font-mono text-center text-zinc-500 font-bold">#{g.dorsal}</td>
                            <td className="p-2.5 font-mono font-extrabold text-right pr-4 text-zinc-950">{g.scoreAtGoal || '-'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="text-xs text-zinc-500 italic">No hay goles registrados en este partido.</p>
                )}
              </div>

              {/* Cards Chronology Table */}
              <div className="space-y-3 pt-3 border-t border-zinc-200">
                <div className="flex items-center gap-1.5">
                  <AlertTriangle size={16} className="text-yellow-600" />
                  <h3 className="text-xs font-black uppercase tracking-wider text-zinc-950">
                    Amonestaciones y Sanciones
                  </h3>
                </div>

                {parsedCards.length > 0 ? (
                  <div className="border border-zinc-200 rounded-xl overflow-hidden text-xs">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-zinc-50 border-b border-zinc-200 text-zinc-500 font-bold">
                          <th className="p-2.5 font-mono text-center w-12">Min</th>
                          <th className="p-2.5">Equipo</th>
                          <th className="p-2.5">Miembro</th>
                          <th className="p-2.5 text-center w-16">Dorsal</th>
                          <th className="p-2.5 text-right pr-4">Tarjeta</th>
                        </tr>
                      </thead>
                      <tbody>
                        {parsedCards.map((c, idx) => (
                          <tr key={idx} className="border-b border-zinc-100 hover:bg-zinc-50/50 text-zinc-800">
                            <td className="p-2.5 font-mono font-bold text-center text-amber-700">{c.minuto}&apos;</td>
                            <td className="p-2.5 font-extrabold uppercase text-[10px] tracking-wider text-zinc-900">
                              <span className={cn(
                                "px-1.5 py-0.5 rounded",
                                c.team === 'local' ? "bg-emerald-50 text-emerald-800 border border-emerald-100" : "bg-blue-50 text-blue-800 border border-blue-100"
                              )}>
                                {c.team === 'local' ? 'LOCAL' : 'VISITANTE'}
                              </span>
                            </td>
                            <td className="p-2.5 font-semibold">{c.jugador}</td>
                            <td className="p-2.5 font-mono text-center text-zinc-500 font-bold">{c.dorsal ? `#${c.dorsal}` : '-'}</td>
                            <td className="p-2.5 text-right pr-4 font-bold">
                              <span className={cn(
                                "px-2 py-0.5 rounded text-[9px] uppercase tracking-wider inline-block",
                                !c.isRed ? "bg-yellow-100 text-yellow-800 border border-yellow-300" : "bg-red-100 text-red-800 border border-red-300"
                              )}>
                                {c.isRed ? 'Roja' : 'Amarilla'}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="text-xs text-zinc-500 italic">No hay amonestaciones registradas en este partido.</p>
                )}
              </div>

              {/* Referees & Field Officials Section */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-zinc-200">
                <div className="space-y-1.5">
                  <p className="text-[10px] font-black uppercase text-zinc-400 tracking-wider">Equipo Arbitral Oficial</p>
                  <div className="bg-zinc-50 border border-zinc-200 rounded-xl p-3 text-xs space-y-1.5">
                    <div className="flex items-center justify-between py-0.5">
                      <span className="text-zinc-500">Árbitro Principal:</span>
                      <span className="font-extrabold text-zinc-900">{primaryRefereeName}</span>
                    </div>
                    {parsedReferees.filter(r => r.rol !== 'Árbitro Principal').map((r, idx) => (
                      <div key={idx} className="flex items-center justify-between py-0.5 border-t border-zinc-200/50 pt-1">
                        <span className="text-zinc-500">{r.rol || 'Árbitro'}:</span>
                        <span className="font-bold text-zinc-900">{r.nombre}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <p className="text-[10px] font-black uppercase text-zinc-400 tracking-wider">Delegados del Partido</p>
                  <div className="bg-zinc-50 border border-zinc-200 rounded-xl p-3 text-xs space-y-1.5">
                    {acta.CODDELEGADO_CAMPO && (
                      <div className="flex items-center justify-between py-0.5">
                        <span className="text-zinc-500">Delegado de Campo:</span>
                        <span className="font-bold text-zinc-900">#{acta.CODDELEGADO_CAMPO}</span>
                      </div>
                    )}
                    {acta.CODDELEGADO_CASA && (
                      <div className="flex items-center justify-between py-0.5 border-t border-zinc-200/40 pt-1">
                        <span className="text-zinc-500">Delegado Local:</span>
                        <span className="font-bold text-zinc-900">#{acta.CODDELEGADO_CASA}</span>
                      </div>
                    )}
                    {acta.CODDELEGADO_FUERA && (
                      <div className="flex items-center justify-between py-0.5 border-t border-zinc-200/40 pt-1">
                        <span className="text-zinc-500">Delegado Visitante:</span>
                        <span className="font-bold text-zinc-900">#{acta.CODDELEGADO_FUERA}</span>
                      </div>
                    )}
                    {!(acta.CODDELEGADO_CAMPO || acta.CODDELEGADO_CASA || acta.CODDELEGADO_FUERA) && (
                      <p className="text-zinc-400 italic">No especificados en el acta.</p>
                    )}
                  </div>
                </div>
              </div>

              {/* Document Footer */}
              <div className="text-center text-[9px] text-zinc-400 pt-3 border-t border-zinc-200 font-mono">
                Documento generado por Futsal Pro Manager • {new Date().toLocaleString()}
              </div>
            </div>
          )}

        </div>

      </div>
    </div>
  );
};
