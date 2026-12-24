import React, { useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Trophy, ShieldAlert, Scale, Sparkles, FileText, Eye, Flame, Award, HeartHandshake, CheckCircle2 } from 'lucide-react';
import { Match, Team, Player, MatchEvent } from '../types';
import { PlayerAvatar } from './PlayerAvatar';
import { cn } from '../lib/utils';

interface MatchFinishAnimationOverlayProps {
  isOpen: boolean;
  onClose: () => void;
  match: Match | null;
  teams: Team[];
  players: Player[];
  t: (key: string) => string;
  onOpenReport?: () => void;
}

export const MatchFinishAnimationOverlay: React.FC<MatchFinishAnimationOverlayProps> = ({
  isOpen,
  onClose,
  match,
  teams,
  players,
  t,
  onOpenReport
}) => {
  const teamA = useMemo(() => match ? teams.find(team => team.id === match.teamAId) : undefined, [match, teams]);
  const teamB = useMemo(() => match ? teams.find(team => team.id === match.teamBId) : undefined, [match, teams]);

  const isMyTeamLocal = match?.isMyTeamLocal !== false;
  const myTeam = isMyTeamLocal ? teamA : teamB;
  const rivalTeam = isMyTeamLocal ? teamB : teamA;

  const myScore = isMyTeamLocal ? (match?.scoreA ?? 0) : (match?.scoreB ?? 0);
  const rivalScore = isMyTeamLocal ? (match?.scoreB ?? 0) : (match?.scoreA ?? 0);

  // Determine result
  const resultType = useMemo(() => {
    if (!match) return 'DRAW';
    let type: 'WIN' | 'LOSS' | 'DRAW' = 'DRAW';
    if (myScore > rivalScore) {
      type = 'WIN';
    } else if (myScore < rivalScore) {
      type = 'LOSS';
    } else {
      // If penalty shootout exists and has a winner
      if (match.penaltyShootout && match.penaltyShootout.winnerTeamId) {
        if (myTeam && match.penaltyShootout.winnerTeamId === myTeam.id) {
          type = 'WIN';
        } else if (rivalTeam && match.penaltyShootout.winnerTeamId === rivalTeam.id) {
          type = 'LOSS';
        }
      }
    }
    return type;
  }, [match, myScore, rivalScore, myTeam, rivalTeam]);

  // Generate confetti / particles
  const confettiParticles = useMemo(() => {
    if (resultType !== 'WIN') return [];
    const colors = ['#f59e0b', '#10b981', '#06b6d4', '#eab308', '#ec4899', '#ffffff', '#3b82f6'];
    return Array.from({ length: 45 }).map((_, i) => ({
      id: i,
      x: (Math.random() - 0.5) * 100, // percentage offset
      y: Math.random() * -80 - 20, // initial top offset
      targetY: Math.random() * 500 + 300,
      targetX: (Math.random() - 0.5) * 350,
      size: Math.floor(Math.random() * 10) + 6,
      color: colors[Math.floor(Math.random() * colors.length)],
      delay: Math.random() * 0.8,
      rotation: Math.random() * 720 - 360,
      shape: i % 3 === 0 ? 'circle' : i % 3 === 1 ? 'pill' : 'square'
    }));
  }, [resultType, isOpen]);

  // Rain / Ember particles for loss or draw
  const atmosphericParticles = useMemo(() => {
    if (resultType === 'WIN') return [];
    const count = resultType === 'LOSS' ? 24 : 30;
    return Array.from({ length: count }).map((_, i) => ({
      id: i,
      x: Math.random() * 100,
      delay: Math.random() * 2,
      duration: Math.random() * 2 + 2,
      size: Math.random() * 4 + 2,
    }));
  }, [resultType, isOpen]);

  // Goal scorers summary
  const goalEvents = useMemo(() => {
    return (match?.events || []).filter((e: MatchEvent) => e.type === 'GOAL');
  }, [match?.events]);

  const scorerSummary = useMemo(() => {
    const counts: Record<string, { player: Player | undefined; count: number; teamId: string }> = {};
    goalEvents.forEach(e => {
      if (e.playerId) {
        if (!counts[e.playerId]) {
          const p = players.find(pl => pl.id === e.playerId);
          counts[e.playerId] = { player: p, count: 0, teamId: e.teamId };
        }
        counts[e.playerId].count += 1;
      }
    });
    return Object.values(counts);
  }, [goalEvents, players]);

  return (
    <AnimatePresence>
      {isOpen && match && (
        <motion.div 
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[400] flex items-center justify-center p-3 sm:p-6 bg-zinc-950/90 backdrop-blur-xl overflow-hidden select-none"
        >
        
        {/* Background Radial Glow */}
        <div 
          className={cn(
            "absolute inset-0 pointer-events-none transition-all duration-1000 opacity-40",
            resultType === 'WIN' && "bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-amber-500/30 via-emerald-500/10 to-transparent",
            resultType === 'LOSS' && "bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-rose-900/40 via-zinc-900/20 to-transparent",
            resultType === 'DRAW' && "bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-cyan-600/30 via-amber-500/10 to-transparent"
          )}
        />

        {/* WIN: Floating Confetti Particles */}
        {resultType === 'WIN' && confettiParticles.map(p => (
          <motion.div
            key={p.id}
            initial={{ opacity: 1, y: p.y, x: `${p.x}vw`, rotate: 0, scale: 0.5 }}
            animate={{ 
              opacity: [1, 1, 0], 
              y: p.targetY, 
              x: `calc(${p.x}vw + ${p.targetX}px)`, 
              rotate: p.rotation,
              scale: [0.5, 1.2, 0.8]
            }}
            transition={{
              duration: 3.5,
              repeat: Infinity,
              delay: p.delay,
              ease: "easeOut"
            }}
            style={{
              position: 'absolute',
              top: '20%',
              left: '50%',
              width: `${p.size}px`,
              height: p.shape === 'pill' ? `${p.size * 2}px` : `${p.size}px`,
              backgroundColor: p.color,
              borderRadius: p.shape === 'circle' ? '9999px' : p.shape === 'pill' ? '6px' : '2px',
              zIndex: 101,
              pointerEvents: 'none'
            }}
          />
        ))}

        {/* LOSS/DRAW: Atmospheric Falling Drops */}
        {(resultType === 'LOSS' || resultType === 'DRAW') && atmosphericParticles.map(p => (
          <motion.div
            key={p.id}
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: [0, 0.6, 0], y: '105vh' }}
            transition={{
              duration: p.duration,
              repeat: Infinity,
              delay: p.delay,
              ease: "linear"
            }}
            style={{
              position: 'absolute',
              left: `${p.x}%`,
              width: `${p.size}px`,
              height: `${p.size * 3}px`,
              backgroundColor: resultType === 'LOSS' ? '#ef4444' : '#06b6d4',
              borderRadius: '9999px',
              zIndex: 101,
              pointerEvents: 'none',
              filter: 'blur(1px)'
            }}
          />
        ))}

        {/* Foreground Content Card */}
        <motion.div
          initial={{ scale: 0.8, opacity: 0, y: 30 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          exit={{ scale: 0.85, opacity: 0, y: 20 }}
          transition={{ type: "spring", damping: 18, stiffness: 220 }}
          className={cn(
            "relative w-full max-w-lg rounded-3xl p-6 sm:p-8 text-center border shadow-2xl z-10 flex flex-col items-center overflow-hidden",
            resultType === 'WIN' && "bg-gradient-to-b from-zinc-900 via-zinc-900/95 to-emerald-950/60 border-amber-500/40 shadow-emerald-500/20",
            resultType === 'LOSS' && "bg-gradient-to-b from-zinc-900 via-zinc-900/95 to-rose-950/60 border-rose-500/30 shadow-rose-950/50",
            resultType === 'DRAW' && "bg-gradient-to-b from-zinc-900 via-zinc-900/95 to-slate-950/80 border-cyan-500/30 shadow-cyan-950/40"
          )}
        >
          
          {/* Top Decorative Rays/Glow */}
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-3/4 h-24 bg-gradient-to-b from-white/10 to-transparent blur-2xl pointer-events-none" />

          {/* Icon Badge Header */}
          <motion.div
            initial={{ scale: 0, rotate: -20 }}
            animate={{ scale: 1, rotate: 0 }}
            transition={{ type: "spring", delay: 0.15, damping: 12, stiffness: 200 }}
            className="mb-4 relative shrink-0"
          >
            {resultType === 'WIN' && (
              <div className="relative flex items-center justify-center">
                <div className="absolute inset-0 bg-amber-500/30 rounded-full blur-xl animate-pulse" />
                <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-3xl bg-gradient-to-br from-amber-400 via-yellow-500 to-amber-600 p-0.5 shadow-lg shadow-amber-500/30 flex items-center justify-center">
                  <div className="w-full h-full bg-zinc-950 rounded-[22px] flex items-center justify-center text-amber-400">
                    <Trophy className="w-10 h-10 sm:w-12 sm:h-12 drop-shadow-[0_0_12px_rgba(245,158,11,0.6)]" />
                  </div>
                </div>
                <motion.div 
                  animate={{ rotate: 360 }}
                  transition={{ duration: 12, repeat: Infinity, ease: "linear" }}
                  className="absolute -top-2 -right-2 text-amber-300"
                >
                  <Sparkles size={24} />
                </motion.div>
              </div>
            )}

            {resultType === 'LOSS' && (
              <div className="relative flex items-center justify-center">
                <div className="absolute inset-0 bg-rose-500/20 rounded-full blur-xl" />
                <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-3xl bg-gradient-to-br from-rose-500 via-zinc-700 to-rose-900 p-0.5 shadow-lg shadow-rose-500/20 flex items-center justify-center">
                  <div className="w-full h-full bg-zinc-950 rounded-[22px] flex items-center justify-center text-rose-400">
                    <ShieldAlert className="w-10 h-10 sm:w-12 sm:h-12" />
                  </div>
                </div>
              </div>
            )}

            {resultType === 'DRAW' && (
              <div className="relative flex items-center justify-center">
                <div className="absolute inset-0 bg-cyan-500/20 rounded-full blur-xl" />
                <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-3xl bg-gradient-to-br from-cyan-400 via-zinc-700 to-amber-500 p-0.5 shadow-lg shadow-cyan-500/20 flex items-center justify-center">
                  <div className="w-full h-full bg-zinc-950 rounded-[22px] flex items-center justify-center text-cyan-400">
                    <Scale className="w-10 h-10 sm:w-12 sm:h-12" />
                  </div>
                </div>
              </div>
            )}
          </motion.div>

          {/* Result Title & Subtitle */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.25 }}
            className="mb-5"
          >
            <h2 className={cn(
              "text-2xl sm:text-4xl font-black tracking-tight uppercase mb-1.5",
              resultType === 'WIN' && "text-transparent bg-clip-text bg-gradient-to-r from-amber-300 via-amber-100 to-emerald-400 drop-shadow-sm",
              resultType === 'LOSS' && "text-transparent bg-clip-text bg-gradient-to-r from-rose-300 via-zinc-200 to-rose-400",
              resultType === 'DRAW' && "text-transparent bg-clip-text bg-gradient-to-r from-cyan-300 via-amber-200 to-cyan-400"
            )}>
              {resultType === 'WIN' && "¡VICTORIA!"}
              {resultType === 'LOSS' && "DERROTA"}
              {resultType === 'DRAW' && "EMPATE DISPUTADO"}
            </h2>
            <p className="text-zinc-400 text-xs sm:text-sm font-medium max-w-sm mx-auto leading-relaxed">
              {resultType === 'WIN' && "¡Enhorabuena al equipo por el gran partido desplegado en la pista!"}
              {resultType === 'LOSS' && "¡Ánimo equipo! A analizar los detalles, corregir errores y volver con más fuerza."}
              {resultType === 'DRAW' && "¡Gran esfuerzo colectivo! Un punto luchado hasta el último segundo del encuentro."}
            </p>
          </motion.div>

          {/* Scoreboard Card Display */}
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.35 }}
            className="w-full bg-zinc-900/90 border border-white/10 rounded-2xl p-4 sm:p-5 mb-5 shadow-inner"
          >
            <div className="flex items-center justify-between gap-3">
              
              {/* Team A */}
              <div className="flex-1 flex flex-col items-center gap-2">
                <div className="w-16 h-16 sm:w-20 sm:h-20 flex items-center justify-center shrink-0">
                  {teamA?.logoUrl ? (
                    <img src={teamA.logoUrl} alt={teamA.name} className="w-full h-full object-contain drop-shadow-md" />
                  ) : (
                    <div className="w-full h-full rounded-2xl bg-zinc-800 flex items-center justify-center text-xl sm:text-2xl font-black text-amber-400 shadow-md">
                      {teamA?.name?.slice(0, 2).toUpperCase() || 'L'}
                    </div>
                  )}
                </div>
                <span className="text-xs sm:text-sm font-bold text-white line-clamp-1 text-center">
                  {teamA?.name || t('homeTeam')}
                </span>
              </div>

              {/* Central Score */}
              <div className="flex flex-col items-center justify-center px-2">
                <div className="bg-zinc-950 border border-white/10 px-4 py-2 rounded-xl flex items-center gap-2 text-2xl sm:text-4xl font-black tracking-wider text-white shadow-lg">
                  <span className={cn(match?.scoreA > match?.scoreB && "text-emerald-400")}>
                    {match?.scoreA ?? 0}
                  </span>
                  <span className="text-zinc-600 text-xl sm:text-2xl">-</span>
                  <span className={cn(match?.scoreB > match?.scoreA && "text-emerald-400")}>
                    {match?.scoreB ?? 0}
                  </span>
                </div>
                
                {match?.penaltyShootout && (
                  <span className="text-[10px] text-amber-400 font-bold uppercase tracking-wider mt-1.5 bg-amber-500/10 px-2.5 py-0.5 rounded-full border border-amber-500/20">
                    Penaltis: {match?.penaltyShootout.scoreA} - {match?.penaltyShootout.scoreB}
                  </span>
                )}
                
                <span className="text-[10px] text-zinc-500 font-bold tracking-widest uppercase mt-1">
                  {t('matchEnded' as any) || 'Finalizado'}
                </span>
              </div>

              {/* Team B */}
              <div className="flex-1 flex flex-col items-center gap-2">
                <div className="w-16 h-16 sm:w-20 sm:h-20 flex items-center justify-center shrink-0">
                  {teamB?.logoUrl ? (
                    <img src={teamB.logoUrl} alt={teamB.name} className="w-full h-full object-contain drop-shadow-md" />
                  ) : (
                    <div className="w-full h-full rounded-2xl bg-zinc-800 flex items-center justify-center text-xl sm:text-2xl font-black text-cyan-400 shadow-md">
                      {teamB?.name?.slice(0, 2).toUpperCase() || 'V'}
                    </div>
                  )}
                </div>
                <span className="text-xs sm:text-sm font-bold text-white line-clamp-1 text-center">
                  {teamB?.name || t('awayTeam')}
                </span>
              </div>

            </div>

            {/* Scorers Quick Highlight */}
            {scorerSummary.length > 0 && (
              <div className="mt-4 pt-3 border-t border-white/5 flex flex-wrap items-center justify-center gap-2">
                {scorerSummary.map(({ player, count }) => (
                  <div 
                    key={player?.id || Math.random()} 
                    className="flex items-center gap-1.5 bg-zinc-800/80 px-2.5 py-1 rounded-lg border border-white/5 text-[11px] text-zinc-300"
                  >
                    <span className="text-xs">⚽</span>
                    <span className="font-semibold text-white">{player?.name || 'Jugador'}</span>
                    {count > 1 && (
                      <span className="bg-amber-500/20 text-amber-400 text-[10px] font-black px-1.5 rounded-md">
                        x{count}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </motion.div>

          {/* Action Buttons */}
          <motion.div 
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.45 }}
            className="w-full flex flex-col sm:flex-row items-center gap-2.5"
          >
            <button
              onClick={onClose}
              className="w-full sm:flex-1 py-3 px-4 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-all border border-white/10 active:scale-[0.98]"
            >
              <Eye size={16} className="text-zinc-400" />
              <span>{t('closeAnimation' as any) || 'Ver Partido en Vivo'}</span>
            </button>

            {onOpenReport && (
              <button
                onClick={() => {
                  onClose();
                  onOpenReport();
                }}
                className={cn(
                  "w-full sm:flex-1 py-3 px-4 rounded-xl font-black text-xs sm:text-sm flex items-center justify-center gap-2 transition-all shadow-lg active:scale-[0.98]",
                  resultType === 'WIN' && "bg-gradient-to-r from-amber-500 to-emerald-500 hover:from-amber-400 hover:to-emerald-400 text-zinc-950 shadow-amber-500/20",
                  resultType === 'LOSS' && "bg-gradient-to-r from-rose-600 to-zinc-700 hover:from-rose-500 hover:to-zinc-600 text-white shadow-rose-950/40",
                  resultType === 'DRAW' && "bg-gradient-to-r from-cyan-500 to-amber-500 hover:from-cyan-400 hover:to-amber-400 text-zinc-950 shadow-cyan-500/20"
                )}
              >
                <FileText size={16} />
                <span>{t('viewReport' as any) || 'Ver Informe'}</span>
              </button>
            )}
          </motion.div>

        </motion.div>
      </motion.div>
      )}
    </AnimatePresence>
  );
};
