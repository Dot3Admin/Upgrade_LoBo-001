import { motion } from 'framer-motion';
import { Users } from 'lucide-react';
import type { BettingType } from '@shared/schema';
import { VERIFICATION_BADGES, DISCLAIMER_TEXTS, TRIGGER_TYPE_CONFIG, DOMAIN_CONFIG, type TriggerType } from '@/constants/summonConfig';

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
  // New betting fields - arguments for each side
  briefingA?: string | null;  // Argument/reason to support Side A
  briefingB?: string | null;  // Argument/reason to support Side B
  // Dynamic odds based on sentiment
  oddsA?: number | null;  // Odds for Side A (e.g., 1.4)
  oddsB?: number | null;  // Odds for Side B (e.g., 2.5)
  // 🆕 Shareable & Interactive (Meme Lord Upgrade)
  shareQuote?: string | null;  // 촌철살인 한 줄 - 인스타 스토리 공유용
  pollQuestion?: string | null;  // 투표 유도 질문
  pollOptions?: string[] | null;  // 투표 선택지 배열
  tags?: string[] | null;  // 해시태그 배열
  // 🆕 v3.0 - Verification & Heat System
  isVerified?: boolean;  // true: 언론사(Official) / false: 커뮤니티(Buzz/Rumor)
  heatScore?: number | null;  // 0~100 (도파민 점수)
  triggerType?: string | null;  // 4대 감정 트리거 (anger, mockery, anxiety, worship)
  // 🆕 v3.0 - Gamification & Classification
  suggestedQuestions?: string[] | null;  // 네티즌이 따지는 날카로운 질문 10개
  domain?: string | null;  // 소재 (kpop, tech, politics, crypto...)
  // 🆕 v3.5 - Opening Briefing Integration
  previewText?: string | null;  // 1줄 팩트 요약 (from openingBriefing.summary Sentence 1)
  vsOption?: string | null;  // A vs B 질문 (from openingBriefing.question)
}

interface ConflictCardProps {
  conflict: ConflictData;
  onClick?: (conflict: ConflictData) => void;
}

const CATEGORY_CONFIG: Record<string, { icon: string; color: string; glow: string; label: string }> = {
  'NOW': { icon: '🔥', color: 'from-red-500/20 to-orange-500/20 border-red-500/50', glow: 'shadow-red-500/30', label: 'HOT' },
  'GAME': { icon: '🎮', color: 'from-purple-500/20 to-indigo-500/20 border-purple-500/50', glow: 'shadow-purple-500/30', label: 'GAME' },
  'TECH': { icon: '💻', color: 'from-cyan-500/20 to-blue-500/20 border-cyan-500/50', glow: 'shadow-cyan-500/30', label: 'TECH' },
  'MONEY': { icon: '💸', color: 'from-green-500/20 to-emerald-500/20 border-green-500/50', glow: 'shadow-green-500/30', label: 'BIZ' },
  'ARENA': { icon: '🏟️', color: 'from-amber-500/20 to-yellow-500/20 border-amber-500/50', glow: 'shadow-amber-500/30', label: 'ARENA' },
  'POPCORN': { icon: '🍿', color: 'from-pink-500/20 to-rose-500/20 border-pink-500/50', glow: 'shadow-pink-500/30', label: 'ENT' },
  'tech': { icon: '💻', color: 'from-cyan-500/20 to-blue-500/20 border-cyan-500/50', glow: 'shadow-cyan-500/30', label: 'TECH' },
  'business': { icon: '💼', color: 'from-amber-500/20 to-orange-500/20 border-amber-500/50', glow: 'shadow-amber-500/30', label: 'BIZ' },
  'society': { icon: '🌍', color: 'from-purple-500/20 to-pink-500/20 border-purple-500/50', glow: 'shadow-purple-500/30', label: 'SOCIAL' },
  'kpop': { icon: '🎤', color: 'from-pink-500/20 to-purple-500/20 border-pink-500/50', glow: 'shadow-pink-500/30', label: 'K-POP' },
  'money': { icon: '💸', color: 'from-green-500/20 to-emerald-500/20 border-green-500/50', glow: 'shadow-green-500/30', label: 'MONEY' },
  'arena': { icon: '🏟️', color: 'from-amber-500/20 to-yellow-500/20 border-amber-500/50', glow: 'shadow-amber-500/30', label: 'ARENA' },
  'popcorn': { icon: '🍿', color: 'from-pink-500/20 to-rose-500/20 border-pink-500/50', glow: 'shadow-pink-500/30', label: 'ENT' },
};

const DEFAULT_CATEGORY = { icon: '📰', color: 'from-gray-500/20 to-gray-600/20 border-gray-500/50', glow: 'shadow-gray-500/30', label: 'SOCIAL' };

/**
 * [v3.5] Heat Display - MVP emoji icons based on heatScore
 * ≥80: 🔥🔥🔥 (Hot), 50-79: 🔥🔥, 20-49: 🔥, <20: hidden
 */
