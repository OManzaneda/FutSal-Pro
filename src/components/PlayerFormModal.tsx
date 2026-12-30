import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  User,
  X,
  Upload,
  Camera,
  Trash2,
  Layers,
  Undo2,
  Building2,
  Users,
  Check,
  Activity,
  Stethoscope,
  ArrowRightLeft,
  UserMinus,
} from 'lucide-react';
import {
  ClubProfile,
  Competition,
  Match,
  PLAYER_STATUS_LABELS,
  POSITION_LABELS,
  Player,
  PlayerPosition,
  PlayerStatus,
  Team,
  getTeamCategoryWithLetter,
  getTeamFullLabel,
  normalizePlayerPosition,
} from '../types';
import { cn } from '../lib/utils';
import { arePlayersMatchingByNameAndSurname } from '../lib/teamDeduplication';
import { isTeamInMyClub, resolveTeamCategoryInfo, resolveTeamSeason, validateLoanEligibility } from '../lib/loanRules';

interface PlayerFormModalProps {
  isAddingPlayer: string | null;
  setIsAddingPlayer: (val: string | null) => void;
  isEditingPlayer: string | null;
  setIsEditingPlayer: (val: string | null) => void;
  players: Player[];
  teams: Team[];
  competitions: Competition[];
  matchesForLists: Match[];
  clubProfile: ClubProfile | null;
  playerPhoto: string | null;
  setPlayerPhoto: (val: string | null) => void;
  newPlayerName: string;
  setNewPlayerName: (val: string) => void;
  newPlayerIdFcf: string;
  setNewPlayerIdFcf: (val: string) => void;
  newPlayerAlias: string;
  setNewPlayerAlias: (val: string) => void;
  newPlayerNumber: number;
  setNewPlayerNumber: (val: number) => void;
  newPlayerPosition: PlayerPosition;
  setNewPlayerPosition: (val: PlayerPosition) => void;
  newPlayerSecondaryPosition: PlayerPosition | undefined;
  setNewPlayerSecondaryPosition: (val: PlayerPosition | undefined) => void;
  newPlayerSide: 'IZQ' | 'DER' | undefined;
  setNewPlayerSide: (val: 'IZQ' | 'DER' | undefined) => void;
  newPlayerGender: 'M' | 'F';
  setNewPlayerGender: (val: 'M' | 'F') => void;
  newPlayerIsCaptain: boolean;
  setNewPlayerIsCaptain: (val: boolean) => void;
  newPlayerStatus: PlayerStatus;
  setNewPlayerStatus: (val: PlayerStatus) => void;
  newPlayerIsInjured: boolean;
  setNewPlayerIsInjured: React.Dispatch<React.SetStateAction<boolean>>;
  newPlayerStrength: number;
  setNewPlayerStrength: React.Dispatch<React.SetStateAction<number>>;
  newPlayerTeamId: string;
  setNewPlayerTeamId: (val: string) => void;
  newPlayerOriginalTeamId: string | undefined;
  setNewPlayerOriginalTeamId: (val: string | undefined) => void;
  newPlayerDestinationTeamId: string | undefined;
  setNewPlayerDestinationTeamId: (val: string | undefined) => void;
  newPlayerSporadicOriginTeamId: string | undefined;
  setNewPlayerSporadicOriginTeamId: (val: string | undefined) => void;
  linkedPlayerStatuses: Record<string, PlayerStatus>;
  setLinkedPlayerStatuses: React.Dispatch<React.SetStateAction<Record<string, PlayerStatus>>>;
  isUploadingImage: boolean;
  isSubmittingPlayer: boolean;
  handleAddPlayer: (e: React.FormEvent) => void;
  handleModalPhotoUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
  handleReturnPlayer: (playerId: string, explicitReturnTeamId?: string) => Promise<void>;
  deletePlayer: (playerId: string) => Promise<void>;
  renderPlayerStatusIcon: (iconName: string, className?: string) => React.ReactNode;
  getPlayerStatusText: (statusKey: PlayerStatus | string, t: (k: any) => string) => string;
  setConfirmation: (cfg: any) => void;
  setToast: (toast: any) => void;
  t: (key: any) => string;
}

