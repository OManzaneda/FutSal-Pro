import type { Express } from 'express';
import { ALL_FCF_COMPETITIONS_DIRECTORY } from '../src/lib/fcfCompetitionsDirectory.ts';
import {
  normalizeCategoryName,
  extractCompetitiveDivision,
  extractTerritorialDivision,
} from '../src/lib/teamDeduplication.ts';
import {
  FCF_FETCH_HEADERS,
  applyActaDataToMatch,
  extractPartidosMap,
  isAllowedFcfUrl,
  normalizeFcfMatchUrlPath,
  normalizePersonKeyServer,
} from './fcfCore.ts';
import {
  loadGroupSnapshotFromDisk,
  persistActaHintToDisk,
  persistClosedActaToDisk,
  persistGroupSnapshotToDisk,
} from './fcfCacheStore.ts';
import {
  KNOWN_SHIELDS_SERVER,
  RIPOLL_OFFICIAL_KITS_FALLBACK,
} from './fcfConstants.ts';
import {
  detectTechnicalStaffRoleServer,
  extractSeasonYearFromDateServer,
  extractTargetCategory,
  extractTeamLetter,
  formatPlayerDisplayNameServer,
  formatServerShieldUrl,
  generatePlayerDeduplicationKeyServer,
  getSignificantTeamTokens,
  isRipollClubNameServer,
  isSameTeamFuzzyWithLetter,
  isSameTeamStrict,
  normalizeFcfKitsListServer,
  normalizeTeamText,
  parseFcfDateToIso,
  resolveServerPlayerFcfId,
  separatePlayersAndTechnicalStaffServer,
  toCanonicalTeamCategoryServer,
  unifyAndDeduplicatePlayersServer,
} from './fcfTeamIdentity.ts';

export interface FcfLiveGroupRoutesDeps {
  customClubsCache: Map<string, any>;
  fcfActaUrlMap: Map<string, string>;
  fcfActasCache: Map<string, any>;
  fcfGroupFullCache: Map<string, any>;
  fcfGroupSyncCache: Map<string, any>;
  globalPlayersCache: Map<string, any>;
  extractPlayersFromHistoricalActas: (params: any) => Promise<any>;
  fetchActaFromWebSsr: (actaId: string, externalSignal?: AbortSignal, hints?: any) => Promise<any | null>;
  fetchClubTeamRosterFromWebSsr: (clubId: string, teamCode: string, temporadaId?: string) => Promise<any | null>;
  formatFcfLogoUrl: (logo: string | undefined | null) => string | undefined;
  formatFcfShieldUrl: (urlOrName?: string) => string;
  generateFallbackMatches: (...args: any[]) => any;
  generateFallbackStandings: (...args: any[]) => any;
  getCachedClubTeamKitsServer: (teamCode?: string, teamName?: string) => any[];
  getKnownRipollGroupId: (teamCode: string, temporadaId: string) => string | undefined;
  getWafState: () => { consecutiveFcf202Count: number; lastFcf202At: number };
  isActaCompleteServer: (aData: any, expectedGoalsCount?: number) => boolean;
  recordActaMatchIdentity: (codActa: string | number | null | undefined, id: any) => void;
  resolveFcfTemporadaId: (seasonOrTid?: string) => { primaryTid: string; fallbackTids: string[]; seasonYear: string };
  safeFetchFcf: <T = any>(url: string, fallbackValue?: T, ...rest: any[]) => Promise<T>;
}

