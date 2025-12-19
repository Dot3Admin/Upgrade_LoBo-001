/**
 * Step 13: Node Bar Component
 * 
 * 첫 턴 종료 후 슬라이드 업 애니메이션으로 4개의 분석 노드 버튼 표시
 * - HARD_MODE: 프로파일러 스킨 (정치/경제/테크)
 * - SOFT_MODE: 덕질메이트 스킨 (연예/라이프)
 */

import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

interface NodeArchetype {
  nodeId: 'time' | 'compare' | 'fact' | 'future';
  name: string;
  role: string;
  desc: string;
  icon: string;
  color: string;
  sampleDialogue: string;
}

interface NodeBarProps {
  category: string;
  isVisible: boolean;
  onNodeClick: (nodeId: 'time' | 'compare' | 'fact' | 'future', archetype: NodeArchetype) => void;
  nodes?: NodeArchetype[];
}

const DEFAULT_NODES: NodeArchetype[] = [
  { nodeId: 'time', name: '🕰️ 타임라인 추적', role: 'Time_Profiler', desc: '사건 일지 및 공백 분석', icon: '🕰️', color: '#3B82F6', sampleDialogue: '' },
  { nodeId: 'compare', name: '📊 비교 분석관', role: 'Comp_Profiler', desc: '유사 기업/해외 사례 비교', icon: '📊', color: '#10B981', sampleDialogue: '' },
  { nodeId: 'fact', name: '🕵️ 팩트 체크', role: 'Fact_Profiler', desc: '출처 검증 및 루머 판별', icon: '🕵️', color: '#F59E0B', sampleDialogue: '' },
  { nodeId: 'future', name: '⚖️ 시나리오 예측', role: 'Legal_Profiler', desc: '법적 공방 및 과징금 예측', icon: '⚖️', color: '#8B5CF6', sampleDialogue: '' }
];

export function NodeBar({ category, isVisible, onNodeClick, nodes = DEFAULT_NODES }: NodeBarProps) {
  const [hoveredNode, setHoveredNode] = useState<string | null>(null);

  if (!isVisible) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ y: 100, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 100, opacity: 0 }}
        transition={{ type: 'spring', damping: 20, stiffness: 300 }}
        className="w-full bg-gradient-to-r from-slate-900/95 via-slate-800/95 to-slate-900/95 backdrop-blur-sm border-t border-slate-700/50 p-3 relative z-50"
        data-testid="node-bar"
      >
        <p className="text-xs text-slate-400 text-center mb-2">
          더 깊이 알아볼까요?
        </p>
        
        <div className="flex gap-2 justify-center flex-wrap">
          {nodes.map((node) => (
            <motion.button
              key={node.nodeId}
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => onNodeClick(node.nodeId, node)}
              onMouseEnter={() => setHoveredNode(node.nodeId)}
              onMouseLeave={() => setHoveredNode(null)}
              className="relative flex flex-col items-center px-3 py-2 rounded-lg border border-slate-600/50 bg-slate-800/50 hover:bg-slate-700/50 transition-colors cursor-pointer pointer-events-auto"
              style={{
                borderColor: hoveredNode === node.nodeId ? node.color : undefined,
                boxShadow: hoveredNode === node.nodeId ? `0 0 12px ${node.color}40` : undefined
              }}
              data-testid={`node-button-${node.nodeId}`}
            >
              <span className="text-xl">{node.icon}</span>
              <span className="text-xs text-slate-300 mt-1 whitespace-nowrap">
                {node.name.replace(/^[^\s]+\s/, '')}
              </span>
              
              <AnimatePresence>
                {hoveredNode === node.nodeId && (
                  <motion.div
                    initial={{ opacity: 0, y: 5 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 5 }}
                    className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2 py-1 bg-slate-900 border border-slate-600 rounded text-xs text-slate-300 whitespace-nowrap z-10"
                  >
                    {node.desc}
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.button>
          ))}
        </div>
      </motion.div>
    </AnimatePresence>
  );
}

export default NodeBar;
