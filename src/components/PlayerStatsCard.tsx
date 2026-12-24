import React, { useMemo } from 'react';
import { Player, POSITION_LABELS, Match, Team, normalizePlayerPosition } from '../types';
import { Trophy, Target, CreditCard, Clock, User, AlertTriangle, ShieldAlert, ShieldCheck, Shield } from 'lucide-react';
import { calculateMatchStats } from '../lib/matchUtils';
import { useTranslation } from '../translations';

interface PlayerStatsCardProps {
  player: Player;
  match?: Match | null;
  teams?: Team[];
  onClick?: () => void;
}

const PlayerStatsCardComponent: React.FC<PlayerStatsCardProps> = ({ player, match, teams = [], onClick }) => {
  const { t } = useTranslation();
  
  const additionalMinutes = useMemo(() => {
    if (!match) return 0;
    const matchStats = calculateMatchStats(match, [player], teams);
    return matchStats[player.id]?.timePlayed || 0;
  }, [match, player, teams]);

  let minutesPlayed = (player.stats?.minutesPlayed || 0) + additionalMinutes;

  const isGoalkeeper = player.position === 'GK';
  const matchesPlayed = player.stats?.matchesPlayed || 0;

  const playerTeam = useMemo(() => teams.find(t => t.id === player.teamId), [teams, player.teamId]);
  const teamBadgeText = useMemo(() => {
    if (!playerTeam) return '';
    const cat = playerTeam.category || '';
    const lettr = playerTeam.letter ? playerTeam.letter.trim().toUpperCase() : '';
    if (cat && lettr) return `${cat} ${lettr}`;
    if (cat) return cat;
    if (lettr) return `Equipo ${lettr}`;
    return '';
  }, [playerTeam]);
  const goalsPerMatch = matchesPlayed > 0 ? ((player.stats?.goals || 0) / matchesPlayed).toFixed(1) : '0.0';

  const goalsConceded = player.stats?.goalsConceded || 0;
  const cleanSheets = player.stats?.cleanSheets || 0;
  const concededPerMatch = matchesPlayed > 0 ? (goalsConceded / matchesPlayed).toFixed(1) : '0.0';

  const stats = isGoalkeeper ? [
    { label: t('goalsConceded'), value: goalsConceded, icon: ShieldAlert, color: 'text-rose-400' },
    { label: t('goalsConcededPerMatch'), value: concededPerMatch, icon: Shield, color: 'text-amber-400' },
    { label: t('cleanSheets'), value: cleanSheets, icon: ShieldCheck, color: 'text-emerald-400' },
    { label: t('matches'), value: matchesPlayed, icon: User, color: 'text-purple-400' },
    { 
      label: (player.stats?.goals || 0) > 0 ? t('goals') : ((player.stats?.assists || 0) > 0 ? t('assists') : t('foul')), 
      value: (player.stats?.goals || 0) > 0 ? player.stats!.goals : ((player.stats?.assists || 0) > 0 ? player.stats!.assists : (player.stats?.fouls || 0)), 
      icon: (player.stats?.goals || 0) > 0 ? Trophy : ((player.stats?.assists || 0) > 0 ? Target : AlertTriangle), 
      color: (player.stats?.goals || 0) > 0 ? 'text-yellow-400' : ((player.stats?.assists || 0) > 0 ? 'text-blue-400' : 'text-orange-400') 
    },
    { label: t('minutes'), value: Math.floor(minutesPlayed / 60), icon: Clock, color: 'text-zinc-400' },
  ] : [
    { label: t('goals'), value: player.stats?.goals || 0, icon: Trophy, color: 'text-yellow-500' },
    { label: t('assists'), value: player.stats?.assists || 0, icon: Target, color: 'text-blue-500' },
    { label: t('foul'), value: player.stats?.fouls || 0, icon: AlertTriangle, color: 'text-orange-500' },
    { label: t('matches'), value: matchesPlayed, icon: User, color: 'text-purple-500' },
    { label: t('goalsPerMatch'), value: goalsPerMatch, icon: Trophy, color: 'text-emerald-500' },
    { label: t('minutes'), value: Math.floor(minutesPlayed / 60), icon: Clock, color: 'text-zinc-400' },
  ];

  // Position distribution calculation
  const timePerPos = player.stats?.timePerPosition;
  const totalPosTime = timePerPos ? (timePerPos.GK + timePerPos.FIXO + timePerPos.ALA + timePerPos.PIVO) : 0;
  const effectiveTotalTime = totalPosTime > 0 ? totalPosTime : minutesPlayed;

  const posBreakdown = [
    { key: 'GK', label: t('gk') || 'Portero', short: 'POR', color: 'bg-amber-400', textColor: 'text-amber-400', time: timePerPos?.GK || (isGoalkeeper && !timePerPos ? minutesPlayed : 0) },
    { key: 'FIXO', label: t('fixo') || 'Cierre', short: 'CIE', color: 'bg-sky-400', textColor: 'text-sky-400', time: timePerPos?.FIXO || (player.position === 'FIXO' && !timePerPos ? minutesPlayed : 0) },
    { key: 'ALA', label: t('ala') || 'Ala', short: 'ALA', color: 'bg-emerald-400', textColor: 'text-emerald-400', time: timePerPos?.ALA || (player.position === 'ALA' && !timePerPos ? minutesPlayed : 0) },
    { key: 'PIVO', label: t('pivo') || 'Pívot', short: 'PIV', color: 'bg-rose-400', textColor: 'text-rose-400', time: timePerPos?.PIVO || (player.position === 'PIVO' && !timePerPos ? minutesPlayed : 0) },
  ].map(p => {
    const pct = effectiveTotalTime > 0 ? Math.round((p.time / effectiveTotalTime) * 100) : 0;
    return { ...p, pct, mins: Math.floor(p.time / 60) };
  });

  const hasPositionalData = effectiveTotalTime > 0;

  return (
    <div 
      onClick={onClick}
      className={`bg-zinc-900/50 hover:bg-zinc-800 border ${isGoalkeeper ? 'border-amber-500/20 hover:border-amber-500/40' : 'border-zinc-800 hover:border-zinc-700'} rounded-2xl p-4 transition-all duration-300 group ${onClick ? 'cursor-pointer active:scale-[0.99]' : ''}`}
    >
      <div className="flex gap-4">
        <div className="flex flex-col items-center gap-2 shrink-0">
          <div className="relative w-16 h-16 sm:w-18 sm:h-18 p-[1px]">
            <div className={`w-full h-full rounded-full overflow-hidden border ${isGoalkeeper ? 'border-amber-500/30' : 'border-white/10'} bg-zinc-800 flex items-center justify-center relative shadow-inner`}>
              {player.photoUrl ? (
                <img 
                  src={player.photoUrl} 
                  alt={player.name}
                  className="w-full h-full object-cover"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <div className="flex flex-col items-center justify-center text-zinc-400 select-none">
                  <span className="text-xl sm:text-2xl font-black">
                    {player.name ? player.name.charAt(0).toUpperCase() : '?'}
                  </span>
                </div>
              )}
            </div>

            {/* Player Number badge: Double size, thick border, bottom-left inside avatar */}
            <div 
              className={`absolute -bottom-0.5 -left-0.5 ${isGoalkeeper ? 'bg-amber-400 text-black ring-amber-400/40' : 'bg-emerald-400 text-black ring-emerald-400/40'} font-black font-mono text-xs w-7 h-7 rounded-full flex items-center justify-center shadow-2xl border-2 border-zinc-950 ring-2 z-10 select-none`}
              title={`Dorsal: #${player.number}`}
            >
              {player.number}
            </div>

            {/* Position badge: bottom-right inside avatar */}
            {(() => {
              const normPos = normalizePlayerPosition(player.position);
              return (
                <div 
                  className={`absolute -bottom-0.5 -right-0.5 ${isGoalkeeper ? 'bg-amber-950/90 text-amber-300 border-amber-500/30' : 'bg-zinc-900/90 text-zinc-200 border-white/15'} font-black text-[8px] px-1.5 py-0.5 rounded-md border shadow-lg z-10 uppercase tracking-tight whitespace-nowrap backdrop-blur-sm select-none`}
                  title={`${POSITION_LABELS[normPos]}${player.side ? ` (${player.side})` : ''}`}
                >
                  {POSITION_LABELS[normPos]}
                  {normPos === 'ALA' && player.side ? ` ${player.side[0]}` : ''}
                </div>
              );
            })()}

            {/* Captain badge: inside avatar top-left */}
            {player.isCaptain && (
              <div 
                className="absolute top-0.5 left-0.5 bg-amber-500 text-black font-black text-[9px] w-5 h-5 rounded-full flex items-center justify-center shadow-lg border border-black/40 z-10"
                title="Capitán"
              >
                C
              </div>
            )}

            {/* Fuerza badge: bottom of circle above name */}
            <div 
              className="absolute -bottom-1 left-1/2 -translate-x-1/2 bg-zinc-950/95 text-amber-300 font-black text-[8px] px-1.5 py-0.5 rounded-full border border-amber-500/40 shadow-lg z-20 select-none flex items-center gap-0.5 leading-none backdrop-blur-xs whitespace-nowrap pointer-events-none"
              title={`Fuerza: ${player.strength ?? 5} / 10`}
            >
              <span>⚡</span>
              <span>{player.strength ?? 5}</span>
            </div>
          </div>

          <div className="text-center min-w-0 max-w-[85px] mt-2">
            <h3 className={`font-bold text-xs text-white ${isGoalkeeper ? 'md:group-hover:text-amber-400' : 'md:group-hover:text-emerald-400'} transition-colors truncate leading-tight`}>{player.name}</h3>
            <p className="text-[9px] text-zinc-500 uppercase tracking-widest font-semibold truncate mt-0.5 flex items-center justify-center gap-1">
              {isGoalkeeper && <Shield className="w-2.5 h-2.5 text-amber-500 shrink-0" />}
              {POSITION_LABELS[normalizePlayerPosition(player.position)]}
            </p>
            {teamBadgeText && (
              <span className="inline-block max-w-[85px] truncate text-[8px] font-black uppercase tracking-tight px-1 py-0.5 mt-0.5 rounded bg-white/5 text-zinc-400 border border-white/10" title={playerTeam?.name}>
                {teamBadgeText}
              </span>
            )}
          </div>
        </div>

        <div className="flex-1 flex flex-col justify-between gap-2.5">
          <div className="grid grid-cols-3 gap-2">
            {stats.map((stat) => (
              <div key={stat.label} className="bg-zinc-950/50 rounded-xl p-2 flex flex-col items-center justify-center border border-zinc-800/50 md:group-hover:border-zinc-700/50 transition-colors" title={stat.label}>
                <stat.icon className={`w-4 h-4 mb-1 ${stat.color} opacity-80 md:group-hover:opacity-100 transition-opacity`} />
                <span className="text-xs font-bold text-white leading-none mb-0.5">{stat.value}</span>
                <span className="text-[8px] text-zinc-500 uppercase font-black truncate w-full text-center tracking-wider">{stat.label}</span>
              </div>
            ))}
          </div>

          {/* Positional Distribution Bar & Metrics */}
          {hasPositionalData && (
            <div className="bg-zinc-950/40 rounded-xl p-2 border border-zinc-800/40">
              <div className="flex items-center justify-between text-[9px] font-black uppercase text-zinc-400 tracking-wider mb-1.5">
                <span>Posición táctica jugada</span>
                <span className="text-[8px] text-zinc-500 font-semibold">{Math.floor(effectiveTotalTime / 60)} min total</span>
              </div>

              {/* Stacked Progress Bar */}
              <div className="h-2 w-full bg-zinc-800 rounded-full overflow-hidden flex shadow-inner mb-2">
                {posBreakdown.filter(p => p.pct > 0).map(p => (
                  <div 
                    key={p.key} 
                    className={`${p.color} h-full transition-all`} 
                    style={{ width: `${p.pct}%` }} 
                    title={`${p.label}: ${p.pct}% (${p.mins} min)`}
                  />
                ))}
              </div>

              {/* Positional Percentages Grid */}
              <div className="grid grid-cols-4 gap-1 text-center">
                {posBreakdown.map(p => (
                  <div key={p.key} className="bg-zinc-900/60 rounded-md py-0.5 px-1 border border-white/5 flex flex-col items-center">
                    <span className="text-[8px] text-zinc-400 font-bold">{p.short}</span>
                    <span className={`text-[10px] font-black ${p.pct > 0 ? p.textColor : 'text-zinc-600'}`}>
                      {p.pct}%
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export const PlayerStatsCard = React.memo(PlayerStatsCardComponent);
