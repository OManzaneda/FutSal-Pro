import { normalizePlayerPosition, type Team, type Player, type Match, type Formation, type Competition } from '../types.ts';
import { formatFcfShieldUrl } from './fcfLookup.ts';
import { ALL_FCF_COMPETITIONS_DIRECTORY } from './fcfCompetitionsDirectory.ts';

export interface DeduplicationResult {
  unifiedTeams: Team[];
  updatedPlayers: Player[];
  updatedMatches: Match[];
  updatedFormations: Formation[];
  updatedCompetitions: Competition[];
  mergedCount: number;
}

/**
 * Normalizes text for comparison (removes accents, lowercase, trims spaces)
 */
export function normalizeStr(str?: string): string {
  if (!str) return '';
  return str
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/^(ce|cf|fs|ae|cd|cp|atletic|club|ue|c\.e\.|c\.f\.|f\.s\.)\s+/i, '')
    .replace(/[^a-z0-9]/g, '')
    .trim();
}

/**
 * Checks if a team name or string indicates a rest day ("jornada de descanso" / "descansa").
 * Handles variations: "descansa", "descanso", "DESCANSO", "DESCANSA", "EQUIP DESCANSA", "EQUIPO DESCANSO", "BYE", etc.
 */
export function isRestTeamName(name?: string | null): boolean {
  if (!name) return false;
  const str = name.trim().toLowerCase();
  if (!str) return false;
  return /descans|bye/i.test(str);
}

/**
 * Normalizes a match object to convert any match containing a rest team (whether home or away)
 * into a proper rest day match ("jornada de descanso").
 */
export function normalizeMatchRestDay(m: any): {
  isRest: boolean;
  restingTeamName: string;
  opponentTeamName: string;
  isHomeRest: boolean;
  isAwayRest: boolean;
} {
  const home = (m.homeTeamName || m.teamAName || m.home || m.equip_local || m.NOMBRE_CASA || m.CASA || '').trim();
  const away = (m.awayTeamName || m.teamBName || m.away || m.equip_visitant || m.NOMBRE_FUERA || m.FUERA || '').trim();

  const isHomeRest = isRestTeamName(home);
  const isAwayRest = isRestTeamName(away);
  const isExplicitRestFlag = String(m.descansa) === '1' || m.descansa === true || String(m.descanso) === '1' || m.descanso === true || m.isRestDay === true || m.status === 'REST';
  const isRest = isExplicitRestFlag || isHomeRest || isAwayRest;

  let restingTeamName = '';
  if (isRest) {
    if (isHomeRest && !isAwayRest) {
      restingTeamName = away;
    } else if (isAwayRest && !isHomeRest) {
      restingTeamName = home;
    } else if (!isHomeRest) {
      restingTeamName = home;
    } else if (!isAwayRest) {
      restingTeamName = away;
    }
  }

  return {
    isRest,
    restingTeamName,
    opponentTeamName: '',
    isHomeRest,
    isAwayRest
  };
}

/**
 * Capitalizes words in a name with proper Spanish/Catalan particle handling
 */
export function toTitleCase(str: string): string {
  if (!str) return '';
  const lowercaseParticles = new Set(['de', 'del', 'la', 'las', 'el', 'los', 'i', 'y', 'd', 'da', 'di', 'van', 'von', 'der']);
  
  return str
    .trim()
    .split(/\s+/)
    .map((word, idx) => {
      const lower = word.toLowerCase();
      if (idx > 0 && lowercaseParticles.has(lower)) {
        return lower;
      }
      return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
    })
    .join(' ');
}

/**
 * Formats a raw player name into a clean, human-readable Title Case format: "Nombre PrimerApellido SegundoApellido".
 * Correctly transforms comma-separated formats ("GARCIA LOPEZ, MARC") and parenthesized names ("Marc (Garcia) (Lopez)").
 */
export function formatPlayerDisplayName(rawName?: string): string {
  if (!rawName) return '';
  let cleaned = rawName.trim();

  // Handle format 2: "SURNAMES, FIRSTNAME" -> "FIRSTNAME SURNAMES"
  if (cleaned.includes(',')) {
    const parts = cleaned.split(',').map(s => s.trim()).filter(Boolean);
    if (parts.length >= 2) {
      const surnames = parts[0];
      const firstName = parts.slice(1).join(' ');
      cleaned = `${firstName} ${surnames}`;
    }
  }

  // Remove parentheses or brackets from name tokens: "Marc (Garcia) (Lopez)" -> "Marc Garcia Lopez"
  cleaned = cleaned.replace(/[()[\]{}]/g, ' ').replace(/\s+/g, ' ').trim();

  return toTitleCase(cleaned);
}

/**
 * Generates an order-agnostic, accent-insensitive deduplication key for a player.
 * Matches "GARCIA LOPEZ, MARC", "Marc García López", "Marc (Garcia) (Lopez)", and "GARCIA LOPEZ MARC" identically.
 */
export function generatePlayerDeduplicationKey(rawName?: string): string {
  if (!rawName) return '';

  // Clean comma or parentheses
  let cleaned = rawName.trim();
  if (cleaned.includes(',')) {
    const parts = cleaned.split(',').map(s => s.trim()).filter(Boolean);
    if (parts.length >= 2) {
      cleaned = `${parts.slice(1).join(' ')} ${parts[0]}`;
    }
  }
  cleaned = cleaned.replace(/[()[\]{}]/g, ' ');

  const ignoreParticles = new Set(['de', 'del', 'la', 'las', 'el', 'los', 'i', 'y', 'd', 'da', 'di', 'van', 'von', 'der']);

  // Tokenize, normalize accents and lowercase
  const tokens = cleaned
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, '')
    .split(/\s+/)
    .map(t => t.trim())
    .filter(t => t.length > 0 && !ignoreParticles.has(t));

  if (tokens.length === 0) {
    return normalizeStr(rawName);
  }

  // Sort unique tokens to guarantee order independence between "First Last" and "Last First"
  const sortedTokens = Array.from(new Set(tokens)).sort();
  return sortedTokens.join('_');
}

/**
 * Resolves the best valid non-zero dorsal between two candidate values
 */
export function resolveBestDorsal(dorsalA?: string | number, dorsalB?: string | number): { number?: number; dorsal: string } {
  const parseNum = (val?: string | number): number | undefined => {
    if (val === undefined || val === null || val === '') return undefined;
    const n = typeof val === 'number' ? val : parseInt(String(val).trim(), 10);
    return !isNaN(n) && n > 0 ? n : undefined;
  };

  const numA = parseNum(dorsalA);
  const numB = parseNum(dorsalB);

  const bestNum = numA ?? numB;
  return {
    number: bestNum,
    dorsal: bestNum !== undefined ? String(bestNum) : ''
  };
}

export function extractPlayerNameInfo(rawName?: string): { firstName: string; surnames: string[]; tokens: string[] } {
  if (!rawName) return { firstName: '', surnames: [], tokens: [] };
  const formatted = formatPlayerDisplayName(rawName);
  const norm = formatted.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9\s]/g, '').trim();
  const ignoreParticles = new Set(['de', 'del', 'la', 'las', 'el', 'los', 'i', 'y', 'd', 'da', 'di', 'van', 'von', 'der']);
  const tokens = norm.split(/\s+/).filter(t => t.length > 0 && !ignoreParticles.has(t));
  if (tokens.length === 0) return { firstName: '', surnames: [], tokens: [] };
  
  const firstName = tokens[0] || '';
  const surnames = tokens.slice(1);
  return { firstName, surnames, tokens };
}

/**
 * Checks whether two player records match based on Name and Surname(s) or official ID FCF.
 * Crucially, dorsal/number is NEVER used to discard or prevent a match/fusion,
 * because players frequently change dorsals between teams, categories, or loans.
 * Players with different first names (e.g., Pol Garcia vs Marc Garcia) are NEVER matched.
 */
