import {
  CategoryFilterOption,
  Competition,
  Match,
  MatchEvent,
  Player,
  Team,
  doesCompetitionMatchCategoryFilter,
  extractCompetitionCategory,
  getCleanBaseName,
  getNormalizedCategoryKey,
  getTeamFullCategoryName,
  resolveCompetitionTeam,
} from '../types';
import { getCompetitionSeason, getDefaultSeasonString, resolveSeasonYearFromId } from './seasonUtils';
import { calculateMatchStats, getMatchPlayerNumber, getMatchUncalledPlayerIds } from './matchUtils';
import { doesTeamMatchFilterCategory, getTeamFilterCategoryLabel } from './appViewHelpers';

export function computeAllTeamSeasons(teams: Team[]): string[] {
  const seasonsSet = new Set<string>();
  teams.forEach(t => {
    if (t.season) seasonsSet.add(t.season);
  });
  if (seasonsSet.size === 0) seasonsSet.add('2026-2027');
  const sorted = Array.from(seasonsSet).sort((a, b) => b.localeCompare(a));
  return ['Todas', ...sorted];
}

export function computeAllTeamCategories(
  teams: Team[],
  teamFilter: 'local' | 'rival',
  selectedTeamSeasonTab: string
): string[] {
  const catsSet = new Set<string>();
  teams.forEach(t => {
    if (teamFilter === 'local' ? t.isRival : !t.isRival) return;
    if (selectedTeamSeasonTab !== 'Todas' && (t.season || '2026-2027') !== selectedTeamSeasonTab) return;
    catsSet.add(getTeamFilterCategoryLabel(t));
  });
  const sorted = Array.from(catsSet).sort((a, b) => {
    if (a === 'Sin categoría') return 1;
    if (b === 'Sin categoría') return -1;
    return a.localeCompare(b, undefined, { sensitivity: 'base' });
  });
  return ['Todas', ...sorted];
}

export function computeTeamsTabMeta(
  teams: Team[],
  teamFilter: 'local' | 'rival',
  selectedTeamSeasonTab: string,
  allTeamSeasons: string[],
  allTeamCategories: string[]
) {
  let localCount = 0;
  let rivalCount = 0;
  const seasonCounts: Record<string, number> = {};
  const categoryCounts: Record<string, number> = {};
  const teamMap = new Map<string, Team>();

  for (const s of allTeamSeasons) seasonCounts[s] = 0;
  for (const c of allTeamCategories) categoryCounts[c] = 0;

  const rivalBaseNames = new Set<string>();
  for (const t of teams) {
    teamMap.set(t.id, t);
    if (t.isRival) {
      rivalCount++;
      rivalBaseNames.add(getCleanBaseName(t.name));
    } else {
      localCount++;
    }

    const matchesFilter = teamFilter === 'local' ? !t.isRival : Boolean(t.isRival);
    if (matchesFilter) {
      const s = t.season || '2026-2027';
      seasonCounts['Todas'] = (seasonCounts['Todas'] || 0) + 1;
      seasonCounts[s] = (seasonCounts[s] || 0) + 1;

      if (selectedTeamSeasonTab === 'Todas' || s === selectedTeamSeasonTab) {
        categoryCounts['Todas'] = (categoryCounts['Todas'] || 0) + 1;
        for (const cat of allTeamCategories) {
          if (cat !== 'Todas' && doesTeamMatchFilterCategory(t, cat)) {
            categoryCounts[cat] = (categoryCounts[cat] || 0) + 1;
          }
        }
      }
    }
  }

  return { localCount, rivalCount, seasonCounts, categoryCounts, teamMap, rivalBaseNames: Array.from(rivalBaseNames) };
}

