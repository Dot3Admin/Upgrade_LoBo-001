import { useMemo, useCallback, useEffect } from 'react';
import { motion, useMotionValue, useTransform, AnimatePresence, MotionValue } from 'framer-motion';
import { MessageCircleQuestion, X, Loader2, PenLine } from 'lucide-react';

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

const BASE_ORBIT_RADIUS = 220;

const COLORS = {
  oppose: { bg: '#FF6B35', border: '#FF8C5A' },
  support: { bg: '#22C55E', border: '#4ADE80' },
  neutral: { bg: '#6B7280', border: '#9CA3AF' },
};

function getDynamicArcConfig(totalItems: number) {
  let totalArc: number;
  if (totalItems <= 3) {
    totalArc = 120;
  } else if (totalItems <= 7) {
    totalArc = 240;
  } else {
    totalArc = 360;
  }

  const startAngle = 225 - totalArc / 2;

  const angleStep = totalArc === 360
    ? totalArc / totalItems
    : totalArc / (totalItems > 1 ? totalItems - 1 : 1);

  const extraRadius = totalItems > 10 ? (totalItems - 10) * 20 : 0;
  const orbitRadius = BASE_ORBIT_RADIUS + extraRadius;

  return { totalArc, startAngle, angleStep, orbitRadius };
}

function OrbitNode({
  angleDeg,
  orbitRotation,
  orbitRadius,
  onClick,
  children,
}: {
  angleDeg: number;
  orbitRotation: MotionValue<number>;
  orbitRadius: number;
  onClick: () => void;
  children: React.ReactNode;
}) {
  const counterRotate = useTransform(orbitRotation, (r) => -(r + angleDeg));

  return (
    <motion.div
      className="absolute"
      style={{
        left: 0,
        top: 0,
        rotate: useTransform(orbitRotation, (r) => r + angleDeg),
      }}
    >
      <motion.div
        className="absolute cursor-pointer"
        style={{
          top: -orbitRadius,
          left: 0,
          x: '-50%',
          rotate: counterRotate,
        }}
        onClick={onClick}
        whileTap={{ scale: 0.95 }}
      >
        {children}
      </motion.div>
    </motion.div>
  );
}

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
  const orbitRotation = useMotionValue(0);
  
  const nodes = useMemo(() => personas.slice(0, 12), [personas]);
  
  const totalItems = nodes.length + 1;
  const arcConfig = useMemo(() => getDynamicArcConfig(totalItems), [totalItems]);
  
  const writeOpinionAngle = arcConfig.startAngle;
  
  const personaAngles = useMemo(() => {
    return nodes.map((_, i) => arcConfig.startAngle + (i + 1) * arcConfig.angleStep);
  }, [nodes, arcConfig]);

  const centerPos = useMemo(() => {
    if (!triggerRect) return { x: 0, y: 0 };
    
    const triggerCenterX = (triggerRect.left + triggerRect.right) / 2;
    const triggerCenterY = triggerRect.top + triggerRect.height / 2;
    
    return {
      x: triggerCenterX,
      y: triggerCenterY,
    };
  }, [triggerRect]);

  useEffect(() => {
    if (isOpen) orbitRotation.set(0);
  }, [isOpen, orbitRotation]);

  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
      document.body.style.touchAction = 'none';
    }
    return () => {
      document.body.style.overflow = '';
      document.body.style.touchAction = '';
    };
  }, [isOpen]);

  const handleSelect = useCallback((p: Persona) => {
    onSelectPersona(p);
  }, [onSelectPersona]);

  const handleWriteOpinion = useCallback(() => {
    onWriteOpinion();
    onClose();
  }, [onWriteOpinion, onClose]);

  if (summoningState?.isLoading || !isOpen || !triggerRect) return null;

  return (
    <div className="fixed inset-0 z-[60]" data-testid="radial-summon-backdrop">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />

      <div
        className="absolute w-12 h-12 rounded-full bg-slate-900 border-2 border-cyan-500 
          flex items-center justify-center shadow-xl cursor-pointer z-[100]"
        style={{
          left: centerPos.x,
          top: centerPos.y,
          transform: 'translate(-50%, -50%)',
        }}
        onClick={onClose}
        data-testid="radial-close-button"
      >
        <X className="w-6 h-6 text-cyan-400" />
      </div>

      <motion.div
        className="absolute cursor-grab active:cursor-grabbing"
        style={{
          left: centerPos.x,
          top: centerPos.y,
          width: 0,
          height: 0,
          touchAction: 'none',
        }}
        drag="y"
        dragConstraints={{ top: 0, bottom: 0 }}
        dragElastic={0}
        dragMomentum={true}
        dragTransition={{ bounceStiffness: 500, bounceDamping: 30 }}
        onDrag={(_, info) => {
          orbitRotation.set(orbitRotation.get() - info.delta.y * 0.5);
        }}
        onTouchStart={(e) => e.stopPropagation()}
        onTouchMove={(e) => e.stopPropagation()}
        data-testid="radial-orbit-center"
      >
        <OrbitNode
          angleDeg={writeOpinionAngle}
          orbitRotation={orbitRotation}
          orbitRadius={arcConfig.orbitRadius}
          onClick={handleWriteOpinion}
        >
          <div className="flex items-center gap-2 px-4 py-2.5 rounded-full bg-black border-2 border-white text-white font-bold text-sm shadow-lg whitespace-nowrap">
            <PenLine className="w-4 h-4" />
            <span>{languageCode === 'ko' ? '의견 작성' : 'Write opinion'}</span>
          </div>
        </OrbitNode>

        {nodes.map((persona, i) => {
          const color = COLORS[persona.stance === 'oppose' ? 'oppose' : persona.stance === 'support' ? 'support' : 'neutral'];
          return (
            <OrbitNode
              key={`${persona.name}-${i}`}
              angleDeg={personaAngles[i]}
              orbitRotation={orbitRotation}
              orbitRadius={arcConfig.orbitRadius}
              onClick={() => handleSelect(persona)}
            >
              <div
                className="flex flex-col items-start px-3.5 py-2 rounded-xl border-2 shadow-lg whitespace-nowrap"
                style={{ backgroundColor: color.bg, borderColor: color.border }}
              >
                <span className="font-bold text-sm text-black leading-tight">{persona.name}</span>
                <span className="text-xs text-black/70 truncate max-w-[100px] leading-tight">{persona.title}</span>
              </div>
            </OrbitNode>
          );
        })}
      </motion.div>
    </div>
  );
}

