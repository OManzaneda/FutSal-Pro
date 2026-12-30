import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X } from 'lucide-react';
import { Match, MatchEvent, Player, Team } from '../types';

interface EditEventModalProps {
  editingEvent: MatchEvent | null;
  setEditingEvent: React.Dispatch<React.SetStateAction<MatchEvent | null>>;
  viewingMatchDetails: Match | null;
  match: Match | null;
  history: Match[];
  players: Player[];
  teams: Team[];
  onSaveEvent: (matchId: string, updatedEvent: MatchEvent) => void | Promise<void>;
  t: (key: any, params?: any) => string;
}

export const EditEventModal: React.FC<EditEventModalProps> = ({
  editingEvent,
  setEditingEvent,
  viewingMatchDetails,
  match,
  history,
  players,
  teams,
  onSaveEvent,
  t
}) => {
  return (
    <AnimatePresence>
      {editingEvent && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/90 backdrop-blur-md">
          <motion.div 
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            className="bg-zinc-900 border border-white/10 rounded-3xl p-8 max-w-md w-full"
          >
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-2xl font-black">{t('editEvent')}</h2>
              <button 
                onClick={() => setEditingEvent(null)}
                className="p-2 hover:bg-white/5 rounded-full transition-colors"
              >
                <X className="w-5 h-5 text-zinc-400" />
              </button>
            </div>

            <div className="space-y-4">
              <div className="space-y-4">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-zinc-500 uppercase">{t('type')}</label>
                  <select 
                    value={editingEvent.type}
                    onChange={(e) => setEditingEvent({ ...editingEvent, type: e.target.value as any })}
                    className="w-full bg-black/40 border border-white/10 rounded-xl p-3 text-sm font-bold text-white outline-none"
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
                {editingEvent.type !== 'PERIOD_START' && editingEvent.type !== 'STARTER' && editingEvent.type !== 'CONVOCADO' && editingEvent.type !== 'UNCALLED' && (
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-zinc-500 uppercase">{t('time')}</label>
                    <div className="flex gap-2">
                      {(() => {
                        const matchForEdit = history.find(m => m.id === viewingMatchDetails?.id) || viewingMatchDetails || match;
                        const periodOffset = ((editingEvent.period || 1) - 1) * (matchForEdit?.settings?.periodDuration || 25) * 60;
                        const absoluteTimestamp = periodOffset + (editingEvent.timestamp || 0);
                        
                        const handleTimeChange = (newAbsoluteTimestamp: number) => {
                          setEditingEvent({ ...editingEvent, timestamp: Math.max(0, newAbsoluteTimestamp - periodOffset) });
                        };

                        return (
                          <>
                            <select 
                              value={Math.floor((absoluteTimestamp || 0) / 3600)} 
                              onChange={(e) => handleTimeChange(Number(e.target.value) * 3600 + (Math.floor(((absoluteTimestamp || 0) % 3600) / 60) * 60) + ((absoluteTimestamp || 0) % 60))}
                              className="bg-black/40 border border-white/10 rounded-xl p-3 text-sm font-bold text-white outline-none flex-1"
                            >
                              {[...Array(10).keys()].map(h => <option key={h} value={h}>{h.toString().padStart(2, '0')}</option>)}
                            </select>
                            <select 
                              value={Math.floor(((absoluteTimestamp || 0) % 3600) / 60)} 
                              onChange={(e) => handleTimeChange((Math.floor((absoluteTimestamp || 0) / 3600) * 3600) + Number(e.target.value) * 60 + ((absoluteTimestamp || 0) % 60))}
                              className="bg-black/40 border border-white/10 rounded-xl p-3 text-sm font-bold text-white outline-none flex-1"
                            >
                              {[...Array(60).keys()].map(m => <option key={m} value={m}>{m.toString().padStart(2, '0')}</option>)}
                            </select>
                            <select 
                              value={(absoluteTimestamp || 0) % 60} 
                              onChange={(e) => handleTimeChange((Math.floor((absoluteTimestamp || 0) / 3600) * 3600) + (Math.floor(((absoluteTimestamp || 0) % 3600) / 60) * 60) + Number(e.target.value))}
                              className="bg-black/40 border border-white/10 rounded-xl p-3 text-sm font-bold text-white outline-none flex-1"
                            >
                              {[...Array(60).keys()].map(s => <option key={s} value={s}>{s.toString().padStart(2, '0')}</option>)}
                            </select>
                          </>
                        );
                      })()}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {editingEvent.type === 'TIMEOUT' && (
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-zinc-500 uppercase">Duración (mm:ss)</label>
                <div className="flex gap-2">
                  <select 
                    value={Math.floor((editingEvent.duration || 0) / 60)} 
                    onChange={(e) => setEditingEvent({ ...editingEvent, duration: Number(e.target.value) * 60 + ((editingEvent.duration || 0) % 60) })}
                    className="bg-black/40 border border-white/10 rounded-xl p-3 text-sm font-bold text-white outline-none"
                  >
                    {[...Array(60).keys()].map(m => <option key={m} value={m}>{m.toString().padStart(2, '0')}</option>)}
                  </select>
                  <select 
                    value={(editingEvent.duration || 0) % 60} 
                    onChange={(e) => setEditingEvent({ ...editingEvent, duration: (Math.floor((editingEvent.duration || 0) / 60) * 60) + Number(e.target.value) })}
                    className="bg-black/40 border border-white/10 rounded-xl p-3 text-sm font-bold text-white outline-none"
                  >
                    {[...Array(60).keys()].map(s => <option key={s} value={s}>{s.toString().padStart(2, '0')}</option>)}
                  </select>
                </div>
              </div>
            )}

            {editingEvent.type === 'CONVOCADO' && (
              <div className="flex gap-4 p-4 bg-black/40 border border-white/10 rounded-xl">
                <label className="flex items-center gap-2 cursor-pointer group">
                  <div className="relative flex items-center">
                    <input 
                      type="checkbox"
                      checked={editingEvent.isStarter}
                      onChange={(e) => setEditingEvent({ ...editingEvent, isStarter: e.target.checked })}
                      className="w-5 h-5 rounded-md bg-zinc-800 border-white/10 text-emerald-500 focus:ring-emerald-500/20"
                    />
                  </div>
                  <span className="text-xs font-bold text-zinc-400 md:group-hover:text-white transition-colors uppercase tracking-widest">{t('starter')}</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer group">
                  <div className="relative flex items-center">
                    <input 
                      type="checkbox"
                      checked={editingEvent.isCaptain}
                      onChange={(e) => setEditingEvent({ ...editingEvent, isCaptain: e.target.checked })}
                      className="w-5 h-5 rounded-md bg-zinc-800 border-white/10 text-yellow-500 focus:ring-yellow-500/20"
                    />
                  </div>
                  <span className="text-xs font-bold text-zinc-400 md:group-hover:text-white transition-colors uppercase tracking-widest">{t('captain')}</span>
                </label>
              </div>
            )}

            <div className="space-y-1">
              <label className="text-[10px] font-bold text-zinc-500 uppercase">{t('period')}</label>
              <select 
                value={editingEvent.isBreak ? `DES_${editingEvent.period}` : (editingEvent.period === 0 || editingEvent.timestamp === -1 ? 'PRE' : editingEvent.period || 1)}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val === 'PRE') {
                    setEditingEvent({ ...editingEvent, period: 1, isBreak: false, timestamp: -1 });
                  } else if (val.startsWith('DES_')) {
                    setEditingEvent({ ...editingEvent, period: Number(val.split('_')[1]), isBreak: true, timestamp: 0 });
                  } else {
                    setEditingEvent({ ...editingEvent, period: Number(val), isBreak: false });
                  }
                }}
                className="w-full bg-black/40 border border-white/10 rounded-xl p-3 text-sm font-bold text-white outline-none"
              >
                <option value="PRE">PRE</option>
                {(() => {
                  const parsed = Math.floor(Number(viewingMatchDetails?.settings?.regularPeriods || match?.settings?.regularPeriods || 2));
                  const regPeriods = (isNaN(parsed) || parsed < 1 || parsed > 10) ? 2 : parsed;
                  const periodsArr = [];
                  for (let p = 1; p <= regPeriods; p++) {
                    periodsArr.push(
                      <option key={`p_${p}`} value={p}>{p}ª {typeof t === 'function' ? (t('period') || 'Periodo') : 'Period'}</option>,
                      <option key={`des_${p}`} value={`DES_${p}`}>{typeof t === 'function' ? (t('break') || 'Descanso') : 'Break'} {p}</option>
                    );
                  }
                  return (
                    <>
                      {periodsArr}
                      <option value={regPeriods + 1}>PR1 ({typeof t === 'function' ? (t('extraTimeShort1' as any) || '1ª Prórroga') : 'PR1'})</option>
                      <option value={`DES_${regPeriods + 1}`}>DES PR1 ({typeof t === 'function' ? (t('break') || 'Descanso') : 'Break'} PR1)</option>
                      <option value={regPeriods + 2}>PR2 ({typeof t === 'function' ? (t('extraTimeShort2' as any) || '2ª Prórroga') : 'PR2'})</option>
                      <option value={`DES_${regPeriods + 2}`}>DES PR2 ({typeof t === 'function' ? (t('break') || 'Descanso') : 'Break'} PR2)</option>
                      <option value="99">PEN ({typeof t === 'function' ? (t('penaltyShootout' as any) || 'Penaltis') : 'Penalties'})</option>
                    </>
                  );
                })()}
              </select>
            </div>

            {editingEvent.type === 'FOUL' && (
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-zinc-500 uppercase">{t('foulType')}</label>
                <select 
                  value={editingEvent.foulType || 'ACCUMULABLE'}
                  onChange={(e) => setEditingEvent({ ...editingEvent, foulType: e.target.value })}
                  className="w-full bg-black/40 border border-white/10 rounded-xl p-3 text-sm font-bold text-white outline-none"
                >
                  <option value="ACCUMULABLE">{t('foulAccumulable')}</option>
                  <option value="NON_ACCUMULABLE">{t('foulNonAccumulable')}</option>
                  <option value="PENALTY">{t('foulPenalty')}</option>
                  <option value="DOUBLE_PENALTY">{t('foulDoublePen')}</option>
                </select>
              </div>
            )}

            {(editingEvent.type === 'YELLOW_CARD' || editingEvent.type === 'RED_CARD') && (
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-zinc-500 uppercase">{t('target')}</label>
                <select 
                  value={editingEvent.technicalMemberId ? `TECH_${editingEvent.technicalMemberId}` : (editingEvent.playerId || '')}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val.startsWith('TECH_')) {
                      setEditingEvent({ ...editingEvent, technicalMemberId: val.replace('TECH_', ''), playerId: undefined });
                    } else {
                      setEditingEvent({ ...editingEvent, playerId: val, technicalMemberId: undefined });
                    }
                  }}
                  className="w-full bg-black/40 border border-white/10 rounded-xl p-3 text-sm font-bold text-white outline-none"
                >
                  <option value="">{t('selectTarget')}</option>
                  <optgroup label={t('players')}>
                    {players.filter(p => {
                      const currentMatch = viewingMatchDetails || match;
                      return p.teamId === currentMatch?.teamAId || p.teamId === currentMatch?.teamBId;
                    }).map(p => (
                      <option key={p.id} value={p.id}>{p.name} ({teams.find(t => t.id === p.teamId)?.name})</option>
                    ))}
                  </optgroup>
                  <optgroup label={t('technicalTeam')}>
                    {teams.find(t => t.id === (viewingMatchDetails || match)?.teamAId)?.technicalTeam?.map(m => (
                      <option key={`TECH_A_${m.id}`} value={`TECH_${m.id}`}>{m.name} ({m.role})</option>
                    ))}
                    {teams.find(t => t.id === (viewingMatchDetails || match)?.teamBId)?.technicalTeam?.map(m => (
                      <option key={`TECH_B_${m.id}`} value={`TECH_${m.id}`}>{m.name} ({m.role})</option>
                    ))}
                  </optgroup>
                </select>
              </div>
            )}

            {['FOUL', 'STARTER', 'SUB_IN', 'SUB_OUT', 'UNCALLED'].includes(editingEvent.type) && (
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-zinc-500 uppercase">
                  {t('player')}
                </label>
                <select 
                  value={editingEvent.playerId || (editingEvent.teamId ? `TEAM_${editingEvent.teamId}` : '')}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val.startsWith('TEAM_')) {
                      setEditingEvent({ ...editingEvent, teamId: val.replace('TEAM_', ''), playerId: undefined });
                    } else {
                      setEditingEvent({ ...editingEvent, playerId: val, teamId: players.find(p => p.id === val)?.teamId || editingEvent.teamId });
                    }
                  }}
                  className="w-full bg-black/40 border border-white/10 rounded-xl p-3 text-sm font-bold text-white outline-none"
                >
                  <option value="">{t('selectPlayer')}</option>
                  <optgroup label={t('teams')}>
                    <option value={`TEAM_${(viewingMatchDetails || match)?.teamAId}`}>{teams.find(t => t.id === (viewingMatchDetails || match)?.teamAId)?.name}</option>
                    <option value={`TEAM_${(viewingMatchDetails || match)?.teamBId}`}>{teams.find(t => t.id === (viewingMatchDetails || match)?.teamBId)?.name}</option>
                  </optgroup>
                  <optgroup label={t('players')}>
                    {players.filter(p => {
                      const currentMatch = viewingMatchDetails || match;
                      return p.teamId === currentMatch?.teamAId || p.teamId === currentMatch?.teamBId;
                    }).map(p => (
                      <option key={p.id} value={p.id}>{p.name} ({teams.find(t => t.id === p.teamId)?.name})</option>
                    ))}
                  </optgroup>
                </select>
              </div>
            )}

            {editingEvent.type === 'SUBSTITUTION' && (
              <div className="space-y-4">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-zinc-500 uppercase">{t('playerIn')}</label>
                  <select 
                    value={editingEvent.playerId || ''}
                    onChange={(e) => setEditingEvent({ ...editingEvent, playerId: e.target.value })}
                    className="w-full bg-black/40 border border-white/10 rounded-xl p-3 text-sm font-bold text-white outline-none"
                  >
                    <option value="">{t('selectPlayer')}</option>
                    {players.filter(p => {
                      const currentMatch = viewingMatchDetails || match;
                      return (p.teamId === currentMatch?.teamAId || p.teamId === currentMatch?.teamBId) && p.id !== editingEvent.relatedPlayerId;
                    }).map(p => (
                      <option key={p.id} value={p.id}>{p.name} ({teams.find(t => t.id === p.teamId)?.name})</option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-zinc-500 uppercase">{t('playerOut')}</label>
                  <select 
                    value={editingEvent.relatedPlayerId || ''}
                    onChange={(e) => setEditingEvent({ ...editingEvent, relatedPlayerId: e.target.value })}
                    className="w-full bg-black/40 border border-white/10 rounded-xl p-3 text-sm font-bold text-white outline-none"
                  >
                    <option value="">{t('selectPlayer')}</option>
                    {players.filter(p => {
                      const currentMatch = viewingMatchDetails || match;
                      return (p.teamId === currentMatch?.teamAId || p.teamId === currentMatch?.teamBId) && p.id !== editingEvent.playerId;
                    }).map(p => (
                      <option key={p.id} value={p.id}>{p.name} ({teams.find(t => t.id === p.teamId)?.name})</option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            {(editingEvent.type === 'GOAL' || editingEvent.type === 'ASSIST') && (
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-zinc-500 uppercase">{t('player')}</label>
                <select 
                  value={editingEvent.playerId || ''}
                  onChange={(e) => setEditingEvent({ ...editingEvent, playerId: e.target.value })}
                  className="w-full bg-black/40 border border-white/10 rounded-xl p-3 text-sm font-bold text-white outline-none"
                >
                  <option value="">{t('selectPlayer')}</option>
                  {players.filter(p => {
                    const currentMatch = viewingMatchDetails || match;
                    return p.teamId === currentMatch?.teamAId || p.teamId === currentMatch?.teamBId;
                  }).map(p => (
                    <option key={p.id} value={p.id}>{p.name} ({teams.find(t => t.id === p.teamId)?.name})</option>
                  ))}
                </select>
              </div>
            )}

            <div className="pt-4 flex gap-3">
              <button 
                onClick={() => setEditingEvent(null)}
                className="flex-1 bg-zinc-800 hover:bg-zinc-700 text-white font-bold py-3 rounded-xl transition-all"
              >
                {t('cancel')}
              </button>
              <button 
                onClick={() => onSaveEvent((viewingMatchDetails || match)!.id, editingEvent)}
                className="flex-1 bg-emerald-500 hover:bg-emerald-400 text-black font-black py-3 rounded-xl transition-all"
              >
                {t('save')}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