export const PlayerFormModal: React.FC<PlayerFormModalProps> = ({
  isAddingPlayer,
  setIsAddingPlayer,
  isEditingPlayer,
  setIsEditingPlayer,
  players,
  teams,
  competitions,
  matchesForLists,
  clubProfile,
  playerPhoto,
  setPlayerPhoto,
  newPlayerName,
  setNewPlayerName,
  newPlayerIdFcf,
  setNewPlayerIdFcf,
  newPlayerAlias,
  setNewPlayerAlias,
  newPlayerNumber,
  setNewPlayerNumber,
  newPlayerPosition,
  setNewPlayerPosition,
  newPlayerSecondaryPosition,
  setNewPlayerSecondaryPosition,
  newPlayerSide,
  setNewPlayerSide,
  newPlayerGender,
  setNewPlayerGender,
  newPlayerIsCaptain,
  setNewPlayerIsCaptain,
  newPlayerStatus,
  setNewPlayerStatus,
  newPlayerIsInjured,
  setNewPlayerIsInjured,
  newPlayerStrength,
  setNewPlayerStrength,
  newPlayerTeamId,
  setNewPlayerTeamId,
  newPlayerOriginalTeamId,
  setNewPlayerOriginalTeamId,
  newPlayerDestinationTeamId,
  setNewPlayerDestinationTeamId,
  newPlayerSporadicOriginTeamId,
  setNewPlayerSporadicOriginTeamId,
  linkedPlayerStatuses,
  setLinkedPlayerStatuses,
  isUploadingImage,
  isSubmittingPlayer,
  handleAddPlayer,
  handleModalPhotoUpload,
  handleReturnPlayer,
  deletePlayer,
  renderPlayerStatusIcon,
  getPlayerStatusText,
  setConfirmation,
  setToast,
  t,
}) => {
  const isOpen = Boolean(isAddingPlayer || isEditingPlayer);

  const handleClose = () => {
    setIsAddingPlayer(null);
    setIsEditingPlayer(null);
    setNewPlayerName('');
    setNewPlayerNumber(1);
    setNewPlayerSecondaryPosition(undefined);
    setNewPlayerIsCaptain(false);
    setNewPlayerStrength(5);
    setNewPlayerOriginalTeamId(undefined);
    setNewPlayerDestinationTeamId(undefined);
    setNewPlayerSporadicOriginTeamId(undefined);
    setPlayerPhoto(null);
  };

  const actualEditId = isEditingPlayer
    ? (isEditingPlayer.startsWith('origin_virtual_') ? isEditingPlayer.replace('origin_virtual_', '') : isEditingPlayer)
    : '';
  const editRec = actualEditId ? players.find((p) => p.id === actualEditId) : undefined;
  const originId = newPlayerOriginalTeamId || newPlayerTeamId || '';
  const originTeamObj = teams.find((tm) => tm.id === originId);
  const originSeason = originTeamObj ? resolveTeamSeason(originTeamObj, competitions, matchesForLists) : '';

  const personRecords = editRec
    ? players.filter((p) => {
        if (p.id.startsWith('origin_virtual_')) return false;
        const fcf1 = (editRec.idFcf || newPlayerIdFcf || '').trim();
        const fcf2 = (p.idFcf || '').trim();
        const sameRealFcf = Boolean(fcf1 && fcf2 && fcf1 === fcf2 && !fcf1.startsWith('FCF-') && !fcf2.startsWith('FCF-'));
        const matchesIdentity =
          p.id === editRec.id ||
          sameRealFcf ||
          arePlayersMatchingByNameAndSurname(editRec, p) ||
          (newPlayerName.trim() ? arePlayersMatchingByNameAndSurname({ ...editRec, name: newPlayerName, alias: newPlayerAlias }, p) : false);
        if (!matchesIdentity) return false;
        if (!originSeason) return true;
        const tm = teams.find((x) => x.id === p.teamId);
        if (!tm) return true;
        const explicitlyLinked =
          p.originalTeamId === originId ||
          p.seasonalTeamId === originId ||
          editRec.originalTeamId === p.teamId ||
          Boolean(editRec.originalTeamId && p.originalTeamId === editRec.originalTeamId);
        if (explicitlyLinked && !tm.season) return true;
        return resolveTeamSeason(tm, competitions, matchesForLists) === originSeason;
      })
    : [];

  const tempLoanRec = personRecords.find((r) => r.status === 'loan_temporary');
  const seasonLoanRec = personRecords.find((r) => r.status === 'loan_season' && r.teamId !== originId);
  const resolvedSeasonalTeamId =
    (seasonLoanRec?.teamId && seasonLoanRec.teamId !== originId ? seasonLoanRec.teamId : undefined) ||
    (tempLoanRec?.seasonalTeamId && tempLoanRec.seasonalTeamId !== originId && tempLoanRec.seasonalTeamId !== tempLoanRec.teamId
      ? tempLoanRec.seasonalTeamId
      : undefined);

  const applyPrimaryStatusChange = (nextSt: PlayerStatus) => {
    setNewPlayerStatus(nextSt);
    if (nextSt === 'dropped') {
      setNewPlayerIsInjured(false);
    } else if (nextSt === 'loan_season') {
      const preferredSeasonTeam =
        (resolvedSeasonalTeamId && resolvedSeasonalTeamId !== originId ? resolvedSeasonalTeamId : '') ||
        (newPlayerDestinationTeamId && newPlayerDestinationTeamId !== originId ? newPlayerDestinationTeamId : '');
      setNewPlayerDestinationTeamId(preferredSeasonTeam);
    } else if (nextSt === 'loan_temporary') {
      const effectiveSendingId =
        (newPlayerSporadicOriginTeamId && newPlayerSporadicOriginTeamId !== originId ? newPlayerSporadicOriginTeamId : '') ||
        resolvedSeasonalTeamId ||
        originId;
      if (effectiveSendingId && effectiveSendingId !== originId) {
        setNewPlayerSporadicOriginTeamId(effectiveSendingId);
      } else {
        setNewPlayerSporadicOriginTeamId(originId || undefined);
      }
      const currentDestValid =
        newPlayerDestinationTeamId &&
        newPlayerDestinationTeamId !== originId &&
        newPlayerDestinationTeamId !== effectiveSendingId;
      if (!currentDestValid) {
        const linkedOther = editRec
          ? personRecords.find((p) => {
              if (p.teamId === originId || p.teamId === effectiveSendingId) return false;
              const sendingObj = teams.find((tm) => tm.id === (effectiveSendingId || originId));
              const destObj = teams.find((tm) => tm.id === p.teamId);
              if (!sendingObj || !destObj || !isTeamInMyClub(destObj, clubProfile)) return false;
              return validateLoanEligibility(
                sendingObj,
                destObj,
                competitions,
                clubProfile,
                { ...editRec, gender: newPlayerGender, isFemenino: newPlayerGender === 'F' },
                matchesForLists
              ).allowed;
            })
          : undefined;
        setNewPlayerDestinationTeamId(linkedOther?.teamId || '');
      }
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[200] w-full h-[100dvh] bg-zinc-950 text-white flex flex-col overflow-hidden animate-in fade-in duration-150">
          <motion.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 15 }}
            className="w-full h-full flex flex-col overflow-hidden"
          >
            {/* Cabecera pantalla completa */}
            <div className="px-4 sm:px-8 py-4 border-b border-white/10 flex items-center justify-between bg-zinc-900/95 backdrop-blur-md shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 flex items-center justify-center font-black">
                  <User className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base sm:text-lg font-black tracking-tight text-white uppercase">
                    {isEditingPlayer ? t('editPlayer') : t('addPlayer')}
                  </h2>
                  <p className="text-xs text-zinc-400">
                    {isEditingPlayer
                      ? t('editPlayerDesc' as any) || 'Modifica los datos, estado, dorsal y posición del jugador'
                      : t('addPlayerDesc' as any) || 'Añade un nuevo jugador a la plantilla'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleClose}
                className="p-2 rounded-xl text-zinc-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Formulario con scroll y contenedor centrado */}
            <form onSubmit={handleAddPlayer} className="flex-1 overflow-y-auto p-4 sm:p-6 sm:px-8">
              <div className="max-w-2xl w-full mx-auto space-y-5 pb-8">
                {(() => {
                  const resolvedEditPhotoId = isEditingPlayer
                    ? isEditingPlayer.startsWith('origin_virtual_')
                      ? isEditingPlayer.replace('origin_virtual_', '')
                      : isEditingPlayer
                    : null;
                  const currentModalPhoto =
                    playerPhoto !== null
                      ? playerPhoto
                      : resolvedEditPhotoId
                        ? players.find((p) => p.id === resolvedEditPhotoId)?.photoUrl || ''
                        : '';
                  return (
                    <div className="flex flex-col items-center mb-6">
                      <div className="relative group w-24 h-24 rounded-full bg-zinc-800 border-2 border-emerald-500/50 flex items-center justify-center overflow-hidden mb-4">
                        {currentModalPhoto ? (
                          <img
                            src={currentModalPhoto}
                            className="w-full h-full object-cover"
                            referrerPolicy="no-referrer"
                          />
                        ) : (
                          <span className="text-3xl font-black text-zinc-500">
                            {newPlayerName ? newPlayerName.charAt(0).toUpperCase() : '?'}
                          </span>
                        )}
                        <div className="absolute inset-0 flex items-center justify-center bg-black/60 opacity-0 md:group-hover:opacity-100 transition-opacity gap-2">
                          <label
                            className="p-2 bg-white/10 rounded-full hover:bg-white/20 text-white cursor-pointer"
                            title={t('fromDisk')}
                            onClick={(e) => e.stopPropagation()}
                          >
                            <Upload className="w-4 h-4" />
                            <input
                              id="player-photo-disk"
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={handleModalPhotoUpload}
                            />
                          </label>
                          <label
                            className="p-2 bg-white/10 rounded-full hover:bg-white/20 text-white cursor-pointer"
                            title={t('fromCamera')}
                            onClick={(e) => e.stopPropagation()}
                          >
                            <Camera className="w-4 h-4" />
                            <input
                              id="player-photo-camera"
                              type="file"
                              accept="image/*"
                              capture="user"
                              className="hidden"
                              onChange={handleModalPhotoUpload}
                            />
                          </label>
                          {currentModalPhoto && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setPlayerPhoto('');
                              }}
                              className="p-2 bg-red-600/80 rounded-full hover:bg-red-600 text-white cursor-pointer transition-colors"
                              title={t('deletePhoto' as any) || 'Eliminar foto'}
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>
                      <div className="flex gap-2 flex-wrap justify-center">
                        <label className="px-3 py-1.5 bg-zinc-800 hover:bg-zinc-700 text-white text-[10px] font-bold rounded-lg cursor-pointer transition-all flex items-center gap-1.5 border border-white/5">
                          <Upload className="w-3 h-3" />
                          {t('fromDisk')}
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={handleModalPhotoUpload}
                          />
                        </label>
                        <label className="px-3 py-1.5 bg-zinc-800 hover:bg-zinc-700 text-white text-[10px] font-bold rounded-lg cursor-pointer transition-all flex items-center gap-1.5 border border-white/5">
                          <Camera className="w-3 h-3" />
                          {t('fromCamera')}
                          <input
                            type="file"
                            accept="image/*"
                            capture="user"
                            className="hidden"
                            onChange={handleModalPhotoUpload}
                          />
                        </label>
                        {currentModalPhoto && (
                          <button
                            type="button"
                            onClick={() => setPlayerPhoto('')}
                            className="px-3 py-1.5 bg-red-500/10 hover:bg-red-500/20 text-red-400 text-[10px] font-bold rounded-lg transition-all flex items-center gap-1.5 border border-red-500/20"
                          >
                            <Trash2 className="w-3 h-3" />
                            {t('deletePhoto' as any) || 'Eliminar foto'}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })()}

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-zinc-400 uppercase tracking-wider">{t('playerName')}</label>
                    <input
                      type="text"
                      value={newPlayerName}
                      onChange={(e) => setNewPlayerName(e.target.value)}
                      placeholder={t('playerName')}
                      className="w-full bg-black/40 border border-white/10 rounded-xl p-3 text-white font-bold focus:border-emerald-500 outline-none"
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-bold text-zinc-400 uppercase tracking-wider">ID FCF (idjugador)</label>
                      {newPlayerIdFcf && (
                        <span className="text-[9px] font-mono font-bold text-emerald-400 bg-emerald-500/10 px-1.5 py-0.5 rounded border border-emerald-500/20">
                          ÚNICO
                        </span>
                      )}
                    </div>
                    <input
                      type="text"
                      value={newPlayerIdFcf || ''}
                      onChange={(e) => setNewPlayerIdFcf(e.target.value)}
                      placeholder="Ej: 181165"
                      className="w-full bg-black/40 border border-white/10 rounded-xl p-3 text-white font-mono font-bold focus:border-emerald-500 outline-none"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-zinc-400 uppercase tracking-wider">Alias / Apodo (Opcional)</label>
                    <input
                      type="text"
                      value={newPlayerAlias}
                      onChange={(e) => setNewPlayerAlias(e.target.value)}
                      placeholder="Ej: Pol, Santos, Chino..."
                      className="w-full bg-black/40 border border-white/10 rounded-xl p-3 text-white font-bold focus:border-emerald-500 outline-none"
                    />
                  </div>
                </div>

                {/* Tarjeta unificada: Equipo Base, Situación y Cesiones */}
                {(() => {
                  const primaryStatusOptions: PlayerStatus[] = ['squad', 'loan_season', 'loan_temporary', 'uncalled', 'dropped'];
                  const isActiveLoanStatus = newPlayerStatus === 'loan_season' || newPlayerStatus === 'loan_temporary';
                  const hasSeasonalSourceOption = Boolean(
                    newPlayerStatus === 'loan_temporary' &&
                    resolvedSeasonalTeamId &&
                    resolvedSeasonalTeamId !== originId
                  );
                  const effectiveSporadicSourceId =
                    newPlayerStatus === 'loan_temporary' &&
                    hasSeasonalSourceOption &&
                    newPlayerSporadicOriginTeamId !== originId
                      ? (newPlayerSporadicOriginTeamId || resolvedSeasonalTeamId!)
                      : originId;
                  const sendingTeamObj = teams.find((ct) => ct.id === effectiveSporadicSourceId) || originTeamObj;
                  const destSelectValue =
                    newPlayerDestinationTeamId &&
                    newPlayerDestinationTeamId !== originId &&
                    newPlayerDestinationTeamId !== effectiveSporadicSourceId
                      ? newPlayerDestinationTeamId
                      : (newPlayerStatus === 'loan_season' && newPlayerDestinationTeamId && newPlayerDestinationTeamId !== originId
                          ? newPlayerDestinationTeamId
                          : '');

                  const eligibleDestTeams = isActiveLoanStatus
                    ? teams.filter((tm) => {
                        if (!isTeamInMyClub(tm, clubProfile)) return false;
                        if (tm.id === originId || tm.id === effectiveSporadicSourceId) return false;
                        if (!sendingTeamObj) return true;
                        const effectivePlayerRec: Player = {
                          ...(editRec || {
                            id: 'draft',
                            teamId: sendingTeamObj.id,
                            name: newPlayerName,
                            number: newPlayerNumber,
                            position: newPlayerPosition,
                            photoUrl: '',
                            stats: { goals: 0, assists: 0, yellowCards: 0, redCards: 0, fouls: 0, minutesPlayed: 0, matchesPlayed: 0 },
                          }),
                          gender: newPlayerGender,
                          isFemenino: newPlayerGender === 'F',
                        };
                        return validateLoanEligibility(
                          sendingTeamObj,
                          tm,
                          competitions,
                          clubProfile,
                          effectivePlayerRec,
                          matchesForLists
                        ).allowed;
                      })
                    : [];

                  const activeReturnLoan = tempLoanRec || seasonLoanRec;
                  const quickReturnTargetId = tempLoanRec
                    ? (resolvedSeasonalTeamId || originId)
                    : originId;
                  const quickReturnTeamObj = teams.find((tm) => tm.id === quickReturnTargetId);

                  // Build live preview of teams & resulting statuses
                  const previewTeamMap = new Map<string, { team?: Team; role: string; resultingStatus: string; record?: Player }>();
                  for (const rec of personRecords) {
                    const tm = teams.find((x) => x.id === rec.teamId);
                    let resultingStatus = getPlayerStatusText(rec.status || 'squad', t);
                    let role = rec.teamId === originId ? 'Equipo Base' : 'Vinculado';

                    if (newPlayerStatus === 'dropped') {
                      resultingStatus = 'Baja (en todos los equipos)';
                    } else if (newPlayerStatus === 'squad') {
                      resultingStatus = rec.teamId === originId ? 'Plantilla' : 'Cesión Disponible';
                    } else if (newPlayerStatus === 'uncalled') {
                      if (rec.teamId === originId) resultingStatus = 'Desconvocado';
                    } else if (newPlayerStatus === 'loan_season') {
                      if (rec.teamId === originId) resultingStatus = 'Devolución disponible';
                      else if (rec.teamId === destSelectValue) {
                        role = 'Destino temporada';
                        resultingStatus = 'Cesión Temporada (plantilla activa)';
                      } else {
                        resultingStatus = 'Cesión Disponible';
                      }
                    } else if (newPlayerStatus === 'loan_temporary') {
                      if (rec.teamId === originId) {
                        resultingStatus = 'Devolución disponible';
                      } else if (
                        effectiveSporadicSourceId !== originId &&
                        rec.teamId === effectiveSporadicSourceId
                      ) {
                        role = 'Cesión Temporada';
                        resultingStatus = destSelectValue ? 'Devolución puntual' : 'Cesión Temporada';
                      } else if (rec.teamId === destSelectValue) {
                        role = 'Destino puntual';
                        resultingStatus = 'Cesión Puntual';
                      } else {
                        resultingStatus = 'Cesión Disponible';
                      }
                    }

                    previewTeamMap.set(rec.teamId, { team: tm, role, resultingStatus, record: rec });
                  }

                  if (originId && !previewTeamMap.has(originId)) {
                    previewTeamMap.set(originId, {
                      team: originTeamObj,
                      role: 'Equipo Base',
                      resultingStatus:
                        newPlayerStatus === 'dropped'
                          ? 'Baja'
                          : newPlayerStatus === 'uncalled'
                            ? 'Desconvocado'
                            : isActiveLoanStatus
                              ? 'Devolución disponible'
                              : 'Plantilla',
                    });
                  }

                  if (isActiveLoanStatus && destSelectValue && !previewTeamMap.has(destSelectValue)) {
                    previewTeamMap.set(destSelectValue, {
                      team: teams.find((x) => x.id === destSelectValue),
                      role: newPlayerStatus === 'loan_season' ? 'Destino temporada' : 'Destino puntual',
                      resultingStatus:
                        newPlayerStatus === 'loan_season'
                          ? 'Cesión Temporada (plantilla activa)'
                          : 'Cesión Puntual',
                    });
                  }

                  const previewEntries = Array.from(previewTeamMap.entries());

                  return (
                    <div className="p-3.5 sm:p-4 rounded-2xl bg-zinc-900/90 border border-white/10 space-y-4">
                      {/* 1. Equipo Base */}
                      <div className="space-y-1.5">
                        <label className="text-xs font-bold text-zinc-300 uppercase tracking-wider flex items-center gap-1.5">
                          <Building2 className="w-3.5 h-3.5 text-emerald-400" />
                          <span>Equipo Base / Ficha Oficial</span>
                        </label>
                        <select
                          value={originId}
                          onChange={(e) => {
                            const val = e.target.value;
                            setNewPlayerOriginalTeamId(val || undefined);
                            if (!isActiveLoanStatus && val) {
                              setNewPlayerTeamId(val);
                            }
                            if (newPlayerDestinationTeamId === val) {
                              setNewPlayerDestinationTeamId('');
                            }
                            if (newPlayerSporadicOriginTeamId === originId || !newPlayerSporadicOriginTeamId) {
                              setNewPlayerSporadicOriginTeamId(val || undefined);
                            }
                          }}
                          className="w-full bg-black/40 border border-white/10 rounded-xl p-2.5 text-sm text-white font-bold focus:border-emerald-500 outline-none cursor-pointer"
                        >
                          {teams
                            .filter((tm) => isTeamInMyClub(tm, clubProfile))
                            .map((tm) => {
                              const tSeason = resolveTeamSeason(tm, competitions, matchesForLists);
                              return (
                                <option key={`base_tm_${tm.id}`} value={tm.id}>
                                  {getTeamFullLabel(tm)} · {resolveTeamCategoryInfo(tm, competitions).label}
                                  {tSeason ? ` (${tSeason})` : ''}
                                </option>
                              );
                            })}
                        </select>
                        <p className="text-[11px] text-zinc-400">
                          {isActiveLoanStatus
                            ? 'Equipo donde el jugador conserva su ficha federativa oficial.'
                            : 'Cambiar el Equipo Base en estado Plantilla traspasa directamente al jugador.'}
                        </p>
                      </div>

                      {/* 2. Situación actual en el club */}
                      <div className="space-y-2 pt-2 border-t border-white/10">
                        <label className="text-xs font-bold text-zinc-300 uppercase tracking-wider flex items-center gap-1.5">
                          <Activity className="w-3.5 h-3.5 text-emerald-400" />
                          <span>{t('playerStatus' as any) || 'Estado en el club'}</span>
                        </label>
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                          {primaryStatusOptions.map((statusKey) => {
                            const info = PLAYER_STATUS_LABELS[statusKey];
                            const isSelected = newPlayerStatus === statusKey;
                            const statusLabel = getPlayerStatusText(statusKey, t);
                            return (
                              <button
                                key={statusKey}
                                type="button"
                                onClick={() => applyPrimaryStatusChange(statusKey)}
                                className={cn(
                                  'py-2 px-3 rounded-xl text-xs font-bold border transition-all text-left flex items-center justify-between gap-1.5 cursor-pointer',
                                  isSelected
                                    ? statusKey === 'dropped'
                                      ? 'bg-red-500/20 border-red-500 text-red-300 ring-1 ring-red-500/30'
                                      : 'bg-emerald-500/20 border-emerald-500 text-emerald-300 ring-1 ring-emerald-500/30'
                                    : 'bg-black/40 border-white/10 text-zinc-400 hover:border-white/20 hover:text-zinc-200'
                                )}
                              >
                                <div className="flex items-center gap-1.5 min-w-0">
                                  {renderPlayerStatusIcon(info.iconName, 'w-3.5 h-3.5 shrink-0')}
                                  <span className="truncate">{statusLabel}</span>
                                </div>
                                {isSelected && <Check className="w-3.5 h-3.5 shrink-0" />}
                              </button>
                            );
                          })}
                        </div>

                        {newPlayerStatus === 'dropped' && (
                          <p className="text-[11px] text-red-300/90 bg-red-950/30 border border-red-500/25 rounded-lg px-3 py-2">
                            El estado <strong>Baja</strong> se aplicará automáticamente a este jugador en todos los equipos de esta temporada donde aparezca.
                          </p>
                        )}

                        {newPlayerStatus === 'loan_temporary' && hasSeasonalSourceOption && (
                          <div className="p-2.5 rounded-xl bg-blue-950/25 border border-blue-500/25 space-y-1.5">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-blue-300 block">
                              Origen de la cesión puntual
                            </span>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                              {[
                                {
                                  id: resolvedSeasonalTeamId!,
                                  label: `${teams.find((x) => x.id === resolvedSeasonalTeamId)?.name || 'Cesión Temporada'} (Cesión Temporada)`,
                                  hint: 'Al devolver volverá aquí',
                                },
                                {
                                  id: originId,
                                  label: `${originTeamObj?.name || 'Equipo Base'} (Equipo Base)`,
                                  hint: 'Cancela cesión de temporada',
                                },
                              ].map((opt) => {
                                const selected = effectiveSporadicSourceId === opt.id;
                                return (
                                  <button
                                    key={`sporadic_src_${opt.id}`}
                                    type="button"
                                    onClick={() => {
                                      setNewPlayerSporadicOriginTeamId(opt.id);
                                      if (newPlayerDestinationTeamId === opt.id) {
                                        setNewPlayerDestinationTeamId('');
                                      }
                                    }}
                                    className={cn(
                                      'px-2.5 py-2 rounded-lg border text-left transition-all cursor-pointer',
                                      selected
                                        ? 'bg-blue-500/20 border-blue-400 text-white'
                                        : 'bg-black/30 border-white/10 text-zinc-400 hover:border-white/20'
                                    )}
                                  >
                                    <div className="text-[11px] font-bold truncate">{opt.label}</div>
                                    <div className="text-[10px] opacity-75">{opt.hint}</div>
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        )}

                        {isActiveLoanStatus && (
                          <div className="space-y-1.5 p-2.5 bg-cyan-950/20 rounded-xl border border-cyan-500/25">
                            <label className="text-[11px] font-bold text-cyan-300 uppercase tracking-wider flex items-center gap-1.5">
                              <ArrowRightLeft className="w-3.5 h-3.5 text-cyan-400" />
                              <span>
                                {newPlayerStatus === 'loan_season'
                                  ? 'Equipo Destino (Cesión de Temporada)'
                                  : 'Equipo Destino (Cesión Puntual)'}
                              </span>
                            </label>
                            <select
                              value={destSelectValue}
                              onChange={(e) => setNewPlayerDestinationTeamId(e.target.value)}
                              className="w-full bg-black/40 border border-white/10 rounded-xl p-2.5 text-sm text-white font-bold focus:border-cyan-500 outline-none cursor-pointer"
                            >
                              <option value="" disabled>
                                — Selecciona equipo destino —
                              </option>
                              {eligibleDestTeams.map((tm) => {
                                const tSeason = resolveTeamSeason(tm, competitions, matchesForLists);
                                return (
                                  <option key={`dest_tm_${tm.id}`} value={tm.id}>
                                    {getTeamFullLabel(tm)} · {resolveTeamCategoryInfo(tm, competitions).label}
                                    {tSeason ? ` (${tSeason})` : ''}
                                  </option>
                                );
                              })}
                            </select>
                            <p className="text-[11px] text-zinc-400">
                              {newPlayerStatus === 'loan_season'
                                ? 'Actúa como plantilla activa del equipo destino toda la temporada; una cesión puntual posterior volverá a ese equipo salvo cancelación.'
                                : effectiveSporadicSourceId !== originId
                                  ? `Sale desde ${teams.find((x) => x.id === effectiveSporadicSourceId)?.name || 'Cesión Temporada'} y volverá allí al devolver.`
                                  : 'Al guardar, el equipo de origen mostrará la flecha de devolución y el jugador aparecerá cedido en el destino.'}
                            </p>
                          </div>
                        )}

                        <button
                          type="button"
                          onClick={() => setNewPlayerIsInjured((prev) => !prev)}
                          className={cn(
                            'w-full p-2.5 rounded-xl border transition-all text-left flex items-center justify-between gap-2 cursor-pointer',
                            newPlayerIsInjured
                              ? 'bg-rose-500/15 border-rose-500/60 text-rose-300 ring-1 ring-rose-500/30'
                              : 'bg-black/30 border-white/10 text-zinc-400 hover:border-white/20 hover:text-zinc-200'
                          )}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <Stethoscope className={cn('w-4 h-4 shrink-0', newPlayerIsInjured ? 'text-rose-400' : 'text-zinc-500')} />
                            <div className="min-w-0">
                              <div className="text-xs font-black uppercase tracking-wider">
                                {getPlayerStatusText('injured', t)} · Prioridad
                              </div>
                              <p className="text-[10px] opacity-80 leading-snug">
                                Compatible con cualquier estado; prioriza la sección Lesionado.
                              </p>
                            </div>
                          </div>
                          <div
                            className={cn(
                              'w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors',
                              newPlayerIsInjured ? 'bg-rose-500 border-rose-400 text-black' : 'border-white/20 bg-black/40'
                            )}
                          >
                            {newPlayerIsInjured && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                          </div>
                        </button>
                      </div>

                      {/* 3. Equipos vinculados / Resultado en vivo */}
                      {(previewEntries.length > 0 || (activeReturnLoan && quickReturnTeamObj)) && (
                        <div className="pt-2.5 border-t border-white/10 space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
                              <Layers className="w-3.5 h-3.5 text-cyan-400" />
                              <span>Equipos vinculados ({previewEntries.length})</span>
                            </span>
                            {isEditingPlayer && activeReturnLoan && quickReturnTeamObj && (
                              <button
                                type="button"
                                onClick={async () => {
                                  await handleReturnPlayer(activeReturnLoan.id, quickReturnTeamObj.id);
                                  handleClose();
                                }}
                                className="px-2.5 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/30 text-[11px] font-bold flex items-center gap-1.5 transition-all cursor-pointer"
                              >
                                <Undo2 className="w-3.5 h-3.5" />
                                <span>Devolver a {getTeamCategoryWithLetter(quickReturnTeamObj) || quickReturnTeamObj.name}</span>
                              </button>
                            )}
                          </div>
                          <div className="space-y-1.5">
                            {previewEntries.map(([tmId, info]) => {
                              const canUnlinkSecondary =
                                Boolean(info.record) &&
                                personRecords.length > 1 &&
                                tmId !== originId &&
                                tmId !== destSelectValue &&
                                tmId !== effectiveSporadicSourceId;
                              return (
                                <div
                                  key={`linked_summary_${tmId}`}
                                  className="px-3 py-2 rounded-xl bg-black/35 border border-white/10 flex items-center justify-between gap-3 text-xs"
                                >
                                  <div className="min-w-0">
                                    <div className="font-bold text-white truncate">
                                      {info.team ? getTeamFullLabel(info.team) : 'Equipo'}
                                    </div>
                                    <div className="text-[11px] text-zinc-400 flex items-center gap-1.5 flex-wrap">
                                      <span>{info.role}</span>
                                      <span aria-hidden="true">·</span>
                                      <span className="text-zinc-200 font-medium">{info.resultingStatus}</span>
                                    </div>
                                  </div>
                                  {canUnlinkSecondary && info.record && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const recToUnlink = info.record!;
                                        setConfirmation({
                                          isOpen: true,
                                          title: t('unlinkLoan'),
                                          message: `¿Quitar el registro vinculado de ${info.team ? getTeamFullLabel(info.team) : 'este equipo'}?`,
                                          type: 'danger',
                                          onConfirm: async () => {
                                            await deletePlayer(recToUnlink.id);
                                          },
                                        });
                                      }}
                                      className="p-1.5 rounded-lg text-zinc-400 hover:text-red-300 hover:bg-red-500/15 transition-colors cursor-pointer shrink-0"
                                      title={t('unlinkLoan') || 'Desvincular equipo'}
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })()}

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-zinc-500 uppercase">{t('number')}</label>
                    <input
                      type="number"
                      value={newPlayerNumber}
                      onChange={(e) => setNewPlayerNumber(parseInt(e.target.value) || 0)}
                      className="w-full bg-black/40 border border-white/10 rounded-xl p-3 text-white font-bold focus:border-emerald-500 outline-none"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-zinc-500 uppercase">{t('position')}</label>
                    <select
                      value={normalizePlayerPosition(newPlayerPosition)}
                      onChange={(e) => {
                        const val = e.target.value as PlayerPosition;
                        setNewPlayerPosition(val);
                        if (val !== 'ALA') setNewPlayerSide(undefined);
                        if (newPlayerSecondaryPosition === val) {
                          setNewPlayerSecondaryPosition(undefined);
                        }
                      }}
                      className="w-full bg-black/40 border border-white/10 rounded-xl p-3 text-white font-bold focus:border-emerald-500 outline-none appearance-none cursor-pointer"
                    >
                      {Object.entries(POSITION_LABELS).map(([value, label]) => (
                        <option key={value} value={value}>
                          {t(value.toLowerCase() as any) || label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Posición Alternativa (Secundaria para rotaciones) */}
                <div className="p-3 bg-black/20 rounded-xl border border-white/5 space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="w-6 h-6 rounded-lg bg-blue-500/20 text-blue-400 flex items-center justify-center text-xs font-black">
                        🔄
                      </span>
                      <div>
                        <label className="text-xs font-bold text-zinc-200 uppercase tracking-wider block">
                          Posición Alternativa
                        </label>
                        <span className="text-[10px] text-zinc-400 block">
                          Prioridad secundaria para rotaciones tácticas (1-2-1)
                        </span>
                      </div>
                    </div>
                    {newPlayerSecondaryPosition && (
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-500/20 text-blue-400 border border-blue-500/30">
                        {POSITION_LABELS[newPlayerSecondaryPosition]}
                      </span>
                    )}
                  </div>

                  <select
                    value={newPlayerSecondaryPosition || ''}
                    onChange={(e) => {
                      const val = e.target.value;
                      setNewPlayerSecondaryPosition(val ? (val as PlayerPosition) : undefined);
                    }}
                    className="w-full bg-black/40 border border-white/10 rounded-xl p-3 text-white text-sm font-bold focus:border-blue-500 outline-none appearance-none cursor-pointer"
                  >
                    <option value="">Ninguna (Solo posición oficial)</option>
                    {Object.entries(POSITION_LABELS)
                      .filter(([posKey]) => posKey !== newPlayerPosition)
                      .map(([posKey]) => (
                        <option key={posKey} value={posKey}>
                          {t(posKey.toLowerCase() as any)} (Alternativa)
                        </option>
                      ))}
                  </select>
                </div>

                {newPlayerPosition === 'ALA' && (
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-zinc-500 uppercase">{t('side') || 'Lado'}</label>
                    <div className="grid grid-cols-3 gap-2">
                      {[
                        { id: undefined, label: t('none') || 'Ninguno' },
                        { id: 'IZQ', label: t('ala_izq') || 'Izquierda' },
                        { id: 'DER', label: t('ala_der') || 'Derecha' },
                      ].map((side) => (
                        <button
                          key={String(side.id)}
                          type="button"
                          onClick={() => setNewPlayerSide(side.id as any)}
                          className={cn(
                            'py-2 px-3 rounded-lg text-xs font-bold border transition-all',
                            newPlayerSide === side.id
                              ? 'bg-emerald-500/20 border-emerald-500 text-emerald-500'
                              : 'bg-black/40 border-white/10 text-zinc-400 hover:border-white/20'
                          )}
                        >
                          {side.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="space-y-2 p-3 bg-black/20 rounded-xl border border-white/5">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs font-bold text-zinc-400 uppercase tracking-wider flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5 text-pink-400" />
                      <span>Género / Categoría FCF</span>
                    </label>
                    <span className="text-[10px] text-zinc-400">Habilita cesiones a equipos femeninos</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setNewPlayerGender('M')}
                      className={cn(
                        'py-2.5 px-3 rounded-xl text-xs font-bold border transition-all flex items-center justify-center gap-2 cursor-pointer',
                        newPlayerGender === 'M'
                          ? 'bg-blue-500/20 border-blue-500 text-blue-300 ring-1 ring-blue-500/30'
                          : 'bg-black/40 border-white/10 text-zinc-400 hover:border-white/20 hover:text-zinc-200'
                      )}
                    >
                      <span>Masculino</span>
                      {newPlayerGender === 'M' && <Check className="w-3.5 h-3.5 text-blue-400" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => setNewPlayerGender('F')}
                      className={cn(
                        'py-2.5 px-3 rounded-xl text-xs font-bold border transition-all flex items-center justify-center gap-2 cursor-pointer',
                        newPlayerGender === 'F'
                          ? 'bg-pink-500/20 border-pink-500 text-pink-300 ring-1 ring-pink-500/30'
                          : 'bg-black/40 border-white/10 text-zinc-400 hover:border-white/20 hover:text-zinc-200'
                      )}
                    >
                      <span>Femenino</span>
                      {newPlayerGender === 'F' && <Check className="w-3.5 h-3.5 text-pink-400" />}
                    </button>
                  </div>
                </div>

                <div className="flex items-center gap-2 p-3 bg-black/20 rounded-xl border border-white/5">
                  <input
                    type="checkbox"
                    id="is-captain"
                    checked={newPlayerIsCaptain}
                    onChange={(e) => setNewPlayerIsCaptain(e.target.checked)}
                    className="w-4 h-4 rounded border-white/10 bg-black/40 text-emerald-500 focus:ring-emerald-500"
                  />
                  <label htmlFor="is-captain" className="text-xs font-bold text-zinc-300 uppercase cursor-pointer select-none">
                    {t('captain')}
                  </label>
                </div>

                {/* Fuerza del Jugador (0 al 10, por defecto 5) */}
                <div className="p-3 bg-black/20 rounded-xl border border-white/5 space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="w-6 h-6 rounded-lg bg-amber-500/20 text-amber-400 flex items-center justify-center text-xs font-black">
                        ⚡
                      </span>
                      <div>
                        <label className="text-xs font-bold text-zinc-200 uppercase tracking-wider block">
                          Fuerza ({newPlayerStrength}/10)
                        </label>
                        <span className="text-[10px] text-zinc-400 block">
                          Equilibrio para rotaciones (por defecto 5)
                        </span>
                      </div>
                    </div>
                    <span
                      className={cn(
                        'px-2.5 py-1 rounded-lg text-xs font-black font-mono border',
                        newPlayerStrength >= 8
                          ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30'
                          : newPlayerStrength >= 5
                            ? 'bg-blue-500/20 text-blue-400 border-blue-500/30'
                            : 'bg-amber-500/20 text-amber-400 border-amber-500/30'
                      )}
                    >
                      {newPlayerStrength} / 10
                    </span>
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      disabled={newPlayerStrength <= 0}
                      onClick={() => setNewPlayerStrength((prev) => Math.max(0, prev - 1))}
                      className="w-8 h-8 rounded-lg bg-zinc-800 hover:bg-zinc-700 disabled:opacity-40 text-white font-bold flex items-center justify-center transition-colors cursor-pointer"
                    >
                      -
                    </button>

                    <input
                      type="range"
                      min={0}
                      max={10}
                      step={1}
                      value={newPlayerStrength}
                      onChange={(e) => setNewPlayerStrength(parseInt(e.target.value) || 0)}
                      className="flex-1 accent-amber-400 h-2 bg-zinc-800 rounded-lg cursor-pointer"
                    />

                    <button
                      type="button"
                      disabled={newPlayerStrength >= 10}
                      onClick={() => setNewPlayerStrength((prev) => Math.min(10, prev + 1))}
                      className="w-8 h-8 rounded-lg bg-zinc-800 hover:bg-zinc-700 disabled:opacity-40 text-white font-bold flex items-center justify-center transition-colors cursor-pointer"
                    >
                      +
                    </button>
                  </div>

                  <div className="flex justify-between items-center text-[9px] text-zinc-500 font-bold px-1">
                    <span>0 (Menor)</span>
                    <button
                      type="button"
                      onClick={() => setNewPlayerStrength(5)}
                      className="text-zinc-400 hover:text-white underline cursor-pointer"
                    >
                      Por defecto (5)
                    </button>
                    <span>10 (Mayor)</span>
                  </div>
                </div>

                <div className="pt-4 flex gap-3">
                  <button
                    type="button"
                    onClick={handleClose}
                    className="flex-1 bg-zinc-800 hover:bg-zinc-700 text-white font-bold py-3 rounded-xl transition-all"
                  >
                    {t('cancel')}
                  </button>
                  <button
                    type="submit"
                    disabled={!newPlayerName.trim() || isUploadingImage || isSubmittingPlayer}
                    className="flex-1 bg-emerald-500 hover:bg-emerald-400 text-black font-bold py-3 rounded-xl transition-all shadow-lg shadow-emerald-500/20 disabled:opacity-50"
                  >
                    {isUploadingImage || isSubmittingPlayer ? t('processing') : t('accept')}
                  </button>
                </div>

                {isEditingPlayer &&
                  (() => {
                    const actualEditingId = isEditingPlayer.startsWith('origin_virtual_')
                      ? isEditingPlayer.replace('origin_virtual_', '')
                      : isEditingPlayer;
                    const editingPlayerObj = players.find((p) => p.id === actualEditingId);
                    const isLoanedInThisTeam = Boolean(
                      editingPlayerObj?.originalTeamId && editingPlayerObj.originalTeamId !== editingPlayerObj.teamId
                    );
                    const originTeamObj = isLoanedInThisTeam
                      ? teams.find((tm) => tm.id === editingPlayerObj?.originalTeamId)
                      : null;
                    const originTeamLabel = originTeamObj
                      ? getTeamCategoryWithLetter(originTeamObj)
                      : t('originTeam' as any) || 'su equipo de origen';

                    return (
                      <div className="pt-2 border-t border-white/10 mt-2">
                        {isLoanedInThisTeam ? (
                          <button
                            type="button"
                            onClick={() => {
                              const playerIdToDelete = actualEditingId;
                              setConfirmation({
                                isOpen: true,
                                title: t('unlinkLoan'),
                                message: `¿Deseas desvincular a ${editingPlayerObj?.name || 'este jugador'} de este equipo? Se eliminará de este equipo, pero su ficha seguirá intacta en su equipo de origen (${originTeamLabel}).`,
                                type: 'danger',
                                onConfirm: async () => {
                                  await deletePlayer(playerIdToDelete);
                                  handleClose();
                                  setToast({
                                    message: `Cesión de ${editingPlayerObj?.name || 'jugador'} desvinculada. Su ficha original permanece en ${originTeamLabel}.`,
                                    type: 'success',
                                  });
                                },
                              });
                            }}
                            className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl text-amber-400 hover:text-amber-300 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/20 text-xs font-bold transition-all"
                          >
                            <UserMinus className="w-4 h-4" />
                            <span>{t('unlinkLoan')}</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              const playerIdToDelete = actualEditingId;
                              setConfirmation({
                                isOpen: true,
                                title: t('deletePlayer'),
                                message: t('deletePlayerConfirm'),
                                type: 'danger',
                                onConfirm: async () => {
                                  await deletePlayer(playerIdToDelete);
                                  handleClose();
                                },
                              });
                            }}
                            className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl text-red-400 hover:text-red-300 bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 text-xs font-bold transition-all"
                          >
                            <Trash2 className="w-4 h-4" />
                            <span>{t('deletePlayer')}</span>
                          </button>
                        )}
                      </div>
                    );
                  })()}
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
