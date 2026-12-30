import type { Express } from 'express';
import { ALL_FCF_COMPETITIONS_DIRECTORY } from '../src/lib/fcfCompetitionsDirectory.ts';
import { FCF_CATALAN_CLUBS_DIRECTORY } from '../src/lib/fcfLookup.ts';
import {
  FCF_FETCH_HEADERS,
  extractPartidosMap,
} from './fcfCore.ts';
import { loadClubSnapshotFromDisk } from './fcfCacheStore.ts';
import { FCF_SEARCH_STOP_WORDS } from './fcfConstants.ts';
import {
  getSignificantTeamTokens,
  isSameTeamStrict,
  normalizeFcfKitsListServer,
} from './fcfTeamIdentity.ts';

export interface FcfSearchRoutesDeps {
  customCampsCache: Map<string, any>;
  customClubsCache: Map<string, any>;
  globalPlayersCache: Map<string, any>;
  formatFcfLogoUrl: (logo: string | undefined | null) => string | undefined;
  formatFcfShieldUrl: (urlOrName?: string) => string;
  geocodeAddressOrQuery: (query: string) => Promise<any>;
  resolveFcfTemporadaId: (seasonOrTid?: string) => { primaryTid: string; fallbackTids: string[]; seasonYear: string };
  safeFetchFcf: <T = any>(url: string, fallbackValue?: T, ...rest: any[]) => Promise<T>;
  safeParseJson: <T = any>(text: string | null | undefined, fallback?: T) => T;
}

