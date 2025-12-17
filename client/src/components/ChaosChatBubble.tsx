import { useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { highlightAnchorsSafe, type Chunk } from '../utils/highlight';
import type { ChaosResponse, GalleryRole, Emotion } from '../types/news';

interface ChaosChatBubbleProps {
  response: ChaosResponse;
  isLatest?: boolean;
}

const ROLE_COLORS: Record<GalleryRole, string> = {
  Fan: 'text-blue-500 dark:text-blue-400',
  Anti: 'text-red-500 dark:text-red-400',
  Reporter: 'text-gray-600 dark:text-gray-400',
  Bystander: 'text-gray-500 dark:text-gray-500',
};

const ROLE_BG: Record<GalleryRole, string> = {
  Fan: 'bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800',
  Anti: 'bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800',
  Reporter: 'bg-gray-50 dark:bg-gray-800/50 border-gray-200 dark:border-gray-700',
  Bystander: 'bg-gray-50 dark:bg-gray-800/30 border-gray-200 dark:border-gray-700',
};

const EMOTION_ICONS: Record<Emotion, string> = {
  neutral: '😐',
  angry: '😡',
  crying: '😭',
  panic: '😰',
  smug: '😏',
};

export function ChaosChatBubble({ response, isLatest = true }: ChaosChatBubbleProps) {
  const { mainResponse, galleryReactions, heatLevel, moderation } = response;
  
  const chunks = useMemo(() => 
    highlightAnchorsSafe(mainResponse.text, mainResponse.citeAnchors),
    [mainResponse.text, mainResponse.citeAnchors]
  );
  
  const isUnverified = moderation.sourceTier === 'unverified_buzz';
  const heatColor = heatLevel >= 70 ? 'border-red-500' : heatLevel >= 40 ? 'border-orange-400' : 'border-gray-300';
  
  return (
    <div className="space-y-2" data-testid="chaos-chat-bubble">
      {isUnverified && (
        <div 
          className="inline-flex items-center gap-1 px-2 py-0.5 bg-yellow-100 dark:bg-yellow-900/30 text-yellow-700 dark:text-yellow-400 text-xs rounded-full font-medium"
          data-testid="badge-unverified"
        >
          <span>⚡</span>
          <span>{moderation.rumorLabel || '썰/Buzz'}</span>
        </div>
      )}
      
      <motion.div
        initial={isLatest ? { opacity: 0, y: 10 } : false}
        animate={{ opacity: 1, y: 0 }}
        className={`
          relative p-4 rounded-2xl border-2 transition-all
          bg-white dark:bg-gray-800
          ${heatColor}
          ${mainResponse.isShouting ? 'animate-shake' : ''}
        `}
        data-testid="main-bubble"
      >
        <div className="flex items-start gap-2">
          <span className="text-2xl" role="img" aria-label={mainResponse.emotion}>
            {EMOTION_ICONS[mainResponse.emotion]}
          </span>
          
          <div className="flex-1">
            <p 
              className={`
                text-gray-800 dark:text-gray-100 leading-relaxed
                ${mainResponse.isShouting ? 'text-lg font-bold' : 'text-base'}
              `}
              data-testid="main-response-text"
            >
              {chunks.map((chunk, i) => 
                chunk.type === 'mark' ? (
                  <mark 
                    key={i} 
                    className="bg-yellow-200/60 dark:bg-yellow-500/30 text-gray-900 dark:text-yellow-100 rounded px-0.5 font-semibold mx-0.5"
                  >
                    {chunk.value}
                  </mark>
                ) : (
                  <span key={i}>{chunk.value}</span>
                )
              )}
            </p>
          </div>
        </div>
        
        {heatLevel > 0 && (
          <div className="mt-2 flex items-center gap-2">
            <div className="flex-1 h-1 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${heatLevel}%` }}
                transition={{ duration: 0.5 }}
                className={`h-full ${
                  heatLevel >= 70 ? 'bg-red-500' : 
                  heatLevel >= 40 ? 'bg-orange-400' : 
                  'bg-yellow-400'
                }`}
              />
            </div>
            <span className="text-xs text-gray-500 dark:text-gray-400 font-mono">
              🔥 {heatLevel}
            </span>
          </div>
        )}
      </motion.div>
      
      {isUnverified && moderation.disclaimerShort && (
        <p 
          className="text-[10px] text-gray-400 dark:text-gray-500 px-2"
          data-testid="disclaimer-text"
        >
          ⚠️ {moderation.disclaimerShort}
        </p>
      )}
      
      <AnimatePresence mode="popLayout">
        {galleryReactions.map((reaction, index) => (
          <motion.div
            key={`${reaction.role}-${index}`}
            initial={{ opacity: 0, x: reaction.role === 'Anti' ? 20 : -20, scale: 0.9 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            transition={{ delay: index * 0.15, type: 'spring', stiffness: 300 }}
            className={`
              inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs
              ${ROLE_BG[reaction.role]}
              ${reaction.intensity >= 3 ? 'font-bold' : reaction.intensity >= 2 ? 'font-medium' : ''}
            `}
            data-testid={`gallery-reaction-${reaction.role.toLowerCase()}`}
          >
            <span className={`font-semibold ${ROLE_COLORS[reaction.role]}`}>
              {reaction.role === 'Fan' && '💙'}
              {reaction.role === 'Anti' && '🔴'}
              {reaction.role === 'Reporter' && '📰'}
              {reaction.role === 'Bystander' && '👀'}
            </span>
            <span className={`${ROLE_COLORS[reaction.role]}`}>
              {reaction.text}
            </span>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}

export function ChaosChatSkeleton() {
  return (
    <div className="space-y-2 animate-pulse" data-testid="chaos-chat-skeleton">
      <div className="h-6 w-20 bg-gray-200 dark:bg-gray-700 rounded-full" />
      <div className="p-4 rounded-2xl border-2 border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800">
        <div className="flex items-start gap-2">
          <div className="w-8 h-8 bg-gray-200 dark:bg-gray-700 rounded-full" />
          <div className="flex-1 space-y-2">
            <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-3/4" />
            <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-1/2" />
          </div>
        </div>
      </div>
      <div className="flex gap-2">
        <div className="h-6 w-24 bg-gray-200 dark:bg-gray-700 rounded-full" />
        <div className="h-6 w-20 bg-gray-200 dark:bg-gray-700 rounded-full" />
      </div>
    </div>
  );
}
