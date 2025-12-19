/**
 * Step 16 v2: Intervention Bubbles Component
 * 
 * 토론 종료 후 4개 분석 노드가 "난입" 말풍선으로 등장
 * - 고무공처럼 탄력있는 spring 애니메이션으로 등장
 * - 클릭 시 해당 노드가 여러 말풍선으로 상세 설명
 * - 클릭한 말풍선은 비활성화, 나머지는 계속 클릭 가능
 */

import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Loader2 } from 'lucide-react';

export interface InterventionCard {
  node_id: 'time' | 'compare' | 'fact' | 'future';
  icon: string;
  name: string;
  text: string;
  color: string;
}

export interface NodeResponse {
  nodeId: string;
  paragraphs: string[];
  isLoading: boolean;
}

interface InterventionBubblesProps {
  cards: InterventionCard[];
  isVisible: boolean;
  activatedNodeIds: Set<string>;
  nodeResponses: Map<string, NodeResponse>;
  onBubbleClick: (card: InterventionCard) => void;
}

export function InterventionBubbles({ 
  cards, 
  isVisible, 
  activatedNodeIds,
  nodeResponses,
  onBubbleClick 
}: InterventionBubblesProps) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    if (isVisible && cards.length > 0) {
      const timer = setTimeout(() => setMounted(true), 100);
      return () => clearTimeout(timer);
    } else {
      setMounted(false);
    }
  }, [isVisible, cards.length]);

  if (!isVisible || cards.length === 0) return null;

  return (
    <div className="space-y-3 mt-4" data-testid="intervention-bubbles">
      {cards.map((card, index) => {
        const isActivated = activatedNodeIds.has(card.node_id);
        const response = nodeResponses.get(card.node_id);
        
        return (
          <div key={card.node_id} className="space-y-2">
            {/* 난입 말풍선 - 왼쪽 정렬 */}
            <AnimatePresence>
              {mounted && (
                <motion.div
                  initial={{ 
                    opacity: 0, 
                    scale: 0.3,
                    x: -50,
                    y: 20
                  }}
                  animate={{ 
                    opacity: 1, 
                    scale: 1,
                    x: 0,
                    y: 0
                  }}
                  transition={{ 
                    type: 'spring',
                    stiffness: 500,
                    damping: 15,
                    mass: 0.8,
                    delay: index * 0.15
                  }}
                  className="flex justify-start"
                >
                  <button
                    onClick={() => !isActivated && onBubbleClick(card)}
                    disabled={isActivated}
                    className={`
                      relative max-w-[85%] px-4 py-3 rounded-2xl rounded-tl-sm
                      border-2 transition-all duration-200
                      ${isActivated 
                        ? 'opacity-60 cursor-default' 
                        : 'hover:scale-[1.02] hover:shadow-lg cursor-pointer active:scale-[0.98]'
                      }
                    `}
                    style={{
                      backgroundColor: `${card.color}15`,
                      borderColor: `${card.color}50`,
                      boxShadow: isActivated ? 'none' : `0 4px 20px ${card.color}20`
                    }}
                    data-testid={`intervention-bubble-${card.node_id}`}
                  >
                    {/* 말풍선 꼬리 */}
                    <div 
                      className="absolute -left-2 top-3 w-0 h-0"
                      style={{
                        borderTop: '6px solid transparent',
                        borderBottom: '6px solid transparent',
                        borderRight: `8px solid ${card.color}50`
                      }}
                    />
                    
                    {/* 아이콘 + 이름 헤더 */}
                    <div className="flex items-center gap-2 mb-1.5">
                      <span 
                        className="w-6 h-6 rounded-full flex items-center justify-center text-sm"
                        style={{ backgroundColor: `${card.color}30` }}
                      >
                        {card.icon}
                      </span>
                      <span 
                        className="text-xs font-bold"
                        style={{ color: card.color }}
                      >
                        {card.name}
                      </span>
                      {!isActivated && (
                        <span className="text-[10px] text-slate-400 ml-auto">
                          탭하여 자세히
                        </span>
                      )}
                      {isActivated && (
                        <span className="text-[10px] text-slate-500 ml-auto">
                          ✓ 답변 완료
                        </span>
                      )}
                    </div>
                    
                    {/* 도발적 한 마디 */}
                    <p className="text-sm text-slate-200 leading-relaxed">
                      "{card.text}"
                    </p>
                  </button>
                </motion.div>
              )}
            </AnimatePresence>

            {/* 노드 응답 말풍선들 - 클릭 시 표시 */}
            {response && (
              <div className="pl-4 space-y-2">
                {response.isLoading ? (
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="flex justify-start"
                  >
                    <div 
                      className="px-4 py-3 rounded-2xl rounded-tl-sm border"
                      style={{
                        backgroundColor: `${card.color}10`,
                        borderColor: `${card.color}30`
                      }}
                    >
                      <div className="flex items-center gap-2">
                        <Loader2 className="w-4 h-4 animate-spin" style={{ color: card.color }} />
                        <span className="text-sm text-slate-400">분석 중...</span>
                      </div>
                    </div>
                  </motion.div>
                ) : (
                  response.paragraphs.map((paragraph, pIndex) => (
                    <motion.div
                      key={pIndex}
                      initial={{ opacity: 0, y: 15, scale: 0.95 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      transition={{ 
                        type: 'spring',
                        stiffness: 400,
                        damping: 20,
                        delay: pIndex * 0.1
                      }}
                      className="flex justify-start"
                    >
                      <div 
                        className="relative max-w-[90%] px-4 py-3 rounded-2xl rounded-tl-sm border"
                        style={{
                          backgroundColor: `${card.color}08`,
                          borderColor: `${card.color}25`
                        }}
                      >
                        {/* 말풍선 꼬리 (첫 번째만) */}
                        {pIndex === 0 && (
                          <div 
                            className="absolute -left-2 top-3 w-0 h-0"
                            style={{
                              borderTop: '5px solid transparent',
                              borderBottom: '5px solid transparent',
                              borderRight: `7px solid ${card.color}25`
                            }}
                          />
                        )}
                        
                        {/* 응답 내용 */}
                        <p className="text-sm text-slate-300 leading-relaxed whitespace-pre-wrap">
                          {paragraph}
                        </p>
                      </div>
                    </motion.div>
                  ))
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

export default InterventionBubbles;
