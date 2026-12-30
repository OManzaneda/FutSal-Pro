import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { BarChart3, X, ArrowLeftRight } from 'lucide-react';
import { PlayerAvatar } from './PlayerAvatar';
import { Match, Player, Team } from '../types';
import { cn } from '../lib/utils';

interface LiveStatsModalProps {
  isOpen: boolean;
  match: Match | null;
  viewingMatchDetails: Match | null;
  teams: Team[];
  players: Player[];
  currentMatchStats: Record<string, any>;
  matchRemovedPlayerIds: Set<string>;
  eventIconSettings: Record<string, any>;
  formatTime: (seconds: number) => string;
  getMatchPlayerNumber: (playerId: string, match: Match, players: Player[]) => number | undefined;
  isMatchPlayerCaptain: (playerId: string | undefined, match: Match, players: Player[]) => boolean;
  getEventColorClasses: (event: any, match: Match) => string;
  getEventIcon: (type: string, isStarter?: boolean, size?: number, event?: any) => React.ReactNode;
  onClose: () => void;
  onSaveReport: (matchId: string) => void;
  t: (key: any) => string;
}

export const LiveStatsModal: React.FC<LiveStatsModalProps> = ({
  isOpen,
  match,
  viewingMatchDetails,
  teams,
  players,
  currentMatchStats,
  matchRemovedPlayerIds,
  eventIconSettings,
  formatTime,
  getMatchPlayerNumber,
  isMatchPlayerCaptain,
  getEventColorClasses,
  getEventIcon,
  onClose,
  onSaveReport,
  t,
}) => {
  return (
    <AnimatePresence>
      {isOpen && match && (
        <div className="fixed inset-0 z-[300] flex items-center justify-center p-4 bg-black/90 backdrop-blur-md">
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            className="bg-zinc-900 border border-white/10 rounded-3xl p-6 max-w-2xl w-full max-h-[calc(100dvh-2rem)] overflow-y-auto scrollbar-thin scrollbar-thumb-zinc-800"
          >
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-xl font-black flex items-center gap-2">
                <BarChart3 className="text-emerald-500" />
                {t('liveStats')}
              </h2>
              <button onClick={onClose} className="text-zinc-500 hover:text-white">
                <X className="w-6 h-6" />
              </button>
            </div>

            <div className="space-y-6">
              <div className="grid grid-cols-2 gap-4">
                <div className="p-4 bg-black/40 rounded-2xl border border-white/5 text-center">
                  <p className="text-[10px] text-zinc-500 uppercase font-black tracking-widest mb-1">{t('result')}</p>
                  <p className="text-3xl font-black text-white">
                    {match.scoreA} - {match.scoreB}
                  </p>
                </div>
                <div className="p-4 bg-black/40 rounded-2xl border border-white/5 text-center">
                  <p className="text-[10px] text-zinc-500 uppercase font-black tracking-widest mb-1">{t('time')}</p>
                  <p className="text-3xl font-black text-white">{formatTime(match.duration)}</p>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-white/5">
                      <th className="py-3 text-[10px] font-black text-zinc-500 uppercase tracking-widest">{t('player')}</th>
                      <th className="py-3 text-[10px] font-black text-zinc-500 uppercase tracking-widest text-center">T</th>
                      <th className="py-3 text-[10px] font-black text-zinc-500 uppercase tracking-widest text-center">#</th>
                      <th className="py-3 text-[10px] font-black text-zinc-500 uppercase tracking-widest text-center">G</th>
                      <th className="py-3 text-[10px] font-black text-zinc-500 uppercase tracking-widest text-center">A</th>
                      <th className="py-3 text-[10px] font-black text-zinc-500 uppercase tracking-widest text-center">TA</th>
                      <th className="py-3 text-[10px] font-black text-zinc-500 uppercase tracking-widest text-center">TR</th>
                      <th className="py-3 text-[10px] font-black text-zinc-500 uppercase tracking-widest text-center">E</th>
                      <th className="py-3 text-[10px] font-black text-zinc-500 uppercase tracking-widest text-right">Min</th>
                    </tr>
                  </thead>
                  <tbody>
                    {Object.entries(currentMatchStats)
                      .filter(([id]) => {
                        if (matchRemovedPlayerIds.has(id)) return false;
                        const p = players.find((player) => player.id === id);
                        if (!p) return false;
                        const matchTeamId = match.isMyTeamLocal !== false ? match.teamAId : match.teamBId;
                        return p.teamId === matchTeamId;
                      })
                      .sort(([idA], [idB]) => {
                        const pA = players.find((p) => p.id === idA);
                        const pB = players.find((p) => p.id === idB);
                        return (pA?.number || 0) - (pB?.number || 0);
                      })
                      .map(([id, stats]: [string, any]) => (
                        <tr key={id} className="border-b border-white/5 hover:bg-white/5 transition-colors">
                          <td className="py-3">
                            <div className="flex items-center gap-2">
                              <PlayerAvatar
                                player={players.find((p) => p.id === id)}
                                viewingTeamId={match.isMyTeamLocal !== false ? match.teamAId : match.teamBId}
                                className="w-6 h-6 rounded-full"
                              />
                              <span className="text-xs font-bold text-white">{stats.name}</span>
                            </div>
                          </td>
                          <td className="py-3 text-center">
                            {(match.initialLineupA || []).includes(id) || (match.initialLineupB || []).includes(id) ? (
                              <span className="text-emerald-500 font-black text-xs">T</span>
                            ) : (
                              <span className="text-zinc-700 text-xs">-</span>
                            )}
                          </td>
                          <td className="py-3 text-center text-xs font-mono text-zinc-400">
                            {getMatchPlayerNumber(id, match, players) ?? players.find((p) => p.id === id)?.number ?? '-'}
                          </td>
                          <td className="py-3 text-center text-xs font-black text-emerald-500">{stats.goals}</td>
                          <td className="py-3 text-center text-xs font-black text-blue-500">{stats.assists}</td>
                          <td className="py-3 text-center text-xs font-black text-yellow-500">{stats.yellowCards}</td>
                          <td className="py-3 text-center text-xs font-black text-red-500">{stats.redCards}</td>
                          <td className="py-3 text-center text-xs font-black text-zinc-400">{stats.entryCount}</td>
                          <td className="py-3 text-right text-xs font-mono text-zinc-400">{formatTime(stats.timePlayed)}</td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>

              {/* Match Events in Live Stats */}
              <div className="space-y-4">
                <h3 className="text-sm font-black text-zinc-500 uppercase tracking-widest">{t('events')}</h3>
                <div className="space-y-2 max-h-60 overflow-y-auto pr-2 custom-scrollbar">
                  {(match.events || []).length === 0 ? (
                    <p className="text-xs text-zinc-500 italic">{t('noEventsRecorded')}</p>
                  ) : (
                    <>
                      {(() => {
                        const starterIds = new Set(
                          (match.events || [])
                            .filter((e) => e.type === 'STARTER' || (e.type === 'CONVOCADO' && e.isStarter))
                            .map((e) => e.playerId)
                        );
                        const seenStarters = new Set();

                        return (match.events || [])
                          .filter((e) => {
                            if (e.type === 'UNCALLED') return false;
                            if (e.playerId && matchRemovedPlayerIds.has(e.playerId)) return false;
                            if (e.type === 'SUBSTITUTION' && e.relatedPlayerId && matchRemovedPlayerIds.has(e.relatedPlayerId))
                              return false;
                            if (e.type === 'CONVOCADO' && !e.isStarter) return false;
                            if (e.type === 'BREAK_START' || e.type === 'BREAK_END') return false;

                            const isStarterEvent = e.type === 'STARTER' || (e.type === 'CONVOCADO' && e.isStarter);
                            if (isStarterEvent) {
                              if (seenStarters.has(e.playerId)) return false;
                              seenStarters.add(e.playerId);
                              return true;
                            }

                            if (
                              e.type === 'SUB_IN' &&
                              e.timestamp === 0 &&
                              e.period === 1 &&
                              starterIds.has(e.playerId) &&
                              !e.isBreak
                            ) {
                              return false;
                            }

                            return true;
                          })
                          .sort((a, b) => {
                            const periodA = a.type === 'PENALTY_SHOOTOUT_KICK' || a.period === 99 ? 99 : a.period;
                            const periodB = b.type === 'PENALTY_SHOOTOUT_KICK' || b.period === 99 ? 99 : b.period;
                            if (periodA !== periodB) return periodA - periodB;
                            const getGroup = (type: string, isStarter?: boolean, isBreak?: boolean) => {
                              if (isStarter || type === 'STARTER' || type === 'CONVOCADO' || type === 'UNCALLED') return 0;
                              if (type === 'PERIOD_START') return 1;
                              if (type === 'PERIOD_END') return 3;
                              if (type === 'BREAK_START') return 4;
                              if (type === 'BREAK_END') return 6;
                              if (type === 'PENALTY_SHOOTOUT_KICK') return 7;
                              if (isBreak) return 5;
                              return 2;
                            };
                            const groupA = getGroup(a.type, a.isStarter, a.isBreak);
                            const groupB = getGroup(b.type, b.isStarter, b.isBreak);
                            if (groupA !== groupB) return groupA - groupB;

                            if (groupA === 0 || groupA === 5) {
                              const getPrePriority = (e: any) => {
                                if (e.type === 'STARTER' || (e.type === 'CONVOCADO' && e.isStarter)) return 1;
                                if (e.type === 'CONVOCADO') return 2;
                                if (e.type === 'UNCALLED') return 3;
                                return 4;
                              };
                              const prioA = getPrePriority(a);
                              const prioB = getPrePriority(b);
                              if (prioA !== prioB) return prioA - prioB;

                              const pA = players.find((p) => p.id === a.playerId);
                              const pB = players.find((p) => p.id === b.playerId);
                              const numA = pA?.number !== undefined ? pA.number : 999;
                              const numB = pB?.number !== undefined ? pB.number : 999;
                              if (numA !== numB) return numA - numB;
                              const nameA = pA?.name || '';
                              const nameB = pB?.name || '';
                              return nameA.localeCompare(nameB);
                            }

                            return a.timestamp - b.timestamp;
                          })
                          .map((event) => {
                            const isStarter =
                              event.isStarter ||
                              (match.events || []).some((se) => se.type === 'STARTER' && se.playerId === event.playerId);
                            const isCaptain = isMatchPlayerCaptain(event.playerId, match, players);

                            return (
                              <div
                                key={event.id}
                                className="flex items-center justify-between p-3 bg-black/40 rounded-xl border border-white/5"
                              >
                                <div className="flex items-center gap-3">
                                  <span className="font-mono text-[10px] text-zinc-500">
                                    {event.type === 'PENALTY_SHOOTOUT_KICK' || event.period === 99
                                      ? 'PEN'
                                      : isStarter || event.type === 'STARTER' || event.type === 'CONVOCADO'
                                        ? 'PRE'
                                        : event.isBreak || event.type === 'BREAK_START' || event.type === 'BREAK_END'
                                          ? `DES ${event.period}`
                                          : event.type === 'PERIOD_END' && event.period === match.settings?.periods
                                            ? 'FIN'
                                            : `${formatTime((event.period - 1) * (match.settings?.periodDuration || 25) * 60 + event.timestamp)} P${event.period}`}
                                  </span>
                                  <div
                                    className={cn(
                                      'w-6 h-6 rounded-lg shrink-0 flex items-center justify-center border border-white/10',
                                      getEventColorClasses(event, match)
                                    )}
                                    style={(() => {
                                      const myTeamId = match.isMyTeamLocal !== false ? match.teamAId : match.teamBId;
                                      const eventTeamId =
                                        event.teamId ||
                                        (event.playerId ? players.find((p) => p.id === event.playerId)?.teamId : undefined);

                                      let eventTypeKey: any = event.type;
                                      if (event.type === 'FOUL' && event.foulType) {
                                        if (event.foulType === 'NON_ACCUMULABLE') eventTypeKey = 'FOUL_NON_ACCUMULABLE';
                                        else if (event.foulType === 'PENALTY' || event.foulType === 'DOUBLE_PENALTY')
                                          eventTypeKey = 'FOUL_PENALTY';
                                        else eventTypeKey = 'FOUL_ACCUMULABLE';
                                      }

                                      if (
                                        ['GOAL', 'ASSIST', 'YELLOW_CARD', 'RED_CARD', 'FOUL', 'SUBSTITUTION', 'TIMEOUT'].includes(
                                          event.type
                                        )
                                      ) {
                                        if (eventTeamId === myTeamId) {
                                          const custom =
                                            eventIconSettings?.[eventTypeKey + '_MY_TEAM'] ||
                                            eventIconSettings?.[eventTypeKey] ||
                                            eventIconSettings?.['MY_TEAM'];
                                          if (custom) return { backgroundColor: custom.bgColor, borderColor: custom.bgColor };
                                        } else if (eventTeamId) {
                                          const custom =
                                            eventIconSettings?.[eventTypeKey + '_RIVAL_TEAM'] ||
                                            eventIconSettings?.[eventTypeKey] ||
                                            eventIconSettings?.['RIVAL_TEAM'];
                                          if (custom) return { backgroundColor: custom.bgColor, borderColor: custom.bgColor };
                                        }
                                      }

                                      const systemCustom =
                                        eventIconSettings?.[eventTypeKey + '_SYSTEM'] ||
                                        eventIconSettings?.[eventTypeKey] ||
                                        eventIconSettings?.[event.type];
                                      if (systemCustom)
                                        return { backgroundColor: systemCustom.bgColor, borderColor: systemCustom.bgColor };

                                      return {};
                                    })()}
                                  >
                                    {getEventIcon(event.type, event.isStarter, 14, event)}
                                  </div>
                                  <div className="flex flex-col">
                                    <span className="text-xs font-black uppercase tracking-tight flex items-center gap-2">
                                      {event.type === 'SUBSTITUTION'
                                        ? t('substitution')
                                        : event.type === 'SUB_IN'
                                          ? t('playerIn')
                                          : event.type === 'SUB_OUT'
                                            ? t('playerOut')
                                            : event.type === 'TIMEOUT'
                                              ? (
                                                  <span className="flex items-center gap-1">
                                                    {t('timeout')}
                                                    {event.duration !== undefined && (
                                                      <span className="text-fuchsia-500 font-bold">
                                                        ({formatTime(event.duration)})
                                                      </span>
                                                    )}
                                                  </span>
                                                )
                                              : event.type === 'GOAL'
                                                ? t('goal')
                                                : event.type === 'ASSIST'
                                                  ? t('assist')
                                                  : event.type === 'YELLOW_CARD'
                                                    ? t('yellowCard')
                                                    : event.type === 'RED_CARD'
                                                      ? t('redCard')
                                                      : event.type === 'FOUL'
                                                        ? t('foul')
                                                        : event.type === 'PERIOD_START'
                                                          ? event.period === 1
                                                            ? t('periodStart')
                                                            : `${t('periodStart')} ${event.period}`
                                                          : event.type === 'PERIOD_END'
                                                            ? event.period === (viewingMatchDetails?.settings?.periods || 0)
                                                              ? t('periodEnd')
                                                              : `${t('periodEnd')} ${event.period}`
                                                            : event.type === 'BREAK_START'
                                                              ? `${t('breakStart')} ${event.period}`
                                                              : event.type === 'BREAK_END'
                                                                ? `${t('breakEnd')} ${event.period}`
                                                                : event.type === 'STARTER' || (event.type === 'CONVOCADO' && isStarter)
                                                                  ? t('starter')
                                                                  : event.type === 'CONVOCADO'
                                                                    ? t('convocado')
                                                                    : event.type === 'UNCALLED'
                                                                      ? t('uncalled')
                                                                      : event.type === 'PENALTY_SHOOTOUT_KICK'
                                                                        ? event.foulType === 'GOAL'
                                                                          ? t('penaltyGoal')
                                                                          : t('penaltyMiss')
                                                                        : (event.type as string).replace('_', ' ')}

                                      {event.type === 'CONVOCADO' && (
                                        <div className="flex gap-1">
                                          {isStarter && (
                                            <span className="text-[8px] bg-emerald-500/20 text-emerald-400 px-1 rounded font-black uppercase">
                                              T
                                            </span>
                                          )}
                                          {isCaptain && (
                                            <span className="text-[8px] bg-yellow-500/20 text-yellow-400 px-1 rounded font-black uppercase">
                                              C
                                            </span>
                                          )}
                                        </div>
                                      )}
                                    </span>
                                    <span className="text-[10px] font-bold text-zinc-500">
                                      {event.type === 'SUBSTITUTION' ||
                                      event.type === 'SUB_IN' ||
                                      event.type === 'SUB_OUT' ? (
                                        <span className="flex items-center gap-1">
                                          {event.type === 'SUB_IN' ? (
                                            <>
                                              {players.find((p) => p.id === event.playerId)?.name}
                                              <span className="text-emerald-500 font-bold">{t('playerIn')}</span>
                                            </>
                                          ) : event.type === 'SUB_OUT' ? (
                                            <>
                                              {players.find((p) => p.id === event.playerId)?.name}
                                              <span className="text-red-500 font-bold">{t('playerOut')}</span>
                                            </>
                                          ) : (
                                            <>
                                              {players.find((p) => p.id === event.playerId)?.name}
                                              <ArrowLeftRight className="w-2 h-2" />
                                              {event.relatedPlayerId === 'BENCH'
                                                ? t('bench')
                                                : event.relatedPlayerId?.startsWith('POS_')
                                                  ? t('pitch')
                                                  : event.relatedPlayerId && !matchRemovedPlayerIds.has(event.relatedPlayerId)
                                                    ? players.find((p) => p.id === event.relatedPlayerId)?.name
                                                    : ''}
                                            </>
                                          )}
                                        </span>
                                      ) : event.type === 'PERIOD_START' ||
                                        event.type === 'PERIOD_END' ||
                                        event.type === 'BREAK_START' ||
                                        event.type === 'BREAK_END' ? null : event.technicalMemberId ? (
                                        teams
                                          .find((tm) => tm.id === event.teamId)
                                          ?.technicalTeam?.find((m) => m.id === event.technicalMemberId)?.name ||
                                        t('coachingStaff')
                                      ) : event.playerId === 'RIVAL_TEAM' ? (
                                        t('rival')
                                      ) : (
                                        players.find((p) => p.id === event.playerId)?.name ||
                                        teams.find((tm) => tm.id === event.teamId)?.name ||
                                        (['PERIOD_START', 'PERIOD_END', 'BREAK_START', 'BREAK_END'].includes(event.type)
                                          ? ''
                                          : t('noPlayer'))
                                      )}
                                      {event.type === 'FOUL' && event.foulType && (
                                        <span className="ml-1 text-[8px] text-orange-500">({event.foulType})</span>
                                      )}
                                    </span>
                                  </div>
                                </div>
                              </div>
                            );
                          });
                      })()}
                    </>
                  )}
                </div>
              </div>

              <div className="pt-4 flex gap-3">
                <button
                  onClick={onClose}
                  className="flex-1 bg-zinc-800 hover:bg-zinc-700 text-white font-bold py-3 rounded-xl transition-all"
                >
                  {t('close')}
                </button>
                <button
                  onClick={() => onSaveReport(match.id)}
                  className="flex-1 bg-emerald-500 hover:bg-emerald-400 text-black font-black py-3 rounded-xl transition-all shadow-lg shadow-emerald-500/20 flex items-center justify-center gap-2"
                >
                  <BarChart3 className="w-5 h-5" />
                  {t('saveReport')}
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
