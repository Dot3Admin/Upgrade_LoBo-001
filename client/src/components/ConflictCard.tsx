import { motion } from 'framer-motion';
import { Users } from 'lucide-react';
import type { BettingType } from '@shared/schema';

export interface ConflictData {
  id: number;
  originalTitle: string | null;
  titleType: 'conflict' | 'insight';
  conflictTitle: string;
  sideA: string | null;
  sideB: string | null;
  insightContext: string | null;
  summary: string | null;
  sourceUrl: string | null;
  category: string | null;
  createdAt: string;
  controversyScore?: number | null;
  bettingType?: BettingType | null;
  voteOptions?: string[] | null;
  resolutionCriteria?: string | null;
  coreQuestion?: string | null;
  initialSentiment?: number | null;
}

interface ConflictCardProps {
  conflict: ConflictData;
  onClick?: (conflict: ConflictData) => void;
}

const CATEGORY_CONFIG: Record<string, { icon: string; color: string; glow: string }> = {
  'NOW': { icon: '🔥', color: 'from-red-500/20 to-orange-500/20 border-red-500/50', glow: 'shadow-red-500/30' },
  'GAME': { icon: '🎮', color: 'from-purple-500/20 to-indigo-500/20 border-purple-500/50', glow: 'shadow-purple-500/30' },
  'TECH': { icon: '💻', color: 'from-cyan-500/20 to-blue-500/20 border-cyan-500/50', glow: 'shadow-cyan-500/30' },
  'MONEY': { icon: '💸', color: 'from-green-500/20 to-emerald-500/20 border-green-500/50', glow: 'shadow-green-500/30' },
  'ARENA': { icon: '🏟️', color: 'from-amber-500/20 to-yellow-500/20 border-amber-500/50', glow: 'shadow-amber-500/30' },
  'POPCORN': { icon: '🍿', color: 'from-pink-500/20 to-rose-500/20 border-pink-500/50', glow: 'shadow-pink-500/30' },
  'tech': { icon: '💻', color: 'from-cyan-500/20 to-blue-500/20 border-cyan-500/50', glow: 'shadow-cyan-500/30' },
  'business': { icon: '💼', color: 'from-amber-500/20 to-orange-500/20 border-amber-500/50', glow: 'shadow-amber-500/30' },
  'society': { icon: '🌍', color: 'from-purple-500/20 to-pink-500/20 border-purple-500/50', glow: 'shadow-purple-500/30' },
};

const DEFAULT_CATEGORY = { icon: '📰', color: 'from-gray-500/20 to-gray-600/20 border-gray-500/50', glow: 'shadow-gray-500/30' };