function getHeatDisplay(heatScore: number | null | undefined): string {
  const score = heatScore ?? 0;
  if (score >= 80) return '🔥🔥🔥';
  if (score >= 50) return '🔥🔥';
  if (score >= 20) return '🔥';
  return '';
}

/**
 * [v3.5] Preview Sentence Extraction Logic
 * Extract first sentence from 2-sentence summary, handle edge cases
 */
function extractPreviewSentence(summary: string | null | undefined, title: string): string {
  if (!summary) return title;
  
  const parts = summary.split(/[.!?]\s+/);
  let s1 = parts[0] ?? summary;
  
  // Too long: truncate
  if (s1.length > 120) s1 = s1.slice(0, 120).trim() + '…';
  
  // Too short (e.g., "충격이다."): append second sentence
  if (s1.length < 20 && parts[1]) {
    s1 = (s1 + ' ' + parts[1]).slice(0, 120).trim() + '…';
  }
  
  // Empty: use title
  if (!s1) s1 = title;
  
  return s1;
}

/**
 * [v3.5] Extract VS keywords from question
 * e.g., "A vs B, 너는 어디 쪽?" -> "A vs B"
 */
function extractVsKeywords(question: string | null | undefined): string | null {
  if (!question) return null;
  
  const vsMatch = question.match(/([^,]+)\s+vs\s+([^,]+)/i);
  if (vsMatch) {
    return `${vsMatch[1].trim()} vs ${vsMatch[2].trim()}`;
  }
  return null;
}

/**
 * [v3.5] Relative time display
 */
