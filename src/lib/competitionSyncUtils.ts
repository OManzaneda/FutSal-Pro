import { Match } from '../types';

export interface ExactDuplicateMatchCandidate {
  keep: Match;
  duplicate: Match;
  reason: string;
}

export const isValidCodActa = (val: any): boolean => {
  if (val === undefined || val === null) return false;
  const s = String(val).trim();
  if (!s || s === '0' || s === 'null' || s === 'undefined' || s === 'false' || s === 'NaN') return false;
  // Official FCF acta codes are numeric strings with at least 4 digits
  return /^\d{4,12}$/.test(s);
};

export const isSyntheticCodActa = (val: any): boolean => {
  if (val === undefined || val === null) return false;
  const s = String(val).trim();
  // Synthetic fallback generator builds 9+ digit codes starting with '49' + 4-digit group suffix + round + idx
  return /^49\d{7,}$/.test(s);
};

export const extractFcfGrupIdFromComp = (comp?: { fcfGrupId?: string; fcfUrl?: string } | null): string => {
  if (!comp) return '';
  const direct = String(comp.fcfGrupId || '').trim();
  if (/^\d{5,12}$/.test(direct)) return direct;
  const url = String(comp.fcfUrl || '').trim();
  if (url) {
    const m = url.match(/grupId=(\d{5,12})/i) ||
              url.match(/\/grup-(\d{5,12})/i) ||
              url.match(/codgrupo=(\d{5,12})/i) ||
              url.match(/grup-(\d{5,12})/i) ||
              url.match(/grupo-(\d{5,12})/i) ||
              url.match(/\b(\d{5,12})\b/);
    if (m?.[1]) return m[1];
  }
  return direct;
};

