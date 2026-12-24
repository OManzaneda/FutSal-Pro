import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  MapPin, 
  Building2, 
  Search, 
  Navigation, 
  Check, 
  Plus, 
  X, 
  ExternalLink, 
  Trash2, 
  Loader2, 
  Globe, 
  Landmark,
  Shield,
  Layers,
  Sparkles,
  Upload,
  Star,
  ChevronDown,
  ChevronUp,
  RotateCcw,
  CheckCircle2,
  Copy,
  Hash,
  AlertCircle,
  Car,
  Route,
  CheckSquare,
  Square,
  LayoutGrid,
  ArrowLeft
} from 'lucide-react';
import { Team, getCleanBaseName, DEFAULT_TEAM_CATEGORIES, getTeamFullCategoryName } from '../types';
import { 
  resolveMapsLinkOrQuery, 
  searchSportsVenues, 
  getGoogleLocationFromCoords, 
  getSimulatedGPS, 
  formatCoordinates, 
  ResolvedPlaceInfo,
  getTravelTime,
  TravelTimeResult
} from '../lib/googleMaps';

export interface TeamLocationData {
  venue: string;
  streetAddress: string;
  city: string;
  postalCode?: string;
  province?: string;
  latitude?: number;
  longitude?: number;
  googleMapsUrl?: string;
  coordinates?: string;
}

interface TeamLocationModalProps {
  isOpen: boolean;
  onClose: () => void;
  teamName: string;
  isRival?: boolean;
  initialData: TeamLocationData;
  onSave: (data: TeamLocationData) => void;
  allTeams: Team[];
  // Category crests management props
  currentTeamId?: string | null;
  currentCategory?: string;
  currentLogo?: string | null;
  initialTab?: 'available' | 'categories' | 'custom' | 'logos';
  onSelectCurrentTeamLogo?: (logoUrl: string) => void;
  onUpdateTeamLogo?: (teamId: string, logoUrl: string) => Promise<void> | void;
  onBatchUpdateLogos?: (teamIds: string[], logoUrl: string) => Promise<void> | void;
  onUploadLogoForCategory?: (file: File, callback: (cropped: string) => void) => void;
  // Category venue assignment props
  onAssignVenueToTeams?: (teamIds: string[], venueData: TeamLocationData) => Promise<void> | void;
}

