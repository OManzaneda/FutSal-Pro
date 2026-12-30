import React from 'react';
import {
  CategoryFilterOption,
  ClubProfile,
  Competition,
  Match,
  Player,
  Team,
  doesCompetitionMatchCategoryFilter,
  doesTeamMatchCategory,
  extractCompetitionCategory,
  getCleanBaseName,
  getNormalizedClubKey,
  toCanonicalTeamCategory,
} from '../types';
import { STANDARD_FORMATIONS } from '../components/TacticsEditor';
import { arePlayersMatchingByNameAndSurname, isRestTeamName } from './teamDeduplication';
import { doesTeamMatchClubProfileOrOwnTeams, resolveTeamSeason } from './loanRules';
import { ToastType } from '../components/Toast';

export type ReportConfigState = {
  type: 'teams' | 'stats' | 'dashboard' | 'MATCH' | 'team' | 'competition_jornada';
  matchId?: string;
  teamId?: string;
  compId?: string;
} | null;

export interface RivalCategoriesParams {
  teams: Team[];
  players: Player[];
  competitions: Competition[];
  match: Match | null;
  history: Match[];
  clubProfile?: ClubProfile | null;
  categoryFilterOptions: CategoryFilterOption[];
  addCategoryModalTeam: Team | null;
  modalIsCustomCategory: boolean;
  modalCustomCategoryInput: string;
  modalSelectedCategory: string;
  modalSelectedLetter: string;
  modalSelectedSeason: string;
  setTeams: React.Dispatch<React.SetStateAction<Team[]>>;
  setSelectedRivalGroupCategory: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  setAddCategoryModalTeam: React.Dispatch<React.SetStateAction<Team | null>>;
  setModalCustomCategoryInput: React.Dispatch<React.SetStateAction<string>>;
  setModalSelectedLetter: React.Dispatch<React.SetStateAction<string>>;
  setToast: React.Dispatch<React.SetStateAction<{ message: string; type: ToastType } | null>>;
  saveData: (collectionName: string, id: string, data: any) => Promise<void>;
  saveAllData?: (collectionName: string, dataArray: any[]) => Promise<void>;
  deleteTeamsBatch: (teamIds: string[], options?: { notify?: boolean }) => Promise<{ deletedTeams: number; deletedPlayers: number }>;
  t: (key: any) => string;
}

