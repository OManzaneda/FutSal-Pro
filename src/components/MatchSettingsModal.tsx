import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Minus, Plus, MapPin, Calendar, Clock, Users, Loader2, Trophy, Shield, Info, FileText, Layers, ChevronDown, Check, ArrowRightLeft, ExternalLink, Compass, Copy, Search, Building2, Sparkles, CheckCircle2, AlertTriangle } from 'lucide-react';
import { TeamCustomSelect } from './TeamCustomSelect';
import { cn } from '../lib/utils';

import { MatchSettings, Team, Match, MatchEventType, Competition, getTeamFullLabel, formatTeamLocation, getGoogleMapsUrl, DEFAULT_TEAM_CATEGORIES, buildCategoryFilterOptions, doesCompetitionMatchCategoryFilter } from '../types';
import { getGoogleLocationFromCoords, getSimulatedGPS, isCoordinatesString, parseCoordinates, formatCoordinates, parseCoordinatesString, resolveMapsLinkOrQuery, extractLocationInfoFromMapsInput, searchSportsVenues, ResolvedPlaceInfo } from '../lib/googleMaps';

interface MatchSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  matchSettings: MatchSettings;
  setMatchSettings: (settings: MatchSettings) => void;
  onSave: (updates: Partial<Match>) => void;
  onStart?: (updates: Partial<Match>) => void;
  t: (key: string) => string;
  teams: Team[];
  match: Match | null;
  competitions: Competition[];
  eventIconSettings?: Record<string, { iconName: string; iconColor: string; bgColor: string }>;
  onOpenLoanModal?: (targetTeamId: string) => void;
  onUpdateTeam?: (teamId: string, teamUpdates: Partial<Team>) => Promise<void> | void;
}

