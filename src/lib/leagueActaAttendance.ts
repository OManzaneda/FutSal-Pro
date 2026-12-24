import { Competition, Match, Player, Team } from '../types';
import { resolveTeamSeason } from './loanRules';
import { isRealFcfId } from './playerDeduplication';
import { getCompetitionSeason, getDefaultSeasonString, resolveSeasonYearFromId } from './seasonUtils';
import { arePlayersMatchingByNameAndSurname } from './teamDeduplication';
import { normalizeMatchDate } from './utils';

export type LeagueActaAttendanceStatus = 'present' | 'warning' | 'inactive';

export interface PlayerLeagueActaAttendance {
  count: number;
  totalActas: number;
  missedStreak: number;
  status: LeagueActaAttendanceStatus;
}

export interface TeamLeagueActaSummary {
  teamId: string;
  season: string;
  totalActas: number;
  byPlayerId: Map<string, PlayerLeagueActaAttendance>;
}

interface ParsedSideRoster {
  ids: Set<string>;
  nameItems: Array<{ name: string; idFcf?: string }>;
  rawCount: number;
}

const isFriendlyOrCupCompetition = (comp: Competition): boolean => {
  if (comp.id.startsWith('comp_amistoso_') || comp.id.startsWith('comp_copa_')) {
    return true;
  }
  return /amisto|amist[oó]s|copa|torne|trofeu/i.test(`${comp.name || ''} ${comp.division || ''}`);
};

const isLeagueMatchForAttendance = (m: Match, compByIdMap: Map<string, Competition>): boolean => {
  if (!m || m.isRestDay || m.isPostponed) return false;
  if (m.eventType === 'AMISTOSO' || m.eventType === 'CAMPEONATO') return false;

  const comp = m.competitionId ? compByIdMap.get(m.competitionId) : undefined;
  if (comp) {
    if (isFriendlyOrCupCompetition(comp)) return false;
    return m.eventType === 'LIGA' || Boolean(comp.fcfGrupId);
  }

  if (m.eventType !== 'LIGA') return false;
  if (m.eventTitle && /amisto|amist[oó]s|copa|torne|trofeu/i.test(m.eventTitle)) {
    return false;
  }
  return true;
};

const resolveMatchSeasonString = (
  m: Match,
  compByIdMap: Map<string, Competition>,
  teamsMap: Map<string, Team>,
  teams: Team[],
  matches: Match[]
): string => {
  if (m.competitionId && compByIdMap.has(m.competitionId)) {
    return getCompetitionSeason(compByIdMap.get(m.competitionId)!, teams, matches);
  }
  const rawTid = (m as any).temporadaId || (m as any).seasonId || (m as any).season;
  if (rawTid) {
    return resolveSeasonYearFromId(String(rawTid));
  }
  const normDate = normalizeMatchDate(m.date);
  if (normDate) {
    const [yStr, mStr] = normDate.split('-');
    const y = Number(yStr);
    const mo = Number(mStr) - 1;
    if (!isNaN(y) && !isNaN(mo)) {
      const startY = mo >= 6 ? y : y - 1;
      return `${startY}-${startY + 1}`;
    }
  }
  if (m.startTime && m.startTime > 0) {
    const d = new Date(m.startTime);
    if (!isNaN(d.getTime())) {
      const y = d.getFullYear();
      const mo = d.getMonth();
      const startY = mo >= 6 ? y : y - 1;
      return `${startY}-${startY + 1}`;
    }
  }
  const teamA = teamsMap.get(m.teamAId);
  const teamB = teamsMap.get(m.teamBId);
  if (teamA?.season) return resolveSeasonYearFromId(teamA.season);
  if (teamB?.season) return resolveSeasonYearFromId(teamB.season);
  return resolveSeasonYearFromId(getDefaultSeasonString());
};