export const extractSafeJornadaNum = (jornadaVal: any, titleStr?: string): number | null => {
  if (jornadaVal !== undefined && jornadaVal !== null && String(jornadaVal).trim() !== '') {
    const n = Number(jornadaVal);
    if (Number.isFinite(n) && n > 0 && n <= 99) return Math.trunc(n);
  }
  if (titleStr) {
    const s = String(titleStr).trim();
    const explicit = s.match(/\b(?:jornada|jor\.?|j\.?)\s*[:#-]?\s*(\d{1,2})\b/i) || s.match(/^(\d{1,2})$/);
    if (explicit && explicit[1]) {
      const n = Number(explicit[1]);
      if (Number.isFinite(n) && n > 0 && n <= 99) return Math.trunc(n);
    }
  }
  return null;
};

const normalizeTeamKey = (s?: string): string => {
  if (!s) return '';
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/^(escola\s+(de\s+)?futbol\s+sala|efs|cfs|ce|cf|fs|ae|cd|cp|atletic|club|ue)\s+/i, '')
    .replace(/,\s*(club|ce|cf|fs|ae|cd|cp|cfs|efs|ue)$/i, '')
    .replace(/['"]([a-z])['"]/gi, '$1')
    .replace(/[^a-z0-9]/g, '');
};

export const pickBestMatchCopy = (group: Match[]): Match[] => {
  return [...group].sort((a, b) => {
    const aHasScores = (a.scoreA !== undefined && a.scoreA !== null && a.scoreB !== undefined && a.scoreB !== null) || a.status === 'FINISHED';
    const bHasScores = (b.scoreA !== undefined && b.scoreA !== null && b.scoreB !== undefined && b.scoreB !== null) || b.status === 'FINISHED';
    if (aHasScores && !bHasScores) return -1;
    if (!aHasScores && bHasScores) return 1;

    const aEvents = (a.events?.length || 0) + (a.lineupA?.length || 0);
    const bEvents = (b.events?.length || 0) + (b.lineupB?.length || 0);
    if (aEvents !== bEvents) return bEvents - aEvents;

    const aHasActa = isValidCodActa((a as any).codActa);
    const bHasActa = isValidCodActa((b as any).codActa);
    if (aHasActa && !bHasActa) return -1;
    if (!aHasActa && bHasActa) return 1;

    return (a.date || '').localeCompare(b.date || '');
  });
};

export const buildExactDuplicateKey = (m: Match, scopeByCompetition: boolean): string => {
  const scopePrefix = scopeByCompetition ? `${m.competitionId || 'nocomp'}__` : '';
  const safeCodActa = isValidCodActa((m as any).codActa) ? String((m as any).codActa).trim() : '';
  if (safeCodActa) {
    return `acta_${scopePrefix}${safeCodActa}`;
  }

  const jNum = extractSafeJornadaNum((m as any).jornada, m.eventTitle);
  const isRestM = Boolean(m.isRestDay || m.status === 'REST');
  const teamAKey = m.teamAId || normalizeTeamKey(m.teamAName);
  const teamBKey = m.teamBId || normalizeTeamKey(m.teamBName);

  // Preserve home vs away order (never sort) so ida/vuelta legs never collide
  const orderedPair = isRestM
    ? (teamAKey ? `REST_${teamAKey}` : '')
    : (teamAKey && teamBKey ? `${teamAKey}__VS__${teamBKey}` : '');

  if (jNum && orderedPair) {
    return `j_${scopePrefix}${jNum}__${orderedPair}`;
  }
  // Require eventType + non-empty time/date so distinct matches (e.g. postponed/friendly/double-header) never collide
  if (m.date && orderedPair && !isRestM && (m.time || '').trim()) {
    return `d_${scopePrefix}${m.eventType || 'MATCH'}__${m.date}__${String(m.time).trim()}__${orderedPair}`;
  }
  return `id_${m.id}`;
};

export const partitionExactDuplicateMatches = (
  matchesList: Match[],
  options?: { scopeByCompetition?: boolean }
): {
  bestMatches: Match[];
  exactDuplicateCandidates: ExactDuplicateMatchCandidate[];
} => {
  const scopeByCompetition = options?.scopeByCompetition ?? false;
  const fixtureGroups = new Map<string, Match[]>();

  for (const m of matchesList) {
    if (!m || !m.id) continue;
    const groupKey = buildExactDuplicateKey(m, scopeByCompetition);
    if (!fixtureGroups.has(groupKey)) {
      fixtureGroups.set(groupKey, []);
    }
    fixtureGroups.get(groupKey)!.push(m);
  }

  const bestMatches: Match[] = [];
  const exactDuplicateCandidates: ExactDuplicateMatchCandidate[] = [];

  for (const [groupKey, group] of fixtureGroups.entries()) {
    if (group.length === 1) {
      bestMatches.push(group[0]);
      continue;
    }

    // Never collapse distinct matches that carry different valid official codActa IDs
    const distinctValidActas = new Set(
      group.map(m => isValidCodActa((m as any).codActa) ? String((m as any).codActa).trim() : '').filter(Boolean)
    );
    if (distinctValidActas.size > 1) {
      bestMatches.push(...group);
      continue;
    }

    const sorted = pickBestMatchCopy(group);
    const bestMatch = sorted[0];
    bestMatches.push(bestMatch);

    const reason = groupKey.startsWith('acta_')
      ? 'Mismo código de acta oficial'
      : (groupKey.startsWith('j_')
          ? 'Misma jornada y mismo cruce local/visitante'
          : 'Misma fecha, hora y cruce local/visitante');

    for (let i = 1; i < sorted.length; i++) {
      exactDuplicateCandidates.push({
        keep: bestMatch,
        duplicate: sorted[i],
        reason
      });
    }
  }

  return { bestMatches, exactDuplicateCandidates };
};

export const isFeedMatchFinished = (fm: any): boolean => {
  if (!fm || fm.isRestDay || fm.isPostponed || fm.status === 'POSTPONED' || fm.status === 'APLAZADO' || fm.status === 'REST') {
    return false;
  }
  const hasScore = fm.homeScore !== undefined && fm.homeScore !== null && String(fm.homeScore).trim() !== '' && !isNaN(Number(fm.homeScore)) &&
                   fm.awayScore !== undefined && fm.awayScore !== null && String(fm.awayScore).trim() !== '' && !isNaN(Number(fm.awayScore));
  return Boolean(hasScore || fm.status === 'FINISHED' || fm.isClosed);
};

export const computeExpectedFinishedFromStandings = (standings: any[]): number => {
  if (!Array.isArray(standings) || standings.length === 0) return 0;
  const totalPlayed = standings.reduce((acc: number, row: any) => {
    const pj = Number(row?.pj ?? row?.PJ ?? row?.played ?? row?.jugados ?? 0);
    return acc + (Number.isFinite(pj) && pj > 0 ? pj : 0);
  }, 0);
  return Math.floor(totalPlayed / 2);
};

export const mergeFcfMatchFeeds = (primaryList: any[], secondaryList: any[]): any[] => {
  const mergedItems: any[] = [];
  const actaToIdx = new Map<string, number>();
  const fixtureToIdx = new Map<string, number>();

  const scoreRichness = (fm: any): number => {
    let s = 0;
    const realActa = (isValidCodActa(fm?.codActa) && !isSyntheticCodActa(fm?.codActa)) ||
                     (isValidCodActa(fm?.id) && !isSyntheticCodActa(fm?.id));
    if (fm?.isSyntheticFallback || fm?._isSyntheticFallback || isSyntheticCodActa(fm?.codActa)) s -= 1000;
    if (isFeedMatchFinished(fm)) s += 100;
    if (realActa) s += 20;
    if (Array.isArray(fm?.goals) && fm.goals.length > 0) s += 5;
    if (Array.isArray(fm?.lineupA) && fm.lineupA.length > 0) s += 5;
    if (fm?.referee) s += 2;
    if (fm?.date) s += 1;
    return s;
  };

  const getRealActa = (fm: any): string => {
    if (isValidCodActa(fm?.codActa) && !isSyntheticCodActa(fm?.codActa)) return String(fm.codActa).trim();
    if (isValidCodActa(fm?.id) && !isSyntheticCodActa(fm?.id)) return String(fm.id).trim();
    return '';
  };

  const getFixtureKey = (fm: any): string => {
    const jNum = extractSafeJornadaNum(fm?.jornada, fm?.jornadaTitle) || '';
    const isRest = Boolean(fm?.isRestDay || fm?.status === 'REST');
    const hKey = normalizeTeamKey(fm?.homeTeamName);
    const aKey = isRest ? 'REST' : normalizeTeamKey(fm?.awayTeamName);
    if (jNum && hKey && aKey) return `j:${jNum}:${hKey}:${aKey}`;
    if (fm?.date && hKey && aKey) return `d:${fm.date}:${hKey}:${aKey}`;
    return '';
  };

  const addItem = (fm: any) => {
    if (!fm) return;
    const acta = getRealActa(fm);
    const fixKey = getFixtureKey(fm);
    let existingIdx = acta ? actaToIdx.get(acta) : undefined;
    if (existingIdx === undefined && fixKey) {
      const candidateIdx = fixtureToIdx.get(fixKey);
      if (candidateIdx !== undefined) {
        const candidateActa = getRealActa(mergedItems[candidateIdx]);
        // Only merge by fixture key if neither carries a conflicting real codActa
        if (!acta || !candidateActa || acta === candidateActa) {
          existingIdx = candidateIdx;
        }
      }
    }

    if (existingIdx === undefined) {
      const idx = mergedItems.length;
      mergedItems.push(fm);
      if (acta) actaToIdx.set(acta, idx);
      if (fixKey) fixtureToIdx.set(fixKey, idx);
    } else {
      const prev = mergedItems[existingIdx];
      const merged = scoreRichness(fm) >= scoreRichness(prev) ? { ...prev, ...fm } : { ...fm, ...prev };
      mergedItems[existingIdx] = merged;
      const mergedActa = getRealActa(merged);
      if (mergedActa) actaToIdx.set(mergedActa, existingIdx);
      if (fixKey) fixtureToIdx.set(fixKey, existingIdx);
    }
  };

  (Array.isArray(primaryList) ? primaryList : []).forEach(addItem);
  (Array.isArray(secondaryList) ? secondaryList : []).forEach(addItem);
  return mergedItems.map(sanitizeFutureUnplayedMatch);
};

export const isFutureMatchDate = (dateStr?: string): boolean => {
  if (!dateStr) return false;
  let d: Date | null = null;
  const s = String(dateStr).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    d = new Date(`${s}T00:00:00`);
  } else if (/^\d{2}\/\d{2}\/\d{4}$/.test(s)) {
    const parts = s.split('/');
    d = new Date(`${parts[2]}-${parts[1]}-${parts[0]}T00:00:00`);
  } else {
    d = new Date(s);
    if (!isNaN(d.getTime())) {
      d.setHours(0, 0, 0, 0);
    }
  }
  if (!d || isNaN(d.getTime())) return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return d.getTime() > today.getTime();
};

export const sanitizeFutureUnplayedMatch = <T extends Record<string, any>>(match: T): T => {
  if (!match) return match;
  if (match.manualEdit || match.userModified || match.hasLiveStatsRecorded) {
    return match;
  }
  const hasRealActa = (val: unknown): boolean => {
    const s = String(val || '').trim();
    return isValidCodActa(s) && !s.toLowerCase().startsWith('synthetic');
  };
  const hasValidActa = hasRealActa(match.codActa) || hasRealActa(match.fcfActa);
  if (hasValidActa) {
    return match;
  }
  const isFinished = match.status === 'FINISHED' || (match.scoreA !== undefined && match.scoreB !== undefined);
  const isZeroZeroDefault = (match.scoreA === 0 && match.scoreB === 0) || (match.homeScore === 0 && match.awayScore === 0);
  const hasEventsOrGoals = (Array.isArray(match.events) && match.events.length > 0) || (Array.isArray(match.goals) && match.goals.length > 0);

  if (isFutureMatchDate(match.date) && (isFinished || isZeroZeroDefault) && !hasEventsOrGoals) {
    const sanitized: Record<string, any> = {
      ...match,
      status: 'SCHEDULED',
      scoreA: undefined,
      scoreB: undefined,
      fcfMatchStatus: 'PENDENT',
    };
    if ('homeScore' in match) sanitized.homeScore = undefined;
    if ('awayScore' in match) sanitized.awayScore = undefined;
    return sanitized as T;
  }
  return match;
};
