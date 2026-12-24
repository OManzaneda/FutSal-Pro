import {
  ClubProfile,
  Competition,
  Match,
  Player,
  PlayerStatus,
  Team,
  getTeamFullCategoryName,
  getTeamFullLabel,
} from '../types';
import { isTeamInMyClub, resolveTeamSeason } from './loanRules';
import { calculateGlobalStats } from './matchUtils';
import { DuplicatePlayerGroup, findDuplicatePlayerGroups, generateDeterministicFcfId, isRealFcfId } from './playerDeduplication';
import { getCompetitionSeason, resolveSeasonYearFromId } from './seasonUtils';
import {
  detectTechnicalStaffRole,
  extractPlayerNameInfo,
  formatPlayerDisplayName,
} from './teamDeduplication';

export type PlayerStintSource = 'roster' | 'loan' | 'fcf_acta' | 'fcf_scorers' | 'staff_roster';
export type PlayerStintRole =
  | 'my_club'
  | 'loan_in'
  | 'loan_out'
  | 'rival'
  | 'other_club'
  | 'staff_my_club'
  | 'staff_rival'
  | 'staff_other';
export type RivalTransferDirection = 'left_to_rival' | 'joined_from_rival' | 'both';
export type CareerPersonType = 'player' | 'staff' | 'both';

export interface PlayerSeasonStint {
  stintKey: string;
  teamKey: string;
  season: string;
  seasonSort: number;
  teamId?: string;
  teamName: string;
  teamShortLabel: string;
  teamLogo?: string;
  category: string;
  competitionName?: string;
  isMyClub: boolean;
  isRival: boolean;
  isLoan?: boolean;
  loanTypeLabel?: string;
  isTechnicalStaff?: boolean;
  staffRole?: string;
  role: PlayerStintRole;
  roleLabel: string;
  loanDetail?: string;
  sources: PlayerStintSource[];
  dorsal?: number | string;
  status?: PlayerStatus;
  playerRecordId?: string;
  idFcf?: string;
  matchesPlayed: number;
  goals: number;
  assists: number;
  yellowCards: number;
  redCards: number;
  minutesPlayed: number; // seconds
  dismissKey?: string;
  isWeakNameMatch?: boolean;
}

export interface PlayerCareerProfile {
  careerKey: string;
  displayName: string;
  idFcf?: string;
  hasOfficialFcfId: boolean;
  photoUrl?: string;
  position?: string;
  primaryClubPlayer?: Player;
  personType: CareerPersonType;
  hasPlayerHistory: boolean;
  hasTechnicalStaffHistory: boolean;
  staffRoles: string[];
  seasonsCount: number;
  teamsCount: number;
  hasMyClubHistory: boolean;
  hasRivalHistory: boolean;
  hasLoanHistory: boolean;
  hasSameSeasonRivalConflict?: boolean;
  hasWeakRivalMatch?: boolean;
  matchedNames?: string[];
  transferDirection?: RivalTransferDirection | null;
  transitionSummary?: string;
  totalMatches: number;
  totalGoals: number;
  totalAssists: number;
  stints: PlayerSeasonStint[];
}

export interface CareerSameSeasonConflictItem {
  profile: PlayerCareerProfile;
  seasons: string[];
  myClubTeams: string[];
  rivalTeams: string[];
  dismissKeys: string[];
}

export interface CareerWeakMatchItem {
  profile: PlayerCareerProfile;
  rivalStints: PlayerSeasonStint[];
  dismissKeys: string[];
}

export interface CareerDuplicatePairItem {
  profiles: [PlayerCareerProfile, PlayerCareerProfile];
  reason: string;
}

export interface TeamSeasonDiagnosticItem {
  team: Team;
  missingSeason: boolean;
  missingFcfCode: boolean;
  resolvedSeason: string;
}

export interface CompetitionSyncDiagnosticItem {
  competition: Competition;
  reason: string;
  hasScorers: boolean;
  lastSyncDate?: string;
}

export interface CareerDiagnosticsReport {
  sameSeasonConflicts: CareerSameSeasonConflictItem[];
  weakRivalMatches: CareerWeakMatchItem[];
  duplicatePlayerGroupsLocal: DuplicatePlayerGroup[];
  duplicatePlayerGroupsRival: DuplicatePlayerGroup[];
  possibleDuplicateCareers: CareerDuplicatePairItem[];
  teamsMissingMetadata: TeamSeasonDiagnosticItem[];
  staleCompetitions: CompetitionSyncDiagnosticItem[];
  totalIssuesCount: number;
}

const DISMISSED_LINKS_STORAGE_KEY = 'futsal_dismissed_rival_history_links_v1';

