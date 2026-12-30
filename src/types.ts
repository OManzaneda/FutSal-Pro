export type PlayerPosition = 'GK' | 'FIXO' | 'ALA' | 'PIVO' | 'LIBRE';

export const POSITION_LABELS: Record<string, string> = {
  GK: 'Portero',
  FIXO: 'Cierre',
  ALA: 'Ala',
  PIVO: 'Pívot',
  LIBRE: 'Libre'
};

export const normalizePlayerPosition = (pos?: string | null, isGoalkeeper?: boolean): PlayerPosition => {
  if (isGoalkeeper) return 'GK';
  const upper = String(pos || '').trim().toUpperCase();
  if (!upper) return 'LIBRE';
  if (upper === 'GK' || upper === 'PORTERO' || upper === 'PORTER' || upper === 'GOALKEEPER' || upper === 'ATEZAINA') return 'GK';
  if (upper === 'FIXO' || upper === 'CIERRE' || upper === 'TANCA' || upper === 'DEFENDER' || upper === 'ATZELARIA') return 'FIXO';
  if (upper === 'ALA' || upper === 'WINGER' || upper === 'HEGALEKOA') return 'ALA';
  if (upper === 'PIVO' || upper === 'PIVOT' || upper === 'PÍVOT' || upper === 'PIBOTA') return 'PIVO';
  return 'LIBRE';
};

export interface PositionDuration {
  GK: number;
  FIXO: number;
  ALA: number;
  PIVO: number;
  LIBRE?: number;
}

export interface TacticalFormationStats {
  name: string;
  minutes: number;
  seconds: number;
  percentage: number;
  matchCount: number;
  color: string;
  desc?: string;
}

export interface PlayerStats {
  goals: number;
  assists: number;
  yellowCards: number;
  redCards: number;
  fouls: number;
  minutesPlayed: number;
  matchesPlayed: number;
  goalsConceded?: number;
  cleanSheets?: number;
  timePerPosition?: PositionDuration;
}

export type PlayerStatus = 'squad' | 'loan_season' | 'loan_temporary' | 'return_available' | 'loan_available' | 'uncalled' | 'injured' | 'dropped';

