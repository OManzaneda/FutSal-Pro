/**
 * Utility functions for season calculation and default competition naming
 */

export const seasonYearToFcfTemporadaId = (seasonYear?: string): string => {
  const s = String(seasonYear || '').trim();
  if (s === '2026-2027' || s === '26/27' || s === '26-27' || s === '22' || s === '24' || s === '26') return '22';
  if (s === '2025-2026' || s === '25/26' || s === '25-26' || s === '21' || s === '23') return '21';
  if (s === '2024-2025' || s === '24/25' || s === '24-25' || s === '20') return '20';
  if (s === '2023-2024' || s === '23/24' || s === '23-24' || s === '19') return '19';
  if (s === '2022-2023' || s === '22/23' || s === '22-23' || s === '18') return '18';
  return '22';
};

export const resolveSeasonYearFromId = (seasonOrTid?: string): string => {
  const s = String(seasonOrTid || '').trim();
  if (!s || s === '2026-2027' || s === '26/27' || s === '26-27' || s === '22' || s === '24' || s === '26') return '2026-2027';
  if (s === '2025-2026' || s === '25/26' || s === '25-26' || s === '21' || s === '23') return '2025-2026';
  if (s === '2024-2025' || s === '24/25' || s === '24-25' || s === '20') return '2024-2025';
  if (s === '2023-2024' || s === '23/24' || s === '23-24' || s === '19') return '2023-2024';
  if (s === '2022-2023' || s === '22/23' || s === '22-23' || s === '18') return '2022-2023';

  // Match full 4-digit season ranges anywhere (e.g. "Temporada 2025-2026", "2026-2027 (Actual)", "team_123_2025_2026")
  const fullRangeMatch = s.match(/(20\d{2})\s*[-/_\\]\s*(20\d{2})/);
  if (fullRangeMatch) {
    return `${fullRangeMatch[1]}-${fullRangeMatch[2]}`;
  }

  // Match mixed 4-digit/2-digit ranges (e.g. "2025/26", "2025-26")
  const mixedRangeMatch = s.match(/(20\d{2})\s*[-/_\\]\s*(\d{2})(?!\d)/);
  if (mixedRangeMatch) {
    return `${mixedRangeMatch[1]}-20${mixedRangeMatch[2]}`;
  }

  // Match 2-digit ranges anywhere (e.g. "Temp. 25/26", "25_26")
  const shortRangeMatch = s.match(/(?:^|[^\d])(\d{2})\s*[-/_\\]\s*(\d{2})(?:[^\d]|$)/);
  if (shortRangeMatch) {
    return `20${shortRangeMatch[1]}-20${shortRangeMatch[2]}`;
  }

  return '2026-2027';
};

export const formatSeasonShort = (seasonYear?: string): string => {
  const s = String(seasonYear || '').trim();
  if (!s || s === 'ALL') return 'Todas';
  const match = s.match(/(\d{2,4})\s*[-/]\s*(\d{2,4})/);
  if (match) {
    return `${match[1].slice(-2)}/${match[2].slice(-2)}`;
  }
  return s;
};

export const getDefaultSeasonString = (date = new Date()): string => {
  const fullYear = date.getFullYear();
  const month = date.getMonth(); // 0 = Jan ... 6 = Jul, 7 = Aug, 8 = Sep
  // In sports/futsal leagues, the season starts in late summer / autumn (July/August/September)
  // and finishes in spring/early summer of the next year.
  // For example:
  // - In September 2026: startYear = 2026, endYear = 2027 => "26/27"
  // - In March 2027: startYear = 2026, endYear = 2027 => "26/27"
  const startYear = month >= 6 ? fullYear : fullYear - 1;
  const endYear = startYear + 1;
  const startStr = String(startYear).slice(-2);
  const endStr = String(endYear).slice(-2);
  return `${startStr}/${endStr}`;
};

export const getDefaultCompetitionName = (leagueWord = 'Liga', date = new Date()): string => {
  return `${leagueWord} ${getDefaultSeasonString(date)}`;
};

export const getCompetitionSeason = (comp: any, teams: any[] = [], matches: any[] = []): string => {
  if (!comp) return '2026-2027';

  // 1. Authoritative FCF temporadaId mapping (22 = 2026-2027, 21 = 2025-2026):
  const tid = String(comp.temporadaId || comp.fcfSeasonId || '').trim();
  if (tid === '22' || tid === '24' || tid === '26') return '2026-2027';
  if (tid === '21' || tid === '23') return '2025-2026';
  if (tid === '20') return '2024-2025';
  if (tid === '19') return '2023-2024';
  if (tid === '18') return '2022-2023';
  if (comp.season && typeof comp.season === 'string' && comp.season.trim()) {
    return resolveSeasonYearFromId(comp.season);
  }

  // 2. Check matches date if available (ground truth for scheduled year)
  if (Array.isArray(matches) && matches.length > 0) {
    const compMatches = matches.filter(m => m && (m.competitionId === comp.id || (m as any).competicioId === comp.id) && m.date);
    if (compMatches.length > 0) {
      const timestamps = compMatches
        .map(m => new Date(m.date).getTime())
        .filter(t => !isNaN(t) && t > 0);
      if (timestamps.length > 0) {
        const earliest = new Date(Math.min(...timestamps));
        const year = earliest.getFullYear();
        const month = earliest.getMonth(); // 0 = Jan, 6 = Jul, 7 = Aug
        const startYear = month >= 6 ? year : year - 1;
        return `${startYear}-${startYear + 1}`;
      }
    }
  }

  // 3. Check explicit season string
  const rawSeason = comp.season || comp.seasonYear || comp.temporada;
  if (rawSeason && typeof rawSeason === 'string' && rawSeason.trim()) {
    return resolveSeasonYearFromId(rawSeason);
  }

  if (tid.includes('-') || tid.includes('/')) {
    return resolveSeasonYearFromId(tid);
  }

  // Check assigned team season
  if (comp.teamId && Array.isArray(teams)) {
    const compTeam = teams.find(t => t.id === comp.teamId);
    if (compTeam && compTeam.season && String(compTeam.season).trim()) {
      return resolveSeasonYearFromId(compTeam.season);
    }
  }

  // Search in competition name or division (e.g. "2025-2026" or "25/26" or "2026-2027")
  const fullText = `${comp.name || ''} ${comp.division || ''}`;
  if (fullText) {
    const yearMatch = fullText.match(/(20\d{2}\s*[-/\\]\s*20\d{2}|\b20\d{2}\s*[-/\\]\s*\d{2}\b|\b\d{2}\s*[-/\\]\s*\d{2}\b)/);
    if (yearMatch) {
      return resolveSeasonYearFromId(yearMatch[1]);
    }
  }

  return '2026-2027';
};
