/**
 * Step 13: Smart Chip Component
 * 
 * 말풍선 하단에 표시되는 알약 버튼 (Deep Dive 트리거)
 * - 클릭 시 해당 노드의 심화 브리핑 화면으로 전환
 */

import { motion } from 'framer-motion';

export interface SmartChipData {
  targetNodeId: 'time' | 'compare' | 'fact' | 'future';
  label: string;
  contextForNode?: string;
}

interface SmartChipProps {
  chip: SmartChipData;
  mode: 'HARD' | 'SOFT';
  onClick: (chip: SmartChipData) => void;
}

const NODE_COLORS: Record<string, string> = {
  time: '#3B82F6',
  compare: '#10B981',
  fact: '#F59E0B',
  future: '#8B5CF6'
};

const NODE_ICONS: Record<string, Record<string, string>> = {
  HARD: {
    time: '🕰️',
    compare: '📊',
    fact: '🕵️',
    future: '⚖️'
  },
  SOFT: {
    time: '🎞️',
    compare: '👀',
    fact: '📢',
    future: '🔮'
  }
};

export function SmartChip({ chip, mode, onClick }: SmartChipProps) {
  const color = NODE_COLORS[chip.targetNodeId];
  const icon = NODE_ICONS[mode]?.[chip.targetNodeId] || '💡';

  return (
    <motion.button
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      whileHover={{ scale: 1.02 }}
      whileTap={{ scale: 0.98 }}
      onClick={() => onClick(chip)}
      className="inline-flex items-center gap-1.5 mt-2 px-3 py-1.5 rounded-full text-xs font-medium border transition-all"
      style={{
        backgroundColor: `${color}15`,
        borderColor: `${color}40`,
        color: color
      }}
      data-testid={`smart-chip-${chip.targetNodeId}`}
    >
      <span>{icon}</span>
      <span>{chip.label}</span>
      <span className="text-[10px] opacity-60">›</span>
    </motion.button>
  );
}

export default SmartChip;
