import React from 'react';
import { Match, Team, Player, Competition, MatchEvent, getTeamDisplayName, getMatchCategoryBadgeInfo, getGoogleMapsUrl } from '../types';
import { calculateMatchStats, formatTime, isMatchPlayerCaptain, getMatchUncalledPlayerIds, getMatchPlayerNumber } from '../lib/matchUtils';
import { cn } from '../lib/utils';
import { TeamCrest } from './TeamCrest';
import { generatePlayerAvatarPng } from '../utils/crestCanvasGenerator';
import { 
  FileText, Calendar, Clock, MapPin, Timer, User, Users, StickyNote, Shield, Award, 
  AlertTriangle, ArrowLeftRight, Play, Flag, Trophy, LogIn, LogOut, 
  Sofa, Coffee, Target, Check, X
} from 'lucide-react';
import { useTranslation } from '../translations';
import { CompetitionReport } from './CompetitionReport';

interface ReportPreviewProps {
  type: 'teams' | 'stats' | 'dashboard' | 'MATCH' | 'team' | 'competition_jornada';
  data: {
    teams?: Team[];
    players?: Player[];
    matches?: Match[];
    matchId?: string;
    teamId?: string;
    compId?: string;
    competitions?: Competition[];
    calculatedStats?: any;
  };
}