export function registerFcfSearchRoutes(app: Express, deps: FcfSearchRoutesDeps) {
  const {
    customCampsCache,
    customClubsCache,
    globalPlayersCache,
    formatFcfLogoUrl,
    formatFcfShieldUrl,
    geocodeAddressOrQuery,
    resolveFcfTemporadaId,
    safeFetchFcf,
    safeParseJson,
  } = deps;

  app.get('/api/fcf/search', async (req, res) => {
    try {
      const q = (req.query.q as string || '').trim();
      if (!q) return res.json({ clubs: [], camps: [] });

      const cleanQ = q.toLowerCase();
      const clubsMap = new Map<string, { id: string; name: string; location: string; logo?: string; codclub?: string; claveAcceso?: string }>();
      const campsMap = new Map<string, { id: string; name: string; address: string }>();
      const playersMap = new Map<string, { id: string; name: string; club: string; team: string }>();

      // Search cached players
      for (const [pId, p] of globalPlayersCache.entries()) {
        if (p.name.toLowerCase().includes(cleanQ) || (p.team && p.team.toLowerCase().includes(cleanQ)) || (p.club && p.club.toLowerCase().includes(cleanQ))) {
          playersMap.set(pId, p);
        }
      }

      // Enhanced clean query by stripping category words, team letters and generic words
      const cleanClubName = q
        .replace(/\b(infantil|cadet|cadete|juvenil|alevi|alevin|benjami|benjamin|prebenjami|senior|sènior|femeni|femení|femenina|masculi|masculí|gr\s*\.?\s*\d+|grup\s*\d+|1a|2a|1ª|2ª|divisi[oó]n?|lliga|a|b|c|d|1|2|fs|cfs|cefs|ce|cf|club|fut\s*sal|futbol\s*sala|futsal|de|la|el|les|els|d'|del)\b/gi, ' ')
        .replace(/\s+/g, ' ')
        .trim();

      // Query FCF official search endpoints
      // Note: /clubs/search?q=...&temp=21 is the official working endpoint used by fcf.cat Next.js app
      const fetchPromises: Promise<any>[] = [
        fetch(`https://www.fcf.cat/api/search?q=${encodeURIComponent(q)}`, { headers: FCF_FETCH_HEADERS }),
        fetch(`https://www.fcf.cat/api/clubs/search?q=${encodeURIComponent(q)}&temp=21`, { headers: FCF_FETCH_HEADERS }),
        fetch(`https://www.fcf.cat/api/clubs/search?q=${encodeURIComponent(q)}&temp=24`, { headers: FCF_FETCH_HEADERS }),
        fetch(`https://www.fcf.cat/api/camps?term=${encodeURIComponent(q)}`, { headers: FCF_FETCH_HEADERS })
      ];

      if (cleanClubName && cleanClubName.length >= 3 && cleanClubName.toLowerCase() !== cleanQ) {
        fetchPromises.push(
          fetch(`https://www.fcf.cat/api/search?q=${encodeURIComponent(cleanClubName)}`, { headers: FCF_FETCH_HEADERS }),
          fetch(`https://www.fcf.cat/api/clubs/search?q=${encodeURIComponent(cleanClubName)}&temp=24`, { headers: FCF_FETCH_HEADERS })
        );
      }

      // Direct club ID lookup if user typed a numeric club code
      const isNumericCode = /^\d+$/.test(q);
      if (isNumericCode) {
        fetchPromises.push(
          fetch(`https://www.fcf.cat/api/clubs/${encodeURIComponent(q)}`, { headers: FCF_FETCH_HEADERS })
        );
      }

      const settled = await Promise.allSettled(fetchPromises);
      const searchRes = settled[0];
      const clubsSearchRes21 = settled[1];
      const clubsSearchRes24 = settled[2];
      const campsRes = settled[3];
      const searchResClean = settled[4];
      const clubsSearchResClean = settled[5];
      const directClubRes = isNumericCode ? settled[settled.length - 1] : null;

      // Direct numeric club response
      if (directClubRes && directClubRes.status === 'fulfilled' && directClubRes.value.ok) {
        try {
          const dText = await directClubRes.value.text();
          const dData = safeParseJson<any>(dText, {});
          const cInfo = dData?.data?.info || dData?.info || {};
          if (cInfo && (cInfo.NOMBRE || cInfo.nom)) {
            const cId = String(cInfo.CODCLUB || cInfo.CODIGO_CLUB_REAL || q);
            clubsMap.set(cId, {
              id: cId,
              name: cInfo.NOMBRE || cInfo.nom,
              location: cInfo.LOCALIDAD || cInfo.DOMICILIO || '',
              logo: cInfo.FICHERO ? (cInfo.FICHERO.startsWith('http') ? cInfo.FICHERO : `https://files.fcf.cat/escudos/clubes/escudos/${cInfo.FICHERO.replace(/^\/+/, '')}`) : '',
              codclub: String(cInfo.CODCLUB || q)
            });
          }
        } catch (e) {}
      }

      // Parse clubs/search (Next.js app endpoint)
      const clubSearchList = [clubsSearchRes21, clubsSearchRes24, clubsSearchResClean].filter(Boolean);
      for (const cRes of clubSearchList) {
        if (cRes && cRes.status === 'fulfilled' && cRes.value.ok) {
          try {
            const cText = await cRes.value.text();
            const cData = safeParseJson<any>(cText, {});
            const list = Array.isArray(cData?.data) ? cData.data : (Array.isArray(cData) ? cData : []);
            for (const item of list) {
              const codClub = item.codclub ? String(item.codclub) : '';
              const claveAcceso = item.clave_acceso ? String(item.clave_acceso) : '';
              const id = claveAcceso || codClub || String(item.codequipo || '');
              const name = (item.nombre_club || item.name || '').trim();
              const logo = item.fichero ? (item.fichero.startsWith('http') ? item.fichero : `https://files.fcf.cat/escudos/clubes/escudos/${item.fichero.replace(/^\/+/, '')}`) : '';
              if (id && name) {
                clubsMap.set(id, {
                  id,
                  name,
                  location: item.localidad || item.poblacion || item.delegacion || '',
                  logo,
                  codclub: codClub,
                  claveAcceso
                });
              }
            }
          } catch (e) {}
        }
      }

      const rawSearchList = [searchRes, searchResClean].filter(Boolean);
      for (const sRes of rawSearchList) {
        if (sRes && sRes.status === 'fulfilled' && sRes.value.ok) {
          try {
            const sText = await sRes.value.text();
            const sData = safeParseJson<any>(sText, {});
            if (Array.isArray(sData)) {
              for (const item of sData) {
                if (item.type === 'club' || item.clubId || item.CODEQUIPO) {
                  const id = String(item.id || item.clubId || item.CODEQUIPO);
                  if (!clubsMap.has(id)) {
                    clubsMap.set(id, { id, name: item.name || item.NOMBRE || item.label, location: item.location || item.LOCALIDAD || '' });
                  }
                } else if (item.type === 'camp' || item.campId || item.CODCAMPO) {
                  const id = String(item.id || item.campId || item.CODCAMPO);
                  campsMap.set(id, { id, name: item.name || item.NOMBRE || item.label, address: item.address || item.DOMICILIO || '' });
                } else if (item.type === 'jugador' || item.type === 'entrenador') {
                  const id = String(item.id || item.value || '');
                  playersMap.set(id, { 
                    id, 
                    name: item.name || item.label || item.NOMBRE || '', 
                    club: item.club || item.CLUB || '', 
                    team: item.equipo || item.EQUIPO || '' 
                  });
                }
              }
            } else if (sData && typeof sData === 'object') {
              if (Array.isArray(sData.clubs)) {
                for (const c of sData.clubs) {
                  const id = String(c.id || c.clubId || c.value);
                  const existing = clubsMap.get(id);
                  if (!existing) {
                    clubsMap.set(id, { id, name: c.name || c.label || c.NOMBRE, location: c.location || c.locality || c.LOCALIDAD || '' });
                  }
                }
              }
              if (Array.isArray(sData.camps)) {
                for (const c of sData.camps) {
                  const id = String(c.id || c.campId || c.value);
                  campsMap.set(id, { id, name: c.name || c.label || c.NOMBRE, address: c.address || c.DOMICILIO || '' });
                }
              }
              if (Array.isArray(sData.jugadores)) {
                for (const p of sData.jugadores) {
                  const id = String(p.id || p.value || '');
                  playersMap.set(id, { 
                    id, 
                    name: p.name || p.label || p.NOMBRE, 
                    club: p.club || p.CLUB || '', 
                    team: p.equipo || p.EQUIPO || '' 
                  });
                }
              }
            }
          } catch (e) {}
        }
      }

      if (campsRes.status === 'fulfilled' && campsRes.value.ok) {
        try {
          const cpText = await campsRes.value.text();
          const cpData = safeParseJson<any>(cpText, {});
          const list = Array.isArray(cpData) ? cpData : (cpData?.data || []);
          if (Array.isArray(list)) {
            for (const cp of list) {
              const id = String(cp.id || cp.value || cp.codcampo || '');
              const name = String(cp.name || cp.label || cp.nombre || cp.NOMBRE || '').trim();
              if (id && name) {
                campsMap.set(id, { id, name, address: cp.address || cp.direccion || cp.localidad || '' });
              }
            }
          }
        } catch (e) {}
      }

      // Merge match from local official Catalan clubs directory
      if (Array.isArray(FCF_CATALAN_CLUBS_DIRECTORY)) {
        for (const dirClub of FCF_CATALAN_CLUBS_DIRECTORY) {
          const cName = (dirClub.name || '').toLowerCase();
          const cCity = (dirClub.city || '').toLowerCase();
          const cVenue = (dirClub.venue || '').toLowerCase();
          const cCode = String(dirClub.fcfClubId || '');
          if (
            (cleanQ.length >= 2 && (cName.includes(cleanQ) || cleanQ.includes(cName))) ||
            (cleanClubName && cleanClubName.length >= 3 && (cName.includes(cleanClubName.toLowerCase()) || cleanClubName.toLowerCase().includes(cName))) ||
            (cleanQ.length >= 3 && cCity.includes(cleanQ)) ||
            (cCode && (cCode === cleanQ || cCode === q))
          ) {
            const clubKey = cCode || dirClub.name;
            if (!clubsMap.has(clubKey)) {
              clubsMap.set(clubKey, {
                id: cCode || clubKey,
                name: dirClub.name,
                location: dirClub.city || dirClub.delegation || '',
                codclub: cCode
              });
            }
          }
        }
      }

      // Geocoding fallback if no pavilion / camp was returned
      if (campsMap.size === 0) {
        try {
          const geocoded = await geocodeAddressOrQuery(`${q}, Catalunya`);
          if (geocoded) {
            const customId = `geo_${Date.now()}_${encodeURIComponent(q)}`;
            campsMap.set(customId, {
              id: customId,
              name: geocoded.venue || `Pavelló / Pista de ${q}`,
              address: [geocoded.streetAddress, geocoded.city].filter(Boolean).join(', ')
            });
            customCampsCache.set(customId, {
              id: customId,
              nombre: geocoded.venue || `Pavelló de ${q}`,
              direccion: geocoded.streetAddress || '',
              localidad: geocoded.city || q,
              codigo_postal: geocoded.postalCode || '',
              provincia: geocoded.province || '',
              latitud: String(geocoded.latitude),
              longitud: String(geocoded.longitude)
            });
          }
        } catch (e) {}
      }

      return res.json({
        clubs: Array.from(clubsMap.values()),
        camps: Array.from(campsMap.values()),
        players: Array.from(playersMap.values())
      });
    } catch (err: any) {
      console.error('Error in /api/fcf/search:', err);
      return res.status(500).json({ error: err.message, clubs: [], camps: [] });
    }
  });

  // Global in-memory cache for FCF competitions and all their groups
  interface CachedFcfCompGroup {
    id: string;
    name: string;
    categoryName: string;
    groupName: string;
    delegation: string;
    seasonYear: string;
    isCurrentSeason: boolean;
    temporadaId: string;
    grupId: string;
    competicioId: string;
    disciplinaId: string;
    teams: string[];
    url: string;
  }

  const fcfCompGroupsCache = new Map<string, { timestamp: number; items: CachedFcfCompGroup[] }>();
  const FCF_COMP_GROUPS_TTL = 30 * 60 * 1000; // 30 minutes cache

  // Helper to reliably infer delegation from name, group label, and known territorial structure
  function inferDelegation(compName: string, groupName: string, disciplinaId?: string): string {
    const upper = `${compName} ${groupName}`.toUpperCase();
    if (
      upper.includes('GIR') || 
      upper.includes('GIRONA') || 
      upper.includes('GIRONÈS') || 
      upper.includes('GIRONES') || 
      upper.includes('EMPORDA') || 
      upper.includes('EMPORDÀ') || 
      upper.includes('GARROTXA') || 
      upper.includes('RIPOLLES') || 
      upper.includes('RIPOLLÈS') || 
      upper.includes('PLA DE L\'ESTANY') || 
      upper.includes('SELVA') || 
      upper.includes('BCN-GIR') ||
      upper.includes('GIRONA-MARESME')
    ) {
      return 'Girona';
    }
    if (
      upper.includes('BCN') || 
      upper.includes('BARCELONA') || 
      upper.includes('MARESME') || 
      upper.includes('VALLES') || 
      upper.includes('VALLÈS') || 
      upper.includes('BAIX LLOBREGAT') ||
      upper.includes('BARCELONES')
    ) {
      return 'Barcelona';
    }
    if (
      upper.includes('LLE') || 
      upper.includes('LLEIDA') || 
      upper.includes('SEGRIA') || 
      upper.includes('PIRINEU') ||
      upper.includes('LERIDA')
    ) {
      return 'Lleida';
    }
    if (
      upper.includes('TGN') || 
      upper.includes('TARRAGONA') || 
      upper.includes('EBRE') || 
      upper.includes('REUS') ||
      upper.includes('PENEDES')
    ) {
      return 'Tarragona';
    }

    // Futbol Sala territorial group number mapping in FCF:
    // Grup 4, Grup 7, Grup 21, Grup 22, Grup 23, Grup 24 correspond to Girona delegations
    const matchGrupNum = groupName.match(/(?:Grup|Gr\.?)\s*(\d+)/i);
    if (matchGrupNum) {
      const num = parseInt(matchGrupNum[1]);
      if (num === 4 || num === 7 || (num >= 21 && num <= 24)) {
        return 'Girona';
      }
      if (num === 5 || num === 8 || (num >= 25 && num <= 27)) {
        return 'Tarragona';
      }
      if (num === 6 || num === 9 || (num >= 28 && num <= 30)) {
        return 'Lleida';
      }
      if ((num >= 1 && num <= 3) || (num >= 10 && num <= 20)) {
        return 'Barcelona';
      }
    }

    return 'Catalunya';
  }

  async function getOrFetchAllFcfGroups(seasonId: string, disciplinaId: string): Promise<CachedFcfCompGroup[]> {
    const isFem = disciplinaId === '19308236-fem' || disciplinaId === '24694879' || disciplinaId.toLowerCase().includes('fem');
    const targetFcfDisciplines = isFem ? ['24694879', '19308236'] : ['19308236', '24694879'];
    const normalizedSeasonId = seasonId === 'ALL' ? 'ALL' : resolveFcfTemporadaId(seasonId).primaryTid;
    const cacheKey = `${normalizedSeasonId}:${disciplinaId}`;
    // Force fresh fetch for specific past seasons to ensure teams/players are populated
    if (normalizedSeasonId !== '22') fcfCompGroupsCache.delete(cacheKey); 

    const cached = fcfCompGroupsCache.get(cacheKey);
    if (cached && (Date.now() - cached.timestamp < FCF_COMP_GROUPS_TTL) && cached.items.length > 0) {
      return cached.items;
    }

    const items: CachedFcfCompGroup[] = [];

    // 1. Add verified directory items
    for (const d of ALL_FCF_COMPETITIONS_DIRECTORY) {
      if (normalizedSeasonId === 'ALL' || d.seasonId === normalizedSeasonId) {
        const isDirFem = d.disciplinaId === '19308236-fem' || d.disciplinaId === '24694879' || /femeni|femení|femenina|femenin|dona/i.test(d.name || d.categoryName || '');
        // If female discipline is specifically requested, only include female directory items
        if (isFem && !isDirFem) continue;

        items.push({
          id: d.id,
          name: d.name,
          categoryName: d.categoryName,
          groupName: d.groupName,
          delegation: d.delegation,
          seasonYear: resolveFcfTemporadaId(d.seasonId).seasonYear,
          isCurrentSeason: d.seasonId === '22',
          temporadaId: d.seasonId,
          grupId: d.grupId,
          competicioId: d.competicioId || '',
          disciplinaId: isDirFem ? '24694879' : (d.disciplinaId || '19308236'),
          teams: d.teams || [],
          url: d.url
        });
      }
    }

    try {
      // 2. Fetch all competitions from official FCF live API using the real FCF IDs (24694879 for female, 19308236 for male/mixed)
      const targetSeason = normalizedSeasonId === 'ALL' ? '22' : normalizedSeasonId;
      for (const targetFcfDiscipline of targetFcfDisciplines) {
        try {
          const compsRes = await fetch(`https://www.fcf.cat/api/competition/competicions?disciplinaId=${encodeURIComponent(targetFcfDiscipline)}&temporadaId=${encodeURIComponent(targetSeason)}`, {
            headers: FCF_FETCH_HEADERS
          });

          if (compsRes.ok) {
            const allComps = await compsRes.json();
            if (Array.isArray(allComps)) {
              // Fetch groups for each competition in parallel (chunked by 10)
              const chunkSize = 10;
              for (let i = 0; i < allComps.length; i += chunkSize) {
                const chunk = allComps.slice(i, i + chunkSize);
                await Promise.allSettled(chunk.map(async (comp) => {
                  const compId = String(comp.value || comp.id);
                  const compName = (comp.label || comp.name || '').trim();
                  if (!compId || !compName) return;

                  const isCompFem = targetFcfDiscipline === '24694879' || /femeni|femení|femenin|dona|noies|femenina/i.test(compName);
                  if (isFem && !isCompFem) return;

                  try {
                    const gRes = await fetch(`https://www.fcf.cat/api/competition/grupos?competicioId=${encodeURIComponent(compId)}&temporadaId=${encodeURIComponent(targetSeason)}`, {
                      headers: FCF_FETCH_HEADERS
                    });
                    if (gRes.ok) {
                      const groups = await gRes.json();
                      if (Array.isArray(groups)) {
                        for (const g of groups) {
                          const grupId = String(g.value || g.id);
                          let groupName = (g.label || g.name || 'Grup Únic').trim();
                          if (!grupId) continue;

                          const delegation = inferDelegation(compName, groupName, targetFcfDiscipline);

                          if (delegation === 'Girona' && !groupName.toUpperCase().includes('GIR')) {
                            groupName = `GIR ${groupName}`;
                          }

                          const uniqueId = `fcf_${targetSeason}_${compId}_${grupId}`;
                          if (!items.some(it => it.grupId === grupId && it.competicioId === compId)) {
                            items.push({
                              id: uniqueId,
                              name: compName,
                              categoryName: compName,
                              groupName: groupName,
                              delegation,
                              seasonYear: resolveFcfTemporadaId(targetSeason).seasonYear,
                              isCurrentSeason: targetSeason === '22',
                              temporadaId: targetSeason,
                              grupId,
                              competicioId: compId,
                              disciplinaId: isCompFem ? '24694879' : '19308236',
                              teams: [],
                              url: `https://www.fcf.cat/ca/competicio?temporadaId=${targetSeason}&disciplinaId=${targetFcfDiscipline}&competicioId=${compId}&grupId=${grupId}`
                            });
                          }
                        }
                      }
                    }
                  } catch (err) {}
                }));
              }
            }
          }
        } catch (e) {}
      }
    } catch (err) {
      console.error('Error in getOrFetchAllFcfGroups:', err);
    }

    if (items.length > 0) {
      fcfCompGroupsCache.set(cacheKey, { timestamp: Date.now(), items });
    }

    return items;
  }


  function isTokenMatchingItem(token: string, searchableText: string, item: CachedFcfCompGroup): boolean {
    if (searchableText.includes(token)) return true;

    // Girona synonyms
    if (token === 'gir' || token === 'girona' || token === 'girones' || token === 'gironins' || token === 'gironina') {
      if (item.delegation.toLowerCase().includes('girona') || item.delegation.toLowerCase().includes('gir')) return true;
      if (item.groupName.toLowerCase().includes('gir') || item.groupName.toLowerCase().includes('girona')) return true;
      if (item.name.toLowerCase().includes('gir') || item.name.toLowerCase().includes('girona')) return true;
      const matchGrupNum = item.groupName.match(/(?:grup|gr\.?)\s*(\d+)/i);
      if (matchGrupNum) {
        const num = parseInt(matchGrupNum[1]);
        if (num === 4 || num === 7 || (num >= 21 && num <= 24)) return true;
      }
    }

    // Barcelona synonyms
    if (token === 'bcn' || token === 'barcelona') {
      if (item.delegation.toLowerCase().includes('barcelona') || item.delegation.toLowerCase().includes('bcn')) return true;
    }

    // Lleida synonyms
    if (token === 'lle' || token === 'lleida' || token === 'lerida') {
      if (item.delegation.toLowerCase().includes('lleida') || item.delegation.toLowerCase().includes('lle')) return true;
    }

    // Tarragona synonyms
    if (token === 'tgn' || token === 'tarragona') {
      if (item.delegation.toLowerCase().includes('tarragona') || item.delegation.toLowerCase().includes('tgn')) return true;
    }

    // Category synonyms
    if (token === 'infantil' || token === 'infantils' || token === 'inf') {
      if (item.categoryName.toLowerCase().includes('infantil') || item.name.toLowerCase().includes('infantil')) return true;
    }
    if (token === 'cadet' || token === 'cadete' || token === 'cadets' || token === 'cadetes' || token === 'cad') {
      if (item.categoryName.toLowerCase().includes('cadet') || item.name.toLowerCase().includes('cadet')) return true;
    }
    if (token === 'alevi' || token === 'alevin' || token === 'aleví' || token === 'alevins' || token === 'alevíns' || token === 'alevínes') {
      if (item.categoryName.toLowerCase().includes('alevi') || item.name.toLowerCase().includes('alevi')) return true;
    }
    if (token === 'benjami' || token === 'benjamin' || token === 'benjamí' || token === 'benjamins' || token === 'benjamines') {
      if (item.categoryName.toLowerCase().includes('benjami') || item.name.toLowerCase().includes('benjami')) return true;
    }
    if (token === 'prebenjami' || token === 'prebenjamin' || token === 'prebenjamí') {
      if (item.categoryName.toLowerCase().includes('prebenjami') || item.name.toLowerCase().includes('prebenjami')) return true;
    }
    if (token === 'juvenil' || token === 'juvenils' || token === 'juveniles' || token === 'juv') {
      if (item.categoryName.toLowerCase().includes('juvenil') || item.name.toLowerCase().includes('juvenil')) return true;
    }
    if (token === 'preferent' || token === 'preferente' || token === 'pref') {
      if (item.categoryName.toLowerCase().includes('preferent') || item.name.toLowerCase().includes('preferent')) return true;
    }
    if (token === 'primera' || token === '1a' || token === '1ª' || token === '1') {
      if (searchableText.includes('primera') || searchableText.includes('1a') || searchableText.includes('1ª') || item.groupName.includes('4 A') || item.groupName.includes('Gr. 4')) return true;
    }
    if (token === 'segona' || token === 'segunda' || token === '2a' || token === '2ª' || token === '2') {
      if (searchableText.includes('segona') || searchableText.includes('segunda') || searchableText.includes('2a') || searchableText.includes('2ª') || item.groupName.includes('Gr. 7')) return true;
    }

    return false;
  }

  // API endpoint: Search FCF Competitions & Groups by team name, category, or comarca
  app.get('/api/fcf/search-competition', async (req, res) => {
    try {
      const rawQ = (req.query.q as string || '').trim().toLowerCase();
      const rawSeasonParam = (req.query.temporadaId as string || req.query.season as string || '22').trim();
      const filterSeason = rawSeasonParam === 'ALL' ? 'ALL' : resolveFcfTemporadaId(rawSeasonParam).primaryTid;
      const filterDisciplina = (req.query.disciplinaId as string || '19308236').trim();
      const filterCategory = (req.query.category as string || 'ALL').trim().toUpperCase();
      const filterDelegation = (req.query.delegation as string || 'ALL').trim().toUpperCase();

      // Fetch or get from cache all groups for this season & discipline
      const allGroups = await getOrFetchAllFcfGroups(filterSeason, filterDisciplina);

      // Normalize and tokenize search query, stripping noise words
      const rawTokens = rawQ
        .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]/g, ' ')
        .split(/\s+/)
        .filter(t => t.length > 0);

      // Keep significant tokens (if all were filtered by stopwords, keep the raw tokens)
      const significantTokens = rawTokens.filter(t => !FCF_SEARCH_STOP_WORDS.has(t));
      const activeTokens = significantTokens.length > 0 ? significantTokens : rawTokens;

      let filtered = allGroups.filter(item => {
        // 1. Delegation filter
        if (filterDelegation !== 'ALL') {
          const itemDel = item.delegation.toUpperCase();
          if (filterDelegation === 'GIRONA') {
            const isGirona = itemDel.includes('GIR') || 
                             item.groupName.toUpperCase().includes('GIR') || 
                             item.name.toUpperCase().includes('GIR') || 
                             item.groupName.includes('Gr. 4') || 
                             item.groupName.includes('Gr. 7') || 
                             item.groupName.includes('Gr 21') || 
                             item.groupName.includes('Gr 22') ||
                             item.delegation === 'Catalunya';
            if (!isGirona) return false;
          } else if (filterDelegation === 'BARCELONA') {
            if (!itemDel.includes('BCN') && !item.groupName.toUpperCase().includes('BCN') && item.delegation !== 'Catalunya') return false;
          } else if (filterDelegation === 'LLEIDA') {
            if (!itemDel.includes('LLE') && !item.groupName.toUpperCase().includes('LLE') && item.delegation !== 'Catalunya') return false;
          } else if (filterDelegation === 'TARRAGONA') {
            if (!itemDel.includes('TGN') && !item.groupName.toUpperCase().includes('TGN') && item.delegation !== 'Catalunya') return false;
          }
        }

        // 2. Category filter
        if (filterCategory !== 'ALL') {
          const itemCat = `${item.categoryName} ${item.name}`.toUpperCase();
          if (filterCategory === 'INFANTIL' && !itemCat.includes('INFANTIL')) return false;
          if (filterCategory === 'CADETE' && !itemCat.includes('CADET')) return false;
          if (filterCategory === 'JUVENIL' && !itemCat.includes('JUVENIL')) return false;
          if (filterCategory === 'ALEVIN' && !itemCat.includes('ALEVI')) return false;
          if (filterCategory === 'BENJAMIN' && !itemCat.includes('BENJAMI')) return false;
          if (filterCategory === 'PREBENJAMIN' && !itemCat.includes('PREBENJAMI')) return false;
          if (filterCategory === 'SENIOR' && (itemCat.includes('CADET') || itemCat.includes('JUVENIL') || itemCat.includes('INFANTIL') || itemCat.includes('ALEVI') || itemCat.includes('BENJAMI'))) return false;
        }

        // 3. Search query multi-token matching
        if (activeTokens.length === 0) return true;

        const searchableText = `${item.name} ${item.groupName} ${item.categoryName} ${item.delegation} ${(item.teams || []).join(' ')}`
          .toLowerCase()
          .normalize("NFD").replace(/[\u0300-\u036f]/g, "");

        // All active tokens must match
        return activeTokens.every(token => isTokenMatchingItem(token, searchableText, item));
      });

      // Sort results: prioritize current season and exact category/group matches
      filtered.sort((a, b) => {
        // Prioritize Girona if query had 'gir' or 'girona'
        if (rawQ.includes('gir')) {
          const aIsGir = a.delegation === 'Girona' || a.groupName.includes('GIR');
          const bIsGir = b.delegation === 'Girona' || b.groupName.includes('GIR');
          if (aIsGir && !bIsGir) return -1;
          if (!aIsGir && bIsGir) return 1;
        }
        // Prioritize Infantil if query had 'infantil'
        if (rawQ.includes('infant')) {
          const aIsInf = a.categoryName.toLowerCase().includes('infantil') || a.name.toLowerCase().includes('infantil');
          const bIsInf = b.categoryName.toLowerCase().includes('infantil') || b.name.toLowerCase().includes('infantil');
          if (aIsInf && !bIsInf) return -1;
          if (!aIsInf && bIsInf) return 1;
        }
        return a.name.localeCompare(b.name);
      });

      return res.json({
        success: true,
        query: rawQ,
        total: filtered.length,
        results: filtered
      });
    } catch (err: any) {
      console.error('Error in /api/fcf/search-competition:', err);
      return res.status(500).json({ error: err.message, results: [] });
    }
  });


  // API endpoint: Get all competitions and leagues for user's club across all seasons (current + historical)
  app.get('/api/fcf/my-club-competitions', async (req, res) => {
    try {
      const rawClubQuery = (req.query.clubQuery as string || '').trim();
      const rawTeamNames = (req.query.teamNames as string || '').trim();
      const reqDisciplineId = (req.query.disciplinaId as string) || '19308236';
      const isFemeninoRequested = reqDisciplineId === '19308236-fem' || reqDisciplineId === '24694879' || reqDisciplineId.toLowerCase().includes('fem');
      const reqSeasonId = (req.query.temporadaId as string || '').trim();
      const reqSeasonNormalized = (reqSeasonId && reqSeasonId !== 'ALL') ? resolveFcfTemporadaId(reqSeasonId).primaryTid : reqSeasonId;

      let teamNameList: string[] = [];
      if (rawTeamNames) {
        try {
          const parsed = JSON.parse(rawTeamNames);
          if (Array.isArray(parsed)) teamNameList = parsed;
        } catch (e) {
          teamNameList = rawTeamNames.split(',').map(s => s.trim()).filter(Boolean);
        }
      }
      if (rawClubQuery && !teamNameList.includes(rawClubQuery)) {
        teamNameList.unshift(rawClubQuery);
      }

      if (teamNameList.length === 0) {
        teamNameList = ['EFS Ripoll', 'Ripoll']; // Fallback
      }

      const clubNameTokens = teamNameList
        .flatMap(name => getSignificantTeamTokens(name))
        .filter(t => t.length > 2);

      const matchesClub = (candidateTeamName: string): boolean => {
        if (!candidateTeamName) return false;
        for (const myName of teamNameList) {
          if (isSameTeamStrict(candidateTeamName, myName)) return true;
        }
        const candidateTokens = getSignificantTeamTokens(candidateTeamName);
        if (candidateTokens.length > 0 && clubNameTokens.length > 0) {
          const common = candidateTokens.filter(t => clubNameTokens.includes(t));
          if (common.length >= 1 && common.some(tok => tok.length > 3)) {
            return true;
          }
        }
        return false;
      };

      // Determine delegation from club name / city
      const allQueryText = `${rawClubQuery} ${teamNameList.join(' ')}`.toLowerCase();
      let detectedDelegation = 'Girona';
      if (/barcelona|bcn|hospitalet|santa coloma|badalona|cornell|esplugues|gav|castelldefels|el prat/i.test(allQueryText)) {
        detectedDelegation = 'Barcelona';
      } else if (/valles|vallès|sabadell|terrassa|rubi|rubí|castellar|sant cugat|montcada|ripollet/i.test(allQueryText)) {
        detectedDelegation = 'Vallès Occidental';
      } else if (/maresme|matar|premia|premià|masnou|malgrat|pineda|calella/i.test(allQueryText)) {
        detectedDelegation = 'Maresme';
      } else if (/tarragona|reus|salou|cambrils|valls|vendrell|tortosa|amposta/i.test(allQueryText)) {
        detectedDelegation = 'Tarragona';
      } else if (/lleida|balaguer/i.test(allQueryText)) {
        detectedDelegation = 'Lleida';
      } else if (/manresa|vic|bages|osona/i.test(allQueryText)) {
        detectedDelegation = 'Catalunya Central';
      } else if (/ripoll|girona|porqueres|banyoles|olot|figueres|blanes|lloret|vidreres|vilafant|palafolls/i.test(allQueryText)) {
        detectedDelegation = 'Girona';
      }

      const seasonsToSearch = (reqSeasonNormalized && reqSeasonNormalized !== 'ALL')
        ? [reqSeasonNormalized]
        : ['22', '21', '20'];
      const myClubCompsMap = new Map<string, any>();

      // 1. Fetch live club details from FCF API using master clubId as primary key
      let targetClubId = (req.query.clubId as string || '').trim();
      const primaryQuery = teamNameList[0] || 'Ripoll';
      const searchedClubIds = new Set<string>();

      const escapeReg = (str: string) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

      if (targetClubId) {
        searchedClubIds.add(targetClubId);
      } else {
        const pLower = primaryQuery.toLowerCase().trim();
        if (pLower.includes('ripollet')) {
          searchedClubIds.add('9842'); // Master FCF Club ID for FS Ripollet
        } else if (/\bripoll\b/i.test(pLower)) {
          searchedClubIds.add('15788'); // Master FCF Club ID for Escola Futbol Sala Ripoll
        } else {
          const primaryRegex = new RegExp(`\\b${escapeReg(primaryQuery.toLowerCase())}\\b`, 'i');
          const foundClubDir = FCF_CATALAN_CLUBS_DIRECTORY.find(c =>
            c.fcfClubId && (
              matchesClub(c.name) ||
              matchesClub(c.city) ||
              primaryRegex.test(c.name.toLowerCase())
            )
          );
          if (foundClubDir && foundClubDir.fcfClubId) {
            searchedClubIds.add(foundClubDir.fcfClubId);
          }
        }
      }

      try {
        for (const cId of Array.from(searchedClubIds)) {
          for (const queryTid of seasonsToSearch) {
            try {
              const querySeasonYear = resolveFcfTemporadaId(queryTid).seasonYear;
              const seasonCacheKey = `${cId}_${queryTid}_${querySeasonYear}`;
              let clubData = customClubsCache.get(seasonCacheKey);
              if (!clubData) {
                const diskClub = loadClubSnapshotFromDisk(seasonCacheKey);
                if (diskClub?.payload) {
                  clubData = diskClub.payload;
                  customClubsCache.set(seasonCacheKey, clubData);
                }
              }
              if (!clubData || !Array.isArray(clubData.teams) || clubData.teams.length === 0 || !clubData.teams[0]?.realGroups) {
                const clubJson = await safeFetchFcf<any>(`https://www.fcf.cat/api/clubs/${encodeURIComponent(cId)}?temporadaId=${encodeURIComponent(queryTid)}`, {});
                clubData = clubJson.data || clubJson || {};

                // Enrich teams with their real match groups (and current-season players only when queryTid === '22')
                if (Array.isArray(clubData.teams) && clubData.teams.length > 0) {
                  const enriched = await Promise.all(clubData.teams.map(async (t: any) => {
                    if (!t.codequipo) return t;
                    try {
                      const tRes = await safeFetchFcf<any>(`https://www.fcf.cat/api/clubs/${encodeURIComponent(cId)}/team/${encodeURIComponent(t.codequipo)}?temporadaId=${encodeURIComponent(queryTid)}`, {});
                      const tData = tRes.data || {};

                      const rawPlayers = (queryTid === '22' && Array.isArray(tData.players)) ? tData.players : [];
                      const cleanPlayers = rawPlayers.map((p: any) => ({
                        name: p.NOMBRE || p.nombre || '',
                        dorsal: p.DORSAL || p.dorsal || '',
                        position: p.POSICION || p.posicion || ''
                      })).filter((p: any) => p.name);

                      const rawMatches = Array.isArray(tData.matches) ? tData.matches : [];
                      const seasonFilteredMatches = rawMatches.filter((m: any) => {
                        const dStr = m.COMIENZO1 || m.FECHA || m.COMIENZO;
                        if (!dStr) return queryTid === '22';
                        const dm = String(dStr).match(/^(\d{4})-(\d{2})/);
                        if (!dm) return queryTid === '22';
                        const yr = parseInt(dm[1], 10);
                        const mo = parseInt(dm[2], 10);
                        const sYr = mo >= 7 ? yr : yr - 1;
                        return `${sYr}-${sYr + 1}` === querySeasonYear;
                      });
                      const groupsMap = new Map<string, any>();
                      for (const m of seasonFilteredMatches) {
                        if (!m.CODGRUPO || m.CODGRUPO === '0') continue;
                        const grpKey = String(m.CODGRUPO);
                        if (!groupsMap.has(grpKey)) {
                          const compName = m.NOMBRE_COMPETICION || t.categoria_nombre || '';
                          const isFem = /femeni|femení|femenin/i.test(`${t.categoria_nombre} ${t.nombre_equipo} ${compName}`);
                          const compIdFromMatch = String(m.CODCOMPETICION || m.CODIGO_COMPETICION || m.COMPETICION_ID || m.CODCOMP || '');
                          const dirMatch = ALL_FCF_COMPETITIONS_DIRECTORY.find((d: any) => String(d.grupId) === grpKey && d.seasonId === queryTid);
                          const finalCompId = compIdFromMatch || (dirMatch ? String(dirMatch.competicioId || '') : '');
                          groupsMap.set(grpKey, {
                            grupId: grpKey,
                            competicioId: finalCompId,
                            groupName: m.GRUPO || 'Grup Únic',
                            compName: compName,
                            isFemenino: isFem,
                            matchesDates: []
                          });
                        }
                        if (m.COMIENZO1) {
                          groupsMap.get(grpKey).matchesDates.push(m.COMIENZO1);
                        }
                      }
                      const realGroups = Array.from(groupsMap.values()).map((g: any) => {
                        let sYear = querySeasonYear;
                        if (g.matchesDates.length > 0) {
                          const parsedDates = g.matchesDates.map((d: string) => {
                            const match = d.match(/^(\d{4})-(\d{2})/);
                            if (!match) return null;
                            const yr = parseInt(match[1], 10);
                            const mo = parseInt(match[2], 10);
                            const startYr = mo >= 7 ? yr : yr - 1;
                            return `${startYr}-${startYr + 1}`;
                          }).filter(Boolean);
                          if (parsedDates.length > 0) {
                            const counts: Record<string, number> = {};
                            for (const s of parsedDates) counts[s] = (counts[s] || 0) + 1;
                            sYear = Object.keys(counts).reduce((a, b) => counts[a] > counts[b] ? a : b);
                          }
                        }
                        delete g.matchesDates;
                        return { ...g, seasonYear: sYear };
                      });
                      return { ...t, seasonYear: querySeasonYear, players: cleanPlayers, realGroups };
                    } catch {
                      return { ...t, seasonYear: querySeasonYear };
                    }
                  }));
                  clubData.teams = enriched;
                  clubData.seasonYear = querySeasonYear;
                  clubData.temporadaId = queryTid;
                  if (enriched.some((et: any) => (et.players?.length || 0) > 0 || (et.realGroups?.length || 0) > 0)) {
                    customClubsCache.set(seasonCacheKey, clubData);
                  }
                }
              }
              let clubTeams = Array.isArray(clubData.teams) ? clubData.teams : [];

              if (Array.isArray(clubTeams) && clubTeams.length > 0) {
                const officialClubName = (clubData.info?.NOMBRE_CLUB || clubData.info?.NOMBRE_CORTO || clubData.info?.NOMBRE || 'ESCOLA FUTBOL SALA RIPOLL, CLUB').trim();

                for (const ct of clubTeams) {
                  const compName = (ct.competicio_nombre || ct.nombre_competicio || ct.categoria_nombre || ct.categoria || '').trim();
                  const teamName = (ct.nombre_equipo || ct.nombre || ct.name || '').trim();
                  const teamLetter = (ct.letra_equipo || ct.letra || 'A').trim().toUpperCase();
                  const rawTeamLabel = teamName ? `${teamName}${teamLetter ? ` ${teamLetter}` : ''}` : '';

                  // Official FCF name is primary; raw/alternative name is stored as alias
                  const officialTeamName = officialClubName ? `${officialClubName}${teamLetter ? ` ${teamLetter}` : ''}` : rawTeamLabel;
                  const teamAlias = (rawTeamLabel && rawTeamLabel.toLowerCase() !== officialTeamName.toLowerCase()) 
                    ? rawTeamLabel 
                    : (teamName && teamName.toLowerCase() !== officialClubName.toLowerCase() ? teamName : undefined);

                  // Accurately extract category based on official category name, team name and competition
                  const combinedText = `${ct.categoria_nombre || ''} ${teamName} ${compName}`.toLowerCase();
                  let catShort = 'Sènior';
                  if (combinedText.includes('prebenjam')) catShort = 'Prebenjamí';
                  else if (combinedText.includes('benjam')) catShort = 'Benjamí';
                  else if (combinedText.includes('alevi') || combinedText.includes('aleví')) catShort = 'Aleví';
                  else if (combinedText.includes('infantil') && (combinedText.includes('femen') || combinedText.includes('noies') || combinedText.includes('dona'))) catShort = 'Infantil Fem';
                  else if (combinedText.includes('infantil')) catShort = 'Infantil';
                  else if (combinedText.includes('cadet') && (combinedText.includes('femen') || combinedText.includes('noies') || combinedText.includes('dona'))) catShort = 'Cadet Fem';
                  else if (combinedText.includes('cadet')) catShort = 'Cadet';
                  else if (combinedText.includes('juvenil') && (combinedText.includes('femen') || combinedText.includes('noies') || combinedText.includes('dona'))) catShort = 'Juvenil Fem';
                  else if (combinedText.includes('juvenil')) catShort = 'Juvenil';
                  else if (combinedText.includes('femen') || combinedText.includes('noies') || combinedText.includes('dona')) catShort = 'Sènior Fem';
                  else if (combinedText.includes('veteran')) catShort = 'Veterans';
                  else if (combinedText.includes('preferent') || combinedText.includes('primera divisió catalana') || combinedText.includes('segona divisió catalana') || combinedText.includes('sènior') || combinedText.includes('senior')) catShort = 'Sènior';

                  const displayTag = `${catShort} ${teamLetter}`;

                  // 1. If official team has realGroups extracted from verified calendar matches, USE THEM FIRST!
                  if (Array.isArray(ct.realGroups) && ct.realGroups.length > 0) {
                    for (const rg of ct.realGroups) {
                      const grpId = String(rg.grupId);
                      const grpName = rg.groupName || 'Grup Únic';
                      const compTitle = rg.compName || compName;
                      const isCompFem = Boolean(rg.isFemenino || /femeni|femení|femenin|dona/i.test(`${compTitle} ${grpName} ${officialTeamName} ${rawTeamLabel} ${catShort}`));

                      if (isFemeninoRequested && !isCompFem) continue;
                      if (!isFemeninoRequested && isCompFem) continue;

                      const sYear = rg.seasonYear || querySeasonYear;
                      if (reqSeasonNormalized && reqSeasonNormalized !== 'ALL' && sYear !== querySeasonYear) continue;
                      const tempId = resolveFcfTemporadaId(sYear).primaryTid;
                      const mapKey = `${tempId}_${grpId}`;

                      const existing = myClubCompsMap.get(mapKey);
                      const mergedAlias = existing?.alias || teamAlias;

                      const realCompId = String(rg.competicioId || grpId);
                      myClubCompsMap.set(mapKey, {
                        id: mapKey,
                        value: realCompId,
                        label: `${displayTag}: ${compTitle} - ${grpName} (${sYear})`,
                        competicioId: realCompId,
                        grupId: grpId,
                        temporadaId: tempId,
                        seasonId: tempId,
                        seasonYear: sYear,
                        disciplinaId: isCompFem ? '19308236-fem' : '19308236',
                        isFemenino: isCompFem,
                        seasonLabel: sYear,
                        categoryName: compTitle,
                        compName: compTitle,
                        groupName: grpName,
                        teamName: officialTeamName || rawTeamLabel,
                        rawTeamName: rawTeamLabel,
                        alias: mergedAlias,
                        officialClubName: officialClubName,
                        teamLetter: teamLetter,
                        category: displayTag,
                        isOfficialClubTeam: true
                      });
                    }
                    continue;
                  }

                  // 2. Fallback matching entry from directory for matching season
                  let matchedDir = ALL_FCF_COMPETITIONS_DIRECTORY.find(d => {
                    if (d.seasonId && d.seasonId !== queryTid) return false;
                    const normDirCat = (d.categoryName || '').toLowerCase();
                    const normComp = compName.toLowerCase();
                    if (normComp.includes('preferent catalana') && normDirCat.includes('preferent catalana')) return d.delegation === detectedDelegation || d.delegation === 'Catalunya';
                    if (normComp.includes('primera') && normComp.includes('juvenil') && normDirCat.includes('juvenil') && normDirCat.includes('primera')) return d.delegation === detectedDelegation || d.delegation === 'Catalunya';
                    if (normComp.includes('primera') && normComp.includes('cadet') && normDirCat.includes('cadet') && normDirCat.includes('primera')) return d.delegation === detectedDelegation || d.delegation === 'Catalunya';
                    if (normComp.includes('segona') && normComp.includes('cadet') && normDirCat.includes('cadet') && normDirCat.includes('segona')) return d.delegation === detectedDelegation || d.delegation === 'Catalunya';
                    if (normComp.includes('infantil') && !normComp.includes('femeni') && normDirCat.includes('infantil') && (d.delegation === detectedDelegation || d.delegation === 'Catalunya')) return true;
                    if (normComp.includes('benjami') && normDirCat.includes('benjami') && (d.delegation === detectedDelegation || d.delegation === 'Catalunya')) return true;
                    if (normComp.includes('alevi') && normDirCat.includes('alevi') && (d.delegation === detectedDelegation || d.delegation === 'Catalunya')) return true;
                    if (normComp.includes('femeni') && (normDirCat.includes('femeni') || d.disciplinaId === '19308236-fem')) return true;
                    return false;
                  });

                  const compId = String(ct.competicio_id || ct.competicioId || matchedDir?.competicioId || '');
                  const grpId = String(ct.grup_id || ct.grupId || matchedDir?.grupId || '');
                  const tempId = resolveFcfTemporadaId(String(ct.temporada_id || ct.temporadaId || queryTid)).primaryTid;
                  const grpName = (ct.grup_nombre || ct.nombre_grupo || ct.nombre_grup || matchedDir?.groupName || 'Grup Únic').trim();

                  if (compId && grpId) {
                    if (reqSeasonNormalized && reqSeasonNormalized !== 'ALL' && tempId !== reqSeasonNormalized) continue;
                    const isCompFem = Boolean(
                      ct.disciplinaId === '19308236-fem' ||
                      matchedDir?.disciplinaId === '19308236-fem' ||
                      /femeni|femení|femenin|dona|noies|femenina/i.test(`${compName} ${grpName} ${officialTeamName} ${rawTeamLabel} ${ct.categoria || ''}`)
                    );
                    if (isFemeninoRequested && !isCompFem) continue;
                    if (!isFemeninoRequested && isCompFem) continue;

                    if (reqDisciplineId && reqDisciplineId !== '19308236' && reqDisciplineId !== '19308236-fem') {
                      const ctDisc = String(ct.disciplinaId || ct.disciplina_id || matchedDir?.disciplinaId || '19308236');
                      if (ctDisc !== reqDisciplineId) continue;
                    }

                    const seasonYearLabel = resolveFcfTemporadaId(tempId).seasonYear;
                    const mapKey = `${tempId}_${grpId}`;
                    const existing = myClubCompsMap.get(mapKey);
                    const mergedAlias = existing?.alias || teamAlias;
                    const compTitle = matchedDir?.categoryName || compName;

                    myClubCompsMap.set(mapKey, {
                      id: mapKey,
                      value: compId,
                      label: `${displayTag}: ${compTitle} - ${grpName}`,
                      competicioId: compId,
                      grupId: grpId,
                      temporadaId: tempId,
                      seasonId: tempId,
                      seasonYear: seasonYearLabel,
                      disciplinaId: isCompFem ? '19308236-fem' : (ct.disciplinaId || matchedDir?.disciplinaId || '19308236'),
                      isFemenino: isCompFem,
                      seasonLabel: seasonYearLabel,
                      categoryName: compTitle,
                      compName: compTitle,
                      groupName: grpName,
                      teamName: officialTeamName || rawTeamLabel,
                      rawTeamName: rawTeamLabel,
                      alias: mergedAlias,
                      officialClubName: officialClubName,
                      teamLetter: teamLetter,
                      category: displayTag,
                      isOfficialClubTeam: true
                    });
                  }
                }
              }
            } catch (cErr) {}
          }
        }
      } catch (e) {
        console.warn('Error fetching live club competitions:', e);
      }

      // 2. Scan ALL_FCF_COMPETITIONS_DIRECTORY strictly for groups where my club participates
      for (const d of ALL_FCF_COMPETITIONS_DIRECTORY) {
        const isDirFem = d.disciplinaId === '19308236-fem' || /femeni|femení|femenina|femenin|dona/i.test(d.name || d.categoryName || '');
        if (isFemeninoRequested && !isDirFem) continue;
        if (!isFemeninoRequested && isDirFem) continue;

        if (reqDisciplineId && reqDisciplineId !== '19308236' && reqDisciplineId !== '19308236-fem') {
          const dDisc = d.disciplinaId || '19308236';
          if (dDisc !== reqDisciplineId) continue;
        }

        const targetSeason = d.seasonId || '22';
        if (reqSeasonNormalized && reqSeasonNormalized !== 'ALL' && targetSeason !== reqSeasonNormalized) continue;

        // Only match if the competition, group or participating teams explicitly match user's club
        const directNameMatch = matchesClub(d.name) || matchesClub(d.groupName) || (d.teams && d.teams.some(t => matchesClub(t)));

        if (directNameMatch) {
          const compId = d.competicioId || d.grupId;
          const grpId = d.grupId;
          const mapKey = `${targetSeason}_${grpId}`;

          if (!myClubCompsMap.has(mapKey)) {
            const seasonYearLabel = resolveFcfTemporadaId(targetSeason).seasonYear;

            // Determine category label
            let catShort = 'Sènior';
            const nLower = `${d.name} ${d.categoryName}`.toLowerCase();
            if (nLower.includes('prebenjam')) catShort = 'Prebenjamí';
            else if (nLower.includes('benjam')) catShort = 'Benjamí';
            else if (nLower.includes('alevi') || nLower.includes('aleví')) catShort = 'Aleví';
            else if (nLower.includes('infantil')) catShort = 'Infantil';
            else if (nLower.includes('cadet')) catShort = 'Cadet';
            else if (nLower.includes('juvenil')) catShort = 'Juvenil';
            else if (nLower.includes('femen')) catShort = 'Femení';
            else if (nLower.includes('veteran')) catShort = 'Veterans';

            const compTitle = d.categoryName || d.name;
            myClubCompsMap.set(mapKey, {
              id: mapKey,
              value: compId,
              label: `${compTitle} - ${d.groupName} (${catShort})`,
              competicioId: compId,
              grupId: grpId,
              temporadaId: targetSeason,
              seasonId: targetSeason,
              seasonYear: seasonYearLabel,
              disciplinaId: isDirFem ? '19308236-fem' : (d.disciplinaId || '19308236'),
              isFemenino: isDirFem,
              seasonLabel: seasonYearLabel,
              categoryName: compTitle,
              compName: compTitle,
              groupName: d.groupName,
              delegation: d.delegation,
              category: catShort
            });
          }
        }
      }

      const resultList = Array.from(myClubCompsMap.values());

      // Category sorting order priority
      const catPriority: Record<string, number> = {
        'Sènior': 1,
        'Juvenil': 2,
        'Cadet': 3,
        'Infantil': 4,
        'Aleví': 5,
        'Benjamí': 6,
        'Prebenjamí': 7,
        'Femení': 8,
        'Veterans': 9
      };

      resultList.sort((a, b) => {
        const pA = catPriority[a.category || ''] || 99;
        const pB = catPriority[b.category || ''] || 99;
        if (pA !== pB) return pA - pB;
        return a.label.localeCompare(b.label);
      });

      return res.json({
        success: true,
        clubQuery: primaryQuery,
        total: resultList.length,
        competitions: resultList
      });
    } catch (err: any) {
      console.error('Error in /api/fcf/my-club-competitions:', err);
      return res.status(500).json({ error: err.message, competitions: [] });
    }
  });


  // Cache for FCF competition requests (10 minutes TTL)
  const fcfCompetitionCache = new Map<string, { data: any; timestamp: number }>();
  const FCF_CACHE_TTL = 10 * 60 * 1000;

  // API endpoint: Live FCF Competition Group Import (Classificació, Equips, Calendar)
  app.post('/api/fcf/competition', async (req, res) => {
    try {
      let { url, temporadaId, disciplinaId, competicioId, grupId } = req.body || {};

      const cacheKey = `comp:${grupId || ''}:${competicioId || ''}:${temporadaId || ''}:${url || ''}`;
      const cached = fcfCompetitionCache.get(cacheKey);
      if (cached && (Date.now() - cached.timestamp < FCF_CACHE_TTL)) {
        return res.json(cached.data);
      }

      // If a full URL is provided, parse query params or resolve from HTML page (e.g. match report /acta/ pages)
      if (url) {
        try {
          const parsedUrl = new URL(url);
          if (parsedUrl.searchParams.get('temporadaId')) temporadaId = parsedUrl.searchParams.get('temporadaId');
          if (parsedUrl.searchParams.get('disciplinaId')) disciplinaId = parsedUrl.searchParams.get('disciplinaId');
          if (parsedUrl.searchParams.get('competicioId')) competicioId = parsedUrl.searchParams.get('competicioId');
          if (parsedUrl.searchParams.get('grupId')) grupId = parsedUrl.searchParams.get('grupId');
        } catch (e) {
          // Fallback regex extraction
          const mTemp = url.match(/temporadaId=([0-9]+)/);
          const mDisc = url.match(/disciplinaId=([0-9]+)/);
          const mComp = url.match(/competicioId=([0-9]+)/);
          const mGrup = url.match(/grupId=([0-9]+)/);
          if (mTemp) temporadaId = mTemp[1];
          if (mDisc) disciplinaId = mDisc[1];
          if (mComp) competicioId = mComp[1];
          if (mGrup) grupId = mGrup[1];
        }

        // Search for grupId in the page HTML if not found in URL query string directly
        if (!grupId) {
          try {
            const fetchUrl = url.startsWith('http') ? url : `https://www.fcf.cat${url.startsWith('/') ? '' : '/'}${url}`;
            const pageRes = await fetch(fetchUrl, {
              headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)', 'Referer': 'https://www.fcf.cat' }
            });
            if (pageRes.ok) {
              const pageHtml = await pageRes.text();

              // 1. Regex for grupId in links or attributes
              const grupMatch = pageHtml.match(/grupId=([0-9]+)/i);
              if (grupMatch) grupId = grupMatch[1];

              // 2. Regex for competicioId in links
              const compMatch = pageHtml.match(/competicioId=([0-9]+)/i);
              if (compMatch) competicioId = compMatch[1];

              // 3. Regex for temporadaId in links
              const tempMatch = pageHtml.match(/temporadaId=([0-9]+)/i);
              if (tempMatch) temporadaId = tempMatch[1];

              // 4. Regex for disciplinaId in links
              const discMatch = pageHtml.match(/disciplinaId=([0-9]+)/i);
              if (discMatch) disciplinaId = discMatch[1];
            }
          } catch (fetchErr) {
            console.error('Error resolving competition params from URL HTML:', fetchErr);
          }
        }
      }

      // Ensure defaults if missing for disciplinaId only if missing
      disciplinaId = disciplinaId || '19308236'; // Futbol Sala default if not specified

      if (!grupId) {
        return res.status(400).json({
          success: false,
          error: 'No se pudo identificar el grupo de competición FCF en la URL proporcionada. Asegúrate de incluir un enlace válido de competición o acta.'
        });
      }

      // Build query string dynamically with whatever IDs we have
      const paramParts: string[] = [`grupId=${grupId}`];
      if (temporadaId) paramParts.push(`temporadaId=${temporadaId}`);
      if (disciplinaId) paramParts.push(`disciplinaId=${disciplinaId}`);
      if (competicioId) paramParts.push(`competicioId=${competicioId}`);

      const queryParams = paramParts.join('&');

      // Helper for safely fetching JSON from remote FCF endpoints without crashing on empty/non-JSON text
      const safeFetchJson = async (fetchUrl: string) => {
        try {
          const res = await fetch(fetchUrl, {
            headers: FCF_FETCH_HEADERS
          });
          if (!res.ok) return null;
          const text = await res.text();
          if (!text || !text.trim()) return null;
          return JSON.parse(text);
        } catch (err) {
          return null;
        }
      };

      // Helper functions for scraping and extraction
      const extractClassList = (cJson: any): any[] => {
        if (!cJson) return [];
        if (Array.isArray(cJson)) return cJson;
        if (Array.isArray(cJson.data)) return cJson.data;
        if (Array.isArray(cJson.classificacio)) return cJson.classificacio;
        if (Array.isArray(cJson.rows)) return cJson.rows;
        if (Array.isArray(cJson.equips)) return cJson.equips;
        if (cJson.data && Array.isArray(cJson.data.classificacio)) return cJson.data.classificacio;
        return [];
      };

      // 1. Fetch Classificació (Try multiple official endpoints and HTML scraping)
      let classData: any = { data: [] };
      const classEndpoints = [
        `https://www.fcf.cat/api/competition/classificacio?${queryParams}`,
        `https://www.fcf.cat/api/competition/clasificacion?${queryParams}`
      ];

      for (const cEp of classEndpoints) {
        const cJson = await safeFetchJson(cEp);
        if (cJson) {
          const list = extractClassList(cJson);
          if (list.length > 0) {
            classData = cJson;
            break;
          }
        }
      }

      let classificationList = extractClassList(classData);

      // If API returned empty, scrape the official FCF HTML classification page
      if (classificationList.length === 0) {
        try {
          const htmlRes = await fetch(`https://www.fcf.cat/ca/competicio?${queryParams}&tab=classificacio`, {
            headers: FCF_FETCH_HEADERS
          });
          if (htmlRes.ok) {
            const htmlText = await htmlRes.text();
            const scrapedRows: any[] = [];

            // Match <tr> rows containing team links
            const trRegex = /<tr[^>]*>([\s\S]*?)<\/tr>/gi;
            let trMatch;
            let posCount = 1;

            while ((trMatch = trRegex.exec(htmlText)) !== null) {
              const rowContent = trMatch[1];
              if (!rowContent.includes('<td') || rowContent.includes('<th')) continue;

              const nameMatch = rowContent.match(/<a[^>]*href="[^"]*(?:equip|club)[^"]*"[^>]*>([\s\S]*?)<\/a>/i) ||
                                rowContent.match(/class="[^"]*col-equip[^"]*"[^>]*>([\s\S]*?)<\/td>/i);
              if (!nameMatch) continue;

              const teamName = nameMatch[1].replace(/<[^>]+>/g, '').trim();
              if (!teamName || teamName.toLowerCase().includes('equip') || teamName.toLowerCase().includes('pos')) continue;

              // Helper to get number from cell class
              const cellByClass = (cls: string): number => {
                const m = rowContent.match(new RegExp(`class="[^"]*${cls}[^"]*"[^>]*>([\\s\\S]*?)<\\/td>`, 'i'));
                if (!m) return NaN;
                const val = parseInt(m[1].replace(/<[^>]+>/g, '').trim());
                return isNaN(val) ? NaN : val;
              };

              let pos = cellByClass('col-pos');
              let pts = cellByClass('col-punts');
              let pj = cellByClass('col-pj');
              let pg = cellByClass('col-pg');
              let pe = cellByClass('col-pe');
              let pp = cellByClass('col-pp');
              let gf = cellByClass('col-gf');
              let gc = cellByClass('col-gc');

              // Fallback if cell classes are missing: parse td elements relative to team name td
              if (isNaN(pts)) {
                const tdMatches = [...rowContent.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map(m => m[1].replace(/<[^>]+>/g, '').trim());
                const teamTdIdx = tdMatches.findIndex(txt => txt.includes(teamName));

                if (teamTdIdx !== -1) {
                  pos = parseInt(tdMatches[0]) || posCount;
                  const afterTd = tdMatches.slice(teamTdIdx + 1).map(t => parseInt(t)).filter(n => !isNaN(n));
                  pts = afterTd[0] ?? 0;
                  pj = afterTd[1] ?? 0;
                  pg = afterTd[2] ?? 0;
                  pe = afterTd[3] ?? 0;
                  pp = afterTd[4] ?? 0;
                  gf = afterTd[5] ?? 0;
                  gc = afterTd[6] ?? 0;
                }
              }

              scrapedRows.push({
                position: !isNaN(pos) ? pos : posCount,
                points: !isNaN(pts) ? pts : 0,
                played: !isNaN(pj) ? pj : 0,
                won: !isNaN(pg) ? pg : 0,
                drawn: !isNaN(pe) ? pe : 0,
                lost: !isNaN(pp) ? pp : 0,
                goalsFor: !isNaN(gf) ? gf : 0,
                goalsAgainst: !isNaN(gc) ? gc : 0,
                team: {
                  teamId: `fcf_scraped_${posCount}`,
                  name: teamName
                }
              });
              posCount++;
            }

            if (scrapedRows.length > 0) {
              classificationList = scrapedRows;
            }
          }
        } catch (hErr) {
          console.error('Error scraping FCF HTML classification:', hErr);
        }
      }

      // 2. Fetch Equips
      const rawTeams = (await safeFetchJson(`https://www.fcf.cat/api/competition/equipos?${queryParams}`)) || [];

      // 3. Fetch Partidos / Schedule (prioritize /partidos; never treat /calendari summary {codjornada, total} as full fixtures)
      let partidosData: any = {};
      const fixtureEndpoints = [
        `https://www.fcf.cat/api/competition/partidos?${queryParams}`,
        `https://www.fcf.cat/api/competition/jornades?${queryParams}`,
        `https://www.fcf.cat/api/competition/partits?${queryParams}`,
        `https://www.fcf.cat/api/competition/jornada?${queryParams}`,
        `https://www.fcf.cat/api/competition/calendari?${queryParams}`
      ];

      for (const ep of fixtureEndpoints) {
        const epJson = await safeFetchJson(ep);
        if (epJson) {
          const extractedMap = extractPartidosMap(epJson);
          const hasMatchRowsInData = Array.isArray(epJson.data) && epJson.data.some((d: any) =>
            d && (Array.isArray(d.partits) || Array.isArray(d.partidos) || Array.isArray(d.matches) || d.NOMBRE_CASA || d.equip_local || d.CASA)
          );
          const hasMatchRowsInRoot = Array.isArray(epJson) && epJson.some((d: any) =>
            d && (Array.isArray(d.partits) || Array.isArray(d.partidos) || Array.isArray(d.matches) || d.NOMBRE_CASA || d.equip_local || d.CASA)
          );
          const hasContent = (
            Object.keys(extractedMap).length > 0 ||
            hasMatchRowsInRoot ||
            hasMatchRowsInData ||
            (Array.isArray(epJson.partidos) && epJson.partidos.length > 0) ||
            (epJson.partidos && typeof epJson.partidos === 'object' && Object.keys(epJson.partidos).length > 0) ||
            (Array.isArray(epJson.partits) && epJson.partits.length > 0) ||
            (Array.isArray(epJson.jornades) && epJson.jornades.length > 0)
          );
          if (hasContent) {
            partidosData = epJson;
            break;
          } else if (!partidosData || Object.keys(partidosData).length === 0) {
            partidosData = epJson;
          }
        }
      }

      // 4. Fetch Equipacions (Kits)
      const kitsData = (await safeFetchJson(`https://www.fcf.cat/api/competition/equipacions?${queryParams}`)) || [];

      // 5. Fetch Golejadors (Top Scorers - Multiple API endpoints + HTML scraper fallback)
      let golejadorsData: any[] = [];
      const scorerEndpoints = [
        `https://www.fcf.cat/api/competition/golejadors?${queryParams}`,
        `https://www.fcf.cat/api/competition/maxims-golejadors?${queryParams}`,
        `https://www.fcf.cat/api/competition/goleadores?${queryParams}`
      ];

      for (const sEp of scorerEndpoints) {
        const gJson = await safeFetchJson(sEp);
        if (gJson) {
          const list = Array.isArray(gJson) ? gJson : (gJson.data || gJson.golejadors || gJson.maxims_golejadors || gJson.data?.golejadors || []);
          if (Array.isArray(list) && list.length > 0) {
            golejadorsData = list;
            break;
          }
        }
      }

      // If API endpoints return empty for scorers, scrape HTML page for golejadors & match acts
      if (golejadorsData.length === 0) {
        try {
          const sHtmlRes = await fetch(`https://www.fcf.cat/ca/competicio?${queryParams}&tab=golejadors`, {
            headers: FCF_FETCH_HEADERS
          });
          if (sHtmlRes.ok) {
            const sHtmlText = await sHtmlRes.text();
            const trRegex = /<tr[^>]*>([\s\S]*?)<\/tr>/gi;
            let trMatch;
            let scCount = 1;

            while ((trMatch = trRegex.exec(sHtmlText)) !== null) {
              const rowContent = trMatch[1];
              if (!rowContent.includes('<td') || rowContent.includes('<th')) continue;

              const playerMatch = rowContent.match(/<a[^>]*href="[^"]*(?:jugador|jugadors)[^"]*"[^>]*>([\s\S]*?)<\/a>/i);
              const teamMatch = rowContent.match(/<a[^>]*href="[^"]*(?:equip|club)[^"]*"[^>]*>([\s\S]*?)<\/a>/i);

              // Extract links or text
              const links = [...rowContent.matchAll(/<a[^>]*>([\s\S]*?)<\/a>/gi)].map(m => m[1].replace(/<[^>]+>/g, '').trim()).filter(Boolean);
              const playerName = playerMatch ? playerMatch[1].replace(/<[^>]+>/g, '').trim() : (links[0] || '');
              const teamName = teamMatch ? teamMatch[1].replace(/<[^>]+>/g, '').trim() : (links[1] || '');

              const tdTexts = [...rowContent.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map(m => m[1].replace(/<[^>]+>/g, '').trim());
              const numbers = tdTexts.map(t => parseInt(t)).filter(n => !isNaN(n));
              const goals = numbers.length > 0 ? numbers[numbers.length - 1] : 0;

              if (playerName && playerName.length >= 2 && !playerName.toLowerCase().includes('jugador') && !playerName.toLowerCase().includes('pos')) {
                golejadorsData.push({
                  posicio: scCount,
                  jugador: playerName,
                  equip: teamName,
                  gols: goals
                });
                scCount++;
              }
            }
          }
        } catch (shErr) {
          console.error('Error scraping FCF HTML scorers:', shErr);
        }
      }

      // Advanced Scraper: Parse match acts (actas) from team forms to extract ALL real goalscorers and player rosters
      const actasSet = new Set<string>();
      for (const item of classificationList) {
        if (Array.isArray(item.form)) {
          for (const f of item.form) {
            if (f && f.actaId) actasSet.add(String(f.actaId));
          }
        }
      }

      const scrapedScorersMap = new Map<string, { goals: number; teamName: string }>();
      const scrapedTeamPlayersMap = new Map<string, Set<string>>();

      if (actasSet.size > 0) {
        const actasList = Array.from(actasSet).slice(0, 25);
        await Promise.all(actasList.map(async (actaId) => {
          try {
            const aRes = await fetch(`https://www.fcf.cat/ca/competicio/acta/${actaId}`, {
              headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)', 'Referer': 'https://www.fcf.cat' }
            });
            if (!aRes.ok) return;
            const aHtml = await aRes.text();

            // Extract Local & Visitor team names (handles HTML title tag, RSC chunks and JSON)
            const titleM = aHtml.match(/<title>Acta:\s*(.*?)\s*vs\s*(.*?)\s*\|/i) ||
                           aHtml.match(/"localName"\\?\s*:\s*\\?"([^"\\]+)"/);
            const localTeam = titleM ? titleM[1].trim() : '';
            const visitorTeam = titleM ? (titleM[2] ? titleM[2].trim() : '') : '';

            // Split HTML by local vs visitor sections if possible to prevent mixing
            let localHtml = aHtml;
            let visitorHtml = '';
            const splitIdx = aHtml.search(/(?:equip-visitant|visitant|visitante|"visitor"|"away")/i);
            if (splitIdx > 0) {
              localHtml = aHtml.substring(0, splitIdx);
              visitorHtml = aHtml.substring(splitIdx);
            }

            const extractNamesFromSection = (sectionHtml: string, targetTeam: string) => {
              if (!targetTeam || !sectionHtml) return;
              const playerRegexes = [
                /"children":\["([A-ZÀ-Ú\s,.'-]{3,60})"/g,
                /"children":"([A-ZÀ-Ú\s,.'-]{3,60})"/g,
                /<span[^>]*class="[^"]*truncate[^"]*"[^>]*>([A-ZÀ-Ú\s,.'-]{3,60})<\/span>/g
              ];

              for (const pRegex of playerRegexes) {
                let pMatch;
                while ((pMatch = pRegex.exec(sectionHtml)) !== null) {
                  const name = pMatch[1].trim();
                  const upperName = name.toUpperCase();
                  const isNonPlayer = upperName.includes('DELEGAT') || 
                                      upperName.includes('ENTRENADOR') || 
                                      upperName.includes('CLUB') || 
                                      upperName.includes('FUTBOL') || 
                                      upperName.includes('SALA') || 
                                      upperName.includes('E.F.S.') || 
                                      upperName.includes('C.F.S.') || 
                                      upperName.includes('ESPORTIU') || 
                                      upperName.includes('ATLÈTIC') ||
                                      upperName.includes('ÀRBITRE') ||
                                      (localTeam && upperName === localTeam.toUpperCase()) ||
                                      (visitorTeam && upperName === visitorTeam.toUpperCase());

                  if (!isNonPlayer && name.includes(',') && name.length > 4) {
                    if (!scrapedTeamPlayersMap.has(targetTeam)) scrapedTeamPlayersMap.set(targetTeam, new Set());
                    scrapedTeamPlayersMap.get(targetTeam)!.add(name);
                  }
                }
              }
            };

            if (visitorHtml && localTeam && visitorTeam) {
              extractNamesFromSection(localHtml, localTeam);
              extractNamesFromSection(visitorHtml, visitorTeam);
            } else if (localTeam && !visitorTeam) {
              extractNamesFromSection(localHtml, localTeam);
            }

            // Extract goal scorers with minutes
            const domGoalRegex = /<span[^>]*class="[^"]*truncate[^"]*"[^>]*>([A-ZÀ-Ú\s,.'-]{3,60})<\/span>[\s\S]*?<span[^>]*>([0-9]+’)<\/span>/g;
            let gMatch;
            while ((gMatch = domGoalRegex.exec(aHtml)) !== null) {
              const pName = gMatch[1].trim();
              const upperName = pName.toUpperCase();
              const isNonPlayer = upperName.includes('CLUB') || 
                                  upperName.includes('FUTBOL') || 
                                  upperName.includes('SALA') || 
                                  upperName.includes('E.F.S.') || 
                                  upperName.includes('C.F.S.') || 
                                  upperName.includes('ESPORTIU') || 
                                  upperName.includes('ATLÈTIC') ||
                                  (localTeam && upperName === localTeam.toUpperCase()) ||
                                  (visitorTeam && upperName === visitorTeam.toUpperCase());

              if (!isNonPlayer && pName && pName.includes(',') && pName.length > 3) {
                if (!scrapedScorersMap.has(pName)) {
                  scrapedScorersMap.set(pName, { goals: 0, teamName: '' });
                }
                const rec = scrapedScorersMap.get(pName)!;
                rec.goals += 1;
              }
            }
          } catch (actaErr) {
            // Ignore individual fetch errors
          }
        }));
      }

      if (golejadorsData.length === 0 && scrapedScorersMap.size > 0) {
        golejadorsData = Array.from(scrapedScorersMap.entries())
          .map(([jugador, data]) => ({
            jugador,
            gols: data.goals,
            equip: data.teamName || ''
          }))
          .sort((a, b) => b.gols - a.gols)
          .map((sc, idx) => ({ ...sc, posicio: idx + 1 }));
      }

      console.log('scrapedTeamPlayersMap size:', scrapedTeamPlayersMap.size);
      scrapedTeamPlayersMap.forEach((pSet, tName) => {
        console.log(`Scraped team "${tName}": ${pSet.size} players`);
      });

      // Map enriched teams
      const compName = classData.competicio || classData.competition?.name || classData.info?.competicio || partidosData.competicio || partidosData.competition?.name;
      const catName = classData.categoria || classData.category?.name || classData.info?.categoria || partidosData.categoria;
      const grpName = classData.grup || classData.group?.name || classData.info?.grup || partidosData.grup;
      const ssnName = classData.temporada || classData.season?.name || classData.info?.temporada || partidosData.temporada;

      // Authoritative team players mapping strictly isolated by teamId (codequipo) and exact team name
      const teamPlayersByCode = new Map<string, Array<{ name: string; goals?: number; position?: number }>>();
      const teamPlayersByName = new Map<string, Array<{ name: string; goals?: number; position?: number }>>();

      for (const sc of golejadorsData) {
        const pName = (sc.nombre_jugador || sc.jugador || sc.name || sc.NOMBRE || '').trim();
        const tName = (sc.nombre_equipo || sc.equip || sc.team || sc.NOMBRE_EQUIPO || '').trim();
        const tCode = sc.codequipo ? String(sc.codequipo).trim() : '';

        if (pName && !pName.toLowerCase().includes('null') && pName.length > 2) {
          const playerObj = {
            name: pName,
            goals: Number(sc.goles || sc.gols || sc.goals || 0),
            position: sc.posicio || sc.position
          };

          if (tCode) {
            if (!teamPlayersByCode.has(tCode)) teamPlayersByCode.set(tCode, []);
            const list = teamPlayersByCode.get(tCode)!;
            if (!list.some(x => x.name.toLowerCase() === pName.toLowerCase())) {
              list.push(playerObj);
            }
          }

          if (tName) {
            const key = tName.toLowerCase().trim();
            if (!teamPlayersByName.has(key)) teamPlayersByName.set(key, []);
            const list = teamPlayersByName.get(key)!;
            if (!list.some(x => x.name.toLowerCase() === pName.toLowerCase())) {
              list.push(playerObj);
            }
          }
        }
      }

      const enrichedTeams: any[] = [];

      for (let idx = 0; idx < classificationList.length; idx++) {
        const item = classificationList[idx];
        const t = item.team || {};
        const teamName = t.name || item.nom_equip || item.equip || item.equipo || item.name || item.nom || item.team_name || (typeof item.team === 'string' ? item.team : '') || `Equipo ${idx + 1}`;
        const teamId = t.teamId || item.id_equip || item.idequipo || item.codequipo || item.teamId || item.id || `team_${idx}`;
        const clubId = t.clubId || item.id_club || item.idclub || item.codclub || item.clubId || '';

        const pos = parseInt(item.position || item.posicio || item.pos || item.orden || item.ORDEN || (idx + 1)) || (idx + 1);

        // Extract points and stats strictly without overriding with synthetic math
        const points = parseInt(item.points ?? item.punts ?? item.pts ?? item.PUNTS ?? item.puntos ?? item.PUNTOS ?? item.P ?? item.p ?? 0) || 0;
        const played = parseInt(item.played ?? item.jugats ?? item.pj ?? item.PJ ?? item.JUGATS ?? item.p_jugats ?? 0) || 0;
        const won = parseInt(item.won ?? item.guanyats ?? item.pg ?? item.PG ?? item.GUANYATS ?? item.p_guanyats ?? 0) || 0;
        const drawn = parseInt(item.drawn ?? item.empatats ?? item.pe ?? item.PE ?? item.EMPATATS ?? item.p_empatats ?? 0) || 0;
        const lost = parseInt(item.lost ?? item.perduts ?? item.pp ?? item.PP ?? item.PERDUTS ?? item.p_perduts ?? 0) || 0;
        const goalsFor = parseInt(item.goalsFor ?? item.gols_favor ?? item.gf ?? item.GF ?? item.GOLS_FAVOR ?? item.gols_f ?? 0) || 0;
        const goalsAgainst = parseInt(item.goalsAgainst ?? item.gols_contra ?? item.gc ?? item.GC ?? item.GOLS_CONTRA ?? item.gols_c ?? 0) || 0;

        let clubInfo: any = null;
        let venueInfo: any = null;

        // Try fetching club details if clubId exists
        if (clubId) {
          try {
            const clubRes = await fetch(`https://www.fcf.cat/api/clubs/${clubId}`, {
              headers: { 'User-Agent': 'Mozilla/5.0', 'Referer': 'https://www.fcf.cat' }
            });
            if (clubRes.ok) {
              const clubJson = await clubRes.json();
              clubInfo = clubJson.data?.info || null;
            }
          } catch (cErr) {}
        }

        // Try searching for the club's main venue with strict town and pavilion filtering
        const town = (clubInfo?.LOCALIDAD || '').trim();
        const searchTerms = [town, teamName].filter(Boolean);

        for (const st of searchTerms) {
          if (venueInfo) break;
          try {
            const sRes = await fetch(`https://www.fcf.cat/api/search?q=${encodeURIComponent(st)}`, {
              headers: { 'User-Agent': 'Mozilla/5.0', 'Referer': 'https://www.fcf.cat' }
            });
            if (sRes.ok) {
              const sData = await sRes.json();
              const camps = sData.camps || [];

              // Prioritize pavilions (pavelló / poliesportiu / avellaneda) and exact locality
              const prioritizedCamps = [...camps].sort((a, b) => {
                const aName = (a.name || '').toLowerCase();
                const bName = (b.name || '').toLowerCase();
                const aIsPavilion = aName.includes('pavell') || aName.includes('poliesportiu') || aName.includes('pabell') || aName.includes('pista');
                const bIsPavilion = bName.includes('pavell') || bName.includes('poliesportiu') || bName.includes('pabell') || bName.includes('pista');
                if (aIsPavilion && !bIsPavilion) return -1;
                if (!aIsPavilion && bIsPavilion) return 1;
                return 0;
              });

              for (const campItem of prioritizedCamps) {
                try {
                  const campDetailRes = await fetch(`https://www.fcf.cat/api/camps/${campItem.id}`, {
                    headers: { 'User-Agent': 'Mozilla/5.0', 'Referer': 'https://www.fcf.cat' }
                  });
                  if (campDetailRes.ok) {
                    const cJson = await campDetailRes.json();
                    const cData = cJson.data?.[0];
                    if (cData && cData.latitud && cData.longitud) {
                      // Check locality doesn't mismatch (e.g. Ripoll vs Ripollet)
                      if (town) {
                        const cLoc = (cData.localidad || '').toLowerCase().trim();
                        const tLoc = town.toLowerCase().trim();
                        if (cLoc && tLoc && cLoc !== tLoc && (tLoc === 'ripoll' && cLoc === 'ripollet')) {
                          continue; // Skip mismatched town
                        }
                      }
                      venueInfo = cData;
                      break;
                    }
                  }
                } catch (cdErr) {}
              }
            }
          } catch (vErr) {}
        }

        // Fallback geocoding if pavilion was not found via FCF camps
        if (!venueInfo && (town || clubInfo?.DOMICILIO || teamName)) {
          try {
            const query = [teamName, town, clubInfo?.DOMICILIO, 'Catalunya'].filter(Boolean).join(', ');
            const geocoded = await geocodeAddressOrQuery(query);
            if (geocoded && geocoded.latitude && geocoded.longitude) {
              venueInfo = {
                nombre: geocoded.venue || `Pavelló de ${town || teamName}`,
                direccion: geocoded.streetAddress || clubInfo?.DOMICILIO || '',
                localidad: geocoded.city || town || '',
                codigo_postal: geocoded.postalCode || clubInfo?.CODIGO_POSTAL || '',
                provincia: geocoded.province || clubInfo?.PROVINCIA || '',
                latitud: geocoded.latitude,
                longitud: geocoded.longitude
              };
            }
          } catch (gErr) {}
        }

        if (!venueInfo && clubInfo && (clubInfo.DOMICILIO || clubInfo.LOCALIDAD)) {
          venueInfo = {
            nombre: `Sede ${clubInfo.NOMBRE || teamName}`,
            direccion: clubInfo.DOMICILIO || '',
            localidad: clubInfo.LOCALIDAD || '',
            codigo_postal: clubInfo.CODIGO_POSTAL || '',
            provincia: clubInfo.PROVINCIA || '',
            latitud: undefined,
            longitud: undefined
          };
        }

        // Robust helper to normalize team names for matching across FCF data sources
        const normalizeForMatch = (s: string) => {
          return (s || '')
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .toLowerCase()
            .replace(/[^a-z0-9]/g, ' ')
            .replace(/\s+/g, ' ')
            .replace(/\b(club|futsal|fs|cfs|efs|a|b|c|d|1|2|3)\b/g, '')
            .trim();
        };

        // Strict helper to find players for a specific team without cross-team pollution
        const findPlayersForTeam = (tId: string, tName: string) => {
          // 1. Direct and 100% authoritative match by teamId / codequipo
          if (tId && teamPlayersByCode.has(String(tId))) {
            const byCode = teamPlayersByCode.get(String(tId))!;
            if (byCode && byCode.length > 0) return byCode;
          }

          // 2. Exact match by full team name (case-insensitive)
          const cleanName = tName.toLowerCase().trim();
          if (teamPlayersByName.has(cleanName)) {
            const byName = teamPlayersByName.get(cleanName)!;
            if (byName && byName.length > 0) return byName;
          }

          // 3. Normalized match respecting team letter (A vs B vs C)
          const letterMatch = tName.match(/\s+([A-Z])$/i);
          const teamLetter = letterMatch ? letterMatch[1].toUpperCase() : '';

          for (const [k, pList] of teamPlayersByName.entries()) {
            const kLetterMatch = k.match(/\s+([A-Z])$/i);
            const kLetter = kLetterMatch ? kLetterMatch[1].toUpperCase() : '';

            if (teamLetter && kLetter && teamLetter !== kLetter) {
              continue; // Never mix Team A with Team B
            }

            if (normalizeForMatch(k) === normalizeForMatch(tName)) {
              return pList;
            }
          }

          return [];
        };

        const teamKits = Array.isArray(kitsData)
          ? normalizeFcfKitsListServer(
              kitsData.filter((k: any) =>
                String(k.CODEQUIPO || k.codequipo || k.teamId || '') === String(teamId) ||
                (k.NOMBRE_EQUIPO && teamName && isSameTeamStrict(k.NOMBRE_EQUIPO, teamName))
              )
            )
          : [];

        enrichedTeams.push({
          teamId,
          clubId,
          name: teamName,
          position: pos,
          points: points,
          played: played,
          won: won,
          drawn: drawn,
          lost: lost,
          goalsFor: goalsFor,
          goalsAgainst: goalsAgainst,
          coefficient: item.coefficient || (played > 0 ? (points / played).toFixed(2) : '0.00'),
          logo: formatFcfLogoUrl(t.logo || clubInfo?.FICHERO || undefined),
          players: findPlayersForTeam(teamId, teamName),
          club: {
            officialName: clubInfo?.NOMBRE || teamName,
            address: clubInfo?.DOMICILIO || '',
            postalCode: clubInfo?.CODIGO_POSTAL || '',
            city: clubInfo?.LOCALIDAD || '',
            province: clubInfo?.PROVINCIA || '',
            phone: [clubInfo?.TELEFONO_1, clubInfo?.TELEFONO_2].filter(Boolean).join(' / '),
            email: clubInfo?.EMAIL || '',
            contactPerson: clubInfo?.NOMBRE_RESP || '',
            delegation: clubInfo?.DELEGACION || ''
          },
          venue: venueInfo ? {
            name: venueInfo.nombre,
            address: venueInfo.direccion,
            city: venueInfo.localidad,
            postalCode: venueInfo.codigo_postal,
            province: venueInfo.provincia,
            latitude: venueInfo.latitud ? parseFloat(venueInfo.latitud) : undefined,
            longitude: venueInfo.longitud ? parseFloat(venueInfo.longitud) : undefined,
            coordinates: venueInfo.latitud && venueInfo.longitud ? `${parseFloat(venueInfo.latitud).toFixed(5)}, ${parseFloat(venueInfo.longitud).toFixed(5)}` : '',
            googleMapsUrl: venueInfo.latitud && venueInfo.longitud ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(venueInfo.nombre + ' ' + venueInfo.direccion + ' ' + venueInfo.localidad)}` : undefined
          } : undefined,
          kits: teamKits
        });
      }

      // Ensure all logo URLs across response are fully resolved
      if (Array.isArray(classificationList)) {
        classificationList.forEach((item: any) => {
          if (item && item.team && item.team.logo) {
            item.team.logo = formatFcfLogoUrl(item.team.logo);
          }
        });
      }

      if (Array.isArray(golejadorsData)) {
        golejadorsData.forEach((sc: any) => {
          if (sc) {
            if (sc.escudo) sc.escudo = formatFcfLogoUrl(sc.escudo);
            if (sc.logo) sc.logo = formatFcfLogoUrl(sc.logo);
          }
        });
      }

      if (partidosData && Array.isArray(partidosData.jornadas)) {
        partidosData.jornadas.forEach((j: any) => {
          if (Array.isArray(j.partidos)) {
            j.partidos.forEach((p: any) => {
              if (p.home && p.home.logo) p.home.logo = formatFcfLogoUrl(p.home.logo);
              if (p.away && p.away.logo) p.away.logo = formatFcfLogoUrl(p.away.logo);
            });
          }
        });
      }

      const responsePayload = {
        success: true,
        competitionParams: { temporadaId, disciplinaId, competicioId, grupId },
        fcfGrupId: grupId || undefined,
        fcfCompId: competicioId || undefined,
        fcfSeasonId: temporadaId || undefined,
        competitionName: compName || undefined,
        categoryName: catName || undefined,
        groupName: grpName || undefined,
        seasonName: ssnName || undefined,
        teams: enrichedTeams,
        classification: classificationList,
        fixtures: partidosData,
        scorers: golejadorsData,
        kits: kitsData,
        totalTeams: enrichedTeams.length
      };

      if (enrichedTeams.length > 0) {
        fcfCompetitionCache.set(cacheKey, { data: responsePayload, timestamp: Date.now() });
      }

      return res.json(responsePayload);
    } catch (err: any) {
      console.error('Error in /api/fcf/competition:', err);
      return res.status(500).json({ success: false, error: err.message });
    }
  });
}