export const MatchSettingsModal: React.FC<MatchSettingsModalProps> = ({
  isOpen,
  onClose,
  matchSettings,
  setMatchSettings,
  onSave,
  onStart,
  t,
  teams,
  match,
  competitions,
  eventIconSettings,
  onOpenLoanModal,
  onUpdateTeam
}) => {
  const [updates, setUpdates] = useState<Partial<Match>>({});
  const [localTeamAId, setLocalTeamAId] = useState<string>('');
  const [localTeamBId, setLocalTeamBId] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [isGettingLocation, setIsGettingLocation] = useState(false);
  const [isGettingGoogleLocation, setIsGettingGoogleLocation] = useState(false);
  const [locationErrorMessage, setLocationErrorMessage] = useState<string | null>(null);
  const [locationSuccessMessage, setLocationSuccessMessage] = useState<string | null>(null);
  const [lastLocationData, setLastLocationData] = useState<{ lat: number; lng: number; venue?: string; streetAddress?: string; city?: string } | null>(null);
  const [isSavingToTeam, setIsSavingToTeam] = useState(false);
  const [copiedCoords, setCopiedCoords] = useState(false);

  // Quick Venue Finder states
  const [showVenueFinder, setShowVenueFinder] = useState(false);
  const [showFCFCatalogModal, setShowFCFCatalogModal] = useState(false);
  const [venueSearchQuery, setVenueSearchQuery] = useState('');
  const [venueSearchResults, setVenueSearchResults] = useState<ResolvedPlaceInfo[]>([]);
  const [isSearchingVenueFinder, setIsSearchingVenueFinder] = useState(false);

  // Manual finish overlay state
  const [showFinishDialog, setShowFinishDialog] = useState(false);
  const [finishScoreA, setFinishScoreA] = useState<number>(0);
  const [finishScoreB, setFinishScoreB] = useState<number>(0);

  const handleSearchVenuesModal = async (queryToSearch?: string) => {
    const term = (queryToSearch || venueSearchQuery || '').trim();
    if (!term) return;
    setIsSearchingVenueFinder(true);
    try {
      const res = await searchSportsVenues(term);
      setVenueSearchResults(res);
      if (res.length === 0) {
        // Try resolving as a direct link or coords
        const resolved = await resolveMapsLinkOrQuery(term);
        if (resolved) {
          setVenueSearchResults([resolved]);
        }
      }
    } catch (e) {
      console.error(e);
    } finally {
      setIsSearchingVenueFinder(false);
    }
  };

  const handleSelectVenueFromFinder = (v: ResolvedPlaceInfo) => {
    handleUpdate('latitude', v.latitude);
    handleUpdate('longitude', v.longitude);
    handleUpdate('coordinates', v.coordinates || formatCoordinates(v.latitude, v.longitude));
    handleUpdate('location', v.venue + (v.city ? ` (${v.city})` : ''));
    setLastLocationData({
      lat: v.latitude,
      lng: v.longitude,
      venue: v.venue,
      streetAddress: v.streetAddress,
      city: v.city
    });
    setLocationSuccessMessage(`✅ Pista seleccionada: ${v.venue}`);
    setTimeout(() => setLocationSuccessMessage(null), 4000);
    setShowVenueFinder(false);
  };

  const handleCoordinatesChange = async (val: string) => {
    handleUpdate('coordinates', val);
    if (!val.trim()) return;

    // Check if input is a Google Maps link or coordinates
    try {
      const resolved = await resolveMapsLinkOrQuery(val);
      if (resolved) {
        handleUpdate('latitude', resolved.latitude);
        handleUpdate('longitude', resolved.longitude);
        handleUpdate('coordinates', resolved.coordinates || formatCoordinates(resolved.latitude, resolved.longitude));
        if (!updates.location || isCoordinatesString(updates.location)) {
          handleUpdate('location', resolved.venue + (resolved.city ? ` (${resolved.city})` : ''));
        }
        setLastLocationData({
          lat: resolved.latitude,
          lng: resolved.longitude,
          venue: resolved.venue,
          streetAddress: resolved.streetAddress,
          city: resolved.city
        });
        setLocationSuccessMessage(`✅ Maps detectado: ${resolved.venue}${resolved.city ? ` (${resolved.city})` : ''}`);
        setTimeout(() => setLocationSuccessMessage(null), 4000);
        return;
      }
    } catch (e) {}

    const parsed = parseCoordinatesString(val);
    if (parsed) {
      handleUpdate('latitude', parsed.latitude);
      handleUpdate('longitude', parsed.longitude);
      setLastLocationData(prev => ({
        lat: parsed.latitude,
        lng: parsed.longitude,
        venue: prev?.venue || updates.location,
        streetAddress: prev?.streetAddress,
        city: prev?.city
      }));
      if (!updates.location?.trim() || isCoordinatesString(updates.location)) {
        getGoogleLocationFromCoords(parsed.latitude, parsed.longitude).then(res => {
          const name = (!isCoordinatesString(res.shortLocation) && res.shortLocation)
            || (!isCoordinatesString(res.buildingOrPointOfInterest) && res.buildingOrPointOfInterest)
            || (!isCoordinatesString(res.formattedAddress) && res.formattedAddress)
            || '';
          if (name) {
            handleUpdate('location', name);
          }
        }).catch(() => {});
      }
    }
  };

  const handleLocationInputChange = async (val: string) => {
    handleUpdate('location', val);
    if (!val.trim()) return;

    // Check if user pasted a Maps URL or coords into location field
    const extracted = extractLocationInfoFromMapsInput(val);
    if (extracted.isUrl || extracted.latitude != null) {
      try {
        const resolved = await resolveMapsLinkOrQuery(val);
        if (resolved) {
          handleUpdate('latitude', resolved.latitude);
          handleUpdate('longitude', resolved.longitude);
          handleUpdate('coordinates', resolved.coordinates || formatCoordinates(resolved.longitude, resolved.latitude));
          handleUpdate('location', resolved.venue + (resolved.city ? ` (${resolved.city})` : ''));
          setLastLocationData({
            lat: resolved.latitude,
            lng: resolved.longitude,
            venue: resolved.venue,
            streetAddress: resolved.streetAddress,
            city: resolved.city
          });
          setLocationSuccessMessage(`✅ Maps detectado: ${resolved.venue}${resolved.city ? ` (${resolved.city})` : ''}`);
          setTimeout(() => setLocationSuccessMessage(null), 4000);
          return;
        }
      } catch (e) {}
    }
  };

  // Colores establecidos en Ajustes Generales (Iconos y Colores de Eventos -> TEAMS)
  const resolvedEventIconSettings = React.useMemo(() => {
    if (eventIconSettings && Object.keys(eventIconSettings).length > 0) {
      return eventIconSettings;
    }
    try {
      const saved = localStorage.getItem('futsal_event_icons');
      return saved ? JSON.parse(saved) : {};
    } catch (e) {
      return {};
    }
  }, [eventIconSettings]);

  const localColor = resolvedEventIconSettings?.['MY_TEAM']?.iconColor || '#3b82f6'; // Azul por defecto de Ajustes Generales
  const visitorColor = resolvedEventIconSettings?.['RIVAL_TEAM']?.iconColor || '#ef4444'; // Rojo por defecto de Ajustes Generales

  const getTeamCategory = (team?: Team | null): string => {
    if (!team) return '';
    if (team.category) return team.category;
    const matchCat = team.name.match(/(Escoleta|Prebenjamín|Benjamín|Alevín|Infantil|Cadete|Juvenil|Senior|Femenino|Senior Femenino|Veteranos)/i);
    return matchCat ? matchCat[1] : '';
  };

  const availableCategories = React.useMemo(() => {
    const catsSet = new Set<string>();
    DEFAULT_TEAM_CATEGORIES.forEach(c => catsSet.add(c));
    teams.forEach(t => {
      const cat = getTeamCategory(t);
      if (cat) catsSet.add(cat);
    });
    return Array.from(catsSet);
  }, [teams]);

  const getLocation = () => {
    if (!navigator.geolocation) {
      setLocationErrorMessage(t('geoNotSupported'));
      setTimeout(() => setLocationErrorMessage(null), 3000);
      return;
    }

    setIsGettingLocation(true);
    
    const options = {
      timeout: 15000,
      maximumAge: 0,
      enableHighAccuracy: true
    };

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const { latitude, longitude } = position.coords;
        console.log("GPS Position received:", latitude, longitude);
        try {
          // Reverse geocoding using Nominatim (free, no API key required)
          const response = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}&zoom=18&addressdetails=1`);
          if (!response.ok) throw new Error(`Nominatim failed: ${response.statusText}`);
          const data = await response.json();
          let locationText = '';
          if (data && data.display_name) {
            const addr = data.address || {};
            const poi = addr.building || addr.sports_centre || addr.leisure || addr.amenity || addr.stadium || '';
            const road = addr.road || addr.pedestrian || addr.footway || '';
            const town = addr.city || addr.town || addr.village || addr.municipality || addr.suburb || '';
            let parts: string[] = [];
            if (poi) parts.push(poi);
            if (road && (!poi || !poi.toLowerCase().includes(road.toLowerCase()))) parts.push(road);
            if (town && !parts.some(p => p.toLowerCase().includes(town.toLowerCase()))) parts.push(town);
            locationText = parts.length > 0 ? parts.join(', ') : data.display_name.split(',').slice(0, 2).join(', ').trim();
          }

          if (!locationText || isCoordinatesString(locationText)) {
            try {
              const gRes = await getGoogleLocationFromCoords(latitude, longitude);
              if (gRes.shortLocation && !isCoordinatesString(gRes.shortLocation)) {
                locationText = gRes.shortLocation;
              } else if (gRes.buildingOrPointOfInterest && !isCoordinatesString(gRes.buildingOrPointOfInterest)) {
                locationText = gRes.buildingOrPointOfInterest;
              }
            } catch (e) {
              console.warn("Fallback geocoding failed, continuing anyway:", e);
            }
          }

          if (!locationText || isCoordinatesString(locationText)) {
            locationText = venueSuggestion || selectedTeamA?.venue || selectedTeamA?.city || selectedTeamA?.name || '';
          }

          if (locationText && !isCoordinatesString(locationText)) {
            handleUpdate('location', locationText);
            const coordsStr = formatCoordinates(latitude, longitude);
            handleUpdate('coordinates', coordsStr);
            handleUpdate('latitude', latitude);
            handleUpdate('longitude', longitude);
            setLastLocationData({
              lat: latitude,
              lng: longitude,
              venue: locationText,
              city: selectedTeamA?.city
            });
            setLocationSuccessMessage(`📍 Ubicación detectada: ${locationText}`);
            setTimeout(() => setLocationSuccessMessage(null), 4000);
          } else {
            const coordsStr = formatCoordinates(latitude, longitude);
            handleUpdate('coordinates', coordsStr);
            handleUpdate('latitude', latitude);
            handleUpdate('longitude', longitude);
            setLocationErrorMessage('No se pudo determinar el nombre del lugar');
            setTimeout(() => setLocationErrorMessage(null), 4000);
          }
        } catch (error) {
          console.error("Reverse geocoding error in GPS button:", error);
          const fallback = venueSuggestion || selectedTeamA?.venue || selectedTeamA?.city || selectedTeamA?.name || '';
          if (fallback && !isCoordinatesString(fallback)) {
            handleUpdate('location', fallback);
          }
          setLocationErrorMessage('Error al obtener el texto de la ubicación');
          setTimeout(() => setLocationErrorMessage(null), 4000);
        } finally {
          setIsGettingLocation(false);
        }
      },
      (error) => {
        console.error("Geolocation error:", error);
        setIsGettingLocation(false);
        let msg = t('geoError');
        if (error.code === error.PERMISSION_DENIED) {
          msg = t('geoDenied');
        } else if (error.code === error.TIMEOUT) {
          msg = t('geoError');
        }
        setLocationErrorMessage(msg);
        setTimeout(() => setLocationErrorMessage(null), 5000);
      },
      options
    );
  };

  const getGoogleLocation = () => {
    const simulated = getSimulatedGPS();
    if (simulated.enabled) {
      setIsGettingGoogleLocation(true);
      (async () => {
        try {
          const latitude = simulated.latitude;
          const longitude = simulated.longitude;
          const res = await getGoogleLocationFromCoords(latitude, longitude);
          
          let locText = '';
          if (simulated.locationName && !isCoordinatesString(simulated.locationName)) {
            locText = simulated.locationName;
          } else if (res.buildingOrPointOfInterest && !isCoordinatesString(res.buildingOrPointOfInterest)) {
            locText = res.locality && !res.buildingOrPointOfInterest.includes(res.locality)
              ? `${res.buildingOrPointOfInterest}, ${res.locality}`
              : res.buildingOrPointOfInterest;
          } else if (res.shortLocation && !isCoordinatesString(res.shortLocation)) {
            locText = res.shortLocation;
          } else if (res.formattedAddress && !isCoordinatesString(res.formattedAddress)) {
            locText = res.formattedAddress;
          } else {
            locText = venueSuggestion || selectedTeamA?.venue || selectedTeamA?.city || selectedTeamA?.name || '';
          }

          if (locText && !isCoordinatesString(locText)) {
            handleUpdate('location', locText);
            const coordsStr = formatCoordinates(latitude, longitude);
            handleUpdate('coordinates', coordsStr);
            handleUpdate('latitude', latitude);
            handleUpdate('longitude', longitude);
            setLastLocationData({
              lat: latitude,
              lng: longitude,
              venue: res.buildingOrPointOfInterest || locText,
              streetAddress: res.streetAddress,
              city: res.locality
            });
            setLocationSuccessMessage(`📍 [Simulador GPS]: ${locText}`);
            setTimeout(() => setLocationSuccessMessage(null), 5000);
          } else {
            const coordsStr = formatCoordinates(latitude, longitude);
            handleUpdate('coordinates', coordsStr);
            handleUpdate('latitude', latitude);
            handleUpdate('longitude', longitude);
          }
        } catch (error) {
          console.error("Simulated GPS error:", error);
          if (simulated.locationName && !isCoordinatesString(simulated.locationName)) {
            handleUpdate('location', simulated.locationName);
          }
        } finally {
          setIsGettingGoogleLocation(false);
        }
      })();
      return;
    }

    if (!navigator.geolocation) {
      setLocationErrorMessage(t('geoNotSupported'));
      setTimeout(() => setLocationErrorMessage(null), 3000);
      return;
    }

    setIsGettingGoogleLocation(true);

    const options = {
      timeout: 15000,
      maximumAge: 0,
      enableHighAccuracy: true
    };

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const { latitude, longitude } = position.coords;
        try {
          const res = await getGoogleLocationFromCoords(latitude, longitude);
          let locText = '';
          if (res.buildingOrPointOfInterest && !isCoordinatesString(res.buildingOrPointOfInterest)) {
            locText = res.locality && !res.buildingOrPointOfInterest.includes(res.locality)
              ? `${res.buildingOrPointOfInterest}, ${res.locality}`
              : res.buildingOrPointOfInterest;
          } else if (res.shortLocation && !isCoordinatesString(res.shortLocation)) {
            locText = res.shortLocation;
          } else if (res.formattedAddress && !isCoordinatesString(res.formattedAddress)) {
            locText = res.formattedAddress;
          }

          if (!locText || isCoordinatesString(locText)) {
            try {
              const nomRes = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}&zoom=18&addressdetails=1`);
              const nomData = await nomRes.json();
              if (nomData && nomData.display_name) {
                const a = nomData.address || {};
                const poi = a.building || a.sports_centre || a.leisure || a.amenity || a.stadium || '';
                const road = a.road || a.pedestrian || '';
                const town = a.city || a.town || a.village || a.municipality || '';
                let parts: string[] = [];
                if (poi) parts.push(poi);
                if (road && (!poi || !poi.toLowerCase().includes(road.toLowerCase()))) parts.push(road);
                if (town && !parts.some(p => p.toLowerCase().includes(town.toLowerCase()))) parts.push(town);
                locText = parts.length > 0 ? parts.join(', ') : nomData.display_name.split(',').slice(0, 2).join(', ').trim();
              }
            } catch (e) {}
          }

          if (!locText || isCoordinatesString(locText)) {
            locText = venueSuggestion || selectedTeamA?.venue || selectedTeamA?.city || selectedTeamA?.name || '';
          }

          if (locText && !isCoordinatesString(locText)) {
            handleUpdate('location', locText);
            const coordsStr = formatCoordinates(latitude, longitude);
            handleUpdate('coordinates', coordsStr);
            handleUpdate('latitude', latitude);
            handleUpdate('longitude', longitude);
            setLastLocationData({
              lat: latitude,
              lng: longitude,
              venue: res.buildingOrPointOfInterest || locText,
              streetAddress: res.streetAddress,
              city: res.locality
            });
            setLocationSuccessMessage(`📍 Detectado con Google Maps: ${locText}`);
            setTimeout(() => setLocationSuccessMessage(null), 5000);
          } else {
            const coordsStr = formatCoordinates(latitude, longitude);
            handleUpdate('coordinates', coordsStr);
            handleUpdate('latitude', latitude);
            handleUpdate('longitude', longitude);
            setLocationErrorMessage('No se pudo determinar el nombre del lugar');
            setTimeout(() => setLocationErrorMessage(null), 4000);
          }
        } catch (error) {
          console.error("Google Maps geolocation error:", error);
          const fallback = venueSuggestion || selectedTeamA?.venue || selectedTeamA?.city || selectedTeamA?.name || '';
          if (fallback && !isCoordinatesString(fallback)) {
            handleUpdate('location', fallback);
          }
          setLocationErrorMessage('Error al obtener la ubicación');
          setTimeout(() => setLocationErrorMessage(null), 4000);
        } finally {
          setIsGettingGoogleLocation(false);
        }
      },
      (error) => {
        console.error("Geolocation error:", error);
        setIsGettingGoogleLocation(false);
        let msg = t('geoError');
        if (error.code === error.PERMISSION_DENIED) {
          msg = t('geoDenied');
        } else if (error.code === error.TIMEOUT) {
          msg = t('geoError');
        }
        setLocationErrorMessage(msg);
        setTimeout(() => setLocationErrorMessage(null), 5000);
      },
      options
    );
  };

  React.useEffect(() => {
    if (isOpen) {
      if (match) {
        const teamA = teams.find(t => t.id === match.teamAId);
        const teamB = teams.find(t => t.id === match.teamBId);
        const catA = getTeamCategory(teamA);
        const catB = getTeamCategory(teamB);
        setSelectedCategory(catA || catB || 'ALL');

        let initialLoc = match.location || '';
        // Si la ubicación son coordenadas, convertirla al texto legible de la sede/ciudad
        if (isCoordinatesString(initialLoc)) {
          const parsed = parseCoordinates(initialLoc);
          const sim = getSimulatedGPS();
          const simName = sim.locationName && !isCoordinatesString(sim.locationName) ? sim.locationName : '';
          const teamLoc = formatTeamLocation(teamA) || formatTeamLocation(teamB);

          // Buscar si algún equipo en memoria coincide con las coordenadas
          const matchingTeam = parsed ? teams.find(t =>
            t.latitude && t.longitude &&
            Math.abs(t.latitude - parsed.latitude) < 0.005 &&
            Math.abs(t.longitude - parsed.longitude) < 0.005
          ) : null;
          const matchingLoc = matchingTeam ? formatTeamLocation(matchingTeam) : '';

          initialLoc = matchingLoc || teamLoc || simName || '';

          // Resolver en segundo plano la dirección textual exacta
          if (parsed) {
            getGoogleLocationFromCoords(parsed.latitude, parsed.longitude).then(res => {
              const text = (!isCoordinatesString(res.shortLocation) && res.shortLocation)
                || (!isCoordinatesString(res.buildingOrPointOfInterest) && res.buildingOrPointOfInterest)
                || (!isCoordinatesString(res.formattedAddress) && res.formattedAddress)
                || '';
              if (text) {
                setUpdates(prev => ({ ...prev, location: text }));
              }
            }).catch(() => {});
          }
        }

        let initCoords = match.coordinates || '';
        if (!initCoords && match.longitude != null && match.latitude != null) {
          initCoords = formatCoordinates(match.latitude, match.longitude);
        }
        if (!initCoords && isCoordinatesString(match.location)) {
          const parsedOld = parseCoordinates(match.location);
          if (parsedOld) {
            initCoords = formatCoordinates(parsedOld.latitude, parsedOld.longitude);
          }
        }
        if (!initCoords && teamA?.longitude != null && teamA?.latitude != null) {
          initCoords = teamA.coordinates || formatCoordinates(teamA.latitude, teamA.longitude);
        }

        const initKickoff = match.time || '';

        setUpdates({
          eventType: match.eventType,
          eventTitle: match.eventTitle,
          competitionId: match.competitionId,
          date: match.date,
          time: initKickoff,
          convocationTime: undefined,
          location: initialLoc,
          coordinates: initCoords,
          latitude: match.latitude ?? teamA?.latitude,
          longitude: match.longitude ?? teamA?.longitude,
          referee: match.referee,
          coachingStaff: match.coachingStaff,
          notes: match.notes,
          isMyTeamLocal: match.isMyTeamLocal,
          scoreA: match.scoreA,
          scoreB: match.scoreB,
          avatarDisplayMode: match.avatarDisplayMode,
        });
        setLocalTeamAId(match.teamAId);
        setLocalTeamBId(match.teamBId);
      } else {
        // Default values for new match
        const localTeams = teams.filter(t => !t.isRival);
        const initialTeamAId = (matchSettings.teamAId && localTeams.some(t => t.id === matchSettings.teamAId))
          ? matchSettings.teamAId 
          : (localTeams[0]?.id || teams[0]?.id || '');
        const initialTeamBId = (matchSettings.teamBId && matchSettings.teamBId !== initialTeamAId)
          ? matchSettings.teamBId 
          : (teams.find(t => t.id !== initialTeamAId)?.id || '');
        setLocalTeamAId(initialTeamAId);
        setLocalTeamBId(initialTeamBId);
        const initialTeam = teams.find(t => t.id === initialTeamAId);
        const initialCat = getTeamCategory(initialTeam);
        setSelectedCategory(initialCat || 'ALL');
        const defaultLoc = formatTeamLocation(initialTeam);
        const defaultCoords = initialTeam?.coordinates || (initialTeam?.longitude != null && initialTeam?.latitude != null ? formatCoordinates(initialTeam.latitude, initialTeam.longitude) : '');
        setUpdates({
          date: new Date().toISOString().split('T')[0],
          isMyTeamLocal: true,
          location: isCoordinatesString(defaultLoc) ? '' : defaultLoc,
          coordinates: defaultCoords,
          latitude: initialTeam?.latitude,
          longitude: initialTeam?.longitude,
        });
      }
    }
  }, [isOpen]); // Only run when modal opens

  const handleUpdate = (field: keyof Match, value: any) => {
    setUpdates(prev => ({ ...prev, [field]: value }));
  };

  const isMyTeamA = updates.isMyTeamLocal !== false;
  const isMyTeamB = updates.isMyTeamLocal === false;

  const filteredTeams = React.useMemo(() => {
    if (!selectedCategory || selectedCategory === 'ALL' || selectedCategory === 'Sin categoría') {
      return teams;
    }
    return teams.filter(team => {
      const cat = getTeamCategory(team);
      return cat.toLowerCase() === selectedCategory.toLowerCase() || 
             team.name.toLowerCase().includes(selectedCategory.toLowerCase());
    });
  }, [teams, selectedCategory]);

  const teamAOptions = isMyTeamA ? filteredTeams.filter(t => !t.isRival) : filteredTeams;
  const teamBOptions = isMyTeamB ? filteredTeams.filter(t => !t.isRival) : filteredTeams;

  const selectedTeamA = teams.find(t => t.id === localTeamAId);
  const selectedTeamB = teams.find(t => t.id === localTeamBId);
  // La ubicación o campo debe ser siempre la del equipo local (Team A)
  const venueSuggestion = formatTeamLocation(selectedTeamA);

  const myTeam = isMyTeamA 
    ? selectedTeamA 
    : selectedTeamB;

  const categoryFilterOptions = React.useMemo(() => {
    return buildCategoryFilterOptions(teams, t, competitions);
  }, [teams, t, competitions]);

  const filteredCompetitions = React.useMemo(() => {
    if (!Array.isArray(competitions)) return [];

    let activeCat = selectedCategory;
    if (!activeCat || activeCat === 'ALL' || activeCat === 'Sin categoría') {
      const teamA = teams.find(t => t.id === localTeamAId);
      const teamB = teams.find(t => t.id === localTeamBId);
      activeCat = getTeamCategory(teamA) || getTeamCategory(teamB) || 'ALL';
    }

    if (!activeCat || activeCat === 'ALL' || activeCat === 'Sin categoría') {
      return competitions;
    }

    const matchingOpt = categoryFilterOptions.find(o => 
      o.category.toLowerCase() === activeCat.toLowerCase() || 
      o.id.toLowerCase() === activeCat.toLowerCase() ||
      o.label.toLowerCase() === activeCat.toLowerCase()
    );
    const filterId = matchingOpt ? matchingOpt.id : `cat:${activeCat}`;

    const filtered = competitions.filter(comp => {
      return doesCompetitionMatchCategoryFilter(comp, filterId, categoryFilterOptions, teams);
    });

    if (updates.competitionId) {
      const currentComp = competitions.find(c => c.id === updates.competitionId);
      if (currentComp && !filtered.some(c => c.id === currentComp.id)) {
        return [currentComp, ...filtered];
      }
    }

    return filtered;
  }, [competitions, selectedCategory, localTeamAId, localTeamBId, teams, categoryFilterOptions, updates.competitionId]);

  const handleCategoryChange = (newCat: string) => {
    setSelectedCategory(newCat);
    if (!newCat || newCat === 'ALL' || newCat === 'Sin categoría') {
      return;
    }

    const matchingTeams = teams.filter(t => {
      const cat = getTeamCategory(t);
      return cat.toLowerCase() === newCat.toLowerCase() || t.name.toLowerCase().includes(newCat.toLowerCase());
    });

    const matchingLocal = matchingTeams.filter(t => !t.isRival);
    const matchingRivals = matchingTeams.filter(t => t.isRival);

    const currentTeamA = teams.find(t => t.id === localTeamAId);
    const teamAMatches = currentTeamA && (
      getTeamCategory(currentTeamA).toLowerCase() === newCat.toLowerCase() || 
      currentTeamA.name.toLowerCase().includes(newCat.toLowerCase())
    );

    const currentTeamB = teams.find(t => t.id === localTeamBId);
    const teamBMatches = currentTeamB && (
      getTeamCategory(currentTeamB).toLowerCase() === newCat.toLowerCase() || 
      currentTeamB.name.toLowerCase().includes(newCat.toLowerCase())
    );

    let newTeamAId = localTeamAId;
    let newTeamBId = localTeamBId;

    if (isMyTeamA) {
      if (!teamAMatches) {
        newTeamAId = matchingLocal[0]?.id || matchingTeams[0]?.id || '';
      }
      if (!teamBMatches || newTeamBId === newTeamAId) {
        newTeamBId = matchingRivals[0]?.id || matchingTeams.find(t => t.id !== newTeamAId)?.id || '';
      }
    } else {
      if (!teamBMatches) {
        newTeamBId = matchingLocal[0]?.id || matchingTeams[0]?.id || '';
      }
      if (!teamAMatches || newTeamAId === newTeamBId) {
        newTeamAId = matchingRivals[0]?.id || matchingTeams.find(t => t.id !== newTeamBId)?.id || '';
      }
    }

    const updatesToSettings: Partial<MatchSettings> = {};
    if (newTeamAId && newTeamAId !== localTeamAId) {
      setLocalTeamAId(newTeamAId);
      updatesToSettings.teamAId = newTeamAId;
    }
    if (newTeamBId && newTeamBId !== localTeamBId) {
      setLocalTeamBId(newTeamBId);
      updatesToSettings.teamBId = newTeamBId;
    }
    if (Object.keys(updatesToSettings).length > 0) {
      setMatchSettings({ ...matchSettings, ...updatesToSettings });
    }
  };

  // Auto-detect and pre-select rival team based on my team's category
  React.useEffect(() => {
    if (!myTeam || !isOpen) return;
    const myCat = getTeamCategory(myTeam);
    if (!myCat) return;
    const currentRivalId = isMyTeamA ? localTeamBId : localTeamAId;
    const currentRival = teams.find(t => t.id === currentRivalId);
    const currentRivalCat = getTeamCategory(currentRival);

    if (!currentRival || (currentRivalCat !== myCat && !currentRival.name.toLowerCase().includes(myCat.toLowerCase()))) {
      const matchingRival = teams.find(t => 
        t.isRival && (getTeamCategory(t) === myCat || t.name.toLowerCase().includes(myCat.toLowerCase()))
      );
      if (matchingRival && matchingRival.id !== currentRivalId) {
        if (isMyTeamA) {
          setLocalTeamBId(matchingRival.id);
          setMatchSettings({ ...matchSettings, teamBId: matchingRival.id });
        } else {
          setLocalTeamAId(matchingRival.id);
          setMatchSettings({ ...matchSettings, teamAId: matchingRival.id });
        }
      }
    }
  }, [myTeam?.id, myTeam?.category, isMyTeamA, isOpen]);

  const teamA = teams.find(t => t.id === localTeamAId);
  const teamB = teams.find(t => t.id === localTeamBId);

  return (
    <>
      <AnimatePresence>
        {isOpen && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[200] w-full h-[100dvh] bg-zinc-950 text-white flex flex-col overflow-hidden"
          >
            {/* 1. Header de la página (Título arriba del todo) */}
            <div className="w-full bg-zinc-950 border-b border-white/10 px-4 sm:px-8 py-3.5 flex justify-between items-center shrink-0 z-20">
              <div className="flex items-center gap-3">
                <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 shadow-sm shadow-emerald-500/50" />
                <h2 className="text-xl sm:text-2xl font-black text-white tracking-tight">{t('matchSettings')}</h2>
              </div>
              <button 
                type="button"
                onClick={onClose}
                className="p-2 hover:bg-white/10 rounded-full text-zinc-400 hover:text-white transition-colors cursor-pointer"
                title={t('close') || 'Cerrar'}
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            {/* 2. Selector de categorías debajo del título */}
            <div className="w-full bg-zinc-900/90 border-b border-white/10 px-4 sm:px-8 py-2.5 flex items-center justify-between gap-3 shrink-0 z-10 backdrop-blur-md">
              <div className="flex items-center gap-2 flex-1 min-w-0 max-w-xl">
                <Layers className="w-4 h-4 text-emerald-400 shrink-0" />
                <span className="text-[11px] font-bold text-zinc-400 uppercase tracking-wider shrink-0">Categoría:</span>
                <div className="relative inline-flex items-center flex-1 min-w-0">
                  <select
                    value={selectedCategory}
                    onChange={(e) => handleCategoryChange(e.target.value)}
                    className="bg-transparent text-emerald-400 font-black text-sm outline-none cursor-pointer border-0 p-0 pr-6 focus:ring-0 appearance-none w-full truncate"
                  >
                    <option value="ALL" className="bg-zinc-900 text-white">Todas las categorías (Sin filtro)</option>
                    {availableCategories.map(cat => (
                      <option key={cat} value={cat} className="bg-zinc-900 text-white">
                        {cat}
                      </option>
                    ))}
                  </select>
                  <span className="absolute right-0 pointer-events-none text-zinc-400 text-xs">▼</span>
                </div>
              </div>
              {selectedCategory !== 'ALL' && selectedCategory !== 'Sin categoría' && (
                <span className="text-[10px] px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 font-bold shrink-0 border border-emerald-500/30">
                  {filteredTeams.length} {filteredTeams.length === 1 ? 'equipo' : 'equipos'}
                </span>
              )}
            </div>

            {/* 2.1 Selector de competición debajo del de categorías con el mismo formato */}
            <div className="w-full bg-zinc-900/70 border-b border-white/10 px-4 sm:px-8 py-2.5 flex items-center justify-between gap-3 shrink-0 z-10 backdrop-blur-md">
              <div className="flex items-center gap-2 flex-1 min-w-0 max-w-xl">
                <Trophy className="w-4 h-4 text-amber-400 shrink-0" />
                <span className="text-[11px] font-bold text-zinc-400 uppercase tracking-wider shrink-0">Competición:</span>
                <div className="relative inline-flex items-center flex-1 min-w-0">
                  <select
                    value={updates.competitionId || ''}
                    onChange={(e) => handleUpdate('competitionId', e.target.value)}
                    className="bg-transparent text-amber-400 font-black text-sm outline-none cursor-pointer border-0 p-0 pr-6 focus:ring-0 appearance-none w-full truncate"
                  >
                    <option value="" className="bg-zinc-900 text-white">Sin competición asignada (Amistoso / Libre)</option>
                    {filteredCompetitions.map(comp => (
                      <option key={comp.id} value={comp.id} className="bg-zinc-900 text-white">
                        {comp.name}
                      </option>
                    ))}
                  </select>
                  <span className="absolute right-0 pointer-events-none text-zinc-400 text-xs">▼</span>
                </div>
              </div>
              {updates.competitionId ? (
                <span className="text-[10px] px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-400 font-bold shrink-0 border border-amber-500/30 truncate max-w-[150px] sm:max-w-[200px]">
                  {competitions.find(c => c.id === updates.competitionId)?.name || 'Competición'}
                </span>
              ) : (
                <div className="flex items-center gap-1 bg-zinc-950/80 p-0.5 rounded-lg border border-white/10 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleUpdate('eventType', 'AMISTOSO')}
                    className={cn(
                      'px-2 py-0.5 rounded-md text-[10px] font-black transition-all cursor-pointer',
                      updates.eventType !== 'LIGA' && updates.eventType !== 'CAMPEONATO'
                        ? 'bg-sky-500 text-black'
                        : 'text-zinc-400 hover:text-white'
                    )}
                  >
                    Amistoso
                  </button>
                  <button
                    type="button"
                    onClick={() => handleUpdate('eventType', 'LIGA')}
                    className={cn(
                      'px-2 py-0.5 rounded-md text-[10px] font-black transition-all cursor-pointer',
                      updates.eventType === 'LIGA' || updates.eventType === 'CAMPEONATO'
                        ? 'bg-amber-500 text-black'
                        : 'text-zinc-400 hover:text-white'
                    )}
                  >
                    Oficial
                  </button>
                </div>
              )}
            </div>

            {/* 2.2 Barra compacta de Fecha y Hora de Partido (siempre 2 columnas) + Selector de nombre en avatar */}
            <div className="w-full bg-zinc-900/60 border-b border-white/10 px-3 sm:px-6 py-2.5 shrink-0 z-10 backdrop-blur-md space-y-2.5">
              <div className="grid grid-cols-2 divide-x divide-white/15 w-full">
                {/* Fecha */}
                <div className="flex items-center justify-center gap-1 sm:gap-1.5 min-w-0 pr-2">
                  <Calendar className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                  <span className="hidden sm:inline text-[10px] font-bold text-zinc-400 uppercase tracking-wider shrink-0">{t('date')}:</span>
                  <input 
                    type="date" 
                    value={updates.date || ''}
                    onChange={(e) => handleUpdate('date', e.target.value)}
                    aria-label={t('date')}
                    className="bg-transparent text-sky-400 font-black text-[11px] sm:text-sm outline-none cursor-pointer border-0 p-0 focus:ring-0 min-w-0 max-w-full"
                  />
                </div>

                {/* Hora Partido (Kickoff oficial) */}
                <div className="flex items-center justify-center gap-1 sm:gap-1.5 min-w-0 pl-2">
                  <Clock className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span className="hidden sm:inline text-[10px] font-bold text-zinc-400 uppercase tracking-wider shrink-0">{t('matchTime')}:</span>
                  <input 
                    type="time" 
                    value={updates.time || ''}
                    onChange={(e) => handleUpdate('time', e.target.value)}
                    aria-label={t('matchTime')}
                    className="bg-transparent text-amber-300 font-black text-[11px] sm:text-sm outline-none cursor-pointer border-0 p-0 focus:ring-0 min-w-0 max-w-full"
                  />
                </div>
              </div>

              {/* Selector de visualización de nombre en avatar (por defecto el de la ficha del equipo) */}
              {(() => {
                const effectiveAvatarMode = updates.avatarDisplayMode || myTeam?.avatarDisplayMode || 'fullName';
                const isInheritedFromTeam = !updates.avatarDisplayMode;
                const modeOptions: Array<{
                  id: 'firstName' | 'firstSurname' | 'fullName' | 'alias';
                  shortLabel: string;
                  fullLabel: string;
                }> = [
                  { id: 'firstName', shortLabel: 'Nombre', fullLabel: 'Nombre' },
                  { id: 'firstSurname', shortLabel: 'Apellido', fullLabel: 'Apellido' },
                  { id: 'fullName', shortLabel: 'Nombre + Ap.', fullLabel: 'Nombre + Apellido' },
                  { id: 'alias', shortLabel: 'Apodo', fullLabel: 'Alias / Apodo' },
                ];
                return (
                  <div className="pt-2 border-t border-white/10 space-y-1.5" data-testid="match-avatar-display-selector">
                    <div className="flex items-center justify-between gap-2 px-0.5">
                      <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">
                        Nombre en avatar
                      </span>
                      {isInheritedFromTeam && (
                        <span className="text-[9px] font-bold text-purple-300/80 uppercase tracking-wider">
                          Por equipo
                        </span>
                      )}
                    </div>
                    <div className="grid grid-cols-4 gap-1.5">
                      {modeOptions.map(opt => {
                        const isSelected = effectiveAvatarMode === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            data-testid={`match-avatar-mode-${opt.id}`}
                            data-active={isSelected ? 'true' : 'false'}
                            onClick={() => handleUpdate('avatarDisplayMode', opt.id)}
                            title={opt.fullLabel}
                            className={cn(
                              "py-1.5 px-1 rounded-lg text-[9.5px] sm:text-[11px] font-black uppercase tracking-tight transition-all border cursor-pointer active:scale-95 text-center leading-tight",
                              isSelected
                                ? "bg-purple-600 text-white border-purple-400 shadow-sm shadow-purple-500/30"
                                : "bg-zinc-900/90 text-zinc-400 border-white/10 hover:border-white/25 hover:text-white"
                            )}
                          >
                            <span className="sm:hidden">{opt.shortLabel}</span>
                            <span className="hidden sm:inline">{opt.fullLabel}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}
            </div>

            {/* 2.3 Barra compacta de Partes y Tiempo por parte (Debajo de Fecha y Hora con partición alineada) */}
            <div className="w-full bg-zinc-900/50 border-b border-white/10 px-4 sm:px-8 py-2 shrink-0 z-10 backdrop-blur-md">
              <div className="grid grid-cols-2 divide-x divide-white/15 w-full">
                {/* Partes con título encima y centrado */}
                <div className="flex flex-col items-center justify-center gap-1 min-w-0 px-2">
                  <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest whitespace-nowrap">
                    {t('periods')}
                  </label>
                  <div className="flex items-center gap-1">
                    {[1, 2, 3, 4].map(num => (
                      <button
                        key={num}
                        type="button"
                        onClick={() => setMatchSettings({ ...matchSettings, periods: num })}
                        className={cn(
                          "w-7 h-7 rounded-lg font-black text-xs transition-all flex items-center justify-center cursor-pointer shrink-0",
                          matchSettings.periods === num 
                            ? "bg-emerald-500 text-black shadow-md shadow-emerald-500/20 scale-105" 
                            : "bg-zinc-800 text-zinc-300 hover:bg-zinc-700 hover:text-white border border-white/5"
                        )}
                      >
                        {num}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Tiempo por parte con título encima y centrado */}
                <div className="flex flex-col items-center justify-center gap-1 min-w-0 px-2">
                  <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest whitespace-nowrap">
                    {t('periodDuration')} ({t('minutes')})
                  </label>
                  <div className="flex items-center gap-1.5">
                    <input 
                      type="number" 
                      value={matchSettings.periodDuration}
                      onChange={(e) => setMatchSettings({ ...matchSettings, periodDuration: parseInt(e.target.value) || 0 })}
                      className="w-12 bg-black/50 border border-white/15 rounded-lg py-1 text-center text-xs sm:text-sm font-black text-white outline-none focus:border-emerald-500 transition-all"
                    />
                    <span className="text-xs font-bold text-zinc-400">min</span>
                    <button 
                      type="button"
                      onClick={() => setMatchSettings({ ...matchSettings, periodDuration: Math.max(1, matchSettings.periodDuration - 1) })}
                      className="w-7 h-7 bg-zinc-800 hover:bg-zinc-700 rounded-lg flex items-center justify-center text-zinc-300 hover:text-white transition-colors cursor-pointer border border-white/5 shrink-0"
                      title="Disminuir"
                    >
                      <Minus size={13} />
                    </button>
                    <button 
                      type="button"
                      onClick={() => setMatchSettings({ ...matchSettings, periodDuration: matchSettings.periodDuration + 1 })}
                      className="w-7 h-7 bg-zinc-800 hover:bg-zinc-700 rounded-lg flex items-center justify-center text-zinc-300 hover:text-white transition-colors cursor-pointer border border-white/5 shrink-0"
                      title="Aumentar"
                    >
                      <Plus size={13} />
                    </button>

                    {/* Accesos rápidos de minutos */}
                    <div className="hidden sm:flex items-center gap-1 ml-1 shrink-0">
                      {[15, 20, 25, 30].map(mins => (
                        <button
                          key={mins}
                          type="button"
                          onClick={() => setMatchSettings({ ...matchSettings, periodDuration: mins })}
                          className={cn(
                            "px-2 py-0.5 rounded-md text-[10px] font-bold transition-all cursor-pointer border",
                            matchSettings.periodDuration === mins 
                              ? "bg-emerald-500/20 text-emerald-400 border-emerald-500/50" 
                              : "bg-zinc-900 text-zinc-400 border-white/5 hover:text-white"
                          )}
                        >
                          {mins}'
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* 2.4 Barra de Ubicación debajo de Partes/Minutos */}
            <div className="w-full bg-zinc-900/40 border-b border-white/10 px-4 sm:px-8 py-2.5 flex items-center justify-between gap-3 shrink-0 z-10 backdrop-blur-md">
              <div className="flex items-center gap-2 flex-1 min-w-0">
                <MapPin className="w-4 h-4 text-emerald-400 shrink-0" />
                <input 
                  type="text" 
                  placeholder={venueSuggestion ? `${venueSuggestion}` : (t('locationPlaceholder') || 'Pabellón / Campo / Ciudad...')}
                  value={isCoordinatesString(updates.location) ? (venueSuggestion || '') : (updates.location || '')}
                  onChange={(e) => handleLocationInputChange(e.target.value)}
                  className="bg-transparent text-emerald-400 font-black text-xs sm:text-sm outline-none border-0 p-0 focus:ring-0 flex-1 min-w-0 placeholder:text-zinc-600 truncate"
                />
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button 
                  type="button"
                  onClick={getGoogleLocation}
                  disabled={isGettingLocation || isGettingGoogleLocation}
                  className="w-8 h-8 bg-blue-500/15 hover:bg-blue-500/25 rounded-lg text-blue-400 transition-colors flex items-center justify-center cursor-pointer border border-blue-500/30"
                  title="GPS Google Maps (Identifica edificios, campos y direcciones exactas)"
                >
                  <MapPin className={cn("w-4 h-4 text-blue-400", isGettingGoogleLocation && "animate-bounce")} />
                </button>
                {updates.location?.trim() && (
                  <a
                    href={getGoogleMapsUrl(updates.location)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-1.5 bg-emerald-500/10 hover:bg-emerald-500/20 rounded-lg text-emerald-400 transition-colors flex items-center justify-center cursor-pointer border border-emerald-500/20"
                    title="Navegar o abrir en Google Maps"
                  >
                    <ExternalLink className="w-4 h-4" />
                  </a>
                )}
              </div>
            </div>

            {/* Quick Venue Finder Panel */}
            <AnimatePresence>
              {showVenueFinder && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  className="w-full bg-zinc-950/95 border-b border-emerald-500/30 px-4 sm:px-8 py-3.5 space-y-2.5 z-10 overflow-hidden"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-emerald-400 uppercase tracking-wider flex items-center gap-1.5">
                      <Building2 className="w-4 h-4 text-emerald-400" />
                      Buscador de Pistas / Pabellones Oficiales y Pegar Enlace Maps
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowVenueFinder(false)}
                      className="text-zinc-400 hover:text-white p-1 rounded hover:bg-white/10"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={venueSearchQuery}
                      onChange={(e) => setVenueSearchQuery(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleSearchVenuesModal(venueSearchQuery);
                        }
                      }}
                      placeholder="Escribe ciudad (ej. Ripollet, Mataró, Santa Coloma) o pega link de Google Maps..."
                      className="flex-1 bg-zinc-900 border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder-zinc-500 focus:border-emerald-500 outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => handleSearchVenuesModal(venueSearchQuery)}
                      disabled={isSearchingVenueFinder || !venueSearchQuery.trim()}
                      className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer shadow-lg shrink-0"
                    >
                      {isSearchingVenueFinder ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
                      Buscar
                    </button>
                  </div>

                  {venueSearchResults.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-48 overflow-y-auto pt-1">
                      {venueSearchResults.map((v, idx) => (
                        <div
                          key={idx}
                          onClick={() => handleSelectVenueFromFinder(v)}
                          className="p-2.5 bg-zinc-900 hover:bg-zinc-800 border border-white/5 hover:border-emerald-500/50 rounded-xl cursor-pointer transition-all flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-bold text-white truncate">{v.venue}</p>
                            <p className="text-[10px] text-zinc-400 truncate">
                              {[v.streetAddress, v.city].filter(Boolean).join(', ')}
                            </p>
                            {v.source && (
                              <span className="inline-block mt-0.5 text-[9px] font-bold text-emerald-400 uppercase">
                                {v.source}
                              </span>
                            )}
                          </div>
                          <div className="text-right shrink-0">
                            <span className="text-[10px] font-mono text-blue-300 bg-blue-500/10 px-1.5 py-0.5 rounded block">
                              {v.latitude.toFixed(4)}, {v.longitude.toFixed(4)}
                            </span>
                            <span className="text-[10px] text-emerald-400 font-bold mt-1 inline-block">
                              + Seleccionar
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>

            {lastLocationData && localTeamAId && (
              <div className="bg-blue-950/60 border-b border-blue-500/30 px-4 sm:px-8 py-2.5 flex items-center justify-between gap-3 shrink-0 z-10 backdrop-blur-md">
                <div className="flex items-center gap-2 min-w-0">
                  <Info className="w-4 h-4 text-blue-400 shrink-0" />
                  <span className="text-xs font-bold text-blue-200 truncate">
                    ¿Guardar sede, dirección, ciudad y coordenadas en la ficha del equipo local?
                  </span>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    if (!onUpdateTeam) return;
                    setIsSavingToTeam(true);
                    try {
                      await onUpdateTeam(localTeamAId, {
                        venue: lastLocationData.venue || updates.location || undefined,
                        streetAddress: lastLocationData.streetAddress || undefined,
                        city: lastLocationData.city || undefined,
                        latitude: lastLocationData.lat,
                        longitude: lastLocationData.lng,
                        coordinates: updates.coordinates || formatCoordinates(lastLocationData.lat, lastLocationData.lng)
                      });
                      setLocationSuccessMessage(`✅ Sede, dirección y ciudad guardadas en el equipo`);
                      setTimeout(() => setLocationSuccessMessage(null), 4000);
                      setLastLocationData(null);
                    } catch (err) {
                      console.error("Error saving to team:", err);
                    } finally {
                      setIsSavingToTeam(false);
                    }
                  }}
                  disabled={isSavingToTeam}
                  className="px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white font-black rounded-xl text-xs transition-colors flex items-center gap-1.5 shadow-lg shrink-0 cursor-pointer"
                >
                  <span>{isSavingToTeam ? "Guardando..." : "💾 Guardar en Ficha del Equipo"}</span>
                </button>
              </div>
            )}

            {/* 3. Contenedor principal scrollable */}
            <div className="flex-1 w-full overflow-y-auto px-4 sm:px-8 py-6 max-w-4xl mx-auto space-y-8 scrollbar-thin scrollbar-thumb-zinc-800">
              <div className="space-y-6">
                <div className="flex gap-3 sm:gap-4">
                  {/* Columna Local */}
                  <div className="flex-1 space-y-2 min-w-0">
                    <div className="flex items-center justify-between gap-1.5 sm:gap-2">
                      <label 
                        className="text-[10px] sm:text-xs font-black uppercase tracking-widest flex items-center gap-1.5 truncate"
                        style={{ color: localColor }}
                      >
                        <span 
                          className="w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-full inline-block shrink-0"
                          style={{ backgroundColor: localColor, boxShadow: `0 0 8px ${localColor}80` }}
                        />
                        <span className="truncate">{t('local') || 'Local'}</span>
                      </label>
                      <button 
                        type="button"
                        onClick={() => {
                          handleUpdate('isMyTeamLocal', true);
                          const localTeams = filteredTeams.filter(t => !t.isRival);
                          const currentTeamA = teams.find(t => t.id === localTeamAId);
                          if (!currentTeamA || currentTeamA.isRival || (selectedCategory !== 'ALL' && selectedCategory !== 'Sin categoría' && !teamAOptions.some(t => t.id === localTeamAId))) {
                            const newTeamAId = localTeams[0]?.id || '';
                            setLocalTeamAId(newTeamAId);
                            setMatchSettings({ ...matchSettings, teamAId: newTeamAId });
                          }
                        }}
                        style={updates.isMyTeamLocal !== false ? {
                          backgroundColor: localColor,
                          borderColor: localColor,
                          boxShadow: `0 2px 10px ${localColor}50`,
                          color: '#ffffff'
                        } : undefined}
                        className={cn(
                          "min-w-[90px] sm:min-w-[102px] h-7 px-2.5 sm:px-3 rounded-full text-[10px] sm:text-xs font-bold transition-all cursor-pointer border inline-flex items-center justify-center gap-1.5 shrink-0 select-none",
                          updates.isMyTeamLocal !== false 
                            ? "font-black" 
                            : "bg-white/5 text-zinc-400 border-white/10 hover:text-white hover:bg-white/10"
                        )}
                        title={t('myTeam')}
                      >
                        {updates.isMyTeamLocal !== false && (
                          <Check className="w-3 h-3 stroke-[3] shrink-0" />
                        )}
                        <span>{t('myTeam')}</span>
                      </button>
                    </div>
                    {teamAOptions.length > 0 ? (
                      <TeamCustomSelect
                        id="team-a-select"
                        title={t('selectHomeTeam') || 'Seleccionar Local'}
                        value={localTeamAId}
                        teams={teamAOptions}
                        onChange={(newId) => {
                          setLocalTeamAId(newId);
                          setMatchSettings({ ...matchSettings, teamAId: newId });
                          const newTeam = teams.find(t => t.id === newId);
                          const newLoc = formatTeamLocation(newTeam);
                          if (newLoc) {
                            handleUpdate('location', newLoc);
                          }
                          if (newTeam?.longitude != null && newTeam?.latitude != null) {
                            const coordsStr = newTeam.coordinates || formatCoordinates(newTeam.latitude, newTeam.longitude);
                            handleUpdate('coordinates', coordsStr);
                            handleUpdate('latitude', newTeam.latitude);
                            handleUpdate('longitude', newTeam.longitude);
                          }
                        }}
                        placeholder={t('selectHomeTeam') || 'Seleccionar Local'}
                        getTeamCategory={getTeamCategory}
                        accentColor={localColor}
                        onOpenLoanModal={updates.isMyTeamLocal !== false && onOpenLoanModal ? onOpenLoanModal : undefined}
                      />
                    ) : (
                      <div className="p-6 bg-black/40 border border-white/10 rounded-2xl text-sm text-zinc-500 text-center flex flex-col items-center justify-center min-h-[160px]">
                        <Users className="w-8 h-8 text-zinc-600 mb-2" />
                        {selectedCategory !== 'ALL' && selectedCategory !== 'Sin categoría' 
                          ? 'No hay equipos en esta categoría' 
                          : t('noTeamsCreated')}
                      </div>
                    )}
                  </div>

                  {/* Columna Visitante */}
                  <div className="flex-1 space-y-2 min-w-0">
                    <div className="flex items-center justify-between gap-1.5 sm:gap-2">
                      <label 
                        className="text-[10px] sm:text-xs font-black uppercase tracking-widest flex items-center gap-1.5 truncate"
                        style={{ color: visitorColor }}
                      >
                        <span 
                          className="w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-full inline-block shrink-0"
                          style={{ backgroundColor: visitorColor, boxShadow: `0 0 8px ${visitorColor}80` }}
                        />
                        <span className="truncate">{t('visitor') || 'Visitante'}</span>
                      </label>
                      <button 
                        type="button"
                        onClick={() => {
                          handleUpdate('isMyTeamLocal', false);
                          const localTeams = filteredTeams.filter(t => !t.isRival);
                          const currentTeamB = teams.find(t => t.id === localTeamBId);
                          if (!currentTeamB || currentTeamB.isRival || (selectedCategory !== 'ALL' && selectedCategory !== 'Sin categoría' && !teamBOptions.some(t => t.id === localTeamBId))) {
                            const newTeamBId = localTeams[0]?.id || '';
                            setLocalTeamBId(newTeamBId);
                            setMatchSettings({ ...matchSettings, teamBId: newTeamBId });
                          }
                        }}
                        style={updates.isMyTeamLocal === false ? {
                          backgroundColor: visitorColor,
                          borderColor: visitorColor,
                          boxShadow: `0 2px 10px ${visitorColor}50`,
                          color: '#ffffff'
                        } : undefined}
                        className={cn(
                          "min-w-[90px] sm:min-w-[102px] h-7 px-2.5 sm:px-3 rounded-full text-[10px] sm:text-xs font-bold transition-all cursor-pointer border inline-flex items-center justify-center gap-1.5 shrink-0 select-none",
                          updates.isMyTeamLocal === false 
                            ? "font-black" 
                            : "bg-white/5 text-zinc-400 border-white/10 hover:text-white hover:bg-white/10"
                        )}
                        title={t('myTeam')}
                      >
                        {updates.isMyTeamLocal === false && (
                          <Check className="w-3 h-3 stroke-[3] shrink-0" />
                        )}
                        <span>{t('myTeam')}</span>
                      </button>
                    </div>
                    {teamBOptions.length > 0 ? (
                      <TeamCustomSelect
                        id="team-b-select"
                        title={t('selectAwayTeam') || 'Seleccionar Visitante'}
                        value={localTeamBId}
                        teams={teamBOptions}
                        onChange={(newId) => {
                          setLocalTeamBId(newId);
                          setMatchSettings({ ...matchSettings, teamBId: newId });
                        }}
                        placeholder={t('selectAwayTeam') || 'Seleccionar Visitante'}
                        getTeamCategory={getTeamCategory}
                        accentColor={visitorColor}
                        onOpenLoanModal={updates.isMyTeamLocal === false && onOpenLoanModal ? onOpenLoanModal : undefined}
                      />
                    ) : (
                      <div className="p-6 bg-black/40 border border-white/10 rounded-2xl text-sm text-zinc-500 text-center flex flex-col items-center justify-center min-h-[160px]">
                        <Users className="w-8 h-8 text-zinc-600 mb-2" />
                        {selectedCategory !== 'ALL' && selectedCategory !== 'Sin categoría' 
                          ? 'No hay equipos en esta categoría' 
                          : t('noTeamsCreated')}
                      </div>
                    )}
                  </div>
                </div>

                {/* 2. Cuerpo técnico unificado en 2 columnas */}
                <div className="space-y-3 pt-2">
                  <div className="border-b border-white/10 pb-2">
                    <h3 className="text-xs sm:text-sm font-black uppercase tracking-wider text-zinc-300 flex items-center gap-2">
                      <Shield className="w-4 h-4 text-emerald-400" />
                      {t('coachingStaff') || 'Cuerpo Técnico'}
                    </h3>
                  </div>

                  <div className="grid grid-cols-2 gap-3 sm:gap-4">
                    {/* Columna Izquierda: Cuerpo Técnico Local */}
                    <div className="min-w-0">
                      <div className="flex flex-col gap-1.5">
                        {teamA?.technicalTeam && teamA.technicalTeam.length > 0 ? (
                          teamA.technicalTeam.map((member, idx) => {
                            const isSelected = updates.coachingStaff === undefined 
                              ? true 
                              : (updates.coachingStaff.includes(member.id!) || updates.coachingStaff.includes(member.name));

                            return (
                              <button
                                key={member.id || idx}
                                type="button"
                                onClick={() => {
                                  let currentStaff: string[];
                                  const allStaff = [...(teamA?.technicalTeam || []), ...(teamB?.technicalTeam || [])];
                                  if (updates.coachingStaff === undefined) {
                                    currentStaff = allStaff.map(m => m.id || m.name).filter(Boolean);
                                  } else {
                                    currentStaff = updates.coachingStaff.split(',').map(s => s.trim()).filter(Boolean);
                                  }

                                  if (isSelected) {
                                    currentStaff = currentStaff.filter(idOrName => idOrName !== member.id && idOrName !== member.name);
                                  } else {
                                    currentStaff.push(member.id || member.name);
                                  }
                                  handleUpdate('coachingStaff', currentStaff.join(','));
                                }}
                                className={cn(
                                  "w-full px-2.5 py-1.5 rounded-lg text-left font-bold transition-all border cursor-pointer flex items-center justify-between gap-1.5 select-none min-h-[32px]",
                                  isSelected 
                                    ? "shadow-sm" 
                                    : "bg-zinc-800/60 text-zinc-400 border-white/5 hover:bg-zinc-800 hover:text-zinc-200"
                                )}
                                style={isSelected ? {
                                  backgroundColor: `${localColor}20`,
                                  color: localColor,
                                  borderColor: `${localColor}50`
                                } : undefined}
                              >
                                <div className="min-w-0 flex-1 truncate flex items-center gap-1.5">
                                  <span className="text-xs font-black truncate">{member.name}</span>
                                  {member.role && (
                                    <span className="text-[10px] opacity-75 font-semibold truncate">({member.role})</span>
                                  )}
                                </div>
                                {isSelected && (
                                  <Check className="w-3.5 h-3.5 shrink-0 stroke-[3]" />
                                )}
                              </button>
                            );
                          })
                        ) : (
                          <div className="text-xs text-zinc-500 italic py-1 px-1">
                            {t('noCoachingStaff') || 'Sin cuerpo técnico'}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Columna Derecha: Cuerpo Técnico Visitante */}
                    <div className="min-w-0">
                      <div className="flex flex-col gap-1.5">
                        {teamB?.technicalTeam && teamB.technicalTeam.length > 0 ? (
                          teamB.technicalTeam.map((member, idx) => {
                            const isSelected = updates.coachingStaff === undefined 
                              ? true 
                              : (updates.coachingStaff.includes(member.id!) || updates.coachingStaff.includes(member.name));

                            return (
                              <button
                                key={member.id || idx}
                                type="button"
                                onClick={() => {
                                  let currentStaff: string[];
                                  const allStaff = [...(teamA?.technicalTeam || []), ...(teamB?.technicalTeam || [])];
                                  if (updates.coachingStaff === undefined) {
                                    currentStaff = allStaff.map(m => m.id || m.name).filter(Boolean);
                                  } else {
                                    currentStaff = updates.coachingStaff.split(',').map(s => s.trim()).filter(Boolean);
                                  }

                                  if (isSelected) {
                                    currentStaff = currentStaff.filter(idOrName => idOrName !== member.id && idOrName !== member.name);
                                  } else {
                                    currentStaff.push(member.id || member.name);
                                  }
                                  handleUpdate('coachingStaff', currentStaff.join(','));
                                }}
                                className={cn(
                                  "w-full px-2.5 py-1.5 rounded-lg text-left font-bold transition-all border cursor-pointer flex items-center justify-between gap-1.5 select-none min-h-[32px]",
                                  isSelected 
                                    ? "shadow-sm" 
                                    : "bg-zinc-800/60 text-zinc-400 border-white/5 hover:bg-zinc-800 hover:text-zinc-200"
                                )}
                                style={isSelected ? {
                                  backgroundColor: `${visitorColor}20`,
                                  color: visitorColor,
                                  borderColor: `${visitorColor}50`
                                } : undefined}
                              >
                                <div className="min-w-0 flex-1 truncate flex items-center gap-1.5">
                                  <span className="text-xs font-black truncate">{member.name}</span>
                                  {member.role && (
                                    <span className="text-[10px] opacity-75 font-semibold truncate">({member.role})</span>
                                  )}
                                </div>
                                {isSelected && (
                                  <Check className="w-3.5 h-3.5 shrink-0 stroke-[3]" />
                                )}
                              </button>
                            );
                          })
                        ) : (
                          <div className="text-xs text-zinc-500 italic py-1 px-1">
                            {t('noCoachingStaff') || 'Sin cuerpo técnico'}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="space-y-4">
                <div className="space-y-2">
                  <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">{t('eventTitle')}</label>
                  <input 
                    type="text" 
                    placeholder={t('matchTitlePlaceholder') || t('eventTitlePlaceholder')}
                    value={updates.eventTitle !== undefined ? updates.eventTitle : ''}
                    onChange={(e) => handleUpdate('eventTitle', e.target.value)}
                    className="w-full bg-black/40 border border-white/10 rounded-xl p-3 text-white font-bold focus:border-emerald-500 outline-none"
                  />

                  {/* Quick Jornada Pills */}
                  <div className="space-y-1 pt-1">
                    <div className="flex items-center justify-between text-[10px] font-bold text-zinc-400">
                      <span>Accesos Rápidos de Jornada:</span>
                    </div>
                    <div className="flex items-center gap-1.5 overflow-x-auto pb-1 pt-0.5 custom-scrollbar">
                      {Array.from({ length: 38 }, (_, i) => i + 1).map((jNum) => {
                        const titleVal = updates.eventTitle !== undefined ? updates.eventTitle : '';
                        const isSelected = titleVal === `Jornada ${jNum}` || titleVal === `J${jNum}` || titleVal.toLowerCase() === `jornada ${jNum}`;
                        return (
                          <button
                            key={jNum}
                            type="button"
                            onClick={() => handleUpdate('eventTitle', `Jornada ${jNum}`)}
                            className={cn(
                              "px-2.5 py-1 rounded-xl text-xs font-black shrink-0 transition-all cursor-pointer border",
                              isSelected
                                ? "bg-emerald-500 text-black border-emerald-400 shadow-md shadow-emerald-500/20 scale-105"
                                : "bg-black/40 text-zinc-300 border-white/10 hover:border-white/30 hover:bg-zinc-800"
                            )}
                          >
                            J{jNum}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">{t('referee')}</label>
                  <input 
                    type="text" 
                    placeholder={t('refereePlaceholder')}
                    value={updates.referee !== undefined ? updates.referee : t('referee')}
                    onChange={(e) => handleUpdate('referee', e.target.value)}
                    className="w-full bg-black/40 border border-white/10 rounded-xl p-3 text-white font-bold focus:border-emerald-500 outline-none"
                  />
                </div>
              </div>
            </div>

            {/* 4. Barra inferior de acciones (Sticky Footer) */}
            <div className="w-full bg-zinc-950/95 border-t border-white/10 px-4 sm:px-8 py-3.5 sm:py-4 shrink-0 backdrop-blur-md z-20">
              <div className="max-w-4xl mx-auto flex gap-3 sm:gap-4">
                <button 
                  type="button"
                  onClick={onClose}
                  className="flex-1 bg-zinc-800 hover:bg-zinc-700 text-white font-bold py-3.5 sm:py-4 rounded-xl transition-all cursor-pointer"
                >
                  {t('cancel')}
                </button>
                {match && (
                  <button 
                    type="button"
                    onClick={() => {
                      setFinishScoreA(match.scoreA ?? 0);
                      setFinishScoreB(match.scoreB ?? 0);
                      setShowFinishDialog(true);
                    }}
                    className="bg-zinc-800 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 font-bold py-3.5 sm:py-4 px-4 rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1.5"
                    title="Finalizar partido manualmente (sin acta o no celebrado)"
                  >
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>Finalizar</span>
                  </button>
                )}
                <button 
                  type="button"
                  onClick={() => {
                    const finalLoc = isCoordinatesString(updates.location)
                      ? (venueSuggestion || selectedTeamA?.venue || selectedTeamA?.name || '')
                      : (updates.location !== undefined ? updates.location : (venueSuggestion || ''));
                    const parsedCoords = parseCoordinatesString(updates.coordinates);
                    const finalUpdates = {
                      ...updates,
                      convocationTime: undefined,
                      location: finalLoc,
                      coordinates: updates.coordinates?.trim() || undefined,
                      latitude: parsedCoords ? parsedCoords.latitude : updates.latitude,
                      longitude: parsedCoords ? parsedCoords.longitude : updates.longitude,
                      teamAId: localTeamAId,
                      teamBId: localTeamBId
                    };
                    if (!match && onStart) {
                      onStart(finalUpdates);
                    } else {
                      onSave(finalUpdates);
                    }
                  }}
                  disabled={!localTeamAId || !localTeamBId || localTeamAId === localTeamBId}
                  className="flex-1 bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 disabled:cursor-not-allowed text-black font-black py-3.5 sm:py-4 rounded-xl transition-all shadow-lg shadow-emerald-500/20 cursor-pointer"
                >
                  {!match ? t('accept') : t('saveSettings')}
                </button>
              </div>
            </div>

            {/* Inline Manual Finish Modal (replaces window.prompt) */}
            {showFinishDialog && match && (
              <div className="fixed inset-0 z-[260] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-150">
                <div className="bg-zinc-900 border border-white/15 rounded-3xl w-full max-w-md p-5 sm:p-6 shadow-2xl space-y-5">
                  <div className="flex items-center justify-between border-b border-white/10 pb-3">
                    <div className="flex items-center gap-2.5">
                      <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                      <h3 className="text-base font-black text-white">Finalizar Partido Manualmente</h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowFinishDialog(false)}
                      className="p-1.5 rounded-xl text-zinc-400 hover:text-white hover:bg-white/10"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <p className="text-xs text-zinc-400 leading-relaxed">
                    Si el partido ya se ha disputado sin acta, introduce el marcador final. Si no se ha celebrado o ha sido suspendido, márcalo como no celebrado para retirarlo de los partidos pendientes en vivo.
                  </p>

                  <div className="grid grid-cols-2 gap-4 bg-zinc-950/70 border border-white/10 rounded-2xl p-4">
                    <div className="flex flex-col items-center gap-2">
                      <span className="text-[10px] font-black uppercase tracking-wider text-emerald-400 text-center line-clamp-1">
                        {selectedTeamA?.name || 'Local'}
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setFinishScoreA(prev => Math.max(0, prev - 1))}
                          className="w-9 h-9 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-white font-black flex items-center justify-center"
                        >
                          <Minus className="w-4 h-4" />
                        </button>
                        <input
                          type="number"
                          min={0}
                          max={99}
                          value={finishScoreA}
                          onChange={(e) => setFinishScoreA(Math.max(0, parseInt(e.target.value, 10) || 0))}
                          className="w-14 text-center bg-black border border-emerald-500/40 rounded-xl py-1.5 text-xl font-black text-emerald-400"
                        />
                        <button
                          type="button"
                          onClick={() => setFinishScoreA(prev => prev + 1)}
                          className="w-9 h-9 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-white font-black flex items-center justify-center"
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-col items-center gap-2">
                      <span className="text-[10px] font-black uppercase tracking-wider text-blue-400 text-center line-clamp-1">
                        {selectedTeamB?.name || 'Visitante'}
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setFinishScoreB(prev => Math.max(0, prev - 1))}
                          className="w-9 h-9 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-white font-black flex items-center justify-center"
                        >
                          <Minus className="w-4 h-4" />
                        </button>
                        <input
                          type="number"
                          min={0}
                          max={99}
                          value={finishScoreB}
                          onChange={(e) => setFinishScoreB(Math.max(0, parseInt(e.target.value, 10) || 0))}
                          className="w-14 text-center bg-black border border-blue-500/40 rounded-xl py-1.5 text-xl font-black text-blue-400"
                        />
                        <button
                          type="button"
                          onClick={() => setFinishScoreB(prev => prev + 1)}
                          className="w-9 h-9 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-white font-black flex items-center justify-center"
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        onSave({
                          ...updates,
                          convocationTime: undefined,
                          teamAId: localTeamAId || match.teamAId,
                          teamBId: localTeamBId || match.teamBId,
                          status: 'FINISHED',
                          isPostponed: false,
                          scoreA: finishScoreA,
                          scoreB: finishScoreB
                        });
                        setShowFinishDialog(false);
                        onClose();
                      }}
                      className="w-full py-3 bg-emerald-500 hover:bg-emerald-400 text-black font-black text-sm rounded-xl flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Finalizar con resultado ({finishScoreA} - {finishScoreB})</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        onSave({
                          ...updates,
                          convocationTime: undefined,
                          teamAId: localTeamAId || match.teamAId,
                          teamBId: localTeamBId || match.teamBId,
                          status: 'POSTPONED',
                          isPostponed: true,
                          postponedReason: 'No celebrado / Aplazado',
                          scoreA: undefined,
                          scoreB: undefined
                        });
                        setShowFinishDialog(false);
                        onClose();
                      }}
                      className="w-full py-2.5 bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/30 font-bold text-xs rounded-xl flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <AlertTriangle className="w-4 h-4 text-amber-400" />
                      <span>Marcar como No Celebrado / Aplazado</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setShowFinishDialog(false)}
                      className="w-full py-2 text-xs font-bold text-zinc-400 hover:text-white rounded-xl cursor-pointer"
                    >
                      Cancelar
                    </button>
                  </div>
                </div>
              </div>
            )}
          </motion.div>
      )}
      </AnimatePresence>

      <AnimatePresence>
        {locationErrorMessage && (
          <motion.div
            initial={{ opacity: 0, y: -50 }}
            animate={{ opacity: 1, y: 20 }}
            exit={{ opacity: 0, y: -50 }}
            className="fixed top-0 left-1/2 -translate-x-1/2 z-[300] bg-red-500 text-white px-6 py-3 rounded-full font-black shadow-2xl flex items-center gap-2"
          >
            <X className="w-5 h-5" />
            {locationErrorMessage}
          </motion.div>
        )}
        {locationSuccessMessage && (
          <motion.div
            initial={{ opacity: 0, y: -50 }}
            animate={{ opacity: 1, y: 20 }}
            exit={{ opacity: 0, y: -50 }}
            className="fixed top-0 left-1/2 -translate-x-1/2 z-[300] bg-blue-600 text-white px-6 py-3 rounded-full font-black shadow-2xl flex items-center gap-2 border border-blue-400/30"
          >
            <MapPin className="w-5 h-5 text-blue-200 animate-bounce" />
            <span>{locationSuccessMessage}</span>
          </motion.div>
        )}
      </AnimatePresence>


    </>
  );
};