const ReportPreviewComponent: React.FC<ReportPreviewProps> = ({ type, data }) => {
  const { t } = useTranslation();
  const match = type === 'MATCH' ? data.matches?.find(m => m.id === data.matchId) : null;
  const team = type === 'team' ? data.teams?.find(t => t.id === data.teamId) : null;

  const getEventIcon = (eventType: string, size: number = 18) => {
    const isLarge = size >= 14;
    const cardClass = isLarge ? "w-3 h-4.5 rounded-xs shadow-2xs shrink-0" : "w-1.5 h-2.5 rounded-xs shadow-2xs shrink-0";
    switch (eventType) {
      case 'GOAL': return <Trophy className="text-yellow-500" size={size} />;
      case 'ASSIST': return <Award className="text-blue-500" size={size} />;
      case 'YELLOW_CARD': return <div className={cn("bg-yellow-400", cardClass)} />;
      case 'RED_CARD': return <div className={cn("bg-red-500", cardClass)} />;
      case 'FOUL': return <AlertTriangle className="text-orange-500" size={size} />;
      case 'SUBSTITUTION': return <ArrowLeftRight className="text-purple-500" size={size} />;
      case 'SUB_IN': return <LogIn className="text-emerald-500" size={size} />;
      case 'SUB_OUT': return <LogOut className="text-red-500" size={size} />;
      case 'PERIOD_START': return <Play className="text-emerald-500" size={size} />;
      case 'PERIOD_END': return <Flag className="text-orange-500" size={size} />;
      case 'BREAK_START': return <Sofa className="text-emerald-500" size={size} />;
      case 'BREAK_END': return <Sofa className="text-orange-500" size={size} />;
      case 'STARTER': return <User className="text-emerald-500" size={size} />;
      case 'CONVOCADO': return <Users className="text-zinc-500" size={size} />;
      case 'UNCALLED': return <Users className="text-zinc-400" size={size} />;
      case 'TIMEOUT': return <Coffee className="text-fuchsia-500" size={size} />;
      case 'PENALTY_SHOOTOUT_KICK': return <Target className="text-cyan-500" size={size} />;
      default: return <FileText className="text-zinc-500" size={size} />;
    }
  };

  // Helper to find team reliably by ID or Name
  const findTeam = (teamId?: string, fallbackName?: string): Team | undefined => {
    if (!teamId && !fallbackName) return undefined;
    if (teamId) {
      const found = data.teams?.find(t => t.id === teamId);
      if (found) return found;
    }
    if (fallbackName) {
      const found = data.teams?.find(t => t.name?.trim().toLowerCase() === fallbackName?.trim().toLowerCase());
      if (found) return found;
    }
    return undefined;
  };

  // Helper to determine the exact match team (Team A or Team B) a player represented in this match
  const getPlayerMatchTeam = (playerId: string, currentMatch: Match): Team | undefined => {
    const teamA = findTeam(currentMatch.teamAId);
    const teamB = findTeam(currentMatch.teamBId);
    
    if (currentMatch.initialLineupA?.includes(playerId) || currentMatch.lineupA?.includes(playerId)) return teamA;
    if (currentMatch.initialLineupB?.includes(playerId) || currentMatch.lineupB?.includes(playerId)) return teamB;
    
    const eventWithTeam = (currentMatch.events || []).find(e => e.playerId === playerId && (e.teamId === currentMatch.teamAId || e.teamId === currentMatch.teamBId));
    if (eventWithTeam?.teamId === currentMatch.teamAId) return teamA;
    if (eventWithTeam?.teamId === currentMatch.teamBId) return teamB;

    const player = data.players?.find(p => p.id === playerId);
    if (player?.teamId === currentMatch.teamAId) return teamA;
    if (player?.teamId === currentMatch.teamBId) return teamB;

    return undefined;
  };

  const getTeamCategoryInfo = (team?: Team | null, isLocal?: boolean) => {
    if (!team || !match) return null;
    const badge = getMatchCategoryBadgeInfo(match, data.teams || [], data.competitions || []);
    
    let category = team.category || '';
    if (!category && team.name) {
      const matchCat = team.name.match(/(Escoleta|Prebenjamín|Benjamín|Alevín|Infantil|Cadete|Juvenil|Senior|Femenino|Senior Femenino|Veteranos)/i);
      if (matchCat) category = matchCat[1];
    }
    if (!category && badge?.category) {
      category = badge.category;
    }

    let letter = team.letter ? team.letter.trim().toUpperCase() : undefined;
    if (!letter && team.name) {
      const matchLet = team.name.match(/\b([A-Z])\b$/);
      if (matchLet) letter = matchLet[1];
    }
    if (!letter && isLocal && badge?.letter) {
      letter = badge.letter.trim().toUpperCase();
    }

    if (!category && !letter) return null;

    return { category, letter };
  };

  return (
    <div 
      id="report-preview-content" 
      className="w-full max-w-[820px] mx-auto bg-white rounded-xl border border-zinc-200 shadow-2xl text-zinc-900 font-sans p-3 sm:p-3.5 space-y-2 box-border"
      style={{ width: '100%', maxWidth: '820px' }}
    >
      <div className="space-y-2">
        {/* Document Top Header - Central Line Title */}
        <div className="border-b border-zinc-200 pb-1.5 text-center">
          <div className="flex items-center justify-between text-[8.5px] text-zinc-400 font-bold uppercase tracking-wider px-1">
            <div className="flex items-center gap-1 text-emerald-700">
              <FileText size={12} className="shrink-0" />
              <span>Futsal Pro Manager</span>
            </div>
            <span className="font-mono text-zinc-600">
              {new Date().toLocaleDateString(undefined, { year: 'numeric', month: '2-digit', day: '2-digit' })}
            </span>
          </div>

          <h1 className="text-base sm:text-lg font-black text-zinc-900 tracking-wider uppercase text-center mt-1">
            {type === 'MATCH' ? (t('officialMatchReport' as any) || 'ACTA DEL PARTIDO') : 
             type === 'team' ? t('teamReport') :
             type === 'stats' ? t('statsReport') :
             type === 'teams' ? t('teamsReport') :
             type === 'competition_jornada' ? 'Resumen de Jornada' :
             t('activityReport')}
          </h1>
        </div>

        {type === 'competition_jornada' && data.compId && (
          <CompetitionReport 
            comp={data.competitions?.find(c => c.id === data.compId)!}
            teams={data.teams || []}
            matches={data.matches || []}
            players={data.players || []}
          />
        )}

        {type === 'MATCH' && match && (
          <div className="space-y-2">
              {/* Interactive Preview Scoreboard */}
              <div id="preview-scoreboard-wrapper" className="w-full">
                <div className="bg-zinc-50/90 rounded-xl p-3 border border-zinc-200 shadow-2xs w-full">
                  <div className="flex items-center justify-between gap-2 sm:gap-4 w-full">
                    {/* Team A (Local) */}
                    {(() => {
                      const teamA = findTeam(match.teamAId);
                      const teamAName = teamA ? getTeamDisplayName(teamA) : t('teamA');
                      const catInfoA = getTeamCategoryInfo(teamA, true);
                      return (
                        <div className="text-center flex-1 min-w-0 flex flex-col items-center justify-center px-1">
                          <TeamCrest team={teamA} name={teamAName} size={62} className="mb-1" />
                          <p className="text-xs sm:text-sm font-extrabold text-zinc-900 leading-snug max-w-full text-center break-words">
                            {teamAName}
                          </p>
                          {catInfoA && (
                            <div className="flex items-center justify-center gap-1 mt-0.5 flex-wrap">
                              {catInfoA.category && (
                                <span className="text-[8.5px] sm:text-[9.5px] font-bold text-zinc-600 uppercase tracking-wide">
                                  {catInfoA.category}
                                </span>
                              )}
                              {catInfoA.letter && (
                                <span className="px-1.5 py-0.2 rounded bg-amber-100 text-amber-900 border border-amber-300 text-[7.5px] sm:text-[8px] font-black uppercase shadow-2xs">
                                  {catInfoA.letter}
                                </span>
                              )}
                            </div>
                          )}
                          <span className="text-[8px] font-black uppercase tracking-wider text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded-full mt-1 whitespace-nowrap">
                            {t('local')}
                          </span>
                        </div>
                      );
                    })()}
                    
                    {/* Score & Duration */}
                    <div className="text-center px-2 sm:px-4 flex flex-col items-center justify-center shrink-0 min-w-[120px] sm:min-w-[140px]">
                      <div className="text-3xl sm:text-4xl md:text-5xl font-black flex items-center justify-center gap-2 text-zinc-900 tracking-tight leading-none">
                        <span>{match.scoreA}</span>
                        <span className="text-zinc-300 text-2xl sm:text-3xl font-light">-</span>
                        <span>{match.scoreB}</span>
                      </div>
                      {match.penaltyShootout && (
                        <div className="text-[9px] font-bold text-cyan-700 bg-cyan-50 px-2 py-0.5 rounded border border-cyan-200 mt-0.5 whitespace-nowrap">
                          Pen: {match.penaltyShootout.scoreA} - {match.penaltyShootout.scoreB}
                        </div>
                      )}
                      <div className="mt-1.5 inline-flex items-center gap-1.5 px-3 py-0.5 bg-white rounded-full border border-zinc-200 shadow-2xs whitespace-nowrap">
                        <Timer size={11} className="text-emerald-600 shrink-0" />
                        <span className="text-[11px] font-black font-mono text-zinc-800 whitespace-nowrap">
                          {formatTime(match.globalDuration || match.duration)}
                        </span>
                      </div>
                    </div>

                    {/* Team B (Visitor) */}
                    {(() => {
                      const teamB = findTeam(match.teamBId);
                      const teamBName = teamB ? getTeamDisplayName(teamB) : t('teamB');
                      const catInfoB = getTeamCategoryInfo(teamB, false);
                      return (
                        <div className="text-center flex-1 min-w-0 flex flex-col items-center justify-center px-1">
                          <TeamCrest team={teamB} name={teamBName} size={62} className="mb-1" />
                          <p className="text-xs sm:text-sm font-extrabold text-zinc-900 leading-snug max-w-full text-center break-words">
                            {teamBName}
                          </p>
                          {catInfoB && (
                            <div className="flex items-center justify-center gap-1 mt-0.5 flex-wrap">
                              {catInfoB.category && (
                                <span className="text-[8.5px] sm:text-[9.5px] font-bold text-zinc-600 uppercase tracking-wide">
                                  {catInfoB.category}
                                </span>
                              )}
                              {catInfoB.letter && (
                                <span className="px-1.5 py-0.2 rounded bg-amber-100 text-amber-900 border border-amber-300 text-[7.5px] sm:text-[8px] font-black uppercase shadow-2xs">
                                  {catInfoB.letter}
                                </span>
                              )}
                            </div>
                          )}
                          <span className="text-[8px] font-black uppercase tracking-wider text-zinc-700 bg-zinc-200 px-2 py-0.5 rounded-full mt-1 whitespace-nowrap">
                            {t('rival')}
                          </span>
                        </div>
                      );
                    })()}
                  </div>

                  {/* Match Metadata Bar: Two side-by-side columns (Col 1: Comp/Jorn/Árb/Staff Local under Left Crest, Col 2: Fecha/Hora/Ubic/Staff Rival under Right Crest) */}
                  <div id="report-metadata-ribbon" className="grid grid-cols-2 gap-x-4 gap-y-2 mt-2 pt-2 border-t border-zinc-200/80 text-[8px] sm:text-[8.5px] w-full items-start">
                    {/* Column 1 (Left / Local under Left Shield) */}
                    <div className="space-y-1.5 min-w-0 w-full pr-2">
                      <div className="space-y-1">
                        {/* 1. Competition */}
                        <div className="flex items-start gap-1 w-full min-w-0">
                          <Shield size={10.5} className="text-amber-500 shrink-0 mt-0.5" />
                          <div className="min-w-0 leading-tight">
                            <span className="text-zinc-500 font-semibold">{t('competition')}: </span>
                            <span className="font-bold text-zinc-900 break-words">
                              {(() => {
                                const comp = data.competitions?.find(c => c.id === match.competitionId);
                                if (comp?.name) return comp.name;
                                if (match.eventType) return t(match.eventType.toLowerCase() as any) || match.eventType;
                                return t('na');
                              })()}
                            </span>
                          </div>
                        </div>

                        {/* 2. Event Title / Jornada */}
                        <div className="flex items-start gap-1 w-full min-w-0">
                          <Trophy size={10.5} className="text-emerald-600 shrink-0 mt-0.5" />
                          <div className="min-w-0 leading-tight">
                            <span className="text-zinc-500 font-semibold">{t('eventTitle' as any) || t('matchDay')}: </span>
                            <span className="font-bold text-zinc-900 break-words">
                              {match.eventTitle || t('na')}
                            </span>
                          </div>
                        </div>

                        {/* 3. Referee */}
                        <div className="flex items-start gap-1 w-full min-w-0">
                          <User size={10.5} className="text-purple-600 shrink-0 mt-0.5" />
                          <div className="min-w-0 leading-tight">
                            <span className="text-zinc-500 font-semibold">{t('referee')}: </span>
                            <span className="font-bold text-zinc-900 break-words">
                              {match.referee && match.referee.trim() !== '' ? match.referee : (t('notAssigned' as any) || 'No asignado')}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Local Staff */}
                      <div className="min-w-0 w-full pt-1.5 border-t border-zinc-200/60">
                        <div className="flex items-center gap-1 text-emerald-950 font-bold uppercase text-[7.5px]">
                          <Users size={10} className="text-emerald-700 shrink-0" />
                          <span>{t('localStaff' as any) || t('coachingStaff')}:</span>
                        </div>
                        <div className="font-semibold text-zinc-800 break-words text-[8px] pl-3.5 mt-0.5 leading-snug">
                          {(() => {
                            const teamA = findTeam(match.teamAId);
                            const staff = teamA?.technicalTeam || [];
                            const staffIds = match.coachingStaff ? match.coachingStaff.split(',').map(s => s.trim()).filter(Boolean) : [];
                            const selectedStaff = staffIds.length > 0 
                              ? staff.filter(m => staffIds.includes(m.id!) || staffIds.includes(m.name))
                              : staff;

                            if (selectedStaff.length > 0) {
                              return selectedStaff.map(m => `${m.name} (${m.role})`).join(' • ');
                            }
                            return match.coachingStaff && match.coachingStaff.trim() !== '' 
                              ? match.coachingStaff 
                              : (t('noStaffRegistered' as any) || 'Sin cuerpo técnico registrado');
                          })()}
                        </div>
                      </div>
                    </div>

                    {/* Column 2 (Right / Visitor under Right Shield) */}
                    <div className="space-y-1.5 min-w-0 w-full border-l border-zinc-200/80 pl-3">
                      <div className="space-y-1">
                        {/* 4. Date */}
                        <div className="flex items-start gap-1 w-full min-w-0">
                          <Calendar size={10.5} className="text-emerald-600 shrink-0 mt-0.5" />
                          <div className="min-w-0 leading-tight">
                            <span className="text-zinc-500 font-semibold">{t('date')}: </span>
                            <span className="font-bold text-zinc-900 break-words">
                              {match.date ? new Date(match.date).toLocaleDateString() : t('na')}
                            </span>
                          </div>
                        </div>

                        {/* 5. Match Time / Hour */}
                        <div className="flex items-start gap-1 w-full min-w-0">
                          <Clock size={10.5} className="text-blue-600 shrink-0 mt-0.5" />
                          <div className="min-w-0 leading-tight">
                            <span className="text-zinc-500 font-semibold">{t('matchTime' as any) || t('time')}: </span>
                            <span className="font-bold text-zinc-900 break-words">
                              {match.time ? `${match.time}h` : (match.startTime ? new Date(match.startTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : t('na'))}
                            </span>
                          </div>
                        </div>

                        {/* 6. Location */}
                        <div className="flex items-start gap-1 w-full min-w-0">
                          <MapPin size={10.5} className="text-red-500 shrink-0 mt-0.5" />
                          <div className="min-w-0 leading-tight">
                            <span className="text-zinc-500 font-semibold">{t('location')}: </span>
                            {match.location ? (
                              <a
                                href={getGoogleMapsUrl(match.location)}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="font-bold text-emerald-600 hover:underline break-words"
                                title="Abrir en Google Maps"
                              >
                                {match.location}
                              </a>
                            ) : (
                              <span className="font-bold text-zinc-900 break-words">{t('na')}</span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Rival Staff */}
                      <div className="min-w-0 w-full pt-1.5 border-t border-zinc-200/60">
                        <div className="flex items-center gap-1 text-zinc-900 font-bold uppercase text-[7.5px]">
                          <Users size={10} className="text-zinc-600 shrink-0" />
                          <span>{t('rivalStaff' as any) || t('coachingStaff')}:</span>
                        </div>
                        <div className="font-semibold text-zinc-800 break-words text-[8px] pl-3.5 mt-0.5 leading-snug">
                          {(() => {
                            const teamB = findTeam(match.teamBId);
                            const staff = teamB?.technicalTeam || [];
                            const staffIds = match.coachingStaff ? match.coachingStaff.split(',').map(s => s.trim()).filter(Boolean) : [];
                            const selectedStaff = staffIds.length > 0 
                              ? staff.filter(m => staffIds.includes(m.id!) || staffIds.includes(m.name))
                              : staff;

                            if (selectedStaff.length > 0) {
                              return selectedStaff.map(m => `${m.name} (${m.role})`).join(' • ');
                            }
                            return t('noStaffRegistered' as any) || 'Sin cuerpo técnico registrado';
                          })()}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

            {/* MAIN A4 LAYOUT: Left Column (Stats + Coaching Staff + Extra Time/Penalties + Notes) | Right Column with 2 Sequential Timeline Columns (Total 3 Columns) */}
            <div id="report-main-grid" className="grid grid-cols-1 md:grid-cols-12 gap-2 items-start">
              
              {/* COLUMN 1: Player Statistics Table (Vertical Layout, 1cm Photos, Transparent Backgrounds) & Team Details */}
              <div className="md:col-span-5 space-y-1.5">
                
                {/* Player Statistics Table (Vertical Layout) */}
                <div className="bg-transparent rounded-lg border border-zinc-200/80 overflow-hidden shadow-2xs">
                  <div className="bg-zinc-100/80 px-1.5 py-0.8 flex items-center justify-between border-b border-zinc-200">
                    <h3 className="font-black text-zinc-900 uppercase tracking-wider text-[9.5px] flex items-center gap-1 truncate">
                      <Award size={12} className="text-emerald-600 shrink-0" />
                      <span className="truncate">
                        {(() => {
                          const myTeamId = match.isMyTeamLocal !== false ? match.teamAId : match.teamBId;
                          const tObj = findTeam(myTeamId);
                          return tObj ? (t(tObj.name as any) || tObj.name) : (t('playerStats') || 'ESTADÍSTICAS');
                        })()}
                      </span>
                    </h3>
                    <span className="text-[8.5px] font-bold text-zinc-600 shrink-0 ml-1">
                      {t('average')}: {(() => {
                        const stats = calculateMatchStats(match, data.players || [], data.teams || []);
                        const localTeamId = match.isMyTeamLocal !== false ? match.teamAId : match.teamBId;
                        const uncalledSet = getMatchUncalledPlayerIds(match, data.players || [], data.teams || []);
                        const squadPlayers = Object.entries(stats).filter(([id, s]: any) => {
                          if (uncalledSet.has(id)) return false;
                          const p = data.players?.find(player => player.id === id);
                          if (!p) return false;
                          const representedTeam = getPlayerMatchTeam(p.id, match);
                          return representedTeam?.id === localTeamId && s.position !== 'GK';
                        });
                        if (squadPlayers.length === 0) return '0 min';
                        const totalTime = squadPlayers.reduce((acc, [, s]: any) => acc + s.timePlayed, 0);
                        return `${Math.floor(totalTime / squadPlayers.length / 60)} min`;
                      })()}
                    </span>
                  </div>

                  {(() => {
                    const localTeamId = match.isMyTeamLocal !== false ? match.teamAId : match.teamBId;
                    const calculatedStats = calculateMatchStats(match, data.players || [], data.teams || []);
                    const uncalledIds = getMatchUncalledPlayerIds(match, data.players || [], data.teams || []);

                    const isAttendee = (pId: string) => {
                      if (!pId) return false;
                      if (uncalledIds.has(pId)) return false;

                      // Must belong to localTeamId (or loaned/assigned to it)
                      const representedTeam = getPlayerMatchTeam(pId, match);
                      const p = data.players?.find(pl => pl.id === pId);
                      const isMyTeam = representedTeam?.id === localTeamId || (!representedTeam && p?.teamId === localTeamId);

                      return isMyTeam;
                    };

                    const statsMap = new Map<string, any>();

                    // 1. Seed attendee players
                    (data.players || [])
                      .filter(p => isAttendee(p.id))
                      .forEach(p => {
                        statsMap.set(p.id, calculatedStats[p.id] || {
                          name: p.name,
                          number: p.number,
                          position: p.position,
                          timePlayed: 0,
                          goals: 0,
                          assists: 0,
                          yellowCards: 0,
                          redCards: 0,
                          shots: 0,
                          fouls: 0,
                          foulsReceived: 0,
                          saves: 0,
                          goalsConceded: 0,
                          isStarter: ((match.initialLineupA || []).includes(p.id) || (match.initialLineupB || []).includes(p.id))
                        });
                      });

                    // 2. Also ensure any calculatedStats entries for attendees of this team are included
                    Object.entries(calculatedStats).forEach(([id, s]) => {
                      if (isAttendee(id)) {
                        statsMap.set(id, s);
                      }
                    });

                    const statsEntries = Array.from(statsMap.entries()).sort(([idA], [idB]) => {
                      const pA = data.players?.find(p => p.id === idA);
                      const pB = data.players?.find(p => p.id === idB);
                      return (pA?.number || 0) - (pB?.number || 0);
                    });

                    if (statsEntries.length === 0) {
                      return (
                        <div className="p-2 text-center text-[8.5px] text-zinc-400 italic">
                          Sin jugadores convocados/asistentes registrados para este equipo en el acta.
                        </div>
                      );
                    }

                    return (
                      <div className="w-full overflow-x-auto">
                        <table className="w-full text-left text-xs border-collapse">
                          <thead>
                            <tr className="bg-zinc-50 border-b border-zinc-200 text-zinc-700 text-[7.5px] font-black uppercase tracking-wider">
                              <th className="py-0.5 px-0.8 text-center w-4">#</th>
                              <th className="py-0.5 px-1 text-left">{t('player')}</th>
                              <th className="py-0.5 px-0.8 text-center w-4">T</th>
                              <th className="py-0.5 px-0.8 text-center w-7">{t('pos')}</th>
                              <th className="py-0.5 px-0.8 text-center w-4">{t('g')}</th>
                              <th className="py-0.5 px-0.8 text-center w-4">{t('a')}</th>
                              <th className="py-0.5 px-0.8 text-center w-6">Tarj</th>
                              <th className="py-0.5 px-0.8 text-center w-6 text-amber-700" title="Tiempo como Portero">POR</th>
                              <th className="py-0.5 px-0.8 text-center w-6 text-blue-700" title="Tiempo como Cierre">CIE</th>
                              <th className="py-0.5 px-0.8 text-center w-6 text-emerald-700" title="Tiempo como Ala">ALA</th>
                              <th className="py-0.5 px-0.8 text-center w-6 text-purple-700" title="Tiempo como Pívot">PIV</th>
                              <th className="py-0.5 px-0.8 text-center w-5" title={t('courtEntries' as any) || 'Entradas a pista'}>{t('courtEntriesShort' as any) || 'Ent'}</th>
                              <th className="py-0.5 px-1 text-right w-11">{t('courtTime' as any) || 'Tiempo'}</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-zinc-100 bg-transparent">
                            {statsEntries.map(([id, stats]) => {
                              const player = data.players?.find(p => p.id === id);
                              const isStarter = ((match.initialLineupA || []).includes(id) || (match.initialLineupB || []).includes(id));
                              const isCaptain = isMatchPlayerCaptain(id, match, data.players || []);
                              const isLoaned = player?.originalTeamId && player.originalTeamId !== localTeamId;
                              const playerDorsal = getMatchPlayerNumber(id, match, data.players) ?? player?.number ?? '-';
                              const totalCards = (stats.yellowCards || 0) + (stats.redCards || 0);

                              return (
                                <tr key={`stat-row-${id}`} className="hover:bg-zinc-50/50 transition-colors">
                                  {/* Dorsal (#) - Avatar-style white circle with number inside */}
                                  <td className="py-0.5 px-0.8 text-center">
                                    <div className="inline-flex items-center justify-center w-4.5 h-4.5 rounded-full bg-white text-zinc-900 border border-zinc-300 font-mono font-black text-[7.5px] shadow-2xs leading-none">
                                      {playerDorsal}
                                    </div>
                                  </td>

                                  {/* Jugador (Foto círculo simple, Nombre Completo, C, Ced) */}
                                  <td className="py-0.5 px-1.5">
                                    <div className="flex items-center gap-1.5 whitespace-nowrap min-w-0">
                                      {/* Player Photo Simple Circle */}
                                      <div 
                                        data-player-avatar-container="true"
                                        className="w-[24px] h-[24px] min-w-[24px] min-h-[24px] max-w-[24px] max-h-[24px] rounded-full bg-zinc-100 flex items-center justify-center border border-zinc-200 overflow-hidden shrink-0 aspect-square box-border"
                                        style={{ width: '24px', height: '24px', minWidth: '24px', minHeight: '24px', maxWidth: '24px', maxHeight: '24px', borderRadius: '50%', aspectRatio: '1 / 1', overflow: 'hidden' }}
                                      >
                                        {(() => {
                                          const teamObj = findTeam(player?.teamId || localTeamId);
                                          const teamColor = teamObj?.primaryColor || '#2563eb';
                                          const numForAvatar = typeof playerDorsal === 'number' ? playerDorsal : (player?.number ?? 0);
                                          const avatarSrc = player?.photoUrl || generatePlayerAvatarPng(numForAvatar, stats.name, teamColor);
                                          return (
                                            <img 
                                              src={avatarSrc} 
                                              data-player-photo="true"
                                              className="w-full h-full object-cover rounded-full block" 
                                              style={{ width: '100%', height: '100%', borderRadius: '50%', objectFit: 'cover' }}
                                              referrerPolicy="no-referrer" 
                                              alt={stats.name} 
                                            />
                                          );
                                        })()}
                                      </div>
                                      <div className="min-w-0 flex items-center gap-1 whitespace-nowrap">
                                        <span className="font-bold text-zinc-900 text-[8.5px] leading-tight whitespace-nowrap">{stats.name}</span>
                                        {isCaptain && (
                                          <span className="text-yellow-800 font-black text-[7px] bg-yellow-100 px-1 py-0.2 rounded shrink-0 leading-none">
                                            C
                                          </span>
                                        )}
                                        {isLoaned && (
                                          <span className="text-cyan-800 font-black text-[6.5px] bg-cyan-50 px-1 py-0.2 rounded shrink-0 leading-none">
                                            Ced
                                          </span>
                                        )}
                                      </div>
                                    </div>
                                  </td>

                                  {/* Titular (T) - A la derecha del nombre del jugador */}
                                  <td className="py-0.5 px-0.8 text-center">
                                    {isStarter ? (
                                      <span className="inline-block text-[7px] font-black text-emerald-800 bg-emerald-100 px-1 py-0.2 rounded">T</span>
                                    ) : (
                                      <span className="text-zinc-300 text-[7.5px]">-</span>
                                    )}
                                  </td>

                                  {/* Posición */}
                                  <td className="py-0.5 px-0.8 text-center font-bold text-zinc-500 text-[7.5px] uppercase">
                                    {t(stats.position.toLowerCase() as any)}
                                  </td>

                                  {/* Goles (G) */}
                                  <td className="py-0.5 px-0.8 text-center font-black text-emerald-600 text-[8.5px]">
                                    {stats.goals > 0 ? stats.goals : <span className="text-zinc-300 font-normal">0</span>}
                                  </td>

                                  {/* Asistencias (A) */}
                                  <td className="py-0.5 px-0.8 text-center font-black text-blue-600 text-[8.5px]">
                                    {stats.assists > 0 ? stats.assists : <span className="text-zinc-300 font-normal">0</span>}
                                  </td>

                                  {/* Tarjetas */}
                                  <td className="py-0.5 px-0.8 text-center">
                                    {totalCards > 0 ? (
                                      <div className="flex items-center justify-center gap-0.5">
                                        {Array.from({ length: stats.yellowCards || 0 }).map((_, i) => (
                                          <div key={`y-${id}-${i}`} className="w-1.5 h-2.5 bg-yellow-400 rounded-xs shadow-2xs" title="Amarilla" />
                                        ))}
                                        {Array.from({ length: stats.redCards || 0 }).map((_, i) => (
                                          <div key={`r-${id}-${i}`} className="w-1.5 h-2.5 bg-red-500 rounded-xs shadow-2xs" title="Roja" />
                                        ))}
                                      </div>
                                    ) : (
                                      <span className="text-zinc-300 text-[7.5px]">-</span>
                                    )}
                                  </td>

                                  {/* POR */}
                                  <td className="py-0.5 px-0.8 text-center font-mono text-[7.5px] text-amber-800">
                                    {stats.timePerPosition?.GK ? `${Math.floor(stats.timePerPosition.GK / 60)}:${Math.floor(stats.timePerPosition.GK % 60).toString().padStart(2, '0')}'` : '-'}
                                  </td>

                                  {/* CIE */}
                                  <td className="py-0.5 px-0.8 text-center font-mono text-[7.5px] text-blue-800">
                                    {stats.timePerPosition?.FIXO ? `${Math.floor(stats.timePerPosition.FIXO / 60)}:${Math.floor(stats.timePerPosition.FIXO % 60).toString().padStart(2, '0')}'` : '-'}
                                  </td>

                                  {/* ALA */}
                                  <td className="py-0.5 px-0.8 text-center font-mono text-[7.5px] text-emerald-800">
                                    {stats.timePerPosition?.ALA ? `${Math.floor(stats.timePerPosition.ALA / 60)}:${Math.floor(stats.timePerPosition.ALA % 60).toString().padStart(2, '0')}'` : '-'}
                                  </td>

                                  {/* PIV */}
                                  <td className="py-0.5 px-0.8 text-center font-mono text-[7.5px] text-purple-800">
                                    {stats.timePerPosition?.PIVO ? `${Math.floor(stats.timePerPosition.PIVO / 60)}:${Math.floor(stats.timePerPosition.PIVO % 60).toString().padStart(2, '0')}'` : '-'}
                                  </td>

                                  {/* Entradas a Pista */}
                                  <td className="py-0.5 px-0.8 text-center font-bold text-zinc-700 text-[8px]">
                                    {stats.entryCount !== undefined ? stats.entryCount : (isStarter ? 1 : 0)}
                                  </td>

                                  {/* Tiempo en Pista */}
                                  <td className="py-0.5 px-1 text-right font-mono font-bold text-zinc-900 text-[8px] whitespace-nowrap">
                                    {Math.floor((stats.timePlayed || 0) / 60)}:{Math.floor((stats.timePlayed || 0) % 60).toString().padStart(2, '0')}'
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    );
                  })()}
                </div>

                {/* Additional Cards Section (if any) */}
                {(() => {
                  const myTeamId = match.isMyTeamLocal !== false ? match.teamAId : match.teamBId;
                  const uncalledCardIds = getMatchUncalledPlayerIds(match, data.players || [], data.teams || []);
                  const additionalCards = (match.events || []).filter(e => 
                    !(e.playerId && uncalledCardIds.has(e.playerId)) &&
                    (e.type === 'YELLOW_CARD' || e.type === 'RED_CARD') && 
                    (
                      e.technicalMemberId || 
                      e.playerId === 'RIVAL_TEAM' || 
                      (e.playerId && getPlayerMatchTeam(e.playerId, match)?.id !== myTeamId)
                    )
                  );

                  if (additionalCards.length === 0) return null;

                  return (
                    <div className="bg-transparent p-1 rounded-lg border border-zinc-200/80 shadow-2xs">
                      <div className="flex items-center gap-1 text-zinc-700 font-black uppercase text-[7.5px] mb-0.8">
                        <AlertTriangle size={10} className="text-amber-500" />
                        <span>{t('additionalCards' as any) || 'Tarjetas Adicionales / Rival'}:</span>
                      </div>
                      <div className="space-y-0.8">
                        {additionalCards.map((event, idx) => {
                          const player = event.playerId ? data.players?.find(p => p.id === event.playerId) : null;
                          let teamObj = event.playerId === 'RIVAL_TEAM' 
                            ? findTeam(match.isMyTeamLocal !== false ? match.teamBId : match.teamAId)
                            : event.playerId ? getPlayerMatchTeam(event.playerId, match) : undefined;
                          
                          if (!teamObj && event.technicalMemberId) {
                            teamObj = data.teams?.find(t => t.technicalTeam?.some(m => m.id === event.technicalMemberId));
                          }

                          const technicalMember = event.technicalMemberId ? teamObj?.technicalTeam?.find(m => m.id === event.technicalMemberId) : null;
                          const isStaff = !!event.technicalMemberId;
                          
                          return (
                            <div key={idx} className="flex items-center gap-1 p-0.8 bg-transparent rounded border border-zinc-100 text-[8px]">
                              <div className={cn(
                                "w-1.5 h-2.5 rounded-xs shrink-0 shadow-2xs",
                                event.type === 'YELLOW_CARD' ? "bg-yellow-400" : "bg-red-500"
                              )} />
                              <div className="min-w-0 flex-1 leading-tight">
                                <p className="font-bold text-zinc-900 break-words">
                                  {event.playerId === 'RIVAL_TEAM' ? t('rivalTeam') :
                                   event.technicalMemberId === 'RIVAL_COACH' ? t('rivalCoach') :
                                   technicalMember ? `${technicalMember.name} (${technicalMember.role})` :
                                   player ? `${player.name} (#${player.number})` : t('unknown')}
                                </p>
                                <p className="text-[7px] text-zinc-500 font-medium">
                                  {formatTime(event.timestamp)} • {t(teamObj?.name as any) || teamObj?.name} {isStaff && `(${t('staffCard')})`}
                                </p>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })()}

                {/* Extra Time and Penalty Shootout Section (Only rendered if data exists) */}
                {(() => {
                  const regularPeriods = match.settings?.regularPeriods || 2;
                  const shootout = match.penaltyShootout;
                  const kicksA = shootout?.kicksA || [];
                  const kicksB = shootout?.kicksB || [];
                  const hasPenaltyData = !!(shootout && (kicksA.length > 0 || kicksB.length > 0 || shootout.scoreA > 0 || shootout.scoreB > 0));

                  const overtimeEvents = (match.events || []).filter(e => 
                    (e.period > regularPeriods && e.period !== 99) && 
                    e.type !== 'PENALTY_SHOOTOUT_KICK'
                  );

                  const hasOvertimeConfig = Boolean(
                    match.hasExtraTime ||
                    (match.settings?.overtimePeriods && match.settings.overtimePeriods > 0) ||
                    (match.settings?.overtimeDuration && match.settings.overtimeDuration > 0) ||
                    (match.settings?.periods && match.settings.periods > regularPeriods)
                  );

                  const hasOvertimeData = hasOvertimeConfig || 
                    (match.currentPeriod && match.currentPeriod > regularPeriods) || 
                    overtimeEvents.length > 0;

                  if (!hasPenaltyData && !hasOvertimeData) {
                    return null;
                  }

                  const teamA = findTeam(match.teamAId);
                  const teamB = findTeam(match.teamBId);
                  const teamAName = teamA ? (t(teamA.name as any) || teamA.name) : t('teamA');
                  const teamBName = teamB ? (t(teamB.name as any) || teamB.name) : t('teamB');

                  const regularGoalsA = match.settings?.regularScoreA !== undefined 
                    ? match.settings.regularScoreA 
                    : (match.events || []).filter(e => e.type === 'GOAL' && e.teamId === match.teamAId && e.period <= regularPeriods).length;

                  const regularGoalsB = match.settings?.regularScoreB !== undefined 
                    ? match.settings.regularScoreB 
                    : (match.events || []).filter(e => e.type === 'GOAL' && e.teamId === match.teamBId && e.period <= regularPeriods).length;

                  const pr1GoalsA = (match.events || []).filter(e => e.type === 'GOAL' && e.teamId === match.teamAId && e.period === regularPeriods + 1).length;
                  const pr1GoalsB = (match.events || []).filter(e => e.type === 'GOAL' && e.teamId === match.teamBId && e.period === regularPeriods + 1).length;

                  const pr2GoalsA = (match.events || []).filter(e => e.type === 'GOAL' && e.teamId === match.teamAId && e.period === regularPeriods + 2).length;
                  const pr2GoalsB = (match.events || []).filter(e => e.type === 'GOAL' && e.teamId === match.teamBId && e.period === regularPeriods + 2).length;

                  const otGoalsA = pr1GoalsA + pr2GoalsA;
                  const otGoalsB = pr1GoalsB + pr2GoalsB;

                  const finalOtScoreA = match.scoreA !== undefined ? match.scoreA : (regularGoalsA + otGoalsA);
                  const finalOtScoreB = match.scoreB !== undefined ? match.scoreB : (regularGoalsB + otGoalsB);

                  const totalCircles = Math.max(5, Math.max(kicksA.length, kicksB.length));

                  return (
                    <div id="pdf-extra-time-penalties-section" className="bg-transparent p-1.5 rounded-lg border border-zinc-200/80 shadow-2xs space-y-1.5">
                      <div className="flex items-center justify-between text-zinc-800 font-black uppercase text-[8px] border-b border-zinc-200 pb-1">
                        <div className="flex items-center gap-1">
                          <Trophy size={11} className="text-amber-500 shrink-0" />
                          <span>{t('extraTimeAndPenalties' as any) || 'Prórroga y Penaltis'}</span>
                        </div>
                        {shootout?.winnerTeamId && (
                          <span className="text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.2 rounded font-black text-[7px]">
                            {t('winner' as any) || 'Ganador'}: {shootout.winnerTeamId === match.teamAId ? teamAName : teamBName}
                          </span>
                        )}
                      </div>

                      {/* Prórroga results in TWO CLEAR COLUMNS (PR1 & PR2) */}
                      {hasOvertimeData && (
                        <div className="bg-zinc-50/80 p-1.5 rounded border border-zinc-200/70 text-[8px] space-y-1">
                          <div className="flex items-center justify-between font-bold text-zinc-700">
                            <span className="flex items-center gap-1 text-zinc-900 font-black">
                              <Clock size={10} className="text-amber-500" />
                              {t('overtime' as any) || 'Prórroga'}:
                            </span>
                            <div className="font-mono text-zinc-900 flex items-center gap-1.5 text-[7.5px]">
                              <span className="text-zinc-600 font-medium">
                                {t('regularTime' as any) || 'Reg'}: <strong className="text-zinc-800 font-bold">{regularGoalsA} - {regularGoalsB}</strong>
                              </span>
                              <span className="text-zinc-300">|</span>
                              <span className="text-emerald-800 bg-emerald-50 px-1.5 py-0.2 rounded border border-emerald-200 font-black">
                                {t('overtimeScore' as any) || 'Tras Prórroga'}: {finalOtScoreA} - {finalOtScoreB}
                              </span>
                            </div>
                          </div>

                          {/* Overtime Parts in Two Clear Columns */}
                          <div className="grid grid-cols-2 gap-1.5 pt-0.5">
                            {/* PR1 (1ª Parte Prórroga) */}
                            <div className="bg-white/80 p-1 rounded border border-zinc-200 shadow-2xs space-y-0.5">
                              <div className="flex items-center justify-between text-[7.5px] font-black text-zinc-900 border-b border-zinc-100 pb-0.5">
                                <span className="text-amber-800">PR1 ({t('extraTimeShort1' as any) || '1ª Parte Prórroga'})</span>
                                <span className="font-mono bg-zinc-100 px-1 rounded text-zinc-800">{pr1GoalsA} - {pr1GoalsB}</span>
                              </div>
                              <div className="text-[7px] text-zinc-500 flex items-center justify-between">
                                <span>{match.settings?.overtimeDuration ? `${match.settings.overtimeDuration} min` : '5 min'}</span>
                                <span className="text-zinc-600 font-medium">
                                  {pr1GoalsA + pr1GoalsB > 0 ? `${pr1GoalsA + pr1GoalsB} ${pr1GoalsA + pr1GoalsB === 1 ? (t('goalWord' as any) || 'gol') : (t('goalsWord' as any) || 'goles')}` : `0 ${t('goalsWord' as any) || 'goles'}`}
                                </span>
                              </div>
                            </div>

                            {/* PR2 (2ª Parte Prórroga) */}
                            <div className="bg-white/80 p-1 rounded border border-zinc-200 shadow-2xs space-y-0.5">
                              <div className="flex items-center justify-between text-[7.5px] font-black text-zinc-900 border-b border-zinc-100 pb-0.5">
                                <span className="text-amber-800">PR2 ({t('extraTimeShort2' as any) || '2ª Parte Prórroga'})</span>
                                <span className="font-mono bg-zinc-100 px-1 rounded text-zinc-800">{pr2GoalsA} - {pr2GoalsB}</span>
                              </div>
                              <div className="text-[7px] text-zinc-500 flex items-center justify-between">
                                <span>{match.settings?.overtimeDuration ? `${match.settings.overtimeDuration} min` : '5 min'}</span>
                                <span className="text-zinc-600 font-medium">
                                  {pr2GoalsA + pr2GoalsB > 0 ? `${pr2GoalsA + pr2GoalsB} ${pr2GoalsA + pr2GoalsB === 1 ? (t('goalWord' as any) || 'gol') : (t('goalsWord' as any) || 'goles')}` : `0 ${t('goalsWord' as any) || 'goles'}`}
                                </span>
                              </div>
                            </div>
                          </div>
                        </div>
                      )}

                      {/* Penalty shootout with circles and kicker names */}
                      {hasPenaltyData && (
                        <div className="bg-zinc-50/80 p-1.5 rounded border border-zinc-200/70 space-y-1.5">
                          <div className="flex items-center justify-between text-[8px] font-black text-zinc-800">
                            <span>{t('penaltyShootout' as any) || 'Tanda de Penaltis'}:</span>
                            <span className="text-cyan-800 font-mono bg-cyan-100/70 px-1.5 py-0.2 rounded border border-cyan-200">
                              {shootout?.scoreA} - {shootout?.scoreB}
                            </span>
                          </div>

                          {/* Team A Kicks */}
                          <div className="space-y-0.8">
                            <div className="flex items-center justify-between text-[7.5px] font-bold text-zinc-600">
                              <span className="truncate max-w-[150px]">{teamAName}:</span>
                              <span className="font-mono font-bold text-zinc-800">{kicksA.filter(k => k.isGoal).length} / {kicksA.length}</span>
                            </div>
                            <div className="flex items-start gap-1 flex-wrap">
                              {Array.from({ length: totalCircles }).map((_, idx) => {
                                const kick = kicksA[idx];
                                const kicker = kick?.playerId ? data.players?.find(p => p.id === kick.playerId) : null;
                                const kickerName = kick?.playerName || kicker?.name || (kick?.playerNumber ? `#${kick.playerNumber}` : (kick ? `T${idx + 1}` : ''));
                                return (
                                  <div key={`kick-a-${idx}`} className="flex flex-col items-center w-8 shrink-0">
                                    <div
                                      className={cn(
                                        "w-4.5 h-4.5 rounded-full flex items-center justify-center font-bold text-[7.5px] border shadow-2xs shrink-0",
                                        kick?.isGoal
                                          ? "bg-emerald-500 border-emerald-600 text-white"
                                          : kick && !kick.isGoal
                                          ? "bg-rose-500 border-rose-600 text-white"
                                          : "bg-zinc-100 border-zinc-300 text-zinc-400"
                                      )}
                                    >
                                      {kick?.isGoal ? (
                                        <Check size={11} strokeWidth={3} />
                                      ) : kick && !kick.isGoal ? (
                                        <X size={11} strokeWidth={3} />
                                      ) : (
                                        <span className="text-[6.5px] opacity-60">{idx + 1}</span>
                                      )}
                                    </div>
                                    {kickerName && (
                                      <span className="text-[6.5px] font-bold text-zinc-700 truncate w-full text-center leading-tight mt-0.5" title={kickerName}>
                                        {kickerName}
                                      </span>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          </div>

                          {/* Team B Kicks */}
                          <div className="space-y-0.8">
                            <div className="flex items-center justify-between text-[7.5px] font-bold text-zinc-600">
                              <span className="truncate max-w-[150px]">{teamBName}:</span>
                              <span className="font-mono font-bold text-zinc-800">{kicksB.filter(k => k.isGoal).length} / {kicksB.length}</span>
                            </div>
                            <div className="flex items-start gap-1 flex-wrap">
                              {Array.from({ length: totalCircles }).map((_, idx) => {
                                const kick = kicksB[idx];
                                const kicker = kick?.playerId ? data.players?.find(p => p.id === kick.playerId) : null;
                                const kickerName = kick?.playerName || kicker?.name || (kick?.playerNumber ? `#${kick.playerNumber}` : (kick ? `T${idx + 1}` : ''));
                                return (
                                  <div key={`kick-b-${idx}`} className="flex flex-col items-center w-8 shrink-0">
                                    <div
                                      className={cn(
                                        "w-4.5 h-4.5 rounded-full flex items-center justify-center font-bold text-[7.5px] border shadow-2xs shrink-0",
                                        kick?.isGoal
                                          ? "bg-emerald-500 border-emerald-600 text-white"
                                          : kick && !kick.isGoal
                                          ? "bg-rose-500 border-rose-600 text-white"
                                          : "bg-zinc-100 border-zinc-300 text-zinc-400"
                                      )}
                                    >
                                      {kick?.isGoal ? (
                                        <Check size={11} strokeWidth={3} />
                                      ) : kick && !kick.isGoal ? (
                                        <X size={11} strokeWidth={3} />
                                      ) : (
                                        <span className="text-[6.5px] opacity-60">{idx + 1}</span>
                                      )}
                                    </div>
                                    {kickerName && (
                                      <span className="text-[6.5px] font-bold text-zinc-700 truncate w-full text-center leading-tight mt-0.5" title={kickerName}>
                                        {kickerName}
                                      </span>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })()}

                {/* Match Notes and Observations (Moved to bottom of left column, below penalties) */}
                <div className="bg-transparent p-1 rounded-lg border border-zinc-200/80 shadow-2xs">
                  <div className="flex items-center gap-1 text-zinc-700 font-black uppercase text-[7.5px] mb-0.5">
                    <StickyNote size={10} className="text-amber-600" />
                    <span>{t('notes')}:</span>
                  </div>
                  {match.notes && match.notes.trim() !== '' ? (
                    <p className="text-zinc-800 italic text-[8.5px] leading-snug whitespace-pre-line bg-transparent p-0.8 rounded border border-zinc-200/60">
                      "{match.notes}"
                    </p>
                  ) : (
                    <p className="text-zinc-400 italic text-[8px]">
                      {t('noNotes' as any) || 'Sin observaciones registradas para este encuentro.'}
                    </p>
                  )}
                </div>

              </div>

              {/* COLUMNS 2 & 3: Match Events Chronology / Timeline (Divided into 2 Sequential Columns for A4 Efficiency) */}
              {(() => {
                const uncalledTimelineIds = getMatchUncalledPlayerIds(match, data.players || [], data.teams || []);
                const timelineEvents = [...(match.events || [])]
                  // Filter out PRE / Convocados / Starters / Uncalled events and any events for uncalled players
                  .filter(event => {
                    const isPre = event.type === 'CONVOCADO' || event.type === 'STARTER' || event.type === 'UNCALLED' || event.isStarter;
                    if (isPre) return false;
                    if (event.playerId && uncalledTimelineIds.has(event.playerId)) return false;
                    if (event.type === 'SUBSTITUTION' && event.relatedPlayerId && uncalledTimelineIds.has(event.relatedPlayerId)) return false;
                    return true;
                  })
                  .sort((a, b) => {
                    const rawPeriodA = a.period !== undefined && a.period !== null ? a.period : 1;
                    const rawPeriodB = b.period !== undefined && b.period !== null ? b.period : 1;
                    const periodA = (a.type === 'PENALTY_SHOOTOUT_KICK' || rawPeriodA === 99) ? 99 : rawPeriodA;
                    const periodB = (b.type === 'PENALTY_SHOOTOUT_KICK' || rawPeriodB === 99) ? 99 : rawPeriodB;
                    if (periodA !== periodB) return periodA - periodB;

                    const getGroup = (eType: string, isBreak?: boolean) => {
                      if (eType === 'PERIOD_START') return 1;
                      if (eType === 'PERIOD_END') return 3;
                      if (eType === 'BREAK_START') return 4;
                      if (eType === 'BREAK_END') return 6;
                      if (eType === 'PENALTY_SHOOTOUT_KICK') return 7;
                      if (isBreak) return 5; // DES
                      return 2; // Game events
                    };
                    const groupA = getGroup(a.type, a.isBreak);
                    const groupB = getGroup(b.type, b.isBreak);
                    if (groupA !== groupB) return groupA - groupB;
                    
                    const timeA = a.timestamp || 0;
                    const timeB = b.timestamp || 0;
                    if (timeA !== timeB) return timeA - timeB;
                    const pA = data.players?.find(p => p.id === a.playerId);
                    const pB = data.players?.find(p => p.id === b.playerId);
                    return (pA?.number || 0) - (pB?.number || 0);
                  });

                return (
                  <div className="md:col-span-7 space-y-1.5 md:border-l md:border-zinc-200 md:pl-2.5">
                    <div className="bg-zinc-100/80 px-2.5 py-1.5 rounded-lg border border-zinc-200 flex items-center justify-between">
                      <h3 className="font-black text-zinc-900 uppercase tracking-wider text-xs sm:text-sm flex items-center gap-1.5">
                        <Timer size={15} className="text-emerald-600" />
                        {t('timeline')}
                      </h3>
                      <span className="text-xs font-bold text-zinc-600">
                        {timelineEvents.length} {t('events' as any) || 'eventos'}
                      </span>
                    </div>

                    {/* Chronological Events Rendered in Full-Width Readable Flow */}
                    {(() => {
                      const sortedEvents = timelineEvents;

                  if (sortedEvents.length === 0) {
                    return (
                      <div className="p-3 text-center text-xs text-zinc-400 italic">
                        Sin eventos registrados para este partido.
                      </div>
                    );
                  }

                  const periodDuration = match.settings?.periodDuration || 0;
                  const regularPeriods = match.settings?.regularPeriods || 2;

                  const formatMatchTime = (seconds: number, period: number, eType?: string, isStarter?: boolean, isBreak?: boolean) => {
                    if (eType === 'PENALTY_SHOOTOUT_KICK' || period === 99) return 'PEN';
                    const isOvertimePeriod = period > regularPeriods;
                    const otNum = period - regularPeriods;
                    const periodTag = isOvertimePeriod ? `PR${otNum}` : `P${period}`;

                    if (isBreak || eType === 'BREAK_START' || eType === 'BREAK_END') return `DES ${periodTag}`;
                    if (eType === 'UNCALLED') return 'NO CONV';
                    if (isStarter || eType === 'STARTER' || eType === 'CONVOCADO') return 'PRE';
                    if (eType === 'PERIOD_END' && period === (match.settings?.periods || regularPeriods)) return 'FIN';
                    const m = Math.floor(seconds / 60);
                    const s = seconds % 60;
                    return `${m}:${s.toString().padStart(2, '0')} ${periodTag}`;
                  };

                  const renderEventItem = (event: MatchEvent, idx: number) => {
                    const player = data.players?.find(p => p.id === event.playerId);
                    const convocadoEvent = (match.events || []).find(e => e.type === 'CONVOCADO' && e.playerId === event.playerId);
                    const isStarter = event.isStarter || convocadoEvent?.isStarter;
                    const isCaptain = event.playerId ? isMatchPlayerCaptain(event.playerId, match, data.players || []) : Boolean(event.isCaptain);
                    const relatedPlayer = (event.relatedPlayerId && !uncalledTimelineIds.has(event.relatedPlayerId))
                      ? data.players?.find(p => p.id === event.relatedPlayerId)
                      : undefined;

                    // Strictly resolve the exact team for this event
                    let teamObj: Team | undefined = undefined;
                    if (event.playerId === 'RIVAL_TEAM' || event.technicalMemberId === 'RIVAL_COACH') {
                      teamObj = findTeam(match.isMyTeamLocal !== false ? match.teamBId : match.teamAId);
                    } else if (event.playerId) {
                      teamObj = getPlayerMatchTeam(event.playerId, match);
                    } else if (event.teamId) {
                      teamObj = findTeam(event.teamId);
                    } else if (event.technicalMemberId) {
                      teamObj = data.teams?.find(t => t.technicalTeam?.some(m => m.id === event.technicalMemberId));
                    } else if (event.relatedPlayerId) {
                      teamObj = getPlayerMatchTeam(event.relatedPlayerId, match);
                    }

                    const technicalMember = event.technicalMemberId ? teamObj?.technicalTeam?.find(m => m.id === event.technicalMemberId) : null;
                    const isMyTeamLocal = match.isMyTeamLocal !== false;
                    const rivalTeamId = isMyTeamLocal ? match.teamBId : match.teamAId;
                    const isRivalEvent = event.playerId === 'RIVAL_TEAM' || 
                                         event.technicalMemberId === 'RIVAL_COACH' || 
                                         teamObj?.id === rivalTeamId || 
                                         Boolean(teamObj?.isRival);
                    const displayTime = (event.period - 1) * periodDuration * 60 + event.timestamp;
                    const isControlEvent = ['PERIOD_START', 'PERIOD_END', 'BREAK_START', 'BREAK_END'].includes(event.type);

                    const isOvertimePeriod = event.period > regularPeriods && event.period !== 99;
                    const otNum = event.period - regularPeriods;
                    const periodTag = isOvertimePeriod ? `PR${otNum}` : `${event.period}P`;

                    return (
                      <div 
                        key={event.id || idx} 
                        className="flex items-center gap-2 sm:gap-2.5 py-1.5 px-2 sm:px-2.5 bg-zinc-50/60 rounded-lg border border-zinc-200/80 hover:bg-zinc-100/70 transition-colors text-xs sm:text-[13px] leading-tight min-h-[38px] w-full min-w-0"
                      >
                        {/* Time Badge - Scale X2 */}
                        <div className="w-14 sm:w-16 min-w-[54px] sm:min-w-[60px] text-right font-mono text-[11px] sm:text-xs font-black text-zinc-700 shrink-0 tracking-tight whitespace-nowrap">
                          {event.period > 1 && event.timestamp === 0 
                            ? formatMatchTime((event.period - 1) * periodDuration * 60, event.period, event.type, isStarter, event.isBreak) 
                            : formatMatchTime(displayTime, event.period, event.type, isStarter, event.isBreak)}
                        </div>

                        {/* Event Icon - Scale X2 */}
                        <div className="p-1 bg-white rounded-md border border-zinc-200 shadow-2xs shrink-0 flex items-center justify-center w-7 h-7 min-w-[28px] min-h-[28px]">
                          {getEventIcon(event.type === 'CONVOCADO' && isStarter ? 'STARTER' : event.type, 18)}
                        </div>

                        {/* Event Description stretching across with protected flush-right (R) */}
                        <div className="flex-1 min-w-0 flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 min-w-0 overflow-hidden text-xs sm:text-[13px] leading-tight">
                            {/* Main Subject / Action */}
                            <span className="font-bold text-zinc-900 truncate">
                              {event.type === 'PERIOD_START' ? `Inicio ${periodTag}` : 
                               event.type === 'PERIOD_END' ? (event.period === (match?.settings?.periods || regularPeriods) ? 'Fin Partido' : `Fin ${periodTag}`) :
                               event.type === 'BREAK_START' ? `Descanso ${periodTag}` :
                               event.type === 'BREAK_END' ? `Fin Descanso ${periodTag}` :
                               event.type === 'TIMEOUT' ? `${t('timeout')}${event.duration ? ` (${formatTime(event.duration)})` : ''}` :
                               event.type === 'SUBSTITUTION' ? (
                                event.relatedPlayerId === 'BENCH' || !event.relatedPlayerId ? (
                                  <span className="flex items-center gap-1">
                                    <LogIn size={14} className="text-emerald-600 shrink-0" />
                                    <span className="truncate">{player?.name || '---'}</span>
                                  </span>
                                ) : (
                                  <span className="flex items-center gap-1 min-w-0">
                                    <LogOut size={14} className="text-red-500 shrink-0" />
                                    <span className="truncate max-w-[120px] sm:max-w-none">{relatedPlayer?.name || '---'}</span>
                                    <span className="text-zinc-400 text-xs font-bold shrink-0">→</span>
                                    <LogIn size={14} className="text-emerald-600 shrink-0" />
                                    <span className="truncate max-w-[120px] sm:max-w-none">{player?.name || '---'}</span>
                                  </span>
                                )
                              ) :
                              event.type === 'SUB_IN' ? (
                                <span className="flex items-center gap-1">
                                  <LogIn size={14} className="text-emerald-600 shrink-0" />
                                  <span className="truncate">{event.playerName || player?.alias || player?.name || '---'}</span>
                                </span>
                              ) :
                              event.type === 'SUB_OUT' ? (
                                <span className="flex items-center gap-1">
                                  <LogOut size={14} className="text-red-500 shrink-0" />
                                  <span className="truncate">{event.playerName || player?.alias || player?.name || '---'}</span>
                                </span>
                              ) :
                              (event.type === 'CONVOCADO' || event.type === 'STARTER' || event.type === 'UNCALLED') ? (
                                <span className="truncate">{event.playerName || player?.alias || player?.name || '---'}</span>
                              ) :
                              event.technicalMemberId === 'RIVAL_COACH' ? t('rivalCoach') :
                              technicalMember ? `${technicalMember.name} (${technicalMember.role})` :
                              (() => {
                                const rawName = event.playerName || player?.alias || player?.name;
                                const dorsalVal = event.dorsal || player?.number;
                                if (rawName) {
                                  return dorsalVal && !rawName.includes(String(dorsalVal)) ? `${rawName} (#${dorsalVal})` : rawName;
                                }
                                if (dorsalVal) return `#${dorsalVal}`;
                                return teamObj ? teamObj.name : t('unknown');
                              })()}
                            </span>

                            {/* Inline Event Qualifier / Detail - Scale X2 */}
                            {event.type === 'GOAL' && (
                              <span className="text-xs sm:text-[13px] shrink-0 flex items-center gap-1 leading-tight">
                                <span className="font-black text-emerald-700 uppercase tracking-tight">• {t('goal')}</span>
                                {((event.relatedPlayerId && !uncalledTimelineIds.has(event.relatedPlayerId)) || (!event.relatedPlayerId && event.assistPlayerName)) && (
                                  <span className="text-blue-600 font-medium ml-0.5 truncate max-w-[140px] sm:max-w-none">
                                    (Asist: {relatedPlayer?.alias || relatedPlayer?.name || event.assistPlayerName || '---'})
                                  </span>
                                )}
                              </span>
                            )}
                            {event.type === 'ASSIST' && (
                              <span className="text-xs sm:text-[13px] font-bold text-blue-600 shrink-0 leading-tight">• {t('assist')}</span>
                            )}
                            {event.type === 'PENALTY_SHOOTOUT_KICK' && (
                              <span className={cn(
                                "text-xs sm:text-[13px] font-black shrink-0 leading-tight",
                                event.foulType === 'GOAL' ? "text-emerald-700" : "text-red-600"
                              )}>
                                • {event.foulType === 'GOAL' ? t('penaltyGoal') : t('penaltyMiss')}
                              </span>
                            )}
                            {event.type === 'YELLOW_CARD' && (
                              <span className="text-xs sm:text-[13px] font-bold text-amber-700 shrink-0 leading-tight">
                                • {event.technicalMemberId ? `${t('yellowCard')} (Staff)` : t('yellowCard')}
                              </span>
                            )}
                            {event.type === 'RED_CARD' && (
                              <span className="text-xs sm:text-[13px] font-bold text-red-700 shrink-0 leading-tight">
                                • {event.technicalMemberId ? `${t('redCard')} (Staff)` : t('redCard')}
                              </span>
                            )}
                            {event.type === 'FOUL' && (
                              <span className="text-xs sm:text-[13px] text-amber-700 font-medium shrink-0 leading-tight">
                                • {t('foul')} ({event.foulType || 'Acum.'})
                              </span>
                            )}
                            {(event.type === 'CONVOCADO' || event.type === 'STARTER') && (
                              <span className="text-xs sm:text-[13px] text-zinc-500 font-medium shrink-0 flex items-center gap-1 leading-tight">
                                • {isStarter ? t('starter') : t('convocado')}
                                {isCaptain && <span className="text-yellow-700 font-black ml-0.5">(C)</span>}
                              </span>
                            )}
                            {event.type === 'UNCALLED' && (
                              <span className="text-xs sm:text-[13px] text-zinc-400 italic shrink-0 leading-tight">• {t('uncalled' as any) || 'No Convocado'}</span>
                            )}
                          </div>

                          {/* Rival Indicator (R) aligned flush to right - Guaranteed No Overlap */}
                          {isRivalEvent && !isControlEvent && (
                            <span 
                              className="text-[11px] sm:text-xs font-black text-rose-700 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded-md shrink-0 ml-2 leading-none select-none tracking-wider whitespace-nowrap shadow-2xs"
                              title={t('rival')}
                            >
                              (R)
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  };

                  return (
                    <div id="timeline-events-list" className="space-y-1.5">
                      {sortedEvents.map((event, idx) => renderEventItem(event, idx))}
                    </div>
                  );
                })()}
              </div>
            );
          })()}

            </div>
          </div>
        )}

        {type === 'team' && team && (
          <div className="space-y-4">
            <div className="flex items-center gap-4 bg-zinc-50 p-4 rounded-xl border border-zinc-200">
              <TeamCrest team={team} size={64} className="shrink-0" />
              <div>
                <h3 className="text-xl font-black text-zinc-900">{t(team.name as any) || team.name}</h3>
                <p className="text-zinc-500 font-bold uppercase tracking-widest text-xs">{t('team')}</p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="bg-white p-4 rounded-xl border border-zinc-200 shadow-2xs">
                <h4 className="text-zinc-400 font-bold uppercase text-[9px] mb-2 tracking-widest">{t('players')}</h4>
                <div className="space-y-1.5">
                  {data.players?.filter(p => p.teamId === team.id).sort((a, b) => a.number - b.number).map(p => (
                    <div key={p.id} className="flex items-center justify-between p-2 bg-zinc-50 rounded-lg border border-zinc-100">
                      <div className="flex items-center gap-2">
                        <div 
                          data-player-avatar-container="true"
                          className="w-[36px] h-[36px] min-w-[36px] min-h-[36px] rounded-full bg-white flex items-center justify-center text-[10px] font-black border border-zinc-200 overflow-hidden shrink-0"
                          style={{ width: '36px', height: '36px', minWidth: '36px', minHeight: '36px', borderRadius: '50%', overflow: 'hidden' }}
                        >
                          <img 
                            src={p.photoUrl || generatePlayerAvatarPng(p.number, p.name, team.primaryColor || '#2563eb')} 
                            data-player-photo="true" 
                            className="w-full h-full object-cover rounded-full block" 
                            referrerPolicy="no-referrer" 
                            alt={p.name} 
                          />
                        </div>
                        <div>
                          <span className="font-bold text-zinc-900 text-xs">{(p.name || '').split(' ')[0]}</span>
                          <span className="ml-1 text-[9px] font-mono text-zinc-400">#{p.number}</span>
                        </div>
                      </div>
                      <span className="text-[9px] font-mono text-zinc-500 uppercase">{t(p.position.toLowerCase() as any)}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-white p-4 rounded-xl border border-zinc-200 shadow-2xs">
                <h4 className="text-zinc-400 font-bold uppercase text-[9px] mb-2 tracking-widest">{t('coachingStaff')}</h4>
                <div className="space-y-1.5">
                  {team.technicalTeam && team.technicalTeam.length > 0 ? (
                    team.technicalTeam.map(m => (
                      <div key={m.id} className="flex items-center justify-between p-2 bg-zinc-50 rounded-lg border border-zinc-100">
                        <span className="font-bold text-zinc-900 text-xs">{m.name}</span>
                        <span className="text-[9px] font-bold text-emerald-600 uppercase">{m.role}</span>
                      </div>
                    ))
                  ) : (
                    <p className="text-zinc-400 text-xs italic p-2">{t('noStaffRegistered' as any) || 'Sin cuerpo técnico registrado'}</p>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {(type === 'stats' || type === 'dashboard') && (
          <div className="space-y-4">
            <h3 className="text-base font-black text-zinc-900 px-1">{t('topPerformers')}</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {Object.entries(data.calculatedStats || {})
                .sort(([, a]: any, [, b]: any) => b.goals - a.goals)
                .slice(0, 3)
                .map(([id, stats]: any) => {
                  const player = data.players?.find(p => p.id === id);
                  return (
                    <div key={id} className="bg-white p-4 rounded-xl border border-zinc-200 relative overflow-hidden group shadow-2xs">
                      <div className="flex items-center gap-3 mb-3">
                        <div 
                          data-player-avatar-container="true"
                          className="w-[36px] h-[36px] min-w-[36px] min-h-[36px] rounded-full bg-zinc-50 flex items-center justify-center text-xs font-black border border-zinc-200 overflow-hidden shrink-0"
                          style={{ width: '36px', height: '36px', minWidth: '36px', minHeight: '36px', borderRadius: '50%', overflow: 'hidden' }}
                        >
                          <img 
                            src={player?.photoUrl || generatePlayerAvatarPng(player?.number ?? 0, player?.name ?? '', '#2563eb')} 
                            data-player-photo="true" 
                            className="w-full h-full object-cover rounded-full block" 
                            referrerPolicy="no-referrer" 
                            alt={player?.name} 
                          />
                        </div>
                        <div>
                          <p className="font-black text-zinc-900 text-xs">{(player?.name || '').split(' ')[0]}</p>
                          <p className="text-[8.5px] text-zinc-400 font-bold uppercase">
                            {(() => {
                              const teamName = data.teams?.find(t => t.id === player?.teamId)?.name;
                              return teamName ? (t(teamName as any) || teamName) : '';
                            })()}
                          </p>
                        </div>
                      </div>
                      <div className="flex justify-between items-end">
                        <div>
                          <p className="text-2xl font-black text-emerald-600">{stats.goals}</p>
                          <p className="text-[8.5px] text-zinc-400 font-bold uppercase">{t('goals')}</p>
                        </div>
                        <div className="text-right">
                          <p className="text-lg font-black text-blue-600">{stats.assists}</p>
                          <p className="text-[8.5px] text-zinc-400 font-bold uppercase">{t('assists')}</p>
                        </div>
                      </div>
                    </div>
                  );
                })}
            </div>
          </div>
        )}

        {type === 'teams' && data.teams && (
          <div className="space-y-4">
            <div className="space-y-2">
              <h3 className="text-[9px] font-black text-zinc-400 uppercase tracking-widest border-b border-zinc-100 pb-1">{t('localTeams')}</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {data.teams.filter(t => !t.isRival).map(tObj => (
                  <div key={tObj.id} className="flex items-center gap-2.5 bg-zinc-50 p-2 rounded-lg border border-zinc-200">
                    <TeamCrest team={tObj} size={32} className="shrink-0" />
                    <span className="font-bold text-zinc-900 text-xs">{t(tObj.name as any) || tObj.name}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="space-y-2">
              <h3 className="text-[9px] font-black text-zinc-400 uppercase tracking-widest border-b border-zinc-100 pb-1">{t('rivalTeams')}</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {data.teams.filter(t => t.isRival).map(tObj => (
                  <div key={tObj.id} className="flex items-center gap-2.5 bg-zinc-50 p-2 rounded-lg border border-zinc-200">
                    <TeamCrest team={tObj} size={32} className="shrink-0" />
                    <span className="font-bold text-zinc-900 text-xs">{t(tObj.name as any) || tObj.name}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {type === 'dashboard' && (
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-3">
              <div className="bg-emerald-50 border border-emerald-100 p-3 rounded-xl text-center shadow-2xs">
                <Users className="w-5 h-5 text-emerald-600 mx-auto mb-1" />
                <p className="text-xl font-black text-zinc-900">{data.players?.length || 0}</p>
                <p className="text-[8.5px] text-zinc-400 uppercase font-bold">{t('totalPlayers')}</p>
              </div>
              <div className="bg-blue-50 border border-blue-100 p-3 rounded-xl text-center shadow-2xs">
                <Trophy className="w-5 h-5 text-blue-600 mx-auto mb-1" />
                <p className="text-xl font-black text-zinc-900">{data.teams?.length || 0}</p>
                <p className="text-[8.5px] text-zinc-400 uppercase font-bold">{t('teams')}</p>
              </div>
              <div className="bg-purple-50 border border-purple-100 p-3 rounded-xl text-center shadow-2xs">
                <Calendar className="w-5 h-5 text-purple-600 mx-auto mb-1" />
                <p className="text-xl font-black text-zinc-900">{data.matches?.length || 0}</p>
                <p className="text-[8.5px] text-zinc-400 uppercase font-bold">{t('playedMatches')}</p>
              </div>
            </div>

            <div className="space-y-2">
              <h3 className="font-bold text-zinc-400 uppercase tracking-widest text-[9px]">{t('matchHistory')}</h3>
              <div className="space-y-1.5">
                {[...(data.matches || [])].sort((a, b) => (b.startTime || 0) - (a.startTime || 0)).map((m, idx) => (
                  <div key={m.id ? `${m.id}-${idx}` : idx} className="bg-zinc-50 p-2.5 rounded-lg border border-zinc-200 flex justify-between items-center shadow-2xs">
                    <div>
                      <p className="text-[8.5px] text-zinc-400 uppercase font-bold">{m.eventType} - {m.date || new Date(m.startTime || 0).toLocaleDateString()}</p>
                      <div className="flex items-center gap-2 mt-0.5">
                        <span className="font-bold text-zinc-900 text-xs">
                          {(() => {
                            const teamName = data.teams?.find(t => t.id === m.teamAId)?.name;
                            return teamName ? (t(teamName as any) || teamName) : '';
                          })()}
                        </span>
                        <span className="text-emerald-600 font-black text-xs">{m.scoreA} - {m.scoreB}</span>
                        <span className="font-bold text-zinc-900 text-xs">
                          {(() => {
                            const teamName = data.teams?.find(t => t.id === m.teamBId)?.name;
                            return teamName ? (t(teamName as any) || teamName) : '';
                          })()}
                        </span>
                      </div>
                      {m.location && (
                        <a
                          href={getGoogleMapsUrl(m.location)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[8.5px] text-emerald-600 hover:underline mt-0.5 italic block"
                          title="Abrir en Google Maps"
                        >
                          📍 {m.location}
                        </a>
                      )}
                    </div>
                    <div className="text-right">
                      <p className="text-[8.5px] text-zinc-400 uppercase font-bold">{t('totalDuration')}</p>
                      <p className="font-mono text-[9px] text-zinc-600">{Math.floor((m.globalDuration || 0) / 60)}m {Math.floor((m.globalDuration || 0) % 60)}s</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
      
      {/* Formal Document Footer */}
      <div className="mt-2 pt-2 border-t border-zinc-200 flex items-center justify-between gap-1 text-[8px] text-zinc-500 font-medium">
        <p className="font-black text-zinc-700 uppercase tracking-wider">
          Futsal Pro Manager • {t('officialMatchReport' as any) || t('matchReport')}
        </p>
        <div className="flex items-center gap-2 text-zinc-400">
          <span>Pág. 1 / 1</span>
        </div>
      </div>
    </div>
  );
};

export const ReportPreview = React.memo(ReportPreviewComponent);

