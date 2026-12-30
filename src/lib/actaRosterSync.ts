import {
  ClubProfile,
  Competition,
  Match,
  Player,
  PlayerStatus,
  Team,
  normalizePlayerPosition
} from '../types';
import {
  arePlayersMatchingByNameAndSurname,
  detectTechnicalStaffRole,
  formatPlayerDisplayName,
  generatePlayerDeduplicationKey,
  resolveBestDorsal
} from './teamDeduplication';
import {
  isRealFcfId,
  isRealPhoto,
  resolveValidFcfId
} from './playerDeduplication';
import {
  hasExplicitPlayerGender,
  isFemaleTeam,
  isTeamInMyClub,
  resolveTeamSeason
} from './loanRules';

export interface OfficialActaExtractedPlayer {
  name: string;
  idFcf?: string;
  number?: number;
  isGoalkeeper: boolean;
  isCaptain: boolean;
  appearances: number;
}

const INVALID_PLAYER_NAME_RE =
  /^(jugador|jugadora|jugador\/a|desconegut|sense nom|vacante|cap jugador|n\/a|null|undefined|---|\.|\?|\d+)$/i;

const STAFF_OR_REF_NAME_RE =
  /^(entrenador|delegat|delegat de camp|delegat de club|auxiliar|metge|fisioterapeuta|preparador|cos t[eè]cnic|encarregat|president|vicepresident|secretari|tresorer|vocal|arbitre|àrbitre|comit[eé]|federaci[oó])/i;

function extractSeasonFromMatch(m: Match, competitions: Competition[]): string | null {
  if (m.competitionId) {
    const comp = competitions.find(c => c.id === m.competitionId);
    if (comp?.season) {
      const mY = String(comp.season).match(/(20\d{2})\s*[-/]\s*(20\d{2})/);
      if (mY) return `${mY[1]}-${mY[2]}`;
    }
    if (comp?.fcfSeasonId === '21' || (comp as any)?.temporadaId === '21') return '2025-2026';
    if (comp?.fcfSeasonId === '22' || (comp as any)?.temporadaId === '22') return '2026-2027';
    if (comp?.fcfSeasonId === '20' || (comp as any)?.temporadaId === '20') return '2024-2025';
  }
  const explicit = (m as any).season || (m as any).seasonYear;
  if (explicit) {
    const mY = String(explicit).match(/(20\d{2})\s*[-/]\s*(20\d{2})/);
    if (mY) return `${mY[1]}-${mY[2]}`;
  }
  const dateStr = String(m.date || (m as any).FECHA || (m as any).COMIENZO1 || '').trim();
  const isoM = dateStr.match(/^(\d{4})-(\d{2})/);
  if (isoM) {
    const yr = parseInt(isoM[1], 10);
    const mo = parseInt(isoM[2], 10);
    if (yr >= 2018) {
      const startYr = mo >= 7 ? yr : yr - 1;
      return `${startYr}-${startYr + 1}`;
    }
  }
  const esM = dateStr.match(/^(\d{2})[-/](\d{2})[-/](\d{4})/);
  if (esM) {
    const mo = parseInt(esM[2], 10);
    const yr = parseInt(esM[3], 10);
    if (yr >= 2018) {
      const startYr = mo >= 7 ? yr : yr - 1;
      return `${startYr}-${startYr + 1}`;
    }
  }
  return null;
}

function getTeamFcfCodes(team: Team): Set<string> {
  const codes = new Set<string>();
  const candidates = [
    team.fcfTeamId,
    team.codequipo,
    (team as any).id_equipo,
    (team as any).idEquipo
  ];
  for (const c of candidates) {
    const s = String(c || '').trim();
    if (s && s !== '0' && /^\d+$/.test(s)) codes.add(s);
  }
  // Extract numeric team code from deterministic ID like "team_52338694_2026_2027"
  const idMatch = String(team.id || '').match(/^(?:team|rival)_(\d{5,})_/);
  if (idMatch) codes.add(idMatch[1]);
  return codes;
}

