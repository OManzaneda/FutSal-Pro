import React, { Suspense } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  X,
  Upload,
  Camera,
  Trash2,
  Shield,
  User,
  Trophy,
  Target,
  AlertTriangle,
  Clock,
  Star,
  FileText,
} from 'lucide-react';
import {
  Match,
  Player,
  Team,
  POSITION_LABELS,
  normalizePlayerPosition,
  getTeamCategoryWithLetter,
  getTeamFullLabel,
} from '../types';
import { cn, normalizeMatchDate } from '../lib/utils';
import { findCareerProfileForPlayer } from '../lib/playerHistory';
import { isPlayerInParsedRoster } from '../lib/leagueActaAttendance';
import { PlayerCareerTimeline } from './PlayerCareerTimeline';
import { TeamCrest } from './TeamCrest';
import { lazyWithRetry } from '../lib/lazyWithRetry';

const PlayerPerformancePieChart = lazyWithRetry(() => import('./PlayerPerformancePieChart'));

function StatBox({
  label,
  value,
  icon,
}: {
  label: string;
  value: number | string;
  icon?: React.ReactNode;
}) {
  return (
    <div className="bg-black/40 border border-white/5 rounded-2xl p-4 flex flex-col items-center justify-center relative overflow-hidden group">
      {icon && (
        <div className="absolute top-2 right-2 opacity-20 md:group-hover:opacity-40 transition-opacity">
          {icon}
        </div>
      )}
      <span className="text-2xl font-black text-white">{value}</span>
      <span className="text-[10px] uppercase text-zinc-500 font-bold tracking-widest">
        {label}
      </span>
    </div>
  );
}

export interface PlayerProfileModalProps {
  selectedPlayerProfile: string | null;
  setSelectedPlayerProfile: React.Dispatch<React.SetStateAction<string | null>>;
  players: Player[];
  teams: Team[];
  history: Match[];
  match: Match | null;
  calculatedStats: Record<string, any>;
  careerProfiles: any[];
  t: any;
  isCapturing: boolean;
  handlePhotoUpload: (playerId: string, e: React.ChangeEvent<HTMLInputElement>) => void;
  handleCameraCapture: (playerId: string) => void;
  handleDeletePlayerPhoto: (playerId: string) => void;
  handleDismissHistoryLink: (dismissKey: string) => void;
  setSelectedMatchForReport: (m: Match) => void;
}