export const loadDismissedHistoryLinks = (): string[] => {
  try {
    const raw = localStorage.getItem(DISMISSED_LINKS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
};

export const saveDismissedHistoryLinks = (keys: string[]): void => {
  try {
    localStorage.setItem(DISMISSED_LINKS_STORAGE_KEY, JSON.stringify(Array.from(new Set(keys))));
  } catch {
    // Ignore storage quota errors
  }
};

const normalizeSimple = (str?: string): string => {
  return (str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '');
};

const parseSeasonSortYear = (season?: string): number => {
  const m = String(season || '').match(/(\d{4})/);
  return m ? parseInt(m[1], 10) : 2026;
};

export const resolveMatchSeasonString = (
  match: Match,
  teams: Team[] = [],
  competitions: Competition[] = [],
  allMatches: Match[] = []
): string => {
  if (match.competitionId) {
    const comp = competitions.find((c) => c.id === match.competitionId);
    if (comp) {
      return resolveSeasonYearFromId(getCompetitionSeason(comp, teams, allMatches));
    }
  }
  const teamA = teams.find((t) => t.id === match.teamAId);
  if (teamA?.season) return resolveSeasonYearFromId(teamA.season);
  const teamB = teams.find((t) => t.id === match.teamBId);
  if (teamB?.season) return resolveSeasonYearFromId(teamB.season);

  if (match.date) {
    const d = new Date(match.date);
    if (!isNaN(d.getTime())) {
      const y = d.getFullYear();
      const month = d.getMonth();
      const startYear = month >= 6 ? y : y - 1;
      return `${startYear}-${startYear + 1}`;
    }
  }
  return '2026-2027';
};

const isNonDeterministicFcfId = (idFcf?: string, name?: string): boolean => {
  if (!isRealFcfId(idFcf)) return false;
  const trimmed = String(idFcf).trim();
  if (name) {
    const det = generateDeterministicFcfId(name);
    if (trimmed === det) return false;
  }
  return true;
};

/**
 * Comprueba de forma estricta si dos registros corresponden a la misma persona física,
 * evitando falsos positivos entre homónimos parciales o hermanos en equipos rivales.
 */
export const areHistoryIdentitiesMatching = (
  a: { name?: string; idFcf?: string },
  b: { name?: string; idFcf?: string }
): boolean => {
  if (!a?.name || !b?.name) return false;

  const aFcf = isRealFcfId(a.idFcf) ? String(a.idFcf).trim() : '';
  const bFcf = isRealFcfId(b.idFcf) ? String(b.idFcf).trim() : '';

  // GOLDEN RULE: If both have official real FCF IDs, they must match exactly. If different, they are definitely different players.
  if (aFcf && bFcf) {
    return aFcf === bFcf;
  }

  // If one has an FCF ID and the other doesn't, require strict surname match to prevent false merges
  if ((aFcf && !bFcf) || (!aFcf && bFcf)) {
    const infoA = extractPlayerNameInfo(a.name);
    const infoB = extractPlayerNameInfo(b.name);
    if (infoA.tokens.length >= 3 && infoB.tokens.length >= 3) {
      const sortedA = [...infoA.tokens].sort().join('_');
      const sortedB = [...infoB.tokens].sort().join('_');
      if (sortedA === sortedB) return true;
    }
    if (!infoA.firstName || !infoB.firstName || infoA.firstName !== infoB.firstName) return false;
    if (infoA.surnames.length === 0 || infoB.surnames.length === 0) return false;
    if (infoA.surnames.length >= 2 && infoB.surnames.length >= 2) {
      return infoA.surnames[0] === infoB.surnames[0] && infoA.surnames[1] === infoB.surnames[1];
    }
    return infoA.surnames[0] === infoB.surnames[0];
  }

  const infoA = extractPlayerNameInfo(a.name);
  const infoB = extractPlayerNameInfo(b.name);

  // Require at least firstName + matching surnames
  if (infoA.tokens.length < 2 || infoB.tokens.length < 2) {
    return false;
  }

  // Handle "SURNAME1 SURNAME2 NAME" (no comma) vs "NAME SURNAME1 SURNAME2"
  if (infoA.tokens.length >= 3 && infoB.tokens.length >= 3) {
    const sortedA = [...infoA.tokens].sort().join('_');
    const sortedB = [...infoB.tokens].sort().join('_');
    if (sortedA === sortedB) return true;
  }

  if (!infoA.firstName || !infoB.firstName || infoA.firstName !== infoB.firstName) {
    return false;
  }

  if (infoA.surnames.length === 0 || infoB.surnames.length === 0) return false;
  if (infoA.surnames.length >= 2 && infoB.surnames.length >= 2) {
    const setB = new Set(infoB.surnames);
    return infoA.surnames.length === infoB.surnames.length && infoA.surnames.every((sur) => setB.has(sur));
  }
  const shorter = infoA.surnames.length <= infoB.surnames.length ? infoA.surnames : infoB.surnames;
  const longerSet = new Set(infoA.surnames.length <= infoB.surnames.length ? infoB.surnames : infoA.surnames);

  return shorter.every((sur) => longerSet.has(sur));
};

const extractTeamLetterSuffix = (name?: string): string => {
  if (!name) return '';
  const cleaned = name
    .toUpperCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/["'()[\]]/g, ' ')
    .trim();
  const m = cleaned.match(/(?:^|\s|-)([A-F])$/);
  return m ? m[1] : '';
};

const areTeamLettersCompatible = (nameA?: string, nameB?: string): boolean => {
  const letterA = extractTeamLetterSuffix(nameA);
  const letterB = extractTeamLetterSuffix(nameB);
  if (letterA && letterB) return letterA === letterB;
  // Prevent matching "Club Futsal" (usually Team A) with "Club Futsal B/C/D"
  if ((letterA && letterA !== 'A' && !letterB) || (letterB && letterB !== 'A' && !letterA)) {
    return false;
  }
  return true;
};

const findTeamForScorerRow = (
  teamName: string,
  teamCode: string | undefined,
  season: string,
  teams: Team[],
  getTeamSeason: (t: Team) => string
): Team | undefined => {
  if (teamCode) {
    const byCode = teams.find(
      (t) =>
        (String(t.fcfTeamId || '') === String(teamCode) ||
          String(t.codequipo || '') === String(teamCode)) &&
        getTeamSeason(t) === season
    );
    if (byCode) return byCode;
  }

  const normScorerTeam = normalizeSimple(teamName);
  if (!normScorerTeam) return undefined;

  const sameSeasonTeams = teams.filter((t) => getTeamSeason(t) === season);

  // 1. Exact normalized match (respecting team letter)
  const exactMatch = sameSeasonTeams.find((t) => {
    if (!areTeamLettersCompatible(t.name, teamName)) return false;
    const normT = normalizeSimple(t.name);
    const normAlias = normalizeSimple(t.alias);
    return normT === normScorerTeam || (Boolean(normAlias) && normAlias === normScorerTeam);
  });
  if (exactMatch) return exactMatch;

  // 2. Conservative substring match only when letters are compatible and names are long enough
  return sameSeasonTeams.find((t) => {
    if (!areTeamLettersCompatible(t.name, teamName)) return false;
    const normT = normalizeSimple(t.name);
    return (
      (normT.length >= 8 && normScorerTeam.includes(normT)) ||
      (normScorerTeam.length >= 8 && normT.includes(normScorerTeam))
    );
  });
};

interface InternalStint extends PlayerSeasonStint {
  _matchIdsCounted: Set<string>;
  _actaMatches: number;
  _actaGoals: number;
  _actaYellows: number;
  _actaReds: number;
}

interface InternalBucket {
  careerKey: string;
  names: string[];
  strictFcfIds: Set<string>;
  surnameLists: string[][];
  isMyClubSeen: boolean;
  teamKeysSeen: Set<string>;
  photoUrl?: string;
  position?: string;
  primaryClubPlayer?: Player;
  stintsMap: Map<string, InternalStint>;
}

const isGenericOrInvalidStaffName = (name?: string): boolean => {
  if (!name) return true;
  const trimmed = name.trim();
  if (trimmed.length < 3) return true;
  const norm = trimmed
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!norm) return true;
  if (/^(entrenador|entrenadora|primer entrenador|segundo entrenador|segon entrenador|coach|dt|mister|delegado|delegada|delegat|delegat de camp|delegat de club|auxiliar|cuerpo tecnico|cos tecnic|staff|tecnico|tecnic|preparador|preparador fisico|preparador fisic|fisioterapeuta|fisio|medico|metge|arbitre|arbitro|sin nombre|desconegut|desconocido|n a)$/i.test(norm)) {
    return true;
  }
  const tokens = norm.split(' ').filter(Boolean);
  return tokens.length < 2;
};

const getTeamIdentityKey = (team?: Team | null, fallbackName?: string): string => {
  if (team) {
    const fcfCode = String(team.fcfTeamId || team.codequipo || '').trim();
    if (fcfCode && !/name_comp|friendly|match/i.test(fcfCode)) {
      return `fcf_${fcfCode}`;
    }
    return `team_${team.id}`;
  }
  return `name_${normalizeSimple(fallbackName || 'equipo')}`;
};

export interface BuildPlayerHistoryInput {
  players: Player[];
  teams: Team[];
  competitions: Competition[];
  matches: Match[];
  clubProfile?: ClubProfile | null;
  dismissedKeys?: string[];
  precomputedGlobalStats?: Record<string, any>;
}

/**
 * Construye el historial completo por temporada de todos los jugadores registrados en
 * plantillas, cesiones, actas FCF de partidos y goleadores FCF, detectando automáticamente
 * traspasos o cambios entre tu club y equipos rivales entre temporadas.
 */
export const buildAllPlayerCareerProfiles = ({
  players = [],
  teams = [],
  competitions = [],
  matches = [],
  clubProfile = null,
  dismissedKeys = [],
  precomputedGlobalStats,
}: BuildPlayerHistoryInput): PlayerCareerProfile[] => {
  const dismissedSet = new Set(dismissedKeys);
  const safePlayers = Array.isArray(players) ? players.filter((p) => p && !p.id?.startsWith('origin_virtual_')) : [];
  const safeTeams = Array.isArray(teams) ? teams : [];
  const safeCompetitions = Array.isArray(competitions) ? competitions : [];
  const safeMatches = Array.isArray(matches) ? matches : [];

  // Precompute live+acta stats per player.id across all matches (or reuse precomputed)
  const globalStatsAll = precomputedGlobalStats || calculateGlobalStats(safeMatches, safePlayers, safeTeams);

  // Pre-build O(1) lookup indices for teams, competitions, and matches
  const teamById = new Map<string, Team>(safeTeams.map((t) => [t.id, t]));
  const compById = new Map<string, Competition>(safeCompetitions.map((c) => [c.id, c]));
  const compByTeamId = new Map<string, Competition>();
  for (const c of safeCompetitions) {
    if (c.teamId && !compByTeamId.has(c.teamId)) compByTeamId.set(c.teamId, c);
    if (Array.isArray(c.participatingTeamIds)) {
      for (const tid of c.participatingTeamIds) {
        if (!compByTeamId.has(tid)) compByTeamId.set(tid, c);
      }
    }
  }
  const matchesByTeamId = new Map<string, Match[]>();
  for (const m of safeMatches) {
    if (m.teamAId) {
      let arr = matchesByTeamId.get(m.teamAId);
      if (!arr) { arr = []; matchesByTeamId.set(m.teamAId, arr); }
      arr.push(m);
    }
    if (m.teamBId && m.teamBId !== m.teamAId) {
      let arr = matchesByTeamId.get(m.teamBId);
      if (!arr) { arr = []; matchesByTeamId.set(m.teamBId, arr); }
      arr.push(m);
    }
  }
  const teamSeasonCache = new Map<string, string>();
  const getTeamSeasonCached = (team: Team): string => {
    let s = teamSeasonCache.get(team.id);
    if (!s) {
      s = resolveTeamSeason(team, safeCompetitions, matchesByTeamId.get(team.id) || []);
      teamSeasonCache.set(team.id, s);
    }
    return s;
  };
  const teamMyClubCache = new Map<string, boolean>();
  const isMyClubCached = (team: Team): boolean => {
    let v = teamMyClubCache.get(team.id);
    if (v === undefined) {
      v = isTeamInMyClub(team, clubProfile);
      teamMyClubCache.set(team.id, v);
    }
    return v;
  };
  const hasConfiguredClubProfile = Boolean(
    clubProfile?.name ||
    clubProfile?.shortName ||
    clubProfile?.fcfClubCode ||
    clubProfile?.fcfClubId ||
    clubProfile?.fcfRealCode
  );
  const isNameOwnedByMyClub = (teamName?: string): boolean => {
    if (!hasConfiguredClubProfile || !teamName) return false;
    return isTeamInMyClub(
      {
        id: 'probe_team',
        name: teamName,
        isRival: false,
        logoUrl: '',
        primaryColor: '',
        secondaryColor: '',
      } as Team,
      clubProfile
    );
  };

  // Indexed scorer-team resolution cache
  const teamsByFcfCode = new Map<string, Team[]>();
  for (const t of safeTeams) {
    const code1 = t.fcfTeamId ? String(t.fcfTeamId) : '';
    const code2 = t.codequipo ? String(t.codequipo) : '';
    if (code1) {
      let arr = teamsByFcfCode.get(code1);
      if (!arr) { arr = []; teamsByFcfCode.set(code1, arr); }
      arr.push(t);
    }
    if (code2 && code2 !== code1) {
      let arr = teamsByFcfCode.get(code2);
      if (!arr) { arr = []; teamsByFcfCode.set(code2, arr); }
      arr.push(t);
    }
  }
  const scorerTeamCache = new Map<string, Team | undefined>();
  const findTeamForScorerRowCached = (teamName: string, teamCode: string | undefined, season: string): Team | undefined => {
    const cacheKey = `${season}::${teamCode || ''}::${teamName}`;
    if (scorerTeamCache.has(cacheKey)) return scorerTeamCache.get(cacheKey);
    let found: Team | undefined;
    if (teamCode) {
      const codeCandidates = teamsByFcfCode.get(String(teamCode));
      if (codeCandidates) {
        found = codeCandidates.find((t) => getTeamSeasonCached(t) === season);
      }
    }
    if (!found) {
      found = findTeamForScorerRow(teamName, teamCode, season, safeTeams, getTeamSeasonCached);
    }
    scorerTeamCache.set(cacheKey, found);
    return found;
  };

  const buckets: InternalBucket[] = [];
  const bucketByStrictFcf = new Map<string, InternalBucket>();
  const bucketsBySortedTokens = new Map<string, InternalBucket[]>();
  const bucketsByFirstAndSurname = new Map<string, InternalBucket[]>();
  const bucketPrimaryInfoMap = new Map<InternalBucket, ReturnType<typeof extractPlayerNameInfo>>();

  const indexBucket = (bucket: InternalBucket, info: ReturnType<typeof extractPlayerNameInfo>, strictFcf: string) => {
    if (strictFcf) bucketByStrictFcf.set(strictFcf, bucket);
    if (info.tokens.length >= 3) {
      const sortedKey = [...info.tokens].sort().join('_');
      let list = bucketsBySortedTokens.get(sortedKey);
      if (!list) {
        list = [];
        bucketsBySortedTokens.set(sortedKey, list);
      }
      if (!list.includes(bucket)) list.push(bucket);
    }
    if (info.tokens.length >= 2 && info.firstName && info.surnames.length > 0) {
      for (const sur of info.surnames) {
        const key = `${info.firstName}::${sur}`;
        let list = bucketsByFirstAndSurname.get(key);
        if (!list) {
          list = [];
          bucketsByFirstAndSurname.set(key, list);
        }
        if (!list.includes(bucket)) list.push(bucket);
      }
    }
  };

  const areSurnamesCompatibleWithBucket = (
    bucket: InternalBucket,
    incomingSurnames: string[],
    sameClubOrTeam: boolean
  ): boolean => {
    if (incomingSurnames.length === 0) return false;
    for (const existingSurnames of bucket.surnameLists) {
      if (existingSurnames.length === 0) continue;
      if (existingSurnames.length >= 2 && incomingSurnames.length >= 2) {
        // Both have 2+ surnames: every surname must match so "Garcia Lopez" never merges with "Garcia Perez"
        const existingSet = new Set(existingSurnames);
        if (
          existingSurnames.length !== incomingSurnames.length ||
          !incomingSurnames.every((s) => existingSet.has(s))
        ) {
          return false;
        }
      } else {
        // One has 1 surname, the other has 1 or 2+ surnames
        const shorter = existingSurnames.length <= incomingSurnames.length ? existingSurnames : incomingSurnames;
        const longerSet = new Set(existingSurnames.length <= incomingSurnames.length ? incomingSurnames : existingSurnames);
        if (!shorter.every((s) => longerSet.has(s))) {
          return false;
        }
        // If lengths differ (1 surname vs 2+ surnames), only allow merging without FCF ID within same club/team
        if (existingSurnames.length !== incomingSurnames.length && !sameClubOrTeam) {
          return false;
        }
      }
    }
    return true;
  };

  const findOrCreateBucket = (identity: {
    name: string;
    idFcf?: string;
    teamKey?: string;
    isMyClub?: boolean;
  }): InternalBucket => {
    const cleanName = formatPlayerDisplayName(identity.name) || identity.name.trim();
    const strictFcf = isNonDeterministicFcfId(identity.idFcf, cleanName) ? String(identity.idFcf).trim() : '';
    const info = extractPlayerNameInfo(cleanName);
    const incomingTeamKey = identity.teamKey || '';
    const incomingMyClub = Boolean(identity.isMyClub);

    const attachToBucket = (b: InternalBucket): InternalBucket => {
      if (!b.names.includes(cleanName)) b.names.push(cleanName);
      if (strictFcf) {
        b.strictFcfIds.add(strictFcf);
        bucketByStrictFcf.set(strictFcf, b);
      }
      if (info.surnames.length > 0) {
        const keyStr = info.surnames.join(' ');
        if (!b.surnameLists.some((arr) => arr.join(' ') === keyStr)) {
          b.surnameLists.push(info.surnames);
          indexBucket(b, info, strictFcf);
        }
      }
      if (incomingMyClub) b.isMyClubSeen = true;
      if (incomingTeamKey) b.teamKeysSeen.add(incomingTeamKey);
      return b;
    };

    // 1. O(1) lookup by strict official FCF ID (Golden Rule)
    if (strictFcf) {
      const existingByFcf = bucketByStrictFcf.get(strictFcf);
      if (existingByFcf) {
        return attachToBucket(existingByFcf);
      }
    }

    // 2. O(1) lookup by exact sorted full-token set (handles "GARCIA LOPEZ MARC" vs "Marc Garcia Lopez")
    if (info.tokens.length >= 3) {
      const sortedKey = [...info.tokens].sort().join('_');
      const sortedCandidates = bucketsBySortedTokens.get(sortedKey);
      if (sortedCandidates) {
        for (const b of sortedCandidates) {
          const bStrictFcf = b.strictFcfIds.size > 0 ? b.strictFcfIds.values().next().value : undefined;
          if (strictFcf && bStrictFcf && strictFcf !== bStrictFcf) continue;
          return attachToBucket(b);
        }
      }
    }

    // 3. O(1) candidate narrow-down by (firstName, surname) with strict surname-conflict prevention
    if (info.tokens.length >= 2 && info.firstName && info.surnames.length > 0) {
      const candidateKey = `${info.firstName}::${info.surnames[0]}`;
      const candidates = bucketsByFirstAndSurname.get(candidateKey);
      if (candidates) {
        for (const b of candidates) {
          const bStrictFcf = b.strictFcfIds.size > 0 ? b.strictFcfIds.values().next().value : undefined;
          // If both have distinct strict FCF IDs, they cannot match
          if (strictFcf && bStrictFcf && strictFcf !== bStrictFcf) continue;
          const bInfo = bucketPrimaryInfoMap.get(b);
          if (bInfo && bInfo.tokens.length >= 2 && bInfo.firstName === info.firstName && bInfo.surnames.length > 0) {
            const sameClubOrTeam =
              (incomingTeamKey !== '' && b.teamKeysSeen.has(incomingTeamKey)) ||
              (incomingMyClub && b.isMyClubSeen);
            if (areSurnamesCompatibleWithBucket(b, info.surnames, sameClubOrTeam)) {
              return attachToBucket(b);
            }
          }
        }
      }
    }

    const keyBase = strictFcf ? `fcf_${strictFcf}` : `name_${info.tokens.join('_') || normalizeSimple(cleanName)}`;
    const bucket: InternalBucket = {
      careerKey: `${keyBase}_${buckets.length}`,
      names: [cleanName],
      strictFcfIds: new Set(strictFcf ? [strictFcf] : []),
      surnameLists: info.surnames.length > 0 ? [info.surnames] : [],
      isMyClubSeen: incomingMyClub,
      teamKeysSeen: new Set(incomingTeamKey ? [incomingTeamKey] : []),
      stintsMap: new Map(),
    };
    buckets.push(bucket);
    bucketPrimaryInfoMap.set(bucket, info);
    indexBucket(bucket, info, strictFcf);
    return bucket;
  };

  const upsertStint = (
    bucket: InternalBucket,
    season: string,
    teamKey: string,
    params: {
      team?: Team | null;
      teamName: string;
      teamLogo?: string;
      category: string;
      competitionName?: string;
      isMyClub: boolean;
      isRival: boolean;
      isLoan?: boolean;
      loanTypeLabel?: string;
      isTechnicalStaff?: boolean;
      staffRole?: string;
      role: PlayerStintRole;
      roleLabel: string;
      loanDetail?: string;
      source: PlayerStintSource;
      dorsal?: number | string;
      status?: PlayerStatus;
      playerRecordId?: string;
      idFcf?: string;
      matchesPlayed?: number;
      goals?: number;
      assists?: number;
      yellowCards?: number;
      redCards?: number;
      minutesPlayed?: number;
      matchIdToCount?: string;
    }
  ) => {
    const mapKey = `${season}__${teamKey}__${params.isTechnicalStaff ? 'staff' : 'player'}`;
    const nameHashForDismiss = extractPlayerNameInfo(bucket.names[0] || params.teamName).tokens.join('_') || normalizeSimple(bucket.names[0]);
    const dismissKey = `${nameHashForDismiss}::${teamKey}::${season}`;
    if (!params.isMyClub && dismissedSet.has(dismissKey)) {
      return;
    }

    const existing = bucket.stintsMap.get(mapKey);
    if (!existing) {
      const matchSet = new Set<string>();
      if (params.matchIdToCount) matchSet.add(params.matchIdToCount);
      bucket.stintsMap.set(mapKey, {
        stintKey: mapKey,
        teamKey,
        season,
        seasonSort: parseSeasonSortYear(season),
        teamId: params.team?.id,
        teamName: params.teamName,
        teamShortLabel: params.team ? getTeamFullLabel(params.team) : params.teamName,
        teamLogo: params.teamLogo || params.team?.logoUrl,
        category: params.category || 'Sin categoría',
        competitionName: params.competitionName,
        isMyClub: params.isMyClub,
        isRival: params.isRival,
        isLoan: params.isLoan,
        loanTypeLabel: params.loanTypeLabel,
        isTechnicalStaff: params.isTechnicalStaff,
        staffRole: params.staffRole,
        role: params.role,
        roleLabel: params.roleLabel,
        loanDetail: params.loanDetail,
        sources: [params.source],
        dorsal: params.dorsal,
        status: params.status,
        playerRecordId: params.playerRecordId,
        idFcf: params.idFcf,
        matchesPlayed: params.matchesPlayed || 0,
        goals: params.goals || 0,
        assists: params.assists || 0,
        yellowCards: params.yellowCards || 0,
        redCards: params.redCards || 0,
        minutesPlayed: params.minutesPlayed || 0,
        dismissKey: !params.isMyClub ? dismissKey : undefined,
        _matchIdsCounted: matchSet,
        _actaMatches: params.source === 'fcf_acta' ? (params.matchesPlayed || 1) : 0,
        _actaGoals: params.source === 'fcf_acta' ? (params.goals || 0) : 0,
        _actaYellows: params.source === 'fcf_acta' ? (params.yellowCards || 0) : 0,
        _actaReds: params.source === 'fcf_acta' ? (params.redCards || 0) : 0,
      });
      return;
    }

    if (!existing.sources.includes(params.source)) {
      existing.sources.push(params.source);
    }
    if (params.team?.id && !existing.teamId) existing.teamId = params.team.id;
    if (params.teamLogo && !existing.teamLogo) existing.teamLogo = params.teamLogo;
    if (params.competitionName && !existing.competitionName) existing.competitionName = params.competitionName;
    if (params.dorsal !== undefined && params.dorsal !== '' && (!existing.dorsal || existing.dorsal === 0)) {
      existing.dorsal = params.dorsal;
    }
    if (params.playerRecordId && !existing.playerRecordId) {
      existing.playerRecordId = params.playerRecordId;
    }
    if (params.isLoan) {
      existing.isLoan = true;
      if (params.loanTypeLabel) existing.loanTypeLabel = params.loanTypeLabel;
    }
    if (params.staffRole && (!existing.staffRole || existing.staffRole === 'Cuerpo Técnico')) {
      existing.staffRole = params.staffRole;
      existing.roleLabel = params.roleLabel;
    }
    if (params.source === 'roster' || params.source === 'loan' || params.source === 'staff_roster') {
      existing.role = params.role;
      existing.roleLabel = params.roleLabel;
      existing.loanDetail = params.loanDetail || existing.loanDetail;
      existing.status = params.status;
      existing.matchesPlayed = Math.max(existing.matchesPlayed, params.matchesPlayed || 0);
      existing.goals = Math.max(existing.goals, params.goals || 0);
      existing.assists = Math.max(existing.assists, params.assists || 0);
      existing.yellowCards = Math.max(existing.yellowCards, params.yellowCards || 0);
      existing.redCards = Math.max(existing.redCards, params.redCards || 0);
      existing.minutesPlayed = Math.max(existing.minutesPlayed, params.minutesPlayed || 0);
    } else if (params.source === 'fcf_acta' && params.matchIdToCount) {
      if (!existing._matchIdsCounted.has(params.matchIdToCount)) {
        existing._matchIdsCounted.add(params.matchIdToCount);
        existing._actaMatches += params.matchesPlayed || 1;
        existing._actaGoals += params.goals || 0;
        existing._actaYellows += params.yellowCards || 0;
        existing._actaReds += params.redCards || 0;
        existing.matchesPlayed = Math.max(existing.matchesPlayed, existing._actaMatches);
        existing.goals = Math.max(existing.goals, existing._actaGoals);
        existing.yellowCards = Math.max(existing.yellowCards, existing._actaYellows);
        existing.redCards = Math.max(existing.redCards, existing._actaReds);
      }
    } else if (params.source === 'fcf_scorers') {
      existing.goals = Math.max(existing.goals, params.goals || 0);
      existing.matchesPlayed = Math.max(existing.matchesPlayed, params.matchesPlayed || 0);
    }
  };

  // 1. Ingest all roster & loan Player records
  for (const p of safePlayers) {
    if (!p?.name) continue;
    const team = teamById.get(p.teamId);
    if (!team) continue;

    const myClub = isMyClubCached(team);
    const tKey = getTeamIdentityKey(team);
    const bucket = findOrCreateBucket({ name: p.name, idFcf: p.idFcf, teamKey: tKey, isMyClub: myClub });
    const isRivalTeam = Boolean(team.isRival || !myClub);

    if (p.photoUrl && (!bucket.photoUrl || myClub)) {
      bucket.photoUrl = p.photoUrl;
    }
    if (p.position && (!bucket.position || myClub)) {
      bucket.position = p.position;
    }
    if (myClub) {
      if (!bucket.primaryClubPlayer || (p.status === 'squad' && bucket.primaryClubPlayer.status !== 'squad')) {
        bucket.primaryClubPlayer = p;
      }
    }

    const season = getTeamSeasonCached(team);
    const linkedComp = compByTeamId.get(team.id);
    const isLoanedIn = Boolean(p.originalTeamId && p.originalTeamId !== p.teamId && (p.status === 'loan_season' || p.status === 'loan_temporary' || p.status === 'loan_available'));
    const origTeam = p.originalTeamId ? teamById.get(p.originalTeamId) : undefined;

    let role: PlayerStintRole = myClub ? 'my_club' : team.isRival ? 'rival' : 'other_club';
    let roleLabel = myClub ? 'Plantilla (Mi Club)' : team.isRival ? 'Equipo Rival' : 'Otro Club';
    let loanDetail: string | undefined;
    let isLoanFlag = false;
    let loanTypeLabel: string | undefined;

    if (myClub && isLoanedIn) {
      role = 'loan_in';
      isLoanFlag = true;
      loanTypeLabel =
        p.status === 'loan_season'
          ? 'Cesión Temporada'
          : p.status === 'loan_temporary'
            ? 'Cesión Puntual'
            : 'Cesión Disponible';
      roleLabel = loanTypeLabel;
      if (origTeam) {
        loanDetail = `Cedido desde ${getTeamFullCategoryName(origTeam) || origTeam.name}`;
      }
    } else if (myClub && p.status === 'return_available') {
      roleLabel = 'Plantilla Base';
      loanDetail = 'Devolución disponible';
    }

    const pStat = globalStatsAll[p.id];
    const matchesPlayed = Math.max(pStat?.matchesPlayed || 0, p.stats?.matchesPlayed || 0);
    const goals = Math.max(pStat?.goals || 0, p.stats?.goals || 0);
    const assists = Math.max(pStat?.assists || 0, p.stats?.assists || 0);
    const yellowCards = Math.max(pStat?.yellowCards || 0, p.stats?.yellowCards || 0);
    const redCards = Math.max(pStat?.redCards || 0, p.stats?.redCards || 0);
    const minutesPlayed = Math.max(pStat?.minutesPlayed || 0, p.stats?.minutesPlayed || 0);

    upsertStint(bucket, season, getTeamIdentityKey(team), {
      team,
      teamName: team.name,
      category: getTeamFullCategoryName(team) || team.category || 'Sin categoría',
      competitionName: linkedComp?.name,
      isMyClub: myClub,
      isRival: isRivalTeam,
      isLoan: isLoanFlag,
      loanTypeLabel,
      isTechnicalStaff: false,
      role,
      roleLabel,
      loanDetail,
      source: isLoanedIn ? 'loan' : 'roster',
      dorsal: p.number,
      status: p.status,
      playerRecordId: p.id,
      idFcf: p.idFcf,
      matchesPlayed,
      goals,
      assists,
      yellowCards,
      redCards,
      minutesPlayed,
    });
  }

  // 1B. Ingest Technical Staff from teams (Mi Club & Rivales)
  for (const team of safeTeams) {
    const staffList = Array.isArray(team.technicalTeam) ? team.technicalTeam : [];
    if (staffList.length === 0) continue;

    const myClub = isMyClubCached(team);
    const isRivalTeam = Boolean(team.isRival || !myClub);
    const season = getTeamSeasonCached(team);
    const linkedComp = compByTeamId.get(team.id);
    const teamMatches = matchesByTeamId.get(team.id) || [];

    for (const member of staffList) {
      if (!member?.name) continue;
      const detected = detectTechnicalStaffRole(member.name, member.role);
      const rawClean = detected.cleanName || member.name;
      if (isGenericOrInvalidStaffName(rawClean)) continue;
      const fmtName = formatPlayerDisplayName(rawClean) || rawClean.trim();
      if (isGenericOrInvalidStaffName(fmtName)) continue;

      const staffRole = (member.role && !isGenericOrInvalidStaffName(`${member.role} dummy`) ? member.role.trim() : '') || detected.role || 'Cuerpo Técnico';
      const bucket = findOrCreateBucket({ name: fmtName, teamKey: getTeamIdentityKey(team), isMyClub: myClub });
      if (member.photoUrl && (!bucket.photoUrl || myClub)) {
        bucket.photoUrl = member.photoUrl;
      }

      // Count finished matches coached (from match.coachingStaff) and live card events referencing member.id
      let coachedMatches = 0;
      let staffYellows = 0;
      let staffReds = 0;
      const fmtLower = fmtName.toLowerCase();
      const rawCleanLower = rawClean.toLowerCase();
      const memberIdLower = member.id ? member.id.toLowerCase() : '';
      for (const m of teamMatches) {
        if (m.coachingStaff) {
          const tokens = m.coachingStaff.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
          const idMatch = memberIdLower && tokens.includes(memberIdLower);
          const nameMatch = tokens.some((tok) => tok === fmtLower || tok === rawCleanLower);
          if (idMatch || nameMatch) {
            coachedMatches++;
          }
        }
        if (Array.isArray(m.events)) {
          for (const ev of m.events) {
            if (ev.technicalMemberId && ev.technicalMemberId === member.id) {
              if (ev.type === 'YELLOW_CARD') staffYellows++;
              if (ev.type === 'RED_CARD') staffReds++;
            }
          }
        }
      }

      upsertStint(bucket, season, getTeamIdentityKey(team), {
        team,
        teamName: team.name,
        category: getTeamFullCategoryName(team) || team.category || 'Sin categoría',
        competitionName: linkedComp?.name,
        isMyClub: myClub,
        isRival: isRivalTeam,
        isTechnicalStaff: true,
        staffRole,
        role: myClub ? 'staff_my_club' : team.isRival ? 'staff_rival' : 'staff_other',
        roleLabel: staffRole,
        source: 'staff_roster',
        matchesPlayed: coachedMatches,
        yellowCards: staffYellows,
        redCards: staffReds,
      });
    }
  }

  // 2. Ingest players and technical staff appearing in official FCF actas / match lineups
  for (const m of safeMatches) {
    if (!m?.fcfOfficialData || m.isRestDay || m.isPostponed) continue;
    const comp = m.competitionId ? compById.get(m.competitionId) : undefined;
    const season = comp
      ? resolveSeasonYearFromId(getCompetitionSeason(comp, safeTeams, safeMatches))
      : resolveMatchSeasonString(m, safeTeams, safeCompetitions, safeMatches);
    const officialGoals = Array.isArray(m.fcfOfficialData.officialGoals) ? m.fcfOfficialData.officialGoals : [];
    const officialCards = Array.isArray(m.fcfOfficialData.officialCards) ? m.fcfOfficialData.officialCards : [];

    const processSide = (
      rawList: any[] | undefined,
      rawStaffList: any[] | undefined,
      teamId: string,
      fallbackName: string | undefined,
      isHomeSide: boolean
    ) => {
      const team = teamById.get(teamId) || (fallbackName ? findTeamForScorerRowCached(fallbackName, undefined, season) : undefined);
      const tName = team?.name || fallbackName || (isHomeSide ? 'Local' : 'Visitante');
      const myClub = team ? isMyClubCached(team) : isNameOwnedByMyClub(tName);
      const isRivalTeam = team ? Boolean(team.isRival || !myClub) : !myClub;
      const tKey = getTeamIdentityKey(team, tName);
      const normTargetTeamName = normalizeSimple(tName);

      const matchesSide = (item: any) => {
        if (item.isHome === true || item.team === 'home' || item.team === '1') return isHomeSide;
        if (item.isAway === true || item.team === 'away' || item.team === '2' || item.isHome === false) return !isHomeSide;
        if (item.teamName && normTargetTeamName) {
          const nt = normalizeSimple(item.teamName);
          return nt === normTargetTeamName || nt.includes(normTargetTeamName) || normTargetTeamName.includes(nt);
        }
        return true;
      };

      if (Array.isArray(rawList) && rawList.length > 0) {
        for (const rawP of rawList) {
          const pName = String(rawP?.nombre || rawP?.nombre_jugador || rawP?.name || rawP?.nom || rawP?.label || '').trim();
          if (!pName || pName.length < 3) continue;
          const pFcf = String(rawP?.id_jugador || rawP?.codjugador || rawP?.id || rawP?.fcfId || '').trim();
          const dorsal = rawP?.dorsal ?? rawP?.numero ?? rawP?.number;

          const bucket = findOrCreateBucket({ name: pName, idFcf: pFcf || undefined, teamKey: tKey, isMyClub: myClub });
          const normTargetName = normalizeSimple(formatPlayerDisplayName(pName) || pName);

          const sideGoals = officialGoals.filter((g: any) => {
            if (!matchesSide(g)) return false;
            const rawScorer = String(g.scorerName || g.jugador || g.nombre_jugador || g.nombre || '').trim();
            const scorerNorm = normalizeSimple(formatPlayerDisplayName(rawScorer) || rawScorer);
            return Boolean(scorerNorm && normTargetName && (scorerNorm === normTargetName || scorerNorm.includes(normTargetName) || normTargetName.includes(scorerNorm)));
          }).length;

          const sideCards = officialCards.filter((c: any) => {
            if (!matchesSide(c)) return false;
            const rawCardPlayer = String(c.playerName || c.jugador || c.nombre_jugador || c.nombre || '').trim();
            const cNorm = normalizeSimple(formatPlayerDisplayName(rawCardPlayer) || rawCardPlayer);
            return Boolean(cNorm && normTargetName && (cNorm === normTargetName || cNorm.includes(normTargetName) || normTargetName.includes(cNorm)));
          });

          const yellows = sideCards.filter((c: any) => String(c.cardType || c.tipo || '').toUpperCase().includes('YELLOW') || String(c.tipo || '').toUpperCase() === 'AMARILLA' || String(c.tipo || '').toUpperCase() === 'GROGA').length;
          const reds = sideCards.filter((c: any) => {
            const ct = String(c.cardType || c.tipo || '').toUpperCase();
            return ct.includes('RED') || ct.includes('BLUE') || ct === 'ROJA' || ct === 'VERMELLA' || ct.includes('DOUBLE');
          }).length;

          upsertStint(bucket, season, tKey, {
            team,
            teamName: tName,
            category: (team && (getTeamFullCategoryName(team) || team.category)) || m.competitionCategory || comp?.category || 'Competición',
            competitionName: comp?.name || m.eventTitle,
            isMyClub: myClub,
            isRival: isRivalTeam,
            isTechnicalStaff: false,
            role: myClub ? 'my_club' : 'rival',
            roleLabel: myClub ? 'Plantilla (Mi Club)' : 'Equipo Rival',
            source: 'fcf_acta',
            dorsal,
            idFcf: pFcf || undefined,
            matchesPlayed: 1,
            goals: sideGoals,
            yellowCards: yellows,
            redCards: reds,
            matchIdToCount: m.id,
          });
        }
      }

      if (Array.isArray(rawStaffList) && rawStaffList.length > 0) {
        for (const rawS of rawStaffList) {
          const sRawName = String(rawS?.nombre || rawS?.nom || rawS?.name || rawS?.NOMBRE || '').trim();
          const sRawRole = String(rawS?.tipo_nombre || rawS?.cargo || rawS?.carrec || rawS?.role || rawS?.tipo_licencia || '').trim();
          if (!sRawName || /arbitre|àrbitre|delegat\s*de\s*camp/i.test(`${sRawName} ${sRawRole}`)) continue;

          const detected = detectTechnicalStaffRole(sRawName, sRawRole || 'Cuerpo Técnico');
          const clean = detected.cleanName || sRawName;
          if (isGenericOrInvalidStaffName(clean)) continue;
          const fmtStaffName = formatPlayerDisplayName(clean) || clean;
          if (isGenericOrInvalidStaffName(fmtStaffName)) continue;

          const sFcf = String(rawS?.id || rawS?.id_persona || rawS?.idjugador || '').trim();
          const staffRole = detected.role || 'Cuerpo Técnico';
          const bucket = findOrCreateBucket({ name: fmtStaffName, idFcf: sFcf || undefined, teamKey: tKey, isMyClub: myClub });
          const normStaffName = normalizeSimple(fmtStaffName);

          const sideCards = officialCards.filter((c: any) => {
            if (!matchesSide(c)) return false;
            const rawCardPlayer = String(c.playerName || c.jugador || c.nombre_jugador || c.nombre || '').trim();
            const cNorm = normalizeSimple(formatPlayerDisplayName(rawCardPlayer) || rawCardPlayer);
            return Boolean(cNorm && normStaffName && (cNorm === normStaffName || cNorm.includes(normStaffName) || normStaffName.includes(cNorm)));
          });

          const yellows = sideCards.filter((c: any) => String(c.cardType || c.tipo || '').toUpperCase().includes('YELLOW') || String(c.tipo || '').toUpperCase() === 'AMARILLA' || String(c.tipo || '').toUpperCase() === 'GROGA').length;
          const reds = sideCards.filter((c: any) => {
            const ct = String(c.cardType || c.tipo || '').toUpperCase();
            return ct.includes('RED') || ct.includes('BLUE') || ct === 'ROJA' || ct === 'VERMELLA' || ct.includes('DOUBLE');
          }).length;

          upsertStint(bucket, season, tKey, {
            team,
            teamName: tName,
            category: (team && (getTeamFullCategoryName(team) || team.category)) || m.competitionCategory || comp?.category || 'Competición',
            competitionName: comp?.name || m.eventTitle,
            isMyClub: myClub,
            isRival: isRivalTeam,
            isTechnicalStaff: true,
            staffRole,
            role: myClub ? 'staff_my_club' : 'staff_rival',
            roleLabel: staffRole,
            source: 'fcf_acta',
            idFcf: sFcf || undefined,
            matchesPlayed: 1,
            yellowCards: yellows,
            redCards: reds,
            matchIdToCount: m.id,
          });
        }
      }
    };

    const fcfDataAny = m.fcfOfficialData as any;
    processSide(
      m.fcfOfficialData.jugadores_equipo_local,
      m.fcfOfficialData.tecnicos_equipo_local || fcfDataAny.oficiales_equipo_local,
      m.teamAId,
      m.teamAName,
      true
    );
    processSide(
      m.fcfOfficialData.jugadores_equipo_visitante,
      m.fcfOfficialData.tecnicos_equipo_visitante || fcfDataAny.oficiales_equipo_visitante,
      m.teamBId,
      m.teamBName,
      false
    );
  }

  // 3. Ingest official FCF scorers tables across synced competitions
  for (const comp of safeCompetitions) {
    if (!Array.isArray(comp.fcfGoleadores) || comp.fcfGoleadores.length === 0) continue;
    const season = resolveSeasonYearFromId(getCompetitionSeason(comp, safeTeams, safeMatches));

    for (const scorer of comp.fcfGoleadores) {
      if (!scorer?.name) continue;
      const team = findTeamForScorerRowCached(scorer.teamName || '', scorer.teamCode, season);
      const tName = team?.name || scorer.teamName || 'Equipo FCF';
      const myClub = team ? isMyClubCached(team) : isNameOwnedByMyClub(tName);
      const isRivalTeam = team ? Boolean(team.isRival || !myClub) : !myClub;
      const tKey = team ? getTeamIdentityKey(team) : (scorer.teamCode ? `fcf_${scorer.teamCode}` : `name_${normalizeSimple(tName)}`);

      const bucket = findOrCreateBucket({ name: scorer.name, idFcf: scorer.playerCode, teamKey: tKey, isMyClub: myClub });

      upsertStint(bucket, season, tKey, {
        team,
        teamName: tName,
        teamLogo: team?.logoUrl || scorer.escudo,
        category: (team && (getTeamFullCategoryName(team) || team.category)) || comp.category || 'Liga FCF',
        competitionName: comp.name,
        isMyClub: myClub,
        isRival: isRivalTeam,
        role: myClub ? 'my_club' : 'rival',
        roleLabel: myClub ? 'Plantilla (Mi Club)' : 'Equipo Rival',
        source: 'fcf_scorers',
        dorsal: scorer.dorsal ?? scorer.number,
        idFcf: scorer.playerCode,
        matchesPlayed: scorer.played || 0,
        goals: scorer.goals || 0,
      });
    }
  }

  // 4. Finalize Career Profiles
  const profiles: PlayerCareerProfile[] = [];

  for (const bucket of buckets) {
    const rawStints = Array.from(bucket.stintsMap.values()).map(
      ({ _matchIdsCounted, _actaMatches, _actaGoals, _actaYellows, _actaReds, ...rest }) => rest
    );
    if (rawStints.length === 0) continue;

    // Sort chronologically (oldest season first, then own club first)
    const stints = rawStints.sort((a, b) => {
      if (a.seasonSort !== b.seasonSort) return a.seasonSort - b.seasonSort;
      if (a.isMyClub !== b.isMyClub) return a.isMyClub ? -1 : 1;
      return a.teamName.localeCompare(b.teamName);
    });

    const hasMyClubHistory = stints.some((s) => s.isMyClub);
    const hasRivalHistory = stints.some((s) => !s.isMyClub);
    const hasLoanHistory = stints.some((s) => Boolean(s.isLoan || s.role === 'loan_in'));
    const hasPlayerHistory = stints.some((s) => !s.isTechnicalStaff);
    const hasTechnicalStaffHistory = stints.some((s) => Boolean(s.isTechnicalStaff));
    const personType: CareerPersonType =
      hasPlayerHistory && hasTechnicalStaffHistory
        ? 'both'
        : hasTechnicalStaffHistory
          ? 'staff'
          : 'player';
    const staffRoles = Array.from(
      new Set(
        stints
          .filter((s) => s.isTechnicalStaff && s.staffRole)
          .map((s) => s.staffRole!)
      )
    );

    const myStints = stints.filter((s) => s.isMyClub);
    const rivalStints = stints.filter((s) => !s.isMyClub);

    const strictFcfList = Array.from(bucket.strictFcfIds);
    const hasOfficialFcfId = strictFcfList.length > 0;

    // Mark rival stints matched only by name without verified official FCF ID
    for (const s of stints) {
      if (!s.isMyClub && hasMyClubHistory) {
        const stintStrict = isNonDeterministicFcfId(s.idFcf, bucket.names[0]) ? String(s.idFcf).trim() : '';
        if (!hasOfficialFcfId || !stintStrict || !strictFcfList.includes(stintStrict)) {
          s.isWeakNameMatch = true;
        }
      }
    }

    let transferDirection: RivalTransferDirection | null = null;
    let transitionSummary: string | undefined;
    let hasSameSeasonRivalConflict = false;

    if (hasMyClubHistory && hasRivalHistory) {
      const wentToRival = rivalStints.some((r) => myStints.some((m) => r.seasonSort > m.seasonSort));
      const cameFromRival = myStints.some((m) => rivalStints.some((r) => m.seasonSort > r.seasonSort));
      const overlapsSameSeason = myStints.some((m) => rivalStints.some((r) => r.seasonSort === m.seasonSort));

      if (wentToRival && cameFromRival) {
        transferDirection = 'both';
      } else if (wentToRival) {
        transferDirection = 'left_to_rival';
      } else if (cameFromRival) {
        transferDirection = 'joined_from_rival';
      } else if (overlapsSameSeason) {
        // Same-season overlap without a cross-season move: flag as conflict/diagnostic instead of fabricating 'left_to_rival'
        transferDirection = null;
        hasSameSeasonRivalConflict = true;
      }

      if (transferDirection) {
        const firstStint = stints[0];
        const lastStint = stints[stints.length - 1];
        transitionSummary = `${firstStint.season} (${firstStint.teamShortLabel}) → ${lastStint.season} (${lastStint.teamShortLabel})`;
      }
    }

    const distinctSeasons = new Set(stints.map((s) => s.season));
    const distinctTeams = new Set(stints.map((s) => s.teamKey));

    // Prefer full accented name
    const bestName = [...bucket.names].sort((a, b) => {
      const aAcc = /[áéíóúàèòñç]/i.test(a) ? 1 : 0;
      const bAcc = /[áéíóúàèòñç]/i.test(b) ? 1 : 0;
      if (bAcc !== aAcc) return bAcc - aAcc;
      return b.length - a.length;
    })[0];

    const resolvedFcfId = strictFcfList[0] || bucket.primaryClubPlayer?.idFcf;
    const hasWeakRivalMatch = stints.some((s) => Boolean(s.isWeakNameMatch));

    profiles.push({
      careerKey: bucket.careerKey,
      displayName: bestName,
      idFcf: resolvedFcfId,
      hasOfficialFcfId,
      photoUrl: bucket.photoUrl,
      position: bucket.position,
      primaryClubPlayer: bucket.primaryClubPlayer,
      personType,
      hasPlayerHistory,
      hasTechnicalStaffHistory,
      staffRoles,
      seasonsCount: distinctSeasons.size,
      teamsCount: distinctTeams.size,
      hasMyClubHistory,
      hasRivalHistory,
      hasLoanHistory,
      hasSameSeasonRivalConflict,
      hasWeakRivalMatch,
      matchedNames: bucket.names.length > 1 ? [...bucket.names] : undefined,
      transferDirection,
      transitionSummary,
      totalMatches: stints.reduce((acc, s) => acc + (s.matchesPlayed || 0), 0),
      totalGoals: stints.reduce((acc, s) => acc + (s.goals || 0), 0),
      totalAssists: stints.reduce((acc, s) => acc + (s.assists || 0), 0),
      stints,
    });
  }

  return profiles;
};

/**
 * Analiza anomalías de historial, conflictos de temporada, posibles homónimos sin ID FCF,
 * jugadores duplicados en plantillas/perfiles y competiciones sin sincronización reciente.
 */
export const analyzeCareerHistoryDiagnostics = ({
  careerProfiles,
  players = [],
  teams = [],
  competitions = [],
  matches = [],
}: {
  careerProfiles: PlayerCareerProfile[];
  players?: Player[];
  teams?: Team[];
  competitions?: Competition[];
  matches?: Match[];
}): CareerDiagnosticsReport => {
  const safeTeams = Array.isArray(teams) ? teams : [];
  const safePlayers = Array.isArray(players) ? players : [];
  const safeCompetitions = Array.isArray(competitions) ? competitions : [];
  const safeMatches = Array.isArray(matches) ? matches : [];

  const sameSeasonConflicts: CareerSameSeasonConflictItem[] = [];
  const weakRivalMatches: CareerWeakMatchItem[] = [];

  for (const prof of careerProfiles) {
    if (!prof.hasMyClubHistory) continue;

    if (prof.hasSameSeasonRivalConflict) {
      const mySeasons = new Set(prof.stints.filter((s) => s.isMyClub).map((s) => s.season));
      const overlappingSeasons = Array.from(
        new Set(prof.stints.filter((s) => !s.isMyClub && mySeasons.has(s.season)).map((s) => s.season))
      );
      const myClubTeams = Array.from(new Set(prof.stints.filter((s) => s.isMyClub).map((s) => s.teamShortLabel || s.teamName)));
      const rivalTeams = Array.from(new Set(prof.stints.filter((s) => !s.isMyClub).map((s) => s.teamShortLabel || s.teamName)));
      const dismissKeys = prof.stints.filter((s) => !s.isMyClub && s.dismissKey).map((s) => s.dismissKey!);
      sameSeasonConflicts.push({
        profile: prof,
        seasons: overlappingSeasons,
        myClubTeams,
        rivalTeams,
        dismissKeys,
      });
    }

    if (prof.hasRivalHistory && prof.hasWeakRivalMatch) {
      const weakStints = prof.stints.filter((s) => !s.isMyClub && s.isWeakNameMatch);
      const dismissKeys = weakStints.filter((s) => s.dismissKey).map((s) => s.dismissKey!);
      if (weakStints.length > 0) {
        weakRivalMatches.push({
          profile: prof,
          rivalStints: weakStints,
          dismissKeys,
        });
      }
    }
  }

  const duplicatePlayerGroupsLocal = findDuplicatePlayerGroups(safeTeams, safePlayers, 'all_local');
  const duplicatePlayerGroupsRival = findDuplicatePlayerGroups(safeTeams, safePlayers, 'all_rival');

  // Detect possible duplicate career profiles in my club (same first name + primary surname or 1-token overlap)
  const myClubProfiles = careerProfiles.filter((p) => p.hasMyClubHistory);
  const possibleDuplicateCareers: CareerDuplicatePairItem[] = [];
  const seenPairs = new Set<string>();
  const byFirstAndPrimary = new Map<string, PlayerCareerProfile[]>();

  for (const prof of myClubProfiles) {
    const info = extractPlayerNameInfo(prof.displayName);
    if (!info.firstName || info.surnames.length === 0) continue;
    const key = `${info.firstName}::${info.surnames[0]}`;
    const arr = byFirstAndPrimary.get(key) || [];
    arr.push(prof);
    byFirstAndPrimary.set(key, arr);
  }

  for (const group of byFirstAndPrimary.values()) {
    if (group.length < 2) continue;
    for (let i = 0; i < group.length; i++) {
      for (let j = i + 1; j < group.length; j++) {
        const a = group[i];
        const b = group[j];
        const pairKey = [a.careerKey, b.careerKey].sort().join('::');
        if (seenPairs.has(pairKey)) continue;
        seenPairs.add(pairKey);

        const aStrict = a.hasOfficialFcfId ? a.idFcf : undefined;
        const bStrict = b.hasOfficialFcfId ? b.idFcf : undefined;
        let reason = 'Mismo nombre y primer apellido (sin ID FCF coincidente)';
        if (aStrict && bStrict && aStrict !== bStrict) {
          reason = `IDs FCF distintos (${aStrict} vs ${bStrict})`;
        } else if (!a.hasOfficialFcfId || !b.hasOfficialFcfId) {
          reason = 'Posible perfil duplicado por distinto formato de apellidos o falta de ID FCF oficial';
        }
        possibleDuplicateCareers.push({
          profiles: [a, b],
          reason,
        });
      }
    }
  }

  // Teams missing explicit season or FCF team code (can misclassify seasons)
  const teamsMissingMetadata: TeamSeasonDiagnosticItem[] = [];
  for (const t of safeTeams) {
    if (t.isRival) continue; // Focus on own club teams first so noise stays low
    const missingSeason = !t.season || !t.season.trim();
    const missingFcfCode = !t.fcfTeamId && !t.codequipo;
    if (missingSeason || missingFcfCode) {
      teamsMissingMetadata.push({
        team: t,
        missingSeason,
        missingFcfCode,
        resolvedSeason: resolveTeamSeason(t, safeCompetitions, safeMatches),
      });
    }
  }

  // Competitions without scorers or without recent FCF sync (> 7 days)
  const staleCompetitions: CompetitionSyncDiagnosticItem[] = [];
  const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
  const now = Date.now();
  for (const comp of safeCompetitions) {
    if (!comp.fcfUrl && !comp.fcfGrupId && !comp.fcfCompId) continue;
    const hasScorers = Array.isArray(comp.fcfGoleadores) && comp.fcfGoleadores.length > 0;
    const lastSync = comp.lastFcfSync || 0;
    const lastSyncDate = lastSync > 0 ? new Date(lastSync).toLocaleDateString('es-ES') : undefined;
    if (!hasScorers) {
      staleCompetitions.push({
        competition: comp,
        reason: 'Sin tabla de goleadores FCF sincronizada',
        hasScorers: false,
        lastSyncDate,
      });
    } else if (!lastSync || now - lastSync > sevenDaysMs) {
      staleCompetitions.push({
        competition: comp,
        reason: lastSync ? `Última sincronización el ${lastSyncDate} (+7 días)` : 'Sin fecha de última sincronización FCF',
        hasScorers: true,
        lastSyncDate,
      });
    }
  }

  const totalIssuesCount =
    sameSeasonConflicts.length +
    weakRivalMatches.length +
    duplicatePlayerGroupsLocal.length +
    duplicatePlayerGroupsRival.length +
    possibleDuplicateCareers.length +
    teamsMissingMetadata.length +
    staleCompetitions.length;

  return {
    sameSeasonConflicts,
    weakRivalMatches,
    duplicatePlayerGroupsLocal,
    duplicatePlayerGroupsRival,
    possibleDuplicateCareers,
    teamsMissingMetadata,
    staleCompetitions,
    totalIssuesCount,
  };
};

/**
 * Busca el perfil de trayectoria histórica correspondiente a un jugador concreto.
 */
export const findCareerProfileForPlayer = (
  player: Player | null | undefined,
  profiles: PlayerCareerProfile[]
): PlayerCareerProfile | null => {
  if (!player) return null;
  const byRecordId = profiles.find((prof) =>
    prof.stints.some((s) => s.playerRecordId === player.id) || prof.primaryClubPlayer?.id === player.id
  );
  if (byRecordId) return byRecordId;

  return (
    profiles.find((prof) =>
      areHistoryIdentitiesMatching(
        { name: player.name, idFcf: player.idFcf },
        { name: prof.displayName, idFcf: prof.idFcf }
      )
    ) || null
  );
};