function matchHasOfficialActaRosters(m: Match): boolean {
  const off: any = m.fcfOfficialData;
  const hasLocal =
    (Array.isArray(off?.jugadores_equipo_local) && off.jugadores_equipo_local.length > 0) ||
    (Array.isArray(off?.localPlayers) && off.localPlayers.length > 0);
  const hasAway =
    (Array.isArray(off?.jugadores_equipo_visitante) && off.jugadores_equipo_visitante.length > 0) ||
    (Array.isArray(off?.visPlayers) && off.visPlayers.length > 0);
  if (hasLocal || hasAway) return true;

  const isOfficialMatch = Boolean(
    m.codActa ||
      m.fcfActaId ||
      m.fcfOfficialData?.officialActaUrl ||
      m.fcfOfficialData?.fcfSyncedAt
  );
  if (!isOfficialMatch) return false;

  const hasDetailsA = Array.isArray((m as any).lineupDetailsA) && (m as any).lineupDetailsA.length > 0;
  const hasDetailsB = Array.isArray((m as any).lineupDetailsB) && (m as any).lineupDetailsB.length > 0;
  return hasDetailsA || hasDetailsB;
}

function resolveSideForTeam(
  m: Match,
  team: Team,
  teamCodes: Set<string>
): 'local' | 'away' | null {
  const isIdA = m.teamAId === team.id;
  const isIdB = m.teamBId === team.id;

  const homeCode = String(
    (m.fcfOfficialData as any)?.equipo_local?.CODEQUIPO ||
      (m.fcfOfficialData as any)?.CODEQUIPO_CASA ||
      (m as any).homeTeamCode ||
      (m as any).CODEQUIPO_CASA ||
      ''
  ).trim();
  const awayCode = String(
    (m.fcfOfficialData as any)?.equipo_visitante?.CODEQUIPO ||
      (m.fcfOfficialData as any)?.CODEQUIPO_FUERA ||
      (m as any).awayTeamCode ||
      (m as any).CODEQUIPO_FUERA ||
      ''
  ).trim();
  const hasHomeCode = Boolean(homeCode && homeCode !== '0');
  const hasAwayCode = Boolean(awayCode && awayCode !== '0');

  if (teamCodes.size > 0 && (hasHomeCode || hasAwayCode)) {
    const matchesHome = hasHomeCode && teamCodes.has(homeCode);
    const matchesAway = hasAwayCode && teamCodes.has(awayCode);
    if (matchesHome && !matchesAway) return 'local';
    if (matchesAway && !matchesHome) return 'away';
    // If both sides carry official codes and neither matches this team, refuse to pull rival players!
    if (hasHomeCode && hasAwayCode && !matchesHome && !matchesAway) return null;
    // If one side carries an explicit code contradicting teamAId/teamBId, refuse!
    if (isIdA && hasHomeCode && !matchesHome) return null;
    if (isIdB && hasAwayCode && !matchesAway) return null;
  }

  if (isIdA && !isIdB) return 'local';
  if (isIdB && !isIdA) return 'away';
  return null;
}

/**
 * Extracts all unique real players who appear in downloaded official FCF match actas
 * for a given team and its season, excluding coaches/delegates/referees.
 */
