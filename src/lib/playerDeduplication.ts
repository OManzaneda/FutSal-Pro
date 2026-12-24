import { Player, Team, Match } from '../types';
import { arePlayersMatchingByNameAndSurname } from './teamDeduplication';

export interface DuplicatePlayerGroup {
  groupId: string;
  teamId: string;
  teamName: string;
  isRival?: boolean;
  canonicalPlayerId: string;
  players: Player[];
  selected: boolean;
}

export const isRealPhoto = (url?: string): boolean => {
  if (!url) return false;
  if (url.startsWith('data:image/svg+xml')) return false;
  if (url.includes('dicebear') || url.includes('ui-avatars')) return false;
  return true;
};

export const isRealFcfId = (id?: string | number): boolean => {
  if (!id) return false;
  const trimmed = String(id).trim();
  if (trimmed.length === 0) return false;
  if (trimmed.startsWith('FCF-')) return false; // Legacy prefix
  if (trimmed.startsWith('p_') || trimmed.startsWith('comp_') || trimmed.startsWith('team_')) return false; // Internal DB IDs
  // Real or deterministic FCF player licenses are numeric (between 4 and 20 digits)
  if (!/^\d{4,20}$/.test(trimmed)) return false;
  return true;
};

export const generateDeterministicFcfId = (name?: string): string => {
  const clean = (name || 'jugador')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .sort()
    .join('_');
  let hash = 0;
  for (let i = 0; i < clean.length; i++) {
    hash = ((hash << 5) - hash) + clean.charCodeAt(i);
    hash |= 0;
  }
  return String(100000 + Math.abs(hash % 900000));
};

export const resolveValidFcfId = (candidateId?: string | number, playerName?: string): string => {
  if (candidateId !== undefined && candidateId !== null) {
    const trimmed = String(candidateId).trim();
    if (/^\d{4,20}$/.test(trimmed)) {
      return trimmed;
    }
    const stripped = trimmed.replace(/^FCF-/i, '').trim();
    if (/^\d{4,20}$/.test(stripped)) {
      return stripped;
    }
  }
  return generateDeterministicFcfId(playerName);
};

/**
 * Finds all groups of duplicate players within the given teams and players list.
 * Prioritizes official FCF IDs as the golden rule of authority.
 */
export function findDuplicatePlayerGroups(
  teams: Team[],
  players: Player[],
  scope: 'all_local' | 'all_rival' | 'single',
  singleTeamId?: string
): DuplicatePlayerGroup[] {
  // Filter relevant teams based on scope
  let relevantTeams = teams;
  if (scope === 'single' && singleTeamId) {
    relevantTeams = teams.filter(t => t.id === singleTeamId);
  } else if (scope === 'all_local') {
    relevantTeams = teams.filter(t => !t.isRival);
  } else if (scope === 'all_rival') {
    relevantTeams = teams.filter(t => t.isRival);
  }

  const groups: DuplicatePlayerGroup[] = [];

  for (const team of relevantTeams) {
    const teamPlayers = players.filter(p => p.teamId === team.id);
    if (teamPlayers.length < 2) continue;

    const visited = new Set<string>();

    for (let i = 0; i < teamPlayers.length; i++) {
      const p1 = teamPlayers[i];
      if (visited.has(p1.id)) continue;

      const groupMembers: Player[] = [p1];

      for (let j = i + 1; j < teamPlayers.length; j++) {
        const p2 = teamPlayers[j];
        if (visited.has(p2.id)) continue;

        // Duplicate criteria:
        // 1. Same official FCF ID in this team (indisputable exact same player)
        // 2. Or matching by Name & Surnames
        const p1HasFcf = isRealFcfId(p1.idFcf);
        const p2HasFcf = isRealFcfId(p2.idFcf);
        const sameFcf = p1HasFcf && p2HasFcf && p1.idFcf!.trim() === p2.idFcf!.trim();
        const matchesName = arePlayersMatchingByNameAndSurname(p1, p2);

        if (sameFcf || matchesName) {
          groupMembers.push(p2);
          visited.add(p2.id);
        }
      }

      if (groupMembers.length > 1) {
        visited.add(p1.id);

        // Pick best candidate as default canonical:
        // 1. GOLDEN RULE: Official FCF ID takes absolute priority (the "bueno")
        // 2. Has real photo
        // 3. Has highest matches played or goals
        // 4. Has non-zero dorsal
        const sorted = [...groupMembers].sort((a, b) => {
          const aFcf = isRealFcfId(a.idFcf) ? 1 : 0;
          const bFcf = isRealFcfId(b.idFcf) ? 1 : 0;
          if (bFcf !== aFcf) return bFcf - aFcf;

          const aRealPhoto = isRealPhoto(a.photoUrl) ? 1 : 0;
          const bRealPhoto = isRealPhoto(b.photoUrl) ? 1 : 0;
          if (bRealPhoto !== aRealPhoto) return bRealPhoto - aRealPhoto;

          const aStats = (a.stats?.matchesPlayed || (a as any).matchesPlayed || 0) + (a.stats?.goals || (a as any).goals || 0);
          const bStats = (b.stats?.matchesPlayed || (b as any).matchesPlayed || 0) + (b.stats?.goals || (b as any).goals || 0);
          if (bStats !== aStats) return bStats - aStats;

          const aDorsal = (a.number && a.number > 0) ? 1 : 0;
          const bDorsal = (b.number && b.number > 0) ? 1 : 0;
          return bDorsal - aDorsal;
        });

        groups.push({
          groupId: `group_${team.id}_${p1.id}`,
          teamId: team.id,
          teamName: team.name,
          isRival: team.isRival,
          canonicalPlayerId: sorted[0].id,
          players: groupMembers,
          selected: true
        });
      }
    }
  }

  return groups;
}