export function SummonFAB({
  isActive,
  onClick,
}: {
  isActive: boolean;
  onClick: () => void;
  languageCode?: string;
}) {
  return (
    <motion.button
      className="fixed bottom-24 right-4 z-[90] w-14 h-14 rounded-full
        bg-gradient-to-br from-slate-800 to-slate-900 border border-slate-600
        flex items-center justify-center shadow-xl"
      onClick={onClick}
      whileHover={{ scale: 1.1 }}
      whileTap={{ scale: 0.9 }}
      data-testid="summon-fab-button"
    >
      <AnimatePresence mode="wait">
        {isActive ? (
          <motion.div
            key="close"
            initial={{ rotate: -90, opacity: 0 }}
            animate={{ rotate: 0, opacity: 1 }}
            exit={{ rotate: 90, opacity: 0 }}
            transition={{ duration: 0.15 }}
          >
            <X className="w-6 h-6 text-white" />
          </motion.div>
        ) : (
          <motion.div
            key="open"
            initial={{ rotate: 90, opacity: 0 }}
            animate={{ rotate: 0, opacity: 1 }}
            exit={{ rotate: -90, opacity: 0 }}
            transition={{ duration: 0.15 }}
          >
            <MessageCircleQuestion className="w-6 h-6 text-cyan-400" />
          </motion.div>
        )}
      </AnimatePresence>
    </motion.button>
  );
}

export function InlineSummoningIndicator({
  personaName,
  languageCode = 'ko',
}: {
  personaName: string;
  languageCode?: string;
}) {
  return (
    <motion.div
      className="flex items-center gap-3 px-4 py-3 rounded-2xl bg-slate-900/95 border border-slate-700 shadow-xl mx-4 my-2"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      data-testid="summon-loading-inline"
    >
      <motion.div
        className="w-8 h-8 rounded-full bg-gradient-to-br from-cyan-400 to-purple-500"
        animate={{ scale: [0.8, 1.1, 0.8], opacity: [0.7, 1, 0.7] }}
        transition={{ duration: 1.2, repeat: Infinity, ease: 'easeInOut' }}
      />
      <div className="flex flex-col">
        <span className="text-white text-sm font-medium">
          {languageCode === 'ko' ? `${personaName} 소환 중...` : `Summoning ${personaName}...`}
        </span>
        <span className="text-slate-500 text-[10px]">※ AI Simulated Perspective</span>
      </div>
      <Loader2 className="w-4 h-4 text-cyan-400 animate-spin" />
    </motion.div>
  );
}

export type { Persona, MessageSummonDialProps, SummoningState };
