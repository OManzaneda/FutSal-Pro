import { AppState, Match, Competition, Team, Player, Formation, getNormalizedClubKey } from '../types.ts';
import { normalizeMatchDate } from './utils.ts';
import { arePlayersMatchingByNameAndSurname } from './teamDeduplication.ts';
import { isRealFcfId } from './playerDeduplication.ts';

export interface MergeResult {
  mergedState: AppState;
  stats: {
    addedMatchesFromRemote: number;
    addedCompetitionsFromRemote: number;
    localMatchesPreserved: number;
    localCompetitionsPreserved: number;
    totalMatches: number;
    totalCompetitions: number;
  };
}

/**
 * Compares two versions of the same match to select the most complete and up-to-date one.
 */
function resolveMatchConflict(local: Match, remote: Match): Match {
  // 1. Status comparison: FINISHED always beats SCHEDULED
  if (local.status === 'FINISHED' && remote.status === 'SCHEDULED') return local;
  if (remote.status === 'FINISHED' && local.status === 'SCHEDULED') return remote;

  // 2. Events comparison: More recorded events usually means more complete match activity
  const localEventsCount = local.events?.length || 0;
  const remoteEventsCount = remote.events?.length || 0;
  if (localEventsCount > remoteEventsCount) return local;
  if (remoteEventsCount > localEventsCount) return remote;

  // 3. Scores comparison: Defined scores beat undefined
  const localHasScores = local.scoreA !== undefined && local.scoreB !== undefined;
  const remoteHasScores = remote.scoreA !== undefined && remote.scoreB !== undefined;
  if (localHasScores && !remoteHasScores) return local;
  if (remoteHasScores && !localHasScores) return remote;

  // 4. Timestamp / Date comparison
  const localTime = new Date((local as any).updatedAt || local.date || 0).getTime();
  const remoteTime = new Date((remote as any).updatedAt || remote.date || 0).getTime();
  if (remoteTime > localTime) return remote;
  if (localTime > remoteTime) return local;

  // 5. Default: prefer local edits
  const mergedIncluded = Array.from(new Set([...(local.includedPlayers || []), ...(remote.includedPlayers || [])]));
  return {
    ...remote,
    ...local,
    captainId: local.captainId ?? remote.captainId,
    playerNumbers: { ...(remote.playerNumbers || {}), ...(local.playerNumbers || {}) },
    includedPlayers: mergedIncluded,
    removedPlayers: Array.from(new Set([...(local.removedPlayers || []), ...(remote.removedPlayers || [])])).filter(id => !mergedIncluded.includes(id)),
    events: (local.events && local.events.length > 0) ? local.events : (remote.events || []),
    notes: local.notes || remote.notes
  };
}

/**
 * Intelligent non-destructive bidirectional merge between local app state and remote Drive data.
 * Guarantees that neither local matches/competitions nor remote matches/competitions are deleted.
 * Performs strict player deduplication based on:
 * - Nombre y Apellidos (via arePlayersMatchingByNameAndSurname)
 * - Equipo (via teamId / mapped team)
 * - Temporada (team season / player season)
 * Automatically remaps player and team references in all matches and events to prevent duplicate records or orphaned references.
 */