function getRelativeTime(createdAt: string): string {
  const now = new Date();
  const created = new Date(createdAt);
  const diffMs = now.getTime() - created.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  
  if (diffMins < 1) return '방금';
  if (diffMins < 60) return `${diffMins}분 전`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}시간 전`;
  const diffDays = Math.floor(diffHours / 24);
  return `${diffDays}일 전`;
}

export function ConflictCard({ conflict, onClick }: ConflictCardProps) {
  const handleClick = () => {
    console.log('Selected topic:', conflict.conflictTitle);
    onClick?.(conflict);
  };

  const categoryConfig = CATEGORY_CONFIG[conflict.category || ''] || DEFAULT_CATEGORY;
  
  // 🆕 v3.0 - Verification badge (default to verified if not specified)
  const isVerified = conflict.isVerified !== false;
  const verificationBadge = isVerified ? VERIFICATION_BADGES.VERIFIED : VERIFICATION_BADGES.UNVERIFIED;
  
  // 🆕 v3.0 - Trigger type and domain configs
  const triggerConfig = conflict.triggerType && TRIGGER_TYPE_CONFIG[conflict.triggerType as TriggerType] 
    ? TRIGGER_TYPE_CONFIG[conflict.triggerType as TriggerType] 
    : null;
  const domainConfig = conflict.domain && DOMAIN_CONFIG[conflict.domain] 
    ? DOMAIN_CONFIG[conflict.domain] 
    : null;
  
  const isBettable = conflict.bettingType && 
                     conflict.bettingType !== 'NONE' && 
                     (conflict.controversyScore ?? 0) >= 6 &&
                     conflict.voteOptions && 
                     conflict.voteOptions.length >= 2 && 
                     conflict.voteOptions.length <= 6 &&
                     conflict.resolutionCriteria && 
                     conflict.resolutionCriteria.trim().length > 0;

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
        {/* 🆕 v3.5 - Header: Category + Time + Badge */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-xl">{categoryConfig.icon}</span>
            <span className="text-xs font-medium text-white/70">{categoryConfig.label}</span>
            {/* 🆕 v3.0 - Verification Badge */}
            <span 
              data-testid={`verification-badge-${conflict.id}`}
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold ${verificationBadge.color} ${verificationBadge.textColor}`}
            >
              {verificationBadge.icon} {verificationBadge.label}
            </span>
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
          
          {/* 🆕 v3.5 - Time display */}
          <div className="flex items-center gap-2">
            <span className="text-xs text-white/50">{getRelativeTime(conflict.createdAt)}</span>
            {isBettable && (
              <motion.div 
                data-testid={`predictor-count-${conflict.id}`}
                className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/10 backdrop-blur-sm"
                initial={{ opacity: 0.8 }}
                animate={{ opacity: [0.8, 1, 0.8] }}
                transition={{ duration: 2, repeat: Infinity }}
              >
                <Users className="w-3.5 h-3.5 text-white/80" />
                <span className="text-xs font-semibold text-white/90">1,420</span>
              </motion.div>
            )}
          </div>
        </div>
        
        {conflict.coreQuestion && (
          <p 
            data-testid={`core-question-${conflict.id}`}
            className="text-base font-medium text-white/90 leading-snug"
          >
            {conflict.coreQuestion}
          </p>
        )}
        
        {/* 🆕 v3.5 - Body: Title (Hook) */}
        <h3 
          data-testid={`conflict-title-${conflict.id}`}
          className="text-lg font-bold text-white leading-tight tracking-tight line-clamp-2"
          style={{ textShadow: '0 2px 8px rgba(0,0,0,0.3)' }}
        >
          {conflict.conflictTitle}
        </h3>
        
        {/* 🆕 v3.5 - Body: Preview (Fact-based 1-line summary) */}
        <p 
          data-testid={`preview-text-${conflict.id}`}
          className="text-sm text-gray-400 truncate leading-snug"
        >
          {extractPreviewSentence(conflict.previewText || conflict.summary, conflict.conflictTitle)}
        </p>
        
        {/* 🆕 v3.0 - Trigger Type & Domain Badges */}
        <div className="flex flex-wrap items-center gap-1.5">
          {triggerConfig && (
            <span 
              data-testid={`trigger-type-${conflict.id}`}
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold ${triggerConfig.color} text-white`}
            >
              {triggerConfig.emoji} {triggerConfig.labelKo}
            </span>
          )}
          {domainConfig && (
            <span 
              data-testid={`domain-${conflict.id}`}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-white/20 text-white/90"
            >
              {domainConfig.emoji} {domainConfig.label}
            </span>
          )}
        </div>
        
        {conflict.tags && conflict.tags.length > 0 && (
          <div 
            data-testid={`tags-${conflict.id}`}
            className="flex flex-wrap gap-1.5"
          >
            {conflict.tags.slice(0, 3).map((tag, idx) => (
              <span 
                key={idx}
                className="text-xs px-2 py-0.5 rounded-full bg-white/10 text-white/70 backdrop-blur-sm"
              >
                {tag}
              </span>
            ))}
          </div>
        )}
        
        {/* 🆕 v3.0 - 손드는 아이콘 + 네티즌 질문 미리보기 */}
        {conflict.suggestedQuestions && conflict.suggestedQuestions.length > 0 && (
          <motion.div 
            data-testid={`netizen-questions-${conflict.id}`}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex items-start gap-2 p-2.5 rounded-xl bg-gradient-to-r from-amber-500/15 to-orange-500/15 border border-amber-400/30"
          >
            {/* 손드는 아이콘 */}
            <motion.div 
              className="text-2xl flex-shrink-0"
              animate={{ y: [0, -3, 0] }}
              transition={{ duration: 1.5, repeat: Infinity, ease: "easeInOut" }}
            >
              🙋
            </motion.div>
            <div className="flex-1 min-w-0">
              <div className="text-[10px] text-amber-300/80 font-bold mb-1 tracking-wider">
                네티즌이 따지는 질문
              </div>
              <div className="text-xs text-white/90 leading-relaxed line-clamp-2">
                "{conflict.suggestedQuestions[0]}"
              </div>
              {conflict.suggestedQuestions.length > 1 && (
                <div className="text-[10px] text-amber-400/60 mt-1">
                  +{conflict.suggestedQuestions.length - 1}개 더보기
                </div>
              )}
            </div>
          </motion.div>
        )}
        
        {isBettable && (
          <motion.div 
            data-testid={`prediction-status-badge-${conflict.id}`}
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full text-sm font-bold
              bg-gradient-to-r from-emerald-500/20 to-cyan-500/20 
              border-2 border-emerald-400/60 backdrop-blur-sm
              shadow-lg shadow-emerald-500/20"
            style={{ 
              boxShadow: '0 0 20px rgba(16, 185, 129, 0.3), inset 0 1px 0 rgba(255,255,255,0.1)' 
            }}
          >
            <span className="text-lg">🥊</span>
            <span className="text-emerald-300 tracking-wide">Prediction Open</span>
            <span className="text-cyan-300 font-mono text-xs bg-cyan-500/20 px-2 py-0.5 rounded-full">
              Max x2.5
            </span>
          </motion.div>
        )}
        
        {/* 🆕 v3.0 - Unverified Disclaimer Footer */}
        {!isVerified && (
          <div 
            data-testid={`disclaimer-${conflict.id}`}
            className="text-[10px] text-yellow-400/80 italic border-t border-yellow-500/20 pt-2"
          >
            {DISCLAIMER_TEXTS.UNVERIFIED_FOOTER}
          </div>
        )}
        
        {/* 🆕 v3.5 - Footer: Heat + VS Chip + Action */}
        <div className="flex items-center justify-between pt-3 border-t border-white/10">
          <div className="flex items-center gap-2">
            {/* Heat Display */}
            {getHeatDisplay(conflict.heatScore) && (
              <span className="text-sm" data-testid={`heat-display-${conflict.id}`}>
                {getHeatDisplay(conflict.heatScore)}
              </span>
            )}
            {/* VS Chip */}
            {(conflict.vsOption || extractVsKeywords(conflict.coreQuestion)) && (
              <span 
                data-testid={`vs-chip-${conflict.id}`}
                className="text-[10px] px-2 py-0.5 rounded-full bg-white/10 text-white/70 font-medium border border-white/20"
              >
                {conflict.vsOption || extractVsKeywords(conflict.coreQuestion)}
              </span>
            )}
            <span className="text-xs text-white/60 font-medium tracking-wide">
              {isBettable ? '예측하기' : '자세히 보기'}
            </span>
          </div>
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
