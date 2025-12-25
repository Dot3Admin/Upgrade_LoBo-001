import { useState, useRef, useEffect, useCallback } from 'react';
import { motion, PanInfo, AnimatePresence } from 'framer-motion';
import { Loader2 } from 'lucide-react';

interface Persona {
  name: string;
  title: string;
  stance: 'support' | 'oppose' | 'neutral' | 'authority';
  reason?: string;
  speaker_icon?: string;
}

interface SummoningState {
  messageId: number;
  persona: Persona;
  isLoading: boolean;
}

interface MessageSummonDialProps {
  isOpen: boolean;
  onClose: () => void;
  personas: Persona[];
  messageId: number;
  messageContent: string;
  triggerRect: { top: number; left: number; right: number; height: number } | null;
  onSelectPersona: (persona: Persona) => void;
  onWriteOpinion: () => void;
  languageCode?: string;
  summoningState?: SummoningState | null;
}

type DialNode = 
  | { type: 'write-opinion' }
  | { type: 'persona'; persona: Persona };

export function MessageSummonDial({
  isOpen,
  onClose,
  personas,
  messageId,
  messageContent,
  triggerRect,
  onSelectPersona,
  onWriteOpinion,
  languageCode = 'ko',
  summoningState,
}: MessageSummonDialProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [rotation, setRotation] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [dialPosition, setDialPosition] = useState({ top: 0, left: 0 });

  const A_RADIUS = 80;
  const B_RADIUS = 200;

  const nodes: DialNode[] = [
    { type: 'write-opinion' },
    ...personas.map(p => ({ type: 'persona' as const, persona: p })),
  ];

  const getPositionOnOval = useCallback((index: number, totalNodes: number) => {
    const angleStep = (Math.PI * 1.5) / Math.max(totalNodes - 1, 1);
    const startAngle = -Math.PI * 0.75;
    const angle = startAngle + (index * angleStep) + rotation;

    const x = A_RADIUS * Math.cos(angle);
    const y = B_RADIUS * Math.sin(angle);

    const normalizedAngle = ((angle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    const isFront = normalizedAngle > Math.PI * 0.25 && normalizedAngle < Math.PI * 1.75;
    
    const distanceFromCenter = Math.abs(Math.sin(angle));
    const scale = 0.6 + (1 - distanceFromCenter) * 0.6;
    const opacity = 0.3 + (1 - distanceFromCenter) * 0.7;
    const zIndex = isFront ? 10 : 5;

    return { x, y, scale, opacity, zIndex, angle };
  }, [rotation]);

  const getCenteredIndex = useCallback(() => {
    let closestIdx = 0;
    let minDist = Infinity;
    
    nodes.forEach((_, idx) => {
      const pos = getPositionOnOval(idx, nodes.length);
      const dist = Math.abs(pos.y);
      if (dist < minDist && pos.x > 0) {
        minDist = dist;
        closestIdx = idx;
      }
    });
    
    return closestIdx;
  }, [nodes.length, getPositionOnOval]);

  useEffect(() => {
    if (!isOpen || !triggerRect) return;

    const viewportHeight = window.innerHeight;
    const viewportWidth = window.innerWidth;

    const dialHeight = B_RADIUS * 2 + 100;
    const dialWidth = A_RADIUS * 2 + 200;

    let top = triggerRect.top + triggerRect.height / 2;
    let left = triggerRect.left - dialWidth / 2 - 20;

    if (top - dialHeight / 2 < 20) {
      top = dialHeight / 2 + 20;
    } else if (top + dialHeight / 2 > viewportHeight - 20) {
      top = viewportHeight - dialHeight / 2 - 20;
    }

    if (left < 20) {
      left = triggerRect.right + 20;
    }
    if (left + dialWidth > viewportWidth - 20) {
      left = viewportWidth - dialWidth - 20;
    }

    setDialPosition({ top, left });
  }, [isOpen, triggerRect]);

  useEffect(() => {
    if (isOpen) {
      setRotation(0);
      setSelectedIndex(0);
    }
  }, [isOpen]);

  useEffect(() => {
    const idx = getCenteredIndex();
    setSelectedIndex(idx);
  }, [rotation, getCenteredIndex]);

  const handleDrag = useCallback((_: any, info: PanInfo) => {
    const sensitivity = 0.005;
    setRotation(prev => prev - info.delta.y * sensitivity);
  }, []);

  const handleDragStart = useCallback(() => {
    setIsDragging(true);
  }, []);

  const handleDragEnd = useCallback(() => {
    setIsDragging(false);
  }, []);

  const handleNodeClick = useCallback((node: DialNode, index: number) => {
    if (index !== selectedIndex) {
      const targetRotation = -index * ((Math.PI * 1.5) / Math.max(nodes.length - 1, 1));
      setRotation(targetRotation);
      return;
    }

    if (node.type === 'write-opinion') {
      onWriteOpinion();
    } else {
      onSelectPersona(node.persona);
    }
  }, [selectedIndex, nodes.length, onWriteOpinion, onSelectPersona]);

  const handleOutsideClick = useCallback((e: React.MouseEvent) => {
    if (e.target === e.currentTarget) {
      onClose();
    }
  }, [onClose]);

  const getStanceColor = (stance: Persona['stance']) => {
    switch (stance) {
      case 'support': return '#22c55e';
      case 'oppose': return '#ef4444';
      case 'neutral': return '#6b7280';
      case 'authority': return '#8b5cf6';
      default: return '#6b7280';
    }
  };

  const getStanceLabel = (stance: Persona['stance']) => {
    if (languageCode === 'ko') {
      switch (stance) {
        case 'support': return '찬성';
        case 'oppose': return '반대';
        case 'neutral': return '중립';
        case 'authority': return '전문가';
        default: return '중립';
      }
    }
    return stance.charAt(0).toUpperCase() + stance.slice(1);
  };

  if (summoningState?.isLoading) {
    return (
      <div 
        className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm"
        onClick={handleOutsideClick}
        data-testid="summon-loading-overlay"
      >
        <div className="flex flex-col items-center gap-4 animate-in fade-in duration-300">
          <motion.div
            className="w-24 h-24 rounded-full flex items-center justify-center"
            style={{
              background: `radial-gradient(circle, ${getStanceColor(summoningState.persona.stance)}40 0%, transparent 70%)`,
              boxShadow: `0 0 40px ${getStanceColor(summoningState.persona.stance)}60`,
            }}
            animate={{
              scale: [1, 1.2, 1],
              opacity: [0.8, 1, 0.8],
            }}
            transition={{
              duration: 1.5,
              repeat: Infinity,
              ease: 'easeInOut',
            }}
          >
            <motion.div
              className="w-16 h-16 rounded-full bg-gradient-to-br from-cyan-400 to-purple-500"
              animate={{
                scale: [0.8, 1, 0.8],
              }}
              transition={{
                duration: 1,
                repeat: Infinity,
                ease: 'easeInOut',
              }}
            />
          </motion.div>

          <div className="text-center">
            <p className="text-white font-medium text-lg">
              {languageCode === 'ko' 
                ? `${summoningState.persona.name}의 관점을 시뮬레이션 중...`
                : `Simulating ${summoningState.persona.name}'s perspective...`
              }
            </p>
            <Loader2 className="w-5 h-5 text-cyan-400 animate-spin mx-auto mt-2" />
          </div>

          <p className="text-[10px] text-slate-500 opacity-50 max-w-[280px] text-center leading-relaxed">
            ※ AI Simulated Perspective: {languageCode === 'ko' 
              ? '이 답변은 실제 인물이 아닌 AI에 의해 재구성된 관점입니다.'
              : 'This response is a perspective reconstructed by AI, not the actual person.'
            }
          </p>
        </div>
      </div>
    );
  }

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div 
        className="fixed inset-0 z-[100] bg-black/50 backdrop-blur-sm"
        onClick={handleOutsideClick}
        data-testid="summon-dial-overlay"
      >
        <motion.div
          ref={containerRef}
          className="absolute"
          style={{
            top: dialPosition.top,
            left: dialPosition.left,
            width: A_RADIUS * 2 + 200,
            height: B_RADIUS * 2 + 100,
            transform: 'translate(-50%, -50%)',
          }}
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.8 }}
          transition={{ type: 'spring', stiffness: 400, damping: 30 }}
          onClick={(e) => e.stopPropagation()}
          data-testid="summon-dial-container"
        >
          <motion.div
            className="relative w-full h-full cursor-grab active:cursor-grabbing"
            drag="y"
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={0}
            onDragStart={handleDragStart}
            onDrag={handleDrag}
            onDragEnd={handleDragEnd}
          >
            <div 
              className="absolute rounded-full border border-slate-600/30"
              style={{
                width: A_RADIUS * 2,
                height: B_RADIUS * 2,
                left: '50%',
                top: '50%',
                transform: 'translate(-50%, -50%)',
                background: 'radial-gradient(ellipse at center, rgba(6,182,212,0.05) 0%, transparent 70%)',
              }}
            />

            {nodes.map((node, index) => {
              const pos = getPositionOnOval(index, nodes.length);
              const isSelected = index === selectedIndex;
              const nodeScale = isSelected ? 1.2 : pos.scale;
              const nodeOpacity = isSelected ? 1 : pos.opacity;

              return (
                <motion.div
                  key={node.type === 'write-opinion' ? 'write-opinion' : `persona-${node.persona.name}`}
                  className="absolute flex items-center"
                  style={{
                    left: '50%',
                    top: '50%',
                    zIndex: isSelected ? 20 : pos.zIndex,
                  }}
                  animate={{
                    x: pos.x,
                    y: pos.y,
                    scale: nodeScale,
                    opacity: nodeOpacity,
                  }}
                  transition={{
                    type: 'spring',
                    stiffness: 300,
                    damping: 30,
                  }}
                >
                  <motion.button
                    onClick={() => handleNodeClick(node, index)}
                    className={`
                      px-4 py-2 rounded-full font-medium text-sm whitespace-nowrap
                      transition-all duration-200
                      ${isSelected 
                        ? 'bg-cyan-500 text-white shadow-lg shadow-cyan-500/30 ring-2 ring-cyan-400/50' 
                        : 'bg-slate-800/90 text-slate-300 hover:bg-slate-700'
                      }
                    `}
                    style={{
                      transform: 'translateX(-50%)',
                      borderLeft: node.type === 'persona' 
                        ? `3px solid ${getStanceColor(node.persona.stance)}` 
                        : undefined,
                    }}
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    data-testid={node.type === 'write-opinion' 
                      ? 'dial-node-write-opinion' 
                      : `dial-node-persona-${node.persona.name}`
                    }
                  >
                    {node.type === 'write-opinion' 
                      ? (languageCode === 'ko' ? '✍️ 이 메시지에 의견 남기기' : '✍️ Write opinion on this')
                      : node.persona.name
                    }
                  </motion.button>

                  {isSelected && node.type === 'persona' && (
                    <motion.div
                      className="absolute left-full ml-4 bg-slate-900/95 border border-slate-700 rounded-xl p-3 w-56 shadow-xl"
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: 0.1 }}
                      data-testid={`detail-card-${node.persona.name}`}
                    >
                      <div className="flex items-center gap-2 mb-2">
                        <span 
                          className="px-2 py-0.5 rounded text-xs font-medium"
                          style={{ 
                            backgroundColor: `${getStanceColor(node.persona.stance)}20`,
                            color: getStanceColor(node.persona.stance),
                          }}
                        >
                          {getStanceLabel(node.persona.stance)}
                        </span>
                      </div>
                      <h4 className="text-white font-bold text-sm mb-1">{node.persona.name}</h4>
                      <p className="text-slate-400 text-xs mb-2">{node.persona.title}</p>
                      {node.persona.reason && (
                        <p className="text-slate-300 text-xs leading-relaxed border-t border-slate-700 pt-2 mt-2">
                          {node.persona.reason}
                        </p>
                      )}
                      <p className="text-cyan-400 text-[10px] mt-2">
                        {languageCode === 'ko' ? '클릭하여 소환' : 'Click to summon'}
                      </p>
                    </motion.div>
                  )}
                </motion.div>
              );
            })}
          </motion.div>

          <div 
            className="absolute top-4 left-1/2 -translate-x-1/2 text-center pointer-events-none"
            data-testid="dial-instructions"
          >
            <p className="text-slate-400 text-xs">
              {languageCode === 'ko' 
                ? '↕ 위아래로 드래그하여 선택' 
                : '↕ Drag up/down to select'
              }
            </p>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}

export type { Persona, MessageSummonDialProps, SummoningState };
