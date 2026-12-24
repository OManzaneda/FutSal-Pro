import React, { useMemo } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine, Cell } from 'recharts';
import { Player, MatchEvent } from '../types';
import { formatTime } from '../lib/matchUtils';
import { Trophy, Award, AlertTriangle, ArrowLeftRight, Clock, Timer, LogIn, LogOut, Play, Flag, Square, User, Users, Activity, Target, Zap, Flame, Star, Heart, Shield, Sword, ZapOff, XCircle, CheckCircle, Info, Megaphone, Triangle, Footprints, UserPlus, UserMinus, ClipboardList, MessageSquare, Download, Circle, Disc, MapPin, Calendar, History, RectangleVertical, CircleDot } from 'lucide-react';
import { SoccerBallIcon } from './SoccerBallIcon';

interface PlayerTimeChartProps {
  players: Player[];
  rotationSchedule?: { time: number; onPitch: string[]; offPitch: string[] }[];
  events?: MatchEvent[];
  initialLineup?: string[];
  totalMatchTime: number;
  periodDuration?: number;
  periods?: number;
  myTeamId?: string;
  onPlayerClick?: (playerId: string) => void;
  onEventDoubleClick?: (event: MatchEvent) => void;
  eventIconSettings?: Record<string, {
    iconName: string;
    iconColor: string;
    bgColor: string;
  }>;
}

const AVAILABLE_ICONS: Record<string, any> = {
  Trophy, Award, AlertTriangle, Activity, Target, ArrowLeftRight, Clock, Timer, 
  Play, Flag, Square, User, Users, Zap, Flame, Star, Heart, Shield, Sword, 
  ZapOff, XCircle, CheckCircle, Info,
  Ball: SoccerBallIcon, BallDot: CircleDot, SoccerBall: SoccerBallIcon, Card: RectangleVertical, Whistle: Megaphone, Cone: Triangle, Steps: Footprints,
  Team: Users, SubIn: UserPlus, SubOut: UserMinus, Location: MapPin,
  Calendar, History, Tactics: ClipboardList, Notes: MessageSquare,
  Export: Download, Circle, Disc
};

const CustomEventLabel = (props: any) => {
  const { viewBox, fill, offset, type, dx = 0, eventIconSettings } = props;
  const x = viewBox?.x || props.x || 0;
  const y = viewBox?.y || props.y || 0;
  
  const getIcon = () => {
    const size = 12;
    
    // Check for custom icon settings
    const category = props.teamId === props.myTeamId ? 'MY_TEAM' : 'RIVAL_TEAM';
    const custom = eventIconSettings?.[type + '_' + category] || eventIconSettings?.[type];
    
    if (custom) {
      const IconComp = AVAILABLE_ICONS[custom.iconName] || Trophy;
      return <IconComp size={size} style={{ color: custom.iconColor }} />;
    }

    switch (type) {
      case 'GOAL': return <Trophy size={size} color={fill} />;
      case 'ASSIST': return <Award size={size} color={fill} />;
      case 'YELLOW_CARD': return <div style={{ width: 8, height: 12, backgroundColor: fill, borderRadius: 2 }} />;
      case 'RED_CARD': return <div style={{ width: 8, height: 12, backgroundColor: fill, borderRadius: 2 }} />;
      case 'FOUL': return <AlertTriangle size={size} color={fill} />;
      case 'SUBSTITUTION': return <ArrowLeftRight size={size} color={fill} />;
      case 'SUB_IN': return <LogIn size={size} color={fill} />;
      case 'SUB_OUT': return <LogOut size={size} color={fill} />;
      case 'TIMEOUT': return <Clock size={size} color={fill} />;
      case 'PERIOD_START': return <Play size={size} color={fill} />;
      case 'PERIOD_END': return <Flag size={size} color={fill} />;
      case 'BREAK_START': return <Timer size={size} color={fill} />;
      case 'BREAK_END': return <Square size={size} fill={fill} />;
      case 'STARTER': return <User size={size} color={fill} />;
      case 'CONVOCADO': return <Users size={size} color={fill} />;
      case 'UNCALLED': return <Users size={size} color={fill} />;
      case 'BREAK': return <Timer size={size} color={fill} />;
      default: return null;
    }
  };

  const isRed = fill === '#ef4444';
  const isGreen = fill === '#10b981';
  const bgClass = isRed ? 'bg-red-500/20 border-red-500/20' : isGreen ? 'bg-emerald-400/20 border-emerald-400/20' : 'bg-zinc-500/20 border-zinc-500/20';

  return (
    <g transform={`translate(${x + dx},${y - offset})`} style={{ pointerEvents: 'none' }}>
      <foreignObject x={-12} y={-12} width={24} height={24} style={{ pointerEvents: 'none' }}>
        <div className={`w-6 h-6 rounded-lg flex items-center justify-center border ${bgClass}`} style={{ 
          pointerEvents: 'none',
          backgroundColor: (() => {
            const category = props.teamId === props.myTeamId ? 'MY_TEAM' : 'RIVAL_TEAM';
            const custom = eventIconSettings?.[type + '_' + category] || eventIconSettings?.[type];
            return custom?.bgColor;
          })(),
          borderColor: (() => {
            const category = props.teamId === props.myTeamId ? 'MY_TEAM' : 'RIVAL_TEAM';
            const custom = eventIconSettings?.[type + '_' + category] || eventIconSettings?.[type];
            return custom?.bgColor;
          })()
        }}>
          {getIcon()}
        </div>
      </foreignObject>
    </g>
  );
};