export async function executeSyncRivalCategoriesWithMyTeams(
  params: RivalCategoriesParams,
  notify: boolean = false
) {
  const {
    teams,
    players,
    match,
    history,
    competitions,
    clubProfile,
    categoryFilterOptions,
    deleteTeamsBatch,
    saveData,
    saveAllData,
    setTeams,
    setToast,
    t,
  } = params;

  const rivalTeams = teams.filter(t => t.isRival);
  if (rivalTeams.length === 0) {
    if (notify) setToast({ message: 'No hay equipos rivales para sincronizar', type: 'info' });
    return;
  }

  const allMatchesList = match ? [match, ...history] : history;
  const baseOwnClubTeams = teams.filter(t => !t.isRival);
  const sampleOwnTeam = baseOwnClubTeams[0];

  const isTeamRestPlaceholder = (tm?: Team | null): boolean =>
    Boolean(tm && (isRestTeamName(tm.name) || isRestTeamName(tm.alias) || isRestTeamName((tm as any).clubName)));

  const extractTeamLetter = (tm: Team): string => {
    const raw = (tm.letter || '').trim().toUpperCase();
    if (raw) return raw;
    const matchLetter = (tm.name || '').trim().match(/\b([A-F])\b\s*$/i);
    return matchLetter ? matchLetter[1].toUpperCase() : '';
  };

  const findEquivalentOwnTeam = (rival: Team, ownList: Team[]): Team | undefined => {
    const rivalCat = toCanonicalTeamCategory(rival.category || '');
    const rivalLetter = extractTeamLetter(rival);
    const rivalSeason = resolveTeamSeason(rival, competitions, allMatchesList);

    const catCandidates = ownList.filter((t) => {
      if (t.isRival || t.id === rival.id) return false;
      const ownCat = toCanonicalTeamCategory(t.category || '');
      if (rivalCat && ownCat) return ownCat.toLowerCase() === rivalCat.toLowerCase();
      return getCleanBaseName(t.name).toLowerCase() === getCleanBaseName(rival.name).toLowerCase();
    });
    if (catCandidates.length === 0) return undefined;

    const letterFiltered = catCandidates.filter((t) => {
      const ownLetter = extractTeamLetter(t);
      if (rivalLetter && ownLetter) return rivalLetter === ownLetter;
      if (rivalLetter && !ownLetter) return false;
      return !ownLetter || ownLetter === rivalLetter;
    });
    const pool = letterFiltered.length > 0 ? letterFiltered : (rivalLetter ? [] : catCandidates);
    if (pool.length === 0) return undefined;

    if (rivalSeason) {
      const exactSeason = pool.find((t) => resolveTeamSeason(t, competitions, allMatchesList) === rivalSeason);
      if (exactSeason) return exactSeason;
    }
    return pool.find((t) => extractTeamLetter(t) === rivalLetter) || pool[0];
  };

  // 1. Clean rivals:
  //    a) Rest-day placeholder teams ("Descansa", "Descanso", "BYE", etc.)
  //    b) Teams belonging to the user's own club misclassified as rivals
  //    c) Rival teams with NO category established OR NOT linked to any competition
  let deletedRestCount = 0;
  let deletedMyClubCount = 0;
  let convertedMyClubCount = 0;
  let deletedNoCategoryCount = 0;
  let deletedNoCompCount = 0;

  const restRivalIds = new Set<string>();
  const reassignedRivalToMyTeamMap = new Map<string, string>();
  const convertedMyClubTeams: Team[] = [];
  const rivalIdsToDelete: string[] = [];
  const remainingRivalTeams: Team[] = [];
  const workingOwnClubTeams: Team[] = [...baseOwnClubTeams];

  for (const rival of rivalTeams) {
    if (isTeamRestPlaceholder(rival)) {
      restRivalIds.add(rival.id);
      rivalIdsToDelete.push(rival.id);
      deletedRestCount++;
      continue;
    }

    if (doesTeamMatchClubProfileOrOwnTeams(rival, workingOwnClubTeams, clubProfile)) {
      const equivalentOwn = findEquivalentOwnTeam(rival, workingOwnClubTeams);
      if (equivalentOwn) {
        reassignedRivalToMyTeamMap.set(rival.id, equivalentOwn.id);
        rivalIdsToDelete.push(rival.id);
        deletedMyClubCount++;
      } else {
        const converted: Team = {
          ...rival,
          isRival: false,
          primaryColor:
            rival.primaryColor && rival.primaryColor !== '#ef4444'
              ? rival.primaryColor
              : (sampleOwnTeam?.primaryColor || '#10b981'),
          secondaryColor:
            rival.secondaryColor && rival.secondaryColor !== '#991b1b'
              ? rival.secondaryColor
              : (sampleOwnTeam?.secondaryColor || '#064e3b'),
        };
        convertedMyClubTeams.push(converted);
        workingOwnClubTeams.push(converted);
        convertedMyClubCount++;
      }
      continue;
    }

    if (!rival.category || !rival.category.trim()) {
      rivalIdsToDelete.push(rival.id);
      deletedNoCategoryCount++;
      continue;
    }

    const cleanBaseLower = getCleanBaseName(rival.name).toLowerCase();

    const isLinkedToAnyComp = competitions.some(comp => {
      if (!comp) return false;

      if (comp.teamId === rival.id) return true;
      if (comp.participatingTeamIds && Array.isArray(comp.participatingTeamIds)) {
        if (comp.participatingTeamIds.includes(rival.id)) return true;
      }

      const compMatches = allMatchesList.filter(m => m && m.competitionId === comp.id);
      const hasDirectMatch = compMatches.some(m => m.teamAId === rival.id || m.teamBId === rival.id);
      if (hasDirectMatch) return true;

      const compCat = extractCompetitionCategory(comp, teams);
      const isCatMatch = rival.category && compCat && compCat.trim()
        ? doesTeamMatchCategory({ category: compCat }, rival.category)
        : (rival.category ? doesCompetitionMatchCategoryFilter(comp, rival.category, categoryFilterOptions, teams, allMatchesList) : false);

      if (isCatMatch) {
        if (comp.participatingTeamIds && Array.isArray(comp.participatingTeamIds) && comp.participatingTeamIds.length > 0) {
          if (!comp.participatingTeamIds.includes(rival.id)) {
            return false;
          }
        }

        if (comp.participatingTeamIds && Array.isArray(comp.participatingTeamIds)) {
          if (comp.participatingTeamIds.some(id => {
            if (restRivalIds.has(id)) return false;
            const tObj = teams.find(t => t.id === id);
            return tObj && !isTeamRestPlaceholder(tObj) && getCleanBaseName(tObj.name).toLowerCase() === cleanBaseLower;
          })) return true;
        }

        const hasNameMatch = compMatches.some(m => {
          const teamAObj = m.teamAId && !restRivalIds.has(m.teamAId) ? teams.find(t => t.id === m.teamAId) : null;
          const teamBObj = m.teamBId && !restRivalIds.has(m.teamBId) ? teams.find(t => t.id === m.teamBId) : null;
          if (teamAObj && !isTeamRestPlaceholder(teamAObj) && getCleanBaseName(teamAObj.name).toLowerCase() === cleanBaseLower) return true;
          if (teamBObj && !isTeamRestPlaceholder(teamBObj) && getCleanBaseName(teamBObj.name).toLowerCase() === cleanBaseLower) return true;
          return false;
        });

        if (hasNameMatch) return true;
      }

      return false;
    });

    if (!isLinkedToAnyComp) {
      rivalIdsToDelete.push(rival.id);
      deletedNoCompCount++;
    } else {
      remainingRivalTeams.push(rival);
    }
  }

  // Prepare reference cleanups & migrations for deleted rest-day and duplicate own-club rivals
  const playersToMigrate: Player[] = [];
  if (reassignedRivalToMyTeamMap.size > 0) {
    for (const [dupRivalId, targetOwnId] of reassignedRivalToMyTeamMap.entries()) {
      const existingInTarget = players.filter(p => p.teamId === targetOwnId);
      const playersOnDup = players.filter(p => p.teamId === dupRivalId);
      for (const dp of playersOnDup) {
        const dpFcf = (dp.idFcf || '').trim();
        const hasRealDpFcf = Boolean(dpFcf && !dpFcf.startsWith('FCF-'));
        const alreadyPresent = existingInTarget.some(ep => {
          const epFcf = (ep.idFcf || '').trim();
          const sameFcf = hasRealDpFcf && Boolean(epFcf && !epFcf.startsWith('FCF-') && epFcf === dpFcf);
          return sameFcf || arePlayersMatchingByNameAndSurname(dp, ep);
        });
        if (!alreadyPresent) {
          playersToMigrate.push({
            ...dp,
            teamId: targetOwnId,
            originalTeamId: dp.originalTeamId === dupRivalId ? targetOwnId : dp.originalTeamId,
          });
        }
      }
    }
  }

  const competitionsToSave: Competition[] = [];
  if (restRivalIds.size > 0 || reassignedRivalToMyTeamMap.size > 0) {
    for (const comp of competitions) {
      if (!comp) continue;
      let changed = false;
      let nextTeamId = comp.teamId;
      if (nextTeamId && reassignedRivalToMyTeamMap.has(nextTeamId)) {
        nextTeamId = reassignedRivalToMyTeamMap.get(nextTeamId)!;
        changed = true;
      } else if (nextTeamId && restRivalIds.has(nextTeamId)) {
        nextTeamId = undefined;
        changed = true;
      }

      let nextParticipants = comp.participatingTeamIds;
      if (Array.isArray(comp.participatingTeamIds)) {
        const mapped = comp.participatingTeamIds
          .filter(id => !restRivalIds.has(id))
          .map(id => reassignedRivalToMyTeamMap.get(id) || id);
        const deduped = Array.from(new Set(mapped));
        if (
          deduped.length !== comp.participatingTeamIds.length ||
          deduped.some((id, idx) => id !== comp.participatingTeamIds![idx])
        ) {
          nextParticipants = deduped;
          changed = true;
        }
      }

      if (changed) {
        competitionsToSave.push({
          ...comp,
          teamId: nextTeamId,
          participatingTeamIds: nextParticipants,
        });
      }
    }
  }

  const matchesToSave: Match[] = [];
  if (restRivalIds.size > 0 || reassignedRivalToMyTeamMap.size > 0) {
    const seenMatchIds = new Set<string>();
    for (const m of allMatchesList) {
      if (!m || !m.id || seenMatchIds.has(m.id)) continue;
      seenMatchIds.add(m.id);

      const isARest = Boolean(m.teamAId && restRivalIds.has(m.teamAId));
      const isBRest = Boolean(m.teamBId && restRivalIds.has(m.teamBId));
      const hasAReassign = Boolean(m.teamAId && reassignedRivalToMyTeamMap.has(m.teamAId));
      const hasBReassign = Boolean(m.teamBId && reassignedRivalToMyTeamMap.has(m.teamBId));
      const hasEventReassign = Array.isArray(m.events) && m.events.some(ev => ev.teamId && reassignedRivalToMyTeamMap.has(ev.teamId));

      if (!isARest && !isBRest && !hasAReassign && !hasBReassign && !hasEventReassign) {
        continue;
      }

      let updatedMatch: Match = { ...m };

      if (hasAReassign) {
        const mappedA = reassignedRivalToMyTeamMap.get(m.teamAId)!;
        if (updatedMatch.teamBId !== mappedA) {
          updatedMatch.teamAId = mappedA;
        }
      }
      if (hasBReassign) {
        const mappedB = reassignedRivalToMyTeamMap.get(m.teamBId)!;
        if (updatedMatch.teamAId !== mappedB) {
          updatedMatch.teamBId = mappedB;
        }
      }
      if (hasEventReassign && Array.isArray(updatedMatch.events)) {
        updatedMatch.events = updatedMatch.events.map(ev =>
          ev.teamId && reassignedRivalToMyTeamMap.has(ev.teamId)
            ? { ...ev, teamId: reassignedRivalToMyTeamMap.get(ev.teamId)! }
            : ev
        );
      }

      if (isARest || isBRest) {
        const realRestingId = isARest && !isBRest
          ? (updatedMatch.teamBId || '')
          : (!isARest && isBRest ? (updatedMatch.teamAId || '') : '');
        const realRestingTeam = realRestingId ? workingOwnClubTeams.find(t => t.id === realRestingId) || teams.find(t => t.id === realRestingId) : undefined;
        updatedMatch = {
          ...updatedMatch,
          teamAId: realRestingId,
          teamBId: '',
          status: 'REST',
          isRestDay: true,
          isMyTeamLocal: realRestingTeam ? !realRestingTeam.isRival : updatedMatch.isMyTeamLocal,
        };
        if ('teamAName' in updatedMatch && isARest && (updatedMatch as any).teamBName) {
          (updatedMatch as any).teamAName = (updatedMatch as any).teamBName;
        }
        if ('teamBName' in updatedMatch) {
          (updatedMatch as any).teamBName = undefined;
        }
      } else if (hasAReassign || hasBReassign) {
        const isFinalAOwn = workingOwnClubTeams.some(t => t.id === updatedMatch.teamAId);
        const isFinalBOwn = workingOwnClubTeams.some(t => t.id === updatedMatch.teamBId);
        if (isFinalAOwn && !isFinalBOwn) updatedMatch.isMyTeamLocal = true;
        else if (isFinalBOwn && !isFinalAOwn) updatedMatch.isMyTeamLocal = false;
      }

      matchesToSave.push(updatedMatch);
    }
  }

  if (rivalIdsToDelete.length > 0) {
    await deleteTeamsBatch(rivalIdsToDelete, { notify: false });
  }

  if (convertedMyClubTeams.length > 0) {
    if (saveAllData) {
      await saveAllData('teams', convertedMyClubTeams);
    } else {
      for (const ct of convertedMyClubTeams) {
        await saveData('teams', ct.id, ct);
      }
    }
  }

  if (playersToMigrate.length > 0) {
    if (saveAllData) {
      await saveAllData('players', playersToMigrate);
    } else {
      for (const pl of playersToMigrate) {
        await saveData('players', pl.id, pl);
      }
    }
  }

  if (competitionsToSave.length > 0) {
    if (saveAllData) {
      await saveAllData('competitions', competitionsToSave);
    } else {
      for (const cp of competitionsToSave) {
        await saveData('competitions', cp.id, cp);
      }
    }
  }

  if (matchesToSave.length > 0) {
    const historyMatchesToSave = matchesToSave.filter(m => !match || m.id !== match.id);
    const liveMatchToSave = match ? matchesToSave.find(m => m.id === match.id) : undefined;
    if (historyMatchesToSave.length > 0) {
      if (saveAllData) {
        await saveAllData('matches', historyMatchesToSave);
      } else {
        for (const hm of historyMatchesToSave) {
          await saveData('matches', hm.id, hm);
        }
      }
    }
    if (liveMatchToSave) {
      await saveData('matches', liveMatchToSave.id, liveMatchToSave);
    }
  }

  // 2. Create missing rival category teams for real rival clubs that DO have competition links
  const myCategories = Array.from(new Set(workingOwnClubTeams.filter(t => t.category).map(t => t.category!)));
  const rivalMap = new Map<string, Team[]>();
  for (const rival of remainingRivalTeams) {
    if (isTeamRestPlaceholder(rival) || doesTeamMatchClubProfileOrOwnTeams(rival, workingOwnClubTeams, clubProfile)) {
      continue;
    }
    const key = getNormalizedClubKey(rival);
    const list = rivalMap.get(key) || [];
    list.push(rival);
    rivalMap.set(key, list);
  }

  let createdCount = 0;
  const newlyCreatedTeams: Team[] = [];

  if (myCategories.length > 0) {
    for (const [_, groupTeams] of rivalMap.entries()) {
      const sample = groupTeams[0];
      const cleanBase = getCleanBaseName(sample.name);
      const cleanBaseLower = cleanBase.toLowerCase();
      if (isRestTeamName(cleanBase)) continue;
      const groupTeamIds = new Set(groupTeams.map(t => t.id));
      const existingCats = new Set(groupTeams.map(t => toCanonicalTeamCategory(t.category)).filter(Boolean));

      for (const cat of myCategories) {
        const canonicalCat = toCanonicalTeamCategory(cat);
        if (!existingCats.has(canonicalCat)) {
          const isLinkedToCompetitionInCat = competitions.some(comp => {
            if (!comp) return false;

            const compCat = extractCompetitionCategory(comp, teams);
            const isCatMatch = compCat && compCat.trim()
              ? doesTeamMatchCategory({ category: compCat }, cat)
              : doesCompetitionMatchCategoryFilter(comp, cat, categoryFilterOptions, teams, allMatchesList);

            if (!isCatMatch) return false;

            if (comp.teamId && groupTeamIds.has(comp.teamId)) return true;
            if (comp.participatingTeamIds && Array.isArray(comp.participatingTeamIds)) {
              if (comp.participatingTeamIds.some(id => groupTeamIds.has(id))) return true;
              if (comp.participatingTeamIds.some(id => {
                if (restRivalIds.has(id)) return false;
                const tObj = teams.find(t => t.id === id);
                return tObj && !isTeamRestPlaceholder(tObj) && getCleanBaseName(tObj.name).toLowerCase() === cleanBaseLower;
              })) return true;
            }

            const compMatches = allMatchesList.filter(m => m && m.competitionId === comp.id);
            const hasMatchWithRival = compMatches.some(m => {
              if (m.teamAId && groupTeamIds.has(m.teamAId)) return true;
              if (m.teamBId && groupTeamIds.has(m.teamBId)) return true;

              const teamAObj = m.teamAId && !restRivalIds.has(m.teamAId) ? teams.find(t => t.id === m.teamAId) : null;
              const teamBObj = m.teamBId && !restRivalIds.has(m.teamBId) ? teams.find(t => t.id === m.teamBId) : null;

              if (teamAObj && !isTeamRestPlaceholder(teamAObj) && getCleanBaseName(teamAObj.name).toLowerCase() === cleanBaseLower) return true;
              if (teamBObj && !isTeamRestPlaceholder(teamBObj) && getCleanBaseName(teamBObj.name).toLowerCase() === cleanBaseLower) return true;

              return false;
            });

            return hasMatchWithRival;
          });

          if (isLinkedToCompetitionInCat) {
            const coachRole = t('coach') || 'Entrenador';
            const resolvedClubId = sample.fcfClubId || sample.fcfClubCode || (sample as any).clubId;
            const newRival: Team = {
              id: Math.random().toString(36).substr(2, 9),
              name: cleanBase,
              category: cat,
              fcfClubId: resolvedClubId,
              fcfClubCode: resolvedClubId,
              season: sample.season || '2026-2027',
              logoUrl: sample.logoUrl || '',
              primaryColor: sample.primaryColor || '#ef4444',
              secondaryColor: sample.secondaryColor || '#991b1b',
              isRival: true,
              userId: 'offline',
              tactics: sample.tactics || STANDARD_FORMATIONS[0].positions,
              technicalTeam: sample.technicalTeam ? [...sample.technicalTeam] : [{ id: Math.random().toString(36).substr(2, 9), name: coachRole, role: coachRole }],
              isFavorite: sample.isFavorite
            };
            newlyCreatedTeams.push(newRival);
            createdCount++;
          }
        }
      }
    }
  }

  if (newlyCreatedTeams.length > 0) {
    if (saveAllData) {
      await saveAllData('teams', newlyCreatedTeams);
    } else {
      for (const nt of newlyCreatedTeams) {
        await saveData('teams', nt.id, nt);
      }
    }
  }

  const totalChanged =
    createdCount +
    deletedRestCount +
    deletedMyClubCount +
    convertedMyClubCount +
    deletedNoCategoryCount +
    deletedNoCompCount;

  if (notify) {
    if (totalChanged > 0) {
      const parts = [];
      if (createdCount > 0) parts.push(`+${createdCount} creados`);
      if (deletedMyClubCount > 0) parts.push(`-${deletedMyClubCount} de tu club`);
      if (convertedMyClubCount > 0) parts.push(`~${convertedMyClubCount} movidos a Mis Equipos`);
      if (deletedRestCount > 0) parts.push(`-${deletedRestCount} de descanso`);
      if (deletedNoCategoryCount > 0) parts.push(`-${deletedNoCategoryCount} sin categoría`);
      if (deletedNoCompCount > 0) parts.push(`-${deletedNoCompCount} sin competición`);
      setToast({ message: `Sincronización completada: ${parts.join(', ')}`, type: 'success' });
    } else {
      setToast({ message: 'Sincronización al día: rivales limpios y vinculados correctamente', type: 'info' });
    }
  }
}