export const PlayerProfileModal: React.FC<PlayerProfileModalProps> = ({
  selectedPlayerProfile,
  setSelectedPlayerProfile,
  players,
  teams,
  history,
  match,
  calculatedStats,
  careerProfiles,
  t,
  isCapturing,
  handlePhotoUpload,
  handleCameraCapture,
  handleDeletePlayerPhoto,
  handleDismissHistoryLink,
  setSelectedMatchForReport,
}) => {
  return (
    <AnimatePresence>
      {selectedPlayerProfile && (
        <div className="fixed inset-0 z-[100] w-full h-[100dvh] bg-zinc-950/95 backdrop-blur-md flex flex-col overflow-hidden">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            className="w-full h-full bg-zinc-950 flex flex-col relative overflow-hidden sm:rounded-none border-0"
          >
            {/* Top Header Bar */}
            <div className="flex items-center justify-between px-6 py-4 bg-black/80 border-b border-white/10 shrink-0">
              <div className="flex items-center gap-3">
                <span className="text-xs font-black text-emerald-400 uppercase tracking-widest bg-emerald-500/10 px-3 py-1 rounded-lg border border-emerald-500/20">
                  {t('playerProfile') || 'Ficha de Jugador'}
                </span>
              </div>
              <button
                onClick={() => setSelectedPlayerProfile(null)}
                className="p-2.5 bg-white/5 hover:bg-white/10 text-zinc-300 hover:text-white rounded-xl transition-colors flex items-center gap-2 text-xs font-bold cursor-pointer"
              >
                <X className="w-5 h-5" />
                <span>{t('close') || 'Cerrar'}</span>
              </button>
            </div>

            {/* Scrollable Content Area */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-8 space-y-6 scrollbar-thin scrollbar-thumb-zinc-800 max-w-5xl mx-auto w-full">
              {(() => {
                const player = players.find((p) => p.id === selectedPlayerProfile);
                if (!player) return null;
                const pStats = calculatedStats[player.id];
                const playerCareer = findCareerProfileForPlayer(player, careerProfiles);
                const isGK = player.position === 'GK';
                return (
                  <div className="space-y-6 pb-12">
                    <div className="flex flex-col sm:flex-row items-start sm:items-center gap-6 bg-zinc-900/80 p-6 rounded-3xl border border-white/10">
                      <div className="relative group shrink-0">
                        <div className="relative w-24 h-24 p-[2px]">
                          <div className="w-full h-full rounded-full overflow-hidden border-2 border-white/10 bg-zinc-800 flex items-center justify-center relative shadow-inner">
                            {player.photoUrl ? (
                              <img
                                src={player.photoUrl}
                                alt={player.name}
                                className="w-full h-full object-cover"
                                referrerPolicy="no-referrer"
                              />
                            ) : (
                              <div className="flex flex-col items-center justify-center text-zinc-400 select-none">
                                <span className="text-3xl font-black">
                                  {player.name ? player.name.charAt(0).toUpperCase() : '?'}
                                </span>
                              </div>
                            )}
                          </div>

                          {/* Player Number badge */}
                          <div
                            className={cn(
                              'absolute -bottom-1 -left-1 text-black font-black font-mono text-sm w-8 h-8 rounded-full flex items-center justify-center shadow-2xl border-2 border-zinc-950 ring-2 z-10 select-none',
                              isGK ? 'bg-amber-400 ring-amber-400/40' : 'bg-emerald-400 ring-emerald-400/40'
                            )}
                            title={`Dorsal: #${player.number}`}
                          >
                            {player.number}
                          </div>

                          {/* Position badge */}
                          {(() => {
                            const normPos = normalizePlayerPosition(player.position);
                            return (
                              <div
                                className={cn(
                                  'absolute -bottom-1 -right-1 font-black text-[9px] px-2 py-0.5 rounded-md border shadow-lg z-10 uppercase tracking-tight whitespace-nowrap backdrop-blur-sm select-none',
                                  isGK
                                    ? 'bg-amber-950/90 text-amber-300 border-amber-500/30'
                                    : 'bg-zinc-900/90 text-zinc-200 border-white/15'
                                )}
                              >
                                {POSITION_LABELS[normPos]}
                                {normPos === 'ALA' && player.side ? ` ${player.side[0]}` : ''}
                              </div>
                            );
                          })()}

                          {/* Captain badge */}
                          {player.isCaptain && (
                            <div
                              className="absolute top-0.5 left-0.5 bg-amber-500 text-black font-black text-[10px] w-6 h-6 rounded-full flex items-center justify-center shadow-lg border border-black/40 z-10"
                              title="Capitán"
                            >
                              C
                            </div>
                          )}
                        </div>
                      </div>
                      <div className="flex-1 w-full">
                        <div className="flex items-center justify-between mb-3">
                          <div>
                            <h2 className="text-3xl font-black text-white">{player.name}</h2>
                            <p
                              className={cn(
                                'font-bold uppercase tracking-widest text-xs mt-1',
                                isGK ? 'text-amber-400' : 'text-emerald-500'
                              )}
                            >
                              {t(normalizePlayerPosition(player.position).toLowerCase())} • #{player.number}{' '}
                              {player.alias && player.alias !== player.name ? `• ${player.alias}` : ''}
                            </p>
                          </div>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <label className="bg-zinc-800 hover:bg-zinc-700 px-3 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-2 cursor-pointer transition-all border border-white/5">
                            <Upload className="w-3.5 h-3.5" />
                            {t('upload')}
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={(e) => handlePhotoUpload(player.id, e)}
                            />
                          </label>
                          <button
                            onClick={() => handleCameraCapture(player.id)}
                            disabled={isCapturing}
                            className="bg-zinc-800 hover:bg-zinc-700 px-3 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all border border-white/5 disabled:opacity-50 cursor-pointer"
                          >
                            <Camera className={cn('w-3.5 h-3.5', isCapturing && 'animate-pulse')} />
                            {t('camera')}
                          </button>
                          {player.photoUrl && (
                            <button
                              onClick={() => handleDeletePlayerPhoto(player.id)}
                              className="px-3 py-2 bg-red-500/10 hover:bg-red-500/20 text-red-400 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all border border-red-500/20 cursor-pointer"
                              title={t('deletePhoto') || 'Eliminar foto'}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>{t('deletePhoto') || 'Eliminar foto'}</span>
                            </button>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Stat Boxes Grid */}
                    {isGK ? (
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        <StatBox
                          label={t('goalsConceded')}
                          value={pStats?.goalsConceded || 0}
                          icon={<Shield className="w-3 h-3 text-rose-400" />}
                        />
                        <StatBox
                          label={t('cleanSheets')}
                          value={pStats?.cleanSheets || 0}
                          icon={<Shield className="w-3 h-3 text-emerald-400" />}
                        />
                        <StatBox
                          label={t('goalsConcededPerMatch')}
                          value={
                            pStats?.matchesPlayed > 0
                              ? ((pStats?.goalsConceded || 0) / pStats.matchesPlayed).toFixed(1)
                              : '0.0'
                          }
                        />
                        <StatBox
                          label={t('matches')}
                          value={pStats?.matchesPlayed || 0}
                          icon={<User className="w-3 h-3 text-purple-500" />}
                        />
                        <StatBox
                          label={t('goals')}
                          value={pStats?.goals || 0}
                          icon={<Trophy className="w-3 h-3 text-yellow-500" />}
                        />
                        <StatBox
                          label={t('assists')}
                          value={pStats?.assists || 0}
                          icon={<Target className="w-3 h-3 text-blue-500" />}
                        />
                        <StatBox
                          label={t('foul')}
                          value={pStats?.fouls || 0}
                          icon={<AlertTriangle className="w-3 h-3 text-orange-500" />}
                        />
                        <StatBox
                          label={t('avgMinutes')}
                          value={
                            pStats?.matchesPlayed > 0
                              ? Math.floor((pStats?.minutesPlayed || 0) / 60 / pStats.matchesPlayed)
                              : '0'
                          }
                          icon={<Clock className="w-3 h-3 text-emerald-500" />}
                        />
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        <StatBox
                          label={t('goals')}
                          value={pStats?.goals || 0}
                          icon={<Trophy className="w-3 h-3 text-yellow-500" />}
                        />
                        <StatBox
                          label={t('assists')}
                          value={pStats?.assists || 0}
                          icon={<Target className="w-3 h-3 text-blue-500" />}
                        />
                        <StatBox
                          label={t('foul')}
                          value={pStats?.fouls || 0}
                          icon={<AlertTriangle className="w-3 h-3 text-orange-500" />}
                        />
                        <StatBox
                          label={t('matches')}
                          value={pStats?.matchesPlayed || 0}
                          icon={<User className="w-3 h-3 text-purple-500" />}
                        />
                        <StatBox
                          label={t('goalsPerMatch')}
                          value={
                            pStats?.matchesPlayed > 0
                              ? ((pStats?.goals || 0) / pStats.matchesPlayed).toFixed(1)
                              : '0.0'
                          }
                        />
                        <StatBox
                          label={t('assistsPerMatch')}
                          value={
                            pStats?.matchesPlayed > 0
                              ? ((pStats?.assists || 0) / pStats.matchesPlayed).toFixed(1)
                              : '0.0'
                          }
                        />
                        <StatBox
                          label={t('foulsPerMatch')}
                          value={
                            pStats?.matchesPlayed > 0
                              ? ((pStats?.fouls || 0) / pStats.matchesPlayed).toFixed(1)
                              : '0.0'
                          }
                        />
                        <StatBox
                          label={t('avgMinutes')}
                          value={
                            pStats?.matchesPlayed > 0
                              ? Math.floor((pStats?.minutesPlayed || 0) / 60 / pStats.matchesPlayed)
                              : '0'
                          }
                          icon={<Clock className="w-3 h-3 text-emerald-500" />}
                        />
                      </div>
                    )}

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div className="bg-zinc-900/80 p-5 rounded-3xl border border-white/10">
                        <h3 className="text-xs font-black text-zinc-400 uppercase mb-4 tracking-widest">
                          {t('performance')}
                        </h3>
                        <div className="h-48 w-full">
                          <Suspense
                            fallback={
                              <div className="h-full w-full flex items-center justify-center text-zinc-500 text-xs">
                                ...
                              </div>
                            }
                          >
                            <PlayerPerformancePieChart
                              goals={pStats?.goals || 0}
                              assists={pStats?.assists || 0}
                              fouls={pStats?.fouls || 0}
                              goalsLabel={t('goals')}
                              assistsLabel={t('assists')}
                              foulsLabel={t('foul')}
                            />
                          </Suspense>
                        </div>
                      </div>

                      <div className="bg-zinc-900/80 p-5 rounded-3xl border border-white/10 space-y-4">
                        <div>
                          <div className="flex justify-between items-end mb-1">
                            <h3 className="text-xs font-black text-zinc-400 uppercase tracking-widest">
                              {t('goals')}
                            </h3>
                            <span className="text-xs font-bold text-emerald-500">
                              {pStats?.goals || 0} / 10
                            </span>
                          </div>
                          <div className="h-2 w-full bg-zinc-800 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-emerald-500 transition-all duration-1000"
                              style={{ width: `${Math.min(100, ((pStats?.goals || 0) / 10) * 100)}%` }}
                            />
                          </div>
                        </div>

                        <div>
                          <div className="flex justify-between items-end mb-1">
                            <h3 className="text-xs font-black text-zinc-400 uppercase tracking-widest">
                              {t('assists')}
                            </h3>
                            <span className="text-xs font-bold text-blue-500">
                              {pStats?.assists || 0} / 10
                            </span>
                          </div>
                          <div className="h-2 w-full bg-zinc-800 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-blue-500 transition-all duration-1000"
                              style={{ width: `${Math.min(100, ((pStats?.assists || 0) / 10) * 100)}%` }}
                            />
                          </div>
                        </div>

                        <div className="bg-emerald-500/10 border border-emerald-500/20 p-3.5 rounded-2xl">
                          <p className="text-[10px] text-emerald-400 font-bold uppercase tracking-wider mb-1">
                            {t('playerQuality')}
                          </p>
                          <div className="flex items-center gap-2">
                            <div className="text-2xl font-black text-white">
                              {Math.min(
                                10,
                                ((pStats?.goals || 0) * 1.5 +
                                  (pStats?.assists || 0) * 1 +
                                  (pStats?.matchesPlayed || 0) * 0.5) /
                                  5
                              ).toFixed(1)}
                            </div>
                            <div className="flex gap-0.5">
                              {[1, 2, 3, 4, 5].map((star) => (
                                <Star
                                  key={star}
                                  className={cn(
                                    'w-3.5 h-3.5',
                                    star <=
                                      Math.round(
                                        ((pStats?.goals || 0) * 1.5 +
                                          (pStats?.assists || 0) * 1 +
                                          (pStats?.matchesPlayed || 0) * 0.5) /
                                          10
                                      )
                                      ? 'fill-yellow-500 text-yellow-500'
                                      : 'text-zinc-700'
                                  )}
                                />
                              ))}
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>

                    {playerCareer && (
                      <PlayerCareerTimeline
                        profile={playerCareer}
                        onDismissRivalLink={handleDismissHistoryLink}
                      />
                    )}

                    {/* Listado de partidos asistidos según actas FCF por fecha y equipo */}
                    {(() => {
                      const matchesList = match ? [match, ...history] : history;
                      const assistedActaMatches = matchesList
                        .filter((m) => {
                          if (!m || m.isRestDay || m.isPostponed) return false;
                          const isHome =
                            m.teamAId === player.teamId ||
                            teams.find((tm) => tm.id === m.teamAId)?.name ===
                              teams.find((tm) => tm.id === player.teamId)?.name;
                          const roster = isHome
                            ? Array.isArray(m.fcfOfficialData?.jugadores_equipo_local)
                              ? m.fcfOfficialData!.jugadores_equipo_local!
                              : []
                            : Array.isArray(m.fcfOfficialData?.jugadores_equipo_visitante)
                              ? m.fcfOfficialData!.jugadores_equipo_visitante!
                              : [];
                          const details = isHome
                            ? (m as any).lineupDetailsA || []
                            : (m as any).lineupDetailsB || [];
                          const ids = isHome ? m.lineupA || [] : m.lineupB || [];
                          const sideParsed = {
                            ids: new Set<string>([...ids]),
                            nameItems: [
                              ...roster.map((rp: any) => ({
                                name: rp.nombre || rp.name || '',
                                idFcf: rp.id || rp.id_jugador,
                              })),
                              ...details.map((ld: any) => ({
                                name: ld.name || ld.nombre,
                                idFcf: ld.id,
                              })),
                            ],
                          };
                          return (
                            (roster.length > 0 || details.length > 0 || ids.length > 0) &&
                            isPlayerInParsedRoster(player, sideParsed as any)
                          );
                        })
                        .sort((a, b) => new Date(b.date || 0).getTime() - new Date(a.date || 0).getTime());

                      if (assistedActaMatches.length === 0) return null;

                      return (
                        <div className="space-y-4">
                          <div className="flex items-center justify-between px-1">
                            <h3 className="text-xs font-black text-cyan-400 uppercase tracking-widest flex items-center gap-2">
                              <FileText className="w-4 h-4 text-cyan-400" />
                              <span>
                                Partidos asistidos en actas FCF ({assistedActaMatches.length})
                              </span>
                            </h3>
                          </div>
                          <div className="space-y-3">
                            {assistedActaMatches.map((m) => {
                              const isHome = m.teamAId === player.teamId;
                              const teamObj =
                                teams.find((tm) => tm.id === (isHome ? m.teamAId : m.teamBId)) ||
                                teams.find((tm) => tm.id === player.teamId);
                              const oppTeamId = isHome ? m.teamBId : m.teamAId;
                              const oppTeamObj =
                                teams.find((tm) => tm.id === oppTeamId) ||
                                teams.find(
                                  (tm) =>
                                    tm.name &&
                                    tm.name.toLowerCase() ===
                                      (isHome ? m.teamBName : m.teamAName)?.toLowerCase()
                                );
                              const clubTeamLabel = teamObj
                                ? getTeamCategoryWithLetter(teamObj) || getTeamFullLabel(teamObj)
                                : (isHome ? m.teamAName : m.teamBName) || 'Equipo';
                              const oppName = isHome
                                ? m.teamBName || oppTeamObj?.name
                                : m.teamAName || oppTeamObj?.name || 'Rival';
                              const dateStr = normalizeMatchDate(m.date) || 'Fecha pendiente';
                              const scoreStr =
                                m.scoreA !== undefined && m.scoreB !== undefined
                                  ? `${m.scoreA} - ${m.scoreB}`
                                  : 'VS';
                              return (
                                <div
                                  key={m.id}
                                  className="p-4 rounded-2xl bg-zinc-900/90 border border-white/10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs shadow-lg"
                                >
                                  <div className="flex items-center gap-3 shrink-0">
                                    <span className="font-mono text-zinc-400 text-[11px] bg-white/5 px-3 py-1.5 rounded-xl border border-white/5">
                                      {dateStr}
                                    </span>
                                  </div>

                                  <div className="flex-1 min-w-0 space-y-2 py-1 w-full">
                                    {/* Club Team */}
                                    <div className="flex items-center gap-2.5">
                                      <TeamCrest team={teamObj} size={28} />
                                      <span className="font-black text-emerald-400 truncate">
                                        {clubTeamLabel}
                                      </span>
                                    </div>

                                    {/* VS / Score */}
                                    <div className="pl-9">
                                      <span className="font-mono font-black text-xs px-2.5 py-0.5 rounded-md bg-white/5 text-zinc-300 border border-white/10 inline-block">
                                        {scoreStr}
                                      </span>
                                    </div>

                                    {/* Opponent Team */}
                                    <div className="flex items-center gap-2.5">
                                      <TeamCrest team={oppTeamObj} size={28} />
                                      <span className="font-bold text-white truncate">{oppName}</span>
                                    </div>

                                    {(m.jornada || m.eventTitle) && (
                                      <p className="text-[10px] text-zinc-500 pl-9 pt-0.5">
                                        {m.jornada ? `Jornada ${m.jornada}` : ''}{' '}
                                        {m.eventTitle ? `• ${m.eventTitle}` : ''}
                                      </p>
                                    )}
                                  </div>

                                  <div className="shrink-0 self-center sm:self-auto w-full sm:w-auto flex justify-end">
                                    <button
                                      onClick={() => setSelectedMatchForReport(m)}
                                      className="px-4 py-2.5 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-300 border border-cyan-500/30 text-xs font-bold flex items-center gap-2 transition-colors cursor-pointer shadow-sm w-full sm:w-auto justify-center"
                                      title="Ver acta oficial del partido"
                                    >
                                      <FileText className="w-4 h-4 text-cyan-400" />
                                      <span>Ver Acta</span>
                                    </button>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                );
              })()}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
