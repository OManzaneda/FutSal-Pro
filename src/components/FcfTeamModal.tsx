import React, { useState, useEffect, useMemo } from 'react';
import { 
  X, 
  Shield, 
  MapPin, 
  Phone, 
  Mail, 
  User, 
  ExternalLink, 
  Search, 
  Loader2, 
  Check, 
  Copy, 
  Navigation, 
  Building2, 
  Shirt, 
  Layers, 
  Sparkles, 
  RefreshCw, 
  AlertCircle,
  Trophy,
  Calendar,
  Goal,
  Users,
  Compass,
  ArrowUpRight,
  Car,
  Clock,
  ChevronRight,
  Maximize2,
  Minimize2,
  Share2,
  CheckCircle2,
  Globe
} from 'lucide-react';
import { Team, getCleanBaseName } from '../types';
import { formatCoordinates } from '../lib/googleMaps';
import { cn } from '../lib/utils';
import { 
  searchLiveFCF, 
  fetchLiveFCFClub, 
  fetchLiveFCFCamp
} from '../lib/fcfLookup';
import { KitIcon } from './KitIcon';
import { mapFcfKitPattern, normalizeAndSortFcfKits, normalizeHexColor } from '../lib/kitUtils';

interface FcfTeamModalProps {
  isOpen: boolean;
  onClose: () => void;
  team: Team | null;
  onUpdateTeamLocation?: (teamId: string, locationData: {
    venue?: string;
    streetAddress?: string;
    city?: string;
    postalCode?: string;
    province?: string;
    latitude?: number;
    longitude?: number;
    coordinates?: string;
    googleMapsUrl?: string;
    fcfClubId?: string;
    fcfClubCode?: string;
    fcfTeamId?: string;
    codequipo?: string;
    category?: string;
    division?: string;
    letter?: string;
    season?: string;
  }) => Promise<void> | void;
}

