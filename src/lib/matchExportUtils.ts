import { Competition, Match, Player, Team } from '../types';
import {
  calculateGlobalStats,
  calculateMatchStats,
  formatTime,
  getMatchPlayerNumber,
  getMatchUncalledPlayerIds,
  getPlayerMatchTeam,
  isMatchPlayerCaptain,
} from './matchUtils';

export function exportMatchToCSV({
  matchToExport,
  players,
  teams,
  competitions,
  t,
}: {
  matchToExport: Match;
  players: Player[];
  teams: Team[];
  competitions: Competition[];
  t: (k: any) => string;
}): void {
  const matchStats = calculateMatchStats(matchToExport, players, teams);
  const uncalledIds = getMatchUncalledPlayerIds(matchToExport, players, teams);
  const teamA = teams.find(tm => tm.id === matchToExport.teamAId);
  const teamB = teams.find(tm => tm.id === matchToExport.teamBId);
  const comp = competitions.find(c => c.id === matchToExport.competitionId);
  const compName =
    comp?.name ||
    (matchToExport.eventType
      ? t(matchToExport.eventType.toLowerCase()) || matchToExport.eventType
      : t('na'));
  const eventTitle = matchToExport.eventTitle || t('na');
  const localTeamId =
    matchToExport.isMyTeamLocal !== false ? matchToExport.teamAId : matchToExport.teamBId;
  const localTeam = teams.find(tm => tm.id === localTeamId) || teamA;
  const rivalTeam =
    teams.find(
      tm =>
        tm.id ===
        (localTeamId === matchToExport.teamAId ? matchToExport.teamBId : matchToExport.teamAId)
    ) || teamB;

  const sep = ';';
  let csv = '';

  // 1. MATCH METADATA
  csv += `"ACTA DEL PARTIDO - FUTSAL PRO MANAGER"\n\n`;
  csv += `"${t('competition')}"${sep}"${compName}"\n`;
  csv += `"${t('eventTitle') || t('matchDay')}"${sep}"${eventTitle}"\n`;
  csv += `"${t('match')}"${sep}"${teamA?.name || t('local')} vs ${teamB?.name || t('rival')}"\n`;
  csv += `"${t('result')}"${sep}"${matchToExport.scoreA} - ${matchToExport.scoreB}"\n`;
  csv += `"${t('date')}"${sep}"${matchToExport.date || ''}"\n`;
  csv += `"${t('matchTime') || t('time')}"${sep}"${
    matchToExport.time
      ? `${matchToExport.time}h`
      : matchToExport.startTime
        ? new Date(matchToExport.startTime).toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
          })
        : ''
  }"\n`;
  csv += `"${t('location')}"${sep}"${matchToExport.location || ''}"\n`;
  csv += `"${t('referee')}"${sep}"${matchToExport.referee || ''}"\n`;
  csv += `"${t('duration')}"${sep}"${Math.floor((matchToExport.globalDuration || 0) / 60)} min"\n\n`;

  // 2. COACHING STAFF
  const getStaffString = (teamObj: Team | undefined) => {
    const staff = teamObj?.technicalTeam || [];
    const staffIds = matchToExport.coachingStaff
      ? matchToExport.coachingStaff
          .split(',')
          .map(s => s.trim())
          .filter(Boolean)
      : [];
    const selectedStaff =
      staffIds.length > 0
        ? staff.filter(m => staffIds.includes(m.id!) || staffIds.includes(m.name))
        : staff;
    if (selectedStaff.length > 0) {
      return selectedStaff.map(m => `${m.name} (${m.role})`).join('; ');
    }
    return matchToExport.coachingStaff && matchToExport.coachingStaff.trim() !== ''
      ? matchToExport.coachingStaff
      : t('noStaffRegistered') || 'Sin cuerpo técnico registrado';
  };
  csv += `"${t('localStaff') || 'Cuerpo Técnico Local'} (${teamA?.name || t('local')})"${sep}"${getStaffString(teamA)}"\n`;
  csv += `"${t('rivalStaff') || 'Cuerpo Técnico Visitante'} (${teamB?.name || t('rival')})"${sep}"${getStaffString(teamB)}"\n\n`;

  // 3. PLAYER STATS TABLE
  csv += `"${t('playerStats')} (${localTeam?.name || ''})"\n`;
  csv += `"T"${sep}"#"${sep}"${t('player')}"${sep}"${t('pos')}"${sep}"(C)"${sep}"${t('loanedBadge') || 'Cedido'}"${sep}"${t('goals')}"${sep}"${t('assists')}"${sep}"${t('yellows')}"${sep}"${t('reds')}"${sep}"${t('time')}"${sep}"${t('minutes')}"\n`;

  const squadStats = Object.entries(matchStats)
    .filter(([id]) => {
      if (uncalledIds.has(id)) return false;
      const p = players.find(player => player.id === id);
      if (!p) return false;
      const representedTeam = getPlayerMatchTeam(p.id, matchToExport, players, teams);
      return representedTeam?.id === localTeamId;
    })
    .sort(([idA], [idB]) => {
      const pA = players.find(p => p.id === idA);
      const pB = players.find(p => p.id === idB);
      const numA = getMatchPlayerNumber(idA, matchToExport, players) ?? pA?.number ?? 0;
      const numB = getMatchPlayerNumber(idB, matchToExport, players) ?? pB?.number ?? 0;
      return numA - numB;
    });

  let totalGoals = 0;
  let totalAssists = 0;
  let totalYellows = 0;
  let totalReds = 0;
  let totalTime = 0;
  let nonGkCount = 0;

  squadStats.forEach(([id, stat]) => {
    const p = players.find(player => player.id === id);
    const isStarter =
      (matchToExport.initialLineupA || []).includes(id) ||
      (matchToExport.initialLineupB || []).includes(id)
        ? 'T'
        : '-';
    const isCaptain = isMatchPlayerCaptain(id, matchToExport, players) ? 'C' : '-';
    const isLoaned =
      p?.originalTeamId && p.originalTeamId !== localTeamId
        ? t('loanedBadge') || 'Cedido'
        : '-';
    const number = getMatchPlayerNumber(id, matchToExport, players) ?? p?.number ?? '-';
    const timeStr = `${Math.floor(stat.timePlayed / 60)}:${Math.floor(stat.timePlayed % 60)
      .toString()
      .padStart(2, '0')}`;
    const minutesStr = Math.floor(stat.timePlayed / 60);

    totalGoals += stat.goals;
    totalAssists += stat.assists;
    totalYellows += stat.yellowCards;
    totalReds += stat.redCards;
    if (stat.position !== 'GK') {
      totalTime += stat.timePlayed;
      nonGkCount++;
    }

    csv += `"${isStarter}"${sep}"${number}"${sep}"${stat.name}"${sep}"${stat.position}"${sep}"${isCaptain}"${sep}"${isLoaned}"${sep}"${stat.goals}"${sep}"${stat.assists}"${sep}"${stat.yellowCards}"${sep}"${stat.redCards}"${sep}"${timeStr}"${sep}"${minutesStr}"\n`;
  });

  const avgMinutes = nonGkCount > 0 ? Math.floor(totalTime / nonGkCount / 60) : 0;
  csv += `"TOTALES"${sep}""${sep}""${sep}""${sep}""${sep}""${sep}"${totalGoals}"${sep}"${totalAssists}"${sep}"${totalYellows}"${sep}"${totalReds}"${sep}"${t('average')}: ${avgMinutes} min"${sep}""\n\n`;

  // 4. ADDITIONAL CARDS
  const additionalCards = (matchToExport.events || []).filter(
    e =>
      !(e.playerId && uncalledIds.has(e.playerId)) &&
      (e.type === 'YELLOW_CARD' || e.type === 'RED_CARD') &&
      (e.technicalMemberId ||
        e.playerId === 'RIVAL_TEAM' ||
        (e.playerId && getPlayerMatchTeam(e.playerId, matchToExport, players, teams)?.id !== localTeamId))
  );
  if (additionalCards.length > 0) {
    csv += `"${t('additionalCards')}"\n`;
    csv += `"${t('time')}"${sep}"${t('type')}"${sep}"${t('player')}"${sep}"${t('role') || 'Rol'}"${sep}"${t('team')}"\n`;
    additionalCards.forEach(e => {
      const player = players.find(p => p.id === e.playerId);
      let team: Team | undefined = undefined;
      if (e.playerId === 'RIVAL_TEAM' || e.technicalMemberId === 'RIVAL_COACH') {
        team = rivalTeam;
      } else if (e.playerId) {
        team = getPlayerMatchTeam(e.playerId, matchToExport, players, teams);
      } else if (e.technicalMemberId) {
        team = teams.find(tm => tm.technicalTeam?.some(m => m.id === e.technicalMemberId));
      } else if (e.teamId) {
        team = teams.find(tm => tm.id === e.teamId);
      }
      const technicalMember = e.technicalMemberId
        ? team?.technicalTeam?.find(m => m.id === e.technicalMemberId)
        : null;
      const nameStr =
        e.playerId === 'RIVAL_TEAM'
          ? t('rivalTeam')
          : e.technicalMemberId === 'RIVAL_COACH'
            ? t('rivalCoach')
            : technicalMember
              ? technicalMember.name
              : player
                ? player.name
                : t('unknown');
      const roleStr = technicalMember
        ? technicalMember.role
        : e.technicalMemberId
          ? t('coachingStaff')
          : t('player');
      const cardType = e.type === 'YELLOW_CARD' ? t('yellowCard') : t('redCard');
      const timeStr = formatTime(e.timestamp);
      csv += `"${timeStr}"${sep}"${cardType}"${sep}"${nameStr}"${sep}"${roleStr}"${sep}"${team?.name || ''}"\n`;
    });
    csv += `\n`;
  }

  // 5. NOTES
  csv += `"${t('notes')}"\n`;
  csv += `"${(matchToExport.notes || t('noNotes') || 'Sin observaciones').replace(/"/g, '""')}"\n\n`;

  // 6. EVENTS TIMELINE
  csv += `"${t('timeline')}"\n`;
  csv += `"${t('time')}"${sep}"${t('period')}"${sep}"${t('type')}"${sep}"${t('player')}"${sep}"${t('assist')}"${sep}"${t('team')}"${sep}"${t('details') || 'Detalles'}"\n`;

  const sortedEvents = [...(matchToExport.events || [])]
    .filter(event => {
      if (event.type === 'UNCALLED') return false;
      if (event.playerId && uncalledIds.has(event.playerId)) return false;
      if (
        event.type === 'SUBSTITUTION' &&
        event.relatedPlayerId &&
        uncalledIds.has(event.relatedPlayerId)
      ) {
        return false;
      }
      return true;
    })
    .sort((a, b) => {
      const periodA = a.type === 'PENALTY_SHOOTOUT_KICK' || a.period === 99 ? 99 : a.period;
      const periodB = b.type === 'PENALTY_SHOOTOUT_KICK' || b.period === 99 ? 99 : b.period;
      if (periodA !== periodB) return periodA - periodB;
      return a.timestamp - b.timestamp;
    });

  sortedEvents.forEach(event => {
    const player = players.find(p => p.id === event.playerId);
    const relatedPlayer =
      event.relatedPlayerId && !uncalledIds.has(event.relatedPlayerId)
        ? players.find(p => p.id === event.relatedPlayerId)
        : undefined;
    let team: Team | undefined = undefined;
    if (event.playerId === 'RIVAL_TEAM' || event.technicalMemberId === 'RIVAL_COACH') {
      team = rivalTeam;
    } else if (event.playerId) {
      team = getPlayerMatchTeam(event.playerId, matchToExport, players, teams);
    } else if (event.teamId) {
      team = teams.find(tm => tm.id === event.teamId);
    } else if (event.technicalMemberId) {
      team = teams.find(tm => tm.technicalTeam?.some(m => m.id === event.technicalMemberId));
    } else if (event.relatedPlayerId && !uncalledIds.has(event.relatedPlayerId)) {
      team = getPlayerMatchTeam(event.relatedPlayerId, matchToExport, players, teams);
    }
    const technicalMember = event.technicalMemberId
      ? team?.technicalTeam?.find(m => m.id === event.technicalMemberId)
      : null;

    const typeStr =
      event.type === 'STARTER'
        ? t('starter')
        : event.type === 'CONVOCADO'
          ? event.isStarter
            ? t('starter')
            : t('convocado')
          : event.type === 'PERIOD_START'
            ? event.period === 1
              ? t('periodStart')
              : `${t('periodStart')} ${event.period}`
            : event.type === 'PERIOD_END'
              ? event.period === (matchToExport.settings?.periods || 0)
                ? t('periodEnd')
                : `${t('periodEnd')} ${event.period}`
              : event.type === 'BREAK_START'
                ? `${t('breakStart')} ${event.period}`
                : event.type === 'BREAK_END'
                  ? `${t('breakEnd')} ${event.period}`
                  : event.type === 'TIMEOUT'
                    ? `${t('timeout')}${event.duration ? ` (${formatTime(event.duration)})` : ''}`
                    : event.type === 'PENALTY_SHOOTOUT_KICK'
                      ? event.foulType === 'GOAL'
                        ? t('penaltyGoal')
                        : t('penaltyMiss')
                      : event.type === 'SUBSTITUTION'
                        ? t('substitution')
                        : event.type === 'SUB_IN'
                          ? t('playerIn')
                          : event.type === 'SUB_OUT'
                            ? t('playerOut')
                            : t(event.type.toLowerCase()) || event.type;

    const nameStr =
      event.technicalMemberId === 'RIVAL_COACH'
        ? t('rivalCoach')
        : technicalMember
          ? `${technicalMember.name} (${technicalMember.role})`
          : player?.name || (event.playerId === 'RIVAL_TEAM' ? t('rivalTeam') : team?.name || '');

    const assistStr = relatedPlayer?.name || '';
    const periodDuration = matchToExport.settings?.periodDuration || 25;
    const displayTime =
      event.type === 'STARTER' || event.type === 'CONVOCADO'
        ? 'PRE'
        : event.type === 'PENALTY_SHOOTOUT_KICK'
          ? 'PEN'
          : event.isBreak
            ? `DES ${event.period}`
            : formatTime((event.period - 1) * periodDuration * 60 + event.timestamp);

    let detailsStr = '';
    if (event.type === 'FOUL') detailsStr = event.foulType || '';
    if (event.type === 'SUBSTITUTION' && relatedPlayer && player) {
      detailsStr = `Sale ${relatedPlayer.name}, Entra ${player.name}`;
    }

    csv += `"${displayTime}"${sep}"P${event.period}"${sep}"${typeStr}"${sep}"${nameStr}"${sep}"${assistStr}"${sep}"${team?.name || ''}"${sep}"${detailsStr}"\n`;
  });

  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  const url = URL.createObjectURL(blob);
  link.setAttribute('href', url);

  const matchName =
    matchToExport.eventTitle || `${teamA?.name || t('local')} vs ${teamB?.name || t('rival')}`;
  const dateStr = matchToExport.date || new Date().toISOString().split('T')[0];
  const safeMatchName = matchName.replace(/[^a-zA-Z0-9\s]/g, '_').replace(/\s+/g, '_');
  link.setAttribute('download', `${safeMatchName}_${dateStr}.csv`);

  link.style.visibility = 'hidden';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export function exportMatchToText({
  matchToExport,
  players,
  teams,
  competitions,
  t,
}: {
  matchToExport: Match;
  players: Player[];
  teams: Team[];
  competitions: Competition[];
  t: (k: any) => string;
}): void {
  const matchStats = calculateMatchStats(matchToExport, players, teams);
  const uncalledIds = getMatchUncalledPlayerIds(matchToExport, players, teams);
  const teamA = teams.find(tm => tm.id === matchToExport.teamAId);
  const teamB = teams.find(tm => tm.id === matchToExport.teamBId);
  const comp = competitions.find(c => c.id === matchToExport.competitionId);
  const compName =
    comp?.name ||
    (matchToExport.eventType
      ? t(matchToExport.eventType.toLowerCase()) || matchToExport.eventType
      : t('na'));
  const eventTitle = matchToExport.eventTitle || t('na');
  const localTeamId =
    matchToExport.isMyTeamLocal !== false ? matchToExport.teamAId : matchToExport.teamBId;
  const localTeam = teams.find(tm => tm.id === localTeamId) || teamA;
  const rivalTeam =
    teams.find(
      tm =>
        tm.id ===
        (localTeamId === matchToExport.teamAId ? matchToExport.teamBId : matchToExport.teamAId)
    ) || teamB;

  let text = `================================================================================\n`;
  text += `                          ACTA DEL PARTIDO\n`;
  text += `                         FUTSAL PRO MANAGER\n`;
  text += `================================================================================\n\n`;

  text += `--- DATOS DEL ENCUENTRO ---\n`;
  text += `${t('competition')}: ${compName}\n`;
  text += `${t('eventTitle') || t('matchDay')}: ${eventTitle}\n`;
  text += `${t('match')}: ${teamA?.name || t('local')} vs ${teamB?.name || t('rival')}\n`;
  text += `${t('result')}: ${matchToExport.scoreA} - ${matchToExport.scoreB}\n`;
  text += `${t('date')}: ${matchToExport.date || ''}\n`;
  text += `${t('matchTime') || t('time')}: ${
    matchToExport.time
      ? `${matchToExport.time}h`
      : matchToExport.startTime
        ? new Date(matchToExport.startTime).toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
          })
        : ''
  }\n`;
  text += `${t('location')}: ${matchToExport.location || ''}\n`;
  text += `${t('referee')}: ${matchToExport.referee || ''}\n`;
  text += `${t('duration')}: ${Math.floor((matchToExport.globalDuration || 0) / 60)} min\n\n`;

  const getStaffString = (teamObj: Team | undefined) => {
    const staff = teamObj?.technicalTeam || [];
    const staffIds = matchToExport.coachingStaff
      ? matchToExport.coachingStaff
          .split(',')
          .map(s => s.trim())
          .filter(Boolean)
      : [];
    const selectedStaff =
      staffIds.length > 0
        ? staff.filter(m => staffIds.includes(m.id!) || staffIds.includes(m.name))
        : staff;
    if (selectedStaff.length > 0) {
      return selectedStaff.map(m => `${m.name} (${m.role})`).join(' • ');
    }
    return matchToExport.coachingStaff && matchToExport.coachingStaff.trim() !== ''
      ? matchToExport.coachingStaff
      : t('noStaffRegistered') || 'Sin cuerpo técnico registrado';
  };
  text += `--- CUERPO TÉCNICO ---\n`;
  text += `${t('localStaff') || 'Cuerpo Técnico Local'} (${teamA?.name || t('local')}): ${getStaffString(teamA)}\n`;
  text += `${t('rivalStaff') || 'Cuerpo Técnico Visitante'} (${teamB?.name || t('rival')}): ${getStaffString(teamB)}\n\n`;

  text += `--- PLANTILLA Y ESTADÍSTICAS (${localTeam?.name || ''}) ---\n`;
  text += `[T]  #   Jugador                    Pos   G   A  TA  TR  Tiempo\n`;
  text += `--------------------------------------------------------------------------------\n`;

  const squadStats = Object.entries(matchStats)
    .filter(([id]) => {
      if (uncalledIds.has(id)) return false;
      const p = players.find(player => player.id === id);
      if (!p) return false;
      const representedTeam = getPlayerMatchTeam(p.id, matchToExport, players, teams);
      return representedTeam?.id === localTeamId;
    })
    .sort(([idA], [idB]) => {
      const pA = players.find(p => p.id === idA);
      const pB = players.find(p => p.id === idB);
      const numA = getMatchPlayerNumber(idA, matchToExport, players) ?? pA?.number ?? 0;
      const numB = getMatchPlayerNumber(idB, matchToExport, players) ?? pB?.number ?? 0;
      return numA - numB;
    });

  let totalGoals = 0;
  let totalAssists = 0;
  let totalYellows = 0;
  let totalReds = 0;
  let totalTime = 0;
  let nonGkCount = 0;

  squadStats.forEach(([id, stat]) => {
    const p = players.find(player => player.id === id);
    const isStarter =
      (matchToExport.initialLineupA || []).includes(id) ||
      (matchToExport.initialLineupB || []).includes(id)
        ? 'T'
        : '-';
    const isCaptain = isMatchPlayerCaptain(id, matchToExport, players);
    const isLoaned = p?.originalTeamId && p.originalTeamId !== localTeamId;
    const matchDorsal = getMatchPlayerNumber(id, matchToExport, players) ?? p?.number;
    const number = (matchDorsal?.toString() || '-').padStart(2, ' ');
    const nameWithBadges = `${stat.name}${isCaptain ? ' (C)' : ''}${isLoaned ? ' [Cedido]' : ''}`.padEnd(
      26,
      ' '
    );
    const pos = stat.position.padEnd(4, ' ');
    const g = stat.goals.toString().padStart(2, ' ');
    const a = stat.assists.toString().padStart(2, ' ');
    const ta = stat.yellowCards.toString().padStart(2, ' ');
    const tr = stat.redCards.toString().padStart(2, ' ');
    const timeStr = `${Math.floor(stat.timePlayed / 60)}:${Math.floor(stat.timePlayed % 60)
      .toString()
      .padStart(2, '0')}`;

    totalGoals += stat.goals;
    totalAssists += stat.assists;
    totalYellows += stat.yellowCards;
    totalReds += stat.redCards;
    if (stat.position !== 'GK') {
      totalTime += stat.timePlayed;
      nonGkCount++;
    }

    text += ` ${isStarter}  #${number}  ${nameWithBadges} ${pos}  ${g}  ${a}  ${ta}  ${tr}  ${timeStr}\n`;
  });

  const avgMinutes = nonGkCount > 0 ? Math.floor(totalTime / nonGkCount / 60) : 0;
  text += `--------------------------------------------------------------------------------\n`;
  text += `TOTALES: ${totalGoals} Goles | ${totalAssists} Asistencias | ${totalYellows} Amarillas | ${totalReds} Rojas | Media: ${avgMinutes} min\n\n`;

  const additionalCards = (matchToExport.events || []).filter(
    e =>
      !(e.playerId && uncalledIds.has(e.playerId)) &&
      (e.type === 'YELLOW_CARD' || e.type === 'RED_CARD') &&
      (e.technicalMemberId ||
        e.playerId === 'RIVAL_TEAM' ||
        (e.playerId && getPlayerMatchTeam(e.playerId, matchToExport, players, teams)?.id !== localTeamId))
  );
  if (additionalCards.length > 0) {
    text += `--- SANCIONES ADICIONALES (CUERPO TÉCNICO / RIVAL) ---\n`;
    additionalCards.forEach(e => {
      const player = players.find(p => p.id === e.playerId);
      let team: Team | undefined = undefined;
      if (e.playerId === 'RIVAL_TEAM' || e.technicalMemberId === 'RIVAL_COACH') {
        team = rivalTeam;
      } else if (e.playerId) {
        team = getPlayerMatchTeam(e.playerId, matchToExport, players, teams);
      } else if (e.technicalMemberId) {
        team = teams.find(tm => tm.technicalTeam?.some(m => m.id === e.technicalMemberId));
      } else if (e.teamId) {
        team = teams.find(tm => tm.id === e.teamId);
      }
      const technicalMember = e.technicalMemberId
        ? team?.technicalTeam?.find(m => m.id === e.technicalMemberId)
        : null;
      const nameStr =
        e.playerId === 'RIVAL_TEAM'
          ? t('rivalTeam')
          : e.technicalMemberId === 'RIVAL_COACH'
            ? t('rivalCoach')
            : technicalMember
              ? `${technicalMember.name} (${technicalMember.role})`
              : player
                ? `${player.name} (#${player.number})`
                : t('unknown');
      const cardType = e.type === 'YELLOW_CARD' ? 'Tarjeta Amarilla' : 'Tarjeta Roja';
      const timeStr = formatTime(e.timestamp);
      text += `• Min ${timeStr} - ${cardType}: ${nameStr} (${team?.name || ''})\n`;
    });
    text += `\n`;
  }

  text += `--- OBSERVACIONES DEL ENCUENTRO ---\n`;
  text += `${
    matchToExport.notes && matchToExport.notes.trim() !== ''
      ? matchToExport.notes
      : t('noNotes') || 'Sin observaciones registradas.'
  }\n\n`;

  text += `--- CRONOLOGÍA DE EVENTOS DEL PARTIDO ---\n`;
  const sortedEvents = [...(matchToExport.events || [])]
    .filter(event => {
      if (event.type === 'UNCALLED') return false;
      if (event.playerId && uncalledIds.has(event.playerId)) return false;
      if (
        event.type === 'SUBSTITUTION' &&
        event.relatedPlayerId &&
        uncalledIds.has(event.relatedPlayerId)
      ) {
        return false;
      }
      return true;
    })
    .sort((a, b) => {
      const periodA = a.type === 'PENALTY_SHOOTOUT_KICK' || a.period === 99 ? 99 : a.period;
      const periodB = b.type === 'PENALTY_SHOOTOUT_KICK' || b.period === 99 ? 99 : b.period;
      if (periodA !== periodB) return periodA - periodB;
      return a.timestamp - b.timestamp;
    });

  sortedEvents.forEach(event => {
    const player = players.find(p => p.id === event.playerId);
    const relatedPlayer =
      event.relatedPlayerId && !uncalledIds.has(event.relatedPlayerId)
        ? players.find(p => p.id === event.relatedPlayerId)
        : undefined;
    let team: Team | undefined = undefined;
    if (event.playerId === 'RIVAL_TEAM' || event.technicalMemberId === 'RIVAL_COACH') {
      team = rivalTeam;
    } else if (event.playerId) {
      team = getPlayerMatchTeam(event.playerId, matchToExport, players, teams);
    } else if (event.teamId) {
      team = teams.find(tm => tm.id === event.teamId);
    } else if (event.technicalMemberId) {
      team = teams.find(tm => tm.technicalTeam?.some(m => m.id === event.technicalMemberId));
    } else if (event.relatedPlayerId && !uncalledIds.has(event.relatedPlayerId)) {
      team = getPlayerMatchTeam(event.relatedPlayerId, matchToExport, players, teams);
    }
    const technicalMember = event.technicalMemberId
      ? team?.technicalTeam?.find(m => m.id === event.technicalMemberId)
      : null;

    const typeStr =
      event.type === 'STARTER'
        ? t('starter')
        : event.type === 'CONVOCADO'
          ? event.isStarter
            ? t('starter')
            : t('convocado')
          : event.type === 'PERIOD_START'
            ? event.period === 1
              ? t('periodStart')
              : `${t('periodStart')} ${event.period}`
            : event.type === 'PERIOD_END'
              ? event.period === (matchToExport.settings?.periods || 0)
                ? t('periodEnd')
                : `${t('periodEnd')} ${event.period}`
              : event.type === 'BREAK_START'
                ? `${t('breakStart')} ${event.period}`
                : event.type === 'BREAK_END'
                  ? `${t('breakEnd')} ${event.period}`
                  : event.type === 'TIMEOUT'
                    ? `${t('timeout')}${event.duration ? ` (${formatTime(event.duration)})` : ''}`
                    : event.type === 'PENALTY_SHOOTOUT_KICK'
                      ? event.foulType === 'GOAL'
                        ? t('penaltyGoal')
                        : t('penaltyMiss')
                      : event.type === 'SUBSTITUTION'
                        ? t('substitution')
                        : event.type === 'SUB_IN'
                          ? t('playerIn')
                          : event.type === 'SUB_OUT'
                            ? t('playerOut')
                            : t(event.type.toLowerCase()) || event.type;

    const nameStr =
      event.technicalMemberId === 'RIVAL_COACH'
        ? t('rivalCoach')
        : technicalMember
          ? `${technicalMember.name} (${technicalMember.role})`
          : player?.name || (event.playerId === 'RIVAL_TEAM' ? t('rivalTeam') : team?.name || '');

    const assistStr = relatedPlayer?.name ? ` (Asistencia: ${relatedPlayer.name})` : '';
    const periodDuration = matchToExport.settings?.periodDuration || 25;
    const displayTime =
      event.type === 'STARTER' || event.type === 'CONVOCADO'
        ? 'PRE'
        : event.type === 'PENALTY_SHOOTOUT_KICK'
          ? 'PEN'
          : event.isBreak
            ? `DES ${event.period}`
            : `${formatTime((event.period - 1) * periodDuration * 60 + event.timestamp)} (P${event.period})`;

    let subDetail = '';
    if (event.type === 'SUBSTITUTION' && relatedPlayer && player) {
      subDetail = ` [Sale ${relatedPlayer.name}, Entra ${player.name}]`;
    }

    text += `• ${displayTime} - ${typeStr}: ${nameStr}${assistStr}${subDetail} (${team?.name || ''})\n`;
  });

  text += `================================================================================\n`;

  const blob = new Blob([text], { type: 'text/plain;charset=utf-8;' });
  const link = document.createElement('a');
  const url = URL.createObjectURL(blob);
  link.setAttribute('href', url);

  const matchName =
    matchToExport.eventTitle || `${teamA?.name || t('local')} vs ${teamB?.name || t('rival')}`;
  const dateStr = matchToExport.date || new Date().toISOString().split('T')[0];
  const safeMatchName = matchName.replace(/[^a-zA-Z0-9\s]/g, '_').replace(/\s+/g, '_');
  link.setAttribute('download', `${safeMatchName}_${dateStr}.txt`);

  link.style.visibility = 'hidden';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export function exportGlobalStatsToCSVFile({
  match,
  history,
  players,
  teams,
  calculatedStats,
  statsCompetitionFilter,
  statsTeamFilter,
  teamMap,
  t,
}: {
  match: Match | null;
  history: Match[];
  players: Player[];
  teams: Team[];
  calculatedStats: Record<string, any>;
  statsCompetitionFilter: string;
  statsTeamFilter: string;
  teamMap: Map<string, Team>;
  t: (k: any) => string;
}): void {
  const sep = ';';
  let csv = `"${t('player')}"${sep}"#"${sep}"${t('team')}"${sep}"${t('goals')}"${sep}"${t('assists')}"${sep}"${t('yellows')}"${sep}"${t('reds')}"${sep}"${t('minutes')}"${sep}"${t('matches')}"\n`;
  const allMatchesForCsv = match ? [match, ...history] : history;
  const statsForCsv =
    Object.keys(calculatedStats).length > 0
      ? calculatedStats
      : calculateGlobalStats(
          allMatchesForCsv,
          players,
          teams,
          statsCompetitionFilter === 'ALL' ? undefined : statsCompetitionFilter,
          statsTeamFilter === 'ALL' ? undefined : statsTeamFilter
        );

  players.forEach(p => {
    const teamName = teamMap.get(p.teamId)?.name || t('none');
    const pStats = statsForCsv[p.id];
    csv += `"${p.name}"${sep}"${p.number || '-'}"${sep}"${teamName}"${sep}"${pStats?.goals || 0}"${sep}"${pStats?.assists || 0}"${sep}"${pStats?.yellowCards || 0}"${sep}"${pStats?.redCards || 0}"${sep}"${Math.floor((pStats?.minutesPlayed || 0) / 60)}"${sep}"${pStats?.matchesPlayed || 0}"\n`;
  });

  csv += `\n"${t('events')}"\n`;
  csv += `"${t('match')}"${sep}"${t('date')}"${sep}"${t('time')}"${sep}"${t('type')}"${sep}"${t('player')}"${sep}"${t('team')}"\n`;

  const allMatches = match ? [match, ...history] : history;
  allMatches.forEach(m => {
    const teamA = teams.find(tm => tm.id === m.teamAId);
    const teamB = teams.find(tm => tm.id === m.teamBId);
    const matchName = m.eventTitle || `${teamA?.name || t('local')} vs ${teamB?.name || t('rival')}`;
    const matchDate = m.date || '';
    const mUncalledIds = getMatchUncalledPlayerIds(m, players, teams);

    [...(m.events || [])]
      .filter(event => {
        if (event.type === 'UNCALLED') return false;
        if (event.playerId && mUncalledIds.has(event.playerId)) return false;
        if (
          event.type === 'SUBSTITUTION' &&
          event.relatedPlayerId &&
          mUncalledIds.has(event.relatedPlayerId)
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        const aIsPre = a.type === 'STARTER' || a.type === 'CONVOCADO';
        const bIsPre = b.type === 'STARTER' || b.type === 'CONVOCADO';
        if (aIsPre && !bIsPre) return -1;
        if (!aIsPre && bIsPre) return 1;
        if (aIsPre && bIsPre) return 0;

        if (a.period !== b.period) return a.period - b.period;
        return a.timestamp - b.timestamp;
      })
      .forEach(event => {
        const player = players.find(p => p.id === event.playerId);
        const team = teams.find(tm => tm.id === (player?.teamId || event.teamId));
        const technicalMember = event.technicalMemberId
          ? team?.technicalTeam?.find(m => m.id === event.technicalMemberId)
          : null;
        const typeStr =
          event.type === 'STARTER'
            ? t('starter')
            : event.type === 'CONVOCADO'
              ? t('convocado')
              : event.type === 'PERIOD_START'
                ? event.period === 1
                  ? t('periodStart')
                  : `${t('periodStart')} ${event.period}`
                : event.type === 'PERIOD_END'
                  ? event.period === (m.settings?.periods || 0)
                    ? t('periodEnd')
                    : `${t('periodEnd')} ${event.period}`
                  : event.type === 'BREAK_START'
                    ? `${t('breakStart')} ${event.period}`
                    : event.type === 'BREAK_END'
                      ? `${t('breakEnd')} ${event.period}`
                      : event.type === 'TIMEOUT'
                        ? `${t('timeout')}${event.duration ? ` (${formatTime(event.duration)})` : ''}`
                        : event.type === 'PENALTY_SHOOTOUT_KICK'
                          ? event.foulType === 'GOAL'
                            ? t('penaltyGoal')
                            : t('penaltyMiss')
                          : t(event.type.toLowerCase()) || event.type;
        const nameStr = technicalMember
          ? technicalMember.name
          : player?.name || (event.playerId === 'RIVAL_TEAM' ? t('rivalTeam') : team?.name || '');
        const displayTime =
          event.type === 'STARTER' || event.type === 'CONVOCADO'
            ? '--:--'
            : event.type === 'PENALTY_SHOOTOUT_KICK'
              ? 'PEN'
              : formatTime((event.period - 1) * (m.settings?.periodDuration || 25) * 60 + event.timestamp);
        csv += `"${matchName}"${sep}"${matchDate}"${sep}"${displayTime}"${sep}"${typeStr}"${sep}"${nameStr}"${sep}"${team?.name || ''}"\n`;
      });
  });

  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  const url = URL.createObjectURL(blob);
  link.setAttribute('href', url);

  const dateStr = new Date().toISOString().split('T')[0];
  link.setAttribute('download', `estadisticas_globales_${dateStr}.csv`);

  link.style.visibility = 'hidden';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export async function shareMatchViaWhatsApp({
  matchToShare,
  teams,
  t,
}: {
  matchToShare: Match;
  teams: Team[];
  t: (k: any) => string;
}): Promise<void> {
  const teamA = teams.find(tm => tm.id === matchToShare.teamAId)?.name || t('local');
  const teamB = teams.find(tm => tm.id === matchToShare.teamBId)?.name || t('rival');
  const date = matchToShare.date ? new Date(matchToShare.date).toLocaleDateString() : t('na');

  const summary =
    `🏆 *${t('matchReport')}*\n\n` +
    `⚽ *${teamA} ${matchToShare.scoreA} - ${matchToShare.scoreB} ${teamB}*\n` +
    `📅 ${t('date')}: ${date}\n` +
    `📍 ${t('location')}: ${matchToShare.location || t('na')}\n` +
    `⏱️ ${t('duration')}: ${Math.floor(matchToShare.globalDuration / 60)} min\n\n` +
    `*Futsal Pro Manager*`;

  const matchName = matchToShare.eventTitle || `${teamA} vs ${teamB}`;
  const dateStr = matchToShare.date || new Date().toISOString().split('T')[0];
  const safeMatchName = matchName.replace(/[^a-zA-Z0-9\s]/g, '_').replace(/\s+/g, '_');

  const elementId = document.getElementById('match-report-content')
    ? 'match-report-content'
    : 'report-preview-content';
  const { sharePDFViaWhatsApp } = await import('../services/reportService');
  await sharePDFViaWhatsApp(elementId, `${safeMatchName}_${dateStr}`, summary);
}