export function computePlayersByTeamLookup(players: Player[]) {
  const directByTeam = new Map<string, Player[]>();
  const cardCountByTeam = new Map<string, number>();
  const loanedOutByOrigin = new Map<string, Player[]>();

  for (const p of players) {
    if (p.teamId) {
      let list = directByTeam.get(p.teamId);
      if (!list) { list = []; directByTeam.set(p.teamId, list); }
      list.push(p);
    }

    const countedIds = new Set<string>();
    if (p.teamId) countedIds.add(p.teamId);
    if (p.destinationTeamId) countedIds.add(p.destinationTeamId);
    if (p.originalTeamId && (p.status === 'loan_season' || p.status === 'loan_temporary')) {
      countedIds.add(p.originalTeamId);
    }
    for (const tid of countedIds) {
      cardCountByTeam.set(tid, (cardCountByTeam.get(tid) || 0) + 1);
    }

    if (p.originalTeamId && p.teamId !== p.originalTeamId && (p.status === 'loan_season' || p.status === 'loan_temporary')) {
      let loaned = loanedOutByOrigin.get(p.originalTeamId);
      if (!loaned) { loaned = []; loanedOutByOrigin.set(p.originalTeamId, loaned); }
      loaned.push(p);
    }
    if (p.status === 'loan_temporary' && p.seasonalTeamId && p.teamId !== p.seasonalTeamId && p.seasonalTeamId !== p.originalTeamId) {
      let seasonalLoaned = loanedOutByOrigin.get(p.seasonalTeamId);
      if (!seasonalLoaned) { seasonalLoaned = []; loanedOutByOrigin.set(p.seasonalTeamId, seasonalLoaned); }
      seasonalLoaned.push(p);
    }
  }

  return { directByTeam, cardCountByTeam, loanedOutByOrigin };
}

export function computeMatchCountByTeamId(match: Match | null, history: Match[]): Map<string, number> {
  const counts = new Map<string, number>();
  const bump = (tid?: string) => {
    if (tid) counts.set(tid, (counts.get(tid) || 0) + 1);
  };
  if (match) {
    bump(match.teamAId);
    if (match.teamBId && match.teamBId !== match.teamAId) bump(match.teamBId);
  }
  for (const m of history) {
    if (!m) continue;
    bump(m.teamAId);
    if (m.teamBId && m.teamBId !== m.teamAId) bump(m.teamBId);
  }
  return counts;
}

export function computeCalendarMatchesCountMap(
  isCalendarSyncModalOpen: boolean,
  teams: Team[],
  teamMap: Map<string, Team>,
  matchesForLists: Match[]
): Record<string, number> {
  if (!isCalendarSyncModalOpen) return {};
  const map: Record<string, number> = {};
  const myClubTeams = teams.filter(t => !t.isRival);
  const identifierToTeamIds = new Map<string, Set<string>>();

  const registerIdentifier = (val: string | undefined, teamId: string) => {
    if (!val) return;
    const key = String(val).toLowerCase();
    let setForKey = identifierToTeamIds.get(key);
    if (!setForKey) {
      setForKey = new Set<string>();
      identifierToTeamIds.set(key, setForKey);
    }
    setForKey.add(teamId);
  };

  for (const team of myClubTeams) {
    map[team.id] = 0;
    registerIdentifier(team.id, team.id);
    registerIdentifier(team.fcfTeamId, team.id);
    registerIdentifier(team.codequipo, team.id);
    registerIdentifier((team as any).fcfTeamCode, team.id);
  }

  for (const m of matchesForLists) {
    if (!m) continue;
    const matchedTeamsForMatch = new Set<string>();
    const checkId = (rawId?: string) => {
      if (!rawId) return;
      const hits = identifierToTeamIds.get(String(rawId).toLowerCase());
      if (hits) hits.forEach(tid => matchedTeamsForMatch.add(tid));
    };
    checkId(m.teamAId);
    checkId(m.teamBId);
    const tA = m.teamAId ? teamMap.get(m.teamAId) : undefined;
    const tB = m.teamBId ? teamMap.get(m.teamBId) : undefined;
    if (tA && !tA.isRival) {
      matchedTeamsForMatch.add(tA.id);
      checkId(tA.fcfTeamId);
    }
    if (tB && !tB.isRival) {
      matchedTeamsForMatch.add(tB.id);
      checkId(tB.fcfTeamId);
    }
    matchedTeamsForMatch.forEach(tid => {
      map[tid] = (map[tid] || 0) + 1;
    });
  }
  return map;
}

export function computeCompetitionsSeasonFilterOptions(
  activeTab: string,
  competitions: Competition[],
  teams: Team[],
  matchesForLists: Match[]
): string[] {
  if (activeTab !== 'competitions') return ['ALL'];
  const currentSeasonStr = resolveSeasonYearFromId(getDefaultSeasonString());
  const seasonsSet = new Set<string>([currentSeasonStr]);
  (Array.isArray(competitions) ? competitions : []).forEach(comp => {
    const seasonStr = getCompetitionSeason(comp, teams, matchesForLists);
    if (seasonStr) seasonsSet.add(seasonStr);
  });
  const sorted = Array.from(seasonsSet).sort((a, b) => b.localeCompare(a));
  return ['ALL', ...sorted];
}

