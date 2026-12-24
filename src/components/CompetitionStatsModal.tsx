import React, { useMemo, useState } from 'react';
import { X, Trophy, AlertTriangle, Table, TrendingUp, Calendar, Plus, Swords, Award, Sparkles, CheckCircle2, Play, Layers, Trash2, Clock, ListFilter, Coffee, RefreshCw, Shield, Flame, FileText, MapPin } from 'lucide-react';
import { Match, Team, Competition, Player, getTeamDisplayName, getTeamFullCategoryName, extractCompetitionCategory, doesTeamMatchCategory, getGoogleMapsUrl, getCleanClubName } from '../types';
import { useTranslation } from '../translations';
import { cn, formatMatchDate } from '../lib/utils';
import { getAgeCategoryInfo, formatFcfShieldUrl, FCF_ALL_CATALAN_CLUBS } from '../lib/fcfLookup';
import { FcfMatchReportModal } from './FcfMatchReportModal';
import { MatchStatusWindowsTabs, MatchStatusTabItem } from './MatchStatusWindowsTabs';

const isSafeClubNameMatch = (aRaw: string, bRaw: string): boolean => {
  const norm = (s: string) => s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/,\s*club/gi, '')
    .replace(/\bclub\b/gi, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const a = norm(aRaw);
  const b = norm(bRaw);
  if (!a || !b || a.length < 4 || b.length < 4) return false;
  if (a === b) return true;
  if ((/\bripoll\b/.test(a) && /\bripollet\b/.test(b)) || (/\bripollet\b/.test(a) && /\bripoll\b/.test(b))) return false;
  const shorter = a.length <= b.length ? a : b;
  const longer = a.length <= b.length ? b : a;
  const escaped = shorter.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(?:^|\\s)${escaped}(?:\\s|$)`).test(longer);
};

const resolveMatchVenue = (matchItem: Match, localTeam?: any): string => {
  if (matchItem.location && matchItem.location.trim()) return matchItem.location.trim();
  if ((matchItem as any).venue && (matchItem as any).venue.trim()) return (matchItem as any).venue.trim();
  if ((matchItem as any).campo && (matchItem as any).campo.trim()) return (matchItem as any).campo.trim();
  if (localTeam?.venue && localTeam.venue.trim()) return localTeam.venue.trim();
  if ((localTeam as any)?.streetAddress && (localTeam as any).streetAddress.trim()) return (localTeam as any).streetAddress.trim();
  if (localTeam) {
    const cleanHome = getCleanClubName(localTeam.name || '').toLowerCase();
    const catalogClub = FCF_ALL_CATALAN_CLUBS.find(c => 
      (localTeam.fcfClubCode && c.fcfClubCode === localTeam.fcfClubCode) ||
      (localTeam.fcfClubId && c.fcfClubCode === localTeam.fcfClubId) ||
      (cleanHome && isSafeClubNameMatch(c.name, cleanHome))
    );
    if (catalogClub?.venue && catalogClub.venue.trim()) return catalogClub.venue.trim();
  }
  return '';
};

const getMatchTeamLogo = (team: any): string => {
  if (team?.logoUrl && typeof team.logoUrl === 'string' && team.logoUrl.trim()) return team.logoUrl.trim();
  if (team?.escudo && typeof team.escudo === 'string' && team.escudo.trim()) return formatFcfShieldUrl(team.escudo);
  if (team?.fcfClubCode) {
    const club = FCF_ALL_CATALAN_CLUBS.find(c => c.fcfClubCode === team.fcfClubCode);
    if (club?.logoUrl) return club.logoUrl;
  }
  const clean = getCleanClubName(team?.name || '').toLowerCase();
  if (clean) {
    const club = FCF_ALL_CATALAN_CLUBS.find(c => isSafeClubNameMatch(c.name, clean) || (c.shortName ? isSafeClubNameMatch(c.shortName, clean) : false));
    if (club?.logoUrl) return club.logoUrl;
  }
  return '';
};

interface CompetitionStatsModalProps {
  isOpen: boolean;
  onClose: () => void;
  competition: Competition | null;
  matches: Match[];
  teams: Team[];
  myTeamId: string;
  players?: Player[];
  initialTab?: 'fcf_standings' | 'standings' | 'fcf_scorers' | 'probabilities' | 'fixtures' | 'matchday_summary';
  onOpenAddMatch?: () => void;
  onEditMatch?: (match: Match) => void;
  onOpenScoreModal?: (match: Match) => void;
  onPlayLiveMatch?: (match: Match) => void;
  onDeleteMatch?: (match: Match) => void;
  onEditCompetition?: (comp: Competition) => void;
  onDeleteCompetition?: (id: string) => void;
  onSyncGroup?: (comp: Competition) => Promise<void> | void;
  onUpdateMatch?: (updatedMatch: Match) => Promise<void> | void;
  isSyncingGroup?: boolean;
}

export const CompetitionStatsModal: React.FC<CompetitionStatsModalProps> = ({
  isOpen,
  onClose,
  competition,
  matches,
  teams,
  myTeamId,
  players,
  initialTab,
  onOpenAddMatch,
  onEditMatch,
  onOpenScoreModal,
  onPlayLiveMatch,
  onDeleteMatch,
  onEditCompetition,
  onDeleteCompetition,
  onSyncGroup,
  onUpdateMatch,
  isSyncingGroup
}) => {
  const { t } = useTranslation();
  type TabType = 'fcf_standings' | 'standings' | 'fcf_scorers' | 'probabilities' | 'fixtures' | 'matchday_summary';
  const hasFcfStandings = Boolean(competition?.fcfStandings && competition.fcfStandings.length > 0);
  const [activeTab, setActiveTab] = useState<TabType>(initialTab || (hasFcfStandings ? 'fcf_standings' : 'standings'));
  
  React.useEffect(() => {
    if (initialTab) setActiveTab(initialTab);
  }, [initialTab]);
  const [fixtureStatusTab, setFixtureStatusTab] = useState<'pending' | 'played' | 'postponed' | 'rest' | 'all'>('pending');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<boolean>(false);
  const [selectedMatchForReport, setSelectedMatchForReport] = useState<Match | null>(null);

  // Helper to identify user's club team in FCF official tables
  const isOurClubTeam = (fcfTeamName: string, fcfTeamCode?: string) => {
    if (!fcfTeamName) return false;
    const cleanFcf = fcfTeamName.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/^(ce|cf|fs|ae|cd|cp|atletic|club|ue)\s+/i, '').trim();
    return teams.some(t => {
      if (t.isRival) return false;
      if (fcfTeamCode && (t.fcfTeamId === fcfTeamCode || (t as any).codequipo === fcfTeamCode)) return true;
      const cleanT = t.name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/^(ce|cf|fs|ae|cd|cp|atletic|club|ue)\s+/i, '').trim();
      return isSafeClubNameMatch(cleanT, cleanFcf);
    });
  };

  const formatSyncTime = (timestamp?: number) => {
    if (!timestamp) return null;
    const diffSec = Math.floor((Date.now() - timestamp) / 1000);
    if (diffSec < 60) return 'Hace unos segundos';
    const diffMin = Math.floor(diffSec / 60);
    if (diffMin < 60) return `Hace ${diffMin} min`;
    const diffHours = Math.floor(diffMin / 60);
    if (diffHours < 24) return `Hace ${diffHours} h`;
    const date = new Date(timestamp);
    return `${date.toLocaleDateString()} ${date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
  };

  const getPromocionBadgeClass = (promocion?: string) => {
    if (!promocion) return null;
    const p = promocion.toLowerCase();
    if (p.includes('ascens') || p.includes('campion') || p.includes('campeon')) {
      return 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300';
    }
    if (p.includes('play') || p.includes('promocio') || p.includes('fase')) {
      return 'bg-blue-500/15 border-blue-500/30 text-blue-300';
    }
    if (p.includes('descens') || p.includes('descenso')) {
      return 'bg-red-500/15 border-red-500/30 text-red-300';
    }
    return 'bg-zinc-800 border-zinc-700 text-zinc-300';
  };

  const parseFormList = (formRaw: any): string[] => {
    if (!formRaw) return [];
    if (Array.isArray(formRaw)) {
      return formRaw
        .map(item => (typeof item === 'string' ? item : String(item?.result || item?.res || item || '')))
        .filter(Boolean);
    }
    if (typeof formRaw === 'object' && formRaw !== null) {
      try {
        return Object.values(formRaw).map(v => (typeof v === 'string' ? v : String((v as any)?.result || (v as any)?.res || v || ''))).filter(Boolean);
      } catch (e) {
        return [];
      }
    }
    if (typeof formRaw === 'string') {
      const str = formRaw.trim();
      if (!str || str === '—' || str === '-') return [];
      if (str.startsWith('[') && str.endsWith(']')) {
        try {
          const parsed = JSON.parse(str);
          if (Array.isArray(parsed)) {
            return parsed.map(s => String(s)).filter(Boolean);
          }
        } catch (e) {
          // fallback
        }
      }
      if (str.includes(',')) {
        return str.split(',').map(s => s.trim()).filter(Boolean);
      }
      if (str.includes(' ')) {
        return str.split(/\s+/).filter(Boolean);
      }
      return str.split('').filter(s => s !== '[' && s !== ']' && s !== '"' && s !== "'" && s !== ',');
    }
    return [];
  };

  const renderFcfFormResult = (res: any, idx: number) => {
    const r = (typeof res === 'string' ? res : String(res || '')).trim().toUpperCase();
    const isWin = r === 'V' || r === 'G' || r === 'W';
    const isDraw = r === 'E' || r === 'D';
    return (
      <span
        key={idx}
        title={isWin ? 'Victoria' : isDraw ? 'Empate' : 'Derrota'}
        className={cn(
          "w-4 h-4 rounded-full flex items-center justify-center text-[9px] font-black shrink-0",
          isWin ? "bg-emerald-500 text-black shadow-sm" :
          isDraw ? "bg-amber-400 text-black shadow-sm" :
          "bg-red-500 text-white shadow-sm"
        )}
      >
        {isWin ? 'V' : isDraw ? 'E' : 'D'}
      </span>
    );
  };

  // Filter all matches belonging to this competition
  const allCompMatches = useMemo(() => {
    if (!competition) return [];
    return matches.filter(m => m.competitionId === competition.id);
  }, [competition, matches]);

  // Base teams for this competition (unfiltered by category)
  const allCompTeams = useMemo(() => {
    if (!competition) return [];
    const teamIdSet = new Set<string>();
    if (competition.participatingTeamIds) {
      competition.participatingTeamIds.forEach(id => teamIdSet.add(id));
    }
    if (competition.teamId) teamIdSet.add(competition.teamId);
    else if (myTeamId) {
      if (allCompMatches.some(m => m.teamAId === myTeamId || m.teamBId === myTeamId) || allCompMatches.length === 0) {
        teamIdSet.add(myTeamId);
      }
    }
    allCompMatches.forEach(m => {
      if (m.teamAId) teamIdSet.add(m.teamAId);
      if (m.teamBId) teamIdSet.add(m.teamBId);
    });
    return Array.from(teamIdSet).map(id => teams?.find(t => t && t.id === id)).filter(Boolean) as Team[];
  }, [competition, allCompMatches, teams, myTeamId]);

  // Unique categories in this competition's matches and teams
  const availableCategories = useMemo(() => {
    const cats = new Set<string>();
    allCompMatches.forEach(m => {
      if (m.competitionCategory) cats.add(m.competitionCategory);
    });
    
    allCompTeams.forEach(t => {
      if (t.category) cats.add(t.category);
    });
    
    return Array.from(cats).sort();
  }, [allCompMatches, allCompTeams]);

  // Current matches filtered by category
  const compMatches = useMemo(() => {
    if (selectedCategory === 'ALL') return allCompMatches;
    return allCompMatches.filter(m => m.competitionCategory === selectedCategory);
  }, [allCompMatches, selectedCategory]);

  // Only teams that participate in this chosen competition (filtered by category if needed)
  const compTeams = useMemo(() => {
    let pool = allCompTeams;

    // If a category is selected, filter teams
    if (selectedCategory !== 'ALL') {
      // Prioritize teams that are in matches of this category
      const teamsInCatMatches = new Set<string>();
      compMatches.forEach(m => {
        if (m.teamAId) teamsInCatMatches.add(m.teamAId);
        if (m.teamBId) teamsInCatMatches.add(m.teamBId);
      });

      pool = pool.filter(t => teamsInCatMatches.has(t.id) || doesTeamMatchCategory(t, selectedCategory));
    }

    return pool;
  }, [allCompTeams, compMatches, selectedCategory]);

  // Compute Full League Standings
  const standings = useMemo(() => {
    if (!competition) return [];

    const finishedMatches = compMatches.filter(m => m.status === 'FINISHED' && m.scoreA !== undefined && m.scoreB !== undefined);

    const teamRecords = compTeams.map(team => {
      let matchesPlayed = 0;
      let wins = 0;
      let draws = 0;
      let losses = 0;
      let goalsFor = 0;
      let goalsAgainst = 0;
      const recentForm: ('W' | 'D' | 'L')[] = [];

      // Sort matches by date/time ascending to compute streak
      const teamMatches = finishedMatches
        .filter(m => m.teamAId === team.id || m.teamBId === team.id)
        .sort((a, b) => {
          const dateA = a.date ? new Date(`${a.date}T${a.time || '12:00'}`).getTime() : 0;
          const dateB = b.date ? new Date(`${b.date}T${b.time || '12:00'}`).getTime() : 0;
          return dateA - dateB;
        });

      teamMatches.forEach(m => {
        matchesPlayed++;
        const isTeamA = m.teamAId === team.id;
        const gf = isTeamA ? (m.scoreA || 0) : (m.scoreB || 0);
        const ga = isTeamA ? (m.scoreB || 0) : (m.scoreA || 0);

        goalsFor += gf;
        goalsAgainst += ga;

        if (gf > ga) {
          wins++;
          recentForm.push('W');
        } else if (gf === ga) {
          draws++;
          recentForm.push('D');
        } else {
          losses++;
          recentForm.push('L');
        }
      });

      const points = (wins * 3) + draws;
      const goalDiff = goalsFor - goalsAgainst;
      const pointsPerGame = matchesPlayed > 0 ? points / matchesPlayed : 0;
      const winRate = matchesPlayed > 0 ? Math.round((wins / matchesPlayed) * 100) : 0;

      return {
        team,
        matchesPlayed,
        wins,
        draws,
        losses,
        goalsFor,
        goalsAgainst,
        goalDiff,
        points,
        pointsPerGame,
        winRate,
        recentForm: recentForm.slice(-5).reverse(), // Last 5 results most recent first
        isMyTeam: team.id === myTeamId || team.id === competition.teamId
      };
    });

    // Sort by Points DESC, then Goal Difference DESC, then Goals For DESC
    return teamRecords.sort((a, b) => {
      if (b.points !== a.points) return b.points - a.points;
      if (b.goalDiff !== a.goalDiff) return b.goalDiff - a.goalDiff;
      if (b.goalsFor !== a.goalsFor) return b.goalsFor - a.goalsFor;
      return a.team.name.localeCompare(b.team.name);
    });
  }, [competition, compMatches, compTeams, myTeamId]);

  // Compute Advanced Win Probabilities vs My Team
  const probabilities = useMemo(() => {
    if (!competition) return [];

    const effectiveMyTeamId = competition.teamId || myTeamId;
    const myRecord = standings.find(s => s.team.id === effectiveMyTeamId);
    
    // Base strength of my team
    const myPPG = myRecord ? myRecord.pointsPerGame : 1.5;
    const myAvgGD = myRecord && myRecord.matchesPlayed > 0 ? myRecord.goalDiff / myRecord.matchesPlayed : 0;
    const myPowerRating = Math.max(0.5, (myPPG * 2.0) + (myAvgGD * 0.5) + 3.0);

    const rivals = standings.filter(s => s.team.id !== effectiveMyTeamId);

    return rivals.map(r => {
      const rPPG = r.pointsPerGame;
      const rAvgGD = r.matchesPlayed > 0 ? r.goalDiff / r.matchesPlayed : 0;
      const rPowerRating = Math.max(0.5, (rPPG * 2.0) + (rAvgGD * 0.5) + 3.0);

      // Direct head-to-head matches
      const h2hMatches = compMatches.filter(
        m => (m.status === 'FINISHED' || m.scoreA !== undefined) &&
             ((m.teamAId === effectiveMyTeamId && m.teamBId === r.team.id) ||
              (m.teamAId === r.team.id && m.teamBId === effectiveMyTeamId))
      );

      let h2hWins = 0, h2hDraws = 0, h2hLosses = 0;
      h2hMatches.forEach(m => {
        const isMyTeamA = m.teamAId === effectiveMyTeamId;
        const myScore = isMyTeamA ? (m.scoreA || 0) : (m.scoreB || 0);
        const rScore = isMyTeamA ? (m.scoreB || 0) : (m.scoreA || 0);
        if (myScore > rScore) h2hWins++;
        else if (myScore === rScore) h2hDraws++;
        else h2hLosses++;
      });

      // Elo-like probability calculation
      let calculatedWinProb = Math.round((myPowerRating / (myPowerRating + rPowerRating)) * 100);

      // Adjust slightly based on direct H2H history if available
      if (h2hMatches.length > 0) {
        const h2hRatio = (h2hWins + 0.5 * h2hDraws) / h2hMatches.length;
        calculatedWinProb = Math.round((calculatedWinProb * 0.6) + (h2hRatio * 100 * 0.4));
      }

      // Safe clamp
      calculatedWinProb = Math.max(5, Math.min(95, calculatedWinProb));

      return {
        team: r.team,
        record: r,
        winProb: calculatedWinProb,
        drawProb: Math.round((100 - Math.abs(calculatedWinProb - 50) * 1.5) * 0.22),
        lossProb: Math.max(5, 100 - calculatedWinProb),
        h2hMatches: h2hMatches.length,
        h2hWins,
        h2hDraws,
        h2hLosses,
        goalsScoredAvg: r.matchesPlayed > 0 ? (r.goalsFor / r.matchesPlayed).toFixed(1) : '—',
        goalsConcededAvg: r.matchesPlayed > 0 ? (r.goalsAgainst / r.matchesPlayed).toFixed(1) : '—'
      };
    }).sort((a, b) => b.winProb - a.winProb);
  }, [competition, standings, compMatches, myTeamId]);

  // Separate pending vs played vs postponed vs rest matches for tab filtering
  const pendingCompMatches = useMemo(() => {
    return compMatches.filter(m => {
      const isRest = Boolean(m.isRestDay || m.status === 'REST' || !m.teamBId);
      if (isRest) return false;
      if (m.status === 'POSTPONED' || (m as any).isPostponed) return false;
      return m.status !== 'FINISHED' || m.scoreA === undefined || m.scoreB === undefined;
    });
  }, [compMatches]);

  const playedCompMatches = useMemo(() => {
    return compMatches.filter(m => {
      const isRest = Boolean(m.isRestDay || m.status === 'REST' || !m.teamBId);
      if (isRest) return false;
      if (m.status === 'POSTPONED' || (m as any).isPostponed) return false;
      return m.status === 'FINISHED' && m.scoreA !== undefined && m.scoreB !== undefined;
    });
  }, [compMatches]);

  const postponedCompMatches = useMemo(() => {
    return compMatches.filter(m => {
      return m.status === 'POSTPONED' || (m as any).isPostponed;
    });
  }, [compMatches]);

  const restCompMatches = useMemo(() => {
    return compMatches.filter(m => {
      return Boolean(m.isRestDay || m.status === 'REST');
    });
  }, [compMatches]);

  const fixtureStatusTabs: MatchStatusTabItem[] = useMemo(() => [
    { id: 'pending', label: 'Pendientes', count: pendingCompMatches.length },
    { id: 'played', label: 'Disputados', count: playedCompMatches.length },
    { id: 'postponed', label: 'Aplazados', count: postponedCompMatches.length },
    { id: 'rest', label: 'Descanso', count: restCompMatches.length },
  ], [pendingCompMatches.length, playedCompMatches.length, postponedCompMatches.length, restCompMatches.length]);

  const visibleFixtureStatusTabs = useMemo(
    () => fixtureStatusTabs.filter(t => t.count > 0),
    [fixtureStatusTabs]
  );

  const effectiveFixtureStatusTab = useMemo(() => {
    if (visibleFixtureStatusTabs.some(t => t.id === fixtureStatusTab)) return fixtureStatusTab;
    return visibleFixtureStatusTabs[0]?.id ?? fixtureStatusTab;
  }, [visibleFixtureStatusTabs, fixtureStatusTab]);

  React.useEffect(() => {
    if (visibleFixtureStatusTabs.length > 0 && !visibleFixtureStatusTabs.some(t => t.id === fixtureStatusTab)) {
      const nextId = visibleFixtureStatusTabs[0].id;
      if (nextId !== 'summary') {
        setFixtureStatusTab(nextId);
      }
    }
  }, [visibleFixtureStatusTabs, fixtureStatusTab]);

  const filteredByStatusMatches = useMemo(() => {
    if (effectiveFixtureStatusTab === 'pending') return pendingCompMatches;
    if (effectiveFixtureStatusTab === 'played') return playedCompMatches;
    if (effectiveFixtureStatusTab === 'postponed') return postponedCompMatches;
    if (effectiveFixtureStatusTab === 'rest') return restCompMatches;
    return compMatches;
  }, [effectiveFixtureStatusTab, pendingCompMatches, playedCompMatches, postponedCompMatches, restCompMatches, compMatches]);

  // Group matches by Jornada / Round
  const matchesByJornada = useMemo(() => {
    const groups: Record<string, Match[]> = {};
    filteredByStatusMatches.forEach(m => {
      const jTitle = m.eventTitle || 'Otras Jornadas';
      if (!groups[jTitle]) groups[jTitle] = [];
      groups[jTitle].push(m);
    });

    // Sort jornadas logically (Jornada 1, Jornada 2...)
    return Object.entries(groups).sort(([a], [b]) => {
      const numA = parseInt(a.replace(/\D/g, '')) || 999;
      const numB = parseInt(b.replace(/\D/g, '')) || 999;
      if (numA !== numB) return numA - numB;
      return a.localeCompare(b);
    });
  }, [filteredByStatusMatches]);

  // Helper to normalize strings for robust name comparisons
  const normalizeForMatch = (str: string) => {
    return (str || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  };

  const nameMatches = (nameA?: string, nameB?: string) => {
    if (!nameA || !nameB) return false;
    const a = normalizeForMatch(nameA);
    const b = normalizeForMatch(nameB);
    if (!a || !b) return false;
    if (a === b) return true;
    
    // Check if inverted comma format "Apellido, Nombre" vs "Nombre Apellido"
    if (nameA.includes(',')) {
      const parts = nameA.split(',').map(p => p.trim());
      if (parts.length === 2) {
        const reordered = normalizeForMatch(`${parts[1]} ${parts[0]}`);
        if (reordered === b) return true;
      }
    }
    if (nameB.includes(',')) {
      const parts = nameB.split(',').map(p => p.trim());
      if (parts.length === 2) {
        const reordered = normalizeForMatch(`${parts[1]} ${parts[0]}`);
        if (reordered === a) return true;
      }
    }

    // Token-based inclusion for partial/full names (e.g. "Marc Garcia" vs "Marc Garcia Perez")
    const wordsA = a.split(' ').filter(w => w.length > 2);
    const wordsB = b.split(' ').filter(w => w.length > 2);
    if (wordsA.length >= 2 && wordsB.length >= 2) {
      const matchesCount = wordsA.filter(w => wordsB.includes(w)).length;
      if (matchesCount >= Math.min(wordsA.length, wordsB.length) && matchesCount >= 2) {
        return true;
      }
    }
    return false;
  };

  const resolveScorerDorsal = (
    scorerName: string,
    scorerTeamName?: string,
    scorerTeamCode?: string,
    directDorsal?: string | number
  ): string | undefined => {
    if (directDorsal !== undefined && directDorsal !== null && String(directDorsal).trim() !== '' && String(directDorsal).trim() !== '0') {
      return String(directDorsal).trim();
    }
    
    // 1. Try resolving against players list
    if (players && players.length > 0) {
      const cleanTeam = normalizeForMatch(scorerTeamName || '');
      const matchedTeam = teams?.find(t => {
        if (!t) return false;
        if (scorerTeamCode && (t.fcfTeamId === scorerTeamCode || (t as any).codequipo === scorerTeamCode)) return true;
        const tNorm = normalizeForMatch(t.name || '');
        return tNorm && cleanTeam && (tNorm === cleanTeam || tNorm.includes(cleanTeam) || cleanTeam.includes(tNorm));
      });

      if (matchedTeam) {
        const teamPlayer = players.find(p => p.teamId === matchedTeam.id && (nameMatches(p.name, scorerName) || (p.alias && nameMatches(p.alias, scorerName))));
        if (teamPlayer && teamPlayer.number !== undefined && teamPlayer.number !== null) {
          return String(teamPlayer.number);
        }
      }

      const anyPlayer = players.find(p => nameMatches(p.name, scorerName) || (p.alias && nameMatches(p.alias, scorerName)));
      if (anyPlayer && anyPlayer.number !== undefined && anyPlayer.number !== null) {
        return String(anyPlayer.number);
      }
    }

    // 2. Check compMatches for match events or official rosters/goals with dorsal
    for (const m of compMatches) {
      if (!m) continue;
      if (m.events && Array.isArray(m.events)) {
        for (const ev of m.events) {
          if (ev && ev.playerName && nameMatches(ev.playerName, scorerName)) {
            if (ev.dorsal && String(ev.dorsal).trim() && String(ev.dorsal).trim() !== '0') {
              return String(ev.dorsal).trim();
            }
            if (ev.playerId && players) {
              const pl = players.find(p => p.id === ev.playerId);
              if (pl && pl.number !== undefined && pl.number !== null) return String(pl.number);
            }
          }
        }
      }
      if (m.fcfOfficialData?.officialGoals && Array.isArray(m.fcfOfficialData.officialGoals)) {
        for (const og of m.fcfOfficialData.officialGoals) {
          const ogName = (og.scorerName || (og as any).nombre_jugador || (og as any).player || (og as any).name || '').trim();
          if (ogName && nameMatches(ogName, scorerName)) {
            const d = (og as any).dorsal || (og as any).dorsal_jugador || (og as any).numero || (og as any).num;
            if (d && String(d).trim() && String(d).trim() !== '0') return String(d).trim();
          }
        }
      }
      const officialRosters = [
        ...(m.fcfOfficialData?.jugadores_equipo_local || []),
        ...(m.fcfOfficialData?.jugadores_equipo_visitante || [])
      ];
      for (const pl of officialRosters) {
        const plName = (pl.nombre_jugador || pl.nombre || pl.jugador || pl.name || '').trim();
        if (plName && nameMatches(plName, scorerName)) {
          const d = pl.dorsal || pl.numero || pl.num || pl.dorsal_jugador;
          if (d && String(d).trim() && String(d).trim() !== '0') return String(d).trim();
        }
      }
    }

    return undefined;
  };

  // Dynamic Scorers (FCF official or derived from match events)
  const effectiveScorers = useMemo(() => {
    if (competition?.fcfGoleadores && Array.isArray(competition.fcfGoleadores) && competition.fcfGoleadores.length > 0) {
      return competition.fcfGoleadores.map((g: any) => {
        const name = (g?.name || g?.nombre_jugador || g?.jugador || g?.nombre || 'Goleador').trim();
        const teamName = (g?.teamName || g?.nombre_equipo || g?.equip || '').trim();
        const teamCode = g?.teamCode ? String(g.teamCode) : undefined;
        const directDorsal = g?.dorsal || g?.numero || g?.number || g?.dorsal_jugador;
        const dorsal = resolveScorerDorsal(name, teamName, teamCode, directDorsal);
        return {
          name,
          teamName,
          goals: parseInt(g?.goals || g?.goles || g?.gols || '0') || 0,
          penalties: parseInt(g?.penalties || g?.penalti || g?.penals || '0') || 0,
          played: g?.played || g?.total,
          escudo: g?.escudo,
          teamCode,
          dorsal
        };
      });
    }
    const map = new Map<string, {
      name: string;
      teamName: string;
      goals: number;
      penalties?: number;
      played?: number;
      teamCode?: string;
      escudo?: string;
      dorsal?: string;
    }>();

    compMatches.forEach(m => {
      if (!m) return;
      const teamA = teams?.find(t => t && t.id === m.teamAId);
      const teamB = teams?.find(t => t && t.id === m.teamBId);

      if (m.fcfOfficialData?.officialGoals && Array.isArray(m.fcfOfficialData.officialGoals)) {
        m.fcfOfficialData.officialGoals.forEach((goalItem: any) => {
          if (!goalItem) return;
          const pName = (goalItem.scorerName || goalItem.nombre_jugador || goalItem.jugador || goalItem.player || goalItem.nombre || goalItem.name || 'Goleador').trim();
          const tName = (goalItem.teamName || goalItem.nombre_equipo || (teamA ? getTeamDisplayName(teamA) : 'Equipo')).trim();
          const key = `${pName.toLowerCase()}__${tName.toLowerCase()}`;
          const existing = map.get(key) || {
            name: pName,
            teamName: tName,
            goals: 0,
            penalties: 0,
            escudo: teamA?.logoUrl || teamB?.logoUrl,
            dorsal: (goalItem.dorsal || (goalItem as any).dorsal_jugador || (goalItem as any).numero) ? String(goalItem.dorsal || (goalItem as any).dorsal_jugador || (goalItem as any).numero).trim() : undefined
          };
          existing.goals += (parseInt(goalItem.goals || goalItem.goles || goalItem.gols || '1') || 1);
          if (goalItem.isPenalty || goalItem.tipo_gol === '102') existing.penalties = (existing.penalties || 0) + 1;
          if (!existing.dorsal) {
            existing.dorsal = (goalItem.dorsal || (goalItem as any).dorsal_jugador || (goalItem as any).numero) ? String(goalItem.dorsal || (goalItem as any).dorsal_jugador || (goalItem as any).numero).trim() : undefined;
          }
          map.set(key, existing);
        });
      } else if (m.events && Array.isArray(m.events)) {
        m.events.forEach((evItem: any) => {
          if (!evItem) return;
          if (evItem.type === 'GOAL') {
            const team = teams?.find(t => t && t.id === evItem.teamId);
            const tName = team ? getTeamDisplayName(team) : 'Equipo';
            const pName = (evItem.playerName || evItem.nombre_jugador || evItem.jugador || evItem.player || evItem.nombre || evItem.name || 'Goleador').trim();
            const key = `${pName.toLowerCase()}__${tName.toLowerCase()}`;
            const existing = map.get(key) || {
              name: pName,
              teamName: tName,
              goals: 0,
              penalties: 0,
              escudo: team?.logoUrl,
              dorsal: evItem.dorsal ? String(evItem.dorsal).trim() : undefined
            };
            existing.goals += 1;
            if (!existing.dorsal && evItem.dorsal) existing.dorsal = String(evItem.dorsal).trim();
            map.set(key, existing);
          }
        });
      }
    });

    const list = Array.from(map.values()).map(s => {
      if (!s.dorsal) {
        s.dorsal = resolveScorerDorsal(s.name, s.teamName, s.teamCode, s.dorsal);
      }
      return s;
    });

    return list.sort((a, b) => b.goals - a.goals);
  }, [competition?.fcfGoleadores, compMatches, teams, players]);

  const visibleTopTabs = useMemo((): TabType[] => {
    const items: TabType[] = [];
    if (hasFcfStandings) items.push('fcf_standings');
    if (standings.length > 0) items.push('standings');
    if (effectiveScorers.length > 0) items.push('fcf_scorers');
    if (probabilities.length > 0) items.push('probabilities');
    if (compMatches.length > 0) {
      items.push('fixtures');
      items.push('matchday_summary');
    }
    return items;
  }, [hasFcfStandings, standings.length, effectiveScorers.length, probabilities.length, compMatches.length]);

  React.useEffect(() => {
    if (visibleTopTabs.length > 0 && !visibleTopTabs.includes(activeTab)) {
      setActiveTab(visibleTopTabs[0]);
    }
  }, [visibleTopTabs, activeTab]);

  if (!isOpen || !competition) return null;

  const totalGoals = standings.reduce((sum, s) => sum + s.goalsFor, 0) / 2;
  const totalFinishedMatches = compMatches.filter(m => m.status === 'FINISHED' || m.scoreA !== undefined).length;
  const avgGoalsPerMatch = totalFinishedMatches > 0 ? (totalGoals / totalFinishedMatches).toFixed(1) : '0.0';

  return (
    <div className="fixed inset-0 z-[500] flex items-center justify-center p-0 bg-black/95 backdrop-blur-xl overflow-hidden text-white animate-in fade-in duration-200">
      <div 
        id="competition-stats-modal"
        className="bg-zinc-950 w-full h-full flex flex-col overflow-hidden border-none text-white animate-in zoom-in duration-200"
      >
        {/* Header (Ultra Compact) */}
        <div className="flex items-center justify-between p-2 sm:p-3 border-b border-white/10 bg-zinc-900/60 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-emerald-500/10 border border-emerald-500/20 rounded-xl flex items-center justify-center text-emerald-400 shrink-0 shadow-lg shadow-emerald-500/5">
              <Trophy className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-xs sm:text-sm font-black text-white leading-tight line-clamp-2 break-words">
                {competition?.name}
              </h2>
              <p className="text-[10px] text-zinc-500 font-bold uppercase tracking-wider">Estadísticas y Clasificación</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {onSyncGroup && (
              <button
                onClick={() => onSyncGroup(competition!)}
                disabled={isSyncingGroup}
                className={cn(
                  "p-2 text-zinc-400 hover:text-white rounded-xl hover:bg-zinc-800 transition-all cursor-pointer border border-transparent hover:border-white/10",
                  isSyncingGroup && "opacity-50 cursor-wait"
                )}
                title="Actualizar competición"
              >
                <RefreshCw className={cn("w-5 h-5", isSyncingGroup && "animate-spin")} />
              </button>
            )}
            <button 
              onClick={onClose}
              className="p-2 text-zinc-400 hover:text-white rounded-xl hover:bg-zinc-800 transition-all cursor-pointer border border-transparent hover:border-white/10"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Header Summary Bar - Ultra-compact single line */}
        <div className="flex items-center justify-between px-3 sm:px-4 py-1.5 bg-zinc-900/60 border-b border-white/5 text-[11px] text-zinc-400 gap-2 flex-wrap">
          <div className="flex items-center gap-2.5 sm:gap-3 flex-wrap">
            <span className="flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5 text-blue-400 shrink-0" />
              <strong className="text-white font-mono">{totalFinishedMatches}/{compMatches.length}</strong> partidos
            </span>
            <span className="text-zinc-600">•</span>
            <span className="flex items-center gap-1">
              <TrendingUp className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <strong className="text-white font-mono">{Math.round(totalGoals)}</strong> goles ({avgGoalsPerMatch} g/p)
            </span>
            {standings[0]?.team.name && (
              <>
                <span className="text-zinc-600">•</span>
                <span className="flex items-center gap-1">
                  <Award className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span className="text-zinc-400">Líder:</span>
                  <strong className="text-amber-300 truncate max-w-[140px]">{standings[0].team.name}</strong>
                </span>
              </>
            )}
          </div>
          {competition?.category && (
            <span className="px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider bg-zinc-800 text-zinc-300 border border-white/10 shrink-0">
              {competition.category}
            </span>
          )}
        </div>

        {/* Category Filter (if competition has multi-category matches) */}
        {availableCategories.length > 0 && (
          <div className="flex items-center px-4 py-2 bg-zinc-900/20 border-b border-white/5 gap-2 overflow-x-auto">
            <span className="text-[10px] font-black uppercase tracking-widest text-zinc-500 mr-2 shrink-0">Filtrar por Categoría:</span>
            <button
              onClick={() => setSelectedCategory('ALL')}
              className={cn(
                "px-3 py-1 rounded-full text-[10px] font-black transition-all border shrink-0",
                selectedCategory === 'ALL'
                  ? "bg-emerald-500 text-black border-emerald-500 shadow-lg shadow-emerald-500/10"
                  : "bg-zinc-800 text-zinc-400 border-white/10 hover:border-white/20 hover:text-white"
              )}
            >
              TODAS
            </button>
            {availableCategories.map(cat => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={cn(
                  "px-3 py-1 rounded-full text-[10px] font-black transition-all border shrink-0",
                  selectedCategory === cat
                    ? "bg-emerald-500 text-black border-emerald-500 shadow-lg shadow-emerald-500/10"
                    : "bg-zinc-800 text-zinc-400 border-white/10 hover:border-white/20 hover:text-white"
                )}
              >
                {cat.toUpperCase()}
              </button>
            ))}
          </div>
        )}

        {/* Navigation Tabs - Windows Multi-row Property Sheet (only show tabs with records) */}
        {visibleTopTabs.length > 0 && (
        <div className="flex flex-wrap items-end gap-1.5 sm:gap-2 border-b border-white/10 select-none px-2 sm:px-4 pt-2.5 shrink-0 bg-zinc-900/60">
          {/* TAB 1: Clasificación Oficial FCF */}
          {hasFcfStandings && (
          <button
            type="button"
            onClick={() => setActiveTab('fcf_standings')}
            className={cn(
              "flex-1 sm:flex-initial min-w-[120px] sm:min-w-0 flex items-center justify-center sm:justify-start gap-1.5 sm:gap-2 px-3 sm:px-4 py-2 text-xs font-black rounded-t-xl border transition-all cursor-pointer relative",
              activeTab === 'fcf_standings'
                ? "bg-zinc-950 text-emerald-400 border-t-2 border-t-emerald-400 border-x-white/20 border-b-zinc-950 shadow-[0_-4px_14px_rgba(0,0,0,0.5)] z-20 scale-100 font-black"
                : "bg-zinc-900/85 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/80 border-t-white/10 border-x-white/5 border-b-transparent opacity-90 hover:opacity-100"
            )}
          >
            <Shield className="w-4 h-4 text-emerald-400 shrink-0" />
            <span className="truncate">Clasif. Oficial FCF</span>
            <span className="hidden md:inline-flex px-1.5 py-0.5 rounded text-[9px] font-black bg-blue-500/20 text-blue-300 border border-blue-500/30 uppercase shrink-0">
              Oficial
            </span>
          </button>
          )}

          {/* TAB 2: Clasificación App */}
          {standings.length > 0 && (
          <button
            onClick={() => setActiveTab('standings')}
            className={cn(
              "flex-1 sm:flex-initial min-w-[120px] sm:min-w-0 flex items-center justify-center sm:justify-start gap-2 px-3 sm:px-4 py-2 text-xs font-black rounded-t-xl border transition-all shrink-0 cursor-pointer relative",
              activeTab === 'standings'
                ? "bg-zinc-950 text-emerald-400 border-t-2 border-t-emerald-400 border-x-white/10 border-b-zinc-950 shadow-[0_-4px_12px_rgba(0,0,0,0.3)] z-10"
                : "bg-zinc-900/40 text-zinc-400 hover:text-white hover:bg-zinc-800/50 border-transparent"
            )}
          >
            <Table className="w-4 h-4 shrink-0" />
            <span>Clasificación App</span>
          </button>
          )}

          {/* TAB 3: Goleadores (Pichichi) */}
          {effectiveScorers.length > 0 && (
          <button
            onClick={() => setActiveTab('fcf_scorers')}
            className={cn(
              "flex-1 sm:flex-initial min-w-[120px] sm:min-w-0 flex items-center justify-center sm:justify-start gap-2 px-3 sm:px-4 py-2 text-xs font-black rounded-t-xl border transition-all shrink-0 cursor-pointer relative",
              activeTab === 'fcf_scorers'
                ? "bg-zinc-950 text-amber-400 border-t-2 border-t-amber-400 border-x-white/10 border-b-zinc-950 shadow-[0_-4px_12px_rgba(0,0,0,0.3)] z-10"
                : "bg-zinc-900/40 text-zinc-400 hover:text-white hover:bg-zinc-800/50 border-transparent"
            )}
          >
            <Flame className="w-4 h-4 text-amber-400 shrink-0" />
            <span>Goleadores (Pichichi)</span>
            <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-amber-500/20 text-amber-300 font-mono">
              {effectiveScorers.length}
            </span>
          </button>
          )}

          {/* TAB 4: Probabilidades */}
          {probabilities.length > 0 && (
          <button
            onClick={() => setActiveTab('probabilities')}
            className={cn(
              "flex-1 sm:flex-initial min-w-[120px] sm:min-w-0 flex items-center justify-center sm:justify-start gap-2 px-3 sm:px-4 py-2 text-xs font-black rounded-t-xl border transition-all shrink-0 cursor-pointer relative",
              activeTab === 'probabilities'
                ? "bg-zinc-950 text-emerald-400 border-t-2 border-t-emerald-400 border-x-white/10 border-b-zinc-950 shadow-[0_-4px_12px_rgba(0,0,0,0.3)] z-10"
                : "bg-zinc-900/40 text-zinc-400 hover:text-white hover:bg-zinc-800/50 border-transparent"
            )}
          >
            <Swords className="w-4 h-4 shrink-0" />
            <span>Probabilidades vs Rivales</span>
          </button>
          )}

          {/* TAB 5: Fixtures */}
          {compMatches.length > 0 && (
          <button
            onClick={() => setActiveTab('fixtures')}
            className={cn(
              "flex-1 sm:flex-initial min-w-[120px] sm:min-w-0 flex items-center justify-center sm:justify-start gap-2 px-3 sm:px-4 py-2 text-xs font-black rounded-t-xl border transition-all shrink-0 cursor-pointer relative",
              activeTab === 'fixtures'
                ? "bg-zinc-950 text-emerald-400 border-t-2 border-t-emerald-400 border-x-white/10 border-b-zinc-950 shadow-[0_-4px_12px_rgba(0,0,0,0.3)] z-10"
                : "bg-zinc-900/40 text-zinc-400 hover:text-white hover:bg-zinc-800/50 border-transparent"
            )}
          >
            <Calendar className="w-4 h-4 shrink-0" />
            <span>Jornadas y Partidos</span>
            <span className="px-2 py-0.5 rounded-full text-[10px] bg-zinc-800 text-zinc-300 font-mono">
              {compMatches.length}
            </span>
          </button>
          )}

          {/* TAB 6: Resumen por Jornada */}
          {compMatches.length > 0 && (
          <button
            onClick={() => setActiveTab('matchday_summary')}
            className={cn(
              "flex-1 sm:flex-initial min-w-[120px] sm:min-w-0 flex items-center justify-center sm:justify-start gap-2 px-3 sm:px-4 py-2 text-xs font-black rounded-t-xl border transition-all shrink-0 cursor-pointer relative",
              activeTab === 'matchday_summary'
                ? "bg-zinc-950 text-blue-400 border-t-2 border-t-blue-400 border-x-white/10 border-b-zinc-950 shadow-[0_-4px_12px_rgba(0,0,0,0.3)] z-10"
                : "bg-zinc-900/40 text-zinc-400 hover:text-white hover:bg-zinc-800/50 border-transparent"
            )}
          >
            <FileText className="w-4 h-4 shrink-0 text-blue-400" />
            <span>Resumen por Jornada</span>
          </button>
          )}
        </div>
        )}
        
        {/* Tab Content */}
        <div className="p-4 overflow-y-auto flex-1 custom-scrollbar">
          {/* TAB: RESUMEN POR JORNADA */}
          {activeTab === 'matchday_summary' && (
            <div className="space-y-6">
              <div className="bg-gradient-to-r from-blue-950/40 via-zinc-900/80 to-zinc-900/90 border border-blue-500/20 rounded-3xl p-5 shadow-xl">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-blue-500/10 border border-blue-500/30 flex items-center justify-center text-blue-400 shrink-0">
                    <FileText className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="text-base sm:text-lg font-black text-white">Informe Analítico: Cambios y Evolución por Jornada</h3>
                    <p className="text-xs text-zinc-400 mt-0.5">Resumen detallado de resultados, partidos disputados y cambios jornada a jornada en {competition.name}.</p>
                  </div>
                </div>
              </div>

              {matchesByJornada.length === 0 ? (
                <div className="text-center py-16 bg-zinc-900/30 border border-white/5 rounded-3xl p-6">
                  <Calendar className="w-10 h-10 text-zinc-600 mx-auto mb-3" />
                  <p className="text-zinc-400 font-bold text-sm">No hay jornadas ni partidos registrados en esta competición.</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {matchesByJornada.map(([jTitle, jMatches], idx) => {
                    const finishedCount = jMatches.filter(m => m.status === 'FINISHED' || m.scoreA !== undefined).length;
                    const totalCount = jMatches.length;
                    const totalGoalsJornada = jMatches.reduce((sum, m) => sum + ((m.scoreA || 0) + (m.scoreB || 0)), 0);

                    return (
                      <div key={`jornada_summary_${idx}`} className="bg-zinc-900/80 border border-white/10 rounded-3xl p-4 sm:p-5 shadow-md space-y-3">
                        <div className="flex items-center justify-between border-b border-white/5 pb-3 flex-wrap gap-2">
                          <div className="flex items-center gap-2.5">
                            <span className="w-8 h-8 rounded-xl bg-blue-500/20 text-blue-400 font-black text-xs flex items-center justify-center border border-blue-500/30">
                              {idx + 1}
                            </span>
                            <h4 className="text-sm sm:text-base font-black text-white uppercase tracking-wide">{jTitle}</h4>
                          </div>
                          <div className="flex items-center gap-2 text-xs font-bold text-zinc-400 flex-wrap">
                            <span className="px-2.5 py-1 rounded-lg bg-zinc-800 border border-white/5 text-zinc-300">
                              {finishedCount} / {totalCount} partidos jugados
                            </span>
                            <span className="px-2.5 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 font-black">
                              {totalGoalsJornada} goles
                            </span>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                          {(() => {
                            const sortedMatches = [...jMatches].sort((a, b) => {
                              const dateA = a.date || '';
                              const dateB = b.date || '';
                              if (dateA && !dateB) return -1;
                              if (!dateA && dateB) return 1;
                              if (dateA !== dateB) return dateA.localeCompare(dateB);
                              const timeA = a.time || (a as any).time || '';
                              const timeB = b.time || (b as any).time || '';
                              if (timeA && !timeB) return -1;
                              if (!timeA && timeB) return 1;
                              return timeA.localeCompare(timeB);
                            });

                            return sortedMatches.map((m, mIdx) => {
                              const teamA = teams?.find(t => t && t.id === m.teamAId) || { id: m.teamAId, name: (m as any).teamAName || (m as any).homeTeamName || 'Local', isRival: true, logoUrl: (m as any).teamALogo || '' };
                              const teamB = teams?.find(t => t && t.id === m.teamBId) || { id: m.teamBId, name: (m as any).teamBName || (m as any).awayTeamName || 'Visitante', isRival: true, logoUrl: (m as any).teamBLogo || '' };
                              const nameA = teamA ? getTeamDisplayName(teamA) : ((m as any).teamAName || 'Local');
                              const nameB = teamB ? getTeamDisplayName(teamB) : ((m as any).teamBName || 'Visitante');
                              const isRest = Boolean(m.isRestDay || m.status === 'REST');
                              const isPostponed = Boolean(m.isPostponed || m.status === 'POSTPONED');
                              const uniqueKey = m.id ? `${m.id}-${mIdx}` : mIdx;

                              const matchDateFormatted = m.date ? formatMatchDate(m.date) : '';
                              const matchTime = m.time || (m as any).time || '';
                              const matchVenue = resolveMatchVenue(m, teamA);
                              const isMyTeamInvolved = teamA?.id === myTeamId || teamB?.id === myTeamId || !teamA?.isRival || !teamB?.isRival;
                              const logoA = getMatchTeamLogo(teamA);
                              const logoB = getMatchTeamLogo(teamB);

                              if (isRest) {
                                return (
                                  <div key={uniqueKey} className="p-3.5 bg-purple-950/20 border border-purple-500/25 rounded-2xl flex flex-col gap-2 shadow-xs">
                                    <div className="flex items-center justify-between gap-3">
                                      <div className="flex items-center gap-3 min-w-0 flex-1">
                                        <div className="w-10 h-10 rounded-xl bg-purple-950/40 border border-purple-500/30 p-1 flex items-center justify-center shrink-0 shadow-sm">
                                          {logoA ? (
                                            <img
                                              src={logoA}
                                              alt={nameA}
                                              className="w-full h-full object-contain rounded-lg"
                                              onError={(e) => { (e.target as HTMLElement).style.display = 'none'; }}
                                            />
                                          ) : (
                                            <Coffee className="w-5 h-5 text-purple-400" />
                                          )}
                                        </div>
                                        <div className="flex flex-col min-w-0 flex-1">
                                          <span className="text-[9px] font-black uppercase text-purple-300 bg-purple-500/20 border border-purple-500/30 px-1.5 py-0.5 rounded-md w-fit">
                                            DESCANSO
                                          </span>
                                          <span className="text-xs sm:text-sm font-bold text-purple-200 break-words mt-0.5">
                                            {nameA} descansa
                                          </span>
                                        </div>
                                      </div>
                                    </div>
                                    {matchDateFormatted && (
                                      <div className="flex items-center gap-1.5 text-[10px] text-purple-400/80 font-mono pt-1.5 border-t border-purple-500/15">
                                        <Calendar className="w-3 h-3 shrink-0" />
                                        <span>{matchDateFormatted}</span>
                                      </div>
                                    )}
                                  </div>
                                );
                              }

                              if (isPostponed) {
                                return (
                                  <div key={uniqueKey} className="p-3.5 bg-amber-950/20 border border-amber-500/25 rounded-2xl flex flex-col gap-2.5 shadow-xs">
                                    <div className="flex items-center justify-between gap-2">
                                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                                        <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0" />
                                        <div className="flex flex-col min-w-0 flex-1">
                                          <span className="text-[9px] font-black uppercase text-amber-300 bg-amber-500/20 border border-amber-500/30 px-1.5 py-0.5 rounded-md w-fit">
                                            APLAZADO
                                          </span>
                                          <span className="text-xs sm:text-sm font-bold text-amber-200 break-words mt-0.5">
                                            {nameA} vs {nameB}
                                          </span>
                                        </div>
                                      </div>
                                    </div>
                                    {(matchDateFormatted || matchTime || matchVenue) && (
                                      <div className="flex items-center justify-between gap-2 text-[10px] text-amber-400/80 font-mono pt-1.5 border-t border-amber-500/15 flex-wrap">
                                        <div className="flex items-center gap-2">
                                          {matchDateFormatted && (
                                            <span className="flex items-center gap-1">
                                              <Calendar className="w-3 h-3 text-amber-500/80 shrink-0" />
                                              <span>{matchDateFormatted}</span>
                                            </span>
                                          )}
                                          {matchTime && (
                                            <span className="flex items-center gap-1 text-amber-300 font-bold">
                                              <Clock className="w-3 h-3 text-amber-400 shrink-0" />
                                              <span>{matchTime}</span>
                                            </span>
                                          )}
                                        </div>
                                        {matchVenue && (
                                          <span className="flex items-center gap-1 truncate max-w-[200px]" title={matchVenue}>
                                            <MapPin className="w-3 h-3 text-amber-500/80 shrink-0" />
                                            <span className="truncate">{matchVenue}</span>
                                          </span>
                                        )}
                                      </div>
                                    )}
                                  </div>
                                );
                              }

                              const hasScore = m.scoreA !== undefined && m.scoreB !== undefined;
                              return (
                                <div 
                                  key={uniqueKey} 
                                  className={cn(
                                    "p-3.5 bg-zinc-950/80 border rounded-2xl flex flex-col gap-2.5 transition-all shadow-sm",
                                    isMyTeamInvolved 
                                      ? "border-emerald-500/40 bg-emerald-950/20 shadow-emerald-950/20" 
                                      : "border-white/10 hover:border-white/20"
                                  )}
                                >
                                  {/* 1. Equipo Local (Alineado a la izquierda superior con escudo dimensionado) */}
                                  <div className="flex items-center gap-3 w-full pr-1">
                                    <div className="w-11 h-11 rounded-xl bg-zinc-900 p-1 flex items-center justify-center shrink-0 border border-emerald-500/30 shadow-sm">
                                      {logoA ? (
                                        <img
                                          src={logoA}
                                          alt={nameA}
                                          className="w-full h-full object-contain rounded-lg"
                                          onError={(e) => { (e.target as HTMLElement).style.display = 'none'; }}
                                        />
                                      ) : (
                                        <div className="w-full h-full rounded-lg bg-zinc-800 text-emerald-400 flex items-center justify-center text-xs font-black">
                                          {nameA.substring(0, 2).toUpperCase()}
                                        </div>
                                      )}
                                    </div>
                                    <div className="flex flex-col min-w-0 flex-1">
                                      <div className="flex items-center gap-1.5 flex-wrap">
                                        <span className="text-[9px] font-black uppercase text-emerald-300 bg-emerald-500/20 border border-emerald-500/30 px-1.5 py-0.5 rounded-md">
                                          LOCAL
                                        </span>
                                      </div>
                                      <span className={cn(
                                        "font-extrabold text-xs sm:text-sm leading-snug break-words mt-0.5",
                                        teamA?.id === myTeamId ? "text-emerald-400 font-black" : "text-white"
                                      )}>
                                        {nameA}
                                      </span>
                                    </div>
                                  </div>

                                  {/* 2. Centro: Marcador y Datos (Fecha, Hora, Pabellón) */}
                                  <div className="flex flex-col items-center justify-center gap-1.5 py-2.5 px-3 bg-black/40 border border-white/5 rounded-xl my-0.5">
                                    {/* Marcador / Estado */}
                                    <div>
                                      {hasScore ? (
                                        <div className="px-4 py-1 bg-zinc-950 text-white rounded-xl font-mono font-black text-base sm:text-lg tracking-wider border border-white/10 shadow-sm flex items-center gap-2">
                                          <span className="text-emerald-400">{m.scoreA}</span>
                                          <span className="text-zinc-500 font-light">-</span>
                                          <span className="text-blue-400">{m.scoreB}</span>
                                        </div>
                                      ) : (
                                        <span className="text-[10px] font-black text-amber-300 bg-amber-500/15 border border-amber-500/30 px-3 py-1 rounded-xl uppercase tracking-wider">
                                          Pendiente
                                        </span>
                                      )}
                                    </div>

                                    {/* Fecha y Hora */}
                                    <div className="flex items-center gap-3 text-[11px] font-mono text-zinc-400 flex-wrap justify-center">
                                      {matchDateFormatted ? (
                                        <span className="flex items-center gap-1 font-semibold text-zinc-300">
                                          <Calendar className="w-3 h-3 text-zinc-400 shrink-0" />
                                          <span>{matchDateFormatted}</span>
                                        </span>
                                      ) : (
                                        <span className="text-zinc-500 italic text-[10px]">Sin fecha</span>
                                      )}
                                      {matchTime ? (
                                        <span className="flex items-center gap-1 text-amber-300 font-black">
                                          <Clock className="w-3 h-3 text-amber-400 shrink-0" />
                                          <span>{matchTime}</span>
                                        </span>
                                      ) : null}
                                    </div>

                                    {/* Pabellón / Lugar */}
                                    {matchVenue ? (
                                      <a
                                        href={getGoogleMapsUrl(matchVenue)}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        onClick={(e) => e.stopPropagation()}
                                        className="flex items-center gap-1 text-[11px] text-emerald-400 hover:text-emerald-300 hover:underline max-w-[280px] sm:max-w-[340px] truncate text-center cursor-pointer transition-colors"
                                        title={`Abrir en Google Maps: ${matchVenue}`}
                                      >
                                        <MapPin className="w-3 h-3 text-emerald-400 shrink-0" />
                                        <span className="truncate font-semibold">{matchVenue}</span>
                                      </a>
                                    ) : (
                                      <span className="flex items-center gap-1 text-[10px] text-zinc-500 italic">
                                        <MapPin className="w-3 h-3 shrink-0 text-zinc-600" />
                                        <span>Pabellón por confirmar</span>
                                      </span>
                                    )}
                                  </div>

                                  {/* 3. Equipo Visitante (Alineado a la derecha inferior con escudo dimensionado) */}
                                  <div className="flex items-center justify-end gap-3 w-full pl-1 text-right">
                                    <div className="flex flex-col items-end min-w-0 flex-1">
                                      <div className="flex items-center justify-end gap-1.5 flex-wrap">
                                        <span className="text-[9px] font-black uppercase text-blue-300 bg-blue-500/20 border border-blue-500/30 px-1.5 py-0.5 rounded-md">
                                          VISITANTE
                                        </span>
                                      </div>
                                      <span className={cn(
                                        "font-extrabold text-xs sm:text-sm leading-snug break-words mt-0.5 text-right",
                                        teamB?.id === myTeamId ? "text-emerald-400 font-black" : "text-white"
                                      )}>
                                        {nameB}
                                      </span>
                                    </div>
                                    <div className="w-11 h-11 rounded-xl bg-zinc-900 p-1 flex items-center justify-center shrink-0 border border-blue-500/30 shadow-sm">
                                      {logoB ? (
                                        <img
                                          src={logoB}
                                          alt={nameB}
                                          className="w-full h-full object-contain rounded-lg"
                                          onError={(e) => { (e.target as HTMLElement).style.display = 'none'; }}
                                        />
                                      ) : (
                                        <div className="w-full h-full rounded-lg bg-zinc-800 text-blue-400 flex items-center justify-center text-xs font-black">
                                          {nameB.substring(0, 2).toUpperCase()}
                                        </div>
                                      )}
                                    </div>
                                  </div>
                                </div>
                              );
                            });
                          })()}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB: OFICIAL FCF STANDINGS */}
          {activeTab === 'fcf_standings' && (
            <div>
              {(!competition?.fcfStandings || competition.fcfStandings.length === 0) ? (
                <div className="flex flex-col items-center justify-center h-64 text-zinc-500 gap-3 bg-zinc-900/30 border border-white/5 rounded-3xl p-6 text-center">
                  <div className="w-14 h-14 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
                    <Shield className="w-7 h-7" />
                  </div>
                  <div className="max-w-md space-y-3">
                    <div>
                      <h3 className="text-base font-black text-white">Clasificación Oficial FCF no sincronizada</h3>
                      <p className="text-xs text-zinc-400 mt-1">
                        No hay datos federativos importados para esta competición todavía. Puedes sincronizarlos directamente con un clic o consultar la clasificación de partidos de la App.
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                      {onSyncGroup && (
                        <button
                          type="button"
                          onClick={() => onSyncGroup(competition)}
                          disabled={isSyncingGroup}
                          className="px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-black font-black text-xs rounded-xl flex items-center gap-1.5 shadow-lg transition-all cursor-pointer disabled:opacity-50"
                        >
                          <RefreshCw className={cn("w-4 h-4", isSyncingGroup && "animate-spin")} />
                          <span>{isSyncingGroup ? 'Sincronizando...' : 'Sincronizar Oficial FCF'}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setActiveTab('standings')}
                        className="px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-white font-bold text-xs rounded-xl flex items-center gap-1.5 border border-white/10 transition-all cursor-pointer"
                      >
                        <Table className="w-4 h-4 text-emerald-400" />
                        <span>Ver Clasificación App ({standings.length} equipos)</span>
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <div>
                  {/* Status Banner */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 mb-3 bg-zinc-900/60 border border-white/10 rounded-2xl text-xs">
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
                        <Shield className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-black text-white text-sm">Clasificación Oficial FCF</span>
                          <span className="px-2 py-0.5 rounded-full text-[9px] font-black bg-blue-500/20 text-blue-300 border border-blue-500/30 uppercase">
                            Oficial Federativo
                          </span>
                        </div>
                        <p className="text-[11px] text-zinc-400 flex items-center gap-1.5 mt-0.5">
                          <span>{competition.fcfStandings.length} equipos en la tabla</span>
                          {competition.lastFcfSync && (
                            <>
                              <span>•</span>
                              <span className="text-emerald-400 font-medium">
                                Sincronizado: {formatSyncTime(competition.lastFcfSync)}
                              </span>
                            </>
                          )}
                        </p>
                      </div>
                    </div>

                    {/* Sync button removed */}
                  </div>
                    <div className="w-full overflow-x-auto rounded-2xl border border-white/5 bg-zinc-900/40">
                    <table className="w-full text-left border-collapse min-w-[760px]">
                      <thead>
                        <tr className="bg-black/50 border-b border-white/10 text-[11px] uppercase tracking-wider text-zinc-400">
                          <th className="p-3 font-black text-center w-10">#</th>
                          <th className="p-3 font-black">Equipo</th>
                          <th className="p-3 font-black text-center text-emerald-400">PTS</th>
                          <th className="p-3 font-black text-center">PJ</th>
                          <th className="p-3 font-black text-center text-emerald-500/80">PG</th>
                          <th className="p-3 font-black text-center text-zinc-400">PE</th>
                          <th className="p-3 font-black text-center text-red-400/80">PP</th>
                          <th className="p-3 font-black text-center">GF</th>
                          <th className="p-3 font-black text-center">GC</th>
                          <th className="p-3 font-black text-center">DG</th>
                          <th className="p-3 font-black text-center">Forma</th>
                          <th className="p-3 font-black text-center">Fase</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/5 text-xs">
                        {competition.fcfStandings.map((row, idx) => {
                          const isMine = isOurClubTeam(row.teamName, row.teamCode);
                          const promoClass = getPromocionBadgeClass(row.promocion);
                          return (
                            <tr 
                              key={row.teamCode || idx} 
                              className={cn(
                                "transition-colors",
                                isMine 
                                  ? "bg-emerald-500/10 font-bold border-l-4 border-l-emerald-500 hover:bg-emerald-500/15" 
                                  : "hover:bg-white/5"
                              )}
                            >
                              <td className="p-3 text-center font-black">
                                <span className={cn(
                                  "inline-flex items-center justify-center w-6 h-6 rounded-lg text-xs font-black",
                                  idx === 0 ? "bg-amber-500/20 text-amber-300 border border-amber-500/40" :
                                  idx === 1 ? "bg-zinc-700/50 text-zinc-300 font-bold" :
                                  idx === 2 ? "bg-amber-800/30 text-amber-500 font-bold" :
                                  "text-zinc-500"
                                )}>
                                  {row.position || idx + 1}
                                </span>
                              </td>
                              <td className="p-3">
                                <div className="flex items-center gap-2.5">
                                  {row.escudo ? (
                                    <img
                                      src={row.escudo}
                                      alt={row.teamName}
                                      onError={(e) => { (e.currentTarget as HTMLElement).style.display = 'none'; }}
                                      className="w-8 h-8 md:w-9 md:h-9 object-contain shrink-0 drop-shadow-sm"
                                    />
                                  ) : (
                                    <div className={cn(
                                      "w-8 h-8 md:w-9 md:h-9 rounded-lg flex items-center justify-center text-[10px] font-black shrink-0",
                                      isMine ? "bg-emerald-500 text-black" : "bg-zinc-800 text-zinc-400"
                                    )}>
                                      {(row?.teamName || 'EQ').substring(0, 2).toUpperCase()}
                                    </div>
                                  )}
                                  <div className="flex items-center gap-2 flex-wrap min-w-0">
                                    <span className={cn("font-bold leading-snug break-words", isMine ? "text-emerald-300" : "text-white")}>
                                      {row.teamName}
                                    </span>
                                    {isMine && (
                                      <span className="px-1.5 py-0.5 rounded text-[9px] bg-emerald-500/20 text-emerald-400 font-black">
                                        MI CLUB
                                      </span>
                                    )}
                                    {row.sanction && row.sanction !== '0' && (
                                      <span className="px-1.5 py-0.5 rounded text-[9px] bg-red-500/20 text-red-400 font-bold" title={`Sanción: ${row.sanction}`}>
                                        {row.sanction} pto
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </td>
                              <td className="p-3 text-center font-black text-sm text-emerald-400">
                                {row.points}
                              </td>
                              <td className="p-3 text-center font-semibold text-zinc-300">{row.played}</td>
                              <td className="p-3 text-center font-bold text-emerald-400">{row.won}</td>
                              <td className="p-3 text-center font-bold text-zinc-400">{row.drawn}</td>
                              <td className="p-3 text-center font-bold text-red-400">{row.lost}</td>
                              <td className="p-3 text-center text-zinc-300">{row.goalsFor}</td>
                              <td className="p-3 text-center text-zinc-300">{row.goalsAgainst}</td>
                              <td className={cn(
                                "p-3 text-center font-bold",
                                row.goalDiff > 0 ? "text-emerald-400" : row.goalDiff < 0 ? "text-red-400" : "text-zinc-400"
                              )}>
                                {row.goalDiff > 0 ? `+${row.goalDiff}` : row.goalDiff}
                              </td>
                              <td className="p-3">
                                <div className="flex items-center justify-center gap-1">
                                  {(() => {
                                    const formList = parseFormList(row.form);
                                    if (formList.length === 0) {
                                      return <span className="text-[10px] text-zinc-600">—</span>;
                                    }
                                    return formList.map((res: string, i: number) => renderFcfFormResult(res, i));
                                  })()}
                                </div>
                              </td>
                              <td className="p-3 text-center">
                                {row.promocion && promoClass ? (
                                  <span className={cn("px-2 py-0.5 rounded-full text-[10px] font-bold border", promoClass)}>
                                    {row.promocion}
                                  </span>
                                ) : (
                                  <span className="text-[10px] text-zinc-600">—</span>
                                )}
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB: FCF GOLEADORES */}
          {activeTab === 'fcf_scorers' && (
            <div>
              {effectiveScorers.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-64 text-zinc-500 gap-3 bg-zinc-900/30 border border-white/5 rounded-3xl p-6 text-center">
                  <div className="w-14 h-14 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400">
                    <Flame className="w-7 h-7" />
                  </div>
                  <div className="max-w-md space-y-3">
                    <div>
                      <h3 className="text-base font-black text-white">Tabla de Goleadores aún no disponible</h3>
                      <p className="text-xs text-zinc-400 mt-1">
                        Aún no se han registrado goles en los partidos disputados ni se han descargado goleadores federativos.
                      </p>
                    </div>

                    {onSyncGroup && (
                      <div className="flex justify-center pt-1">
                        <button
                          type="button"
                          onClick={() => onSyncGroup(competition)}
                          disabled={isSyncingGroup}
                          className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-black font-black text-xs rounded-xl flex items-center gap-1.5 shadow-lg transition-all cursor-pointer disabled:opacity-50"
                        >
                          <RefreshCw className={cn("w-4 h-4", isSyncingGroup && "animate-spin")} />
                          <span>{isSyncingGroup ? 'Sincronizando...' : 'Sincronizar Goleadores con FCF'}</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div>
                  <div className="flex items-center justify-between p-3.5 mb-3 bg-zinc-900/60 border border-white/10 rounded-2xl text-xs">
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400 shrink-0">
                        <Flame className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-black text-white text-sm">Goleadores (Pichichi)</span>
                          <span className="px-2 py-0.5 rounded-full text-[9px] font-black bg-amber-500/20 text-amber-300 border border-amber-500/30 uppercase">
                            {competition?.fcfGoleadores && competition.fcfGoleadores.length > 0 ? 'Oficial FCF' : 'Partidos de Competición'}
                          </span>
                        </div>
                        <p className="text-[11px] text-zinc-400 mt-0.5">
                          {effectiveScorers.length} jugadores en la clasificación de goleadores
                        </p>
                      </div>
                    </div>
                  </div>
                  <div className="w-full overflow-x-auto rounded-2xl border border-white/5 bg-zinc-900/40">
                    <table className="w-full text-left border-collapse min-w-[620px]">
                      <thead>
                        <tr className="bg-black/50 border-b border-white/10 text-[11px] uppercase tracking-wider text-zinc-400">
                          <th className="p-3 font-black text-center w-12">#</th>
                          <th className="p-3 font-black text-center w-16">Dorsal</th>
                          <th className="p-3 font-black">Jugador</th>
                          <th className="p-3 font-black">Equipo</th>
                          <th className="p-3 font-black text-center text-amber-400">Goles</th>
                          <th className="p-3 font-black text-center text-zinc-400">Penaltis</th>
                          <th className="p-3 font-black text-center text-zinc-400">PJ</th>
                          <th className="p-3 font-black text-center text-zinc-400">Promedio</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/5 text-xs">
                        {effectiveScorers.map((g, idx) => {
                          const isMine = isOurClubTeam(g.teamName, g.teamCode);
                          const avg = g.played && g.played > 0 ? (g.goals / g.played).toFixed(2) : '—';
                          return (
                            <tr 
                              key={idx}
                              className={cn(
                                "transition-colors",
                                isMine ? "bg-amber-500/10 font-bold border-l-4 border-l-amber-500 hover:bg-amber-500/15" : "hover:bg-white/5"
                              )}
                            >
                              <td className="p-3 text-center font-black">
                                <span className={cn(
                                  "inline-flex items-center justify-center w-6 h-6 rounded-lg text-xs font-black",
                                  idx === 0 ? "bg-amber-500/30 text-amber-300 border border-amber-500/50" :
                                  idx === 1 ? "bg-zinc-700/50 text-zinc-300 border border-zinc-600/50" :
                                  idx === 2 ? "bg-amber-900/30 text-amber-500 border border-amber-700/50" :
                                  "text-zinc-500"
                                )}>
                                  {idx + 1}
                                </span>
                              </td>
                              <td className="p-3 text-center">
                                {g.dorsal ? (
                                  <span className="inline-flex items-center justify-center px-2 py-0.5 rounded-md bg-zinc-800 border border-zinc-700/80 text-amber-400 font-black font-mono text-xs shadow-xs">
                                    #{g.dorsal}
                                  </span>
                                ) : (
                                  <span className="text-zinc-600 font-mono text-xs">—</span>
                                )}
                              </td>
                              <td className="p-3 font-bold text-white">
                                <div className="flex items-center gap-2">
                                  <span>{g.name}</span>
                                  {isMine && (
                                    <span className="px-1.5 py-0.5 rounded text-[9px] bg-emerald-500/20 text-emerald-400 font-black">
                                      MI CLUB
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td className="p-3">
                                <div className="flex items-center gap-2">
                                  {g.escudo && (
                                    <img
                                      src={g.escudo}
                                      alt={g.teamName}
                                      onError={(e) => { (e.currentTarget as HTMLElement).style.display = 'none'; }}
                                      className="w-5 h-5 object-contain shrink-0 drop-shadow"
                                    />
                                  )}
                                  <span className={cn(isMine ? "text-amber-300 font-bold" : "text-zinc-300")}>
                                    {g.teamName}
                                  </span>
                                </div>
                              </td>
                              <td className="p-3 text-center">
                                <span className="px-2.5 py-1 rounded-lg bg-amber-500/20 border border-amber-500/40 text-amber-300 font-black text-sm">
                                  {g.goals}
                                </span>
                              </td>
                              <td className="p-3 text-center text-zinc-400 font-mono">
                                {g.penalties ?? 0}
                              </td>
                              <td className="p-3 text-center text-zinc-400 font-mono">
                                {g.played ?? '—'}
                              </td>
                              <td className="p-3 text-center text-zinc-400 font-mono">
                                {avg}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB: APP STANDINGS */}
          {activeTab === 'standings' && (
            <div>
              {standings.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-64 text-zinc-500 gap-3">
                  <AlertTriangle className="w-8 h-8 opacity-50" />
                  <p className="text-sm font-medium">No hay equipos ni partidos registrados en esta competición.</p>
                  {onOpenAddMatch && (
                    <button
                      onClick={onOpenAddMatch}
                      className="px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-black font-black text-xs rounded-xl transition-all"
                    >
                      Añadir el primer partido
                    </button>
                  )}
                </div>
              ) : (
                <div className="w-full overflow-x-auto rounded-2xl border border-white/5 bg-zinc-900/40">
                  <table className="w-full text-left border-collapse min-w-[720px]">
                    <thead>
                      <tr className="bg-black/50 border-b border-white/10 text-[11px] uppercase tracking-wider text-zinc-400">
                        <th className="p-3 font-black text-center w-10">#</th>
                        <th className="p-3 font-black">Equipo</th>
                        <th className="p-3 font-black text-center text-emerald-400">PTS</th>
                        <th className="p-3 font-black text-center">PJ</th>
                        <th className="p-3 font-black text-center text-emerald-500/80">PG</th>
                        <th className="p-3 font-black text-center text-zinc-400">PE</th>
                        <th className="p-3 font-black text-center text-red-400/80">PP</th>
                        <th className="p-3 font-black text-center">GF</th>
                        <th className="p-3 font-black text-center">GC</th>
                        <th className="p-3 font-black text-center">DG</th>
                        <th className="p-3 font-black text-center">Forma</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5 text-xs">
                      {standings.map((row, idx) => (
                        <tr 
                          key={row.team.id} 
                          className={cn(
                            "transition-colors",
                            row.isMyTeam 
                              ? "bg-emerald-500/10 font-bold border-l-4 border-l-emerald-500 hover:bg-emerald-500/15" 
                              : "hover:bg-white/5"
                          )}
                        >
                          <td className="p-3 text-center font-black">
                            <span className={cn(
                              "inline-flex items-center justify-center w-6 h-6 rounded-lg text-xs",
                              idx === 0 ? "bg-amber-500/20 text-amber-300 font-black border border-amber-500/40" :
                              idx === 1 ? "bg-zinc-700/50 text-zinc-300 font-bold" :
                              idx === 2 ? "bg-amber-800/30 text-amber-500 font-bold" :
                              "text-zinc-500"
                            )}>
                              {idx + 1}
                            </span>
                          </td>
                          <td className="p-3">
                            <div className="flex items-center gap-2.5">
                              {row.team.logoUrl ? (
                                <img src={row.team.logoUrl} alt={row.team.name} className="w-8 h-8 md:w-9 md:h-9 object-contain shrink-0 drop-shadow-sm" />
                              ) : (
                                <div className={cn(
                                  "w-8 h-8 md:w-9 md:h-9 rounded-lg flex items-center justify-center text-[10px] font-black shrink-0",
                                  row.isMyTeam ? "bg-emerald-500 text-black" : "bg-zinc-800 text-zinc-400"
                                )}>
                                  {(row?.team?.name || 'EQ').substring(0, 2).toUpperCase()}
                                </div>
                              )}
                              <div className="flex items-center gap-2">
                                <span className={cn("font-bold", row.isMyTeam ? "text-emerald-300" : "text-white")}>
                                  {row.team.name}
                                </span>
                                {row.isMyTeam && (
                                  <span className="px-1.5 py-0.5 rounded text-[9px] bg-emerald-500/20 text-emerald-400 font-black">
                                    MI EQUIPO
                                  </span>
                                )}
                              </div>
                            </div>
                          </td>
                          <td className="p-3 text-center font-black text-sm text-emerald-400">{row.points}</td>
                          <td className="p-3 text-center font-semibold text-zinc-300">{row.matchesPlayed}</td>
                          <td className="p-3 text-center font-bold text-emerald-400">{row.wins}</td>
                          <td className="p-3 text-center font-bold text-zinc-400">{row.draws}</td>
                          <td className="p-3 text-center font-bold text-red-400">{row.losses}</td>
                          <td className="p-3 text-center text-zinc-300">{row.goalsFor}</td>
                          <td className="p-3 text-center text-zinc-300">{row.goalsAgainst}</td>
                          <td className={cn(
                            "p-3 text-center font-bold",
                            row.goalDiff > 0 ? "text-emerald-400" : row.goalDiff < 0 ? "text-red-400" : "text-zinc-400"
                          )}>
                            {row.goalDiff > 0 ? `+${row.goalDiff}` : row.goalDiff}
                          </td>
                          <td className="p-3">
                            <div className="flex items-center justify-center gap-1">
                              {(!row.recentForm || !Array.isArray(row.recentForm) || row.recentForm.length === 0) ? (
                                <span className="text-[10px] text-zinc-600">—</span>
                              ) : (
                                row.recentForm.map((result, i) => (
                                  <span
                                    key={i}
                                    className={cn(
                                      "w-4 h-4 rounded-full flex items-center justify-center text-[9px] font-black",
                                      result === 'W' ? "bg-emerald-500 text-black" :
                                      result === 'D' ? "bg-amber-500 text-black" :
                                      "bg-red-500 text-white"
                                    )}
                                    title={result === 'W' ? 'Victoria' : result === 'D' ? 'Empate' : 'Derrota'}
                                  >
                                    {result}
                                  </span>
                                ))
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: PROBABILITIES & RIVALS */}
          {activeTab === 'probabilities' && (
            <div className="space-y-3">
              {probabilities.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-64 text-zinc-500 gap-3">
                  <AlertTriangle className="w-8 h-8 opacity-50" />
                  <p className="text-sm font-medium">No hay equipos rivales para calcular probabilidades.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {probabilities.map(prob => (
                    <div 
                      key={prob.team.id}
                      className="bg-zinc-900/70 border border-white/10 rounded-2xl p-4 space-y-3 hover:border-white/20 transition-all"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          {prob.team.logoUrl ? (
                            <img src={prob.team.logoUrl} alt={prob.team.name} className="w-10 h-10 object-contain shrink-0 drop-shadow-sm" />
                          ) : (
                            <div className="w-10 h-10 rounded-xl bg-zinc-800 flex items-center justify-center font-black text-zinc-400 text-xs shrink-0">
                              {prob.team.name.substring(0, 2).toUpperCase()}
                            </div>
                          )}
                          <div>
                            <h3 className="text-sm font-black text-white">{prob.team.name}</h3>
                            <p className="text-[10px] text-zinc-400">
                              Posición #{standings.findIndex(s => s.team.id === prob.team.id) + 1} • {prob.record.points} pts ({prob.record.wins}V - {prob.record.draws}E - {prob.record.losses}D)
                            </p>
                          </div>
                        </div>

                        <div className="text-right">
                          <div className={cn(
                            "text-xl font-black leading-none",
                            prob.winProb >= 60 ? "text-emerald-400" : prob.winProb >= 40 ? "text-amber-400" : "text-red-400"
                          )}>
                            {prob.winProb}%
                          </div>
                          <span className="text-[9px] uppercase font-bold text-zinc-500">Prob. Ganar</span>
                        </div>
                      </div>

                      {/* Visual Probability Bar */}
                      <div className="space-y-1">
                        <div className="w-full h-2.5 bg-black/60 rounded-full overflow-hidden flex border border-white/5">
                          <div 
                            className="h-full bg-emerald-500 transition-all duration-500" 
                            style={{ width: `${prob.winProb}%` }} 
                            title={`Victoria: ${prob.winProb}%`}
                          />
                          <div 
                            className="h-full bg-amber-500 transition-all duration-500" 
                            style={{ width: `${prob.drawProb}%` }} 
                            title={`Empate: ${prob.drawProb}%`}
                          />
                          <div 
                            className="h-full bg-red-500 transition-all duration-500" 
                            style={{ width: `${prob.lossProb}%` }} 
                            title={`Derrota: ${prob.lossProb}%`}
                          />
                        </div>
                        <div className="flex justify-between text-[10px] font-bold text-zinc-400">
                          <span className="text-emerald-400">Victoria {prob.winProb}%</span>
                          <span className="text-amber-400">Empate {prob.drawProb}%</span>
                          <span className="text-red-400">Derrota {prob.lossProb}%</span>
                        </div>
                      </div>

                      {/* Head to Head & Metrics */}
                      <div className="grid grid-cols-3 gap-2 pt-2 border-t border-white/5 text-center text-[11px]">
                        <div className="bg-zinc-950/60 p-1.5 rounded-xl border border-white/5">
                          <span className="text-[9px] text-zinc-500 uppercase font-bold block">Cara a Cara</span>
                          <span className="font-black text-zinc-200">
                            {prob.h2hMatches > 0 ? `${prob.h2hWins}V - ${prob.h2hDraws}E - ${prob.h2hLosses}D` : 'Sin jugar'}
                          </span>
                        </div>
                        <div className="bg-zinc-950/60 p-1.5 rounded-xl border border-white/5">
                          <span className="text-[9px] text-zinc-500 uppercase font-bold block">Goles Rival/P</span>
                          <span className="font-black text-emerald-400">{prob.goalsScoredAvg}</span>
                        </div>
                        <div className="bg-zinc-950/60 p-1.5 rounded-xl border border-white/5">
                          <span className="text-[9px] text-zinc-500 uppercase font-bold block">Goles Enc./P</span>
                          <span className="font-black text-red-400">{prob.goalsConcededAvg}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: FIXTURES / JORNADAS */}
          {activeTab === 'fixtures' && (
            <div className="space-y-4">
              <MatchStatusWindowsTabs
                tabs={fixtureStatusTabs}
                activeTab={effectiveFixtureStatusTab}
                onSelectTab={(tabId) => {
                  if (tabId !== 'summary') setFixtureStatusTab(tabId);
                }}
                rightSlot={
                  onOpenAddMatch ? (
                    <button
                      onClick={onOpenAddMatch}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 bg-emerald-500 hover:bg-emerald-400 text-black font-black text-xs rounded-xl shadow-md transition-all active:scale-95 shrink-0 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Añadir</span>
                    </button>
                  ) : undefined
                }
              />



              {matchesByJornada.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-64 text-zinc-500 gap-3 bg-zinc-900/40 rounded-2xl border border-white/5 p-6">
                  {fixtureStatusTab === 'pending' ? (
                    <>
                      <CheckCircle2 className="w-10 h-10 text-emerald-400/60" />
                      <p className="text-sm font-bold text-zinc-300">¡No hay partidos pendientes!</p>
                      <p className="text-xs text-zinc-500 text-center max-w-sm">
                        Todos los partidos de esta competición han sido disputados y cuentan con marcador final registrado.
                      </p>
                      <button
                        onClick={() => setFixtureStatusTab('played')}
                        className="px-4 py-2 bg-emerald-500/20 border border-emerald-500/30 hover:bg-emerald-500/30 text-emerald-300 font-bold text-xs rounded-xl transition-all"
                      >
                        Ver partidos disputados
                      </button>
                    </>
                  ) : fixtureStatusTab === 'played' ? (
                    <>
                      <Clock className="w-10 h-10 text-amber-400/60" />
                      <p className="text-sm font-bold text-zinc-300">No hay partidos disputados todavía</p>
                      <p className="text-xs text-zinc-500 text-center max-w-sm">
                        Registra los marcadores de las jornadas completadas para ver las actas y estadísticas.
                      </p>
                      <button
                        onClick={() => setFixtureStatusTab('pending')}
                        className="px-4 py-2 bg-amber-500/20 border border-amber-500/30 hover:bg-amber-500/30 text-amber-300 font-bold text-xs rounded-xl transition-all"
                      >
                        Ver partidos pendientes
                      </button>
                    </>
                  ) : (
                    <>
                      <Calendar className="w-8 h-8 opacity-50" />
                      <p className="text-sm font-medium">No hay partidos registrados en esta liga todavía.</p>
                      {onOpenAddMatch && (
                        <button
                          onClick={onOpenAddMatch}
                          className="px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-black font-black text-xs rounded-xl transition-all"
                        >
                          Añadir el primer partido
                        </button>
                      )}
                    </>
                  )}
                </div>
              ) : (
                matchesByJornada.map(([jornada, jMatches]) => (
                  <div key={jornada} className="bg-zinc-900/60 border border-white/10 rounded-2xl overflow-hidden">
                    <div className="p-3 bg-zinc-900 border-b border-white/5 flex items-center justify-between">
                      <span className="text-xs font-black text-emerald-400 uppercase tracking-wider">{jornada}</span>
                      <span className="text-[10px] font-bold text-zinc-500">{jMatches.length} partidos</span>
                    </div>

                    <div className="divide-y divide-white/5">
                      {jMatches.map((m, idx) => {
                        const isRest = Boolean(m.isRestDay || m.status === 'REST');
                        const isPostponed = Boolean(m.isPostponed || m.status === 'POSTPONED');
                        const teamA = teams?.find(t => t && t.id === m.teamAId) || { id: m.teamAId, name: (m as any).teamAName || (m as any).homeTeamName || 'Local', isRival: true, logoUrl: '' };
                        const teamB = teams?.find(t => t && t.id === m.teamBId) || { id: m.teamBId, name: (m as any).teamBName || (m as any).awayTeamName || 'Visitante', isRival: true, logoUrl: '' };
                        const isPlayed = !isRest && !isPostponed && (m.status === 'FINISHED' && m.scoreA !== undefined && m.scoreB !== undefined);
                        const uniqueKey = m.id ? `${m.id}-${idx}` : idx;

                        if (isRest) {
                          return (
                            <div key={uniqueKey} className="p-3.5 flex items-center justify-between gap-3 bg-amber-500/5 hover:bg-amber-500/10 transition-colors">
                              <div className="flex-1 flex items-center gap-2.5 min-w-0">
                                <div className="shrink-0">
                                  {teamA?.logoUrl ? (
                                    <img 
                                      src={teamA.logoUrl} 
                                      alt={teamA.name} 
                                      className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl object-contain bg-zinc-950 p-1 border border-amber-500/30 shadow-sm"
                                    />
                                  ) : (
                                    <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl border border-amber-500/30 bg-zinc-800 text-amber-400 flex items-center justify-center text-xs font-black shadow-sm">
                                      {teamA ? teamA.name.substring(0, 2).toUpperCase() : 'L'}
                                    </div>
                                  )}
                                </div>
                                <div className="flex flex-col min-w-0">
                                  <span className="text-xs sm:text-sm font-bold truncate text-white">
                                    {teamA?.name || 'Equipo'}
                                  </span>
                                  <span className="text-[9px] text-amber-400 uppercase font-black">Descansa esta jornada</span>
                                </div>
                              </div>

                              <div className="flex flex-col items-center gap-0.5 shrink-0 px-2">
                                <span className="px-3 py-1 rounded-xl text-xs font-black bg-amber-500/20 border border-amber-500/30 text-amber-300">
                                  DESCANSO
                                </span>
                              </div>

                              <div className="flex-1 flex items-center justify-end text-right">
                                <span className="text-xs text-zinc-500 italic">Jornada de descanso</span>
                              </div>
                            </div>
                          );
                        }

                        return (
                          <div key={uniqueKey} className="p-3.5 flex items-center justify-between gap-3 hover:bg-white/5 transition-colors">
                            {/* Team A (Left Band Shield Top + Name Below) */}
                            <div className="flex-1 flex flex-col items-center justify-start text-center min-w-0">
                              <div className="shrink-0 mb-1">
                                {teamA?.logoUrl ? (
                                  <img 
                                    src={teamA.logoUrl} 
                                    alt={teamA.name} 
                                    className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl object-contain bg-zinc-950 p-1 border border-white/10 shadow-sm"
                                  />
                                ) : (
                                  <div className={cn(
                                    "w-10 h-10 sm:w-12 sm:h-12 rounded-xl border border-white/10 flex items-center justify-center text-xs font-black shadow-sm",
                                    teamA?.id === myTeamId ? "bg-emerald-500/20 text-emerald-400 border-emerald-500/30" : "bg-zinc-800 text-zinc-300"
                                  )}>
                                    {teamA ? teamA.name.substring(0, 2).toUpperCase() : 'L'}
                                  </div>
                                )}
                              </div>
                              <span className={cn("text-xs sm:text-sm font-bold leading-tight text-center break-words max-w-full", teamA?.id === myTeamId ? "text-emerald-400 font-black" : "text-white")}>
                                {getTeamDisplayName(teamA) || teamA?.name || 'Equipo Local'}
                              </span>
                              <span className="text-[9px] text-zinc-500 uppercase font-bold mt-0.5">Local</span>
                            </div>

                            {/* Center (Date + Score / VS) */}
                            <div className="flex flex-col items-center gap-1 shrink-0 px-2">
                              <button
                                type="button"
                                onClick={() => onOpenScoreModal ? onOpenScoreModal(m) : onEditMatch?.(m)}
                                className={cn(
                                  "px-3.5 py-1 rounded-xl min-w-[76px] text-center transition-all cursor-pointer border shadow-sm",
                                  isPostponed
                                    ? "bg-amber-950/70 border-amber-500/50 hover:border-amber-400 hover:bg-amber-900/80"
                                    : isPlayed 
                                      ? "bg-zinc-950 border-emerald-500/40 hover:border-emerald-400 hover:bg-emerald-500/10" 
                                      : "bg-zinc-950 border-dashed border-amber-500/40 hover:border-amber-400 hover:bg-amber-500/10"
                                )}
                                title={isPostponed ? (m.postponedReason || "Partido aplazado") : (isPlayed ? "Editar marcador" : "Registrar marcador")}
                              >
                                {isPostponed ? (
                                  <span className="text-[10px] font-black text-amber-300 uppercase tracking-tight flex items-center gap-1 justify-center">
                                    <AlertTriangle className="w-3 h-3 text-amber-400" />
                                    <span>Aplazado</span>
                                  </span>
                                ) : isPlayed ? (
                                  <span className="text-sm sm:text-base font-black text-emerald-400 tracking-wider">
                                    {m.scoreA ?? 0} - {m.scoreB ?? 0}
                                  </span>
                                ) : (
                                  <span className="text-[10px] font-black text-amber-400 uppercase tracking-tight">Entrar Goles</span>
                                )}
                              </button>
                              <div className="flex items-center gap-1.5 text-[9px] text-zinc-400 font-mono flex-wrap justify-center mt-0.5">
                                {m.date && (
                                  <span className="flex items-center gap-1 text-zinc-400">
                                    <Calendar className="w-2.5 h-2.5 text-zinc-500 shrink-0" />
                                    <span>{formatMatchDate(m.date)}</span>
                                  </span>
                                )}
                                {m.time && (
                                  <span className="flex items-center gap-1 text-amber-300 font-bold">
                                    <Clock className="w-2.5 h-2.5 text-amber-400 shrink-0" />
                                    <span>{m.time}</span>
                                  </span>
                                )}
                              </div>
                              {(() => {
                                const fixVenue = resolveMatchVenue(m, teamA);
                                if (!fixVenue) return null;
                                return (
                                  <a
                                    href={getGoogleMapsUrl(fixVenue)}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    onClick={(e) => e.stopPropagation()}
                                    className="flex items-center gap-1 text-[9px] text-emerald-400/90 hover:underline max-w-[130px] sm:max-w-[170px] truncate"
                                    title={`Abrir en Google Maps: ${fixVenue}`}
                                  >
                                    <MapPin className="w-2.5 h-2.5 text-emerald-400 shrink-0" />
                                    <span className="truncate">{fixVenue}</span>
                                  </a>
                                );
                              })()}
                              {isPostponed && (
                                <span className="text-[8px] text-amber-400 font-extrabold uppercase tracking-tight">
                                  Por lluvia
                                </span>
                              )}
                              {isPlayed && (
                                <button
                                  type="button"
                                  onClick={() => setSelectedMatchForReport(m)}
                                  className="mt-1 px-2.5 py-0.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 font-bold text-[10px] flex items-center gap-1 border border-amber-500/30 transition-all cursor-pointer shadow-sm"
                                  title="Ver informe de acta oficial del partido"
                                >
                                  <FileText className="w-3 h-3" />
                                  <span>Acta FCF</span>
                                </button>
                              )}
                            </div>

                            {/* Team B (Right Band Shield Top + Name Below) */}
                            <div className="flex-1 flex flex-col items-center justify-start text-center min-w-0">
                              <div className="shrink-0 mb-1">
                                {teamB?.logoUrl ? (
                                  <img 
                                    src={teamB.logoUrl} 
                                    alt={teamB.name} 
                                    className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl object-contain bg-zinc-950 p-1 border border-white/10 shadow-sm"
                                  />
                                ) : (
                                  <div className={cn(
                                    "w-10 h-10 sm:w-12 sm:h-12 rounded-xl border border-white/10 flex items-center justify-center text-xs font-black shadow-sm",
                                    teamB?.id === myTeamId ? "bg-blue-500/20 text-blue-400 border-blue-500/30" : "bg-zinc-800 text-zinc-300"
                                  )}>
                                    {teamB ? teamB.name.substring(0, 2).toUpperCase() : 'V'}
                                  </div>
                                )}
                              </div>
                              <span className={cn("text-xs sm:text-sm font-bold leading-tight text-center break-words max-w-full", teamB?.id === myTeamId ? "text-blue-400 font-black" : "text-white")}>
                                {getTeamDisplayName(teamB) || teamB?.name || 'Equipo Visitante'}
                              </span>
                              <span className="text-[9px] text-zinc-500 uppercase font-bold mt-0.5">Visitante</span>
                            </div>

                            {/* Actions */}
                            <div className="flex items-center gap-1.5 shrink-0 pl-2 border-l border-white/5">
                              {onPlayLiveMatch && !isPlayed && (m.teamAId === myTeamId || m.teamBId === myTeamId || !teamA?.isRival || !teamB?.isRival) && (
                                <button
                                  type="button"
                                  onClick={() => onPlayLiveMatch(m)}
                                  className="px-2.5 py-1 text-[11px] font-black bg-emerald-500 hover:bg-emerald-400 text-black rounded-lg transition-all flex items-center gap-1 shadow-sm shadow-emerald-500/20 cursor-pointer active:scale-95 shrink-0"
                                  title="Disputar este partido en vivo con cronómetro, cambios y eventos"
                                >
                                  <Play className="w-3 h-3 fill-black" />
                                  <span>En vivo</span>
                                </button>
                              )}
                              {onOpenScoreModal && (
                                <button
                                  onClick={() => onOpenScoreModal(m)}
                                  className="px-2.5 py-1 text-[11px] font-black bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-400 border border-emerald-500/30 rounded-lg transition-all hidden sm:inline-flex"
                                  title="Registrar / editar marcador"
                                >
                                  {isPlayed ? 'Marcador' : '+ Resultado'}
                                </button>
                              )}
                              {onEditMatch && (
                                <button
                                  onClick={() => onEditMatch(m)}
                                  className="px-2.5 py-1 text-[11px] font-bold bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded-lg transition-all"
                                >
                                  Editar
                                </button>
                              )}
                              {onDeleteMatch && (
                                <button
                                  type="button"
                                  onClick={() => onDeleteMatch(m)}
                                  className="p-1.5 hover:bg-red-500/20 text-zinc-400 hover:text-red-400 border border-white/5 hover:border-red-500/30 rounded-lg transition-all"
                                  title="Eliminar partido de la competición"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-white/10 bg-zinc-900/80 flex items-center justify-between">
          <span className="text-xs text-zinc-500">
            {standings.length} equipos en la clasificación
          </span>
          <button
            onClick={onClose}
            className="px-5 py-2 bg-zinc-800 hover:bg-zinc-700 text-white rounded-xl font-bold text-xs transition-all"
          >
            Cerrar
          </button>
        </div>
      </div>

      <FcfMatchReportModal
        isOpen={Boolean(selectedMatchForReport)}
        onClose={() => setSelectedMatchForReport(null)}
        match={selectedMatchForReport}
        competition={competition}
        competitionName={competition?.name}
        teams={teams}
        players={players}
        onUpdateMatch={onUpdateMatch ? async (updated) => {
          await onUpdateMatch(updated);
          setSelectedMatchForReport(updated);
        } : undefined}
      />
    </div>
  );
};
