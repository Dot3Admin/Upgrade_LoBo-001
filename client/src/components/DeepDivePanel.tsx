/**
 * Step 13: Deep Dive Panel Component
 * 
 * 분석 노드 클릭 시 표시되는 심화 브리핑 패널
 * - 아코디언 스타일로 기존 대화 아래에 확장
 * - 선택된 노드가 짧고 굵게 브리핑
 */

import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Loader2 } from 'lucide-react';

interface NodeArchetype {
  nodeId: 'time' | 'compare' | 'fact' | 'future';
  name: string;
  role: string;
  desc: string;
  icon: string;
  color: string;
  sampleDialogue: string;
}

interface DeepDivePanelProps {
  isOpen: boolean;
  onClose: () => void;
  node: NodeArchetype | null;
  topic: string;
  context: string;
  mode: 'HARD' | 'SOFT';
  onRequestBriefing?: (nodeId: string, context: string) => Promise<string>;
}

export function DeepDivePanel({ 
  isOpen, 
  onClose, 
  node, 
  topic,
  context,
  mode,
  onRequestBriefing
}: DeepDivePanelProps) {
  const [briefing, setBriefing] = useState<string>('');
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    console.log('[DeepDive] useEffect triggered:', { isOpen, node: node?.nodeId, hasCallback: !!onRequestBriefing });
    
    if (isOpen && node) {
      if (onRequestBriefing) {
        setIsLoading(true);
        setBriefing('');
        
        console.log('[DeepDive] Calling onRequestBriefing for:', node.nodeId);
        
        onRequestBriefing(node.nodeId, context)
          .then(result => {
            console.log('[DeepDive] Got briefing result:', result?.slice(0, 50));
            setBriefing(result);
          })
          .catch(error => {
            console.error('[DeepDive] Briefing error:', error);
            setBriefing('분석 중 오류가 발생했습니다. 잠시 후 다시 시도해주세요.');
          })
          .finally(() => {
            setIsLoading(false);
          });
      } else {
        console.warn('[DeepDive] onRequestBriefing callback is not provided');
        setBriefing('브리핑 기능을 준비 중입니다...');
      }
    }
  }, [isOpen, node, context, onRequestBriefing]);

  if (!isOpen || !node) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ height: 0, opacity: 0 }}
        animate={{ height: 'auto', opacity: 1 }}
        exit={{ height: 0, opacity: 0 }}
        transition={{ type: 'spring', damping: 25, stiffness: 300 }}
        className="overflow-hidden"
        data-testid="deep-dive-panel"
      >
        <div 
          className="mx-2 mb-3 rounded-xl border backdrop-blur-sm"
          style={{
            backgroundColor: `${node.color}10`,
            borderColor: `${node.color}30`
          }}
        >
          <div 
            className="flex items-center justify-between px-4 py-3 border-b"
            style={{ borderColor: `${node.color}20` }}
          >
            <div className="flex items-center gap-2">
              <span className="text-xl">{node.icon}</span>
              <div>
                <span className="font-medium text-slate-100">{node.name}</span>
                <span className="text-xs text-slate-400 ml-2">{node.desc}</span>
              </div>
            </div>
            
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-slate-700/50 transition-colors"
              data-testid="deep-dive-close"
            >
              <X className="w-4 h-4 text-slate-400" />
            </button>
          </div>
          
          <div className="p-4">
            {isLoading ? (
              <div className="flex items-center gap-2 text-slate-400">
                <Loader2 className="w-4 h-4 animate-spin" />
                <span className="text-sm">분석 중...</span>
              </div>
            ) : (
              <div className="text-sm text-slate-200 leading-relaxed">
                {briefing || node.sampleDialogue || '심층 분석을 준비 중입니다.'}
              </div>
            )}
            
            <div className="mt-4 pt-3 border-t border-slate-700/50">
              <p className="text-xs text-slate-500">
                📌 주제: {topic.slice(0, 50)}...
              </p>
            </div>
          </div>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}

export default DeepDivePanel;
