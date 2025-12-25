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

const RADIAL_COLORS = {
  hostile: { bg: '#FF6B35', border: '#FF8C5A', text: '#FFFFFF' },
  friendly: { bg: '#22C55E', border: '#4ADE80', text: '#FFFFFF' },
  neutral: { bg: '#4B5563', border: '#6B7280', text: '#FFFFFF' },
};

const getStanceColorScheme = (stance: Persona['stance']) => {
  switch (stance) {
    case 'oppose': return RADIAL_COLORS.hostile;
    case 'support': return RADIAL_COLORS.friendly;
    default: return RADIAL_COLORS.neutral;
  }
};

function CircularCapsule({
  persona,
  angleDeg,
  orbitRadius,
  containerRotation,
  colors,
  onClick,
}: {
  persona: Persona;
  angleDeg: number;
  orbitRadius: number;
  containerRotation: MotionValue<number>;
  colors: { bg: string; border: string; text: string };
  onClick: () => void;
}) {
  const counterRotation = useTransform(containerRotation, (rot) => -rot - angleDeg);

  return (
    <div
      className="absolute left-0 top-0"
      style={{
        transform: `rotate(${angleDeg}deg) translateY(-${orbitRadius}px)`,
      }}
    >
      <motion.button
        onClick={onClick}
        className="flex flex-col items-start px-2.5 py-1.5 rounded-lg font-medium text-[10px] whitespace-nowrap shadow-lg"
        style={{
          backgroundColor: colors.bg,
          borderWidth: 2,
          borderColor: colors.border,
          color: colors.text,
          rotate: counterRotation,
          x: '-50%',
          y: '-50%',
        }}
        whileTap={{ scale: 0.95 }}
        data-testid={`radial-node-${persona.name}`}
      >
        <span className="font-bold text-[10px] leading-tight">{persona.name}</span>
        <span className="text-[8px] opacity-80 truncate max-w-[80px] leading-tight">{persona.title}</span>
      </motion.button>
    </div>
  );
}

function WriteOpinionNode({
  angleDeg,
  orbitRadius,
  containerRotation,
  onClick,
  languageCode,
}: {
  angleDeg: number;
  orbitRadius: number;
  containerRotation: MotionValue<number>;
  onClick: () => void;
  languageCode: string;
}) {
  const counterRotation = useTransform(containerRotation, (rot) => -rot - angleDeg);

  return (
    <div
      className="absolute left-0 top-0"
      style={{
        transform: `rotate(${angleDeg}deg) translateY(-${orbitRadius}px)`,
      }}
    >
      <motion.button
        onClick={onClick}
        className="flex items-center gap-1.5 px-3 py-2 rounded-full font-medium text-xs whitespace-nowrap
          shadow-lg bg-black border-2 border-white text-white"
        style={{
          rotate: counterRotation,
          x: '-50%',
          y: '-50%',
        }}
        whileTap={{ scale: 0.95 }}
        data-testid="radial-write-opinion"
      >
        <PenLine className="w-3.5 h-3.5" />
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
  const ORBIT_RADIUS = 110;
  const containerRotation = useMotionValue(0);

  const personaNodes = useMemo(() => personas.slice(0, 7), [personas]);

  const nodeAngles = useMemo(() => {
    const totalNodes = personaNodes.length + 1;
    const angleStep = 360 / totalNodes;
    return Array.from({ length: totalNodes }, (_, i) => i * angleStep + 180);
  }, [personaNodes]);

  const centerPosition = useMemo(() => {
    if (!triggerRect) return { x: 0, y: 0 };
    return {
      x: triggerRect.left + 20,
      y: triggerRect.top + triggerRect.height / 2,
    };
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

      <button
        className="absolute z-50 w-10 h-10 rounded-full bg-slate-900/95 border-2 border-cyan-500
          flex items-center justify-center shadow-xl"
        style={{
          left: centerPosition.x,
          top: centerPosition.y,
          transform: 'translate(-50%, -50%)',
        }}
        onClick={onClose}
        data-testid="radial-close-button"
      >
        <X className="w-5 h-5 text-cyan-400" />
      </button>

      <motion.div
        className="absolute cursor-grab active:cursor-grabbing"
        style={{
          left: centerPosition.x,
          top: centerPosition.y,
          width: 0,
          height: 0,
          rotate: containerRotation,
          touchAction: 'none',
        }}
        drag="y"
        dragConstraints={{ top: 0, bottom: 0 }}
        dragElastic={0}
        dragMomentum={true}
        dragTransition={{ bounceStiffness: 800, bounceDamping: 30 }}
        onDrag={(_, info) => {
          containerRotation.set(containerRotation.get() - info.delta.y * 0.6);
        }}
        data-testid="radial-orbit-container"
      >
        <WriteOpinionNode
          angleDeg={nodeAngles[0]}
          orbitRadius={ORBIT_RADIUS}
          containerRotation={containerRotation}
          onClick={() => handleNodeClick({ type: 'write-opinion' })}
          languageCode={languageCode}
        />

        {personaNodes.map((persona, index) => {
          const angleDeg = nodeAngles[index + 1];
          const colors = getStanceColorScheme(persona.stance);

          return (
            <CircularCapsule
              key={`persona-${persona.name}-${index}`}
              persona={persona}
              angleDeg={angleDeg}
              orbitRadius={ORBIT_RADIUS}
              containerRotation={containerRotation}
              colors={colors}
              onClick={() => handleNodeClick({ type: 'persona', persona })}
            />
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
