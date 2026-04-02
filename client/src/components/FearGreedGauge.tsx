import { motion } from 'framer-motion';

interface FearGreedGaugeProps {
  value: number;
  isLoading?: boolean;
}

function getGaugeColor(value: number): string {
  if (value >= 75) return '#22c55e';
  if (value >= 50) return '#eab308';
  if (value >= 25) return '#f97316';
  return '#ef4444';
}

function getGaugeLabel(value: number): { text: string; emoji: string } {
  if (value >= 80) return { text: '극도의 광기', emoji: '🚀' };
  if (value >= 60) return { text: '시장 미쳐날뛰는 중', emoji: '🔥' };
  if (value >= 40) return { text: '중립', emoji: '↔️' };
  if (value >= 20) return { text: '불안감 확산', emoji: '😰' };
  return { text: '극도의 공포', emoji: '😱' };
}

export function FearGreedGauge({ value, isLoading }: FearGreedGaugeProps) {
  const clampedValue = Math.max(0, Math.min(100, value));
  const rotation = (clampedValue / 100) * 180 - 90;
  const color = getGaugeColor(clampedValue);
  const label = getGaugeLabel(clampedValue);

  if (isLoading) {
    return (
      <div className="bg-slate-800/50 rounded-xl p-4 animate-pulse">
        <div className="h-[120px] flex items-center justify-center">
          <div className="w-[180px] h-[90px] bg-slate-700/50 rounded-t-full" />
        </div>
      </div>
    );
  }

  return (
    <div className="bg-gradient-to-br from-slate-800/80 to-slate-900/80 rounded-xl p-4 border border-slate-700/50" data-testid="fear-greed-gauge">
      <div className="flex items-center gap-2 mb-3">
        <span className="text-lg">{label.emoji}</span>
        <h3 className="text-sm font-bold text-white">Fear & Greed Index</h3>
      </div>

      <div className="relative flex justify-center">
        <svg viewBox="0 0 200 110" className="w-[200px] h-[110px]">
          <defs>
            <linearGradient id="gaugeGradient" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#ef4444" />
              <stop offset="25%" stopColor="#f97316" />
              <stop offset="50%" stopColor="#eab308" />
              <stop offset="75%" stopColor="#84cc16" />
              <stop offset="100%" stopColor="#22c55e" />
            </linearGradient>
          </defs>

          <path
            d="M 20 100 A 80 80 0 0 1 180 100"
            fill="none"
            stroke="url(#gaugeGradient)"
            strokeWidth="12"
            strokeLinecap="round"
          />

          <path
            d="M 20 100 A 80 80 0 0 1 180 100"
            fill="none"
            stroke="rgba(255,255,255,0.1)"
            strokeWidth="14"
            strokeLinecap="round"
          />

          <motion.g
            initial={{ rotate: -90 }}
            animate={{ rotate: rotation }}
            transition={{ type: 'spring', stiffness: 60, damping: 15 }}
            style={{ transformOrigin: '100px 100px' }}
          >
            <line
              x1="100"
              y1="100"
              x2="100"
              y2="35"
              stroke={color}
              strokeWidth="4"
              strokeLinecap="round"
            />
            <circle cx="100" cy="100" r="8" fill={color} />
            <circle cx="100" cy="100" r="4" fill="#1e293b" />
          </motion.g>

          <text x="25" y="108" fill="#94a3b8" fontSize="8" fontWeight="bold">공포</text>
          <text x="165" y="108" fill="#94a3b8" fontSize="8" fontWeight="bold">광기</text>
        </svg>
      </div>

      <div className="text-center mt-2">
        <motion.div
          key={clampedValue}
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="inline-flex items-center gap-2"
        >
          <span className="text-2xl font-bold" style={{ color }}>
            {clampedValue}
          </span>
          <span className="text-sm text-slate-400 font-medium">
            {label.text}
          </span>
        </motion.div>
      </div>

      <p className="text-xs text-slate-500 text-center mt-2">
        머니 카테고리 뉴스 열기 지수 기반
      </p>
    </div>
  );
}
