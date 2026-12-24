export const FCF_FETCH_HEADERS: Record<string, string> = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
  'Accept': 'application/json, text/plain, */*',
  'Accept-Language': 'ca,es;q=0.9,en;q=0.8',
  'Referer': 'https://www.fcf.cat/ca/competicio',
  'Origin': 'https://www.fcf.cat',
  'Sec-Fetch-Dest': 'empty',
  'Sec-Fetch-Mode': 'cors',
  'Sec-Fetch-Site': 'same-origin'
};

const ALLOWED_FCF_HOSTS = new Set([
  'fcf.cat',
  'www.fcf.cat',
  'files.fcf.cat',
  'actes.fcf.cat'
]);

/**
 * Validates that an external FCF URL uses HTTPS and points exclusively to official fcf.cat domains.
 */
export function isAllowedFcfUrl(rawUrl: string): boolean {
  if (!rawUrl || typeof rawUrl !== 'string') return false;
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    return ALLOWED_FCF_HOSTS.has(host) || host.endsWith('.fcf.cat');
  } catch {
    return false;
  }
}

export function normalizeFcfMatchUrlPath(rawUrl?: string | null): string {
  if (!rawUrl || typeof rawUrl !== 'string') return '';
  let trimmed = rawUrl.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    if (!isAllowedFcfUrl(trimmed.replace(/^http:\/\//i, 'https://'))) {
      return '';
    }
    try {
      trimmed = new URL(trimmed).pathname;
    } catch {
      return '';
    }
  }
  if (trimmed.startsWith('/./')) trimmed = trimmed.slice(2);
  if (trimmed.startsWith('/ca/partit/')) trimmed = trimmed.slice(3);
  else if (trimmed.startsWith('/es/partit/')) trimmed = trimmed.slice(3);
  if (!trimmed.startsWith('/')) trimmed = '/' + trimmed;
  if (trimmed.includes('..') || /[\r\n\0]/.test(trimmed)) return '';
  return trimmed.includes('/partit/') ? trimmed : '';
}

export function decodeHtmlEntitiesServer(input: string): string {
  if (!input) return '';
  return input
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCharCode(parseInt(dec, 10)))
    .replace(/&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&');
}

export function stripTagsServer(input: string): string {
  return decodeHtmlEntitiesServer(input || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/<[^>]*$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function normalizePersonKeyServer(name?: string): string {
  return (name || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '');
}

export function extractPartidosMap(pData: any): Record<string, any[]> {
  if (!pData || typeof pData !== 'object' || pData.error) return {};
  const raw = pData.partidos || pData.data?.partidos || pData.data || pData;
  if (!raw || typeof raw !== 'object') return {};
  const map: Record<string, any[]> = {};
  if (Array.isArray(raw)) {
    raw.forEach((item, idx) => {
      if (Array.isArray(item)) {
        map[String(idx + 1)] = item;
      } else if (item && typeof item === 'object') {
        const j = String(item.JORNADA || item.jornada || idx + 1);
        if (!map[j]) map[j] = [];
        map[j].push(item);
      }
    });
    return map;
  }
  for (const [k, v] of Object.entries(raw)) {
    if (Array.isArray(v)) {
      map[k] = v;
    } else if (v && typeof v === 'object') {
      for (const [subK, subV] of Object.entries(v)) {
        if (Array.isArray(subV)) {
          map[subK] = subV;
        }
      }
    }
  }
  return map;
}

export function parseFcfDateToIsoCore(rawDate?: any, rawTime?: any): { date: string; time: string } {
  let dateStr = '';
  let timeStr = '';

  const tRaw = String(rawTime || '').trim();
  const timeMatch = tRaw.match(/(\d{1,2}:\d{2})/);
  if (timeMatch) {
    const parts = timeMatch[1].split(':');
    timeStr = `${parts[0].padStart(2, '0')}:${parts[1].padStart(2, '0')}`;
  }

  if (rawDate) {
    const s = String(rawDate).trim();
    const dmyMatch = s.match(/(\d{2})[-/](\d{2})[-/](\d{4})/);
    if (dmyMatch) {
      dateStr = `${dmyMatch[3]}-${dmyMatch[2]}-${dmyMatch[1]}`;
    } else {
      const ymdMatch = s.match(/(\d{4})[-/](\d{2})[-/](\d{2})/);
      if (ymdMatch) {
        dateStr = `${ymdMatch[1]}-${ymdMatch[2]}-${ymdMatch[3]}`;
      }
    }
    if (!timeStr) {
      const dateTimeMatch = s.match(/[T\s](\d{2}:\d{2})/);
      if (dateTimeMatch && dateTimeMatch[1] !== '00:00') {
        timeStr = dateTimeMatch[1];
      }
    }
  }

  return {
    date: dateStr,
    time: timeStr
  };
}

/**
 * Safely merges parsed FCF acta data into a normalized match payload without
 * overwriting previously populated goals, cards, lineups, or official rosters with empty arrays.
 */
export function applyActaDataToMatch(match: any, aData: any): void {
  if (!match || !aData) return;
  try {
    const rawArbs = Array.isArray(aData.arbitros) ? aData.arbitros :
                    Array.isArray(aData.arbitres) ? aData.arbitres :
                    aData.arbitro ? [aData.arbitro] : [];
    let mainReferee = '';
    if (rawArbs.length > 0) {
      const arbNames = rawArbs.map((a: any) => typeof a === 'string' ? a.trim() : (a.nombre || a.nom || a.NOMBRE || '').trim()).filter(Boolean);
      mainReferee = arbNames.join(' / ');
    } else if (typeof aData.arbitro === 'string') {
      mainReferee = aData.arbitro.trim();
    }
    if (mainReferee) {
      match.referee = mainReferee;
    }

    const personMap = new Map<string, { name: string; dorsal: string; role?: string; isHome: boolean }>();
    const registerRoster = (list: any[], isHome: boolean) => {
      if (!Array.isArray(list)) return;
      for (const p of list) {
        if (!p) continue;
        const name = (p.nombre || p.nom || p.label || p.name || p.NOMBRE || '').trim();
        const dorsal = String(p.dorsal || p.number || '').trim();
        const ids = [p.id, p.id_jugador, p.codjugador, p.id_persona, p.playerId].filter(Boolean);
        ids.forEach(id => personMap.set(String(id), { name, dorsal, isHome }));
        if (dorsal) personMap.set(`${isHome ? 'home' : 'away'}_dorsal_${dorsal}`, { name, dorsal, isHome });
      }
    };
    registerRoster(aData.jugadores_equipo_local, true);
    registerRoster(aData.jugadores_equipo_visitante, false);

    const registerStaffMembers = (list: any[], isHome: boolean) => {
      if (!Array.isArray(list)) return;
      for (const s of list) {
        if (!s) continue;
        const name = (s.nombre || s.nom || s.label || s.name || s.NOMBRE || '').trim();
        const role = s.cargo || s.carrec || s.tipo_nombre || 'Cuerpo Técnico';
        const ids = [s.id, s.id_tecnico, s.id_oficial, s.id_persona].filter(Boolean);
        ids.forEach(id => {
          if (String(id) !== '0') personMap.set(String(id), { name, dorsal: '', role, isHome });
        });
      }
    };
    registerStaffMembers(aData.tecnicos_equipo_local, true);
    registerStaffMembers(aData.tecnicos_equipo_visitante, false);

    const localGoals = Array.isArray(aData.goles_equipo_local) ? aData.goles_equipo_local :
                       Array.isArray(aData.gols_local) ? aData.gols_local :
                       Array.isArray(aData.gols_equip_local) ? aData.gols_equip_local : [];
    const visGoals = Array.isArray(aData.goles_equipo_visitante) ? aData.goles_equipo_visitante :
                     Array.isArray(aData.gols_visitant) ? aData.gols_visitant :
                     Array.isArray(aData.gols_equip_visitant) ? aData.gols_equip_visitant : [];

    const allGoals: any[] = [];
    if (localGoals.length === 0 && visGoals.length === 0 && Array.isArray(aData.goles || aData.gols)) {
      const raw = aData.goles || aData.gols;
      for (const g of raw) {
        const isHome = g.equipo === 'local' || g.equipo === '1' || g.team === 'home';
        const pInfo = personMap.get(String(g.id_jugador || g.jugador_id || g.id || '')) ||
                      (g.dorsal ? personMap.get(`${isHome ? 'home' : 'away'}_dorsal_${g.dorsal}`) : undefined);
        allGoals.push({
          minute: parseInt(g.minuto || g.minut || '0') || 0,
          player: (g.nombre_jugador || g.jugador || g.nombre || pInfo?.name || '').trim(),
          dorsal: g.dorsal || pInfo?.dorsal || '',
          playerId: g.id_jugador || g.jugador_id || g.id || '',
          team: isHome ? 'home' : 'away',
          type: g.tipo_gol || g.tipo || '100'
        });
      }
    } else {
      for (const g of localGoals) {
        const pInfo = personMap.get(String(g.id_jugador || g.jugador_id || g.id || '')) ||
                      (g.dorsal ? personMap.get(`home_dorsal_${g.dorsal}`) : undefined);
        allGoals.push({
          minute: parseInt(g.minuto || g.minut || '0') || 0,
          player: (g.nombre_jugador || g.jugador || g.nombre || pInfo?.name || '').trim(),
          dorsal: g.dorsal || pInfo?.dorsal || '',
          playerId: g.id_jugador || g.jugador_id || g.id || '',
          team: 'home',
          type: g.tipo_gol || g.tipo || '100'
        });
      }
      for (const g of visGoals) {
        const pInfo = personMap.get(String(g.id_jugador || g.jugador_id || g.id || '')) ||
                      (g.dorsal ? personMap.get(`away_dorsal_${g.dorsal}`) : undefined);
        allGoals.push({
          minute: parseInt(g.minuto || g.minut || '0') || 0,
          player: (g.nombre_jugador || g.jugador || g.nombre || pInfo?.name || '').trim(),
          dorsal: g.dorsal || pInfo?.dorsal || '',
          playerId: g.id_jugador || g.jugador_id || g.id || '',
          team: 'away',
          type: g.tipo_gol || g.tipo || '100'
        });
      }
    }
    allGoals.sort((a, b) => a.minute - b.minute);
    if (allGoals.length > 0 || !Array.isArray(match.goals)) {
      match.goals = allGoals;
    }

    const localCards = Array.isArray(aData.tarjetas_equipo_local) ? aData.tarjetas_equipo_local :
                       Array.isArray(aData.targetes_local) ? aData.targetes_local : [];
    const visCards = Array.isArray(aData.tarjetas_equipo_visitante) ? aData.tarjetas_equipo_visitante :
                     Array.isArray(aData.targetes_visitant) ? aData.targetes_visitant : [];
    const allCards: any[] = [];
    const rawCards = Array.isArray(aData.tarjetas || aData.targetes) ? (aData.tarjetas || aData.targetes) : [];

    const formatCard = (c: any, isHomeParam: boolean) => {
      const isRed = /roja|vermell|red/i.test(c.tarjeta || c.targeta || c.tipo || '') || c.tipo_tarjeta === '101' || c.tipo_tarjeta === '102' || c.segunda_amarilla === '1' || c.tipo_tarjeta === '200';
      const cId = String(c.id_jugador || c.id || c.playerId || c.codjugador || '');
      let pDorsal = String(c.dorsal || c.numero || '').trim();
      const pInfo = (cId ? personMap.get(cId) : undefined) ||
                    (pDorsal ? (isHomeParam ? (personMap.get(`home_dorsal_${pDorsal}`) || personMap.get(`away_dorsal_${pDorsal}`)) : (personMap.get(`away_dorsal_${pDorsal}`) || personMap.get(`home_dorsal_${pDorsal}`))) : undefined);

      const isHome = isHomeParam !== undefined ? isHomeParam : ((pInfo && pInfo.isHome !== undefined) ? pInfo.isHome : true);
      if (!pDorsal && pInfo?.dorsal) pDorsal = pInfo.dorsal;

      let rawPlayerVal = c.nombre_jugador || c.jugador || c.playerName || c.player || c.nombre || c.name || c.NOMBRE || c.JUGADOR || pInfo?.name || '';
      if (typeof rawPlayerVal === 'object' && rawPlayerVal !== null) {
        rawPlayerVal = rawPlayerVal.nombre || rawPlayerVal.nom || rawPlayerVal.name || rawPlayerVal.NOMBRE || '';
      }
      let pName = String(rawPlayerVal).trim();
      if (pName === '[object Object]') pName = '';
      if (!pName || pName.toLowerCase() === 'jugador amonestado' || pName.toLowerCase() === 'jugador' || pName.toLowerCase().startsWith('amonestado (')) {
        if (pInfo?.name) {
          pName = pInfo.name;
        } else if (c.motivo || c.motiu) {
          const matchParens = String(c.motivo || c.motiu).match(/\(([^)]+)\)/);
          if (matchParens && matchParens[1] && matchParens[1].length > 3 && !/minuto|fase|parte/i.test(matchParens[1])) {
            pName = matchParens[1].trim();
          }
        }
        if (!pName || pName.toLowerCase() === 'jugador amonestado' || pName.toLowerCase().startsWith('amonestado (')) {
          pName = pDorsal ? `Jugador #${pDorsal}` : 'Amonestado';
        }
      }

      const localTeamDisplayName = (match.homeTeamName || match.teamAName || aData.equipo_local?.NOMBRE_EQUIPO || aData.equipo_local?.nombre || aData.equipo_local?.label || 'Local').trim();
      const awayTeamDisplayName = (match.awayTeamName || match.teamBName || aData.equipo_visitante?.NOMBRE_EQUIPO || aData.equipo_visitante?.nombre || aData.equipo_visitante?.label || 'Visitante').trim();
      const teamName = isHome ? localTeamDisplayName : awayTeamDisplayName;
      const teamId = isHome ? (match.teamAId || match.homeTeamId) : (match.teamBId || match.awayTeamId);

      return {
        minute: parseInt(c.minuto || c.minut || c.minute || '0') || 0,
        player: pName,
        playerName: pName,
        dorsal: pDorsal,
        playerId: cId,
        isHome,
        teamSide: isHome ? 'local' : 'away',
        team: isHome ? 'home' : 'away',
        teamName,
        teamId,
        type: isRed ? 'RED' : 'YELLOW',
        cardType: isRed ? 'RED' : 'YELLOW',
        reason: c.motivo || c.motiu || ''
      };
    };

    if (localCards.length === 0 && visCards.length === 0 && rawCards.length > 0) {
      for (const c of rawCards) {
        const cId = String(c.id_jugador || c.id || c.playerId || c.codjugador || '');
        const pDorsal = String(c.dorsal || c.numero || '').trim();
        const pInfo = cId ? personMap.get(cId) : undefined;

        let isHome = true;
        if (pInfo && pInfo.isHome !== undefined) {
          isHome = pInfo.isHome;
        } else if (c.equipo === 'visitante' || c.equipo === '2' || c.team === 'away' || c.isHome === false || c.teamSide === 'away') {
          isHome = false;
        } else if (c.equipo === 'local' || c.equipo === '1' || c.team === 'home' || c.isHome === true || c.teamSide === 'local') {
          isHome = true;
        } else if (pDorsal && personMap.has(`away_dorsal_${pDorsal}`) && !personMap.has(`home_dorsal_${pDorsal}`)) {
          isHome = false;
        } else if (pDorsal && personMap.has(`home_dorsal_${pDorsal}`) && !personMap.has(`away_dorsal_${pDorsal}`)) {
          isHome = true;
        }
        allCards.push(formatCard(c, isHome));
      }
    } else {
      for (const c of localCards) {
        allCards.push(formatCard(c, true));
      }
      for (const c of visCards) {
        allCards.push(formatCard(c, false));
      }
    }
    const seenAllCards = new Set<string>();
    const dedupedAllCards = allCards.filter(c => {
      const pKey = normalizePersonKeyServer(String(c.playerName || c.player || '').replace(/\s*\([^)]*\)\s*$/, ''));
      const k = `${c.minute || 0}_${c.isHome ? 'h' : 'a'}_${c.playerId || c.dorsal || pKey}_${c.type || c.cardType || 'YELLOW'}`;
      if (seenAllCards.has(k)) return false;
      seenAllCards.add(k);
      return true;
    });
    allCards.length = 0;
    allCards.push(...dedupedAllCards);
    allCards.sort((a, b) => a.minute - b.minute);
    if (allCards.length > 0 || !Array.isArray(match.cards)) {
      match.cards = allCards;
    }

    const buildLineupInfo = (list: any[]) => {
      const lineup: string[] = [];
      const initialLineup: string[] = [];
      const lineupDetails: any[] = [];
      if (Array.isArray(list)) {
        for (const p of list) {
          if (!p) continue;
          const name = (p.nombre || p.nom || p.label || p.name || p.NOMBRE || '').trim();
          if (!name) continue;
          const pid = String(p.id || p.id_jugador || p.codjugador || name);
          const isGK = p.portero === 1 || p.portero === '1' || p.isGoalkeeper === true;
          const isStarter = p.titular === 1 || p.titular === '1' || p.isStarter === true;
          const isCap = p.capitan === 1 || p.capitan === '1' || p.isCaptain === true;
          lineup.push(pid);
          if (isStarter) initialLineup.push(pid);
          lineupDetails.push({
            id: pid,
            name,
            dorsal: p.dorsal ? String(p.dorsal) : '',
            number: p.dorsal && p.dorsal !== '0' ? parseInt(String(p.dorsal), 10) : undefined,
            isGoalkeeper: isGK,
            isStarter,
            isCaptain: isCap
          });
        }
      }
      return { lineup, initialLineup, lineupDetails };
    };

    const localLineupInfo = buildLineupInfo(aData.jugadores_equipo_local);
    const awayLineupInfo = buildLineupInfo(aData.jugadores_equipo_visitante);
    if (localLineupInfo.lineup.length > 0) {
      match.lineupA = localLineupInfo.lineup;
      match.initialLineupA = localLineupInfo.initialLineup;
      match.lineupDetailsA = localLineupInfo.lineupDetails;
    }
    if (awayLineupInfo.lineup.length > 0) {
      match.lineupB = awayLineupInfo.lineup;
      match.initialLineupB = awayLineupInfo.initialLineup;
      match.lineupDetailsB = awayLineupInfo.lineupDetails;
    }

    const resolvedActaUrl = aData.officialActaUrl || (aData.MATCH_URL ? `https://www.fcf.cat/ca${aData.MATCH_URL}` : match.officialActaUrl);
    if (resolvedActaUrl) {
      match.officialActaUrl = resolvedActaUrl;
    }

    if (!match.fcfOfficialData) match.fcfOfficialData = {};
    if (resolvedActaUrl) match.fcfOfficialData.officialActaUrl = resolvedActaUrl;
    if (mainReferee) match.fcfOfficialData.officialReferees = mainReferee;
    if (allGoals.length > 0) match.fcfOfficialData.officialGoals = allGoals;
    if (allCards.length > 0 || !Array.isArray(match.fcfOfficialData.officialCards)) {
      match.fcfOfficialData.officialCards = allCards;
    }
    if (Array.isArray(aData.jugadores_equipo_local) && aData.jugadores_equipo_local.length > 0) {
      match.fcfOfficialData.jugadores_equipo_local = aData.jugadores_equipo_local;
    }
    if (Array.isArray(aData.jugadores_equipo_visitante) && aData.jugadores_equipo_visitante.length > 0) {
      match.fcfOfficialData.jugadores_equipo_visitante = aData.jugadores_equipo_visitante;
    }
    if (Array.isArray(aData.tecnicos_equipo_local) && aData.tecnicos_equipo_local.length > 0) {
      match.fcfOfficialData.tecnicos_equipo_local = aData.tecnicos_equipo_local;
    }
    if (Array.isArray(aData.tecnicos_equipo_visitante) && aData.tecnicos_equipo_visitante.length > 0) {
      match.fcfOfficialData.tecnicos_equipo_visitante = aData.tecnicos_equipo_visitante;
    }

    const pInfo = aData.partido || aData.acta || aData.info || aData;
    const rawGolesCasa = pInfo?.GOLES_CASA ?? aData.equipo_local?.GOLES ?? aData.GOLES_CASA ?? aData.goles_local;
    const rawGolesFuera = pInfo?.GOLES_FUERA ?? aData.equipo_visitante?.GOLES ?? aData.GOLES_FUERA ?? aData.goles_visitante;
    const hasScoresFromActa = (rawGolesCasa !== null && rawGolesCasa !== undefined && rawGolesCasa !== '' && !isNaN(Number(rawGolesCasa))) &&
                              (rawGolesFuera !== null && rawGolesFuera !== undefined && rawGolesFuera !== '' && !isNaN(Number(rawGolesFuera)));
    if (hasScoresFromActa) {
      match.homeScore = Number(rawGolesCasa);
      match.awayScore = Number(rawGolesFuera);
      match.status = 'FINISHED';
      match.isClosed = true;
    } else if ((match.homeScore === undefined || match.awayScore === undefined) && (localGoals.length > 0 || visGoals.length > 0)) {
      match.homeScore = localGoals.length;
      match.awayScore = visGoals.length;
      match.status = 'FINISHED';
      match.isClosed = true;
    }

    const rawDateStr = pInfo?.FECHA || pInfo?.DATA || aData.FECHA || aData.data_partit || aData.data;
    if (rawDateStr) {
      const parsedActaDt = parseFcfDateToIsoCore(rawDateStr, pInfo?.HORA || aData.HORA || aData.hora);
      if (parsedActaDt?.date) {
        match.date = parsedActaDt.date;
      }
      if (parsedActaDt?.time && (!match.time || match.time === '00:00')) {
        match.time = parsedActaDt.time;
      }
    }
  } catch {
    // Non-fatal merge safeguard
  }
}