export function arePlayersMatchingByNameAndSurname(
  p1: { name?: string; idFcf?: string; alias?: string; [key: string]: any },
  p2: { name?: string; idFcf?: string; alias?: string; [key: string]: any }
): boolean {
  if (!p1 || !p2 || !p1.name || !p2.name) return false;

  // 1. Direct match by FCF ID (if present and valid non-dummy)
  const id1 = (p1.idFcf || '').trim();
  const id2 = (p2.idFcf || '').trim();
  if (id1 && id2 && id1 === id2 && !id1.startsWith('FCF-') && !id2.startsWith('FCF-')) {
    return true;
  }

  // 2. Exact match by normalized full name key (order-agnostic, accent-insensitive)
  const key1 = generatePlayerDeduplicationKey(p1.name);
  const key2 = generatePlayerDeduplicationKey(p2.name);
  if (key1 && key2 && key1 === key2) {
    return true;
  }

  // 3. Normalized full string equality
  const norm1 = normalizeStr(p1.name);
  const norm2 = normalizeStr(p2.name);
  if (norm1 && norm2 && norm1 === norm2) {
    return true;
  }

  // 4. Extract First Name and Surnames
  const info1 = extractPlayerNameInfo(p1.name);
  const info2 = extractPlayerNameInfo(p2.name);

  // CRITICAL RULE: If both records have distinct full first names (length >= 2) and the first names DO NOT match,
  // they are different players (e.g. Pol Garcia Lopez vs Marc Garcia Lopez) -> NEVER MATCH!
  if (info1.firstName && info2.firstName && info1.firstName.length >= 2 && info2.firstName.length >= 2) {
    const isFirstNameMatch = info1.firstName === info2.firstName || 
      info1.firstName.startsWith(info2.firstName) || 
      info2.firstName.startsWith(info1.firstName);
    
    if (!isFirstNameMatch) {
      return false;
    }
  }

  // 5. Token overlap for surname matching when first names match
  const tokens1 = info1.tokens;
  const tokens2 = info2.tokens;

  if (tokens1.length >= 2 && tokens2.length >= 2) {
    const set1 = new Set(tokens1);
    const set2 = new Set(tokens2);
    const commonTokens = tokens1.filter(t => set2.has(t));

    // Must share first name token + at least 1 surname token
    if (commonTokens.length >= 2 && (commonTokens.includes(info1.firstName) || commonTokens.includes(info2.firstName))) {
      if (commonTokens.length === Math.min(tokens1.length, tokens2.length)) {
        return true;
      }
      if (commonTokens.length >= tokens1.length - 1 || commonTokens.length >= tokens2.length - 1) {
        return true;
      }
    }
  }

  // 6. Match by alias if matching player's name or alias
  const alias1 = normalizeStr(p1.alias);
  const alias2 = normalizeStr(p2.alias);
  if (alias1 && alias2 && alias1 === alias2 && alias1.length >= 3) {
    return true;
  }
  if (alias1 && alias1.length >= 4 && (alias1 === norm2 || key1 === key2)) {
    return true;
  }
  if (alias2 && alias2.length >= 4 && (alias2 === norm1 || key1 === key2)) {
    return true;
  }

  return false;
}

export function isInvalidPlayerName(rawName?: string): boolean {
  if (!rawName) return true;
  const clean = rawName.trim().toLowerCase();
  if (clean.length < 2) return true;
  // Discard generic placeholder words
  if (/^(jugador|jugadora|jugador\/a|desconegut|sense nom|vacante|cap jugador|n\/a|null|undefined|---|\.|\?)$/i.test(clean)) return true;
  // Discard staff roles / board members
  if (/^(entrenador|delegat|delegat de camp|delegat de club|delegado|delegada|auxiliar|metge|médico|fisioterapeuta|preparador|cos tècnic|cuerpo técnico|encarregat|encargado|president|vicepresident|secretari|tresorer|vocal|arbitre|àrbitre)/i.test(clean)) return true;
  // Discard if starts with role indicator
  if (/^(entrenador:|delegat:|delegado:|auxiliar:|d:|e:|p:|a:)/i.test(clean)) return true;
  return false;
}

export function detectTechnicalStaffRole(rawName?: string, rawRole?: string): { isStaff: boolean; cleanName: string; role: string; roleCode: string } {
  if (!rawName) return { isStaff: false, cleanName: '', role: '', roleCode: '' };
  
  const roleText = (rawRole || '').trim();
  let nameText = rawName.trim();
  const roleLower = roleText.toLowerCase();
  const nameLower = nameText.toLowerCase();
  const combined = `${roleLower} ${nameLower}`.trim();

  // Recognize staff by keywords and official federative shortcodes on role string (not on player's full name)
  const isEntrenador = /entrenador|entrenadora|director|dt|mister|tecnico|tècnic/i.test(roleLower) || /^(est|1e|2e|e|tècnic)$/i.test(roleLower);
  const is2Entrenador = /2n\s*entrenador|segon\s*entrenador|segundo\s*entrenador/i.test(roleLower) || /^(2e)$/i.test(roleLower);
  const isDelegat = /delegat|delegada|delegado|encarregat|encargado/i.test(roleLower) || /^(d|ds|dcs|dc|del)$/i.test(roleLower);
  const isPrepFisic = /preparador|prep\.?\s*f[ií]sic/i.test(roleLower) || /^(pf)$/i.test(roleLower);
  const isFisio = /fisioterapeuta|fisio|metge|m[eé]dico|sanitari/i.test(roleLower) || /^(ft|m)$/i.test(roleLower);
  const isAuxiliar = /auxiliar|material|utillero/i.test(roleLower) || /^(aux|em)$/i.test(roleLower);
  const isStaffGeneric = /cos t[eè]cnic|cuerpo t[eé]cnico|oficial|staff|t[eè]cnic|t[eé]cnico/i.test(roleLower) || /^(ct|of)$/i.test(roleLower);

  const isStaff = isEntrenador || isDelegat || isPrepFisic || isFisio || isAuxiliar || isStaffGeneric || /^(entrenador:|delegat:|delegado:|auxiliar:|d:|e:|p:|a:)/i.test(nameText);

  if (!isStaff) {
    return { isStaff: false, cleanName: nameText, role: '', roleCode: '' };
  }

  let role = 'Cuerpo Técnico';
  let roleCode = 'CT';
  if (is2Entrenador) {
    role = '2º Entrenador';
    roleCode = '2E';
  } else if (isEntrenador) {
    role = 'Entrenador';
    roleCode = 'E';
  } else if (isDelegat) {
    role = 'Delegado';
    roleCode = 'D';
  } else if (isPrepFisic) {
    role = 'Preparador Físico';
    roleCode = 'PF';
  } else if (isFisio) {
    role = 'Fisioterapeuta / Médico';
    roleCode = 'FT';
  } else if (isAuxiliar) {
    role = 'Auxiliar / Material';
    roleCode = 'AUX';
  }

  // If roleText has a clear official acronym, prefer it
  if (/^(1e|est)$/i.test(roleLower)) roleCode = 'E';
  else if (/^2e$/i.test(roleLower)) roleCode = '2E';
  else if (/^(d|ds|dcs|dc|del)$/i.test(roleLower)) roleCode = 'D';
  else if (/^(aux|em)$/i.test(roleLower)) roleCode = 'AUX';
  else if (/^pf$/i.test(roleLower)) roleCode = 'PF';
  else if (/^(ft|fisio)$/i.test(roleLower)) roleCode = 'FT';
  else if (/^(m|me)$/i.test(roleLower)) roleCode = 'ME';

  let cleanName = nameText
    .replace(/^(entrenador|delegat|delegado|auxiliar|fisioterapeuta|preparador fisic|preparador físico|cos tècnic|cuerpo técnico|encarregat|encargado):\s*/i, '')
    .replace(/^(e:|d:|p:|a:)\s*/i, '')
    .replace(/^cargo:\s*/i, '')
    .trim();

  // Invert "SURNAME1 SURNAME2, FIRSTNAME" format to "Firstname Surname1 Surname2"
  if (cleanName.includes(',')) {
    const parts = cleanName.split(',');
    const sur = parts[0]?.trim() || '';
    const first = parts[1]?.trim() || '';
    if (first && sur) {
      cleanName = `${first} ${sur}`;
    }
  }

  if (/^(entrenador|delegat|delegado|auxiliar|fisioterapeuta|preparador|cos tècnic|cuerpo técnico|staff)$/i.test(cleanName) && roleText) {
    cleanName = roleText;
  }

  return { isStaff: true, cleanName, role, roleCode };
}

