import React, { useState, useEffect } from 'react';
import { Target, Check, X, Undo2, Flag, Trophy, Shield, ArrowLeft, UserPlus, Sparkles, Users, User } from 'lucide-react';
import { Match, Team, Player, PenaltyKick, PenaltyShootoutState } from '../types';
import { cn } from '../lib/utils';
import { getMatchUncalledPlayerIds, getMatchPlayerNumber } from '../lib/matchUtils';

interface PenaltyShootoutViewProps {
  match: Match;
  teamA?: Team;
  teamB?: Team;
  players: Player[];
  onUpdateMatch: (updatedMatch: Match) => void;
  onFinishMatch: () => void;
  onBackToMatch: () => void;
  t: (key: any) => string;
}

export const PenaltyShootoutView: React.FC<PenaltyShootoutViewProps> = ({
  match,
  teamA,
  teamB,
  players,
  onUpdateMatch,
  onFinishMatch,
  onBackToMatch,
  t
}) => {
  // Initialize penalty state if not existing
  const shootout = match.penaltyShootout || {
    active: true,
    scoreA: 0,
    scoreB: 0,
    kicksA: [],
    kicksB: [],
    currentTurnTeamId: match.teamAId,
    isFinished: false
  };

  const [selectedPlayerId, setSelectedPlayerId] = useState<string>('');

  const kicksA = shootout.kicksA || [];
  const kicksB = shootout.kicksB || [];

  // Determine total number of kick circles to display (at least 5, or more if sudden death)
  const maxKicksTaken = Math.max(kicksA.length, kicksB.length);
  const totalCircles = Math.max(5, maxKicksTaken + (kicksA.length !== kicksB.length ? 0 : 1));

  const removedIds = getMatchUncalledPlayerIds(match, players, [teamA, teamB].filter((x): x is Team => Boolean(x)));
  const redCardedIds = new Set(
    (match.events || []).filter(e => e.type === 'RED_CARD' && e.playerId).map(e => e.playerId!)
  );

  const filterEligibleForTeam = (tId: string) =>
    players
      .filter(p => {
        if (!p || !tId || p.status === 'dropped') return false;
        if (removedIds.has(p.id) || redCardedIds.has(p.id)) return false;
        const isLoanedToOther = Boolean(
          (p.status === 'loan_season' || p.status === 'loan_temporary') &&
          p.destinationTeamId &&
          p.destinationTeamId !== tId
        );
        if (isLoanedToOther) return false;
        return p.teamId === tId || p.destinationTeamId === tId;
      })
      .sort((a, b) => (getMatchPlayerNumber(a.id, match, players) ?? a.number ?? 999) - (getMatchPlayerNumber(b.id, match, players) ?? b.number ?? 999));

  const teamAPlayers = filterEligibleForTeam(match.teamAId);
  const teamBPlayers = filterEligibleForTeam(match.teamBId);

  // Check current turn team
  const isTeamATurn = shootout.currentTurnTeamId === match.teamAId;
  const currentTurnTeam = isTeamATurn ? teamA : teamB;
  const currentTurnPlayers = isTeamATurn ? teamAPlayers : teamBPlayers;

  // Calculate winner if shootout has finished
  const checkWinner = (kA: PenaltyKick[], kB: PenaltyKick[]) => {
    const goalsA = kA.filter(k => k.isGoal).length;
    const goalsB = kB.filter(k => k.isGoal).length;

    // First 5 kicks logic
    const remainingA = Math.max(0, 5 - kA.length);
    const remainingB = Math.max(0, 5 - kB.length);

    if (kA.length <= 5 && kB.length <= 5) {
      if (goalsA > goalsB + remainingB) return match.teamAId;
      if (goalsB > goalsA + remainingA) return match.teamBId;
    }

    // Sudden death (after 5 equal kicks)
    if (kA.length >= 5 && kB.length >= 5 && kA.length === kB.length) {
      if (goalsA > goalsB) return match.teamAId;
      if (goalsB > goalsA) return match.teamBId;
    }

    return null;
  };

  const winnerTeamId = checkWinner(kicksA, kicksB);

  const handleRecordKick = (isGoal: boolean) => {
    if (shootout.isFinished) return;

    const newKickNumber = isTeamATurn ? kicksA.length + 1 : kicksB.length + 1;
    const newKick: PenaltyKick = {
      id: Math.random().toString(36).substring(2, 9),
      teamId: shootout.currentTurnTeamId,
      playerId: selectedPlayerId || undefined,
      isGoal,
      kickNumber: newKickNumber,
      timestamp: Date.now()
    };

    const newKicksA = isTeamATurn ? [...kicksA, newKick] : [...kicksA];
    const newKicksB = !isTeamATurn ? [...kicksB, newKick] : [...kicksB];

    const newScoreA = newKicksA.filter(k => k.isGoal).length;
    const newScoreB = newKicksB.filter(k => k.isGoal).length;

    // Check winner
    const winner = checkWinner(newKicksA, newKicksB);
    const isFinishedNow = !!winner;

    // Toggle turn
    const nextTurnTeamId = isTeamATurn ? match.teamBId : match.teamAId;

    const updatedShootout: PenaltyShootoutState = {
      active: true,
      scoreA: newScoreA,
      scoreB: newScoreB,
      kicksA: newKicksA,
      kicksB: newKicksB,
      currentTurnTeamId: nextTurnTeamId,
      isFinished: isFinishedNow,
      winnerTeamId: winner || undefined
    };

    const updatedMatch: Match = {
      ...match,
      penaltyShootout: updatedShootout,
      events: [
        {
          id: Math.random().toString(36).substring(2, 9),
          matchId: match.id,
          type: 'PENALTY_SHOOTOUT_KICK',
          teamId: shootout.currentTurnTeamId,
          playerId: selectedPlayerId || undefined,
          foulType: isGoal ? 'GOAL' : 'MISS',
          period: 99, // Separate period (shootout outside regular/overtime periods)
          timestamp: match.duration,
          realTimestamp: Date.now()
        },
        ...(match.events || [])
      ]
    };

    setSelectedPlayerId('');
    onUpdateMatch(updatedMatch);
  };

  const handleUndoLastKick = () => {
    if (kicksA.length === 0 && kicksB.length === 0) return;

    let newKicksA = [...kicksA];
    let newKicksB = [...kicksB];
    let previousTurnTeamId = match.teamAId;

    if (!isTeamATurn && kicksA.length > kicksB.length) {
      // Undo Team A last kick
      newKicksA.pop();
      previousTurnTeamId = match.teamAId;
    } else if (isTeamATurn && kicksB.length > 0) {
      // Undo Team B last kick
      newKicksB.pop();
      previousTurnTeamId = match.teamBId;
    } else if (!isTeamATurn && kicksB.length > 0) {
      newKicksB.pop();
      previousTurnTeamId = match.teamBId;
    } else if (isTeamATurn && kicksA.length > 0) {
      newKicksA.pop();
      previousTurnTeamId = match.teamAId;
    }

    const newScoreA = newKicksA.filter(k => k.isGoal).length;
    const newScoreB = newKicksB.filter(k => k.isGoal).length;
    const winner = checkWinner(newKicksA, newKicksB);

    const updatedShootout: PenaltyShootoutState = {
      active: true,
      scoreA: newScoreA,
      scoreB: newScoreB,
      kicksA: newKicksA,
      kicksB: newKicksB,
      currentTurnTeamId: previousTurnTeamId,
      isFinished: !!winner,
      winnerTeamId: winner || undefined
    };

    onUpdateMatch({
      ...match,
      penaltyShootout: updatedShootout
    });
  };

  return (
    <div className="fixed inset-0 z-[950] bg-zinc-950 overflow-y-auto p-3 sm:p-6 flex flex-col items-center justify-start min-h-screen text-white font-sans">
      <div className="w-full max-w-5xl space-y-4 pb-16 my-auto">
      
      {/* Top Controls */}
      <div className="flex items-center justify-between">
        <button
          onClick={onBackToMatch}
          className="px-3 py-1.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs font-bold flex items-center gap-2 border border-white/10 transition-all"
        >
          <ArrowLeft size={16} />
          {t('backToMatch' as any) || 'Volver al Partido'}
        </button>

        <span className="px-3 py-1 rounded-full bg-cyan-500/10 border border-cyan-500/30 text-cyan-400 text-xs font-black uppercase tracking-widest flex items-center gap-1.5">
          <Target size={14} />
          {t('penaltyShootout' as any) || 'Tanda de Penaltis'}
        </span>

        <button
          onClick={onFinishMatch}
          className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black text-xs font-black uppercase tracking-wider flex items-center gap-2 shadow-lg shadow-emerald-950/50 transition-all"
        >
          <Flag size={16} />
          {t('finishMatch' as any) || 'Finalizar Partido'}
        </button>
      </div>

      {/* Main Scoreboard */}
      <div className="bg-zinc-900/90 border border-white/10 rounded-2xl p-3 sm:p-5 shadow-2xl space-y-4 relative overflow-hidden">
        
        {/* Background glow effect */}
        <div className="absolute -top-24 left-1/2 -translate-x-1/2 w-96 h-96 bg-cyan-500/5 rounded-full blur-3xl pointer-events-none" />

        {/* Teams & Penalty Scores Header - COMPACT SIDE BY SIDE */}
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 sm:gap-4 relative z-10 py-1">
          
          {/* Team A: Shield and Score Side-by-Side */}
          <div className="flex items-center gap-2 sm:gap-3 justify-start min-w-0">
            <div className="w-14 h-14 sm:w-16 sm:h-16 flex items-center justify-center shrink-0 relative">
              {teamA?.logoUrl ? (
                <img src={teamA.logoUrl} className="w-full h-full object-contain drop-shadow-md" referrerPolicy="no-referrer" alt={teamA.name} />
              ) : (
                <Shield size={32} className="text-zinc-500" />
              )}
            </div>
            <div className="flex flex-col items-start truncate leading-tight">
              <span className="text-[10px] sm:text-xs font-black text-zinc-400 uppercase tracking-wider truncate max-w-[70px] sm:max-w-[120px]">
                {teamA?.name || 'Local'}
              </span>
              <span className="text-3xl sm:text-4xl font-black text-cyan-400 font-mono">
                {shootout.scoreA}
              </span>
            </div>
          </div>

          {/* VS / Regular Match Result - Compact */}
          <div className="flex flex-col items-center justify-center shrink-0 px-2">
            <span className="text-[8px] sm:text-[9px] font-black uppercase tracking-widest text-zinc-500">
              {t('regularTime' as any) || 'PARTIDO'}
            </span>
            <div className="px-2 py-0.5 rounded bg-zinc-800/80 border border-white/5 text-zinc-300 text-[10px] sm:text-xs font-bold font-mono">
              {match.scoreA} - {match.scoreB}
            </div>
            <span className="text-[8px] sm:text-[9px] font-black text-cyan-500 uppercase tracking-wider mt-1">
              PENALTIS
            </span>
          </div>

          {/* Team B: Score and Shield Side-by-Side */}
          <div className="flex items-center gap-2 sm:gap-3 justify-end min-w-0">
            <div className="flex flex-col items-end truncate leading-tight">
              <span className="text-[10px] sm:text-xs font-black text-zinc-400 uppercase tracking-wider truncate max-w-[70px] sm:max-w-[120px]">
                {teamB?.name || 'Visitante'}
              </span>
              <span className="text-3xl sm:text-4xl font-black text-cyan-400 font-mono">
                {shootout.scoreB}
              </span>
            </div>
            <div className="w-14 h-14 sm:w-16 sm:h-16 flex items-center justify-center shrink-0 relative">
              {teamB?.logoUrl ? (
                <img src={teamB.logoUrl} className="w-full h-full object-contain drop-shadow-md" referrerPolicy="no-referrer" alt={teamB.name} />
              ) : (
                <Shield size={32} className="text-zinc-500" />
              )}
            </div>
          </div>

        </div>

        {/* Circles System (Fouls/Shot indicator circles) */}
        <div className="pt-4 border-t border-white/10 space-y-4">
          
          {/* Team A Circles */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-bold text-zinc-400 px-1">
              <span>{teamA?.name || 'Local'}</span>
              <span>{kicksA.filter(k => k.isGoal).length} / {kicksA.length}</span>
            </div>
            <div className="flex items-center justify-center gap-2 sm:gap-3 flex-wrap bg-zinc-950/60 p-3 rounded-xl border border-white/5">
              {Array.from({ length: totalCircles }).map((_, idx) => {
                const kick = kicksA[idx];
                const kicker = kick?.playerId ? players.find(p => p.id === kick.playerId) : null;
                return (
                  <div key={idx} className="flex flex-col items-center gap-1 shrink-0 w-12 sm:w-16">
                    <div
                      className={cn(
                        "w-8 h-8 sm:w-10 sm:h-10 rounded-full flex items-center justify-center font-bold text-xs sm:text-sm transition-all border-2 shadow-md",
                        kick?.isGoal
                          ? "bg-emerald-500 border-emerald-400 text-black shadow-emerald-950/50 scale-105"
                          : kick && !kick.isGoal
                          ? "bg-rose-500/90 border-rose-400 text-white shadow-rose-950/50 scale-105"
                          : "bg-zinc-800/80 border-zinc-700 text-zinc-600"
                      )}
                    >
                      {kick?.isGoal ? (
                        <Check size={18} strokeWidth={3} />
                      ) : kick && !kick.isGoal ? (
                        <X size={18} strokeWidth={3} />
                      ) : (
                        <span className="text-[10px] opacity-40">{idx + 1}</span>
                      )}
                    </div>
                    {/* Player name */}
                    {kick ? (
                      <div className="text-[9px] sm:text-[10px] text-zinc-400 font-bold truncate max-w-[48px] sm:max-w-[60px] text-center" title={kicker?.name || `Tirador ${idx + 1}`}>
                        {kicker ? kicker.name.split(' ')[0] : `#${kick.kickNumber}`}
                      </div>
                    ) : (
                      <div className="text-[9px] text-zinc-600 font-medium text-center opacity-45">-</div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Team B Circles */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-bold text-zinc-400 px-1">
              <span>{teamB?.name || 'Visitante'}</span>
              <span>{kicksB.filter(k => k.isGoal).length} / {kicksB.length}</span>
            </div>
            <div className="flex items-center justify-center gap-2 sm:gap-3 flex-wrap bg-zinc-950/60 p-3 rounded-xl border border-white/5">
              {Array.from({ length: totalCircles }).map((_, idx) => {
                const kick = kicksB[idx];
                const kicker = kick?.playerId ? players.find(p => p.id === kick.playerId) : null;
                return (
                  <div key={idx} className="flex flex-col items-center gap-1 shrink-0 w-12 sm:w-16">
                    <div
                      className={cn(
                        "w-8 h-8 sm:w-10 sm:h-10 rounded-full flex items-center justify-center font-bold text-xs sm:text-sm transition-all border-2 shadow-md",
                        kick?.isGoal
                          ? "bg-emerald-500 border-emerald-400 text-black shadow-emerald-950/50 scale-105"
                          : kick && !kick.isGoal
                          ? "bg-rose-500/90 border-rose-400 text-white shadow-rose-950/50 scale-105"
                          : "bg-zinc-800/80 border-zinc-700 text-zinc-600"
                      )}
                    >
                      {kick?.isGoal ? (
                        <Check size={18} strokeWidth={3} />
                      ) : kick && !kick.isGoal ? (
                        <X size={18} strokeWidth={3} />
                      ) : (
                        <span className="text-[10px] opacity-40">{idx + 1}</span>
                      )}
                    </div>
                    {/* Player name */}
                    {kick ? (
                      <div className="text-[9px] sm:text-[10px] text-zinc-400 font-bold truncate max-w-[48px] sm:max-w-[60px] text-center" title={kicker?.name || `Tirador ${idx + 1}`}>
                        {kicker ? kicker.name.split(' ')[0] : `#${kick.kickNumber}`}
                      </div>
                    ) : (
                      <div className="text-[9px] text-zinc-600 font-medium text-center opacity-45">-</div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

        </div>

      </div>

      {/* Winner Banner or Kicker Action Panel */}
      {winnerTeamId ? (
        <div className="bg-emerald-500/20 border-2 border-emerald-500/60 rounded-2xl p-6 text-center space-y-3 animate-in fade-in zoom-in-95">
          <div className="inline-flex p-3 rounded-full bg-emerald-500 text-black shadow-lg shadow-emerald-950/50">
            <Trophy size={28} />
          </div>
          <h3 className="text-xl sm:text-2xl font-black text-emerald-400 uppercase tracking-wide">
            {t('shootoutWinner' as any) || '¡Ganador de Penaltis!'}: {winnerTeamId === match.teamAId ? teamA?.name : teamB?.name}
          </h3>
          <p className="text-xs text-zinc-300">
            {t('finalPenaltyResult' as any) || 'Resultado final en penaltis:'} <strong className="text-white">{shootout.scoreA} - {shootout.scoreB}</strong>
          </p>
          <div className="pt-2">
            <button
              onClick={onFinishMatch}
              className="px-6 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black font-black uppercase tracking-wider text-xs shadow-xl transition-all"
            >
              {t('finishMatch' as any) || 'Finalizar Partido'}
            </button>
          </div>
        </div>
      ) : (
        <div className="bg-zinc-900 border border-white/10 rounded-2xl p-4 sm:p-5 space-y-4">
          
          {/* Goal / Miss Big Action Buttons - MOVED TO THE UPPER ZONE */}
          <div className="grid grid-cols-2 gap-3 sm:gap-4">
            
            {/* Goal Button */}
            <button
              onClick={() => handleRecordKick(true)}
              className="p-4 sm:p-5 rounded-2xl bg-emerald-500/20 hover:bg-emerald-500/30 border-2 border-emerald-500/60 hover:border-emerald-500 text-emerald-400 hover:text-emerald-300 flex flex-col items-center justify-center gap-2 group transition-all shadow-lg active:scale-95"
            >
              <div className="p-3 rounded-full bg-emerald-500 text-black group-hover:scale-110 transition-transform">
                <Check size={28} strokeWidth={3} />
              </div>
              <span className="text-sm sm:text-base font-black uppercase tracking-wider">
                ¡{t('goal' as any) || 'GOL'}!
              </span>
            </button>

            {/* Miss Button */}
            <button
              onClick={() => handleRecordKick(false)}
              className="p-4 sm:p-5 rounded-2xl bg-rose-500/20 hover:bg-rose-500/30 border-2 border-rose-500/60 hover:border-rose-500 text-rose-400 hover:text-rose-300 flex flex-col items-center justify-center gap-2 group transition-all shadow-lg active:scale-95"
            >
              <div className="p-3 rounded-full bg-rose-500 text-white group-hover:scale-110 transition-transform">
                <X size={28} strokeWidth={3} />
              </div>
              <span className="text-sm sm:text-base font-black uppercase tracking-wider">
                {t('missOrSave' as any) || 'FALLO / PARADA'}
              </span>
            </button>

          </div>

          {/* Turn Banner */}
          <div className="flex items-center justify-between gap-3 bg-zinc-950 p-3 rounded-xl border border-white/5">
            <div className="flex items-center gap-3">
              <div className="px-3 py-1.5 rounded-lg bg-cyan-500/20 text-cyan-400 font-bold text-xs uppercase tracking-wider">
                {t('turn' as any) || 'Turno'} #{isTeamATurn ? kicksA.length + 1 : kicksB.length + 1}
              </div>
              <span className="text-xs sm:text-sm font-bold text-white">
                {t('kickerLabel' as any) || 'Lanza'}: <strong className="text-cyan-400">{currentTurnTeam?.name}</strong>
              </span>
            </div>

            {selectedPlayerId && (
              <div className="flex items-center gap-2">
                <span className="text-xs font-black text-cyan-300">
                  {currentTurnPlayers.find(p => p.id === selectedPlayerId)?.name}
                </span>
                <button
                  onClick={() => setSelectedPlayerId('')}
                  className="p-1 rounded-md bg-zinc-800 hover:bg-zinc-700 text-zinc-400 hover:text-white transition-colors"
                  title={t('noPlayerSelected' as any) || 'Sin asignación'}
                >
                  <X size={14} />
                </button>
              </div>
            )}
          </div>

          {/* Bench Kicker Selection Grid */}
          {currentTurnPlayers.length > 0 && (
            <div className="bg-zinc-950/80 p-3 sm:p-4 rounded-xl border border-white/10 space-y-2.5">
              <div className="flex items-center justify-between px-1">
                <div className="flex items-center gap-2">
                  <Users size={16} className="text-cyan-400" />
                  <span className="text-xs font-bold uppercase tracking-wider text-zinc-300">
                    {t('selectKickerTitle' as any) || 'Banquillo / Seleccionar Tirador'}
                  </span>
                </div>
                <span className="text-[10px] text-zinc-500 font-medium">
                  {currentTurnPlayers.length} {t('players' as any) || 'jugadores'}
                </span>
              </div>

              <div className="grid grid-cols-4 sm:grid-cols-5 md:grid-cols-6 lg:grid-cols-8 gap-2">
                {currentTurnPlayers.map((player) => {
                  const isSelected = selectedPlayerId === player.id;
                  const teamKicks = isTeamATurn ? kicksA : kicksB;
                  const hasKicked = teamKicks.some(k => k.playerId === player.id);

                  return (
                    <button
                      key={player.id}
                      type="button"
                      onClick={() => setSelectedPlayerId(isSelected ? '' : player.id)}
                      className={cn(
                        "relative p-2 rounded-xl border flex flex-col items-center justify-center gap-1.5 transition-all text-center group cursor-pointer",
                        isSelected
                          ? "bg-cyan-950/80 border-cyan-400 ring-2 ring-cyan-400/50 text-white scale-[1.03] shadow-lg shadow-cyan-950/50"
                          : "bg-zinc-900/90 hover:bg-zinc-800 border-white/10 text-zinc-300 hover:border-zinc-600"
                      )}
                    >
                      {/* Avatar container */}
                      <div className="relative w-11 h-11 sm:w-12 sm:h-12 rounded-full overflow-hidden border-2 border-white/20 shadow-md group-hover:scale-105 transition-transform bg-zinc-800 flex items-center justify-center shrink-0">
                        {player.photoUrl ? (
                          <img
                            src={player.photoUrl}
                            alt={player.name}
                            className="w-full h-full object-cover"
                            referrerPolicy="no-referrer"
                          />
                        ) : (
                          <div className="flex flex-col items-center justify-center leading-none">
                            <span className="text-sm font-black text-white">{player.number}</span>
                          </div>
                        )}

                        {/* Number overlay */}
                        <div className="absolute bottom-0 inset-x-0 bg-black/80 text-[9px] font-black text-cyan-300 text-center py-0.2">
                          #{player.number}
                        </div>
                      </div>

                      {/* Name & Position */}
                      <div className="w-full truncate px-0.5">
                        <div className="text-[11px] font-bold truncate leading-tight">
                          {player.name}
                        </div>
                        <div className="text-[9px] font-semibold text-zinc-400 uppercase">
                          {player.position}
                        </div>
                      </div>

                      {/* Selection Badge */}
                      {isSelected && (
                        <div className="absolute top-1 right-1 bg-cyan-400 text-black rounded-full p-0.5 shadow-sm">
                          <Check size={10} strokeWidth={3} />
                        </div>
                      )}

                      {/* Already kicked badge */}
                      {hasKicked && !isSelected && (
                        <div className="absolute top-1 right-1 bg-zinc-800 border border-white/10 text-zinc-400 rounded-full w-4 h-4 flex items-center justify-center text-[9px] font-bold" title={t('alreadyKicked' as any) || 'Ya tiró'}>
                          ✓
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Undo button */}
          {(kicksA.length > 0 || kicksB.length > 0) && (
            <div className="flex justify-end pt-1">
              <button
                onClick={handleUndoLastKick}
                className="px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-400 hover:text-white text-xs font-bold flex items-center gap-1.5 transition-colors"
              >
                <Undo2 size={14} />
                {t('undoLastPenalty' as any) || 'Deshacer último tiro'}
              </button>
            </div>
          )}

        </div>
      )}

      </div>
    </div>
  );
};
