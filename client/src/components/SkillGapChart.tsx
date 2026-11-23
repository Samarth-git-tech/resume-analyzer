import React from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts';

interface Props { matched: string[]; missing: string[] }

/** Matched vs missing counts. The skill lists themselves are shown as chips next to it. */
export const SkillGapChart: React.FC<Props> = ({ matched, missing }) => {
  const data = [
    { name: 'Matched', count: matched.length, color: '#16a34a' },
    { name: 'Missing', count: missing.length, color: '#dc2626' },
  ];
  return (
    <div className="h-40 w-full" role="img" aria-label={`${matched.length} skills matched, ${missing.length} missing`}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ left: 8, right: 16 }}>
          <XAxis type="number" allowDecimals={false} hide />
          <YAxis type="category" dataKey="name" width={70} tickLine={false} axisLine={false} />
          <Tooltip cursor={{ fill: 'transparent' }} />
          <Bar dataKey="count" radius={4} isAnimationActive>
            {data.map((d) => <Cell key={d.name} fill={d.color} />)}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
};