const PlayerTimeChartComponent: React.FC<PlayerTimeChartProps> = ({ players, rotationSchedule, events, initialLineup, totalMatchTime, periodDuration = 25, periods = 2, myTeamId, onPlayerClick, onEventDoubleClick, eventIconSettings }) => {
  const SEPARATOR_DURATION = 60; // 1 minute

  const periodActualDurations = useMemo(() => {
    const durations: number[] = [];
    for (let p = 1; p <= periods; p++) {
      const periodEvents = (events || []).filter(e => e.period === p);
      const lastEventTimestamp = periodEvents.length > 0 
        ? Math.max(...periodEvents.map(e => e.timestamp)) 
        : 0;
      durations[p] = Math.max(periodDuration * 60, lastEventTimestamp);
    }
    return durations;
  }, [events, periods, periodDuration]);

  const periodVisualDurations = useMemo(() => {
    const vDurations: number[] = [];
    for (let p = 1; p <= periods; p++) {
      const timeoutCount = (events || []).filter(e => e.period === p && e.type === 'TIMEOUT').length;
      vDurations[p] = periodActualDurations[p] + (timeoutCount * SEPARATOR_DURATION);
    }
    return vDurations;
  }, [periodActualDurations, events, periods]);

  const periodVisualStarts = useMemo(() => {
    const starts: number[] = [];
    let currentVisualTime = 0;
    for (let p = 1; p <= periods; p++) {
      starts[p] = currentVisualTime;
      currentVisualTime += periodVisualDurations[p] + SEPARATOR_DURATION;
    }
    return starts;
  }, [periodVisualDurations, periods]);

  const getVisualTime = (period: number, timestamp: number, isEvent = false, eventType?: string) => {
    let visualTime = periodVisualStarts[period] + timestamp;
    
    // Add timeouts in this period before this timestamp
    const periodTimeouts = (events || []).filter(e => e.period === period && e.type === 'TIMEOUT').sort((a, b) => a.timestamp - b.timestamp);
    for (const timeout of periodTimeouts) {
      if (timestamp > timeout.timestamp) {
        visualTime += SEPARATOR_DURATION;
      } else if (timestamp === timeout.timestamp && isEvent && eventType === 'TIMEOUT') {
        visualTime += SEPARATOR_DURATION / 2;
      }
    }
    
    return visualTime;
  };

  const visualTotalTime = periodVisualStarts[periods] + periodVisualDurations[periods];

  const chartData = useMemo(() => {
    const playerTimeMap: Record<string, { start: {p: number, t: number}, end: {p: number, t: number} }[]> = {};
    
    // Sort players by dorsal
    const sortedPlayers = [...players].sort((a, b) => (a.number || 0) - (b.number || 0));
    
    sortedPlayers.forEach(p => playerTimeMap[p.id] = []);

    if (rotationSchedule) {
      // Calculate from rotationSchedule
      rotationSchedule.forEach((step, i) => {
        const nextStep = rotationSchedule[i + 1];
        const endTime = nextStep ? nextStep.time : totalMatchTime;
        
        // Convert absolute time to (period, timestamp)
        const getPAndT = (absTime: number) => {
          const p = Math.min(periods, Math.floor(absTime / (periodDuration * 60)) + 1);
          const t = absTime - (p - 1) * periodDuration * 60;
          return { p, t };
        };

        const start = getPAndT(step.time);
        const end = getPAndT(endTime);

        step.onPitch.forEach(pNum => {
          const player = sortedPlayers.find(p => String(p.number || p.name.substring(0, 2)) === pNum);
          if (player && playerTimeMap[player.id]) {
            playerTimeMap[player.id].push({ start, end });
          }
        });
      });
    } else if (events) {
      const onPitch = new Set<string>();
      const lastEventTime = new Map<string, {p: number, t: number}>();
      const sortedEvents = [...events].sort((a, b) => {
        if (a.period !== b.period) return a.period - b.period;
        return a.timestamp - b.timestamp;
      });

      // Initialize starters from initialLineup or events
      if (initialLineup && initialLineup.length > 0) {
        initialLineup.forEach(playerId => {
          onPitch.add(playerId);
          lastEventTime.set(playerId, { p: 1, t: 0 });
        });
      } else {
        sortedEvents.forEach(event => {
          if (event.type === 'STARTER' || (event.type === 'CONVOCADO' && event.isStarter)) {
            onPitch.add(event.playerId);
            lastEventTime.set(event.playerId, { p: 1, t: 0 });
          }
        });
      }

      sortedEvents.forEach(event => {
        if (event.type === 'SUB_IN') {
          onPitch.add(event.playerId);
          lastEventTime.set(event.playerId, { p: event.period, t: event.timestamp });
        } else if (event.type === 'SUB_OUT') {
          const startTime = lastEventTime.get(event.playerId);
          if (startTime !== undefined && playerTimeMap[event.playerId]) {
            playerTimeMap[event.playerId].push({ start: startTime, end: { p: event.period, t: event.timestamp } });
          }
          onPitch.delete(event.playerId);
        } else if (event.type === 'SUBSTITUTION') {
          // Player In
          if (event.playerId && event.playerId !== 'BENCH') {
            onPitch.add(event.playerId);
            lastEventTime.set(event.playerId, { p: event.period, t: event.timestamp });
          }
          // Player Out
          if (event.relatedPlayerId && event.relatedPlayerId !== 'BENCH') {
            const startTime = lastEventTime.get(event.relatedPlayerId);
            if (startTime !== undefined && playerTimeMap[event.relatedPlayerId]) {
              playerTimeMap[event.relatedPlayerId].push({ start: startTime, end: { p: event.period, t: event.timestamp } });
            }
            onPitch.delete(event.relatedPlayerId);
          }
        }
      });
      
      onPitch.forEach(playerId => {
        const startTime = lastEventTime.get(playerId);
        if (startTime !== undefined && playerTimeMap[playerId]) {
          playerTimeMap[playerId].push({ start: startTime, end: { p: periods, t: periodActualDurations[periods] } });
        }
      });
    }

    return sortedPlayers.map(p => {
      const intervals = playerTimeMap[p.id] || [];
      
      // Split intervals by period breaks and timeouts
      const visualIntervals: {start: number, end: number}[] = [];
      intervals.forEach(interval => {
        // If interval spans multiple periods, split it
        for (let prd = interval.start.p; prd <= interval.end.p; prd++) {
          const startT = (prd === interval.start.p) ? interval.start.t : 0;
          const endT = (prd === interval.end.p) ? interval.end.t : periodActualDurations[prd];
          
          if (startT >= endT) continue;

          // Further split by timeouts in this period
          const periodTimeouts = (events || [])
            .filter(e => e.period === prd && e.type === 'TIMEOUT' && e.timestamp > startT && e.timestamp < endT)
            .sort((a, b) => a.timestamp - b.timestamp);
          
          let lastT = startT;
          periodTimeouts.forEach(timeout => {
            visualIntervals.push({
              start: getVisualTime(prd, lastT),
              end: getVisualTime(prd, timeout.timestamp)
            });
            lastT = timeout.timestamp;
          });
          
          visualIntervals.push({
            start: getVisualTime(prd, lastT),
            end: getVisualTime(prd, endT)
          });
        }
      });

      // Real total time (excluding gaps)
      const totalTime = intervals.reduce((acc, interval) => {
        let duration = 0;
        if (interval.start.p === interval.end.p) {
          duration = interval.end.t - interval.start.t;
        } else {
          duration += (periodActualDurations[interval.start.p] - interval.start.t);
          for (let prd = interval.start.p + 1; prd < interval.end.p; prd++) {
            duration += periodActualDurations[prd];
          }
          duration += interval.end.t;
        }
        return acc + duration;
      }, 0);
      
      const dataPoint: any = {
        id: p.id,
        name: `${p.number || '-'} ${p.name.split(' ')[0]}`,
        fullName: p.name,
        totalTime: totalTime,
        formattedTotalTime: formatTime(totalTime),
      };
      
      visualIntervals.forEach((interval, i) => {
        dataPoint[`start${i}`] = interval.start;
        dataPoint[`duration${i}`] = interval.end - interval.start;
      });
      
      return dataPoint;
    });
  }, [players, rotationSchedule, events, initialLineup, periods, periodDuration, periodActualDurations, periodVisualStarts, periodVisualDurations, getVisualTime]);

  const formatXAxis = (tickItem: number) => {
    return String(Math.floor(tickItem / 60));
  };

  const xAxisTicks = useMemo(() => {
    const ticks: { visualTime: number, label: string }[] = [];
    for (let p = 1; p <= periods; p++) {
      const periodStartClock = (p - 1) * periodDuration;
      const periodDurationMin = periodActualDurations[p] / 60;
      
      for (let m = 0; m <= periodDurationMin; m += 5) {
        const clockTime = periodStartClock + m;
        const timestamp = m * 60;
        ticks.push({
          visualTime: getVisualTime(p, timestamp),
          label: String(clockTime)
        });
      }
      
      if (Math.floor(periodDurationMin) % 5 !== 0) {
        const clockTime = periodStartClock + periodDurationMin;
        ticks.push({
          visualTime: getVisualTime(p, periodActualDurations[p]),
          label: clockTime.toFixed(0)
        });
      }
    }
    return ticks;
  }, [periods, periodDuration, periodActualDurations, getVisualTime]);

  const eventDivs = useMemo(() => {
    const filteredEvents = events?.filter(e => 
      e.type !== 'SUBSTITUTION' && 
      e.type !== 'SUB_IN' && 
      e.type !== 'SUB_OUT' && 
      e.type !== 'STARTER' && 
      e.type !== 'CONVOCADO' && 
      e.type !== 'UNCALLED' &&
      e.type !== 'PERIOD_START' &&
      e.type !== 'PERIOD_END' &&
      e.type !== 'BREAK_START' &&
      e.type !== 'BREAK_END'
    ) || [];
    
    // Sort all events by time
    const sortedEvents = filteredEvents.map(e => {
      const visualTime = getVisualTime(e.period, e.timestamp, true, e.type);
      let color = '#a1a1aa';
      if (['GOAL', 'YELLOW_CARD', 'RED_CARD', 'FOUL', 'ASSIST', 'TIMEOUT', 'SUBSTITUTION'].includes(e.type)) {
        const teamId = e.teamId || (e.playerId ? players.find(p => p.id === e.playerId)?.teamId : undefined);
        if (teamId === myTeamId) {
          const myTeamSetting = eventIconSettings?.['MY_TEAM'];
          color = myTeamSetting?.iconColor || '#3b82f6'; // Blue
        } else if (teamId) {
          const rivalTeamSetting = eventIconSettings?.['RIVAL_TEAM'];
          color = rivalTeamSetting?.iconColor || '#3f3f46'; // Dark Gray
        }
      }
      return { ...e, visualTime, color };
    }).sort((a, b) => a.visualTime - b.visualTime);

    // PROPOSED SINGLE LINE LAYOUT
    let lastDisplayLeft = -10;
    const minSpacing = 3.5; // Minimum % spacing between icons

    const iconElements: React.ReactNode[] = [];
    const connectionLines: React.ReactNode[] = [];

    sortedEvents.forEach((e, idx) => {
      const originalLeft = (e.visualTime / visualTotalTime) * 100;
      let displayLeft = originalLeft;
      
      // Spread icons horizontally if they overlap
      if (displayLeft < lastDisplayLeft + minSpacing) {
        displayLeft = lastDisplayLeft + minSpacing;
      }
      lastDisplayLeft = displayLeft;

      const getIcon = (type: string, color: string, eventPeriod: number, eventTimestamp: number) => {
          const size = 12; // Slightly larger for professional look
          
          // Check for custom settings
          let eventTypeKey = type;
          if (type === 'FOUL') {
            const event = events?.find(ev => ev.period === eventPeriod && ev.timestamp === eventTimestamp && ev.type === 'FOUL');
            if (event?.foulType === 'NON_ACCUMULABLE') eventTypeKey = 'FOUL_NON_ACCUMULABLE';
            else if (event?.foulType === 'PENALTY' || event?.foulType === 'DOUBLE_PENALTY') eventTypeKey = 'FOUL_PENALTY';
            else eventTypeKey = 'FOUL_ACCUMULABLE';
          }

          const event = events?.find(ev => ev.period === eventPeriod && ev.timestamp === eventTimestamp && ev.type === type);
          const category = event?.teamId === myTeamId ? 'MY_TEAM' : (event?.teamId ? 'RIVAL_TEAM' : 'SYSTEM');
          const custom = eventIconSettings?.[eventTypeKey + '_' + category] || eventIconSettings?.[eventTypeKey];
          
          if (custom) {
            const IconComp = AVAILABLE_ICONS[custom.iconName] || Trophy;
            return (
              <div 
                className="w-6 h-6 rounded-md flex items-center justify-center border shadow-sm"
                style={{ backgroundColor: custom.bgColor, borderColor: custom.bgColor }}
              >
                <IconComp size={size} style={{ color: custom.iconColor }} />
              </div>
            );
          }

          const myTeamSetting = eventIconSettings?.['MY_TEAM'];
          const rivalTeamSetting = eventIconSettings?.['RIVAL_TEAM'];
          const isBlue = color === (myTeamSetting?.iconColor || '#3b82f6');
          const isRival = color === (rivalTeamSetting?.iconColor || '#3f3f46');
          
          let bgClass = isBlue ? 'bg-blue-500/20 border-blue-500/30' : isRival ? 'bg-zinc-800 border-zinc-700' : 'bg-zinc-500/20 border-zinc-500/30';
          let customBg = isBlue ? myTeamSetting?.bgColor : isRival ? rivalTeamSetting?.bgColor : undefined;
          
          // Fix card colors: Cards should always be yellow/red regardless of team
          let iconColor = isRival ? '#a1a1aa' : color;
          if (type === 'YELLOW_CARD') iconColor = '#fbbf24'; // yellow-400
          if (type === 'RED_CARD') iconColor = '#ef4444'; // red-500

          const icon = (() => {
            switch (type) {
              case 'GOAL': return <Trophy size={size} color={iconColor} />;
              case 'ASSIST': return <Award size={size} color={iconColor} />;
              case 'YELLOW_CARD': return <div style={{ width: 8, height: 10, backgroundColor: iconColor, borderRadius: 2 }} />;
              case 'RED_CARD': return <div style={{ width: 8, height: 10, backgroundColor: iconColor, borderRadius: 2 }} />;
              case 'FOUL': {
                const event = events?.find(ev => ev.period === eventPeriod && ev.timestamp === eventTimestamp && ev.type === 'FOUL');
                if (event?.foulType === 'NON_ACCUMULABLE') return <Activity size={size} color={iconColor} />;
                if (event?.foulType === 'PENALTY' || event?.foulType === 'DOUBLE_PENALTY') return <Target size={size} color={iconColor} />;
                return <AlertTriangle size={size} color={iconColor} />;
              }
              case 'SUBSTITUTION': return <ArrowLeftRight size={size} color={iconColor} />;
              case 'TIMEOUT': return <Clock size={size} color={iconColor} />;
              case 'PERIOD_START': return <Play size={size} color={iconColor} />;
              case 'PERIOD_END': return <Flag size={size} color={iconColor} />;
              case 'BREAK_START': return <Timer size={size} color={iconColor} />;
              case 'BREAK_END': return <Square size={size} fill={iconColor} />;
              default: return <div style={{ width: 6, height: 6, backgroundColor: iconColor, borderRadius: '50%' }} />;
            }
          })();

          return (
            <div 
              className={`w-6 h-6 rounded-md flex items-center justify-center border shadow-sm ${!customBg ? bgClass : ''}`}
              style={customBg ? { backgroundColor: customBg, borderColor: customBg } : {}}
            >
              {icon}
            </div>
          );
      };

      connectionLines.push(
        <line 
          key={`line-${idx}`} 
          x1={`${originalLeft}%`} y1="0" 
          x2={`${displayLeft}%`} y2="12" 
          stroke="currentColor" 
          className="text-zinc-600/50" 
          strokeWidth="1.5" 
        />
      );

      iconElements.push(
        <div
          key={`event-${e.period}-${e.timestamp}-${e.type}-${idx}`}
          className="absolute z-30 flex flex-col items-center cursor-pointer pointer-events-auto transition-transform hover:scale-110 hover:z-40"
          style={{ left: `${displayLeft}%`, top: '12px', transform: 'translateX(-50%)' }}
          onDoubleClick={() => onEventDoubleClick?.(e)}
          title={`${e.type}: ${formatTime(e.timestamp)} (Doble clic para editar)`}
        >
          {getIcon(e.type, e.color, e.period, e.timestamp)}
        </div>
      );
    });

    return { iconElements, connectionLines };
  }, [events, periodDuration, myTeamId, players, visualTotalTime, eventIconSettings, getVisualTime]);

  const CustomTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;
      return (
        <div className="bg-zinc-900 border border-white/10 p-2 rounded-lg shadow-xl">
          <p className="text-white font-bold text-xs mb-1">{data.fullName}</p>
          <p className="text-emerald-400 font-mono text-[10px]">Total: {formatTime(data.totalTime)}</p>
        </div>
      );
    }
    return null;
  };

  const CustomYAxisTick = ({ x, y, payload }: any) => {
    const dataPoint = chartData.find(d => d.id === payload.value);
    if (!dataPoint) return null;
    return (
      <g transform={`translate(${x},${y})`}>
        <text x={0} y={0} dy={4} textAnchor="end" fill="#a1a1aa" fontSize={9} fontWeight="bold">
          {dataPoint.name}
        </text>
      </g>
    );
  };

  const CustomRightYAxisTick = ({ x, y, payload }: any) => {
    const dataPoint = chartData.find(d => d.id === payload.value);
    if (!dataPoint) return null;
    return (
      <g transform={`translate(${x},${y})`}>
        <text x={0} y={0} dy={4} textAnchor="start" fill="#10b981" fontSize={9} fontWeight="bold">
          {dataPoint.formattedTotalTime}
        </text>
      </g>
    );
  };

  const chartHeight = Math.max(400, chartData.length * 35 + 100);
  console.log('PlayerTimeChart chartData:', chartData);

  return (
    <div className="w-full mt-4 bg-zinc-900/50 border border-zinc-800 rounded-2xl p-2 text-zinc-200 select-none overflow-x-auto custom-scrollbar">
      <div className="min-w-[800px] p-4 grid grid-cols-[max-content_1fr_max-content] gap-x-2 gap-y-1 items-center">
        {/* Header Row */}
        <div className="text-[10px] font-bold text-zinc-500 pb-6 truncate">Player</div>
        <div className="relative h-24 flex items-end pb-1">
          {/* Timeline Ticks (Simplified) */}
          {xAxisTicks.map((tick, i) => (
            <div 
              key={`${tick.visualTime}-${i}`} 
              className="absolute bottom-0 text-[9px] text-zinc-500 font-mono border-l border-zinc-800 pl-0.5 h-4 flex items-center"
              style={{ left: `${(tick.visualTime / visualTotalTime) * 100}%` }}
            >
              {tick.label}'
            </div>
          ))}
          {/* Period Bars */}
          {Array.from({ length: periods }).map((_, i) => {
            const p = i + 1;
            const start = periodVisualStarts[p];
            const duration = periodVisualDurations[p];
            const left = (start / visualTotalTime) * 100;
            const width = (duration / visualTotalTime) * 100;
            
            // Calculate dots for each minute to align with timeline
            const dots = [];
            const periodDurMin = Math.floor(periodActualDurations[p] / 60);
            for (let m = 0; m <= periodDurMin; m++) {
              const vTime = getVisualTime(p, m * 60);
              const relPos = ((vTime - start) / duration) * 100;
              dots.push(relPos);
            }

            return (
              <div 
                key={`period-bar-${p}`}
                className="absolute bottom-5 h-5 bg-white rounded-sm flex items-center justify-center overflow-hidden"
                style={{ 
                  left: `${left}%`, 
                  width: `${width}%`,
                }}
              >
                {/* Individual Dots aligned with minutes */}
                {dots.map((pos, dotIdx) => (
                  <div 
                    key={dotIdx}
                    className="absolute w-1 h-1 bg-black/20 rounded-full"
                    style={{ left: `${pos}%`, transform: 'translateX(-50%)' }}
                  />
                ))}
                <span className="relative z-10 text-[10px] font-black text-black bg-white px-1.5 py-0.5 rounded shadow-sm uppercase tracking-tighter">
                  Parte {p}
                </span>
              </div>
            );
          })}
          {/* Gaps / Separators */}
          {(() => {
            const gapDivs: React.ReactNode[] = [];
            
            // Period breaks
            for (let p = 1; p < periods; p++) {
              gapDivs.push(
                <div 
                  key={`break-${p}`}
                  className="absolute top-0 bottom-0 bg-zinc-800/40 border-x border-white/5 z-0"
                  style={{ 
                    left: `${(getVisualTime(p, periodActualDurations[p]) / visualTotalTime) * 100}%`,
                    width: `${(SEPARATOR_DURATION / visualTotalTime) * 100}%`
                  }}
                />
              );
            }
            
            // Timeouts
            (events || []).forEach((e, i) => {
              if (e.type === 'TIMEOUT') {
                gapDivs.push(
                  <div 
                    key={`timeout-${i}`}
                    className="absolute top-0 bottom-0 bg-zinc-800/40 border-x border-white/5 z-0"
                    style={{ 
                      left: `${(getVisualTime(e.period, e.timestamp) / visualTotalTime) * 100}%`,
                      width: `${(SEPARATOR_DURATION / visualTotalTime) * 100}%`
                    }}
                  />
                );
              }
            });
            
            return gapDivs;
          })()}
          {/* Events Icons Container - Moved out of the timeline div to be below it */}
        </div>
        <div className="text-[10px] font-bold text-zinc-500 text-right pb-6">Total</div>

        {/* Icons Row - New row for icons below timeline */}
        <div />
        <div className="relative h-[40px] pointer-events-none -mt-4">
          <svg className="absolute inset-0 w-full h-full pointer-events-none" style={{ overflow: 'visible' }}>
            {eventDivs.connectionLines}
          </svg>
          {eventDivs.iconElements}
        </div>
        <div />

        {/* Player Rows */}
        {chartData.map((player) => (
          <React.Fragment key={player.id}>
            <div 
              className="text-[11px] font-medium truncate pr-2 py-0.5 hover:text-white cursor-pointer"
              onClick={() => onPlayerClick?.(player.id)}
            >
              {player.name}
            </div>
            <div 
              className="h-4 bg-zinc-800/30 rounded-sm relative cursor-pointer group"
              onClick={() => onPlayerClick?.(player.id)}
            >
              {/* Event Vertical Lines (Only where icons are) */}
              {events?.filter(e => e.type !== 'SUBSTITUTION' && e.type !== 'SUB_IN' && e.type !== 'SUB_OUT' && e.type !== 'STARTER' && e.type !== 'CONVOCADO' && e.isStarter === undefined && e.type !== 'UNCALLED' && e.type !== 'PERIOD_START' && e.type !== 'PERIOD_END' && e.type !== 'BREAK_START' && e.type !== 'BREAK_END').map((e, idx) => {
                const visualTime = getVisualTime(e.period, e.timestamp, true, e.type);
                const left = (visualTime / visualTotalTime) * 100;
                
                let color = '#a1a1aa';
                if (e.type === 'GOAL' || e.type === 'YELLOW_CARD' || e.type === 'RED_CARD' || e.type === 'FOUL' || e.type === 'ASSIST' || e.type === 'TIMEOUT' || e.type === 'SUBSTITUTION') {
                  const teamId = e.teamId || (e.playerId ? players.find(p => p.id === e.playerId)?.teamId : undefined);
                  if (e.type === 'YELLOW_CARD') color = '#fbbf24';
                  else if (e.type === 'RED_CARD') color = '#ef4444';
                  else if (teamId === myTeamId) {
                    color = '#3b82f6'; // Blue
                  } else if (teamId) {
                    color = '#3f3f46'; // Dark Gray
                  }
                }

                return (
                  <div 
                    key={idx} 
                    className="absolute top-0 bottom-0 border-l-2 opacity-30 pointer-events-none z-10" 
                    style={{ left: `${left}%`, borderColor: color }} 
                  />
                );
              })}
              
              {/* Gaps / Separators in bars */}
              {(() => {
                const gapDivs: React.ReactNode[] = [];
                
                // Period breaks
                for (let p = 1; p < periods; p++) {
                  gapDivs.push(
                    <div 
                      key={`break-bar-${p}`}
                      className="absolute top-0 bottom-0 bg-black/40 z-10"
                      style={{ 
                        left: `${(getVisualTime(p, periodActualDurations[p]) / visualTotalTime) * 100}%`,
                        width: `${(SEPARATOR_DURATION / visualTotalTime) * 100}%`
                      }}
                    />
                  );
                }
                
                // Timeouts
                (events || []).forEach((e, i) => {
                  if (e.type === 'TIMEOUT') {
                    gapDivs.push(
                      <div 
                        key={`timeout-bar-${i}`}
                        className="absolute top-0 bottom-0 bg-black/40 z-10"
                        style={{ 
                          left: `${(getVisualTime(e.period, e.timestamp) / visualTotalTime) * 100}%`,
                          width: `${(SEPARATOR_DURATION / visualTotalTime) * 100}%`
                        }}
                      />
                    );
                  }
                });
                
                return gapDivs;
              })()}

              {/* Player Time Bars */}
              {Object.keys(player)
                .filter(key => key.startsWith('duration'))
                .map((key, i) => {
                  const duration = player[key as keyof typeof player] as number;
                  const startTime = player[`start${i}` as keyof typeof player] as number;
                  if (duration === 0) return null;
                  
                  const left = (startTime / visualTotalTime) * 100;
                  const width = (duration / visualTotalTime) * 100;
                  
                  return (
                    <div
                      key={i}
                      className="absolute h-full bg-zinc-400/60 rounded-sm hover:bg-zinc-300 transition-colors z-20 border border-white/5"
                      style={{ left: `${left}%`, width: `${width}%` }}
                      onClick={(e) => {
                        e.stopPropagation();
                        onPlayerClick?.(player.id);
                      }}
                    />
                  );
                })}

              {/* Player Specific Event Markers */}
              {events?.filter(e => 
                e.playerId === player.id && 
                ['GOAL', 'YELLOW_CARD', 'RED_CARD', 'FOUL', 'ASSIST'].includes(e.type)
              ).map((e, idx) => {
                const visualTime = getVisualTime(e.period, e.timestamp, true, e.type);
                const left = (visualTime / visualTotalTime) * 100;
                
                let color = '#ffffff';
                if (e.type === 'YELLOW_CARD') color = '#fbbf24';
                else if (e.type === 'RED_CARD') color = '#ef4444';
                else if (e.type === 'GOAL') color = '#ffffff';
                else if (e.type === 'FOUL') color = '#f87171';
                else if (e.type === 'ASSIST') color = '#34d399';

                return (
                  <div 
                    key={`marker-${idx}`}
                    className="absolute top-0 bottom-0 flex items-center z-30 group"
                    style={{ left: `${left}%`, transform: 'translateX(-50%)' }}
                  >
                    {/* Larger hit area for touch */}
                    <div 
                      className="w-8 h-8 flex items-center justify-center cursor-pointer"
                      onClick={(evt) => evt.stopPropagation()}
                    >
                      <div 
                        className="w-2.5 h-2.5 rounded-full border border-white shadow-sm"
                        style={{ backgroundColor: color }}
                      />
                    </div>
                    
                    {/* Mobile-friendly detail tooltip (shows on hover or active/touch) */}
                    <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 hidden group-hover:block group-active:block z-50 pointer-events-none">
                      <div className="bg-zinc-900 text-white text-[10px] px-2 py-1 rounded-md border border-white/20 shadow-2xl whitespace-nowrap font-bold">
                        {e.type === 'GOAL' ? 'GOL' : 
                         e.type === 'YELLOW_CARD' ? 'TARJETA AMARILLA' :
                         e.type === 'RED_CARD' ? 'TARJETA ROJA' :
                         e.type === 'FOUL' ? 'FALTA' : 'ASISTENCIA'}: {formatTime(e.timestamp)}
                      </div>
                      {/* Tooltip arrow */}
                      <div className="w-2 h-2 bg-zinc-900 border-r border-b border-white/20 rotate-45 absolute -bottom-1 left-1/2 -translate-x-1/2" />
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="text-[10px] font-mono text-emerald-400 text-right">
              {player.formattedTotalTime}
            </div>
          </React.Fragment>
        ))}
      </div>
    </div>
  );
};

export const PlayerTimeChart = React.memo(PlayerTimeChartComponent);