export function computeCompetitionCategoryTabs(
  activeTab: string,
  competitions: Competition[],
  teams: Team[],
  matchesForLists: Match[],
  categoryFilterOptions: CategoryFilterOption[],
  competitionsSeasonFilter: string
) {
  if (activeTab !== 'competitions') return [];
  const uniqueComps = Array.from(new Map((Array.isArray(competitions) ? competitions : []).map(c => [c.id, c])).values());

  const seasonComps = uniqueComps.filter(c =>
    competitionsSeasonFilter === 'ALL' || getCompetitionSeason(c, teams, matchesForLists) === competitionsSeasonFilter
  );

  const result: Array<{
    id: string;
    category: string;
    label: string;
    count: number;
    subTeams?: Array<{ id: string; label: string; count: number }>;
  }> = [];

  const catOptions = categoryFilterOptions.filter(o => o.id === 'ALL' || o.id.startsWith('cat:'));

  catOptions.forEach(opt => {
    if (opt.id === 'ALL') return;
    const catName = opt.category;

    const matchingComps = seasonComps.filter(c =>
      doesCompetitionMatchCategoryFilter(c, opt.id, categoryFilterOptions, teams, matchesForLists)
    );

    const relatedTeamOpts = categoryFilterOptions.filter(o =>
      o.id.startsWith('team:') && getNormalizedCategoryKey(o.category) === getNormalizedCategoryKey(catName)
    );

    const subTeams = relatedTeamOpts
      .map(tOpt => ({
        id: tOpt.id,
        label: tOpt.label,
        count: seasonComps.filter(c => doesCompetitionMatchCategoryFilter(c, tOpt.id, categoryFilterOptions, teams, matchesForLists)).length
      }))
      .filter(st => st.count > 0);

    if (matchingComps.length > 0) {
      result.push({
        id: opt.id,
        category: catName,
        label: catName,
        count: matchingComps.length,
        subTeams: subTeams.length > 1 ? subTeams : undefined
      });
    }
  });

  seasonComps.forEach(comp => {
    const compTeam = resolveCompetitionTeam(comp, teams, matchesForLists);
    const detectedCat = compTeam
      ? (compTeam.category || getTeamFullCategoryName(compTeam))
      : extractCompetitionCategory(comp, teams);
    if (detectedCat) {
      const normKey = getNormalizedCategoryKey(detectedCat);
      const alreadyExists = result.some(r => r.category !== 'ALL' && getNormalizedCategoryKey(r.category) === normKey);
      if (!alreadyExists) {
        const matchingComps = seasonComps.filter(c =>
          doesCompetitionMatchCategoryFilter(c, `cat:${detectedCat}`, categoryFilterOptions, teams, matchesForLists)
        );
        if (matchingComps.length > 0) {
          result.push({
            id: `cat:${detectedCat}`,
            category: detectedCat,
            label: detectedCat,
            count: matchingComps.length
          });
        }
      }
    }
  });

  return result;
}

export function isUnlinkedMatchOfficialHelper(m: Match): boolean {
  if (m.eventType === 'LIGA' || m.eventType === 'CAMPEONATO') return true;
  if (m.eventType === 'AMISTOSO') return false;
  const title = String(m.eventTitle || '').toLowerCase();
  if (/amisto|amistós|friendly|entrenamiento|training/i.test(title)) return false;
  if (/liga|lliga|copa|torneo|campeonato|official|oficial|fase|jornada/i.test(title)) return true;
  return false;
}

