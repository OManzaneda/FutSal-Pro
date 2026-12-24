import React from 'react';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip as RechartsTooltip, Legend } from 'recharts';

interface PlayerPerformancePieChartProps {
  goals: number;
  assists: number;
  fouls: number;
  goalsLabel: string;
  assistsLabel: string;
  foulsLabel: string;
}

export const PlayerPerformancePieChart: React.FC<PlayerPerformancePieChartProps> = ({
  goals,
  assists,
  fouls,
  goalsLabel,
  assistsLabel,
  foulsLabel,
}) => {
  const data = [
    { name: goalsLabel, value: goals, color: '#eab308' },
    { name: assistsLabel, value: assists, color: '#3b82f6' },
    { name: foulsLabel, value: fouls, color: '#f97316' },
  ].filter((d) => d.value > 0);

  return (
    <ResponsiveContainer width="100%" height="100%">
      <PieChart>
        <Pie
          data={data}
          cx="50%"
          cy="50%"
          innerRadius={40}
          outerRadius={60}
          paddingAngle={5}
          dataKey="value"
        >
          {data.map((entry, index) => (
            <Cell key={`cell-${index}`} fill={entry.color} />
          ))}
        </Pie>
        <RechartsTooltip
          contentStyle={{ backgroundColor: '#18181b', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '8px' }}
          itemStyle={{ color: '#fff', fontSize: '10px' }}
        />
        <Legend verticalAlign="bottom" height={36} iconType="circle" wrapperStyle={{ fontSize: '10px' }} />
      </PieChart>
    </ResponsiveContainer>
  );
};

export default PlayerPerformancePieChart;
