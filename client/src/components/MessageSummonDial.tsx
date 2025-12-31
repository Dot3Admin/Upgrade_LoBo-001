import { useMemo, useCallback, useEffect } from 'react';
import { motion, useMotionValue, useTransform, AnimatePresence, MotionValue } from 'framer-motion';
import { MessageCircleQuestion, X, Loader2, PenLine } from 'lucide-react';

interface Persona {
  name: string;
  title: string;
  stance: 'support' | 'oppose' | 'neutral' | 'authority';
  reason?: string;
  speaker_icon?: string;
  isPlaceholder?: boolean; // 🔥 V32.1: 투명 placeholder (dial 기하학 유지)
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

// 🔥 V35.0: R_min = 300px (Mathematical Perfect Distribution)
const MIN_ORBIT_RADIUS = 300;

const COLORS = {
  oppose: { bg: '#EF4444', border: '#F87171', text: '#FFFFFF' },
  support: { bg: '#3B82F6', border: '#60A5FA', text: '#FFFFFF' },
  neutral: { bg: '#6B7280', border: '#9CA3AF', text: '#FFFFFF' },
  authority: { bg: '#8B5CF6', border: '#A78BFA', text: '#FFFFFF' },
};

function isProtagonist(persona: Persona): boolean {
  const protagonistKeywords = ['CEO', 'ceo', '대표', '창업자', '회장', '사장', 'founder', 'Chairman', 'President', '의장', '총수'];
  const nameOrTitle = `${persona.name} ${persona.title}`;
  return protagonistKeywords.some(kw => nameOrTitle.includes(kw)) || persona.stance === 'authority';
}

// 🔥 V35.0: 동적 반경 - 캡슐 수에 따라 R을 확장 (겹침 방지)
function getDynamicOrbitRadius(totalItems: number): number {
  // 기본 최소 반경 300px, 아이템 증가에 따라 확장
  if (totalItems <= 6) return MIN_ORBIT_RADIUS;
  if (totalItems <= 10) return MIN_ORBIT_RADIUS + 30;
  if (totalItems <= 14) return MIN_ORBIT_RADIUS + 60;
  return MIN_ORBIT_RADIUS + 90;
}

// 🔥 V35.0: 수학적 균등 분포 - θᵢ = (i/n) × 360°
function calculateEqualAngles(totalItems: number, startOffset: number = 270): number[] {
  if (totalItems === 0) return [];
  const angles: number[] = [];
  for (let i = 0; i < totalItems; i++) {
    // θᵢ = startOffset + (i/n) × 360° 
    const angle = (startOffset + (i / totalItems) * 360) % 360;
    angles.push(angle);
  }
  return angles;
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
  
  // 🔥 V35.0: 수학적 완전 분포 - 모든 페르소나를 360° 균등 배치
  const { allPersonas, protagonistIndices, visibleCount, angles } = useMemo(() => {
    // placeholder 제외, 실제 페르소나만 필터링
    const realPersonas = personas.filter(p => !p.isPlaceholder && p.name && p.name.trim() !== '');
    
    // protagonist 인덱스 식별 (시각적 강조용)
    const protagIndices = new Set<number>();
    realPersonas.forEach((p, i) => {
      if (isProtagonist(p)) protagIndices.add(i);
    });
    
    // +1 for "의견 작성" 버튼 (첫 번째 슬롯)
    const totalSlots = realPersonas.length + 1;
    
    // 🔥 V35.0: θᵢ = (i/n) × 360° 균등 분포
    // 270°에서 시작 (상단), "의견 작성"이 첫 번째
    const allAngles = calculateEqualAngles(totalSlots, 270);
    
    return { 
      allPersonas: realPersonas, 
      protagonistIndices: protagIndices,
      visibleCount: realPersonas.length,
      angles: allAngles
    };
  }, [personas]);
  
  // 🔥 V35.0: 동적 반경 계산 (R_min = 300px)
  const totalItems = allPersonas.length + 1;
  const orbitRadius = useMemo(() => getDynamicOrbitRadius(totalItems), [totalItems]);
  
  // 첫 번째 각도는 "의견 작성" 버튼
  const writeOpinionAngle = angles[0] || 270;
  
  // 나머지 각도는 페르소나들
  const personaAngles = angles.slice(1);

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
    <motion.div 
      className="fixed inset-0 z-[60] cursor-grab active:cursor-grabbing" 
      style={{ touchAction: 'none' }}
      drag="y"
      dragConstraints={{ top: 0, bottom: 0 }}
      dragElastic={0}
      dragMomentum={true}
      dragTransition={{ bounceStiffness: 500, bounceDamping: 30 }}
      onDrag={(_, info) => {
        orbitRotation.set(orbitRotation.get() - info.delta.y * 0.5);
      }}
      data-testid="radial-summon-backdrop"
    >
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

      <div
        className="absolute"
        style={{
          left: centerPos.x,
          top: centerPos.y,
          width: 0,
          height: 0,
        }}
        data-testid="radial-orbit-center"
      >
        <OrbitNode
          angleDeg={writeOpinionAngle}
          orbitRotation={orbitRotation}
          orbitRadius={orbitRadius}
          onClick={handleWriteOpinion}
        >
          <div className="flex items-center gap-2.5 px-5 py-3 rounded-full bg-black border-2 border-white text-white font-bold text-base shadow-lg whitespace-nowrap">
            <PenLine className="w-5 h-5" />
            <span>{languageCode === 'ko' ? '의견 작성' : 'Write opinion'}</span>
          </div>
        </OrbitNode>

        {/* 🔥 V35.0: 모든 페르소나를 360° 균등 배치 */}
        {allPersonas.map((persona: Persona, i: number) => {
          const isProtagStyle = protagonistIndices.has(i);
          const stanceKey = persona.stance === 'authority' ? 'authority' : persona.stance === 'oppose' ? 'oppose' : persona.stance === 'support' ? 'support' : 'neutral';
          const color = COLORS[stanceKey];
          const titleLen = persona.title?.length || 0;
          const titleFontSize = titleLen > 25 ? 'text-xs' : 'text-sm';
          const angle = personaAngles[i];
          
          if (angle === undefined) return null;
          
          return (
            <OrbitNode
              key={`persona-${persona.name}-${i}`}
              angleDeg={angle}
              orbitRotation={orbitRotation}
              orbitRadius={orbitRadius}
              onClick={() => handleSelect(persona)}
            >
              <div
                className={`flex flex-col items-start rounded-xl border-2 shadow-lg ${
                  isProtagStyle 
                    ? 'px-4 py-2.5 max-w-[240px] ring-2 ring-yellow-400 ring-offset-2 ring-offset-black' 
                    : 'px-3 py-2 max-w-[200px]'
                }`}
                style={{ backgroundColor: color.bg, borderColor: color.border }}
              >
                <span 
                  className={`font-bold leading-tight truncate max-w-full ${isProtagStyle ? 'text-base flex items-center gap-1' : 'text-sm'}`} 
                  style={{ color: color.text }}
                >
                  {isProtagStyle && <span>⭐</span>}
                  {persona.name}
                </span>
                <span className={`${titleFontSize} max-w-full leading-tight line-clamp-2`} style={{ color: `${color.text}CC` }}>
                  {persona.title}
                </span>
              </div>
            </OrbitNode>
          );
        })}
      </div>
    </motion.div>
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