export function computeEventsCategoryTabs(
  activeTab: string,
  competitions: Competition[],
  teams: Team[],
  matchesForLists: Match[],
  categoryFilterOptions: CategoryFilterOption[],
  history: Match[],
  compByIdMap: Map<string, Competition>,
  eventsSeasonFilter: string,
  getMatchSeason: (m: Match) => string,
  doesMatchBelongToEventsFilter: (m: Match, filterId: string, myClubTeamIds: Set<string>) => boolean
) {
  if (activeTab !== 'events') return [];
  const myClubTeamIds = new Set(teams.filter(t => !t.isRival).map(t => t.id));
  const clubCompIds = new Set(
    (Array.isArray(matchesForLists) ? matchesForLists : [])
      .filter(m => m && m.competitionId && (myClubTeamIds.has(m.teamAId) || myClubTeamIds.has(m.teamBId)))
      .map(m => m.competitionId as string)
  );
  const uniqueComps = Array.from(new Map((Array.isArray(competitions) ? competitions : []).map(c => [c.id, c])).values());
  const seasonComps = uniqueComps.filter(c =>
    (clubCompIds.has(c.id) || Boolean(c.teamId && myClubTeamIds.has(c.teamId))) &&
    (eventsSeasonFilter === 'ALL' || getCompetitionSeason(c, teams, matchesForLists) === eventsSeasonFilter)
  );
  const uniqueUnlinkedMatches = Array.from(
    new Map(
      (Array.isArray(history) ? history : [])
        .filter(m =>
          m &&
          (myClubTeamIds.has(m.teamAId) || myClubTeamIds.has(m.teamBId)) &&
          (!m.competitionId || !compByIdMap.has(m.competitionId)) &&
          (eventsSeasonFilter === 'ALL' || getMatchSeason(m) === eventsSeasonFilter)
        )
        .map(m => [m.id, m])
    ).values()
  );

  const countUnlinkedBuckets = (filterId: string) => {
    const matching = uniqueUnlinkedMatches.filter(m => doesMatchBelongToEventsFilter(m, filterId, myClubTeamIds));
    const hasFriendly = matching.some(m => !isUnlinkedMatchOfficialHelper(m));
    const hasOfficial = matching.some(m => isUnlinkedMatchOfficialHelper(m));
    return (hasFriendly ? 1 : 0) + (hasOfficial ? 1 : 0);
  };

  const result: Array<{
    id: string;
    category: string;
    label: string;
    count: number;
    subTeams?: Array<{ id: string; label: string; count: number }>;
  }> = [];

  const catOptions = categoryFilterOptions.filter(o => o.id === 'ALL' || o.id.startsWith('cat:'));

  catOptions.forEach(opt => {
    if (opt.id === 'ALL') return;
    const catName = opt.category;

    const matchingComps = seasonComps.filter(c =>
      doesCompetitionMatchCategoryFilter(c, opt.id, categoryFilterOptions, teams, matchesForLists)
    );
    const totalCardsInCat = matchingComps.length + countUnlinkedBuckets(opt.id);

    const relatedTeamOpts = categoryFilterOptions.filter(o =>
      o.id.startsWith('team:') && getNormalizedCategoryKey(o.category) === getNormalizedCategoryKey(catName)
    );

    const subTeams = relatedTeamOpts
      .map(tOpt => {
        const subCompsCount = seasonComps.filter(c => doesCompetitionMatchCategoryFilter(c, tOpt.id, categoryFilterOptions, teams, matchesForLists)).length;
        return {
          id: tOpt.id,
          label: tOpt.label,
          count: subCompsCount + countUnlinkedBuckets(tOpt.id)
        };
      })
      .filter(st => st.count > 0);

    if (totalCardsInCat > 0) {
      result.push({
        id: opt.id,
        category: catName,
        label: catName,
        count: totalCardsInCat,
        subTeams: subTeams.length > 1 ? subTeams : undefined
      });
    }
  });

  return result;
}

