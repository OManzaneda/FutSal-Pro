import { Match, Team, Competition, getTeamDisplayName } from "../types";

export async function generateCompetitionReport(
  competition: Competition,
  myTeamId: string,
  teams: Team[],
  matches: Match[]
): Promise<string> {
  const compMatches = matches.filter(m => m.competitionId === competition.id);
  const myTeam = teams.find(t => t.id === myTeamId);

  // Group matches by Jornada
  const jornadaMap: Record<string, Match[]> = {};
  compMatches.forEach(m => {
    const j = m.eventTitle || 'Otras Jornadas';
    if (!jornadaMap[j]) jornadaMap[j] = [];
    jornadaMap[j].push(m);
  });

  const sortedJornadas = Object.entries(jornadaMap).sort(([a], [b]) => {
    const numA = parseInt(a.replace(/\D/g, '')) || 999;
    const numB = parseInt(b.replace(/\D/g, '')) || 999;
    return numA - numB;
  });

  let reportLines = [
    `# INFORME DE COMPETICIÓN: ${competition.name.toUpperCase()}`,
    ``,
    `**División / Zona:** ${competition.division || 'General'}`,
    `**Temporada:** ${competition.fcfSeasonId || 'Actual'}`,
    `**Equipo Principal:** ${myTeam ? getTeamDisplayName(myTeam) : 'No asignado'}`,
    `**Total Partidos en Competición:** ${compMatches.length}`,
    ``,
    `---`,
    ``,
    `## RESUMEN DE CAMBIOS Y EVOLUCIÓN POR JORNADA`,
    ``
  ];

  if (sortedJornadas.length === 0) {
    reportLines.push(`_No hay partidos registrados en esta competición._`);
  } else {
    sortedJornadas.forEach(([jTitle, jMatches]) => {
      const finished = jMatches.filter(m => m.status === 'FINISHED' || m.scoreA !== undefined).length;
      reportLines.push(`### 📅 ${jTitle} (${finished}/${jMatches.length} partidos disputados)`);
      
      jMatches.forEach(m => {
        const teamA = teams.find(t => t.id === m.teamAId);
        const teamB = teams.find(t => t.id === m.teamBId);
        const nameA = teamA ? getTeamDisplayName(teamA) : 'Local';
        const nameB = teamB ? getTeamDisplayName(teamB) : 'Visitante';
        const isRest = m.isRestDay || m.status === 'REST';
        const isPostponed = m.isPostponed || m.status === 'POSTPONED';

        if (isRest) {
          reportLines.push(`- **${nameA}**: Descansa en esta jornada.`);
        } else if (isPostponed) {
          reportLines.push(`- **${nameA} vs ${nameB}**: ⚠️ Partido Aplazado.`);
        } else if (m.scoreA !== undefined && m.scoreB !== undefined) {
          reportLines.push(`- **${nameA}** ${m.scoreA} - ${m.scoreB} **${nameB}** (Disputado)`);
        } else {
          reportLines.push(`- **${nameA} vs ${nameB}**: 🕒 Programado / Pendiente`);
        }
      });
      reportLines.push(``);
    });
  }

  reportLines.push(`---`);
  reportLines.push(`_Generado automáticamente por Futsal Pro Manager • Resumen analítico por jornada_`);

  return reportLines.join('\n');
}