const extractSideRoster = (m: Match, isHome: boolean): ParsedSideRoster | null => {
  const rawFcfRoster: any[] = isHome
    ? (Array.isArray(m.fcfOfficialData?.jugadores_equipo_local) ? m.fcfOfficialData!.jugadores_equipo_local! : [])
    : (Array.isArray(m.fcfOfficialData?.jugadores_equipo_visitante) ? m.fcfOfficialData!.jugadores_equipo_visitante! : []);

  const lineupDetails: any[] = isHome
    ? (Array.isArray((m as any).lineupDetailsA) ? (m as any).lineupDetailsA : [])
    : (Array.isArray((m as any).lineupDetailsB) ? (m as any).lineupDetailsB : []);

  const lineupIds: string[] = isHome
    ? (Array.isArray(m.lineupA) ? m.lineupA : [])
    : (Array.isArray(m.lineupB) ? m.lineupB : []);

  const hasFcfMeta = Boolean(
    m.codActa ||
    m.fcfActaId ||
    m.fcfOfficialData?.officialActaUrl ||
    m.fcfOfficialData?.fcfSyncedAt
  );

  // Only treat as an official FCF acta when FCF acta data actually exists on this side
  // (avoids counting unplayed scheduled fixtures whose calendar metadata already carries codActa).
  const hasOfficialSideData =
    rawFcfRoster.length > 0 ||
    lineupDetails.length > 0 ||
    (hasFcfMeta && m.status === 'FINISHED' && lineupIds.length > 0);

  if (!hasOfficialSideData) return null;

  const ids = new Set<string>();
  const nameItems: Array<{ name: string; idFcf?: string }> = [];
  const seenNames = new Set<string>();

  const registerItem = (rawId: unknown, rawName: unknown) => {
    const idStr = rawId !== undefined && rawId !== null ? String(rawId).trim() : '';
    const nameStr = rawName !== undefined && rawName !== null ? String(rawName).trim() : '';
    if (idStr) {
      ids.add(idStr);
    }
    if (nameStr) {
      const nameKey = nameStr.toLowerCase();
      if (!seenNames.has(nameKey)) {
        seenNames.add(nameKey);
        nameItems.push({
          name: nameStr,
          idFcf: isRealFcfId(idStr) ? idStr : undefined
        });
      }
    }
  };

  for (const p of rawFcfRoster) {
    if (!p) continue;
    const pId = p.id || p.id_jugador || p.codjugador || p.id_persona || '';
    const pName = p.nombre || p.name || p.nom || p.label || '';
    registerItem(pId, pName);
  }

  for (const d of lineupDetails) {
    if (!d) continue;
    registerItem(d.id || d.id_jugador || d.codjugador, d.name || d.nombre);
  }

  for (const entry of lineupIds) {
    if (!entry) continue;
    const s = String(entry).trim();
    if (!s) continue;
    ids.add(s);
    // Some legacy/manual imports store player names directly inside lineupA/B
    if (!isRealFcfId(s) && !s.startsWith('p_') && /[a-zA-ZÀ-ÿ]/.test(s) && s.includes(' ')) {
      registerItem(undefined, s);
    }
  }

  const rawCount = Math.max(rawFcfRoster.length, lineupDetails.length, lineupIds.length);
  if (rawCount === 0) return null;

  return { ids, nameItems, rawCount };
};

const getTimeMinutes = (timeStr?: string): number => {
  if (!timeStr) return 0;
  const match = String(timeStr).match(/(\d{1,2}):(\d{2})/);
  if (!match) return 0;
  return Number(match[1]) * 60 + Number(match[2]);
};

const getMatchChronoSortKey = (m: Match): { dateMs: number; jornada: number; timeMins: number; startTime: number } => {
  const normDate = normalizeMatchDate(m.date);
  let dateMs = 0;
  if (normDate) {
    const parsed = new Date(`${normDate}T12:00:00Z`).getTime();
    if (!isNaN(parsed) && parsed > 0) {
      dateMs = parsed;
    }
  }
  const jornadaNum = Number(m.jornada);
  return {
    dateMs,
    jornada: !isNaN(jornadaNum) && jornadaNum > 0 ? jornadaNum : 0,
    timeMins: getTimeMinutes(m.time),
    startTime: m.startTime || 0
  };
};