export function computeViewingMatchDetailsStats(
  viewingMatchDetails: Match | null,
  players: Player[],
  teams: Team[]
) {
  if (!viewingMatchDetails) return { entries: [], averageTime: 0, averageGk: 0, averageFixo: 0, averageAla: 0, averagePivo: 0, rawStats: {} };
  const rawStats = calculateMatchStats(viewingMatchDetails, players, teams);
  const uncalledIds = getMatchUncalledPlayerIds(viewingMatchDetails, players, teams);
  const matchTeamId = viewingMatchDetails.isMyTeamLocal !== false ? viewingMatchDetails.teamAId : viewingMatchDetails.teamBId;
  const playerMap = new Map(players.map(p => [p.id, p]));

  const entries = Object.entries(rawStats)
    .filter(([id]) => !uncalledIds.has(id) && playerMap.get(id)?.teamId === matchTeamId)
    .sort(([idA], [idB]) => {
      const numA = getMatchPlayerNumber(idA, viewingMatchDetails, players) ?? (playerMap.get(idA)?.number || 0);
      const numB = getMatchPlayerNumber(idB, viewingMatchDetails, players) ?? (playerMap.get(idB)?.number || 0);
      return numA - numB;
    });

  const nonGKStats = entries.filter(([_, s]) => s.position !== 'GK');
  const averageTime = nonGKStats.length > 0 ? nonGKStats.reduce((acc, [_, s]) => acc + s.timePlayed, 0) / nonGKStats.length : 0;
  const averageGk = entries.length > 0 ? entries.reduce((acc, [_, s]) => acc + (s.timePerPosition?.GK || 0), 0) / entries.length : 0;
  const averageFixo = nonGKStats.length > 0 ? nonGKStats.reduce((acc, [_, s]) => acc + (s.timePerPosition?.FIXO || 0), 0) / nonGKStats.length : 0;
  const averageAla = nonGKStats.length > 0 ? nonGKStats.reduce((acc, [_, s]) => acc + (s.timePerPosition?.ALA || 0), 0) / nonGKStats.length : 0;
  const averagePivo = nonGKStats.length > 0 ? nonGKStats.reduce((acc, [_, s]) => acc + (s.timePerPosition?.PIVO || 0), 0) / nonGKStats.length : 0;

  return { entries, averageTime, averageGk, averageFixo, averageAla, averagePivo, rawStats };
}

export function computeEventColorClasses(
  event: MatchEvent,
  match: Match | null,
  players: Player[],
  eventIconSettings: Record<string, { iconName: string; iconColor: string; bgColor: string }>
): string {
  if (!match) return 'bg-zinc-500/20 text-zinc-400 border-zinc-500/20';
  const myTeamId = match.isMyTeamLocal !== false ? match.teamAId : match.teamBId;
  const eventTeamId = event.teamId || (event.playerId ? players.find(p => p.id === event.playerId)?.teamId : undefined);

  let eventTypeKey: any = event.type;
  if (event.type === 'FOUL' && event.foulType) {
    if (event.foulType === 'NON_ACCUMULABLE') eventTypeKey = 'FOUL_NON_ACCUMULABLE';
    else if (event.foulType === 'PENALTY' || event.foulType === 'DOUBLE_PENALTY') eventTypeKey = 'FOUL_PENALTY';
    else eventTypeKey = 'FOUL_ACCUMULABLE';
  }

  if (['GOAL', 'ASSIST', 'YELLOW_CARD', 'RED_CARD', 'FOUL', 'SUBSTITUTION', 'TIMEOUT'].includes(event.type)) {
    if (eventTeamId === myTeamId) {
      const custom = eventIconSettings?.[eventTypeKey + '_MY_TEAM'] || eventIconSettings?.[eventTypeKey] || eventIconSettings?.['MY_TEAM'];
      if (custom) return '';
      return 'bg-blue-500/20 text-blue-500 border-blue-500/20';
    } else if (eventTeamId) {
      const custom = eventIconSettings?.[eventTypeKey + '_RIVAL_TEAM'] || eventIconSettings?.[eventTypeKey] || eventIconSettings?.['RIVAL_TEAM'];
      if (custom) return '';
      return 'bg-zinc-800 text-zinc-400 border-zinc-700';
    }
  }

  const systemCustom = eventIconSettings?.[eventTypeKey + '_SYSTEM'] || eventIconSettings?.[eventTypeKey];
  if (systemCustom) return '';

  switch (event.type) {
    case 'SUB_IN': return 'bg-blue-500/20 text-blue-500 border-blue-500/20';
    case 'SUB_OUT': return 'bg-zinc-800 text-zinc-400 border-zinc-700';
    case 'PERIOD_START':
    case 'PERIOD_END': return 'bg-zinc-500/20 text-zinc-400 border-zinc-500/20';
    case 'BREAK_START': return 'bg-orange-500/20 text-orange-500 border-orange-500/20';
    case 'BREAK_END': return 'bg-zinc-800 text-zinc-400 border-zinc-700';
    case 'STARTER':
    case 'CONVOCADO': return event.isStarter ? 'bg-blue-400/20 text-blue-400 border-blue-400/20' : 'bg-zinc-500/20 text-zinc-400 border-zinc-500/20';
    case 'UNCALLED': return 'bg-zinc-700/20 text-zinc-500 border-zinc-700/20';
    default: return 'bg-zinc-500/20 text-zinc-400 border-zinc-500/20';
  }
}