export function extractOfficialActaPlayersForTeam(
  team: Team,
  matches: Match[],
  competitions: Competition[] = []
): OfficialActaExtractedPlayer[] {
  if (!team || !Array.isArray(matches) || matches.length === 0) return [];

  const teamSeason = resolveTeamSeason(team, competitions, matches);
  const teamCodes = getTeamFcfCodes(team);

  const staffKeys = new Set<string>();
  for (const st of team.technicalTeam || []) {
    const cleaned = detectTechnicalStaffRole(st?.name || '', st?.role || '');
    const k = generatePlayerDeduplicationKey(cleaned.cleanName || st?.name || '');
    if (k) staffKeys.add(k);
  }

  const collectedStaffPassKeys = new Set<string>(staffKeys);
  const rawEntries: Array<{
    name: string;
    idFcf?: string;
    dorsal?: string | number;
    isGoalkeeper: boolean;
    isCaptain: boolean;
  }> = [];

  for (const m of matches) {
    if (!m || m.status === 'POSTPONED' || m.status === 'REST' || (m as any).isRestDay) continue;
    if (!matchHasOfficialActaRosters(m)) continue;

    const side = resolveSideForTeam(m, team, teamCodes);
    if (!side) continue;

    const mSeason = extractSeasonFromMatch(m, competitions);
    if (mSeason && teamSeason && mSeason !== teamSeason) continue;

    // Collect staff listed on this match's side so we never accidentally import staff as players
    const matchStaffList =
      side === 'local'
        ? m.fcfOfficialData?.tecnicos_equipo_local || (m.fcfOfficialData as any)?.oficiales_equipo_local || []
        : m.fcfOfficialData?.tecnicos_equipo_visitante || (m.fcfOfficialData as any)?.oficiales_equipo_visitante || [];
    if (Array.isArray(matchStaffList)) {
      for (const s of matchStaffList) {
        const sRaw = String(s?.nombre || s?.nom || s?.NOMBRE || s?.name || '').trim();
        if (!sRaw) continue;
        const det = detectTechnicalStaffRole(sRaw, String(s?.cargo || s?.carrec || s?.tipo_nombre || s?.role || ''));
        const k = generatePlayerDeduplicationKey(det.cleanName || sRaw);
        if (k) collectedStaffPassKeys.add(k);
      }
    }

    const offDataAny: any = m.fcfOfficialData;
    const officialSidePlayers =
      side === 'local'
        ? (Array.isArray(offDataAny?.jugadores_equipo_local) && offDataAny.jugadores_equipo_local.length > 0
            ? offDataAny.jugadores_equipo_local
            : offDataAny?.localPlayers)
        : (Array.isArray(offDataAny?.jugadores_equipo_visitante) && offDataAny.jugadores_equipo_visitante.length > 0
            ? offDataAny.jugadores_equipo_visitante
            : offDataAny?.visPlayers);

    const fallbackDetails =
      side === 'local' ? (m as any).lineupDetailsA : (m as any).lineupDetailsB;

    const sourceList =
      Array.isArray(officialSidePlayers) && officialSidePlayers.length > 0
        ? officialSidePlayers
        : Array.isArray(fallbackDetails)
          ? fallbackDetails
          : [];

    for (const item of sourceList) {
      if (!item) continue;
      const rawName = String(item.nombre || item.nom || item.NOMBRE || item.name || '').trim();
      if (!rawName || rawName.length < 2) continue;
      if (INVALID_PLAYER_NAME_RE.test(rawName) || STAFF_OR_REF_NAME_RE.test(rawName)) continue;

      const rawRole = String(
        item.posicion ||
          item.posicio ||
          item.POSICION ||
          item.cargo ||
          item.carrec ||
          item.tipo_nombre ||
          item.tipo ||
          ''
      ).trim();

      const staffCheck = detectTechnicalStaffRole(rawName, rawRole);
      if (staffCheck.isStaff) {
        const sKey = generatePlayerDeduplicationKey(staffCheck.cleanName || rawName);
        if (sKey) collectedStaffPassKeys.add(sKey);
        continue;
      }

      const displayName = formatPlayerDisplayName(rawName);
      if (!displayName || displayName.length < 2 || INVALID_PLAYER_NAME_RE.test(displayName)) continue;

      const rawFcfId = item.idjugador || item.id_jugador || item.codjugador || item.codigo_jugador || item.persona_id || item.idlicencia || item.idFcf || item.id;
      const validFcfId = rawFcfId && isRealFcfId(String(rawFcfId)) ? String(rawFcfId).trim() : undefined;

      const isGK = Boolean(
        item.isGoalkeeper ||
          item.portero === 1 ||
          item.portero === '1' ||
          item.porter === 1 ||
          item.porter === '1' ||
          /porter/i.test(rawRole)
      );
      const isCaptain = Boolean(
        item.isCaptain ||
          item.capitan === 1 ||
          item.capitan === '1' ||
          item.capità === 1 ||
          item.capità === '1'
      );

      rawEntries.push({
        name: displayName,
        idFcf: validFcfId,
        dorsal: item.dorsal ?? item.DORSAL ?? item.number,
        isGoalkeeper: isGK,
        isCaptain
      });
    }
  }

  // Deduplicate across all actas of this team (excluding anyone detected purely as technical staff)
  const aggregated: OfficialActaExtractedPlayer[] = [];
  for (const entry of rawEntries) {
    const k = generatePlayerDeduplicationKey(entry.name);
    if (!k || collectedStaffPassKeys.has(k)) continue;

    const existingIdx = aggregated.findIndex(
      a =>
        (entry.idFcf && a.idFcf && entry.idFcf === a.idFcf) ||
        arePlayersMatchingByNameAndSurname(
          { name: entry.name, idFcf: entry.idFcf },
          { name: a.name, idFcf: a.idFcf }
        )
    );

    const bestDorsal = resolveBestDorsal(entry.dorsal, existingIdx >= 0 ? aggregated[existingIdx].number : undefined);

    if (existingIdx >= 0) {
      const prev = aggregated[existingIdx];
      aggregated[existingIdx] = {
        name: entry.name.length > prev.name.length ? entry.name : prev.name,
        idFcf: prev.idFcf || entry.idFcf,
        number: bestDorsal.number ?? prev.number,
        isGoalkeeper: prev.isGoalkeeper || entry.isGoalkeeper,
        isCaptain: prev.isCaptain || entry.isCaptain,
        appearances: prev.appearances + 1
      };
    } else {
      aggregated.push({
        name: entry.name,
        idFcf: entry.idFcf,
        number: bestDorsal.number,
        isGoalkeeper: entry.isGoalkeeper,
        isCaptain: entry.isCaptain,
        appearances: 1
      });
    }
  }

  return aggregated;
}

