import {
  ClubProfile,
  Competition,
  Match,
  Player,
  Team,
  extractCompetitionCategory,
  getCleanBaseName,
  getNormalizedCategoryKey,
  getTeamFullCategoryName,
  toCanonicalTeamCategory,
} from '../types';
import { getCompetitionSeason, resolveSeasonYearFromId } from './seasonUtils';

/**
 * Orden jerárquico oficial de categorías FCF (de menor a mayor).
 * Según normativa FCF, un jugador solo puede ser cedido dentro de la misma temporada
 * hacia su misma categoría o a una categoría superior, nunca a una categoría inferior.
 * Además, los jugadores masculinos no pueden ser cedidos a equipos femeninos.
 */
export const FCF_CATEGORY_RANKS: Record<string, number> = {
  escoleta: 1,
  querubin: 1,
  prebenjamin: 2,
  benjamin: 3,
  benjamin_femenino: 3,
  alevin: 4,
  alevin_femenino: 4,
  infantil: 5,
  infantil_femenino: 5,
  cadete: 6,
  cadete_femenino: 6,
  juvenil: 7,
  juvenil_femenino: 7,
  senior: 8,
  senior_femenino: 8,
  femenino: 8,
  veteranos: 9,
};

export interface TeamCategoryInfo {
  key: string;
  label: string;
  rank: number | null;
}

export interface LoanEligibilityResult {
  allowed: boolean;
  errorCode?: 'MISSING_TEAM' | 'NOT_MY_CLUB' | 'SAME_TEAM' | 'DIFFERENT_SEASON' | 'GENDER_MISMATCH' | 'LOWER_CATEGORY';
  reason?: string;
  sourceSeason?: string;
  targetSeason?: string;
  sourceCategory?: string;
  targetCategory?: string;
}

const CLUB_STOP_WORDS = new Set([
  // Generic club/sport types & particles
  'club', 'escola', 'escuela', 'futbol', 'sala', 'futsal', 'fs', 'ce', 'cf', 'ae', 'cd', 'cp',
  'cfs', 'efs', 'ue', 'uef', 'ud', 'fc', 'ac', 'ad', 'atletic', 'atletico', 'esportiu', 'esportiva',
  'deportiva', 'deportivo', 'associacio', 'asociacion', 'penya', 'agrupacio', 'seccio', 'equip', 'equipo',
  'de', 'del', 'dels', 'la', 'les', 'el', 'els', 'los', 'las', 'i', 'y', 'en', 'un', 'una', 'sub',
  // Categories & gender labels
  'escoleta', 'querubin', 'prebenjami', 'prebenjamin', 'benjami', 'benjamin', 'alevi', 'alevin',
  'infantil', 'cadet', 'cadete', 'juvenil', 'senior', 'veterans', 'veteranos', 'femeni', 'femenino',
  'femenina', 'masculi', 'masculino', 'mixt', 'mixto',
  // Divisions
  'divisio', 'division', 'territorial', 'preferent', 'preferente', 'catalana', 'honor', 'nacional',
  'lliga', 'liga', 'copa', 'primer', 'primera', 'segon', 'segona', 'segunda', 'tercer', 'tercera',
  'quart', 'quarta', 'cuarta', '1a', '2a', '3a', '4a', '1r', '2n', '3r', '4t',
]);

const FEMALE_LABEL_REGEX = /(?:femeni|femenin[oa]?|\bdona\b|\bdones\b|\bchicas?\b|\bnoies\b)/i;

