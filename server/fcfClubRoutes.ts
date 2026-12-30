import type { Express } from 'express';
import { ALL_FCF_COMPETITIONS_DIRECTORY } from '../src/lib/fcfCompetitionsDirectory.ts';
import { FCF_ALL_CATALAN_CLUBS } from '../src/lib/fcfLookup.ts';
import {
  normalizeCategoryName,
  extractCompetitiveDivision,
} from '../src/lib/teamDeduplication.ts';
import {
  extractPartidosMap,
  normalizeFcfMatchUrlPath,
} from './fcfCore.ts';
import {
  loadClubSnapshotFromDisk,
  loadGroupSnapshotFromDisk,
  persistClosedActaToDisk,
  persistClubSnapshotToDisk,
} from './fcfCacheStore.ts';
import {
  LEGACY_CLONED_PLAYER_NAMES,
  OFFICIAL_FCF_SHIELDS_MAP,
  RIPOLL_OFFICIAL_KITS_FALLBACK,
} from './fcfConstants.ts';
import {
  detectTechnicalStaffRoleServer,
  doesMatchBelongToTeam,
  extractSeasonYearFromDateServer,
  extractTeamLetter,
  formatPlayerDisplayNameServer,
  formatServerShieldUrl,
  generatePlayerDeduplicationKeyServer,
  isRipollClubNameServer,
  isSameTeamFuzzyWithLetter,
  isSameTeamStrict,
  normalizeFcfKitsListServer,
  parseFcfDateToIso,
  separatePlayersAndTechnicalStaffServer,
  toCanonicalTeamCategoryServer,
} from './fcfTeamIdentity.ts';

export interface FcfClubRoutesDeps {
  customCampsCache: Map<string, any>;
  customClubsCache: Map<string, any>;
  fcfActaUrlMap: Map<string, string>;
  fcfActasCache: Map<string, any>;
  fcfClubSummaryCache: Map<string, any>;
  fcfGroupFullCache: Map<string, any>;
  fcfGroupSyncCache: Map<string, any>;
  enrichActaTeamIdentityFromCache: (actaObj: any, codActa: string | number | null | undefined, hints?: any) => any;
  extractPlayersFromHistoricalActas: (params: any) => Promise<any>;
  fetchActaFromWebSsr: (actaId: string, externalSignal?: AbortSignal, hints?: any) => Promise<any | null>;
  fetchClubOverviewFromWebSsr: (clubId: string, temporadaId?: string, externalSignal?: AbortSignal) => Promise<any | null>;
  fetchClubTeamRosterFromWebSsr: (clubId: string, teamCode: string, temporadaId?: string) => Promise<any | null>;
  formatFcfShieldUrl: (urlOrName?: string) => string;
  geocodeAddressOrQuery: (query: string) => Promise<any>;
  getKnownRipollGroupId: (teamCode: string, temporadaId: string) => string | undefined;
  getWafState: () => { consecutiveFcf202Count: number; lastFcf202At: number };
  isActaCompleteServer: (aData: any, expectedGoalsCount?: number) => boolean;
  isKnownRipollTeamCode: (teamCode: string) => boolean;
  resolveFcfTemporadaId: (seasonOrTid?: string) => { primaryTid: string; fallbackTids: string[]; seasonYear: string };
  safeFetchFcf: <T = any>(url: string, fallbackValue?: T, ...rest: any[]) => Promise<T>;
}