const compareMatchesChronoAsc = (a: Match, b: Match): number => {
  const ka = getMatchChronoSortKey(a);
  const kb = getMatchChronoSortKey(b);

  if (ka.dateMs > 0 && kb.dateMs > 0 && ka.dateMs !== kb.dateMs) {
    return ka.dateMs - kb.dateMs;
  }
  if (ka.jornada > 0 && kb.jornada > 0 && ka.jornada !== kb.jornada) {
    return ka.jornada - kb.jornada;
  }
  if (ka.dateMs !== kb.dateMs) {
    // Prefer dated matches before undated only if jornada couldn't separate them
    if (ka.dateMs > 0 && kb.dateMs === 0) return -1;
    if (kb.dateMs > 0 && ka.dateMs === 0) return 1;
  }
  if (ka.timeMins !== kb.timeMins) {
    return ka.timeMins - kb.timeMins;
  }
  return ka.startTime - kb.startTime;
};

export const isPlayerInParsedRoster = (player: Player, roster: ParsedSideRoster): boolean => {
  const realId = player.id.startsWith('origin_virtual_')
    ? player.id.slice('origin_virtual_'.length)
    : player.id;

  if (roster.ids.has(realId)) return true;

  if (isRealFcfId(player.idFcf)) {
    const fcfId = String(player.idFcf).trim();
    if (roster.ids.has(fcfId)) return true;
  }

  for (const item of roster.nameItems) {
    if (arePlayersMatchingByNameAndSurname(player, { name: item.name, idFcf: item.idFcf })) {
      return true;
    }
  }

  return false;
};

