import React from 'react';
import {
  Users,
  User,
  Trophy,
  Award,
  Play,
  Square,
  Star,
  Clock,
  Timer,
  ArrowLeftRight,
  History,
  MapPin,
  Calendar,
  Activity,
  RotateCcw,
  Shield,
  Flag,
  AlertTriangle,
  Target,
  Info,
  Flame,
  Heart,
  Sword,
  Zap,
  ZapOff,
  XCircle,
  CheckCircle,
  Megaphone,
  Triangle,
  Footprints,
  UserPlus,
  UserMinus,
  ClipboardList,
  MessageSquare,
  Download,
  Circle,
  Disc,
  RectangleVertical,
  CircleDot,
  ArrowRightLeft,
  Undo2,
  Ban,
  Stethoscope,
  UserX,
  Share2,
} from 'lucide-react';
import { SoccerBallIcon } from '../components/SoccerBallIcon';
import {
  Competition,
  Match,
  PLAYER_STATUS_LABELS,
  Player,
  PlayerStatus,
  Team,
  doesTeamMatchCategory,
  getCleanClubName,
  toCanonicalTeamCategory,
} from '../types';
import { formatFcfLogoUrl, formatFcfShieldUrl, FCF_ALL_CATALAN_CLUBS } from './fcfLookup';
import { resolveTeamSeason } from './loanRules';
import { resolveValidFcfId } from './playerDeduplication';
import { arePlaceholderKits, normalizeAndSortFcfKits, resolveTeamKitsForEdit } from './kitUtils';
import { arePlayersMatchingByNameAndSurname, isClubTokenMatch, isSafeTeamMatch } from './teamDeduplication';

export const normalizeTeamStr = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/^(ce|cf|fs|ae|cd|cp|atletic|club|ue|uef|cfs|efs|ae|cd|cp|cfs|efs|club|ue)\s+/i, '')
    .replace(/,\s*(ce|cf|fs|ae|cd|cp|cfs|efs|club|ue)$/i, '')
    .replace(/[^a-z0-9]/g, '');

export const getTeamFilterCategoryLabel = (team: Team): string => {
  if (!team.category || !team.category.trim()) return 'Sin categoría';
  return toCanonicalTeamCategory(team.category.trim()) || team.category.trim();
};

export const doesTeamMatchFilterCategory = (team: Team, targetCategory: string): boolean => {
  if (!targetCategory || targetCategory === 'Todas') return true;
  if (targetCategory === 'Sin categoría') return !team.category || !team.category.trim();
  const teamLabel = getTeamFilterCategoryLabel(team);
  if (teamLabel.toLowerCase() === targetCategory.toLowerCase()) return true;
  return doesTeamMatchCategory(team, targetCategory);
};

export const AVAILABLE_ICONS: Record<string, any> = {
  Trophy, Award, AlertTriangle, Activity, Target, ArrowLeftRight, Clock, Timer,
  Play, Flag, Square, User, Users, Zap, Flame, Star, Heart, Shield, Sword,
  ZapOff, XCircle, CheckCircle, Info,
  Ball: SoccerBallIcon, BallDot: CircleDot, Card: RectangleVertical, Whistle: Megaphone, Cone: Triangle, Steps: Footprints,
  Team: Users, SubIn: UserPlus, SubOut: UserMinus, Location: MapPin,
  Calendar, History, Tactics: ClipboardList, Notes: MessageSquare,
  Export: Download, Circle, Disc
};

export const renderPlayerStatusIcon = (iconName: string, className = 'w-3.5 h-3.5') => {
  switch (iconName) {
    case 'Users': return <Users className={className} />;
    case 'ArrowRightLeft': return <ArrowRightLeft className={className} />;
    case 'Clock': return <Clock className={className} />;
    case 'Undo2': return <Undo2 className={className} />;
    case 'RotateCcw': return <RotateCcw className={className} />;
    case 'Share2': return <Share2 className={className} />;
    case 'Ban': return <Ban className={className} />;
    case 'Stethoscope': return <Stethoscope className={className} />;
    case 'UserX': return <UserX className={className} />;
    default: return <Users className={className} />;
  }
};