export function ConflictCard({ conflict, onClick }: ConflictCardProps) {
  const handleClick = () => {
    console.log('Selected topic:', conflict.conflictTitle);
    onClick?.(conflict);
  };

  const categoryConfig = CATEGORY_CONFIG[conflict.category || ''] || DEFAULT_CATEGORY;
  
  const isBettable = conflict.bettingType && 
                     conflict.bettingType !== 'NONE' && 
                     (conflict.controversyScore ?? 0) >= 6 &&
                     conflict.voteOptions && 
                     conflict.voteOptions.length >= 2 && 
                     conflict.voteOptions.length <= 6 &&
                     conflict.resolutionCriteria && 
                     conflict.resolutionCriteria.trim().length > 0;

  const sentimentA = conflict.initialSentiment ?? 50;
  const sentimentB = 100 - sentimentA;
  
  return (
    <motion.div
      data-testid={`conflict-card-${conflict.id}`}
      onClick={handleClick}
      whileHover={{ scale: 1.03, y: -6 }}
      whileTap={{ scale: 0.98 }}
      className={`
        relative cursor-pointer overflow-hidden rounded-2xl
        bg-gradient-to-br ${categoryConfig.color}
        border-2 backdrop-blur-sm
        p-5 transition-all duration-300
        hover:shadow-xl hover:${categoryConfig.glow}
        dark:bg-gray-900/80
        group
      `}
    >
      <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500 -skew-x-12 translate-x-[-100%] group-hover:translate-x-[100%]" 
           style={{ transition: 'transform 0.8s ease-in-out, opacity 0.3s' }} />
      
      <div className="absolute top-0 left-0 w-full h-px bg-gradient-to-r from-transparent via-white/30 to-transparent opacity-50" />
      <div className="absolute bottom-0 left-0 w-full h-px bg-gradient-to-r from-transparent via-white/20 to-transparent opacity-50" />
      
      <div className="relative z-10 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-xl">{categoryConfig.icon}</span>
            {isBettable && (
              <motion.span 
                data-testid={`betting-badge-${conflict.id}`}
                initial={{ scale: 0.8 }}
                animate={{ scale: [1, 1.08, 1] }}
                transition={{ duration: 1.5, repeat: Infinity }}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold bg-gradient-to-r from-yellow-500/40 to-orange-500/40 border border-yellow-400/60 text-yellow-200"
              >
                🎰 LIVE
              </motion.span>
            )}
          </div>
          
          {isBettable && (
            <motion.div 
              data-testid={`predictor-count-${conflict.id}`}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/10 backdrop-blur-sm"
              initial={{ opacity: 0.8 }}
              animate={{ opacity: [0.8, 1, 0.8] }}
              transition={{ duration: 2, repeat: Infinity }}
            >
              <Users className="w-3.5 h-3.5 text-white/80" />
              <span className="text-xs font-semibold text-white/90">1,420 Predicting</span>
            </motion.div>
          )}
        </div>
        
        {conflict.coreQuestion && (
          <p 
            data-testid={`core-question-${conflict.id}`}
            className="text-base font-medium text-white/90 leading-snug"
          >
            {conflict.coreQuestion}
          </p>
        )}
        
        <h3 
          data-testid={`conflict-title-${conflict.id}`}
          className="text-lg font-bold text-white leading-tight tracking-tight line-clamp-2"
          style={{ textShadow: '0 2px 8px rgba(0,0,0,0.3)' }}
        >
          {conflict.conflictTitle}
        </h3>
        
        {conflict.voteOptions && conflict.voteOptions.length >= 2 && isBettable && (
          <div className="flex gap-2 flex-wrap items-center">
            <span 
              data-testid={`option-a-badge-${conflict.id}`}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold
                bg-blue-500/25 text-blue-200 border border-blue-400/40 backdrop-blur-sm"
            >
              <span className="w-2 h-2 rounded-full bg-blue-400" />
              {conflict.voteOptions[0]}
              <span className="ml-1 text-blue-300 font-bold">{sentimentA}%</span>
            </span>
            <span className="text-white/40 font-bold self-center text-sm">VS</span>
            <span 
              data-testid={`option-b-badge-${conflict.id}`}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold
                bg-red-500/25 text-red-200 border border-red-400/40 backdrop-blur-sm"
            >
              <span className="w-2 h-2 rounded-full bg-red-400" />
              {conflict.voteOptions[1]}
              <span className="ml-1 text-red-300 font-bold">{sentimentB}%</span>
            </span>
          </div>
        )}
        
        <div className="flex items-center justify-between pt-3 border-t border-white/10">
          <span className="text-xs text-white/60 font-medium tracking-wide">
            {isBettable ? '예측하기' : '자세히 보기'}
          </span>
          <motion.div
            animate={{ x: [0, 6, 0] }}
            transition={{ duration: 1.2, repeat: Infinity, ease: "easeInOut" }}
            className="text-white/70 text-lg"
          >
            →
          </motion.div>
        </div>
      </div>
    </motion.div>
  );
}

interface ConflictCardGridProps {
  conflicts: ConflictData[];
  onConflictClick?: (conflict: ConflictData) => void;
  isLoading?: boolean;
}

export function ConflictCardGrid({ conflicts, onConflictClick, isLoading }: ConflictCardGridProps) {
  if (isLoading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {[...Array(6)].map((_, i) => (
          <div
            key={i}
            className="h-52 rounded-2xl bg-gray-800/50 animate-pulse border border-gray-700/50"
          />
        ))}
      </div>
    );
  }

  if (conflicts.length === 0) {
    return (
      <div className="text-center py-12">
        <div className="text-4xl mb-4">🎯</div>
        <h3 className="text-lg font-semibold text-gray-300 mb-2">
          No Conflicts Yet
        </h3>
        <p className="text-sm text-gray-500">
          Trigger ingestion to populate debate topics
        </p>
      </div>
    );
  }

  return (
    <motion.div 
      data-testid="conflict-card-grid"
      className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.5 }}
    >
      {conflicts.map((conflict, index) => (
        <motion.div
          key={conflict.id}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: index * 0.08 }}
        >
          <ConflictCard
            conflict={conflict}
            onClick={onConflictClick}
          />
        </motion.div>
      ))}
    </motion.div>
  );
}
