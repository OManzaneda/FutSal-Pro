import { Match, Player, MatchEvent, Team, PlayerPosition, PositionDuration, isPlayerInjured } from '../types.ts';

/**
 * Maps a tactical formation position (coordinates, labels) or grid slot to standard PlayerPosition:
 * 'GK' (Portero), 'FIXO' (Cierre), 'ALA' (Ala), or 'PIVO' (Pívot).
 */
export const mapTacticalPosToRole = (
  pos?: { id?: string; x?: number; y?: number; label?: string } | string,
  fallbackPlayerPosition: PlayerPosition = 'ALA'
): PlayerPosition => {
  if (!pos) return fallbackPlayerPosition;

  // If passed string (e.g. grid slot 'GK' or 'col-row' or label 'CIE', 'PIV')
  if (typeof pos === 'string') {
    const s = pos.toUpperCase().trim();
    if (s === 'GK' || s.includes('PORTERO') || s.includes('POR') || s === '2-3') return 'GK';
    if (s.includes('CIERRE') || s.includes('FIXO') || s.includes('DEF') || s.startsWith('CIE') || s === '2-2' || s === '1-2' || s === '3-2') return 'FIXO';
    if (s.includes('PIVOT') || s.includes('PÍVOT') || s.includes('PIVO') || s.startsWith('PIV') || s === '2-0' || s === '1-0' || s === '3-0') return 'PIVO';
    if (s.includes('ALA') || s.includes('BANDA') || s.includes('MED') || s === '0-1' || s === '4-1' || s === '1-1' || s === '3-1' || s === '0-0' || s === '4-0') return 'ALA';

    // Parse col-row format: row 0 = Pívot/Ataque, row 1 = Ala/Medio, row 2 = Cierre/Defensa, row 3 = GK
    if (pos.includes('-')) {
      const parts = pos.split('-');
      const row = parseInt(parts[1], 10);
      if (row === 3) return 'GK';
      if (row === 2) return 'FIXO';
      if (row === 0) return 'PIVO';
      return 'ALA';
    }
    return fallbackPlayerPosition;
  }

  const label = (pos.label || '').toUpperCase();
  const y = pos.y !== undefined ? pos.y : 50;

  // 1. Explicit GK label check
  if (label === 'GK' || label.includes('PORTER') || label === 'POR') {
    return 'GK';
  }

  // 2. Explicit outfield label checks (must run before coordinate fallback so full-pitch row 5 at y~78% isn't treated as GK)
  if (label.includes('CIERRE') || label.includes('FIXO') || label.includes('DEF') || label === 'CIE') {
    return 'FIXO';
  }
  if (label.includes('PIVOT') || label.includes('PÍVOT') || label.includes('PIVO') || label === 'PIV') {
    return 'PIVO';
  }
  if (label.includes('ALA') || label.includes('BANDA') || label.includes('MED') || label.includes('ESQUINA') || label.includes('CONECTOR') || label === 'PJ') {
    return 'ALA';
  }

  // 3. Coordinate based fallback (futsal pitch y-axis: 0 = opponent goal/attack, 100 = own goal/defense)
  if (y >= 80) return 'GK';
  if (y <= 28) return 'PIVO';
  if (y >= 54) return 'FIXO';
  return 'ALA';
};

