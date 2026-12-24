import React, { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Check,
  Copy,
  Download,
  FileText,
  MapPin,
  Play,
  RefreshCw,
  Shield,
  Trophy,
  X,
} from 'lucide-react';
import {
  ClubProfile,
  Competition,
  FcfStandingRow,
  Match,
  Player,
  Team,
  getCleanBaseName,
  getTeamCategoryWithLetter,
  getTeamDisplayName,
} from '../types';
import {
  cn,
  formatMatchDate,
  getTodayLocalDateString,
  isMatchDatePassed,
  normalizeMatchDate,
} from '../lib/utils';
import {
  isTeamInMyClub,
  resolveTeamCategoryInfo,
  resolveTeamSeason,
} from '../lib/loanRules';
import { getCompetitionSeason } from '../lib/seasonUtils';
import { TeamCrest } from './TeamCrest';
import { exportToPDF } from '../services/reportService';

interface ClubWeekendSummaryModalProps {
  isOpen: boolean;
  onClose: () => void;
  teams: Team[];
  players: Player[];
  competitions: Competition[];
  matches: Match[];
  clubProfile?: ClubProfile | null;
  isSyncing?: boolean;
  onSyncFcf?: (season?: string) => Promise<void> | void;
  onOpenMatchReport: (match: Match) => void;
  onPlayLiveMatch?: (match: Match) => void;
  onOpenCompetition?: (comp: Competition) => void;
}

type StatusFilter = 'all' | 'played' | 'pending';
type SortOrder = 'category' | 'kickoff';

interface WeekendBucket {
  weekKey: string; // YYYY-MM-DD (Monday of the week)
  saturdayIso: string;
  sundayIso: string;
  label: string;
  shortLabel: string;
  isCurrent: boolean;
}

interface EvaluatedClubMatch {
  match: Match;
  isoDate: string;
  competition?: Competition;
  season: string;
  teamA?: Team;
  teamB?: Team;
  clubTeam?: Team;
  otherClubTeam?: Team;
  isClubA: boolean;
  isClubB: boolean;
  isDerby: boolean;
  isRest: boolean;
  isPostponed: boolean;
  isLive: boolean;
  isPlayed: boolean;
  isPendingSync: boolean;
  scoreA: number | null;
  scoreB: number | null;
  clubScore: number | null;
  oppScore: number | null;
  outcome: 'WIN' | 'DRAW' | 'LOSS' | 'DERBY' | 'LIVE' | 'REST' | 'POSTPONED' | 'PENDING_SYNC' | 'SCHEDULED';
  categoryLabel: string;
  categoryRank: number;
  teamLetter: string;
  standing?: FcfStandingRow | null;
  scorers: Array<{ name: string; count: number; isOwnGoal?: boolean }>;
  venue: string;
}

const SPANISH_MONTHS_SHORT = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const SPANISH_WEEKDAYS_SHORT = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];

const parseLocalNoon = (iso: string): Date | null => {
  const m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12, 0, 0);
  return isNaN(d.getTime()) ? null : d;
};

const toIsoDateLocal = (d: Date): string => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

const addDaysLocal = (d: Date, days: number): Date => {
  const next = new Date(d.getFullYear(), d.getMonth(), d.getDate() + days, 12, 0, 0);
  return next;
};

const getWeekMondayIso = (iso: string): string => {
  const dt = parseLocalNoon(iso);
  if (!dt) return '';
  const day = dt.getDay(); // 0=Sun, 1=Mon...6=Sat
  const diffToMonday = day === 0 ? -6 : 1 - day;
  return toIsoDateLocal(addDaysLocal(dt, diffToMonday));
};

const buildWeekendBucket = (weekKey: string, currentWeekKey: string): WeekendBucket => {
  const monday = parseLocalNoon(weekKey) || new Date();
  const saturday = addDaysLocal(monday, 5);
  const sunday = addDaysLocal(monday, 6);

  const satDay = saturday.getDate();
  const sunDay = sunday.getDate();
  const satMonth = SPANISH_MONTHS_SHORT[saturday.getMonth()];
  const sunMonth = SPANISH_MONTHS_SHORT[sunday.getMonth()];
  const satYear = saturday.getFullYear();
  const sunYear = sunday.getFullYear();

  let label = '';
  let shortLabel = '';
  if (satYear !== sunYear) {
    label = `${satDay} ${satMonth} ${satYear} – ${sunDay} ${sunMonth} ${sunYear}`;
    shortLabel = `${satDay} ${satMonth} – ${sunDay} ${sunMonth}`;
  } else if (satMonth !== sunMonth) {
    label = `${satDay} ${satMonth} – ${sunDay} ${sunMonth} ${sunYear}`;
    shortLabel = `${satDay} ${satMonth} – ${sunDay} ${sunMonth}`;
  } else {
    label = `${satDay}–${sunDay} ${sunMonth} ${sunYear}`;
    shortLabel = `${satDay}–${sunDay} ${sunMonth}`;
  }

  return {
    weekKey,
    saturdayIso: toIsoDateLocal(saturday),
    sundayIso: toIsoDateLocal(sunday),
    label,
    shortLabel,
    isCurrent: weekKey === currentWeekKey,
  };
};

const formatMatchWeekday = (iso: string): string => {
  const dt = parseLocalNoon(iso);
  if (!dt) return formatMatchDate(iso);
  const wd = SPANISH_WEEKDAYS_SHORT[dt.getDay()];
  const dd = String(dt.getDate()).padStart(2, '0');
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  return `${wd} ${dd}/${mm}`;
};

const normalizeNameForMatch = (raw?: string): string => {
  if (!raw) return '';
  return raw
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/^(ce|cf|fs|ae|cd|cp|ue|uef|cfs|efs|club|escola)\s+/i, '')
    .replace(/[^a-z0-9]/g, '');
};

const inferSeasonFromIso = (iso: string): string => {
  const dt = parseLocalNoon(iso);
  if (!dt) return '2026-2027';
  const y = dt.getFullYear();
  const m = dt.getMonth();
  const startYear = m >= 6 ? y : y - 1;
  return `${startYear}-${startYear + 1}`;
};

const findStandingForTeam = (comp?: Competition, team?: Team): FcfStandingRow | null => {
  if (!comp?.fcfStandings?.length || !team) return null;

  const teamCodes = [team.fcfTeamId, team.codequipo]
    .map((v) => String(v || '').trim())
    .filter(Boolean);

  if (teamCodes.length > 0) {
    const byCode = comp.fcfStandings.find((row) =>
      row.teamCode && teamCodes.includes(String(row.teamCode).trim())
    );
    if (byCode) return byCode;
  }

  const candidateNames = [team.name, team.alias, getCleanBaseName(team.name)]
    .map(normalizeNameForMatch)
    .filter(Boolean);

  return (
    comp.fcfStandings.find((row) => {
      const rn = normalizeNameForMatch(row.teamName);
      if (!rn) return false;
      return candidateNames.some((cn) => rn === cn || rn.includes(cn) || cn.includes(rn));
    }) || null
  );
};

