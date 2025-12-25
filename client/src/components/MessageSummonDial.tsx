import { useMemo, useCallback, useEffect, useState } from 'react';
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

const ORBIT_RADIUS = 120;
const CONTAINER_SIZE = ORBIT_RADIUS * 2 + 120;

const RADIAL_COLORS = {
  hostile: { bg: '#FF6B35', border: '#FF8C5A' },
  friendly: { bg: '#22C55E', border: '#4ADE80' },
  neutral: { bg: '#4B5563', border: '#6B7280' },
};

const getStanceColors = (stance: Persona['stance']) => {
  switch (stance) {
    case 'oppose': return RADIAL_COLORS.hostile;
    case 'support': return RADIAL_COLORS.friendly;
    default: return RADIAL_COLORS.neutral;
  }
};

function OrbitCapsule({
  persona,
  angleDeg,
  containerRotation,
  onClick,
}: {
  persona: Persona;
  angleDeg: number;
  containerRotation: MotionValue<number>;
  onClick: () => void;
}) {
  const counterRotation = useTransform(containerRotation, (rot) => -(rot + angleDeg));
  const colors = getStanceColors(persona.stance);

  return (
    <div
      className="absolute"
      style={{
        left: '50%',
        top: '50%',
        transform: `rotate(${angleDeg}deg) translateY(-${ORBIT_RADIUS}px)`,
      }}
    >
      <motion.button
        onClick={onClick}
        className="flex flex-col items-start px-4 py-2.5 rounded-xl font-medium whitespace-nowrap shadow-lg border-2"
        style={{
          backgroundColor: colors.bg,
          borderColor: colors.border,
          color: '#000000',
          rotate: counterRotation,
          x: '-50%',
          y: '-50%',
        }}
        whileTap={{ scale: 0.95 }}
        data-testid={`radial-node-${persona.name}`}
      >
        <span className="font-bold text-sm leading-tight">{persona.name}</span>
        <span className="text-xs opacity-70 truncate max-w-[100px] leading-tight">{persona.title}</span>
      </motion.button>
    </div>
  );
}

function WriteOpinionCapsule({
  containerRotation,
  onClick,
  languageCode,
}: {
  containerRotation: MotionValue<number>;
  onClick: () => void;
  languageCode: string;
}) {
  const ANGLE = 180;
  const counterRotation = useTransform(containerRotation, (rot) => -(rot + ANGLE));

  return (
    <div
      className="absolute"
      style={{
        left: '50%',
        top: '50%',
        transform: `rotate(${ANGLE}deg) translateY(-${ORBIT_RADIUS}px)`,
      }}
    >
      <motion.button
        onClick={onClick}
        className="flex items-center gap-2 px-4 py-3 rounded-full font-bold text-sm whitespace-nowrap
          shadow-lg bg-black border-2 border-white text-white"
        style={{
          rotate: counterRotation,
          x: '-50%',
          y: '-50%',
        }}
        whileTap={{ scale: 0.95 }}
        data-testid="radial-write-opinion"
      >
        <PenLine className="w-4 h-4" />
        <span>{languageCode === 'ko' ? '의견 작성' : 'Write opinion'}</span>
      </motion.button>
    </div>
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
  const containerRotation = useMotionValue(0);

  const personaNodes = useMemo(() => personas.slice(0, 7), [personas]);

  const nodeAngles = useMemo(() => {
    const count = personaNodes.length;
    if (count === 0) return [];
    const step = 300 / count;
    return Array.from({ length: count }, (_, i) => 210 + i * step);
  }, [personaNodes]);

  const menuCenter = useMemo(() => {
    if (!triggerRect) return { x: 0, y: 0 };
    
    const rawX = triggerRect.left + 20;
    const rawY = triggerRect.top + triggerRect.height / 2;
    
    const halfSize = CONTAINER_SIZE / 2;
    const padding = 20;
    const screenW = window.innerWidth;
    const screenH = window.innerHeight;
    
    const x = Math.max(halfSize + padding, Math.min(screenW - halfSize - padding, rawX));
    const y = Math.max(halfSize + padding, Math.min(screenH - halfSize - padding, rawY));
    
    return { x, y };
  }, [triggerRect]);

  useEffect(() => {
    if (isOpen) containerRotation.set(0);
  }, [isOpen, containerRotation]);

  const handleNodeClick = useCallback((node: { type: 'write-opinion' } | { type: 'persona'; persona: Persona }) => {
    if (node.type === 'write-opinion') {
      onWriteOpinion();
      onClose();
    } else {
      onSelectPersona(node.persona);
    }
  }, [onWriteOpinion, onSelectPersona, onClose]);

  if (summoningState?.isLoading || !isOpen || !triggerRect) return null;

  return (
    <div className="fixed inset-0 z-[60]" data-testid="radial-summon-backdrop">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />

      <div
        className="absolute"
        style={{
          left: menuCenter.x - CONTAINER_SIZE / 2,
          top: menuCenter.y - CONTAINER_SIZE / 2,
          width: CONTAINER_SIZE,
          height: CONTAINER_SIZE,
        }}
      >
        <button
          className="absolute z-50 w-12 h-12 rounded-full bg-slate-900/95 border-2 border-cyan-500
            flex items-center justify-center shadow-xl"
          style={{
            left: '50%',
            top: '50%',
            transform: 'translate(-50%, -50%)',
          }}
          onClick={onClose}
          data-testid="radial-close-button"
        >
          <X className="w-6 h-6 text-cyan-400" />
        </button>

        <motion.div
          className="absolute inset-0 cursor-grab active:cursor-grabbing"
          style={{
            rotate: containerRotation,
            transformOrigin: '50% 50%',
          }}
          drag="y"
          dragConstraints={{ top: 0, bottom: 0 }}
          dragElastic={0}
          dragMomentum={true}
          dragTransition={{ bounceStiffness: 600, bounceDamping: 25 }}
          onDrag={(_, info) => {
            containerRotation.set(containerRotation.get() - info.delta.y * 0.6);
          }}
          data-testid="radial-orbit-container"
        >
          <WriteOpinionCapsule
            containerRotation={containerRotation}
            onClick={() => handleNodeClick({ type: 'write-opinion' })}
            languageCode={languageCode}
          />

          {personaNodes.map((persona, index) => (
            <OrbitCapsule
              key={`persona-${persona.name}-${index}`}
              persona={persona}
              angleDeg={nodeAngles[index]}
              containerRotation={containerRotation}
              onClick={() => handleNodeClick({ type: 'persona', persona })}
            />
          ))}
        </motion.div>
      </div>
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
