import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { Player, Team, Competition, Match, POSITION_LABELS, buildCategoryFilterOptions, getNormalizedCategoryKey, doesCompetitionMatchCategoryFilter } from '../types';
import { PlayerStatsCard } from './PlayerStatsCard';
import { CategoryWindowsTabs, CategoryTabItem } from './CategoryWindowsTabs';
import { getCompetitionSeason, resolveSeasonYearFromId, getDefaultSeasonString, formatSeasonShort } from '../lib/seasonUtils';
import { useTranslation } from '../translations';
import { calculateTacticalFormationDistribution } from '../lib/matchUtils';
import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip as RechartsTooltip } from 'recharts';
import { 
  Trophy, 
  Target, 
  Clock, 
  ShieldAlert, 
  ShieldCheck, 
  Shield, 
  Search, 
  BarChart3, 
  FileText, 
  Award, 
  Flame, 
  TrendingUp, 
  X,
  Users,
  ChevronDown,
  Home,
  Compass,
  LayoutList,
  LayoutGrid,
  CheckCircle2,
  Calendar,
  History,
  ArrowRightLeft
} from 'lucide-react';
import { PlayerCareerProfile } from '../lib/playerHistory';
import { PlayerHistoryStatsPanel } from './PlayerHistoryStatsPanel';

interface StatsViewProps {
  players: Player[];
  teams: Team[];
  competitions: Competition[];
  history: Match[];
  match: Match | null;
  calculatedStats: Record<string, any>;
  statsTeamFilter: string;
  setStatsTeamFilter: (id: string) => void;
  statsCompetitionFilter: string;
  setStatsCompetitionFilter: (id: string) => void;
  statsSeasonFilter: string;
  setStatsSeasonFilter: (season: string) => void;
  clubLogoUrl?: string | null;
  onSelectPlayer: (player: Player) => void;
  onExportCSV: () => void;
  onViewReport: () => void;
  careerProfiles?: PlayerCareerProfile[];
  dismissedHistoryKeys?: string[];
  onDismissHistoryLink?: (key: string) => void;
  onRestoreHistoryLinks?: () => void;
  onOpenDeduplicationModal?: (scope: 'all_local' | 'all_rival' | 'single', team?: Team | null) => void;
}