export const ClubWeekendSummaryModal: React.FC<ClubWeekendSummaryModalProps> = ({
  isOpen,
  onClose,
  teams,
  players,
  competitions,
  matches,
  clubProfile,
  isSyncing = false,
  onSyncFcf,
  onOpenMatchReport,
  onPlayLiveMatch,
  onOpenCompetition,
}) => {
  const todayIso = useMemo(() => getTodayLocalDateString(), []);
  const currentWeekKey = useMemo(() => getWeekMondayIso(todayIso), [todayIso]);

  const clubTeams = useMemo(
    () => teams.filter((t) => isTeamInMyClub(t, clubProfile)),
    [teams, clubProfile]
  );

  const clubTeamIds = useMemo(
    () => new Set(clubTeams.map((t) => t.id)),
    [clubTeams]
  );

  const clubDisplayName = useMemo(
    () => clubProfile?.shortName || clubProfile?.name || 'Mi Club',
    [clubProfile]
  );

  const competitionMap = useMemo(() => {
    const map = new Map<string, Competition>();
    competitions.forEach((c) => {
      if (c?.id) map.set(c.id, c);
    });
    return map;
  }, [competitions]);

  const teamMap = useMemo(() => {
    const map = new Map<string, Team>();
    teams.forEach((t) => {
      if (t?.id) map.set(t.id, t);
    });
    return map;
  }, [teams]);

  // Build deduplicated list of club matches enriched with metadata
  const evaluatedClubMatches = useMemo<EvaluatedClubMatch[]>(() => {
    const seenIds = new Set<string>();
    const results: EvaluatedClubMatch[] = [];

    for (const m of matches) {
      if (!m || !m.id || seenIds.has(m.id)) continue;
      seenIds.add(m.id);

      const comp = m.competitionId ? competitionMap.get(m.competitionId) : undefined;
      let isClubA = clubTeamIds.has(m.teamAId);
      let isClubB = clubTeamIds.has(m.teamBId);

      // Fallback match if competition belongs to a club team and match references team name without matching teamId
      if (!isClubA && !isClubB && comp?.teamId && clubTeamIds.has(comp.teamId)) {
        const compTeam = teamMap.get(comp.teamId);
        if (compTeam) {
          const compTeamNorms = [compTeam.name, compTeam.alias]
            .map(normalizeNameForMatch)
            .filter(Boolean);
          const normA = normalizeNameForMatch(m.teamAName);
          const normB = normalizeNameForMatch(m.teamBName);
          if (normA && compTeamNorms.some((cn) => normA === cn || normA.includes(cn) || cn.includes(normA))) {
            isClubA = true;
          } else if (normB && compTeamNorms.some((cn) => normB === cn || normB.includes(cn) || cn.includes(normB))) {
            isClubB = true;
          }
        }
      }

      if (!isClubA && !isClubB) continue;

      const isoDate = normalizeMatchDate(m.date);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) continue;

      const teamA = teamMap.get(m.teamAId);
      const teamB = teamMap.get(m.teamBId);
      const primaryClubTeam = isClubA ? (teamA || (comp?.teamId ? teamMap.get(comp.teamId) : undefined)) : (teamB || (comp?.teamId ? teamMap.get(comp.teamId) : undefined));
      const otherClubTeam = isClubA && isClubB ? teamB : undefined;

      const season = comp
        ? getCompetitionSeason(comp, teams)
        : primaryClubTeam
          ? resolveTeamSeason(primaryClubTeam, competitions)
          : inferSeasonFromIso(isoDate);

      const isRest = m.status === 'REST' || Boolean(m.isRestDay);
      const isPostponed = m.status === 'POSTPONED' || Boolean(m.isPostponed);
      const isLive = !isRest && !isPostponed && (m.status === 'LIVE' || m.status === 'PAUSED' || m.status === 'TIMEOUT');

      const hasOfficialScore =
        m.fcfOfficialData?.officialScoreA !== undefined &&
        m.fcfOfficialData?.officialScoreB !== undefined;

      const hasAppScore =
        m.status === 'FINISHED' &&
        typeof m.scoreA === 'number' &&
        typeof m.scoreB === 'number';

      const isPlayed = !isRest && !isPostponed && !isLive && (hasOfficialScore || hasAppScore);

      let scoreA: number | null = null;
      let scoreB: number | null = null;

      if (isLive) {
        scoreA = typeof m.scoreA === 'number' ? m.scoreA : 0;
        scoreB = typeof m.scoreB === 'number' ? m.scoreB : 0;
      } else if (isPlayed) {
        if (
          hasOfficialScore &&
          (m.activeDataSource === 'FCF_OFFICIAL' || m.scoreA === undefined || m.scoreB === undefined)
        ) {
          scoreA = m.fcfOfficialData!.officialScoreA!;
          scoreB = m.fcfOfficialData!.officialScoreB!;
        } else {
          scoreA = m.scoreA ?? m.fcfOfficialData?.officialScoreA ?? 0;
          scoreB = m.scoreB ?? m.fcfOfficialData?.officialScoreB ?? 0;
        }
      }

      const isDerby = isClubA && isClubB;
      const clubScore = scoreA !== null && scoreB !== null ? (isClubA ? scoreA : scoreB) : null;
      const oppScore = scoreA !== null && scoreB !== null ? (isClubA ? scoreB : scoreA) : null;

      const isPendingSync =
        !isRest &&
        !isPostponed &&
        !isLive &&
        !isPlayed &&
        isMatchDatePassed(isoDate, m.time);

      let outcome: EvaluatedClubMatch['outcome'] = 'SCHEDULED';
      if (isRest) outcome = 'REST';
      else if (isPostponed) outcome = 'POSTPONED';
      else if (isLive) outcome = 'LIVE';
      else if (isPlayed && clubScore !== null && oppScore !== null) {
        if (isDerby) outcome = 'DERBY';
        else if (clubScore > oppScore) outcome = 'WIN';
        else if (clubScore < oppScore) outcome = 'LOSS';
        else outcome = 'DRAW';
      } else if (isPendingSync) {
        outcome = 'PENDING_SYNC';
      }

      const catInfo = resolveTeamCategoryInfo(primaryClubTeam, competitions);
      const categoryLabel = primaryClubTeam
        ? getTeamCategoryWithLetter(primaryClubTeam) || catInfo.label
        : m.competitionCategory || comp?.category || 'Equipo';

      // Extract club goal scorers strictly from recorded match events or official FCF goals
      const scorerMap = new Map<string, { name: string; count: number; isOwnGoal?: boolean }>();
      const officialGoals = m.fcfOfficialData?.officialGoals;
      if (Array.isArray(officialGoals) && officialGoals.length > 0 && primaryClubTeam) {
        const clubNorms = [primaryClubTeam.name, primaryClubTeam.alias, getCleanBaseName(primaryClubTeam.name)]
          .map(normalizeNameForMatch)
          .filter(Boolean);
        officialGoals.forEach((g) => {
          const gTeamNorm = normalizeNameForMatch(g.teamName);
          const belongsToClub =
            isDerby ||
            (gTeamNorm && clubNorms.some((cn) => gTeamNorm === cn || gTeamNorm.includes(cn) || cn.includes(gTeamNorm)));
          if (!belongsToClub) return;
          const name = (g.scorerName || '').trim() || 'Gol club';
          const key = `${name.toLowerCase()}__${g.isOwnGoal ? 'og' : 'g'}`;
          const prev = scorerMap.get(key);
          if (prev) prev.count += 1;
          else scorerMap.set(key, { name, count: 1, isOwnGoal: g.isOwnGoal });
        });
      } else if (Array.isArray(m.events) && m.events.length > 0) {
        m.events.forEach((ev) => {
          if (ev.type !== 'GOAL') return;
          const belongsToClub =
            isDerby ||
            (ev.teamId && clubTeamIds.has(ev.teamId)) ||
            (!ev.teamId && ev.playerId && players.some((p) => p.id === ev.playerId && clubTeamIds.has(p.teamId)));
          if (!belongsToClub) return;
          const linkedPlayer = ev.playerId ? players.find((p) => p.id === ev.playerId) : undefined;
          const name = (linkedPlayer?.name || ev.playerName || 'Gol').trim();
          const key = name.toLowerCase();
          const prev = scorerMap.get(key);
          if (prev) prev.count += 1;
          else scorerMap.set(key, { name, count: 1 });
        });
      }

      const venue =
        (m.venue && m.venue.trim()) ||
        (m.location && m.location.trim()) ||
        (teamA?.venue && teamA.venue.trim()) ||
        (teamA?.city && teamA.city.trim()) ||
        '';

      results.push({
        match: m,
        isoDate,
        competition: comp,
        season,
        teamA,
        teamB,
        clubTeam: primaryClubTeam,
        otherClubTeam,
        isClubA,
        isClubB,
        isDerby,
        isRest,
        isPostponed,
        isLive,
        isPlayed,
        isPendingSync,
        scoreA,
        scoreB,
        clubScore,
        oppScore,
        outcome,
        categoryLabel,
        categoryRank: catInfo.rank ?? 99,
        teamLetter: (primaryClubTeam?.letter || '').toUpperCase(),
        standing: findStandingForTeam(comp, primaryClubTeam),
        scorers: Array.from(scorerMap.values()),
        venue,
      });
    }

    return results;
  }, [matches, competitionMap, clubTeamIds, teamMap, teams, competitions, players]);

  const availableSeasons = useMemo(() => {
    const set = new Set<string>();
    evaluatedClubMatches.forEach((em) => set.add(em.season));
    clubTeams.forEach((t) => set.add(resolveTeamSeason(t, competitions)));
    if (set.size === 0) set.add(inferSeasonFromIso(todayIso));
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [evaluatedClubMatches, clubTeams, competitions, todayIso]);

  const defaultSeason = useMemo(() => {
    const currentSeason = inferSeasonFromIso(todayIso);
    const withMatches = availableSeasons.find((s) =>
      evaluatedClubMatches.some((em) => em.season === s)
    );
    if (evaluatedClubMatches.some((em) => em.season === currentSeason)) {
      return currentSeason;
    }
    return withMatches || availableSeasons[0] || currentSeason;
  }, [availableSeasons, evaluatedClubMatches, todayIso]);

  const [selectedSeason, setSelectedSeason] = useState<string>(defaultSeason);
  const [selectedWeekKey, setSelectedWeekKey] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [sortOrder, setSortOrder] = useState<SortOrder>('category');
  const [copied, setCopied] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);

  // Sync default season on modal open if needed
  useEffect(() => {
    if (isOpen && (!selectedSeason || !availableSeasons.includes(selectedSeason))) {
      setSelectedSeason(defaultSeason);
    }
  }, [isOpen, selectedSeason, availableSeasons, defaultSeason]);

  const seasonMatches = useMemo(
    () => evaluatedClubMatches.filter((em) => em.season === selectedSeason),
    [evaluatedClubMatches, selectedSeason]
  );

  // Group into weekend buckets chronologically ascending
  const weekends = useMemo(() => {
    const map = new Map<string, { bucket: WeekendBucket; count: number; hasPlayed: boolean }>();
    seasonMatches.forEach((em) => {
      const wk = getWeekMondayIso(em.isoDate);
      if (!wk) return;
      const existing = map.get(wk);
      if (existing) {
        if (!em.isRest) existing.count += 1;
        if (em.isPlayed) existing.hasPlayed = true;
      } else {
        map.set(wk, {
          bucket: buildWeekendBucket(wk, currentWeekKey),
          count: em.isRest ? 0 : 1,
          hasPlayed: em.isPlayed,
        });
      }
    });
    return Array.from(map.values()).sort((a, b) =>
      a.bucket.weekKey.localeCompare(b.bucket.weekKey)
    );
  }, [seasonMatches, currentWeekKey]);

  // Pick smart default weekend whenever season or modal opens
  useEffect(() => {
    if (!isOpen) return;
    if (weekends.length === 0) {
      setSelectedWeekKey('');
      return;
    }
    if (selectedWeekKey && weekends.some((w) => w.bucket.weekKey === selectedWeekKey)) {
      return;
    }
    const current = weekends.find((w) => w.bucket.weekKey === currentWeekKey);
    if (current) {
      setSelectedWeekKey(current.bucket.weekKey);
      return;
    }
    const pastOrPlayed = [...weekends]
      .reverse()
      .find((w) => w.hasPlayed || w.bucket.weekKey <= currentWeekKey);
    if (pastOrPlayed) {
      setSelectedWeekKey(pastOrPlayed.bucket.weekKey);
      return;
    }
    setSelectedWeekKey(weekends[0].bucket.weekKey);
  }, [isOpen, weekends, selectedWeekKey, currentWeekKey]);

  const selectedWeekendIndex = useMemo(
    () => weekends.findIndex((w) => w.bucket.weekKey === selectedWeekKey),
    [weekends, selectedWeekKey]
  );

  const activeWeekend = selectedWeekendIndex >= 0 ? weekends[selectedWeekendIndex].bucket : null;

  const weekendMatches = useMemo(() => {
    if (!selectedWeekKey) return [];
    return seasonMatches.filter((em) => getWeekMondayIso(em.isoDate) === selectedWeekKey);
  }, [seasonMatches, selectedWeekKey]);

  const activeWeekendGames = useMemo(
    () => weekendMatches.filter((em) => !em.isRest),
    [weekendMatches]
  );

  const sortedFilteredMatches = useMemo(() => {
    const filtered = activeWeekendGames.filter((em) => {
      if (statusFilter === 'played') return em.isPlayed || em.isLive;
      if (statusFilter === 'pending') return !em.isPlayed && !em.isLive;
      return true;
    });

    return [...filtered].sort((a, b) => {
      if (sortOrder === 'kickoff') {
        const dateCmp = a.isoDate.localeCompare(b.isoDate);
        if (dateCmp !== 0) return dateCmp;
        const timeCmp = (a.match.time || '99:99').localeCompare(b.match.time || '99:99');
        if (timeCmp !== 0) return timeCmp;
        return a.categoryRank - b.categoryRank;
      }
      if (a.categoryRank !== b.categoryRank) return a.categoryRank - b.categoryRank;
      const letterCmp = (a.teamLetter || 'Z').localeCompare(b.teamLetter || 'Z');
      if (letterCmp !== 0) return letterCmp;
      const dateCmp = a.isoDate.localeCompare(b.isoDate);
      if (dateCmp !== 0) return dateCmp;
      return (a.match.time || '99:99').localeCompare(b.match.time || '99:99');
    });
  }, [activeWeekendGames, statusFilter, sortOrder]);

  // Compute global club stats for the active weekend
  const summaryStats = useMemo(() => {
    let played = 0;
    let live = 0;
    let pending = 0;
    let postponed = 0;
    let wins = 0;
    let draws = 0;
    let losses = 0;
    let derbies = 0;
    let goalsFor = 0;
    let goalsAgainst = 0;
    let cleanSheets = 0;
    const cleanSheetTeams: string[] = [];
    const topScorersMap = new Map<string, { name: string; goals: number; teamLabel: string }>();

    activeWeekendGames.forEach((em) => {
      if (em.isPostponed) {
        postponed += 1;
        return;
      }
      if (em.isLive) {
        live += 1;
        return;
      }
      if (!em.isPlayed) {
        pending += 1;
        return;
      }

      played += 1;
      if (em.isDerby) {
        derbies += 1;
      } else if (em.clubScore !== null && em.oppScore !== null) {
        goalsFor += em.clubScore;
        goalsAgainst += em.oppScore;
        if (em.clubScore > em.oppScore) wins += 1;
        else if (em.clubScore < em.oppScore) losses += 1;
        else draws += 1;

        if (em.oppScore === 0) {
          cleanSheets += 1;
          cleanSheetTeams.push(em.categoryLabel);
        }
      }

      em.scorers.forEach((s) => {
        if (s.isOwnGoal) return;
        const key = `${s.name.toLowerCase()}__${em.clubTeam?.id || em.categoryLabel}`;
        const existing = topScorersMap.get(key);
        if (existing) {
          existing.goals += s.count;
        } else {
          topScorersMap.set(key, {
            name: s.name,
            goals: s.count,
            teamLabel: em.categoryLabel,
          });
        }
      });
    });

    const externalPlayed = wins + draws + losses;
    const effectiveness =
      externalPlayed > 0
        ? Math.round(((wins * 3 + draws) / (externalPlayed * 3)) * 100)
        : null;

    const topScorers = Array.from(topScorersMap.values())
      .sort((a, b) => b.goals - a.goals || a.name.localeCompare(b.name))
      .slice(0, 6);

    return {
      total: activeWeekendGames.length,
      played,
      live,
      pending,
      postponed,
      wins,
      draws,
      losses,
      derbies,
      goalsFor,
      goalsAgainst,
      goalDiff: goalsFor - goalsAgainst,
      effectiveness,
      cleanSheets,
      cleanSheetTeams,
      topScorers,
    };
  }, [activeWeekendGames]);

  // Club teams in this season that do not play an active match this weekend
  const idleClubTeams = useMemo(() => {
    const activeTeamIds = new Set<string>();
    const restTeamIds = new Set<string>();

    weekendMatches.forEach((em) => {
      if (em.isRest) {
        if (em.isClubA) restTeamIds.add(em.match.teamAId);
        if (em.isClubB) restTeamIds.add(em.match.teamBId);
      } else {
        if (em.isClubA) activeTeamIds.add(em.match.teamAId);
        if (em.isClubB) activeTeamIds.add(em.match.teamBId);
        if (em.clubTeam?.id) activeTeamIds.add(em.clubTeam.id);
      }
    });

    return clubTeams
      .filter((t) => resolveTeamSeason(t, competitions) === selectedSeason)
      .filter((t) => !activeTeamIds.has(t.id))
      .map((t) => ({
        team: t,
        label: getTeamCategoryWithLetter(t) || getTeamDisplayName(t),
        reason: restTeamIds.has(t.id) ? 'Descansa (Jornada de descanso)' : 'Sin partido programado',
        rank: resolveTeamCategoryInfo(t, competitions).rank ?? 99,
      }))
      .sort((a, b) => a.rank - b.rank || a.label.localeCompare(b.label));
  }, [clubTeams, competitions, selectedSeason, weekendMatches]);

  const buildPlainTextSummary = (): string => {
    const lines: string[] = [];
    lines.push(`*RESUMEN DE JORNADA · ${clubDisplayName.toUpperCase()}*`);
    if (activeWeekend) {
      lines.push(`Fin de semana: ${activeWeekend.label} · Temp. ${selectedSeason}`);
    }
    if (summaryStats.played > 0) {
      const diffTxt = summaryStats.goalDiff > 0 ? `+${summaryStats.goalDiff}` : `${summaryStats.goalDiff}`;
      lines.push(
        `Balance: ${summaryStats.played}/${summaryStats.total} jugados · ${summaryStats.wins}V ${summaryStats.draws}E ${summaryStats.losses}D · Goles ${summaryStats.goalsFor}-${summaryStats.goalsAgainst} (${diffTxt})`
      );
    } else {
      lines.push(`Partidos programados: ${summaryStats.total}`);
    }
    lines.push('');

    sortedFilteredMatches.forEach((em) => {
      const homeName = getTeamDisplayName(em.teamA) || em.match.teamAName || 'Local';
      const awayName = getTeamDisplayName(em.teamB) || em.match.teamBName || 'Visitante';
      const posTxt = em.standing ? ` (${em.standing.position}º · ${em.standing.points} pts)` : '';
      lines.push(`[${em.categoryLabel}]${posTxt}`);
      if (em.isPlayed || em.isLive) {
        const tag =
          em.outcome === 'WIN'
            ? 'Victoria'
            : em.outcome === 'DRAW'
              ? 'Empate'
              : em.outcome === 'LOSS'
                ? 'Derrota'
                : em.outcome === 'DERBY'
                  ? 'Duelo club'
                  : 'En juego';
        lines.push(`  ${homeName} ${em.scoreA} - ${em.scoreB} ${awayName} (${tag})`);
        if (em.scorers.length > 0) {
          lines.push(
            `  Goles: ${em.scorers.map((s) => `${s.name}${s.count > 1 ? ` (${s.count})` : ''}`).join(', ')}`
          );
        }
      } else if (em.isPostponed) {
        lines.push(`  ${homeName} vs ${awayName} · Aplazado`);
      } else {
        const timeStr = em.match.time ? ` ${em.match.time}` : '';
        lines.push(`  ${homeName} vs ${awayName} · ${formatMatchWeekday(em.isoDate)}${timeStr}`);
        if (em.venue) lines.push(`  Pabellón: ${em.venue}`);
      }
      lines.push('');
    });

    if (idleClubTeams.length > 0) {
      lines.push('Sin partido / Descanso:');
      idleClubTeams.forEach((item) => {
        lines.push(`- ${item.label}: ${item.reason}`);
      });
    }

    return lines.join('\n').trim();
  };

  const handleCopySummary = async () => {
    try {
      await navigator.clipboard.writeText(buildPlainTextSummary());
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      // Fallback textarea copy
      const el = document.createElement('textarea');
      el.value = buildPlainTextSummary();
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    }
  };

  const handleDownloadPdf = async () => {
    if (isExportingPdf) return;
    setIsExportingPdf(true);
    try {
      const slugWeek = activeWeekend ? activeWeekend.saturdayIso : todayIso;
      await exportToPDF(
        'club-weekend-summary-print-sheet',
        `Resumen_Jornada_${clubDisplayName}_${slugWeek}`
      );
    } finally {
      setIsExportingPdf(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[260] flex items-end sm:items-center justify-center bg-black/85 backdrop-blur-md p-0 sm:p-4">
      <div className="bg-zinc-950 border border-white/10 sm:rounded-3xl w-full max-w-5xl h-[100dvh] sm:h-[90vh] flex flex-col overflow-hidden shadow-2xl">
        {/* Compact Header */}
        <div className="px-4 py-3 sm:px-6 sm:py-4 border-b border-white/10 bg-zinc-900/70 flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center shrink-0">
              <Calendar className="w-5 h-5 text-emerald-400" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-black text-white truncate">
                Resumen de Jornada · {clubDisplayName}
              </h2>
              <p className="text-xs text-zinc-400 truncate">
                {activeWeekend
                  ? `${activeWeekend.label} · Temporada ${selectedSeason}`
                  : `Temporada ${selectedSeason} · Agrupado por fin de semana`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {onSyncFcf && (
              <button
                type="button"
                onClick={() => onSyncFcf(selectedSeason)}
                disabled={isSyncing}
                className="min-h-[40px] px-3 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-100 border border-white/10 text-xs font-bold flex items-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer"
                title="Actualizar competiciones FCF de esta temporada"
              >
                <RefreshCw className={cn('w-4 h-4 text-sky-400', isSyncing && 'animate-spin')} />
                <span className="hidden md:inline">{isSyncing ? 'Actualizando...' : 'Actualizar FCF'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleCopySummary}
              disabled={activeWeekendGames.length === 0 && idleClubTeams.length === 0}
              className="min-h-[40px] px-3 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-100 border border-white/10 text-xs font-bold flex items-center gap-1.5 transition-colors disabled:opacity-40 cursor-pointer"
              title="Copiar resumen de la jornada para WhatsApp o grupos del club"
            >
              {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4 text-emerald-400" />}
              <span className="hidden sm:inline">{copied ? 'Copiado' : 'Copiar'}</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={isExportingPdf || activeWeekendGames.length === 0}
              className="min-h-[40px] px-3 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-100 border border-white/10 text-xs font-bold flex items-center gap-1.5 transition-colors disabled:opacity-40 cursor-pointer"
              title="Descargar resumen en PDF"
            >
              <Download className="w-4 h-4 text-amber-400" />
              <span className="hidden sm:inline">{isExportingPdf ? 'Generando...' : 'PDF'}</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] min-w-[40px] rounded-xl bg-zinc-800/80 hover:bg-zinc-700 text-zinc-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
              aria-label="Cerrar resumen de jornada"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Controls Bar: Season + Weekend Selector + Filters */}
        <div className="px-4 py-3 sm:px-6 border-b border-white/10 bg-zinc-900/40 space-y-2.5 shrink-0">
          <div className="flex flex-col md:flex-row gap-2.5 md:items-center md:justify-between">
            {/* Weekend Switcher */}
            <div className="flex items-center gap-1.5 flex-1 min-w-0">
              <button
                type="button"
                disabled={selectedWeekendIndex <= 0}
                onClick={() => {
                  if (selectedWeekendIndex > 0) {
                    setSelectedWeekKey(weekends[selectedWeekendIndex - 1].bucket.weekKey);
                  }
                }}
                className="min-h-[42px] min-w-[42px] rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-white/10 text-zinc-200 flex items-center justify-center disabled:opacity-35 cursor-pointer shrink-0"
                title="Fin de semana anterior"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <select
                value={selectedWeekKey}
                onChange={(e) => setSelectedWeekKey(e.target.value)}
                disabled={weekends.length === 0}
                aria-label="Seleccionar fin de semana"
                className="flex-1 min-w-0 min-h-[42px] bg-zinc-900 border border-white/15 rounded-xl px-3 text-xs sm:text-sm font-bold text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
              >
                {weekends.length === 0 ? (
                  <option value="">Sin fines de semana con partidos en {selectedSeason}</option>
                ) : (
                  weekends.map((w) => (
                    <option key={w.bucket.weekKey} value={w.bucket.weekKey} className="bg-zinc-900 text-white">
                      {w.bucket.label} · {w.count} {w.count === 1 ? 'partido' : 'partidos'}
                      {w.bucket.isCurrent ? ' (Actual)' : ''}
                    </option>
                  ))
                )}
              </select>

              <button
                type="button"
                disabled={selectedWeekendIndex < 0 || selectedWeekendIndex >= weekends.length - 1}
                onClick={() => {
                  if (selectedWeekendIndex >= 0 && selectedWeekendIndex < weekends.length - 1) {
                    setSelectedWeekKey(weekends[selectedWeekendIndex + 1].bucket.weekKey);
                  }
                }}
                className="min-h-[42px] min-w-[42px] rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-white/10 text-zinc-200 flex items-center justify-center disabled:opacity-35 cursor-pointer shrink-0"
                title="Fin de semana siguiente"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            {/* Season & Sort Controls */}
            <div className="flex items-center gap-2 shrink-0">
              <select
                value={selectedSeason}
                onChange={(e) => {
                  setSelectedSeason(e.target.value);
                  setSelectedWeekKey('');
                }}
                aria-label="Seleccionar temporada"
                className="min-h-[42px] bg-zinc-900 border border-white/15 rounded-xl px-3 text-xs font-bold text-zinc-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
              >
                {availableSeasons.map((season) => (
                  <option key={season} value={season} className="bg-zinc-900 text-white">
                    Temp. {season}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => setSortOrder((prev) => (prev === 'category' ? 'kickoff' : 'category'))}
                className="min-h-[42px] px-3 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-white/10 text-xs font-bold text-zinc-300 whitespace-nowrap cursor-pointer"
                title="Cambiar criterio de ordenación"
              >
                Orden: {sortOrder === 'category' ? 'Categoría' : 'Fecha y hora'}
              </button>
            </div>
          </div>

          {/* Filter Segment Row */}
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-1.5 bg-zinc-900 p-1 rounded-xl border border-white/10">
              {(
                [
                  { id: 'all', label: `Todos (${summaryStats.total})` },
                  { id: 'played', label: `Jugados (${summaryStats.played + summaryStats.live})` },
                  { id: 'pending', label: `Pendientes (${summaryStats.pending + summaryStats.postponed})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className={cn(
                    'min-h-[34px] px-3 rounded-lg text-xs font-bold transition-colors whitespace-nowrap cursor-pointer',
                    statusFilter === tab.id
                      ? 'bg-emerald-500 text-black'
                      : 'text-zinc-400 hover:text-white'
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {activeWeekend && currentWeekKey && weekends.some((w) => w.bucket.weekKey === currentWeekKey) && selectedWeekKey !== currentWeekKey && (
              <button
                type="button"
                onClick={() => setSelectedWeekKey(currentWeekKey)}
                className="min-h-[36px] px-3 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-xs font-bold text-emerald-300 cursor-pointer"
              >
                Ir al fin de semana actual
              </button>
            )}
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5 custom-scrollbar">
          {/* Global Weekend KPI Strip */}
          {activeWeekend && (
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
              <div className="bg-zinc-900/90 border border-white/10 rounded-2xl p-3">
                <div className="text-[11px] font-semibold text-zinc-400">Partidos</div>
                <div className="text-xl font-black text-white tabular-nums mt-0.5">
                  {summaryStats.played}
                  <span className="text-sm font-bold text-zinc-500">/{summaryStats.total}</span>
                </div>
                <div className="text-[11px] text-zinc-400 mt-0.5">
                  {summaryStats.pending > 0 ? `${summaryStats.pending} por disputar` : 'Jornada cerrada'}
                </div>
              </div>

              <div className="bg-zinc-900/90 border border-white/10 rounded-2xl p-3">
                <div className="text-[11px] font-semibold text-zinc-400">Balance V-E-D</div>
                <div className="text-xl font-black tabular-nums mt-0.5 flex items-baseline gap-1.5">
                  <span className="text-emerald-400">{summaryStats.wins}V</span>
                  <span className="text-amber-300">{summaryStats.draws}E</span>
                  <span className="text-rose-400">{summaryStats.losses}D</span>
                </div>
                <div className="text-[11px] text-zinc-400 mt-0.5">
                  {summaryStats.derbies > 0 ? `+ ${summaryStats.derbies} duelo interno` : 'Ante otros clubes'}
                </div>
              </div>

              <div className="bg-zinc-900/90 border border-white/10 rounded-2xl p-3">
                <div className="text-[11px] font-semibold text-zinc-400">Goles club</div>
                <div className="text-xl font-black text-white tabular-nums mt-0.5">
                  {summaryStats.goalsFor}
                  <span className="text-zinc-500 mx-1">:</span>
                  {summaryStats.goalsAgainst}
                </div>
                <div
                  className={cn(
                    'text-[11px] font-semibold tabular-nums mt-0.5',
                    summaryStats.goalDiff > 0
                      ? 'text-emerald-400'
                      : summaryStats.goalDiff < 0
                        ? 'text-rose-400'
                        : 'text-zinc-400'
                  )}
                >
                  Diferencia: {summaryStats.goalDiff > 0 ? `+${summaryStats.goalDiff}` : summaryStats.goalDiff}
                </div>
              </div>

              <div className="bg-zinc-900/90 border border-white/10 rounded-2xl p-3">
                <div className="text-[11px] font-semibold text-zinc-400">Efectividad</div>
                <div className="text-xl font-black text-sky-300 tabular-nums mt-0.5">
                  {summaryStats.effectiveness !== null ? `${summaryStats.effectiveness}%` : '—'}
                </div>
                <div className="text-[11px] text-zinc-400 mt-0.5">Puntos sobre el total</div>
              </div>

              <div className="bg-zinc-900/90 border border-white/10 rounded-2xl p-3 col-span-2 sm:col-span-1">
                <div className="text-[11px] font-semibold text-zinc-400">Porterías a 0</div>
                <div className="text-xl font-black text-amber-300 tabular-nums mt-0.5">
                  {summaryStats.cleanSheets}
                </div>
                <div className="text-[11px] text-zinc-400 mt-0.5 truncate">
                  {idleClubTeams.length > 0
                    ? `${idleClubTeams.length} equipo${idleClubTeams.length === 1 ? '' : 's'} sin partido`
                    : 'Todos en competición'}
                </div>
              </div>
            </div>
          )}

          {/* Matches List */}
          {sortedFilteredMatches.length === 0 ? (
            <div className="bg-zinc-900/60 border border-white/10 rounded-2xl p-8 text-center">
              <Shield className="w-10 h-10 text-zinc-600 mx-auto mb-3" />
              <p className="text-sm font-bold text-white">
                {weekends.length === 0
                  ? `No hay partidos registrados para ${clubDisplayName} en la temporada ${selectedSeason}`
                  : 'No hay partidos que coincidan con este filtro en el fin de semana seleccionado'}
              </p>
              <p className="text-xs text-zinc-400 mt-1">
                {weekends.length === 0 && onSyncFcf
                  ? 'Pulsa "Actualizar FCF" para descargar los calendarios oficiales de las ligas de tu club.'
                  : 'Prueba cambiando el filtro o seleccionando otro fin de semana.'}
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {sortedFilteredMatches.map((em) => {
                const homeName = getTeamDisplayName(em.teamA) || em.match.teamAName || 'Equipo local';
                const awayName = getTeamDisplayName(em.teamB) || em.match.teamBName || 'Equipo visitante';

                const statusLabel =
                  em.outcome === 'WIN'
                    ? 'Victoria'
                    : em.outcome === 'DRAW'
                      ? 'Empate'
                      : em.outcome === 'LOSS'
                        ? 'Derrota'
                        : em.outcome === 'DERBY'
                          ? 'Duelo del club'
                          : em.outcome === 'LIVE'
                            ? 'En juego'
                            : em.outcome === 'POSTPONED'
                              ? 'Aplazado'
                              : em.outcome === 'PENDING_SYNC'
                                ? 'Pendiente FCF'
                                : 'Programado';

                const statusColor =
                  em.outcome === 'WIN'
                    ? 'text-emerald-300 bg-emerald-500/15 border-emerald-500/30'
                    : em.outcome === 'DRAW'
                      ? 'text-amber-300 bg-amber-500/15 border-amber-500/30'
                      : em.outcome === 'LOSS'
                        ? 'text-rose-300 bg-rose-500/15 border-rose-500/30'
                        : em.outcome === 'DERBY'
                          ? 'text-cyan-300 bg-cyan-500/15 border-cyan-500/30'
                          : em.outcome === 'LIVE'
                            ? 'text-emerald-200 bg-emerald-600/30 border-emerald-400/50'
                            : em.outcome === 'POSTPONED'
                              ? 'text-orange-300 bg-orange-500/15 border-orange-500/30'
                              : em.outcome === 'PENDING_SYNC'
                                ? 'text-amber-200 bg-amber-500/10 border-amber-500/25'
                                : 'text-zinc-300 bg-zinc-800 border-white/10';

                return (
                  <div
                    key={em.match.id}
                    className="bg-zinc-900/90 border border-white/10 rounded-2xl p-3.5 sm:p-4 space-y-3"
                  >
                    {/* Top Inline Meta Row */}
                    <div className="flex items-start justify-between gap-2 flex-wrap">
                      <div className="min-w-0 flex items-center gap-1.5 flex-wrap text-xs">
                        <span className="font-black text-emerald-400">{em.categoryLabel}</span>
                        {em.competition && (
                          <>
                            <span className="text-zinc-600">·</span>
                            {onOpenCompetition ? (
                              <button
                                type="button"
                                onClick={() => onOpenCompetition(em.competition!)}
                                className="text-zinc-300 hover:text-white underline-offset-2 hover:underline text-left truncate max-w-[260px] sm:max-w-md cursor-pointer"
                              >
                                {em.competition.name}
                              </button>
                            ) : (
                              <span className="text-zinc-300 truncate max-w-[260px] sm:max-w-md">
                                {em.competition.name}
                              </span>
                            )}
                          </>
                        )}
                        {em.match.jornada && (
                          <>
                            <span className="text-zinc-600">·</span>
                            <span className="text-zinc-400 font-semibold">J{em.match.jornada}</span>
                          </>
                        )}
                        {em.standing && (
                          <>
                            <span className="text-zinc-600">·</span>
                            <span className="text-amber-300 font-semibold tabular-nums">
                              {em.standing.position}º ({em.standing.points} pts)
                            </span>
                          </>
                        )}
                      </div>

                      <span
                        className={cn(
                          'px-2.5 py-0.5 rounded-lg border text-[11px] font-bold whitespace-nowrap shrink-0',
                          statusColor
                        )}
                      >
                        {statusLabel}
                      </span>
                    </div>

                    {/* Scoreboard / Matchup */}
                    <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 sm:gap-4">
                      {/* Home Team */}
                      <div className="flex items-center justify-end gap-2 sm:gap-2.5 min-w-0">
                        <span
                          className={cn(
                            'text-xs sm:text-sm text-right leading-tight line-clamp-2',
                            em.isClubA ? 'font-black text-white' : 'font-semibold text-zinc-300'
                          )}
                        >
                          {homeName}
                        </span>
                        <TeamCrest team={em.teamA} name={homeName} size={30} className="shrink-0" />
                      </div>

                      {/* Center Result or Kickoff */}
                      <div className="min-w-[84px] sm:min-w-[104px] flex flex-col items-center justify-center px-2.5 py-1.5 rounded-xl bg-zinc-950/90 border border-white/10">
                        {em.isPlayed || em.isLive ? (
                          <div className="text-lg sm:text-xl font-black text-white font-mono tabular-nums leading-none">
                            {em.scoreA} <span className="text-zinc-500">-</span> {em.scoreB}
                          </div>
                        ) : em.isPostponed ? (
                          <span className="text-[11px] font-bold text-orange-300">APLAZADO</span>
                        ) : (
                          <>
                            <span className="text-sm font-black text-white font-mono tabular-nums leading-tight">
                              {em.match.time ? em.match.time.slice(0, 5) : '--:--'}
                            </span>
                            <span className="text-[10px] font-semibold text-zinc-400">
                              {formatMatchWeekday(em.isoDate)}
                            </span>
                          </>
                        )}
                      </div>

                      {/* Away Team */}
                      <div className="flex items-center justify-start gap-2 sm:gap-2.5 min-w-0">
                        <TeamCrest team={em.teamB} name={awayName} size={30} className="shrink-0" />
                        <span
                          className={cn(
                            'text-xs sm:text-sm text-left leading-tight line-clamp-2',
                            em.isClubB ? 'font-black text-white' : 'font-semibold text-zinc-300'
                          )}
                        >
                          {awayName}
                        </span>
                      </div>
                    </div>

                    {/* Footer Meta & Actions */}
                    <div className="pt-2 border-t border-white/5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                      <div className="min-w-0 space-y-1 text-zinc-400">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span>
                            {formatMatchWeekday(em.isoDate)}
                            {em.match.time ? ` · ${em.match.time.slice(0, 5)}` : ''}
                          </span>
                          {em.venue && (
                            <>
                              <span className="text-zinc-600">·</span>
                              <span className="inline-flex items-center gap-1 truncate max-w-[260px] sm:max-w-md">
                                <MapPin className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
                                <span className="truncate">{em.venue}</span>
                              </span>
                            </>
                          )}
                        </div>
                        {em.scorers.length > 0 && (
                          <div className="text-emerald-300/90 font-medium">
                            Goles:{' '}
                            {em.scorers
                              .map((s) => `${s.name}${s.count > 1 ? ` (${s.count})` : ''}${s.isOwnGoal ? ' p.p.' : ''}`)
                              .join(', ')}
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-2 shrink-0 self-end sm:self-auto">
                        {!em.isPlayed && !em.isPostponed && onPlayLiveMatch && (
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onPlayLiveMatch(em.match);
                            }}
                            className="min-h-[36px] px-3 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
                          >
                            <Play className="w-3.5 h-3.5" />
                            <span>En vivo</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onOpenMatchReport(em.match)}
                          className="min-h-[36px] px-3 rounded-xl bg-zinc-800 hover:bg-zinc-700 border border-white/10 text-zinc-100 font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
                        >
                          <FileText className="w-3.5 h-3.5 text-sky-400" />
                          <span>Ver Acta</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Weekend Highlights (Scorers & Clean Sheets) */}
          {(summaryStats.topScorers.length > 0 || summaryStats.cleanSheetTeams.length > 0) && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {summaryStats.topScorers.length > 0 && (
                <div className="bg-zinc-900/80 border border-white/10 rounded-2xl p-4">
                  <div className="flex items-center gap-2 text-xs font-black text-white uppercase tracking-wider mb-2.5">
                    <Trophy className="w-4 h-4 text-amber-400" />
                    <span>Goleadores del fin de semana</span>
                  </div>
                  <div className="space-y-1.5">
                    {summaryStats.topScorers.map((sc, idx) => (
                      <div
                        key={`${sc.name}-${idx}`}
                        className="flex items-center justify-between text-xs py-1 border-b border-white/5 last:border-b-0"
                      >
                        <div className="min-w-0 truncate">
                          <span className="font-bold text-white">{sc.name}</span>
                          <span className="text-zinc-500 ml-1.5">· {sc.teamLabel}</span>
                        </div>
                        <span className="font-mono font-black text-emerald-400 tabular-nums shrink-0 ml-2">
                          {sc.goals} {sc.goals === 1 ? 'gol' : 'goles'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {summaryStats.cleanSheetTeams.length > 0 && (
                <div className="bg-zinc-900/80 border border-white/10 rounded-2xl p-4">
                  <div className="flex items-center gap-2 text-xs font-black text-white uppercase tracking-wider mb-2.5">
                    <Shield className="w-4 h-4 text-emerald-400" />
                    <span>Porterías a cero ({summaryStats.cleanSheetTeams.length})</span>
                  </div>
                  <div className="text-xs text-zinc-300 leading-relaxed">
                    {summaryStats.cleanSheetTeams.join(' · ')}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Idle / Resting Teams Section */}
          {idleClubTeams.length > 0 && (
            <div className="bg-zinc-900/50 border border-white/10 rounded-2xl p-4">
              <div className="text-xs font-black text-zinc-300 uppercase tracking-wider mb-2">
                Equipos sin partido este fin de semana ({idleClubTeams.length})
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs">
                {idleClubTeams.map((item) => (
                  <div
                    key={item.team.id}
                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-zinc-900/80 border border-white/5"
                  >
                    <span className="font-bold text-zinc-200 truncate">{item.label}</span>
                    <span className="text-zinc-400 shrink-0">{item.reason}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Offscreen Print-Ready Sheet for PDF Export */}
      <div
        id="club-weekend-summary-print-sheet"
        className="fixed -left-[99999px] top-0 w-[820px] bg-white text-zinc-900 p-8 font-sans pointer-events-none"
      >
        <div className="border-b-2 border-zinc-900 pb-4 mb-5 flex items-end justify-between">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-emerald-700">
              Resumen de Jornada · Club
            </div>
            <h1 className="text-2xl font-black text-zinc-950">{clubDisplayName}</h1>
            <div className="text-sm text-zinc-600 mt-0.5">
              {activeWeekend ? `Fin de semana: ${activeWeekend.label}` : ''} · Temporada {selectedSeason}
            </div>
          </div>
          <div className="text-right text-xs text-zinc-600">
            <div>Jugados: {summaryStats.played}/{summaryStats.total}</div>
            <div className="font-bold text-zinc-900">
              {summaryStats.wins}V · {summaryStats.draws}E · {summaryStats.losses}D | Goles {summaryStats.goalsFor}:{summaryStats.goalsAgainst}
            </div>
          </div>
        </div>

        <table className="w-full border-collapse text-xs mb-6">
          <thead>
            <tr className="border-b border-zinc-300 text-left text-zinc-600">
              <th className="py-2 pr-2">Equipo / Cat.</th>
              <th className="py-2 pr-2">Fecha</th>
              <th className="py-2 pr-2 text-right">Local</th>
              <th className="py-2 px-2 text-center">Marcador</th>
              <th className="py-2 pl-2">Visitante</th>
              <th className="py-2 pl-2 text-right">Pos.</th>
            </tr>
          </thead>
          <tbody>
            {sortedFilteredMatches.map((em) => {
              const homeName = getTeamDisplayName(em.teamA) || em.match.teamAName || 'Local';
              const awayName = getTeamDisplayName(em.teamB) || em.match.teamBName || 'Visitante';
              const centerText =
                em.isPlayed || em.isLive
                  ? `${em.scoreA} - ${em.scoreB}`
                  : em.isPostponed
                    ? 'Aplazado'
                    : em.match.time
                      ? em.match.time.slice(0, 5)
                      : '--:--';
              return (
                <tr key={em.match.id} className="border-b border-zinc-200">
                  <td className="py-2 pr-2 font-bold text-zinc-900">{em.categoryLabel}</td>
                  <td className="py-2 pr-2 text-zinc-600">{formatMatchWeekday(em.isoDate)}</td>
                  <td className={cn('py-2 pr-2 text-right', em.isClubA && 'font-bold text-zinc-950')}>
                    {homeName}
                  </td>
                  <td className="py-2 px-2 text-center font-mono font-black text-zinc-950">
                    {centerText}
                  </td>
                  <td className={cn('py-2 pl-2', em.isClubB && 'font-bold text-zinc-950')}>
                    {awayName}
                  </td>
                  <td className="py-2 pl-2 text-right text-zinc-600">
                    {em.standing ? `${em.standing.position}º (${em.standing.points} pts)` : '—'}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>

        {idleClubTeams.length > 0 && (
          <div className="text-xs text-zinc-700 border-t border-zinc-300 pt-3">
            <span className="font-bold text-zinc-900">Sin partido / Descanso: </span>
            {idleClubTeams.map((i) => `${i.label} (${i.reason})`).join(' · ')}
          </div>
        )}
      </div>
    </div>
  );
};