/**
 * Executes unification of the selected duplicate player groups.
 * Remaps all references across matches, events, lineups, and returns updated players & matches.
 */
export function executePlayerUnification(
  groups: DuplicatePlayerGroup[],
  allPlayers: Player[],
  allMatches: Match[]
): {
  updatedPlayers: Player[];
  updatedMatches: Match[];
  mergedPlayerCount: number;
} {
  const selectedGroups = groups.filter(g => g.selected && g.players.length > 1);
  if (selectedGroups.length === 0) {
    return {
      updatedPlayers: allPlayers,
      updatedMatches: allMatches,
      mergedPlayerCount: 0
    };
  }

  const idRemap = new Map<string, string>(); // duplicateId -> canonicalId
  const canonicalPlayerMap = new Map<string, Player>();
  const playersToRemove = new Set<string>();

  for (const group of selectedGroups) {
    const canonical = group.players.find(p => p.id === group.canonicalPlayerId) || group.players[0];
    const duplicates = group.players.filter(p => p.id !== canonical.id);

    // Look for official FCF ID across group members
    const officialFcfCandidate = group.players.find(p => isRealFcfId(p.idFcf));

    const unifiedPlayer: Player = {
      ...canonical,
      idFcf: (officialFcfCandidate && isRealFcfId(officialFcfCandidate.idFcf))
        ? officialFcfCandidate.idFcf
        : canonical.idFcf,
      stats: {
        matchesPlayed: canonical.stats?.matchesPlayed || (canonical as any).matchesPlayed || 0,
        goals: canonical.stats?.goals || (canonical as any).goals || 0,
        assists: canonical.stats?.assists || (canonical as any).assists || 0,
        yellowCards: canonical.stats?.yellowCards || (canonical as any).yellowCards || 0,
        redCards: canonical.stats?.redCards || (canonical as any).redCards || 0,
        fouls: canonical.stats?.fouls || (canonical as any).fouls || 0,
        minutesPlayed: canonical.stats?.minutesPlayed || (canonical as any).minutesPlayed || 0
      }
    };

    for (const dup of duplicates) {
      idRemap.set(dup.id, canonical.id);
      playersToRemove.add(dup.id);

      // Consolidate photo
      if (!isRealPhoto(unifiedPlayer.photoUrl) && isRealPhoto(dup.photoUrl)) {
        unifiedPlayer.photoUrl = dup.photoUrl;
      }

      // Consolidate dorsal
      if ((!unifiedPlayer.number || unifiedPlayer.number <= 0) && dup.number && dup.number > 0) {
        unifiedPlayer.number = dup.number;
      }

      // Consolidate stats
      const dupMatches = dup.stats?.matchesPlayed || (dup as any).matchesPlayed || 0;
      const dupGoals = dup.stats?.goals || (dup as any).goals || 0;
      const dupAssists = dup.stats?.assists || (dup as any).assists || 0;
      const dupYellow = dup.stats?.yellowCards || (dup as any).yellowCards || 0;
      const dupRed = dup.stats?.redCards || (dup as any).redCards || 0;
      const dupFouls = dup.stats?.fouls || (dup as any).fouls || 0;
      const dupMinutes = dup.stats?.minutesPlayed || (dup as any).minutesPlayed || 0;

      unifiedPlayer.stats.matchesPlayed += dupMatches;
      unifiedPlayer.stats.goals += dupGoals;
      unifiedPlayer.stats.assists += dupAssists;
      unifiedPlayer.stats.yellowCards += dupYellow;
      unifiedPlayer.stats.redCards += dupRed;
      unifiedPlayer.stats.fouls += dupFouls;
      unifiedPlayer.stats.minutesPlayed += dupMinutes;

      // Consolidate captain
      if (dup.isCaptain) unifiedPlayer.isCaptain = true;
    }

    canonicalPlayerMap.set(canonical.id, unifiedPlayer);
  }

  // Update players list
  const updatedPlayers: Player[] = allPlayers
    .filter(p => !playersToRemove.has(p.id))
    .map(p => {
      if (canonicalPlayerMap.has(p.id)) {
        return canonicalPlayerMap.get(p.id)!;
      }
      return p;
    });

  // Remap matches
  const updatedMatches: Match[] = allMatches.map(m => {
    let changed = false;

    // Lineups
    const remapArray = (arr?: string[]) => {
      if (!Array.isArray(arr)) return arr;
      return arr.map(id => {
        if (idRemap.has(id)) {
          changed = true;
          return idRemap.get(id)!;
        }
        return id;
      });
    };

    const newLineupA = remapArray(m.lineupA);
    const newLineupB = remapArray(m.lineupB);
    const newInitialLineupA = remapArray(m.initialLineupA);
    const newInitialLineupB = remapArray(m.initialLineupB);
    const newIncludedPlayers = remapArray(m.includedPlayers);
    const newRemovedPlayers = remapArray(m.removedPlayers);

    // Captains
    let newCaptainId = m.captainId;
    let newCaptainAId = (m as any).captainAId;
    let newCaptainBId = (m as any).captainBId;

    if (m.captainId && idRemap.has(m.captainId)) {
      newCaptainId = idRemap.get(m.captainId);
      changed = true;
    }
    if (newCaptainAId && idRemap.has(newCaptainAId)) {
      newCaptainAId = idRemap.get(newCaptainAId);
      changed = true;
    }
    if (newCaptainBId && idRemap.has(newCaptainBId)) {
      newCaptainBId = idRemap.get(newCaptainBId);
      changed = true;
    }

    // Player numbers map
    let newPlayerNumbers = m.playerNumbers;
    if (m.playerNumbers) {
      newPlayerNumbers = { ...m.playerNumbers };
      for (const [oldId, canonicalId] of idRemap.entries()) {
        if (newPlayerNumbers[oldId] !== undefined) {
          if (newPlayerNumbers[canonicalId] === undefined) {
            newPlayerNumbers[canonicalId] = newPlayerNumbers[oldId];
          }
          delete newPlayerNumbers[oldId];
          changed = true;
        }
      }
    }

    // Events
    let newEvents = m.events;
    if (Array.isArray(m.events)) {
      newEvents = m.events.map(e => {
        let evChanged = false;
        let newPlayerId = e.playerId;
        let newRelatedPlayerId = e.relatedPlayerId;
        let newAssistPlayerId = (e as any).assistPlayerId;

        if (e.playerId && idRemap.has(e.playerId)) {
          newPlayerId = idRemap.get(e.playerId)!;
          evChanged = true;
        }
        if (e.relatedPlayerId && idRemap.has(e.relatedPlayerId)) {
          newRelatedPlayerId = idRemap.get(e.relatedPlayerId);
          evChanged = true;
        }
        if ((e as any).assistPlayerId && idRemap.has((e as any).assistPlayerId)) {
          newAssistPlayerId = idRemap.get((e as any).assistPlayerId);
          evChanged = true;
        }

        if (evChanged) {
          changed = true;
          return {
            ...e,
            playerId: newPlayerId,
            relatedPlayerId: newRelatedPlayerId,
            ...((e as any).assistPlayerId ? { assistPlayerId: newAssistPlayerId } : {})
          };
        }
        return e;
      });
    }

    if (changed) {
      return {
        ...m,
        lineupA: newLineupA,
        lineupB: newLineupB,
        initialLineupA: newInitialLineupA,
        initialLineupB: newInitialLineupB,
        includedPlayers: newIncludedPlayers,
        removedPlayers: newRemovedPlayers,
        captainId: newCaptainId,
        ...(newCaptainAId ? { captainAId: newCaptainAId } : {}),
        ...(newCaptainBId ? { captainBId: newCaptainBId } : {}),
        playerNumbers: newPlayerNumbers,
        events: newEvents
      };
    }

    return m;
  });

  return {
    updatedPlayers,
    updatedMatches,
    mergedPlayerCount: playersToRemove.size
  };
}