export function mergeAppState(localState: AppState, remoteData: any): MergeResult {
  // Collect deleted IDs from both local and remote
  const localDeleted = localState.deletedEntityIds || {};
  const remoteDeleted = remoteData?.deletedEntityIds || {};

  const deletedMatches = new Set<string>([
    ...(Array.isArray(localDeleted.matches) ? localDeleted.matches : []),
    ...(Array.isArray(remoteDeleted.matches) ? remoteDeleted.matches : [])
  ]);
  const deletedCompetitions = new Set<string>([
    ...(Array.isArray(localDeleted.competitions) ? localDeleted.competitions : []),
    ...(Array.isArray(remoteDeleted.competitions) ? remoteDeleted.competitions : [])
  ]);
  const deletedTeams = new Set<string>([
    ...(Array.isArray(localDeleted.teams) ? localDeleted.teams : []),
    ...(Array.isArray(remoteDeleted.teams) ? remoteDeleted.teams : [])
  ]);
  const deletedPlayers = new Set<string>([
    ...(Array.isArray(localDeleted.players) ? localDeleted.players : []),
    ...(Array.isArray(remoteDeleted.players) ? remoteDeleted.players : [])
  ]);
  const deletedFormations = new Set<string>([
    ...(Array.isArray(localDeleted.formations) ? localDeleted.formations : []),
    ...(Array.isArray(remoteDeleted.formations) ? remoteDeleted.formations : [])
  ]);

  // ID Remapping maps
  const teamIdMap = new Map<string, string>();
  const playerIdMap = new Map<string, string>();

  // --- 1. Teams Merge ---
  const localTeams = Array.isArray(localState.teams) ? localState.teams : [];
  const remoteTeams = Array.isArray(remoteData?.teams) ? remoteData.teams : [];
  const teamMap = new Map<string, Team>();

  localTeams.forEach(t => {
    if (t && t.id && !deletedTeams.has(t.id)) teamMap.set(t.id, t);
  });

  remoteTeams.forEach(rt => {
    if (!rt || !rt.id || deletedTeams.has(rt.id)) return;
    if (!teamMap.has(rt.id)) {
      // Check if an existing team with the same normalized name, category, and season already exists
      const rtCat = (rt.category || '').trim().toLowerCase();
      const rtSeason = (rt.season || '2026-2027').trim();
      const rtClubKey = getNormalizedClubKey(rt);
      const rtName = (rt.name || '').trim().toLowerCase();

      const existingMatch = Array.from(teamMap.values()).find(t => {
        const tSeason = (t.season || '2026-2027').trim();
        if (tSeason !== rtSeason) return false;
        const sameRival = Boolean(t.isRival) === Boolean(rt.isRival);
        if (!sameRival) return false;
        
        // Exact name match or same club key
        const tName = (t.name || '').trim().toLowerCase();
        const tClubKey = getNormalizedClubKey(t);
        const nameMatches = tName === rtName || tClubKey === rtClubKey;
        if (!nameMatches) return false;

        const tCat = (t.category || '').trim().toLowerCase();
        return !rtCat || !tCat || tCat === rtCat;
      });

      if (existingMatch) {
        teamIdMap.set(rt.id, existingMatch.id);
        teamMap.set(existingMatch.id, {
          ...rt,
          ...existingMatch,
          logoUrl: existingMatch.logoUrl || rt.logoUrl,
          fcfClubId: existingMatch.fcfClubId || rt.fcfClubId,
          fcfClubCode: existingMatch.fcfClubCode || rt.fcfClubCode,
          venue: existingMatch.venue || rt.venue,
          city: existingMatch.city || rt.city,
          tactics: existingMatch.tactics || rt.tactics,
        });
      } else {
        teamMap.set(rt.id, rt);
      }
    } else {
      const existing = teamMap.get(rt.id)!;
      teamMap.set(rt.id, {
        ...rt,
        ...existing,
        logoUrl: existing.logoUrl || rt.logoUrl,
        fcfClubId: existing.fcfClubId || rt.fcfClubId,
        fcfClubCode: existing.fcfClubCode || rt.fcfClubCode,
        venue: existing.venue || rt.venue,
        city: existing.city || rt.city,
        tactics: existing.tactics || rt.tactics,
      });
    }
  });
  const mergedTeams = Array.from(teamMap.values());

  const getTeamSeason = (teamId?: string): string => {
    if (!teamId) return '2026-2027';
    const t = teamMap.get(teamId);
    return (t?.season || '2026-2027').trim();
  };

  // --- 2. Players Merge (Strict: Nombre y Apellidos + Equipo + Temporada) ---
  const localPlayers = Array.isArray(localState.players) ? localState.players : [];
  const remotePlayers = Array.isArray(remoteData?.players) ? remoteData.players : [];
  const playerMap = new Map<string, Player>();

  localPlayers.forEach(p => {
    if (p && p.id && !deletedPlayers.has(p.id)) {
      playerMap.set(p.id, p);
    }
  });

  const isRealPhoto = (url?: string) => Boolean(url && !url.startsWith('data:image/svg'));

  remotePlayers.forEach(rp => {
    if (!rp || !rp.id || deletedPlayers.has(rp.id)) return;

    // Map remote player's team to canonical team ID
    const resolvedTeamId = teamIdMap.get(rp.teamId) || rp.teamId;
    const rpSeason = (((rp as any).season || getTeamSeason(resolvedTeamId)) as string).trim();

    // Look for duplicate/matching player by:
    // 1) Same internal ID
    // 2) Official FCF ID match in the same team
    // 3) Or Same Nombre y Apellidos + Same Equipo + Same Temporada
    let matchingPlayer: Player | undefined = undefined;

    if (playerMap.has(rp.id)) {
      matchingPlayer = playerMap.get(rp.id);
    } else {
      const rpRealFcfId = isRealFcfId(rp.idFcf) ? rp.idFcf!.trim() : null;
      matchingPlayer = Array.from(playerMap.values()).find(lp => {
        if (!lp) return false;
        // Must belong to same team
        if (lp.teamId !== resolvedTeamId) return false;

        // Official FCF ID match in same team
        const lpRealFcfId = isRealFcfId(lp.idFcf) ? lp.idFcf!.trim() : null;
        if (rpRealFcfId && lpRealFcfId && rpRealFcfId === lpRealFcfId) {
          return true;
        }

        // Must belong to same season
        const lpSeason = (((lp as any).season || getTeamSeason(lp.teamId)) as string).trim();
        if (lpSeason !== rpSeason) return false;
        // Must match by name & surname
        return arePlayersMatchingByNameAndSurname(lp, rp);
      });
    }

    if (matchingPlayer) {
      playerIdMap.set(rp.id, matchingPlayer.id);

      let chosenPhoto = matchingPlayer.photoUrl;
      if (!isRealPhoto(chosenPhoto) && isRealPhoto(rp.photoUrl)) {
        chosenPhoto = rp.photoUrl;
      } else if (!chosenPhoto) {
        chosenPhoto = rp.photoUrl;
      }

      // Preserve official FCF ID (the "bueno")
      const chosenFcfId = isRealFcfId(matchingPlayer.idFcf)
        ? matchingPlayer.idFcf
        : (isRealFcfId(rp.idFcf) ? rp.idFcf : (matchingPlayer.idFcf || rp.idFcf));

      playerMap.set(matchingPlayer.id, {
        ...rp,
        ...matchingPlayer,
        teamId: resolvedTeamId,
        idFcf: chosenFcfId,
        number: matchingPlayer.number || rp.number || 0,
        status: matchingPlayer.status || rp.status || 'squad',
        photoUrl: chosenPhoto,
        secondaryPosition: matchingPlayer.secondaryPosition || rp.secondaryPosition,
        stats: {
          goals: Math.max(matchingPlayer.stats?.goals || 0, rp.stats?.goals || 0),
          assists: Math.max(matchingPlayer.stats?.assists || 0, rp.stats?.assists || 0),
          yellowCards: Math.max(matchingPlayer.stats?.yellowCards || 0, rp.stats?.yellowCards || 0),
          redCards: Math.max(matchingPlayer.stats?.redCards || 0, rp.stats?.redCards || 0),
          fouls: Math.max(matchingPlayer.stats?.fouls || 0, rp.stats?.fouls || 0),
          minutesPlayed: Math.max(matchingPlayer.stats?.minutesPlayed || 0, rp.stats?.minutesPlayed || 0),
          matchesPlayed: Math.max(matchingPlayer.stats?.matchesPlayed || 0, rp.stats?.matchesPlayed || 0),
        }
      });
    } else {
      // New player from remote: assign canonical team ID
      playerMap.set(rp.id, {
        ...rp,
        teamId: resolvedTeamId
      });
    }
  });

  const mergedPlayers = Array.from(playerMap.values());

  // Helper to remap an individual match's teams, players, lineups, and events
  const remapMatchEntities = (m: Match): Match => {
    const remappedTeamA = teamIdMap.get(m.teamAId) || m.teamAId;
    const remappedTeamB = teamIdMap.get(m.teamBId) || m.teamBId;

    const remapPlayerIdList = (list?: string[]) =>
      (list || []).map(id => playerIdMap.get(id) || id);

    let remappedPlayerNumbers: Record<string, number> | undefined = undefined;
    if (m.playerNumbers) {
      remappedPlayerNumbers = {};
      Object.entries(m.playerNumbers).forEach(([pId, num]) => {
        const canonicalPId = playerIdMap.get(pId) || pId;
        remappedPlayerNumbers![canonicalPId] = num;
      });
    }

    const remappedEvents = (m.events || []).map(ev => ({
      ...ev,
      teamId: ev.teamId ? (teamIdMap.get(ev.teamId) || ev.teamId) : undefined,
      playerId: ev.playerId ? (playerIdMap.get(ev.playerId) || ev.playerId) : undefined,
      relatedPlayerId: ev.relatedPlayerId ? (playerIdMap.get(ev.relatedPlayerId) || ev.relatedPlayerId) : undefined,
    }));

    return {
      ...m,
      teamAId: remappedTeamA,
      teamBId: remappedTeamB,
      lineupA: remapPlayerIdList(m.lineupA),
      lineupB: remapPlayerIdList(m.lineupB),
      initialLineupA: remapPlayerIdList(m.initialLineupA),
      initialLineupB: remapPlayerIdList(m.initialLineupB),
      captainId: m.captainId ? (playerIdMap.get(m.captainId) || m.captainId) : undefined,
      includedPlayers: remapPlayerIdList(m.includedPlayers),
      removedPlayers: remapPlayerIdList(m.removedPlayers),
      playerNumbers: remappedPlayerNumbers,
      events: remappedEvents
    };
  };

  // --- 3. Competitions Merge ---
  const localCompetitions = Array.isArray(localState.competitions) ? localState.competitions : [];
  const remoteCompetitions = Array.isArray(remoteData?.competitions) ? remoteData.competitions : [];

  const compMap = new Map<string, Competition>();
  localCompetitions.forEach(c => {
    if (c && c.id && !deletedCompetitions.has(c.id)) compMap.set(c.id, c);
  });

  let addedCompetitionsFromRemote = 0;
  remoteCompetitions.forEach(rc => {
    if (!rc || !rc.id || deletedCompetitions.has(rc.id)) return;
    const remappedTeamId = rc.teamId ? (teamIdMap.get(rc.teamId) || rc.teamId) : rc.teamId;
    const remappedParticipating = (rc.participatingTeamIds || []).map(tId => teamIdMap.get(tId) || tId);

    if (!compMap.has(rc.id)) {
      compMap.set(rc.id, {
        ...rc,
        teamId: remappedTeamId,
        participatingTeamIds: remappedParticipating
      });
      addedCompetitionsFromRemote++;
    } else {
      const existing = compMap.get(rc.id)!;
      compMap.set(rc.id, {
        ...existing,
        name: existing.name || rc.name,
        division: existing.division || rc.division,
        teamId: existing.teamId || remappedTeamId,
        participatingTeamIds: existing.participatingTeamIds || remappedParticipating,
        createdAt: existing.createdAt || rc.createdAt
      });
    }
  });

  const mergedCompetitions = Array.from(compMap.values());

  // --- 4. Matches & History Merge (with Entity Remapping) ---
  const localAllMatches = [
    ...(Array.isArray(localState.matches) ? localState.matches : []),
    ...(Array.isArray(localState.history) ? localState.history : [])
  ];
  const localMatchMap = new Map<string, Match>();
  localAllMatches.forEach(m => {
    if (m && m.id && !deletedMatches.has(m.id)) {
      localMatchMap.set(m.id, remapMatchEntities(m));
    }
  });

  const remoteAllMatches = [
    ...(Array.isArray(remoteData?.matches) ? remoteData.matches : []),
    ...(Array.isArray(remoteData?.history) ? remoteData.history : [])
  ];

  const matchMap = new Map<string, Match>(localMatchMap);
  let addedMatchesFromRemote = 0;

  remoteAllMatches.forEach(rawRm => {
    if (!rawRm || !rawRm.id || deletedMatches.has(rawRm.id)) return;
    const rm = remapMatchEntities(rawRm);

    if (!matchMap.has(rm.id)) {
      const existingMatchWithSameTeamsAndDate = Array.from(matchMap.values()).find(m => {
        const sameTeams = (m.teamAId === rm.teamAId && m.teamBId === rm.teamBId) || (m.teamAId === rm.teamBId && m.teamBId === rm.teamAId);
        const sameDate = m.date && rm.date && normalizeMatchDate(m.date) === normalizeMatchDate(rm.date);
        const sameJornada = (m as any).jornada && (rm as any).jornada && String((m as any).jornada) === String((rm as any).jornada);
        return sameTeams && (sameDate || sameJornada);
      });

      if (existingMatchWithSameTeamsAndDate) {
        const resolved = resolveMatchConflict(existingMatchWithSameTeamsAndDate, rm);
        matchMap.set(existingMatchWithSameTeamsAndDate.id, resolved);
      } else {
        matchMap.set(rm.id, rm);
        addedMatchesFromRemote++;
      }
    } else {
      const localVer = matchMap.get(rm.id)!;
      const resolved = resolveMatchConflict(localVer, rm);
      matchMap.set(rm.id, resolved);
    }
  });

  const mergedMatches = Array.from(matchMap.values());

  // --- 5. Formations Merge ---
  const localFormations = Array.isArray((localState as any).formations) ? (localState as any).formations : [];
  const remoteFormations = Array.isArray(remoteData?.formations) ? remoteData.formations : [];
  const formationMap = new Map<string, Formation>();

  localFormations.forEach((f: Formation) => {
    if (f && f.id && !deletedFormations.has(f.id)) formationMap.set(f.id, f);
  });
  remoteFormations.forEach((rf: Formation) => {
    if (rf && rf.id && !deletedFormations.has(rf.id) && !formationMap.has(rf.id)) {
      const remappedTeamId = rf.teamId ? (teamIdMap.get(rf.teamId) || rf.teamId) : rf.teamId;
      formationMap.set(rf.id, { ...rf, teamId: remappedTeamId });
    }
  });
  const mergedFormations = Array.from(formationMap.values());

  // --- 6. Settings Merge ---
  const mergedCustomFlags = {
    ...(remoteData?.settings?.customFlags || {}),
    ...(localState.settings?.customFlags || {})
  };

  const now = new Date().toISOString();
  const mergedSettings = {
    ...remoteData?.settings,
    ...localState.settings,
    customFlags: mergedCustomFlags,
    lastBackupDate: now
  };

  const mergedState: AppState = {
    teams: mergedTeams,
    players: mergedPlayers,
    matches: mergedMatches,
    competitions: mergedCompetitions,
    history: mergedMatches,
    settings: mergedSettings,
    user: localState.user || remoteData?.user,
    deletedEntityIds: {
      matches: Array.from(deletedMatches),
      competitions: Array.from(deletedCompetitions),
      teams: Array.from(deletedTeams),
      players: Array.from(deletedPlayers),
      formations: Array.from(deletedFormations)
    }
  };
  (mergedState as any).formations = mergedFormations;

  return {
    mergedState,
    stats: {
      addedMatchesFromRemote,
      addedCompetitionsFromRemote,
      localMatchesPreserved: localMatchMap.size,
      localCompetitionsPreserved: localCompetitions.length,
      totalMatches: mergedMatches.length,
      totalCompetitions: mergedCompetitions.length
    }
  };
}
