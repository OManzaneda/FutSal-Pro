import React, { useState, useEffect, useRef, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Globe, 
  Monitor, 
  Settings as SettingsIcon, 
  Maximize, 
  Minimize, 
  LogOut, 
  Database, 
  RotateCcw, 
  RotateCw, 
  ArrowUp, 
  ArrowDown, 
  ArrowLeft, 
  ArrowRight, 
  Upload, 
  Layout, 
  ExternalLink, 
  Loader2, 
  Navigation, 
  Palette, 
  Cloud, 
  Clock, 
  Zap, 
  User, 
  Info, 
  CheckCircle, 
  Smartphone,
  Sparkles,
  MapPin,
  Building2,
  Shield,
  Search,
  Filter,
  Edit3,
  X,
  AlertCircle,
  Compass,
  Check,
  Copy,
  Link2,
  Hash,
  Sun,
  Moon,
  Trophy,
  Calendar,
  Share2
} from 'lucide-react';
import { useTranslation, Language } from '../translations';
import { AnimatedFutSalAppLogo } from './AnimatedFutSalAppLogo';
import { SoccerBallIcon } from './SoccerBallIcon';
import { cn } from '../lib/utils';
import { compressImage } from '../services/imageService';
import { ThemeMode } from '../lib/themeUtils';
import { get, set } from 'idb-keyval';
import { NavPosition, NavButtonPosition, NavIconScale, LiveAvatarSettings, DEFAULT_LIVE_AVATAR_SETTINGS, LiveViewLayout, Team, ClubProfile, getGoogleMapsUrl, DEFAULT_TEAM_CATEGORIES, toCanonicalTeamCategory, FATIGUE_PRESETS, FatigueTrafficLightMode, getResolvedFatigueRedMinutes } from '../types';
import { 
  getSimulatedGPS, 
  setSimulatedGPS, 
  getGoogleLocationFromCoords, 
  getCoordsFromAddress, 
  parseCoordinatesString, 
  formatCoordinates,
  resolveMapsLinkOrQuery,
  searchSportsVenues,
  ResolvedPlaceInfo
} from '../lib/googleMaps';
import { getFederationUrl, setFederationUrl, lookupFCFTeam } from '../lib/fcfLookup';
import { selectBackupFolder, hasBackupFolder, selectBackupFile, selectImportFile, isFileSystemApiSupported } from '../services/fileService';
import { PWAInstallButton } from './PWAInstallButton';
import { AboutModal } from './AboutModal';
import { EventIconsModal } from './EventIconsModal';
import { AvatarSettingsModal } from './AvatarSettingsModal';
import { toggleFullscreen as toggleFS, isFullscreenActive } from '../lib/fullscreen';
import { defaultFlags } from '../lib/flags';

export type SettingsTab = 'pitch' | 'appearance' | 'data' | 'app' | 'gps';

interface SettingsProps {
  resetPlayerStats: () => Promise<void>;
  onManualBackup?: () => Promise<void>;
  onDownloadBackup?: () => void;
  onShareBackup?: () => Promise<void> | void;
  onOpenSegmentedExport?: () => void;
  onImportBackup?: (file: File) => Promise<void>;
  onImportFromHandle?: (data: any) => Promise<void>;
  isDriveConnected?: boolean;
  driveUser?: any;
  onDriveLogin?: () => Promise<void>;
  onDriveLogout?: () => Promise<void>;
  onSyncFromDrive?: () => Promise<void>;
  onManualSyncToDrive?: () => Promise<void>;
  onOpenDriveModal?: () => void;
  driveFolderName?: string;
  setDriveFolderName?: (name: string) => void;
  lastBackupDate?: string | null;
  importedFileName?: string | null;
  liveViewLayout: LiveViewLayout;
  setLiveViewLayout: (layout: LiveViewLayout) => void;
  pitchColor: 'blue' | 'green' | 'parquet' | 'black';
  setPitchColor: (color: 'blue' | 'green' | 'parquet' | 'black') => void;
  pitchView: 'full' | 'half';
  setPitchView: (view: 'full' | 'half') => void;
  pitchRotationDefault?: 0 | 90 | 180 | 270;
  setPitchRotationDefault?: (rotation: 0 | 90 | 180 | 270) => void;
  pitchRotationAlternative?: 0 | 90 | 180 | 270;
  setPitchRotationAlternative?: (rotation: 0 | 90 | 180 | 270) => void;
  eventIconSettings: Record<string, { iconName: string; iconColor: string; bgColor: string }>;
  setEventIconSettings: React.Dispatch<React.SetStateAction<Record<string, { iconName: string; iconColor: string; bgColor: string }>>>;
  navPosition?: NavPosition;
  setNavPosition?: (pos: NavPosition) => void;
  navButtonPosition?: NavButtonPosition;
  setNavButtonPosition?: (pos: NavButtonPosition) => void;
  navIconScale?: NavIconScale;
  setNavIconScale?: (scale: NavIconScale) => void;
  appIconId?: string;
  setAppIconId?: (id: string) => void;
  customAppIcon?: string | null;
  setCustomAppIcon?: (url: string) => void;
  avatarSettings?: LiveAvatarSettings;
  setAvatarSettings?: (settings: LiveAvatarSettings | ((prev: LiveAvatarSettings) => LiveAvatarSettings)) => void;
  showRealClockInLive?: boolean;
  setShowRealClockInLive?: (show: boolean) => void;
  showLivePassingBall?: boolean;
  setShowLivePassingBall?: (show: boolean) => void;
  teams?: Team[];
  onUpdateTeam?: (team: Team) => Promise<void>;
  clubProfile?: ClubProfile;
  onOpenClubProfileModal?: () => void;
  onOpenCalendarModal?: () => void;
  hasPreSyncBackup?: boolean;
  onRestorePreSyncBackup?: () => Promise<void>;
  suEnabled?: boolean;
  onToggleSu?: () => void;
  themeMode?: ThemeMode;
  setThemeMode?: (mode: ThemeMode) => void;
}