/**
 * Checks whether an existing player record appears in any downloaded official match acta
 * of the given team, so FCF partial roster syncs never accidentally wipe players from actas.
 */
export function isPlayerConfirmedInOfficialActas(
  player: Pick<Player, 'name' | 'idFcf'>,
  team: Team,
  matches: Match[],
  competitions: Competition[] = [],
  preExtractedActaPlayers?: OfficialActaExtractedPlayer[]
): boolean {
  const list = preExtractedActaPlayers ?? extractOfficialActaPlayersForTeam(team, matches, competitions);
  if (list.length === 0) return false;
  return list.some(
    ap =>
      (isRealFcfId(player.idFcf) && isRealFcfId(ap.idFcf) && player.idFcf!.trim() === ap.idFcf!.trim()) ||
      arePlayersMatchingByNameAndSurname(player, ap)
  );
}

export interface SyncActaRostersParams {
  teams: Team[];
  players: Player[];
  matches: Match[];
  competitions: Competition[];
  clubProfile?: ClubProfile | null;
  createAvatar: (number: number, name: string, color: string) => string;
  targetTeamIds?: string[];
}

export interface SyncActaRostersResult {
  allPlayers: Player[];
  createdPlayers: Player[];
  updatedPlayers: Player[];
  changedPlayers: Player[];
  addedCount: number;
  updatedCount: number;
}

/**
 * Synchronizes players found in downloaded official match actas into each club team's roster.
 * - Never steals or mutates records from other teams.
 * - Preserves existing loan links, injuries, and manual drops.
 * - Materializes missing players (including lower-category call-ups who played in higher teams' actas)
 *   so team rosters stay complete and cross-team loan detection can link them.
 */