export const getPlayerFallbackFcfId = (player?: { id?: string; idFcf?: string; name?: string; number?: number }): string => {
  return resolveValidFcfId(player?.idFcf || player?.id, player?.name);
};

export const getPlayerStatusText = (statusKey: PlayerStatus | string, t: (k: any) => string) => {
  if (statusKey === 'squad') return t('status_squad' as any) || t('squad' as any) || 'Plantilla';
  if (statusKey === 'loan_season') return t('seasonalLoan' as any) || t('loan_season' as any) || 'Cesión Temporada';
  if (statusKey === 'loan_temporary') return t('sporadicLoan' as any) || t('loan_temporary' as any) || 'Cesión Puntual';
  if (statusKey === 'return_available') return t('status_return_available' as any) || 'Devolución disponible';
  if (statusKey === 'loan_available') return t('status_loan_available' as any) || 'Cesión Disponible';
  if (statusKey === 'uncalled') return t('status_uncalled' as any) || t('uncalled' as any) || 'Desconvocado';
  if (statusKey === 'injured') return t('status_injured' as any) || t('injured' as any) || 'Lesionado';
  if (statusKey === 'dropped') return t('status_dropped' as any) || t('dropped' as any) || 'Baja';
  return (PLAYER_STATUS_LABELS as any)[statusKey]?.label || statusKey;
};

const _activeLoanPlayersCache = new WeakMap<Player[], Player[]>();
const getActiveLoanPlayers = (allPlayers: Player[]): Player[] => {
  let cached = _activeLoanPlayersCache.get(allPlayers);
  if (cached) return cached;
  cached = allPlayers.filter(p => p.status === 'loan_season' || p.status === 'loan_temporary');
  _activeLoanPlayersCache.set(allPlayers, cached);
  return cached;
};

export const isPlayerActivelyLoanedOutFromTeam = (
  player: Player,
  teamId: string,
  allPlayers: Player[],
  teams: Team[] = [],
  competitions: Competition[] = [],
  matches: Match[] = []
): boolean => {
  if (!player || !teamId) return false;
  if (player.id.startsWith('origin_virtual_')) return true;

  const originTeam = teams.length > 0 ? teams.find(t => t.id === teamId) : undefined;
  const originSeason = originTeam ? resolveTeamSeason(originTeam, competitions, matches) : '';

  if (player.teamId !== teamId && player.originalTeamId === teamId && (player.status === 'loan_season' || player.status === 'loan_temporary')) {
    if (originSeason && teams.length > 0) {
      const curTeam = teams.find(t => t.id === player.teamId);
      if (curTeam && resolveTeamSeason(curTeam, competitions, matches) !== originSeason) {
        return false;
      }
    }
    return true;
  }

  const loanRecords = getActiveLoanPlayers(allPlayers);
  for (let i = 0; i < loanRecords.length; i++) {
    const otherP = loanRecords[i];
    if (otherP.id === player.id) continue;
    if (otherP.teamId === teamId) continue;

    if (originSeason && teams.length > 0) {
      const otherTeam = teams.find(t => t.id === otherP.teamId);
      if (otherTeam && resolveTeamSeason(otherTeam, competitions, matches) !== originSeason) {
        continue;
      }
    }

    const isSamePerson = (
      arePlayersMatchingByNameAndSurname(player, otherP) ||
      Boolean(player.idFcf && otherP.idFcf && !player.idFcf.startsWith('FCF-') && player.idFcf.trim() === otherP.idFcf.trim())
    );

    if (!isSamePerson) continue;

    if (otherP.originalTeamId === teamId || otherP.seasonalTeamId === teamId || !otherP.originalTeamId) return true;
  }
  return false;
};

