import { useMemo, useCallback, useEffect, useState } from 'react';
import { motion, useMotionValue, useTransform, AnimatePresence, MotionValue } from 'framer-motion';
import { MessageCircleQuestion, X, Loader2, PenLine, UserPlus, Search } from 'lucide-react';
import { lockScroll, unlockScroll } from '@shared/scrollLock';

interface Persona {
  name: string;
  title: string;
  stance: 'support' | 'oppose' | 'neutral' | 'authority';
  reason?: string;
  speaker_icon?: string;
  isPlaceholder?: boolean; // 🔥 V32.1: 투명 placeholder (dial 기하학 유지)
  isSummonedByUser?: boolean; // 🔥 사용자 지명 소환 플래그
  isMentioned?: boolean; // 대화에서 언급된 인물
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
  onSummonByName?: (name: string) => Promise<Persona | null>; // 🔥 사용자 지명 소환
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
  onSummonByName,
  languageCode = 'ko',
  summoningState,
}: MessageSummonDialProps) {
  const orbitRotation = useMotionValue(0);
  
  // 🔥 사용자 지명 소환 상태
  const [showSummonInput, setShowSummonInput] = useState(false);
  const [summonName, setSummonName] = useState('');
  const [isSummoning, setIsSummoning] = useState(false);
  const [summonError, setSummonError] = useState<string | null>(null);
  
  // 🔥 V35.0: 수학적 완전 분포 - 모든 페르소나를 360° 균등 배치
  const { allPersonas, protagonistIndices, visibleCount, angles } = useMemo(() => {
    // placeholder 제외, 실제 페르소나만 필터링
    const realPersonas = personas.filter(p => !p.isPlaceholder && p.name && p.name.trim() !== '');
    
    // protagonist 인덱스 식별 (시각적 강조용)
    const protagIndices = new Set<number>();
    realPersonas.forEach((p, i) => {
      if (isProtagonist(p)) protagIndices.add(i);
    });
    
    // +2 for "의견 작성" + "SUMMON" 버튼 (첫 두 슬롯)
    const totalSlots = realPersonas.length + 2;
    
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
  // 두 번째 각도는 "SUMMON" 버튼
  const summonButtonAngle = angles[1] || 300;
  
  // 나머지 각도는 페르소나들
  const personaAngles = angles.slice(2);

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
      lockScroll('MessageSummonDial');
      document.body.style.touchAction = 'none';
    }
    return () => {
      unlockScroll('MessageSummonDial');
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

  // 🔥 사용자 지명 소환 핸들러
  const handleOpenSummonInput = useCallback(() => {
    setShowSummonInput(true);
    setSummonError(null);
  }, []);

  const handleCloseSummonInput = useCallback(() => {
    setShowSummonInput(false);
    setSummonName('');
    setSummonError(null);
  }, []);

  const handleSummonByName = useCallback(async () => {
    if (!summonName.trim() || !onSummonByName) return;
    
    setIsSummoning(true);
    setSummonError(null);
    
    try {
      const persona = await onSummonByName(summonName.trim());
      if (persona) {
        onSelectPersona({ ...persona, isSummonedByUser: true });
        handleCloseSummonInput();
        onClose();
      } else {
        // 세비지한 거절 멘트는 서버에서 반환
        setSummonError(languageCode === 'ko' 
          ? '그 사람? 검색해도 안 나오던데... 유명한 척 하지 마세요 ㅋㅋ' 
          : 'Who? Never heard of them... Stop pretending they\'re famous lol');
      }
    } catch (error: any) {
      setSummonError(error.message || (languageCode === 'ko' 
        ? '어이가 없네, 소환 실패했어요' 
        : 'Bruh, summon failed'));
    } finally {
      setIsSummoning(false);
    }
  }, [summonName, onSummonByName, onSelectPersona, onClose, languageCode, handleCloseSummonInput]);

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

        {/* 🔥 SUMMON 버튼 - 사용자 지명 소환 */}
        {onSummonByName && (
          <OrbitNode
            angleDeg={summonButtonAngle}
            orbitRotation={orbitRotation}
            orbitRadius={orbitRadius}
            onClick={handleOpenSummonInput}
          >
            <div 
              className="flex items-center gap-2.5 px-5 py-3 rounded-full bg-gradient-to-r from-purple-600 to-pink-600 border-2 border-purple-400 text-white font-bold text-base shadow-lg whitespace-nowrap"
              data-testid="summon-by-name-button"
            >
              <UserPlus className="w-5 h-5" />
              <span>SUMMON</span>
            </div>
          </OrbitNode>
        )}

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

      {/* 🔥 SUMMON 입력 모달 */}
      <AnimatePresence>
        {showSummonInput && (
          <motion.div
            className="fixed inset-0 z-[200] flex items-center justify-center"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <div className="absolute inset-0 bg-black/70" onClick={handleCloseSummonInput} />
            <motion.div
              className="relative bg-slate-900 border border-slate-700 rounded-2xl p-6 w-[90%] max-w-md shadow-2xl"
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, y: 20 }}
              data-testid="summon-input-modal"
            >
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-white text-lg font-bold flex items-center gap-2">
                  <UserPlus className="w-5 h-5 text-purple-400" />
                  {languageCode === 'ko' ? '인물 소환' : 'Summon Person'}
                </h3>
                <button
                  onClick={handleCloseSummonInput}
                  className="text-slate-400 hover:text-white transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <p className="text-slate-400 text-sm mb-4">
                {languageCode === 'ko' 
                  ? '소환할 인물의 이름을 입력하세요. 유명인, 전문가, 공인 등을 직접 지목해서 불러올 수 있습니다.'
                  : 'Enter the name of the person to summon. You can directly call celebrities, experts, public figures, etc.'}
              </p>

              <div className="relative mb-4">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500" />
                <input
                  type="text"
                  value={summonName}
                  onChange={(e) => setSummonName(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleSummonByName()}
                  placeholder={languageCode === 'ko' ? '예: 일론 머스크, 손흥민...' : 'e.g., Elon Musk, Taylor Swift...'}
                  className="w-full bg-slate-800 border border-slate-600 rounded-xl pl-10 pr-4 py-3 text-white placeholder-slate-500 focus:outline-none focus:border-purple-500 transition-colors"
                  autoFocus
                  data-testid="summon-name-input"
                />
              </div>

              {summonError && (
                <motion.div
                  className="mb-4 p-3 bg-red-900/30 border border-red-700 rounded-xl text-red-300 text-sm"
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  data-testid="summon-error-message"
                >
                  {summonError}
                </motion.div>
              )}

              <button
                onClick={handleSummonByName}
                disabled={!summonName.trim() || isSummoning}
                className="w-full bg-gradient-to-r from-purple-600 to-pink-600 text-white font-bold py-3 rounded-xl flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed hover:from-purple-500 hover:to-pink-500 transition-all"
                data-testid="summon-submit-button"
              >
                {isSummoning ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    {languageCode === 'ko' ? '소환 중...' : 'Summoning...'}
                  </>
                ) : (
                  <>
                    <UserPlus className="w-5 h-5" />
                    {languageCode === 'ko' ? '소환하기' : 'SUMMON'}
                  </>
                )}
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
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
