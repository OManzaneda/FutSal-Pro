import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Building2,
  Shield,
  Search,
  Upload,
  Sparkles,
  MapPin,
  Phone,
  Mail,
  Globe,
  User,
  Hash,
  Calendar,
  Layers,
  Trash2,
  Check,
  X,
  ExternalLink,
  ChevronRight,
  Palette,
  FileText,
  Loader2,
  RefreshCw,
  Smartphone,
  Users,
  Shirt
} from 'lucide-react';
import { ClubProfile, Player, Team, getCleanBaseName, getClubShortAlias, normalizePlayerPosition, toCanonicalTeamCategory } from '../types';
import { localDataService } from '../services/localDataService';
import { searchLiveFCF, fetchLiveFCFClub, fetchLiveFCFCamp, FCF_CATALAN_CLUBS_DIRECTORY } from '../lib/fcfLookup';
import { resolveValidFcfId } from '../lib/playerDeduplication';
import { generatePlayerAvatarPng } from '../utils/crestCanvasGenerator';
import { compressImage } from '../services/imageService';
import { ImageCropModal } from './ImageCropModal';
import { downscaleImageBeforeCrop } from '../lib/cropUtils';
import { cn } from '../lib/utils';
import { updatePWAIconCacheAndManifest } from '../lib/appIconUtils';
import { mergeIncomingAndExistingKits, mapFcfKitPattern, normalizeAndSortFcfKits } from '../lib/kitUtils';
import { KitIcon, KitPattern } from './KitIcon';

interface ClubProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  clubProfile?: ClubProfile;
  onSaveClubProfile: (profile: ClubProfile, applyToLocalTeams?: boolean) => Promise<void>;
  teams?: Team[];
  players?: Player[];
  setTeams?: React.Dispatch<React.SetStateAction<Team[]>>;
  setPlayers?: React.Dispatch<React.SetStateAction<Player[]>>;
  setToast?: (toast: { message: string; type: 'success' | 'error' | 'info' } | null) => void;
  t: (key: string) => string;
  initialSearchMode?: boolean;
}