export const formatTime = (seconds: number) => {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  if (h > 0) {
    return `${h}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  }
  return `${m}:${s.toString().padStart(2, '0')}`;
};

export const getPlayerMatchTeam = (playerId: string, currentMatch: Match, allPlayers: Player[], allTeams: Team[]): Team | undefined => {
  const teamA = allTeams?.find(t => t.id === currentMatch.teamAId);
  const teamB = allTeams?.find(t => t.id === currentMatch.teamBId);
  
  if (currentMatch.initialLineupA?.includes(playerId) || currentMatch.lineupA?.includes(playerId)) return teamA;
  if (currentMatch.initialLineupB?.includes(playerId) || currentMatch.lineupB?.includes(playerId)) return teamB;
  
  const eventWithTeam = (currentMatch.events || []).find(e => e.playerId === playerId && (e.teamId === currentMatch.teamAId || e.teamId === currentMatch.teamBId));
  if (eventWithTeam?.teamId === currentMatch.teamAId) return teamA;
  if (eventWithTeam?.teamId === currentMatch.teamBId) return teamB;

  const player = allPlayers?.find(p => p.id === playerId);
  if (player?.teamId === currentMatch.teamAId) return teamA;
  if (player?.teamId === currentMatch.teamBId) return teamB;

  return undefined;
};

export const calculateMatchStats = (match: Match, allPlayers: Player[], allTeams: Team[], currentTime?: number) => {
  if (!match || !Array.isArray(allPlayers)) return {};
  
  const matchTeamIds = new Set([match.teamAId, match.teamBId]);
  const referencedIds = new Set<string>();
  const addId = (id?: string) => {
    if (id && id !== 'BENCH' && id !== 'RIVAL_TEAM' && !id.startsWith('POS_')) {
      referencedIds.add(id);
    }
  };
  (match.initialLineupA || []).forEach(addId);
  (match.initialLineupB || []).forEach(addId);
  (match.lineupA || []).forEach(addId);
  (match.lineupB || []).forEach(addId);
  (match.events || []).forEach(e => {
    addId(e.playerId);
    addId(e.relatedPlayerId);
  });

  // Scope down to only players belonging to teamA/teamB or referenced in the match
  const matchPlayers = allPlayers.filter(p => p && p.id && (matchTeamIds.has(p.teamId) || referencedIds.has(p.id)));
  const playerMap = new Map(matchPlayers.map(p => [p.id, p]));
  const teamMap = new Map(allTeams.map(t => [t.id, t]));
  
  const stats: Record<string, { 
    goals: number, 
    assists: number, 
    yellowCards: number, 
    redCards: number, 
    fouls: number, 
    timePlayed: number, 
    timeOnBench: number,
    entryCount: number,
    position: string, 
    name: string,
    goalsConceded: number,
    cleanSheets: number,
    timePerPosition: PositionDuration
  }> = {};
  
  const getPlayerName = (id: string) => playerMap.get(id)?.name || 'Desconocido';
  const getPlayerPosition = (id: string) => playerMap.get(id)?.position || 'ALA';

  const uncalledIds = getMatchUncalledPlayerIds(match, matchPlayers, allTeams);

  // Only include players who were actually called up or participated in this match
  const convocadoOrStarterIds = new Set(
    (match.events || [])
      .filter(e => (e.type === 'CONVOCADO' || e.type === 'STARTER') && e.playerId && !uncalledIds.has(e.playerId))
      .map(e => e.playerId as string)
  );

  const rawInvolvedIds = new Set<string>([
    ...(match.initialLineupA || []),
    ...(match.initialLineupB || []),
    ...(match.lineupA || []),
    ...(match.lineupB || []),
    ...Array.from(convocadoOrStarterIds)
  ]);

  (match.events || []).forEach(e => {
    if (e.type === 'UNCALLED') return;
    if (e.playerId && !uncalledIds.has(e.playerId)) rawInvolvedIds.add(e.playerId);
    if (e.relatedPlayerId && !uncalledIds.has(e.relatedPlayerId)) rawInvolvedIds.add(e.relatedPlayerId);
  });

  matchPlayers.forEach(p => {
    if (!p || !p.id) return;
    if (uncalledIds.has(p.id)) return;
    if (matchTeamIds.has(p.teamId)) {
      rawInvolvedIds.add(p.id);
    }
  });

  const allInvolvedIds = new Set(
    Array.from(rawInvolvedIds).filter(id => {
      if (!id || uncalledIds.has(id)) return false;
      const pl = playerMap.get(id);
      return pl && matchTeamIds.has(pl.teamId);
    })
  );

  allInvolvedIds.forEach(id => {
    if (!id || id === '' || id === 'BENCH' || id === 'RIVAL_TEAM' || id.startsWith('POS_')) return;
    stats[id] = { 
      goals: 0, 
      assists: 0, 
      yellowCards: 0, 
      redCards: 0, 
      fouls: 0,
      timePlayed: 0, 
      timeOnBench: 0,
      entryCount: 0,
      position: getPlayerPosition(id),
      name: getPlayerName(id),
      goalsConceded: 0,
      cleanSheets: 0,
      timePerPosition: { GK: 0, FIXO: 0, ALA: 0, PIVO: 0, LIBRE: 0 }
    };
  });

  // Track who is on pitch, their current occupied role, and when they entered/exited
  let onPitch = new Set<string>();
  let playerCurrentRole: Record<string, PlayerPosition> = {};
  let lastChangeTime: Record<string, number> = {};
  let currentPeriod = 1;

  // Determine tactical slot roles mapping from match tactics or standard tactics
  const matchTactics = match.tactics || [];
  const getTacticalRoleForIndex = (index: number, pId?: string): PlayerPosition => {
    if (matchTactics[index]) {
      return mapTacticalPosToRole(matchTactics[index], pId ? (playerMap.get(pId)?.position as PlayerPosition) : 'ALA');
    }
    // Standard default 1-2-1 formation roles: 0: GK, 1: FIXO, 2: ALA (izq), 3: ALA (der), 4: PIVO
    if (index === 0) return 'GK';
    if (index === 1) return 'FIXO';
    if (index === 2 || index === 3) return 'ALA';
    if (index === 4) return 'PIVO';
    return pId ? (playerMap.get(pId)?.position as PlayerPosition) || 'ALA' : 'ALA';
  };

  const getPlayerDefaultRole = (pId: string): PlayerPosition => {
    const p = playerMap.get(pId);
    if (p?.position === 'GK' || (p?.position as string)?.toUpperCase() === 'PORTERO') return 'GK';
    if (p?.position === 'FIXO') return 'FIXO';
    if (p?.position === 'PIVO') return 'PIVO';
    if (p?.position === 'ALA') return 'ALA';
    return 'ALA';
  };

  // Helper to record accumulated time and positional time
  const addPlayerTime = (id: string, duration: number) => {
    if (!stats[id] || !Number.isFinite(duration) || duration <= 0) return;
    const rounded = Math.round(duration);
    if (onPitch.has(id)) {
      stats[id].timePlayed += rounded;
      const role = playerCurrentRole[id] || getPlayerDefaultRole(id);
      stats[id].timePerPosition[role] = (stats[id].timePerPosition[role] || 0) + rounded;
    } else {
      stats[id].timeOnBench += rounded;
    }
  };

  // Initialize from initial lineups
  const initLineup = [...(match.initialLineupA || []), ...(match.initialLineupB || [])];
  initLineup.forEach((id, idx) => {
    if (id && id !== '' && id !== 'BENCH' && !id.startsWith('POS_') && !uncalledIds.has(id)) {
      onPitch.add(id);
      lastChangeTime[id] = 0;
      playerCurrentRole[id] = getTacticalRoleForIndex(idx % 5, id);
      if (stats[id]) stats[id].entryCount = 1;
    }
  });

  // Initialize others at time 0
  allInvolvedIds.forEach(id => {
    if (id && id !== '' && id !== 'BENCH' && !id.startsWith('POS_') && !onPitch.has(id)) {
      lastChangeTime[id] = 0;
      playerCurrentRole[id] = getPlayerDefaultRole(id);
    }
  });

  const teamAObj = teamMap.get(match.teamAId);
  const teamBObj = teamMap.get(match.teamBId);
  const isTeamAOur = Boolean(teamAObj && !teamAObj.isRival);
  const isTeamBOur = Boolean(teamBObj && !teamBObj.isRival);

  let isEffectiveMyTeamLocal = match.isMyTeamLocal !== false;
  if (isTeamBOur && !isTeamAOur) {
    isEffectiveMyTeamLocal = false;
  } else if (isTeamAOur && !isTeamBOur) {
    isEffectiveMyTeamLocal = true;
  } else if (match.isMyTeamLocal !== undefined) {
    isEffectiveMyTeamLocal = match.isMyTeamLocal;
  }

  const myTeamId = isEffectiveMyTeamLocal ? match.teamAId : match.teamBId;
  const rivalTeamId = isEffectiveMyTeamLocal ? match.teamBId : match.teamAId;

  const sortedEvents = [...(match.events || [])].filter(e => {
    // Keep match-level events regardless of team
    if (['PERIOD_START', 'PERIOD_END', 'TIMEOUT', 'BREAK_START', 'BREAK_END'].includes(e.type)) return true;
    
    // Check if event is rival goal (we need it to attribute goals conceded to our goalkeeper)
    if (e.type === 'GOAL') return true;

    // Check if event belongs to rival team
    const team = teamMap.get(e.teamId || '');
    if (team?.isRival || (e.teamId && e.teamId === rivalTeamId)) return false;
    // Also check if player belongs to rival team
    const player = playerMap.get(e.playerId || '');
    if (player) {
      const playerTeam = teamMap.get(player.teamId);
      if (playerTeam?.isRival || player.teamId === rivalTeamId) return false;
    }
    return true;
  }).sort((a, b) => {
    // Use consistent sorting logic as in App.tsx
    const periodA = (a.type === 'PENALTY_SHOOTOUT_KICK' || a.period === 99) ? 99 : a.period;
    const periodB = (b.type === 'PENALTY_SHOOTOUT_KICK' || b.period === 99) ? 99 : b.period;
    if (periodA !== periodB) return periodA - periodB;
    
    const getGroup = (type: string, isBreak?: boolean) => {
      if (['UNCALLED', 'CONVOCADO', 'STARTER'].includes(type)) return 0;
      if (type === 'PERIOD_START') return 1;
      if (type === 'PERIOD_END') return 3;
      if (type === 'BREAK_START') return 4;
      if (type === 'BREAK_END') return 6;
      if (type === 'PENALTY_SHOOTOUT_KICK') return 7;
      if (isBreak) return 5;
      return 2;
    };
    
    const groupA = getGroup(a.type, a.isBreak);
    const groupB = getGroup(b.type, b.isBreak);
    if (groupA !== groupB) return groupA - groupB;
    if (a.timestamp !== b.timestamp) return a.timestamp - b.timestamp;
    
    const getPriority = (type: string) => {
      switch(type) {
        case 'UNCALLED': return -1;
        case 'CONVOCADO': return 0;
        case 'STARTER': return 1;
        default: return 50;
      }
    };
    const priorityDiff = getPriority(a.type) - getPriority(b.type);
    if (priorityDiff !== 0) return priorityDiff;
    
    const pA = a.playerId ? playerMap.get(a.playerId) : undefined;
    const pB = b.playerId ? playerMap.get(b.playerId) : undefined;
    return (pA?.number || 0) - (pB?.number || 0);
  });
  
  sortedEvents.forEach(event => {
    // Ignore penalty shootout events in match playing time and regular stats
    if (event.type === 'PENALTY_SHOOTOUT_KICK' || event.period === 99) return;

    // Handle period transitions
    if (event.period !== currentPeriod) {
      // If previous period didn't have PERIOD_END, close out playing time for active pitch players
      const prevPeriodDuration = (match.settings?.periodDuration || 25) * 60;
      const hadPeriodEnd = sortedEvents.some(e => e.period === currentPeriod && e.type === 'PERIOD_END');
      if (!hadPeriodEnd) {
        Object.keys(lastChangeTime).forEach(id => {
          if (stats[id] && onPitch.has(id) && lastChangeTime[id] < prevPeriodDuration) {
            const uncredited = Math.max(0, prevPeriodDuration - lastChangeTime[id]);
            addPlayerTime(id, uncredited);
          }
        });
      }
      // Reset lastChangeTime for the new period
      Object.keys(lastChangeTime).forEach(id => {
        lastChangeTime[id] = 0;
      });
      currentPeriod = event.period;
    }

    // Check if this is a goal scored against our team
    const isRivalGoal = event.type === 'GOAL' && (
      event.playerId === 'RIVAL_TEAM' ||
      event.teamId === rivalTeamId ||
      (event.playerId && playerMap.get(event.playerId)?.teamId === rivalTeamId) ||
      (event.teamId && teamMap.get(event.teamId)?.isRival)
    );

    if (isRivalGoal) {
      // Attribute goal conceded to the goalkeeper(s) on pitch
      const gksOnPitch = Array.from(onPitch).filter(id => {
        const p = playerMap.get(id);
        return p && p.position === 'GK';
      });
      if (gksOnPitch.length > 0) {
        gksOnPitch.forEach(gkId => {
          if (stats[gkId]) {
            stats[gkId].goalsConceded = (stats[gkId].goalsConceded || 0) + 1;
          }
        });
      }
      return;
    }

    // Update basic stats for our players
    if (event.playerId && stats[event.playerId]) {
      if (event.type === 'GOAL') stats[event.playerId].goals++;
      if (event.type === 'ASSIST') stats[event.playerId].assists++;
      if (event.type === 'YELLOW_CARD') stats[event.playerId].yellowCards++;
      if (event.type === 'RED_CARD') stats[event.playerId].redCards++;
      if (event.type === 'FOUL') stats[event.playerId].fouls++;
    }
    
    if (event.type === 'PERIOD_START') {
      Object.keys(lastChangeTime).forEach(id => {
        lastChangeTime[id] = 0;
      });
      return;
    }

    if (event.type === 'PERIOD_END' || event.type === 'TIMEOUT') {
      Object.keys(lastChangeTime).forEach(id => {
        if (stats[id]) {
          const duration = Math.max(0, event.timestamp - lastChangeTime[id]);
          addPlayerTime(id, duration);
          lastChangeTime[id] = event.timestamp;
        }
      });
      return;
    }

    if (event.type === 'STARTER' && event.playerId && stats[event.playerId]) {
      if (!onPitch.has(event.playerId)) {
        const duration = Math.max(0, event.timestamp - (lastChangeTime[event.playerId] || 0));
        addPlayerTime(event.playerId, duration);
        onPitch.add(event.playerId);
        lastChangeTime[event.playerId] = event.timestamp;
        stats[event.playerId].entryCount = 1;
      } else {
        if (stats[event.playerId].entryCount === 0) {
          stats[event.playerId].entryCount = 1;
        }
      }
    }

    if ((event.type === 'SUB_IN' || event.type === 'SUB_OUT' || event.type === 'SUBSTITUTION') && (event.playerId || event.relatedPlayerId)) {
      const enteringId = (event.type === 'SUB_IN' || event.type === 'SUBSTITUTION') ? event.playerId : null;
      const exitingId = (event.type === 'SUB_OUT') ? event.playerId : (event.type === 'SUBSTITUTION' ? event.relatedPlayerId : null);

      let vacatedRole: PlayerPosition | null = null;

      // Process exiting player
      if (exitingId && exitingId !== 'BENCH' && !exitingId.startsWith('POS_')) {
        if (onPitch.has(exitingId)) {
          if (stats[exitingId]) {
            const duration = Math.max(0, event.timestamp - (lastChangeTime[exitingId] || 0));
            addPlayerTime(exitingId, duration);
          }
          vacatedRole = playerCurrentRole[exitingId] || null;
          onPitch.delete(exitingId);
          lastChangeTime[exitingId] = event.timestamp;
        }
      }

      // Process entering player
      if (enteringId && enteringId !== 'BENCH' && !enteringId.startsWith('POS_')) {
        const isStarterEntry = Boolean(event.isStarter) || (event.timestamp === 0 && onPitch.has(enteringId));
        if (stats[enteringId]) {
          const duration = Math.max(0, event.timestamp - (lastChangeTime[enteringId] || 0));
          addPlayerTime(enteringId, duration);
          if (isStarterEntry) {
            if (stats[enteringId].entryCount === 0) {
              stats[enteringId].entryCount = 1;
            }
          } else {
            stats[enteringId].entryCount = (stats[enteringId].entryCount || 0) + 1;
          }
        }
        // The entering player takes over the tactical role of the player they substituted for
        playerCurrentRole[enteringId] = vacatedRole || getPlayerDefaultRole(enteringId);
        onPitch.add(enteringId);
        lastChangeTime[enteringId] = event.timestamp;
      }
    }
  });

// Add time for current state up to match duration (only for the current period)
if (!match.isBreak && (match.status === 'LIVE' || match.status === 'PAUSED' || match.status === 'TIMEOUT')) {
  const effectiveTime = currentTime !== undefined && Number.isFinite(currentTime) ? currentTime : (match.duration || 0);

  // Authoritative live pitch check: anyone currently in lineupA or lineupB is definitively on the pitch
  const activePitchIds = new Set<string>();
  [...(match.lineupA || []), ...(match.lineupB || [])].forEach(id => {
    if (id && id !== '' && id !== 'BENCH' && !id.startsWith('POS_')) {
      activePitchIds.add(id);
    }
  });

  // Check if match period advanced beyond events period: reset lastChangeTime for the new period
  const matchPeriod = match.currentPeriod || 1;
  if (matchPeriod !== currentPeriod) {
    const prevPeriodDuration = (match.settings?.periodDuration || 25) * 60;
    const hadPeriodEnd = sortedEvents.some(e => e.period === currentPeriod && e.type === 'PERIOD_END');
    if (!hadPeriodEnd) {
      Object.keys(lastChangeTime).forEach(id => {
        if (stats[id] && onPitch.has(id) && lastChangeTime[id] < prevPeriodDuration) {
          const uncredited = Math.max(0, prevPeriodDuration - lastChangeTime[id]);
          addPlayerTime(id, uncredited);
        }
      });
    }
    Object.keys(lastChangeTime).forEach(id => {
      lastChangeTime[id] = 0;
    });
    currentPeriod = matchPeriod;
  }

  // 1. Ensure stats object exists for all active pitch players
  activePitchIds.forEach(id => {
    if (!stats[id]) {
      stats[id] = { 
        goals: 0, 
        assists: 0, 
        yellowCards: 0, 
        redCards: 0, 
        fouls: 0,
        timePlayed: 0, 
        timeOnBench: 0,
        entryCount: 0,
        position: getPlayerPosition(id),
        name: getPlayerName(id),
        goalsConceded: 0,
        cleanSheets: 0,
        timePerPosition: { GK: 0, FIXO: 0, ALA: 0, PIVO: 0, LIBRE: 0 }
      };
    }
    if (stats[id].entryCount === 0) {
      stats[id].entryCount = 1;
    }
  });

  // 2. Reconcile onPitch set with live active pitch players
  activePitchIds.forEach(id => {
    onPitch.add(id);
    if (lastChangeTime[id] === undefined || lastChangeTime[id] > effectiveTime) {
      lastChangeTime[id] = 0;
    }
  });

  // 3. Remove any player from onPitch if they are no longer in current live lineups
  onPitch.forEach(id => {
    if (!activePitchIds.has(id)) {
      onPitch.delete(id);
    }
  });

  // 4. Ensure lastChangeTime exists and does not exceed effectiveTime for all players
  Object.keys(stats).forEach(id => {
    if (lastChangeTime[id] === undefined || lastChangeTime[id] > effectiveTime) {
      lastChangeTime[id] = 0;
    }
  });

  // 5. Add elapsed time to current period
  Object.keys(lastChangeTime).forEach(id => {
    if (stats[id]) {
      const changeTime = Math.min(lastChangeTime[id] ?? 0, effectiveTime);
      const duration = Math.max(0, effectiveTime - changeTime);
      addPlayerTime(id, duration);
    }
  });
}

  // Final reconciliation for rival goals and clean sheets
  const rivalScore = isEffectiveMyTeamLocal ? (match.scoreB || 0) : (match.scoreA || 0);
  const ourGkIds = Object.keys(stats).filter(id => {
    const p = playerMap.get(id);
    return p && p.position === 'GK' && p.teamId === myTeamId;
  });

  const totalAssignedConceded = ourGkIds.reduce((sum, id) => sum + (stats[id].goalsConceded || 0), 0);

  if (rivalScore > totalAssignedConceded) {
    const diff = rivalScore - totalAssignedConceded;
    const activeGks = ourGkIds.filter(id => stats[id].timePlayed > 0);
    if (activeGks.length === 1) {
      stats[activeGks[0]].goalsConceded = (stats[activeGks[0]].goalsConceded || 0) + diff;
    } else if (activeGks.length > 1) {
      const totalGkTime = activeGks.reduce((sum, id) => sum + stats[id].timePlayed, 0);
      if (totalGkTime > 0) {
        activeGks.forEach(id => {
          const share = Math.round((stats[id].timePlayed / totalGkTime) * diff);
          stats[id].goalsConceded = (stats[id].goalsConceded || 0) + share;
        });
      } else {
        stats[activeGks[0]].goalsConceded = (stats[activeGks[0]].goalsConceded || 0) + diff;
      }
    } else if (ourGkIds.length > 0) {
      stats[ourGkIds[0]].goalsConceded = (stats[ourGkIds[0]].goalsConceded || 0) + diff;
    }
  }

  // Reconcile with FCF Official Data (actas, officialGoals, officialCards, and rosters)
  if (match.fcfOfficialData) {
    const ourRoster = isEffectiveMyTeamLocal
      ? (match.fcfOfficialData.jugadores_equipo_local || [])
      : (match.fcfOfficialData.jugadores_equipo_visitante || []);

    const normalizeFcfName = (str: string) => {
      return (str || '')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
    };

    const matchesFcfItem = (player: Player, item: any): boolean => {
      if (!item) return false;
      const d = item.dorsal || item.numero || item.num || item.dorsal_jugador;
      const pDorsal = player.number !== undefined ? String(player.number) : '';
      const itemDorsal = d !== undefined && d !== null ? String(d).trim() : '';
      const itemName = (item.nombre_jugador || item.nombre || item.name || item.jugador || item.playerName || item.scorerName || '').trim();
      
      const pNorm = normalizeFcfName(player.name);
      const aliasNorm = player.alias ? normalizeFcfName(player.alias) : '';
      const itemNorm = normalizeFcfName(itemName);

      if (pDorsal && itemDorsal && pDorsal === itemDorsal) {
        if (!itemNorm || pNorm.includes(itemNorm) || itemNorm.includes(pNorm) || (aliasNorm && itemNorm.includes(aliasNorm))) {
          return true;
        }
      }

      if (itemNorm && pNorm) {
        if (itemNorm === pNorm) return true;
        if (aliasNorm && itemNorm === aliasNorm) return true;
        if (itemName.includes(',')) {
          const parts = itemName.split(',').map((pt: string) => pt.trim());
          if (parts.length === 2) {
            const reordered = normalizeFcfName(`${parts[1]} ${parts[0]}`);
            if (reordered === pNorm || (aliasNorm && reordered === aliasNorm)) return true;
          }
        }
        const wordsP = pNorm.split(' ').filter((w: string) => w.length > 2);
        const wordsItem = itemNorm.split(' ').filter((w: string) => w.length > 2);
        if (wordsP.length >= 2 && wordsItem.length >= 2) {
          const common = wordsP.filter((w: string) => wordsItem.includes(w)).length;
          if (common >= 2) return true;
        }
      }
      return false;
    };

    // 1. Credit participation from official acta roster
    matchPlayers.forEach(p => {
      if (p.teamId === myTeamId && stats[p.id]) {
        const inRoster = ourRoster.some((r: any) => matchesFcfItem(p, r));
        if (inRoster) {
          stats[p.id].entryCount = Math.max(stats[p.id].entryCount || 0, 1);
        }
      }
    });

    // 2. Reconcile official goals
    if (Array.isArray(match.fcfOfficialData.officialGoals) && match.fcfOfficialData.officialGoals.length > 0) {
      matchPlayers.forEach(p => {
        if (p.teamId === myTeamId && stats[p.id]) {
          let fcfGoals = 0;
          match.fcfOfficialData!.officialGoals!.forEach((og: any) => {
            const isHomeGoal = og.team === 'home' || og.team === '1' || og.isHome === true || og.equipo === 'local' || og.equipo === '1' || og.teamSide === 'local';
            const isAwayGoal = og.team === 'away' || og.team === '2' || og.isAway === true || og.isHome === false || og.equipo === 'visitante' || og.equipo === '2' || og.teamSide === 'away';
            const isOurGoal = isEffectiveMyTeamLocal ? (isHomeGoal || (!isAwayGoal && matchesFcfItem(p, og))) : (isAwayGoal || (!isHomeGoal && matchesFcfItem(p, og)));
            if (isOurGoal && matchesFcfItem(p, og)) {
              fcfGoals += (parseInt(og.goals || og.goles || '1') || 1);
            }
          });
          if (fcfGoals > stats[p.id].goals) {
            stats[p.id].goals = fcfGoals;
            stats[p.id].entryCount = Math.max(stats[p.id].entryCount || 0, 1);
          }
        }
      });
    }

    // 3. Reconcile official cards
    if (Array.isArray(match.fcfOfficialData.officialCards) && match.fcfOfficialData.officialCards.length > 0) {
      matchPlayers.forEach(p => {
        if (p.teamId === myTeamId && stats[p.id]) {
          let fcfYellows = 0;
          let fcfReds = 0;
          match.fcfOfficialData!.officialCards!.forEach((oc: any) => {
            if (matchesFcfItem(p, oc)) {
              const cType = String(oc.cardType || oc.tipo || '').toUpperCase();
              if (cType.includes('YELLOW') || cType === 'AMARILLA' || cType === 'GROGA') {
                fcfYellows++;
              } else if (cType.includes('RED') || cType.includes('BLUE') || cType === 'ROJA' || cType === 'VERMELLA' || cType.includes('DOUBLE')) {
                fcfReds++;
              }
            }
          });
          if (fcfYellows > stats[p.id].yellowCards) {
            stats[p.id].yellowCards = fcfYellows;
            stats[p.id].entryCount = Math.max(stats[p.id].entryCount || 0, 1);
          }
          if (fcfReds > stats[p.id].redCards) {
            stats[p.id].redCards = fcfReds;
            stats[p.id].entryCount = Math.max(stats[p.id].entryCount || 0, 1);
          }
        }
      });
    }
  }

  // Calculate clean sheets for our goalkeepers who participated
  matchPlayers.forEach(p => {
    if (p.teamId === myTeamId && p.position === 'GK' && stats[p.id]) {
      const participated = (stats[p.id].timePlayed || 0) > 0 || (stats[p.id].entryCount || 0) > 0;
      if (participated && rivalScore === 0 && (stats[p.id].goalsConceded || 0) === 0) {
        stats[p.id].cleanSheets = 1;
      } else {
        stats[p.id].cleanSheets = 0;
      }
    }
  });

  return stats;
};

export const calculateGlobalStats = (matches: Match[], allPlayers: Player[], allTeams: Team[], competitionFilter?: string, teamFilter?: string) => {
  if (!Array.isArray(matches) || !Array.isArray(allPlayers)) return {};
  
  const playerMap = new Map(allPlayers.map(p => [p.id, p]));
  
  const globalStats: Record<string, {
    goals: number;
    assists: number;
    yellowCards: number;
    redCards: number;
    fouls: number;
    minutesPlayed: number;
    matchesPlayed: number;
    goalsConceded: number;
    cleanSheets: number;
    timePerPosition: PositionDuration;
  }> = {};

  const filteredPlayers = teamFilter && teamFilter !== 'ALL'
    ? allPlayers.filter(p => p.teamId === teamFilter)
    : allPlayers;

  filteredPlayers.forEach(player => {
    globalStats[player.id] = {
      goals: 0,
      assists: 0,
      yellowCards: 0,
      redCards: 0,
      fouls: 0,
      minutesPlayed: 0,
      matchesPlayed: 0,
      goalsConceded: 0,
      cleanSheets: 0,
      timePerPosition: { GK: 0, FIXO: 0, ALA: 0, PIVO: 0, LIBRE: 0 }
    };
  });

  const filteredMatches = competitionFilter && competitionFilter !== 'ALL'
    ? matches.filter(m => m.eventType === competitionFilter || m.competitionId === competitionFilter)
    : matches;

  // Pre-index players by teamId and playerId so calculateMatchStats only receives relevant players
  const playersByTeam = new Map<string, Player[]>();
  for (const p of allPlayers) {
    if (!p?.id || !p.teamId) continue;
    let list = playersByTeam.get(p.teamId);
    if (!list) {
      list = [];
      playersByTeam.set(p.teamId, list);
    }
    list.push(p);
  }

  filteredMatches.forEach(match => {
    const teamAPlayers = playersByTeam.get(match.teamAId) || [];
    const teamBPlayers = match.teamBId !== match.teamAId ? (playersByTeam.get(match.teamBId) || []) : [];
    const matchScopedPlayers = [...teamAPlayers, ...teamBPlayers];
    const scopedSet = new Set(matchScopedPlayers.map(p => p.id));
    for (const ev of (match.events || [])) {
      if (ev.playerId && !scopedSet.has(ev.playerId)) {
        const ep = playerMap.get(ev.playerId);
        if (ep) { matchScopedPlayers.push(ep); scopedSet.add(ep.id); }
      }
      if (ev.relatedPlayerId && !scopedSet.has(ev.relatedPlayerId)) {
        const rp = playerMap.get(ev.relatedPlayerId);
        if (rp) { matchScopedPlayers.push(rp); scopedSet.add(rp.id); }
      }
    }
    const matchStats = calculateMatchStats(match, matchScopedPlayers, allTeams);
    Object.entries(matchStats).forEach(([playerId, stats]) => {
      if (globalStats[playerId]) {
        globalStats[playerId].goals += stats.goals || 0;
        globalStats[playerId].assists += stats.assists || 0;
        globalStats[playerId].yellowCards += stats.yellowCards || 0;
        globalStats[playerId].redCards += stats.redCards || 0;
        globalStats[playerId].fouls += stats.fouls || 0;
        globalStats[playerId].minutesPlayed += stats.timePlayed || 0;
        if ((stats.timePlayed || 0) > 0 || stats.entryCount > 0) {
          globalStats[playerId].matchesPlayed += 1;
        }
        globalStats[playerId].goalsConceded += stats.goalsConceded || 0;
        globalStats[playerId].cleanSheets += stats.cleanSheets || 0;

        if (stats.timePerPosition) {
          globalStats[playerId].timePerPosition.GK += stats.timePerPosition.GK || 0;
          globalStats[playerId].timePerPosition.FIXO += stats.timePerPosition.FIXO || 0;
          globalStats[playerId].timePerPosition.ALA += stats.timePerPosition.ALA || 0;
          globalStats[playerId].timePerPosition.PIVO += stats.timePerPosition.PIVO || 0;
        }
      }
    });
  });

  return globalStats;
};

/**
 * Rotation state for players on the bench:
 * - proposedGreenIds: Eligible bench players who have rested and have the least minutes played in the match.
 * - readyYellowIds: Eligible bench players who have passed their recovery time (minRestSeconds) but have more minutes played.
 * - restingIds: Bench players who recently exited the pitch and are still in their recovery period.
 */
export interface BenchRotationState {
  proposedGreenIds: Set<string>;
  readyYellowIds: Set<string>;
  restingIds: Set<string>;
}

export const getBenchRotationState = (
  benchPlayers: Player[] = [],
  matchEvents: MatchEvent[] = [],
  currentMatchStats: Record<string, { timePlayed?: number }> = {},
  currentMatchDuration: number = 0,
  minRestSeconds: number = 90,
  hasMatchStartedOrTimeElapsed: boolean = true,
  fatigueMode: 'shift' | 'fairplay' | 'mixed' = 'mixed'
): BenchRotationState => {
  const proposedGreenIds = new Set<string>();
  const readyYellowIds = new Set<string>();
  const restingIds = new Set<string>();

  if (!Array.isArray(benchPlayers) || benchPlayers.length === 0) {
    return { proposedGreenIds, readyYellowIds, restingIds };
  }

  // Goalkeepers do not participate in rotation / substitution traffic lights:
  // "los porteros no deben contar para el semáforo de cambio ni de pista. Todo el cálculo de rotaciónes se refieren a los jugadores no porteros"
  // Also exclude players with a RED CARD (expelled/blocked players cannot play or enter the rotation traffic light)
  const outfieldBenchPlayers = benchPlayers.filter(p => {
    if (!p || !p.id) return false;
    const isOutfield = p.position !== 'GK' && (p.position as string)?.toUpperCase() !== 'PORTERO';
    const hasRedCard = (matchEvents || []).some(e => e && e.type === 'RED_CARD' && e.playerId === p.id) ||
                       ((currentMatchStats?.[p.id] as any)?.redCards || 0) > 0;
    return isOutfield && !hasRedCard;
  });

  if (outfieldBenchPlayers.length === 0) {
    return { proposedGreenIds, readyYellowIds, restingIds };
  }

  // In 'fairplay' mode, use a lighter minimum cooldown (max 45s) so players with fewest total minutes return promptly
  const effectiveMinRest = fatigueMode === 'fairplay' ? Math.min(45, minRestSeconds) : minRestSeconds;

  // Filter out bench players who recently exited and track how long they have rested
  const eligibleEntries: Array<{ player: Player; restDuration: number }> = [];

  outfieldBenchPlayers.forEach(player => {
    if (!player || !player.id) return;
    let lastExitTimestamp: number | null = null;
    let lastExitRealTimestamp: number | null = null;

    if (Array.isArray(matchEvents)) {
      for (const e of matchEvents) {
        if (!e) continue;
        const isExit = (e.type === 'SUB_OUT' && e.playerId === player.id) ||
                       (e.type === 'SUBSTITUTION' && e.relatedPlayerId === player.id);
        if (isExit) {
          const t = typeof e.timestamp === 'number' ? e.timestamp : 0;
          const rt = typeof e.realTimestamp === 'number' ? e.realTimestamp : 0;
          if (
            lastExitTimestamp === null ||
            t > lastExitTimestamp ||
            (t === lastExitTimestamp && rt > (lastExitRealTimestamp || 0))
          ) {
            lastExitTimestamp = t;
            lastExitRealTimestamp = rt;
          }
        }
      }
    }

    // If player has never been substituted out, they are maximally rested
    if (lastExitTimestamp === null) {
      eligibleEntries.push({ player, restDuration: currentMatchDuration + 9999 });
      return;
    }

    // Match clock duration since exit
    const matchTimeSinceExit = Math.max(0, currentMatchDuration - lastExitTimestamp);

    // Real wall-clock duration since exit in seconds (fallback for pauses/halftimes)
    const realSecondsSinceExit = lastExitRealTimestamp
      ? Math.max(0, (Date.now() - lastExitRealTimestamp) / 1000)
      : Infinity;

    // Has rested sufficiently in real-time (e.g. during a long break, timeout, or halftime)
    const hasRestedInRealTime = realSecondsSinceExit >= Math.max(120, effectiveMinRest * 1.5);

    if (matchTimeSinceExit >= effectiveMinRest || hasRestedInRealTime) {
      eligibleEntries.push({
        player,
        restDuration: hasRestedInRealTime ? Math.max(matchTimeSinceExit, effectiveMinRest + 60) : matchTimeSinceExit
      });
    } else {
      restingIds.add(player.id);
    }
  });

  if (eligibleEntries.length === 0 || !hasMatchStartedOrTimeElapsed) {
    return { proposedGreenIds, readyYellowIds, restingIds };
  }

  if (fatigueMode === 'shift') {
    // Physical/shift mode: propose those who have rested the longest on the bench (never entered yet = highest priority)
    const maxRest = Math.max(...eligibleEntries.map(e => e.restDuration));
    eligibleEntries.forEach(({ player, restDuration }) => {
      if (restDuration >= maxRest - 30) {
        proposedGreenIds.add(player.id);
      } else {
        readyYellowIds.add(player.id);
      }
    });
    return { proposedGreenIds, readyYellowIds, restingIds };
  }

  // 'mixed' and 'fairplay': propose those with least accumulated minutes played
  const times = eligibleEntries.map(e => currentMatchStats?.[e.player.id]?.timePlayed || 0);
  const minTime = Math.min(...times);
  const tolerance = fatigueMode === 'fairplay' ? 20 : 30;

  eligibleEntries.forEach(({ player }) => {
    const t = currentMatchStats?.[player.id]?.timePlayed || 0;
    if (t <= minTime + tolerance) {
      proposedGreenIds.add(player.id);
    } else {
      readyYellowIds.add(player.id);
    }
  });

  return { proposedGreenIds, readyYellowIds, restingIds };
};

/**
 * Calculates the players on the bench who are proposed to enter the pitch:
 * 1. Must be currently on the bench.
 * 2. Must not have just exited the pitch (must have satisfied minRestSeconds or never been substituted out).
 * 3. Accumulate the least time played in the match among the eligible bench players.
 */
export const getProposedSubInPlayerIds = (
  benchPlayers: Player[] = [],
  matchEvents: MatchEvent[] = [],
  currentMatchStats: Record<string, { timePlayed?: number }> = {},
  currentMatchDuration: number = 0,
  minRestSeconds: number = 90,
  hasMatchStartedOrTimeElapsed: boolean = true,
  fatigueMode: 'shift' | 'fairplay' | 'mixed' = 'mixed'
): Set<string> => {
  return getBenchRotationState(
    benchPlayers,
    matchEvents,
    currentMatchStats,
    currentMatchDuration,
    minRestSeconds,
    hasMatchStartedOrTimeElapsed,
    fatigueMode
  ).proposedGreenIds;
};

export interface TacticalFormationSummary {
  name: string;
  totalSeconds: number;
  percentage: number;
  matchCount: number;
  color: string;
}

export const calculateTacticalFormationDistribution = (matches: Match[]): TacticalFormationSummary[] => {
  const formationMap: Record<string, { totalSeconds: number; matchCount: number }> = {
    '1-2-1 (Rombo)': { totalSeconds: 0, matchCount: 0 },
    '2-2 (Cuadrado)': { totalSeconds: 0, matchCount: 0 },
    '3-1 (Pívot Fijo)': { totalSeconds: 0, matchCount: 0 },
    '4-0 (Línea / Rotación)': { totalSeconds: 0, matchCount: 0 },
    '5v4 (Portero-Jugador)': { totalSeconds: 0, matchCount: 0 },
    '1-1-2-1 (Embudo Y)': { totalSeconds: 0, matchCount: 0 },
    '2-1-1 (Presión Alta)': { totalSeconds: 0, matchCount: 0 },
    'Posición Libre': { totalSeconds: 0, matchCount: 0 },
  };

  const getFormationName = (tactics?: { id: string; x: number; y: number; label: string }[]) => {
    if (!tactics || tactics.length === 0) return 'Posición Libre';
    const labels = tactics.map(t => (t.label || '').toUpperCase());
    if (labels.some(l => l.includes('PJ') || l.includes('5V4'))) return '5v4 (Portero-Jugador)';
    if (labels.some(l => l.includes('F FIJO') || l.includes('PÍVOT') || l.includes('PIVOT'))) return '3-1 (Pívot Fijo)';
    if (labels.some(l => l.includes('CUADRADO') || l.includes('Cierre I'))) return '2-2 (Cuadrado)';
    if (labels.some(l => l.includes('BANDA') || l.includes('LÍNEA'))) return '4-0 (Línea / Rotación)';
    if (labels.some(l => l.includes('CONECTOR') || l.includes('EMBUDO'))) return '1-1-2-1 (Embudo Y)';
    if (labels.some(l => l.includes('ACOSO') || l.includes('PRESIÓN'))) return '2-1-1 (Presión Alta)';
    if (tactics.length === 5) return '1-2-1 (Rombo)';
    return 'Posición Libre';
  };

  let grandTotalSeconds = 0;

  (matches || []).forEach(m => {
    const duration = m.duration || (m.settings ? m.settings.periods * m.settings.periodDuration * 60 : 2400);
    const formName = getFormationName(m.tactics);
    if (!formationMap[formName]) {
      formationMap[formName] = { totalSeconds: 0, matchCount: 0 };
    }
    formationMap[formName].totalSeconds += duration;
    formationMap[formName].matchCount += 1;
    grandTotalSeconds += duration;
  });

  const colors = [
    '#3b82f6', // blue
    '#10b981', // emerald
    '#eab308', // yellow
    '#f97316', // orange
    '#ec4899', // pink
    '#8b5cf6', // purple
    '#06b6d4', // cyan
    '#71717a'  // zinc
  ];

  let colorIdx = 0;
  const result: TacticalFormationSummary[] = Object.entries(formationMap)
    .filter(([_, data]) => data.totalSeconds > 0)
    .map(([name, data]) => {
      const percentage = grandTotalSeconds > 0 ? Math.round((data.totalSeconds / grandTotalSeconds) * 100) : 0;
      const item = {
        name,
        totalSeconds: data.totalSeconds,
        percentage,
        matchCount: data.matchCount,
        color: colors[colorIdx % colors.length]
      };
      colorIdx++;
      return item;
    });

  return result;
};

/**
 * Applies official FCF match report data (scores, rosters, goals, cards, referee) to a Match object.
 */
export function applyOfficialActaToMatch(match: Match, rawActa: any): Match {
  if (!match || !rawActa) return match;
  const aData = rawActa?.data || rawActa;

  const extractNumericTeamCode = (val: any): string => {
    const s = String(val || '').trim();
    if (!s || s === '0') return '';
    if (/^\d{4,}$/.test(s)) return s;
    const m = s.match(/^(?:team|rival)_(\d{4,})(?:_|$)/);
    return m ? m[1] : '';
  };

  // Detect orientation between existing match and official acta BEFORE creating events
  const actaHomeCode = String(aData.CODEQUIPO_CASA || aData.equipo_local?.CODEQUIPO || '').trim() || undefined;
  const actaAwayCode = String(aData.CODEQUIPO_FUERA || aData.equipo_visitante?.CODEQUIPO || '').trim() || undefined;
  const actaHomeClub = String(aData.CODCLUB_CASA || aData.equipo_local?.CODCLUB || '').trim() || undefined;
  const actaAwayClub = String(aData.CODCLUB_FUERA || aData.equipo_visitante?.CODCLUB || '').trim() || undefined;
  const actaHomeName = String(aData.equipo_local?.NOMBRE_EQUIPO || aData.equipo_local?.nombre || '').trim() || undefined;
  const actaAwayName = String(aData.equipo_visitante?.NOMBRE_EQUIPO || aData.equipo_visitante?.nombre || '').trim() || undefined;

  const mHomeCode =
    extractNumericTeamCode((match as any).homeTeamCode) ||
    extractNumericTeamCode((match as any).CODEQUIPO_CASA) ||
    extractNumericTeamCode((match.fcfOfficialData as any)?.CODEQUIPO_CASA) ||
    extractNumericTeamCode((match.fcfOfficialData as any)?.equipo_local?.CODEQUIPO) ||
    extractNumericTeamCode(match.teamAId);
  const mAwayCode =
    extractNumericTeamCode((match as any).awayTeamCode) ||
    extractNumericTeamCode((match as any).CODEQUIPO_FUERA) ||
    extractNumericTeamCode((match.fcfOfficialData as any)?.CODEQUIPO_FUERA) ||
    extractNumericTeamCode((match.fcfOfficialData as any)?.equipo_visitante?.CODEQUIPO) ||
    extractNumericTeamCode(match.teamBId);

  const isActaInverted = Boolean(
    actaHomeCode && actaAwayCode && (
      (mHomeCode && mAwayCode && mHomeCode === actaAwayCode && mAwayCode === actaHomeCode) ||
      (mHomeCode && !mAwayCode && mHomeCode === actaAwayCode) ||
      (!mHomeCode && mAwayCode && mAwayCode === actaHomeCode)
    )
  );

  // Scores (aligned to match orientation)
  const homeScoreRaw = aData.GOLES_CASA ?? aData.goles_casa ?? aData.scoreA ?? aData.officialScoreA ?? rawActa.result?.goles_casa;
  const awayScoreRaw = aData.GOLES_FUERA ?? aData.goles_fuera ?? aData.scoreB ?? aData.officialScoreB ?? rawActa.result?.goles_fuera;
  const rawScoreA = (homeScoreRaw !== undefined && homeScoreRaw !== null && homeScoreRaw !== '') ? Number(homeScoreRaw) : undefined;
  const rawScoreB = (awayScoreRaw !== undefined && awayScoreRaw !== null && awayScoreRaw !== '') ? Number(awayScoreRaw) : undefined;
  const alignedScoreA = isActaInverted ? rawScoreB : rawScoreA;
  const alignedScoreB = isActaInverted ? rawScoreA : rawScoreB;
  const scoreA = alignedScoreA !== undefined ? alignedScoreA : match.scoreA;
  const scoreB = alignedScoreB !== undefined ? alignedScoreB : match.scoreB;

  // Raw Players
  const rawLocalPlayers = (Array.isArray(aData.jugadores_equipo_local) && aData.jugadores_equipo_local.length > 0) ? aData.jugadores_equipo_local :
                          (Array.isArray(aData.localPlayers) && aData.localPlayers.length > 0) ? aData.localPlayers :
                          (Array.isArray(aData.equipo_local?.jugadores) && aData.equipo_local.jugadores.length > 0) ? aData.equipo_local.jugadores :
                          (Array.isArray(rawActa.localPlayersList) ? rawActa.localPlayersList : []);

  const rawVisPlayers = (Array.isArray(aData.jugadores_equipo_visitante) && aData.jugadores_equipo_visitante.length > 0) ? aData.jugadores_equipo_visitante :
                        (Array.isArray(aData.visPlayers) && aData.visPlayers.length > 0) ? aData.visPlayers :
                        (Array.isArray(aData.equipo_visitante?.jugadores) && aData.equipo_visitante.jugadores.length > 0) ? aData.equipo_visitante.jugadores :
                        (Array.isArray(rawActa.visPlayersList) ? rawActa.visPlayersList : []);

  const rawLocalStaff = Array.isArray(aData.tecnicos_equipo_local) ? aData.tecnicos_equipo_local :
                        Array.isArray(aData.oficiales_equipo_local) ? aData.oficiales_equipo_local :
                        Array.isArray(rawActa.localStaff) ? rawActa.localStaff : [];
  const rawVisStaff = Array.isArray(aData.tecnicos_equipo_visitante) ? aData.tecnicos_equipo_visitante :
                      Array.isArray(aData.oficiales_equipo_visitante) ? aData.oficiales_equipo_visitante :
                      Array.isArray(rawActa.visitorStaff) ? rawActa.visitorStaff : [];

  const alignedLocalPlayers = isActaInverted ? rawVisPlayers : rawLocalPlayers;
  const alignedVisPlayers = isActaInverted ? rawLocalPlayers : rawVisPlayers;
  const alignedLocalStaff = isActaInverted ? rawVisStaff : rawLocalStaff;
  const alignedVisStaff = isActaInverted ? rawLocalStaff : rawVisStaff;

  const extractLineupIds = (list: any[]) => {
    const all: string[] = [];
    const starters: string[] = [];
    list.forEach((p: any) => {
      const pName = (p.nombre || p.name || p.nom || p.label || '').trim();
      if (!pName) return;
      const pId = String(p.id || p.codjugador || pName);
      all.push(pId);
      if (p.titular === 1 || p.titular === '1' || p.isStarter) starters.push(pId);
    });
    return { all, starters };
  };
  const { all: alignedLineupA, starters: alignedInitA } = extractLineupIds(alignedLocalPlayers);
  const { all: alignedLineupB, starters: alignedInitB } = extractLineupIds(alignedVisPlayers);

  const locPeopleRaw = [
    ...rawLocalPlayers,
    ...rawLocalStaff,
    ...(rawActa.localPlayers || []),
    ...(rawActa.localStaff || [])
  ];
  const visPeopleRaw = [
    ...rawVisPlayers,
    ...rawVisStaff,
    ...(rawActa.visitorPlayers || []),
    ...(rawActa.visitorStaff || [])
  ];

  const resolveRawSide = (item: any): boolean => {
    // 1. Explicit away / home flags (check away FIRST so defaults never mask away items)
    if (item.equipo === 'visitante' || item.equipo === '2' || item.team === 'away' || item.teamSide === 'away' || item.isHome === false || item.isAway === true) {
      return false;
    }
    if (item.equipo === 'local' || item.equipo === '1' || item.team === 'home' || item.teamSide === 'local' || item.isHome === true) {
      return true;
    }
    // 2. Official CODEQUIPO match
    const itemCode = String(item.CODEQUIPO || item.codequipo || '').trim();
    if (itemCode) {
      if (actaAwayCode && itemCode === actaAwayCode && actaAwayCode !== actaHomeCode) return false;
      if (actaHomeCode && itemCode === actaHomeCode && actaHomeCode !== actaAwayCode) return true;
    }
    // 3. Direct ID match against raw acta lineups
    const itemId = String(item.id_jugador || item.id || item.playerId || item.codjugador || '').trim();
    if (itemId) {
      const inVis = visPeopleRaw.some((p: any) => [p.id, p.id_jugador, p.codjugador, p.id_persona, p.playerId, p.ID, p.ID_JUGADOR].filter(Boolean).map(String).includes(itemId));
      const inLoc = locPeopleRaw.some((p: any) => [p.id, p.id_jugador, p.codjugador, p.id_persona, p.playerId, p.ID, p.ID_JUGADOR].filter(Boolean).map(String).includes(itemId));
      if (inVis && !inLoc) return false;
      if (inLoc && !inVis) return true;
    }
    // 4. Name match against raw acta lineups
    const pName = (item.nombre_jugador || item.jugador || item.jugador_nombre || item.nombre || item.scorer || item.player || item.playerName || item.scorerName || '').trim();
    if (pName) {
      const pNorm = pName.toLowerCase();
      const inVis = visPeopleRaw.some((p: any) => {
        const n = (p.nombre || p.nom || p.name || p.NOMBRE || '').toLowerCase().trim();
        return n && (n.includes(pNorm) || pNorm.includes(n));
      });
      const inLoc = locPeopleRaw.some((p: any) => {
        const n = (p.nombre || p.nom || p.name || p.NOMBRE || '').toLowerCase().trim();
        return n && (n.includes(pNorm) || pNorm.includes(n));
      });
      if (inVis && !inLoc) return false;
      if (inLoc && !inVis) return true;
    }
    // 5. Dorsal match against raw acta lineups
    const dorsal = String(item.dorsal || item.numero || '').trim();
    if (dorsal) {
      const inVisDorsal = visPeopleRaw.some((p: any) => String(p.dorsal || p.number || p.numero || p.DORSAL || '') === dorsal);
      const inLocDorsal = locPeopleRaw.some((p: any) => String(p.dorsal || p.number || p.numero || p.DORSAL || '') === dorsal);
      if (inVisDorsal && !inLocDorsal) return false;
      if (inLocDorsal && !inVisDorsal) return true;
    }
    return true;
  };

  // Goals: prefer explicit side-separated arrays over flat combined array
  const rawSideLocalGoals = Array.isArray(aData.goles_equipo_local) && aData.goles_equipo_local.length > 0
    ? aData.goles_equipo_local
    : (Array.isArray(aData.gols_local) ? aData.gols_local : []);
  const rawSideVisGoals = Array.isArray(aData.goles_equipo_visitante) && aData.goles_equipo_visitante.length > 0
    ? aData.goles_equipo_visitante
    : (Array.isArray(aData.gols_visitant) ? aData.gols_visitant : []);
  const combinedSideGoals = [
    ...rawSideLocalGoals.map((g: any) => ({ ...g, equipo: 'local', team: 'home', isHome: true })),
    ...rawSideVisGoals.map((g: any) => ({ ...g, equipo: 'visitante', team: 'away', isHome: false }))
  ];
  const rawGoals = combinedSideGoals.length > 0
    ? combinedSideGoals
    : (Array.isArray(aData.goles) && aData.goles.length > 0)
      ? aData.goles
      : (Array.isArray(aData.gols) && aData.gols.length > 0)
        ? aData.gols
        : (Array.isArray(rawActa.goalsList) ? rawActa.goalsList : []);

  const officialGoals: any[] = [];
  const goalEvents: MatchEvent[] = [];
  const alignedRawLocalGoals: any[] = [];
  const alignedRawVisGoals: any[] = [];

  let currentScA = 0;
  let currentScB = 0;

  rawGoals.forEach((g: any, idx: number) => {
    const rawIsHome = resolveRawSide(g);
    const isHome = isActaInverted ? !rawIsHome : rawIsHome;
    const min = parseInt(g.minuto || g.minut || g.minute || '0') || 0;
    const scorer = (g.nombre_jugador || g.jugador || g.jugador_nombre || g.nombre || g.scorer || g.player || g.playerName || g.scorerName || '').trim();
    const dorsal = String(g.dorsal || g.numero || '');
    if (isHome) currentScA++;
    else currentScB++;
    const scoreState = isActaInverted ? `${currentScA} - ${currentScB}` : (g.resultado || g.score || `${currentScA} - ${currentScB}`);
    const tipo = g.tipo || g.tipo_gol || g.type || 'Normal';

    const alignedGoalItem = {
      ...g,
      equipo: isHome ? 'local' : 'visitante',
      team: isHome ? 'home' : 'away',
      isHome
    };
    if (isHome) alignedRawLocalGoals.push(alignedGoalItem);
    else alignedRawVisGoals.push(alignedGoalItem);

    officialGoals.push({
      minute: min,
      period: min > 20 ? 2 : 1,
      player: scorer || (isHome ? 'Gol Local' : 'Gol Visitante'),
      playerName: scorer || (isHome ? 'Gol Local' : 'Gol Visitante'),
      scorerName: scorer || (isHome ? 'Gol Local' : 'Gol Visitante'),
      dorsal,
      isHome,
      team: isHome ? 'home' : 'away',
      teamSide: isHome ? 'local' : 'away',
      teamId: isHome ? match.teamAId : match.teamBId,
      scoreState,
      tipoGol: tipo
    });

    goalEvents.push({
      id: `acta_goal_${match.id}_${idx}_${Date.now()}`,
      matchId: match.id,
      type: 'GOAL',
      teamId: isHome ? match.teamAId : match.teamBId,
      teamSide: isHome ? 'local' : 'away',
      minute: min,
      period: min > 20 ? 2 : 1,
      timestamp: min * 60,
      realTimestamp: Date.now(),
      playerName: scorer || 'Gol',
      dorsal,
      notes: tipo !== 'Normal' ? tipo : undefined
    } as MatchEvent);
  });

  // Cards: prefer explicit side-separated arrays over flat combined array
  const rawSideLocalCards = Array.isArray(aData.tarjetas_equipo_local) && aData.tarjetas_equipo_local.length > 0
    ? aData.tarjetas_equipo_local
    : (Array.isArray(aData.targetes_local) ? aData.targetes_local : []);
  const rawSideVisCards = Array.isArray(aData.tarjetas_equipo_visitante) && aData.tarjetas_equipo_visitante.length > 0
    ? aData.tarjetas_equipo_visitante
    : (Array.isArray(aData.targetes_visitant) ? aData.targetes_visitant : []);
  const combinedSideCards = [
    ...rawSideLocalCards.map((c: any) => ({ ...c, equipo: 'local', team: 'home', isHome: true })),
    ...rawSideVisCards.map((c: any) => ({ ...c, equipo: 'visitante', team: 'away', isHome: false }))
  ];
  const rawCards = combinedSideCards.length > 0
    ? combinedSideCards
    : (Array.isArray(aData.tarjetas) && aData.tarjetas.length > 0)
      ? aData.tarjetas
      : (Array.isArray(aData.targetes) && aData.targetes.length > 0)
        ? aData.targetes
        : (Array.isArray(rawActa.cardsList) ? rawActa.cardsList : []);

  const officialCards: any[] = [];
  const cardEvents: MatchEvent[] = [];
  const alignedRawLocalCards: any[] = [];
  const alignedRawVisCards: any[] = [];

  const seenCardKeys = new Set<string>();
  rawCards.forEach((c: any, idx: number) => {
    const cId = String(c.id_jugador || c.id || c.playerId || c.codjugador || '').trim();
    const pName = (c.nombre_jugador || c.jugador || c.nombre || c.player || c.playerName || '').trim();
    const dorsal = String(c.dorsal || c.numero || '').trim();
    const rawIsHome = resolveRawSide(c);
    const isHome = isActaInverted ? !rawIsHome : rawIsHome;

    const isRed = c.cardType === 'RED' || c.tipo_tarjeta === '101' || c.tipo_tarjeta === '102' || c.segunda_amarilla === '1' || c.isRed || /roja|vermell|red/i.test(c.tarjeta || c.targeta || '');
    const min = parseInt(c.minuto || c.minut || c.minute || '0') || 0;
    const reason = c.motivo || c.motiu || c.reason || '';

    const pNormKey = pName.replace(/\s*\([^)]*\)\s*$/, '').toLowerCase().replace(/[^a-z0-9]/g, '');
    const cardDedupKey = `${min}_${isHome ? 'h' : 'a'}_${cId || dorsal || pNormKey}_${isRed ? 'r' : 'y'}`;
    if (seenCardKeys.has(cardDedupKey)) return;
    seenCardKeys.add(cardDedupKey);

    const alignedCardItem = {
      ...c,
      equipo: isHome ? 'local' : 'visitante',
      team: isHome ? 'home' : 'away',
      isHome
    };
    if (isHome) alignedRawLocalCards.push(alignedCardItem);
    else alignedRawVisCards.push(alignedCardItem);

    const teamName = isHome ? ((match as any).teamAName || (match as any).homeTeamName || 'Local') : ((match as any).teamBName || (match as any).awayTeamName || 'Visitante');
    officialCards.push({
      minute: min,
      period: min > 20 ? 2 : 1,
      player: pName,
      playerName: pName,
      dorsal,
      isHome,
      isRed,
      team: isHome ? 'home' : 'away',
      teamSide: isHome ? 'local' : 'away',
      teamName,
      teamId: isHome ? match.teamAId : match.teamBId,
      type: isRed ? 'RED' : 'YELLOW',
      cardType: isRed ? 'RED' : 'YELLOW',
      reason,
      motivo: reason
    });

    cardEvents.push({
      id: `acta_card_${match.id}_${idx}_${Date.now()}`,
      matchId: match.id,
      type: isRed ? 'RED_CARD' : 'YELLOW_CARD',
      teamId: isHome ? match.teamAId : match.teamBId,
      teamSide: isHome ? 'local' : 'away',
      minute: min,
      period: min > 20 ? 2 : 1,
      timestamp: min * 60,
      realTimestamp: Date.now(),
      playerName: pName,
      dorsal,
      notes: reason || undefined
    } as MatchEvent);
  });

  // Referee
  const rawArbitros = Array.isArray(aData.arbitros) ? aData.arbitros : 
                      Array.isArray(rawActa.referees) ? rawActa.referees : [];
  let referee = match.referee || '';
  if (rawArbitros.length > 0) {
    const firstRef = rawArbitros[0];
    referee = typeof firstRef === 'string' ? firstRef : (firstRef.nombre_arbitro || firstRef.nombre || firstRef.name || referee);
  }

  // Venue / Date / Time from official acta header (authoritative source for CAMPO)
  const officialCampo = String(aData.CAMPO || aData.acta?.CAMPO || aData.partido?.CAMPO || '').trim();
  const officialFecha = String(aData.FECHA || aData.acta?.FECHA || aData.partido?.FECHA || '').trim();
  const officialHora = String(aData.HORA || aData.acta?.HORA || aData.partido?.HORA || '').trim();

  // Preserve live recorded actions, but replace empty/placeholder/misaligned non-live goal & card events
  const existingEvents = match.events || [];
  const existingGoalEvents = existingEvents.filter(e => e.type === 'GOAL');
  const existingHasPlaceholderGoals = existingGoalEvents.length > 0 && existingGoalEvents.every(g => !g.playerName || /^gol(\s+(local|visitante))?$/i.test(g.playerName.trim()));
  const existingHomeGoalsCount = existingGoalEvents.filter(e => e.teamId === match.teamAId).length;
  const existingAwayGoalsCount = existingGoalEvents.filter(e => e.teamId === match.teamBId).length;
  const newHomeGoalsCount = goalEvents.filter(e => e.teamId === match.teamAId).length;
  const newAwayGoalsCount = goalEvents.filter(e => e.teamId === match.teamBId).length;
  const normEvName = (s: any) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');
  const existingHomeNamesKey = existingGoalEvents.filter(e => e.teamId === match.teamAId).map(e => normEvName(e.playerName)).sort().join('|');
  const newHomeNamesKey = goalEvents.filter(e => e.teamId === match.teamAId).map(e => normEvName(e.playerName)).sort().join('|');
  const existingAwayNamesKey = existingGoalEvents.filter(e => e.teamId === match.teamBId).map(e => normEvName(e.playerName)).sort().join('|');
  const newAwayNamesKey = goalEvents.filter(e => e.teamId === match.teamBId).map(e => normEvName(e.playerName)).sort().join('|');
  const goalsSideMismatch =
    existingHomeGoalsCount !== newHomeGoalsCount ||
    existingAwayGoalsCount !== newAwayGoalsCount ||
    existingHomeNamesKey !== newHomeNamesKey ||
    existingAwayNamesKey !== newAwayNamesKey;

  const existingCardEvents = existingEvents.filter(e => e.type === 'YELLOW_CARD' || e.type === 'RED_CARD');
  const existingCardsCount = existingCardEvents.length;
  const existingHomeCardsCount = existingCardEvents.filter(e => e.teamId === match.teamAId).length;
  const existingAwayCardsCount = existingCardEvents.filter(e => e.teamId === match.teamBId).length;
  const newHomeCardsCount = cardEvents.filter(e => e.teamId === match.teamAId).length;
  const newAwayCardsCount = cardEvents.filter(e => e.teamId === match.teamBId).length;
  const cardsSideMismatch = existingHomeCardsCount !== newHomeCardsCount || existingAwayCardsCount !== newAwayCardsCount;

  const shouldReplaceGoals = goalEvents.length > 0 && (
    existingGoalEvents.length === 0 ||
    (!match.hasLiveStatsRecorded && (
      existingGoalEvents.length !== goalEvents.length ||
      existingHasPlaceholderGoals ||
      goalsSideMismatch
    ))
  );
  const shouldReplaceCards = cardEvents.length > 0 && (
    existingCardsCount === 0 ||
    (!match.hasLiveStatsRecorded && (existingCardsCount !== cardEvents.length || cardsSideMismatch))
  );
  const baseEvents = existingEvents.filter(e =>
    !(shouldReplaceGoals && e.type === 'GOAL') &&
    !(shouldReplaceCards && (e.type === 'YELLOW_CARD' || e.type === 'RED_CARD'))
  );
  const mergedEvents = [
    ...baseEvents,
    ...(shouldReplaceGoals ? goalEvents : []),
    ...(shouldReplaceCards ? cardEvents : [])
  ].sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0));

  const buildLineupDetails = (rawList: any[]) => rawList.map((p: any) => ({
    id: String(p.id || p.codjugador || p.nombre || ''),
    name: p.nombre || p.name || p.nom || '',
    dorsal: p.dorsal ? String(p.dorsal) : '',
    isGoalkeeper: p.portero === 1 || p.portero === '1',
    isStarter: p.titular === 1 || p.titular === '1' || Boolean(p.isStarter),
    isCaptain: p.capitan === 1 || p.capitan === '1' || Boolean(p.isCaptain)
  })).filter(d => d.name);

  return {
    ...match,
    scoreA: scoreA !== undefined ? scoreA : match.scoreA,
    scoreB: scoreB !== undefined ? scoreB : match.scoreB,
    status: (scoreA !== undefined && scoreB !== undefined) ? 'FINISHED' : match.status,
    referee: referee || match.referee,
    ...(officialCampo ? { location: officialCampo, venue: officialCampo } : {}),
    ...(!match.date && officialFecha ? { date: officialFecha } : {}),
    ...(!match.time && officialHora ? { time: officialHora } : {}),
    ...(aData.MATCH_URL && !(match as any).matchUrl ? { matchUrl: aData.MATCH_URL } : {}),
    lineupA: (match.lineupA && match.lineupA.length > 0 && !isActaInverted) ? match.lineupA : (alignedLineupA.length > 0 ? alignedLineupA : match.lineupA),
    lineupB: (match.lineupB && match.lineupB.length > 0 && !isActaInverted) ? match.lineupB : (alignedLineupB.length > 0 ? alignedLineupB : match.lineupB),
    initialLineupA: (!isActaInverted && match.initialLineupA) ? match.initialLineupA : (alignedInitA.length > 0 ? alignedInitA : undefined),
    initialLineupB: (!isActaInverted && match.initialLineupB) ? match.initialLineupB : (alignedInitB.length > 0 ? alignedInitB : undefined),
    ...((isActaInverted || !((match as any).lineupDetailsA?.length)) && alignedLocalPlayers.length > 0 ? { lineupDetailsA: buildLineupDetails(alignedLocalPlayers) } : {}),
    ...((isActaInverted || !((match as any).lineupDetailsB?.length)) && alignedVisPlayers.length > 0 ? { lineupDetailsB: buildLineupDetails(alignedVisPlayers) } : {}),
    events: mergedEvents,
    fcfOfficialData: {
      ...(match.fcfOfficialData || {}),
      officialScoreA: scoreA,
      officialScoreB: scoreB,
      ...(officialCampo ? { CAMPO: officialCampo } : {}),
      ...(officialFecha ? { FECHA: officialFecha } : {}),
      ...(officialHora ? { HORA: officialHora } : {}),
      ...(alignedRawLocalGoals.length > 0 || alignedRawVisGoals.length > 0 ? {
        goles_equipo_local: alignedRawLocalGoals,
        goles_equipo_visitante: alignedRawVisGoals
      } : {}),
      ...(alignedRawLocalCards.length > 0 || alignedRawVisCards.length > 0 ? {
        tarjetas_equipo_local: alignedRawLocalCards,
        tarjetas_equipo_visitante: alignedRawVisCards
      } : {}),
      officialGoals: officialGoals.length > 0 ? officialGoals : match.fcfOfficialData?.officialGoals,
      officialCards: officialCards.length > 0 ? officialCards : (Array.isArray(match.fcfOfficialData?.officialCards) ? match.fcfOfficialData.officialCards : []),
      officialActaUrl: aData.officialActaUrl || match.fcfOfficialData?.officialActaUrl,
      CODEQUIPO_CASA: isActaInverted ? actaAwayCode : (actaHomeCode || (match.fcfOfficialData as any)?.CODEQUIPO_CASA),
      CODEQUIPO_FUERA: isActaInverted ? actaHomeCode : (actaAwayCode || (match.fcfOfficialData as any)?.CODEQUIPO_FUERA),
      CODCLUB_CASA: isActaInverted ? actaAwayClub : (actaHomeClub || (match.fcfOfficialData as any)?.CODCLUB_CASA),
      CODCLUB_FUERA: isActaInverted ? actaHomeClub : (actaAwayClub || (match.fcfOfficialData as any)?.CODCLUB_FUERA),
      equipo_local: {
        ...((match.fcfOfficialData as any)?.equipo_local || {}),
        ...(isActaInverted
          ? { ...(actaAwayCode ? { CODEQUIPO: actaAwayCode } : {}), ...(actaAwayClub ? { CODCLUB: actaAwayClub } : {}), ...(actaAwayName ? { NOMBRE_EQUIPO: actaAwayName } : {}) }
          : { ...(actaHomeCode ? { CODEQUIPO: actaHomeCode } : {}), ...(actaHomeClub ? { CODCLUB: actaHomeClub } : {}), ...(actaHomeName ? { NOMBRE_EQUIPO: actaHomeName } : {}) })
      },
      equipo_visitante: {
        ...((match.fcfOfficialData as any)?.equipo_visitante || {}),
        ...(isActaInverted
          ? { ...(actaHomeCode ? { CODEQUIPO: actaHomeCode } : {}), ...(actaHomeClub ? { CODCLUB: actaHomeClub } : {}), ...(actaHomeName ? { NOMBRE_EQUIPO: actaHomeName } : {}) }
          : { ...(actaAwayCode ? { CODEQUIPO: actaAwayCode } : {}), ...(actaAwayClub ? { CODCLUB: actaAwayClub } : {}), ...(actaAwayName ? { NOMBRE_EQUIPO: actaAwayName } : {}) })
      },
      jugadores_equipo_local: alignedLocalPlayers.length > 0 ? alignedLocalPlayers : match.fcfOfficialData?.jugadores_equipo_local,
      jugadores_equipo_visitante: alignedVisPlayers.length > 0 ? alignedVisPlayers : match.fcfOfficialData?.jugadores_equipo_visitante,
      tecnicos_equipo_local: alignedLocalStaff.length > 0 ? alignedLocalStaff : match.fcfOfficialData?.tecnicos_equipo_local,
      tecnicos_equipo_visitante: alignedVisStaff.length > 0 ? alignedVisStaff : match.fcfOfficialData?.tecnicos_equipo_visitante,
      officialReferees: referee,
      fcfSyncedAt: Date.now()
    } as any
  };
}

const normalizeFcfMatchName = (str: string): string => {
  return (str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
};

const matchesFcfRosterPlayer = (player: Player, item: any): boolean => {
  if (!item) return false;
  if (player.idFcf) {
    const itemId = String(item.id || item.id_jugador || item.codjugador || item.id_persona || '').trim();
    if (itemId && itemId === String(player.idFcf).trim()) return true;
  }

  const d = item.dorsal || item.numero || item.num || item.dorsal_jugador;
  const pDorsal = player.number !== undefined ? String(player.number) : '';
  const itemDorsal = d !== undefined && d !== null ? String(d).trim() : '';
  const itemName = (item.nombre_jugador || item.nombre || item.name || item.jugador || item.playerName || item.scorerName || '').trim();

  const pNorm = normalizeFcfMatchName(player.name);
  const aliasNorm = player.alias ? normalizeFcfMatchName(player.alias) : '';
  const itemNorm = normalizeFcfMatchName(itemName);

  if (pDorsal && itemDorsal && pDorsal === itemDorsal) {
    if (!itemNorm || pNorm.includes(itemNorm) || itemNorm.includes(pNorm) || (aliasNorm && itemNorm.includes(aliasNorm))) {
      return true;
    }
  }

  if (itemNorm && pNorm) {
    if (itemNorm === pNorm) return true;
    if (aliasNorm && itemNorm === aliasNorm) return true;
    if (itemName.includes(',')) {
      const parts = itemName.split(',').map((pt: string) => pt.trim());
      if (parts.length === 2) {
        const reordered = normalizeFcfMatchName(`${parts[1]} ${parts[0]}`);
        if (reordered === pNorm || (aliasNorm && reordered === aliasNorm)) return true;
      }
    }
    const wordsP = pNorm.split(' ').filter((w: string) => w.length > 2);
    const wordsItem = itemNorm.split(' ').filter((w: string) => w.length > 2);
    if (wordsP.length >= 2 && wordsItem.length >= 2) {
      const common = wordsP.filter((w: string) => wordsItem.includes(w)).length;
      if (common >= 2) return true;
    }
  }
  return false;
};

/**
 * Computes the set of uncalled/removed player IDs for a match, matching App.tsx convocation rules
 * and excluding inactive/non-attending players from match reports and chronologies.
 */
export function getMatchUncalledPlayerIds(
  match: Match | null | undefined,
  players: Player[],
  teams?: Team[]
): Set<string> {
  const ids = new Set<string>(match?.removedPlayers || []);
  if (!match) return ids;

  const latestUncallTime = new Map<string, number>();
  const latestRecallTime = new Map<string, number>();

  (match.events || []).forEach(e => {
    if (!e.playerId) return;
    const ts = typeof e.realTimestamp === 'number' ? e.realTimestamp : 0;
    if (e.type === 'UNCALLED') {
      latestUncallTime.set(e.playerId, Math.max(latestUncallTime.get(e.playerId) ?? -1, ts));
    } else if (e.type === 'CONVOCADO' || e.type === 'STARTER') {
      latestRecallTime.set(e.playerId, Math.max(latestRecallTime.get(e.playerId) ?? -1, ts));
    }
  });

  latestUncallTime.forEach((uncallTs, playerId) => {
    const recallTs = latestRecallTime.get(playerId);
    if (recallTs === undefined || uncallTs >= recallTs) {
      ids.add(playerId);
    }
  });

  const teamMap = teams ? new Map(teams.map(t => [t.id, t])) : null;
  const teamAObj = teamMap?.get(match.teamAId);
  const teamBObj = teamMap?.get(match.teamBId);
  const isTeamAOur = Boolean(teamAObj && !teamAObj.isRival);
  const isTeamBOur = Boolean(teamBObj && !teamBObj.isRival);

  let isEffectiveMyTeamLocal = match.isMyTeamLocal !== false;
  if (isTeamBOur && !isTeamAOur) {
    isEffectiveMyTeamLocal = false;
  } else if (isTeamAOur && !isTeamBOur) {
    isEffectiveMyTeamLocal = true;
  }
  const myTeamId = isEffectiveMyTeamLocal ? match.teamAId : match.teamBId;

  const localRoster = Array.isArray(match.fcfOfficialData?.jugadores_equipo_local)
    ? match.fcfOfficialData!.jugadores_equipo_local!
    : [];
  const visitorRoster = Array.isArray(match.fcfOfficialData?.jugadores_equipo_visitante)
    ? match.fcfOfficialData!.jugadores_equipo_visitante!
    : [];

  const hasExplicitConvocadoForTeam = (tId: string) =>
    (match.events || []).some(
      e => e.type === 'CONVOCADO' && (e.teamId === tId || (!e.teamId && tId === myTeamId))
    );

  players.forEach(p => {
    if (!p || !p.id || ids.has(p.id)) return;
    if (p.teamId !== match.teamAId && p.teamId !== match.teamBId) return;

    const status = p.status || 'squad';
    const isActiveRosterStatus = !isPlayerInjured(p) && (status === 'squad' || status === 'loan_season' || status === 'loan_temporary');

    const isExplicitlyIncluded = Boolean(match.includedPlayers?.includes(p.id));
    const hasConvocadoOrStarter = (match.events || []).some(
      e => (e.type === 'CONVOCADO' || e.type === 'STARTER') && e.playerId === p.id
    );
    const isInLineup = Boolean(
      match.initialLineupA?.includes(p.id) ||
      match.initialLineupB?.includes(p.id) ||
      match.lineupA?.includes(p.id) ||
      match.lineupB?.includes(p.id)
    );
    const hasNonUncallEvent = (match.events || []).some(
      e => (e.playerId === p.id || e.relatedPlayerId === p.id) && e.type !== 'UNCALLED'
    );
    const teamRoster = p.teamId === match.teamAId ? localRoster : visitorRoster;
    const inFcfRoster = teamRoster.length > 0 && teamRoster.some((r: any) => matchesFcfRosterPlayer(p, r));
    const hasMatchPresence = isExplicitlyIncluded || hasConvocadoOrStarter || isInLineup || hasNonUncallEvent || inFcfRoster;

    if (!isActiveRosterStatus) {
      if (match.status !== 'FINISHED') {
        if (!isExplicitlyIncluded) {
          ids.add(p.id);
        }
      } else if (!hasMatchPresence) {
        ids.add(p.id);
      }
    } else if (match.status === 'FINISHED') {
      if ((hasExplicitConvocadoForTeam(p.teamId) || teamRoster.length > 0) && !hasMatchPresence) {
        ids.add(p.id);
      }
    }
  });

  return ids;
}

/**
 * Resolves the effective captain ID for a match:
 * 1. Uses match.captainId if explicitly assigned and the player is still called up in the match.
 * 2. Otherwise falls back automatically to the called-up player marked as captain (isCaptain) in their player card.
 */
export function getEffectiveMatchCaptainId(
  match: Match | null | undefined,
  players: Player[]
): string | null {
  if (!match) return null;
  const myTeamId = match.isMyTeamLocal !== false ? match.teamAId : match.teamBId;
  const uncalledIds = getMatchUncalledPlayerIds(match, players);
  const eligibleMyPlayers = players.filter(
    p => p.teamId === myTeamId && p.status !== 'dropped' && !uncalledIds.has(p.id)
  );

  if (match.captainId) {
    const explicitCaptain = eligibleMyPlayers.find(p => p.id === match.captainId);
    if (explicitCaptain) return explicitCaptain.id;
  }

  const fichaCaptain = eligibleMyPlayers.find(p => Boolean(p.isCaptain));
  if (fichaCaptain) return fichaCaptain.id;

  const eventCaptain = (match.events || []).find(
    e =>
      e.type === 'CONVOCADO' &&
      e.isCaptain &&
      e.playerId &&
      !uncalledIds.has(e.playerId) &&
      (!e.teamId || e.teamId === myTeamId)
  );
  return eventCaptain?.playerId || null;
}

/**
 * Determines whether a specific player is acting as captain in the given match.
 */
export function isMatchPlayerCaptain(
  playerId: string | undefined,
  match: Match | null | undefined,
  players: Player[]
): boolean {
  if (!playerId) return false;
  const player = players.find(p => p.id === playerId);
  if (!match) return Boolean(player?.isCaptain);

  const myTeamId = match.isMyTeamLocal !== false ? match.teamAId : match.teamBId;
  const uncalledIds = getMatchUncalledPlayerIds(match, players);
  const eligibleMyPlayers = players.filter(
    p => p.teamId === myTeamId && p.status !== 'dropped' && !uncalledIds.has(p.id)
  );

  // If a per-match captain is explicitly assigned and eligible, only that player is captain for my team
  if (match.captainId && eligibleMyPlayers.some(p => p.id === match.captainId)) {
    if (!player || player.teamId === myTeamId) {
      return playerId === match.captainId;
    }
  }

  if (player && player.teamId === myTeamId) {
    return Boolean(player.isCaptain) && !uncalledIds.has(playerId);
  }

  return Boolean(
    player?.isCaptain ||
    (match.events || []).some(e => e.type === 'CONVOCADO' && e.playerId === playerId && e.isCaptain)
  );
}

export interface UncallEligibilityResult {
  canUncall: boolean;
  reason?: 'on_pitch' | 'already_entered' | 'already_uncalled' | 'not_eligible';
}

/**
 * Checks whether a player can be uncalled ("desconvocado") from a match.
 * A player can only be uncalled if they are currently on the bench (NOT on the pitch)
 * AND have never entered the pitch (0 entries) in the match.
 */
export function canUncallMatchPlayer(
  match: Match | null | undefined,
  playerId: string | null | undefined,
  matchStats?: Record<string, { timePlayed?: number; entryCount?: number }>,
  players?: Player[]
): UncallEligibilityResult {
  if (!match || !playerId || playerId.startsWith('POS_')) {
    return { canUncall: false, reason: 'not_eligible' };
  }

  const myTeamId = match.isMyTeamLocal !== false ? match.teamAId : match.teamBId;
  if (players) {
    const playerObj = players.find(p => p.id === playerId);
    if (!playerObj || playerObj.teamId !== myTeamId || playerObj.status === 'dropped') {
      return { canUncall: false, reason: 'not_eligible' };
    }
    const uncalledIds = getMatchUncalledPlayerIds(match, players);
    if (uncalledIds.has(playerId)) {
      return { canUncall: false, reason: 'already_uncalled' };
    }
  } else if (match.removedPlayers?.includes(playerId)) {
    return { canUncall: false, reason: 'already_uncalled' };
  }

  // 1. Player must be on the bench — if currently on the pitch, cannot uncall
  const isOnPitch =
    (match.lineupA || []).includes(playerId) ||
    (match.lineupB || []).includes(playerId);
  if (isOnPitch) {
    return { canUncall: false, reason: 'on_pitch' };
  }

  // 2. If player has already entered the pitch at least once, cannot uncall
  const hasMatchStarted = Boolean(
    match.status !== 'SCHEDULED' ||
    match.globalTimerStarted ||
    (match.duration && match.duration > 0) ||
    (match.currentPeriod && match.currentPeriod > 1) ||
    (match.events || []).some(e => e.type === 'PERIOD_START')
  );

  const hasEntryEvent = (match.events || []).some(
    e =>
      (e.type === 'STARTER' && e.playerId === playerId) ||
      (e.type === 'CONVOCADO' && e.isStarter && e.playerId === playerId) ||
      (e.type === 'SUB_IN' && e.playerId === playerId) ||
      (e.type === 'SUBSTITUTION' && e.playerId === playerId)
  );

  const wasStarterWhenStarted =
    hasMatchStarted &&
    ((match.initialLineupA || []).includes(playerId) ||
      (match.initialLineupB || []).includes(playerId));

  const statsForPlayer = matchStats?.[playerId];
  const hasStatsEntry =
    hasMatchStarted &&
    Boolean(
      (statsForPlayer?.entryCount || 0) >= 1 ||
      (statsForPlayer?.timePlayed || 0) > 0
    );

  if (hasEntryEvent || wasStarterWhenStarted || hasStatsEntry) {
    return { canUncall: false, reason: 'already_entered' };
  }

  return { canUncall: true };
}

/**
 * Resolves the effective jersey number (dorsal) for a player in a specific match:
 * 1. Uses match.playerNumbers[playerId] if explicitly assigned for this match.
 * 2. Otherwise falls back to player.number (or 0 / undefined).
 */
export function getMatchPlayerNumber(
  playerId: string | undefined,
  match: Match | null | undefined,
  players?: Player[]
): number | undefined {
  if (!playerId) return undefined;
  if (match?.playerNumbers && typeof match.playerNumbers[playerId] === 'number') {
    return match.playerNumbers[playerId];
  }
  if (players) {
    const pl = players.find(p => p.id === playerId);
    return pl?.number;
  }
  return undefined;
}

export interface PenaltyShooterCandidatesResult {
  teamId: string;
  isMyTeam: boolean;
  onPitchIds: Set<string>;
  onPitchPlayers: Player[];
  benchPlayers: Player[];
  allCandidates: Player[];
}

/**
 * Resolves eligible penalty / double-penalty shooter candidates for the receiving side ('A' | 'B').
 * - For my team: returns active on-pitch players first (marked in onPitchIds) plus eligible bench players,
 *   including loaned-in players and excluding uncalled/dropped/red-carded players.
 * - For rival team: rival lineups are not tracked on pitch, so returns all active roster players for that rival team.
 */
export function getPenaltyShooterCandidates(
  match: Match | null | undefined,
  side: 'A' | 'B' | null | undefined,
  players: Player[],
  teams: Team[] = []
): PenaltyShooterCandidatesResult {
  if (!match || !side) {
    return {
      teamId: '',
      isMyTeam: false,
      onPitchIds: new Set<string>(),
      onPitchPlayers: [],
      benchPlayers: [],
      allCandidates: []
    };
  }

  const teamId = side === 'A' ? match.teamAId : match.teamBId;
  const mySide: 'A' | 'B' = match.isMyTeamLocal === false ? 'B' : 'A';
  const isMyTeam = side === mySide;
  const removedIds = getMatchUncalledPlayerIds(match, players, teams);
  const redCardedIds = new Set(
    (match.events || [])
      .filter(e => e.type === 'RED_CARD' && e.playerId)
      .map(e => e.playerId!)
  );

  const rawLineup = (side === 'A' ? match.lineupA : match.lineupB) || [];
  const validLineupIds = rawLineup.filter(
    id => Boolean(id) && id !== 'BENCH' && !id.startsWith('POS_') && !redCardedIds.has(id)
  );
  const onPitchIds = new Set<string>(validLineupIds);

  const seen = new Set<string>();
  const activeTeamPlayers: Player[] = [];

  // Include anyone explicitly on pitch first
  validLineupIds.forEach(id => {
    if (seen.has(id)) return;
    const p = players.find(pl => pl.id === id);
    if (p && p.status !== 'dropped') {
      seen.add(id);
      activeTeamPlayers.push(p);
    }
  });

  players.forEach(p => {
    if (!p || !p.id || seen.has(p.id)) return;
    if (!teamId || p.status === 'dropped') return;
    if (removedIds.has(p.id) || redCardedIds.has(p.id)) return;
    const isLoanedToOther = Boolean(
      (p.status === 'loan_season' || p.status === 'loan_temporary') &&
      p.destinationTeamId &&
      p.destinationTeamId !== teamId
    );
    if (isLoanedToOther) return;
    const belongsToTeam = p.teamId === teamId || p.destinationTeamId === teamId;
    if (!belongsToTeam) return;
    seen.add(p.id);
    activeTeamPlayers.push(p);
  });

  const sortByDorsal = (a: Player, b: Player) => {
    const numA = getMatchPlayerNumber(a.id, match, players) ?? a.number ?? 999;
    const numB = getMatchPlayerNumber(b.id, match, players) ?? b.number ?? 999;
    return numA - numB;
  };

  if (isMyTeam) {
    const onPitchPlayers = activeTeamPlayers.filter(p => onPitchIds.has(p.id)).sort(sortByDorsal);
    const benchPlayers = activeTeamPlayers.filter(p => !onPitchIds.has(p.id)).sort(sortByDorsal);
    return {
      teamId,
      isMyTeam,
      onPitchIds,
      onPitchPlayers,
      benchPlayers,
      allCandidates: [...onPitchPlayers, ...benchPlayers]
    };
  }

  const rivalSorted = [...activeTeamPlayers].sort(sortByDorsal);
  return {
    teamId,
    isMyTeam,
    onPitchIds,
    onPitchPlayers: [],
    benchPlayers: rivalSorted,
    allCandidates: rivalSorted
  };
}


