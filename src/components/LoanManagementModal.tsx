import React, { useState, useMemo, useEffect, useRef } from 'react';
import { Player, Team, PLAYER_STATUS_LABELS, getTeamFullLabel, PlayerStatus, POSITION_LABELS, PlayerPosition, normalizePlayerPosition, isPlayerInjured } from '../types';
import { isPlayerActivelyLoanedOutFromTeam } from '../lib/appViewHelpers';
import { 
  User, 
  Shield, 
  Undo2, 
  Users, 
  ArrowRightLeft, 
  Clock, 
  Plus, 
  Zap, 
  X, 
  Check, 
  ArrowRight, 
  Sparkles, 
  RefreshCw, 
  Search, 
  Share2, 
  Ban, 
  CheckCircle2,
  Layers,
  Edit2,
  Calendar,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  ArrowDown,
  Upload,
  Camera,
  Trash2,
  Stethoscope
} from 'lucide-react';
import { Competition, ClubProfile, Match } from '../types';
import { cn } from '../lib/utils';
import { PlayerAvatar } from './PlayerAvatar';
import { ImageCropModal } from './ImageCropModal';
import { downscaleImageBeforeCrop } from '../lib/cropUtils';
import { generatePlayerDeduplicationKey, arePlayersMatchingByNameAndSurname } from '../lib/teamDeduplication';
import { validateLoanEligibility, resolveTeamSeason, resolveTeamCategoryInfo, resolvePlayerOriginTeam, isTeamInMyClub, getLoanBlockedShortLabel, resolveEffectivePlayerGender, hasExplicitPlayerGender, isMixedOriginFemalePlayer, LoanEligibilityResult } from '../lib/loanRules';

interface LoanManagementModalProps {
  isOpen: boolean;
  onClose: () => void;
  players: Player[];
  teams: Team[];
  competitions?: Competition[];
  matches?: Match[];
  clubProfile?: ClubProfile | null;
  onLoanPlayer: (
    playerIds: string[], 
    targetTeamId: string, 
    loanType: 'sporadic' | 'seasonal', 
    startDate?: string, 
    endDate?: string, 
    mergeMapping?: Record<string, string>
  ) => Promise<void>;
  onReturnPlayer: (playerId: string, targetReturnTeamId?: string) => Promise<void>;
  onBulkReturnPlayers?: (playerIds: string[]) => Promise<void>;
  onUpdatePlayer?: (player: Player) => Promise<void>;
  onUpdateLinkedPlayersBatch?: (players: Player[]) => Promise<void>;
  onSyncLoans?: () => Promise<void>;
  t: (key: any) => string;
  initialTargetTeamId?: string;
}