export function separatePlayersAndTechnicalStaff<T extends { name: string; position?: string; role?: string; [key: string]: any }>(
  items: T[]
): { players: T[]; technicalStaff: { id: string; name: string; role: string; roleCode?: string; license?: string }[] } {
  if (!Array.isArray(items) || items.length === 0) {
    return { players: [], technicalStaff: [] };
  }

  const cleanPlayers: T[] = [];
  const staffMap = new Map<string, { id: string; name: string; role: string; roleCode?: string; license?: string }>();

  items.forEach(item => {
    if (!item || !item.name) return;
    const { isStaff, cleanName, role, roleCode } = detectTechnicalStaffRole(item.name, item.position || item.role);
    if (isStaff) {
      if (cleanName && cleanName.length >= 2) {
        const staffKey = cleanName.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
        if (!staffMap.has(staffKey)) {
          staffMap.set(staffKey, {
            id: item.id || 'ts_' + Math.random().toString(36).substr(2, 8),
            name: formatPlayerDisplayName(cleanName),
            role: role || 'Cuerpo Técnico',
            roleCode: roleCode || 'CT',
            license: item.license || item.licencia || ''
          });
        }
      }
    } else {
      if (!isInvalidPlayerName(item.name)) {
        cleanPlayers.push({
          ...item,
          name: formatPlayerDisplayName(item.name)
        });
      }
    }
  });

  return {
    players: cleanPlayers,
    technicalStaff: Array.from(staffMap.values())
  };
}

/**
 * Deduplicates and unifies an array of raw players (from FCF live endpoints, actas, or rosters)
 * Consolidates duplicate names with different surname ordering, prioritizes valid non-zero dorsals,
 * and maintains unified match stats and GK/Captain roles.
 */
export function unifyAndDeduplicatePlayers<T extends {
  id?: string;
  name: string;
  number?: number;
  dorsal?: string;
  position?: string;
  isGoalkeeper?: boolean;
  isCaptain?: boolean;
  isStarter?: boolean;
  matchesPlayed?: number;
  goals?: number;
  assists?: number;
  yellowCards?: number;
  redCards?: number;
  [key: string]: any;
}>(players: T[]): (T & { id: string })[] {
  if (!Array.isArray(players) || players.length === 0) return [];

  const grouped = new Map<string, T[]>();
  const nameVariants = new Map<string, Set<string>>();
  const matchDorsalsMap = new Map<string, Set<number>>();

  players.forEach(p => {
    if (!p || !p.name) return;
    if (isInvalidPlayerName(p.name)) return;
    // Try to use a more specific key if possible, or fallback
    let key = p.idFcf ? `idfcf_${p.idFcf}` : generatePlayerDeduplicationKey(p.name);
    
    // Do NOT split players by dorsal when name and surname match, since players change dorsal
    // Only in rare edge cases where there is no FCF ID and only 1 ultra-short word (length <= 2), consider disambiguating
    const tokens = key.split('_').filter(Boolean);
    if (!p.idFcf && tokens.length <= 1 && key.length <= 2) {
      const dorsal = p.number && p.number > 0 ? p.number : (p.dorsal && parseInt(p.dorsal) > 0 ? parseInt(p.dorsal) : undefined);
      if (dorsal !== undefined) {
        key = `${key}_d${dorsal}`;
      }
    }
    
    if (!key) return;
    if (!grouped.has(key)) {
      grouped.set(key, []);
      nameVariants.set(key, new Set());
      matchDorsalsMap.set(key, new Set());
    }
    grouped.get(key)!.push(p);
    nameVariants.get(key)!.add(p.name.trim());

    // Record non-zero dorsal if present
    const parsedDorsal = p.number && p.number > 0 ? p.number : (p.dorsal && parseInt(p.dorsal) > 0 ? parseInt(p.dorsal) : undefined);
    if (parsedDorsal !== undefined) {
      matchDorsalsMap.get(key)!.add(parsedDorsal);
    }
  });

  const result: (T & { id: string })[] = [];

  grouped.forEach((candidates, key) => {
    const rawNames = Array.from(nameVariants.get(key) || []);
    
    // Choose the best formatted display name (prefer accented title case over plain caps)
    let bestDisplayName = formatPlayerDisplayName(candidates[0].name);
    // If any candidate has accents, prefer its formatted name
    const accentedCandidate = rawNames.find(n => /[áéíóúÁÉÍÓÚàèòÀÈÒñÑçÇ]/.test(n));
    if (accentedCandidate) {
      bestDisplayName = formatPlayerDisplayName(accentedCandidate);
    }

    // Find best non-zero dorsal across all matches
    let bestNumber: number | undefined;
    for (const c of candidates) {
      const best = resolveBestDorsal(bestNumber, c.number ?? c.dorsal);
      if (best.number !== undefined) {
        bestNumber = best.number;
      }
    }

    // Determine position & roles
    const isGK = candidates.some(c => c.isGoalkeeper || c.position === 'GK' || (c as any).portero === 1 || (c as any).portero === '1');
    const isCap = candidates.some(c => c.isCaptain || (c as any).capitan === 1 || (c as any).capitan === '1');
    const isStart = candidates.some(c => c.isStarter || (c as any).titular === 1 || (c as any).titular === '1');

    // Aggregate match appearances and stats
    const totalMatches = candidates.reduce((acc, c) => acc + (c.matchesPlayed || 0), 0);
    const totalGoals = candidates.reduce((acc, c) => acc + (c.goals || 0), 0);
    const totalAssists = candidates.reduce((acc, c) => acc + (c.assists || 0), 0);
    const totalYellow = candidates.reduce((acc, c) => acc + (c.yellowCards || 0), 0);
    const totalRed = candidates.reduce((acc, c) => acc + (c.redCards || 0), 0);

    // Find best FCF ID across all candidates
    let bestIdFcf: string | undefined;
    for (const c of candidates) {
      const fcfId = c.idFcf || (c as any).idjugador || (c as any).codigo_jugador || (c as any).id_jugador || (c as any).jugador_id || (c as any).player_id || (c as any).idlicencia || (c as any).cod_licencia || (c as any).persona_id || (c as any).id_persona || (c as any).codigo_persona || (c as any).fcf_id || c.id;
      if (fcfId && /^\d{4,20}$/.test(String(fcfId).trim())) {
        bestIdFcf = String(fcfId).trim();
        break;
      }
    }
    if (!bestIdFcf) {
      const cleanTokens = (bestDisplayName || 'jugador')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9\s]/g, ' ')
        .split(/\s+/)
        .filter(Boolean)
        .sort()
        .join('_');
      let hash = 0;
      for (let i = 0; i < cleanTokens.length; i++) {
        hash = ((hash << 5) - hash) + cleanTokens.charCodeAt(i);
        hash |= 0;
      }
      bestIdFcf = String(100000 + Math.abs(hash % 900000));
    }

    const base = candidates[0];
    const unified: T & { id: string } = {
      ...base,
      id: (base.id && /^\d{4,20}$/.test(String(base.id).trim())) ? String(base.id).trim() : bestIdFcf,
      idFcf: bestIdFcf,
      name: bestDisplayName,
      number: bestNumber,
      dorsal: bestNumber !== undefined ? String(bestNumber) : '',
      position: normalizePlayerPosition(base.position, isGK),
      isGoalkeeper: isGK,
      isCaptain: isCap,
      isStarter: isStart,
      matchesPlayed: totalMatches > 0 ? totalMatches : (base.matchesPlayed || 0),
      goals: totalGoals,
      assists: totalAssists,
      yellowCards: totalYellow,
      redCards: totalRed,
      rawNames: rawNames.length > 1 ? rawNames : undefined,
      dorsalsList: Array.from(matchDorsalsMap.get(key) || [])
    };

    result.push(unified);
  });

  // Sort players by dorsal number (1..99 first), then goalkeepers, then name
  return result.sort((a, b) => {
    const numA = a.number && a.number > 0 ? a.number : 999;
    const numB = b.number && b.number > 0 ? b.number : 999;
    if (numA !== numB) return numA - numB;
    if (a.isGoalkeeper && !b.isGoalkeeper) return -1;
    if (!a.isGoalkeeper && b.isGoalkeeper) return 1;
    return a.name.localeCompare(b.name);
  });
}

