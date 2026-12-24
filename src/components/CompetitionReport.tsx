import React, { useMemo, useState, useEffect } from 'react';
import { Competition, Team, Match, getTeamDisplayName, FcfScorer, Player, getGoogleMapsUrl, getCleanClubName } from '../types';
import { Trophy, Calendar, ChevronLeft, ChevronRight, ArrowUp, ArrowDown, Minus, Coffee, AlertTriangle, Shield, Flame, AlertCircle, Loader2, MapPin, Clock } from 'lucide-react';
import { cn, formatMatchDate } from '../lib/utils';
import { formatFcfShieldUrl, FCF_ALL_CATALAN_CLUBS } from '../lib/fcfLookup';
import { fetchFcfActaRobust, runBatchedActaDownloads, extractMatchActaHints } from '../lib/fcfActaFetch';

const getMatchVenue = (matchItem: Match, localTeam?: any): string => {
  if (matchItem.location && matchItem.location.trim()) return matchItem.location.trim();
  if ((matchItem as any).venue && (matchItem as any).venue.trim()) return (matchItem as any).venue.trim();
  if ((matchItem as any).campo && (matchItem as any).campo.trim()) return (matchItem as any).campo.trim();
  if (localTeam?.venue && localTeam.venue.trim()) return localTeam.venue.trim();
  if ((localTeam as any)?.streetAddress && (localTeam as any).streetAddress.trim()) return (localTeam as any).streetAddress.trim();
  if (localTeam) {
    const cleanHome = getCleanClubName(localTeam.name || '').toLowerCase();
    const catalogClub = FCF_ALL_CATALAN_CLUBS.find(c => 
      (localTeam.fcfClubCode && c.fcfClubCode === localTeam.fcfClubCode) ||
      (localTeam.fcfClubId && c.fcfClubCode === localTeam.fcfClubId) ||
      (cleanHome && c.name.toLowerCase().includes(cleanHome))
    );
    if (catalogClub?.venue && catalogClub.venue.trim()) return catalogClub.venue.trim();
  }
  return '';
};

interface CompetitionReportProps {
  comp: Competition;
  teams: Team[];
  matches: Match[];
  players?: Player[];
}

interface TeamStanding {
  team: Team;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  gf: number;
  ga: number;
  gd: number;
  points: number;
  pointsInJornada: number;
  prevPosition: number;
  currentPosition: number;
  sanction?: string | number;
}

interface JornadaCardEvent {
  matchId: string;
  minute?: number;
  playerName: string;
  dorsal?: string;
  teamName: string;
  team?: Team;
  type: 'YELLOW' | 'RED';
  reason?: string;
  isHome?: boolean;
  cId?: string;
  rawCardId?: string;
}

const safeLower = (val: any): string => (typeof val === 'string' ? val.trim().toLowerCase() : '');

const isPlaceholder = (nameStr?: string) => {
  if (!nameStr) return true;
  const l = nameStr.toLowerCase().trim();
  return (
    l === '' ||
    l === 'jugador amonestado' ||
    l === 'jugador' ||
    l === 'amonestado' ||
    l === 'jugador local' ||
    l === 'jugador visitante' ||
    l === 'jugador/a' ||
    l === 'tarjeta' ||
    l === 'tarjeta amarilla' ||
    l === 'tarjeta roja' ||
    l.startsWith('amonestado (')
  );
};

