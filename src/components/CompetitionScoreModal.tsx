import React, { useState, useEffect } from 'react';
import { X, Trophy, Shield, Check, Calendar, RotateCcw, CheckCircle2, Hourglass, AlertTriangle, Clock } from 'lucide-react';
import { Match, Team, Competition, getTeamDisplayName, getTeamFullCategoryName } from '../types';
import { cn, isMatchDatePassed } from '../lib/utils';
import { formatFcfShieldUrl } from '../lib/fcfLookup';

interface CompetitionScoreModalProps {
  isOpen: boolean;
  onClose: () => void;
  match: Match | null;
  teams: Team[];
  competitions: Competition[];
  onSaveScore: (matchId: string, scoreA: number | undefined, scoreB: number | undefined, status: 'FINISHED' | 'SCHEDULED' | 'POSTPONED', postponedReason?: string) => Promise<void> | void;
}

export const CompetitionScoreModal: React.FC<CompetitionScoreModalProps> = ({
  isOpen,
  onClose,
  match,
  teams,
  competitions,
  onSaveScore
}) => {
  const [scoreA, setScoreA] = useState<number>(0);
  const [scoreB, setScoreB] = useState<number>(0);
  const [isFinished, setIsFinished] = useState<boolean>(true);
  const [postponedReason, setPostponedReason] = useState<string>('Aplazado por la federación');

  useEffect(() => {
    if (!isOpen || !match) return;

    setPostponedReason(match.postponedReason || 'Aplazado por la federación');

    const hasScore = match.scoreA !== undefined && match.scoreB !== undefined && match.status === 'FINISHED';
    if (hasScore) {
      setScoreA(match.scoreA ?? 0);
      setScoreB(match.scoreB ?? 0);
      setIsFinished(true);
    } else {
      setScoreA(0);
      setScoreB(0);
      setIsFinished(true); // Default to true when opening modal to enter a result
    }
  }, [isOpen, match]);

  if (!isOpen || !match) return null;

  const teamA = teams.find(t => t.id === match.teamAId);
  const teamB = teams.find(t => t.id === match.teamBId);
  const comp = competitions.find(c => c.id === match.competitionId);

  const formatTeamLabel = (t?: Team) => {
    if (!t) return 'Equipo';
    const cleanName = getTeamDisplayName(t);
    const cat = t.category || getTeamFullCategoryName(t);
    if (cat && !cleanName.toLowerCase().includes(cat.toLowerCase())) {
      return `${cleanName} (${cat})`;
    }
    return cleanName;
  };

  const handleSave = async () => {
    if (!match) return;
    if (isFinished) {
      await onSaveScore(match.id, Number(scoreA), Number(scoreB), 'FINISHED');
    } else {
      await onSaveScore(match.id, undefined, undefined, 'SCHEDULED');
    }
    onClose();
  };

  const handleResetToPending = async () => {
    if (!match) return;
    await onSaveScore(match.id, undefined, undefined, 'SCHEDULED');
    onClose();
  };

  const handleMarkAsPostponed = async (chosenReason?: string) => {
    if (!match) return;
    const finalReason = (typeof chosenReason === 'string' && chosenReason) ? chosenReason : (postponedReason || 'Aplazado por la federación');
    await onSaveScore(match.id, undefined, undefined, 'POSTPONED', finalReason);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[900] bg-zinc-950 flex items-center justify-center animate-in fade-in duration-150">
      <div className="bg-zinc-950 w-full h-full flex flex-col overflow-y-auto animate-in zoom-in-95 duration-150">
        
        {/* Header */}
        <div className="flex items-center justify-between p-4 sm:p-5 border-b border-white/10 bg-zinc-900/70">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-emerald-500/10 border border-emerald-500/20 rounded-2xl flex items-center justify-center text-emerald-400 shrink-0 shadow-inner">
              <Trophy className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-lg font-black text-white leading-tight">
                  Registrar Resultado
                </h2>
                {comp ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 font-extrabold text-[11px]">
                    <Shield className="w-3 h-3 text-emerald-400" />
                    {comp.name}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-zinc-800 border border-white/10 text-zinc-300 font-extrabold text-[11px]">
                    {match.eventType || 'Partido'}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2 text-xs text-zinc-400 mt-0.5">
                <span className="font-bold text-zinc-300">{match.eventTitle || (comp ? 'Jornada' : 'Partido')}</span>
                {match.date && (
                  <>
                    <span>•</span>
                    <span className="flex items-center gap-1 font-mono text-zinc-400">
                      <Calendar className="w-3 h-3" />
                      {new Date(match.date).toLocaleDateString()}
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          <button 
            onClick={onClose} 
            className="p-2 hover:bg-white/10 rounded-xl text-zinc-400 hover:text-white transition-colors"
            title="Cerrar"
          >
            <X size={20} />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-5 sm:p-6 space-y-6">

          {/* Banner for Postponed / Not-yet-played matches */}
          {Boolean(match.status === 'POSTPONED' || match.isPostponed) ? (
            <div className="p-3.5 bg-amber-500/10 border border-amber-500/30 rounded-2xl flex flex-col gap-2 text-xs text-amber-200">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <div className="space-y-0.5">
                  <p className="font-bold text-amber-300">
                    Partido aplazado / no disputado
                  </p>
                  <p className="text-zinc-400 text-[11px] leading-relaxed">
                    {match.postponedReason || 'Este encuentro figura aplazado oficialmente por la federación (pendiente de reprogramación o disputa). Cuando se juegue, puedes introducir el marcador aquí.'}
                  </p>
                </div>
              </div>
            </div>
          ) : (isMatchDatePassed(match.date, match.time) && (match.status !== 'FINISHED' || match.scoreA === undefined)) ? (
            <div className="p-3.5 bg-amber-500/10 border border-amber-500/30 rounded-2xl flex items-start gap-2.5 text-xs text-amber-200">
              <Clock className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <p className="font-bold text-amber-300">
                  La fecha fijada para este partido ya ha transcurrido
                </p>
                <p className="text-zinc-300 text-[11px] leading-relaxed">
                  El partido figura pendiente porque aún no se ha recibido el resultado oficial (acta arbitral FCF pendiente) o no se ha registrado marcador. Si ya se disputó, introduce los goles abajo. Si fue suspendido o aplazado, pulsa <strong>"Marcar Aplazado"</strong>.
                </p>
              </div>
            </div>
          ) : null}

          {/* Status Switcher */}
          <div className="grid grid-cols-2 gap-2.5 p-1 bg-zinc-900 rounded-2xl border border-white/10">
            <button
              type="button"
              onClick={() => setIsFinished(true)}
              className={cn(
                "flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl font-bold text-xs transition-all",
                isFinished 
                  ? "bg-emerald-500 text-black shadow-md font-black" 
                  : "text-zinc-400 hover:text-white hover:bg-white/5"
              )}
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Finalizado (Con Resultado)</span>
            </button>
            <button
              type="button"
              onClick={() => setIsFinished(false)}
              className={cn(
                "flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl font-bold text-xs transition-all",
                !isFinished 
                  ? "bg-amber-500 text-black shadow-md font-black" 
                  : "text-zinc-400 hover:text-white hover:bg-white/5"
              )}
            >
              <Hourglass className="w-4 h-4" />
              <span>Pendiente de Disputar</span>
            </button>
          </div>

          {/* Scoreboard Controls */}
          {isFinished ? (
            <div className="bg-zinc-900/60 border border-white/10 rounded-3xl p-5 sm:p-6">
              <div className="grid grid-cols-1 sm:grid-cols-11 gap-4 items-center">
                
                {/* Local (Team A) */}
                <div className="sm:col-span-5 flex flex-col items-center text-center space-y-2.5">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-black text-emerald-400 uppercase tracking-wider">
                      Local
                    </span>
                    {teamA && !teamA.isRival && (
                      <span className="text-[10px] font-extrabold text-emerald-300 bg-emerald-500/20 border border-emerald-500/30 px-1.5 py-0.2 rounded-md">
                        Mi Club
                      </span>
                    )}
                  </div>

                  <div className="w-32 h-32 sm:w-36 sm:h-36 flex items-center justify-center shrink-0">
                    {formatFcfShieldUrl(teamA?.logoUrl || teamA?.name) ? (
                      <img 
                        src={formatFcfShieldUrl(teamA?.logoUrl || teamA?.name)} 
                        alt={teamA?.name} 
                        className="w-full h-full object-contain drop-shadow-xl" 
                        referrerPolicy="no-referrer" 
                      />
                    ) : (
                      <Shield className="w-20 h-20 text-emerald-400/80" />
                    )}
                  </div>

                  <div className="min-h-[36px] flex items-center justify-center">
                    <span className="font-extrabold text-white text-sm sm:text-base line-clamp-2" title={formatTeamLabel(teamA)}>
                      {formatTeamLabel(teamA)}
                    </span>
                  </div>

                  {/* Stepper Local */}
                  <div className="flex items-center justify-center gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={() => setScoreA(prev => Math.max(0, prev - 1))}
                      className="w-11 h-11 rounded-2xl bg-zinc-800 hover:bg-zinc-700 active:scale-95 text-white font-black text-xl flex items-center justify-center shadow-md transition-all"
                    >
                      -
                    </button>
                    <input
                      type="number"
                      min={0}
                      max={99}
                      value={scoreA}
                      onChange={(e) => setScoreA(Math.max(0, parseInt(e.target.value) || 0))}
                      className="w-20 text-center bg-black/90 border-2 border-emerald-500/50 rounded-2xl py-2.5 text-3xl font-black text-emerald-400 focus:outline-none focus:border-emerald-400 shadow-inner"
                    />
                    <button
                      type="button"
                      onClick={() => setScoreA(prev => prev + 1)}
                      className="w-11 h-11 rounded-2xl bg-zinc-800 hover:bg-zinc-700 active:scale-95 text-white font-black text-xl flex items-center justify-center shadow-md transition-all"
                    >
                      +
                    </button>
                  </div>
                </div>

                {/* VS */}
                <div className="sm:col-span-1 flex flex-col items-center justify-center py-2 sm:py-0">
                  <span className="w-8 h-8 rounded-full bg-zinc-950 border border-white/10 flex items-center justify-center text-[10px] font-black text-zinc-500">
                    VS
                  </span>
                </div>

                {/* Visitante (Team B) */}
                <div className="sm:col-span-5 flex flex-col items-center text-center space-y-2.5">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-black text-blue-400 uppercase tracking-wider">
                      Visitante
                    </span>
                    {teamB && !teamB.isRival && (
                      <span className="text-[10px] font-extrabold text-blue-300 bg-blue-500/20 border border-blue-500/30 px-1.5 py-0.2 rounded-md">
                        Mi Club
                      </span>
                    )}
                  </div>

                  <div className="w-32 h-32 sm:w-36 sm:h-36 flex items-center justify-center shrink-0">
                    {formatFcfShieldUrl(teamB?.logoUrl || teamB?.name) ? (
                      <img 
                        src={formatFcfShieldUrl(teamB?.logoUrl || teamB?.name)} 
                        alt={teamB?.name} 
                        className="w-full h-full object-contain drop-shadow-xl" 
                        referrerPolicy="no-referrer" 
                      />
                    ) : (
                      <Shield className="w-20 h-20 text-blue-400/80" />
                    )}
                  </div>

                  <div className="min-h-[36px] flex items-center justify-center">
                    <span className="font-extrabold text-white text-sm sm:text-base line-clamp-2" title={formatTeamLabel(teamB)}>
                      {formatTeamLabel(teamB)}
                    </span>
                  </div>

                  {/* Stepper Visitante */}
                  <div className="flex items-center justify-center gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={() => setScoreB(prev => Math.max(0, prev - 1))}
                      className="w-11 h-11 rounded-2xl bg-zinc-800 hover:bg-zinc-700 active:scale-95 text-white font-black text-xl flex items-center justify-center shadow-md transition-all"
                    >
                      -
                    </button>
                    <input
                      type="number"
                      min={0}
                      max={99}
                      value={scoreB}
                      onChange={(e) => setScoreB(Math.max(0, parseInt(e.target.value) || 0))}
                      className="w-20 text-center bg-black/90 border-2 border-blue-500/50 rounded-2xl py-2.5 text-3xl font-black text-blue-400 focus:outline-none focus:border-blue-400 shadow-inner"
                    />
                    <button
                      type="button"
                      onClick={() => setScoreB(prev => prev + 1)}
                      className="w-11 h-11 rounded-2xl bg-zinc-800 hover:bg-zinc-700 active:scale-95 text-white font-black text-xl flex items-center justify-center shadow-md transition-all"
                    >
                      +
                    </button>
                  </div>
                </div>

              </div>
            </div>
          ) : (
            <div className="p-6 bg-zinc-900/40 border-2 border-dashed border-amber-500/30 rounded-3xl text-center space-y-2">
              <div className="w-12 h-12 rounded-2xl bg-amber-500/10 text-amber-400 flex items-center justify-center mx-auto">
                <Hourglass className="w-6 h-6" />
              </div>
              <h4 className="text-sm font-black text-white">Partido marcado como Pendiente</h4>
              <p className="text-xs text-zinc-400 max-w-sm mx-auto">
                El marcador permanecerá desactivado sin números (`- - -`) y no contabilizará goles ni puntos en la clasificación hasta que se dispute.
              </p>
            </div>
          )}

        </div>

        {/* Footer */}
        <div className="p-4 sm:p-5 border-t border-white/10 bg-zinc-900/80 flex items-center justify-between gap-2 sm:gap-3 flex-wrap">
          <div className="flex items-center gap-2">
            {match.status === 'FINISHED' && match.scoreA !== undefined ? (
              <button
                type="button"
                onClick={handleResetToPending}
                className="px-3 py-2 text-xs font-bold text-zinc-300 hover:text-white hover:bg-white/10 rounded-xl transition-all flex items-center gap-1.5"
                title="Borrar resultado y dejar pendiente"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Dejar Pendiente</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-bold text-zinc-400 hover:text-white rounded-xl transition-all"
              >
                Cancelar
              </button>
            )}

            <button
              type="button"
              onClick={() => handleMarkAsPostponed('No celebrado / Aplazado')}
              className={cn(
                "px-3 py-2 text-xs font-bold rounded-xl transition-all flex items-center gap-1.5 border",
                match.status === 'POSTPONED'
                  ? "bg-amber-500/20 text-amber-300 border-amber-500/40"
                  : "bg-zinc-800 text-amber-400/90 border-amber-500/20 hover:bg-amber-500/10 hover:border-amber-500/40"
              )}
              title="Marcar partido como no celebrado, aplazado o suspendido"
            >
              <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
              <span>{match.status === 'POSTPONED' ? 'Ya No Celebrado / Aplazado' : 'No celebrado / Aplazado'}</span>
            </button>
          </div>

          <div className="flex items-center gap-2.5 ml-auto">
            <button
              type="button"
              onClick={handleSave}
              className="px-6 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-black font-black text-sm rounded-xl shadow-lg shadow-emerald-500/20 transition-all flex items-center gap-2"
            >
              <Check className="w-4 h-4" />
              <span>{isFinished ? 'Guardar Marcador' : 'Guardar como Pendiente'}</span>
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};