export function registerFcfClubRoutes(app: Express, deps: FcfClubRoutesDeps) {
  const {
    customCampsCache,
    customClubsCache,
    fcfActaUrlMap,
    fcfActasCache,
    fcfClubSummaryCache,
    fcfGroupFullCache,
    fcfGroupSyncCache,
    enrichActaTeamIdentityFromCache,
    extractPlayersFromHistoricalActas,
    fetchActaFromWebSsr,
    fetchClubOverviewFromWebSsr,
    fetchClubTeamRosterFromWebSsr,
    formatFcfShieldUrl,
    geocodeAddressOrQuery,
    getKnownRipollGroupId,
    getWafState,
    isActaCompleteServer,
    isKnownRipollTeamCode,
    resolveFcfTemporadaId,
    safeFetchFcf,
  } = deps;

  app.get('/api/fcf/camp/:id', async (req, res) => {
    try {
      const { id } = req.params;
      if (customCampsCache.has(id)) {
        return res.json({ data: [customCampsCache.get(id)] });
      }
      const data = await safeFetchFcf<any>(`https://www.fcf.cat/api/camps/${encodeURIComponent(id)}`, null);
      if (!data || !data.data || !Array.isArray(data.data) || data.data.length === 0) {
        if (id.includes('_')) {
          const decoded = decodeURIComponent(id.split('_').pop() || '');
          const geocoded = await geocodeAddressOrQuery(decoded);
          if (geocoded) {
            return res.json({
              data: [{
                nombre: geocoded.venue || `Pavelló de ${decoded}`,
                direccion: geocoded.streetAddress || '',
                localidad: geocoded.city || decoded,
                codigo_postal: geocoded.postalCode || '',
                provincia: geocoded.province || '',
                latitud: String(geocoded.latitude),
                longitud: String(geocoded.longitude)
              }]
            });
          }
        }
        return res.json({ data: [] });
      }
      return res.json(data);
    } catch (err: any) {
      console.error('Error in /api/fcf/camp/:id:', err);
      return res.status(200).json({ data: [] });
    }
  });

  function resolveOfficialGroupForTeam(teamName: string, categoryName: string, teamLetter?: string) {
    const catLower = (categoryName || '').toLowerCase().trim();
    const letter = (teamLetter || 'A').toUpperCase();

    let targetCat = 'infantil';
    if (catLower.includes('preferent')) targetCat = 'preferent';
    else if (catLower.includes('juvenil')) targetCat = 'juvenil';
    else if (catLower.includes('cadet')) targetCat = 'cadet';
    else if (catLower.includes('benjam')) targetCat = 'benjam';
    else if (catLower.includes('aleví') || catLower.includes('alevi')) targetCat = 'aleví';
    else if (catLower.includes('femen') || catLower.includes('noies')) targetCat = 'femení';
    else if (catLower.includes('segona')) targetCat = 'segona';

    const match = ALL_FCF_COMPETITIONS_DIRECTORY.find((d: any) => {
      const dName = (d.name || d.categoryName || '').toLowerCase();
      if (!dName.includes(targetCat)) return false;
      if (!Array.isArray(d.teams)) return false;
      return d.teams.some((tn: string) => {
        const tnL = tn.toLowerCase();
        if (!isRipollClubNameServer(tnL)) return false;
        const tnLetter = extractTeamLetter(tn) || 'A';
        return tnLetter === letter;
      });
    });

    if (match) return match;

    return ALL_FCF_COMPETITIONS_DIRECTORY.find((d: any) => {
      const dName = (d.name || d.categoryName || '').toLowerCase();
      return dName.includes(targetCat);
    }) || null;
  }

  // API endpoint: Live FCF Club Details (info, contacts, teams, junta directiva, kits, and pavilion)
  app.get('/api/fcf/club/:id', async (req, res) => {
    const reqAbortController = new AbortController();
    res.on('close', () => {
      if (!res.writableFinished) {
        reqAbortController.abort();
      }
    });
    const reqSignal = reqAbortController.signal;

    try {
      const { id } = req.params;
      const forceRefresh = req.query.refresh === 'true' || req.query.refresh === '1';
      const seasonQuery = (req.query.season as string || '').trim();
      const rawTidParam = (req.query.temporadaId as string || '').trim();

      // Resolve official FCF temporadaId and target season year
      const seasonResolution = resolveFcfTemporadaId(seasonQuery || rawTidParam);
      const { primaryTid, fallbackTids, seasonYear: targetSeasonYear } = seasonResolution;
      let temporadaId = primaryTid;

      const cacheKey = `${id}_${temporadaId}_${targetSeasonYear}`;
      if (!forceRefresh) {
        let cached = customClubsCache.get(cacheKey);
        if (!cached) {
          const diskClub = loadClubSnapshotFromDisk(cacheKey);
          if (diskClub?.payload) {
            cached = diskClub.payload;
            customClubsCache.set(cacheKey, cached);
          }
        }
        if (cached && Array.isArray(cached.teams) && cached.teams.length > 0) {
          // Only serve cache if at least one team has real groups or players populated
          const hasValidData = cached.teams.some((t: any) => 
            (Array.isArray(t.realGroups) && t.realGroups.length > 0) || 
            (Array.isArray(t.players) && t.players.length > 0)
          );
          if (hasValidData) {
            return res.json({ data: cached });
          }
        }
      }

      let data = await safeFetchFcf<any>(`https://www.fcf.cat/api/clubs/${encodeURIComponent(id)}?temporadaId=${encodeURIComponent(temporadaId)}`, {}, 7000, reqSignal);
      if (reqSignal.aborted || res.writableEnded) return;
      if (data?.data && Array.isArray(data.data.teams) && data.data.teams.length > 0) {
        fcfClubSummaryCache.set(`${id}_${temporadaId}`, { timestamp: Date.now(), data });
      }
      let clubData = data?.data || {};
      let info = clubData.info || {};
      let people = Array.isArray(clubData.people) ? clubData.people : [];
      let teams = Array.isArray(clubData.teams) ? clubData.teams : [];
      const clubHadOfficialTeamsFromFcf = teams.length > 0;
      let clubMatches = Array.isArray(clubData.matches) ? clubData.matches : [];

      // Fallback: If clubMatches is empty, try the specific partidos endpoint
      if (clubMatches.length === 0) {
        const matchesData = await safeFetchFcf<any>(`https://www.fcf.cat/api/clubs/${encodeURIComponent(id)}/partidos?temporadaId=${encodeURIComponent(temporadaId)}`, {}, 7000, reqSignal);
        if (reqSignal.aborted || res.writableEnded) return;
        if (Array.isArray(matchesData?.data)) {
          clubMatches = matchesData.data;
        } else if (Array.isArray(matchesData)) {
          clubMatches = matchesData;
        }
      }

      if (clubMatches.length > 0) {
        console.log(`[DEBUG] Found ${clubMatches.length} matches at club level for club ${id}`);
      }

      // If initial fetch returned no teams, check fallbacks or SSR overview
      if (teams.length === 0) {
        for (const fbTid of fallbackTids) {
          if (fbTid === temporadaId || reqSignal.aborted) continue;
          const fbRes = await safeFetchFcf<any>(`https://www.fcf.cat/api/clubs/${encodeURIComponent(id)}?temporadaId=${encodeURIComponent(fbTid)}`, {}, 7000, reqSignal);
          if (Array.isArray(fbRes?.data?.teams) && fbRes.data.teams.length > 0) {
            temporadaId = fbTid;
            clubData = fbRes.data;
            info = { ...clubData.info, ...info };
            if (Array.isArray(clubData.people) && clubData.people.length > 0) people = clubData.people;
            teams = clubData.teams;
            break;
          }
        }
        if (teams.length === 0 && !reqSignal.aborted) {
          const ssrClubOverview = await fetchClubOverviewFromWebSsr(id, temporadaId, reqSignal);
          if (ssrClubOverview?.data) {
            clubData = { ...clubData, ...ssrClubOverview.data };
            info = { ...ssrClubOverview.data.info, ...info };
            if (Array.isArray(ssrClubOverview.data.people) && ssrClubOverview.data.people.length > 0 && people.length === 0) {
              people = ssrClubOverview.data.people;
            }
            if (Array.isArray(ssrClubOverview.data.teams) && ssrClubOverview.data.teams.length > 0) {
              teams = ssrClubOverview.data.teams;
            }
            if (Array.isArray(ssrClubOverview.data.matches) && ssrClubOverview.data.matches.length > 0 && clubMatches.length === 0) {
              clubMatches = ssrClubOverview.data.matches;
            }
          }
        }
      }

      // Filter strictly for futsal teams (excluding soccer/11-a-side)
      teams = teams.filter((t: any) => {
        const cat = (t.categoria_nombre || '').toLowerCase();
        const name = (t.nombre_equipo || t.nombre || '').toLowerCase();
        const isGrass = cat.includes('futbol 11') || cat.includes('futbol 7') || cat.includes('camp') || name.includes('f.c.') || name.includes('u.e.');
        if (isGrass && !cat.includes('sala') && !name.includes('sala') && !name.includes('fs')) return false;
        return true;
      });

      // If still 0 teams and this is EFS Ripoll (15788 / 42000224), seed with official registered club teams for the requested season
      if (teams.length === 0 && (id === '15788' || id === '42000224')) {
        const baseRipollTeams = [
          { codequipo: '52338694', nombre_equipo: 'ESCOLA FUTBOL SALA RIPOLL, CLUB ', categoria_nombre: 'LLIGA PREFERENT CATALANA FUTBOL SALA', letra_equipo: 'A' },
          { codequipo: '48441225', nombre_equipo: 'ESCOLA FUTBOL SALA RIPOLL, CLUB ', categoria_nombre: 'LLIGA PRIMERA DIVISIÓ JUVENIL FUTBOL SALA', letra_equipo: 'A' },
          { codequipo: '48440993', nombre_equipo: 'ESCOLA FUTBOL SALA RIPOLL, CLUB ', categoria_nombre: 'LLIGA PRIMERA DIVISIÓ CADET FUTBOL SALA', letra_equipo: 'A' },
          { codequipo: '48441102', nombre_equipo: 'ESCOLA FUTBOL SALA RIPOLL, CLUB ', categoria_nombre: 'LLIGA SEGONA DIVISIÓ CADET FUTBOL SALA', letra_equipo: 'B' },
          { codequipo: '48440825', nombre_equipo: 'ESCOLA FUTBOL SALA RIPOLL, CLUB ', categoria_nombre: 'FASE PREVIA INFANTIL GIRONA FUTBOL SALA', letra_equipo: 'A' },
          { codequipo: '42204408', nombre_equipo: 'ESCOLA FUTBOL SALA RIPOLL, CLUB ', categoria_nombre: 'LLIGA BENJAMÍ FUTBOL SALA', letra_equipo: 'A' },
          { codequipo: '58235320', nombre_equipo: 'ESCOLA FUTBOL SALA RIPOLL, CLUB ', categoria_nombre: 'LLIGA SEGONA DIVISIÓ FEMENÍ FUTBOL SALA', letra_equipo: 'A' },
          { codequipo: '54324548', nombre_equipo: 'ESCOLA FUTBOL SALA RIPOLL', categoria_nombre: 'LLIGA INFANTIL FEMENÍ FUTBOL SALA', letra_equipo: 'A' }
        ];
        if (temporadaId === '22') {
          baseRipollTeams.push(
            { codequipo: '48440031', nombre_equipo: 'ESCOLA FUTBOL SALA RIPOLL, CLUB ', categoria_nombre: 'LLIGA ALEVÍ FUTBOL SALA', letra_equipo: 'A' }
          );
        } else if (temporadaId === '21') {
          baseRipollTeams.push(
            { codequipo: '50906215', nombre_equipo: 'ESCOLA FUTBOL SALA RIPOLL, CLUB , B', categoria_nombre: 'LLIGA SEGONA DIVISIÓ INFANTIL FUTBOL SALA', letra_equipo: 'B' }
          );
        }
        teams = baseRipollTeams;
      }

      // The official FCF platform has two club IDs:
      // CODCLUB (internal federative code, e.g. 15788) where people (Junta Directiva) is often stored
      // CODIGO_CLUB_REAL / clave_acceso (e.g. 42000224) where teams/camps are often linked
      const codClub = info.CODCLUB ? String(info.CODCLUB) : '';
      const codReal = info.CODIGO_CLUB_REAL ? String(info.CODIGO_CLUB_REAL) : '';
      const altId = (codClub && codClub !== id) ? codClub : ((codReal && codReal !== id) ? codReal : '');

      if (altId) {
        try {
          const altJson = await safeFetchFcf<any>(`https://www.fcf.cat/api/clubs/${encodeURIComponent(altId)}?temporadaId=${encodeURIComponent(temporadaId)}`, {});
          if (altJson.data) {
            if (Array.isArray(altJson.data.people) && altJson.data.people.length > 0) {
              people = altJson.data.people;
            }
            if ((!teams || teams.length === 0) && Array.isArray(altJson.data.teams) && altJson.data.teams.length > 0) {
              teams = altJson.data.teams.filter((t: any) => {
                const cat = (t.categoria_nombre || '').toLowerCase();
                const name = (t.nombre_equipo || t.nombre || '').toLowerCase();
                const isGrass = cat.includes('futbol 11') || cat.includes('futbol 7') || cat.includes('camp') || name.includes('f.c.') || name.includes('u.e.');
                if (isGrass && !cat.includes('sala') && !name.includes('sala') && !name.includes('fs')) return false;
                return true;
              });
            } else if (Array.isArray(altJson.data.teams) && altJson.data.teams.length > teams.length) {
              teams = altJson.data.teams.filter((t: any) => {
                const cat = (t.categoria_nombre || '').toLowerCase();
                const name = (t.nombre_equipo || t.nombre || '').toLowerCase();
                const isGrass = cat.includes('futbol 11') || cat.includes('futbol 7') || cat.includes('camp') || name.includes('f.c.') || name.includes('u.e.');
                if (isGrass && !cat.includes('sala') && !name.includes('sala') && !name.includes('fs')) return false;
                return true;
              });
            }
            if (altJson.data.info) {
              info = { ...altJson.data.info, ...info };
            }
          }
        } catch (e) {}
      }

      // Extract President, Secretari, Tresorer from people
      const presObj = Array.isArray(people) ? people.find((p: any) => /president/i.test(p.TIPO || '')) : null;
      if (presObj && !info.NOMBRE_RESP) {
        info.NOMBRE_RESP = presObj.NOMBRE_PERSONA?.trim();
      }

      // Inspect and enrich all official teams with official squad players, real groups and seasons
      let campos: any = null;
      let kits: any[] = [];
      let campDetails: any = null;

      // Ensure all registered teams of the club across groups (e.g. Ripoll B Infantil, codequipo 50906215) are included
      const clubNameCheck = ((info.NOMBRE || '') + ' ' + (info.nom || '')).toLowerCase();
      const isRipoll = id === '15788' || id === '42000224' || isRipollClubNameServer(clubNameCheck);

      if (isRipoll && targetSeasonYear === '2025-2026') {
        if (!teams.some((t: any) => String(t.codequipo) === '50906215')) {
          teams.push({
            codequipo: '50906215',
            nombre_equipo: 'ESCOLA FUTBOL SALA RIPOLL, CLUB , B',
            nombre: 'ESCOLA FUTBOL SALA RIPOLL, CLUB , B',
            letra_equipo: 'B',
            letra: 'B',
            letter: 'B',
            categoria_nombre: 'LLIGA SEGONA DIVISIÓ INFANTIL FUTBOL SALA',
            division_nombre: 'Segona Divisió',
            division: 'Segona Divisió'
          });
        }
      }

      if (Array.isArray(teams) && teams.length > 0) {
        const clubIdsToTry = [id, codReal, codClub, ...(isRipoll ? ['42000224', '15788'] : [])].filter(Boolean);
        const targetClubId = clubIdsToTry[0] || id;

        // Phase 1: Fetch base team data (roster, matches, kits) for all registered teams
        const detectedInternalClubIds = new Set<string>();
        if (codReal && codReal !== '0') detectedInternalClubIds.add(codReal);
        if (info.CLAVE_ACCESO && String(info.CLAVE_ACCESO) !== '0') detectedInternalClubIds.add(String(info.CLAVE_ACCESO));
        if (isRipoll) detectedInternalClubIds.add('42000224');

        const fetchBaseTeamData = async (t: any) => {
          const teamCode = t.codequipo;
          if (!teamCode) return { team: t, finalTData: {} as any };
          try {
            const teamUrl = `https://www.fcf.cat/api/clubs/${encodeURIComponent(targetClubId)}/team/${encodeURIComponent(teamCode)}?temporadaId=${encodeURIComponent(temporadaId)}`;
            const teamData = await safeFetchFcf<any>(teamUrl, {}, 8000, reqSignal);
            let finalTData = teamData?.data || {};
            const rawApiCode = String(finalTData?.info?.CODEQUIPO || finalTData?.info?.codequipo || '').trim();
            if (rawApiCode && rawApiCode !== '0' && rawApiCode !== String(teamCode).trim()) {
              finalTData = {};
            }
            if (!Array.isArray(finalTData.players) || finalTData.players.length === 0 || !Array.isArray(finalTData.matches) || finalTData.matches.length === 0) {
              const ssrTeamData = await fetchClubTeamRosterFromWebSsr(targetClubId, String(teamCode), temporadaId);
              const ssrInfoCode = String(ssrTeamData?.data?.info?.CODEQUIPO || ssrTeamData?.data?.info?.codequipo || '').trim();
              if (ssrTeamData?.data && (!ssrInfoCode || ssrInfoCode === '0' || ssrInfoCode === String(teamCode).trim())) {
                finalTData = {
                  ...finalTData,
                  ...ssrTeamData.data,
                  players: (Array.isArray(ssrTeamData.data.players) && ssrTeamData.data.players.length > 0) ? ssrTeamData.data.players : finalTData.players,
                  matches: (Array.isArray(finalTData.matches) && finalTData.matches.length > 0) ? finalTData.matches : (ssrTeamData.data.matches || []),
                  tecnicos: (Array.isArray(ssrTeamData.data.tecnicos) && ssrTeamData.data.tecnicos.length > 0) ? ssrTeamData.data.tecnicos : finalTData.tecnicos,
                  kits: (Array.isArray(finalTData.kits) && finalTData.kits.length > 0) ? finalTData.kits : (ssrTeamData.data.kits || [])
                };
              }
            }

            // Discover internal COD_CLUB used by FCF for amistosos (e.g. 42000224 for Ripoll 15788)
            if (Array.isArray(finalTData.kits)) {
              for (const k of finalTData.kits) {
                if (k?.COD_CLUB && String(k.COD_CLUB) !== '0') {
                  detectedInternalClubIds.add(String(k.COD_CLUB));
                }
              }
            }
            if (finalTData.info?.CODIGO_CLUB_REAL && String(finalTData.info.CODIGO_CLUB_REAL) !== '0') {
              detectedInternalClubIds.add(String(finalTData.info.CODIGO_CLUB_REAL));
            }
            if (finalTData.info?.CODCLUB && String(finalTData.info.CODCLUB) !== '0') {
              detectedInternalClubIds.add(String(finalTData.info.CODCLUB));
            }
            if (finalTData.info?.CLAVE_ACCESO && String(finalTData.info.CLAVE_ACCESO) !== '0') {
              detectedInternalClubIds.add(String(finalTData.info.CLAVE_ACCESO));
            }
            if (Array.isArray(finalTData.matches)) {
              for (const m of finalTData.matches) {
                if (String(m?.CODEQUIPO_CASA || '') === String(teamCode) && m?.CODCLUB_CASA && String(m.CODCLUB_CASA) !== '0') {
                  detectedInternalClubIds.add(String(m.CODCLUB_CASA));
                }
                if (String(m?.CODEQUIPO_FUERA || '') === String(teamCode) && m?.CODCLUB_FUERA && String(m.CODCLUB_FUERA) !== '0') {
                  detectedInternalClubIds.add(String(m.CODCLUB_FUERA));
                }
              }
            }

            return { team: t, finalTData };
          } catch {
            return { team: t, finalTData: {} as any };
          }
        };

        const baseTeamEntries: Array<{ team: any; finalTData: any }> = [];
        for (let i = 0; i < teams.length; i += 3) {
          if (reqSignal.aborted) break;
          const batch = teams.slice(i, i + 3);
          const batchRes = await Promise.all(batch.map(fetchBaseTeamData));
          baseTeamEntries.push(...batchRes);
        }

        // Phase 2: Fetch official FCF friendly matches once at club level from /api/competition/amistosos
        const officialFriendlyMatches: any[] = [];
        const seenFriendlyKeys = new Set<string>();
        const seasonYearsMatch = targetSeasonYear.match(/^(\d{4})-(\d{4})$/);
        const friendlyDateStart = seasonYearsMatch ? `${seasonYearsMatch[1]}-07-01` : '2026-07-01';
        const friendlyDateEnd = seasonYearsMatch ? `${seasonYearsMatch[2]}-06-30` : '2027-06-30';

        const amistososClubCandidates = Array.from(new Set([
          ...Array.from(detectedInternalClubIds),
          codClub,
          id
        ].filter(c => c && c !== '0')));

        let rawFriendlyRows: any[] = [];
        if (!reqSignal.aborted) {
          for (const candClub of amistososClubCandidates) {
            if (reqSignal.aborted) break;
            const amUrl = `https://www.fcf.cat/api/competition/amistosos?fecha_inicio=${encodeURIComponent(friendlyDateStart)}&fecha_fin=${encodeURIComponent(friendlyDateEnd)}&club=${encodeURIComponent(candClub)}`;
            const amData = await safeFetchFcf<any>(amUrl, {}, 8000, reqSignal);
            const rows = Array.isArray(amData?.processedRows)
              ? amData.processedRows
              : (Array.isArray(amData?.data) ? amData.data : (Array.isArray(amData) ? amData : []));
            if (rows.length > 0) {
              rawFriendlyRows = rows;
              break;
            }
          }
        }

        const registeredTeamCodesSet = new Set(teams.map((t: any) => String(t.codequipo || '')).filter(Boolean));
        const allOurClubCodesSet = new Set<string>([...amistososClubCandidates, ...clubIdsToTry].map(String));

        const pushNormalizedFriendly = (row: any) => {
          if (!row) return;
          const hCode = row.CODEQUIPO_CASA ? String(row.CODEQUIPO_CASA).trim() : '';
          const aCode = row.CODEQUIPO_FUERA ? String(row.CODEQUIPO_FUERA).trim() : '';
          const hName = String(row.NOMEQUIPO_CASA || row.NOMBRE_CASA || row.CASA || '').trim();
          const aName = String(row.NOMEQUIPO_FUERA || row.NOMBRE_FUERA || row.FUERA || '').trim();
          if (!hName || !aName || /descans|bye/i.test(hName) || /descans|bye/i.test(aName)) return;

          const catText = `${row.categoria || ''} ${row.competicion || ''} ${row.NOMBRE_COMPETICION || ''}`.toLowerCase();
          const matchesRegisteredTeam = (hCode && registeredTeamCodesSet.has(hCode)) || (aCode && registeredTeamCodesSet.has(aCode));
          const isGrassFriendly = !matchesRegisteredTeam && (
            catText.includes('futbol 11') ||
            catText.includes('futbol 7') ||
            /\bf11\b|\bf7\b/.test(catText) ||
            ((catText.includes('futbol') && !catText.includes('sala') && !catText.includes('futsal')) && !isRipoll)
          );
          if (isGrassFriendly) return;

          const rawDatePart = row.FECHA
            ? String(row.FECHA).slice(0, 10)
            : (row.FECHA_FORMATTED ? parseFcfDateToIso(row.FECHA_FORMATTED).date : (row.COMIENZO1 ? String(row.COMIENZO1).slice(0, 10) : ''));
          const rawTimePart = row.HORA_COMIENZO ? String(row.HORA_COMIENZO).trim().slice(0, 5) : '';
          const comienzo1 = rawDatePart ? (rawTimePart ? `${rawDatePart} ${rawTimePart}:00` : rawDatePart) : (row.COMIENZO1 || row.FECHA_FORMATTED || '');

          if (rawDatePart) {
            const dtM = rawDatePart.match(/^(\d{4})-(\d{2})/);
            if (dtM) {
              const yr = parseInt(dtM[1], 10);
              const mo = parseInt(dtM[2], 10);
              const startYr = mo >= 7 ? yr : yr - 1;
              if (`${startYr}-${startYr + 1}` !== targetSeasonYear) return;
            }
          }

          const rawEstado = String(row.ESTADO ?? '0').trim();
          const isClosedActa = String(row.ACTA_CERRADA) === '1' || String(row.CERRADA) === '1' || rawEstado === '1' || rawEstado === '6';
          const pickScore = (...vals: any[]) => {
            for (const v of vals) {
              if (v !== undefined && v !== null && String(v).trim() !== '') return v;
            }
            return null;
          };
          const rawGolesCasa = isClosedActa
            ? pickScore(row.acta_goles_casa, row.goles_casa, row.PARTIDO_GOLES_CASA, row.GOLES_CASA)
            : pickScore(row.acta_goles_casa, row.goles_casa);
          const rawGolesFuera = isClosedActa
            ? pickScore(row.acta_goles_fuera, row.goles_fuera, row.PARTIDO_GOLES_VISITANTE, row.GOLES_FUERA)
            : pickScore(row.acta_goles_fuera, row.goles_fuera);
          const codActaVal = row.CODACTA && String(row.CODACTA) !== '0'
            ? String(row.CODACTA)
            : (row.ACTA_REAL_ID && String(row.ACTA_REAL_ID) !== '0' ? String(row.ACTA_REAL_ID) : '');

          const dedupKey = codActaVal
            ? `acta_${codActaVal}`
            : `row_${rawDatePart}_${rawTimePart}_${hCode || hName}_${aCode || aName}`;
          if (seenFriendlyKeys.has(dedupKey)) return;
          seenFriendlyKeys.add(dedupKey);

          const rawCompTitle = String(row.NOMBRE_COMPETICION || row.competicion || '').trim();
          officialFriendlyMatches.push({
            CODGRUPO: '0',
            JORNADA: '0',
            CODACTA: codActaVal,
            CODDESIGNACION: row.CODDESIGNACION || '',
            CODEQUIPO_CASA: hCode,
            CODEQUIPO_FUERA: aCode,
            NOMBRE_CASA: hName,
            NOMBRE_FUERA: aName,
            ESCUDO_CASA: row.logo_casa || row.ESCUDO_CASA || '',
            ESCUDO_FUERA: row.logo_fuera || row.ESCUDO_FUERA || '',
            CODCLUB_CASA: String(row.EFFECTIVE_CLUB_CASA || row.NC_CODIGO_CLUB_CASA || row.CODIGO_CLUB || ''),
            CODCLUB_FUERA: String(row.EFFECTIVE_CLUB_FUERA || row.NC_CODIGO_CLUB_FUERA || row.CODIGO_CLUB_FUERA || ''),
            CLAVE_CLUB_CASA: String(row.CLAVE_CLUB_CASA || ''),
            CLAVE_CLUB_FUERA: String(row.CLAVE_CLUB_FUERA || ''),
            CAMPO: String(row.campo || row.NOMBRE_CAMPO || row.CAMPO || '').trim(),
            ARBITRO: String(row.arbitro || row.NOMBRE_ARBITRO || '').trim(),
            GOLES_CASA: rawGolesCasa,
            GOLES_FUERA: rawGolesFuera,
            COMIENZO1: comienzo1,
            FECHA: rawDatePart,
            ESTADO: rawEstado,
            CERRADA: isClosedActa ? '1' : '0',
            ACTA_CERRADA: isClosedActa ? '1' : '0',
            NOMBRE_COMPETICION: rawCompTitle || 'Amistoso Oficial FCF',
            GRUPO: row.categoria ? `Amistós · ${row.categoria}` : 'Amistós Oficial',
            CATEGORY_AMISTOSO: String(row.categoria || ''),
            _isOfficialFriendly: true
          });
        };

        for (const row of rawFriendlyRows) pushNormalizedFriendly(row);
        if (Array.isArray(clubMatches) && clubMatches.length > 0) {
          for (const cm of clubMatches) {
            const cmGrp = String(cm?.CODGRUPO ?? '0').trim();
            const cmComp = String(cm?.NOMBRE_COMPETICION || cm?.competicion || '').toLowerCase();
            if (!cmGrp || cmGrp === '0' || cmComp.includes('amist')) {
              pushNormalizedFriendly(cm);
            }
          }
        }

        // Include any extra futsal teams discovered in official FCF friendlies that aren't in clubData.teams (e.g. Aleví preseason/tournament friendlies)
        const extraTeamsToFetch: any[] = [];
        for (const fm of officialFriendlyMatches) {
          const checkSide = (sideCode: string, sideName: string, clubCodes: string[]) => {
            if (!sideCode || sideCode === '0' || registeredTeamCodesSet.has(sideCode)) return;
            const belongsToOurClub = clubCodes.some(c => c && allOurClubCodesSet.has(String(c))) ||
              (isRipoll && isRipollClubNameServer(sideName));
            if (!belongsToOurClub) return;

            const catStr = String(fm.CATEGORY_AMISTOSO || fm.NOMBRE_COMPETICION || 'FUTBOL SALA').trim();
            const letterMatch = sideName.match(/"([A-Z])"|\b([A-Z])$/);
            const letter = letterMatch ? (letterMatch[1] || letterMatch[2] || 'A') : 'A';
            registeredTeamCodesSet.add(sideCode);
            extraTeamsToFetch.push({
              codequipo: sideCode,
              nombre_equipo: sideName,
              nombre: sideName,
              letra_equipo: letter,
              letra: letter,
              categoria_nombre: catStr,
              division_nombre: extractCompetitiveDivision(catStr)
            });
          };

          checkSide(fm.CODEQUIPO_CASA, fm.NOMBRE_CASA, [fm.CODCLUB_CASA, fm.CLAVE_CLUB_CASA]);
          checkSide(fm.CODEQUIPO_FUERA, fm.NOMBRE_FUERA, [fm.CODCLUB_FUERA, fm.CLAVE_CLUB_FUERA]);
        }

        if (extraTeamsToFetch.length > 0 && !reqSignal.aborted) {
          for (let i = 0; i < extraTeamsToFetch.length; i += 3) {
            if (reqSignal.aborted) break;
            const extraEntries = await Promise.all(extraTeamsToFetch.slice(i, i + 3).map(fetchBaseTeamData));
            baseTeamEntries.push(...extraEntries);
          }
        }

        const enrichSingleTeam = async ({ team: t, finalTData }: { team: any; finalTData: any }) => {
          const teamCode = t.codequipo;
          if (!teamCode) {
            return { ...t, players: [], realGroups: [], seasonYear: targetSeasonYear, seasons: [targetSeasonYear] };
          }
          try {
            const tInfo = finalTData.info || {};
            if (!campos && finalTData.campos) campos = finalTData.campos;
            if ((!kits || kits.length === 0) && Array.isArray(finalTData.kits) && finalTData.kits.length > 0) {
              kits = normalizeFcfKitsListServer(finalTData.kits);
            }

            // Merge missing info fields from team's official registration
            if (!info.DOMICILIO && tInfo.DOMICILIO) info.DOMICILIO = tInfo.DOMICILIO.trim();
            if (!info.CODIGO_POSTAL && tInfo.CODIGO_POSTAL) info.CODIGO_POSTAL = tInfo.CODIGO_POSTAL.trim();
            if ((!info.LOCALIDAD || /^\d+$/.test(info.LOCALIDAD)) && tInfo.LOCALIDAD && !/^\d+$/.test(tInfo.LOCALIDAD)) {
              info.LOCALIDAD = tInfo.LOCALIDAD.trim();
            }
            if (!info.PROVINCIA && tInfo.PROVINCIA) info.PROVINCIA = tInfo.PROVINCIA.trim();
            if (!info.TELEFONO && (tInfo.TELEFONO_1 || tInfo.TELEFONO_2)) {
              info.TELEFONO = [tInfo.TELEFONO_1, tInfo.TELEFONO_2].filter(Boolean).join(' / ');
            }
            if (!info.TELEFONO_1 && tInfo.TELEFONO_1) info.TELEFONO_1 = tInfo.TELEFONO_1.trim();
            if (!info.TELEFONO_2 && tInfo.TELEFONO_2) info.TELEFONO_2 = tInfo.TELEFONO_2.trim();
            if (!info.EMAIL && tInfo.EMAIL) info.EMAIL = tInfo.EMAIL.trim();
            if (!info.NOMBRE_RESP && tInfo.NOMBRE_RESP) info.NOMBRE_RESP = tInfo.NOMBRE_RESP.trim();
            if (!info.WEB && tInfo.WEB) info.WEB = tInfo.WEB.trim();
            if (!info.FICHERO && tInfo.FICHERO) info.FICHERO = tInfo.FICHERO;

            const isCleanPlayer = (n?: string) => {
              if (!n) return false;
              const s = n.trim().toLowerCase();
              if (s.length < 2) return false;
              if (/^(jugador|jugadora|jugador\/a|desconegut|sense nom|vacante|cap jugador|n\/a|null|undefined|---|\.|\?)$/i.test(s)) return false;
              if (/^(entrenador|delegat|delegat de camp|delegat de club|auxiliar|metge|fisioterapeuta|preparador|cos tècnic|encarregat|president|vicepresident|secretari|tresorer|vocal|arbitre|àrbitre)/i.test(s)) return false;
              if (/^(entrenador:|delegat:|auxiliar:|d:|e:)/i.test(s)) return false;
              return true;
            };

            const rawPlayers = Array.isArray(finalTData.players) ? finalTData.players : [];
            const rawTecnicos = [
              ...(Array.isArray(finalTData.staff) ? finalTData.staff : []),
              ...(Array.isArray(finalTData.tecnicos) ? finalTData.tecnicos : []),
              ...(Array.isArray(finalTData.cuerpo_tecnico) ? finalTData.cuerpo_tecnico : [])
            ];

            // Strictly separate technical staff and real players from team registration
            const { players: separatedRawPlayers, technicalStaff: separatedInitialStaff } = separatePlayersAndTechnicalStaffServer(rawPlayers);
            const teamStaffMap = new Map<string, any>();

            separatedInitialStaff.forEach((s: any) => {
              const k = generatePlayerDeduplicationKeyServer(s.name || '');
              if (k) teamStaffMap.set(k, s);
            });

            rawTecnicos.forEach((tItem: any) => {
              const tRawName = (tItem.NOMBRE || tItem.nombre || tItem.nom || '').trim();
              if (tRawName && isCleanPlayer(tRawName)) {
                const { cleanName, role } = detectTechnicalStaffRoleServer(tRawName, tItem.CARGO || tItem.cargo || tItem.tipo_nombre || tItem.carrec || 'Cuerpo Técnico');
                const fmt = formatPlayerDisplayNameServer(cleanName || tRawName);
                if (fmt && fmt.length >= 2) {
                  const k = generatePlayerDeduplicationKeyServer(fmt);
                  if (!teamStaffMap.has(k)) {
                    teamStaffMap.set(k, {
                      id: tItem.id || `ts_${k}`,
                      name: fmt,
                      role: role || 'Cuerpo Técnico',
                      license: tItem.licencia || tItem.llicencia || ''
                    });
                  }
                }
              }
            });

            const cleanPlayers = separatedRawPlayers.filter((p: any) => isCleanPlayer(p.name));

            const teamApiMatches = Array.isArray(finalTData.matches) ? finalTData.matches : [];
            const clubLevelLeagueMatches = Array.isArray(clubMatches)
              ? clubMatches.filter((cm: any) => String(cm?.CODGRUPO ?? '0').trim() !== '0' && !String(cm?.NOMBRE_COMPETICION || cm?.competicion || '').toLowerCase().includes('amist'))
              : [];
            const rawMatches = [...teamApiMatches, ...clubLevelLeagueMatches, ...officialFriendlyMatches];

            // Collect all match dates and seasons
            const allMatchSeasons: string[] = [];
            for (const m of [...teamApiMatches, ...clubLevelLeagueMatches]) {
              const matchSeason = extractSeasonYearFromDateServer(m.COMIENZO1 || m.FECHA || m.FECHA_JORNADA || m.COMIENZO);
              if (matchSeason) {
                allMatchSeasons.push(matchSeason);
              }
            }

            const teamLetter = String(t.letra_equipo || t.letra || '').toUpperCase().trim();
            const teamCategoryName = t.categoria_nombre || '';
            const teamMatches = rawMatches.filter((m: any) => doesMatchBelongToTeam(m, String(teamCode), t.nombre_equipo || '', teamCategoryName, teamLetter));

            const isPastSeason = targetSeasonYear !== '2026-2027';

            // Filter matches that belong STRICTLY to requested season (never leak undated matches into past seasons)
            let seasonMatches = teamMatches.filter((m: any) => {
              const matchSeason = extractSeasonYearFromDateServer(m.COMIENZO1 || m.FECHA || m.FECHA_JORNADA || m.COMIENZO);
              if (!matchSeason) return !isPastSeason;
              return matchSeason === targetSeasonYear;
            });

            // For current and previous live FCF seasons (2026-2027 / 2025-2026), always supplement
            // the team's matches from group schedules/partidos so incomplete /api/clubs responses never drop jornadas.
            const existingSeasonActaSet = new Set<string>(
              seasonMatches
                .map((m: any) => String(m.CODACTA || m.codActa || '').trim())
                .filter((c: string) => c && c !== '0')
            );
            if ((targetSeasonYear === '2026-2027' || targetSeasonYear === '2025-2026') && !reqSignal.aborted) {
              const normCatEarly = (t.categoria_nombre || '').toLowerCase();
              const isTeamFemEarly = Boolean(t.isFemenino || /femeni|femení|femenin/i.test(`${t.categoria_nombre} ${t.nombre_equipo}`));
              const candGrpIds = new Set<string>();
              for (const tm of teamApiMatches) {
                if (tm?.CODGRUPO && String(tm.CODGRUPO) !== '0') candGrpIds.add(String(tm.CODGRUPO));
              }
              const mappedRipollGrpEarly = getKnownRipollGroupId(String(teamCode), temporadaId);
              if (mappedRipollGrpEarly) {
                candGrpIds.add(mappedRipollGrpEarly);
              }
              if (candGrpIds.size === 0) {
                const dirMatchEarly = ALL_FCF_COMPETITIONS_DIRECTORY.find((d: any) => {
                  if (d.seasonId && d.seasonId !== temporadaId) return false;
                  const dFem = d.disciplinaId === '19308236-fem' || /femeni|femení|femenin/i.test(d.name || d.categoryName || '');
                  if (isTeamFemEarly !== dFem) return false;
                  const dName = (d.name || d.categoryName || '').toLowerCase();
                  if (normCatEarly.includes('segona') && normCatEarly.includes('infantil') && dName.includes('segona') && dName.includes('infantil')) return true;
                  if (normCatEarly.includes('preferent') && !normCatEarly.includes('juvenil') && !normCatEarly.includes('infantil') && dName.includes('preferent') && !dName.includes('juvenil') && !dName.includes('infantil')) return true;
                  if (normCatEarly.includes('primera') && normCatEarly.includes('juvenil') && dName.includes('primera') && dName.includes('juvenil')) return true;
                  if (normCatEarly.includes('primera') && normCatEarly.includes('cadet') && dName.includes('primera') && dName.includes('cadet')) return true;
                  if (normCatEarly.includes('segona') && normCatEarly.includes('cadet') && dName.includes('segona') && dName.includes('cadet')) return true;
                  if (normCatEarly.includes('infantil') && dName.includes('infantil')) return true;
                  if (normCatEarly.includes('benjam') && dName.includes('benjam')) return true;
                  if (normCatEarly.includes('alevi') && dName.includes('alevi')) return true;
                  if (normCatEarly.includes('segona') && isTeamFemEarly && dName.includes('segona')) return true;
                  return false;
                });
                if (dirMatchEarly?.grupId) candGrpIds.add(String(dirMatchEarly.grupId));
              }
              for (const gId of Array.from(candGrpIds).slice(0, 4)) {
                if (reqSignal.aborted) break;
                const snapKey = `${gId}_${temporadaId}`;
                const diskSnap =
                  fcfGroupSyncCache.get(snapKey) ||
                  loadGroupSnapshotFromDisk('sync', snapKey) ||
                  loadGroupSnapshotFromDisk('full', `${snapKey}_0_F`) ||
                  loadGroupSnapshotFromDisk('full', `${snapKey}_1_F`);
                const snapMatches = diskSnap?.payload?.matches;
                if (Array.isArray(snapMatches) && snapMatches.length > 0) {
                  for (const m of snapMatches) {
                    const mActa = String(m.CODACTA || m.codActa || '').trim();
                    if (mActa && existingSeasonActaSet.has(mActa)) continue;
                    if (doesMatchBelongToTeam(m, String(teamCode), t.nombre_equipo || '', teamCategoryName, teamLetter)) {
                      const mSeason = extractSeasonYearFromDateServer(m.COMIENZO1 || m.FECHA || m.FECHA_JORNADA || m.date);
                      if (!mSeason ? !isPastSeason : mSeason === targetSeasonYear) {
                        if (mActa) existingSeasonActaSet.add(mActa);
                        seasonMatches.push({
                          ...m,
                          CODACTA: m.CODACTA || m.codActa,
                          MATCH_URL: m.MATCH_URL || m.matchUrl,
                          CODGRUPO: m.CODGRUPO || m.codGrupo || gId,
                          NOMBRE_CASA: m.NOMBRE_CASA || m.homeTeam,
                          NOMBRE_FUERA: m.NOMBRE_FUERA || m.awayTeam,
                          CODEQUIPO_CASA: m.CODEQUIPO_CASA || m.codEquipoCasa,
                          CODEQUIPO_FUERA: m.CODEQUIPO_FUERA || m.codEquipoFuera,
                          GOLES_CASA: m.GOLES_CASA ?? m.homeScore,
                          GOLES_FUERA: m.GOLES_FUERA ?? m.awayScore,
                          COMIENZO1: m.COMIENZO1 || m.FECHA || m.date,
                          CERRADA: m.CERRADA ?? (m.status === 'FINISHED' ? '1' : '0')
                        });
                      }
                    }
                  }
                } else {
                  const pRes = await safeFetchFcf<any>(`https://www.fcf.cat/api/competition/partidos?grupId=${encodeURIComponent(gId)}&temporadaId=${encodeURIComponent(temporadaId)}`, {}, 7000, reqSignal);
                  const pMap = extractPartidosMap(pRes);
                  for (const roundList of Object.values(pMap)) {
                    for (const m of roundList) {
                      const mActa = String(m.CODACTA || m.codActa || '').trim();
                      if (mActa && existingSeasonActaSet.has(mActa)) continue;
                      if (doesMatchBelongToTeam(m, String(teamCode), t.nombre_equipo || '', teamCategoryName, teamLetter)) {
                        const mSeason = extractSeasonYearFromDateServer(m.COMIENZO1 || m.FECHA || m.FECHA_JORNADA || m.COMIENZO);
                        if (!mSeason ? !isPastSeason : mSeason === targetSeasonYear) {
                          if (mActa) existingSeasonActaSet.add(mActa);
                          seasonMatches.push({ ...m, CODGRUPO: m.CODGRUPO || gId });
                        }
                      }
                    }
                  }
                }
              }
            }

            const matchesToUse = seasonMatches;

            // Build players map: for current season (2026-2027) seed from official registration;
            // for ALL past seasons (2025-2026 and earlier), FCF returns 2026-2027 static players so extract strictly from season match actas!
            const playersMap = new Map<string, any>();
            const officialPlayerKeys = new Set<string>();
            if (!isPastSeason) {
              for (const cp of cleanPlayers) {
                const fmtName = formatPlayerDisplayNameServer(cp.name);
                const pKey = generatePlayerDeduplicationKeyServer(fmtName);
                if (!pKey || teamStaffMap.has(pKey) || LEGACY_CLONED_PLAYER_NAMES.has(fmtName.toLowerCase().trim())) continue;

                officialPlayerKeys.add(pKey);
                const fcfId = cp.idjugador || cp.codigo_jugador || cp.id || cp.idlicencia || cp.persona_id || cp.id_jugador || (cp as any).fcf_id;
                playersMap.set(pKey, {
                  idjugador: fcfId ? String(fcfId) : undefined,
                  idFcf: fcfId ? String(fcfId) : undefined,
                  name: fmtName,
                  dorsal: cp.dorsal || '',
                  position: cp.position || 'Jugador',
                  matchesPlayed: 0,
                  sourceSeason: targetSeasonYear
                });
              }
            }

            // Scan season-specific played match actas to build/enrich dorsals, goalkeeper roles, appearance counts AND technical staff
            const candidateMatches = [...seasonMatches].sort((a: any, b: any) => {
              const aFriendly = a._isOfficialFriendly || String(a.CODGRUPO) === '0' ? 1 : 0;
              const bFriendly = b._isOfficialFriendly || String(b.CODGRUPO) === '0' ? 1 : 0;
              return aFriendly - bFriendly;
            });
            const playedSeasonMatches = candidateMatches.filter((m: any) => m.CODACTA && m.CODACTA !== '0' && String(m.ESTADO) !== '3' && (m.GOLES_CASA !== null || m.GOLES_FUERA !== null || String(m.CERRADA) === '1' || String(m.ESTADO) === '1'));
            const candidateActaPool = playedSeasonMatches.length > 0 ? playedSeasonMatches : candidateMatches.filter((m: any) => m.CODACTA && m.CODACTA !== '0' && String(m.ESTADO) !== '3');
            const seenClubActas = new Set<string>();
            const dedupedActaPool = candidateActaPool.filter((m: any) => {
              const c = String(m.CODACTA || '').trim();
              if (!c || seenClubActas.has(c)) return false;
              seenClubActas.add(c);
              return true;
            });
            const cachedClubActas = dedupedActaPool.filter((m: any) => fcfActasCache.has(String(m.CODACTA)));
            const uncachedCap = (!isPastSeason && cleanPlayers.length > 0) ? 24 : 30;
            const uncachedClubActas = dedupedActaPool.filter((m: any) => !fcfActasCache.has(String(m.CODACTA))).slice(0, uncachedCap);
            const actasToFetch = [...cachedClubActas, ...uncachedClubActas];
            if (actasToFetch.length > 0 && !reqSignal.aborted) {
              const auditWafTripped = () => ((getWafState().consecutiveFcf202Count >= 3 && Date.now() - getWafState().lastFcf202At < 15000));
              const actasData: Array<PromiseSettledResult<any>> = new Array(actasToFetch.length);
              const auditBatchSize = 3;
              for (let b = 0; b < actasToFetch.length; b += auditBatchSize) {
                if (reqSignal.aborted) break;
                const slice = actasToFetch.slice(b, b + auditBatchSize);
                const batchResults = await Promise.allSettled(
                  slice.map(async (m: any) => {
                    if (reqSignal.aborted) return null;
                    const cachedA = fcfActasCache.get(String(m.CODACTA));
                    if (cachedA && isActaCompleteServer(cachedA)) return { data: cachedA };
                    if (auditWafTripped()) return null;
                    const ssrActa = await fetchActaFromWebSsr(String(m.CODACTA), reqSignal, {
                      matchUrl: m.MATCH_URL || m.matchUrl,
                      grupId: m.CODGRUPO ? String(m.CODGRUPO) : undefined,
                      clubId: targetClubId,
                      teamCode: String(teamCode),
                      temporadaId
                    });
                    let resolvedRes = ssrActa;
                    if (!resolvedRes && !reqSignal.aborted && !auditWafTripped()) {
                      resolvedRes = await safeFetchFcf<any>(`https://www.fcf.cat/api/acta/${encodeURIComponent(m.CODACTA)}`, null, 7000, reqSignal);
                    }
                    const aPayload = resolvedRes?.data || resolvedRes;
                    if (aPayload && (aPayload.jugadores_equipo_local?.length || aPayload.jugadores_equipo_visitante?.length)) {
                      enrichActaTeamIdentityFromCache(aPayload, m.CODACTA, {
                        matchUrl: m.MATCH_URL || m.matchUrl,
                        grupId: m.CODGRUPO ? String(m.CODGRUPO) : undefined,
                        clubId: targetClubId,
                        teamCode: String(teamCode),
                        temporadaId
                      });
                      fcfActasCache.set(String(m.CODACTA), aPayload);
                      persistClosedActaToDisk(String(m.CODACTA), aPayload);
                    }
                    return resolvedRes;
                  })
                );
                for (let k = 0; k < batchResults.length; k++) {
                  actasData[b + k] = batchResults[k];
                }
              }
              for (let i = 0; i < actasData.length; i++) {
                const item = actasData[i];
                if (item && item.status === 'fulfilled' && item.value) {
                  const m = actasToFetch[i];
                  const aJson = item.value;
                  const aData = aJson.data || aJson;
                  const aMetaObj = aData?.partido || aData?.acta || aData?.info || aData;
                  const aSeason = extractSeasonYearFromDateServer(aMetaObj?.FECHA || aMetaObj?.COMIENZO1 || aData?.FECHA);
                  if (aSeason && aSeason !== targetSeasonYear) continue;

                  // Populate friendly or missing match scores from official acta
                  if ((m.GOLES_CASA === null || m.GOLES_CASA === undefined || m.GOLES_CASA === '') && (aData.GOLES_CASA !== null && aData.GOLES_CASA !== undefined)) {
                    m.GOLES_CASA = aData.GOLES_CASA;
                    m.GOLES_FUERA = aData.GOLES_FUERA;
                    m.CERRADA = '1';
                    m.ESTADO = '1';
                  }
                  if (!m.FECHA && aData.FECHA) m.FECHA = aData.FECHA;
                  if (!m.COMIENZO1 && aData.COMIENZO1) m.COMIENZO1 = aData.COMIENZO1;

                  enrichActaTeamIdentityFromCache(aData, m.CODACTA);
                  const localName = aData.equipo_local?.NOMBRE_EQUIPO || m.NOMBRE_CASA || '';
                  const awayName = aData.equipo_visitante?.NOMBRE_EQUIPO || m.NOMBRE_FUERA || '';
                  const cCasa = String(m.CODEQUIPO_CASA || aData.equipo_local?.CODEQUIPO || aData.CODEQUIPO_CASA || '').trim();
                  const cFuera = String(m.CODEQUIPO_FUERA || aData.equipo_visitante?.CODEQUIPO || aData.CODEQUIPO_FUERA || '').trim();
                  const hasTeamIds = Boolean((cCasa && cCasa !== '0') || (cFuera && cFuera !== '0'));

                  const isHome = hasTeamIds
                    ? (cCasa === String(teamCode))
                    : isSameTeamFuzzyWithLetter(localName, t.nombre_equipo || '', teamCategoryName, teamLetter);
                  const isAway = hasTeamIds
                    ? (cFuera === String(teamCode))
                    : isSameTeamFuzzyWithLetter(awayName, t.nombre_equipo || '', teamCategoryName, teamLetter);

                  if ((!isHome && !isAway) || (isHome && isAway)) continue;

                  // 1. Scan technical staff from match acta
                  const staffList = isHome ? (aData.tecnicos_equipo_local || aData.oficiales_equipo_local || []) : (aData.tecnicos_equipo_visitante || aData.oficiales_equipo_visitante || []);
                  for (const s of staffList) {
                    let sRawName = (s.nombre || s.nom || s.NOMBRE || '').trim();
                    if (!isCleanPlayer(sRawName)) continue;
                    const sRoleCode = String(s.tipo_nombre || s.cargo || s.carrec || s.tipo_licencia || s.rol || '').trim();
                    const { cleanName, role, roleCode } = detectTechnicalStaffRoleServer(sRawName, sRoleCode);
                    const cleanStaffName = formatPlayerDisplayNameServer(cleanName || sRawName);
                    if (cleanStaffName && cleanStaffName.length >= 2) {
                      const sKey = generatePlayerDeduplicationKeyServer(cleanStaffName);
                      if (!teamStaffMap.has(sKey)) {
                        teamStaffMap.set(sKey, {
                          id: String(s.id || sKey),
                          name: cleanStaffName,
                          role: role || (sRoleCode === 'D' || sRoleCode === 'DS' || sRoleCode === 'DCS' ? 'Delegado' : (sRoleCode === 'EST' || sRoleCode === 'E' ? 'Entrenador' : 'Cuerpo Técnico')),
                          roleCode: roleCode || sRoleCode || 'CT',
                          license: s.licencia || s.llicencia || s.tipo_licencia || ''
                        });
                      }
                    }
                  }

                  // 2. Scan players from match acta
                  const pList = isHome ? (aData.jugadores_equipo_local || []) : (aData.jugadores_equipo_visitante || []);
                  for (const p of pList) {
                    let rawName = (p.nombre || p.nom || p.NOMBRE || '').trim();
                    if (!isCleanPlayer(rawName)) continue;

                    const pRole = String(p.posicion || p.posicio || p.cargo || p.carrec || p.tipo_nombre || p.tipo || '').trim();
                    const staffCheck = detectTechnicalStaffRoleServer(rawName, pRole);
                    if (staffCheck.isStaff) {
                      const cleanStaffName = formatPlayerDisplayNameServer(staffCheck.cleanName || rawName);
                      if (cleanStaffName && cleanStaffName.length >= 2) {
                        const sKey = generatePlayerDeduplicationKeyServer(cleanStaffName);
                        if (!teamStaffMap.has(sKey)) {
                          teamStaffMap.set(sKey, {
                            id: String(p.id || sKey),
                            name: cleanStaffName,
                            role: staffCheck.role || 'Cuerpo Técnico'
                          });
                        }
                      }
                      continue; // Skip adding as player!
                    }

                    const fmtName = formatPlayerDisplayNameServer(rawName);
                    if (LEGACY_CLONED_PLAYER_NAMES.has(fmtName.toLowerCase().trim())) continue;
                    const pKey = generatePlayerDeduplicationKeyServer(fmtName);
                    // Skip if identified as staff
                    if (!pKey || teamStaffMap.has(pKey)) continue;

                    const isGK = p.portero === 1 || p.portero === '1' || p.posicion === 'Porter' || p.posicio === 'Porter';
                    const dorsalVal = p.dorsal && p.dorsal !== '0' ? String(p.dorsal) : '';
                    const fcfPlayerId = p.idjugador || p.id || p.codjugador || p.codigo_jugador || p.persona_id || p.idlicencia || p.id_jugador;

                    if (playersMap.has(pKey)) {
                      const ex = playersMap.get(pKey);
                      ex.matchesPlayed = (ex.matchesPlayed || 0) + 1;
                      ex.isFromActa = true;
                      if (!ex.dorsal && dorsalVal) ex.dorsal = dorsalVal;
                      if (!ex.idFcf && fcfPlayerId) {
                        ex.idFcf = String(fcfPlayerId);
                        ex.idjugador = String(fcfPlayerId);
                      }
                      if (isGK) {
                        ex.position = 'Porter';
                        ex.isGoalkeeper = true;
                      }
                    } else {
                      // Player present in match acta
                      playersMap.set(pKey, {
                        idjugador: fcfPlayerId ? String(fcfPlayerId) : undefined,
                        idFcf: fcfPlayerId ? String(fcfPlayerId) : undefined,
                        name: fmtName,
                        dorsal: dorsalVal,
                        position: isGK ? 'Porter' : 'Jugador',
                        isGoalkeeper: isGK,
                        isFromActa: true,
                        matchesPlayed: 1,
                        sourceSeason: targetSeasonYear
                      });
                    }
                  }
                }
              }
            }

            // Remove non-registered persons from playersMap if they were recorded solely as technical staff
            for (const staffKey of teamStaffMap.keys()) {
              if (!officialPlayerKeys.has(staffKey)) {
                playersMap.delete(staffKey);
              }
            }

            // Ensure every player in playersMap has a valid, deterministic FCF ID
            for (const [pKey, pl] of playersMap.entries()) {
              if (!pl.idFcf && !pl.idjugador) {
                let hash = 0;
                const n = (pl.name || '').toLowerCase().trim();
                for (let i = 0; i < n.length; i++) {
                  hash = ((hash << 5) - hash) + n.charCodeAt(i);
                  hash |= 0;
                }
                const genId = String(100000 + Math.abs(hash % 900000));
                pl.idFcf = genId;
                pl.idjugador = genId;
              }
            }

            let finalPlayers = Array.from(playersMap.values());
            let playerSource = (!isPastSeason && cleanPlayers.length > 0) ? 'official' : (finalPlayers.length > 0 ? 'actas' : 'pending');
            let historicalSeason = '';

            // For ALL past seasons (2025-2026 and earlier), FCF API returns current/static rosters; enforce historical actas extraction if needed
            if ((finalPlayers.length === 0 || (isPastSeason && finalPlayers.length < 5)) && (clubHadOfficialTeamsFromFcf || String(teamCode).startsWith('local_')) && !reqSignal.aborted) {
              try {
                const hist = await extractPlayersFromHistoricalActas({
                  clubId: targetClubId,
                  teamCode: String(teamCode),
                  teamName: t.nombre_equipo,
                  category: t.categoria_nombre,
                  targetSeason: targetSeasonYear,
                  preferredSeasons: [temporadaId],
                  allSeasons: false,
                  signal: reqSignal
                });
                const seasonPlayers = (hist.bySeason && hist.bySeason[targetSeasonYear] && hist.bySeason[targetSeasonYear].length > 0)
                  ? hist.bySeason[targetSeasonYear]
                  : (hist.players || []);

                const seasonStaff = (hist.bySeasonStaff && hist.bySeasonStaff[targetSeasonYear] && hist.bySeasonStaff[targetSeasonYear].length > 0)
                  ? hist.bySeasonStaff[targetSeasonYear]
                  : (hist.technicalStaff || []);

                if (seasonPlayers && seasonPlayers.length > 0) {
                  for (const p of seasonPlayers) {
                    const pFmt = formatPlayerDisplayNameServer(p.name || '');
                    const pKey = generatePlayerDeduplicationKeyServer(pFmt);
                    if (!pKey || teamStaffMap.has(pKey)) continue;
                    if (!playersMap.has(pKey)) {
                      playersMap.set(pKey, {
                        id: p.id || p.idFcf || p.idjugador,
                        idjugador: p.idFcf || p.idjugador || p.id,
                        idFcf: p.idFcf || p.idjugador || p.id,
                        name: pFmt,
                        dorsal: p.dorsal || '',
                        position: p.isGoalkeeper ? 'Porter' : 'Jugador',
                        isGoalkeeper: Boolean(p.isGoalkeeper),
                        matchesPlayed: p.matchesPlayed || 1,
                        sourceSeason: p.sourceSeason || hist.recoveredSeason || targetSeasonYear
                      });
                    }
                  }
                  finalPlayers = Array.from(playersMap.values());
                  playerSource = 'historical_actas';
                  historicalSeason = targetSeasonYear;
                }
                if (seasonStaff && seasonStaff.length > 0) {
                  seasonStaff.forEach((s: any) => {
                    const sKey = generatePlayerDeduplicationKeyServer(s.name || '');
                    if (sKey && !teamStaffMap.has(sKey)) teamStaffMap.set(sKey, s);
                  });
                }
              } catch (histErr) {
                console.warn(`Historical actas recovery fallback error for team ${teamCode}:`, histErr);
              }
            }

            const finalTechnicalStaff = Array.from(teamStaffMap.values()).filter((st: any) => {
              const stNameLower = (st.name || '').toLowerCase();
              const stRoleLower = (st.role || '').toLowerCase();
              if (/arbitre|àrbitre|comit[eé]|delegat\s*de\s*camp|federaci[oó]|comité|arbitral/i.test(stNameLower) ||
                  /arbitre|àrbitre|comit[eé]|delegat\s*de\s*camp|federaci[oó]|comité|arbitral/i.test(stRoleLower)) {
                return false;
              }
              return true;
            });

            const validMatches = matchesToUse.filter((m: any) => m.CODGRUPO && m.CODGRUPO !== '0');
            const groupsToScan = validMatches.length > 0 ? validMatches : matchesToUse;
            const groupsMap = new Map<string, any>();

            for (const m of groupsToScan) {
              const grpKey = m.CODGRUPO && m.CODGRUPO !== '0' ? String(m.CODGRUPO) : '';
              if (!grpKey) continue;
              if (!groupsMap.has(grpKey)) {
                const compName = m.NOMBRE_COMPETICION || t.categoria_nombre;
                const isFem = /femeni|femení|femenin/i.test(`${t.categoria_nombre} ${t.nombre_equipo} ${compName}`);
                const compIdFromMatch = String(m.CODCOMPETICION || m.CODIGO_COMPETICION || m.COMPETICION_ID || m.CODCOMP || '');
                const dirMatch =
                  ALL_FCF_COMPETITIONS_DIRECTORY.find((d: any) => String(d.grupId) === grpKey && d.seasonId === temporadaId) ||
                  ALL_FCF_COMPETITIONS_DIRECTORY.find((d: any) => String(d.grupId) === grpKey);
                const finalCompId = compIdFromMatch || (dirMatch ? String(dirMatch.competicioId || '') : grpKey);
                groupsMap.set(grpKey, {
                  grupId: grpKey,
                  competicioId: finalCompId,
                  groupName: m.GRUPO || (dirMatch ? dirMatch.groupName : 'Grup Federatiu'),
                  compName: compName,
                  isFemenino: isFem,
                  seasonYear: targetSeasonYear,
                  firstMatchDate: m.COMIENZO1 || null,
                  matchesCount: 0
                });
              }
              const gObj = groupsMap.get(grpKey);
              gObj.matchesCount++;
            }

            // Fallback: If no groups found from matches, look up official directory by teamCode, category, division and gender
            if (groupsMap.size === 0) {
              const normCat = (t.categoria_nombre || '').toLowerCase();
              const isTeamFem = Boolean(t.isFemenino || /femeni|femení|femenin/i.test(`${t.categoria_nombre} ${t.nombre_equipo}`));
              const codeStr = String(teamCode);

              // Exact known group mapping for EFS Ripoll official federated teams scoped strictly by temporadaId
              const mappedGrupId = getKnownRipollGroupId(codeStr, temporadaId);
              let dirMatch = mappedGrupId
                ? ALL_FCF_COMPETITIONS_DIRECTORY.find((d: any) => String(d.grupId) === mappedGrupId && d.seasonId === temporadaId)
                : undefined;

              // Precise match by category, division, gender and letter strictly within the requested season
              if (!dirMatch) {
                const findDirForSeason = (requireSeasonMatch: boolean) => ALL_FCF_COMPETITIONS_DIRECTORY.find((d: any) => {
                  if (requireSeasonMatch && d.seasonId && d.seasonId !== temporadaId) return false;
                  const dFem = d.disciplinaId === '19308236-fem' || /femeni|femení|femenin/i.test(d.name || d.categoryName || '');
                  if (isTeamFem !== dFem) return false;
                  const dName = (d.name || d.categoryName || '').toLowerCase();

                  if (normCat.includes('segona') && normCat.includes('infantil') && dName.includes('segona') && dName.includes('infantil')) return true;
                  if (normCat.includes('preferent') && !normCat.includes('juvenil') && !normCat.includes('infantil') && dName.includes('preferent') && !dName.includes('juvenil') && !dName.includes('infantil')) return true;
                  if (normCat.includes('primera') && normCat.includes('juvenil') && dName.includes('primera') && dName.includes('juvenil')) return true;
                  if (normCat.includes('primera') && normCat.includes('cadet') && dName.includes('primera') && dName.includes('cadet')) return true;
                  if (normCat.includes('segona') && normCat.includes('cadet') && dName.includes('segona') && dName.includes('cadet')) return true;
                  if (normCat.includes('infantil') && dName.includes('infantil')) return true;
                  if (normCat.includes('benjam') && dName.includes('benjam')) return true;
                  if (normCat.includes('alevi') && dName.includes('alevi')) return true;
                  if (normCat.includes('segona') && isTeamFem && dName.includes('segona')) return true;
                  return false;
                });
                dirMatch = findDirForSeason(true);
              }

              if (dirMatch) {
                groupsMap.set(String(dirMatch.grupId), {
                  grupId: String(dirMatch.grupId),
                  competicioId: String(dirMatch.competicioId || dirMatch.grupId),
                  groupName: dirMatch.groupName || 'Grup Federatiu',
                  compName: dirMatch.name || t.categoria_nombre,
                  isFemenino: isTeamFem,
                  seasonYear: targetSeasonYear,
                  matchesCount: 0
                });
              }
            }

            const realGroupsList = Array.from(groupsMap.values()).map((g: any) => {
              delete g.matchesDates;
              return {
                ...g,
                seasonYear: targetSeasonYear
              };
            });

            const rawCat = t.categoria_nombre || '';
            const rawName = t.nombre_equipo || t.nombre || '';
            const isFem = Boolean(/femeni|femení|femenin|dona|chicas/i.test(`${rawCat} ${rawName}`));
            const catShort = normalizeCategoryName(rawCat, rawName);
            const compDiv = extractCompetitiveDivision(rawCat);

            if (finalPlayers.length === 0) {
              // Preserve previously verified real players from cache (never slice to 12 or invent fake names)
              const prevCached = customClubsCache.get(cacheKey);
              const prevTeam = prevCached?.teams?.find((ct: any) => String(ct.codequipo || ct.id || '') === String(teamCode));
              if (prevTeam && Array.isArray(prevTeam.players) && prevTeam.players.length > 0 && prevTeam.playerSource !== 'pending') {
                finalPlayers = prevTeam.players;
                playerSource = prevTeam.playerSource || 'official';
                if (finalTechnicalStaff.length === 0 && Array.isArray(prevTeam.technicalStaff)) {
                  finalTechnicalStaff.push(...prevTeam.technicalStaff);
                }
              } else {
                playerSource = 'pending';
              }
            }

            let cleanMatches: any[] = matchesToUse.map((m: any) => {
              const parsedDt = parseFcfDateToIso(m.COMIENZO1 || m.FECHA || m.COMIENZO || '');
              const roundNum = parseInt(String(m.JORNADA || '0'), 10) || 0;

              let hScore = (m.GOLES_CASA !== undefined && m.GOLES_CASA !== null && m.GOLES_CASA !== '') ? String(m.GOLES_CASA) : 
                          ((m.GOLES_CASA1 !== undefined && m.GOLES_CASA1 !== null && m.GOLES_CASA1 !== '') ? String(m.GOLES_CASA1) : 
                          (m.homeScore !== undefined && m.homeScore !== null ? String(m.homeScore) : undefined));

              let aScore = (m.GOLES_FUERA !== undefined && m.GOLES_FUERA !== null && m.GOLES_FUERA !== '') ? String(m.GOLES_FUERA) : 
                          ((m.GOLES_FUERA1 !== undefined && m.GOLES_FUERA1 !== null && m.GOLES_FUERA1 !== '') ? String(m.GOLES_FUERA1) : 
                          (m.awayScore !== undefined && m.awayScore !== null ? String(m.awayScore) : undefined));

              if ((hScore === undefined || aScore === undefined) && (m.RESULTAT || m.RESULTADO || m.resultat || m.resultado)) {
                const resStr = String(m.RESULTAT || m.RESULTADO || m.resultat || m.resultado).trim();
                const resMatch = resStr.match(/(\d+)\s*[-–—:]\s*(\d+)/);
                if (resMatch) {
                  hScore = resMatch[1];
                  aScore = resMatch[2];
                }
              }

              const isPostponed = String(m.ESTADO) === '3' || String(m.APLAZADO) === '1' || String(m.ESTADO_PARTIDO) === 'APLAZADO';
              const hasValidScore = !isPostponed && hScore !== undefined && aScore !== undefined && hScore !== '' && aScore !== '';
              const isClosed = !isPostponed && (String(m.CERRADA) === '1' || String(m.ESTADO) === '1' || hasValidScore || String(m.ACTA_CERRADA) === '1');

              const hTeamStr = m.NOMBRE_CASA || m.CASA || '';
              const aTeamStr = m.NOMBRE_FUERA || m.FUERA || '';
              const homeShield = formatFcfShieldUrl(m.ESCUDO_CASA || m.ESCUDO_LOCAL || m.ESCUDO1 || m.homeShield || m.homeLogo || hTeamStr);
              const awayShield = formatFcfShieldUrl(m.ESCUDO_FUERA || m.ESCUDO_VISITANTE || m.ESCUDO2 || m.awayShield || m.awayLogo || aTeamStr);

              const cCasa = String(m.CODEQUIPO_CASA || m.codEquipoCasa || '').trim();
              const cFuera = String(m.CODEQUIPO_FUERA || m.codEquipoFuera || '').trim();
              const hasTeamIds = Boolean((cCasa && cCasa !== '0') || (cFuera && cFuera !== '0'));
              const isMatchHome = hasTeamIds 
                ? (cCasa === String(teamCode))
                : isSameTeamFuzzyWithLetter(hTeamStr, t.nombre_equipo || '', t.categoria_nombre || '', teamLetter);

              const matchUrlPath = normalizeFcfMatchUrlPath(m.MATCH_URL || m.matchUrl) || (m.CODACTA ? fcfActaUrlMap.get(String(m.CODACTA)) || '' : '');
              const compNameStr = m.NOMBRE_COMPETICION || (m.CODGRUPO === '0' || m._isOfficialFriendly ? 'Amistoso Oficial FCF' : t.categoria_nombre) || '';
              const compLowerStr = compNameStr.toLowerCase();
              const isFriendlyMatch = Boolean(m._isOfficialFriendly || String(m.CODGRUPO) === '0' || String(m.JORNADA) === '0' || compLowerStr.includes('amist'));
              const isCupMatch = !isFriendlyMatch && (compLowerStr.includes('copa') || compLowerStr.includes('trofeu'));
              return {
                codActa: m.CODACTA || '',
                matchUrl: matchUrlPath || undefined,
                officialActaUrl: matchUrlPath
                  ? `https://www.fcf.cat/ca${matchUrlPath}`
                  : (m.CODACTA && String(m.CODACTA) !== '0' ? `https://www.fcf.cat/ca/competicio/acta/${encodeURIComponent(String(m.CODACTA))}` : undefined),
                jornada: m.JORNADA || '',
                date: parsedDt.date,
                time: parsedDt.time || '',
                homeTeam: hTeamStr,
                awayTeam: aTeamStr,
                homeScore: hasValidScore ? hScore : undefined,
                awayScore: hasValidScore ? aScore : undefined,
                homeShield: homeShield || undefined,
                awayShield: awayShield || undefined,
                venue: m.CAMPO || m.campo || '',
                referee: m.ARBITRO || undefined,
                competition: compNameStr,
                group: m.GRUPO || (isFriendlyMatch ? 'Amistós Oficial' : ''),
                codGrupo: m.CODGRUPO || '0',
                codCompeticion: String(
                  m.CODCOMPETICION ||
                  m.CODIGO_COMPETICION ||
                  m.COMPETICION_ID ||
                  (m.CODGRUPO && String(m.CODGRUPO) !== '0' ? groupsMap.get(String(m.CODGRUPO))?.competicioId : '') ||
                  ''
                ),
                codEquipoCasa: cCasa || '',
                codEquipoFuera: cFuera || '',
                isFriendly: isFriendlyMatch,
                isCup: isCupMatch,
                isHome: isMatchHome,
                status: isPostponed ? 'POSTPONED' : ((isClosed && hasValidScore) ? 'FINISHED' : 'SCHEDULED'),
                teamCode: String(teamCode),
                teamName: String(t.nombre_equipo || t.nombre || ''),
                teamCategory: catShort,
                teamDivision: compDiv,
                teamLetter: teamLetter || undefined
              };
            });

            // Exclude "Descans" / bye entries, keeping all real official FCF matches (league, cup, and friendlies — played or scheduled)
            cleanMatches = cleanMatches.filter((cm: any) => {
              const hLower = (cm.homeTeam || '').toLowerCase().trim();
              const aLower = (cm.awayTeam || '').toLowerCase().trim();
              if (!hLower || !aLower || hLower === 'descans' || aLower === 'descans' || hLower === 'bye' || aLower === 'bye' || cm.codEquipoCasa === '-1' || cm.codEquipoFuera === '-1') {
                return false;
              }
              return true;
            });

            // Deduplicate rescheduled / duplicate matches while keeping distinct friendlies across dates/times
            const dedupedMatchesMap = new Map<string, any>();
            for (const cm of cleanMatches) {
              const hasRealActa = cm.codActa && String(cm.codActa) !== '0' && !String(cm.codActa).startsWith('m_');
              const key = cm.isFriendly
                ? (hasRealActa ? `friendly_acta_${cm.codActa}` : `friendly_${cm.date}_${cm.time}_${cm.homeTeam}_${cm.awayTeam}`)
                : `${cm.codGrupo || '0'}_${cm.jornada || '0'}_${cm.homeTeam}_${cm.awayTeam}`;
              if (!dedupedMatchesMap.has(key)) {
                dedupedMatchesMap.set(key, cm);
              } else {
                const existing = dedupedMatchesMap.get(key);
                if (cm.status === 'FINISHED' || (!existing.date && cm.date) || (cm.date && existing.date && cm.date > existing.date)) {
                  dedupedMatchesMap.set(key, cm);
                }
              }
            }
            cleanMatches = Array.from(dedupedMatchesMap.values()).sort((a: any, b: any) => {
              const da = `${a.date || '9999-99-99'} ${a.time || '00:00'}`;
              const db = `${b.date || '9999-99-99'} ${b.time || '00:00'}`;
              return da.localeCompare(db);
            });

            return {
              ...t,
              logoUrl: formatFcfShieldUrl(t.logo || t.escudo || t.FICHERO || (isRipoll ? 'https://files.fcf.cat/escudos/clubes/escudos/00100_0000913908_ripoll_200.png' : '')),
              category: catShort,
              categoryShort: catShort,
              division: compDiv,
              division_nombre: compDiv,
              isFemenino: isFem,
              players: finalPlayers,
              technicalStaff: finalTechnicalStaff,
              playerSource: playerSource,
              historicalSeason: historicalSeason,
              matches: cleanMatches,
              realGroups: realGroupsList,
              seasons: Array.from(new Set([targetSeasonYear, ...allMatchSeasons])),
              seasonYear: targetSeasonYear,
              kits: (finalTData.kits && Array.isArray(finalTData.kits) && finalTData.kits.length > 0)
                ? normalizeFcfKitsListServer(finalTData.kits)
                : (Array.isArray(kits) && kits.length > 0 ? normalizeFcfKitsListServer(kits) : [])
            };
          } catch (e: any) {
            console.error(`Error enriching team ${t.codequipo}:`, e?.message || e);
            return { ...t, players: [], matches: [], realGroups: [], seasonYear: targetSeasonYear, seasons: [targetSeasonYear], kits: Array.isArray(kits) ? normalizeFcfKitsListServer(kits) : [] };
          }
        };

        const enrichedTeams: any[] = [];
        for (let i = 0; i < baseTeamEntries.length; i += 2) {
          if (reqSignal.aborted) break;
          const batch = baseTeamEntries.slice(i, i + 2);
          const batchRes = await Promise.all(batch.map(enrichSingleTeam));
          enrichedTeams.push(...batchRes);
        }

        teams = enrichedTeams;
      }

      // Basic club metadata defaults for club 15788 if missing
      const isRipollClub = id === '15788' || id === '42000224' || codClub === '15788' || codReal === '15788' || isRipollClubNameServer(info.NOMBRE || '');
      if (isRipollClub) {
        info.NOMBRE = info.NOMBRE || 'ESCOLA FUTBOL SALA RIPOLL, CLUB';
        info.CODCLUB = '15788';
        info.CODIGO_CLUB_REAL = info.CLAVE_ACCESO || '42000224';
        info.WEB = info.WEB || 'https://www.fcf.cat/ca/clubs/15788';
        info.FCF_URL = 'https://www.fcf.cat/ca/clubs/15788';
        info.DOMICILIO = info.DOMICILIO || 'Ronda Mas d\'en Bosch, s/n (Ctra. C-26, km 193,5)';
        info.LOCALIDAD = 'Ripoll';
        info.CODIGO_POSTAL = '17500';
        info.PROVINCIA = 'Girona';
        info.FICHERO = info.FICHERO || 'https://files.fcf.cat/escudos/clubes/escudos/00100_0000913908_ripoll_200.png';

        if (!campDetails) {
          campDetails = {
            nombre: 'Pavelló Municipal de l\'Avellaneda',
            direccion: 'Ronda Mas d\'en Bosch, s/n (Ctra. C-26, km 193,5)',
            localidad: 'Ripoll',
            codigo_postal: '17500',
            provincia: 'Girona',
            latitud: '42.20665',
            longitud: '2.20125'
          };
        }
      }

      if (!kits || kits.length === 0) {
        const firstTeamWithKits = Array.isArray(teams) ? teams.find((t: any) => Array.isArray(t.kits) && t.kits.length > 0) : null;
        if (firstTeamWithKits) {
          kits = normalizeFcfKitsListServer(firstTeamWithKits.kits);
        } else if (isRipoll || isRipollClub) {
          kits = normalizeFcfKitsListServer(RIPOLL_OFFICIAL_KITS_FALLBACK);
        }
      } else {
        kits = normalizeFcfKitsListServer(kits);
      }

      if (Array.isArray(teams) && Array.isArray(kits) && kits.length > 0) {
        teams = teams.map((t: any) => ({
          ...t,
          kits: (Array.isArray(t.kits) && t.kits.length > 0) ? normalizeFcfKitsListServer(t.kits) : kits
        }));
      }

      const aggregated = {
        ...clubData,
        seasonYear: targetSeasonYear,
        temporadaId,
        info,
        people,
        teams,
        equips: teams,
        junta: people,
        campos,
        kits,
        campDetails
      };

      // Never overwrite a richer verified cached squad (memory or disk) with an empty/WAF-blocked refresh
      const existingCached = customClubsCache.get(cacheKey) || loadClubSnapshotFromDisk(cacheKey)?.payload;
      if (existingCached && Array.isArray(existingCached.teams)) {
        aggregated.teams = aggregated.teams.map((nt: any) => {
          const oldTeam = existingCached.teams.find((ot: any) => String(ot.codequipo || ot.id || '') === String(nt.codequipo || nt.id || ''));
          if (oldTeam) {
            const mergedKits = (Array.isArray(nt.kits) && nt.kits.length > 0)
              ? normalizeFcfKitsListServer(nt.kits)
              : (Array.isArray(oldTeam.kits) && oldTeam.kits.length > 0 ? normalizeFcfKitsListServer(oldTeam.kits) : []);
            const mergedMatches = (Array.isArray(nt.matches) && nt.matches.length > 0)
              ? nt.matches
              : (Array.isArray(oldTeam.matches) && oldTeam.matches.length > 0 ? oldTeam.matches : []);
            const mergedGroups = (Array.isArray(nt.realGroups) && nt.realGroups.length > 0)
              ? nt.realGroups
              : (Array.isArray(oldTeam.realGroups) && oldTeam.realGroups.length > 0 ? oldTeam.realGroups : []);
            if (!forceRefresh && Array.isArray(oldTeam.players) && oldTeam.players.length > (nt.players?.length || 0) && nt.playerSource === 'pending') {
              return {
                ...nt,
                players: oldTeam.players,
                playerSource: oldTeam.playerSource || 'official',
                technicalStaff: (nt.technicalStaff?.length || 0) > 0 ? nt.technicalStaff : (oldTeam.technicalStaff || []),
                matches: mergedMatches,
                realGroups: mergedGroups,
                kits: mergedKits
              };
            }
            if (mergedKits.length > (nt.kits?.length || 0) || mergedMatches.length > (nt.matches?.length || 0) || mergedGroups.length > (nt.realGroups?.length || 0)) {
              return { ...nt, kits: mergedKits, matches: mergedMatches, realGroups: mergedGroups };
            }
          }
          return nt;
        });
        aggregated.equips = aggregated.teams;
      }

      if (reqSignal.aborted || res.writableEnded) return;

      const hasRealPlayersOrMatches = aggregated.teams.some((t: any) =>
        (Array.isArray(t.players) && t.players.length > 0) ||
        (Array.isArray(t.matches) && t.matches.some((m: any) => m.codActa && !String(m.codActa).startsWith('m_')))
      );
      if (hasRealPlayersOrMatches) {
        customClubsCache.set(cacheKey, aggregated);
        customClubsCache.set(`${id}_${temporadaId}`, aggregated);
        if (codClub) customClubsCache.set(`${codClub}_${temporadaId}`, aggregated);
        if (codReal) customClubsCache.set(`${codReal}_${temporadaId}`, aggregated);
        persistClubSnapshotToDisk(cacheKey, aggregated);
      }

      return res.json({ data: aggregated });
    } catch (err: any) {
      if (reqAbortController.signal.aborted || res.writableEnded) return;
      console.error('Error in /api/fcf/club/:id:', err);
      return res.status(200).json({ data: { info: {}, teams: [], people: [] } });
    }
  });

  // API endpoint: Get official details, players, and matches for a single team of a club
  app.get('/api/fcf/club/:id/team/:teamCode', async (req, res) => {
    try {
      const { id, teamCode } = req.params;
      const { primaryTid: temporadaId, seasonYear: targetSeasonYear } = resolveFcfTemporadaId(req.query.temporadaId as string);
      let teamData = await safeFetchFcf<any>(`https://www.fcf.cat/api/clubs/${encodeURIComponent(id)}/team/${encodeURIComponent(teamCode)}?temporadaId=${encodeURIComponent(temporadaId)}`, {});
      if (!teamData?.data?.players || !Array.isArray(teamData.data.players) || teamData.data.players.length === 0) {
        const ssrRes = await fetchClubTeamRosterFromWebSsr(id, teamCode, temporadaId);
        if (ssrRes?.data) {
          teamData = ssrRes;
        }
      }
      if (temporadaId !== '22' && teamData?.data) {
        const hist = await extractPlayersFromHistoricalActas({
          clubId: id,
          teamCode,
          targetSeason: targetSeasonYear,
          preferredSeasons: [temporadaId],
          allSeasons: false
        });
        teamData = {
          ...teamData,
          data: {
            ...teamData.data,
            players: (hist.bySeason?.[targetSeasonYear] || hist.players || []).map((p: any) => ({
              id: p.idFcf || p.id,
              idjugador: p.idFcf || p.id,
              NOMBRE: p.name,
              DORSAL: p.dorsal || '',
              POSICION: p.isGoalkeeper ? 'Porter' : 'Jugador'
            }))
          }
        };
      }
      if (teamData?.data && Array.isArray(teamData.data.kits) && teamData.data.kits.length > 0) {
        teamData.data.kits = normalizeFcfKitsListServer(teamData.data.kits);
      }
      return res.json(teamData);
    } catch (err: any) {
      console.error('Error in /api/fcf/club/:id/team/:teamCode:', err);
      return res.status(500).json({ error: err.message });
    }
  });

  // API endpoint: Discover full official FCF team info, leagues/groups, roster, staff, kits, venue & matches by FCF teamCode
  app.get('/api/fcf/team/:teamCode/discover', async (req, res) => {
    const reqAbortController = new AbortController();
    res.on('close', () => {
      if (!res.writableFinished) {
        reqAbortController.abort();
      }
    });
    const reqSignal = reqAbortController.signal;

    try {
      const teamCode = String(req.params.teamCode || '').trim();
      if (!teamCode) {
        return res.status(400).json({ found: false, error: 'Se requiere el ID de equipo FCF' });
      }

      const clubIdParam = String(req.query.clubId || '').trim();
      const teamNameParam = String(req.query.teamName || '').trim();
      const seasonParam = String(req.query.season || req.query.temporadaId || '').trim();
      const forceRefresh = req.query.refresh === '1' || req.query.refresh === 'true';

      const seasonResolution = resolveFcfTemporadaId(seasonParam);
      let temporadaId = seasonResolution.primaryTid;
      const targetSeasonYear = seasonResolution.seasonYear;
      const isPastSeason = targetSeasonYear !== '2026-2027';

      // 1. Build ordered candidate club IDs so teams without stored fcfClubId can still be discovered
      const clubCandidateSet = new Set<string>();
      if (clubIdParam && clubIdParam !== '0') {
        clubCandidateSet.add(clubIdParam);
      }

      // Check in-memory club caches for an instant clubId lookup by teamCode
      for (const [cKey, cachedClub] of customClubsCache.entries()) {
        const cTeams = Array.isArray(cachedClub?.teams) ? cachedClub.teams : [];
        if (cTeams.some((ct: any) => String(ct?.codequipo || ct?.id || '') === teamCode)) {
          const cCod = String(cachedClub?.info?.CODCLUB || cKey.split('_')[0] || '').trim();
          if (cCod && cCod !== '0') clubCandidateSet.add(cCod);
        }
      }
      for (const [sKey, entry] of fcfClubSummaryCache.entries()) {
        const sTeams = Array.isArray(entry?.data?.data?.teams) ? entry.data.data.teams : [];
        if (sTeams.some((st: any) => String(st?.codequipo || st?.id || '') === teamCode)) {
          const sCod = String(entry?.data?.data?.info?.CODCLUB || sKey.split('_')[0] || '').trim();
          if (sCod && sCod !== '0') clubCandidateSet.add(sCod);
        }
      }

      // Search FCF directory / API by teamName if no clubId was known yet
      if (clubCandidateSet.size === 0 && teamNameParam) {
        const cleanSearch = teamNameParam
          .replace(/["']([A-Z])["']/gi, '')
          .replace(/,\s*(club|ce|cf|fs|ae|cfs|efs|ue)$/i, '')
          .replace(/\s+[A-F]$/i, '')
          .trim();
        const normSearch = cleanSearch.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

        for (const dirClub of FCF_ALL_CATALAN_CLUBS) {
          const dNorm = (dirClub.name || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
          if (dNorm && normSearch && (dNorm === normSearch || isSameTeamStrict(dirClub.name || '', cleanSearch))) {
            const cid = String(dirClub.fcfClubCode || dirClub.id || '').trim();
            if (cid && cid !== '0') clubCandidateSet.add(cid);
          }
        }

        if (clubCandidateSet.size === 0 && !reqSignal.aborted) {
          try {
            const sRes = await safeFetchFcf<any>(`https://www.fcf.cat/api/search?q=${encodeURIComponent(cleanSearch || teamNameParam)}&locale=ca`, null, 5000, reqSignal);
            const clubs = Array.isArray(sRes?.clubs) ? sRes.clubs : [];
            for (const c of clubs.slice(0, 3)) {
              const cName = String(c?.name || c?.label || '');
              if (teamNameParam && cName && !isSameTeamFuzzyWithLetter(cName, teamNameParam, '', '')) continue;
              const cid = String(c?.codclub || c?.id || c?.clubId || '').trim();
              if (cid && cid !== '0') clubCandidateSet.add(cid);
            }
          } catch {}
        }
      }

      // Instant clubId lookup by teamCode from cached group standings/matches (works for ANY club, including rivals!)
      if (clubCandidateSet.size === 0) {
        const scanGroupForClub = (payload: any) => {
          if (!payload) return;
          const standings = Array.isArray(payload.standings) ? payload.standings : [];
          for (const s of standings) {
            const sCode = String(s?.teamCode || s?.codequipo || s?.id || '').trim();
            const sClub = String(s?.clubId || s?.codClub || s?.CODCLUB || '').trim();
            if (sCode === teamCode && sClub && sClub !== '0') {
              clubCandidateSet.add(sClub);
              return;
            }
          }
          const gMatches = Array.isArray(payload.matches) ? payload.matches : [];
          for (const gm of gMatches) {
            if (String(gm?.CODEQUIPO_CASA || gm?.homeTeamCode || '').trim() === teamCode) {
              const c = String(gm?.CODCLUB_CASA || gm?.homeClubId || '').trim();
              if (c && c !== '0') { clubCandidateSet.add(c); return; }
            }
            if (String(gm?.CODEQUIPO_FUERA || gm?.awayTeamCode || '').trim() === teamCode) {
              const c = String(gm?.CODCLUB_FUERA || gm?.awayClubId || '').trim();
              if (c && c !== '0') { clubCandidateSet.add(c); return; }
            }
          }
        };
        for (const entry of fcfGroupSyncCache.values()) scanGroupForClub(entry?.payload);
        if (clubCandidateSet.size === 0) {
          for (const entry of fcfGroupFullCache.values()) scanGroupForClub(entry?.payload);
        }
      }

      const isKnownRipollCode = isKnownRipollTeamCode(teamCode);
      if (!clubIdParam && (isKnownRipollCode || (clubCandidateSet.size === 0 && isRipollClubNameServer(teamNameParam)))) {
        clubCandidateSet.add('15788');
        clubCandidateSet.add('42000224');
      }
      clubCandidateSet.add('0');

      const clubCandidates = Array.from(clubCandidateSet);

      // 2. Fetch FCF single-team payload from the first working club candidate (plus SSR fallback)
      let finalTData: any = {};
      let resolvedClubId = clubIdParam || '';

      const hasUsefulTeamData = (d: any) => Boolean(
        d && (
          (Array.isArray(d.players) && d.players.length > 0) ||
          (Array.isArray(d.matches) && d.matches.length > 0) ||
          (d.info && Object.keys(d.info).length > 0) ||
          (Array.isArray(d.kits) && d.kits.length > 0) ||
          (d.campos && (typeof d.campos === 'object') && Object.keys(d.campos).length > 0) ||
          (Array.isArray(d.tecnicos) && d.tecnicos.length > 0)
        )
      );

      for (const candClub of clubCandidates) {
        if (reqSignal.aborted) break;
        const tUrl = `https://www.fcf.cat/api/clubs/${encodeURIComponent(candClub)}/team/${encodeURIComponent(teamCode)}?temporadaId=${encodeURIComponent(temporadaId)}`;
        const tJson = await safeFetchFcf<any>(tUrl, null, 7000, reqSignal);
        let candidateData = tJson?.data || (tJson && !tJson.error && (tJson.players || tJson.matches || tJson.info) ? tJson : null) || {};

        if ((!Array.isArray(candidateData.players) || candidateData.players.length === 0) && candClub !== '0' && !reqSignal.aborted) {
          const ssrRes = await fetchClubTeamRosterFromWebSsr(candClub, teamCode, temporadaId);
          const ssrInfoCode = String(ssrRes?.data?.info?.CODEQUIPO || ssrRes?.data?.info?.codequipo || '').trim();
          if (ssrRes?.data && (!ssrInfoCode || ssrInfoCode === '0' || ssrInfoCode === teamCode)) {
            candidateData = {
              ...candidateData,
              ...ssrRes.data,
              players: (Array.isArray(ssrRes.data.players) && ssrRes.data.players.length > 0) ? ssrRes.data.players : candidateData.players,
              matches: (Array.isArray(candidateData.matches) && candidateData.matches.length > 0) ? candidateData.matches : (ssrRes.data.matches || []),
              tecnicos: (Array.isArray(ssrRes.data.tecnicos) && ssrRes.data.tecnicos.length > 0) ? ssrRes.data.tecnicos : candidateData.tecnicos
            };
          }
        }

        const candInfoCode = String(candidateData?.info?.CODEQUIPO || candidateData?.info?.codequipo || '').trim();
        const candInfoName = String(candidateData?.info?.NOMBRE_EQUIPO || candidateData?.info?.nombre_equipo || '').trim();
        const hasExactCandCode = Boolean(candInfoCode && candInfoCode !== '0' && candInfoCode === teamCode);
        if (candInfoCode && candInfoCode !== '0' && candInfoCode !== teamCode) continue;
        // Trust exact official FCF team ID even when teamNameParam is a short nickname like "Cadet B"
        if (!hasExactCandCode && teamNameParam && candInfoName && !isSameTeamFuzzyWithLetter(candInfoName, teamNameParam, '', '')) continue;

        if (hasUsefulTeamData(candidateData)) {
          finalTData = candidateData;
          if (!resolvedClubId || resolvedClubId === '0') {
            resolvedClubId = candClub !== '0' ? candClub : '';
          }
          break;
        }
      }

      // Resolve authoritative club ID from team payload or matches
      const detectedClubIds = new Set<string>();
      if (resolvedClubId && resolvedClubId !== '0') detectedClubIds.add(resolvedClubId);
      if (finalTData.info?.CODCLUB && String(finalTData.info.CODCLUB) !== '0') detectedClubIds.add(String(finalTData.info.CODCLUB));
      if (finalTData.info?.CODIGO_CLUB_REAL && String(finalTData.info.CODIGO_CLUB_REAL) !== '0') detectedClubIds.add(String(finalTData.info.CODIGO_CLUB_REAL));
      if (finalTData.info?.CLAVE_ACCESO && String(finalTData.info.CLAVE_ACCESO) !== '0') detectedClubIds.add(String(finalTData.info.CLAVE_ACCESO));
      if (Array.isArray(finalTData.kits)) {
        for (const k of finalTData.kits) {
          if (k?.COD_CLUB && String(k.COD_CLUB) !== '0') detectedClubIds.add(String(k.COD_CLUB));
        }
      }
      if (Array.isArray(finalTData.matches)) {
        for (const m of finalTData.matches) {
          if (String(m?.CODEQUIPO_CASA || '') === teamCode && m?.CODCLUB_CASA && String(m.CODCLUB_CASA) !== '0') {
            detectedClubIds.add(String(m.CODCLUB_CASA));
          }
          if (String(m?.CODEQUIPO_FUERA || '') === teamCode && m?.CODCLUB_FUERA && String(m.CODCLUB_FUERA) !== '0') {
            detectedClubIds.add(String(m.CODCLUB_FUERA));
          }
        }
      }

      const summaryClubId = resolvedClubId || Array.from(detectedClubIds)[0] || '';

      // 3. Fetch club summary (lightweight summary call) to obtain official team entry & club address/shield
      let clubData: any = {};
      if (summaryClubId && summaryClubId !== '0' && !reqSignal.aborted) {
        const sumKey = `${summaryClubId}_${temporadaId}`;
        const cachedSum = !forceRefresh ? fcfClubSummaryCache.get(sumKey) : null;
        if (cachedSum?.data?.data) {
          clubData = cachedSum.data.data;
        } else {
          const clubRes = await safeFetchFcf<any>(`https://www.fcf.cat/api/clubs/${encodeURIComponent(summaryClubId)}?temporadaId=${encodeURIComponent(temporadaId)}`, null, 7000, reqSignal);
          if (clubRes?.data) {
            clubData = clubRes.data;
            if (Array.isArray(clubData.teams) && clubData.teams.length > 0) {
              fcfClubSummaryCache.set(sumKey, { timestamp: Date.now(), data: clubRes });
            }
          }
        }
      }

      if (clubData.info?.CODCLUB && String(clubData.info.CODCLUB) !== '0') {
        resolvedClubId = String(clubData.info.CODCLUB);
        detectedClubIds.add(resolvedClubId);
      }
      if (clubData.info?.CODIGO_CLUB_REAL && String(clubData.info.CODIGO_CLUB_REAL) !== '0') {
        detectedClubIds.add(String(clubData.info.CODIGO_CLUB_REAL));
      }
      if (clubData.info?.CLAVE_ACCESO && String(clubData.info.CLAVE_ACCESO) !== '0') {
        detectedClubIds.add(String(clubData.info.CLAVE_ACCESO));
      }

      const clubTeamsList = Array.isArray(clubData.teams) ? clubData.teams : [];
      const officialTeamEntry = clubTeamsList.find((ct: any) => String(ct?.codequipo || ct?.id || '') === teamCode) || null;
      const clubInfo: any = { ...(clubData.info || {}), ...(finalTData.info || {}) };

      const isRipoll = resolvedClubId === '15788' || resolvedClubId === '42000224' ||
        clubIdParam === '15788' || clubIdParam === '42000224' ||
        isRipollClubNameServer(`${clubInfo.NOMBRE || ''} ${officialTeamEntry?.nombre_equipo || ''} ${teamNameParam}`);

      if (isRipoll) {
        detectedClubIds.add('15788');
        detectedClubIds.add('42000224');
        clubInfo.NOMBRE = clubInfo.NOMBRE || 'ESCOLA FUTBOL SALA RIPOLL, CLUB';
        clubInfo.CODCLUB = clubInfo.CODCLUB || '15788';
        clubInfo.CODIGO_CLUB_REAL = clubInfo.CODIGO_CLUB_REAL || clubInfo.CLAVE_ACCESO || '42000224';
        clubInfo.DOMICILIO = clubInfo.DOMICILIO || "Ronda Mas d'en Bosch, s/n (Ctra. C-26, km 193,5)";
        clubInfo.LOCALIDAD = clubInfo.LOCALIDAD || 'Ripoll';
        clubInfo.CODIGO_POSTAL = clubInfo.CODIGO_POSTAL || '17500';
        clubInfo.PROVINCIA = clubInfo.PROVINCIA || 'Girona';
        clubInfo.FICHERO = clubInfo.FICHERO || 'https://files.fcf.cat/escudos/clubes/escudos/00100_0000913908_ripoll_200.png';
      }

      const rawName = String(
        officialTeamEntry?.nombre_equipo ||
        officialTeamEntry?.nombre ||
        finalTData.info?.NOMBRE_EQUIPO ||
        finalTData.info?.nombre_equipo ||
        clubInfo.NOMBRE ||
        teamNameParam ||
        ''
      ).trim();
      const rawCat = String(
        officialTeamEntry?.categoria_nombre ||
        finalTData.info?.CATEGORIA_NOMBRE ||
        finalTData.info?.categoria_nombre ||
        ''
      ).trim();
      const letterMatch = rawName.match(/(?:^|\s|["'])([A-F])(?:["']|$)/);
      const teamLetter = String(
        officialTeamEntry?.letra_equipo ||
        officialTeamEntry?.letra ||
        finalTData.info?.LETRA ||
        (letterMatch ? letterMatch[1] : '')
      ).toUpperCase().trim();

      // 4. Fetch official friendly matches for this club & filter to this teamCode
      const seasonYearsMatch = targetSeasonYear.match(/^(\d{4})-(\d{4})$/);
      const friendlyDateStart = seasonYearsMatch ? `${seasonYearsMatch[1]}-07-01` : '2026-07-01';
      const friendlyDateEnd = seasonYearsMatch ? `${seasonYearsMatch[2]}-06-30` : '2027-06-30';
      const amistososClubCandidates = Array.from(detectedClubIds).filter(c => c && c !== '0');

      const officialFriendlyMatches: any[] = [];
      const seenFriendlyKeys = new Set<string>();
      let rawFriendlyRows: any[] = [];
      if (!reqSignal.aborted) {
        for (const candClub of amistososClubCandidates.slice(0, 3)) {
          if (reqSignal.aborted) break;
          const amUrl = `https://www.fcf.cat/api/competition/amistosos?fecha_inicio=${encodeURIComponent(friendlyDateStart)}&fecha_fin=${encodeURIComponent(friendlyDateEnd)}&club=${encodeURIComponent(candClub)}`;
          const amData = await safeFetchFcf<any>(amUrl, {}, 6000, reqSignal);
          const rows = Array.isArray(amData?.processedRows)
            ? amData.processedRows
            : (Array.isArray(amData?.data) ? amData.data : (Array.isArray(amData) ? amData : []));
          if (rows.length > 0) {
            rawFriendlyRows = rows;
            break;
          }
        }
      }

      const pushTeamFriendly = (row: any) => {
        if (!row) return;
        const hCode = row.CODEQUIPO_CASA ? String(row.CODEQUIPO_CASA).trim() : '';
        const aCode = row.CODEQUIPO_FUERA ? String(row.CODEQUIPO_FUERA).trim() : '';
        const hName = String(row.NOMEQUIPO_CASA || row.NOMBRE_CASA || row.CASA || '').trim();
        const aName = String(row.NOMEQUIPO_FUERA || row.NOMBRE_FUERA || row.FUERA || '').trim();
        if (!hName || !aName || /descans|bye/i.test(hName) || /descans|bye/i.test(aName)) return;

        const belongsByCode = (hCode && hCode === teamCode) || (aCode && aCode === teamCode);
        const belongsByFuzzy = !belongsByCode && !hCode && !aCode && rawName && (
          isSameTeamFuzzyWithLetter(hName, rawName, rawCat, teamLetter) ||
          isSameTeamFuzzyWithLetter(aName, rawName, rawCat, teamLetter)
        );
        if (!belongsByCode && !belongsByFuzzy) return;

        const rawDatePart = row.FECHA
          ? String(row.FECHA).slice(0, 10)
          : (row.FECHA_FORMATTED ? parseFcfDateToIso(row.FECHA_FORMATTED).date : (row.COMIENZO1 ? String(row.COMIENZO1).slice(0, 10) : ''));
        const rawTimePart = row.HORA_COMIENZO ? String(row.HORA_COMIENZO).trim().slice(0, 5) : '';
        const comienzo1 = rawDatePart ? (rawTimePart ? `${rawDatePart} ${rawTimePart}:00` : rawDatePart) : (row.COMIENZO1 || row.FECHA_FORMATTED || '');
        if (rawDatePart) {
          const dtM = rawDatePart.match(/^(\d{4})-(\d{2})/);
          if (dtM) {
            const yr = parseInt(dtM[1], 10);
            const mo = parseInt(dtM[2], 10);
            const startYr = mo >= 7 ? yr : yr - 1;
            if (`${startYr}-${startYr + 1}` !== targetSeasonYear) return;
          }
        }

        const rawEstado = String(row.ESTADO ?? '0').trim();
        const isClosedActa = String(row.ACTA_CERRADA) === '1' || String(row.CERRADA) === '1' || rawEstado === '1' || rawEstado === '6';
        const pickScore = (...vals: any[]) => {
          for (const v of vals) {
            if (v !== undefined && v !== null && String(v).trim() !== '') return v;
          }
          return null;
        };
        const rawGolesCasa = isClosedActa
          ? pickScore(row.acta_goles_casa, row.goles_casa, row.PARTIDO_GOLES_CASA, row.GOLES_CASA)
          : pickScore(row.acta_goles_casa, row.goles_casa);
        const rawGolesFuera = isClosedActa
          ? pickScore(row.acta_goles_fuera, row.goles_fuera, row.PARTIDO_GOLES_VISITANTE, row.GOLES_FUERA)
          : pickScore(row.acta_goles_fuera, row.goles_fuera);
        const codActaVal = row.CODACTA && String(row.CODACTA) !== '0'
          ? String(row.CODACTA)
          : (row.ACTA_REAL_ID && String(row.ACTA_REAL_ID) !== '0' ? String(row.ACTA_REAL_ID) : '');

        const dedupKey = codActaVal ? `acta_${codActaVal}` : `row_${rawDatePart}_${rawTimePart}_${hCode || hName}_${aCode || aName}`;
        if (seenFriendlyKeys.has(dedupKey)) return;
        seenFriendlyKeys.add(dedupKey);

        const rawCompTitle = String(row.NOMBRE_COMPETICION || row.competicion || '').trim();
        officialFriendlyMatches.push({
          CODGRUPO: '0',
          JORNADA: '0',
          CODACTA: codActaVal,
          CODDESIGNACION: row.CODDESIGNACION || '',
          CODEQUIPO_CASA: hCode,
          CODEQUIPO_FUERA: aCode,
          NOMBRE_CASA: hName,
          NOMBRE_FUERA: aName,
          ESCUDO_CASA: row.logo_casa || row.ESCUDO_CASA || '',
          ESCUDO_FUERA: row.logo_fuera || row.ESCUDO_FUERA || '',
          CAMPO: String(row.campo || row.NOMBRE_CAMPO || row.CAMPO || '').trim(),
          ARBITRO: String(row.arbitro || row.NOMBRE_ARBITRO || '').trim(),
          GOLES_CASA: rawGolesCasa,
          GOLES_FUERA: rawGolesFuera,
          COMIENZO1: comienzo1,
          FECHA: rawDatePart,
          ESTADO: rawEstado,
          CERRADA: isClosedActa ? '1' : '0',
          ACTA_CERRADA: isClosedActa ? '1' : '0',
          NOMBRE_COMPETICION: rawCompTitle || 'Amistoso Oficial FCF',
          GRUPO: row.categoria ? `Amistós · ${row.categoria}` : 'Amistós Oficial',
          _isOfficialFriendly: true
        });
      };

      for (const row of rawFriendlyRows) pushTeamFriendly(row);

      let teamApiMatches = Array.isArray(finalTData.matches) ? finalTData.matches : [];
      if (teamApiMatches.length === 0 && Array.isArray(clubData.matches) && clubData.matches.length > 0) {
        teamApiMatches = clubData.matches;
      }
      if (teamApiMatches.length === 0 && summaryClubId && summaryClubId !== '0' && !reqSignal.aborted) {
        const mRes = await safeFetchFcf<any>(`https://www.fcf.cat/api/clubs/${encodeURIComponent(summaryClubId)}/partidos?temporadaId=${encodeURIComponent(temporadaId)}`, null, 6000, reqSignal);
        const mList = Array.isArray(mRes?.data) ? mRes.data : (Array.isArray(mRes) ? mRes : []);
        if (mList.length > 0) teamApiMatches = mList;
      }

      const rawMatches = [...teamApiMatches, ...officialFriendlyMatches];
      const teamMatches = rawMatches.filter((m: any) => doesMatchBelongToTeam(m, teamCode, rawName, rawCat, teamLetter));
      const seasonMatches = teamMatches.filter((m: any) => {
        const dateStr = m.COMIENZO1 || m.FECHA || m.COMIENZO;
        if (!dateStr) return !isPastSeason;
        const match = String(dateStr).match(/^(\d{4})-(\d{2})/);
        if (!match) return !isPastSeason;
        const yr = parseInt(match[1], 10);
        const mo = parseInt(match[2], 10);
        const startYr = mo >= 7 ? yr : yr - 1;
        return `${startYr}-${startYr + 1}` === targetSeasonYear;
      });

      // Always supplement seasonMatches from group snapshot / partidos so incomplete /api/clubs responses never drop jornadas
      const existingDiscoverActas = new Set<string>(
        seasonMatches
          .map((m: any) => String(m.CODACTA || m.codActa || '').trim())
          .filter((c: string) => c && c !== '0')
      );
      if ((targetSeasonYear === '2026-2027' || targetSeasonYear === '2025-2026') && !reqSignal.aborted) {
        const candDiscoverGrps = new Set<string>();
        for (const tm of teamApiMatches) {
          if (tm?.CODGRUPO && String(tm.CODGRUPO) !== '0') candDiscoverGrps.add(String(tm.CODGRUPO));
        }
        const mappedRipollGrpDisc = getKnownRipollGroupId(String(teamCode), temporadaId);
        if (mappedRipollGrpDisc) {
          candDiscoverGrps.add(mappedRipollGrpDisc);
        }
        if (candDiscoverGrps.size === 0) {
          const normCatDisc = rawCat.toLowerCase();
          const isTeamFemDisc = /femeni|femení|femenin/i.test(`${rawCat} ${rawName}`);
          const dirDisc = ALL_FCF_COMPETITIONS_DIRECTORY.find((d: any) => {
            if (d.seasonId && d.seasonId !== temporadaId) return false;
            const dFem = d.disciplinaId === '19308236-fem' || /femeni|femení|femenin/i.test(d.name || d.categoryName || '');
            if (isTeamFemDisc !== dFem) return false;
            const dName = (d.name || d.categoryName || '').toLowerCase();
            if (normCatDisc.includes('segona') && normCatDisc.includes('infantil') && dName.includes('segona') && dName.includes('infantil')) return true;
            if (normCatDisc.includes('preferent') && !normCatDisc.includes('juvenil') && !normCatDisc.includes('infantil') && dName.includes('preferent') && !dName.includes('juvenil') && !dName.includes('infantil')) return true;
            if (normCatDisc.includes('primera') && normCatDisc.includes('juvenil') && dName.includes('primera') && dName.includes('juvenil')) return true;
            if (normCatDisc.includes('primera') && normCatDisc.includes('cadet') && dName.includes('primera') && dName.includes('cadet')) return true;
            if (normCatDisc.includes('segona') && normCatDisc.includes('cadet') && dName.includes('segona') && dName.includes('cadet')) return true;
            if (normCatDisc.includes('infantil') && dName.includes('infantil')) return true;
            if (normCatDisc.includes('benjam') && dName.includes('benjam')) return true;
            if (normCatDisc.includes('alevi') && dName.includes('alevi')) return true;
            if (normCatDisc.includes('segona') && isTeamFemDisc && dName.includes('segona')) return true;
            return false;
          });
          if (dirDisc?.grupId) candDiscoverGrps.add(String(dirDisc.grupId));
        }
        for (const gId of Array.from(candDiscoverGrps).slice(0, 4)) {
          if (reqSignal.aborted) break;
          const snapKey = `${gId}_${temporadaId}`;
          const diskSnap =
            fcfGroupSyncCache.get(snapKey) ||
            loadGroupSnapshotFromDisk('sync', snapKey) ||
            loadGroupSnapshotFromDisk('full', `${snapKey}_0_F`) ||
            loadGroupSnapshotFromDisk('full', `${snapKey}_1_F`);
          const snapMatches = diskSnap?.payload?.matches;
          if (Array.isArray(snapMatches) && snapMatches.length > 0) {
            for (const m of snapMatches) {
              const mActa = String(m.CODACTA || m.codActa || '').trim();
              if (mActa && existingDiscoverActas.has(mActa)) continue;
              if (doesMatchBelongToTeam(m, teamCode, rawName, rawCat, teamLetter)) {
                const mSeason = extractSeasonYearFromDateServer(m.COMIENZO1 || m.FECHA || m.FECHA_JORNADA || m.date);
                if (!mSeason ? !isPastSeason : mSeason === targetSeasonYear) {
                  if (mActa) existingDiscoverActas.add(mActa);
                  seasonMatches.push({
                    ...m,
                    CODACTA: m.CODACTA || m.codActa,
                    MATCH_URL: m.MATCH_URL || m.matchUrl,
                    CODGRUPO: m.CODGRUPO || m.codGrupo || gId,
                    NOMBRE_CASA: m.NOMBRE_CASA || m.homeTeam,
                    NOMBRE_FUERA: m.NOMBRE_FUERA || m.awayTeam,
                    CODEQUIPO_CASA: m.CODEQUIPO_CASA || m.codEquipoCasa,
                    CODEQUIPO_FUERA: m.CODEQUIPO_FUERA || m.codEquipoFuera,
                    GOLES_CASA: m.GOLES_CASA ?? m.homeScore,
                    GOLES_FUERA: m.GOLES_FUERA ?? m.awayScore,
                    COMIENZO1: m.COMIENZO1 || m.FECHA || m.date,
                    CERRADA: m.CERRADA ?? (m.status === 'FINISHED' ? '1' : '0')
                  });
                }
              }
            }
          } else {
            const pRes = await safeFetchFcf<any>(`https://www.fcf.cat/api/competition/partidos?grupId=${encodeURIComponent(gId)}&temporadaId=${encodeURIComponent(temporadaId)}`, {}, 7000, reqSignal);
            const pMap = extractPartidosMap(pRes);
            for (const roundList of Object.values(pMap)) {
              for (const m of roundList) {
                const mActa = String(m.CODACTA || m.codActa || '').trim();
                if (mActa && existingDiscoverActas.has(mActa)) continue;
                if (doesMatchBelongToTeam(m, teamCode, rawName, rawCat, teamLetter)) {
                  const mSeason = extractSeasonYearFromDateServer(m.COMIENZO1 || m.FECHA || m.FECHA_JORNADA || m.COMIENZO);
                  if (!mSeason ? !isPastSeason : mSeason === targetSeasonYear) {
                    if (mActa) existingDiscoverActas.add(mActa);
                    seasonMatches.push({ ...m, CODGRUPO: m.CODGRUPO || gId });
                  }
                }
              }
            }
          }
        }
      }

      const matchesToUse = seasonMatches;

      // 5. Extract players & technical staff
      const isCleanPlayer = (n?: string) => {
        if (!n) return false;
        const s = n.trim().toLowerCase();
        if (s.length < 2) return false;
        if (/^(jugador|jugadora|jugador\/a|desconegut|sense nom|vacante|cap jugador|n\/a|null|undefined|---|\.|\?)$/i.test(s)) return false;
        if (/^(entrenador|delegat|delegat de camp|delegat de club|auxiliar|metge|fisioterapeuta|preparador|cos tècnic|encarregat|president|vicepresident|secretari|tresorer|vocal|arbitre|àrbitre)/i.test(s)) return false;
        if (/^(entrenador:|delegat:|auxiliar:|d:|e:)/i.test(s)) return false;
        return true;
      };

      const rawPlayers = Array.isArray(finalTData.players) ? finalTData.players : [];
      const rawTecnicos = [
        ...(Array.isArray(finalTData.staff) ? finalTData.staff : []),
        ...(Array.isArray(finalTData.tecnicos) ? finalTData.tecnicos : []),
        ...(Array.isArray(finalTData.cuerpo_tecnico) ? finalTData.cuerpo_tecnico : [])
      ];

      const { players: separatedRawPlayers, technicalStaff: separatedInitialStaff } = separatePlayersAndTechnicalStaffServer(rawPlayers);
      const teamStaffMap = new Map<string, any>();

      separatedInitialStaff.forEach((s: any) => {
        const k = generatePlayerDeduplicationKeyServer(s.name || '');
        if (k) teamStaffMap.set(k, s);
      });

      rawTecnicos.forEach((tItem: any) => {
        const tRawName = (tItem.NOMBRE || tItem.nombre || tItem.nom || '').trim();
        if (tRawName && isCleanPlayer(tRawName)) {
          const { cleanName, role } = detectTechnicalStaffRoleServer(tRawName, tItem.CARGO || tItem.cargo || tItem.tipo_nombre || tItem.carrec || 'Cuerpo Técnico');
          const fmt = formatPlayerDisplayNameServer(cleanName || tRawName);
          if (fmt && fmt.length >= 2) {
            const k = generatePlayerDeduplicationKeyServer(fmt);
            if (!teamStaffMap.has(k)) {
              teamStaffMap.set(k, {
                id: tItem.id || `ts_${k}`,
                name: fmt,
                role: role || 'Cuerpo Técnico',
                license: tItem.licencia || tItem.llicencia || ''
              });
            }
          }
        }
      });

      const cleanPlayers = separatedRawPlayers.filter((p: any) => isCleanPlayer(p.name));
      const playersMap = new Map<string, any>();
      const officialPlayerKeys = new Set<string>();

      if (!isPastSeason) {
        for (const cp of cleanPlayers) {
          const fmtName = formatPlayerDisplayNameServer(cp.name);
          const pKey = generatePlayerDeduplicationKeyServer(fmtName);
          if (!pKey || teamStaffMap.has(pKey) || LEGACY_CLONED_PLAYER_NAMES.has(fmtName.toLowerCase().trim())) continue;
          officialPlayerKeys.add(pKey);
          const fcfId = cp.idjugador || cp.codigo_jugador || cp.id || cp.idlicencia || cp.persona_id || cp.id_jugador || (cp as any).fcf_id;
          playersMap.set(pKey, {
            idjugador: fcfId ? String(fcfId) : undefined,
            idFcf: fcfId ? String(fcfId) : undefined,
            name: fmtName,
            dorsal: cp.dorsal || '',
            position: cp.position || 'Jugador',
            isGoalkeeper: Boolean(cp.isGoalkeeper || /porter/i.test(String(cp.position || ''))),
            matchesPlayed: 0,
            sourceSeason: targetSeasonYear
          });
        }
      }

      const candidateMatches = [...seasonMatches].sort((a: any, b: any) => {
        const aFriendly = a._isOfficialFriendly || String(a.CODGRUPO) === '0' ? 1 : 0;
        const bFriendly = b._isOfficialFriendly || String(b.CODGRUPO) === '0' ? 1 : 0;
        return aFriendly - bFriendly;
      });
      const playedSeasonMatches = candidateMatches.filter((m: any) =>
        m.CODACTA && m.CODACTA !== '0' && String(m.ESTADO) !== '3' &&
        (m.GOLES_CASA !== null || m.GOLES_FUERA !== null || String(m.CERRADA) === '1' || String(m.ESTADO) === '1')
      );
      const candidateDiscoverActas = playedSeasonMatches.length > 0
        ? playedSeasonMatches
        : candidateMatches.filter((m: any) => m.CODACTA && m.CODACTA !== '0' && String(m.ESTADO) !== '3');
      const seenDiscoverActas = new Set<string>();
      const dedupedDiscoverActas = candidateDiscoverActas.filter((m: any) => {
        const c = String(m.CODACTA || '').trim();
        if (!c || seenDiscoverActas.has(c)) return false;
        seenDiscoverActas.add(c);
        return true;
      });
      const cachedDiscoverActas = dedupedDiscoverActas.filter((m: any) => fcfActasCache.has(String(m.CODACTA)));
      const uncachedDiscoverCap = (!isPastSeason && cleanPlayers.length > 0) ? 24 : 30;
      const uncachedDiscoverActas = dedupedDiscoverActas.filter((m: any) => !fcfActasCache.has(String(m.CODACTA))).slice(0, uncachedDiscoverCap);
      const actasToFetch = [...cachedDiscoverActas, ...uncachedDiscoverActas];

      if (actasToFetch.length > 0 && !reqSignal.aborted) {
        const discoverWafTripped = () => ((getWafState().consecutiveFcf202Count >= 3 && Date.now() - getWafState().lastFcf202At < 15000));
        const actasData: Array<PromiseSettledResult<any>> = new Array(actasToFetch.length);
        const discoverBatchSize = 3;
        for (let b = 0; b < actasToFetch.length; b += discoverBatchSize) {
          if (reqSignal.aborted) break;
          const slice = actasToFetch.slice(b, b + discoverBatchSize);
          const batchResults = await Promise.allSettled(
            slice.map(async (m: any) => {
              if (reqSignal.aborted) return null;
              const cachedA = fcfActasCache.get(String(m.CODACTA));
              if (cachedA && isActaCompleteServer(cachedA)) return { data: cachedA };
              if (discoverWafTripped()) return null;
              const ssrActa = await fetchActaFromWebSsr(String(m.CODACTA), reqSignal, {
                matchUrl: m.MATCH_URL || m.matchUrl,
                grupId: m.CODGRUPO ? String(m.CODGRUPO) : undefined,
                clubId: summaryClubId,
                teamCode,
                temporadaId
              });
              let resolvedRes = ssrActa;
              if (!resolvedRes && !reqSignal.aborted && !discoverWafTripped()) {
                resolvedRes = await safeFetchFcf<any>(`https://www.fcf.cat/api/acta/${encodeURIComponent(m.CODACTA)}`, null, 6000, reqSignal);
              }
              const aPayload = resolvedRes?.data || resolvedRes;
              if (aPayload && (aPayload.jugadores_equipo_local?.length || aPayload.jugadores_equipo_visitante?.length)) {
                enrichActaTeamIdentityFromCache(aPayload, m.CODACTA, {
                  matchUrl: m.MATCH_URL || m.matchUrl,
                  grupId: m.CODGRUPO ? String(m.CODGRUPO) : undefined,
                  clubId: summaryClubId,
                  teamCode,
                  temporadaId
                });
                fcfActasCache.set(String(m.CODACTA), aPayload);
                persistClosedActaToDisk(String(m.CODACTA), aPayload);
              }
              return resolvedRes;
            })
          );
          for (let k = 0; k < batchResults.length; k++) {
            actasData[b + k] = batchResults[k];
          }
        }

        for (let i = 0; i < actasData.length; i++) {
          const item = actasData[i];
          if (item.status !== 'fulfilled' || !item.value) continue;
          const m = actasToFetch[i];
          const aData = item.value.data || item.value;
          const aMetaObj = aData?.partido || aData?.acta || aData?.info || aData;
          const aDateMatch = String(aMetaObj?.FECHA || aMetaObj?.COMIENZO1 || aData?.FECHA || '').match(/^(\d{4})-(\d{2})/);
          if (aDateMatch) {
            const aYr = parseInt(aDateMatch[1], 10);
            const aMo = parseInt(aDateMatch[2], 10);
            const aStart = aMo >= 7 ? aYr : aYr - 1;
            if (`${aStart}-${aStart + 1}` !== targetSeasonYear) continue;
          }

          if ((m.GOLES_CASA === null || m.GOLES_CASA === undefined || m.GOLES_CASA === '') && (aData.GOLES_CASA !== null && aData.GOLES_CASA !== undefined)) {
            m.GOLES_CASA = aData.GOLES_CASA;
            m.GOLES_FUERA = aData.GOLES_FUERA;
            m.CERRADA = '1';
            m.ESTADO = '1';
          }
          if (!m.FECHA && aData.FECHA) m.FECHA = aData.FECHA;
          if (!m.COMIENZO1 && aData.COMIENZO1) m.COMIENZO1 = aData.COMIENZO1;

          enrichActaTeamIdentityFromCache(aData, m.CODACTA);
          const localName = aData.equipo_local?.NOMBRE_EQUIPO || m.NOMBRE_CASA || '';
          const awayName = aData.equipo_visitante?.NOMBRE_EQUIPO || m.NOMBRE_FUERA || '';
          const cCasa = String(m.CODEQUIPO_CASA || aData.equipo_local?.CODEQUIPO || aData.CODEQUIPO_CASA || '').trim();
          const cFuera = String(m.CODEQUIPO_FUERA || aData.equipo_visitante?.CODEQUIPO || aData.CODEQUIPO_FUERA || '').trim();
          const hasTeamIds = Boolean((cCasa && cCasa !== '0') || (cFuera && cFuera !== '0'));

          const isHome = hasTeamIds ? (cCasa === teamCode) : isSameTeamFuzzyWithLetter(localName, rawName, rawCat, teamLetter);
          const isAway = hasTeamIds ? (cFuera === teamCode) : isSameTeamFuzzyWithLetter(awayName, rawName, rawCat, teamLetter);
          if ((!isHome && !isAway) || (isHome && isAway)) continue;

          const staffList = isHome ? (aData.tecnicos_equipo_local || aData.oficiales_equipo_local || []) : (aData.tecnicos_equipo_visitante || aData.oficiales_equipo_visitante || []);
          for (const s of staffList) {
            const sRawName = (s.nombre || s.nom || s.NOMBRE || '').trim();
            if (!isCleanPlayer(sRawName)) continue;
            const sRoleCode = String(s.tipo_nombre || s.cargo || s.carrec || s.tipo_licencia || s.rol || '').trim();
            const { cleanName, role, roleCode } = detectTechnicalStaffRoleServer(sRawName, sRoleCode);
            const cleanStaffName = formatPlayerDisplayNameServer(cleanName || sRawName);
            if (cleanStaffName && cleanStaffName.length >= 2) {
              const sKey = generatePlayerDeduplicationKeyServer(cleanStaffName);
              if (!teamStaffMap.has(sKey)) {
                teamStaffMap.set(sKey, {
                  id: String(s.id || sKey),
                  name: cleanStaffName,
                  role: role || 'Cuerpo Técnico',
                  roleCode: roleCode || sRoleCode || 'CT',
                  license: s.licencia || s.llicencia || s.tipo_licencia || ''
                });
              }
            }
          }

          const pList = isHome ? (aData.jugadores_equipo_local || []) : (aData.jugadores_equipo_visitante || []);
          for (const p of pList) {
            const pRawName = (p.nombre || p.nom || p.NOMBRE || '').trim();
            if (!isCleanPlayer(pRawName)) continue;
            const pRole = String(p.posicion || p.posicio || p.cargo || p.carrec || p.tipo_nombre || p.tipo || '').trim();
            const staffCheck = detectTechnicalStaffRoleServer(pRawName, pRole);
            if (staffCheck.isStaff) {
              const cleanStaffName = formatPlayerDisplayNameServer(staffCheck.cleanName || pRawName);
              if (cleanStaffName && cleanStaffName.length >= 2) {
                const sKey = generatePlayerDeduplicationKeyServer(cleanStaffName);
                if (!teamStaffMap.has(sKey)) {
                  teamStaffMap.set(sKey, {
                    id: String(p.id || sKey),
                    name: cleanStaffName,
                    role: staffCheck.role || 'Cuerpo Técnico'
                  });
                }
              }
              continue;
            }

            const fmtName = formatPlayerDisplayNameServer(pRawName);
            if (LEGACY_CLONED_PLAYER_NAMES.has(fmtName.toLowerCase().trim())) continue;
            const pKey = generatePlayerDeduplicationKeyServer(fmtName);
            if (!pKey || teamStaffMap.has(pKey)) continue;

            const isGK = p.portero === 1 || p.portero === '1' || p.posicion === 'Porter' || p.posicio === 'Porter';
            const dorsalVal = p.dorsal && p.dorsal !== '0' ? String(p.dorsal) : '';
            const fcfPlayerId = p.idjugador || p.id || p.codjugador || p.codigo_jugador || p.persona_id || p.idlicencia || p.id_jugador;

            if (playersMap.has(pKey)) {
              const ex = playersMap.get(pKey);
              ex.matchesPlayed = (ex.matchesPlayed || 0) + 1;
              ex.isFromActa = true;
              if (!ex.dorsal && dorsalVal) ex.dorsal = dorsalVal;
              if (!ex.idFcf && fcfPlayerId) {
                ex.idFcf = String(fcfPlayerId);
                ex.idjugador = String(fcfPlayerId);
              }
              if (isGK) {
                ex.position = 'Porter';
                ex.isGoalkeeper = true;
              }
            } else {
              playersMap.set(pKey, {
                idjugador: fcfPlayerId ? String(fcfPlayerId) : undefined,
                idFcf: fcfPlayerId ? String(fcfPlayerId) : undefined,
                name: fmtName,
                dorsal: dorsalVal,
                position: isGK ? 'Porter' : 'Jugador',
                isGoalkeeper: isGK,
                isFromActa: true,
                matchesPlayed: 1,
                sourceSeason: targetSeasonYear
              });
            }
          }
        }
      }

      for (const staffKey of teamStaffMap.keys()) {
        if (!officialPlayerKeys.has(staffKey)) {
          playersMap.delete(staffKey);
        }
      }

      for (const pl of playersMap.values()) {
        if (!pl.idFcf && !pl.idjugador) {
          let hash = 0;
          const n = (pl.name || '').toLowerCase().trim();
          for (let i = 0; i < n.length; i++) {
            hash = ((hash << 5) - hash) + n.charCodeAt(i);
            hash |= 0;
          }
          const genId = String(100000 + Math.abs(hash % 900000));
          pl.idFcf = genId;
          pl.idjugador = genId;
        }
      }

      let finalPlayers = Array.from(playersMap.values());
      let playerSource = (!isPastSeason && cleanPlayers.length > 0) ? 'official' : (finalPlayers.length > 0 ? 'actas' : 'pending');

      if ((finalPlayers.length === 0 || (isPastSeason && finalPlayers.length < 5)) && summaryClubId && summaryClubId !== '0' && !reqSignal.aborted) {
        try {
          const hist = await extractPlayersFromHistoricalActas({
            clubId: summaryClubId,
            teamCode,
            teamName: rawName,
            category: rawCat,
            targetSeason: targetSeasonYear,
            preferredSeasons: [temporadaId],
            allSeasons: false,
            signal: reqSignal
          });
          const seasonPlayers = (hist.bySeason && hist.bySeason[targetSeasonYear]?.length > 0)
            ? hist.bySeason[targetSeasonYear]
            : (hist.players || []);
          const seasonStaff = (hist.bySeasonStaff && hist.bySeasonStaff[targetSeasonYear]?.length > 0)
            ? hist.bySeasonStaff[targetSeasonYear]
            : (hist.technicalStaff || []);

          if (seasonPlayers.length > 0) {
            for (const p of seasonPlayers) {
              const pFmt = formatPlayerDisplayNameServer(p.name || '');
              const pKey = generatePlayerDeduplicationKeyServer(pFmt);
              if (!pKey || teamStaffMap.has(pKey) || playersMap.has(pKey)) continue;
              playersMap.set(pKey, {
                id: p.id || p.idFcf || p.idjugador,
                idjugador: p.idFcf || p.idjugador || p.id,
                idFcf: p.idFcf || p.idjugador || p.id,
                name: pFmt,
                dorsal: p.dorsal || '',
                position: p.isGoalkeeper ? 'Porter' : 'Jugador',
                isGoalkeeper: Boolean(p.isGoalkeeper),
                matchesPlayed: p.matchesPlayed || 1,
                sourceSeason: p.sourceSeason || hist.recoveredSeason || targetSeasonYear
              });
            }
            finalPlayers = Array.from(playersMap.values());
            playerSource = 'historical_actas';
          }
          if (seasonStaff.length > 0) {
            seasonStaff.forEach((s: any) => {
              const sKey = generatePlayerDeduplicationKeyServer(s.name || '');
              if (sKey && !teamStaffMap.has(sKey)) teamStaffMap.set(sKey, s);
            });
          }
        } catch {}
      }

      const finalTechnicalStaff = Array.from(teamStaffMap.values()).filter((st: any) => {
        const stNameLower = (st.name || '').toLowerCase();
        const stRoleLower = (st.role || '').toLowerCase();
        return !(
          /arbitre|àrbitre|comit[eé]|delegat\s*de\s*camp|federaci[oó]|comité|arbitral/i.test(stNameLower) ||
          /arbitre|àrbitre|comit[eé]|delegat\s*de\s*camp|federaci[oó]|comité|arbitral/i.test(stRoleLower)
        );
      });

      // 6. Build assigned FCF league groups
      const validMatches = matchesToUse.filter((m: any) => m.CODGRUPO && m.CODGRUPO !== '0');
      const groupsToScan = validMatches.length > 0 ? validMatches : matchesToUse;
      const groupsMap = new Map<string, any>();

      for (const m of groupsToScan) {
        const grpKey = m.CODGRUPO && m.CODGRUPO !== '0' ? String(m.CODGRUPO) : '';
        if (!grpKey) continue;
        if (!groupsMap.has(grpKey)) {
          const compName = m.NOMBRE_COMPETICION || rawCat || rawName;
          const isFem = /femeni|femení|femenin/i.test(`${rawCat} ${rawName} ${compName}`);
          const compIdFromMatch = String(m.CODCOMPETICION || m.CODIGO_COMPETICION || m.COMPETICION_ID || m.CODCOMP || '');
          const dirMatch =
            ALL_FCF_COMPETITIONS_DIRECTORY.find((d: any) => String(d.grupId) === grpKey && d.seasonId === temporadaId) ||
            ALL_FCF_COMPETITIONS_DIRECTORY.find((d: any) => String(d.grupId) === grpKey);
          groupsMap.set(grpKey, {
            grupId: grpKey,
            competicioId: compIdFromMatch || (dirMatch ? String(dirMatch.competicioId || '') : grpKey),
            groupName: m.GRUPO || (dirMatch ? dirMatch.groupName : 'Grup Federatiu'),
            compName,
            isFemenino: isFem,
            seasonYear: targetSeasonYear,
            matchesCount: 0
          });
        }
        groupsMap.get(grpKey).matchesCount++;
      }

      if (groupsMap.size === 0 && (rawCat || isRipoll)) {
        const normCat = rawCat.toLowerCase();
        const isTeamFem = Boolean(/femeni|femení|femenin/i.test(`${rawCat} ${rawName}`));
        const mappedGrupId = getKnownRipollGroupId(teamCode, temporadaId);
        let dirMatch = mappedGrupId
          ? ALL_FCF_COMPETITIONS_DIRECTORY.find((d: any) => String(d.grupId) === mappedGrupId && d.seasonId === temporadaId)
          : undefined;

        if (!dirMatch && normCat) {
          const findDirForSeason = (requireSeasonMatch: boolean) => ALL_FCF_COMPETITIONS_DIRECTORY.find((d: any) => {
            if (requireSeasonMatch && d.seasonId && d.seasonId !== temporadaId) return false;
            const dFem = d.disciplinaId === '19308236-fem' || /femeni|femení|femenin/i.test(d.name || d.categoryName || '');
            if (isTeamFem !== dFem) return false;
            const dName = (d.name || d.categoryName || '').toLowerCase();
            if (normCat.includes('segona') && normCat.includes('infantil') && dName.includes('segona') && dName.includes('infantil')) return true;
            if (normCat.includes('preferent') && !normCat.includes('juvenil') && !normCat.includes('infantil') && dName.includes('preferent') && !dName.includes('juvenil') && !dName.includes('infantil')) return true;
            if (normCat.includes('primera') && normCat.includes('juvenil') && dName.includes('primera') && dName.includes('juvenil')) return true;
            if (normCat.includes('primera') && normCat.includes('cadet') && dName.includes('primera') && dName.includes('cadet')) return true;
            if (normCat.includes('segona') && normCat.includes('cadet') && dName.includes('segona') && dName.includes('cadet')) return true;
            if (normCat.includes('infantil') && dName.includes('infantil')) return true;
            if (normCat.includes('benjam') && dName.includes('benjam')) return true;
            if (normCat.includes('alevi') && dName.includes('alevi')) return true;
            if (normCat.includes('segona') && isTeamFem && dName.includes('segona')) return true;
            return false;
          });
          dirMatch = findDirForSeason(true);
        }

        if (dirMatch) {
          groupsMap.set(String(dirMatch.grupId), {
            grupId: String(dirMatch.grupId),
            competicioId: String(dirMatch.competicioId || dirMatch.grupId),
            groupName: dirMatch.groupName || 'Grup Federatiu',
            compName: dirMatch.name || rawCat,
            isFemenino: isTeamFem,
            seasonYear: targetSeasonYear,
            matchesCount: 0
          });
        }
      }

      const realGroupsList = Array.from(groupsMap.values());
      const catShort = normalizeCategoryName(rawCat, rawName);
      const canonicalCategory = toCanonicalTeamCategoryServer(catShort || rawCat || rawName);
      const compDiv = extractCompetitiveDivision(rawCat || officialTeamEntry?.division_nombre || '') || '1a Divisió';
      const isFem = Boolean(/femeni|femení|femenin|dona|chicas/i.test(`${rawCat} ${rawName}`));

      // 7. Normalize team matches
      let cleanMatches: any[] = matchesToUse.map((m: any) => {
        const parsedDt = parseFcfDateToIso(m.COMIENZO1 || m.FECHA || m.COMIENZO || '');
        let hScore = (m.GOLES_CASA !== undefined && m.GOLES_CASA !== null && m.GOLES_CASA !== '') ? String(m.GOLES_CASA) :
          ((m.GOLES_CASA1 !== undefined && m.GOLES_CASA1 !== null && m.GOLES_CASA1 !== '') ? String(m.GOLES_CASA1) :
          (m.homeScore !== undefined && m.homeScore !== null ? String(m.homeScore) : undefined));
        let aScore = (m.GOLES_FUERA !== undefined && m.GOLES_FUERA !== null && m.GOLES_FUERA !== '') ? String(m.GOLES_FUERA) :
          ((m.GOLES_FUERA1 !== undefined && m.GOLES_FUERA1 !== null && m.GOLES_FUERA1 !== '') ? String(m.GOLES_FUERA1) :
          (m.awayScore !== undefined && m.awayScore !== null ? String(m.awayScore) : undefined));

        if ((hScore === undefined || aScore === undefined) && (m.RESULTAT || m.RESULTADO || m.resultat || m.resultado)) {
          const resMatch = String(m.RESULTAT || m.RESULTADO || m.resultat || m.resultado).trim().match(/(\d+)\s*[-–—:]\s*(\d+)/);
          if (resMatch) {
            hScore = resMatch[1];
            aScore = resMatch[2];
          }
        }

        const isPostponed = String(m.ESTADO) === '3' || String(m.APLAZADO) === '1' || String(m.ESTADO_PARTIDO) === 'APLAZADO';
        const hasValidScore = !isPostponed && hScore !== undefined && aScore !== undefined && hScore !== '' && aScore !== '';
        const isClosed = !isPostponed && (String(m.CERRADA) === '1' || String(m.ESTADO) === '1' || hasValidScore || String(m.ACTA_CERRADA) === '1');
        const hTeamStr = m.NOMBRE_CASA || m.CASA || '';
        const aTeamStr = m.NOMBRE_FUERA || m.FUERA || '';
        const cCasa = String(m.CODEQUIPO_CASA || m.codEquipoCasa || '').trim();
        const cFuera = String(m.CODEQUIPO_FUERA || m.codEquipoFuera || '').trim();
        const hasTeamIds = Boolean((cCasa && cCasa !== '0') || (cFuera && cFuera !== '0'));
        const isMatchHome = hasTeamIds ? (cCasa === teamCode) : isSameTeamFuzzyWithLetter(hTeamStr, rawName, rawCat, teamLetter);
        const matchUrlPath = normalizeFcfMatchUrlPath(m.MATCH_URL || m.matchUrl) || (m.CODACTA ? fcfActaUrlMap.get(String(m.CODACTA)) || '' : '');
        const compNameStr = m.NOMBRE_COMPETICION || (m.CODGRUPO === '0' || m._isOfficialFriendly ? 'Amistoso Oficial FCF' : rawCat) || '';
        const compLowerStr = compNameStr.toLowerCase();
        const isFriendlyMatch = Boolean(m._isOfficialFriendly || String(m.CODGRUPO) === '0' || String(m.JORNADA) === '0' || compLowerStr.includes('amist'));
        const isCupMatch = !isFriendlyMatch && (compLowerStr.includes('copa') || compLowerStr.includes('trofeu'));

        return {
          codActa: m.CODACTA || '',
          matchUrl: matchUrlPath || undefined,
          jornada: m.JORNADA || '',
          date: parsedDt.date,
          time: parsedDt.time || '',
          homeTeam: hTeamStr,
          awayTeam: aTeamStr,
          homeScore: hasValidScore ? hScore : undefined,
          awayScore: hasValidScore ? aScore : undefined,
          homeShield: formatFcfShieldUrl(m.ESCUDO_CASA || m.ESCUDO_LOCAL || m.ESCUDO1 || m.homeShield || hTeamStr) || undefined,
          awayShield: formatFcfShieldUrl(m.ESCUDO_FUERA || m.ESCUDO_VISITANTE || m.ESCUDO2 || m.awayShield || aTeamStr) || undefined,
          venue: m.CAMPO || m.campo || '',
          referee: m.ARBITRO || undefined,
          competition: compNameStr,
          group: m.GRUPO || (isFriendlyMatch ? 'Amistós Oficial' : ''),
          codGrupo: m.CODGRUPO || '0',
          codCompeticion: String(
            m.CODCOMPETICION ||
            m.CODIGO_COMPETICION ||
            m.COMPETICION_ID ||
            (m.CODGRUPO && String(m.CODGRUPO) !== '0' ? groupsMap.get(String(m.CODGRUPO))?.competicioId : '') ||
            ''
          ),
          codEquipoCasa: cCasa || '',
          codEquipoFuera: cFuera || '',
          isFriendly: isFriendlyMatch,
          isCup: isCupMatch,
          isHome: isMatchHome,
          status: isPostponed ? 'POSTPONED' : ((isClosed && hasValidScore) ? 'FINISHED' : 'SCHEDULED'),
          teamCode,
          teamName: rawName,
          teamCategory: canonicalCategory,
          teamDivision: compDiv,
          teamLetter: teamLetter || undefined
        };
      }).filter((cm: any) => {
        const hLower = (cm.homeTeam || '').toLowerCase().trim();
        const aLower = (cm.awayTeam || '').toLowerCase().trim();
        return Boolean(hLower && aLower && hLower !== 'descans' && aLower !== 'descans' && hLower !== 'bye' && aLower !== 'bye' && cm.codEquipoCasa !== '-1' && cm.codEquipoFuera !== '-1');
      });

      const dedupedMatchesMap = new Map<string, any>();
      for (const cm of cleanMatches) {
        const hasRealActa = cm.codActa && String(cm.codActa) !== '0' && !String(cm.codActa).startsWith('m_');
        const key = cm.isFriendly
          ? (hasRealActa ? `friendly_acta_${cm.codActa}` : `friendly_${cm.date}_${cm.time}_${cm.homeTeam}_${cm.awayTeam}`)
          : `${cm.codGrupo || '0'}_${cm.jornada || '0'}_${cm.homeTeam}_${cm.awayTeam}`;
        if (!dedupedMatchesMap.has(key)) {
          dedupedMatchesMap.set(key, cm);
        } else {
          const existing = dedupedMatchesMap.get(key);
          if (cm.status === 'FINISHED' || (!existing.date && cm.date) || (cm.date && existing.date && cm.date > existing.date)) {
            dedupedMatchesMap.set(key, cm);
          }
        }
      }
      cleanMatches = Array.from(dedupedMatchesMap.values());

      // 8. Resolve official venue & address info
      const rawCampos = finalTData.campos || clubData.campos;
      const campoObj: any = Array.isArray(rawCampos) ? (rawCampos[0] || {}) : (rawCampos && typeof rawCampos === 'object' ? rawCampos : {});
      let campDetails: any = null;
      const campId = String(campoObj.codigo_campo || campoObj.CODCAMPO || campoObj.id_campo || campoObj.id || '').trim();
      if (campId && campId !== '0' && !reqSignal.aborted) {
        const cRes = await safeFetchFcf<any>(`https://www.fcf.cat/api/camps/${encodeURIComponent(campId)}`, null, 4500, reqSignal);
        const cRow = Array.isArray(cRes?.data) ? cRes.data[0] : (cRes?.data || null);
        if (cRow && typeof cRow === 'object') campDetails = cRow;
      }

      const firstHomeVenue = cleanMatches.find((m: any) => m.isHome && m.venue)?.venue || '';
      let venueName = String(campDetails?.nombre || campDetails?.NOMBRE || campoObj.campo_juego || campoObj.nombre || campoObj.NOMBRE || firstHomeVenue || '').trim();
      let streetAddress = String(campDetails?.direccion || campDetails?.DOMICILIO || campoObj.direccion || clubInfo.DOMICILIO || '').trim();
      let cityName = String(campDetails?.localidad || campDetails?.LOCALIDAD || campoObj.localidad || (clubInfo.LOCALIDAD && !/^\d+$/.test(String(clubInfo.LOCALIDAD)) ? clubInfo.LOCALIDAD : '') || '').trim();
      let postalCode = String(campDetails?.codigo_postal || campDetails?.CODIGO_POSTAL || campoObj.codigo_postal || clubInfo.CODIGO_POSTAL || '').trim();
      let province = String(campDetails?.provincia || campDetails?.PROVINCIA || campoObj.provincia || clubInfo.PROVINCIA || '').trim();
      let latNum: number | undefined = Number(campDetails?.latitud || campoObj.latitud) || undefined;
      let lngNum: number | undefined = Number(campDetails?.longitud || campoObj.longitud) || undefined;

      if (isRipoll) {
        venueName = venueName || "Pavelló Municipal de l'Avellaneda";
        streetAddress = streetAddress || "Ronda Mas d'en Bosch, s/n (Ctra. C-26, km 193,5)";
        cityName = cityName || 'Ripoll';
        postalCode = postalCode || '17500';
        province = province || 'Girona';
        if (!latNum || !lngNum) {
          latNum = 42.20665;
          lngNum = 2.20125;
        }
      }

      if ((!latNum || !lngNum) && (venueName || streetAddress || cityName) && !reqSignal.aborted) {
        try {
          const geoQ = [venueName, streetAddress, postalCode, cityName, province, 'Catalunya'].filter(Boolean).join(', ');
          const geocoded = await geocodeAddressOrQuery(geoQ);
          if (geocoded) {
            latNum = latNum ?? geocoded.latitude;
            lngNum = lngNum ?? geocoded.longitude;
            if (!venueName && geocoded.venue) venueName = geocoded.venue;
            if (!streetAddress && geocoded.streetAddress) streetAddress = geocoded.streetAddress;
            if (!cityName && geocoded.city) cityName = geocoded.city;
            if (!postalCode && geocoded.postalCode) postalCode = geocoded.postalCode;
            if (!province && geocoded.province) province = geocoded.province;
          }
        } catch {}
      }

      const coordinates = (latNum && lngNum && !isNaN(latNum) && !isNaN(lngNum)) ? `${latNum}, ${lngNum}` : '';
      const googleMapsUrl = coordinates
        ? `https://www.google.com/maps/search/?api=1&query=${latNum},${lngNum}`
        : (venueName || streetAddress || cityName
          ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([venueName, streetAddress, cityName].filter(Boolean).join(', '))}`
          : '');

      let teamKits: any[] = (Array.isArray(finalTData.kits) && finalTData.kits.length > 0)
        ? normalizeFcfKitsListServer(finalTData.kits)
        : (Array.isArray(clubData.kits) && clubData.kits.length > 0 ? normalizeFcfKitsListServer(clubData.kits) : []);
      if (teamKits.length === 0 && realGroupsList.length > 0 && !reqSignal.aborted) {
        try {
          const primaryGrupId = String(realGroupsList[0].grupId || '').trim();
          if (primaryGrupId) {
            const compKits = await safeFetchFcf<any[]>(`https://www.fcf.cat/api/competition/equipacions?grupId=${encodeURIComponent(primaryGrupId)}&temporadaId=${encodeURIComponent(temporadaId)}`, [], 4500, reqSignal);
            if (Array.isArray(compKits) && compKits.length > 0) {
              const matched = compKits.filter((k: any) =>
                String(k.CODEQUIPO || k.codequipo || k.teamId || '') === String(teamCode) ||
                (k.NOMBRE_EQUIPO && rawName && isSameTeamStrict(k.NOMBRE_EQUIPO, rawName))
              );
              if (matched.length > 0) teamKits = normalizeFcfKitsListServer(matched);
            }
          }
        } catch {}
      }
      if (teamKits.length === 0 && isRipoll) {
        teamKits = normalizeFcfKitsListServer(RIPOLL_OFFICIAL_KITS_FALLBACK);
      }

      const logoUrl = formatServerShieldUrl(
        officialTeamEntry?.logo || officialTeamEntry?.escudo || officialTeamEntry?.FICHERO || finalTData.info?.FICHERO || clubInfo.FICHERO || (isRipoll ? 'https://files.fcf.cat/escudos/clubes/escudos/00100_0000913908_ripoll_200.png' : ''),
        rawName
      );

      const hasAnyRealData = Boolean(
        officialTeamEntry ||
        rawName ||
        realGroupsList.length > 0 ||
        finalPlayers.length > 0 ||
        cleanMatches.length > 0
      );

      if (reqSignal.aborted || res.writableEnded) return;

      return res.json({
        found: hasAnyRealData,
        temporadaId,
        seasonYear: targetSeasonYear,
        clubInfo: {
          ...clubInfo,
          CODCLUB: clubInfo.CODCLUB || resolvedClubId || summaryClubId || '',
          CODIGO_CLUB_REAL: clubInfo.CODIGO_CLUB_REAL || clubInfo.CLAVE_ACCESO || ''
        },
        team: {
          codequipo: teamCode,
          clubId: String(clubInfo.CODCLUB || resolvedClubId || summaryClubId || ''),
          clubRealCode: String(clubInfo.CODIGO_CLUB_REAL || clubInfo.CLAVE_ACCESO || ''),
          nombre_equipo: rawName,
          categoria_nombre: rawCat,
          categoryShort: catShort,
          category: canonicalCategory,
          division: compDiv,
          division_nombre: compDiv,
          letra_equipo: teamLetter,
          isFemenino: isFem,
          seasonYear: targetSeasonYear,
          temporadaId,
          logoUrl,
          kits: teamKits,
          players: finalPlayers,
          technicalStaff: finalTechnicalStaff,
          playerSource,
          matches: cleanMatches,
          realGroups: realGroupsList,
          venueInfo: {
            venue: venueName,
            streetAddress,
            city: cityName,
            postalCode,
            province,
            latitude: latNum,
            longitude: lngNum,
            coordinates,
            googleMapsUrl
          }
        }
      });
    } catch (err: any) {
      if (reqAbortController.signal.aborted || res.writableEnded) return;
      console.error('Error in /api/fcf/team/:teamCode/discover:', err);
      return res.status(200).json({ found: false, error: err?.message || 'Error FCF' });
    }
  });

  // API endpoint: Resolve official FCF shield by club name or ID
  app.get('/api/fcf/shield', async (req, res) => {
    try {
      const name = (req.query.name as string || '').trim().toLowerCase();
      const clubId = (req.query.clubId as string || '').trim();
      if (!name && !clubId) return res.json({ shield: null });

      // 1. Direct match in OFFICIAL_FCF_SHIELDS_MAP
      if (name && OFFICIAL_FCF_SHIELDS_MAP[name]) {
        return res.json({ shield: OFFICIAL_FCF_SHIELDS_MAP[name] });
      }

      // 2. Fuzzy match in OFFICIAL_FCF_SHIELDS_MAP
      for (const [k, url] of Object.entries(OFFICIAL_FCF_SHIELDS_MAP)) {
        if (name && (name.includes(k) || k.includes(name))) {
          return res.json({ shield: url });
        }
      }

      return res.json({ shield: null });
    } catch (err: any) {
      return res.json({ shield: null });
    }
  });
}