export const LoanManagementModal: React.FC<LoanManagementModalProps> = ({
  isOpen,
  onClose,
  players,
  teams,
  competitions = [],
  matches = [],
  clubProfile = null,
  onLoanPlayer,
  onReturnPlayer,
  onBulkReturnPlayers,
  onUpdatePlayer,
  onUpdateLinkedPlayersBatch,
  onSyncLoans,
  t,
  initialTargetTeamId
}) => {
  const [activeTab, setActiveTab] = useState<'manage' | 'create'>(initialTargetTeamId ? 'create' : 'manage');
  const [manageFilterTeamId, setManageFilterTeamId] = useState<string>('ALL');
  const [manageStatusFilter, setManageStatusFilter] = useState<'ALL' | 'SPORADIC' | 'SEASONAL' | 'AVAILABLE'>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isConfirmBulkReturnOpen, setIsConfirmBulkReturnOpen] = useState<boolean>(false);
  const [bulkReturnProgress, setBulkReturnProgress] = useState<{ current: number; total: number } | null>(null);

  // Create Loan State
  const [sourceTeamFilter, setSourceTeamFilter] = useState<string>('ALL');
  const [createSearchQuery, setCreateSearchQuery] = useState<string>('');
  const [isStep1Collapsed, setIsStep1Collapsed] = useState<boolean>(false);
  const [showNormativa, setShowNormativa] = useState<boolean>(false);
  const [selectedPlayerIds, setSelectedPlayerIds] = useState<string[]>([]);
  const [targetTeamId, setTargetTeamId] = useState<string>(initialTargetTeamId || '');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [loanType, setLoanType] = useState<'sporadic' | 'seasonal'>('sporadic');
  const [mergeMapping, setMergeMapping] = useState<Record<string, string>>({});
  const [pendingLoanActivation, setPendingLoanActivation] = useState<{ playerRecord: Player, teamId: string } | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const step2Ref = useRef<HTMLDivElement | null>(null);

  // Edit Loan Player State
  const [editingPlayer, setEditingPlayer] = useState<Player | null>(null);
  const [editStatus, setEditStatus] = useState<PlayerStatus>('squad');
  const [editOriginalTeamId, setEditOriginalTeamId] = useState<string>('');
  const [editTeamId, setEditTeamId] = useState<string>('');
  const [editStartDate, setEditStartDate] = useState<string>('');
  const [editEndDate, setEditEndDate] = useState<string>('');
  const [editNumber, setEditNumber] = useState<number>(0);
  const [editIsInjured, setEditIsInjured] = useState<boolean>(false);
  const [editGender, setEditGender] = useState<'M' | 'F'>('M');
  const [editInitialGender, setEditInitialGender] = useState<'M' | 'F'>('M');
  const [editPosition, setEditPosition] = useState<PlayerPosition>('LIBRE');
  const [editPhotoUrl, setEditPhotoUrl] = useState<string>('');
  const [editCropSrc, setEditCropSrc] = useState<string | null>(null);
  const [isProcessingAvatar, setIsProcessingAvatar] = useState<boolean>(false);
  const [editLinkedRecords, setEditLinkedRecords] = useState<
    Array<{
      id: string;
      teamId: string;
      status: PlayerStatus;
      isOrigin: boolean;
      isPrimary: boolean;
      originalRecord: Player;
    }>
  >([]);
  const [editVirtualOriginStatus, setEditVirtualOriginStatus] = useState<PlayerStatus>('return_available');
  const [editValidationError, setEditValidationError] = useState<string | null>(null);

  const localTeams = useMemo(() => {
    return teams.filter(team => isTeamInMyClub(team, clubProfile));
  }, [teams, clubProfile]);

  // Group players across teams to show where loaned players appear and their statuses
  const loanGroups = useMemo(() => {
    const localPlayersList = players.filter(p => {
      const tm = teams.find(t => t.id === p.teamId);
      return tm && isTeamInMyClub(tm, clubProfile);
    });

    // Identify all players involved in any loan relationship or appearing in multiple local teams
    const byIdentity = new Map<string, Player[]>();

    for (const p of localPlayersList) {
      const tm = teams.find(t => t.id === p.teamId);
      const teamSeason = resolveTeamSeason(tm, competitions, matches);
      const fcfKey = p.idFcf && p.idFcf.trim() && !p.idFcf.startsWith('FCF-') ? `${teamSeason}::fcf_${p.idFcf.trim()}` : '';
      const nameKey = generatePlayerDeduplicationKey(p.name);
      const seasonNameKey = nameKey ? `${teamSeason}::name_${nameKey}` : '';

      // Find existing bucket by fcfKey or nameKey within the SAME season
      let matchedBucketKey: string | null = null;
      if (fcfKey && byIdentity.has(fcfKey)) {
        matchedBucketKey = fcfKey;
      } else if (seasonNameKey && byIdentity.has(seasonNameKey)) {
        matchedBucketKey = seasonNameKey;
      } else {
        // Also check inside buckets of the same season
        for (const [k, list] of byIdentity.entries()) {
          if (list.some(item => {
            const itemTm = teams.find(t => t.id === item.teamId);
            return resolveTeamSeason(itemTm, competitions, matches) === teamSeason && arePlayersMatchingByNameAndSurname(p, item);
          })) {
            matchedBucketKey = k;
            break;
          }
        }
      }

      const keyToUse = matchedBucketKey || fcfKey || seasonNameKey || `${teamSeason}::id_${p.id}`;
      if (!byIdentity.has(keyToUse)) {
        byIdentity.set(keyToUse, []);
      }
      byIdentity.get(keyToUse)!.push(p);
    }

    const items: Array<{
      key: string;
      primaryPlayer: Player;
      originTeam?: Team;
      seasonalLoanTeam?: Team;
      returnDestinationTeam?: Team;
      currentActiveTeam?: Team;
      isActiveLoan: boolean;
      isAvailableLoan: boolean;
      appearances: Array<{
        playerRecord: Player;
        team?: Team;
        status: PlayerStatus;
        isOrigin: boolean;
        isActiveHere: boolean;
        isSeasonalWaiting: boolean;
      }>;
    }> = [];

    for (const [key, records] of byIdentity.entries()) {
      const hasLoanStatus = records.some(r => 
        r.status === 'loan_season' || 
        r.status === 'loan_temporary' || 
        r.status === 'loan_available' ||
        (r.originalTeamId && r.originalTeamId !== r.teamId)
      );

      if (!hasLoanStatus) continue;

      // Prioritize temporary loan over seasonal loan so active chained loans target the temporary loan first
      const tempLoanRec = records.find(r => r.status === 'loan_temporary');
      const seasonLoanRec = records.find(r => r.status === 'loan_season');
      const activeLoanRec = tempLoanRec || seasonLoanRec;
      const squadRec = records.find(r => r.status === 'squad');
      const primaryPlayer = activeLoanRec || squadRec || records[0];

      // Determine origin team ID
      const originTeamId = activeLoanRec?.originalTeamId || 
        records.find(r => r.originalTeamId)?.originalTeamId || 
        squadRec?.teamId || 
        primaryPlayer.originalTeamId || 
        primaryPlayer.teamId;

      const originTeam = teams.find(t => t.id === originTeamId);

      // Determine intermediate seasonal loan team (if currently on temporary loan over a seasonal loan)
      const resolvedSeasonalTeamId = tempLoanRec
        ? (
            (tempLoanRec.seasonalTeamId && tempLoanRec.seasonalTeamId !== originTeamId && tempLoanRec.seasonalTeamId !== tempLoanRec.teamId
              ? tempLoanRec.seasonalTeamId
              : undefined) ||
            (seasonLoanRec && seasonLoanRec.teamId !== originTeamId && seasonLoanRec.teamId !== tempLoanRec.teamId
              ? seasonLoanRec.teamId
              : undefined)
          )
        : undefined;
      const seasonalLoanTeam = resolvedSeasonalTeamId ? teams.find(t => t.id === resolvedSeasonalTeamId) : undefined;
      const returnDestinationTeam = seasonalLoanTeam || originTeam;

      const currentActiveTeam = activeLoanRec 
        ? teams.find(t => t.id === activeLoanRec.teamId)
        : (squadRec ? teams.find(t => t.id === squadRec.teamId) : teams.find(t => t.id === primaryPlayer.teamId));

      const isActiveLoan = !!activeLoanRec || records.some(r => 
        (r.status === 'loan_season' || r.status === 'loan_temporary') && r.originalTeamId && r.originalTeamId !== r.teamId
      );
      const isAvailableLoan = !isActiveLoan && records.some(r => r.status === 'loan_available');

      // Build list of all teams where this player appears
      const appearancesMap = new Map<string, {
        playerRecord: Player;
        team?: Team;
        status: PlayerStatus;
        isOrigin: boolean;
        isActiveHere: boolean;
        isSeasonalWaiting: boolean;
      }>();

      for (const rec of records) {
        const tm = teams.find(t => t.id === rec.teamId);
        const isOrigin = rec.teamId === originTeamId;
        const isSeasonalWaiting = Boolean(
          isActiveLoan &&
          seasonalLoanTeam &&
          rec.teamId === seasonalLoanTeam.id &&
          activeLoanRec?.id !== rec.id
        );

        let st: PlayerStatus = rec.status || 'squad';
        if (isOrigin) {
          if (isActiveLoan) {
            st = 'return_available';
          } else if (st === 'loan_available') {
            st = 'squad';
          }
        } else if (isActiveLoan && activeLoanRec && rec.id !== activeLoanRec.id && !isSeasonalWaiting) {
          st = 'loan_available';
        }

        // Only the team where the player is currently playing is marked active
        const isActiveHere = isActiveLoan
          ? Boolean(activeLoanRec && rec.id === activeLoanRec.id)
          : st === 'squad';

        const existingApp = appearancesMap.get(rec.teamId);
        if (!existingApp || isActiveHere || (!existingApp.isActiveHere && rec.status === 'squad')) {
          appearancesMap.set(rec.teamId, {
            playerRecord: rec,
            team: tm,
            status: st,
            isOrigin,
            isActiveHere,
            isSeasonalWaiting
          });
        }
      }

      // If originTeam is not in appearancesMap (because player record moved teamId to targetTeamId), add virtual origin entry
      if (originTeamId && !appearancesMap.has(originTeamId) && originTeam) {
        appearancesMap.set(originTeamId, {
          playerRecord: primaryPlayer,
          team: originTeam,
          status: isActiveLoan ? 'return_available' : 'squad',
          isOrigin: true,
          isActiveHere: !isActiveLoan,
          isSeasonalWaiting: false
        });
      }

      const appearances = Array.from(appearancesMap.values()).sort((a, b) => {
        if (a.isOrigin && !b.isOrigin) return -1;
        if (!a.isOrigin && b.isOrigin) return 1;
        if (a.isSeasonalWaiting && !b.isSeasonalWaiting) return -1;
        if (!a.isSeasonalWaiting && b.isSeasonalWaiting) return 1;
        if (a.isActiveHere && !b.isActiveHere) return -1;
        if (!a.isActiveHere && b.isActiveHere) return 1;
        return (a.team?.name || '').localeCompare(b.team?.name || '');
      });

      items.push({
        key,
        primaryPlayer,
        originTeam,
        seasonalLoanTeam,
        returnDestinationTeam,
        currentActiveTeam,
        isActiveLoan,
        isAvailableLoan,
        appearances
      });
    }

    return items.sort((a, b) => {
      if (a.isActiveLoan && !b.isActiveLoan) return -1;
      if (!a.isActiveLoan && b.isActiveLoan) return 1;
      return a.primaryPlayer.name.localeCompare(b.primaryPlayer.name);
    });
  }, [players, teams, competitions, matches, clubProfile]);

  const baseFilteredLoanGroups = useMemo(() => {
    return loanGroups.filter(group => {
      if (manageFilterTeamId !== 'ALL') {
        const matchesTeam = group.originTeam?.id === manageFilterTeamId ||
          group.currentActiveTeam?.id === manageFilterTeamId ||
          group.appearances.some(a => a.team?.id === manageFilterTeamId);
        if (!matchesTeam) return false;
      }

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchName = group.primaryPlayer.name.toLowerCase().includes(q) ||
          (group.primaryPlayer.alias || '').toLowerCase().includes(q) ||
          String(group.primaryPlayer.number).includes(q) ||
          (group.primaryPlayer.idFcf || '').toLowerCase().includes(q);
        if (!matchName) return false;
      }

      return true;
    });
  }, [loanGroups, manageFilterTeamId, searchQuery]);

  const sporadicLoanGroups = useMemo(
    () => baseFilteredLoanGroups.filter(g => g.isActiveLoan && g.primaryPlayer.status !== 'loan_season'),
    [baseFilteredLoanGroups]
  );
  const seasonalLoanGroups = useMemo(
    () => baseFilteredLoanGroups.filter(g => g.isActiveLoan && g.primaryPlayer.status === 'loan_season'),
    [baseFilteredLoanGroups]
  );
  const inactiveLoanGroups = useMemo(
    () => baseFilteredLoanGroups.filter(g => !g.isActiveLoan),
    [baseFilteredLoanGroups]
  );

  const filteredLoanGroups = useMemo(() => {
    if (manageStatusFilter === 'SPORADIC') return sporadicLoanGroups;
    if (manageStatusFilter === 'SEASONAL') return seasonalLoanGroups;
    if (manageStatusFilter === 'AVAILABLE') return inactiveLoanGroups;
    return baseFilteredLoanGroups;
  }, [manageStatusFilter, baseFilteredLoanGroups, sporadicLoanGroups, seasonalLoanGroups, inactiveLoanGroups]);

  const activeLoanGroups = useMemo(
    () => filteredLoanGroups.filter(g => g.isActiveLoan),
    [filteredLoanGroups]
  );
  const visibleInactiveLoanGroups = useMemo(
    () => filteredLoanGroups.filter(g => !g.isActiveLoan),
    [filteredLoanGroups]
  );

  const handleStartEditLoan = (p: Player) => {
    setEditValidationError(null);
    setEditingPlayer(p);
    const resolvedOrigTeamId = p.originalTeamId || p.teamId || '';
    const resolvedStatus: PlayerStatus = p.status === 'injured'
      ? (p.originalTeamId && p.originalTeamId !== p.teamId ? 'loan_season' : 'squad')
      : (p.status || 'squad');
    setEditStatus(resolvedStatus);
    setEditOriginalTeamId(resolvedOrigTeamId);
    setEditTeamId(p.teamId || '');
    setEditStartDate(p.loanStartDate || '');
    setEditEndDate(p.loanEndDate || '');
    setEditNumber(p.number || 0);
    setEditPosition(normalizePlayerPosition(p.position));

    const editingTeamObj = teams.find((t) => t.id === p.teamId) || teams.find((t) => t.id === resolvedOrigTeamId);
    const resolvedGender = resolveEffectivePlayerGender(p, editingTeamObj, competitions);
    setEditGender(resolvedGender);
    setEditInitialGender(resolvedGender);
    const editingSeason = editingTeamObj ? resolveTeamSeason(editingTeamObj, competitions, matches) : '';

    const pFcf = (p.idFcf || '').trim();
    const hasRealPFcf = Boolean(pFcf && !pFcf.startsWith('FCF-'));
    const matchingRecords = players.filter((rec) => {
      if (rec.id === p.id) return true;
      const tm = teams.find((t) => t.id === rec.teamId);
      if (!tm || !isTeamInMyClub(tm, clubProfile)) return false;
      const recFcf = (rec.idFcf || '').trim();
      const sameRealFcf = hasRealPFcf && Boolean(recFcf && !recFcf.startsWith('FCF-') && recFcf === pFcf);
      if (!sameRealFcf && !arePlayersMatchingByNameAndSurname(p, rec)) return false;
      const explicitlyLinked =
        rec.originalTeamId === resolvedOrigTeamId ||
        p.originalTeamId === rec.teamId ||
        Boolean(p.originalTeamId && rec.originalTeamId === p.originalTeamId) ||
        rec.seasonalTeamId === resolvedOrigTeamId;
      if (explicitlyLinked && !tm.season) return true;
      if (editingSeason && resolveTeamSeason(tm, competitions, matches) !== editingSeason) return false;
      return true;
    });

    setEditIsInjured(isPlayerInjured(p) || matchingRecords.some((r) => isPlayerInjured(r)));

    const dedupMap = new Map<string, Player>();
    dedupMap.set(p.id, p);
    matchingRecords.forEach((rec) => {
      if (!dedupMap.has(rec.id)) dedupMap.set(rec.id, rec);
    });

    const linkedList = Array.from(dedupMap.values())
      .map((rec) => ({
        id: rec.id,
        teamId: rec.teamId,
        status: (rec.status === 'injured'
          ? (rec.originalTeamId && rec.originalTeamId !== rec.teamId ? 'loan_season' : 'squad')
          : (rec.status || 'squad')) as PlayerStatus,
        isOrigin: rec.teamId === resolvedOrigTeamId,
        isPrimary: rec.id === p.id,
        originalRecord: rec,
      }))
      .sort((a, b) => {
        if (a.isOrigin !== b.isOrigin) return a.isOrigin ? -1 : 1;
        if (a.isPrimary !== b.isPrimary) return a.isPrimary ? -1 : 1;
        const tmA = teams.find((t) => t.id === a.teamId)?.name || '';
        const tmB = teams.find((t) => t.id === b.teamId)?.name || '';
        return tmA.localeCompare(tmB);
      });

    setEditLinkedRecords(linkedList);
    setEditVirtualOriginStatus('return_available');
    setEditPhotoUrl(
      p.photoUrl ||
      linkedList.find((r) => r.originalRecord.photoUrl)?.originalRecord.photoUrl ||
      ''
    );
  };

  const handleEditAvatarFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsProcessingAvatar(true);
    try {
      const downscaled = await downscaleImageBeforeCrop(file, 800);
      setEditCropSrc(downscaled);
    } catch (err) {
      console.error('Error preparing avatar crop:', err);
      setEditValidationError('No se pudo cargar la imagen seleccionada.');
    } finally {
      setIsProcessingAvatar(false);
      e.target.value = '';
    }
  };

  const handleSaveLoanEdit = async () => {
    if (!editingPlayer) return;
    setEditValidationError(null);

    const isLoanState = (st: PlayerStatus) =>
      st === 'loan_season' || st === 'loan_temporary' || st === 'loan_available' || st === 'return_available';
    const effectiveTargetTeamId = editTeamId || editingPlayer.teamId;

    const hasExplicitEditGenderBefore = hasExplicitPlayerGender(editingPlayer) !== null;
    const shouldPersistEditGender = hasExplicitEditGenderBefore || editGender !== editInitialGender || editGender === 'F';
    const editGenderPatch: Partial<Player> = shouldPersistEditGender
      ? { gender: editGender, isFemenino: editGender === 'F' }
      : {};
    const editingPlayerWithGender: Player = {
      ...editingPlayer,
      gender: editGender,
      isFemenino: editGender === 'F'
    };

    if (isLoanState(editStatus) && editOriginalTeamId && effectiveTargetTeamId && editOriginalTeamId !== effectiveTargetTeamId && editStatus !== 'return_available') {
      const origTm = teams.find(tm => tm.id === editOriginalTeamId);
      const tgtTm = teams.find(tm => tm.id === effectiveTargetTeamId);
      const check = validateLoanEligibility(origTm, tgtTm, competitions, clubProfile, editingPlayerWithGender, matches);
      if (!check.allowed) {
        setEditValidationError(check.reason || 'Cesión no permitida según la normativa FCF.');
        return;
      }
    }

    // Validate all linked team statuses that represent cross-team loans
    for (const linked of editLinkedRecords) {
      if (linked.isPrimary) continue;
      if (
        (linked.status === 'loan_season' || linked.status === 'loan_temporary' || linked.status === 'loan_available') &&
        editOriginalTeamId &&
        linked.teamId !== editOriginalTeamId
      ) {
        const origTm = teams.find(tm => tm.id === editOriginalTeamId);
        const tgtTm = teams.find(tm => tm.id === linked.teamId);
        const linkedWithGender: Player = { ...linked.originalRecord, gender: editGender, isFemenino: editGender === 'F' };
        const check = validateLoanEligibility(origTm, tgtTm, competitions, clubProfile, linkedWithGender, matches);
        if (!check.allowed) {
          setEditValidationError(check.reason || 'Estado de cesión inválido en uno de los equipos vinculados.');
          return;
        }
      }
    }

    setIsSubmitting(true);
    try {
      const linkedSeasonTeamId = editLinkedRecords.find((r) => !r.isPrimary && r.status === 'loan_season')?.teamId;
      const isGlobalBaja = editStatus === 'dropped';
      const updatedPrimary: Player = {
        ...editingPlayer,
        ...editGenderPatch,
        status: editStatus,
        manuallyDropped: isGlobalBaja ? true : false,
        isInjured: isGlobalBaja ? false : editIsInjured,
        teamId: effectiveTargetTeamId,
        originalTeamId: isGlobalBaja && effectiveTargetTeamId === editOriginalTeamId ? undefined : (editOriginalTeamId || undefined),
        seasonalTeamId:
          isGlobalBaja
            ? undefined
            : editStatus === 'loan_season'
              ? effectiveTargetTeamId
              : editStatus === 'loan_temporary'
                ? (editingPlayer.seasonalTeamId || linkedSeasonTeamId)
                : undefined,
        destinationTeamId: isGlobalBaja ? undefined : editingPlayer.destinationTeamId,
        loanStartDate: editStartDate.trim() || undefined,
        loanEndDate: editEndDate.trim() || undefined,
        number: editNumber,
        position: editPosition,
        photoUrl: editPhotoUrl,
      };

      const updatedBatch: Player[] = [updatedPrimary];
      for (const linked of editLinkedRecords) {
        if (linked.isPrimary) continue;
        const effectiveLinkedStatus: PlayerStatus = isGlobalBaja ? 'dropped' : linked.status;
        const isLinkedDropped = effectiveLinkedStatus === 'dropped';
        updatedBatch.push({
          ...linked.originalRecord,
          ...editGenderPatch,
          status: effectiveLinkedStatus,
          manuallyDropped: isLinkedDropped ? true : false,
          isInjured: isGlobalBaja || isLinkedDropped ? false : editIsInjured,
          originalTeamId: isLinkedDropped && linked.teamId === editOriginalTeamId ? undefined : (editOriginalTeamId || linked.originalRecord.originalTeamId),
          seasonalTeamId:
            isLinkedDropped
              ? undefined
              : effectiveLinkedStatus === 'loan_season'
                ? linked.teamId
                : effectiveLinkedStatus === 'loan_temporary'
                  ? linked.originalRecord.seasonalTeamId
                  : undefined,
          destinationTeamId: isLinkedDropped ? undefined : linked.originalRecord.destinationTeamId,
          photoUrl: editPhotoUrl,
        });
      }

      const hasOriginPhysicalRecord = updatedBatch.some((r) => r.teamId === editOriginalTeamId);
      if (
        !hasOriginPhysicalRecord &&
        editOriginalTeamId &&
        editOriginalTeamId !== effectiveTargetTeamId &&
        (editStatus === 'loan_season' || editStatus === 'loan_temporary')
      ) {
        const newOriginId = 'p_' + Math.random().toString(36).substr(2, 9);
        updatedBatch.push({
          ...updatedPrimary,
          id: newOriginId,
          teamId: editOriginalTeamId,
          originalTeamId: editOriginalTeamId,
          seasonalTeamId: undefined,
          status: editVirtualOriginStatus,
          isInjured: editIsInjured,
          stats: { goals: 0, assists: 0, yellowCards: 0, redCards: 0, fouls: 0, minutesPlayed: 0, matchesPlayed: 0 },
        });
      }

      if (onUpdateLinkedPlayersBatch) {
        await onUpdateLinkedPlayersBatch(updatedBatch);
      } else if (onUpdatePlayer) {
        for (const rec of updatedBatch) {
          await onUpdatePlayer(rec);
        }
      }
      setEditingPlayer(null);
      setEditCropSrc(null);
    } catch (err) {
      console.error('Error saving loan edit:', err);
      setEditValidationError('Error al guardar los cambios.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const initialTargetTeam = initialTargetTeamId ? teams.find(tm => tm.id === initialTargetTeamId) : undefined;

  const selectedOriginAnchorTeam = selectedPlayerIds.length > 0
    ? (() => {
        const firstP = players.find(p => p.id === selectedPlayerIds[0]);
        return firstP ? resolvePlayerOriginTeam(firstP, teams) : undefined;
      })()
    : undefined;
  const selectedOriginSeason = selectedOriginAnchorTeam ? resolveTeamSeason(selectedOriginAnchorTeam, competitions, matches) : null;

  const handleTogglePlayer = (playerId: string) => {
    setValidationError(null);
    const candidateP = players.find(p => p.id === playerId);
    const candidateOrigin = candidateP ? resolvePlayerOriginTeam(candidateP, teams) : undefined;

    if (initialTargetTeam && candidateOrigin) {
      const check = validateLoanEligibility(candidateOrigin, initialTargetTeam, competitions, clubProfile, candidateP, matches);
      if (!check.allowed) {
        setValidationError(check.reason || 'Este jugador no cumple la normativa FCF para ser cedido a este equipo.');
        return;
      }
    }

    setSelectedPlayerIds(prev => {
      const isSelected = prev.includes(playerId);
      if (isSelected) {
        const next = prev.filter(id => id !== playerId);
        if (next.length === 0 && !initialTargetTeamId) {
          setTargetTeamId('');
        }
        return next;
      } else {
        if (prev.length > 0 && selectedOriginSeason && candidateOrigin) {
          const candSeason = resolveTeamSeason(candidateOrigin, competitions, matches);
          if (candSeason !== selectedOriginSeason) {
            setValidationError(`Todos los jugadores seleccionados deben pertenecer a la misma temporada (${selectedOriginSeason}).`);
            return prev;
          }
        }
        const next = [...prev, playerId];
        if (initialTargetTeamId) {
          setTargetTeamId(initialTargetTeamId);
        }
        return next;
      }
    });
  };

  const createLocalTeams = localTeams.filter(team => {
    if (!initialTargetTeam) return true;
    if (team.id === initialTargetTeam.id) return false;
    if (validateLoanEligibility(team, initialTargetTeam, competitions, clubProfile, null, matches).allowed) return true;
    return players.some(p => {
      if (p.id.startsWith('origin_virtual_') || p.status === 'loan_available' || p.status === 'dropped') return false;
      if (p.teamId !== team.id && p.originalTeamId !== team.id) return false;
      const pOrigin = resolvePlayerOriginTeam(p, teams) || team;
      return validateLoanEligibility(pOrigin, initialTargetTeam, competitions, clubProfile, p, matches).allowed;
    });
  });

  const selectablePlayers = useMemo(() => {
    const localPlayersList = players.filter(p => {
      const tm = teams.find(t => t.id === p.teamId);
      return tm && isTeamInMyClub(tm, clubProfile);
    });

    // Group player records by physical person identity (FCF ID or name & surname)
    const byIdentity = new Map<string, Player[]>();

    for (const p of localPlayersList) {
      if (p.id.startsWith('origin_virtual_')) continue;
      if (p.status === 'loan_available' || p.status === 'dropped') continue;

      const tm = teams.find(t => t.id === p.teamId);
      const teamSeason = resolveTeamSeason(tm, competitions, matches);
      const fcfKey = p.idFcf && p.idFcf.trim() && !p.idFcf.startsWith('FCF-') ? `${teamSeason}::fcf_${p.idFcf.trim()}` : '';
      const nameKey = generatePlayerDeduplicationKey(p.name);
      const seasonNameKey = nameKey ? `${teamSeason}::name_${nameKey}` : '';

      let matchedBucketKey: string | null = null;
      if (fcfKey && byIdentity.has(fcfKey)) {
        matchedBucketKey = fcfKey;
      } else if (seasonNameKey && byIdentity.has(seasonNameKey)) {
        matchedBucketKey = seasonNameKey;
      } else {
        for (const [k, list] of byIdentity.entries()) {
          if (list.some(item => {
            const itemTm = teams.find(t => t.id === item.teamId);
            return resolveTeamSeason(itemTm, competitions, matches) === teamSeason && arePlayersMatchingByNameAndSurname(p, item);
          })) {
            matchedBucketKey = k;
            break;
          }
        }
      }

      const keyToUse = matchedBucketKey || fcfKey || seasonNameKey || `${teamSeason}::id_${p.id}`;
      if (!byIdentity.has(keyToUse)) {
        byIdentity.set(keyToUse, []);
      }
      byIdentity.get(keyToUse)!.push(p);
    }

    const uniquePeople: Player[] = [];

    for (const records of byIdentity.values()) {
      if (records.length === 0) continue;

      // Choose single primary/canonical record for this physical person:
      // If currently on active loan (temporary or seasonal), prefer that current playing record so chaining a sporadic loan preserves seasonalTeamId
      const tempLoanRec = records.find(r => r.status === 'loan_temporary');
      const seasonLoanRec = records.find(r => r.status === 'loan_season');
      const squadRec = records.find(r => r.status === 'squad' && (!r.originalTeamId || r.originalTeamId === r.teamId));
      const originRec = records.find(r => (!r.originalTeamId || r.originalTeamId === r.teamId));

      const primaryRecord = tempLoanRec || seasonLoanRec || squadRec || originRec || records[0];
      const personHomeTeamId = primaryRecord.originalTeamId || primaryRecord.teamId;
      const personOriginTeam = teams.find(t => t.id === personHomeTeamId) || teams.find(t => t.id === primaryRecord.teamId);

      // Skip if player currently belongs to initialTargetTeamId or is ineligible under FCF rules
      if (initialTargetTeam) {
        if (primaryRecord.teamId === initialTargetTeam.id || personHomeTeamId === initialTargetTeam.id) {
          continue;
        }
        if (!personOriginTeam || !validateLoanEligibility(personOriginTeam, initialTargetTeam, competitions, clubProfile, primaryRecord, matches).allowed) {
          continue;
        }
      }

      // Filter by sourceTeamFilter
      if (sourceTeamFilter !== 'ALL') {
        const matchesSourceFilter = personHomeTeamId === sourceTeamFilter || primaryRecord.teamId === sourceTeamFilter;
        if (!matchesSourceFilter) continue;
      }

      uniquePeople.push(primaryRecord);
    }

    return uniquePeople.sort((a, b) => (a.number - b.number) || a.name.localeCompare(b.name));
  }, [players, teams, sourceTeamFilter, initialTargetTeamId, competitions, matches, clubProfile]);

  const selectedPlayers = players.filter(p => selectedPlayerIds.includes(p.id));
  const selectedTargetTeam = teams.find(t => t.id === targetTeamId);

  // Target teams filtered strictly to SAME SEASON, with FCF category rank & gender eligibility
  const candidateTargetTeams = selectedPlayers.length > 0
    ? localTeams
        .filter(team => {
          const isCurrentOrOrigin = selectedPlayers.some(p => p.teamId === team.id || p.originalTeamId === team.id || p.seasonalTeamId === team.id);
          if (isCurrentOrOrigin) return false;
          const targetSeason = resolveTeamSeason(team, competitions, matches);
          return selectedOriginSeason ? targetSeason === selectedOriginSeason : true;
        })
        .map(team => {
          let blockedResult: LoanEligibilityResult | null = null;
          for (const sp of selectedPlayers) {
            const origTeam = resolvePlayerOriginTeam(sp, teams);
            const check = validateLoanEligibility(origTeam, team, competitions, clubProfile, sp, matches);
            if (!check.allowed) {
              blockedResult = check;
              break;
            }
          }
          return { team, blockedReason: blockedResult?.reason || null, blockedResult };
        })
    : localTeams.map(team => ({ team, blockedReason: null as string | null, blockedResult: null as LoanEligibilityResult | null }));

  const targetTeamPlayers = targetTeamId ? players.filter(p => p.teamId === targetTeamId) : [];

  const normalizeStr = (s?: string) => (s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
  const getCleanNameKey = (s?: string) => normalizeStr(s).replace(/[^a-z0-9]/g, '');

  const getProbableMatch = (sourceP: Player, targetList: Player[]): Player | null => {
    if (!sourceP || !targetList || targetList.length === 0) return null;
    return targetList.find(tp => tp.id !== sourceP.id && arePlayersMatchingByNameAndSurname(sourceP, tp)) || null;
  };

  // Automatically link for fusion whenever target team and source players are selected
  // Crucially, never discard fusion based on dorsal; always merge when name and surname match
  useEffect(() => {
    if (!isOpen || !targetTeamId || selectedPlayerIds.length === 0) return;
    const targetPlayers = players.filter(p => p.teamId === targetTeamId);
    if (targetPlayers.length === 0) return;

    setMergeMapping(prev => {
      let changed = false;
      const updated = { ...prev };
      for (const pId of selectedPlayerIds) {
        if (!updated[pId]) {
          const sourceP = players.find(p => p.id === pId);
          if (sourceP) {
            const match = getProbableMatch(sourceP, targetPlayers);
            if (match) {
              updated[pId] = match.id;
              changed = true;
            }
          }
        }
      }
      return changed ? updated : prev;
    });
  }, [targetTeamId, selectedPlayerIds, players]);

  const handleConfirmLoan = async () => {
    if (selectedPlayerIds.length === 0 || !targetTeamId || !selectedTargetTeam) return;
    setValidationError(null);
    for (const sp of selectedPlayers) {
      const originTeam = resolvePlayerOriginTeam(sp, teams);
      const check = validateLoanEligibility(originTeam, selectedTargetTeam, competitions, clubProfile, sp, matches);
      if (!check.allowed) {
        setValidationError(check.reason || 'Cesión no permitida según la normativa FCF.');
        return;
      }
    }
    setIsSubmitting(true);
    try {
      await onLoanPlayer(selectedPlayerIds, targetTeamId, loanType, undefined, undefined, mergeMapping);
      setSelectedPlayerIds([]);
      setMergeMapping({});
      if (!initialTargetTeamId) setTargetTeamId('');
      setActiveTab('manage');
    } catch (err) {
      console.error('Error loaning players:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleReturn = async (playerId: string, targetReturnTeamId?: string) => {
    setIsSubmitting(true);
    try {
      await onReturnPlayer(playerId, targetReturnTeamId);
    } catch (err) {
      console.error('Error returning player:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleBulkReturnSporadic = async () => {
    if (sporadicLoanGroups.length === 0) {
      setIsConfirmBulkReturnOpen(false);
      return;
    }
    const targetIds = sporadicLoanGroups.map(g => g.primaryPlayer.id);
    setIsSubmitting(true);
    setBulkReturnProgress({ current: 0, total: targetIds.length });
    try {
      if (onBulkReturnPlayers && targetIds.length > 0) {
        await onBulkReturnPlayers(targetIds);
      } else {
        for (let i = 0; i < targetIds.length; i++) {
          setBulkReturnProgress({ current: i + 1, total: targetIds.length });
          await onReturnPlayer(targetIds[i]);
        }
      }
      setIsConfirmBulkReturnOpen(false);
    } catch (err) {
      console.error('Error bulk returning sporadic loans:', err);
    } finally {
      setBulkReturnProgress(null);
      setIsSubmitting(false);
    }
  };

  const handleInitiateReactivateAvailableLoan = (playerRecord: Player, targetTeamIdToActivate: string) => {
    setValidationError(null);
    const origTeam = resolvePlayerOriginTeam(playerRecord, teams);
    const targetTm = teams.find(t => t.id === targetTeamIdToActivate);
    const check = validateLoanEligibility(origTeam, targetTm, competitions, clubProfile, playerRecord, matches);
    if (!check.allowed) {
      setValidationError(check.reason || 'Esta cesión no cumple la normativa FCF vigente.');
      return;
    }
    setPendingLoanActivation({ playerRecord, teamId: targetTeamIdToActivate });
  };

  const handleConfirmReactivateAvailableLoan = async (type: 'sporadic' | 'seasonal') => {
    if (!pendingLoanActivation) return;
    const { playerRecord, teamId } = pendingLoanActivation;
    setIsSubmitting(true);
    try {
      const playerTeamObj = teams.find(t => t.id === playerRecord.teamId) || teams.find(t => t.id === playerRecord.originalTeamId);
      const playerSeason = playerTeamObj ? resolveTeamSeason(playerTeamObj, competitions, matches) : '';
      // Prioritize the current active playing record (loan_temporary -> loan_season -> squad -> return_available)
      // within the SAME season so cross-season records never interfere
      const matchingRecords = players.filter(p => {
        if (p.id === playerRecord.id) return false;
        const tm = teams.find(t => t.id === p.teamId);
        if (!tm || !isTeamInMyClub(tm, clubProfile)) return false;
        if (playerSeason && resolveTeamSeason(tm, competitions, matches) !== playerSeason) return false;
        return arePlayersMatchingByNameAndSurname(playerRecord, p);
      });

      const mainPlayer =
        matchingRecords.find(p => p.status === 'loan_temporary') ||
        matchingRecords.find(p => p.status === 'loan_season') ||
        matchingRecords.find(p => p.status === 'squad') ||
        matchingRecords.find(p => p.status === 'return_available' || p.teamId === playerRecord.originalTeamId) ||
        playerRecord;

      const mergeMap: Record<string, string> = {};
      if (mainPlayer.id !== playerRecord.id && playerRecord.teamId === teamId) {
        mergeMap[mainPlayer.id] = playerRecord.id;
      }

      await onLoanPlayer([mainPlayer.id], teamId, type, undefined, undefined, mergeMap);
      setPendingLoanActivation(null);
    } catch (err) {
      console.error('Error reactivating loan:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const filteredSelectablePlayers = useMemo(() => {
    const q = createSearchQuery.toLowerCase().trim();
    if (!q) return selectablePlayers;
    return selectablePlayers.filter(p => {
      const tm = teams.find(t => t.id === p.teamId);
      const teamLabel = tm ? getTeamFullLabel(tm).toLowerCase() : '';
      const teamCat = tm ? resolveTeamCategoryInfo(tm, competitions).label.toLowerCase() : '';
      return (
        p.name.toLowerCase().includes(q) ||
        (p.alias || '').toLowerCase().includes(q) ||
        String(p.number).includes(q) ||
        teamLabel.includes(q) ||
        teamCat.includes(q)
      );
    });
  }, [selectablePlayers, createSearchQuery, teams, competitions]);

  const formatTeamOptionLabel = (tm: Team) => {
    const cat = resolveTeamCategoryInfo(tm, competitions).label;
    const season = resolveTeamSeason(tm, competitions, matches);
    const baseLabel = getTeamFullLabel(tm);
    const hasCat = cat && baseLabel.toLowerCase().includes(cat.toLowerCase());
    return `${baseLabel}${!hasCat && cat ? ` · ${cat}` : ''}${season ? ` (${season})` : ''}`;
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[700] w-full h-[100dvh] bg-zinc-950/95 backdrop-blur-md text-white flex flex-col overflow-hidden animate-in fade-in duration-150">
      <div className="max-w-5xl w-full mx-auto flex flex-col h-full overflow-hidden">
        
        {/* Compact Header */}
        <div className="px-3.5 py-2.5 sm:px-6 sm:py-3.5 border-b border-white/10 flex items-center justify-between gap-2 bg-zinc-950/90 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-2 rounded-xl bg-cyan-500/20 text-cyan-400 border border-cyan-500/30 shadow-sm shrink-0">
              <ArrowRightLeft size={18} />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-black text-white uppercase tracking-wide flex items-center gap-2">
                <span className="truncate sm:hidden">Cesiones</span>
                <span className="hidden sm:inline truncate">Centro de Gestión de Cesiones</span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-cyan-500/15 text-cyan-300 border border-cyan-500/30 font-mono shrink-0">
                  {loanGroups.filter(g => g.isActiveLoan).length} activas
                </span>
              </h2>
              <p className="hidden sm:block text-[11px] text-zinc-400 truncate">
                Crear cesiones, devolver jugadores y consultar equipos y categorías
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {onSyncLoans && (
              <button
                type="button"
                onClick={async () => {
                  setIsSubmitting(true);
                  await onSyncLoans();
                  setIsSubmitting(false);
                }}
                disabled={isSubmitting}
                className="flex items-center gap-1.5 px-2.5 py-1.5 sm:px-3 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-300 text-xs font-bold border border-cyan-500/40 transition-all cursor-pointer shadow-sm active:scale-95"
                title="Sincronizar estados de cesiones para todo el club"
              >
                <RefreshCw size={14} className={isSubmitting ? "animate-spin" : ""} />
                <span className="hidden sm:inline">Sincronizar Cesiones</span>
                <span className="sm:hidden text-[11px]">Sincr.</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 sm:p-2 rounded-xl text-zinc-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              aria-label="Cerrar"
            >
              <X size={20} />
            </button>
          </div>
        </div>

        {/* Compact Single-Row Navigation Tabs */}
        <div className="flex items-center gap-1.5 px-3 sm:px-6 pt-1.5 border-b border-white/10 bg-zinc-900/40 shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('manage')}
            className={cn(
              "flex-1 sm:flex-none justify-center px-3 sm:px-4 py-2 text-[11px] sm:text-xs font-black uppercase tracking-wider border-b-2 transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap",
              activeTab === 'manage'
                ? "border-cyan-400 text-cyan-400 bg-cyan-500/10 rounded-t-xl"
                : "border-transparent text-zinc-400 hover:text-white"
            )}
          >
            <Layers size={14} className="shrink-0" />
            <span className="sm:hidden">Estado y Equipos</span>
            <span className="hidden sm:inline">Estado y Equipos de Cedidos</span>
            <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-black/40 text-zinc-200 font-mono">
              {loanGroups.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('create')}
            className={cn(
              "flex-1 sm:flex-none justify-center px-3 sm:px-4 py-2 text-[11px] sm:text-xs font-black uppercase tracking-wider border-b-2 transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap",
              activeTab === 'create'
                ? "border-emerald-400 text-emerald-400 bg-emerald-500/10 rounded-t-xl"
                : "border-transparent text-zinc-400 hover:text-white"
            )}
          >
            <Plus size={14} className="shrink-0" />
            <span>Nueva Cesión</span>
          </button>
        </div>

        {/* Main Content */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-5 space-y-4">
          {/* Collapsible FCF Normative Strip */}
          <button
            type="button"
            onClick={() => setShowNormativa(prev => !prev)}
            className="w-full px-3 py-2 rounded-xl bg-amber-500/10 border border-amber-500/25 text-amber-200 text-[11px] flex items-center justify-between gap-2 text-left cursor-pointer hover:bg-amber-500/15 transition-colors"
          >
            <div className="flex items-center gap-2 min-w-0">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span className="font-bold text-amber-300 truncate">
                Normativa FCF: misma temporada, cat. igual o superior y sin cesión masculina a femenino
              </span>
            </div>
            {showNormativa ? (
              <ChevronUp size={14} className="text-amber-300 shrink-0" />
            ) : (
              <ChevronDown size={14} className="text-amber-300 shrink-0" />
            )}
          </button>
          {showNormativa && (
            <div className="px-3 py-2.5 -mt-2 rounded-xl bg-amber-500/5 border border-amber-500/20 text-amber-200/90 text-xs leading-relaxed">
              Solo se permiten cesiones dentro de la <strong>misma temporada</strong>, hacia la <strong>misma categoría o superior</strong> (por ejemplo: Cadete → Cadete o Juvenil; nunca Cadete → Infantil) y <strong>sin jugadores masculinos a equipos femeninos</strong>.
            </div>
          )}

          {validationError && (
            <div className="p-3 rounded-xl bg-red-500/15 border border-red-500/40 text-red-200 text-xs flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
                <span className="font-bold">{validationError}</span>
              </div>
              <button type="button" onClick={() => setValidationError(null)} className="text-red-300 hover:text-white cursor-pointer shrink-0">
                <X size={14} />
              </button>
            </div>
          )}

          {activeTab === 'manage' ? (
            <div className="space-y-3">
              {/* Compact Search & Team Filter Bar */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                <div className="relative flex-1 min-w-0">
                  <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Buscar jugador, dorsal o ID FCF..."
                    className="w-full bg-zinc-900/90 border border-white/10 rounded-xl pl-8 pr-7 py-2 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-cyan-500"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white cursor-pointer"
                      aria-label="Limpiar búsqueda"
                    >
                      <X size={13} />
                    </button>
                  )}
                </div>

                <select
                  value={manageFilterTeamId}
                  onChange={(e) => setManageFilterTeamId(e.target.value)}
                  className="sm:w-64 bg-zinc-900/90 border border-white/10 rounded-xl px-2.5 py-2 text-xs text-zinc-200 font-bold focus:outline-none focus:border-cyan-500"
                >
                  <option value="ALL">Todos los equipos locales</option>
                  {localTeams.map(tm => (
                    <option key={tm.id} value={tm.id}>{formatTeamOptionLabel(tm)}</option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={() => setActiveTab('create')}
                  className="px-3 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black font-black text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer shrink-0 active:scale-95"
                >
                  <Plus size={14} strokeWidth={3} />
                  <span>Nueva Cesión</span>
                </button>
              </div>

              {/* Windows-style Folder Tabs by Loan Type */}
              <div className="w-full">
                <div className="grid grid-cols-4 gap-1 items-end select-none pt-0.5" role="tablist" aria-label="Tipo de cesión">
                  {([
                    {
                      id: 'ALL' as const,
                      label: 'Todas',
                      count: baseFilteredLoanGroups.length,
                      icon: Layers,
                      activeCls: 'bg-zinc-900 text-white border-t-2 border-t-zinc-200 border-x border-white/15 -mb-px pb-[9px] z-10',
                      badgeActiveCls: 'bg-white/15 text-white',
                      iconActiveCls: 'text-white'
                    },
                    {
                      id: 'SPORADIC' as const,
                      label: 'Puntuales',
                      count: sporadicLoanGroups.length,
                      icon: Zap,
                      activeCls: 'bg-zinc-900 text-cyan-300 border-t-2 border-t-cyan-400 border-x border-white/15 -mb-px pb-[9px] z-10',
                      badgeActiveCls: 'bg-cyan-500/25 text-cyan-200',
                      iconActiveCls: 'text-cyan-400'
                    },
                    {
                      id: 'SEASONAL' as const,
                      label: 'Temporada',
                      count: seasonalLoanGroups.length,
                      icon: Calendar,
                      activeCls: 'bg-zinc-900 text-blue-300 border-t-2 border-t-blue-400 border-x border-white/15 -mb-px pb-[9px] z-10',
                      badgeActiveCls: 'bg-blue-500/25 text-blue-200',
                      iconActiveCls: 'text-blue-400'
                    },
                    {
                      id: 'AVAILABLE' as const,
                      label: 'Disponibles',
                      count: inactiveLoanGroups.length,
                      icon: Share2,
                      activeCls: 'bg-zinc-900 text-indigo-300 border-t-2 border-t-indigo-400 border-x border-white/15 -mb-px pb-[9px] z-10',
                      badgeActiveCls: 'bg-indigo-500/25 text-indigo-200',
                      iconActiveCls: 'text-indigo-400'
                    }
                  ]).map(tab => {
                    const TabIcon = tab.icon;
                    const isSelected = manageStatusFilter === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        role="tab"
                        aria-selected={isSelected}
                        onClick={() => setManageStatusFilter(tab.id)}
                        className={cn(
                          'w-full min-h-[38px] flex items-center justify-center gap-1 sm:gap-1.5 px-1.5 sm:px-3 py-2 text-[10px] sm:text-xs font-black rounded-t-xl transition-all cursor-pointer active:scale-[0.98]',
                          isSelected
                            ? tab.activeCls
                            : 'bg-zinc-950/90 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900/60 border-t border-x border-white/5 border-b border-b-white/10'
                        )}
                      >
                        <TabIcon className={cn('w-3.5 h-3.5 shrink-0 hidden sm:block', isSelected ? tab.iconActiveCls : 'text-zinc-500')} />
                        <span className="truncate">{tab.label}</span>
                        <span
                          className={cn(
                            'px-1.5 py-0.5 rounded-md text-[9px] sm:text-[10px] font-black tabular-nums shrink-0 leading-none',
                            isSelected ? tab.badgeActiveCls : 'bg-zinc-800/90 text-zinc-400'
                          )}
                        >
                          {tab.count}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Connected Windows Panel */}
                <div className="bg-zinc-900 border border-white/15 rounded-b-2xl p-2.5 sm:p-3.5 space-y-3 shadow-xl">
                  {/* Contextual Action Strip inside panel */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-white/10">
                    <div className="text-[11px] text-zinc-400 flex items-center gap-1.5 min-w-0">
                      {manageStatusFilter === 'SPORADIC' && (
                        <>
                          <Zap size={13} className="text-cyan-400 shrink-0" />
                          <span className="truncate">Cesiones de 1 partido activas. Al devolver, vuelven a su equipo anterior.</span>
                        </>
                      )}
                      {manageStatusFilter === 'SEASONAL' && (
                        <>
                          <Calendar size={13} className="text-blue-400 shrink-0" />
                          <span className="truncate">Cesiones activas para toda la temporada.</span>
                        </>
                      )}
                      {manageStatusFilter === 'AVAILABLE' && (
                        <>
                          <Share2 size={13} className="text-indigo-400 shrink-0" />
                          <span className="truncate">Historial de cesiones listas para reactivar rápidamente.</span>
                        </>
                      )}
                      {manageStatusFilter === 'ALL' && (
                        <>
                          <Layers size={13} className="text-zinc-300 shrink-0" />
                          <span className="truncate">
                            <strong className="text-cyan-300">{sporadicLoanGroups.length}</strong> puntuales ·{' '}
                            <strong className="text-blue-300">{seasonalLoanGroups.length}</strong> temporada ·{' '}
                            <strong className="text-indigo-300">{inactiveLoanGroups.length}</strong> disponibles
                          </span>
                        </>
                      )}
                    </div>

                    {sporadicLoanGroups.length > 0 && (manageStatusFilter === 'SPORADIC' || manageStatusFilter === 'ALL') && (
                      <button
                        type="button"
                        disabled={isSubmitting}
                        onClick={() => setIsConfirmBulkReturnOpen(true)}
                        className="px-2.5 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 border border-amber-500/40 text-[11px] font-black inline-flex items-center gap-1.5 transition-all cursor-pointer active:scale-95 shrink-0 disabled:opacity-50"
                        title="Devolver en bloque todas las cesiones puntuales visibles"
                      >
                        <Undo2 size={13} className="shrink-0" />
                        <span>Devolver puntuales ({sporadicLoanGroups.length})</span>
                      </button>
                    )}
                  </div>

                  {filteredLoanGroups.length === 0 ? (
                    <div className="p-6 rounded-xl border border-dashed border-white/10 bg-zinc-950/40 text-center space-y-2.5">
                      <ArrowRightLeft size={20} className="mx-auto text-zinc-500" />
                      <p className="text-xs font-bold text-zinc-200">
                        {manageStatusFilter === 'SPORADIC'
                          ? 'No hay cesiones puntuales activas con este filtro'
                          : manageStatusFilter === 'SEASONAL'
                            ? 'No hay cesiones de temporada activas con este filtro'
                            : manageStatusFilter === 'AVAILABLE'
                              ? 'No hay cesiones disponibles en historial'
                              : 'No hay registros de cesiones con este filtro'}
                      </p>
                      <div className="flex flex-wrap items-center justify-center gap-2 pt-0.5">
                        {onSyncLoans && (
                          <button
                            type="button"
                            onClick={async () => {
                              setIsSubmitting(true);
                              await onSyncLoans();
                              setIsSubmitting(false);
                            }}
                            disabled={isSubmitting}
                            className="px-3 py-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-300 border border-cyan-500/35 font-bold text-[11px] inline-flex items-center gap-1.5 transition-all cursor-pointer"
                          >
                            <RefreshCw size={12} className={isSubmitting ? 'animate-spin' : ''} />
                            <span>Sincronizar</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setActiveTab('create')}
                          className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-black font-black text-[11px] inline-flex items-center gap-1 transition-all cursor-pointer"
                        >
                          <Plus size={13} strokeWidth={3} />
                          <span>Nueva Cesión</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {/* ACTIVE LOANS (Puntuales & Temporada) */}
                      {activeLoanGroups.length > 0 && (
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-2">
                          {activeLoanGroups.map(group => {
                            const p = group.primaryPlayer;
                            const isSeasonal = p.status === 'loan_season';
                            const origCat = group.originTeam ? resolveTeamCategoryInfo(group.originTeam, competitions).label : '';
                            const activeCat = group.currentActiveTeam ? resolveTeamCategoryInfo(group.currentActiveTeam, competitions).label : '';
                            const isInj = isPlayerInjured(p) || group.appearances.some(a => isPlayerInjured(a.playerRecord));
                            const secondaryApps = group.appearances.filter(
                              app =>
                                app.team &&
                                !app.isActiveHere &&
                                !((app.isOrigin && !group.seasonalLoanTeam) || (app.isSeasonalWaiting && group.seasonalLoanTeam))
                            );

                            return (
                              <div
                                key={group.key}
                                className={cn(
                                  'rounded-xl border p-2.5 space-y-2 transition-colors',
                                  isSeasonal
                                    ? 'bg-zinc-950/75 border-blue-500/25 hover:border-blue-400/45'
                                    : 'bg-zinc-950/75 border-cyan-500/25 hover:border-cyan-400/45'
                                )}
                              >
                                {/* Row 1: Compact Player Identity + Inline Actions */}
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <div className="relative shrink-0">
                                    <PlayerAvatar player={p} className={cn('w-9 h-9 rounded-full border', isSeasonal ? 'border-blue-400/40' : 'border-cyan-400/40')} />
                                    <span className={cn(
                                      'absolute -bottom-0.5 -right-0.5 text-black font-mono font-black text-[9px] px-1 rounded border border-zinc-950 leading-tight',
                                      isSeasonal ? 'bg-blue-400' : 'bg-cyan-400'
                                    )}>
                                      {p.number}
                                    </span>
                                  </div>

                                  <div className="min-w-0 flex-1">
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                      <h4 className="font-black text-xs sm:text-[13px] text-white leading-tight truncate max-w-full">
                                        {p.name}
                                      </h4>
                                      <span className={cn(
                                        'text-[9px] px-1.5 py-0.5 rounded font-black uppercase leading-none shrink-0 border',
                                        isSeasonal
                                          ? 'bg-blue-500/15 text-blue-300 border-blue-500/30'
                                          : 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30'
                                      )}>
                                        {isSeasonal ? 'Temporada' : 'Puntual'}
                                      </span>
                                      {isInj && (
                                        <span className={cn('text-[9px] px-1.5 py-0.5 rounded border font-black uppercase inline-flex items-center gap-0.5 leading-none shrink-0', PLAYER_STATUS_LABELS.injured.badgeColor)}>
                                          <Stethoscope size={9} />
                                          <span>Les.</span>
                                        </span>
                                      )}
                                    </div>
                                    {(p.loanStartDate || p.loanEndDate) && (
                                      <p className="text-[10px] text-zinc-500 font-mono mt-0.5 leading-none">
                                        {p.loanStartDate || '—'} → {p.loanEndDate || '—'}
                                      </p>
                                    )}
                                  </div>

                                  <div className="flex items-center gap-1 shrink-0">
                                    <button
                                      type="button"
                                      disabled={isSubmitting}
                                      onClick={() => handleStartEditLoan(p)}
                                      className="p-1.5 rounded-lg bg-zinc-800/90 hover:bg-cyan-500/20 text-zinc-300 hover:text-cyan-300 border border-white/10 transition-colors cursor-pointer"
                                      title="Editar cesión y equipos"
                                      aria-label={`Editar ${p.name}`}
                                    >
                                      <Edit2 size={13} />
                                    </button>
                                    <button
                                      type="button"
                                      disabled={isSubmitting}
                                      onClick={() => handleReturn(p.id)}
                                      className="px-2 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 border border-amber-500/35 text-[10px] font-black inline-flex items-center gap-1 transition-all cursor-pointer active:scale-95"
                                      title={group.returnDestinationTeam
                                        ? `Devolver a ${getTeamFullLabel(group.returnDestinationTeam)}`
                                        : 'Devolver jugador'}
                                    >
                                      <Undo2 size={12} className="shrink-0" />
                                      <span className="hidden sm:inline">Devolver</span>
                                    </button>
                                  </div>
                                </div>

                                {/* Row 2: Compact Route Strip (Origen → [Temp.] → Destino) */}
                                <div className="px-2 py-1.5 rounded-lg bg-zinc-900/90 border border-white/5 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[11px] leading-snug">
                                  <span className="inline-flex items-center gap-1 text-zinc-300 font-medium min-w-0">
                                    <span className="truncate max-w-[145px] sm:max-w-[175px]" title={group.originTeam ? getTeamFullLabel(group.originTeam) : 'Sin origen'}>
                                      {group.originTeam ? getTeamFullLabel(group.originTeam) : 'Sin origen'}
                                    </span>
                                    {origCat && (
                                      <span className="text-[9px] px-1 py-0.2 rounded bg-white/10 text-zinc-300 font-bold shrink-0">
                                        {origCat}
                                      </span>
                                    )}
                                  </span>

                                  {group.seasonalLoanTeam && (
                                    <>
                                      <ArrowRight size={11} className="text-blue-400/70 shrink-0" />
                                      <span className="inline-flex items-center gap-1 text-blue-200 font-semibold min-w-0">
                                        <span className="truncate max-w-[130px]" title={`Cesión temporada: ${getTeamFullLabel(group.seasonalLoanTeam)}`}>
                                          {getTeamFullLabel(group.seasonalLoanTeam)}
                                        </span>
                                      </span>
                                    </>
                                  )}

                                  <ArrowRight size={11} className={cn('shrink-0', isSeasonal ? 'text-blue-400' : 'text-cyan-400')} />

                                  <span className={cn('inline-flex items-center gap-1 font-bold min-w-0', isSeasonal ? 'text-blue-200' : 'text-cyan-200')}>
                                    <span className="truncate max-w-[155px] sm:max-w-[190px]" title={group.currentActiveTeam ? getTeamFullLabel(group.currentActiveTeam) : 'Destino'}>
                                      {group.currentActiveTeam ? getTeamFullLabel(group.currentActiveTeam) : 'Destino'}
                                    </span>
                                    {activeCat && (
                                      <span className={cn(
                                        'text-[9px] px-1 py-0.2 rounded font-black shrink-0',
                                        isSeasonal ? 'bg-blue-500/20 text-blue-300' : 'bg-cyan-500/20 text-cyan-300'
                                      )}>
                                        {activeCat}
                                      </span>
                                    )}
                                  </span>
                                </div>

                                {/* Row 3: Only shown when extra return/reactivate actions exist */}
                                {secondaryApps.length > 0 && (
                                  <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                                    {secondaryApps.map((app, idx) => {
                                      const canReturnDirect = Boolean(app.team && (app.isOrigin || app.isSeasonalWaiting));
                                      const eligibility = !canReturnDirect && app.team
                                        ? validateLoanEligibility(group.originTeam, app.team, competitions, clubProfile, group.primaryPlayer, matches)
                                        : null;
                                      return (
                                        <div
                                          key={`${group.key}_extra_${idx}`}
                                          className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-zinc-900 border border-white/10 text-[10px] text-zinc-300"
                                        >
                                          <span className="truncate max-w-[140px]">
                                            {app.team ? getTeamFullLabel(app.team) : 'Equipo'}
                                          </span>
                                          {canReturnDirect && app.team && (
                                            <button
                                              type="button"
                                              disabled={isSubmitting}
                                              onClick={() => handleReturn(p.id, app.team!.id)}
                                              className="text-amber-300 hover:text-amber-200 font-black cursor-pointer underline-offset-2 hover:underline"
                                              title={`Devolver directamente a ${getTeamFullLabel(app.team)}`}
                                            >
                                              Devolver a origen
                                            </button>
                                          )}
                                          {!canReturnDirect && app.team && eligibility && (
                                            eligibility.allowed ? (
                                              <button
                                                type="button"
                                                disabled={isSubmitting}
                                                onClick={() => handleInitiateReactivateAvailableLoan(app.playerRecord, app.team!.id)}
                                                className="text-cyan-300 hover:text-cyan-200 font-black cursor-pointer underline-offset-2 hover:underline"
                                              >
                                                Ceder aquí
                                              </button>
                                            ) : (
                                              <span className="text-red-300/80 font-bold" title={eligibility.reason || ''}>
                                                {getLoanBlockedShortLabel(eligibility)}
                                              </span>
                                            )
                                          )}
                                        </div>
                                      );
                                    })}
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {/* AVAILABLE / INACTIVE LOANS */}
                      {visibleInactiveLoanGroups.length > 0 && (
                        <div className={cn(activeLoanGroups.length > 0 && 'pt-2 border-t border-white/10')}>
                          {manageStatusFilter === 'ALL' && activeLoanGroups.length > 0 && (
                            <p className="text-[10px] font-black uppercase tracking-wider text-indigo-300 mb-2 flex items-center gap-1.5">
                              <Share2 size={11} />
                              <span>Disponibles para reactivar ({visibleInactiveLoanGroups.length})</span>
                            </p>
                          )}
                          <div className="grid grid-cols-1 lg:grid-cols-2 gap-2">
                            {visibleInactiveLoanGroups.map(group => {
                              const p = group.primaryPlayer;
                              const isGroupBaja = p.status === 'dropped' && Boolean(p.manuallyDropped);
                              const origCat = group.originTeam ? resolveTeamCategoryInfo(group.originTeam, competitions).label : '';
                              const isInj = isPlayerInjured(p) || group.appearances.some(a => isPlayerInjured(a.playerRecord));
                              const reactivateApps = group.appearances.filter(a => !a.isActiveHere && !a.isOrigin && a.team);

                              return (
                                <div
                                  key={group.key}
                                  className={cn(
                                    'rounded-xl border p-2.5 space-y-2 transition-colors',
                                    isGroupBaja
                                      ? 'border-red-500/20 bg-zinc-950/60 hover:border-red-500/40'
                                      : 'border-white/10 bg-zinc-950/60 hover:border-indigo-400/35'
                                  )}
                                >
                                  <div className="flex items-center gap-2.5 min-w-0">
                                    <div className="relative shrink-0">
                                      <PlayerAvatar player={p} className="w-9 h-9 rounded-full border border-white/15 opacity-90" />
                                      <span className="absolute -bottom-0.5 -right-0.5 bg-zinc-700 text-zinc-100 font-mono font-black text-[9px] px-1 rounded border border-zinc-950 leading-tight">
                                        {p.number}
                                      </span>
                                    </div>
                                    <div className="min-w-0 flex-1">
                                      <div className="flex items-center gap-1.5 flex-wrap">
                                        <h4 className="font-bold text-xs sm:text-[13px] text-zinc-100 leading-tight truncate max-w-full">
                                          {p.name}
                                        </h4>
                                        {isGroupBaja ? (
                                          <span className="text-[9px] px-1.5 py-0.5 rounded border bg-red-500/15 text-red-300 border-red-500/30 font-black uppercase leading-none shrink-0">
                                            Baja
                                          </span>
                                        ) : (
                                          <span className="text-[9px] px-1.5 py-0.5 rounded border bg-indigo-500/15 text-indigo-300 border-indigo-500/30 font-black uppercase leading-none shrink-0">
                                            Disponible
                                          </span>
                                        )}
                                        {isInj && (
                                          <span className={cn('text-[9px] px-1.5 py-0.5 rounded border font-black uppercase inline-flex items-center gap-0.5 leading-none shrink-0', PLAYER_STATUS_LABELS.injured.badgeColor)}>
                                            <Stethoscope size={9} />
                                            <span>Les.</span>
                                          </span>
                                        )}
                                      </div>
                                      <p className="text-[11px] text-zinc-400 mt-0.5 truncate">
                                        Origen: <strong className="text-emerald-400 font-semibold">{group.originTeam ? getTeamFullLabel(group.originTeam) : 'Sin origen'}</strong>
                                        {origCat && <span className="text-zinc-500 ml-1">({origCat})</span>}
                                      </p>
                                    </div>
                                    <button
                                      type="button"
                                      disabled={isSubmitting}
                                      onClick={() => handleStartEditLoan(p)}
                                      className="p-1.5 rounded-lg bg-zinc-800/90 hover:bg-cyan-500/20 text-zinc-300 hover:text-cyan-300 border border-white/10 transition-colors cursor-pointer shrink-0"
                                      title="Editar registro"
                                      aria-label={`Editar ${p.name}`}
                                    >
                                      <Edit2 size={13} />
                                    </button>
                                  </div>

                                  {reactivateApps.length > 0 && (
                                    <div className="flex flex-wrap items-center gap-1.5">
                                      {reactivateApps.map((app, idx) => {
                                        const appCat = resolveTeamCategoryInfo(app.team!, competitions).label;
                                        if (isGroupBaja || app.status === 'dropped') {
                                          return (
                                            <span
                                              key={`${group.key}_react_${idx}`}
                                              className="px-2 py-1 rounded-lg bg-red-500/10 text-red-300/90 border border-red-500/25 text-[10px] font-bold inline-flex items-center gap-1"
                                              title={`Baja en ${getTeamFullLabel(app.team!)}`}
                                            >
                                              <Ban size={10} className="shrink-0" />
                                              <span className="truncate max-w-[165px]">{getTeamFullLabel(app.team!)} · Baja</span>
                                            </span>
                                          );
                                        }
                                        const canReactivate = validateLoanEligibility(group.originTeam, app.team!, competitions, clubProfile, group.primaryPlayer, matches);
                                        return canReactivate.allowed ? (
                                          <button
                                            key={`${group.key}_react_${idx}`}
                                            type="button"
                                            disabled={isSubmitting}
                                            onClick={() => handleInitiateReactivateAvailableLoan(app.playerRecord, app.team!.id)}
                                            className="px-2 py-1 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-200 border border-cyan-500/30 text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
                                            title={`Reactivar cesión en ${getTeamFullLabel(app.team!)}`}
                                          >
                                            <ArrowRight size={10} className="text-cyan-400 shrink-0" />
                                            <span className="truncate max-w-[165px]">Ceder a {getTeamFullLabel(app.team!)}</span>
                                            {appCat && <span className="text-[9px] text-cyan-300/75 font-mono">{appCat}</span>}
                                          </button>
                                        ) : (
                                          <span
                                            key={`${group.key}_react_${idx}`}
                                            className="px-2 py-1 rounded-lg bg-red-500/10 text-red-300 border border-red-500/20 text-[10px] font-bold inline-flex items-center gap-1"
                                            title={canReactivate.reason || 'No válido según normativa FCF'}
                                          >
                                            <Ban size={10} className="shrink-0" />
                                            <span className="truncate max-w-[140px]">{getTeamFullLabel(app.team!)}</span>
                                            <span className="text-[9px] opacity-80">({getLoanBlockedShortLabel(canReactivate)})</span>
                                          </span>
                                        );
                                      })}
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          ) : (
            /* CREATE NEW LOAN TAB */
            <div className="space-y-4">
              {/* Step 1: Filter & Select Player */}
              <div className="bg-zinc-900/50 border border-white/10 rounded-2xl p-3 sm:p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-black uppercase tracking-wider text-cyan-400 flex items-center gap-1.5">
                    <User size={15} className="shrink-0" />
                    <span>
                      {initialTargetTeamId
                        ? `1. Jugadores a ceder a ${teams.find(t => t.id === initialTargetTeamId)?.name || ''}`
                        : '1. Jugadores de origen a ceder'}
                    </span>
                  </label>
                  {selectedPlayers.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setIsStep1Collapsed(prev => !prev)}
                      className="text-[11px] font-bold text-zinc-300 hover:text-white bg-zinc-800 px-2.5 py-1 rounded-lg border border-white/10 flex items-center gap-1 shrink-0 cursor-pointer"
                    >
                      {isStep1Collapsed ? (
                        <>
                          <span>Mostrar lista</span>
                          <ChevronDown size={13} />
                        </>
                      ) : (
                        <>
                          <span>Ocultar lista</span>
                          <ChevronUp size={13} />
                        </>
                      )}
                    </button>
                  )}
                </div>

                {/* Selected players compact summary + quick jump to Step 2 */}
                {selectedPlayers.length > 0 && (
                  <div className="p-2.5 rounded-xl bg-cyan-950/60 border border-cyan-500/35 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-black text-cyan-300 uppercase tracking-wider">
                        {selectedPlayers.length} {selectedPlayers.length === 1 ? 'jugador seleccionado' : 'jugadores seleccionados'}
                      </span>
                      {!initialTargetTeamId && (
                        <button
                          type="button"
                          onClick={() => {
                            setIsStep1Collapsed(true);
                            setTimeout(() => step2Ref.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
                          }}
                          className="px-2.5 py-1 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-black text-[11px] font-black flex items-center gap-1 cursor-pointer transition-all"
                        >
                          <span>Elegir destino</span>
                          <ArrowDown size={12} />
                        </button>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {selectedPlayers.map(sp => {
                        const spTeam = teams.find(t => t.id === sp.teamId);
                        const spCat = spTeam ? resolveTeamCategoryInfo(spTeam, competitions).label : '';
                        return (
                          <button
                            key={`sel_chip_${sp.id}`}
                            type="button"
                            onClick={() => handleTogglePlayer(sp.id)}
                            className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg bg-zinc-900 border border-cyan-400/40 text-xs text-white hover:bg-red-950/60 hover:border-red-400/50 transition-colors cursor-pointer"
                            title="Pulsa para quitar de la selección"
                          >
                            <span className="font-mono font-black text-cyan-300">#{sp.number}</span>
                            <span className="font-bold">{sp.name}</span>
                            {spCat && <span className="text-[10px] text-zinc-400">({spCat})</span>}
                            <X size={12} className="text-zinc-400" />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {!isStep1Collapsed && (
                  <>
                    {/* Filter controls: full width on mobile for clear team names + category */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <select
                        value={sourceTeamFilter}
                        onChange={(e) => {
                          setSourceTeamFilter(e.target.value);
                          setSelectedPlayerIds([]);
                          if (!initialTargetTeamId) setTargetTeamId('');
                        }}
                        className="w-full bg-zinc-950 border border-white/10 rounded-xl px-3 py-2 text-xs text-zinc-100 font-bold focus:outline-none focus:border-cyan-500"
                      >
                        <option value="ALL">Todos los equipos locales ({selectablePlayers.length})</option>
                        {createLocalTeams.map(tm => (
                          <option key={tm.id} value={tm.id}>{formatTeamOptionLabel(tm)}</option>
                        ))}
                      </select>

                      <div className="relative">
                        <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={createSearchQuery}
                          onChange={(e) => setCreateSearchQuery(e.target.value)}
                          placeholder="Buscar jugador, dorsal o categoría..."
                          className="w-full bg-zinc-950 border border-white/10 rounded-xl pl-8 pr-8 py-2 text-xs text-white focus:outline-none focus:border-cyan-500"
                        />
                        {createSearchQuery && (
                          <button
                            type="button"
                            onClick={() => setCreateSearchQuery('')}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white cursor-pointer"
                          >
                            <X size={13} />
                          </button>
                        )}
                      </div>
                    </div>

                    {filteredSelectablePlayers.length === 0 ? (
                      <div className="p-6 text-center border border-dashed border-white/10 rounded-xl bg-zinc-900/40 text-zinc-500 text-xs">
                        No hay jugadores disponibles con este filtro.
                      </div>
                    ) : (
                      /* 1-column horizontal rows on mobile so player name, full team name and category are always readable */
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-[42vh] overflow-y-auto pr-1">
                        {filteredSelectablePlayers.map((player) => {
                          const isSelected = selectedPlayerIds.includes(player.id);
                          const playerTeam = teams.find(t => t.id === player.teamId);
                          const originTeam = resolvePlayerOriginTeam(player, teams);
                          const playerCat = playerTeam ? resolveTeamCategoryInfo(playerTeam, competitions).label : '';
                          const playerSeason = originTeam ? resolveTeamSeason(originTeam, competitions, matches) : null;
                          const seasonBlocked = Boolean(!isSelected && selectedOriginSeason && playerSeason && playerSeason !== selectedOriginSeason);
                          const isCurrentlyLoaned = isPlayerActivelyLoanedOutFromTeam(player, player.originalTeamId || player.teamId, players, teams, competitions);

                          return (
                            <button
                              type="button"
                              key={player.id}
                              onClick={() => {
                                if (seasonBlocked) {
                                  setValidationError(`No se pueden mezclar jugadores de distintas temporadas (${selectedOriginSeason} vs ${playerSeason}).`);
                                  return;
                                }
                                handleTogglePlayer(player.id);
                              }}
                              className={cn(
                                "relative p-2.5 rounded-xl border flex items-center gap-3 transition-all text-left w-full",
                                isSelected
                                  ? "bg-cyan-950/85 border-cyan-400 ring-2 ring-cyan-400/50 shadow-lg cursor-pointer"
                                  : seasonBlocked
                                    ? "bg-zinc-900/30 border-white/5 opacity-45 cursor-not-allowed"
                                    : "bg-zinc-950/70 hover:bg-zinc-800/80 border-white/10 hover:border-zinc-500 cursor-pointer"
                              )}
                            >
                              <div className="relative w-11 h-11 rounded-full overflow-hidden border-2 border-white/20 bg-zinc-800 flex items-center justify-center shrink-0">
                                {player.photoUrl ? (
                                  <img src={player.photoUrl} alt={player.name} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                                ) : (
                                  <span className="text-sm font-black text-white">{player.number}</span>
                                )}
                                <div className="absolute bottom-0 inset-x-0 bg-black/85 text-[9px] font-black text-cyan-300 text-center py-0.2">
                                  #{player.number}
                                </div>
                              </div>

                              <div className="min-w-0 flex-1 space-y-1">
                                <div className="text-xs sm:text-sm font-bold text-white leading-tight break-words flex items-center gap-1.5 flex-wrap">
                                  <span>{player.name}</span>
                                  {isMixedOriginFemalePlayer(player, originTeam || playerTeam, competitions) && (
                                    <span className="px-1.5 py-0.2 rounded text-[9px] font-black bg-pink-500/20 text-pink-300 border border-pink-500/40">
                                      FEM
                                    </span>
                                  )}
                                </div>
                                {playerTeam && (
                                  <div className="text-[11px] text-zinc-300 font-medium leading-snug break-words">
                                    {getTeamFullLabel(playerTeam)}
                                  </div>
                                )}
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  {playerCat && (
                                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-white/10 text-zinc-200">
                                      {playerCat}
                                    </span>
                                  )}
                                  {playerSeason && (
                                    <span className="text-[10px] text-zinc-400 font-mono">
                                      {playerSeason}
                                    </span>
                                  )}
                                  {isCurrentlyLoaned && (
                                    <span className="text-[9px] font-bold text-cyan-300 bg-cyan-500/15 px-1.5 py-0.5 rounded border border-cyan-500/30">
                                      Cedido
                                    </span>
                                  )}
                                </div>
                              </div>

                              <div className={cn(
                                "w-6 h-6 rounded-full border flex items-center justify-center shrink-0 transition-colors",
                                isSelected
                                  ? "bg-cyan-400 border-cyan-400 text-black"
                                  : "border-white/20 bg-zinc-900 text-transparent"
                              )}>
                                <Check size={13} strokeWidth={3} />
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </>
                )}
              </div>

              {/* Step 2: Target Team Selection (1 column on mobile so full team name & category are 100% readable) */}
              {selectedPlayers.length > 0 && !initialTargetTeamId && (
                <div ref={step2Ref} className="bg-zinc-900/50 border border-white/10 rounded-2xl p-3 sm:p-4 space-y-3 animate-in fade-in duration-200">
                  <label className="text-xs font-black uppercase tracking-wider text-cyan-400 flex items-center gap-1.5">
                    <Shield size={15} className="shrink-0" />
                    <span>2. Equipo de destino ({selectedOriginSeason || 'Misma temporada'})</span>
                  </label>

                  {candidateTargetTeams.length === 0 ? (
                    <div className="p-4 rounded-xl border border-dashed border-amber-500/30 bg-amber-500/5 text-amber-200 text-xs">
                      No hay otros equipos disponibles en la temporada <strong>{selectedOriginSeason || ''}</strong> para ceder a los jugadores seleccionados.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {candidateTargetTeams.map(({ team, blockedReason, blockedResult }) => {
                        const isSelected = targetTeamId === team.id;
                        const teamCat = resolveTeamCategoryInfo(team, competitions);
                        const teamSeason = resolveTeamSeason(team, competitions, matches);
                        const isDisabled = Boolean(blockedReason);
                        return (
                          <button
                            key={team.id}
                            type="button"
                            disabled={isDisabled}
                            title={blockedReason || `${getTeamFullLabel(team)} • ${teamSeason}`}
                            onClick={() => {
                              if (!isDisabled) {
                                setValidationError(null);
                                setTargetTeamId(team.id);
                              }
                            }}
                            className={cn(
                              "p-3 rounded-xl border flex items-center gap-3 transition-all text-left w-full",
                              isDisabled
                                ? "bg-zinc-900/30 border-white/5 text-zinc-500 opacity-50 cursor-not-allowed"
                                : isSelected
                                  ? "bg-cyan-950/90 border-cyan-400 ring-2 ring-cyan-400/50 text-white shadow-md cursor-pointer"
                                  : "bg-zinc-950/70 hover:bg-zinc-800 border-white/10 text-zinc-200 hover:text-white cursor-pointer"
                            )}
                          >
                            <div className="w-10 h-10 flex items-center justify-center font-bold text-sm shrink-0">
                              {team.logoUrl ? (
                                <img src={team.logoUrl} alt={team.name} className="w-full h-full object-contain" referrerPolicy="no-referrer" />
                              ) : (
                                <div className="w-full h-full rounded-lg bg-zinc-800 flex items-center justify-center">
                                  {team.name[0]}
                                </div>
                              )}
                            </div>
                            <div className="min-w-0 flex-1 space-y-1">
                              <span className="text-xs sm:text-sm font-bold block leading-snug break-words">
                                {getTeamFullLabel(team)}
                              </span>
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className={cn(
                                  "text-[10px] font-black px-2 py-0.5 rounded uppercase",
                                  isSelected
                                    ? "bg-cyan-500/25 text-cyan-200 border border-cyan-400/40"
                                    : "bg-white/10 text-zinc-200"
                                )}>
                                  {teamCat.label}
                                </span>
                                {teamSeason && (
                                  <span className="text-[10px] text-zinc-400 font-mono">
                                    {teamSeason}
                                  </span>
                                )}
                                {isDisabled && (
                                  <span className="text-[10px] font-bold text-red-400">
                                    · {getLoanBlockedShortLabel(blockedResult)}
                                  </span>
                                )}
                              </div>
                            </div>
                            {isSelected && (
                              <div className="w-6 h-6 rounded-full bg-cyan-400 text-black flex items-center justify-center shrink-0">
                                <Check size={13} strokeWidth={3} />
                              </div>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* Step 3: Merge with existing target player if any */}
              {selectedPlayers.length > 0 && targetTeamId && targetTeamPlayers.length > 0 && (
                <div className="bg-zinc-900/50 border border-white/10 rounded-2xl p-3 sm:p-4 space-y-3 animate-in fade-in duration-200">
                  <label className="text-xs font-black uppercase tracking-wider text-cyan-400 flex items-center gap-1.5">
                    <Sparkles size={15} className="text-amber-400 shrink-0" />
                    <span>3. Vincular con ficha existente en destino (Opcional)</span>
                  </label>

                  <div className="space-y-2.5">
                    {selectedPlayers.map((player) => {
                      const probableMatch = getProbableMatch(player, targetTeamPlayers);
                      const selectedMergedId = mergeMapping[player.id] || '';

                      return (
                        <div key={`merge_${player.id}`} className="p-3 bg-zinc-950/70 rounded-xl border border-white/10 space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-white">
                              <strong className="text-cyan-400 font-mono">#{player.number}</strong> {player.name}
                            </span>
                          </div>

                          {probableMatch && selectedMergedId === probableMatch.id && (
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-2 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs">
                              <span className="flex items-start gap-1.5">
                                <Sparkles size={13} className="text-emerald-400 shrink-0 mt-0.5" />
                                <span>
                                  Fusión automática: <strong>#{probableMatch.number} {probableMatch.name}</strong>
                                  {probableMatch.number !== player.number && (
                                    <span className="text-zinc-400 ml-1 font-normal">(dorsal destino #{probableMatch.number})</span>
                                  )}
                                </span>
                              </span>
                              <span className="self-start sm:self-auto px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-200 text-[10px] font-bold border border-emerald-500/40 shrink-0">
                                Vinculado
                              </span>
                            </div>
                          )}

                          {probableMatch && selectedMergedId !== probableMatch.id && (
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-2 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs">
                              <span>
                                Coincidencia en destino: <strong>#{probableMatch.number} {probableMatch.name}</strong>
                              </span>
                              <button
                                type="button"
                                onClick={() => setMergeMapping(prev => ({ ...prev, [player.id]: probableMatch.id }))}
                                className="self-start sm:self-auto px-2.5 py-1 rounded bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 text-[10px] font-bold border border-amber-500/40 cursor-pointer"
                              >
                                Re-vincular
                              </button>
                            </div>
                          )}

                          <select
                            value={selectedMergedId}
                            onChange={(e) => {
                              const val = e.target.value;
                              setMergeMapping(prev => {
                                const next = { ...prev };
                                if (!val) delete next[player.id];
                                else next[player.id] = val;
                                return next;
                              });
                            }}
                            className="w-full bg-zinc-900 border border-white/10 rounded-lg px-2.5 py-2 text-xs text-white font-medium focus:outline-none focus:border-cyan-500"
                          >
                            <option value="">No fusionar (crear/mover como jugador cedido)</option>
                            {targetTeamPlayers.map(tp => (
                              <option key={tp.id} value={tp.id}>
                                #{tp.number} {tp.name} {probableMatch?.id === tp.id ? '★ (Coincidencia)' : ''}
                              </option>
                            ))}
                          </select>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Step 4: Loan Type */}
              {selectedPlayers.length > 0 && targetTeamId && (
                <div className="bg-zinc-900/50 border border-white/10 rounded-2xl p-3 sm:p-4 space-y-3 animate-in fade-in duration-200">
                  <label className="text-xs font-black uppercase tracking-wider text-cyan-400 flex items-center gap-1.5">
                    <Clock size={15} className="shrink-0" />
                    <span>4. Tipo de Cesión</span>
                  </label>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setLoanType('sporadic')}
                      className={cn(
                        "p-3 rounded-xl border text-left transition-all flex flex-col justify-between gap-1 cursor-pointer",
                        loanType === 'sporadic'
                          ? "bg-cyan-950/90 border-cyan-400 ring-2 ring-cyan-400/50 text-white"
                          : "bg-zinc-950/70 hover:bg-zinc-800 border-white/10 text-zinc-300"
                      )}
                    >
                      <div className="flex items-center justify-between w-full gap-2">
                        <span className="text-xs font-black uppercase text-cyan-300">Cesión Puntual</span>
                        <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-cyan-500/20 text-cyan-300 shrink-0">
                          1 Partido
                        </span>
                      </div>
                      <p className="text-[11px] text-zinc-400 leading-snug">
                        Para el próximo partido. Al finalizar se puede devolver al equipo desde donde se cedió.
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => setLoanType('seasonal')}
                      className={cn(
                        "p-3 rounded-xl border text-left transition-all flex flex-col justify-between gap-1 cursor-pointer",
                        loanType === 'seasonal'
                          ? "bg-blue-950/90 border-blue-400 ring-2 ring-blue-400/50 text-white"
                          : "bg-zinc-950/70 hover:bg-zinc-800 border-white/10 text-zinc-300"
                      )}
                    >
                      <div className="flex items-center justify-between w-full gap-2">
                        <span className="text-xs font-black uppercase text-blue-300">Cesión Temporada</span>
                        <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-blue-500/20 text-blue-300 shrink-0">
                          Temporada Completa
                        </span>
                      </div>
                      <p className="text-[11px] text-zinc-400 leading-snug">
                        Activo en la plantilla de destino durante toda la temporada.
                      </p>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Compact Footer */}
        <div className="px-3.5 py-2.5 sm:px-6 sm:py-3.5 border-t border-white/10 bg-zinc-950/90 flex items-center justify-between gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white text-xs font-bold transition-colors cursor-pointer"
          >
            Cerrar
          </button>

          {activeTab === 'create' && (
            <button
              type="button"
              disabled={selectedPlayerIds.length === 0 || !targetTeamId || isSubmitting}
              onClick={handleConfirmLoan}
              className={cn(
                "flex-1 sm:flex-none justify-center px-5 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-2 shadow-lg transition-all",
                selectedPlayerIds.length > 0 && targetTeamId && !isSubmitting
                  ? "bg-cyan-500 hover:bg-cyan-400 text-black cursor-pointer active:scale-95"
                  : "bg-zinc-800 text-zinc-500 cursor-not-allowed border border-white/5"
              )}
            >
              <Check size={16} strokeWidth={2.5} />
              <span>Confirmar Cesión ({selectedPlayerIds.length})</span>
            </button>
          )}
        </div>

        {/* Bulk Return Sporadic Loans Confirmation Overlay */}
        {isConfirmBulkReturnOpen && (
          <div className="fixed inset-0 z-[820] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-zinc-900 border border-amber-500/30 p-4 sm:p-5 rounded-2xl max-w-md w-full space-y-3.5 shadow-2xl">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="p-2 rounded-xl bg-amber-500/15 text-amber-400 border border-amber-500/30 shrink-0">
                    <Undo2 size={16} />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-sm font-black text-white uppercase tracking-wide">
                      Devolver cesiones puntuales
                    </h3>
                    <p className="text-[11px] text-zinc-400">
                      Se devolverán <strong className="text-amber-300">{sporadicLoanGroups.length}</strong> jugador{sporadicLoanGroups.length === 1 ? '' : 'es'} a su equipo anterior.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => setIsConfirmBulkReturnOpen(false)}
                  className="p-1 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 cursor-pointer shrink-0"
                  aria-label="Cerrar confirmación"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="max-h-56 overflow-y-auto space-y-1.5 pr-1">
                {sporadicLoanGroups.map(group => (
                  <div
                    key={`bulk_ret_${group.key}`}
                    className="px-2.5 py-1.5 rounded-lg bg-zinc-950/80 border border-white/10 flex items-center justify-between gap-2 text-[11px]"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-mono font-black text-cyan-300 shrink-0">#{group.primaryPlayer.number}</span>
                      <span className="font-bold text-white truncate">{group.primaryPlayer.name}</span>
                    </div>
                    <div className="flex items-center gap-1 text-[10px] text-zinc-400 shrink-0 max-w-[48%]">
                      <ArrowRight size={10} className="text-amber-400 shrink-0" />
                      <span className="truncate text-amber-200 font-semibold">
                        {group.returnDestinationTeam ? getTeamFullLabel(group.returnDestinationTeam) : 'Origen'}
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              <p className="text-[10px] text-zinc-400 leading-snug bg-zinc-950/50 border border-white/5 rounded-lg px-2.5 py-2">
                En los equipos que abandonan quedarán marcados como <strong>Cesión Disponible</strong> para poder reactivarlos cuando los necesites.
              </p>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => setIsConfirmBulkReturnOpen(false)}
                  className="py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={isSubmitting || sporadicLoanGroups.length === 0}
                  onClick={handleBulkReturnSporadic}
                  className="py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-black text-xs font-black uppercase tracking-wide flex items-center justify-center gap-1.5 transition-all cursor-pointer active:scale-95 disabled:opacity-60"
                >
                  {bulkReturnProgress ? (
                    <>
                      <RefreshCw size={13} className="animate-spin" />
                      <span>
                        {bulkReturnProgress.total > 0 && bulkReturnProgress.current > 0
                          ? `Devolviendo ${bulkReturnProgress.current}/${bulkReturnProgress.total}`
                          : 'Devolviendo...'}
                      </span>
                    </>
                  ) : (
                    <>
                      <Undo2 size={13} />
                      <span>Confirmar ({sporadicLoanGroups.length})</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Loan Type Selection Modal Overlay */}
        {pendingLoanActivation && (
          <div className="fixed inset-0 z-[800] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-zinc-900 border border-white/10 p-6 rounded-2xl max-w-sm w-full space-y-4">
              <h3 className="text-sm font-black text-white uppercase tracking-wider">
                Selecciona tipo de cesión
              </h3>
              <p className="text-xs text-zinc-400">
                Para el jugador <strong className="text-white">{pendingLoanActivation.playerRecord.name}</strong> a <strong className="text-white">{teams.find(t => t.id === pendingLoanActivation.teamId)?.name}</strong>
              </p>
              
              <div className="grid grid-cols-1 gap-3">
                <button
                  onClick={() => handleConfirmReactivateAvailableLoan('sporadic')}
                  className="p-3 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-left"
                >
                  <div className="font-bold text-xs text-cyan-300">Cesión Puntual</div>
                  <div className="text-[10px] text-zinc-400">Para 1 partido</div>
                </button>
                <button
                  onClick={() => handleConfirmReactivateAvailableLoan('seasonal')}
                  className="p-3 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-left"
                >
                  <div className="font-bold text-xs text-blue-300">Cesión Temporada</div>
                  <div className="text-[10px] text-zinc-400">Para toda la temporada</div>
                </button>
              </div>

              <button
                onClick={() => setPendingLoanActivation(null)}
                className="w-full text-center text-xs text-zinc-500 hover:text-white pt-2"
              >
                Cancelar
              </button>
            </div>
          </div>
        )}

        {/* Edit Loan Player Modal Overlay */}
        {editingPlayer && (
          <div className="fixed inset-0 z-[850] bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
            <div className="bg-zinc-900 border border-white/10 p-4 sm:p-6 rounded-2xl max-w-xl w-full space-y-4 shadow-2xl overflow-y-auto max-h-[92vh]">
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <PlayerAvatar
                    player={{ ...editingPlayer, photoUrl: editPhotoUrl, number: editNumber }}
                    className="w-10 h-10 rounded-full border border-cyan-500/40 shrink-0"
                  />
                  <div className="min-w-0">
                    <h3 className="text-sm font-black text-white uppercase tracking-wider truncate">
                      Editar Cesión / Registro
                    </h3>
                    <p className="text-xs text-cyan-300 font-bold truncate">
                      {editingPlayer.name} (#{editNumber})
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setEditingPlayer(null);
                    setEditCropSrc(null);
                  }}
                  className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 shrink-0"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="space-y-4 text-xs">
                {editValidationError && (
                  <div className="p-2.5 rounded-xl bg-red-500/15 border border-red-500/40 text-red-200 text-xs flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
                    <span className="font-bold">{editValidationError}</span>
                  </div>
                )}

                {/* Avatar Editor (propagates across all edited/linked teams) */}
                <div className="p-3 rounded-xl bg-zinc-950/80 border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-14 h-14 rounded-full bg-zinc-800 border-2 border-cyan-500/40 flex items-center justify-center overflow-hidden shrink-0">
                      {editPhotoUrl ? (
                        <img
                          src={editPhotoUrl}
                          alt={editingPlayer.name}
                          className="w-full h-full object-cover"
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        <span className="text-lg font-black text-zinc-400">
                          {editingPlayer.name ? editingPlayer.name.charAt(0).toUpperCase() : '?'}
                        </span>
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-black text-white">Avatar del jugador</p>
                      <p className="text-[11px] text-zinc-400 leading-snug">
                        Al guardar se actualizará en todos los equipos vinculados.
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 flex-wrap shrink-0">
                    <label className="px-2.5 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 border border-white/10 text-white text-[11px] font-bold flex items-center gap-1.5 cursor-pointer">
                      <Upload size={13} className="text-cyan-400" />
                      <span>{isProcessingAvatar ? 'Cargando...' : 'Subir'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={handleEditAvatarFileChange}
                      />
                    </label>
                    <label className="px-2.5 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 border border-white/10 text-white text-[11px] font-bold flex items-center gap-1.5 cursor-pointer">
                      <Camera size={13} className="text-emerald-400" />
                      <span>Cámara</span>
                      <input
                        type="file"
                        accept="image/*"
                        capture="user"
                        className="hidden"
                        onChange={handleEditAvatarFileChange}
                      />
                    </label>
                    {editPhotoUrl && (
                      <button
                        type="button"
                        onClick={() => setEditPhotoUrl('')}
                        className="px-2.5 py-1.5 rounded-lg bg-red-500/15 hover:bg-red-500/25 border border-red-500/30 text-red-300 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                        title="Quitar avatar"
                      >
                        <Trash2 size={13} />
                        <span>Quitar</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Estado del Jugador */}
                <div className="space-y-2">
                  <label className="font-bold text-zinc-400 uppercase tracking-wider block">Estado del Jugador / Cesión</label>
                  <select
                    value={editStatus}
                    onChange={(e) => {
                      const nextSt = e.target.value as PlayerStatus;
                      setEditStatus(nextSt);
                      setEditLinkedRecords((prev) =>
                        prev.map((r) => (r.isPrimary ? { ...r, status: nextSt } : r))
                      );
                    }}
                    className="w-full bg-zinc-950 border border-white/10 rounded-xl p-2.5 text-white font-bold focus:border-cyan-500 outline-none"
                  >
                    <option value="squad">Plantilla (Sin cesión activa)</option>
                    <option value="loan_season">Cesión Temporada</option>
                    <option value="loan_temporary">Cesión Puntual</option>
                    <option value="return_available">Devolución Disponible</option>
                    <option value="loan_available">Cesión Disponible</option>
                    <option value="dropped">Baja</option>
                    <option value="uncalled">Desconvocado</option>
                  </select>

                  <button
                    type="button"
                    onClick={() => setEditIsInjured((prev) => !prev)}
                    className={cn(
                      "w-full p-2.5 rounded-xl border text-left transition-all flex items-center justify-between gap-2 cursor-pointer",
                      editIsInjured
                        ? "bg-rose-500/15 border-rose-500/50 text-rose-300 ring-1 ring-rose-500/30"
                        : "bg-zinc-950 border-white/10 text-zinc-400 hover:border-white/20 hover:text-zinc-200"
                    )}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <Stethoscope size={15} className={editIsInjured ? "text-rose-400 shrink-0" : "text-zinc-500 shrink-0"} />
                      <div className="min-w-0">
                        <div className="text-xs font-black uppercase tracking-wide flex items-center gap-1.5">
                          <span>Lesionado</span>
                          <span className="text-[9px] px-1.5 py-0.2 rounded bg-rose-500/20 text-rose-300 border border-rose-500/30 font-bold">
                            Prioritario
                          </span>
                        </div>
                        <p className="text-[10px] opacity-80 leading-snug">
                          Compatible con cesión o plantilla; prioriza estado lesionado
                        </p>
                      </div>
                    </div>
                    <div className={cn(
                      "w-5 h-5 rounded-md border flex items-center justify-center shrink-0",
                      editIsInjured ? "bg-rose-500 border-rose-400 text-black" : "border-white/20 bg-black/40"
                    )}>
                      {editIsInjured && <Check size={13} strokeWidth={3} />}
                    </div>
                  </button>
                </div>

                {/* Género / Categoría FCF */}
                <div className="space-y-1.5">
                  <label className="font-bold text-zinc-400 uppercase tracking-wider block">Género / Categoría FCF</label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setEditGender('M')}
                      className={cn(
                        "py-2 px-3 rounded-xl text-xs font-bold border transition-all flex items-center justify-center gap-1.5 cursor-pointer",
                        editGender === 'M'
                          ? "bg-blue-500/20 border-blue-500 text-blue-300"
                          : "bg-zinc-950 border-white/10 text-zinc-400 hover:text-white"
                      )}
                    >
                      <span>Masculino</span>
                      {editGender === 'M' && <Check size={13} />}
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditGender('F')}
                      className={cn(
                        "py-2 px-3 rounded-xl text-xs font-bold border transition-all flex items-center justify-center gap-1.5 cursor-pointer",
                        editGender === 'F'
                          ? "bg-pink-500/20 border-pink-500 text-pink-300"
                          : "bg-zinc-950 border-white/10 text-zinc-400 hover:text-white"
                      )}
                    >
                      <span>Femenino</span>
                      {editGender === 'F' && <Check size={13} />}
                    </button>
                  </div>
                </div>

                {/* Equipo de Origen */}
                {(() => {
                  const editingTm = teams.find(t => t.id === editingPlayer.teamId) || teams.find(t => t.id === editOriginalTeamId);
                  const editingSeason = editingTm ? resolveTeamSeason(editingTm, competitions, matches) : '';
                  const seasonFilteredOriginTeams = localTeams.filter(
                    tm => !editingSeason || resolveTeamSeason(tm, competitions, matches) === editingSeason || tm.id === editOriginalTeamId
                  );
                  const seasonFilteredTargetTeams = localTeams.filter(
                    tm => !editingSeason || resolveTeamSeason(tm, competitions, matches) === editingSeason || tm.id === editTeamId
                  );
                  return (
                    <>
                      <div className="space-y-1.5">
                        <label className="font-bold text-zinc-400 uppercase tracking-wider block">Equipo de Origen</label>
                        <select
                          value={editOriginalTeamId}
                          onChange={(e) => {
                            const nextOrig = e.target.value;
                            setEditOriginalTeamId(nextOrig);
                            setEditLinkedRecords((prev) =>
                              prev.map((r) => ({ ...r, isOrigin: r.teamId === nextOrig }))
                            );
                          }}
                          className="w-full bg-zinc-950 border border-white/10 rounded-xl p-2.5 text-white font-bold focus:border-cyan-500 outline-none"
                        >
                          <option value="">Sin equipo de origen asignado</option>
                          {seasonFilteredOriginTeams.map(tm => (
                            <option key={`edit_orig_${tm.id}`} value={tm.id}>
                              {formatTeamOptionLabel(tm)}
                            </option>
                          ))}
                        </select>
                      </div>

                      {/* Equipo Actual / Destino */}
                      <div className="space-y-1.5">
                        <label className="font-bold text-zinc-400 uppercase tracking-wider block">Equipo Actual / Asignado</label>
                        <select
                          value={editTeamId}
                          onChange={(e) => {
                            const nextTeam = e.target.value;
                            setEditTeamId(nextTeam);
                            setEditLinkedRecords((prev) =>
                              prev.map((r) => (r.isPrimary ? { ...r, teamId: nextTeam } : r))
                            );
                          }}
                          className="w-full bg-zinc-950 border border-white/10 rounded-xl p-2.5 text-white font-bold focus:border-cyan-500 outline-none"
                        >
                          {seasonFilteredTargetTeams.map(tm => (
                            <option key={`edit_team_${tm.id}`} value={tm.id}>
                              {formatTeamOptionLabel(tm)}
                            </option>
                          ))}
                        </select>
                      </div>
                    </>
                  );
                })()}

                {/* Equipos vinculados: configuración de estado por equipo */}
                <div className="space-y-2 p-3 rounded-xl bg-zinc-950/75 border border-white/10">
                  <div className="flex items-center justify-between gap-2">
                    <label className="font-bold text-cyan-300 uppercase tracking-wider flex items-center gap-1.5">
                      <Layers size={13} />
                      <span>Estado en equipos vinculados ({editLinkedRecords.length})</span>
                    </label>
                  </div>
                  <div className="space-y-2">
                    {editLinkedRecords.map((linked) => {
                      const tm = teams.find((t) => t.id === linked.teamId);
                      const catLabel = tm ? resolveTeamCategoryInfo(tm, competitions).label : '';
                      const isOriginRow = linked.teamId === editOriginalTeamId;
                      return (
                        <div
                          key={`edit_linked_${linked.id}`}
                          className={cn(
                            'p-2.5 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2',
                            linked.isPrimary
                              ? 'bg-cyan-950/30 border-cyan-500/40'
                              : 'bg-zinc-900/80 border-white/10'
                          )}
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-bold text-white leading-snug break-words">
                                {tm ? getTeamFullLabel(tm) : 'Equipo'}
                              </span>
                              {catLabel && (
                                <span className="text-[9px] px-1.5 py-0.5 rounded bg-white/10 text-zinc-200 font-bold">
                                  {catLabel}
                                </span>
                              )}
                              {isOriginRow && (
                                <span className="text-[9px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 font-bold uppercase">
                                  Origen
                                </span>
                              )}
                              {linked.isPrimary && (
                                <span className="text-[9px] px-1.5 py-0.5 rounded bg-cyan-500/20 text-cyan-300 font-bold uppercase">
                                  Principal
                                </span>
                              )}
                            </div>
                          </div>
                          <select
                            value={linked.status}
                            onChange={(e) => {
                              const nextSt = e.target.value as PlayerStatus;
                              setEditLinkedRecords((prev) =>
                                prev.map((r) => (r.id === linked.id ? { ...r, status: nextSt } : r))
                              );
                              if (linked.isPrimary) {
                                setEditStatus(nextSt);
                              }
                            }}
                            aria-label={`Estado en ${tm ? getTeamFullLabel(tm) : 'equipo vinculado'}`}
                            className="bg-zinc-950 border border-white/15 rounded-lg px-2.5 py-1.5 text-[11px] font-bold text-white focus:border-cyan-500 outline-none sm:w-48 shrink-0"
                          >
                            <option value="squad">Plantilla</option>
                            <option value="loan_season">Cesión Temporada</option>
                            <option value="loan_temporary">Cesión Puntual</option>
                            <option value="return_available">Devolución Disponible</option>
                            <option value="loan_available">Cesión Disponible</option>
                            <option value="dropped">Baja</option>
                            <option value="uncalled">Desconvocado</option>
                          </select>
                        </div>
                      );
                    })}

                    {/* Si el equipo origen aún no tiene ficha física en la lista, permitir configurar su estado */}
                    {editOriginalTeamId &&
                      editOriginalTeamId !== editTeamId &&
                      !editLinkedRecords.some((r) => r.teamId === editOriginalTeamId) &&
                      (editStatus === 'loan_season' || editStatus === 'loan_temporary') && (() => {
                        const origTm = teams.find((t) => t.id === editOriginalTeamId);
                        if (!origTm) return null;
                        return (
                          <div className="p-2.5 rounded-xl border bg-amber-950/20 border-amber-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="font-bold text-amber-100 leading-snug break-words">
                                  {getTeamFullLabel(origTm)}
                                </span>
                                <span className="text-[9px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 font-bold uppercase">
                                  Origen (vincular)
                                </span>
                              </div>
                            </div>
                            <select
                              value={editVirtualOriginStatus}
                              onChange={(e) => setEditVirtualOriginStatus(e.target.value as PlayerStatus)}
                              aria-label="Estado en equipo origen"
                              className="bg-zinc-950 border border-white/15 rounded-lg px-2.5 py-1.5 text-[11px] font-bold text-white focus:border-cyan-500 outline-none sm:w-48 shrink-0"
                            >
                              <option value="return_available">Devolución Disponible</option>
                              <option value="squad">Plantilla</option>
                              <option value="uncalled">Desconvocado</option>
                            </select>
                          </div>
                        );
                      })()}
                  </div>
                </div>

                {/* Fechas de inicio y fin */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="font-bold text-zinc-400 uppercase tracking-wider block">Inicio Cesión</label>
                    <input
                      type="date"
                      value={editStartDate}
                      onChange={(e) => setEditStartDate(e.target.value)}
                      className="w-full bg-zinc-950 border border-white/10 rounded-xl p-2.5 text-white font-bold focus:border-cyan-500 outline-none"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="font-bold text-zinc-400 uppercase tracking-wider block">Fin Cesión</label>
                    <input
                      type="date"
                      value={editEndDate}
                      onChange={(e) => setEditEndDate(e.target.value)}
                      className="w-full bg-zinc-950 border border-white/10 rounded-xl p-2.5 text-white font-bold focus:border-cyan-500 outline-none"
                    />
                  </div>
                </div>

                {/* Dorsal y Posición */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="font-bold text-zinc-400 uppercase tracking-wider block">Dorsal</label>
                    <input
                      type="number"
                      value={editNumber}
                      onChange={(e) => setEditNumber(parseInt(e.target.value) || 0)}
                      className="w-full bg-zinc-950 border border-white/10 rounded-xl p-2.5 text-white font-bold focus:border-cyan-500 outline-none"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="font-bold text-zinc-400 uppercase tracking-wider block">Posición</label>
                    <select
                      value={editPosition}
                      onChange={(e) => setEditPosition(e.target.value as PlayerPosition)}
                      className="w-full bg-zinc-950 border border-white/10 rounded-xl p-2.5 text-white font-bold focus:border-cyan-500 outline-none"
                    >
                      {Object.entries(POSITION_LABELS).map(([posKey, posLabel]) => (
                        <option key={`edit_pos_${posKey}`} value={posKey}>{posLabel}</option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-white/10 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setEditingPlayer(null);
                    setEditCropSrc(null);
                  }}
                  className="px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-300 font-bold text-xs"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={handleSaveLoanEdit}
                  className="px-4 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-black font-black text-xs flex items-center gap-1.5"
                >
                  <Check size={14} strokeWidth={3} />
                  <span>Guardar Cambios</span>
                </button>
              </div>
            </div>
          </div>
        )}

        <ImageCropModal
          isOpen={Boolean(editCropSrc)}
          imageSrc={editCropSrc}
          title="Ajustar y Recortar Avatar"
          initialCropShape="round"
          onCancel={() => setEditCropSrc(null)}
          onCropComplete={(cropped) => {
            setEditPhotoUrl(cropped);
            setEditCropSrc(null);
          }}
        />
      </div>
    </div>
  );
};
