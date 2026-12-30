import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ArrowLeft,
  Settings,
  MessageCircle,
  Upload,
  Plus,
  MapPin,
  ExternalLink,
  Wand2,
  Info,
  Download,
  FileImage,
  LogIn,
  LogOut,
  Edit2,
  Trash2
} from 'lucide-react';
import {
  Match,
  MatchEvent,
  Player,
  Team,
  Competition,
  getTeamDisplayName,
  getGoogleMapsUrl,
  getMatchCategoryBadgeInfo
} from '../types';
import { TeamCrest } from './TeamCrest';
import { PlayerTimeChart } from './PlayerTimeChart';
import { calculateMatchStats, getMatchUncalledPlayerIds, isMatchPlayerCaptain, getMatchPlayerNumber } from '../lib/matchUtils';
import { cn } from '../lib/utils';

interface MatchDetailsStatsSummary {
  entries: [string, any][];
  averageTime: number;
  averageGk: number;
  averageFixo: number;
  averageAla: number;
  averagePivo: number;
  rawStats: Record<string, any>;
}

interface MatchDetailsModalProps {
  viewingMatchDetails: Match | null;
  setViewingMatchDetails: React.Dispatch<React.SetStateAction<Match | null>>;
  viewingMatchDetailsStats: MatchDetailsStatsSummary;
  viewingChartPlayers: Player[];
  match: Match | null;
  history: Match[];
  players: Player[];
  teams: Team[];
  competitions: Competition[];
  eventIconSettings: Record<string, any>;
  isGenerating: boolean;
  setIsGenerating: (val: boolean) => void;
  isAddingManualEvent: boolean;
  setIsAddingManualEvent: (val: boolean) => void;
  manualEventType: MatchEvent['type'];
  setManualEventType: (val: MatchEvent['type']) => void;
  manualEventPeriod: number;
  setManualEventPeriod: (val: number) => void;
  manualEventIsBreak: boolean;
  setManualEventIsBreak: (val: boolean) => void;
  manualEventTime: number;
  setManualEventTime: (val: number) => void;
  manualEventFoulType: string;
  setManualEventFoulType: (val: string) => void;
  manualEventPlayerId: string;
  setManualEventPlayerId: (val: string) => void;
  manualEventRelatedPlayerId: string;
  setManualEventRelatedPlayerId: (val: string) => void;
  manualEventIsStarter: boolean;
  setManualEventIsStarter: (val: boolean) => void;
  manualEventIsCaptain: boolean;
  setManualEventIsCaptain: (val: boolean) => void;
  matchDetailsEventTab: 'ALL' | 'GOAL' | 'CARDS' | 'SUBSTITUTION' | 'FOUL';
  setMatchDetailsEventTab: (val: 'ALL' | 'GOAL' | 'CARDS' | 'SUBSTITUTION' | 'FOUL') => void;
  setSelectedCompetitionMatchForScore: (m: Match | null) => void;
  setIsCompetitionScoreModalOpen: (val: boolean) => void;
  setIsLegendModalOpen: (val: boolean) => void;
  setSelectedPlayerProfile: React.Dispatch<React.SetStateAction<string>>;
  setEditingEvent: (e: MatchEvent | null) => void;
  handleAddManualEvent: (matchId: string) => void | Promise<void>;
  handleAutoDistributeTime: () => void | Promise<void>;
  exportToCSV: (m: Match) => void | Promise<void>;
  handleShareWhatsApp: (m: Match) => void | Promise<void>;
  exportMatchHistory: (m: Match) => void | Promise<void>;
  getEventColorClasses: (event: MatchEvent, currentMatch: Match) => string;
  getEventIcon: (type: MatchEvent['type'], isStarter?: boolean, size?: number, event?: MatchEvent) => React.ReactNode;
  resolveMatchTeamId: (currentMatch: Match, playerId?: string, explicitTeamId?: string, teamSideFallback?: 'A' | 'B' | null) => string | undefined;
  saveData: (collection: string, id: string, data: any) => Promise<any>;
  formatTime: (seconds: number) => string;
  t: (key: any, params?: any) => string;
}