const normalizePlainText = (raw?: string): string =>
  (raw || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();

const extractCoreClubTokens = (raw?: string): string[] => {
  if (!raw) return [];
  const cleaned = raw
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    // Strip seasons like 2025-2026 or 25-26
    .replace(/\b20\d{2}\s*[-/]\s*(?:20)?\d{2}\b/g, ' ')
    .replace(/\b\d{2}\s*[-/]\s*\d{2}\b/g, ' ')
    .replace(/[^a-z0-9\s]/g, ' ');

  return cleaned
    .split(/\s+/)
    .map((tok) => tok.trim())
    .filter((tok) => tok.length >= 2 && !/^\d+$/.test(tok) && !CLUB_STOP_WORDS.has(tok));
};

const doCoreClubTokensMatch = (tokensA: string[], tokensB: string[]): boolean => {
  if (tokensA.length === 0 || tokensB.length === 0) return false;
  if (tokensA.length === 1 && tokensB.length === 1) {
    return tokensA[0] === tokensB[0] || tokensA[0].includes(tokensB[0]) || tokensB[0].includes(tokensA[0]);
  }
  const shorter = tokensA.length <= tokensB.length ? tokensA : tokensB;
  const longerSet = new Set(tokensA.length <= tokensB.length ? tokensB : tokensA);
  return shorter.every((tok) => longerSet.has(tok));
};

const normalizeClubCode = (raw?: string | number | null): string => {
  const s = String(raw || '').trim();
  if (!s || s === '0' || s === 'null' || s === 'undefined' || s === 'default' || s === 'local' || s === 'offline') {
    return '';
  }
  return s;
};

/**
 * Determina si un equipo pertenece realmente al club configurado del usuario (`clubProfile`).
 * Rechaza siempre equipos rivales (`isRival: true`) y equipos importados de otros clubes FCF
 * (aunque tuvieran `isRival: false`), comprobando códigos de club FCF y nombre del club.
 */
export const isTeamInMyClub = (team?: Team | null, clubProfile?: ClubProfile | null): boolean => {
  if (!team || team.isRival) return false;

  const profileCodes = Array.from(
    new Set(
      [
        normalizeClubCode(clubProfile?.fcfClubCode),
        normalizeClubCode(clubProfile?.fcfClubId),
        normalizeClubCode(clubProfile?.fcfRealCode),
        /^\d+$/.test(String(clubProfile?.id || '').trim()) ? normalizeClubCode(clubProfile?.id) : '',
      ].filter(Boolean)
    )
  );

  const profileTokenLists = [clubProfile?.name, clubProfile?.shortName]
    .map((v) => extractCoreClubTokens(v))
    .filter((arr) => arr.length > 0);

  // If the user hasn't configured any club profile yet, fall back to non-rival flag
  if (profileCodes.length === 0 && profileTokenLists.length === 0) {
    return true;
  }

  const teamCodes = Array.from(
    new Set(
      [
        normalizeClubCode(team.fcfClubId),
        normalizeClubCode(team.fcfClubCode),
        normalizeClubCode((team as any).clubId),
        normalizeClubCode((team as any).fcfRealCode),
      ].filter(Boolean)
    )
  );

  // 1. Exact FCF club code / ID match
  if (profileCodes.length > 0 && teamCodes.some((c) => profileCodes.includes(c))) {
    return true;
  }

  // 2. Compare core club tokens from team name / alias / clubName against configured club names
  const teamTokenLists = [team.name, team.alias, (team as any).clubName]
    .map((v) => extractCoreClubTokens(v))
    .filter((arr) => arr.length > 0);

  const hasNameMatch = profileTokenLists.some((pTokens) =>
    teamTokenLists.some((tTokens) => doCoreClubTokensMatch(pTokens, tTokens))
  );

  if (hasNameMatch) {
    return true;
  }

  // 3. If both sides specify FCF club codes and neither codes nor club names matched -> definitely another club
  if (profileCodes.length > 0 && teamCodes.length > 0) {
    return false;
  }

  // 4. Manual own-club team named only by category (e.g. "Cadete B") without foreign club tokens
  if (teamCodes.length === 0 && teamTokenLists.length === 0) {
    return true;
  }

  return false;
};

/**
 * Comprueba de forma estricta (sin falsos positivos si falta clubProfile) si un equipo
 * (aunque esté marcado como `isRival: true`) pertenece realmente al club del usuario,
 * comparando códigos FCF de club y tokens reales del nombre de club frente a `clubProfile`
 * y frente a los equipos propios ya existentes (`!isRival`).
 */
export const doesTeamMatchClubProfileOrOwnTeams = (
  team?: Team | null,
  ownClubTeams: Team[] = [],
  clubProfile?: ClubProfile | null
): boolean => {
  if (!team) return false;

  const profileCodes = Array.from(
    new Set(
      [
        normalizeClubCode(clubProfile?.fcfClubCode),
        normalizeClubCode(clubProfile?.fcfClubId),
        normalizeClubCode(clubProfile?.fcfRealCode),
        /^\d+$/.test(String(clubProfile?.id || '').trim()) ? normalizeClubCode(clubProfile?.id) : '',
      ].filter(Boolean)
    )
  );

  const validOwnTeams = ownClubTeams.filter((t) => t && !t.isRival && t.id !== team.id);
  const ownTeamCodes = Array.from(
    new Set(
      validOwnTeams.flatMap((t) => [
        normalizeClubCode(t.fcfClubId),
        normalizeClubCode(t.fcfClubCode),
        normalizeClubCode((t as any).clubId),
        normalizeClubCode((t as any).fcfRealCode),
      ]).filter(Boolean)
    )
  );
  const myClubCodes = new Set([...profileCodes, ...ownTeamCodes]);

  const teamCodes = Array.from(
    new Set(
      [
        normalizeClubCode(team.fcfClubId),
        normalizeClubCode(team.fcfClubCode),
        normalizeClubCode((team as any).clubId),
        normalizeClubCode((team as any).fcfRealCode),
      ].filter(Boolean)
    )
  );

  // 1. Exact FCF club code match with configured profile or any own-club team
  if (myClubCodes.size > 0 && teamCodes.some((c) => myClubCodes.has(c))) {
    return true;
  }

  // 2. If both sides declare club codes and none matched -> definitely another club
  if (myClubCodes.size > 0 && teamCodes.length > 0) {
    return false;
  }

  // 3. Compare core club tokens (never empty/category-only names)
  const myClubTokenLists = Array.from(
    new Map(
      [
        clubProfile?.name,
        clubProfile?.shortName,
        ...validOwnTeams.flatMap((t) => [t.name, getCleanBaseName(t.name), (t as any).clubName]),
      ]
        .map((v) => extractCoreClubTokens(v))
        .filter((arr) => arr.length > 0)
        .map((arr) => [arr.join('|'), arr])
    ).values()
  );

  const teamTokenLists = [team.name, getCleanBaseName(team.name), team.alias, (team as any).clubName]
    .map((v) => extractCoreClubTokens(v))
    .filter((arr) => arr.length > 0);

  if (myClubTokenLists.length === 0 || teamTokenLists.length === 0) {
    return false;
  }

  return myClubTokenLists.some((pTokens) =>
    teamTokenLists.some((tTokens) => doCoreClubTokensMatch(pTokens, tTokens))
  );
};

const findLinkedCompetitionsForTeam = (team: Team, competitions: Competition[] = []): Competition[] => {
  if (!Array.isArray(competitions) || competitions.length === 0) return [];
  const primary = competitions.filter(
    (c) =>
      c.teamId === team.id ||
      (Array.isArray(c.participatingTeamIds) && c.participatingTeamIds.includes(team.id))
  );
  if (primary.length > 0) return primary;
  return competitions.filter(
    (c) =>
      (team.fcfGroupId && c.fcfGrupId === team.fcfGroupId) ||
      (team.grupId && c.fcfGrupId === team.grupId) ||
      (team.fcfCompetitionId && c.fcfCompId === team.fcfCompetitionId)
  );
};

/**
 * Resuelve de forma fiable la temporada normalizada (ej. "2025-2026", "2026-2027") de un equipo.
 */
export const resolveTeamSeason = (
  team?: Team | null,
  competitions: Competition[] = [],
  matches: Match[] = []
): string => {
  if (!team) return '2026-2027';

  if (team.season && team.season.trim()) {
    return resolveSeasonYearFromId(team.season.trim());
  }

  // Infer season from explicit season suffix inside team.id (e.g. "team_12345_2025_2026")
  if (team.id) {
    const idSeasonMatch = team.id.match(/(20\d{2})[_-](20\d{2})/);
    if (idSeasonMatch) {
      return `${idSeasonMatch[1]}-${idSeasonMatch[2]}`;
    }
  }

  // Check linked competition(s), passing matches so scheduled years resolve accurately
  const linkedComps = findLinkedCompetitionsForTeam(team, competitions);
  for (const linkedComp of linkedComps) {
    const compSeason = resolveSeasonYearFromId(getCompetitionSeason(linkedComp, [team], matches));
    if (compSeason) return compSeason;
  }

  // Infer season from team name, alias or division text
  const textToCheck = `${team.name || ''} ${team.alias || ''} ${team.division || ''}`;
  if (textToCheck.trim()) {
    const seasonMatch = textToCheck.match(/(20\d{2}\s*[-/]\s*20\d{2}|20\d{2}\s*[-/]\s*\d{2}|\b2[0-9][-/]2[1-9]\b)/);
    if (seasonMatch) {
      return resolveSeasonYearFromId(seasonMatch[1]);
    }
  }

  // Infer from matches involving this team if available
  if (Array.isArray(matches) && matches.length > 0) {
    const teamMatches = matches.filter(
      (m) => m && (m.teamAId === team.id || m.teamBId === team.id)
    );
    for (const tmMatch of teamMatches) {
      if (tmMatch.competitionId && Array.isArray(competitions)) {
        const comp = competitions.find((c) => c.id === tmMatch.competitionId);
        if (comp) {
          return resolveSeasonYearFromId(getCompetitionSeason(comp, [team], matches));
        }
      }
    }
    const timestamps = teamMatches
      .map((m) => (m.date ? new Date(m.date).getTime() : NaN))
      .filter((ts) => !isNaN(ts) && ts > 0);
    if (timestamps.length > 0) {
      const earliest = new Date(Math.min(...timestamps));
      const year = earliest.getFullYear();
      const month = earliest.getMonth();
      const startYear = month >= 6 ? year : year - 1;
      return `${startYear}-${startYear + 1}`;
    }
  }

  return '2026-2027';
};

/**
 * Resuelve la clave normalizada, etiqueta legible y rango FCF de la categoría de un equipo.
 */
export const resolveTeamCategoryInfo = (
  team?: Team | null,
  competitions: Competition[] = []
): TeamCategoryInfo => {
  if (!team) {
    return { key: '', label: 'Sin categoría', rank: null };
  }

  const candidates: string[] = [];
  if (team.category && team.category.trim()) candidates.push(team.category.trim());
  const fullCat = getTeamFullCategoryName(team);
  if (fullCat && fullCat.trim()) candidates.push(fullCat.trim());
  if (team.name && team.name.trim()) candidates.push(team.name.trim());
  if (team.division && team.division.trim()) candidates.push(team.division.trim());

  const linkedComps = findLinkedCompetitionsForTeam(team, competitions);
  for (const linkedComp of linkedComps) {
    const compCat = extractCompetitionCategory(linkedComp, [team]);
    if (compCat) candidates.push(compCat);
    const compText = `${linkedComp.name || ''} ${linkedComp.division || ''}`.trim();
    if (compText) candidates.push(compText);
  }

  for (const raw of candidates) {
    const key = getNormalizedCategoryKey(raw);
    if (key && key in FCF_CATEGORY_RANKS) {
      const rank = FCF_CATEGORY_RANKS[key];
      const label = toCanonicalTeamCategory(raw);
      return { key, label, rank };
    }
  }

  return {
    key: '',
    label: team.category || team.name || 'Sin categoría',
    rank: null,
  };
};

/**
 * Determina si un equipo corresponde a una categoría / competición femenina.
 */
export const isFemaleTeam = (
  team?: Team | null,
  competitions: Competition[] = []
): boolean => {
  if (!team) return false;
  if ((team as any).isFemenino === true) return true;

  const catInfo = resolveTeamCategoryInfo(team, competitions);
  if (catInfo.key === 'femenino' || catInfo.key.endsWith('_femenino')) {
    return true;
  }

  const teamText = normalizePlainText(`${team.category || ''} ${team.name || ''} ${team.alias || ''} ${team.division || ''}`);
  if (FEMALE_LABEL_REGEX.test(teamText)) {
    return true;
  }

  const linkedComps = findLinkedCompetitionsForTeam(team, competitions);
  for (const comp of linkedComps) {
    if ((comp as any).isFemenino === true) return true;
    const discId = String((comp as any).disciplinaId || '').toLowerCase();
    if (discId.includes('fem')) return true;
    const compText = normalizePlainText(`${(comp as any).category || ''} ${comp.name || ''} ${comp.division || ''}`);
    if (FEMALE_LABEL_REGEX.test(compText)) {
      return true;
    }
  }

  return false;
};

/**
 * Devuelve el género explícito guardado en la ficha del jugador ('F' | 'M'), o null si no se ha definido manualmente.
 */
export const hasExplicitPlayerGender = (player?: Player | null): 'M' | 'F' | null => {
  if (!player) return null;
  if (typeof player.isFemenino === 'boolean') {
    return player.isFemenino ? 'F' : 'M';
  }
  const rawGender = normalizePlainText(String(player.gender || (player as any).sexo || ''));
  if (rawGender) {
    if (['f', 'fem', 'female', 'femenino', 'femenina', 'mujer', 'dona'].includes(rawGender)) return 'F';
    if (['m', 'masc', 'male', 'masculino', 'masculina', 'hombre', 'home'].includes(rawGender)) return 'M';
  }
  return null;
};

/**
 * Resuelve el género efectivo de un jugador ('F' | 'M'), priorizando la marca explícita sobre el género del equipo.
 */
export const resolveEffectivePlayerGender = (
  player?: Player | null,
  sourceTeam?: Team | null,
  competitions: Competition[] = []
): 'M' | 'F' => {
  const explicit = hasExplicitPlayerGender(player);
  if (explicit) return explicit;
  return isFemaleTeam(sourceTeam, competitions) ? 'F' : 'M';
};

/**
 * Determina si el jugador proviene de ficha femenina o está marcado explícitamente como femenino.
 * Por normativa FCF, los jugadores masculinos no pueden ser cedidos a equipos femeninos.
 */
export const isFemalePlayer = (
  player?: Player | null,
  sourceTeam?: Team | null,
  competitions: Competition[] = []
): boolean => {
  return resolveEffectivePlayerGender(player, sourceTeam, competitions) === 'F';
};

/**
 * Indica si un jugador está marcado explícitamente como Femenino aunque pertenezca a un equipo masculino/mixto.
 */
export const isMixedOriginFemalePlayer = (
  player?: Player | null,
  playerTeam?: Team | null,
  competitions: Competition[] = []
): boolean => {
  if (!player) return false;
  return hasExplicitPlayerGender(player) === 'F' && !isFemaleTeam(playerTeam, competitions);
};

/**
 * Determina si dos fichas coincidentes (misma persona) deben tratarse como jugadora femenina durante la detección de cesiones:
 * si al menos una está marcada como femenina o pertenece a un equipo femenino, y la otra no fue marcada explícitamente como masculina.
 */
export const canInferFemaleMatchForLoanSync = (
  pA?: Player | null,
  teamA?: Team | null,
  pB?: Player | null,
  teamB?: Team | null,
  competitions: Competition[] = []
): boolean => {
  const expA = hasExplicitPlayerGender(pA);
  const expB = hasExplicitPlayerGender(pB);
  if (expA === 'F' && expB !== 'M') return true;
  if (expB === 'F' && expA !== 'M') return true;
  if (isFemaleTeam(teamA, competitions) && expB !== 'M') return true;
  if (isFemaleTeam(teamB, competitions) && expA !== 'M') return true;
  return false;
};

/**
 * Etiqueta compacta para mostrar en tarjetas/botones bloqueados por normativa FCF.
 */
export const getLoanBlockedShortLabel = (result?: LoanEligibilityResult | null): string => {
  switch (result?.errorCode) {
    case 'GENDER_MISMATCH':
      return 'Equipo femenino (FCF)';
    case 'DIFFERENT_SEASON':
      return 'Otra temporada (FCF)';
    case 'LOWER_CATEGORY':
      return 'Cat. inferior (FCF)';
    case 'NOT_MY_CLUB':
      return 'Otro club (FCF)';
    default:
      return 'No válido (FCF)';
  }
};

/**
 * Valida si una cesión de `sourceTeam` hacia `targetTeam` cumple la normativa FCF:
 * 1) Ambos equipos deben pertenecer a tu propio club (nunca rivales ni otros clubes).
 * 2) Ambos equipos deben pertenecer a la MISMA temporada.
 * 3) Los jugadores masculinos no pueden ser cedidos a equipos femeninos.
 * 4) El equipo de destino debe ser de la MISMA categoría o de una categoría SUPERIOR a la de origen.
 */
export const validateLoanEligibility = (
  sourceTeam?: Team | null,
  targetTeam?: Team | null,
  competitions: Competition[] = [],
  clubProfile?: ClubProfile | null,
  player?: Player | null,
  matches: Match[] = []
): LoanEligibilityResult => {
  if (!sourceTeam || !targetTeam) {
    return {
      allowed: false,
      errorCode: 'MISSING_TEAM',
      reason: 'No se encontró el equipo de origen o el de destino.',
    };
  }

  if (sourceTeam.isRival || targetTeam.isRival) {
    return {
      allowed: false,
      errorCode: 'NOT_MY_CLUB',
      reason: 'Solo se permiten cesiones entre equipos de tu propio club (no con equipos rivales).',
    };
  }

  if (clubProfile && (!isTeamInMyClub(sourceTeam, clubProfile) || !isTeamInMyClub(targetTeam, clubProfile))) {
    return {
      allowed: false,
      errorCode: 'NOT_MY_CLUB',
      reason: 'Solo se permiten cesiones entre equipos pertenecientes a tu club configurado.',
    };
  }

  if (sourceTeam.id === targetTeam.id) {
    return {
      allowed: false,
      errorCode: 'SAME_TEAM',
      reason: 'El equipo de origen y el equipo de destino no pueden ser el mismo.',
    };
  }

  const sourceSeason = resolveTeamSeason(sourceTeam, competitions, matches);
  const targetSeason = resolveTeamSeason(targetTeam, competitions, matches);

  if (sourceSeason !== targetSeason) {
    return {
      allowed: false,
      errorCode: 'DIFFERENT_SEASON',
      reason: `No se pueden ceder jugadores entre temporadas distintas (${sourceSeason} → ${targetSeason}). Solo en la misma temporada.`,
      sourceSeason,
      targetSeason,
    };
  }

  const sourceCat = resolveTeamCategoryInfo(sourceTeam, competitions);
  const targetCat = resolveTeamCategoryInfo(targetTeam, competitions);

  const targetIsFemale = isFemaleTeam(targetTeam, competitions);
  const playerIsFemale = isFemalePlayer(player, sourceTeam, competitions);

  if (targetIsFemale && !playerIsFemale) {
    return {
      allowed: false,
      errorCode: 'GENDER_MISMATCH',
      reason: 'Normativa FCF: no se pueden ceder jugadores masculinos a equipos femeninos.',
      sourceSeason,
      targetSeason,
      sourceCategory: sourceCat.label,
      targetCategory: targetCat.label,
    };
  }

  if (sourceCat.rank !== null && targetCat.rank !== null && targetCat.rank < sourceCat.rank) {
    return {
      allowed: false,
      errorCode: 'LOWER_CATEGORY',
      reason: `Normativa FCF: no se puede ceder un jugador de ${sourceCat.label} a una categoría inferior (${targetCat.label}). Solo misma categoría o superior.`,
      sourceSeason,
      targetSeason,
      sourceCategory: sourceCat.label,
      targetCategory: targetCat.label,
    };
  }

  return {
    allowed: true,
    sourceSeason,
    targetSeason,
    sourceCategory: sourceCat.label,
    targetCategory: targetCat.label,
  };
};

/**
 * Resuelve el equipo base/origen federativo de un jugador para comprobar reglas de cesión.
 */
export const resolvePlayerOriginTeam = (player: Player, teams: Team[]): Team | undefined => {
  const originId = player.originalTeamId || player.teamId;
  return teams.find((t) => t.id === originId) || teams.find((t) => t.id === player.teamId);
};