export const TeamLocationModal: React.FC<TeamLocationModalProps> = ({
  isOpen,
  onClose,
  teamName,
  isRival = false,
  initialData,
  onSave,
  allTeams = [],
  currentTeamId = null,
  currentCategory = 'Senior',
  currentLogo = null,
  initialTab = 'available',
  onSelectCurrentTeamLogo,
  onUpdateTeamLogo,
  onBatchUpdateLogos,
  onUploadLogoForCategory,
  onAssignVenueToTeams
}) => {
  // Local form state
  const [venue, setVenue] = useState(initialData.venue || '');
  const [streetAddress, setStreetAddress] = useState(initialData.streetAddress || '');
  const [postalCode, setPostalCode] = useState(initialData.postalCode || '');
  const [city, setCity] = useState(initialData.city || '');
  const [province, setProvince] = useState(initialData.province || '');
  const [latitude, setLatitude] = useState<number | undefined>(initialData.latitude);
  const [longitude, setLongitude] = useState<number | undefined>(initialData.longitude);
  const [googleMapsUrl, setGoogleMapsUrl] = useState(initialData.googleMapsUrl || '');
  const [coordinates, setCoordinates] = useState(initialData.coordinates || '');

  // Search and resolution state
  const [mapsUrlInput, setMapsUrlInput] = useState('');
  const [isResolvingUrl, setIsResolvingUrl] = useState(false);
  const [resolveFeedback, setResolveFeedback] = useState<{ message: string; success: boolean } | null>(null);

  const [venueSearchInput, setVenueSearchInput] = useState('');
  const [isSearchingVenues, setIsSearchingVenues] = useState(false);
  const [venueSearchResults, setVenueSearchResults] = useState<ResolvedPlaceInfo[]>([]);

  const [isDetectingGps, setIsDetectingGps] = useState(false);
  const [activeTab, setActiveTab] = useState<'available' | 'categories' | 'custom' | 'logos'>(initialTab || 'available');

  // Multi-court category assignment state
  const [managingVenueId, setManagingVenueId] = useState<string | null>(null);
  const [assignedCategoryTeamIds, setAssignedCategoryTeamIds] = useState<string[]>([]);
  const [isSavingVenueCategories, setIsSavingVenueCategories] = useState(false);
  
  // Scope when saving new custom venue
  const [applyScope, setApplyScope] = useState<'current' | 'all' | 'custom'>('current');
  const [selectedCustomTeamIds, setSelectedCustomTeamIds] = useState<string[]>([]);

  // Category change picker in "categories" tab
  const [categoryVenuePickerTeamId, setCategoryVenuePickerTeamId] = useState<string | null>(null);

  // Category crests state
  const [categorySelectorOpenFor, setCategorySelectorOpenFor] = useState<string | null>(null);
  const [logosFeedback, setLogosFeedback] = useState<{ message: string; success: boolean } | null>(null);
  const [isApplyingBatch, setIsApplyingBatch] = useState(false);
  const [customizingSingleCategory, setCustomizingSingleCategory] = useState<string | null>(null);

  // Travel time and GPS origin state
  const [originCoords, setOriginCoords] = useState<{ latitude: number; longitude: number } | null>(null);
  const [travelTimes, setTravelTimes] = useState<Record<string, TravelTimeResult>>({});
  const [loadingTravelTimes, setLoadingTravelTimes] = useState<Record<string, boolean>>({});

  // Base club name for grouping courts and categories
  const cleanClubName = useMemo(() => {
    return getCleanBaseName(teamName).trim().toLowerCase();
  }, [teamName]);

  // Display club title
  const clubTitle = useMemo(() => {
    const raw = getCleanBaseName(teamName).trim();
    return raw || (teamName.trim() || 'Club');
  }, [teamName]);

  // Categorized teams of the same club
  const clubTeams = useMemo(() => {
    if (!cleanClubName) return [];
    const list = allTeams.filter((t) => {
      const normClub = getCleanBaseName(t.name).trim().toLowerCase();
      return (
        normClub === cleanClubName ||
        normClub.includes(cleanClubName) ||
        cleanClubName.includes(normClub)
      );
    });

    const catOrder = DEFAULT_TEAM_CATEGORIES.map(c => c.toLowerCase());
    return list.sort((a, b) => {
      const aCat = (a.category || '').toLowerCase();
      const bCat = (b.category || '').toLowerCase();
      const aIdx = catOrder.indexOf(aCat);
      const bIdx = catOrder.indexOf(bCat);
      if (aIdx !== -1 && bIdx !== -1) {
        if (aIdx !== bIdx) return aIdx - bIdx;
        return (a.letter || '').localeCompare(b.letter || '');
      }
      if (aIdx !== -1) return -1;
      if (bIdx !== -1) return 1;
      return a.name.localeCompare(b.name, 'es');
    });
  }, [allTeams, cleanClubName]);

  // Extract distinct available venues/courts from this club (and from all teams)
  const availableClubVenues = useMemo(() => {
    const list: Array<{
      id: string;
      venue: string;
      streetAddress: string;
      postalCode?: string;
      city: string;
      province?: string;
      latitude?: number;
      longitude?: number;
      googleMapsUrl?: string;
      coordinates?: string;
      isSameClub: boolean;
      associatedTeams: Team[];
    }> = [];

    const seenKeys = new Set<string>();

    allTeams.forEach((t) => {
      const v = (t.venue || '').trim();
      const addr = (t.streetAddress || '').trim();
      const c = (t.city || '').trim();
      const hasCoords = t.latitude != null && t.longitude != null;

      if (!v && !hasCoords) return;

      const normClub = getCleanBaseName(t.name).trim().toLowerCase();
      const isSameClub = Boolean(cleanClubName && (normClub === cleanClubName || normClub.includes(cleanClubName) || cleanClubName.includes(normClub)));

      // Deduplication key
      const key = hasCoords 
        ? `${t.latitude?.toFixed(4)}_${t.longitude?.toFixed(4)}`
        : `${v.toLowerCase()}_${c.toLowerCase()}`;

      if (seenKeys.has(key)) {
        const existing = list.find(item => item.id === key);
        if (existing) {
          if (!existing.associatedTeams.some(existingTeam => existingTeam.id === t.id)) {
            existing.associatedTeams.push(t);
          }
          if (!existing.postalCode && t.postalCode) existing.postalCode = t.postalCode;
          if (!existing.province && t.province) existing.province = t.province;
          if (!existing.googleMapsUrl && t.googleMapsUrl) existing.googleMapsUrl = t.googleMapsUrl;
        }
        return;
      }

      seenKeys.add(key);
      list.push({
        id: key,
        venue: v || 'Pabellón Deportivo',
        streetAddress: addr,
        postalCode: t.postalCode,
        city: c,
        province: t.province,
        latitude: t.latitude,
        longitude: t.longitude,
        googleMapsUrl: t.googleMapsUrl,
        coordinates: t.coordinates || (hasCoords ? formatCoordinates(t.longitude!, t.latitude!) : undefined),
        isSameClub,
        associatedTeams: [t]
      });
    });

    // Sort: same club first, then by venue name
    return list.sort((a, b) => {
      if (a.isSameClub && !b.isSameClub) return -1;
      if (!a.isSameClub && b.isSameClub) return 1;
      return a.venue.localeCompare(b.venue, 'es');
    });
  }, [allTeams, cleanClubName]);

  // Determine Origin coordinates for Google Maps Travel Time
  useEffect(() => {
    if (!isOpen) return;

    // Check simulated GPS
    const sim = getSimulatedGPS();
    if (sim.enabled && sim.latitude && sim.longitude) {
      setOriginCoords({ latitude: sim.latitude, longitude: sim.longitude });
      return;
    }

    // Try device GPS
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setOriginCoords({
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude
          });
        },
        () => {
          // Fallback to first non-rival team's coordinates if available
          const homeTeam = allTeams.find(t => !t.isRival && t.latitude && t.longitude);
          if (homeTeam && homeTeam.latitude && homeTeam.longitude) {
            setOriginCoords({ latitude: homeTeam.latitude, longitude: homeTeam.longitude });
          }
        },
        { enableHighAccuracy: false, timeout: 5000 }
      );
    } else {
      const homeTeam = allTeams.find(t => !t.isRival && t.latitude && t.longitude);
      if (homeTeam && homeTeam.latitude && homeTeam.longitude) {
        setOriginCoords({ latitude: homeTeam.latitude, longitude: homeTeam.longitude });
      }
    }
  }, [isOpen, allTeams]);

  // Fetch travel times whenever originCoords or venues are available
  useEffect(() => {
    if (!originCoords) return;

    availableClubVenues.forEach(async (v) => {
      if (v.latitude != null && v.longitude != null) {
        const key = v.id;
        if (!travelTimes[key] && !loadingTravelTimes[key]) {
          setLoadingTravelTimes(prev => ({ ...prev, [key]: true }));
          try {
            const tt = await getTravelTime(originCoords, { latitude: v.latitude, longitude: v.longitude });
            if (tt) {
              setTravelTimes(prev => ({ ...prev, [key]: tt }));
            }
          } catch (e) {
            // Silently ignore
          } finally {
            setLoadingTravelTimes(prev => ({ ...prev, [key]: false }));
          }
        }
      }
    });
  }, [originCoords, availableClubVenues]);

  // Initialize or re-sync when modal opens (runs exactly once per open session)
  const wasOpenRef = React.useRef(false);

  useEffect(() => {
    if (isOpen) {
      if (!wasOpenRef.current) {
        setVenue(initialData.venue || '');
        setStreetAddress(initialData.streetAddress || '');
        setPostalCode(initialData.postalCode || '');
        setCity(initialData.city || '');
        setProvince(initialData.province || '');
        setLatitude(initialData.latitude);
        setLongitude(initialData.longitude);
        setGoogleMapsUrl(initialData.googleMapsUrl || '');
        setCoordinates(initialData.coordinates || (initialData.latitude != null && initialData.longitude != null ? formatCoordinates(initialData.longitude, initialData.latitude) : ''));
        setMapsUrlInput(initialData.googleMapsUrl || '');
        setResolveFeedback(null);
        setLogosFeedback(null);
        setCategorySelectorOpenFor(null);
        setCustomizingSingleCategory(null);
        setManagingVenueId(null);
        setCategoryVenuePickerTeamId(null);
        setVenueSearchResults([]);
        setVenueSearchInput(initialData.city || '');

        if (currentTeamId) {
          setSelectedCustomTeamIds([currentTeamId]);
        } else {
          setSelectedCustomTeamIds(clubTeams.map(t => t.id));
        }

        // Check requested tab
        if (initialTab) {
          setActiveTab(initialTab);
        } else {
          const hasSameClubVenues = availableClubVenues.some(v => v.isSameClub);
          if (hasSameClubVenues) {
            setActiveTab('available');
          } else {
            setActiveTab('custom');
          }
        }
        wasOpenRef.current = true;
      }
    } else {
      wasOpenRef.current = false;
    }
    // Only re-run when the modal is opened/closed to prevent input resets during editing
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  // Check if current team in edition is already in the club list
  const isCurrentTeamInClubList = useMemo(() => {
    if (currentTeamId) {
      return clubTeams.some(t => t.id === currentTeamId);
    }
    return false;
  }, [clubTeams, currentTeamId]);

  // Unique logos used across the club
  const clubLogos = useMemo(() => {
    const map = new Map<string, { logoUrl: string; source: string }>();
    if (currentLogo && currentLogo.trim()) {
      map.set(currentLogo, { logoUrl: currentLogo, source: 'Equipo actual' });
    }
    clubTeams.forEach(t => {
      if (t.logoUrl && t.logoUrl.trim() && !map.has(t.logoUrl)) {
        map.set(t.logoUrl, { logoUrl: t.logoUrl, source: getTeamFullCategoryName(t) || t.name });
      }
    });
    return Array.from(map.values());
  }, [clubTeams, currentLogo]);

  // Helper for category badge styling
  const getCategoryBadgeClass = (category?: string) => {
    const norm = (category || '').toLowerCase();
    if (norm.includes('senior')) return 'bg-blue-500/20 text-blue-300 border-blue-500/30';
    if (norm.includes('juvenil')) return 'bg-purple-500/20 text-purple-300 border-purple-500/30';
    if (norm.includes('cadete') || norm.includes('cadet')) return 'bg-indigo-500/20 text-indigo-300 border-indigo-500/30';
    if (norm.includes('infantil')) return 'bg-cyan-500/20 text-cyan-300 border-cyan-500/30';
    if (norm.includes('alevin') || norm.includes('alevín')) return 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30';
    if (norm.includes('benjamin') || norm.includes('benjamín')) return 'bg-amber-500/20 text-amber-300 border-amber-500/30';
    if (norm.includes('prebenjamin') || norm.includes('prebenjamín')) return 'bg-orange-500/20 text-orange-300 border-orange-500/30';
    if (norm.includes('escoleta')) return 'bg-pink-500/20 text-pink-300 border-pink-500/30';
    if (norm.includes('femen')) return 'bg-rose-500/20 text-rose-300 border-rose-500/30';
    if (norm.includes('veteran')) return 'bg-zinc-700/40 text-zinc-300 border-zinc-600/40';
    return 'bg-zinc-800 text-zinc-300 border-white/10';
  };

  // Actions for Category Crests
  const handleApplyLogoToTeam = async (targetTeamId: string, logoUrl: string, categoryLabel?: string) => {
    if (targetTeamId === 'CURRENT') {
      onSelectCurrentTeamLogo?.(logoUrl);
      if (currentTeamId) {
        await onUpdateTeamLogo?.(currentTeamId, logoUrl);
      }
      setLogosFeedback({
        message: `⭐ Escudo asignado al equipo actual (${categoryLabel || currentCategory || 'Senior'})`,
        success: true
      });
      setCategorySelectorOpenFor(null);
      setCustomizingSingleCategory(null);
      return;
    }

    if (onUpdateTeamLogo) {
      await onUpdateTeamLogo(targetTeamId, logoUrl);
    }
    if (targetTeamId === currentTeamId) {
      onSelectCurrentTeamLogo?.(logoUrl);
    }
    setLogosFeedback({
      message: `✅ Escudo actualizado para ${categoryLabel || 'la categoría'}`,
      success: true
    });
    setCategorySelectorOpenFor(null);
    setCustomizingSingleCategory(null);
  };

  const handleApplyBatchLogo = async (logoUrl: string) => {
    if (!logoUrl) return;
    setIsApplyingBatch(true);
    try {
      const allTargetIds = clubTeams.map(t => t.id);
      if (onBatchUpdateLogos && allTargetIds.length > 0) {
        await onBatchUpdateLogos(allTargetIds, logoUrl);
      } else if (onUpdateTeamLogo) {
        for (const t of clubTeams) {
          await onUpdateTeamLogo(t.id, logoUrl);
        }
      }
      onSelectCurrentTeamLogo?.(logoUrl);
      setLogosFeedback({
        message: `⚡ Escudo institucional aplicado a todas las categorías de ${clubTitle}`,
        success: true
      });
    } catch (err) {
      setLogosFeedback({
        message: '❌ Error al aplicar el escudo a todas las categorías.',
        success: false
      });
    } finally {
      setIsApplyingBatch(false);
      setCategorySelectorOpenFor(null);
    }
  };

  // Handle resolving a Google Maps Link
  const handleResolveMapsLink = async () => {
    const raw = mapsUrlInput.trim();
    if (!raw) return;

    setIsResolvingUrl(true);
    setResolveFeedback(null);

    try {
      const res = await resolveMapsLinkOrQuery(raw);
      if (res && res.latitude != null && res.longitude != null) {
        if (res.venue) setVenue(res.venue);
        if (res.streetAddress) setStreetAddress(res.streetAddress);
        if (res.postalCode) setPostalCode(res.postalCode);
        if (res.city) setCity(res.city);
        if (res.province) setProvince(res.province);
        setLatitude(res.latitude);
        setLongitude(res.longitude);
        setGoogleMapsUrl(res.googleMapsUrl || raw);
        setCoordinates(res.coordinates || formatCoordinates(res.longitude, res.latitude));
        setResolveFeedback({
          message: `✅ Ubicación detectada con éxito: ${res.venue || 'Pabellón'} (${res.city || ''})`,
          success: true
        });
      } else {
        setResolveFeedback({
          message: '⚠️ No se pudieron extraer coordenadas exactas. Puedes rellenar los datos a continuación.',
          success: false
        });
      }
    } catch (err: any) {
      setResolveFeedback({
        message: '❌ Error al procesar el enlace de Google Maps.',
        success: false
      });
    } finally {
      setIsResolvingUrl(false);
    }
  };

  // Handle searching sports facilities with Google Maps Places API
  const handleSearchFacilities = async () => {
    const term = (venueSearchInput || city || venue).trim();
    if (!term) return;

    setIsSearchingVenues(true);
    try {
      const results = await searchSportsVenues(term, city || term);
      setVenueSearchResults(results);
      if (results.length === 0) {
        setResolveFeedback({
          message: `No se encontraron pistas para "${term}". Puedes escribir los datos manualmente o usar GPS.`,
          success: false
        });
      }
    } catch (err) {
      console.error('Error buscando pistas:', err);
    } finally {
      setIsSearchingVenues(false);
    }
  };

  // Select an existing venue from the club/app list
  const handleSelectExistingVenue = (item: typeof availableClubVenues[0]) => {
    setVenue(item.venue);
    setStreetAddress(item.streetAddress || '');
    if (item.postalCode) setPostalCode(item.postalCode);
    setCity(item.city || '');
    if (item.province) setProvince(item.province);
    setLatitude(item.latitude);
    setLongitude(item.longitude);
    const mapsUrl = (item.latitude != null && item.longitude != null)
      ? `https://www.google.com/maps?q=${item.latitude},${item.longitude}`
      : (item.googleMapsUrl || (item.venue ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(item.venue + ' ' + (item.streetAddress ? item.streetAddress + ' ' : '') + item.city)}` : ''));
    setGoogleMapsUrl(mapsUrl);
    setCoordinates(item.coordinates || (item.latitude != null && item.longitude != null ? formatCoordinates(item.longitude, item.latitude) : ''));
    setResolveFeedback({
      message: `✅ Pista asignada: ${item.venue}`,
      success: true
    });
  };

  // Select a discovered facility from Google Maps search
  const handleSelectDiscoveredFacility = (fac: ResolvedPlaceInfo) => {
    if (fac.venue) setVenue(fac.venue);
    if (fac.streetAddress) setStreetAddress(fac.streetAddress);
    if (fac.postalCode) setPostalCode(fac.postalCode);
    if (fac.city) setCity(fac.city);
    if (fac.province) setProvince(fac.province);
    setLatitude(fac.latitude);
    setLongitude(fac.longitude);
    const mapsUrl = (fac.latitude != null && fac.longitude != null)
      ? `https://www.google.com/maps?q=${fac.latitude},${fac.longitude}`
      : (fac.googleMapsUrl || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(fac.venue + ' ' + (fac.streetAddress ? fac.streetAddress + ' ' : '') + (fac.city || ''))}`);
    setGoogleMapsUrl(mapsUrl);
    setCoordinates(fac.coordinates || (fac.latitude != null && fac.longitude != null ? formatCoordinates(fac.longitude, fac.latitude) : ''));
    setResolveFeedback({
      message: `✅ Pista y chincheta exacta seleccionadas: ${fac.venue}`,
      success: true
    });
  };

  // Auto-detect GPS using device or simulation
  const handleDetectGPS = async () => {
    const simulated = getSimulatedGPS();
    setIsDetectingGps(true);
    setResolveFeedback(null);

    try {
      if (simulated.enabled) {
        const lat = simulated.latitude;
        const lng = simulated.longitude;
        setLatitude(lat);
        setLongitude(lng);
        setCoordinates(formatCoordinates(lng, lat));
        const res = await getGoogleLocationFromCoords(lat, lng);
        if (res.buildingOrPointOfInterest) setVenue(res.buildingOrPointOfInterest);
        else if (res.shortLocation && !venue) setVenue(res.shortLocation);
        if (res.streetAddress) setStreetAddress(res.streetAddress);
        if (res.postalCode) setPostalCode(res.postalCode);
        if (res.locality) setCity(res.locality);
        if (res.province) setProvince(res.province);
        setResolveFeedback({
          message: `✅ Ubicación GPS simulada aplicada (${lat.toFixed(4)}, ${lng.toFixed(4)})`,
          success: true
        });
        return;
      }

      if (!navigator.geolocation) {
        setResolveFeedback({
          message: '❌ Geolocalización no soportada en este navegador.',
          success: false
        });
        return;
      }

      navigator.geolocation.getCurrentPosition(
        async (pos) => {
          const lat = pos.coords.latitude;
          const lng = pos.coords.longitude;
          setLatitude(lat);
          setLongitude(lng);
          setCoordinates(formatCoordinates(lng, lat));
          try {
            const res = await getGoogleLocationFromCoords(lat, lng);
            if (res.buildingOrPointOfInterest) setVenue(res.buildingOrPointOfInterest);
            else if (res.shortLocation && !venue) setVenue(res.shortLocation);
            if (res.streetAddress) setStreetAddress(res.streetAddress);
            if (res.postalCode) setPostalCode(res.postalCode);
            if (res.locality) setCity(res.locality);
            if (res.province) setProvince(res.province);
          } catch (err) {
            // Coords still saved
          }
          setResolveFeedback({
            message: `✅ Coordenadas GPS del dispositivo detectadas (${lat.toFixed(4)}, ${lng.toFixed(4)})`,
            success: true
          });
          setIsDetectingGps(false);
        },
        (err) => {
          setIsDetectingGps(false);
          setResolveFeedback({
            message: '❌ No se pudo obtener la señal GPS del dispositivo.',
            success: false
          });
        },
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
      );
    } catch (err) {
      setIsDetectingGps(false);
      setResolveFeedback({
        message: '❌ Error al detectar ubicación GPS.',
        success: false
      });
    }
  };

  // Submit and save with category scope support
  const handleSave = async () => {
    const finalMapsUrl = (latitude != null && longitude != null)
      ? `https://www.google.com/maps?q=${latitude},${longitude}`
      : (googleMapsUrl.trim() || (venue ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(venue + ' ' + (streetAddress ? streetAddress + ' ' : '') + city)}` : undefined));

    const locData: TeamLocationData = {
      venue: venue.trim(),
      streetAddress: streetAddress.trim(),
      postalCode: postalCode.trim() || undefined,
      city: city.trim(),
      province: province.trim() || undefined,
      latitude,
      longitude,
      googleMapsUrl: finalMapsUrl,
      coordinates: coordinates.trim() || (latitude != null && longitude != null ? formatCoordinates(longitude, latitude) : undefined)
    };

    // If batch assignment is active in custom tab
    if (activeTab === 'custom' && onAssignVenueToTeams) {
      if (applyScope === 'all') {
        const allIds = clubTeams.map(t => t.id);
        if (allIds.length > 0) {
          await onAssignVenueToTeams(allIds, locData);
        }
      } else if (applyScope === 'custom' && selectedCustomTeamIds.length > 0) {
        await onAssignVenueToTeams(selectedCustomTeamIds, locData);
      }
    }

    onSave(locData);
    onClose();
  };

  // Clear location
  const handleClear = () => {
    setVenue('');
    setStreetAddress('');
    setPostalCode('');
    setCity('');
    setProvince('');
    setLatitude(undefined);
    setLongitude(undefined);
    setGoogleMapsUrl('');
    setCoordinates('');
    setResolveFeedback(null);
  };

  // Assign a venue to selected categories from the "Pistas Disponibles" tab
  const handleOpenManageCategoriesForVenue = (venueItem: typeof availableClubVenues[0]) => {
    setManagingVenueId(venueItem.id);
    const existingTeamIds = venueItem.associatedTeams.map(t => t.id);
    setAssignedCategoryTeamIds(existingTeamIds);
  };

  const handleSaveAssignedCategoriesForVenue = async (venueItem: typeof availableClubVenues[0]) => {
    if (!onAssignVenueToTeams) return;
    setIsSavingVenueCategories(true);

    const venueData: TeamLocationData = {
      venue: venueItem.venue,
      streetAddress: venueItem.streetAddress,
      postalCode: venueItem.postalCode,
      city: venueItem.city,
      province: venueItem.province,
      latitude: venueItem.latitude,
      longitude: venueItem.longitude,
      googleMapsUrl: venueItem.googleMapsUrl,
      coordinates: venueItem.coordinates
    };

    try {
      if (assignedCategoryTeamIds.length > 0) {
        await onAssignVenueToTeams(assignedCategoryTeamIds, venueData);
      }
      setResolveFeedback({
        message: `✅ Pista "${venueItem.venue}" asignada a ${assignedCategoryTeamIds.length} categoría(s).`,
        success: true
      });
      setManagingVenueId(null);
    } catch (err) {
      console.error('Error asignando pista a categorías:', err);
    } finally {
      setIsSavingVenueCategories(false);
    }
  };

  // Assign a venue directly to a single team in "categories" tab
  const handleDirectAssignVenueToTeam = async (targetTeam: Team, venueItem: typeof availableClubVenues[0]) => {
    const venueData: TeamLocationData = {
      venue: venueItem.venue,
      streetAddress: venueItem.streetAddress,
      postalCode: venueItem.postalCode,
      city: venueItem.city,
      province: venueItem.province,
      latitude: venueItem.latitude,
      longitude: venueItem.longitude,
      googleMapsUrl: venueItem.googleMapsUrl,
      coordinates: venueItem.coordinates
    };

    if (onAssignVenueToTeams) {
      await onAssignVenueToTeams([targetTeam.id], venueData);
    }

    if (currentTeamId === targetTeam.id) {
      setVenue(venueItem.venue);
      setStreetAddress(venueItem.streetAddress || '');
      setPostalCode(venueItem.postalCode || '');
      setCity(venueItem.city || '');
      setProvince(venueItem.province || '');
      setLatitude(venueItem.latitude);
      setLongitude(venueItem.longitude);
      setGoogleMapsUrl(venueItem.googleMapsUrl || '');
      setCoordinates(venueItem.coordinates || '');
    }

    setCategoryVenuePickerTeamId(null);
    setResolveFeedback({
      message: `✅ Pista actualizada para ${getTeamFullCategoryName(targetTeam) || targetTeam.name}: ${venueItem.venue}`,
      success: true
    });
  };

  const sameClubVenues = availableClubVenues.filter(v => v.isSameClub);
  const otherVenues = availableClubVenues.filter(v => !v.isSameClub);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[800] bg-zinc-950 flex flex-col w-full h-full min-h-screen max-h-screen overflow-hidden animate-fadeIn">
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 8 }}
        className="flex flex-col w-full h-full flex-1 overflow-hidden"
      >
        {/* Full-Page Seamless Header */}
        <header className="px-4 sm:px-8 py-3.5 border-b border-white/10 bg-zinc-900/90 backdrop-blur-md flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3.5 min-w-0">
            <button
              type="button"
              onClick={onClose}
              className="p-2 -ml-2 text-zinc-400 hover:text-white rounded-xl hover:bg-white/10 transition-colors cursor-pointer flex items-center gap-1.5 shrink-0"
              title="Volver"
            >
              <ArrowLeft className="w-5 h-5" />
              <span className="hidden sm:inline text-xs font-bold">Volver</span>
            </button>
            <div className="w-10 h-10 rounded-2xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 flex items-center justify-center shrink-0 shadow-inner">
              {activeTab === 'logos' ? <Shield className="w-5 h-5 text-amber-400" /> : <MapPin className="w-5 h-5 text-emerald-400" />}
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-black text-white truncate flex items-center gap-2">
                <span>{clubTitle}</span>
                <span className="text-[10px] uppercase font-black px-2.5 py-0.5 rounded-full bg-white/10 border border-white/10 text-zinc-300">
                  {isRival ? 'Rival' : 'Local'}
                </span>
              </h2>
              <p className="text-xs text-zinc-400 truncate">
                {activeTab === 'logos' 
                  ? 'Gestión de escudos y categorías del club' 
                  : activeTab === 'categories'
                  ? `Asignación de pistas por categoría (${clubTeams.length} categorías)`
                  : (venue ? `${venue} • ${[streetAddress, postalCode ? `CP ${postalCode}` : '', city, province].filter(Boolean).join(', ')}` : 'Asignar sede, pabellón y datos Google Maps')}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="p-2 text-zinc-400 hover:text-white rounded-xl hover:bg-white/10 transition-colors cursor-pointer"
              title="Cerrar"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </header>

        {/* Tab Navigation Full Width */}
        <nav className="px-4 sm:px-8 pt-3 pb-2 border-b border-white/5 bg-zinc-900/40 flex gap-2 overflow-x-auto shrink-0 custom-scrollbar">
          <button
            type="button"
            onClick={() => setActiveTab('available')}
            className={`px-4 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-2 cursor-pointer shrink-0 ${
              activeTab === 'available'
                ? 'bg-emerald-500 text-black shadow-lg shadow-emerald-500/20'
                : 'text-zinc-400 hover:text-white hover:bg-white/5'
            }`}
          >
            <Building2 className="w-4 h-4" />
            <span>Pistas ({availableClubVenues.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('categories')}
            className={`px-4 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-2 cursor-pointer shrink-0 ${
              activeTab === 'categories'
                ? 'bg-emerald-500 text-black shadow-lg shadow-emerald-500/20'
                : 'text-zinc-400 hover:text-white hover:bg-white/5'
            }`}
          >
            <LayoutGrid className="w-4 h-4" />
            <span>Por Categoría</span>
            {clubTeams.length > 0 && (
              <span className={`text-[10px] font-black px-1.5 py-0.2 rounded-full ${
                activeTab === 'categories' ? 'bg-black text-emerald-300' : 'bg-emerald-500/20 text-emerald-300'
              }`}>
                {clubTeams.length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('custom')}
            className={`px-4 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-2 cursor-pointer shrink-0 ${
              activeTab === 'custom'
                ? 'bg-emerald-500 text-black shadow-lg shadow-emerald-500/20'
                : 'text-zinc-400 hover:text-white hover:bg-white/5'
            }`}
          >
            <Plus className="w-4 h-4" />
            <span>Nueva Pista / Google Maps</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('logos')}
            className={`px-4 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-2 cursor-pointer shrink-0 ${
              activeTab === 'logos'
                ? 'bg-amber-500 text-black shadow-lg shadow-amber-500/20'
                : 'text-zinc-400 hover:text-white hover:bg-white/5'
            }`}
          >
            <Shield className="w-4 h-4" />
            <span>Escudos</span>
          </button>
        </nav>

        {/* Modal Body: Full Page Canvas */}
        <main className="flex-1 overflow-y-auto w-full custom-scrollbar">
          <div className="max-w-4xl mx-auto p-4 sm:p-8 space-y-6">
          {/* Feedback Banner */}
          {resolveFeedback && (
            <div
              className={`p-3 rounded-xl text-xs font-bold border flex items-center justify-between gap-2 animate-fadeIn ${
                resolveFeedback.success
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                  : 'bg-amber-500/10 border-amber-500/30 text-amber-300'
              }`}
            >
              <div className="flex items-center gap-2">
                {resolveFeedback.success ? <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" /> : <AlertCircle className="w-4 h-4 shrink-0 text-amber-400" />}
                <span>{resolveFeedback.message}</span>
              </div>
              <button
                type="button"
                onClick={() => setResolveFeedback(null)}
                className="text-zinc-400 hover:text-white p-1 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* TAB 1: PISTAS DISPONIBLES */}
          {activeTab === 'available' && (
            <div className="space-y-4 animate-fadeIn">
              <div className="text-xs text-zinc-400 leading-relaxed bg-black/30 p-3 rounded-xl border border-white/5 flex items-start gap-2">
                <Car className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <span>
                  Los tiempos de viaje (ETA) y distancias se calculan en tiempo real con <strong className="text-white">Google Maps</strong>. Puedes asignar cada pista a una o varias categorías del club.
                </span>
              </div>

              {/* Same club venues */}
              {sameClubVenues.length > 0 && (
                <div className="space-y-2">
                  <span className="text-[11px] font-black uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
                    <Shield className="w-3.5 h-3.5" />
                    Pistas registradas de {clubTitle} ({sameClubVenues.length})
                  </span>
                  <div className="space-y-2.5">
                    {sameClubVenues.map((item) => {
                      const isSelected = venue.toLowerCase() === item.venue.toLowerCase() && (item.city ? city.toLowerCase() === item.city.toLowerCase() : true);
                      const tt = travelTimes[item.id];
                      const isManagingThisVenue = managingVenueId === item.id;

                      return (
                        <div
                          key={item.id}
                          className={`p-3.5 rounded-2xl border transition-all flex flex-col gap-2 ${
                            isSelected
                              ? 'bg-emerald-500/15 border-emerald-500 text-white shadow-md shadow-emerald-500/10'
                              : 'bg-black/40 hover:bg-zinc-800/80 border-white/10 hover:border-emerald-500/30 text-zinc-300'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div 
                              onClick={() => handleSelectExistingVenue(item)}
                              className="min-w-0 flex-1 cursor-pointer"
                            >
                              <div className="flex items-center gap-2">
                                <Building2 className={`w-4 h-4 shrink-0 ${isSelected ? 'text-emerald-400' : 'text-zinc-500'}`} />
                                <p className="text-sm font-black text-white truncate">{item.venue}</p>
                                {isSelected && (
                                  <span className="bg-emerald-500 text-black text-[10px] font-black px-1.5 py-0.5 rounded-md shrink-0">
                                    Pista Actual
                                  </span>
                                )}
                              </div>

                              {/* Dirección y datos Google Maps */}
                              <div className="space-y-0.5 mt-1 ml-6 text-xs text-zinc-400">
                                {item.streetAddress && (
                                  <p className="flex items-center gap-1.5 truncate">
                                    <MapPin className="w-3 h-3 text-zinc-500 shrink-0" />
                                    <span>{item.streetAddress}</span>
                                  </p>
                                )}
                                {(item.postalCode || item.city || item.province) && (
                                  <p className="flex items-center gap-1.5 truncate">
                                    <Globe className="w-3 h-3 text-purple-400 shrink-0" />
                                    <span>
                                      {[
                                        item.postalCode ? `CP ${item.postalCode}` : '',
                                        item.city,
                                        item.province
                                      ].filter(Boolean).join(' • ')}
                                    </span>
                                  </p>
                                )}
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={() => handleSelectExistingVenue(item)}
                              className={`px-3 py-1.5 rounded-xl text-xs font-black shrink-0 transition-colors cursor-pointer ${
                                isSelected
                                  ? 'bg-emerald-500 text-black'
                                  : 'bg-white/10 hover:bg-emerald-500 hover:text-black text-white'
                              }`}
                            >
                              {isSelected ? 'Seleccionada' : 'Seleccionar'}
                            </button>
                          </div>

                          {/* Live Google Maps Travel Time (ETA) Badge */}
                          <div className="flex items-center gap-2 flex-wrap ml-6 pt-1 border-t border-white/5">
                            {tt ? (
                              <div className="flex items-center gap-2">
                                <span className="text-[11px] font-black bg-blue-500/20 text-blue-300 border border-blue-500/30 px-2 py-0.5 rounded-lg flex items-center gap-1.5 shadow-sm">
                                  <Car className="w-3.5 h-3.5 text-blue-400" />
                                  <span>{tt.durationText}</span>
                                  <span className="text-zinc-400">({tt.distanceKm})</span>
                                </span>
                                {tt.routeDescription && (
                                  <span className="text-[10px] text-zinc-400 font-medium truncate">
                                    vía {tt.routeDescription}
                                  </span>
                                )}
                              </div>
                            ) : loadingTravelTimes[item.id] ? (
                              <span className="text-[10px] text-zinc-500 flex items-center gap-1">
                                <Loader2 className="w-3 h-3 animate-spin" />
                                <span>Calculando tiempo Google Maps...</span>
                              </span>
                            ) : null}

                            {/* Link Cómo Llegar */}
                            <a
                              href={item.googleMapsUrl || (item.latitude != null && item.longitude != null ? `https://www.google.com/maps/dir/?api=1&destination=${item.latitude},${item.longitude}` : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(item.venue + ' ' + item.city)}`)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[11px] text-emerald-400 hover:text-emerald-300 font-bold flex items-center gap-1 ml-auto cursor-pointer"
                            >
                              <span>Cómo llegar</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          </div>

                          {/* Associated Categories Pill List */}
                          <div className="mt-1 pt-2 border-t border-white/5 flex items-center justify-between gap-2 flex-wrap">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="text-[10px] font-bold text-zinc-400">Categorías:</span>
                              {item.associatedTeams.map((t) => (
                                <span
                                  key={t.id}
                                  className={`text-[9px] font-bold px-1.5 py-0.5 rounded border ${getCategoryBadgeClass(t.category)}`}
                                >
                                  {getTeamFullCategoryName(t) || t.category || t.name}
                                </span>
                              ))}
                              {item.associatedTeams.length === 0 && (
                                <span className="text-[10px] text-zinc-500 italic">Sin categorías asignadas</span>
                              )}
                            </div>

                            {/* Button to manage categories for this court */}
                            {clubTeams.length > 0 && onAssignVenueToTeams && (
                              <button
                                type="button"
                                onClick={() => isManagingThisVenue ? setManagingVenueId(null) : handleOpenManageCategoriesForVenue(item)}
                                className="text-[10px] font-bold text-emerald-400 hover:text-emerald-300 hover:underline flex items-center gap-1 cursor-pointer"
                              >
                                <span>{isManagingThisVenue ? 'Cerrar asignación' : 'Asignar a categorías'}</span>
                                {isManagingThisVenue ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                              </button>
                            )}
                          </div>

                          {/* Inline Category Assignment Panel */}
                          {isManagingThisVenue && (
                            <div className="mt-2 p-3 bg-zinc-950/80 rounded-xl border border-emerald-500/30 space-y-3 animate-fadeIn">
                              <p className="text-[11px] font-bold text-white">
                                Selecciona qué categorías de {clubTitle} juegan en {item.venue}:
                              </p>
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-48 overflow-y-auto custom-scrollbar">
                                {clubTeams.map((t) => {
                                  const isChecked = assignedCategoryTeamIds.includes(t.id);
                                  return (
                                    <label
                                      key={t.id}
                                      onClick={() => {
                                        setAssignedCategoryTeamIds(prev => 
                                          isChecked ? prev.filter(id => id !== t.id) : [...prev, t.id]
                                        );
                                      }}
                                      className={`p-2 rounded-lg border text-xs font-bold flex items-center gap-2 cursor-pointer transition-all ${
                                        isChecked
                                          ? 'bg-emerald-500/20 border-emerald-500 text-white'
                                          : 'bg-black/40 border-white/5 text-zinc-400 hover:text-white'
                                      }`}
                                    >
                                      {isChecked ? <CheckSquare className="w-4 h-4 text-emerald-400 shrink-0" /> : <Square className="w-4 h-4 text-zinc-600 shrink-0" />}
                                      <span className="truncate">{getTeamFullCategoryName(t) || t.name}</span>
                                    </label>
                                  );
                                })}
                              </div>
                              <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/10">
                                <button
                                  type="button"
                                  onClick={() => setAssignedCategoryTeamIds(clubTeams.map(t => t.id))}
                                  className="text-[10px] text-zinc-400 hover:text-white font-bold cursor-pointer"
                                >
                                  Seleccionar todas
                                </button>
                                <div className="flex gap-2">
                                  <button
                                    type="button"
                                    onClick={() => setManagingVenueId(null)}
                                    className="px-3 py-1 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs font-bold rounded-lg cursor-pointer"
                                  >
                                    Cancelar
                                  </button>
                                  <button
                                    type="button"
                                    disabled={isSavingVenueCategories}
                                    onClick={() => handleSaveAssignedCategoriesForVenue(item)}
                                    className="px-3 py-1 bg-emerald-500 hover:bg-emerald-400 text-black text-xs font-black rounded-lg shadow-md shadow-emerald-500/20 cursor-pointer flex items-center gap-1"
                                  >
                                    {isSavingVenueCategories ? <Loader2 className="w-3 h-3 animate-spin" /> : <Check className="w-3 h-3" />}
                                    <span>Guardar Asignación</span>
                                  </button>
                                </div>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Other venues from other teams */}
              {otherVenues.length > 0 && (
                <div className="space-y-2 pt-2">
                  <span className="text-[11px] font-black uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5" />
                    Otras pistas guardadas en la aplicación
                  </span>
                  <div className="space-y-2 max-h-56 overflow-y-auto pr-1 custom-scrollbar">
                    {otherVenues.map((item) => {
                      const isSelected = venue.toLowerCase() === item.venue.toLowerCase() && (item.city ? city.toLowerCase() === item.city.toLowerCase() : true);
                      const tt = travelTimes[item.id];

                      return (
                        <div
                          key={item.id}
                          onClick={() => handleSelectExistingVenue(item)}
                          className={`p-3 rounded-xl border transition-all cursor-pointer flex flex-col gap-1.5 ${
                            isSelected
                              ? 'bg-emerald-500/15 border-emerald-500 text-white'
                              : 'bg-black/30 hover:bg-zinc-800/60 border-white/5 text-zinc-300'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-3">
                            <div className="min-w-0 flex-1">
                              <p className="text-xs font-bold text-white truncate">{item.venue}</p>
                              <p className="text-[11px] text-zinc-400 truncate">
                                {[
                                  item.streetAddress, 
                                  item.postalCode ? `CP ${item.postalCode}` : '', 
                                  item.city, 
                                  item.province
                                ].filter(Boolean).join(', ')}
                              </p>
                              {tt && (
                                <div className="flex items-center gap-2 mt-1">
                                  <span className="text-[10px] font-black bg-blue-500/20 text-blue-300 px-1.5 py-0.5 rounded flex items-center gap-1">
                                    <Car className="w-3 h-3 text-blue-400" />
                                    <span>{tt.durationText} ({tt.distanceKm})</span>
                                  </span>
                                </div>
                              )}
                            </div>
                            <button
                              type="button"
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold shrink-0 ${
                                isSelected
                                  ? 'bg-emerald-500 text-black'
                                  : 'bg-white/5 hover:bg-white/10 text-zinc-300'
                              }`}
                            >
                              {isSelected ? 'Elegida' : 'Elegir'}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Empty state if no venues exist yet */}
              {availableClubVenues.length === 0 && (
                <div className="p-8 border border-dashed border-white/10 rounded-2xl text-center space-y-3">
                  <div className="w-12 h-12 rounded-2xl bg-zinc-800 text-zinc-400 mx-auto flex items-center justify-center">
                    <Building2 className="w-6 h-6" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-white">No hay pistas previas registradas</p>
                    <p className="text-xs text-zinc-500 mt-1">Crea una nueva pista para este equipo y quedará guardada para su club.</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('custom')}
                    className="px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-black font-black text-xs rounded-xl shadow-lg shadow-emerald-500/20 cursor-pointer"
                  >
                    Crear Nueva Pista
                  </button>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: PISTAS POR CATEGORÍA (TAB DEDICADA) */}
          {activeTab === 'categories' && (
            <div className="space-y-4 animate-fadeIn">
              <div className="text-xs text-zinc-400 leading-relaxed bg-black/30 p-3 rounded-xl border border-white/5">
                Un club puede disponer de varias pistas asignadas según categoría (ej. Senior en Pabellón Central, Cadete en Polideportivo). Modifica la pista de cualquier categoría con un solo clic.
              </div>

              <div className="space-y-3">
                {clubTeams.length > 0 ? (
                  clubTeams.map((t) => {
                    const isPickerOpen = categoryVenuePickerTeamId === t.id;
                    const isCurrent = t.id === currentTeamId;
                    const currentTeamVenue = t.venue || 'Sin pista asignada';
                    const hasVenue = Boolean(t.venue);

                    return (
                      <div
                        key={t.id}
                        className={`p-3.5 rounded-2xl border transition-all flex flex-col gap-2.5 ${
                          isCurrent
                            ? 'bg-emerald-500/10 border-emerald-500/40 shadow-sm'
                            : 'bg-black/40 border-white/10'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex items-center gap-2.5 min-w-0">
                            {t.logoUrl ? (
                              <img
                                src={t.logoUrl}
                                alt={t.name}
                                className="w-7 h-7 rounded-lg object-contain bg-white/5 border border-white/10 shrink-0"
                                referrerPolicy="no-referrer"
                              />
                            ) : (
                              <div className="w-7 h-7 rounded-lg bg-emerald-500/20 text-emerald-400 font-black text-xs flex items-center justify-center shrink-0">
                                {t.name.slice(0, 2).toUpperCase()}
                              </div>
                            )}
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className={`text-[10px] font-black px-2 py-0.5 rounded border ${getCategoryBadgeClass(t.category)}`}>
                                  {getTeamFullCategoryName(t) || t.category || 'Senior'}
                                </span>
                                {isCurrent && (
                                  <span className="bg-emerald-500 text-black text-[9px] font-black px-1.5 py-0.2 rounded">
                                    Equipo en edición
                                  </span>
                                )}
                              </div>
                              <p className="text-xs font-bold text-white truncate mt-0.5">{t.name}</p>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => setCategoryVenuePickerTeamId(isPickerOpen ? null : t.id)}
                            className="px-3 py-1.5 bg-emerald-500/15 hover:bg-emerald-500 text-emerald-300 hover:text-black font-black text-xs rounded-xl transition-all flex items-center gap-1.5 cursor-pointer shrink-0 border border-emerald-500/30"
                          >
                            <Building2 className="w-3.5 h-3.5" />
                            <span>{isPickerOpen ? 'Cerrar' : 'Cambiar Pista'}</span>
                            {isPickerOpen ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                          </button>
                        </div>

                        {/* Current venue details for this category */}
                        <div className="p-2.5 bg-zinc-950/60 rounded-xl border border-white/5 space-y-1 text-xs">
                          <div className="flex items-center gap-2">
                            <Building2 className={`w-3.5 h-3.5 ${hasVenue ? 'text-emerald-400' : 'text-zinc-600'}`} />
                            <span className={`font-bold ${hasVenue ? 'text-white' : 'text-zinc-500 italic'}`}>
                              {currentTeamVenue}
                            </span>
                          </div>
                          {t.streetAddress && (
                            <p className="text-[11px] text-zinc-400 ml-5 truncate">
                              {t.streetAddress} {t.postalCode ? `(CP ${t.postalCode})` : ''} {t.city ? `• ${t.city}` : ''}
                            </p>
                          )}
                        </div>

                        {/* Venue selector dropdown list */}
                        {isPickerOpen && (
                          <div className="mt-1 p-3 bg-zinc-950 rounded-xl border border-emerald-500/30 space-y-2 animate-fadeIn">
                            <p className="text-[11px] font-bold text-emerald-400">
                              Seleccionar pista para {getTeamFullCategoryName(t) || t.name}:
                            </p>
                            <div className="space-y-1.5 max-h-48 overflow-y-auto custom-scrollbar">
                              {availableClubVenues.map((vItem) => {
                                const isThisAssigned = t.venue?.toLowerCase() === vItem.venue.toLowerCase();
                                const tt = travelTimes[vItem.id];

                                return (
                                  <div
                                    key={vItem.id}
                                    onClick={() => handleDirectAssignVenueToTeam(t, vItem)}
                                    className={`p-2 rounded-lg border text-xs flex items-center justify-between gap-2 cursor-pointer transition-all ${
                                      isThisAssigned
                                        ? 'bg-emerald-500/20 border-emerald-500 text-white font-bold'
                                        : 'bg-zinc-900 hover:bg-zinc-800 border-white/5 text-zinc-300'
                                    }`}
                                  >
                                    <div className="min-w-0 flex-1">
                                      <p className="font-bold truncate">{vItem.venue}</p>
                                      <p className="text-[10px] text-zinc-400 truncate">
                                        {[vItem.streetAddress, vItem.city].filter(Boolean).join(' • ')}
                                      </p>
                                      {tt && (
                                        <span className="text-[9px] font-mono text-blue-300 mt-0.5 inline-block">
                                          🚗 {tt.durationText} ({tt.distanceKm})
                                        </span>
                                      )}
                                    </div>
                                    <button
                                      type="button"
                                      className={`px-2 py-1 rounded text-[10px] font-black shrink-0 ${
                                        isThisAssigned ? 'bg-emerald-500 text-black' : 'bg-white/10 text-white'
                                      }`}
                                    >
                                      {isThisAssigned ? 'Asignada' : 'Asignar'}
                                    </button>
                                  </div>
                                );
                              })}
                            </div>
                            <div className="pt-2 border-t border-white/10 flex justify-end">
                              <button
                                type="button"
                                onClick={() => setActiveTab('custom')}
                                className="text-xs text-emerald-400 hover:underline font-bold flex items-center gap-1 cursor-pointer"
                              >
                                <Plus className="w-3.5 h-3.5" />
                                <span>Dar de alta nueva pista en Google Maps</span>
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })
                ) : (
                  <div className="p-8 border border-dashed border-white/10 rounded-2xl text-center space-y-2">
                    <p className="text-sm font-bold text-white">No hay otras categorías registradas para este club</p>
                    <p className="text-xs text-zinc-500">Al crear más equipos de {clubTitle}, aparecerán aquí para asignarles pista.</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 3: NUEVA PISTA / GOOGLE MAPS FORM */}
          {activeTab === 'custom' && (
            <div className="space-y-4 animate-fadeIn">
              {/* Paste Google Maps Link Tool */}
              <div className="p-3.5 bg-black/40 border border-white/10 rounded-2xl space-y-2">
                <label className="text-[11px] font-bold uppercase text-zinc-400 flex items-center gap-1.5">
                  <ExternalLink className="w-3.5 h-3.5 text-blue-400" />
                  Pegar Enlace de Google Maps (Recomendado)
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={mapsUrlInput}
                    onChange={(e) => setMapsUrlInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleResolveMapsLink();
                      }
                    }}
                    placeholder="https://maps.app.goo.gl/... o https://www.google.com/maps?q=..."
                    className="flex-1 bg-black/40 border border-white/10 rounded-xl p-2.5 text-xs text-white placeholder-zinc-500 focus:border-blue-500 outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleResolveMapsLink}
                    disabled={isResolvingUrl || !mapsUrlInput.trim()}
                    className="px-3.5 py-2 bg-blue-600 hover:bg-blue-500 disabled:opacity-40 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors shrink-0 cursor-pointer"
                  >
                    {isResolvingUrl ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                    Detectar
                  </button>
                </div>
                <p className="text-[10px] text-zinc-400">
                  Pega el enlace de Google Maps para extraer el nombre del pabellón, dirección, código postal, municipio y coordenadas GPS automáticamente.
                </p>
              </div>

              {/* Search Sports Facilities by City with Google Maps Places API */}
              <div className="space-y-2">
                <label className="text-[11px] font-bold uppercase text-zinc-400 flex items-center gap-1.5">
                  <Search className="w-3.5 h-3.5 text-emerald-400" />
                  Buscar Pabellón / Pista con Google Maps
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={venueSearchInput}
                    onChange={(e) => setVenueSearchInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleSearchFacilities();
                      }
                    }}
                    placeholder="Ej. Vilafant, Mataró, Ripollet, Pabellón..."
                    className="flex-1 bg-black/40 border border-white/10 rounded-xl p-2.5 text-xs text-white placeholder-zinc-500 focus:border-emerald-400 outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleSearchFacilities}
                    disabled={isSearchingVenues || !venueSearchInput.trim()}
                    className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors shrink-0 cursor-pointer"
                  >
                    {isSearchingVenues ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
                    Buscar
                  </button>
                </div>

                {venueSearchResults.length > 0 && (
                  <div className="space-y-2 max-h-60 overflow-y-auto bg-black/40 border border-white/10 rounded-2xl p-3 custom-scrollbar">
                    <span className="text-[11px] font-black text-zinc-400 uppercase tracking-wider block mb-1">
                      Pistas encontradas en Google Maps (haz clic para rellenar):
                    </span>
                    {venueSearchResults.map((fac, idx) => (
                      <div
                        key={idx}
                        onClick={() => handleSelectDiscoveredFacility(fac)}
                        className="p-3 bg-zinc-900/90 hover:bg-zinc-800 border border-white/5 hover:border-emerald-500/40 rounded-xl cursor-pointer transition-all flex items-center justify-between gap-3 group"
                      >
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <p className="text-xs font-black text-white group-hover:text-emerald-300 transition-colors truncate">{fac.venue}</p>
                          <p className="text-[11px] text-zinc-300 truncate flex items-center gap-1.5">
                            <MapPin className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                            <span>{fac.streetAddress || [fac.city, fac.province].filter(Boolean).join(', ') || 'Dirección disponible'}</span>
                          </p>
                          {(fac.postalCode || fac.city || fac.province) && fac.streetAddress && (
                            <p className="text-[10px] text-zinc-500 truncate ml-5">
                              {[fac.postalCode ? `CP ${fac.postalCode}` : '', fac.city, fac.province].filter(Boolean).join(' • ')}
                            </p>
                          )}
                        </div>
                        <span className="text-xs bg-emerald-500/20 text-emerald-300 font-black px-3 py-1.5 rounded-lg shrink-0 group-hover:bg-emerald-500 group-hover:text-black transition-all">
                          Asignar
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Form Fields: Venue, Address, Postal Code, City, Province */}
              <div className="space-y-3 pt-2 border-t border-white/5">
                {/* Venue Name */}
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-zinc-400 uppercase flex items-center gap-1.5">
                    <Building2 className="w-3.5 h-3.5 text-emerald-400" />
                    Nombre del Pabellón o Pista
                  </label>
                  <input
                    type="text"
                    value={venue}
                    onChange={(e) => setVenue(e.target.value)}
                    placeholder="Ej. Pavelló Municipal d'Esports, Pista Central, etc."
                    className="w-full bg-black/40 border border-white/10 rounded-xl p-2.5 text-xs text-white placeholder-zinc-600 focus:border-emerald-500 outline-none font-bold"
                  />
                </div>

                {/* Street Address */}
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-zinc-400 uppercase flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-zinc-400" />
                    Dirección (Calle / Avenida y número)
                  </label>
                  <input
                    type="text"
                    value={streetAddress}
                    onChange={(e) => setStreetAddress(e.target.value)}
                    placeholder="Ej. Disseminat, s/n o Carrer de Palol"
                    className="w-full bg-black/40 border border-white/10 rounded-xl p-2.5 text-xs text-white placeholder-zinc-600 focus:border-emerald-500 outline-none"
                  />
                </div>

                {/* Código Postal y Municipio */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-zinc-400 uppercase flex items-center gap-1.5">
                      <Hash className="w-3.5 h-3.5 text-cyan-400" />
                      Código Postal (CP)
                    </label>
                    <input
                      type="text"
                      value={postalCode}
                      onChange={(e) => setPostalCode(e.target.value)}
                      placeholder="Ej. 17740 o 08304"
                      className="w-full bg-black/40 border border-white/10 rounded-xl p-2.5 text-xs text-white placeholder-zinc-600 focus:border-emerald-500 outline-none font-mono"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-zinc-400 uppercase flex items-center gap-1.5">
                      <Globe className="w-3.5 h-3.5 text-purple-400" />
                      Ciudad / Municipio
                    </label>
                    <input
                      type="text"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder="Ej. Vilafant"
                      className="w-full bg-black/40 border border-white/10 rounded-xl p-2.5 text-xs text-white placeholder-zinc-600 focus:border-emerald-500 outline-none"
                    />
                  </div>
                </div>

                {/* Provincia / Región */}
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-zinc-400 uppercase flex items-center gap-1.5">
                    <Navigation className="w-3.5 h-3.5 text-amber-400" />
                    Provincia / Región
                  </label>
                  <input
                    type="text"
                    value={province}
                    onChange={(e) => setProvince(e.target.value)}
                    placeholder="Ej. Girona o Barcelona"
                    className="w-full bg-black/40 border border-white/10 rounded-xl p-2.5 text-xs text-white placeholder-zinc-600 focus:border-emerald-500 outline-none"
                  />
                </div>

                {/* GPS Coordinates & Auto-Detect Button */}
                <div className="space-y-1.5 pt-1">
                  <div className="flex items-center justify-between">
                    <label className="text-[11px] font-bold text-zinc-400 uppercase flex items-center gap-1.5">
                      <Navigation className="w-3.5 h-3.5 text-blue-400" />
                      Coordenadas GPS (Latitud, Longitud)
                    </label>
                    <button
                      type="button"
                      onClick={handleDetectGPS}
                      disabled={isDetectingGps}
                      className="px-2.5 py-1 bg-blue-500/15 hover:bg-blue-500/25 text-blue-400 rounded-lg text-[10px] font-black border border-blue-500/30 flex items-center gap-1 transition-colors cursor-pointer"
                    >
                      {isDetectingGps ? (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      ) : (
                        <Navigation className="w-3 h-3" />
                      )}
                      <span>{isDetectingGps ? 'Detectando...' : 'GPS Google Maps'}</span>
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="number"
                      step="any"
                      placeholder="Latitud (ej. 42.20634)"
                      value={latitude !== undefined ? latitude : ''}
                      onChange={(e) => {
                        const val = e.target.value ? parseFloat(e.target.value) : undefined;
                        setLatitude(val);
                        if (val != null && longitude != null) {
                          setCoordinates(formatCoordinates(longitude, val));
                          setGoogleMapsUrl(`https://www.google.com/maps?q=${val},${longitude}`);
                        }
                      }}
                      className="w-full bg-black/40 border border-white/10 rounded-xl p-2.5 text-white font-mono text-xs focus:border-blue-500 outline-none placeholder:text-zinc-600"
                    />
                    <input
                      type="number"
                      step="any"
                      placeholder="Longitud (ej. 2.20124)"
                      value={longitude !== undefined ? longitude : ''}
                      onChange={(e) => {
                        const val = e.target.value ? parseFloat(e.target.value) : undefined;
                        setLongitude(val);
                        if (latitude != null && val != null) {
                          setCoordinates(formatCoordinates(val, latitude));
                          setGoogleMapsUrl(`https://www.google.com/maps?q=${latitude},${val}`);
                        }
                      }}
                      className="w-full bg-black/40 border border-white/10 rounded-xl p-2.5 text-white font-mono text-xs focus:border-blue-500 outline-none placeholder:text-zinc-600"
                    />
                  </div>
                  {latitude != null && longitude != null && (
                    <div className="flex items-center justify-between pt-1">
                      <span className="text-[10px] font-mono text-emerald-400">
                        📍 GPS: {latitude.toFixed(5)}, {longitude.toFixed(5)}
                      </span>
                      <a
                        href={`https://www.google.com/maps?q=${latitude},${longitude}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[10px] font-bold text-blue-400 hover:text-blue-300 hover:underline flex items-center gap-1 cursor-pointer"
                      >
                        <span>Abrir chincheta exacta en Google Maps</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  )}
                </div>

                {/* Google Maps URL Link */}
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-zinc-400 uppercase flex items-center gap-1.5">
                    <ExternalLink className="w-3.5 h-3.5 text-emerald-400" />
                    Enlace de Google Maps (URL directa)
                  </label>
                  <input
                    type="text"
                    value={googleMapsUrl}
                    onChange={(e) => setGoogleMapsUrl(e.target.value)}
                    placeholder="https://maps.app.goo.gl/... o https://www.google.com/maps?q=..."
                    className="w-full bg-black/40 border border-white/10 rounded-xl p-2.5 text-xs text-white placeholder-zinc-600 focus:border-emerald-500 outline-none"
                  />
                </div>

                {/* Category Scope Selection */}
                {clubTeams.length > 1 && onAssignVenueToTeams && (
                  <div className="p-3.5 bg-black/50 border border-emerald-500/20 rounded-2xl space-y-2 pt-3">
                    <label className="text-[11px] font-black uppercase text-emerald-400 flex items-center gap-1.5">
                      <LayoutGrid className="w-3.5 h-3.5" />
                      ¿A qué categorías aplicar esta pista?
                    </label>
                    <div className="space-y-1.5">
                      <label className="flex items-center gap-2 text-xs font-bold text-zinc-300 cursor-pointer">
                        <input
                          type="radio"
                          name="applyScope"
                          checked={applyScope === 'current'}
                          onChange={() => setApplyScope('current')}
                          className="text-emerald-500 accent-emerald-500"
                        />
                        <span>Solo a esta categoría ({currentCategory})</span>
                      </label>
                      <label className="flex items-center gap-2 text-xs font-bold text-zinc-300 cursor-pointer">
                        <input
                          type="radio"
                          name="applyScope"
                          checked={applyScope === 'all'}
                          onChange={() => setApplyScope('all')}
                          className="text-emerald-500 accent-emerald-500"
                        />
                        <span>A todas las categorías de {clubTitle} ({clubTeams.length})</span>
                      </label>
                      <label className="flex items-center gap-2 text-xs font-bold text-zinc-300 cursor-pointer">
                        <input
                          type="radio"
                          name="applyScope"
                          checked={applyScope === 'custom'}
                          onChange={() => setApplyScope('custom')}
                          className="text-emerald-500 accent-emerald-500"
                        />
                        <span>Elegir categorías específicas...</span>
                      </label>
                    </div>

                    {applyScope === 'custom' && (
                      <div className="grid grid-cols-2 gap-1.5 pt-2 max-h-32 overflow-y-auto custom-scrollbar">
                        {clubTeams.map((t) => {
                          const isChecked = selectedCustomTeamIds.includes(t.id);
                          return (
                            <label
                              key={t.id}
                              onClick={() => {
                                setSelectedCustomTeamIds(prev =>
                                  isChecked ? prev.filter(id => id !== t.id) : [...prev, t.id]
                                );
                              }}
                              className={`p-1.5 rounded-lg border text-[11px] font-bold flex items-center gap-1.5 cursor-pointer ${
                                isChecked ? 'bg-emerald-500/20 border-emerald-500 text-white' : 'bg-black/40 border-white/5 text-zinc-400'
                              }`}
                            >
                              {isChecked ? <CheckSquare className="w-3.5 h-3.5 text-emerald-400" /> : <Square className="w-3.5 h-3.5 text-zinc-600" />}
                              <span className="truncate">{getTeamFullCategoryName(t) || t.name}</span>
                            </label>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 4: GESTIÓN DE ESCUDOS POR CATEGORÍA */}
          {activeTab === 'logos' && (
            <div className="space-y-4 animate-fadeIn">
              <div className="p-4 bg-gradient-to-r from-amber-500/10 via-amber-500/5 to-transparent border border-amber-500/20 rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-amber-500/20 text-amber-400 border border-amber-500/30 flex items-center justify-center shrink-0">
                    <Shield className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-sm font-black text-white flex items-center gap-2">
                      <span>{clubTitle}</span>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30">
                        {clubTeams.length || 1} {clubTeams.length <= 1 ? 'Categoría' : 'Categorías'}
                      </span>
                    </h4>
                    <p className="text-[11px] text-zinc-400">
                      Gestión institucional de escudos por categoría.
                    </p>
                  </div>
                </div>

                {clubLogos.length > 0 && (
                  <button
                    type="button"
                    disabled={isApplyingBatch}
                    onClick={() => {
                      const targetLogo = currentLogo || clubLogos[0]?.logoUrl;
                      if (targetLogo) {
                        handleApplyBatchLogo(targetLogo);
                      }
                    }}
                    className="w-full sm:w-auto px-3.5 py-2 bg-amber-500 hover:bg-amber-400 text-black text-xs font-black rounded-xl transition-all shadow-md shadow-amber-500/20 flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>{isApplyingBatch ? 'Aplicando...' : 'Unificar Escudo en Todo el Club'}</span>
                  </button>
                )}
              </div>

              {/* Category Crests List */}
              <div className="space-y-3">
                {clubTeams.map((t) => {
                  const isCurrent = t.id === currentTeamId;
                  return (
                    <div
                      key={t.id}
                      className="p-3 bg-black/40 border border-white/10 rounded-xl flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {t.logoUrl ? (
                          <img
                            src={t.logoUrl}
                            alt={t.name}
                            className="w-8 h-8 rounded-lg object-contain bg-white/5 border border-white/10 shrink-0"
                            referrerPolicy="no-referrer"
                          />
                        ) : (
                          <div className="w-8 h-8 rounded-lg bg-zinc-800 text-zinc-400 flex items-center justify-center font-bold text-xs shrink-0">
                            {t.name.slice(0, 2).toUpperCase()}
                          </div>
                        )}
                        <div className="min-w-0">
                          <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded border ${getCategoryBadgeClass(t.category)}`}>
                            {getTeamFullCategoryName(t) || t.category || 'Senior'}
                          </span>
                          <p className="text-xs font-bold text-white truncate mt-0.5">{t.name}</p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        {clubLogos.length > 0 && (
                          <button
                            type="button"
                            onClick={() => handleApplyLogoToTeam(t.id, currentLogo || clubLogos[0].logoUrl, getTeamFullCategoryName(t))}
                            className="px-2.5 py-1 bg-amber-500/20 hover:bg-amber-500 text-amber-300 hover:text-black text-[10px] font-black rounded-lg transition-colors cursor-pointer"
                          >
                            Usar Escudo Club
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
          </div>
        </main>

        {/* Modal Footer: Full Page Sticky Bar */}
        <footer className="px-4 sm:px-8 py-3.5 border-t border-white/10 bg-zinc-900/95 backdrop-blur-md shrink-0">
          <div className="max-w-4xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3">
            {activeTab === 'logos' || activeTab === 'categories' ? (
              <>
                <p className="text-xs text-zinc-400 flex items-center gap-1.5">
                  <Shield className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span>Las asignaciones por categoría se guardan en tiempo real.</span>
                </p>
                <div className="flex items-center gap-2 w-full sm:w-auto">
                  <button
                    type="button"
                    onClick={onClose}
                    className="w-full sm:w-auto px-6 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-black font-black rounded-xl text-xs transition-all shadow-lg shadow-emerald-500/20 flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Check className="w-4 h-4 stroke-[3]" />
                    <span>Listo</span>
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="flex items-center gap-2 w-full sm:w-auto">
                  <button
                    type="button"
                    onClick={onClose}
                    className="flex-1 sm:flex-none px-4 py-2.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 font-bold rounded-xl text-xs transition-colors cursor-pointer"
                  >
                    Cancelar
                  </button>
                  {(venue || latitude != null) && (
                    <button
                      type="button"
                      onClick={handleClear}
                      className="flex-1 sm:flex-none px-3 py-2.5 bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/20 font-bold rounded-xl text-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                      title="Desasignar pista"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Borrar Pista</span>
                    </button>
                  )}
                </div>
                <button
                  type="button"
                  onClick={handleSave}
                  className="w-full sm:w-auto px-6 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-black font-black rounded-xl text-xs transition-all shadow-lg shadow-emerald-500/20 flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Check className="w-4 h-4 stroke-[3]" />
                  <span>Aplicar a este Equipo</span>
                </button>
              </>
            )}
          </div>
        </footer>
      </motion.div>
    </div>
  );
};