const StatsViewComponent: React.FC<StatsViewProps> = ({
  players,
  teams,
  competitions,
  history,
  match,
  calculatedStats,
  statsTeamFilter,
  setStatsTeamFilter,
  statsCompetitionFilter,
  setStatsCompetitionFilter,
  statsSeasonFilter,
  setStatsSeasonFilter,
  clubLogoUrl,
  onSelectPlayer,
  onExportCSV,
  onViewReport,
  careerProfiles = [],
  dismissedHistoryKeys = [],
  onDismissHistoryLink,
  onRestoreHistoryLinks,
  onOpenDeduplicationModal,
}) => {
  const { t } = useTranslation();

  const [statsSubTab, setStatsSubTab] = useState<'overview' | 'history'>('overview');
  const [searchQuery, setSearchQuery] = useState('');
  const [positionFilter, setPositionFilter] = useState<'ALL' | 'GK' | 'FIXO' | 'ALA' | 'PIVO'>('ALL');
  const [sortBy, setSortBy] = useState<'goals' | 'assists' | 'minutes' | 'goalsConceded' | 'matches' | 'number' | 'name'>('goals');
  const [viewMode, setViewMode] = useState<'table' | 'cards'>('table');

  const rivalTransitionsCount = useMemo(
    () => careerProfiles.filter((p) => p.hasMyClubHistory && p.hasRivalHistory && p.transferDirection).length,
    [careerProfiles]
  );

  const localTeams = useMemo(() => teams.filter(t => !t.isRival), [teams]);
  const localTeamIds = useMemo(() => new Set(localTeams.map(t => t.id)), [localTeams]);
  const teamMap = useMemo(() => new Map(teams.map(tm => [tm.id, tm])), [teams]);
  const compByIdMap = useMemo(
    () => new Map((Array.isArray(competitions) ? competitions : []).map(c => [c.id, c])),
    [competitions]
  );

  // All matches combined
  const allMatches = useMemo(() => (match ? [match, ...history] : history), [match, history]);

  const getMatchSeason = useCallback((m: Match): string => {
    if (m.competitionId && compByIdMap.has(m.competitionId)) {
      return getCompetitionSeason(compByIdMap.get(m.competitionId)!, teams, allMatches);
    }
    const rawTid = (m as any).temporadaId || (m as any).seasonId || (m as any).season;
    if (rawTid) {
      return resolveSeasonYearFromId(String(rawTid));
    }
    const dateMs = m.date ? new Date(m.date).getTime() : NaN;
    const ts = !isNaN(dateMs) && dateMs > 0 ? dateMs : (m.startTime || 0);
    if (ts > 0) {
      const d = new Date(ts);
      if (!isNaN(d.getTime())) {
        const y = d.getFullYear();
        const mo = d.getMonth();
        const startY = mo >= 6 ? y : y - 1;
        return `${startY}-${startY + 1}`;
      }
    }
    const teamA = teamMap.get(m.teamAId);
    const teamB = teamMap.get(m.teamBId);
    if (teamA?.season) return resolveSeasonYearFromId(teamA.season);
    if (teamB?.season) return resolveSeasonYearFromId(teamB.season);
    return resolveSeasonYearFromId(getDefaultSeasonString());
  }, [compByIdMap, teams, allMatches, teamMap]);

  const statsSeasonFilterOptions = useMemo(() => {
    const currentSeasonStr = resolveSeasonYearFromId(getDefaultSeasonString());
    const seasonsSet = new Set<string>([currentSeasonStr]);
    (Array.isArray(competitions) ? competitions : []).forEach(comp => {
      const seasonStr = getCompetitionSeason(comp, teams, allMatches);
      if (seasonStr) seasonsSet.add(seasonStr);
    });
    localTeams.forEach(tm => {
      if (tm.season) seasonsSet.add(resolveSeasonYearFromId(tm.season));
    });
    allMatches.forEach(m => {
      if (m && (localTeamIds.has(m.teamAId) || localTeamIds.has(m.teamBId))) {
        const seasonStr = getMatchSeason(m);
        if (seasonStr) seasonsSet.add(seasonStr);
      }
    });
    const sorted = Array.from(seasonsSet).sort((a, b) => b.localeCompare(a));
    return ['ALL', ...sorted];
  }, [competitions, teams, localTeams, localTeamIds, allMatches, getMatchSeason]);

  // Local club matches filtered by selected season
  const seasonMatches = useMemo(() => {
    return allMatches.filter(m => {
      if (!m || (!localTeamIds.has(m.teamAId) && !localTeamIds.has(m.teamBId))) return false;
      if (statsSeasonFilter !== 'ALL' && getMatchSeason(m) !== statsSeasonFilter) return false;
      return true;
    });
  }, [allMatches, localTeamIds, statsSeasonFilter, getMatchSeason]);

  const seasonCompetitions = useMemo(() => {
    if (!Array.isArray(competitions)) return [];
    if (statsSeasonFilter === 'ALL') return competitions;
    return competitions.filter(c => getCompetitionSeason(c, teams, allMatches) === statsSeasonFilter);
  }, [competitions, teams, allMatches, statsSeasonFilter]);

  const seasonLocalTeams = useMemo(() => {
    if (statsSeasonFilter === 'ALL') return localTeams;
    const activeTeamIdsInSeason = new Set<string>();
    seasonMatches.forEach(m => {
      if (localTeamIds.has(m.teamAId)) activeTeamIdsInSeason.add(m.teamAId);
      if (localTeamIds.has(m.teamBId)) activeTeamIdsInSeason.add(m.teamBId);
    });
    seasonCompetitions.forEach(c => {
      if (c.teamId && localTeamIds.has(c.teamId)) activeTeamIdsInSeason.add(c.teamId);
    });
    return localTeams.filter(tm => {
      if (activeTeamIdsInSeason.has(tm.id)) return true;
      return tm.season ? resolveSeasonYearFromId(tm.season) === statsSeasonFilter : true;
    });
  }, [localTeams, localTeamIds, seasonMatches, seasonCompetitions, statsSeasonFilter]);

  const seasonLocalTeamIds = useMemo(() => new Set(seasonLocalTeams.map(tm => tm.id)), [seasonLocalTeams]);

  // Category filter options scoped to the active season
  const categoryOptions = useMemo(() => {
    const teamsForOptions = statsSeasonFilter === 'ALL'
      ? teams
      : [...seasonLocalTeams, ...teams.filter(tm => tm.isRival)];
    return buildCategoryFilterOptions(teamsForOptions, t, seasonCompetitions);
  }, [statsSeasonFilter, teams, seasonLocalTeams, t, seasonCompetitions]);

  const statsCategoryTabs = useMemo((): CategoryTabItem[] => {
    const tabs: CategoryTabItem[] = [];
    if (seasonMatches.length > 0) {
      tabs.push({
        id: 'ALL',
        category: 'ALL',
        label: 'Todas',
        count: seasonMatches.length
      });
    }

    const catOptions = categoryOptions.filter(o => o.id.startsWith('cat:'));
    catOptions.forEach(opt => {
      const catName = opt.category;
      const catTeamIds = new Set(opt.teamIds);

      const catMatchesCount = seasonMatches.filter(m => {
        if (catTeamIds.has(m.teamAId) || catTeamIds.has(m.teamBId)) return true;
        if (m.competitionId && compByIdMap.has(m.competitionId)) {
          return doesCompetitionMatchCategoryFilter(compByIdMap.get(m.competitionId)!, opt.id, categoryOptions, teams, seasonMatches);
        }
        return false;
      }).length;

      const relatedTeamOpts = categoryOptions.filter(
        o => o.id.startsWith('team:') && getNormalizedCategoryKey(o.category) === getNormalizedCategoryKey(catName)
      );

      const subTeams = relatedTeamOpts
        .map(tOpt => {
          const tid = tOpt.id.replace('team:', '');
          const subCount = seasonMatches.filter(m => m.teamAId === tid || m.teamBId === tid).length;
          return {
            id: tOpt.id,
            label: tOpt.label,
            count: subCount
          };
        })
        .filter(st => st.count > 0);

      if (catMatchesCount > 0) {
        tabs.push({
          id: opt.id,
          category: catName,
          label: catName,
          count: catMatchesCount,
          subTeams: subTeams.length > 1 ? subTeams : undefined
        });
      }
    });

    return tabs;
  }, [categoryOptions, seasonMatches, compByIdMap, teams]);

  useEffect(() => {
    if (statsCategoryTabs.length === 0) {
      if (statsTeamFilter !== 'ALL') setStatsTeamFilter('ALL');
      return;
    }
    const isValid = statsCategoryTabs.some(
      tab => tab.id === statsTeamFilter || tab.subTeams?.some(st => st.id === statsTeamFilter)
    );
    if (!isValid) {
      setStatsTeamFilter(statsCategoryTabs[0].id);
    }
  }, [statsCategoryTabs, statsTeamFilter, setStatsTeamFilter]);

  const activeCategoryOpt = useMemo(() => {
    return categoryOptions.find(o => o.id === statsTeamFilter) || categoryOptions[0];
  }, [categoryOptions, statsTeamFilter]);

  const targetTeamIdSet = useMemo(() => {
    return !activeCategoryOpt || activeCategoryOpt.id === 'ALL' ? null : new Set(activeCategoryOpt.teamIds);
  }, [activeCategoryOpt]);

  // Filtered matches for collective statistics
  const filteredMatches = useMemo(() => {
    return seasonMatches.filter(m => {
      // Category / team filter
      if (targetTeamIdSet) {
        const isTeamInMatch = targetTeamIdSet.has(m.teamAId) || targetTeamIdSet.has(m.teamBId);
        if (!isTeamInMatch) return false;
      }

      // Competition filter
      if (statsCompetitionFilter !== 'ALL') {
        if (m.competitionId !== statsCompetitionFilter && m.eventType !== statsCompetitionFilter) {
          return false;
        }
      }

      return true;
    });
  }, [seasonMatches, targetTeamIdSet, statsCompetitionFilter]);

  // Active competition data (for official FCF context)
  const activeCompetition = useMemo(() => {
    if (statsCompetitionFilter !== 'ALL') {
      return seasonCompetitions.find(c => c.id === statsCompetitionFilter) || null;
    }
    if (targetTeamIdSet) {
      return seasonCompetitions.find(c => c.teamId && targetTeamIdSet.has(c.teamId) && c.fcfStandings && c.fcfStandings.length > 0) || null;
    }
    return seasonCompetitions.find(c => c.fcfStandings && c.fcfStandings.length > 0) || null;
  }, [seasonCompetitions, statsCompetitionFilter, targetTeamIdSet]);

  const officialStandingRow = useMemo(() => {
    if (!activeCompetition?.fcfStandings || activeCompetition.fcfStandings.length === 0) return null;
    const targetTeams = targetTeamIdSet 
      ? teams.filter(t => targetTeamIdSet.has(t.id))
      : localTeams;

    for (const team of targetTeams) {
      const cleanTeam = (team.name || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
      const code = team.fcfTeamId || (team as any).codequipo;
      const row = activeCompetition.fcfStandings.find(r => {
        if (code && r.teamCode && String(r.teamCode) === String(code)) return true;
        const cleanR = (r.teamName || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
        return cleanR === cleanTeam || cleanR.includes(cleanTeam) || cleanTeam.includes(cleanR);
      });
      if (row) return { row, competitionName: activeCompetition.name, totalTeams: activeCompetition.fcfStandings.length };
    }
    return null;
  }, [activeCompetition, targetTeamIdSet, teams, localTeams]);

  // Collective Team Stats Calculation with Home vs Away and Goal Timing Distribution
  const teamCollectiveStats = useMemo(() => {
    let wins = 0;
    let draws = 0;
    let losses = 0;
    let goalsFor = 0;
    let goalsAgainst = 0;
    let totalFouls = 0;
    let totalYellows = 0;
    let totalReds = 0;

    let homePlayed = 0, homeWins = 0, homeDraws = 0, homeLosses = 0, homeGf = 0, homeGc = 0;
    let awayPlayed = 0, awayWins = 0, awayDraws = 0, awayLosses = 0, awayGf = 0, awayGc = 0;

    let fcfActaMatchesCount = 0;
    let liveTrackedMatchesCount = 0;

    // Time interval distribution (1st half 1-10, 11-20; 2nd half 21-30, 31-40+)
    const timeSlots = {
      h1Early: { gf: 0, gc: 0, label: "1ª Parte (1'-10')" },
      h1Late: { gf: 0, gc: 0, label: "1ª Parte (11'-20')" },
      h2Early: { gf: 0, gc: 0, label: "2ª Parte (21'-30')" },
      h2Late: { gf: 0, gc: 0, label: "2ª Parte (31'-40'+)" },
    };

    const recentForm: Array<{ result: 'W' | 'D' | 'L'; score: string; opponent: string; date: string; isHome: boolean }> = [];

    const scoredMatches = filteredMatches.filter(m => m.status === 'FINISHED' || (m.scoreA !== undefined && m.scoreB !== undefined));

    scoredMatches.forEach(m => {
      const teamAObj = teams.find(t => t.id === m.teamAId);
      const teamBObj = teams.find(t => t.id === m.teamBId);
      const isTeamAOur = Boolean(teamAObj && !teamAObj.isRival);
      const isTeamBOur = Boolean(teamBObj && !teamBObj.isRival);

      let isTeamA = true;
      if (isTeamBOur && !isTeamAOur) {
        isTeamA = false;
      } else if (isTeamAOur && !isTeamBOur) {
        isTeamA = true;
      } else if (m.isMyTeamLocal !== undefined) {
        isTeamA = m.isMyTeamLocal;
      } else if (targetTeamIdSet) {
        if (targetTeamIdSet.has(m.teamBId) && !targetTeamIdSet.has(m.teamAId)) {
          isTeamA = false;
        } else {
          isTeamA = targetTeamIdSet.has(m.teamAId);
        }
      } else if (localTeamIds.has(m.teamBId) && !localTeamIds.has(m.teamAId)) {
        isTeamA = false;
      } else {
        isTeamA = localTeamIds.has(m.teamAId);
      }

      const ourScore = isTeamA ? (m.scoreA || 0) : (m.scoreB || 0);
      const rivalScore = isTeamA ? (m.scoreB || 0) : (m.scoreA || 0);
      const rivalTeamId = isTeamA ? m.teamBId : m.teamAId;
      const opponentName = teams.find(t => t.id === rivalTeamId)?.name || t('rival');

      goalsFor += ourScore;
      goalsAgainst += rivalScore;

      let res: 'W' | 'D' | 'L' = 'D';
      if (ourScore > rivalScore) {
        wins++;
        res = 'W';
      } else if (ourScore === rivalScore) {
        draws++;
        res = 'D';
      } else {
        losses++;
        res = 'L';
      }

      // Track Home vs Away
      if (isTeamA) {
        homePlayed++;
        homeGf += ourScore;
        homeGc += rivalScore;
        if (res === 'W') homeWins++;
        else if (res === 'D') homeDraws++;
        else homeLosses++;
      } else {
        awayPlayed++;
        awayGf += ourScore;
        awayGc += rivalScore;
        if (res === 'W') awayWins++;
        else if (res === 'D') awayDraws++;
        else awayLosses++;
      }

      // Data provenance tracking
      const hasFcfData = Boolean(m.fcfOfficialData && (m.fcfOfficialData.officialGoals || m.fcfOfficialData.officialCards || m.fcfOfficialData.jugadores_equipo_local));
      const hasLiveEvents = Boolean(m.events && m.events.length > 0);
      if (hasFcfData) fcfActaMatchesCount++;
      if (hasLiveEvents) liveTrackedMatchesCount++;

      // Track Fouls & Cards from live events
      let matchEventsYellows = 0;
      let matchEventsReds = 0;
      (m.events || []).forEach(e => {
        const isOurEvent = isTeamA ? (e.teamId === m.teamAId) : (e.teamId === m.teamBId);
        if (isOurEvent) {
          if (e.type === 'FOUL') totalFouls++;
          if (e.type === 'YELLOW_CARD') { totalYellows++; matchEventsYellows++; }
          if (e.type === 'RED_CARD') { totalReds++; matchEventsReds++; }
        }
      });

      // Track Cards from FCF Official Data if not already in events
      if (m.fcfOfficialData?.officialCards && Array.isArray(m.fcfOfficialData.officialCards)) {
        let fcfY = 0;
        let fcfR = 0;
        m.fcfOfficialData.officialCards.forEach((c: any) => {
          const isHomeCard = c.team === 'home' || c.team === '1' || c.isHome;
          const isAwayCard = c.team === 'away' || c.team === '2' || c.isAway;
          const isOurCard = isTeamA ? isHomeCard : isAwayCard;
          if (isOurCard || (!isHomeCard && !isAwayCard)) {
            const cardStr = String(c.cardType || c.tipo || '').toUpperCase();
            if (cardStr.includes('YELLOW') || cardStr === 'AMARILLA' || cardStr === 'GROGA') fcfY++;
            else if (cardStr.includes('RED') || cardStr.includes('BLUE') || cardStr === 'ROJA' || cardStr === 'VERMELLA' || cardStr.includes('DOUBLE')) fcfR++;
          }
        });
        if (fcfY > matchEventsYellows) totalYellows += (fcfY - matchEventsYellows);
        if (fcfR > matchEventsReds) totalReds += (fcfR - matchEventsReds);
      }

      // Track Goal Timing Distribution (Franjas temporales)
      if (m.fcfOfficialData?.officialGoals && Array.isArray(m.fcfOfficialData.officialGoals) && m.fcfOfficialData.officialGoals.length > 0) {
        m.fcfOfficialData.officialGoals.forEach((og: any) => {
          const min = parseInt(og.minute || og.minuto || '0') || 0;
          const isHomeGoal = og.team === 'home' || og.team === '1' || og.isHome;
          const isAwayGoal = og.team === 'away' || og.team === '2' || og.isAway;
          const isOurGoal = isTeamA ? isHomeGoal : isAwayGoal;
          const count = parseInt(og.goals || og.goles || '1') || 1;

          if (min <= 10) {
            if (isOurGoal) timeSlots.h1Early.gf += count; else timeSlots.h1Early.gc += count;
          } else if (min <= 20) {
            if (isOurGoal) timeSlots.h1Late.gf += count; else timeSlots.h1Late.gc += count;
          } else if (min <= 30) {
            if (isOurGoal) timeSlots.h2Early.gf += count; else timeSlots.h2Early.gc += count;
          } else {
            if (isOurGoal) timeSlots.h2Late.gf += count; else timeSlots.h2Late.gc += count;
          }
        });
      } else if (m.events && Array.isArray(m.events)) {
        m.events.filter(e => e.type === 'GOAL').forEach(e => {
          const min = e.minute || 0;
          const isOurGoal = isTeamA ? (e.teamId === m.teamAId) : (e.teamId === m.teamBId);
          if (min <= 10) {
            if (isOurGoal) timeSlots.h1Early.gf += 1; else timeSlots.h1Early.gc += 1;
          } else if (min <= 20) {
            if (isOurGoal) timeSlots.h1Late.gf += 1; else timeSlots.h1Late.gc += 1;
          } else if (min <= 30) {
            if (isOurGoal) timeSlots.h2Early.gf += 1; else timeSlots.h2Early.gc += 1;
          } else {
            if (isOurGoal) timeSlots.h2Late.gf += 1; else timeSlots.h2Late.gc += 1;
          }
        });
      }

      recentForm.push({
        result: res,
        score: `${ourScore} - ${rivalScore}`,
        opponent: opponentName,
        date: m.date || '',
        isHome: isTeamA
      });
    });

    const totalPlayed = wins + draws + losses;
    const winRate = totalPlayed > 0 ? Math.round((wins / totalPlayed) * 100) : 0;
    const avgGoalsFor = totalPlayed > 0 ? (goalsFor / totalPlayed).toFixed(2) : '0.00';
    const avgGoalsAgainst = totalPlayed > 0 ? (goalsAgainst / totalPlayed).toFixed(2) : '0.00';
    const avgFouls = totalPlayed > 0 ? (totalFouls / totalPlayed).toFixed(1) : '0.0';

    const homePoints = homeWins * 3 + homeDraws;
    const homeWinRate = homePlayed > 0 ? Math.round((homeWins / homePlayed) * 100) : 0;
    const awayPoints = awayWins * 3 + awayDraws;
    const awayWinRate = awayPlayed > 0 ? Math.round((awayWins / awayPlayed) * 100) : 0;

    return {
      totalPlayed,
      wins,
      draws,
      losses,
      goalsFor,
      goalsAgainst,
      goalDiff: goalsFor - goalsAgainst,
      winRate,
      avgGoalsFor,
      avgGoalsAgainst,
      totalFouls,
      avgFouls,
      totalYellows,
      totalReds,
      home: {
        played: homePlayed,
        wins: homeWins,
        draws: homeDraws,
        losses: homeLosses,
        goalsFor: homeGf,
        goalsAgainst: homeGc,
        diff: homeGf - homeGc,
        points: homePoints,
        winRate: homeWinRate
      },
      away: {
        played: awayPlayed,
        wins: awayWins,
        draws: awayDraws,
        losses: awayLosses,
        goalsFor: awayGf,
        goalsAgainst: awayGc,
        diff: awayGf - awayGc,
        points: awayPoints,
        winRate: awayWinRate
      },
      timeSlots,
      fcfActaMatchesCount,
      liveTrackedMatchesCount,
      recentForm: recentForm.slice(-6)
    };
  }, [filteredMatches, targetTeamIdSet, localTeamIds, teams, t]);

  // Filtered players pool (local teams in active season and category filter)
  const availablePlayers = useMemo(() => {
    return (Array.isArray(players) ? players : [])
      .filter(p => seasonLocalTeamIds.has(p.teamId))
      .filter(p => !targetTeamIdSet || targetTeamIdSet.has(p.teamId));
  }, [players, seasonLocalTeamIds, targetTeamIdSet]);

  const tacticalDistribution = useMemo(() => {
    return calculateTacticalFormationDistribution(filteredMatches);
  }, [filteredMatches]);

  // Key Leaders / Honor Badges with resolved dorsals and real stats
  const leaders = useMemo(() => {
    if (availablePlayers.length === 0) return null;

    // Top Scorer (Pichichi)
    const sortedByGoals = [...availablePlayers].sort((a, b) => (calculatedStats[b.id]?.goals || 0) - (calculatedStats[a.id]?.goals || 0));
    const topScorer = sortedByGoals[0]?.id && (calculatedStats[sortedByGoals[0].id]?.goals || 0) > 0 ? sortedByGoals[0] : null;

    // Top Assister
    const sortedByAssists = [...availablePlayers].sort((a, b) => (calculatedStats[b.id]?.assists || 0) - (calculatedStats[a.id]?.assists || 0));
    const topAssister = sortedByAssists[0]?.id && (calculatedStats[sortedByAssists[0].id]?.assists || 0) > 0 ? sortedByAssists[0] : null;

    // Goalkeepers (Zamora / Seguridad bajo palos)
    const goalkeepers = availablePlayers.filter(p => p.position === 'GK');
    let topGoalkeeper: Player | null = null;
    if (goalkeepers.length > 0) {
      const gksWithParticipation = goalkeepers.filter(gk => (calculatedStats[gk.id]?.matchesPlayed || 0) > 0 || (calculatedStats[gk.id]?.minutesPlayed || 0) > 0);
      if (gksWithParticipation.length > 0) {
        topGoalkeeper = gksWithParticipation.sort((a, b) => {
          const statsA = calculatedStats[a.id];
          const statsB = calculatedStats[b.id];
          const ratioA = (statsA?.goalsConceded || 0) / Math.max(1, statsA?.matchesPlayed || 1);
          const ratioB = (statsB?.goalsConceded || 0) / Math.max(1, statsB?.matchesPlayed || 1);
          if (ratioA !== ratioB) return ratioA - ratioB;
          return (statsB?.cleanSheets || 0) - (statsA?.cleanSheets || 0);
        })[0];
      } else {
        topGoalkeeper = goalkeepers[0];
      }
    }

    // MVP / Most Impact (Goles + Asistencias)
    const sortedByImpact = [...availablePlayers].sort((a, b) => {
      const impA = (calculatedStats[a.id]?.goals || 0) + (calculatedStats[a.id]?.assists || 0);
      const impB = (calculatedStats[b.id]?.goals || 0) + (calculatedStats[b.id]?.assists || 0);
      return impB - impA;
    });
    const mvp = sortedByImpact[0]?.id && ((calculatedStats[sortedByImpact[0].id]?.goals || 0) + (calculatedStats[sortedByImpact[0].id]?.assists || 0)) > 0 ? sortedByImpact[0] : null;

    // Iron Man (Más Minutos o Más Partidos)
    const sortedByMinutes = [...availablePlayers].sort((a, b) => {
      const minB = calculatedStats[b.id]?.minutesPlayed || 0;
      const minA = calculatedStats[a.id]?.minutesPlayed || 0;
      if (minB !== minA) return minB - minA;
      return (calculatedStats[b.id]?.matchesPlayed || 0) - (calculatedStats[a.id]?.matchesPlayed || 0);
    });
    const ironMan = sortedByMinutes[0]?.id && ((calculatedStats[sortedByMinutes[0].id]?.minutesPlayed || 0) > 0 || (calculatedStats[sortedByMinutes[0].id]?.matchesPlayed || 0) > 0) ? sortedByMinutes[0] : null;

    return { topScorer, topAssister, topGoalkeeper, ironMan, mvp };
  }, [availablePlayers, calculatedStats]);

  // Filter and sort players for display
  const displayedPlayers = useMemo(() => {
    let list = [...availablePlayers];

    if (positionFilter !== 'ALL') {
      list = list.filter(p => p.position === positionFilter);
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter(p => 
        p.name.toLowerCase().includes(q) || 
        String(p.number || '').includes(q) ||
        (p.alias && p.alias.toLowerCase().includes(q))
      );
    }

    list.sort((a, b) => {
      const sA = calculatedStats[a.id];
      const sB = calculatedStats[b.id];

      switch (sortBy) {
        case 'goals':
          return (sB?.goals || 0) - (sA?.goals || 0) || (sB?.matchesPlayed || 0) - (sA?.matchesPlayed || 0);
        case 'assists':
          return (sB?.assists || 0) - (sA?.assists || 0);
        case 'minutes':
          return (sB?.minutesPlayed || 0) - (sA?.minutesPlayed || 0);
        case 'goalsConceded':
          return (sA?.goalsConceded || 0) - (sB?.goalsConceded || 0);
        case 'matches':
          return (sB?.matchesPlayed || 0) - (sA?.matchesPlayed || 0);
        case 'number':
          return (a.number || 0) - (b.number || 0);
        case 'name':
          return a.name.localeCompare(b.name);
        default:
          return 0;
      }
    });

    return list;
  }, [availablePlayers, positionFilter, searchQuery, sortBy, calculatedStats]);

  // Filtered competitions for selector (scoped to selected season and category/team)
  const availableCompetitions = useMemo(() => {
    if (!Array.isArray(seasonCompetitions)) return [];
    if (!targetTeamIdSet) return seasonCompetitions;

    const competitionIdsWithMatches = new Set(
      seasonMatches
        .filter(m => targetTeamIdSet.has(m.teamAId) || targetTeamIdSet.has(m.teamBId))
        .map(m => m.competitionId)
    );
    
    return seasonCompetitions.filter(comp => 
      (comp.teamId && targetTeamIdSet.has(comp.teamId)) || competitionIdsWithMatches.has(comp.id)
    );
  }, [seasonCompetitions, targetTeamIdSet, seasonMatches]);

  const hasFriendlyMatchesInScope = useMemo(() => {
    return seasonMatches.some(m =>
      (!targetTeamIdSet || targetTeamIdSet.has(m.teamAId) || targetTeamIdSet.has(m.teamBId)) &&
      m.eventType === 'AMISTOSO' &&
      (!m.competitionId || !compByIdMap.has(m.competitionId))
    );
  }, [seasonMatches, targetTeamIdSet, compByIdMap]);

  return (
    <div className="space-y-3 sm:space-y-4 pb-12">
      {/* Unified Header with Club Crest, Title, Top-Right Season Selector & Action Buttons */}
      <header className="flex items-center gap-2.5 sm:gap-4">
        {clubLogoUrl && (
          <div className="h-[96px] w-[80px] sm:h-[116px] sm:w-[96px] flex items-center justify-center shrink-0">
            <img
              src={clubLogoUrl}
              alt="Escudo del Club"
              className="h-full w-full object-contain drop-shadow-md"
              referrerPolicy="no-referrer"
            />
          </div>
        )}

        <div className="flex-1 min-w-0 flex flex-col justify-between gap-2 sm:gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <h1 className="text-xl sm:text-3xl font-black text-white tracking-tight leading-none truncate">
              Estadísticas
            </h1>

            {/* Season Selector Filter in top-right corner */}
            <div className="relative flex items-center min-w-0 w-36 sm:w-44 shrink-0">
              <div className="absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none text-blue-400 flex items-center">
                <Calendar className="w-3.5 h-3.5" />
              </div>
              <select
                value={statsSeasonFilter}
                onChange={(e) => setStatsSeasonFilter(e.target.value)}
                aria-label="Filtrar estadísticas por temporada"
                className="w-full appearance-none bg-zinc-900/90 hover:bg-zinc-800/90 border border-white/10 hover:border-blue-500/50 rounded-xl pl-8 pr-7 py-1.5 text-xs font-bold text-white focus:outline-none focus:ring-2 focus:ring-blue-500/40 transition-all cursor-pointer shadow-sm"
              >
                <option value="ALL" className="bg-zinc-900 text-white py-1.5">
                  Todas las temp.
                </option>
                {statsSeasonFilterOptions.filter(s => s !== 'ALL').map((seasonStr, idx) => (
                  <option
                    key={`STATS_SEASON_FILTER_${seasonStr}_${idx}`}
                    value={seasonStr}
                    className="bg-zinc-900 text-white py-1.5"
                  >
                    {formatSeasonShort(seasonStr)}
                  </option>
                ))}
              </select>
              <div className="absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none text-zinc-400">
                <ChevronDown className="w-3.5 h-3.5" />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-1.5 sm:gap-2 w-full">
            <button 
              onClick={onExportCSV}
              className="h-11 sm:h-12 w-full px-2 sm:px-3.5 bg-emerald-500 hover:bg-emerald-400 text-black rounded-xl transition-all shadow-lg shadow-emerald-500/20 flex items-center justify-center gap-1.5 text-xs sm:text-sm font-black cursor-pointer active:scale-95"
              title={t('exportCsv')}
            >
              <BarChart3 className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
              <span className="truncate">{t('exportCsv')}</span>
            </button>
            <button 
              onClick={onViewReport}
              className="h-11 sm:h-12 w-full px-2 sm:px-3.5 bg-zinc-800 hover:bg-zinc-700 text-white border border-white/10 rounded-xl transition-all shadow-lg flex items-center justify-center gap-1.5 text-xs sm:text-sm font-bold cursor-pointer active:scale-95"
              title={t('viewReport')}
            >
              <FileText className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
              <span className="truncate">{t('viewReport')}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Sub-navigation Tabs + Data Provenance */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 bg-zinc-900/80 p-1.5 rounded-2xl border border-white/10 w-fit flex-wrap">
          <button
            type="button"
            onClick={() => setStatsSubTab('overview')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-black transition-all cursor-pointer ${
              statsSubTab === 'overview'
                ? 'bg-emerald-500 text-black shadow-lg shadow-emerald-500/20'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            <BarChart3 className="w-4 h-4" />
            <span>Rendimiento Actual</span>
          </button>
          <button
            type="button"
            onClick={() => setStatsSubTab('history')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-black transition-all cursor-pointer ${
              statsSubTab === 'history'
                ? 'bg-emerald-500 text-black shadow-lg shadow-emerald-500/20'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            <History className="w-4 h-4" />
            <span>Historial y Traspasos</span>
            {rivalTransitionsCount > 0 && (
              <span
                className={`px-1.5 py-0.5 rounded-full text-[10px] font-black flex items-center gap-1 ${
                  statsSubTab === 'history'
                    ? 'bg-black/20 text-black'
                    : 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                }`}
              >
                <ArrowRightLeft className="w-2.5 h-2.5" />
                {rivalTransitionsCount}
              </span>
            )}
          </button>
        </div>

        {statsSubTab === 'overview' && (
          <div className="hidden md:flex items-center gap-2 bg-zinc-900/90 border border-white/10 px-3 py-1.5 rounded-xl text-xs font-semibold text-zinc-300">
            <span className="flex items-center gap-1 text-emerald-400">
              <CheckCircle2 className="w-3.5 h-3.5" />
              {teamCollectiveStats.fcfActaMatchesCount} actas FCF
            </span>
            <span className="text-zinc-600">•</span>
            <span className="flex items-center gap-1 text-amber-400">
              <Clock className="w-3.5 h-3.5" />
              {teamCollectiveStats.liveTrackedMatchesCount} con directo
            </span>
          </div>
        )}
      </div>

      {statsSubTab === 'history' ? (
        <PlayerHistoryStatsPanel
          careerProfiles={careerProfiles}
          dismissedKeys={dismissedHistoryKeys}
          onDismissRivalLink={(k) => onDismissHistoryLink?.(k)}
          onRestoreDismissedLinks={() => onRestoreHistoryLinks?.()}
          onSelectClubPlayer={onSelectPlayer}
          players={players}
          teams={teams}
          competitions={competitions}
          matches={allMatches}
          onOpenDeduplicationModal={onOpenDeduplicationModal}
        />
      ) : (
        <CategoryWindowsTabs
          tabs={statsCategoryTabs}
          activeFilter={statsTeamFilter}
          categoryFilterOptions={categoryOptions}
          onSelectFilter={setStatsTeamFilter}
          tooltipPrefix="Mostrar estadísticas de"
        >
          {/* Competition Filter inside Windows Panel */}
          {(availableCompetitions.length > 0 || hasFriendlyMatchesInScope) && (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="relative flex items-center w-full sm:w-auto min-w-[220px] max-w-xs">
                <div className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none text-yellow-500 flex items-center gap-1.5">
                  <Trophy className="w-3.5 h-3.5" />
                </div>
                <select
                  value={statsCompetitionFilter}
                  onChange={(e) => setStatsCompetitionFilter(e.target.value)}
                  aria-label="Filtrar por competición"
                  className="w-full appearance-none bg-zinc-950/80 hover:bg-zinc-900 border border-white/10 hover:border-yellow-500/50 rounded-xl pl-9 pr-8 py-2 text-xs font-bold text-white focus:outline-none focus:ring-2 focus:ring-yellow-500/40 transition-all cursor-pointer shadow-sm"
                >
                  <option value="ALL" className="bg-zinc-900 text-white">{t('allCompetitions') || 'Todas las competiciones'}</option>
                  {availableCompetitions.map(comp => (
                    <option key={comp.id} value={comp.id} className="bg-zinc-900 text-white">
                      {comp.name}
                    </option>
                  ))}
                  {hasFriendlyMatchesInScope && (
                    <option value="AMISTOSO" className="bg-zinc-900 text-sky-300">
                      Solo Partidos Amistosos
                    </option>
                  )}
                </select>
                <div className="absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none text-zinc-400">
                  <ChevronDown className="w-4 h-4" />
                </div>
              </div>

              <span className="text-[11px] font-bold text-zinc-400 tabular-nums">
                {filteredMatches.length} {filteredMatches.length === 1 ? 'partido filtrado' : 'partidos filtrados'}
              </span>
            </div>
          )}

      {/* Official FCF League Context Banner (if active competition has FCF standings) */}
      {officialStandingRow && (
        <div className="bg-gradient-to-r from-amber-500/10 via-zinc-900/80 to-zinc-900/80 border border-amber-500/30 rounded-2xl p-4 shadow-xl">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400 shrink-0 font-black text-base">
                {officialStandingRow.row.position}º
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-black uppercase tracking-wider text-amber-400">
                    Posición Oficial FCF
                  </span>
                  <span className="text-[10px] text-zinc-400">
                    ({officialStandingRow.competitionName})
                  </span>
                </div>
                <h3 className="text-sm font-black text-white">
                  {officialStandingRow.row.teamName} — {officialStandingRow.row.points} puntos
                </h3>
              </div>
            </div>

            <div className="flex items-center gap-4 text-xs font-semibold text-zinc-300 overflow-x-auto py-1">
              <div className="text-center">
                <span className="text-[10px] text-zinc-500 block uppercase">PJ</span>
                <span className="font-mono font-bold text-white">{officialStandingRow.row.played}</span>
              </div>
              <div className="text-center">
                <span className="text-[10px] text-emerald-400 block uppercase">PG</span>
                <span className="font-mono font-bold text-emerald-400">{officialStandingRow.row.won}</span>
              </div>
              <div className="text-center">
                <span className="text-[10px] text-amber-400 block uppercase">PE</span>
                <span className="font-mono font-bold text-amber-400">{officialStandingRow.row.drawn}</span>
              </div>
              <div className="text-center">
                <span className="text-[10px] text-rose-400 block uppercase">PP</span>
                <span className="font-mono font-bold text-rose-400">{officialStandingRow.row.lost}</span>
              </div>
              <div className="text-center">
                <span className="text-[10px] text-zinc-500 block uppercase">GF/GC</span>
                <span className="font-mono font-bold text-white">{officialStandingRow.row.goalsFor}:{officialStandingRow.row.goalsAgainst}</span>
              </div>
              <div className="text-center">
                <span className="text-[10px] text-zinc-500 block uppercase">DG</span>
                <span className="font-mono font-bold text-amber-300">
                  {officialStandingRow.row.goalDiff > 0 ? `+${officialStandingRow.row.goalDiff}` : officialStandingRow.row.goalDiff}
                </span>
              </div>
              <div className="text-center">
                <span className="text-[10px] text-zinc-500 block uppercase">Liga</span>
                <span className="font-mono text-xs text-zinc-400">{officialStandingRow.row.position} / {officialStandingRow.totalTeams}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Collective Performance Dashboard */}
      <div className="bg-zinc-950/60 border border-white/10 rounded-2xl p-4 sm:p-5 shadow-xl space-y-5">
        <div className="flex items-center justify-between border-b border-white/5 pb-3">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-emerald-400" />
            <h2 className="text-sm font-black text-white uppercase tracking-wider">
              {t('teamOverview')}
            </h2>
          </div>
          <span className="text-[11px] text-zinc-400 font-semibold">
            {teamCollectiveStats.totalPlayed} partidos computados
          </span>
        </div>

        {/* Collective Metrics Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
          {/* Matches Record */}
          <div className="bg-zinc-950/60 p-3 rounded-xl border border-zinc-800/60 flex flex-col justify-center">
            <span className="text-[10px] text-zinc-400 font-black uppercase tracking-wider">{t('record')} (V-E-D)</span>
            <div className="flex items-baseline gap-1.5 mt-1">
              <span className="text-lg font-black text-emerald-400">{teamCollectiveStats.wins}V</span>
              <span className="text-sm font-bold text-amber-400">{teamCollectiveStats.draws}E</span>
              <span className="text-sm font-bold text-rose-400">{teamCollectiveStats.losses}D</span>
            </div>
            <span className="text-[10px] text-zinc-500 font-semibold mt-0.5">{teamCollectiveStats.winRate}% {t('winRate')}</span>
          </div>

          {/* Goals For */}
          <div className="bg-zinc-950/60 p-3 rounded-xl border border-zinc-800/60 flex flex-col justify-center">
            <span className="text-[10px] text-zinc-400 font-black uppercase tracking-wider">{t('goalsFor')} (GF)</span>
            <div className="text-lg font-black text-white mt-1 flex items-baseline gap-1">
              {teamCollectiveStats.goalsFor}
              <span className="text-[10px] text-zinc-500 font-semibold">({teamCollectiveStats.avgGoalsFor}/p)</span>
            </div>
            <span className="text-[10px] text-emerald-500 font-semibold mt-0.5">Producción Ofensiva</span>
          </div>

          {/* Goals Against */}
          <div className="bg-zinc-950/60 p-3 rounded-xl border border-zinc-800/60 flex flex-col justify-center">
            <span className="text-[10px] text-zinc-400 font-black uppercase tracking-wider">{t('goalsAgainst')} (GC)</span>
            <div className="text-lg font-black text-white mt-1 flex items-baseline gap-1">
              {teamCollectiveStats.goalsAgainst}
              <span className="text-[10px] text-zinc-500 font-semibold">({teamCollectiveStats.avgGoalsAgainst}/p)</span>
            </div>
            <span className="text-[10px] text-rose-400 font-semibold mt-0.5">Solidez Defensiva</span>
          </div>

          {/* Goal Difference */}
          <div className="bg-zinc-950/60 p-3 rounded-xl border border-zinc-800/60 flex flex-col justify-center">
            <span className="text-[10px] text-zinc-400 font-black uppercase tracking-wider">{t('goalDiff')}</span>
            <div className={`text-lg font-black mt-1 ${teamCollectiveStats.goalDiff >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
              {teamCollectiveStats.goalDiff > 0 ? `+${teamCollectiveStats.goalDiff}` : teamCollectiveStats.goalDiff}
            </div>
            <span className="text-[10px] text-zinc-500 font-semibold mt-0.5">Diferencial</span>
          </div>

          {/* Discipline (Cards & Fouls) */}
          <div className="bg-zinc-950/60 p-3 rounded-xl border border-zinc-800/60 flex flex-col justify-center">
            <span className="text-[10px] text-zinc-400 font-black uppercase tracking-wider">Control Disciplinario</span>
            <div className="flex items-center gap-2 mt-1">
              <span className="text-xs font-bold text-amber-400 flex items-center gap-0.5">
                <span className="w-2 h-3 bg-amber-400 rounded-[1px] inline-block" /> {teamCollectiveStats.totalYellows}
              </span>
              <span className="text-xs font-bold text-rose-500 flex items-center gap-0.5">
                <span className="w-2 h-3 bg-rose-500 rounded-[1px] inline-block" /> {teamCollectiveStats.totalReds}
              </span>
              <span className="text-xs font-bold text-zinc-400">
                {teamCollectiveStats.totalFouls}F
              </span>
            </div>
            <span className="text-[10px] text-zinc-500 font-semibold mt-0.5">
              {teamCollectiveStats.avgFouls} faltas/partido
            </span>
          </div>

          {/* Recent Form Badges */}
          <div className="bg-zinc-950/60 p-3 rounded-xl border border-zinc-800/60 flex flex-col justify-center">
            <span className="text-[10px] text-zinc-400 font-black uppercase tracking-wider mb-1.5">{t('recentForm')}</span>
            {teamCollectiveStats.recentForm.length > 0 ? (
              <div className="flex items-center gap-1.5">
                {teamCollectiveStats.recentForm.map((item, idx) => (
                  <div
                    key={idx}
                    className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-black shadow-sm ${
                      item.result === 'W' 
                        ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40' 
                        : item.result === 'D' 
                          ? 'bg-amber-500/20 text-amber-400 border border-amber-500/40' 
                          : 'bg-rose-500/20 text-rose-400 border border-rose-500/40'
                    }`}
                    title={`${item.result === 'W' ? 'Victoria' : item.result === 'D' ? 'Empate' : 'Derrota'} (${item.score}) vs ${item.opponent} ${item.isHome ? '(Casa)' : '(Fuera)'}`}
                  >
                    {item.result}
                  </div>
                ))}
              </div>
            ) : (
              <span className="text-[10px] text-zinc-500 italic">Sin partidos aún</span>
            )}
            <span className="text-[9px] text-zinc-500 font-semibold mt-1">Últimos {teamCollectiveStats.recentForm.length} encuentros</span>
          </div>
        </div>

        {/* PROFESSIONAL MODULE 1: RENDIMIENTO CASA VS FUERA */}
        <div className="pt-2">
          <div className="flex items-center gap-2 mb-2.5">
            <Home className="w-4 h-4 text-amber-400" />
            <h3 className="text-xs font-black uppercase text-zinc-300 tracking-wider">
              Rendimiento Contextual: Local (Casa) vs Visitante (Fuera)
            </h3>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {/* Casa (Local) */}
            <div className="bg-zinc-950/50 border border-white/5 rounded-xl p-3.5 space-y-2">
              <div className="flex items-center justify-between border-b border-white/5 pb-2">
                <span className="flex items-center gap-1.5 text-xs font-black text-amber-400 uppercase tracking-wider">
                  <Home className="w-3.5 h-3.5" /> En Casa (Local)
                </span>
                <span className="text-xs font-mono font-bold text-white">
                  {teamCollectiveStats.home.points} pts ({teamCollectiveStats.home.winRate}% victorias)
                </span>
              </div>
              <div className="grid grid-cols-4 gap-2 text-center pt-1">
                <div className="bg-zinc-900/60 p-2 rounded-lg">
                  <span className="text-[9px] text-zinc-500 uppercase block">Partidos</span>
                  <span className="text-sm font-black text-white">{teamCollectiveStats.home.played}</span>
                </div>
                <div className="bg-zinc-900/60 p-2 rounded-lg">
                  <span className="text-[9px] text-zinc-500 uppercase block">V / E / D</span>
                  <span className="text-xs font-bold text-white font-mono">
                    {teamCollectiveStats.home.wins}-{teamCollectiveStats.home.draws}-{teamCollectiveStats.home.losses}
                  </span>
                </div>
                <div className="bg-zinc-900/60 p-2 rounded-lg">
                  <span className="text-[9px] text-emerald-400 uppercase block">Goles a Favor</span>
                  <span className="text-sm font-black text-emerald-400">{teamCollectiveStats.home.goalsFor}</span>
                </div>
                <div className="bg-zinc-900/60 p-2 rounded-lg">
                  <span className="text-[9px] text-rose-400 uppercase block">Goles Contra</span>
                  <span className="text-sm font-black text-rose-400">{teamCollectiveStats.home.goalsAgainst}</span>
                </div>
              </div>
            </div>

            {/* Fuera (Visitante) */}
            <div className="bg-zinc-950/50 border border-white/5 rounded-xl p-3.5 space-y-2">
              <div className="flex items-center justify-between border-b border-white/5 pb-2">
                <span className="flex items-center gap-1.5 text-xs font-black text-blue-400 uppercase tracking-wider">
                  <Compass className="w-3.5 h-3.5" /> A Domicilio (Fuera)
                </span>
                <span className="text-xs font-mono font-bold text-white">
                  {teamCollectiveStats.away.points} pts ({teamCollectiveStats.away.winRate}% victorias)
                </span>
              </div>
              <div className="grid grid-cols-4 gap-2 text-center pt-1">
                <div className="bg-zinc-900/60 p-2 rounded-lg">
                  <span className="text-[9px] text-zinc-500 uppercase block">Partidos</span>
                  <span className="text-sm font-black text-white">{teamCollectiveStats.away.played}</span>
                </div>
                <div className="bg-zinc-900/60 p-2 rounded-lg">
                  <span className="text-[9px] text-zinc-500 uppercase block">V / E / D</span>
                  <span className="text-xs font-bold text-white font-mono">
                    {teamCollectiveStats.away.wins}-{teamCollectiveStats.away.draws}-{teamCollectiveStats.away.losses}
                  </span>
                </div>
                <div className="bg-zinc-900/60 p-2 rounded-lg">
                  <span className="text-[9px] text-emerald-400 uppercase block">Goles a Favor</span>
                  <span className="text-sm font-black text-emerald-400">{teamCollectiveStats.away.goalsFor}</span>
                </div>
                <div className="bg-zinc-900/60 p-2 rounded-lg">
                  <span className="text-[9px] text-rose-400 uppercase block">Goles Contra</span>
                  <span className="text-sm font-black text-rose-400">{teamCollectiveStats.away.goalsAgainst}</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* PROFESSIONAL MODULE 2: DISTRIBUCIÓN TEMPORAL DE GOLES */}
        <div className="pt-2">
          <div className="flex items-center justify-between mb-2.5">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-emerald-400" />
              <h3 className="text-xs font-black uppercase text-zinc-300 tracking-wider">
                Distribución Temporal de Goles (Franjas Minutarias Futsal)
              </h3>
            </div>
            <span className="text-[10px] text-zinc-500 font-semibold">
              Marcados vs Encajados
            </span>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
            {Object.entries(teamCollectiveStats.timeSlots).map(([key, slot]) => {
              const totalSlotGoals = slot.gf + slot.gc;
              const gfPct = totalSlotGoals > 0 ? Math.round((slot.gf / totalSlotGoals) * 100) : 50;
              return (
                <div key={key} className="bg-zinc-950/50 p-3 rounded-xl border border-white/5 space-y-2">
                  <span className="text-[10px] font-black uppercase text-zinc-400 tracking-wider block">
                    {slot.label}
                  </span>
                  <div className="flex items-baseline justify-between">
                    <span className="text-sm font-black text-emerald-400">+{slot.gf} GF</span>
                    <span className="text-sm font-black text-rose-400">-{slot.gc} GC</span>
                  </div>
                  <div className="w-full bg-zinc-900 h-2 rounded-full overflow-hidden flex">
                    <div 
                      className="bg-emerald-500 h-full transition-all" 
                      style={{ width: `${totalSlotGoals > 0 ? gfPct : 50}%` }}
                      title={`Goles a favor: ${slot.gf}`}
                    />
                    <div 
                      className="bg-rose-500 h-full transition-all" 
                      style={{ width: `${totalSlotGoals > 0 ? 100 - gfPct : 50}%` }}
                      title={`Goles en contra: ${slot.gc}`}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Global Tactical Formations (1-2-1, 3-1, 2-2, 4-0, 5v4) */}
        {tacticalDistribution.length > 0 && (
          <div className="pt-2 border-t border-white/5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black uppercase text-zinc-300 tracking-wider flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-emerald-400" />
                Sistemas y Formaciones Tácticas en Pista (1-2-1, 3-1, 5vs4)
              </span>
              <span className="text-[10px] text-zinc-500 font-semibold">
                {filteredMatches.length} partidos analizados
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center bg-zinc-950/40 p-4 rounded-2xl border border-zinc-800/50">
              <div className="h-48 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={tacticalDistribution}
                      cx="50%"
                      cy="50%"
                      innerRadius={40}
                      outerRadius={65}
                      paddingAngle={4}
                      dataKey="totalSeconds"
                      nameKey="name"
                    >
                      {tacticalDistribution.map((entry, index) => (
                        <Cell key={`cell-tac-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <RechartsTooltip 
                      contentStyle={{ backgroundColor: '#18181b', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '12px' }}
                      itemStyle={{ color: '#fff', fontSize: '11px', fontWeight: 'bold' }}
                      formatter={(val: any) => [`${Math.floor(Number(val) / 60)} min`, 'Tiempo']}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <div className="space-y-2 max-h-48 overflow-y-auto custom-scrollbar pr-1">
                {tacticalDistribution.map((form) => (
                  <div key={form.name} className="bg-zinc-900/60 p-2 rounded-xl border border-white/5 flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-3 h-3 rounded-full shrink-0 shadow-sm" style={{ backgroundColor: form.color }} />
                      <div className="min-w-0">
                        <span className="font-bold text-white truncate block">{form.name}</span>
                        <span className="text-[9px] text-zinc-500">{form.matchCount} partidos</span>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="font-black text-white">{form.percentage}%</span>
                      <span className="text-[10px] text-zinc-400 ml-1.5 font-mono">({Math.floor(form.totalSeconds / 60)}m)</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Leaders Podium / Honor Row */}
      {leaders && (
        <div className="space-y-2.5">
          <div className="flex items-center gap-2">
            <Award className="w-4 h-4 text-amber-400" />
            <h2 className="text-xs font-black text-zinc-400 uppercase tracking-widest">
              Líderes de Rendimiento y Menciones de Honor
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {/* Top Scorer (Pichichi) */}
            {leaders.topScorer && (
              <div 
                onClick={() => onSelectPlayer(leaders.topScorer!)}
                className="bg-zinc-900/60 hover:bg-zinc-800/80 border border-yellow-500/20 rounded-2xl p-3 flex items-center gap-3 transition-all cursor-pointer group"
              >
                <div className="relative w-12 h-12 rounded-full overflow-hidden bg-zinc-800 border-2 border-yellow-500/40 shrink-0">
                  {leaders.topScorer.photoUrl ? (
                    <img src={leaders.topScorer.photoUrl} alt={leaders.topScorer.name} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center font-black text-yellow-500">
                      {leaders.topScorer.name.charAt(0).toUpperCase()}
                    </div>
                  )}
                  {leaders.topScorer.number !== undefined && (
                    <span className="absolute bottom-0 right-0 bg-yellow-500 text-black text-[9px] font-black px-1 rounded-tl-md">
                      #{leaders.topScorer.number}
                    </span>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1 text-[10px] font-black text-yellow-500 uppercase tracking-wider">
                    <Trophy className="w-3 h-3" />
                    Pichichi (Máximo Goleador)
                  </div>
                  <h3 className="font-bold text-xs text-white truncate group-hover:text-yellow-400 transition-colors">
                    {leaders.topScorer.name}
                  </h3>
                  <p className="text-xs font-black text-emerald-400">
                    {calculatedStats[leaders.topScorer.id]?.goals || 0} <span className="text-[10px] text-zinc-500 font-semibold">{t('goals').toLowerCase()}</span>
                    <span className="text-[10px] text-zinc-400 ml-1 font-mono">
                      ({((calculatedStats[leaders.topScorer.id]?.goals || 0) / Math.max(1, calculatedStats[leaders.topScorer.id]?.matchesPlayed || 1)).toFixed(2)} G/P)
                    </span>
                  </p>
                </div>
              </div>
            )}

            {/* Top Assister */}
            {leaders.topAssister && (
              <div 
                onClick={() => onSelectPlayer(leaders.topAssister!)}
                className="bg-zinc-900/60 hover:bg-zinc-800/80 border border-blue-500/20 rounded-2xl p-3 flex items-center gap-3 transition-all cursor-pointer group"
              >
                <div className="relative w-12 h-12 rounded-full overflow-hidden bg-zinc-800 border-2 border-blue-500/40 shrink-0">
                  {leaders.topAssister.photoUrl ? (
                    <img src={leaders.topAssister.photoUrl} alt={leaders.topAssister.name} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center font-black text-blue-400">
                      {leaders.topAssister.name.charAt(0).toUpperCase()}
                    </div>
                  )}
                  {leaders.topAssister.number !== undefined && (
                    <span className="absolute bottom-0 right-0 bg-blue-500 text-white text-[9px] font-black px-1 rounded-tl-md">
                      #{leaders.topAssister.number}
                    </span>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1 text-[10px] font-black text-blue-400 uppercase tracking-wider">
                    <Target className="w-3 h-3" />
                    Mejor Asistente
                  </div>
                  <h3 className="font-bold text-xs text-white truncate group-hover:text-blue-400 transition-colors">
                    {leaders.topAssister.name}
                  </h3>
                  <p className="text-xs font-black text-blue-400">
                    {calculatedStats[leaders.topAssister.id]?.assists || 0} <span className="text-[10px] text-zinc-500 font-semibold">asistencias</span>
                  </p>
                </div>
              </div>
            )}

            {/* Top Goalkeeper (Zamora) */}
            {leaders.topGoalkeeper && (
              <div 
                onClick={() => onSelectPlayer(leaders.topGoalkeeper!)}
                className="bg-zinc-900/60 hover:bg-zinc-800/80 border border-amber-500/30 rounded-2xl p-3 flex items-center gap-3 transition-all cursor-pointer group shadow-lg shadow-amber-500/5"
              >
                <div className="relative w-12 h-12 rounded-full overflow-hidden bg-zinc-800 border-2 border-amber-500/50 shrink-0">
                  {leaders.topGoalkeeper.photoUrl ? (
                    <img src={leaders.topGoalkeeper.photoUrl} alt={leaders.topGoalkeeper.name} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center font-black text-amber-400">
                      {leaders.topGoalkeeper.name.charAt(0).toUpperCase()}
                    </div>
                  )}
                  {leaders.topGoalkeeper.number !== undefined && (
                    <span className="absolute bottom-0 right-0 bg-amber-400 text-black text-[9px] font-black px-1 rounded-tl-md">
                      #{leaders.topGoalkeeper.number}
                    </span>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1 text-[10px] font-black text-amber-400 uppercase tracking-wider">
                    <Shield className="w-3 h-3" />
                    Portero (Zamora)
                  </div>
                  <h3 className="font-bold text-xs text-white truncate group-hover:text-amber-400 transition-colors">
                    {leaders.topGoalkeeper.name}
                  </h3>
                  <div className="flex items-center gap-2 text-xs font-bold text-zinc-300">
                    <span className="text-rose-400 font-black">
                      {calculatedStats[leaders.topGoalkeeper.id]?.goalsConceded || 0} <span className="text-[9px] text-zinc-500">GC</span>
                    </span>
                    <span>•</span>
                    <span className="text-emerald-400 font-black">
                      {calculatedStats[leaders.topGoalkeeper.id]?.cleanSheets || 0} <span className="text-[9px] text-zinc-500">P. Cero</span>
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* MVP / Impact (G+A) or Iron Man */}
            {leaders.mvp ? (
              <div 
                onClick={() => onSelectPlayer(leaders.mvp!)}
                className="bg-zinc-900/60 hover:bg-zinc-800/80 border border-emerald-500/20 rounded-2xl p-3 flex items-center gap-3 transition-all cursor-pointer group"
              >
                <div className="relative w-12 h-12 rounded-full overflow-hidden bg-zinc-800 border-2 border-emerald-500/40 shrink-0">
                  {leaders.mvp.photoUrl ? (
                    <img src={leaders.mvp.photoUrl} alt={leaders.mvp.name} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center font-black text-emerald-400">
                      {leaders.mvp.name.charAt(0).toUpperCase()}
                    </div>
                  )}
                  {leaders.mvp.number !== undefined && (
                    <span className="absolute bottom-0 right-0 bg-emerald-500 text-black text-[9px] font-black px-1 rounded-tl-md">
                      #{leaders.mvp.number}
                    </span>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1 text-[10px] font-black text-emerald-400 uppercase tracking-wider">
                    <Flame className="w-3 h-3" />
                    Impacto Total (G+A)
                  </div>
                  <h3 className="font-bold text-xs text-white truncate group-hover:text-emerald-400 transition-colors">
                    {leaders.mvp.name}
                  </h3>
                  <p className="text-xs font-black text-emerald-400">
                    {(calculatedStats[leaders.mvp.id]?.goals || 0) + (calculatedStats[leaders.mvp.id]?.assists || 0)} <span className="text-[10px] text-zinc-500 font-semibold">participaciones</span>
                  </p>
                </div>
              </div>
            ) : leaders.ironMan ? (
              <div 
                onClick={() => onSelectPlayer(leaders.ironMan!)}
                className="bg-zinc-900/60 hover:bg-zinc-800/80 border border-zinc-700/40 rounded-2xl p-3 flex items-center gap-3 transition-all cursor-pointer group"
              >
                <div className="relative w-12 h-12 rounded-full overflow-hidden bg-zinc-800 border-2 border-zinc-500 shrink-0">
                  {leaders.ironMan.photoUrl ? (
                    <img src={leaders.ironMan.photoUrl} alt={leaders.ironMan.name} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center font-black text-zinc-400">
                      {leaders.ironMan.name.charAt(0).toUpperCase()}
                    </div>
                  )}
                  {leaders.ironMan.number !== undefined && (
                    <span className="absolute bottom-0 right-0 bg-zinc-500 text-black text-[9px] font-black px-1 rounded-tl-md">
                      #{leaders.ironMan.number}
                    </span>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1 text-[10px] font-black text-zinc-400 uppercase tracking-wider">
                    <Clock className="w-3 h-3" />
                    Más Participativo
                  </div>
                  <h3 className="font-bold text-xs text-white truncate group-hover:text-white transition-colors">
                    {leaders.ironMan.name}
                  </h3>
                  <p className="text-xs font-black text-zinc-300">
                    {calculatedStats[leaders.ironMan.id]?.matchesPlayed || 0} <span className="text-[10px] text-zinc-500 font-semibold">PJ</span>
                  </p>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      )}

      {/* Controls Bar: View Toggle, Search, Position Filter & Sorting */}
      <div className="space-y-3 pt-2">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* Position Chips */}
          <div className="flex flex-wrap gap-1 bg-zinc-900/80 p-1 rounded-xl border border-white/5">
            {[
              { id: 'ALL', label: t('all') },
              { id: 'GK', label: t('goalkeepers') },
              { id: 'FIXO', label: t('fixos') },
              { id: 'ALA', label: t('alas') },
              { id: 'PIVO', label: t('pivots') },
            ].map((pos) => (
              <button
                key={pos.id}
                onClick={() => setPositionFilter(pos.id as any)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  positionFilter === pos.id
                    ? 'bg-zinc-800 text-white shadow-sm border border-white/10'
                    : 'text-zinc-400 hover:text-white hover:bg-zinc-800/40'
                }`}
              >
                {pos.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-3 flex-wrap">
            {/* View Mode Toggle (Table vs Cards) */}
            <div className="flex items-center bg-zinc-900/80 p-1 rounded-xl border border-white/5">
              <button
                onClick={() => setViewMode('table')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  viewMode === 'table' ? 'bg-zinc-800 text-emerald-400 border border-white/10' : 'text-zinc-400 hover:text-white'
                }`}
                title="Vista Tabla Profesional"
              >
                <LayoutList className="w-3.5 h-3.5" />
                <span>Tabla</span>
              </button>
              <button
                onClick={() => setViewMode('cards')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  viewMode === 'cards' ? 'bg-zinc-800 text-emerald-400 border border-white/10' : 'text-zinc-400 hover:text-white'
                }`}
                title="Vista Tarjetas de Jugador"
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>Fichas</span>
              </button>
            </div>

            {/* Sort Selector */}
            <div className="flex items-center gap-1 bg-zinc-900/80 p-1 rounded-xl border border-white/5">
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as any)}
                className="bg-transparent text-xs font-bold text-white px-2 py-1 focus:outline-none cursor-pointer"
              >
                <option value="goals" className="bg-zinc-900 text-white">{t('goals')}</option>
                <option value="assists" className="bg-zinc-900 text-white">{t('assists')}</option>
                <option value="minutes" className="bg-zinc-900 text-white">{t('minutes')}</option>
                <option value="matches" className="bg-zinc-900 text-white">{t('matches')}</option>
                <option value="number" className="bg-zinc-900 text-white">Dorsal</option>
                <option value="name" className="bg-zinc-900 text-white">{t('playerName')}</option>
                <option value="goalsConceded" className="bg-zinc-900 text-white">{t('goalsConceded')}</option>
              </select>
            </div>
          </div>
        </div>

        {/* Search Input */}
        <div className="relative w-full">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Buscar por nombre o número de dorsal..."
            className="w-full bg-zinc-900/80 border border-white/10 rounded-xl pl-10 pr-10 py-2.5 text-xs font-medium text-white placeholder-zinc-500 focus:outline-none focus:border-emerald-500/50 transition-all"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-3.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Players Section Header */}
      <div className="flex items-center justify-between text-xs text-zinc-400 font-semibold px-1">
        <span>{displayedPlayers.length} {displayedPlayers.length === 1 ? 'jugador en plantilla' : 'jugadores en plantilla'}</span>
        {positionFilter !== 'ALL' && (
          <span className="text-emerald-400 font-bold uppercase text-[10px]">
            {POSITION_LABELS[positionFilter] || positionFilter}
          </span>
        )}
      </div>

      {/* VIEW 1: TABLA PROFESIONAL DE PLANTILLA */}
      {viewMode === 'table' ? (
        <div className="w-full overflow-x-auto rounded-2xl border border-white/10 bg-zinc-900/50 shadow-xl">
          <table className="w-full text-left border-collapse min-w-[760px] text-xs">
            <thead>
              <tr className="bg-black/60 border-b border-white/10 text-[10px] uppercase tracking-wider text-zinc-400">
                <th className="py-3 px-3 font-black text-center w-12">#</th>
                <th className="py-3 px-3 font-black">Jugador</th>
                <th className="py-3 px-3 font-black text-center w-20">Pos</th>
                <th className="py-3 px-3 font-black text-center w-14">PJ</th>
                <th className="py-3 px-3 font-black text-center w-16 text-amber-400">Goles</th>
                <th className="py-3 px-3 font-black text-center w-16 text-zinc-400">G/P</th>
                <th className="py-3 px-3 font-black text-center w-14 text-blue-400">Asist</th>
                <th className="py-3 px-3 font-black text-center w-16 text-emerald-400">G+A</th>
                <th className="py-3 px-3 font-black text-center w-20 text-zinc-400">Minutos</th>
                <th className="py-3 px-3 font-black text-center w-16 text-zinc-400">Faltas</th>
                <th className="py-3 px-3 font-black text-center w-20">Tarjetas</th>
                <th className="py-3 px-3 font-black text-center w-20 text-zinc-400">Portería</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {displayedPlayers.length > 0 ? (
                displayedPlayers.map((player) => {
                  const s = calculatedStats[player.id] || {};
                  const pj = s.matchesPlayed || 0;
                  const goals = s.goals || 0;
                  const assists = s.assists || 0;
                  const impact = goals + assists;
                  const gPerMatch = pj > 0 ? (goals / pj).toFixed(2) : '0.00';
                  const mins = Math.floor((s.minutesPlayed || 0) / 60);
                  const isGk = player.position === 'GK';

                  return (
                    <tr 
                      key={player.id}
                      onClick={() => onSelectPlayer(player)}
                      className="hover:bg-white/5 transition-colors cursor-pointer group"
                    >
                      {/* Dorsal */}
                      <td className="py-2.5 px-3 text-center">
                        {player.number !== undefined && player.number !== null ? (
                          <span className="inline-flex items-center justify-center px-2 py-0.5 rounded-md bg-zinc-800 border border-zinc-700/80 text-amber-400 font-black font-mono text-xs shadow-xs">
                            #{player.number}
                          </span>
                        ) : (
                          <span className="text-zinc-600 font-mono text-xs">—</span>
                        )}
                      </td>

                      {/* Jugador con avatar */}
                      <td className="py-2.5 px-3">
                        <div className="flex items-center gap-2.5">
                          <div className="w-7 h-7 rounded-full overflow-hidden bg-zinc-800 border border-white/10 shrink-0 flex items-center justify-center text-xs font-black text-zinc-400">
                            {player.photoUrl ? (
                              <img src={player.photoUrl} alt={player.name} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                            ) : (
                              player.name.charAt(0).toUpperCase()
                            )}
                          </div>
                          <div className="min-w-0">
                            <span className="font-bold text-white group-hover:text-emerald-400 transition-colors block truncate">
                              {player.name}
                            </span>
                            {player.alias && player.alias !== player.name && (
                              <span className="text-[10px] text-zinc-400 truncate block">
                                {player.alias}
                              </span>
                            )}
                          </div>
                          {player.isCaptain && (
                            <span className="px-1.5 py-0.2 rounded text-[9px] bg-amber-500/20 text-amber-300 border border-amber-500/40 font-black shrink-0">
                              C
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Posición */}
                      <td className="py-2.5 px-3 text-center">
                        <span className={`inline-block px-1.5 py-0.5 rounded text-[10px] font-black uppercase ${
                          player.position === 'GK' ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30' :
                          player.position === 'FIXO' ? 'bg-blue-500/15 text-blue-300 border border-blue-500/30' :
                          player.position === 'PIVO' ? 'bg-rose-500/15 text-rose-300 border border-rose-500/30' :
                          'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                        }`}>
                          {player.position}
                        </span>
                      </td>

                      {/* PJ */}
                      <td className="py-2.5 px-3 text-center font-mono font-bold text-zinc-200">
                        {pj}
                      </td>

                      {/* Goles */}
                      <td className="py-2.5 px-3 text-center">
                        <span className={`inline-block px-2 py-0.5 rounded-md font-mono font-black text-xs ${
                          goals > 0 ? 'bg-amber-500/20 border border-amber-500/40 text-amber-300' : 'text-zinc-500'
                        }`}>
                          {goals}
                        </span>
                      </td>

                      {/* G/P */}
                      <td className="py-2.5 px-3 text-center font-mono text-zinc-400">
                        {gPerMatch}
                      </td>

                      {/* Asistencias */}
                      <td className="py-2.5 px-3 text-center font-mono font-bold text-blue-400">
                        {assists}
                      </td>

                      {/* G+A Impacto */}
                      <td className="py-2.5 px-3 text-center font-mono font-black text-emerald-400">
                        {impact}
                      </td>

                      {/* Minutos */}
                      <td className="py-2.5 px-3 text-center font-mono text-zinc-300">
                        {mins > 0 ? `${mins}m` : '—'}
                      </td>

                      {/* Faltas */}
                      <td className="py-2.5 px-3 text-center font-mono text-zinc-400">
                        {s.fouls || 0}
                      </td>

                      {/* Tarjetas */}
                      <td className="py-2.5 px-3 text-center">
                        <div className="flex items-center justify-center gap-1.5 text-xs font-mono">
                          <span className="flex items-center gap-0.5 text-amber-400 font-bold" title="Amarillas">
                            <span className="w-1.5 h-2.5 bg-amber-400 rounded-[1px] inline-block" />
                            {s.yellowCards || 0}
                          </span>
                          <span className="flex items-center gap-0.5 text-rose-400 font-bold" title="Rojas">
                            <span className="w-1.5 h-2.5 bg-rose-500 rounded-[1px] inline-block" />
                            {s.redCards || 0}
                          </span>
                        </div>
                      </td>

                      {/* Portería (GC y Clean Sheets) */}
                      <td className="py-2.5 px-3 text-center text-[11px] font-mono">
                        {isGk ? (
                          <span className="text-zinc-300">
                            <span className="text-rose-400 font-bold">{s.goalsConceded || 0}gc</span> / <span className="text-emerald-400 font-bold">{s.cleanSheets || 0}p.0</span>
                          </span>
                        ) : (
                          <span className="text-zinc-600">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={12} className="py-12 text-center text-zinc-500">
                    <Users className="w-8 h-8 text-zinc-600 mx-auto mb-2" />
                    <p className="text-sm font-bold text-zinc-400">{t('noPlayersFound')}</p>
                    <p className="text-xs text-zinc-600 mt-1">Prueba cambiando el filtro o la búsqueda</p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      ) : (
        /* VIEW 2: TARJETAS DETALLADAS DE JUGADOR */
        <div className="space-y-2">
          {displayedPlayers.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {displayedPlayers.map(player => (
                <PlayerStatsCard
                  key={player.id}
                  player={{ ...player, stats: calculatedStats[player.id] }}
                  match={match}
                  teams={teams}
                  onClick={() => onSelectPlayer(player)}
                />
              ))}
            </div>
          ) : (
            <div className="text-center py-12 bg-zinc-900/30 rounded-2xl border border-dashed border-zinc-800">
              <Users className="w-8 h-8 text-zinc-600 mx-auto mb-2" />
              <p className="text-sm font-bold text-zinc-400">{t('noPlayersFound')}</p>
              <p className="text-xs text-zinc-600 mt-1">Prueba cambiando el filtro o la búsqueda</p>
            </div>
          )}
        </div>
      )}
        </CategoryWindowsTabs>
      )}
    </div>
  );
};

export const StatsView = React.memo(StatsViewComponent);