export function registerFcfLiveGroupRoutes(app: Express, deps: FcfLiveGroupRoutesDeps) {
  const {
    customClubsCache,
    fcfActaUrlMap,
    fcfActasCache,
    fcfGroupFullCache,
    fcfGroupSyncCache,
    globalPlayersCache,
    extractPlayersFromHistoricalActas,
    fetchActaFromWebSsr,
    fetchClubTeamRosterFromWebSsr,
    formatFcfLogoUrl,
    formatFcfShieldUrl,
    generateFallbackMatches,
    generateFallbackStandings,
    getCachedClubTeamKitsServer,
    getKnownRipollGroupId,
    getWafState,
    isActaCompleteServer,
    recordActaMatchIdentity,
    resolveFcfTemporadaId,
    safeFetchFcf,
  } = deps;

  // 1. Live Seasons from FCF (22 = 2026-2027, 21 = 2025-2026, 20 = 2024-2025, 19 = 2023-2024, 18 = 2022-2023)
  app.get('/api/fcf/live/temporadas', async (_req, res) => {
    try {
      const defaultList = [
        { value: '22', label: 'Temporada 2026-2027 (Actual)' },
        { value: '21', label: 'Temporada 2025-2026' },
        { value: '20', label: 'Temporada 2024-2025' },
        { value: '19', label: 'Temporada 2023-2024' },
        { value: '18', label: 'Temporada 2022-2023' }
      ];
      return res.json(defaultList);
    } catch (err: any) {
      console.error('Error in /api/fcf/live/temporadas:', err);
      return res.status(500).json({ error: err.message });
    }
  });

  // 2. Live Disciplines for a Season
  app.get('/api/fcf/live/disciplines', async (req, res) => {
    try {
      const temporadaId = resolveFcfTemporadaId(req.query.temporadaId as string).primaryTid;
      let data: any = null;

      try {
        const fcfRes = await fetch(`https://www.fcf.cat/api/competition/disciplines?temporadaId=${encodeURIComponent(temporadaId)}`, {
          headers: FCF_FETCH_HEADERS
        });
        if (fcfRes.ok) {
          data = await fcfRes.json();
        }
      } catch (e) {}

      const seen = new Set<string>();
      const unique: any[] = [];
      if (Array.isArray(data)) {
        for (const item of data) {
          const val = String(item.value || item.id || item.label || '');
          if (val && !seen.has(val)) {
            seen.add(val);
            unique.push(item);
          }
        }
      }

      if (unique.length === 0) {
        unique.push(
          { value: '19308236', label: 'Futbol Sala (Masculino / Mixto)' },
          { value: '19308236-fem', label: 'Futbol Sala Femení' },
          { value: '1', label: 'Futbol' }
        );
      } else {
        if (!seen.has('19308236-fem')) {
          unique.splice(1, 0, { value: '19308236-fem', label: 'Futbol Sala Femení' });
        }
      }

      return res.json(unique);
    } catch (err: any) {
      console.error('Error in /api/fcf/live/disciplines:', err);
      return res.status(500).json({ error: err.message });
    }
  });

  // 3. Live Competitions for a Discipline
  app.get('/api/fcf/live/competicions', async (req, res) => {
    try {
      const rawDisciplinaId = (req.query.disciplinaId as string || '19308236').trim();
      const isFemenino = rawDisciplinaId === '19308236-fem' || rawDisciplinaId === '24694879' || rawDisciplinaId.toLowerCase().includes('fem');
      const realDisciplinaId = isFemenino ? '24694879' : rawDisciplinaId;
      const temporadaId = resolveFcfTemporadaId(req.query.temporadaId as string).primaryTid;

      let list: any[] = [];
      try {
        const fcfRes = await fetch(`https://www.fcf.cat/api/competition/competicions?disciplinaId=${encodeURIComponent(realDisciplinaId)}&temporadaId=${encodeURIComponent(temporadaId)}`, {
          headers: FCF_FETCH_HEADERS
        });
        if (fcfRes.ok) {
          const data = await fcfRes.json();
          if (Array.isArray(data) && data.length > 0) {
            list = data;
          }
        }
      } catch (e) {}

      // If female futsal requested, also query FCF search for all official female futsal leagues
      if (isFemenino) {
        try {
          const searchPromises = [
            fetch('https://www.fcf.cat/api/search?q=futbol%20sala%20femeni', { headers: FCF_FETCH_HEADERS }),
            fetch('https://www.fcf.cat/api/search?q=sala%20femeni', { headers: FCF_FETCH_HEADERS }),
            fetch('https://www.fcf.cat/api/search?q=femenina%20sala', { headers: FCF_FETCH_HEADERS })
          ];
          const searchResults = await Promise.allSettled(searchPromises);
          for (const sRes of searchResults) {
            if (sRes.status === 'fulfilled' && sRes.value.ok) {
              try {
                const sData = await sRes.value.json();
                if (Array.isArray(sData?.competicions)) {
                  for (const c of sData.competicions) {
                    if (/sala|futsal/i.test(c.name || '')) {
                      list.push({
                        value: String(c.id),
                        id: String(c.id),
                        label: c.name.trim(),
                        name: c.name.trim()
                      });
                    }
                  }
                }
              } catch (err) {}
            }
          }
        } catch (e) {}
      }

      const seen = new Set<string>();
      const unique: any[] = [];

      // Filter and add live competitions
      if (Array.isArray(list)) {
        for (const item of list) {
          const val = String(item.value || item.id || item.label || '');
          const label = String(item.label || item.name || '');
          const isCompFem = /femeni|femení|femenin|dona|noies/i.test(label);

          // If female futsal is requested, only accept female competitions
          if (isFemenino && !isCompFem) {
            continue;
          }

          if (val && !seen.has(val)) {
            seen.add(val);
            unique.push({
              value: val,
              id: val,
              label: label,
              name: label
            });
          }
        }
      }

      // Merge directory competitions so Girona & Catalan competitions are ALWAYS present
      const dirComps = ALL_FCF_COMPETITIONS_DIRECTORY.filter(item => {
        const isDirFem = item.disciplinaId === '19308236-fem' || /femeni|femení|femenina/i.test(item.name || item.categoryName || '');
        if (isFemenino && !isDirFem) return false;
        return item.seasonId === temporadaId || (!item.seasonId && temporadaId === '22');
      });

      for (const d of dirComps) {
        if (d.competicioId && !seen.has(d.competicioId)) {
          seen.add(d.competicioId);
          unique.push({
            value: d.competicioId,
            id: d.competicioId,
            label: d.name.split(' - ')[0] || d.categoryName,
            name: d.name.split(' - ')[0] || d.categoryName
          });
        }
      }

      return res.json(unique);
    } catch (err: any) {
      console.error('Error in /api/fcf/live/competicions:', err);
      return res.status(500).json({ error: err.message });
    }
  });

  // 4. Live Groups for a Competition
  app.get('/api/fcf/live/grupos', async (req, res) => {
    try {
      const competicioId = (req.query.competicioId as string || '').trim();
      const temporadaId = resolveFcfTemporadaId(req.query.temporadaId as string).primaryTid;
      if (!competicioId) return res.json([]);

      let list: any[] = [];
      try {
        const fcfRes = await fetch(`https://www.fcf.cat/api/competition/grupos?competicioId=${encodeURIComponent(competicioId)}&temporadaId=${encodeURIComponent(temporadaId)}`, {
          headers: FCF_FETCH_HEADERS
        });
        if (fcfRes.ok) {
          const data = await fcfRes.json();
          if (Array.isArray(data) && data.length > 0) {
            list = data;
          }
        }
      } catch (e) {}

      const seen = new Set<string>();
      const unique: any[] = [];

      // Add FCF live groups
      if (Array.isArray(list)) {
        for (const item of list) {
          const val = String(item.value || item.id || item.label || '');
          if (val && !seen.has(val)) {
            seen.add(val);
            unique.push(item);
          }
        }
      }

      // Merge directory groups for this competition (so Girona groups like GIR Gr. 7, GIR Gr. 4 are never lost)
      const dirGroups = ALL_FCF_COMPETITIONS_DIRECTORY.filter(item =>
        item.competicioId === competicioId &&
        (item.seasonId === temporadaId || (!item.seasonId && temporadaId === '22'))
      );

      for (const dg of dirGroups) {
        if (dg.grupId && !seen.has(dg.grupId)) {
          seen.add(dg.grupId);
          unique.push({
            value: dg.grupId,
            id: dg.grupId,
            label: dg.groupName,
            name: dg.groupName
          });
        }
      }

      if (unique.length === 0) {
        unique.push({ value: competicioId, label: 'Grup Únic' });
      }

      return res.json(unique);
    } catch (err: any) {
      console.error('Error in /api/fcf/live/grupos:', err);
      return res.status(500).json({ error: err.message });
    }
  });

  // 5. Live Teams for a Group (enriched with official crests/escudos from classification & match acts)
  app.get('/api/fcf/live/equipos', async (req, res) => {
    try {
      const grupId = (req.query.grupId as string || '').trim();
      const hasExplicitTemporada = Boolean(String(req.query.temporadaId || '').trim());
      const temporadaId = resolveFcfTemporadaId(req.query.temporadaId as string).primaryTid;
      const competicioId = (req.query.competicioId as string || '').trim();

      if (!grupId) return res.json([]);

      // Call live FCF with clean grupId and temporadaId safely
      let data = await safeFetchFcf<any[]>(`https://www.fcf.cat/api/competition/equipos?grupId=${encodeURIComponent(grupId)}&temporadaId=${encodeURIComponent(temporadaId)}`, []);
      let clData = await safeFetchFcf<any>(`https://www.fcf.cat/api/competition/classificacio?grupId=${encodeURIComponent(grupId)}&temporadaId=${encodeURIComponent(temporadaId)}`, { data: [] });
      let pData = await safeFetchFcf<any>(`https://www.fcf.cat/api/competition/partidos?grupId=${encodeURIComponent(grupId)}&temporadaId=${encodeURIComponent(temporadaId)}`, {});

      // Only fallback without temporadaId when no explicit temporadaId was requested
      if (!hasExplicitTemporada && (!Array.isArray(data) || data.length === 0) && (!clData?.data || clData.data.length === 0)) {
        const [eqFallback, clFallback, pFallback] = await Promise.all([
          safeFetchFcf<any[]>(`https://www.fcf.cat/api/competition/equipos?grupId=${encodeURIComponent(grupId)}`, []),
          safeFetchFcf<any>(`https://www.fcf.cat/api/competition/classificacio?grupId=${encodeURIComponent(grupId)}`, { data: [] }),
          safeFetchFcf<any>(`https://www.fcf.cat/api/competition/partidos?grupId=${encodeURIComponent(grupId)}`, {})
        ]);
        data = eqFallback;
        clData = clFallback;
        pData = pFallback;
      }

      // Build map of team names / IDs to crests/escudos
      const escudosMap = new Map<string, string>();

      // 1. From Classification
      if (clData && Array.isArray(clData.data)) {
        for (const row of clData.data) {
          if (row.team && row.team.name && row.team.logo) {
            const logoClean = row.team.logo.replace(/^\/+/, '');
            const fullLogoUrl = logoClean.startsWith('http') ? logoClean : `https://files.fcf.cat/escudos/clubes/escudos/${logoClean}`;
            escudosMap.set(row.team.name.trim().toLowerCase(), fullLogoUrl);
            if (row.team.teamId) escudosMap.set(String(row.team.teamId), fullLogoUrl);
          }
        }
      }

      // 2. From Matches
      if (pData && typeof pData === 'object') {
        for (const jMatches of Object.values(pData)) {
          if (Array.isArray(jMatches)) {
            for (const m of jMatches) {
              if (m.NOMBRE_CASA && m.ESCUDO_CASA) {
                const fullLogo = m.ESCUDO_CASA.startsWith('http') ? m.ESCUDO_CASA : `https://files.fcf.cat/escudos/clubes/escudos/${m.ESCUDO_CASA}`;
                escudosMap.set(m.NOMBRE_CASA.trim().toLowerCase(), fullLogo);
                if (m.CODEQUIPO_CASA) escudosMap.set(String(m.CODEQUIPO_CASA), fullLogo);
              }
              if (m.NOMBRE_FUERA && m.ESCUDO_FUERA) {
                const fullLogo = m.ESCUDO_FUERA.startsWith('http') ? m.ESCUDO_FUERA : `https://files.fcf.cat/escudos/clubes/escudos/${m.ESCUDO_FUERA}`;
                escudosMap.set(m.NOMBRE_FUERA.trim().toLowerCase(), fullLogo);
                if (m.CODEQUIPO_FUERA) escudosMap.set(String(m.CODEQUIPO_FUERA), fullLogo);
              }
            }
          }
        }
      }

      // Helper to get dedup key in backend
      const getEquiposDedupKey = (name: string, clubId?: string, teamId?: string): string => {
        const cleanName = (name || '').trim();
        const norm = cleanName.toLowerCase().replace(/[^a-z0-9]/g, '');
        const letterMatch = cleanName.match(/["'\s]([A-H])["']?$/i) || cleanName.match(/\b([A-H])\b$/i);
        const letter = letterMatch ? letterMatch[1].toUpperCase() : 'A';

        const cleanTeamId = String(teamId || '').trim();
        // CRITICAL: If there is an official numeric team ID, strictly deduplicate by it!
        if (cleanTeamId && /^\d+$/.test(cleanTeamId)) {
          return `TEAMID_STRICT_${cleanTeamId}`;
        }

        if (clubId && cleanTeamId && !cleanTeamId.includes(name)) {
          return `FCF_${clubId}_${cleanTeamId}`;
        }
        if (clubId) {
          return `CLUB_${clubId}_${letter}`;
        }
        if (cleanTeamId && !cleanTeamId.includes(name)) {
          return `TEAM_${cleanTeamId}`;
        }
        return `NORM_${norm}_${letter}`;
      };

      // Normalize and remove duplicate team names
      const uniqueEquiposMap = new Map<string, any>();
      const namesSetMap = new Map<string, Set<string>>();

      const addOrMergeEquipo = (candidate: any) => {
        const name = String(candidate.name || candidate.label || candidate.nom || '').trim();
        if (!name || /descans|bye/i.test(name)) return;
        const id = String(candidate.value || candidate.id || candidate.codequipo || '');
        const clubId = candidate.fcfClubId ? String(candidate.fcfClubId) : undefined;
        const key = getEquiposDedupKey(name, clubId, id);

        if (!uniqueEquiposMap.has(key)) {
          uniqueEquiposMap.set(key, { ...candidate, name, label: name });
          namesSetMap.set(key, new Set([name]));
        } else {
          const existing = uniqueEquiposMap.get(key);
          namesSetMap.get(key)!.add(name);
          if (candidate.alias) namesSetMap.get(key)!.add(candidate.alias);
          if (Array.isArray(candidate.aliases)) candidate.aliases.forEach((a: string) => a && namesSetMap.get(key)!.add(a));

          if (!existing.logoUrl && candidate.logoUrl) existing.logoUrl = candidate.logoUrl;
          if (!existing.escudo && candidate.escudo) existing.escudo = candidate.escudo;
          if (!existing.venue && candidate.venue) existing.venue = candidate.venue;
          if (!existing.fcfClubId && candidate.fcfClubId) existing.fcfClubId = candidate.fcfClubId;
        }
      };

      if (Array.isArray(data)) {
        for (const eq of data) {
          const id = String(eq.value || eq.id || eq.codequipo || '');
          const name = String(eq.label || eq.name || eq.nom || '').trim();
          const normKey = name.toLowerCase();
          const logoUrl = escudosMap.get(normKey) || escudosMap.get(id) || KNOWN_SHIELDS_SERVER[normKey] || '';
          addOrMergeEquipo({
            id: id || name,
            name: name,
            value: id || name,
            label: name,
            logoUrl: logoUrl,
            escudo: logoUrl
          });
        }
      }

      // 1. Merge all teams from classification to guarantee full group coverage
      if (clData && Array.isArray(clData.data)) {
        for (const row of clData.data) {
          if (row.team && row.team.name) {
            const name = row.team.name.trim();
            const normKey = name.toLowerCase();
            const teamId = String(row.team.teamId || '');
            const logoUrl = escudosMap.get(normKey) || (teamId ? escudosMap.get(teamId) : '') || KNOWN_SHIELDS_SERVER[normKey] || '';
            addOrMergeEquipo({
              id: teamId || name,
              name: name,
              value: teamId || name,
              label: name,
              logoUrl: logoUrl,
              escudo: logoUrl,
              fcfClubId: row.team.clubId ? String(row.team.clubId) : undefined
            });
          }
        }
      }

      // 2. Merge all teams from matches to guarantee any newly scheduled team (including Ripoll) is included
      if (pData && typeof pData === 'object') {
        for (const jMatches of Object.values(pData)) {
          if (Array.isArray(jMatches)) {
            for (const m of jMatches) {
              const homeName = (m.NOMBRE_CASA || '').trim();
              const awayName = (m.NOMBRE_FUERA || '').trim();
              if (homeName) {
                const homeLogo = m.ESCUDO_CASA ? (m.ESCUDO_CASA.startsWith('http') ? m.ESCUDO_CASA : `https://files.fcf.cat/escudos/clubes/escudos/${m.ESCUDO_CASA}`) : (escudosMap.get(homeName.toLowerCase()) || '');
                addOrMergeEquipo({
                  id: String(m.CODEQUIPO_CASA || homeName),
                  name: homeName,
                  value: String(m.CODEQUIPO_CASA || homeName),
                  label: homeName,
                  logoUrl: homeLogo,
                  escudo: homeLogo,
                  venue: m.CAMPO || '',
                  fcfClubId: m.CODCLUB_CASA ? String(m.CODCLUB_CASA) : undefined
                });
              }
              if (awayName) {
                const awayLogo = m.ESCUDO_FUERA ? (m.ESCUDO_FUERA.startsWith('http') ? m.ESCUDO_FUERA : `https://files.fcf.cat/escudos/clubes/escudos/${m.ESCUDO_FUERA}`) : (escudosMap.get(awayName.toLowerCase()) || '');
                addOrMergeEquipo({
                  id: String(m.CODEQUIPO_FUERA || awayName),
                  name: awayName,
                  value: String(m.CODEQUIPO_FUERA || awayName),
                  label: awayName,
                  logoUrl: awayLogo,
                  escudo: awayLogo,
                  fcfClubId: m.CODCLUB_FUERA ? String(m.CODCLUB_FUERA) : undefined
                });
              }
            }
          }
        }
      }

      // 3. If still empty and no explicit temporadaId was requested, fetch directly from partidos endpoint
      if (uniqueEquiposMap.size === 0 && grupId && !hasExplicitTemporada) {
        try {
          const pDataDirect = await safeFetchFcf<any>(`https://www.fcf.cat/api/competition/partidos?grupId=${encodeURIComponent(grupId)}`, null);
          if (pDataDirect && typeof pDataDirect === 'object') {
              for (const jMatches of Object.values(pDataDirect)) {
                if (Array.isArray(jMatches)) {
                  for (const m of jMatches) {
                    const homeName = (m.NOMBRE_CASA || '').trim();
                    const awayName = (m.NOMBRE_FUERA || '').trim();
                    if (homeName) {
                      const homeLogo = m.ESCUDO_CASA ? (m.ESCUDO_CASA.startsWith('http') ? m.ESCUDO_CASA : `https://files.fcf.cat/escudos/clubes/escudos/${m.ESCUDO_CASA}`) : '';
                      addOrMergeEquipo({
                        id: String(m.CODEQUIPO_CASA || homeName),
                        name: homeName,
                        value: String(m.CODEQUIPO_CASA || homeName),
                        label: homeName,
                        logoUrl: homeLogo,
                        escudo: homeLogo,
                        venue: m.CAMPO || '',
                        fcfClubId: m.CODCLUB_CASA || undefined
                      });
                    }
                    if (awayName) {
                      const awayLogo = m.ESCUDO_FUERA ? (m.ESCUDO_FUERA.startsWith('http') ? m.ESCUDO_FUERA : `https://files.fcf.cat/escudos/clubes/escudos/${m.ESCUDO_FUERA}`) : '';
                      addOrMergeEquipo({
                        id: String(m.CODEQUIPO_FUERA || awayName),
                        name: awayName,
                        value: String(m.CODEQUIPO_FUERA || awayName),
                        label: awayName,
                        logoUrl: awayLogo,
                        escudo: awayLogo,
                        fcfClubId: m.CODCLUB_FUERA || undefined
                      });
                    }
                  }
                }
              }
            }
        } catch (pErr) {
          console.warn('Error fetching teams from matches:', pErr);
        }
      }

      // If still empty (e.g. GIR Gr. 7 or upcoming groups without FCF live data), FALLBACK TO DIRECTORY
      if (uniqueEquiposMap.size === 0) {
        const dirMatch =
          ALL_FCF_COMPETITIONS_DIRECTORY.find(item => (item.grupId === grupId || item.competicioId === competicioId) && item.seasonId === temporadaId) ||
          ALL_FCF_COMPETITIONS_DIRECTORY.find(item => item.grupId === grupId || item.competicioId === competicioId);
        if (dirMatch && dirMatch.teams && dirMatch.teams.length > 0) {
          for (const tName of dirMatch.teams) {
            const cleanId = tName.replace(/\s+/g, '-').toLowerCase();
            const normKey = tName.toLowerCase();
            const logoUrl = KNOWN_SHIELDS_SERVER[normKey] || `https://files.fcf.cat/escudos/clubes/escudos/default.png`;
            addOrMergeEquipo({
              id: cleanId,
              name: tName,
              value: cleanId,
              label: tName,
              logoUrl: logoUrl,
              escudo: logoUrl
            });
          }
        }
      }

      const uniqueEquipos: any[] = [];
      uniqueEquiposMap.forEach((team, key) => {
        const allNames = Array.from(namesSetMap.get(key) || []).filter(Boolean);
        const teamIdVal = team.id || team.value || '';
        uniqueEquipos.push({
          ...team,
          codequipo: teamIdVal,
          fcfTeamId: teamIdVal,
          aliases: allNames.length > 1 ? allNames : [team.name]
        });
      });

      return res.json(uniqueEquipos);
    } catch (err: any) {
      console.error('Error in /api/fcf/live/equipos:', err);
      return res.status(500).json({ error: err.message });
    }
  });


  // 5b. Live Full Group Package for 1-Click Competition Import (with full team rosters and URL resolving)
  app.get('/api/fcf/live/group-full', async (req, res) => {
    const reqAbort = new AbortController();
    res.on('close', () => {
      if (!res.writableEnded) reqAbort.abort();
    });

    try {
      let grupId = (req.query.grupId as string || '').trim();
      let compName = (req.query.compName as string || 'Competición FCF').trim();
      let seasonName = (req.query.seasonName as string || '2026-2027').trim();
      let groupName = (req.query.groupName as string || 'Grup Únic').trim();
      let temporadaId = (req.query.temporadaId as string || '22').trim();
      let competicioId = (req.query.competicioId as string || '').trim();
      const targetClubTeamId = (req.query.teamId as string || '').trim();
      const fromAudit = req.query.fromAudit === '1' || req.query.fromAudit === 'true';
      const includeRosters = req.query.includeRosters === 'true' || req.query.includeRosters === '1' || req.query.rosters === 'true' || req.query.rosters === '1';

      // If grupId looks like a full URL or slug path, resolve it first
      if (grupId.startsWith('http') || grupId.includes('fcf.cat') || grupId.includes('/')) {
        const urlStr = grupId.startsWith('http') ? grupId : `https://www.fcf.cat/${grupId.replace(/^\/+/, '')}`;
        try {
          const u = new URL(urlStr);
          if (u.searchParams.get('grupId')) grupId = u.searchParams.get('grupId')!;
          if (u.searchParams.get('competicioId')) competicioId = u.searchParams.get('competicioId')!;
          if (u.searchParams.get('temporadaId')) temporadaId = u.searchParams.get('temporadaId')!;
        } catch (e) {}

        // If still not numeric, match against ALL_FCF_COMPETITIONS_DIRECTORY first, then fetch page HTML
        if (!/^\d+$/.test(grupId)) {
          const urlLower = urlStr.toLowerCase();
          const matchedDir = ALL_FCF_COMPETITIONS_DIRECTORY.find((d: any) => {
            const dUrl = (d.url || '').toLowerCase();
            const dGroup = (d.groupName || '').toLowerCase().replace(/\s+/g, '');
            const dComp = (d.name || '').toLowerCase();
            return (
              (urlLower.includes('gir-gr-7') && dGroup.includes('gr.7') && dComp.includes('cadet')) ||
              (urlLower.includes('cadet') && dComp.includes('cadet') && urlLower.includes('segona') && dComp.includes('segona')) ||
              (dUrl && urlLower.includes(dUrl.replace(/^https?:\/\/[^\/]+\//, '')))
            );
          });
          if (matchedDir && matchedDir.grupId) {
            grupId = String(matchedDir.grupId);
            if (matchedDir.competicioId && !competicioId) competicioId = String(matchedDir.competicioId);
            if (matchedDir.seasonId && !temporadaId) temporadaId = matchedDir.seasonId;
            if (matchedDir.name) compName = matchedDir.name;
            if (matchedDir.groupName) groupName = matchedDir.groupName;
          } else {
            try {
              const pageRes = await fetch(urlStr, { headers: FCF_FETCH_HEADERS, signal: reqAbort.signal });
              if (pageRes.ok) {
                const html = await pageRes.text();
                const grpMatch = html.match(/grupId=(\d+)/i) || html.match(/data-grup=["']?(\d+)["']?/i) || html.match(/codgrupo=(\d+)/i);
                if (grpMatch) grupId = grpMatch[1];
                const compMatch = html.match(/competicioId=(\d+)/i) || html.match(/data-competicio=["']?(\d+)["']?/i);
                if (compMatch && !competicioId) competicioId = compMatch[1];
                const tempMatch = html.match(/temporadaId=(\d+)/i);
                if (tempMatch && !temporadaId) temporadaId = tempMatch[1];

                const titleMatch = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i) || html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
                if (titleMatch) {
                  const cleanTitle = titleMatch[1].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').replace(/\|.*$/, '').trim();
                  if (cleanTitle) {
                    if (compName === 'Competición FCF') compName = cleanTitle;
                  }
                }
              }
            } catch (err) {
              console.warn('Error resolving FCF group page:', err);
            }
          }
        }
      }

      if (!grupId) return res.status(400).json({ error: 'grupId is required' });

      const seasonResolution = resolveFcfTemporadaId(temporadaId || seasonName);
      let activeTemporadaId = seasonResolution.primaryTid;
      seasonName = seasonResolution.seasonYear;

      if (!competicioId) {
        const dirMatch =
          ALL_FCF_COMPETITIONS_DIRECTORY.find((d: any) => String(d.grupId) === String(grupId) && d.seasonId === activeTemporadaId) ||
          ALL_FCF_COMPETITIONS_DIRECTORY.find((d: any) => String(d.grupId) === String(grupId));
        if (dirMatch && dirMatch.competicioId) {
          competicioId = String(dirMatch.competicioId);
        }
      }

      const cacheKey = `${grupId}_${activeTemporadaId}_${includeRosters ? '1' : '0'}_${fromAudit ? 'A' : 'F'}`;
      const forceRefreshFull = req.query.refresh === '1' || req.query.force === 'true' || req.query.force === '1';
      if (!forceRefreshFull) {
        const cachedGroupFull = fcfGroupFullCache.get(cacheKey);
        if (cachedGroupFull && (Date.now() - cachedGroupFull.timestamp < 5 * 60 * 1000)) {
          return res.json(cachedGroupFull.payload);
        }
      }

      let [clData, pData, gData, eqData, kitsData] = await Promise.all([
        safeFetchFcf<any>(`https://www.fcf.cat/api/competition/classificacio?grupId=${encodeURIComponent(grupId)}&temporadaId=${encodeURIComponent(activeTemporadaId)}`, { data: [] }, 7000, reqAbort.signal),
        safeFetchFcf<any>(`https://www.fcf.cat/api/competition/partidos?grupId=${encodeURIComponent(grupId)}&temporadaId=${encodeURIComponent(activeTemporadaId)}`, {}, 7000, reqAbort.signal),
        safeFetchFcf<any>(`https://www.fcf.cat/api/competition/goleadores?grupId=${encodeURIComponent(grupId)}&temporadaId=${encodeURIComponent(activeTemporadaId)}`, [], 7000, reqAbort.signal),
        safeFetchFcf<any[]>(`https://www.fcf.cat/api/competition/equipos?grupId=${encodeURIComponent(grupId)}&temporadaId=${encodeURIComponent(activeTemporadaId)}`, [], 7000, reqAbort.signal),
        safeFetchFcf<any[]>(`https://www.fcf.cat/api/competition/equipacions?grupId=${encodeURIComponent(grupId)}&temporadaId=${encodeURIComponent(activeTemporadaId)}`, [], 7000, reqAbort.signal)
      ]);

      const isStrict = !!req.query.temporadaId;
      const hasValidPartidos = (obj: any) => {
        const map = extractPartidosMap(obj);
        return Object.keys(map).length > 0;
      };

      // Always retry partidos without temporadaId if primary partidos call returned empty (even if clData succeeded or temporadaId was passed)
      if (!hasValidPartidos(pData) && !reqAbort.signal.aborted) {
        const noTidP = await safeFetchFcf<any>(`https://www.fcf.cat/api/competition/partidos?grupId=${encodeURIComponent(grupId)}`, {}, 7000, reqAbort.signal);
        if (hasValidPartidos(noTidP)) {
          pData = noTidP;
        }
      }

      const hasData = (clData?.data && clData.data.length > 0) || hasValidPartidos(pData);
      if ((!hasData || !hasValidPartidos(pData)) && !reqAbort.signal.aborted) {
        const candidateTids = isStrict ? seasonResolution.fallbackTids.slice(0, 1) : seasonResolution.fallbackTids;
        for (const fbTid of candidateTids) {
          if (reqAbort.signal.aborted) break;
          const [fbCl, fbP, fbG, fbEq, fbKits] = await Promise.all([
            !clData?.data?.length ? safeFetchFcf<any>(`https://www.fcf.cat/api/competition/classificacio?grupId=${encodeURIComponent(grupId)}&temporadaId=${encodeURIComponent(fbTid)}`, { data: [] }, 7000, reqAbort.signal) : Promise.resolve(clData),
            safeFetchFcf<any>(`https://www.fcf.cat/api/competition/partidos?grupId=${encodeURIComponent(grupId)}&temporadaId=${encodeURIComponent(fbTid)}`, {}, 7000, reqAbort.signal),
            !gData?.length ? safeFetchFcf<any>(`https://www.fcf.cat/api/competition/goleadores?grupId=${encodeURIComponent(grupId)}&temporadaId=${encodeURIComponent(fbTid)}`, [], 7000, reqAbort.signal) : Promise.resolve(gData),
            (!Array.isArray(eqData) || eqData.length === 0) ? safeFetchFcf<any[]>(`https://www.fcf.cat/api/competition/equipos?grupId=${encodeURIComponent(grupId)}&temporadaId=${encodeURIComponent(fbTid)}`, [], 15000, reqAbort.signal) : Promise.resolve(eqData),
            (!Array.isArray(kitsData) || kitsData.length === 0) ? safeFetchFcf<any[]>(`https://www.fcf.cat/api/competition/equipacions?grupId=${encodeURIComponent(grupId)}&temporadaId=${encodeURIComponent(fbTid)}`, [], 15000, reqAbort.signal) : Promise.resolve(kitsData)
          ]);
          if (hasValidPartidos(fbP)) {
            if (!clData?.data?.length && fbCl?.data?.length) clData = fbCl;
            pData = fbP;
            if (!gData?.length && fbG?.length) gData = fbG;
            if ((!Array.isArray(eqData) || eqData.length === 0) && Array.isArray(fbEq) && fbEq.length > 0) eqData = fbEq;
            if ((!Array.isArray(kitsData) || kitsData.length === 0) && Array.isArray(fbKits) && fbKits.length > 0) kitsData = fbKits;
            activeTemporadaId = fbTid;
            break;
          }
        }
      }
      temporadaId = activeTemporadaId;

      // Stale-if-error: if live FCF data returned empty (or circuit open), return last valid snapshot from memory or disk before synthetic fallback
      let usedSyntheticFallback = false;
      const findBestStaleFullOrSync = () => {
        const candidateKeys = Array.from(new Set([
          cacheKey,
          `${grupId}_${activeTemporadaId}_${includeRosters ? '1' : '0'}_${fromAudit ? 'F' : 'A'}`,
          `${grupId}_${activeTemporadaId}_0_F`,
          `${grupId}_${activeTemporadaId}_0_A`,
          `${grupId}_${activeTemporadaId}_1_F`,
          `${grupId}_${activeTemporadaId}_1_A`
        ]));
        for (const k of candidateKeys) {
          const mem = fcfGroupFullCache.get(k);
          if (mem?.payload && !mem.payload.isSyntheticFallback && ((mem.payload.matches?.length || 0) > 0 || (mem.payload.standings?.length || 0) > 0)) {
            return mem;
          }
          const disk = loadGroupSnapshotFromDisk('full', k);
          if (disk?.payload && !disk.payload.isSyntheticFallback && ((disk.payload.matches?.length || 0) > 0 || (disk.payload.standings?.length || 0) > 0)) {
            fcfGroupFullCache.set(k, disk);
            return disk;
          }
        }
        const syncKey = `${grupId}_${activeTemporadaId}`;
        const syncMem = fcfGroupSyncCache.get(syncKey);
        if (syncMem?.payload && !syncMem.payload.isSyntheticFallback && ((syncMem.payload.matches?.length || 0) > 0 || (syncMem.payload.standings?.length || 0) > 0)) {
          return syncMem;
        }
        const syncDisk = loadGroupSnapshotFromDisk('sync', syncKey);
        if (syncDisk?.payload && !syncDisk.payload.isSyntheticFallback && ((syncDisk.payload.matches?.length || 0) > 0 || (syncDisk.payload.standings?.length || 0) > 0)) {
          fcfGroupSyncCache.set(syncKey, syncDisk);
          return syncDisk;
        }
        return null;
      };

      const hasDataFinal = (clData?.data && clData.data.length > 0) || hasValidPartidos(pData);
      if (!hasDataFinal) {
        const staleBest = findBestStaleFullOrSync();
        if (staleBest && staleBest.payload && ((staleBest.payload.matches?.length || 0) > 0 || (staleBest.payload.standings?.length || 0) > 0)) {
          return res.json({
            ...staleBest.payload,
            standings: staleBest.payload.standings || staleBest.payload.fcfStandings || [],
            fcfStandings: staleBest.payload.fcfStandings || staleBest.payload.standings || [],
            goleadores: staleBest.payload.goleadores || staleBest.payload.fcfGoleadores || [],
            fcfGoleadores: staleBest.payload.fcfGoleadores || staleBest.payload.goleadores || [],
            stale: true,
            cachedAt: staleBest.timestamp,
            staleReason: 'Usando último dato válido guardado (FCF temporalmente no disponible)'
          });
        }
        const dirMatch =
          ALL_FCF_COMPETITIONS_DIRECTORY.find((d: any) => String(d.grupId) === String(grupId) && d.seasonId === activeTemporadaId) ||
          ALL_FCF_COMPETITIONS_DIRECTORY.find((d: any) => String(d.grupId) === String(grupId));
        if (dirMatch && Array.isArray(dirMatch.teams) && dirMatch.teams.length > 0) {
          pData = generateFallbackMatches(dirMatch.teams, grupId, seasonName, dirMatch.name || compName, dirMatch.groupName || groupName, dirMatch.competicioId || competicioId);
          clData = { data: generateFallbackStandings(dirMatch.teams, pData) };
          usedSyntheticFallback = true;
        }
      }

      // Extract all teams & escudos
      const teamsMap = new Map<string, any>();

      // Process Classification
      if (clData && Array.isArray(clData.data)) {
        for (const row of clData.data) {
          if (row.team && row.team.name) {
            const name = row.team.name.trim();
            const teamId = String(row.team.teamId || row.team.id || row.team.codequipo || name).trim();
            const clubId = String(row.team.clubId || row.team.codClub || row.team.codclub || row.team.CODCLUB || '').trim();
            const fullLogoUrl = formatFcfLogoUrl(row.team.logo || row.team.escudo || name);

            teamsMap.set(teamId, {
              id: teamId,
              codequipo: /^\d+$/.test(teamId) ? teamId : undefined,
              clubId: clubId || undefined,
              name: name,
              logoUrl: fullLogoUrl,
              escudo: fullLogoUrl,
              points: parseInt(row.points || '0'),
              played: parseInt(row.played || '0'),
              won: parseInt(row.won || '0'),
              drawn: parseInt(row.drawn || '0'),
              lost: parseInt(row.lost || '0'),
              goalsFor: parseInt(row.goalsFor || '0'),
              goalsAgainst: parseInt(row.goalsAgainst || '0'),
              position: parseInt(row.position || '0'),
              playersMap: new Map<string, any>()
            });
          }
        }
      }

      // Process Equips (Teams, Players, Staff)
      if (Array.isArray(eqData)) {
        for (const eq of eqData) {
          const teamName = (eq.nombre_equipo || eq.name || eq.nombre || eq.label || '').trim();
          const teamId = String(eq.codequipo || eq.id || eq.teamId || eq.value || teamName).trim();
          if (!teamName) continue;

          let teamObj = teamsMap.get(teamId);
          if (!teamObj) {
            // Try strict team matching so Ripoll never collides with Ripollet or Team A with Team B
            for (const t of teamsMap.values()) {
              if (isSameTeamStrict(t.name, teamName, t.id, teamId)) {
                teamObj = t;
                break;
              }
            }
          }

          const logoUrl = formatFcfLogoUrl(eq.escudo || eq.logo || teamName);
          const clubId = String(eq.codclub || eq.clubId || eq.CODCLUB || '');

          if (!teamObj) {
            teamObj = {
              id: teamId,
              name: teamName,
              clubId,
              logoUrl,
              escudo: logoUrl,
              playersMap: new Map<string, any>(),
              technicalStaff: []
            };
            teamsMap.set(teamId, teamObj);
          } else {
            if (clubId && !teamObj.clubId) teamObj.clubId = clubId;
            if (logoUrl && !teamObj.logoUrl) {
              teamObj.logoUrl = logoUrl;
              teamObj.escudo = logoUrl;
            }
          }

          // Process players and technical staff across all seasons with canonical deduplication
          const rawPlayers = eq.players || eq.jugadors || eq.jugadores || [];
          if (Array.isArray(rawPlayers) && rawPlayers.length > 0) {
            if (!teamObj.playersMap) teamObj.playersMap = new Map<string, any>();
            for (const p of rawPlayers) {
              const pName = (p.NOMBRE || p.nombre || p.nom || p.label || '').trim();
              if (!pName) continue;
              const pKey = pName.toLowerCase();
              const resolvedPid = resolveServerPlayerFcfId(p.id || p.codjugador || p.idjugador || p.id_jugador, pName);
              if (!teamObj.playersMap.has(pKey)) {
                teamObj.playersMap.set(pKey, {
                  id: resolvedPid,
                  idFcf: resolvedPid,
                  idjugador: resolvedPid,
                  name: pName,
                  number: p.DORSAL || (p.dorsal && p.dorsal !== '0' ? parseInt(p.dorsal) : undefined),
                  dorsal: String(p.DORSAL || p.dorsal || ''),
                  isGoalkeeper: p.POSICION === 'Porter' || p.POSICION === 'Portera' || p.portero === 1 || p.portero === '1',
                  isCaptain: p.capitan === 1 || p.capitan === '1',
                  position: (p.POSICION === 'Porter' || p.POSICION === 'Portera' || p.portero === 1) ? 'GK' : 'ALA'
                });
              }
            }
          }

          const rawStaff = eq.tecnicos || eq.tecnics || eq.technicalStaff || [];
          if (Array.isArray(rawStaff) && rawStaff.length > 0) {
            if (!teamObj.technicalStaff) teamObj.technicalStaff = [];
            for (const s of rawStaff) {
              const sName = (s.NOMBRE || s.nombre || s.nom || '').trim();
              if (!sName) continue;
              const role = s.tipo_nombre || s.cargo || s.carrec || s.tipo_licencia || 'Entrenador';
              const staffKey = normalizePersonKeyServer(sName);
              if (!teamObj.technicalStaff.some((st: any) => normalizePersonKeyServer(st.name) === staffKey)) {
                teamObj.technicalStaff.push({ name: sName, role });
              }
            }
          }
        }
      }

      // Process Kits - Match by both numeric ID and name for maximum reliability
      if (Array.isArray(kitsData)) {
        for (const k of kitsData) {
          const kitTeamId = String(k.CODEQUIPO || k.codequipo || k.teamId || '').trim();
          const kitTeamName = (k.NOMBRE_EQUIPO || k.nombre_equipo || '').trim();

          if (!kitTeamId && !kitTeamName) continue;

          // 1. Try match by ID
          if (kitTeamId) {
            const teamObj = teamsMap.get(kitTeamId);
            if (teamObj) {
              if (!teamObj.kits) teamObj.kits = [];
              teamObj.kits.push(k);
              continue;
            }
          }

          // 2. Fallback to strict name match if ID fails or is missing
          if (kitTeamName) {
            for (const t of teamsMap.values()) {
              if (isSameTeamStrict(t.name, kitTeamName)) {
                if (!t.kits) t.kits = [];
                t.kits.push(k);
              }
            }
          }
        }
        for (const t of teamsMap.values()) {
          if (Array.isArray(t.kits) && t.kits.length > 0) {
            t.kits = normalizeFcfKitsListServer(t.kits);
          }
        }
      }

      // Process Matches (Jornadas)
      const normalizedMatches: any[] = [];
      const actasToFetch: Array<{ codActa: string; isClosed: boolean }> = [];

      const partidosMap = extractPartidosMap(pData);
      if (Object.keys(partidosMap).length > 0) {
        for (const [jornadaKey, jMatches] of Object.entries(partidosMap)) {
          if (Array.isArray(jMatches)) {
            for (const m of jMatches) {
              if (!competicioId && (m.CODCOMPETICION || m.CODIGO_COMPETICION || m.CODCOMP)) {
                competicioId = String(m.CODCOMPETICION || m.CODIGO_COMPETICION || m.CODCOMP);
              }
              const rawHome = (m.NOMBRE_CASA || m.equip_local || m.CASA || '').trim();
              const rawAway = (m.NOMBRE_FUERA || m.equip_visitant || m.FUERA || '').trim();
              if (!rawHome && !rawAway) continue;

              const isHomeRest = Boolean(rawHome && /descans|bye/i.test(rawHome));
              const isAwayRest = Boolean(rawAway && /descans|bye/i.test(rawAway));
              const isExplicitRestFlag = String(m.descansa) === '1' || m.descansa === true || String(m.descanso) === '1' || m.descanso === true || m.isRest === true;
              const isRest = isExplicitRestFlag || isHomeRest || isAwayRest;

              if (isRest) {
                const restingTeamName = isHomeRest ? (isAwayRest ? '' : rawAway) : (isAwayRest ? rawHome : (rawHome || rawAway));
                if (!restingTeamName || /descans|bye/i.test(restingTeamName)) continue;

                const parsedDt = parseFcfDateToIso(m.FECHA || m.COMIENZO1 || m.FECHA_JORNADA, m.COMIENZO1);
                const restRoundNum = parseInt(m.JORNADA || jornadaKey) || 1;
                let finalRestDate = parsedDt.date;
                if (!finalRestDate && seasonName === '2026-2027') {
                  const officialDates2627 = [
                    '2026-10-04', '2026-10-18', '2026-10-25',
                    '2026-11-08', '2026-11-15', '2026-11-22', '2026-11-29',
                    '2026-12-13', '2026-12-20',
                    '2027-01-17', '2027-01-24',
                    '2027-02-07', '2027-02-14', '2027-02-28',
                    '2027-03-07', '2027-03-21',
                    '2027-04-11', '2027-04-18',
                    '2027-04-25', '2027-05-09', '2027-05-16', '2027-05-23'
                  ];
                  if (restRoundNum >= 1 && restRoundNum <= officialDates2627.length) {
                    finalRestDate = officialDates2627[restRoundNum - 1];
                  } else if (restRoundNum > officialDates2627.length) {
                    const base = new Date(`${officialDates2627[officialDates2627.length - 1]}T12:00:00Z`);
                    base.setUTCDate(base.getUTCDate() + (restRoundNum - officialDates2627.length) * 7);
                    finalRestDate = base.toISOString().split('T')[0];
                  }
                }

                normalizedMatches.push({
                  id: String(m.CODACTA || `match_rest_${jornadaKey}_${restingTeamName}`),
                  jornada: restRoundNum,
                  jornadaTitle: `Jornada ${m.JORNADA || jornadaKey}`,
                  homeTeamName: restingTeamName,
                  awayTeamName: '',
                  isRestDay: true,
                  status: 'REST',
                  homeScore: undefined,
                  awayScore: undefined,
                  date: finalRestDate,
                  time: '',
                  venue: '',
                  codActa: null,
                  isClosed: false
                });
                continue;
              }

              const homeName = rawHome;
              const awayName = rawAway;

              const homeLogo = formatFcfLogoUrl(m.ESCUDO_CASA || homeName);
              const awayLogo = formatFcfLogoUrl(m.ESCUDO_FUERA || awayName);
              const campo = (m.CAMPO || '').trim();
              const codActa = String(m.CODACTA || m.codi_acta || '');

              const isPostponed = String(m.ESTADO) === '3' || 
                                  String(m.SUSPENDIDO) === '1' || 
                                  String(m.APLAZADO) === '1' ||
                                  /ajornat|susp[eè]s|posposat|aplazad/i.test(String(m.OBSERVACIONES || '')) ||
                                  /ajornat|susp[eè]s|posposat|aplazad/i.test(String(m.ESTADO_ACTA || ''));

              const hasValidScore = (m.GOLES_CASA !== null && m.GOLES_CASA !== undefined && m.GOLES_CASA !== '') &&
                                    (m.GOLES_FUERA !== null && m.GOLES_FUERA !== undefined && m.GOLES_FUERA !== '');

              const isClosed = !isPostponed && (hasValidScore || String(m.ESTADO) === '1' || String(m.CERRADA) === '1');

              if (codActa) {
                actasToFetch.push({ codActa, isClosed });
              }

              // Register teams if not in classification
              const homeId = String(m.CODEQUIPO_CASA || homeName).trim();
              const awayId = String(m.CODEQUIPO_FUERA || awayName).trim();

              const findTeamObj = (tId: string, tName: string) => {
                if (teamsMap.has(tId)) return teamsMap.get(tId);
                for (const t of teamsMap.values()) {
                  if (t.name.toLowerCase() === tName.toLowerCase()) {
                    return t;
                  }
                }
                return null;
              };

              const homeClubId = m.CODCLUB_CASA ? String(m.CODCLUB_CASA) : '';
              const awayClubId = m.CODCLUB_FUERA ? String(m.CODCLUB_FUERA) : '';

              const homeTeamObj = findTeamObj(homeId, homeName);
              if (!homeTeamObj) {
                teamsMap.set(homeId, {
                  id: homeId,
                  name: homeName,
                  clubId: homeClubId,
                  logoUrl: homeLogo,
                  escudo: homeLogo,
                  venue: campo,
                  playersMap: new Map<string, any>()
                });
              } else {
                if (homeClubId && !homeTeamObj.clubId) homeTeamObj.clubId = homeClubId;
                if (homeLogo && !homeTeamObj.logoUrl) {
                  homeTeamObj.logoUrl = homeLogo;
                  homeTeamObj.escudo = homeLogo;
                }
                if (campo && !homeTeamObj.venue) homeTeamObj.venue = campo;
                if (homeId && homeTeamObj.id !== homeId) {
                  teamsMap.delete(homeTeamObj.id);
                  homeTeamObj.id = homeId;
                  teamsMap.set(homeId, homeTeamObj);
                }
              }

              const awayTeamObj = findTeamObj(awayId, awayName);
              if (!awayTeamObj) {
                teamsMap.set(awayId, {
                  id: awayId,
                  name: awayName,
                  clubId: awayClubId,
                  logoUrl: awayLogo,
                  escudo: awayLogo,
                  playersMap: new Map<string, any>()
                });
              } else {
                if (awayClubId && !awayTeamObj.clubId) awayTeamObj.clubId = awayClubId;
                if (awayLogo && !awayTeamObj.logoUrl) {
                  awayTeamObj.logoUrl = awayLogo;
                  awayTeamObj.escudo = awayLogo;
                }
                if (awayId && awayTeamObj.id !== awayId) {
                  teamsMap.delete(awayTeamObj.id);
                  awayTeamObj.id = awayId;
                  teamsMap.set(awayId, awayTeamObj);
                }
              }

              let explicitTime = m.HORA || m.hora || m.hora_partit || m.horari || m.HORA_INICIO || m.HORA_PARTIT || m.COMIENZO_HORA || '';
              if (explicitTime === '00:00') explicitTime = '';
              const parsedDt = parseFcfDateToIso(m.FECHA || m.COMIENZO1 || m.FECHA_JORNADA, explicitTime || m.COMIENZO1);
              let matchTime = (parsedDt.time && parsedDt.time !== '00:00') ? parsedDt.time : (explicitTime || '');
              if (matchTime === '00:00') matchTime = '';

              let hScore = (m.GOLES_CASA !== null && m.GOLES_CASA !== undefined && m.GOLES_CASA !== '') ? m.GOLES_CASA :
                          ((m.GOLES_CASA1 !== null && m.GOLES_CASA1 !== undefined && m.GOLES_CASA1 !== '') ? m.GOLES_CASA1 :
                          ((m.goles_casa !== null && m.goles_casa !== undefined && m.goles_casa !== '') ? m.goles_casa :
                          ((m.goles_local !== null && m.goles_local !== undefined && m.goles_local !== '') ? m.goles_local : undefined)));

              let aScore = (m.GOLES_FUERA !== null && m.GOLES_FUERA !== undefined && m.GOLES_FUERA !== '') ? m.GOLES_FUERA :
                          ((m.GOLES_FUERA1 !== null && m.GOLES_FUERA1 !== undefined && m.GOLES_FUERA1 !== '') ? m.GOLES_FUERA1 :
                          ((m.goles_fuera !== null && m.goles_fuera !== undefined && m.goles_fuera !== '') ? m.goles_fuera :
                          ((m.goles_visitante !== null && m.goles_visitante !== undefined && m.goles_visitante !== '') ? m.goles_visitante : undefined)));

              if ((hScore === undefined || hScore === null || hScore === '' || aScore === undefined || aScore === null || aScore === '') && (m.RESULTAT || m.RESULTADO || m.resultat || m.resultado)) {
                const resStr = String(m.RESULTAT || m.RESULTADO || m.resultat || m.resultado).trim();
                const resMatch = resStr.match(/(\d+)\s*[-–—:]\s*(\d+)/);
                if (resMatch) {
                  hScore = resMatch[1];
                  aScore = resMatch[2];
                }
              }

              const roundNum = parseInt(m.JORNADA || jornadaKey) || 1;
              const matchHasValidScore = !isPostponed &&
                                    (hScore !== undefined && hScore !== null && hScore !== '' && !isNaN(Number(hScore))) &&
                                    (aScore !== undefined && aScore !== null && aScore !== '' && !isNaN(Number(aScore)));
              const homeScoreVal = matchHasValidScore ? parseInt(String(hScore)) : undefined;
              const awayScoreVal = matchHasValidScore ? parseInt(String(aScore)) : undefined;

              const matchIsClosed = !isPostponed && (String(m.ESTADO) === '1' || String(m.CERRADA) === '1' || matchHasValidScore);

              let finalMatchDate = parsedDt.date;
              // Only substitute calendar dates as a fallback if no date was provided by FCF
              if (!finalMatchDate && seasonName === '2026-2027') {
                const officialDates2627 = [
                  '2026-10-04', '2026-10-18', '2026-10-25',
                  '2026-11-08', '2026-11-15', '2026-11-22', '2026-11-29',
                  '2026-12-13', '2026-12-20',
                  '2027-01-17', '2027-01-24',
                  '2027-02-07', '2027-02-14', '2027-02-28',
                  '2027-03-07', '2027-03-21',
                  '2027-04-11', '2027-04-18',
                  '2027-04-25', '2027-05-09', '2027-05-16', '2027-05-23'
                ];
                if (roundNum >= 1 && roundNum <= officialDates2627.length) {
                  finalMatchDate = officialDates2627[roundNum - 1];
                } else if (roundNum > officialDates2627.length) {
                  const base = new Date(`${officialDates2627[officialDates2627.length - 1]}T12:00:00Z`);
                  base.setUTCDate(base.getUTCDate() + (roundNum - officialDates2627.length) * 7);
                  finalMatchDate = base.toISOString().split('T')[0];
                }
              }

              const matchUrlPath = normalizeFcfMatchUrlPath(m.MATCH_URL || m.matchUrl);
              if (codActa) {
                if (matchUrlPath) {
                  fcfActaUrlMap.set(codActa, matchUrlPath);
                  persistActaHintToDisk(codActa, { matchUrl: matchUrlPath, grupId, temporadaId });
                }
                recordActaMatchIdentity(codActa, {
                  homeTeamCode: m.CODEQUIPO_CASA ? String(m.CODEQUIPO_CASA) : undefined,
                  awayTeamCode: m.CODEQUIPO_FUERA ? String(m.CODEQUIPO_FUERA) : undefined,
                  homeClubCode: (m.CODCLUB_CASA || m.codClubCasa || m.CODCLUB) ? String(m.CODCLUB_CASA || m.codClubCasa || m.CODCLUB) : undefined,
                  awayClubCode: (m.CODCLUB_FUERA || m.codClubFuera || m.clubIdFuera) ? String(m.CODCLUB_FUERA || m.codClubFuera || m.clubIdFuera) : undefined,
                  homeTeamName: homeName,
                  awayTeamName: awayName,
                  grupId,
                  temporadaId,
                  matchUrl: matchUrlPath || undefined,
                });
              }
              normalizedMatches.push({
                id: String(m.CODACTA || `match_${jornadaKey}_${m.CODEQUIPO_CASA || homeName}_${m.CODEQUIPO_FUERA || awayName}`),
                jornada: roundNum,
                jornadaTitle: `Jornada ${m.JORNADA || jornadaKey}`,
                homeTeamName: homeName,
                awayTeamName: awayName,
                homeTeamCode: m.CODEQUIPO_CASA ? String(m.CODEQUIPO_CASA) : undefined,
                awayTeamCode: m.CODEQUIPO_FUERA ? String(m.CODEQUIPO_FUERA) : undefined,
                homeClubCode: (m.CODCLUB_CASA || m.codClubCasa || m.CODCLUB) ? String(m.CODCLUB_CASA || m.codClubCasa || m.CODCLUB) : undefined,
                awayClubCode: (m.CODCLUB_FUERA || m.codClubFuera || m.clubIdFuera) ? String(m.CODCLUB_FUERA || m.codClubFuera || m.clubIdFuera) : undefined,
                CODEQUIPO_CASA: m.CODEQUIPO_CASA ? String(m.CODEQUIPO_CASA) : undefined,
                CODEQUIPO_FUERA: m.CODEQUIPO_FUERA ? String(m.CODEQUIPO_FUERA) : undefined,
                CODCLUB_CASA: (m.CODCLUB_CASA || m.codClubCasa || m.CODCLUB) ? String(m.CODCLUB_CASA || m.codClubCasa || m.CODCLUB) : undefined,
                CODCLUB_FUERA: (m.CODCLUB_FUERA || m.codClubFuera || m.clubIdFuera) ? String(m.CODCLUB_FUERA || m.codClubFuera || m.clubIdFuera) : undefined,
                teamAId: homeId,
                teamBId: awayId,
                homeShield: homeLogo,
                awayShield: awayLogo,
                homeScore: homeScoreVal,
                awayScore: awayScoreVal,
                date: finalMatchDate,
                time: matchTime,
                venue: campo,
                codActa: codActa || null,
                matchUrl: matchUrlPath || undefined,
                officialActaUrl: matchUrlPath ? `https://www.fcf.cat/ca${matchUrlPath}` : undefined,
                isClosed: matchIsClosed,
                isPostponed: isPostponed,
                status: isPostponed ? 'POSTPONED' : ((matchIsClosed || matchHasValidScore) && homeScoreVal !== undefined && awayScoreVal !== undefined ? 'FINISHED' : 'SCHEDULED'),
                postponedReason: isPostponed ? (m.OBSERVACIONES || m.ESTADO_ACTA || m.MOTIVO || m.OBSERVACIONS || 'Aplazado por la federación') : undefined
              });
            }
          }
        }
      }

      // Enrich normalizedMatches from any cached club teams participating in this group AND matching season
      try {
        const knownGroupMatches: any[] = [];
        for (const clubObj of customClubsCache.values()) {
          if (!clubObj || !Array.isArray(clubObj.teams)) continue;
          if (clubObj.seasonYear && clubObj.seasonYear !== seasonName) continue;
          for (const t of clubObj.teams) {
            if (t.seasonYear && t.seasonYear !== seasonName) continue;
            if (!clubObj.seasonYear && !t.seasonYear && seasonName !== '2026-2027') continue;
            if (!Array.isArray(t.matches)) continue;
            for (const tm of t.matches) {
              if (String(tm.codGrupo) === String(grupId) || (groupName && String(tm.group).toLowerCase().includes(groupName.toLowerCase()))) {
                knownGroupMatches.push(tm);
              }
            }
          }
        }

        if (knownGroupMatches.length > 0) {
          for (const km of knownGroupMatches) {
            const hasScores = (km.homeScore !== undefined && km.homeScore !== null && km.homeScore !== '') &&
                              (km.awayScore !== undefined && km.awayScore !== null && km.awayScore !== '');
            const hScore = hasScores ? Number(km.homeScore) : undefined;
            const aScore = hasScores ? Number(km.awayScore) : undefined;

            const existingM = normalizedMatches.find((nm: any) => {
              if (km.codActa && (String(nm.codActa) === String(km.codActa) || String(nm.id) === String(km.codActa))) return true;
              if (km.jornada && nm.jornada && Number(km.jornada) === Number(nm.jornada)) {
                const cleanStr = (s: string) => (s || '').toLowerCase().replace(/,\s*club/g, '').replace(/["']/g, '').replace(/\s+[a-f]$/i, '').trim();
                const nmH = cleanStr(nm.homeTeamName);
                const nmA = cleanStr(nm.awayTeamName);
                const kmH = cleanStr(km.homeTeam);
                const kmA = cleanStr(km.awayTeam);
                if ((nmH && kmH && (nmH.includes(kmH) || kmH.includes(nmH))) ||
                    (nmA && kmA && (nmA.includes(kmA) || kmA.includes(nmA)))) {
                  return true;
                }
              }
              return false;
            });

            if (existingM) {
              if (hasScores) {
                existingM.homeScore = hScore;
                existingM.awayScore = aScore;
                existingM.status = 'FINISHED';
                existingM.isClosed = true;
              }
              if (km.codActa && !existingM.codActa) existingM.codActa = String(km.codActa);
              if (km.date) existingM.date = km.date;
              if (km.time && (!existingM.time || existingM.time === '')) existingM.time = km.time;
              if (km.venue && (!existingM.venue || existingM.venue === '')) existingM.venue = km.venue;
              if (existingM.codActa && existingM.isClosed && !actasToFetch.some(a => a.codActa === existingM.codActa)) {
                actasToFetch.push({ codActa: existingM.codActa, isClosed: true });
              }
            }
          }
        }
      } catch (e) {
        console.warn('Error enriching group matches from customClubsCache:', e);
      }

      // 3. Inspect actas for matches in the group (cached always applied; uncached only fetched when needed and throttled)
      if (actasToFetch.length > 0) {
        const uniqueActasMap = new Map<string, { codActa: string; isClosed: boolean }>();
        for (const a of actasToFetch) {
          if (a.codActa && !uniqueActasMap.has(String(a.codActa))) {
            uniqueActasMap.set(String(a.codActa), a);
          }
        }
        const dedupedActas = Array.from(uniqueActasMap.values());
        const cachedActas = dedupedActas.filter(a => fcfActasCache.has(String(a.codActa)));
        const uncachedActas = dedupedActas.filter(a => !fcfActasCache.has(String(a.codActa)));
        const closedUncached = uncachedActas.filter(a => a.isClosed);

        let uncachedSelected: typeof uncachedActas = [];
        if (!includeRosters) {
          // Fast group sync (from Competition Sync or Audit): apply cached actas only; Phase 3 downloads missing actas progressively on client
          uncachedSelected = [];
        } else {
          const rawPool = includeRosters
            ? (closedUncached.length > 0 ? closedUncached : uncachedActas)
            : closedUncached;
          const pool = [...rawPool].sort((a, b) => {
            const ma = normalizedMatches.find(m => String(m.codActa) === String(a.codActa));
            const mb = normalizedMatches.find(m => String(m.codActa) === String(b.codActa));
            return Number(mb?.jornada || 0) - Number(ma?.jornada || 0);
          });
          const maxCap = activeTemporadaId !== '22' && includeRosters ? 48 : (includeRosters ? 40 : 18);

          if (targetClubTeamId) {
            const teamMatchActas = pool.filter(a => {
              const nm = normalizedMatches.find(m => String(m.codActa) === String(a.codActa));
              return nm && (String(nm.homeTeamCode || nm.teamAId || '') === targetClubTeamId || String(nm.awayTeamCode || nm.teamBId || '') === targetClubTeamId);
            });
            const otherActas = pool.filter(a => !teamMatchActas.includes(a));
            uncachedSelected = [...teamMatchActas, ...otherActas].slice(0, maxCap);
          } else if (includeRosters) {
            // Spread selection across all teams so every team in past-season groups gets multiple actas
            const perTeamCounts = new Map<string, number>();
            const chosenCodes = new Set<string>();
            for (let roundPass = 0; roundPass < 3 && chosenCodes.size < maxCap; roundPass++) {
              for (const a of pool) {
                if (chosenCodes.size >= maxCap) break;
                if (chosenCodes.has(String(a.codActa))) continue;
                const nm = normalizedMatches.find(m => String(m.codActa) === String(a.codActa));
                const hKey = String(nm?.homeTeamCode || nm?.teamAId || nm?.homeTeamName || '');
                const aKey = String(nm?.awayTeamCode || nm?.teamBId || nm?.awayTeamName || '');
                if ((perTeamCounts.get(hKey) || 0) <= roundPass || (perTeamCounts.get(aKey) || 0) <= roundPass) {
                  chosenCodes.add(String(a.codActa));
                  uncachedSelected.push(a);
                  if (hKey) perTeamCounts.set(hKey, (perTeamCounts.get(hKey) || 0) + 1);
                  if (aKey) perTeamCounts.set(aKey, (perTeamCounts.get(aKey) || 0) + 1);
                }
              }
            }
            for (const a of pool) {
              if (uncachedSelected.length >= maxCap) break;
              if (!chosenCodes.has(String(a.codActa))) {
                chosenCodes.add(String(a.codActa));
                uncachedSelected.push(a);
              }
            }
          } else {
            uncachedSelected = pool.slice(0, maxCap);
          }
        }

        const selectedActas = [...cachedActas, ...uncachedSelected];
        const wafTripped = () => ((getWafState().consecutiveFcf202Count >= 3 && Date.now() - getWafState().lastFcf202At < 15000));
        const actaBatchSize = 2;

        for (let i = 0; i < selectedActas.length; i += actaBatchSize) {
          if (reqAbort.signal.aborted) break;
          const batch = selectedActas.slice(i, i + actaBatchSize);
          await Promise.allSettled(batch.map(async ({ codActa }) => {
            try {
              const matchedMeta = normalizedMatches.find(nm => String(nm.codActa) === String(codActa));
              const expectedSum = (
                matchedMeta &&
                matchedMeta.homeScore !== undefined &&
                matchedMeta.awayScore !== undefined
              ) ? (Number(matchedMeta.homeScore) + Number(matchedMeta.awayScore)) : 0;

              let aData = fcfActasCache.get(String(codActa));
              if (aData && !isActaCompleteServer(aData, expectedSum)) {
                aData = undefined;
              }
              if (!aData) {
                if (wafTripped() || reqAbort.signal.aborted) return;
                const ssrActa = await fetchActaFromWebSsr(String(codActa), reqAbort.signal, {
                  matchUrl: matchedMeta?.matchUrl,
                  grupId,
                  temporadaId
                });
                aData = ssrActa?.data || ssrActa;
                if (!aData && !wafTripped() && !reqAbort.signal.aborted) {
                  const rawActa = await safeFetchFcf<any>(`https://www.fcf.cat/api/acta/${encodeURIComponent(codActa)}`, null, 7000, reqAbort.signal);
                  aData = rawActa?.data || rawActa;
                }
                if (aData) {
                  fcfActasCache.set(String(codActa), aData);
                  persistClosedActaToDisk(String(codActa), aData);
                }
              }
              if (!aData) return;

              // Verify acta season date matches target seasonName so cached/redirected actas never mix seasons
              const actaMetaObj = aData.partido || aData.acta || aData.info || aData;
              const actaSeason = extractSeasonYearFromDateServer(actaMetaObj?.FECHA || actaMetaObj?.COMIENZO1 || aData?.FECHA);
              if (actaSeason && actaSeason !== seasonName) {
                return;
              }

            const localName = (aData.equipo_local?.NOMBRE_EQUIPO || aData.equipo_local?.nombre || aData.equipo_local?.label || '').trim();
            const visName = (aData.equipo_visitante?.NOMBRE_EQUIPO || aData.equipo_visitante?.nombre || aData.equipo_visitante?.label || '').trim();
            const localCode = String(aData.equipo_local?.CODEQUIPO || aData.CODEQUIPO_CASA || matchedMeta?.homeTeamCode || '').trim();
            const visCode = String(aData.equipo_visitante?.CODEQUIPO || aData.CODEQUIPO_FUERA || matchedMeta?.awayTeamCode || '').trim();

            const getTeamFromMap = (tName: string, tCode?: string) => {
              if (tCode && tCode !== '0') {
                const direct = teamsMap.get(tCode);
                if (direct) return direct;
                for (const t of teamsMap.values()) {
                  if (String(t.codequipo || t.id || '') === tCode) return t;
                }
              }
              if (!tName) return null;
              for (const t of teamsMap.values()) {
                if (isSameTeamStrict(t.name, tName)) {
                  return t;
                }
              }
              return null;
            };

            const localTeam = (localName || localCode) ? getTeamFromMap(localName, localCode) : null;
            const visTeam = (visName || visCode) ? getTeamFromMap(visName, visCode) : null;

            // Local Players
            if (localTeam && Array.isArray(aData.jugadores_equipo_local)) {
              for (const p of aData.jugadores_equipo_local) {
                const name = (p.nombre || p.nom || p.label || p.NOMBRE || '').trim();
                if (!name) continue;
                const pDorsal = String(p.dorsal || '').trim();
                const pCargo = String(p.cargo || p.posicion || p.posicio || p.rol || p.tipo_nombre || '').trim();
                const staffCheck = detectTechnicalStaffRoleServer(name, pCargo);
                if (pDorsal === '0' || staffCheck.isStaff) {
                  if (!localTeam.technicalStaff) localTeam.technicalStaff = [];
                  const staffClean = formatPlayerDisplayNameServer(staffCheck.cleanName || name);
                  if (staffClean && staffClean.length >= 2 && !localTeam.technicalStaff.some((s: any) => s.name?.toLowerCase() === staffClean.toLowerCase())) {
                    localTeam.technicalStaff.push({
                      id: String(p.id || 'ts_' + Math.random().toString(36).substr(2, 7)),
                      name: staffClean,
                      role: staffCheck.role || 'Cuerpo Técnico'
                    });
                  }
                  continue;
                }
                const fmtName = formatPlayerDisplayNameServer(name);
                const pKey = fmtName.toLowerCase();
                const resolvedPid = resolveServerPlayerFcfId(p.id || p.codjugador || p.idjugador || p.id_jugador, fmtName);
                if (!localTeam.playersMap.has(pKey)) {
                  localTeam.playersMap.set(pKey, {
                    id: resolvedPid,
                    idFcf: resolvedPid,
                    idjugador: resolvedPid,
                    name: fmtName,
                    number: p.dorsal && p.dorsal !== '0' ? parseInt(p.dorsal) : undefined,
                    dorsal: p.dorsal || '',
                    isGoalkeeper: p.portero === 1 || p.portero === '1',
                    isCaptain: p.capitan === 1 || p.capitan === '1',
                    isStarter: p.titular === 1 || p.titular === '1',
                    position: (p.portero === 1 || p.portero === '1') ? 'GK' : 'ALA'
                  });
                } else if (!localTeam.playersMap.get(pKey).number && p.dorsal && p.dorsal !== '0') {
                  localTeam.playersMap.get(pKey).number = parseInt(p.dorsal);
                  localTeam.playersMap.get(pKey).dorsal = p.dorsal;
                }
              }
            }

            // Visitor Players
            if (visTeam && Array.isArray(aData.jugadores_equipo_visitante)) {
              for (const p of aData.jugadores_equipo_visitante) {
                const name = (p.nombre || p.nom || p.label || p.NOMBRE || '').trim();
                if (!name) continue;
                const pDorsal = String(p.dorsal || '').trim();
                const pCargo = String(p.cargo || p.posicion || p.posicio || p.rol || p.tipo_nombre || '').trim();
                const staffCheck = detectTechnicalStaffRoleServer(name, pCargo);
                if (pDorsal === '0' || staffCheck.isStaff) {
                  if (!visTeam.technicalStaff) visTeam.technicalStaff = [];
                  const staffClean = formatPlayerDisplayNameServer(staffCheck.cleanName || name);
                  if (staffClean && staffClean.length >= 2 && !visTeam.technicalStaff.some((s: any) => s.name?.toLowerCase() === staffClean.toLowerCase())) {
                    visTeam.technicalStaff.push({
                      id: String(p.id || 'ts_' + Math.random().toString(36).substr(2, 7)),
                      name: staffClean,
                      role: staffCheck.role || 'Cuerpo Técnico'
                    });
                  }
                  continue;
                }
                const fmtName = formatPlayerDisplayNameServer(name);
                const pKey = fmtName.toLowerCase();
                const resolvedPid = resolveServerPlayerFcfId(p.id || p.codjugador || p.idjugador || p.id_jugador, fmtName);
                if (!visTeam.playersMap.has(pKey)) {
                  visTeam.playersMap.set(pKey, {
                    id: resolvedPid,
                    idFcf: resolvedPid,
                    idjugador: resolvedPid,
                    name: fmtName,
                    number: p.dorsal && p.dorsal !== '0' ? parseInt(p.dorsal) : undefined,
                    dorsal: p.dorsal || '',
                    isGoalkeeper: p.portero === 1 || p.portero === '1',
                    isCaptain: p.capitan === 1 || p.capitan === '1',
                    isStarter: p.titular === 1 || p.titular === '1',
                    position: (p.portero === 1 || p.portero === '1') ? 'GK' : 'ALA'
                  });
                } else if (!visTeam.playersMap.get(pKey).number && p.dorsal && p.dorsal !== '0') {
                  visTeam.playersMap.get(pKey).number = parseInt(p.dorsal);
                  visTeam.playersMap.get(pKey).dorsal = p.dorsal;
                }
              }
            }

            // Attach full match line-ups, starters, events, referee, coaching staff AND impute status/scores from acta
            const targetMatch = normalizedMatches.find(m => String(m.codActa) === String(codActa) || String(m.id) === String(codActa));
            if (targetMatch) {
              const pInfo = aData.partido || aData.acta || aData.info || aData;
              const actaEstado = String(pInfo?.ESTADO ?? aData.ESTADO ?? '').trim();
              const actaCerrada = String(pInfo?.CERRADA ?? aData.CERRADA ?? '').trim();
              const actaAplazado = String(pInfo?.APLAZADO ?? aData.APLAZADO ?? '').trim();
              const actaEstadoStr = String(pInfo?.ESTADO_ACTA ?? aData.ESTADO_ACTA ?? pInfo?.OBSERVACIONES ?? '').toLowerCase();

              const rawGolesCasa = pInfo?.GOLES_CASA ?? aData.equipo_local?.GOLES ?? aData.GOLES_CASA;
              const rawGolesFuera = pInfo?.GOLES_FUERA ?? aData.equipo_visitante?.GOLES ?? aData.GOLES_FUERA;
              const hasActaGoals = (rawGolesCasa !== null && rawGolesCasa !== undefined && rawGolesCasa !== '' && !isNaN(Number(rawGolesCasa))) &&
                                   (rawGolesFuera !== null && rawGolesFuera !== undefined && rawGolesFuera !== '' && !isNaN(Number(rawGolesFuera)));
              const goalsArrayCountHome = Array.isArray(aData.goles_equipo_local) ? aData.goles_equipo_local.length : 0;
              const goalsArrayCountAway = Array.isArray(aData.goles_equipo_visitante) ? aData.goles_equipo_visitante.length : 0;

              const imputedPostponed = actaEstado === '3' || actaAplazado === '1' || /ajornat|susp[eè]s|aplazad/i.test(actaEstadoStr);
              const imputedFinished = !imputedPostponed && (actaCerrada === '1' || actaEstado === '1' || /finalitzat|cerrad|jugat/i.test(actaEstadoStr) || hasActaGoals || (goalsArrayCountHome + goalsArrayCountAway > 0));

              if (imputedPostponed) {
                targetMatch.status = 'POSTPONED';
                targetMatch.isPostponed = true;
                targetMatch.isClosed = false;
                targetMatch.homeScore = undefined;
                targetMatch.awayScore = undefined;
              } else if (imputedFinished) {
                targetMatch.status = 'FINISHED';
                targetMatch.isClosed = true;
                targetMatch.isPostponed = false;
                if (hasActaGoals) {
                  targetMatch.homeScore = Number(rawGolesCasa);
                  targetMatch.awayScore = Number(rawGolesFuera);
                } else if (targetMatch.homeScore === undefined || targetMatch.awayScore === undefined) {
                  targetMatch.homeScore = goalsArrayCountHome;
                  targetMatch.awayScore = goalsArrayCountAway;
                }
              }
              const lineupDetailsA: any[] = [];
              const lineupA: string[] = [];
              const initialLineupA: string[] = [];
              if (Array.isArray(aData.jugadores_equipo_local)) {
                for (const p of aData.jugadores_equipo_local) {
                  const name = (p.nombre || p.nom || p.label || p.NOMBRE || '').trim();
                  if (!name) continue;
                  const pid = String(p.id || p.codjugador || name);
                  const isGK = p.portero === 1 || p.portero === '1';
                  const isStarter = p.titular === 1 || p.titular === '1';
                  const isCap = p.capitan === 1 || p.capitan === '1';
                  lineupA.push(pid);
                  if (isStarter) initialLineupA.push(pid);
                  lineupDetailsA.push({
                    id: pid,
                    name,
                    dorsal: p.dorsal || '',
                    number: p.dorsal && p.dorsal !== '0' ? parseInt(p.dorsal) : undefined,
                    isGoalkeeper: isGK,
                    isStarter,
                    isCaptain: isCap
                  });
                }
              }

              const lineupDetailsB: any[] = [];
              const lineupB: string[] = [];
              const initialLineupB: string[] = [];
              if (Array.isArray(aData.jugadores_equipo_visitante)) {
                for (const p of aData.jugadores_equipo_visitante) {
                  const name = (p.nombre || p.nom || p.label || p.NOMBRE || '').trim();
                  if (!name) continue;
                  const pid = String(p.id || p.codjugador || name);
                  const isGK = p.portero === 1 || p.portero === '1';
                  const isStarter = p.titular === 1 || p.titular === '1';
                  const isCap = p.capitan === 1 || p.capitan === '1';
                  lineupB.push(pid);
                  if (isStarter) initialLineupB.push(pid);
                  lineupDetailsB.push({
                    id: pid,
                    name,
                    dorsal: p.dorsal || '',
                    number: p.dorsal && p.dorsal !== '0' ? parseInt(p.dorsal) : undefined,
                    isGoalkeeper: isGK,
                    isStarter,
                    isCaptain: isCap
                  });
                }
              }

              let referee = '';
              if (Array.isArray(aData.arbitros) && aData.arbitros.length > 0) {
                referee = aData.arbitros.map((a: any) => a.nombre_arbitro || a.nombre || '').filter(Boolean).join(', ');
              }

              const staffParts: string[] = [];
              const localTec = aData.tecnicos_equipo_local || aData.tecnics_local || [];
              if (Array.isArray(localTec)) {
                const locTec = localTec.map((t: any) => `${t.nombre || t.nom || t.label || ''} (${t.tipo_nombre || t.tipus || 'Local'})`).filter(Boolean).join(', ');
                if (locTec) staffParts.push(`Local: ${locTec}`);
              }
              const visTecData = aData.tecnicos_equipo_visitante || aData.tecnics_visitant || [];
              if (Array.isArray(visTecData)) {
                const visTec = visTecData.map((t: any) => `${t.nombre || t.nom || t.label || ''} (${t.tipo_nombre || t.tipus || 'Vis'})`).filter(Boolean).join(', ');
                if (visTec) staffParts.push(`Visitant: ${visTec}`);
              }
              const coachingStaff = staffParts.join(' | ');

              const events: any[] = [];
              const gLocList = Array.isArray(aData.goles_equipo_local) && aData.goles_equipo_local.length > 0
                ? aData.goles_equipo_local
                : (Array.isArray(aData.goles) ? aData.goles.filter((g: any) => !(g.equipo === 'visitante' || g.equipo === '2' || g.team === 'away')) : []);
              const gVisList = Array.isArray(aData.goles_equipo_visitante) && aData.goles_equipo_visitante.length > 0
                ? aData.goles_equipo_visitante
                : (Array.isArray(aData.goles) ? aData.goles.filter((g: any) => (g.equipo === 'visitante' || g.equipo === '2' || g.team === 'away')) : []);
              for (const g of gLocList) {
                const min = parseInt(g.minuto || g.minut || '0');
                events.push({
                  id: `ev_g_${targetMatch.id}_${Math.random().toString(36).substr(2, 6)}`,
                  matchId: targetMatch.id,
                  type: 'GOAL',
                  playerId: String(g.id_jugador || ''),
                  playerName: (g.nombre_jugador || g.jugador || g.playerName || '').trim(),
                  minute: min,
                  period: min > 20 ? 2 : 1,
                  timestamp: min * 60,
                  teamSide: 'local',
                  teamId: localTeam?.id || ''
                });
              }
              for (const g of gVisList) {
                const min = parseInt(g.minuto || g.minut || '0');
                events.push({
                  id: `ev_g_${targetMatch.id}_${Math.random().toString(36).substr(2, 6)}`,
                  matchId: targetMatch.id,
                  type: 'GOAL',
                  playerId: String(g.id_jugador || ''),
                  playerName: (g.nombre_jugador || g.jugador || g.playerName || '').trim(),
                  minute: min,
                  period: min > 20 ? 2 : 1,
                  timestamp: min * 60,
                  teamSide: 'away',
                  teamId: visTeam?.id || ''
                });
              }
              if (Array.isArray(aData.tarjetas_equipo_local)) {
                for (const c of aData.tarjetas_equipo_local) {
                  const min = parseInt(c.minuto || '0');
                  events.push({
                    id: `ev_c_${targetMatch.id}_${Math.random().toString(36).substr(2, 6)}`,
                    matchId: targetMatch.id,
                    type: c.tipo_tarjeta === '200' ? 'RED_CARD' : 'YELLOW_CARD',
                    playerId: String(c.id_jugador || ''),
                    playerName: (c.nombre_jugador || '').trim(),
                    minute: min,
                    period: min > 20 ? 2 : 1,
                    timestamp: min * 60,
                    teamSide: 'local',
                    teamId: localTeam?.id || ''
                  });
                }
              }
              if (Array.isArray(aData.tarjetas_equipo_visitante)) {
                for (const c of aData.tarjetas_equipo_visitante) {
                  const min = parseInt(c.minuto || '0');
                  events.push({
                    id: `ev_c_${targetMatch.id}_${Math.random().toString(36).substr(2, 6)}`,
                    matchId: targetMatch.id,
                    type: c.tipo_tarjeta === '200' ? 'RED_CARD' : 'YELLOW_CARD',
                    playerId: String(c.id_jugador || ''),
                    playerName: (c.nombre_jugador || '').trim(),
                    minute: min,
                    period: min > 20 ? 2 : 1,
                    timestamp: min * 60,
                    teamSide: 'away',
                    teamId: visTeam?.id || ''
                  });
                }
              }

              const rivalNames = (aData.jugadores_equipo_visitante || []).map((p: any) => {
                const num = p.dorsal ? `#${p.dorsal} ` : '';
                return `${num}${p.nombre || p.nom || ''}`;
              }).filter(Boolean).join(', ');

              targetMatch.lineupA = lineupA;
              targetMatch.lineupB = lineupB;
              targetMatch.initialLineupA = initialLineupA;
              targetMatch.initialLineupB = initialLineupB;
              targetMatch.lineupDetailsA = lineupDetailsA;
              targetMatch.lineupDetailsB = lineupDetailsB;
              targetMatch.referee = referee;
              targetMatch.coachingStaff = coachingStaff;
              targetMatch.rivalLineupText = rivalNames;
              targetMatch.events = events;
              applyActaDataToMatch(targetMatch, aData);
            }
            } catch (e) {}
          }));
        }
      }

      // Enrich teams with official FCF registration roster for all seasons, falling back to Web SSR with temporadaId when API returns stale/empty data
      const teamsToEnrichOfficial = (!includeRosters || fromAudit)
        ? []
        : Array.from(teamsMap.values()).filter(t => {
            const teamCodeToUse = String(t.codequipo || t.id || '').trim();
            const clubIdToUse = String(t.clubId || t.fcfClubId || '').trim();
            return Boolean(clubIdToUse && /^\d+$/.test(teamCodeToUse));
          });
      if (teamsToEnrichOfficial.length > 0 && !reqAbort.signal.aborted) {
        const enrichBatchSize = 4;
        for (let i = 0; i < teamsToEnrichOfficial.length; i += enrichBatchSize) {
          if (reqAbort.signal.aborted) break;
          const batch = teamsToEnrichOfficial.slice(i, i + enrichBatchSize);
          await Promise.allSettled(batch.map(async (t) => {
            try {
              if (reqAbort.signal.aborted) return;
              const clubIdToUse = String(t.clubId || t.fcfClubId || '15788').trim();
              const teamCodeToUse = String(t.codequipo || t.id || '').trim();
              if (!teamCodeToUse) return;
              let tRes = await safeFetchFcf<any>(`https://www.fcf.cat/api/clubs/${encodeURIComponent(clubIdToUse)}/team/${encodeURIComponent(teamCodeToUse)}?temporadaId=${encodeURIComponent(temporadaId)}`, null, 7000, reqAbort.signal);
              if ((!tRes?.data?.players || !Array.isArray(tRes.data.players) || tRes.data.players.length === 0) && !reqAbort.signal.aborted) {
                const ssrTeam = await fetchClubTeamRosterFromWebSsr(clubIdToUse, teamCodeToUse, temporadaId);
                if (ssrTeam?.data?.players && ssrTeam.data.players.length > 0) {
                  tRes = ssrTeam;
                }
              }
              if (tRes?.data?.players && Array.isArray(tRes.data.players)) {
                if (!t.playersMap) t.playersMap = new Map<string, any>();
                const existingByDedupKey = new Map<string, string>();
                for (const [k, v] of t.playersMap.entries()) {
                  const dk = generatePlayerDeduplicationKeyServer(v.name || k);
                  if (dk) existingByDedupKey.set(dk, k);
                }
                for (const p of tRes.data.players) {
                  const rawComposite = [p.NOMBRE || p.nombre || p.nom || p.name || '', p.APELLIDO1 || '', p.APELLIDO2 || ''].filter(Boolean).join(' ').trim();
                  if (!rawComposite) continue;
                  const staffCheck = detectTechnicalStaffRoleServer(rawComposite, String(p.POSICION || p.posicio || p.cargo || ''));
                  if (staffCheck.isStaff) continue;
                  const fmtName = formatPlayerDisplayNameServer(rawComposite);
                  const dedupKey = generatePlayerDeduplicationKeyServer(fmtName);
                  const existingMapKey = existingByDedupKey.get(dedupKey);
                  const resolvedPid = resolveServerPlayerFcfId(p.id || p.idjugador || p.id_jugador || p.codjugador || p.codigo_jugador, fmtName);
                  const rawDorsal = String(p.DORSAL ?? p.dorsal ?? '').trim();
                  const isGK = p.POSICION === 'Porter' || p.POSICION === 'Portera' || p.posicio === 'Porter' || p.posicio === 'Portera' || p.portero === 1 || p.portero === '1';

                  if (existingMapKey && t.playersMap.has(existingMapKey)) {
                    const ex = t.playersMap.get(existingMapKey);
                    if (resolvedPid && /^\d{4,20}$/.test(resolvedPid)) {
                      ex.id = resolvedPid;
                      ex.idFcf = resolvedPid;
                      ex.idjugador = resolvedPid;
                    }
                    if (!ex.number && rawDorsal && rawDorsal !== '0') {
                      ex.number = parseInt(rawDorsal, 10);
                      ex.dorsal = rawDorsal;
                    }
                    if (isGK) {
                      ex.isGoalkeeper = true;
                      ex.position = 'GK';
                    }
                  } else {
                    const pKey = fmtName.toLowerCase();
                    t.playersMap.set(pKey, {
                      id: resolvedPid,
                      idFcf: resolvedPid,
                      idjugador: resolvedPid,
                      name: fmtName,
                      number: rawDorsal && rawDorsal !== '0' ? parseInt(rawDorsal, 10) : undefined,
                      dorsal: rawDorsal && rawDorsal !== '0' ? rawDorsal : '',
                      isGoalkeeper: isGK,
                      isCaptain: p.capitan === 1 || p.capitan === '1',
                      position: isGK ? 'GK' : 'ALA'
                    });
                    if (dedupKey) existingByDedupKey.set(dedupKey, pKey);
                  }
                }
              }
            } catch (e) {}
          }));
        }
      }

      const dirMatch =
        ALL_FCF_COMPETITIONS_DIRECTORY.find((d: any) => String(d.grupId) === String(grupId) && d.seasonId === activeTemporadaId) ||
        ALL_FCF_COMPETITIONS_DIRECTORY.find((d: any) => String(d.grupId) === String(grupId));
      if (dirMatch) {
        if ((compName === 'Competición FCF' || !compName) && dirMatch.name) {
          compName = dirMatch.name;
        }
        if ((groupName === 'Grup Únic' || !groupName) && dirMatch.groupName) {
          groupName = dirMatch.groupName;
        }
      }

      const compCategory = normalizeCategoryName(compName || groupName);
      const tournamentStage = /fase\s+pr[eè]via/i.test(compName) 
        ? 'Fase Prèvia' 
        : (/fase\s+classificat[oò]ria/i.test(compName) ? 'Fase Classificatòria' : undefined);
      const compDivision = extractCompetitiveDivision(compName, groupName) || '1a Divisió';

      // Resolve true territorial division (physical zone/region where matches are played)
      let terrDiv = dirMatch?.delegation ? `${dirMatch.delegation} (${dirMatch.delegation.slice(0, 3)}.)` : '';
      if (!terrDiv) {
        const terrInfo = extractTerritorialDivision({
          categoria_nombre: compCategory,
          nombre_equipo: compName,
          realGroups: [{ groupName, compName }]
        });
        terrDiv = (terrInfo.fullLabel && terrInfo.fullLabel !== 'Divisió Territorial') ? terrInfo.fullLabel : 'Girona (Gir.)';
      }

      // If official standings are empty, fallback to calculated standings
      if (!clData?.data || !Array.isArray(clData.data) || clData.data.length === 0) {
        const allTeamNames = Array.from(teamsMap.values()).map(t => t.name);
        const recalcStandings = generateFallbackStandings(allTeamNames, { '1': normalizedMatches.filter(m => m.status === 'FINISHED') });
        clData = { data: recalcStandings };
        for (const row of recalcStandings) {
          for (const t of teamsMap.values()) {
            if (t.name.toLowerCase().trim() === row.team.name.toLowerCase().trim()) {
              t.position = parseInt(row.position, 10);
              t.points = parseInt(row.points, 10);
              t.played = parseInt(row.played, 10);
              t.won = parseInt(row.won, 10);
              t.drawn = parseInt(row.drawn, 10);
              t.lost = parseInt(row.lost, 10);
              t.goalsFor = parseInt(row.goalsFor, 10);
              t.goalsAgainst = parseInt(row.goalsAgainst, 10);
            }
          }
        }
      }

      const normalizedCompetitionKits = normalizeFcfKitsListServer(kitsData, true);
      const compCanonicalCat = toCanonicalTeamCategoryServer(compName || compCategory || '');
      const compIsFemFlag = Boolean(
        /femeni|femení|femenin|dona|dones|chica|femenina/i.test(`${compName || ''} ${compCategory || ''} ${groupName || ''} ${dirMatch?.name || ''}`) ||
        /femenin/i.test(compCanonicalCat)
      );
      const lookupCachedTeamLetter = (code: string): string => {
        if (!code) return '';
        for (const clubObj of customClubsCache.values()) {
          if (!clubObj || !Array.isArray(clubObj.teams)) continue;
          const matched = clubObj.teams.find((ct: any) => String(ct.codequipo || ct.id || '') === code);
          if (matched) {
            const ltr = String(matched.letra_equipo || matched.letra || matched.letter || '').toUpperCase().trim();
            if (/^[A-F]$/.test(ltr)) return ltr;
          }
        }
        return '';
      };
      const teamsList = Array.from(teamsMap.values()).map(t => {
        const players = t.playersMap ? unifyAndDeduplicatePlayersServer(Array.from(t.playersMap.values())) : [];
        const tCodeStr = String(t.codequipo || t.id || '').trim();
        const tNameCat = toCanonicalTeamCategoryServer(t.name || '');
        const resolvedTeamCat = (compName && compCanonicalCat)
          ? compCanonicalCat
          : (tNameCat !== 'Senior' ? tNameCat : compCanonicalCat);
        const tIsFem = Boolean(compIsFemFlag || /femenin/i.test(resolvedTeamCat) || /\b(femeni|femení|femenin|femenina|dona|dones|noies)\b/i.test(t.name || ''));
        const rawLetter = String(t.letter || t.letra_equipo || t.letra || extractTeamLetter(t.name) || lookupCachedTeamLetter(tCodeStr) || '').toUpperCase().trim();
        const finalLetter = (rawLetter && /^[A-F]$/.test(rawLetter)) ? rawLetter : undefined;
        const rawFilteredKits = normalizedCompetitionKits.filter((k: any) => {
          const kCode = String(k.CODEQUIPO || k.codequipo || k.teamId || '').trim();
          if (tCodeStr && kCode && kCode !== '0') {
            return kCode === tCodeStr;
          }
          return Boolean(k.NOMBRE_EQUIPO && t.name && isSameTeamStrict(k.NOMBRE_EQUIPO, t.name));
        });
        const teamKits = (Array.isArray(t.kits) && t.kits.length > 0)
          ? normalizeFcfKitsListServer(t.kits)
          : (rawFilteredKits.length > 0
            ? normalizeFcfKitsListServer(rawFilteredKits)
            : getCachedClubTeamKitsServer(tCodeStr, t.name));
        return {
          id: t.id,
          codequipo: t.id,
          fcfTeamId: t.id,
          fcfTeamCode: t.id,
          fcfClubId: t.clubId || t.fcfClubId || '',
          fcfClubCode: t.clubId || t.fcfClubCode || '',
          fcfGroupId: grupId,
          grupId: grupId,
          fcfCompId: competicioId,
          competicioId: competicioId,
          temporadaId: temporadaId,
          seasonYear: seasonName,
          name: t.name,
          letter: finalLetter,
          letra_equipo: finalLetter,
          isFemenino: tIsFem,
          category: resolvedTeamCat,
          division: compDivision,
          logoUrl: t.logoUrl,
          escudo: t.escudo,
          venue: t.venue,
          points: t.points,
          played: t.played,
          won: t.won,
          drawn: t.drawn,
          lost: t.lost,
          goalsFor: t.goalsFor,
          goalsAgainst: t.goalsAgainst,
          position: t.position,
          playersCount: players.length,
          players: players,
          technicalStaff: t.technicalStaff || [],
          kits: teamKits
        };
      });

      let recoveredFromStaleFull = false;
      if (normalizedMatches.length === 0) {
        const staleFallback = findBestStaleFullOrSync();
        if (staleFallback?.payload?.matches && Array.isArray(staleFallback.payload.matches) && staleFallback.payload.matches.length > 0) {
          normalizedMatches.push(...staleFallback.payload.matches);
          recoveredFromStaleFull = true;
          if ((!clData?.data || clData.data.length === 0) && Array.isArray(staleFallback.payload.standings || staleFallback.payload.fcfStandings)) {
            clData = { data: staleFallback.payload.standings || staleFallback.payload.fcfStandings };
          }
        }
      }

      // Pre-save integrity gate: validate categories, gender, composite team codes, and matches before caching or persisting
      const integrityErrors: string[] = [];
      const integrityWarnings: string[] = [];
      if (teamsList.length === 0) {
        integrityErrors.push('El grupo no contiene equipos.');
      }
      if (normalizedMatches.length === 0) {
        integrityErrors.push('El grupo no contiene partidos.');
      }
      const distinctCats = Array.from(new Set(teamsList.map(t => String(t.category || '').trim()).filter(Boolean)));
      if (distinctCats.length > 1) {
        integrityErrors.push(`Categorías mezcladas en el mismo grupo: ${distinctCats.join(', ')}`);
      }
      const distinctGenders = Array.from(new Set(teamsList.map(t => Boolean(t.isFemenino))));
      if (distinctGenders.length > 1) {
        integrityWarnings.push('El grupo incluye equipos masculinos y femeninos en categoría mixta/federada.');
      }
      const seenTeamCodes = new Set<string>();
      const duplicateCodes: string[] = [];
      let missingCodeCount = 0;
      for (const t of teamsList) {
        const code = String(t.codequipo || t.fcfTeamId || '').trim();
        if (!code || code === '0') {
          missingCodeCount++;
          continue;
        }
        if (seenTeamCodes.has(code)) {
          duplicateCodes.push(code);
        } else {
          seenTeamCodes.add(code);
        }
        const knownGrupForRipoll = getKnownRipollGroupId(code, String(activeTemporadaId));
        if (knownGrupForRipoll && String(grupId) !== String(knownGrupForRipoll) && String(activeTemporadaId) === '22') {
          integrityErrors.push(`El equipo Ripoll ${code} (${t.name}) pertenece al grupo ${knownGrupForRipoll}, no a ${grupId}.`);
        }
      }
      if (duplicateCodes.length > 0) {
        integrityErrors.push(`Códigos oficiales de equipo duplicados: ${Array.from(new Set(duplicateCodes)).join(', ')}`);
      }
      if (missingCodeCount > 0) {
        integrityWarnings.push(`${missingCodeCount} equipo(s) sin codequipo oficial.`);
      }
      if (competicioId && grupId && String(competicioId) === String(grupId)) {
        integrityWarnings.push(`competicioId coincide con grupId (${grupId}).`);
      }
      const integrityReport = {
        ok: integrityErrors.length === 0,
        errors: integrityErrors,
        warnings: integrityWarnings,
        compositeKey: `${activeTemporadaId}:${grupId}`,
        checkedAt: Date.now()
      };

      const rawGoleadoresList = Array.isArray(gData) ? gData : (gData?.data || []);
      const payload = {
        success: true,
        stale: recoveredFromStaleFull || undefined,
        isSyntheticFallback: usedSyntheticFallback || undefined,
        competitionName: compName,
        category: compCategory,
        division: terrDiv,
        territorialDivision: terrDiv,
        stage: tournamentStage,
        competitiveDivision: compDivision,
        seasonName: seasonName,
        groupName: groupName,
        grupId: grupId,
        fcfGrupId: grupId,
        competicioId: competicioId,
        fcfCompId: competicioId,
        temporadaId: temporadaId,
        fcfSeasonId: temporadaId,
        teamsCount: teamsList.length,
        matchesCount: normalizedMatches.length,
        teams: teamsList,
        matches: normalizedMatches,
        standings: clData.data || [],
        fcfStandings: clData.data || [],
        goleadores: rawGoleadoresList,
        fcfGoleadores: rawGoleadoresList,
        kits: normalizedCompetitionKits,
        integrityReport,
        debugEquipos: Array.isArray(eqData) && eqData.length > 0 ? Object.keys(eqData[0]) : []
      };

      if (!reqAbort.signal.aborted && integrityReport.ok && !recoveredFromStaleFull && !usedSyntheticFallback) {
        const cacheKey = `${grupId}_${activeTemporadaId}_${includeRosters ? '1' : '0'}_${fromAudit ? 'A' : 'F'}`;
        fcfGroupFullCache.set(cacheKey, { timestamp: Date.now(), payload });
        persistGroupSnapshotToDisk('full', cacheKey, payload);
      } else if (!integrityReport.ok) {
        console.warn(`[FCF Integrity] Blocked caching group-full ${grupId} (${activeTemporadaId}):`, integrityErrors.join(' | '));
      }

      return res.json(payload);
    } catch (err: any) {
      console.error('Error in /api/fcf/live/group-full:', err);
      return res.status(500).json({ error: err.message });
    }
  });

  // 5.5 Fast Real-Time Sync for Group Matches, Standings and Scorers with In-Memory Caching
  const GROUP_SYNC_CACHE_TTL = 45 * 1000; // 45 seconds cache

  app.get('/api/fcf/live/group-sync', async (req, res) => {
    try {
      let grupId = (req.query.grupId as string || '').trim();
      let temporadaId = (req.query.temporadaId as string || '22').trim();
      const force = req.query.force === 'true' || req.query.force === '1';
      const fastMode = req.query.fast === 'true' || req.query.fast === '1' || req.query.includeActas === 'false';

      // If grupId looks like a full URL or slug path, validate against allowed FCF hosts before fetching
      if (grupId.startsWith('http') || grupId.includes('fcf.cat') || grupId.includes('/')) {
        const urlStr = grupId.startsWith('http') ? grupId : `https://www.fcf.cat/${grupId.replace(/^\/+/, '')}`;
        if (!isAllowedFcfUrl(urlStr)) {
          return res.status(400).json({ success: false, error: 'URL de FCF no válida' });
        }
        try {
          const u = new URL(urlStr);
          if (u.searchParams.get('grupId')) grupId = u.searchParams.get('grupId')!;
          if (u.searchParams.get('temporadaId')) temporadaId = u.searchParams.get('temporadaId')!;
        } catch (e) {}

        // If still not numeric, fetch page HTML to extract group and season IDs
        if (!/^\d+$/.test(grupId)) {
          try {
            const pageRes = await fetch(urlStr, { headers: FCF_FETCH_HEADERS });
            if (pageRes.ok) {
              const html = await pageRes.text();
              const grpMatch = html.match(/grupId=(\d+)/i) || html.match(/data-grup=["']?(\d+)["']?/i) || html.match(/codgrupo=(\d+)/i);
              if (grpMatch) grupId = grpMatch[1];
              const tempMatch = html.match(/temporadaId=(\d+)/i);
              if (tempMatch && !temporadaId) temporadaId = tempMatch[1];
            }
          } catch (err) {
            console.warn('Error resolving FCF group page:', err);
          }
        }
      }

      if (!grupId) {
        return res.status(400).json({ success: false, error: 'grupId is required' });
      }

      const syncSeasonResolution = resolveFcfTemporadaId(temporadaId);
      temporadaId = syncSeasonResolution.primaryTid;
      const syncSeasonYear = syncSeasonResolution.seasonYear;
      const cacheKey = `${grupId}_${temporadaId}`;
      if (!force) {
        const cached = fcfGroupSyncCache.get(cacheKey);
        if (cached && (Date.now() - cached.timestamp < GROUP_SYNC_CACHE_TTL)) {
          return res.json(cached.payload);
        }
      }

      let [clData, pData, gData] = await Promise.all([
        safeFetchFcf<any>(`https://www.fcf.cat/api/competition/classificacio?grupId=${encodeURIComponent(grupId)}&temporadaId=${encodeURIComponent(temporadaId)}`, { data: [] }),
        safeFetchFcf<any>(`https://www.fcf.cat/api/competition/partidos?grupId=${encodeURIComponent(grupId)}&temporadaId=${encodeURIComponent(temporadaId)}`, {}),
        safeFetchFcf<any>(`https://www.fcf.cat/api/competition/goleadores?grupId=${encodeURIComponent(grupId)}&temporadaId=${encodeURIComponent(temporadaId)}`, [])
      ]);

      // Retry partidos without temporadaId and via fallback temporadaIds if pData is empty (even when clData succeeded)
      let syncPartidosMap = extractPartidosMap(pData);
      if (Object.keys(syncPartidosMap).length === 0) {
        const noTidP = await safeFetchFcf<any>(`https://www.fcf.cat/api/competition/partidos?grupId=${encodeURIComponent(grupId)}`, {});
        const noTidMap = extractPartidosMap(noTidP);
        if (Object.keys(noTidMap).length > 0) {
          pData = noTidP;
          syncPartidosMap = noTidMap;
        } else {
          for (const fbTid of syncSeasonResolution.fallbackTids) {
            const fbP = await safeFetchFcf<any>(`https://www.fcf.cat/api/competition/partidos?grupId=${encodeURIComponent(grupId)}&temporadaId=${encodeURIComponent(fbTid)}`, {});
            const fbMap = extractPartidosMap(fbP);
            if (Object.keys(fbMap).length > 0) {
              pData = fbP;
              syncPartidosMap = fbMap;
              break;
            }
          }
        }
      }

      // Stale-if-error: preserve last valid snapshot from memory or disk if live FCF partidos returned empty
      let recoveredStaleMatches: any[] | null = null;
      let usedSyncSyntheticFallback = false;
      const hasSyncPartidos = Object.keys(syncPartidosMap).length > 0;
      const hasSyncData = (clData?.data && clData.data.length > 0) || hasSyncPartidos;
      if (!hasSyncData || !hasSyncPartidos) {
        const staleMem = fcfGroupSyncCache.get(cacheKey);
        const staleDisk = !staleMem ? loadGroupSnapshotFromDisk('sync', cacheKey) : null;
        const staleFullMem = fcfGroupFullCache.get(`${grupId}_${temporadaId}_0_F`) || fcfGroupFullCache.get(`${grupId}_${temporadaId}_0_A`);
        const staleFullDisk = !staleFullMem ? (loadGroupSnapshotFromDisk('full', `${grupId}_${temporadaId}_0_F`) || loadGroupSnapshotFromDisk('full', `${grupId}_${temporadaId}_0_A`)) : null;
        const staleBest = [staleMem, staleDisk, staleFullMem, staleFullDisk].find(
          s => s?.payload && !s.payload.isSyntheticFallback && ((s.payload.matches?.length || 0) > 0 || (s.payload.standings?.length || 0) > 0)
        );
        if (!hasSyncData && staleBest && staleBest.payload) {
          return res.json({
            ...staleBest.payload,
            standings: staleBest.payload.standings || staleBest.payload.fcfStandings || [],
            fcfStandings: staleBest.payload.fcfStandings || staleBest.payload.standings || [],
            goleadores: staleBest.payload.goleadores || staleBest.payload.fcfGoleadores || [],
            fcfGoleadores: staleBest.payload.fcfGoleadores || staleBest.payload.goleadores || [],
            stale: true,
            cachedAt: staleBest.timestamp,
            staleReason: 'Usando último dato válido guardado (FCF temporalmente no disponible)'
          });
        }
        if (!hasSyncPartidos) {
          if (staleBest?.payload?.matches && staleBest.payload.matches.length > 0) {
            recoveredStaleMatches = staleBest.payload.matches;
          } else {
            const dirMatch = ALL_FCF_COMPETITIONS_DIRECTORY.find((d: any) => String(d.grupId) === String(grupId) && (!d.seasonId || d.seasonId === temporadaId))
              || ALL_FCF_COMPETITIONS_DIRECTORY.find((d: any) => String(d.grupId) === String(grupId));
            if (dirMatch && Array.isArray(dirMatch.teams) && dirMatch.teams.length > 0) {
              pData = generateFallbackMatches(dirMatch.teams, grupId, syncSeasonYear, dirMatch.name, dirMatch.groupName, dirMatch.competicioId);
              syncPartidosMap = extractPartidosMap(pData);
              usedSyncSyntheticFallback = true;
              if (!clData?.data?.length) {
                clData = { data: generateFallbackStandings(dirMatch.teams, pData) };
              }
            }
          }
        }
      }

      // Format Official Standings
      let standings: any[] = [];
      const rawClData = Array.isArray(clData) ? clData : (clData?.data || []);
      if (Array.isArray(rawClData)) {
        for (const row of rawClData) {
          const teamObj = row.team || row.equipo || {};
          const teamName = (teamObj.name || row.teamName || row.nombre_equipo || '').trim();
          if (!teamName) continue;
          const logo = formatFcfLogoUrl(teamObj.logo || teamObj.escudo || row.escudo || teamName);
          const p = parseInt(row.points || row.puntos || '0');
          const pj = parseInt(row.played || row.jugados || '0');
          const pg = parseInt(row.won || row.ganados || '0');
          const pe = parseInt(row.drawn || row.empatados || '0');
          const pp = parseInt(row.lost || row.perdidos || '0');
          const gf = parseInt(row.goalsFor || row.golesFavor || '0');
          const gc = parseInt(row.goalsAgainst || row.golesContra || '0');

          standings.push({
            position: parseInt(row.position || row.posicion || '0') || standings.length + 1,
            teamName,
            teamCode: String(teamObj.teamId || teamObj.id || teamObj.codequipo || row.codequipo || ''),
            clubId: String(teamObj.clubId || teamObj.codclub || teamObj.codClub || row.codclub || row.codClub || ''),
            escudo: logo,
            points: p,
            played: pj,
            won: pg,
            drawn: pe,
            lost: pp,
            goalsFor: gf,
            goalsAgainst: gc,
            goalDiff: gf - gc,
            sanction: row.sanction || '0',
            promocion: row.promocion || '',
            form: Array.isArray(row.form) ? row.form : []
          });
        }
      }

      // Format Official Scorers / Goleadores
      const rawGoleadores = Array.isArray(gData) ? gData : (gData?.data || []);
      const goleadores: any[] = [];
      for (const g of rawGoleadores) {
        const name = (g.nombre_jugador || g.name || '').trim();
        const teamName = (g.nombre_equipo || g.team || '').trim();
        if (!name) continue;
        goleadores.push({
          name,
          teamName,
          goals: parseInt(g.goles || g.goals || '0'),
          penalties: parseInt(g.penalti || g.penalties || '0'),
          played: parseInt(g.total || g.played || '0'),
          teamCode: String(g.codequipo || ''),
          playerCode: String(g.codjugador || ''),
          escudo: formatFcfLogoUrl(g.escudo || teamName),
          dorsal: (g.dorsal || g.numero || g.dorsal_jugador || g.num) ? String(g.dorsal || g.numero || g.dorsal_jugador || g.num).trim() : undefined
        });
      }

      // Format Matches & Actas
      const matches: any[] = [];
      const closedActasToFetch: Array<{ codActa: string; matchIdx: number; jornada: number }> = [];

      const finalSyncPartidos = Object.keys(syncPartidosMap).length > 0 ? syncPartidosMap : extractPartidosMap(pData);
      if (Object.keys(finalSyncPartidos).length > 0) {
        for (const [jornadaKey, jMatches] of Object.entries(finalSyncPartidos)) {
          if (Array.isArray(jMatches)) {
            for (const m of jMatches) {
              const rawHome = (m.NOMBRE_CASA || m.equip_local || m.CASA || '').trim();
              const rawAway = (m.NOMBRE_FUERA || m.equip_visitant || m.FUERA || '').trim();
              if (!rawHome && !rawAway) continue;

              const isHomeRest = Boolean(rawHome && /descans|bye/i.test(rawHome));
              const isAwayRest = Boolean(rawAway && /descans|bye/i.test(rawAway));
              const isExplicitRestFlag = String(m.descansa) === '1' || m.descansa === true || String(m.descanso) === '1' || m.descanso === true || m.isRest === true;
              const isRest = isExplicitRestFlag || isHomeRest || isAwayRest;

              if (isRest) {
                const restingTeamName = isHomeRest ? (isAwayRest ? '' : rawAway) : (isAwayRest ? rawHome : (rawHome || rawAway));
                if (!restingTeamName || /descans|bye/i.test(restingTeamName)) continue;

                const parsedDt = parseFcfDateToIso(m.FECHA || m.COMIENZO1 || m.FECHA_JORNADA, m.COMIENZO1);
                const restRoundNum = parseInt(m.JORNADA || jornadaKey) || 1;
                let finalRestDate = parsedDt.date;
                if (!finalRestDate && syncSeasonYear === '2026-2027') {
                  const officialDates2627 = [
                    '2026-10-04', '2026-10-18', '2026-10-25',
                    '2026-11-08', '2026-11-15', '2026-11-22', '2026-11-29',
                    '2026-12-13', '2026-12-20',
                    '2027-01-17', '2027-01-24',
                    '2027-02-07', '2027-02-14', '2027-02-28',
                    '2027-03-07', '2027-03-21',
                    '2027-04-11', '2027-04-18',
                    '2027-04-25', '2027-05-09', '2027-05-16', '2027-05-23'
                  ];
                  if (restRoundNum >= 1 && restRoundNum <= officialDates2627.length) {
                    finalRestDate = officialDates2627[restRoundNum - 1];
                  } else if (restRoundNum > officialDates2627.length) {
                    const base = new Date(`${officialDates2627[officialDates2627.length - 1]}T12:00:00Z`);
                    base.setUTCDate(base.getUTCDate() + (restRoundNum - officialDates2627.length) * 7);
                    finalRestDate = base.toISOString().split('T')[0];
                  }
                }
                matches.push({
                  id: String(m.CODACTA || `match_rest_${jornadaKey}_${restingTeamName}`),
                  jornada: restRoundNum,
                  jornadaTitle: `Jornada ${m.JORNADA || jornadaKey}`,
                  homeTeamName: restingTeamName,
                  awayTeamName: '',
                  isRestDay: true,
                  status: 'REST',
                  homeScore: undefined,
                  awayScore: undefined,
                  date: finalRestDate,
                  time: '',
                  venue: '',
                  codActa: null,
                  isClosed: false
                });
                continue;
              }

              const roundNum = parseInt(m.JORNADA || jornadaKey) || 1;

              const homeName = rawHome;
              const awayName = rawAway;
              const campo = (m.CAMPO || '').trim();
              const codActa = String(m.CODACTA || m.codi_acta || '');
              const hasGolesCasa = (m.GOLES_CASA !== null && m.GOLES_CASA !== undefined && m.GOLES_CASA !== '') || (m.homeScore !== undefined && m.homeScore !== null);
              const hasGolesCasa1 = m.GOLES_CASA1 !== null && m.GOLES_CASA1 !== undefined && m.GOLES_CASA1 !== '';
              const hasGolesFuera = (m.GOLES_FUERA !== null && m.GOLES_FUERA !== undefined && m.GOLES_FUERA !== '') ||
                                    (m.GOLES_FUERA1 !== null && m.GOLES_FUERA1 !== undefined && m.GOLES_FUERA1 !== '') ||
                                    (m.awayScore !== undefined && m.awayScore !== null);
              const hasExplicitScores = (hasGolesCasa || hasGolesCasa1) && hasGolesFuera;

              const isPostponed = String(m.ESTADO) === '3' || 
                                  String(m.SUSPENDIDO) === '1' || 
                                  String(m.APLAZADO) === '1' ||
                                  /ajornat|susp[eè]s|posposat|aplazad/i.test(String(m.OBSERVACIONES || '')) ||
                                  /ajornat|susp[eè]s|posposat|aplazad/i.test(String(m.ESTADO_ACTA || ''));

              const isClosed = !isPostponed && (hasExplicitScores || String(m.ESTADO) === '1' || String(m.CERRADA) === '1');

              let explicitTime = m.HORA || m.hora || m.hora_partit || m.horari || '';
              if (explicitTime === '00:00') explicitTime = '';
              const parsedDt = parseFcfDateToIso(m.FECHA || m.COMIENZO1 || m.FECHA_JORNADA, explicitTime || m.COMIENZO1);
              let matchTime = (parsedDt.time && parsedDt.time !== '00:00') ? parsedDt.time : (explicitTime || '');
              if (matchTime === '00:00') matchTime = '';
              const homeScore = !isPostponed && hasExplicitScores 
                ? (m.homeScore !== undefined && m.homeScore !== null ? Number(m.homeScore) : (hasGolesCasa ? parseInt(m.GOLES_CASA) : parseInt(m.GOLES_CASA1))) 
                : undefined;
              const awayScore = !isPostponed && hasExplicitScores 
                ? (m.awayScore !== undefined && m.awayScore !== null ? Number(m.awayScore) : ((m.GOLES_FUERA !== null && m.GOLES_FUERA !== undefined && m.GOLES_FUERA !== '') ? parseInt(m.GOLES_FUERA) : parseInt(m.GOLES_FUERA1))) 
                : undefined;

              let finalMatchDate = parsedDt.date;
              // Only substitute calendar dates as a fallback if no date was provided by FCF
              if (!finalMatchDate && syncSeasonYear === '2026-2027') {
                const officialDates2627 = [
                  '2026-10-04', '2026-10-18', '2026-10-25',
                  '2026-11-08', '2026-11-15', '2026-11-22', '2026-11-29',
                  '2026-12-13', '2026-12-20',
                  '2027-01-17', '2027-01-24',
                  '2027-02-07', '2027-02-14', '2027-02-28',
                  '2027-03-07', '2027-03-21',
                  '2027-04-11', '2027-04-18',
                  '2027-04-25', '2027-05-09', '2027-05-16', '2027-05-23'
                ];
                if (roundNum >= 1 && roundNum <= officialDates2627.length) {
                  finalMatchDate = officialDates2627[roundNum - 1];
                } else if (roundNum > officialDates2627.length) {
                  const base = new Date(`${officialDates2627[officialDates2627.length - 1]}T12:00:00Z`);
                  base.setUTCDate(base.getUTCDate() + (roundNum - officialDates2627.length) * 7);
                  finalMatchDate = base.toISOString().split('T')[0];
                }
              }

              const homeTeamCode = m.CODEQUIPO_CASA ? String(m.CODEQUIPO_CASA) : undefined;
              const awayTeamCode = m.CODEQUIPO_FUERA ? String(m.CODEQUIPO_FUERA) : undefined;
              const homeClubCode = (m.CODCLUB_CASA || m.codClubCasa || m.CODCLUB || m.clubIdCasa) ? String(m.CODCLUB_CASA || m.codClubCasa || m.CODCLUB || m.clubIdCasa) : undefined;
              const awayClubCode = (m.CODCLUB_FUERA || m.codClubFuera || m.clubIdFuera) ? String(m.CODCLUB_FUERA || m.codClubFuera || m.clubIdFuera) : undefined;

              const matchUrlPath = normalizeFcfMatchUrlPath(m.MATCH_URL || m.matchUrl);
              if (codActa) {
                if (matchUrlPath) {
                  fcfActaUrlMap.set(codActa, matchUrlPath);
                  persistActaHintToDisk(codActa, { matchUrl: matchUrlPath, grupId, temporadaId });
                }
                recordActaMatchIdentity(codActa, {
                  homeTeamCode: homeTeamCode,
                  awayTeamCode: awayTeamCode,
                  homeClubCode: homeClubCode,
                  awayClubCode: awayClubCode,
                  homeTeamName: homeName,
                  awayTeamName: awayName,
                  grupId,
                  temporadaId,
                  matchUrl: matchUrlPath || undefined,
                });
              }
              const matchObj = {
                id: String(m.CODACTA || `match_${jornadaKey}_${homeTeamCode || homeName}_${awayTeamCode || awayName}`),
                jornada: roundNum,
                jornadaTitle: `Jornada ${m.JORNADA || jornadaKey}`,
                homeTeamName: homeName,
                awayTeamName: awayName,
                homeTeamCode,
                awayTeamCode,
                homeClubCode,
                awayClubCode,
                CODEQUIPO_CASA: homeTeamCode,
                CODEQUIPO_FUERA: awayTeamCode,
                CODCLUB_CASA: homeClubCode,
                CODCLUB_FUERA: awayClubCode,
                homeShield: formatFcfShieldUrl(m.ESCUDO_CASA || m.ESCUDO_LOCAL || homeName),
                awayShield: formatFcfShieldUrl(m.ESCUDO_FUERA || m.ESCUDO_VISITANTE || awayName),
                homeScore,
                awayScore,
                isRestDay: false,
                isPostponed,
                status: isPostponed ? 'POSTPONED' : ((hasExplicitScores || isClosed) && homeScore !== undefined && awayScore !== undefined ? 'FINISHED' : 'SCHEDULED'),
                postponedReason: isPostponed ? (m.OBSERVACIONES || m.ESTADO_ACTA || m.MOTIVO || m.OBSERVACIONS || 'Aplazado por la federación') : undefined,
                date: finalMatchDate,
                time: matchTime,
                venue: campo,
                codActa: codActa || null,
                matchUrl: matchUrlPath || undefined,
                officialActaUrl: matchUrlPath ? `https://www.fcf.cat/ca${matchUrlPath}` : undefined,
                isClosed,
                goals: [] as any[],
                cards: [] as any[]
              };

              const idx = matches.length;
              matches.push(matchObj);

              const todayIso = new Date().toISOString().split('T')[0];
              const isPastOrToday = Boolean(finalMatchDate && finalMatchDate <= todayIso);
              if (codActa && !isPostponed && (isClosed || hasExplicitScores || isPastOrToday)) {
                closedActasToFetch.push({ codActa, matchIdx: idx, jornada: roundNum });
              }
            }
          }
        }
      }

      // Apply all complete cached actas immediately (0 ms) and only fetch uncached/incomplete actas if NOT in Phase-1 fast mode
      const pendingActaIds: string[] = [];
      if (closedActasToFetch.length > 0) {
        const pendingFetch: Array<{ codActa: string; matchIdx: number; jornada: number }> = [];
        for (const item of closedActasToFetch) {
          const mObj = matches[item.matchIdx];
          const expectedGoalsSum = (mObj && mObj.homeScore !== undefined && mObj.awayScore !== undefined)
            ? (Number(mObj.homeScore) + Number(mObj.awayScore))
            : 0;
          const cachedActa = fcfActasCache.get(item.codActa);
          if (cachedActa && isActaCompleteServer(cachedActa, expectedGoalsSum)) {
            applyActaDataToMatch(mObj, cachedActa);
          } else {
            pendingFetch.push(item);
          }
        }

        pendingFetch.sort((a, b) => b.jornada - a.jornada);

        if (fastMode) {
          pendingFetch.forEach(item => pendingActaIds.push(item.codActa));
        } else {
          const actasSlice = pendingFetch.slice(0, 10);
          const batchSize = 2;
          for (let i = 0; i < actasSlice.length; i += batchSize) {
            const batch = actasSlice.slice(i, i + batchSize);
            await Promise.allSettled(batch.map(async ({ codActa, matchIdx }) => {
              try {
                const ssrActa = await fetchActaFromWebSsr(codActa, undefined, {
                  matchUrl: matches[matchIdx]?.matchUrl,
                  grupId,
                  temporadaId
                });
                let aData = ssrActa?.data || ssrActa;
                if (!aData) {
                  const rawActa = await safeFetchFcf<any>(`https://www.fcf.cat/api/acta/${encodeURIComponent(codActa)}`, null, 2500);
                  aData = rawActa?.data || rawActa;
                }
                if (!aData || !matches[matchIdx]) return;
                fcfActasCache.set(codActa, aData);
                persistClosedActaToDisk(codActa, aData);
                applyActaDataToMatch(matches[matchIdx], aData);
              } catch (e) {}
            }));
          }
          pendingFetch.slice(10).forEach(item => pendingActaIds.push(item.codActa));
        }
      }

      // Only compute fallback standings if the official FCF classification returned empty
      if (standings.length === 0 && matches.some(m => m.status === 'FINISHED')) {
        const teamNamesForStandings = standings.map(s => s.teamName);
        const matchesByJornada: Record<string, any[]> = {};
        matches.filter(m => m.status === 'FINISHED').forEach(m => {
          const jKey = String(m.jornada || '1');
          if (!matchesByJornada[jKey]) matchesByJornada[jKey] = [];
          matchesByJornada[jKey].push({
            ...m,
            NOMBRE_CASA: m.homeTeamName,
            NOMBRE_FUERA: m.awayTeamName,
            GOLES_CASA: String(m.homeScore ?? 0),
            GOLES_FUERA: String(m.awayScore ?? 0)
          });
        });
        const recalc = generateFallbackStandings(teamNamesForStandings, matchesByJornada);
        standings = recalc.map((r: any, i: number) => ({
          position: parseInt(r.position, 10) || (i + 1),
          teamName: r.team.name,
          teamCode: r.team.teamId,
          clubId: '',
          escudo: r.team.logo,
          points: parseInt(r.points, 10),
          played: parseInt(r.played, 10),
          won: parseInt(r.won, 10),
          drawn: parseInt(r.drawn, 10),
          lost: parseInt(r.lost, 10),
          goalsFor: parseInt(r.goalsFor, 10),
          goalsAgainst: parseInt(r.goalsAgainst, 10),
          goalDiff: parseInt(r.goalsFor, 10) - parseInt(r.goalsAgainst, 10),
          sanction: '0',
          promocion: '',
          form: []
        }));
      }

      if (matches.length === 0 && Array.isArray(recoveredStaleMatches) && recoveredStaleMatches.length > 0) {
        matches.push(...recoveredStaleMatches);
      }

      const payload = {
        success: true,
        grupId,
        temporadaId,
        fastMode,
        stale: Boolean(recoveredStaleMatches && recoveredStaleMatches.length > 0 && Object.keys(finalSyncPartidos).length === 0),
        isSyntheticFallback: usedSyncSyntheticFallback || undefined,
        standings,
        fcfStandings: standings,
        goleadores,
        fcfGoleadores: goleadores,
        matches,
        matchesCount: matches.length,
        finishedMatchesCount: matches.filter(m => m.status === 'FINISHED').length,
        pendingActaCount: pendingActaIds.length,
        pendingActaIds,
        updatedAt: Date.now()
      };

      const syncMatchIds = new Set<string>();
      let duplicateMatchIds = 0;
      for (const m of matches) {
        const mid = String(m.id || m.fcfMatchId || '').trim();
        if (!mid) continue;
        if (syncMatchIds.has(mid)) duplicateMatchIds++;
        else syncMatchIds.add(mid);
      }
      const syncIntegrityOk = Boolean(grupId) && matches.length > 0 && duplicateMatchIds === 0;

      if (!fastMode && !payload.stale && !usedSyncSyntheticFallback && syncIntegrityOk) {
        fcfGroupSyncCache.set(cacheKey, { timestamp: Date.now(), payload });
        persistGroupSnapshotToDisk('sync', cacheKey, payload);
      } else if (!fastMode && !payload.stale && !syncIntegrityOk) {
        console.warn(`[FCF Integrity] Blocked caching group-sync ${grupId} (${temporadaId}): matches=${matches.length}, duplicateMatchIds=${duplicateMatchIds}`);
      }
      return res.json(payload);
    } catch (err: any) {
      console.error('Error in /api/fcf/live/group-sync:', err);
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  // 6. Live Matches / Schedule for a Group
  app.get('/api/fcf/live/partidos', async (req, res) => {
    try {
      const grupId = (req.query.grupId as string || '').trim();
      const temporadaId = resolveFcfTemporadaId(req.query.temporadaId as string || '22').primaryTid;
      if (!grupId) return res.json({});
      let data = await safeFetchFcf<any>(`https://www.fcf.cat/api/competition/partidos?grupId=${encodeURIComponent(grupId)}&temporadaId=${encodeURIComponent(temporadaId)}`, {});
      if (!data || (typeof data === 'object' && Object.keys(data).length === 0)) {
        data = await safeFetchFcf<any>(`https://www.fcf.cat/api/competition/partidos?grupId=${encodeURIComponent(grupId)}`, {});
      }
      if (!data || (typeof data === 'object' && Object.keys(data).length === 0)) {
        const seasonResolution = resolveFcfTemporadaId(temporadaId);
        const dirMatch = ALL_FCF_COMPETITIONS_DIRECTORY.find((d: any) => String(d.grupId) === String(grupId));
        if (dirMatch && Array.isArray(dirMatch.teams) && dirMatch.teams.length > 0) {
          data = generateFallbackMatches(dirMatch.teams, grupId, seasonResolution.seasonYear, dirMatch.name, dirMatch.groupName, dirMatch.competicioId);
        }
      }
      return res.json(data);
    } catch (err: any) {
      console.error('Error in /api/fcf/live/partidos:', err);
      return res.status(200).json({});
    }
  });

  // API endpoint: Reconstruct team roster from match reports
  app.post('/api/fcf/reconstruct-roster', async (req, res) => {
    const reqAbort = new AbortController();
    res.on('close', () => {
      if (!res.writableEnded) reqAbort.abort();
    });
    try {
      const { temporadaId: rawTid, competicioId, grupId } = req.body || {};
      const seasonRes = resolveFcfTemporadaId(rawTid || '22');
      const temporadaId = seasonRes.primaryTid;
      const targetSeasonYear = seasonRes.seasonYear;
      if (!grupId) {
        return res.status(400).json({ error: 'grupId is required' });
      }

      // 1. Fetch group matches, official teams & kits in parallel (so we unwrap { partidos: { "1": [...] } } accurately)
      const [partidosPrimary, equiposRaw, kitsRaw] = await Promise.all([
        safeFetchFcf<any>(`https://www.fcf.cat/api/competition/partidos?grupId=${encodeURIComponent(grupId)}&temporadaId=${encodeURIComponent(temporadaId)}`, {}, 7000, reqAbort.signal),
        safeFetchFcf<any[]>(`https://www.fcf.cat/api/competition/equipos?grupId=${encodeURIComponent(grupId)}&temporadaId=${encodeURIComponent(temporadaId)}`, [], 7000, reqAbort.signal),
        safeFetchFcf<any[]>(`https://www.fcf.cat/api/competition/equipacions?grupId=${encodeURIComponent(grupId)}&temporadaId=${encodeURIComponent(temporadaId)}`, [], 5000, reqAbort.signal)
      ]);

      let partidosObj = partidosPrimary;
      let extractedMap = extractPartidosMap(partidosObj);
      if (Object.keys(extractedMap).length === 0) {
        partidosObj = await safeFetchFcf<any>(`https://www.fcf.cat/api/competition/partidos?grupId=${encodeURIComponent(grupId)}`, {}, 7000, reqAbort.signal);
        extractedMap = extractPartidosMap(partidosObj);
      }

      const allMatchesList: any[] = [];
      for (const jMatches of Object.values(extractedMap)) {
        if (Array.isArray(jMatches)) {
          allMatchesList.push(...jMatches);
        }
      }

      // Map of teamId (CODEQUIPO) -> team Object
      const teamsMap = new Map<string, {
        id: string;
        codequipo: string;
        clubId: string;
        name: string;
        value: string;
        label: string;
        logoUrl: string;
        venue: string;
        kits: any[];
        playersMap: Map<string, any>;
        technicalStaff: any[];
      }>();

      const getOrCreateTeam = (teamId: string, teamName: string, logoUrlRaw?: string, clubIdRaw?: string, venueRaw?: string) => {
        const cleanId = String(teamId || '').trim();
        const cleanName = String(teamName || '').trim();
        const idKey = (cleanId && cleanId !== '0') ? cleanId : cleanName;
        if (!idKey) return null;

        let existing = teamsMap.get(idKey);
        if (!existing && cleanId && cleanId !== '0') {
          for (const t of teamsMap.values()) {
            if (t.codequipo === cleanId || t.id === cleanId) {
              existing = t;
              break;
            }
          }
        }
        if (!existing && cleanName) {
          for (const [k, t] of teamsMap.entries()) {
            if (k === idKey || isSameTeamStrict(t.name, cleanName, t.id, cleanId)) {
              existing = t;
              break;
            }
          }
        }

        const formattedLogo = formatFcfLogoUrl(logoUrlRaw || cleanName) || '';
        const cleanClub = clubIdRaw && String(clubIdRaw) !== '0' ? String(clubIdRaw).trim() : '';

        if (!existing) {
          existing = {
            id: idKey,
            codequipo: (cleanId && cleanId !== '0') ? cleanId : idKey,
            clubId: cleanClub,
            name: cleanName || 'Equipo FCF',
            value: idKey,
            label: cleanName || 'Equipo FCF',
            logoUrl: formattedLogo,
            venue: venueRaw ? String(venueRaw).trim() : '',
            kits: [],
            playersMap: new Map(),
            technicalStaff: []
          };
          teamsMap.set(idKey, existing);
        } else {
          if (cleanId && cleanId !== '0' && (!existing.codequipo || existing.codequipo === existing.name)) {
            existing.codequipo = cleanId;
            if (!/^\d+$/.test(existing.id)) {
              teamsMap.delete(existing.id);
              existing.id = cleanId;
              existing.value = cleanId;
              teamsMap.set(cleanId, existing);
            }
          }
          if (cleanName && (!existing.name || existing.name === 'Equipo FCF')) {
            existing.name = cleanName;
            existing.label = cleanName;
          }
          if (cleanClub && !existing.clubId) {
            existing.clubId = cleanClub;
          }
          if (formattedLogo && !existing.logoUrl) {
            existing.logoUrl = formattedLogo;
          }
          if (venueRaw && !existing.venue) {
            existing.venue = String(venueRaw).trim();
          }
        }
        return existing;
      };

      // Seed from /api/competition/equipos when available
      if (Array.isArray(equiposRaw)) {
        for (const eq of equiposRaw) {
          const eqId = String(eq.CODEQUIPO || eq.codequipo || eq.id || '').trim();
          const eqName = (eq.NOMBRE_EQUIPO || eq.nombre_equipo || eq.NOMBRE || eq.nombre || '').trim();
          if (!eqName || /descans|bye/i.test(eqName)) continue;
          getOrCreateTeam(
            eqId,
            eqName,
            eq.ESCUDO || eq.escudo || eq.FICHERO,
            eq.CODCLUB || eq.codclub || eq.COD_CLUB
          );
        }
      }

      // Seed official kits per team
      if (Array.isArray(kitsRaw) && kitsRaw.length > 0) {
        for (const k of kitsRaw) {
          const kitTeamId = String(k.CODEQUIPO || k.codequipo || k.teamId || '').trim();
          const kitTeamName = (k.NOMBRE_EQUIPO || k.nombre_equipo || '').trim();
          const target = getOrCreateTeam(kitTeamId, kitTeamName, undefined, k.COD_CLUB);
          if (target) {
            target.kits.push(k);
          }
        }
        for (const t of teamsMap.values()) {
          if (t.kits.length > 0) {
            t.kits = normalizeFcfKitsListServer(t.kits);
          }
        }
      }

      interface ReconstructActaEntry {
        codActa: string;
        matchUrl?: string;
        isClosed: boolean;
        homeId: string;
        homeName: string;
        homeClubId: string;
        awayId: string;
        awayName: string;
        awayClubId: string;
      }

      const actasToFetch: ReconstructActaEntry[] = [];
      const seenActaCodes = new Set<string>();

      for (const m of allMatchesList) {
        const homeName = (m.NOMBRE_CASA || m.equip_local || m.CASA || '').trim();
        const awayName = (m.NOMBRE_FUERA || m.equip_visitant || m.FUERA || '').trim();
        if (!homeName || !awayName || /descans|bye/i.test(homeName) || /descans|bye/i.test(awayName)) continue;

        const mSeason = extractSeasonYearFromDateServer(m.COMIENZO1 || m.FECHA || m.FECHA_JORNADA || m.COMIENZO);
        if (mSeason && mSeason !== targetSeasonYear) continue;

        const homeId = String(m.CODEQUIPO_CASA || m.CODEQUIP_CASA || homeName).trim();
        const awayId = String(m.CODEQUIPO_FUERA || m.CODEQUIP_FUERA || awayName).trim();
        const homeClubId = String(m.CODCLUB_CASA || m.codClubCasa || '').trim();
        const awayClubId = String(m.CODCLUB_FUERA || m.codClubFuera || '').trim();
        const homeLogo = m.ESCUDO_CASA || '';
        const awayLogo = m.ESCUDO_FUERA || '';
        const codActa = String(m.CODACTA || m.codi_acta || '').trim();
        const matchUrl = normalizeFcfMatchUrlPath(m.MATCH_URL || m.matchUrl);
        if (codActa && matchUrl) fcfActaUrlMap.set(codActa, matchUrl);

        const isPostponed = String(m.ESTADO) === '3' || String(m.SUSPENDIDO) === '1' || String(m.APLAZADO) === '1';
        const hasScores = (m.GOLES_CASA !== null && m.GOLES_CASA !== undefined && m.GOLES_CASA !== '');
        const isClosed = !isPostponed && (hasScores || String(m.ESTADO) === '1' || String(m.CERRADA) === '1');

        if (homeName) getOrCreateTeam(homeId, homeName, homeLogo, homeClubId, m.CAMPO);
        if (awayName) getOrCreateTeam(awayId, awayName, awayLogo, awayClubId);

        if (codActa && codActa !== '0' && !seenActaCodes.has(codActa)) {
          seenActaCodes.add(codActa);
          actasToFetch.push({
            codActa,
            matchUrl: matchUrl || undefined,
            isClosed,
            homeId,
            homeName,
            homeClubId,
            awayId,
            awayName,
            awayClubId
          });
        }
      }

      // 2. Always include cached actas immediately (0 network cost), then spread uncached closed actas evenly across ALL teams
      const cachedActas = actasToFetch.filter(a => fcfActasCache.has(String(a.codActa)));
      const uncachedPoolBase = actasToFetch.filter(a => !fcfActasCache.has(String(a.codActa)));
      const closedUncached = uncachedPoolBase.filter(a => a.isClosed);
      const pool = closedUncached.length > 0 ? closedUncached : uncachedPoolBase;

      const maxUncachedCap = 36;
      const uncachedSelected: ReconstructActaEntry[] = [];
      const chosenActaSet = new Set<string>();
      const perTeamActaCounts = new Map<string, number>();

      for (let pass = 0; pass < 4 && uncachedSelected.length < maxUncachedCap; pass++) {
        for (const a of pool) {
          if (uncachedSelected.length >= maxUncachedCap) break;
          if (chosenActaSet.has(a.codActa)) continue;
          const hCount = perTeamActaCounts.get(a.homeId) || 0;
          const aCount = perTeamActaCounts.get(a.awayId) || 0;
          if (hCount <= pass || aCount <= pass) {
            chosenActaSet.add(a.codActa);
            uncachedSelected.push(a);
            perTeamActaCounts.set(a.homeId, hCount + 1);
            perTeamActaCounts.set(a.awayId, aCount + 1);
          }
        }
      }
      for (const a of pool) {
        if (uncachedSelected.length >= maxUncachedCap) break;
        if (!chosenActaSet.has(a.codActa)) {
          chosenActaSet.add(a.codActa);
          uncachedSelected.push(a);
        }
      }

      const selectedActas = [...cachedActas, ...uncachedSelected];
      const wafTripped = () => ((getWafState().consecutiveFcf202Count >= 3 && Date.now() - getWafState().lastFcf202At < 15000));
      const batchSize = 3;

      for (let i = 0; i < selectedActas.length; i += batchSize) {
        if (reqAbort.signal.aborted) break;
        const batch = selectedActas.slice(i, i + batchSize);
        await Promise.allSettled(batch.map(async (entry) => {
          const { codActa, matchUrl, homeId, homeName, homeClubId, awayId, awayName, awayClubId } = entry;
          try {
            let aData = fcfActasCache.get(String(codActa));
            if (aData && !isActaCompleteServer(aData)) {
              aData = undefined;
            }
            if (!aData) {
              if (wafTripped() || reqAbort.signal.aborted) return;
              const ssrActa = await fetchActaFromWebSsr(codActa, reqAbort.signal, { matchUrl, grupId, temporadaId });
              aData = ssrActa?.data || ssrActa;
            }
            if (!aData && !wafTripped() && !reqAbort.signal.aborted) {
              const rawActa = await safeFetchFcf<any>(`https://www.fcf.cat/api/acta/${encodeURIComponent(codActa)}`, null, 7000, reqAbort.signal);
              aData = rawActa?.data || rawActa;
            }
            if (!aData) return;

            const aMetaObj = aData.partido || aData.acta || aData.info || aData;
            const aSeason = extractSeasonYearFromDateServer(aMetaObj?.FECHA || aMetaObj?.COMIENZO1 || aData?.FECHA);
            if (aSeason && aSeason !== targetSeasonYear) return;

            const localId = String(aData.equipo_local?.CODEQUIPO || aData.equipo_local?.CODEQUIP || aData.CODEQUIPO_CASA || homeId || '').trim();
            const localName = (aData.equipo_local?.NOMBRE_EQUIPO || aData.equipo_local?.nombre || aData.equipo_local?.label || homeName || '').trim();
            const localLogo = aData.equipo_local?.escudo;
            const localClub = String(aData.equipo_local?.CODCLUB || aData.CODCLUB_CASA || homeClubId || '').trim();

            const visId = String(aData.equipo_visitante?.CODEQUIPO || aData.equipo_visitante?.CODEQUIP || aData.CODEQUIPO_FUERA || awayId || '').trim();
            const visName = (aData.equipo_visitante?.NOMBRE_EQUIPO || aData.equipo_visitante?.nombre || aData.equipo_visitante?.label || awayName || '').trim();
            const visLogo = aData.equipo_visitante?.escudo;
            const visClub = String(aData.equipo_visitante?.CODCLUB || aData.CODCLUB_FUERA || awayClubId || '').trim();

            const localTeam = (localId || localName) ? getOrCreateTeam(localId, localName, localLogo, localClub, aData.CAMPO) : null;
            const visTeam = (visId || visName) ? getOrCreateTeam(visId, visName, visLogo, visClub) : null;

            const ingestRoster = (
              targetTeam: typeof localTeam,
              rawPlayersList: any[],
              rawStaffList: any[]
            ) => {
              if (!targetTeam) return;
              if (Array.isArray(rawStaffList)) {
                for (const s of rawStaffList) {
                  const sRawName = (s.nombre || s.nom || s.NOMBRE || '').trim();
                  if (!sRawName) continue;
                  const sRoleCode = String(s.tipo_nombre || s.cargo || s.carrec || s.tipo_licencia || s.rol || '').trim();
                  const { cleanName, role, roleCode } = detectTechnicalStaffRoleServer(sRawName, sRoleCode || 'Cuerpo Técnico');
                  const cleanStaffName = formatPlayerDisplayNameServer(cleanName || sRawName);
                  if (cleanStaffName && cleanStaffName.length >= 2) {
                    const sKey = generatePlayerDeduplicationKeyServer(cleanStaffName);
                    if (!targetTeam.technicalStaff.some((st: any) => generatePlayerDeduplicationKeyServer(st.name || '') === sKey)) {
                      targetTeam.technicalStaff.push({
                        id: String(s.id || `ts_${sKey}`),
                        name: cleanStaffName,
                        role: role || 'Cuerpo Técnico',
                        roleCode: roleCode || 'CT'
                      });
                    }
                  }
                }
              }
              if (Array.isArray(rawPlayersList)) {
                for (const p of rawPlayersList) {
                  const rawName = (p.nombre || p.nom || p.label || p.NOMBRE || '').trim();
                  if (!rawName) continue;
                  const pCargo = String(p.cargo || p.posicion || p.posicio || p.rol || p.tipo_nombre || '').trim();
                  const pDorsal = String(p.dorsal || '').trim();
                  const staffCheck = detectTechnicalStaffRoleServer(rawName, pCargo);
                  if (pDorsal === '0' || staffCheck.isStaff) {
                    const staffClean = formatPlayerDisplayNameServer(staffCheck.cleanName || rawName);
                    if (staffClean && staffClean.length >= 2) {
                      const sKey = generatePlayerDeduplicationKeyServer(staffClean);
                      if (!targetTeam.technicalStaff.some((st: any) => generatePlayerDeduplicationKeyServer(st.name || '') === sKey)) {
                        targetTeam.technicalStaff.push({
                          id: String(p.id || `ts_${sKey}`),
                          name: staffClean,
                          role: staffCheck.role || 'Cuerpo Técnico',
                          roleCode: staffCheck.roleCode || 'CT'
                        });
                      }
                    }
                    continue;
                  }

                  const fmtName = formatPlayerDisplayNameServer(rawName);
                  if (!fmtName) continue;
                  const pId = resolveServerPlayerFcfId(p.id || p.codjugador || p.idjugador || p.id_jugador, fmtName);
                  const dedupKey = generatePlayerDeduplicationKeyServer(fmtName);
                  let existing = targetTeam.playersMap.get(pId);
                  if (!existing && dedupKey) {
                    for (const val of targetTeam.playersMap.values()) {
                      if (generatePlayerDeduplicationKeyServer(val.name || '') === dedupKey) {
                        existing = val;
                        break;
                      }
                    }
                  }

                  const isGK = p.portero === 1 || p.portero === '1' || p.posicion === 'Porter' || p.posicio === 'Porter';
                  const dorsalStr = p.dorsal && p.dorsal !== '0' ? String(p.dorsal) : '';

                  if (!existing) {
                    targetTeam.playersMap.set(pId, {
                      id: pId,
                      idFcf: pId,
                      idjugador: pId,
                      name: fmtName,
                      number: dorsalStr ? parseInt(dorsalStr, 10) : undefined,
                      dorsal: dorsalStr,
                      isGoalkeeper: isGK,
                      isCaptain: p.capitan === 1 || p.capitan === '1',
                      isStarter: p.titular === 1 || p.titular === '1',
                      position: isGK ? 'Portero' : 'Jugador de Campo',
                      matchesPlayed: 1
                    });
                  } else {
                    existing.matchesPlayed = (existing.matchesPlayed || 1) + 1;
                    if (!existing.number && dorsalStr) {
                      existing.number = parseInt(dorsalStr, 10);
                      existing.dorsal = dorsalStr;
                    }
                    if (isGK) {
                      existing.isGoalkeeper = true;
                      existing.position = 'Portero';
                    }
                  }
                  globalPlayersCache.set(pId, { id: pId, name: fmtName, club: targetTeam.name, team: targetTeam.name });
                }
              }
            };

            ingestRoster(localTeam, aData.jugadores_equipo_local, aData.tecnicos_equipo_local || aData.oficiales_equipo_local);
            ingestRoster(visTeam, aData.jugadores_equipo_visitante, aData.tecnicos_equipo_visitante || aData.oficiales_equipo_visitante);
          } catch {
            // ignore single acta error
          }
        }));
      }

      const reconstructedTeams = Array.from(teamsMap.values()).map(t => {
        const { players: cleanPlayers, technicalStaff: extraStaff } = separatePlayersAndTechnicalStaffServer(Array.from(t.playersMap.values()));
        const mergedStaff = [...t.technicalStaff];
        for (const st of extraStaff) {
          const sKey = generatePlayerDeduplicationKeyServer(st.name || '');
          if (sKey && !mergedStaff.some(m => generatePlayerDeduplicationKeyServer(m.name || '') === sKey)) {
            mergedStaff.push(st);
          }
        }
        return {
          id: t.id,
          teamId: t.codequipo || t.id,
          codequipo: t.codequipo || t.id,
          fcfTeamId: t.codequipo || t.id,
          fcfTeamCode: t.codequipo || t.id,
          fcfClubId: t.clubId || '',
          fcfClubCode: t.clubId || '',
          clubId: t.clubId || '',
          fcfGroupId: grupId,
          grupId: grupId,
          competicioId: competicioId || '',
          temporadaId: temporadaId || '22',
          seasonYear: targetSeasonYear,
          name: t.name,
          value: t.id,
          label: t.name,
          logoUrl: t.logoUrl,
          escudo: t.logoUrl,
          venue: t.venue || undefined,
          kits: t.kits,
          technicalStaff: mergedStaff,
          playersCount: cleanPlayers.length,
          players: cleanPlayers
        };
      });

      const totalPlayers = reconstructedTeams.reduce((sum, t) => sum + t.playersCount, 0);

      return res.json({
        success: true,
        teams: reconstructedTeams,
        totalTeams: reconstructedTeams.length,
        totalPlayers,
        actasScanned: selectedActas.length,
        message: `Reconstrucción completada: ${reconstructedTeams.length} equipos y ${totalPlayers} jugadores recuperados desde actas.`
      });
    } catch (err: any) {
      console.error('Error in /api/fcf/reconstruct-roster:', err);
      return res.status(500).json({ error: err.message || 'Error en la reconstrucción' });
    }
  });

  // 7. Live Classification for a Group
  app.get('/api/fcf/live/classificacio', async (req, res) => {
    try {
      const grupId = (req.query.grupId as string || '').trim();
      if (!grupId) return res.json({ data: [], promociones: [] });
      const data = await safeFetchFcf<any>(`https://www.fcf.cat/api/competition/classificacio?grupId=${encodeURIComponent(grupId)}`, { data: [], promociones: [] });
      return res.json(data);
    } catch (err: any) {
      console.error('Error in /api/fcf/live/classificacio:', err);
      return res.status(200).json({ data: [], promociones: [] });
    }
  });

  // 9. Live Team Roster Extraction by Group & Team Name (Verified Official FCF Data)
  app.get('/api/fcf/live/team-roster', async (req, res) => {
    try {
      const grupId = (req.query.grupId as string || '').trim();
      const teamNameQuery = (req.query.teamName as string || '').trim();
      const teamIdQuery = ((req.query.teamId as string) || (req.query.teamCode as string) || '').trim();
      const compNameQuery = (req.query.compName as string || '').trim();
      const categoryQuery = (req.query.category as string || '').trim();
      const hasExplicitTemporada = Boolean(String(req.query.temporadaId || req.query.season || '').trim());
      const seasonRes = resolveFcfTemporadaId((req.query.temporadaId as string || req.query.season as string || '22').trim());
      const temporadaId = seasonRes.primaryTid;
      const targetSeasonYear = seasonRes.seasonYear;
      const isCurrentSeason = temporadaId === '22';
      const disciplinaId = (req.query.disciplinaId as string || '').trim();
      const isFemale = disciplinaId === '19308236-fem' ||
        /femeni|femení|femenina/i.test(`${compNameQuery} ${categoryQuery} ${teamNameQuery}`);

      if (!grupId && !teamIdQuery && !teamNameQuery) {
        return res.status(400).json({ error: 'grupId or teamId/teamName is required' });
      }

      let detectedTeamName = teamNameQuery;
      let detectedTeamId = teamIdQuery;
      let detectedClubId = (req.query.clubId as string || '').trim();
      let detectedEscudo = '';
      let detectedVenue = '';
      let detectedKits: any[] = [];
      const playedActasForTeam: Array<{ codActa: string; matchUrl?: string; isLocal: boolean; isClosed: boolean }> = [];
      const seenTeamActaCodes = new Set<string>();

      const targetCategory = extractTargetCategory(compNameQuery, categoryQuery, teamNameQuery);

      // Step 1: If grupId is provided, examine the group's match fixtures for official match sheets (unwrapping { partidos: { "1": [...] } } cleanly)
      if (grupId) {
        const discParam = disciplinaId ? `&disciplinaId=${encodeURIComponent(disciplinaId)}` : (isFemale ? '&disciplinaId=19308236-fem' : '');
        const partidosPrimary = await safeFetchFcf<any>(`https://www.fcf.cat/api/competition/partidos?grupId=${encodeURIComponent(grupId)}&temporadaId=${encodeURIComponent(temporadaId)}${discParam}`, null);
        let partidosMapStep1 = extractPartidosMap(partidosPrimary);
        if (Object.keys(partidosMapStep1).length === 0 && !hasExplicitTemporada && isCurrentSeason) {
          const partidosNoTemp = await safeFetchFcf<any>(`https://www.fcf.cat/api/competition/partidos?grupId=${encodeURIComponent(grupId)}${discParam}`, null);
          partidosMapStep1 = extractPartidosMap(partidosNoTemp);
        }

        const allMatchesList: any[] = [];
        for (const jMatches of Object.values(partidosMapStep1)) {
          if (Array.isArray(jMatches)) allMatchesList.push(...jMatches);
        }

        for (const m of allMatchesList) {
          const mSeason = extractSeasonYearFromDateServer(m.COMIENZO1 || m.FECHA || m.FECHA_JORNADA || m.COMIENZO);
          if (mSeason && mSeason !== targetSeasonYear) continue;

          const homeName = (m.NOMBRE_CASA || m.equip_local || m.CASA || '').trim();
          const awayName = (m.NOMBRE_FUERA || m.equip_visitant || m.FUERA || '').trim();
          if (!homeName || !awayName || /descans|bye/i.test(homeName) || /descans|bye/i.test(awayName)) continue;
          const homeId = String(m.CODEQUIPO_CASA || m.CODEQUIP_CASA || '').trim();
          const awayId = String(m.CODEQUIPO_FUERA || m.CODEQUIP_FUERA || '').trim();
          const codActa = String(m.CODACTA || m.codi_acta || '').trim();
          const matchUrl = normalizeFcfMatchUrlPath(m.MATCH_URL || m.matchUrl);
          if (codActa && matchUrl) fcfActaUrlMap.set(codActa, matchUrl);

          const isPostponed = String(m.ESTADO) === '3' || String(m.SUSPENDIDO) === '1' || String(m.APLAZADO) === '1';
          const hasScores = (m.GOLES_CASA !== null && m.GOLES_CASA !== undefined && m.GOLES_CASA !== '');
          const isClosed = !isPostponed && (hasScores || String(m.ESTADO) === '1' || String(m.CERRADA) === '1');

          const hasHomeId = Boolean(homeId && homeId !== '0');
          const hasAwayId = Boolean(awayId && awayId !== '0');
          const isHome = (teamIdQuery && hasHomeId) ? (homeId === teamIdQuery) : (teamNameQuery ? isSameTeamStrict(homeName, teamNameQuery) : false);
          const isAway = (teamIdQuery && hasAwayId) ? (awayId === teamIdQuery) : (teamNameQuery ? isSameTeamStrict(awayName, teamNameQuery) : false);

          if (isHome) {
            if (!detectedTeamName) detectedTeamName = homeName;
            if (!detectedTeamId && homeId) detectedTeamId = homeId;
            if (!detectedClubId && m.CODCLUB_CASA) detectedClubId = String(m.CODCLUB_CASA);
            if (!detectedEscudo && m.ESCUDO_CASA) detectedEscudo = m.ESCUDO_CASA;
            if (!detectedVenue && m.CAMPO) detectedVenue = m.CAMPO;
            if (codActa && codActa !== '0' && !seenTeamActaCodes.has(codActa)) {
              seenTeamActaCodes.add(codActa);
              playedActasForTeam.push({ codActa, matchUrl: matchUrl || undefined, isLocal: true, isClosed });
            }
          } else if (isAway) {
            if (!detectedTeamName) detectedTeamName = awayName;
            if (!detectedTeamId && awayId) detectedTeamId = awayId;
            if (!detectedClubId && m.CODCLUB_FUERA) detectedClubId = String(m.CODCLUB_FUERA);
            if (!detectedEscudo && m.ESCUDO_FUERA) detectedEscudo = m.ESCUDO_FUERA;
            if (codActa && codActa !== '0' && !seenTeamActaCodes.has(codActa)) {
              seenTeamActaCodes.add(codActa);
              playedActasForTeam.push({ codActa, matchUrl: matchUrl || undefined, isLocal: false, isClosed });
            }
          }
        }
      }

      // Step 2: If detectedClubId is not yet resolved, search live FCF safely
      if (!detectedClubId && (detectedTeamName || teamNameQuery)) {
        try {
          const searchTerm = detectedTeamName || teamNameQuery;
          const sData = await safeFetchFcf<any>(`https://www.fcf.cat/api/search?q=${encodeURIComponent(searchTerm)}&locale=ca`, null);
          if (sData) {
            const clubs = sData.clubs || (Array.isArray(sData) ? sData.filter((c: any) => c.type === 'club') : []);
            if (Array.isArray(clubs) && clubs.length > 0) {
              const matchedClub = clubs.find((c: any) => {
                const cName = c.name || c.label || '';
                return isSameTeamStrict(cName, searchTerm) || isSameTeamFuzzyWithLetter(cName, searchTerm, categoryQuery, '');
              });
              if (matchedClub) {
                detectedClubId = String(matchedClub.id || matchedClub.clubId || matchedClub.value);
              }
            }
          }
        } catch (err) {
          console.error('FCF search fallback error:', err);
        }
      }

      const playersMap = new Map<string, any>();
      let clubCategoryName = '';

      // Step 3: Fetch official players from FCF team endpoint STRICTLY for current season (22 = 2026-2027);
      // for past seasons only inspect metadata & season-matched actas (FCF returns current 26/27 players on /team/:id for all seasons!)
      if (detectedClubId && detectedTeamId) {
        try {
          let tJson = await safeFetchFcf<any>(`https://www.fcf.cat/api/clubs/${encodeURIComponent(detectedClubId)}/team/${encodeURIComponent(detectedTeamId)}?temporadaId=${encodeURIComponent(temporadaId)}`, null);
          if (isCurrentSeason && (!tJson?.data?.players || !Array.isArray(tJson.data.players) || tJson.data.players.length === 0)) {
            const ssrRes = await fetchClubTeamRosterFromWebSsr(detectedClubId, detectedTeamId, temporadaId);
            if (ssrRes?.data) {
              tJson = ssrRes;
            }
          }
          const rawTData = tJson?.data || {};
          const infoTeamCode = String(rawTData.info?.CODEQUIPO || rawTData.info?.codequipo || '').trim();
          const infoTeamName = String(rawTData.info?.NOMBRE_EQUIPO || rawTData.info?.nombre_equipo || '').trim();
          const expectedLetter = extractTeamLetter(detectedTeamName || teamNameQuery) || '';
          const hasExactInfoCode = Boolean(infoTeamCode && infoTeamCode !== '0' && infoTeamCode === String(detectedTeamId).trim());
          const teamCodeMismatch = Boolean(infoTeamCode && infoTeamCode !== '0' && infoTeamCode !== String(detectedTeamId).trim());
          // Trust exact official FCF team ID even when caller passed a short local nickname like "Cadet B"
          const teamNameMismatch = !hasExactInfoCode && Boolean(infoTeamName && (detectedTeamName || teamNameQuery) && !isSameTeamFuzzyWithLetter(infoTeamName, detectedTeamName || teamNameQuery, categoryQuery, expectedLetter));
          const tData = (teamCodeMismatch || teamNameMismatch) ? {} : rawTData;

          if (hasExactInfoCode && infoTeamName && getSignificantTeamTokens(detectedTeamName || '').length === 0) {
            detectedTeamName = infoTeamName;
          }
          if (tData.info?.CODCLUB && String(tData.info.CODCLUB) !== '0' && !detectedClubId) {
            detectedClubId = String(tData.info.CODCLUB);
          }
          if (tData.info?.FICHERO && !detectedEscudo) {
            detectedEscudo = tData.info.FICHERO;
          }
          if (tData.campos?.campo_juego && !detectedVenue) {
            detectedVenue = tData.campos.campo_juego;
          }
          if (Array.isArray(tData.kits) && tData.kits.length > 0) {
            detectedKits = normalizeFcfKitsListServer(tData.kits);
          }

          if (Array.isArray(tData.matches)) {
            for (const tm of tData.matches) {
              const tmSeason = extractSeasonYearFromDateServer(tm.COMIENZO1 || tm.FECHA || tm.FECHA_JORNADA || tm.COMIENZO);
              if (tmSeason && tmSeason !== targetSeasonYear) continue;
              if (!isCurrentSeason && !tmSeason) continue;
              const codActa = String(tm.CODACTA || '').trim();
              if (!codActa || codActa === '0' || seenTeamActaCodes.has(codActa)) continue;
              const tmHomeId = String(tm.CODEQUIPO_CASA || '').trim();
              const tmAwayId = String(tm.CODEQUIPO_FUERA || '').trim();
              const hasTmIds = Boolean((tmHomeId && tmHomeId !== '0') || (tmAwayId && tmAwayId !== '0'));
              const isLocal = (detectedTeamId && hasTmIds)
                ? (tmHomeId === String(detectedTeamId))
                : isSameTeamStrict(tm.NOMBRE_CASA || '', detectedTeamName || teamNameQuery);
              const hasScores = (tm.GOLES_CASA !== null && tm.GOLES_CASA !== undefined && tm.GOLES_CASA !== '');
              const isClosed = String(tm.ESTADO) !== '3' && (hasScores || String(tm.CERRADA) === '1' || String(tm.ESTADO) === '1');
              seenTeamActaCodes.add(codActa);
              playedActasForTeam.push({ codActa, matchUrl: normalizeFcfMatchUrlPath(tm.MATCH_URL || tm.matchUrl) || undefined, isLocal, isClosed });
            }
          }

          const rawPlayers = isCurrentSeason ? (tData.players || []) : [];
          if (Array.isArray(rawPlayers) && rawPlayers.length > 0) {
            for (const p of rawPlayers) {
              const firstName = (p.NOMBRE || p.nombre || p.nom || p.name || '').trim();
              const lastName1 = (p.APELLIDO1 || '').trim();
              const lastName2 = (p.APELLIDO2 || '').trim();
              const fullName = [firstName, lastName1, lastName2].filter(Boolean).join(' ');
              if (!fullName) continue;

              const pIdVal = resolveServerPlayerFcfId(p.id || p.idjugador || p.id_jugador || p.codjugador || p.codigo_jugador, fullName);
              const rawPos = String(p.posicio || p.POSICION || p.posicion || '').toLowerCase();
              const isGK = rawPos.includes('porter') || p.portero === 1 || p.portero === '1';
              const rawDorsal = String(p.dorsal ?? p.DORSAL ?? '').trim();
              playersMap.set(pIdVal, {
                id: pIdVal,
                idFcf: pIdVal,
                idjugador: pIdVal,
                name: formatPlayerDisplayNameServer(fullName),
                number: rawDorsal && rawDorsal !== '0' ? parseInt(rawDorsal, 10) : undefined,
                dorsal: rawDorsal && rawDorsal !== '0' ? rawDorsal : '',
                isGoalkeeper: isGK,
                isCaptain: p.capitan === 1 || p.capitan === '1',
                isStarter: false,
                position: isGK ? 'Portero' : (p.posicio || p.POSICION || 'Jugador de Campo'),
                matchesPlayed: Array.isArray(tData.matches) ? tData.matches.filter((m: any) => m.ESTADO === '1').length : 0
              });
            }
          }
        } catch (err) {
          console.error('Error fetching team from /api/clubs/{id}/team/{teamId}:', err);
        }
      }

      // Step 3.5: If playedActasForTeam is still empty, inspect cached group-full / group-sync snapshots for this team
      if (playedActasForTeam.length === 0) {
        const scanCachedMatches = (matchesArr: any[]) => {
          if (!Array.isArray(matchesArr)) return;
          for (const cm of matchesArr) {
            const codActa = String(cm?.codActa || cm?.CODACTA || '').trim();
            if (!codActa || codActa === '0' || seenTeamActaCodes.has(codActa)) continue;
            const mSeason = extractSeasonYearFromDateServer(cm?.date || cm?.FECHA || cm?.COMIENZO1);
            if (mSeason && mSeason !== targetSeasonYear) continue;
            const hCode = String(cm?.homeTeamCode || cm?.codEquipoCasa || cm?.CODEQUIPO_CASA || '').trim();
            const aCode = String(cm?.awayTeamCode || cm?.codEquipoFuera || cm?.CODEQUIPO_FUERA || '').trim();
            const hName = (cm?.homeTeamName || cm?.homeTeam || cm?.NOMBRE_CASA || '').trim();
            const aName = (cm?.awayTeamName || cm?.awayTeam || cm?.NOMBRE_FUERA || '').trim();
            const hasHCode = Boolean(hCode && hCode !== '0');
            const hasACode = Boolean(aCode && aCode !== '0');
            const matchH = (detectedTeamId && hasHCode) ? (hCode === detectedTeamId) : Boolean(detectedTeamName && isSameTeamStrict(hName, detectedTeamName));
            const matchA = (detectedTeamId && hasACode) ? (aCode === detectedTeamId) : Boolean(detectedTeamName && isSameTeamStrict(aName, detectedTeamName));
            if (!matchH && !matchA) continue;
            seenTeamActaCodes.add(codActa);
            playedActasForTeam.push({
              codActa,
              matchUrl: normalizeFcfMatchUrlPath(cm?.matchUrl || cm?.MATCH_URL) || undefined,
              isLocal: matchH,
              isClosed: Boolean(cm?.isClosed || cm?.status === 'FINISHED' || (cm?.homeScore !== undefined && cm?.awayScore !== undefined))
            });
          }
        };
        const allFullEntries = Array.from(fcfGroupFullCache.entries());
        const allSyncEntries = Array.from(fcfGroupSyncCache.entries());
        // Scan exact grupId first if caller supplied one
        if (grupId) {
          for (const [k, cachedFull] of allFullEntries) {
            if (!k.startsWith(`${grupId}_`)) continue;
            if (cachedFull?.payload?.seasonYear && cachedFull.payload.seasonYear !== targetSeasonYear) continue;
            scanCachedMatches(cachedFull?.payload?.matches);
          }
          for (const [k, cachedSync] of allSyncEntries) {
            if (!k.startsWith(`${grupId}_`)) continue;
            if (cachedSync?.payload?.seasonYear && cachedSync.payload.seasonYear !== targetSeasonYear) continue;
            scanCachedMatches(cachedSync?.payload?.matches);
          }
        }
        if (playedActasForTeam.length === 0) {
          for (const [, cachedFull] of allFullEntries) {
            if (cachedFull?.payload?.seasonYear && cachedFull.payload.seasonYear !== targetSeasonYear) continue;
            scanCachedMatches(cachedFull?.payload?.matches);
          }
          for (const [, cachedSync] of allSyncEntries) {
            if (cachedSync?.payload?.seasonYear && cachedSync.payload.seasonYear !== targetSeasonYear) continue;
            scanCachedMatches(cachedSync?.payload?.matches);
          }
        }
      }

      // Step 4: Merge played match actas for this exact team (prioritize cached + closed matches; fetch uncached in paced batches)
      const rosterStaffMap = new Map<string, any>();
      if (playedActasForTeam.length > 0) {
        const seenRosterActas = new Set<string>();
        const uniquePlayedActas = playedActasForTeam.filter(a => {
          const c = String(a.codActa || '').trim();
          if (!c || seenRosterActas.has(c)) return false;
          seenRosterActas.add(c);
          return true;
        });
        const sortedActas = [...uniquePlayedActas].sort((a, b) => {
          const aClosed = a.isClosed ? 1 : 0;
          const bClosed = b.isClosed ? 1 : 0;
          if (aClosed !== bClosed) return bClosed - aClosed;
          const aCached = fcfActasCache.has(String(a.codActa)) ? 1 : 0;
          const bCached = fcfActasCache.has(String(b.codActa)) ? 1 : 0;
          return bCached - aCached;
        });
        const cachedReady = sortedActas.filter(a => fcfActasCache.has(String(a.codActa)));
        const uncachedCandidates = sortedActas.filter(a => !fcfActasCache.has(String(a.codActa))).slice(0, 28);
        const selectedActas = [...cachedReady, ...uncachedCandidates];

        const wafTrippedRoster = () => ((getWafState().consecutiveFcf202Count >= 3 && Date.now() - getWafState().lastFcf202At < 15000));
        const rosterBatchSize = 3;

        for (let i = 0; i < selectedActas.length; i += rosterBatchSize) {
          const batch = selectedActas.slice(i, i + rosterBatchSize);
          await Promise.allSettled(
            batch.map(async ({ codActa, matchUrl, isLocal }) => {
              try {
                const cachedActa = fcfActasCache.get(String(codActa));
                let aJson: any = (cachedActa && isActaCompleteServer(cachedActa)) ? { data: cachedActa } : null;
                if (!aJson && !wafTrippedRoster()) {
                  aJson = await fetchActaFromWebSsr(codActa, undefined, {
                    matchUrl,
                    grupId,
                    clubId: detectedClubId,
                    teamCode: detectedTeamId,
                    temporadaId
                  });
                }
                if (!aJson && !wafTrippedRoster()) {
                  aJson = await safeFetchFcf<any>(`https://www.fcf.cat/api/acta/${encodeURIComponent(codActa)}`, null);
                }
                const aData = aJson?.data || aJson;
                if (!aData) return;

                const aMeta = aData.partido || aData.acta || aData.info || aData;
                const aSeason = extractSeasonYearFromDateServer(aMeta?.FECHA || aMeta?.COMIENZO1 || aData?.FECHA);
                if (aSeason && aSeason !== targetSeasonYear) return;

                const localId = String(aData.equipo_local?.CODEQUIPO || aData.CODEQUIPO_CASA || '').trim();
                const visId = String(aData.equipo_visitante?.CODEQUIPO || aData.CODEQUIPO_FUERA || '').trim();
                const localName = (aData.equipo_local?.NOMBRE_EQUIPO || aData.equipo_local?.nombre || '').trim();
                const visName = (aData.equipo_visitante?.NOMBRE_EQUIPO || aData.equipo_visitante?.nombre || '').trim();
                const refName = detectedTeamName || teamNameQuery;
                const hasBothIds = Boolean(detectedTeamId && localId && localId !== '0' && visId && visId !== '0');

                let localMatches = false;
                let visMatches = false;
                if (hasBothIds) {
                  localMatches = localId === detectedTeamId;
                  visMatches = visId === detectedTeamId;
                } else if (typeof isLocal === 'boolean') {
                  // SSR actas often omit CODEQUIPO and team letter; trust the fixture side verified by CODEQUIPO_CASA/FUERA unless explicit ID contradicts it
                  if (isLocal && (!localId || localId === '0' || !detectedTeamId || localId === detectedTeamId) && (!visId || visId !== detectedTeamId)) {
                    localMatches = true;
                  } else if (!isLocal && (!visId || visId === '0' || !detectedTeamId || visId === detectedTeamId) && (!localId || localId !== detectedTeamId)) {
                    visMatches = true;
                  }
                } else {
                  const strictLocal = (detectedTeamId && localId === detectedTeamId) || (!localId && isSameTeamStrict(localName, refName));
                  const strictVis = (detectedTeamId && visId === detectedTeamId) || (!visId && isSameTeamStrict(visName, refName));
                  if (strictLocal || strictVis) {
                    localMatches = strictLocal;
                    visMatches = !strictLocal && strictVis;
                  }
                }

                if (!localMatches && !visMatches) return;

                if (!detectedEscudo) {
                  if (localMatches && aData.equipo_local?.escudo) detectedEscudo = aData.equipo_local.escudo;
                  if (visMatches && aData.equipo_visitante?.escudo) detectedEscudo = aData.equipo_visitante.escudo;
                }

                const staffList = localMatches
                  ? (aData.tecnicos_equipo_local || aData.oficiales_equipo_local || [])
                  : (aData.tecnicos_equipo_visitante || aData.oficiales_equipo_visitante || []);
                if (Array.isArray(staffList)) {
                  for (const s of staffList) {
                    const sRawName = (s.nombre || s.nom || s.NOMBRE || '').trim();
                    if (!sRawName) continue;
                    const sRoleCode = String(s.tipo_nombre || s.cargo || s.carrec || s.tipo_licencia || s.rol || '').trim();
                    const { cleanName, role, roleCode } = detectTechnicalStaffRoleServer(sRawName, sRoleCode || 'Cuerpo Técnico');
                    const cleanStaffName = formatPlayerDisplayNameServer(cleanName || sRawName);
                    if (cleanStaffName && cleanStaffName.length >= 2) {
                      const sKey = generatePlayerDeduplicationKeyServer(cleanStaffName);
                      if (sKey && !rosterStaffMap.has(sKey)) {
                        rosterStaffMap.set(sKey, {
                          id: String(s.id || `ts_${sKey}`),
                          name: cleanStaffName,
                          role: role || 'Cuerpo Técnico',
                          roleCode: roleCode || 'CT',
                          license: s.licencia || s.llicencia || ''
                        });
                      }
                    }
                  }
                }

                const playerList = localMatches ? aData.jugadores_equipo_local : aData.jugadores_equipo_visitante;
                if (Array.isArray(playerList)) {
                  for (const p of playerList) {
                    const name = (p.nombre || p.nom || p.label || p.NOMBRE || '').trim();
                    if (!name) continue;
                    const pIdVal = resolveServerPlayerFcfId(p.id || p.codjugador || p.idjugador || p.id_jugador, name);
                    const fmtName = formatPlayerDisplayNameServer(name);
                    const dedupTargetKey = generatePlayerDeduplicationKeyServer(fmtName);
                    let existing = playersMap.get(pIdVal);
                    if (!existing && dedupTargetKey) {
                      for (const val of playersMap.values()) {
                        if (generatePlayerDeduplicationKeyServer(val.name || '') === dedupTargetKey) {
                          existing = val;
                          break;
                        }
                      }
                    }
                    if (!existing) {
                      playersMap.set(pIdVal, {
                        id: pIdVal,
                        idFcf: pIdVal,
                        idjugador: pIdVal,
                        name: fmtName,
                        number: p.dorsal && p.dorsal !== '0' ? parseInt(p.dorsal) : undefined,
                        dorsal: p.dorsal || '',
                        isGoalkeeper: p.portero === 1 || p.portero === '1' || p.posicion === 'Porter' || p.posicio === 'Porter',
                        isCaptain: p.capitan === '1' || p.capitan === 1,
                        isStarter: p.titular === '1' || p.titular === 1,
                        position: (p.portero === 1 || p.portero === '1' || p.posicion === 'Porter' || p.posicio === 'Porter') ? 'Portero' : 'Jugador de Campo',
                        matchesPlayed: 1
                      });
                    } else {
                      existing.matchesPlayed = (existing.matchesPlayed || 0) + 1;
                      if (!existing.number && p.dorsal && p.dorsal !== '0') {
                        existing.number = parseInt(p.dorsal);
                        existing.dorsal = p.dorsal;
                      }
                      if (p.portero === 1 || p.portero === '1') existing.isGoalkeeper = true;
                      if (p.capitan === '1' || p.capitan === 1) existing.isCaptain = true;
                    }
                  }
                }
              } catch {}
            })
          );
        }
      }

      // Step 5: HISTORICAL ACTAS SEARCH FOR SAME TEAM & EXACT REQUESTED SEASON
      if (playersMap.size === 0 && detectedClubId) {
        try {
          const histResult = await extractPlayersFromHistoricalActas({
            clubId: detectedClubId,
            teamCode: detectedTeamId,
            teamName: detectedTeamName || teamNameQuery,
            category: targetCategory,
            targetSeason: targetSeasonYear,
            preferredSeasons: [temporadaId],
            allSeasons: false
          });
          if (histResult.players.length > 0) {
            for (const p of histResult.players) {
              const pIdVal = resolveServerPlayerFcfId(p.idFcf || p.id, p.name);
              playersMap.set(pIdVal, {
                ...p,
                id: pIdVal,
                idFcf: pIdVal,
                idjugador: pIdVal,
                isFromHistoricalActas: true,
                historicalSeason: histResult.recoveredSeason
              });
            }
          }
        } catch (err) {
          console.warn('Historical actas lookup error in team-roster:', err);
        }
      }

      // Step 5.5: Fallback cached club data for same club/team AND SAME SEASON if FCF WAF blocked both API and SSR
      if (detectedTeamId) {
        for (const clubObj of customClubsCache.values()) {
          if (!clubObj || !Array.isArray(clubObj.teams)) continue;
          if (clubObj.seasonYear ? clubObj.seasonYear !== targetSeasonYear : !isCurrentSeason) continue;
          const cachedTeam = clubObj.teams.find((ct: any) =>
            String(ct.codequipo || ct.id || '') === String(detectedTeamId) &&
            (ct.seasonYear ? ct.seasonYear === targetSeasonYear : isCurrentSeason)
          );
          if (!cachedTeam) continue;
          if (detectedKits.length === 0) {
            const cachedKits = (Array.isArray(cachedTeam.kits) && cachedTeam.kits.length > 0)
              ? cachedTeam.kits
              : (Array.isArray(clubObj.kits) ? clubObj.kits : []);
            if (cachedKits.length > 0) {
              detectedKits = normalizeFcfKitsListServer(cachedKits);
            }
          }
          if (playersMap.size === 0 && Array.isArray(cachedTeam.players) && cachedTeam.players.length > 0) {
            for (const p of cachedTeam.players) {
              const pName = (p.name || p.nombre || '').trim();
              if (!pName) continue;
              const pIdVal = resolveServerPlayerFcfId(p.idFcf || p.idjugador || p.id, pName);
              playersMap.set(pIdVal, {
                ...p,
                id: pIdVal,
                idFcf: pIdVal,
                idjugador: pIdVal,
                name: formatPlayerDisplayNameServer(pName)
              });
            }
          }
          if (playersMap.size > 0 && detectedKits.length > 0) break;
        }
      }

      // Step 5.6: If kits still empty and grupId exists, query official competition equipacions
      if (detectedKits.length === 0 && grupId) {
        try {
          const compKitsData = await safeFetchFcf<any[]>(`https://www.fcf.cat/api/competition/equipacions?grupId=${encodeURIComponent(grupId)}&temporadaId=${encodeURIComponent(temporadaId)}`, [], 5000);
          if (Array.isArray(compKitsData) && compKitsData.length > 0) {
            const matchedCompKits = compKitsData.filter((k: any) => {
              const kCode = String(k.CODEQUIPO || k.codequipo || k.teamId || '').trim();
              if (detectedTeamId && kCode && kCode !== '0') {
                return kCode === String(detectedTeamId);
              }
              return Boolean(k.NOMBRE_EQUIPO && (detectedTeamName || teamNameQuery) && isSameTeamStrict(k.NOMBRE_EQUIPO, detectedTeamName || teamNameQuery));
            });
            if (matchedCompKits.length > 0) {
              detectedKits = normalizeFcfKitsListServer(matchedCompKits);
            }
          }
        } catch {}
      }

      if (detectedKits.length === 0 && (detectedClubId === '15788' || detectedClubId === '42000224' || isRipollClubNameServer(detectedTeamName || teamNameQuery))) {
        detectedKits = normalizeFcfKitsListServer(RIPOLL_OFFICIAL_KITS_FALLBACK);
      } else if (detectedKits.length > 0) {
        detectedKits = normalizeFcfKitsListServer(detectedKits);
      }

      // Step 6: Escudo resolution
      const formattedEscudo = formatServerShieldUrl(detectedEscudo, detectedTeamName || teamNameQuery);

      const { players, technicalStaff: separatedStaff } = separatePlayersAndTechnicalStaffServer(Array.from(playersMap.values()));
      for (const st of separatedStaff) {
        const sKey = generatePlayerDeduplicationKeyServer(st.name || '');
        if (sKey && !rosterStaffMap.has(sKey)) {
          rosterStaffMap.set(sKey, st);
        }
      }
      const technicalStaff = Array.from(rosterStaffMap.values());

      return res.json({
        teamName: detectedTeamName || teamNameQuery,
        teamId: detectedTeamId,
        clubId: detectedClubId,
        escudo: formattedEscudo,
        venue: detectedVenue,
        targetCategory: targetCategory || undefined,
        grupId,
        playersCount: players.length,
        players,
        technicalStaff,
        technicalTeam: technicalStaff,
        kits: detectedKits,
        isFromClubCategory: clubCategoryName ? clubCategoryName : undefined
      });
    } catch (err: any) {
      console.error('Error in /api/fcf/live/team-roster:', err);
      return res.status(500).json({ error: err.message });
    }
  });
}
