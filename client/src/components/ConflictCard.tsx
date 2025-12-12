import { motion } from 'framer-motion';
import { Lightbulb, Swords, TrendingUp } from 'lucide-react';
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
  // Betting market fields
  controversyScore?: number | null;
  bettingType?: BettingType | null;
  voteOptions?: string[] | null;
  resolutionCriteria?: string | null;
}

interface ConflictCardProps {
  conflict: ConflictData;
  onClick?: (conflict: ConflictData) => void;
}

export function ConflictCard({ conflict, onClick }: ConflictCardProps) {
  const handleClick = () => {
    console.log('Selected topic:', conflict.conflictTitle);
    onClick?.(conflict);
  };

  const getCategoryColor = (category: string | null) => {
    switch (category) {
      case 'tech':
        return 'from-cyan-500/20 to-blue-500/20 border-cyan-500/50';
      case 'business':
        return 'from-amber-500/20 to-orange-500/20 border-amber-500/50';
      case 'society':
        return 'from-purple-500/20 to-pink-500/20 border-purple-500/50';
      default:
        return 'from-gray-500/20 to-gray-600/20 border-gray-500/50';
    }
  };

  const getCategoryLabel = (category: string | null) => {
    switch (category) {
      case 'tech':
        return '테크';
      case 'business':
        return '비즈니스';
      case 'society':
        return '사회';
      default:
        return '일반';
    }
  };

  const isInsight = conflict.titleType === 'insight';
  const isBettable = conflict.bettingType && 
                     conflict.bettingType !== 'NONE' && 
                     (conflict.controversyScore ?? 0) >= 6 &&
                     conflict.voteOptions && 
                     conflict.voteOptions.length >= 2 && 
                     conflict.voteOptions.length <= 6 &&
                     conflict.resolutionCriteria && 
                     conflict.resolutionCriteria.trim().length > 0;

  const getBettingTypeLabel = (type: BettingType | null | undefined) => {
    switch (type) {
      case 'TRUTH': return '🎯 진실공방';
      case 'MARKET': return '📈 시장예측';
      case 'VERSUS': return '⚔️ 대결';
      case 'TIMELINE': return '⏰ 타임라인';
      case 'OVER_UNDER': return '📊 오버언더';
      case 'OUTCOME': return '🎲 결과예측';
      default: return null;
    }
  };
  
  return (
    <motion.div
      data-testid={`conflict-card-${conflict.id}`}
      onClick={handleClick}
      whileHover={{ scale: 1.02, y: -4 }}
      whileTap={{ scale: 0.98 }}
      className={`
        relative cursor-pointer overflow-hidden rounded-xl
        bg-gradient-to-br ${getCategoryColor(conflict.category)}
        border-2 backdrop-blur-sm
        p-5 transition-all duration-300
        hover:shadow-lg ${isInsight ? 'hover:shadow-amber-500/20' : 'hover:shadow-cyan-500/20'}
        dark:bg-gray-900/80
      `}
    >
      <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/5 to-transparent opacity-0 hover:opacity-100 transition-opacity duration-500" />
      
      <div className={`absolute top-0 left-0 w-full h-px bg-gradient-to-r from-transparent ${isInsight ? 'via-amber-400' : 'via-cyan-400'} to-transparent opacity-50`} />
      <div className={`absolute bottom-0 left-0 w-full h-px bg-gradient-to-r from-transparent ${isInsight ? 'via-orange-400' : 'via-purple-400'} to-transparent opacity-50`} />
      
      <div className="relative z-10 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            {isInsight ? (
              <Lightbulb className="w-3.5 h-3.5 text-amber-400" />
            ) : (
              <Swords className="w-3.5 h-3.5 text-cyan-400" />
            )}
            <span className={`text-xs font-mono uppercase tracking-wider ${isInsight ? 'text-amber-400/80 bg-amber-950/50' : 'text-cyan-400/80 bg-cyan-950/50'} px-2 py-0.5 rounded`}>
              {getCategoryLabel(conflict.category)}
            </span>
            {isBettable && (
              <motion.span 
                data-testid={`betting-badge-${conflict.id}`}
                initial={{ scale: 0.8 }}
                animate={{ scale: [1, 1.05, 1] }}
                transition={{ duration: 2, repeat: Infinity }}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-bold bg-gradient-to-r from-yellow-500/30 to-orange-500/30 border border-yellow-400/50 text-yellow-300"
              >
                <TrendingUp className="w-3 h-3" />
                {getBettingTypeLabel(conflict.bettingType)}
              </motion.span>
            )}
          </div>
          <span className="text-xs text-gray-500 dark:text-gray-400 font-mono">
            {new Date(conflict.createdAt).toLocaleDateString('ko-KR')}
          </span>
        </div>
        
        <h3 
          data-testid={`conflict-title-${conflict.id}`}
          className="text-lg font-bold text-white leading-tight tracking-tight"
          style={{ textShadow: isInsight ? '0 0 20px rgba(251, 191, 36, 0.3)' : '0 0 20px rgba(6, 182, 212, 0.3)' }}
        >
          {conflict.conflictTitle}
        </h3>
        
        {isInsight ? (
          conflict.insightContext && (
            <div 
              data-testid={`insight-context-${conflict.id}`}
              className="flex items-start gap-2 px-3 py-2 rounded-lg bg-amber-500/10 border border-amber-500/20"
            >
              <span className="text-sm text-amber-200/90 leading-relaxed">
                {conflict.insightContext}
              </span>
            </div>
          )
        ) : (
          <div className="flex gap-2 flex-wrap">
            {conflict.sideA && (
              <span 
                data-testid={`side-a-badge-${conflict.id}`}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold
                  bg-blue-500/20 text-blue-300 border border-blue-500/30"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-blue-400 animate-pulse" />
                {conflict.sideA}
              </span>
            )}
            <span className="text-gray-500 font-bold self-center">vs</span>
            {conflict.sideB && (
              <span 
                data-testid={`side-b-badge-${conflict.id}`}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold
                  bg-red-500/20 text-red-300 border border-red-500/30"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-red-400 animate-pulse" />
                {conflict.sideB}
              </span>
            )}
          </div>
        )}
        
        {conflict.summary && (
          <p 
            data-testid={`conflict-summary-${conflict.id}`}
            className="text-sm text-gray-300 leading-relaxed line-clamp-2"
          >
            {conflict.summary}
          </p>
        )}
        
        <div className="flex items-center justify-between pt-2 border-t border-gray-700/50">
          <span className={`text-xs ${isInsight ? 'text-amber-400' : 'text-cyan-400'} font-mono tracking-wider uppercase`}>
            {isInsight ? '자세히 보기' : '토론 시작'}
          </span>
          <motion.div
            animate={{ x: [0, 4, 0] }}
            transition={{ duration: 1.5, repeat: Infinity }}
            className={isInsight ? 'text-amber-400' : 'text-cyan-400'}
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
            className="h-48 rounded-xl bg-gray-800/50 animate-pulse border border-gray-700/50"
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
          transition={{ delay: index * 0.1 }}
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
