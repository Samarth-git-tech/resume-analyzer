import React from 'react';
import { motion } from 'framer-motion';

interface Props { value: number; label: string; size?: number }

const colorFor = (v: number) => (v >= 70 ? '#16a34a' : v >= 40 ? '#d97706' : '#dc2626');

export const ScoreGauge: React.FC<Props> = ({ value, label, size = 140 }) => {
  const v = Math.max(0, Math.min(100, value));
  const stroke = 12;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <div className="flex flex-col items-center" role="img" aria-label={`${label}: ${Math.round(v)} percent`}>
      <div className="relative" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90">
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="currentColor" strokeWidth={stroke} className="text-muted" />
          <motion.circle
            cx={size / 2} cy={size / 2} r={r} fill="none" stroke={colorFor(v)} strokeWidth={stroke} strokeLinecap="round"
            strokeDasharray={c}
            initial={{ strokeDashoffset: c }}
            animate={{ strokeDashoffset: c * (1 - v / 100) }}
            transition={{ duration: 0.9, ease: 'easeOut' }}
          />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center text-2xl font-bold">{Math.round(v)}%</div>
      </div>
      <span className="mt-2 text-sm text-muted-foreground">{label}</span>
    </div>
  );
};