export const FcfTeamModal: React.FC<FcfTeamModalProps> = ({
  isOpen,
  onClose,
  team,
  onUpdateTeamLocation
}) => {
  // Navigation & Search State
  const [activeTab, setActiveTab] = useState<'venue' | 'club' | 'all_teams' | 'kits'>('venue');
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [hasAppliedLocation, setHasAppliedLocation] = useState(false);

  // Live Data State
  const [fcfSearchResults, setFcfSearchResults] = useState<{ clubs: any[]; camps: any[] }>({ clubs: [], camps: [] });
  const [selectedClub, setSelectedClub] = useState<any>(null);
  const [selectedCamp, setSelectedCamp] = useState<any>(null);
  const [selectedClubTeams, setSelectedClubTeams] = useState<any[]>([]);
  const [selectedClubJunta, setSelectedClubJunta] = useState<any[]>([]);
  const [selectedClubKits, setSelectedClubKits] = useState<any[]>(() => normalizeAndSortFcfKits(team?.kits || []));

  const cleanName = useMemo(() => {
    if (!team) return '';
    return getCleanBaseName(team.name) || team.name;
  }, [team]);

  // Initial load when modal opens
  useEffect(() => {
    if (!isOpen || !team) return;
    setHasAppliedLocation(false);
    setSelectedClub(null);
    setSelectedCamp(null);
    setSelectedClubTeams([]);
    setSelectedClubJunta([]);
    setSelectedClubKits(normalizeAndSortFcfKits(team?.kits || []));

    const initialQuery = team.city || cleanName;
    setSearchQuery(initialQuery);
    loadFcfDataForTeam(initialQuery);
  }, [isOpen, team]);

  // Close on ESC
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const loadFcfDataForTeam = async (queryText: string) => {
    if (!queryText.trim()) return;
    setIsLoading(true);
    try {
      const results = await searchLiveFCF(queryText);
      setFcfSearchResults(results);

      const clubs = results.clubs || [];
      const camps = results.camps || [];

      // Find Best Club
      let bestClub = clubs[0] || null;
      if (cleanName && clubs.length > 1) {
        const found = clubs.find((c: any) => 
          c.name?.toLowerCase().includes(cleanName.toLowerCase()) || 
          cleanName.toLowerCase().includes(c.name?.toLowerCase())
        );
        if (found) bestClub = found;
      }

      if (bestClub && bestClub.id) {
        const clubRes = await fetchLiveFCFClub(bestClub.id);
        if (clubRes) {
          setSelectedClub(clubRes.info);
          setSelectedClubTeams(clubRes.equips || []);
          setSelectedClubJunta(clubRes.junta || []);
          setSelectedClubKits(normalizeAndSortFcfKits(clubRes.kits?.length ? clubRes.kits : (team?.kits || [])));
        }
      }

      // Find Best Pavilion / Camp
      let bestCamp = camps[0] || null;
      // Prioritize sports pavilion / pavelló
      const pavCamp = camps.find((c: any) => {
        const n = (c.name || '').toLowerCase();
        return n.includes('pavell') || n.includes('pabell') || n.includes('poliesportiu') || n.includes('avellaneda');
      });
      if (pavCamp) bestCamp = pavCamp;

      if (bestCamp && bestCamp.id) {
        const campDetails = await fetchLiveFCFCamp(bestCamp.id);
        setSelectedCamp(campDetails);
      } else if (bestClub && bestClub.id) {
        const town = bestClub.localidad || team?.city;
        if (town) {
          const campSearch = await searchLiveFCF(town);
          const pCamps = (campSearch.camps || []).sort((a: any, b: any) => {
            const aName = (a.name || '').toLowerCase();
            const bName = (b.name || '').toLowerCase();
            const aIsPav = aName.includes('pavell') || aName.includes('poliesportiu') || aName.includes('avellaneda');
            const bIsPav = bName.includes('pavell') || bName.includes('poliesportiu') || bName.includes('avellaneda');
            if (aIsPav && !bIsPav) return -1;
            if (!aIsPav && bIsPav) return 1;
            return 0;
          });
          if (pCamps.length > 0 && pCamps[0].id) {
            const campDetails = await fetchLiveFCFCamp(pCamps[0].id);
            setSelectedCamp(campDetails);
          }
        }
      }
    } catch (e) {
      console.warn('Error loading FCF live data:', e);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSelectClub = async (clubItem: any) => {
    setIsLoading(true);
    try {
      const clubRes = await fetchLiveFCFClub(clubItem.id);
      if (clubRes) {
        setSelectedClub(clubRes.info);
        setSelectedClubTeams(clubRes.equips || []);
        setSelectedClubJunta(clubRes.junta || []);
        setSelectedClubKits(normalizeAndSortFcfKits(clubRes.kits?.length ? clubRes.kits : (team?.kits || [])));
      }
      setActiveTab('club');

      if (clubItem.localidad) {
        const campSearch = await searchLiveFCF(clubItem.localidad);
        if (campSearch.camps && campSearch.camps.length > 0) {
          const cDetails = await fetchLiveFCFCamp(campSearch.camps[0].id);
          if (cDetails) setSelectedCamp(cDetails);
        }
      }
    } catch (e) {
      console.warn('Error selecting club:', e);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSelectCamp = async (campItem: any) => {
    setIsLoading(true);
    try {
      const campDetails = await fetchLiveFCFCamp(campItem.id);
      setSelectedCamp(campDetails);
      setActiveTab('venue');
    } catch (e) {
      console.warn('Error selecting camp:', e);
    } finally {
      setIsLoading(false);
    }
  };

  const handleApplyLocationToTeam = async () => {
    if (!team || !onUpdateTeamLocation) return;

    const lat = selectedCamp?.latitud ? parseFloat(selectedCamp.latitud) : undefined;
    const lng = selectedCamp?.longitud ? parseFloat(selectedCamp.longitud) : undefined;

    const venueName = selectedCamp?.nombre || team.venue || 'Pavelló Municipal';
    const streetAddress = selectedCamp?.direccion || selectedClub?.DOMICILIO || team.streetAddress || '';
    const city = selectedCamp?.localidad || selectedClub?.LOCALIDAD || team.city || '';
    const postalCode = selectedCamp?.codigo_postal || selectedClub?.CODIGO_POSTAL || team.postalCode || '';
    const province = selectedCamp?.provincia || selectedClub?.PROVINCIA || team.province || '';

    const coordinates = lat && lng ? `${lat.toFixed(5)}, ${lng.toFixed(5)}` : (team.coordinates || '');
    const googleMapsUrl = lat && lng ? `https://www.google.com/maps?q=${lat},${lng}` : (team.googleMapsUrl || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${venueName}, ${city}`)}`);

    const clubIdVal = selectedClub?.CODIGO || selectedClub?.ID_CLUB || selectedClub?.CODCLUB || (selectedClub as any)?.id || team.fcfClubId || team.fcfClubCode;
    const teamIdVal = selectedClubTeams.find((ct: any) => {
      const ctName = (ct.nombre_equipo || ct.nombre || '').toLowerCase();
      const tName = (team.name || '').toLowerCase();
      return ctName && tName && (ctName.includes(tName) || tName.includes(ctName));
    })?.codequipo || team.fcfTeamId || team.codequipo;

    await onUpdateTeamLocation(team.id, {
      venue: venueName,
      streetAddress,
      city,
      postalCode,
      province,
      latitude: lat,
      longitude: lng,
      coordinates,
      googleMapsUrl,
      fcfClubId: clubIdVal,
      fcfClubCode: clubIdVal,
      fcfTeamId: teamIdVal,
      codequipo: teamIdVal
    });

    setHasAppliedLocation(true);
    setTimeout(() => setHasAppliedLocation(false), 4000);
  };

  const copyToClipboard = (text: string, fieldKey: string) => {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).catch(err => console.error("Clipboard copy failed:", err));
    }
    setCopiedField(fieldKey);
    setTimeout(() => setCopiedField(null), 2000);
  };

  if (!isOpen || !team) return null;

  return (
    <div className="fixed inset-0 z-[850] bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 animate-in fade-in duration-200">
      <div className="bg-zinc-950 border border-zinc-800 rounded-3xl w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden shadow-2xl text-white">
        {/* Header */}
        <div className="p-4 sm:px-6 bg-zinc-900/90 border-b border-zinc-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <div className="w-16 h-16 sm:w-18 sm:h-18 flex items-center justify-center shrink-0">
              {team.logoUrl ? (
                <img src={team.logoUrl} alt="" className="w-full h-full object-contain drop-shadow-md" />
              ) : (
                <Shield className="w-10 h-10 text-emerald-400" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base sm:text-lg font-black text-white truncate">{team.name}</h2>
                <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                  {team.category || 'Senior'}
                </span>
                {(() => {
                  const cid = team.fcfClubId || team.fcfClubCode || (team as any).clubId;
                  if (!cid) return null;
                  return (
                    <span className="px-2 py-0.5 rounded-md text-[10px] font-black bg-amber-500/15 text-amber-300 border border-amber-500/30 flex items-center gap-1 shadow-sm font-mono" title={`ID Club FCF: ${cid}`}>
                      <Building2 className="w-3 h-3 text-amber-400" />
                      <span>ID Club: {cid}</span>
                    </span>
                  );
                })()}
              </div>
              <p className="text-xs text-zinc-400 truncate">
                {selectedClub?.LOCALIDAD || team.city ? `Sede: ${selectedClub?.LOCALIDAD || team.city}` : 'Federació Catalana de Futbol (FCF)'}
              </p>
            </div>
          </div>
          <div className="flex items-center justify-end gap-2 shrink-0">
            <button
              onClick={onClose}
              className="p-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-400 hover:text-white transition-colors cursor-pointer shrink-0"
              title="Cerrar ventana"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Live Search Bar for Club & Pavilion */}
        <div className="p-3 sm:px-6 bg-zinc-900/40 border-b border-zinc-800 flex items-center gap-2 shrink-0">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && loadFcfDataForTeam(searchQuery)}
              placeholder="Buscar club, municipio o pabellón oficial en la FCF..."
              className="w-full bg-zinc-950 border border-zinc-800 rounded-xl pl-9 pr-3 py-2 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-emerald-500 font-medium"
            />
          </div>
          <button
            onClick={() => loadFcfDataForTeam(searchQuery)}
            disabled={isLoading}
            className="px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 rounded-xl text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            {isLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
            <span>Buscar</span>
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="px-4 sm:px-6 bg-zinc-900/60 border-b border-zinc-800 flex items-center gap-2 shrink-0">
          <button
            onClick={() => setActiveTab('venue')}
            className={cn(
              "px-3.5 py-2.5 text-xs font-bold flex items-center gap-1.5 border-b-2 transition-all cursor-pointer",
              activeTab === 'venue'
                ? "border-emerald-500 text-emerald-400 bg-emerald-500/10 font-black"
                : "border-transparent text-zinc-400 hover:text-white"
            )}
          >
            <MapPin className="w-3.5 h-3.5" />
            <span>Pabellón y Terreno de Juego</span>
          </button>

          <button
            onClick={() => setActiveTab('club')}
            className={cn(
              "px-3.5 py-2.5 text-xs font-bold flex items-center gap-1.5 border-b-2 transition-all cursor-pointer",
              activeTab === 'club'
                ? "border-emerald-500 text-emerald-400 bg-emerald-500/10 font-black"
                : "border-transparent text-zinc-400 hover:text-white"
            )}
          >
            <Building2 className="w-3.5 h-3.5" />
            <span>Sede Social y Contacto</span>
          </button>

          <button
            onClick={() => setActiveTab('all_teams')}
            className={cn(
              "px-3.5 py-2.5 text-xs font-bold flex items-center gap-1.5 border-b-2 transition-all cursor-pointer",
              activeTab === 'all_teams'
                ? "border-emerald-500 text-emerald-400 bg-emerald-500/10 font-black"
                : "border-transparent text-zinc-400 hover:text-white"
            )}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Equipos del Club ({selectedClubTeams.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('kits')}
            className={cn(
              "px-3.5 py-2.5 text-xs font-bold flex items-center gap-1.5 border-b-2 transition-all cursor-pointer",
              activeTab === 'kits'
                ? "border-emerald-500 text-emerald-400 bg-emerald-500/10 font-black"
                : "border-transparent text-zinc-400 hover:text-white"
            )}
          >
            <Shirt className="w-3.5 h-3.5" />
            <span>Equipaciones ({selectedClubKits.length})</span>
          </button>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
          {isLoading ? (
            <div className="py-20 flex flex-col items-center justify-center text-center space-y-3">
              <Loader2 className="w-8 h-8 animate-spin text-emerald-500" />
              <p className="text-sm font-bold text-zinc-300">Consultando datos oficiales en la FCF...</p>
            </div>
          ) : (
            <>
              {/* TAB 4: EQUIPACIONES (KITS) */}
              {activeTab === 'kits' && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-black uppercase text-zinc-300 tracking-wider flex items-center gap-2">
                      <Shirt className="w-4 h-4 text-emerald-400" />
                      <span>Equipaciones Oficiales FCF (1ª y 2ª Equipación)</span>
                    </h3>
                  </div>

                  {selectedClubKits.length === 0 ? (
                    <div className="text-center py-12 bg-zinc-900/50 rounded-2xl border border-zinc-800 p-6 space-y-2">
                      <Shirt className="w-10 h-10 text-zinc-600 mx-auto" />
                      <p className="text-sm font-bold text-zinc-300">No hay equipaciones registradas para este equipo en la FCF.</p>
                      <p className="text-xs text-zinc-500">Los colores de las equipaciones se cargan automáticamente desde las fichas oficiales de los clubs de la FCF.</p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {normalizeAndSortFcfKits(selectedClubKits).map((kit: any, kIdx: number) => {
                        const isPrimary = kit.PRINCIPAL === '1' || (kIdx === 0 && kit.PRINCIPAL !== '2' && kit.PRINCIPAL !== '0');
                        const resolvedPattern = mapFcfKitPattern(kit);
                        return (
                          <div key={`modal_kit_${kIdx}`} className="bg-zinc-900/80 border border-zinc-800 rounded-2xl p-4 space-y-3 shadow-lg">
                            <div className="flex items-center justify-between border-b border-zinc-800 pb-2">
                              <span className="text-xs font-black uppercase px-2.5 py-1 rounded-lg bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                                {isPrimary ? '1ª Equipación (Principal)' : '2ª Equipación (Alternativa)'}
                              </span>
                              {kit.NOMBRE_CAMISETA && (
                                <span className="text-xs text-zinc-400 font-semibold truncate max-w-[200px]" title={kit.NOMBRE_CAMISETA}>
                                  {kit.NOMBRE_CAMISETA}
                                </span>
                              )}
                            </div>

                            {(() => {
                              const c1 = normalizeHexColor(kit.COLOR_CAMISETA1 || kit['COLOR_CAMISETA1'] || kit.COLOR_CAMISETA || kit.COLOR_CAMISETA_1, '#FFFFFF');
                              const c2 = normalizeHexColor(kit.COLOR_CAMISETA2 || kit.COLOR_CAMISETA_2, '') || undefined;
                              const p1 = normalizeHexColor(kit.COLOR_PANTALON1 || kit['COLOR_PANTALÓN1'] || kit.COLOR_PANTALON || kit.COLOR_PANTALON_1, c1 || '#FFFFFF');
                              const m1 = normalizeHexColor(kit.COLOR_MEDIAS1 || kit['COLOR_MEDIAS1'] || kit.COLOR_MEDIAS || kit.COLOR_MEDIAS_1, c1 || '#FFFFFF');

                              return (
                                <div className="grid grid-cols-2 gap-4 text-xs">
                                  {/* Shirt Preview */}
                                  <div className="bg-zinc-950/80 p-3 rounded-2xl border border-zinc-800/80 space-y-2 flex flex-col items-center text-center">
                                    <span className="text-[10px] font-bold text-zinc-400 uppercase block">Camiseta</span>
                                    <div className="w-20 h-20">
                                      <KitIcon
                                        type="shirt"
                                        color1={c1}
                                        color2={c2}
                                        pattern={resolvedPattern}
                                      />
                                    </div>
                                    <div className="flex gap-1.5">
                                      {c1 && <div className="w-3 h-3 rounded-full border border-white/20" style={{ backgroundColor: c1 }} />}
                                      {c2 && c2 !== c1 && <div className="w-3 h-3 rounded-full border border-white/20" style={{ backgroundColor: c2 }} />}
                                    </div>
                                    <span className="text-[9px] font-mono text-zinc-500 truncate block">{c1 || '-'}</span>
                                  </div>

                                  <div className="grid grid-rows-2 gap-2">
                                    {/* Pantalón */}
                                    <div className="bg-zinc-950/80 p-2.5 rounded-xl border border-zinc-800/80 flex items-center justify-between gap-3">
                                      <div className="space-y-1">
                                        <span className="text-[10px] font-bold text-zinc-400 uppercase block">Pantalón</span>
                                        <span className="text-[9px] font-mono text-zinc-500 block">{p1 || '-'}</span>
                                      </div>
                                      <div className="w-10 h-10">
                                        <KitIcon type="shorts" color1={p1 || '#FFFFFF'} />
                                      </div>
                                    </div>

                                    {/* Medias */}
                                    <div className="bg-zinc-950/80 p-2.5 rounded-xl border border-zinc-800/80 flex items-center justify-between gap-3">
                                      <div className="space-y-1">
                                        <span className="text-[10px] font-bold text-zinc-400 uppercase block">Medias</span>
                                        <span className="text-[9px] font-mono text-zinc-500 block">{m1 || '-'}</span>
                                      </div>
                                      <div className="w-10 h-10">
                                        <KitIcon type="socks" color1={m1 || '#FFFFFF'} />
                                      </div>
                                    </div>
                                  </div>
                                </div>
                              );
                            })()}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* TAB 1: PABELLÓN / TERRENO DE JUEGO */}
              {activeTab === 'venue' && (
                <div className="space-y-5">
                  {selectedCamp ? (
                    <div className="p-5 rounded-3xl bg-zinc-900/80 border border-zinc-800 space-y-5 shadow-xl">
                      <div className="flex items-start justify-between gap-4">
                        <div className="space-y-1">
                          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 inline-flex items-center gap-1">
                            <Check className="w-3 h-3 text-emerald-400" />
                            Pista Oficial Registrada en la FCF
                          </span>
                          <h3 className="text-lg font-black text-white">{selectedCamp.nombre}</h3>
                          <p className="text-xs text-zinc-400 flex items-center gap-1.5">
                            <MapPin className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                            <span>{selectedCamp.direccion}, {selectedCamp.codigo_postal} {selectedCamp.localidad} ({selectedCamp.provincia})</span>
                          </p>
                        </div>


                      </div>

                      {/* Coordinates and Details Grid */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-zinc-800/80 text-xs">
                        <div className="p-3 rounded-2xl bg-zinc-950/80 border border-zinc-800/80 space-y-1">
                          <span className="text-[10px] uppercase font-bold text-zinc-500">Coordenadas GPS</span>
                          <div className="flex items-center justify-between">
                            <span className="font-mono font-bold text-emerald-400">
                              {selectedCamp.latitud}, {selectedCamp.longitud}
                            </span>
                            <button
                              onClick={() => copyToClipboard(`${selectedCamp.latitud}, ${selectedCamp.longitud}`, 'coords')}
                              className="text-zinc-400 hover:text-white text-[11px] font-medium"
                            >
                              {copiedField === 'coords' ? '¡Copiado!' : 'Copiar'}
                            </button>
                          </div>
                        </div>

                        <div className="p-3 rounded-2xl bg-zinc-950/80 border border-zinc-800/80 space-y-1">
                          <span className="text-[10px] uppercase font-bold text-zinc-500">Código Oficial de Campo</span>
                          <span className="font-mono font-bold text-white block">
                            FCF Camp #{selectedCamp.codigo_campo || selectedCamp.id}
                          </span>
                        </div>
                      </div>

                      {/* Facility Badges */}
                      <div className="space-y-2 pt-2 border-t border-zinc-800/80">
                        <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-wider block">
                          Servicios del Pabellón
                        </span>
                        <div className="flex flex-wrap gap-2">
                          {selectedCamp.marcador === '1' && (
                            <span className="px-2.5 py-1 rounded-xl text-xs bg-zinc-800 text-zinc-200 border border-zinc-700 flex items-center gap-1.5">
                              <Check className="w-3 h-3 text-emerald-400" /> Marcador Electrónico
                            </span>
                          )}
                          {selectedCamp.graderia === '1' && (
                            <span className="px-2.5 py-1 rounded-xl text-xs bg-zinc-800 text-zinc-200 border border-zinc-700 flex items-center gap-1.5">
                              <Check className="w-3 h-3 text-emerald-400" /> Gradería para Afición
                            </span>
                          )}
                          {selectedCamp.parking === '1' && (
                            <span className="px-2.5 py-1 rounded-xl text-xs bg-zinc-800 text-zinc-200 border border-zinc-700 flex items-center gap-1.5">
                              <Car className="w-3 h-3 text-emerald-400" /> Zona de Parking
                            </span>
                          )}
                          {selectedCamp.desfibrilador === '1' && (
                            <span className="px-2.5 py-1 rounded-xl text-xs bg-rose-500/15 text-rose-300 border border-rose-500/30 flex items-center gap-1.5 font-bold">
                              <Sparkles className="w-3 h-3 text-rose-400" /> Espacio Cardio-Protegido (DEA)
                            </span>
                          )}
                          {selectedCamp.bar === '1' && (
                            <span className="px-2.5 py-1 rounded-xl text-xs bg-zinc-800 text-zinc-200 border border-zinc-700 flex items-center gap-1.5">
                              <Check className="w-3 h-3 text-emerald-400" /> Servicio de Bar
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="p-10 rounded-3xl bg-zinc-900/40 border border-zinc-800 text-center space-y-3">
                      <MapPin className="w-10 h-10 text-zinc-600 mx-auto" />
                      <h4 className="text-sm font-bold text-zinc-300">Pabellón no detectado automáticamente</h4>
                      <p className="text-xs text-zinc-500 max-w-md mx-auto">
                        Utiliza el buscador superior para seleccionar el pabellón oficial de este club.
                      </p>
                    </div>
                  )}

                  {/* List of Other Matching Camps */}
                  {fcfSearchResults.camps && fcfSearchResults.camps.length > 1 && (
                    <div className="space-y-2">
                      <h4 className="text-xs font-bold text-zinc-400 uppercase tracking-wider">
                        Otros pabellones encontrados ({fcfSearchResults.camps.length})
                      </h4>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {fcfSearchResults.camps.map((camp: any, cIdx: number) => (
                          <button
                            key={`${camp.id || cIdx}-${cIdx}`}
                            onClick={() => handleSelectCamp(camp)}
                            className="p-3 rounded-2xl bg-zinc-900/60 hover:bg-zinc-800 border border-zinc-800 hover:border-emerald-500/40 text-left transition-all flex items-center justify-between group cursor-pointer"
                          >
                            <div className="truncate">
                              <p className="text-xs font-bold text-white group-hover:text-emerald-300 truncate">{camp.name}</p>
                              <p className="text-[11px] text-zinc-400 truncate">{camp.address}</p>
                            </div>
                            <ChevronRight className="w-4 h-4 text-zinc-600 group-hover:text-emerald-400 shrink-0" />
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* TAB 2: SEDE SOCIAL Y CONTACTO */}
              {activeTab === 'club' && (
                <div className="space-y-5">
                  {selectedClub ? (
                    <div className="p-5 rounded-3xl bg-zinc-900/80 border border-zinc-800 space-y-5 shadow-xl">
                      <div className="flex items-start justify-between gap-4">
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-blue-500/20 text-blue-300 border border-blue-500/30 inline-flex items-center gap-1">
                              Club Federado FCF #{selectedClub.CODCLUB || selectedClub.CODIGO_CLUB_REAL || '15788'}
                            </span>
                            <a
                              href={`https://www.fcf.cat/ca/clubs/${selectedClub.CODCLUB || selectedClub.CODIGO_CLUB_REAL || '15788'}`}
                              target="_blank"
                              rel="noreferrer"
                              className="px-2 py-0.5 rounded-full text-[10px] font-bold text-amber-400 bg-amber-500/10 border border-amber-500/30 hover:bg-amber-500/20 transition-colors inline-flex items-center gap-1"
                            >
                              <span>fcf.cat/ca/clubs/{selectedClub.CODCLUB || selectedClub.CODIGO_CLUB_REAL || '15788'}</span>
                              <ExternalLink className="w-2.5 h-2.5" />
                            </a>
                          </div>
                          <h3 className="text-lg font-black text-white mt-1">{selectedClub.NOMBRE}</h3>
                          <p className="text-xs text-zinc-400">
                            {selectedClub.DELEGACION || 'Delegació Territorial'} • {selectedClub.LOCALIDAD} ({selectedClub.PROVINCIA})
                          </p>
                        </div>
                      </div>

                      {/* Contact & Headquarters details */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
                        {/* Address */}
                        <div className="p-3.5 rounded-2xl bg-zinc-950/80 border border-zinc-800 space-y-1">
                          <span className="text-[10px] uppercase font-bold text-zinc-500 flex items-center gap-1">
                            <Building2 className="w-3 h-3 text-amber-400" /> Sede Social Oficial
                          </span>
                          <p className="font-bold text-white">{selectedClub.DOMICILIO || 'Dirección no especificada'}</p>
                          <p className="text-zinc-400">{selectedClub.CODIGO_POSTAL} {selectedClub.LOCALIDAD}</p>
                        </div>

                        {/* President / Responsible */}
                        <div className="p-3.5 rounded-2xl bg-zinc-950/80 border border-zinc-800 space-y-1">
                          <span className="text-[10px] uppercase font-bold text-zinc-500 flex items-center gap-1">
                            <User className="w-3 h-3 text-sky-400" /> Presidente / Responsable
                          </span>
                          <p className="font-bold text-white">{selectedClub.NOMBRE_RESP || 'No especificado'}</p>
                          <p className="text-zinc-400">Junta Directiva FCF</p>
                        </div>

                        {/* Phone */}
                        <div className="p-3.5 rounded-2xl bg-zinc-950/80 border border-zinc-800 space-y-1">
                          <span className="text-[10px] uppercase font-bold text-zinc-500 flex items-center gap-1">
                            <Phone className="w-3 h-3 text-emerald-400" /> Teléfono de Contacto
                          </span>
                          <div className="flex items-center justify-between">
                            <span className="font-mono font-bold text-white">
                              {selectedClub.TELEFONO_1 || selectedClub.TELEFONO_2 || 'No registrado'}
                            </span>
                            {selectedClub.TELEFONO_1 && (
                              <button
                                onClick={() => copyToClipboard(selectedClub.TELEFONO_1, 'phone')}
                                className="text-zinc-400 hover:text-white text-[11px]"
                              >
                                {copiedField === 'phone' ? '¡Copiado!' : 'Copiar'}
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Email */}
                        <div className="p-3.5 rounded-2xl bg-zinc-950/80 border border-zinc-800 space-y-1">
                          <span className="text-[10px] uppercase font-bold text-zinc-500 flex items-center gap-1">
                            <Mail className="w-3 h-3 text-rose-400" /> Correo Electrónico
                          </span>
                          <div className="flex items-center justify-between">
                            <span className="font-mono text-zinc-200 truncate max-w-[180px]">
                              {selectedClub.EMAIL || 'No registrado'}
                            </span>
                            {selectedClub.EMAIL && (
                              <button
                                onClick={() => copyToClipboard(selectedClub.EMAIL, 'email')}
                                className="text-zinc-400 hover:text-white text-[11px]"
                              >
                                {copiedField === 'email' ? '¡Copiado!' : 'Copiar'}
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="p-10 rounded-3xl bg-zinc-900/40 border border-zinc-800 text-center space-y-3">
                      <Building2 className="w-10 h-10 text-zinc-600 mx-auto" />
                      <h4 className="text-sm font-bold text-zinc-300">Club no seleccionado</h4>
                      <p className="text-xs text-zinc-500 max-w-md mx-auto">
                        Selecciona uno de los clubes encontrados en la búsqueda.
                      </p>
                    </div>
                  )}

                  {/* Other Matching Clubs */}
                  {fcfSearchResults.clubs && fcfSearchResults.clubs.length > 1 && (
                    <div className="space-y-2">
                      <h4 className="text-xs font-bold text-zinc-400 uppercase tracking-wider">
                        Otros clubes encontrados ({fcfSearchResults.clubs.length})
                      </h4>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {fcfSearchResults.clubs.map((club: any, cIdx: number) => (
                          <button
                            key={`${club.id || cIdx}-${cIdx}`}
                            onClick={() => handleSelectClub(club)}
                            className="p-3 rounded-2xl bg-zinc-900/60 hover:bg-zinc-800 border border-zinc-800 hover:border-blue-500/40 text-left transition-all flex items-center justify-between group cursor-pointer"
                          >
                            <div className="truncate">
                              <p className="text-xs font-bold text-white group-hover:text-blue-300 truncate">{club.name}</p>
                              <p className="text-[11px] text-zinc-400 truncate">Localidad: {club.location}</p>
                            </div>
                            <ChevronRight className="w-4 h-4 text-zinc-600 group-hover:text-blue-400 shrink-0" />
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* TAB 3: EQUIPOS DEL CLUB */}
              {activeTab === 'all_teams' && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <p className="text-xs text-zinc-400 font-bold uppercase tracking-wider">
                      Equipos federados oficiales del club ({selectedClubTeams.length})
                    </p>
                    <a
                      href={`https://www.fcf.cat/ca/clubs/${selectedClub?.CODCLUB || selectedClub?.CODIGO_CLUB_REAL || '15788'}`}
                      target="_blank"
                      rel="noreferrer"
                      className="text-xs text-amber-400 hover:text-amber-300 font-bold inline-flex items-center gap-1"
                    >
                      <span>Ver todos en fcf.cat</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                  {selectedClubTeams.length > 0 ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                      {selectedClubTeams.map((eq: any, eIdx: number) => {
                        const eqName = eq.nombre || eq.name || eq.NOMBRE || 'Equipo';
                        const eqCat = eq.categoria_nombre || eq.categoria || eq.division || eq.CATEGORIA || 'Categoría FCF';
                        const eqCode = eq.codequipo || eq.id || '';
                        const clubCode = selectedClub?.CODCLUB || selectedClub?.CODIGO_CLUB_REAL || '15788';
                        const teamUrl = eqCode ? `https://www.fcf.cat/ca/clubs/${clubCode}/equips/${eqCode}` : `https://www.fcf.cat/ca/clubs/${clubCode}`;

                        return (
                          <div
                            key={`club_team_card_${eqCode || eIdx}_${eIdx}`}
                            className="p-3.5 rounded-2xl bg-zinc-900/80 border border-zinc-800 hover:border-amber-500/30 transition-all flex flex-col justify-between gap-2.5 group"
                          >
                            <div className="space-y-1">
                              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-zinc-800 text-amber-400 border border-white/5 inline-block">
                                {eqCat}
                              </span>
                              <h4 className="text-xs font-black text-white group-hover:text-amber-300 transition-colors">
                                {eqName}
                              </h4>
                            </div>

                            <div className="flex items-center justify-between pt-1 border-t border-white/5">
                              <a
                                href={teamUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="text-[10px] font-bold text-zinc-400 hover:text-white inline-flex items-center gap-1"
                              >
                                <span>Ficha FCF</span>
                                <ExternalLink className="w-2.5 h-2.5" />
                              </a>
                              {eqCode && (
                                <div className="flex items-center gap-1.5">
                                  <span className="text-[9px] font-mono text-zinc-500">
                                    #{eqCode}
                                  </span>
                                  {onUpdateTeamLocation && (
                                    <button
                                      type="button"
                                      onClick={async () => {
                                        const clubIdVal = selectedClub?.CODCLUB || selectedClub?.CODIGO_CLUB_REAL || team.fcfClubId || team.fcfClubCode || '';
                                        const letterMatch = eqName.match(/\s+([A-Z])$/i);
                                        const eqLetter = eq.letra || eq.letter || (letterMatch ? letterMatch[1].toUpperCase() : undefined);
                                        await onUpdateTeamLocation(team.id, {
                                          fcfClubId: clubIdVal,
                                          fcfClubCode: clubIdVal,
                                          fcfTeamId: eqCode,
                                          codequipo: eqCode,
                                          category: eqCat || team.category,
                                          division: eq.division || eq.compName || eqCat || team.division,
                                          letter: eqLetter || team.letter,
                                          season: eq.seasonYear || team.season,
                                          venue: selectedCamp?.nombre || team.venue,
                                          streetAddress: selectedCamp?.direccion || team.streetAddress,
                                          city: selectedCamp?.localidad || team.city,
                                          postalCode: selectedCamp?.codigo_postal || team.postalCode,
                                          province: selectedCamp?.provincia || team.province,
                                          latitude: selectedCamp?.latitud ? parseFloat(selectedCamp.latitud) : team.latitude,
                                          longitude: selectedCamp?.longitud ? parseFloat(selectedCamp.longitud) : team.longitude,
                                          coordinates: selectedCamp?.latitud && selectedCamp?.longitud ? `${parseFloat(selectedCamp.latitud).toFixed(5)}, ${parseFloat(selectedCamp.longitud).toFixed(5)}` : team.coordinates,
                                          googleMapsUrl: selectedCamp?.latitud && selectedCamp?.longitud ? `https://www.google.com/maps?q=${selectedCamp.latitud},${selectedCamp.longitud}` : team.googleMapsUrl
                                        });
                                        setHasAppliedLocation(true);
                                        setTimeout(() => setHasAppliedLocation(false), 3000);
                                      }}
                                      className={cn(
                                        "px-2 py-0.5 rounded text-[10px] font-bold border transition-all cursor-pointer active:scale-95",
                                        String(team.fcfTeamId || team.codequipo) === String(eqCode)
                                          ? "bg-amber-500 text-zinc-950 border-amber-400 font-black"
                                          : "bg-zinc-800 hover:bg-zinc-700 text-zinc-300 border-zinc-700"
                                      )}
                                    >
                                      {String(team.fcfTeamId || team.codequipo) === String(eqCode) ? '✓ Vinculado' : 'Vincular'}
                                    </button>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="p-10 rounded-3xl bg-zinc-900/40 border border-zinc-800 text-center text-zinc-500">
                      <Layers className="w-10 h-10 text-zinc-700 mx-auto mb-2" />
                      <p className="text-sm font-bold text-zinc-400">No se encontraron equipos federados listados para este club</p>
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