/**
 * Canonical sports categories and their age progression properties
 */
export const CANONICAL_CATEGORIES = [
  'Escoleta',
  'Prebenjamí',
  'Benjamí',
  'Aleví',
  'Infantil',
  'Cadet',
  'Juvenil',
  'Sènior',
  'Sènior Femení',
  'Veterans'
] as const;

/**
 * Standard progression order for youth categories
 * Max seasons in each category:
 * - Escoleta: 2 seasons
 * - Prebenjamí: 2 seasons (U7, U8)
 * - Benjamí: 2 seasons (U9, U10)
 * - Aleví: 2 seasons (U11, U12)
 * - Infantil: 2 seasons (U13, U14)
 * - Cadet: 2 seasons (U15, U16)
 * - Juvenil: 3 seasons (U17, U18, U19)
 * - Sènior / Sènior Femení: Unlimited (No age limit)
 * - Veterans: Unlimited (30+)
 */
export const YOUTH_CATEGORY_PROGRESSION: { category: string; maxSeasons: number; nextCategory: string }[] = [
  { category: 'Escoleta', maxSeasons: 2, nextCategory: 'Prebenjamí' },
  { category: 'Prebenjamí', maxSeasons: 2, nextCategory: 'Benjamí' },
  { category: 'Benjamí', maxSeasons: 2, nextCategory: 'Aleví' },
  { category: 'Aleví', maxSeasons: 2, nextCategory: 'Infantil' },
  { category: 'Infantil', maxSeasons: 2, nextCategory: 'Cadet' },
  { category: 'Cadet', maxSeasons: 2, nextCategory: 'Juvenil' },
  { category: 'Juvenil', maxSeasons: 3, nextCategory: 'Sènior' },
  { category: 'Sènior', maxSeasons: Infinity, nextCategory: 'Sènior' },
  { category: 'Sènior Femení', maxSeasons: Infinity, nextCategory: 'Sènior Femení' },
  { category: 'Veterans', maxSeasons: Infinity, nextCategory: 'Veterans' }
];

export interface TerritorialDivisionInfo {
  territory: string;
  code: string;
  fullLabel: string;
  isAutonomic: boolean;
}

/**
 * Extracts the territorial division/delegation (e.g. Girona / Gir., Barcelona / BCN, Lleida / Lle., Tarragona / Tar., Maresme, Osona, Vallès, etc.)
 * from FCF category, team, division, group or club info.
 */