export function Settings({ 
  resetPlayerStats,
  onManualBackup,
  onDownloadBackup,
  onShareBackup,
  onOpenSegmentedExport,
  onImportBackup,
  onImportFromHandle,
  isDriveConnected,
  driveUser,
  onDriveLogin,
  onDriveLogout,
  onSyncFromDrive,
  onManualSyncToDrive,
  onOpenDriveModal,
  driveFolderName = 'backup_FutSalApp',
  setDriveFolderName,
  lastBackupDate,
  importedFileName = null,
  hasPreSyncBackup,
  onRestorePreSyncBackup,
  suEnabled,
  onToggleSu,
  themeMode = 'dark',
  setThemeMode,
  clubProfile,
  onOpenClubProfileModal,
  onOpenCalendarModal,
  liveViewLayout,
  setLiveViewLayout,
  pitchColor,
  setPitchColor,
  pitchView,
  setPitchView,
  pitchRotationDefault = 0,
  setPitchRotationDefault,
  pitchRotationAlternative = 0,
  setPitchRotationAlternative,
  eventIconSettings,
  setEventIconSettings,
  navPosition = 'fullscreen',
  setNavPosition,
  navButtonPosition = 'bottom-right',
  setNavButtonPosition,
  navIconScale = 'normal',
  setNavIconScale,
  appIconId,
  setAppIconId,
  customAppIcon,
  setCustomAppIcon,
  avatarSettings,
  setAvatarSettings,
  showRealClockInLive = false,
  setShowRealClockInLive,
  showLivePassingBall = true,
  setShowLivePassingBall,
  teams = [],
  onUpdateTeam,
}: SettingsProps) {
  const { t, lang, setLanguage } = useTranslation();
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isApiSupported, setIsApiSupported] = useState(true);
  const [isInIframe, setIsInIframe] = useState(false);
  const [showAboutModal, setShowAboutModal] = useState(false);
  const [isEventIconsModalOpen, setIsEventIconsModalOpen] = useState(false);
  const [isAvatarModalOpen, setIsAvatarModalOpen] = useState(false);
  const [showSuPasswordModal, setShowSuPasswordModal] = useState(false);
  const [suPasswordInput, setSuPasswordInput] = useState('');
  const [suPasswordError, setSuPasswordError] = useState(false);

  const handleSuToggleClick = () => {
    if (suEnabled) {
      if (onToggleSu) onToggleSu();
    } else {
      setSuPasswordInput('');
      setSuPasswordError(false);
      setShowSuPasswordModal(true);
    }
  };

  const handleConfirmSuPassword = () => {
    if (suPasswordInput.trim() === '1368') {
      setShowSuPasswordModal(false);
      setSuPasswordInput('');
      setSuPasswordError(false);
      if (onToggleSu) onToggleSu();
    } else {
      setSuPasswordError(true);
    }
  };

  // Simulated GPS State
  const initialSim = getSimulatedGPS();
  const [simEnabled, setSimEnabled] = useState(initialSim.enabled);
  const [simLat, setSimLat] = useState(initialSim.latitude);
  const [simLng, setSimLng] = useState(initialSim.longitude);
  const [simName, setSimName] = useState(initialSim.locationName || 'Estadio Mestalla');
  const [federationUrl, setFederationUrlState] = useState(() => getFederationUrl());
  const [testGeocodeResult, setTestGeocodeResult] = useState<any>(null);
  const [isTestingGeocode, setIsTestingGeocode] = useState(false);
  const [saveSuccessMessage, setSaveSuccessMessage] = useState<string | null>(null);

  // Redesigned GPS Simulation State for Teams
  const [gpsTeamQuery, setGpsTeamQuery] = useState('');
  const [gpsFilterType, setGpsFilterType] = useState<'all' | 'mine' | 'rivals' | 'with_coords' | 'without_coords'>('all');
  const [editingLocationTeam, setEditingLocationTeam] = useState<Team | null>(null);
  const [isLocationModalFullscreen, setIsLocationModalFullscreen] = useState(false);
  const [editLocationVenue, setEditLocationVenue] = useState('');
  const [editLocationAddress, setEditLocationAddress] = useState('');
  const [editLocationCity, setEditLocationCity] = useState('');
  const [editLocationPostalCode, setEditLocationPostalCode] = useState('');
  const [editLocationProvince, setEditLocationProvince] = useState('');
  const [editLocationClub, setEditLocationClub] = useState('');
  const [editLocationClubId, setEditLocationClubId] = useState('');
  const [editLocationTeamId, setEditLocationTeamId] = useState('');
  const [editLocationCategory, setEditLocationCategory] = useState('Senior');
  const [editLocationMapsUrl, setEditLocationMapsUrl] = useState('');
  const [editLocationLat, setEditLocationLat] = useState<string>('');
  const [editLocationLng, setEditLocationLng] = useState<string>('');
  const [editLocationCoordsInput, setEditLocationCoordsInput] = useState<string>('');
  const [isSearchingCoords, setIsSearchingCoords] = useState(false);
  const [editCoordsMessage, setEditCoordsMessage] = useState<string | null>(null);
  const [isSavingTeamLocation, setIsSavingTeamLocation] = useState(false);
  const [isManualGpsExpanded, setIsManualGpsExpanded] = useState(false);

  // Sports Venue Discovery State
  const [venueSearchInput, setVenueSearchInput] = useState('');
  const [venueSearchResults, setVenueSearchResults] = useState<ResolvedPlaceInfo[]>([]);
  const [isSearchingVenues, setIsSearchingVenues] = useState(false);
  const [showFCFCatalogModal, setShowFCFCatalogModal] = useState(false);

  // On-demand FCF connection check state
  const [fcfHealthChecking, setFcfHealthChecking] = useState(false);
  const [fcfHealthReport, setFcfHealthReport] = useState<{
    ok: boolean;
    totalMs?: number;
    checks?: Array<{ name: string; ok: boolean; ms: number; detail?: string }>;
    circuit?: { state: string; cooldownRemainingMs?: number };
    cache?: { cachedActasCount?: number; indexedActaUrls?: number };
    error?: string;
  } | null>(null);

  const handleCheckFcfConnection = async () => {
    setFcfHealthChecking(true);
    try {
      const sampleTeam = teams.find(t => !t.isRival && (t.fcfGroupId || t.grupId)) || teams.find(t => t.fcfGroupId || t.grupId);
      const grupId = sampleTeam?.fcfGroupId || sampleTeam?.grupId || '58367235';
      const res = await fetch(`/api/fcf/healthcheck?grupId=${encodeURIComponent(String(grupId))}&temporadaId=22`);
      const json = await res.json();
      setFcfHealthReport(json);
    } catch (err: any) {
      setFcfHealthReport({
        ok: false,
        error: err?.message || 'No se pudo contactar con el servidor de comprobación'
      });
    } finally {
      setFcfHealthChecking(false);
    }
  };

  // Extract location details (Club, Venue, Street Address, City, Lat/Lng) for each team
  const getTeamGPSInfo = (team: Team) => {
    const fcfMatch = lookupFCFTeam(team.name);
    const rawName = (team.name || '').trim();

    // Clean base club name
    let clubName = rawName
      .replace(/\s+(s[eè]nior|juvenil|cadet|infantil|alev[ií]|benjam[ií]|prebenjam[ií]|femen[ií]|mascul[ií]|preferent|territorial|divisi[oó]\s+d['’]honor|nacional|primera|segona|tercera|[123]ª\s+catalana|[123]ª\s+rfef)(\s+[a-z0-9])?$/i, '')
      .replace(/\s+([A-E0-9])$/i, '')
      .trim();

    if (fcfMatch && fcfMatch.name) {
      const fcfClean = fcfMatch.name
        .replace(/\s+(s[eè]nior|juvenil|cadet|infantil|alev[ií]|benjam[ií]|prebenjam[ií]|femen[ií]|mascul[ií]|preferent|territorial|divisi[oó]\s+d['’]honor|[123]ª\s+catalana|[123]ª\s+rfef)(\s+[a-z0-9])?$/i, '')
        .replace(/\s+([A-E0-9])$/i, '')
        .trim();
      if (fcfClean) clubName = fcfClean;
    }

    const hasDistinctClub = Boolean(clubName && clubName.toLowerCase() !== rawName.toLowerCase());

    const venue = (team.venue || '').trim();
    const streetAddress = (team.streetAddress || '').trim();
    const city = (team.city || '').trim();
    const postalCode = (team.postalCode || '').trim();
    const province = (team.province || '').trim();
    const googleMapsUrl = (team.googleMapsUrl || '').trim();

    const lat = typeof team.latitude === 'number' && !isNaN(team.latitude)
      ? team.latitude
      : null;

    const lng = typeof team.longitude === 'number' && !isNaN(team.longitude)
      ? team.longitude
      : null;

    const hasCoordinates = lat !== null && lng !== null;
    const isSimActiveNow = simEnabled && hasCoordinates &&
      Math.abs(simLat - lat!) < 0.0002 && Math.abs(simLng - lng!) < 0.0002;

    const fcfSuggestion = (!lat && fcfMatch && typeof fcfMatch.latitude === 'number') ? {
      venue: fcfMatch.venue,
      streetAddress: fcfMatch.streetAddress,
      city: fcfMatch.city,
      province: fcfMatch.delegation || '',
      latitude: fcfMatch.latitude,
      longitude: fcfMatch.longitude
    } : undefined;

    return {
      team,
      clubName: clubName || rawName,
      hasDistinctClub,
      venue,
      streetAddress,
      city,
      postalCode,
      province,
      googleMapsUrl,
      latitude: lat,
      longitude: lng,
      hasCoordinates,
      isSimActiveNow,
      fcfSuggestion
    };
  };

  const handleSelectTeamSimulation = (info: ReturnType<typeof getTeamGPSInfo>) => {
    if (info.latitude !== null && info.longitude !== null) {
      const displayName = info.venue 
        ? `${info.team.name} (${info.venue})` 
        : (info.city ? `${info.team.name} (${info.city})` : info.team.name);
      saveSimulationConfig(true, info.latitude, info.longitude, displayName);
    }
  };

  const handleApplyFCFSuggestion = async (info: ReturnType<typeof getTeamGPSInfo>) => {
    if (!info.fcfSuggestion) return;
    const updatedTeam: Team = {
      ...info.team,
      venue: info.team.venue || info.fcfSuggestion.venue,
      streetAddress: info.team.streetAddress || info.fcfSuggestion.streetAddress,
      city: info.team.city || info.fcfSuggestion.city,
      province: info.team.province || info.fcfSuggestion.province || undefined,
      latitude: info.fcfSuggestion.latitude,
      longitude: info.fcfSuggestion.longitude
    };
    if (onUpdateTeam) {
      await onUpdateTeam(updatedTeam);
    }
    const displayName = `${updatedTeam.name} (${updatedTeam.venue || updatedTeam.city})`;
    saveSimulationConfig(true, updatedTeam.latitude!, updatedTeam.longitude!, displayName);
  };

  const handleOpenEditLocation = (team: Team) => {
    const info = getTeamGPSInfo(team);
    setEditingLocationTeam(team);
    setEditLocationVenue(team.venue || '');
    setEditLocationAddress(team.streetAddress || '');
    setEditLocationCity(team.city || '');
    setEditLocationPostalCode(team.postalCode || '');
    setEditLocationProvince(team.province || '');
    setEditLocationClub(info.clubName || '');
    setEditLocationClubId(team.fcfClubId || team.fcfClubCode || '');
    setEditLocationTeamId(team.fcfTeamId || team.codequipo || '');
    setEditLocationCategory(toCanonicalTeamCategory(team.category || 'Senior'));
    setEditLocationMapsUrl(team.googleMapsUrl || '');
    setEditLocationLat(team.latitude != null ? String(team.latitude) : '');
    setEditLocationLng(team.longitude != null ? String(team.longitude) : '');
    setEditLocationCoordsInput(team.longitude != null && team.latitude != null ? formatCoordinates(team.longitude, team.latitude) : '');
    setEditCoordsMessage(null);
    setVenueSearchInput(team.city || info.clubName || '');
    setVenueSearchResults([]);
  };

  const handleParsePastedCoords = async (val: string) => {
    if (isSearchingCoords) return;
    setEditLocationCoordsInput(val);
    if (!val.trim()) return;

    setIsSearchingCoords(true);
    setEditCoordsMessage('🔍 Procesando enlace / coordenadas con Google Maps...');

    try {
      const resolved = await resolveMapsLinkOrQuery(val);
      if (resolved && (resolved.success !== false) && resolved.latitude != null && resolved.longitude != null) {
        setEditLocationLat(String(resolved.latitude));
        setEditLocationLng(String(resolved.longitude));
        if (resolved.googleMapsUrl) {
          setEditLocationMapsUrl(resolved.googleMapsUrl);
        }
        if (resolved.venue && resolved.venue !== 'Pabellón Deportivo') {
          setEditLocationVenue(resolved.venue);
        }
        if (resolved.streetAddress) {
          setEditLocationAddress(resolved.streetAddress);
        }
        if (resolved.city) {
          setEditLocationCity(resolved.city);
        }
        if (resolved.postalCode) {
          setEditLocationPostalCode(resolved.postalCode);
        }
        if (resolved.province) {
          setEditLocationProvince(resolved.province);
        }
        setEditLocationCoordsInput(resolved.coordinates || formatCoordinates(resolved.longitude, resolved.latitude));
        setEditCoordsMessage(`✅ Ubicación identificada con éxito: ${resolved.venue}${resolved.city ? ` (${resolved.city})` : ''}`);
      } else {
        setEditCoordsMessage('⚠️ No se pudieron extraer coordenadas válidas. Intenta pegar un enlace diferente o busca manualmente.');
      }
    } catch (e: any) {
      console.error('Error parsing coords:', e);
      setEditCoordsMessage(`❌ Error al procesar: ${e.message || 'Error desconocido'}`);
    } finally {
      setIsSearchingCoords(false);
    }
  };

  const handleSearchVenuesForCity = async (cityOrTerm?: string) => {
    const term = (cityOrTerm || venueSearchInput || editLocationCity || editLocationClub || '').trim();
    if (!term || term.length < 2) {
      setEditCoordsMessage('⚠️ Introduce al menos el nombre de la ciudad o del club para buscar pistas.');
      return;
    }
    setIsSearchingVenues(true);
    setVenueSearchResults([]);
    setEditCoordsMessage(`🔍 Buscando pabellones y pistas deportivas en "${term}"...`);
    try {
      const results = await searchSportsVenues(term, editLocationCity || term);
      setVenueSearchResults(results);
      if (results.length > 0) {
        setEditCoordsMessage(`✅ Se encontraron ${results.length} instalaciones deportivas.`);
      } else {
        setEditCoordsMessage(`ℹ️ No se encontraron pistas automáticas para "${term}". Puedes buscar por dirección o pegar el enlace de Maps.`);
      }
    } catch (e) {
      setEditCoordsMessage('❌ Error al buscar pistas en Google Maps.');
    } finally {
      setIsSearchingVenues(false);
    }
  };

  const handleSelectDiscoveredVenue = (venue: ResolvedPlaceInfo) => {
    if (venue.venue) setEditLocationVenue(venue.venue);
    if (venue.streetAddress) setEditLocationAddress(venue.streetAddress);
    if (venue.city) setEditLocationCity(venue.city);
    if (venue.postalCode) setEditLocationPostalCode(venue.postalCode);
    if (venue.province) setEditLocationProvince(venue.province);
    const mapsUrl = venue.googleMapsUrl || (venue.latitude != null && venue.longitude != null 
      ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(venue.venue + ' ' + (venue.streetAddress ? venue.streetAddress + ' ' : '') + venue.city)}` 
      : '');
    setEditLocationMapsUrl(mapsUrl);
    setEditLocationLat(String(venue.latitude));
    setEditLocationLng(String(venue.longitude));
    setEditLocationCoordsInput(venue.coordinates || formatCoordinates(venue.longitude, venue.latitude));
    setEditCoordsMessage(`✅ Pista y URL Google Maps seleccionadas: ${venue.venue} (${venue.city})`);
  };

  const handleSearchCoordsForEdit = async () => {
    const query = [editLocationVenue, editLocationAddress, editLocationPostalCode, editLocationCity, editLocationProvince].filter(Boolean).join(', ');
    if (!query) {
      setEditCoordsMessage('⚠️ Introduce al menos una dirección, pabellón o ciudad para buscar.');
      return;
    }
    setIsSearchingCoords(true);
    setEditCoordsMessage(null);
    try {
      const res = await getCoordsFromAddress(query);
      if (res) {
        setEditLocationLat(String(res.latitude));
        setEditLocationLng(String(res.longitude));
        setEditLocationCoordsInput(formatCoordinates(res.longitude, res.latitude));
        setEditCoordsMessage(`✅ Coordenadas encontradas en Google Maps: ${res.latitude.toFixed(5)}, ${res.longitude.toFixed(5)}`);
      } else {
        setEditCoordsMessage('❌ No se encontraron coordenadas exactas en Google Maps. Puedes ingresarlas manualmente o pegar un enlace.');
      }
    } catch (e) {
      setEditCoordsMessage('❌ Error al consultar Google Maps.');
    } finally {
      setIsSearchingCoords(false);
    }
  };

  const handleSaveEditLocation = async (simulateImmediately: boolean = false) => {
    if (!editingLocationTeam) return;
    setIsSavingTeamLocation(true);
    const parsedLat = parseFloat(editLocationLat);
    const parsedLng = parseFloat(editLocationLng);
    const hasValidCoords = !isNaN(parsedLat) && !isNaN(parsedLng);

    const updatedTeam: Team = {
      ...editingLocationTeam,
      venue: editLocationVenue.trim(),
      streetAddress: editLocationAddress.trim(),
      city: editLocationCity.trim(),
      postalCode: editLocationPostalCode.trim() || undefined,
      province: editLocationProvince.trim() || undefined,
      latitude: hasValidCoords ? parsedLat : undefined,
      longitude: hasValidCoords ? parsedLng : undefined,
      googleMapsUrl: editLocationMapsUrl.trim(),
      fcfClubId: editLocationClubId.trim() || undefined,
      fcfClubCode: editLocationClubId.trim() || undefined,
      fcfTeamId: editLocationTeamId.trim() || undefined,
      codequipo: editLocationTeamId.trim() || undefined,
      category: editLocationCategory.trim() || 'Senior'
    };

    if (onUpdateTeam) {
      await onUpdateTeam(updatedTeam);
    }

    if (simulateImmediately && hasValidCoords) {
      const displayName = updatedTeam.venue 
        ? `${updatedTeam.name} (${updatedTeam.venue})` 
        : `${updatedTeam.name} (${updatedTeam.city})`;
      saveSimulationConfig(true, parsedLat, parsedLng, displayName);
    }

    setIsSavingTeamLocation(false);
    setEditingLocationTeam(null);
    setIsLocationModalFullscreen(false);
    setSaveSuccessMessage(`✅ Ubicación de ${updatedTeam.name} actualizada correctamente`);
    setTimeout(() => setSaveSuccessMessage(null), 4000);
  };

  const saveSimulationConfig = (enabled: boolean, lat: number, lng: number, name: string) => {
    setSimulatedGPS({ enabled, latitude: lat, longitude: lng, locationName: name });
    setSimEnabled(enabled);
    setSimLat(lat);
    setSimLng(lng);
    setSimName(name);
    setSaveSuccessMessage('✅ Configuración de simulación GPS guardada correctamente');
    setTimeout(() => setSaveSuccessMessage(null), 4000);
  };

  const handleSaveFederationUrl = (url: string) => {
    setFederationUrl(url);
    setFederationUrlState(url);
    setSaveSuccessMessage('✅ URL de la Federación / Competición guardada correctamente');
    setTimeout(() => setSaveSuccessMessage(null), 4000);
  };

  const handleTestGeocode = async () => {
    setIsTestingGeocode(true);
    setTestGeocodeResult(null);
    try {
      const res = await getGoogleLocationFromCoords(simLat, simLng);
      setTestGeocodeResult(res);
    } catch (err) {
      console.error("Test geocode error:", err);
      setTestGeocodeResult({ error: "Error al consultar servicios de geolocalización" });
    } finally {
      setIsTestingGeocode(false);
    }
  };

  // Tab State
  const [activeTab, setActiveTab] = useState<SettingsTab>(() => {
    try {
      return (localStorage.getItem('futsal_settings_active_tab') as SettingsTab) || 'pitch';
    } catch (e) {
      return 'pitch';
    }
  });

  const handleTabChange = (tab: SettingsTab) => {
    setActiveTab(tab);
    try {
      localStorage.setItem('futsal_settings_active_tab', tab);
    } catch (e) {}
  };

  const [copiedAppUrl, setCopiedAppUrl] = useState(false);
  const [copiedPreUrl, setCopiedPreUrl] = useState(false);

  const connectionInfo = useMemo(() => {
    if (typeof window === 'undefined') {
      return {
        origin: '',
        hostname: '',
        sharedPreUrl: '',
        prefix: 'web',
        label: 'Entorno Web',
        description: 'Conectado a la aplicación.',
        tone: 'neutral' as const
      };
    }
    const origin = window.location.origin || '';
    const hostname = (window.location.hostname || '').toLowerCase();

    if (hostname.startsWith('ais-dev-')) {
      return {
        origin,
        hostname,
        sharedPreUrl: origin.replace('://ais-dev-', '://ais-pre-'),
        prefix: 'ais-dev',
        label: 'Vista Previa / Desarrollo (ais-dev)',
        description: 'Entorno de pruebas y vista previa con acceso completo a copias y sincronización en Google Drive.',
        tone: 'dev' as const
      };
    }
    if (hostname.startsWith('ais-pre-')) {
      return {
        origin,
        hostname,
        sharedPreUrl: '',
        prefix: 'ais-pre',
        label: 'Producción / Enlace Compartido (ais-pre)',
        description: 'Entorno público o compartido de la aplicación con acceso completo a copias y sincronización.',
        tone: 'prod' as const
      };
    }
    if (hostname === 'localhost' || hostname === '127.0.0.1' || hostname.endsWith('.local')) {
      return {
        origin,
        hostname,
        sharedPreUrl: '',
        prefix: 'local',
        label: `Servidor Local (${hostname})`,
        description: 'Instancia de desarrollo local ejecutándose en tu equipo con copia en Google Drive activa.',
        tone: 'dev' as const
      };
    }
    return {
      origin,
      hostname,
      sharedPreUrl: '',
      prefix: hostname || 'web',
      label: `Entorno Web (${hostname || 'personalizado'})`,
      description: 'Conectado directamente a este dominio web.',
      tone: 'prod' as const
    };
  }, []);

  const copyTextToClipboard = async (text: string) => {
    if (!text) return false;
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
    } else {
      const tempInput = document.createElement('textarea');
      tempInput.value = text;
      tempInput.style.position = 'fixed';
      tempInput.style.opacity = '0';
      document.body.appendChild(tempInput);
      tempInput.select();
      document.execCommand('copy');
      document.body.removeChild(tempInput);
    }
    return true;
  };

  const handleCopyConnectionUrl = async () => {
    if (!connectionInfo.origin) return;
    try {
      await copyTextToClipboard(connectionInfo.origin);
      setCopiedAppUrl(true);
      window.setTimeout(() => setCopiedAppUrl(false), 2000);
    } catch {
      // Clipboard blocked silently
    }
  };

  const handleCopyPreUrl = async () => {
    if (!connectionInfo.sharedPreUrl) return;
    try {
      await copyTextToClipboard(connectionInfo.sharedPreUrl);
      setCopiedPreUrl(true);
      window.setTimeout(() => setCopiedPreUrl(false), 2000);
    } catch (err) {
      console.error('Error copying URL:', err);
    }
  };

  useEffect(() => {
    setIsApiSupported(isFileSystemApiSupported());
    try {
      setIsInIframe(window.self !== window.top);
    } catch (e) {
      setIsInIframe(true);
    }
  }, []);

  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(isFullscreenActive());
    };

    setIsFullscreen(isFullscreenActive());
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    document.addEventListener('webkitfullscreenchange', handleFullscreenChange);
    document.addEventListener('mozfullscreenchange', handleFullscreenChange);
    document.addEventListener('MSFullscreenChange', handleFullscreenChange);

    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      document.removeEventListener('webkitfullscreenchange', handleFullscreenChange);
      document.removeEventListener('mozfullscreenchange', handleFullscreenChange);
      document.removeEventListener('MSFullscreenChange', handleFullscreenChange);
    };
  }, []);

  const changeLanguage = (lng: Language) => {
    setLanguage(lng);
  };

  const [isBackupFolderSet, setIsBackupFolderSet] = useState(false);
  const [isUploadingFlag, setIsUploadingFlag] = useState(false);
  const [customFlags, setCustomFlags] = useState<Record<string, string>>({});

  useEffect(() => {
    const loadFlags = async () => {
      try {
        const saved = await get('custom_flags');
        if (saved) {
          setCustomFlags(saved);
        } else {
          const lsSaved = localStorage.getItem('custom_flags');
          if (lsSaved) {
            const parsed = JSON.parse(lsSaved);
            setCustomFlags(parsed);
            await set('custom_flags', parsed);
          }
        }
      } catch (e) {
        console.error('Error loading custom flags:', e);
      }
    };
    loadFlags();
  }, []);

  useEffect(() => {
    const saveFlags = async () => {
      try {
        if (Object.keys(customFlags).length > 0) {
          await set('custom_flags', customFlags);
          localStorage.setItem('custom_flags', JSON.stringify(customFlags));
        }
      } catch (e) {
        console.error('Error saving custom flags:', e);
      }
    };
    saveFlags();
  }, [customFlags]);

  const handleFlagUpload = async (langCode: string, file: File) => {
    setIsUploadingFlag(true);
    const reader = new FileReader();
    reader.onload = async (e) => {
      const result = e.target?.result as string;
      if (result) {
        try {
          const compressed = await compressImage(result, 120, 0.6);
          setCustomFlags(prev => ({ ...prev, [langCode]: compressed }));
        } catch (error) {
          console.error('Error compressing flag image:', error);
        } finally {
          setIsUploadingFlag(false);
        }
      } else {
        setIsUploadingFlag(false);
      }
    };
    reader.onerror = () => {
      console.error('Error reading flag file');
      setIsUploadingFlag(false);
    };
    reader.readAsDataURL(file);
  };

  const getFlagSrc = (langCode: string) => {
    return customFlags[langCode] || defaultFlags[langCode] || '';
  };

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploadingLang, setUploadingLang] = useState<string | null>(null);

  const triggerUpload = (langCode: string) => {
    setUploadingLang(langCode);
    if (fileInputRef.current) {
      fileInputRef.current.click();
    }
  };

  const handleDoubleClick = (langCode: Language) => {
    triggerUpload(langCode);
  };

  const handleLanguageClick = (lng: Language) => {
    changeLanguage(lng);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0] && uploadingLang) {
      handleFlagUpload(uploadingLang, e.target.files[0]);
    }
    setUploadingLang(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  useEffect(() => {
    const checkBackupFolder = async () => {
      const hasFolder = await hasBackupFolder();
      setIsBackupFolderSet(hasFolder);
    };
    checkBackupFolder();
  }, []);

  const toggleFullscreen = async () => {
    try {
      const active = await toggleFS();
      setIsFullscreen(active);
    } catch (err) {
      console.error("Error attempting to toggle fullscreen:", err);
    }
  };

  const tabsConfig = [
    { 
      id: 'pitch' as const, 
      label: 'Pista y Directo', 
      shortLabel: 'Pista', 
      icon: Monitor 
    },
    { 
      id: 'appearance' as const, 
      label: 'Diseño e Interfaz', 
      shortLabel: 'Diseño', 
      icon: Palette 
    },
    { 
      id: 'data' as const, 
      label: 'Datos y Nube', 
      shortLabel: 'Datos', 
      icon: Database,
      badge: isDriveConnected ? 'Drive' : undefined
    },
    { 
      id: 'app' as const, 
      label: 'App y Sistema', 
      shortLabel: 'App', 
      icon: Smartphone 
    },
    { 
      id: 'gps' as const, 
      label: 'Simulador GPS', 
      shortLabel: 'GPS', 
      icon: Navigation,
      badge: simEnabled ? 'Activo' : undefined
    },
  ];

  return (
    <div className="min-h-screen bg-black w-full overflow-x-clip">
      {/* Fixed Header */}
      <header className="fixed top-0 left-0 right-0 z-40 bg-zinc-950/95 backdrop-blur-md border-b border-white/10 shadow-xl">
        <div className="flex items-center justify-between px-4 py-3">
          <h1 className="text-lg sm:text-xl font-black text-white flex items-center gap-2">
            <SettingsIcon className="w-5 h-5 text-emerald-500" />
            <span className="truncate">{t('settings')}</span>
          </h1>
          
          <button
            onClick={() => setShowAboutModal(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-white/5 hover:bg-white/10 text-zinc-300 hover:text-white rounded-xl border border-white/10 text-[10px] font-black transition-all active:scale-95 group hover:border-emerald-500/40"
            title={t('aboutApp')}
          >
            <Info className="w-3.5 h-3.5 text-emerald-400 group-hover:scale-110 transition-transform" />
            <span className="hidden xs:inline uppercase tracking-tight">{t('aboutApp')}</span>
          </button>
        </div>

        {/* Single Row Segmented Tabs */}
        <div className="px-2 pb-2">
          <div className="bg-zinc-900/50 p-1 rounded-xl border border-white/5 flex items-center gap-1 overflow-x-auto no-scrollbar">
            {tabsConfig.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => handleTabChange(tab.id)}
                  className={cn(
                    "relative py-1.5 px-2 rounded-lg flex flex-col items-center justify-center gap-1 transition-all font-black text-center whitespace-nowrap flex-1 min-w-fit",
                    isActive
                      ? "bg-emerald-500 text-black shadow-md shadow-emerald-500/20"
                      : "text-zinc-400 hover:text-white hover:bg-white/5"
                  )}
                >
                  <Icon className={cn("w-3.5 h-3.5 shrink-0 transition-transform", isActive && "scale-110")} />
                  <span className="text-[9px] uppercase tracking-tight leading-none">
                    <span className="hidden sm:inline">{tab.label}</span>
                    <span className="sm:hidden">{tab.shortLabel}</span>
                  </span>
                  {tab.badge && (
                    <span className={cn(
                      "hidden md:inline-block text-[8px] font-black uppercase px-1.5 py-0.2 rounded-full",
                      isActive ? "bg-black/20 text-black" : "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30"
                    )}>
                      {tab.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="pt-[106px] pb-24 w-full">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          className="space-y-4 px-0 sm:px-2"
        >
          <AnimatePresence mode="wait">
        {activeTab === 'pitch' && (
          <motion.div
            key="tab-pitch"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.15 }}
            className="space-y-3"
          >
            {/* Visualización y Pantalla Completa */}
            <div className="bg-zinc-900/50 border-y sm:border border-white/5 sm:rounded-xl p-4 sm:p-5 space-y-3">
              <h2 className="text-[10px] font-black uppercase tracking-widest text-emerald-500 flex items-center gap-2">
                <Monitor className="w-3.5 h-3.5" />
                {t('liveView')} & Pantalla Completa
              </h2>
              
              <div className="grid grid-cols-3 gap-2">
                <button 
                  onClick={() => setLiveViewLayout('A')} 
                  className={`p-2.5 rounded-lg border flex items-center justify-center gap-1.5 text-[11px] font-black transition-all ${liveViewLayout === 'A' ? 'bg-emerald-500/10 border-emerald-500 text-emerald-400' : 'bg-black/40 border-white/5 text-zinc-400 hover:text-white'}`}
                >
                  <span className="w-5 h-5 rounded bg-white/10 flex items-center justify-center text-[11px] font-black shrink-0">A</span>
                  <span className="truncate">{t('viewA' as any) || 'Vista A'}</span>
                </button>
                <button 
                  onClick={() => setLiveViewLayout('B')} 
                  className={`p-2.5 rounded-lg border flex items-center justify-center gap-1.5 text-[11px] font-black transition-all ${liveViewLayout === 'B' ? 'bg-emerald-500/10 border-emerald-500 text-emerald-400' : 'bg-black/40 border-white/5 text-zinc-400 hover:text-white'}`}
                >
                  <span className="w-5 h-5 rounded bg-white/10 flex items-center justify-center text-[11px] font-black shrink-0">B</span>
                  <span className="truncate">{t('viewB' as any) || 'Vista B'}</span>
                </button>
                <button 
                  onClick={() => setLiveViewLayout('C')} 
                  className={`p-2.5 rounded-lg border flex items-center justify-center gap-1.5 text-[11px] font-black transition-all ${liveViewLayout === 'C' ? 'bg-emerald-500/10 border-emerald-500 text-emerald-400' : 'bg-black/40 border-white/5 text-zinc-400 hover:text-white'}`}
                >
                  <span className="w-5 h-5 rounded bg-white/10 flex items-center justify-center text-[11px] font-black shrink-0">C</span>
                  <span className="truncate">{t('viewC' as any) || 'Vista C'}</span>
                </button>
              </div>

              <div className="pt-2 border-t border-white/5">
                <button
                  onClick={toggleFullscreen}
                  className={cn(
                    "w-full p-2.5 rounded-lg border flex items-center justify-center gap-2 text-xs font-bold transition-all shadow-sm",
                    isFullscreen
                      ? "bg-emerald-500/20 border-emerald-500 text-emerald-400 shadow-emerald-500/10"
                      : "bg-black/40 border-white/10 text-zinc-300 hover:text-white hover:bg-white/5"
                  )}
                >
                  {isFullscreen ? (
                    <>
                      <Minimize className="w-4 h-4 text-emerald-400" />
                      <span>{t('fullscreenDesc') || 'Salir de Pantalla Completa'}</span>
                    </>
                  ) : (
                    <>
                      <Maximize className="w-4 h-4 text-emerald-400" />
                      <span>{t('fullScreenTitle') || 'Activar Pantalla Completa'}</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Reloj Real y Marcas de Tiempo en Directo */}
            <div className="bg-zinc-900/50 border-y sm:border border-white/5 sm:rounded-xl p-4 sm:p-5 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="p-2 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 shrink-0">
                    <Clock className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-xs sm:text-sm font-bold text-white truncate">Reloj y Marcas del Reloj</h3>
                    <p className="text-[11px] text-zinc-400 leading-snug">Mostrar u ocultar la barra con la hora real y marcas de tiempo debajo del crono en la vista en vivo</p>
                  </div>
                </div>
                {setShowRealClockInLive && (
                  <button
                    type="button"
                    onClick={() => setShowRealClockInLive(!showRealClockInLive)}
                    className={cn(
                      "relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none",
                      showRealClockInLive ? "bg-emerald-500" : "bg-zinc-700"
                    )}
                    role="switch"
                    aria-checked={showRealClockInLive}
                    title={showRealClockInLive ? "Desactivar reloj y marcas en vivo" : "Activar reloj y marcas en vivo"}
                  >
                    <span
                      className={cn(
                        "pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out",
                        showRealClockInLive ? "translate-x-5" : "translate-x-0"
                      )}
                    />
                  </button>
                )}
              </div>
            </div>

            {/* Ajustes de la Pista (Color, Tipo, Rotación) */}
            <div className="bg-zinc-900/50 border-y sm:border border-white/5 sm:rounded-xl p-4 sm:p-5 space-y-3.5">
              <h2 className="text-[10px] font-black uppercase tracking-widest text-emerald-500 flex items-center gap-2">
                <Layout className="w-3.5 h-3.5" />
                {t('pitchSettings' as any)}
              </h2>
              
              <div className="space-y-3">
                {/* Pitch Color */}
                <div className="space-y-2">
                  <p className="text-[9px] font-black text-zinc-500 uppercase tracking-widest">{t('pitchColor' as any)}</p>
                  <div className="grid grid-cols-4 gap-2">
                    <button 
                      onClick={() => setPitchColor('blue')}
                      className={cn(
                        "aspect-square sm:aspect-auto sm:py-2.5 rounded-lg border flex flex-col items-center justify-center gap-1 transition-all",
                        pitchColor === 'blue' ? "bg-blue-500/20 border-blue-500 text-blue-400 font-bold" : "bg-black/40 border-white/5 text-zinc-500 hover:text-zinc-300"
                      )}
                    >
                      <div className="w-4 h-4 rounded-full bg-[#005596] border border-white/20 shadow-sm" />
                      <span className="text-[9px] font-bold uppercase">{t('blue' as any)}</span>
                    </button>
                    <button 
                      onClick={() => setPitchColor('green')}
                      className={cn(
                        "aspect-square sm:aspect-auto sm:py-2.5 rounded-lg border flex flex-col items-center justify-center gap-1 transition-all",
                        pitchColor === 'green' ? "bg-emerald-500/20 border-emerald-500 text-emerald-400 font-bold" : "bg-black/40 border-white/5 text-zinc-500 hover:text-zinc-300"
                      )}
                    >
                      <div className="w-4 h-4 rounded-full bg-emerald-700 border border-white/20 shadow-sm" />
                      <span className="text-[9px] font-bold uppercase">{t('green' as any)}</span>
                    </button>
                    <button 
                      onClick={() => setPitchColor('parquet')}
                      className={cn(
                        "aspect-square sm:aspect-auto sm:py-2.5 rounded-lg border flex flex-col items-center justify-center gap-1 transition-all",
                        pitchColor === 'parquet' ? "bg-amber-500/20 border-amber-500 text-amber-400 font-bold" : "bg-black/40 border-white/5 text-zinc-500 hover:text-zinc-300"
                      )}
                    >
                      <div className="w-4 h-4 rounded-full bg-[#d97706] border border-white/20 shadow-sm" />
                      <span className="text-[9px] font-bold uppercase">{t('parquet' as any)}</span>
                    </button>
                    <button 
                      onClick={() => setPitchColor('black')}
                      className={cn(
                        "aspect-square sm:aspect-auto sm:py-2.5 rounded-lg border flex flex-col items-center justify-center gap-1 transition-all",
                        pitchColor === 'black' ? "bg-zinc-500/20 border-zinc-500 text-zinc-400 font-bold" : "bg-black/40 border-white/5 text-zinc-500 hover:text-zinc-300"
                      )}
                    >
                      <div className="w-4 h-4 rounded-full bg-zinc-900 border border-white/20 shadow-sm" />
                      <span className="text-[9px] font-bold uppercase">{t('black' as any)}</span>
                    </button>
                  </div>
                </div>

                {/* Pitch View (Half vs Full) */}
                <div className="space-y-2">
                  <p className="text-[9px] font-black text-zinc-500 uppercase tracking-widest">{t('pitchView' as any)}</p>
                  <div className="grid grid-cols-2 gap-2">
                    <button 
                      onClick={() => setPitchView('half')}
                      className={cn(
                        "p-2.5 rounded-lg border flex items-center justify-center gap-2 text-[10px] font-bold transition-all",
                        pitchView === 'half' ? "bg-emerald-500/10 border-emerald-500 text-emerald-500" : "bg-black/40 border-white/5 text-zinc-400 hover:text-white"
                      )}
                    >
                      <Minimize className="w-3.5 h-3.5" />
                      <span>{t('halfCourt' as any)}</span>
                    </button>
                    <button 
                      onClick={() => setPitchView('full')}
                      className={cn(
                        "p-2.5 rounded-lg border flex items-center justify-center gap-2 text-[10px] font-bold transition-all",
                        pitchView === 'full' ? "bg-emerald-500/10 border-emerald-500 text-emerald-500" : "bg-black/40 border-white/5 text-zinc-400 hover:text-white"
                      )}
                    >
                      <Maximize className="w-3.5 h-3.5" />
                      <span>{t('fullCourt' as any)}</span>
                    </button>
                  </div>
                </div>

                {/* Pitch Rotation */}
                <div className="space-y-3 pt-2.5 border-t border-white/5">
                  <p className="text-[9px] font-black text-zinc-500 uppercase tracking-widest flex items-center gap-1.5">
                    <RotateCw className="w-3 h-3 text-emerald-500" />
                    {t('pitchRotation' as any)}
                  </p>

                  {/* Standard view rotation */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[9px] font-semibold text-zinc-400">{t('standardView' as any)}</span>
                      <span className="text-[9px] font-mono font-bold text-emerald-400">{pitchRotationDefault}°</span>
                    </div>
                    <div className="grid grid-cols-4 gap-1.5">
                      {[
                        { deg: 0 as const, label: t('rotationUp' as any), Icon: ArrowUp },
                        { deg: 90 as const, label: t('rotationRight' as any), Icon: ArrowRight },
                        { deg: 180 as const, label: t('rotationDown' as any), Icon: ArrowDown },
                        { deg: 270 as const, label: t('rotationLeft' as any), Icon: ArrowLeft },
                      ].map((opt) => (
                        <button
                          key={`def-${opt.deg}`}
                          onClick={() => setPitchRotationDefault?.(opt.deg)}
                          className={cn(
                            "p-2 rounded-lg border flex flex-col items-center justify-center gap-1 text-[9px] font-bold transition-all",
                            pitchRotationDefault === opt.deg
                              ? "bg-emerald-500/20 border-emerald-500 text-emerald-400 shadow-sm"
                              : "bg-black/40 border-white/5 text-zinc-500 hover:text-zinc-300"
                          )}
                        >
                          <opt.Icon className="w-3.5 h-3.5" />
                          <span>{opt.label}</span>
                          <span className="text-[7px] opacity-70 font-mono">{opt.deg}°</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Alternative view rotation */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[9px] font-semibold text-zinc-400">{t('alternativeView' as any)}</span>
                      <span className="text-[9px] font-mono font-bold text-emerald-400">{pitchRotationAlternative}°</span>
                    </div>
                    <div className="grid grid-cols-4 gap-1.5">
                      {[
                        { deg: 0 as const, label: t('rotationUp' as any), Icon: ArrowUp },
                        { deg: 90 as const, label: t('rotationRight' as any), Icon: ArrowRight },
                        { deg: 180 as const, label: t('rotationDown' as any), Icon: ArrowDown },
                        { deg: 270 as const, label: t('rotationLeft' as any), Icon: ArrowLeft },
                      ].map((opt) => (
                        <button
                          key={`alt-${opt.deg}`}
                          onClick={() => setPitchRotationAlternative?.(opt.deg)}
                          className={cn(
                            "p-2 rounded-lg border flex flex-col items-center justify-center gap-1 text-[9px] font-bold transition-all",
                            pitchRotationAlternative === opt.deg
                              ? "bg-emerald-500/20 border-emerald-500 text-emerald-400 shadow-sm"
                              : "bg-black/40 border-white/5 text-zinc-500 hover:text-zinc-300"
                          )}
                        >
                          <opt.Icon className="w-3.5 h-3.5" />
                          <span>{opt.label}</span>
                          <span className="text-[7px] opacity-70 font-mono">{opt.deg}°</span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Live Passing Ball Animation Toggle */}
                <div className="pt-3 border-t border-white/5">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="p-2 rounded-lg bg-emerald-500/10 border border-emerald-500/20 shrink-0 flex items-center justify-center">
                        <SoccerBallIcon size={16} variant="classic" />
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-xs sm:text-sm font-bold text-white truncate">Animación de Pases en Vivo</h3>
                        <p className="text-[11px] text-zinc-400 leading-snug">Mostrar el balón clásico rotando entre jugadores y portero cuando el crono está en marcha</p>
                      </div>
                    </div>
                    {setShowLivePassingBall && (
                      <button
                        type="button"
                        onClick={() => setShowLivePassingBall(!showLivePassingBall)}
                        className={cn(
                          "relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none",
                          showLivePassingBall ? "bg-emerald-500" : "bg-zinc-700"
                        )}
                        role="switch"
                        aria-checked={showLivePassingBall}
                        title={showLivePassingBall ? "Desactivar animación de pases en vivo" : "Activar animación de pases en vivo"}
                      >
                        <span
                          className={cn(
                            "pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out",
                            showLivePassingBall ? "translate-x-5" : "translate-x-0"
                          )}
                        />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Fatigue & Fair Play Management (Valores por defecto sincronizados con En Vivo) */}
            <div className="bg-zinc-900/50 border-y sm:border border-white/5 sm:rounded-xl p-4 sm:p-5 space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <h2 className="text-[10px] font-black uppercase tracking-widest text-emerald-400 flex items-center gap-2">
                  <Clock className="w-3.5 h-3.5" />
                  Semáforo de Cansancio y Rotaciones (Por defecto)
                </h2>
                <span className="text-[8px] font-mono font-bold uppercase bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 px-1.5 py-0.5 rounded">
                  {avatarSettings?.showFatigueIndicator === false && avatarSettings?.showFairPlayHighlight === false
                    ? 'Apagado'
                    : `${avatarSettings?.fatigueThresholdMinutes || 5}m/${getResolvedFatigueRedMinutes(avatarSettings?.fatigueThresholdMinutes, avatarSettings?.fatigueRedThresholdMinutes)}m · ${
                        (avatarSettings?.fatigueMode || 'mixed') === 'shift'
                          ? 'Físico'
                          : (avatarSettings?.fatigueMode || 'mixed') === 'fairplay'
                            ? 'Reparto'
                            : 'Mixto'
                      }`}
                </span>
              </div>

              <p className="text-[10px] text-zinc-400 leading-snug">
                Define la configuración base para todos tus partidos. Desde <strong className="text-zinc-200">En Vivo → Semáforo</strong> podrás ajustarla para un partido concreto o pulsar <strong className="text-amber-300">Guardar por defecto</strong> para actualizar estos valores automáticamente.
              </p>

              {/* Perfiles rápidos por defecto */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                {FATIGUE_PRESETS.map((preset) => {
                  const curMin = avatarSettings?.fatigueThresholdMinutes ?? 5;
                  const curRed = getResolvedFatigueRedMinutes(curMin, avatarSettings?.fatigueRedThresholdMinutes);
                  const curRest = avatarSettings?.minRestSeconds ?? 90;
                  const curPitch = avatarSettings?.showFatigueIndicator !== false;
                  const curBench = avatarSettings?.showFairPlayHighlight !== false;
                  const isActive =
                    preset.id === 'off'
                      ? !curPitch && !curBench
                      : curPitch &&
                        curBench &&
                        curMin === preset.settings.fatigueThresholdMinutes &&
                        curRed === preset.settings.fatigueRedThresholdMinutes &&
                        curRest === preset.settings.minRestSeconds;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => {
                        const current = avatarSettings || DEFAULT_LIVE_AVATAR_SETTINGS;
                        setAvatarSettings?.({ ...current, ...preset.settings });
                      }}
                      className={cn(
                        "p-2 rounded-lg border text-left transition-all cursor-pointer",
                        isActive
                          ? "bg-emerald-500/15 border-emerald-400 text-white"
                          : "bg-black/35 border-white/5 text-zinc-300 hover:border-white/20"
                      )}
                    >
                      <div className="text-[10px] font-black">{preset.label}</div>
                      <div className="text-[8px] font-mono text-zinc-400">{preset.subtitle}</div>
                    </button>
                  );
                })}
              </div>

              {/* Criterio de ejecución por defecto */}
              <div className="p-2.5 rounded-lg bg-black/40 border border-white/5 space-y-1.5">
                <div className="text-[9px] font-bold text-zinc-300">Criterio de ejecución del semáforo:</div>
                <div className="grid grid-cols-3 gap-1.5">
                  {([
                    { id: 'shift', label: 'Físico (Turno)' },
                    { id: 'mixed', label: 'Mixto' },
                    { id: 'fairplay', label: 'Reparto (Fair Play)' },
                  ] as Array<{ id: FatigueTrafficLightMode; label: string }>).map((opt) => {
                    const activeMode = (avatarSettings?.fatigueMode || 'mixed') === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          const current = avatarSettings || DEFAULT_LIVE_AVATAR_SETTINGS;
                          setAvatarSettings?.({ ...current, fatigueMode: opt.id });
                        }}
                        className={cn(
                          "px-2 py-1.5 rounded-lg text-[9px] font-black uppercase border transition-all cursor-pointer",
                          activeMode
                            ? "bg-amber-500/20 border-amber-400 text-amber-200"
                            : "bg-zinc-900/70 border-white/5 text-zinc-400 hover:text-zinc-200"
                        )}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
                <div className="text-[8px] text-zinc-400 leading-relaxed">
                  {(avatarSettings?.fatigueMode || 'mixed') === 'shift' && 'Físico: mide únicamente el tiempo seguido en pista y prioriza en banquillo a quien lleva más tiempo descansando.'}
                  {(avatarSettings?.fatigueMode || 'mixed') === 'mixed' && 'Mixto: combina el tiempo del turno en pista, el descanso mínimo obligatorio y los jugadores con menos minutos.'}
                  {(avatarSettings?.fatigueMode || 'mixed') === 'fairplay' && 'Reparto: acelera el aviso en pista a quienes superan la media de minutos y propone en banquillo a quienes menos han jugado.'}
                </div>
              </div>

              <div className="space-y-2">
                {/* Indicador de cansancio */}
                <div className="flex items-center justify-between p-2.5 rounded-lg bg-black/40 border border-white/5">
                  <div className="space-y-0.5">
                    <div className="text-[10px] font-bold text-white flex items-center gap-1.5">
                      <Zap className="w-3 h-3 text-amber-400" />
                      <span>Semáforo de Cansancio en Pista</span>
                    </div>
                    <div className="text-[8px] text-zinc-400 leading-relaxed">
                      Verde (Fresco) / Amarillo (Alcanza el minuto para cambio) / Rojo (Turno sobrepasado / Fatiga).
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const current = avatarSettings || DEFAULT_LIVE_AVATAR_SETTINGS;
                      setAvatarSettings?.({ ...current, showFatigueIndicator: !(current.showFatigueIndicator !== false) });
                    }}
                    className={cn(
                      "px-3 py-1.5 rounded-lg text-[9px] font-black uppercase transition-all shrink-0 ml-2",
                      (avatarSettings?.showFatigueIndicator !== false) 
                        ? "bg-emerald-500 text-black shadow-md shadow-emerald-950/20" 
                        : "bg-zinc-800 text-zinc-500"
                    )}
                  >
                    {(avatarSettings?.showFatigueIndicator !== false) ? 'Activado' : 'Desactivado'}
                  </button>
                </div>

                {/* Sliders Umbrales Amarillo y Rojo */}
                {(avatarSettings?.showFatigueIndicator !== false) && (() => {
                  const yellowMin = avatarSettings?.fatigueThresholdMinutes || 5;
                  const redMin = getResolvedFatigueRedMinutes(yellowMin, avatarSettings?.fatigueRedThresholdMinutes);
                  return (
                    <div className="p-2.5 rounded-lg bg-black/30 border border-white/5 space-y-3">
                      {/* Aviso Amarillo */}
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-[9px]">
                          <span className="font-bold text-zinc-300 flex items-center gap-1.5">
                            <span className="w-2 h-2 rounded-full bg-yellow-400 inline-block" />
                            <span>Aviso cambio en pista (Amarillo):</span>
                          </span>
                          <span className="font-mono font-black text-amber-400">{yellowMin} min</span>
                        </div>
                        <input
                          type="range"
                          min="2"
                          max="15"
                          step="1"
                          value={yellowMin}
                          onChange={(e) => {
                            const current = avatarSettings || DEFAULT_LIVE_AVATAR_SETTINGS;
                            const nextYellow = parseInt(e.target.value, 10);
                            const currentRed = getResolvedFatigueRedMinutes(current.fatigueThresholdMinutes, current.fatigueRedThresholdMinutes);
                            const nextRed = Math.min(20, Math.max(nextYellow + 1, currentRed));
                            setAvatarSettings?.({
                              ...current,
                              fatigueThresholdMinutes: nextYellow,
                              fatigueRedThresholdMinutes: nextRed
                            });
                          }}
                          className="w-full h-1.5 bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-amber-400"
                        />
                        <div className="flex justify-between text-[7px] font-mono text-zinc-500">
                          <span>3 min (Intenso)</span>
                          <span>5 min (Estándar)</span>
                          <span>8+ min (Conservador)</span>
                        </div>
                      </div>

                      {/* Fatiga Roja */}
                      <div className="space-y-1.5 pt-2 border-t border-white/5">
                        <div className="flex items-center justify-between text-[9px]">
                          <span className="font-bold text-zinc-300 flex items-center gap-1.5">
                            <span className="w-2 h-2 rounded-full bg-red-500 inline-block" />
                            <span>Cansancio máximo en pista (Rojo):</span>
                          </span>
                          <span className="font-mono font-black text-red-400">{redMin} min</span>
                        </div>
                        <input
                          type="range"
                          min="3"
                          max="20"
                          step="1"
                          value={redMin}
                          onChange={(e) => {
                            const current = avatarSettings || DEFAULT_LIVE_AVATAR_SETTINGS;
                            const nextRed = parseInt(e.target.value, 10);
                            const curYellow = current.fatigueThresholdMinutes || 5;
                            const nextYellow = nextRed <= curYellow ? Math.max(2, nextRed - 1) : curYellow;
                            setAvatarSettings?.({
                              ...current,
                              fatigueThresholdMinutes: nextYellow,
                              fatigueRedThresholdMinutes: nextRed
                            });
                          }}
                          className="w-full h-1.5 bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-red-500"
                        />
                        <div className="flex justify-between text-[7px] font-mono text-zinc-500">
                          <span>4 min (Intenso)</span>
                          <span>7 min (Estándar)</span>
                          <span>10+ min (Conservador)</span>
                        </div>
                      </div>
                    </div>
                  );
                })()}

                {/* Fair Play Highlight */}
                <div className="flex items-center justify-between p-2.5 rounded-lg bg-black/40 border border-white/5">
                  <div className="space-y-0.5">
                    <div className="text-[10px] font-bold text-white flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 inline-block shadow-[0_0_8px_rgba(52,211,153,0.8)]"></span>
                      <span>Propuestos para salir a pista (Círculo Verde en Banquillo)</span>
                    </div>
                    <div className="text-[8px] text-zinc-400 leading-relaxed">
                      Cambia el círculo a verde esmeralda brillante en los suplentes listos para entrar según el criterio elegido.
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const current = avatarSettings || DEFAULT_LIVE_AVATAR_SETTINGS;
                      setAvatarSettings?.({ ...current, showFairPlayHighlight: !(current.showFairPlayHighlight !== false) });
                    }}
                    className={cn(
                      "px-3 py-1.5 rounded-lg text-[9px] font-black uppercase transition-all shrink-0 ml-2",
                      (avatarSettings?.showFairPlayHighlight !== false) 
                        ? "bg-emerald-500 text-black shadow-md shadow-emerald-950/20" 
                        : "bg-zinc-800 text-zinc-500"
                    )}
                  >
                    {(avatarSettings?.showFairPlayHighlight !== false) ? 'Activado' : 'Desactivado'}
                  </button>
                </div>

                {/* Slider Descanso Mínimo en Banquillo */}
                {(avatarSettings?.showFairPlayHighlight !== false) && (
                  <div className="p-2.5 rounded-lg bg-black/30 border border-white/5 space-y-1.5">
                    <div className="flex items-center justify-between text-[9px]">
                      <span className="font-bold text-zinc-300">Descanso mínimo antes de volver a proponer al jugador:</span>
                      <span className="font-mono font-black text-emerald-400">
                        {Math.floor((avatarSettings?.minRestSeconds ?? 90) / 60)}m {(avatarSettings?.minRestSeconds ?? 90) % 60 ? `${(avatarSettings?.minRestSeconds ?? 90) % 60}s` : ''}
                      </span>
                    </div>
                    <input
                      type="range"
                      min="30"
                      max="180"
                      step="15"
                      value={avatarSettings?.minRestSeconds ?? 90}
                      onChange={(e) => {
                        const current = avatarSettings || DEFAULT_LIVE_AVATAR_SETTINGS;
                        setAvatarSettings?.({ ...current, minRestSeconds: parseInt(e.target.value, 10) });
                      }}
                      className="w-full h-1.5 bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-emerald-500"
                    />
                    <div className="flex justify-between text-[7px] font-mono text-zinc-500">
                      <span>30s–1m (Intenso)</span>
                      <span>1:30m (Estándar)</span>
                      <span>2:00–3:00m (Conservador)</span>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Avatares de Jugadores en Pista */}
            <div className="bg-zinc-900/50 border-y sm:border border-white/5 sm:rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 sm:gap-4 overflow-hidden w-full max-w-full min-w-0">
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <div className="w-10 h-10 rounded-xl bg-blue-500/10 border border-blue-500/20 text-blue-400 flex items-center justify-center shrink-0">
                  <User className="w-5 h-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <h2 className="text-xs font-black uppercase tracking-wider text-white truncate">
                    {t('liveAvatarSettingsTitle' as any) || 'Avatares de Jugadores en Pista'}
                  </h2>
                  <p className="text-[10px] text-zinc-400 font-medium">
                    Vista previa orbital 360°, formas, tamaños, tipografía y posiciones de insignias
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsAvatarModalOpen(true)}
                className="w-full sm:w-auto px-4 py-2 bg-blue-500/20 hover:bg-blue-500/30 border border-blue-500/30 text-blue-300 hover:text-white rounded-xl text-xs font-bold transition-all shrink-0 flex items-center justify-center gap-1.5 shadow-sm"
              >
                <Palette className="w-4 h-4" />
                <span>Personalizar</span>
              </button>
            </div>
          </motion.div>
        )}

        {activeTab === 'appearance' && (
          <motion.div
            key="tab-appearance"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.15 }}
            className="space-y-3"
          >
            {/* Theme Mode Selector (Claro / Oscuro) */}
            <div className="bg-zinc-900/50 border-y sm:border border-white/5 sm:rounded-xl p-4 sm:p-5 space-y-3.5">
              <div className="flex items-center justify-between">
                <h2 className="text-[10px] font-black uppercase tracking-widest text-emerald-500 flex items-center gap-2">
                  <Palette className="w-3.5 h-3.5" />
                  Modo de Color y Tema
                </h2>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-300 border border-zinc-700">
                  {themeMode === 'light' ? 'Modo Claro ☀️' : 'Modo Oscuro 🌙'}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {/* Modo Oscuro */}
                <button
                  type="button"
                  onClick={() => setThemeMode?.('dark')}
                  className={cn(
                    "p-3.5 rounded-xl border text-left transition-all flex items-start gap-3 cursor-pointer relative overflow-hidden active:scale-[0.99]",
                    themeMode === 'dark'
                      ? "bg-zinc-900 border-emerald-500 ring-2 ring-emerald-500/20 shadow-md"
                      : "bg-black/40 border-white/5 hover:border-white/10 opacity-70 hover:opacity-100"
                  )}
                >
                  <div className="w-9 h-9 rounded-lg bg-zinc-950 border border-zinc-800 flex items-center justify-center text-amber-300 shadow shrink-0">
                    <Moon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-black text-white">Modo Oscuro</span>
                      {themeMode === 'dark' && <CheckCircle className="w-4 h-4 text-emerald-400" />}
                    </div>
                    <p className="text-[10px] text-zinc-400 mt-0.5 leading-snug">
                      Fondo negro y alto contraste para pabellones y uso nocturno.
                    </p>
                  </div>
                </button>

                {/* Modo Claro */}
                <button
                  type="button"
                  onClick={() => setThemeMode?.('light')}
                  className={cn(
                    "p-3.5 rounded-xl border text-left transition-all flex items-start gap-3 cursor-pointer relative overflow-hidden active:scale-[0.99]",
                    themeMode === 'light'
                      ? "bg-zinc-800/90 border-emerald-500 ring-2 ring-emerald-500/20 shadow-md"
                      : "bg-black/40 border-white/5 hover:border-white/10 opacity-70 hover:opacity-100"
                  )}
                >
                  <div className="w-9 h-9 rounded-lg bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400 shadow shrink-0">
                    <Sun className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-black text-white">Modo Claro</span>
                      {themeMode === 'light' && <CheckCircle className="w-4 h-4 text-emerald-400" />}
                    </div>
                    <p className="text-[10px] text-zinc-400 mt-0.5 leading-snug">
                      Fondo blanco y tonos suaves para máxima claridad a plena luz.
                    </p>
                  </div>
                </button>
              </div>
            </div>

            {/* Navigation Bar Settings */}
            <div className="bg-zinc-900/50 border-y sm:border border-white/5 sm:rounded-xl p-4 sm:p-5 space-y-3.5">
              <h2 className="text-[10px] font-black uppercase tracking-widest text-emerald-500 flex items-center gap-2">
                <Navigation className="w-3.5 h-3.5" />
                {t('navigationSettings' as any) || 'Ajustes de la Barra de Navegación'}
              </h2>

              {/* Nav Position Options */}
              <div className="space-y-1.5">
                <label className="text-[9px] font-semibold text-zinc-400 block">
                  {t('navPosition' as any) || 'Posición de la Barra'}
                </label>
                <div className="grid grid-cols-2 xs:grid-cols-3 sm:grid-cols-5 gap-1.5 w-full">
                  {[
                    { id: 'bottom' as const, label: t('navPositionBottom' as any) || 'Inferior' },
                    { id: 'top' as const, label: t('navPositionTop' as any) || 'Superior' },
                    { id: 'left' as const, label: t('navPositionLeft' as any) || 'Izquierda' },
                    { id: 'right' as const, label: t('navPositionRight' as any) || 'Derecha' },
                    { id: 'fullscreen' as const, label: t('navPositionFullscreen' as any) || 'Completa' },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      onClick={() => setNavPosition?.(opt.id)}
                      className={cn(
                        "p-2 rounded-lg border text-center transition-all flex flex-col items-center justify-center gap-1",
                        navPosition === opt.id
                          ? "bg-emerald-500/20 border-emerald-500 text-emerald-400 font-black shadow-sm"
                          : "bg-black/40 border-white/5 text-zinc-400 hover:text-white"
                      )}
                    >
                      <span className="text-[9px] font-bold truncate leading-tight w-full">{opt.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Icon and Text Scale */}
              <div className="space-y-1.5">
                <label className="text-[9px] font-semibold text-zinc-400 block">
                  {t('navIconScale' as any) || 'Tamaño de Iconos y Texto'}
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'compact' as const, label: t('scaleCompact' as any) || 'Compacto' },
                    { id: 'normal' as const, label: t('scaleNormal' as any) || 'Normal' },
                    { id: 'large' as const, label: t('scaleLarge' as any) || 'Grande' },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      onClick={() => setNavIconScale?.(opt.id)}
                      className={cn(
                        "p-2.5 rounded-lg border text-center transition-all flex flex-col items-center justify-center gap-1",
                        navIconScale === opt.id
                          ? "bg-emerald-500/20 border-emerald-500 text-emerald-400 font-black shadow-sm"
                          : "bg-black/40 border-white/5 text-zinc-400 hover:text-white"
                      )}
                    >
                      <span className="text-[10px] font-bold">{opt.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Nav Button Position */}
              <div className="space-y-1.5">
                <label className="text-[9px] font-semibold text-zinc-400 block">
                  {t('navButtonPosition' as any) || 'Posición del Botón Menú'}
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  {[
                    { id: 'bottom-right' as const, label: t('posBottomRight' as any) || 'Abajo Derecha' },
                    { id: 'bottom-left' as const, label: t('posBottomLeft' as any) || 'Abajo Izquierda' },
                    { id: 'top-right' as const, label: t('posTopRight' as any) || 'Arriba Derecha' },
                    { id: 'top-left' as const, label: t('posTopLeft' as any) || 'Arriba Izquierda' },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      onClick={() => setNavButtonPosition?.(opt.id)}
                      className={cn(
                        "p-2 rounded-lg border text-center transition-all flex flex-col items-center justify-center gap-1",
                        navButtonPosition === opt.id
                          ? "bg-emerald-500/20 border-emerald-500 text-emerald-400 font-black shadow-sm"
                          : "bg-black/40 border-white/5 text-zinc-400 hover:text-white"
                      )}
                    >
                      <span className="text-[9px] font-bold truncate leading-tight w-full">{opt.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Icon Editor Section Card */}
            <div id="icon-editor-section" className="bg-zinc-900/50 border-y sm:border border-white/5 sm:rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 sm:gap-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
                  <Palette className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-xs font-black uppercase tracking-wider text-white">
                    {t('editIcon') || 'Iconos y Colores de Eventos'}
                  </h2>
                  <p className="text-[10px] text-zinc-400 font-medium">
                    Personaliza símbolos y paletas de goles, tarjetas, faltas y más
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsEventIconsModalOpen(true)}
                className="w-full sm:w-auto px-4 py-2 bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/30 text-emerald-300 hover:text-white rounded-xl text-xs font-bold transition-all shrink-0 flex items-center justify-center gap-1.5 shadow-sm"
              >
                <Palette className="w-4 h-4" />
                <span>Personalizar</span>
              </button>
            </div>

            {/* Language Selector */}
            <div className="bg-zinc-900/50 border-y sm:border border-white/5 sm:rounded-xl p-4 sm:p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-[10px] font-black uppercase tracking-widest text-emerald-500 flex items-center gap-2">
                  <Globe className="w-3.5 h-3.5" />
                  {t('language')}
                </h2>
                <span className="text-[8px] text-zinc-500 italic">
                  Doble clic para cambiar bandera
                </span>
              </div>
              
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 sm:gap-3">
                <input 
                  type="file" 
                  ref={fileInputRef} 
                  onChange={handleFileChange} 
                  accept="image/png,image/jpeg,image/webp,image/jpg,image/heic,image/heif,image/*" 
                  className="hidden" 
                />
                
                {[
                  { code: 'es' as Language, label: 'Español' },
                  { code: 'ca' as Language, label: 'Català' },
                  { code: 'va' as Language, label: 'Valencià' },
                  { code: 'ma' as Language, label: 'Mallorquí' },
                  { code: 'eu' as Language, label: 'Euskara' },
                  { code: 'en' as Language, label: 'English' },
                ].map(({ code, label }) => (
                  <button 
                    key={code}
                    onClick={() => handleLanguageClick(code)} 
                    onDoubleClick={() => handleDoubleClick(code)}
                    className={cn(
                      "relative group p-2.5 rounded-xl border flex flex-col items-center justify-center gap-2 text-xs font-bold transition-all",
                      lang === code ? 'bg-emerald-500/10 border-emerald-500 text-emerald-400 shadow-sm' : 'bg-black/40 border-white/5 text-zinc-400 hover:bg-white/5 hover:text-white'
                    )}
                  >
                    <div className="relative">
                      <img 
                        src={getFlagSrc(code)} 
                        alt={label} 
                        className="w-8 h-5.5 sm:w-9 sm:h-6 rounded shadow-sm object-cover pointer-events-none"
                        draggable="false"
                        onContextMenu={(e) => e.preventDefault()}
                        referrerPolicy="no-referrer"
                      />
                      {isUploadingFlag && uploadingLang === code && (
                        <div className="absolute inset-0 bg-black/60 flex items-center justify-center rounded">
                          <Loader2 className="w-3.5 h-3.5 text-white animate-spin" />
                        </div>
                      )}
                    </div>
                    <span className="text-[10px] font-bold truncate w-full text-center">{label}</span>
                  </button>
                ))}
              </div>
            </div>
          </motion.div>
        )}

        {activeTab === 'data' && (
          <motion.div
            key="tab-data"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.15 }}
            className="space-y-3"
          >
            {/* Connected Environment & URL Info */}
            <div
              data-testid="settings-connection-url-card"
              className="bg-zinc-900/50 border-y sm:border border-white/10 sm:rounded-xl p-4 sm:p-5 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-[10px] font-black uppercase tracking-widest text-emerald-500 flex items-center gap-2">
                  <Link2 className="w-3.5 h-3.5" />
                  Entorno y URL de Conexión
                </h2>
                <span
                  className={cn(
                    "text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-md border",
                    connectionInfo.tone === 'dev'
                      ? "text-amber-300 bg-amber-500/15 border-amber-500/30"
                      : connectionInfo.tone === 'prod'
                        ? "text-emerald-300 bg-emerald-500/15 border-emerald-500/30"
                        : "text-zinc-300 bg-white/10 border-white/15"
                  )}
                >
                  {connectionInfo.prefix} · {isInIframe ? 'Vista embebida' : 'Ventana directa'}
                </span>
              </div>

              <div className="space-y-1.5">
                <div className="text-sm font-black text-white leading-snug">
                  {connectionInfo.label}
                </div>
                <p className="text-xs text-zinc-400 leading-relaxed">
                  {connectionInfo.description}
                </p>
              </div>

              <div className="p-3 rounded-xl bg-black/40 border border-white/10 space-y-2.5">
                <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                  Dirección actual conectada
                </div>
                <div className="font-mono text-xs text-emerald-300 break-all select-all leading-relaxed">
                  {connectionInfo.origin || 'No disponible'}
                </div>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={handleCopyConnectionUrl}
                    className="min-h-[40px] px-3.5 py-2 rounded-lg bg-white/10 hover:bg-white/15 text-white text-xs font-bold border border-white/10 inline-flex items-center gap-2 transition-colors"
                  >
                    {copiedAppUrl ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Enlace copiado</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5 text-zinc-300" />
                        <span>Copiar enlace</span>
                      </>
                    )}
                  </button>
                  {connectionInfo.origin && (
                    <a
                      href={connectionInfo.origin}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[40px] px-3.5 py-2 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 text-xs font-bold border border-emerald-500/25 inline-flex items-center gap-2 transition-colors"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>Abrir en pestaña</span>
                    </a>
                  )}
                </div>

                {connectionInfo.sharedPreUrl && (
                  <div className="pt-3 mt-1 border-t border-white/10 space-y-2">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                      Dirección compartida / Producción (ais-pre)
                    </div>
                    <a
                      href={connectionInfo.sharedPreUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      data-testid="settings-ais-pre-link"
                      className="block font-mono text-xs text-sky-300 hover:text-sky-200 underline decoration-sky-400/50 hover:decoration-sky-300 underline-offset-2 break-all leading-relaxed transition-colors"
                    >
                      {connectionInfo.sharedPreUrl}
                    </a>
                    <div className="flex flex-wrap items-center gap-2 pt-0.5">
                      <button
                        type="button"
                        onClick={handleCopyPreUrl}
                        className="min-h-[40px] px-3.5 py-2 rounded-lg bg-white/10 hover:bg-white/15 text-white text-xs font-bold border border-white/10 inline-flex items-center gap-2 transition-colors"
                      >
                        {copiedPreUrl ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-sky-400" />
                            <span>Enlace copiado</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5 text-zinc-300" />
                            <span>Copiar enlace</span>
                          </>
                        )}
                      </button>
                      <a
                        href={connectionInfo.sharedPreUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-h-[40px] px-3.5 py-2 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 text-sky-300 text-xs font-bold border border-sky-500/25 inline-flex items-center gap-2 transition-colors"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>Abrir en pestaña</span>
                      </a>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Data Management & Cloud Backup */}
            <div className="bg-zinc-900/50 border-y sm:border border-white/5 sm:rounded-xl p-4 sm:p-5 space-y-4">
              <h2 className="text-[10px] font-black uppercase tracking-widest text-emerald-500 flex items-center gap-2">
                <Database className="w-3.5 h-3.5" />
                {t('dataManagement')} & Copias de Seguridad
              </h2>
              
              <div className="space-y-3.5">
                {/* Cloud Backup (Google Drive) */}
                <div className="space-y-2.5 pb-3.5 border-b border-white/5">
                  <div className="flex items-center justify-between">
                    <p className="text-[9px] font-black text-zinc-400 uppercase tracking-widest flex items-center gap-1.5">
                      <Cloud className="w-3.5 h-3.5 text-blue-400" />
                      Nube (Google Drive)
                    </p>
                    {isDriveConnected && (
                      <span className="text-[8px] font-mono px-2 py-0.5 rounded-full font-bold border text-emerald-400 bg-emerald-500/10 border-emerald-500/20">
                        Sincronización Activa
                      </span>
                    )}
                  </div>
                  
                                        {/* Google Calendar Sync (Always Visible) */}
                      <div className="pt-4 border-t border-white/5 space-y-2">
                        <div className="flex items-center justify-between">
                          <p className="text-[9px] font-black text-zinc-400 uppercase tracking-widest flex items-center gap-1.5">
                            <Calendar className="w-3.5 h-3.5 text-red-400" />
                            Calendario (Google Calendar)
                          </p>
                        </div>
                        <button
                          onClick={onOpenCalendarModal}
                          className="w-full flex items-center gap-3 p-3 rounded-xl border border-white/10 bg-black/40 hover:bg-white/5 text-zinc-300 transition-all text-left group"
                        >
                          <div className="p-2.5 rounded-lg bg-zinc-800 text-red-400 group-hover:scale-105 transition-transform shrink-0">
                            <Calendar className="w-4 h-4" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="text-xs font-black text-white">Sincronizar Calendario</div>
                            <div className="text-[9px] text-zinc-400">Ver tus partidos en un calendario dedicado</div>
                          </div>
                        </button>
                      </div>

                      {isInIframe ? (
                    <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 space-y-2">
                      <div className="flex items-center gap-2 text-amber-400 text-[10px] font-black uppercase">
                        <Globe className="w-3.5 h-3.5" />
                        Limitación del Navegador
                      </div>
                      <p className="text-[10px] text-zinc-400 leading-snug">
                        Google Drive no puede conectarse desde dentro de este panel de vista previa. Abre la aplicación en una pestaña nueva para activar las copias en la nube.
                      </p>
                      <button 
                        onClick={() => window.open(window.location.href, '_blank')}
                        className="w-full py-1.5 bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 text-[10px] font-bold rounded-lg border border-amber-500/20 flex items-center justify-center gap-1.5 transition-all"
                      >
                        <ExternalLink className="w-3 h-3" />
                        Abrir en pestaña nueva
                      </button>
                    </div>
                  ) : !isDriveConnected ? (
                    <button
                      onClick={onDriveLogin}
                      className="w-full flex items-center gap-3 p-3 rounded-xl border border-white/10 bg-black/40 hover:bg-white/5 text-zinc-300 transition-all text-left group"
                    >
                      <div className="p-2.5 rounded-lg bg-zinc-800 text-blue-400 group-hover:scale-105 transition-transform shrink-0">
                        <Globe className="w-4 h-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-black text-white">Conectar Google Drive</div>
                        <div className="text-[9px] text-zinc-400">Para copias de seguridad automáticas y silenciosas en tu nube</div>
                      </div>
                    </button>
                  ) : (
                    <div className="space-y-2.5">
                      <div className="flex items-center gap-3 p-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-400">
                        <div className="p-2 rounded-lg bg-emerald-500/20 shrink-0">
                          <CheckCircle className="w-4 h-4" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="text-[11px] font-black truncate">Drive Conectado</div>
                          <div className="text-[9px] opacity-70 truncate">{driveUser?.email}</div>
                        </div>
                        <button 
                          onClick={onDriveLogout}
                          className="p-1.5 hover:bg-red-500/10 text-red-400 rounded-lg transition-all"
                          title="Desconectar"
                        >
                          <LogOut className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      {setDriveFolderName && (
                        <div className="p-2.5 rounded-xl border border-white/5 bg-black/20 space-y-1.5">
                          <div className="flex items-center justify-between">
                            <label className="text-[9px] font-black text-zinc-500 uppercase tracking-widest flex items-center gap-1.5">
                              <Cloud className="w-3 h-3 text-emerald-500" />
                              Carpeta en Drive
                            </label>
                          </div>
                          <input
                            type="text"
                            value={driveFolderName}
                            onChange={(e) => setDriveFolderName(e.target.value)}
                            placeholder="Ej: backup_FutSalApp"
                            className="w-full bg-zinc-800/50 border border-white/10 rounded-lg px-2.5 py-1.5 text-[11px] text-white focus:outline-none focus:border-emerald-500/50 transition-all font-medium"
                          />
                          <p className="text-[8px] text-zinc-500 italic">
                            Nombre de la carpeta donde se guardarán las copias.
                          </p>
                        </div>
                      )}
                      

                      {onSyncFromDrive && (
                        <div className="space-y-2">
                          <div className="grid grid-cols-2 gap-2">
                            <button 
                              onClick={() => onSyncFromDrive()}
                              title="Sincronización bidireccional inteligente: combina los partidos y competiciones de Drive con los de tu dispositivo sin borrar nada"
                              className="p-2.5 rounded-xl border border-blue-500/20 bg-blue-500/10 hover:bg-blue-500/20 transition-all flex items-center justify-center gap-2 text-[11px] font-black text-blue-300 group"
                            >
                              <RotateCw className="w-4 h-4 text-blue-400 group-hover:rotate-180 transition-transform duration-500" />
                              <span>Sincronizar (Bidireccional)</span>
                            </button>
                            <button 
                              onClick={onOpenDriveModal}
                              title="Ver y restaurar copias previas de Drive (incluyendo .bak)"
                              className="p-2.5 rounded-xl border border-white/10 bg-black/40 hover:bg-white/5 transition-all flex items-center justify-center gap-2 text-[11px] font-black text-zinc-300 hover:text-white"
                            >
                              <Cloud className="w-4 h-4 text-blue-400" />
                              <span>Gestionar / Historial</span>
                            </button>
                          </div>

                          <p className="text-[9px] text-zinc-400 leading-tight px-1">
                            <strong className="text-blue-400">Sincronizar:</strong> Fusiona todos los partidos y competiciones de Google Drive con los de tu dispositivo sin sobreescribir ni perder nada, y guarda el total combinado en Drive y en tu móvil.
                          </p>

                          <button 
                            onClick={() => onManualSyncToDrive?.()}
                            className="w-full p-2.5 rounded-xl transition-all flex items-center justify-center gap-2 text-[11px] font-black bg-blue-500 hover:bg-blue-400 text-black shadow-lg shadow-blue-500/20 cursor-pointer"
                            title="Guarda una copia exacta de todos los datos locales en Drive ahora mismo"
                          >
                            <Upload className="w-4 h-4" />
                            <span>SUBIR COPIA AHORA</span>
                          </button>

                          {hasPreSyncBackup && onRestorePreSyncBackup && (
                            <button 
                              onClick={() => onRestorePreSyncBackup()}
                              className="w-full p-2 rounded-xl border border-amber-500/30 bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 transition-all flex items-center justify-center gap-2 text-[10px] font-black"
                              title="Restaurar copia local previa a la última sincronización"
                            >
                              <RotateCcw className="w-3.5 h-3.5 text-amber-400" />
                              <span>Restaurar copia previa a última sincronización</span>
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Google Calendar Integration REMOVED */}

                {/* Local Backup (Export / Import JSON) */}
                <div className="space-y-2 pb-3.5 border-b border-white/5">
                  <p className="text-[9px] font-black text-zinc-400 uppercase tracking-widest flex items-center gap-1.5">
                    <Database className="w-3.5 h-3.5 text-emerald-400" />
                    Copia en Dispositivo Local
                  </p>
                  
                  <div className="grid grid-cols-2 gap-2">
                    <button 
                      onClick={() => {
                        if (onOpenSegmentedExport) {
                          onOpenSegmentedExport();
                        } else if (onDownloadBackup) {
                          onDownloadBackup();
                        }
                      }}
                      className="p-2.5 rounded-lg border border-white/5 bg-black/40 hover:bg-white/5 transition-all flex items-center justify-center gap-2 text-[10px] font-bold text-zinc-300 hover:text-white cursor-pointer"
                      title="Exportar datos completos o por categorías y bloques"
                    >
                      <Database className="w-3.5 h-3.5 text-emerald-500" />
                      <span>{t('exportData' as any)}</span>
                    </button>
                    
                    <label className="p-2.5 rounded-lg border border-white/5 bg-black/40 hover:bg-white/5 transition-all flex items-center justify-center gap-2 cursor-pointer text-[10px] font-bold text-zinc-300 hover:text-white">
                      <Upload className="w-3.5 h-3.5 text-blue-500" />
                      <span>{t('importData' as any)}</span>
                      <input 
                        type="file" 
                        accept=".json" 
                        className="hidden" 
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file && onImportBackup) onImportBackup(file);
                          if (e.target) e.target.value = '';
                        }}
                      />
                    </label>
                  </div>

                  {onShareBackup && (
                    <button
                      type="button"
                      onClick={() => onShareBackup()}
                      className="w-full p-2.5 rounded-lg border border-blue-500/25 bg-blue-500/10 hover:bg-blue-500/20 hover:border-blue-500/40 transition-all flex items-center justify-center gap-2 text-[10px] font-bold text-blue-300 hover:text-white cursor-pointer"
                      title="Abrir el menú Compartir del dispositivo para guardar la copia en Google Drive sin autorización OAuth"
                    >
                      <Share2 className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                      <span>Guardar en Drive / Compartir copia (.json)</span>
                    </button>
                  )}

                  <p className="text-[10px] text-zinc-500 leading-relaxed px-0.5">
                    En móvil abre Compartir → «Guardar en Drive» sin autorización ni error 403. Al importar también puedes elegir Google Drive.
                  </p>

                  {/* Loaded file name or pending import */}
                  <div className="text-[10px] text-zinc-400 font-medium px-0.5 pt-1">
                    {importedFileName ? (
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="text-zinc-500 shrink-0">{t('loadedFile' as any)}:</span>
                        <span className="font-mono text-emerald-400 font-bold truncate" title={importedFileName}>{importedFileName}</span>
                      </div>
                    ) : (
                      <span className="text-zinc-500 italic">{t('pendingImport' as any)}</span>
                    )}
                  </div>
                </div>

                {/* FCF Official Connection Check (On-Demand) */}
                <div className="space-y-2.5 pb-3.5 border-b border-white/5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[9px] font-black text-zinc-400 uppercase tracking-widest flex items-center gap-1.5">
                      <Trophy className="w-3.5 h-3.5 text-emerald-400" />
                      Conexión Oficial FCF
                    </p>
                    <button
                      type="button"
                      onClick={handleCheckFcfConnection}
                      disabled={fcfHealthChecking}
                      className="px-3 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 disabled:opacity-50 border border-emerald-500/30 text-emerald-300 text-[10px] font-bold flex items-center gap-1.5 transition-all cursor-pointer"
                    >
                      {fcfHealthChecking ? <Loader2 className="w-3 h-3 animate-spin" /> : <RotateCw className="w-3 h-3" />}
                      <span>{fcfHealthChecking ? 'Comprobando...' : (fcfHealthReport ? 'Volver a comprobar' : 'Comprobar conexión')}</span>
                    </button>
                  </div>
                  <p className="text-[10px] text-zinc-400 leading-snug">
                    Verifica bajo demanda si la web oficial de la FCF responde para descargar clasificaciones, partidos y actas.
                  </p>
                  {fcfHealthReport && (
                    <div className={cn(
                      "p-3 rounded-xl border space-y-2 text-[11px]",
                      fcfHealthReport.ok
                        ? "bg-emerald-500/10 border-emerald-500/25 text-emerald-200"
                        : "bg-amber-500/10 border-amber-500/30 text-amber-200"
                    )}>
                      <div className="flex items-center justify-between gap-2 font-bold">
                        <span className="flex items-center gap-1.5">
                          {fcfHealthReport.ok
                            ? <CheckCircle className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                            : <AlertCircle className="w-3.5 h-3.5 text-amber-400 shrink-0" />}
                          <span>
                            {fcfHealthReport.ok
                              ? 'Conexión con FCF operativa'
                              : (fcfHealthReport.circuit?.state === 'open'
                                  ? 'FCF ocupada temporalmente (pausa automática activa)'
                                  : (fcfHealthReport.error || 'Algunos servicios FCF responden con lentitud'))}
                          </span>
                        </span>
                        {typeof fcfHealthReport.cache?.cachedActasCount === 'number' && (
                          <span className="text-[10px] font-normal text-zinc-300">
                            {fcfHealthReport.cache.cachedActasCount} actas en caché
                          </span>
                        )}
                      </div>
                      {Array.isArray(fcfHealthReport.checks) && fcfHealthReport.checks.length > 0 && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-1 border-t border-white/10">
                          {fcfHealthReport.checks.map((c) => {
                            const label = c.name.startsWith('acta_ssr')
                              ? 'Descarga de Actas'
                              : c.name === 'classificacio'
                                ? 'Clasificación'
                                : c.name === 'partidos'
                                  ? 'Partidos y Calendario'
                                  : c.name === 'goleadores'
                                    ? 'Goleadores'
                                    : c.name === 'equipos'
                                      ? 'Equipos'
                                      : c.name === 'equipacions'
                                        ? 'Equipaciones'
                                        : c.name;
                            return (
                              <div key={c.name} className="flex items-center justify-between gap-2 px-2 py-1 rounded-lg bg-black/25 text-[10px]">
                                <span className="text-zinc-200 truncate">{label}</span>
                                <span className={cn("font-bold shrink-0", c.ok ? "text-emerald-400" : "text-amber-300")}>
                                  {c.ok ? 'Disponible' : 'Ocupado'}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Maintenance / Danger Zone */}
                <div className="space-y-2 pt-1">
                  <p className="text-[9px] font-black text-red-400/80 uppercase tracking-widest">
                    Mantenimiento y Reinicio
                  </p>
                  <button 
                    onClick={() => resetPlayerStats()} 
                    className="w-full p-2.5 rounded-lg border border-red-500/20 bg-red-500/5 text-red-400 text-[10px] font-bold flex items-center justify-center gap-2 hover:bg-red-500/10 hover:border-red-500/30 transition-all"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    {t('resetStats')}
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        )}

        {activeTab === 'app' && (
          <motion.div
            key="tab-app"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.15 }}
            className="space-y-3"
          >
            {/* Club Profile & Club App Image Card */}
            <div className="bg-gradient-to-r from-zinc-900/90 via-zinc-900 to-zinc-950 border-y sm:border border-emerald-500/25 sm:rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-lg">
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0 p-1 shadow-inner">
                  {clubProfile?.appIconUrl || clubProfile?.logoUrl || customAppIcon ? (
                    <img 
                      src={clubProfile?.appIconUrl || clubProfile?.logoUrl || customAppIcon || ''} 
                      alt="Logo Club" 
                      className="w-full h-full object-contain rounded-xl"
                    />
                  ) : (
                    <Building2 className="w-6 h-6" />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h2 className="text-xs sm:text-sm font-black uppercase tracking-wider text-white truncate">
                      {clubProfile?.name || 'Mi Club'}
                    </h2>
                    {clubProfile?.fcfClubCode && (
                      <span className="px-2 py-0.5 rounded-full text-[9px] font-black bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 font-mono">
                        FCF {clubProfile.fcfClubCode}
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-zinc-400 truncate mt-0.5">
                    {clubProfile?.venue || clubProfile?.city 
                      ? `${clubProfile.venue || ''}${clubProfile.venue && clubProfile.city ? ' • ' : ''}${clubProfile.city || ''}`
                      : 'Define los datos oficiales de tu club, sede, escudo e imagen de la app'}
                  </p>
                </div>
              </div>

              {onOpenClubProfileModal && (
                <button
                  type="button"
                  onClick={onOpenClubProfileModal}
                  className="w-full sm:w-auto px-4 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-black font-black rounded-xl text-xs transition-all shrink-0 flex items-center justify-center gap-1.5 shadow-md shadow-emerald-500/20 active:scale-95 cursor-pointer"
                >
                  <Building2 className="w-4 h-4" />
                  <span>Datos del Club</span>
                </button>
              )}
            </div>

            {/* Theme Mode Selector (Claro / Oscuro) in General Settings */}
            <div className="bg-zinc-900/50 border-y sm:border border-white/5 sm:rounded-xl p-4 sm:p-5 space-y-3.5">
              <div className="flex items-center justify-between">
                <h2 className="text-[10px] font-black uppercase tracking-widest text-emerald-500 flex items-center gap-2">
                  <Palette className="w-3.5 h-3.5" />
                  Modo de Color y Tema
                </h2>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-300 border border-zinc-700">
                  {themeMode === 'light' ? 'Modo Claro ☀️' : 'Modo Oscuro 🌙'}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {/* Modo Oscuro */}
                <button
                  type="button"
                  onClick={() => setThemeMode?.('dark')}
                  className={cn(
                    "p-3.5 rounded-xl border text-left transition-all flex items-start gap-3 cursor-pointer relative overflow-hidden active:scale-[0.99]",
                    themeMode === 'dark'
                      ? "bg-zinc-900 border-emerald-500 ring-2 ring-emerald-500/20 shadow-md"
                      : "bg-black/40 border-white/5 hover:border-white/10 opacity-70 hover:opacity-100"
                  )}
                >
                  <div className="w-9 h-9 rounded-lg bg-zinc-950 border border-zinc-800 flex items-center justify-center text-amber-300 shadow shrink-0">
                    <Moon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-black text-white">Modo Oscuro</span>
                      {themeMode === 'dark' && <CheckCircle className="w-4 h-4 text-emerald-400" />}
                    </div>
                    <p className="text-[10px] text-zinc-400 mt-0.5 leading-snug">
                      Fondo negro y alto contraste para pabellones y uso nocturno.
                    </p>
                  </div>
                </button>

                {/* Modo Claro */}
                <button
                  type="button"
                  onClick={() => setThemeMode?.('light')}
                  className={cn(
                    "p-3.5 rounded-xl border text-left transition-all flex items-start gap-3 cursor-pointer relative overflow-hidden active:scale-[0.99]",
                    themeMode === 'light'
                      ? "bg-zinc-800/90 border-emerald-500 ring-2 ring-emerald-500/20 shadow-md"
                      : "bg-black/40 border-white/5 hover:border-white/10 opacity-70 hover:opacity-100"
                  )}
                >
                  <div className="w-9 h-9 rounded-lg bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400 shadow shrink-0">
                    <Sun className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-black text-white">Modo Claro</span>
                      {themeMode === 'light' && <CheckCircle className="w-4 h-4 text-emerald-400" />}
                    </div>
                    <p className="text-[10px] text-zinc-400 mt-0.5 leading-snug">
                      Fondo blanco y tonos suaves para máxima claridad a plena luz.
                    </p>
                  </div>
                </button>
              </div>
            </div>

            {/* PWA Direct Shortcut / App Installation */}
            <PWAInstallButton 
              t={t} 
              variant="card" 
              appIconId={appIconId}
              customAppIcon={customAppIcon || clubProfile?.appIconUrl || clubProfile?.logoUrl}
              teams={teams}
              onSelectAppIcon={setAppIconId}
              onUploadCustomAppIcon={setCustomAppIcon}
            />

            {/* Super-User Mode (Constructor UI) Toggle Card */}
            <div className="bg-zinc-900/50 border-y sm:border border-amber-500/30 sm:rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 sm:gap-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-400 flex items-center justify-center shrink-0">
                  <Sparkles className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-xs font-black uppercase tracking-wider text-amber-400">
                    Modo Super-Usuario (Constructor UI)
                  </h2>
                  <p className="text-[10px] text-zinc-400 font-medium">
                    Activa el editor visual para modificar, editar textos o eliminar elementos de la app (protegido por clave)
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleSuToggleClick}
                className={cn(
                  "w-12 h-6 rounded-full transition-all relative shrink-0 cursor-pointer",
                  suEnabled ? "bg-amber-500" : "bg-zinc-700"
                )}
              >
                <div className={cn(
                  "absolute top-1 w-4 h-4 bg-white rounded-full transition-all",
                  suEnabled ? "left-7" : "left-1"
                )} />
              </button>
            </div>

            {/* Official Animated Brand & Saved Sample Card */}
            <div className="bg-gradient-to-b from-zinc-900/80 to-zinc-900/40 border-y sm:border border-emerald-500/20 sm:rounded-xl p-4 sm:p-5 flex flex-col items-center justify-center text-center gap-2 relative overflow-hidden">
              <div className="absolute top-0 right-0 w-28 h-28 bg-emerald-500/5 rounded-full blur-xl pointer-events-none" />
              <div className="flex items-center gap-2 mb-1">
                <Sparkles className="w-4 h-4 text-emerald-400" />
                <span className="text-[11px] font-black uppercase tracking-wider text-emerald-400">
                  Animación Oficial de Marca & Muestra Guardada
                </span>
              </div>
              <AnimatedFutSalAppLogo 
                size="md" 
                showTagline={true} 
                interactive={true} 
                showSampleToggle={true} 
              />
            </div>

            {/* App & System Info Card */}
            <div className="bg-zinc-900/50 border-y sm:border border-white/5 sm:rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 sm:gap-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-purple-500/10 border border-purple-500/20 text-purple-400 flex items-center justify-center shrink-0">
                  <Sparkles className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-xs font-black uppercase tracking-wider text-white">
                    {t('aboutApp') || 'Acerca de FutSalApp'}
                  </h2>
                  <p className="text-[10px] text-zinc-400 font-medium">
                    Consulta la versión, notas de la versión y soporte de la aplicación
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowAboutModal(true)}
                className="w-full sm:w-auto px-4 py-2 bg-purple-500/20 hover:bg-purple-500/30 border border-purple-500/30 text-purple-300 hover:text-white rounded-xl text-xs font-bold transition-all shrink-0 flex items-center justify-center gap-1.5 shadow-sm"
              >
                <Info className="w-4 h-4" />
                <span>Ver Información</span>
              </button>
            </div>
          </motion.div>
        )}

        {activeTab === 'gps' && (() => {
          const teamsWithGPSInfo = teams.map(getTeamGPSInfo);
          const totalTeamsCount = teams.length;
          const myTeamsCount = teams.filter(t => !t.isRival).length;
          const rivalTeamsCount = teams.filter(t => t.isRival).length;
          const withCoordsCount = teamsWithGPSInfo.filter(t => t.hasCoordinates).length;
          const withoutCoordsCount = teamsWithGPSInfo.filter(t => !t.hasCoordinates).length;

          const filteredTeamLocations = teamsWithGPSInfo.filter((info) => {
            if (gpsFilterType === 'mine' && info.team.isRival) return false;
            if (gpsFilterType === 'rivals' && !info.team.isRival) return false;
            if (gpsFilterType === 'with_coords' && !info.hasCoordinates) return false;
            if (gpsFilterType === 'without_coords' && info.hasCoordinates) return false;

            if (!gpsTeamQuery.trim()) return true;
            const q = gpsTeamQuery.toLowerCase().trim();
            return (
              info.team.name.toLowerCase().includes(q) ||
              info.clubName.toLowerCase().includes(q) ||
              info.city.toLowerCase().includes(q) ||
              info.venue.toLowerCase().includes(q) ||
              info.streetAddress.toLowerCase().includes(q) ||
              (info.team.category && info.team.category.toLowerCase().includes(q))
            );
          });

          // Sort alphabetically by team name before grouping
          filteredTeamLocations.sort((a, b) => a.team.name.localeCompare(b.team.name));

          // Group by location info to unify same information in one card
          const groupedLocations: {
            locationKey: string;
            venue: string;
            city: string;
            streetAddress: string;
            postalCode?: string;
            province?: string;
            googleMapsUrl?: string;
            clubName: string;
            latitude?: number;
            longitude?: number;
            teams: Team[];
            hasCoordinates: boolean;
            isSimActiveNow: boolean;
          }[] = [];

          filteredTeamLocations.forEach(info => {
            // Use coordinates as primary key if available, otherwise venue+city
            const key = info.hasCoordinates 
              ? `${info.latitude?.toFixed(5)}-${info.longitude?.toFixed(5)}`
              : `${info.venue.trim().toLowerCase()}-${info.city.trim().toLowerCase()}`;
            
            const existing = groupedLocations.find(g => g.locationKey === key);
            if (existing) {
              existing.teams.push(info.team);
              // If any team in the group is being simulated, the whole card shows active state
              if (info.isSimActiveNow) existing.isSimActiveNow = true;
              if (!existing.postalCode && info.postalCode) existing.postalCode = info.postalCode;
              if (!existing.province && info.province) existing.province = info.province;
              if (!existing.googleMapsUrl && info.googleMapsUrl) existing.googleMapsUrl = info.googleMapsUrl;
            } else {
              groupedLocations.push({
                locationKey: key,
                venue: info.venue,
                city: info.city,
                streetAddress: info.streetAddress,
                postalCode: info.postalCode,
                province: info.province,
                googleMapsUrl: info.googleMapsUrl,
                clubName: info.clubName,
                latitude: info.latitude,
                longitude: info.longitude,
                teams: [info.team],
                hasCoordinates: info.hasCoordinates,
                isSimActiveNow: info.isSimActiveNow
              });
            }
          });

          // Sort groups alphabetically by the name of their first team
          groupedLocations.sort((a, b) => a.teams[0].name.localeCompare(b.teams[0].name));

          return (
            <motion.div
              key="tab-gps"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.15 }}
              className="space-y-3"
            >
            {/* GPS Simulation Master Card */}
              <div className="bg-gradient-to-br from-blue-950/50 via-zinc-900/90 to-zinc-900 border-y sm:border border-blue-500/25 sm:rounded-2xl p-4 sm:p-6 shadow-xl space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-start gap-3.5">
                    <div className="w-11 h-11 rounded-2xl bg-blue-500/20 border border-blue-500/30 text-blue-400 flex items-center justify-center shrink-0 mt-0.5 shadow-inner">
                      <Navigation className="w-5 h-5" />
                    </div>
                    <div>
                      <h2 className="text-base font-black text-white tracking-wide flex items-center gap-2">
                        <span>Simulador de Ubicación GPS</span>
                        {simEnabled ? (
                          <span className="text-[10px] uppercase font-black bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 px-2 py-0.5 rounded-full">
                            Activo
                          </span>
                        ) : (
                          <span className="text-[10px] uppercase font-black bg-zinc-800 border border-white/10 text-zinc-400 px-2 py-0.5 rounded-full">
                            Inactivo
                          </span>
                        )}
                      </h2>
                      <p className="text-xs text-zinc-400 mt-0.5 leading-relaxed max-w-2xl">
                        Simula la posición de tu dispositivo en los pabellones y sedes de los equipos de tu aplicación para probar desplazamientos, geolocalización y datos de partidos.
                      </p>
                    </div>
                  </div>

                  {/* Master Toggle */}
                  <button
                    type="button"
                    onClick={() => saveSimulationConfig(!simEnabled, simLat, simLng, simName)}
                    className={cn(
                      "px-4 py-2.5 rounded-xl text-xs font-black tracking-wide uppercase transition-all shadow-lg shrink-0 flex items-center justify-center gap-2.5 cursor-pointer",
                      simEnabled
                        ? "bg-emerald-500 text-black shadow-emerald-500/25 hover:bg-emerald-400"
                        : "bg-zinc-800 text-zinc-300 hover:text-white border border-white/10 hover:bg-zinc-700"
                    )}
                  >
                    <span className={cn("w-2.5 h-2.5 rounded-full", simEnabled ? "bg-black animate-pulse" : "bg-zinc-500")} />
                    <span>{simEnabled ? "Simulación Activa" : "Activar Simulación"}</span>
                  </button>
                </div>

                {/* Status Bar */}
                <div className={cn(
                  "p-3.5 rounded-xl border text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors",
                  simEnabled
                    ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-200"
                    : "bg-black/40 border-white/10 text-zinc-400"
                )}>
                  <div className="flex items-center gap-2.5 min-w-0">
                    <MapPin className={cn("w-4 h-4 shrink-0", simEnabled ? "text-emerald-400" : "text-zinc-500")} />
                    <div className="min-w-0 truncate">
                      <span className="font-bold text-white mr-1.5">
                        {simEnabled ? "Ubicación Simulada:" : "Ubicación GPS Actual:"}
                      </span>
                      <span className={cn("font-medium truncate", simEnabled ? "text-emerald-300 font-bold" : "text-zinc-400")}>
                        {simEnabled ? simName : "GPS real del dispositivo"}
                      </span>
                      {simEnabled && (
                        <span className="ml-2 font-mono text-[11px] text-emerald-400/80 bg-emerald-950/60 px-2 py-0.5 rounded-md border border-emerald-500/30">
                          {simLat.toFixed(4)}, {simLng.toFixed(4)}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {simEnabled && (
                      <>
                        <a
                          href={`https://www.google.com/maps/search/?api=1&query=${simLat},${simLng}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-2.5 py-1 bg-white/10 hover:bg-white/20 text-white rounded-lg text-[11px] font-bold flex items-center gap-1 transition-colors"
                        >
                          <span>Ver en Maps</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                        <button
                          type="button"
                          onClick={() => saveSimulationConfig(false, simLat, simLng, simName)}
                          className="px-2.5 py-1 bg-red-500/20 hover:bg-red-500/30 border border-red-500/30 text-red-300 rounded-lg text-[11px] font-bold transition-colors cursor-pointer"
                        >
                          Desactivar
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {saveSuccessMessage && (
                  <div className="bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 p-3 rounded-xl text-xs font-bold flex items-center gap-2 animate-fadeIn">
                    <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>{saveSuccessMessage}</span>
                  </div>
                )}
              </div>

              {/* TEAMS LOCATIONS LIST (REQUESTED BY USER) */}
              <div className="bg-zinc-900/90 border-y sm:border border-white/10 sm:rounded-2xl p-4 sm:p-6 shadow-xl space-y-4">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm sm:text-base font-black text-white flex items-center gap-2">
                      <Building2 className="w-4 h-4 text-blue-400" />
                      <span>Pabellones y Sedes de los Equipos de la App</span>
                      <span className="text-xs font-bold bg-blue-500/20 text-blue-300 px-2 py-0.5 rounded-full border border-blue-500/30">
                        {filteredTeamLocations.length} / {totalTeamsCount}
                      </span>
                    </h3>
                    <p className="text-xs text-zinc-400 mt-0.5">
                      Haz clic en <strong>"Simular en este Pabellón"</strong> en cualquiera de tus equipos para fijar esa coordenada en la app.
                    </p>
                  </div>

                  {/* Search Input */}
                  <div className="relative w-full md:w-72">
                    <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={gpsTeamQuery}
                      onChange={(e) => setGpsTeamQuery(e.target.value)}
                      placeholder="Buscar equipo, club, ciudad o pabellón..."
                      className="w-full bg-black/60 border border-white/10 rounded-xl pl-9 pr-8 py-2 text-xs text-white placeholder-zinc-500 focus:border-blue-500 outline-none transition-colors"
                    />
                    {gpsTeamQuery && (
                      <button
                        type="button"
                        onClick={() => setGpsTeamQuery('')}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Filter Pills */}
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
                  <button
                    type="button"
                    onClick={() => setGpsFilterType('all')}
                    className={cn(
                      "px-3 py-1.5 rounded-xl font-bold transition-all whitespace-nowrap cursor-pointer",
                      gpsFilterType === 'all'
                        ? "bg-blue-600 text-white shadow-md shadow-blue-500/20"
                        : "bg-black/40 text-zinc-400 hover:text-white border border-white/5"
                    )}
                  >
                    Todos ({totalTeamsCount})
                  </button>
                  <button
                    type="button"
                    onClick={() => setGpsFilterType('mine')}
                    className={cn(
                      "px-3 py-1.5 rounded-xl font-bold transition-all whitespace-nowrap cursor-pointer",
                      gpsFilterType === 'mine'
                        ? "bg-emerald-600 text-white shadow-md shadow-emerald-500/20"
                        : "bg-black/40 text-zinc-400 hover:text-white border border-white/5"
                    )}
                  >
                    Mis Equipos ({myTeamsCount})
                  </button>
                  <button
                    type="button"
                    onClick={() => setGpsFilterType('rivals')}
                    className={cn(
                      "px-3 py-1.5 rounded-xl font-bold transition-all whitespace-nowrap cursor-pointer",
                      gpsFilterType === 'rivals'
                        ? "bg-amber-600 text-white shadow-md shadow-amber-500/20"
                        : "bg-black/40 text-zinc-400 hover:text-white border border-white/5"
                    )}
                  >
                    Rivales ({rivalTeamsCount})
                  </button>
                  <button
                    type="button"
                    onClick={() => setGpsFilterType('with_coords')}
                    className={cn(
                      "px-3 py-1.5 rounded-xl font-bold transition-all whitespace-nowrap cursor-pointer",
                      gpsFilterType === 'with_coords'
                        ? "bg-purple-600 text-white shadow-md shadow-purple-500/20"
                        : "bg-black/40 text-zinc-400 hover:text-white border border-white/5"
                    )}
                  >
                    Con GPS ({withCoordsCount})
                  </button>
                  <button
                    type="button"
                    onClick={() => setGpsFilterType('without_coords')}
                    className={cn(
                      "px-3 py-1.5 rounded-xl font-bold transition-all whitespace-nowrap cursor-pointer",
                      gpsFilterType === 'without_coords'
                        ? "bg-rose-600 text-white shadow-md shadow-rose-500/20"
                        : "bg-black/40 text-zinc-400 hover:text-white border border-white/5"
                    )}
                  >
                    Sin GPS ({withoutCoordsCount})
                  </button>
                </div>

                {/* Teams Grid */}
                {totalTeamsCount === 0 ? (
                  <div className="bg-black/40 border border-white/10 rounded-2xl p-8 text-center space-y-3">
                    <Building2 className="w-10 h-10 text-zinc-500 mx-auto" />
                    <h4 className="text-sm font-bold text-white">Aún no hay equipos registrados en la aplicación</h4>
                    <p className="text-xs text-zinc-400 max-w-md mx-auto">
                      Crea tus equipos o impórtalos desde la sección de Equipos o el buscador de la FCF para simular sus sedes y ubicaciones.
                    </p>
                  </div>
                ) : groupedLocations.length === 0 ? (
                  <div className="bg-black/40 border border-white/10 rounded-2xl p-6 text-center space-y-2">
                    <p className="text-xs text-zinc-400">No se encontraron equipos que coincidan con la búsqueda o filtro.</p>
                    <button
                      type="button"
                      onClick={() => { setGpsTeamQuery(''); setGpsFilterType('all'); }}
                      className="text-xs font-bold text-blue-400 hover:underline cursor-pointer"
                    >
                      Limpiar filtros
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                    {groupedLocations.map((info) => {
                      const isSimActive = info.isSimActiveNow;

                      return (
                        <div
                          key={info.locationKey}
                          className={cn(
                            "rounded-2xl border p-4 transition-all flex flex-col justify-between gap-3 shadow-md relative overflow-hidden",
                            isSimActive
                              ? "bg-gradient-to-br from-emerald-950/60 via-zinc-900 to-zinc-900 border-emerald-500/50 ring-2 ring-emerald-500/20"
                              : "bg-black/40 border-white/10 hover:border-white/20 hover:bg-black/50"
                          )}
                        >
                          {/* Card Top: Unified Teams by Crest & Name */}
                          <div className="space-y-3">
                            <div className="space-y-2">
                              {(() => {
                                // Unify teams sharing the exact same crest and base name
                                const map = new Map<string, {
                                  clubName: string;
                                  logoUrl?: string;
                                  primaryColor?: string;
                                  secondaryColor?: string;
                                  isRival: boolean;
                                  sampleTeam: Team;
                                  categories: Array<{
                                    id: string;
                                    category: string;
                                    letter?: string;
                                  }>;
                                }>();

                                info.teams.forEach((team) => {
                                  const rawName = (team.name || '').trim();
                                  const cleanBase = rawName
                                    .replace(/\s+(s[eè]nior|juvenil|cadet(e)?|infantil|alev[ií]n?|benjam[ií]n?|prebenjam[ií]n?|escoleta|femen[ií]n?o?|mascul[ií]n?o?|preferent|territorial|divisi[oó]\s+d['’]honor|[123]ª\s+catalana|[123]ª\s+rfef)(\s+[a-z0-9])?$/i, '')
                                    .replace(/\s+([A-E0-9])$/i, '')
                                    .trim() || rawName;

                                  const key = `${team.logoUrl || '__NOLOGO__'}:::${cleanBase.toLowerCase()}:::${team.isRival ? 'R' : 'L'}`;

                                  if (!map.has(key)) {
                                    map.set(key, {
                                      clubName: cleanBase,
                                      logoUrl: team.logoUrl,
                                      primaryColor: team.primaryColor,
                                      secondaryColor: team.secondaryColor,
                                      isRival: Boolean(team.isRival),
                                      sampleTeam: team,
                                      categories: [{
                                        id: team.id,
                                        category: team.category || 'Senior',
                                        letter: team.letter
                                      }]
                                    });
                                  } else {
                                    const entry = map.get(key)!;
                                    const cat = team.category || 'Senior';
                                    if (!entry.categories.some(c => c.category === cat && c.letter === team.letter)) {
                                      entry.categories.push({
                                        id: team.id,
                                        category: cat,
                                        letter: team.letter
                                      });
                                    }
                                  }
                                });

                                const unifiedClubTeams = Array.from(map.values());

                                return unifiedClubTeams.map((entry, uIdx) => (
                                  <div
                                    key={uIdx}
                                    className="p-2.5 rounded-xl bg-black/30 border border-white/5 flex items-start justify-between gap-2.5"
                                  >
                                    <div className="flex items-start gap-2.5 min-w-0 flex-1">
                                      {entry.logoUrl ? (
                                        <img
                                          src={entry.logoUrl}
                                          alt={entry.clubName}
                                          className="w-9 h-9 rounded-xl object-contain bg-white/5 border border-white/10 p-0.5 shrink-0 mt-0.5"
                                          referrerPolicy="no-referrer"
                                        />
                                      ) : (
                                        <div
                                          className="w-9 h-9 rounded-xl flex items-center justify-center font-black text-[11px] text-white shrink-0 border border-white/20 shadow-inner mt-0.5"
                                          style={{
                                            backgroundColor: entry.primaryColor || '#2563eb',
                                            color: entry.secondaryColor || '#ffffff',
                                          }}
                                        >
                                          {entry.clubName.slice(0, 2).toUpperCase()}
                                        </div>
                                      )}
                                      <div className="min-w-0 flex-1">
                                        <div className="flex items-center gap-1.5 flex-wrap">
                                          <h4 className="text-xs font-black text-white truncate leading-tight">
                                            {entry.clubName}
                                          </h4>
                                          <span className={cn(
                                            "text-[8px] font-black uppercase px-1.5 py-0.2 rounded border shrink-0",
                                            entry.isRival
                                              ? "bg-amber-500/20 text-amber-300 border border-amber-500/30"
                                              : "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                                          )}>
                                            {entry.isRival ? 'Rival' : 'Local'}
                                          </span>
                                        </div>

                                        {/* Categorías unificadas al lado del escudo y nombre */}
                                        <div className="flex items-center gap-1.5 flex-wrap mt-1.5">
                                          <span className="text-[10px] text-zinc-400 font-bold">Categorías:</span>
                                          {entry.categories.map((c) => {
                                            const catNorm = (c.category || '').toLowerCase();
                                            let badgeColor = "bg-zinc-800 text-zinc-300 border-white/10";
                                            if (catNorm.includes('senior')) badgeColor = "bg-blue-500/20 text-blue-300 border-blue-500/30";
                                            else if (catNorm.includes('juvenil')) badgeColor = "bg-purple-500/20 text-purple-300 border-purple-500/30";
                                            else if (catNorm.includes('cadete') || catNorm.includes('cadet')) badgeColor = "bg-indigo-500/20 text-indigo-300 border-indigo-500/30";
                                            else if (catNorm.includes('infantil')) badgeColor = "bg-cyan-500/20 text-cyan-300 border-cyan-500/30";
                                            else if (catNorm.includes('alevin') || catNorm.includes('alevín')) badgeColor = "bg-emerald-500/20 text-emerald-300 border-emerald-500/30";
                                            else if (catNorm.includes('benjamin') || catNorm.includes('benjamín')) badgeColor = "bg-amber-500/20 text-amber-300 border-amber-500/30";
                                            else if (catNorm.includes('prebenjamin') || catNorm.includes('prebenjamín')) badgeColor = "bg-orange-500/20 text-orange-300 border-orange-500/30";
                                            else if (catNorm.includes('femen')) badgeColor = "bg-rose-500/20 text-rose-300 border-rose-500/30";

                                            return (
                                              <span
                                                key={c.id}
                                                className={cn(
                                                  "text-[9px] font-black px-1.5 py-0.5 rounded-md border flex items-center gap-1 shadow-sm",
                                                  badgeColor
                                                )}
                                              >
                                                <span>{c.category}</span>
                                                {c.letter && <span className="opacity-80 font-mono">({c.letter})</span>}
                                              </span>
                                            );
                                          })}
                                        </div>
                                      </div>
                                    </div>

                                    <button
                                      type="button"
                                      onClick={() => handleOpenEditLocation(entry.sampleTeam)}
                                      title="Editar datos de ubicación de esta ficha"
                                      className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-zinc-400 hover:text-white border border-white/5 transition-colors shrink-0 cursor-pointer"
                                    >
                                      <Edit3 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                ));
                              })()}
                            </div>

                            {/* Group Location Info - All Google Maps data */}
                            <div className="bg-white/5 rounded-xl p-2.5 space-y-1.5 border border-white/5 text-[11px]">
                              <div className="flex items-center gap-2">
                                <Shield className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                                <div className="truncate">
                                  <span className="text-zinc-400 font-bold mr-1">Club:</span>
                                  <span className="font-bold text-blue-300 truncate">
                                    {info.clubName || info.teams[0].name}
                                  </span>
                                </div>
                              </div>

                              <div className="flex items-center gap-2">
                                <Building2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                                <div className="truncate">
                                  <span className="text-zinc-400 font-bold mr-1">Pabellón:</span>
                                  <span className={cn("truncate font-medium", info.venue ? "text-white font-bold" : "text-zinc-500 italic")}>
                                    {info.venue || 'No especificado'}
                                  </span>
                                </div>
                              </div>

                              <div className="flex items-center gap-2">
                                <MapPin className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                                <div className="truncate">
                                  <span className="text-zinc-400 font-bold mr-1">Dirección:</span>
                                  <span className={cn("truncate font-medium", info.streetAddress ? "text-zinc-200" : "text-zinc-500 italic")}>
                                    {info.streetAddress || 'No especificada'}
                                  </span>
                                </div>
                              </div>

                              {/* Código Postal */}
                              <div className="flex items-center gap-2">
                                <Hash className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                                <div className="truncate">
                                  <span className="text-zinc-400 font-bold mr-1">Código Postal:</span>
                                  <span className={cn("truncate font-mono", info.postalCode ? "text-cyan-300 font-bold" : "text-zinc-500 italic")}>
                                    {info.postalCode || 'No especificado'}
                                  </span>
                                </div>
                              </div>

                              {/* Ciudad / Municipio */}
                              <div className="flex items-center gap-2">
                                <Globe className="w-3.5 h-3.5 text-purple-400 shrink-0" />
                                <div className="truncate">
                                  <span className="text-zinc-400 font-bold mr-1">Ciudad:</span>
                                  <span className={cn("truncate font-bold", info.city ? "text-purple-300" : "text-zinc-500 italic")}>
                                    {info.city || 'No especificada'}
                                  </span>
                                </div>
                              </div>

                              {/* Provincia */}
                              <div className="flex items-center gap-2">
                                <Navigation className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                                <div className="truncate">
                                  <span className="text-zinc-400 font-bold mr-1">Provincia:</span>
                                  <span className={cn("truncate font-medium", info.province ? "text-amber-300 font-bold" : "text-zinc-500 italic")}>
                                    {info.province || 'No especificada'}
                                  </span>
                                </div>
                              </div>
                            </div>

                            {/* Coordenadas GPS y Enlace Google Maps */}
                            <div className="flex items-center justify-between text-[11px] px-1 gap-2 flex-wrap">
                              <div className="flex items-center gap-1.5">
                                <span className="text-zinc-500 font-bold">GPS:</span>
                                {info.hasCoordinates ? (
                                  <span className="font-mono text-zinc-300 bg-black/40 px-2 py-0.5 rounded border border-white/5">
                                    {info.latitude!.toFixed(4)}, {info.longitude!.toFixed(4)}
                                  </span>
                                ) : (
                                  <span className="text-amber-400 text-[10px] font-bold flex items-center gap-1">
                                    <AlertCircle className="w-3 h-3" />
                                    Sin GPS
                                  </span>
                                )}
                              </div>

                              {(info.googleMapsUrl || info.hasCoordinates) && (
                                <a
                                  href={info.googleMapsUrl || `https://www.google.com/maps?q=${info.latitude},${info.longitude}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-emerald-400 hover:text-emerald-300 text-[10px] font-bold flex items-center gap-1 bg-emerald-500/10 hover:bg-emerald-500/20 px-2 py-0.5 rounded border border-emerald-500/30 transition-colors"
                                  title="Ver ubicación en Google Maps"
                                >
                                  <span>Google Maps</span>
                                  <ExternalLink className="w-2.5 h-2.5" />
                                </a>
                              )}
                            </div>
                          </div>

                          {/* Card Action Button */}
                          <div className="pt-1">
                            <button
                              type="button"
                              onClick={() => {
                                if (isSimActive) {
                                  saveSimulationConfig(false, info.latitude || 0, info.longitude || 0, info.venue || info.teams[0].name);
                                } else {
                                  saveSimulationConfig(true, info.latitude || 0, info.longitude || 0, info.venue || info.teams[0].name);
                                }
                              }}
                              disabled={!info.hasCoordinates}
                              className={cn(
                                "w-full py-2.5 rounded-xl text-[11px] font-black uppercase transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer",
                                !info.hasCoordinates
                                  ? "bg-zinc-800 text-zinc-500 cursor-not-allowed grayscale"
                                  : isSimActive
                                    ? "bg-red-500/20 hover:bg-red-500/30 text-red-300 border border-red-500/30"
                                    : "bg-emerald-500 text-black hover:bg-emerald-400"
                              )}
                            >
                              {isSimActive ? (
                                <>
                                  <X className="w-3.5 h-3.5" />
                                  <span>Desactivar Simulación</span>
                                </>
                              ) : (
                                <>
                                  <Navigation className="w-3.5 h-3.5" />
                                  <span>Simular en este Pabellón</span>
                                </>
                              )}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* FEDERATION / COMPETITION WEB SOURCE URL */}
              <div className="bg-zinc-900/50 border-y sm:border border-white/10 sm:rounded-2xl p-4 sm:p-5 shadow-xl space-y-4">
                <label className="text-xs font-bold text-zinc-400 uppercase tracking-wider flex items-center justify-between">
                  <span className="flex items-center gap-1.5">
                    <Globe className="w-3.5 h-3.5 text-blue-400" />
                    URL de la Federación / Competición (Fuente Web)
                  </span>
                  <a
                    href={federationUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-blue-400 hover:text-blue-300 text-[11px] font-bold flex items-center gap-1"
                  >
                    <span>Visitar Web Oficial</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </label>
                <div className="flex gap-2">
                  <input
                    type="url"
                    value={federationUrl}
                    onChange={(e) => setFederationUrlState(e.target.value)}
                    placeholder="https://www.fcf.cat/ca/futbol-sala"
                    className="w-full bg-black/50 border border-white/10 rounded-xl p-2.5 text-white font-mono text-xs focus:border-blue-500 outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => handleSaveFederationUrl(federationUrl)}
                    className="px-4 py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-black transition-colors shadow-lg shrink-0 cursor-pointer"
                  >
                    💾 Guardar
                  </button>
                </div>
                <p className="text-[11px] text-zinc-500 leading-relaxed">
                  Página web oficial de tu federación o competición local (ej. FCF) para verificación y cruzado de datos.
                </p>
              </div>
            </motion.div>
          );
        })()}
      </AnimatePresence>
    </motion.div>
  </main>

      {/* About & Version Info Modal */}
      <AboutModal isOpen={showAboutModal} onClose={() => setShowAboutModal(false)} />

      {/* Event Icons Customization Modal */}
      <EventIconsModal 
        isOpen={isEventIconsModalOpen}
        onClose={() => setIsEventIconsModalOpen(false)}
        eventIconSettings={eventIconSettings}
        setEventIconSettings={setEventIconSettings}
      />

      {/* Live Match Avatar Customization Modal */}
      <AvatarSettingsModal 
        isOpen={isAvatarModalOpen}
        onClose={() => setIsAvatarModalOpen(false)}
        avatarSettings={avatarSettings || DEFAULT_LIVE_AVATAR_SETTINGS}
        setAvatarSettings={setAvatarSettings || (() => {})}
        pitchColor={pitchColor}
      />

      {/* Edit Team Location Modal */}
      <AnimatePresence>
        {editingLocationTeam && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fadeIn">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              className={cn(
                "bg-zinc-900 border border-white/10 shadow-2xl flex flex-col transition-all duration-300",
                isLocationModalFullscreen
                  ? "fixed inset-0 w-full h-full max-w-none max-h-none rounded-none z-50"
                  : "rounded-2xl max-w-lg w-full max-h-[90vh]"
              )}
            >
              {/* Modal Header */}
              <div className="p-4 sm:p-5 border-b border-white/10 flex items-center justify-between bg-zinc-950/60">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-blue-500/20 text-blue-400 border border-blue-500/30 flex items-center justify-center font-bold">
                    <MapPin className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm sm:text-base font-black text-white">
                      Editar Ubicación y Sede del Equipo
                    </h3>
                    <p className="text-xs text-zinc-400 font-bold truncate max-w-[200px] sm:max-w-xs">
                      {editingLocationTeam.name}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setIsLocationModalFullscreen(!isLocationModalFullscreen)}
                    title={isLocationModalFullscreen ? "Salir de Pantalla Completa" : "Pantalla Completa"}
                    className="text-zinc-400 hover:text-white p-1.5 rounded-lg hover:bg-white/10 transition-all cursor-pointer flex items-center justify-center border border-white/5"
                  >
                    {isLocationModalFullscreen ? <Minimize className="w-4 h-4" /> : <Maximize className="w-4 h-4" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingLocationTeam(null);
                      setIsLocationModalFullscreen(false);
                    }}
                    className="text-zinc-400 hover:text-white p-1.5 rounded-lg hover:bg-white/10 transition-colors cursor-pointer border border-white/5 flex items-center justify-center"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Modal Body */}
              <div className="p-4 sm:p-5 space-y-4 overflow-y-auto">
                <div className="bg-blue-500/10 border border-blue-500/25 rounded-xl p-3 text-xs text-blue-300 leading-relaxed">
                  Configura los datos del pabellón para que la aplicación calcule distancias de desplazamiento en los partidos y te permita simular la ubicación GPS.
                </div>

                {/* Google Maps URL */}
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-zinc-400 uppercase flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-blue-400" />
                    Enlace de Google Maps
                  </label>
                  <input
                    type="text"
                    value={editLocationMapsUrl}
                    onChange={(e) => setEditLocationMapsUrl(e.target.value)}
                    placeholder="https://maps.app.goo.gl/..."
                    className="w-full bg-black/60 border border-white/10 rounded-xl p-2.5 text-xs text-white placeholder-zinc-500 focus:border-blue-500 outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => handleParsePastedCoords(editLocationMapsUrl)}
                    className="w-full mt-2 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl transition-colors"
                  >
                    {isSearchingCoords ? "Resolviendo..." : "Resolver Enlace"}
                  </button>
                </div>

                {/* Club */}
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-zinc-400 uppercase flex items-center gap-1.5">
                    <Shield className="w-3.5 h-3.5 text-blue-400" />
                    Club / Entidad
                  </label>
                  <input
                    type="text"
                    value={editLocationClub}
                    onChange={(e) => setEditLocationClub(e.target.value)}
                    placeholder="Ej. Futsal Mataró C.E."
                    className="w-full bg-black/60 border border-white/10 rounded-xl p-2.5 text-xs text-white placeholder-zinc-500 focus:border-blue-500 outline-none"
                  />
                </div>
                {/* Información de Coordenadas */} 
                <div className="space-y-4 pt-2"> 
                  <div className="grid grid-cols-2 gap-3"> 
                    {/* Latitud */} 
                    <div className="space-y-1"> 
                      <label className="text-[11px] font-bold text-zinc-400 uppercase">Latitud</label> 
                      <input 
                        type="text" 
                        value={editLocationLat} 
                        onChange={(e) => setEditLocationLat(e.target.value)} 
                        placeholder="41.5381" 
                        className="w-full bg-black/60 border border-white/10 rounded-xl p-2.5 text-xs text-white placeholder-zinc-500 focus:border-blue-500 outline-none" 
                      /> 
                    </div> 
                    {/* Longitud */} 
                    <div className="space-y-1"> 
                      <label className="text-[11px] font-bold text-zinc-400 uppercase">Longitud</label> 
                      <input 
                        type="text" 
                        value={editLocationLng} 
                        onChange={(e) => setEditLocationLng(e.target.value)} 
                        placeholder="2.4445" 
                        className="w-full bg-black/60 border border-white/10 rounded-xl p-2.5 text-xs text-white placeholder-zinc-500 focus:border-blue-500 outline-none" 
                      /> 
                    </div> 
                  </div> 
                </div>

                  <label className="text-[11px] font-bold text-zinc-400 uppercase flex items-center gap-1.5">
                    <Building2 className="w-3.5 h-3.5 text-emerald-400" />
                    2. O Buscar Pabellón / Pista en la Ciudad
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={venueSearchInput}
                      onChange={(e) => setVenueSearchInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleSearchVenuesForCity(venueSearchInput);
                        }
                      }}
                      placeholder="Ej. Mataró, Ripollet, Santa Coloma..."
                      className="flex-1 bg-black/70 border border-emerald-500/30 rounded-xl p-2 text-xs text-white placeholder-zinc-500 focus:border-emerald-400 outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => handleSearchVenuesForCity(venueSearchInput)}
                      disabled={isSearchingVenues || !venueSearchInput.trim()}
                      className="px-3 py-2 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors shrink-0"
                    >
                      {isSearchingVenues ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
                      Buscar Pistas
                    </button>
                  </div>

                  {/* Discovered Venues List */}
                  {venueSearchResults.length > 0 && (
                    <div className="mt-2 space-y-1.5 max-h-48 overflow-y-auto bg-black/40 border border-white/10 rounded-xl p-2">
                      <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider block mb-1">
                        Pistas encontradas (haz clic para seleccionar):
                      </span>
                      {venueSearchResults.map((v, idx) => (
                        <div
                          key={idx}
                          onClick={() => handleSelectDiscoveredVenue(v)}
                          className="p-2.5 bg-zinc-900/90 hover:bg-zinc-800 border border-white/5 hover:border-emerald-500/40 rounded-xl cursor-pointer transition-all flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0 flex-1 space-y-0.5">
                            <p className="text-xs font-bold text-white truncate">{v.venue}</p>
                            <p className="text-[11px] text-zinc-300 truncate flex items-center gap-1.5">
                              <MapPin className="w-3 h-3 text-emerald-400 shrink-0" />
                              <span>{v.streetAddress || [v.city, v.province].filter(Boolean).join(', ') || 'Dirección disponible'}</span>
                            </p>
                            {(v.postalCode || v.city || v.province) && v.streetAddress && (
                              <p className="text-[10px] text-zinc-500 truncate ml-4.5">
                                {[v.postalCode ? `CP ${v.postalCode}` : '', v.city, v.province].filter(Boolean).join(' • ')}
                              </p>
                            )}
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <span className="text-[10px] bg-emerald-500/20 text-emerald-300 font-bold px-2.5 py-1 rounded-lg hover:bg-emerald-500/30">
                              Asignar
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {editCoordsMessage && (
                    <p className={cn(
                      "text-[11px] font-bold pt-1 flex items-center gap-1.5",
                      editCoordsMessage.startsWith('✅') ? "text-emerald-400" : (editCoordsMessage.startsWith('❌') ? "text-rose-400" : "text-amber-400")
                    )}>
                      <span>{editCoordsMessage}</span>
                    </p>
                  )}

                {/* Venue */}
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-zinc-400 uppercase flex items-center gap-1.5">
                    <Building2 className="w-3.5 h-3.5 text-emerald-400" />
                    Pabellón / Pista de Juego
                  </label>
                  <input
                    type="text"
                    value={editLocationVenue}
                    onChange={(e) => setEditLocationVenue(e.target.value)}
                    placeholder="Ej. Pavelló Municipal Teresa Maria Roca"
                    className="w-full bg-black/60 border border-white/10 rounded-xl p-2.5 text-xs text-white placeholder-zinc-500 focus:border-blue-500 outline-none"
                  />
                </div>

                {/* Street Address */}
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-zinc-400 uppercase flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-zinc-400" />
                    Dirección (Calle / Vía y número)
                  </label>
                  <input
                    type="text"
                    value={editLocationAddress}
                    onChange={(e) => setEditLocationAddress(e.target.value)}
                    placeholder="Ej. Carrer de Terrassa, 51"
                    className="w-full bg-black/60 border border-white/10 rounded-xl p-2.5 text-xs text-white placeholder-zinc-500 focus:border-blue-500 outline-none"
                  />
                </div>

                {/* Código Postal y Ciudad */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-zinc-400 uppercase flex items-center gap-1.5">
                      <Hash className="w-3.5 h-3.5 text-cyan-400" />
                      Código Postal (CP)
                    </label>
                    <input
                      type="text"
                      value={editLocationPostalCode}
                      onChange={(e) => setEditLocationPostalCode(e.target.value)}
                      placeholder="Ej. 08304 o 17740"
                      className="w-full bg-black/60 border border-white/10 rounded-xl p-2.5 text-xs text-white placeholder-zinc-500 focus:border-blue-500 outline-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-zinc-400 uppercase flex items-center gap-1.5">
                      <Globe className="w-3.5 h-3.5 text-purple-400" />
                      Ciudad / Municipio
                    </label>
                    <input
                      type="text"
                      value={editLocationCity}
                      onChange={(e) => setEditLocationCity(e.target.value)}
                      placeholder="Ej. Mataró"
                      className="w-full bg-black/60 border border-white/10 rounded-xl p-2.5 text-xs text-white placeholder-zinc-500 focus:border-blue-500 outline-none"
                    />
                  </div>
                </div>

                {/* Province */}
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-zinc-400 uppercase flex items-center gap-1.5">
                    <Navigation className="w-3.5 h-3.5 text-amber-400" />
                    Provincia / Región
                  </label>
                  <input
                    type="text"
                    value={editLocationProvince}
                    onChange={(e) => setEditLocationProvince(e.target.value)}
                    placeholder="Ej. Barcelona o Girona"
                    className="w-full bg-black/60 border border-white/10 rounded-xl p-2.5 text-xs text-white placeholder-zinc-500 focus:border-blue-500 outline-none"
                  />
                </div>

                {/* IDs Federativos FCF y Categoría */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-zinc-400 uppercase flex items-center gap-1.5">
                      <Building2 className="w-3.5 h-3.5 text-amber-400" />
                      ID Club FCF
                    </label>
                    <input
                      type="text"
                      value={editLocationClubId}
                      onChange={(e) => setEditLocationClubId(e.target.value)}
                      placeholder="Ej. 15788"
                      className="w-full bg-black/60 border border-white/10 rounded-xl p-2.5 text-xs font-mono text-amber-300 placeholder-zinc-600 focus:border-blue-500 outline-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-zinc-400 uppercase flex items-center gap-1.5">
                      <Hash className="w-3.5 h-3.5 text-cyan-400" />
                      ID Equipo FCF (codequipo)
                    </label>
                    <input
                      type="text"
                      value={editLocationTeamId}
                      onChange={(e) => setEditLocationTeamId(e.target.value)}
                      placeholder="Ej. 382910"
                      className="w-full bg-black/60 border border-white/10 rounded-xl p-2.5 text-xs font-mono text-cyan-300 placeholder-zinc-600 focus:border-blue-500 outline-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-zinc-400 uppercase flex items-center gap-1.5">
                      <Trophy className="w-3.5 h-3.5 text-emerald-400" />
                      Categoría
                    </label>
                    <select
                      value={editLocationCategory}
                      onChange={(e) => setEditLocationCategory(e.target.value)}
                      className="w-full bg-black/60 border border-white/10 rounded-xl p-2.5 text-xs text-white focus:border-blue-500 outline-none cursor-pointer"
                    >
                      {(DEFAULT_TEAM_CATEGORIES || ['Senior', 'Infantil', 'Cadete', 'Juvenil', 'Benjamín', 'Alevín']).map((cat) => (
                        <option key={cat} value={cat} className="bg-zinc-900 text-white">
                          {cat}
                        </option>
                      ))}
                      {editLocationCategory && !DEFAULT_TEAM_CATEGORIES.includes(editLocationCategory) && (
                        <option value={editLocationCategory} className="bg-zinc-900 text-white">
                          {editLocationCategory}
                        </option>
                      )}
                    </select>
                  </div>
                </div>

                {/* Lat & Lng */}
                <div className="grid grid-cols-2 gap-3 pt-1">
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-zinc-400 uppercase">
                      Latitud (Lat)
                    </label>
                    <input
                      type="number"
                      step="any"
                      value={editLocationLat}
                      onChange={(e) => {
                        setEditLocationLat(e.target.value);
                        if (editLocationLng && e.target.value) {
                          setEditLocationCoordsInput(formatCoordinates(parseFloat(e.target.value), parseFloat(editLocationLng)));
                        }
                      }}
                      placeholder="41.5381"
                      className="w-full bg-black/60 border border-white/10 rounded-xl p-2.5 text-xs font-mono text-white placeholder-zinc-600 focus:border-blue-500 outline-none"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-zinc-400 uppercase">
                      Longitud (Lng)
                    </label>
                    <input
                      type="number"
                      step="any"
                      value={editLocationLng}
                      onChange={(e) => {
                        setEditLocationLng(e.target.value);
                        if (editLocationLat && e.target.value) {
                          setEditLocationCoordsInput(formatCoordinates(parseFloat(editLocationLat), parseFloat(e.target.value)));
                        }
                      }}
                      placeholder="2.4445"
                      className="w-full bg-black/60 border border-white/10 rounded-xl p-2.5 text-xs font-mono text-white placeholder-zinc-600 focus:border-blue-500 outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* Modal Footer */}
              <div className="p-4 border-t border-white/10 bg-zinc-950/60 flex flex-col sm:flex-row items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setEditingLocationTeam(null);
                    setIsLocationModalFullscreen(false);
                  }}
                  className="w-full sm:w-auto px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded-xl text-xs font-bold transition-colors cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={isSavingTeamLocation}
                  onClick={() => handleSaveEditLocation(false)}
                  className="w-full sm:w-auto px-4 py-2 bg-zinc-700 hover:bg-zinc-600 text-white rounded-xl text-xs font-black transition-colors cursor-pointer disabled:opacity-50 flex items-center justify-center gap-1.5"
                >
                  {isSavingTeamLocation ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
                  <span>💾 Guardar Cambios</span>
                </button>
                <button
                  type="button"
                  disabled={isSavingTeamLocation}
                  onClick={() => handleSaveEditLocation(true)}
                  className="w-full sm:w-auto px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-black transition-colors shadow-lg shadow-blue-500/20 cursor-pointer flex items-center justify-center gap-1.5 disabled:opacity-50"
                >
                  {isSavingTeamLocation ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Navigation className="w-3.5 h-3.5" />}
                  <span>Guardar y Simular Ahora</span>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Super-User Password Modal */}
      <AnimatePresence>
        {showSuPasswordModal && (
          <div className="fixed inset-0 z-[10000] flex items-center justify-center p-4 bg-black/85 backdrop-blur-md">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              className="bg-zinc-900 border border-amber-500/40 rounded-3xl p-6 max-w-sm w-full space-y-4 shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-amber-500/20 text-amber-400 border border-amber-500/30 flex items-center justify-center font-bold">
                    <Shield className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-black text-white">Modo Super-Usuario</h3>
                    <p className="text-[10px] text-zinc-400">Introduce la clave de acceso</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setShowSuPasswordModal(false);
                    setSuPasswordInput('');
                    setSuPasswordError(false);
                  }}
                  className="text-zinc-400 hover:text-white p-1 rounded-lg"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-2">
                <label className="text-[11px] font-bold text-amber-400/90 uppercase tracking-wider block">
                  Contraseña de Seguridad
                </label>
                <input
                  type="password"
                  value={suPasswordInput}
                  onChange={(e) => {
                    setSuPasswordInput(e.target.value);
                    setSuPasswordError(false);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleConfirmSuPassword();
                  }}
                  placeholder="Introduce la contraseña"
                  autoFocus
                  className={cn(
                    "w-full bg-black/60 border rounded-xl p-3 text-sm font-mono text-white placeholder-zinc-500 focus:outline-none transition-colors",
                    suPasswordError ? "border-red-500 focus:border-red-500" : "border-white/10 focus:border-amber-500"
                  )}
                />
                {suPasswordError && (
                  <p className="text-xs font-bold text-red-400 animate-pulse">
                    Contraseña incorrecta. Inténtalo de nuevo.
                  </p>
                )}
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowSuPasswordModal(false);
                    setSuPasswordInput('');
                    setSuPasswordError(false);
                  }}
                  className="flex-1 bg-zinc-800 hover:bg-zinc-700 text-white font-bold py-2.5 rounded-xl text-xs transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={handleConfirmSuPassword}
                  className="flex-1 bg-amber-500 hover:bg-amber-400 text-black font-black py-2.5 rounded-xl text-xs transition-colors shadow-lg shadow-amber-500/20 cursor-pointer"
                >
                  Acceder
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </div>
  );
}