export const findActiveLoanCounterpart = (
  player: Player,
  teamId: string,
  allPlayers: Player[],
  teams: Team[] = [],
  competitions: Competition[] = [],
  matches: Match[] = []
): Player | undefined => {
  if (!player || !teamId) return undefined;
  const originTeam = teams.length > 0 ? teams.find(t => t.id === teamId) : undefined;
  const originSeason = originTeam ? resolveTeamSeason(originTeam, competitions, matches) : '';

  const loanRecords = getActiveLoanPlayers(allPlayers);
  const candidates = loanRecords.filter(otherP => {
    if (otherP.id === player.id) return false;
    if (otherP.teamId === teamId) return false;

    if (originSeason && teams.length > 0) {
      const otherTeam = teams.find(t => t.id === otherP.teamId);
      if (otherTeam && resolveTeamSeason(otherTeam, competitions, matches) !== originSeason) {
        return false;
      }
    }

    const isSamePerson = (
      arePlayersMatchingByNameAndSurname(player, otherP) ||
      Boolean(player.idFcf && otherP.idFcf && !player.idFcf.startsWith('FCF-') && player.idFcf.trim() === otherP.idFcf.trim())
    );

    if (!isSamePerson) return false;
    return otherP.originalTeamId === teamId || otherP.seasonalTeamId === teamId || !otherP.originalTeamId;
  });
  return candidates.find(c => c.status === 'loan_temporary') || candidates.find(c => c.status === 'loan_season') || candidates[0];
};

export interface FcfIdResolutionData {
  fcfClubId?: string;
  fcfClubCode?: string;
  fcfTeamId?: string;
  codequipo?: string;
  fcfGroupId?: string;
  grupId?: string;
  fcfCompetitionId?: string;
  competicioId?: string;
  logoUrl?: string;
  primaryColor?: string;
  secondaryColor?: string;
  kits?: any[];
  venue?: string;
  city?: string;
  streetAddress?: string;
  latitude?: number;
  longitude?: number;
}