export const MatchDetailsModal: React.FC<MatchDetailsModalProps> = ({
  viewingMatchDetails,
  setViewingMatchDetails,
  viewingMatchDetailsStats,
  viewingChartPlayers,
  match,
  history,
  players,
  teams,
  competitions,
  eventIconSettings,
  isGenerating,
  setIsGenerating,
  isAddingManualEvent,
  setIsAddingManualEvent,
  manualEventType,
  setManualEventType,
  manualEventPeriod,
  setManualEventPeriod,
  manualEventIsBreak,
  setManualEventIsBreak,
  manualEventTime,
  setManualEventTime,
  manualEventFoulType,
  setManualEventFoulType,
  manualEventPlayerId,
  setManualEventPlayerId,
  manualEventRelatedPlayerId,
  setManualEventRelatedPlayerId,
  manualEventIsStarter,
  setManualEventIsStarter,
  manualEventIsCaptain,
  setManualEventIsCaptain,
  matchDetailsEventTab,
  setMatchDetailsEventTab,
  setSelectedCompetitionMatchForScore,
  setIsCompetitionScoreModalOpen,
  setIsLegendModalOpen,
  setSelectedPlayerProfile,
  setEditingEvent,
  handleAddManualEvent,
  handleAutoDistributeTime,
  exportToCSV,
  handleShareWhatsApp,
  exportMatchHistory,
  getEventColorClasses,
  getEventIcon,
  resolveMatchTeamId,
  saveData,
  formatTime,
  t
}) => {
  return (
    <AnimatePresence>
      {viewingMatchDetails && (
        <div className="fixed inset-0 z-[200] bg-zinc-950 flex flex-col overflow-x-hidden">
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            className="w-full h-full flex flex-col overflow-x-hidden"
          >
            <div className="flex justify-between items-center p-4 border-b border-white/10 shrink-0 bg-zinc-900/50 backdrop-blur-md">
              <div className="flex items-center gap-3">
                <button onClick={() => { setViewingMatchDetails(null); setIsAddingManualEvent(false); }} className="p-2 hover:bg-white/5 rounded-full text-zinc-400 hover:text-white transition-colors">
                  <ArrowLeft className="w-6 h-6" />
                </button>
                <h2 className="text-xl font-black text-white uppercase tracking-tight">{t('matchDetails')}</h2>
              </div>
              <div className="flex items-center gap-1">
                <button 
                  onClick={() => exportToCSV(viewingMatchDetails)}
                  className="p-2 hover:bg-white/5 rounded-lg text-zinc-500 hover:text-emerald-500 transition-colors"
                  title={t('exportCsv')}
                >
                  <span className="text-[10px] font-black">CSV</span>
                </button>
                <button 
                  onClick={async () => {
                    setIsGenerating(true);
                    await new Promise(r => setTimeout(r, 100));
                    await handleShareWhatsApp(viewingMatchDetails);
                    setIsGenerating(false);
                  }}
                  className="p-2 hover:bg-white/5 rounded-lg text-zinc-500 hover:text-emerald-500 transition-colors"
                  title={t('shareWhatsApp')}
                >
                  {isGenerating ? <Settings className="w-5 h-5 animate-spin" /> : <MessageCircle className="w-5 h-5" />}
                </button>
                <button 
                  onClick={async () => {
                    setIsGenerating(true);
                    await new Promise(r => setTimeout(r, 100));
                    await exportMatchHistory(viewingMatchDetails);
                    setIsGenerating(false);
                  }}
                  className="p-2 hover:bg-white/5 rounded-lg text-zinc-500 hover:text-emerald-500 transition-colors"
                  title={t('exportReport')}
                >
                  {isGenerating ? <Settings className="w-5 h-5 animate-spin" /> : <Upload className="w-5 h-5" />}
                </button>
              </div>
            </div>

            <AnimatePresence>
              {isAddingManualEvent && (
                <div className="fixed inset-0 z-[300] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
                  <motion.div 
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.9 }}
                    className="bg-zinc-900 border border-white/10 rounded-3xl max-w-sm w-full p-6 space-y-6"
                  >
                    <div className="flex justify-between items-center">
                      <h3 className="text-xl font-black">{t('addEvent')}</h3>
                      <button onClick={() => setIsAddingManualEvent(false)} className="p-2 hover:bg-white/5 rounded-full">
                        <Plus className="w-6 h-6 rotate-45 text-zinc-400" />
                      </button>
                    </div>

                    <div className="space-y-4">
                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-1">
                          <label className="text-[10px] font-bold text-zinc-500 uppercase">{t('type')}</label>
                          <select 
                            value={manualEventType}
                            onChange={(e) => setManualEventType(e.target.value as any)}
                            className="w-full bg-black/40 border border-white/10 rounded-lg p-2 text-xs font-bold text-white outline-none"
                          >
                            <option value="GOAL">{t('goal')}</option>
                            <option value="ASSIST">{t('assist')}</option>
                            <option value="YELLOW_CARD">{t('yellowCard')}</option>
                            <option value="RED_CARD">{t('redCard')}</option>
                            <option value="FOUL">{t('foul')}</option>
                            <option value="SUBSTITUTION">{t('substitution')}</option>
                            <option value="SUB_IN">{t('playerIn')}</option>
                            <option value="SUB_OUT">{t('playerOut')}</option>
                            <option value="TIMEOUT">{t('timeout')}</option>
                            <option value="UNCALLED">{t('uncalled')}</option>
                            <option value="PERIOD_START">{t('periodStart')}</option>
                            <option value="PERIOD_END">{t('periodEnd')}</option>
                            <option value="BREAK_START">{t('breakStart')}</option>
                            <option value="BREAK_END">{t('breakEnd')}</option>
                            <option value="STARTER">{t('starter')}</option>
                            <option value="CONVOCADO">{t('convocado')}</option>
                          </select>
                        </div>
                        <div className="space-y-1">
                          <label className="text-[10px] font-bold text-zinc-500 uppercase">{t('period')}</label>
                          <select 
                            value={manualEventIsBreak ? `DES_${manualEventPeriod}` : (manualEventPeriod === 0 ? 'PRE' : manualEventPeriod || 1)}
                            onChange={(e) => {
                              const val = e.target.value;
                              if (val === 'PRE') {
                                setManualEventPeriod(0);
                                setManualEventIsBreak(false);
                                setManualEventTime(0);
                              } else if (val.startsWith('DES_')) {
                                setManualEventPeriod(Number(val.split('_')[1]));
                                setManualEventIsBreak(true);
                                setManualEventTime(0);
                              } else {
                                setManualEventPeriod(Number(val));
                                setManualEventIsBreak(false);
                              }
                            }}
                            className="w-full bg-black/40 border border-white/10 rounded-lg p-2 text-xs font-bold text-white outline-none"
                          >
                            <option value="PRE">PRE</option>
                            {(() => {
                              const regPeriods = viewingMatchDetails?.settings?.regularPeriods || match?.settings?.regularPeriods || 2;
                              return (
                                <>
                                  {Array.from({ length: regPeriods }).map((_, i) => {
                                    const p = i + 1;
                                    return (
                                      <React.Fragment key={p}>
                                        <option value={p}>{p}ª {t('period')}</option>
                                        <option value={`DES_${p}`}>{t('break')} {p}</option>
                                      </React.Fragment>
                                    );
                                  })}
                                  <option value={regPeriods + 1}>PR1 ({t('extraTimeShort1' as any) || '1ª Prórroga'})</option>
                                  <option value={`DES_${regPeriods + 1}`}>DES PR1 ({t('break')} PR1)</option>
                                  <option value={regPeriods + 2}>PR2 ({t('extraTimeShort2' as any) || '2ª Prórroga'})</option>
                                  <option value={`DES_${regPeriods + 2}`}>DES PR2 ({t('break')} PR2)</option>
                                  <option value="99">PEN ({t('penaltyShootout' as any) || 'Penaltis'})</option>
                                </>
                              );
                            })()}
                          </select>
                        </div>
                        
                        {manualEventType !== 'PERIOD_START' && manualEventType !== 'STARTER' && manualEventType !== 'CONVOCADO' && manualEventType !== 'UNCALLED' && (
                          <div className="space-y-1">
                            <label className="text-[10px] font-bold text-zinc-500 uppercase">{t('time')}</label>
                            <div className="flex gap-2">
                              <select 
                                value={Math.floor((manualEventTime || 0) / 3600)} 
                                onChange={(e) => setManualEventTime(Number(e.target.value) * 3600 + (Math.floor(((manualEventTime || 0) % 3600) / 60) * 60) + ((manualEventTime || 0) % 60))}
                                className="bg-black/40 border border-white/10 rounded-xl p-3 text-sm font-bold text-white outline-none"
                              >
                                {[...Array(10).keys()].map(h => <option key={h} value={h}>{h.toString().padStart(2, '0')}</option>)}
                              </select>
                              <select 
                                value={Math.floor(((manualEventTime || 0) % 3600) / 60)} 
                                onChange={(e) => setManualEventTime((Math.floor((manualEventTime || 0) / 3600) * 3600) + Number(e.target.value) * 60 + ((manualEventTime || 0) % 60))}
                                className="bg-black/40 border border-white/10 rounded-xl p-3 text-sm font-bold text-white outline-none"
                              >
                                {[...Array(60).keys()].map(m => <option key={m} value={m}>{m.toString().padStart(2, '0')}</option>)}
                              </select>
                              <select 
                                value={(manualEventTime || 0) % 60} 
                                onChange={(e) => setManualEventTime((Math.floor((manualEventTime || 0) / 3600) * 3600) + (Math.floor(((manualEventTime || 0) % 3600) / 60) * 60) + Number(e.target.value))}
                                className="bg-black/40 border border-white/10 rounded-xl p-3 text-sm font-bold text-white outline-none"
                              >
                                {[...Array(60).keys()].map(s => <option key={s} value={s}>{s.toString().padStart(2, '0')}</option>)}
                              </select>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                    
                    {manualEventType === 'FOUL' && (
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-zinc-500 uppercase">{t('foulType')}</label>
                        <select 
                          value={manualEventFoulType}
                          onChange={(e) => setManualEventFoulType(e.target.value)}
                          className="w-full bg-black/40 border border-white/10 rounded-lg p-2 text-xs font-bold text-white outline-none"
                        >
                          <option value="">{t('selectType')}</option>
                          <option value={t('foulAccumulable')}>{t('foulAccumulable')}</option>
                          <option value={t('foulNonAccumulable')}>{t('foulNonAccumulable')}</option>
                          <option value={t('foulDoublePen')}>{t('foulDoublePen')}</option>
                          <option value={t('foulPenalty')}>{t('foulPenalty')}</option>
                        </select>
                      </div>
                    )}

                    {!['TIMEOUT', 'PERIOD_START', 'PERIOD_END'].includes(manualEventType) && (
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-zinc-500 uppercase">
                          {manualEventType === 'SUBSTITUTION' ? t('playerIn') : t('player')}
                        </label>
                        <select 
                          value={manualEventPlayerId}
                          onChange={(e) => setManualEventPlayerId(e.target.value)}
                          className="w-full bg-black/40 border border-white/10 rounded-lg p-2 text-xs font-bold text-white outline-none"
                        >
                          <option value="">{t('selectOnPitch')}</option>
                          <option value="RIVAL_TEAM">{t('rival')}</option>
                          <optgroup label={t('players')}>
                            {players.filter(p => p.teamId === viewingMatchDetails.teamAId || p.teamId === viewingMatchDetails.teamBId).map(p => (
                              <option key={p.id} value={p.id}>{p.name} ({teams.find(t => t.id === p.teamId)?.name})</option>
                            ))}
                          </optgroup>
                          <optgroup label={t('technicalTeam' as any)}>
                            {teams.filter(t => t.id === viewingMatchDetails.teamAId || t.id === viewingMatchDetails.teamBId).flatMap(t => (t.technicalTeam || []).map(m => ({ ...m, teamName: t.name }))).map(m => (
                              <option key={m.id} value={m.id}>{m.name} ({m.teamName}) - {m.role}</option>
                            ))}
                          </optgroup>
                        </select>
                      </div>
                    )}

                    {manualEventType === 'CONVOCADO' && (
                      <div className="flex gap-4 p-3 bg-black/40 border border-white/10 rounded-xl">
                        <label className="flex items-center gap-2 cursor-pointer group">
                          <div className="relative flex items-center">
                            <input 
                              type="checkbox"
                              checked={manualEventIsStarter}
                              onChange={(e) => setManualEventIsStarter(e.target.checked)}
                              className="w-5 h-5 rounded-md bg-zinc-800 border-white/10 text-emerald-500 focus:ring-emerald-500/20"
                            />
                          </div>
                          <span className="text-xs font-bold text-zinc-400 md:group-hover:text-white transition-colors uppercase tracking-widest">{t('starter')}</span>
                        </label>
                        <label className="flex items-center gap-2 cursor-pointer group">
                          <div className="relative flex items-center">
                            <input 
                              type="checkbox"
                              checked={manualEventIsCaptain}
                              onChange={(e) => setManualEventIsCaptain(e.target.checked)}
                              className="w-5 h-5 rounded-md bg-zinc-800 border-white/10 text-yellow-500 focus:ring-yellow-500/20"
                            />
                          </div>
                          <span className="text-xs font-bold text-zinc-400 md:group-hover:text-white transition-colors uppercase tracking-widest">{t('captain')}</span>
                        </label>
                      </div>
                    )}

                    {manualEventType === 'SUBSTITUTION' && (
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-zinc-500 uppercase">{t('playerOut')}</label>
                        <select 
                          value={manualEventRelatedPlayerId}
                          onChange={(e) => setManualEventRelatedPlayerId(e.target.value)}
                          className="w-full bg-black/40 border border-white/10 rounded-lg p-2 text-xs font-bold text-white outline-none"
                        >
                          <option value="">{t('selectOnPitch')}</option>
                          <optgroup label={t('players')}>
                            {players.filter(p => p.teamId === viewingMatchDetails.teamAId || p.teamId === viewingMatchDetails.teamBId).map(p => (
                              <option key={p.id} value={p.id}>{p.name} ({teams.find(t => t.id === p.teamId)?.name})</option>
                            ))}
                          </optgroup>
                        </select>
                      </div>
                    )}

                    <div className="flex gap-3 pt-2">
                      <button 
                        onClick={() => setIsAddingManualEvent(false)}
                        className="flex-1 py-3 bg-white/5 text-white rounded-xl font-bold text-sm hover:bg-white/10 transition-all"
                      >
                        {t('cancel')}
                      </button>
                      <button 
                        onClick={() => handleAddManualEvent(viewingMatchDetails.id)}
                        className="flex-1 py-3 bg-emerald-500 text-black rounded-xl font-bold text-sm hover:bg-emerald-400 transition-all"
                      >
                        {t('addEvent')}
                      </button>
                    </div>
                  </motion.div>
                </div>
              )}
            </AnimatePresence>

            <div className="overflow-y-auto p-2 flex-1">
              <div id="match-report-content" className="space-y-2 bg-zinc-950 text-white p-1">
                <div className="bg-zinc-900/50 rounded-2xl p-3 flex items-center justify-between mb-2 border border-white/5">
                  {(() => {
                    const teamAObj = teams.find(t => t.id === viewingMatchDetails.teamAId);
                    const teamBObj = teams.find(t => t.id === viewingMatchDetails.teamBId);
                    const teamAName = getTeamDisplayName(teamAObj) || t('local');
                    const teamBName = getTeamDisplayName(teamBObj) || t('rival');
                    return (
                      <>
                        <div className="flex flex-col items-center text-center w-5/12 min-w-0">
                          <div className="shrink-0 mb-1.5 flex items-center justify-center">
                            <TeamCrest team={teamAObj} name={teamAName} size={60} />
                          </div>
                          <p className="text-xs sm:text-sm font-black text-white uppercase leading-tight text-center break-words max-w-full">{teamAName}</p>
                          <span className="text-[9px] text-emerald-400 uppercase font-black tracking-tight mt-0.5">Local</span>
                        </div>
                        <div className="flex flex-col items-center gap-1.5 shrink-0 px-2">
                          <button 
                            onClick={() => {
                              setSelectedCompetitionMatchForScore(viewingMatchDetails);
                              setIsCompetitionScoreModalOpen(true);
                            }}
                            className="text-2xl sm:text-3xl font-black text-emerald-400 hover:text-emerald-300 transition-all hover:scale-105 cursor-pointer bg-zinc-950/80 px-3.5 py-1.5 rounded-xl border border-white/10 hover:border-emerald-500/40 shadow-md flex items-center gap-1.5"
                            title="Editar o registrar resultado del partido"
                          >
                            {(() => {
                              const hasScores = viewingMatchDetails.scoreA !== undefined && viewingMatchDetails.scoreB !== undefined && viewingMatchDetails.scoreA !== null && viewingMatchDetails.scoreB !== null;
                              const fcfScoreA = viewingMatchDetails.fcfOfficialData?.officialScoreA;
                              const fcfScoreB = viewingMatchDetails.fcfOfficialData?.officialScoreB;
                              const hasFcfScores = fcfScoreA !== undefined && fcfScoreB !== undefined;
                              
                              if (hasScores) {
                                return `${viewingMatchDetails.scoreA} - ${viewingMatchDetails.scoreB}`;
                              }
                              if (hasFcfScores) {
                                return `${fcfScoreA} - ${fcfScoreB}`;
                              }
                              return '- - -';
                            })()}
                          </button>
                          <span className={cn(
                            "text-[9px] px-2 py-0.5 rounded-full font-black uppercase tracking-tight",
                            viewingMatchDetails.status === 'FINISHED' || (viewingMatchDetails.scoreA !== undefined && viewingMatchDetails.scoreB !== undefined)
                              ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                              : viewingMatchDetails.status === 'POSTPONED'
                                ? "bg-amber-500/20 text-amber-300 border border-amber-500/30"
                                : viewingMatchDetails.isRestDay
                                  ? "bg-blue-500/20 text-blue-300 border border-blue-500/30"
                                  : "bg-zinc-800 text-zinc-400 border border-white/5"
                          )}>
                            {viewingMatchDetails.status === 'FINISHED' ? 'Finalizado' :
                             (viewingMatchDetails.scoreA !== undefined && viewingMatchDetails.scoreB !== undefined) ? 'Resultado Oficial' :
                             viewingMatchDetails.status === 'POSTPONED' ? 'Aplazado' :
                             viewingMatchDetails.isRestDay ? 'Descanso' : 'Por Jugar'}
                          </span>
                        </div>
                        <div className="flex flex-col items-center text-center w-5/12 min-w-0">
                          <div className="shrink-0 mb-1.5 flex items-center justify-center">
                            <TeamCrest team={teamBObj} name={teamBName} size={60} />
                          </div>
                          <p className="text-xs sm:text-sm font-black text-white uppercase leading-tight text-center break-words max-w-full">{teamBName}</p>
                          <span className="text-[9px] text-blue-400 uppercase font-black tracking-tight mt-0.5">Visitante</span>
                        </div>
                      </>
                    );
                  })()}
                </div>

                <div className="grid grid-cols-2 md:grid-cols-8 gap-2 bg-zinc-900/30 p-3 rounded-2xl text-xs border border-white/5">
                  <div>
                    <p className="text-zinc-500 font-bold uppercase text-[9px] tracking-widest">Resultado</p>
                    <p className="font-black text-emerald-400 text-sm mt-0.5">
                      {(() => {
                        const hasScores = viewingMatchDetails.scoreA !== undefined && viewingMatchDetails.scoreB !== undefined && viewingMatchDetails.scoreA !== null && viewingMatchDetails.scoreB !== null;
                        if (hasScores) return `${viewingMatchDetails.scoreA} - ${viewingMatchDetails.scoreB}`;
                        if (viewingMatchDetails.fcfOfficialData?.officialScoreA !== undefined && viewingMatchDetails.fcfOfficialData?.officialScoreB !== undefined) {
                          return `${viewingMatchDetails.fcfOfficialData.officialScoreA} - ${viewingMatchDetails.fcfOfficialData.officialScoreB}`;
                        }
                        return 'Por Jugar';
                      })()}
                    </p>
                  </div>
                  <div>
                    <p className="text-zinc-500 font-bold uppercase text-[9px] tracking-widest">{t('date')}</p>
                    <p className="font-bold text-white mt-0.5">{viewingMatchDetails.date ? new Date(viewingMatchDetails.date).toLocaleDateString() : t('na')}</p>
                  </div>
                  <div>
                    <p className="text-zinc-500 font-bold uppercase text-[9px] tracking-widest">{t('matchTime' as any) || t('time')}</p>
                    <p className="font-bold text-white">
                      {viewingMatchDetails.time ? `${viewingMatchDetails.time}h` : (viewingMatchDetails.startTime ? new Date(viewingMatchDetails.startTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : t('na'))}
                    </p>
                  </div>
                  <div>
                    <p className="text-zinc-500 font-bold uppercase text-[9px] tracking-widest">{t('location')}</p>
                    {viewingMatchDetails.location ? (
                      <a
                        href={getGoogleMapsUrl(viewingMatchDetails.location)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-bold text-emerald-400 hover:underline flex items-center gap-1.5 break-words mt-0.5"
                        title="Abrir en Google Maps"
                      >
                        <MapPin className="w-3.5 h-3.5 shrink-0 text-emerald-400" />
                        <span>{viewingMatchDetails.location}</span>
                        <ExternalLink className="w-3 h-3 opacity-70 shrink-0" />
                      </a>
                    ) : (
                      <p className="font-bold text-white break-words">{t('na')}</p>
                    )}
                  </div>
                  <div>
                    <p className="text-zinc-500 font-bold uppercase text-[9px] tracking-widest">{t('referee')}</p>
                    <p className="font-bold text-white break-words">{viewingMatchDetails.referee || t('na')}</p>
                  </div>
                  <div>
                    <p className="text-zinc-500 font-bold uppercase text-[9px] tracking-widest">{t('competition')}</p>
                    <p className="font-bold text-white break-words">
                      {competitions.find(c => c.id === viewingMatchDetails.competitionId)?.name || (viewingMatchDetails.eventType ? t(viewingMatchDetails.eventType.toLowerCase() as any) || viewingMatchDetails.eventType : t('na'))}
                    </p>
                  </div>
                  <div>
                    <p className="text-zinc-500 font-bold uppercase text-[9px] tracking-widest">{t('eventTitle' as any) || t('matchDay')}</p>
                    <p className="font-bold text-white break-words">{viewingMatchDetails.eventTitle || t('na')}</p>
                  </div>
                  <div>
                    <p className="text-zinc-500 font-bold uppercase text-[9px] tracking-widest">{t('category' as any) || 'Categoría'}</p>
                    {(() => {
                      const badge = getMatchCategoryBadgeInfo(viewingMatchDetails, teams, competitions);
                      if (!badge) return <p className="font-bold text-white">{t('na')}</p>;
                      return (
                        <div className="flex items-center gap-1 mt-0.5">
                          <span className="font-bold text-emerald-400 uppercase text-xs truncate">{badge.category || badge.fullLabel}</span>
                          {badge.letter && (
                            <span className="px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40 text-[9px] font-black uppercase">
                              {badge.letter}
                            </span>
                          )}
                        </div>
                      );
                    })()}
                  </div>
                  <div className="col-span-2 md:col-span-8 pt-2 border-t border-white/5 grid grid-cols-1 md:grid-cols-2 gap-2">
                    <div>
                      <p className="text-emerald-500 font-bold uppercase text-[9px] tracking-widest">
                        {t('localStaff' as any) || t('coachingStaff')}: {getTeamDisplayName(teams.find(t => t.id === viewingMatchDetails.teamAId))}
                      </p>
                      <p className="font-bold text-white break-words text-[11px]">
                        {(() => {
                          const teamA = teams.find(t => t.id === viewingMatchDetails.teamAId);
                          const staff = teamA?.technicalTeam || [];
                          const staffIds = viewingMatchDetails.coachingStaff ? viewingMatchDetails.coachingStaff.split(',').map(s => s.trim()) : [];
                          const selectedStaff = staffIds.length > 0 ? staff.filter(m => staffIds.includes(m.id!) || staffIds.includes(m.name)) : staff;
                          return selectedStaff.length > 0 
                            ? selectedStaff.map(m => `${m.name} (${m.role})`).join(', ') 
                            : (t('noStaffRegistered' as any) || 'Sin cuerpo técnico registrado');
                        })()}
                      </p>
                    </div>
                    <div>
                      <p className="text-zinc-400 font-bold uppercase text-[9px] tracking-widest">
                        {t('rivalStaff' as any) || t('coachingStaff')}: {getTeamDisplayName(teams.find(t => t.id === viewingMatchDetails.teamBId))}
                      </p>
                      <p className="font-bold text-zinc-300 break-words text-[11px]">
                        {(() => {
                          const teamB = teams.find(t => t.id === viewingMatchDetails.teamBId);
                          const staff = teamB?.technicalTeam || [];
                          const staffIds = viewingMatchDetails.coachingStaff ? viewingMatchDetails.coachingStaff.split(',').map(s => s.trim()) : [];
                          const selectedStaff = staffIds.length > 0 ? staff.filter(m => staffIds.includes(m.id!) || staffIds.includes(m.name)) : staff;
                          return selectedStaff.length > 0 
                            ? selectedStaff.map(m => `${m.name} (${m.role})`).join(', ') 
                            : (t('noStaffRegistered' as any) || 'Sin cuerpo técnico registrado');
                        })()}
                      </p>
                    </div>
                  </div>
                </div>
                {viewingMatchDetails.notes && (
                  <div className="bg-zinc-900/30 p-3 rounded-2xl text-xs border border-white/5">
                    <p className="text-zinc-500 font-bold uppercase text-[9px] tracking-widest mb-1">{t('notes')}</p>
                    <p className="text-zinc-400 italic break-words">{viewingMatchDetails.notes}</p>
                  </div>
                )}

                <div className="space-y-4">
                  <div className="space-y-2">
                    <h3 className="font-black text-zinc-500 uppercase tracking-widest text-[10px]">{t('playerStats')}</h3>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-[10px]">
                        <thead>
                          <tr className="text-zinc-500 border-b border-white/5">
                            <th className="pb-2 font-bold uppercase text-[9px] tracking-widest">{t('player')}</th>
                            <th className="pb-2 font-bold uppercase text-[9px] tracking-widest text-center" title="Titular">T</th>
                            <th className="pb-2 font-bold uppercase text-[9px] tracking-widest text-center">#</th>
                            <th className="pb-2 font-bold uppercase text-[9px] tracking-widest text-center">{t('pos')}</th>
                            <th className="pb-2 font-bold uppercase text-[9px] tracking-widest text-center">{t('g')}</th>
                            <th className="pb-2 font-bold uppercase text-[9px] tracking-widest text-center">{t('a')}</th>
                            <th className="pb-2 font-bold uppercase text-[9px] tracking-widest text-center">{t('ta')}</th>
                            <th className="pb-2 font-bold uppercase text-[9px] tracking-widest text-center">{t('tr')}</th>
                            <th className="pb-2 font-bold uppercase text-[9px] tracking-widest text-center" title="Tiempo Total Jugado">{t('time')}</th>
                            <th className="pb-2 font-bold uppercase text-[9px] tracking-widest text-center text-amber-500/90" title="Tiempo como Portero">POR</th>
                            <th className="pb-2 font-bold uppercase text-[9px] tracking-widest text-center text-blue-500/90" title="Tiempo como Cierre">CIE</th>
                            <th className="pb-2 font-bold uppercase text-[9px] tracking-widest text-center text-emerald-500/90" title="Tiempo como Ala">ALA</th>
                            <th className="pb-2 font-bold uppercase text-[9px] tracking-widest text-center text-purple-500/90" title="Tiempo como Pívot">PIV</th>
                            <th className="pb-2 font-bold uppercase text-[9px] tracking-widest text-center" title="Entradas a Pista">E</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5">
                          {viewingMatchDetailsStats.entries.map(([id, s]) => (
                            <tr key={id} className="hover:bg-white/5 transition-colors">
                              <td className="py-2 font-black text-white break-words">
                                {s.name}
                                {isMatchPlayerCaptain(id, viewingMatchDetails, players) && (
                                  <span className="ml-1 text-yellow-500 font-black text-[10px]">(C)</span>
                                )}
                              </td>
                              <td className="py-2 text-center">
                                {((viewingMatchDetails.initialLineupA || []).includes(id) || (viewingMatchDetails.initialLineupB || []).includes(id)) ? (
                                  <span className="text-emerald-500 font-black text-[10px]">T</span>
                                ) : (
                                  <span className="text-zinc-700 text-[10px]">-</span>
                                )}
                              </td>
                              <td className="py-2 text-center text-zinc-500 font-mono text-[10px]">
                                {getMatchPlayerNumber(id, viewingMatchDetails, players) ?? players.find(p => p.id === id)?.number ?? '-'}
                              </td>
                              <td className="py-2 text-center text-zinc-500 font-mono text-[10px]">{t(s.position.toLowerCase() as any)}</td>
                              <td className="py-2 text-center font-black text-emerald-500">{s.goals}</td>
                              <td className="py-2 text-center font-black text-blue-500">{s.assists}</td>
                              <td className="py-2 text-center font-black text-yellow-500">{s.yellowCards}</td>
                              <td className="py-2 text-center font-black text-red-500">{s.redCards}</td>
                              <td className="py-2 text-center font-mono text-[10px] text-zinc-300 font-bold">{formatTime(s.timePlayed)}</td>
                              <td className="py-2 text-center font-mono text-[10px] text-amber-400/90">{s.timePerPosition?.GK ? formatTime(s.timePerPosition.GK) : '-'}</td>
                              <td className="py-2 text-center font-mono text-[10px] text-blue-400/90">{s.timePerPosition?.FIXO ? formatTime(s.timePerPosition.FIXO) : '-'}</td>
                              <td className="py-2 text-center font-mono text-[10px] text-emerald-400/90">{s.timePerPosition?.ALA ? formatTime(s.timePerPosition.ALA) : '-'}</td>
                              <td className="py-2 text-center font-mono text-[10px] text-purple-400/90">{s.timePerPosition?.PIVO ? formatTime(s.timePerPosition.PIVO) : '-'}</td>
                              <td className="py-2 text-center font-black text-purple-500">{s.entryCount}</td>
                            </tr>
                          ))}
                          {viewingMatchDetailsStats.entries.filter(([_, s]) => s.position !== 'GK').length > 0 && (
                            <tr className="border-t border-white/10 bg-white/5 font-mono text-[10px]">
                              <td colSpan={8} className="py-2 pl-2 font-black text-zinc-400 uppercase tracking-widest text-[10px]">
                                {t('average')}
                              </td>
                              <td className="py-2 text-center font-mono text-[10px] text-emerald-400 font-black">
                                {formatTime(Math.round(viewingMatchDetailsStats.averageTime))}
                              </td>
                              <td className="py-2 text-center text-amber-500/80 font-bold">{viewingMatchDetailsStats.averageGk > 0 ? formatTime(Math.round(viewingMatchDetailsStats.averageGk)) : '-'}</td>
                              <td className="py-2 text-center text-blue-400/80 font-bold">{viewingMatchDetailsStats.averageFixo > 0 ? formatTime(Math.round(viewingMatchDetailsStats.averageFixo)) : '-'}</td>
                              <td className="py-2 text-center text-emerald-400/80 font-bold">{viewingMatchDetailsStats.averageAla > 0 ? formatTime(Math.round(viewingMatchDetailsStats.averageAla)) : '-'}</td>
                              <td className="py-2 text-center text-purple-400/80 font-bold">{viewingMatchDetailsStats.averagePivo > 0 ? formatTime(Math.round(viewingMatchDetailsStats.averagePivo)) : '-'}</td>
                              <td className="py-2 text-center text-zinc-600">-</td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  <div className="space-y-3">
                    <div className="flex items-center gap-2">
                      <h3 className="font-black text-zinc-500 uppercase tracking-widest text-[10px]">{t('events')}</h3>
                      {!isGenerating && (
                        <div className="flex flex-col gap-2">
                          <div className="flex gap-2">
                            <button 
                              onClick={handleAutoDistributeTime}
                              className="p-2 bg-blue-500 hover:bg-blue-400 text-black rounded-md transition-all shadow-lg shadow-blue-500/20"
                              title={t('autoDistribute')}
                            >
                              <Wand2 className="w-4 h-4" />
                            </button>
                            <button 
                              onClick={() => setIsLegendModalOpen(true)}
                              className="p-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-400 hover:text-white rounded-md transition-all border border-white/5"
                              title={t('legend')}
                            >
                              <Info className="w-4 h-4" />
                            </button>
                            <button 
                              onClick={() => {
                                const currentPeriod = viewingMatchDetails.currentPeriod || 1;
                                const absoluteTime = (currentPeriod - 1) * (viewingMatchDetails?.settings?.periodDuration || 25) * 60 + (viewingMatchDetails?.duration || 0);
                                setManualEventTime(absoluteTime);
                                setManualEventPeriod(currentPeriod);
                                setManualEventType('GOAL');
                                setManualEventPlayerId('');
                                setManualEventRelatedPlayerId('');
                                setManualEventFoulType(t('foulAccumulable'));
                                setIsAddingManualEvent(true);
                              }}
                              className="p-2 bg-emerald-500 hover:bg-emerald-400 text-black rounded-md transition-all shadow-lg shadow-emerald-500/20"
                              title={t('addEvent')}
                            >
                              <Plus className="w-4 h-4" />
                            </button>
                          </div>
                          <div className="flex gap-2">
                            <button 
                              onClick={() => {
                                const stats = calculateMatchStats(viewingMatchDetails, players, teams);
                                const uncalledCsvIds = getMatchUncalledPlayerIds(viewingMatchDetails, players, teams);
                                const matchTeamId = viewingMatchDetails.isMyTeamLocal !== false ? viewingMatchDetails.teamAId : viewingMatchDetails.teamBId;
                                const csvContent = [
                                  ['Jugador', 'Dorsal', 'Posicion Principal', 'Goles', 'Asistencias', 'T. Amarillas', 'T. Rojas', 'Tiempo Total', 'Tiempo Portero', 'Tiempo Cierre', 'Tiempo Ala', 'Tiempo Pivot', 'Entradas'],
                                  ...Object.entries(stats)
                                    .filter(([id]) => !uncalledCsvIds.has(id) && players.find(p => p.id === id)?.teamId === matchTeamId)
                                    .map(([id, s]) => [
                                      `"${s.name.replace(/"/g, '""')}"`,
                                      players.find(p => p.id === id)?.number || '',
                                      s.position,
                                      s.goals,
                                      s.assists,
                                      s.yellowCards,
                                      s.redCards,
                                      formatTime(s.timePlayed),
                                      formatTime(s.timePerPosition?.GK || 0),
                                      formatTime(s.timePerPosition?.FIXO || 0),
                                      formatTime(s.timePerPosition?.ALA || 0),
                                      formatTime(s.timePerPosition?.PIVO || 0),
                                      s.entryCount
                                    ])
                                ].map(e => e.join(",")).join("\n");
                                
                                const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
                                const link = document.createElement("a");
                                const url = URL.createObjectURL(blob);
                                link.setAttribute("href", url);
                                link.setAttribute("download", `estadisticas_partido_${viewingMatchDetails.id}.csv`);
                                link.style.visibility = 'hidden';
                                document.body.appendChild(link);
                                link.click();
                                document.body.removeChild(link);
                              }}
                              className="p-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-400 hover:text-white rounded-md transition-all border border-white/5 flex items-center justify-center"
                              title="Exportar a Excel (CSV)"
                            >
                              <Download className="w-4 h-4" />
                            </button>
                            <button 
                              onClick={() => {
                                const node = document.getElementById('player-time-chart-container');
                                if (node) {
                                  import('html-to-image').then((htmlToImage) => {
                                    htmlToImage.toJpeg(node, { quality: 0.95, backgroundColor: '#18181b', skipFonts: true, fontEmbedCSS: '' })
                                      .then((dataUrl) => {
                                        const link = document.createElement('a');
                                        link.download = `grafico_tiempo_${viewingMatchDetails.id}.jpeg`;
                                        link.href = dataUrl;
                                        link.click();
                                      })
                                      .catch(err => console.error('Error generating image:', err));
                                  }).catch(err => console.error('Error loading html-to-image module:', err));
                                }
                              }}
                              className="p-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-400 hover:text-white rounded-md transition-all border border-white/5 flex items-center justify-center"
                              title="Exportar gráfico a JPEG"
                            >
                              <FileImage className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                    <div className="mt-4 -mx-2" id="player-time-chart-container">
                      <h3 className="font-black text-zinc-500 uppercase tracking-widest text-[10px] mb-3 px-2">{t('timeline')}</h3>
                      <PlayerTimeChart 
                        myTeamId={viewingMatchDetails.isMyTeamLocal !== false ? viewingMatchDetails.teamAId : viewingMatchDetails.teamBId}
                        onPlayerClick={setSelectedPlayerProfile}
                        players={viewingChartPlayers}
                        events={(() => {
                          const uncalledChartIds = getMatchUncalledPlayerIds(viewingMatchDetails, players, teams);
                          return (viewingMatchDetails.events || []).filter(e =>
                            e.type !== 'UNCALLED' &&
                            !(e.playerId && uncalledChartIds.has(e.playerId)) &&
                            !(e.type === 'SUBSTITUTION' && e.relatedPlayerId && uncalledChartIds.has(e.relatedPlayerId))
                          );
                        })()}
                        initialLineup={viewingMatchDetails.isMyTeamLocal !== false ? viewingMatchDetails.initialLineupA : viewingMatchDetails.initialLineupB}
                        totalMatchTime={(viewingMatchDetails.settings?.periods || 2) * (viewingMatchDetails.settings?.periodDuration || 25) * 60}
                        periodDuration={viewingMatchDetails.settings?.periodDuration || 25}
                        periods={viewingMatchDetails.settings?.periods || 2}
                        onEventDoubleClick={setEditingEvent}
                        eventIconSettings={eventIconSettings}
                      />
                    </div>

                    {viewingMatchDetails.events.length === 0 ? (
                      <p className="text-zinc-500 italic text-xs">{t('noEventsRecorded')}</p>
                    ) : (
                      <div className="space-y-3">
                        <div className="flex gap-1.5 overflow-x-auto pb-2 scrollbar-none">
                          <button 
                            onClick={() => setMatchDetailsEventTab('ALL')}
                            className={cn("px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest transition-all whitespace-nowrap", matchDetailsEventTab === 'ALL' ? "bg-emerald-500 text-black" : "bg-zinc-900 text-zinc-500 hover:bg-zinc-800")}
                          >
                            {t('all')}
                          </button>
                          <button 
                            onClick={() => setMatchDetailsEventTab('GOAL')}
                            className={cn("px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest transition-all whitespace-nowrap", matchDetailsEventTab === 'GOAL' ? "bg-emerald-500 text-black" : "bg-zinc-900 text-zinc-500 hover:bg-zinc-800")}
                          >
                            {t('goals')}
                          </button>
                          <button 
                            onClick={() => setMatchDetailsEventTab('CARDS')}
                            className={cn("px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest transition-all whitespace-nowrap", matchDetailsEventTab === 'CARDS' ? "bg-emerald-500 text-black" : "bg-zinc-900 text-zinc-500 hover:bg-zinc-800")}
                          >
                            {t('cards')}
                          </button>
                          <button 
                            onClick={() => setMatchDetailsEventTab('SUBSTITUTION')}
                            className={cn("px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest transition-all whitespace-nowrap", matchDetailsEventTab === 'SUBSTITUTION' ? "bg-emerald-500 text-black" : "bg-zinc-900 text-zinc-500 hover:bg-zinc-800")}
                          >
                            {t('substitutions')}
                          </button>
                          <button 
                            onClick={() => setMatchDetailsEventTab('FOUL')}
                            className={cn("px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest transition-all whitespace-nowrap", matchDetailsEventTab === 'FOUL' ? "bg-emerald-500 text-black" : "bg-zinc-900 text-zinc-500 hover:bg-zinc-800")}
                          >
                            {t('foul')}
                          </button>
                        </div>
                        <div className="space-y-2">
                          {(() => {
                            const viewingUncalledIds = getMatchUncalledPlayerIds(viewingMatchDetails, players, teams);
                            const seenPrePlayerIds = new Set<string>();
                            const filteredEvents = viewingMatchDetails.events
                              .filter(event => {
                                if (event.type === 'UNCALLED') return false;
                                if (event.playerId && viewingUncalledIds.has(event.playerId)) return false;
                                if (event.type === 'SUBSTITUTION' && event.relatedPlayerId && viewingUncalledIds.has(event.relatedPlayerId)) return false;
                                if (matchDetailsEventTab === 'ALL') return true;
                                if (matchDetailsEventTab === 'CARDS') return event.type === 'YELLOW_CARD' || event.type === 'RED_CARD';
                                if (matchDetailsEventTab === 'FOUL') return event.type === 'FOUL';
                                if (matchDetailsEventTab === 'SUBSTITUTION') return event.type === 'SUBSTITUTION' || event.type === 'SUB_IN' || event.type === 'SUB_OUT';
                                return event.type === matchDetailsEventTab;
                              })
                              .sort((a, b) => {
                                const periodA = (a.type === 'PENALTY_SHOOTOUT_KICK' || a.period === 99) ? 99 : a.period;
                                const periodB = (b.type === 'PENALTY_SHOOTOUT_KICK' || b.period === 99) ? 99 : b.period;
                                if (periodA !== periodB) return periodA - periodB;
                                
                                const getGroup = (type: string, isStarter?: boolean, isBreak?: boolean) => {
                                  if (isStarter || type === 'STARTER' || type === 'CONVOCADO' || type === 'UNCALLED') return 0; // Pre-match
                                  if (type === 'PERIOD_START') return 1;
                                  if (type === 'PERIOD_END') return 3;
                                  if (type === 'BREAK_START') return 4;
                                  if (type === 'BREAK_END') return 6;
                                  if (type === 'PENALTY_SHOOTOUT_KICK') return 7;
                                  if (isBreak) return 5;
                                  return 2; // Game events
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
                                  
                                  const pA = players.find(p => p.id === a.playerId);
                                  const pB = players.find(p => p.id === b.playerId);
                                  const nameA = pA?.name || '';
                                  const nameB = pB?.name || '';
                                  return nameA.localeCompare(nameB);
                                }

                                if (a.timestamp !== b.timestamp) return a.timestamp - b.timestamp;
                                
                                const pA = players.find(p => p.id === a.playerId);
                                const pB = players.find(p => p.id === b.playerId);
                                return (pA?.number || 0) - (pB?.number || 0);
                              })
                              .filter(event => {
                                const isPre = event.type === 'CONVOCADO' || event.type === 'STARTER' || event.type === 'UNCALLED';
                                if (isPre && event.playerId) {
                                  if (seenPrePlayerIds.has(event.playerId)) return false;
                                  seenPrePlayerIds.add(event.playerId);
                                }
                                return true;
                              });

                            const groupedItems: any[] = [];
                            for (let i = 0; i < filteredEvents.length; i++) {
                              const event = filteredEvents[i];
                              if (['SUBSTITUTION', 'SUB_IN', 'SUB_OUT'].includes(event.type)) {
                                const group = [event];
                                while (i + 1 < filteredEvents.length && 
                                       filteredEvents[i+1].timestamp === event.timestamp && 
                                       filteredEvents[i+1].period === event.period && 
                                       ['SUBSTITUTION', 'SUB_IN', 'SUB_OUT'].includes(filteredEvents[i+1].type)) {
                                  group.push(filteredEvents[++i]);
                                }
                                if (group.length > 1) {
                                  groupedItems.push({ isGroup: true, type: 'SUBSTITUTION', timestamp: event.timestamp, period: event.period, events: group, id: `group-${event.id}` });
                                } else {
                                  groupedItems.push(event);
                                }
                              } else {
                                groupedItems.push(event);
                              }
                            }

                            return groupedItems.map(item => {
                              const isGroup = item.isGroup;
                              const event = isGroup ? item.events[0] : item;
                              return (
                                <div key={item.id} className="flex items-center justify-between py-0.5 px-2 bg-white/5 rounded-lg border border-white/5">
                                  <div className="flex items-center gap-1.5 min-w-0 flex-1">
                                    <div className="flex flex-col items-center shrink-0 w-8">
                                      <span className="font-mono text-zinc-500 text-[9px] leading-none">
                                        {event.type === 'PENALTY_SHOOTOUT_KICK' || event.period === 99 ? 'PEN' :
                                         event.type === 'CONVOCADO' || event.type === 'STARTER' || event.type === 'UNCALLED' ? 'PRE' : 
                                         event.isBreak || event.type === 'BREAK_START' || event.type === 'BREAK_END' ? `DES ${event.period}` :
                                         event.type === 'PERIOD_END' && event.period === viewingMatchDetails?.settings?.periods ? 'FIN' :
                                         formatTime((event.period - 1) * (viewingMatchDetails?.settings?.periodDuration || 25) * 60 + event.timestamp)}
                                      </span>
                                      {event.type !== 'CONVOCADO' && event.type !== 'STARTER' && event.type !== 'UNCALLED' && event.type !== 'PENALTY_SHOOTOUT_KICK' && event.period !== 99 && !event.isBreak && event.type !== 'BREAK_START' && event.type !== 'BREAK_END' && !(event.type === 'PERIOD_END' && event.period === viewingMatchDetails?.settings?.periods) && (
                                        <span className="text-[7px] text-zinc-600 font-bold leading-none">P{event.period}</span>
                                      )}
                                    </div>
                                    <div 
                                      className={cn(
                                        "w-6 h-6 rounded-lg shrink-0 flex items-center justify-center border border-white/10",
                                        getEventColorClasses(event, viewingMatchDetails)
                                      )}
                                      style={(() => {
                                        if (!viewingMatchDetails) return {};
                                        const myTeamId = viewingMatchDetails.isMyTeamLocal !== false ? viewingMatchDetails.teamAId : viewingMatchDetails.teamBId;
                                        const eventTeamId = event.teamId || (event.playerId ? players.find(p => p.id === event.playerId)?.teamId : undefined);
                                        
                                        let eventTypeKey: any = event.type;
                                        if (event.type === 'FOUL' && event.foulType) {
                                          if (event.foulType === 'NON_ACCUMULABLE') eventTypeKey = 'FOUL_NON_ACCUMULABLE';
                                          else if (event.foulType === 'PENALTY' || event.foulType === 'DOUBLE_PENALTY') eventTypeKey = 'FOUL_PENALTY';
                                          else eventTypeKey = 'FOUL_ACCUMULABLE';
                                        }

                                        if (['GOAL', 'ASSIST', 'YELLOW_CARD', 'RED_CARD', 'FOUL', 'SUBSTITUTION', 'TIMEOUT'].includes(event.type)) {
                                          if (eventTeamId === myTeamId) {
                                            const custom = eventIconSettings?.[eventTypeKey + '_MY_TEAM'] || eventIconSettings?.[eventTypeKey] || eventIconSettings?.['MY_TEAM'];
                                            if (custom) return { backgroundColor: custom.bgColor, borderColor: custom.bgColor };
                                          } else if (eventTeamId) {
                                            const custom = eventIconSettings?.[eventTypeKey + '_RIVAL_TEAM'] || eventIconSettings?.[eventTypeKey] || eventIconSettings?.['RIVAL_TEAM'];
                                            if (custom) return { backgroundColor: custom.bgColor, borderColor: custom.bgColor };
                                          }
                                        }
                                        
                                        const systemCustom = eventIconSettings?.[eventTypeKey + '_SYSTEM'] || eventIconSettings?.[eventTypeKey] || eventIconSettings?.[event.type];
                                        if (systemCustom) return { backgroundColor: systemCustom.bgColor, borderColor: systemCustom.bgColor };
                                        
                                        return {};
                                      })()}
                                    >
                                      {getEventIcon(event.type, event.isStarter, 14, event)}
                                    </div>
                                    <div className="flex items-center gap-2 flex-1 min-w-0">
                                      <div className="flex items-center gap-1.5 shrink-0">
                                        <span className="font-black text-xs text-white uppercase tracking-tight whitespace-nowrap">
                                          {event.type === 'STARTER' || (event.type === 'CONVOCADO' && event.isStarter) ? t('starter') : 
                                           event.type === 'CONVOCADO' ? t('convocado') :
                                           event.type === 'UNCALLED' ? t('uncalled') :
                                           event.type === 'SUBSTITUTION' ? t('substitution') : 
                                           event.type === 'SUB_IN' ? t('playerIn') :
                                           event.type === 'SUB_OUT' ? t('playerOut') :
                                           event.type === 'TIMEOUT' ? `${t('timeout')}${event.duration ? ` (${formatTime(event.duration)})` : ''}` :
                                           event.type === 'GOAL' ? t('goal') :
                                           event.type === 'ASSIST' ? t('assist') :
                                           event.type === 'YELLOW_CARD' ? t('yellowCard') :
                                           event.type === 'RED_CARD' ? t('redCard') :
                                           event.type === 'FOUL' ? t('foul') :
                                           event.type === 'PERIOD_START' ? (event.period === 1 ? t('periodStart') : `${t('periodStart')} ${event.period}`) :
                                           event.type === 'PERIOD_END' ? (event.period === (viewingMatchDetails?.settings?.periods || 0) ? t('periodEnd') : `${t('periodEnd')} ${event.period}`) :
                                           event.type === 'BREAK_START' ? `${t('breakStart')} ${event.period}` :
                                           event.type === 'BREAK_END' ? `${t('breakEnd')} ${event.period}` :
                                           event.type === 'PENALTY_SHOOTOUT_KICK' ? (event.foulType === 'GOAL' ? t('penaltyGoal') : t('penaltyMiss')) :
                                           (event.type as string).replace('_', ' ')}
                                        </span>
                                        {event.type === 'CONVOCADO' && (
                                          <div className="flex gap-1">
                                            {event.isStarter && (
                                              <span className="px-1 bg-emerald-500/20 text-emerald-500 text-[8px] font-black rounded border border-emerald-500/20">T</span>
                                            )}
                                            {event.isCaptain && (
                                              <span className="px-1 bg-yellow-500/20 text-yellow-500 text-[8px] font-black rounded border border-yellow-500/20">C</span>
                                            )}
                                          </div>
                                        )}
                                      </div>
                                      {event.type === 'SUBSTITUTION' ? (
                                        <div className="flex flex-col gap-0.5 min-w-0">
                                          {(isGroup ? item.events : [event]).map((sub: any) => (
                                            <div key={sub.id} className="flex items-center gap-1.5 min-w-0">
                                              {sub.relatedPlayerId === 'BENCH' || !sub.relatedPlayerId ? (
                                                <>
                                                  <LogIn className="w-3 h-3 text-emerald-500 shrink-0" />
                                                  <span className="text-zinc-400 text-[11px] font-bold truncate">{players.find(p => p.id === sub.playerId)?.name}</span>
                                                </>
                                              ) : (
                                                <>
                                                  <LogOut className="w-3 h-3 text-red-500 shrink-0" />
                                                  <span className="text-zinc-400 text-[11px] font-bold truncate max-w-[80px]">{players.find(p => p.id === sub.relatedPlayerId)?.name}</span>
                                                  <LogIn className="w-3 h-3 text-emerald-500 shrink-0" />
                                                  <span className="text-zinc-400 text-[11px] font-bold truncate max-w-[80px]">{players.find(p => p.id === sub.playerId)?.name}</span>
                                                </>
                                              )}
                                            </div>
                                          ))}
                                        </div>
                                      ) : event.type === 'SUB_IN' ? (
                                        <div className="flex items-center gap-1.5 min-w-0">
                                          <LogIn className="w-3 h-3 text-emerald-500 shrink-0" />
                                          <span className="text-zinc-400 text-[11px] font-bold truncate">{players.find(p => p.id === event.playerId)?.name}</span>
                                        </div>
                                      ) : event.type === 'SUB_OUT' ? (
                                        <div className="flex items-center gap-1.5 min-w-0">
                                          <LogOut className="w-3 h-3 text-red-500 shrink-0" />
                                          <span className="text-zinc-400 text-[11px] font-bold truncate">{players.find(p => p.id === event.playerId)?.name}</span>
                                        </div>
                                      ) : (event.type === 'CONVOCADO' || event.type === 'STARTER' || event.type === 'UNCALLED') ? (
                                        <div className="flex items-center gap-1.5 min-w-0">
                                          <span className="text-zinc-400 text-[11px] font-bold truncate">{players.find(p => p.id === event.playerId)?.name}</span>
                                        </div>
                                      ) : event.type === 'TIMEOUT' ? (
                                        <span className="text-zinc-400 text-[11px] font-bold truncate">
                                          {teams.find(t => t.id === event.teamId)?.name || t('team')}
                                        </span>
                                      ) : (
                                        <div className="flex items-center gap-1.5 min-w-0">
                                          <span className="text-zinc-400 text-[11px] font-bold truncate">
                                            {event.type === 'PERIOD_START' || event.type === 'PERIOD_END' || event.type === 'BREAK_START' || event.type === 'BREAK_END' ? (
                                              null
                                            ) : event.technicalMemberId ? (
                                              teams.find(t => t.id === event.teamId)?.technicalTeam?.find(m => m.id === event.technicalMemberId)?.name || t('coachingStaff')
                                            ) : event.playerId === 'RIVAL_TEAM' ? (
                                              t('rival')
                                            ) : (
                                              players.find(p => p.id === event.playerId)?.name || teams.find(t => t.id === event.teamId)?.name || (['PERIOD_START', 'PERIOD_END', 'BREAK_START', 'BREAK_END'].includes(event.type) ? '' : t('noPlayer'))
                                            )}
                                          </span>
                                          {event.type === 'FOUL' && event.foulType && (
                                            <span className="text-[8px] text-orange-500 font-black uppercase tracking-widest shrink-0">
                                              ({event.foulType})
                                            </span>
                                          )}
                                          {event.type === 'GOAL' && event.relatedPlayerId && !viewingUncalledIds.has(event.relatedPlayerId) && (
                                            <span className="text-[8px] text-blue-400 font-black uppercase tracking-widest shrink-0">
                                              ({t('assist')}: {players.find(p => p.id === event.relatedPlayerId)?.name})
                                            </span>
                                          )}
                                        </div>
                                      )}
                                    </div>
                                  </div>
                                  <div className="flex items-center">
                                    {!isGroup && (
                                      <button 
                                        onClick={() => setEditingEvent(event)}
                                        className="p-1 text-zinc-600 hover:text-blue-500 transition-colors"
                                      >
                                        <Edit2 className="w-3.5 h-3.5" />
                                      </button>
                                    )}
                                    <button 
                                      onClick={async () => {
                                        const matchToUpdate = history.find(m => m.id === viewingMatchDetails.id);
                                        if (matchToUpdate) {
                                          let newScoreA = Math.max(0, Number(matchToUpdate.scoreA) || 0);
                                          let newScoreB = Math.max(0, Number(matchToUpdate.scoreB) || 0);
                                          const eventsToRemove = isGroup ? item.events.map((e: any) => e.id) : [event.id];
                                          
                                          if (!isGroup && event.type === 'GOAL') {
                                            const goalTeamId = resolveMatchTeamId(matchToUpdate, event.playerId, event.teamId);
                                            if (goalTeamId === matchToUpdate.teamAId) newScoreA--;
                                            else if (goalTeamId === matchToUpdate.teamBId) newScoreB--;
                                          }
                                          const updatedMatch = {
                                            ...matchToUpdate,
                                            scoreA: Math.max(0, newScoreA),
                                            scoreB: Math.max(0, newScoreB),
                                            events: matchToUpdate.events.filter(e => !eventsToRemove.includes(e.id)),
                                            removedPlayers: (!isGroup && event.type === 'UNCALLED') 
                                              ? (matchToUpdate.removedPlayers || []).filter(id => id !== event.playerId)
                                              : matchToUpdate.removedPlayers,
                                            includedPlayers: (!isGroup && event.type === 'UNCALLED' && event.playerId)
                                              ? Array.from(new Set([...(matchToUpdate.includedPlayers || []), event.playerId]))
                                              : matchToUpdate.includedPlayers
                                          };
                                          try {
                                            await saveData('matches', matchToUpdate.id, updatedMatch);
                                          } catch (error: any) {
                                            console.error('Error updating match:', error);
                                          }
                                        }
                                        setViewingMatchDetails(prev => {
                                          if (!prev) return null;
                                          let newScoreA = Math.max(0, Number(prev.scoreA) || 0);
                                          let newScoreB = Math.max(0, Number(prev.scoreB) || 0);
                                          if (event.type === 'GOAL') {
                                            const goalTeamId = resolveMatchTeamId(prev, event.playerId, event.teamId);
                                            if (goalTeamId === prev.teamAId) newScoreA--;
                                            else if (goalTeamId === prev.teamBId) newScoreB--;
                                          }
                                          return {
                                            ...prev,
                                            scoreA: Math.max(0, newScoreA),
                                            scoreB: Math.max(0, newScoreB),
                                            events: prev.events.filter(e => e.id !== event.id),
                                            removedPlayers: event.type === 'UNCALLED'
                                              ? (prev.removedPlayers || []).filter(id => id !== event.playerId)
                                              : prev.removedPlayers,
                                            includedPlayers: (event.type === 'UNCALLED' && event.playerId)
                                              ? Array.from(new Set([...(prev.includedPlayers || []), event.playerId]))
                                              : prev.includedPlayers
                                          };
                                        });
                                      }}
                                      className="p-1 text-zinc-600 hover:text-red-500 transition-colors"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </div>
                              );
                            });
                          })()}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