export function computeLocalTeamsLeagueActaAttendance(params: {
  teams: Team[];
  matches: Match[];
  competitions: Competition[];
  compByIdMap: Map<string, Competition>;
  directByTeam: Map<string, Player[]>;
  loanedOutByOrigin: Map<string, Player[]>;
}): Map<string, TeamLeagueActaSummary> {
  const { teams, matches, competitions, compByIdMap, directByTeam, loanedOutByOrigin } = params;
  const result = new Map<string, TeamLeagueActaSummary>();

  const localTeams = teams.filter(t => t && !t.isRival);
  if (localTeams.length === 0) return result;

  const teamsMap = new Map<string, Team>(teams.map(t => [t.id, t]));
  const localTeamIds = new Set(localTeams.map(t => t.id));

  // Bucket league matches once in O(M)
  const matchesByTeamId = new Map<string, Match[]>();
  for (const m of matches) {
    if (!isLeagueMatchForAttendance(m, compByIdMap)) continue;
    if (m.teamAId && localTeamIds.has(m.teamAId)) {
      let arr = matchesByTeamId.get(m.teamAId);
      if (!arr) { arr = []; matchesByTeamId.set(m.teamAId, arr); }
      arr.push(m);
    }
    if (m.teamBId && m.teamBId !== m.teamAId && localTeamIds.has(m.teamBId)) {
      let arr = matchesByTeamId.get(m.teamBId);
      if (!arr) { arr = []; matchesByTeamId.set(m.teamBId, arr); }
      arr.push(m);
    }
  }

  for (const team of localTeams) {
    const teamSeason = resolveTeamSeason(team, competitions, matches);
    const candidates = matchesByTeamId.get(team.id) || [];

    // Filter to current season, deduplicate by official codActa/fcfActaId (or comp+jornada+pair), and verify official acta roster exists
    const dedupMap = new Map<string, { match: Match; roster: ParsedSideRoster }>();

    for (const m of candidates) {
      const mSeason = resolveMatchSeasonString(m, compByIdMap, teamsMap, teams, matches);
      if (mSeason !== teamSeason) continue;

      const isHome = m.teamAId === team.id;
      const roster = extractSideRoster(m, isHome);
      if (!roster) continue;

      const actaCode = m.codActa || m.fcfActaId;
      const dedupKey = actaCode
        ? `acta_${String(actaCode).trim()}`
        : (m.competitionId && m.jornada
            ? `comp_${m.competitionId}_j_${m.jornada}_${m.teamAId}_${m.teamBId}`
            : `id_${m.id}`);

      const existing = dedupMap.get(dedupKey);
      if (!existing || roster.rawCount > existing.roster.rawCount) {
        dedupMap.set(dedupKey, { match: m, roster });
      }
    }

    const sortedActas = Array.from(dedupMap.values()).sort((a, b) =>
      compareMatchesChronoAsc(a.match, b.match)
    );

    const totalActas = sortedActas.length;
    const byPlayerId = new Map<string, PlayerLeagueActaAttendance>();

    if (totalActas > 0) {
      const directPlayers = directByTeam.get(team.id) || [];
      const loanedOutPlayers = loanedOutByOrigin.get(team.id) || [];
      const seenPlayerIds = new Set<string>();
      const teamPlayers: Player[] = [];

      for (const p of directPlayers) {
        if (!seenPlayerIds.has(p.id)) {
          seenPlayerIds.add(p.id);
          teamPlayers.push(p);
        }
      }
      for (const p of loanedOutPlayers) {
        if (!seenPlayerIds.has(p.id)) {
          seenPlayerIds.add(p.id);
          teamPlayers.push(p);
        }
      }

      for (const player of teamPlayers) {
        let count = 0;
        let lastPresentIdx = -1;

        for (let i = 0; i < totalActas; i++) {
          const actItem = sortedActas[i];
          const m = actItem.match;
          const isHome = m.teamAId === team.id;
          const isAway = m.teamBId === team.id;

          // Verify player was part of this team's side in this match
          const rosterToCheck = isHome
            ? (Array.isArray(m.fcfOfficialData?.jugadores_equipo_local) ? m.fcfOfficialData!.jugadores_equipo_local! : [])
            : (Array.isArray(m.fcfOfficialData?.jugadores_equipo_visitante) ? m.fcfOfficialData!.jugadores_equipo_visitante! : []);
          const lineupDetailsToCheck = isHome
            ? (Array.isArray((m as any).lineupDetailsA) ? (m as any).lineupDetailsA : [])
            : (Array.isArray((m as any).lineupDetailsB) ? (m as any).lineupDetailsB : []);
          const lineupIdsToCheck = isHome
            ? (Array.isArray(m.lineupA) ? m.lineupA : [])
            : (Array.isArray(m.lineupB) ? m.lineupB : []);

          const sideParsed: ParsedSideRoster = {
            ids: new Set<string>(),
            nameItems: [],
            rawCount: rosterToCheck.length + lineupDetailsToCheck.length + lineupIdsToCheck.length
          };
          for (const rp of rosterToCheck) {
            const rId = rp.id || rp.id_jugador || rp.codjugador || '';
            const rName = rp.nombre || rp.name || '';
            if (rId) sideParsed.ids.add(String(rId));
            if (rName) sideParsed.nameItems.push({ name: String(rName), idFcf: isRealFcfId(rId) ? String(rId) : undefined });
          }
          for (const ld of lineupDetailsToCheck) {
            const ldId = ld.id || ld.id_jugador || ld.codjugador;
            const ldName = ld.name || ld.nombre;
            if (ldId) sideParsed.ids.add(String(ldId));
            if (ldName) sideParsed.nameItems.push({ name: String(ldName), idFcf: isRealFcfId(ldId) ? String(ldId) : undefined });
          }
          for (const lid of lineupIdsToCheck) {
            if (lid) sideParsed.ids.add(String(lid));
          }

          if (sideParsed.rawCount > 0 && isPlayerInParsedRoster(player, sideParsed)) {
            count++;
            lastPresentIdx = i;
          }
        }

        const missedStreak = lastPresentIdx === -1
          ? totalActas
          : (totalActas - 1 - lastPresentIdx);

        const status: LeagueActaAttendanceStatus =
          missedStreak === 0
            ? 'present'
            : missedStreak <= 4
              ? 'warning'
              : 'inactive';

        const statsEntry: PlayerLeagueActaAttendance = {
          count,
          totalActas,
          missedStreak,
          status
        };

        byPlayerId.set(player.id, statsEntry);
        byPlayerId.set(`origin_virtual_${player.id}`, statsEntry);
      }
    }

    result.set(team.id, {
      teamId: team.id,
      season: teamSeason,
      totalActas,
      byPlayerId
    });
  }

  return result;
}