export const PLAYER_STATUS_LABELS: Record<PlayerStatus, { label: string; badgeColor: string; iconName: string; group: 'active' | 'inactive' }> = {
  squad: { label: 'Plantilla', badgeColor: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20', iconName: 'Users', group: 'active' },
  loan_season: { label: 'Cesión Temporada', badgeColor: 'bg-blue-500/10 text-blue-400 border-blue-500/20', iconName: 'ArrowRightLeft', group: 'active' },
  loan_temporary: { label: 'Cesión Puntual', badgeColor: 'bg-cyan-500/10 text-cyan-400 border-cyan-500/20', iconName: 'Clock', group: 'active' },
  return_available: { label: 'Devolución disponible', badgeColor: 'bg-amber-500/10 text-amber-400 border-amber-500/20', iconName: 'Undo2', group: 'inactive' },
  loan_available: { label: 'Cesión Disponible', badgeColor: 'bg-indigo-500/10 text-indigo-400 border-indigo-500/20', iconName: 'Share2', group: 'inactive' },
  uncalled: { label: 'Desconvocado', badgeColor: 'bg-amber-500/10 text-amber-400 border-amber-500/20', iconName: 'Ban', group: 'inactive' },
  injured: { label: 'Lesionado', badgeColor: 'bg-rose-500/10 text-rose-400 border-rose-500/20', iconName: 'Stethoscope', group: 'inactive' },
  dropped: { label: 'Baja', badgeColor: 'bg-zinc-500/10 text-zinc-400 border-zinc-500/20', iconName: 'UserX', group: 'inactive' },
};

export interface Player {
  id: string;
  idFcf?: string; // FCF Player ID for deduplication
  teamId: string;
  originalTeamId?: string;
  name: string;
  alias?: string;
  number: number;
  position: PlayerPosition;
  secondaryPosition?: PlayerPosition; // Posición alternativa secundaria con menor prioridad que la oficial
  side?: 'IZQ' | 'DER';
  photoUrl: string;
  stats: PlayerStats;
  isCaptain?: boolean;
  userId?: string;
  strength?: number; // Fuerza del jugador (0 al 10), por defecto 5 para equilibrar rotaciones
  status?: PlayerStatus; // Estado del jugador en el equipo (plantilla, cedido, baja, etc.)
  isInjured?: boolean; // Estado prioritario independiente: permite estar lesionado y cedido a la vez
  manuallyDropped?: boolean; // True si el usuario puso expresamente al jugador en estado 'baja' manualmente
  destinationTeamId?: string; // Equipo de destino en caso de cesión
  seasonalTeamId?: string; // Equipo de cesión de temporada (en caso de cesión puntual sobre cesión de temporada)
  loanStartDate?: string; // Fecha de inicio de cesión (ISO string or YYYY-MM-DD)
  loanEndDate?: string; // Fecha de fin de cesión (ISO string or YYYY-MM-DD)
  ignoredLoanSyncIds?: string[]; // IDs de jugadores o equipos cuya sugerencia de sincronización ha sido descartada explícitamente por el usuario
  gender?: 'M' | 'F'; // 'F' = Femenino, 'M' = Masculino (prioritario sobre inferencia por equipo)
  isFemenino?: boolean; // Indicador booleano explícito compatible con normativa FCF de cesiones
}

export const isPlayerInjured = (player?: Pick<Player, 'status' | 'isInjured'> | null): boolean =>
  Boolean(player && (player.isInjured || player.status === 'injured'));

export const getEffectivePlayerDisplayStatus = (
  player?: Pick<Player, 'status' | 'isInjured'> | null,
  resolvedBaseStatus?: PlayerStatus
): PlayerStatus => {
  const base = resolvedBaseStatus || player?.status || 'squad';
  if (base === 'dropped' || player?.status === 'dropped') return 'dropped';
  if (isPlayerInjured(player)) return 'injured';
  return base;
};

export interface TechnicalMember {
  id: string;
  name: string;
  role: string; // e.g., 'Entrenador', 'Delegado'
  photoUrl?: string;
}

export const DEFAULT_TEAM_CATEGORIES = [
  'Escoleta',
  'Prebenjamín',
  'Benjamín',
  'Benjamín Femenino',
  'Alevín',
  'Alevín Femenino',
  'Infantil',
  'Infantil Femenino',
  'Cadete',
  'Cadete Femenino',
  'Juvenil',
  'Juvenil Femenino',
  'Senior',
  'Senior Femenino',
  'Femenino',
  'Veteranos'
];

export const getCleanBaseName = (name: string): string => {
  if (!name) return '';
  return name
    .replace(/\s*-\s*(Escoleta|Prebenjamín|Prebenjamí|Benjamín|Benjamí|Alevín|Aleví|Infantil|Cadete|Cadet|Juvenil|Senior|Sènior|Femenino|Femení|Senior Femenino|Sènior Femení|Veteranos|Veterans).*/i, '')
    .replace(/["']([A-Z])["']/gi, '$1')
    .trim();
};

export const getCleanClubName = (name: string): string => {
  if (!name) return '';
  let clean = name.trim();
  // Remove category suffix
  clean = clean.replace(/\s*[-–—]\s*(Escoleta|Prebenjam[ií]n|Benjam[ií]n|Alev[ií]n|Infantil|Cadet[e]?|Juvenil|S[eè]nior|Femenin[oa]|Senior Femenino|Sènior Femení|Veterans|Veteranos).*/i, '');
  // Remove quotes around team letters
  clean = clean.replace(/["']([A-Z])["']/gi, '$1');
  // Remove trailing team letter: " A", ", A", " - A", etc.
  clean = clean.replace(/\s*[,.\-–—]?\s+([A-Z])$/i, '');
  // Remove any remaining quotes
  clean = clean.replace(/["']/g, '');
  return clean.trim();
};

export const getNormalizedClubKey = (team: { name: string; fcfClubId?: string; fcfClubCode?: string }): string => {
  const clubId = team.fcfClubId || team.fcfClubCode;
  if (clubId && clubId !== '0' && clubId !== '') {
    return `club_${clubId}`;
  }
  const clean = getCleanClubName(team.name);
  const norm = clean
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/^(ce|cf|fs|ae|cd|cp|cfs|efs|atletic|club|ue)\s+/i, '')
    .replace(/,\s*(ce|cf|fs|ae|cd|cp|cfs|efs|club|ue)$/i, '')
    .replace(/[^a-z0-9]/g, '');
  return `club_name_${norm || clean.toLowerCase()}`;
};

export interface CategoryFilterOption {
  id: string;
  label: string;
  category: string;
  teamIds: string[];
}

export const getTeamDisplayName = (team?: { name: string; alias?: string; category?: string; letter?: string } | null): string => {
  if (!team) return '';
  if (team.alias && team.alias.trim()) return team.alias.trim();
  const base = getCleanBaseName(team.name) || team.name;
  if (!team.letter) return base;
  const letterUpper = team.letter.trim().toUpperCase();
  const endsWithLetter = new RegExp(`(\\s|^)${letterUpper}$`, 'i');
  if (endsWithLetter.test(base)) {
    return base;
  }
  return `${base} ${letterUpper}`;
};

export const getTeamFullCategoryName = (team?: { name?: string; category?: string; letter?: string } | null): string => {
  if (!team) return '';
  let cat = team.category ? toCanonicalTeamCategory(team.category) : '';
  if (!cat && team.name) {
    const matchCat = team.name.match(/(Escoleta|Prebenjam[ií]n|Benjam[ií]n|Alev[ií]n|Infantil|Cadet[e]?|Juvenil|S[eè]nior|Femenin[oa]|Senior Femenino|Sènior Femení|Veterans|Veteranos)/i);
    if (matchCat) {
      cat = toCanonicalTeamCategory(matchCat[1]);
    }
  }
  if (!team.letter) return cat;
  const letterUpper = team.letter.trim().toUpperCase();
  if (!cat) return `Equipo ${letterUpper}`;
  const endsWithLetter = new RegExp(`(\\s|^)${letterUpper}$`, 'i');
  if (endsWithLetter.test(cat)) {
    return cat;
  }
  return `${cat} ${letterUpper}`;
};

export const getLiveTeamName = (team?: { name?: string; alias?: string; category?: string; letter?: string; isRival?: boolean; city?: string } | null, clubProfile?: ClubProfile | null): string => {
  if (!team) return '';
  
  // 1. Alias priority (if user explicitly set a custom alias that isn't just the full club name)
  if (team.alias && team.alias.trim() && team.alias.trim() !== team.name?.trim()) {
    return team.alias.trim();
  }

  // 2. My Team: Prioritize Category + Letter (so they are distinguishable on the pitch)
  if (!team.isRival) {
    const catName = getTeamFullCategoryName(team);
    if (catName) return catName;
    
    // Fallback for my team if no category: Use club alias if available
    if (clubProfile && clubProfile.shortName) return clubProfile.shortName;
    if (clubProfile) return getClubShortAlias(clubProfile);
  }

  // 3. Rival Team / General Fallback: Generate smart short name
  return getClubShortAlias({ name: team.name || '', city: team.city });
};

export interface MatchCategoryBadgeInfo {
  category: string;
  letter?: string;
  fullLabel: string;
  teamName: string;
}

export const getMatchCategoryBadgeInfo = (
  match: { teamAId: string; teamBId: string; isMyTeamLocal?: boolean; competitionId?: string },
  teams: Team[],
  competitions?: Competition[]
): MatchCategoryBadgeInfo | null => {
  if (match.competitionId && Array.isArray(competitions) && competitions.length > 0) {
    const comp = competitions.find(c => c.id === match.competitionId);
    if (comp) {
      const compTeam = resolveCompetitionTeam(comp, teams, []);
      if (compTeam && (compTeam.category || compTeam.letter || getTeamFullCategoryName(compTeam))) {
        const fullLabel = getTeamFullCategoryName(compTeam);
        let baseCat = compTeam.category || '';
        if (!baseCat && compTeam.name) {
          const matchCat = compTeam.name.match(/(Escoleta|Prebenjamín|Benjamín|Alevín|Infantil|Cadete|Juvenil|Senior|Femenino|Senior Femenino|Veteranos)/i);
          if (matchCat) baseCat = matchCat[1];
        }
        if (!baseCat) baseCat = compTeam.letter ? 'Equipo' : (fullLabel || 'Cadete');
        return {
          category: baseCat,
          letter: compTeam.letter ? compTeam.letter.toUpperCase() : undefined,
          fullLabel: fullLabel || (compTeam.letter ? `Equipo ${compTeam.letter.toUpperCase()}` : ''),
          teamName: compTeam.name
        };
      }
    }
  }

  const teamA = teams.find(t => t.id === match.teamAId);
  const teamB = teams.find(t => t.id === match.teamBId);

  // Preference order: user's team (non-rival) with category/letter, then other non-rival, then any team
  const candidates = [
    teamA && !teamA.isRival ? teamA : null,
    teamB && !teamB.isRival ? teamB : null,
    match.isMyTeamLocal !== false ? teamA : teamB,
    match.isMyTeamLocal !== false ? teamB : teamA,
  ].filter(Boolean) as Team[];

  const selectedTeam = candidates.find(t => t.category || t.letter || getTeamFullCategoryName(t)) || candidates[0];
  if (!selectedTeam) return null;

  const fullLabel = getTeamFullCategoryName(selectedTeam);
  if (!fullLabel && !selectedTeam.letter && !selectedTeam.category) return null;

  let baseCat = selectedTeam.category || '';
  if (!baseCat && selectedTeam.name) {
    const matchCat = selectedTeam.name.match(/(Escoleta|Prebenjamín|Benjamín|Alevín|Infantil|Cadete|Juvenil|Senior|Femenino|Senior Femenino|Veteranos)/i);
    if (matchCat) baseCat = matchCat[1];
  }
  if (!baseCat) {
    baseCat = selectedTeam.letter ? 'Equipo' : fullLabel;
  }

  return {
    category: baseCat,
    letter: selectedTeam.letter ? selectedTeam.letter.toUpperCase() : undefined,
    fullLabel: fullLabel || (selectedTeam.letter ? `Equipo ${selectedTeam.letter.toUpperCase()}` : ''),
    teamName: selectedTeam.name
  };
};

export const formatTeamLocation = (team?: { venue?: string; city?: string } | null): string => {
  if (!team) return '';
  let venue = team.venue?.trim() || '';
  let city = team.city?.trim() || '';
  // Avoid coordinates appearing as venue or city text
  if (/^\(?\s*-?\d+(\.\d+)?\s*,\s*-?\d+(\.\d+)?\s*\)?$/.test(venue)) venue = '';
  if (/^\(?\s*-?\d+(\.\d+)?\s*,\s*-?\d+(\.\d+)?\s*\)?$/.test(city)) city = '';
  if (venue && city) {
    if (venue.toLowerCase().includes(city.toLowerCase())) {
      return venue;
    }
    return `${venue}, ${city}`;
  }
  return venue || city || '';
};

export const getGoogleMapsUrl = (location?: string): string => {
  if (!location) return '';
  const trimmed = location.trim();
  if (!trimmed) return '';

  // Check if it is or contains a URL
  const urlMatch = trimmed.match(/(https?:\/\/[^\s]+)/i);
  if (urlMatch) {
    return urlMatch[0];
  }

  // Check if it starts with www. or maps. or goo.gl/ or has google.com/ google.es/ google.cat/ etc.
  if (/^(www\.|maps\.|goo\.gl\/)/i.test(trimmed) || /google\.[a-z]{2,3}\//i.test(trimmed)) {
    return `https://${trimmed.replace(/^(https?:\/\/)?/i, '')}`;
  }

  // If it's a coordinate string, return a search URL with coordinates
  const coordRegex = /^(-?\d+(\.\d+)?)\s*,\s*(-?\d+(\.\d+)?)$/;
  if (coordRegex.test(trimmed)) {
    return `https://www.google.com/maps/search/?api=1&query=${trimmed}`;
  }

  // Otherwise, construct a Google Maps search URL
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(trimmed)}`;
};

export const getTeamFullLabel = (team?: { name: string; category?: string; letter?: string } | null): string => {
  if (!team) return '';
  const base = getCleanBaseName(team.name) || team.name;
  const cat = team.category || '';
  const letter = team.letter ? team.letter.trim().toUpperCase() : '';

  let catWithLetter = cat;
  if (letter) {
    const endsWithLetter = new RegExp(`(\\s|^)${letter}$`, 'i');
    if (!endsWithLetter.test(catWithLetter)) {
      catWithLetter = catWithLetter ? `${catWithLetter} ${letter}` : `Equipo ${letter}`;
    }
  }

  if (!catWithLetter || base.toLowerCase() === catWithLetter.toLowerCase()) {
    return letter && !new RegExp(`(\\s|^)${letter}$`, 'i').test(base) ? `${base} ${letter}` : base;
  }

  return `${base} (${catWithLetter})`;
};

export const getTeamCategoryWithLetter = (team?: { name?: string; category?: string; letter?: string } | null): string => {
  if (!team) return '';
  const fullCat = getTeamFullCategoryName(team);
  if (fullCat) return fullCat;

  const base = getCleanBaseName(team.name || '') || team.name || '';
  if (!team.letter) return base;
  const letterUpper = team.letter.trim().toUpperCase();
  const endsWithLetter = new RegExp(`(\\s|^)${letterUpper}$`, 'i');
  if (endsWithLetter.test(base)) {
    return base;
  }
  return `${base} ${letterUpper}`;
};

export const normalizeCategory = (str?: string): string => {
  if (!str) return '';
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();
};

export const getNormalizedCategoryKey = (str?: string): string => {
  if (!str) return '';
  const norm = normalizeCategory(str);
  if (!norm) return '';

  const isFem = /femeni|femenino|femenin|dona|chica/i.test(norm);
  if (norm.includes('escoleta') || norm.includes('menut') || norm.includes('debutant') || norm.includes('promes')) return 'escoleta';
  if (norm.includes('prebenjami') || norm.includes('prebenjamin') || norm.includes('pre-benjamin') || norm.includes('pre benjami')) return 'prebenjamin';
  if (norm.includes('benjami') || norm.includes('benjamin')) return isFem ? 'benjamin_femenino' : 'benjamin';
  if (norm.includes('alevi') || norm.includes('alevin')) return isFem ? 'alevin_femenino' : 'alevin';
  if (norm.includes('infantil')) return isFem ? 'infantil_femenino' : 'infantil';
  if (norm.includes('cadete') || norm.includes('cadet')) return isFem ? 'cadete_femenino' : 'cadete';
  if (norm.includes('juvenil')) return isFem ? 'juvenil_femenino' : 'juvenil';
  if (norm.includes('senior femeni') || norm.includes('femeni senior') || norm.includes('senior femenino') || norm.includes('femenino senior') || isFem) return 'senior_femenino';
  if (norm.includes('veteranos') || norm.includes('veterano') || norm.includes('veteran')) return 'veteranos';
  if (norm.includes('senior') || norm.includes('divisio catalana') || norm.includes('divisio honor') || norm.includes('lliga nacional') || norm.includes('primera catalana') || norm.includes('segona catalana') || norm.includes('tercera catalana') || norm.includes('preferent')) return 'senior';
  if (norm.includes('querubin') || norm.includes('chupetin')) return 'querubin';

  return norm;
};

export const toCanonicalTeamCategory = (rawCategoryOrCompName?: string): string => {
  if (!rawCategoryOrCompName) return 'Senior';
  const norm = normalizeCategory(rawCategoryOrCompName);
  if (!norm) return 'Senior';

  const isFem = /femeni|femenino|femenin|dona|chica|femenina/i.test(norm);

  if (norm.includes('escoleta') || norm.includes('menut') || norm.includes('debutant') || norm.includes('promes') || norm.includes('querubin') || norm.includes('chupetin')) return 'Escoleta';
  if (norm.includes('prebenjami') || norm.includes('pre-benjami') || norm.includes('pre benjami') || norm.includes('prebenjamin')) return 'Prebenjamín';
  if (norm.includes('benjami') || norm.includes('benjamin')) return isFem ? 'Benjamín Femenino' : 'Benjamín';
  if (norm.includes('alevi') || norm.includes('alevin')) return isFem ? 'Alevín Femenino' : 'Alevín';
  if (norm.includes('infantil')) return isFem ? 'Infantil Femenino' : 'Infantil';
  if (norm.includes('cadet') || norm.includes('cadete')) return isFem ? 'Cadete Femenino' : 'Cadete';
  if (norm.includes('juvenil')) return isFem ? 'Juvenil Femenino' : 'Juvenil';
  if (norm.includes('veteran')) return 'Veteranos';
  if (norm.includes('senior femeni') || norm.includes('femeni senior') || norm.includes('senior femenino') || norm.includes('femenino senior')) return 'Senior Femenino';
  if (isFem && (norm.includes('senior') || norm.includes('sènior') || norm.includes('divisio') || norm.includes('preferent') || norm.includes('catalana'))) return 'Senior Femenino';
  if (norm.includes('senior') || norm.includes('sènior') || norm.includes('divisio catalana') || norm.includes('divisio d\'honor') || norm.includes('divisio honor') || norm.includes('lliga nacional') || norm.includes('preferent') || norm.includes('primera catalana') || norm.includes('segona catalana') || norm.includes('tercera catalana') || norm.includes('quarta catalana')) return 'Senior';
  if (isFem) return 'Femenino';

  for (const cat of DEFAULT_TEAM_CATEGORIES) {
    if (norm === normalizeCategory(cat) || norm.includes(normalizeCategory(cat))) {
      return cat;
    }
  }

  return 'Senior';
};

export const normalizeCategoryFromFcf = (rawCategoryOrCompName?: string): string => {
  return toCanonicalTeamCategory(rawCategoryOrCompName);
};

export const doesTeamMatchCategory = (
  team?: { name?: string; category?: string; letter?: string } | null,
  targetCategory?: string
): boolean => {
  if (!team || !targetCategory) return true;
  const targetKey = getNormalizedCategoryKey(targetCategory);
  if (!targetKey || targetKey === 'all' || targetKey === 'todas las categorias' || targetKey === 'todos') {
    return true;
  }

  // 1. Direct category match
  if (team.category) {
    const teamCatKey = getNormalizedCategoryKey(team.category);
    if (teamCatKey) {
      return teamCatKey === targetKey;
    }
  }

  // 2. Full category name match (with letter or name extraction)
  const fullCat = getTeamFullCategoryName(team as Team);
  if (fullCat) {
    const fullCatKey = getNormalizedCategoryKey(fullCat);
    if (fullCatKey) {
      return fullCatKey === targetKey;
    }
  }

  // 3. Name category detection
  if (team.name) {
    const nameCatKey = getNormalizedCategoryKey(team.name);
    if (nameCatKey && nameCatKey !== normalizeCategory(team.name)) {
      return nameCatKey === targetKey;
    }
  }

  return false;
};

const _teamsIndexCache = new WeakMap<Team[], {
  localTeams: Team[];
  byId: Map<string, Team>;
  localByFcfGroupId: Map<string, Team>;
}>();

const getTeamsIndex = (teams: Team[]) => {
  let cached = _teamsIndexCache.get(teams);
  if (cached) return cached;
  const localTeams: Team[] = [];
  const byId = new Map<string, Team>();
  const localByFcfGroupId = new Map<string, Team>();
  for (let i = 0; i < teams.length; i++) {
    const t = teams[i];
    if (!t) continue;
    byId.set(t.id, t);
    if (!t.isRival) {
      localTeams.push(t);
      if (t.fcfGroupId && !localByFcfGroupId.has(t.fcfGroupId)) {
        localByFcfGroupId.set(t.fcfGroupId, t);
      }
      if (t.grupId && !localByFcfGroupId.has(t.grupId)) {
        localByFcfGroupId.set(t.grupId, t);
      }
    }
  }
  cached = { localTeams, byId, localByFcfGroupId };
  _teamsIndexCache.set(teams, cached);
  return cached;
};

const _matchesByCompCache = new WeakMap<Match[], Map<string, Match[]>>();

const getMatchesByCompMap = (matches: Match[]) => {
  let cached = _matchesByCompCache.get(matches);
  if (cached) return cached;
  const map = new Map<string, Match[]>();
  for (let i = 0; i < matches.length; i++) {
    const m = matches[i];
    if (!m || !m.competitionId) continue;
    let list = map.get(m.competitionId);
    if (!list) {
      list = [];
      map.set(m.competitionId, list);
    }
    list.push(m);
  }
  _matchesByCompCache.set(matches, map);
  return map;
};

export const resolveCompetitionTeam = (
  comp?: Competition | null,
  teams: Team[] = [],
  matches: Match[] = []
): Team | null => {
  if (!comp || !Array.isArray(teams) || teams.length === 0) return null;

  const { localTeams, byId, localByFcfGroupId } = getTeamsIndex(teams);
  if (localTeams.length === 0) return teams[0] || null;

  const nameNorm = normalizeCategory(`${comp.name || ''} ${comp.division || ''}`);

  // Detect explicit youth / gender categories in competition title or division
  const isCadet = nameNorm.includes('cadet');
  const isJuvenil = nameNorm.includes('juvenil');
  const isInfantil = nameNorm.includes('infantil');
  const isAlevi = nameNorm.includes('alevi');
  const isBenjami = nameNorm.includes('benjami');
  const isPrebenjami = nameNorm.includes('prebenjami') || nameNorm.includes('pre-benjami');
  const isEscoleta = nameNorm.includes('escoleta') || nameNorm.includes('menut') || nameNorm.includes('debutant') || nameNorm.includes('querubin') || nameNorm.includes('chupetin');
  const isFem = /femeni|femenino|femenin|dona|dones|chica|chicas|femenina/i.test(nameNorm);
  const isVeteran = nameNorm.includes('veteran');

  let expectedCategoryKey = '';
  if (isCadet) expectedCategoryKey = isFem ? 'cadete_femenino' : 'cadete';
  else if (isJuvenil) expectedCategoryKey = isFem ? 'juvenil_femenino' : 'juvenil';
  else if (isInfantil) expectedCategoryKey = isFem ? 'infantil_femenino' : 'infantil';
  else if (isAlevi) expectedCategoryKey = isFem ? 'alevin_femenino' : 'alevin';
  else if (isBenjami) expectedCategoryKey = isFem ? 'benjamin_femenino' : 'benjamin';
  else if (isPrebenjami) expectedCategoryKey = 'prebenjamin';
  else if (isEscoleta) expectedCategoryKey = 'escoleta';
  else if (isFem) expectedCategoryKey = 'senior_femenino';
  else if (isVeteran) expectedCategoryKey = 'veteranos';
  else if (nameNorm.includes('senior') || nameNorm.includes('preferent') || nameNorm.includes('catalana') || nameNorm.includes('divisio')) expectedCategoryKey = 'senior';

  // 0. Exact match by FCF Group ID
  const compGroupId = comp.fcfGrupId || (comp as any).grupId;
  if (compGroupId) {
    const groupMatch = localByFcfGroupId.get(compGroupId);
    if (groupMatch) return groupMatch;
  }

  // 1. If comp.participatingTeamIds contains one of our local teams
  if (Array.isArray(comp.participatingTeamIds) && comp.participatingTeamIds.length > 0) {
    const participatingLocal: Team[] = [];
    for (let i = 0; i < comp.participatingTeamIds.length; i++) {
      const t = byId.get(comp.participatingTeamIds[i]);
      if (t && !t.isRival) participatingLocal.push(t);
    }
    if (participatingLocal.length === 1) return participatingLocal[0];
    if (participatingLocal.length > 1 && expectedCategoryKey) {
      const catMatch = participatingLocal.find(t => {
        const cKey = getNormalizedCategoryKey(t.category || t.name);
        return cKey === expectedCategoryKey;
      });
      if (catMatch) return catMatch;
    }
  }

  // 2. If matches for this competition contain one of our local teams
  if (Array.isArray(matches) && matches.length > 0) {
    const compMatches = getMatchesByCompMap(matches).get(comp.id) || [];
    for (const m of compMatches) {
      const tA = m.teamAId ? byId.get(m.teamAId) : undefined;
      const tB = m.teamBId ? byId.get(m.teamBId) : undefined;
      const matchLocalTeam = (tA && !tA.isRival) ? tA : ((tB && !tB.isRival) ? tB : undefined);
      if (matchLocalTeam) {
        if (!expectedCategoryKey) return matchLocalTeam;
        const cKey = getNormalizedCategoryKey(matchLocalTeam.category || matchLocalTeam.name);
        if (cKey === expectedCategoryKey) return matchLocalTeam;
      }
    }
  }

  // 3. If comp.teamId is assigned, verify it does NOT contradict the competition's explicit category
  if (comp.teamId) {
    const assigned = byId.get(comp.teamId);
    if (assigned) {
      if (!expectedCategoryKey) return assigned;
      const assignedCat = getNormalizedCategoryKey(assigned.category || assigned.name);
      if (assignedCat === expectedCategoryKey) {
        return assigned;
      }
    }
  }

  // 4. Find matching local teams by expected category
  if (expectedCategoryKey) {
    const matchingTeams = localTeams.filter(t => {
      const cKey = getNormalizedCategoryKey(t.category || t.name);
      return cKey === expectedCategoryKey;
    });

    if (matchingTeams.length === 1) return matchingTeams[0];
    if (matchingTeams.length > 1) {
      // Distinguish letter A vs B
      if (nameNorm.includes('primera') || nameNorm.includes('preferent') || nameNorm.includes(' a ') || nameNorm.endsWith(' a') || nameNorm.includes('equip a')) {
        const teamA = matchingTeams.find(t => t.letter === 'A' || t.name.trim().endsWith(' A'));
        if (teamA) return teamA;
      }
      if (nameNorm.includes('segona') || nameNorm.includes(' b ') || nameNorm.endsWith(' b') || nameNorm.includes('equip b')) {
        const teamB = matchingTeams.find(t => t.letter === 'B' || t.name.trim().endsWith(' B'));
        if (teamB) return teamB;
      }
      return matchingTeams[0];
    }
  }

  // 5. Fallback to assigned team if any, but only if it does not contradict expected category
  if (comp.teamId) {
    const assigned = byId.get(comp.teamId);
    if (assigned) {
      if (!expectedCategoryKey) return assigned;
      const assignedCat = getNormalizedCategoryKey(assigned.category || assigned.name);
      if (assignedCat === expectedCategoryKey) return assigned;
    }
  }

  if (expectedCategoryKey) {
    const matchingAny = localTeams.find(t => getNormalizedCategoryKey(t.category || t.name) === expectedCategoryKey);
    if (matchingAny) return matchingAny;
    return null;
  }

  return localTeams[0] || null;
};

export const extractCompetitionCategory = (comp?: Competition | null, allTeams: Team[] = []): string => {
  if (!comp) return '';

  // 0. Check comp.teamId or resolved team FIRST so friendly and custom competitions correctly inherit their team category
  if (comp.teamId && allTeams.length > 0) {
    const directTeam = allTeams.find(t => t.id === comp.teamId);
    if (directTeam?.category) return toCanonicalTeamCategory(directTeam.category);
  }
  if (allTeams.length > 0) {
    const compTeam = resolveCompetitionTeam(comp, allTeams);
    if (compTeam) {
      if (compTeam.category) return toCanonicalTeamCategory(compTeam.category);
      const fullCat = getTeamFullCategoryName(compTeam);
      if (fullCat) return toCanonicalTeamCategory(fullCat);
    }
  }

  // 1. Explicit age / youth / gender category in name, division or category string
  const nameNorm = normalizeCategory(`${comp.name || ''} ${comp.division || ''} ${(comp as any).category || ''}`);
  const isFem = /femeni|femenino|femenin|dona|dones|chica|chicas|femenina/i.test(nameNorm);

  if (nameNorm.includes('escoleta') || nameNorm.includes('menut') || nameNorm.includes('debutant') || nameNorm.includes('querubin') || nameNorm.includes('chupetin')) return 'Escoleta';
  if (nameNorm.includes('prebenjami') || nameNorm.includes('pre-benjami') || nameNorm.includes('pre benjami')) return 'Prebenjamín';
  if (nameNorm.includes('benjami')) return isFem ? 'Benjamín Femenino' : 'Benjamín';
  if (nameNorm.includes('alevi')) return isFem ? 'Alevín Femenino' : 'Alevín';
  if (nameNorm.includes('infantil')) return isFem ? 'Infantil Femenino' : 'Infantil';
  if (nameNorm.includes('cadet') || nameNorm.includes('cadete')) return isFem ? 'Cadete Femenino' : 'Cadete';
  if (nameNorm.includes('juvenil')) return isFem ? 'Juvenil Femenino' : 'Juvenil';
  if (nameNorm.includes('senior femeni') || nameNorm.includes('femeni senior') || nameNorm.includes('femenino senior')) return 'Senior Femenino';
  if (nameNorm.includes('veteran')) return 'Veteranos';

  // 2. Check resolved team
  if (allTeams.length > 0) {
    const compTeam = resolveCompetitionTeam(comp, allTeams);
    if (compTeam) {
      if (compTeam.category) return toCanonicalTeamCategory(compTeam.category);
      const fullCat = getTeamFullCategoryName(compTeam);
      if (fullCat) return toCanonicalTeamCategory(fullCat);
    }
  }

  // 3. Fallback to comp.category or comp.division
  if ((comp as any).category) return toCanonicalTeamCategory((comp as any).category);
  if (comp.division && comp.division.trim() && comp.division !== 'FCF Oficial') {
    return toCanonicalTeamCategory(comp.division);
  }
  if (isFem) return 'Senior Femenino';

  return 'Senior';
};

export const doesCompetitionMatchCategoryFilter = (
  comp: Competition,
  filterId: string,
  categoryOptions: CategoryFilterOption[],
  teams: Team[] = [],
  matches: Match[] = []
): boolean => {
  if (!filterId || filterId === 'ALL') return true;

  const { byId } = getTeamsIndex(teams);
  const resolvedTeam = resolveCompetitionTeam(comp, teams, matches);

  // 1. If filtering by a specific team (team:XYZ)
  if (filterId.startsWith('team:')) {
    const specificTeamId = filterId.replace('team:', '');
    if (resolvedTeam && resolvedTeam.id === specificTeamId) return true;
    if (comp.teamId === specificTeamId) return true;
    if (Array.isArray(comp.participatingTeamIds) && comp.participatingTeamIds.includes(specificTeamId)) return true;
    const compMatches = getMatchesByCompMap(matches).get(comp.id) || [];
    if (compMatches.some(m => m.teamAId === specificTeamId || m.teamBId === specificTeamId)) return true;

    const specificTeam = byId.get(specificTeamId);
    if (specificTeam) {
      const compGroupId = comp.fcfGrupId || (comp as any).grupId;
      if (compGroupId && (specificTeam.fcfGroupId === compGroupId || specificTeam.grupId === compGroupId)) return true;
      if (resolvedTeam) {
        if (resolvedTeam.id === specificTeam.id) return true;
        if (specificTeam.category && resolvedTeam.category &&
            getNormalizedCategoryKey(specificTeam.category) === getNormalizedCategoryKey(resolvedTeam.category) &&
            specificTeam.letter && resolvedTeam.letter &&
            specificTeam.letter.toUpperCase() === resolvedTeam.letter.toUpperCase()) {
          return true;
        }
      }
    }
    return false;
  }

  // 2. Category filtering (e.g. cat:Cadete or Cadete)
  const opt = categoryOptions.find(o => o.id === filterId);
  const targetCategory = opt?.category || filterId.replace(/^cat:/, '');
  if (!targetCategory || targetCategory === 'ALL') return true;

  const filterCatKey = getNormalizedCategoryKey(targetCategory);
  const nameNorm = normalizeCategory(`${comp.name || ''} ${comp.division || ''}`);
  const teamCatNorm = normalizeCategory(resolvedTeam?.category || '');
  const detectedCat = extractCompetitionCategory(comp, teams);
  const detectedCatKey = getNormalizedCategoryKey(detectedCat);
  const compCatKey = (comp as any).category ? getNormalizedCategoryKey((comp as any).category) : '';
  const resolvedTeamCatKey = resolvedTeam ? getNormalizedCategoryKey(resolvedTeam.category || resolvedTeam.name) : '';
  const compTextKey = getNormalizedCategoryKey(`${comp.name || ''} ${comp.division || ''}`);

  const isCompFemale = /femeni|femenino|femenin|dona|dones|chica|chicas|femenina/i.test(
    `${comp.name || ''} ${comp.division || ''} ${(comp as any).category || ''} ${resolvedTeam?.category || ''} ${resolvedTeam?.name || ''} ${detectedCat}`
  );

  // Exact category key match takes highest precedence with strict youth isolation
  if (filterCatKey) {
    if (detectedCatKey === filterCatKey) {
      return true;
    }
    // If the competition is explicitly detected as a youth category (cadete, juvenil, etc.)
    // and the filter is asking for a different category, strictly reject it!
    if (detectedCatKey && detectedCatKey !== 'senior' && detectedCatKey !== 'all' && detectedCatKey !== filterCatKey) {
      return false;
    }
  }

  // Explicit youth & gender category separation:
  if (filterCatKey === 'infantil') {
    if (isCompFemale || detectedCatKey === 'infantil_femenino' || resolvedTeamCatKey === 'infantil_femenino') return false;
    return nameNorm.includes('infantil') || teamCatNorm.includes('infantil') || detectedCatKey === 'infantil';
  }

  if (filterCatKey === 'infantil_femenino') {
    if (!isCompFemale && detectedCatKey !== 'infantil_femenino' && resolvedTeamCatKey !== 'infantil_femenino' && compCatKey !== 'infantil_femenino') return false;
    return (
      detectedCatKey === 'infantil_femenino' ||
      compCatKey === 'infantil_femenino' ||
      resolvedTeamCatKey === 'infantil_femenino' ||
      (nameNorm.includes('infantil') && isCompFemale) ||
      (teamCatNorm.includes('infantil') && isCompFemale)
    );
  }

  if (filterCatKey === 'cadete') {
    if (isCompFemale || detectedCatKey === 'cadete_femenino' || resolvedTeamCatKey === 'cadete_femenino') return false;
    return nameNorm.includes('cadet') || teamCatNorm.includes('cadet') || detectedCatKey === 'cadete';
  }

  if (filterCatKey === 'cadete_femenino') {
    if (!isCompFemale && detectedCatKey !== 'cadete_femenino' && resolvedTeamCatKey !== 'cadete_femenino') return false;
    return (
      detectedCatKey === 'cadete_femenino' ||
      compCatKey === 'cadete_femenino' ||
      resolvedTeamCatKey === 'cadete_femenino' ||
      (nameNorm.includes('cadet') && isCompFemale) ||
      (teamCatNorm.includes('cadet') && isCompFemale)
    );
  }

  if (filterCatKey === 'alevin') {
    if (isCompFemale || detectedCatKey === 'alevin_femenino' || resolvedTeamCatKey === 'alevin_femenino') return false;
    return nameNorm.includes('alevi') || teamCatNorm.includes('alevi') || detectedCatKey === 'alevin';
  }

  if (filterCatKey === 'alevin_femenino') {
    if (!isCompFemale && detectedCatKey !== 'alevin_femenino' && resolvedTeamCatKey !== 'alevin_femenino') return false;
    return (
      detectedCatKey === 'alevin_femenino' ||
      compCatKey === 'alevin_femenino' ||
      resolvedTeamCatKey === 'alevin_femenino' ||
      (nameNorm.includes('alevi') && isCompFemale) ||
      (teamCatNorm.includes('alevi') && isCompFemale)
    );
  }

  if (filterCatKey === 'benjamin') {
    if (isCompFemale || detectedCatKey === 'benjamin_femenino' || resolvedTeamCatKey === 'benjamin_femenino') return false;
    return (
      (nameNorm.includes('benjami') && !nameNorm.includes('prebenjami') && !nameNorm.includes('pre-benjami')) ||
      teamCatNorm.includes('benjami') ||
      detectedCatKey === 'benjamin'
    );
  }

  if (filterCatKey === 'benjamin_femenino') {
    if (!isCompFemale && detectedCatKey !== 'benjamin_femenino' && resolvedTeamCatKey !== 'benjamin_femenino') return false;
    return (
      detectedCatKey === 'benjamin_femenino' ||
      compCatKey === 'benjamin_femenino' ||
      resolvedTeamCatKey === 'benjamin_femenino' ||
      (nameNorm.includes('benjami') && isCompFemale) ||
      (teamCatNorm.includes('benjami') && isCompFemale)
    );
  }

  if (filterCatKey === 'juvenil') {
    if (isCompFemale || detectedCatKey === 'juvenil_femenino' || resolvedTeamCatKey === 'juvenil_femenino') return false;
    return nameNorm.includes('juvenil') || teamCatNorm.includes('juvenil') || detectedCatKey === 'juvenil';
  }

  if (filterCatKey === 'juvenil_femenino') {
    if (!isCompFemale && detectedCatKey !== 'juvenil_femenino' && resolvedTeamCatKey !== 'juvenil_femenino') return false;
    return (
      detectedCatKey === 'juvenil_femenino' ||
      compCatKey === 'juvenil_femenino' ||
      resolvedTeamCatKey === 'juvenil_femenino' ||
      (nameNorm.includes('juvenil') && isCompFemale) ||
      (teamCatNorm.includes('juvenil') && isCompFemale)
    );
  }

  if (filterCatKey === 'prebenjamin') {
    return nameNorm.includes('prebenjami') || nameNorm.includes('pre-benjami') || teamCatNorm.includes('prebenjami') || detectedCatKey === 'prebenjamin';
  }

  if (filterCatKey === 'escoleta') {
    return nameNorm.includes('escoleta') || nameNorm.includes('debutant') || nameNorm.includes('menut') || nameNorm.includes('querubin') || nameNorm.includes('chupetin') || teamCatNorm.includes('escoleta') || detectedCatKey === 'escoleta';
  }

  if (filterCatKey === 'senior_femenino' || filterCatKey === 'femenino') {
    // Female senior: must NOT match youth categories
    const isYouth = nameNorm.includes('infantil') || nameNorm.includes('cadet') || nameNorm.includes('alevi') || nameNorm.includes('benjami') || nameNorm.includes('juvenil') || nameNorm.includes('prebenjami') || nameNorm.includes('escoleta') ||
                    detectedCatKey.includes('infantil') || detectedCatKey.includes('cadete') || detectedCatKey.includes('alevin') || detectedCatKey.includes('benjamin') || detectedCatKey.includes('juvenil');
    if (isYouth) return false;
    return isCompFemale || detectedCatKey === 'senior_femenino' || detectedCatKey === 'femenino';
  }

  if (filterCatKey === 'veteranos') {
    return nameNorm.includes('veteran') || teamCatNorm.includes('veteran') || detectedCatKey === 'veteranos';
  }

  if (filterCatKey === 'senior') {
    const hasYouth = nameNorm.includes('cadet') || nameNorm.includes('juvenil') || nameNorm.includes('infantil') || nameNorm.includes('alevi') || nameNorm.includes('benjami') || nameNorm.includes('prebenjami') || nameNorm.includes('escoleta') ||
                     detectedCatKey.includes('infantil') || detectedCatKey.includes('cadete') || detectedCatKey.includes('alevin') || detectedCatKey.includes('benjamin') || detectedCatKey.includes('juvenil');
    if (hasYouth) return false;
    if (isCompFemale) return false;
    return nameNorm.includes('senior') || nameNorm.includes('preferent') || nameNorm.includes('catalana') || nameNorm.includes('divisio') || teamCatNorm.includes('senior') || detectedCatKey === 'senior';
  }

  // Fallback direct matching
  const normFilter = normalizeCategory(targetCategory);
  return teamCatNorm.includes(normFilter) || nameNorm.includes(normFilter) || detectedCat.toLowerCase().includes(normFilter);
};

export const buildCategoryFilterOptions = (
  teams: Team[],
  t?: (key: any) => string,
  competitions?: Competition[]
): CategoryFilterOption[] => {
  const allTeamsRaw = teams || [];
  // 1. Deduplicate teams by unique ID
  const seenTeamIds = new Set<string>();
  const allTeams: Team[] = [];
  for (const tm of allTeamsRaw) {
    if (tm && tm.id && !seenTeamIds.has(tm.id)) {
      seenTeamIds.add(tm.id);
      allTeams.push(tm);
    }
  }

  const localTeams = allTeams.filter(team => !team.isRival);
  const catMap = new Map<string, Team[]>();

  // Helper to extract canonical category string
  const getTeamCategoryKey = (team: Team): string => {
    if (team.category && team.category.trim()) return toCanonicalTeamCategory(team.category.trim());
    const full = getTeamFullCategoryName(team);
    if (full) return toCanonicalTeamCategory(full);
    const clean = getCleanBaseName(team.name);
    return clean ? toCanonicalTeamCategory(clean) : toCanonicalTeamCategory(team.name);
  };

  // Group local teams by category (guaranteeing no duplicate team IDs within each category)
  localTeams.forEach(team => {
    const cat = getTeamCategoryKey(team);
    if (cat) {
      if (!catMap.has(cat)) catMap.set(cat, []);
      const existingInCat = catMap.get(cat)!;
      if (!existingInCat.some(t => t.id === team.id)) {
        existingInCat.push(team);
      }
    }
  });

  // If competitions are provided, ensure any category present in competitions is represented
  if (competitions && competitions.length > 0) {
    competitions.forEach(comp => {
      const compCat = extractCompetitionCategory(comp, allTeams);
      const canonicalCat = toCanonicalTeamCategory(compCat);
      if (canonicalCat && !catMap.has(canonicalCat)) {
        // Look for any teams (including rivals) matching this category
        const matchingTeams = allTeams.filter(t => doesTeamMatchCategory(t, canonicalCat));
        catMap.set(canonicalCat, matchingTeams);
      }
    });
  }

  const options: CategoryFilterOption[] = [
    {
      id: 'ALL',
      label: t ? (t('allCategories') || t('allTeams') || 'Todas las categorías') : 'Todas las categorías',
      category: 'ALL',
      teamIds: localTeams.map(team => team.id)
    }
  ];

  // Sort categories by default order if available
  const sortedCategories = Array.from(catMap.keys()).sort((a, b) => {
    const keyA = getNormalizedCategoryKey(a);
    const keyB = getNormalizedCategoryKey(b);
    const indexA = DEFAULT_TEAM_CATEGORIES.findIndex(c => getNormalizedCategoryKey(c) === keyA);
    const indexB = DEFAULT_TEAM_CATEGORIES.findIndex(c => getNormalizedCategoryKey(c) === keyB);
    if (indexA !== -1 && indexB !== -1) return indexA - indexB;
    if (indexA !== -1) return -1;
    if (indexB !== -1) return 1;
    return a.localeCompare(b, 'es');
  });

  const seenOptionIds = new Set<string>(['ALL']);

  const addOption = (opt: CategoryFilterOption) => {
    if (!seenOptionIds.has(opt.id)) {
      seenOptionIds.add(opt.id);
      options.push(opt);
    }
  };

  sortedCategories.forEach(catName => {
    const catTeams = catMap.get(catName) || [];
    const localCatTeams = catTeams.filter(t => !t.isRival);

    if (localCatTeams.length === 0) {
      // Category from competitions or rivals only
      addOption({
        id: `cat:${catName}`,
        label: catName,
        category: catName,
        teamIds: catTeams.map(t => t.id)
      });
    } else if (localCatTeams.length === 1) {
      const single = localCatTeams[0];
      const singleLabel = single.letter 
        ? `${catName} ${single.letter.toUpperCase()}` 
        : catName;
      addOption({
        id: `cat:${catName}`,
        label: singleLabel,
        category: catName,
        teamIds: [single.id]
      });
      addOption({
        id: `team:${single.id}`,
        label: singleLabel,
        category: catName,
        teamIds: [single.id]
      });
    } else {
      addOption({
        id: `cat:${catName}`,
        label: `${catName} (${t ? (t('all') || 'Todos') : 'Todos'})`,
        category: catName,
        teamIds: localCatTeams.map(team => team.id)
      });

      localCatTeams.forEach(team => {
        const letterStr = team.letter ? team.letter.toUpperCase() : '';
        let teamLabel = '';
        if (letterStr) {
          teamLabel = `${catName} ${letterStr}`;
        } else {
          const clean = getCleanBaseName(team.name);
          teamLabel = clean && clean.toLowerCase() !== catName.toLowerCase()
            ? `${catName} (${clean})`
            : team.name;
        }

        addOption({
          id: `team:${team.id}`,
          label: teamLabel,
          category: catName,
          teamIds: [team.id]
        });
      });
    }
  });

  return options;
};

export interface Team {
  id: string;
  name: string;
  alias?: string;
  aliases?: string[];
  logoUrl: string;
  primaryColor: string;
  secondaryColor: string;
  isRival?: boolean;
  userId?: string;
  tactics?: { id: string; x: number; y: number; label: string }[];
  tacticsPitchView?: 'half' | 'full';
  tacticsHalf?: { id: string; x: number; y: number; label: string }[];
  tacticsFull?: { id: string; x: number; y: number; label: string }[];
  technicalTeam?: TechnicalMember[];
  isFavorite?: boolean;
  category?: string;
  division?: string;
  letter?: string;
  isFemenino?: boolean;
  venue?: string;
  streetAddress?: string;
  city?: string;
  postalCode?: string;
  province?: string;
  latitude?: number;
  longitude?: number;
  coordinates?: string;
  googleMapsUrl?: string;
  fcfClubId?: string;
  fcfClubCode?: string;
  fcfTeamId?: string;
  codequipo?: string;
  fcfGroupId?: string;
  grupId?: string;
  fcfCompetitionId?: string;
  season?: string;
  avatarDisplayMode?: 'firstName' | 'firstSurname' | 'fullName' | 'alias';
  kits?: any[];
}

export interface MatchEvent {
  id: string;
  matchId: string;
  type: 'GOAL' | 'ASSIST' | 'YELLOW_CARD' | 'RED_CARD' | 'SUB_IN' | 'SUB_OUT' | 'TIMEOUT' | 'SUBSTITUTION' | 'PERIOD_START' | 'PERIOD_END' | 'FOUL' | 'STARTER' | 'CONVOCADO' | 'UNCALLED' | 'BREAK_START' | 'BREAK_END' | 'PENALTY_SHOOTOUT_KICK';
  playerId?: string;
  relatedPlayerId?: string;
  technicalMemberId?: string;
  teamId?: string;
  foulType?: string;
  period: number;
  timestamp: number; // match time in seconds
  realTimestamp: number;
  globalTimestamp?: number; // total time elapsed since start without pauses
  location?: { lat: number; lng: number };
  isStarter?: boolean;
  isCaptain?: boolean;
  isBreak?: boolean;
  duration?: number; // For TIMEOUT duration
  minute?: number;
  playerName?: string;
  dorsal?: string;
  assistPlayerName?: string;
  notes?: string;
}

export type MatchEventType = 'LIGA' | 'AMISTOSO' | 'CAMPEONATO' | 'OTRO';

export interface Formation {
  id: string;
  teamId: string;
  name: string;
  playerIds: string[]; // 5 player IDs
  positions?: { id: string; x: number; y: number; label: string }[];
  pitchView?: 'half' | 'full';
  userId?: string;
}

export interface FcfScorer {
  name: string;
  teamName: string;
  goals: number;
  penalties?: number;
  played?: number;
  teamCode?: string;
  playerCode?: string;
  escudo?: string;
  dorsal?: string | number;
  number?: string | number;
}

export interface FcfStandingRow {
  position: number;
  teamName: string;
  points: number;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDiff: number;
  teamCode?: string;
  clubId?: string;
  escudo?: string;
  promocion?: string;
  sanction?: string | number;
  form?: string[];
}

export interface Competition {
  id: string;
  name: string;
  division?: string; // Territorial division (e.g. Girona (Gir.), Barcelona (BCN), Catalunya)
  stage?: string; // Tournament stage / competitive tier (e.g. Fase Prèvia, Fase Classificatòria, Lliga Regular)
  competitiveDivision?: string;
  category?: string;
  teamId?: string;
  userId: string;
  createdAt: number;
  participatingTeamIds?: string[];
  temporadaId?: string;
  fcfGrupId?: string;
  fcfCompId?: string;
  fcfSeasonId?: string;
  season?: string;
  fcfUrl?: string;
  fcfStandings?: FcfStandingRow[];
  fcfGoleadores?: FcfScorer[];
  lastFcfSync?: number;
  kits?: any[];
}

export type LiveViewLayout = 'A' | 'B' | 'C';

export interface MatchSettings {
  periods: number;
  periodDuration: number; // in minutes
  regularPeriods?: number; // original regular periods, default 2
  overtimePeriods?: number; // number of extra time periods (e.g. 1 or 2)
  overtimeDuration?: number; // in minutes
  regularScoreA?: number; // score at the end of regular time
  regularScoreB?: number; // score at the end of regular time
  maxFouls?: number;
  teamAId?: string;
  teamBId?: string;
}

export interface PenaltyKick {
  id: string;
  teamId: string;
  playerId?: string;
  playerName?: string;
  playerNumber?: number;
  isGoal: boolean;
  kickNumber: number;
  timestamp?: number;
}

export interface PenaltyShootoutState {
  active: boolean;
  scoreA: number;
  scoreB: number;
  kicksA: PenaltyKick[];
  kicksB: PenaltyKick[];
  currentTurnTeamId: string;
  isFinished?: boolean;
  winnerTeamId?: string;
}

export interface Match {
  id: string;
  teamAId: string;
  teamBId: string;
  scoreA: number;
  scoreB: number;
  status: 'SCHEDULED' | 'LIVE' | 'PAUSED' | 'TIMEOUT' | 'FINISHED' | 'REST' | 'POSTPONED';
  isRestDay?: boolean;
  isPostponed?: boolean;
  postponedReason?: string;
  startTime?: number;
  duration: number; // current match time in seconds
  globalDuration: number; // total time elapsed since start without pauses
  events: MatchEvent[];
  lineupA: string[]; // player IDs on pitch
  lineupB: string[]; // player IDs on pitch
  initialLineupA?: string[];
  initialLineupB?: string[];
  settings?: MatchSettings;
  currentPeriod: number;
  location?: string;
  coordinates?: string;
  latitude?: number;
  longitude?: number;
  date?: string; // ISO date string
  time?: string; // HH:MM format
  referee?: string;
  coachingStaff?: string;
  rivalLineupText?: string;
  convocationTime?: string;
  codActa?: string;
  removedPlayers?: string[];
  includedPlayers?: string[];
  captainId?: string;
  playerNumbers?: Record<string, number>;
  eventType: MatchEventType;
  eventTitle?: string;
  competitionId?: string;
  competitionCategory?: string;
  lineup?: string[];
  substitutes?: string[];
  fcfActaId?: string;
  notes?: string;
  venue?: string;
  jornada?: string | number;
  teamAName?: string;
  teamBName?: string;
  globalTimerStarted?: boolean;
  isMyTeamLocal?: boolean;
  swappedSides?: boolean;
  userId?: string;
  tactics?: { id: string; x: number; y: number; label: string }[];
  tacticsPitchView?: 'half' | 'full';
  tacticsHalf?: { id: string; x: number; y: number; label: string }[];
  tacticsFull?: { id: string; x: number; y: number; label: string }[];
  isBreak?: boolean;
  hasExtraTime?: boolean;
  penaltyShootout?: PenaltyShootoutState;
  realClockMarks?: Array<{ time: string; label: string; timestamp: number }>;
  fcfOfficialData?: {
    officialScoreA?: number;
    officialScoreB?: number;
    officialGoals?: Array<{
      minute?: number;
      period?: number;
      scorerName?: string;
      teamName?: string;
      isOwnGoal?: boolean;
      isPenalty?: boolean;
      scoreState?: string;
    }>;
    officialCards?: Array<{
      minute?: number;
      period?: number;
      playerName?: string;
      teamName?: string;
      cardType?: 'YELLOW' | 'RED' | 'BLUE' | 'DOUBLE_YELLOW';
      reason?: string;
    }>;
    jugadores_equipo_local?: Array<any>;
    jugadores_equipo_visitante?: Array<any>;
    tecnicos_equipo_local?: Array<any>;
    tecnicos_equipo_visitante?: Array<any>;
    officialReferees?: string;
    officialActaUrl?: string;
    fcfSyncedAt?: number;
  };
  hasLiveStatsRecorded?: boolean;
  activeDataSource?: 'FCF_OFFICIAL' | 'APP_LIVE' | 'COMBINED';
  googleCalendarEventId?: string;
  fatigueControl?: FatigueControlSettings;
  scheduledRotation?: ScheduledRotationState;
  avatarDisplayMode?: 'firstName' | 'firstSurname' | 'fullName' | 'alias';
}

export interface ScheduledRotationSwap {
  id: string;
  period: number; // 1-indexed period
  timeInPeriodSec: number; // elapsed seconds inside period (e.g. 360 = 6:00)
  absoluteTimeSec: number; // elapsed seconds across full match
  timeFormatted: string; // e.g. '6:00'
  inId: string;
  inLabel: string;
  inRole: string;
  outId: string;
  outLabel: string;
  outRole: string;
  status: 'PENDING' | 'EXECUTED' | 'SKIPPED';
  executedAt?: number;
  source?: 'PLAN' | 'AUTO_RECALC';
}

export interface ScheduledRotationState {
  enabled: boolean; // Auto-sub unattended toggle (ON/OFF in Live)
  intervalMinutes: number; // e.g. 3.0, 3.5, 4.0, 5.0
  baseMethodX: number; // preferred base swap count (1-4)
  autoAdjustSwapCount: boolean; // dynamic swap count per window
  initialStarters: string[]; // 4 chosen outfield starter IDs for 0:00 (Period 1)
  periodStarters?: Record<number, string[]>; // optional 4 chosen outfield starter IDs per period (1-indexed)
  initialGkId?: string; // chosen goalkeeper ID for 0:00 (Period 1)
  periodGkIds?: Record<number, string>; // optional chosen goalkeeper ID per period (1-indexed)
  swaps: ScheduledRotationSwap[];
  lastRecalculatedAt?: number;
  lastRecalcReason?: string;
  lastSwapBatch?: {
    timeFormatted: string;
    period: number;
    swapIds: string[];
    eventIds: string[];
    prevLineup: string[];
    lineupKey: 'lineupA' | 'lineupB';
    prevSwapsSnapshot: ScheduledRotationSwap[];
    executedAt: number;
  };
  updatedAt: number;
}

export type NavPosition = 'bottom' | 'top' | 'left' | 'right' | 'fullscreen';
export type NavButtonPosition = 'bottom-right' | 'bottom-left' | 'top-right' | 'top-left';
export type NavIconScale = 'compact' | 'normal' | 'large';
export type FatigueTrafficLightMode = 'shift' | 'fairplay' | 'mixed';

export interface FatigueControlSettings {
  showFatigueIndicator?: boolean;
  showFairPlayHighlight?: boolean;
  fatigueThresholdMinutes?: number;
  fatigueRedThresholdMinutes?: number;
  minRestSeconds?: number;
  fatigueMode?: FatigueTrafficLightMode;
}

export const getResolvedFatigueRedMinutes = (
  yellowMinutes?: number,
  explicitRedMinutes?: number
): number => {
  const safeYellow = Math.min(15, Math.max(2, Math.round(yellowMinutes ?? 5)));
  if (typeof explicitRedMinutes === 'number' && Number.isFinite(explicitRedMinutes)) {
    return Math.min(20, Math.max(safeYellow + 1, Math.round(explicitRedMinutes)));
  }
  return Math.min(20, safeYellow + Math.max(1, Math.round(safeYellow * 0.4)));
};

export const FATIGUE_PRESETS: Array<{
  id: 'intense' | 'standard' | 'conservative' | 'off';
  label: string;
  subtitle: string;
  settings: Partial<FatigueControlSettings>;
}> = [
  {
    id: 'intense',
    label: 'Intenso',
    subtitle: '3m/4m · 1:00',
    settings: {
      showFatigueIndicator: true,
      showFairPlayHighlight: true,
      fatigueThresholdMinutes: 3,
      fatigueRedThresholdMinutes: 4,
      minRestSeconds: 60,
    },
  },
  {
    id: 'standard',
    label: 'Estándar',
    subtitle: '5m/7m · 1:30',
    settings: {
      showFatigueIndicator: true,
      showFairPlayHighlight: true,
      fatigueThresholdMinutes: 5,
      fatigueRedThresholdMinutes: 7,
      minRestSeconds: 90,
    },
  },
  {
    id: 'conservative',
    label: 'Conservador',
    subtitle: '8m/10m · 2:00',
    settings: {
      showFatigueIndicator: true,
      showFairPlayHighlight: true,
      fatigueThresholdMinutes: 8,
      fatigueRedThresholdMinutes: 10,
      minRestSeconds: 120,
    },
  },
  {
    id: 'off',
    label: 'Apagado',
    subtitle: 'Sin alertas',
    settings: {
      showFatigueIndicator: false,
      showFairPlayHighlight: false,
    },
  },
];

export interface LiveAvatarSettings {
  nameStyle?: 'curved' | 'horizontal' | 'none';
  avatarDisplayMode?: 'firstName' | 'firstSurname' | 'fullName' | 'alias';
  showNumber?: boolean;
  numberPosition?: string;
  numberAngle?: number;
  showEntryCount?: boolean;
  entryCountPosition?: string;
  entryAngle?: number;
  showTimer?: boolean;
  timerPosition?: string;
  timerAngle?: number;
  showCards?: boolean;
  cardsPosition?: string;
  cardsAngle?: number;
  showGoals?: boolean;
  goalsPosition?: string;
  goalsAngle?: number;
  showCaptain?: boolean;
  captainPosition?: string;
  captainAngle?: number;
  showFatigueIndicator?: boolean;
  showFairPlayHighlight?: boolean;
  fatigueThresholdMinutes?: number;
  fatigueRedThresholdMinutes?: number;
  minRestSeconds?: number;
  fatigueMode?: FatigueTrafficLightMode;
  timerDisplayMode?: 'accumulated' | 'shift';
}

export const DEFAULT_LIVE_AVATAR_SETTINGS: LiveAvatarSettings = {
  nameStyle: 'curved',
  avatarDisplayMode: 'fullName',
  showNumber: true,
  numberPosition: 'bottom-left',
  numberAngle: 210, // 7h
  showEntryCount: true,
  entryCountPosition: '10h',
  entryAngle: 300, // 10h
  showTimer: true,
  timerPosition: '5h',
  timerAngle: 150, // 5h
  timerDisplayMode: 'accumulated',
  showCards: true,
  cardsPosition: '12h',
  cardsAngle: 0, // 12h
  showGoals: true,
  goalsPosition: '2h',
  goalsAngle: 60, // 2h
  showCaptain: true,
  captainPosition: '4h',
  captainAngle: 120, // 4h
  showFatigueIndicator: true,
  showFairPlayHighlight: true,
  fatigueThresholdMinutes: 5,
  fatigueRedThresholdMinutes: 7,
  minRestSeconds: 90,
  fatigueMode: 'mixed'
};

export interface DeletedEntityIds {
  matches?: string[];
  competitions?: string[];
  teams?: string[];
  players?: string[];
  formations?: string[];
}

export const getClubShortAlias = (club: { name: string; city?: string }): string => {
  if (!club.name) return '';
  
  const nameClean = club.name.trim();
  const nameUpper = nameClean.toUpperCase();
  let prefix = 'FS';
  
  // 1. Detect prefix accurately - prioritize Escola -> EFS
  if (nameUpper.includes('ESCOLA') || nameUpper.includes('EFS') || nameUpper.includes('E.F.S.')) {
    prefix = 'EFS';
  } else if (nameUpper.includes('CLUB FUTBOL SALA') || nameUpper.includes('CFS') || nameUpper.includes('C.F.S.')) {
    prefix = 'CFS';
  } else if (nameUpper.includes('FUTBOL SALA') || nameUpper.includes('FS') || nameUpper.includes('F.S.')) {
    prefix = 'FS';
  }

  // 2. Identify the city part
  let cityPart = club.city?.trim() || '';
  
  if (!cityPart) {
    // Aggressively clean the name to find the city
    let tempName = nameClean.replace(/[,;."'()]/g, ' ').replace(/\s+/g, ' ').trim();
    
    // Remove ALL known prefix words from the START of the name until we find something else
    let changed = true;
    while (changed) {
      const prev = tempName;
      tempName = tempName.replace(/^(Club|CF|CE|CD|FS|EFS|EF|AE|E\.F\.S\.|F\.S\.|CLUB FUTBOL SALA|ESCOLA DE FUTBOL SALA|ESPORTIU FUTBOL SALA|A\.E\.|CEFS|ESCOLA|DE|FUTBOL|SALA|ESPORTIU|CLUB)\s+/i, '').trim();
      changed = prev !== tempName;
    }
    cityPart = tempName;
  }
  
  // Clean up residual small words from city part
  cityPart = cityPart.replace(/^(de|del|el|la|ls|els|en|na)\s+/i, '').trim();
  
  // 3. Final construction
  if (!cityPart || cityPart.toUpperCase() === prefix || cityPart.length < 2) {
     // Basic cleanup as last resort - include common words in the removal list
     const fallback = nameClean.replace(/^(Club|CF|CE|CD|FS|EFS|EF|AE|E\.F\.S\.|F\.S\.|ESCOLA DE FUTBOL SALA|CLUB FUTBOL SALA|ESCOLA|DE|FUTBOL|SALA|ESPORTIU)\s+/i, '').trim();
     return fallback || nameClean;
  }

  // Capitalize city name properly
  const capitalizedCity = cityPart.split(' ').map(word => {
    if (!word) return '';
    // Handle small words like "de", "del" in the middle of a name
    if (['de', 'del', 'i', 'la', 'el'].includes(word.toLowerCase())) return word.toLowerCase();
    return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
  }).join(' ');

  return `${prefix} ${capitalizedCity}`;
};

export interface ClubProfile {
  id?: string;
  name: string;
  shortName?: string;
  fcfClubCode?: string;
  fcfClubId?: string;
  fcfGrupId?: string;
  fcfRealCode?: string;
  cif?: string;
  foundationYear?: string;
  delegation?: string;
  province?: string;
  city?: string;
  postalCode?: string;
  address?: string;
  venue?: string;
  phone?: string;
  email?: string;
  web?: string;
  president?: string;
  primaryColor?: string;
  secondaryColor?: string;
  logoUrl?: string;
  appIconUrl?: string;
  notes?: string;
  kits?: any[];
  updatedAt?: string;
}

export interface Loan {
  id: string;
  playerId: string;
  type: 'sporadic' | 'seasonal';
  startDate: number;
  remainingMatches?: number; // for sporadic loans
  active: boolean;
}

export interface AppState {
  teams: Team[];
  players: Player[];
  matches: Match[];
  competitions: Competition[];
  history: Match[];
  clubProfile?: ClubProfile;
  formations?: any[];
  deletedEntityIds?: DeletedEntityIds;
  version?: string;
  timestamp?: string;
  settings: {
    lang: string;
    lastBackupDate?: string;
    customFlags?: Record<string, string>;
    pitchColor?: 'blue' | 'green' | 'parquet' | 'black';
    pitchView?: 'full' | 'half';
    pitchRotationDefault?: 0 | 90 | 180 | 270;
    pitchRotationAlternative?: 0 | 90 | 180 | 270;
    eventIconSettings?: Record<string, {
      iconName: string;
      iconColor: string;
      bgColor: string;
    }>;
    navPosition?: NavPosition;
    navButtonPosition?: NavButtonPosition;
    navIconScale?: NavIconScale;
    appIconId?: string;
    customAppIcon?: string;
    liveViewLayout?: any;
    importedFileName?: string;
    liveAvatarSettings?: LiveAvatarSettings;
    clubProfile?: ClubProfile;
  };
  user?: string;
}

export const calculateDefaultConvocationTime = (kickoffTime?: string, offsetMinutes: number = 45): string => {
  if (!kickoffTime || typeof kickoffTime !== 'string') return '';
  const match = kickoffTime.trim().match(/^([01]?\d|2[0-3]):([0-5]\d)/);
  if (!match) return '';
  const hours = parseInt(match[1], 10);
  const minutes = parseInt(match[2], 10);
  let totalMinutes = hours * 60 + minutes - offsetMinutes;
  if (totalMinutes < 0) totalMinutes += 24 * 60;
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
};