export function extractTeamLetter(name: string): string | undefined {
  if (!name) return undefined;
  const m = name.match(/["']?([A-Fa-f])["']?\s*$/);
  return m ? m[1].toUpperCase() : undefined;
}

export function areTeamsMatching(name1: string, name2: string, code1?: string, code2?: string): boolean {
  if (code1 && code2) return String(code1) === String(code2);
  const norm1 = normalizeTeamStr(name1);
  const norm2 = normalizeTeamStr(name2);
  if (!norm1 || !norm2) return false;
  if (norm1 === norm2) return true;
  return isSafeTeamMatch(name1, name2, code1, code2);
}

export function resolveRivalFcfIdentifiers(
  teamName: string,
  providedData?: FcfIdResolutionData,
  standings?: any[],
  matches?: any[],
  competitionKits?: any[]
) {
  const cleanName = getCleanClubName(teamName || '').trim();

  // 1. Direct inputs
  let clubCode = providedData?.fcfClubCode || providedData?.fcfClubId;
  let teamCode = providedData?.codequipo || providedData?.fcfTeamId;
  let groupId = providedData?.fcfGroupId || providedData?.grupId;
  let compId = providedData?.fcfCompetitionId || providedData?.competicioId;
  let logoUrl = providedData?.logoUrl;
  let primaryColor = providedData?.primaryColor;
  let secondaryColor = providedData?.secondaryColor;
  let kits = providedData?.kits;
  let venue = providedData?.venue;
  let city = providedData?.city;
  let streetAddress = providedData?.streetAddress;
  let latitude = providedData?.latitude;
  let longitude = providedData?.longitude;

  // 1.b Competition Kits lookup
  if ((!kits || kits.length === 0 || arePlaceholderKits(kits)) && Array.isArray(competitionKits) && competitionKits.length > 0) {
    const matchedKits = competitionKits.filter((k: any) =>
      (teamCode && (String(k.CODEQUIPO) === String(teamCode) || String(k.codequipo) === String(teamCode) || String(k.teamId || '') === String(teamCode))) ||
      (k.NOMBRE_EQUIPO && areTeamsMatching(teamName, k.NOMBRE_EQUIPO, teamCode, k.CODEQUIPO)) ||
      (k.EQUIPO && areTeamsMatching(teamName, k.EQUIPO, teamCode, k.CODEQUIPO))
    );
    if (matchedKits.length > 0) {
      kits = normalizeAndSortFcfKits(matchedKits);
    }
  }

  // 2. Standings lookup
  let matchedStandingsRow: any = null;
  if (Array.isArray(standings) && standings.length > 0) {
    matchedStandingsRow = standings.find((s: any) => {
      const sName = (s.team?.name || s.nombre || s.name || s.EQUIPO || s.equipo || '').trim();
      const sTeamCode = String(s.teamCode || s.codequipo || s.team?.id || s.id || '').trim();
      if (teamCode && sTeamCode) return sTeamCode === String(teamCode);
      return isSafeTeamMatch(teamName, sName, teamCode, sTeamCode);
    });

    if (matchedStandingsRow) {
      const st = matchedStandingsRow;
      if (!teamCode) teamCode = String(st.teamCode || st.codequipo || st.team?.id || st.id || '').trim() || undefined;
      if (!clubCode) clubCode = String(st.clubId || st.codClub || st.codclub || st.fcfClubCode || st.team?.clubId || st.team?.codClub || '').trim() || undefined;
      const stShield = formatFcfShieldUrl(st.logoUrl || st.escudo || st.shield || st.team?.logoUrl || st.team?.escudo || st.team?.logo);
      if (!logoUrl || logoUrl.includes('default.png')) logoUrl = stShield;
      if (!primaryColor && st.primaryColor) primaryColor = st.primaryColor;
      if (!secondaryColor && st.secondaryColor) secondaryColor = st.secondaryColor;
      if ((!kits || kits.length === 0) && (st.kits || st.equipaciones)) kits = st.kits || st.equipaciones;
    }
  }

  // 3. Matches lookup
  if (Array.isArray(matches) && matches.length > 0) {
    const mMatch = matches.find((m: any) => {
      const hName = (m.homeTeamName || m.EQUIPO_CASA || m.equipo_casa || '').trim();
      const aName = (m.awayTeamName || m.EQUIPO_FUERA || m.equipo_fuera || '').trim();
      const hCode = String(m.homeTeamCode || m.CODEQUIPO_CASA || m.codequipo_casa || '').trim();
      const aCode = String(m.awayTeamCode || m.CODEQUIPO_FUERA || m.codequipo_fuera || '').trim();

      if (teamCode && (hCode === String(teamCode) || aCode === String(teamCode))) return true;
      return isSafeTeamMatch(teamName, hName, teamCode, hCode) || isSafeTeamMatch(teamName, aName, teamCode, aCode);
    });

    if (mMatch) {
      const hName = (mMatch.homeTeamName || mMatch.EQUIPO_CASA || mMatch.equipo_casa || '').trim();
      const hCode = String(mMatch.homeTeamCode || mMatch.CODEQUIPO_CASA || mMatch.codequipo_casa || '').trim();
      const isHome = Boolean((teamCode && hCode && hCode === String(teamCode)) || isSafeTeamMatch(teamName, hName, teamCode, hCode));
      if (isHome) {
        if (!teamCode) teamCode = String(mMatch.homeTeamCode || mMatch.CODEQUIPO_CASA || mMatch.codequipo_casa || '').trim() || undefined;
        if (!clubCode) clubCode = String(mMatch.homeClubCode || mMatch.CODCLUB_CASA || mMatch.codclub_casa || '').trim() || undefined;
        const mShield = formatFcfShieldUrl(mMatch.homeShield || mMatch.shieldA || mMatch.escudoCasa);
        if (!logoUrl || logoUrl.includes('default.png')) logoUrl = mShield;
      } else {
        if (!teamCode) teamCode = String(mMatch.awayTeamCode || mMatch.CODEQUIPO_FUERA || mMatch.codequipo_fuera || '').trim() || undefined;
        if (!clubCode) clubCode = String(mMatch.awayClubCode || mMatch.CODCLUB_FUERA || mMatch.codclub_fuera || '').trim() || undefined;
        const mShield = formatFcfShieldUrl(mMatch.awayShield || mMatch.shieldB || mMatch.escudoFuera);
        if (!logoUrl || logoUrl.includes('default.png')) logoUrl = mShield;
      }
    }
  }

  // 4. Catalog lookup (FCF_ALL_CATALAN_CLUBS)
  const catalogEntry = FCF_ALL_CATALAN_CLUBS.find(c => {
    if (clubCode && (c.fcfClubCode === clubCode || c.id === clubCode)) return true;
    if (!cleanName) return false;
    return isClubTokenMatch(teamName, c.name) || Boolean(c.shortName && isClubTokenMatch(teamName, c.shortName));
  });

  if (catalogEntry) {
    if (!clubCode) clubCode = catalogEntry.fcfClubCode || catalogEntry.id;
    if (!logoUrl || logoUrl.includes('default.png')) logoUrl = catalogEntry.logoUrl;
    if (!primaryColor && catalogEntry.primaryColor) primaryColor = catalogEntry.primaryColor;
    if (!secondaryColor && catalogEntry.secondaryColor) secondaryColor = catalogEntry.secondaryColor;
    if (!venue && catalogEntry.venue) venue = catalogEntry.venue;
    if (!city && catalogEntry.city) city = catalogEntry.city;
    if (!streetAddress && catalogEntry.streetAddress) streetAddress = catalogEntry.streetAddress;
    if (!latitude && catalogEntry.latitude) latitude = catalogEntry.latitude;
    if (!longitude && catalogEntry.longitude) longitude = catalogEntry.longitude;
  }

  // 5. Fallback shield resolution
  if (!logoUrl || logoUrl.includes('default.png')) {
    logoUrl = formatFcfShieldUrl(teamName) || (clubCode ? formatFcfLogoUrl(clubCode) : '');
  }

  // 6. Colors fallback
  if (!primaryColor || primaryColor === '#3b82f6') primaryColor = catalogEntry?.primaryColor || '#3b82f6';
  if (!secondaryColor || secondaryColor === '#1e293b') secondaryColor = catalogEntry?.secondaryColor || '#1e293b';

  // 7. Always resolve normalized 1ª & 2ª official kits!
  const rawKits = (kits && Array.isArray(kits) && kits.length > 0) ? normalizeAndSortFcfKits(kits) : [];
  const resolvedKits = resolveTeamKitsForEdit({
    name: teamName,
    primaryColor,
    secondaryColor,
    kits: rawKits
  } as any, true, null);

  const finalPrimary = resolvedKits[0]?.COLOR_CAMISETA1 || primaryColor;
  const finalSecondary = resolvedKits[0]?.COLOR_CAMISETA2 || resolvedKits[1]?.COLOR_CAMISETA1 || secondaryColor;

  return {
    fcfClubId: clubCode || undefined,
    fcfClubCode: clubCode || undefined,
    fcfTeamId: teamCode || undefined,
    codequipo: teamCode || undefined,
    fcfGroupId: groupId || undefined,
    grupId: groupId || undefined,
    fcfCompetitionId: compId || undefined,
    logoUrl: logoUrl || undefined,
    primaryColor: finalPrimary,
    secondaryColor: finalSecondary,
    kits: resolvedKits,
    venue: venue || undefined,
    city: city || undefined,
    streetAddress: streetAddress || undefined,
    latitude: latitude || undefined,
    longitude: longitude || undefined,
  };
}
