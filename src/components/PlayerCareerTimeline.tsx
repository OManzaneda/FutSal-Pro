import React from 'react';
import {
  ArrowRightLeft,
  AlertTriangle,
  Award,
  Calendar,
  FileCheck2,
  History,
  Shield,
  Sparkles,
  Trophy,
  UserCheck,
  UserMinus,
  Users,
  XCircle,
} from 'lucide-react';
import { PlayerCareerProfile, PlayerSeasonStint, PlayerStintSource } from '../lib/playerHistory';
import { cn } from '../lib/utils';

interface PlayerCareerTimelineProps {
  profile: PlayerCareerProfile;
  onDismissRivalLink?: (dismissKey: string) => void;
  compact?: boolean;
  debugMode?: boolean;
}

const SOURCE_LABELS: Record<PlayerStintSource, string> = {
  roster: 'Plantilla',
  loan: 'Cesión',
  fcf_acta: 'Acta FCF',
  fcf_scorers: 'Goleadores FCF',
  staff_roster: 'Equipo Técnico',
};

export const PlayerCareerTimeline: React.FC<PlayerCareerTimelineProps> = ({
  profile,
  onDismissRivalLink,
  compact = false,
  debugMode = false,
}) => {
  if (!profile || profile.stints.length === 0) {
    return null;
  }

  const getRoleBadgeClasses = (stint: PlayerSeasonStint) => {
    if (stint.role === 'rival' || stint.role === 'other_club' || stint.role === 'staff_rival' || stint.role === 'staff_other') {
      return 'bg-rose-500/15 text-rose-300 border-rose-500/30';
    }
    if (stint.isTechnicalStaff) {
      return 'bg-violet-500/15 text-violet-300 border-violet-500/30';
    }
    if (stint.isLoan || stint.role === 'loan_in' || stint.loanTypeLabel) {
      return 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30';
    }
    return 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30';
  };

  return (
    <div className={cn('space-y-3', compact ? '' : 'pt-4 border-t border-white/10')}>
      {/* Header + Transfer Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-400">
            <History className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-xs font-black uppercase tracking-wider text-white">
              Trayectoria e Historial por Temporada
            </h3>
            <p className="text-[10px] text-zinc-400">
              {profile.seasonsCount} {profile.seasonsCount === 1 ? 'temporada' : 'temporadas'} • {profile.teamsCount} {profile.teamsCount === 1 ? 'equipo' : 'equipos'}
              {profile.idFcf && profile.hasOfficialFcfId ? ` • ID FCF: ${profile.idFcf}` : ''}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {profile.transferDirection === 'left_to_rival' && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-500/15 border border-rose-500/30 text-rose-300 text-[10px] font-black uppercase tracking-wider">
              <UserMinus className="w-3 h-3" />
              Traspaso a Rival
            </span>
          )}
          {profile.transferDirection === 'joined_from_rival' && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-cyan-500/15 border border-cyan-500/30 text-cyan-300 text-[10px] font-black uppercase tracking-wider">
              <UserCheck className="w-3 h-3" />
              Procede de Rival
            </span>
          )}
          {profile.transferDirection === 'both' && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-300 text-[10px] font-black uppercase tracking-wider">
              <ArrowRightLeft className="w-3 h-3" />
              Ida y Vuelta con Rival
            </span>
          )}
        </div>
      </div>

      {/* Transition summary alert if player crossed between My Club and a Rival */}
      {profile.hasMyClubHistory && profile.hasRivalHistory && profile.transitionSummary && (
        <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/25 flex items-start gap-2 text-[11px] text-amber-200">
          <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          <div>
            <span className="font-black text-amber-300 uppercase tracking-wide">Movimiento detectado: </span>
            <span className="font-semibold">{profile.transitionSummary}</span>
            {!profile.hasOfficialFcfId && (
              <span className="block text-[10px] text-amber-300/80 mt-0.5">
                Coincidencia por nombre y apellidos completos (sin ID FCF oficial en todos los registros). Si fuese un homónimo, puedes descartar el registro rival.
              </span>
            )}
          </div>
        </div>
      )}

      {profile.hasSameSeasonRivalConflict && (
        <div className="p-2.5 rounded-xl bg-orange-500/10 border border-orange-500/30 flex items-start gap-2 text-[11px] text-orange-200">
          <AlertTriangle className="w-4 h-4 text-orange-400 shrink-0 mt-0.5" />
          <div>
            <span className="font-black text-orange-300 uppercase tracking-wide">Conflicto en la misma temporada: </span>
            <span>Aparece en tu club y en un equipo rival en la misma temporada. Revisa si es un homónimo o un cambio dentro del año.</span>
          </div>
        </div>
      )}

      {debugMode && (
        <div className="p-2.5 rounded-xl bg-zinc-950 border border-cyan-500/30 text-[10px] font-mono text-cyan-200 space-y-1">
          <div>careerKey: <span className="text-white">{profile.careerKey}</span> | idFcf: <span className="text-white">{profile.idFcf || '—'}</span> ({profile.hasOfficialFcfId ? 'oficial' : 'sin ID oficial'})</div>
          {profile.matchedNames && profile.matchedNames.length > 1 && (
            <div>Variantes de nombre agrupadas: <span className="text-amber-300">{profile.matchedNames.join(' | ')}</span></div>
          )}
        </div>
      )}

      {/* Chronological Timeline List */}
      <div className="relative pl-4 space-y-2.5 before:content-[''] before:absolute before:left-[7px] before:top-2 before:bottom-2 before:w-[2px] before:bg-white/10">
        {profile.stints.map((stint, idx) => {
          const isRivalOrOther =
            stint.role === 'rival' ||
            stint.role === 'other_club' ||
            stint.role === 'staff_rival' ||
            stint.role === 'staff_other';
          const isLoanStint = Boolean(stint.isLoan || stint.role === 'loan_in' || stint.loanTypeLabel);
          const isStaffStint = Boolean(stint.isTechnicalStaff);
          const mins = Math.floor((stint.minutesPlayed || 0) / 60);

          return (
            <div
              key={`${stint.stintKey}_${idx}`}
              className={cn(
                'relative rounded-xl p-3 border transition-all',
                isRivalOrOther
                  ? 'bg-rose-950/20 border-rose-500/25'
                  : isStaffStint
                    ? 'bg-violet-950/20 border-violet-500/25'
                    : isLoanStint
                      ? 'bg-cyan-950/20 border-cyan-500/25'
                      : 'bg-zinc-950/60 border-white/10'
              )}
            >
              {/* Timeline dot */}
              <span
                className={cn(
                  'absolute -left-[13px] top-4 w-2.5 h-2.5 rounded-full border-2 border-zinc-950',
                  isRivalOrOther
                    ? 'bg-rose-400'
                    : isStaffStint
                      ? 'bg-violet-400'
                      : isLoanStint
                        ? 'bg-cyan-400'
                        : 'bg-emerald-400'
                )}
              />

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-zinc-900 border border-white/10 overflow-hidden flex items-center justify-center shrink-0">
                    {stint.teamLogo ? (
                      <img
                        src={stint.teamLogo}
                        alt={stint.teamName}
                        className="w-full h-full object-contain p-0.5"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <Shield className={cn('w-4 h-4', isRivalOrOther ? 'text-rose-400' : 'text-emerald-400')} />
                    )}
                  </div>

                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-200 font-mono text-[10px] font-black border border-white/10">
                        {stint.season}
                      </span>
                      <span className="text-xs font-black text-white truncate">
                        {stint.teamShortLabel || stint.teamName}
                      </span>
                      {stint.dorsal !== undefined && stint.dorsal !== '' && Number(stint.dorsal) > 0 && (
                        <span className="text-[10px] font-mono font-black text-amber-400">
                          #{stint.dorsal}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 flex-wrap mt-1 text-[10px] text-zinc-400">
                      <span className="font-bold text-zinc-300">{stint.category}</span>
                      {stint.competitionName && (
                        <>
                          <span>•</span>
                          <span className="truncate max-w-[200px]">{stint.competitionName}</span>
                        </>
                      )}
                      {stint.loanDetail && (
                        <>
                          <span>•</span>
                          <span className="text-cyan-300 font-semibold">{stint.loanDetail}</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {/* Role & Source Tags + Optional Dismiss */}
                <div className="flex items-center gap-1.5 flex-wrap shrink-0">
                  <span
                    className={cn(
                      'px-2 py-0.5 rounded-md border text-[9px] font-black uppercase tracking-wider',
                      getRoleBadgeClasses(stint)
                    )}
                  >
                    {isStaffStint
                      ? stint.isMyClub
                        ? stint.staffRole || 'Cuerpo Técnico'
                        : `${stint.staffRole || 'Cuerpo Técnico'} (Rival)`
                      : stint.loanTypeLabel || stint.roleLabel}
                  </span>
                  {stint.sources.map((src) => (
                    <span
                      key={src}
                      className="px-1.5 py-0.5 rounded bg-white/5 border border-white/10 text-zinc-400 text-[9px] font-semibold"
                    >
                      {SOURCE_LABELS[src]}
                    </span>
                  ))}
                  {isRivalOrOther && stint.dismissKey && onDismissRivalLink && (
                    <button
                      type="button"
                      onClick={() => onDismissRivalLink(stint.dismissKey!)}
                      className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-zinc-800 hover:bg-rose-500/20 text-zinc-400 hover:text-rose-300 border border-white/10 hover:border-rose-500/30 text-[9px] font-bold transition-colors cursor-pointer"
                      title="Descartar si no es la misma persona (homónimo)"
                    >
                      <XCircle className="w-3 h-3" />
                      <span>No es el mismo</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Metrics bar */}
              <div className="mt-2 pt-2 border-t border-white/5 flex items-center gap-3 flex-wrap text-[11px] font-mono">
                <span className="text-zinc-300">
                  <strong className="text-white">{stint.matchesPlayed}</strong> {isStaffStint ? 'PJ en acta/banquillo' : 'PJ'}
                </span>
                {!isStaffStint && (
                  <span className="text-amber-300">
                    <strong className="text-amber-400">{stint.goals}</strong> Goles
                  </span>
                )}
                {!isStaffStint && stint.isMyClub && (
                  <span className="text-blue-300">
                    <strong className="text-blue-400">{stint.assists}</strong> Asist
                  </span>
                )}
                {!isStaffStint && mins > 0 && (
                  <span className="text-zinc-400">
                    <strong className="text-zinc-200">{mins}</strong> min
                  </span>
                )}
                {(stint.yellowCards > 0 || stint.redCards > 0) && (
                  <span className="text-zinc-400 flex items-center gap-1.5">
                    {stint.yellowCards > 0 && (
                      <span className="text-amber-400 font-bold">{stint.yellowCards} TA</span>
                    )}
                    {stint.redCards > 0 && (
                      <span className="text-rose-400 font-bold">{stint.redCards} TR</span>
                    )}
                  </span>
                )}
              </div>

              {debugMode && (
                <div className="mt-2 pt-1.5 border-t border-cyan-500/20 text-[9px] font-mono text-zinc-400 flex flex-wrap gap-x-3 gap-y-0.5">
                  <span>teamKey: {stint.teamKey}</span>
                  <span>idFcf: {stint.idFcf || '—'}</span>
                  {stint.playerRecordId && <span>playerId: {stint.playerRecordId}</span>}
                  {stint.isWeakNameMatch && <span className="text-amber-300 font-bold">⚠ Sin ID FCF oficial coincidente</span>}
                  {stint.dismissKey && <span className="text-zinc-500">key: {stint.dismissKey}</span>}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