export function syncMissingActaPlayersIntoRosters({
  teams,
  players,
  matches,
  competitions,
  clubProfile = null,
  createAvatar,
  targetTeamIds
}: SyncActaRostersParams): SyncActaRostersResult {
  const targetFilter = targetTeamIds ? new Set(targetTeamIds) : null;
  const clubTeams = teams.filter(
    t => !t.isRival && isTeamInMyClub(t, clubProfile) && (!targetFilter || targetFilter.has(t.id))
  );

  if (clubTeams.length === 0 || matches.length === 0) {
    return {
      allPlayers: players,
      createdPlayers: [],
      updatedPlayers: [],
      changedPlayers: [],
      addedCount: 0,
      updatedCount: 0
    };
  }

  let workingPlayers = [...players];
  const createdPlayers: Player[] = [];
  const updatedMap = new Map<string, Player>();

  const teamSeasonCache = new Map<string, string>();
  const getTeamSeason = (t: Team) => {
    if (!teamSeasonCache.has(t.id)) {
      teamSeasonCache.set(t.id, resolveTeamSeason(t, competitions, matches));
    }
    return teamSeasonCache.get(t.id)!;
  };

  for (const team of clubTeams) {
    const actaPlayers = extractOfficialActaPlayersForTeam(team, matches, competitions);
    if (actaPlayers.length === 0) continue;

    const teamSeason = getTeamSeason(team);
    const teamIsFemale = isFemaleTeam(team, competitions);

    for (const ap of actaPlayers) {
      const existingIdx = workingPlayers.findIndex(
        p =>
          p.teamId === team.id &&
          ((isRealFcfId(p.idFcf) && isRealFcfId(ap.idFcf) && p.idFcf!.trim() === ap.idFcf!.trim()) ||
            arePlayersMatchingByNameAndSurname(p, ap))
      );

      if (existingIdx >= 0) {
        const existing = workingPlayers[existingIdx];
        let changed = false;
        let nextPlayer = { ...existing };

        if (!isRealFcfId(existing.idFcf) && isRealFcfId(ap.idFcf)) {
          nextPlayer.idFcf = ap.idFcf;
          changed = true;
        } else if (!existing.idFcf) {
          nextPlayer.idFcf = resolveValidFcfId(ap.idFcf, existing.name);
          changed = true;
        }

        if ((!existing.number || existing.number <= 0) && ap.number && ap.number > 0) {
          nextPlayer.number = ap.number;
          changed = true;
        }

        if (ap.isGoalkeeper && existing.position !== 'GK') {
          nextPlayer.position = 'GK';
          changed = true;
        }

        if (ap.isCaptain && !existing.isCaptain) {
          nextPlayer.isCaptain = true;
          changed = true;
        }

        // Restore auto-dropped records if player actively played in official actas, unless a same-season record is manuallyDropped
        const matchingDroppedSibling = workingPlayers.some(sp => {
          if (sp.id === existing.id || sp.status !== 'dropped' || !sp.manuallyDropped) return false;
          const spTeam = teams.find(tm => tm.id === sp.teamId);
          if (spTeam && !( (sp.originalTeamId === existing.teamId || existing.originalTeamId === sp.teamId) && !spTeam.season ) && getTeamSeason(spTeam) !== teamSeason) {
            return false;
          }
          return (
            (isRealFcfId(sp.idFcf) && (isRealFcfId(existing.idFcf) || isRealFcfId(ap.idFcf)) && sp.idFcf!.trim() === (ap.idFcf || existing.idFcf)!.trim()) ||
            arePlayersMatchingByNameAndSurname(sp, existing) ||
            arePlayersMatchingByNameAndSurname(sp, ap)
          );
        });
        if (matchingDroppedSibling && !(existing.status === 'dropped' && existing.manuallyDropped)) {
          nextPlayer.status = 'dropped';
          nextPlayer.manuallyDropped = true;
          nextPlayer.isInjured = false;
          nextPlayer.seasonalTeamId = undefined;
          nextPlayer.destinationTeamId = undefined;
          changed = true;
        } else if (existing.status === 'dropped' && !existing.manuallyDropped && !matchingDroppedSibling) {
          nextPlayer.status = 'squad';
          changed = true;
        }

        if (teamIsFemale && hasExplicitPlayerGender(existing) === null) {
          nextPlayer.gender = 'F';
          nextPlayer.isFemenino = true;
          changed = true;
        }

        if (changed) {
          workingPlayers[existingIdx] = nextPlayer;
          updatedMap.set(nextPlayer.id, nextPlayer);
        }
        continue;
      }

      // Check same-season sibling records ONLY for inheriting photo, valid FCF ID, gender, Baja, or active-loan origin status
      const sameSeasonSiblings = workingPlayers.filter(sp => {
        if (sp.teamId === team.id) return false;
        const spTeam = teams.find(tm => tm.id === sp.teamId);
        if (spTeam && getTeamSeason(spTeam) !== teamSeason) return false;
        return (
          (isRealFcfId(sp.idFcf) && isRealFcfId(ap.idFcf) && sp.idFcf!.trim() === ap.idFcf!.trim()) ||
          arePlayersMatchingByNameAndSurname(sp, ap)
        );
      });

      const siblingManuallyDropped = sameSeasonSiblings.some(
        sp => sp.status === 'dropped' && Boolean(sp.manuallyDropped)
      );

      // Did another record already mark this player as actively loaned OUT from THIS exact team?
      const activeLoanOutFromThisTeam = !siblingManuallyDropped && sameSeasonSiblings.find(
        sp =>
          sp.originalTeamId === team.id &&
          (sp.status === 'loan_season' || sp.status === 'loan_temporary')
      );

      const siblingWithRealPhoto = sameSeasonSiblings.find(sp => isRealPhoto(sp.photoUrl));
      const siblingWithRealFcf = sameSeasonSiblings.find(sp => isRealFcfId(sp.idFcf));
      const siblingFemale = sameSeasonSiblings.some(sp => {
        if (hasExplicitPlayerGender(sp) === 'F') return true;
        const spTeam = teams.find(tm => tm.id === sp.teamId);
        return Boolean(spTeam && isFemaleTeam(spTeam, competitions) && hasExplicitPlayerGender(sp) !== 'M');
      });
      const siblingExplicitMale = sameSeasonSiblings.some(sp => hasExplicitPlayerGender(sp) === 'M');
      const resolvedFemale = (teamIsFemale || siblingFemale) && !siblingExplicitMale;

      const resolvedFcfId = resolveValidFcfId(
        ap.idFcf || siblingWithRealFcf?.idFcf,
        ap.name
      );
      const assignedNum = ap.number ?? 0;
      const newStatus: PlayerStatus = siblingManuallyDropped
        ? 'dropped'
        : activeLoanOutFromThisTeam
          ? 'return_available'
          : 'squad';
      const newPlayerId = 'p_' + Math.random().toString(36).substr(2, 9);

      const created: Player = {
        id: newPlayerId,
        idFcf: resolvedFcfId,
        teamId: team.id,
        originalTeamId: team.id,
        name: ap.name,
        number: assignedNum,
        position: normalizePlayerPosition(undefined, ap.isGoalkeeper),
        isCaptain: ap.isCaptain || undefined,
        photoUrl: siblingWithRealPhoto?.photoUrl || createAvatar(assignedNum, ap.name, team.primaryColor || '#10b981'),
        stats: {
          goals: 0,
          assists: 0,
          yellowCards: 0,
          redCards: 0,
          fouls: 0,
          minutesPlayed: 0,
          matchesPlayed: ap.appearances || 0
        },
        status: newStatus,
        ...(siblingManuallyDropped ? { manuallyDropped: true, isInjured: false } : {}),
        ...(resolvedFemale ? { gender: 'F' as const, isFemenino: true } : {})
      };

      workingPlayers.push(created);
      createdPlayers.push(created);
    }
  }

  const updatedPlayers = Array.from(updatedMap.values()).filter(
    up => !createdPlayers.some(cp => cp.id === up.id)
  );
  const changedPlayers = [...createdPlayers, ...updatedPlayers];

  return {
    allPlayers: workingPlayers,
    createdPlayers,
    updatedPlayers,
    changedPlayers,
    addedCount: createdPlayers.length,
    updatedCount: updatedPlayers.length
  };
}