export async function executeAddCategoryFromModal(params: RivalCategoriesParams) {
  const {
    addCategoryModalTeam,
    modalIsCustomCategory,
    modalCustomCategoryInput,
    modalSelectedCategory,
    modalSelectedLetter,
    modalSelectedSeason,
    teams,
    saveData,
    setSelectedRivalGroupCategory,
    setAddCategoryModalTeam,
    setModalCustomCategoryInput,
    setModalSelectedLetter,
    setToast,
    t,
  } = params;

  if (!addCategoryModalTeam) return;

  const catToAdd = modalIsCustomCategory
    ? modalCustomCategoryInput.trim()
    : modalSelectedCategory;

  if (!catToAdd) {
    setToast({ message: 'Por favor indica un nombre de categoría válido', type: 'error' });
    return;
  }

  const cleanBase = getCleanBaseName(addCategoryModalTeam.name);
  const isRival = !!addCategoryModalTeam.isRival;
  const letterToAdd = modalSelectedLetter ? modalSelectedLetter.trim().toUpperCase() : '';

  const existingTeam = teams.find(t =>
    !!t.isRival === isRival &&
    getCleanBaseName(t.name).toLowerCase() === cleanBase.toLowerCase() &&
    t.category?.toLowerCase() === catToAdd.toLowerCase() &&
    (t.letter ? t.letter.trim().toUpperCase() : '') === letterToAdd
  );

  if (existingTeam) {
    const fullLabel = letterToAdd ? `${catToAdd} ${letterToAdd}` : catToAdd;
    setToast({ message: `El equipo "${cleanBase} (${fullLabel})" ya existe`, type: 'info' });
    setAddCategoryModalTeam(null);
    setModalCustomCategoryInput('');
    setModalSelectedLetter('');
    return;
  }

  const coachRole = t('coach') || 'Entrenador';
  const newTeamCategory: Team = {
    id: Math.random().toString(36).substr(2, 9),
    name: cleanBase,
    category: catToAdd,
    season: modalSelectedSeason,
    letter: letterToAdd || undefined,
    logoUrl: addCategoryModalTeam.logoUrl || '',
    primaryColor: addCategoryModalTeam.primaryColor || (isRival ? '#ef4444' : '#10b981'),
    secondaryColor: addCategoryModalTeam.secondaryColor || (isRival ? '#991b1b' : '#064e3b'),
    isRival: isRival,
    userId: 'offline',
    tactics: addCategoryModalTeam.tactics || STANDARD_FORMATIONS[0].positions,
    technicalTeam: addCategoryModalTeam.technicalTeam ? [...addCategoryModalTeam.technicalTeam] : [{ id: Math.random().toString(36).substr(2, 9), name: coachRole, role: coachRole }],
    isFavorite: addCategoryModalTeam.isFavorite
  };

  await saveData('teams', newTeamCategory.id, newTeamCategory);

  if (isRival) {
    setSelectedRivalGroupCategory(prev => ({ ...prev, [cleanBase]: newTeamCategory.id }));
  }

  setAddCategoryModalTeam(null);
  setModalCustomCategoryInput('');
  setModalSelectedLetter('');
  const fullCatLabel = letterToAdd ? `${catToAdd} ${letterToAdd}` : catToAdd;
  setToast({ message: `Equipo "${cleanBase} (${fullCatLabel})" añadido correctamente`, type: 'success' });
}

