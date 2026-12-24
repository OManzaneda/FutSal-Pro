import React from 'react';
import { Player, PLAYER_STATUS_LABELS } from '../types';
import { cn } from '../lib/utils';
import { getAvatarText } from '../lib/playerNameUtils';
import { Users, ArrowRightLeft, Clock, Ban, Stethoscope, UserX, Shield } from 'lucide-react';

interface PlayerAvatarProps {
  player?: Player;
  className?: string;
  viewingTeamId?: string; // Team context to determine loan icons
  hideOfficialBadge?: boolean;
  matchPlayerNumber?: number;
}

const renderStatusIcon = (status: any, className = "w-3 h-3") => {
  const config = PLAYER_STATUS_LABELS[status as any];
  if (!config) return null;
  switch (config.iconName) {
    case 'Users': return <Users className={className} />;
    case 'ArrowRightLeft': return <ArrowRightLeft className={className} />;
    case 'Clock': return <Clock className={className} />;
    case 'Ban': return <Ban className={className} />;
    case 'Stethoscope': return <Stethoscope className={className} />;
    case 'UserX': return <UserX className={className} />;
    default: return null;
  }
};

export const PlayerAvatar: React.FC<PlayerAvatarProps> = ({ player, className, viewingTeamId, hideOfficialBadge = false, matchPlayerNumber }) => {
  if (!player) return null;
  
  const statusConfig = player.status ? PLAYER_STATUS_LABELS[player.status] : null;

  // Determine if the player is currently loaned out from the context team
  const isLoanedOutFromHere = viewingTeamId && player.originalTeamId === viewingTeamId && player.teamId !== viewingTeamId;
  
  // Determine if the player is a loan arrival in the context team
  const isLoanArrivalHere = viewingTeamId && player.teamId === viewingTeamId && player.originalTeamId && player.originalTeamId !== viewingTeamId;

  // Determine if player has their official base card (ficha oficial) in the context team
  const isOfficialBaseInViewingTeam = !hideOfficialBadge && (
    viewingTeamId 
      ? (player.originalTeamId ? player.originalTeamId === viewingTeamId : player.teamId === viewingTeamId)
      : (player.originalTeamId ? player.originalTeamId === player.teamId : true)
  );

  const effectiveNumber = matchPlayerNumber !== undefined ? matchPlayerNumber : player.number;

  return (
    <div className={cn("flex items-center justify-center bg-zinc-800 overflow-hidden relative", className)}>
      {player.photoUrl ? (
        <img 
          src={player.photoUrl} 
          alt={player.name}
          className="w-full h-full object-cover"
          referrerPolicy="no-referrer"
        />
      ) : (
        <div className="flex flex-col items-center justify-center leading-none">
          <span className="text-lg font-black text-white mb-0.5">
            {effectiveNumber}
          </span>
          <span className="text-[8px] font-bold text-zinc-500 uppercase truncate max-w-[50px]">
            {player.name ? getAvatarText(player, 'firstName') : '?'}
          </span>
        </div>
      )}

      {/* Badge Ficha Oficial (Equipo Base) por encima del dorsal / esquina inferior izquierda */}
      {isOfficialBaseInViewingTeam && (
        <div 
          className="absolute bottom-0 left-0 bg-amber-400 text-zinc-950 p-0.5 rounded-tr-lg border-t border-r border-black/40 shadow-md flex items-center justify-center z-20"
          title="Ficha Oficial en este equipo (Equipo Base)"
        >
          <Shield className="w-2.5 h-2.5 fill-zinc-950 text-zinc-950" />
        </div>
      )}

      {player.isCaptain && (
        <div className="absolute bottom-0 right-0 bg-yellow-500 text-black text-[8px] font-black w-4 h-4 flex items-center justify-center rounded-tl-lg border-t border-l border-black/20">
          C
        </div>
      )}
      
      {/* Status Icons Overlay */}
      {(statusConfig || isLoanedOutFromHere || isLoanArrivalHere) && (
        <div className={cn(
            "absolute top-0 right-0 p-0.5 flex flex-col items-end gap-0.5 rounded-bl-lg z-30",
            (statusConfig?.group === 'active' && !isLoanedOutFromHere) ? 'bg-blue-600/90' : 'bg-zinc-800/95 border-l border-b border-white/10'
        )}>
          {/* Loan Icon - Show if loaned out from here, or if explicitly requested as badge for arrivals (optional) */}
          {(isLoanedOutFromHere || (player.status?.startsWith('loan') && !isLoanArrivalHere)) && (
            <div className="bg-cyan-500 rounded-full p-0.5 shadow-sm">
              <ArrowRightLeft className="w-2.5 h-2.5 text-black" strokeWidth={3} />
            </div>
          )}
          
          {/* Inactive Icon - Show if loaned out from here or if other inactive status */}
          {(isLoanedOutFromHere || (statusConfig?.group === 'inactive' && !isLoanArrivalHere)) && (
            <div className="bg-zinc-950 rounded-full p-0.5 border border-white/20">
              <Ban className="w-2.5 h-2.5 text-rose-400" strokeWidth={3} />
            </div>
          )}

          {/* Specific Status Icon (if different from Ban/Loan/Active Squad) */}
          {player.status && player.status !== 'uncalled' && player.status !== 'squad' && !isLoanArrivalHere && !isLoanedOutFromHere && (
             renderStatusIcon(player.status, "w-2.5 h-2.5 text-white")
          )}
        </div>
      )}
    </div>
  );
};