export function extractTerritorialDivision(
  input: {
    categoria_nombre?: string;
    division_nombre?: string;
    nombre_equipo?: string;
    realGroups?: any[];
    matches?: any[];
    delegacion?: string;
    provincia?: string;
  },
  clubInfo?: any
): TerritorialDivisionInfo {
  const catStr = (input.categoria_nombre || '').toUpperCase();
  const divStr = (input.division_nombre || '').toUpperCase();
  const teamStr = (input.nombre_equipo || '').toUpperCase();
  const delStr = (input.delegacion || '').toUpperCase();
  const provStr = (input.provincia || '').toUpperCase();
  const clubDel = (clubInfo?.DELEGACION || clubInfo?.PROVINCIA || delStr || provStr || '').toUpperCase();

  const groupTexts = (input.realGroups || []).map(rg => `${rg.groupName || ''} ${rg.compName || ''}`).join(' ').toUpperCase();
  const matchTexts = (input.matches || []).map(m => `${m.competition || ''} ${m.group || ''}`).join(' ').toUpperCase();

  const fullText = `${catStr} ${divStr} ${teamStr} ${delStr} ${provStr} ${groupTexts} ${matchTexts}`.trim();

  // 1. Autonomic / Honor / National Level
  const isAutonomic = Boolean(
    /preferent\s+catalana|divisi[oó]\s+d['\s]honor|lliga\s+nacional|nacional\s+futsal|1a\s+divisi[oó]\s+catalana/i.test(fullText) &&
    !/girona|barcelona|lleida|tarragona|bcn|gir\.|lle\.|tar\./i.test(groupTexts)
  );

  if (isAutonomic) {
    return { territory: 'Catalunya', code: 'CAT', fullLabel: 'Catalunya (Autonòmica)', isAutonomic: true };
  }

  // 2. Girona
  if (/\b(GIR|GIRONA|GIRONÈS|GIRONI|GIIRONA|RIPOLL|OLOT|FIGUERES|BLANES|SALT|PALAFRUGELL|LLORET|BANYOLES|CAMPRODON|BESALU|PALAMOS|ROSES|CALONGE|CASSA)\b/i.test(fullText) || clubDel.includes('GIRONA')) {
    return { territory: 'Girona', code: 'Gir.', fullLabel: 'Girona (Gir.)', isAutonomic: false };
  }

  // 3. Barcelona
  if (/\b(BCN|BARCELONA|BARCELONÈS|BARCELONES|BADALONA|HOSPITALET|SANTA COLOMA|SANT ADRIA)\b/i.test(fullText) || clubDel.includes('BARCELONA')) {
    return { territory: 'Barcelona', code: 'BCN', fullLabel: 'Barcelona (BCN)', isAutonomic: false };
  }

  // 4. Lleida
  if (/\b(LLE|LLEIDA|PONENT|BALAGUER|TARREGA|MOLLERUSSA|LA SEU|TREMP|ALCARRAS|SOLSONA)\b/i.test(fullText) || clubDel.includes('LLEIDA')) {
    return { territory: 'Lleida', code: 'Lle.', fullLabel: 'Lleida (Lle.)', isAutonomic: false };
  }

  // 5. Tarragona
  if (/\b(TAR|TARRAGONA|TARRAGONÈS|EBRE|REUS|SALOU|CAMBRILS|VALLS|TORTOSA|AMPOSTA|CALAFELL|VENDRELL)\b/i.test(fullText) || clubDel.includes('TARRAGONA')) {
    return { territory: 'Tarragona', code: 'Tar.', fullLabel: 'Tarragona (Tar.)', isAutonomic: false };
  }

  // 6. Maresme
  if (/\b(MAR|MARESME|MATARO|PREMIA|VILASSAR|PINEDA|MALGRAT|ARENYS|MASNOU|ARGENTONA|CALELLA)\b/i.test(fullText) || clubDel.includes('MARESME')) {
    return { territory: 'Maresme', code: 'Mar.', fullLabel: 'Maresme (Mar.)', isAutonomic: false };
  }

  // 7. Osona
  if (/\b(OSO|OSONA|VIC|MANLLEU|TONA|CENTELLES|TARADELL|RODA DE TER)\b/i.test(fullText) || clubDel.includes('OSONA')) {
    return { territory: 'Osona', code: 'Oso.', fullLabel: 'Osona (Oso.)', isAutonomic: false };
  }

  // 8. Vallès
  if (/\b(VAL|VALLÈS|VALLES|SABADELL|TERRASSA|RUBI|GRANOLLERS|MOLLET|SANT CUGAT|CASTELLAR|PARETS|CALDES)\b/i.test(fullText) || clubDel.includes('VALLÈS') || clubDel.includes('VALLES')) {
    return { territory: 'Vallès', code: 'Val.', fullLabel: 'Vallès (Val.)', isAutonomic: false };
  }

  // 9. Baix Llobregat
  if (/\b(BAIX|BAIX LLOBREGAT|SANT FELIU|CORNELLA|SANT BOI|GAVA|VILADECANS|MARTORELL|MOLINS|ESPLUGUES|EL PRAT|OLESA|ABRERA)\b/i.test(fullText) || clubDel.includes('BAIX')) {
    return { territory: 'Baix Llobregat', code: 'Baix', fullLabel: 'Baix Llobregat', isAutonomic: false };
  }

  // 10. Penedès-Garraf
  if (/\b(PENEDÈS|PENEDES|GARRAF|VILAFRANCA|SITGES|VILANOVA)\b/i.test(fullText) || clubDel.includes('PENEDÈS') || clubDel.includes('GARRAF')) {
    return { territory: 'Penedès-Garraf', code: 'Pen.', fullLabel: 'Penedès-Garraf', isAutonomic: false };
  }

  // 11. Bages-Berguedà
  if (/\b(BAGES|MOIANÈS|MOIANES|BERGUEDÀ|BERGUEDA|MANRESA|BERGA|NAVAS|SALLENT|MOIA)\b/i.test(fullText) || clubDel.includes('BAGES')) {
    return { territory: 'Bages-Berguedà', code: 'Bag.', fullLabel: 'Bages-Berguedà', isAutonomic: false };
  }

  if (clubInfo?.PROVINCIA) {
    const prov = clubInfo.PROVINCIA.trim();
    const code = prov.slice(0, 3).toUpperCase();
    return { territory: prov, code, fullLabel: `${prov} (${code})`, isAutonomic: false };
  }

  return { territory: 'Girona', code: 'Gir.', fullLabel: 'Girona (Gir.)', isAutonomic: false };
}

/**
 * Resolves a competition's true territorial division (physical geographic region)
 * and distinct tournament stage (e.g. Fase Prèvia, Lliga Regular).
 * 
 * Territorial division represents the physical zone/region where matches are played
 * (e.g. Girona (Gir.), Barcelona (BCN), Lleida, Tarragona, Maresme, Vallès, Catalunya).
 * It can NEVER be "Fase Prèvia" or a tournament phase.
 * 
 * The competition title can be used to certify/confirm that it matches the physical territory,
 * but stage words ("Fase Prèvia", "Infantil", "Futbol Sala") are NOT included in the territorial division.
 */
export function resolveCompetitionTerritoryAndStage(input: {
  compName?: string;
  rawDivision?: string;
  category?: string;
  groupName?: string;
  realGroups?: any[];
  matches?: any[];
  delegation?: string;
}): {
  territorialDivision: string;
  stage?: string;
} {
  const combined = `${input.compName || ''} ${input.rawDivision || ''} ${input.groupName || ''}`;

  // 1. Extract stage
  let stage: string | undefined = undefined;
  if (/fase\s+pr[eè]via/i.test(combined)) {
    stage = 'Fase Prèvia';
  } else if (/fase\s+classificat[oò]ria/i.test(combined)) {
    stage = 'Fase Classificatòria';
  } else if (/lliga\s+regular/i.test(combined)) {
    stage = 'Lliga Regular';
  } else if (/copa/i.test(combined)) {
    stage = 'Copa';
  } else if (/play[\s-]?off/i.test(combined)) {
    stage = 'Play-off';
  }

  // 2. Extract territorial division (strictly physical zone/region)
  const isInputAlreadyTerritory = input.rawDivision &&
    !/fase|pr[eè]via|classificat|cadet|infantil|juvenil|sènior|senior|aleví|benjamí|escoleta|divisi[oó]\s+territorial/i.test(input.rawDivision) &&
    /girona|gir\.|barcelona|bcn|lleida|lle\.|tarragona|tar\.|maresme|mar\.|osona|oso\.|vall[eè]s|val\.|baix|pened[eè]s|bages|catalunya/i.test(input.rawDivision);

  if (isInputAlreadyTerritory && input.rawDivision) {
    return { territorialDivision: input.rawDivision.trim(), stage };
  }

  // Check directory by groupName / grupId if delegation not explicitly passed
  let resolvedDelegation = input.delegation;
  if (!resolvedDelegation && input.groupName) {
    const dirMatch = ALL_FCF_COMPETITIONS_DIRECTORY.find(d => String(d.grupId) === String(input.groupName));
    if (dirMatch?.delegation) {
      resolvedDelegation = dirMatch.delegation;
    }
  }

  const terrInfo = extractTerritorialDivision({
    categoria_nombre: input.category,
    division_nombre: isInputAlreadyTerritory ? input.rawDivision : undefined,
    nombre_equipo: input.compName,
    realGroups: input.realGroups,
    matches: input.matches,
    delegacion: resolvedDelegation
  });

  const territorialDivision = (terrInfo.fullLabel && terrInfo.fullLabel !== 'Divisió Territorial') 
    ? terrInfo.fullLabel 
    : (resolvedDelegation ? `${resolvedDelegation} (${resolvedDelegation.slice(0, 3)}.)` : 'Girona (Gir.)');

  return { territorialDivision, stage };
}

/**
 * Normalizes any category string, league name, division, or competition name into a canonical Catalan category name.
 * Prevents setting division levels ("Divisió Territorial", "Preferent Catalana", "Segona Divisió") as the age category,
 * and correctly tags women's senior teams as "Sènior Femení" (not just "Femení").
 */
export function normalizeCategoryName(rawCategory?: string, rawTeamName?: string, rawDivision?: string): string {
  const stripAccents = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const cat = stripAccents(rawCategory || '');
  const team = stripAccents(rawTeamName || '');
  const div = stripAccents(rawDivision || '');
  const isFem = /femeni|femenin|dona|dones|chicas|femenina/i.test(`${cat} ${team} ${div}`);

  // Helper to check category
  const checkCat = (c: string) => cat.includes(c) || div.includes(c);
  const checkTeam = (c: string) => team.includes(c);

  if (checkCat('escoleta') || checkCat('debutant') || checkCat('menudet') || checkCat('minis')) return 'Escoleta';
  if (checkCat('prebenjam')) return 'Prebenjamí';
  if (checkCat('benjam')) return isFem ? 'Benjamí Femení' : 'Benjamí';
  if (checkCat('alevi')) return isFem ? 'Aleví Femení' : 'Aleví';
  if (checkCat('infantil')) return isFem ? 'Infantil Femení' : 'Infantil';
  if (checkCat('cadet')) return isFem ? 'Cadet Femení' : 'Cadet';
  if (checkCat('juvenil')) return isFem ? 'Juvenil Femení' : 'Juvenil';
  if (checkCat('veteran')) return 'Veterans';

  // If not found in category, try team name
  if (checkTeam('escoleta') || checkTeam('debutant')) return 'Escoleta';
  if (checkTeam('prebenjam')) return 'Prebenjamí';
  if (checkTeam('benjam')) return isFem ? 'Benjamí Femení' : 'Benjamí';
  if (checkTeam('alevi')) return isFem ? 'Aleví Femení' : 'Aleví';
  if (checkTeam('infantil')) return isFem ? 'Infantil Femení' : 'Infantil';
  if (checkTeam('cadet')) return isFem ? 'Cadet Femení' : 'Cadet';
  if (checkTeam('juvenil')) return isFem ? 'Juvenil Femení' : 'Juvenil';
  if (checkTeam('veteran')) return 'Veterans';

  // Senior / Territorial / Preferent / Division leagues
  if (isFem) return 'Sènior Femení';
  return 'Sènior';
}

/**
 * Extracts competitive division tier (e.g. "Preferent Catalana", "1a Divisió", "2a Divisió", "3a Divisió", "Divisió d'Honor", "Lliga Regular")
 * from FCF competition name, category string, division string or group name.
 * NOTE: Tournament phases ("Fase Prèvia", "Fase Classificatòria") are NOT divisions and must not be returned as such.
 */
export function extractCompetitiveDivision(rawCategoryOrComp?: string, rawDivision?: string): string {
  const combined = `${rawDivision || ''} ${rawCategoryOrComp || ''}`.trim();
  if (!combined) return '';

  if (/divisi[oó]\s+d['\s]honor/i.test(combined)) return "Divisió d'Honor";
  if (/preferent/i.test(combined)) return 'Preferent Catalana';
  if (/lliga\s+nacional|nacional\s+futsal/i.test(combined)) return 'Lliga Nacional';
  if (/primer[a]?\s+divisi[oó]|1[aª]?\s+divisi[oó]|1a\s+div\b/i.test(combined)) return '1a Divisió';
  if (/primer[a]?\s+catalana|1[aª]?\s+catalana/i.test(combined)) return '1a Catalana';
  if (/segon[a]?\s+divisi[oó]|2[aª]?\s+divisi[oó]|2a\s+div\b/i.test(combined)) return '2a Divisió';
  if (/segon[a]?\s+catalana|2[aª]?\s+catalana/i.test(combined)) return '2a Catalana';
  if (/tercer[a]?\s+divisi[oó]|3[aª]?\s+divisi[oó]|3a\s+div\b/i.test(combined)) return '3a Divisió';
  if (/tercer[a]?\s+catalana|3[aª]?\s+catalana/i.test(combined)) return '3a Catalana';
  if (/quart[a]?\s+divisi[oó]|4[aª]?\s+divisi[oó]|4a\s+div\b/i.test(combined)) return '4a Divisió';
  if (/copa\s+catalunya/i.test(combined)) return 'Copa Catalunya';
  if (/copa/i.test(combined)) return 'Copa';

  // If rawDivision is already a clean division name
  if (rawDivision && rawDivision.trim() && !/fase|pr[eè]via|classificat|girona\s*\(gir\.\)|barcelona\s*\(bcn\)|divisi[oó]\s+territorial|cadet|infantil|juvenil|sènior|senior|alev[ií]|benjam[ií]|prebenjam[ií]|escoleta/i.test(rawDivision)) {
    return rawDivision.trim();
  }

  if (/benjam|alev[ií]|escoleta/i.test(combined)) return 'Lliga Regular';

  return '1a Divisió';
}

/**
 * Returns normalized category as-is without forcing artificial age graduation
 */
export function calculateAgeCategoryProgression(
  sourceCategory: string,
  sourceSeason?: string,
  targetSeason?: string
): {
  projectedCategory: string;
  sourceCategoryNormalized: string;
  yearsElapsed: number;
  isGraduated: boolean;
  isExceededInOldCategory: boolean;
  explanation: string;
} {
  const normSource = normalizeCategoryName(sourceCategory);
  
  const parseStartYear = (seasonStr?: string): number => {
    if (!seasonStr) return 2025;
    const match = seasonStr.match(/^(\d{4})/);
    return match ? parseInt(match[1], 10) : 2025;
  };

  const srcYear = parseStartYear(sourceSeason);
  const tgtYear = parseStartYear(targetSeason);
  const yearsElapsed = Math.max(0, tgtYear - srcYear);

  return {
    projectedCategory: normSource,
    sourceCategoryNormalized: normSource,
    yearsElapsed,
    isGraduated: false,
    isExceededInOldCategory: false,
    explanation: `${normSource} (${sourceSeason || 'Temporada anterior'})`
  };
}

/**
 * Extracts category and squad letter from team name and explicit category
 */
export function extractCategoryAndLetter(name?: string, explicitCategory?: string): { category: string; letter: string } {
  // Letter
  let letter = 'A';
  const letterMatch = (name || '').match(/["'\s]([A-H])["']?$/i) || (name || '').match(/\b([A-H])\b$/i);
  if (letterMatch) {
    letter = letterMatch[1].toUpperCase();
  }

  // Normalized category (prevents "Divisió Territorial", sets proper Sènior/Sènior Femení, etc.)
  const category = normalizeCategoryName(explicitCategory, name);

  return { category, letter };
}

/**
 * Generates a deduplication key for a team based on FCF Club ID + Team ID (or codequipo),
 * or FCF Club ID + category + squad letter, or normalized name + category + letter + isRival.
 */
export function getTeamDeduplicationKey(team: Team): string {
  const clubId = (team.fcfClubId || team.fcfClubCode || (team as any).clubId || '').trim();
  const teamId = (team.fcfTeamId || (team as any).codequipo || '').trim();
  const { category, letter } = extractCategoryAndLetter(team.name, team.category);
  const normCat = normalizeStr(category);
  const isRival = team.isRival ? 'RIVAL' : 'OUR';
  const season = (team.season || '2026-2027').trim();

  // CRITICAL: Prioritize Team ID / codequipo first, scoped strictly by season
  if (teamId && !/name_comp|friendly|match/i.test(teamId)) {
    return `TEAMID_STRICT_${teamId}_${season}`;
  }

  // If FCF club ID exists, teams belonging to that club with same category + squad letter in same season are unified
  if (clubId) {
    return `CLUB_${clubId}_${normCat}_${letter}_${isRival}_${season}`;
  }

  // Fallback: match by normalized name + category + squad letter + rival flag + season
  const normName = normalizeStr(team.name);
  return `NAME_${normName}_${normCat}_${letter}_${isRival}_${season}`;
}

/**
 * Deduplicates and unifies teams array, consolidating aliases and remapping all references.
 */
export function unifyAndDeduplicateTeams(
  teams: Team[],
  players: Player[] = [],
  matches: Match[] = [],
  formations: Formation[] = [],
  competitions: Competition[] = []
): DeduplicationResult {
  if (!Array.isArray(teams) || teams.length === 0) {
    return {
      unifiedTeams: teams || [],
      updatedPlayers: players || [],
      updatedMatches: matches || [],
      updatedFormations: formations || [],
      updatedCompetitions: competitions || [],
      mergedCount: 0,
    };
  }

  const idRemap = new Map<string, string>(); // oldTeamId -> canonicalTeamId
  const groups = new Map<string, Team[]>();

  teams.forEach(team => {
    const key = getTeamDeduplicationKey(team);
    if (!groups.has(key)) {
      groups.set(key, []);
    }
    groups.get(key)!.push(team);
  });

  const unifiedTeams: Team[] = [];
  let mergedCount = 0;

  groups.forEach((groupTeams) => {
    if (groupTeams.length === 1) {
      const single = { ...groupTeams[0] };
      // Ensure aliases array exists
      if (!single.aliases || single.aliases.length === 0) {
        single.aliases = [single.name];
      } else if (!single.aliases.includes(single.name)) {
        single.aliases = [single.name, ...single.aliases];
      }
      unifiedTeams.push(single);
      return;
    }

    // Merge group of duplicate teams into one canonical team
    mergedCount += groupTeams.length - 1;

    // Pick the most complete team as base (prefer non-rival, with logoUrl, venue, etc.)
    const sortedCandidates = [...groupTeams].sort((a, b) => {
      // Prioritize our club over rival
      if (!a.isRival && b.isRival) return -1;
      if (a.isRival && !b.isRival) return 1;
      // Prioritize having logoUrl
      if (a.logoUrl && !b.logoUrl) return -1;
      if (!a.logoUrl && b.logoUrl) return 1;
      // Prioritize having coordinates or venue
      const scoreA = (a.venue ? 2 : 0) + (a.coordinates ? 2 : 0) + (a.fcfClubId ? 2 : 0);
      const scoreB = (b.venue ? 2 : 0) + (b.coordinates ? 2 : 0) + (b.fcfClubId ? 2 : 0);
      return scoreB - scoreA;
    });

    const canonical = { ...sortedCandidates[0] };
    const canonicalId = canonical.id;

    // Collect all unique names across duplicates as aliases
    const allNames = new Set<string>();
    if (canonical.name) allNames.add(canonical.name.trim());
    if (canonical.alias) allNames.add(canonical.alias.trim());
    (canonical.aliases || []).forEach(a => a && allNames.add(a.trim()));

    groupTeams.forEach(t => {
      idRemap.set(t.id, canonicalId);
      if (t.name) allNames.add(t.name.trim());
      if (t.alias) allNames.add(t.alias.trim());
      (t.aliases || []).forEach(a => a && allNames.add(a.trim()));

      // Merge technical team
      if (t.technicalTeam && t.technicalTeam.length > 0) {
        canonical.technicalTeam = canonical.technicalTeam || [];
        t.technicalTeam.forEach(tt => {
          if (!canonical.technicalTeam!.some(existing => existing.id === tt.id || existing.name === tt.name)) {
            canonical.technicalTeam!.push(tt);
          }
        });
      }

      // Merge metadata if canonical lacks it
      if (!canonical.logoUrl && t.logoUrl) canonical.logoUrl = t.logoUrl;
      if (!canonical.venue && t.venue) canonical.venue = t.venue;
      if (!canonical.streetAddress && t.streetAddress) canonical.streetAddress = t.streetAddress;
      if (!canonical.city && t.city) canonical.city = t.city;
      if (!canonical.postalCode && t.postalCode) canonical.postalCode = t.postalCode;
      if (!canonical.province && t.province) canonical.province = t.province;
      if (!canonical.coordinates && t.coordinates) canonical.coordinates = t.coordinates;
      if (!canonical.latitude && t.latitude) canonical.latitude = t.latitude;
      if (!canonical.longitude && t.longitude) canonical.longitude = t.longitude;
      if (!canonical.googleMapsUrl && t.googleMapsUrl) canonical.googleMapsUrl = t.googleMapsUrl;
      if (!canonical.fcfClubId && t.fcfClubId) canonical.fcfClubId = t.fcfClubId;
      if (!canonical.fcfClubCode && t.fcfClubCode) canonical.fcfClubCode = t.fcfClubCode;
      if (!canonical.fcfTeamId && t.fcfTeamId) canonical.fcfTeamId = t.fcfTeamId;
      if (!canonical.codequipo && (t as any).codequipo) (canonical as any).codequipo = (t as any).codequipo;
      if (!canonical.category && t.category) canonical.category = t.category;
      if (!canonical.division && t.division) canonical.division = t.division;
    });

    // Ensure shield URL fallback
    if (!canonical.logoUrl) {
      canonical.logoUrl = formatFcfShieldUrl(canonical.name) || '';
    }

    canonical.aliases = Array.from(allNames).filter(Boolean);
    unifiedTeams.push(canonical);
  });

  // Remap Players and deduplicate players STRICTLY within the same teamId
  // (never collapse the same player playing in different teams or different seasons!)
  const updatedPlayersRaw = (players || []).map(p => {
    if (p.teamId && idRemap.has(p.teamId)) {
      return { ...p, teamId: idRemap.get(p.teamId)! };
    }
    return p;
  });
  const playersByTeam = new Map<string, Player[]>();
  updatedPlayersRaw.forEach(p => {
    const key = p.teamId || '__no_team__';
    if (!playersByTeam.has(key)) playersByTeam.set(key, []);
    playersByTeam.get(key)!.push(p);
  });
  const updatedPlayers: Player[] = [];
  playersByTeam.forEach((teamPlayersList) => {
    const deduped = unifyAndDeduplicatePlayers(teamPlayersList).map(dp => {
      // Preserve existing persisted app ID when available so match/event references stay intact
      const orig = teamPlayersList.find(tp => tp.id && ((dp.idFcf && tp.idFcf === dp.idFcf) || generatePlayerDeduplicationKey(tp.name) === generatePlayerDeduplicationKey(dp.name)));
      return orig ? { ...dp, id: orig.id, stats: orig.stats || dp.stats } : dp;
    });
    updatedPlayers.push(...deduped);
  });

  // Remap Matches
  const updatedMatches = (matches || []).map(m => {
    let changed = false;
    let newTeamAId = m.teamAId;
    let newTeamBId = m.teamBId;

    if (m.teamAId && idRemap.has(m.teamAId)) {
      newTeamAId = idRemap.get(m.teamAId)!;
      changed = true;
    }
    if (m.teamBId && idRemap.has(m.teamBId)) {
      newTeamBId = idRemap.get(m.teamBId)!;
      changed = true;
    }

    const updatedEvents = (m.events || []).map(e => {
      if (e.teamId && idRemap.has(e.teamId)) {
        changed = true;
        return { ...e, teamId: idRemap.get(e.teamId)! };
      }
      return e;
    });

    if (changed) {
      return {
        ...m,
        teamAId: newTeamAId,
        teamBId: newTeamBId,
        events: updatedEvents,
      };
    }
    return m;
  });

  // Remap Formations
  const updatedFormations = (formations || []).map(f => {
    if (f.teamId && idRemap.has(f.teamId)) {
      return { ...f, teamId: idRemap.get(f.teamId)! };
    }
    return f;
  });

  // Remap Competitions
  const updatedCompetitions = (competitions || []).map(c => {
    if (c.teamId && idRemap.has(c.teamId)) {
      return { ...c, teamId: idRemap.get(c.teamId)! };
    }
    return c;
  });

  return {
    unifiedTeams,
    updatedPlayers,
    updatedMatches,
    updatedFormations,
    updatedCompetitions,
    mergedCount,
  };
}

export interface TechnicalMemberLike {
  id?: string;
  name?: string;
  nombre?: string;
  role?: string;
  cargo?: string;
  carrec?: string;
  tipo_nombre?: string;
  photoUrl?: string;
  [key: string]: any;
}

export function isSameTechnicalMemberName(nameA?: string, nameB?: string): boolean {
  const a = (nameA || '').trim();
  const b = (nameB || '').trim();
  if (!a || !b) return false;
  if (a.toLowerCase() === b.toLowerCase()) return true;
  const keyA = generatePlayerDeduplicationKey(a);
  const keyB = generatePlayerDeduplicationKey(b);
  if (keyA && keyB && keyA === keyB) return true;
  return arePlayersMatchingByNameAndSurname({ name: a }, { name: b });
}

export function mergeTechnicalStaffPreservingPhotos<T extends { id: string; name: string; role: string; photoUrl?: string }>(
  existingStaff: T[] = [],
  incomingStaff: TechnicalMemberLike[] = [],
  options?: {
    replaceMissing?: boolean;
    fallbackStaffPool?: TechnicalMemberLike[];
  }
): T[] {
  const cleanExisting = Array.isArray(existingStaff) ? existingStaff.filter(m => m && (m.name || '').trim()) : [];
  const normalizedIncoming = (Array.isArray(incomingStaff) ? incomingStaff : [])
    .map(s => ({
      id: String(s?.id || '').trim(),
      name: String(s?.name || s?.nombre || '').trim(),
      role: String(s?.role || s?.cargo || s?.carrec || s?.tipo_nombre || 'Cuerpo Técnico').trim(),
      photoUrl: String(s?.photoUrl || '').trim()
    }))
    .filter(s => Boolean(s.name));

  const findPhotoInPool = (name: string, id?: string): string => {
    const pool = options?.fallbackStaffPool || [];
    for (const candidate of pool) {
      const cPhoto = String(candidate?.photoUrl || '').trim();
      if (!cPhoto) continue;
      const cName = String(candidate?.name || candidate?.nombre || '').trim();
      if ((id && candidate?.id && String(candidate.id) === id) || isSameTechnicalMemberName(name, cName)) {
        return cPhoto;
      }
    }
    return '';
  };

  const findMatchInList = <U extends { id?: string; name?: string }>(list: U[], name: string, id?: string): U | undefined =>
    list.find(item =>
      (id && item.id && String(item.id) === id) ||
      isSameTechnicalMemberName(item.name, name)
    );

  if (normalizedIncoming.length === 0) {
    return cleanExisting.map(ex => ({
      ...ex,
      photoUrl: ex.photoUrl || findPhotoInPool(ex.name, ex.id) || ''
    }));
  }

  if (options?.replaceMissing) {
    const result: T[] = [];
    for (const inc of normalizedIncoming) {
      if (result.some(r => isSameTechnicalMemberName(r.name, inc.name))) continue;
      const matchedEx = findMatchInList(cleanExisting, inc.name, inc.id);
      const resolvedPhoto = inc.photoUrl || matchedEx?.photoUrl || findPhotoInPool(inc.name, matchedEx?.id || inc.id) || '';
      const resolvedRole = (inc.role && inc.role !== 'Cuerpo Técnico')
        ? inc.role
        : (matchedEx?.role || inc.role || 'Cuerpo Técnico');
      result.push({
        ...(matchedEx || {}),
        id: matchedEx?.id || inc.id || ('staff_' + Math.random().toString(36).substr(2, 9)),
        name: inc.name,
        role: resolvedRole,
        photoUrl: resolvedPhoto
      } as T);
    }
    return result;
  }

  const merged: T[] = cleanExisting.map(ex => {
    const matchedInc = findMatchInList(normalizedIncoming, ex.name, ex.id);
    const resolvedPhoto = ex.photoUrl || matchedInc?.photoUrl || findPhotoInPool(ex.name, ex.id) || '';
    const resolvedRole = (ex.role && ex.role !== 'Cuerpo Técnico')
      ? ex.role
      : (matchedInc?.role || ex.role || 'Cuerpo Técnico');
    return {
      ...ex,
      role: resolvedRole,
      photoUrl: resolvedPhoto
    };
  });

  for (const inc of normalizedIncoming) {
    if (!merged.some(m => (inc.id && m.id === inc.id) || isSameTechnicalMemberName(m.name, inc.name))) {
      const resolvedPhoto = inc.photoUrl || findPhotoInPool(inc.name, inc.id) || '';
      merged.push({
        id: inc.id || ('staff_' + Math.random().toString(36).substr(2, 9)),
        name: inc.name,
        role: inc.role || 'Cuerpo Técnico',
        photoUrl: resolvedPhoto
      } as T);
    }
  }

  return merged;
}

const CLUB_STOP_WORDS = new Set([
  'club', 'futbol', 'futsal', 'sala', 'escola', 'efs', 'cfs', 'ce', 'cf', 'fs',
  'ae', 'cd', 'cp', 'ue', 'fc', 'ud', 'atletic', 'esportiu', 'esportiva',
  'associacio', 'agrupacio', 'penya', 'de', 'del', 'la', 'el', 'els', 'les', 'i', 'sant', 'santa'
]);

const normalizeClubAscii = (str?: string): string =>
  (str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/['"`´’]/g, ' ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

export function isRipollClubName(name?: string): boolean {
  const norm = normalizeClubAscii(name);
  if (!norm) return false;
  return /\bripoll\b/.test(norm) && !/\bripollet\b/.test(norm);
}

export function extractTeamLetterSafe(name?: string): string | undefined {
  if (!name) return undefined;
  const trimmed = name.trim();
  const m = trimmed.match(/(?:^|\s|["'])([A-Fa-f])(?:["']|\s)*$/);
  return m ? m[1].toUpperCase() : undefined;
}

export function isClubTokenMatch(nameA?: string, nameB?: string): boolean {
  const normA = normalizeClubAscii(nameA);
  const normB = normalizeClubAscii(nameB);
  if (!normA || !normB) return false;
  if (normA === normB) return true;

  // Guard Ripoll vs Ripollet strictly
  const aIsRipoll = /\bripoll\b/.test(normA) && !/\bripollet\b/.test(normA);
  const bIsRipoll = /\bripoll\b/.test(normB) && !/\bripollet\b/.test(normB);
  const aIsRipollet = /\bripollet\b/.test(normA);
  const bIsRipollet = /\bripollet\b/.test(normB);
  if ((aIsRipoll && bIsRipollet) || (aIsRipollet && bIsRipoll)) return false;
  if (aIsRipoll && bIsRipoll) return true;

  const stripStopTokens = (s: string) =>
    s
      .split(/\s+/)
      .filter(t => t.length >= 2 && !CLUB_STOP_WORDS.has(t) && !/^[a-f]$/.test(t));

  const tokensA = stripStopTokens(normA);
  const tokensB = stripStopTokens(normB);
  if (tokensA.length === 0 || tokensB.length === 0) {
    const compactA = normA.replace(/\s+/g, '');
    const compactB = normB.replace(/\s+/g, '');
    return compactA.length >= 4 && compactA === compactB;
  }

  const setB = new Set(tokensB);
  const [shorter, longerSet] =
    tokensA.length <= tokensB.length
      ? [tokensA, setB]
      : [tokensB, new Set(tokensA)];

  return shorter.every(t => longerSet.has(t));
}

export function isSafeTeamMatch(name1?: string, name2?: string, code1?: string, code2?: string): boolean {
  const c1 = String(code1 || '').trim();
  const c2 = String(code2 || '').trim();
  if (c1 && c2) {
    return c1 === c2;
  }

  const normA = normalizeClubAscii(name1);
  const normB = normalizeClubAscii(name2);
  if (!normA || !normB) return false;
  if (normA === normB) return true;

  // Guard Ripoll vs Ripollet strictly
  const aIsRipoll = /\bripoll\b/.test(normA) && !/\bripollet\b/.test(normA);
  const bIsRipoll = /\bripoll\b/.test(normB) && !/\bripollet\b/.test(normB);
  const aIsRipollet = /\bripollet\b/.test(normA);
  const bIsRipollet = /\bripollet\b/.test(normB);
  if ((aIsRipoll && bIsRipollet) || (aIsRipollet && bIsRipoll)) return false;

  // Guard team letter (A vs B vs C) when both specify one
  const let1 = extractTeamLetterSafe(name1);
  const let2 = extractTeamLetterSafe(name2);
  if (let1 && let2 && let1 !== let2) return false;

  // Guard Femenino vs Masculino mismatch when explicit
  const fem1 = /\bfemen|\bnoies|\bdona/.test(normA);
  const fem2 = /\bfemen|\bnoies|\bdona/.test(normB);
  if (fem1 !== fem2) return false;

  return isClubTokenMatch(name1, name2);
}