export interface ReportMediaParams {
  reportConfig: ReportConfigState;
  isGenerating: boolean;
  history: Match[];
  match: Match | null;
  teams: Team[];
  players: Player[];
  competitions: Competition[];
  setIsGenerating: React.Dispatch<React.SetStateAction<boolean>>;
  setIsCapturing: React.Dispatch<React.SetStateAction<boolean>>;
  setToast: React.Dispatch<React.SetStateAction<{ message: string; type: ToastType } | null>>;
  saveData: (collectionName: string, id: string, data: any) => Promise<void>;
  openCropper: (
    fileOrBase64: File | string,
    options: { title?: string; cropShape?: 'round' | 'rect'; onComplete: (croppedBase64: string) => void }
  ) => Promise<void>;
  closeCropper: () => void;
  t: (key: any) => string;
}

export function buildReportFilename(params: Pick<ReportMediaParams, 'reportConfig' | 'history' | 'match' | 'teams' | 'competitions' | 't'>): string {
  const { reportConfig, history, match, teams, competitions, t } = params;
  if (!reportConfig) return 'acta_partido';
  let filename = 'PDF';
  const cleanFilenamePart = (str: string) => (str || '').replace(/[/\\:*?"<>|]/g, '-').trim();

  if (reportConfig.type === 'MATCH' && reportConfig.matchId) {
    const matchToExport = history.find(m => m.id === reportConfig.matchId) || match;
    if (matchToExport) {
      const teamA = teams.find(t => t.id === matchToExport.teamAId)?.name || t('local');
      const teamB = teams.find(t => t.id === matchToExport.teamBId)?.name || t('rival');
      const eventTitle = matchToExport.eventTitle || `${teamA} vs ${teamB}`;
      const compObj = competitions.find(c => c.id === matchToExport.competitionId);
      const compName = compObj?.name || (matchToExport.eventType ? t(matchToExport.eventType.toLowerCase() as any) || matchToExport.eventType : 'Competición');
      const dateStr = matchToExport.date || new Date().toISOString().split('T')[0];

      filename = `${cleanFilenamePart(dateStr)}·${cleanFilenamePart(compName)}·${cleanFilenamePart(eventTitle)}`;
    }
  } else if (reportConfig.type === 'team' && reportConfig.teamId) {
    const teamObj = teams.find(t => t.id === reportConfig.teamId);
    const dateStr = new Date().toISOString().split('T')[0];
    filename = `${cleanFilenamePart(dateStr)}·${cleanFilenamePart(teamObj?.name || t('team'))}·${cleanFilenamePart(t('teamReport'))}`;
  } else if (reportConfig.type === 'competition_jornada') {
    const compObj = competitions.find(c => c.id === reportConfig.compId);
    const dateStr = new Date().toISOString().split('T')[0];
    filename = `${cleanFilenamePart(dateStr)}·${cleanFilenamePart(compObj?.name || 'Competición')}·${cleanFilenamePart('ResumenJornada')}`;
  } else if (reportConfig.type === 'stats' || reportConfig.type === 'dashboard' || reportConfig.type === 'teams') {
    const dateStr = new Date().toISOString().split('T')[0];
    const typeLabel = reportConfig.type === 'stats' ? t('stats') : reportConfig.type === 'teams' ? t('teams') : t('dashboard');
    filename = `${cleanFilenamePart(dateStr)}·${cleanFilenamePart(typeLabel)}`;
  }
  return filename;
}

export async function executeExportReportPdf(params: ReportMediaParams) {
  const { reportConfig, isGenerating, setIsGenerating } = params;
  if (!reportConfig || isGenerating) return;
  try {
    setIsGenerating(true);
    const filename = buildReportFilename(params);
    const { exportToPDF } = await import('../services/reportService');
    await exportToPDF('report-preview-content', filename);
  } catch (err) {
    console.error('Error exporting PDF:', err);
  } finally {
    setIsGenerating(false);
  }
}

export async function syncAvatarToLinkedRecordsHelper(
  players: Player[],
  saveData: (collectionName: string, id: string, data: any) => Promise<void>,
  sourcePlayer: Player,
  newPhotoUrl: string
) {
  const linkedSiblings = players.filter(
    (sib) => sib.id !== sourcePlayer.id && arePlayersMatchingByNameAndSurname(sourcePlayer, sib)
  );
  for (const sib of linkedSiblings) {
    await saveData('players', sib.id, { ...sib, photoUrl: newPhotoUrl });
  }
}

export async function executePhotoUpload(
  params: ReportMediaParams,
  playerId: string,
  e: React.ChangeEvent<HTMLInputElement>
) {
  const { players, saveData, openCropper, closeCropper, t } = params;
  const file = e.target.files?.[0];
  if (file) {
    await openCropper(file, {
      title: t('cropPhoto' as any) || 'Ajustar y Recortar Foto',
      cropShape: 'round',
      onComplete: async (cropped) => {
        const player = players.find(p => p.id === playerId);
        if (player) {
          try {
            await saveData('players', playerId, { ...player, photoUrl: cropped });
            await syncAvatarToLinkedRecordsHelper(players, saveData, player, cropped);
          } catch (error: any) {
            console.error('Error updating player photo:', error);
          }
        }
        closeCropper();
      }
    });
    e.target.value = '';
  }
}

export async function executeCameraCapture(params: ReportMediaParams, playerId: string) {
  const { players, saveData, setIsCapturing, openCropper, closeCropper, setToast, t } = params;
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: true });
    setIsCapturing(true);

    const video = document.createElement('video');
    video.srcObject = stream;
    await video.play();

    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    ctx?.drawImage(video, 0, 0);

    const base64 = canvas.toDataURL('image/jpeg');

    stream.getTracks().forEach(track => track.stop());
    setIsCapturing(false);

    await openCropper(base64, {
      title: t('cropPhoto' as any) || 'Ajustar y Recortar Foto',
      cropShape: 'round',
      onComplete: async (cropped) => {
        const player = players.find(p => p.id === playerId);
        if (player) {
          try {
            await saveData('players', playerId, { ...player, photoUrl: cropped });
            await syncAvatarToLinkedRecordsHelper(players, saveData, player, cropped);
          } catch (error: any) {
            console.error('Error updating player photo:', error);
          }
        }
        closeCropper();
      }
    });
  } catch (err) {
    console.error("Error accessing camera:", err);
    setToast({ message: t('cameraError'), type: 'error' });
    setIsCapturing(false);
  }
}

export async function executeDeletePlayerPhoto(params: ReportMediaParams, playerId: string) {
  const { players, saveData, setToast, t } = params;
  const player = players.find(p => p.id === playerId);
  if (player) {
    try {
      await saveData('players', playerId, { ...player, photoUrl: '' });
      await syncAvatarToLinkedRecordsHelper(players, saveData, player, '');
      setToast({ message: t('deletePhoto' as any) || 'Foto eliminada', type: 'info' });
    } catch (error: any) {
      console.error('Error deleting player photo:', error);
    }
  }
}