export const ClubProfileModal: React.FC<ClubProfileModalProps> = ({
  isOpen,
  onClose,
  clubProfile,
  onSaveClubProfile,
  teams = [],
  players = [],
  setTeams,
  setPlayers,
  setToast,
  t,
  initialSearchMode = false
}) => {
  const [formData, setFormData] = useState<ClubProfile>({
    name: '',
    shortName: '',
    fcfClubCode: '',
    fcfClubId: '',
    fcfGrupId: '',
    fcfRealCode: '',
    cif: '',
    foundationYear: '',
    delegation: '',
    province: '',
    city: '',
    postalCode: '',
    address: '',
    venue: '',
    phone: '',
    email: '',
    web: '',
    president: '',
    primaryColor: '#10b981',
    secondaryColor: '#047857',
    logoUrl: '',
    appIconUrl: '',
    notes: '',
    kits: clubProfile?.kits || []
  });

  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchingFcf, setIsSearchingFcf] = useState(false);
  const [fcfResults, setFcfResults] = useState<{ clubs: any[]; camps: any[] }>({ clubs: [], camps: [] });
  const [showFcfResults, setShowFcfResults] = useState(false);
  const [fcfDetectedData, setFcfDetectedData] = useState<{
    people: any[];
    teams: any[];
    campos: any;
    kits: any[];
    campDetails: any;
  } | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [applyToTeams, setApplyToTeams] = useState(true);
  const [cropSrc, setCropSrc] = useState<string | null>(null);
  const [cropTarget, setCropTarget] = useState<'logo' | 'appIcon'>('logo');
  const [activeTab, setActiveTab] = useState<'info' | 'location' | 'contact' | 'branding' | 'kits' | 'teams'>('info');
  const [loadingTeams, setLoadingTeams] = useState(false);
  const [isSavingAllTeams, setIsSavingAllTeams] = useState(false);
  const [selectedSeason, setSelectedSeason] = useState<string>('2026-2027');
  const [importedTeamCodes, setImportedTeamCodes] = useState<Set<string>>(new Set());

  const fetchClubTeamsForSeason = (season: string, forceRefresh = false) => {
    const clubIdToFetch = formData.fcfClubCode || formData.fcfClubId || '15788';
    setLoadingTeams(true);
    fetchLiveFCFClub(clubIdToFetch, season, forceRefresh)
      .then(res => {
        if (res?.teams) {
          setFcfDetectedData(prev => ({
            people: res.people || prev?.people || [],
            teams: res.teams || [],
            campos: res.campos || prev?.campos,
            kits: res.kits || prev?.kits || [],
            campDetails: res.campDetails || prev?.campDetails
          }));
        }
      })
      .catch(err => console.warn('Error loading club federated teams:', err))
      .finally(() => setLoadingTeams(false));
  };

  useEffect(() => {
    if (activeTab === 'teams' && (!fcfDetectedData?.teams || fcfDetectedData.teams.length === 0)) {
      fetchClubTeamsForSeason(selectedSeason);
    }
  }, [activeTab, formData.fcfClubCode, formData.fcfClubId, fcfDetectedData]);

  const handleSeasonChange = (season: string) => {
    setSelectedSeason(season);
    fetchClubTeamsForSeason(season, true);
  };

  const buildClubTeamAndPlayers = (
    teamItem: any,
    existingTeamsPool: Team[],
    existingPlayersPool: Player[]
  ): { teamToSave: Team; playersToSave: Player[]; code: string } => {
    const code = String(teamItem.codequipo || teamItem.id || '').trim();
    const teamName = (teamItem.nombre_equipo || teamItem.nombre || teamItem.name || 'Equipo Club').trim();
    const cleanBase = getCleanBaseName(teamName);
    const trailingLetterMatch = teamName.match(/(?:^|\s|["'])([A-F])(?:["']|$)/i);
    const letterRaw = String(teamItem.letra_equipo || teamItem.letra || teamItem.letter || (trailingLetterMatch ? trailingLetterMatch[1] : '')).toUpperCase().trim();
    const letter = letterRaw || undefined;

    const rawCat = String(teamItem.categoria_nombre || teamItem.category || '').trim();
    const combinedText = `${teamName} ${rawCat}`;
    const isFem = Boolean(teamItem.isFemenino || /femeni|femení|femenin|\bdona\b|\bdones\b|femenina/i.test(combinedText));
    let canonicalCat = rawCat ? toCanonicalTeamCategory(rawCat) : toCanonicalTeamCategory(teamName);
    if (!canonicalCat || canonicalCat === 'Senior') {
      const fromName = toCanonicalTeamCategory(teamName);
      if (fromName && fromName !== 'Senior') canonicalCat = fromName;
    }
    if (isFem && !/femenin/i.test(canonicalCat)) {
      canonicalCat = canonicalCat === 'Senior' ? 'Senior Femenino' : `${canonicalCat} Femenino`;
    }

    const grpId = String(teamItem.grupId || teamItem.codGrupo || (teamItem.realGroups && teamItem.realGroups[0]?.grupId) || '').trim();
    const compId = String(teamItem.competicioId || (teamItem.realGroups && teamItem.realGroups[0]?.competicioId) || '').trim();
    const clubCode = formData.fcfClubCode || formData.fcfClubId || '15788';

    const existing = existingTeamsPool.find(t =>
      !t.isRival && (t.season || '2026-2027') === selectedSeason && (
        (code && (t.fcfTeamId === code || t.codequipo === code)) ||
        (getCleanBaseName(t.name).toLowerCase() === cleanBase.toLowerCase() &&
          (t.letter || '').toUpperCase() === (letter || '') &&
          toCanonicalTeamCategory(t.category || '').toLowerCase() === canonicalCat.toLowerCase())
      )
    );

    const seasonSlug = selectedSeason.replace(/[^a-zA-Z0-9]/g, '_');
    const targetId = existing ? existing.id : (code ? `team_${code}_${seasonSlug}` : ('team_' + Math.random().toString(36).substr(2, 9)));
    const teamKits = mergeIncomingAndExistingKits(
      (Array.isArray(teamItem.kits) && teamItem.kits.length > 0) ? teamItem.kits : (fcfDetectedData?.kits || []),
      existing?.kits,
      formData.kits
    );
    const k0 = teamKits[0];
    const primaryColor = k0?.COLOR_CAMISETA1 || formData.primaryColor || existing?.primaryColor || '#10b981';
    const teamToSave: Team = {
      ...(existing || {}),
      id: targetId,
      name: cleanBase,
      category: canonicalCat,
      isFemenino: isFem || undefined,
      letter,
      isRival: false,
      userId: 'offline',
      logoUrl: formData.logoUrl || teamItem.logoUrl || existing?.logoUrl || '',
      primaryColor,
      secondaryColor: k0?.COLOR_CAMISETA2 || teamKits[1]?.COLOR_CAMISETA1 || formData.secondaryColor || existing?.secondaryColor || '#047857',
      venue: formData.venue || existing?.venue || '',
      streetAddress: formData.address || existing?.streetAddress || '',
      city: formData.city || existing?.city || '',
      postalCode: formData.postalCode || existing?.postalCode || '',
      province: formData.province || existing?.province || '',
      fcfClubId: clubCode,
      fcfClubCode: clubCode,
      fcfTeamId: code || existing?.fcfTeamId,
      codequipo: code || existing?.codequipo,
      fcfGroupId: grpId || existing?.fcfGroupId,
      grupId: grpId || existing?.grupId,
      fcfCompetitionId: compId || existing?.fcfCompetitionId,
      season: selectedSeason,
      avatarDisplayMode: existing?.avatarDisplayMode || 'fullName',
      kits: teamKits
    };

    const playersToSave: Player[] = [];
    if (Array.isArray(teamItem.players) && teamItem.players.length > 0) {
      const existingTeamPlayers = existingPlayersPool.filter(p => p.teamId === targetId);
      for (const p of teamItem.players) {
        const pName = (p.name || p.nombre || '').trim();
        if (!pName) continue;
        const rawPos = p.position || (p.isGoalkeeper ? 'GK' : 'ALA');
        const normalizedPos = normalizePlayerPosition(rawPos);
        const dorsalNum = Number(p.number ?? p.dorsal ?? 0) || 0;
        const idFcf = resolveValidFcfId(p.idFcf || p.idjugador || p.id, pName);

        const existingPlayer = existingTeamPlayers.find(ep =>
          (ep.idFcf && ep.idFcf === idFcf) ||
          ep.name.toLowerCase().trim() === pName.toLowerCase()
        );
        if (existingPlayer) continue;

        const pId = 'p_' + Math.random().toString(36).substr(2, 9);
        const newPlayer: Player = {
          id: pId,
          teamId: targetId,
          originalTeamId: targetId,
          name: pName,
          number: dorsalNum,
          position: normalizedPos,
          status: 'squad',
          isCaptain: false,
          gender: isFem ? 'F' : 'M',
          isFemenino: isFem || undefined,
          idFcf,
          photoUrl: p.photoUrl || generatePlayerAvatarPng(dorsalNum, pName, primaryColor),
          stats: { goals: 0, assists: 0, yellowCards: 0, redCards: 0, fouls: 0, minutesPlayed: 0, matchesPlayed: 0 }
        };
        playersToSave.push(newPlayer);
        existingTeamPlayers.push(newPlayer);
      }
    }

    return { teamToSave, playersToSave, code };
  };

  const handleSaveTeamToClub = async (teamItem: any) => {
    try {
      const [idbTeams, idbPlayers] = await Promise.all([
        localDataService.getAll<Team>('teams'),
        localDataService.getAll<Player>('players'),
      ]);
      const existingTeamsPool = idbTeams.length > 0 ? idbTeams : teams;
      const existingPlayersPool = idbPlayers.length > 0 ? idbPlayers : players;

      const { teamToSave, playersToSave, code } = buildClubTeamAndPlayers(
        teamItem,
        existingTeamsPool,
        existingPlayersPool
      );

      await localDataService.save('teams', teamToSave.id, teamToSave);
      if (playersToSave.length > 0) {
        await localDataService.saveAll('players', playersToSave);
      }

      if (setTeams) {
        setTeams(prev => {
          const mergedMap = new Map<string, Team>(existingTeamsPool.map(t => [t.id, t]));
          prev.forEach(t => { if (!mergedMap.has(t.id)) mergedMap.set(t.id, t); });
          mergedMap.set(teamToSave.id, teamToSave);
          return Array.from(mergedMap.values());
        });
      }
      if (setPlayers && playersToSave.length > 0) {
        setPlayers(prev => {
          const mergedMap = new Map<string, Player>(existingPlayersPool.map(p => [p.id, p]));
          prev.forEach(p => { if (!mergedMap.has(p.id)) mergedMap.set(p.id, p); });
          playersToSave.forEach(p => mergedMap.set(p.id, p));
          return Array.from(mergedMap.values());
        });
      }

      if (code) {
        setImportedTeamCodes(prev => new Set(prev).add(`${selectedSeason}_${code}`));
      }
      setToast?.({ message: `✅ Equipo "${teamToSave.name}" (${teamToSave.category}) guardado en Mi Club`, type: 'success' });
    } catch (e) {
      console.error('Error saving club team:', e);
      setToast?.({ message: 'Error al guardar el equipo en Mi Club', type: 'error' });
    }
  };

  const handleSaveAllClubTeams = async () => {
    const list = fcfDetectedData?.teams || [];
    if (list.length === 0 || isSavingAllTeams) return;
    setIsSavingAllTeams(true);
    try {
      const [idbTeams, idbPlayers] = await Promise.all([
        localDataService.getAll<Team>('teams'),
        localDataService.getAll<Player>('players'),
      ]);
      const workingTeams = [...(idbTeams.length > 0 ? idbTeams : teams)];
      const workingPlayers = [...(idbPlayers.length > 0 ? idbPlayers : players)];
      const teamsToPersist: Team[] = [];
      const playersToPersist: Player[] = [];
      const savedCodes: string[] = [];

      for (const item of list) {
        const { teamToSave, playersToSave, code } = buildClubTeamAndPlayers(item, workingTeams, workingPlayers);
        const existingIdx = workingTeams.findIndex(t => t.id === teamToSave.id);
        if (existingIdx >= 0) workingTeams[existingIdx] = teamToSave;
        else workingTeams.push(teamToSave);
        teamsToPersist.push(teamToSave);

        if (playersToSave.length > 0) {
          workingPlayers.push(...playersToSave);
          playersToPersist.push(...playersToSave);
        }
        if (code) savedCodes.push(`${selectedSeason}_${code}`);
      }

      if (teamsToPersist.length > 0) {
        await localDataService.saveAll('teams', teamsToPersist);
      }
      if (playersToPersist.length > 0) {
        await localDataService.saveAll('players', playersToPersist);
      }

      if (setTeams) {
        setTeams(prev => {
          const mergedMap = new Map<string, Team>(prev.map(t => [t.id, t]));
          workingTeams.forEach(t => mergedMap.set(t.id, t));
          return Array.from(mergedMap.values());
        });
      }
      if (setPlayers && playersToPersist.length > 0) {
        setPlayers(prev => {
          const mergedMap = new Map<string, Player>(prev.map(p => [p.id, p]));
          workingPlayers.forEach(p => mergedMap.set(p.id, p));
          return Array.from(mergedMap.values());
        });
      }

      setImportedTeamCodes(prev => {
        const next = new Set(prev);
        savedCodes.forEach(c => next.add(c));
        return next;
      });

      setToast?.({
        message: `✅ ${teamsToPersist.length} equipos guardados en Mi Club (${selectedSeason})`,
        type: 'success'
      });
    } catch (e) {
      console.error('Error saving all club teams:', e);
      setToast?.({ message: 'Error al guardar todos los equipos del club', type: 'error' });
    } finally {
      setIsSavingAllTeams(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      if (clubProfile && (clubProfile.name || clubProfile.logoUrl || clubProfile.fcfClubCode)) {
        setFormData({
          name: clubProfile.name || '',
          shortName: clubProfile.shortName || '',
          fcfClubCode: clubProfile.fcfClubCode || '',
          fcfClubId: clubProfile.fcfClubId || '',
          fcfGrupId: clubProfile.fcfGrupId || '',
          fcfRealCode: clubProfile.fcfRealCode || '',
          cif: clubProfile.cif || '',
          foundationYear: clubProfile.foundationYear || '',
          delegation: clubProfile.delegation || '',
          province: clubProfile.province || '',
          city: clubProfile.city || '',
          postalCode: clubProfile.postalCode || '',
          address: clubProfile.address || '',
          venue: clubProfile.venue || '',
          phone: clubProfile.phone || '',
          email: clubProfile.email || '',
          web: clubProfile.web || '',
          president: clubProfile.president || '',
          primaryColor: clubProfile.primaryColor || '#10b981',
          secondaryColor: clubProfile.secondaryColor || '#047857',
          logoUrl: clubProfile.logoUrl || '',
          appIconUrl: clubProfile.appIconUrl || '',
          notes: clubProfile.notes || '',
          kits: clubProfile.kits || []
        });
      } else {
        // Find default club name from local teams if any
        const localTeam = teams.find(t => !t.isRival);
        const defaultLogo = localTeam?.logoUrl || '';
        const defaultName = localTeam?.name ? localTeam.name.replace(/\s*-\s*(Escoleta|Prebenjamín|Benjamín|Alevín|Infantil|Cadete|Juvenil|Senior|Femenino|Senior Femenino|Veteranos).*/i, '').trim() : '';
        
        setFormData({
          name: defaultName,
          shortName: getClubShortAlias({ name: defaultName, city: localTeam?.city }),
          fcfClubCode: '',
          fcfRealCode: '',
          cif: '',
          foundationYear: '',
          delegation: '',
          province: localTeam?.province || '',
          city: localTeam?.city || '',
          postalCode: localTeam?.postalCode || '',
          address: localTeam?.streetAddress || '',
          venue: localTeam?.venue || '',
          phone: '',
          email: '',
          web: '',
          president: '',
          primaryColor: localTeam?.primaryColor || '#10b981',
          secondaryColor: localTeam?.secondaryColor || '#047857',
          logoUrl: defaultLogo,
          appIconUrl: defaultLogo,
          notes: '',
          kits: localTeam?.kits || []
        });
      }
      setSearchQuery('');
      setFcfResults({ clubs: [], camps: [] });
      if (initialSearchMode) {
        setShowFcfResults(true);
        const initQ = clubProfile?.name || '';
        if (initQ) {
          setSearchQuery(initQ);
          handleSearchFcf(initQ);
        }
      } else {
        setShowFcfResults(false);
      }
    }
  }, [isOpen, clubProfile, teams, initialSearchMode]);

  useEffect(() => {
    if (!isOpen) return;
    const trimmed = searchQuery.trim();
    if (trimmed.length < 2) return;
    const timer = setTimeout(() => {
      handleSearchFcf(trimmed);
    }, 350);
    return () => clearTimeout(timer);
  }, [searchQuery, isOpen]);

  const handleSearchFcf = async (queryToSearch: string) => {
    const q = queryToSearch.trim();
    if (!q) return;
    setIsSearchingFcf(true);
    setShowFcfResults(true);
    try {
      const results = await searchLiveFCF(q);
      setFcfResults(results);
    } catch (e) {
      console.warn('Error searching FCF for club:', e);
    } finally {
      setIsSearchingFcf(false);
    }
  };

  const handleSelectFcfClub = async (clubItem: any) => {
    setIsSearchingFcf(true);
    try {
      const clubRes = await fetchLiveFCFClub(clubItem.id);
      const info = clubRes?.info || {};
      const people = clubRes?.people || clubRes?.junta || [];
      const teamsList = clubRes?.teams || clubRes?.equips || [];
      const campos = clubRes?.campos || null;
      const kits = normalizeAndSortFcfKits(clubRes?.kits || []);
      const campDetails = clubRes?.campDetails || null;

      setFcfDetectedData({
        people,
        teams: teamsList,
        campos,
        kits,
        campDetails
      });

      let logo = '';
      if (info.FICHERO) {
        const logoClean = info.FICHERO.replace(/^\/+/, '');
        logo = logoClean.startsWith('http')
          ? logoClean
          : `https://files.fcf.cat/escudos/clubes/escudos/${logoClean}`;
      }

      // Catalog match fallback
      const catalogMatch = FCF_CATALAN_CLUBS_DIRECTORY.find(item => {
        const lowerName = (info.NOMBRE || clubItem.name || '').toLowerCase();
        return lowerName.includes(item.name.toLowerCase()) || item.name.toLowerCase().includes(lowerName);
      });

      // Clean city name (prevent numeric INE codes like "17147")
      let resolvedCity = campDetails?.localidad || '';
      if (!resolvedCity && info.LOCALIDAD && !/^\d+$/.test(info.LOCALIDAD)) {
        resolvedCity = info.LOCALIDAD;
      }
      if (!resolvedCity && clubItem.location && !/^\d+$/.test(clubItem.location)) {
        resolvedCity = clubItem.location;
      }
      if (!resolvedCity && catalogMatch?.city) {
        resolvedCity = catalogMatch.city;
      }
      if (!resolvedCity && info.NOMBRE) {
        const match = info.NOMBRE.match(/(?:FUTBOL SALA|FS|CFS|CEFS|CE|CF|CLUB|ESCOLA)\s+([A-ZÀ-ÿ\s]+?)(?:,|$)/i);
        if (match && match[1]) {
          resolvedCity = match[1].replace(/^(DE|DEL|EL|LA|ELS|LES)\s+/i, '').trim();
        }
      }
      if (!resolvedCity) resolvedCity = formData.city || '';

      // Venue / Pavilion resolution
      const venueName = campos?.campo_juego || campDetails?.nombre || catalogMatch?.venue || formData.venue || '';
      const streetAddr = info.DOMICILIO || catalogMatch?.streetAddress || campDetails?.direccion || formData.address || '';
      const postCode = info.CODIGO_POSTAL || campDetails?.codigo_postal || catalogMatch?.postalCode || formData.postalCode || '';
      const provName = info.PROVINCIA || campDetails?.provincia || catalogMatch?.delegation || formData.province || '';
      const delegationName = info.DELEGACION || catalogMatch?.delegation || formData.delegation || '';

      // Contact & President
      const presObj = people.find((p: any) => /president/i.test(p.TIPO || ''));
      const presidentName = presObj?.NOMBRE_PERSONA?.trim() || info.NOMBRE_RESP || (catalogMatch as any)?.president || formData.president || '';
      const phoneVal = info.TELEFONO || [info.TELEFONO_1, info.TELEFONO_2, info.TELEFONO_3].filter(Boolean).join(' / ') || (catalogMatch as any)?.phone || formData.phone || '';
      const emailVal = info.EMAIL || (catalogMatch as any)?.email || formData.email || '';
      const webVal = info.WEB ? (info.WEB.startsWith('http') ? info.WEB : `https://${info.WEB}`) : ((catalogMatch as any)?.web || formData.web || '');

      // Official Colors from FCF Kits
      let primColor = formData.primaryColor;
      let secColor = formData.secondaryColor;
      if (Array.isArray(kits) && kits.length > 0) {
        const orderedKits = normalizeAndSortFcfKits(kits);
        const primaryKit = orderedKits.find((k: any) => k.PRINCIPAL === '1') || orderedKits[0];
        if (primaryKit?.COLOR_CAMISETA1) primColor = primaryKit.COLOR_CAMISETA1;
        if (primaryKit?.COLOR_CAMISETA2 && primaryKit.COLOR_CAMISETA2 !== primaryKit.COLOR_CAMISETA1) {
          secColor = primaryKit.COLOR_CAMISETA2;
        } else if (orderedKits[1]?.COLOR_CAMISETA1) {
          secColor = orderedKits[1].COLOR_CAMISETA1;
        } else if (primaryKit?.COLOR_PANTALON1) {
          secColor = primaryKit.COLOR_PANTALON1;
        }
      }

      // Format Junta Directiva & Federated teams for notes
      let generatedNotes = formData.notes || '';
      if (people.length > 0) {
        const juntaLines = people.map((p: any) => `• ${p.TIPO?.trim()}: ${p.NOMBRE_PERSONA?.trim()}`).join('\n');
        generatedNotes = `📋 Junta Directiva FCF Oficial:\n${juntaLines}`;
      }
      if (teamsList.length > 0) {
        generatedNotes += (generatedNotes ? '\n\n' : '') +
          `⚽ Equipos federados (${teamsList.length}):\n` +
          teamsList.map((t: any) => `• ${t.categoria_nombre || t.nombre_equipo} (${t.letra_equipo || 'A'})`).join('\n');
      }
      if (campos?.campo_juego) {
        generatedNotes += (generatedNotes ? '\n\n' : '') +
          `🏟️ Pista Oficial: ${campos.campo_juego}` +
          (campos.JUGAR_HORARIO ? ` (Horario oficial de partido: ${campos.JUGAR_HORARIO}h)` : '');
      }

      setFormData(prev => ({
        ...prev,
        name: info.NOMBRE || clubItem.name || prev.name,
        shortName: getClubShortAlias({ 
          name: info.NOMBRE || clubItem.name || prev.name, 
          city: resolvedCity 
        }),
        fcfClubCode: String(info.CODCLUB || clubItem.codclub || clubItem.id || ''),
        fcfClubId: String(info.CODIGO_CLUB_REAL || clubItem.id || ''),
        fcfGrupId: String(info.GrupId || ''),
        fcfRealCode: String(info.CODIGO_CLUB_REAL || clubItem.claveAcceso || clubItem.id || ''),
        cif: info.CIF || (catalogMatch as any)?.cif || prev.cif || '',
        foundationYear: info.ANYO_FUNDACION || info.FUNDACION || (catalogMatch as any)?.foundationYear || prev.foundationYear || '',
        delegation: delegationName,
        province: provName,
        city: resolvedCity,
        postalCode: postCode,
        address: streetAddr,
        venue: venueName,
        phone: phoneVal,
        email: emailVal,
        web: webVal,
        president: presidentName,
        primaryColor: primColor,
        secondaryColor: secColor,
        logoUrl: logo || prev.logoUrl,
        appIconUrl: prev.appIconUrl || logo,
        notes: generatedNotes || prev.notes,
        kits: (kits && kits.length > 0) ? mergeIncomingAndExistingKits(kits, prev.kits) : (prev.kits || [])
      }));

      setShowFcfResults(false);
    } catch (err) {
      console.error('Error fetching FCF club details:', err);
    } finally {
      setIsSearchingFcf(false);
    }
  };

  const handleClearFields = () => {
    setFormData({
      name: '',
      shortName: '',
      fcfClubCode: '',
      fcfRealCode: '',
      cif: '',
      foundationYear: '',
      delegation: '',
      province: '',
      city: '',
      postalCode: '',
      address: '',
      venue: '',
      phone: '',
      email: '',
      web: '',
      president: '',
      primaryColor: '#10b981',
      secondaryColor: '#047857',
      logoUrl: '',
      appIconUrl: '',
      notes: ''
    });
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>, target: 'logo' | 'appIcon') => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const downscaled = await downscaleImageBeforeCrop(file, 800);
      setCropTarget(target);
      setCropSrc(downscaled);
    } catch (err) {
      console.error('Error pre-processing image:', err);
    }
    if (e.target) e.target.value = '';
  };

  const handleApplyCroppedImage = async (croppedDataUrl: string) => {
    setCropSrc(null);
    if (cropTarget === 'logo') {
      setFormData(prev => ({
        ...prev,
        logoUrl: croppedDataUrl,
        appIconUrl: prev.appIconUrl ? prev.appIconUrl : croppedDataUrl
      }));
    } else {
      setFormData(prev => ({
        ...prev,
        appIconUrl: croppedDataUrl
      }));
      // Update PWA manifest cache immediately
      await updatePWAIconCacheAndManifest(croppedDataUrl);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      const updatedProfile: ClubProfile = {
        ...formData,
        name: formData.name.trim(),
        updatedAt: new Date().toISOString()
      };
      await onSaveClubProfile(updatedProfile, applyToTeams);
      onClose();
    } catch (err) {
      console.error('Error saving club profile:', err);
    } finally {
      setIsSaving(false);
    }
  };

  if (!isOpen) return null;

  return (
    <>
      <div className="fixed inset-0 z-[650] flex items-center justify-center p-3 sm:p-5 bg-black/85 backdrop-blur-md animate-in fade-in duration-200">
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 15 }}
          className="bg-zinc-950 border border-white/10 rounded-3xl w-full max-w-2xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden"
        >
          {/* Header */}
          <div className="p-4 sm:p-5 border-b border-white/10 bg-zinc-900/80 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-amber-500/10 border border-amber-500/25 flex items-center justify-center text-amber-400 shrink-0">
                <Building2 className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-base sm:text-lg font-black text-white tracking-wide">
                    Datos del Club
                  </h2>
                  {formData.fcfClubCode && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                      FCF {formData.fcfClubCode}
                    </span>
                  )}
                </div>
                <p className="text-xs text-zinc-400">
                  Ficha oficial, registro informático y personalización de la app
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-2 rounded-xl text-zinc-400 hover:text-white hover:bg-white/10 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* FCF Live Search Banner */}
          <div className="p-3 sm:p-4 bg-gradient-to-r from-zinc-900 via-zinc-900/90 to-zinc-950 border-b border-white/10 shrink-0 space-y-2.5">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
              <div className="flex items-center gap-2 flex-1">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleSearchFcf(searchQuery);
                      }
                    }}
                    placeholder="Buscar club en la FCF (ej. Ripoll, Porqueres, Canet...)"
                    className="w-full bg-black/60 border border-white/10 rounded-xl pl-9 pr-3 py-2 text-xs text-white placeholder:text-zinc-500 focus:border-emerald-500 outline-none"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => handleSearchFcf(searchQuery || formData.name)}
                  disabled={isSearchingFcf}
                  className="px-3.5 py-2 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-black text-xs rounded-xl flex items-center gap-1.5 transition-all shrink-0 active:scale-95 shadow-md disabled:opacity-50"
                >
                  {isSearchingFcf ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5 text-emerald-200" />
                  )}
                  <span>Buscar FCF</span>
                </button>
              </div>

              <button
                type="button"
                onClick={handleClearFields}
                className="px-3 py-1.5 bg-zinc-800/80 hover:bg-zinc-700 text-zinc-300 hover:text-white rounded-xl text-xs font-bold border border-white/10 transition-colors flex items-center justify-center gap-1 shrink-0"
                title="Dejar campos en blanco para definir manualmente"
              >
                <RefreshCw className="w-3 h-3 text-zinc-400" />
                <span>Limpiar campos</span>
              </button>
            </div>

            {/* FCF Search Results Dropdown / Panel */}
            <AnimatePresence>
              {showFcfResults && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  className="bg-black/90 border border-emerald-500/30 rounded-2xl p-3 space-y-2 max-h-48 overflow-y-auto custom-scrollbar"
                >
                  <div className="flex items-center justify-between text-[11px] font-bold text-emerald-400">
                    <span>Resultados oficiales encontrados en la FCF:</span>
                    <button
                      type="button"
                      onClick={() => setShowFcfResults(false)}
                      className="text-zinc-400 hover:text-white"
                    >
                      Cerrar
                    </button>
                  </div>

                  {fcfResults.clubs.length === 0 && !isSearchingFcf ? (
                    <p className="text-xs text-zinc-500 italic py-2 text-center">
                      No se encontraron clubes con ese nombre. Prueba con otra palabra clave.
                    </p>
                  ) : (
                    <div className="space-y-1.5">
                      {fcfResults.clubs.map((c) => (
                        <button
                          key={`FCF_CLUB_RES_${c.id}`}
                          type="button"
                          onClick={() => handleSelectFcfClub(c)}
                          className="w-full text-left p-2.5 rounded-xl bg-zinc-900/80 hover:bg-emerald-500/20 border border-white/5 hover:border-emerald-500/40 flex items-center justify-between gap-3 transition-colors group cursor-pointer"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <Shield className="w-4 h-4 text-emerald-400 shrink-0" />
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-white group-hover:text-emerald-300 truncate">
                                {c.name}
                              </p>
                              <p className="text-[10px] text-zinc-400">
                                Código: <span className="text-emerald-400 font-mono">{c.id}</span>
                                {c.location && ` • Delegación: ${c.location}`}
                              </p>
                            </div>
                          </div>
                          <span className="px-2.5 py-1 bg-emerald-500/20 text-emerald-300 rounded-lg text-[10px] font-black shrink-0 flex items-center gap-1 group-hover:bg-emerald-500 group-hover:text-black transition-colors">
                            <span>Importar</span>
                            <ChevronRight className="w-3 h-3" />
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Navigation Tabs */}
          <div className="flex border-b border-white/10 bg-zinc-900/50 px-4 gap-2 shrink-0 overflow-x-auto">
            <button
              type="button"
              onClick={() => setActiveTab('info')}
              className={cn(
                "py-3 px-3 text-xs font-black border-b-2 transition-all shrink-0 flex items-center gap-1.5",
                activeTab === 'info'
                  ? "border-emerald-500 text-emerald-400 bg-emerald-500/5"
                  : "border-transparent text-zinc-400 hover:text-white"
              )}
            >
              <Building2 className="w-3.5 h-3.5" />
              <span>Identificación</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('location')}
              className={cn(
                "py-3 px-3 text-xs font-black border-b-2 transition-all shrink-0 flex items-center gap-1.5",
                activeTab === 'location'
                  ? "border-emerald-500 text-emerald-400 bg-emerald-500/5"
                  : "border-transparent text-zinc-400 hover:text-white"
              )}
            >
              <MapPin className="w-3.5 h-3.5" />
              <span>Sede y Pista</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('contact')}
              className={cn(
                "py-3 px-3 text-xs font-black border-b-2 transition-all shrink-0 flex items-center gap-1.5",
                activeTab === 'contact'
                  ? "border-emerald-500 text-emerald-400 bg-emerald-500/5"
                  : "border-transparent text-zinc-400 hover:text-white"
              )}
            >
              <Phone className="w-3.5 h-3.5" />
              <span>Contacto y Directiva</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('branding')}
              className={cn(
                "py-3 px-3 text-xs font-black border-b-2 transition-all shrink-0 flex items-center gap-1.5",
                activeTab === 'branding'
                  ? "border-emerald-500 text-emerald-400 bg-emerald-500/5"
                  : "border-transparent text-zinc-400 hover:text-white"
              )}
            >
              <Palette className="w-3.5 h-3.5" />
              <span>Escudo y App</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('kits')}
              className={cn(
                "py-3 px-3 text-xs font-black border-b-2 transition-all shrink-0 flex items-center gap-1.5",
                activeTab === 'kits'
                  ? "border-emerald-500 text-emerald-400 bg-emerald-500/5"
                  : "border-transparent text-zinc-400 hover:text-white"
              )}
            >
              <Shirt className="w-3.5 h-3.5" />
              <span>Equipaciones</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('teams')}
              className={cn(
                "py-3 px-3 text-xs font-black border-b-2 transition-all shrink-0 flex items-center gap-1.5",
                activeTab === 'teams'
                  ? "border-emerald-500 text-emerald-400 bg-emerald-500/5"
                  : "border-transparent text-zinc-400 hover:text-white"
              )}
            >
              <Users className="w-3.5 h-3.5" />
              <span>Equipos Federados</span>
              {fcfDetectedData?.teams && fcfDetectedData.teams.length > 0 && (
                <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-emerald-500/20 text-emerald-300 font-bold">
                  {fcfDetectedData.teams.length}
                </span>
              )}
            </button>
          </div>

          {/* Form Content */}
          <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-hidden">
            <div className="p-4 sm:p-6 overflow-y-auto space-y-4 flex-1 custom-scrollbar">
              {/* TAB 1: IDENTIFICACIÓN */}
              {activeTab === 'info' && (
                <div className="space-y-4 animate-in fade-in duration-150">
                  <div className="space-y-1.5">
                    <label className="text-xs font-black uppercase tracking-wider text-zinc-400 flex items-center justify-between">
                      <span>Nombre Oficial del Club *</span>
                      <span className="text-[10px] text-zinc-500 font-normal">Obligatorio</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      placeholder="Ej. Escola Futbol Sala Ripoll, Club"
                      className="w-full bg-black/50 border border-white/10 rounded-xl p-3 text-white font-bold focus:border-emerald-500 outline-none text-sm"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <label className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                        Nombre Corto / Siglas / Alias
                      </label>
                      <input
                        type="text"
                        value={formData.shortName || ''}
                        onChange={(e) => setFormData({ ...formData, shortName: e.target.value })}
                        placeholder="Ej. EFS Ripoll"
                        className="w-full bg-black/50 border border-white/10 rounded-xl p-2.5 text-white text-xs focus:border-emerald-500 outline-none"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                        CIF / NIF del Club
                      </label>
                      <input
                        type="text"
                        value={formData.cif || ''}
                        onChange={(e) => setFormData({ ...formData, cif: e.target.value })}
                        placeholder="Ej. G-17XXXXXX"
                        className="w-full bg-black/50 border border-white/10 rounded-xl p-2.5 text-white text-xs focus:border-emerald-500 outline-none font-mono"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="space-y-1.5">
                      <label className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                        Código Club FCF
                      </label>
                      <input
                        type="text"
                        value={formData.fcfClubCode || ''}
                        onChange={(e) => setFormData({ ...formData, fcfClubCode: e.target.value })}
                        placeholder="Ej. 15788"
                        className="w-full bg-black/50 border border-white/10 rounded-xl p-2.5 text-white text-xs focus:border-emerald-500 outline-none font-mono"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                        Código Real FCF
                      </label>
                      <input
                        type="text"
                        value={formData.fcfRealCode || ''}
                        onChange={(e) => setFormData({ ...formData, fcfRealCode: e.target.value })}
                        placeholder="Ej. 42000224"
                        className="w-full bg-black/50 border border-white/10 rounded-xl p-2.5 text-white text-xs focus:border-emerald-500 outline-none font-mono"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                        Año de Fundación
                      </label>
                      <input
                        type="text"
                        value={formData.foundationYear || ''}
                        onChange={(e) => setFormData({ ...formData, foundationYear: e.target.value })}
                        placeholder="Ej. 2004"
                        className="w-full bg-black/50 border border-white/10 rounded-xl p-2.5 text-white text-xs focus:border-emerald-500 outline-none"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                      Observaciones o Notas Informáticas
                    </label>
                    <textarea
                      rows={2}
                      value={formData.notes || ''}
                      onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                      placeholder="Anotaciones internas del club, número de registro federativo, etc."
                      className="w-full bg-black/50 border border-white/10 rounded-xl p-2.5 text-white text-xs focus:border-emerald-500 outline-none resize-none"
                    />
                  </div>
                </div>
              )}

              {/* TAB 2: SEDE Y PISTA */}
              {activeTab === 'location' && (
                <div className="space-y-4 animate-in fade-in duration-150">
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Pabellón / Pista Habitual del Club</span>
                    </label>
                    <input
                      type="text"
                      value={formData.venue || ''}
                      onChange={(e) => setFormData({ ...formData, venue: e.target.value })}
                      placeholder="Ej. Pavelló Municipal de l'Avellaneda"
                      className="w-full bg-black/50 border border-white/10 rounded-xl p-3 text-white font-bold focus:border-emerald-500 outline-none text-sm"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                      Domicilio Social / Dirección
                    </label>
                    <input
                      type="text"
                      value={formData.address || ''}
                      onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                      placeholder="Ej. Ronda Mas d'en Bosch, s/n"
                      className="w-full bg-black/50 border border-white/10 rounded-xl p-2.5 text-white text-xs focus:border-emerald-500 outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="space-y-1.5">
                      <label className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                        Localidad / Municipio
                      </label>
                      <input
                        type="text"
                        value={formData.city || ''}
                        onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                        placeholder="Ej. Ripoll"
                        className="w-full bg-black/50 border border-white/10 rounded-xl p-2.5 text-white text-xs focus:border-emerald-500 outline-none"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                        Código Postal
                      </label>
                      <input
                        type="text"
                        value={formData.postalCode || ''}
                        onChange={(e) => setFormData({ ...formData, postalCode: e.target.value })}
                        placeholder="Ej. 17500"
                        className="w-full bg-black/50 border border-white/10 rounded-xl p-2.5 text-white text-xs focus:border-emerald-500 outline-none font-mono"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                        Provincia
                      </label>
                      <input
                        type="text"
                        value={formData.province || ''}
                        onChange={(e) => setFormData({ ...formData, province: e.target.value })}
                        placeholder="Ej. Girona"
                        className="w-full bg-black/50 border border-white/10 rounded-xl p-2.5 text-white text-xs focus:border-emerald-500 outline-none"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                      Delegación Territorial FCF
                    </label>
                    <input
                      type="text"
                      value={formData.delegation || ''}
                      onChange={(e) => setFormData({ ...formData, delegation: e.target.value })}
                      placeholder="Ej. DELEGACIÓ GIRONA"
                      className="w-full bg-black/50 border border-white/10 rounded-xl p-2.5 text-white text-xs focus:border-emerald-500 outline-none"
                    />
                  </div>
                </div>
              )}

              {/* TAB 3: CONTACTO Y DIRECTIVA */}
              {activeTab === 'contact' && (
                <div className="space-y-4 animate-in fade-in duration-150">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <label className="text-xs font-bold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
                        <Phone className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Teléfono de Contacto</span>
                      </label>
                      <input
                        type="tel"
                        value={formData.phone || ''}
                        onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                        placeholder="Ej. 600 00 00 00"
                        className="w-full bg-black/50 border border-white/10 rounded-xl p-2.5 text-white text-xs focus:border-emerald-500 outline-none"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-bold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
                        <Mail className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Correo Electrónico Oficial</span>
                      </label>
                      <input
                        type="email"
                        value={formData.email || ''}
                        onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                        placeholder="Ej. info@efsripoll.cat"
                        className="w-full bg-black/50 border border-white/10 rounded-xl p-2.5 text-white text-xs focus:border-emerald-500 outline-none"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-bold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
                      <Globe className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Sitio Web / Redes Oficiales</span>
                    </label>
                    <input
                      type="text"
                      value={formData.web || ''}
                      onChange={(e) => setFormData({ ...formData, web: e.target.value })}
                      placeholder="Ej. https://www.efsripoll.cat"
                      className="w-full bg-black/50 border border-white/10 rounded-xl p-2.5 text-white text-xs focus:border-emerald-500 outline-none"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-bold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
                      <User className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Presidente / Responsable Legal</span>
                    </label>
                    <input
                      type="text"
                      value={formData.president || ''}
                      onChange={(e) => setFormData({ ...formData, president: e.target.value })}
                      placeholder="Ej. Joan Puig i Ferrer"
                      className="w-full bg-black/50 border border-white/10 rounded-xl p-2.5 text-white text-xs focus:border-emerald-500 outline-none"
                    />
                  </div>
                </div>
              )}

              {/* TAB 4: ESCUDO Y APP */}
              {activeTab === 'branding' && (
                <div className="space-y-5 animate-in fade-in duration-150">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {/* Escudo Oficial del Club */}
                    <div className="p-4 bg-black/40 rounded-2xl border border-white/10 flex flex-col items-center gap-3 text-center">
                      <span className="text-xs font-black text-white uppercase tracking-wider">
                        Escudo Oficial del Club
                      </span>
                      <div className="w-24 h-24 rounded-2xl bg-zinc-900 border border-white/10 flex items-center justify-center p-1 overflow-hidden shadow-inner">
                        {formData.logoUrl ? (
                          <img src={formData.logoUrl} alt="Escudo Club" className="w-full h-full object-contain" />
                        ) : (
                          <Shield className="w-10 h-10 text-zinc-600" />
                        )}
                      </div>
                      <div className="flex gap-2 w-full">
                        <label className="flex-1 text-[11px] font-bold text-white bg-zinc-800 hover:bg-zinc-700 border border-white/10 py-2 rounded-xl flex items-center justify-center gap-1 cursor-pointer transition-colors shadow-sm">
                          <Upload className="w-3.5 h-3.5 text-emerald-400" />
                          <span>Subir Escudo</span>
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => handleFileUpload(e, 'logo')}
                          />
                        </label>
                        {formData.logoUrl && (
                          <button
                            type="button"
                            onClick={() => setFormData({ ...formData, logoUrl: '' })}
                            className="p-2 text-red-400 hover:bg-red-500/20 border border-red-500/20 rounded-xl transition-colors"
                            title="Eliminar escudo"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Imagen para la App del Club */}
                    <div className="p-4 bg-black/40 rounded-2xl border border-emerald-500/20 flex flex-col items-center gap-3 text-center">
                      <div className="flex items-center gap-1.5">
                        <Smartphone className="w-3.5 h-3.5 text-emerald-400" />
                        <span className="text-xs font-black text-emerald-300 uppercase tracking-wider">
                          Imagen para la App del Club
                        </span>
                      </div>
                      <div className="w-24 h-24 rounded-2xl bg-zinc-900 border border-emerald-500/30 flex items-center justify-center p-1 overflow-hidden shadow-inner relative group">
                        {formData.appIconUrl || formData.logoUrl ? (
                          <img
                            src={formData.appIconUrl || formData.logoUrl}
                            alt="Icono App"
                            className="w-full h-full object-contain rounded-xl"
                          />
                        ) : (
                          <Smartphone className="w-10 h-10 text-zinc-600" />
                        )}
                      </div>
                      <div className="flex gap-2 w-full">
                        <label className="flex-1 text-[11px] font-bold text-white bg-emerald-600 hover:bg-emerald-500 py-2 rounded-xl flex items-center justify-center gap-1 cursor-pointer transition-colors shadow-sm">
                          <Upload className="w-3.5 h-3.5" />
                          <span>Subir para App</span>
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => handleFileUpload(e, 'appIcon')}
                          />
                        </label>
                        {formData.logoUrl && formData.logoUrl !== formData.appIconUrl && (
                          <button
                            type="button"
                            onClick={() => setFormData({ ...formData, appIconUrl: formData.logoUrl })}
                            className="px-2 py-1 text-[10px] font-bold text-emerald-300 bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/30 rounded-xl transition-colors"
                            title="Usar mismo escudo para la app"
                          >
                            Copiar Escudo
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Colores Representativos */}
                  <div className="p-4 bg-black/30 rounded-2xl border border-white/5 space-y-3">
                    <p className="text-xs font-bold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
                      <Palette className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Colores Oficiales del Club</span>
                    </p>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="text-[11px] text-zinc-400">Color Primario</label>
                        <div className="flex items-center gap-2">
                          <input
                            type="color"
                            value={formData.primaryColor || '#10b981'}
                            onChange={(e) => setFormData({ ...formData, primaryColor: e.target.value })}
                            className="w-9 h-9 rounded-xl border border-white/10 bg-transparent cursor-pointer"
                          />
                          <span className="font-mono text-xs text-white uppercase">{formData.primaryColor}</span>
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-[11px] text-zinc-400">Color Secundario</label>
                        <div className="flex items-center gap-2">
                          <input
                            type="color"
                            value={formData.secondaryColor || '#047857'}
                            onChange={(e) => setFormData({ ...formData, secondaryColor: e.target.value })}
                            className="w-9 h-9 rounded-xl border border-white/10 bg-transparent cursor-pointer"
                          />
                          <span className="font-mono text-xs text-white uppercase">{formData.secondaryColor}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 4B: EQUIPACIONES DEL CLUB */}
              {activeTab === 'kits' && (() => {
                const orderedClubKits = normalizeAndSortFcfKits(
                  (formData.kits && formData.kits.length > 0) ? formData.kits : (fcfDetectedData?.kits || [])
                );
                const slot1 = orderedClubKits.find(k => String(k.PRINCIPAL) === '1') || orderedClubKits[0] || {
                  PRINCIPAL: '1',
                  NOMBRE_CAMISETA: '1ª Equipación',
                  COLOR_CAMISETA1: formData.primaryColor || '#00FF00',
                  COLOR_CAMISETA2: formData.secondaryColor || '#FFFFFF',
                  COLOR_PANTALON1: formData.primaryColor || '#00FF00',
                  COLOR_MEDIAS1: formData.primaryColor || '#00FF00',
                  pattern: 'sash'
                };
                const slot2Existing = orderedClubKits.find(k => String(k.PRINCIPAL) === '2' || String(k.PRINCIPAL) === '0') || orderedClubKits[1];
                const slot2 = slot2Existing || {
                  PRINCIPAL: '2',
                  NOMBRE_CAMISETA: '2ª Equipación',
                  COLOR_CAMISETA1: '#FFFFFF',
                  COLOR_CAMISETA2: formData.primaryColor || '#00FF00',
                  COLOR_PANTALON1: '#FFFFFF',
                  COLOR_MEDIAS1: '#FFFFFF',
                  pattern: 'sash'
                };

                const updateClubKitSlot = (slotIdx: 0 | 1, patch: Record<string, any>) => {
                  const baseSlot = slotIdx === 0 ? slot1 : slot2;
                  const updatedSlot = {
                    ...baseSlot,
                    ...patch,
                    PRINCIPAL: slotIdx === 0 ? '1' : '2',
                    isUserCustomized: true
                  };
                  const nextKits = slotIdx === 0
                    ? [updatedSlot, ...(slot2Existing ? [slot2Existing] : [])]
                    : [slot1, updatedSlot];
                  setFormData(prev => ({
                    ...prev,
                    kits: normalizeAndSortFcfKits(nextKits)
                  }));
                };

                return (
                  <div className="space-y-4 animate-in fade-in duration-150">
                    <div className="p-3.5 rounded-2xl bg-zinc-900/70 border border-white/10 text-xs text-zinc-300 space-y-1">
                      <p className="font-bold text-white flex items-center gap-1.5">
                        <Shirt className="w-4 h-4 text-emerald-400 shrink-0" />
                        <span>Equipaciones Oficiales y Alternativa del Club</span>
                      </p>
                      <p className="text-[11px] text-zinc-400 leading-relaxed">
                        {slot1?.COD_EQUIPACION && !slot2Existing?.COD_EQUIPACION
                          ? `La FCF solo tiene registrada la 1ª equipación (#${slot1.COD_EQUIPACION}). Puedes configurar aquí la 2ª equipación del club y se conservará automáticamente aunque sincronices con la FCF.`
                          : 'Configura la 1ª y 2ª equipación del club. Se aplicarán a tus equipos y se respetarán en futuras sincronizaciones FCF.'}
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {[
                        { idx: 0 as const, label: '1ª Equipación (Principal)', kit: slot1, exists: true },
                        { idx: 1 as const, label: '2ª Equipación (Alternativa)', kit: slot2, exists: Boolean(slot2Existing) }
                      ].map(({ idx, label, kit, exists }) => {
                        const pattern = mapFcfKitPattern(kit);
                        return (
                          <div key={idx} className="p-4 rounded-2xl bg-black/40 border border-white/10 space-y-3">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[11px] font-black uppercase tracking-wider text-emerald-400">
                                {label}
                              </span>
                              {kit.COD_EQUIPACION ? (
                                <span className="px-2 py-0.5 rounded text-[9px] font-mono font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                                  FCF #{kit.COD_EQUIPACION}
                                </span>
                              ) : exists ? (
                                <span className="px-2 py-0.5 rounded text-[9px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30">
                                  Configuración Club
                                </span>
                              ) : (
                                <span className="px-2 py-0.5 rounded text-[9px] font-bold bg-zinc-800 text-zinc-400">
                                  Sin definir en FCF
                                </span>
                              )}
                            </div>

                            <div className="flex items-center justify-center gap-3 py-2 bg-zinc-900/60 rounded-xl border border-white/5">
                              <KitIcon
                                type="shirt"
                                color1={kit.COLOR_CAMISETA1 || '#FFFFFF'}
                                color2={kit.COLOR_CAMISETA2}
                                pattern={pattern}
                                className="w-14 h-14"
                              />
                              <KitIcon
                                type="shorts"
                                color1={kit.COLOR_PANTALON1 || kit.COLOR_CAMISETA1 || '#FFFFFF'}
                                color2={kit.COLOR_PANTALON2}
                                className="w-11 h-11"
                              />
                              <KitIcon
                                type="socks"
                                color1={kit.COLOR_MEDIAS1 || kit.COLOR_CAMISETA1 || '#FFFFFF'}
                                color2={kit.COLOR_MEDIAS2}
                                className="w-10 h-10"
                              />
                            </div>

                            {idx === 1 && !exists ? (
                              <div className="space-y-2">
                                <button
                                  type="button"
                                  onClick={() => updateClubKitSlot(1, {
                                    NOMBRE_CAMISETA: '2ª Equipación (Blanca c/ Franja Verde)',
                                    COLOR_CAMISETA1: '#FFFFFF',
                                    COLOR_CAMISETA2: '#00FF00',
                                    COLOR_PANTALON1: '#FFFFFF',
                                    COLOR_PANTALON2: '#00FF00',
                                    COLOR_MEDIAS1: '#FFFFFF',
                                    COLOR_MEDIAS2: '#00FF00',
                                    pattern: 'sash',
                                    isCustomPattern: true
                                  })}
                                  className="w-full py-2 px-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black font-black text-xs transition-colors cursor-pointer"
                                >
                                  Activar 2ª Blanca c/ Franja Verde
                                </button>
                              </div>
                            ) : (
                              <div className="space-y-2.5">
                                <div className="grid grid-cols-3 gap-2">
                                  <label className="space-y-1 block">
                                    <span className="text-[10px] text-zinc-400 block">Camiseta 1</span>
                                    <input
                                      type="color"
                                      value={kit.COLOR_CAMISETA1 || '#FFFFFF'}
                                      onChange={(e) => updateClubKitSlot(idx, { COLOR_CAMISETA1: e.target.value.toUpperCase() })}
                                      className="w-full h-8 rounded-lg border border-white/10 bg-transparent cursor-pointer"
                                    />
                                  </label>
                                  <label className="space-y-1 block">
                                    <span className="text-[10px] text-zinc-400 block">Franja / Det.</span>
                                    <input
                                      type="color"
                                      value={kit.COLOR_CAMISETA2 || kit.COLOR_CAMISETA1 || '#00FF00'}
                                      onChange={(e) => updateClubKitSlot(idx, { COLOR_CAMISETA2: e.target.value.toUpperCase() })}
                                      className="w-full h-8 rounded-lg border border-white/10 bg-transparent cursor-pointer"
                                    />
                                  </label>
                                  <label className="space-y-1 block">
                                    <span className="text-[10px] text-zinc-400 block">Pantalón/Med.</span>
                                    <input
                                      type="color"
                                      value={kit.COLOR_PANTALON1 || '#FFFFFF'}
                                      onChange={(e) => updateClubKitSlot(idx, {
                                        COLOR_PANTALON1: e.target.value.toUpperCase(),
                                        COLOR_MEDIAS1: e.target.value.toUpperCase()
                                      })}
                                      className="w-full h-8 rounded-lg border border-white/10 bg-transparent cursor-pointer"
                                    />
                                  </label>
                                </div>

                                <div className="grid grid-cols-6 gap-1">
                                  {([
                                    { id: 'solid', label: 'Liso' },
                                    { id: 'sash', label: 'Banda' },
                                    { id: 'diagonal', label: 'Diag' },
                                    { id: 'stripes', label: 'Rayas' },
                                    { id: 'horizontal', label: 'Horiz' },
                                    { id: 'halves', label: 'Mitad' }
                                  ] as { id: KitPattern; label: string }[]).map((p) => (
                                    <button
                                      key={p.id}
                                      type="button"
                                      onClick={() => updateClubKitSlot(idx, { pattern: p.id, isCustomPattern: true })}
                                      className={cn(
                                        "py-1.5 rounded-lg text-[9px] font-black uppercase border transition-all cursor-pointer",
                                        pattern === p.id
                                          ? "bg-emerald-500 text-black border-emerald-400"
                                          : "bg-zinc-900 text-zinc-400 border-white/5 hover:text-white"
                                      )}
                                    >
                                      {p.label}
                                    </button>
                                  ))}
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}

              {/* TAB 5: EQUIPOS FEDERADOS */}
              {activeTab === 'teams' && (
                <div className="space-y-4 animate-in fade-in duration-150">
                  <div className="flex items-center justify-between pb-2 border-b border-white/10 gap-2 flex-wrap">
                    <div>
                      <h4 className="text-xs font-black uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
                        <Users className="w-4 h-4 text-emerald-400" />
                        <span>Equipos Oficiales Federados FCF</span>
                      </h4>
                      <p className="text-[11px] text-zinc-400">
                        Equipos vinculados a este club con sus identificadores oficiales (ID Club, ID Equipo e ID Grupo)
                      </p>
                    </div>
                    {fcfDetectedData?.teams && fcfDetectedData.teams.length > 0 && (
                      <button
                        type="button"
                        onClick={handleSaveAllClubTeams}
                        disabled={isSavingAllTeams}
                        className="px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-black font-black text-xs flex items-center gap-1.5 transition-all shadow-md active:scale-95 cursor-pointer shrink-0"
                      >
                        {isSavingAllTeams ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Check className="w-3.5 h-3.5 stroke-[3]" />
                        )}
                        <span>{isSavingAllTeams ? 'Guardando...' : `Guardar Todos en Mi Club (${selectedSeason})`}</span>
                      </button>
                    )}
                  </div>

                  {/* Season Selector for Historical and Current Teams */}
                  <div className="flex items-center gap-1.5 p-1 bg-zinc-900/80 rounded-xl border border-white/5 overflow-x-auto custom-scrollbar">
                    <span className="text-[10px] uppercase font-bold text-zinc-400 px-2 shrink-0">Temporada:</span>
                    {['2026-2027', '2025-2026', '2024-2025', '2023-2024', '2022-2023'].map(season => (
                      <button
                        key={season}
                        type="button"
                        onClick={() => handleSeasonChange(season)}
                        className={cn(
                          "px-2.5 py-1 rounded-lg text-xs font-bold transition-all shrink-0 cursor-pointer",
                          selectedSeason === season
                            ? "bg-emerald-500 text-black shadow"
                            : "text-zinc-400 hover:text-white hover:bg-zinc-800"
                        )}
                      >
                        {season === '2026-2027' ? `${season} (Actual)` : season}
                      </button>
                    ))}
                  </div>

                  {loadingTeams ? (
                    <div className="py-12 flex flex-col items-center justify-center gap-3 text-zinc-400">
                      <Loader2 className="w-6 h-6 animate-spin text-emerald-400" />
                      <span className="text-xs font-bold">Cargando equipos del club desde FCF...</span>
                    </div>
                  ) : (!fcfDetectedData?.teams || fcfDetectedData.teams.length === 0) ? (
                    <div className="py-10 text-center space-y-3 bg-black/20 rounded-2xl border border-white/5">
                      <Users className="w-8 h-8 text-zinc-600 mx-auto" />
                      <p className="text-xs text-zinc-400 font-bold">No se detectaron equipos federados en este momento</p>
                      <button
                        type="button"
                        onClick={() => {
                          const clubIdToFetch = formData.fcfClubCode || formData.fcfClubId || '15788';
                          setLoadingTeams(true);
                          fetchLiveFCFClub(clubIdToFetch)
                            .then(res => {
                              if (res?.teams) {
                                setFcfDetectedData(prev => ({
                                  people: res.people || prev?.people || [],
                                  teams: res.teams || [],
                                  campos: res.campos || prev?.campos,
                                  kits: res.kits || prev?.kits || [],
                                  campDetails: res.campDetails || prev?.campDetails
                                }));
                              }
                            })
                            .finally(() => setLoadingTeams(false));
                        }}
                        className="px-3 py-1.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-white text-xs font-bold transition-colors inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <RefreshCw className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Consultar Equipos en FCF</span>
                      </button>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-96 overflow-y-auto pr-1 custom-scrollbar">
                      {fcfDetectedData.teams.map((tItem: any, idx: number) => {
                        const code = String(tItem.codequipo || tItem.id || '');
                        const name = tItem.nombre_equipo || tItem.nombre || tItem.name || 'Equipo';
                        const cat = tItem.categoria_nombre || tItem.category || '';
                        const grp = tItem.grupId || tItem.codGrupo || (tItem.realGroups && tItem.realGroups[0]?.grupId) || '';
                        const isImported = importedTeamCodes.has(`${selectedSeason}_${code}`) || teams.some(t => !t.isRival && (t.fcfTeamId === code || t.codequipo === code) && (t.season || '2026-2027') === selectedSeason);

                        return (
                          <div
                            key={`club_fed_team_${code}_${idx}`}
                            className="p-3 bg-black/40 rounded-2xl border border-white/10 flex flex-col justify-between gap-2.5 shadow-sm"
                          >
                            <div className="flex items-start gap-2.5">
                              <div className="w-10 h-10 rounded-xl bg-zinc-900 border border-white/10 flex items-center justify-center p-1 shrink-0">
                                {formData.logoUrl ? (
                                  <img src={formData.logoUrl} alt="Escudo" className="w-full h-full object-contain" />
                                ) : (
                                  <Shield className="w-5 h-5 text-emerald-400" />
                                )}
                              </div>
                              <div className="min-w-0 flex-1">
                                <h5 className="text-xs font-black text-white truncate" title={name}>
                                  {name}
                                </h5>
                                {cat && (
                                  <p className="text-[10px] text-zinc-400 font-bold truncate">
                                    {cat}
                                  </p>
                                )}
                                <div className="flex flex-wrap gap-1 mt-1.5">
                                  <span className="px-1.5 py-0.2 rounded text-[9px] font-mono font-bold bg-amber-500/10 text-amber-300 border border-amber-500/20">
                                    Club: {formData.fcfClubCode || formData.fcfClubId || '15788'}
                                  </span>
                                  {code && (
                                    <span className="px-1.5 py-0.2 rounded text-[9px] font-mono font-bold bg-emerald-500/10 text-emerald-300 border border-emerald-500/20">
                                      Eq: {code}
                                    </span>
                                  )}
                                  {grp && (
                                    <span className="px-1.5 py-0.2 rounded text-[9px] font-mono font-bold bg-blue-500/10 text-blue-300 border border-blue-500/20">
                                      Grp: {grp}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={() => handleSaveTeamToClub(tItem)}
                              className={cn(
                                "w-full py-1.5 px-2.5 rounded-xl font-black text-[11px] flex items-center justify-center gap-1.5 transition-all cursor-pointer",
                                isImported
                                  ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                                  : "bg-emerald-500 hover:bg-emerald-400 text-black shadow-md shadow-emerald-500/20 active:scale-95"
                              )}
                            >
                              {isImported ? (
                                <>
                                  <Check className="w-3.5 h-3.5 stroke-[3]" />
                                  <span>Guardado en Mis Equipos</span>
                                </>
                              ) : (
                                <>
                                  <Users className="w-3.5 h-3.5" />
                                  <span>Guardar en Mis Equipos</span>
                                </>
                              )}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Footer with Apply to Local Teams Checkbox & Save */}
            <div className="p-4 sm:p-5 border-t border-white/10 bg-zinc-950 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 shrink-0">
              <label className="flex items-center gap-2 text-xs text-zinc-300 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={applyToTeams}
                  onChange={(e) => setApplyToTeams(e.target.checked)}
                  className="w-4 h-4 rounded text-emerald-500 focus:ring-0 focus:outline-none accent-emerald-500"
                />
                <span>Sincronizar escudo, sede y equipaciones con los equipos de mi club</span>
              </label>

              <div className="flex items-center gap-2 justify-end">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 font-bold rounded-xl text-xs transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-5 py-2 bg-emerald-500 hover:bg-emerald-400 text-black font-black rounded-xl text-xs shadow-lg shadow-emerald-500/20 transition-all active:scale-95 flex items-center gap-1.5 disabled:opacity-50"
                >
                  {isSaving ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Guardando...</span>
                    </>
                  ) : (
                    <>
                      <Check className="w-4 h-4 stroke-[3]" />
                      <span>Guardar Datos del Club</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </form>
        </motion.div>
      </div>

      {/* Image Crop Modal */}
      {cropSrc && (
        <ImageCropModal
          isOpen={!!cropSrc}
          imageSrc={cropSrc}
          title={cropTarget === 'logo' ? 'Ajustar Escudo del Club' : 'Ajustar Imagen para la App'}
          initialCropShape="round"
          onCancel={() => setCropSrc(null)}
          onCropComplete={handleApplyCroppedImage}
        />
      )}
    </>
  );
};