export const CompetitionReport: React.FC<CompetitionReportProps> = ({ comp, teams, matches, players }) => {
  const safeTeams = useMemo(() => (Array.isArray(teams) ? teams.filter(Boolean) : []), [teams]);
  const safeCompMatches = useMemo(() => {
    if (!Array.isArray(matches)) return [];
    return matches.filter(m => m && m.competitionId === comp?.id);
  }, [matches, comp?.id]);

  const getMatchJornadaNumber = (m: Match): number => {
    if ((m as any).jornada && Number((m as any).jornada)) return Number((m as any).jornada);
    if ((m as any).round && Number((m as any).round)) return Number((m as any).round);
    const title = m?.eventTitle || '';
    const match = title.match(/\b(?:jornada|j)\s*(\d+)\b/i) || title.match(/\d+/);
    return match ? parseInt(match[1] || match[0], 10) : 1;
  };

  // Extract all available jornadas
  const jornadas = useMemo(() => {
    const jSet = new Set<number>();
    safeCompMatches.forEach(m => {
      jSet.add(getMatchJornadaNumber(m));
    });
    const list = Array.from(jSet).sort((a, b) => a - b);
    return list.length > 0 ? list : [1];
  }, [safeCompMatches]);

  // Find latest played jornada as default
  const defaultJornada = useMemo(() => {
    for (let i = jornadas.length - 1; i >= 0; i--) {
      const jNum = jornadas[i];
      const jMatches = safeCompMatches.filter(m => getMatchJornadaNumber(m) === jNum);
      if (jMatches.some(m => m.status === 'FINISHED' || (m.scoreA !== undefined && m.scoreB !== undefined))) {
        return jNum;
      }
    }
    return jornadas[0] || 1;
  }, [jornadas, safeCompMatches]);

  const [selectedJornada, setSelectedJornada] = useState<number>(defaultJornada);

  // Category in header: single category for all teams
  const reportCategory = useMemo(() => {
    if (comp?.category && typeof comp.category === 'string' && comp.category.trim()) return comp.category.trim();
    if (comp?.competitiveDivision && typeof comp.competitiveDivision === 'string' && comp.competitiveDivision.trim()) return comp.competitiveDivision.trim();
    if (comp?.division && typeof comp.division === 'string' && comp.division.trim()) return comp.division.trim();
    const teamWithCat = safeTeams.find(t => t?.category && typeof t.category === 'string' && t.category.trim());
    if (teamWithCat?.category) return teamWithCat.category.trim();
    const matchWithCat = safeCompMatches.find(m => m?.competitionCategory && typeof m.competitionCategory === 'string' && m.competitionCategory.trim());
    if (matchWithCat?.competitionCategory) return matchWithCat.competitionCategory.trim();
    return '';
  }, [comp, safeTeams, safeCompMatches]);

  // Teams participating in this competition
  const participatingTeams = useMemo(() => {
    const tMap = new Map<string, Team>();

    (comp?.participatingTeamIds || []).forEach(tid => {
      const t = safeTeams.find(team => team?.id === tid);
      if (t) tMap.set(t.id, t);
    });

    safeCompMatches.forEach(m => {
      if (m.teamAId) {
        let t = safeTeams.find(team => team?.id === m.teamAId);
        if (!t && m.teamAName) {
          t = {
            id: m.teamAId,
            name: m.teamAName,
            category: comp?.category || 'Senior',
            isRival: true,
            logoUrl: formatFcfShieldUrl(m.teamAName),
            primaryColor: '#3b82f6',
            secondaryColor: '#1e293b'
          } as Team;
        }
        if (t) tMap.set(t.id, t);
      }
      if (m.teamBId) {
        let t = safeTeams.find(team => team?.id === m.teamBId);
        if (!t && m.teamBName) {
          t = {
            id: m.teamBId,
            name: m.teamBName,
            category: comp?.category || 'Senior',
            isRival: true,
            logoUrl: formatFcfShieldUrl(m.teamBName),
            primaryColor: '#ef4444',
            secondaryColor: '#1e293b'
          } as Team;
        }
        if (t) tMap.set(t.id, t);
      }
    });
    return Array.from(tMap.values()).filter(Boolean);
  }, [safeCompMatches, safeTeams, comp]);

  // Matches of selected jornada
  const matchesInJornada = useMemo(() => {
    return safeCompMatches.filter(m => getMatchJornadaNumber(m) === selectedJornada);
  }, [safeCompMatches, selectedJornada]);

  // Live match actas cache for this jornada (identical endpoint & query to FcfMatchReportModal)
  const [actasByMatchId, setActasByMatchId] = useState<Record<string, any>>({});
  const [loadingActas, setLoadingActas] = useState(false);

  useEffect(() => {
    let cancelled = false;

    const loadActas = async () => {
      const matchesToLoad = matchesInJornada.filter(m => {
        if (!m) return false;
        if (actasByMatchId[m.id]) return false;
        return true;
      });

      if (matchesToLoad.length === 0) return;

      setLoadingActas(true);
      const newActas: Record<string, any> = {};

      await runBatchedActaDownloads(
        matchesToLoad || [],
        async (m) => {
          if (cancelled) return;
          const hints = extractMatchActaHints(m, safeTeams, comp);
          if (!hints.codActa && !hints.matchUrl) return;

          try {
            const res = await fetchFcfActaRobust({
              codActa: hints.codActa,
              matchUrl: hints.matchUrl,
              grupId: hints.grupId,
              clubId: hints.clubId,
              teamCode: hints.teamCode,
              temporadaId: hints.temporadaId,
              timeoutMs: 24000,
              shouldAbort: () => cancelled
            });
            if (!cancelled && res.ok && res.data) {
              newActas[m.id] = res.data;
              const resolvedCod = hints.codActa || res.data?.acta?.CODACTA || res.data?.CODACTA;
              if (resolvedCod) newActas[String(resolvedCod)] = res.data;
            }
            if (!res.ok) {
              return { throttled: res.retryable, circuitOpen: res.circuitOpen, retryAfterMs: res.retryAfterMs };
            }
          } catch (err) {
            console.warn('Could not load acta for match', m.id, err);
          }
        },
        3,
        150,
        () => cancelled
      );

      if (!cancelled && Object.keys(newActas).length > 0) {
        setActasByMatchId(prev => ({ ...prev, ...newActas }));
      }
      if (!cancelled) {
        setLoadingActas(false);
      }
    };

    loadActas();

    return () => {
      cancelled = true;
    };
  }, [matchesInJornada, selectedJornada]);

  // Compute standings up to a specific jornada
  const computeStandingsUpTo = (maxJornada: number) => {
    const records = new Map<string, {
      played: number;
      won: number;
      drawn: number;
      lost: number;
      gf: number;
      ga: number;
      points: number;
    }>();

    participatingTeams.forEach(t => {
      records.set(t.id, { played: 0, won: 0, drawn: 0, lost: 0, gf: 0, ga: 0, points: 0 });
    });

    safeCompMatches.forEach(m => {
      const jNum = getMatchJornadaNumber(m);
      if (jNum > maxJornada) return;

      const isFinished = m.status === 'FINISHED' || (m.scoreA !== undefined && m.scoreB !== undefined);
      if (!isFinished || m.isRestDay || m.status === 'REST' || m.isPostponed || m.status === 'POSTPONED') return;

      const sA = m.scoreA ?? 0;
      const sB = m.scoreB ?? 0;

      const recA = records.get(m.teamAId);
      const recB = records.get(m.teamBId);

      if (recA) {
        recA.played += 1;
        recA.gf += sA;
        recA.ga += sB;
        if (sA > sB) {
          recA.won += 1;
          recA.points += 3;
        } else if (sA === sB) {
          recA.drawn += 1;
          recA.points += 1;
        } else {
          recA.lost += 1;
        }
      }

      if (recB) {
        recB.played += 1;
        recB.gf += sB;
        recB.ga += sA;
        if (sB > sA) {
          recB.won += 1;
          recB.points += 3;
        } else if (sA === sB) {
          recB.drawn += 1;
          recB.points += 1;
        } else {
          recB.lost += 1;
        }
      }
    });

    const list = participatingTeams.map(team => {
      const r = records.get(team.id) || { played: 0, won: 0, drawn: 0, lost: 0, gf: 0, ga: 0, points: 0 };
      const gd = r.gf - r.ga;
      return {
        team,
        ...r,
        gd
      };
    });

    list.sort((a, b) => {
      if (b.points !== a.points) return b.points - a.points;
      if (b.gd !== a.gd) return b.gd - a.gd;
      if (b.gf !== a.gf) return b.gf - a.gf;
      return (a.team?.name || '').localeCompare(b.team?.name || '');
    });

    return list;
  };

  // Standings after current jornada and standings before current jornada
  const { currentStandings } = useMemo(() => {
    const after = computeStandingsUpTo(selectedJornada);
    const before = selectedJornada > 1 ? computeStandingsUpTo(selectedJornada - 1) : [];

    const prevPosMap = new Map<string, number>();
    before.forEach((row, idx) => {
      if (row.team?.id) prevPosMap.set(row.team.id, idx + 1);
    });

    const prevPointsMap = new Map<string, number>();
    before.forEach(row => {
      if (row.team?.id) prevPointsMap.set(row.team.id, row.points);
    });

    const fcfSanctionMap = new Map<string, string | number>();
    if (comp?.fcfStandings && Array.isArray(comp.fcfStandings)) {
      comp.fcfStandings.forEach(row => {
        if (row && row.sanction && row.sanction !== '0' && row.sanction !== 0) {
          const tName = safeLower(row.teamName);
          if (tName) fcfSanctionMap.set(tName, row.sanction);
        }
      });
    }

    const merged: TeamStanding[] = after.map((row, idx) => {
      const teamId = row.team?.id || `team_${idx}`;
      const prevPos = prevPosMap.get(teamId) ?? (idx + 1);
      const prevPts = prevPointsMap.get(teamId) ?? 0;
      const gained = selectedJornada === 1 ? row.points : Math.max(0, row.points - prevPts);
      const tName = safeLower(row.team?.name);
      const sanction = tName ? fcfSanctionMap.get(tName) : undefined;

      return {
        team: row.team,
        played: row.played,
        won: row.won,
        drawn: row.drawn,
        lost: row.lost,
        gf: row.gf,
        ga: row.ga,
        gd: row.gd,
        points: row.points,
        pointsInJornada: gained,
        prevPosition: prevPos,
        currentPosition: idx + 1,
        sanction
      };
    });

    return { currentStandings: merged };
  }, [selectedJornada, safeCompMatches, participatingTeams, comp?.fcfStandings]);

  // Cards and disciplinary information for the selected jornada
  const { cardsInJornada, yellowCardsCount, redCardsCount } = useMemo(() => {
    const list: JornadaCardEvent[] = [];

    matchesInJornada.forEach(m => {
      if (!m) return;
      const teamA = safeTeams.find(t => t && t.id === m.teamAId);
      const teamB = safeTeams.find(t => t && t.id === m.teamBId);
      const nameA = teamA ? getTeamDisplayName(teamA) : (m as any).teamAName || 'Local';
      const nameB = teamB ? getTeamDisplayName(teamB) : (m as any).teamBName || 'Visitante';

      // 1. Official FCF cards (directly from live acta or stored match acta)
      const codActa = (m as any)?.codActa || 
        (m as any)?.CODACTA || 
        (m as any)?.fcfActaId ||
        (m as any)?.actaId ||
        (m as any)?.fcfMatchId ||
        (m as any)?.fcfOfficialData?.codActa || 
        ((m as any)?.fcfOfficialData?.officialActaUrl ? (m as any).fcfOfficialData.officialActaUrl.match(/\d{5,12}/)?.[0] : null) ||
        ((m as any)?.actaUrl ? (m as any).actaUrl.match(/\d{5,12}/)?.[0] : null) ||
        (m?.id && /^\d{5,12}$/.test(m.id) ? m.id : null) ||
        (m?.id ? String(m.id).match(/\d{5,12}/)?.[0] : null);

      const liveActa = actasByMatchId[m.id] || (codActa ? actasByMatchId[codActa] : undefined);
      const acta = liveActa?.data || liveActa || m.fcfOfficialData || (m as any).acta || (m as any).fcfData || {};

      const locPeople = [
        ...(acta.jugadores_equipo_local || []),
        ...(acta.localPlayers || []),
        ...(acta.equipo_local?.jugadores || []),
        ...(acta.homeTeam?.players || []),
        ...(acta.homeTeam?.starters || []),
        ...(acta.homeTeam?.substitutes || []),
        ...(acta.tecnicos_equipo_local || []),
        ...(acta.oficiales_equipo_local || []),
        ...(acta.homeTeam?.staff || []),
        ...((m as any).jugadores_equipo_local || []),
        ...((m as any).lineupDetailsA || [])
      ];

      const visPeople = [
        ...(acta.jugadores_equipo_visitante || []),
        ...(acta.visPlayers || []),
        ...(acta.equipo_visitante?.jugadores || []),
        ...(acta.awayTeam?.players || []),
        ...(acta.awayTeam?.starters || []),
        ...(acta.awayTeam?.substitutes || []),
        ...(acta.tecnicos_equipo_visitante || []),
        ...(acta.oficiales_equipo_visitante || []),
        ...(acta.awayTeam?.staff || []),
        ...((m as any).jugadores_equipo_visitante || []),
        ...((m as any).lineupDetailsB || [])
      ];

      // Build dedicated player resolution map for this match
      const playerMap = new Map<string, { name: string; dorsal: string; isHome: boolean }>();

      locPeople.forEach((p: any) => {
        if (!p) return;
        const pName = (p.nombre || p.name || p.nom || p.label || p.NOMBRE || p.NOM || '').trim();
        const pDorsal = String(p.dorsal || p.number || '').trim();
        const ids = [p.id, p.id_jugador, p.codjugador, p.id_persona, p.playerId, p.code, p.id_tecnico, p.id_oficial, p.licencia, p.cod_licencia].filter(Boolean);
        ids.forEach(id => playerMap.set(String(id), { name: pName, dorsal: pDorsal, isHome: true }));
        if (pDorsal) playerMap.set(`home_dorsal_${pDorsal}`, { name: pName, dorsal: pDorsal, isHome: true });
      });

      visPeople.forEach((p: any) => {
        if (!p) return;
        const pName = (p.nombre || p.name || p.nom || p.label || p.NOMBRE || p.NOM || '').trim();
        const pDorsal = String(p.dorsal || p.number || '').trim();
        const ids = [p.id, p.id_jugador, p.codjugador, p.id_persona, p.playerId, p.code, p.id_tecnico, p.id_oficial, p.licencia, p.cod_licencia].filter(Boolean);
        ids.forEach(id => playerMap.set(String(id), { name: pName, dorsal: pDorsal, isHome: false }));
        if (pDorsal) playerMap.set(`away_dorsal_${pDorsal}`, { name: pName, dorsal: pDorsal, isHome: false });
      });

      if (Array.isArray(players)) {
        players.forEach((p: any) => {
          if (p && p.id && (p.teamId === m.teamAId || p.teamId === m.teamBId)) {
            const isHome = p.teamId === m.teamAId;
            const pName = (p.name || p.nombre || '').trim();
            const pDorsal = String(p.number || p.dorsal || '').trim();
            playerMap.set(String(p.id), { name: pName, dorsal: pDorsal, isHome });
            if (pDorsal) playerMap.set(`${isHome ? 'home' : 'away'}_dorsal_${pDorsal}`, { name: pName, dorsal: pDorsal, isHome });
          }
        });
      }

      if (Array.isArray((teamA as any)?.players)) {
        (teamA as any).players.forEach((p: any) => {
          const pName = (p.name || p.nombre || '').trim();
          const pDorsal = String(p.number || p.dorsal || '').trim();
          if (p && p.id) playerMap.set(String(p.id), { name: pName, dorsal: pDorsal, isHome: true });
          if (pDorsal) playerMap.set(`home_dorsal_${pDorsal}`, { name: pName, dorsal: pDorsal, isHome: true });
        });
      }

      if (Array.isArray((teamB as any)?.players)) {
        (teamB as any).players.forEach((p: any) => {
          const pName = (p.name || p.nombre || '').trim();
          const pDorsal = String(p.number || p.dorsal || '').trim();
          if (p && p.id) playerMap.set(String(p.id), { name: pName, dorsal: pDorsal, isHome: false });
          if (pDorsal) playerMap.set(`away_dorsal_${pDorsal}`, { name: pName, dorsal: pDorsal, isHome: false });
        });
      }

      const localCards = acta.tarjetas_equipo_local || acta.tarjetas_local || acta.tarjetasLocal || acta.targetes_local || [];
      const visCards = acta.tarjetas_equipo_visitante || acta.tarjetas_visitante || acta.tarjetasVisitante || acta.targetes_visitant || [];
      const combinedCards = acta.tarjetas || acta.cards || acta.tarjetes || m.fcfOfficialData?.officialCards || [];

      const processCardItem = (cardItem: any, isAway: boolean) => {
        if (!cardItem) return;
        const isRed = cardItem.cardType === 'RED' || cardItem.type === 'RED' || cardItem.tipo_tarjeta === '101' || cardItem.tipo_tarjeta === '102' || cardItem.tipo_tarjeta === '200' || cardItem.segunda_amarilla === '1' || /roja|vermell|red/i.test(cardItem.tarjeta || cardItem.targeta || cardItem.tipo || '');
        const minute = parseInt(cardItem.minuto || cardItem.minut || cardItem.minute || '0') || 0;
        const assignedTeam = isAway ? teamB : teamA;
        const tName = assignedTeam ? getTeamDisplayName(assignedTeam) : (isAway ? nameB : nameA);
        
        const cId = String(cardItem.id_jugador || cardItem.id || cardItem.playerId || cardItem.codjugador || cardItem.id_persona || '').trim();
        let dorsal = String(cardItem.dorsal || cardItem.numero || cardItem.number || '').trim();

        const pInfo = (cId ? playerMap.get(cId) : undefined) ||
                      (dorsal ? playerMap.get(`${isAway ? 'away' : 'home'}_dorsal_${dorsal}`) : undefined);

        if (!dorsal && pInfo?.dorsal) {
          dorsal = pInfo.dorsal;
        }

        let rawP = cardItem.playerName || cardItem.nombre_jugador || cardItem.jugador || cardItem.player || cardItem.nombre || cardItem.name || pInfo?.name || '';
        if (typeof rawP === 'object' && rawP !== null) {
          rawP = rawP.nombre || rawP.nom || rawP.name || rawP.NOMBRE || '';
        }
        let pName = String(rawP).trim();
        if (pName === '[object Object]') pName = '';

        if (isPlaceholder(pName)) {
          if (pInfo?.name && !isPlaceholder(pInfo.name)) {
            pName = pInfo.name;
          }
        }

        // Search roster directly if still not found
        if (isPlaceholder(pName)) {
          const roster = isAway ? visPeople : locPeople;
          if (cId) {
            const foundP = roster.find((p: any) => {
              if (!p) return false;
              const ids = [p.id, p.id_jugador, p.codjugador, p.id_persona, p.playerId, p.code, p.id_tecnico, p.id_oficial, p.licencia].filter(Boolean).map(String);
              return ids.includes(cId);
            });
            if (foundP) {
              const role = foundP.tipo_nombre || foundP.cargo || foundP.carrec;
              const baseName = (foundP.nombre || foundP.name || foundP.nom || foundP.NOMBRE || foundP.NOM || '').trim();
              pName = role ? `${baseName} (${role})` : baseName;
              if (!dorsal && (foundP.dorsal || foundP.number)) dorsal = String(foundP.dorsal || foundP.number);
            }
          }
          if (isPlaceholder(pName) && dorsal) {
            const foundByD = roster.find((p: any) => p && String(p.dorsal || p.number || '').trim() === dorsal);
            if (foundByD) {
              pName = (foundByD.nombre || foundByD.name || foundByD.nom || foundByD.NOMBRE || foundByD.NOM || '').trim();
            }
          }
        }

        // Check if player name is present in note / motivo (e.g. "(MUÑOZ TKACHUK, HUGO)")
        if (isPlaceholder(pName) && (cardItem.motivo || cardItem.motiu || cardItem.reason || cardItem.notes)) {
          const matchParens = String(cardItem.motivo || cardItem.motiu || cardItem.reason || cardItem.notes).match(/\(([^)]+)\)/);
          if (matchParens && matchParens[1] && matchParens[1].length > 3 && !/minuto|fase|parte|grup|acta/i.test(matchParens[1])) {
            pName = matchParens[1].trim();
          }
        }

        // Clean up redundant team names in parens from the player name string
        if (pName) {
          pName = pName.replace(new RegExp(`\\s*\\(${tName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\)`, 'gi'), '')
                       .replace(/\s*\((Local|Visitante|Casa|Fuera)\)/gi, '')
                       .trim();
        }

        if (isPlaceholder(pName)) {
          if (dorsal) {
            pName = `Jugador #${dorsal}`;
          } else {
            pName = isAway ? `Jugador (${nameB})` : `Jugador (${nameA})`;
          }
        }

        const candidateCard = {
          matchId: m.id,
          minute,
          playerName: pName,
          dorsal,
          teamName: tName,
          team: assignedTeam,
          type: (isRed ? 'RED' : 'YELLOW') as 'RED' | 'YELLOW',
          reason: String(cardItem.motivo || cardItem.motiu || cardItem.reason || cardItem.notes || '').trim(),
          isHome: !isAway,
          cId,
          rawCardId: String(cardItem.id_tarjeta || cardItem.id || cardItem.codacta_tarjeta || '').trim()
        };

        // Deduplicate cards: robust match by player, dorsal, or card ID within the same match regardless of team label or minute discrepancy
        const existingIdx = list.findIndex(existing => {
          if (existing.matchId !== candidateCard.matchId) return false;
          if (existing.type !== candidateCard.type) return false;

          const minDiff = Math.abs((existing.minute || 0) - (candidateCard.minute || 0));
          if (minDiff > 3 && (existing.minute || 0) > 0 && (candidateCard.minute || 0) > 0) return false;

          if (existing.rawCardId && candidateCard.rawCardId && existing.rawCardId === candidateCard.rawCardId) return true;
          if (existing.cId && candidateCard.cId && existing.cId === candidateCard.cId) return true;
          if (existing.dorsal && candidateCard.dorsal && existing.dorsal === candidateCard.dorsal) return true;

          const normExisting = (existing.playerName || '').toLowerCase().replace(/[^a-z0-9]/g, '');
          const normCandidate = (candidateCard.playerName || '').toLowerCase().replace(/[^a-z0-9]/g, '');
          const existIsPlaceholder = isPlaceholder(existing.playerName);
          const candIsPlaceholder = isPlaceholder(candidateCard.playerName);

          if (!existIsPlaceholder && !candIsPlaceholder) {
            if (normExisting === normCandidate) return true;
            const wordsE = existing.playerName.toLowerCase().split(/[\s,]+/).filter(w => w.length > 2);
            const wordsC = candidateCard.playerName.toLowerCase().split(/[\s,]+/).filter(w => w.length > 2);
            if (wordsE.length >= 2 && wordsC.length >= 2) {
              if (wordsC.every(w => wordsE.includes(w)) || wordsE.every(w => wordsC.includes(w))) return true;
            }
          }

          return true; // Same match and type with close minute -> deduplicate as same card event
        });

        if (existingIdx >= 0) {
          // Merge rich details into existing card instead of pushing a duplicate
          const existing = list[existingIdx];
          if (isPlaceholder(existing.playerName) && !isPlaceholder(candidateCard.playerName)) {
            existing.playerName = candidateCard.playerName;
          }
          // Prefer non-generic team name
          const existingIsGeneric = !existing.teamName || /^(local|visitante|casa|fuera)$/i.test(existing.teamName) || existing.teamName === nameA || existing.teamName === nameB;
          const candidateIsGeneric = !candidateCard.teamName || /^(local|visitante|casa|fuera)$/i.test(candidateCard.teamName) || candidateCard.teamName === nameA || candidateCard.teamName === nameB;
          if (existingIsGeneric && !candidateIsGeneric) {
            existing.teamName = candidateCard.teamName;
            existing.team = candidateCard.team;
            existing.isHome = candidateCard.isHome;
          }
          if (!existing.dorsal && candidateCard.dorsal) {
            existing.dorsal = candidateCard.dorsal;
          }
          if (!existing.reason && candidateCard.reason) {
            existing.reason = candidateCard.reason;
          } else if (candidateCard.reason && candidateCard.reason.length > existing.reason.length) {
            existing.reason = candidateCard.reason;
          }
          if (candidateCard.type === 'RED') {
            existing.type = 'RED';
          }
          if (!existing.cId && candidateCard.cId) {
            existing.cId = candidateCard.cId;
          }
          if (!existing.rawCardId && candidateCard.rawCardId) {
            existing.rawCardId = candidateCard.rawCardId;
          }
          if ((existing.minute === 0 || existing.minute === undefined) && candidateCard.minute) {
            existing.minute = candidateCard.minute;
          }
          return;
        }

        list.push(candidateCard);
      };

      const hasSeparateTeamCards = (Array.isArray(localCards) && localCards.length > 0) || (Array.isArray(visCards) && visCards.length > 0);

      if (hasSeparateTeamCards) {
        if (Array.isArray(localCards)) localCards.forEach((c: any) => processCardItem(c, false));
        if (Array.isArray(visCards)) visCards.forEach((c: any) => processCardItem(c, true));
      } else if (Array.isArray(combinedCards) && combinedCards.length > 0) {
        combinedCards.forEach((c: any) => {
          if (!c) return;
          const isAway = c.team === 'away' || c.isHome === false || c.teamSide === 'away' || c.equipo === 'visitante' || c.equipo === '2';
          processCardItem(c, isAway);
        });
      } else if (m.events && Array.isArray(m.events)) {
        // Fallback: match recorded events
        m.events.forEach((evItem: any) => {
          if (!evItem) return;
          if (evItem.type === 'YELLOW_CARD' || evItem.type === 'RED_CARD') {
            const isAway = evItem.teamId === m.teamBId || evItem.teamSide === 'away' || (teamB && evItem.teamId === teamB.id);
            processCardItem(evItem, isAway);
          }
        });
      }
    });

    // Safeguard deduplication pass: eliminate any remaining identical cards for the same player at the same minute
    const finalCards: typeof list = [];
    for (const card of list) {
      const isDuplicate = finalCards.some(existing => {
        if (existing.matchId !== card.matchId) return false;
        if (existing.type !== card.type) return false;
        const minDiff = Math.abs((existing.minute || 0) - (card.minute || 0));
        if (minDiff > 3 && (existing.minute || 0) > 0 && (card.minute || 0) > 0) return false;

        if (card.rawCardId && existing.rawCardId && card.rawCardId === existing.rawCardId) return true;
        if (card.cId && existing.cId && card.cId === existing.cId) return true;
        if (card.dorsal && existing.dorsal && card.dorsal === existing.dorsal) return true;

        const n1 = (card.playerName || '').toLowerCase().replace(/[^a-z0-9]/g, '');
        const n2 = (existing.playerName || '').toLowerCase().replace(/[^a-z0-9]/g, '');
        if (n1 && n2 && !isPlaceholder(card.playerName) && !isPlaceholder(existing.playerName)) {
          if (n1 === n2) return true;
          const words1 = card.playerName.toLowerCase().split(/[\s,]+/).filter(w => w.length > 2);
          const words2 = existing.playerName.toLowerCase().split(/[\s,]+/).filter(w => w.length > 2);
          if (words1.length >= 2 && words2.length >= 2) {
            if (words1.every(w => words2.includes(w)) || words2.every(w => words1.includes(w))) return true;
          }
        }
        return true; // deduplicate same match and type within close minute
      });

      if (!isDuplicate) {
        finalCards.push(card);
      }
    }

    // Sort cards by teamName, playerName, and then chronologically by minute
    finalCards.sort((a, b) => a.teamName.localeCompare(b.teamName) || a.playerName.localeCompare(b.playerName) || (a.minute || 0) - (b.minute || 0));

    const yellows = finalCards.filter(c => c.type === 'YELLOW').length;
    const reds = finalCards.filter(c => c.type === 'RED').length;

    return { cardsInJornada: finalCards, yellowCardsCount: yellows, redCardsCount: reds };
  }, [matchesInJornada, safeTeams, actasByMatchId, players]);

  // Standings sanctions (deductions)
  const federativeSanctions = useMemo(() => {
    if (!comp?.fcfStandings || !Array.isArray(comp.fcfStandings)) return [];
    return comp.fcfStandings.filter(s => s && s.sanction && s.sanction !== '0' && s.sanction !== 0);
  }, [comp?.fcfStandings]);

  // Helpers to resolve player dorsal number for Pichichi table
  const normalizeReportName = (str: string) => {
    return (str || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  };

  const reportNameMatches = (nameA?: string, nameB?: string) => {
    if (!nameA || !nameB) return false;
    const a = normalizeReportName(nameA);
    const b = normalizeReportName(nameB);
    if (!a || !b) return false;
    if (a === b) return true;

    if (nameA.includes(',')) {
      const parts = nameA.split(',').map(p => p.trim());
      if (parts.length === 2) {
        const reordered = normalizeReportName(`${parts[1]} ${parts[0]}`);
        if (reordered === b) return true;
      }
    }
    if (nameB.includes(',')) {
      const parts = nameB.split(',').map(p => p.trim());
      if (parts.length === 2) {
        const reordered = normalizeReportName(`${parts[1]} ${parts[0]}`);
        if (reordered === a) return true;
      }
    }

    const wordsA = a.split(' ').filter(w => w.length > 2);
    const wordsB = b.split(' ').filter(w => w.length > 2);
    if (wordsA.length >= 2 && wordsB.length >= 2) {
      const matchesCount = wordsA.filter(w => wordsB.includes(w)).length;
      if (matchesCount >= Math.min(wordsA.length, wordsB.length) && matchesCount >= 2) {
        return true;
      }
    }
    return false;
  };

  const resolveReportScorerDorsal = (
    scorerName: string,
    scorerTeamName?: string,
    scorerTeamCode?: string,
    directDorsal?: string | number
  ): string | undefined => {
    if (directDorsal !== undefined && directDorsal !== null && String(directDorsal).trim() !== '' && String(directDorsal).trim() !== '0') {
      return String(directDorsal).trim();
    }

    if (players && players.length > 0) {
      const cleanTeam = normalizeReportName(scorerTeamName || '');
      const matchedTeam = safeTeams.find(t => {
        if (!t) return false;
        if (scorerTeamCode && (t.fcfTeamId === scorerTeamCode || (t as any).codequipo === scorerTeamCode)) return true;
        const tNorm = normalizeReportName(t.name || '');
        return tNorm && cleanTeam && (tNorm === cleanTeam || tNorm.includes(cleanTeam) || cleanTeam.includes(tNorm));
      });

      if (matchedTeam) {
        const teamPlayer = players.find(p => p.teamId === matchedTeam.id && (reportNameMatches(p.name, scorerName) || (p.alias && reportNameMatches(p.alias, scorerName))));
        if (teamPlayer && teamPlayer.number !== undefined && teamPlayer.number !== null) {
          return String(teamPlayer.number);
        }
      }

      const anyPlayer = players.find(p => reportNameMatches(p.name, scorerName) || (p.alias && reportNameMatches(p.alias, scorerName)));
      if (anyPlayer && anyPlayer.number !== undefined && anyPlayer.number !== null) {
        return String(anyPlayer.number);
      }
    }

    for (const m of safeCompMatches) {
      if (!m) continue;
      if (m.events && Array.isArray(m.events)) {
        for (const ev of m.events) {
          if (ev && ev.playerName && reportNameMatches(ev.playerName, scorerName)) {
            if (ev.dorsal && String(ev.dorsal).trim() && String(ev.dorsal).trim() !== '0') {
              return String(ev.dorsal).trim();
            }
            if (ev.playerId && players) {
              const pl = players.find(p => p.id === ev.playerId);
              if (pl && pl.number !== undefined && pl.number !== null) return String(pl.number);
            }
          }
        }
      }
      if (m.fcfOfficialData?.officialGoals && Array.isArray(m.fcfOfficialData.officialGoals)) {
        for (const og of m.fcfOfficialData.officialGoals) {
          const ogName = (og.scorerName || (og as any).nombre_jugador || (og as any).player || (og as any).name || '').trim();
          if (ogName && reportNameMatches(ogName, scorerName)) {
            const d = (og as any).dorsal || (og as any).dorsal_jugador || (og as any).numero || (og as any).num;
            if (d && String(d).trim() && String(d).trim() !== '0') return String(d).trim();
          }
        }
      }
      const officialRosters = [
        ...(m.fcfOfficialData?.jugadores_equipo_local || []),
        ...(m.fcfOfficialData?.jugadores_equipo_visitante || [])
      ];
      for (const pl of officialRosters) {
        const plName = (pl.nombre_jugador || pl.nombre || pl.jugador || pl.name || '').trim();
        if (plName && reportNameMatches(plName, scorerName)) {
          const d = pl.dorsal || pl.numero || pl.num || pl.dorsal_jugador;
          if (d && String(d).trim() && String(d).trim() !== '0') return String(d).trim();
        }
      }
    }

    return undefined;
  };

  // Scorers ranking (Pichichi)
  const scorersList = useMemo(() => {
    // 1. If official FCF scorers exist, use them
    if (comp?.fcfGoleadores && Array.isArray(comp.fcfGoleadores) && comp.fcfGoleadores.length > 0) {
      return (comp.fcfGoleadores || []).map((gItem: any) => {
        const pName = (gItem?.name || gItem?.nombre_jugador || gItem?.jugador || gItem?.nombre || 'Goleador').trim();
        const tName = (gItem?.teamName || gItem?.nombre_equipo || gItem?.equip || '').trim();
        const gNameLower = safeLower(tName);
        const teamObj = safeTeams.find(t => t && safeLower(t.name) === gNameLower);
        const directDorsal = gItem?.dorsal || gItem?.numero || gItem?.number || gItem?.dorsal_jugador;
        const dorsal = resolveReportScorerDorsal(pName, tName, gItem?.teamCode, directDorsal);
        return {
          name: pName,
          teamName: tName,
          team: teamObj,
          goals: parseInt(gItem?.goals || gItem?.goles || gItem?.gols || '0') || 0,
          penalties: parseInt(gItem?.penalties || gItem?.penalti || gItem?.penals || '0') || 0,
          played: gItem?.played || gItem?.total,
          escudo: gItem?.escudo,
          dorsal
        };
      });
    }

    // 2. Otherwise calculate dynamically from all competition matches
    const map = new Map<string, {
      name: string;
      teamName: string;
      team?: Team;
      goals: number;
      penalties: number;
      played?: number;
      escudo?: string;
      dorsal?: string;
    }>();

    safeCompMatches.forEach(m => {
      if (!m) return;
      const teamA = safeTeams.find(t => t && t.id === m.teamAId);
      const teamB = safeTeams.find(t => t && t.id === m.teamBId);

      // FCF Official goals
      if (m.fcfOfficialData?.officialGoals && Array.isArray(m.fcfOfficialData.officialGoals)) {
        m.fcfOfficialData.officialGoals.forEach((goalItem: any) => {
          if (!goalItem) return;
          const pName = (goalItem.scorerName || goalItem.nombre_jugador || goalItem.jugador || goalItem.playerName || goalItem.player || goalItem.nombre || goalItem.name || 'Goleador').trim();
          const isAwayGoal = goalItem.team === 'away' || goalItem.isHome === false || goalItem.teamSide === 'away';
          const fallbackTeam = isAwayGoal ? teamB : teamA;
          const tName = (goalItem.teamName || goalItem.nombre_equipo || (fallbackTeam ? getTeamDisplayName(fallbackTeam) : 'Equipo')).trim();
          const key = `${safeLower(pName)}__${safeLower(tName)}`;
          const existing = map.get(key) || {
            name: pName,
            teamName: tName,
            team: safeTeams.find(t => t && t.name && safeLower(t.name).includes(safeLower(tName))),
            goals: 0,
            penalties: 0,
            dorsal: (goalItem.dorsal || (goalItem as any).dorsal_jugador || (goalItem as any).numero) ? String(goalItem.dorsal || (goalItem as any).dorsal_jugador || (goalItem as any).numero).trim() : undefined
          };
          existing.goals += (parseInt(goalItem.goals || goalItem.goles || goalItem.gols || '1') || 1);
          if (goalItem.isPenalty || goalItem.tipo_gol === '102') existing.penalties += 1;
          if (!existing.dorsal && (goalItem.dorsal || (goalItem as any).dorsal_jugador || (goalItem as any).numero)) {
            existing.dorsal = String(goalItem.dorsal || (goalItem as any).dorsal_jugador || (goalItem as any).numero).trim();
          }
          map.set(key, existing);
        });
      } else if (m.events && Array.isArray(m.events)) {
        // In-app goals
        m.events.forEach((evItem: any) => {
          if (!evItem) return;
          if (evItem.type === 'GOAL') {
            const team = safeTeams.find(t => t && t.id === evItem.teamId);
            const tName = team ? getTeamDisplayName(team) : 'Equipo';
            const pName = (evItem.playerName || evItem.nombre_jugador || evItem.jugador || evItem.player || evItem.nombre || evItem.name || 'Goleador').trim();
            const key = `${pName.toLowerCase()}__${tName.toLowerCase()}`;
            const existing = map.get(key) || {
              name: pName,
              teamName: tName,
              team,
              goals: 0,
              penalties: 0,
              dorsal: evItem.dorsal ? String(evItem.dorsal).trim() : undefined
            };
            existing.goals += 1;
            if (!existing.dorsal && evItem.dorsal) existing.dorsal = String(evItem.dorsal).trim();
            map.set(key, existing);
          }
        });
      }
    });

    const list = Array.from(map.values()).map(s => {
      if (!s.dorsal) {
        s.dorsal = resolveReportScorerDorsal(s.name, s.teamName, s.team?.fcfTeamId, s.dorsal);
      }
      return s;
    });

    return list
      .sort((a, b) => b.goals - a.goals || (a.name || '').localeCompare(b.name || ''))
      .slice(0, 15);
  }, [comp?.fcfGoleadores, safeCompMatches, safeTeams, players]);

  // Summary stats
  const finishedMatchesCount = matchesInJornada.filter(m => (m.status === 'FINISHED' || (m.scoreA !== undefined && m.scoreB !== undefined)) && !m.isRestDay && m.status !== 'REST').length;
  const totalGoalsJornada = matchesInJornada.reduce((acc, m) => acc + ((m.scoreA || 0) + (m.scoreB || 0)), 0);

  // Helper for rendering team crest / shield safely
  const renderTeamCrest = (team?: Team | null, fcfShield?: string, name?: string, size = 20) => {
    const rawUrl = team?.logoUrl ? formatFcfShieldUrl(team.logoUrl) : 
                   fcfShield ? formatFcfShieldUrl(fcfShield) :
                   team?.fcfClubId ? `https://files.fcf.cat/escuts/${team.fcfClubId}.png` : '';

    if (rawUrl) {
      return (
        <img
          src={rawUrl}
          alt={name || team?.name || 'Club'}
          loading="lazy"
          onError={(e) => {
            (e.currentTarget as HTMLElement).style.display = 'none';
          }}
          style={{ width: size, height: size }}
          className="object-contain shrink-0 drop-shadow-2xs"
        />
      );
    }

    const initials = (name || team?.name || 'EQ').substring(0, 2).toUpperCase();
    return (
      <div
        style={{
          width: size,
          height: size,
          backgroundColor: team?.primaryColor || '#2563eb'
        }}
        className="rounded-full flex items-center justify-center font-black text-[9px] text-white shrink-0 shadow-2xs border border-black/10"
      >
        {initials}
      </div>
    );
  };

  return (
    <div className="w-full text-zinc-900 font-sans space-y-4">
      {/* Header controls (Jornada selector + Category badge) */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 bg-zinc-50 border border-zinc-200 rounded-xl p-3 shadow-xs">
        <div className="space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[10px] font-black uppercase tracking-wider text-zinc-400">Informe de Estado</span>
            {reportCategory && (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-blue-100 text-blue-800 border border-blue-200 uppercase tracking-wide">
                Categoría: {reportCategory}
              </span>
            )}
          </div>
          <h2 className="text-base sm:text-lg font-black text-zinc-900 leading-tight">
            Jornada {selectedJornada} • {comp?.name}
          </h2>
        </div>

        {/* Navigation Selector */}
        <div className="flex items-center gap-1.5 bg-white border border-zinc-200 rounded-xl p-1 shadow-xs shrink-0">
          <button
            type="button"
            onClick={() => {
              const currentIdx = jornadas.indexOf(selectedJornada);
              if (currentIdx > 0) setSelectedJornada(jornadas[currentIdx - 1]);
            }}
            disabled={jornadas.indexOf(selectedJornada) <= 0}
            className="p-1 rounded-lg hover:bg-zinc-100 disabled:opacity-30 disabled:hover:bg-transparent text-zinc-700 transition-all cursor-pointer"
            title="Jornada anterior"
          >
            <ChevronLeft size={16} />
          </button>

          <select
            value={selectedJornada}
            onChange={(e) => setSelectedJornada(Number(e.target.value))}
            className="px-2.5 py-1 text-xs font-black bg-zinc-50 border border-zinc-200 rounded-lg text-zinc-900 cursor-pointer focus:outline-none focus:ring-1 focus:ring-blue-500"
          >
            {jornadas.map(j => (
              <option key={j} value={j}>
                Jornada {j}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => {
              const currentIdx = jornadas.indexOf(selectedJornada);
              if (currentIdx < jornadas.length - 1) setSelectedJornada(jornadas[currentIdx + 1]);
            }}
            disabled={jornadas.indexOf(selectedJornada) >= jornadas.length - 1}
            className="p-1 rounded-lg hover:bg-zinc-100 disabled:opacity-30 disabled:hover:bg-transparent text-zinc-700 transition-all cursor-pointer"
            title="Jornada siguiente"
          >
            <ChevronRight size={16} />
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-3 gap-2">
        <div className="bg-zinc-50 border border-zinc-200 rounded-xl p-2.5 text-center shadow-xs">
          <span className="text-[10px] font-black uppercase text-zinc-400 block">Partidos Jugados</span>
          <span className="text-base sm:text-lg font-black text-zinc-900">
            {finishedMatchesCount} / {matchesInJornada.length}
          </span>
        </div>
        <div className="bg-zinc-50 border border-zinc-200 rounded-xl p-2.5 text-center shadow-xs">
          <span className="text-[10px] font-black uppercase text-zinc-400 block">Goles Totales</span>
          <span className="text-base sm:text-lg font-black text-emerald-600">
            {totalGoalsJornada}
          </span>
        </div>
        <div className="bg-zinc-50 border border-zinc-200 rounded-xl p-2.5 text-center shadow-xs">
          <span className="text-[10px] font-black uppercase text-zinc-400 block">Equipos</span>
          <span className="text-base sm:text-lg font-black text-blue-600">
            {participatingTeams.length}
          </span>
        </div>
      </div>

      {/* Section 1: Matches of the Jornada (Full Names, No Truncation, With Team Crests) */}
      <div className="bg-white border border-zinc-200 rounded-xl p-3 shadow-xs space-y-2.5">
        <div className="flex items-center gap-1.5 border-b border-zinc-100 pb-2">
          <Calendar size={14} className="text-blue-600 shrink-0" />
          <h3 className="text-xs sm:text-sm font-black uppercase tracking-wider text-zinc-800">
            Resultados de la Jornada {selectedJornada}
          </h3>
        </div>

        {matchesInJornada.length === 0 ? (
          <p className="text-xs text-zinc-400 italic py-3 text-center">
            No hay partidos programados para la Jornada {selectedJornada}.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {([...(matchesInJornada || [])].sort((a, b) => {
              const dateA = a.date || '';
              const dateB = b.date || '';
              if (dateA && !dateB) return -1;
              if (!dateA && dateB) return 1;
              if (dateA !== dateB) return dateA.localeCompare(dateB);

              const timeA = a.time || (a as any).time || '';
              const timeB = b.time || (b as any).time || '';
              if (timeA && !timeB) return -1;
              if (!timeA && timeB) return 1;
              return timeA.localeCompare(timeB);
            })).map((m, idx) => {
              const teamA = safeTeams.find(t => t && t.id === m.teamAId);
              const teamB = safeTeams.find(t => t && t.id === m.teamBId);
              const nameA = teamA ? getTeamDisplayName(teamA) : (m as any).teamAName || 'Equipo Local';
              const nameB = teamB ? getTeamDisplayName(teamB) : (m as any).teamBName || 'Equipo Visitante';

              const isRest = Boolean(m.isRestDay || m.status === 'REST');
              const isPostponed = Boolean(m.isPostponed || m.status === 'POSTPONED');
              const isPlayed = !isRest && !isPostponed && (m.status === 'FINISHED' || (m.scoreA !== undefined && m.scoreB !== undefined));
              const uniqueKey = m.id ? `${m.id}-${idx}` : idx;

              const matchDateFormatted = m.date ? formatMatchDate(m.date) : '';
              const matchTime = m.time || (m as any).time || '';
              const matchVenue = getMatchVenue(m, teamA);

              if (isRest) {
                return (
                  <div key={uniqueKey} className="p-3 bg-purple-50/70 border border-purple-200 rounded-2xl flex flex-col gap-2 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <div className="w-10 h-10 rounded-xl bg-purple-100/80 border border-purple-200 p-1 flex items-center justify-center shrink-0">
                          {renderTeamCrest(teamA, undefined, nameA, 32)}
                        </div>
                        <div className="flex flex-col min-w-0 flex-1">
                          <span className="text-[9px] font-black uppercase text-purple-700 bg-purple-100 px-1.5 py-0.2 rounded w-fit">
                            DESCANSO
                          </span>
                          <span className="font-extrabold text-purple-950 text-xs sm:text-sm leading-snug break-words mt-0.5">
                            {nameA} descansa
                          </span>
                        </div>
                      </div>
                    </div>
                    {matchDateFormatted && (
                      <div className="flex items-center gap-1.5 text-[10px] text-purple-800/80 pt-1.5 border-t border-purple-200/60 font-mono">
                        <Calendar size={11} className="text-purple-600 shrink-0" />
                        <span>{matchDateFormatted}</span>
                      </div>
                    )}
                  </div>
                );
              }

              if (isPostponed) {
                return (
                  <div key={uniqueKey} className="p-3 bg-amber-50/70 border border-amber-200 rounded-2xl flex flex-col gap-2.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <AlertTriangle size={16} className="text-amber-600 shrink-0" />
                        <div className="flex flex-col min-w-0 flex-1">
                          <span className="text-[9px] font-black uppercase text-amber-700 bg-amber-100 px-1.5 py-0.2 rounded w-fit border border-amber-300">
                            APLAZADO
                          </span>
                          <span className="font-extrabold text-amber-950 text-xs sm:text-sm leading-snug break-words mt-0.5">
                            {nameA} vs {nameB}
                          </span>
                        </div>
                      </div>
                    </div>
                    {(matchDateFormatted || matchTime || matchVenue) && (
                      <div className="flex items-center justify-between gap-2 text-[10px] text-amber-900/80 pt-1.5 border-t border-amber-200/60 font-mono flex-wrap">
                        <div className="flex items-center gap-2">
                          {matchDateFormatted && (
                            <span className="flex items-center gap-1 text-zinc-700 font-medium">
                              <Calendar size={11} className="text-zinc-500 shrink-0" />
                              <span>{matchDateFormatted}</span>
                            </span>
                          )}
                          {matchTime && (
                            <span className="flex items-center gap-1 text-amber-800 font-bold">
                              <Clock size={11} className="text-amber-600 shrink-0" />
                              <span>{matchTime}</span>
                            </span>
                          )}
                        </div>
                        {matchVenue && (
                          <span className="flex items-center gap-1 text-zinc-700 truncate max-w-[220px]" title={matchVenue}>
                            <MapPin size={11} className="text-zinc-500 shrink-0" />
                            <span className="truncate">{matchVenue}</span>
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                );
              }

              return (
                <div key={uniqueKey} className="p-3.5 bg-white border border-zinc-200/90 rounded-2xl flex flex-col gap-3 text-xs shadow-xs hover:shadow-md transition-all">
                  {/* 1. Equipo Local (Alineado a la izquierda superior con escudo dimensionado) */}
                  <div className="flex items-center gap-3 w-full pr-2">
                    <div className="w-11 h-11 rounded-xl bg-zinc-50 border border-zinc-200 p-1 flex items-center justify-center shrink-0 shadow-2xs">
                      {renderTeamCrest(teamA, undefined, nameA, 36)}
                    </div>
                    <div className="flex flex-col min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-[9px] font-black uppercase text-emerald-800 bg-emerald-100 px-1.5 py-0.2 rounded border border-emerald-300">
                          LOCAL
                        </span>
                      </div>
                      <span className="font-extrabold text-zinc-900 text-xs sm:text-sm leading-snug break-words mt-0.5">
                        {nameA}
                      </span>
                    </div>
                  </div>

                  {/* 2. Centro: Marcador y Datos (Fecha, Hora, Pabellón) */}
                  <div className="flex flex-col items-center justify-center gap-1.5 py-2.5 px-3 bg-zinc-50/80 border border-zinc-200/70 rounded-xl my-0.5">
                    {/* Marcador / Estado */}
                    <div>
                      {isPlayed ? (
                        <div className="px-4 py-1 bg-zinc-900 text-white rounded-xl font-mono font-black text-base sm:text-lg tracking-wider shadow-sm flex items-center gap-2">
                          <span>{m.scoreA}</span>
                          <span className="text-zinc-400 font-light">-</span>
                          <span>{m.scoreB}</span>
                        </div>
                      ) : (
                        <span className="text-[10px] font-black text-amber-800 bg-amber-100 border border-amber-300 px-3 py-1 rounded-xl uppercase tracking-wider">
                          Pendiente
                        </span>
                      )}
                    </div>

                    {/* Fecha y Hora */}
                    <div className="flex items-center gap-3 text-[11px] font-mono text-zinc-600 flex-wrap justify-center">
                      {matchDateFormatted ? (
                        <span className="flex items-center gap-1 font-semibold text-zinc-700">
                          <Calendar size={12} className="text-zinc-500 shrink-0" />
                          <span>{matchDateFormatted}</span>
                        </span>
                      ) : (
                        <span className="text-zinc-400 italic text-[10px]">Sin fecha</span>
                      )}
                      {matchTime ? (
                        <span className="flex items-center gap-1 text-amber-700 font-black">
                          <Clock size={12} className="text-amber-500 shrink-0" />
                          <span>{matchTime}</span>
                        </span>
                      ) : null}
                    </div>

                    {/* Pabellón / Lugar */}
                    {matchVenue ? (
                      <a
                        href={getGoogleMapsUrl(matchVenue)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-1 text-[11px] text-emerald-700 hover:text-emerald-800 hover:underline max-w-[280px] sm:max-w-[340px] truncate text-center"
                        title={`Abrir en Google Maps: ${matchVenue}`}
                      >
                        <MapPin size={12} className="text-emerald-600 shrink-0" />
                        <span className="truncate font-semibold">{matchVenue}</span>
                      </a>
                    ) : (
                      <span className="flex items-center gap-1 text-[10px] text-zinc-400 italic">
                        <MapPin size={11} className="shrink-0" />
                        <span>Pabellón por confirmar</span>
                      </span>
                    )}
                  </div>

                  {/* 3. Equipo Visitante (Alineado a la derecha inferior con escudo dimensionado) */}
                  <div className="flex items-center justify-end gap-3 w-full pl-2 text-right">
                    <div className="flex flex-col items-end min-w-0 flex-1">
                      <div className="flex items-center justify-end gap-1.5 flex-wrap">
                        <span className="text-[9px] font-black uppercase text-blue-800 bg-blue-100 px-1.5 py-0.2 rounded border border-blue-300">
                          VISITANTE
                        </span>
                      </div>
                      <span className="font-extrabold text-zinc-900 text-xs sm:text-sm leading-snug break-words mt-0.5 text-right">
                        {nameB}
                      </span>
                    </div>
                    <div className="w-11 h-11 rounded-xl bg-zinc-50 border border-zinc-200 p-1 flex items-center justify-center shrink-0 shadow-2xs">
                      {renderTeamCrest(teamB, undefined, nameB, 36)}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Section 2: Disciplinary & Sanctions Information */}
      <div className="bg-white border border-zinc-200 rounded-xl p-3 shadow-xs space-y-2.5">
        <div className="flex items-center justify-between border-b border-zinc-100 pb-2 flex-wrap gap-2">
          <div className="flex items-center gap-1.5">
            <Shield size={14} className="text-amber-500 shrink-0" />
            <h3 className="text-xs sm:text-sm font-black uppercase tracking-wider text-zinc-800">
              Sanciones y Tarjetas Disciplinarias
            </h3>
          </div>
          <div className="flex items-center gap-2 text-[10px] font-bold">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200">
              <span className="w-2 h-3 bg-amber-400 rounded-2xs inline-block"></span>
              {yellowCardsCount} Amarillas
            </span>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-red-50 text-red-800 border border-red-200">
              <span className="w-2 h-3 bg-red-500 rounded-2xs inline-block"></span>
              {redCardsCount} Rojas
            </span>
          </div>
        </div>

        {/* Federative Deductions / Sanctions if any exist */}
          {Array.isArray(federativeSanctions) && federativeSanctions.length > 0 && (
            <div className="p-2.5 bg-red-50 border border-red-200 rounded-xl space-y-1.5">
              <div className="flex items-center gap-1.5 text-xs font-black text-red-800 uppercase tracking-wide">
                <AlertCircle size={14} className="text-red-600 shrink-0" />
                <span>Sanciones de Comité Federativo en la Competición</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                {federativeSanctions.map((s, idx) => (
                  <div key={idx} className="flex items-center justify-between p-2 bg-white rounded-lg border border-red-100 text-xs">
                    <span className="font-bold text-zinc-800 break-words">{s.teamName}</span>
                    <span className="font-black text-red-700 bg-red-100 px-2 py-0.5 rounded text-[11px] shrink-0">
                      {s.sanction} pto sanción
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

        {/* Cards of the selected jornada */}
        {cardsInJornada.length === 0 ? (
          <div className="py-4 text-center">
            {loadingActas ? (
              <div className="flex items-center justify-center gap-2 text-xs text-zinc-500 font-bold">
                <Loader2 size={16} className="animate-spin text-amber-500" />
                <span>Cargando actas oficiales de la jornada...</span>
              </div>
            ) : (
              <p className="text-xs text-zinc-400 italic">
                Sin amonestaciones ni tarjetas registradas en la Jornada {selectedJornada}.
              </p>
            )}
          </div>
        ) : (
          <div className="space-y-2">
          <div className="space-y-4">
            {Object.entries(
              cardsInJornada.reduce((acc, card) => {
                const teamKey = card.teamName || "Otros";
                if (!acc[teamKey]) acc[teamKey] = { team: card.team, cards: [] };
                acc[teamKey].cards.push(card);
                return acc;
              }, {} as Record<string, { team?: any; cards: typeof cardsInJornada }>)
            ).map(([teamName, { team, cards }]) => (
              <div key={teamName} className="bg-zinc-50 border border-zinc-200 rounded-xl p-3 shadow-inner">
                <div className="flex items-center gap-2 mb-2 pb-2 border-b border-zinc-200">
                  {renderTeamCrest(team, undefined, teamName, 24)}
                  <h4 className="text-sm font-black text-zinc-900 uppercase">{teamName}</h4>
                </div>
                <div className="space-y-2">
                  {cards.map((c, idx) => (
                    <div
                      key={`card_${c.matchId}_${idx}_${c.minute}_${c.playerName}`}
                      className={cn(
                        "p-2.5 rounded-lg border flex items-center justify-between gap-3 text-xs",
                        c.type === "RED"
                          ? "bg-red-50/80 border-red-200 text-red-950"
                          : "bg-amber-50/80 border-amber-200 text-amber-950"
                      )}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className={cn(
                            "px-1.5 py-0.5 rounded font-mono font-bold text-[10px] border shrink-0",
                            c.type === "RED"
                              ? "bg-red-500/20 text-red-700 border-red-500/40"
                              : "bg-amber-400/20 text-amber-800 border-amber-400/40"
                          )}
                        >
                          {c.minute !== undefined ? `${c.minute}'` : "—"}
                        </span>
                        <div className="flex flex-col truncate">
                          <span className="font-black text-xs truncate">
                            {c.playerName}
                          </span>
                          {c.dorsal && (
                            <span className="text-[10px] text-zinc-600">
                              Dorsal: #{c.dorsal}
                            </span>
                          )}
                        </div>
                      </div>
                      <span className="font-bold text-[10px] uppercase">
                        {c.type === "RED" ? "Roja" : "Amarilla"}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
          </div>
        )}
      </div>

      {/* Section 3: Classification with Movements (Team Crests, Full Team Names, No Category in Rows) */}
      <div className="bg-white border border-zinc-200 rounded-xl p-3 shadow-xs space-y-2.5">
        <div className="flex items-center justify-between border-b border-zinc-100 pb-2 flex-wrap gap-1">
          <div className="flex items-center gap-1.5">
            <Trophy size={14} className="text-amber-500 shrink-0" />
            <h3 className="text-xs sm:text-sm font-black uppercase tracking-wider text-zinc-800">
              Movimientos en la Clasificación General
            </h3>
          </div>
          <span className="text-[10px] font-bold text-zinc-400">
            Comparativa respecto a Jornada {selectedJornada > 1 ? selectedJornada - 1 : 1}
          </span>
        </div>

        {currentStandings.length === 0 ? (
          <p className="text-xs text-zinc-400 italic py-3 text-center">
            No hay datos de clasificación disponibles.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-zinc-50 border-b border-zinc-200 text-zinc-500 text-[8px] sm:text-[9px] font-black uppercase tracking-wider">
                  <th className="py-2 px-1.5 text-center w-8">Pos</th>
                  <th className="py-2 px-1 text-center w-10">Mov</th>
                  <th className="py-2 px-2 text-left min-w-[170px]">Equipo</th>
                  <th className="py-2 px-1.5 text-center w-8">PJ</th>
                  <th className="py-2 px-1.5 text-center w-8">PG</th>
                  <th className="py-2 px-1.5 text-center w-8">PE</th>
                  <th className="py-2 px-1.5 text-center w-8">PP</th>
                  <th className="py-2 px-1.5 text-center w-8">GF</th>
                  <th className="py-2 px-1.5 text-center w-8">GC</th>
                  <th className="py-2 px-1.5 text-center w-8">DG</th>
                  <th className="py-2 px-2 text-right w-12 font-black text-zinc-900">Pts</th>
                  <th className="py-2 px-2 text-center w-12 text-blue-700 bg-blue-50/50">+Jor</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {(currentStandings || []).map((row) => {
                  const posDiff = row.prevPosition - row.currentPosition; // positive means moved UP
                  const isUp = posDiff > 0;
                  const isDown = posDiff < 0;

                  return (
                    <tr key={row.team.id} className="hover:bg-zinc-50 transition-colors">
                      {/* Position */}
                      <td className="py-2 px-1.5 text-center font-black font-mono text-zinc-900 text-[10px]">
                        {row.currentPosition}
                      </td>

                      {/* Movement */}
                      <td className="py-2 px-1 text-center">
                        {selectedJornada === 1 ? (
                          <span className="text-zinc-300 text-[10px] font-black">—</span>
                        ) : isUp ? (
                          <span className="inline-flex items-center gap-0.5 text-emerald-600 font-black text-[9px] bg-emerald-50 px-1 py-0.2 rounded border border-emerald-200">
                            <ArrowUp size={10} /> +{posDiff}
                          </span>
                        ) : isDown ? (
                          <span className="inline-flex items-center gap-0.5 text-red-600 font-black text-[9px] bg-red-50 px-1 py-0.2 rounded border border-red-200">
                            <ArrowDown size={10} /> {posDiff}
                          </span>
                        ) : (
                          <span className="inline-flex items-center justify-center text-zinc-400 font-bold text-[9px]">
                            <Minus size={10} />
                          </span>
                        )}
                      </td>

                      {/* Team Crest & Full Name (No Truncate, No Category in Row) */}
                      <td className="py-2 px-2 font-bold text-zinc-900 text-xs">
                        <div className="flex items-center gap-2">
                          {renderTeamCrest(row.team, undefined, row.team.name, 22)}
                          <div className="min-w-0 flex-1 leading-snug break-words whitespace-normal">
                            <span>{getTeamDisplayName(row.team)}</span>
                            {row.sanction && (
                              <span className="ml-1.5 px-1.5 py-0.2 text-[9px] font-bold text-red-600 bg-red-50 border border-red-200 rounded shrink-0" title={`Sanción: ${row.sanction} puntos`}>
                                -{row.sanction}p
                              </span>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* Stats */}
                      <td className="py-2 px-1.5 text-center font-mono text-[10px] text-zinc-600">{row.played}</td>
                      <td className="py-2 px-1.5 text-center font-mono text-[10px] text-zinc-600">{row.won}</td>
                      <td className="py-2 px-1.5 text-center font-mono text-[10px] text-zinc-600">{row.drawn}</td>
                      <td className="py-2 px-1.5 text-center font-mono text-[10px] text-zinc-600">{row.lost}</td>
                      <td className="py-2 px-1.5 text-center font-mono text-[10px] text-zinc-600">{row.gf}</td>
                      <td className="py-2 px-1.5 text-center font-mono text-[10px] text-zinc-600">{row.ga}</td>
                      <td className="py-2 px-1.5 text-center font-mono text-[10px] text-zinc-600">
                        {row.gd > 0 ? `+${row.gd}` : row.gd}
                      </td>

                      {/* Total Points */}
                      <td className="py-2 px-2 text-right font-black font-mono text-[11px] text-zinc-900">
                        {row.points}
                      </td>

                      {/* Points gained in this matchday */}
                      <td className="py-2 px-2 text-center font-black font-mono text-[10px] bg-blue-50/50">
                        {row.pointsInJornada > 0 ? (
                          <span className="text-blue-700">+{row.pointsInJornada}</span>
                        ) : (
                          <span className="text-zinc-300">0</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Section 4: Top Scorers (Pichichi) */}
      <div className="bg-white border border-zinc-200 rounded-xl p-3 shadow-xs space-y-2.5">
        <div className="flex items-center justify-between border-b border-zinc-100 pb-2 flex-wrap gap-1">
          <div className="flex items-center gap-1.5">
            <Flame size={14} className="text-amber-500 shrink-0" />
            <h3 className="text-xs sm:text-sm font-black uppercase tracking-wider text-zinc-800">
              Clasificación de Goleadores (Pichichi)
            </h3>
          </div>
          <span className="text-[10px] font-bold text-zinc-400">
            {scorersList.length} goleadores registrados
          </span>
        </div>

        {scorersList.length === 0 ? (
          <p className="text-xs text-zinc-400 italic py-3 text-center">
            No hay registros de goles disponibles para esta competición todavía.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-zinc-50 border-b border-zinc-200 text-zinc-500 text-[8px] sm:text-[9px] font-black uppercase tracking-wider">
                  <th className="py-2 px-2 text-center w-10">#</th>
                  <th className="py-2 px-2 text-center w-14">Dorsal</th>
                  <th className="py-2 px-2 text-left min-w-[140px]">Jugador</th>
                  <th className="py-2 px-2 text-left min-w-[150px]">Equipo</th>
                  <th className="py-2 px-2 text-center w-14 text-amber-600 font-black">Goles</th>
                  <th className="py-2 px-2 text-center w-14 text-zinc-500">Penalti</th>
                  <th className="py-2 px-2 text-center w-14 text-zinc-500">PJ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {(scorersList || []).map((s, idx) => (
                  <tr key={idx} className="hover:bg-zinc-50 transition-colors">
                    <td className="py-2 px-2 text-center font-black font-mono">
                      <span
                        className={cn(
                          "inline-flex items-center justify-center w-5 h-5 rounded-md text-[10px] font-black",
                          idx === 0 ? "bg-amber-100 text-amber-800 border border-amber-300" :
                          idx === 1 ? "bg-zinc-200 text-zinc-800" :
                          idx === 2 ? "bg-amber-50 text-amber-700" :
                          "text-zinc-500"
                        )}
                      >
                        {idx + 1}
                      </span>
                    </td>
                    <td className="py-2 px-2 text-center">
                      {s.dorsal ? (
                        <span className="inline-block px-1.5 py-0.5 rounded bg-zinc-100 border border-zinc-300 text-zinc-800 font-black font-mono text-[10px]">
                          #{s.dorsal}
                        </span>
                      ) : (
                        <span className="text-zinc-400 font-mono text-xs">—</span>
                      )}
                    </td>
                    <td className="py-2 px-2 font-bold text-zinc-900 text-xs leading-snug break-words">
                      {s.name}
                    </td>
                    <td className="py-2 px-2 text-xs">
                      <div className="flex items-center gap-2">
                        {renderTeamCrest(s.team, s.escudo, s.teamName, 20)}
                        <span className="font-semibold text-zinc-700 leading-snug break-words">
                          {s.teamName}
                        </span>
                      </div>
                    </td>
                    <td className="py-2 px-2 text-center">
                      <span className="inline-block px-2 py-0.5 rounded-md bg-amber-50 border border-amber-200 text-amber-700 font-black font-mono text-xs">
                        {s.goals}
                      </span>
                    </td>
                    <td className="py-2 px-2 text-center font-mono text-zinc-500 text-[11px]">
                      {s.penalties > 0 ? s.penalties : '—'}
                    </td>
                    <td className="py-2 px-2 text-center font-mono text-zinc-500 text-[11px]">
                      {s.played ?? '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
